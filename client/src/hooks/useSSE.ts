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
// 🔧 V641.25: 모듈 레벨 글로벌 EventSource 관리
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
    console.log(`[🔄 V641.25 GLOBAL_CLOSE] esId=${closingEsId} reason=${reason} activeEsCount=${_activeEsCount}`);
    decrementActiveEs();
    _globalEventSource.close();
    _globalEventSource = null;
    _globalEsId = 0;
    console.log(`[✅ V641.25 GLOBAL_CLOSED] esId=${closingEsId} activeEsCount=${_activeEsCount}`);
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
    const isGuestEmbedPath = pathToCheck.includes('/callnask/') || 
                             pathToCheck.includes('/embed/') ||
                             pathToCheck.includes('/api/embed/') ||
                             pathToCheck.includes('/callnask-guest') ||
                             pathToCheck.startsWith('/callnask') ||
                             pathToCheck.startsWith('/embed') ||
                             pathToCheck.startsWith('/api/embed');
    
    // 🎯 V66.1: forceConnect가 true이면 무조건 연결 (watchMode 활성화 시)
    const shouldConnect = isAuthenticated || isGuestEmbedPath || forceConnect;
    
    // 🔧 V641.25: 디버깅용 effect 실행 추적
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
    console.log("[BUILD_STAMP] V641.25 running - useSSE connect");
    
    if (!shouldConnect) {
      // 🔧 V641.25: 글로벌 ES 사용
      if (_globalEventSource) {
        console.log('[🔒 SSE] 연결 조건 불충족 - 글로벌 연결 종료');
        closeGlobalEventSource('shouldConnect=false');
      }
      eventSourceRef.current = null;
      dispatch({ type: 'CLEAR_ALL' });
      return;
    }

    // 🔧 V641.25: 연결 중 락 체크 - 이미 연결 진행 중이면 스킵
    if (_connectInFlight) {
      console.log(`[⏭️ SSE SKIP] effectRunId=${effectRunId} - 연결 진행 중 (connectInFlight=true)`);
      return;
    }

    // 🔧 V641.25: 글로벌 ES가 이미 있고 열려있으면 재사용 (중복 연결 방지)
    // URL이 항상 /events이므로 room 변경만으로는 재연결 불필요
    if (_globalEventSource && _globalEventSource.readyState !== EventSource.CLOSED) {
      console.log(`[♻️ SSE REUSE] effectRunId=${effectRunId} esId=${_globalEsId} - 기존 글로벌 ES 재사용 (room 변경만)`);
      eventSourceRef.current = _globalEventSource;
      return;
    }

    // 🔧 V641.25: 기존 글로벌 ES가 있으면 먼저 닫기
    if (_globalEventSource) {
      closeGlobalEventSource('new_connect_needed');
    }

    // 🔧 V641.25: 연결 시작 - 락 설정
    _connectInFlight = true;

    const esId = ++_esIdCounter;
    incrementActiveEs();
    const room = activeGroupChatIdRef.current || 'unknown';
    console.log('[🚀 SSE] 새 EventSource 연결 시작...');
    console.log(`[ES_LIFECYCLE] runId=${getCurrentRunId()} OPEN esId=${esId} room=${room} activeEsCount=${getActiveEsCount()} url=/events ts=${Date.now()}`);
    
    const eventSource = new EventSource('/events');
    
    // 🔧 V641.25: 글로벌 및 로컬 ref 모두 업데이트
    _globalEventSource = eventSource;
    _globalEsId = esId;
    eventSourceRef.current = eventSource;
    (eventSource as any)._esId = esId;

    eventSource.onopen = () => {
      console.log('[🔗 SSE OPENED] Connection established for real-time updates');
      console.log(`[ES_LIFECYCLE] runId=${getCurrentRunId()} CONNECTED esId=${esId} room=${room} readyState=${eventSource.readyState}`);
      // 🔧 V641.25: 연결 완료 - 락 해제
      _connectInFlight = false;
    };
    
    eventSource.onerror = (err) => {
      console.log(`[ES_LIFECYCLE] runId=${getCurrentRunId()} ERROR esId=${esId} room=${room} readyState=${eventSource.readyState}`);
      // 🔧 V641.25: 에러 시에도 락 해제
      _connectInFlight = false;
    };

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        // console.log(`[📨 SSE RECEIVED] Type: ${data.type}, Event ID: ${data.eventId}`);
        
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
          
          // 🔧 V641.29: 4가지 규칙 적용
          // 1. activeId 없어도 드롭하지 않음 - 일단 처리
          // 2. 이벤트 payload의 groupChatId를 신뢰 가능한 단일 소스로 사용
          // 3. 최초 1회만 세팅 후 락 (덮어쓰기 금지)
          // 4. 검증 로그 2개 추가
          
          const currentPath = window.location.pathname;
          const activeIdBefore = activeGroupChatIdRef.current;
          
          // 🎯 규칙 2: 이벤트 payload의 groupChatId가 1순위 신뢰 소스
          // fallback: URL path에서 추출
          let extractedId: number | null = null;
          if (groupChatId) {
            extractedId = groupChatId; // 이벤트 payload에서 추출 (1순위)
          } else {
            // fallback: URL path에서 추출
            const groupChatMatch = currentPath.match(/^\/group-chat\/(\d+)/);
            const callnaskNumericMatch = currentPath.match(/^\/callnask\/(\d+)/);
            if (groupChatMatch) extractedId = parseInt(groupChatMatch[1]);
            else if (callnaskNumericMatch) extractedId = parseInt(callnaskNumericMatch[1]);
          }
          
          // 🎯 규칙 3: 최초 1회만 세팅 + 이후 변경 금지 (락)
          if (!activeGroupChatIdRef.current && extractedId) {
            activeGroupChatIdRef.current = extractedId;
            // 🎯 규칙 4(a): 첫 스트리밍 chunk 수신 시 로그
            console.log(`[🔐 V641.29 LOCK] activeGroupChatIdRef 최초 설정: extractedId=${extractedId}, activeIdBefore=${activeIdBefore}, activeIdAfter=${activeGroupChatIdRef.current}, source=${groupChatId ? 'event.groupChatId' : 'URL'}`);
          }
          
          const effectiveActiveId = activeGroupChatIdRef.current;
          
          // 🎯 규칙 4(b): 스트리밍 이벤트 누적 카운트 (10개 단위)
          const streamCountKey = `streamCount_${groupChatId}`;
          const prevCount = (window as any)[streamCountKey] || 0;
          const newCount = prevCount + 1;
          (window as any)[streamCountKey] = newCount;
          if (newCount === 1 || newCount % 10 === 0) {
            console.log(`[📊 V641.29 COUNT] groupChatId=${groupChatId} 스트리밍 이벤트 누적: ${newCount}개`);
          }
          
          // 경로 매칭 (group-chat, embed 등 다른 모드 지원)
          const groupChatMatch = currentPath.match(/^\/group-chat\/(\d+)/);
          const embedMatch = currentPath.match(/^\/embed\/([^/]+)/);
          const callnaskNumericMatch = currentPath.match(/^\/callnask\/(\d+)/);
          
          // 🎯 규칙 1: activeId 없어도 드롭하지 않음 - effectiveActiveId 또는 이벤트 groupChatId로 매칭
          const isOnThisGroupChat = 
            (effectiveActiveId && effectiveActiveId === groupChatId) ||
            (groupChatMatch && parseInt(groupChatMatch[1]) === groupChatId) ||
            (callnaskNumericMatch && parseInt(callnaskNumericMatch[1]) === groupChatId) ||
            embedMatch ||
            (!effectiveActiveId && groupChatId); // activeId 없어도 이벤트에 groupChatId 있으면 처리
          
          if (!isOnThisGroupChat) {
            return;
          }
          
          // 🔍 DUPTRACE: chunk 지문 로깅
          const streamKey = `${groupChatId}:${userTurnId}`;
          const chunkSig = getChunkSig(partialContent);
          const seenRecently = checkRecentSig(streamKey, chunkSig);
          const currentEsId = (eventSourceRef.current as any)?._esId || 'unknown';
          const seq = data.seq as number | undefined; // 🔧 V641.21: 서버에서 전송된 seq
          
          console.log(`[🎬 SSE STREAMING] ${agentName} 부분 응답: ${partialContent.length}자`);
          console.log(`[DUPTRACE_CHUNK] runId=${getCurrentRunId()} esId=${currentEsId} key=${streamKey} seq=${seq ?? 'N/A'} chunkLen=${partialContent.length} activeEsCount=${getActiveEsCount()} sig="${chunkSig.slice(0, 40)}..." seenRecently=${seenRecently ? 1 : 0} ts=${Date.now()}`);
          
          // 🔧 V641.21: seq 기반 중복 드롭 (우선 적용)
          if (shouldDropBySeq(streamKey, seq)) {
            return;
          }
          
          // 🔧 V641.20: 시그니처 기반 중복 드롭 (백업)
          if (seenRecently) {
            console.log(`[DUPTRACE_CHUNK] SKIP duplicate chunk (sig): ${chunkSig.slice(0, 20)}...`);
            return;
          }
          
          addRecentSig(streamKey, chunkSig);
          
          // 커스텀 이벤트로 컴포넌트에 전달 (실시간 업데이트)
          const streamingEvent = new CustomEvent('agentStreaming', {
            detail: {
              groupChatId,
              agentId,
              agentName,
              agentIcon,
              agentColor,
              partialContent,
              userTurnId,
              _duptrace: { runId: getCurrentRunId(), esId: currentEsId, sig: chunkSig }
            }
          });
          window.dispatchEvent(streamingEvent);
        } else if (data.type === 'agent_streaming_complete') {
          // 🎬 Step 43: 스트리밍 완료 신호 - streamingByTurn 정리
          const { groupChatId, agentId, agentName, userTurnId, finalLength } = data;
          
          // 🔧 V641.29: 4가지 규칙 적용 (complete 핸들러)
          const currentPath = window.location.pathname;
          
          // 🎯 규칙 2: 이벤트 payload의 groupChatId가 1순위 신뢰 소스
          let extractedId: number | null = null;
          if (groupChatId) {
            extractedId = groupChatId;
          } else {
            const groupChatMatch = currentPath.match(/^\/group-chat\/(\d+)/);
            const callnaskNumericMatch = currentPath.match(/^\/callnask\/(\d+)/);
            if (groupChatMatch) extractedId = parseInt(groupChatMatch[1]);
            else if (callnaskNumericMatch) extractedId = parseInt(callnaskNumericMatch[1]);
          }
          
          // 🎯 규칙 3: 최초 1회만 세팅 + 이후 변경 금지 (락)
          if (!activeGroupChatIdRef.current && extractedId) {
            activeGroupChatIdRef.current = extractedId;
          }
          
          const effectiveActiveId = activeGroupChatIdRef.current;
          
          // 경로 매칭
          const groupChatMatch = currentPath.match(/^\/group-chat\/(\d+)/);
          const embedMatch = currentPath.match(/^\/embed\/([^/]+)/);
          const callnaskNumericMatch = currentPath.match(/^\/callnask\/(\d+)/);
          
          // 🎯 규칙 1: activeId 없어도 드롭하지 않음
          const isOnThisGroupChat = 
            (effectiveActiveId && effectiveActiveId === groupChatId) ||
            (groupChatMatch && parseInt(groupChatMatch[1]) === groupChatId) ||
            (callnaskNumericMatch && parseInt(callnaskNumericMatch[1]) === groupChatId) ||
            embedMatch ||
            (!effectiveActiveId && groupChatId);
          
          if (!isOnThisGroupChat) {
            return;
          }
          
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

    eventSource.onerror = (error) => {
      console.error('[❌ SSE ERROR] 연결 오류:', error);
      console.error('[❌ SSE ERROR] ReadyState:', eventSource.readyState);
      console.error('[❌ SSE ERROR] URL:', eventSource.url);
      
      // ReadyState: 0 = CONNECTING, 1 = OPEN, 2 = CLOSED
      if (eventSource.readyState === EventSource.CLOSED) {
        console.error('[❌ SSE ERROR] 연결이 서버에 의해 닫혔습니다');
      } else if (eventSource.readyState === EventSource.CONNECTING) {
        console.error('[❌ SSE ERROR] 재연결 시도 중...');
      }
    };

    // 🔧 V641.25: closure로 THIS esId를 캡처
    const thisEsId = esId;
    
    return () => {
      console.log(`[🧹 SSE CLEANUP] useEffect 정리 함수 실행 (esId=${thisEsId}, globalEsId=${_globalEsId})`);
      
      // 🔧 V641.25: 글로벌 ES가 이 cleanup의 esId와 일치하는 경우에만 닫기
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