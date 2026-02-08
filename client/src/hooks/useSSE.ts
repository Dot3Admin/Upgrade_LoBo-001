import { useEffect, useRef, useReducer } from 'react';
import { isDebugEnabled, logESLifecycle, startDebugSession, endDebugSession } from '@/utils/debugLogger';
import { flushSync } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import { cleanAgentName, isValidAgentName } from '@/utils/streamParser';

// ═══════════════════════════════════════════════════════════════════════════════
// 🔍 DUPTRACE: 중복 콘텐츠 디버깅용 전역 카운터 및 상태
// ═══════════════════════════════════════════════════════════════════════════════
let _esIdCounter = 0;
let _currentRunId = '';
const _recentChunkSigs = new Map<string, string[]>(); // key -> 최근 50개 시그니처

// 🔧 V641.21: seq 기반 중복 드롭
const _lastSeqMap = new Map<string, number>(); // streamKey -> lastSeq
let _activeEsCount = 0; // 현재 활성 EventSource 개수

// ═══════════════════════════════════════════════════════════════════════════════
// 🔧 V641.33: 누적(Accumulative) vs 델타(Delta) 자동 판별 시스템
// - 서버가 누적 스트리밍을 보내도 중복 방지
// - 서버가 델타 스트리밍을 보내도 정상 동작
// ═══════════════════════════════════════════════════════════════════════════════
interface StreamState {
  lastSeq: number;
  lastText: string;
  lastLen: number;
}
const _streamStateMap = new Map<string, StreamState>(); // streamKey -> state

export function getStreamState(streamKey: string): StreamState {
  return _streamStateMap.get(streamKey) || { lastSeq: 0, lastText: '', lastLen: 0 };
}

export function resetStreamState(streamKey: string): void {
  _streamStateMap.delete(streamKey);
  _lastSeqMap.delete(streamKey);
  _recentChunkSigs.delete(streamKey);
  console.log(`[🔧 V641.33] Stream state reset: ${streamKey}`);
}

export function resetAllStreamStates(): void {
  _streamStateMap.clear();
  _lastSeqMap.clear();
  _recentChunkSigs.clear();
  console.log(`[🔧 V662] All stream states reset (new session)`);
}

// 🎯 V641.33: 누적/델타 판별 및 정규화 - 실제 "추가된 내용"만 반환
export function normalizeStreamingContent(
  streamKey: string, 
  incomingText: string, 
  seq: number | undefined
): { delta: string; isAccumulative: boolean; shouldDrop: boolean } {
  const state = _streamStateMap.get(streamKey) || { lastSeq: 0, lastText: '', lastLen: 0 };
  
  // 1. 완전히 동일한 텍스트면 드롭
  if (incomingText === state.lastText) {
    console.log(`[🔧 V641.33 DROP] 동일 텍스트: ${streamKey} len=${incomingText.length}`);
    return { delta: '', isAccumulative: false, shouldDrop: true };
  }
  
  // 2. seq 중복 체크 (있을 경우만)
  if (seq !== undefined && seq <= state.lastSeq && seq !== 0) {
    console.log(`[🔧 V641.33 DROP] seq 중복: ${streamKey} seq=${seq} <= lastSeq=${state.lastSeq}`);
    return { delta: '', isAccumulative: false, shouldDrop: true };
  }
  
  // 3. 누적(Accumulative) 판별: incoming이 lastText로 시작하고 더 길면 누적
  const isAccumulative = state.lastText.length > 0 && 
                         incomingText.length >= state.lastText.length && 
                         incomingText.startsWith(state.lastText);
  
  let delta: string;
  if (isAccumulative) {
    // 누적 스트리밍: 새로 추가된 부분만 추출
    delta = incomingText.slice(state.lastText.length);
    if (delta.length === 0) {
      // 추가된 내용이 없으면 드롭
      console.log(`[🔧 V641.33 DROP] 누적이지만 추가 내용 없음: ${streamKey}`);
      return { delta: '', isAccumulative: true, shouldDrop: true };
    }
  } else {
    // 델타 스트리밍: 전체가 새 내용
    delta = incomingText;
  }
  
  // 상태 업데이트
  _streamStateMap.set(streamKey, {
    lastSeq: seq ?? state.lastSeq + 1,
    lastText: isAccumulative ? incomingText : state.lastText + incomingText,
    lastLen: isAccumulative ? incomingText.length : state.lastLen + incomingText.length
  });
  
  if (seq !== undefined && seq % 50 === 0) {
    console.log(`[🔧 V641.33] streamKey=${streamKey} seq=${seq} mode=${isAccumulative ? 'ACCUM' : 'DELTA'} deltaLen=${delta.length} totalLen=${_streamStateMap.get(streamKey)?.lastLen}`);
  }
  
  return { delta, isAccumulative, shouldDrop: false };
}

// ═══════════════════════════════════════════════════════════════════════════════
// 🔧 V641.32: 모듈 레벨 글로벌 EventSource 관리
// - 각 컴포넌트의 eventSourceRef가 아닌 전역 변수로 단일 ES 보장
// - 컴포넌트 unmount/remount 시에도 기존 ES를 올바르게 추적
// ═══════════════════════════════════════════════════════════════════════════════
let _globalEventSource: EventSource | null = null;
let _globalEsId: number = 0;
let _connectInFlight: boolean = false; // 연결 진행 중 락
let _effectRunCounter: number = 0; // 디버깅용 effect 실행 카운터

export function getGlobalEventSource(): EventSource | null {
  return _globalEventSource;
}

export function closeGlobalEventSource(reason: string): void {
  if (_globalEventSource) {
    const closingEsId = _globalEsId;
    console.log(`[🔄 V641.32 GLOBAL_CLOSE] esId=${closingEsId} reason=${reason} activeEsCount=${_activeEsCount}`);
    decrementActiveEs();
    _globalEventSource.close();
    _globalEventSource = null;
    _globalEsId = 0;
    console.log(`[✅ V641.32 GLOBAL_CLOSED] esId=${closingEsId} activeEsCount=${_activeEsCount}`);
  }
}

// 🔧 V654.6: 마지막으로 서버로부터 메시지를 받은 시간 추적
let _lastServerMessageTime: number = 0;

// 🔧 V663: createAndBindEventSource용 - hook에서 설정한 onmessage 핸들러 참조
let _currentOnMessageHandler: ((event: MessageEvent) => void) | null = null;
let _hookEventSourceRef: { current: EventSource | null } | null = null;

// 🔧 V655: 구독 ACK 기반 시스템
let _clientId: string = '';
let _serverInstanceId: string = '';
let _subscribedRooms: Set<string> = new Set();
let _pendingAckCallbacks: Map<string, { resolve: () => void; reject: (err: Error) => void }> = new Map();
let _activeRequestId: string = ''; // 현재 활성 requestId (이벤트 드롭용)
let _activeRoomKey: string = ''; // 현재 활성 roomKey (이벤트 드롭용)

// 🔧 V655: 클라이언트 ID 조회
export function getSSEClientId(): string {
  return _clientId;
}

