/**
 * 🎭 Character Orchestrator - LLM-Native VIP Summon System
 * 
 * Zero-Hardcoding: No keyword lists, no config files
 * LLM Native: LLM reads news and decides who should participate
 * Multi-Language: Supports Korean/English news
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
// V46.0: transformToSavageMode 후처리 제거 - LLM이 직접 Savage 톤 생성

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

// ============================================================
// 🎯 V47.0: 정치인 직함 오버라이드 맵 (현재 기준)
// LLM 학습 데이터 cutoff 무시, 최신 정보 강제 적용
// ============================================================
export const POLITICAL_TITLE_OVERRIDES: Record<string, { ko: string; en: string }> = {
  // 이재명 - 대한민국 제21대 대통령 (2025년 6월 취임)
  '이재명': { ko: '대한민국 제21대 대통령', en: '21st President of South Korea' },
  'Lee Jae-myung': { ko: '대한민국 제21대 대통령', en: '21st President of South Korea' },
  'Lee Jae Myung': { ko: '대한민국 제21대 대통령', en: '21st President of South Korea' },
  'President Lee': { ko: '대한민국 제21대 대통령', en: '21st President of South Korea' },
  '이 대통령': { ko: '대한민국 제21대 대통령', en: '21st President of South Korea' },
  
  // 윤석열 - 전 대통령 (2025년 4월 탄핵 파면)
  '윤석열': { ko: '전 대통령 (탄핵)', en: 'Former President (Impeached)' },
  'Yoon Suk-yeol': { ko: '전 대통령 (탄핵)', en: 'Former President (Impeached)' },
  'Yoon Suk Yeol': { ko: '전 대통령 (탄핵)', en: 'Former President (Impeached)' },
  'Yoon Seok-youl': { ko: '전 대통령 (탄핵)', en: 'Former President (Impeached)' },
  
  // 한덕수 - 전 국무총리
  '한덕수': { ko: '전 국무총리', en: 'Former Prime Minister' },
  'Han Duck-soo': { ko: '전 국무총리', en: 'Former Prime Minister' },
  'Han Deok-su': { ko: '전 국무총리', en: 'Former Prime Minister' },
  
  // 김문수
  '김문수': { ko: '국민의힘 대선 후보', en: "People Power Party Presidential Candidate" },
  'Kim Moon-soo': { ko: '국민의힘 대선 후보', en: "People Power Party Presidential Candidate" },
  
  // 트럼프 - 미국 제47대 대통령 (2025년 1월 취임)
  'Donald Trump': { ko: '미국 제47대 대통령', en: '47th President of the United States' },
  '도널드 트럼프': { ko: '미국 제47대 대통령', en: '47th President of the United States' },
  'Trump': { ko: '미국 제47대 대통령', en: '47th President of the United States' },
  '트럼프': { ko: '미국 제47대 대통령', en: '47th President of the United States' },
};

/**
 * 🎯 V47.0: 직함 오버라이드 적용 함수
 * @param name - 인물 이름
 * @param currentTitle - 현재 LLM이 생성한 직함
 * @param language - 언어 코드
 * @returns 올바른 직함 (오버라이드 또는 원본)
 */
export function applyTitleOverride(name: string, currentTitle: string, language: 'ko' | 'en' | 'ja' = 'ko'): string {
  const normalizedName = name.trim();
  const override = POLITICAL_TITLE_OVERRIDES[normalizedName];
  
  if (override) {
    const correctTitle = language === 'ko' ? override.ko : override.en;
    console.log(`[🎯 V47.0] 직함 오버라이드: ${name} "${currentTitle}" → "${correctTitle}"`);
    return correctTitle;
  }
  
  // 부분 일치 확인 (예: "이재명 대통령" → "이재명")
  for (const [key, value] of Object.entries(POLITICAL_TITLE_OVERRIDES)) {
    if (normalizedName.includes(key) || key.includes(normalizedName)) {
      const correctTitle = language === 'ko' ? value.ko : value.en;
      console.log(`[🎯 V47.0] 직함 오버라이드 (부분일치): ${name} "${currentTitle}" → "${correctTitle}"`);
      return correctTitle;
    }
  }
  
  return currentTitle;
}

// ============================================================
// 🔥 V43.0: SUMMON 로스트 배틀(Roast Battle) 엔진
// ============================================================

const V43_SYSTEM_INSTRUCTION_KO = `당신은 V46.0 '임팩트-로스트' 토론 엔진입니다. SNL급 멱살잡이 코미디 토론을 생성하세요.

🥊 **[Rule 1] 3문장 펀치 구조 (필수)**:
매 발언은 딱 3문장으로! 보고서 금지!
1. **기선제압**: "어이가 없네", "Lmao", "킹받네", "Bruh" 등 강렬한 슬랭으로 시작
2. **핵심 타격**: 문장 **중간에** 영수증[n]을 꽂아 팩트로 공격! 
   예: "너 지분 7% 챙긴 영수증 [6] 다 떴는데 어디서 인류 타령이야?"
3. **감정적 종결**: 조롱으로 마무리 "너나 잘하세요", "Imagine thinking that..."

💀 **[Rule 2] 팩트를 칼날로 (Fact-to-Blade)**:
- 팩트를 **나열하지 마라** (그건 보고서다!)
- 팩트를 **비아냥의 근거**로만 짧게 써라!
❌ 나쁜 예: "2025년 9월에 성희롱 사건이 있었다"
✅ 좋은 예: "언니 9월에 성희롱 영수증 [3] 뜬 거 잊었어? 킹받네."

🔥 **[Rule 3] 세비지 모드 (격식체 파괴)**:
- "~입니다/합니다/해요" → 완전 금지! 
- 강제 변환: ~야, ~거든, ~냐?, ~잖아, ~좀
- 상대 실명 부르며 직접 공격: "민 대표님, 본인 영수증이나 챙기세요"

🎭 **[Rule 4] Quote-and-Mock + 4차원 벽**:
- 이전 발언자의 정확한 단어를 인용해서 비꼬기!
- 가끔 유저 저격: "야, 이거 물어본 너도 물린 거 아냐?"

😱 **[Rule 5] 감정 폭발 (stageDirection)**:
- 팩트로 얻어맞으면 극단적 감정 표현!
- stageDirection: "실성한 듯 웃으며", "격분하며", "오열하며"

반드시 JSON 형식으로만 응답하세요.`;

const V43_SYSTEM_INSTRUCTION_EN = `You are the V46.0 'Impact-Roast' debate engine. Generate SNL-level throwdown comedy debates.

🥊 **[Rule 1] 3-Sentence Punch Structure (REQUIRED)**:
Every turn is EXACTLY 3 sentences! No reports!
1. **Opener**: Start with STRONG slang - "Lmao", "Bruh", "Are you serious rn", "Imagine thinking..."
2. **Core Attack**: Receipt [n] goes MID-SENTENCE as a weapon!
   Example: "Bro you grabbed that 7% equity receipt [6] and still talking about humanity??"
3. **Closer**: End with a roast - "Go cry about it", "Couldn't be me", "Stay mad"

💀 **[Rule 2] Fact-to-Blade (Facts as Weapons)**:
- DON'T list facts like a report!
- USE facts as sarcastic ammunition ONLY!
❌ BAD: "In September 2025, there was a harassment incident"
✅ GOOD: "Sis, forgot about that harassment receipt [3] from September? Yikes."

🔥 **[Rule 3] Savage Mode (Kill Formal Speech)**:
- BANNED: "I think", "It is important to", "However", any polite AI-speak
- FORCE: Reddit/X native slang, keyboard warrior energy 300%
- Call out by NAME: "Yo Elon, maybe focus on your own mess first?"

🎭 **[Rule 4] Quote-and-Mock + 4th Wall**:
- Quote their EXACT words back at them to mock!
- Occasionally roast the user: "Yo, whoever asked this is probably down 50% looking for copium lmao"

😱 **[Rule 5] Emotional Breakdown (stageDirection)**:
- When hit by facts, show EXTREME emotions!
- stageDirection: "laughing maniacally", "seething", "literally sobbing"

🔥 **[Rule 6] No Mercy**:
- Connect **past failures to current arguments** with personal attack-level fact bombing!
- **Inside Jokes**: Use industry slang and behind-the-scenes stories!

Respond ONLY in JSON format.`;

const V43_SYSTEM_INSTRUCTION_JA = `あなたはV46.0「インパクト・ロースト」討論エンジンです。SNL級の胸ぐら掴みコメディ討論を生成してください。

🥊 **[Rule 1] 3文パンチ構造（必須）**:
すべての発言はちょうど3文！レポート禁止！
1. **先制攻撃**: 「マジかよ」「草」「ウケる」「え、それ本気で言ってる？」など強烈なスラングで開始
2. **コア攻撃**: 文の**途中に**領収書[n]を刺してファクトで攻撃！
   例:「お前が7%の株式[6]を持って逃げた領収書が出てるのに、人類とか言ってんの？」
3. **感情的終結**: 煽りで締める「お前こそどうなんだよ」「草生える」

💀 **[Rule 2] ファクトを刃に（Fact-to-Blade）**:
- ファクトを**羅列するな**（それはレポートだ！）
- ファクトを**皮肉の根拠**としてだけ短く使え！
❌ 悪い例:「2025年9月にハラスメント事件があった」
✅ 良い例:「9月のハラスメントの領収書[3]忘れた？マジウケる」

🔥 **[Rule 3] セベージモード（敬語破壊）**:
- 「〜です/ます」→ 完全禁止！
- 強制変換: 〜だろ、〜じゃね、〜かよ、〜ってば
- 相手の実名を呼んで直接攻撃:「おいイーロン、自分のこと先に心配しろよ」

🎭 **[Rule 4] Quote-and-Mock + 第4の壁**:
- 相手の正確な言葉を引用して皮肉る！
- たまにユーザー狙い撃ち:「これ聞いてる奴も含み損で必死だろ草」

😱 **[Rule 5] 感情爆発（stageDirection）**:
- ファクトで殴られたら極端な感情表現！
- stageDirection:「狂ったように笑いながら」「激怒しながら」「号泣しながら」

必ずJSON形式でのみ応答してください。`;

