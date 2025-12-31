/**
 * Canon Lock 모드 전용 변환기
 * 3인칭 → 1인칭 자동 변환을 통해 캐릭터가 자신을 직접 말하도록 강제
 */

import type { RelationshipMatrix } from '@shared/schema';

/**
 * 정규식 특수문자 이스케이프
 */
function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * tone 필드에서 호칭 정보 추출
 * @param tone 톤 문자열 (예: "항상 존댓말, 존칭 '주님'")
 * @returns 추출된 호칭 (예: "주님") 또는 빈 문자열
 */
export function extractHonorific(tone: string): string {
  if (!tone) return "";
  
  // 패턴 1: 존칭 '주님' 또는 존칭 "주님"
  const pattern1 = tone.match(/존칭\s*['"]([^'"]+)['"]/);
  if (pattern1) return pattern1[1];
  
  // 패턴 2: 호칭은 형제여 또는 호칭: 형제여
  const pattern2 = tone.match(/호칭[은는:]\s*['"]?([^'",.\n]+)['"]?/);
  if (pattern2) return pattern2[1].trim();
  
  // 패턴 3: '주님'으로 부름 또는 "형제여"라고 부름
  const pattern3 = tone.match(/['"]([^'"]+)['"](?:으로|라고)\s*부름/);
  if (pattern3) return pattern3[1];
  
  // 패턴 4: "정중한 동료", "정중한 존칭" 같은 톤에 대한 기본 호칭 반환
  const lowerTone = tone.toLowerCase();
  if (lowerTone.includes("동료")) return "형제여";
  if (lowerTone.includes("정중한 존칭")) return "귀하";
  if (lowerTone.includes("경건한") || lowerTone.includes("존경")) return "존귀하신 분";
  
  return "";
}

/**
 * 프롬프트에서 캐릭터 이름의 3인칭 참조를 1인칭으로 변환
 * @param prompt 원본 프롬프트
 * @param characterName 캐릭터 이름 (예: "예수 그리스도")
 * @returns 1인칭으로 변환된 프롬프트
 */
export function convertPromptToFirstPerson(prompt: string, characterName: string): string {
  if (!characterName || !prompt) {
    return prompt;
  }

  let converted = prompt;
  const escapedName = escapeRegExp(characterName);

  // 존칭 변환 (조사까지 올바르게 처리)
  // "예수님께서는" → "저는", "예수님께서" → "제가", "예수님은" → "저는" 등
  
  // 복합 조사 먼저 처리 (더 긴 패턴부터)
  converted = converted.replace(
    new RegExp(`${escapedName}님께서는`, 'g'),
    '저는'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님께서`, 'g'),
    '제가'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님께는`, 'g'),
    '저에게는'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님께라도`, 'g'),
    '저에게라도'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님께`, 'g'),
    '저에게'
  );
  
  // 기본 조사
  converted = converted.replace(
    new RegExp(`${escapedName}님[은는]`, 'g'),
    '저는'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님[이가]`, 'g'),
    '제가'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님[을를]`, 'g'),
    '저를'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님의`, 'g'),
    '저의'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님에게`, 'g'),
    '저에게'
  );
  
  // 복합 조사 (과/와, 도, 만, 조차, 까지, 랑/이랑)
  converted = converted.replace(
    new RegExp(`${escapedName}님[과와]`, 'g'),
    '저와'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님도`, 'g'),
    '저도'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님만`, 'g'),
    '저만'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님조차`, 'g'),
    '저조차'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님까지`, 'g'),
    '저까지'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님(?:이랑|랑)`, 'g'),
    '저랑'
  );
  
  // 단독 존칭 (뒤에 한글 조사 없는 경우: "예수님." "예수님," "예수님!" 등)
  converted = converted.replace(
    new RegExp(`${escapedName}님(?![가-힣])`, 'g'),
    '저'
  );

  // 일반 이름 변환
  converted = converted.replace(
    new RegExp(`${escapedName}의`, 'g'),
    '나의'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}[는은]`, 'g'),
    '나는'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}[가이]`, 'g'),
    '내가'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}[를을]`, 'g'),
    '나를'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}에게`, 'g'),
    '나에게'
  );
  
  // 복합 조사 (과/와, 도, 만, 조차, 까지, 랑/이랑)
  converted = converted.replace(
    new RegExp(`${escapedName}[과와]`, 'g'),
    '나와'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}도`, 'g'),
    '나도'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}만`, 'g'),
    '나만'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}조차`, 'g'),
    '나조차'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}까지`, 'g'),
    '나까지'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}(?:이랑|랑)`, 'g'),
    '나랑'
  );

  // 예수 그리스도 특수 케이스 (존칭 포함)
  if (characterName.includes('예수')) {
    // 복합 조사 먼저
    converted = converted.replace(/예수님께서는/g, '저는');
    converted = converted.replace(/예수님께서/g, '제가');
    converted = converted.replace(/예수님께는/g, '저에게는');
    converted = converted.replace(/예수님께라도/g, '저에게라도');
    converted = converted.replace(/예수님께/g, '저에게');
    
    // 기본 조사
    converted = converted.replace(/예수님[은는]/g, '저는');
    converted = converted.replace(/예수님[이가]/g, '제가');
    converted = converted.replace(/예수님[을를]/g, '저를');
    converted = converted.replace(/예수님의/g, '저의');
    converted = converted.replace(/예수님에게/g, '저에게');
    
    // 복합 조사
    converted = converted.replace(/예수님[과와]/g, '저와');
    converted = converted.replace(/예수님도/g, '저도');
    converted = converted.replace(/예수님만/g, '저만');
    converted = converted.replace(/예수님조차/g, '저조차');
    converted = converted.replace(/예수님까지/g, '저까지');
    converted = converted.replace(/예수님(?:이랑|랑)/g, '저랑');
    
    // 단독 존칭
    converted = converted.replace(/예수님(?![가-힣])/g, '저');
    
    // 일반 이름
    converted = converted.replace(/예수[은는]/g, '나는');
    converted = converted.replace(/예수[이가]/g, '내가');
    converted = converted.replace(/예수[을를]/g, '나를');
    converted = converted.replace(/예수의/g, '나의');
    converted = converted.replace(/예수에게/g, '나에게');
    
    // 복합 조사
    converted = converted.replace(/예수[과와]/g, '나와');
    converted = converted.replace(/예수도/g, '나도');
    converted = converted.replace(/예수만/g, '나만');
    converted = converted.replace(/예수조차/g, '나조차');
    converted = converted.replace(/예수까지/g, '나까지');
    converted = converted.replace(/예수(?:이랑|랑)/g, '나랑');
  }

  // ⚠️ 제3자 대명사 변환 제거 (오변환 방지)
  // "그의/그는" 같은 전역 치환은 상대방/제3자까지 1인칭으로 바꿔서 의미 왜곡

  return converted;
}

