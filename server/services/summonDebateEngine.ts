/**
 * 🎭 SUMMON Debate Engine - Blueprint 4.1 Master Prompt Implementation
 * 
 * Zero-Cost Dynamic Casting: 12 Persona Archetypes × 5 Domains
 * Real-time Context: 2025-12-30 Reality Synchronization
 * Cited Inference: [n] Reference Numbers linked to Search Sources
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
// 📊 Phase 3: Turn Control Constants
// ============================================================

const TURN_CONFIG = {
  MIN_TURNS: 4,          // 최소 턴 수
  MAX_TURNS: 8,          // 최대 턴 수
  MIN_SENTENCES: 2,      // 턴당 최소 문장
  MAX_SENTENCES: 5,      // 턴당 최대 문장
  PATTERN: ['A', 'B', 'A', 'B', 'C'] as const,  // 기본 턴 패턴
} as const;

// ============================================================
// 📊 [신규] 첫 응답 페르소나 제한 설정 (Interaction Value)
// ============================================================

const FIRST_TURN_CONFIG = {
  MAX_PERSONAS_FIRST_TURN: 3,                   // 첫 응답에서 최대 발언 인원
  REQUIRED_ROLES: ['protagonist', 'antagonist'] as const,  // 필수 역할
  OPTIONAL_ROLE: 'expert',                      // 선택적 추가 역할
  CTA_MESSAGE_KO: '💬 다른 시각도 들어보고 싶으시다면, 예를 들어 "시민 의견은?", "전문가 분석은?"이라고 물어보세요.',
  CTA_MESSAGE_EN: '💬 Want to hear other perspectives? Try asking "What do citizens think?" or "What\'s the expert analysis?"',
} as const;

// ============================================================
// 📊 [신규] 팩트 밀도 설정 (Factual Density)
// ============================================================

const FACTUAL_DENSITY_CONFIG = {
  MIN_FACTS_PER_TURN: 2,                        // 턴당 최소 팩트/수치
  REQUIRED_ELEMENTS: ['number', 'proper_noun'] as const,  // 필수 요소 유형
  NUMBER_PATTERN: /\d+[%만억원달러조개월일년]/g,  // 수치 패턴 (한국어)
  PROPER_NOUN_PATTERNS: [
    /WEF|IMF|OECD|UN|WHO|EU|G7|G20/gi,          // 국제기구
    /[가-힣]{2,}(법|안|조약|협정|위원회)/g,      // 법안/협정
    /\d{4}년\s*\d{1,2}월/g,                     // 날짜
  ],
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
  language: 'ko' | 'en'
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
  language: 'ko' | 'en'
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
 * 🎯 [신규] 첫 응답 페르소나 제한 (Interaction Value)
 * 첫 번째 응답에서 초기 턴(4-6턴)은 A/B/C만, 이후 턴은 모든 발언자 허용
 * - 초기 세그먼트: 원본 인덱스 기준 첫 N개 턴에서 A/B/C만 포함
 * - 이후 세그먼트: 모든 발언자 허용 (완전한 토론 보존)
 */