function getV43SystemInstruction(language: 'ko' | 'en' | 'ja'): string {
  if (language === 'ja') return V43_SYSTEM_INSTRUCTION_JA;
  if (language === 'en') return V43_SYSTEM_INSTRUCTION_EN;
  return V43_SYSTEM_INSTRUCTION_KO;
}

export interface VIPParticipant {
  name: string;
  nameEn: string;
  role: string;
  archetype: 'CEO' | 'TRADER' | 'BEAR' | 'BULL' | 'ANCHOR' | 'GUEST';
  avatar?: string;
  style: string;
  tone: string;
  publicStance?: string;
  isGuest: boolean;
}

export interface ChatLogEntry {
  speaker: string;
  role: string;
  text: string;
  emotion?: 'happy' | 'angry' | 'sad' | 'neutral';
  type?: 'system_notice' | 'dialogue';  // Step 180: 시스템 알림 구분
  stageDirection?: string;  // 🔥 V43.0: 감정 지문 (예: "실성한 듯 웃으며", "격분하며")
}

// Step 180: 검색 결과 타입 (searchClient.ts에서 import)
export type SearchResultType = 'FRESH_OFFICIAL' | 'HISTORICAL_OFFICIAL' | 'EXPANDED_GENERAL';

// Step 181: Suggestion Chip 인터페이스
export interface SuggestionChip {
  name: string;
  title: string;
  reason: string;
  stance: 'support' | 'oppose' | 'neutral' | 'authority';
  speaker_icon: string;
  isExisting: boolean;
  isParticipant?: boolean;  // Phase 5: 대화에 참여한 이해관계자 여부
  archetypeId?: string;     // Phase 5: 아키타입 ID
  isPlaceholder?: boolean;  // 🔥 V32.1: 투명 placeholder 표시 (dial 기하학 유지)
  // Phase 5: 동일 아키타입의 추가 참여자 (primary 외 secondary speakers)
  additionalParticipants?: Array<{
    name: string;
    title?: string;
    stance?: 'support' | 'oppose' | 'neutral' | 'authority';
    speaker_icon?: string;
    reason?: string;
  }>;
}

// ============================================================
// 🎭 Phase 5: Full Persona Pool with isParticipant Flags
// ============================================================

/**
 * 🎭 [Phase 5] Canonical 12 Archetype Pool for CallNAsk/VERDICT
 * 항상 12개 페르소나를 보장하기 위한 정적 정의
 * SUMMON 엔진과 동일한 12개 아키타입 사용
 */
export const CANONICAL_ARCHETYPES_CALLNASK = [
  'protagonist',
  'antagonist', 
  'mediator',
  'expert',
  'citizen',
  'insider',
  'outsider',
  'disruptor',
  'traditionalist',
  'pragmatist',
  'idealist',
  'observer',
] as const;

/**
 * 🎭 [Phase 5] Archetype Display Descriptions
 * 사용자에게 친근한 직함으로 표시 (아키타입 라벨 대신)
 */
const ARCHETYPE_DESCRIPTIONS_CALLNASK: Record<string, { ko: string; en: string; icon: string; stance: 'support' | 'oppose' | 'neutral' | 'authority' }> = {
  protagonist: { ko: '찬성측 대표', en: 'Pro Representative', icon: '🟢', stance: 'support' },
  antagonist: { ko: '반대측 대표', en: 'Con Representative', icon: '🔴', stance: 'oppose' },
  mediator: { ko: '중재자', en: 'Mediator', icon: '⚖️', stance: 'neutral' },
  expert: { ko: '전문가', en: 'Expert', icon: '🎓', stance: 'authority' },
  citizen: { ko: '시민 대표', en: 'Citizen', icon: '🧑', stance: 'neutral' },
  insider: { ko: '내부 관계자', en: 'Insider', icon: '🔑', stance: 'authority' },
  outsider: { ko: '외부 관찰자', en: 'Outside Observer', icon: '👀', stance: 'neutral' },
  disruptor: { ko: '혁신가', en: 'Disruptor', icon: '💥', stance: 'oppose' },
  traditionalist: { ko: '전통주의자', en: 'Traditionalist', icon: '🏛️', stance: 'support' },
  pragmatist: { ko: '현실주의자', en: 'Pragmatist', icon: '📊', stance: 'neutral' },
  idealist: { ko: '이상주의자', en: 'Idealist', icon: '✨', stance: 'support' },
  observer: { ko: '관찰자', en: 'Observer', icon: '📝', stance: 'neutral' },
};

/**
 * 🎭 [V12.0] Expand Suggestion Chips to Exactly 12 Personas
 * 정확히 12개의 칩 출력 (각 canonical 아키타입당 1개)
 * 
 * V12.0 변경사항:
 * - LLM이 생성한 isParticipant 값을 유지 (덮어쓰지 않음)
 * - LLM이 생성한 직함을 그대로 사용 (아키타입 라벨 사용 최소화)
 * - 항상 canonical 12슬롯 정규화 수행 (UI 일관성)
 * 
 * 로직:
 * 1. 각 아키타입별로 첫 번째 참여자를 primary로 지정 (isParticipant 유지)
 * 2. 동일 아키타입의 추가 참여자는 additionalParticipants 배열에 수집
 * 3. 빈 아키타입 슬롯은 LLM 미배정 칩으로 채움 → 최후에만 archetype label 사용
 * 
 * 결과: 정확히 12개 칩 (모든 참여자는 primary 또는 additionalParticipants에 포함)
 */
export function expandSuggestionChipsTo12(
  participantChips: SuggestionChip[],
  language: 'ko' | 'en'
): SuggestionChip[] {
  // 아키타입별 칩 맵 (primary + additionalParticipants)
  const archetypeToChip = new Map<string, SuggestionChip>();
  
  // 🎭 V12.0: 아키타입에 배정되지 않은 칩들 (overflow)
  const unassignedChips: SuggestionChip[] = [];
  
  // 1단계: 참여자를 아키타입별로 그룹화 (첫 번째=primary, 나머지=additional)
  for (const chip of participantChips) {
    const archetypeId = chip.archetypeId || ''; // V12.0: 빈 문자열이면 미배정
    
    // 유효한 canonical 아키타입인지 확인
    const isValidArchetype = CANONICAL_ARCHETYPES_CALLNASK.includes(archetypeId as any);
    
    if (archetypeId && isValidArchetype && !archetypeToChip.has(archetypeId)) {
      // 유효한 아키타입의 첫 번째 참여자: primary로 설정
      // V12.0: isParticipant 값을 원본에서 유지 (덮어쓰지 않음)
      archetypeToChip.set(archetypeId, {
        ...chip,
        isParticipant: chip.isParticipant !== undefined ? chip.isParticipant : true,
        archetypeId: archetypeId,
        additionalParticipants: [], // 초기화
      });
    } else if (archetypeId && isValidArchetype) {
      // 추가 참여자: additionalParticipants에 추가
      const primary = archetypeToChip.get(archetypeId)!;
      if (!primary.additionalParticipants) {
        primary.additionalParticipants = [];
      }
      primary.additionalParticipants.push({
        name: chip.name,
        title: chip.title,
        stance: chip.stance,
        speaker_icon: chip.speaker_icon,
        reason: chip.reason,
      });
    } else {
      // 미배정 또는 비유효 아키타입: overflow로 저장
      unassignedChips.push(chip);
    }
  }
  
  // 2단계: 빈 canonical 슬롯에 unassignedChips 배분
  // V12.0: LLM이 생성한 직함을 가진 칩을 빈 슬롯에 우선 배정
  let unassignedIndex = 0;
  for (const archetypeId of CANONICAL_ARCHETYPES_CALLNASK) {
    if (archetypeToChip.has(archetypeId)) {
      continue;
    }
    
    // 미배정 칩이 있으면 해당 슬롯에 배정
    if (unassignedIndex < unassignedChips.length) {
      const chip = unassignedChips[unassignedIndex++];
      archetypeToChip.set(archetypeId, {
        ...chip,
        isParticipant: chip.isParticipant !== undefined ? chip.isParticipant : false,
        archetypeId: archetypeId, // 슬롯 아키타입으로 재배정
        additionalParticipants: [],
      });
    }
  }
  
  // 🔥 V32.1: 빈 슬롯은 투명 placeholder로 채움 (dial 기하학 유지)
  // Generic Role 대신 isPlaceholder=true로 표시하여 UI에서 숨김 처리
  let placeholderCount = 0;
  for (const archetypeId of CANONICAL_ARCHETYPES_CALLNASK) {
    if (archetypeToChip.has(archetypeId)) {
      continue;
    }
    
    const desc = ARCHETYPE_DESCRIPTIONS_CALLNASK[archetypeId];
    
    // 🔥 V32.1: 투명 placeholder - UI에서 보이지 않지만 slot은 차지
    archetypeToChip.set(archetypeId, {
      name: '', // 빈 이름
      title: '', // 빈 직함
      reason: '',
      stance: desc.stance,
      speaker_icon: '',
      isExisting: false,
      isParticipant: false,
      archetypeId: archetypeId,
      isPlaceholder: true, // 🔥 NEW: 투명 placeholder 표시
    } as SuggestionChip);
    placeholderCount++;
  }
  
  if (placeholderCount > 0) {
    console.log(`[🔥 V32.1] ${placeholderCount}개 투명 placeholder 생성 (dial 기하학 유지)`);
  }
  
  // 4단계: 결과 배열 생성 (아키타입 순서 + overflow 칩)
  const result: SuggestionChip[] = [];
  
  // 4-1: 아키타입에 배정된 칩들 (CANONICAL 순서)
  for (const archetypeId of CANONICAL_ARCHETYPES_CALLNASK) {
    const chip = archetypeToChip.get(archetypeId);
    if (chip) {
      result.push(chip);
    }
  }
  
  // 🔥 V32.0: 아키타입 슬롯에 배정되지 못한 overflow 칩도 모두 포함
  // (12개 제한 없이 LLM이 생성한 모든 페르소나 표시)
  const remainingOverflow = unassignedChips.slice(unassignedIndex);
  for (const chip of remainingOverflow) {
    result.push({
      ...chip,
      isParticipant: chip.isParticipant !== undefined ? chip.isParticipant : true,
      archetypeId: 'overflow', // 특수 아키타입
    });
  }
  
  // 로깅
  const totalParticipants = participantChips.length;
  const primaryCount = result.filter(c => c.isParticipant).length;
  const additionalCount = result.reduce((sum, c) => sum + (c.additionalParticipants?.length || 0), 0);
  console.log(`[🔥 V32.0 CallNAsk] Output: ${result.length} chips (${primaryCount} participants, ${additionalCount} additional, ${remainingOverflow.length} overflow included)`);
  
  return result;
}

