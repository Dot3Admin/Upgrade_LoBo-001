/**
 * V641.22: Debug Kill Switch 시스템
 * - 기본 OFF, URL에 ?debug=1 있을 때만 활성화
 * - runId당 최대 200줄 제한
 * - chunk 로그 샘플링 (1st, 10th, complete만)
 * - complete 후 자동 비활성화
 */

interface DebugState {
  enabled: boolean;
  runId: string | null;
  logCount: number;
  chunkCount: number;
  captureComplete: boolean;
}

const MAX_LOGS_PER_RUN = 200;
const CHUNK_SAMPLE_INTERVAL = 10; // 10개당 1개 샘플

let debugState: DebugState = {
  enabled: false,
  runId: null,
  logCount: 0,
  chunkCount: 0,
  captureComplete: false,
};

// URL에서 ?debug=1 확인
export function isDebugEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('debug') === '1';
}

// 디버그 세션 시작 (새 runId)
export function startDebugSession(runId: string): void {
  if (!isDebugEnabled()) return;
  
  debugState = {
    enabled: true,
    runId,
    logCount: 0,
    chunkCount: 0,
    captureComplete: false,
  };
  console.log(`[DEBUG_SESSION] ▶ START runId=${runId} maxLogs=${MAX_LOGS_PER_RUN}`);
}

// 디버그 세션 종료 (complete 후 자동 호출)
export function endDebugSession(): void {
  if (!debugState.enabled) return;
  
  console.log(`[DEBUG_SESSION] ■ END runId=${debugState.runId} totalLogs=${debugState.logCount} totalChunks=${debugState.chunkCount}`);
  debugState.captureComplete = true;
  debugState.enabled = false;
}

// 로그 출력 가능 여부 확인
function canLog(): boolean {
  if (!debugState.enabled) return false;
  if (debugState.captureComplete) return false;
  if (debugState.logCount >= MAX_LOGS_PER_RUN) {
    if (debugState.logCount === MAX_LOGS_PER_RUN) {
      console.log(`[DEBUG_LIMIT] ⚠ 로그 제한 도달 (${MAX_LOGS_PER_RUN}줄) - 추가 로그 생략`);
      debugState.logCount++; // 한 번만 경고
    }
    return false;
  }
  return true;
}

// chunk 샘플링 여부 (1st, 10th마다, complete)
function shouldSampleChunk(isComplete: boolean = false): boolean {
  debugState.chunkCount++;
  const n = debugState.chunkCount;
  
  // 첫 번째, 10번째 간격, complete는 항상 출력
  if (isComplete) return true;
  if (n === 1) return true;
  if (n % CHUNK_SAMPLE_INTERVAL === 0) return true;
  return false;
}

// ES_LIFECYCLE 로그
export function logESLifecycle(action: 'OPEN' | 'CLOSE', esId: string, room: string, activeEsCount: number, reason?: string): void {
  if (!canLog()) return;
  debugState.logCount++;
  console.log(`[ES_LIFECYCLE] ${action} esId=${esId} room=${room} activeEsCount=${activeEsCount}${reason ? ` reason=${reason}` : ''} ts=${Date.now()}`);
}

// DUPTRACE_CHUNK 로그 (샘플링 적용)
export function logChunk(data: {
  seq: number;
  incomingLen: number;
  isComplete?: boolean;
  dropped?: boolean;
  mode?: string;
}): void {
  if (!canLog()) return;
  
  const isComplete = data.isComplete ?? false;
  if (!shouldSampleChunk(isComplete)) return;
  
  debugState.logCount++;
  const label = isComplete ? 'COMPLETE' : `CHUNK#${debugState.chunkCount}`;
  console.log(`[DUPTRACE_${label}] seq=${data.seq} len=${data.incomingLen} mode=${data.mode || 'N/A'} dropped=${data.dropped ? 1 : 0}`);
}

// DUPTRACE_BUFFER 로그
export function logBuffer(data: {
  key: string;
  mode: string;
  prevLen: number;
  incomingLen: number;
  nextLen: number;
  overlapLen?: number;
}): void {
  if (!canLog()) return;
  
  // 버퍼 로그도 샘플링
  if (debugState.chunkCount > 1 && debugState.chunkCount % CHUNK_SAMPLE_INTERVAL !== 0) return;
  
  debugState.logCount++;
  console.log(`[DUPTRACE_BUFFER] key=${data.key} mode=${data.mode} prev=${data.prevLen} in=${data.incomingLen} next=${data.nextLen} overlap=${data.overlapLen || 0}`);
}

// SEQ 드롭 로그
export function logSeqDrop(seq: number, lastSeq: number, reason: string): void {
  if (!canLog()) return;
  debugState.logCount++;
  console.log(`[SEQ_DROP] seq=${seq} lastSeq=${lastSeq} reason=${reason}`);
}

// SEQ OK 로그 (샘플링 적용)
export function logSeqOk(seq: number): void {
  if (!canLog()) return;
  // SEQ OK는 10개당 1개만
  if (debugState.chunkCount % CHUNK_SAMPLE_INTERVAL !== 0 && debugState.chunkCount !== 1) return;
  debugState.logCount++;
  console.log(`[SEQ_OK] seq=${seq} chunk#=${debugState.chunkCount}`);
}

// MERGE 로그
export function logMerge(action: string, details: string): void {
  if (!canLog()) return;
  debugState.logCount++;
  console.log(`[MERGE_${action}] ${details}`);
}

// 일반 디버그 로그 (중요 이벤트만)
export function debugLog(tag: string, message: string): void {
  if (!canLog()) return;
  debugState.logCount++;
  console.log(`[${tag}] ${message}`);
}

// 현재 디버그 상태 조회
export function getDebugState(): Readonly<DebugState> {
  return { ...debugState };
}

// 디버그 모드 초기화 (페이지 로드 시)
export function initDebugMode(): void {
  if (isDebugEnabled()) {
    console.log('[DEBUG_MODE] 🔧 디버그 모드 활성화 - ?debug=1 감지');
  }
}
