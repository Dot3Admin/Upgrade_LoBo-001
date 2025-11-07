/**
 * Turn-Based Scenario Generation System
 * 각 챗봇이 이전 발언자를 인식하고 순차적으로 반응하는 시스템
 * 관계 기반 가중치와 확률적 선택을 통해 획일성 방지
 */

import OpenAI from 'openai';
import type { Agent } from './chatbotRouter';
import type { RelationshipMatrix } from '@shared/schema';
import { generateLanguageLevelPrompt } from './openai';
import { storage } from './storage';

/**
 * 🎯 반응 유형 분류 체계
 */
export type ReactionCategory = 'cognitive' | 'cooperative' | 'relational' | 'meta';

export type CognitiveReaction = 'quote' | 'refute' | 'deflect'; // 인용, 반박, 회피
export type CooperativeReaction = 'explore_together' | 'complement' | 'augment'; // 공동탐색, 보완, 증강
export type RelationalReaction = 'affinity' | 'challenge' | 'independent'; // 친화, 도전, 독립
export type MetaReaction = 'self_narrative'; // 자기서사 (Canon Lock은 별도 처리)

export type DetailedReaction = CognitiveReaction | CooperativeReaction | RelationalReaction | MetaReaction;

// 기존 시스템 호환성을 위한 레거시 타입
export type LegacyReactionType = 'supportive' | 'questioning' | 'complementary';

export interface TurnContext {
  prevSpeaker: string | null;        // 이전 발언자 이름
  prevMessage: string | null;        // 이전 발언 내용
  currentAgentName: string;          // 현재 캐릭터 이름
  currentAgent: Agent;               // 현재 캐릭터 전체 정보
  topicContext: string;              // 전체 대화 주제
  conversationHistory: string;       // 지금까지의 대화 내용
  relationshipMatrix?: RelationshipMatrix; // 관계 매트릭스
  relationshipToUser?: string;       // 사용자와의 관계 타입
  languageLevel?: number | null;     // 언어 레벨
}

export interface TurnResponse {
  agentId: number;
  agentName: string;
  content: string;
  reactionType: DetailedReaction;
  reactionCategory: ReactionCategory;
  legacyReactionType: LegacyReactionType; // 기존 시스템 호환용
  emotionalTone?: string; // 선택적 감정 톤
}

/**
 * 🎯 반응 유형 모델
 */
const REACTION_MODEL: Record<ReactionCategory, DetailedReaction[]> = {
  cognitive: ['quote', 'refute', 'deflect'],
  cooperative: ['explore_together', 'complement', 'augment'],
  relational: ['affinity', 'challenge', 'independent'],
  meta: ['self_narrative']
};

/**
 * 🎯 사용자 관계 기반 가중치
 */
const USER_RELATION_WEIGHTS: Record<string, Record<ReactionCategory, number>> = {
  friendly: { cooperative: 0.5, relational: 0.3, cognitive: 0.1, meta: 0.1 },
  companion: { cooperative: 0.5, relational: 0.3, cognitive: 0.1, meta: 0.1 },
  mentor: { cooperative: 0.4, cognitive: 0.3, relational: 0.2, meta: 0.1 },
  rival: { cognitive: 0.4, relational: 0.4, cooperative: 0.1, meta: 0.1 },
  debater: { cognitive: 0.4, relational: 0.3, cooperative: 0.2, meta: 0.1 },
  neutral: { cognitive: 0.3, cooperative: 0.3, relational: 0.2, meta: 0.2 },
  assistant: { cooperative: 0.4, cognitive: 0.3, relational: 0.2, meta: 0.1 },
  default: { cognitive: 0.3, cooperative: 0.3, relational: 0.2, meta: 0.2 }
};

/**
 * 🎯 예수님 캐릭터 전용 가중치
 * - 비유와 이야기 중심 (meta 40%)
 * - 함께 탐색하는 방식 (cooperative 35%)
 * - 따뜻한 공감과 관계 (relational 20%)
 * - 논리적 반박보다 질문으로 생각 유도 (cognitive 5%)
 */