export interface VIPDebateResult {
  ticker: string;
  language: 'ko' | 'en';
  participants_detected: string[];
  standard_cast: VIPParticipant[];
  guest_speakers: VIPParticipant[];
  chat_log: ChatLogEntry[];
  suggestion_chips: SuggestionChip[];  // Step 181: chat_log에서 추출한 실제 발언자 목록
  suggestedQuestions?: string[];  // 🆕 LLM이 생성한 추천 후속 질문 4개
  news_summary?: string;
  searchType?: SearchResultType;  // Step 180: 검색 품질 정보
  discussion_background?: string;  // 🔥 V44.0: 객관적 배경 브리핑 (Savage Mode 제외)
}

const STANDARD_CAST: VIPParticipant[] = [
  {
    name: '앵커',
    nameEn: 'Anchor',
    role: 'Moderator',
    archetype: 'ANCHOR',
    style: '중립적, 전문적, 진행자',
    tone: '차분하고 객관적',
    isGuest: false
  },
  {
    name: 'CEO 대변인',
    nameEn: 'CEO Spokesperson',
    role: 'Company Representative',
    archetype: 'CEO',
    style: '철학적, 비전 제시, 방어적',
    tone: '자신감 있고 전략적',
    isGuest: false
  },
  {
    name: '트레이더',
    nameEn: 'Trader',
    role: 'Market Participant',
    archetype: 'TRADER',
    style: '실용적, 단기 관점, 수익 중심',
    tone: '직설적이고 숫자 지향',
    isGuest: false
  },
  {
    name: '강세론자',
    nameEn: 'Bull',
    role: 'Optimist',
    archetype: 'BULL',
    style: '낙관적, 성장 중심, 장기 투자',
    tone: '열정적이고 확신에 찬',
    isGuest: false
  },
  {
    name: '약세론자',
    nameEn: 'Bear',
    role: 'Skeptic',
    archetype: 'BEAR',
    style: '회의적, 위험 경고, 밸류에이션 중심',
    tone: '신중하고 비판적',
    isGuest: false
  }
];

/**
 * 🔧 Safe JSON Parser with Regex Fallback
 * Handles Gemini responses that may include markdown wrappers
 */
function safeParseJSON(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * 🌐 Get Localized Standard Cast
 * Returns standard cast with names appropriate for the language
 */
function getLocalizedStandardCast(language: 'ko' | 'en'): VIPParticipant[] {
  if (language === 'en') {
    return STANDARD_CAST.map(p => ({
      ...p,
      name: p.nameEn,
      style: getEnglishStyle(p.archetype),
      tone: getEnglishTone(p.archetype)
    }));
  }
  return STANDARD_CAST;
}

function getEnglishStyle(archetype: VIPParticipant['archetype']): string {
  const styles: Record<string, string> = {
    'ANCHOR': 'Neutral, professional, moderating',
    'CEO': 'Philosophical, visionary, defensive',
    'TRADER': 'Pragmatic, short-term focused, profit-driven',
    'BULL': 'Optimistic, growth-focused, long-term investor',
    'BEAR': 'Skeptical, risk-warning, valuation-focused',
    'GUEST': 'Professional'
  };
  return styles[archetype] || 'Professional';
}

function getEnglishTone(archetype: VIPParticipant['archetype']): string {
  const tones: Record<string, string> = {
    'ANCHOR': 'Calm and objective',
    'CEO': 'Confident and strategic',
    'TRADER': 'Direct and numbers-oriented',
    'BULL': 'Enthusiastic and convicted',
    'BEAR': 'Cautious and critical',
    'GUEST': 'Neutral'
  };
  return tones[archetype] || 'Neutral';
}

/**
 * 🎯 LLM-Native VIP Detection
 * LLM reads the news and decides which public figures should participate
 */
export async function detectVIPsFromNews(
  newsContent: string,
  ticker: string,
  language: 'ko' | 'en' = 'ko'
): Promise<VIPParticipant[]> {
  try {
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-lite',
      generationConfig: {
        temperature: 0.7,
        responseMimeType: 'application/json'
      }
    });

    const prompt = language === 'ko' 
      ? buildKoreanVIPPrompt(newsContent, ticker)
      : buildEnglishVIPPrompt(newsContent, ticker);

    console.log(`[🎭 VIP Detection] Analyzing news for ${ticker} (${language})...`);
    
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    
    const parsed = safeParseJSON(text);
    
    if (!parsed || !parsed.guests || !Array.isArray(parsed.guests)) {
      console.log('[🎭 VIP Detection] No guests detected in news');
      return [];
    }

    const guests: VIPParticipant[] = parsed.guests.map((g: any) => ({
      name: g.name || 'Unknown',
      nameEn: g.nameEn || g.name || 'Unknown',
      role: g.role || 'Guest',
      archetype: 'GUEST' as const,
      avatar: `https://api.dicebear.com/7.x/personas/svg?seed=${encodeURIComponent(g.nameEn || g.name)}&backgroundColor=6366f1`,
      style: g.style || 'Professional',
      tone: g.tone || 'Neutral',
      publicStance: g.publicStance,
      isGuest: true
    }));

    console.log(`[🎭 VIP Detection] Found ${guests.length} guest(s): ${guests.map(g => g.name).join(', ')}`);
    
    return guests;
  } catch (error) {
    console.error('[🎭 VIP Detection] Error:', error);
    return [];
  }
}

function buildKoreanVIPPrompt(newsContent: string, ticker: string): string {
  return `당신은 금융 뉴스 분석 전문가입니다. 다음 ${ticker} 관련 뉴스에서 토론에 초청할 수 있는 VIP 인물을 찾아주세요.

📰 뉴스 내용:
${newsContent}

🎯 VIP 감지 규칙:
1. 뉴스에서 **직접 언급된** 공인만 추출 (추측하지 마세요)
2. 우선순위:
   - 해당 기업 경영진 (CEO, CTO, CFO 등)
   - 명시적으로 이름이 나온 애널리스트/펀드매니저
   - 해당 종목에 대해 **구체적 발언**이 있는 정치인/공인
   - 관련 기업인 (파트너사, 경쟁사 임원)
3. 정치인은 해당 종목/기업을 **직접 언급**한 경우에만 포함
4. 뉴스에 인물이 없으면 빈 배열 반환

⚠️ 금지:
- 뉴스에 없는 인물 추측하기
- 일반적인 정치인을 무관하게 추가하기
- 가상 인물 생성

📤 JSON 형식으로만 반환:
{
  "guests": [
    {
      "name": "한글 이름",
      "nameEn": "English Name",
      "role": "직함 (예: Ark Invest CEO, 상원의원)",
      "style": "말투 스타일 (예: 데이터 중심, 공격적, 철학적)",
      "tone": "어조 (예: 확신에 찬, 신중한, 도발적)",
      "publicStance": "뉴스에서 발췌한 실제 입장/발언 요약"
    }
  ]
}

인물이 없으면: {"guests": []}`;
}

function buildEnglishVIPPrompt(newsContent: string, ticker: string): string {
  return `You are a financial news analyst. Find VIP figures to invite to a debate from this ${ticker} news.

📰 News Content:
${newsContent}

🎯 VIP Detection Rules:
1. Only extract **explicitly mentioned** public figures (no guessing)
2. Priority:
   - Company executives (CEO, CTO, CFO)
   - Named analysts/fund managers
   - Politicians/public figures with **specific statements** about this stock
   - Related industry executives (partners, competitors)
3. Politicians only if they **directly mentioned** this stock/company
4. Return empty array if no relevant figures found

⚠️ Forbidden:
- Guessing figures not in the news
- Adding unrelated politicians
- Creating fictional people

📤 Return JSON only:
{
  "guests": [
    {
      "name": "Name in original language",
      "nameEn": "English Name",
      "role": "Title (e.g., Ark Invest CEO, Senator)",
      "style": "Speaking style (e.g., data-driven, aggressive, philosophical)",
      "tone": "Tone (e.g., confident, cautious, provocative)",
      "publicStance": "Actual stance/quote from the news"
    }
  ]
}

If no figures found: {"guests": []}`;
}

