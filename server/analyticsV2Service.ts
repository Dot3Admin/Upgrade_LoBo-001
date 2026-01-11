import { db } from "./db";
import { 
  analyticsEvents, 
  analyticsSessions, 
  analyticsDailyAgg,
  type InsertAnalyticsEvent,
  type InsertAnalyticsSession,
  type AnalyticsEvent,
  type AnalyticsSession,
  type AnalyticsDashboardMetrics,
  type TrafficQuality,
  type GeoMode,
} from "@shared/schema";
import { eq, and, gte, lte, sql, desc, asc, or, isNull } from "drizzle-orm";
import crypto from "crypto";
import type { Request } from "express";
import { 
  resolveGeo, 
  shouldUpgradeSessionGeo, 
  type GeoResult, 
  type GeoSource, 
  type GeoConfidence,
  type ClientHints 
} from "./analytics/geoResolver";

// ============================================================
// 📊 SUMMON Analytics v2 Service
// ============================================================
// 정확한 세션/체류시간 측정, 봇 분리, 손아이콘 퍼널 추적

// 상수 정의
const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30분 inactivity = 새 세션
const BOT_UA_PATTERNS = /bot|spider|crawler|headless|puppeteer|phantom|playwright|selenium|scraper/i;
const DATACENTER_CITIES = ["Ashburn", "Council Bluffs", "The Dalles", "San Jose", "Chicago", "Dallas"];

// 🎯 V401-E: 국가 값 검증 함수 (NULL/빈문자열 방지)
function validateCountry(country: string | null | undefined): string | null {
  if (!country || country.trim() === '') return null; // DB에서 COALESCE로 'Unknown' 처리
  return country.trim().toUpperCase();
}

// Risk flags 계산
export function calculateRiskFlags(
  userAgent: string | undefined,
  acceptLanguage: string | undefined,
  visitorRequestHistory: { ts: number }[] = []
): string[] {
  const flags: string[] = [];
  
  // 1. Bot UA detection
  if (userAgent && BOT_UA_PATTERNS.test(userAgent)) {
    flags.push("bot_ua");
  }
  
  // 2. Too fast requests (1초에 5회 이상)
  if (visitorRequestHistory.length >= 5) {
    const recentRequests = visitorRequestHistory.filter(r => Date.now() - r.ts < 1000);
    if (recentRequests.length >= 5) {
      flags.push("too_fast");
    }
  }
  
  // 3. Suspicious client (no accept-language)
  if (!acceptLanguage) {
    flags.push("no_accept_language");
  }
  
  return flags;
}

// Traffic quality 판정
export function determineTrafficQuality(
  riskFlags: string[],
  durationSec: number,
  interactions: number
): TrafficQuality {
  // 봇 증거가 있으면 bot_suspicious
  if (riskFlags.some(f => ["bot_ua", "too_fast"].includes(f))) {
    return "bot_suspicious";
  }
  
  // Engaged: duration >= 5s OR interactions >= 1
  if (durationSec >= 5 || interactions >= 1) {
    return "engaged_human";
  }
  
  return "human";
}

// Datacenter 도시 체크
export function isDatacenterCity(city: string | null | undefined): boolean {
  if (!city) return false;
  return DATACENTER_CITIES.some(dc => city.toLowerCase().includes(dc.toLowerCase()));
}

// visitorId 생성/검증
export function generateVisitorId(): string {
  return `v_${crypto.randomUUID()}`;
}

// ============================================================
// Event Collection API
// ============================================================

interface CollectEventRequest {
  visitorId?: string;
  sessionHintId?: string;
  userId?: string;
  eventName: string;
  ts?: number;
  path?: string;
  referrer?: string;
  utm?: {
    source?: string;
    medium?: string;
    campaign?: string;
    content?: string;
    term?: string;
  };
  selectedCountry?: string;
  locale?: string;
  timezone?: string;
  lang?: string;
  device?: {
    type?: string;
    maxTouchPoints?: number;
    platform?: string;
  };
  // V403: Enhanced client hints for geo fallback
  intl?: {
    locale?: string;
    calendar?: string;
    timeZone?: string;
    numberingSystem?: string;
  };
  deviceHints?: {
    maxTouchPoints?: number;
    platform?: string;
    deviceMemory?: number;
    hardwareConcurrency?: number;
  };
  properties?: Record<string, any>;
}

interface CollectEventContext {
  req: Request; // Express request for geo resolution
  userAgent?: string;
  acceptLanguage?: string;
}

interface CollectEventResponse {
  ok: boolean;
  serverTs: number;
  visitorId: string;
  qualityHint: TrafficQuality;
}

// In-memory request rate limiter (간단 버전)
const visitorRequestHistory: Map<string, { ts: number }[]> = new Map();

function trackVisitorRequest(visitorId: string): { ts: number }[] {
  const now = Date.now();
  const history = visitorRequestHistory.get(visitorId) || [];
  
  // 최근 10초 내 요청만 유지
  const recentHistory = history.filter(r => now - r.ts < 10000);
  recentHistory.push({ ts: now });
  
  visitorRequestHistory.set(visitorId, recentHistory);
  
  // 오래된 방문자 정리 (1시간마다)
  if (visitorRequestHistory.size > 10000) {
    const oneHourAgo = now - 3600000;
    for (const [vid, hist] of visitorRequestHistory.entries()) {
      if (hist.every(r => r.ts < oneHourAgo)) {
        visitorRequestHistory.delete(vid);
      }
    }
  }
  
  return recentHistory;
}

