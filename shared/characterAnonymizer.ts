// ============================================================
// 🎭 V537.0: Character Anonymization Utilities
// ============================================================
// 인물 정보에서 메타데이터 추출 및 익명화 템플릿 생성

import type { CharacterMetadata, GenderType, AgeGroupType, OccupationType, CharacterRelationshipType } from './schema';

// 성별 감지 키워드 맵
const GENDER_KEYWORDS: Record<string, GenderType> = {
  '남성': 'male', '남자': 'male', '남': 'male', 'male': 'male', 'man': 'male', 'boy': 'male',
  '여성': 'female', '여자': 'female', '여': 'female', 'female': 'female', 'woman': 'female', 'girl': 'female',
  '논바이너리': 'other', '젠더퀴어': 'other', 'nonbinary': 'other', 'genderqueer': 'other',
};

// 연령대 감지 패턴
const AGE_PATTERNS: Array<{ pattern: RegExp; ageGroup: AgeGroupType }> = [
  { pattern: /아이|어린이|초등|child/i, ageGroup: 'child' },
  { pattern: /10대|청소년|고등|중학|teen/i, ageGroup: 'teen' },
  { pattern: /20대|이십대|twenties/i, ageGroup: '20s' },
  { pattern: /30대|삼십대|thirties/i, ageGroup: '30s' },
  { pattern: /40대|사십대|forties/i, ageGroup: '40s' },
  { pattern: /50대|오십대|fifties/i, ageGroup: '50s' },
  { pattern: /60대|육십대|sixties/i, ageGroup: '60s' },
  { pattern: /70대|80대|90대|노인|elderly|senior/i, ageGroup: 'elderly' },
];

// 직업 감지 키워드 맵
const OCCUPATION_KEYWORDS: Record<string, OccupationType> = {
  // CEO/경영진
  'ceo': 'ceo', '대표': 'ceo', '회장': 'ceo', '사장': 'ceo', '총수': 'ceo', '재벌': 'ceo',
  // 직장인
  '직장인': 'employee', '회사원': 'employee', '직원': 'employee', 'employee': 'employee', 'worker': 'employee',
  '비서': 'employee', '부장': 'employee', '과장': 'employee', '대리': 'employee', '인턴': 'employee',
  // 학생
  '학생': 'student', '대학생': 'student', '고등학생': 'student', '중학생': 'student', 'student': 'student',
  // 교수/교사
  '교수': 'professor', '교사': 'professor', '선생': 'professor', 'professor': 'professor', 'teacher': 'professor',
  // 의사
  '의사': 'doctor', '외과의': 'doctor', '정신과의': 'doctor', 'doctor': 'doctor', '간호사': 'doctor',
  // 변호사
  '변호사': 'lawyer', '검사': 'lawyer', '판사': 'lawyer', 'lawyer': 'lawyer', 'attorney': 'lawyer',
  // 예술가
  '예술가': 'artist', '화가': 'artist', '작가': 'artist', '음악가': 'artist', 'artist': 'artist',
  '가수': 'artist', '배우': 'artist', '아이돌': 'artist',
  // 운동선수
  '선수': 'athlete', '운동선수': 'athlete', 'athlete': 'athlete', 'player': 'athlete',
  // 연예인
  '연예인': 'celebrity', '스타': 'celebrity', 'celebrity': 'celebrity', 'star': 'celebrity',
  // 정치인
  '정치인': 'politician', '대통령': 'politician', '장관': 'politician', 'politician': 'politician',
  // 사업가
  '사업가': 'entrepreneur', '창업자': 'entrepreneur', 'entrepreneur': 'entrepreneur', 'founder': 'entrepreneur',
  // 군인
  '군인': 'military', '장군': 'military', '병사': 'military', 'military': 'military', 'soldier': 'military',
  // 왕족
  '왕': 'royal', '황제': 'royal', '공주': 'royal', '왕자': 'royal', 'royal': 'royal', 'king': 'royal', 'queen': 'royal', 'prince': 'royal', 'princess': 'royal',
  // 귀족
  '공작': 'noble', '백작': 'noble', '귀족': 'noble', 'noble': 'noble', 'duke': 'noble', 'count': 'noble', 'lord': 'noble',
  // 하인/시종
  '하인': 'servant', '시종': 'servant', '메이드': 'servant', 'servant': 'servant', 'maid': 'servant', 'butler': 'servant',
  // 무직
  '무직': 'unemployed', 'unemployed': 'unemployed',
  // 은퇴
  '은퇴': 'retired', 'retired': 'retired',
};