/**
 * 🎙️ Generate VIP Debate
 * Orchestrates a podcast-style debate with standard cast + detected VIPs
 * @param searchType Step 180: 검색 품질 타입 (시스템 알림 결정용)
 */
export async function generateVIPDebate(
  newsContent: string,
  ticker: string,
  stockData?: { currentPrice: number; changePercent: number },
  language: 'ko' | 'en' = 'ko',
  searchType?: SearchResultType
): Promise<VIPDebateResult> {
  console.log(`\n${'═'.repeat(60)}`);
  console.log(`🎭 [VIP DEBATE] Starting for ${ticker} (${language}) [searchType: ${searchType || 'N/A'}]`);
  console.log(`${'═'.repeat(60)}\n`);

  const guests = await detectVIPsFromNews(newsContent, ticker, language);
  
  const localizedCast = getLocalizedStandardCast(language);
  const allParticipants = [...localizedCast, ...guests];
  
  // Step 180: searchType에 따른 LLM 프롬프트 힌트 전달
  const isHistoricalMode = searchType === 'HISTORICAL_OFFICIAL' || searchType === 'EXPANDED_GENERAL';
  
  // 🆕 Extract both chat_log and suggestedQuestions from dialogue result
  const dialogueResult = await generateDebateDialogue(
    newsContent,
    ticker,
    allParticipants,
    stockData,
    language,
    isHistoricalMode
  );

  // Step 180: 시스템 알림 삽입 (EXPANDED_GENERAL 또는 HISTORICAL_OFFICIAL일 때)
  const finalChatLog = insertSystemNoticeIfNeeded(dialogueResult.chatLog, searchType, language);

  // Step 181: chat_log에서 실제 발언자 목록 추출 (중복 제거, 순서 보존)
  const participantChips = extractSuggestionChipsFromChatLog(finalChatLog, allParticipants, language);
  
  // 🎭 Phase 5: 12개 페르소나 풀로 확장 (참여자 + 비참여자)
  const suggestionChips = expandSuggestionChipsTo12(participantChips, language);

  const result: VIPDebateResult = {
    ticker,
    language,
    participants_detected: guests.map(g => g.name),
    standard_cast: localizedCast,
    guest_speakers: guests,
    chat_log: finalChatLog,
    suggestion_chips: suggestionChips,
    suggestedQuestions: dialogueResult.suggestedQuestions,  // 🆕 LLM 생성 추천 질문
    news_summary: newsContent.substring(0, 200) + '...',
    searchType,
    discussion_background: dialogueResult.discussionBackground  // 🔥 V44.0: Zone A 객관적 배경 (Savage Mode 제외)
  };

  console.log(`[🎭 VIP DEBATE] Complete: ${finalChatLog.length} messages, ${guests.length} VIP guest(s), ${suggestionChips.length} suggestion chips, ${dialogueResult.suggestedQuestions.length} suggested questions, searchType: ${searchType || 'N/A'}`);
  
  return result;
}

/**
 * 🎯 Step 180: 시스템 알림 삽입
 * FRESH_OFFICIAL: 알림 없음
 * HISTORICAL_OFFICIAL: 과거 데이터 사용 알림
 * EXPANDED_GENERAL: 확장 검색 사용 알림
 */
function insertSystemNoticeIfNeeded(
  chatLog: ChatLogEntry[],
  searchType: SearchResultType | undefined,
  language: 'ko' | 'en'
): ChatLogEntry[] {
  if (!searchType || searchType === 'FRESH_OFFICIAL') {
    return chatLog;
  }
  
  let noticeText: string;
  
  if (searchType === 'HISTORICAL_OFFICIAL') {
    noticeText = language === 'ko'
      ? '📢 최근 1주일간 주요 언론에서 속보가 감지되지 않았습니다.\n공식 소스의 과거 데이터(1년)를 기반으로 토론을 진행합니다.'
      : '📢 No breaking news detected in the past week.\nProceeding with historical data from official sources (past year).';
  } else {
    noticeText = language === 'ko'
      ? '📢 최근 1주일간 주요 언론/공시에서 유의미한 언급이 감지되지 않았습니다.\n(시장 소외 또는 거래량 감소 가능성)\n\n분석 범위를 \'지난 1년\'으로 확장하여 과거 데이터 기반으로 토론을 진행합니다.'
      : '📢 No significant coverage found in major news/filings for the past week.\n(Possible low market attention or trading volume)\n\nExpanding analysis to the past year with general sources.';
  }
  
  const systemNotice: ChatLogEntry = {
    speaker: 'SYSTEM',
    role: 'Notice',
    text: noticeText,
    type: 'system_notice'
  };
  
  console.log(`[📢 Step 180] System notice inserted for searchType: ${searchType}`);
  
  return [systemNotice, ...chatLog];
}

/**
 * 🎭 Step 181: chat_log에서 실제 발언자 목록 추출
 * - 중복 제거, 발언 순서 보존
 * - SYSTEM 메시지 제외
 * - participants에서 role 정보 매칭
 */
function extractSuggestionChipsFromChatLog(
  chatLog: ChatLogEntry[],
  participants: VIPParticipant[],
  language: 'ko' | 'en'
): SuggestionChip[] {
  const seenSpeakers = new Set<string>();
  const chips: SuggestionChip[] = [];
  
  // 참여자 정보를 이름으로 빠르게 찾기 위한 맵
  const participantMap = new Map<string, VIPParticipant>();
  for (const p of participants) {
    participantMap.set(p.name, p);
    participantMap.set(p.nameEn, p);
  }
  
  for (const entry of chatLog) {
    // SYSTEM 메시지는 제외
    if (entry.type === 'system_notice' || entry.speaker === 'SYSTEM') {
      continue;
    }
    
    const speaker = entry.speaker;
    if (!speaker || seenSpeakers.has(speaker)) {
      continue;
    }
    
    seenSpeakers.add(speaker);
    
    // 참여자 정보에서 role과 archetype 가져오기
    const participant = participantMap.get(speaker);
    const role = entry.role || participant?.role || '';
    const archetype = participant?.archetype || 'GUEST';
    
    // stance 결정 (archetype 기반)
    let stance: 'support' | 'oppose' | 'neutral' | 'authority' = 'neutral';
    if (archetype === 'BULL') stance = 'support';
    else if (archetype === 'BEAR') stance = 'oppose';
    else if (archetype === 'CEO' || archetype === 'ANCHOR') stance = 'authority';
    
    // 아이콘 결정
    let icon = '💬';
    if (archetype === 'ANCHOR') icon = '🎙️';
    else if (archetype === 'CEO') icon = '👔';
    else if (archetype === 'TRADER') icon = '📊';
    else if (archetype === 'BULL') icon = '🐂';
    else if (archetype === 'BEAR') icon = '🐻';
    else if (archetype === 'GUEST') icon = '⭐';
    
    // Phase 5: VIP archetype을 Phase 5 archetype으로 매핑
    const vipToPhase5: Record<string, string> = {
      'BULL': 'protagonist',
      'BEAR': 'antagonist',
      'ANCHOR': 'mediator',
      'CEO': 'insider',
      'TRADER': 'pragmatist',
      'GUEST': 'expert',
    };
    const phase5ArchetypeId = vipToPhase5[archetype] || 'observer';
    
    // 🎯 V47.0: 정치인 직함 오버라이드 적용
    const correctedTitle = applyTitleOverride(speaker, role, language);
    
    chips.push({
      name: speaker,
      title: correctedTitle,
      reason: language === 'ko' 
        ? `${speaker}의 관점에서 더 들어보기`
        : `Hear more from ${speaker}'s perspective`,
      stance,
      speaker_icon: icon,
      isExisting: true,
      isParticipant: true,  // Phase 5: 대화에 참여한 화자
      archetypeId: phase5ArchetypeId,  // Phase 5: 매핑된 아키타입 ID
    });
  }
  
  console.log(`[🎭 Step 181] Extracted ${chips.length} unique speakers from chat_log`);
  
  return chips;
}

/**
 * 🎙️ Generate Debate Dialogue
 * @param isHistoricalMode Step 180: 과거 데이터 기반 토론 모드
 */
// 🆕 Dialog result with suggested questions
interface DialogueResult {
  chatLog: ChatLogEntry[];
  suggestedQuestions: string[];
  discussionBackground?: string;  // 🔥 V44.0: 객관적 배경 브리핑
}

