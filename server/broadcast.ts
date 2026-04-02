// 🚀 브로드캐스트 단일화 & 이벤트 ID 시스템
// 순환 참조 방지를 위해 별도 파일로 분리

export interface SSEClient {
  response: any;
  lastEventId: number;
  // 🔧 V655: roomKey 기반 구독 시스템
  clientId: string;
  subscribedRooms: Set<string>; // roomKey 집합 (예: "gc_123", "global")
  createdAt: number;
}

// 🔐 V60.6: clients=0 시 Watch 자동 취소 콜백 (순환 참조 방지)
type WatchCancelCallback = (groupChatId: number) => void;
let onNoClientsWatchCancel: WatchCancelCallback | null = null;

export function registerWatchCancelCallback(callback: WatchCancelCallback) {
  onNoClientsWatchCancel = callback;
}

export interface BroadcastEvent {
  id: number;
  type: string;
  data: any;
  timestamp: string;
}

// Store connected SSE clients with metadata
export const sseClients = new Set<SSEClient>();

// 🔐 V60.7: 현재 SSE 클라이언트 수 조회 (Watch 시작/루프 체크용)
export function getSseClientCount(): number {
  return sseClients.size;
}

// 🔧 V655: 서버 인스턴스 ID (서버 재시작 감지용)
const SERVER_INSTANCE_ID = `srv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

// 🔧 V655: clientId로 클라이언트 조회
export function findClientById(clientId: string): SSEClient | undefined {
  for (const client of sseClients) {
    if (client.clientId === clientId) {
      return client;
    }
  }
  return undefined;
}

// 🔧 V655: 클라이언트를 특정 room에 구독
export function subscribeClientToRoom(clientId: string, roomKey: string): boolean {
  const client = findClientById(clientId);
  if (!client) {
    console.log(`[SSE_SUBSCRIBE] FAIL - clientId=${clientId} not found, roomKey=${roomKey}`);
    return false;
  }
  
  client.subscribedRooms.add(roomKey);
  console.log(`[SSE_SUBSCRIBE] roomKey=${roomKey}, clientId=${clientId}, instanceId=${SERVER_INSTANCE_ID}, totalRooms=${client.subscribedRooms.size}`);
  
  // ACK 전송
  sendSSESubscribedAck(client, roomKey);
  return true;
}

// 🔧 V655: 구독 해제
export function unsubscribeClientFromRoom(clientId: string, roomKey: string): boolean {
  const client = findClientById(clientId);
  if (!client) return false;
  
  const deleted = client.subscribedRooms.delete(roomKey);
  if (deleted) {
    console.log(`[SSE_UNSUBSCRIBE] roomKey=${roomKey}, clientId=${clientId}`);
  }
  return deleted;
}

// 🔧 V655: 특정 room 구독자에게 ACK 전송
function sendSSESubscribedAck(client: SSEClient, roomKey: string): void {
  const eventId = getNextEventId();
  const ackData = {
    type: 'sse_subscribed_ack',
    eventId,
    roomKey,
    serverInstanceId: SERVER_INSTANCE_ID,
    ts: Date.now(),
    clientId: client.clientId,
    timestamp: new Date().toISOString()
  };
  
  const messageData = `id: ${eventId}\ndata: ${JSON.stringify(ackData)}\n\n`;
  
  try {
    client.response.write(messageData);
    if (client.response.flush) {
      client.response.flush();
    }
    client.lastEventId = eventId;
    console.log(`[SSE_ACK_SENT] roomKey=${roomKey}, clientId=${client.clientId}, eventId=${eventId}`);
  } catch (error) {
    console.log(`[SSE_ACK_FAILED] roomKey=${roomKey}, clientId=${client.clientId}, error=${error}`);
  }
}

// 🔧 V655: 특정 room의 구독자에게만 브로드캐스트
export function broadcastToRoom(
  roomKey: string,
  eventType: string,
  eventData: any,
  uniqueKey?: string
): { eventId: number; successCount: number; subscriberCount: number } {
  // 해당 room을 구독 중인 클라이언트 필터링
  const subscribers: SSEClient[] = [];
  for (const client of sseClients) {
    if (client.subscribedRooms.has(roomKey) || client.subscribedRooms.has('global')) {
      subscribers.push(client);
    }
  }
  
  const subscriberCount = subscribers.length;
  
  // 🚫 중복 방지
  if (uniqueKey && broadcastedEventIds.has(uniqueKey)) {
    console.log(`[🚫 BROADCAST_ROOM DUPLICATE] ${uniqueKey} already sent`);
    return { eventId: 0, successCount: 0, subscriberCount };
  }
  
  const eventId = getNextEventId();
  const message = JSON.stringify({
    type: eventType,
    eventId,
    roomKey, // 🔧 V655: roomKey 포함
    serverInstanceId: SERVER_INSTANCE_ID,
    timestamp: new Date().toISOString(),
    ...eventData
  });
  
  const messageData = `id: ${eventId}\ndata: ${message}\n\n`;
  
  let successCount = 0;
  const clientsToRemove: SSEClient[] = [];
  
  for (const client of subscribers) {
    try {
      client.response.write(messageData);
      if (client.response.flush) {
        client.response.flush();
      }
      client.lastEventId = eventId;
      successCount++;
    } catch (error) {
      clientsToRemove.push(client);
    }
  }
  
  // Remove dead connections
  clientsToRemove.forEach(client => sseClients.delete(client));
  
  // 🚫 중복 방지 등록
  if (uniqueKey && successCount > 0) {
    broadcastedEventIds.add(uniqueKey);
    cleanupOldBroadcastEvents();
  }
  
  console.log(`[BROADCAST] roomKey=${roomKey}, type=${eventType}, requestId=${eventData.requestId || 'N/A'}, activeClients=${successCount}/${subscriberCount}, instanceId=${SERVER_INSTANCE_ID}`);
  
  return { eventId, successCount, subscriberCount };
}

// 🔧 V655: 특정 room의 구독자 수 조회
export function getRoomSubscriberCount(roomKey: string): number {
  let count = 0;
  for (const client of sseClients) {
    if (client.subscribedRooms.has(roomKey) || client.subscribedRooms.has('global')) {
      count++;
    }
  }
  return count;
}

// 🔧 V655: 서버 인스턴스 ID 조회
export function getServerInstanceId(): string {
  return SERVER_INSTANCE_ID;
}

// 🆔 단조 증가 Event ID 시스템
let globalEventId = Date.now(); // ISO timestamp 기반 시작점

// 🚫 브로드캐스트 중복 방지 LRU Set (messageId/turnId 기반)
const broadcastedEventIds = new Set<string>();
const MAX_BROADCAST_CACHE = 1000;

// 🧹 오래된 브로드캐스트 이벤트 정리
export function cleanupOldBroadcastEvents() {
  if (broadcastedEventIds.size > MAX_BROADCAST_CACHE) {
    console.log(`[🧹 이벤트 정리] ${broadcastedEventIds.size}개 → ${MAX_BROADCAST_CACHE}개로 정리`);
    broadcastedEventIds.clear(); // 간단한 전체 정리 (실제론 LRU 방식 권장)
  }
}

// 🆔 다음 Event ID 생성
export function getNextEventId(): number {
  return ++globalEventId;
}

// 🚀 강화된 브로드캐스트 함수: Event ID + 중복 방지
export function broadcastWithEventId(eventType: string, eventData: any, uniqueKey?: string): number {
  console.log(`[📡 BROADCAST CALLED] 타입: ${eventType}, uniqueKey: ${uniqueKey}, 현재 클라이언트: ${sseClients.size}개`);
  
  // 🚫 중복 방지: uniqueKey가 있다면 이미 브로드캐스트된 것인지 확인
  if (uniqueKey && broadcastedEventIds.has(uniqueKey)) {
    console.log(`[🚫 BROADCAST DUPLICATE] ${uniqueKey} already sent - skipping`);
    return 0;
  }

  const eventId = getNextEventId();
  const message = JSON.stringify({
    type: eventType,
    eventId,
    timestamp: new Date().toISOString(),
    ...eventData
  });
  
  // 🚀 FIX: onmessage 핸들러와 호환되도록 기본 message 이벤트 사용
  const messageData = `id: ${eventId}\ndata: ${message}\n\n`;
  
  let successCount = 0;
  const clientsToRemove: SSEClient[] = [];
  
  sseClients.forEach((client) => {
    try {
      client.response.write(messageData);
      
      // 🚀 즉시 플러시 (버퍼링 방지)
      if (client.response.flush) {
        client.response.flush();
      }
      
      client.lastEventId = eventId;
      successCount++;
    } catch (error) {
      // Mark dead connections for removal
      clientsToRemove.push(client);
    }
  });
  
  // Remove dead connections
  clientsToRemove.forEach(client => sseClients.delete(client));
  
  // 🚫 중복 방지: uniqueKey 등록 (성공적으로 브로드캐스트된 경우에만)
  if (uniqueKey && successCount > 0) {
    broadcastedEventIds.add(uniqueKey);
    cleanupOldBroadcastEvents();
    console.log(`[✅ BROADCAST SUCCESS] eventId=${eventId}, type=${eventType}, clients=${successCount}, key=${uniqueKey}`);
  } else if (successCount > 0) {
    console.log(`[✅ BROADCAST SUCCESS] eventId=${eventId}, type=${eventType}, clients=${successCount}`);
  } else {
    console.log(`[❌ BROADCAST FAILED] eventId=${eventId}, type=${eventType}, no active clients`);
    
    // 🔐 V60.6: clients=0이고 Watch 관련 이벤트면 자동 취소
    if (onNoClientsWatchCancel && uniqueKey) {
      // uniqueKey 형식: group_chat_status_{groupChatId}_watch_script_ready_...
      const watchMatch = uniqueKey.match(/group_chat_status_(\d+)_watch/);
      if (watchMatch) {
        const groupChatId = parseInt(watchMatch[1], 10);
        console.log(`[WATCH_AUTO_CANCEL_NO_CLIENTS] groupChatId=${groupChatId} - 클라이언트 없음, Watch 자동 취소`);
        onNoClientsWatchCancel(groupChatId);
      }
    }
  }
  
  return eventId;
}

// 🎯 V66.3: 브로드캐스트 + successCount 반환 (재시도 로직용)
// broadcastWithEventId와 동일하지만 successCount를 반환하고, auto-cancel 훅은 발동하지 않음
// auto-cancel은 retry 소진 시에만 별도로 처리
function broadcastAndGetSuccessCount(eventType: string, eventData: any, uniqueKey: string): number {
  console.log(`[📡 BROADCAST CALLED] 타입: ${eventType}, uniqueKey: ${uniqueKey}, 현재 클라이언트: ${sseClients.size}개`);
  
  // 🚫 중복 방지: uniqueKey가 있다면 이미 브로드캐스트된 것인지 확인
  if (broadcastedEventIds.has(uniqueKey)) {
    console.log(`[🚫 BROADCAST DUPLICATE] ${uniqueKey} already sent - skipping`);
    return 0;
  }

  const eventId = getNextEventId();
  const message = JSON.stringify({
    type: eventType,
    eventId,
    timestamp: new Date().toISOString(),
    ...eventData
  });
  
  const messageData = `id: ${eventId}\ndata: ${message}\n\n`;
  
  let successCount = 0;
  const clientsToRemove: SSEClient[] = [];
  
  sseClients.forEach((client) => {
    try {
      client.response.write(messageData);
      if (client.response.flush) {
        client.response.flush();
      }
      client.lastEventId = eventId;
      successCount++;
    } catch (error) {
      clientsToRemove.push(client);
    }
  });
  
  // Remove dead connections
  clientsToRemove.forEach(client => sseClients.delete(client));
  
  if (successCount > 0) {
    broadcastedEventIds.add(uniqueKey);
    cleanupOldBroadcastEvents();
    console.log(`[✅ BROADCAST SUCCESS] eventId=${eventId}, type=${eventType}, clients=${successCount}, key=${uniqueKey}`);
  } else {
    // 🎯 V66.3: auto-cancel 훅은 여기서 발동하지 않음 - retry 소진 시에만 처리
    console.log(`[⚠️ BROADCAST RETRY ATTEMPT FAILED] eventId=${eventId}, type=${eventType}, no active clients (will retry)`);
  }
  
  return successCount;
}

// 🎯 V66.3: 비동기 재시도 브로드캐스트 (Watch 스크립트 전달용)
// 새 대화방 생성 시 SSE 연결이 아직 안 되어 있을 수 있음
// fire-and-forget 방식으로 요청 파이프라인 블로킹 안함
export function broadcastWithRetryAsync(
  eventType: string,
  eventData: any,
  uniqueKeyPrefix: string,
  options?: { maxRetries?: number; delayMs?: number; groupChatId?: number }
): void {
  const maxRetries = options?.maxRetries ?? 5;
  const delayMs = options?.delayMs ?? 1000;
  const groupChatId = options?.groupChatId;
  
  // fire-and-forget: 즉시 반환, 백그라운드에서 재시도
  (async () => {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      // 매 시도마다 고유한 키 생성
      const uniqueKey = `${uniqueKeyPrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      
      // 클라이언트 수 확인
      const clientCount = sseClients.size;
      console.log(`[🔄 BROADCAST_RETRY] attempt=${attempt + 1}/${maxRetries} clients=${clientCount} type=${eventType} groupChatId=${groupChatId || 'N/A'}`);
      
      // 클라이언트가 있으면 브로드캐스트 시도
      if (clientCount > 0) {
        const successCount = broadcastAndGetSuccessCount(eventType, eventData, uniqueKey);
        if (successCount > 0) {
          console.log(`[✅ BROADCAST_RETRY_SUCCESS] attempt=${attempt + 1} successCount=${successCount} type=${eventType}`);
          return; // 실제로 전달된 클라이언트가 있으면 성공
        }
        // successCount = 0이면 stale clients였으므로 계속 재시도
        console.log(`[⚠️ BROADCAST_RETRY_STALE] attempt=${attempt + 1} stale clients detected, continuing retry`);
      }
      
      // 마지막 시도가 아니면 대기 후 재시도
      if (attempt < maxRetries - 1) {
        console.log(`[⏳ BROADCAST_RETRY_WAIT] waiting ${delayMs}ms before retry ${attempt + 2}/${maxRetries}`);
        await new Promise(resolve => setTimeout(resolve, delayMs));
      }
    }
    
    // 재시도 소진: broadcastWithEventId 호출하여 auto-cancel 훅 발동
    console.log(`[❌ BROADCAST_RETRY_EXHAUSTED] maxRetries=${maxRetries} type=${eventType} groupChatId=${groupChatId || 'N/A'}`);
    const finalKey = `${uniqueKeyPrefix}_final_${Date.now()}`;
    // broadcastWithEventId는 successCount=0일 때 onNoClientsWatchCancel 훅 발동
    broadcastWithEventId(eventType, eventData, finalKey);
  })();
}