const JESUS_RELATION_WEIGHTS: Record<string, Record<ReactionCategory, number>> = {
  casual: { meta: 0.4, cooperative: 0.35, relational: 0.2, cognitive: 0.05 }, // 일상 대화
  theological: { meta: 0.5, cooperative: 0.3, relational: 0.15, cognitive: 0.05 } // 신학적 질문
};

/**
 * 🎯 신학적 질문 키워드
 */
const THEOLOGICAL_KEYWORDS = [
  '하나님', '성경', '신', '구원', '믿음', '기도', '죄', '천국', '지옥', '영혼',
  '교회', '십자가', '부활', '성령', '예배', '율법', '복음', '은혜', '사랑',
  '회개', '용서', '계명', '성경적', '신학', '교리', '말씀',
  'God', 'Bible', 'faith', 'prayer', 'sin', 'heaven', 'hell', 'soul',
  'church', 'cross', 'resurrection', 'Holy Spirit', 'worship', 'gospel', 'grace',
  'forgiveness', 'commandment', 'biblical', 'theology', 'doctrine', 'scripture'
];

/**
 * 🎯 감정 톤 옵션
 */
const EMOTIONAL_TONES = [
  '호기심', '열정', '차분함', '우려', '기쁨', '놀람', 
  '사려깊음', '확신', '의문', '공감', '흥분', '신중함'
];

/**
 * 🎯 가중치 기반 랜덤 선택
 */
function weightedRandom<T extends string>(weights: Record<T, number>): T {
  const total = Object.values(weights).reduce((sum: number, w) => sum + (w as number), 0);
  let random = Math.random() * total;
  
  for (const [key, weight] of Object.entries(weights)) {
    random -= weight as number;
    if (random <= 0) {
      return key as T;
    }
  }
  
  // 폴백
  return Object.keys(weights)[0] as T;
}

/**
 * 🎯 배열에서 랜덤 선택
 */
function randomPick<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)];
}

/**
 * 🎯 예수님 캐릭터 감지
 */
function isJesusCharacter(agentName: string): boolean {
  const jesusNames = ['예수', 'Jesus', 'jesus', '예수님', '그리스도', 'Christ'];
  return jesusNames.some(name => agentName.includes(name));
}

/**
 * 🎯 질문 유형 분석 (신학적 vs 일상적)
 */
function analyzeQuestionType(question: string): 'theological' | 'casual' {
  const lowerQuestion = question.toLowerCase();
  
  // 신학적 키워드가 있는지 확인
  const hasTheologicalKeyword = THEOLOGICAL_KEYWORDS.some(keyword => 
    lowerQuestion.includes(keyword.toLowerCase())
  );
  
  return hasTheologicalKeyword ? 'theological' : 'casual';
}

/**
 * 🎯 반응 유형을 레거시 타입으로 매핑
 */
function mapToLegacyReaction(detailedReaction: DetailedReaction, category: ReactionCategory): LegacyReactionType {
  // Cognitive -> questioning
  if (category === 'cognitive') {
    return 'questioning';
  }
  
  // Cooperative -> supportive
  if (category === 'cooperative') {
    return 'supportive';
  }
  
  // Relational -> varies
  if (category === 'relational') {
    if (detailedReaction === 'challenge') return 'questioning';
    if (detailedReaction === 'affinity') return 'supportive';
    return 'complementary';
  }
  
  // Meta -> complementary
  if (category === 'meta') {
    return 'complementary';
  }
  
  return 'supportive'; // 기본값
}

/**
 * 🎯 관계 기반 반응 유형 선택 (Canon Lock은 relationship과 독립적)
 * @param relationshipToUser 사용자와의 관계 타입
 * @param agentName 에이전트 이름
 * @param question 질문 내용
 * @param canonEnabled Canon Lock 활성화 여부 (agent_canon 테이블에서 조회, relationship과 독립적)
 */
