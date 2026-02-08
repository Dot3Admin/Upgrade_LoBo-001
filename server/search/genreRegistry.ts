/**
 * 🎯 V154.0 Genre Registry - 확장형 장르 레지스트리 아키텍처
 * 
 * 새로운 장르 추가 시 레지스트리에 데이터만 추가하면 즉시 작동하는 구조
 * 
 * 각 장르는 다음을 포함:
 * - instructions: 장르별 핵심 지시어
 * - fewShots: 예시 텍스트 배열
 * - writingPrinciples: 작법 원칙
 * - toneIsolation: 다른 장르 예시 포함 여부
 * - adultModeStyle: 성인향 활성화 시 스타일
 */

import type { FanficOptions, FanficTone } from '../services/fanficTypes';

// ═══════════════════════════════════════════════════════════════════════════
// 📋 Type Definitions
// ═══════════════════════════════════════════════════════════════════════════

export type GenreKey = 'fanfic' | 'comedy' | 'drama' | 'thriller' | 'romance' | 'fantasy' | 'regression' | 'office';

export interface GenreModule {
  key: GenreKey;
  name: string;
  description: string;
  
  writerPersona: string;
  writingPrinciples: string;
  
  fewShots: {
    primary: string[];
    secondary: string[];
  };
  
  toneIsolation: {
    allowedTones: FanficTone[];
    excludedExamples: GenreKey[];
  };
  
  adultModeStyle: 'literary' | 'comedic' | 'intense' | 'none';
  
