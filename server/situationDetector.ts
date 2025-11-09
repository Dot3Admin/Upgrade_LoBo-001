// situationDetector.ts
// 규칙 기반 상황 감지 시스템 (토큰 절약형)

export type SituationType = 
  | '인사'
  | '긍정_동의'
  | '부정_반박'
  | '질문_대답'
  | '감탄_칭찬'
  | '위로_공감'
  | '제안_권유'
  | '설명_논증'
  | '확인_재질문'
  | '마무리_작별'
  | 'general';

/**
 * 규칙 기반 상황 감지 (LLM 호출 없이 토큰 절약)
 * @param userMessage 사용자 메시지
 * @returns 감지된 상황 타입
 */
export function detectSituation(userMessage: string): SituationType {
  const msg = userMessage.toLowerCase().trim();
  
  // 1. 인사 (안녕, 반가워, 처음 등)
  if (/^(안녕|반가|처음|오랜만|hi|hello|hey)/i.test(msg)) {
    return '인사';
  }
  
  // 2. 긍정/동의 (맞아, 그렇지, 동의, 찬성 등)
  if (/맞(아|습니다|네요|죠)|그렇(지|네요|습니다)|동의|찬성|좋(아|네요|습니다)|옳(아|습니다)/i.test(msg)) {
    return '긍정_동의';
  }
  
  // 3. 부정/반박 (아니, 반대, 글쎄, 틀렸어 등)
  if (/아니(야|에요|요|네요)|반대|글쎄|틀렸|다르(게|다|네요)|동의.*않|잘못/i.test(msg)) {
    return '부정_반박';
  }
  
  // 4. 질문/대답 (?, 뭐, 어떻게, 왜, 어디 등)
  if (/\?|뭐|무엇|어떻(게|니|까)|왜|언제|어디|누구|어느|얼마|what|how|why|when|where|who/i.test(msg)) {
    return '질문_대답';
  }
  
  // 5. 감탄/칭찬 (대단, 멋져, 훌륭, 최고 등)
  if (/대단|멋(져|지다|있)|훌륭|최고|놀라(워|운)|amazing|great|wonderful|awesome/i.test(msg)) {
    return '감탄_칭찬';
  }
  
  // 6. 위로/공감 (힘들, 슬프, 걱정, 안타깝 등)
  if (/힘들|어렵|슬프|우울|걱정|불안|안타깝|속상|괴롭|미안|죄송/i.test(msg)) {
    return '위로_공감';
  }
  
  // 7. 제안/권유 (~하자, ~하는게 어때, ~하면 좋겠어 등)
  if (/~?하(자|세요|시죠)|어때|어떨까|추천|권(해|유)|~?해.*보(세요|시죠|는게)/i.test(msg)) {
    return '제안_권유';
  }
  
  // 8. 확인/재질문 (~라는 말, ~이라는 뜻, 다시 말해 등)
  if (/~?(이)?라는.*(말|뜻|거)|다시.*말|확인|맞(나|니|아)|~?(인|이)가요\?/i.test(msg)) {
    return '확인_재질문';
  }
  
  // 9. 마무리/작별 (잘가, 고마워, 도움됐어, 끝 등)
  if (/잘.*가|고마(워|웠|습니다)|감사|도움.*됐|충분|이만|끝|bye|goodbye|thanks/i.test(msg)) {
    return '마무리_작별';
  }
  
  // 10. 설명/논증 - 긴 문장이거나 위에 해당 안 되면 설명으로 간주
  if (msg.length > 50) {
    return '설명_논증';
  }
  
  // 11. 기본값 (명확하지 않음 → LLM 자유)
  return 'general';
}

/**
 * 상황별 톤 힌트 (간결하게, 토큰 10~20개 수준)
 * @param situation 감지된 상황
 * @returns LLM에게 전달할 짧은 힌트
 */
export function getSituationToneHint(situation: SituationType): string {
  const hints: Record<SituationType, string> = {
    '인사': '밝고 친근하게 인사하세요',
    '긍정_동의': '확신 있게 동의하는 톤으로',
    '부정_반박': '정중하지만 분명하게 다른 의견 제시',
    '질문_대답': '명확하고 도움되는 정보 제공',
    '감탄_칭찬': '진심 어린 칭찬과 격려로',
    '위로_공감': '따뜻하게 공감하며 위로',
    '제안_권유': '긍정적으로 제안하는 톤',
    '설명_논증': '논리적이고 설득력 있게 설명',
    '확인_재질문': '명확히 재확인하며 답변',
    '마무리_작별': '따뜻하게 마무리 인사',
    'general': '' // 힌트 없음, LLM 자유
  };
  
  return hints[situation] || '';
}

/**
 * 디버깅용 로그
 */
export function logSituationDetection(userMessage: string, situation: SituationType): void {
  const preview = userMessage.slice(0, 30) + (userMessage.length > 30 ? '...' : '');
  console.log(`[🎯 상황 감지] "${preview}" → ${situation}`);
}