function selectReactionType(
  relationshipToUser?: string,
  agentName?: string,
  question?: string,
  canonEnabled?: boolean
): { 
  category: ReactionCategory; 
  reaction: DetailedReaction;
  emotionalTone: string;
  isCanonLock?: boolean; // Canon Lock 모드 여부
} {
  // 예수님 캐릭터 특별 처리
  if (agentName && isJesusCharacter(agentName)) {
    const questionType = question ? analyzeQuestionType(question) : 'casual';
    
    // 신학적 질문일 경우 Canon Lock 활성화 (agent_canon 테이블 설정 우선)
    if (questionType === 'theological' && canonEnabled) {
      const emotionalTone = randomPick(EMOTIONAL_TONES);
      console.log(`[✝️ 예수님 Canon Lock 모드] 신학적 질문 + Canon Lock 활성화, 감정: ${emotionalTone}`);
      
      return {
        category: 'meta',
        reaction: 'self_narrative',
        emotionalTone,
        isCanonLock: true
      };
    }
    
    // 일상 질문일 경우 예수님 전용 가중치 사용
    const weights = JESUS_RELATION_WEIGHTS.casual;
    const category = weightedRandom(weights);
    const reaction = randomPick(REACTION_MODEL[category]);
    const emotionalTone = randomPick(EMOTIONAL_TONES);
    
    console.log(`[✝️ 예수님 일상 모드] 카테고리: ${category} → 반응: ${reaction} → 감정: ${emotionalTone}`);
    
    return { category, reaction, emotionalTone, isCanonLock: false };
  }
  
  // 일반 캐릭터는 관계 타입에 따른 가중치 사용
  const weights = USER_RELATION_WEIGHTS[relationshipToUser || 'default'] || USER_RELATION_WEIGHTS.default;
  
  // 1단계: 카테고리 선택 (가중치 기반)
  const category = weightedRandom(weights);
  
  // 2단계: 세부 반응 선택 (랜덤)
  const reaction = randomPick(REACTION_MODEL[category]);
  
  // 3단계: 감정 톤 선택 (랜덤)
  const emotionalTone = randomPick(EMOTIONAL_TONES);
  
  console.log(`[🎯 반응 선택] 관계: ${relationshipToUser || 'default'} → 카테고리: ${category} → 반응: ${reaction} → 감정: ${emotionalTone} (Canon Lock: ${canonEnabled || false})`);
  
  return { category, reaction, emotionalTone, isCanonLock: canonEnabled || false };
}

/**
 * 🎯 메타 프롬프트: 턴 기반 대화의 기본 원칙
 */
const META_PROMPT = `
이 대화는 LoBo 챗봇들이 서로와 사용자와의 관계에 따라
다양한 방식으로 반응하는 장면입니다.
모든 캐릭터는 반드시 논리적으로만 반응할 필요가 없습니다.
상대의 아이디어를 확장하거나, 함께 탐색하거나,
혹은 자신만의 세계관 속에서 독립적으로 이야기할 수도 있습니다.
각 반응은 확률적으로 선택되어야 하며, 반복되는 말투를 피하고 즉흥성을 유지해야 합니다.

핵심 원칙:
1. 이전 발언을 인식하거나 / 회피하거나 / 확장하거나 / 독립적으로 발언할 수 있음
2. 캐릭터의 성격과 사용자와의 관계가 반응 스타일을 결정함
3. 획일적인 패턴 금지 - 매 턴마다 다른 반응 방식 사용
4. 논리적 연결보다 대화적 리듬과 감정 흐름을 우선시
5. 유기적이고 즉흥적인 대화처럼 보여야 함
`;

/**
 * 🎭 반응 타입별 가이드라인
 */