export async function collectEvent(
  request: CollectEventRequest,
  context: CollectEventContext
): Promise<CollectEventResponse> {
  const serverTs = Date.now();
  
  // 1. visitorId 확정 (없으면 생성)
  const visitorId = request.visitorId || generateVisitorId();
  
  // 2. Risk flags 계산
  const requestHistory = trackVisitorRequest(visitorId);
  const riskFlags = calculateRiskFlags(
    context.userAgent,
    context.acceptLanguage,
    requestHistory
  );
  
  // 3. Geo resolution with 3-tier fallback (CF → ipapi.co → timezone+locale estimation)
  // V403: Include enhanced client hints for smart fallback mapping
  const clientHints: ClientHints = {
    timezone: request.timezone || request.intl?.timeZone,
    lang: request.lang || request.locale,
    selectedCountry: request.selectedCountry,
    locale: request.locale || request.intl?.locale,
    intl: request.intl,
    deviceHints: request.deviceHints,
  };
  const geoResult = await resolveGeo(context.req, clientHints);
  
  // 4. Datacenter city 체크 추가
  if (geoResult.isDatacenter) {
    riskFlags.push("datacenter_city");
  }
  
  // 5. 이벤트 저장 (append-only)
  const eventData: InsertAnalyticsEvent = {
    ts: new Date(request.ts || serverTs),
    eventName: request.eventName,
    visitorId,
    sessionHintId: request.sessionHintId,
    userId: request.userId,
    path: request.path,
    referrer: request.referrer,
    utmSource: request.utm?.source,
    utmMedium: request.utm?.medium,
    utmCampaign: request.utm?.campaign,
    utmContent: request.utm?.content,
    utmTerm: request.utm?.term,
    selectedCountry: request.selectedCountry,
    locale: request.locale,
    timezone: geoResult.timezone || request.timezone,
    ipCountry: geoResult.country,
    ipRegion: geoResult.region,
    ipCity: geoResult.city,
    ip: geoResult.ipHash, // ipHash로 변경 (raw IP 저장 금지)
    isDatacenter: geoResult.isDatacenter,
    geoSource: geoResult.geoSource,
    geoConfidence: geoResult.geoConfidence,
    geoMeta: geoResult.geoMeta,
    userAgent: context.userAgent,
    deviceType: request.device?.type,
    lang: geoResult.lang || request.lang,
    properties: request.properties || {},
    riskFlags,
  };
  
  await db.insert(analyticsEvents).values(eventData);
  
  // 6. Lightweight session update with geo
  // 🎯 V408: Replit 개발환경 내부 트래픽 여부 체크
  const isInternalDev = context.req.llmAnalytics?.isInternalDev ?? false;
  await updateSessionOnEvent(visitorId, eventData, riskFlags, geoResult, isInternalDev);
  
  // 7. 응답
  const qualityHint = riskFlags.some(f => ["bot_ua", "too_fast"].includes(f)) 
    ? "bot_suspicious" 
    : "human";
  
  return {
    ok: true,
    serverTs,
    visitorId,
    qualityHint,
  };
}

// ============================================================
// Session Management (Lightweight per-request update)
// ============================================================

async function updateSessionOnEvent(
  visitorId: string,
  event: InsertAnalyticsEvent,
  riskFlags: string[],
  geoResult?: GeoResult,
  isInternalDev: boolean = false // 🎯 V408: Replit 개발환경 내부 트래픽 여부
): Promise<void> {
  const eventTs = event.ts instanceof Date ? event.ts : new Date(event.ts || Date.now());
  
  // 1. 해당 visitor의 가장 최근 세션 찾기
  const recentSessions = await db
    .select()
    .from(analyticsSessions)
    .where(eq(analyticsSessions.visitorId, visitorId))
    .orderBy(desc(analyticsSessions.lastSeenAt))
    .limit(1);
  
  const lastSession = recentSessions[0];
  
  // 🎯 V410: 신규 사용자 판별 (이전에 세션이 전혀 없었던 경우)
  const isNewUser = !lastSession;
  
  // 2. 30분 inactivity 체크
  const shouldCreateNewSession = !lastSession || 
    (eventTs.getTime() - new Date(lastSession.lastSeenAt).getTime()) > SESSION_TIMEOUT_MS;
  
  if (shouldCreateNewSession) {
    // 새 세션 생성 with geo v2 fields (국가 검증은 상단 validateCountry 함수 사용)
    // 🎯 V408: 개발환경 트래픽은 'internal_dev'로 분류
    const sessionTrafficQuality = isInternalDev 
      ? 'internal_dev' as TrafficQuality 
      : determineTrafficQuality(riskFlags, 0, 0);
    
    const newSession: InsertAnalyticsSession = {
      visitorId,
      userId: event.userId || null,
      sessionStartAt: eventTs,
      lastSeenAt: eventTs,
      durationSec: 0,
      trafficQuality: sessionTrafficQuality,
      isBounce: true, // 시작 시점에는 bounce로 시작
      ipCountry: validateCountry(geoResult?.country) || validateCountry(event.ipCountry),
      ipRegion: geoResult?.region || event.ipRegion,
      ipCity: geoResult?.city || event.ipCity,
      selectedCountry: event.selectedCountry,
      locale: event.locale,
      timezone: geoResult?.timezone || event.timezone,
      geoSource: geoResult?.geoSource || "none",
      geoConfidence: geoResult?.geoConfidence || "low",
      geoConfidenceScore: geoResult?.confidence || 0,
      isGeoEstimated: geoResult?.isEstimated || false, // V403: Mark if country is derived from fallback
      isDatacenter: geoResult?.isDatacenter || false,
      ipHash: geoResult?.ipHash || crypto.createHash('sha256').update(visitorId).digest('hex').slice(0, 16),
      geoLastUpdatedAt: eventTs,
      geoMeta: geoResult?.geoMeta || null,
      deviceType: event.deviceType,
      userAgent: event.userAgent,
      entryPath: event.path,
      referrer: event.referrer,
      utmSource: event.utmSource,
      utmMedium: event.utmMedium,
      utmCampaign: event.utmCampaign,
      pageViews: event.eventName === "page_view" || event.eventName === "visit_start" ? 1 : 0,
      interactions: isInteractionEvent(event.eventName) ? 1 : 0,
      cardClicks: event.eventName === "card_click" ? 1 : 0,
      searchSubmits: event.eventName === "search_submit" ? 1 : 0,
      tabSelects: event.eventName === "tab_select" ? 1 : 0,
      roomEnters: event.eventName === "room_enter" ? 1 : 0,
      betClicks: event.eventName === "bet_click" ? 1 : 0,
      handShown: event.eventName === "hand_shown" ? 1 : 0,
      handClicks: event.eventName.startsWith("hand_click") ? 1 : 0,
      handClickShuffle: event.eventName === "hand_click_shuffle" ? 1 : 0,
      handClickInsert: event.eventName === "hand_click_insert" ? 1 : 0,
      suggestedSubmit: event.eventName === "suggested_question_submit" ? 1 : 0,
      primaryTab: (event.properties as any)?.tab || null,
      riskFlags,
      isNewUser, // 🎯 V410: 신규 사용자 여부
      isCreator: false, // 🎯 V410: 콘텐츠 제작자 여부 (토큰 사용 시 업데이트)
    };
    
    await db.insert(analyticsSessions).values(newSession);
  } else {
    // 기존 세션 업데이트
    const durationSec = Math.floor((eventTs.getTime() - new Date(lastSession.sessionStartAt).getTime()) / 1000);
    const newInteractions = lastSession.interactions + (isInteractionEvent(event.eventName) ? 1 : 0);
    
    // 🎯 V408-FIX: internal_dev 세션은 항상 internal_dev로 유지
    // 기존 세션이 internal_dev이거나 현재 요청이 내부 트래픽이면 internal_dev 유지
    const trafficQuality = (lastSession.trafficQuality === 'internal_dev' || isInternalDev)
      ? 'internal_dev' as TrafficQuality
      : determineTrafficQuality(riskFlags.length > 0 ? riskFlags : (lastSession.riskFlags as string[]) || [], durationSec, newInteractions);
    const isBounce = durationSec < 5 && newInteractions === 0;
    
    // Geo upgrade logic: only upgrade if new geo is better
    const shouldUpgradeGeo = geoResult && shouldUpgradeSessionGeo(
      geoResult.geoSource,
      geoResult.geoConfidence,
      (lastSession.geoSource || "none") as GeoSource,
      (lastSession.geoConfidence || "low") as GeoConfidence
    );
    
    const updateData: Record<string, any> = {
      lastSeenAt: eventTs,
      durationSec,
      trafficQuality,
      isBounce,
      interactions: newInteractions,
      pageViews: lastSession.pageViews + (event.eventName === "page_view" ? 1 : 0),
      cardClicks: lastSession.cardClicks + (event.eventName === "card_click" ? 1 : 0),
      searchSubmits: lastSession.searchSubmits + (event.eventName === "search_submit" ? 1 : 0),
      tabSelects: lastSession.tabSelects + (event.eventName === "tab_select" ? 1 : 0),
      roomEnters: lastSession.roomEnters + (event.eventName === "room_enter" ? 1 : 0),
      betClicks: lastSession.betClicks + (event.eventName === "bet_click" ? 1 : 0),
      handShown: lastSession.handShown + (event.eventName === "hand_shown" ? 1 : 0),
      handClicks: lastSession.handClicks + (event.eventName.startsWith("hand_click") ? 1 : 0),
      handClickShuffle: lastSession.handClickShuffle + (event.eventName === "hand_click_shuffle" ? 1 : 0),
      handClickInsert: lastSession.handClickInsert + (event.eventName === "hand_click_insert" ? 1 : 0),
      suggestedSubmit: lastSession.suggestedSubmit + (event.eventName === "suggested_question_submit" ? 1 : 0),
      primaryTab: (event.properties as any)?.tab || lastSession.primaryTab,
      updatedAt: new Date(),
    };
    
    // Apply geo upgrade if better (국가 검증은 상단 validateCountry 함수 사용)
    if (shouldUpgradeGeo) {
      updateData.ipCountry = validateCountry(geoResult.country);
      updateData.ipRegion = geoResult.region;
      updateData.ipCity = geoResult.city;
      updateData.timezone = geoResult.timezone || lastSession.timezone;
      updateData.geoSource = geoResult.geoSource;
      updateData.geoConfidence = geoResult.geoConfidence;
      updateData.geoConfidenceScore = geoResult.confidence;
      updateData.isGeoEstimated = geoResult.isEstimated; // V403: Update estimated flag on geo upgrade
      updateData.isDatacenter = geoResult.isDatacenter;
      updateData.geoLastUpdatedAt = eventTs;
      updateData.geoMeta = geoResult.geoMeta;
      if (geoResult.ipHash) {
        updateData.ipHash = geoResult.ipHash;
      }
    }
    
    // V402: ipHash 업데이트 로직
    // 1. geoResult.ipHash가 있으면 항상 업데이트 (기존 합성 해시 대체)
    // 2. 없고 세션에도 없으면 visitorId 해시로 폴백
    if (geoResult?.ipHash) {
      updateData.ipHash = geoResult.ipHash;
    } else if (!lastSession.ipHash) {
      updateData.ipHash = crypto.createHash('sha256').update(visitorId).digest('hex').slice(0, 16);
    }
    
    await db
      .update(analyticsSessions)
      .set(updateData)
      .where(eq(analyticsSessions.id, lastSession.id));
  }
}