// Broadcast function for sending updates to all clients
export function broadcastAgentUpdate(agentId: number, updateData: any) {
  return broadcastWithEventId('agent_update', {
    agentId,
    data: updateData
  }, `agent_update_${agentId}`);
}

// Broadcast function for group chat deletion
export function broadcastGroupChatDeleted(groupChatId: number, memberIds: string[]) {
  return broadcastWithEventId('group_chat_deleted', {
    groupChatId,
    memberIds
  }, `group_chat_deleted_${groupChatId}`);
}

// 🚫 타이핑 상태 중복 방지를 위한 상태 추적
const typingStatusCache = new Map<string, { status: string, timestamp: number }>();
const TYPING_STATUS_THROTTLE = 500; // 500ms 내 동일한 상태는 중복 차단

// Broadcast group chat status updates with enhanced duplicate prevention
// 🎯 Task 3: clientRequestId 추가 (추천 질문 매칭용)
// 🎯 V10.1: anchor_teaser 상태 추가 (논쟁 배경 설명)
export function broadcastGroupChatStatus(
  groupChatId: number, 
  status: 'typing_start' | 'typing_end' | 'suggested_questions' | 'objective_summary' | 'metadata_personas' | 'anchor_teaser' | 'watch_script_ready' | 'watch_typing' | 'watch_turn' | 'watch_stop', 
  extraData?: {name?: string, icon?: string, backgroundColor?: string, questions?: string[], clientRequestId?: string | null, groupChatId?: number, summary?: string, personas?: Array<{ name: string; title: string; icon: string; role: string }>, deepDiveQuestions?: Array<{ id: string; icon: string; nickname: string; question: string }>, anchorTeaser?: string, sourcesCatalog?: Array<{id: number; title: string; url: string; snippet?: string; personaTag?: string}>, fullCatalog?: Array<{id: number; title: string; url: string; snippet?: string; canonicalUrl?: string; trustTier?: number; deltaGeneration?: number; fetchedAt?: string}>, isSimulation?: boolean, watchScript?: any, watchTyping?: { speakerIds: string[], durationMs: number }, watchTurn?: { turnIndex: number, speakerId: string, speakerLabel: string, text: string, linkedReceiptIds?: number[] }, watchStopReason?: 'user_interrupted' | 'ended', traceId?: string}
) {
  const statusKey = `${groupChatId}_${status}`;
  const now = Date.now();
  
  // 🚫 타이핑 상태 중복 방지: 짧은 시간 내 동일한 상태는 차단 (suggested_questions, objective_summary, metadata_personas, anchor_teaser, watch_*는 제외)
  const noThrottleStatuses = ['suggested_questions', 'objective_summary', 'metadata_personas', 'anchor_teaser', 'watch_script_ready', 'watch_typing', 'watch_turn', 'watch_stop'];
  if (!noThrottleStatuses.includes(status)) {
    const cachedStatus = typingStatusCache.get(statusKey);
    if (cachedStatus && (now - cachedStatus.timestamp) < TYPING_STATUS_THROTTLE) {
      console.log(`[🚫 TYPING THROTTLE] ${statusKey} within ${TYPING_STATUS_THROTTLE}ms - skipping`);
      return 0;
    }
    
    // 상태 캐시 업데이트
    typingStatusCache.set(statusKey, { status, timestamp: now });
  }
  
  // 🧹 오래된 타이핑 상태 정리 (1분 이상된 것들)
  for (const [key, value] of Array.from(typingStatusCache.entries())) {
    if (now - value.timestamp > 60000) { // 1분
      typingStatusCache.delete(key);
    }
  }
  
  // suggested_questions, objective_summary, metadata_personas, anchor_teaser, watch_*는 매번 고유한 키 사용 (throttle 우회)
  const eventKey = noThrottleStatuses.includes(status)
    ? `group_chat_status_${groupChatId}_${status}_${now}_${Math.random().toString(36).slice(2, 8)}`
    : `group_chat_status_${groupChatId}_${status}_${Math.floor(now / TYPING_STATUS_THROTTLE)}`;
  
  // 🎯 V68.3: watchTurn 텍스트 정리
  // 1. 내부 태그 제거 ([STAKE_MAP], [CLIFFHANGER], [TIMELINE_UPDATE] 등)
  // 2. 출처 표기([1][3]...) 추출 → 중복 제거 → 마지막에만 배치
  let sanitizedWatchTurn = extraData?.watchTurn;
  if (sanitizedWatchTurn?.text) {
    let cleanedText = sanitizedWatchTurn.text;
    
    // 1) 내부 태그 제거 (V68.5: 가드레일 태그 추가)
    cleanedText = cleanedText
      .replace(/\s*\[STAKE_MAP\]\s*/g, '')
      .replace(/\s*\[CLIFFHANGER\]\s*/g, '')
      .replace(/\s*\[TIMELINE_UPDATE\]\s*/g, '')
      .replace(/\s*\[RISK_ALERT\]\s*/g, '')
      .replace(/\s*\[EVIDENCE_INJECT\]\s*/g, '')
      .replace(/\s*\[EVIDENCE_DROP\]\s*/g, '')
      // 🎯 V68.5: 가드레일 태그 제거 (사용자 출력에서 숨김)
      .replace(/\s*\[확인 필요:[^\]]*\]\s*/g, '')
      .replace(/\s*\[Needs verification:[^\]]*\]\s*/g, '')
      .replace(/\s*\[要確認:[^\]]*\]\s*/g, '')
      .replace(/\s*\(확인 필요\)\s*/g, '')
      .replace(/\s*\(아직 근거 부족\)\s*/g, '')
      .replace(/\s*\(추정\)\s*/g, '')
      .replace(/\s*\(가능성\)\s*/g, '')
      .replace(/\s*\(출처 불분명\)\s*/g, '');
    
    // 2) 출처 표기 정리: [숫자] 패턴 추출 후 마지막에만 배치
    const citationPattern = /\[(\d+)\]/g;
    const citations: number[] = [];
    let match;
    while ((match = citationPattern.exec(cleanedText)) !== null) {
      citations.push(parseInt(match[1]));
    }
    
    // 출처 표기 모두 제거
    cleanedText = cleanedText.replace(/\s*\[\d+\]\s*/g, ' ').replace(/\s+/g, ' ').trim();
    
    // 중복 제거 후 정렬하여 마지막에 한 번만 추가
    if (citations.length > 0) {
      const uniqueCitations = [...new Set(citations)].sort((a, b) => a - b);
      const citationSuffix = ' ' + uniqueCitations.map(n => `[${n}]`).join('');
      cleanedText = cleanedText + citationSuffix;
    }
    
    if (cleanedText !== sanitizedWatchTurn.text) {
      console.log(`[🧹 WATCH_TEXT_SANITIZE] groupChatId=${groupChatId} cleaned text, citations=${citations.length}`);
      sanitizedWatchTurn = { ...sanitizedWatchTurn, text: cleanedText };
    }
  }
  
  return broadcastWithEventId('group_chat_status', {
    groupChatId,
    status,
    botInfo: extraData?.name ? { name: extraData.name, icon: extraData.icon, backgroundColor: extraData.backgroundColor } : undefined,
    questions: extraData?.questions,
    clientRequestId: extraData?.clientRequestId,  // 🎯 Task 3: 추천 질문 매칭용
    summary: extraData?.summary,  // 🎯 Step 225: 객관적 요약
    personas: extraData?.personas,  // 🎯 Step 225: 메타데이터 페르소나 목록
    deepDiveQuestions: extraData?.deepDiveQuestions,  // Deep Dive 질문
    // 🎯 V10.1: 논쟁 배경 설명 및 소스 카탈로그
    anchorTeaser: extraData?.anchorTeaser,
    sourcesCatalog: extraData?.sourcesCatalog,
    fullCatalog: extraData?.fullCatalog,  // 🎯 V57.0: FullCatalog (단일 SourceOfTruth)
    isSimulation: extraData?.isSimulation,
    // 🎬 V59.0: Watch Mode 데이터
    watchScript: extraData?.watchScript,
    watchTyping: extraData?.watchTyping,
    watchTurn: sanitizedWatchTurn,  // 🎯 V68.3: 태그 제거된 버전 사용
    watchStopReason: extraData?.watchStopReason,
    traceId: extraData?.traceId
  }, eventKey);
}

