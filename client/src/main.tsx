// --- DEBUG CODE START ---
if (import.meta.env.DEV) {
  const wrap = (name: string, fn: any) =>
    function (this: any, ...args: any[]) {
      console.log(`🚨 [NAV DETECTED] ${name}`, args);
      console.log("👇 Call Stack:", new Error().stack);
      return fn.apply(this, args);
    };

  history.pushState = wrap("pushState", history.pushState);
  history.replaceState = wrap("replaceState", history.replaceState);

  window.addEventListener("popstate", () => {
    console.log("🚨 [NAV] popstate ->", location.href);
  });
}
// --- DEBUG CODE END ---

/**
 * 🚀 GA4: 방문자 추적 시스템
 * - anonymous_session_start: 첫 방문자
 * - return_session: 재방문자
 */
// ------------------------------------------------------------
declare global {
  interface Window {
    gtag: (command: string, eventName: string, eventParams?: Record<string, any>) => void;
  }
}

const VISITOR_ID_KEY = 'summon_visitor_id';
const LAST_VISIT_KEY = 'summon_last_visit';
const SESSION_COUNT_KEY = 'summon_session_count';
const SAVED_FANFICS_KEY = 'saved_fanfics';

const trackEntryAndSession = (): void => {
  if (typeof window === 'undefined' || !window.gtag) return;

  const urlParams = new URLSearchParams(window.location.search);
  const refId = urlParams.get('ref') || 'none';
  const utmSource = urlParams.get('utm_source') || 'organic';

  window.gtag('event', 'anonymous_session_start', {
    'source': utmSource,
    'referrer_id': refId,
    'medium': urlParams.get('utm_medium') || 'direct',
    'is_viral': refId !== 'none' ? 'true' : 'false',
    'country': navigator.language,
    'platform_name': 'myDelu_web',
    'entry_url': window.location.pathname,
    'session_type': 'first',
    'is_returning': 'false'
  });

  console.log("✅ [GA4] 첫 방문 유입 추적 활성화:", { utmSource, refId });
};

const trackReturnSession = (
  daysSinceLast: number, 
  totalSessions: number, 
  storyCount: number
): void => {
  if (typeof window === 'undefined' || !window.gtag) return;

  window.gtag('event', 'return_session', {
    'days_since_last_visit': daysSinceLast,
    'total_previous_sessions': totalSessions,
    'previous_story_count': storyCount,
    'last_active_scene': 0,
    'platform_name': 'myDelu_web',
    'session_type': 'return',
    'is_returning': 'true'
  });

  console.log("✅ [GA4] 재방문 유저 추적 활성화:", { daysSinceLast, storyCount });
};

const initGA4Tracking = (): void => {
  if (typeof window === 'undefined') return;

  const visitorId = localStorage.getItem(VISITOR_ID_KEY);
  const lastVisit = localStorage.getItem(LAST_VISIT_KEY);
  const sessionCount = parseInt(localStorage.getItem(SESSION_COUNT_KEY) || '0', 10);

  if (visitorId && lastVisit) {
    const lastVisitDate = new Date(lastVisit);
    const now = new Date();
    const daysSinceLast = Math.floor((now.getTime() - lastVisitDate.getTime()) / (1000 * 60 * 60 * 24));

    let storyCount = 0;
    try {
      const savedFanfics = JSON.parse(localStorage.getItem(SAVED_FANFICS_KEY) || '[]');
      storyCount = Array.isArray(savedFanfics) ? savedFanfics.length : 0;
    } catch (e) {
      storyCount = 0;
    }

    trackReturnSession(daysSinceLast, sessionCount, storyCount);

    localStorage.setItem(SESSION_COUNT_KEY, String(sessionCount + 1));
  } else {
    trackEntryAndSession();

    if (!visitorId) {
      const newVisitorId = `visitor_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      localStorage.setItem(VISITOR_ID_KEY, newVisitorId);
    }
    localStorage.setItem(SESSION_COUNT_KEY, '1');
  }

  localStorage.setItem(LAST_VISIT_KEY, new Date().toISOString());
};

initGA4Tracking();
// ------------------------------------------------------------
// 🚀 GA4: 방문자 추적 시스템 종료

import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import "./i18n";

createRoot(document.getElementById("root")!).render(<App />);