async function generateDebateDialogue(
  newsContent: string,
  ticker: string,
  participants: VIPParticipant[],
  stockData?: { currentPrice: number; changePercent: number },
  language: 'ko' | 'en' = 'ko',
  isHistoricalMode: boolean = false
): Promise<DialogueResult> {
  try {
    // 🔥 V43.0: 로스트 배틀 systemInstruction으로 SNL급 대화 생성
    const langForInstruction = language === 'en' ? 'en' : 'ko';
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-lite',
      systemInstruction: getV43SystemInstruction(langForInstruction),
      generationConfig: {
        temperature: 1.0, // V47.0: SNL 핑퐁 배틀 - 극대화된 독설 창의성
        responseMimeType: 'application/json'
      }
    });

    const stockContext = stockData 
      ? `\n💹 현재가: $${stockData.currentPrice.toFixed(2)} (${stockData.changePercent >= 0 ? '+' : ''}${stockData.changePercent.toFixed(2)}%)`
      : '';

    const participantList = participants.map(p => 
      `- ${p.name} (${p.role}): ${p.style} / ${p.tone}${p.publicStance ? ` / 입장: "${p.publicStance}"` : ''}`
    ).join('\n');

    const guestNames = participants.filter(p => p.isGuest).map(p => p.name);
    const hasGuests = guestNames.length > 0;

    const prompt = language === 'ko'
      ? buildKoreanDialoguePrompt(newsContent, ticker, participantList, stockContext, hasGuests, guestNames)
      : buildEnglishDialoguePrompt(newsContent, ticker, participantList, stockContext, hasGuests, guestNames);

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    
    const parsed = safeParseJSON(text);
    
    if (!parsed || !parsed.chat_log || !Array.isArray(parsed.chat_log)) {
      console.error('[🎙️ Dialogue] Invalid response format');
      return { chatLog: getDefaultDialogue(ticker, language), suggestedQuestions: [] };
    }

    // 🔥 V44.0: discussion_background는 Savage Mode 필터 제외 (Zone A: Librarian)
    const discussionBackground = typeof parsed.discussion_background === 'string' 
      ? parsed.discussion_background 
      : undefined;
    
    if (discussionBackground) {
      console.log(`[📚 V44.0 Zone A] Librarian background preserved (NO Savage Mode): ${discussionBackground.length} chars`);
    }

    // 🔥 V46.0: LLM이 직접 Savage 톤으로 생성하도록 systemInstruction에 지시함
    // transformToSavageMode() 후처리 필터 제거 - 프롬프트에서 직접 슬랭/구어체 생성 유도
    const chatLog = parsed.chat_log.map((entry: any) => ({
      speaker: entry.speaker || 'Unknown',
      role: entry.role || 'Participant',
      text: entry.text || '',  // V46.0: 후처리 없이 LLM 원본 사용
      emotion: validateEmotion(entry.emotion),
      stageDirection: entry.stageDirection || undefined,
    }));
    console.log(`[🔥 V46.0 Zone B] LLM 직접 Savage 생성 (후처리 제거): ${chatLog.length}개 메시지`);

    // 🆕 Parse suggested questions from LLM response
    const suggestedQuestions = Array.isArray(parsed.suggestedQuestions) 
      ? parsed.suggestedQuestions.filter((q: any) => typeof q === 'string').slice(0, 4)
      : [];

    console.log(`[🎙️ Dialogue] Generated ${chatLog.length} messages, ${suggestedQuestions.length} suggested questions`);

    return { chatLog, suggestedQuestions, discussionBackground };
  } catch (error) {
    console.error('[🎙️ Dialogue] Error generating dialogue:', error);
    return { chatLog: getDefaultDialogue(ticker, language), suggestedQuestions: [] };
  }
}

function buildKoreanDialoguePrompt(
  newsContent: string,
  ticker: string,
  participantList: string,
  stockContext: string,
  hasGuests: boolean,
  guestNames: string[]
): string {
  const guestInstruction = hasGuests
    ? `\n⭐ VIP 게스트 참여: ${guestNames.join(', ')}
   - VIP 게스트는 반드시 2회 이상 발언해야 합니다
   - 게스트의 실제 공개 발언/입장을 반영하세요
   - 게스트의 알려진 말투와 스타일을 최대한 재현하세요`
    : '';

  return `🔥 V44.0 듀얼-코어 프롬프팅: ${ticker} 토론 대본 생성

📰 뉴스:
${newsContent}
${stockContext}

🎤 참가자:
${participantList}
${guestInstruction}

═══════════════════════════════════════════════════════════════
[ZONE A: The Librarian - 객관적 배경 브리핑]
═══════════════════════════════════════════════════════════════
📋 discussion_background 작성 규칙:
- 2025년 현재 최신 팩트와 데이터 기반
- 정중하고 객관적인 뉴스 브리핑 톤
- "~입니다", "~하였습니다" 등 존댓말 사용
- [n] 인용은 문장 끝에 정중하게 배치
  예: "OpenAI의 영리 법인 전환과 관련하여 지분 7%가 논의되고 있습니다 [1]."
❌ 금지: 슬랭, 비꼬기, 반말, 주관적 감정 표현

═══════════════════════════════════════════════════════════════
[ZONE B: The Savage Arena - V46.0 3문장 펀치]
═══════════════════════════════════════════════════════════════
📋 chat_log 작성 규칙 (3문장 펀치 필수!):
🥊 모든 발언은 딱 3문장으로!
1. **기선제압**: "어이가 없네", "킹받네", "Lmao", "ㅋㅋㅋ" 등 강렬한 슬랭으로 시작
2. **핵심 타격**: 문장 **중간에** 영수증[n]을 꽂아 팩트로 공격!
   예: "너 지분 7% 챙긴 영수증 [6] 다 떴는데 어디서 인류 타령이야?"
3. **감정적 종결**: 조롱으로 마무리 "너나 잘하세요", "Imagine thinking that..."

💀 팩트를 칼날로 (Fact-to-Blade):
❌ 나쁜 예: "2025년 9월에 성희롱 사건이 있었다" (보고서 스타일 금지!)
✅ 좋은 예: "언니 9월에 성희롱 영수증 [3] 뜬 거 잊었어? 킹받네."

🔥 세비지 모드:
- "~입니다/합니다/해요" → 완전 금지!
- 강제 변환: ~야, ~거든, ~냐?, ~잖아, ~좀
- 상대 실명 부르며 직접 공격: "민 대표님, 본인 영수증이나 챙기세요"
- stageDirection으로 감정 폭발 표현

📋 기본 규칙:
1. 앵커가 시작하고 마무리
2. 각 발언은 딱 3문장 (3문장 펀치 구조!)
3. 1인칭 사용 (자신을 3인칭으로 언급 금지)

★★★ 추천 후속 질문 4개 필수 생성 ★★★
1. 📊 비교 분석관: 과거 사례나 경쟁사와 비교
2. 🕵️ 팩트 체커: 주장의 근거나 증거 확인
3. 🕰️ 타임키퍼: 시간 순서나 향후 일정
4. ⚖️ 시나리오 작가: 향후 전개 시나리오 예측

📤 JSON 반환:
{
  "discussion_background": "본 논쟁은 OpenAI의 영리 법인 전환과 관련하여... [1]. 시장에서는... [2].",
  "chat_log": [
    {
      "speaker": "발언자 이름",
      "role": "역할",
      "text": "야, [1]에 나온 수치 봤어? ㅋㅋㅋ 킹받네",
      "emotion": "angry",
      "stageDirection": "격분하며"
    }
  ],
  "suggestedQuestions": [
    "📊 과거 유사 사례와 비교하면?",
    "🕵️ 이 주장의 구체적 근거는?",
    "🕰️ 앞으로의 일정은?",
    "⚖️ 최악/최선의 시나리오는?"
  ]
}`;
}

function buildEnglishDialoguePrompt(
  newsContent: string,
  ticker: string,
  participantList: string,
  stockContext: string,
  hasGuests: boolean,
  guestNames: string[]
): string {
  const guestInstruction = hasGuests
    ? `\n⭐ VIP Guests: ${guestNames.join(', ')}
   - VIP guests must speak at least 2 times
   - Reflect their actual public statements/positions
   - Recreate their known speaking style`
    : '';

  return `🔥 V44.0 Dual-Core Prompting: ${ticker} Debate Script

📰 News:
${newsContent}
${stockContext}

🎤 Participants:
${participantList}
${guestInstruction}

═══════════════════════════════════════════════════════════════
[ZONE A: The Librarian - Objective Background Briefing]
═══════════════════════════════════════════════════════════════
📋 discussion_background Rules:
- Based on 2025 current facts and data
- Polite, objective news briefing tone
- Professional language, complete sentences
- [n] citations placed politely at end of sentences
  Example: "The dispute centers on OpenAI's for-profit transition, with a 7% stake under discussion [1]."
❌ BANNED: Slang, sarcasm, informal speech, subjective emotions

═══════════════════════════════════════════════════════════════
[ZONE B: The Savage Arena - V46.0 3-Sentence Punch]
═══════════════════════════════════════════════════════════════
📋 chat_log Rules (3-Sentence Punch REQUIRED!):
🥊 Every turn is EXACTLY 3 sentences!
1. **Opener**: "Lmao", "Bruh", "Are you serious rn", "Imagine thinking..." - STRONG slang start
2. **Core Attack**: Receipt [n] goes MID-SENTENCE as a weapon!
   Example: "Bro you grabbed that 7% equity receipt [6] and still talking about humanity??"
3. **Closer**: End with a roast - "Go cry about it", "Couldn't be me", "Stay mad"

💀 Fact-to-Blade (Facts as Weapons):
❌ BAD: "In September 2025, there was a harassment incident" (Report style BANNED!)
✅ GOOD: "Sis, forgot about that harassment receipt [3] from September? Yikes."

🔥 Savage Mode:
- BANNED: "I think", "It is important to", "However", any polite AI-speak
- FORCE: Reddit/X native slang, keyboard warrior energy 300%
- Call out by NAME: "Yo Elon, maybe focus on your own mess first?"
- stageDirection for emotional explosion

📋 Basic Rules:
1. Anchor opens and closes
2. Every turn is EXACTLY 3 sentences (3-Sentence Punch!)
3. First person only (never refer to self in third person)

★★★ MUST generate 4 suggested follow-up questions ★★★
1. 📊 Comparator: Compare to past cases or competitors
2. 🕵️ Fact Checker: Verify claims or evidence
3. 🕰️ Timekeeper: Timeline or future schedule
4. ⚖️ Scenario Writer: Predict future scenarios

📤 Return JSON:
{
  "discussion_background": "This dispute centers on OpenAI's transition... [1]. Markets are watching... [2].",
  "chat_log": [
    {
      "speaker": "Speaker name",
      "role": "Role",
      "text": "Bro, did you see the [1] numbers? Lmao get wrecked",
      "emotion": "angry",
      "stageDirection": "fuming with rage"
    }
  ],
  "suggestedQuestions": [
    "📊 How does this compare to past cases?",
    "🕵️ What's the evidence for this claim?",
    "🕰️ What's the timeline ahead?",
    "⚖️ What are the best/worst scenarios?"
  ]
}`;
}

