// ============================================================
// 📊 SUMMON Analytics v3 - Frontend Event Tracker
// ============================================================
// V403: Enhanced geo-intelligence with Intl, maxTouchPoints, LocalStorage UUID

const STORAGE_KEY_VISITOR = 'summon_analytics_visitor_id';
const STORAGE_KEY_SESSION = 'summon_session_hint';
const API_ENDPOINT = '/api/v2/analytics/collect';
const SESSION_PING_INTERVAL = 60000; // 60초 (서버 부하 감소)
const HAND_SHOWN_DEBOUNCE = 10000; // 10초

// ============================================================
// V403: Enhanced Client Hints Collection
// ============================================================

interface IntlInfo {
  locale: string;
  calendar: string;
  timeZone: string;
  numberingSystem?: string;
}

interface DeviceHints {
  maxTouchPoints: number;
  platform: string;
  deviceMemory?: number;
  hardwareConcurrency?: number;
}

let cachedIntlInfo: IntlInfo | null = null;
let cachedDeviceHints: DeviceHints | null = null;

function getIntlInfo(): IntlInfo {
  if (cachedIntlInfo) return cachedIntlInfo;
  
  try {
    const options = Intl.DateTimeFormat().resolvedOptions();
    cachedIntlInfo = {
      locale: options.locale || navigator.language,
      calendar: options.calendar || 'gregory',
      timeZone: options.timeZone || 'UTC',
      numberingSystem: options.numberingSystem,
    };
  } catch (e) {
    cachedIntlInfo = {
      locale: navigator.language,
      calendar: 'gregory',
      timeZone: 'UTC',
    };
  }
  
  return cachedIntlInfo;
}

function getDeviceHints(): DeviceHints {
  if (cachedDeviceHints) return cachedDeviceHints;
  
  cachedDeviceHints = {
    maxTouchPoints: navigator.maxTouchPoints || 0,
    platform: navigator.platform || 'Unknown',
    deviceMemory: (navigator as any).deviceMemory,
    hardwareConcurrency: navigator.hardwareConcurrency,
  };
  
  return cachedDeviceHints;
}

// ============================================================
// Visitor ID 관리 (단일 소스 - LocalStorage UUID)
// ============================================================

let cachedVisitorId: string | null = null;

export function getVisitorId(): string {
  if (cachedVisitorId) return cachedVisitorId;
  
  // localStorage에서 읽기
  try {
    const stored = localStorage.getItem(STORAGE_KEY_VISITOR);
    if (stored && stored.startsWith('v_')) {
      cachedVisitorId = stored;
      return stored;
    }
  } catch (e) {
    // localStorage 접근 불가 (private browsing 등)
  }
  
  // 새로 생성 (UUID v4 기반 고유 식별자)
  const newId = `v_${crypto.randomUUID()}`;
  cachedVisitorId = newId;
  
  try {
    localStorage.setItem(STORAGE_KEY_VISITOR, newId);
  } catch (e) {
    // 저장 실패해도 메모리에는 유지
  }
  
  return newId;
}

// Session hint (클라이언트 세션 참고용, 서버가 정식 세션 관리)
let sessionHintId: string | null = null;

function getSessionHint(): string {
  if (sessionHintId) return sessionHintId;
  
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY_SESSION);
    if (stored) {
      sessionHintId = stored;
      return stored;
    }
  } catch (e) {}
  
  const newHint = `sh_${crypto.randomUUID()}`;
  sessionHintId = newHint;
  
  try {
    sessionStorage.setItem(STORAGE_KEY_SESSION, newHint);
  } catch (e) {}
  
  return newHint;
}

// ============================================================
// 이벤트 전송
// ============================================================

interface TrackEventOptions {
  eventName: string;
  properties?: Record<string, any>;
  useBeacon?: boolean;
}

