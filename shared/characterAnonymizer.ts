// ============================================================
// 🎭 V537.0: Character Anonymization Utilities
// ============================================================
// 인물 정보에서 메타데이터 추출 및 익명화 템플릿 생성

import type { CharacterMetadata, GenderType, AgeGroupType, OccupationType, CharacterRelationshipType, GroupMemberInfo } from './schema';
import { isKpopGroupName, getGroupMembers, findKpopGroup, findGroupByMemberName, mapMembersToNewGroup, getGroupNameVariations, getAllMemberCandidates, getAllKpopNamesForScrubbing, ANONYMOUS_NAMES, MAX_STORY_MEMBERS, KPOP_GROUPS } from './kpopGroups';
import { hydrateWithParticles } from './koreanParticles';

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

// V539: 하드코딩 목록 폐기
// 이제 Gemini API를 통해 실시간으로 인물을 분석합니다.
// 서버: POST /api/analyze-characters
// 클라이언트에서 API 호출 후 personaLabel 동적 설정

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
  
  // V539: 하드코딩 목록 폐기 - 이제 Gemini API로 실시간 분석
  // 프론트엔드에서 /api/analyze-characters 호출 후 personaLabel 동적 설정
  
  // V645: "나" 캐릭터 감지 (자기투영)
  const isSelfInsert = displayName === '나' || displayName.toLowerCase() === 'me';
  
  // V645: K-POP 그룹 감지
  const isGroup = isKpopGroupName(displayName);
  let groupName: string | undefined;
  let usedMembers: GroupMemberInfo[] | undefined;
  
  let nameVariations: string[] | undefined;

  if (isGroup) {
    groupName = displayName;
    const members = getGroupMembers(displayName);
    if (members && members.length > 0) {
      usedMembers = members.map(m => ({
        name: m.name,
        gender: m.gender,
        position: m.position
      }));
    }
    nameVariations = getGroupNameVariations(displayName);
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
    // V645: 특별 캐릭터 플래그
    isSelfInsert,
    isGroup,
    groupName,
    usedMembers,
    nameVariations,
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
 * V539: 직업 감지 - 키워드 기반 (Gemini API로 보완)
 * 하드코딩 목록 폐기, 기본 키워드만 유지
 */
function detectOccupation(text: string): { occupation: OccupationType; occupationDetail?: string } {
  const lowerText = text.toLowerCase();
  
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
 * V680: 개별 K-POP 멤버가 입력된 경우 그룹 단위로 자동 병합
 * @param characters 캐릭터 문자열 배열
 * @returns CharacterMetadata 배열
 */
export function extractAllCharacterMetadata(characters: string[]): CharacterMetadata[] {
  const rawMetadata = characters.map((char, index) => extractCharacterMetadata(char, index));
  
  const result: CharacterMetadata[] = [];
  const processedIndices = new Set<number>();
  
  for (let i = 0; i < rawMetadata.length; i++) {
    if (processedIndices.has(i)) continue;
    const meta = rawMetadata[i];
    
    if (meta.isGroup || meta.isSelfInsert) {
      result.push(meta);
      processedIndices.add(i);
      continue;
    }
    
    const memberLookup = findGroupByMemberName(meta.displayName);
    if (memberLookup) {
      const { group } = memberLookup;
      const sameGroupIndices = [i];
      for (let j = i + 1; j < rawMetadata.length; j++) {
        if (processedIndices.has(j)) continue;
        const otherLookup = findGroupByMemberName(rawMetadata[j].displayName);
        if (otherLookup && otherLookup.group.name === group.name) {
          sameGroupIndices.push(j);
        }
      }
      
      if (sameGroupIndices.length >= 2) {
        const cappedIndices = sameGroupIndices.slice(0, MAX_STORY_MEMBERS);
        const usedMembers: GroupMemberInfo[] = cappedIndices.map(idx => {
          const ml = findGroupByMemberName(rawMetadata[idx].displayName);
          return {
            name: ml!.member.name,
            gender: ml!.member.gender,
            position: ml!.member.position,
            charKey: rawMetadata[idx].charKey,
          };
        });
        
        result.push({
          ...meta,
          charKey: meta.charKey,
          originalName: group.name,
          displayName: group.nameEn || group.name,
          isGroup: true,
          groupName: group.name,
          gender: group.gender,
          usedMembers,
        });
        sameGroupIndices.forEach(idx => processedIndices.add(idx));
        continue;
      }
    }
    
    result.push(meta);
    processedIndices.add(i);
  }
  
  return result;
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
 * V541: AI 생성 콘텐츠에서 캐릭터 이름의 다국어 변형 추출
 * @param content AI 생성 콘텐츠
 * @param displayName 원본 표시 이름
 * @returns 발견된 이름 변형 배열 (displayName 포함)
 */
export function extractNameVariationsFromContent(content: string, displayName: string): string[] {
  const variations = new Set<string>([displayName]);
  
  // V520 형식 "[이름] \"대사\"" 에서 이름 추출
  const v520Pattern = /\[([^\]]+)\]\s*["「『""]/g;
  let match;
  while ((match = v520Pattern.exec(content)) !== null) {
    const foundName = match[1].trim();
    if (foundName && foundName.length > 0 && foundName.length < 50) {
      variations.add(foundName);
    }
  }
  
  // 일반 대화 형식 "이름: 대사" 에서 이름 추출
  const colonPattern = /^([^:\n]{1,30}):/gm;
  while ((match = colonPattern.exec(content)) !== null) {
    const foundName = match[1].trim();
    // 시스템 라벨이나 일반 단어 제외
    if (foundName && 
        foundName.length > 0 && 
        foundName.length < 30 &&
        !['NARRATOR', 'HOST', 'System', 'Note', 'Scene'].includes(foundName)) {
      variations.add(foundName);
    }
  }
  
  return Array.from(variations);
}

/**
 * V541: 캐릭터 메타데이터에서 모든 이름 변형을 수집하여 이름-charKey 매핑 생성
 * @param characterMetadata 캐릭터 메타데이터 배열
 * @returns 이름 → charKey 매핑 (긴 이름부터 정렬)
 */
function buildNameToCharKeyMap(characterMetadata: CharacterMetadata[]): Array<{ name: string; charKey: string }> {
  const mappings: Array<{ name: string; charKey: string }> = [];
  
  for (const meta of characterMetadata) {
    // displayName 추가
    mappings.push({ name: meta.displayName, charKey: meta.charKey });
    
    // nameVariations 추가 (있는 경우)
    if (meta.nameVariations && meta.nameVariations.length > 0) {
      for (const variation of meta.nameVariations) {
        if (variation && variation !== meta.displayName) {
          mappings.push({ name: variation, charKey: meta.charKey });
        }
      }
    }
  }
  
  // 긴 이름부터 정렬 (부분 매칭 방지)
  return mappings.sort((a, b) => b.name.length - a.name.length);
}

/**
 * V680.3: 허용 조사/호칭 목록 (1~2글자 이름 뒤에 붙어도 치환 허용)
 * "진아", "진이", "진은" 등은 허용하되, "진실", "진행" 등은 차단
 */
const ALLOWED_SUFFIXES = '은|는|이|가|을|를|아|야|님|씨|의|도|만|에게|한테|께|와|과|랑|이랑|에|서|로|으로|부터|까지|처럼|보다|마저|조차|요|이요';

/**
 * V680.3: 한글/영어 이름의 오치환 방지를 위한 경계 체크 정규식 생성
 * 
 * 1~2글자 이름 (예: "진", "뷔", "V"):
 *   - 앞: 한글/영숫자 앞에서는 매칭 금지 (단어 내부 방지)
 *   - 뒤: 한글이 오면 허용 조사/호칭 목록에 있을 때만 허용, 그 외 한글이면 금지
 *   → "진실" 차단, "진아/진은" 허용
 * 
 * 3글자 이상 이름 (예: "김태형", "정국"):
 *   - 앞: 영숫자 경계만 체크 (한글 복합어는 드물므로 완화)
 *   - 뒤: 조사 허용 (완화)
 */
function buildMemberRegex(memberName: string): RegExp {
  const escaped = memberName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const isKorean = /[가-힣]/.test(memberName);
  
  if (memberName.length <= 2) {
    return new RegExp(
      `(?<![가-힣A-Za-z0-9_])${escaped}(?=(?:${ALLOWED_SUFFIXES})?(?![가-힣A-Za-z0-9_]))`,
      'g'
    );
  }
  
  if (isKorean) {
    return new RegExp(
      `(?<![A-Za-z0-9_])${escaped}`,
      'g'
    );
  }
  return new RegExp(`(?<![A-Za-z0-9_])${escaped}(?![A-Za-z0-9_])`, 'g');
}

/**
 * V681: hydration 전용 - 2글자 한글 이름도 확실히 매칭 (였다/이었다 등 동사 활용 허용)
 * anonymize 단계(buildMemberRegex)보다 관대한 경계 체크
 * 사용 대상: Phase 3 raw 멤버 실명 후처리 (원본 K-POP 멤버 이름 → 익명/신규 이름)
 */
function buildHydrationRegex(memberName: string): RegExp {
  const escaped = memberName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const isKorean = /[가-힣]/.test(memberName);

  if (memberName.length <= 1) {
    return buildMemberRegex(memberName);
  }

  if (isKorean) {
    return new RegExp(`(?<![가-힣A-Za-z0-9_])${escaped}`, 'g');
  }
  return new RegExp(`(?<![A-Za-z0-9_])${escaped}(?![A-Za-z0-9_])`, 'g');
}

/**
 * V680.3: 멤버 이름(또는 별칭)이 텍스트에 실제 등장하는지 확인 (경계 체크 포함)
 */
function memberExistsInText(text: string, memberName: string): boolean {
  const regex = buildMemberRegex(memberName);
  return regex.test(text);
}

/**
 * V680.3: 그룹의 모든 멤버를 본문 전체에서 감지 (스피커 태그뿐 아니라 나레이션도)
 * name + nameEn + aliases 전체를 후보로 사용하여 등장 멤버를 찾음
 * @returns 감지된 멤버의 GroupMemberInfo[] (각 멤버의 모든 별칭 포함)
 */
function detectMembersFromFullText(
  text: string,
  groupName: string
): Array<GroupMemberInfo & { detectedAliases: string[] }> {
  const memberCandidates = getAllMemberCandidates(groupName);
  const detected: Array<GroupMemberInfo & { detectedAliases: string[] }> = [];
  
  for (const { member, candidates } of memberCandidates) {
    const foundAliases: string[] = [];
    for (const candidate of candidates) {
      if (memberExistsInText(text, candidate)) {
        foundAliases.push(candidate);
      }
    }
    if (foundAliases.length > 0) {
      detected.push({
        name: member.name,
        gender: member.gender,
        position: member.position,
        detectedAliases: foundAliases,
      });
    }
  }
  
  return detected;
}

/**
 * 원본 텍스트에서 캐릭터 이름을 {{CHAR_N}} 키로 치환
 * V541: nameVariations 배열의 모든 변형도 치환
 * V645: "나" 캐릭터는 치환하지 않음 (actualNameInStory 활용), 그룹명은 치환
 * V680: 스토리 텍스트에서 실제 등장하는 멤버만 감지, 짧은 이름 오치환 방지
 * @param text 원본 스토리 텍스트
 * @param characterMetadata 캐릭터 메타데이터 배열
 * @returns 치환된 템플릿 텍스트
 */
export function anonymizeStoryText(text: string, characterMetadata: CharacterMetadata[]): string {
  let result = text;
  
  // V645: "나" 캐릭터 제외하고 매핑 생성 (나 캐릭터는 actualNameInStory로 별도 처리)
  const nonSelfInsertChars = characterMetadata.filter(char => !char.isSelfInsert);
  
  // V541: 모든 이름 변형을 포함한 매핑 생성
  const nameMappings = buildNameToCharKeyMap(nonSelfInsertChars);
  
  for (const char of characterMetadata) {
    if (char.isGroup && char.groupName) {
      // 1단계: 그룹명 변형 치환 (방탄소년단, BTS, 방탄 등 → {{CHAR_N}})
      const groupVariations = char.nameVariations && char.nameVariations.length > 0
        ? char.nameVariations
        : [char.groupName];
      const sortedGroupVariations = [...groupVariations].sort((a, b) => b.length - a.length);
      for (const variation of sortedGroupVariations) {
        const groupRegex = buildMemberRegex(variation);
        result = result.replace(groupRegex, `{{${char.charKey}}}`);
      }
      
      // 2단계: 본문 전체에서 멤버 감지 (스피커 태그 + 나레이션 모두)
      // name, nameEn, aliases 모든 후보를 사용
      const detectedFromText = detectMembersFromFullText(result, char.groupName);
      
      const finalMembers = detectedFromText.length > 0
        ? detectedFromText.slice(0, MAX_STORY_MEMBERS)
        : (char.usedMembers || []).slice(0, MAX_STORY_MEMBERS).map(m => ({
            ...m,
            detectedAliases: [m.name],
          }));
      
      // usedMembers 업데이트 (감지된 멤버로)
      char.usedMembers = finalMembers.map(m => ({
        name: m.name,
        gender: m.gender,
        position: m.position,
      }));
      
      // 3단계: 감지된 멤버의 모든 별칭을 경계 체크 정규식으로 치환
      // 긴 이름부터 먼저 치환 (부분 매칭 방지)
      for (const member of finalMembers) {
        const memberIdx = finalMembers.indexOf(member);
        const placeholder = `{{${char.charKey}_MEMBER_${memberIdx + 1}}}`;
        
        // name + detectedAliases를 합쳐서 길이순 정렬
        const allNames = new Set<string>([member.name, ...member.detectedAliases]);
        const sortedNames = Array.from(allNames).sort((a, b) => b.length - a.length);
        
        for (const nameVariant of sortedNames) {
          const memberRegex = buildMemberRegex(nameVariant);
          result = result.replace(memberRegex, placeholder);
        }
      }

      // V681.3: 미감지 멤버(MAX_STORY_MEMBERS 초과분)의 raw 이름도 제거
      const group = findKpopGroup(char.groupName);
      if (group) {
        const detectedNames = new Set(finalMembers.map(m => m.name));
        for (const member of group.members) {
          if (detectedNames.has(member.name)) continue;
          const allNames: string[] = [member.name];
          if (member.nameEn) allNames.push(member.nameEn);
          if (member.aliases) allNames.push(...member.aliases);
          allNames.sort((a, b) => b.length - a.length);
          for (const nameVariant of allNames) {
            const memberRegex = buildMemberRegex(nameVariant);
            result = result.replace(memberRegex, `{{${char.charKey}}}`);
          }
        }
      }
    }
  }
  
  // 일반 캐릭터 이름 치환 (경계 체크 정규식 사용)
  for (const { name, charKey } of nameMappings) {
    const regex = buildMemberRegex(name);
    result = result.replace(regex, `{{${charKey}}}`);
  }

  // V681.3: Cross-group 이름 누수 방지 (다른 그룹명이 본문에 남아있을 경우)
  const processedGroupNames = characterMetadata
    .filter(c => c.isGroup && c.groupName)
    .map(c => c.groupName!);
  const crossGroupNames = getAllKpopNamesForScrubbing(processedGroupNames);
  for (const { from } of crossGroupNames) {
    if (from.length < 2) continue;
    const regex = buildMemberRegex(from);
    result = result.replace(regex, '');
  }
  
  return result;
}

/**
 * V685: Storage-mode anonymization — self-insert("나") 캐릭터 실명을
 * {{CHAR_N}} 토큰으로 치환. Featured/Admin 등 독자 입력 없이 표시되는 곳에서 실명 노출 방지.
 * 기존 anonymizeStoryText()는 view-time용으로 그대로 유지.
 *
 * V686: 오탐 방지 — 후보를 "확정 값"만 사용:
 *   - originalName 괄호 안: 나(윤 용기) → "윤 용기" + "윤용기"
 *   - traitDescription: 위 확정 후보와 중복 시에만 보강
 *   - actualNameInStory / displayName / nameVariations 사용 금지 (휴리스틱 오탐 위험)
 */
export function anonymizeStoryTextForStorage(text: string, characterMetadata: CharacterMetadata[]): string {
  let result = anonymizeStoryText(text, characterMetadata);

  for (const char of characterMetadata) {
    if (!char.isSelfInsert) continue;

    const namesToReplace: string[] = [];
    const addName = (n: string | undefined | null) => {
      if (n && n !== '나' && n.toLowerCase() !== 'me' && n.length >= 2 && !namesToReplace.includes(n)) {
        namesToReplace.push(n);
      }
    };

    const origMatch = ((char as any).originalName || '').match(/[나me]\(([^)]+)\)/i);
    if (origMatch) {
      const extracted = origMatch[1].trim();
      addName(extracted);
      const noSpace = extracted.replace(/\s+/g, '');
      if (noSpace !== extracted) addName(noSpace);
    }

    const trait = (char as any).traitDescription;
    if (trait && trait.length >= 2 && trait !== '나' && trait.toLowerCase() !== 'me') {
      const traitNoSpace = trait.replace(/\s+/g, '');
      const alreadyConfirmed = namesToReplace.some(n =>
        n === trait || n === traitNoSpace ||
        trait.includes(n) || traitNoSpace.includes(n.replace(/\s+/g, ''))
      );
      if (alreadyConfirmed) {
        addName(trait);
        if (traitNoSpace !== trait) addName(traitNoSpace);
      }
    }

    namesToReplace.sort((a, b) => b.length - a.length);

    console.log(`[ANON_STORAGE] charKey=${char.charKey} candidates=[${namesToReplace.join(', ')}]`);

    const token = `{{${char.charKey}}}`;
    let replacedCount = 0;
    for (const name of namesToReplace) {
      const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'g');
      const before = result;
      result = result.replace(regex, token);
      if (result !== before) replacedCount++;
    }

    const selfTitlePatternKo = /나\(([^)]+)\)/g;
    const beforeKo = result;
    result = result.replace(selfTitlePatternKo, token);
    if (result !== beforeKo) replacedCount++;

    const selfTitlePatternEn = /\bme\(([^)]+)\)/gi;
    const beforeEn = result;
    result = result.replace(selfTitlePatternEn, token);
    if (result !== beforeEn) replacedCount++;

    console.log(`[ANON_STORAGE] charKey=${char.charKey} replacedCount=${replacedCount}`);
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
  // V653: 한글 조사(와/과, 이/가 등) 자동 처리
  // {{CHAR_1}}와 → 민지와 (받침 없음) / 정국과 (받침 있음)
  return hydrateWithParticles(templateText, nameMap);
}