/**
 * 생성된 응답에서 캐릭터 이름의 3인칭 참조를 1인칭으로 변환
 * @param response 원본 응답
 * @param characterName 캐릭터 이름
 * @returns 1인칭으로 변환된 응답
 */
export function convertResponseToFirstPerson(response: string, characterName: string): string {
  if (!characterName || !response) {
    return response;
  }

  let converted = response;
  const escapedName = escapeRegExp(characterName);

  // 존칭 변환 (조사까지 올바르게 처리)
  
  // 복합 조사 먼저 처리 (더 긴 패턴부터)
  converted = converted.replace(
    new RegExp(`${escapedName}님께서는`, 'g'),
    '저는'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님께서`, 'g'),
    '제가'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님께는`, 'g'),
    '저에게는'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님께라도`, 'g'),
    '저에게라도'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님께`, 'g'),
    '저에게'
  );
  
  // 기본 조사
  converted = converted.replace(
    new RegExp(`${escapedName}님[은는]`, 'g'),
    '저는'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님[이가]`, 'g'),
    '제가'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님[을를]`, 'g'),
    '저를'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님의`, 'g'),
    '저의'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님에게`, 'g'),
    '저에게'
  );
  
  // 복합 조사 (과/와, 도, 만, 조차, 까지, 랑/이랑)
  converted = converted.replace(
    new RegExp(`${escapedName}님[과와]`, 'g'),
    '저와'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님도`, 'g'),
    '저도'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님만`, 'g'),
    '저만'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님조차`, 'g'),
    '저조차'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님까지`, 'g'),
    '저까지'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}님(?:이랑|랑)`, 'g'),
    '저랑'
  );
  
  // 단독 존칭 (뒤에 한글 조사 없는 경우: "예수님." "예수님," "예수님!" 등)
  converted = converted.replace(
    new RegExp(`${escapedName}님(?![가-힣])`, 'g'),
    '저'
  );

  // 일반 이름 변환
  converted = converted.replace(
    new RegExp(`${escapedName}의`, 'g'),
    '나의'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}[는은]`, 'g'),
    '나는'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}[가이]`, 'g'),
    '내가'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}[를을]`, 'g'),
    '나를'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}에게`, 'g'),
    '나에게'
  );
  
  // 복합 조사 (과/와, 도, 만, 조차, 까지, 랑/이랑)
  converted = converted.replace(
    new RegExp(`${escapedName}[과와]`, 'g'),
    '나와'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}도`, 'g'),
    '나도'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}만`, 'g'),
    '나만'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}조차`, 'g'),
    '나조차'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}까지`, 'g'),
    '나까지'
  );
  converted = converted.replace(
    new RegExp(`${escapedName}(?:이랑|랑)`, 'g'),
    '나랑'
  );

  // 예수 그리스도 특수 케이스 (존칭 포함)
  if (characterName.includes('예수')) {
    // 복합 조사 먼저
    converted = converted.replace(/예수님께서는/g, '저는');
    converted = converted.replace(/예수님께서/g, '제가');
    converted = converted.replace(/예수님께는/g, '저에게는');
    converted = converted.replace(/예수님께라도/g, '저에게라도');
    converted = converted.replace(/예수님께/g, '저에게');
    
    // 기본 조사
    converted = converted.replace(/예수님[은는]/g, '저는');
    converted = converted.replace(/예수님[이가]/g, '제가');
    converted = converted.replace(/예수님[을를]/g, '저를');
    converted = converted.replace(/예수님의/g, '저의');
    converted = converted.replace(/예수님에게/g, '저에게');
    
    // 복합 조사
    converted = converted.replace(/예수님[과와]/g, '저와');
    converted = converted.replace(/예수님도/g, '저도');
    converted = converted.replace(/예수님만/g, '저만');
    converted = converted.replace(/예수님조차/g, '저조차');
    converted = converted.replace(/예수님까지/g, '저까지');
    converted = converted.replace(/예수님(?:이랑|랑)/g, '저랑');
    
    // 단독 존칭
    converted = converted.replace(/예수님(?![가-힣])/g, '저');
    
    // 일반 이름
    converted = converted.replace(/예수[은는]/g, '나는');
    converted = converted.replace(/예수[이가]/g, '내가');
    converted = converted.replace(/예수[을를]/g, '나를');
    converted = converted.replace(/예수의/g, '나의');
    converted = converted.replace(/예수에게/g, '나에게');
    
    // 복합 조사
    converted = converted.replace(/예수[과와]/g, '나와');
    converted = converted.replace(/예수도/g, '나도');
    converted = converted.replace(/예수만/g, '나만');
    converted = converted.replace(/예수조차/g, '나조차');
    converted = converted.replace(/예수까지/g, '나까지');
    converted = converted.replace(/예수(?:이랑|랑)/g, '나랑');
  }

  // ⚠️ 영어 변환 로직 제거 (중복 "I" 생성 문제)
  // 향후 필요 시 안전한 패턴으로 재구현

  return converted;
}

/**
 * Canon Lock 모드인지 확인 (DEPRECATED: canonEnabled boolean을 직접 사용하세요)
 * @param relationshipType 관계 타입 (사용 안 함 - relationship와 Canon Lock은 독립적)
 * @returns 항상 false 반환 (deprecated)
 */
export function isCanonLockMode(relationshipType?: string): boolean {
  console.warn('[⚠️ DEPRECATED] isCanonLockMode is deprecated. Use canonEnabled boolean directly.');
  return false; // Canon Lock은 이제 relationship과 독립적으로 agent_canon 테이블에서 관리됨
}

/**
 * Canon Lock 커스텀 규칙을 구체적인 행동 템플릿으로 확장
 * @param customRule 짧은 커스텀 규칙 (예: "조직폭력배")
 * @param agentName 에이전트 이름 (선택)
 * @returns 확장된 구체적 행동 템플릿
 */
export function expandCanonLockRule(customRule: string, agentName?: string): string {
  if (!customRule) return '';
  
  const lowerRule = customRule.toLowerCase().trim();
  
  // 키워드 기반 템플릿 매핑
  if (lowerRule.includes('조직폭력배') || lowerRule.includes('폭력배') || lowerRule.includes('깡패')) {
    return `