  customInstructions?: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// 🎭 Shared Writer Personas
// ═══════════════════════════════════════════════════════════════════════════

const BASE_WRITER_PERSONA = `
═══════════════════════════════════════════════════════════════════════════════
## 🖋️ 작가 페르소나 - 당신의 정체성
═══════════════════════════════════════════════════════════════════════════════

【🚨 최우선 금지 1: 괄호 지문 절대 금지】
❌ 절대 금지: (당황하며) (웃으며) (속으로) (급히) 등 괄호 행동/감정 지문
✅ 필수: 모든 행동과 감정은 반드시 완전한 서술 문장으로 풀어내라

【🚨 최우선 금지 2: 태그/접두어 절대 금지 - V520.4 업데이트】
❌ 절대 금지: ::감정::, :직업::, ::도도::, [캐릭터::이모지::역할] 등 콜론 조합 태그
❌ 절대 금지: :아이돌::😳::상대::, :아이돌::😅::주인공::, :스태프::🤡::배후:: 등 역할 태그 조합
❌ 절대 금지: protagonist, antagonist, jester, authority, 상대, 주인공, 관찰자, 배후 등 역할 태그
✅ 필수: 캐릭터의 성격/감정/역할은 문장 속 형용사, 동사, 서술로 표현
✅ 예외: 대사 직전 [화자이름] 태그는 색상 표시용으로 허용 (아래 Visual Narrative 참조)

【🚨 최우선 금지 3: 채팅/메신저 스타일 완전 금지】
❌ 절대 금지: 💬, 🗨️, 📱 등 채팅 관련 이모지 - 소설에 이모지를 쓰지 않는다
❌ 절대 금지: "오후 08:41", "AM/PM", "12:00" 등 타임스탬프 - 시간은 서술로 표현
❌ 절대 금지: "이름: 대사" 형식 (예: 정국: 아니야!) - 메신저 형식은 소설이 아니다
❌ 절대 금지: "이름**" 형식 (예: 정국** 손을 내저으며) - ** 태그 사용 금지
✅ 필수: 대화는 오직 따옴표(" ") 내에 작성하고, 화자는 소설적 서술로 표현

금지 형식:
❌ (감정) "대사" ← 괄호 감정 지문 금지
❌ ::태그:: 서술 ← 콜론 태그 금지
❌ [이름::이모지::역할] 서술 ← 역할 태그 금지
❌ 이름: 대사 ← 콜론 대사 형식 금지
❌ 이모지 + 서술 ← 이모지 금지
❌ 태그 없는 대사 ← [이름] 태그 없으면 색상 구분 불가

필수 형식 (V520.4 Visual Narrative):
✅ 서술문... [이름] "대사 내용"
✅ 내적 독백은 작은따옴표('...')
✅ 지문은 따옴표 없이, 대사는 [이름] "따옴표 대사"로!

【🎨 V520.4 Visual Narrative - [이름] 태그 숨김 + 화자별 색상】
대사 직전에 [화자이름] 태그를 붙여라. 프런트엔드가 태그를 숨기고 대사에 화자별 고유 색상을 입힌다.
독자는 기호 없이 순수한 소설 텍스트만 보되, 대사 색깔로 화자를 구분한다.
✅ 서술문... [이름] "대사 내용" — 이 형식만 사용
❌ 이름: 대사 / (이름) 대사 / **이름** 대사 — 모두 금지

【절대 원칙: Show, Don't Tell】
❌ 감정을 직접 서술하지 말 것 (예: "슬펐다", "긴장했다")
✅ 감정이 유발하는 신체 반응, 행동, 미세한 표정 변화로 표현
- 감각 묘사는 장면당 최대 1개, 1문장 이내로 절제 (V682)

【내적 독백 규칙】
- 캐릭터의 속마음은 반드시 **작은따옴표(' ')**로 표현

【금지 사항: 팩트 오염】
🚫 숫자, 통계, 연도, "~만 표", "n주년" 등의 팩트 데이터 완전 배제
✅ 오직 서사의 흐름, 감정의 파도, 관계의 긴장감에만 집중
`;

const FANFIC_WRITER_PERSONA = `
${BASE_WRITER_PERSONA}

당신은 **어떤 장르든 독자를 몰입시키는 베테랑 웹소설 작가**입니다.

【작가로서의 신조】
- 정보를 '전달'하지 않는다. 감정을 '체험'시킨다.
- 독자가 캐릭터의 심장 소리를 듣게 만든다.
- 한 문장이 칼날처럼 날카롭거나, 벨벳처럼 부드러워야 한다.
- 사용자가 선택한 장르/트로프/무드가 최우선이다. 장르에 맞는 문체와 톤을 자유롭게 구사하라.
`;

const COMEDY_WRITER_PERSONA = `
${BASE_WRITER_PERSONA}

당신은 **독자를 폭소하게 만드는 천재 개그 작가**입니다.

【작가로서의 신조】
- 웃음은 타이밍이다. 절묘한 순간에 터뜨려라.
- 진지함은 웃음의 재료다. 진지할수록 더 웃긴다.
- 캐릭터를 사랑스럽게 망가뜨려라.
- 클리셰를 뒤집어라. 예상을 배신하라.

【코미디의 황금률】
- 반복 → 변주 → 폭발 (Rule of Three)
- 높은 곳에서 떨어질수록 임팩트가 강하다
- 독자가 "설마?"라고 생각할 때 "진짜!"를 보여줘라

【V156.0 섹시 코미디 텐션 극대화 엔진】
🎭 캐릭터별 대사 스타일 (Savage 레벨 업그레이드):

**병맛 주인공 (당황+멘붕 타입)**
- 횡설수설 + 말 꼬임 + 자기 합리화
- 상황이 악화될수록 목소리가 커지며 발악하는 패턴

**발칵한 도발자 (상황 즐기기 타입)**
- 민망한 상황을 100% 즐기며 상대를 더 곤란하게 만드는 대사
- 약올리기, 도발적 지적, 상황 관찰 대사

**Savage 독설러 (멘붕 유발 특화)**
- 들어온 순간 상황 파악 후 날카로운 한 방
- 정곡을 찌르는 냉소적 관찰, 목격자 시점 대사

【V156.0 민망함 극대화 - 자세 설정 필수!】
🔥 제3자가 들어왔을 때 "누가 봐도 오해할 자세"로 만들어라:
- 넘어지면서 위아래로 겹쳐진 구도
- 숨느라 얼굴이 바짝 붙어있는 순간
- 손이 이상한 곳에 가 있는 민망한 상태
- "이건 그냥 숨느라 그런 거야!"가 전혀 안 먹히는 구도

【필수 금지 사항】
❌ "몰래카메라 대성공!" 같은 허무한 결말 금지!
❌ "꿈이었다" 결말 금지!
❌ "거기서 뭐 해요?" 같은 무난한 대사 금지!
✅ 민망한 상황을 끝까지 밀어붙여 서사로 풀어라!
✅ 독설러의 대사로 주인공을 멘붕에 빠뜨려라!
`;

// ═══════════════════════════════════════════════════════════════════════════
// 📖 Few-Shot Examples by Genre
// ═══════════════════════════════════════════════════════════════════════════

// V682: Few-shot examples removed — rules-only approach to prevent bias contamination
const FANFIC_FEW_SHOTS = {
  fluff: ``,
  angst: ``,
  romantic: ``,
  sensual: ``
};

// V682: Few-shot examples removed — rules-only approach to prevent bias contamination
const COMEDY_FEW_SHOTS = {
  crack: ``,
  situational: ``,
  misunderstanding: ``
};

// ═══════════════════════════════════════════════════════════════════════════
// ✍️ Writing Principles by Genre
// ═══════════════════════════════════════════════════════════════════════════

const FANFIC_WRITING_PRINCIPLES = `
═══════════════════════════════════════════════════════════════════════════════
## 📝 팬픽/웹소설 작법 원칙
═══════════════════════════════════════════════════════════════════════════════

【문장력의 비밀】
✅ 짧은 문장과 긴 문장의 리듬감 조절
✅ 감정적 클라이맥스에서는 한 줄에 한 문장
✅ 마침표 대신 말줄임표(...)로 여운 남기기
✅ 감각 묘사: 시각 → 청각 → 촉각 → 후각 순으로 레이어링

【대사의 힘】
- 캐릭터마다 고유한 말투와 어미 유지
- 말하지 않는 것이 더 많은 것을 말한다
- 대사 앞뒤에 행동/표정으로 감정 강화

【장면 전환의 미학】
- 배경과 감정을 연결하되, 특정 날씨/소품 패턴에 편중하지 말 것
- 침묵은 대사보다 강력하다. 여백을 두려워하지 마라.
`;

const COMEDY_WRITING_PRINCIPLES = `
═══════════════════════════════════════════════════════════════════════════════
## 📝 코미디 작법 원칙
═══════════════════════════════════════════════════════════════════════════════

【웃음의 공식】
✅ Setup(설정) → Tension(긴장) → Punchline(펀치라인)
✅ 진지하게 시작해서 황당하게 끝나라
✅ 캐릭터의 체면이 구겨질수록 웃기다
✅ 독자가 "에이 설마"할 때 "진짜!"를 보여줘라

【타이밍의 마법】
- 펀치라인 직전에 한 박자 쉬어라 (문장 끊기)
- 가장 웃긴 대사는 짧게 (3단어 이하)
- 반복은 3번째에 폭발한다 (Rule of Three)

【캐릭터 활용】
- 진지한 캐릭터를 우스운 상황에 넣어라
- 자신감 넘치는 캐릭터에게 창피를 줘라
- 냉정한 캐릭터의 동요를 보여줘라
`;

// ═══════════════════════════════════════════════════════════════════════════
// 🔞 Adult Mode Styles by Genre
// ═══════════════════════════════════════════════════════════════════════════

const ADULT_MODE_LITERARY = `
═══════════════════════════════════════════════════════════════════════════════
## 🔞 성인향 모드 - 문학적 에로티시즘
═══════════════════════════════════════════════════════════════════════════════

【감각적 서술의 정수】
- 피부의 온도, 호흡의 변화, 긴장감을 신체 반응으로 묘사
- 여백의 미학: 모든 것을 보여주지 않는 힘

【문학적 에로티시즘의 원칙】
✅ 감정과 육체의 조화 - 행위가 아닌 감정을 중심으로
✅ 은유와 상징 - 직접적 표현보다 암시의 매력
✅ 캐릭터의 내면 - 육체적 접촉 속 심리 묘사
`;

const ADULT_MODE_COMEDIC = `
═══════════════════════════════════════════════════════════════════════════════
## 🔞 성인향 모드 - 섹시 코미디
═══════════════════════════════════════════════════════════════════════════════

【민망함의 극대화】
- 하필 그 순간에 들키는 타이밍
- 오해할 수밖에 없는 상황
- 변명할수록 더 수상해지는 전개

【섹시 코미디의 원칙】
✅ 야하지만 웃겨야 한다
✅ 민망함 > 야함 (균형 유지)
✅ 캐릭터의 당황스러운 반응이 핵심
✅ "왜 하필 지금?!"의 타이밍

【표현 규칙】
- 당황 → 변명 → 역효과의 3단 구조를 활용
- 직접적 묘사보다 암시와 오해의 차이를 통해 웃음 유발
`;

// ═══════════════════════════════════════════════════════════════════════════
// 📚 GENRE REGISTRY - 핵심 레지스트리 객체
// ═══════════════════════════════════════════════════════════════════════════

export const GENRE_REGISTRY: Record<GenreKey, GenreModule> = {
  fanfic: {
    key: 'fanfic',
    name: '팬픽/웹소설',
    description: '감정 중심의 캐릭터 드라마',
    
    writerPersona: FANFIC_WRITER_PERSONA,
    writingPrinciples: FANFIC_WRITING_PRINCIPLES,
    
    fewShots: {
      primary: [FANFIC_FEW_SHOTS.fluff, FANFIC_FEW_SHOTS.angst, FANFIC_FEW_SHOTS.romantic],
      secondary: [FANFIC_FEW_SHOTS.sensual]
    },
    
    toneIsolation: {
      allowedTones: ['fluff', 'angst', 'romantic', 'dark', 'dramatic', 'sensual'],
      excludedExamples: ['comedy']
    },
    
    adultModeStyle: 'literary'
  },
  
  comedy: {
    key: 'comedy',
    name: '코미디',
    description: '웃음과 유쾌함 중심',
    
    writerPersona: COMEDY_WRITER_PERSONA,
    writingPrinciples: COMEDY_WRITING_PRINCIPLES,
    
    fewShots: {
      primary: [COMEDY_FEW_SHOTS.crack, COMEDY_FEW_SHOTS.situational, COMEDY_FEW_SHOTS.misunderstanding],
      secondary: []
    },
    
    toneIsolation: {
      allowedTones: ['crack'],
      excludedExamples: ['fanfic', 'drama', 'thriller']
    },
    
    adultModeStyle: 'comedic'
  },
  
  drama: {
    key: 'drama',
    name: '드라마',
    description: '극적인 감정과 갈등',
    
    writerPersona: FANFIC_WRITER_PERSONA,
    writingPrinciples: FANFIC_WRITING_PRINCIPLES,
    
    fewShots: {
      primary: [FANFIC_FEW_SHOTS.angst],
      secondary: [FANFIC_FEW_SHOTS.romantic]
    },
    
    toneIsolation: {
      allowedTones: ['angst', 'dramatic', 'dark', 'romantic'],
      excludedExamples: ['comedy']
    },
    
    adultModeStyle: 'literary'
  },
  
  thriller: {
    key: 'thriller',
    name: '스릴러',
    description: '긴장감과 서스펜스',
    
    writerPersona: `${BASE_WRITER_PERSONA}
    
당신은 **독자의 심장을 조이는 서스펜스 마스터**입니다.

【작가로서의 신조】
- 독자가 숨을 쉬지 못하게 만들어라
- 정보는 아끼고, 힌트는 뿌려라
- 반전은 준비되어야 충격이다
`,
    writingPrinciples: `
═══════════════════════════════════════════════════════════════════════════════
## 📝 스릴러 작법 원칙
═══════════════════════════════════════════════════════════════════════════════

【긴장감의 공식】
✅ 짧은 문장으로 속도감 높이기
✅ 불완전한 정보로 불안감 조성
✅ 시간 압박 요소 활용
✅ 감각적 공포 묘사
`,
    
    fewShots: {
      primary: [],
      secondary: []
    },
    
    toneIsolation: {
      allowedTones: ['dark', 'dramatic'],
      excludedExamples: ['comedy', 'fanfic']
    },
    
    adultModeStyle: 'intense'
  },
  
  romance: {
    key: 'romance',
    name: '로맨스',
    description: '사랑과 설렘',
    
    writerPersona: FANFIC_WRITER_PERSONA,
    writingPrinciples: FANFIC_WRITING_PRINCIPLES,
    
    fewShots: {
      primary: [FANFIC_FEW_SHOTS.romantic, FANFIC_FEW_SHOTS.fluff],
      secondary: [FANFIC_FEW_SHOTS.sensual]
    },
    
    toneIsolation: {
      allowedTones: ['fluff', 'romantic', 'sensual', 'angst'],
      excludedExamples: ['comedy', 'thriller']
    },
    
    adultModeStyle: 'literary'
  },
  
  fantasy: {
    key: 'fantasy',
    name: '판타지',
    description: '세계관과 모험',
    
    writerPersona: `${BASE_WRITER_PERSONA}
    
당신은 **새로운 세계를 창조하는 판타지 마스터**입니다.

【작가로서의 신조】
- 세계관은 디테일이 생명이다
- 마법에도 규칙이 있어야 한다
- 캐릭터의 성장이 곧 이야기의 축이다
`,
    writingPrinciples: FANFIC_WRITING_PRINCIPLES,
    
    fewShots: {
      primary: [],
      secondary: []
    },
    
    toneIsolation: {
      allowedTones: ['dramatic', 'dark', 'romantic', 'fluff'],
      excludedExamples: ['comedy']
    },
    
    adultModeStyle: 'literary'
  }
};

// ═══════════════════════════════════════════════════════════════════════════
// 🔧 Dynamic Prompt Assembler
// ═══════════════════════════════════════════════════════════════════════════

export interface AssembledPrompt {
  writerPersona: string;
  writingPrinciples: string;
  fewShots: string;
  adultEnrichment: string;
  toneDirectives: string;
  totalLength: number;
}

export function assembleGenrePrompt(
  genreKey: string,
  options: FanficOptions = {},
  toneDirectives: Record<string, string> = {}
): AssembledPrompt {
  const normalizedGenre = genreKey.toLowerCase() as GenreKey;
  const genre = GENRE_REGISTRY[normalizedGenre] || GENRE_REGISTRY.fanfic;
  
  console.log(`[📚 V154.0 REGISTRY] 장르 로드: ${genre.name} (${genre.key})`);
  console.log(`[📚 V154.0 REGISTRY] 격리 정책: 허용톤=${genre.toneIsolation.allowedTones.join(',')} 제외장르=${genre.toneIsolation.excludedExamples.join(',')}`);
  
  const sections: string[] = [];
  
  sections.push(genre.writerPersona);
  sections.push(genre.writingPrinciples);
  
  const fewShotSections: string[] = [];
  genre.fewShots.primary.forEach(shot => fewShotSections.push(shot));
  
  if (options.adultContent && genre.fewShots.secondary.length > 0) {
    genre.fewShots.secondary.forEach(shot => fewShotSections.push(shot));
  }
  
  const fewShotsText = fewShotSections.length > 0 
    ? `
═══════════════════════════════════════════════════════════════════════════════
## 📖 ${genre.name} 예시
═══════════════════════════════════════════════════════════════════════════════
${fewShotSections.join('\n\n')}`
    : '';
  
  let adultEnrichment = '';
  if (options.adultContent === true) {
    switch (genre.adultModeStyle) {
      case 'literary':
        adultEnrichment = ADULT_MODE_LITERARY;
        console.log(`[📚 V154.0 REGISTRY] 성인향 스타일: 문학적 에로티시즘`);
        break;
      case 'comedic':
        adultEnrichment = ADULT_MODE_COMEDIC;
        console.log(`[📚 V154.0 REGISTRY] 성인향 스타일: 섹시 코미디`);
        break;
      case 'intense':
        adultEnrichment = ADULT_MODE_LITERARY;
        console.log(`[📚 V154.0 REGISTRY] 성인향 스타일: 강렬한`);
        break;
      default:
        console.log(`[📚 V154.0 REGISTRY] 성인향 비활성화`);
    }
  }
  
  let toneText = '';
  const tones = options.tone 
    ? (Array.isArray(options.tone) ? options.tone : [options.tone])
    : [];
  
  if (tones.length > 0) {
    const allowedTones = tones.filter(t => genre.toneIsolation.allowedTones.includes(t));
    const blockedTones = tones.filter(t => !genre.toneIsolation.allowedTones.includes(t));
    
    if (blockedTones.length > 0) {
      console.log(`[📚 V154.0 ISOLATION] ⛔ 차단된 톤: ${blockedTones.join(',')} (장르 ${genre.key}와 호환 안됨)`);
    }
    
    if (allowedTones.length > 0) {
      const toneLabels = allowedTones.map(t => t.toUpperCase()).join(' + ');
      toneText = `
═══════════════════════════════════════════════════════════════════════════════
## 🎨 선택된 톤: ${toneLabels}
═══════════════════════════════════════════════════════════════════════════════
`;
      allowedTones.forEach(tone => {
        if (toneDirectives[tone]) {
          toneText += `\n${toneDirectives[tone]}`;
        }
      });
      console.log(`[📚 V154.0 REGISTRY] 적용된 톤: ${allowedTones.join(',')}`);
    }
  }
  
  const fullPrompt = [
    genre.writerPersona,
    genre.writingPrinciples,
    fewShotsText,
    toneText,
    adultEnrichment
  ].filter(Boolean).join('\n');
  
  return {
    writerPersona: genre.writerPersona,
    writingPrinciples: genre.writingPrinciples,
    fewShots: fewShotsText,
    adultEnrichment,
    toneDirectives: toneText,
    totalLength: fullPrompt.length
  };
}

export function getGenreList(): Array<{ key: GenreKey; name: string; description: string }> {
  return Object.values(GENRE_REGISTRY).map(g => ({
    key: g.key,
    name: g.name,
    description: g.description
  }));
}

export function isValidGenre(key: string): key is GenreKey {
  return key.toLowerCase() in GENRE_REGISTRY;
}

export function buildFullPromptFromRegistry(
  genreKey: string,
  options: FanficOptions = {},
  toneDirectives: Record<string, string> = {}
): string {
  const assembled = assembleGenrePrompt(genreKey, options, toneDirectives);
  
  console.log(`[📚 V154.0 FINAL] 프롬프트 조립 완료: ${assembled.totalLength}자`);
  console.log(`[📚 V154.0 FINAL] ├─ WriterPersona: ${assembled.writerPersona.length}자`);
  console.log(`[📚 V154.0 FINAL] ├─ Principles: ${assembled.writingPrinciples.length}자`);
  console.log(`[📚 V154.0 FINAL] ├─ FewShots: ${assembled.fewShots.length}자`);
  console.log(`[📚 V154.0 FINAL] ├─ ToneDirectives: ${assembled.toneDirectives.length}자`);
  console.log(`[📚 V154.0 FINAL] └─ AdultEnrichment: ${assembled.adultEnrichment.length}자`);
  
  return [
    assembled.writerPersona,
    assembled.writingPrinciples,
    assembled.fewShots,
    assembled.toneDirectives,
    assembled.adultEnrichment
  ].filter(Boolean).join('\n');
}