function limitFirstTurnPersonas(
  dialogue: SummonDialogueTurn[],
  personas: SummonDebatePersona[],
  isFirstResponse: boolean = true,
  language: 'ko' | 'en' = 'ko'
): { dialogue: SummonDialogueTurn[], ctaMessage?: string, hiddenPersonas: string[] } {
  if (!isFirstResponse) {
    return { dialogue, hiddenPersonas: [] };
  }

  // 초기 세그먼트 턴 수 (원본 인덱스 기준 첫 6개 턴만 제한)
  const INITIAL_SEGMENT_TURNS = 6;

  // 발언자별로 그룹화
  const allowedSpeakers = new Set<string>();
  
  // 필수 역할 (A=protagonist, B=antagonist) 먼저 허용
  for (const persona of personas) {
    if (persona.id === 'A' || persona.id === 'B') {
      allowedSpeakers.add(persona.id);
    }
  }
  
  // 전문가(C 또는 expert archetype)가 있으면 한 명 더 허용
  if (allowedSpeakers.size < FIRST_TURN_CONFIG.MAX_PERSONAS_FIRST_TURN) {
    const expertPersona = personas.find(p => 
      p.archetypeId === 'expert' || 
      p.archetypeId === 'academic' ||
      p.id === 'C'
    );
    if (expertPersona) {
      allowedSpeakers.add(expertPersona.id);
    }
  }

  // 초기 세그먼트에서 제외된 발언자 추적
  const skippedSpeakersInInitial = new Set<string>();

  // 원본 인덱스 기준으로 처리
  const limitedDialogue: SummonDialogueTurn[] = [];
  
  for (let originalIndex = 0; originalIndex < dialogue.length; originalIndex++) {
    const turn = dialogue[originalIndex];
    
    // 초기 세그먼트 (원본 인덱스 기준 첫 N개)
    if (originalIndex < INITIAL_SEGMENT_TURNS) {
      if (allowedSpeakers.has(turn.speakerId)) {
        // 허용된 발언자: 포함
        limitedDialogue.push({
          ...turn,
          turn: limitedDialogue.length + 1,
        });
      } else {
        // 초기 세그먼트에서 스킵된 발언자 기록
        skippedSpeakersInInitial.add(turn.speakerId);
      }
    } else {
      // 이후 세그먼트: 모든 발언자 허용 (완전한 토론 보존)
      limitedDialogue.push({
        ...turn,
        turn: limitedDialogue.length + 1,
      });
    }
  }
  
  // 숨겨진 페르소나 목록 (초기 세그먼트에서 실제로 스킵된 발언자만)
  const hiddenPersonas = personas
    .filter(p => skippedSpeakersInInitial.has(p.id))
    .map(p => p.name);

  console.log(`[SUMMON First Turn] Initial ${INITIAL_SEGMENT_TURNS} turns: allowed ${[...allowedSpeakers].join(', ')}, skipped in initial: ${[...skippedSpeakersInInitial].join(', ') || 'none'}`);

  // 언어에 맞는 CTA 메시지 (초기 세그먼트에서 스킵된 발언자가 있을 때만)
  const ctaMessage = hiddenPersonas.length > 0 
    ? (language === 'ko' ? FIRST_TURN_CONFIG.CTA_MESSAGE_KO : FIRST_TURN_CONFIG.CTA_MESSAGE_EN)
    : undefined;

  return {
    dialogue: limitedDialogue,
    ctaMessage,
    hiddenPersonas,
  };
}

/**
 * 📊 [신규] 팩트 밀도 검증 (Factual Density)
 * 각 발언에 구체적 수치/고유명사가 포함되어 있는지 검증
 */
function validateFactualDensity(
  dialogue: SummonDialogueTurn[]
): { isValid: boolean, lowDensityTurns: number[], averageDensity: number } {
  const lowDensityTurns: number[] = [];
  let totalFactCount = 0;

  for (const turn of dialogue) {
    const text = turn.text;
    let factCount = 0;

    // 1. 수치 패턴 체크 (%, 만, 억, 원, 달러, 조, 개, 월, 일, 년)
    const numberMatches = text.match(FACTUAL_DENSITY_CONFIG.NUMBER_PATTERN) || [];
    factCount += numberMatches.length;

    // 2. 일반 숫자도 체크 (예: 9,200만, 51%, 2025)
    const generalNumbers = text.match(/\d{1,3}(,\d{3})*(\.\d+)?%?/g) || [];
    factCount += Math.min(generalNumbers.length, 2); // 최대 2개만 카운트

    // 3. 고유명사 패턴 체크
    for (const pattern of FACTUAL_DENSITY_CONFIG.PROPER_NOUN_PATTERNS) {
      const matches = text.match(pattern) || [];
      factCount += matches.length;
    }

    // 4. 인용 번호 [n]도 팩트로 간주
    const citationMatches = text.match(/\[\d+\]/g) || [];
    factCount += citationMatches.length;

    if (factCount < FACTUAL_DENSITY_CONFIG.MIN_FACTS_PER_TURN) {
      lowDensityTurns.push(turn.turn);
    }

    totalFactCount += factCount;
  }

  const averageDensity = dialogue.length > 0 ? totalFactCount / dialogue.length : 0;
  const isValid = lowDensityTurns.length <= Math.floor(dialogue.length * 0.3); // 30% 이하만 허용

  if (lowDensityTurns.length > 0) {
    console.log(`[SUMMON Density] Low density turns: ${lowDensityTurns.join(', ')}, average: ${averageDensity.toFixed(1)}`);
  }

  return { isValid, lowDensityTurns, averageDensity };
}

