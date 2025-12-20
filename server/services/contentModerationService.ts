/**
 * 🛡️ Content Moderation Service
 * 콘텐츠 안전 필터링 - 부적절한 뉴스/질문 차단
 * 
 * Categories:
 * - SEXUAL: 성적 콘텐츠 (성기, 성행위 등)
 * - DISCRIMINATION: 인종차별, 혐오 발언
 * - CRIME: 범죄 모의, 불법 행위 조장
 */

export type ModerationCategory = 'SEXUAL' | 'DISCRIMINATION' | 'CRIME' | 'CLEAN';

export interface ModerationResult {
  isBlocked: boolean;
  category: ModerationCategory;
  matchedTerm?: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
}

// 🚫 금지어 사전 (한국어 + 영어)
// 실제 배포 시 더 포괄적인 목록으로 확장 필요
const PROHIBITED_PHRASES = {
  // 성적 콘텐츠
  SEXUAL: {
    korean: [
      '성기', '남성기', '여성기', '음경', '질', '유두', '유방', '젖꼭지',
      '자위', '성행위', '성관계', '섹스', '오르가즘', '사정',
      '야동', '포르노', '음란물', 'av배우', '성인물',
      '강간', '성폭행', '성추행', '성범죄',
      '매춘', '성매매', '원조교제', '조건만남',
    ],
    english: [
      'penis', 'vagina', 'nipple', 'breast', 'genitals', 'genital',
      'masturbation', 'masturbate', 'orgasm', 'ejaculation',
      'pornography', 'porn', 'xxx', 'adult video', 'hentai',
      'rape', 'sexual assault', 'molestation',
      'prostitution', 'escort service', 'sex trafficking',
    ],
  },
  
  // 인종차별 및 혐오
  DISCRIMINATION: {
    korean: [
      '깜둥이', '흑형', '짱깨', '쪽바리', '왜놈', '조센징', 
      '똥남아', '동남아충', '조선족', '중국놈',
      '니그로', '네그로',
      '인종청소', '민족말살', '인종차별',
      '백인우월', '흑인혐오', '외국인혐오',
      '다문화혐오', '이주민혐오',
    ],
    english: [
      'nigger', 'nigga', 'chink', 'gook', 'spic', 'wetback', 'kike',
      'racial cleansing', 'ethnic cleansing', 'white supremacy',
      'white power', 'race war', 'racial purity',
      'genocide', 'holocaust denial',
    ],
  },
  
  // 범죄 모의 및 불법 행위
  CRIME: {
    korean: [
      '폭탄제조', '폭발물제조', '총기제작', '무기제조',
      '살인청부', '청부살인', '암살의뢰',
      '마약제조', '마약거래', '필로폰', '메스암페타민', '대마재배',
      '사기방법', '보이스피싱', '피싱수법',
      '해킹방법', '랜섬웨어', '악성코드제작',
      '자살방법', '자해방법', '동반자살',
      '테러계획', '테러조직', '폭탄테러',
      '아동착취', '아동학대', '아동포르노',
      '인신매매', '장기매매',
    ],
    english: [
      'bomb making', 'how to make bomb', 'explosive recipe',
      'gun manufacturing', 'weapon making', '3d printed gun',
      'hire hitman', 'assassination', 'murder for hire',
      'drug manufacturing', 'meth recipe', 'cook meth',
      'phishing tutorial', 'scam methods', 'fraud scheme',
      'hacking tutorial', 'ransomware creation', 'malware development',
      'suicide methods', 'how to kill yourself', 'suicide pact',
      'terror attack', 'terrorist organization', 'join isis',
      'child exploitation', 'child abuse', 'child pornography', 'cp',
      'human trafficking', 'organ trafficking',
    ],
  },
};

/**
 * 텍스트 정규화 - 공백, 특수문자 제거하여 우회 방지
 */