// ============================================================
// 🎤 V645: "나" 캐릭터 및 그룹명 특별 처리
// ============================================================

/**
 * V645: [[나:이름]] 마커를 완전히 제거 (1인칭 시점이므로 이름 불필요)
 * AI가 [[나:민수]] 형식으로 마커를 생성하면, 완전히 제거하여 "나는..."으로 자연스럽게 이어지도록 함
 * 스트리밍 중과 스트리밍 완료 후 동일한 표시를 위해 렌더링 시점에 적용
 * @param text 텍스트
 * @returns 마커가 완전히 제거된 텍스트
 */
export function sanitizeSelfInsertMarker(text: string): string {
  if (!text) return text;
  // [[나:XXX]] 패턴을 완전히 제거 (1인칭 시점에서는 이름이 표시되지 않아야 함)
  return text.replace(/\[\[나:[^\]]+\]\]/g, '');
}

/**
 * V645: [[나:이름]] 마커에서 이름만 추출 (SharePage 등에서 사용)
 * @param text 텍스트
 * @returns 추출된 이름 또는 null
 */
export function extractSelfInsertName(text: string): string | null {
  if (!text) return null;
  const match = text.match(/\[\[나:([^\]]+)\]\]/);
  return match ? match[1] : null;
}

/**
 * V645: "나" 캐릭터 처리 - actualNameInStory를 독자 입력값으로 치환
 * @param text 원본 스토리 텍스트
 * @param actualName 스토리에서 사용된 실제 이름 (예: "민수")
 * @param readerName 독자가 입력한 이름 (예: "철수")
 * @returns 치환된 텍스트
 */
