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

// V538.3: K-POP 그룹명 목록 (자동 아이돌 감지용)
// 주의: 일반 영어 단어와 충돌하는 이름 제외 (secret, twice, highlight 등)
const KPOP_GROUP_NAMES = [
  // 걸그룹 - 한글명 우선 (영문은 충돌 없는 것만)
  '소녀시대', '블랙핑크', 'blackpink', '트와이스', '뉴진스', 'newjeans',
  '에스파', 'aespa', '아이브', '르세라핌', 'lesserafim',
  '있지', 'itzy', '스테이씨', 'stayc', '에이핑크', 'apink', '마마무', 'mamamoo',
  '레드벨벳', '여자친구', 'gfriend', '오마이걸',
  '아이즈원', 'izone', '케플러', '엔믹스', 'nmixx', '여자아이들', 'gidle',
  '씨스타', 'sistar', '원더걸스', '미쓰에이', '투애니원', '2ne1', '포미닛',
  '에프엑스', '티아라', '카라',
  // 보이그룹 - 한글명 우선
  '방탄소년단', 'bts', '엑소', 'exo', '엔시티', 'nct', '세븐틴',
  '스트레이키즈', '투모로우바이투게더', 'txt', '엔하이픈', 'enhypen',
  '에이티즈', 'ateez', '더보이즈', '몬스타엑스',
  '갓세븐', 'got7', '빅뱅', 'bigbang', '샤이니', 'shinee', '슈퍼주니어',
  '동방신기', 'tvxq', '인피니트', '비스트',
  '제로베이스원', 'zerobaseone', '라이즈', 'riize', '보이넥스트도어',
];

// V538.3: 유명 스포츠 선수 이름 패턴 (자동 운동선수 감지용)
// 주의: 배우/가수와 동명이인인 경우 제외 (김수현 등)
const SPORTS_CELEBRITY_NAMES = [
  // 축구
  '손흥민', '이강인', '김민재', '황희찬', '이청용', '박지성', '기성용', '차범근', '안정환', '황선홍',
  // 야구
  '류현진', '추신수', '오타니', '최지만', '김하성', '이정후', '박찬호', '선동열', '이승엽',
  // 농구
  '하승진', '서장훈',
  // 골프
  '박세리', '신지애', '고진영', '김세영', '이보미', '박인비', '유소연', '임성재', '김주형', '양희영',
  // 피겨
  '김연아', '유영', '차준환',
  // 기타
  '안세영', '장미란', '손연재',
];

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
  let { occupation, occupationDetail } = detectOccupation(traitDescription || input);
  const relationship = detectRelationship(traitDescription || input);
  const customTraits = extractCustomTraits(traitDescription);
  
  // V538.3: 이름 자체에서도 스포츠 선수 감지 (손흥민 등)
  if (occupation === 'unknown') {
    const nameOccupation = detectOccupationFromName(displayName);
    if (nameOccupation.occupation !== 'unknown') {
      occupation = nameOccupation.occupation;
      occupationDetail = nameOccupation.occupationDetail;
    }
  }
  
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
 * V538.3: 이름 자체에서 유명인 감지 (스포츠 선수 등)
 * 정확한 매칭만 허용하여 오탐 방지
 */
function detectOccupationFromName(name: string): { occupation: OccupationType; occupationDetail?: string } {
  const normalizedName = name.toLowerCase().replace(/\s/g, '').trim();
  
  // 최소 2글자 이상만 매칭 (너무 짧은 이름 제외)
  if (normalizedName.length < 2) {
    return { occupation: 'unknown' };
  }
  
  // 스포츠 선수 이름 감지 - 정확한 매칭만
  for (const athleteName of SPORTS_CELEBRITY_NAMES) {
    const normalizedAthleteName = athleteName.toLowerCase().replace(/\s/g, '');
    // 정확히 일치하거나 이름이 선수명과 동일할 때만 매칭
    if (normalizedName === normalizedAthleteName) {
      return { occupation: 'athlete', occupationDetail: '프로 스포츠 선수' };
    }
  }
  
  return { occupation: 'unknown' };
}