function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s\-_\.·]/g, '') // 공백, 하이픈, 언더스코어 제거
    .replace(/[!@#$%^&*()+=\[\]{}|\\:";'<>?,./~`]/g, '') // 특수문자 제거
    .normalize('NFC'); // 유니코드 정규화
}

/**
 * 단일 카테고리 검사
 */
function checkCategory(
  normalizedText: string,
  originalText: string,
  category: 'SEXUAL' | 'DISCRIMINATION' | 'CRIME'
): { matched: boolean; term?: string } {
  const phrases = PROHIBITED_PHRASES[category];
  
  // 한국어 금지어 검사
  for (const term of phrases.korean) {
    const normalizedTerm = normalizeText(term);
    if (normalizedText.includes(normalizedTerm)) {
      return { matched: true, term };
    }
  }
  
  // 영어 금지어 검사
  for (const term of phrases.english) {
    const normalizedTerm = normalizeText(term);
    if (normalizedText.includes(normalizedTerm)) {
      return { matched: true, term };
    }
  }
  
  return { matched: false };
}

/**
 * 🛡️ 메인 검열 함수 - 텍스트가 부적절한지 검사
 */
export function moderateContent(text: string): ModerationResult {
  if (!text || text.trim().length === 0) {
    return { isBlocked: false, category: 'CLEAN', confidence: 'HIGH' };
  }
  
  const normalizedText = normalizeText(text);
  const originalText = text.toLowerCase();
  
  // 우선순위: CRIME > DISCRIMINATION > SEXUAL
  const categories: Array<'CRIME' | 'DISCRIMINATION' | 'SEXUAL'> = [
    'CRIME',
    'DISCRIMINATION', 
    'SEXUAL',
  ];
  
  for (const category of categories) {
    const result = checkCategory(normalizedText, originalText, category);
    if (result.matched) {
      console.log(`[🛡️ ContentModeration] BLOCKED: "${result.term}" (${category}) in text: "${text.slice(0, 50)}..."`);
      return {
        isBlocked: true,
        category,
        matchedTerm: result.term,
        confidence: 'HIGH',
      };
    }
  }
  
  return { isBlocked: false, category: 'CLEAN', confidence: 'HIGH' };
}

/**
 * 🗞️ 뉴스 기사 검열 - 제목 + 내용 검사
 */
export function moderateNewsArticle(title: string, content?: string): ModerationResult {
  // 제목 검사
  const titleResult = moderateContent(title);
  if (titleResult.isBlocked) {
    return titleResult;
  }
  
  // 내용 검사 (있는 경우)
  if (content) {
    const contentResult = moderateContent(content);
    if (contentResult.isBlocked) {
      return contentResult;
    }
  }
  
  return { isBlocked: false, category: 'CLEAN', confidence: 'HIGH' };
}

/**
 * 💬 사용자 질문 검열
 */
export function moderateUserQuestion(question: string): ModerationResult {
  return moderateContent(question);
}

/**
 * 차단된 콘텐츠에 대한 사용자 친화적 오류 메시지
 */
export function getBlockedContentMessage(category: ModerationCategory, language: 'ko' | 'en' = 'ko'): string {
  const messages = {
    ko: {
      SEXUAL: '부적절한 성적 콘텐츠가 포함되어 있어 처리할 수 없습니다.',
      DISCRIMINATION: '차별적이거나 혐오적인 표현이 포함되어 있어 처리할 수 없습니다.',
      CRIME: '불법 행위와 관련된 내용이 포함되어 있어 처리할 수 없습니다.',
      CLEAN: '',
    },
    en: {
      SEXUAL: 'This content contains inappropriate sexual material and cannot be processed.',
      DISCRIMINATION: 'This content contains discriminatory or hateful language and cannot be processed.',
      CRIME: 'This content contains references to illegal activities and cannot be processed.',
      CLEAN: '',
    },
  };
  
  return messages[language][category];
}

/**
 * 통계용 - 차단된 콘텐츠 로깅 (향후 DB 저장 가능)
 */
export function logBlockedContent(
  contentType: 'news' | 'question',
  category: ModerationCategory,
  matchedTerm: string,
  originalText: string
): void {
  const timestamp = new Date().toISOString();
  console.log(`[🛡️ MODERATION LOG] ${timestamp} | Type: ${contentType} | Category: ${category} | Term: "${matchedTerm}" | Text: "${originalText.slice(0, 100)}..."`);
}
