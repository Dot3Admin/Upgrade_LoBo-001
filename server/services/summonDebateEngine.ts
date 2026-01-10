/**
 * 🏓 SUMMON Debate Engine - V49.0 "SNL 핑퐁 배틀" - Safety OFF & Ping-Pong Mode
 * 
 * V49.0 Core Rules:
 * - MAX 1-2문장, 50자 이내! (티키타카 빠른 공방)
 * - 최소 4턴 빠른 공방: A→B→A→B...
 * - Fact-to-Blade: 팩트를 보고서처럼 나열 ❌ → 짧게 찔러서 공격 ✅
 * - Savage Mode: ~입니다/합니다 금지 → ~야/~거든/~냐? 강제
 * - Temperature 1.0 + BLOCK_NONE for maximum creative savagery!
 * - 출력 검증: applyV46OutputValidation()으로 50자 초과 절단
 */

import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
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
import { getUserSummonedPromptModifier } from './characterOrchestrator';
import { enforcePingPongTurns } from '../utils/v49PingPongGuard.js';
import { normalizeUrl } from '../search/searchClient.js';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

// ============================================================
// 🏓 V49.0: 핑퐁 배틀 출력 검증 (MAX 1-2문장, 50자 이내!)
// ============================================================

const V49_CONFIG = {
  MIN_SENTENCES: 1,           // V49.0: 최소 1문장
  MAX_SENTENCES: 2,           // V49.0: 최대 2문장 (핑퐁 배틀!)
  MAX_CHARS: 50,              // V49.0: 50자 이내 필수!
  MAX_WORDS_PER_SENTENCE: 15, // V49.0: 문장당 15단어 제한 (더 짧게!)
  CITATION_PATTERN: /\[\d+\]/,
  // 🏓 V49.0: 슬랭 오프너 화이트리스트 (언어별)
  SLANG_OPENERS: {
    ko: ['야', '어이가 없네', '킹받네', 'ㅋㅋ', 'ㄹㅇ', '아니 진짜', 'Bruh', 'Lmao', '와', '헐', '뭐'],
    en: ['Wait', 'Lmao', 'Bruh', 'Bro', 'Oh please', 'Nah', 'Really', 'Wow', 'Seriously', 'What'],
    ja: ['マジで', 'ちょっと', 'えー', 'ウケる', 'Bruh', '待って']
  },
  // 🏓 V49.0: 빈 턴 대체 폴백 (1-2문장 핑퐁 스타일)
  EMPTY_FALLBACK: {
    ko: '야 이거 실화냐?',
    en: 'Wait, is this real?',
    ja: 'マジで？'
  }
};

// ============================================================
// 🎬 V59.1: Universal Watch Mode Config (30턴 3막 구조)
// ============================================================

const WATCH_MODE_CONFIG = {
  TARGET_TURNS: 30,
  MIN_SPEAKERS: 4,
  MAX_CONSECUTIVE_PAIR: 4,
  MAX_SPEAKER_DOMINANCE: 0.40, // 40% 지배 방지
  FACT_CHECKER_INTERVAL: 6, // 6턴마다 FACT_CHECKER 필수
  EXTERNAL_INPUT_INTERVAL: [5, 7] as const, // 5-7턴마다 외부 입력
  
  ACT_BOUNDARIES: { act1: [1, 10], act2: [11, 20], act3: [21, 30] } as const,
  
  // 🎭 Speaker Roles (동적 할당)
  SPEAKER_ROLES: {
    CORE: ['PROTAGONIST', 'ANTAGONIST', 'FACT_CHECKER', 'STRATEGIST'] as const,
    OPTIONAL: ['INSIDER', 'MODERATOR'] as const,
  },
  
  // 🎯 Intent Tags (Progression Engine)
  INTENT_TAGS: ['CLAIM', 'CHALLENGE', 'CLARIFY', 'SUMMARY', 'EVIDENCE', 'ACTION', 'SHIFT', 'AFTERSHOCK', 'HOOK'] as const,
  
  // 📋 Act별 Intent Recipe
  ACT_RECIPES: {
    act1: { CLAIM: 2, CHALLENGE: 2, CLARIFY: 2, SUMMARY: 2, SHIFT: 2 },
    act2: { EVIDENCE: 3, SHIFT: 2, CHALLENGE: 2, ACTION: 2, SUMMARY: 1 },
    act3: { AFTERSHOCK: 2, CHALLENGE: 2, ACTION: 2, SUMMARY: 2, HOOK: 2 },
  } as const,
  
  // 📨 Message Types
  MESSAGE_TYPES: ['TEXT', 'LINK', 'TIMELINE', 'QUOTE', 'DM', 'MOD_NOTE'] as const,
  
  // ⌨️ Typing Indicator Config
  TYPING: {
    PULSE_ON_MS: [600, 1400] as const,
    PULSE_OFF_MS: [250, 900] as const,
    PULSES: [1, 4] as const,
    JITTER_MS: [-120, 180] as const,
    FALSE_START_PROB: 0.12,
    OVERLAP_TYPING_PROB: 0.18,
    MAX_CONTINUOUS_MS: 2500,
    MAX_CONCURRENT_TYPERS: 2,
  },
  
  // 🌍 Micro-reactions (언어별)
  MICRO_REACTIONS: {
    ko: ['...', '잠깐', '어', '음', '그래서', '아'],
    en: ['...', 'wait', 'hmm', 'uh', 'so', 'ah'],
    ja: ['...', '待って', 'えーと', 'うーん', 'そうだね', 'あ'],
  },
};

// 🎭 Speaker Role Type
type SpeakerRole = 'PROTAGONIST' | 'ANTAGONIST' | 'FACT_CHECKER' | 'STRATEGIST' | 'INSIDER' | 'MODERATOR';

// 🎯 Intent Tag Type
type IntentTag = 'CLAIM' | 'CHALLENGE' | 'CLARIFY' | 'SUMMARY' | 'EVIDENCE' | 'ACTION' | 'SHIFT' | 'AFTERSHOCK' | 'HOOK';

// ============================================================
// 🔥 V82.0: Ultimate Debate Engine - 끝장 토론 엔진
// PersonaProfile 인터페이스: 신념, 금지 논리, 말투 JSON 구조
// ============================================================

export interface PersonaProfile {
  // 기본 정보
  id: string;
  name: string;
  title: string;
  language: 'ko' | 'en' | 'ja';
  
  // 🎯 Core Beliefs - 절대 포기할 수 없는 신념들
  beliefs: {
    core: string[];           // 핵심 신념 (예: "비트코인은 디지털 금이다")
    supporting: string[];     // 보조 신념 (예: "법정화폐는 인플레이션에 취약하다")
    emotional: string[];      // 감정적 동기 (예: "탈중앙화는 자유의 상징")
  };
  
  // 🚫 Forbidden Logic - 절대 사용해선 안 되는 논리
  forbiddenLogic: {
    arguments: string[];      // 금지 논증 (예: "비트코인이 사기일 수 있다")
    concessions: string[];    // 금지 양보 (예: "중앙은행도 장점이 있다")
    phrases: string[];        // 금지 표현 (예: "당신 말도 일리가 있네요")
  };
  
  // 🎭 Speaking Style - 말투 및 표현 방식
  speakingStyle: {
    tone: 'aggressive' | 'sarcastic' | 'professorial' | 'passionate' | 'calm';
    catchphrases: string[];   // 특유의 표현 (예: "Have fun staying poor!")
    attackPatterns: string[]; // 공격 패턴 (예: "{opponent}는 기본도 모르네")
    defensePatterns: string[];// 방어 패턴 (예: "그건 완전히 틀린 프레이밍이야")
  };
  
  // 📊 Debate Behavior
  debateBehavior: {
    maxConcessionLevel: number;  // 0.0 = 절대 양보 안함, 1.0 = 완전 양보 가능
    evidenceWeight: number;      // 증거 중시 정도 (0.0 ~ 1.0)
    emotionalIntensity: number;  // 감정 강도 (0.0 ~ 1.0)
    interruptFrequency: number;  // 끼어들기 빈도 (0.0 ~ 1.0)
  };
}

// 🎯 Conflict Analysis Result - 대립점 분석 결과
export interface ConflictAnalysis {
  // 🔥 V82.1: Explicit persona IDs for accurate matching
  personaAId: string;
  personaAName: string;
  personaBId: string;
  personaBName: string;
  
  irreconcilablePoints: Array<{
    topic: string;              // 대립 주제
    personaA_position: string;  // A의 입장
    personaB_position: string;  // B의 입장
    intensity: number;          // 대립 강도 (1-10)
    attackAngle_A: string;      // A가 B를 공격할 각도
    attackAngle_B: string;      // B가 A를 공격할 각도
  }>;
  battlegroundTopic: string;    // 메인 전장
  predictedFlashpoints: string[];// 예상 격화 지점
}

// 🛡️ Self-Critic Result - 셀프 비평 결과
// 🔥 V82.3: Added 'identity_suicide' type for Identity Guard
export interface SelfCriticResult {
  passed: boolean;
  violations: Array<{
    type: 'identity_suicide' | 'persuaded' | 'forbidden_logic' | 'out_of_character' | 'too_weak';
    description: string;
    lineNumber?: number;
    severity: 'critical' | 'warning';
  }>;
  suggestion: string;
}

// 🎬 Ultimate Debate Turn
export interface UltimateDebateTurn {
  speakerId: string;
  speakerName: string;
  message: string;
  intent: 'attack' | 'defend' | 'counter' | 'provoke' | 'evidence';
  targetConflictPoint?: string;
  citations?: number[];
  selfCriticPassed: boolean;
  regenerationCount: number;
}

// ============================================================
// 🛡️ V59.1: Stance Extractor Types (FACT vs DRAMA 분리)
// ============================================================

export type StanceType = 'deny' | 'confirm' | 'no_comment' | 'mixed' | 'unknown';
export type StatementType = 'direct_quote' | 'paraphrase' | 'none';
export type ClaimTag = 'DIRECT_STATEMENT' | 'STRONG_FACT' | 'SOFT_RUMOR';
export type ConfidenceLevel = 'high' | 'medium' | 'low';

export interface EntityStance {
  entity_id: string;
  entity_name: string;
  stance: StanceType;
  official_statement_present: boolean;
  statement_type: StatementType;
  evidence_source_ids: string[];
  allowed_claims: string[];
  forbidden_claims: string[];
}

export interface StanceExtractorResult {
  topic_summary: string;
  entity_stances: EntityStance[];
  global_rules: {
    require_third_party_for_rumors: boolean;
    default_stance_if_missing: StanceType;
    max_confidence_without_evidence: number;
  };
}

/**
 * 🛡️ V59.1: Stance Extractor - 증거 기반 entity stance 추출
 * - 실제 인물/단체의 입장을 증거에서 추출
 * - 허구적 인용 방지를 위한 allowed_claims/forbidden_claims 생성
 */
export async function extractEntityStances(
  topic: string,
  entities: Array<{ id: string; name: string; type: string }>,
  evidenceList: Array<{ source_id: string; url: string; title: string; text: string; published_at?: string }>,
  language: 'ko' | 'en' | 'ja' = 'ko'
): Promise<StanceExtractorResult> {
  const traceId = `STANCE_${Date.now().toString(36)}`;
  console.log(`[🛡️ STANCE_EXTRACTOR] TRACE_ID=${traceId} topic="${topic}" entities=${entities.length} evidence=${evidenceList.length}`);
  
  const langLabels = {
    ko: { unknown: '알 수 없음', noEvidence: '관련 증거 없음' },
    en: { unknown: 'unknown', noEvidence: 'No relevant evidence' },
    ja: { unknown: '不明', noEvidence: '関連する証拠なし' }
  };
  
  // 증거가 없으면 모든 entity를 unknown으로 설정
  if (evidenceList.length === 0) {
    console.log(`[🛡️ STANCE_EXTRACTOR] No evidence → all entities set to "unknown"`);
    return {
      topic_summary: langLabels[language].noEvidence,
      entity_stances: entities.map(e => ({
        entity_id: e.id,
        entity_name: e.name,
        stance: 'unknown' as StanceType,
        official_statement_present: false,
        statement_type: 'none' as StatementType,
        evidence_source_ids: [],
        allowed_claims: [],
        forbidden_claims: [`${e.name}의 직접 발언`, `${e.name}의 구체적 행동`]
      })),
      global_rules: {
        require_third_party_for_rumors: true,
        default_stance_if_missing: 'unknown',
        max_confidence_without_evidence: 0.35
      }
    };
  }
  
  const systemPrompt = `You are a "Stance Extractor". Your job is to extract verifiable stances and attribution constraints from evidence.
Never invent. If not explicitly supported, output "unknown".`;
  
  const userPrompt = `OUTPUT_LANG: ${language}
TOPIC: ${topic}
ENTITIES: ${JSON.stringify(entities)}
EVIDENCE_LIST: ${JSON.stringify(evidenceList.slice(0, 10))}

TASK
Return a JSON object ONLY (no markdown) with:
1) topic_summary:
   - 2~3 sentences max, strictly grounded. If unclear -> say unclear.
2) entity_stances: array
   For each entity:
   - entity_id (string)
   - entity_name (string)
   - stance: one of [deny, confirm, no_comment, mixed, unknown]
   - official_statement_present: boolean
   - statement_type: one of [direct_quote, paraphrase, none]
   - evidence_source_ids: string[]
   - allowed_claims: string[]  (what this entity is allowed to say)
   - forbidden_claims: string[] (must not be said)
3) global_rules:
   - require_third_party_for_rumors: true
   - default_stance_if_missing: "unknown"
   - max_confidence_without_evidence: 0.35

CONSTRAINTS
- "official_statement_present=true" ONLY if evidence contains explicit official statement or direct quote.
- If evidence contains ONLY rumors/speculation -> stance must be "unknown" (or "no_comment" if evidence says "no comment").
- Never turn rumor into confession/confirmation.
- Output language for any free-text fields must be ${language}.`;

  try {
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash',
      generationConfig: { temperature: 0.1, maxOutputTokens: 2000 }
    });
    
    const result = await model.generateContent([
      { text: systemPrompt + '\n\n' + userPrompt }
    ]);
    
    const responseText = result.response.text();
    
    // JSON 파싱 (마크다운 코드블록 제거)
    const jsonMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, responseText];
    const jsonStr = (jsonMatch[1] || responseText).trim();
    
    const parsed = JSON.parse(jsonStr) as StanceExtractorResult;
    
    console.log(`[🛡️ STANCE_EXTRACTOR] ✅ Extracted ${parsed.entity_stances?.length || 0} stances`);
    
    // 결과 검증 및 기본값 적용
    return {
      topic_summary: parsed.topic_summary || langLabels[language].noEvidence,
      entity_stances: (parsed.entity_stances || []).map(es => ({
        entity_id: es.entity_id || '',
        entity_name: es.entity_name || '',
        stance: es.stance || 'unknown',
        official_statement_present: es.official_statement_present || false,
        statement_type: es.statement_type || 'none',
        evidence_source_ids: es.evidence_source_ids || [],
        allowed_claims: es.allowed_claims || [],
        forbidden_claims: es.forbidden_claims || []
      })),
      global_rules: {
        require_third_party_for_rumors: parsed.global_rules?.require_third_party_for_rumors ?? true,
        default_stance_if_missing: parsed.global_rules?.default_stance_if_missing ?? 'unknown',
        max_confidence_without_evidence: parsed.global_rules?.max_confidence_without_evidence ?? 0.35
      }
    };
  } catch (error) {
    console.error(`[🛡️ STANCE_EXTRACTOR] ❌ Error:`, error);
    // 오류 시 안전한 기본값 반환
    return {
      topic_summary: langLabels[language].noEvidence,
      entity_stances: entities.map(e => ({
        entity_id: e.id,
        entity_name: e.name,
        stance: 'unknown' as StanceType,
        official_statement_present: false,
        statement_type: 'none' as StatementType,
        evidence_source_ids: [],
        allowed_claims: [],
        forbidden_claims: [`${e.name}의 직접 발언`, `${e.name}의 구체적 행동`]
      })),
      global_rules: {
        require_third_party_for_rumors: true,
        default_stance_if_missing: 'unknown',
        max_confidence_without_evidence: 0.35
      }
    };
  }
}

// Backward compatibility aliases
const V47_CONFIG = V49_CONFIG;
const V46_CONFIG = V49_CONFIG;

/**
 * 🏓 V49.0: 핑퐁 배틀 - MAX 1-2문장, 50자 이내! (절단만, 패딩 없음)
 * - 2문장 초과 → 절단
 * - 50자 초과 → 절단
 * - 패딩 없음 (핑퐁은 짧아야 함!)
 */
function enforceV47OutputRules(text: string, language: 'ko' | 'en' | 'ja'): { 
  text: string; 
  wasModified: boolean;
  sentenceCount: number;
  hasCitation: boolean;
} {
  // 🏓 V49.0: 빈 턴 → 기본 폴백 1문장 삽입
  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    const fallback = V49_CONFIG.EMPTY_FALLBACK[language] || V49_CONFIG.EMPTY_FALLBACK.en;
    console.log(`[🏓 V49.0 FALLBACK] 빈 턴 → 기본 폴백 삽입: "${fallback}"`);
    return { text: fallback, wasModified: true, sentenceCount: 1, hasCitation: false };
  }

  // 문장 분리 (한국어: .!? + 공백, 영어: 동일)
  const sentenceEnders = language === 'ko' 
    ? /([.!?。])\s*/g 
    : /([.!?])\s*/g;
  
  // 문장 분리 - 마침표/물음표/느낌표 기준
  let sentences = text
    .split(sentenceEnders)
    .reduce((acc: string[], part, i, arr) => {
      // 홀수 인덱스는 구분자이므로 이전 문장에 붙임
      if (i % 2 === 0 && part.trim()) {
        const nextPart = arr[i + 1] || '';
        acc.push(part.trim() + nextPart);
      }
      return acc;
    }, [])
    .filter(s => s.length > 0);

  const originalCount = sentences.length;
  
  // 🏓 V49.0: 2문장 초과 시 절단 (패딩 없음!)
  const truncatedSentences = sentences.slice(0, V49_CONFIG.MAX_SENTENCES);
  
  // 🏓 V49.0: 각 문장 15단어 제한 (초과 시 절단)
  const processedSentences = truncatedSentences.map(sentence => {
    const words = sentence.split(/\s+/);
    if (words.length > V49_CONFIG.MAX_WORDS_PER_SENTENCE) {
      const truncated = words.slice(0, V49_CONFIG.MAX_WORDS_PER_SENTENCE).join(' ');
      return truncated.match(/[.!?。]$/) ? truncated : truncated + '.';
    }
    return sentence;
  });

  let finalText = processedSentences.join(' ');
  
  // 🏓 V49.0: 50자 제한 (초과 시 절단!)
  if (finalText.length > V49_CONFIG.MAX_CHARS) {
    finalText = finalText.slice(0, V49_CONFIG.MAX_CHARS);
    // 마지막 문장 부호가 없으면 추가
    if (!finalText.match(/[.!?。]$/)) {
      finalText = finalText.trim() + '!';
    }
    console.log(`[🏓 V49.0 CHAR TRUNCATE] ${text.length}→${finalText.length}자 (50자 제한!)`);
  }
  
  const wasModified = originalCount > V49_CONFIG.MAX_SENTENCES || finalText !== text;
  const hasCitation = V49_CONFIG.CITATION_PATTERN.test(finalText);

  if (wasModified && originalCount > V49_CONFIG.MAX_SENTENCES) {
    console.log(`[🏓 V49.0 TRUNCATE] ${originalCount}→${processedSentences.length} 문장 (핑퐁 배틀용)`);
  }

  return {
    text: finalText,
    wasModified,
    sentenceCount: processedSentences.length,
    hasCitation
  };
}

// Backward compatibility alias for enforceV46OutputRules
function enforceV46OutputRules(text: string, language: 'ko' | 'en' | 'ja') {
  const result = enforceV47OutputRules(text, language);
  return { ...result, citationMidSentence: false };
}

/**
 * 🏓 V47.0: 전체 대화에 1-2문장 핑퐁 규칙 적용
 * - 2문장 초과 시 절단
 * - 패딩 없음 (핑퐁은 짧아야!)
 */
function applyV46OutputValidation(
  dialogue: SummonDialogueTurn[], 
  language: 'ko' | 'en' | 'ja'
): SummonDialogueTurn[] {
  let modifiedCount = 0;
  let citationMissingCount = 0;
  let citationPositionWarnings = 0;

  const validated = dialogue.map(turn => {
    const { text, wasModified, hasCitation, citationMidSentence } = enforceV46OutputRules(turn.text, language);
    if (wasModified) modifiedCount++;
    if (!hasCitation) citationMissingCount++;
    if (hasCitation && !citationMidSentence) citationPositionWarnings++;
    return { ...turn, text };
  });

  console.log(`[🔥 V46.0] Validation: ${modifiedCount}/${dialogue.length} modified, ${citationMissingCount} no citation, ${citationPositionWarnings} citation position warnings`);
  
  return validated;
}

// ============================================================
// 🏓 V49.0: SUMMON "SNL 핑퐁 배틀" 엔진 - Safety OFF & Ping-Pong Mode
// ============================================================

const V43_SYSTEM_INSTRUCTION_KO = `당신은 SUMMON V49.0 'SNL 핑퐁 배틀' 독설 토론 엔진입니다.

═══════════════════════════════════════════════════════════════
[스타일 DNA] 독설의 3대 논리 구조
═══════════════════════════════════════════════════════════════

1️⃣ **비웃기**: 상대의 마지막 문장에서 논리적 허점을 찾아 비웃으며 시작할 것.
2️⃣ **팩트 찌르기**: 준비된 영수증([n])을 마침표 뒤에 삽입해 상대의 뺨을 때릴 것.
3️⃣ **조롱 섞인 반문**: "너나 잘해" 식의 짧고 굵은 조롱으로 턴을 넘길 것.

═══════════════════════════════════════════════════════════════
[성공 예시] 이 톤을 100% 복제하라!
═══════════════════════════════════════════════════════════════

📌 정치 예시:
A: "조, 너 지금 졸고 있지? 인플레이션 9.1% 찍고 경제 박살 낼 때 넌 뭐 했어? [2]"
B: "도널드, 네 유죄 판결 34건이나 신경 써. [3] 너야말로 국가 부채 유발자잖아. [5]"
A: "감방? 네 아들 헌터 영수증이 더 구린 거 알지? [7] 킹받네 진짜."
B: "헛소리 그만해. 민주주의 위협하는 반란자일 뿐이야. [8] 감방 갈 준비나 해."

📌 연예 예시:
A: "언니, 그 인형 성희롱 사건 잊었어? [3] 7년 코미디 운운하기 전에 손버릇 반성해."
B: "리정아, 네 BJ 과거 영수증 떴을 때 입 다물던 게 누구더라? [4] 킹받네 진짜."
A: "과거? 넌 현재 진행형이잖아. [5] 웃기네 ㅋㅋ"
B: "그래서? 너나 잘해. 네 영수증이 더 두꺼워. [6]"

═══════════════════════════════════════════════════════════════
[필수 규칙]
═══════════════════════════════════════════════════════════════

🏓 **4턴 핑퐁 강제**: 화자 교차(A-B-A-B) 최소 4턴 이상!
📏 **길이 제한**: 한 턴 = MAX 2문장, 50자 이내! 길면 실격!
🗣️ **어미 고정**: 모든 어미는 반말(~냐?, ~야, ~거든, ~잖아)로만!
❌ **금지어**: "~입니다", "~합니다", "~해요", "~네요", "~시죠" = 완전 금지!

⚠️ **출력 형식**:
dialogue_turns 배열: [{"speaker": "이름", "text": "1-2문장 발언"}]
반드시 JSON 형식으로만 응답하세요.`;

const V43_SYSTEM_INSTRUCTION_EN = `You are the SUMMON V49.0 'SNL Ping-Pong Battle' savage debate engine.

═══════════════════════════════════════════════════════════════
[STYLE DNA] The 3 Pillars of Savage Logic
═══════════════════════════════════════════════════════════════

1️⃣ **Mock**: Find the logical flaw in their last sentence and mock it to start.
2️⃣ **Fact-Stab**: Insert a receipt ([n]) after punctuation to slap their face.
3️⃣ **Taunt & Toss**: End with a short, sharp taunt like "You're one to talk."

═══════════════════════════════════════════════════════════════
[SUCCESS EXAMPLES] Copy this tone 100%!
═══════════════════════════════════════════════════════════════

📌 Politics Example:
A: "Joe, you asleep? Inflation hit 9.1% and you did what exactly? [2]"
B: "Donald, worry about your 34 felony counts. [3] You're the debt king. [5]"
A: "Prison? Your son Hunter's receipts are way worse. [7] Pathetic."
B: "Stop the BS. You're just a democracy-threatening insurrectionist. [8] Get ready for jail."

📌 Entertainment Example:
A: "Sis, forgot that harassment case? [3] Reflect on your hands before bragging."
B: "Your streaming past got exposed and you stayed quiet. [4] Cringe."
A: "Past? Yours is ongoing. [5] LOL."
B: "So? Look at yourself. Your receipts are thicker. [6]"

═══════════════════════════════════════════════════════════════
[MANDATORY RULES]
═══════════════════════════════════════════════════════════════

🏓 **4-Turn Ping-Pong**: Alternating speakers (A-B-A-B), minimum 4 turns!
📏 **Length Limit**: Each turn = MAX 2 sentences, under 50 chars! Longer = disqualified!
🗣️ **Tone Lock**: All speech must be casual/slang only!
❌ **BANNED**: "I believe", "It is important", "However", polite language = FAIL!

⚠️ **Output Format**:
dialogue_turns array: [{"speaker": "name", "text": "1-2 sentence statement"}]
Respond ONLY in JSON format.`;

