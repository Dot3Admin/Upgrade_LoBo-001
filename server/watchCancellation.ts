/**
 * 🔐 V81.1: Watch Mode 취소 시스템 - 공유 모듈
 * 
 * routes.ts와 watchModeGenerator.ts에서 공통으로 사용
 * LLM 호출 중에도 취소 상태를 체크하여 즉시 중단 가능
 */

// 취소된 groupChatId Set
const canceledGroupChatIds = new Set<number>();

// 취소된 watchRunId Set
const canceledWatchRuns = new Set<string>();

// 캐시 정리 콜백 (routes.ts에서 등록)
type CacheCleanupCallback = (groupChatId: number) => void;
const cacheCleanupCallbacks: CacheCleanupCallback[] = [];

// TTL 상수
const WATCH_RUN_CANCEL_TTL_MS = 10 * 60 * 1000; // 10분

/**
 * 캐시 정리 콜백 등록 (routes.ts에서 호출)
 */
export function registerCacheCleanupCallback(callback: CacheCleanupCallback): void {
  cacheCleanupCallbacks.push(callback);
}

/**
 * groupChatId 기반 취소 체크
 */
export function isGroupChatCanceled(groupChatId: number): boolean {
  return canceledGroupChatIds.has(groupChatId);
}

/**
 * watchRunId 기반 취소 체크
 */
export function isWatchRunCanceled(watchRunId: string): boolean {
  return canceledWatchRuns.has(watchRunId);
}

/**
 * Watch Run 취소 등록
 */
export function cancelWatchRun(watchRunId: string): void {
  canceledWatchRuns.add(watchRunId);
  setTimeout(() => canceledWatchRuns.delete(watchRunId), WATCH_RUN_CANCEL_TTL_MS);
  console.log(`[WATCH_CANCEL] watchRunId=${watchRunId}`);
}

/**
 * 🔐 V60.7: groupChatId 기반 Watch 완전 취소 (idempotent)
 * LLM 생성 중에도 즉시 취소 가능
 */
export function cancelWatchByGroupChatId(groupChatId: number): void {
  const wasAlreadyCanceled = canceledGroupChatIds.has(groupChatId);
  if (wasAlreadyCanceled) {
    console.log(`[WATCH_CANCEL_BY_GROUPCHAT] groupChatId=${groupChatId} - 이미 취소됨 (idempotent skip)`);
    return;
  }
  
  canceledGroupChatIds.add(groupChatId);
  
  // 해당 groupChatId로 시작하는 모든 watchRunId 정리
  const prefix = `${groupChatId}:`;
  let purgedCount = 0;
  for (const watchRunId of canceledWatchRuns) {
    if (watchRunId.startsWith(prefix)) {
      canceledWatchRuns.delete(watchRunId);
      purgedCount++;
    }
  }
  
  // 등록된 캐시 정리 콜백 호출
  for (const callback of cacheCleanupCallbacks) {
    try {
      callback(groupChatId);
    } catch (e) {
      console.error(`[WATCH_CANCEL] Cache cleanup callback error:`, e);
    }
  }
  
  console.log(`[WATCH_CANCEL_BY_GROUPCHAT] groupChatId=${groupChatId} - Watch 상태 초기화 완료 (purged ${purgedCount} watchRunIds)`);
  
  // 5초 후 취소 해제 (새 Watch 시작 허용)
  setTimeout(() => {
    canceledGroupChatIds.delete(groupChatId);
    console.log(`[WATCH_CANCEL_BY_GROUPCHAT] groupChatId=${groupChatId} - 취소 해제, 새 Watch 가능`);
  }, 5000);
}

/**
 * 🎯 V81.1: Watch 취소 상태 체크 및 에러 throw
 * LLM 호출 전/중에 호출하여 취소 시 즉시 중단
 */
export function checkWatchCancellation(groupChatId: number, context: string): void {
  if (isGroupChatCanceled(groupChatId)) {
    console.log(`[WATCH_ABORTED] groupChatId=${groupChatId} context=${context} - 사용자 취소로 중단`);
    throw new WatchCancellationError(groupChatId, context);
  }
}

/**
 * Watch 취소 에러 클래스
 */
export class WatchCancellationError extends Error {
  public readonly groupChatId: number;
  public readonly context: string;
  
  constructor(groupChatId: number, context: string) {
    super(`Watch canceled for groupChatId=${groupChatId} at ${context}`);
    this.name = 'WatchCancellationError';
    this.groupChatId = groupChatId;
    this.context = context;
  }
}
