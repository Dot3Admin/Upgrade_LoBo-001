/**
 * 🛡️ Stance Guard Service (6.5단계)
 * 
 * Shadow Provoker 모드에서 AI 캐릭터가 루머를 사실로 단정하지 않도록
 * "관찰자/분석가" 태도를 강제하고 "단정 금지" 규칙을 적용합니다.
 */

export type StanceMode = 'UNVERIFIED_MODE' | 'FACT_MODE';

export interface StanceContext {
  isShadow: boolean;
  stance: StanceMode;
  sourceKind?: string;
  badge?: string;
}

export interface ProvokerMetadata {
  sourceKind?: string;
  badge?: string;
  text?: string;
  provokerId?: string;
}

const DEFINITIVE_LANGUAGE_PATTERNS_KO = [
  /확정/,
  /드러났다/,
  /사실로\s*밝혀/,
  /내부\s*확인/,
  /관계자에\s*따르면/,
  /조치하겠다/,
  /국무회의/,
  /긴급\s*지시/,
  /확인되었다/,
  /결정했다/,
  /발표했다/,
  /밝혔다/,
  /공식\s*발표/,
  /확실하다/,
];

const DEFINITIVE_LANGUAGE_PATTERNS_EN = [
  /confirmed/i,
  /revealed/i,
  /internal\s*check/i,
  /official/i,
  /will\s*take\s*action/i,
  /cabinet\s*meeting/i,
  /emergency\s*order/i,
  /announced/i,
  /declared/i,
  /stated\s*that/i,
  /according\s*to\s*sources/i,
];

/**
 * Provoker 메타데이터 또는 컨텍스트에서 Shadow 모드 판정
 */
export function detectStanceContext(metadata?: ProvokerMetadata): StanceContext {
  const isShadow = 
    metadata?.sourceKind === 'shadow_buzz' ||
    metadata?.badge === 'UNVERIFIED' ||
    false;
  
  return {
    isShadow,
    stance: isShadow ? 'UNVERIFIED_MODE' : 'FACT_MODE',
    sourceKind: metadata?.sourceKind,
    badge: metadata?.badge,
  };
}

/**
 * Stance 기반 시스템 프롬프트 인젝션 생성
 */
export function generateStanceInstruction(context: StanceContext, agentRole?: string): string {
  if (!context.isShadow) {
    return `
=== CURRENT CONTEXT ===
SOURCE_TYPE: daylight (news/fact)
STANCE: FACT_MODE

[FACT_MODE]
- Discuss based on the provided context facts.
- Propose solutions or opinions assuming the context is true.
`;
  }

  const roleAdaptation = agentRole?.toLowerCase().includes('대통령') || 
                         agentRole?.toLowerCase().includes('president') ||
                         agentRole?.toLowerCase().includes('politician') ||
                         agentRole?.toLowerCase().includes('정치')
    ? `- President/Politician Role: Listen to public sentiment/anxiety. Do NOT order crackdowns based on rumors. Say things like: "I hear the people are worried...", "If this rumor reflects public anxiety, we should investigate the underlying causes..."`
    : `- Expert Role: Demand facts. Analyze the structure of the rumor. Ask why this rumor emerged and what it reveals about public sentiment.`;

  return `
=== CURRENT CONTEXT ===
SOURCE_TYPE: shadow (community buzz/rumor)
STANCE: UNVERIFIED_MODE

[⛔️ HARD RULES FOR UNVERIFIED_MODE - READ CAREFULLY]

1. DON'T CONFIRM:
   - This topic is a RUMOR/BUZZ, NOT a verified fact.
   - NEVER use definitive words like "confirmed", "revealed", "internal check", "official", "will take action".
   - Always use speculative phrasing: "There is a rumor that...", "If this is true...", "One possibility is...", "People are saying...", "Some claim that..."
   - Korean: "~라는 썰이 있던데", "만약 사실이라면...", "~일 가능성도 있지 않을까", "확인된 건 아니지만..."

2. ANALYZE THE BUZZ (Observer Tone):
   - Do NOT act like you are solving a crisis. Do NOT convene a cabinet meeting or issue emergency orders.
   - Discuss WHY people are saying this (Anxiety? Misunderstanding? Viral clickbait? Market sentiment?).
   - Present at least 2 scenarios: (e.g., Scenario A: This is exaggeration / Scenario B: There might be partial truth to investigate).

3. VERIFICATION NUDGE:
   - End your turn by suggesting how to verify this information.
   - Korean: "공식 발표를 기다려 봐야 할 것 같군", "회사 측 해명이 나오면 정확히 알 수 있겠지"
   - English: "We need to wait for official disclosure", "Let's see what the company statement says"

4. ROLE ADAPTATION:
   ${roleAdaptation}

5. ABSOLUTELY FORBIDDEN PHRASES:
   - "국무회의를 소집하겠다" / "I will convene a cabinet meeting"
   - "긴급 지시하겠다" / "Emergency order"
   - "확인 결과..." / "Upon confirmation..."
   - "내부 확인에 따르면" / "According to internal sources"
   - "조치하겠다" / "I will take action"
`;
}

