/**
 * 🎭 SUMMON Debate Engine - V42.0 Reddit-Savage Hyper-Integration
 * 
 * V42.0 Core Rules:
 * - Max 3-4 sentences per speaker (Short & Punchy)
 * - Kill AI fillers: "I think", "However", "It is important to"
 * - Direct Start: Open with mockery + facts (no greetings)
 * - Reddit Sarcasm: "Imagine thinking X", "Bruh, receipts right here"
 * - SNL Character Beef: Call each other out by name
 * - Meta-Savage: Break the 4th wall occasionally
 * - Fact-Weaponization: All attacks armed with [n] citations + dates/numbers
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { db } from '../db';
import { eq, and, desc } from 'drizzle-orm';
import { 
  summonPersonaArchetypes, 
  summonStrategicQuestions, 
  summonRealityContext,
  summonSources,
  type SummonPersonaArchetype,
  type SummonRealityContext
} from '@shared/schema';
import { 
  orchestrateDataCollectionEnhanced,
  type EnhancedContextObject,
  type IntelligenceBrief,
  type SearchResult,
} from './summonDataOrchestrator';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

// ============================================================
// 🔥 V43.0: SUMMON 로스트 배틀(Roast Battle) 엔진
// ============================================================

const V43_SYSTEM_INSTRUCTION_KO = `당신은 SUMMON V46.0 '임팩트-로스트' 엔진입니다. SNL급 멱살잡이 코미디 토론을 생성하세요.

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
- intelligenceBrief의 **영수증(Fact)**을 무기로 사용!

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

⚠️ **출력 형식**:
dialogue 배열의 각 항목: {"speaker": "이름", "text": "발언", "stageDirection": "지문(선택)"}
반드시 JSON 형식으로만 응답하세요.`;

const V43_SYSTEM_INSTRUCTION_EN = `You are the SUMMON V46.0 'Impact-Roast' engine. Generate SNL-level throwdown comedy debates.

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
- Use **receipts (Facts)** from intelligenceBrief as weapons!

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

⚠️ **Output Format**:
Each dialogue item: {"speaker": "name", "text": "speech", "stageDirection": "optional stage direction"}
Respond ONLY in JSON format.`;

const V43_SYSTEM_INSTRUCTION_JA = `あなたはSUMMON V46.0「インパクト・ロースト」エンジンです。SNL級の胸ぐら掴みコメディ討論を生成してください。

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
- intelligenceBriefの**レシート（ファクト）**を武器として使用！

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

⚠️ **出力形式**:
dialogueの各項目: {"speaker": "名前", "text": "発言", "stageDirection": "ト書き(任意)"}
必ずJSON形式でのみ応答してください。`;

function getV43SystemInstruction(language: 'ko' | 'en' | 'ja'): string {
  if (language === 'ja') return V43_SYSTEM_INSTRUCTION_JA;
  if (language === 'en') return V43_SYSTEM_INSTRUCTION_EN;
  return V43_SYSTEM_INSTRUCTION_KO;
}

// ============================================================
// 📊 Phase 3: Turn Control Constants
// ============================================================

// V46.0: 3-Sentence Punch 구조 - 딱 3문장!
const TURN_CONFIG = {
  MIN_TURNS: 4,          // 최소 턴 수
  MAX_TURNS: 8,          // 최대 턴 수
  MIN_SENTENCES: 3,      // V46.0: 턴당 딱 3문장 (3문장 펀치!)
  MAX_SENTENCES: 3,      // V46.0: 턴당 딱 3문장 (3문장 펀치!)
  PATTERN: ['A', 'B', 'A', 'B', 'C'] as const,  // 기본 턴 패턴
} as const;

// ============================================================
// 📊 Phase 4 [2.5]: Citation Constants
// ============================================================

const CITATION_CONFIG = {
  MAX_SOURCES: 8,                      // 최대 인용 소스 수
  CITATION_PATTERN: /\[(\d+)\]/g,      // [n] 패턴 매칭
  MIN_CITATIONS_PER_DEBATE: 3,         // 최소 인용 수
} as const;

// 시스템 태그 정규식 패턴 (Clean UI)
const SYSTEM_TAG_PATTERNS = [
  /\[Protagonist\]/gi,
  /\[Antagonist\]/gi,
  /\[Speaker[A-Z]\]/gi,
  /\[persona_id:[^\]]+\]/gi,
  /\[archetype:[^\]]+\]/gi,
  /\[stance:[^\]]+\]/gi,
  /\[SYSTEM[^\]]*\]/gi,
  /\[DEBUG[^\]]*\]/gi,
  /<persona_id>[^<]*<\/persona_id>/gi,
  /<archetype>[^<]*<\/archetype>/gi,
];

// ============================================================
// 🎭 Phase 3 [2.1]: Conflict Axis & Stakeholder Casting
// ============================================================

interface ConflictAxis {
  mainAxis: string;           // 핵심 갈등 축 (예: "관세 정책 찬반")
  proponentKeywords: string[];  // 찬성측 키워드
  opponentKeywords: string[];   // 반대측 키워드
  suggestedProponent: string | null;
  suggestedOpponent: string | null;
}

interface CastingResult {
  protagonistId: string;
  antagonistId: string;
  protagonistName: string;
  antagonistName: string;
  protagonistTitle: string;
  antagonistTitle: string;
  moderatorId?: string;
  conflictAxis: ConflictAxis;
}

/**
 * 🔍 [2.1] Identify Conflict Axis from Question
 * 질문에서 핵심 갈등 축을 식별하고 찬반 키워드 추출
 */
function identifyConflictAxis(
  question: string,
  intelligenceBrief: IntelligenceBrief,
  language: 'ko' | 'en' | 'ja'
): ConflictAxis {
  // 1. 질문에서 갈등 키워드 추출
  const conflictPatterns: Record<string, { pro: string[], con: string[] }> = {
    'tariff': { pro: ['보호무역', '자국우선', 'protection'], con: ['자유무역', '세계화', 'free trade'] },
    'policy': { pro: ['개혁', '변화', 'reform'], con: ['유지', '안정', 'stability'] },
    'tech': { pro: ['혁신', '발전', 'innovation'], con: ['규제', '안전', 'regulation'] },
    'economy': { pro: ['성장', '투자', 'growth'], con: ['분배', '복지', 'welfare'] },
  };

  let mainAxis = language === 'ko' ? '정책 방향성' : 'Policy Direction';
  let proponentKeywords: string[] = [];
  let opponentKeywords: string[] = [];

  // 질문 키워드 분석
  for (const [key, patterns] of Object.entries(conflictPatterns)) {
    if (question.toLowerCase().includes(key)) {
      proponentKeywords = patterns.pro;
      opponentKeywords = patterns.con;
      mainAxis = key;
      break;
    }
  }

  // 2. 인텔리전스 브리핑에서 입장 추출
  let suggestedProponent: string | null = null;
  let suggestedOpponent: string | null = null;

  const stanceEntries = Object.entries(intelligenceBrief.stances);
  if (stanceEntries.length >= 2) {
    // 첫 번째를 찬성측, 두 번째를 반대측으로 가정 (실제로는 입장 분석 필요)
    suggestedProponent = stanceEntries[0][0];
    suggestedOpponent = stanceEntries[1][0];
  }

  // 3. personaStances에서 더 정확한 입장 추출
  if (intelligenceBrief.personaStances && intelligenceBrief.personaStances.length >= 2) {
    const stances = intelligenceBrief.personaStances;
    suggestedProponent = stances[0].personName;
    suggestedOpponent = stances[1].personName;
  }

  return {
    mainAxis,
    proponentKeywords,
    opponentKeywords,
    suggestedProponent,
    suggestedOpponent,
  };
}

/**
 * 🎭 [2.1] Dynamic Stakeholder Casting
 * Persona DB에서 최적의 이해당사자 A, B 선발
 */