export function replaceSelfInsertName(
  text: string,
  actualName: string,
  readerName: string
): string {
  if (!actualName || !readerName) return text;
  
  const escapedName = actualName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(escapedName, 'g');
  return text.replace(regex, readerName);
}

/**
 * V645: 그룹 멤버 치환 - 원본 멤버를 새 그룹 멤버로 매핑하여 치환
 * @param text 원본 스토리 텍스트
 * @param usedMembers 스토리에서 사용된 원본 그룹 멤버들
 * @param newGroupName 독자가 입력한 새 그룹명
 * @returns 치환된 텍스트
 */
export function replaceGroupMembers(
  text: string,
  usedMembers: GroupMemberInfo[],
  newGroupName: string
): string {
  if (!usedMembers || usedMembers.length === 0 || !newGroupName) return text;
  
  // 멤버 이름 매핑 생성
  const memberMapping = mapMembersToNewGroup(usedMembers, newGroupName);
  
  let result = text;
  
  // 긴 이름부터 치환 (부분 매칭 방지)
  const sortedNames = Object.keys(memberMapping).sort((a, b) => b.length - a.length);
  
  for (const originalName of sortedNames) {
    const newName = memberMapping[originalName];
    const escapedName = originalName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escapedName, 'g');
    result = result.replace(regex, newName);
  }
  
  return result;
}