// 🚀 NEW: 개별 메시지 실시간 브로드캐스트 (핵심 수정)
export function broadcastGroupChatMessage(groupChatId: number, messageData: any) {
  const messageKey = `group_chat_message_${groupChatId}_${messageData.id}`;
  
  console.log(`[🚀 MESSAGE BROADCAST] 그룹채팅 ${groupChatId} - 메시지 ${messageData.id} 실시간 전송`);
  
  return broadcastWithEventId('group_chat_message', {
    groupChatId,
    message: messageData
  }, messageKey);
}

// ═══════════════════════════════════════════════════════════════════════════════
// 🎬 Step 43: Streaming Chunk Broadcast (타이핑 효과)
// ═══════════════════════════════════════════════════════════════════════════════

// 🔧 V641.21: 그룹별 스트리밍 seq 카운터 - 중복/순서 보장
const streamingSeqMap = new Map<string, number>();

function getNextSeq(groupChatId: number, userTurnId: number): number {
  const key = `${groupChatId}:${userTurnId}`;
  const current = streamingSeqMap.get(key) || 0;
  const next = current + 1;
  streamingSeqMap.set(key, next);
  return next;
}

export function resetStreamingSeq(groupChatId: number, userTurnId: number): void {
  const key = `${groupChatId}:${userTurnId}`;
  streamingSeqMap.delete(key);
  console.log(`[🔧 V641.21] Streaming seq reset: ${key}`);
}

