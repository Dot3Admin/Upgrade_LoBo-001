import type { Request, Response, NextFunction } from "express";
import { resolveGeo, getClientIp, type GeoResult } from "../analytics/geoResolver";
import { UAParser } from "ua-parser-js";

export interface LLMAnalyticsContext {
  visitorId: string | null;
  sessionId: string | null;
  ipHash: string | null; // 🎯 V405: IP 해시 (관리자 제외 필터링용)
  ipCountry: string | null;
  ipCity: string | null;
  ipRegion: string | null;
  geoSource: string | null;
  geoConfidence: number;
  deviceType: string | null;
  browser: string | null;
  os: string | null;
  clientIp: string | null;
  isInternalDev: boolean; // 🎯 V408: Replit 개발환경 내부 트래픽 여부
}

// 🎯 V408: Replit 내부 트래픽 감지 헬퍼
// Replit 개발환경에서 오는 요청을 식별하여 analytics에서 제외
const REPLIT_INTERNAL_IP_RANGES = [
  '35.186.160.0/20',  // Google Cloud (Replit)
  '35.194.0.0/16',    // Google Cloud (Replit)
  '104.196.0.0/14',   // Google Cloud (Replit)
  '127.0.0.1',        // localhost
  '::1',              // localhost IPv6
];

export function identifyInternalTraffic(req: Request): { isInternal: boolean; reason: string | null } {
  const headers = req.headers;
  const userAgent = (headers['user-agent'] || '').toLowerCase();
  const clientIp = getClientIp(req);
  
  // 1. Replit 관련 헤더 체크
  if (headers['x-replit-user-id'] || 
      headers['x-replit-user-name'] || 
      headers['x-replit-session-id'] ||
      headers['x-replit-user-roles'] ||
      headers['x-cluster-name']) {
    return { isInternal: true, reason: 'replit_headers' };
  }
  
  // 2. User-Agent 패턴 체크 (Replit 내부 도구)
  if (userAgent.includes('replit') || 
      userAgent.includes('pyodide') ||
      userAgent.includes('deno/') ||
      userAgent.includes('node-fetch') ||
      userAgent.includes('undici')) {
    return { isInternal: true, reason: 'internal_ua' };
  }
  
  // 3. localhost/내부 IP 체크
  if (clientIp === '127.0.0.1' || 
      clientIp === '::1' || 
      clientIp === 'localhost' ||
      clientIp?.startsWith('10.') ||
      clientIp?.startsWith('192.168.') ||
      clientIp?.startsWith('172.16.')) {
    return { isInternal: true, reason: 'internal_ip' };
  }
  
  // 4. Replit 내부 IP 대역 체크 (간단한 체크)
  if (clientIp) {
    const octets = clientIp.split('.').map(Number);
    if (octets.length === 4) {
      // 35.186.160.0/20 (35.186.160.0 - 35.186.175.255)
      if (octets[0] === 35 && octets[1] === 186 && octets[2] >= 160 && octets[2] <= 175) {
        return { isInternal: true, reason: 'replit_ip_range' };
      }
      // 35.194.0.0/16 (35.194.0.0 - 35.194.255.255)
      if (octets[0] === 35 && octets[1] === 194) {
        return { isInternal: true, reason: 'replit_ip_range' };
      }
      // 104.196.0.0/14 (104.196.0.0 - 104.199.255.255)
      if (octets[0] === 104 && octets[1] >= 196 && octets[1] <= 199) {
        return { isInternal: true, reason: 'replit_ip_range' };
      }
    }
  }
  
  return { isInternal: false, reason: null };
}

declare global {
  namespace Express {
    interface Request {
      llmAnalytics?: LLMAnalyticsContext;
    }
  }
}

function getDeviceType(uaResult: UAParser.IResult): string {
  const deviceType = uaResult.device?.type;
  if (deviceType === "mobile") return "mobile";
  if (deviceType === "tablet") return "tablet";
  return "desktop";
}