// V537.3: 관계 감지 키워드 맵
const RELATIONSHIP_KEYWORDS: Record<string, CharacterRelationshipType> = {
  // 연인/배우자 관련
  '전 연인': 'ex_lover', '전연인': 'ex_lover', '전남친': 'ex_lover', '전여친': 'ex_lover', '헤어진': 'ex_lover', 
  'ex': 'ex_lover', 'ex-lover': 'ex_lover', 'ex lover': 'ex_lover', 'former lover': 'ex_lover',
  '약혼자': 'fiance', '약혼녀': 'fiance', '약혼남': 'fiance', 'fiance': 'fiance', 'fiancé': 'fiance', 'fiancee': 'fiance',
  '배우자': 'spouse', '남편': 'spouse', '아내': 'spouse', 'spouse': 'spouse', 'husband': 'spouse', 'wife': 'spouse',
  '짝사랑': 'crush', '좋아하는': 'crush', 'crush': 'crush',
  // 가족 관련
  '형제': 'sibling', '자매': 'sibling', '남매': 'sibling', '오빠': 'sibling', '언니': 'sibling', '누나': 'sibling', '동생': 'sibling',
  'sibling': 'sibling', 'brother': 'sibling', 'sister': 'sibling',
  '부모': 'parent', '아버지': 'parent', '어머니': 'parent', '아빠': 'parent', '엄마': 'parent', 
  'parent': 'parent', 'father': 'parent', 'mother': 'parent',
  '자녀': 'child_rel', '아들': 'child_rel', '딸': 'child_rel', 'child': 'child_rel', 'son': 'child_rel', 'daughter': 'child_rel',
  '의붓': 'stepfamily', '새아버지': 'stepfamily', '새어머니': 'stepfamily', 'stepfamily': 'stepfamily', 'step': 'stepfamily',
  '시댁': 'inlaw', '처가': 'inlaw', '시어머니': 'inlaw', '장모': 'inlaw', '시아버지': 'inlaw', '장인': 'inlaw', 'in-law': 'inlaw', 'inlaw': 'inlaw',
  // 직장/학교 관련
  '상사': 'boss', '사장': 'boss', '회장': 'boss', 'boss': 'boss',
  '부하': 'subordinate', '부하직원': 'subordinate', 'subordinate': 'subordinate',
  '동료': 'colleague', '동기': 'colleague', 'colleague': 'colleague', 'coworker': 'colleague',
  // 스승/제자 관련
  '스승': 'mentor', '선생': 'mentor', '멘토': 'mentor', 'mentor': 'mentor', 'teacher': 'mentor', 'master': 'mentor',
  '제자': 'student', '학생': 'student', '멘티': 'protege', 'student': 'student', 'protege': 'protege', 'protégé': 'protege',
  // 친구/적 관련
  '친구': 'friend', '절친': 'friend', '베프': 'friend', 'friend': 'friend', 'bestie': 'friend', 'bff': 'friend',
  '라이벌': 'rival', '경쟁자': 'rival', '앙숙': 'rival', 'rival': 'rival',
  '적': 'enemy', '원수': 'enemy', 'enemy': 'enemy', 'nemesis': 'enemy',
  // 기타
  '은인': 'benefactor', '도움': 'benefactor', 'benefactor': 'benefactor',
  '낯선': 'stranger', '모르는': 'stranger', 'stranger': 'stranger',
};

/**
 * 인물 입력 문자열에서 메타데이터 추출
 * @param input "이름(30대 남성 CEO)" 형식의 문자열
 * @param index 캐릭터 인덱스 (CHAR_1, CHAR_2 등 생성용)
 * @returns CharacterMetadata 객체
 */
export function extractCharacterMetadata(input: string, index: number): CharacterMetadata {
  const charKey = `CHAR_${index + 1}`;
  
  // "이름(설정)" 형식 파싱
  const match = input.match(/^([^(]+)(?:\(([^)]+)\))?$/);
  const displayName = match ? match[1].trim() : input.trim();
  const traitDescription = match ? match[2]?.trim() : undefined;
  
  // 메타데이터 추출
  const gender = detectGender(traitDescription || input);
  const ageGroup = detectAgeGroup(traitDescription || input);
  const { occupation, occupationDetail } = detectOccupation(traitDescription || input);
  const relationship = detectRelationship(traitDescription || input);
  const customTraits = extractCustomTraits(traitDescription);
  
  return {
    charKey,
    originalName: input.trim(),
    displayName,
    traitDescription,
    gender,
    ageGroup,
    occupation,
    occupationDetail,
    relationship,
    customTraits,
  };
}

/**
 * 성별 감지
 */
function detectGender(text: string): GenderType {
  const lowerText = text.toLowerCase();
  for (const [keyword, gender] of Object.entries(GENDER_KEYWORDS)) {
    if (lowerText.includes(keyword.toLowerCase())) {
      return gender;
    }
  }
  return 'unknown';
}

/**
 * 연령대 감지
 */
function detectAgeGroup(text: string): AgeGroupType {
  for (const { pattern, ageGroup } of AGE_PATTERNS) {
    if (pattern.test(text)) {
      return ageGroup;
    }
  }
  return 'unknown';
}