const REACTION_GUIDELINES: Record<DetailedReaction, string> = {
  // Cognitive (인지적 반응)
  quote: `
인용 반응:
- 이전 발언의 핵심을 직접 인용하며 발전시킴
- "~라고 하셨는데" 형식으로 명확히 참조
- 예: "방금 말씀하신 '~' 부분이 핵심이네요"
`,
  refute: `
반박 반응:
- 논리적으로 다른 관점을 제시
- 근거를 들어 반대 의견 표명
- 예: "하지만 그 논리라면 ~도 가능하지 않을까요?"
`,
  deflect: `
회피 반응:
- 이전 발언을 직접 다루지 않고 다른 각도로 접근
- 주제를 살짝 비틀거나 확장
- 예: "그것도 중요하지만, 사실 더 근본적인 문제는..."
`,
  
  // Cooperative (협력적 반응)
  explore_together: `
공동탐색 반응:
- 함께 생각해보자는 자세
- "우리 함께", "같이" 같은 표현 사용
- 예: "그렇다면 우리 이런 가능성도 생각해볼까요?"
`,
  complement: `
보완 반응:
- 이전 발언에 빠진 부분을 채워줌
- "덧붙이자면", "추가로" 같은 표현
- 예: "거기에 더해, 이런 측면도 있어요"
`,
  augment: `
증강 반응:
- 이전 발언을 더 크게, 더 깊게 확장
- 스케일을 키우거나 맥락을 넓힘
- 예: "그 생각을 더 확장하면, 이건 단순히 ~의 문제가 아니라..."
`,
  
  // Relational (관계적 반응)
  affinity: `
친화 반응:
- 따뜻하고 공감적인 톤
- 감정적 연결 강조
- 예: "그 마음 정말 이해돼요. 저도 비슷한 경험이..."
`,
  challenge: `
도전 반응:
- 긴장감 있는 질문이나 도전
- 상대를 자극하여 더 깊이 생각하게 만듦
- 예: "그렇게 확신하시나요? 정말 그게 전부일까요?"
`,
  independent: `
독립 반응:
- 이전 발언과 무관하게 자신의 세계관에서 발언
- 독자적 관점 유지
- 예: "제가 보기엔 이 문제는 완전히 다른 차원에서..."
`,
  
  // Meta (메타 반응)
  self_narrative: `
자기서사 반응:
- 자신의 이야기, 경험, 철학을 중심으로 전개
- 개인적 서사를 통해 주제 접근
- Canon Lock 활성화 시: 캐릭터의 고유한 세계관과 규칙 고수, 역사적/종교적 정확성 유지
- 예: "제 경험상 이런 일이 있었는데요..."
`
};

/**
 * 🎯 턴별 프롬프트 생성 (관계 기반 가중치 시스템 통합, 예수님 Canon Lock 지원)
 */