// 🔧 V655: 서버 인스턴스 ID 조회
export function getServerInstanceId(): string {
  return _serverInstanceId;
}

// 🔧 V655: 활성 requestId 설정 (콘텐츠 생성 시 호출)
export function setActiveRequestId(requestId: string, roomKey: string): void {
  _activeRequestId = requestId;
  _activeRoomKey = roomKey;
  console.log(`[🔧 V655] setActiveRequestId: requestId=${requestId}, roomKey=${roomKey}`);
}

// 🔧 V655: 활성 requestId 초기화
export function clearActiveRequestId(): void {
  _activeRequestId = '';
  _activeRoomKey = '';
}

// 🔧 V655: 이벤트 드롭 규칙 검사
export function shouldDropEvent(eventRoomKey: string | undefined, eventRequestId: string | undefined): { drop: boolean; reason: string } {
  // roomKey가 없는 이벤트는 글로벌 이벤트로 간주하고 허용
  if (!eventRoomKey) {
    return { drop: false, reason: '' };
  }
  
  // 활성 roomKey가 없으면 모든 이벤트 허용
  if (!_activeRoomKey) {
    return { drop: false, reason: '' };
  }
  
  // roomKey 불일치 - 드롭
  if (eventRoomKey !== _activeRoomKey) {
    return { drop: true, reason: `roomKey mismatch: expected=${_activeRoomKey}, got=${eventRoomKey}` };
  }
  
  // requestId가 있고 불일치하면 드롭
  if (_activeRequestId && eventRequestId && eventRequestId !== _activeRequestId) {
    return { drop: true, reason: `requestId mismatch: expected=${_activeRequestId}, got=${eventRequestId}` };
  }
  
  return { drop: false, reason: '' };
}

export function updateLastServerMessageTime(): void {
  _lastServerMessageTime = Date.now();
}

// 🔧 V663: Stale 판정 - OPEN이면 무조건 정상, CONNECTING 20초+ or CLOSED만 stale
export function isSSEConnectionStale(): boolean {
  const es = _globalEventSource;
  if (!es) return true;

  if (es.readyState === EventSource.OPEN) return false;

  if (es.readyState === EventSource.CLOSED) return true;

  const age = _lastServerMessageTime ? Date.now() - _lastServerMessageTime : Infinity;
  if (es.readyState === EventSource.CONNECTING && age > 20000) {
    console.log(`[⚠️ V663 STALE] CONNECTING 상태 ${age}ms 지속 - stale 처리`);
    return true;
  }

  return false;
}