/**
 * 📝 [신규] 논쟁 배경 생성 (Debate Background)
 * Intelligence Brief를 기반으로 대화 전 독립적인 배경 요약 생성
 */
function generateDebateBackground(
  intelligenceBrief: IntelligenceBrief,
  question: string,
  language: 'ko' | 'en'
): string {
  const { facts, stances, anchoredFacts, personaStances } = intelligenceBrief;

  // 1. 핵심 팩트 요약 (최대 3개)
  const keyFacts = (facts || []).slice(0, 3);
  
  // 2. 주요 이해관계자 입장 (최대 2개)
  const keyStances = (personaStances || []).slice(0, 2);
  
  // 3. 근거 자료 (최대 2개)
  const keyEvidence = (anchoredFacts || []).slice(0, 2);

  if (language === 'ko') {
    let background = `**📋 논쟁 배경**\n\n`;
    
    if (keyFacts.length > 0) {
      background += `**핵심 사실:**\n`;
      keyFacts.forEach((fact, i) => {
        background += `${i + 1}. ${fact}\n`;
      });
      background += '\n';
    }

    if (keyStances.length > 0) {
      background += `**당사자 입장:**\n`;
      keyStances.forEach(stance => {
        background += `- **${stance.personName}**: ${stance.stance}\n`;
      });
      background += '\n';
    }

    if (keyEvidence.length > 0) {
      background += `**근거 자료:**\n`;
      keyEvidence.forEach(evidence => {
        background += `- ${evidence.text} [${evidence.sourceIndex}]\n`;
      });
    }

    return background.trim();
  } else {
    let background = `**📋 Debate Background**\n\n`;
    
    if (keyFacts.length > 0) {
      background += `**Key Facts:**\n`;
      keyFacts.forEach((fact, i) => {
        background += `${i + 1}. ${fact}\n`;
      });
      background += '\n';
    }

    if (keyStances.length > 0) {
      background += `**Stakeholder Positions:**\n`;
      keyStances.forEach(stance => {
        background += `- **${stance.personName}**: ${stance.stance}\n`;
      });
      background += '\n';
    }

    if (keyEvidence.length > 0) {
      background += `**Evidence:**\n`;
      keyEvidence.forEach(evidence => {
        background += `- ${evidence.text} [${evidence.sourceIndex}]\n`;
      });
    }

    return background.trim();
  }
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
  language: 'ko' | 'en'
): SummonDebatePersona[] {
  // 캐스팅 결과로 A/B 강제 생성
  const castingProponent: SummonDebatePersona = {
    id: 'A',
    name: casting.protagonistName,
    title: casting.protagonistTitle,
    stance: 'proponent',
    archetypeId: 'protagonist',
    domain: '',
    isActive: true,
  };

  const castingOpponent: SummonDebatePersona = {
    id: 'B',
    name: casting.antagonistName,
    title: casting.antagonistTitle,
    stance: 'opponent',
    archetypeId: 'antagonist',
    domain: '',
    isActive: true,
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
}

export interface SummonDialogueTurn {
  turn: number;
  speakerId: string;
  speakerName: string;
  text: string;
  sourceIds: number[];
  emotion?: string;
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
  language: 'ko' | 'en';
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
  // [신규] 밀도와 깊이 재설계 필드
  debateBackground?: string;           // 논쟁 배경 (대화 전 독립 요약)
  ctaMessage?: string;                  // 추가 질문 유도 메시지
  hiddenPersonas?: string[];            // 첫 응답에서 숨겨진 페르소나 이름
  factualDensity?: {                    // 팩트 밀도 검증 결과
    isValid: boolean;
    averageDensity: number;
    lowDensityTurns: number[];
  };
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
  language: 'ko' | 'en'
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

**4. [4.1] 페르소나 성격 및 말투 (Character Voice):**
각 페르소나는 고유한 성격과 말투를 가져야 합니다:
- **정치인 (Protagonist/Antagonist):** 권위적이지만 설득력 있는 어조. 데이터와 정책 근거 인용.
- **기업인 (Corporate):** 실용적, 수치 중심. "사업적 관점에서...", "시장 논리로 보면..."
- **학자/전문가 (Academic):** 분석적, 신중한 어조. "연구 결과에 따르면...", "역사적으로 볼 때..."
- **시민/노동자 (Citizen):** 감정적이지만 진솔한 어조. 일상적 경험과 체감 인용.
- **언론인 (Media):** 객관적, 균형 잡힌 어조. 양측 입장 정리.
- 각 인물의 **실제 발언 스타일**을 반영하여 자연스러운 대화를 생성하세요.
- 같은 표현을 반복하지 마세요. 각 발언은 새로운 논점이나 근거를 제시해야 합니다.

**5. 토론 진행 규칙:**
- **형식:** 마크다운 대화체. 발언마다 **"이름: 내용"** 형태.
- **순서:** A 먼저 발언. 이후 **A ↔ B 교차**. 동일 인물 연속 발언 금지.
- **길이 제어:** 각 발언은 2~5문장 내외로 핵심만 전달.
- **태그 금지:** 출력에 시스템 태그 노출 금지 (예: [Protagonist] 표시하지 말 것).
- **논리적 흐름:** 이전 발언을 직접 참조하여 반박하거나 강화하세요.

**5.1 [신규] 팩트 밀도 규칙 (Factual Density):**
각 발언에는 반드시 **최소 2개 이상의 구체적 근거**를 포함해야 합니다:
- **구체적 수치:** 퍼센트(%), 금액(원/달러), 인원(명/만명), 기간(월/년)
- **고유명사:** 법안명, 기관명, 보고서명, 정책명
- **날짜:** 정확한 일시 (예: 2025년 1월, 2024년 4분기)

❌ 나쁜 예시: "경제가 어려워질 것 같습니다."
✅ 좋은 예시: "WEF 2025 보고서에 따르면 향후 5년간 9,200만 개의 일자리가 자동화 위험에 처해 있으며[1], 한국은 일자리의 51%가 고노출군에 속합니다[2]."

**6. [2.5] 출처 기반 추론 (Cited Inference):**
- 모든 주장과 정보는 신뢰할 실제 출처에 근거해야 함.
- 근거가 사용된 문장 끝에 **각주 번호** 표기 (예: "…합니다[1].")
- 한 문장에 하나의 [n]만 사용. 최대 8개 소스까지.
- **인용 필수:** 통계, 정책 결정, 공식 발표, 언론 보도는 반드시 [n] 표기.
- 응답 끝에 **"출처" 섹션**으로 나열:

출처:
[1] 기사 제목 – 매체명 (연도.월.일)
[2] 데이터 보고서 – 발행기관 (연도)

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

**4. [4.1] Character Voice & Speech Patterns:**
Each persona must have a distinct personality and speech style:
- **Politicians (Protagonist/Antagonist):** Authoritative but persuasive tone. Cite data and policy rationale.
- **Business Leaders (Corporate):** Pragmatic, numbers-focused. "From a business perspective...", "Market logic suggests..."
- **Academics/Experts (Academic):** Analytical, careful tone. "Research shows...", "Historically speaking..."
- **Citizens/Workers (Citizen):** Emotional but sincere tone. Reference daily experiences and personal impact.
- **Media/Journalists (Media):** Objective, balanced tone. Summarize both sides.
- Reflect each person's **actual speaking style** for natural dialogue.
- Avoid repetition. Each statement must present new arguments or evidence.

**5. Debate Rules:**
- **Format:** Markdown dialogue. Each line: **"Name: Content"**
- **Order:** A speaks first. Then **A ↔ B alternation**. No consecutive speeches.
- **Length:** 2-5 sentences per turn.
- **No Tags:** No system tags in output.
- **Logical Flow:** Directly reference previous statements to refute or reinforce.

**5.1 [New] Factual Density Rule:**
Each statement must include **at least 2 specific pieces of evidence**:
- **Specific numbers:** Percentages (%), amounts (dollars/won), counts (people/units), timeframes (months/years)
- **Proper nouns:** Bill names, organization names, report titles, policy names
- **Dates:** Precise timing (e.g., January 2025, Q4 2024)

❌ Bad example: "The economy will get worse."
✅ Good example: "According to the WEF 2025 report, 92 million jobs are at risk of automation over the next 5 years[1], with 51% of Korea's workforce in high-exposure categories[2]."

**6. [2.5] Cited Inference:**
- All claims must be grounded in reliable sources.
- Add **footnote numbers** at end of sourced statements (e.g., "...reported[1].")
- One [n] per statement. Maximum 8 sources.
- **Citation Required:** Statistics, policy decisions, official announcements, media reports must have [n] citations.
- List sources at end:

Sources:
[1] Article Title – Publisher (YYYY.MM.DD)
[2] Report Title – Organization (YYYY)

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
  language: 'ko' | 'en' = 'ko',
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
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-exp',
      generationConfig: {
        temperature: 0.8,
        maxOutputTokens: 4096,
        responseMimeType: 'application/json'
      }
    });

    const result = await model.generateContent(systemPrompt + '\n\n' + userPrompt);

    const responseText = result.response?.text() || '';
    const parsed = safeParseJSON(responseText);

    if (!parsed) {
      console.error('[SUMMON] Failed to parse response:', responseText.substring(0, 500));
      return createFallbackResult(question, domain, language);
    }

    // [2.1] Casting Validation: 캐스팅 결과 강제 적용
    const rawPersonas: SummonDebatePersona[] = parsed.personas || [];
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

    // [신규] 논쟁 배경 분리 생성 (대화 전 독립적 요약)
    const debateBackground = generateDebateBackground(intelligenceBrief, question, language);
    console.log(`[SUMMON Background] Generated ${debateBackground.length} chars background`);

    // [신규] 첫 응답 페르소나 제한 (Interaction Value)
    const { 
      dialogue: limitedDialogue, 
      ctaMessage, 
      hiddenPersonas 
    } = limitFirstTurnPersonas(citedDialogue, validatedPersonas, true, language);
    
    // [신규] 팩트 밀도 검증
    const densityResult = validateFactualDensity(limitedDialogue);
    console.log(`[SUMMON Density] Valid: ${densityResult.isValid}, Average: ${densityResult.averageDensity.toFixed(1)}`);

    return {
      question,
      domain,
      language,
      personas: validatedPersonas,
      dialogue: limitedDialogue,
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
      // [신규] 밀도와 깊이 재설계 필드
      debateBackground,
      ctaMessage,
      hiddenPersonas,
      factualDensity: {
        isValid: densityResult.isValid,
        averageDensity: densityResult.averageDensity,
        lowDensityTurns: densityResult.lowDensityTurns,
      },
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
function buildCastingPrompt(casting: CastingResult, language: 'ko' | 'en'): string {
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
function buildLogicalFlowInstructions(intelligenceBrief: IntelligenceBrief, language: 'ko' | 'en'): string {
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
  language: 'ko' | 'en'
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
function createFallbackResult(question: string, domain: string, language: 'ko' | 'en'): SummonDebateResult {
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