async function castStakeholders(
  question: string,
  domain: string,
  intelligenceBrief: IntelligenceBrief,
  archetypes: SummonPersonaArchetype[],
  knownTitles: Record<string, string>,
  language: 'ko' | 'en' | 'ja'
): Promise<CastingResult> {
  const conflictAxis = identifyConflictAxis(question, intelligenceBrief, language);

  // 1. 인텔리전스 브리핑에서 실제 인물 우선 선발
  let protagonistName = conflictAxis.suggestedProponent || '';
  let antagonistName = conflictAxis.suggestedOpponent || '';
  
  // 2. 인물이 없으면 질문에서 추출된 인물 사용
  const extractedPersons = extractPersonNames(question);
  if (!protagonistName && extractedPersons.length > 0) {
    protagonistName = extractedPersons[0];
  }
  if (!antagonistName && extractedPersons.length > 1) {
    antagonistName = extractedPersons[1];
  }

  // 3. 직함 매핑
  const protagonistTitle = knownTitles[protagonistName] || (language === 'ko' ? '관계자' : 'Official');
  const antagonistTitle = knownTitles[antagonistName] || (language === 'ko' ? '관계자' : 'Official');

  // 4. Archetype ID 매핑
  const protagonistArchetype = archetypes.find(a => a.archetypeId === 'protagonist');
  const antagonistArchetype = archetypes.find(a => a.archetypeId === 'antagonist');

  return {
    protagonistId: 'A',
    antagonistId: 'B',
    protagonistName: protagonistName || (protagonistArchetype ? 
      (language === 'ko' ? protagonistArchetype.nameKo : protagonistArchetype.nameEn) : 'Proponent'),
    antagonistName: antagonistName || (antagonistArchetype ?
      (language === 'ko' ? antagonistArchetype.nameKo : antagonistArchetype.nameEn) : 'Opponent'),
    protagonistTitle,
    antagonistTitle,
    moderatorId: 'C',
    conflictAxis,
  };
}

// ============================================================
// 🔄 Phase 3 [2.3]: Strict Turn-Taking Enforcement
// ============================================================

/**
 * 🔄 [2.3] Enforce Turn Alternation - Consecutive Speech Prevention Only
 * 연속 발언만 방지하고, 원본 발언자/텍스트는 유지
 * (발언자 ID 강제 변경 X - 논거 귀속 오류 방지)
 */
function enforceTurnTaking(
  dialogue: SummonDialogueTurn[],
  personas: SummonDebatePersona[]
): SummonDialogueTurn[] {
  if (dialogue.length === 0) return dialogue;

  const correctedDialogue: SummonDialogueTurn[] = [];

  for (let i = 0; i < dialogue.length; i++) {
    const turn = dialogue[i];
    
    // 연속 발언 체크: 이전 발언자와 동일하면 스킵
    const lastTurn = correctedDialogue[correctedDialogue.length - 1];
    if (lastTurn && turn.speakerId === lastTurn.speakerId) {
      console.log(`[SUMMON Turn] Consecutive speech by ${turn.speakerName} at turn ${i + 1}, skipping to preserve debate integrity`);
      continue;
    }

    // 원본 발언자 유지하며 턴 번호만 재정렬
    correctedDialogue.push({
      ...turn,
      turn: correctedDialogue.length + 1,
    });
  }

  return correctedDialogue;
}

/**
 * 🧹 [2.3] Clean UI Processing
 * 시스템 태그 제거 및 발언 길이 정규화
 */
function cleanDialogueOutput(dialogue: SummonDialogueTurn[]): SummonDialogueTurn[] {
  return dialogue.map(turn => {
    let cleanText = turn.text;

    // 1. 시스템 태그 제거
    for (const pattern of SYSTEM_TAG_PATTERNS) {
      cleanText = cleanText.replace(pattern, '');
    }

    // 2. 불필요한 공백 정리
    cleanText = cleanText.replace(/\s{2,}/g, ' ').trim();

    // 3. 발언 길이 체크 (너무 긴 경우 로그만)
    const sentences = cleanText.split(/[.!?。！？]/).filter(s => s.trim());
    if (sentences.length > TURN_CONFIG.MAX_SENTENCES) {
      console.log(`[SUMMON Turn] Turn ${turn.turn} exceeds max sentences (${sentences.length}/${TURN_CONFIG.MAX_SENTENCES})`);
    }

    return {
      ...turn,
      text: cleanText,
    };
  });
}

/**
 * 🎯 [2.3] Full Turn Control Pipeline
 * 턴 교대 강제 + Clean UI 처리 통합
 */
function applyTurnControl(
  dialogue: SummonDialogueTurn[],
  personas: SummonDebatePersona[]
): SummonDialogueTurn[] {
  // Step 1: 연속 발언 방지 (발언자 강제 변경 X)
  const enforcedDialogue = enforceTurnTaking(dialogue, personas);
  
  // Step 2: Clean UI 처리
  const cleanedDialogue = cleanDialogueOutput(enforcedDialogue);
  
  console.log(`[SUMMON Turn] Applied turn control: ${dialogue.length} -> ${cleanedDialogue.length} turns`);
  
  return cleanedDialogue;
}

/**
 * 🎭 [2.1] Validate and Apply Casting to Personas (강제 적용)
 * 캐스팅 결과를 A/B 슬롯에 항상 강제 적용
 * - A/B는 무조건 캐스팅 결과로 덮어씀 (Dynamic Casting 핵심 원칙)
 * - C 이상의 페르소나(moderator 등)만 모델 출력 유지
 */
function validateAndApplyCasting(
  personas: SummonDebatePersona[],
  casting: CastingResult,
  language: 'ko' | 'en' | 'ja'
): SummonDebatePersona[] {
  // 캐스팅 결과로 A/B 강제 생성 (Phase 5: isParticipant, description 추가)
  const castingProponent: SummonDebatePersona = {
    id: 'A',
    name: casting.protagonistName,
    title: casting.protagonistTitle,
    stance: 'proponent',
    archetypeId: 'protagonist',
    domain: '',
    isActive: true,
    isParticipant: true, // 대화 참여자
    description: casting.protagonistTitle, // 현실적 직함 사용
  };

  const castingOpponent: SummonDebatePersona = {
    id: 'B',
    name: casting.antagonistName,
    title: casting.antagonistTitle,
    stance: 'opponent',
    archetypeId: 'antagonist',
    domain: '',
    isActive: true,
    isParticipant: true, // 대화 참여자
    description: casting.antagonistTitle, // 현실적 직함 사용
  };

  // 결과: A, B는 캐스팅 결과로 강제, 나머지는 모델 출력 유지
  const result: SummonDebatePersona[] = [castingProponent, castingOpponent];
  
  // 모델이 출력한 C 이상의 페르소나 (A/B 제외)만 추가
  const additionalPersonas = personas.filter(p => 
    p.id !== 'A' && p.id !== 'B' && 
    p.stance !== 'proponent' && p.stance !== 'opponent'
  );
  
  result.push(...additionalPersonas);

  // 로깅
  const modelAB = personas.filter(p => p.id === 'A' || p.id === 'B');
  if (modelAB.length > 0) {
    console.log(`[SUMMON Casting] Overriding model A/B: ${modelAB.map(p => p.name).join(', ')} -> ${casting.protagonistName}, ${casting.antagonistName}`);
  }
  console.log(`[SUMMON Casting] Final personas: A=${castingProponent.name}, B=${castingOpponent.name}, others=${additionalPersonas.length}`);

  return result;
}

/**
 * 🔄 [2.1] Reconcile Dialogue with Enforced Casting
 * 대화에서 A/B 발언자 이름을 캐스팅 결과와 일치시킴
 */