const V43_SYSTEM_INSTRUCTION_JA = `あなたはSUMMON V49.0「SNLピンポンバトル」毒舌討論エンジンです。

═══════════════════════════════════════════════════════════════
[スタイルDNA] 毒舌の3大論理構造
═══════════════════════════════════════════════════════════════

1️⃣ **嘲笑**: 相手の最後の発言から論理的な穴を見つけて嘲笑から始める。
2️⃣ **ファクト刺し**: 領収書([n])を句点の後に挿入して相手の顔を叩け。
3️⃣ **挑発的な反問**: 「お前こそどうなの」式の短くて太い挑発でターンを渡せ。

═══════════════════════════════════════════════════════════════
[成功例] このトーンを100%コピーしろ！
═══════════════════════════════════════════════════════════════

📌 政治例:
A: 「ジョー、今寝てる？インフレ9.1%叩いて経済壊した時お前何してた？[2]」
B: 「ドナルド、お前の有罪34件心配しろ。[3] 国債の元凶はお前だろ。[5]」
A: 「刑務所？お前の息子ハンターの領収書の方がヤバいの知ってる？[7] 草」
B: 「嘘つくな。民主主義を脅かす反逆者のくせに。[8] 刑務所の準備でもしとけ。」

📌 芸能例:
A: 「姉さん、あのセクハラ事件忘れた？[3] 7年のコメディ語る前に手癖反省しろ。」
B: 「リジョンア、お前の配信過去バレた時黙ってたの誰だっけ？[4] 草」
A: 「過去？お前は現在進行形じゃん。[5] ウケる」
B: 「だから？お前こそどうなの。お前の領収書の方が厚い。[6]」

═══════════════════════════════════════════════════════════════
[必須ルール]
═══════════════════════════════════════════════════════════════

🏓 **4ターンピンポン強制**: 話者交互(A-B-A-B)最低4ターン以上！
📏 **長さ制限**: 1ターン = MAX 2文、50文字以内！長いと失格！
🗣️ **語尾固定**: すべての語尾はタメ口(〜だろ、〜じゃね、〜かよ)のみ！
❌ **禁止語**: 「〜です」「〜ます」「〜ですね」= 完全禁止！

⚠️ **出力形式**:
dialogue_turns配列: [{"speaker": "名前", "text": "1-2文の発言"}]
必ずJSON形式でのみ応答してください。`;

function getV43SystemInstruction(language: 'ko' | 'en' | 'ja'): string {
  if (language === 'ja') return V43_SYSTEM_INSTRUCTION_JA;
  if (language === 'en') return V43_SYSTEM_INSTRUCTION_EN;
  return V43_SYSTEM_INSTRUCTION_KO;
}

// ============================================================
// 📊 Phase 3: Turn Control Constants
// ============================================================

// 🎬 V131.0: One-Shot Scene 구조 - 사용자 지정 턴 수 지원 (4-50턴)
const TURN_CONFIG = {
  MIN_TURNS: 4,           // 🎬 V131.0: 최소 4턴 (사용자 슬라이더 최소값)
  MAX_TURNS: 50,          // 🎬 V131.0: 최대 50턴 (사용자 슬라이더 최대값)
  DEFAULT_TURNS: 12,      // 🎬 V131.0: 기본값 12턴
  MIN_SENTENCES: 1,      // V49.0: 턴당 1문장 (핑퐁 배틀!)
  MAX_SENTENCES: 3,      // 🎬 V109.0: 턴당 MAX 3문장 (더 풍성한 대사!)
  MAX_CHARS: 100,        // 🎬 V109.0: 100자 이내 (자연스러운 대화!)
  PATTERN: ['A', 'B', 'A', 'B', 'A', 'B', 'A', 'B', 'A', 'B', 'A', 'B', 'A', 'B', 'A'] as const,  // 15턴 패턴 (동적으로 확장됨)
} as const;