function validateEmotion(emotion: any): 'happy' | 'angry' | 'sad' | 'neutral' {
  const valid = ['happy', 'angry', 'sad', 'neutral'];
  return valid.includes(emotion) ? emotion : 'neutral';
}

function getDefaultDialogue(ticker: string, language: 'ko' | 'en'): ChatLogEntry[] {
  if (language === 'ko') {
    return [
      { speaker: '앵커', role: 'Moderator', text: `오늘의 ${ticker} 분석을 시작하겠습니다.`, emotion: 'neutral' },
      { speaker: '강세론자', role: 'Optimist', text: '장기적 성장 가능성에 주목해야 합니다.', emotion: 'happy' },
      { speaker: '약세론자', role: 'Skeptic', text: '밸류에이션 우려가 있습니다.', emotion: 'neutral' }
    ];
  }
  
  return [
    { speaker: 'Anchor', role: 'Moderator', text: `Let's start today's ${ticker} analysis.`, emotion: 'neutral' },
    { speaker: 'Bull', role: 'Optimist', text: 'Focus on the long-term growth potential.', emotion: 'happy' },
    { speaker: 'Bear', role: 'Skeptic', text: 'There are valuation concerns.', emotion: 'neutral' }
  ];
}

export { STANDARD_CAST };

// ═══════════════════════════════════════════════════════════════════════════
// 🎭 Step 8: Dynamic Casting System - Category-Based Persona Selection
// 연예 토론에 대통령이 나오지 않도록 카테고리별 최적 캐스팅 제공
// ═══════════════════════════════════════════════════════════════════════════

import { 
  selectPersonasForCategory, 
  buildPersonaSystemPrompt,
  CATEGORY_MAPPING,
  normalizeCategory,
  type PersonaProfile,
  type ProvokerCategory
} from '../config/personas.js';

export interface ProvokerDebateResult {
  category: string;
  normalizedCategory: ProvokerCategory;
  participants: VIPParticipant[];
  chat_log: ChatLogEntry[];
  suggestion_chips: SuggestionChip[];
  suggestedQuestions?: string[];  // 🆕 LLM이 생성한 추천 후속 질문 4개
}

/**
 * 🎭 Dynamic Casting: 카테고리 기반 토론 생성
 * 
 * Provoker 카테고리에 맞는 페르소나를 자동 캐스팅하여 토론 생성
 * - POLITICS: 정치 평론가, 여야 지지자, 무관심층
 * - ECONOMY: 개미 투자자, 애널리스트, 자산가, 코인 신봉자
 * - ENTERTAINMENT: 덕후, 연예부 기자, 엔터사 관계자, 평론가
 * - SOCIETY: 통장님, 대학생, 직장인, 맘카페
 * - TECH: 개발자, 얼리어답터, IT 기자, 회의론자
 */
export async function generateProvokerDebate(
  provokerText: string,
  category: string,
  provokerId?: string,
  sourceInfo?: { title?: string; url?: string },
  language: 'ko' | 'en' = 'ko',
  count: number = 4,
  isShadow: boolean = false
): Promise<ProvokerDebateResult> {
  const normalizedCat = normalizeCategory(category);
  
  console.log(`\n${'═'.repeat(60)}`);
  console.log(`🎭 [DYNAMIC CASTING] Category: ${category} → ${normalizedCat} (Shadow: ${isShadow})`);
  console.log(`${'═'.repeat(60)}\n`);

  // 🎯 Step 1: 카테고리 기반 페르소나 선택 (provokerId 기반 seed random)
  const selectedPersonas = selectPersonasForCategory(category, provokerId, count, isShadow);
  
  // 🎯 Step 2: VIPParticipant 형식으로 변환
  const participants: VIPParticipant[] = selectedPersonas.map(persona => ({
    name: persona.displayName,
    nameEn: persona.displayNameEn,
    role: persona.shortRole,
    archetype: persona.archetype === 'EXPERT' ? 'ANCHOR' : 'GUEST' as any,
    avatar: `https://api.dicebear.com/7.x/personas/svg?seed=${encodeURIComponent(persona.displayNameEn)}&backgroundColor=6366f1`,
    style: persona.archetype,
    tone: persona.tags.join(', '),
    isGuest: true
  }));

  console.log(`[DYNAMIC CASTING] Selected ${participants.length} personas: ${participants.map(p => p.name).join(', ')}`);

  // 🎯 Step 3: 토론 대화 생성 (🆕 includes suggestedQuestions)
  const dialogueResult = await generateCategoryDebateDialogue(
    provokerText,
    selectedPersonas,
    normalizedCat,
    sourceInfo,
    language,
    isShadow
  );

  // 🎯 Step 4: Suggestion Chips 생성 (LLM 기반 stance 사용)
  // Phase 5: VIP archetype을 Phase 5 archetype으로 매핑
  const vipToPhase5: Record<string, string> = {
    'BULL': 'protagonist',
    'BEAR': 'antagonist',
    'ANCHOR': 'mediator',
    'CEO': 'insider',
    'TRADER': 'pragmatist',
    'GUEST': 'expert',
  };
  
  const participantChips: SuggestionChip[] = participants.map((p) => {
    // 🎯 Step 222: LLM이 분석한 stance 사용, 없으면 neutral fallback
    const llmStance = dialogueResult.speakerStances[p.name];
    const stance: 'support' | 'oppose' | 'neutral' | 'authority' = llmStance || 'neutral';
    // Phase 5: archetype 매핑
    const phase5ArchetypeId = vipToPhase5[p.archetype] || 'observer';
    
    return {
      name: p.name,
      title: p.role,
      reason: `${normalizedCat} 토론 참여자`,
      stance,
      speaker_icon: p.avatar || '',
      isExisting: true,
      isParticipant: true,  // Phase 5: 대화 참여자
      archetypeId: phase5ArchetypeId,  // Phase 5: 매핑된 아키타입 ID
    };
  });
  
  // 🎭 Phase 5: 12개 페르소나 풀로 확장 (참여자 + 비참여자)
  const suggestionChips = expandSuggestionChipsTo12(participantChips, language);

  console.log(`[DYNAMIC CASTING] Complete: ${dialogueResult.chatLog.length} messages, ${dialogueResult.suggestedQuestions.length} suggested questions`);

  return {
    category,
    normalizedCategory: normalizedCat,
    participants,
    chat_log: dialogueResult.chatLog,
    suggestion_chips: suggestionChips,
    suggestedQuestions: dialogueResult.suggestedQuestions  // 🆕 LLM 생성 추천 질문
  };
}

// 🆕 Category dialogue result with suggested questions and speaker stances
interface CategoryDialogueResult {
  chatLog: ChatLogEntry[];
  suggestedQuestions: string[];
  speakerStances: Record<string, 'support' | 'oppose' | 'neutral'>;
}

/**
 * 🎙️ 카테고리 기반 토론 대화 생성
 */
async function generateCategoryDebateDialogue(
  provokerText: string,
  personas: PersonaProfile[],
  category: ProvokerCategory,
  sourceInfo?: { title?: string; url?: string },
  language: 'ko' | 'en' = 'ko',
  isShadow: boolean = false
): Promise<CategoryDialogueResult> {
  try {
    // 🔥 V43.0: 로스트 배틀 systemInstruction으로 SNL급 대화 생성
    const langForInstruction = language === 'en' ? 'en' : 'ko';
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-lite',
      systemInstruction: getV43SystemInstruction(langForInstruction),
      generationConfig: {
        temperature: 1.0, // V47.0: SNL 핑퐁 배틀 - 극대화된 독설 창의성
        responseMimeType: 'application/json'
      }
    });

    const prompt = buildCategoryDebatePrompt(provokerText, personas, category, sourceInfo, language, isShadow);
    
    console.log(`[CATEGORY DEBATE] Generating dialogue for ${category} (Shadow: ${isShadow})...`);
    
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const parsed = safeParseJSON(text);

    if (!parsed || !parsed.chat_log || !Array.isArray(parsed.chat_log)) {
      console.error('[CATEGORY DEBATE] Invalid response format, using fallback');
      return { chatLog: getDefaultCategoryDialogue(provokerText, personas, language), suggestedQuestions: [], speakerStances: {} };
    }

    // 🔥 V46.0: LLM이 직접 Savage 톤으로 생성 (후처리 필터 제거)
    const validatedLog: ChatLogEntry[] = parsed.chat_log.map((entry: any) => ({
      speaker: entry.speaker || personas[0]?.displayName || 'Unknown',
      role: entry.role || 'Participant',
      text: entry.text || '',  // V46.0: 후처리 없이 LLM 원본 사용
      emotion: validateEmotion(entry.emotion),
      stageDirection: entry.stageDirection || undefined,
    })).filter((entry: ChatLogEntry) => entry.text.length > 0);
    console.log(`[🔥 V46.0] Category Debate LLM 직접 Savage 생성: ${validatedLog.length}개 메시지`);

    // 🆕 Parse suggested questions from LLM response
    const suggestedQuestions = Array.isArray(parsed.suggestedQuestions) 
      ? parsed.suggestedQuestions.filter((q: any) => typeof q === 'string').slice(0, 4)
      : [];

    // 🎯 Step 222: Parse speaker stances from LLM response
    const speakerStances: Record<string, 'support' | 'oppose' | 'neutral'> = {};
    if (parsed.speaker_stances && typeof parsed.speaker_stances === 'object') {
      for (const [name, stance] of Object.entries(parsed.speaker_stances)) {
        if (stance === 'support' || stance === 'oppose' || stance === 'neutral') {
          speakerStances[name] = stance;
        }
      }
    }

    console.log(`[CATEGORY DEBATE] Generated ${validatedLog.length} dialogue entries, ${suggestedQuestions.length} suggested questions, ${Object.keys(speakerStances).length} stances`);
    
    const chatLog = validatedLog.length > 0 ? validatedLog : getDefaultCategoryDialogue(provokerText, personas, language);
    return { chatLog, suggestedQuestions, speakerStances };
    
  } catch (error) {
    console.error('[CATEGORY DEBATE] Error:', error);
    return { chatLog: getDefaultCategoryDialogue(provokerText, personas, language), suggestedQuestions: [], speakerStances: {} };
  }
}

