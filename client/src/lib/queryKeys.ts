/**
 * 🔑 Step 126: Centralized Query Keys with Session Isolation
 * 
 * 모든 쿼리/mutation/SSE에서 동일한 키 형식을 사용하여 세션별 캐시 분리
 * - embedCode: embed 페이지 식별자
 * - chatSessionId: 각 대화 세션의 고유 ID (새 대화 시작 시 갱신)
 */

export const queryKeys = {
  /**
   * 메시지 캐시 키 - 세션별로 분리
   * 새 대화를 시작할 때마다 chatSessionId가 변경되어 캐시가 자동 분리됨
   */
  messages: (embedCode: string, chatSessionId: string) => 
    ['embed', embedCode, 'messages', chatSessionId] as const,
  
  /**
   * 레거시 메시지 캐시 키 (이전 버전 호환용 - 삭제 시 사용)
   */
  messagesLegacy: (embedCode: string) => 
    [`/api/embed/${embedCode}/messages`] as const,
  
  /**
   * 에이전트 캐시 키
   */
  agents: (embedCode: string) => 
    [`/api/embed/${embedCode}/agents`] as const,
};

/**
 * 새 채팅 세션 ID 생성
 * 각 대화방(뉴스카드 클릭 등)마다 고유한 ID를 부여
 */
export const generateChatSessionId = (): string => {
  return `chat_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
};
