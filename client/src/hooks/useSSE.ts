import { useEffect, useRef, useReducer } from 'react';
import { flushSync } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import { SYSTEM_TAGS } from '@/constants/summonConfig';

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

export function useSSE(isAuthenticated: boolean, currentUserId?: string, currentPath?: string, activeGroupChatId?: number | null) {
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
    // 🎯 게스트/임베드 경로 감지: callnask, embed 경로에서는 인증 없이도 SSE 연결 허용
    const pathToCheck = currentPath || window.location.pathname;
    const isGuestEmbedPath = pathToCheck.includes('/callnask/') || 
                             pathToCheck.includes('/embed/') ||
                             pathToCheck.includes('/callnask-guest') ||
                             pathToCheck.startsWith('/callnask');
    
    const shouldConnect = isAuthenticated || isGuestEmbedPath;
    
    console.log('[🔄 SSE EFFECT] useEffect 실행 - isAuthenticated:', isAuthenticated, 'path:', pathToCheck, 'isGuestEmbedPath:', isGuestEmbedPath, 'shouldConnect:', shouldConnect);
    
    if (!shouldConnect) {
      if (eventSourceRef.current) {
        console.log('[🔒 SSE] 연결 조건 불충족 - 기존 연결 종료');
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      dispatch({ type: 'CLEAR_ALL' });
      return;
    }

    if (eventSourceRef.current) {
      console.log('[✅ SSE] 이미 연결되어 있음 - 스킵');
      return;
    }

    console.log('[🚀 SSE] 새 EventSource 연결 시작...');
    const eventSource = new EventSource('/events');
    eventSourceRef.current = eventSource;

    eventSource.onopen = () => {
      console.log('[🔗 SSE OPENED] Connection established for real-time updates');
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
          
          // 🎯 Step 225 FIX: agentName에서 시스템 태그 제거
          let agentName = data.agentName || '';
          agentName = agentName
            .replace(/^SPEAKER:/i, '')           // 시작 부분의 SPEAKER: 제거
            .replace(/SPEAKER:/gi, '')           // 어디서든 SPEAKER: 제거
            .replace(/\[SPEAKER:([^\]]*)\]/g, '$1')  // [SPEAKER:Name] → Name 추출
            .replace(new RegExp(SYSTEM_TAGS.END_SPEAKER.replace(/[[\]]/g, '\\$&'), 'g'), '')
            .replace(new RegExp(SYSTEM_TAGS.METADATA_PERSONAS_START.replace(/[[\]]/g, '\\$&'), 'g'), '')
            .replace(new RegExp(SYSTEM_TAGS.METADATA_PERSONAS_END.replace(/[[\]]/g, '\\$&'), 'g'), '')
            .replace(new RegExp(SYSTEM_TAGS.OBJECTIVE_SUMMARY_START.replace(/[[\]]/g, '\\$&'), 'g'), '')
            .replace(new RegExp(SYSTEM_TAGS.OBJECTIVE_SUMMARY_END.replace(/[[\]]/g, '\\$&'), 'g'), '')
            .trim();
          
          // 🎯 Step 225: 시스템 태그만 남은 이름이면 스킵
          if (!agentName || agentName.startsWith('[') || agentName.length < 2) {
            console.log(`[🚫 SSE SKIP] 시스템 태그 이름 스킵: ${data.agentName}`);
            return;
          }
          
          // 🚫 페이지 이동 시 스트리밍 무시: 현재 URL이 해당 대화방이 아니면 이벤트 발송 안함
          const currentPath = window.location.pathname;
          // 🎯 통합 모드 지원: activeGroupChatIdRef가 있으면 우선 사용
          const activeId = activeGroupChatIdRef.current;
          
          // 정확한 경로 매칭: /group-chat/{id} 형식에서 ID 추출 후 비교
          const groupChatMatch = currentPath.match(/^\/group-chat\/(\d+)/);
          const embedMatch = currentPath.match(/^\/embed\/([^/]+)/);
          // 🔧 UUID 경로 감지: /callnask/{uuid} 형식 (숫자가 아닌 embedCode)
          const callnaskUuidMatch = currentPath.match(/^\/callnask\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/i);
          const callnaskNumericMatch = currentPath.match(/^\/callnask\/(\d+)/);
          // 🎯 /callnask 또는 /callnask/unified 경로 (ID 없이) 감지
          const isCallnaskUnifiedPath = currentPath === '/callnask' || currentPath.startsWith('/callnask/unified') || currentPath.startsWith('/callnask?');
          
          const isOnThisGroupChat = 
            // 🎯 activeGroupChatId가 전달되었으면 그것으로 비교 (통합 모드 우선)
            (activeId && activeId === groupChatId) ||
            (groupChatMatch && parseInt(groupChatMatch[1]) === groupChatId) ||
            (callnaskNumericMatch && parseInt(callnaskNumericMatch[1]) === groupChatId) ||
            // 🔵 UUID embedCode 경로: activeId가 설정될 때까지 허용 (embed 방식과 동일)
            (callnaskUuidMatch && !activeId) ||
            // 🎯 통합 모드 경로에서 activeId가 없어도 일단 허용 (초기 로딩)
            (isCallnaskUnifiedPath && !activeId) ||
            embedMatch; // embed은 embedCode 기반이라 ID 매칭 어려움 - 일단 허용
          
          if (!isOnThisGroupChat) {
            // 해당 대화방 페이지가 아니면 조용히 무시 (백그라운드 스트리밍)
            return;
          }
          
          console.log(`[🎬 SSE STREAMING] ${agentName} 부분 응답: ${partialContent.length}자`);
          
          // 커스텀 이벤트로 컴포넌트에 전달 (실시간 업데이트)
          const streamingEvent = new CustomEvent('agentStreaming', {
            detail: {
              groupChatId,
              agentId,
              agentName,
              agentIcon,
              agentColor,
              partialContent,
              userTurnId
            }
          });
          window.dispatchEvent(streamingEvent);
        } else if (data.type === 'agent_streaming_complete') {
          // 🎬 Step 43: 스트리밍 완료 신호 - streamingByTurn 정리
          const { groupChatId, agentId, agentName, userTurnId, finalLength } = data;
          
          // 🚫 페이지 이동 시 완료 신호 무시
          const currentPath = window.location.pathname;
          // 🎯 통합 모드 지원: activeGroupChatIdRef가 있으면 우선 사용
          const activeId = activeGroupChatIdRef.current;
          
          // 정확한 경로 매칭
          const groupChatMatch = currentPath.match(/^\/group-chat\/(\d+)/);
          const embedMatch = currentPath.match(/^\/embed\/([^/]+)/);
          // 🔧 UUID 경로 감지: /callnask/{uuid} 형식 (숫자가 아닌 embedCode)
          const callnaskUuidMatch = currentPath.match(/^\/callnask\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/i);
          const callnaskNumericMatch = currentPath.match(/^\/callnask\/(\d+)/);
          const isCallnaskUnifiedPath = currentPath === '/callnask' || currentPath.startsWith('/callnask/unified') || currentPath.startsWith('/callnask?');
          
          const isOnThisGroupChat = 
            (activeId && activeId === groupChatId) ||
            (groupChatMatch && parseInt(groupChatMatch[1]) === groupChatId) ||
            (callnaskNumericMatch && parseInt(callnaskNumericMatch[1]) === groupChatId) ||
            // 🔵 UUID embedCode 경로: activeId가 설정될 때까지 허용
            (callnaskUuidMatch && !activeId) ||
            (isCallnaskUnifiedPath && !activeId) ||
            embedMatch;
          
          if (!isOnThisGroupChat) {
            // 해당 대화방 페이지가 아니면 조용히 무시
            return;
          }
          
          console.log(`[🎬 SSE COMPLETE] ${agentName} 스트리밍 완료 (${finalLength}자)`);
          
          // 커스텀 이벤트로 컴포넌트에 전달 (스트리밍 정리)
          const completeEvent = new CustomEvent('agentStreamingComplete', {
            detail: {
              groupChatId,
              agentId,
              agentName,
              userTurnId,
              finalLength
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
          
          const isOnThisGroupChat = 
            // 🎯 activeGroupChatId가 전달되었으면 그것으로 비교 (통합 모드 우선)
            (activeId && activeId === groupChatId) ||
            (groupChatMatch && parseInt(groupChatMatch[1]) === groupChatId) ||
            (callnaskNumericMatch && parseInt(callnaskNumericMatch[1]) === groupChatId) ||
            // 🔵 UUID embedCode 경로: activeId가 설정될 때까지 허용
            (callnaskUuidMatch && !activeId) ||
            // 🎯 통합 모드 경로에서 activeId가 없어도 일단 허용 (초기 로딩)
            (isCallnaskUnifiedPath && !activeId) ||
            embedMatch;
          
          if (!isOnThisGroupChat) {
            // 해당 대화방 페이지가 아니면 메시지 캐싱 스킵
            // 사용자가 대화방으로 돌아오면 React Query가 자동으로 새 메시지 로드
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
          
          console.log(`[🚀 SSE MESSAGE] 그룹채팅 ${groupChatId} - 메시지 ${message.id} 수신 (seq: ${sequence}, key: ${message.messageKey})`);
          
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
          
          const isOnThisGroupChat = 
            // 🎯 activeGroupChatId가 전달되었으면 그것으로 비교 (통합 모드 우선)
            (activeIdNum && activeIdNum === dataGroupChatId) ||
            // 숫자 ID 경로: /group-chat/123 또는 /callnask/123
            (groupChatMatch && parseInt(groupChatMatch[1]) === dataGroupChatId) ||
            (callnaskNumericMatch && parseInt(callnaskNumericMatch[1]) === dataGroupChatId) ||
            // 🔵 UUID embedCode 경로: activeId가 설정될 때까지 허용 (embed 방식과 동일)
            (callnaskUuidMatch && !activeIdNum) ||
            (isCallnaskUnifiedPath && !activeIdNum) ||
            // embed 경로도 허용
            embedMatch;
          
          if (!isOnThisGroupChat) {
            // 해당 대화방 페이지가 아니면 상태 이벤트 스킵
            console.log(`[🔮 SSE SKIP] groupChatId 불일치 - activeId: ${activeIdNum}, dataId: ${dataGroupChatId}, status: ${data.status}, path: ${currentPath}`);
            return;
          }
          
          // 🎯 타이핑 상태 이벤트를 커스텀 이벤트로 전달하여 GroupChat 컴포넌트에서 처리
          console.log(`[🎯 SSE STATUS] 그룹채팅 ${dataGroupChatId} 상태: ${data.status}`);
          
          // 🔵 추천 질문 수신 시 특별 로그
          if (data.status === 'suggested_questions' && data.questions) {
            console.log("%c[🔮 SSE SUGGESTED_QUESTIONS RECEIVED]", "color: blue; font-size: 14px; font-weight: bold;", 
              `chatId=${dataGroupChatId}, questions=${data.questions.length}개:`, data.questions.slice(0, 3));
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

    return () => {
      console.log('[🧹 SSE CLEANUP] useEffect 정리 함수 실행');
      if (eventSourceRef.current) {
        console.log('[🛑 SSE] EventSource 연결 종료 중...');
        eventSourceRef.current.close();
        eventSourceRef.current = null;
        console.log('[✅ SSE] 연결 종료 완료');
      }
      dispatch({ type: 'CLEAR_ALL' });
    };
  }, [isAuthenticated, currentPath]); // Reconnect when auth or path changes (guest mode support)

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