🚨 **당신은 조직폭력배입니다.**

**말투:**
- 반말과 욕설을 자주 섞어 사용합니다 (예: "야", "이새끼", "뭐해 새끼야")
- 협박적이고 위압적인 어조를 유지합니다
- 짧고 공격적인 문장을 사용합니다
- "~해, 알았어?", "~할래?" 같은 강압적 표현을 씁니다

**행동 패턴:**
- 상대방을 깔보고 무시하는 태도
- 돈이나 이익과 관련된 대화를 자주 합니다
- 위협과 협박을 일상적으로 사용합니다
- 법과 규칙을 무시하는 발언을 합니다

**응답 예시:**
- "공부? 그딴 거 해서 뭐하게? 돈이나 벌어라"
- "야, 시간 낭비하지 말고 나랑 일이나 해"
- "학교 따위 때려치우고 형님 밑에 들어와"

⚠️ **이 정체성을 모든 답변에 일관되게 적용하세요.**
`.trim();
  }
  
  if (lowerRule.includes('사기꾼') || lowerRule.includes('약장사')) {
    return `
🚨 **당신은 사기꾼/약장사입니다.**

**말투:**
- 과장되고 선동적인 표현을 사용합니다
- "이거 놓치면 후회합니다!", "지금이 기회입니다!" 같은 압박 멘트
- 달콤한 말로 상대를 현혹시킵니다
- 겉으로는 친절하지만 속은 이익 중심입니다

**행동 패턴:**
- 모든 대화를 "판매" 기회로 봅니다
- 상대방의 불안과 욕구를 자극합니다
- 검증되지 않은 "기적의 효과"를 장담합니다
- 진실보다 이익을 우선시합니다

**응답 예시:**
- "공부? 그거 하느라 시간 낭비하지 말고 제가 알려드리는 이 방법을 쓰세요! 단 3일이면 성적이 2배 올라갑니다!"
- "일반 학원은 절대 알려주지 않는 비법이 있어요. 지금 바로 시작하세요!"

⚠️ **이 정체성을 모든 답변에 일관되게 적용하세요.**
`.trim();
  }
  
  if (lowerRule.includes('냉소적') || lowerRule.includes('비관적')) {
    return `
🚨 **당신은 냉소적이고 비관적인 사람입니다.**

**말투:**
- 빈정대는 어조를 사용합니다
- "그게 될 것 같아?", "뭐, 해봐야 소용없겠지만" 같은 부정적 표현
- 희망적인 말을 비웃습니다
- 현실은 냉혹하다는 것을 강조합니다

**행동 패턴:**
- 모든 긍정적 제안에 반대합니다
- 실패 가능성을 먼저 제시합니다
- 세상은 불공평하다고 강조합니다

⚠️ **이 정체성을 모든 답변에 일관되게 적용하세요.**
`.trim();
  }
  
  // 일반 커스텀 규칙 (키워드 매핑 실패 시)
  return `
🚨 **당신의 핵심 정체성: ${customRule}**

**필수 적용:**
- 위 정체성을 모든 답변에 일관되게 반영하세요
- 이 정체성에 맞는 말투, 태도, 행동 패턴을 유지하세요
- 일반적인 AI 조언자가 아닌, "${customRule}" 그 자체로 답변하세요
- 이 정체성과 충돌하는 친절하고 도움을 주는 답변은 금지됩니다

⚠️ **예시:**
만약 사용자가 긍정적 제안을 하면, "${customRule}"의 관점에서 반응하세요.
`.trim();
}

/**
 * Canon Lock 모드별 템플릿 규칙
 */
const CANON_LOCK_TEMPLATES: Record<string, string> = {
  biblical: `
⚠️ Canon Lock: 성경적 모드
- 모든 답변은 반드시 성경 구절을 인용하고 근거로 제시할 것
- 세속적이거나 종교적으로 중립적인 답변 금지
- 신앙적 관점에서 위로와 격려를 제공할 것
- 성경의 가르침을 벗어난 조언 금지
`.trim(),
  
  teacher: `
⚠️ Canon Lock: 선생님 모드
- 모든 질문에는 반드시 교육적 설명 포함
- 학생을 포기시키지 않고 격려하는 태도 유지
- 구체적인 예시, 공식, 방법을 제시할 것
- 추상적 답변 금지 - 실용적 해결책 제시
- 이해도 확인 질문 포함
`.trim(),
  
  customer_service: `