export async function llmAnalyticsMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const visitorId = (req.headers["x-visitor-id"] as string) || 
                      (req.cookies?.["visitor_id"] as string) || 
                      null;
    const sessionId = (req.headers["x-session-id"] as string) || 
                      (req.cookies?.["session_id"] as string) || 
                      null;
    
    const userAgent = req.headers["user-agent"] || "";
    const parser = new UAParser(userAgent);
    const uaResult = parser.getResult();
    
    const cachedCountry = req.headers["x-cached-country"] as string | undefined;
    const cachedCity = req.headers["x-cached-city"] as string | undefined;
    
    // 🎯 V407-FIX: 유효하지 않은 캐시 값 필터링
    // XX, Unknown, 빈 문자열 등은 신뢰하지 않고 서버에서 강제 재해석
    const invalidCountryCodes = ['XX', 'Unknown', '', 'null', 'undefined'];
    const isValidCachedCountry = cachedCountry && 
                                  !invalidCountryCodes.includes(cachedCountry) && 
                                  cachedCountry.length === 2;
    
    const hints = {
      timezone: req.headers["x-timezone"] as string | undefined,
      lang: req.headers["accept-language"]?.split(",")[0] || undefined,
      selectedCountry: isValidCachedCountry ? cachedCountry : req.headers["x-selected-country"] as string | undefined,
      // 🎯 V407: 로케일 정보도 hints에 포함
      locale: req.headers["accept-language"]?.split(",")[0]?.split(";")[0] || undefined,
    };
    
    let geoData: GeoResult | null = null;
    
    if (isValidCachedCountry) {
      console.log("[LLM Analytics] Using cached geo from client:", cachedCountry, cachedCity || "");
      geoData = {
        ipHash: "",
        country: cachedCountry,
        region: null,
        city: cachedCity || null,
        timezone: hints.timezone || null,
        latitude: null,
        longitude: null,
        org: null,
        asn: null,
        lang: hints.lang || null,
        geoSource: "self",
        geoConfidence: "medium",
        confidence: 70,
        isDatacenter: false,
        isEstimated: false,
        geoMeta: { resolvedBy: "client_cache" },
      };
    } else {
      // 🎯 V407-FIX: 캐시가 유효하지 않으면 서버에서 강제 Geo-IP 재해석
      if (cachedCountry && !isValidCachedCountry) {
        console.log("[LLM Analytics] Invalid cached country, forcing server geo resolution:", cachedCountry);
      }
      try {
        geoData = await resolveGeo(req, hints);
      } catch (geoError) {
        console.warn("[LLM Analytics] Geo resolution failed:", geoError);
      }
    }
    
    // 🎯 V408: 내부 트래픽 감지
    const internalCheck = identifyInternalTraffic(req);
    if (internalCheck.isInternal) {
      console.log("[LLM Analytics] Internal traffic detected:", internalCheck.reason);
    }
    
    req.llmAnalytics = {
      visitorId,
      sessionId,
      ipHash: geoData?.ipHash || null, // 🎯 V405: IP 해시 추가
      ipCountry: geoData?.country || null,
      ipCity: geoData?.city || null,
      ipRegion: geoData?.region || null,
      geoSource: geoData?.geoSource || null,
      geoConfidence: geoData?.confidence || 0,
      deviceType: getDeviceType(uaResult),
      browser: uaResult.browser?.name || null,
      os: uaResult.os?.name || null,
      clientIp: getClientIp(req),
      isInternalDev: internalCheck.isInternal, // 🎯 V408: 내부 트래픽 여부
    };
    
    next();
  } catch (error) {
    console.error("[LLM Analytics Middleware] Error:", error);
    req.llmAnalytics = {
      visitorId: null,
      sessionId: null,
      ipHash: null,
      ipCountry: null,
      ipCity: null,
      ipRegion: null,
      geoSource: null,
      geoConfidence: 0,
      deviceType: null,
      browser: null,
      os: null,
      clientIp: null,
      isInternalDev: false,
    };
    next();
  }
}

export function extractLLMAnalytics(req: Request): LLMAnalyticsContext {
  return req.llmAnalytics || {
    visitorId: null,
    sessionId: null,
    ipHash: null,
    ipCountry: null,
    ipCity: null,
    ipRegion: null,
    geoSource: null,
    geoConfidence: 0,
    deviceType: null,
    browser: null,
    os: null,
    clientIp: null,
    isInternalDev: false,
  };
}
