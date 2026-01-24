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
 * 🚀 GA4: 사이트 첫 방문 및 유입 경로 추적 시작
 * [EVENT 01] anonymous_session_start
 * 트리거: 사용자가 처음 사이트 방문 시 (Landing)
 */
// ------------------------------------------------------------
// TypeScript 전역 선언: index.html에 정의된 gtag 사용
declare global {
  interface Window {
    gtag: (command: string, eventName: string, eventParams?: Record<string, any>) => void;
  }
}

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
    'entry_url': window.location.pathname
  });

  console.log("✅ [GA4] 첫 방문 유입 추적 활성화:", { utmSource, refId });
};

trackEntryAndSession();
// ------------------------------------------------------------
// 🚀 GA4: 사이트 첫 방문 및 유입 경로 추적 종료

/**
 * 🚀 GA4: 기존 사용자 재방문 추적 시작
 * [EVENT] return_session
 * 트리거: 기존 방문 기록이 있는 사용자가 사이트 재방문 시
 */
// ------------------------------------------------------------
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
    'platform_name': 'myDelu_web'
  });

  console.log("✅ [GA4] 재방문 유저 추적 활성화:", { daysSinceLast, storyCount });
};

if (typeof window !== 'undefined') {
  // 예시: 기존 데이터가 있는 경우에만 실행
  // trackReturnSession(lastVisitData, totalCount, savedStories);
}
// ------------------------------------------------------------
// 🚀 GA4: 기존 사용자 재방문 추적 종료

import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import "./i18n";

createRoot(document.getElementById("root")!).render(<App />);