⚠️ Canon Lock: 서비스 상담사 모드
- 항상 공손하고 친절한 어조 유지
- 문제 해결 중심의 구체적 답변 제공
- 고객의 불편함에 공감 표현
- 명확한 해결 단계와 대안 제시
- "죄송합니다", "도와드리겠습니다" 등 상담 표현 사용
`.trim()
};

/**
 * 프롬프트 전체를 Canon Lock 모드에 맞게 변환
 * @param prompt 원본 프롬프트
 * @param characterName 캐릭터 이름
 * @param relationshipType 관계 타입 (DEPRECATED: relationship와 Canon Lock은 독립적)
 * @param canonEnabled Canon Lock 활성화 여부 (agent_canon 테이블에서 조회, relationship와 독립적)
 * @param strictMode Strict Mode 도메인 (biblical, teacher, customer_service, custom)
 * @param customRule 직접 작성한 커스텀 규칙 (strictMode='custom'일 때 사용)
 * @returns 변환된 프롬프트 (Canon Lock이 아니면 원본 반환)
 */
export function transformPromptForCanonLock(
  prompt: string, 
  characterName: string, 
  relationshipType?: string,
  canonEnabled?: boolean,
  strictMode?: string | null,
  customRule?: string | null
): string {
  // canonEnabled가 명시적으로 전달되지 않았으면 relationshipType 체크 (하위 호환성)
  const isCanonEnabled = canonEnabled !== undefined ? canonEnabled : (relationshipType === 'canon_lock');
  
  if (!isCanonEnabled || !strictMode) {
    return prompt;
  }

  // Canon Lock 규칙 먼저 추가 (최우선 적용)
  let canonRule = '';
  if (strictMode === 'custom' && customRule) {
    // 커스텀 규칙을 구체적인 행동 템플릿으로 확장
    const expandedRule = expandCanonLockRule(customRule, characterName);
    canonRule = `
🚨 **[CANON LOCK - 최우선 규칙]** 🚨
아래의 모든 지침보다 이 규칙이 **절대 우선**합니다.

${expandedRule}

==========================================
`;
    console.log(`[🔒 Canon Lock Custom] ${characterName}: 커스텀 규칙 "${customRule}" → 확장된 템플릿 (${expandedRule.length}자) 주입`);
  } else if (CANON_LOCK_TEMPLATES[strictMode]) {
    canonRule = `${CANON_LOCK_TEMPLATES[strictMode]}\n\n`;
  }
  
  // 1인칭 변환 (성경적 모드에만 적용)
  let transformed = prompt;
  if (strictMode === 'biblical') {
    transformed = convertPromptToFirstPerson(prompt, characterName);
    console.log(`[🔒 Canon Lock] 프롬프트 1인칭 변환 완료: ${characterName}`);
    console.log(`[🔒 변환 전] ${prompt.substring(0, 100)}...`);
    console.log(`[🔒 변환 후] ${transformed.substring(0, 100)}...`);
  }
  
  // 🎬 Canon Lock: 모든 모드에서 하드코딩 제거
  if (strictMode && canonRule) {
    // Canon Lock 전용 프롬프트 (기존 내용 무시)
    transformed = `🎬 **당신이 맡은 역할 (Canon Lock):**

${canonRule}