// 🔧 V663: 공용 ES 생성 + 바인딩 함수 (hook effect와 forceSSEReconnect 모두 사용)
export function createAndBindEventSource(url: string): EventSource {
  const esId = ++_esIdCounter;
  incrementActiveEs();
  const room = _hookEventSourceRef?.current ? 'reconnect' : 'unknown';

  // 🔧 V664: pre-generate clientId and include in URL so server uses it
  // This ensures clientId is known even if the 'connected' event is lost
  const preGenClientId = `cli_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  _clientId = preGenClientId;
  const separator = url.includes('?') ? '&' : '?';
  const urlWithClientId = `${url}${separator}clientId=${encodeURIComponent(preGenClientId)}`;

  console.log(`[SSE_OPEN] esId=${esId} reason=createAndBind preClientId=${preGenClientId}`);
  console.log(`[ES_LIFECYCLE] runId=${getCurrentRunId()} OPEN esId=${esId} room=${room} activeEsCount=${getActiveEsCount()} url=${urlWithClientId} ts=${Date.now()}`);

  const es = new EventSource(urlWithClientId);
  _globalEventSource = es;
  _globalEsId = esId;
  _connectInFlight = false;
  (es as any)._esId = esId;

  if (_hookEventSourceRef) {
    _hookEventSourceRef.current = es;
  }

  es.onopen = () => {
    _lastServerMessageTime = Date.now();
    _connectInFlight = false;
    console.log(`[SSE_OPEN] esId=${esId} readyState=OPEN connected`);
    console.log(`[ES_LIFECYCLE] runId=${getCurrentRunId()} CONNECTED esId=${esId} readyState=${es.readyState}`);
  };

  es.onerror = () => {
    _connectInFlight = false;
    console.log(`[ES_LIFECYCLE] runId=${getCurrentRunId()} ERROR esId=${esId} readyState=${es.readyState}`);
  };

  if (_currentOnMessageHandler) {
    es.onmessage = _currentOnMessageHandler;
  } else {
    console.warn(`[⚠️ V663] createAndBindEventSource: _currentOnMessageHandler is null - ES created without onmessage handler`);
  }

  return es;
}

// 🔧 V663: 강제 SSE 재연결 - 즉시 새 ES 생성 (React effect 불필요)
export function forceSSEReconnect(reason: string): void {
  console.log(`[SSE_RECONNECT] reason=${reason}`);
  _subscribedRooms.clear();
  _pendingAckCallbacks.clear();
  _clientId = '';
  closeGlobalEventSource(`force_reconnect:${reason}`);
  createAndBindEventSource('/events');
}

// 🔧 V661: clientId가 할당될 때까지 대기 (connected 이벤트 수신 보장)
async function waitForClientId(timeoutMs: number = 5000): Promise<boolean> {
  if (_clientId) return true;
  return new Promise<boolean>((resolve) => {
    let waited = 0;
    const interval = setInterval(() => {
      waited += 50;
      if (_clientId) {
        clearInterval(interval);
        resolve(true);
      } else if (waited >= timeoutMs) {
        clearInterval(interval);
        console.log(`[⚠️ V661] waitForClientId 타임아웃 (${timeoutMs}ms)`);
        resolve(false);
      }
    }, 50);
  });
}

// 🔧 V663: SSE 연결 OPEN + clientId 확보 대기 (타임아웃 8초 - 모바일 대비)
async function waitForSSEReady(timeoutMs: number = 8000): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (_globalEventSource && _globalEventSource.readyState === EventSource.OPEN && _clientId) {
      console.log(`[SSE_OPEN] waitForSSEReady OK in ${Date.now() - start}ms, clientId=${_clientId}`);
      return true;
    }
    await new Promise(r => setTimeout(r, 100));
  }
  console.log(`[⚠️ V663] waitForSSEReady 타임아웃 ${timeoutMs}ms: hasES=${!!_globalEventSource}, readyState=${_globalEventSource?.readyState}, clientId=${_clientId ? 'set' : 'empty'}`);
  return false;
}

// 🔧 V663: ACK 기반 구독 보장 함수 - 콘텐츠 생성 전 호출 필수
export async function ensureSSESubscribed(roomKey: string, timeoutMs: number = 3000): Promise<boolean> {
  const es = _globalEventSource;
  const readyState = es?.readyState;
  const lastMsgAge = _lastServerMessageTime ? Date.now() - _lastServerMessageTime : -1;

  // 📊 필수 로그 1: 구독 전 상태
  console.log(`[SSE_STATUS_BEFORE_SUBSCRIBE]`, { readyState, lastMsgAge, clientId: _clientId ? 'set' : 'empty', roomKey });

  // 1. OPEN이면 stale 체크 없이 바로 subscribe 단계로
  const isOpen = es && readyState === EventSource.OPEN;

  if (!isOpen) {
    // OPEN이 아닌 경우만 재연결
    console.log(`[SSE_RECONNECT] reason=notOpen readyState=${readyState ?? 'null'}`);
    forceSSEReconnect('ensureSSESubscribed');
    const ready = await waitForSSEReady(8000);
    if (!ready) {
      console.log(`[❌ V663] SSE 재연결 실패 - 폴백 모드`);
      return false;
    }
  }

  // 2. clientId 확인 (V664: createAndBindEventSource에서 이미 pre-generate됨)
  if (!_clientId) {
    const hasId = await waitForClientId(3000);
    if (!hasId) {
      console.log(`[⚠️ V664] clientId still empty after pre-generation - SSE may not be connected`);
      return false;
    }
  }

  // 3. 이미 구독 중이면 성공
  if (_subscribedRooms.has(roomKey)) {
    console.log(`[SUBSCRIBE_ACK_OK] roomKey=${roomKey} (already subscribed)`);
    return true;
  }

  // 4. HTTP POST로 구독 요청
  const maxRetries = 2;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const result = await requestSubscribeViaHTTP(roomKey, timeoutMs);
      if (result) {
        _subscribedRooms.add(roomKey);
        console.log(`[SUBSCRIBE_ACK_OK] roomKey=${roomKey} clientId=${_clientId}`);
        return true;
      }
      console.log(`[⚠️ V663] 구독 실패, 재시도... (attempt ${attempt + 1}/${maxRetries})`);
    } catch (error) {
      console.log(`[❌ V663] 구독 오류 (attempt ${attempt + 1}/${maxRetries}):`, error);
    }
    if (attempt < maxRetries - 1) {
      await new Promise(r => setTimeout(r, 500));
    }
  }

  console.log(`[❌ V663] 구독 최종 실패: roomKey=${roomKey}`);
  return false;
}

// 🔧 V661: HTTP POST로 구독 요청 + 기존 onmessage 파이프라인으로 ACK 대기
async function requestSubscribeViaHTTP(roomKey: string, timeoutMs: number): Promise<boolean> {
  _pendingAckCallbacks.delete(roomKey);
  
  const ackPromise = new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => {
      _pendingAckCallbacks.delete(roomKey);
      console.log(`[⚠️ V661] ACK 타임아웃: roomKey=${roomKey}, timeout=${timeoutMs}ms`);
      resolve(false);
    }, timeoutMs);
    
    _pendingAckCallbacks.set(roomKey, {
      resolve: () => {
        clearTimeout(timer);
        _pendingAckCallbacks.delete(roomKey);
        resolve(true);
      },
      reject: () => {
        clearTimeout(timer);
        _pendingAckCallbacks.delete(roomKey);
        resolve(false);
      }
    });
  });
  
  try {
    console.log(`[🔧 V661] HTTP POST subscribe: clientId=${_clientId}, roomKey=${roomKey}`);
    const resp = await fetch('/events/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: _clientId, roomKey }),
    });
    
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      console.log(`[❌ V661] HTTP subscribe 실패: ${resp.status}`, err);
      _pendingAckCallbacks.delete(roomKey);
      return false;
    }
    
    console.log(`[🔧 V661] HTTP subscribe 성공, ACK 대기 중...`);
  } catch (error) {
    console.log(`[❌ V661] HTTP subscribe fetch 오류:`, error);
    _pendingAckCallbacks.delete(roomKey);
    return false;
  }
  
  return ackPromise;
}

// 🔧 V655: ACK 이벤트 핸들러 (onmessage에서 호출)
export function handleSSESubscribedAck(data: { roomKey: string; serverInstanceId: string; clientId: string; ts: number }): void {
  console.log(`[🔧 V655] ACK 수신: roomKey=${data.roomKey}, clientId=${data.clientId}, serverInstanceId=${data.serverInstanceId}`);
  
  // 서버 인스턴스 ID 및 클라이언트 ID 업데이트
  _serverInstanceId = data.serverInstanceId;
  if (data.clientId) {
    _clientId = data.clientId;
  }
  
  // 구독 확인
  _subscribedRooms.add(data.roomKey);
  
  // 대기 중인 콜백 해제
  const callback = _pendingAckCallbacks.get(data.roomKey);
  if (callback) {
    callback.resolve();
  }
}

export function resetSeqForStream(streamKey: string): void {
  _lastSeqMap.delete(streamKey);
  console.log(`[🔧 V641.21] Seq reset: ${streamKey}`);
}

export function getActiveEsCount(): number {
  return _activeEsCount;
}

export function incrementActiveEs(): void {
  _activeEsCount++;
}

export function decrementActiveEs(): void {
  _activeEsCount = Math.max(0, _activeEsCount - 1);
}

// runId 생성 함수 (생성 버튼 클릭 시 호출)
export function initDuptraceRunId(): string {
  _currentRunId = Date.now().toString(36);
  console.log(`[DUPTRACE_INIT] runId=${_currentRunId} ts=${Date.now()}`);
  return _currentRunId;
}

export function getCurrentRunId(): string {
  return _currentRunId || 'norun';
}

// chunk 시그니처 생성 (head60 + tail60)
function getChunkSig(content: string): string {
  if (!content) return 'EMPTY';
  const head = content.slice(0, 60).replace(/\n/g, '\\n');
  const tail = content.slice(-60).replace(/\n/g, '\\n');
  return `${head}...${tail}`;
}

// 최근 시그니처에 있는지 확인
function checkRecentSig(key: string, sig: string): boolean {
  const sigs = _recentChunkSigs.get(key) || [];
  return sigs.includes(sig);
}

// 시그니처 추가
function addRecentSig(key: string, sig: string): void {
  let sigs = _recentChunkSigs.get(key) || [];
  sigs.push(sig);
  if (sigs.length > 50) sigs = sigs.slice(-50);
  _recentChunkSigs.set(key, sigs);
}

// 🔧 V641.21: seq 검증 - seq <= lastSeq 면 drop
function shouldDropBySeq(streamKey: string, seq: number | undefined): boolean {
  if (seq === undefined) return false; // seq 없으면 검증 안 함 (하위 호환)
  const lastSeq = _lastSeqMap.get(streamKey) || 0;
  if (seq <= lastSeq) {
    console.log(`[🔧 V641.21 DROP] streamKey=${streamKey} seq=${seq} <= lastSeq=${lastSeq}`);
    return true;
  }
  _lastSeqMap.set(streamKey, seq);
  return false;
}
// ═══════════════════════════════════════════════════════════════════════════════

interface MessageWithSequence {
  groupChatId: number;
  message: any;
  sequence: number;
  eventId: string;
}

interface MessageState {
  pendingMessages: Map<string, MessageWithSequence>;
  lastProcessedSequence: number;
}

type MessageAction = 
  | { type: 'ADD_MESSAGE'; payload: MessageWithSequence }
  | { type: 'PROCESS_MESSAGE'; payload: { eventId: string; sequence: number } }
  | { type: 'CLEAR_ALL' };

function messageReducer(state: MessageState, action: MessageAction): MessageState {
  switch (action.type) {
    case 'ADD_MESSAGE': {
      const newPending = new Map(state.pendingMessages);
      newPending.set(action.payload.eventId, action.payload);
      return {
        ...state,
        pendingMessages: newPending
      };
    }
    case 'PROCESS_MESSAGE': {
      const newPending = new Map(state.pendingMessages);
      newPending.delete(action.payload.eventId);
      return {
        ...state,
        pendingMessages: newPending,
        lastProcessedSequence: action.payload.sequence
      };
    }
    case 'CLEAR_ALL': {
      return {
        pendingMessages: new Map(),
        lastProcessedSequence: -1
      };
    }
    default:
      return state;
  }
}

export function useSSE(isAuthenticated: boolean, currentUserId?: string, currentPath?: string, activeGroupChatId?: number | null, forceConnect?: boolean) {
  const queryClient = useQueryClient();
  const eventSourceRef = useRef<EventSource | null>(null);
  const sequenceCounterRef = useRef<number>(0);
  const currentUserIdRef = useRef<string | undefined>(currentUserId);
  const activeGroupChatIdRef = useRef<number | null | undefined>(activeGroupChatId);
  
  // Update refs when values change (but don't trigger reconnection)
  currentUserIdRef.current = currentUserId;
  activeGroupChatIdRef.current = activeGroupChatId;
  
  const [messageState, dispatch] = useReducer(messageReducer, {
    pendingMessages: new Map(),
    lastProcessedSequence: -1
  });

  // 🎯 커스텀 이벤트로 activeGroupChatId 업데이트 수신
  useEffect(() => {
    const handleActiveGroupChatChange = (event: CustomEvent) => {
      const newGroupChatId = event.detail?.groupChatId;
      if (newGroupChatId !== activeGroupChatIdRef.current) {
        activeGroupChatIdRef.current = newGroupChatId;
        // console.log(`[🎯 SSE] activeGroupChatId 업데이트: ${newGroupChatId}`);
      }
    };
    
    window.addEventListener('activeGroupChatChange' as any, handleActiveGroupChatChange);
    return () => {
      window.removeEventListener('activeGroupChatChange' as any, handleActiveGroupChatChange);
    };
  }, []);

  useEffect(() => {
    // 🎯 V66.1 FIX: window.location.pathname을 항상 우선 사용 (wouter 초기화 지연 문제 방지)
    // wouter의 useLocation이 초기 렌더링 시 '/'를 반환하는 문제가 있음
    const pathToCheck = window.location.pathname;
    
    // 🎯 V66.1: 더 관대한 경로 인식 - /api/embed/, /embed/, /callnask 모든 변형 지원
    // 🎯 V684: /callnask 랜딩 + /callnask/feed 게시판은 SSE 불필요
    const sseExclude = ['/callnask', '/callnask/', '/callnask/feed', '/callnask/feed/'];
    const isExactCallnaskFeed = sseExclude.includes(pathToCheck);
    const isGuestEmbedPath = !isExactCallnaskFeed && (
                             pathToCheck.includes('/callnask/') || 
                             pathToCheck.includes('/embed/') ||
                             pathToCheck.includes('/api/embed/') ||
                             pathToCheck.includes('/callnask-guest') ||
                             pathToCheck.startsWith('/callnask') ||
                             pathToCheck.startsWith('/embed') ||
                             pathToCheck.startsWith('/api/embed'));
    
    // 🎯 V66.1: forceConnect가 true이면 무조건 연결 (watchMode 활성화 시)
    const shouldConnect = isAuthenticated || isGuestEmbedPath || forceConnect;
    
    // 🔧 V641.32: 디버깅용 effect 실행 추적
    const effectRunId = ++_effectRunCounter;
    console.log(`[SSE_DECISION] effectRunId=${effectRunId}`, {
      path: pathToCheck,
      isAuthenticated,
      isGuestEmbedPath,
      forceConnect,
      shouldConnect,
      hasGlobalES: !!_globalEventSource,
      globalEsId: _globalEsId,
      connectInFlight: _connectInFlight,
      activeEsCount: _activeEsCount
    });
    console.log("[BUILD_STAMP] V641.33 running - useSSE connect");
    
    if (!shouldConnect) {
      // 🔧 V641.32: 글로벌 ES 사용
      if (_globalEventSource) {
        console.log('[🔒 SSE] 연결 조건 불충족 - 글로벌 연결 종료');
        closeGlobalEventSource('shouldConnect=false');
      }
      eventSourceRef.current = null;
      dispatch({ type: 'CLEAR_ALL' });
      return;
    }

    // 🔧 V641.32: 연결 중 락 체크 - 이미 연결 진행 중이면 스킵
    if (_connectInFlight) {
      console.log(`[⏭️ SSE SKIP] effectRunId=${effectRunId} - 연결 진행 중 (connectInFlight=true)`);
      return;
    }

    // 🔧 V663: OPEN이고 stale 아니면 재사용
    if (_globalEventSource && _globalEventSource.readyState !== EventSource.CLOSED && !isSSEConnectionStale()) {
      console.log(`[♻️ SSE REUSE] effectRunId=${effectRunId} esId=${_globalEsId} - 기존 글로벌 ES 재사용 (room 변경만)`);
      eventSourceRef.current = _globalEventSource;
      // 🔧 V663: onmessage 핸들러 + ref 등록 (forceSSEReconnect가 재사용할 수 있도록)
      _hookEventSourceRef = eventSourceRef;
      return;
    }
    
    // stale 또는 CLOSED면 닫고 재연결
    if (_globalEventSource) {
      closeGlobalEventSource('stale_or_closed');
    }

    // 🔧 V663: onmessage 핸들러를 먼저 정의하고 module-level에 저장
    // createAndBindEventSource와 hook effect 모두 이 핸들러를 사용
    const onMessageHandler = (event: MessageEvent) => {
      try {
        // 🔧 V654.6: 서버 메시지 수신 시간 업데이트 (stale 감지용)
        updateLastServerMessageTime();
        
        const data = JSON.parse(event.data);
        // console.log(`[📨 SSE RECEIVED] Type: ${data.type}, Event ID: ${data.eventId}`);
        
        // 🔧 V655: connected 이벤트에서 clientId, serverInstanceId 추출
        if (data.type === 'connected') {
          if (data.clientId) {
            _clientId = data.clientId;
          }
          if (data.serverInstanceId) {
            _serverInstanceId = data.serverInstanceId;
          }
          console.log(`[🔧 V655] SSE connected: clientId=${_clientId}, serverInstanceId=${_serverInstanceId}`);
          return;
        }
        
        // 🔧 V655: sse_subscribed_ack 이벤트 처리
        if (data.type === 'sse_subscribed_ack') {
          handleSSESubscribedAck(data);
          return;
        }
        
        // 🎯 추천 질문 전용 로그 (파란색 큰 글씨)
        if (data.type === 'suggested_questions') {
          console.log("%c[🎯 SUGGESTED QUESTIONS ARRIVED]", "color: blue; font-size: 16px; font-weight: bold;", data);
        }
        
        if (data.type === 'agent_update') {
          queryClient.invalidateQueries({ queryKey: ['/api/agents'] });
          queryClient.invalidateQueries({ queryKey: ['/api/admin/agents'] });
          queryClient.invalidateQueries({ queryKey: ['/api/agents/managed'] });
          queryClient.invalidateQueries({ queryKey: ['/api/conversations'] });
          
          console.log(`실시간 에이전트 아이콘 업데이트 수신됨 (에이전트 ID: ${data.agentId})`);
        } else if (data.type === 'agent_streaming_chunk') {
          // 🎬 실시간 타이핑: 부분 응답 수신
          const { groupChatId, agentId, agentIcon, agentColor, partialContent, userTurnId } = data;
          
          // 🎯 Step 225 FIX: agentName에서 시스템 태그 제거 (streamParser 사용)
          const agentName = cleanAgentName(data.agentName || '');
          
          // 🎯 Step 225: 시스템 태그만 남은 이름이면 스킵
          if (!isValidAgentName(agentName)) {
            console.log(`[🚫 SSE SKIP] 시스템 태그 이름 스킵: ${data.agentName}`);
            return;
          }
          
          // 🔧 V655: roomKey + requestId 기반 드롭 규칙
          const eventRoomKey = data.roomKey as string | undefined;
          const eventRequestId = data.requestId as string | undefined;
          const dropCheck = shouldDropEvent(eventRoomKey, eventRequestId);
          if (dropCheck.drop) {
            console.log(`[🚫 V655 DROP] ${dropCheck.reason}`);
            return;
          }
          
          // 🔧 V641.31: 단순화된 로직 - 드롭 금지 + 최초 1회 락
          const activeIdBefore = activeGroupChatIdRef.current;
          
          // 🎯 (2) groupChatId는 무조건 숫자화해서 사용
          const gid = Number(groupChatId);
          const isValidGid = Number.isFinite(gid);
          
          // 🎯 규칙 3: 최초 1회만 세팅 + 이후 변경 금지 (락)
          if (!activeGroupChatIdRef.current && isValidGid) {
            activeGroupChatIdRef.current = gid;
            console.log(`[🔐 V641.31 LOCK] activeGroupChatIdRef 최초 설정: gid=${gid}, before=${activeIdBefore}, after=${activeGroupChatIdRef.current}`);
          }
          
          // 🎯 (1) 리셋 지원: window에 ref 노출
          (window as any).__activeGroupChatIdRef = activeGroupChatIdRef;
          
          // 🎯 규칙 4(b): 스트리밍 이벤트 누적 카운트
          const streamCountKey = `streamCount_${gid}`;
          const prevCount = (window as any)[streamCountKey] || 0;
          const newCount = prevCount + 1;
          (window as any)[streamCountKey] = newCount;
          
          // 🔍 V656: 스트리밍 판정 로그 - requestId 연동
          const reqId = (window as any).__streamRequestId || 'unknown';
          const startTs = (window as any).__streamStartTime || 0;
          
          // 🎯 세팅 후에도 이번 chunk를 정상 처리 (return 없음, 바로 이어서 처리)
          
          // 🔍 DUPTRACE: chunk 지문 로깅
          const streamKey = `${groupChatId}:${userTurnId}`;
          const currentEsId = (eventSourceRef.current as any)?._esId || 'unknown';
          const seq = data.seq as number | undefined;
          
          // 🔧 V641.33: 누적/델타 자동 판별 + 중복 방지
          const { delta, isAccumulative, shouldDrop } = normalizeStreamingContent(streamKey, partialContent, seq);
          
          if (shouldDrop) {
            return;
          }
          
          // 🔧 V662: delta 기준으로 로그 출력 (서버 누적형이므로 partialContent.length 사용 금지)
          const deltaLen = delta.length;
          const accDeltaLen = ((window as any)[`__streamDeltaTotal_${gid}`] || 0) + deltaLen;
          (window as any)[`__streamDeltaTotal_${gid}`] = accDeltaLen;
          
          if (newCount === 1) {
            const ttft = startTs ? Date.now() - startTs : 0;
            console.log(`[FE_STREAM:FIRST_CHUNK] requestId=${reqId} roomKey=${eventRoomKey || 'unknown'} gid=${gid} deltaChars=${deltaLen} mode=${isAccumulative ? 'ACCUM' : 'DELTA'}`);
            console.log(`[FE_STREAM:TTFT_UI] requestId=${reqId} msFromStart=${ttft}`);
          } else if (newCount % 10 === 0) {
            console.log(`[FE_STREAM:CHUNK] requestId=${reqId} gid=${gid} deltaLen=${deltaLen} totalDelta=${accDeltaLen} mode=${isAccumulative ? 'ACCUM' : 'DELTA'} ts=${Date.now()}`);
          }
          if (newCount === 1 || newCount === 10 || newCount === 50) {
            console.log(`[FE_STREAM:UI_LEN] requestId=${reqId} visibleDeltaTotal=${accDeltaLen} ts=${Date.now()}`);
          }
          
          // 🎯 (3) dispatch 직전 로그 (매 50번째만)
          if (seq === undefined || seq % 50 === 0 || seq <= 3) {
            console.log(`[📤 V662 DISPATCH] gid=${gid} deltaLen=${deltaLen} seq=${seq ?? 'N/A'} mode=${isAccumulative ? 'ACCUM' : 'DELTA'}`);
          }
          
          const _diagSig = delta.slice(0, 50).replace(/\n/g, '\\n') + `|len=${delta.length}`;
          console.log(`[SSE_DIAG] gid=${gid} esId=${currentEsId} seq=${seq ?? 'N/A'} chunkSig="${_diagSig}" deltaLen=${deltaLen}`);

          // 커스텀 이벤트로 컴포넌트에 전달 (실시간 업데이트)
          // 🔧 V641.33: delta만 전송 (누적 모드에서도 추가된 부분만)
          const streamingEvent = new CustomEvent('agentStreaming', {
            detail: {
              groupChatId: gid,
              agentId,
              agentName,
              agentIcon,
              agentColor,
              partialContent: delta, // 🔧 V641.33: delta로 변경 (원본: partialContent)
              userTurnId,
              isAccumulative, // 🔧 V641.33: 모드 정보 추가
              _duptrace: { runId: getCurrentRunId(), esId: currentEsId, seq }
            }
          });
          window.dispatchEvent(streamingEvent);
        } else if (data.type === 'agent_streaming_complete') {
          // 🎬 Step 43: 스트리밍 완료 신호 - streamingByTurn 정리
          const { groupChatId, agentId, agentName, userTurnId, finalLength } = data;
          
          // 🔧 V641.31: 단순화된 로직 - complete도 드롭 금지
          // 🎯 (2) groupChatId는 무조건 숫자화
          const gid = Number(groupChatId);
          const isValidGid = Number.isFinite(gid);
          
          // 🎯 최초 1회만 세팅 (락) - chunk에서 이미 세팅되었을 가능성 높음
          if (!activeGroupChatIdRef.current && isValidGid) {
            activeGroupChatIdRef.current = gid;
          }
          
          // 🎯 조기 return 없음 - complete 신호도 항상 처리
          
          const completeKey = `${groupChatId}:${userTurnId}`;
          const currentEsId = (eventSourceRef.current as any)?._esId || 'unknown';
          console.log(`[🎬 SSE COMPLETE] ${agentName} 스트리밍 완료 (${finalLength}자)`);
          console.log(`[DUPTRACE_COMPLETE] runId=${getCurrentRunId()} esId=${currentEsId} key=${completeKey} finalLen=${finalLength} ts=${Date.now()}`);
          
          // 커스텀 이벤트로 컴포넌트에 전달 (스트리밍 정리)
          const completeEvent = new CustomEvent('agentStreamingComplete', {
            detail: {
              groupChatId,
              agentId,
              agentName,
              userTurnId,
              finalLength,
              _duptrace: { runId: getCurrentRunId(), esId: currentEsId }
            }
          });
          window.dispatchEvent(completeEvent);
        } else if (data.type === 'group_chat_message') {
          const { groupChatId, message } = data;
          
          // 🚫 페이지 이동 시 메시지 캐싱 무시: 현재 URL이 해당 대화방이 아니면 스킵
          // 이렇게 하면 CardHome에서 캐시 업데이트로 인한 리다이렉트 방지
          const currentPath = window.location.pathname;
          // 🎯 통합 모드 지원: activeGroupChatIdRef가 있으면 우선 사용
          const activeId = activeGroupChatIdRef.current;
          
          const groupChatMatch = currentPath.match(/^\/group-chat\/(\d+)/);
          const embedMatch = currentPath.match(/^\/embed\/([^/]+)/);
          // 🔧 UUID 경로 감지: /callnask/{uuid} 형식 (숫자가 아닌 embedCode)
          const callnaskUuidMatch = currentPath.match(/^\/callnask\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/i);
          const callnaskNumericMatch = currentPath.match(/^\/callnask\/(\d+)/);
          const isCallnaskUnifiedPath = currentPath === '/callnask' || currentPath.startsWith('/callnask/unified') || currentPath.startsWith('/callnask?');
          
          // 🚨 V60.4 대화방 격리: activeId가 설정되지 않았으면 메시지 거부
          // 이전 문제: activeId 없을 때 모든 메시지 허용 → 대화방 전환 시 메시지 섞임
          // 해결: activeId가 없으면 SSE 메시지 무시, React Query가 초기 메시지 로드
          if (!activeId && (callnaskUuidMatch || isCallnaskUnifiedPath)) {
            // console.log(`[🚫 SSE SKIP] activeId 미설정 - 초기 로딩은 React Query로 처리`);
            return;
          }
          
          const isOnThisGroupChat = 
            // 🎯 activeGroupChatId가 전달되었으면 그것으로 비교 (통합 모드 우선)
            (activeId && activeId === groupChatId) ||
            (groupChatMatch && parseInt(groupChatMatch[1]) === groupChatId) ||
            (callnaskNumericMatch && parseInt(callnaskNumericMatch[1]) === groupChatId) ||
            embedMatch;
          
          if (!isOnThisGroupChat) {
            // 해당 대화방 페이지가 아니면 메시지 캐싱 스킵
            // console.log(`[🚫 SSE SKIP] 대화방 ${groupChatId} 페이지가 아님 - 메시지 캐싱 스킵`);
            return;
          }
          
          // 🚫 내가 보낸 사용자 메시지만 SSE 무시 (낙관적 업데이트 이미 처리됨)
          // senderId가 있으면 사용자 메시지, agentId가 있으면 AI 메시지
          const isUserMessage = !!message.senderId;
          const isMyMessage = message.senderId === currentUserIdRef.current;
          
          if (isUserMessage && isMyMessage) {
            console.log(`[🚫 SSE SKIP] 내가 보낸 사용자 메시지는 낙관적 업데이트로 이미 처리됨 - 메시지 ID: ${message.id}, senderId: ${message.senderId}`);
            return;
          }
          
          // ✅ 다른 사람이 보낸 사용자 메시지는 표시
          if (isUserMessage && !isMyMessage) {
            console.log(`[📨 SSE 다른 사용자 메시지] 사용자 ${message.senderId}의 메시지 수신 - 메시지 ID: ${message.id}`);
          }
          
          if (!message.messageKey && message.agentId && message.userTurnId) {
            const turnIndex = message.replyOrder || 0;
            message.messageKey = `${groupChatId}:${message.userTurnId}:${message.agentId}:${turnIndex}`;
          }
          
          const sequence = sequenceCounterRef.current++;
          const eventId = data.eventId || `${groupChatId}_${message.id}_${sequence}`;
          const msgContentLen = message.content?.length || 0;
          const uniqueKey = message.messageKey || `${groupChatId}:${message.id}`;
          
          console.log(`[🚀 SSE MESSAGE] 그룹채팅 ${groupChatId} - 메시지 ${message.id} 수신 (seq: ${sequence}, key: ${message.messageKey})`);
          console.log(`[DUPTRACE_DB] runId=${getCurrentRunId()} id=${message.id} uniqueKey=${uniqueKey} len=${msgContentLen} seq=${sequence} ts=${Date.now()}`);
          
          // 🔧 V641.32: 최종 DB 메시지 도착 시 스트리밍 상태 정리 이벤트 dispatch
          // 이 이벤트를 받은 UI가 streamingByKey를 삭제하여 중복 표시 방지
          const finalMessageEvent = new CustomEvent('finalMessageReceived', {
            detail: {
              groupChatId,
              messageId: message.id,
              userTurnId: message.userTurnId
            }
          });
          window.dispatchEvent(finalMessageEvent);
          console.log(`[🎯 V641.32] finalMessageReceived 이벤트 dispatch: gid=${groupChatId} msgId=${message.id}`);
          
          dispatch({
            type: 'ADD_MESSAGE',
            payload: { groupChatId, message, sequence, eventId }
          });
          
          // 🎯 Step 152+153: 동적 추천 질문 또는 검색 결과 없음 플래그 처리
          if (message._dynamicDeepDiveQuestions || message._hasNoSearchResults) {
            console.log(`[🎯 SSE DYNAMIC] 동적 질문 데이터 수신 - questions: ${message._dynamicDeepDiveQuestions?.length || 0}, noResults: ${!!message._hasNoSearchResults}`);
            
            const dynamicEvent = new CustomEvent('dynamicDeepDiveQuestions', {
              detail: {
                groupChatId,
                questions: message._dynamicDeepDiveQuestions || null,
                hasNoSearchResults: !!message._hasNoSearchResults
              }
            });
            window.dispatchEvent(dynamicEvent);
          }
        } else if (data.type === 'group_chat_deleted') {
          // 그룹 채팅 삭제 이벤트 처리
          console.log(`[🗑️ SSE DELETE] 그룹채팅 ${data.groupChatId} 삭제됨`);
          
          // 그룹 채팅 목록에서 삭제된 채팅 제거 (부드러운 UI 업데이트)
          queryClient.setQueryData(["/api/group-chats"], (oldData: any) => {
            if (!oldData) return [];
            return oldData.filter((chat: any) => chat.id !== data.groupChatId);
          });
          
          // 그룹 채팅 목록 쿼리 무효화
          queryClient.invalidateQueries({ queryKey: ['/api/group-chats'] });
          
          // 커스텀 이벤트로 컴포넌트에 전달
          const customEvent = new CustomEvent('groupChatDeleted', {
            detail: {
              groupChatId: data.groupChatId,
              memberIds: data.memberIds,
              timestamp: data.timestamp
            }
          });
          window.dispatchEvent(customEvent);
        } else if (data.type === 'chat_list_update') {
          // 📡 채팅 목록 업데이트 이벤트 처리
          console.log(`[📡 SSE CHAT LIST] 채팅방 ${data.groupChatId} 목록 업데이트 수신`);
          
          // 채팅 목록 쿼리들 무효화하여 실시간 업데이트
          queryClient.invalidateQueries({ queryKey: ['/api/group-chats'] });
          queryClient.invalidateQueries({ queryKey: ['/api/conversations'] });
          
          // ⚠️ 메시지 목록은 절대 invalidate하지 않음
          // - 사용자/챗봇 메시지는 이미 group_chat_message SSE 이벤트로 실시간 추가됨
          // - 시스템 메시지도 group_chat_message 이벤트로 전송됨
          // - Invalidate하면 optimistic update가 깜빡이고 스크롤이 점프함
          
          console.log(`[✅ CHAT LIST ONLY] 메시지 목록은 SSE로만 업데이트 - 깜빡임 방지`);
        } else if (data.type === 'group_chat_status') {
          // 🚫 페이지 이동 시 상태 이벤트 무시
          const currentPath = window.location.pathname;
          // 🎯 통합 모드 지원: activeGroupChatIdRef가 있으면 우선 사용
          const activeId = activeGroupChatIdRef.current;
          
          const groupChatMatch = currentPath.match(/^\/group-chat\/(\d+)/);
          const embedMatch = currentPath.match(/^\/embed\/([^/]+)/);
          // 🔧 UUID 경로 감지: /callnask/{uuid} 형식 (숫자가 아닌 embedCode)
          const callnaskUuidMatch = currentPath.match(/^\/callnask\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/i);
          const callnaskNumericMatch = currentPath.match(/^\/callnask\/(\d+)/);
          const isCallnaskUnifiedPath = currentPath === '/callnask' || currentPath.startsWith('/callnask/unified') || currentPath.startsWith('/callnask?');
          
          // 🔧 타입 안전 비교: Number()로 형변환하여 숫자/문자열 불일치 방지
          const dataGroupChatId = Number(data.groupChatId);
          const activeIdNum = activeId ? Number(activeId) : null;
          
          // 🎬 V60.5 Watch Mode 이벤트는 필터링 우회 - CallNAskUnified에서 자체 필터링
          const isWatchModeEvent = data.status === 'watch_script_ready' || 
                                   data.status === 'objective_summary' || 
                                   data.status === 'anchor_teaser' ||
                                   data.status === 'metadata_personas' ||
                                   data.status === 'catalog_update';
          
          // 🚨 V60.4 대화방 격리: activeId 미설정 시 상태 이벤트 거부
          // 🎬 V60.5: Watch Mode 이벤트는 예외 (groupChatId로 자체 필터링)
          if (!activeIdNum && (callnaskUuidMatch || isCallnaskUnifiedPath) && !isWatchModeEvent) {
            return;
          }
          
          const isOnThisGroupChat = 
            (activeIdNum && activeIdNum === dataGroupChatId) ||
            (groupChatMatch && parseInt(groupChatMatch[1]) === dataGroupChatId) ||
            (callnaskNumericMatch && parseInt(callnaskNumericMatch[1]) === dataGroupChatId) ||
            embedMatch ||
            isWatchModeEvent; // 🎬 V60.5: Watch Mode 이벤트는 항상 통과 (컴포넌트에서 필터링)
          
          if (!isOnThisGroupChat) {
            console.log(`[🔮 SSE SKIP] groupChatId 불일치 - activeId: ${activeIdNum}, dataId: ${dataGroupChatId}, status: ${data.status}`);
            return;
          }
          
          // 🎯 타이핑 상태 이벤트를 커스텀 이벤트로 전달하여 GroupChat 컴포넌트에서 처리
          console.log(`[🎯 SSE STATUS] 그룹채팅 ${dataGroupChatId} 상태: ${data.status}`);
          
          // 🔵 추천 질문 수신 시 특별 로그
          if (data.status === 'suggested_questions' && data.questions) {
            console.log("%c[🔮 SSE SUGGESTED_QUESTIONS RECEIVED]", "color: blue; font-size: 14px; font-weight: bold;", 
              `chatId=${dataGroupChatId}, questions=${data.questions.length}개:`, data.questions.slice(0, 3));
          }
          
          // 🎬 V59.0: Watch Mode 스크립트 수신 시 특별 로그
          if (data.status === 'watch_script_ready' && data.watchScript) {
            console.log("%c[🎬 WATCH] script received", "color: cyan; font-size: 16px; font-weight: bold;", 
              `chatId=${dataGroupChatId}, scriptId=${data.watchScript.scriptId}, turns=${data.watchScript.totalTurns}, traceId=${data.traceId || 'N/A'}`);
          }
          
          const customEvent = new CustomEvent('groupChatStatus', {
            detail: data
          });
          window.dispatchEvent(customEvent);
        } else if (data.type === 'vision_progress') {
          // 🖼️ Vision API 진행 상황 이벤트를 커스텀 이벤트로 전달
          console.log(`[🖼️ SSE VISION] 문서 ${data.documentId} Vision API 진행: ${data.step}`);
          
          const customEvent = new CustomEvent('visionProgress', {
            detail: data
          });
          window.dispatchEvent(customEvent);
        } else if (data.type === 'message_deleted') {
          // 🗑️ 메시지 삭제 이벤트 처리
          console.log(`[🗑️ SSE MESSAGE DELETED] ${data.messageType} 메시지 ${data.messageId} 삭제됨`);
          
          if (data.messageType === '1:1' && data.conversationId) {
            // 1:1 채팅 메시지 목록 업데이트
            const conversationMessagesKey = [`/api/conversations/${data.conversationId}/messages`];
            queryClient.setQueryData(conversationMessagesKey, (oldMessages: any[]) => {
              if (!oldMessages) return oldMessages;
              return oldMessages.filter((msg: any) => msg.id !== data.messageId);
            });
            console.log(`[✅ MESSAGE DELETED] 1:1 채팅 메시지 ${data.messageId} 로컬 캐시에서 제거됨`);
          } else if (data.messageType === 'group' && data.groupChatId) {
            // 그룹 채팅 메시지 목록 업데이트
            const groupChatMessagesKey = [`/api/group-chats/${data.groupChatId}/messages`];
            queryClient.setQueryData(groupChatMessagesKey, (oldMessages: any[]) => {
              if (!oldMessages) return oldMessages;
              return oldMessages.filter((msg: any) => msg.id !== data.messageId);
            });
            console.log(`[✅ MESSAGE DELETED] 그룹 채팅 메시지 ${data.messageId} 로컬 캐시에서 제거됨`);
          }
        } else if (data.type === 'message_sources_update') {
          // 📚 메시지 sources 업데이트 이벤트 처리 (Perplexity 스타일 인라인 인용)
          const { groupChatId, messageId, sources } = data;
          
          console.log(`[📚 SSE SOURCES UPDATE] 그룹채팅 ${groupChatId} - 메시지 ${messageId}: ${sources?.length || 0}개 sources 수신`);
          
          // 그룹 채팅 메시지 캐시 업데이트
          const groupChatMessagesKey = [`/api/group-chats/${groupChatId}/messages`];
          queryClient.setQueryData(groupChatMessagesKey, (oldMessages: any[]) => {
            if (!oldMessages) return oldMessages;
            return oldMessages.map((msg: any) => {
              if (msg.id === messageId) {
                console.log(`[📚 SOURCES APPLIED] 메시지 ${messageId}에 sources ${sources?.length || 0}개 적용`);
                return { ...msg, sources };
              }
              return msg;
            });
          });
          
          // 커스텀 이벤트로 CallNAskUnified에 전달 (폴링 기반 컴포넌트용)
          const customEvent = new CustomEvent('messageSourcesUpdate', {
            detail: {
              groupChatId,
              messageId,
              sources
            }
          });
          window.dispatchEvent(customEvent);
        }
      } catch (error) {
        console.error('SSE 메시지 파싱 오류:', error);
      }
    };

    // 🔧 V663: module-level에 핸들러와 ref 저장
    _currentOnMessageHandler = onMessageHandler;
    _hookEventSourceRef = eventSourceRef;

    // 🔧 V663: createAndBindEventSource 사용하여 ES 생성 (공용 함수)
    const eventSource = createAndBindEventSource('/events');
    const esId = (eventSource as any)._esId;

    eventSource.onerror = (error) => {
      console.error('[❌ SSE ERROR] 연결 오류:', error);
      console.error('[❌ SSE ERROR] ReadyState:', eventSource.readyState);
      console.error('[❌ SSE ERROR] URL:', eventSource.url);
      
      if (eventSource.readyState === EventSource.CLOSED) {
        console.error('[❌ SSE ERROR] 연결이 서버에 의해 닫혔습니다');
      } else if (eventSource.readyState === EventSource.CONNECTING) {
        console.error('[❌ SSE ERROR] 재연결 시도 중...');
      }
    };

    // 🔧 V641.32: closure로 THIS esId를 캡처
    const thisEsId = esId;
    
    return () => {
      console.log(`[🧹 SSE CLEANUP] useEffect 정리 함수 실행 (esId=${thisEsId}, globalEsId=${_globalEsId})`);
      
      // 🔧 V641.32: 글로벌 ES가 이 cleanup의 esId와 일치하는 경우에만 닫기
      // 이미 새 ES로 교체되었거나 재사용 중이면 스킵
      if (_globalEsId === thisEsId && _globalEventSource) {
        const closingRoom = String(activeGroupChatIdRef.current || 'unknown');
        console.log(`[🛑 SSE] EventSource 연결 종료 중 (esId=${thisEsId})...`);
        closeGlobalEventSource('cleanup');
        eventSourceRef.current = null;
        console.log('[✅ SSE] 연결 종료 완료');
      } else {
        console.log(`[⏭️ SSE CLEANUP SKIP] esId=${thisEsId} - 글로벌 ES가 이미 다른 ID (${_globalEsId})로 교체됨 또는 재사용 중`);
      }
      dispatch({ type: 'CLEAR_ALL' });
    };
  }, [isAuthenticated, currentPath, forceConnect]); // Reconnect when auth, path, or forceConnect changes (guest mode + watchMode support)

  useEffect(() => {
    const sortedMessages = Array.from(messageState.pendingMessages.values())
      .sort((a, b) => a.sequence - b.sequence);

    for (const item of sortedMessages) {
      if (item.sequence <= messageState.lastProcessedSequence) {
        continue;
      }

      const { groupChatId, message, sequence, eventId } = item;
      const messagesQueryKey = [`/api/group-chats/${groupChatId}/messages`];

      console.log(`[📤 REDUCER PROCESSING] 메시지 ${message.id} 처리 중 (seq: ${sequence})`);

      try {
        queryClient.setQueryData(messagesQueryKey, (oldMessages: any[]) => {
          if (!oldMessages) return [message];

          // 🔑 messageKey 우선 중복 체크 (가장 신뢰할 수 있는 식별자)
          if (message.messageKey) {
            const existingByKey = oldMessages.find((msg: any) => msg.messageKey === message.messageKey);
            
            if (existingByKey) {
              console.log(`[🚫 REDUCER DUPLICATE] 메시지 key=${message.messageKey} 이미 존재 - UPSERT`);
              
              // UPSERT: 기존 메시지를 새 메시지로 교체 (실제 ID가 있는 메시지로 업데이트)
              return oldMessages.map((msg: any) => {
                if (msg.messageKey === message.messageKey) {
                  // 새 메시지가 더 완전한 데이터를 가지고 있으면 교체
                  const hasRicherData = message.id && (!msg.id || message.createdAt);
                  return hasRicherData ? message : msg;
                }
                return msg;
              });
            }
          }

          // ID 기반 중복 체크 (messageKey가 없는 경우 fallback)
          const existingByID = oldMessages.find((msg: any) => String(msg.id) === String(message.id));
          
          if (existingByID) {
            console.log(`[🚫 REDUCER DUPLICATE] 메시지 ID=${message.id} 이미 존재 - 스킵`);
            return oldMessages;
          }

          // 새 메시지 추가
          console.log(`[✅ REDUCER ADD] 메시지 ${message.id} 캐시 추가 (seq: ${sequence}, key: ${message.messageKey})`);
          return [...oldMessages, message];
        });

        dispatch({ type: 'PROCESS_MESSAGE', payload: { eventId, sequence } });
      } catch (error) {
        console.error(`[❌ REDUCER ERROR] 메시지 ${message.id} 처리 실패:`, error);
      }
    }
  }, [messageState, queryClient]);
}