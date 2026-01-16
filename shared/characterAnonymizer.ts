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

// ============================================================
// 🛡️ V538.1: Safety Filter - 익명 페르소나 라벨 생성
// ============================================================
// 공식: [사회적 지위] + [분위기/특징] + [서사적 역할]
// 금지: '정체불명의 인물', '공직자' 같은 광범위하고 매력 없는 단어
// 전형적인 수식어(Archetype)를 활용해 상상력을 자극

// 직업별 풍부한 익명 라벨 템플릿
const PERSONA_LABEL_TEMPLATES: Record<OccupationType, string[]> = {
  ceo: [
    '업계 정상에 우뚝 선 카리스마 넘치는 재벌 오너',
    '냉철한 판단력으로 시장을 지배하는 대기업 총수',
    '누구도 거스를 수 없는 권력의 정점에 선 경영자',
    '황금빛 제국을 이끄는 비정한 매력의 그룹 회장',
    '모든 것을 가진 듯 보이지만 고독한 재벌가의 후계자',
  ],
  employee: [
    '치열한 일상 속에서도 빛나는 능력 있는 직장인',
    '묵묵히 자신의 자리를 지키는 신뢰받는 회사원',
    '야근의 달인이지만 꿈을 놓지 않는 열정적인 직원',
    '상사와 후배 사이에서 균형을 잡는 중간 관리자',
    '평범해 보이지만 숨겨진 재능을 가진 사무직 근로자',
  ],
  student: [
    '캠퍼스의 주목을 한 몸에 받는 인기 있는 대학생',
    '학업과 로맨스 사이에서 흔들리는 청춘',
    '겉으로는 모범생이지만 반전 매력을 숨긴 학생',
    '풋풋한 첫사랑의 설렘을 간직한 캠퍼스의 꽃',
    '꿈을 향해 달려가는 열정 가득한 젊은이',
  ],
  professor: [
    '학계에서 권위를 인정받는 카리스마 있는 교수',
    '지성과 매력을 겸비한 존경받는 학자',
    '학생들의 마음을 사로잡는 열정적인 스승',
    '냉정해 보이지만 따뜻한 마음을 숨긴 연구자',
    '진리 탐구에 일생을 바친 지식의 거장',
  ],
  doctor: [
    '수많은 생명을 구해온 실력 있는 외과의',
    '환자의 마음까지 치유하는 따뜻한 의료인',
    '응급실의 전설로 불리는 냉철한 전문의',
    '밤낮없이 환자를 돌보는 헌신적인 의사',
    '의료계의 신화가 된 손끝이 황금인 명의',
  ],
  lawyer: [
    '법정에서 무패 신화를 이어가는 전설적인 변호사',
    '정의를 위해 권력과 맞서는 신념 있는 법조인',
    '날카로운 논리로 상대를 압도하는 엘리트 변호사',
    '약자의 편에 서서 싸우는 정의로운 법률가',
    '법의 칼날을 휘두르는 냉혹한 검찰의 에이스',
  ],
  artist: [
    '예술혼으로 세상을 감동시키는 천재적인 창작자',
    '파격적인 작품으로 논란과 찬사를 동시에 받는 예술가',
    '감성과 영감이 넘치는 낭만적인 아티스트',
    '자신만의 세계관을 구축한 독보적인 예술인',
    '대중과 평단 모두를 사로잡은 실력파 크리에이터',
  ],
  athlete: [
    '땀과 눈물로 정상에 오른 국가대표 스포츠 스타',
    '불굴의 의지로 역경을 딛고 일어선 챔피언',
    '수많은 팬들의 열광을 받는 카리스마 넘치는 선수',
    '기록을 갈아치우며 전설이 되어가는 운동선수',
    '필드 위에서 빛나는 황금빛 몸값의 스타 플레이어',
  ],
  celebrity: [
    '대중의 사랑을 한 몸에 받는 국민 스타',
    '화려한 조명 아래 빛나는 매력적인 엔터테이너',
    '논란과 화제를 동시에 몰고 다니는 화제의 인물',
    '팬들의 마음을 설레게 하는 매력 폭발 연예인',
    '연예계 정상에 군림하는 절대적 존재감의 스타',
  ],
  politician: [
    '국가의 운명을 좌우하는 막강한 영향력의 정치 거물',
    '카리스마로 대중을 이끄는 국가 지도자',
    '권력의 정점에서 역사를 써내려가는 최고 권력자',
    '정치 무대의 중심에 선 전략가적 면모의 리더',
    '국민의 신뢰를 한 몸에 받는 차세대 정치 지도자',
  ],
  entrepreneur: [
    '혁신으로 산업 판도를 뒤흔든 비전 있는 창업가',
    '아이디어 하나로 제국을 세운 스타트업의 전설',
    '불가능을 가능으로 바꾸는 도전적인 사업가',
    '젊은 나이에 업계를 평정한 천재적인 기업인',
    '새로운 시대를 열어가는 혁신의 아이콘',
  ],
  military: [
    '전장에서 수많은 전설을 남긴 전쟁 영웅',
    '부하들의 절대적 신뢰를 받는 카리스마 있는 지휘관',
    '국가를 위해 목숨을 건 충성스러운 군인',
    '적들에게 두려움의 대상이 된 전설적인 장군',
    '철저한 규율과 명예를 중시하는 군 장교',
  ],
  royal: [
    '왕좌에 앉아 천하를 호령하는 위엄 있는 군주',
    '고귀한 혈통을 타고난 왕실의 자존심',
    '운명적인 사랑에 흔들리는 왕가의 후계자',
    '화려함 뒤에 고독을 숨긴 왕족',
    '제국의 미래를 짊어진 젊은 황태자',
  ],
  noble: [
    '명문 가문의 자부심을 이어받은 고귀한 귀족',
    '사교계의 중심에 선 화려한 상류층 인물',
    '품격과 교양을 갖춘 귀족 가문의 후예',
    '유서 깊은 가문을 이끄는 젊은 영주',
    '권력과 부를 모두 가진 귀족 사회의 꽃',
  ],
  servant: [
    '주인에게 절대적인 충성을 바치는 헌신적인 시종',
    '그림자처럼 곁을 지키는 믿음직한 조력자',
    '주인의 비밀을 모두 아는 신뢰받는 하인',
    '묵묵히 자신의 소임을 다하는 성실한 시종',
    '충직함 뒤에 자신만의 야망을 품은 하인',
  ],
  unemployed: [
    '세상의 속도에서 한 발 물러난 자유로운 영혼',
    '다음 도약을 준비하는 잠재력 넘치는 인물',
    '평범한 삶 속에서 특별함을 찾아가는 사람',
    '자신만의 길을 모색 중인 탐색기의 청년',
    '숨겨진 재능이 아직 발휘되지 않은 원석',
  ],
  retired: [
    '화려했던 과거를 뒤로하고 여유를 즐기는 원로',
    '수많은 경험과 지혜를 가진 인생의 선배',
    '제2의 인생을 시작하는 여유로운 은퇴자',
    '한 시대를 풍미했던 전설적인 존재',
    '세월의 무게만큼 깊은 통찰력을 가진 노련한 인물',
  ],
  other: [
    '다양한 분야에서 활약하는 다재다능한 인물',
    '틀에 박히지 않은 독특한 매력의 소유자',
    '어디에도 속하지 않는 자유로운 영혼',
    '예측불허의 반전 매력을 가진 독특한 존재',
    '자신만의 길을 개척하는 비범한 인물',
  ],
  unknown: [
    '베일에 싸인 신비로운 분위기의 인물',
    '아무도 모르는 과거를 가진 매력적인 이방인',
    '호기심을 자극하는 수수께끼 같은 존재',
    '알 수 없는 매력으로 시선을 끄는 이',
    '어둠 속에서 빛나는 미지의 존재',
  ],
};