/**
 * 직업 감지 - V538.3 강화: K-POP 그룹명 및 스포츠 선수 자동 감지
 */
function detectOccupation(text: string): { occupation: OccupationType; occupationDetail?: string } {
  const lowerText = text.toLowerCase();
  
  // V538.3: K-POP 그룹명 감지 → 자동으로 아이돌(artist) 분류
  for (const groupName of KPOP_GROUP_NAMES) {
    if (lowerText.includes(groupName.toLowerCase())) {
      return { occupation: 'artist', occupationDetail: `${groupName} 아이돌` };
    }
  }
  
  // 기존 키워드 기반 감지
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

// ============================================================
// 🛡️ V538.2: Safety Filter - 드라이한 아키타입 규칙
// ============================================================
// 원칙 1: 방어적 표현 금지 - '베일에 싸인', '신비로운', '알 수 없는' 등 모호한 수식어 절대 금지
// 원칙 2: 사회적 실체 명시 - 직업, 지위, 위상을 객관적이고 드라이한 단어로 표현
// 원칙 3: 실명/조직명만 필터링 - 그 외의 정보는 당당하게 드러냄

// 직업별 드라이한 아키타입 템플릿
const PERSONA_LABEL_TEMPLATES: Record<OccupationType, string[]> = {
  ceo: [
    '대한민국 재벌 총수',
    '대기업 오너',
    '글로벌 기업 회장',
    '재벌가 후계자',
    '그룹 총수',
  ],
  employee: [
    '대기업 직장인',
    '중견기업 회사원',
    '사무직 근로자',
    '직장인',
    '회사원',
  ],
  student: [
    '대학생',
    '명문대 학생',
    '캠퍼스 청춘',
    '고등학생',
    '유학생',
  ],
  professor: [
    '대학교수',
    '석학',
    '연구자',
    '학자',
    '교육자',
  ],
  doctor: [
    '외과의사',
    '전문의',
    '대학병원 의사',
    '의료인',
    '명의',
  ],
  lawyer: [
    '변호사',
    '검사',
    '법조인',
    '판사',
    '법률가',
  ],
  artist: [
    '예술가',
    '아티스트',
    '창작자',
    '화가',
    '음악가',
  ],
  athlete: [
    '국가대표 선수',
    '프로 운동선수',
    '스포츠 스타',
    '올림픽 메달리스트',
    '프로 선수',
  ],
  celebrity: [
    '톱스타',
    '연예인',
    '엔터테이너',
    '방송인',
    '유명인사',
  ],
  politician: [
    '대한민국 대통령',
    '미국 대통령',
    '베테랑 정치인',
    '국가 지도자',
    '현직 정치인',
  ],
  entrepreneur: [
    '스타트업 창업자',
    '기업인',
    '사업가',
    '창업가',
    'CEO',
  ],
  military: [
    '군 장성',
    '장군',
    '군인',
    '군 장교',
    '전역 군인',
  ],
  royal: [
    '왕족',
    '황제',
    '왕',
    '왕자',
    '공주',
  ],
  noble: [
    '귀족',
    '명문가 자제',
    '상류층 인사',
    '귀족 가문 후예',
    '영주',
  ],
  servant: [
    '집사',
    '시종',
    '하인',
    '비서',
    '보좌관',
  ],
  unemployed: [
    '자유인',
    '무직자',
    '구직자',
    '프리랜서',
    '백수',
  ],
  retired: [
    '은퇴자',
    '전직 CEO',
    '퇴역 군인',
    '원로',
    '은퇴한 전문가',
  ],
  other: [
    '전문가',
    '프리랜서',
    '자영업자',
    '활동가',
    '인플루언서',
  ],
  unknown: [
    '민간인',
    '일반인',
    '시민',
    '관련자',
    '당사자',
  ],
};

// 아이돌/가수 전용 템플릿 - V538.2 드라이한 아키타입
const IDOL_PERSONA_TEMPLATES = [
  '대한민국 대표 걸그룹 멤버',
  '글로벌 K-POP 그룹 멤버',
  'K-POP 보이그룹 멤버',
  'K-POP 아이돌',
  '인기 걸그룹 멤버',
  '인기 보이그룹 멤버',
  '솔로 가수',
  'K-POP 스타',
];

// 배우 전용 템플릿 - V538.2 드라이한 아키타입
const ACTOR_PERSONA_TEMPLATES = [
  '톱스타 배우',
  '한류 스타 배우',
  '영화배우',
  '드라마 배우',
  '연기파 배우',
  '주연급 배우',
];

// V538.2: 금지 형용사 목록 (드라이한 아키타입 규칙 위반)
const BANNED_ADJECTIVES = [
  '베일에 싸인', '신비로운', '알 수 없는', '정체불명의', '미지의',
  '수수께끼 같은', '호기심을 자극하는', '어둠 속에서', '매력적인 이방인',
];

/**
 * V538.2: Safety Filter - 드라이한 아키타입 규칙 기반 페르소나 라벨 생성
 * 원칙 1: 방어적 표현 금지
 * 원칙 2: 사회적 실체 명시 (객관적이고 드라이한 단어)
 * 원칙 3: 실명/조직명만 필터링
 * 
 * @param metadata 캐릭터 메타데이터
 * @returns 익명화된 페르소나 라벨
 */
export function generatePersonaLabel(metadata: CharacterMetadata): string {
  const { occupation, occupationDetail } = metadata;
  
  // 1. 직업 상세 정보에서 아이돌/가수/배우 특화 처리
  const detailLower = (occupationDetail || '').toLowerCase();
  const isIdol = /아이돌|idol|가수|singer|그룹|group|k-pop|kpop|걸그룹|보이그룹|멤버/.test(detailLower);
  const isActor = /배우|actor|actress/.test(detailLower);
  
  let baseLabel: string;
  
  if (isIdol && (occupation === 'artist' || occupation === 'celebrity')) {
    // 아이돌/가수 특화 라벨
    baseLabel = IDOL_PERSONA_TEMPLATES[Math.floor(Math.random() * IDOL_PERSONA_TEMPLATES.length)];
  } else if (isActor && (occupation === 'artist' || occupation === 'celebrity')) {
    // 배우 특화 라벨
    baseLabel = ACTOR_PERSONA_TEMPLATES[Math.floor(Math.random() * ACTOR_PERSONA_TEMPLATES.length)];
  } else {
    // 일반 직업 템플릿
    const templates = PERSONA_LABEL_TEMPLATES[occupation] || PERSONA_LABEL_TEMPLATES.unknown;
    baseLabel = templates[Math.floor(Math.random() * templates.length)];
  }
  
  // V538.2: 금지 형용사 필터링 (이중 안전장치)
  let finalLabel = baseLabel;
  for (const banned of BANNED_ADJECTIVES) {
    finalLabel = finalLabel.replace(new RegExp(banned, 'gi'), '').trim();
  }
  
  // 빈 라벨 방지
  if (!finalLabel) {
    finalLabel = '민간인';
  }
  
  return finalLabel;
}

/**
 * V538: 메타데이터에 personaLabel 추가
 * extractCharacterMetadata 호출 후 personaLabel을 자동 생성
 */
export function enrichWithPersonaLabel(metadata: CharacterMetadata): CharacterMetadata {
  return {
    ...metadata,
    personaLabel: generatePersonaLabel(metadata),
  };
}

/**
 * V538: 여러 캐릭터의 메타데이터에 personaLabel 일괄 추가
 */
export function enrichAllWithPersonaLabels(metadataList: CharacterMetadata[]): CharacterMetadata[] {
  return metadataList.map(enrichWithPersonaLabel);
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