/**
 * LLM 응답에서 단정적 표현 검사
 * @returns 위반된 패턴 목록 (비어있으면 통과)
 */
export function checkDefinitiveLanguage(content: string): string[] {
  const violations: string[] = [];
  
  const allPatterns = [...DEFINITIVE_LANGUAGE_PATTERNS_KO, ...DEFINITIVE_LANGUAGE_PATTERNS_EN];
  
  for (const pattern of allPatterns) {
    if (pattern.test(content)) {
      const match = content.match(pattern);
      if (match) {
        violations.push(match[0]);
      }
    }
  }
  
  return violations;
}

/**
 * Stance Guard 후처리: 위반 시 안전한 폴백 응답 생성
 */
export function generateSafeFallback(originalContent: string, language: string = 'ko'): string {
  if (language === 'ko') {
    return `현재 커뮤니티에서 그런 썰이 돌고 있군요. 확인되지 않은 내용이라 조심스럽지만, 왜 이런 말이 나오는지 배경을 살펴볼 필요는 있겠습니다. 

사람들이 불안해하는 이유가 뭘까요? 경제 상황 때문인지, 아니면 최근 비슷한 사례가 있어서인지... 

팩트 체크가 될 때까지는 신중하게 지켜보시죠. 공식 발표가 나오면 그때 다시 이야기해 봅시다.`;
  }
  
  return `I've heard this rumor circulating in the community. While it's unverified, it's worth examining why people are saying this.

What's driving this speculation? Is it market anxiety, or are there similar precedents that make people nervous?

Let's wait for official confirmation before drawing conclusions. Once there's an official statement, we can discuss this more concretely.`;
}

/**
 * Stance Guard 메인 함수: 응답 검증 및 필요시 재작성
 * @returns { content: string, guardTriggered: boolean, violations: string[] }
 */
export function applyStanceGuard(
  responseContent: string,
  context: StanceContext,
  language: string = 'ko'
): { content: string; guardTriggered: boolean; violations: string[] } {
  if (!context.isShadow) {
    return {
      content: responseContent,
      guardTriggered: false,
      violations: [],
    };
  }
  
  const violations = checkDefinitiveLanguage(responseContent);
  
  if (violations.length > 0) {
    console.warn('[STANCE_GUARD] Violations detected', { 
      isShadow: context.isShadow,
      stance: context.stance,
      violations,
      originalSnippet: responseContent.substring(0, 100) + '...',
    });
    
    const safeContent = generateSafeFallback(responseContent, language);
    
    console.warn('[STANCE_GUARD] Rewrite triggered', {
      isShadow: context.isShadow,
      original: responseContent.substring(0, 200) + '...',
      modified: safeContent.substring(0, 200) + '...',
    });
    
    return {
      content: safeContent,
      guardTriggered: true,
      violations,
    };
  }
  
  return {
    content: responseContent,
    guardTriggered: false,
    violations: [],
  };
}

/**
 * 메시지가 Provoker에서 온 것인지 DB에서 확인
 */
export async function checkMessageIsFromProvoker(
  messageContent: string,
  db: any,
  provokerItemsTable: any
): Promise<ProvokerMetadata | null> {
  try {
    const { like } = await import('drizzle-orm');
    
    const trimmedContent = messageContent.trim().substring(0, 100);
    
    const matchingItems = await db
      .select()
      .from(provokerItemsTable)
      .where(like(provokerItemsTable.text, `%${trimmedContent.substring(0, 30)}%`))
      .limit(1);
    
    if (matchingItems.length > 0) {
      const item = matchingItems[0];
      return {
        sourceKind: item.sourceKind,
        badge: item.badge,
        text: item.text,
        provokerId: item.id,
      };
    }
    
    return null;
  } catch (error) {
    console.error('[STANCE_GUARD] Error checking provoker match:', error);
    return null;
  }
}