// 아이돌/가수 전용 템플릿 - V538.1 강화
const IDOL_PERSONA_TEMPLATES = [
  '모두의 시선을 사로잡는 청량한 매력의 걸그룹 멤버',
  '글로벌 차트를 점령하며 세계를 무대로 활약하는 K-POP 스타',
  '무대 위에서 압도적인 카리스마를 뿜어내는 보이그룹 멤버',
  '팬들의 심장을 뛰게 하는 치명적인 매력의 아이돌',
  '춤과 노래 모두 완벽한 올라운더 K-POP 아티스트',
  '글로벌 팬덤을 보유한 명실상부한 월드스타',
  '청순과 섹시를 오가는 반전 매력의 걸그룹 멤버',
  '강렬한 눈빛으로 무대를 장악하는 센터 포지션의 스타',
];

// 배우 전용 템플릿 - V538.1 강화
const ACTOR_PERSONA_TEMPLATES = [
  '스크린을 지배하는 압도적인 연기력의 톱스타 배우',
  '한류 열풍을 이끄는 글로벌 인기의 배우',
  '다양한 장르를 완벽히 소화하는 천의 얼굴을 가진 배우',
  '관객의 눈물샘을 자극하는 감성 연기의 대가',
  '스크린과 드라마를 넘나드는 만능 엔터테이너 배우',
  '독보적인 아우라로 작품을 이끄는 주연급 배우',
];

/**
 * V538: Safety Filter - 규칙 기반 익명 페르소나 라벨 생성
 * 특정인을 절대 지명하거나 유추할 수 없도록 일반화된 라벨 생성
 * 
 * @param metadata 캐릭터 메타데이터
 * @returns 익명화된 페르소나 라벨
 */
export function generatePersonaLabel(metadata: CharacterMetadata): string {
  const { occupation, occupationDetail, gender, ageGroup, customTraits } = metadata;
  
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
  
  // 2. 성별 수식어 추가 (선택적)
  let genderPrefix = '';
  if (gender === 'male' && Math.random() > 0.5) {
    genderPrefix = '남성 ';
  } else if (gender === 'female' && Math.random() > 0.5) {
    genderPrefix = '여성 ';
  }
  
  // 3. 커스텀 특성에서 형용사 추출 (조합 제한: 1개만)
  let traitPrefix = '';
  if (customTraits && customTraits.length > 0 && Math.random() > 0.3) {
    const safeTrait = customTraits[0]; // 첫 번째 특성만 사용
    traitPrefix = safeTrait + ' ';
  }
  
  // 4. 최종 라벨 조합 (고유명사 없이)
  const finalLabel = `${traitPrefix}${genderPrefix}${baseLabel}`.trim();
  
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