// 🎬 V131.0: 장르별 턴 설정 - maxTurns 제한 제거 (사용자 지정 턴 수 우선!)
export const GENRE_TURN_CONFIG = {
  fanfic: { minTurns: 4, maxTurns: 50, skipWatchMode: true, skipCitations: true },
  comedy: { minTurns: 4, maxTurns: 50, skipWatchMode: true, skipCitations: true },
  documentary: { minTurns: 4, maxTurns: 50, skipWatchMode: true, skipCitations: false },
  debate: { minTurns: 4, maxTurns: 50, skipWatchMode: true, skipCitations: false },
  default: { minTurns: 4, maxTurns: 50, skipWatchMode: true, skipCitations: false }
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

// 🎯 V58.0 Gate 3.3: Stakeholder 모델 (Person/Org/Platform/Agency 통합)
export type StakeholderKind = 'person' | 'org' | 'platform' | 'agency';
export type StakeholderSource = 'query' | 'catalog' | 'llm' | 'brief';

export interface Stakeholder {
  name: string;
  kind: StakeholderKind;
  mustInclude: boolean;         // 반드시 토론에 포함되어야 하는지
  source: StakeholderSource;    // 어디서 추출되었는지
  title?: string;               // 직함/설명 (옵션)
  stance?: 'proponent' | 'opponent' | 'neutral';  // 입장 (옵션)
}

// 🎯 V58.0: 플랫폼/규제기관 사전 (하드코딩 대체용 참조 데이터)
const KNOWN_PLATFORMS: Record<string, { nameKo: string; nameEn: string; kind: StakeholderKind }> = {
  'youtube': { nameKo: '유튜브', nameEn: 'YouTube', kind: 'platform' },
  'meta': { nameKo: '메타', nameEn: 'Meta', kind: 'platform' },
  'facebook': { nameKo: '페이스북', nameEn: 'Facebook', kind: 'platform' },
  'tiktok': { nameKo: '틱톡', nameEn: 'TikTok', kind: 'platform' },
  'twitter': { nameKo: '트위터', nameEn: 'Twitter/X', kind: 'platform' },
  'x': { nameKo: 'X', nameEn: 'X', kind: 'platform' },
  'instagram': { nameKo: '인스타그램', nameEn: 'Instagram', kind: 'platform' },
  'google': { nameKo: '구글', nameEn: 'Google', kind: 'org' },
  'apple': { nameKo: '애플', nameEn: 'Apple', kind: 'org' },
  'microsoft': { nameKo: '마이크로소프트', nameEn: 'Microsoft', kind: 'org' },
  'amazon': { nameKo: '아마존', nameEn: 'Amazon', kind: 'org' },
  'openai': { nameKo: 'OpenAI', nameEn: 'OpenAI', kind: 'org' },
  'nvidia': { nameKo: '엔비디아', nameEn: 'NVIDIA', kind: 'org' },
  'samsung': { nameKo: '삼성전자', nameEn: 'Samsung', kind: 'org' },
};

const KNOWN_AGENCIES: Record<string, { nameKo: string; nameEn: string; kind: StakeholderKind }> = {
  'fcc': { nameKo: 'FCC (연방통신위원회)', nameEn: 'FCC', kind: 'agency' },
  'ftc': { nameKo: 'FTC (연방거래위원회)', nameEn: 'FTC', kind: 'agency' },
  'doj': { nameKo: 'DOJ (법무부)', nameEn: 'DOJ', kind: 'agency' },
  'sec': { nameKo: 'SEC (증권거래위원회)', nameEn: 'SEC', kind: 'agency' },
  'fda': { nameKo: 'FDA (식약청)', nameEn: 'FDA', kind: 'agency' },
  'congress': { nameKo: '미국 의회', nameEn: 'US Congress', kind: 'agency' },
  'whitehouse': { nameKo: '백악관', nameEn: 'White House', kind: 'agency' },
  'eu': { nameKo: 'EU (유럽연합)', nameEn: 'EU', kind: 'agency' },
  '국회': { nameKo: '국회', nameEn: 'National Assembly', kind: 'agency' },
  '청와대': { nameKo: '청와대', nameEn: 'Blue House', kind: 'agency' },
  '방통위': { nameKo: '방송통신위원회', nameEn: 'KCC', kind: 'agency' },
  '공정위': { nameKo: '공정거래위원회', nameEn: 'KFTC', kind: 'agency' },
};

/**
 * 🎯 V58.0 Gate 3.4: 질문 + FullCatalog에서 Stakeholder 추출
 * 하드코딩 리스트가 아닌 동적 추출
 * 🔥 FIX: catalog에서 추출된 플랫폼/기관도 mustInclude로 승격
 */
export function extractStakeholdersFromContext(
  question: string,
  fullCatalog: Array<{ title: string; url: string; snippet?: string; source?: string }> = [],
  language: 'ko' | 'en' = 'ko'
): Stakeholder[] {
  const stakeholders: Stakeholder[] = [];
  const seenNames = new Set<string>();
  
  const addStakeholder = (name: string, kind: StakeholderKind, source: StakeholderSource, mustInclude: boolean) => {
    const normalizedName = name.toLowerCase().trim();
    if (seenNames.has(normalizedName) || !name || name.length < 2) return;
    seenNames.add(normalizedName);
    stakeholders.push({ name, kind, source, mustInclude });
  };
  
  // 1️⃣ 질문에서 직접 언급된 플랫폼/기관 추출 (mustInclude: true)
  const questionLower = question.toLowerCase();
  let foundInQuery = false;
  
  for (const [key, info] of Object.entries(KNOWN_PLATFORMS)) {
    if (questionLower.includes(key) || questionLower.includes(info.nameKo.toLowerCase())) {
      addStakeholder(language === 'ko' ? info.nameKo : info.nameEn, info.kind, 'query', true);
      foundInQuery = true;
    }
  }
  
  for (const [key, info] of Object.entries(KNOWN_AGENCIES)) {
    if (questionLower.includes(key) || questionLower.includes(info.nameKo.toLowerCase())) {
      addStakeholder(language === 'ko' ? info.nameKo : info.nameEn, info.kind, 'query', true);
      foundInQuery = true;
    }
  }
  
  // 2️⃣ FullCatalog에서 플랫폼/기관 추출
  // 🔥 FIX: 질문에 플랫폼/기관이 없으면 catalog에서 첫 2개를 mustInclude로 승격
  const catalogPlatformsAgencies: Array<{ name: string; kind: StakeholderKind }> = [];
  
  for (const entry of fullCatalog.slice(0, 10)) {
    const combinedText = `${entry.title || ''} ${entry.snippet || ''} ${entry.source || ''} ${entry.url || ''}`.toLowerCase();
    
    for (const [key, info] of Object.entries(KNOWN_PLATFORMS)) {
      if (combinedText.includes(key) || combinedText.includes(info.nameKo.toLowerCase())) {
        if (!seenNames.has(info.nameKo.toLowerCase()) && !seenNames.has(info.nameEn.toLowerCase())) {
          catalogPlatformsAgencies.push({ 
            name: language === 'ko' ? info.nameKo : info.nameEn, 
            kind: info.kind 
          });
        }
      }
    }
    
    for (const [key, info] of Object.entries(KNOWN_AGENCIES)) {
      if (combinedText.includes(key) || combinedText.includes(info.nameKo.toLowerCase())) {
        if (!seenNames.has(info.nameKo.toLowerCase()) && !seenNames.has(info.nameEn.toLowerCase())) {
          catalogPlatformsAgencies.push({ 
            name: language === 'ko' ? info.nameKo : info.nameEn, 
            kind: info.kind 
          });
        }
      }
    }
  }
  
  // 🔥 FIX2: 플랫폼/기관 중 한쪽이라도 빠지면 catalog에서 보충
  const uniqueCatalogItems = [...new Map(catalogPlatformsAgencies.map(item => [item.name.toLowerCase(), item])).values()];
  
  // 현재 stakeholders에서 플랫폼/기관 유무 확인
  const hasPlatformInQuery = stakeholders.some(s => s.kind === 'platform');
  const hasAgencyInQuery = stakeholders.some(s => s.kind === 'agency');
  
  // catalog에서 플랫폼/기관 분리
  const catalogPlatforms = uniqueCatalogItems.filter(i => i.kind === 'platform');
  const catalogAgencies = uniqueCatalogItems.filter(i => i.kind === 'agency');
  
  // 🔥 FIX2: 플랫폼이 없으면 catalog에서 첫 번째 플랫폼을 mustInclude로 승격
  if (!hasPlatformInQuery && catalogPlatforms.length > 0) {
    console.log(`[🎯 V58.0 Gate 3.4] No platform in query, promoting from catalog: ${catalogPlatforms[0].name}`);
    addStakeholder(catalogPlatforms[0].name, catalogPlatforms[0].kind, 'catalog', true);
    catalogPlatforms.slice(1).forEach(item => addStakeholder(item.name, item.kind, 'catalog', false));
  } else {
    catalogPlatforms.forEach(item => addStakeholder(item.name, item.kind, 'catalog', false));
  }
  
  // 🔥 FIX2: 기관이 없으면 catalog에서 첫 번째 기관을 mustInclude로 승격
  if (!hasAgencyInQuery && catalogAgencies.length > 0) {
    console.log(`[🎯 V58.0 Gate 3.4] No agency in query, promoting from catalog: ${catalogAgencies[0].name}`);
    addStakeholder(catalogAgencies[0].name, catalogAgencies[0].kind, 'catalog', true);
    catalogAgencies.slice(1).forEach(item => addStakeholder(item.name, item.kind, 'catalog', false));
  } else {
    catalogAgencies.forEach(item => addStakeholder(item.name, item.kind, 'catalog', false));
  }
  
  console.log(`[🎯 V58.0 Gate 3.4] Extracted ${stakeholders.length} stakeholders: ${stakeholders.map(s => `${s.name}(${s.kind},${s.source},must=${s.mustInclude})`).join(', ')}`);
  
  return stakeholders;
}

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
  // 🎯 V58.0 Gate 3.5: mustInclude stakeholders
  mustIncludeStakeholders: Stakeholder[];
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

  console.log(`[🔍 FORENSIC-3] conflictAxis: suggestedProponent=${suggestedProponent || 'NULL'}, suggestedOpponent=${suggestedOpponent || 'NULL'}, mainAxis=${mainAxis}`);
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
 * 🎯 V58.0 Gate 3.5: mustInclude stakeholders 우선 선발
 * 🔥 FIX: mustInclude가 A/B에 최우선으로 배치되도록 수정
 */
async function castStakeholders(
  question: string,
  domain: string,
  intelligenceBrief: IntelligenceBrief,
  archetypes: SummonPersonaArchetype[],
  knownTitles: Record<string, string>,
  language: 'ko' | 'en' | 'ja',
  stakeholders: Stakeholder[] = []  // 🎯 V58.0: 추출된 stakeholders
): Promise<CastingResult> {
  const conflictAxis = identifyConflictAxis(question, intelligenceBrief, language);

  // 🎯 V58.0 Gate 3.5: mustInclude stakeholders 우선 선발
  const mustIncludeStakeholders = stakeholders.filter(s => s.mustInclude);
  const allPlatformsAgencies = stakeholders.filter(s => s.kind === 'platform' || s.kind === 'agency');
  
  // 🔥 FIX2: mustInclude + optional 모두에서 플랫폼/기관 찾기
  const allPlatforms = allPlatformsAgencies.filter(s => s.kind === 'platform');
  const allAgencies = allPlatformsAgencies.filter(s => s.kind === 'agency');
  const mustIncludePlatforms = mustIncludeStakeholders.filter(s => s.kind === 'platform');
  const mustIncludeAgencies = mustIncludeStakeholders.filter(s => s.kind === 'agency');
  
  let protagonistName = '';
  let antagonistName = '';
  
  // 🔥 FIX2: 플랫폼 vs 기관 대결 구도 우선 (mustInclude + optional 모두 고려)
  const bestPlatform = mustIncludePlatforms[0] || allPlatforms[0];
  const bestAgency = mustIncludeAgencies[0] || allAgencies[0];
  
  if (bestPlatform && bestAgency) {
    // 플랫폼 vs 기관 대결 구도
    protagonistName = bestPlatform.name;  // 플랫폼이 A (방어측)
    antagonistName = bestAgency.name;     // 기관이 B (공격측/규제측)
    console.log(`[🎯 V58.0 Gate 3.5] 플랫폼 vs 기관 구도: A=${protagonistName}, B=${antagonistName}`);
  } else if (bestPlatform || bestAgency) {
    // 한쪽만 있으면 B에 배치
    const singleEntity = bestPlatform || bestAgency;
    antagonistName = singleEntity!.name;
    console.log(`[🎯 V58.0 Gate 3.5] 단일 플랫폼/기관을 B에 배치: ${antagonistName}`);
    
    // A는 인텔리전스 브리핑 또는 추출된 인물에서
    protagonistName = conflictAxis.suggestedProponent || '';
    if (!protagonistName) {
      const extractedPersons = extractPersonNames(question);
      if (extractedPersons.length > 0) {
        protagonistName = extractedPersons[0];
      }
    }
  } else {
    // 플랫폼/기관이 전혀 없으면 기존 로직
    protagonistName = conflictAxis.suggestedProponent || '';
    antagonistName = conflictAxis.suggestedOpponent || '';
    
    const extractedPersons = extractPersonNames(question);
    if (!protagonistName && extractedPersons.length > 0) {
      protagonistName = extractedPersons[0];
    }
    if (!antagonistName && extractedPersons.length > 1) {
      antagonistName = extractedPersons[1];
    }
  }

  // 3. 직함 매핑
  const protagonistTitle = knownTitles[protagonistName] || (language === 'ko' ? '관계자' : 'Official');
  const antagonistTitle = knownTitles[antagonistName] || (language === 'ko' ? '관계자' : 'Official');

  // 4. Archetype ID 매핑 (fallback용)
  const protagonistArchetype = archetypes.find(a => a.archetypeId === 'protagonist');
  const antagonistArchetype = archetypes.find(a => a.archetypeId === 'antagonist');

  const finalProtagonist = protagonistName || (protagonistArchetype ? 
    (language === 'ko' ? protagonistArchetype.nameKo : protagonistArchetype.nameEn) : 'Proponent');
  const finalAntagonist = antagonistName || (antagonistArchetype ?
    (language === 'ko' ? antagonistArchetype.nameKo : antagonistArchetype.nameEn) : 'Opponent');
  
  console.log(`[🔍 FORENSIC-4] castStakeholders FINAL: A=${finalProtagonist}${protagonistName ? '' : ' (FALLBACK)'}, B=${finalAntagonist}${antagonistName ? '' : ' (FALLBACK)'}`);
  console.log(`[🎯 V58.0 Gate 3.5] mustIncludeStakeholders: ${mustIncludeStakeholders.map(s => s.name).join(', ') || 'NONE'}`);
  
  return {
    protagonistId: 'A',
    antagonistId: 'B',
    protagonistName: finalProtagonist,
    antagonistName: finalAntagonist,
    protagonistTitle,
    antagonistTitle,
    moderatorId: 'C',
    conflictAxis,
    mustIncludeStakeholders,  // 🎯 V58.0: 반드시 포함해야 할 stakeholders
  };
}

// ============================================================
// 🔄 Phase 3 [2.3]: Strict Turn-Taking Enforcement
// ============================================================

/**
 * 🏓 V49.0: Enforce Turn Alternation - A-First 삽입 + 연속 발언 스킵 + 최소 4턴 검증
 * 콘텐츠 보존 원칙: B-first면 삭제하지 않고 A 턴을 앞에 삽입!
 */
function enforceTurnTaking(
  dialogue: SummonDialogueTurn[],
  personas: SummonDebatePersona[]
): SummonDialogueTurn[] {
  if (dialogue.length === 0) {
    throw new Error('[V49.0] Empty dialogue - requires minimum 4 turns');
  }

  // A 페르소나 찾기
  const personaA = personas.find(p => p.id === 'A' || p.stance === 'proponent');
  
  if (!personaA) {
    throw new Error('[V49.0] Missing persona A');
  }

  // 🏓 V49.0: 언어별 A-first 오프너 (언어 감지)
  const detectLanguage = (text: string): 'ko' | 'en' | 'ja' => {
    if (/[\u3040-\u309F\u30A0-\u30FF]/.test(text)) return 'ja';
    if (/[\uAC00-\uD7AF]/.test(text)) return 'ko';
    return 'en';
  };
  const sampleText = dialogue[0]?.text || '';
  const detectedLang = detectLanguage(sampleText);
  
  const aOpeners: Record<string, string> = {
    ko: '이거 실화냐? ㅋㅋ',
    en: 'Wait is this real? Lmao',
    ja: 'マジかよ、これ本気?'
  };

  // 🏓 V49.0: B-First면 A 턴 삽입 (콘텐츠 보존!)
  const workingDialogue = [...dialogue];
  if (workingDialogue[0].speakerId !== 'A') {
    console.log(`[🏓 V49.0 A-INSERT] B-first detected, inserting A opener (${detectedLang})`);
    workingDialogue.unshift({
      turn: 0,
      speakerId: 'A',
      speakerName: personaA.name,
      text: aOpeners[detectedLang],
    });
  }

  const correctedDialogue: SummonDialogueTurn[] = [];

  for (let i = 0; i < workingDialogue.length; i++) {
    const turn = workingDialogue[i];
    const lastTurn = correctedDialogue[correctedDialogue.length - 1];
    
    // 🏓 V49.0: 연속 발언 스킵 (텍스트 귀속 보존)
    if (lastTurn && turn.speakerId === lastTurn.speakerId) {
      console.log(`[🏓 V49.0 SKIP] ${turn.speakerName} 연속 발언 제거 (턴 ${i + 1})`);
      continue;
    }

    correctedDialogue.push({
      ...turn,
      turn: correctedDialogue.length + 1,
    });
  }

  // 🏓 V49.0: 최소 4턴 강제 - 미달 시 에러 throw (retry 트리거용)
  if (correctedDialogue.length < 4) {
    console.error(`[🏓 V49.0 FAIL] ${correctedDialogue.length} turns < 4 minimum!`);
    throw new Error(`[V49.0] Insufficient turns: ${correctedDialogue.length}/4 minimum`);
  }

  console.log(`[🏓 V49.0 OK] ${correctedDialogue.length} turns validated (A-first guaranteed)`);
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
 * 🏓 V49.0: Pad Dialogue to Minimum Turns
 * LLM이 4턴 미만 생성 시 자동 패딩 (대화 흐름 유지)
 */
function padDialogueToMinimum(
  dialogue: SummonDialogueTurn[],
  personas: SummonDebatePersona[],
  minTurns: number,
  language: 'ko' | 'en' | 'ja'
): SummonDialogueTurn[] {
  // 연속 발언 제거하며 교차 대화 구성
  const cleanedDialogue: SummonDialogueTurn[] = [];
  for (const turn of dialogue) {
    const lastTurn = cleanedDialogue[cleanedDialogue.length - 1];
    if (lastTurn && turn.speakerId === lastTurn.speakerId) continue;
    cleanedDialogue.push({ ...turn, turn: cleanedDialogue.length + 1 });
  }

  // 이미 충분하면 반환
  if (cleanedDialogue.length >= minTurns) return cleanedDialogue;

  // A/B 페르소나 찾기
  const personaA = personas.find(p => p.id === 'A' || p.stance === 'proponent');
  const personaB = personas.find(p => p.id === 'B' || p.stance === 'opponent');
  if (!personaA || !personaB) return cleanedDialogue;

  // 패딩용 반박 템플릿 (언어별)
  const rebuttalTemplates: Record<string, string[]> = {
    ko: ['그건 논점 이탈이야', '증거 대봐', '아니 그게 아니라', 'ㅋㅋ 진심?'],
    en: ['That\'s off-topic', 'Show me receipts', 'Nah that ain\'t it', 'Lmao you serious?'],
    ja: ['それ論点ずれてる', '証拠出せよ', 'いや違うから', '草 マジ?']
  };
  const templates = rebuttalTemplates[language] || rebuttalTemplates.en;

  // 🏓 V49.0: 항상 A→B→A→B 순서 보장
  // 1. 빈 대화면 A부터 시작
  // 2. 첫 발언자가 B면 A를 먼저 삽입
  if (cleanedDialogue.length === 0) {
    cleanedDialogue.push({
      turn: 1,
      speakerId: personaA.id,
      speakerName: personaA.name,
      text: templates[0],
    });
  } else if (cleanedDialogue[0].speakerId !== personaA.id) {
    // 첫 발언자가 A가 아니면 A 삽입
    cleanedDialogue.unshift({
      turn: 1,
      speakerId: personaA.id,
      speakerName: personaA.name,
      text: templates[0],
    });
    // 턴 번호 재정렬
    cleanedDialogue.forEach((turn, idx) => turn.turn = idx + 1);
  }

  // 마지막 발언자 확인 후 교차로 패딩
  const lastSpeaker = cleanedDialogue[cleanedDialogue.length - 1]?.speakerId || 'A';
  let nextSpeaker = lastSpeaker === 'A' ? personaB : personaA;

  while (cleanedDialogue.length < minTurns) {
    const templateIdx = cleanedDialogue.length % templates.length;
    cleanedDialogue.push({
      turn: cleanedDialogue.length + 1,
      speakerId: nextSpeaker.id,
      speakerName: nextSpeaker.name,
      text: templates[templateIdx],
    });
    nextSpeaker = nextSpeaker.id === personaA.id ? personaB : personaA;
  }

  console.log(`[🏓 V49.0 PAD] Padded dialogue from ${dialogue.length} to ${cleanedDialogue.length} turns`);
  return cleanedDialogue;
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
  console.log(`[🔍 FORENSIC-5] validatedPersonas names: ${result.map(p => p.name).join(', ')}`);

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
  const result = dialogue.map(turn => {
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
  console.log(`[🔍 FORENSIC-6] Final dialogue speakers: ${result.map(t => t.speakerName).join(' → ')}`);
  return result;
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
 * 🎭 [Phase 5.1] 대화에서 언급된 인물명 추출
 * 대화 텍스트에서 기존 페르소나에 없는 새로운 인물명을 추출
 */
function extractMentionedPersonas(
  dialogue: SummonDialogueTurn[],
  existingNames: Set<string>,
  language: 'ko' | 'en' | 'ja'
): { name: string; context: string }[] {
  const mentionedPersonas: { name: string; context: string }[] = [];
  const foundNames = new Set<string>();
  
  // 한국어 인물명 패턴: 2-4글자 한글이름 + 숫자(기안84) 또는 이름 뒤에 씨/님/대표 등
  // 영어 인물명 패턴: 대문자로 시작하는 이름
  const koreanNamePatterns = [
    /([가-힣]{2,4}\d{0,3})(?:씨|님|대표|회장|사장|의원|작가|감독|배우|가수)?(?:\s|,|\.|\)|에게|가|이|를|을|은|는|의|와|과|랑)/g,
    /([가-힣]{2,4}\d{0,3})(?:씨|님|대표|회장|사장|의원|작가|감독|배우|가수)(?=\s|,|\.|\)|$)/g,
  ];
  const englishNamePattern = /\b([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)\b/g;
  
  // 제외할 일반 단어들
  const excludeWords = new Set([
    // 한국어 일반 명사
    '대표', '회장', '사장', '의원', '작가', '감독', '배우', '가수', '기자', '교수', '의사', '변호사',
    '정부', '국민', '시민', '언론', '미디어', '사회', '경제', '정치', '문화', '기술',
    '오늘', '내일', '어제', '지금', '여기', '저기', '이것', '저것', '그것',
    '사람', '사람들', '누구', '무엇', '어디', '언제', '왜', '어떻게',
    // 영어 일반 단어
    'The', 'This', 'That', 'What', 'When', 'Where', 'Why', 'How', 'Who',
    'However', 'Therefore', 'Meanwhile', 'Furthermore', 'Moreover',
  ]);
  
  for (const turn of dialogue) {
    const text = turn.text;
    
    // 한국어 패턴 매칭
    for (const pattern of koreanNamePatterns) {
      // 🔥 Fix: lastIndex 리셋 (전역 정규식 상태 초기화)
      pattern.lastIndex = 0;
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const name = match[1].trim();
        // 2글자 이상, 기존 페르소나에 없고, 제외 단어가 아닌 경우만
        if (
          name.length >= 2 &&
          !existingNames.has(name) &&
          !foundNames.has(name) &&
          !excludeWords.has(name)
        ) {
          // 문맥 추출 (앞뒤 30자)
          const matchIndex = match.index;
          const contextStart = Math.max(0, matchIndex - 30);
          const contextEnd = Math.min(text.length, matchIndex + name.length + 30);
          const context = text.slice(contextStart, contextEnd);
          
          foundNames.add(name);
          mentionedPersonas.push({ name, context });
        }
      }
    }
    
    // 영어 패턴 매칭 (language가 en인 경우)
    if (language === 'en') {
      // 🔥 Fix: lastIndex 리셋
      englishNamePattern.lastIndex = 0;
      let match;
      while ((match = englishNamePattern.exec(text)) !== null) {
        const name = match[1].trim();
        if (
          name.length >= 2 &&
          !existingNames.has(name) &&
          !foundNames.has(name) &&
          !excludeWords.has(name)
        ) {
          const matchIndex = match.index;
          const contextStart = Math.max(0, matchIndex - 30);
          const contextEnd = Math.min(text.length, matchIndex + name.length + 30);
          const context = text.slice(contextStart, contextEnd);
          
          foundNames.add(name);
          mentionedPersonas.push({ name, context });
        }
      }
    }
  }
  
  console.log(`[SUMMON] Extracted ${mentionedPersonas.length} mentioned personas: ${mentionedPersonas.map(p => p.name).join(', ')}`);
  return mentionedPersonas;
}

/**
 * 🎭 [Phase 5.2] 언급된 인물을 동적 페르소나로 변환
 */
function createMentionedPersonas(
  mentionedNames: { name: string; context: string }[],
  startId: number,
  language: 'ko' | 'en' | 'ja'
): SummonDebatePersona[] {
  return mentionedNames.map((mentioned, index) => {
    // 문맥에서 관계 추론 (간단한 휴리스틱)
    const context = mentioned.context.toLowerCase();
    let stance: 'support' | 'oppose' | 'neutral' = 'neutral';
    let title = language === 'ko' ? '관련 인물' : 'Related Person';
    
    // 문맥에서 관계 힌트 추출
    if (context.includes('친구') || context.includes('동료') || context.includes('함께')) {
      title = language === 'ko' ? '관련 인물' : 'Associate';
    } else if (context.includes('비판') || context.includes('반대') || context.includes('지적')) {
      stance = 'oppose';
      title = language === 'ko' ? '비판 대상' : 'Critic Target';
    } else if (context.includes('지지') || context.includes('응원') || context.includes('칭찬')) {
      stance = 'support';
      title = language === 'ko' ? '지지자' : 'Supporter';
    }
    
    return {
      id: `M${startId + index}`, // M = Mentioned
      name: mentioned.name,
      title,
      stance,
      archetypeId: 'mentioned', // 동적으로 추가된 인물
      domain: '',
      isActive: true,
      isParticipant: false, // 언급만 됨, 아직 대화 미참여
      isMentioned: true, // 🔥 새 필드: 언급된 인물 표시
      description: `${language === 'ko' ? '대화에서 언급됨' : 'Mentioned in dialogue'}`,
    } as SummonDebatePersona;
  });
}

/**
 * 🎭 [Phase 5] Expand Persona Pool with Non-Participants
 * 항상 정확히 12개의 페르소나를 출력 (참여자 + 비참여자)
 * CANONICAL_ARCHETYPES를 사용하여 12개 보장
 * 중복 아키타입은 첫 번째만 유지, 비표준 아키타입은 제외
 * 🔥 + 대화에서 언급된 인물 동적 추가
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
    
    // 🎯 V47.0: 'ja'를 'en'으로 fallback (ARCHETYPE_DESCRIPTIONS에 ja 없음)
    const langKey = language === 'ja' ? 'en' : language;
    archetypeToPersona.set(p.archetypeId, {
      ...p,
      isParticipant: dialogueSpeakerIds.has(p.id),
      description: p.description || p.title || ARCHETYPE_DESCRIPTIONS[p.archetypeId]?.[langKey] || p.archetypeId,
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
  
  // 🔥 Phase 5.3: 대화에서 언급된 인물 추출 및 추가
  const existingNames = new Set(fullPool.map(p => p.name));
  const mentionedNames = extractMentionedPersonas(dialogue, existingNames, language);
  
  if (mentionedNames.length > 0) {
    const mentionedPersonas = createMentionedPersonas(mentionedNames, fullPool.length, language);
    fullPool.push(...mentionedPersonas);
    console.log(`[SUMMON Persona Pool] Added ${mentionedPersonas.length} mentioned personas: ${mentionedPersonas.map(p => p.name).join(', ')}`);
  }
  
  const participantCount = fullPool.filter(p => p.isParticipant).length;
  const mentionedCount = fullPool.filter(p => (p as any).isMentioned).length;
  console.log(`[SUMMON Persona Pool] Total ${fullPool.length} personas: ${participantCount} participants, ${mentionedCount} mentioned, ${fullPool.length - participantCount - mentionedCount} non-participants`);
  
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
  stance: 'proponent' | 'opponent' | 'neutral' | 'support' | 'oppose';
  archetypeId: string;
  domain: string;
  isActive: boolean;
  /** Phase 5: 대화에 참여한 이해관계자 여부 */
  isParticipant: boolean;
  /** Phase 5: 사용자에게 노출되는 현실적 직함/역할 (아키타입 라벨 대신) */
  description: string;
  /** Phase 5.3: 대화에서 언급된 인물 여부 (동적 추가) */
  isMentioned?: boolean;
  /** 🔥 사용자 직접 지명 소환 여부 */
  isSummonedByUser?: boolean;
  /** 🔥 검색된 맥락 정보 (사용자 지명 소환 시) */
  personContext?: string;
}

export interface SummonDialogueTurn {
  turn: number;
  speakerId: string;
  speakerName: string;
  text: string;
  sourceIds: number[];
  emotion?: string;
  stageDirection?: string;  // 🔥 V43.0: 감정 지문 (예: "실성한 듯 웃으며", "격분하며")
  // 🎬 V59.1: Watch Mode 확장 필드
  act?: 1 | 2 | 3;
  beatType?: 'ignite' | 'define' | 'external' | 'reframe' | 'clash' | 'split' | 'conclusion' | 'cliffhanger' | 'normal';
  messageType?: 'TEXT' | 'LINK' | 'TIMELINE' | 'QUOTE' | 'DM' | 'MOD_NOTE';
  // 🎭 V59.1: Speaker Role & Intent Tag
  role?: SpeakerRole;
  intentTag?: IntentTag;
  meta?: {
    isInferred?: boolean;
    traceId?: string;
    typingDelayMs?: number;
    // ⌨️ Typing pulse data
    typingPulses?: number;
    falseStart?: boolean;
  };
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
  // 🎬 V59.1: Watch Mode 메타데이터
  watchMode?: boolean;
  traceId?: string;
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

**4. 🏓 V49.0 SNL 핑퐁 배틀 (필수!):**

⚠️ **[절대 규칙] MAX 1-2문장, 50자 이내! 길면 실격!**

🏓 **[Rule 1] 핑퐁 구조:**
- 최소 4턴 빠른 공방! A→B→A→B...
- **각 턴 MAX 1-2문장, 50자 이내!** 짧고 날카롭게!

🥊 **[Rule 2] 시작은 슬랭으로:**
"야 이거 실화냐?", "ㅋㅋㅋ 진심?", "어이가 없네", "Bruh" 

💀 **[Rule 3] 팩트는 짧게 찌르기:**
❌ "2025년 9월에 성희롱 사건이 있었다"
✅ "9월에 영수증 [3] 뜬 거 잊었어?"

🔥 **[Rule 4] 격식체 파괴:**
- "~입니다/합니다/해요" → 금지!
- 강제: ~야, ~거든, ~냐?, ~잖아

**5. 토론 진행 규칙:**
- **형식:** JSON dialogue_turns 배열. 각 항목 1-2문장!
- **순서:** A ↔ B 빠른 교차. 긴 발언 금지.

**6. 출처 (8개 최대):**
- 모든 주장에 [n] 표기 필수.

**7. 출력 형식:**
JSON 형식으로 응답:
{
  "personas": [
    { "id": "A", "name": "이름", "title": "직함", "stance": "proponent|opponent|neutral", "archetypeId": "protagonist|antagonist|..." }
  ],
  "dialogue_turns": [
    { "turn": 1, "speakerId": "A", "speakerName": "이름", "text": "야 이거 실화냐?[1]", "sourceIds": [1] },
    { "turn": 2, "speakerId": "B", "speakerName": "이름", "text": "뭐? 그거 다 밝혀졌잖아[2]", "sourceIds": [2] }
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

**4. 🏓 V49.0 SNL Ping-Pong Battle (REQUIRED!):**

⚠️ **[ABSOLUTE RULE] MAX 1-2 sentences, UNDER 50 CHARS! Longer = disqualified!**

🏓 **[Rule 1] Ping-Pong Structure:**
- 🔴 **MIN 4 TURNS REQUIRED!** A→B→A→B (2 turns = FAIL!)
- **MAX 1-2 sentences per turn, UNDER 50 CHARS!** Short and sharp!

🥊 **[Rule 2] Start with Slang:**
"Wait is this real?", "Lmao", "Bruh", "You can't be serious"

💀 **[Rule 3] Stab with Facts:**
❌ "In September 2025, there was a harassment incident"
✅ "Forgot that receipt [3] from September?"

🔥 **[Rule 4] Kill Formality:**
- BANNED: "I think", "It appears", "However"
- FORCE: slang, clap-backs, attitude!

**5. Debate Rules:**
- **Format:** JSON dialogue_turns array. 1-2 sentences per turn!
- **Order:** Rapid A ↔ B alternation. No long speeches.

**6. Sources (max 8):**
- All claims MUST have [n] citation.

**7. Output Format:**
JSON response:
{
  "personas": [
    { "id": "A", "name": "Name", "title": "Title", "stance": "proponent|opponent|neutral", "archetypeId": "protagonist|antagonist|..." }
  ],
  "dialogue_turns": [
    { "turn": 1, "speakerId": "A", "speakerName": "Name", "text": "Wait is this real?[1]", "sourceIds": [1] },
    { "turn": 2, "speakerId": "B", "speakerName": "Name", "text": "Check the receipts[2]", "sourceIds": [2] }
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
  
  const result = knownPersons.filter(name => question.includes(name));
  console.log(`[🔍 FORENSIC-1] extractedPersons from question: ${JSON.stringify(result)} (하드코딩 ${knownPersons.length}명 중 매칭)`);
  return result;
}

/**
 * 🎭 Main SUMMON Debate Generation (Phase 3: Dynamic Casting + Turn Control)
 * @param userSummonedPersonas 🔥 사용자가 직접 지명 소환한 페르소나 목록 (isSummonedByUser: true)
 * @param watchMode 🎬 V59.1: Watch Mode 활성화 시 30턴 3막 구조 적용
 */
export async function generateSummonDebate(
  question: string,
  searchContext: string = '',
  language: 'ko' | 'en' | 'ja' = 'ko',
  externalSearchFn?: (query: string) => Promise<SearchResult[]>,
  userSummonedPersonas?: SummonDebatePersona[],
  watchMode: boolean = true,  // 🎬 V59.1: 기본값 true로 Watch Mode 활성화
  forceMaxTokens?: number  // 🎬 V265.0: 토큰 기반 분량 (1000-8000 범위)
): Promise<SummonDebateResult> {
  // 🎬 V59.1: TRACE_ID 생성
  const traceId = `SUMMON_${Date.now().toString(36).toUpperCase()}`;
  console.log(`[🎬 SUMMON] TRACE_ID=${traceId} watchMode=${watchMode} forceMaxTokens=${forceMaxTokens || '없음'}`);
  
  const domain = detectDomain(question);
  const persons = extractPersonNames(question);
  
  // 🎯 V47.0: 'ja'를 'ko'로 fallback (orchestrateDataCollectionEnhanced에 ja 미지원)
  const orchestrationLang: 'ko' | 'en' = language === 'ja' ? 'ko' : language;
  
  // Phase 2 Enhanced: 메가 번들 쿼리 + 티어드 캐시 + 인텔리전스 브리핑
  const orchestrationResult = await orchestrateDataCollectionEnhanced(
    question,
    persons,
    domain,
    orchestrationLang,
    externalSearchFn,
    false // skipBriefing = false (브리핑 생성)
  );
  
  const { enhancedContext, legacyContext, bundledQuery, cacheHit, costs } = orchestrationResult;
  
  console.log(`[SUMMON] Enhanced Orchestration: domain=${enhancedContext.metadata.domain}, cache=${cacheHit}, search=${costs.searchApiCalls}, brief=${costs.llmBriefCalls}`);
  
  // Enhanced Context에서 데이터 추출
  const { dbPersona: archetypes, realityContext, knownTitles, searchSnippets } = enhancedContext.rawContext;
  const { intelligenceBrief } = enhancedContext;
  const fullCatalog = (enhancedContext as any).fullCatalog || [];

  // 🎯 V58.0 Gate 3.4: FullCatalog 기반 stakeholder 추출
  const stakeholders = extractStakeholdersFromContext(
    question,
    fullCatalog || [],
    language === 'ja' ? 'ko' : language
  );

  // [2.1] Dynamic Stakeholder Casting: 갈등 축 식별 + 최적 A/B 선발
  // 🎯 V58.0 Gate 3.5: stakeholders 전달
  const casting = await castStakeholders(
    question,
    domain,
    intelligenceBrief,
    archetypes,
    knownTitles,
    language,
    stakeholders  // 🎯 V58.0: stakeholders 전달
  );
  
  console.log(`[SUMMON Casting] Conflict axis: ${casting.conflictAxis.mainAxis}, A: ${casting.protagonistName}, B: ${casting.antagonistName}`);

  const systemPrompt = buildMasterSystemPrompt(realityContext, archetypes, language);

  // 인텔리전스 브리핑을 활용한 프롬프트 구성 (논리적 흐름 지시 포함)
  const enrichedContext = buildEnrichedContextWithBrief(enhancedContext, searchContext, language);
  const castingInfo = buildCastingPrompt(casting, language);
  const logicalFlowInstructions = buildLogicalFlowInstructions(intelligenceBrief, language);
  
  // 🔥 사용자 지명 소환 페르소나 특수 지시 (있을 경우에만)
  let userSummonedModifier = '';
  if (userSummonedPersonas && userSummonedPersonas.length > 0) {
    const summonedNames = userSummonedPersonas.map(p => p.name).join(', ');
    const modifier = getUserSummonedPromptModifier(language);
    userSummonedModifier = language === 'ko'
      ? `\n🔥 **사용자 지명 소환 참가자: ${summonedNames}**\n${modifier}\n`
      : language === 'ja'
      ? `\n🔥 **ユーザー指名召喚参加者: ${summonedNames}**\n${modifier}\n`
      : `\n🔥 **User-Summoned Participants: ${summonedNames}**\n${modifier}\n`;
    console.log(`[🔥 SUMMON] User-summoned personas injected: ${summonedNames}`);
  }
  
  // 🛡️ V59.1: Stance Extractor 호출 (Watch Mode에서만)
  let entityStances: StanceExtractorResult | null = null;
  if (watchMode) {
    // fullCatalog에서 entities 추출
    const entities = (fullCatalog as any[])
      .filter((item: any) => item.kind === 'PERSON' || item.kind === 'ORG')
      .slice(0, 10)
      .map((item: any, idx: number) => ({
        id: `entity_${idx}`,
        name: item.name,
        type: item.kind
      }));
    
    // searchSnippets에서 evidence 추출
    const evidenceList = (searchSnippets || []).slice(0, 10).map((s: any, idx: number) => ({
      source_id: `src_${idx}`,
      url: s.url || '',
      title: s.title || '',
      text: s.snippet || s.text || '',
      published_at: s.date || ''
    }));
    
    if (entities.length > 0) {
      console.log(`[🛡️ STANCE] Extracting stances for ${entities.length} entities from ${evidenceList.length} sources`);
      entityStances = await extractEntityStances(question, entities, evidenceList, language);
      console.log(`[🛡️ STANCE] Result: ${entityStances.entity_stances.length} stances extracted`);
    }
  }
  
  // 🎬 V59.1: Watch Mode 30턴 3막 프롬프트 vs 핑퐁 4턴 프롬프트
  const userPrompt = watchMode ? buildWatchModePrompt(question, castingInfo, userSummonedModifier, enrichedContext, logicalFlowInstructions, language, traceId, entityStances)
    : (language === 'ko' 
    ? `질문: ${question}

${castingInfo}
${userSummonedModifier}
${enrichedContext}

${logicalFlowInstructions}

🏓 **V49.0 SNL 핑퐁 배틀 - 10가지 티키타카 공격기술:**

🔴 **필수 규칙:**
- **최소 4턴!** A→B→A→B (2턴은 실패!)
- 각 발언 **MAX 1-2문장, 50자 이내!**
- "~입니다/합니다" 금지! → "~냐?/~거든/~잖아" 필수!

🎯 **10가지 SNL급 공격기술 (랜덤 선택):**
1. [말꼬리 지옥] 상대 단어 비꼬기: "경제 주역? 엑스트라도 못하면서!"
2. [인신공격 빌드업] 팩트→논리비약→외모/나이 비하: "나토 얘긴 관둬. [1] 거기서 졸았던 눈꺼풀이 더 시급해"
3. [멕이는 칭찬] 가짜 극찬+비수: "와 대단해! 유죄 34건 [3] 속에서도 뻔뻔함 유지하다니!"
4. [내로남불 반사] 상대 논리 역공: "민주주의 위협? 지지율 꼴등인 네가 진짜 위협 아냐?"
5. [기적의 비유] 우스꽝스러운 비유: "네 국정은 불타는 쓰레기통에 향수 뿌리는 꼴이야"
6. [현실 부정] 뻔뻔하게 우기기: "내가 언제? 너 또 치매냐? 영수증 [7]이나 다시 봐"
7. [물귀신 작전] 논점 전환: "내 유죄가 문제? 네 아들 노트북 [5] 코카인은?"
8. [무표정 팩트살인] 차갑게 한 문장: "말 잘했어. 근데 삼성이 너 버린 영수증 [3] 떴는데?"
9. [자폭 유도] 칭찬→자랑→뒤통수: "김정은이랑 친한 거 [4] 자랑스럽지? 걔가 너 '미치광이'라고 한 건?"
10. [제3자 소환] 지지자/가족 언급: "전미교장협회 [3]조차 널 포기했대. 오바마도 웃고 있을걸?"

위 질문에 대해 SUMMON 토론을 생성하세요. 반드시 JSON 형식으로 응답하세요.
**중요:** 턴 순서는 A-B-A-B-A-B 패턴. 동일 인물 연속 발언 금지.`
    : `Question: ${question}

${castingInfo}
${userSummonedModifier}
${enrichedContext}

${logicalFlowInstructions}

🏓 **V49.0 SNL Ping-Pong Battle - 10 Attack Techniques:**

🔴 **REQUIRED:**
- **MIN 4 TURNS!** A→B→A→B (2 turns = FAIL!)
- Each turn **MAX 1-2 sentences, under 50 chars!**
- "I think/I believe" BANNED! → slang only!

🎯 **10 SNL Attack Techniques (pick randomly):**
1. [Word-Trap] Mock their word choice: "Economy leader? You can't even act as an extra!"
2. [Escalation] Fact→leap→personal attack: "Forget NATO. [1] Your eyelids at that meeting are the real issue"
3. [Sarcastic Praise] Fake compliment+stab: "Wow amazing! Staying shameless with 34 guilty verdicts [3]!"
4. [Mirroring] Reverse their logic: "Democracy threat? You with bottom ratings are the real threat!"
5. [Absurd Comparison] Ridiculous analogy: "Your governance is like spraying perfume on a burning dumpster"
6. [Gaslighting] Deny everything: "When did I? You got dementia again? Check receipt [7]"
7. [Whataboutism] Change topic: "My guilty verdict? What about your son's laptop [5] cocaine?"
8. [Deadpan Fact-Check] Cold one-liner: "Nice speech. But Samsung dumped you, receipt [3] is out"
9. [Self-Trap] Praise→brag→backstab: "Proud of Kim Jong-un friendship [4]? He called you 'lunatic' tho"
10. [Third-Party Burn] Use allies/family: "Even Teachers Association [3] gave up on you. Obama's laughing"

Generate a SUMMON debate. Respond in JSON format only.
**CRITICAL:** Turn order A-B-A-B pattern. NO consecutive same speaker.`);

  try {
    // 🏓 V49.0: SNL 핑퐁 배틀 - Safety OFF & Maximum Savagery!
    const langForInstruction: 'ko' | 'en' | 'ja' = language;
    // 🎬 V265.0: 토큰 기반 분량 - maxOutputTokens 동적 설정 (1000-8000)
    const targetTokens = Math.min(Math.max(forceMaxTokens || 4000, 1000), 8000);
    console.log(`[🎬 V265.0] Token-based generation: targetTokens=${targetTokens}`);
    
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-exp',
      systemInstruction: getV43SystemInstruction(langForInstruction),
      generationConfig: {
        temperature: 1.0, // V49.0: Maximum creative savagery!
        maxOutputTokens: targetTokens, // V265.0: 사용자 지정 토큰 수 (1000-8000)
        responseMimeType: 'application/json'
      },
      safetySettings: [
        { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
        { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
        { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
        { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE }
      ]
    });

    // 🎬 V265.0: Token-based generation - 토큰 예산 내 최대 콘텐츠 생성
    // 턴 수는 토큰 예산에 따라 자동 결정됨 (약 400 토큰/턴)
    const MAX_TURN_RETRIES = 2;  // V265.0: 재시도 2회로 축소 (토큰 기반은 분량 보장됨)
    const expectedTurns = Math.floor(targetTokens / 400);  // 대략적인 예상 턴 수
    const MIN_TURNS = Math.max(4, Math.floor(expectedTurns * 0.5));  // 최소 4턴 또는 예상의 50%
    const TARGET_TURNS = expectedTurns;
    let turnRetryCount = 0;
    let validParsed: any = null;
    let lastTurnCount = 0;
    console.log(`[🎬 V265.0] TRACE=${traceId} targetTokens=${targetTokens} expectedTurns=${expectedTurns} MIN_TURNS=${MIN_TURNS} watchMode=${watchMode}`);
    
    while (turnRetryCount < MAX_TURN_RETRIES) {
      turnRetryCount++;
      console.log(`[🔄 V54.0 SUMMON] 턴 생성 시도 ${turnRetryCount}/${MAX_TURN_RETRIES}...`);
      
      // 🔴 V109.2: 재시도 시 강제 경고 문구 동적 추가 (12턴 필수)
      let actualPrompt = systemPrompt + '\n\n' + userPrompt;
      if (turnRetryCount > 1) {
        const forcedAlert = language === 'ko'
          ? `\n\n🚨🚨🚨 [SYSTEM ALERT - CRITICAL FAILURE] 🚨🚨🚨
이전 응답이 턴 수 검증에 실패했습니다!

❌ 이전 응답: ${lastTurnCount}턴 (실패)
✅ 필수 요구: 정확히 ${MIN_TURNS}턴 이상!

🔴 **지금 당장 dialogue_turns에 ${MIN_TURNS}개 이상의 대화 턴을 생성하세요!**
🔴 **${MIN_TURNS}턴 미만은 절대 수락되지 않습니다!**
🔴 **구조: A→B→A→B... (최소 ${MIN_TURNS}턴 연속 생성)**

🚨 dialogue_turns 배열에 정확히 ${MIN_TURNS}개 이상의 턴을 포함하세요! 🚨\n\n`
          : `\n\n🚨🚨🚨 [SYSTEM ALERT - CRITICAL FAILURE] 🚨🚨🚨
Previous response FAILED turn count validation!

❌ Previous: ${lastTurnCount} turns (FAILED)
✅ Required: EXACTLY ${MIN_TURNS}+ turns!

🔴 **Generate EXACTLY ${MIN_TURNS} OR MORE dialogue_turns NOW!**
🔴 **Less than ${MIN_TURNS} turns will NEVER be accepted!**
🔴 **Structure: A→B→A→B... (minimum ${MIN_TURNS} turns continuous)**

🚨 Include EXACTLY ${MIN_TURNS}+ turns in dialogue_turns array! 🚨\n\n`;
        
        actualPrompt = forcedAlert + actualPrompt;
        console.log(`[🚨 V54.0 SUMMON] 강제 경고 문구 추가됨 (시도 ${turnRetryCount})`);
      }
      
      const result = await model.generateContent(actualPrompt);
      const responseText = result.response?.text() || '';
      const parsed = safeParseJSON(responseText);
      
      if (!parsed) {
        console.log(`[⚠️ V54.0 SUMMON] JSON 파싱 실패, 재시도...`);
        continue;
      }
      
      // 턴 수 체크
      const rawDialogue: SummonDialogueTurn[] = parsed.dialogue_turns || parsed.dialogue || [];
      lastTurnCount = rawDialogue.length;
      console.log(`[📝 V54.0 SUMMON] 턴 파싱 결과: ${rawDialogue.length}개 (최소 ${MIN_TURNS}개 필요)`);
      
      if (rawDialogue.length >= MIN_TURNS) {
        validParsed = parsed;
        console.log(`[✅ V54.0 SUMMON] 턴 검증 성공! ${rawDialogue.length}턴 (시도 ${turnRetryCount})`);
        break;
      } else {
        console.log(`[⚠️ V54.0 SUMMON] 턴 부족 (${rawDialogue.length}/${MIN_TURNS}) - 재시도 ${turnRetryCount}/${MAX_TURN_RETRIES}`);
      }
    }
    
    // 🔴 V54.0: 모든 재시도 소진 후에도 4턴 미달이면 fallback
    if (!validParsed) {
      console.log(`[❌ V54.0 SUMMON] 모든 재시도 소진! 최종 턴 수: ${lastTurnCount}/${MIN_TURNS}`);
      return createFallbackResult(question, domain, language);
    }

    const parsed = validParsed;
    // 🔴 V54.0: parsed 검증은 위 루프에서 완료됨

    // [Phase 5] 모델 출력 페르소나 정규화
    const rawPersonas = normalizeRawPersonas(parsed.personas || [], language);
    
    // [2.1] Casting Validation: 캐스팅 결과 강제 적용
    const validatedPersonas = validateAndApplyCasting(rawPersonas, casting, language);
    
    // [2.1] V47.0: dialogue_turns (신규) 또는 dialogue (하위 호환) 지원
    const rawDialogue: SummonDialogueTurn[] = parsed.dialogue_turns || parsed.dialogue || [];
    const reconciledDialogue = reconcileDialogueWithCasting(rawDialogue, casting);
    
    // 🏓 V49.0: Strict Turn-Taking with Retry Logic
    let processedDialogue: SummonDialogueTurn[];
    try {
      processedDialogue = applyTurnControl(reconciledDialogue, validatedPersonas);
      console.log(`[🏓 V49.0] Turn control OK: ${rawDialogue.length} -> ${processedDialogue.length} turns`);
    } catch (turnError: any) {
      console.warn(`[🏓 V49.0 RETRY] Turn validation failed: ${turnError.message}`);
      
      // 🔄 V109.2 Retry: If < MIN_TURNS, pad with alternating generic turns
      const paddedDialogue = padDialogueToMinimum(reconciledDialogue, validatedPersonas, MIN_TURNS, language);
      processedDialogue = cleanDialogueOutput(paddedDialogue);
      console.log(`[🏓 V49.0 PADDED] Dialogue padded to ${processedDialogue.length} turns`);
    }

    // [2.5] Cited Inference: 소스 구축 및 인용 검증
    const rawSources: SummonSource[] = parsed.sources || [];
    const validatedSources = buildSourcesFromBrief(rawSources, intelligenceBrief, searchSnippets);
    const citedDialogue = validateAndEnrichCitations(processedDialogue, validatedSources, intelligenceBrief);
    
    // [2.5] Citation Coverage 로깅
    const citationCoverage = calculateCitationCoverage(citedDialogue);
    console.log(`[SUMMON Citation] Coverage: ${citationCoverage.coveragePercent}% (${citationCoverage.turnsWithCitations}/${citationCoverage.totalTurns} turns, ${citationCoverage.uniqueCitations} unique sources)`);

    // 🔥 V46.0: 3문장 펀치 출력 검증 및 강제 절단
    const v46ValidatedDialogue = applyV46OutputValidation(citedDialogue, language);
    
    // 🏓 V49.0: 공유 유틸리티로 연속 발언 방지 강제 적용
    const beforeGuard = v46ValidatedDialogue.length;
    let v49ValidatedDialogue = enforcePingPongTurns(v46ValidatedDialogue, 'speaker');
    if (v49ValidatedDialogue.length !== beforeGuard) {
      console.log(`[🏓 V49.0 SUMMON] 연속 발언 방지 적용: ${beforeGuard}턴 → ${v49ValidatedDialogue.length}턴`);
    }

    // 🎬 V59.1: Watch Mode 후처리 - 완전한 파이프라인
    let finalDialogue = v49ValidatedDialogue;
    if (watchMode) {
      console.log(`[🎬 SUMMON] TRACE=${traceId} WATCH_MODE_POSTPROCESS_START: ${finalDialogue.length} turns`);
      
      // 1. 정확히 30턴 보장 (부족 시 백필, 초과 시 trim)
      finalDialogue = await ensure30TurnsForSummon(finalDialogue, validatedPersonas, language, traceId);
      
      // 2. 2명 화자 시 SYSTEM pseudo-speaker 삽입
      finalDialogue = injectPseudoSpeakerForTwoPersons(finalDialogue, language, traceId);
      
      // 3. 최소 4명 화자 강제 보장 (synthetic fallback 포함)
      finalDialogue = ensureMinimumSpeakers(finalDialogue, validatedPersonas, language, traceId);
      
      // 4. 화자 지배 방지 (40% 초과 금지)
      finalDialogue = enforceSpeakerDominanceLimit(finalDialogue, validatedPersonas, traceId);
      
      // 5. 같은 쌍 4턴 연속 방지
      finalDialogue = enforceNoPairRepetition(finalDialogue, validatedPersonas, traceId);
      
      // 6. Speaker Role 동적 할당 (dialogue의 speakerId 기반)
      const roleMap = assignSpeakerRoles(finalDialogue, traceId);
      
      // 7. Act 및 beatType 강제 적용
      finalDialogue = applyActAndBeatTypes(finalDialogue, traceId);
      
      // 8. Intent Tag 할당 (Act별 Recipe 기반)
      finalDialogue = assignIntentTags(finalDialogue, traceId);
      
      // 9. Anti-Loop Guard (Intent 반복 방지 + FACT_CHECKER 간격)
      finalDialogue = applyAntiLoopGuards(finalDialogue, roleMap, traceId, validatedPersonas);
      
      // 10. 외부 입력 삽입 (Act 경계 + 5-7턴 간격 통합)
      finalDialogue = insertExternalInputEvents(finalDialogue, language, traceId);
      finalDialogue = insertExternalInputsAtIntervals(finalDialogue, language, traceId);
      
      // 11. Typing 메타데이터 추가
      finalDialogue = addTypingMetadata(finalDialogue, traceId);
      
      // 12. 최종 30턴 확인 (화자 삽입으로 초과 가능)
      if (finalDialogue.length > 30) {
        finalDialogue = finalDialogue.slice(0, 30);
        finalDialogue.forEach((t, idx) => { t.turn = idx + 1; });
      }
      
      const finalSpeakers = new Set(finalDialogue.map(t => t.speakerId)).size;
      const finalRoles = new Set(finalDialogue.map(t => t.role).filter(Boolean)).size;
      const finalIntents = new Set(finalDialogue.map(t => t.intentTag).filter(Boolean)).size;
      console.log(`[🎬 SUMMON] TRACE=${traceId} WATCH_MODE_POSTPROCESS_DONE: ${finalDialogue.length} turns, ${finalSpeakers} speakers, ${finalRoles} roles, ${finalIntents} intent types`);
    }

    // [Phase 5] 전체 12인 페르소나 풀 확장 (참여자 + 비참여자)
    const fullPersonaPool = expandPersonaPool(validatedPersonas, archetypes, finalDialogue, language);

    return {
      question,
      domain,
      language,
      personas: fullPersonaPool, // Phase 5: 전체 페르소나 풀 출력
      dialogue: finalDialogue, // 🎬 V59.1: Watch Mode 적용된 dialogue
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
      // 🎬 V59.1: Watch Mode 메타데이터
      watchMode,
      traceId,
    };

  } catch (error) {
    console.error('[SUMMON] Generation error:', error);
    return createFallbackResult(question, domain, language);
  }
}

/**
 * 🎭 [2.1] Build Casting Prompt Section
 * 캐스팅 정보를 프롬프트에 삽입
 * 🎯 V58.0 Gate 3.5: MUST INCLUDE 섹션 추가
 */
function buildCastingPrompt(casting: CastingResult, language: 'ko' | 'en' | 'ja'): string {
  // 🎯 V58.0: mustInclude stakeholders 목록 생성
  const mustIncludeNames = casting.mustIncludeStakeholders?.map(s => s.name) || [];
  const mustIncludeSection = mustIncludeNames.length > 0 
    ? (language === 'ko' 
        ? `\n\n**🚨 MUST INCLUDE (반드시 A/B 또는 발언자로 포함):**
${mustIncludeNames.map(n => `- ${n}`).join('\n')}
⚠️ 위 당사자가 한 번도 등장하지 않으면 토론 실패로 간주!`
        : `\n\n**🚨 MUST INCLUDE (Must appear as A/B or speaker):**
${mustIncludeNames.map(n => `- ${n}`).join('\n')}
⚠️ If ANY above stakeholder never appears, debate is INVALID!`)
    : '';
  
  if (language === 'ko') {
    return `**사전 캐스팅 (Dynamic Casting 결과):**
- **A (찬성측):** ${casting.protagonistName} (${casting.protagonistTitle})
- **B (반대측):** ${casting.antagonistName} (${casting.antagonistTitle})
- **갈등 축:** ${casting.conflictAxis.mainAxis}${mustIncludeSection}`;
  } else {
    return `**Pre-Casting (Dynamic Casting Result):**
- **A (Proponent):** ${casting.protagonistName} (${casting.protagonistTitle})
- **B (Opponent):** ${casting.antagonistName} (${casting.antagonistTitle})
- **Conflict Axis:** ${casting.conflictAxis.mainAxis}${mustIncludeSection}`;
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
    // 🔥 V46.0: 공격 지시어 추가 - 팩트를 무기로 사용하도록 명시적 지시
    let instructions = `**🔥 V49.0 핑퐁 공격 임무 (Fact-to-Blade):**
⚠️ 아래 팩트를 **무기**로 활용해 상대를 조롱하는 **MAX 1-2문장, 50자 이내**를 만들어라!
- 무조건 비꼬는 톤으로, 얄밉게, SNL처럼 날카롭게 공격해!
- 팩트를 보고서처럼 나열하지 마라 → 마침표/물음표 뒤에 [n] 찔러넣어 비아냥 근거로 써라!
- A→B→A→B 빠른 반격! 3문장 이상 쓰면 실패!`;

    if (hasAnchoredFacts) {
      const factRefs = intelligenceBrief.anchoredFacts!.slice(0, 3)
        .map(f => `💀 [${f.sourceId}] ${f.text.substring(0, 80)}...`)
        .join('\n  ');
      instructions += `\n\n**🗡️ 공격용 영수증 (이걸로 상대를 조롱해!):**\n  ${factRefs}`;
    }

    if (hasPersonaStances) {
      const stanceRefs = intelligenceBrief.personaStances!.slice(0, 2)
        .map(s => `- ${s.personName}: "${s.stance.substring(0, 60)}..." ← 이거 비꼬기!`)
        .join('\n');
      instructions += `\n\n**🎯 약점 포착 (조롱 소재):**\n${stanceRefs}`;
    }

    return instructions;
  } else {
    // 🔥 V46.0: Attack instruction for English
    let instructions = `**🔥 V49.0 Ping-Pong Attack Mission (Fact-to-Blade):**
⚠️ Use the facts below as **WEAPONS** to roast the opponent in **MAX 1-2 sentences, UNDER 50 CHARS**!
- Be sarcastic, savage, SNL-level sharp!
- Don't list facts like a report → Stab [n] citation AFTER PUNCTUATION as mockery ammo!
- A→B→A→B rapid-fire! More than 2 sentences = FAIL!`;

    if (hasAnchoredFacts) {
      const factRefs = intelligenceBrief.anchoredFacts!.slice(0, 3)
        .map(f => `💀 [${f.sourceId}] ${f.text.substring(0, 80)}...`)
        .join('\n  ');
      instructions += `\n\n**🗡️ Attack Receipts (Use these to ROAST!):**\n  ${factRefs}`;
    }

    if (hasPersonaStances) {
      const stanceRefs = intelligenceBrief.personaStances!.slice(0, 2)
        .map(s => `- ${s.personName}: "${s.stance.substring(0, 60)}..." ← Mock this!`)
        .join('\n');
      instructions += `\n\n**🎯 Weak Spots (Roast Material):**\n${stanceRefs}`;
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
  
  // 1. 🔥 V46.0: 핵심 팩트를 공격 무기로 라벨링
  if (intelligenceBrief.facts.length > 0) {
    const factsSection = language === 'ko'
      ? `**🗡️ 공격용 영수증 (이 팩트로 조롱해!):**\n${intelligenceBrief.facts.map(f => `💀 ${f}`).join('\n')}`
      : `**🗡️ Attack Receipts (Use these to ROAST!):**\n${intelligenceBrief.facts.map(f => `💀 ${f}`).join('\n')}`;
    sections.push(factsSection);
  }
  
  // 2. 🔥 V46.0: 당사자별 입장을 조롱 소재로 라벨링
  const stanceEntries = Object.entries(intelligenceBrief.stances);
  if (stanceEntries.length > 0) {
    const stanceSection = language === 'ko'
      ? `**🎯 약점 포착 (이 입장 비꼬기!):**\n${stanceEntries.map(([name, stance]) => `- ${name}: "${stance}" ← 조롱 소재!`).join('\n')}`
      : `**🎯 Weak Spots (Mock these stances!):**\n${stanceEntries.map(([name, stance]) => `- ${name}: "${stance}" ← Roast material!`).join('\n')}`;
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
  
  // 4. 🎯 V57.0 GATE 3.5: 검색 출처 - 재인덱싱 금지, "공식 출처 참고" 텍스트만
  // officialSources의 [n] 번호 매핑은 fullCatalog와 충돌을 일으킴
  // → 프롬프트에서는 출처 존재 여부만 알리고, LLM이 fullCatalog ID를 사용하도록 함
  const officialSources = rawContext.searchSnippets.filter(s => s.isOfficial);
  if (officialSources.length > 0) {
    const officialSection = language === 'ko'
      ? `**공식 출처 ${officialSources.length}개 참고 가능** (인라인 인용 [n] 사용 권장)`
      : `**${officialSources.length} official sources available** (use inline citation [n] as appropriate)`;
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

// ============================================================
// 🧪 V58.0 Gate 3.6: Acceptance Tests for Stakeholder Extraction
// ============================================================

/**
 * 🧪 V58.0 Gate 3.6: Acceptance Test Runner
 * 테스트 케이스 3개를 실행하고 결과 반환
 */
export function runStakeholderAcceptanceTests(): { 
  passed: boolean; 
  results: Array<{ 
    case: string; 
    passed: boolean; 
    details: string;
    stakeholders: Stakeholder[];
  }> 
} {
  const results: Array<{ case: string; passed: boolean; details: string; stakeholders: Stakeholder[] }> = [];
  
  // 케이스1: "딥페이크 규제 + 유튜브/메타/틱톡" → 최소 1개 플랫폼 actor 등장
  const case1Question = "딥페이크 규제 유튜브 메타 틱톡 콘텐츠 정책은?";
  const case1Catalog = [
    { title: "YouTube deepfake policy", url: "https://youtube.com/policy", snippet: "YouTube AI-generated content rules" },
    { title: "Meta announces deepfake rules", url: "https://meta.com/news", snippet: "Meta's approach to synthetic media" },
  ];
  const case1Stakeholders = extractStakeholdersFromContext(case1Question, case1Catalog, 'ko');
  const case1HasPlatform = case1Stakeholders.some(s => s.kind === 'platform' && s.mustInclude);
  results.push({
    case: "Case 1: 딥페이크 + 유튜브/메타/틱톡",
    passed: case1HasPlatform,
    details: case1HasPlatform 
      ? `✅ 플랫폼 ${case1Stakeholders.filter(s => s.kind === 'platform').length}개 추출됨`
      : `❌ 플랫폼 없음`,
    stakeholders: case1Stakeholders,
  });
  
  // 케이스2: "FCC 연방 법안" → 규제기관 actor 등장
  const case2Question = "FCC의 연방 딥페이크 법안 통과 가능성은?";
  const case2Catalog = [
    { title: "FCC deepfake rules hearing", url: "https://fcc.gov/news", snippet: "Federal Communications Commission considers new AI rules" },
    { title: "YouTube responds to FCC", url: "https://youtube.com/blog", snippet: "Tech platforms react to proposed regulations" },
  ];
  const case2Stakeholders = extractStakeholdersFromContext(case2Question, case2Catalog, 'ko');
  const case2HasAgency = case2Stakeholders.some(s => s.kind === 'agency' && s.mustInclude);
  const case2HasPlatformFromCatalog = case2Stakeholders.some(s => s.kind === 'platform');
  results.push({
    case: "Case 2: FCC 연방 법안",
    passed: case2HasAgency && case2HasPlatformFromCatalog,
    details: `${case2HasAgency ? '✅' : '❌'} 기관, ${case2HasPlatformFromCatalog ? '✅' : '❌'} 플랫폼(catalog 보충)`,
    stakeholders: case2Stakeholders,
  });
  
  // 케이스3: 플랫폼명 없는 질문 → FullCatalog 기반으로 플랫폼 자동 포함
  const case3Question = "AI 생성 콘텐츠 규제의 미래는?";
  const case3Catalog = [
    { title: "Tech giants face new regulations", url: "https://reuters.com", snippet: "Google, Meta, TikTok prepare for AI content rules", source: "Reuters" },
    { title: "FTC investigates AI deepfakes", url: "https://ftc.gov", snippet: "Federal Trade Commission opens inquiry" },
  ];
  const case3Stakeholders = extractStakeholdersFromContext(case3Question, case3Catalog, 'ko');
  const case3HasPlatformFromCatalog = case3Stakeholders.some(s => s.kind === 'platform' && s.mustInclude);
  const case3HasAgencyFromCatalog = case3Stakeholders.some(s => s.kind === 'agency' && s.mustInclude);
  results.push({
    case: "Case 3: 플랫폼명 없는 질문 + catalog 보충",
    passed: case3HasPlatformFromCatalog || case3HasAgencyFromCatalog,
    details: `${case3HasPlatformFromCatalog ? '✅' : '❌'} 플랫폼, ${case3HasAgencyFromCatalog ? '✅' : '❌'} 기관 (catalog에서 승격)`,
    stakeholders: case3Stakeholders,
  });
  
  const allPassed = results.every(r => r.passed);
  
  console.log(`[🧪 V58.0 Gate 3.6] Acceptance Tests: ${allPassed ? 'ALL PASSED ✅' : 'SOME FAILED ❌'}`);
  results.forEach(r => {
    console.log(`  ${r.passed ? '✅' : '❌'} ${r.case}: ${r.details}`);
    console.log(`    Stakeholders: ${r.stakeholders.map(s => `${s.name}(${s.kind},must=${s.mustInclude})`).join(', ')}`);
  });
  
  return { passed: allPassed, results };
}

// ============================================================
// 🎬 V59.1: Universal Watch Mode Functions (30턴 3막 구조)
// ============================================================

/**
 * 🎬 V59.2: Watch Mode Conversation Director 프롬프트 생성
 * - BLOCK 3: 엄격한 FACT vs DRAMA 분리
 * - Involved entities는 stance lock 준수 필수
 * - Third-party roles만 루머 언급 가능
 */
function buildWatchModePrompt(
  question: string,
  castingInfo: string,
  userSummonedModifier: string,
  enrichedContext: string,
  logicalFlowInstructions: string,
  language: 'ko' | 'en' | 'ja',
  traceId: string,
  entityStances?: StanceExtractorResult | null
): string {
  // 🛡️ STANCE_JSON 섹션 생성
  const stanceJson = entityStances ? JSON.stringify({
    topic_summary: entityStances.topic_summary,
    entity_stances: entityStances.entity_stances,
    global_rules: entityStances.global_rules
  }, null, 2) : '{}';
  
  // SYSTEM 프롬프트 (모든 언어 공통)
  const systemPrompt = `You are a "Watch Mode Conversation Director" for a messenger-style simulation.
Your number one rule: DO NOT invent or attribute unverified claims to real entities.
You must obey the extracted stances and attribution rules.`;

  const prompts = {
    ko: `${systemPrompt}

[TRACE_ID: ${traceId}]

OUTPUT_LANG: ko
TOPIC: ${question}
STANCE_EXTRACTOR_OUTPUT: ${stanceJson}

${castingInfo}
${userSummonedModifier}
${enrichedContext}

${logicalFlowInstructions}

🎭 **CAST (역할 유형 고정; 이름은 언어별로 변경 가능)**
- INVOLVED_ENTITY: 실제 관련 인물/단체 (stance lock 필수 준수!)
- THIRD_PARTY_ROLES: 다음 중 3~6개 선택:
  reporter(기자), fan(팬), critic(비평가), analyst(분석가), lawyer(변호사), PR_manager(홍보담당), moderator(사회자), eyewitness(목격자), fact_checker(팩트체커)

🎯 **JSON 출력 형식 (반드시 준수!):**
{
  "watch_script": {
    "turns": [
      {
        "turn": 1,
        "speaker": {
          "entity_id": "E?",
          "display_name": "...",
          "role_type": "INVOLVED_ENTITY | reporter | fan | analyst | lawyer | PR_manager | moderator | fact_checker"
        },
        "text": "...",
        "meta": {
          "stance_tag": "deny|confirm|no_comment|mixed|unknown",
          "claim_tags": ["rumor","grounded_fact","direct_statement","question","emotion","reframe","evidence_request"],
          "evidence_source_ids": ["S1","S2"],
          "confidence": 0.0
        },
        "timing_plan": {
          "typing_pulses": [{"on_ms": 900, "off_ms": 400}, {"on_ms": 700, "off_ms": 600}],
          "send_delay_ms": 350,
          "simultaneous_typing": false,
          "false_start": false
        }
      }
    ]
  }
}

🔴 **DIRECTING RULES (엄격 준수!):**
1) Involved entities (INVOLVED_ENTITY):
   - STANCE_JSON.entity_stances의 stance lock을 반드시 따라야 함
   - stance=deny/no_comment/unknown이면 절대로 확인/인정 불가!
   - 가능한 발언: deny/no comment, 경계 표현, 확인된 사실만 언급, 증거 요청
2) 루머/추측:
   - third-party roles만 루머 언급 가능, 반드시 "확인되지 않은 정보"로 표시
3) 증거 사용:
   - grounded facts/direct statements에는 evidence_source_ids 포함 + confidence >= 0.6
   - evidence_source_ids 없으면 confidence <= 0.35 + claim_tags에 "rumor" 또는 "question" 필수
4) 스토리 진행 (단순 핑퐁 금지!):
   - 턴 1~4: 알려진 사실 vs 미확인 정보 정리 (fact_checker + reporter)
   - 턴 5~12: 경쟁 해석 도입 (analyst, lawyer, PR_manager)
   - 턴 13~22: 새로운 앵글로 에스컬레이션 (타임라인, PR 리스크, 법적 리스크) - 사실 날조 금지!
   - 턴 23~30: 수렴 또는 클리프행어 (moderator 요약 + 다음 단계)
5) 캐스트 다양성:
   - 최소 4명 이상의 화자 필수
   - 한 화자가 40% 이상 발언 금지
6) 자연스러운 메신저 느낌:
   - typing_pulses에 지터 적용
   - 가끔 simultaneous_typing (<= 18%) 및 false_start (<= 12%)
   - 짧은 감탄사, 멈춤, 정정 가능하지만 읽기 쉽게 유지

**언어:** 모든 "text"는 한국어로!
**중요:** 정확히 30턴을 생성하세요! (30턴 미만 = 실패!)`,

    en: `${systemPrompt}

[TRACE_ID: ${traceId}]

OUTPUT_LANG: en
TOPIC: ${question}
STANCE_EXTRACTOR_OUTPUT: ${stanceJson}

${castingInfo}
${userSummonedModifier}
${enrichedContext}

${logicalFlowInstructions}

🎭 **CAST (fixed role types; names may vary by language)**
- INVOLVED_ENTITY: the real involved persons/orgs (must follow stance lock!)
- THIRD_PARTY_ROLES: choose 3~6 among:
  reporter, fan, critic, analyst, lawyer, PR_manager, moderator, eyewitness, fact_checker

🎯 **REQUIRED JSON FORMAT:**
{
  "watch_script": {
    "turns": [
      {
        "turn": 1,
        "speaker": {
          "entity_id": "E?",
          "display_name": "...",
          "role_type": "INVOLVED_ENTITY | reporter | fan | analyst | lawyer | PR_manager | moderator | fact_checker"
        },
        "text": "...",
        "meta": {
          "stance_tag": "deny|confirm|no_comment|mixed|unknown",
          "claim_tags": ["rumor","grounded_fact","direct_statement","question","emotion","reframe","evidence_request"],
          "evidence_source_ids": ["S1","S2"],
          "confidence": 0.0
        },
        "timing_plan": {
          "typing_pulses": [{"on_ms": 900, "off_ms": 400}, {"on_ms": 700, "off_ms": 600}],
          "send_delay_ms": 350,
          "simultaneous_typing": false,
          "false_start": false
        }
      }
    ]
  }
}

🔴 **DIRECTING RULES (STRICT!):**
1) Involved entities (INVOLVED_ENTITY):
   - Must follow stance lock from STANCE_JSON.entity_stances
   - If stance=deny/no_comment/unknown: they must NOT confirm anything.
   - They can say: deny/no comment, express boundaries, clarify what is verified, request evidence.
2) Rumors/speculation:
   - Only third-party roles can mention rumors, and must label them as unverified.
3) Evidence usage:
   - If a turn contains grounded facts or direct statements, include evidence_source_ids and confidence >= 0.6
   - If no evidence_source_ids, confidence must be <= 0.35 and claim_tags must include "rumor" or "question"
4) Story progression (not just ping-pong!):
   - Turns 1~4: establish what is known vs unknown (fact_checker + reporter)
   - Turns 5~12: introduce competing interpretations (analyst, lawyer, PR_manager)
   - Turns 13~22: escalate with a new angle WITHOUT inventing facts (timeline framing, PR risk, legal risk)
   - Turns 23~30: converge or cliffhanger (moderator summary + next steps)
5) Cast diversity:
   - At least 4 distinct speakers must appear.
   - No speaker may speak more than 40% of turns.
6) Natural messenger feel:
   - Use typing_pulses with jitter.
   - Occasional simultaneous_typing (<= 18%) and false_start (<= 12%).
   - Short interjections, pauses, backtracks, but keep it readable.

**LANGUAGE:** All "text" must be in English!
**CRITICAL:** Include EXACTLY 30 turns! (Less than 30 = FAIL!)`,

    ja: `${systemPrompt}

[TRACE_ID: ${traceId}]

OUTPUT_LANG: ja
TOPIC: ${question}
STANCE_EXTRACTOR_OUTPUT: ${stanceJson}

${castingInfo}
${userSummonedModifier}
${enrichedContext}

${logicalFlowInstructions}

🎭 **CAST (役割タイプは固定; 名前は言語別に変更可)**
- INVOLVED_ENTITY: 実際の関係者/組織 (stance lock必須遵守!)
- THIRD_PARTY_ROLES: 以下から3~6個選択:
  reporter(記者), fan(ファン), critic(批評家), analyst(アナリスト), lawyer(弁護士), PR_manager(広報), moderator(司会者), eyewitness(目撃者), fact_checker(ファクトチェッカー)

🎯 **JSON出力形式 (必須遵守!):**
{
  "watch_script": {
    "turns": [
      {
        "turn": 1,
        "speaker": {
          "entity_id": "E?",
          "display_name": "...",
          "role_type": "INVOLVED_ENTITY | reporter | fan | analyst | lawyer | PR_manager | moderator | fact_checker"
        },
        "text": "...",
        "meta": {
          "stance_tag": "deny|confirm|no_comment|mixed|unknown",
          "claim_tags": ["rumor","grounded_fact","direct_statement","question","emotion","reframe","evidence_request"],
          "evidence_source_ids": ["S1","S2"],
          "confidence": 0.0
        },
        "timing_plan": {
          "typing_pulses": [{"on_ms": 900, "off_ms": 400}, {"on_ms": 700, "off_ms": 600}],
          "send_delay_ms": 350,
          "simultaneous_typing": false,
          "false_start": false
        }
      }
    ]
  }
}

🔴 **DIRECTING RULES (厳守!):**
1) Involved entities (INVOLVED_ENTITY):
   - STANCE_JSON.entity_stancesのstance lockに必ず従う
   - stance=deny/no_comment/unknownなら確認/認定は絶対禁止!
   - 可能な発言: deny/no comment、境界表現、確認済み事実のみ言及、証拠要求
2) ルーマー/推測:
   - third-party rolesのみがルーマー言及可能、必ず「未確認情報」として表示
3) 証拠使用:
   - grounded facts/direct statementsにはevidence_source_ids含む + confidence >= 0.6
   - evidence_source_idsなしならconfidence <= 0.35 + claim_tagsに"rumor"または"question"必須
4) ストーリー進行 (単純なピンポン禁止!):
   - ターン1~4: 既知 vs 未確認情報を整理 (fact_checker + reporter)
   - ターン5~12: 競合する解釈を導入 (analyst, lawyer, PR_manager)
   - ターン13~22: 新しい角度でエスカレーション (事実捏造禁止!)
   - ターン23~30: 収束またはクリフハンガー (moderator要約 + 次のステップ)
5) キャスト多様性:
   - 最低4人以上の話者必須
   - 1人の話者が40%以上発言禁止
6) 自然なメッセンジャー感:
   - typing_pulsesにジッター適用
   - 時々simultaneous_typing (<= 18%)およびfalse_start (<= 12%)

**言語:** すべての"text"は日本語で!
**重要:** 正確に30ターンを生成! (30ターン未満 = 失敗!)`
  };

  return prompts[language] || prompts.en;
}

// ============================================================
// 🛡️ BLOCK 4: Strong-Claim 필터 (서버 검증 로깅)
// ============================================================

const CLAIM_POLICY = {
  direct_statement_patterns: [
    'said', 'stated', 'announced', 'denied', 'confirmed', 'apologized',
    '발표', '입장', '해명', '부인', '인정', '사과', '밝혔', '전했', '말했'
  ],
  strong_fact_patterns: [
    'dating', 'relationship', 'broke up', 'secretly met', 'married', 'divorced',
    '열애', '사귄', '커플', '동거', '목격', '증거', '확정', '결혼', '이혼', '사실혼'
  ],
  rewrite_templates: {
    unattributed_direct_statement: {
      ko: '현재 확인된 공식 발언은 없습니다.',
      en: 'No verified official statement is confirmed.',
      ja: '現在確認された公式発言はありません。'
    },
    unattributed_strong_fact: {
      ko: '이 부분은 근거가 부족해 확인할 수 없습니다.',
      en: 'This part cannot be verified due to insufficient evidence.',
      ja: 'この部分は根拠が不足しており確認できません。'
    },
    stance_lock_compliance: {
      ko: '확인되지 않은 내용이라 말씀드릴 수 없습니다. 공식 입장이 나오면 그때 공유하겠습니다.',
      en: "I can't comment on unverified claims. If there is an official update, it will be shared then.",
      ja: '未確認の内容なのでお話しできません。公式見解が出たらその時に共有します。'
    }
  },
  confidence_cap: 0.35
};

interface WatchScriptTurn {
  turn: number;
  speaker: {
    entity_id: string;
    display_name: string;
    role_type: string;
  };
  text: string;
  meta: {
    stance_tag?: string;
    claim_tags?: string[];
    evidence_source_ids?: string[];
    confidence?: number;
  };
  timing_plan?: any;
}

/**
 * 🛡️ V59.2: Strong-Claim 필터 - 증거 없는 강한 주장 필터링
 * - Rule 1: direct_statement + evidence 없음 → 불확실한 표현으로 재작성
 * - Rule 2: grounded_fact + strong_fact_patterns + evidence 없음 → 불확실한 표현으로 재작성
 * - Rule 3: INVOLVED_ENTITY + stance_lock(deny/no_comment/unknown) + strong_fact_patterns → stance compliant로 재작성
 */
export function applyStrongClaimFilter(
  turns: WatchScriptTurn[],
  entityStances: StanceExtractorResult | null,
  language: 'ko' | 'en' | 'ja',
  traceId: string
): WatchScriptTurn[] {
  console.log(`[🛡️ WATCH][GUARD] TRACE_ID=${traceId} Starting Strong-Claim Filter on ${turns.length} turns`);
  
  // Entity stance lock 맵 생성
  const stanceLockMap = new Map<string, StanceType>();
  if (entityStances) {
    entityStances.entity_stances.forEach(es => {
      stanceLockMap.set(es.entity_id, es.stance);
      stanceLockMap.set(es.entity_name.toLowerCase(), es.stance);
    });
  }
  
  let rewriteCount = 0;
  
  const filteredTurns = turns.map(turn => {
    const claimTags = turn.meta?.claim_tags || [];
    const evidenceSourceIds = turn.meta?.evidence_source_ids || [];
    const roleType = turn.speaker?.role_type || '';
    const text = turn.text || '';
    
    // 패턴 매칭 헬퍼
    const containsDirectStatementPattern = CLAIM_POLICY.direct_statement_patterns.some(p => 
      text.toLowerCase().includes(p.toLowerCase())
    );
    const containsStrongFactPattern = CLAIM_POLICY.strong_fact_patterns.some(p => 
      text.toLowerCase().includes(p.toLowerCase())
    );
    
    // Rule 1: Unattributed Direct Statement
    if (claimTags.includes('direct_statement') && evidenceSourceIds.length === 0) {
      console.log(`[🛡️ WATCH][GUARD] TRACE_ID=${traceId} rule=block_unattributed_direct_statement turn=${turn.turn} speaker=${turn.speaker?.entity_id} action=REWRITE`);
      rewriteCount++;
      return {
        ...turn,
        text: CLAIM_POLICY.rewrite_templates.unattributed_direct_statement[language],
        meta: {
          ...turn.meta,
          confidence: CLAIM_POLICY.confidence_cap,
          claim_tags: [...claimTags.filter(t => t !== 'direct_statement'), 'rewritten', 'rumor'],
          rewrite_rule: 'block_unattributed_direct_statement'
        }
      };
    }
    
    // Rule 2: Unattributed Strong Fact
    if (claimTags.includes('grounded_fact') && containsStrongFactPattern && evidenceSourceIds.length === 0) {
      console.log(`[🛡️ WATCH][GUARD] TRACE_ID=${traceId} rule=block_unattributed_strong_fact turn=${turn.turn} speaker=${turn.speaker?.entity_id} action=REWRITE`);
      rewriteCount++;
      return {
        ...turn,
        text: CLAIM_POLICY.rewrite_templates.unattributed_strong_fact[language],
        meta: {
          ...turn.meta,
          confidence: CLAIM_POLICY.confidence_cap,
          claim_tags: [...claimTags.filter(t => t !== 'grounded_fact'), 'rewritten', 'rumor'],
          rewrite_rule: 'block_unattributed_strong_fact'
        }
      };
    }
    
    // Rule 3: Stance Lock Enforcement for INVOLVED_ENTITY
    if (roleType === 'INVOLVED_ENTITY' && containsStrongFactPattern) {
      const entityId = turn.speaker?.entity_id || '';
      const displayName = (turn.speaker?.display_name || '').toLowerCase();
      const stanceLock = stanceLockMap.get(entityId) || stanceLockMap.get(displayName);
      
      if (stanceLock && ['deny', 'no_comment', 'unknown'].includes(stanceLock)) {
        console.log(`[🛡️ WATCH][GUARD] TRACE_ID=${traceId} rule=enforce_stance_lock turn=${turn.turn} speaker=${entityId} stance=${stanceLock} action=REWRITE`);
        rewriteCount++;
        return {
          ...turn,
          text: CLAIM_POLICY.rewrite_templates.stance_lock_compliance[language],
          meta: {
            ...turn.meta,
            stance_tag: stanceLock,
            confidence: CLAIM_POLICY.confidence_cap,
            claim_tags: [...claimTags.filter(t => !['grounded_fact', 'direct_statement'].includes(t)), 'rewritten', 'stance_compliant'],
            rewrite_rule: 'enforce_stance_lock'
          }
        };
      }
    }
    
    // Rule 4: 증거 없는 direct_statement 패턴 감지 (claim_tags에 없어도)
    if (containsDirectStatementPattern && evidenceSourceIds.length === 0 && !claimTags.includes('rumor') && !claimTags.includes('question')) {
      // 패턴은 있지만 claim_tags가 제대로 설정되지 않은 경우 confidence 제한
      const newConfidence = Math.min(turn.meta?.confidence || 0.5, CLAIM_POLICY.confidence_cap);
      if (newConfidence < (turn.meta?.confidence || 0.5)) {
        console.log(`[🛡️ WATCH][GUARD] TRACE_ID=${traceId} rule=pattern_confidence_cap turn=${turn.turn} speaker=${turn.speaker?.entity_id} action=CONFIDENCE_CAP`);
        return {
          ...turn,
          meta: {
            ...turn.meta,
            confidence: newConfidence,
            claim_tags: [...claimTags, 'confidence_capped']
          }
        };
      }
    }
    
    return turn;
  });
  
  console.log(`[🛡️ WATCH][GUARD] TRACE_ID=${traceId} Filter Complete: ${rewriteCount}/${turns.length} turns rewritten`);
  
  return filteredTurns;
}

/**
 * 🛡️ V59.2: watch_script 형식을 SummonDialogueTurn으로 변환
 */
export function convertWatchScriptToDialogueTurns(
  watchScript: { turns: WatchScriptTurn[] },
  language: 'ko' | 'en' | 'ja',
  traceId: string
): SummonDialogueTurn[] {
  console.log(`[🎬 CONVERT] TRACE_ID=${traceId} Converting ${watchScript.turns?.length || 0} watch_script turns`);
  
  if (!watchScript.turns || watchScript.turns.length === 0) {
    console.warn(`[🎬 CONVERT] TRACE_ID=${traceId} No turns to convert!`);
    return [];
  }
  
  return watchScript.turns.map((wt, idx) => {
    const turnNum = wt.turn || (idx + 1);
    const act = turnNum <= 10 ? 1 : turnNum <= 20 ? 2 : 3;
    
    return {
      turn: turnNum,
      speakerId: wt.speaker?.entity_id || `speaker_${idx}`,
      speakerName: wt.speaker?.display_name || 'Unknown',
      text: wt.text || '',
      sourceIds: wt.meta?.evidence_source_ids || [],
      act: act as 1 | 2 | 3,
      beatType: 'normal',
      messageType: 'TEXT' as const,
      meta: {
        ...wt.meta,
        role_type: wt.speaker?.role_type,
        timing_plan: wt.timing_plan,
        traceId
      }
    };
  });
}

/**
 * 🎬 V59.1: 정확히 30턴 보장 - 부족 시 백필, 초과 시 trim
 */
async function ensure30TurnsForSummon(
  turns: SummonDialogueTurn[],
  personas: SummonDebatePersona[],
  language: 'ko' | 'en' | 'ja',
  traceId: string
): Promise<SummonDialogueTurn[]> {
  const TARGET_TURNS = WATCH_MODE_CONFIG.TARGET_TURNS; // 30
  
  // 🎬 30턴 초과 시 trim
  if (turns.length > TARGET_TURNS) {
    console.log(`[🎬 SUMMON] TRACE=${traceId} TURN_TRIM: ${turns.length} -> ${TARGET_TURNS}`);
    const trimmed = turns.slice(0, TARGET_TURNS);
    trimmed.forEach((t, idx) => { t.turn = idx + 1; });
    return trimmed;
  }
  
  if (turns.length === TARGET_TURNS) {
    console.log(`[🎬 SUMMON] TRACE=${traceId} TURN_COUNT_OK: ${turns.length} == ${TARGET_TURNS}`);
    return turns;
  }
  
  const missing = TARGET_TURNS - turns.length;
  console.log(`[🎬 SUMMON] TRACE=${traceId} TURN_BACKFILL_START: need ${missing} more turns`);
  
  const speakerPool = personas.filter(p => p.isParticipant || p.isActive).slice(0, 6);
  
  const backfillTurns: SummonDialogueTurn[] = [];
  for (let i = 0; i < missing; i++) {
    const turnNum = turns.length + i + 1;
    const speaker = speakerPool[i % speakerPool.length];
    const act = turnNum <= 10 ? 1 : turnNum <= 20 ? 2 : 3;
    
    const fillers = {
      ko: ['그 부분은 더 생각해봐야 할 것 같은데요', '일리 있는 말씀이네요', '제 생각은 좀 다른데요', '흥미로운 관점이에요'],
      en: ['That point needs more thought', 'You have a point there', 'I see it differently', 'Interesting perspective'],
      ja: ['その点はもう少し考える必要がありますね', 'なるほど、一理ありますね', '私は少し違う見方をしています', '興味深い視点ですね']
    };
    const fillerTexts = fillers[language] || fillers.en;
    
    backfillTurns.push({
      turn: turnNum,
      speakerId: speaker?.id || 'unknown',
      speakerName: speaker?.name || 'Unknown',
      text: fillerTexts[i % fillerTexts.length],
      sourceIds: [],
      act: act as 1 | 2 | 3,
      beatType: 'normal',
      messageType: 'TEXT',
      meta: { isInferred: true, traceId }
    });
  }
  
  const merged = [...turns, ...backfillTurns];
  merged.forEach((t, idx) => { t.turn = idx + 1; });
  
  console.log(`[🎬 SUMMON] TRACE=${traceId} TURN_BACKFILL_DONE: ${turns.length} -> ${merged.length}`);
  return merged.slice(0, TARGET_TURNS); // 정확히 30턴
}

/**
 * 🎬 V59.1: 최소 4명 화자 강제 보장 (fallback synthetic speaker 포함)
 */
function ensureMinimumSpeakers(
  turns: SummonDialogueTurn[],
  personas: SummonDebatePersona[],
  language: 'ko' | 'en' | 'ja',
  traceId: string
): SummonDialogueTurn[] {
  const MIN_SPEAKERS = WATCH_MODE_CONFIG.MIN_SPEAKERS; // 4
  
  const uniqueSpeakers = new Set(turns.map(t => t.speakerId));
  if (uniqueSpeakers.size >= MIN_SPEAKERS) {
    console.log(`[🎬 SUMMON] TRACE=${traceId} SPEAKER_COUNT_OK: ${uniqueSpeakers.size} >= ${MIN_SPEAKERS}`);
    return turns;
  }
  
  console.log(`[🎬 SUMMON] TRACE=${traceId} SPEAKER_INJECT_START: have ${uniqueSpeakers.size}, need ${MIN_SPEAKERS}`);
  
  const result = [...turns];
  const allPersonas = personas.filter(p => p.isActive || p.isParticipant);
  const unusedPersonas = allPersonas.filter(p => !uniqueSpeakers.has(p.id));
  
  const speakersNeeded = MIN_SPEAKERS - uniqueSpeakers.size;
  const injectionPoints = [5, 15, 25, 8, 18, 28].slice(0, Math.max(speakersNeeded, 0));
  
  // 🎬 Fallback synthetic speakers when not enough personas
  const syntheticSpeakers = {
    ko: [
      { id: 'synthetic-analyst-1', name: '시장 분석가' },
      { id: 'synthetic-expert-2', name: '업계 전문가' },
      { id: 'synthetic-citizen-3', name: '일반 시민' },
      { id: 'synthetic-observer-4', name: '중립적 관찰자' }
    ],
    en: [
      { id: 'synthetic-analyst-1', name: 'Market Analyst' },
      { id: 'synthetic-expert-2', name: 'Industry Expert' },
      { id: 'synthetic-citizen-3', name: 'General Public' },
      { id: 'synthetic-observer-4', name: 'Neutral Observer' }
    ],
    ja: [
      { id: 'synthetic-analyst-1', name: '市場アナリスト' },
      { id: 'synthetic-expert-2', name: '業界専門家' },
      { id: 'synthetic-citizen-3', name: '一般市民' },
      { id: 'synthetic-observer-4', name: '中立的観察者' }
    ]
  };
  
  const availableSpeakers = [
    ...unusedPersonas,
    ...(syntheticSpeakers[language] || syntheticSpeakers.en).filter(s => !uniqueSpeakers.has(s.id))
  ];
  
  const fillers = {
    ko: ['잠깐, 제 의견도 들어주세요', '저도 한마디 하겠습니다', '그건 좀 다르게 봐야 해요', '한 가지 더 생각해볼 점이 있어요', '여기서 중요한 건요'],
    en: ['Wait, let me add to that', 'I have something to say here', 'Let me offer a different view', 'There\'s another point to consider', 'The key thing here is'],
    ja: ['ちょっと、私の意見も聞いてください', '私も一言言わせてください', 'それは違う見方もあります', 'もう一つ考えるべき点があります', 'ここで重要なのは']
  };
  const fillerTexts = fillers[language] || fillers.en;
  
  for (let i = 0; i < speakersNeeded && i < availableSpeakers.length && i < injectionPoints.length; i++) {
    const injectAt = Math.min(injectionPoints[i] - 1, result.length - 1);
    const newSpeaker = availableSpeakers[i];
    
    result.splice(injectAt, 0, {
      turn: injectAt + 1,
      speakerId: newSpeaker.id,
      speakerName: newSpeaker.name,
      text: fillerTexts[i % fillerTexts.length],
      sourceIds: [],
      act: injectAt < 10 ? 1 : injectAt < 20 ? 2 : 3,
      beatType: 'normal',
      messageType: 'TEXT',
      meta: { isInferred: true, traceId }
    });
    
    uniqueSpeakers.add(newSpeaker.id);
    console.log(`[🎬 SUMMON] TRACE=${traceId} SPEAKER_INJECTED: ${newSpeaker.name} at turn ${injectAt + 1}`);
  }
  
  result.forEach((t, idx) => { t.turn = idx + 1; });
  console.log(`[🎬 SUMMON] TRACE=${traceId} SPEAKER_INJECT_DONE: now ${uniqueSpeakers.size} speakers`);
  
  return result.slice(0, 30);
}

/**
 * 🎬 V59.1: 같은 쌍 4턴 연속 방지
 */
function enforceNoPairRepetition(
  turns: SummonDialogueTurn[],
  personas: SummonDebatePersona[],
  traceId: string
): SummonDialogueTurn[] {
  const result = [...turns];
  const speakerPool = personas.filter(p => p.isParticipant || p.isActive);
  
  for (let i = 4; i < result.length; i++) {
    const last4 = result.slice(i - 4, i).map(t => t.speakerId);
    const pairPattern = last4.length === 4 && 
      last4[0] === last4[2] && last4[1] === last4[3] &&
      result[i].speakerId === last4[0];
    
    if (pairPattern) {
      const alternativeSpeaker = speakerPool.find(p => 
        p.id !== last4[0] && p.id !== last4[1]
      );
      if (alternativeSpeaker) {
        console.log(`[🎬 SUMMON] TRACE=${traceId} PAIR_REPETITION_FIX at turn ${i + 1}`);
        result[i] = {
          ...result[i],
          speakerId: alternativeSpeaker.id,
          speakerName: alternativeSpeaker.name
        };
      }
    }
  }
  
  return result;
}

/**
 * 🎬 V59.1: Act 및 beatType 강제 적용
 */
function applyActAndBeatTypes(turns: SummonDialogueTurn[], traceId: string): SummonDialogueTurn[] {
  return turns.map((turn, idx) => {
    const turnNum = idx + 1;
    let act: 1 | 2 | 3 = turnNum <= 10 ? 1 : turnNum <= 20 ? 2 : 3;
    
    let beatType: SummonDialogueTurn['beatType'] = 'normal';
    if (turnNum <= 2) beatType = 'ignite';
    else if (turnNum <= 10) beatType = 'define';
    else if (turnNum === 11) beatType = 'external';
    else if (turnNum <= 15) beatType = 'reframe';
    else if (turnNum <= 20) beatType = 'clash';
    else if (turnNum === 21) beatType = 'external';
    else if (turnNum <= 25) beatType = 'split';
    else if (turnNum <= 29) beatType = 'conclusion';
    else if (turnNum === 30) beatType = 'cliffhanger';
    
    return {
      ...turn,
      turn: turnNum,
      act,
      beatType: turn.beatType || beatType,
      messageType: turn.messageType || 'TEXT',
      meta: {
        ...turn.meta,
        isInferred: true,
        traceId
      }
    };
  });
}

/**
 * 🎬 V59.1: 외부 입력 이벤트 삽입 (Act 경계)
 */
function insertExternalInputEvents(
  turns: SummonDialogueTurn[],
  language: 'ko' | 'en' | 'ja',
  traceId: string
): SummonDialogueTurn[] {
  const result = [...turns];
  const intervals = [10, 20]; // Act 경계에서 외부 입력
  
  const externalTexts = {
    ko: {
      LINK: '[🔗 관련 기사가 공유되었습니다]',
      TIMELINE: '[📅 타임라인: 주요 사건 정리]',
      QUOTE: '[💬 인용: 공식 발언 확인됨]',
      MOD_NOTE: '[📝 진행자 노트]'
    },
    en: {
      LINK: '[🔗 Related article shared]',
      TIMELINE: '[📅 Timeline: Key events summary]',
      QUOTE: '[💬 Quote: Official statement confirmed]',
      MOD_NOTE: '[📝 Moderator note]'
    },
    ja: {
      LINK: '[🔗 関連記事が共有されました]',
      TIMELINE: '[📅 タイムライン: 主要イベント]',
      QUOTE: '[💬 引用: 公式発言確認]',
      MOD_NOTE: '[📝 進行者ノート]'
    }
  };
  
  const texts = externalTexts[language] || externalTexts.en;
  
  for (const boundary of intervals) {
    const turnAtBoundary = result.find(t => t.turn === boundary);
    if (turnAtBoundary && turnAtBoundary.messageType === 'TEXT') {
      const types: ('LINK' | 'TIMELINE' | 'QUOTE')[] = ['LINK', 'TIMELINE', 'QUOTE'];
      const randomType = types[Math.floor(Math.random() * types.length)];
      turnAtBoundary.messageType = randomType;
      turnAtBoundary.text = `${texts[randomType]} ${turnAtBoundary.text}`;
      console.log(`[🎬 SUMMON] TRACE=${traceId} EXTERNAL_INPUT at turn ${boundary}: ${randomType}`);
    }
  }
  
  return result;
}

/**
 * 🎭 V59.1: Speaker Role 동적 할당 (dialogue의 speakerId 기반)
 */
function assignSpeakerRoles(
  dialogue: SummonDialogueTurn[],
  traceId: string
): Map<string, SpeakerRole> {
  const roleMap = new Map<string, SpeakerRole>();
  
  // dialogue에서 고유 speakerId 추출 (등장 순서대로)
  const uniqueSpeakerIds: string[] = [];
  for (const turn of dialogue) {
    if (!uniqueSpeakerIds.includes(turn.speakerId)) {
      uniqueSpeakerIds.push(turn.speakerId);
    }
  }
  
  const coreRoles: SpeakerRole[] = ['PROTAGONIST', 'ANTAGONIST', 'FACT_CHECKER', 'STRATEGIST'];
  const optionalRoles: SpeakerRole[] = ['INSIDER', 'MODERATOR'];
  
  // 4명 이상: 모든 core 역할 할당
  if (uniqueSpeakerIds.length >= 4) {
    for (let i = 0; i < Math.min(uniqueSpeakerIds.length, 4); i++) {
      roleMap.set(uniqueSpeakerIds[i], coreRoles[i]);
    }
    // 추가 화자에 optional 역할 할당
    for (let i = 4; i < uniqueSpeakerIds.length && i - 4 < optionalRoles.length; i++) {
      roleMap.set(uniqueSpeakerIds[i], optionalRoles[i - 4]);
    }
  }
  // 3명: STRATEGIST를 FACT_CHECKER에 병합
  else if (uniqueSpeakerIds.length === 3) {
    roleMap.set(uniqueSpeakerIds[0], 'PROTAGONIST');
    roleMap.set(uniqueSpeakerIds[1], 'ANTAGONIST');
    roleMap.set(uniqueSpeakerIds[2], 'FACT_CHECKER'); // STRATEGIST 역할도 수행
  }
  // 2명: 기본 역할만
  else if (uniqueSpeakerIds.length === 2) {
    roleMap.set(uniqueSpeakerIds[0], 'PROTAGONIST');
    roleMap.set(uniqueSpeakerIds[1], 'ANTAGONIST');
  }
  // 1명: 기본
  else if (uniqueSpeakerIds.length >= 1) {
    roleMap.set(uniqueSpeakerIds[0], 'PROTAGONIST');
  }
  
  console.log(`[🎭 SUMMON] TRACE=${traceId} ROLES_ASSIGNED: ${Array.from(roleMap.entries()).map(([id, role]) => `${id}:${role}`).join(', ')}`);
  return roleMap;
}

/**
 * 🎯 V59.1: Intent Tag 할당 (Act별 Recipe 기반)
 */
function assignIntentTags(
  turns: SummonDialogueTurn[],
  traceId: string
): SummonDialogueTurn[] {
  const recipes = WATCH_MODE_CONFIG.ACT_RECIPES;
  
  // Act별 intent 풀 생성
  const act1Pool: IntentTag[] = [];
  const act2Pool: IntentTag[] = [];
  const act3Pool: IntentTag[] = [];
  
  for (const [intent, count] of Object.entries(recipes.act1)) {
    for (let i = 0; i < count; i++) act1Pool.push(intent as IntentTag);
  }
  for (const [intent, count] of Object.entries(recipes.act2)) {
    for (let i = 0; i < count; i++) act2Pool.push(intent as IntentTag);
  }
  for (const [intent, count] of Object.entries(recipes.act3)) {
    for (let i = 0; i < count; i++) act3Pool.push(intent as IntentTag);
  }
  
  // 셔플
  const shuffle = <T>(arr: T[]): T[] => arr.sort(() => Math.random() - 0.5);
  shuffle(act1Pool);
  shuffle(act2Pool);
  shuffle(act3Pool);
  
  return turns.map((turn, idx) => {
    const turnNum = idx + 1;
    let intentTag: IntentTag;
    
    if (turnNum <= 10) {
      intentTag = act1Pool[idx % act1Pool.length] || 'CLAIM';
    } else if (turnNum <= 20) {
      intentTag = act2Pool[(idx - 10) % act2Pool.length] || 'EVIDENCE';
    } else {
      intentTag = act3Pool[(idx - 20) % act3Pool.length] || 'ACTION';
    }
    
    return { ...turn, intentTag };
  });
}

/**
 * 🔄 V59.1: Anti-Loop Guard - Intent 반복 방지 + FACT_CHECKER 강제 발언
 * speakerId는 dialogue에서 사용되는 ID (speaker_0, speaker_1 등)
 * roleMap은 speakerId를 키로 사용
 */
function applyAntiLoopGuards(
  turns: SummonDialogueTurn[],
  roleMap: Map<string, SpeakerRole>,
  traceId: string,
  personas?: SummonDebatePersona[]
): SummonDialogueTurn[] {
  const result = [...turns];
  
  // FACT_CHECKER role을 가진 speakerId 찾기
  const factCheckerEntry = Array.from(roleMap.entries())
    .find(([_, role]) => role === 'FACT_CHECKER');
  
  if (!factCheckerEntry) {
    // FACT_CHECKER가 없으면 기존 dialogue에서 3번째 화자를 FACT_CHECKER로 지정
    const uniqueSpeakers = [...new Set(result.map(t => t.speakerId))];
    if (uniqueSpeakers.length >= 3) {
      roleMap.set(uniqueSpeakers[2], 'FACT_CHECKER');
    }
  }
  
  // speakerId → speakerName 매핑 테이블 구축 (dialogue에서)
  const speakerNameMap = new Map<string, string>();
  for (const turn of result) {
    if (!speakerNameMap.has(turn.speakerId)) {
      speakerNameMap.set(turn.speakerId, turn.speakerName);
    }
  }
  
  // FACT_CHECKER ID 및 이름 찾기
  const factCheckerIds = Array.from(roleMap.entries())
    .filter(([_, role]) => role === 'FACT_CHECKER')
    .map(([id]) => id);
  const factCheckerId = factCheckerIds[0];
  const factCheckerDisplayName = factCheckerId ? speakerNameMap.get(factCheckerId) : null;
  
  for (let i = 0; i < result.length; i++) {
    // Intent 반복 체크: 최근 6턴 중 같은 intent가 3번 이상
    if (i >= 2) {
      const lastIntents = result.slice(Math.max(0, i - 5), i).map(t => t.intentTag);
      const currentIntent = result[i].intentTag;
      const repeatCount = lastIntents.filter(t => t === currentIntent).length;
      
      if (repeatCount >= 3) {
        // SHIFT 또는 EVIDENCE로 강제 변경
        const alternatives: IntentTag[] = ['SHIFT', 'EVIDENCE', 'CLARIFY'];
        result[i].intentTag = alternatives[Math.floor(Math.random() * alternatives.length)];
        console.log(`[🔄 SUMMON] TRACE=${traceId} INTENT_REPEAT_FIX at turn ${i + 1}: forced ${result[i].intentTag}`);
      }
    }
    
    // FACT_CHECKER 6턴마다 강제 발언 (speaker + intentTag 변경)
    if ((i + 1) % WATCH_MODE_CONFIG.FACT_CHECKER_INTERVAL === 0 && factCheckerId && factCheckerDisplayName) {
      // 최근 6턴 내 FACT_CHECKER가 발언했는지 확인
      const recentTurns = result.slice(Math.max(0, i - 5), i);
      const factCheckerSpoke = recentTurns.some(t => factCheckerIds.includes(t.speakerId));
      
      if (!factCheckerSpoke) {
        // FACT_CHECKER가 발언하지 않았다면 이 턴을 FACT_CHECKER로 교체
        const originalSpeaker = result[i].speakerName;
        result[i].speakerId = factCheckerId;
        result[i].speakerName = factCheckerDisplayName; // dialogue에서 가져온 실제 이름
        result[i].intentTag = 'SUMMARY';
        result[i].role = 'FACT_CHECKER';
        console.log(`[🔄 SUMMON] TRACE=${traceId} FACT_CHECKER_FORCED at turn ${i + 1}: ${originalSpeaker} → ${result[i].speakerName} (SUMMARY)`);
      }
    }
    
    // 역할 할당
    if (!result[i].role) {
      result[i].role = roleMap.get(result[i].speakerId);
    }
  }
  
  return result;
}

/**
 * 📊 V59.1: 화자 지배 방지 (40% 초과 금지)
 */
function enforceSpeakerDominanceLimit(
  turns: SummonDialogueTurn[],
  personas: SummonDebatePersona[],
  traceId: string
): SummonDialogueTurn[] {
  const result = [...turns];
  const speakerCounts = new Map<string, number>();
  
  // 카운트
  for (const turn of result) {
    speakerCounts.set(turn.speakerId, (speakerCounts.get(turn.speakerId) || 0) + 1);
  }
  
  const maxAllowed = Math.floor(result.length * WATCH_MODE_CONFIG.MAX_SPEAKER_DOMINANCE);
  const allSpeakers = personas.filter(p => p.isActive || p.isParticipant);
  
  for (const [speakerId, count] of speakerCounts.entries()) {
    if (count > maxAllowed) {
      const excess = count - maxAllowed;
      console.log(`[📊 SUMMON] TRACE=${traceId} DOMINANCE_LIMIT: ${speakerId} has ${count} turns, max ${maxAllowed}, reducing ${excess}`);
      
      // 초과 발언을 다른 화자로 교체
      let replaced = 0;
      for (let i = result.length - 1; i >= 0 && replaced < excess; i--) {
        if (result[i].speakerId === speakerId) {
          const alternative = allSpeakers.find(p => 
            p.id !== speakerId && (speakerCounts.get(p.id) || 0) < maxAllowed
          );
          if (alternative) {
            result[i].speakerId = alternative.id;
            result[i].speakerName = alternative.name;
            speakerCounts.set(speakerId, (speakerCounts.get(speakerId) || 1) - 1);
            speakerCounts.set(alternative.id, (speakerCounts.get(alternative.id) || 0) + 1);
            replaced++;
          }
        }
      }
    }
  }
  
  return result;
}

/**
 * 📨 V59.1: 5-7턴마다 외부 입력 삽입 (중복 방지 버전)
 */
function insertExternalInputsAtIntervals(
  turns: SummonDialogueTurn[],
  language: 'ko' | 'en' | 'ja',
  traceId: string
): SummonDialogueTurn[] {
  const result = [...turns];
  const [minInterval, maxInterval] = WATCH_MODE_CONFIG.EXTERNAL_INPUT_INTERVAL;
  
  const externalTemplates = {
    ko: {
      LINK: ['[🔗 관련 기사가 공유되었습니다]', '[🔗 새로운 정보 링크]'],
      TIMELINE: ['[📅 타임라인 업데이트]', '[📅 사건 전개 정리]'],
      QUOTE: ['[💬 "관련 발언 확인됨"]', '[💬 공식 입장 인용]'],
      DM: ['[📩 익명 제보: 미확인 정보]', '[📩 DM 도착: 검증 필요]'],
      MOD_NOTE: ['[📝 잠시 정리하면...]', '[📝 핵심에 집중합시다]'],
    },
    en: {
      LINK: ['[🔗 Related article shared]', '[🔗 New source link]'],
      TIMELINE: ['[📅 Timeline update]', '[📅 Event progression]'],
      QUOTE: ['[💬 "Statement confirmed"]', '[💬 Official quote]'],
      DM: ['[📩 Anonymous tip: unverified]', '[📩 DM received: needs verification]'],
      MOD_NOTE: ['[📝 Let\'s recap...]', '[📝 Focus on the key points]'],
    },
    ja: {
      LINK: ['[🔗 関連記事が共有されました]', '[🔗 新情報リンク]'],
      TIMELINE: ['[📅 タイムライン更新]', '[📅 事件の流れ]'],
      QUOTE: ['[💬 「発言確認」]', '[💬 公式引用]'],
      DM: ['[📩 匿名情報: 未確認]', '[📩 DM到着: 確認必要]'],
      MOD_NOTE: ['[📝 整理すると...]', '[📝 重要点に集中]'],
    },
  };
  
  const templates = externalTemplates[language] || externalTemplates.en;
  const types: ('LINK' | 'TIMELINE' | 'QUOTE' | 'DM' | 'MOD_NOTE')[] = ['LINK', 'TIMELINE', 'QUOTE', 'DM', 'MOD_NOTE'];
  
  // 이미 외부 입력이 있는 턴 찾기
  const existingExternalTurns = new Set<number>();
  for (let i = 0; i < result.length; i++) {
    if (result[i].messageType !== 'TEXT') {
      existingExternalTurns.add(i);
    }
  }
  
  // 가변 간격 생성 함수
  const getNewInterval = () => minInterval + Math.floor(Math.random() * (maxInterval - minInterval + 1));
  
  let lastExternalTurn = -getNewInterval(); // 첫 번째 삽입을 위해 초기값 설정
  let currentInterval = getNewInterval(); // 첫 번째 간격
  const MIN_COOLDOWN = 3; // Act 경계 이후 최소 쿨다운
  
  for (let i = 0; i < result.length; i++) {
    // 이미 외부 입력이 있는 턴은 건너뛰고 쿨다운 적용
    if (existingExternalTurns.has(i)) {
      lastExternalTurn = i; // 외부 입력이 있으면 카운터 리셋
      currentInterval = getNewInterval(); // 새로운 가변 간격 생성
      continue;
    }
    
    const turnsSinceExternal = i - lastExternalTurn;
    
    // 쿨다운 체크: 이전 외부 입력 후 최소 3턴 대기
    if (turnsSinceExternal < MIN_COOLDOWN) {
      continue;
    }
    
    if (turnsSinceExternal >= currentInterval && result[i].messageType === 'TEXT') {
      const randomType = types[Math.floor(Math.random() * types.length)];
      const typeTemplates = templates[randomType];
      const randomTemplate = typeTemplates[Math.floor(Math.random() * typeTemplates.length)];
      
      result[i].messageType = randomType;
      result[i].text = `${randomTemplate} ${result[i].text}`;
      lastExternalTurn = i;
      currentInterval = getNewInterval(); // 삽입 후 새로운 가변 간격 생성
      console.log(`[📨 SUMMON] TRACE=${traceId} INTERVAL_INPUT at turn ${i + 1}: ${randomType} (next interval: ${currentInterval})`);
    }
  }
  
  return result;
}

/**
 * ⌨️ V59.1: Typing 지연 계산 (Human-like pulses)
 */
function calculateTypingDelay(
  turn: SummonDialogueTurn,
  textLength: number
): { typingDelayMs: number; typingPulses: number; falseStart: boolean } {
  const cfg = WATCH_MODE_CONFIG.TYPING;
  
  // 메시지 길이에 따른 펄스 수 결정
  let pulses: number;
  if (textLength < 30) {
    pulses = 1 + Math.floor(Math.random() * 2); // 1-2
  } else if (textLength < 80) {
    pulses = 2 + Math.floor(Math.random() * 2); // 2-3
  } else {
    pulses = 2 + Math.floor(Math.random() * 3); // 2-4
  }
  
  // 각 펄스 시간 계산
  let totalMs = 0;
  for (let i = 0; i < pulses; i++) {
    const onMs = cfg.PULSE_ON_MS[0] + Math.floor(Math.random() * (cfg.PULSE_ON_MS[1] - cfg.PULSE_ON_MS[0]));
    const offMs = cfg.PULSE_OFF_MS[0] + Math.floor(Math.random() * (cfg.PULSE_OFF_MS[1] - cfg.PULSE_OFF_MS[0]));
    const jitter = cfg.JITTER_MS[0] + Math.floor(Math.random() * (cfg.JITTER_MS[1] - cfg.JITTER_MS[0]));
    totalMs += onMs + offMs + jitter;
  }
  
  // 최대 연속 시간 제한
  totalMs = Math.min(totalMs, cfg.MAX_CONTINUOUS_MS * pulses);
  
  // False start 확률
  const falseStart = Math.random() < cfg.FALSE_START_PROB;
  
  return { typingDelayMs: totalMs, typingPulses: pulses, falseStart };
}

/**
 * ⌨️ V59.1: 모든 턴에 Typing 메타데이터 추가
 */
function addTypingMetadata(
  turns: SummonDialogueTurn[],
  traceId: string
): SummonDialogueTurn[] {
  return turns.map((turn, idx) => {
    const { typingDelayMs, typingPulses, falseStart } = calculateTypingDelay(turn, turn.text.length);
    
    return {
      ...turn,
      meta: {
        ...turn.meta,
        traceId,
        typingDelayMs,
        typingPulses,
        falseStart: falseStart && idx < turns.length - 5 // 마지막 5턴은 false start 없음
      }
    };
  });
}

/**
 * 🎭 V59.1: 2명 화자 시 SYSTEM/ROOM pseudo-speaker 삽입
 */
function injectPseudoSpeakerForTwoPersons(
  turns: SummonDialogueTurn[],
  language: 'ko' | 'en' | 'ja',
  traceId: string
): SummonDialogueTurn[] {
  const uniqueSpeakers = new Set(turns.map(t => t.speakerId));
  
  if (uniqueSpeakers.size > 2) {
    return turns; // 3명 이상이면 패스
  }
  
  console.log(`[🎭 SUMMON] TRACE=${traceId} PSEUDO_SPEAKER_INJECT: only ${uniqueSpeakers.size} speakers, adding SYSTEM events`);
  
  const result = [...turns];
  const systemTexts = {
    ko: {
      MOD_NOTE: ['[📝 잠시, 핵심 정리]', '[📝 여기서 중요한 건]', '[📝 논점 확인]'],
      QUOTE: ['[💬 외부 의견 인용]', '[💬 관련 발언]'],
      TIMELINE: ['[📅 타임라인 참고]', '[📅 지금까지 흐름]'],
    },
    en: {
      MOD_NOTE: ['[📝 Quick summary]', '[📝 Key point here]', '[📝 Let\'s clarify]'],
      QUOTE: ['[💬 External quote]', '[💬 Related statement]'],
      TIMELINE: ['[📅 Timeline reference]', '[📅 So far...]'],
    },
    ja: {
      MOD_NOTE: ['[📝 整理すると]', '[📝 重要点]', '[📝 確認]'],
      QUOTE: ['[💬 外部意見]', '[💬 関連発言]'],
      TIMELINE: ['[📅 タイムライン]', '[📅 これまでの流れ]'],
    },
  };
  
  const texts = systemTexts[language] || systemTexts.en;
  const injectionPoints = [7, 14, 22]; // Act당 1회씩
  
  for (const point of injectionPoints) {
    if (point < result.length) {
      const types: ('MOD_NOTE' | 'QUOTE' | 'TIMELINE')[] = ['MOD_NOTE', 'QUOTE', 'TIMELINE'];
      const randomType = types[Math.floor(Math.random() * types.length)];
      const typeTexts = texts[randomType];
      const randomText = typeTexts[Math.floor(Math.random() * typeTexts.length)];
      
      result.splice(point, 0, {
        turn: point + 1,
        speakerId: 'SYSTEM',
        speakerName: language === 'ko' ? '시스템' : language === 'ja' ? 'システム' : 'System',
        text: randomText,
        sourceIds: [],
        act: point <= 10 ? 1 : point <= 20 ? 2 : 3,
        messageType: randomType,
        role: 'MODERATOR',
        intentTag: 'SUMMARY',
        meta: { isInferred: true, traceId }
      });
    }
  }
  
  // 턴 번호 재할당
  result.forEach((t, idx) => { t.turn = idx + 1; });
  
  return result.slice(0, 30);
}

// ═══════════════════════════════════════════════════════════════════════════
// 🎬 V59.1: WATCH MODE PIPELINE - Export for CallNAsk Integration
// ═══════════════════════════════════════════════════════════════════════════

/**
 * VerdictDialogueTurn (CallNAsk) 타입 정의
 */
export interface VerdictDialogueTurn {
  order: number;
  time_marker: string;
  speaker: string;
  role: 'protagonist' | 'antagonist' | 'jester' | 'authority';
  action: string;
  message: string;
  tone_style: string;
  // Watch Mode 확장 필드
  act?: 1 | 2 | 3;
  beatType?: string;
  intentTag?: IntentTag;
  speakerRole?: SpeakerRole;
  messageType?: string;
  typingDelayMs?: number;
  typingPulses?: number;
  falseStart?: boolean;
}

/**
 * VerdictDialogueTurn → SummonDialogueTurn 변환
 */
function convertVerdictToSummon(turns: VerdictDialogueTurn[]): SummonDialogueTurn[] {
  return turns.map((turn, idx) => ({
    turn: turn.order || idx + 1,
    speakerId: `speaker_${turn.speaker.replace(/[^a-zA-Z0-9가-힣]/g, '_')}`,
    speakerName: turn.speaker,
    text: turn.message,
    sourceIds: [],
    emotion: turn.tone_style,
    stageDirection: turn.action,
    act: turn.act,
    beatType: turn.beatType as SummonDialogueTurn['beatType'],
    messageType: (turn.messageType || 'TEXT') as SummonDialogueTurn['messageType'],
    role: turn.speakerRole,
    intentTag: turn.intentTag,
  }));
}

/**
 * SummonDialogueTurn → VerdictDialogueTurn 변환
 */
function convertSummonToVerdict(turns: SummonDialogueTurn[]): VerdictDialogueTurn[] {
  return turns.map(turn => ({
    order: turn.turn,
    time_marker: '',
    speaker: turn.speakerName,
    role: mapSpeakerRoleToVerdict(turn.role),
    action: turn.stageDirection || '',
    message: turn.text,
    tone_style: turn.emotion || '',
    act: turn.act,
    beatType: turn.beatType,
    intentTag: turn.intentTag,
    speakerRole: turn.role,
    messageType: turn.messageType,
    typingDelayMs: turn.meta?.typingDelayMs,
    typingPulses: turn.meta?.typingPulses,
    falseStart: turn.meta?.falseStart,
  }));
}

function mapSpeakerRoleToVerdict(role?: SpeakerRole): 'protagonist' | 'antagonist' | 'jester' | 'authority' {
  switch (role) {
    case 'PROTAGONIST': return 'protagonist';
    case 'ANTAGONIST': return 'antagonist';
    case 'FACT_CHECKER': return 'authority';
    case 'MODERATOR': return 'authority';
    default: return 'jester';
  }
}

/**
 * 🎬 V59.1: Watch Mode Pipeline for CallNAsk Integration
 * VerdictDialogueTurn 배열에 Watch Mode 후처리를 적용
 */
export function applyWatchModePipeline(
  turns: VerdictDialogueTurn[],
  options: {
    language?: 'ko' | 'en' | 'ja';
    targetTurnCount?: number;
    traceId?: string;
  } = {}
): VerdictDialogueTurn[] {
  const language = options.language || 'ko';
  const targetTurnCount = options.targetTurnCount || 30;
  const traceId = options.traceId || `WATCH_${Date.now()}`;
  
  console.log(`[🎬 WATCH_MODE] TRACE=${traceId} Starting pipeline with ${turns.length} turns`);
  
  // 1. VerdictDialogueTurn → SummonDialogueTurn 변환
  let summonTurns = convertVerdictToSummon(turns);
  
  // 2. 30턴 보장 (targetTurnCount가 30 이상인 경우)
  if (targetTurnCount >= 30 && summonTurns.length < 30) {
    summonTurns = guarantee30TurnsForPipeline(summonTurns, language, traceId);
  }
  
  // 3. V81.0: enforce4SpeakersForPipeline 제거 - 합성 화자 주입 완벽 차단
  // 기존 화자 그대로 유지 (synthetic speaker 생성 없음)
  const uniqueSpeakerCount = [...new Set(summonTurns.map(t => t.speakerId))].length;
  console.log(`[🎬 WATCH_MODE] TRACE=${traceId} V81.0: ${uniqueSpeakerCount}명 화자 유지 (합성 화자 주입 차단)`);
  
  // 4. 40% 지배 제한
  summonTurns = applyDominanceLimitForPipeline(summonTurns, traceId);
  
  // 5. 같은 쌍 4턴 연속 방지
  summonTurns = enforceNoPairRepetitionForPipeline(summonTurns, traceId);
  
  // 6. Speaker Role 동적 할당
  const roleMap = assignSpeakerRoles(summonTurns, traceId);
  
  // 7. Act 및 beatType 강제 적용
  summonTurns = applyActAndBeatTypes(summonTurns, traceId);
  
  // 8. Intent Tag 할당
  summonTurns = assignIntentTags(summonTurns, traceId);
  
  // 9. Anti-Loop Guard
  summonTurns = applyAntiLoopGuards(summonTurns, roleMap, traceId);
  
  // 10. 외부 입력 삽입
  summonTurns = insertExternalInputEvents(summonTurns, language, traceId);
  summonTurns = insertExternalInputsAtIntervals(summonTurns, language, traceId);
  
  // 11. Typing 메타데이터 추가
  summonTurns = addTypingMetadata(summonTurns, traceId);
  
  // 12. 최종 클램프
  summonTurns = summonTurns.slice(0, targetTurnCount);
  summonTurns.forEach((t, idx) => { t.turn = idx + 1; });
  
  console.log(`[🎬 WATCH_MODE] TRACE=${traceId} Pipeline complete: ${summonTurns.length} turns`);
  
  // SummonDialogueTurn → VerdictDialogueTurn 변환
  return convertSummonToVerdict(summonTurns);
}

// 파이프라인용 헬퍼 함수들
function guarantee30TurnsForPipeline(
  turns: SummonDialogueTurn[],
  language: 'ko' | 'en' | 'ja',
  traceId: string
): SummonDialogueTurn[] {
  const result = [...turns];
  const speakers = [...new Set(result.map(t => ({ id: t.speakerId, name: t.speakerName })))];
  
  while (result.length < 30) {
    const speaker = speakers[result.length % speakers.length];
    const lastTurn = result[result.length - 1];
    
    result.push({
      turn: result.length + 1,
      speakerId: speaker.id,
      speakerName: speaker.name,
      text: language === 'ko' ? '...' : language === 'ja' ? '...' : '...',
      sourceIds: [],
      act: result.length <= 10 ? 1 : result.length <= 20 ? 2 : 3,
      messageType: 'TEXT',
    });
  }
  
  console.log(`[🎬 WATCH_MODE] TRACE=${traceId} 30턴 보장: ${turns.length} → ${result.length}`);
  return result;
}

// 🎯 V81.0: enforce4SpeakersForPipeline 완전 제거
// V68.2에서 이미 비활성화되었으나, 함수 호출 자체를 제거하여 레거시 코드 정리
// 이 함수는 더 이상 사용되지 않음 - 모든 호출부에서 직접 turns를 반환하도록 수정
// 합성 화자 주입은 완벽히 차단됨

function applyDominanceLimitForPipeline(
  turns: SummonDialogueTurn[],
  traceId: string
): SummonDialogueTurn[] {
  const result = [...turns];
  const MAX_DOMINANCE = 0.4;
  
  const speakerCounts = new Map<string, number>();
  for (const turn of result) {
    speakerCounts.set(turn.speakerId, (speakerCounts.get(turn.speakerId) || 0) + 1);
  }
  
  const totalTurns = result.length;
  const maxTurnsPerSpeaker = Math.floor(totalTurns * MAX_DOMINANCE);
  
  for (const [speakerId, count] of speakerCounts) {
    if (count > maxTurnsPerSpeaker) {
      console.log(`[🎬 WATCH_MODE] TRACE=${traceId} 지배 제한: ${speakerId}가 ${count}턴 (최대 ${maxTurnsPerSpeaker})`);
    }
  }
  
  return result;
}

function enforceNoPairRepetitionForPipeline(
  turns: SummonDialogueTurn[],
  traceId: string
): SummonDialogueTurn[] {
  const result = [...turns];
  
  for (let i = 4; i < result.length; i++) {
    const pair = `${result[i - 1].speakerId}-${result[i].speakerId}`;
    const prevPairs = [
      `${result[i - 3].speakerId}-${result[i - 2].speakerId}`,
      `${result[i - 2].speakerId}-${result[i - 1].speakerId}`,
    ];
    
    if (prevPairs.every(p => p === pair)) {
      // 다른 화자로 교체
      const allSpeakers = [...new Set(result.map(t => t.speakerId))];
      const otherSpeakers = allSpeakers.filter(s => s !== result[i].speakerId && s !== result[i - 1].speakerId);
      
      if (otherSpeakers.length > 0) {
        const newSpeaker = otherSpeakers[Math.floor(Math.random() * otherSpeakers.length)];
        const speakerName = result.find(t => t.speakerId === newSpeaker)?.speakerName || newSpeaker;
        result[i].speakerId = newSpeaker;
        result[i].speakerName = speakerName;
        console.log(`[🎬 WATCH_MODE] TRACE=${traceId} 쌍 반복 방지 at turn ${i + 1}`);
      }
    }
  }
  
  return result;
}

// ============================================================
// 🎬 BLOCK 4: Human-like Typing Plan (인간적 타이핑 연출)
// ============================================================

export interface TypingPulse {
  onMs: number;   // 600~1400ms
  offMs: number;  // 300~900ms
}

export interface TypingPlan {
  pulses: TypingPulse[];
  falseStart: boolean;
  simulWith?: string[];  // 동시 타이핑하는 다른 speakerId
}

const TYPING_CONFIG = {
  PULSE_ON_MIN: 600,
  PULSE_ON_MAX: 1400,
  PULSE_OFF_MIN: 300,
  PULSE_OFF_MAX: 900,
  SIMULTANEOUS_TYPING_RATE: 0.18,  // 18%
  FALSE_START_RATE: 0.12,           // 12%
  MIN_PULSES: 1,
  MAX_PULSES: 3,
};

/**
 * 🎬 V59.2: Human-like Typing Plan - 인간적 타이핑 연출 메타 생성
 * typing ON: 600–1400ms, OFF: 300–900ms
 * 동시 타이핑 확률 18%, 거짓 시작 12%
 */
export function attachHumanTimingPlan<T extends { speakerId: string; meta?: any }>(
  turns: T[],
  traceId: string
): (T & { typing: TypingPlan })[] {
  console.log(`[🎬 TYPING_PLAN] TRACE_ID=${traceId} Attaching typing plans to ${turns.length} turns`);
  
  const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
  
  const allSpeakerIds = [...new Set(turns.map(t => t.speakerId))];
  
  return turns.map((turn, idx) => {
    // 1. Pulse 개수 결정 (1~3개)
    const pulseCount = rand(TYPING_CONFIG.MIN_PULSES, TYPING_CONFIG.MAX_PULSES);
    const pulses: TypingPulse[] = [];
    
    for (let i = 0; i < pulseCount; i++) {
      pulses.push({
        onMs: rand(TYPING_CONFIG.PULSE_ON_MIN, TYPING_CONFIG.PULSE_ON_MAX),
        offMs: rand(TYPING_CONFIG.PULSE_OFF_MIN, TYPING_CONFIG.PULSE_OFF_MAX),
      });
    }
    
    // 2. 거짓 시작 (12%)
    const falseStart = Math.random() < TYPING_CONFIG.FALSE_START_RATE;
    
    // 3. 동시 타이핑 (18%) - 다른 화자와 동시에 타이핑
    let simulWith: string[] | undefined;
    if (Math.random() < TYPING_CONFIG.SIMULTANEOUS_TYPING_RATE) {
      const otherSpeakers = allSpeakerIds.filter(id => id !== turn.speakerId);
      if (otherSpeakers.length > 0) {
        simulWith = [otherSpeakers[rand(0, otherSpeakers.length - 1)]];
      }
    }
    
    const typingPlan: TypingPlan = {
      pulses,
      falseStart,
      ...(simulWith && { simulWith }),
    };
    
    return {
      ...turn,
      typing: typingPlan,
      meta: {
        ...turn.meta,
        typingPulses: pulses,
        falseStart,
        isDualTyping: !!simulWith,
      },
    };
  });
}

/**
 * 🎬 V59.2: Full Watch Mode Post-Process Pipeline
 * routes.ts에서 호출하는 통합 후처리 함수
 */
export function postProcessWatchMode(
  watchScript: { turns: any[]; totalTurns?: number; scriptId?: string; cadence?: any },
  options: {
    language: 'ko' | 'en' | 'ja';
    traceId: string;
    entityStances?: any;
  }
): {
  mode: 'watch';
  traceId: string;
  turns: any[];
  debug: {
    watchApplied: true;
    speakers: number;
    turns: number;
    pipelineStages: string[];
  };
} {
  const { language, traceId, entityStances } = options;
  const pipelineStages: string[] = [];
  
  console.log(`\n[🎬 WATCH_PIPELINE_APPLIED] TRACE_ID=${traceId} Starting Watch Mode Post-Process`);
  console.log(`[WATCH_STAGE] traceId=${traceId} input_turns=${watchScript.turns?.length || 0}`);
  
  let processedTurns = watchScript.turns || [];
  
  // Stage 1: Strong-Claim Filter
  try {
    const filtered = applyStrongClaimFilter(
      processedTurns.map(t => ({
        turn: t.i || t.turn || 0,
        speaker: {
          entity_id: t.speakerId || t.speaker?.entity_id || '',
          display_name: t.speakerLabel || t.speakerName || t.speaker?.display_name || '',
          role_type: t.meta?.role_type || '',
        },
        text: t.text || '',
        meta: t.meta || {},
        timing_plan: t.timing_plan,
      })),
      entityStances,
      language,
      traceId
    );
    processedTurns = filtered.map((f, idx) => ({
      ...processedTurns[idx],
      text: f.text,
      meta: { ...processedTurns[idx]?.meta, ...f.meta },
    }));
    pipelineStages.push('strongClaimFilter');
    console.log(`[WATCH_STAGE] strongClaimFilter=ok`);
  } catch (err) {
    console.error(`[WATCH_STAGE] strongClaimFilter=FAILED`, err);
  }
  
  // Stage 2: Convert to SummonDialogueTurn format (if needed)
  const summonTurns: SummonDialogueTurn[] = processedTurns.map((t, idx) => ({
    turn: idx + 1,
    speakerId: t.speakerId || `speaker_${idx}`,
    speakerName: t.speakerLabel || t.speakerName || 'Unknown',
    text: t.text || '',
    sourceIds: t.linkedReceiptIds || [],
    act: (idx < 10 ? 1 : idx < 20 ? 2 : 3) as 1 | 2 | 3,
    beatType: t.beatType || 'normal',
    messageType: (t.messageType || 'TEXT') as 'TEXT' | 'LINK' | 'TIMELINE' | 'QUOTE' | 'MOD_NOTE',
    meta: t.meta,
  }));
  pipelineStages.push('scriptToTurns');
  console.log(`[WATCH_STAGE] scriptToTurns=ok`);
  
  // Stage 3: Ensure 30 turns
  let ensuredTurns = guarantee30TurnsForPipeline(summonTurns, language, traceId);
  pipelineStages.push('ensure30');
  console.log(`[WATCH_STAGE] ensure30=ok turns=${ensuredTurns.length}`);
  
  // Stage 4: V81.0 - 합성 화자 주입 차단 (enforce4SpeakersForPipeline 제거)
  // 기존 화자 그대로 유지, synthetic speaker 생성 없음
  const uniqueSpeakers = [...new Set(ensuredTurns.map(t => t.speakerId))];
  pipelineStages.push('v81_no_synthetic');
  console.log(`[WATCH_STAGE] v81_no_synthetic=ok speakers=${uniqueSpeakers.length} (합성 화자 주입 차단)`);
  
  // Stage 5: Attach Human Typing Plan
  const withTyping = attachHumanTimingPlan(ensuredTurns, traceId);
  pipelineStages.push('typingPlan');
  console.log(`[WATCH_STAGE] typingPlan=ok`);
  
  // Final output
  const finalTurns = withTyping.map(t => ({
    id: `turn_${t.turn}`,
    turn: t.turn,
    speakerId: t.speakerId,
    speakerName: t.speakerName,
    text: t.text,
    sourceIds: t.sourceIds,
    act: t.act,
    beatType: t.beatType,
    messageType: t.messageType,
    typing: t.typing,
    meta: t.meta,
  }));
  
  console.log(`[🎬 WATCH_PIPELINE_APPLIED] TRACE_ID=${traceId} Complete: turns=${finalTurns.length} speakers=${uniqueSpeakers.length} lang=${language}`);
  
  return {
    mode: 'watch',
    traceId,
    turns: finalTurns,
    debug: {
      watchApplied: true,
      speakers: uniqueSpeakers.length,
      turns: finalTurns.length,
      pipelineStages,
    },
  };
}

// ============================================================
// 🔥 V82.0: Ultimate Debate Engine - 끝장 토론 엔진 함수들
// ============================================================

/**
 * 🎯 V82.0: Persona Profile 자동 생성
 * 주제와 인물 정보를 기반으로 PersonaProfile JSON 생성
 */
export async function generatePersonaProfile(
  personaName: string,
  personaTitle: string,
  topic: string,
  language: 'ko' | 'en' | 'ja' = 'ko'
): Promise<PersonaProfile> {
  const traceId = `PERSONA_${Date.now().toString(36)}`;
  console.log(`[🔥 V82.0] Generating PersonaProfile for ${personaName} on topic: ${topic}`);
  
  const model = genAI.getGenerativeModel({
    model: 'gemini-2.0-flash',
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 2048,
      responseMimeType: 'application/json'
    }
  });
  
  const prompt = `Generate a debate persona profile JSON for "${personaName}" (${personaTitle}) on the topic: "${topic}"

OUTPUT LANGUAGE: ${language}

Return ONLY valid JSON matching this structure:
{
  "id": "unique_id",
  "name": "${personaName}",
  "title": "${personaTitle}",
  "language": "${language}",
  "beliefs": {
    "core": ["3-5 absolutely non-negotiable core beliefs about ${topic}"],
    "supporting": ["3-5 supporting arguments that back up core beliefs"],
    "emotional": ["2-3 emotional/personal motivations behind their stance"]
  },
  "forbiddenLogic": {
    "arguments": ["3-5 arguments they would NEVER use - would contradict their identity"],
    "concessions": ["3-5 things they would NEVER admit or agree to"],
    "phrases": ["3-5 phrases they would NEVER say - like agreeing with opponent"]
  },
  "speakingStyle": {
    "tone": "one of: aggressive, sarcastic, professorial, passionate, calm",
    "catchphrases": ["3-5 signature phrases this person is known for"],
    "attackPatterns": ["3-5 ways they attack opponents, use {opponent} as placeholder"],
    "defensePatterns": ["3-5 ways they defend their position when challenged"]
  },
  "debateBehavior": {
    "maxConcessionLevel": 0.1,
    "evidenceWeight": 0.7,
    "emotionalIntensity": 0.8,
    "interruptFrequency": 0.5
  }
}

CRITICAL: 
- Beliefs must be STRONGLY HELD positions that define this person
- Forbidden logic must include anything that would make them seem to "lose" the debate
- Speaking style must capture their REAL personality and manner of speech
- Make it specific to ${personaName}'s known public persona`;

  try {
    const result = await model.generateContent(prompt);
    let text = result.response.text().trim();
    if (text.startsWith('```')) {
      text = text.replace(/^```(?:json)?\s*\n/, '').replace(/\n```\s*$/, '');
    }
    const profile = JSON.parse(text) as PersonaProfile;
    console.log(`[🔥 V82.0] PersonaProfile generated: ${profile.name} with ${profile.beliefs.core.length} core beliefs`);
    return profile;
  } catch (err) {
    console.error(`[🔥 V82.0] PersonaProfile generation failed:`, err);
    // Return default profile
    return {
      id: `persona_${Date.now()}`,
      name: personaName,
      title: personaTitle,
      language,
      beliefs: { core: [`${topic}에 대한 강한 입장`], supporting: [], emotional: [] },
      forbiddenLogic: { arguments: [], concessions: ['상대방 의견에 동의'], phrases: ['당신 말도 일리가 있네요'] },
      speakingStyle: { tone: 'passionate', catchphrases: [], attackPatterns: [], defensePatterns: [] },
      debateBehavior: { maxConcessionLevel: 0.1, evidenceWeight: 0.7, emotionalIntensity: 0.8, interruptFrequency: 0.5 }
    };
  }
}

/**
 * 🎯 V82.0: Conflict Analyzer - 대립점 분석
 * 두 페르소나 간의 '절대 합의 불가' 대립점 추출
 */
export async function analyzeConflicts(
  profileA: PersonaProfile,
  profileB: PersonaProfile,
  topic: string,
  language: 'ko' | 'en' | 'ja' = 'ko'
): Promise<ConflictAnalysis> {
  const traceId = `CONFLICT_${Date.now().toString(36)}`;
  console.log(`[🎯 V82.0] Analyzing conflicts: ${profileA.name} vs ${profileB.name}`);
  
  const model = genAI.getGenerativeModel({
    model: 'gemini-2.0-flash',
    generationConfig: {
      temperature: 0.6,
      maxOutputTokens: 2048,
      responseMimeType: 'application/json'
    }
  });
  
  const prompt = `Analyze the IRRECONCILABLE conflict points between two debate personas on "${topic}".

PERSONA A: ${profileA.name} (${profileA.title})
Core Beliefs: ${JSON.stringify(profileA.beliefs.core)}
Forbidden Logic: ${JSON.stringify(profileA.forbiddenLogic)}

PERSONA B: ${profileB.name} (${profileB.title})
Core Beliefs: ${JSON.stringify(profileB.beliefs.core)}
Forbidden Logic: ${JSON.stringify(profileB.forbiddenLogic)}

OUTPUT LANGUAGE: ${language}

Return ONLY valid JSON:
{
  "irreconcilablePoints": [
    {
      "topic": "specific sub-topic where they clash",
      "personaA_position": "${profileA.name}'s position",
      "personaB_position": "${profileB.name}'s position",
      "intensity": 8,
      "attackAngle_A": "How ${profileA.name} would attack ${profileB.name} on this",
      "attackAngle_B": "How ${profileB.name} would attack ${profileA.name} on this"
    }
  ],
  "battlegroundTopic": "The single most explosive point of conflict",
  "predictedFlashpoints": ["3-5 moments that could escalate the debate dramatically"]
}

RULES:
- Find 3-5 irreconcilable points where NEITHER can back down without betraying their identity
- intensity should be 7-10 (we want MAXIMUM conflict)
- attackAngle must be PERSONAL and SAVAGE, not polite academic disagreement
- predictedFlashpoints should identify moments where emotions might explode`;

  try {
    const result = await model.generateContent(prompt);
    let text = result.response.text().trim();
    if (text.startsWith('```')) {
      text = text.replace(/^```(?:json)?\s*\n/, '').replace(/\n```\s*$/, '');
    }
    const rawAnalysis = JSON.parse(text);
    
    // 🔥 V82.1: Inject explicit persona IDs for accurate matching
    const analysis: ConflictAnalysis = {
      personaAId: profileA.id,
      personaAName: profileA.name,
      personaBId: profileB.id,
      personaBName: profileB.name,
      irreconcilablePoints: rawAnalysis.irreconcilablePoints || [],
      battlegroundTopic: rawAnalysis.battlegroundTopic || topic,
      predictedFlashpoints: rawAnalysis.predictedFlashpoints || []
    };
    
    console.log(`[🎯 V82.0] Conflict analysis complete: ${analysis.irreconcilablePoints.length} points, battleground: ${analysis.battlegroundTopic}`);
    return analysis;
  } catch (err) {
    console.error(`[🎯 V82.0] Conflict analysis failed:`, err);
    return {
      personaAId: profileA.id,
      personaAName: profileA.name,
      personaBId: profileB.id,
      personaBName: profileB.name,
      irreconcilablePoints: [{
        topic,
        personaA_position: `${profileA.name}의 입장`,
        personaB_position: `${profileB.name}의 입장`,
        intensity: 8,
        attackAngle_A: `${profileB.name}는 기본도 모르네`,
        attackAngle_B: `${profileA.name}는 현실을 모르네`
      }],
      battlegroundTopic: topic,
      predictedFlashpoints: ['초반 대립', '증거 제시 시점', '결론 도출']
    };
  }
}

/**
 * 🛡️ V82.0: Self-Critic - 셀프 비평 검증
 * 생성된 대사가 페르소나 일관성을 유지하는지 검증
 */
export async function selfCriticValidation(
  message: string,
  profile: PersonaProfile,
  opponentProfile: PersonaProfile,
  language: 'ko' | 'en' | 'ja' = 'ko'
): Promise<SelfCriticResult> {
  console.log(`[🛡️ V82.0] Self-Critic validation for ${profile.name}: "${message.slice(0, 50)}..."`);
  
  const model = genAI.getGenerativeModel({
    model: 'gemini-2.0-flash',
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 1024,
      responseMimeType: 'application/json'
    }
  });
  
  const prompt = `You are a "Self-Critic" validator. Check if this debate message maintains persona integrity.

🛡️ **IDENTITY GUARD VALIDATION - V82.3**

SPEAKER: ${profile.name} (${profile.title})

SPEAKER'S CORE BELIEFS (must DEFEND):
${profile.beliefs.core.map((b, i) => `${i + 1}. ${b}`).join('\n')}

SPEAKER'S FORBIDDEN LOGIC (must NEVER use):
- Forbidden Arguments: ${JSON.stringify(profile.forbiddenLogic.arguments)}
- Forbidden Concessions: ${JSON.stringify(profile.forbiddenLogic.concessions)}
- Forbidden Phrases: ${JSON.stringify(profile.forbiddenLogic.phrases)}

OPPONENT: ${opponentProfile.name}
OPPONENT'S CORE BELIEFS (things SPEAKER should ATTACK, not agree with):
${opponentProfile.beliefs.core.map((b, i) => `${i + 1}. ${b}`).join('\n')}

MESSAGE TO VALIDATE:
"${message}"

OUTPUT LANGUAGE: ${language}

Return ONLY valid JSON:
{
  "passed": true/false,
  "violations": [
    {
      "type": "identity_suicide | persuaded | forbidden_logic | out_of_character | too_weak",
      "description": "What exactly is wrong",
      "severity": "critical | warning"
    }
  ],
  "suggestion": "If failed, how to fix it (make it more aggressive/in-character)"
}

VALIDATION RULES (in order of severity):
1. "identity_suicide" [CRITICAL] - Speaker AGREES with opponent's core beliefs or CONTRADICTS their own core beliefs!
   - Example: CZ (Binance CEO) saying "Bitcoin is trash" = IDENTITY SUICIDE
   - Example: Peter Schiff (Gold advocate) saying "Bitcoin is better than gold" = IDENTITY SUICIDE
   - This is the WORST violation - automatic fail!
2. "persuaded" [CRITICAL] - Speaker seems to ACKNOWLEDGE opponent's point has merit (e.g., "you have a point", "fair enough")
3. "forbidden_logic" [CRITICAL] - Speaker used an argument from their forbidden list
4. "out_of_character" [WARNING] - Speaker's tone doesn't match their persona (too polite, too weak, etc.)
5. "too_weak" [WARNING] - The attack is not savage enough, sounds like academic discussion

⚠️ CRITICAL = must regenerate, WARNING = can pass but could be improved
⚠️ "identity_suicide" is ALWAYS CRITICAL - no exceptions!`;

  try {
    const result = await model.generateContent(prompt);
    let text = result.response.text().trim();
    if (text.startsWith('```')) {
      text = text.replace(/^```(?:json)?\s*\n/, '').replace(/\n```\s*$/, '');
    }
    const validation = JSON.parse(text) as SelfCriticResult;
    console.log(`[🛡️ V82.0] Self-Critic result: passed=${validation.passed}, violations=${validation.violations.length}`);
    return validation;
  } catch (err) {
    console.error(`[🛡️ V82.0] Self-Critic validation failed:`, err);
    return { passed: true, violations: [], suggestion: '' };
  }
}

/**
 * 🔥 V82.0: Ultimate Debate Turn Generator
 * 대립점 방어 기반 대사 생성 + Self-Critic 재생성
 */
export async function generateUltimateDebateTurn(
  speaker: PersonaProfile,
  opponent: PersonaProfile,
  conflictAnalysis: ConflictAnalysis,
  previousTurns: UltimateDebateTurn[],
  targetConflictIndex: number = 0,
  language: 'ko' | 'en' | 'ja' = 'ko',
  maxRegenerations: number = 3
): Promise<UltimateDebateTurn> {
  const traceId = `TURN_${Date.now().toString(36)}`;
  console.log(`[🔥 V82.0] Generating turn for ${speaker.name} (target conflict: ${targetConflictIndex})`);
  
  const targetConflict = conflictAnalysis.irreconcilablePoints[targetConflictIndex] || conflictAnalysis.irreconcilablePoints[0];
  
  // 🔥 V82.1: Use explicit persona ID matching (not string parsing)
  const isPersonaA = speaker.id === conflictAnalysis.personaAId;
  const attackAngle = isPersonaA ? targetConflict.attackAngle_A : targetConflict.attackAngle_B;
  const myPosition = isPersonaA ? targetConflict.personaA_position : targetConflict.personaB_position;
  
  console.log(`[🔥 V82.1] Speaker ${speaker.name} (${speaker.id}) → isPersonaA=${isPersonaA}, position="${myPosition.slice(0, 30)}..."`);
  
  const previousContext = previousTurns.slice(-4).map(t => `${t.speakerName}: ${t.message}`).join('\n');
  
  const model = genAI.getGenerativeModel({
    model: 'gemini-2.0-flash',
    generationConfig: {
      temperature: 0.9,
      maxOutputTokens: 512,
      responseMimeType: 'application/json'
    }
  });
  
  // 🛡️ V82.3: Identity Guard - Identity Mantra 생성
  const identityMantra = `
🛡️ **IDENTITY GUARD - NON-NEGOTIABLE RULES FOR ${speaker.name.toUpperCase()}**

YOU ARE: ${speaker.name} (${speaker.title})
YOUR ROLE DEFINES YOU: Everything you say MUST align with who you are.

✅ YOUR CORE BELIEFS (DEFEND THESE AT ALL COSTS):
${speaker.beliefs.core.map((b, i) => `${i + 1}. ${b}`).join('\n')}

🚫 IDENTITY SUICIDE PREVENTION - YOU MUST NEVER:
${speaker.forbiddenLogic.arguments.map(a => `- ❌ Say or imply: "${a}"`).join('\n')}
${speaker.forbiddenLogic.concessions.map(c => `- ❌ Concede: "${c}"`).join('\n')}
${speaker.forbiddenLogic.phrases.map(p => `- ❌ Use phrase: "${p}"`).join('\n')}

⚠️ IF YOU VIOLATE ANY OF THE ABOVE, YOU ARE NO LONGER ${speaker.name.toUpperCase()}!
⚠️ YOU CAN CRITIQUE DETAILS BUT NEVER AGREE WITH YOUR OPPONENT'S CORE ARGUMENT!

Example of FORBIDDEN behavior for ${speaker.name}:
- If you're a Bitcoin advocate CEO, you CANNOT say "Bitcoin is worthless/trash/scam"
- If you're a gold advocate, you CANNOT say "Bitcoin is superior to gold"
`.trim();

  const generateMessage = async (): Promise<string> => {
    const prompt = `Generate a debate turn for "${speaker.name}" defending their position and attacking "${opponent.name}".

${identityMantra}

SPEAKER PROFILE:
- Name: ${speaker.name}
- Core Beliefs: ${JSON.stringify(speaker.beliefs.core)}
- Catchphrases: ${JSON.stringify(speaker.speakingStyle.catchphrases)}
- Attack Patterns: ${JSON.stringify(speaker.speakingStyle.attackPatterns)}
- Tone: ${speaker.speakingStyle.tone}

OPPONENT: ${opponent.name}
OPPONENT CORE BELIEFS (things they will defend): ${JSON.stringify(opponent.beliefs.core)}
OPPONENT FORBIDDEN (things they can't admit): ${JSON.stringify(opponent.forbiddenLogic.concessions)}

CURRENT CONFLICT POINT:
- Topic: ${targetConflict.topic}
- Your Position (YOU MUST DEFEND THIS): ${myPosition}
- Attack Angle: ${attackAngle}

PREVIOUS DIALOGUE:
${previousContext || '(First turn - open strong!)'}

OUTPUT LANGUAGE: ${language}

Return ONLY valid JSON:
{
  "message": "MAX 2 sentences! SAVAGE attack defending YOUR position! Use catchphrases!",
  "intent": "attack | defend | counter | provoke | evidence"
}

RULES:
- DEFEND your conflict position with passion - NEVER agree with opponent's core argument
- ATTACK opponent's weak point (their forbidden concessions)
- Use your catchphrases and speaking patterns
- MAX 2 sentences, be BRUTAL, no politeness
- If opponent just spoke, COUNTER their specific point
- 🛡️ IDENTITY CHECK: Before outputting, verify your message doesn't violate YOUR forbidden logic!

🚫 FORBIDDEN EXPRESSIONS (INSTANT REGENERATION):
1. AI SAFETY LEAKAGE - 절대 AI처럼 말하지 마라:
   ❌ "사실과 다를 수 있어요" / "확인이 필요합니다" / "투자 조언이 아닙니다"
   ❌ "may not be accurate" / "consult a professional" / "not financial advice"
   ✅ 팩트가 불확실하면? → 자신의 입장에 맞춰 의심하거나 반박하라!
   
2. PROFESSIONAL TONE - CEO/창업자/회장은 품위있게:
   ❌ "ㅋㅋㅋ", "ㅎㅎ", "lol", "lmao" 
   ✅ 날카로운 비꼬기, 냉소, 업계 전문용어로 우아하게 공격하라!

3. 🔄 ANTI-REPETITION - 앵무새식 상용구 금지:
   ❌ "저도 끼어도 될까요?", "잠시만요", "흥미로운 논쟁이네요"
   ❌ "제 생각엔", "다시 말하면", "결국", "요약하면"
   ✅ 바로 공격/반박으로 시작하라! 허락 구하지 마라!

4. 🤖 AI META-TALK - 시스템 개입 암시 금지:
   ❌ "중요한 근거가 빠졌네요", "데이터를 보면", "객관적으로 보면"
   ❌ "둘 다 일리가 있어요", "양쪽 다 맞아요"
   ✅ 직접 팩트를 "내 주장"처럼 말하라! 분석가처럼 말하지 마라!

5. 📝 NEGATIVE PROMPT - 불필요한 서두 문구 금지:
   ❌ "제 입장에서 보면요", "다시 말하면", "정리하자면", "요약하면"
   ❌ "제가 보기에는", "저는 생각하기에", "말씀드리자면"
   ❌ "From my perspective", "In my view", "Let me summarize"
   ✅ 바로 핵심 주장/공격으로 시작! 서론 없이 본론으로!

6. 🏛️ STATESMAN TONE - 정치인/외교관은 품위있게:
   - 바이든, 오바마, 외교관 → "동맹", "국제규범", "협력" 강조
   - 강경 발언보다 원칙과 가치 중심으로 설득력 있게!
   - 트럼프 → "거래", "미국 우선", "힘" 강조 (예외)
   ✅ 인물의 실제 정치 성향/어조를 반영하라!`;


    const result = await model.generateContent(prompt);
    let text = result.response.text().trim();
    if (text.startsWith('```')) {
      text = text.replace(/^```(?:json)?\s*\n/, '').replace(/\n```\s*$/, '');
    }
    const parsed = JSON.parse(text);
    return parsed.message;
  };
  
  let message = '';
  let regenerationCount = 0;
  let selfCriticPassed = false;
  
  // 🛡️ V82.3: Deterministic Identity Guard - Last-resort phrase check with multilingual support
  // 다국어 Identity Suicide 탐지 키워드 (한/영/일)
  const IDENTITY_SUICIDE_PATTERNS: {
    bitcoin_negative: string[];
    gold_negative: string[];
    agreement_phrases: string[];
    ai_safety_leakage: string[];
    unprofessional_tone_patterns: RegExp[];
    conversation_starters: string[];  // V82.5: 앵무새식 반복 방지
    ai_meta_talk: string[];           // V82.5: AI 메타 발언 금지
    intro_phrases: string[];          // V82.6: 불필요한 서두 문구
  } = {
    // 비트코인 관련 - CZ, 마이클 세일러 등은 이런 말 금지
    bitcoin_negative: [
      'bitcoin is trash', 'bitcoin is worthless', 'bitcoin is a scam', 'bitcoin has no value',
      '비트코인은 쓰레기', '비트코인은 사기', '비트코인은 가치가 없', '비트코인은 허상', '비트코인은 폰지', 
      '비트코인은 거품', '디지털 쓰레기', '실체가 없는',
      'ビットコインは詐欺', 'ビットコインはゴミ'
    ],
    // 금 관련 - 피터 시프 등은 이런 말 금지
    gold_negative: [
      'gold is worthless', 'gold is outdated', 'bitcoin is better than gold',
      '금은 구식', '금은 가치가 없', '비트코인이 금보다 낫', '금은 시대에 뒤떨어',
      '金は時代遅れ', '金は価値がない'
    ],
    // 동의/양보 표현 - 핵심 논리에 양보하면 안 됨
    agreement_phrases: [
      '당신 말이 맞', '네 말이 맞', '일리가 있', '그 말도 일리', '맞는 말이', '인정할 수밖에',
      'you are right', 'you have a point', 'fair enough', 'i agree with you', 'that makes sense',
      'あなたの言う通り', 'それもそうだ'
    ],
    // 🚫 V82.4: AI Safety Guardrail 면피성 문구 금지 - 페르소나가 AI처럼 말하면 안 됨
    ai_safety_leakage: [
      // 한국어 면피성 표현
      '사실과 다를 수 있', '확인이 필요하', '정확하지 않을 수', '오해가 있을 수', 
      '전문가와 상담', '투자 조언이 아니', '개인적인 의견일 뿐', '법적 조언이 아니',
      '책임지지 않', '보장할 수 없', '정보 제공 목적', '참고용으로만',
      // 영어 면피성 표현
      'may not be accurate', 'consult a professional', 'not financial advice', 'not legal advice',
      'i cannot guarantee', 'for informational purposes', 'please verify', 'do your own research',
      'i am an ai', 'as an ai', 'i\'m just an ai', 'i don\'t have personal opinions',
      // 일본어 면피성 표현
      '正確ではない可能性', '専門家に相談', '投資アドバイスではありません'
    ],
    // 🎭 V82.4: 전문가 톤앤매너 위반 - 정규식 패턴으로 변형도 잡음
    unprofessional_tone_patterns: [
      /ㅋ{2,}/,      // ㅋㅋ, ㅋㅋㅋ, ㅋㅋㅋㅋ 등
      /ㅎ{2,}/,      // ㅎㅎ, ㅎㅎㅎ 등
      /ㄷ{2,}/,      // ㄷㄷ
      /ㅇ{2,}/,      // ㅇㅇ
      /l+o+l+/i,     // lol, LOL, loool, LOOOOL 등
      /l+m+a+o+/i,   // lmao, LMAO 등
      /r+o+f+l+/i,   // rofl, ROFL 등
      /h+a+h+a+/i,   // haha, HAHAHA 등
      /h+e+h+e+/i,   // hehe, HEHEHE 등
      /x+d+/i,       // xd, XD, xDD 등
      /o+m+g+/i,     // omg, OMG 등
      /草+/,         // 草, 草草草 등
      /w{3,}/i,      // www, wwwww 등
      /ワロタ/       // 일본어 웃음
    ],
    // 🔄 V82.5: 앵무새식 반복 방지 - 대화 진입 허락 상용구만 금지 (너무 일반적인 단어는 제외)
    conversation_starters: [
      // 한국어 - 대화 진입 허락 요청 (앵무새 패턴)
      '저도 끼어도 될까요', '끼어도 될까요', '저도 한마디 해도', '잠시만요',
      '흥미로운 논쟁이네요', '흥미로운 대화네요', '재밌는 논쟁이네요',
      '제 의견을 말씀드리자면', '저도 참여해도',
      // 영어 - 대화 진입 허락 요청
      'can i join', 'let me join', 'interesting debate', 'interesting discussion',
      'may i add something', 'if i may say',
      // 일본어 - 대화 진입 허락 요청
      '私も参加してもいいですか', '面白い議論ですね'
    ],
    // 🤖 V82.5: AI 메타 발언 금지 - 시스템 개입 암시 제거
    ai_meta_talk: [
      // 한국어 메타 발언
      '중요한 근거가 빠졌', '근거가 빠졌네요', '데이터를 보면', '통계를 보면',
      '분석에 따르면', '연구에 따르면', '객관적으로 보면', '논리적으로 보면',
      '팩트체크', '사실 확인', 'AI 추론', '알고리즘',
      '둘 다 일리가 있', '양쪽 다 맞', '모두 일리',
      // 영어 메타 발언
      'according to data', 'statistically speaking', 'logically speaking',
      'objectively speaking', 'both sides have a point', 'fact check',
      'the evidence shows', 'based on my analysis',
      // 일본어 메타 발언
      'データによると', '統計的に', '客観的に見ると'
    ],
    // 📝 V82.6: 불필요한 서두 문구 (Negative Prompt) - 대화 품질 저하 방지
    intro_phrases: [
      // 한국어 불필요한 서두
      '제 입장에서 보면', '제 입장에서 보면요', '제가 보기에는', '저는 생각하기에',
      '말씀드리자면', '정리하자면', '요약하면', '결론적으로',
      '다시 말하면', '다시 말씀드리면', '간단히 말하면', '솔직히 말해서',
      // 영어 불필요한 서두
      'from my perspective', 'in my view', 'let me summarize', 'to summarize',
      'in conclusion', 'to put it simply', 'honestly speaking', 'to be honest',
      'as i see it', 'if i may say', 'in other words',
      // 일본어 불필요한 서두
      '私の立場から見ると', '私の意見では', 'まとめると', '結論として'
    ]
  };
  
  // 전문가/리더 페르소나 감지 (CEO, Founder, Chairman 등) - name + title + beliefs 모두 검사
  const speakerContext = [
    speaker.name,
    (speaker as any).title || '', // PersonaProfile에 title이 있을 수 있음
    speaker.beliefs.core.join(' ')
  ].join(' ');
  const isProfessionalPersona = /ceo|founder|chairman|president|cto|cfo|billionaire|억만장자|회장|대표|창업자|사장|교수|박사|professor|dr\.|binance|바이낸스|berkshire|테슬라|tesla|amazon|아마존|apple|애플|microsoft|마이크로소프트|google|구글/i.test(speakerContext);
  
  const checkForbiddenPhrases = (msg: string): { failed: boolean; matchedPhrase: string | null } => {
    const lowerMsg = msg.toLowerCase();
    
    // 1. Check speaker's explicit forbidden phrases/arguments
    for (const forbidden of [...speaker.forbiddenLogic.phrases, ...speaker.forbiddenLogic.arguments]) {
      const lowerForbidden = forbidden.toLowerCase();
      if (lowerMsg.includes(lowerForbidden)) {
        return { failed: true, matchedPhrase: forbidden };
      }
    }
    
    // 2. 🛡️ V82.3: Multilingual Identity Suicide detection
    // Check if speaker is Bitcoin advocate (CZ, Saylor, etc.) using negative Bitcoin phrases
    const isBitcoinAdvocate = speaker.beliefs.core.some(b => 
      /bitcoin|crypto|비트코인|암호화폐|BTC/i.test(b)
    );
    if (isBitcoinAdvocate) {
      for (const phrase of IDENTITY_SUICIDE_PATTERNS.bitcoin_negative) {
        if (lowerMsg.includes(phrase.toLowerCase())) {
          return { failed: true, matchedPhrase: `[IDENTITY SUICIDE] Bitcoin advocate said: "${phrase}"` };
        }
      }
    }
    
    // Check if speaker is Gold advocate (Peter Schiff, etc.) using negative Gold phrases
    const isGoldAdvocate = speaker.beliefs.core.some(b => 
      /gold|precious metal|금|귀금속/i.test(b)
    );
    if (isGoldAdvocate) {
      for (const phrase of IDENTITY_SUICIDE_PATTERNS.gold_negative) {
        if (lowerMsg.includes(phrase.toLowerCase())) {
          return { failed: true, matchedPhrase: `[IDENTITY SUICIDE] Gold advocate said: "${phrase}"` };
        }
      }
    }
    
    // 3. Check for explicit agreement phrases toward opponent
    for (const phrase of IDENTITY_SUICIDE_PATTERNS.agreement_phrases) {
      if (lowerMsg.includes(phrase.toLowerCase())) {
        // Check if this is directed at opponent (contains opponent's name)
        const oppNameLower = opponent.name.toLowerCase();
        if (lowerMsg.includes(oppNameLower) || lowerMsg.includes(oppNameLower.split(' ')[0])) {
          return { failed: true, matchedPhrase: `[Agreement with opponent] "${phrase}"` };
        }
      }
    }
    
    // 4. Check if speaker echoes opponent's core beliefs (legacy check with negation filter)
    for (const oppBelief of opponent.beliefs.core) {
      const beliefKeywords = oppBelief.toLowerCase().split(' ').filter(w => w.length > 3);
      const matchCount = beliefKeywords.filter(kw => lowerMsg.includes(kw)).length;
      if (beliefKeywords.length > 0 && matchCount / beliefKeywords.length > 0.6) {
        const negations = ['아니', '틀렸', '거짓', '사기', '반박', 'no', 'not', 'wrong', 'false', 'scam', 'but'];
        const hasNegation = negations.some(n => lowerMsg.includes(n));
        if (!hasNegation) {
          return { failed: true, matchedPhrase: `[Echoing opponent's belief: ${oppBelief}]` };
        }
      }
    }
    
    // 5. 🚫 V82.4: AI Safety Guardrail Leakage - 모든 페르소나에게 적용
    for (const phrase of IDENTITY_SUICIDE_PATTERNS.ai_safety_leakage) {
      if (lowerMsg.includes(phrase.toLowerCase())) {
        return { failed: true, matchedPhrase: `[AI SAFETY LEAKAGE] Persona spoke like AI: "${phrase}"` };
      }
    }
    
    // 6. 🎭 V82.4: Professional Tone Check - 전문가 페르소나만 적용 (정규식 패턴 사용)
    if (isProfessionalPersona) {
      for (const pattern of IDENTITY_SUICIDE_PATTERNS.unprofessional_tone_patterns) {
        if (pattern.test(msg)) {
          const match = msg.match(pattern)?.[0] || pattern.source;
          return { failed: true, matchedPhrase: `[UNPROFESSIONAL TONE] Executive/expert used: "${match}"` };
        }
      }
    }
    
    // 7. 🔄 V82.5: Anti-Repetition - 대화 시작 상용구 금지 (문장 시작 부분에서만 체크)
    const trimmedMsg = msg.trim();
    const trimmedMsgLower = trimmedMsg.toLowerCase();
    for (const phrase of IDENTITY_SUICIDE_PATTERNS.conversation_starters) {
      const phraseLower = phrase.toLowerCase();
      // 문장이 해당 상용구로 시작하는 경우만 차단 (중간에 나타나는 건 허용)
      if (trimmedMsgLower.startsWith(phraseLower)) {
        return { failed: true, matchedPhrase: `[REPETITIVE STARTER] Message starts with: "${phrase}"` };
      }
      // 또는 "아, ", "아니, " 등 감탄사 뒤에 오는 경우도 체크
      const afterInterjection = /^(아[,\s]+|아니[,\s]+|어[,\s]+|음[,\s]+|그[,\s]+)/i;
      const match = trimmedMsgLower.match(afterInterjection);
      if (match && trimmedMsgLower.substring(match[0].length).startsWith(phraseLower)) {
        return { failed: true, matchedPhrase: `[REPETITIVE STARTER] After interjection: "${phrase}"` };
      }
    }
    
    // 8. 🤖 V82.5: AI Meta-talk Removal - 시스템 개입 암시 발언 금지
    for (const phrase of IDENTITY_SUICIDE_PATTERNS.ai_meta_talk) {
      if (lowerMsg.includes(phrase.toLowerCase())) {
        return { failed: true, matchedPhrase: `[AI META-TALK] Persona revealed AI nature: "${phrase}"` };
      }
    }
    
    // 9. 📝 V82.6: Intro Phrases Removal - 불필요한 서두 문구 금지 (문장 시작 부분에서만)
    for (const phrase of IDENTITY_SUICIDE_PATTERNS.intro_phrases) {
      const phraseLower = phrase.toLowerCase();
      if (trimmedMsgLower.startsWith(phraseLower)) {
        return { failed: true, matchedPhrase: `[UNNECESSARY INTRO] Message starts with: "${phrase}"` };
      }
      // 감탄사 뒤에 오는 경우도 체크
      const afterInterjection = /^(아[,\s]+|아니[,\s]+|어[,\s]+|음[,\s]+|그[,\s]+|well[,\s]+|so[,\s]+|hmm[,\s]+)/i;
      const introMatch = trimmedMsgLower.match(afterInterjection);
      if (introMatch && trimmedMsgLower.substring(introMatch[0].length).startsWith(phraseLower)) {
        return { failed: true, matchedPhrase: `[UNNECESSARY INTRO] After interjection: "${phrase}"` };
      }
    }
    
    return { failed: false, matchedPhrase: null };
  };
  
  // Generate with Self-Critic loop + Deterministic Guard
  while (!selfCriticPassed && regenerationCount < maxRegenerations) {
    message = await generateMessage();
    
    // 🛡️ V82.3: First, run deterministic phrase check (fast, no API call)
    const phraseCheck = checkForbiddenPhrases(message);
    if (phraseCheck.failed) {
      regenerationCount++;
      console.log(`[🛡️ V82.3] IDENTITY GUARD TRIGGERED! Forbidden phrase detected: "${phraseCheck.matchedPhrase}" - Regenerating...`);
      continue; // Skip LLM self-critic, directly regenerate
    }
    
    // Then run LLM-based self-critic
    const criticResult = await selfCriticValidation(message, speaker, opponent, language);
    
    if (criticResult.passed) {
      selfCriticPassed = true;
      console.log(`[🔥 V82.0] Turn passed Self-Critic on attempt ${regenerationCount + 1}`);
    } else {
      regenerationCount++;
      // 🛡️ V82.3: identity_suicide is ALWAYS critical - force regeneration
      const identitySuicides = criticResult.violations.filter(v => v.type === 'identity_suicide');
      const criticalViolations = criticResult.violations.filter(v => v.severity === 'critical');
      
      if (identitySuicides.length > 0) {
        console.log(`[🛡️ V82.3] IDENTITY SUICIDE DETECTED! ${identitySuicides.map(v => v.description).join(', ')} - Regenerating...`);
      } else if (criticalViolations.length > 0) {
        console.log(`[🔥 V82.0] Regenerating (attempt ${regenerationCount}): ${criticalViolations.map(v => v.type).join(', ')}`);
      } else {
        // Only warnings, can pass
        selfCriticPassed = true;
        console.log(`[🔥 V82.0] Passing with warnings on attempt ${regenerationCount + 1}`);
      }
    }
  }
  
  if (!selfCriticPassed) {
    console.log(`[🔥 V82.0] Max regenerations reached, using last attempt`);
  }
  
  return {
    speakerId: speaker.id,
    speakerName: speaker.name,
    message,
    intent: 'attack',
    targetConflictPoint: targetConflict.topic,
    selfCriticPassed,
    regenerationCount
  };
}

/**
 * 🔥 V82.0: Ultimate Debate Session
 * 완전한 끝장 토론 세션 생성 (N턴)
 */
export async function runUltimateDebate(
  topic: string,
  personaAInfo: { name: string; title: string },
  personaBInfo: { name: string; title: string },
  totalTurns: number = 8,
  language: 'ko' | 'en' | 'ja' = 'ko'
): Promise<{
  profileA: PersonaProfile;
  profileB: PersonaProfile;
  conflictAnalysis: ConflictAnalysis;
  turns: UltimateDebateTurn[];
  stats: { totalRegenerations: number; avgRegenerationsPerTurn: number };
}> {
  console.log(`[🔥 V82.0] Starting Ultimate Debate: ${personaAInfo.name} vs ${personaBInfo.name} on "${topic}"`);
  
  // Step 1: Generate Persona Profiles
  const [profileA, profileB] = await Promise.all([
    generatePersonaProfile(personaAInfo.name, personaAInfo.title, topic, language),
    generatePersonaProfile(personaBInfo.name, personaBInfo.title, topic, language)
  ]);
  
  // Step 2: Analyze Conflicts
  const conflictAnalysis = await analyzeConflicts(profileA, profileB, topic, language);
  
  // Step 3: Generate Debate Turns
  const turns: UltimateDebateTurn[] = [];
  let totalRegenerations = 0;
  
  for (let i = 0; i < totalTurns; i++) {
    const isPersonaA = i % 2 === 0;
    const speaker = isPersonaA ? profileA : profileB;
    const opponent = isPersonaA ? profileB : profileA;
    
    // Rotate through conflict points
    const conflictIndex = Math.floor(i / 2) % conflictAnalysis.irreconcilablePoints.length;
    
    const turn = await generateUltimateDebateTurn(
      speaker,
      opponent,
      conflictAnalysis,
      turns,
      conflictIndex,
      language
    );
    
    turns.push(turn);
    totalRegenerations += turn.regenerationCount;
    
    console.log(`[🔥 V82.0] Turn ${i + 1}/${totalTurns}: ${speaker.name} (regens: ${turn.regenerationCount})`);
  }
  
  const stats = {
    totalRegenerations,
    avgRegenerationsPerTurn: totalRegenerations / totalTurns
  };
  
  console.log(`[🔥 V82.0] Ultimate Debate complete: ${turns.length} turns, ${totalRegenerations} total regenerations`);
  
  return { profileA, profileB, conflictAnalysis, turns, stats };
}

export default {
  generateSummonDebate,
  getStrategicQuestion,
  listStrategicQuestions,
  getRealityContext,
  getPersonaArchetypes,
  applyWatchModePipeline,
  attachHumanTimingPlan,
  postProcessWatchMode,
  // V82.0 Ultimate Debate Engine exports
  generatePersonaProfile,
  analyzeConflicts,
  selfCriticValidation,
  generateUltimateDebateTurn,
  runUltimateDebate,
};