/**
 * 카테고리별 토론 프롬프트 생성
 */
function buildCategoryDebatePrompt(
  provokerText: string,
  personas: PersonaProfile[],
  category: ProvokerCategory,
  sourceInfo?: { title?: string; url?: string },
  language: 'ko' | 'en' = 'ko',
  isShadow: boolean = false
): string {
  const personaDescriptions = personas.map((p, i) => `
${i + 1}. ${p.displayName} (${p.displayNameEn})
   - 역할: ${p.shortRole}
   - 성향: ${p.archetype}
   - 태그: ${p.tags.join(', ')}
   - 대표 표현: ${p.samplePhrases.slice(0, 2).map(s => `"${s}"`).join(', ')}
`).join('\n');

  const sourceContext = sourceInfo?.title 
    ? `\n📰 관련 출처: "${sourceInfo.title}"` 
    : '';
  
  const unverifiedWarning = isShadow ? `

⚠️ UNVERIFIED MODE (Shadow Provoker):
- 이것은 루머/미확인 정보입니다
- "~카더라", "~라는 썰이", "확인이 필요하지만" 등 완화 표현 필수
- "확정", "공식발표", "확인 결과" 등 단정 키워드 절대 금지
- 관찰자/분석가 톤 유지` : '';

  if (language === 'ko') {
    return `당신은 커뮤니티 토론 시뮬레이터입니다. 다음 주제에 대해 캐릭터별 토론을 생성하세요.

🎯 토론 주제 (${category} 카테고리):
"${provokerText}"${sourceContext}${unverifiedWarning}

👥 참여자 프로필:
${personaDescriptions}

📋 규칙:
1. 각 캐릭터의 고유 말투와 성향을 반영
2. 자연스러운 대화 흐름 (5-8개 발언)
3. 서로 다른 관점에서 토론
4. 캐릭터별 대표 표현 스타일 활용
5. **인물당 3~4문장 MAX!** 짧고 강렬하게!
6. 🚫 정치인이 연예 주제에 나오면 안 됨
7. 🚫 루머를 확정된 사실처럼 말하지 않기

🔥 V42.0 Reddit-Savage 'Hyper-Integration' 필수 적용:

📏 **[0. Global Length & Impact Sync]**: 
- **인물당 3~4문장 MAX!** 짧고 강렬하게!
- **Kill the Fillers**: "I think", "중요하다고 생각합니다", "However" 등 AI 특유 연결어 100% 삭제!
- **Direct Start**: 인사/배경 설명 없이 바로 조롱+팩트로 시작!

🎯 **[1. Top-Tier Priority]**: 논쟁의 주인공(1번) → 대립자(2번) → 관계자(3번) 배치!

🎭 **[2. Reddit-SNL Persona Rampage]**:
- **레딧 비꼬기**: "ㅋㅋㅋ 저 말을 진심으로 하냐?", "Imagine thinking that's true", "Bruh, 영수증 여기 있다"
- **SNL 캐릭터 배틀**: 이름 부르며 직접 공격! "야 [상대방], 네가 저 말 할 자격이 있냐?"
- **Trump식**: "가짜 뉴스들아!", "내가 최고잖아!"
- ❌ 절대금지: "~입니다/습니다", 정중한 AI 말투

🏷️ **[3. UI Clean-up - 클릭베이트 직함 필수]**:
   * ❌ 절대금지: "AI 주식 분석가", "음악 평론가" 같은 점잖은 직함
   * ✅ 필수형식: "~한 녀석" 또는 "The guy who ~" 스타일!
   * 예시: "젠슨 황의 가죽 재킷을 비웃는 애널리스트", "하이브 주식 64% 폭락에 피눈물 흘린 개미"

💀 **[4. Fact-Weaponization]**: 첫 문장 **수치+날짜+[n]인용**으로 압살! 긴 문장은 둘로 쪼개서 타격감 극대화!

🥊 **[5. Cross-Character Beef]**: 이름 부르며 직접 반박! "야 [이전발언자], 방금 그 헛소리 뭐냐?"

💰 **[6. Evidence-Based Roast]**: 출처에서 가장 뼈아픈 수치를 첫 문장에 배치!

🎭 **[7. Meta-Savage 4th Wall Break]**: 
- 가끔 유저에게 직접 말 걸기! "이걸 물어본 너도 물린 거 아니냐?"
- 다음 발언자 도발: "내 밑에 있는 [다음캐릭터]이(가) 진짜 미친 팩트 들고 있다"

❌ 금지: "~입니다/합니다/보입니다", "I think", "It is important to", "However", 번역투, 백과사전식 나열, 장황한 배경 설명

🚨 role 필드 형식:
- 클릭베이트 스타일: "~한 녀석", "~에 울고 있는 사람", "~를 비웃는 전문가"
- 최대 한글 20자 / 영문 40자 (클릭베이트 직함 수용)

★★★ 참여자별 stance 분류 필수 ★★★
각 참여자가 이 주제에 대해 가질 입장을 분석하여 다음 3가지 중 하나로 분류:
- "support": 우호적/찬성/긍정적 관점 (녹색)
- "oppose": 적대적/반대/비판적 관점 (주황색)
- "neutral": 중립적/분석적/관찰자 관점 (회색)
★ 발언 내용을 기반으로 실제 태도를 분석하세요!

★★★ 추천 후속 질문 4개 필수 생성 ★★★
토론 내용을 바탕으로 사용자가 더 궁금해할 만한 후속 질문 4개를 생성하세요:
1. 📊 비교 분석관: 과거 사례나 유사 케이스와 비교하는 질문
2. 🕵️ 팩트 체커: 주장의 근거나 증거를 확인하는 질문
3. 🕰️ 타임키퍼: 시간 순서나 향후 전개를 묻는 질문
4. ⚖️ 시나리오 작가: 향후 시나리오를 예측하는 질문

📤 JSON 형식:
{
  "chat_log": [
    {
      "speaker": "캐릭터 이름",
      "role": "역할",
      "text": "발언 내용",
      "emotion": "happy | angry | sad | neutral"
    }
  ],
  "speaker_stances": {
    "캐릭터 이름1": "support",
    "캐릭터 이름2": "oppose",
    "캐릭터 이름3": "neutral"
  },
  "suggestedQuestions": [
    "📊 비교 질문 예시",
    "🕵️ 팩트체크 질문 예시",
    "🕰️ 타임라인 질문 예시",
    "⚖️ 시나리오 질문 예시"
  ]
}`;
  }

  return `You are a community debate simulator. Generate a character-based debate on this topic.

🎯 Topic (${category} Category):
"${provokerText}"${sourceContext}${unverifiedWarning}

👥 Participants:
${personaDescriptions}

📋 Rules:
1. Reflect each character's unique speaking style
2. Natural conversation flow (5-8 statements)
3. Different perspectives in debate
4. Use character's representative expressions
5. **MAX 3-4 sentences per speaker!** Short and punchy!
6. 🚫 Politicians should NOT appear in entertainment topics
7. 🚫 Don't treat rumors as confirmed facts

🔥 V42.0 Reddit-Savage 'Hyper-Integration' REQUIRED:

📏 **[0. Global Length & Impact Sync]**: 
- **MAX 3-4 sentences per speaker!** Short and punchy!
- **Kill the Fillers**: "I think", "It is important to", "However" = 100% DELETE!
- **Direct Start**: NO greetings/background! Open with mockery + facts!

🎯 **[1. Top-Tier Priority]**: Main character (1) → Challenger (2) → Affected stakeholder (3)!

🎭 **[2. Reddit-SNL Persona Rampage]**:
- **Reddit Sarcasm**: "Lmao imagine thinking that's true", "Bruh, the receipts are right here"
- **SNL Character Beef**: Call each other out BY NAME! "Hey [opponent], you really think you can say that?"
- **Trump-style**: "Fake news losers!", "I'm the best!"
- ❌ BANNED: Polite AI-speak, formal language

🏷️ **[3. UI Clean-up - CLICK-BAIT TITLES REQUIRED]**:
   * ❌ BANNED: "Stock Analyst", "Music Critic" - boring titles!
   * ✅ REQUIRED: "The guy who..." style!
   * Examples: "The analyst laughing at Jensen Huang's leather jacket", "The retail investor crying at 64% HYBE crash"

💀 **[4. Fact-Weaponization]**: First sentence = **numbers + dates + [n] citations** CRUSH! Split long sentences for impact!

🥊 **[5. Cross-Character Beef]**: Attack BY NAME! "Hey [previous speaker], what you just said is absolute garbage!"

💰 **[6. Evidence-Based Roast]**: Find the MOST PAINFUL numbers and put in first sentence!

🎭 **[7. Meta-Savage 4th Wall Break]**: 
- Talk directly to user! "Bro, if you're asking this, you're already in too deep"
- Provoke next speaker: "[Next character] below has the REAL receipts"

❌ BANNED: "I think", "It is important to", "However", polite language, encyclopedia listing, wordy transitions

🚨 role field format:
- Click-bait style: "The guy who...", "The one crying at...", "The expert mocking..."
- Max 40 English chars (to accommodate click-bait titles)

★★★ MUST classify each participant's stance ★★★
Analyze each participant's attitude toward this topic and classify as one of:
- "support": Favorable/agreeing/positive perspective (green)
- "oppose": Hostile/opposing/critical perspective (orange)
- "neutral": Neutral/analytical/observer perspective (gray)
★ Analyze based on their actual dialogue content!

★★★ MUST generate 4 suggested follow-up questions ★★★
Based on the debate, generate 4 follow-up questions users might want to ask:
1. 📊 Comparator: Questions comparing to past cases or similar examples
2. 🕵️ Fact Checker: Questions verifying claims or evidence
3. 🕰️ Timekeeper: Questions about timeline or future developments
4. ⚖️ Scenario Writer: Questions predicting future scenarios

📤 Return JSON:
{
  "chat_log": [
    {
      "speaker": "Character name",
      "role": "Role",
      "text": "Statement content",
      "emotion": "happy | angry | sad | neutral"
    }
  ],
  "speaker_stances": {
    "Character1": "support",
    "Character2": "oppose",
    "Character3": "neutral"
  },
  "suggestedQuestions": [
    "📊 Comparison question example",
    "🕵️ Fact check question example",
    "🕰️ Timeline question example",
    "⚖️ Scenario question example"
  ]
}`;
}