function isInteractionEvent(eventName: string): boolean {
  const interactionEvents = [
    "card_click", "search_submit", "tab_select", "room_enter", "room_exit",
    "hand_click_shuffle", "hand_click_insert", "suggested_question_submit",
    "bet_click", "persona_switch", "scroll"
  ];
  return interactionEvents.includes(eventName);
}

// ============================================================
// 🎯 V410: Content Creator Tracking
// ============================================================

/**
 * 토큰 사용 발생 시 해당 세션을 Creator로 마킹
 * visitorId 또는 sessionId를 기준으로 현재 세션 찾아서 isCreator = true로 업데이트
 */
export async function markSessionAsCreator(visitorId: string | null, sessionId?: string | null): Promise<void> {
  // visitorId나 sessionId 둘 중 하나는 있어야 함
  if (!visitorId && !sessionId) return;
  
  try {
    let recentSession: { id: string; isCreator: boolean }[] = [];
    
    // 1. visitorId로 먼저 시도
    if (visitorId) {
      recentSession = await db
        .select({ id: analyticsSessions.id, isCreator: analyticsSessions.isCreator })
        .from(analyticsSessions)
        .where(eq(analyticsSessions.visitorId, visitorId))
        .orderBy(desc(analyticsSessions.lastSeenAt))
        .limit(1);
    }
    
    // 2. visitorId로 찾지 못했고 sessionId가 있으면 sessionId로 폴백
    if (!recentSession[0] && sessionId) {
      recentSession = await db
        .select({ id: analyticsSessions.id, isCreator: analyticsSessions.isCreator })
        .from(analyticsSessions)
        .where(eq(analyticsSessions.id, sessionId))
        .limit(1);
    }
    
    if (recentSession[0] && !recentSession[0].isCreator) {
      await db
        .update(analyticsSessions)
        .set({ isCreator: true, updatedAt: new Date() })
        .where(eq(analyticsSessions.id, recentSession[0].id));
      
      console.log(`[Analytics V410] Session ${recentSession[0].id} marked as Creator (visitor: ${visitorId || 'n/a'}, session: ${sessionId || 'n/a'})`);
    }
  } catch (error) {
    console.error("[Analytics V410] Failed to mark session as creator:", error);
  }
}

// ============================================================
// Dashboard API
// ============================================================

interface DashboardQuery {
  from: Date;
  to: Date;
  trafficQuality: TrafficQuality;
  geoMode: GeoMode;
  country?: string;
  city?: string;
  tab?: string;
  groupBy?: "day" | "country" | "city" | "tab";
}

interface GeoStats {
  sourceDistribution: { cf: number; ip_lookup: number; self_reported: number; none: number };
  confidenceDistribution: { high: number; medium: number; low: number };
  datacenterCount: number;
  datacenterRate: number;
  totalWithGeo: number;
  geoRate: number;
}

