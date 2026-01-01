/**
 * 🏓 V49.0 Ping-Pong Guard - 공유 유틸리티
 * 모든 대화 생성 경로에서 연속 발언 방지를 강제합니다.
 * 
 * 적용 대상:
 * - server/routes.ts (API 엔드포인트)
 * - server/search/searchClient.ts (VERDICT v4.0)
 * - server/turnBasedScenario.ts (턴 기반 시나리오)
 * - server/services/summonDebateEngine.ts (SUMMON 배틀)
 * - server/services/characterOrchestrator.ts (캐릭터 오케스트레이션)
 * - server/trinityEngine.ts (Trinity 시나리오)
 * - 모든 캐시 읽기 경로
 */

export interface GenericTurn {
  name?: string;
  speaker?: string;
  agentName?: string;
  character?: string;
  message?: string;
  content?: string;
  [key: string]: any;
}

/**
 * 🏓 V49.0: 연속 발언 방지 - 모든 대화 턴에 적용
 * 같은 화자가 연속으로 발언하면 2번째부터 필터링
 * 
 * @param turns 대화 턴 배열
 * @param speakerKey 화자 이름 필드 (기본: 'name')
 * @returns 필터링된 턴 배열
 */
export function enforcePingPongTurns<T extends GenericTurn>(
  turns: T[],
  speakerKey: keyof T = 'name' as keyof T
): T[] {
  if (!turns || turns.length < 2) return turns;

  const result: T[] = [];
  let previousSpeaker = '';
  let filteredCount = 0;

  for (const turn of turns) {
    // 화자 이름 추출 (다양한 필드명 지원)
    const speakerName = (
      turn[speakerKey] || 
      turn.name || 
      turn.speaker || 
      turn.agentName || 
      turn.character || 
      ''
    ) as string;
    
    const normalizedSpeaker = speakerName.toLowerCase().trim();

    // 연속 발언자 차단
    if (normalizedSpeaker === previousSpeaker && previousSpeaker !== '') {
      filteredCount++;
      console.log(`[🏓 V49.0 GUARD] 연속 발언 차단: "${speakerName}" (${filteredCount}번째)`);
      continue;
    }

    result.push(turn);
    previousSpeaker = normalizedSpeaker;
  }

  if (filteredCount > 0) {
    console.log(`[🏓 V49.0 GUARD] 연속 발언 필터링 완료: ${turns.length}턴 → ${result.length}턴 (${filteredCount}개 제거)`);
  }

  return result;
}

/**
 * 🏓 V49.0: 메시지 길이 강제 - 50자 + 1-2문장 제한
 * 
 * @param content 메시지 내용
 * @param speakerName 화자 이름 (로깅용)
 * @returns 제한 적용된 메시지
 */
export function enforceV49MessageLength(content: string, speakerName: string = 'Unknown'): string {
  const MAX_CHARS = 50;
  const MAX_SENTENCES = 2;

  if (!content) return content;

  // 1단계: 문장 수 제한 (1-2문장만 허용)
  const sentences = content.split(/(?<=[.!?。！？])\s*/).filter(s => s.trim().length > 0);
  let result = sentences.slice(0, MAX_SENTENCES).join(' ').trim();

  if (sentences.length > MAX_SENTENCES) {
    console.log(`[🏓 V49.0 LENGTH] ${speakerName}: ${sentences.length}문장 → ${MAX_SENTENCES}문장`);
  }

  // 2단계: 50자 제한 적용
  if (result.length <= MAX_CHARS) {
    return result;
  }

  console.log(`[🏓 V49.0 LENGTH] ${speakerName}: ${result.length}자 → ${MAX_CHARS}자`);

  // 첫 번째 문장만 시도
  const firstSentence = sentences[0] || result;
  if (firstSentence.length <= MAX_CHARS) {
    return firstSentence;
  }

  // 강제 47자 자르기 (... 3자 포함 = 50자)
  let truncated = firstSentence.substring(0, MAX_CHARS - 3).trimEnd();

  // 단어 단위로 끊기
  const lastSpace = truncated.lastIndexOf(' ');
  if (lastSpace > (MAX_CHARS - 3) * 0.6) {
    truncated = truncated.substring(0, lastSpace);
  }

  return truncated + '...';
}

/**
 * 🏓 V49.0: 대화 턴 배열에 길이 제한 일괄 적용
 * 
 * @param turns 대화 턴 배열
 * @param messageKey 메시지 필드 (기본: 'message')
 * @param speakerKey 화자 이름 필드 (기본: 'name')
 * @returns 길이 제한 적용된 턴 배열
 */
export function enforceV49TurnLengths<T extends GenericTurn>(
  turns: T[],
  messageKey: keyof T = 'message' as keyof T,
  speakerKey: keyof T = 'name' as keyof T
): T[] {
  return turns.map(turn => {
    const message = (turn[messageKey] || turn.message || turn.content || '') as string;
    const speaker = (turn[speakerKey] || turn.name || 'Unknown') as string;
    const enforced = enforceV49MessageLength(message, speaker);
    
    return {
      ...turn,
      [messageKey]: enforced
    };
  });
}

/**
 * 🏓 V49.0: 전체 검증 (연속 발언 방지 + 길이 제한)
 * 
 * @param turns 대화 턴 배열
 * @param options 옵션
 * @returns 검증된 턴 배열
 */
export function validateV49Compliance<T extends GenericTurn>(
  turns: T[],
  options: {
    speakerKey?: keyof T;
    messageKey?: keyof T;
    enforceLength?: boolean;
  } = {}
): T[] {
  const { speakerKey = 'name' as keyof T, messageKey = 'message' as keyof T, enforceLength = true } = options;

  // 1. 연속 발언 방지
  let result = enforcePingPongTurns(turns, speakerKey);

  // 2. 길이 제한 (옵션)
  if (enforceLength) {
    result = enforceV49TurnLengths(result, messageKey, speakerKey);
  }

  return result;
}