/**
 * V645: 그룹명 치환
 * @param text 원본 스토리 텍스트 
 * @param originalGroupName 원본 그룹명 (예: "블랙핑크")
 * @param newGroupName 새 그룹명 (예: "뉴진스")
 * @returns 치환된 텍스트
 */
export function replaceGroupName(
  text: string,
  originalGroupName: string,
  newGroupName: string
): string {
  if (!originalGroupName || !newGroupName) return text;
  
  const escapedName = originalGroupName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(escapedName, 'g');
  return text.replace(regex, newGroupName);
}

/**
 * V682 STEP2: 비 K-POP 입력 시 팀명 자동 생성
 * 철수 → 철수팀, Alex → Team Alex
 * {{CHAR_X}}(그룹 슬롯)를 readerInput과 분리하여 "철수 멤버들은" → "철수팀 멤버들은"
 */
function makeTeamName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return trimmed;
  const hasKorean = /[\uAC00-\uD7A3\u3131-\u3163\u1100-\u11FF]/.test(trimmed);
  if (hasKorean) {
    return (trimmed + '팀').slice(0, 20);
  }
  if (/\s/.test(trimmed)) {
    return ('Team ' + trimmed).slice(0, 20);
  }
  return (trimmed + '팀').slice(0, 20);
}