/**
 * 스트리밍 청크 브로드캐스트 - 타이핑 효과를 위해 텍스트를 청크 단위로 전송
 * 프론트엔드의 agentStreaming 이벤트 핸들러와 연동
 * 🔧 V641.21: seq 추가 - 클라이언트에서 순서 검증 및 중복 드롭
 */
export function broadcastStreamingChunk(
  groupChatId: number,
  data: {
    agentId: number | null;
    agentName: string;
    agentIcon?: string;
    agentColor?: string;
    partialContent: string;
    userTurnId: number;
  }
) {
  // agentId가 null이면 가상 ID 부여 (앵커용)
  const effectiveAgentId = data.agentId ?? -1; // -1 = 앵커/진행자
  
  // 🔧 V641.21: seq 생성
  const seq = getNextSeq(groupChatId, data.userTurnId);
  const contentLen = data.partialContent.length;
  
  console.log(`[🔧 V641.21 SEQ] group=${groupChatId} turn=${data.userTurnId} seq=${seq} len=${contentLen}`);
  
  // 🔍 V656: 스트리밍 판정 로그 - BE_STREAM:BROADCAST
  const reqId = (global as any).__currentStreamRequestId || 'unknown';
  console.log(`[BE_STREAM:BROADCAST] requestId=${reqId} groupChatId=${groupChatId} chunkLen=${contentLen} activeClientsCount=${sseClients.size}`);
  
  // 🔧 V655: roomKey 추가 (gc_{groupChatId} 형식)
  const roomKey = `gc_${groupChatId}`;
  
  return broadcastWithEventId('agent_streaming_chunk', {
    groupChatId,
    roomKey, // 🔧 V655: roomKey 추가
    agentId: effectiveAgentId,
    agentName: data.agentName,
    agentIcon: data.agentIcon || '🎙️',
    agentColor: data.agentColor || '#6B7280',
    partialContent: data.partialContent,
    userTurnId: data.userTurnId,
    seq // 🔧 V641.21: 순서 번호 추가
  });
}

