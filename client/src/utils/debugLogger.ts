/**
 * V641.22: Debug Kill Switch 시스템
 * - 기본 OFF, URL에 ?debug=1 있을 때만 활성화
 * - 로그만 제한, 이벤트 처리/버퍼 업데이트는 정상 실행
 * - chunk 로그 샘플링 (1st, 10th마다)
 * - complete 시 run summary 출력
 */

interface DebugState {
  enabled: boolean;
  runId: string | null;
  logCount: number;
  chunkCount: number;
  totalBytes: number;
  firstChunkTs: number | null;
  lastChunkTs: number | null;
  bufferModes: Record<string, number>; // APPEND, REPLACE, OVERLAP_TRIM 카운트
  seqDrops: number;
  logLimitReached: boolean;
}

const MAX_LOGS_PER_RUN = 200;
const CHUNK_SAMPLE_INTERVAL = 10; // 10개당 1개 샘플

let debugState: DebugState = {
  enabled: false,
  runId: null,
  logCount: 0,
  chunkCount: 0,
  totalBytes: 0,
  firstChunkTs: null,
  lastChunkTs: null,
  bufferModes: { APPEND: 0, REPLACE: 0, OVERLAP_TRIM: 0 },
  seqDrops: 0,
  logLimitReached: false,
};

// URL에서 ?debug=1 확인
export function isDebugEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return (window as any).__debugEnabled === true;
}

// 디버그 세션 시작 (새 runId)
export function startDebugSession(runId: string): void {
  if (!isDebugEnabled()) return;
  
  debugState = {
    enabled: true,
    runId,
    logCount: 0,
    chunkCount: 0,
    totalBytes: 0,
    firstChunkTs: null,
    lastChunkTs: null,
    bufferModes: { APPEND: 0, REPLACE: 0, OVERLAP_TRIM: 0 },
    seqDrops: 0,
    logLimitReached: false,
  };
  console.log(`[DEBUG_SESSION] ▶ START runId=${runId} maxLogs=${MAX_LOGS_PER_RUN}`);
}

// 디버그 세션 종료 + Run Summary 출력
export function endDebugSession(finalLen: number): void {
  if (!debugState.enabled && !debugState.runId) return;
  
  const duration = debugState.firstChunkTs && debugState.lastChunkTs 
    ? debugState.lastChunkTs - debugState.firstChunkTs 
    : 0;
  
  console.log(`
╔══════════════════════════════════════════════════════════╗
║                    🏁 RUN SUMMARY                        ║
╠══════════════════════════════════════════════════════════╣
║ runId: ${(debugState.runId || 'N/A').padEnd(47)}║
║ totalChunks: ${String(debugState.chunkCount).padEnd(42)}║
║ totalBytes: ${String(debugState.totalBytes).padEnd(43)}║
║ finalContentLen: ${String(finalLen).padEnd(38)}║
║ duration: ${String(duration + 'ms').padEnd(45)}║
║ bufferModes: APPEND=${debugState.bufferModes.APPEND} REPLACE=${debugState.bufferModes.REPLACE} OVERLAP=${debugState.bufferModes.OVERLAP_TRIM}
║ seqDrops: ${String(debugState.seqDrops).padEnd(45)}║
║ logCount: ${String(debugState.logCount).padEnd(45)}║
║ logLimitReached: ${String(debugState.logLimitReached).padEnd(38)}║
╚══════════════════════════════════════════════════════════╝
`);
  
  // 상태 리셋
  debugState.enabled = false;
}

// 로그 출력 가능 여부 (로그만 제한, 처리는 계속됨)
function canLog(): boolean {
  if (!debugState.enabled) return false;
  if (debugState.logCount >= MAX_LOGS_PER_RUN) {
    if (!debugState.logLimitReached) {
      console.log(`[DEBUG_LIMIT] ⚠ 로그 ${MAX_LOGS_PER_RUN}줄 도달 - 추가 로그 생략 (처리는 계속됨)`);
      debugState.logLimitReached = true;
    }
    return false;
  }
  return true;
}

// chunk 샘플링 여부 (1st, 10th마다)
function shouldSampleChunk(): boolean {
  const n = debugState.chunkCount;
  if (n === 1) return true;
  if (n % CHUNK_SAMPLE_INTERVAL === 0) return true;
  return false;
}

// chunk 통계 기록 (항상 호출 - 로그 여부와 무관)
export function recordChunk(incomingLen: number, mode: string): void {
  debugState.chunkCount++;
  debugState.totalBytes += incomingLen;
  
  if (!debugState.firstChunkTs) {
    debugState.firstChunkTs = Date.now();
  }
  debugState.lastChunkTs = Date.now();
  
  // 버퍼 모드 통계
  if (mode in debugState.bufferModes) {
    debugState.bufferModes[mode as keyof typeof debugState.bufferModes]++;
  }
  
  // 샘플링된 chunk만 로그 출력
  if (canLog() && shouldSampleChunk()) {
    debugState.logCount++;
    console.log(`[CHUNK#${debugState.chunkCount}] len=${incomingLen} mode=${mode} total=${debugState.totalBytes}`);
  }
}

// ES_LIFECYCLE 로그
export function logESLifecycle(action: string, esId: string, room: string, activeEsCount: number, reason?: string): void {
  if (!canLog()) return;
  debugState.logCount++;
  console.log(`[ES_LIFECYCLE] ${action} esId=${esId} room=${room} activeEs=${activeEsCount}${reason ? ` reason=${reason}` : ''}`);
}

// SEQ 드롭 기록 (항상 - 통계용)
export function recordSeqDrop(): void {
  debugState.seqDrops++;
  
  // 로그는 샘플링
  if (canLog() && debugState.seqDrops <= 5) {
    debugState.logCount++;
    console.log(`[SEQ_DROP] count=${debugState.seqDrops}`);
  }
}

// 일반 디버그 로그
export function debugLog(tag: string, message: string): void {
  if (!canLog()) return;
  debugState.logCount++;
  console.log(`[${tag}] ${message}`);
}

// 현재 디버그 상태 조회
export function getDebugState(): Readonly<DebugState> {
  return { ...debugState };
}

// 디버그 모드 초기화 (페이지 로드 시 window 플래그 설정)
export function initDebugMode(): void {
  if (typeof window === 'undefined') return;
  
  const params = new URLSearchParams(window.location.search);
  const enabled = params.get('debug') === '1';
  (window as any).__debugEnabled = enabled;
  
  if (enabled) {
    console.log('[DEBUG_MODE] 🔧 활성화 - 로그 200줄 제한, chunk 샘플링, run summary 출력');
  }
}