/**
 * V682 POST-PROCESS (A): 연속 중복 토큰 제거
 * "철수 철수의 고백" → "철수의 고백"
 * "철수, 철수는" → "철수는"
 */
function collapseDuplicateTokens(text: string): string {
  let result = text;
  for (let i = 0; i < 3; i++) {
    const before = result;
    result = result.replace(/([\p{L}\p{N}_]+)[,\s]+\1(?=[\s,.!?의에한도만은는이가을를과와]|$)/gu, '$1');
    if (result === before) break;
  }
  return result;
}

/**
 * V682 POST-PROCESS (B): 한국어 조사 교정 (hydration 후 텍스트 대상)
 * "철수과 SES" → "철수와 SES", "철수은" → "철수는"
 * correctParticlesForNames를 확장: 모든 hydrated 이름 + 익명 이름 포함
 */
function fixPostHydrationParticles(text: string, hydratedNames: string[]): string {
  const allNames = [...new Set(hydratedNames)];
  const anonNames = [...ANONYMOUS_NAMES.male, ...ANONYMOUS_NAMES.female];
  for (const an of anonNames) {
    if (!allNames.includes(an)) allNames.push(an);
  }

  let result = text;

  const PARTICLE_MAP: Record<string, { type: string; withBatchim: string; withoutBatchim: string }> = {
    '과': { type: 'wa_gwa', withBatchim: '과', withoutBatchim: '와' },
    '와': { type: 'wa_gwa', withBatchim: '과', withoutBatchim: '와' },
    '은': { type: 'eun_neun', withBatchim: '은', withoutBatchim: '는' },
    '는': { type: 'eun_neun', withBatchim: '은', withoutBatchim: '는' },
    '이': { type: 'i_ga', withBatchim: '이', withoutBatchim: '가' },
    '가': { type: 'i_ga', withBatchim: '이', withoutBatchim: '가' },
    '을': { type: 'eul_reul', withBatchim: '을', withoutBatchim: '를' },
    '를': { type: 'eul_reul', withBatchim: '을', withoutBatchim: '를' },
  };

  const sortedNames = [...allNames].filter(n => n && n.length > 0).sort((a, b) => b.length - a.length);
  const particles = ['과', '와', '은', '는', '이', '가', '을', '를'];

  for (const name of sortedNames) {
    const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const lastChar = name.charAt(name.length - 1);
    const lastCharCode = lastChar.charCodeAt(0);
    const isHangul = lastCharCode >= 0xAC00 && lastCharCode <= 0xD7A3;
    const hasBatchim = isHangul ? (lastCharCode - 0xAC00) % 28 !== 0 : false;

    for (const particle of particles) {
      const info = PARTICLE_MAP[particle];
      if (!info) continue;
      const correct = hasBatchim ? info.withBatchim : info.withoutBatchim;
      if (particle === correct) continue;

      const pattern = new RegExp(`${escapedName}${particle}(?=[\\s,\\.\\!\\?의에한도만]|$)`, 'g');
      result = result.replace(pattern, `${name}${correct}`);
    }
  }

  return result;
}

/**
 * V682 STEP2 POST-PROCESS (C): K-POP 그룹명이 사람 문맥에 사용된 경우 리더명으로 교체
 * "SES의 SES가" → "SES의 바다가", "[SES]" → "[바다]", "SES야" → "바다야"
 * K-POP 그룹 입력일 때만 적용 (비 K-POP은 makeTeamName으로 이미 분리됨)
 */
function fixGroupAsPersonPatterns(
  text: string,
  kpopGroupEntries: Array<{ groupName: string; leaderName: string }>
): string {
  let result = text;

  for (const { groupName, leaderName } of kpopGroupEntries) {
    if (!groupName || !leaderName || groupName === leaderName) continue;
    const esc = groupName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const escI = new RegExp(esc, 'gi');
    const groupForMatch = text.match(escI)?.[0] || groupName;
    const escExact = groupForMatch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    result = result.replace(
      new RegExp(`(${escExact}의\\s*)${escExact}`, 'gi'),
      `$1${leaderName}`
    );

    result = result.replace(
      new RegExp(`\\[${escExact}\\]`, 'gi'),
      `[${leaderName}]`
    );

    result = result.replace(
      new RegExp(`${escExact}야(?=[\\s,\\.!?"\u300D\u2026\u201C\u201D]|$)`, 'gi'),
      `${leaderName}야`
    );

    result = result.replace(
      new RegExp(`${escExact}아(?=[\\s,\\.!?"\u300D\u2026\u201C\u201D]|$)`, 'gi'),
      `${leaderName}아`
    );

    result = result.replace(
      new RegExp(`${escExact}(\\s씨)`, 'gi'),
      `${leaderName}$1`
    );

    result = result.replace(
      new RegExp(`(?<=["「])${escExact}(?=에게\\s)`, 'gi'),
      leaderName
    );

    result = result.replace(
      new RegExp(`(?<=,\\s*)${escExact}(?=\\.\\s)`, 'gi'),
      leaderName
    );
  }

  return result;
}

/**
 * V645+V681: 전체 hydration 처리 - "나" 캐릭터, 그룹, 일반 캐릭터 모두 처리
 * V681: 읽을 때 복구 방식 - isGroup:false old share도 raw 멤버 실명 0 보장
 */