/**
 * 직업 감지
 */
function detectOccupation(text: string): { occupation: OccupationType; occupationDetail?: string } {
  const lowerText = text.toLowerCase();
  
  for (const [keyword, occupation] of Object.entries(OCCUPATION_KEYWORDS)) {
    if (lowerText.includes(keyword.toLowerCase())) {
      // 상세 직업 추출 시도 (키워드 주변 컨텍스트)
      const occupationDetail = extractOccupationDetail(text, keyword);
      return { occupation, occupationDetail };
    }
  }
  
  return { occupation: 'unknown' };
}

/**
 * V537.3: 관계 감지
 */
function detectRelationship(text: string): CharacterRelationshipType {
  const lowerText = text.toLowerCase();
  
  for (const [keyword, relationship] of Object.entries(RELATIONSHIP_KEYWORDS)) {
    if (lowerText.includes(keyword.toLowerCase())) {
      return relationship;
    }
  }
  
  return 'unknown';
}

/**
 * 상세 직업 추출 (예: "IT 스타트업 대표" → "IT 스타트업 대표")
 */
function extractOccupationDetail(text: string, keyword: string): string | undefined {
  // 키워드가 포함된 전체 구절을 상세 직업으로 사용
  const words = text.split(/[\s,;]+/);
  const keywordIndex = words.findIndex(w => w.toLowerCase().includes(keyword.toLowerCase()));
  
  if (keywordIndex !== -1) {
    // 키워드 앞뒤 단어 포함
    const start = Math.max(0, keywordIndex - 2);
    const end = Math.min(words.length, keywordIndex + 2);
    const detail = words.slice(start, end).join(' ').trim();
    return detail !== keyword ? detail : undefined;
  }
  
  return undefined;
}

/**
 * 커스텀 특성 추출 (형용사 등)
 */
function extractCustomTraits(traitDescription?: string): string[] | undefined {
  if (!traitDescription) return undefined;
  
  const traitKeywords = [
    '냉철한', '카리스마', '따뜻한', '차가운', '무뚝뚝한', '다정한', 
    '강인한', '나약한', '영리한', '순수한', '교활한', '충직한',
    '오만한', '겸손한', '열정적인', '냉소적인', '신비로운', '밝은',
    'cold', 'warm', 'charismatic', 'kind', 'stern', 'gentle',
    'strong', 'weak', 'clever', 'pure', 'cunning', 'loyal',
  ];
  
  const foundTraits: string[] = [];
  for (const trait of traitKeywords) {
    if (traitDescription.toLowerCase().includes(trait.toLowerCase())) {
      foundTraits.push(trait);
    }
  }
  
  return foundTraits.length > 0 ? foundTraits : undefined;
}

/**
 * 여러 캐릭터 입력에서 메타데이터 배열 생성
 * @param characters 캐릭터 문자열 배열
 * @returns CharacterMetadata 배열
 */
export function extractAllCharacterMetadata(characters: string[]): CharacterMetadata[] {
  return characters.map((char, index) => extractCharacterMetadata(char, index));
}

/**
 * 원본 텍스트에서 캐릭터 이름을 {{CHAR_N}} 키로 치환
 * @param text 원본 스토리 텍스트
 * @param characterMetadata 캐릭터 메타데이터 배열
 * @returns 치환된 템플릿 텍스트
 */
export function anonymizeStoryText(text: string, characterMetadata: CharacterMetadata[]): string {
  let result = text;
  
  // 이름 길이 순으로 정렬 (긴 이름부터 치환하여 부분 매칭 방지)
  const sortedMetadata = [...characterMetadata].sort(
    (a, b) => b.displayName.length - a.displayName.length
  );
  
  for (const meta of sortedMetadata) {
    // 정규식 특수문자 이스케이프
    const escapedName = meta.displayName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    
    // 단어 경계를 고려한 치환 (한글은 단어 경계가 없으므로 간단히 처리)
    const regex = new RegExp(escapedName, 'g');
    result = result.replace(regex, `{{${meta.charKey}}}`);
  }
  
  return result;
}

/**
 * 익명화된 템플릿 텍스트에서 캐릭터 키를 새 이름으로 치환 (독자용)
 * @param templateText 익명화된 템플릿 ({{CHAR_N}} 포함)
 * @param nameMap 캐릭터 키 → 새 이름 매핑 (예: { "CHAR_1": "철수", "CHAR_2": "영희" })
 * @returns 새 이름이 적용된 텍스트
 */
export function hydrateStoryTemplate(
  templateText: string,
  nameMap: Record<string, string>
): string {
  let result = templateText;
  
  for (const [charKey, newName] of Object.entries(nameMap)) {
    const regex = new RegExp(`\\{\\{${charKey}\\}\\}`, 'g');
    result = result.replace(regex, newName);
  }
  
  return result;
}