export async function trackEvent(options: TrackEventOptions): Promise<void> {
  const { eventName, properties = {}, useBeacon = false } = options;
  
  // V403: Enhanced geo-intelligence data collection
  const intlInfo = getIntlInfo();
  const deviceHints = getDeviceHints();
  
  const payload = {
    visitorId: getVisitorId(),
    sessionHintId: getSessionHint(),
    eventName,
    ts: Date.now(),
    path: window.location.pathname,
    referrer: document.referrer || undefined,
    utm: getUtmParams(),
    selectedCountry: getSelectedCountry(),
    locale: navigator.language,
    timezone: intlInfo.timeZone,
    lang: document.documentElement.lang || 'ko',
    device: {
      type: getDeviceType(),
      maxTouchPoints: deviceHints.maxTouchPoints,
      platform: deviceHints.platform,
    },
    // V403: Enhanced client hints for geo fallback & device detection
    intl: {
      locale: intlInfo.locale,
      calendar: intlInfo.calendar,
      timeZone: intlInfo.timeZone,
      numberingSystem: intlInfo.numberingSystem,
    },
    deviceHints: {
      maxTouchPoints: deviceHints.maxTouchPoints,
      platform: deviceHints.platform,
      deviceMemory: deviceHints.deviceMemory,
      hardwareConcurrency: deviceHints.hardwareConcurrency,
    },
    properties,
  };
  
  if (useBeacon && navigator.sendBeacon) {
    // pagehide/visibilitychange에서 사용
    navigator.sendBeacon(API_ENDPOINT, JSON.stringify(payload));
    return;
  }
  
  try {
    await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    });
  } catch (e) {
    // 실패해도 무시 (비차단)
    console.debug('[Analytics] Event send failed:', e);
  }
}

// ============================================================
// UTM 파라미터 추출
// ============================================================

function getUtmParams(): Record<string, string> | undefined {
  const params = new URLSearchParams(window.location.search);
  const utm: Record<string, string> = {};
  
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(key => {
    const value = params.get(key);
    if (value) {
      utm[key.replace('utm_', '')] = value;
    }
  });
  
  return Object.keys(utm).length > 0 ? utm : undefined;
}

// ============================================================
// 국가 선택 (localStorage)
// ============================================================

function getSelectedCountry(): string | undefined {
  try {
    return localStorage.getItem('summon_country') || undefined;
  } catch {
    return undefined;
  }
}

// ============================================================
// 디바이스 타입 감지
// ============================================================

function getDeviceType(): string {
  const ua = navigator.userAgent.toLowerCase();
  if (/mobile|android|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(ua)) {
    if (/tablet|ipad/i.test(ua)) return 'tablet';
    return 'mobile';
  }
  return 'desktop';
}

// ============================================================
// 자동 이벤트 수집 (초기화)
// ============================================================

let isInitialized = false;
let pingIntervalId: NodeJS.Timeout | null = null;
let lastHandShownTime = 0;

export function initAnalytics(): void {
  if (isInitialized) return;
  isInitialized = true;
  
  // 1. visit_start 이벤트
  trackEvent({ eventName: 'visit_start' });
  
  // 2. session_ping (15초 주기)
  pingIntervalId = setInterval(() => {
    trackEvent({ eventName: 'session_ping' });
  }, SESSION_PING_INTERVAL);
  
  // 3. session_end (페이지 이탈 시)
  const handlePageHide = () => {
    trackEvent({ eventName: 'session_end', useBeacon: true });
    if (pingIntervalId) {
      clearInterval(pingIntervalId);
      pingIntervalId = null;
    }
  };
  
  // pagehide가 더 신뢰성 있음 (모바일 포함)
  window.addEventListener('pagehide', handlePageHide);
  
  // visibilitychange도 보조적으로
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      trackEvent({ eventName: 'session_pause', useBeacon: true });
    } else if (document.visibilityState === 'visible') {
      trackEvent({ eventName: 'session_resume' });
    }
  });
  
  console.debug('[Analytics v2] Initialized with visitorId:', getVisitorId());
}

// ============================================================
// 특정 이벤트 추적 함수들
// ============================================================

export function trackPageView(path?: string): void {
  trackEvent({
    eventName: 'page_view',
    properties: { path: path || window.location.pathname },
  });
}