export function hydrateStoryWithSpecialHandling(
  templateText: string,
  characterMetadata: CharacterMetadata[],
  nameMap: Record<string, string>
): string {
  let result = templateText;
  const allOriginalMemberNames: string[] = [];

  // === V682 STEP 0: 템플릿에서 각 charKey의 requiredMembers 사전 계산 ===
  const requiredMembersMap: Record<string, number> = {};
  for (const char of characterMetadata) {
    const memberRegex = new RegExp(`\\{\\{${char.charKey}_MEMBER_(\\d+)\\}\\}`, 'g');
    let maxIdx = 0;
    let m: RegExpExecArray | null;
    while ((m = memberRegex.exec(templateText)) !== null) {
      const idx = parseInt(m[1], 10);
      if (idx > maxIdx) maxIdx = idx;
    }
    requiredMembersMap[char.charKey] = maxIdx;
  }

  const processedGroupNames: string[] = [];
  const charGenderMap: Record<string, { gender: string; readerInput: string }> = {};
  const charTeamNameMap: Record<string, string> = {};
  const kpopGroupPersonEntries: Array<{ groupName: string; leaderName: string }> = [];

  for (const char of characterMetadata) {
    const readerInput = nameMap[char.charKey];
    if (!readerInput) continue;

    if (char.isSelfInsert) {
      if (char.actualNameInStory) {
        result = replaceSelfInsertName(result, char.actualNameInStory, readerInput);
      }
      const selfInsertTitlePattern = /나\(([^)]+)\)/g;
      result = result.replace(selfInsertTitlePattern, `나(${readerInput})`);
      const selfInsertTitlePatternEn = /\bme\(([^)]+)\)/gi;
      result = result.replace(selfInsertTitlePatternEn, `me(${readerInput})`);
      continue;
    }

    // === V681: 원본 그룹 감지 (isGroup 여부와 무관) ===
    let originalGroup = char.groupName ? findKpopGroup(char.groupName) : null;
    if (!originalGroup && char.originalName) originalGroup = findKpopGroup(char.originalName);
    if (!originalGroup && char.nameVariations) {
      for (const v of char.nameVariations) {
        originalGroup = findKpopGroup(v);
        if (originalGroup) break;
      }
    }

    const readerGroup = findKpopGroup(readerInput);
    const gender = char.gender === 'female' ? 'female' : 'male';
    charGenderMap[char.charKey] = { gender, readerInput };

    if (originalGroup) {
      processedGroupNames.push(originalGroup.name);
      for (const m of originalGroup.members) {
        allOriginalMemberNames.push(m.name);
        if (m.aliases) allOriginalMemberNames.push(...m.aliases);
      }
    }

    // V682 STEP2(C): K-POP 그룹 입력이면 리더명 추적 (후처리용)
    if (readerGroup) {
      const sortedReaderMembers = [...readerGroup.members].sort((a, b) => a.position - b.position);
      if (sortedReaderMembers.length > 0) {
        kpopGroupPersonEntries.push({ groupName: readerInput, leaderName: sortedReaderMembers[0].name });
      }
    }

    // === PHASE 1: {{CHAR_N}} 그룹명/캐릭터명 플레이스홀더 치환 ===
    // V682 STEP2: 비 K-POP이면 그룹 슬롯에 팀명 사용 (철수 → 철수팀)
    // 조건: reader가 K-POP 아닌데, 멤버 슬롯이 있거나 원본이 K-POP 그룹이면 팀명 적용
    const hasMembers = (requiredMembersMap[char.charKey] || 0) > 0;
    const isNonKpopNeedingTeam = !readerGroup && (hasMembers || !!originalGroup);
    const groupDisplayName = isNonKpopNeedingTeam ? makeTeamName(readerInput) : readerInput;
    charTeamNameMap[char.charKey] = groupDisplayName;
    const charPlaceholderRegex = new RegExp(`\\{\\{${char.charKey}\\}\\}`, 'g');
    result = result.replace(charPlaceholderRegex, groupDisplayName);

    // === PHASE 2: {{CHAR_N_MEMBER_M}} 멤버 플레이스홀더 치환 (V682 개선) ===
    // V682: 템플릿 기반 requiredN 사용 (result 스캔 대신)
    const requiredMemberCount = requiredMembersMap[char.charKey] || 0;
    const sortedOriginalMembers = originalGroup
      ? [...originalGroup.members].sort((a, b) => a.position - b.position)
      : [];
    const targetCount = Math.max(requiredMemberCount, sortedOriginalMembers.length);
    const fullMemberNames: string[] = [];

    if (targetCount > 0) {
      if (readerGroup) {
        const sortedNew = [...readerGroup.members].sort((a, b) => a.position - b.position);
        for (let i = 0; i < Math.min(targetCount, sortedNew.length); i++) {
          fullMemberNames.push(sortedNew[i].name);
        }
      } else {
        // V682: K-POP 그룹이 아닌 경우 → member[1]=readerInput, member[2..N]=익명
        // isGroup 여부와 무관하게 첫 번째 멤버는 readerInput
        fullMemberNames.push(readerInput);
      }

      // 나머지를 ANONYMOUS_NAMES 풀에서 채움 (readerInput 중복 방지)
      const pool = gender === 'female' ? ANONYMOUS_NAMES.female : ANONYMOUS_NAMES.male;
      const usedSet = new Set(fullMemberNames);
      usedSet.add(readerInput);
      let poolIdx = 0;
      while (fullMemberNames.length < targetCount) {
        if (poolIdx < pool.length) {
          const candidate = pool[poolIdx];
          if (!usedSet.has(candidate)) {
            fullMemberNames.push(candidate);
            usedSet.add(candidate);
          }
          poolIdx++;
        } else {
          fullMemberNames.push('멤버' + (fullMemberNames.length + 1));
        }
      }

      // V682: requiredN 기준 for 루프로 멤버 플레이스홀더 치환
      for (let i = 1; i <= requiredMemberCount; i++) {
        const placeholder = `{{${char.charKey}_MEMBER_${i}}}`;
        const escapedPlaceholder = placeholder.replace(/[{}]/g, '\\$&');
        result = result.replace(new RegExp(escapedPlaceholder, 'g'), fullMemberNames[i - 1] || readerInput);
      }
    }

    const memberSlotDetail = requiredMemberCount > 0
      ? fullMemberNames.slice(0, requiredMemberCount).map((n, i) => `M${i + 1}=${n}`).join(',')
      : 'none';
    const usedMembersBefore = char.usedMembers?.length ?? 0;
    console.log(`[V682] charKey=${char.charKey} requiredN=${requiredMemberCount} filledN=${fullMemberNames.length} usedMembersBefore=${usedMembersBefore} isGroup=${!!char.isGroup} readerGroupFound=${!!readerGroup} originalGroup=${originalGroup?.name ?? 'none'} memberSlots=[${memberSlotDetail}]`);

    // === PHASE 3: Raw 멤버 실명 후처리 (isGroup 여부 무관) ===
    if (originalGroup && sortedOriginalMembers.length > 0) {
      const replacements: Array<{ from: string; to: string }> = [];
      for (let i = 0; i < sortedOriginalMembers.length; i++) {
        const member = sortedOriginalMembers[i];
        const newName = fullMemberNames[i] || fullMemberNames[fullMemberNames.length - 1] || readerInput;
        if (member.name !== newName) {
          replacements.push({ from: member.name, to: newName });
        }
        if (member.aliases) {
          for (const alias of member.aliases) {
            if (alias !== newName && alias !== member.name) {
              replacements.push({ from: alias, to: newName });
            }
          }
        }
      }

      // Phase 3: 그룹명 variations 치환 (원본 그룹 aliases)
      // V682 STEP2: 비 K-POP이면 그룹명→팀명으로 치환
      const phase3GroupTarget = charTeamNameMap[char.charKey] || readerInput;
      const groupVariations = getGroupNameVariations(originalGroup.name);
      for (const variation of groupVariations) {
        if (variation !== phase3GroupTarget) {
          replacements.push({ from: variation, to: phase3GroupTarget });
        }
      }

      // V682 (4): 메타데이터 nameVariations도 포함 (Phase 3 안전망)
      if (char.nameVariations) {
        for (const v of char.nameVariations) {
          if (v !== phase3GroupTarget && !groupVariations.includes(v)) {
            replacements.push({ from: v, to: phase3GroupTarget });
          }
        }
      }

      replacements.sort((a, b) => b.from.length - a.from.length);
      for (const { from, to } of replacements) {
        const regex = buildHydrationRegex(from);
        result = result.replace(regex, to);
      }
    } else if (char.originalName && char.originalName !== readerInput) {
      const escapedOriginal = char.originalName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      result = result.replace(new RegExp(escapedOriginal, 'g'), readerInput);
    }
  }

  // === V682 (4): 고아 그룹명 국소 cleanup ===
  // Phase 1/2/3에서 처리되지 않은 K-POP 그룹명만 스캔 (멤버 이름 제외)
  // 성별 기준으로 가장 가까운 charKey의 readerInput으로 치환
  const processedSet = new Set(processedGroupNames);
  const orphanReplacements: Array<{ from: string; to: string }> = [];
  for (const group of KPOP_GROUPS) {
    if (processedSet.has(group.name)) continue;
    const groupGender = group.gender === 'female' ? 'female' : 'male';
    const matchingChar = Object.entries(charGenderMap).find(([, v]) => v.gender === groupGender);
    if (!matchingChar) continue;
    const matchingCharKey = matchingChar[0];
    const targetReaderInput = charTeamNameMap[matchingCharKey] || matchingChar[1].readerInput;

    const groupNameCandidates = [group.name];
    if (group.nameEn) groupNameCandidates.push(group.nameEn);
    for (const alias of group.aliases) groupNameCandidates.push(alias);

    for (const candidate of groupNameCandidates) {
      if (candidate.length < 2) continue;
      const regex = buildHydrationRegex(candidate);
      if (regex.test(result)) {
        orphanReplacements.push({ from: candidate, to: targetReaderInput });
      }
    }
  }
  if (orphanReplacements.length > 0) {
    orphanReplacements.sort((a, b) => b.from.length - a.from.length);
    for (const { from, to } of orphanReplacements) {
      const regex = buildHydrationRegex(from);
      result = result.replace(regex, to);
    }
    console.log(`[V682_ORPHAN] ${orphanReplacements.length} orphan group names cleaned: ${orphanReplacements.slice(0, 5).map(r => '"' + r.from + '"→"' + r.to + '"').join(', ')}`);
  }

  // === PHASE 4: Cross-group 이름 누수 방지 (V681.3) ===
  // LLM이 메타데이터와 다른 그룹명을 사용한 경우 대비
  // 이미 처리된 그룹은 제외하고, 나머지 모든 K-POP 그룹/멤버명 스캔
  //
  // V681.4 가드: Phase 1/2/3이 이미 적용된 텍스트에서는 Phase 4를 skip
  // Phase 4가 치환된 이름(독자 입력값, 익명 이름)을 다시 덮어쓰는 것을 방지
  const readerInputValues = Object.values(nameMap);
  const hasReaderInputInText = readerInputValues.some(v => v && result.includes(v));
  const hasRemainingPlaceholdersForPhase4 = /\{\{CHAR_/.test(result);

  const beforePhase4Len = result.length;
  const beforePhase4GroupCount = (result.match(/그룹/g) || []).length;
  const beforePhase4ReaderCounts = readerInputValues.map(v => ({
    name: v,
    count: v ? (result.match(new RegExp(v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length : 0,
  }));
  const beforePhase4PlaceholderCount = (result.match(/\{\{CHAR_/g) || []).length;

  // V681.4: Phase 4는 현재 위치(Phase 1/2/3 적용 후)에서 절대 실행 불가
  // 치환된 이름(독자 입력값, 익명 이름)을 다시 덮어쓰는 부작용 확정됨
  // cross-group 스캔은 익명화 단계(anonymizeStoryText)에서만 수행
  const phase4Skipped = true;

  if (phase4Skipped) {
    console.log(`[V681.4_GUARD] Phase 4 SKIPPED: readerInput already in text, no remaining placeholders`);
    console.log(`[V681.4_GUARD] before: len=${beforePhase4Len} "그룹"=${beforePhase4GroupCount} placeholders=${beforePhase4PlaceholderCount}`);
    console.log(`[V681.4_GUARD] readerInputs: ${JSON.stringify(beforePhase4ReaderCounts)}`);
  } else {
    const processedGroupNames = characterMetadata
      .filter(c => c.groupName || c.originalName)
      .map(c => c.groupName || c.originalName);
    const crossGroupNames = getAllKpopNamesForScrubbing(processedGroupNames);
    const crossGroupReplacements: Array<{ from: string; to: string }> = [];
    const defaultAnonymousReplacer = '그룹';
    for (const { from } of crossGroupNames) {
      if (from.length < 2) continue;
      const regex = buildHydrationRegex(from);
      if (regex.test(result)) {
        crossGroupReplacements.push({ from, to: defaultAnonymousReplacer });
      }
    }
    if (crossGroupReplacements.length > 0) {
      crossGroupReplacements.sort((a, b) => b.from.length - a.from.length);
      const samples: string[] = [];
      for (const { from, to } of crossGroupReplacements) {
        const regex = buildHydrationRegex(from);
        result = result.replace(regex, to);
        if (samples.length < 5) samples.push(`"${from}"→"${to}"`);
      }
      console.log(`[V681.3] cross-group scrub: ${crossGroupReplacements.length} names replaced`);
      console.log(`[V681.3] samples: ${samples.join(', ')}`);
    }

    const afterPhase4Len = result.length;
    const afterPhase4GroupCount = (result.match(/그룹/g) || []).length;
    const afterPhase4ReaderCounts = readerInputValues.map(v => ({
      name: v,
      count: v ? (result.match(new RegExp(v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length : 0,
    }));
    console.log(`[V681.4_LOG] Phase 4 EXECUTED: before len=${beforePhase4Len} after len=${afterPhase4Len}`);
    console.log(`[V681.4_LOG] "그룹": ${beforePhase4GroupCount}→${afterPhase4GroupCount}, placeholders: ${beforePhase4PlaceholderCount}`);
    console.log(`[V681.4_LOG] readerInputs before: ${JSON.stringify(beforePhase4ReaderCounts)}`);
    console.log(`[V681.4_LOG] readerInputs after: ${JSON.stringify(afterPhase4ReaderCounts)}`);
  }

  result = hydrateWithParticles(result, nameMap);

  const remainingPlaceholders = result.match(/\{\{CHAR_[^}]+\}\}/g) || [];
  if (remainingPlaceholders.length > 0) {
    const unique = [...new Set(remainingPlaceholders)];
    console.warn('[V681] remaining placeholders found, force-cleaning:', unique.slice(0, 10).join(', '));
    result = result.replace(/\{\{CHAR_[^}]+\}\}/g, '');
  }

  // === V682 POST-PROCESS (A): 연속 중복 토큰 제거 ===
  // "철수 철수의 고백" → "철수의 고백"
  result = collapseDuplicateTokens(result);

  // === V682 STEP2 POST-PROCESS (C): K-POP 그룹명→리더명 사람 문맥 교정 ===
  // "SES의 SES가" → "SES의 바다가", "[SES]" → "[바다]", "SES야" → "바다야"
  if (kpopGroupPersonEntries.length > 0) {
    result = fixGroupAsPersonPatterns(result, kpopGroupPersonEntries);
  }

  // === V682 POST-PROCESS (B): 한국어 조사 교정 ===
  // "철수팀과" 등 팀명 포함 조사도 교정, 리더명도 포함
  const allHydratedNames: string[] = [];
  for (const char of characterMetadata) {
    const ri = nameMap[char.charKey];
    if (ri) allHydratedNames.push(ri);
    const teamName = charTeamNameMap[char.charKey];
    if (teamName && teamName !== ri) allHydratedNames.push(teamName);
  }
  for (const entry of kpopGroupPersonEntries) {
    if (!allHydratedNames.includes(entry.leaderName)) allHydratedNames.push(entry.leaderName);
  }
  result = fixPostHydrationParticles(result, allHydratedNames);

  console.log('[V681_VERIFY] remaining_placeholders=' + remainingPlaceholders.length);
  const uniqueOriginalNames = [...new Set(allOriginalMemberNames)];
  let rawNameCount = 0;
  for (const name of uniqueOriginalNames) {
    if (name.length < 2) continue;
    const regex = buildHydrationRegex(name);
    const matches = result.match(regex);
    if (matches) rawNameCount += matches.length;
  }
  console.log('[V681_VERIFY] raw_original_name_count=' + rawNameCount);

  return result;
}