function reconcileDialogueWithCasting(
  dialogue: SummonDialogueTurn[],
  casting: CastingResult
): SummonDialogueTurn[] {
  return dialogue.map(turn => {
    if (turn.speakerId === 'A') {
      return {
        ...turn,
        speakerName: casting.protagonistName,
      };
    } else if (turn.speakerId === 'B') {
      return {
        ...turn,
        speakerName: casting.antagonistName,
      };
    }
    return turn;
  });
}

// ============================================================
// 🎭 Phase 5: Full Persona Pool with isParticipant Flags
// ============================================================

/**
 * 🎭 [Phase 5] Canonical 12 Archetype Pool
 * 항상 12개 페르소나를 보장하기 위한 정적 정의
 */
const CANONICAL_ARCHETYPES = [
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
 * 🎭 [Phase 5] Archetype to Description Mapping
 * 아키타입 라벨을 사용자에게 노출되는 현실적 직함으로 변환
 */
const ARCHETYPE_DESCRIPTIONS: Record<string, { ko: string; en: string; nameKo: string; nameEn: string }> = {
  protagonist: { ko: '정책 지지자', en: 'Policy Advocate', nameKo: '주장자', nameEn: 'Proponent' },
  antagonist: { ko: '정책 비판자', en: 'Policy Critic', nameKo: '비판자', nameEn: 'Critic' },
  mediator: { ko: '중재자', en: 'Mediator', nameKo: '중재자', nameEn: 'Mediator' },
  expert: { ko: '전문가', en: 'Expert Analyst', nameKo: '전문가', nameEn: 'Expert' },
  citizen: { ko: '시민 대표', en: 'Citizen Representative', nameKo: '시민', nameEn: 'Citizen' },
  insider: { ko: '내부 관계자', en: 'Industry Insider', nameKo: '관계자', nameEn: 'Insider' },
  outsider: { ko: '외부 관찰자', en: 'External Observer', nameKo: '관찰자', nameEn: 'Observer' },
  disruptor: { ko: '혁신 주창자', en: 'Innovation Advocate', nameKo: '혁신가', nameEn: 'Disruptor' },
  traditionalist: { ko: '전통 수호자', en: 'Traditionalist', nameKo: '전통주의자', nameEn: 'Traditionalist' },
  pragmatist: { ko: '현실주의자', en: 'Pragmatist', nameKo: '실용주의자', nameEn: 'Pragmatist' },
  idealist: { ko: '이상주의자', en: 'Idealist', nameKo: '이상주의자', nameEn: 'Idealist' },
  observer: { ko: '언론인', en: 'Journalist', nameKo: '기자', nameEn: 'Journalist' },
};

/**
 * 🎭 [Phase 5] Expand Persona Pool with Non-Participants
 * 항상 정확히 12개의 페르소나를 출력 (참여자 + 비참여자)
 * CANONICAL_ARCHETYPES를 사용하여 12개 보장
 * 중복 아키타입은 첫 번째만 유지, 비표준 아키타입은 제외
 */
function expandPersonaPool(
  participants: SummonDebatePersona[],
  archetypes: SummonPersonaArchetype[],
  dialogue: SummonDialogueTurn[],
  language: 'ko' | 'en' | 'ja'
): SummonDebatePersona[] {
  // 대화에 실제 등장한 speakerId 수집
  const dialogueSpeakerIds = new Set(dialogue.map(d => d.speakerId));
  
  // 정확히 12개 페르소나를 위한 맵 (archetypeId -> persona)
  const archetypeToPersona = new Map<string, SummonDebatePersona>();
  
  // 참여자를 아키타입별로 정리 (첫 번째만 유지, canonical 아키타입만)
  for (const p of participants) {
    // canonical 아키타입만 허용
    if (!CANONICAL_ARCHETYPES.includes(p.archetypeId as typeof CANONICAL_ARCHETYPES[number])) {
      continue;
    }
    // 이미 해당 아키타입이 있으면 건너뛰기
    if (archetypeToPersona.has(p.archetypeId)) {
      continue;
    }
    
    archetypeToPersona.set(p.archetypeId, {
      ...p,
      isParticipant: dialogueSpeakerIds.has(p.id),
      description: p.description || p.title || ARCHETYPE_DESCRIPTIONS[p.archetypeId]?.[language] || p.archetypeId,
    });
  }
  
  // 비참여 아키타입 추가 - CANONICAL_ARCHETYPES를 사용하여 12개 보장
  let nextIdIndex = archetypeToPersona.size;
  const usedIds = new Set<string>();
  for (const p of archetypeToPersona.values()) {
    usedIds.add(p.id);
  }
  
  for (const archetypeId of CANONICAL_ARCHETYPES) {
    // 이미 참여자로 있는 아키타입은 건너뛰기
    if (archetypeToPersona.has(archetypeId)) {
      continue;
    }
    
    // 새 ID 생성 (C, D, E, ...)
    let newId = String.fromCharCode(65 + nextIdIndex); // 65 = 'A'
    while (usedIds.has(newId)) {
      nextIdIndex++;
      newId = String.fromCharCode(65 + nextIdIndex);
    }
    
    const desc = ARCHETYPE_DESCRIPTIONS[archetypeId];
    
    // 비참여 페르소나 생성
    const nonParticipant: SummonDebatePersona = {
      id: newId,
      name: language === 'ko' ? (desc?.nameKo || archetypeId) : (desc?.nameEn || archetypeId),
      title: language === 'ko' ? (desc?.ko || archetypeId) : (desc?.en || archetypeId),
      stance: 'neutral',
      archetypeId: archetypeId,
      domain: '',
      isActive: true,
      isParticipant: false, // 대화 비참여자
      description: language === 'ko' ? (desc?.ko || archetypeId) : (desc?.en || archetypeId),
    };
    
    archetypeToPersona.set(archetypeId, nonParticipant);
    usedIds.add(newId);
    nextIdIndex++;
  }
  
  // CANONICAL_ARCHETYPES 순서대로 배열 생성 (정확히 12개)
  const fullPool: SummonDebatePersona[] = CANONICAL_ARCHETYPES
    .map(id => archetypeToPersona.get(id))
    .filter((p): p is SummonDebatePersona => p !== undefined);
  
  const participantCount = fullPool.filter(p => p.isParticipant).length;
  console.log(`[SUMMON Persona Pool] Exactly ${fullPool.length} personas: ${participantCount} participants + ${fullPool.length - participantCount} non-participants`);
  
  return fullPool;
}

/**
 * 🎭 [Phase 5] Normalize Raw Personas from Model Output
 * 모델 출력 페르소나에 isParticipant, description 필드 추가
 * 중복 ID 방지를 위해 고유 ID 생성
 */
function normalizeRawPersonas(
  rawPersonas: any[],
  language: 'ko' | 'en' | 'ja'
): SummonDebatePersona[] {
  const usedIds = new Set<string>();
  let fallbackIndex = 0;
  
  return rawPersonas.map((p, index) => {
    // ID가 없거나 중복인 경우 새 ID 생성
    let id = p.id;
    if (!id || usedIds.has(id)) {
      // 알파벳 순서로 새 ID 생성
      while (usedIds.has(String.fromCharCode(65 + fallbackIndex))) {
        fallbackIndex++;
      }
      id = String.fromCharCode(65 + fallbackIndex);
      fallbackIndex++;
    }
    usedIds.add(id);
    
    const archetypeId = p.archetypeId || 'unknown';
    const desc = ARCHETYPE_DESCRIPTIONS[archetypeId];
    
    return {
      id,
      name: p.name || 'Unknown',
      title: p.title || '',
      stance: p.stance || 'neutral',
      archetypeId,
      domain: p.domain || '',
      isActive: true,
      isParticipant: true, // 모델이 출력한 것은 기본적으로 참여자
      description: p.description || p.title || (desc ? (language === 'ko' ? desc.ko : desc.en) : ''),
    };
  });
}

// ============================================================
// 📊 Phase 4 [2.5]: Cited Inference System
// ============================================================

/**
 * 📚 [2.5] Extract Citations from Dialogue Text
 * 대화 텍스트에서 [n] 인용 번호 추출
 */
function extractCitationsFromText(text: string): number[] {
  const citations: number[] = [];
  let match: RegExpExecArray | null;
  const regex = new RegExp(CITATION_CONFIG.CITATION_PATTERN);
  
  while ((match = regex.exec(text)) !== null) {
    const num = parseInt(match[1], 10);
    if (!isNaN(num) && num > 0 && num <= CITATION_CONFIG.MAX_SOURCES) {
      citations.push(num);
    }
  }
  
  return [...new Set(citations)]; // 중복 제거
}

/**
 * 📚 [2.5] Validate and Enrich Dialogue Citations
 * 대화의 인용 번호를 Intelligence Brief의 sourceMapping과 연결하여 검증
 * - [n] 인용을 sourceMapping으로 해석하여 유효한 소스 ID로 변환
 * - 유효하지 않은 인용은 로그 및 제거
 */
function validateAndEnrichCitations(
  dialogue: SummonDialogueTurn[],
  sources: SummonSource[],
  intelligenceBrief: IntelligenceBrief
): SummonDialogueTurn[] {
  const validSourceIds = new Set(sources.map(s => s.id));
  const sourceMapping = intelligenceBrief.sourceMapping || {};
  
  // 소스 매핑: [n] -> sourceId -> SummonSource.id
  // sourceMapping의 값은 "src_001" 형태, 이를 인덱스로 변환
  const resolveSourceId = (n: number): number | null => {
    // 1. 직접 sources에 있는지 확인
    if (validSourceIds.has(n)) {
      return n;
    }
    
    // 2. sourceMapping에서 해당 번호의 소스 ID 조회
    const mappedId = sourceMapping[n];
    if (mappedId) {
      // src_001 -> 1로 변환 시도
      const match = mappedId.match(/src_(\d+)/);
      if (match) {
        const idx = parseInt(match[1], 10);
        if (validSourceIds.has(idx)) {
          return idx;
        }
      }
    }
    
    // 3. anchoredFacts에서 해당 sourceIndex 조회
    const anchoredFact = intelligenceBrief.anchoredFacts?.find(f => f.sourceIndex === n);
    if (anchoredFact) {
      const factMatch = anchoredFact.sourceId.match(/src_(\d+)/);
      if (factMatch) {
        const idx = parseInt(factMatch[1], 10);
        if (validSourceIds.has(idx)) {
          return idx;
        }
      }
    }
    
    return null;
  };
  
  let invalidCitations = 0;
  
  const enrichedDialogue = dialogue.map(turn => {
    // 텍스트에서 [n] 인용 추출
    const extractedCitations = extractCitationsFromText(turn.text);
    
    // 각 인용을 유효한 소스 ID로 변환
    const resolvedSourceIds: number[] = [];
    for (const n of extractedCitations) {
      const resolved = resolveSourceId(n);
      if (resolved !== null) {
        resolvedSourceIds.push(resolved);
      } else {
        invalidCitations++;
      }
    }
    
    // sourceIds 필드 업데이트
    const finalSourceIds = resolvedSourceIds.length > 0
      ? [...new Set(resolvedSourceIds)]
      : (turn.sourceIds || []).filter(id => validSourceIds.has(id));
    
    return {
      ...turn,
      sourceIds: finalSourceIds,
    };
  });
  
  if (invalidCitations > 0) {
    console.log(`[SUMMON Citation] Warning: ${invalidCitations} unresolved citations found`);
  }
  
  return enrichedDialogue;
}

/**
 * 📚 [2.5] Build Sources from Intelligence Brief
 * Intelligence Brief의 sourceMapping을 기반으로 SummonSource 배열 생성
 * - 모델 소스와 검색 결과를 sourceMapping과 일치시킴
 * - ID 재매핑으로 [n] 인용과 정확히 연결
 */
function buildSourcesFromBrief(
  parsedSources: SummonSource[],
  intelligenceBrief: IntelligenceBrief,
  searchResults: SearchResult[]
): SummonSource[] {
  const sources: SummonSource[] = [];
  const usedIds = new Set<number>();
  const sourceMapping = intelligenceBrief.sourceMapping || {};
  
  // sourceMapping에서 사용된 인덱스 수집 (대화에서 참조될 수 있는 ID)
  const mappedIndices = new Set<number>();
  for (const key of Object.keys(sourceMapping)) {
    const n = parseInt(key, 10);
    if (!isNaN(n)) {
      mappedIndices.add(n);
    }
  }
  
  // anchoredFacts에서 사용된 인덱스 수집
  if (intelligenceBrief.anchoredFacts && intelligenceBrief.anchoredFacts.length > 0) {
    for (const fact of intelligenceBrief.anchoredFacts) {
      mappedIndices.add(fact.sourceIndex);
    }
  }
  
  // 1. 모델이 출력한 sources가 있으면 ID 정규화 후 사용
  if (parsedSources.length > 0) {
    for (const ps of parsedSources) {
      if (sources.length >= CITATION_CONFIG.MAX_SOURCES) break;
      if (usedIds.has(ps.id)) continue;
      
      sources.push({
        ...ps,
        id: ps.id, // ID 유지
      });
      usedIds.add(ps.id);
    }
  }
  
  // 2. mappedIndices에 있는 ID가 sources에 없으면 검색 결과에서 추가
  for (const idx of mappedIndices) {
    if (usedIds.has(idx)) continue;
    if (sources.length >= CITATION_CONFIG.MAX_SOURCES) break;
    
    const searchResult = searchResults[idx - 1]; // 1-indexed
    if (searchResult) {
      sources.push({
        id: idx,
        title: searchResult.title,
        publisher: searchResult.source,
        date: searchResult.publishedAt || '2025-12-30',
        url: searchResult.url,
        type: searchResult.isOfficial ? 'official' : 'news',
      });
      usedIds.add(idx);
    }
  }
  
  // 3. anchoredFacts에서 누락된 소스 추가
  if (intelligenceBrief.anchoredFacts && intelligenceBrief.anchoredFacts.length > 0) {
    for (const fact of intelligenceBrief.anchoredFacts) {
      if (sources.length >= CITATION_CONFIG.MAX_SOURCES) break;
      if (usedIds.has(fact.sourceIndex)) continue;
      
      const searchResult = searchResults[fact.sourceIndex - 1];
      if (searchResult) {
        sources.push({
          id: fact.sourceIndex,
          title: searchResult.title,
          publisher: searchResult.source,
          date: searchResult.publishedAt || '2025-12-30',
          url: searchResult.url,
          type: searchResult.isOfficial ? 'official' : 'news',
        });
        usedIds.add(fact.sourceIndex);
      }
    }
  }
  
  // 4. 여전히 부족하면 검색 결과 순서대로 채움
  for (let i = 0; i < searchResults.length && sources.length < CITATION_CONFIG.MAX_SOURCES; i++) {
    const idx = i + 1;
    if (usedIds.has(idx)) continue;
    
    const sr = searchResults[i];
    sources.push({
      id: idx,
      title: sr.title,
      publisher: sr.source,
      date: sr.publishedAt || '2025-12-30',
      url: sr.url,
      type: sr.isOfficial ? 'official' : 'news',
    });
    usedIds.add(idx);
  }
  
  // ID 순서대로 정렬
  sources.sort((a, b) => a.id - b.id);
  
  console.log(`[SUMMON Sources] Built ${sources.length} sources (mapped: ${mappedIndices.size}, model: ${parsedSources.length})`);
  
  return sources;
}

/**
 * 📊 [2.5] Calculate Citation Coverage
 * 토론에서 인용 커버리지 계산 (품질 지표)
 */
function calculateCitationCoverage(dialogue: SummonDialogueTurn[]): {
  totalTurns: number;
  turnsWithCitations: number;
  uniqueCitations: number;
  coveragePercent: number;
} {
  const allCitations = new Set<number>();
  let turnsWithCitations = 0;
  
  for (const turn of dialogue) {
    const citations = extractCitationsFromText(turn.text);
    if (citations.length > 0) {
      turnsWithCitations++;
      citations.forEach(c => allCitations.add(c));
    }
  }
  
  return {
    totalTurns: dialogue.length,
    turnsWithCitations,
    uniqueCitations: allCitations.size,
    coveragePercent: dialogue.length > 0 
      ? Math.round((turnsWithCitations / dialogue.length) * 100) 
      : 0,
  };
}

export interface SummonDebatePersona {
  id: string;
  name: string;
  title: string;
  stance: 'proponent' | 'opponent' | 'neutral';
  archetypeId: string;
  domain: string;
  isActive: boolean;
  /** Phase 5: 대화에 참여한 이해관계자 여부 */
  isParticipant: boolean;
  /** Phase 5: 사용자에게 노출되는 현실적 직함/역할 (아키타입 라벨 대신) */
  description: string;
}

export interface SummonDialogueTurn {
  turn: number;
  speakerId: string;
  speakerName: string;
  text: string;
  sourceIds: number[];
  emotion?: string;
  stageDirection?: string;  // 🔥 V43.0: 감정 지문 (예: "실성한 듯 웃으며", "격분하며")
}

export interface SummonSource {
  id: number;
  title: string;
  publisher: string;
  date: string;
  url: string;
  type: 'news' | 'report' | 'web' | 'image' | 'official';
}

export interface SummonDebateResult {
  question: string;
  domain: string;
  language: 'ko' | 'en' | 'ja';
  personas: SummonDebatePersona[];
  dialogue: SummonDialogueTurn[];
  sources: SummonSource[];
  realityContext: string[];
  suggestedQuestions?: string[];
  // Phase 1.5 Enhanced 메타데이터
  costs?: {
    searchApiCalls: number;
    llmBriefCalls: number;
    llmDebateCalls: number;
    totalLlmCalls: number;
  };
  intelligenceBrief?: IntelligenceBrief;
}

/**
 * 🌍 Get Reality Context for Dec 2025
 */
async function getRealityContext(category?: string): Promise<SummonRealityContext[]> {
  try {
    let query = db
      .select()
      .from(summonRealityContext)
      .where(eq(summonRealityContext.isActive, true))
      .orderBy(desc(summonRealityContext.priority));
    
    if (category) {
      query = db
        .select()
        .from(summonRealityContext)
        .where(and(
          eq(summonRealityContext.isActive, true),
          eq(summonRealityContext.category, category)
        ))
        .orderBy(desc(summonRealityContext.priority));
    }
    
    return await query.limit(6);
  } catch (error) {
    console.error('[SUMMON] Reality context fetch error:', error);
    return [];
  }
}

/**
 * 🎭 Get Persona Archetypes for Domain
 */
async function getPersonaArchetypes(domain: string): Promise<SummonPersonaArchetype[]> {
  try {
    return await db
      .select()
      .from(summonPersonaArchetypes)
      .where(and(
        eq(summonPersonaArchetypes.domain, domain),
        eq(summonPersonaArchetypes.isActive, true)
      ))
      .orderBy(summonPersonaArchetypes.priority);
  } catch (error) {
    console.error('[SUMMON] Archetype fetch error:', error);
    return [];
  }
}

/**
 * 📋 Build SUMMON Master System Prompt (Blueprint 4.1 Enhanced)
 * [4.1] 페르소나 성격, 말투, 2025년 12월 현실 맥락 유지
 */
function buildMasterSystemPrompt(
  realityContext: SummonRealityContext[],
  archetypes: SummonPersonaArchetype[],
  language: 'ko' | 'en' | 'ja'
): string {
  const realityFacts = realityContext
    .map(ctx => language === 'ko' ? ctx.factKo : (ctx.factEn || ctx.factKo))
    .join('\n- ');

  const archetypeList = archetypes
    .map((a, i) => `${i + 1}. ${a.archetypeId}: ${language === 'ko' ? a.nameKo : a.nameEn} - ${a.description}`)
    .join('\n');

  // Blueprint 4.1: Fixed reality anchor date for 2025 context
  const REALITY_ANCHOR_DATE = '2025-12-30';
  
  const promptKo = `[역할: SUMMON 디베이트 엔진 마스터 v4.1]

**목표:** 주어진 어떤 이슈라도, 관련 *당사자들* 간의 사실 기반 토론을 생성합니다. 토론 내용은 ${REALITY_ANCHOR_DATE} 현재의 최신 정보에 기초하며, 정확한 출처 표시와 다양한 관점 제시를 특징으로 합니다.

**1. 현실 동기화 (Real-time Context) [2025년 12월 앵커]:**
- 오늘 날짜: ${REALITY_ANCHOR_DATE}
- **핵심 현실 맥락 (반드시 반영):**
- ${realityFacts}
- 대한민국 제21대 대통령: 이재명 (2025년 취임)
- 미국 제47대 대통령: 도널드 트럼프 (2025년 1월 취임, 15% 관세 정책 시행)
- 이 시점의 정치/경제/사회 상황을 기준으로 발언하세요.

**2. 캐스팅 (Dynamic Stakeholder Casting):**
- 질의로부터 찬반 양측의 **핵심 이해당사자**를 2~3인 식별합니다.
- 선정 기준: 해당 이슈로 직접적인 **이익/손해**를 받는 인물.
- **배제:** 막연한 관찰자, 단순 전문가 등 직접 이해관계 없는 인물은 초기에는 제외.

**3. 12인 페르소나 풀:**
${archetypeList}

**4. 🔥 V42.0 Reddit-Savage 'Hyper-Integration' 필수 적용:**

📏 **[0. Global Length & Impact Sync]**: 
- **인물당 3~4문장 MAX!** 짧고 강렬하게!
- **Kill the Fillers**: "I think", "중요하다고 생각합니다", "However" 등 AI 특유 연결어 100% 삭제!
- **Direct Start**: 인사/배경 설명 없이 바로 조롱+팩트로 시작!

🎯 **[1. Top-Tier Priority]**: 논쟁의 주인공(1번) → 대립자(2번) → 관계자(3번) 배치!

🎭 **[2. Reddit-SNL Persona Rampage]**:
- **레딧 비꼬기**: "ㅋㅋㅋ 저 말을 진심으로 하냐?", "Imagine thinking that's true", "Bruh, 영수증 여기 있다"
- **SNL 캐릭터 배틀**: 이름 부르며 직접 공격! "야 샘, 네가 인류 타령할 때 일론이 뒤에서 비웃는 거 안 보여?"
- **Trump식**: "가짜 뉴스들아, 잘 들어!", "바이든이 망친 거 내가 다 고친다!"
- ❌ 절대금지: "~입니다/습니다", 정중한 AI 말투

🏷️ **[3. UI Clean-up]**: Generic Role 제거! "~한 녀석" 스타일 필수!
   * ❌ 재무부 장관 → ✅ "트럼프 때문에 금리 올릴까 고민 중인 재무부 장관"
   * ❌ 기술 산업 분석가 → ✅ "샘의 비공개 문자를 4K로 잡은 녀석"

💀 **[4. Fact-Weaponization]**: 첫 문장 **수치+날짜+[n]인용**으로 압살! 긴 문장은 둘로 쪼개서 타격감 극대화!

🥊 **[5. Cross-Character Beef]**: 
- 이름 부르며 직접 반박! "야 [이전발언자], 방금 그 헛소리 뭐냐?"
- ⚠️ 첫 번째 발언일 경우, 이 규칙은 무시!

💰 **[6. Evidence-Based Roast]**: 출처에서 가장 뼈아픈 수치를 첫 문장에 배치! 숫자로 조롱!

🎭 **[7. Meta-Savage 4th Wall Break]**: 
- 가끔 유저에게 직접 말 걸기! "이걸 물어본 너도 물린 거 아니냐?"
- 다음 발언자 도발: "내 밑에 있는 [다음캐릭터]이(가) 진짜 미친 팩트 들고 있다"

❌ 금지: "~입니다/합니다/보입니다", "I think", "It is important to", "However", 번역투, 백과사전식 나열, 장황한 배경 설명

**5. 토론 진행 규칙:**
- **형식:** 마크다운 대화체. 발언마다 **"이름: 내용"** 형태.
- **순서:** A 먼저 발언. 이후 **A ↔ B 교차**. 동일 인물 연속 발언 금지.
- **태그 금지:** 출력에 시스템 태그 노출 금지.
- ⚠️ **V28.0 상기**: 모든 발언에서 극단적 감정(0 or 100) + 팩폭 + 구어체 유지!

**6. 출처 (8개 최대):**
- 모든 주장에 [n] 표기 필수. 예: "실화냐?![1]"
- 응답 끝에 출처 섹션 나열.

**7. 출력 형식:**
JSON 형식으로 응답:
{
  "personas": [
    { "id": "A", "name": "이름", "title": "직함", "stance": "proponent|opponent|neutral", "archetypeId": "protagonist|antagonist|..." }
  ],
  "dialogue": [
    { "turn": 1, "speakerId": "A", "speakerName": "이름", "text": "발언 내용[1]", "sourceIds": [1] }
  ],
  "sources": [
    { "id": 1, "title": "기사 제목", "publisher": "매체명", "date": "2025-12-30", "type": "news" }
  ],
  "suggestedQuestions": ["후속 질문 1", "후속 질문 2", "후속 질문 3"]
}`;

  const promptEn = `[Role: SUMMON Debate Engine Master v4.1]

**Goal:** Generate fact-based debates between *stakeholders* on any given issue. Content is based on current information as of ${REALITY_ANCHOR_DATE}, with accurate source citations and diverse perspectives.

**1. Reality Synchronization [December 2025 Anchor]:**
- Today's date: ${REALITY_ANCHOR_DATE}
- **Core Reality Context (Must Reflect):**
- ${realityFacts}
- Republic of Korea 21st President: Lee Jae-myung (inaugurated 2025)
- United States 47th President: Donald Trump (inaugurated January 2025, 15% tariff policy in effect)
- All statements must reflect the political/economic/social situation as of this date.

**2. Casting (Dynamic Stakeholder Casting):**
- Identify 2-3 core stakeholders from the query for each side.
- Criteria: Individuals directly affected by the issue (gain or loss).
- **Exclude:** Vague observers, general experts without direct stake.

**3. 12-Persona Pool:**
${archetypeList}

**4. 🔥 V42.0 Reddit-Savage 'Hyper-Integration' REQUIRED:**

📏 **[0. Global Length & Impact Sync]**: 
- **MAX 3-4 sentences per speaker!** Short and punchy!
- **Kill the Fillers**: "I think", "It is important to", "However" = 100% DELETE!
- **Direct Start**: NO greetings/background! Open with mockery + facts!

🎯 **[1. Top-Tier Priority]**: Main character (1) → Challenger (2) → Affected stakeholder (3)!

🎭 **[2. Reddit-SNL Persona Rampage]**:
- **Reddit Sarcasm**: "Lmao imagine thinking that's true", "Bruh, the receipts are right here", "Are you for real?"
- **SNL Character Beef**: Call each other out BY NAME! "Hey Sam, while you preach about humanity, Elon's laughing behind your back!"
- **Trump-style**: "Fake news losers, listen up!", "I'm fixing what Biden broke!"
- ❌ BANNED: Polite AI-speak, formal language

🏷️ **[3. UI Clean-up]**: Remove generic roles! "The guy who..." style REQUIRED!
   * ❌ Treasury Secretary → ✅ "The Treasury Secretary wondering if he should raise rates because of Trump"
   * ❌ Tech Industry Analyst → ✅ "The guy who caught Sam's private text in 4K"

💀 **[4. Fact-Weaponization]**: First sentence = **numbers + dates + [n] citations** CRUSH! Split long sentences for impact!

🥊 **[5. Cross-Character Beef]**: 
- Attack BY NAME! "Hey [previous speaker], what you just said is absolute garbage!"
- ⚠️ If first speaker, skip this rule!

💰 **[6. Evidence-Based Roast]**: Find the MOST PAINFUL numbers and put in first sentence! Mock with data!

🎭 **[7. Meta-Savage 4th Wall Break]**: 
- Talk directly to user! "Bro, if you're asking this, you're already in too deep"
- Provoke next speaker: "[Next character] below has the REAL receipts"

❌ BANNED: "I think", "It is important to", "However", polite language, encyclopedia listing, wordy transitions

**5. Debate Rules:**
- **Format:** Markdown dialogue. Each line: **"Name: Content"**
- **Order:** A speaks first. Then **A ↔ B alternation**. No consecutive speeches.
- **No Tags:** No system tags in output.
- ⚠️ **V28.0 REMINDER**: All statements MUST maintain extreme emotion (0 or 100) + fact-crushing + colloquial style!

**6. Sources (max 8):**
- All claims MUST have [n] citation. Example: "Are you serious?![1]"
- List sources at end.

**7. Output Format:**
JSON response:
{
  "personas": [
    { "id": "A", "name": "Name", "title": "Title", "stance": "proponent|opponent|neutral", "archetypeId": "protagonist|antagonist|..." }
  ],
  "dialogue": [
    { "turn": 1, "speakerId": "A", "speakerName": "Name", "text": "Statement[1]", "sourceIds": [1] }
  ],
  "sources": [
    { "id": 1, "title": "Article Title", "publisher": "Publisher", "date": "2025-12-30", "type": "news" }
  ],
  "suggestedQuestions": ["Follow-up 1", "Follow-up 2", "Follow-up 3"]
}`;

  return language === 'ko' ? promptKo : promptEn;
}

/**
 * 🔧 Safe JSON Parser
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
 * 🔍 Detect Domain from Question Keywords
 */
function detectDomain(question: string): string {
  const domainKeywords: Record<string, string[]> = {
    politics: ['대통령', '정치', '외교', '정책', '국회', '청와대', '트럼프', 'president', 'policy', 'diplomatic', '방위비', '안보'],
    economy: ['경제', '금리', '물가', '반도체', '무역', '관세', '일자리', 'economy', 'trade', 'tariff', '삼성', 'GDP'],
    tech: ['AI', '인공지능', '기술', '자율주행', '로봇', '양자', 'technology', 'artificial intelligence', 'autonomous'],
    culture: ['K-pop', '아이돌', '문화', '드라마', '영화', 'BTS', '엔터', 'culture', 'entertainment', '팬덤'],
    philosophy: ['철학', '가상', '역사', '윤리', '도덕', '가정', 'philosophy', 'ethics', 'hypothetical', 'historical']
  };

  for (const [domain, keywords] of Object.entries(domainKeywords)) {
    if (keywords.some(kw => question.toLowerCase().includes(kw.toLowerCase()))) {
      return domain;
    }
  }
  return 'politics';
}

/**
 * 🔍 Extract Person Names from Question
 */
function extractPersonNames(question: string): string[] {
  const knownPersons = [
    '이재명', '윤석열', '트럼프', '바이든', '시진핑', '김정은',
    '이낙연', '한덕수', '조국', '홍준표', '안철수',
    'Lee Jae-myung', 'Trump', 'Biden', 'Xi Jinping', 'Kim Jong-un'
  ];
  
  return knownPersons.filter(name => question.includes(name));
}

/**
 * 🎭 Main SUMMON Debate Generation (Phase 3: Dynamic Casting + Turn Control)
 */
export async function generateSummonDebate(
  question: string,
  searchContext: string = '',
  language: 'ko' | 'en' | 'ja' = 'ko',
  externalSearchFn?: (query: string) => Promise<SearchResult[]>
): Promise<SummonDebateResult> {
  const domain = detectDomain(question);
  const persons = extractPersonNames(question);
  
  // Phase 2 Enhanced: 메가 번들 쿼리 + 티어드 캐시 + 인텔리전스 브리핑
  const orchestrationResult = await orchestrateDataCollectionEnhanced(
    question,
    persons,
    domain,
    language,
    externalSearchFn,
    false // skipBriefing = false (브리핑 생성)
  );
  
  const { enhancedContext, legacyContext, bundledQuery, cacheHit, costs } = orchestrationResult;
  
  console.log(`[SUMMON] Enhanced Orchestration: domain=${enhancedContext.metadata.domain}, cache=${cacheHit}, search=${costs.searchApiCalls}, brief=${costs.llmBriefCalls}`);
  
  // Enhanced Context에서 데이터 추출
  const { dbPersona: archetypes, realityContext, knownTitles, searchSnippets } = enhancedContext.rawContext;
  const { intelligenceBrief } = enhancedContext;

  // [2.1] Dynamic Stakeholder Casting: 갈등 축 식별 + 최적 A/B 선발
  const casting = await castStakeholders(
    question,
    domain,
    intelligenceBrief,
    archetypes,
    knownTitles,
    language
  );
  
  console.log(`[SUMMON Casting] Conflict axis: ${casting.conflictAxis.mainAxis}, A: ${casting.protagonistName}, B: ${casting.antagonistName}`);

  const systemPrompt = buildMasterSystemPrompt(realityContext, archetypes, language);

  // 인텔리전스 브리핑을 활용한 프롬프트 구성 (논리적 흐름 지시 포함)
  const enrichedContext = buildEnrichedContextWithBrief(enhancedContext, searchContext, language);
  const castingInfo = buildCastingPrompt(casting, language);
  const logicalFlowInstructions = buildLogicalFlowInstructions(intelligenceBrief, language);
  
  const userPrompt = language === 'ko' 
    ? `질문: ${question}

${castingInfo}

${enrichedContext}

${logicalFlowInstructions}

위 질문에 대해 SUMMON 토론을 생성하세요. 반드시 JSON 형식으로 응답하세요.
**중요:** 턴 순서는 A-B-A-B-C 패턴을 따르세요. 동일 인물이 연속으로 발언해서는 안 됩니다.`
    : `Question: ${question}

${castingInfo}

${enrichedContext}

${logicalFlowInstructions}

Generate a SUMMON debate for this question. Respond in JSON format only.
**Important:** Follow the A-B-A-B-C turn pattern. No consecutive speeches by the same person.`;

  try {
    // 🔥 V43.0: 로스트 배틀 systemInstruction으로 SNL급 대화 생성
    const langForInstruction: 'ko' | 'en' | 'ja' = language;
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-exp',
      systemInstruction: getV43SystemInstruction(langForInstruction),
      generationConfig: {
        temperature: 0.95, // V46.0: 광기 어린 창의성 허용
        maxOutputTokens: 4096,
        responseMimeType: 'application/json'
      }
    });

    // systemInstruction이 별도로 설정되었으므로, 프롬프트만 전달
    const result = await model.generateContent(systemPrompt + '\n\n' + userPrompt);

    const responseText = result.response?.text() || '';
    const parsed = safeParseJSON(responseText);

    if (!parsed) {
      console.error('[SUMMON] Failed to parse response:', responseText.substring(0, 500));
      return createFallbackResult(question, domain, language);
    }

    // [Phase 5] 모델 출력 페르소나 정규화
    const rawPersonas = normalizeRawPersonas(parsed.personas || [], language);
    
    // [2.1] Casting Validation: 캐스팅 결과 강제 적용
    const validatedPersonas = validateAndApplyCasting(rawPersonas, casting, language);
    
    // [2.1] Dialogue Reconciliation: A/B 발언자 이름을 캐스팅 결과와 일치
    const rawDialogue: SummonDialogueTurn[] = parsed.dialogue || [];
    const reconciledDialogue = reconcileDialogueWithCasting(rawDialogue, casting);
    
    // [2.3] Strict Turn-Taking: 연속 발언 방지 + Clean UI 처리
    const processedDialogue = applyTurnControl(reconciledDialogue, validatedPersonas);
    
    console.log(`[SUMMON] Turn control applied: ${rawDialogue.length} -> ${processedDialogue.length} turns`);

    // [2.5] Cited Inference: 소스 구축 및 인용 검증
    const rawSources: SummonSource[] = parsed.sources || [];
    const validatedSources = buildSourcesFromBrief(rawSources, intelligenceBrief, searchSnippets);
    const citedDialogue = validateAndEnrichCitations(processedDialogue, validatedSources, intelligenceBrief);
    
    // [2.5] Citation Coverage 로깅
    const citationCoverage = calculateCitationCoverage(citedDialogue);
    console.log(`[SUMMON Citation] Coverage: ${citationCoverage.coveragePercent}% (${citationCoverage.turnsWithCitations}/${citationCoverage.totalTurns} turns, ${citationCoverage.uniqueCitations} unique sources)`);

    // [Phase 5] 전체 12인 페르소나 풀 확장 (참여자 + 비참여자)
    const fullPersonaPool = expandPersonaPool(validatedPersonas, archetypes, citedDialogue, language);

    return {
      question,
      domain,
      language,
      personas: fullPersonaPool, // Phase 5: 전체 페르소나 풀 출력
      dialogue: citedDialogue,
      sources: validatedSources,
      realityContext: realityContext.map(r => language === 'ko' ? r.factKo : (r.factEn || r.factKo)),
      suggestedQuestions: parsed.suggestedQuestions || [],
      // Phase 4 비용 추적
      costs: {
        searchApiCalls: costs.searchApiCalls,
        llmBriefCalls: costs.llmBriefCalls,
        llmDebateCalls: 1,
        totalLlmCalls: costs.llmBriefCalls + 1,
      },
      intelligenceBrief,
    };

  } catch (error) {
    console.error('[SUMMON] Generation error:', error);
    return createFallbackResult(question, domain, language);
  }
}