interface DashboardResponse {
  summary: AnalyticsDashboardMetrics;
  timeseries: Array<{ date: string; metrics: Partial<AnalyticsDashboardMetrics> }>;
  breakdown: {
    countries?: Array<{ country: string; metrics: Partial<AnalyticsDashboardMetrics> }>;
    cities?: Array<{ city: string; metrics: Partial<AnalyticsDashboardMetrics> }>;
    tabs?: Array<{ tab: string; metrics: Partial<AnalyticsDashboardMetrics> }>;
  };
  geoStats?: GeoStats;
}

export async function getDashboardData(query: DashboardQuery): Promise<DashboardResponse> {
  // 세션 기반으로 직접 집계 (daily_agg가 없어도 동작)
  const sessions = await db
    .select()
    .from(analyticsSessions)
    .where(
      and(
        gte(analyticsSessions.sessionStartAt, query.from),
        lte(analyticsSessions.sessionStartAt, query.to),
        query.trafficQuality !== "all_traffic" 
          ? eq(analyticsSessions.trafficQuality, query.trafficQuality)
          : undefined,
        query.country 
          ? query.geoMode === "selected"
            ? eq(analyticsSessions.selectedCountry, query.country)
            : eq(analyticsSessions.ipCountry, query.country)
          : undefined,
        query.city 
          ? eq(analyticsSessions.ipCity, query.city)
          : undefined,
        query.tab 
          ? eq(analyticsSessions.primaryTab, query.tab)
          : undefined
      )
    );
  
  // Summary 계산
  const uniqueVisitors = new Set(sessions.map(s => s.visitorId)).size;
  const totalSessions = sessions.length;
  const avgDuration = totalSessions > 0 
    ? Math.round(sessions.reduce((sum, s) => sum + s.durationSec, 0) / totalSessions) 
    : 0;
  
  const totals = sessions.reduce((acc, s) => ({
    pageViews: acc.pageViews + s.pageViews,
    interactions: acc.interactions + s.interactions,
    cardClicks: acc.cardClicks + s.cardClicks,
    searchSubmits: acc.searchSubmits + s.searchSubmits,
    betClicks: acc.betClicks + s.betClicks,
    handShown: acc.handShown + s.handShown,
    handClicks: acc.handClicks + s.handClicks,
    suggestedSubmit: acc.suggestedSubmit + s.suggestedSubmit,
    bounceSessions: acc.bounceSessions + (s.isBounce ? 1 : 0),
  }), {
    pageViews: 0,
    interactions: 0,
    cardClicks: 0,
    searchSubmits: 0,
    betClicks: 0,
    handShown: 0,
    handClicks: 0,
    suggestedSubmit: 0,
    bounceSessions: 0,
  });
  
  // Returning visitors (세션이 2개 이상인 visitor)
  const visitorSessionCounts = sessions.reduce((acc, s) => {
    acc[s.visitorId] = (acc[s.visitorId] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  const returningVisitors = Object.values(visitorSessionCounts).filter(c => c > 1).length;
  
  // Geo mismatch (ip vs selected 불일치)
  const geoMismatchCount = sessions.filter(s => 
    s.ipCountry && s.selectedCountry && 
    s.ipCountry.toLowerCase() !== s.selectedCountry.toLowerCase()
  ).length;
  
  const summary: AnalyticsDashboardMetrics = {
    visitors: uniqueVisitors,
    sessions: totalSessions,
    avgSessionDurationSec: avgDuration,
    pageViews: totals.pageViews,
    interactions: totals.interactions,
    cardClicks: totals.cardClicks,
    searchSubmits: totals.searchSubmits,
    betClicks: totals.betClicks,
    handShown: totals.handShown,
    handClicks: totals.handClicks,
    suggestedSubmit: totals.suggestedSubmit,
    bounceSessions: totals.bounceSessions,
    bounceRate: totalSessions > 0 ? Math.round((totals.bounceSessions / totalSessions) * 100) : 0,
    returningVisitors,
    returnRate: uniqueVisitors > 0 ? Math.round((returningVisitors / uniqueVisitors) * 100) : 0,
    handClickRate: totals.handShown > 0 ? Math.round((totals.handClicks / totals.handShown) * 100) : 0,
    suggestedSubmitRate: totals.handClicks > 0 ? Math.round((totals.suggestedSubmit / totals.handClicks) * 100) : 0,
    geoMismatchRate: query.geoMode === "both" 
      ? (totalSessions > 0 ? Math.round((geoMismatchCount / totalSessions) * 100) : 0) 
      : undefined,
  };
  
  // Timeseries by day
  const sessionsByDay = sessions.reduce((acc, s) => {
    const day = new Date(s.sessionStartAt).toISOString().split('T')[0];
    if (!acc[day]) {
      acc[day] = [];
    }
    acc[day].push(s);
    return acc;
  }, {} as Record<string, AnalyticsSession[]>);
  
  const timeseries = Object.entries(sessionsByDay)
    .map(([date, daySessions]) => ({
      date,
      metrics: {
        visitors: new Set(daySessions.map(s => s.visitorId)).size,
        sessions: daySessions.length,
        handShown: daySessions.reduce((sum, s) => sum + s.handShown, 0),
        handClicks: daySessions.reduce((sum, s) => sum + s.handClicks, 0),
        suggestedSubmit: daySessions.reduce((sum, s) => sum + s.suggestedSubmit, 0),
      }
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
  
  // Breakdown by country
  const sessionsByCountry = sessions.reduce((acc, s) => {
    const country = query.geoMode === "selected" ? s.selectedCountry : s.ipCountry;
    const key = country || "Unknown";
    if (!acc[key]) acc[key] = [];
    acc[key].push(s);
    return acc;
  }, {} as Record<string, AnalyticsSession[]>);
  
  const countries = Object.entries(sessionsByCountry)
    .map(([country, countrySessions]) => ({
      country,
      metrics: {
        visitors: new Set(countrySessions.map(s => s.visitorId)).size,
        sessions: countrySessions.length,
      }
    }))
    .sort((a, b) => b.metrics.sessions - a.metrics.sessions)
    .slice(0, 20);
  
  // Breakdown by city
  const sessionsByCity = sessions.reduce((acc, s) => {
    const city = s.ipCity || "Unknown";
    if (!acc[city]) acc[city] = [];
    acc[city].push(s);
    return acc;
  }, {} as Record<string, AnalyticsSession[]>);
  
  const cities = Object.entries(sessionsByCity)
    .map(([city, citySessions]) => ({
      city,
      metrics: {
        visitors: new Set(citySessions.map(s => s.visitorId)).size,
        sessions: citySessions.length,
      }
    }))
    .sort((a, b) => b.metrics.sessions - a.metrics.sessions)
    .slice(0, 20);
  
  // Geo v2 stats: source distribution, confidence, datacenter rate
  const geoSourceCounts = { cf: 0, ip_lookup: 0, self_reported: 0, none: 0 };
  const geoConfidenceCounts = { high: 0, medium: 0, low: 0 };
  let datacenterCount = 0;
  let totalWithGeo = 0;
  
  for (const s of sessions) {
    const source = (s.geoSource as keyof typeof geoSourceCounts) || "none";
    geoSourceCounts[source] = (geoSourceCounts[source] || 0) + 1;
    
    const confidence = (s.geoConfidence as keyof typeof geoConfidenceCounts) || "low";
    geoConfidenceCounts[confidence] = (geoConfidenceCounts[confidence] || 0) + 1;
    
    if (s.isDatacenter) datacenterCount++;
    if (s.ipCountry) totalWithGeo++;
  }
  
  const geoStats: GeoStats = {
    sourceDistribution: geoSourceCounts,
    confidenceDistribution: geoConfidenceCounts,
    datacenterCount,
    datacenterRate: totalSessions > 0 ? Math.round((datacenterCount / totalSessions) * 100) : 0,
    totalWithGeo,
    geoRate: totalSessions > 0 ? Math.round((totalWithGeo / totalSessions) * 100) : 0,
  };
  
  return {
    summary,
    timeseries,
    breakdown: {
      countries,
      cities,
    },
    geoStats,
  };
}

// ============================================================
// Daily Aggregation (Cron Job)
// ============================================================

export async function runDailyAggregation(targetDate?: Date): Promise<void> {
  const date = targetDate || new Date();
  date.setUTCHours(0, 0, 0, 0);
  
  const nextDay = new Date(date);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  
  console.log(`[Analytics v2] Running daily aggregation for ${date.toISOString().split('T')[0]}`);
  
  // 해당 날짜의 세션 가져오기
  const sessions = await db
    .select()
    .from(analyticsSessions)
    .where(
      and(
        gte(analyticsSessions.sessionStartAt, date),
        lte(analyticsSessions.sessionStartAt, nextDay)
      )
    );
  
  if (sessions.length === 0) {
    console.log(`[Analytics v2] No sessions found for ${date.toISOString().split('T')[0]}`);
    return;
  }
  
  // Traffic quality별 집계
  const trafficQualities: TrafficQuality[] = ["engaged_human", "human", "bot_suspicious", "all_traffic"];
  const geoModes: GeoMode[] = ["ip", "selected", "both"];
  
  for (const tq of trafficQualities) {
    for (const gm of geoModes) {
      const filteredSessions = tq === "all_traffic" 
        ? sessions 
        : sessions.filter(s => s.trafficQuality === tq);
      
      if (filteredSessions.length === 0) continue;
      
      const metrics = calculateMetrics(filteredSessions, gm);
      
      // Upsert
      await db
        .insert(analyticsDailyAgg)
        .values({
          day: date,
          trafficQuality: tq,
          geoMode: gm,
          country: null,
          city: null,
          tab: null,
          metrics,
        })
        .onConflictDoUpdate({
          target: [
            analyticsDailyAgg.day,
            analyticsDailyAgg.trafficQuality,
            analyticsDailyAgg.geoMode,
            analyticsDailyAgg.country,
            analyticsDailyAgg.city,
            analyticsDailyAgg.tab,
          ],
          set: {
            metrics,
            updatedAt: new Date(),
          },
        });
    }
  }
  
  console.log(`[Analytics v2] Daily aggregation complete for ${date.toISOString().split('T')[0]}`);
}

// ============================================================
// 🎯 V410 Phase 4-2: Growth Stats & Business Metrics
// ============================================================

export interface GrowthStatsResponse {
  activeUsers: {
    dau: number;
    wau: number;
    mau: number;
    stickiness: number;
    stickinessPercent: string;
  };
  sessionMetrics: {
    totalSessions: number;
    avgDurationSec: number;
    avgDurationFormatted: string;
    bounceRate: number;
    bounceRatePercent: string;
    bounceSessions: number;
  };
  dailyActiveUsersTrend: Array<{
    date: string;
    dau: number;
    wau: number;
    mau: number;
    stickiness: number;
  }>;
  userSegmentation: {
    newUsers: number;
    returningUsers: number;
    newUserPercent: string;
    returningUserPercent: string;
    totalUniqueVisitors: number;
  };
  referrerAnalysis: {
    sharePageUsers: number;
    directUsers: number;
    sharePageRetention: number;
    directRetention: number;
    sharePageRetentionPercent: string;
    directRetentionPercent: string;
  };
  creatorMetrics: {
    totalVisitors: number;
    totalCreators: number;
    conversionRate: number;
    conversionRatePercent: string;
    avgContentPerUser: number;
    avgContentPerCreator: number;
    dailyCreatorStats: Array<{
      date: string;
      creators: number;
      contentCount: number;
      avgPerCreator: number;
    }>;
  };
  period: {
    from: string;
    to: string;
    days: number;
  };
}

/**
 * DAU/WAU/MAU 및 Stickiness 계산
 * 🎯 V410-FIX: COALESCE(ip_hash, visitor_id)로 일관된 UV 계산
 * 🎯 V410-FIX: country 필터 지원
 */
async function calculateActiveUsers(referenceDate: Date = new Date(), country?: string): Promise<GrowthStatsResponse['activeUsers']> {
  const today = new Date(referenceDate);
  today.setHours(0, 0, 0, 0);
  
  const dayStart = new Date(today);
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - 7);
  const monthStart = new Date(today);
  monthStart.setDate(today.getDate() - 30);
  
  // 🎯 V410-FIX: COALESCE(ip_hash, visitor_id) 패턴으로 UV 계산 (프로젝트 표준)
  const uvPattern = sql`COALESCE(${analyticsSessions.ipHash}, ${analyticsSessions.visitorId})`;
  
  // 기본 필터 조건
  const baseFilters = [sql`${analyticsSessions.trafficQuality} != 'internal_dev'`];
  if (country) {
    baseFilters.push(eq(analyticsSessions.ipCountry, country));
  }
  
  // DAU: 오늘 고유 방문자
  const dauResult = await db
    .select({ count: sql<number>`COUNT(DISTINCT ${uvPattern})` })
    .from(analyticsSessions)
    .where(and(gte(analyticsSessions.sessionStartAt, dayStart), ...baseFilters));
  
  // WAU: 지난 7일 고유 방문자
  const wauResult = await db
    .select({ count: sql<number>`COUNT(DISTINCT ${uvPattern})` })
    .from(analyticsSessions)
    .where(and(gte(analyticsSessions.sessionStartAt, weekStart), ...baseFilters));
  
  // MAU: 지난 30일 고유 방문자
  const mauResult = await db
    .select({ count: sql<number>`COUNT(DISTINCT ${uvPattern})` })
    .from(analyticsSessions)
    .where(and(gte(analyticsSessions.sessionStartAt, monthStart), ...baseFilters));
  
  const dau = Number(dauResult[0]?.count) || 0;
  const wau = Number(wauResult[0]?.count) || 0;
  const mau = Number(mauResult[0]?.count) || 0;
  
  // Stickiness = DAU / MAU
  const stickiness = mau > 0 ? dau / mau : 0;
  
  return {
    dau,
    wau,
    mau,
    stickiness: Math.round(stickiness * 10000) / 10000,
    stickinessPercent: `${(stickiness * 100).toFixed(2)}%`,
  };
}

/**
 * 신규/재방문자 분리 계산
 * 🎯 V410-FIX: 방문자별로 한 번만 분류 (중복 카운트 방지)
 * 🎯 V410-FIX: country 필터 지원
 * 신규 = 해당 기간에 is_new_user=true 세션이 있는 방문자
 * 재방문 = 해당 기간에 is_new_user=true 세션이 없는 방문자 (모든 세션이 returning)
 */
async function calculateUserSegmentation(from: Date, to: Date, country?: string): Promise<GrowthStatsResponse['userSegmentation']> {
  const uvPattern = sql`COALESCE(${analyticsSessions.ipHash}, ${analyticsSessions.visitorId})`;
  
  // 기본 필터 조건
  const baseFilters = [
    gte(analyticsSessions.sessionStartAt, from),
    lte(analyticsSessions.sessionStartAt, to),
    sql`${analyticsSessions.trafficQuality} != 'internal_dev'`
  ];
  if (country) {
    baseFilters.push(eq(analyticsSessions.ipCountry, country));
  }
  
  // 방문자별 집계: 각 방문자가 기간 내 신규인지 재방문인지 한 번만 판별
  // 신규 = is_new_user=true 세션이 하나라도 있으면 신규
  const visitorAggResult = await db
    .select({
      uvKey: uvPattern,
      hasNewSession: sql<boolean>`BOOL_OR(${analyticsSessions.isNewUser})`,
    })
    .from(analyticsSessions)
    .where(and(...baseFilters))
    .groupBy(uvPattern);
  
  const newUsers = visitorAggResult.filter(v => v.hasNewSession === true).length;
  const returningUsers = visitorAggResult.filter(v => v.hasNewSession === false).length;
  const total = visitorAggResult.length;
  
  return {
    newUsers,
    returningUsers,
    newUserPercent: total > 0 ? `${((newUsers / total) * 100).toFixed(2)}%` : '0%',
    returningUserPercent: total > 0 ? `${((returningUsers / total) * 100).toFixed(2)}%` : '0%',
    totalUniqueVisitors: total,
  };
}

/**
 * 유입 경로별 재방문율 분석
 * 🎯 V410-FIX: COALESCE(ip_hash, visitor_id) 패턴 사용
 * 🎯 V410-FIX: country 필터 지원
 */
async function calculateReferrerAnalysis(from: Date, to: Date, country?: string): Promise<GrowthStatsResponse['referrerAnalysis']> {
  const uvPattern = sql`COALESCE(${analyticsSessions.ipHash}, ${analyticsSessions.visitorId})`;
  
  // 기본 필터 조건
  const baseFilters = [
    gte(analyticsSessions.sessionStartAt, from),
    lte(analyticsSessions.sessionStartAt, to),
    sql`${analyticsSessions.trafficQuality} != 'internal_dev'`
  ];
  if (country) {
    baseFilters.push(eq(analyticsSessions.ipCountry, country));
  }
  
  // 공유 페이지 유입: referrer에 '/share/' 포함
  const sharePageResult = await db
    .select({ 
      uvKey: uvPattern,
      sessionCount: sql<number>`COUNT(*)` 
    })
    .from(analyticsSessions)
    .where(and(
      ...baseFilters,
      sql`${analyticsSessions.referrer} LIKE '%/share/%' OR ${analyticsSessions.entryPath} LIKE '%/share/%'`
    ))
    .groupBy(uvPattern);
  
  // 직접 유입: referrer가 없거나 비어있음
  const directResult = await db
    .select({ 
      uvKey: uvPattern,
      sessionCount: sql<number>`COUNT(*)` 
    })
    .from(analyticsSessions)
    .where(and(
      ...baseFilters,
      or(
        isNull(analyticsSessions.referrer),
        sql`TRIM(${analyticsSessions.referrer}) = ''`
      )
    ))
    .groupBy(uvPattern);
  
  const sharePageUsers = sharePageResult.length;
  const directUsers = directResult.length;
  
  // 재방문율: 2회 이상 세션을 가진 유저 비율
  const sharePageReturning = sharePageResult.filter(r => Number(r.sessionCount) >= 2).length;
  const directReturning = directResult.filter(r => Number(r.sessionCount) >= 2).length;
  
  const sharePageRetention = sharePageUsers > 0 ? sharePageReturning / sharePageUsers : 0;
  const directRetention = directUsers > 0 ? directReturning / directUsers : 0;
  
  return {
    sharePageUsers,
    directUsers,
    sharePageRetention: Math.round(sharePageRetention * 10000) / 10000,
    directRetention: Math.round(directRetention * 10000) / 10000,
    sharePageRetentionPercent: `${(sharePageRetention * 100).toFixed(2)}%`,
    directRetentionPercent: `${(directRetention * 100).toFixed(2)}%`,
  };
}

/**
 * 세션 지표 계산 (체류시간, 이탈률)
 * 🎯 V410-FIX: country 필터 지원
 */
async function calculateSessionMetrics(from: Date, to: Date, country?: string): Promise<GrowthStatsResponse['sessionMetrics']> {
  // 기본 필터 조건
  const baseFilters = [
    gte(analyticsSessions.sessionStartAt, from),
    lte(analyticsSessions.sessionStartAt, to),
    sql`${analyticsSessions.trafficQuality} != 'internal_dev'`
  ];
  if (country) {
    baseFilters.push(eq(analyticsSessions.ipCountry, country));
  }
  
  const result = await db
    .select({
      totalSessions: sql<number>`COUNT(*)`,
      avgDuration: sql<number>`AVG(${analyticsSessions.durationSec})`,
      bounceSessions: sql<number>`SUM(CASE WHEN ${analyticsSessions.isBounce} THEN 1 ELSE 0 END)`,
    })
    .from(analyticsSessions)
    .where(and(...baseFilters));
  
  const totalSessions = Number(result[0]?.totalSessions) || 0;
  const avgDurationSec = Number(result[0]?.avgDuration) || 0;
  const bounceSessions = Number(result[0]?.bounceSessions) || 0;
  const bounceRate = totalSessions > 0 ? bounceSessions / totalSessions : 0;
  
  const formatDuration = (sec: number) => {
    if (sec < 60) return `${Math.round(sec)}초`;
    if (sec < 3600) return `${Math.round(sec / 60)}분`;
    return `${Math.round(sec / 3600)}시간`;
  };
  
  return {
    totalSessions,
    avgDurationSec: Math.round(avgDurationSec),
    avgDurationFormatted: formatDuration(avgDurationSec),
    bounceRate: Math.round(bounceRate * 10000) / 10000,
    bounceRatePercent: `${(bounceRate * 100).toFixed(2)}%`,
    bounceSessions,
  };
}

/**
 * 일별 활성 사용자 추이 + Stickiness (DAU/MAU)
 * 각 날짜에 대해 해당 날짜의 DAU, 7일 WAU, 30일 MAU 및 stickiness 계산
 * 🎯 V410-FIX: SQL DATE 연산을 사용하여 시간대 문제 해결
 * 🎯 V410-FIX: country 필터 지원
 */
async function calculateDailyActiveUsersTrend(from: Date, to: Date, country?: string): Promise<GrowthStatsResponse['dailyActiveUsersTrend']> {
  const uvPattern = sql`COALESCE(${analyticsSessions.ipHash}, ${analyticsSessions.visitorId})`;
  
  // 기본 필터 조건
  const baseFilters = [
    gte(analyticsSessions.sessionStartAt, from),
    lte(analyticsSessions.sessionStartAt, to),
    sql`${analyticsSessions.trafficQuality} != 'internal_dev'`
  ];
  if (country) {
    baseFilters.push(eq(analyticsSessions.ipCountry, country));
  }
  
  // 날짜별 DAU 조회
  const dailyResult = await db
    .select({
      date: sql<string>`DATE(${analyticsSessions.sessionStartAt})`,
      dau: sql<number>`COUNT(DISTINCT ${uvPattern})`,
    })
    .from(analyticsSessions)
    .where(and(...baseFilters))
    .groupBy(sql`DATE(${analyticsSessions.sessionStartAt})`)
    .orderBy(sql`DATE(${analyticsSessions.sessionStartAt})`);
  
  // 각 날짜에 대해 rolling WAU (7일) 및 MAU (30일) 계산
  // SQL DATE 연산 사용하여 정확한 일자 범위 계산
  const trendData: GrowthStatsResponse['dailyActiveUsersTrend'] = [];
  
  for (const dayData of dailyResult) {
    const currentDateStr = String(dayData.date);
    
    // 🎯 V410-FIX: 파라미터화된 쿼리 사용 (SQL 인젝션 방지)
    // Rolling WAU (7일간 고유 방문자)
    const wauFilters = [
      sql`DATE(${analyticsSessions.sessionStartAt}) >= DATE(${currentDateStr}) - INTERVAL '6 days'`,
      sql`DATE(${analyticsSessions.sessionStartAt}) <= DATE(${currentDateStr})`,
      sql`${analyticsSessions.trafficQuality} != 'internal_dev'`
    ];
    if (country) {
      wauFilters.push(eq(analyticsSessions.ipCountry, country));
    }
    const wauResult = await db
      .select({ count: sql<number>`COUNT(DISTINCT ${uvPattern})` })
      .from(analyticsSessions)
      .where(and(...wauFilters));
    
    // Rolling MAU (30일간 고유 방문자)
    const mauFilters = [
      sql`DATE(${analyticsSessions.sessionStartAt}) >= DATE(${currentDateStr}) - INTERVAL '29 days'`,
      sql`DATE(${analyticsSessions.sessionStartAt}) <= DATE(${currentDateStr})`,
      sql`${analyticsSessions.trafficQuality} != 'internal_dev'`
    ];
    if (country) {
      mauFilters.push(eq(analyticsSessions.ipCountry, country));
    }
    const mauResult = await db
      .select({ count: sql<number>`COUNT(DISTINCT ${uvPattern})` })
      .from(analyticsSessions)
      .where(and(...mauFilters));
    
    const dau = Number(dayData.dau) || 0;
    const wau = Number(wauResult[0]?.count) || 0;
    const mau = Number(mauResult[0]?.count) || 0;
    const stickiness = mau > 0 ? Math.round((dau / mau) * 10000) / 100 : 0;
    
    trendData.push({
      date: currentDateStr,
      dau,
      wau,
      mau,
      stickiness,
    });
  }
  
  return trendData;
}

/**
 * Creator 전환율 및 콘텐츠 생산성 지표
 * 🎯 V410-FIX: COALESCE 패턴 + internal_dev 제외
 * 🎯 V410-FIX: country 필터 지원
 */
async function calculateCreatorMetrics(from: Date, to: Date, country?: string): Promise<GrowthStatsResponse['creatorMetrics']> {
  const uvPattern = sql`COALESCE(${analyticsSessions.ipHash}, ${analyticsSessions.visitorId})`;
  
  // 기본 필터 조건
  const baseFilters = [
    gte(analyticsSessions.sessionStartAt, from),
    lte(analyticsSessions.sessionStartAt, to),
    sql`${analyticsSessions.trafficQuality} != 'internal_dev'`
  ];
  if (country) {
    baseFilters.push(eq(analyticsSessions.ipCountry, country));
  }
  
  // 전체 방문자 수 (COALESCE 패턴)
  const totalVisitorsResult = await db
    .select({ count: sql<number>`COUNT(DISTINCT ${uvPattern})` })
    .from(analyticsSessions)
    .where(and(...baseFilters));
  
  // Creator 수 (is_creator = true, COALESCE 패턴)
  const creatorsResult = await db
    .select({ count: sql<number>`COUNT(DISTINCT ${uvPattern})` })
    .from(analyticsSessions)
    .where(and(...baseFilters, sql`${analyticsSessions.isCreator} = true`));
  
  const totalVisitors = Number(totalVisitorsResult[0]?.count) || 0;
  const totalCreators = Number(creatorsResult[0]?.count) || 0;
  const conversionRate = totalVisitors > 0 ? totalCreators / totalVisitors : 0;
  
  // 🎯 V410-FIX: token_usage에서 internal_dev 세션 제외
  // analytics_sessions와 조인하여 internal_dev 트래픽 필터링
  const { tokenUsage } = await import("@shared/schema");
  
  // 검증된 방문자 ID 목록 (internal_dev 제외 + country 필터)
  const validVisitorIds = await db
    .select({ visitorId: analyticsSessions.visitorId })
    .from(analyticsSessions)
    .where(and(...baseFilters, sql`${analyticsSessions.visitorId} IS NOT NULL`));
  
  const validVisitorIdSet = new Set(validVisitorIds.map(v => v.visitorId));
  
  // 토큰 사용 조회 (전체)
  const allTokenUsage = await db
    .select({
      visitorId: tokenUsage.visitorId,
      timestamp: tokenUsage.timestamp,
    })
    .from(tokenUsage)
    .where(and(
      gte(tokenUsage.timestamp, from),
      lte(tokenUsage.timestamp, to),
      sql`${tokenUsage.visitorId} IS NOT NULL`
    ));
  
  // 검증된 방문자의 토큰 사용만 필터
  const filteredTokenUsage = allTokenUsage.filter(t => 
    t.visitorId && validVisitorIdSet.has(t.visitorId)
  );
  
  const totalContent = filteredTokenUsage.length;
  const uniqueCreators = new Set(filteredTokenUsage.map(t => t.visitorId)).size;
  
  // 일별 통계 (필터링된 데이터로 계산)
  const dailyMap = new Map<string, { creators: Set<string>; count: number }>();
  for (const t of filteredTokenUsage) {
    const dateKey = t.timestamp.toISOString().split('T')[0];
    if (!dailyMap.has(dateKey)) {
      dailyMap.set(dateKey, { creators: new Set(), count: 0 });
    }
    const day = dailyMap.get(dateKey)!;
    if (t.visitorId) day.creators.add(t.visitorId);
    day.count++;
  }
  
  const dailyCreatorStats = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, data]) => ({
      date,
      creators: data.creators.size,
      contentCount: data.count,
      avgPerCreator: data.creators.size > 0 ? Math.round((data.count / data.creators.size) * 100) / 100 : 0,
    }));
  
  return {
    totalVisitors,
    totalCreators,
    conversionRate: Math.round(conversionRate * 10000) / 10000,
    conversionRatePercent: `${(conversionRate * 100).toFixed(2)}%`,
    avgContentPerUser: totalVisitors > 0 ? Math.round((totalContent / totalVisitors) * 100) / 100 : 0,
    avgContentPerCreator: totalCreators > 0 ? Math.round((totalContent / totalCreators) * 100) / 100 : 0,
    dailyCreatorStats,
  };
}

/**
 * 통합 Growth Stats API
 * 🎯 V410 Phase 4-3: 세션 지표 및 일별 추이 추가
 * 🎯 V410-FIX: startDate/endDate/country 파라미터 지원
 */
export async function getGrowthStats(startDate: Date, endDate: Date, country?: string): Promise<GrowthStatsResponse> {
  const from = new Date(startDate);
  from.setHours(0, 0, 0, 0);
  const to = new Date(endDate);
  to.setHours(23, 59, 59, 999);
  const effectiveDays = Math.max(1, Math.ceil((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)));
  
  const [activeUsers, sessionMetrics, dailyActiveUsersTrend, userSegmentation, referrerAnalysis, creatorMetrics] = await Promise.all([
    calculateActiveUsers(to, country),
    calculateSessionMetrics(from, to, country),
    calculateDailyActiveUsersTrend(from, to, country),
    calculateUserSegmentation(from, to, country),
    calculateReferrerAnalysis(from, to, country),
    calculateCreatorMetrics(from, to, country),
  ]);
  
  return {
    activeUsers,
    sessionMetrics,
    dailyActiveUsersTrend,
    userSegmentation,
    referrerAnalysis,
    creatorMetrics,
    period: {
      from: from.toISOString().split('T')[0],
      to: to.toISOString().split('T')[0],
      days: effectiveDays,
    },
  };
}

function calculateMetrics(sessions: AnalyticsSession[], geoMode: GeoMode): object {
  const uniqueVisitors = new Set(sessions.map(s => s.visitorId)).size;
  const totalSessions = sessions.length;
  
  const totals = sessions.reduce((acc, s) => ({
    duration: acc.duration + s.durationSec,
    pageViews: acc.pageViews + s.pageViews,
    interactions: acc.interactions + s.interactions,
    cardClicks: acc.cardClicks + s.cardClicks,
    searchSubmits: acc.searchSubmits + s.searchSubmits,
    betClicks: acc.betClicks + s.betClicks,
    handShown: acc.handShown + s.handShown,
    handClicks: acc.handClicks + s.handClicks,
    suggestedSubmit: acc.suggestedSubmit + s.suggestedSubmit,
    bounceSessions: acc.bounceSessions + (s.isBounce ? 1 : 0),
  }), {
    duration: 0,
    pageViews: 0,
    interactions: 0,
    cardClicks: 0,
    searchSubmits: 0,
    betClicks: 0,
    handShown: 0,
    handClicks: 0,
    suggestedSubmit: 0,
    bounceSessions: 0,
  });
  
  // Geo mismatch (both 모드에서만)
  let geoMismatchRate = 0;
  let unknownCityRate = 0;
  
  if (geoMode === "both") {
    const mismatchCount = sessions.filter(s => 
      s.ipCountry && s.selectedCountry && 
      s.ipCountry.toLowerCase() !== s.selectedCountry.toLowerCase()
    ).length;
    geoMismatchRate = totalSessions > 0 ? Math.round((mismatchCount / totalSessions) * 100) : 0;
    
    const unknownCityCount = sessions.filter(s => !s.ipCity || s.ipCity === "Unknown").length;
    unknownCityRate = totalSessions > 0 ? Math.round((unknownCityCount / totalSessions) * 100) : 0;
  }
  
  return {
    visitors: uniqueVisitors,
    sessions: totalSessions,
    avg_session_duration_sec: totalSessions > 0 ? Math.round(totals.duration / totalSessions) : 0,
    page_views: totals.pageViews,
    interactions: totals.interactions,
    card_clicks: totals.cardClicks,
    search_submits: totals.searchSubmits,
    bet_clicks: totals.betClicks,
    hand_shown: totals.handShown,
    hand_clicks: totals.handClicks,
    suggested_submit: totals.suggestedSubmit,
    bounce_sessions: totals.bounceSessions,
    geo_mismatch_rate: geoMismatchRate,
    unknown_city_rate: unknownCityRate,
  };
}