/**
 * 텍스트를 청크 단위로 스트리밍 전송 (누적 텍스트 방식)
 * 
 * 🎬 Step 43 Fix: 각 청크마다 **누적된 전체 텍스트**를 전송
 * - 순서 보장: 프론트엔드는 단순히 partialContent를 교체하면 됨
 * - 깜빡임 방지: 누락된 청크가 있어도 문제 없음
 * 
 * @param text 전송할 전체 텍스트
 * @param chunkSize 청크 크기 (기본: 10자)
 * @param delayMs 청크 간 딜레이 (기본: 30ms)
 */
export async function streamTextToClient(
  groupChatId: number,
  text: string,
  agentInfo: {
    agentId: number | null;
    agentName: string;
    agentIcon?: string;
    agentColor?: string;
    userTurnId: number;
  },
  options: { chunkSize?: number; delayMs?: number } = {}
): Promise<void> {
  const { chunkSize = 10, delayMs = 30 } = options;
  
  // 청크 개수 계산
  const totalChunks = Math.ceil(text.length / chunkSize);
  
  console.log(`[🎬 STREAM] 시작: ${text.length}자 → ${totalChunks}개 청크 (${chunkSize}자씩, ${delayMs}ms 딜레이)`);
  
  // 🎬 누적 방식: 매번 전체 텍스트를 0부터 현재까지 전송
  for (let i = 0; i < totalChunks; i++) {
    const endIndex = Math.min((i + 1) * chunkSize, text.length);
    const cumulativeText = text.slice(0, endIndex);
    
    broadcastStreamingChunk(groupChatId, {
      ...agentInfo,
      partialContent: cumulativeText  // 누적된 전체 텍스트
    });
    
    // 마지막 청크가 아니면 딜레이
    if (i < totalChunks - 1 && delayMs > 0) {
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
  
  console.log(`[🎬 STREAM] 완료: ${agentInfo.agentName}`);
  
  // 🎬 Step 43 Fix: 스트리밍 완료 신호 발송
  broadcastStreamingComplete(groupChatId, {
    agentId: agentInfo.agentId,
    agentName: agentInfo.agentName,
    userTurnId: agentInfo.userTurnId,
    finalLength: text.length
  });
}

/**
 * 🎬 Step 43: 스트리밍 완료 신호
 * 특정 에이전트의 스트리밍이 완료되었음을 알림 (프론트엔드에서 streamingByTurn 정리용)
 */
export function broadcastStreamingComplete(
  groupChatId: number,
  data: {
    agentId: number | null;
    agentName: string;
    userTurnId: number;
    finalLength: number;
  }
) {
  const effectiveAgentId = data.agentId ?? -1;
  
  console.log(`[🎬 STREAM COMPLETE] ${data.agentName} (${data.finalLength}자)`);
  
  return broadcastWithEventId('agent_streaming_complete', {
    groupChatId,
    agentId: effectiveAgentId,
    agentName: data.agentName,
    userTurnId: data.userTurnId,
    finalLength: data.finalLength
  });
}

/**
 * 📚 메시지 sources 업데이트 브로드캐스트
 * 스트리밍 완료 후 DB 저장된 sources를 프론트엔드에 전달
 * Perplexity 스타일 인라인 인용 표시용
 */
export function broadcastMessageSourcesUpdate(
  groupChatId: number,
  messageId: number,
  sources: Array<{ url: string; title?: string; snippet?: string }>
) {
  if (!sources || sources.length === 0) {
    return 0;
  }
  
  console.log(`[📚 SOURCES UPDATE] 그룹채팅 ${groupChatId} - 메시지 ${messageId}: ${sources.length}개 sources 전송`);
  
  return broadcastWithEventId('message_sources_update', {
    groupChatId,
    messageId,
    sources
  });
}
