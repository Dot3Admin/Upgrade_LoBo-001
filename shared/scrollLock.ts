/**
 * 🔓 V654.2: 단일 스크롤 락 관리자
 * 
 * 목적: 여러 컴포넌트에서 각자 방식으로 scroll-lock을 걸어 오염되는 문제 방지
 * 원칙:
 * 1. 인라인 스타일 대신 단일 CSS 클래스만 사용
 * 2. lockScroll/unlockScroll 유틸만 호출
 * 3. 모든 락/언락에 console.trace로 호출자 추적
 */

const SCROLL_LOCK_CLASS = "scroll-locked";

// 현재 락을 건 이유들 (여러 곳에서 동시에 락을 걸 경우)
const lockReasons = new Set<string>();

/**
 * 스크롤 락 - body에 단일 클래스 적용
 * @param reason - 락을 거는 이유 (디버깅용)
 */
export function lockScroll(reason: string): void {
  const wasEmpty = lockReasons.size === 0;
  lockReasons.add(reason);

  console.log(`[SCROLL_LOCK:ON] reason="${reason}", reasons=[${Array.from(lockReasons).join(", ")}]`);
  console.trace("[SCROLL_LOCK:ON] caller trace");

  if (wasEmpty) {
    // 실제 락 적용
    document.body.classList.add(SCROLL_LOCK_CLASS);
    document.documentElement.classList.add(SCROLL_LOCK_CLASS);
  }
}

/**
 * 스크롤 언락 - 해당 reason 제거, 모든 reason이 제거되면 락 해제
 * @param reason - 언락하려는 이유 (lockScroll과 매칭되어야 함)
 */
export function unlockScroll(reason: string): void {
  lockReasons.delete(reason);

  console.log(`[SCROLL_LOCK:OFF] reason="${reason}", reasons=[${Array.from(lockReasons).join(", ")}]`);
  console.trace("[SCROLL_LOCK:OFF] caller trace");

  if (lockReasons.size === 0) {
    // 모든 락 해제
    document.body.classList.remove(SCROLL_LOCK_CLASS);
    document.documentElement.classList.remove(SCROLL_LOCK_CLASS);
  }
}

/**
 * 강제 언락 - 모든 락을 무조건 해제 (SharePage 진입 등 안전장치)
 * @param tag - 로그 태그
 */
export function forceUnlockScroll(tag = "FORCE"): void {
  console.log(`[SCROLL_LOCK:FORCE_UNLOCK] tag="${tag}", clearing reasons=[${Array.from(lockReasons).join(", ")}]`);
  console.trace("[SCROLL_LOCK:FORCE_UNLOCK] caller trace");

  lockReasons.clear();
  document.body.classList.remove(SCROLL_LOCK_CLASS);
  document.documentElement.classList.remove(SCROLL_LOCK_CLASS);
  
  // 레거시 클래스도 제거
  document.body.classList.remove("callnask-scroll-lock");
  document.documentElement.classList.remove("callnask-scroll-lock");
  
  // 인라인 스타일 오염도 청소
  document.body.style.overflow = "";
  document.body.style.position = "";
  document.body.style.height = "";
  document.body.style.width = "";
  document.body.style.top = "";
  document.body.style.left = "";
  document.body.style.right = "";
  document.body.style.bottom = "";
  document.documentElement.style.overflow = "";
  document.documentElement.style.position = "";
  
  const root = document.getElementById("root");
  if (root) {
    root.style.overflow = "";
    root.style.height = "";
    root.style.position = "";
  }
}

/**
 * 현재 스크롤 락 상태 조회
 */
export function isScrollLocked(): boolean {
  return lockReasons.size > 0;
}

/**
 * 현재 락 이유 목록 조회
 */
export function getScrollLockReasons(): string[] {
  return Array.from(lockReasons);
}