/**
 * 🎭 [2.1] Build Casting Prompt Section
 * 캐스팅 정보를 프롬프트에 삽입
 */
function buildCastingPrompt(casting: CastingResult, language: 'ko' | 'en' | 'ja'): string {
  if (language === 'ko') {
    return `**사전 캐스팅 (Dynamic Casting 결과):**
- **A (찬성측):** ${casting.protagonistName} (${casting.protagonistTitle})
- **B (반대측):** ${casting.antagonistName} (${casting.antagonistTitle})
- **갈등 축:** ${casting.conflictAxis.mainAxis}

이 캐스팅을 우선 사용하되, 더 적합한 이해당사자가 있다면 조정 가능합니다.`;
  } else {
    return `**Pre-Casting (Dynamic Casting Result):**
- **A (Proponent):** ${casting.protagonistName} (${casting.protagonistTitle})
- **B (Opponent):** ${casting.antagonistName} (${casting.antagonistTitle})
- **Conflict Axis:** ${casting.conflictAxis.mainAxis}

Use this casting as default, but adjust if more suitable stakeholders exist.`;
  }
}

/**
 * 📊 [Logical Flow] Build Logical Flow Instructions
 * 인텔리전스 브리핑 기반 논리적 반박/강화 흐름 지시
 */
function buildLogicalFlowInstructions(intelligenceBrief: IntelligenceBrief, language: 'ko' | 'en' | 'ja'): string {
  const hasAnchoredFacts = intelligenceBrief.anchoredFacts && intelligenceBrief.anchoredFacts.length > 0;
  const hasPersonaStances = intelligenceBrief.personaStances && intelligenceBrief.personaStances.length > 0;
  
  if (language === 'ko') {
    let instructions = `**논리적 흐름 설계:**
- A의 주장 → B가 반박 (구체적 수치/사실 인용)
- B의 반박 → A가 재반론 (다른 출처로 강화)
- 각 발언은 상대의 이전 발언을 직접 참조해야 함`;

    if (hasAnchoredFacts) {
      const factRefs = intelligenceBrief.anchoredFacts!.slice(0, 3)
        .map(f => `[${f.sourceId}] ${f.text.substring(0, 50)}...`)
        .join('\n  ');
      instructions += `\n\n**활용 가능한 근거 자료:**\n  ${factRefs}`;
    }

    if (hasPersonaStances) {
      const stanceRefs = intelligenceBrief.personaStances!.slice(0, 2)
        .map(s => `- ${s.personName}: "${s.stance.substring(0, 60)}..."`)
        .join('\n');
      instructions += `\n\n**당사자 공식 입장:**\n${stanceRefs}`;
    }

    return instructions;
  } else {
    let instructions = `**Logical Flow Design:**
- A's claim → B refutes (citing specific numbers/facts)
- B's refutation → A counter-argues (reinforces with different sources)
- Each statement must directly reference the opponent's previous statement`;

    if (hasAnchoredFacts) {
      const factRefs = intelligenceBrief.anchoredFacts!.slice(0, 3)
        .map(f => `[${f.sourceId}] ${f.text.substring(0, 50)}...`)
        .join('\n  ');
      instructions += `\n\n**Available Evidence:**\n  ${factRefs}`;
    }

    if (hasPersonaStances) {
      const stanceRefs = intelligenceBrief.personaStances!.slice(0, 2)
        .map(s => `- ${s.personName}: "${s.stance.substring(0, 60)}..."`)
        .join('\n');
      instructions += `\n\n**Official Stakeholder Positions:**\n${stanceRefs}`;
    }

    return instructions;
  }
}