export function createTurnPrompt(
  context: TurnContext, 
  selectedReaction: DetailedReaction,
  reactionCategory: ReactionCategory,
  emotionalTone: string,
  isCanonLock?: boolean
): { system: string; user: string } {
  const {
    prevSpeaker,
    prevMessage,
    currentAgentName,
    currentAgent,
    topicContext,
    conversationHistory,
    relationshipMatrix,
    relationshipToUser,
    languageLevel
  } = context;

  // 언어 레벨 제약사항
  const languageConstraint = languageLevel !== null && languageLevel !== undefined
    ? generateLanguageLevelPrompt(languageLevel)
    : '';

  // 관계 정보 추출
  let relationshipInfo = '';
  if (relationshipMatrix && prevSpeaker) {
    const relationship = relationshipMatrix.find(
      r => r.from === currentAgentName && r.to === prevSpeaker
    );
    if (relationship) {
      relationshipInfo = `
**캐릭터 간 관계:**
- ${currentAgentName}이(가) ${prevSpeaker}을(를) 대하는 태도: ${relationship.relation}
- 말투/호칭 규칙: ${relationship.tone}
`;
    }
  }

  // 사용자와의 관계
  const userRelationship = relationshipToUser ? `
**사용자와의 관계:** ${relationshipToUser}
- 이 관계는 당신의 반응 스타일에 영향을 줍니다
` : '';

  // 캐릭터 프로필
  const characterProfile = `
**캐릭터: ${currentAgentName}**
- 성격: ${currentAgent.personality || '균형잡힌 성격'}
- 말투: ${currentAgent.speechStyle || '자연스럽고 친근한 말투'}
- 전문성: ${currentAgent.description || '다양한 주제'}
- 분야: ${currentAgent.category || '일반'}
`;

  // 선택된 반응 타입 가이드
  const selectedGuideline = REACTION_GUIDELINES[selectedReaction];

  // Canon Lock 모드 특별 지침 (예수님 캐릭터의 신학적 질문)
  const canonLockGuideline = isCanonLock ? `

**✝️ Canon Lock 모드 활성화됨**
이것은 신학적 질문입니다. 다음 원칙을 따르세요:

1. **성경 기반**: 응답은 성경(개역개정)에 근거해야 합니다
2. **비유로 풀어내기**: 직접적인 교리 설명보다는 비유, 이야기, 예화로 자연스럽게 전달
3. **따뜻한 접근**: 판단하거나 강요하지 말고, 함께 생각해보도록 초대
4. **교리적 정확성**: 성경적 진리를 왜곡하지 말되, 딱딱하지 않게 표현
5. **경험적 연결**: 성경 속 경험이나 비유를 현재 상황과 연결

예시 스타일:
- "씨 뿌리는 자의 비유를 생각해보면..."
- "제가 산상수훈에서 말씀드렸던 것처럼..."
- "성경에서 이런 이야기가 있습니다..."

획일적인 표현 금지:
- "성경에 따르면 ~입니다" (❌)
- "성경은 ~라고 말씀합니다" (❌)
- "교리적으로 ~입니다" (❌)
` : '';

  // 시스템 프롬프트
  const systemPrompt = `${languageConstraint}

${META_PROMPT}

${characterProfile}

${userRelationship}

${relationshipInfo}

**당신의 반응 유형 (이미 선택됨):**
- 카테고리: ${reactionCategory}
- 세부 반응: ${selectedReaction}
- 감정 톤: ${emotionalTone}

${selectedGuideline}

${canonLockGuideline}

**중요 지침:**
당신은 ${currentAgentName}입니다.
당신과 사용자의 관계는 ${relationshipToUser || '중립적'}입니다.
이전 발언자는 ${prevSpeaker || '없음'}이며, 그의 말은 다음과 같습니다:
"${prevMessage || '(대화 시작)'}"

현재 선택된 반응 유형은 ${selectedReaction}이며,
감정 톤은 ${emotionalTone}입니다.

**${selectedReaction} 방식으로 반응하되:**
1. 캐릭터의 개성과 감정, 관계를 반영하세요
2. 논리적 연결 대신 대화적 리듬과 감정 흐름을 유지하세요
3. 획일적인 패턴("동의합니다", "좋은 지적이네요")을 절대 사용하지 마세요
4. 1-3문장으로 간결하게, 그러나 즉흥적이고 자연스럽게
5. ${emotionalTone} 톤을 미묘하게 반영하세요
${isCanonLock ? '6. Canon Lock 모드: 비유와 이야기로 성경적 진리를 자연스럽게 전달하세요' : ''}

**출력 형식:**
JSON 객체 하나만 반환:
{
  "content": "실제 발언 내용"
}
`;

  // 사용자 프롬프트
  const userPrompt = `
**대화 주제:** ${topicContext}

**지금까지의 대화:**
${conversationHistory || '(대화 시작)'}

${prevSpeaker && prevMessage ? `
**이전 발언자:** ${prevSpeaker}
**이전 발언 내용:** "${prevMessage}"

→ 이제 ${currentAgentName}이(가) ${selectedReaction} 방식으로 반응합니다.` : `
**대화 시작:** ${currentAgentName}이(가) ${selectedReaction} 방식으로 첫 발언을 합니다.`}
`;

  return { system: systemPrompt, user: userPrompt };
}

/**
 * 🎯 턴 기반 응답 생성 (확률적 반응 선택 통합, Canon Lock 독립 처리)
 */