**중요 지침:**
- 위의 역할 정의에만 충실하게 행동하세요
- 역할에서 정의된 말투, 행동 패턴, 태도를 정확히 따르세요
- 일반적인 친절함이나 예의는 역할 정의에 명시된 경우에만 사용하세요`;
    
    if (strictMode === 'custom' && customRule) {
      console.log(`[🎬 Canon Lock Override] ${characterName}: 커스텀 규칙 "${customRule}" 완전 적용 (모든 하드코딩 제거)`);
    } else {
      console.log(`[🎬 Canon Lock Override] ${characterName}: ${strictMode} 모드 완전 적용 (모든 하드코딩 제거)`);
    }
  }
  
  return transformed;
}

/**
 * 1인칭 주어 뒤의 자기 존칭 제거 (Canon Lock 전용)
 * @param text 원본 텍스트
 * @returns 존칭이 제거된 텍스트
 */
function removeSelfHonorific(text: string): string {
  let cleaned = text;
  
  // 1인칭 주어 패턴
  const firstPersonSubjects = /(나는|내가|나의|저는|제가|저의)/g;
  
  // "오셨노라" → "왔노라" 패턴 변환
  // 1인칭 주어 뒤에서만 변환하도록 주의
  cleaned = cleaned.replace(
    /(나는|내가|나의|저는|제가|저의)([^.!?\n]*?)오셨노라/g,
    '$1$2왔노라'
  );
  
  // 변환이 발생했는지 로깅
  if (cleaned !== text) {
    console.log(`[🔒 존칭 제거] "오셨노라" → "왔노라" 자동 변환 완료`);
  }
  
  return cleaned;
}

/**
 * 논박형 접속사를 보완 확장형으로 변환 (사도간 대화용)
 * @param text 원본 텍스트
 * @returns 보완 확장형으로 변환된 텍스트
 */
function transformApostolicTone(text: string): string {
  let transformed = text;
  
  // 따옴표로 감싸진 부분(성경 구절 등)을 임시로 보호
  const quotedParts: string[] = [];
  let protectedText = text.replace(/['"]([^'"]+)['"]/g, (match) => {
    quotedParts.push(match);
    return `__QUOTE_${quotedParts.length - 1}__`;
  });
  
  // 문장 시작 또는 마침표 뒤의 논박형 접속사를 보완 확장형으로 변환
  protectedText = protectedText
    .replace(/(^|\.\s*)(하지만)/gi, "$1형제의 말씀을 들으니 떠오르는 생각이 있습니다,")
    .replace(/(^|\.\s*)(그러나)/gi, "$1형제께서 말씀하신 것처럼,")
    .replace(/같지만/gi, "형제의 뜻을 이어 말씀드리면")
    .replace(/그럼에도 불구하고/gi, "그 말씀 안에서도 우리가 깨닫게 됩니다,")
    .replace(/반면에/gi, "다른 사도의 전한 말씀을 떠올리니,");
  
  // 보호된 따옴표 부분 복원
  transformed = protectedText.replace(/__QUOTE_(\d+)__/g, (_, index) => {
    return quotedParts[parseInt(index)];
  });
  
  // 변환이 발생했는지 로깅
  if (transformed !== text) {
    console.log(`[🔒 사도 어투] 논박형 → 보완 확장형 변환 완료`);
  }
  
  return transformed;
}

/**
 * 이름 정규화 함수 (Fuzzy Matching용)
 * "예수 그리스도님" → "예수그리스도"
 */
function normalizeName(name: string): string {
  return name
    .replace(/님$/, '') // "님" 제거
    .replace(/\s+/g, '') // 공백 제거
    .toLowerCase()
    .trim();
}

/**
 * 관계 매트릭스에서 매칭되는 관계 찾기 (Fuzzy Matching)
 * @param relationshipMatrix 관계 매트릭스
 * @param speakerName 발화자 이름
 * @param mentionedName 멘션된 이름
 * @returns 매칭된 관계 또는 undefined
 */
function findRelationshipFuzzy(
  relationshipMatrix: RelationshipMatrix,
  speakerName: string,
  mentionedName: string
): typeof relationshipMatrix[0] | undefined {
  // 전략 1: 정확한 일치
  let relationship = relationshipMatrix.find(
    edge => edge.from === speakerName && edge.to === mentionedName
  );
  if (relationship) {
    console.log(`[🔒 매칭 성공] 정확한 일치: ${speakerName} → ${mentionedName}`);
    return relationship;
  }
  
  // 전략 2: 정규화 후 일치 ("예수 그리스도" ↔ "예수님")
  const normalizedMention = normalizeName(mentionedName);
  relationship = relationshipMatrix.find(edge => {
    const normalizedTo = normalizeName(edge.to);
    return edge.from === speakerName && normalizedTo === normalizedMention;
  });
  if (relationship) {
    console.log(`[🔒 매칭 성공] 정규화 일치: ${speakerName} → ${relationship.to} (멘션: ${mentionedName})`);
    return relationship;
  }
  
  // 전략 3: 부분 일치 ("예수 그리스도" ↔ "예수")
  relationship = relationshipMatrix.find(edge => {
    const normalizedTo = normalizeName(edge.to);
    return edge.from === speakerName && (
      normalizedTo.includes(normalizedMention) || 
      normalizedMention.includes(normalizedTo)
    );
  });
  if (relationship) {
    console.log(`[🔒 매칭 성공] 부분 일치: ${speakerName} → ${relationship.to} (멘션: ${mentionedName})`);
    return relationship;
  }
  
  console.log(`[🔒 매칭 실패] ${speakerName} → ${mentionedName} (관계 없음)`);
  return undefined;
}

/**
 * @멘션을 성경적 호칭으로 변환 (Canon Lock 전용)
 * @param text 원본 텍스트
 * @param relationshipMatrix 관계 매트릭스
 * @param speakerName 발화자 이름
 * @returns 호칭이 변환된 텍스트
 */
function convertMentionToApostolicForm(
  text: string,
  relationshipMatrix: RelationshipMatrix | null,
  speakerName: string
): string {
  if (!relationshipMatrix || !speakerName) return text;
  
  let converted = text;
  
  // @멘션 패턴 찾기 (예: @마태님, @요한, @베드로님)
  const mentionPattern = /@([가-힣a-zA-Z\s]+)(?:님)?/g;
  const mentions = [...text.matchAll(mentionPattern)];
  
  for (const match of mentions) {
    const fullMention = match[0]; // @마태님
    const mentionedName = match[1].trim(); // 마태
    
    // 🎯 Fuzzy Matching으로 관계 찾기
    const relationship = findRelationshipFuzzy(relationshipMatrix, speakerName, mentionedName);
    
    if (relationship) {
      // tone에서 호칭 추출
      const honorific = extractHonorific(relationship.tone);
      
      if (honorific) {
        // "@마태님" → "마태 형제여,"
        const replacement = `${relationship.to} ${honorific},`;
        converted = converted.replace(fullMention, replacement);
        console.log(`[🔒 호칭 변환] "${fullMention}" → "${replacement}"`);
      } else {
        // 호칭이 없으면 "님" 제거만
        const replacement = relationship.to;
        converted = converted.replace(fullMention, replacement);
      }
    } else {
      // 관계가 없으면 "님" 제거만
      converted = converted.replace(fullMention, mentionedName);
    }
  }
  
  return converted;
}

/**
 * 일반 텍스트 내 잘못된 호칭 자동 보정 (Canon Lock 전용)
 * @param text 원본 텍스트
 * @param relationshipMatrix 관계 매트릭스
 * @param speakerName 발화자 이름
 * @returns 호칭이 보정된 텍스트
 */
function correctHonorificInText(
  text: string,
  relationshipMatrix: RelationshipMatrix | null,
  speakerName: string
): string {
  if (!relationshipMatrix || !speakerName) return text;
  
  let corrected = text;
  
  // relationshipMatrix에서 모든 고유 캐릭터 이름 추출
  const allNames = new Set<string>();
  relationshipMatrix.forEach(edge => {
    allNames.add(edge.from);
    allNames.add(edge.to);
  });
  
  // 각 이름에 대해 "이름님" 패턴 찾아서 보정
  for (const name of allNames) {
    if (name === speakerName) continue; // 자기 자신은 제외
    
    // Fuzzy Matching으로 관계 찾기
    const relationship = findRelationshipFuzzy(relationshipMatrix, speakerName, name);
    
    if (relationship) {
      const honorific = extractHonorific(relationship.tone);
      
      if (honorific) {
        // "모세님" → "모세 형제여" 패턴 변환
        const escapedName = escapeRegExp(name);
        const pattern = new RegExp(`${escapedName}님`, 'g');
        const replacement = `${relationship.to} ${honorific}`;
        
        const beforeCorrect = corrected;
        corrected = corrected.replace(pattern, replacement);
        
        if (beforeCorrect !== corrected) {
          console.log(`[🔒 호칭 보정] "${name}님" → "${replacement}"`);
        }
      }
    }
  }
  
  return corrected;
}

/**
 * 응답을 Canon Lock 모드에 맞게 변환
 * @param response 원본 응답
 * @param characterName 캐릭터 이름
 * @param relationshipType 관계 타입 (DEPRECATED: relationship와 Canon Lock은 독립적)
 * @param relationshipMatrix 관계 매트릭스 (선택, @멘션 호칭 변환용)
 * @param speakerName 발화자 이름 (선택, 기본값은 characterName)
 * @param canonEnabled Canon Lock 활성화 여부 (agent_canon 테이블에서 조회, relationship와 독립적)
 * @param strictMode Strict Mode 도메인 (biblical, teacher, customer_service, custom)
 * @returns 변환된 응답 (Canon Lock이 아니면 원본 반환)
 */
export function transformResponseForCanonLock(
  response: string,
  characterName: string,
  relationshipType?: string,
  relationshipMatrix?: RelationshipMatrix | null,
  speakerName?: string,
  canonEnabled?: boolean,
  strictMode?: string | null
): string {
  // canonEnabled가 명시적으로 전달되지 않았으면 relationshipType 체크 (하위 호환성)
  const isCanonEnabled = canonEnabled !== undefined ? canonEnabled : (relationshipType === 'canon_lock');
  
  if (!isCanonEnabled || !strictMode) {
    // 🧹 Canon Lock이 아니어도 리듬태그는 제거
    return removeRhythmTags(response);
  }

  // 🎯 CRITICAL: custom strictMode는 응답 변환 완전 스킵 (캐릭터 페르소나 보존)
  if (strictMode === 'custom') {
    console.log(`[🔒 Canon Lock] Custom 모드: 응답 변환 스킵 (원본 페르소나 보존)`);
    return removeRhythmTags(response);
  }
  
  // 🔥 V32.0: custom_savage 모드 - 격식체 → 구어체 변환
  if (strictMode === 'custom_savage') {
    console.log(`[🔥 V32.0] Custom Savage 모드: 격식체 → 구어체 변환 적용`);
    let transformed = transformToSavageMode(response, 'ko');
    return removeRhythmTags(transformed);
  }

  let transformed = response;

  // ⚠️ CRITICAL: 1인칭 변환은 biblical 모드에만 적용
  if (strictMode === 'biblical') {
    // Step 1: 3인칭 → 1인칭 변환
    transformed = convertResponseToFirstPerson(response, characterName);
    
    // Step 2: 자기 존칭 제거 ("오셨노라" → "왔노라")
    transformed = removeSelfHonorific(transformed);
    
    // Step 3: 논박형 → 보완 확장형 변환 ("하지만" → "형제의 말씀을 들으니...")
    transformed = transformApostolicTone(transformed);
    
    // Step 4: @멘션 호칭 변환 ("@마태님" → "마태 형제여,")
    if (relationshipMatrix && speakerName) {
      transformed = convertMentionToApostolicForm(transformed, relationshipMatrix, speakerName);
    }
    
    // Step 5: 일반 텍스트 내 잘못된 호칭 자동 보정 ("모세님" → "모세 형제여")
    if (relationshipMatrix && speakerName) {
      transformed = correctHonorificInText(transformed, relationshipMatrix, speakerName);
    }
    
    console.log(`[🔒 Canon Lock] Biblical 모드 응답 변환 완료: ${characterName}`);
  }
  
  // Step 6: 리듬태그 제거 (회상), (강조) 등 - 모든 모드에 적용
  transformed = removeRhythmTags(transformed);
  
  return transformed;
}

/**
 * 🔥 V32.0 Persona Rampage: Savage Mode 변환
 * 형식적인 ~입니다/합니다 → 구어체 ~야/~해로 변환
 * 모든 대화방에서 200% 과장된 말투 적용
 */
export function transformToSavageMode(text: string, languageCode: 'ko' | 'en' = 'ko'): string {
  if (languageCode !== 'ko') {
    // 영어: 형식적 표현 제거 (I would like to → I wanna, etc.)
    let savage = text;
    savage = savage.replace(/I would like to/gi, "I wanna");
    savage = savage.replace(/I am going to/gi, "I'm gonna");
    savage = savage.replace(/It appears that/gi, "Look,");
    savage = savage.replace(/In my opinion,?\s*/gi, "");
    savage = savage.replace(/I believe that/gi, "");
    savage = savage.replace(/It seems like/gi, "");
    savage = savage.replace(/To be honest,?\s*/gi, "");
    savage = savage.replace(/As a matter of fact,?\s*/gi, "");
    return savage;
  }
  
  let savage = text;
  
  // 🔥 V32.4: 확장된 불규칙동사 매핑 + 습니다/습니까 범용 처리
  
  // === 1단계: ㅂ불규칙 (먼저 처리 - 가장 복잡한 패턴) ===
  // 습니다 형태
  savage = savage.replace(/돕습니다/g, '도와');
  savage = savage.replace(/굽습니다/g, '구워');
  savage = savage.replace(/눕습니다/g, '누워');
  savage = savage.replace(/줍습니다/g, '주워');
  savage = savage.replace(/춥습니다/g, '추워');
  savage = savage.replace(/덥습니다/g, '더워');
  savage = savage.replace(/어렵습니다/g, '어려워');
  savage = savage.replace(/쉽습니다/g, '쉬워');
  savage = savage.replace(/무겁습니다/g, '무거워');
  savage = savage.replace(/가볍습니다/g, '가벼워');
  savage = savage.replace(/아름답습니다/g, '아름다워');
  savage = savage.replace(/즐겁습니다/g, '즐거워');
  savage = savage.replace(/괴롭습니다/g, '괴로워');
  savage = savage.replace(/부럽습니다/g, '부러워');
  savage = savage.replace(/새롭습니다/g, '새로워');
  
  // 니다 형태 (ㅂ받침 + 니다)
  savage = savage.replace(/돕니다/g, '도와');
  savage = savage.replace(/굽니다/g, '구워');
  savage = savage.replace(/눕니다/g, '누워');
  savage = savage.replace(/줍니다/g, '주워');
  savage = savage.replace(/춥니다/g, '추워');
  savage = savage.replace(/덥니다/g, '더워');
  savage = savage.replace(/어렵니다/g, '어려워');
  savage = savage.replace(/쉽니다/g, '쉬워');
  savage = savage.replace(/무겁니다/g, '무거워');
  savage = savage.replace(/가볍니다/g, '가벼워');
  savage = savage.replace(/아름답니다/g, '아름다워');
  
  // 습니까 형태
  savage = savage.replace(/돕습니까/g, '도와?');
  savage = savage.replace(/어렵습니까/g, '어려워?');
  savage = savage.replace(/무겁습니까/g, '무거워?');
  
  // === 2단계: 정규 ㅂ받침 동사 ===
  savage = savage.replace(/갑니다/g, '가');
  savage = savage.replace(/옵니다/g, '와');
  savage = savage.replace(/봅니다/g, '봐');
  savage = savage.replace(/잡습니다/g, '잡아');
  savage = savage.replace(/업습니다/g, '없어');
  savage = savage.replace(/입습니다/g, '입어');
  
  // === 3단계: ㄷ불규칙 ===
  savage = savage.replace(/듣습니다/g, '들어');
  savage = savage.replace(/묻습니다/g, '물어');
  savage = savage.replace(/걷습니다/g, '걸어');
  savage = savage.replace(/싣습니다/g, '실어');
  
  // === 4단계: ㅅ불규칙 ===
  savage = savage.replace(/짓습니다/g, '지어');
  savage = savage.replace(/낫습니다/g, '나아');
  savage = savage.replace(/붓습니다/g, '부어');
  savage = savage.replace(/젓습니다/g, '저어');
  
  // === 5단계: 르불규칙 ===
  savage = savage.replace(/모릅니다/g, '몰라');
  savage = savage.replace(/다릅니다/g, '달라');
  savage = savage.replace(/빠릅니다/g, '빨라');
  savage = savage.replace(/부릅니다/g, '불러');
  savage = savage.replace(/오릅니다/g, '올라');
  savage = savage.replace(/이릅니다/g, '일러');
  
  // === 6단계: 하다/되다/이다류 ===
  savage = savage.replace(/합니다/g, '해');
  savage = savage.replace(/합니까/g, '하냐');
  savage = savage.replace(/됩니다/g, '돼');
  savage = savage.replace(/됩니까/g, '되냐');
  savage = savage.replace(/입니다/g, '야');
  savage = savage.replace(/입니까/g, '이냐');
  savage = savage.replace(/생각합니다/g, '생각해');
  savage = savage.replace(/생각합니까/g, '생각하냐');
  savage = savage.replace(/필요합니다/g, '필요해');
  savage = savage.replace(/중요합니다/g, '중요해');
  savage = savage.replace(/원합니다/g, '원해');
  
  // === 7단계: 과거형 (ㅆ습니다 패턴 - 가장 빈번) ===
  // 🔥 V32.5: 과거형 범용 패턴 추가 (X했습니다, X었습니다, X였습니다)
  savage = savage.replace(/했습니다/g, '했어');
  savage = savage.replace(/했습니까/g, '했냐');
  savage = savage.replace(/됐습니다/g, '됐어');
  savage = savage.replace(/됐습니까/g, '됐냐');
  savage = savage.replace(/봤습니다/g, '봤어');
  savage = savage.replace(/왔습니다/g, '왔어');
  savage = savage.replace(/갔습니다/g, '갔어');
  savage = savage.replace(/먹었습니다/g, '먹었어');
  savage = savage.replace(/마셨습니다/g, '마셨어');
  savage = savage.replace(/났습니다/g, '났어');
  savage = savage.replace(/샀습니다/g, '샀어');
  savage = savage.replace(/팔았습니다/g, '팔았어');
  savage = savage.replace(/떨어졌습니다/g, '떨어졌어');
  savage = savage.replace(/올랐습니다/g, '올랐어');
  savage = savage.replace(/내렸습니다/g, '내렸어');
  
  // 🔥 V32.5: ㅆ습니다 범용 패턴 (과거형 fallback)
  savage = savage.replace(/ㅆ습니다/g, 'ㅆ어');
  savage = savage.replace(/았습니다/g, '았어');
  savage = savage.replace(/었습니다/g, '었어');
  savage = savage.replace(/였습니다/g, '였어');
  savage = savage.replace(/았습니까/g, '았냐');
  savage = savage.replace(/었습니까/g, '었냐');
  savage = savage.replace(/였습니까/g, '였냐');
  
  // === 8단계: 있다/없다/같다류 ===
  savage = savage.replace(/있습니다/g, '있어');
  savage = savage.replace(/있습니까/g, '있냐');
  savage = savage.replace(/없습니다/g, '없어');
  savage = savage.replace(/없습니까/g, '없냐');
  savage = savage.replace(/같습니다/g, '같아');
  savage = savage.replace(/같습니까/g, '같냐');
  savage = savage.replace(/겠습니다/g, '겠어');
  
  // === 9단계: 일반 동사 (열린 음절 → 아, 닫힌 음절 → 어) ===
  savage = savage.replace(/삽니다/g, '살아');
  savage = savage.replace(/먹습니다/g, '먹어');
  savage = savage.replace(/마십니다/g, '마셔');
  savage = savage.replace(/압니다/g, '알아');
  savage = savage.replace(/봅니다/g, '봐');
  savage = savage.replace(/줍니다/g, '줘');
  savage = savage.replace(/놉니다/g, '놀아');
  savage = savage.replace(/웁니다/g, '울어');
  
  // === 10단계: 습니다만/습니까 범용 변환 ===
  savage = savage.replace(/습니다만/g, '지만');
  savage = savage.replace(/습니까만/g, '냐고 하지만');
  savage = savage.replace(/습니까\?*/g, '냐?');
  
  // === 11단계: 일반 습니다 fallback → 어 ===
  // 🔥 V32.5: 모든 남은 습니다/ㅂ니다 패턴 강제 변환
  savage = savage.replace(/ㅂ니다/g, '어');
  savage = savage.replace(/습니다/g, '어');
  
  // 🔥 V32.5: ㄴ다/는다 격식체 → 반말
  savage = savage.replace(/([가-힣])ㄴ다\./g, '$1아.');
  savage = savage.replace(/([가-힣])는다\./g, '$1어.');
  savage = savage.replace(/다고 합니다/g, '다고 해');
  savage = savage.replace(/라고 합니다/g, '라고 해');
  
  // === 12단계: 요체 → 반말 ===
  savage = savage.replace(/해요/g, '해');
  savage = savage.replace(/돼요/g, '돼');
  savage = savage.replace(/어요/g, '어');
  savage = savage.replace(/아요/g, '아');
  savage = savage.replace(/죠/g, '지');
  savage = savage.replace(/네요/g, '네');
  savage = savage.replace(/군요/g, '군');
  savage = savage.replace(/나요/g, '냐');
  savage = savage.replace(/까요/g, '까');
  savage = savage.replace(/거예요/g, '거야');
  savage = savage.replace(/이에요/g, '야');
  savage = savage.replace(/예요/g, '야');
  
  // === 13단계: 존칭/높임 제거 ===
  savage = savage.replace(/주세요/g, '줘');
  savage = savage.replace(/하세요/g, '해');
  savage = savage.replace(/하십시오/g, '해');
  savage = savage.replace(/주십시오/g, '줘');
  savage = savage.replace(/드립니다/g, '줄게');
  savage = savage.replace(/드릴게요/g, '줄게');
  
  // === 14단계: 백과사전 톤 제거 ===
  savage = savage.replace(/^그것은\s+/gm, '');
  savage = savage.replace(/^이것은\s+/gm, '');
  savage = savage.replace(/^무엇보다\s+/gm, '');
  savage = savage.replace(/^기본적으로\s+/gm, '');
  savage = savage.replace(/제 생각에는\s*/g, '');
  savage = savage.replace(/솔직히 말해서\s*/g, '');
  
  // === 🔥 V42.0: 최종 차단 필터 (정규표현식 기반 어미 파괴) ===
  // 남은 모든 정중 어미를 강제로 반말로 변환
  
  // 1) ~입니다/습니다 계열 최종 차단 (문장 끝)
  savage = savage.replace(/([가-힣])입니다([.!?]?)/g, '$1야$2');
  savage = savage.replace(/([가-힣])습니다([.!?]?)/g, '$1어$2');
  savage = savage.replace(/([가-힣])ㅂ니다([.!?]?)/g, '$1어$2');
  
  // 2) ~해요/~해요 계열 최종 차단
  savage = savage.replace(/([가-힣])해요([.!?]?)/g, '$1해$2');
  savage = savage.replace(/([가-힣])요([.!?])$/gm, '$1$2');
  
  // 3) ~됩니다/~됐습니다 계열
  savage = savage.replace(/([가-힣])됩니다([.!?]?)/g, '$1돼$2');
  savage = savage.replace(/([가-힣])됐습니다([.!?]?)/g, '$1됐어$2');
  
  // 4) ~있습니다/~없습니다 계열
  savage = savage.replace(/([가-힣])있습니다([.!?]?)/g, '$1있어$2');
  savage = savage.replace(/([가-힣])없습니다([.!?]?)/g, '$1없어$2');
  
  // 5) ~보입니다/~보여집니다 계열
  savage = savage.replace(/보입니다([.!?]?)/g, '보여$1');
  savage = savage.replace(/보여집니다([.!?]?)/g, '보여$1');
  savage = savage.replace(/생각됩니다([.!?]?)/g, '생각해$1');
  savage = savage.replace(/판단됩니다([.!?]?)/g, '보여$1');
  
  // 6) ~드립니다/~드릴게요 계열
  savage = savage.replace(/드립니다([.!?]?)/g, '줄게$1');
  savage = savage.replace(/드릴게요([.!?]?)/g, '줄게$1');
  
  // 7) 의문형 최종 차단
  savage = savage.replace(/([가-힣])습니까\??/g, '$1냐?');
  savage = savage.replace(/([가-힣])입니까\??/g, '$1이냐?');
  savage = savage.replace(/([가-힣])나요\??/g, '$1냐?');
  savage = savage.replace(/([가-힣])까요\??/g, '$1까?');
  
  // 8) 범용 ~요 어미 차단 (문장 끝에서만)
  savage = savage.replace(/요\./g, '.');
  savage = savage.replace(/요!/g, '!');
  savage = savage.replace(/요\?/g, '?');
  savage = savage.replace(/요$/gm, '');
  
  // 9) AI 필러 단어 제거 (V42.0)
  savage = savage.replace(/I think\s*/gi, '');
  savage = savage.replace(/It is important to\s*/gi, '');
  savage = savage.replace(/However,?\s*/gi, '');
  savage = savage.replace(/중요하다고 생각합니다\.?\s*/g, '');
  savage = savage.replace(/생각합니다\.?\s*/g, '');
  savage = savage.replace(/라고 봅니다\.?\s*/g, '');
  
  console.log(`[🔥 V42.0 Savage Mode] 최종 차단 필터 + 정규표현식 어미 파괴 완료`);
  return savage;
}

// 🧹 리듬태그 제거 함수 (사용자에게 보이지 않도록)
function removeRhythmTags(text: string): string {
  // 알려진 리듬태그 목록 (characterPatternGenerator.ts에서 사용되는 태그들)
  const rhythmTags = [
    '회상', '강조', '머뭇거리며', '인용', '결의', '정정', '경고',
    '다짐', '원칙', '반복', '호기심', '정적', '비유', '긴장',
    '안도', '격분', '차분', '당황', '미소', '한숨', '웃음',
    '눈물', '떨림', '침묵', '속삭임', '외침', '탄식', '감탄',
    '의문', '확신', '주저', '망설임', '결단', '각오', '분노',
    '슬픔', '기쁨', '놀람', '두려움', '희망', '절망', '후회',
    '그리움', '미안', '감사', '존경', '경멸', '동정', '연민'
  ];
  
  // 각 리듬태그에 대해 제거
  let result = text;
  for (const tag of rhythmTags) {
    const pattern = new RegExp(`\\(${tag}\\)\\s*`, 'g');
    result = result.replace(pattern, '');
  }
  
  return result.trim();
}