/**
 * 📦 Build Enriched Context with Intelligence Brief (Phase 1.5 Enhanced)
 */
function buildEnrichedContextWithBrief(
  enhancedContext: EnhancedContextObject,
  additionalSearchContext: string,
  language: 'ko' | 'en' | 'ja'
): string {
  const { metadata, intelligenceBrief, rawContext } = enhancedContext;
  
  const sections: string[] = [];
  
  // 1. 인텔리전스 브리핑 (핵심 팩트)
  if (intelligenceBrief.facts.length > 0) {
    const factsSection = language === 'ko'
      ? `**핵심 팩트 (출처 포함):**\n${intelligenceBrief.facts.map(f => `- ${f}`).join('\n')}`
      : `**Key Facts (with sources):**\n${intelligenceBrief.facts.map(f => `- ${f}`).join('\n')}`;
    sections.push(factsSection);
  }
  
  // 2. 당사자별 입장 (인텔리전스 브리핑)
  const stanceEntries = Object.entries(intelligenceBrief.stances);
  if (stanceEntries.length > 0) {
    const stanceSection = language === 'ko'
      ? `**당사자별 입장:**\n${stanceEntries.map(([name, stance]) => `- ${name}: ${stance}`).join('\n')}`
      : `**Stakeholder Stances:**\n${stanceEntries.map(([name, stance]) => `- ${name}: ${stance}`).join('\n')}`;
    sections.push(stanceSection);
  }
  
  // 3. 인물 직함 정보
  const titlesInfo = Object.entries(rawContext.knownTitles);
  if (titlesInfo.length > 0) {
    const titleSection = language === 'ko'
      ? `**인물 정보 (2025년 12월 현재):**\n${titlesInfo.map(([name, title]) => `- ${name}: ${title}`).join('\n')}`
      : `**Person Information (as of Dec 2025):**\n${titlesInfo.map(([name, title]) => `- ${name}: ${title}`).join('\n')}`;
    sections.push(titleSection);
  }
  
  // 4. 검색 출처 (Raw, 필요시만)
  const officialSources = rawContext.searchSnippets.filter(s => s.isOfficial);
  if (officialSources.length > 0) {
    const officialSection = language === 'ko'
      ? `**공식 출처:**\n${officialSources.slice(0, 5).map((s, i) => `[${i + 1}] ${s.title} - ${s.source}`).join('\n')}`
      : `**Official Sources:**\n${officialSources.slice(0, 5).map((s, i) => `[${i + 1}] ${s.title} - ${s.source}`).join('\n')}`;
    sections.push(officialSection);
  }
  
  // 5. 추가 검색 컨텍스트 (기존 호환성)
  if (additionalSearchContext) {
    sections.push(additionalSearchContext);
  }
  
  // 6. 데이터 신선도 메타
  const metaInfo = language === 'ko'
    ? `[데이터 신선도: ${metadata.freshness}, 출처 ${metadata.sourceCount}개]`
    : `[Data freshness: ${metadata.freshness}, ${metadata.sourceCount} sources]`;
  sections.push(metaInfo);
  
  return sections.join('\n\n');
}