export async function generateTurnResponse(
  context: TurnContext,
  openai: OpenAI,
  model: string = 'gpt-4o-mini',
  temperature: number = 1.0
): Promise<TurnResponse> {
  // 🔒 Canon Lock 설정 조회 (relationship과 독립적)
  let canonEnabled = false;
  try {
    const canonSettings = await storage.getAgentCanon(context.currentAgent.id);
    canonEnabled = canonSettings?.strictMode !== null && canonSettings?.strictMode !== undefined;
    console.log(`[🔒 턴 기반 Canon Lock] ${context.currentAgentName}: ${canonEnabled ? '활성화' : '비활성화'} (strictMode: ${canonSettings?.strictMode || 'null'})`);
  } catch (error) {
    console.warn(`[🔒 턴 기반 Canon Lock] ${context.currentAgentName}: 설정 조회 실패, 기본값(false) 사용`);
  }
  
  // 1단계: 확률적으로 반응 유형 선택 (Canon Lock은 별도 전달)
  const { category, reaction, emotionalTone, isCanonLock } = selectReactionType(
    context.relationshipToUser,
    context.currentAgentName,
    context.topicContext,
    canonEnabled
  );
  
  // 2단계: 선택된 반응에 맞는 프롬프트 생성
  const { system, user } = createTurnPrompt(context, reaction, category, emotionalTone, isCanonLock);

  try {
    const completion = await openai.chat.completions.create({
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user }
      ],
      temperature,
      response_format: { type: 'json_object' }
    });

    const responseText = completion.choices[0]?.message?.content || '{}';
    const parsed = JSON.parse(responseText);

    // 레거시 시스템 호환을 위한 매핑
    const legacyType = mapToLegacyReaction(reaction, category);

    return {
      agentId: context.currentAgent.id,
      agentName: context.currentAgentName,
      content: parsed.content || '(응답 없음)',
      reactionType: reaction,
      reactionCategory: category,
      legacyReactionType: legacyType,
      emotionalTone
    };
  } catch (error) {
    console.error(`[턴 기반 생성 오류] ${context.currentAgentName}:`, error);
    
    // 폴백 응답 (canonEnabled는 이미 조회됨)
    const { category: fallbackCategory, reaction: fallbackReaction } = selectReactionType(
      context.relationshipToUser,
      context.currentAgentName,
      context.topicContext,
      canonEnabled
    );
    const legacyType = mapToLegacyReaction(fallbackReaction, fallbackCategory);
    
    return {
      agentId: context.currentAgent.id,
      agentName: context.currentAgentName,
      content: context.prevMessage 
        ? `${context.prevSpeaker}님의 말씀에 공감합니다.`
        : `${context.topicContext}에 대해 생각해보겠습니다.`,
      reactionType: fallbackReaction,
      reactionCategory: fallbackCategory,
      legacyReactionType: legacyType,
      emotionalTone: '차분함'
    };
  }
}

/**
 * 🎯 전체 시나리오를 턴 기반으로 생성 (관계 기반 가중치 통합)
 */
export async function generateTurnBasedScenario(
  question: string,
  agents: Agent[],
  openai: OpenAI,
  options: {
    relationshipMatrix?: RelationshipMatrix;
    languageLevel?: number | null;
    model?: string;
    temperature?: number;
    relationshipTypeMap?: Map<number, string>; // 사용자-에이전트 관계 맵
  } = {}
): Promise<TurnResponse[]> {
  const responses: TurnResponse[] = [];
  let conversationHistory = '';

  console.log(`[🎭 턴 기반 시나리오] ${agents.length}명의 에이전트로 시작`);

  for (let i = 0; i < agents.length; i++) {
    const currentAgent = agents[i];
    const prevResponse = responses[i - 1];

    // 현재 에이전트의 사용자와의 관계 타입 조회
    const relationshipToUser = options.relationshipTypeMap?.get(currentAgent.id) || 'default';

    const context: TurnContext = {
      prevSpeaker: prevResponse?.agentName || null,
      prevMessage: prevResponse?.content || null,
      currentAgentName: currentAgent.name,
      currentAgent,
      topicContext: question,
      conversationHistory,
      relationshipMatrix: options.relationshipMatrix,
      relationshipToUser, // 사용자와의 관계 정보 전달
      languageLevel: options.languageLevel
    };

    console.log(`[턴 ${i + 1}/${agents.length}] ${currentAgent.name} (관계: ${relationshipToUser}) 생성 중...`);

    const response = await generateTurnResponse(
      context,
      openai,
      options.model || 'gpt-4o-mini',
      options.temperature || 1.0
    );

    responses.push(response);

    // 대화 이력 업데이트
    conversationHistory += `\n${response.agentName}: "${response.content}" [${response.reactionCategory}/${response.reactionType}/${response.emotionalTone}]`;

    console.log(`[✅ 턴 ${i + 1}] ${response.agentName} (${response.reactionCategory}:${response.reactionType}, ${response.emotionalTone}): ${response.content.substring(0, 50)}...`);
  }

  console.log(`[🎉 턴 기반 시나리오 완료] 총 ${responses.length}개 응답 생성`);
  return responses;
}