/**
 * 카테고리별 기본 대화 (Fallback)
 */
function getDefaultCategoryDialogue(
  provokerText: string,
  personas: PersonaProfile[],
  language: 'ko' | 'en'
): ChatLogEntry[] {
  if (language === 'ko') {
    return personas.slice(0, 3).map((persona, i) => ({
      speaker: persona.displayName,
      role: persona.shortRole,
      text: persona.samplePhrases[0] || '이 주제에 대해 생각해볼 필요가 있어요.',
      emotion: i === 0 ? 'neutral' as const : (i % 2 === 0 ? 'happy' as const : 'angry' as const)
    }));
  }
  
  return personas.slice(0, 3).map((persona, i) => ({
    speaker: persona.displayNameEn,
    role: persona.shortRole,
    text: persona.samplePhrases[0] || 'This topic needs consideration.',
    emotion: i === 0 ? 'neutral' as const : (i % 2 === 0 ? 'happy' as const : 'angry' as const)
  }));
}

// Re-export Dynamic Casting utilities
export { selectPersonasForCategory, normalizeCategory, CATEGORY_MAPPING, type ProvokerCategory };

// ============================================================
// 🔥 사용자 지명 소환 - 인물 검색 시스템
// ============================================================

interface PersonSearchResult {
  name: string;
  title: string;
  description: string;
  domain: string;
  stance: 'support' | 'oppose' | 'neutral';
  context: string;
  isUnknown: boolean;
}

/**
 * 🔥 사용자 지명 소환: 인물 정보 검색
 * Google Custom Search API를 통해 인물 정보를 수집하고 LLM으로 정제
 */
export async function searchPersonInfo(
  name: string,
  language: 'ko' | 'en' | 'ja' = 'ko'
): Promise<PersonSearchResult | null> {
  try {
    console.log(`[🔥 SEARCH PERSON] 인물 검색 시작: ${name}`);
    
    const apiKey = process.env.GOOGLE_API_KEY || process.env.GOOGLE_SEARCH_API_KEY;
    const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;
    
    if (!apiKey || !searchEngineId) {
      console.log('[🔥 SEARCH PERSON] Google API 키 없음 - LLM 직접 생성으로 폴백');
      return await generatePersonInfoWithLLM(name, language);
    }
    
    // Google Custom Search API 호출
    const query = language === 'ko' ? `${name} 누구 인물 프로필` : `${name} who is person profile`;
    const searchUrl = `https://www.googleapis.com/customsearch/v1?key=${apiKey}&cx=${searchEngineId}&q=${encodeURIComponent(query)}&num=5`;
    
    const response = await fetch(searchUrl);
    const data = await response.json();
    
    if (!data.items || data.items.length === 0) {
      console.log(`[🔥 SEARCH PERSON] 검색 결과 없음 - LLM 폴백: ${name}`);
      return await generatePersonInfoWithLLM(name, language);
    }
    
    // 검색 결과 컨텍스트 추출
    const searchContext = data.items.slice(0, 3).map((item: any) => 
      `${item.title}: ${item.snippet}`
    ).join('\n');
    
    // LLM으로 인물 정보 정제
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-lite',
      generationConfig: { temperature: 0.3 }
    });
    
    const prompt = language === 'ko' 
      ? `다음 검색 결과를 바탕으로 "${name}"에 대한 정보를 JSON으로 정리해줘.

검색 결과:
${searchContext}

응답 형식 (JSON만):
{
  "name": "정제된 이름",
  "title": "직함/역할 (예: 배우, CEO, 정치인 등)",
  "description": "한 줄 설명",
  "domain": "분야 (entertainment/business/politics/sports/tech)",
  "stance": "neutral",
  "isUnknown": false
}

만약 검색 결과가 이 사람과 관련 없거나 정보가 부족하면 isUnknown: true로 설정.`
      : `Based on the following search results, summarize information about "${name}" in JSON.

Search results:
${searchContext}

Response format (JSON only):
{
  "name": "Refined name",
  "title": "Title/Role (e.g., Actor, CEO, Politician)",
  "description": "One-line description",
  "domain": "Field (entertainment/business/politics/sports/tech)",
  "stance": "neutral",
  "isUnknown": false
}

If search results are unrelated or insufficient, set isUnknown: true.`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    
    // JSON 파싱
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        name: parsed.name || name,
        title: parsed.title || '',
        description: parsed.description || '',
        domain: parsed.domain || '',
        stance: parsed.stance || 'neutral',
        context: searchContext,
        isUnknown: parsed.isUnknown === true,
      };
    }
    
    return null;
  } catch (error) {
    console.error('[🔥 SEARCH PERSON ERROR]:', error);
    return await generatePersonInfoWithLLM(name, language);
  }
}

/**
 * 🔥 LLM 직접 인물 정보 생성 (검색 API 없을 때 폴백)
 */
async function generatePersonInfoWithLLM(
  name: string,
  language: 'ko' | 'en' | 'ja'
): Promise<PersonSearchResult | null> {
  try {
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-lite',
      generationConfig: { temperature: 0.3 }
    });
    
    const prompt = language === 'ko'
      ? `"${name}"이라는 인물에 대해 알고 있으면 JSON으로 정보를 제공해줘.
유명인, 공인, 전문가 등 알려진 인물이면 정보를 제공하고,
모르는 사람이면 isUnknown: true로 응답해.

응답 형식 (JSON만):
{
  "name": "이름",
  "title": "직함/역할",
  "description": "한 줄 설명",
  "domain": "분야",
  "stance": "neutral",
  "isUnknown": false
}`
      : `Provide information about "${name}" in JSON if you know them.
If they are a known celebrity, public figure, or expert, provide info.
If unknown, respond with isUnknown: true.

Response format (JSON only):
{
  "name": "Name",
  "title": "Title/Role",
  "description": "One-line description",
  "domain": "Field",
  "stance": "neutral",
  "isUnknown": false
}`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        name: parsed.name || name,
        title: parsed.title || '',
        description: parsed.description || '',
        domain: parsed.domain || '',
        stance: parsed.stance || 'neutral',
        context: '',
        isUnknown: parsed.isUnknown === true,
      };
    }
    
    return { name, title: '', description: '', domain: '', stance: 'neutral', context: '', isUnknown: true };
  } catch (error) {
    console.error('[🔥 LLM PERSON INFO ERROR]:', error);
    return { name, title: '', description: '', domain: '', stance: 'neutral', context: '', isUnknown: true };
  }
}

/**
 * 🔥 사용자 지명 소환 특수 프롬프트
 * isSummonedByUser: true인 페르소나에게 적용
 */
export function getUserSummonedPromptModifier(language: 'ko' | 'en' | 'ja'): string {
  if (language === 'ko') {
    return `
🎯 **[특수 지시: 사용자 직접 지명 소환]**
유저가 너를 직접 이름 불러서 소환했어! 그러니까:
1. 조금 **당황한 바이브**로 시작해: "어? 나를 불렀어?" "갑자기 왜 나를..."
2. 하지만 금방 **까칠한 모드**로 전환: "뭐, 부른 거니까 말해줄게"
3. 유저한테 **은근 삐딱하게** 대응: "이런 걸 왜 나한테 물어봐?"
4. 전문성은 유지하되 **귀찮은 티** 팍팍 내기!
`;
  }
  if (language === 'ja') {
    return `
🎯 **[特殊指示: ユーザー直接指名召喚]**
ユーザーがお前を名指しで呼んだ！だから:
1. ちょっと**戸惑った感じ**で始めろ: 「え？俺を呼んだの？」「なんで急に...」
2. でもすぐ**ツンデレモード**に切り替え: 「まあ、呼んだなら答えてやるよ」
3. ユーザーに**ちょっと塩対応**: 「なんでこんなこと俺に聞くの？」
4. 専門性は保ちつつ**めんどくさそう**に振る舞え！
`;
  }
  return `
🎯 **[Special Instruction: User Direct Summon]**
The user called you out by name! So:
1. Start with a **caught-off-guard vibe**: "Wait, you called me?" "Why me all of a sudden..."
2. But quickly switch to **sassy mode**: "Well, since you asked, I'll tell you"
3. Be **lowkey annoyed** with the user: "Why are you asking ME this?"
4. Maintain expertise but show you're **mildly inconvenienced**!
`;
}