/**
 * 📝 Create Fallback Result
 */
function createFallbackResult(question: string, domain: string, language: 'ko' | 'en' | 'ja'): SummonDebateResult {
  return {
    question,
    domain,
    language,
    personas: [],
    dialogue: [{
      turn: 1,
      speakerId: 'system',
      speakerName: language === 'ko' ? '시스템' : 'System',
      text: language === 'ko' 
        ? '죄송합니다. 현재 토론을 생성할 수 없습니다. 잠시 후 다시 시도해 주세요.'
        : 'Sorry, unable to generate debate at this time. Please try again later.',
      sourceIds: []
    }],
    sources: [],
    realityContext: [],
    suggestedQuestions: []
  };
}

/**
 * 📊 Get Strategic Question by Number
 */
export async function getStrategicQuestion(questionNumber: number) {
  try {
    const result = await db
      .select()
      .from(summonStrategicQuestions)
      .where(eq(summonStrategicQuestions.questionNumber, questionNumber))
      .limit(1);
    
    return result[0] || null;
  } catch (error) {
    console.error('[SUMMON] Strategic question fetch error:', error);
    return null;
  }
}

/**
 * 📋 List Strategic Questions by Domain
 */
export async function listStrategicQuestions(domain?: string, limit: number = 20) {
  try {
    let query = db
      .select()
      .from(summonStrategicQuestions)
      .where(eq(summonStrategicQuestions.isActive, true))
      .orderBy(summonStrategicQuestions.questionNumber)
      .limit(limit);

    if (domain) {
      query = db
        .select()
        .from(summonStrategicQuestions)
        .where(and(
          eq(summonStrategicQuestions.isActive, true),
          eq(summonStrategicQuestions.domain, domain)
        ))
        .orderBy(summonStrategicQuestions.questionNumber)
        .limit(limit);
    }

    return await query;
  } catch (error) {
    console.error('[SUMMON] Strategic questions list error:', error);
    return [];
  }
}

// Re-export orchestrator functions for external use
export { 
  buildMegaBundleQuery,
  filterAndRankSources,
  orchestrateDataCollectionEnhanced,
  classifyDomain,
  anchorSourcesToDatabase,
  extractAndSyncAllTitles,
  type SearchResult,
  type EnhancedContextObject,
  type IntelligenceBrief,
  type AnchoredFact,
  type PersonaStance,
} from './summonDataOrchestrator';

export default {
  generateSummonDebate,
  getStrategicQuestion,
  listStrategicQuestions,
  getRealityContext,
  getPersonaArchetypes,
};