export function trackTabSelect(tab: string): void {
  trackEvent({
    eventName: 'tab_select',
    properties: { tab },
  });
}

export function trackCardClick(cardId: string, tab: string, title?: string): void {
  trackEvent({
    eventName: 'card_click',
    properties: { cardId, tab, title },
  });
}

export function trackSearchSubmit(query: string, tab?: string): void {
  trackEvent({
    eventName: 'search_submit',
    properties: { query, tab },
  });
}

export function trackRoomEnter(roomId: string | number): void {
  trackEvent({
    eventName: 'room_enter',
    properties: { roomId: String(roomId) },
  });
}

export function trackRoomExit(roomId: string | number, durationSec: number): void {
  trackEvent({
    eventName: 'room_exit',
    properties: { roomId: String(roomId), durationSec },
  });
}

export function trackBetClick(newsId: string | number, betType: string): void {
  trackEvent({
    eventName: 'bet_click',
    properties: { newsId: String(newsId), betType },
  });
}

// ============================================================
// 손아이콘 퍼널 (Hand Icon Funnel)
// ============================================================

const HAND_CLICK_DEBOUNCE = 500; // 500ms 디바운스
let lastHandClickTime = 0;

// 질문 해시 함수 (개인정보 보호)
async function hashQuestion(question: string): Promise<string> {
  try {
    const encoder = new TextEncoder();
    const data = encoder.encode(question);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
  } catch {
    // Fallback: 길이 기반 ID
    return `len_${question.length}_${question.charCodeAt(0) || 0}`;
  }
}

export function trackHandShown(tab?: string): void {
  const now = Date.now();
  
  // 10초 디바운스
  if (now - lastHandShownTime < HAND_SHOWN_DEBOUNCE) {
    return;
  }
  lastHandShownTime = now;
  
  trackEvent({
    eventName: 'hand_shown',
    properties: { tab },
  });
}

export function trackHandClickShuffle(tab?: string, source?: string): void {
  const now = Date.now();
  
  // 500ms 디바운스 (중복 클릭 방지)
  if (now - lastHandClickTime < HAND_CLICK_DEBOUNCE) {
    return;
  }
  lastHandClickTime = now;
  
  trackEvent({
    eventName: 'hand_click_shuffle',
    properties: { tab, handMode: 'shuffle', handSource: source },
  });
}

export async function trackHandClickInsert(tab?: string, question?: string, source?: string): Promise<void> {
  const now = Date.now();
  
  // 500ms 디바운스 (중복 클릭 방지)
  if (now - lastHandClickTime < HAND_CLICK_DEBOUNCE) {
    return;
  }
  lastHandClickTime = now;
  
  // 질문 해시 (개인정보 보호)
  const questionHash = question ? await hashQuestion(question) : undefined;
  
  trackEvent({
    eventName: 'hand_click_insert',
    properties: { tab, handMode: 'insert', handSource: source, questionHash, questionLen: question?.length },
  });
}

export async function trackSuggestedQuestionSubmit(tab?: string, question?: string, source?: string): Promise<void> {
  // 질문 해시 (개인정보 보호)
  const questionHash = question ? await hashQuestion(question) : undefined;
  
  trackEvent({
    eventName: 'suggested_question_submit',
    properties: { tab, handSource: source, questionHash, questionLen: question?.length },
  });
}

// ============================================================
// 스크롤 추적 (선택적)
// ============================================================

let lastScrollPercent = 0;

export function trackScroll(percent: number): void {
  // 25% 단위로만 기록
  const milestone = Math.floor(percent / 25) * 25;
  if (milestone > lastScrollPercent) {
    lastScrollPercent = milestone;
    trackEvent({
      eventName: 'scroll',
      properties: { percent: milestone },
    });
  }
}

// ============================================================
// 정리
// ============================================================

export function cleanupAnalytics(): void {
  if (pingIntervalId) {
    clearInterval(pingIntervalId);
    pingIntervalId = null;
  }
}
