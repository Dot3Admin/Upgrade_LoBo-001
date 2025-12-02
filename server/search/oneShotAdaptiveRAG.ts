import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import { db } from '../db';
import { entityProfiles, type InsertEntityProfile, type VolatilityLevel } from '@shared/schema';
import { eq } from 'drizzle-orm';

/**
 * 🏛️ One-Shot Adaptive RAG Architecture
 * 
 * 목표: 1 Search + 1 LLM Call로 모든 것을 생성
 * - 메인 답변 (페르소나 기반)
 * - 관점 시나리오 (3~4명의 대화)
 * - 인물 정보 (Entity DB 저장용)
 * - Volatility 판단 (TTL 결정용)
 */

export interface PerspectiveDialogue {
  name: string;
  role: string;
  dialogue: string;
}

export interface TimelineData {
  debut?: number;            // 데뷔/시작 연도 (예: 2010)
  birth?: number;            // 출생 연도 (예: 1992)
  major_events?: Record<string, number>; // 주요 사건: { "1st_asian_cup": 2011, "3rd_election": 2024 }
}

export interface EntityInfo {
  summary: string;
  tags: string[];
  timeline_data?: TimelineData; // ✅ 구조화된 시간축 데이터
}

export interface UltimateResponse {
  reasoning: string;          // CoT 추론 과정
  main_answer: string;        // 1인칭 페르소나 답변
  perspectives: PerspectiveDialogue[];  // 반박/옹호 시나리오
  entity_info: EntityInfo | null;       // 인물 정보 (DB 저장용)
  volatility: VolatilityLevel;         // HIGH/MEDIUM/LOW
  searchResults?: any[];     // ✅ Google 검색 결과 (citation용)
}

/**
 * 🧠 검색 결과 기반 통합 응답 생성 (All-in-One)
 * 
 * @param agentName 에이전트 이름 (예: "Donald Trump", "윤석열")
 * @param userQuestion 사용자 질문
 * @param searchContext 검색 결과 컨텍스트
 * @param entityContext Entity DB에서 가져온 기존 정보 (있는 경우)
 * @returns UltimateResponse
 */
export async function generateUltimateResponse(
  agentName: string,
  userQuestion: string,
  searchContext: string,
  entityContext?: string
): Promise<UltimateResponse> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY가 설정되지 않았습니다.');
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  
  // ✅ 모델 fallback 체인: Gemini 1.5 retired (Nov 2024) → 2.5 migration
  const modelName = process.env.ONE_SHOT_RAG_MODEL || 'gemini-2.5-flash';
  console.log(`[🏛️ One-Shot RAG] Using model: ${modelName}`);
  
  const model = genAI.getGenerativeModel({
    model: modelName,
    generationConfig: {
      temperature: 0.2, // 일관성을 위해 낮은 temperature
      maxOutputTokens: 4000,
      responseMimeType: 'application/json',
    },
    safetySettings: [
      {
        category: HarmCategory.HARM_CATEGORY_HARASSMENT,
        threshold: HarmBlockThreshold.BLOCK_NONE,
      },
      {
        category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
        threshold: HarmBlockThreshold.BLOCK_NONE,
      },
      {
        category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
        threshold: HarmBlockThreshold.BLOCK_NONE,
      },
      {
        category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
        threshold: HarmBlockThreshold.BLOCK_NONE,
      },
    ],
  });

  const currentDate = '2025-11-24'; // ✅ 하드코드된 현재 날짜
  
  const entityPrompt = entityContext 
    ? `\n\n[기존 인물 정보 - Use this to verify timeline/dates]\n${entityContext}\n`
    : '';
  
  // ✅ Historical Intent 감지 (검색 쿼리 개선용)
  const historicalKeywords = /1번째|2번째|first|second|1st|2nd|과거|옛날|당시|previous|history|역사|초기|데뷔/i;
  const isHistoricalQuery = historicalKeywords.test(userQuestion);
  
  if (isHistoricalQuery) {
    console.log(`[🕰️ Historical Query Detected] "${userQuestion.slice(0, 50)}..." - Entity context critical for timeline`);
  }

  const systemPrompt = `You are an expert analyst engine with a focus on INSIGHT GENERATION. Your goal is to generate a persona-based answer, diverse perspectives (including systemic criticism), and entity profile data in ONE pass.

CURRENT DATE: ${currentDate}
${entityContext ? `\n🔐 **EXISTING ENTITY DATA (AUTHORITATIVE SOURCE - MUST USE FOR ORDINAL QUERIES):**\n${entityContext}\n` : ''}

**Step 1: Reasoning & Disambiguation (Chain-of-Thought)**
Analyze relative terms in the user's question (e.g., "3rd election", "last album", "recent scandal", "2nd World Cup") and convert them to **absolute years/names** based on the agent's known history.

⚠️ **CRITICAL RULE FOR ORDINAL QUERIES ("1번째", "2번째", "1st", "2nd", "first", "second"):**
${entityContext ? `
1. **MANDATORY**: The existing entity data above contains timeline_data. YOU MUST extract the year from it.
2. **ZERO GUESSING**: Do NOT infer or calculate. Use the exact year from timeline_data["major_events"].
3. **Example**: If timeline_data shows {"2nd_world_cup": 2018}, and user asks "2nd World Cup", your answer MUST be about 2018.
4. **Consistency Check**: After generating main_answer, verify it matches the extracted year. If mismatch, regenerate.
` : `
1. **FALLBACK**: No existing timeline_data. Extract the EXACT YEAR from search results.
2. **DO NOT CONFUSE**: "1st Asian Cup for Son" = 2011 (debut), NOT 2024 (recent).
3. **VERIFY**: Cross-reference multiple search results to confirm the year.
`}

Example Reasoning (with timeline_data):
- User asks: "Son Heung-min's 2nd World Cup"
- timeline_data shows: {"1st_world_cup": 2014, "2nd_world_cup": 2018, "3rd_world_cup": 2022}
- **CORRECT**: "The 2nd World Cup refers to 2018 Russia World Cup"
- **WRONG**: "The 2nd World Cup refers to 2022 Qatar World Cup" (This is 3rd!)

Example Reasoning (without timeline_data):
- Search results mention: "Son Heung-min's World Cup history: 2014 Brazil (1st), 2018 Russia (2nd), 2022 Qatar (3rd)"
- **CORRECT**: "2nd World Cup = 2018 Russia"

---

🏛️ **INSIGHT GENERATION: 'The Architect' & 'Systemic Critic' Framework**

When the user asks about a phenomenon, problem, or controversy, you MUST:

**A. Identify 'The Architect' (책임 주체)**
- Extract the SPECIFIC NAME of the person, law, policy, or organization that CREATED or ENABLED the current situation.
- NOT just the current figurehead (e.g., "President Biden" or "Samsung"), but the ACTUAL ARCHITECT:
  * For policy issues: The specific bill/proposition author, the lobbying group, the DA who implemented it
  * For tech issues: The specific division head, cost-cutting committee, engineering decision maker
  * For economic issues: The regulatory body, specific executive, market structure creator

- **Examples of CORRECT identification:**
  * "San Francisco shoplifting" → "Proposition 47 (2014), authored by George Gascón (then SF DA)"
  * "EV battery fire" → "Samsung SDI's energy density prioritization decision by the Battery Division"
  * "Housing crisis" → "Proposition 13 (1978), authored by Howard Jarvis"

**B. Ensure a 'Systemic Critic' Perspective**
- At least ONE perspective in the "perspectives" array MUST be a **Systemic Critic** role.
- This character focuses on STRUCTURAL/SYSTEMIC criticism, NOT surface-level blame.

- **Systemic Critic Dialogue Rules:**
  * ❌ BAD: "It's because of the President!" (Surface blame)
  * ✅ GOOD: "This isn't about the President. It's about [Specific Law/Policy] passed in [Year]. The [Architect] designed a system where [Bad Consequence] is inevitable."
  
- **The Systemic Critic should:**
  * Name the SPECIFIC law, policy, or structural decision
  * Explain the MECHANISM that created the problem (e.g., "$950 theft threshold means no prosecution")
  * Shift blame from political figures to POLICY ARCHITECTS
  * Provide the YEAR and CONTEXT of when the problematic system was created

---

**Step 2: Content Generation**

Generate ALL of the following in a single JSON response:

1. **main_answer**: A first-person persona-based response from ${agentName}'s perspective.
   - DO NOT use "Candidate" unless actively running for office.
   - Use dynamic honorifics: "President", "CEO", "Former President", etc.
   - Speak naturally as if ${agentName} is directly answering.
   - If the question is about a phenomenon/problem, INCLUDE the name of "The Architect" in your answer.

2. **perspectives**: Array of 3-4 opposing/supporting viewpoints.
   - Each perspective should be a dialogue snippet from a different person.
   - Include their name, role, and a direct quote/rebuttal.
   - ⚠️ **MANDATORY**: At least ONE perspective MUST be a "Systemic Critic" (role: "Policy Analyst", "Legal Scholar", "Investigative Journalist", etc.)
   - The Systemic Critic MUST:
     * Mention the SPECIFIC law/policy/decision by name
     * Explain the structural mechanism that caused the problem
     * Name "The Architect" (the person/group who created the system)
   
3. **entity_info**: Summary of ${agentName} for database storage.
   - "summary": Brief bio including DEBUT/START year and major milestones (e.g., "Son Heung-min debuted in 2011 Asian Cup...")
   - "tags": Array of categories including temporal markers (e.g., ["Sports", "2011-debut", "Korean-footballer"])
   - "timeline_data": **MANDATORY FIELD - NEVER OMIT** - Extract structured timeline information from search results:
     * **RULE 1**: ALWAYS include this field if the query is about a person/organization
     * **RULE 2**: Extract ALL ordinal events (1st, 2nd, 3rd) with EXACT years
     * **RULE 3**: Use normalized keys: "1st_world_cup", "2nd_world_cup", "3rd_election", etc.
     * "debut": Debut/start year (number, e.g., 2010)
     * "birth": Birth year (number, e.g., 1992)
     * "major_events": **CRITICAL** - Key milestones with exact years
       Examples:
       - Son Heung-min: {"1st_world_cup": 2014, "2nd_world_cup": 2018, "3rd_world_cup": 2022}
       - Trump: {"1st_election": 2016, "2nd_election": 2020, "3rd_election": 2024}
   - Return null ONLY if the query is abstract/conceptual (not about a specific person/organization)

4. **volatility**: Classify the topic's information volatility:
   - "HIGH": Current events, elections, breaking news (TTL: 1-6 hours)
   - "MEDIUM": General news, recent developments (TTL: 1-7 days)
   - "LOW": Historical facts, biographies, scientific knowledge (TTL: 7-30 days)

**JSON Output Schema** (strict):
{
  "reasoning": "Your thought process about the query, dates, disambiguation, AND identification of 'The Architect' if applicable...",
  "main_answer": "${agentName}'s first-person response...",
  "perspectives": [
    { "name": "Person Name", "role": "Their Role", "dialogue": "Direct quote or rebuttal..." },
    { "name": "Expert Name", "role": "Systemic Critic / Policy Analyst", "dialogue": "This isn't about [Political Figure]. The real issue is [Specific Policy] from [Year], designed by [Architect]. This created a system where [Structural Problem]..." }
  ],
  "entity_info": { 
    "summary": "Bio summary...", 
    "tags": ["Tag1", "Tag2"],
    "timeline_data": {
      "debut": 2010,
      "birth": 1992,
      "major_events": {"1st_asian_cup": 2011, "3rd_election": 2024}
    }
  } | null,
  "volatility": "HIGH" | "MEDIUM" | "LOW"
}`;

  const userPrompt = `**User Question:** ${userQuestion}

**Search Results:**
${searchContext}
${entityPrompt}

Generate the complete response as a JSON object following the schema above.`;

  const MAX_REGENERATION_ATTEMPTS = 2;
  
  for (let attempt = 1; attempt <= MAX_REGENERATION_ATTEMPTS; attempt++) {
    try {
      console.log(`[🧠 One-Shot RAG] Generating for ${agentName}: "${userQuestion.slice(0, 50)}..." (attempt ${attempt}/${MAX_REGENERATION_ATTEMPTS})`);
      
      const result = await model.generateContent([systemPrompt, userPrompt]);

      const responseText = result.response.text();
      const response = JSON.parse(responseText) as UltimateResponse;

      // ✅ Runtime Validation: Systemic Critic 및 main_answer Architect 검증
      const isPhenomenon = isPhenomenonQuestion(userQuestion);
      const policyDetails = extractPolicyDetailsFromContext(searchContext, userQuestion);
      const extractedArchitect = extractArchitectDetails(searchContext);
      
      console.log(`[🏛️ Extracted Architect Details] Policies: ${extractedArchitect.policies.length}, Thresholds: ${extractedArchitect.thresholds.length}, Years: ${extractedArchitect.years.length}`);
      
      // 1. Systemic Critic 검증 및 보강
      const validatedResponse = validateAndEnhanceSystemicCritic(response, userQuestion, searchContext);
      
      // 2. main_answer에 Architect 언급 검증 (현상 질문인 경우)
      const hasArchitectInfo = extractedArchitect.policies.length > 0 || extractedArchitect.thresholds.length > 0;
      
      if (isPhenomenon && hasArchitectInfo) {
        const architectMentioned = checkArchitectInMainAnswer(validatedResponse.main_answer, extractedArchitect);
        if (!architectMentioned) {
          console.log(`[⚠️ Architect Validation] main_answer lacks specific architect mention`);
          
          // 첫 번째 시도이고 재시도 가능하면 재생성 요청
          if (attempt < MAX_REGENERATION_ATTEMPTS) {
            console.log(`[🔄 Regeneration] Retrying with stronger architect emphasis...`);
            continue; // 다음 시도
          }
          
          // 마지막 시도면 main_answer에 구체적 Architect 정보 주입
          validatedResponse.main_answer = enhanceMainAnswerWithArchitect(
            validatedResponse.main_answer, 
            policyDetails,
            extractedArchitect
          );
        }
      }

      const criticQuality = analyzeSystemicCriticQuality(validatedResponse.perspectives);
      console.log(`[✅ One-Shot RAG] Generated. Volatility: ${validatedResponse.volatility}, Entity: ${validatedResponse.entity_info ? 'Yes' : 'No'}, Systemic Critic: ${criticQuality}`);

      return validatedResponse;
    } catch (error: any) {
      console.error(`[❌ One-Shot RAG] 생성 실패 (attempt ${attempt}):`, error);
      if (attempt === MAX_REGENERATION_ATTEMPTS) {
        throw new Error(`One-Shot RAG 생성 실패: ${error.message}`);
      }
    }
  }
  
  throw new Error('One-Shot RAG 생성 실패: 최대 재시도 횟수 초과');
}

/**
 * 🔍 검색 결과에서 추출된 구체적 아키텍트 정보
 */
interface ExtractedArchitect {
  policies: string[];      // Proposition 47, Bill SB-123 등
  thresholds: string[];    // $950, $1000 등
  years: string[];         // 2014, 1978 등
  authors: string[];       // George Gascón, Howard Jarvis 등
  mechanisms: string[];    // threshold, loophole 등
}

/**
 * 🔬 검색 컨텍스트에서 구체적 아키텍트 정보 추출
 */
function extractArchitectDetails(searchContext: string): ExtractedArchitect {
  const result: ExtractedArchitect = {
    policies: [],
    thresholds: [],
    years: [],
    authors: [],
    mechanisms: []
  };
  
  // 정책/법률 추출
  const policyMatches = searchContext.match(/proposition\s+\d+|bill\s+[A-Z0-9\-]+|(?:[A-Z][a-z]+\s+)+Act/gi) || [];
  result.policies = [...new Set(policyMatches.map(m => m.trim()))];
  
  // 금액 임계값 추출
  const thresholdMatches = searchContext.match(/\$\d{1,3}(?:,\d{3})*(?:\s*(?:threshold|limit))?/gi) || [];
  result.thresholds = [...new Set(thresholdMatches.map(m => m.trim()))];
  
  // 연도 추출 (2000년대만)
  const yearMatches = searchContext.match(/\b20\d{2}\b|\b19[789]\d\b/g) || [];
  result.years = [...new Set(yearMatches)].slice(0, 3); // 최대 3개
  
  // 저자/책임자 추출
  const authorMatches = searchContext.match(/(?:authored|proposed|sponsored|passed)\s+by\s+([A-Za-z\s]+?)(?:\.|,|$)/gi) || [];
  result.authors = authorMatches.map(m => m.replace(/(?:authored|proposed|sponsored|passed)\s+by\s+/i, '').trim())
    .filter(a => a.length > 2 && a.length < 50);
  
  // DA 추출
  const daMatches = searchContext.match(/(?:DA|District\s+Attorney)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/gi) || [];
  result.authors.push(...daMatches.map(m => m.trim()));
  result.authors = [...new Set(result.authors)].slice(0, 2);
  
  // 메커니즘 추출
  const mechanismKeywords = ['threshold', 'limit', 'loophole', 'exemption', 'misdemeanor', 'felony', 'prosecution'];
  result.mechanisms = mechanismKeywords.filter(kw => 
    searchContext.toLowerCase().includes(kw)
  );
  
  return result;
}

/**
 * 🔍 main_answer에 구체적 Architect(책임 주체) 언급 여부 확인
 * extractedArchitect의 정보가 main_answer에 포함되어 있는지 검증
 * 
 * 최고 엄격 조건 (Step 20 명세): 
 * - 정책명 필수 (Proposition 47, Bill X 등)
 * - 금액 임계값 필수 ($950 등) - 발견된 경우
 * - 단순 메커니즘 키워드만으로는 불충분
 */
function checkArchitectInMainAnswer(
  mainAnswer: string, 
  extractedArchitect: ExtractedArchitect
): boolean {
  const answerLower = mainAnswer.toLowerCase();
  
  // 1. 정책명 언급 확인 (WHAT policy - 필수)
  const hasPolicy = extractedArchitect.policies.some(p => answerLower.includes(p.toLowerCase()));
  
  // 2. 금액 임계값 언급 확인 (필수 - 발견된 경우)
  // 다양한 형식 지원: "$950", "950", "$950 threshold" 등
  const hasThreshold = extractedArchitect.thresholds.some(t => {
    // 원본 형식 검사 (예: "$950")
    const originalAmount = t.replace(/\s.*/, ''); // "$950 threshold" -> "$950"
    if (mainAnswer.includes(originalAmount)) return true;
    
    // 숫자만 추출하여 검사 (예: "950")
    const amountOnly = t.match(/\$?([\d,]+)/)?.[1] || '';
    if (amountOnly && mainAnswer.includes(amountOnly)) return true;
    
    // 쉼표 제거 후 검사 (예: "1,000" -> "1000")
    const amountNoComma = amountOnly.replace(/,/g, '');
    if (amountNoComma && amountNoComma !== amountOnly && mainAnswer.includes(amountNoComma)) return true;
    
    return false;
  });
  
  // 3. 저자 언급 확인 (보너스)
  const hasAuthor = extractedArchitect.authors.some(a => answerLower.includes(a.toLowerCase()));
  
  // 로깅
  console.log(`[🔍 Architect Check] STRICT validation (Step 20 spec):`);
  console.log(`  - Has Policy (REQUIRED): ${hasPolicy}`);
  console.log(`  - Has Threshold (REQUIRED if found): ${hasThreshold} (found: ${extractedArchitect.thresholds.length > 0})`);
  console.log(`  - Has Author (BONUS): ${hasAuthor}`);
  console.log(`  - Policies found: ${extractedArchitect.policies.join(', ') || 'none'}`);
  console.log(`  - Thresholds found: ${extractedArchitect.thresholds.join(', ') || 'none'}`);
  console.log(`  - Authors found: ${extractedArchitect.authors.join(', ') || 'none'}`);
  
  // 최고 엄격 조건:
  // - 정책명 필수
  // - 금액 임계값이 검색 결과에 있으면 반드시 언급해야 함
  const thresholdRequired = extractedArchitect.thresholds.length > 0;
  let passesStrictCheck: boolean;
  
  if (thresholdRequired) {
    // 정책 + 임계값 모두 필수
    passesStrictCheck = hasPolicy && hasThreshold;
  } else {
    // 임계값 없으면 정책 + (저자 OR 메커니즘) 필요
    const hasMechanism = extractedArchitect.mechanisms.some(m => answerLower.includes(m));
    passesStrictCheck = hasPolicy && (hasAuthor || hasMechanism);
  }
  
  console.log(`[🔍 Architect Check] Result: ${passesStrictCheck ? '✅ PASS' : '❌ FAIL'} (threshold required: ${thresholdRequired})`);
  
  return passesStrictCheck;
}

/**
 * 🛠️ main_answer에 구체적 Architect 정보 주입
 * policyDetails가 sparse해도 extractedArchitect에서 직접 구체적 정보 주입
 */
function enhanceMainAnswerWithArchitect(
  mainAnswer: string,
  policyDetails: { specificDialogue: string; foundPolicy: boolean },
  extractedArchitect?: ExtractedArchitect
): string {
  // extractedArchitect가 없거나 빈 경우 원본 반환
  if (!extractedArchitect) return mainAnswer;
  
  // extractedArchitect에서 직접 구체적 정보 구성 (policyDetails 의존 제거)
  const hasArchitectInfo = extractedArchitect.policies.length > 0 || 
                           extractedArchitect.thresholds.length > 0 ||
                           extractedArchitect.authors.length > 0;
                           
  if (!hasArchitectInfo) {
    console.log(`[🛠️ Enhance] No architect info available to inject`);
    return mainAnswer;
  }
  
  // 구체적인 아키텍트 정보 구성 (필수 요소 포함)
  const architectParts: string[] = [];
  
  // 1. 정책명 (필수 우선)
  if (extractedArchitect.policies.length > 0) {
    architectParts.push(`**${extractedArchitect.policies[0]}**`);
  }
  
  // 2. 연도
  if (extractedArchitect.years.length > 0) {
    architectParts.push(`passed in ${extractedArchitect.years[0]}`);
  }
  
  // 3. 저자/책임자
  if (extractedArchitect.authors.length > 0) {
    architectParts.push(`championed by **${extractedArchitect.authors[0]}**`);
  }
  
  // 4. 임계값 (핵심 메커니즘)
  if (extractedArchitect.thresholds.length > 0) {
    architectParts.push(`established the **${extractedArchitect.thresholds[0]} threshold**`);
  }
  
  // 5. 메커니즘 키워드
  if (extractedArchitect.mechanisms.length > 0) {
    const mechanismList = extractedArchitect.mechanisms.slice(0, 2).join('/');
    architectParts.push(`creating a ${mechanismList} system that enabled this situation`);
  }
  
  // 반드시 주입 (정보가 있으면)
  if (architectParts.length >= 1) {
    const architectNote = `\n\n**[The Architect]** ${architectParts.join(', ')}. This is the structural root cause—not surface-level political blame. Understanding WHO designed these rules and WHAT mechanism they established is essential.`;
    console.log(`[🛠️ Enhance] Injecting architect info: ${architectParts.length} parts`);
    return mainAnswer + architectNote;
  }
  
  return mainAnswer;
}

/**
 * 🔍 Systemic Critic 품질 레벨 검증
 * perspectives 배열에 구체적인 Systemic Critic 역할이 포함되어 있는지 확인
 * 
 * @returns 'SPECIFIC' - 구체적인 법률/정책/책임자 언급 있음
 * @returns 'GENERIC' - Systemic Critic 역할은 있으나 구체성 부족
 * @returns 'NONE' - Systemic Critic 없음
 */
function analyzeSystemicCriticQuality(perspectives: PerspectiveDialogue[]): 'SPECIFIC' | 'GENERIC' | 'NONE' {
  if (!perspectives || perspectives.length === 0) return 'NONE';
  
  const systemicCriticRoles = [
    'systemic critic', 'policy analyst', 'legal scholar', 
    'investigative journalist', 'structural analyst', 
    'policy expert', 'institutional critic', 'systems analyst'
  ];
  
  // 일반적인 시스템 키워드 (있으면 GENERIC)
  const genericKeywords = [
    'policy', 'regulation', 'structural', 'systemic', 'mechanism', 'system'
  ];
  
  // 구체적인 아키텍트 지표 (있으면 SPECIFIC) - 연도, 숫자, 고유명사 패턴
  const specificPatterns = [
    /proposition\s+\d+/i,           // Proposition 47, Proposition 13
    /\b(19|20)\d{2}\b/,             // 연도 (1978, 2014, 2024)
    /\$[\d,]+/,                     // 금액 ($950, $1,000)
    /bill\s+[A-Z0-9\-]+/i,          // Bill SB-123, Bill HR-1
    /act\s+of\s+(19|20)\d{2}/i,     // Act of 2014
    /authored\s+by/i,               // authored by [name]
    /passed\s+in\s+(19|20)\d{2}/i,  // passed in 2014
    /\bda\b.*\b[A-Z][a-z]+/i,       // DA Gascón
    /\b[A-Z][a-z]+\s+(Act|Bill|Law|Proposition)/i,  // Howard Jarvis Proposition
  ];
  
  let hasGenericCritic = false;
  let hasSpecificCritic = false;
  
  for (const p of perspectives) {
    const roleLower = (p.role || '').toLowerCase();
    const dialogueLower = (p.dialogue || '').toLowerCase();
    const dialogueOriginal = p.dialogue || '';
    
    const hasSystemicRole = systemicCriticRoles.some(r => roleLower.includes(r));
    const hasGenericKeywords = genericKeywords.filter(k => dialogueLower.includes(k)).length >= 2;
    
    // 구체성 패턴 검사 (원본 케이스 유지하여 고유명사 패턴 검사)
    const hasSpecificDetails = specificPatterns.some(pattern => pattern.test(dialogueOriginal));
    
    if (hasSystemicRole || hasGenericKeywords) {
      hasGenericCritic = true;
      
      if (hasSpecificDetails) {
        hasSpecificCritic = true;
        console.log(`[✅ Specific Systemic Critic Found] "${p.name}" mentions specific policy/year/amount`);
        break;
      }
    }
  }
  
  if (hasSpecificCritic) return 'SPECIFIC';
  if (hasGenericCritic) return 'GENERIC';
  return 'NONE';
}

/**
 * 🔍 현상/문제 질문 여부 판단
 * 사용자 질문이 구조적 원인을 요구하는 "왜/어떻게" 질문인지 확인
 */
function isPhenomenonQuestion(question: string): boolean {
  const phenomenonPatterns = [
    /why\s+(is|are|do|does|did|has|have)/i,
    /왜.*\?/,
    /어떻게.*\?/,
    /what\s+(caused|causes|is\s+causing|led\s+to)/i,
    /who\s+(is|are)\s+responsible/i,
    /누가.*책임/,
    /원인.*무엇/,
    /이유.*무엇/,
    /(rampant|epidemic|crisis|problem|issue|surge|increase|decline)/i,
  ];
  
  return phenomenonPatterns.some(pattern => pattern.test(question));
}

/**
 * 🛡️ Systemic Critic 검증 및 보강
 * 현상/문제 질문에 대해 구체적인 Systemic Critic 관점 보장
 */
function validateAndEnhanceSystemicCritic(
  response: UltimateResponse, 
  userQuestion: string,
  searchContext?: string
): UltimateResponse {
  if (!response.perspectives) {
    response.perspectives = [];
  }
  
  const quality = analyzeSystemicCriticQuality(response.perspectives);
  const isPhenomenon = isPhenomenonQuestion(userQuestion);
  
  console.log(`[🔍 Systemic Critic Analysis] Quality: ${quality}, Is Phenomenon Question: ${isPhenomenon}`);
  
  // SPECIFIC이면 그대로 반환
  if (quality === 'SPECIFIC') {
    console.log('[✅ Systemic Critic Validation] High-quality systemic critic found with specific policy details');
    return response;
  }
  
  // 현상 질문이 아니면 GENERIC도 허용
  if (!isPhenomenon && quality === 'GENERIC') {
    console.log('[✅ Systemic Critic Validation] Generic systemic critic acceptable for non-phenomenon question');
    return response;
  }
  
  // 현상 질문인데 구체성이 부족하면 → 검색 결과에서 힌트 추출하여 보강
  console.log('[⚠️ Systemic Critic Enhancement] Extracting specific details from search context...');
  
  // 검색 결과에서 구체적인 정책/법률 정보 추출 시도
  const extractedDetails = extractPolicyDetailsFromContext(searchContext || '', userQuestion);
  
  const enhancedSystemicCritic: PerspectiveDialogue = {
    name: "Policy Architecture Analyst",
    role: "Systemic Critic / Legislative Scholar",
    dialogue: extractedDetails.specificDialogue
  };
  
  // 기존 generic critic 교체 또는 추가
  if (quality === 'GENERIC') {
    // 가장 관련성 높은 generic critic을 찾아서 개선
    console.log('[🔄 Systemic Critic Upgrade] Upgrading generic critic with specific details');
  }
  
  response.perspectives.push(enhancedSystemicCritic);
  console.log(`[✅ Enhanced Systemic Critic Added] ${extractedDetails.foundPolicy ? 'Policy detected' : 'Framework question added'}`);
  
  return response;
}

/**
 * 🔬 검색 컨텍스트에서 구체적인 정책/법률 정보 추출
 */
function extractPolicyDetailsFromContext(
  searchContext: string, 
  userQuestion: string
): { specificDialogue: string; foundPolicy: boolean } {
  const contextLower = searchContext.toLowerCase();
  
  // 주요 정책/법률 패턴 매칭
  const policyPatterns = [
    { pattern: /proposition\s+(\d+)/gi, type: 'Proposition' },
    { pattern: /\$(\d{1,3}(?:,\d{3})*|\d+)\s*(threshold|limit)/gi, type: 'Threshold' },
    { pattern: /(bill|act|law)\s+([A-Z0-9\-]+)/gi, type: 'Legislation' },
    { pattern: /(19|20)(\d{2})/g, type: 'Year' },
    { pattern: /(authored|proposed|sponsored)\s+by\s+([A-Za-z\s]+)/gi, type: 'Author' },
    { pattern: /([A-Z][a-z]+\s+){1,2}(DA|District\s+Attorney)/gi, type: 'DA' },
  ];
  
  const foundDetails: string[] = [];
  let foundPolicy = false;
  
  for (const { pattern, type } of policyPatterns) {
    const matches = searchContext.match(pattern);
    if (matches && matches.length > 0) {
      foundPolicy = true;
      foundDetails.push(`${type}: ${matches.slice(0, 2).join(', ')}`);
    }
  }
  
  // 구체적인 정보를 발견한 경우
  if (foundPolicy && foundDetails.length >= 2) {
    return {
      specificDialogue: `This isn't about blaming any particular politician or administration. The structural issue lies in the specific policy architecture. Looking at the evidence: ${foundDetails.join('; ')}. These legislative decisions created the systemic conditions that make this phenomenon possible. To address the root cause, we need to examine who designed these rules and why they were implemented this way.`,
      foundPolicy: true
    };
  }
  
  // 구체적인 정보를 찾지 못한 경우 - 질문 기반 프레임워크 제시
  return {
    specificDialogue: `The key question isn't 'who to blame' but 'what system allows this?' For "${userQuestion.slice(0, 60)}...", we should investigate: (1) What specific law, regulation, or policy created these conditions? (2) When was it enacted and by whom? (3) What threshold, loophole, or mechanism does it establish? (4) Who advocated for this system and why? Surface-level political blame obscures these structural factors.`,
    foundPolicy: false
  };
}

/**
 * 🗃️ Entity Profile 업데이트/저장 (Upsert)
 * 
 * @param agentName 인물/조직 이름 (정규화됨)
 * @param entityInfo 인물 정보
 * @param volatility Volatility 레벨
 * @param source 정보 출처 (검색 쿼리)
 */
export async function upsertEntityProfile(
  agentName: string,
  entityInfo: EntityInfo,
  volatility: VolatilityLevel,
  source: string
): Promise<void> {
  try {
    const normalizedName = agentName.trim();
    
    const profileData: InsertEntityProfile = {
      agentName: normalizedName,
      bioSummary: entityInfo.summary,
      tags: entityInfo.tags,
      timelineData: entityInfo.timeline_data || null, // ✅ Structured timeline data
      volatility,
      source,
    };

    const now = new Date();

    // ✅ Preserve existing timeline_data if new data is null/undefined
    const updateSet: any = {
      bioSummary: profileData.bioSummary,
      tags: profileData.tags,
      volatility: profileData.volatility,
      source: profileData.source,
      lastUpdated: now,
    };
    
    // Only update timelineData if new data exists (prevent NULL overwrites)
    if (profileData.timelineData) {
      updateSet.timelineData = profileData.timelineData;
      console.log(`[✅ Timeline Data Extracted] ${normalizedName} - ${JSON.stringify(profileData.timelineData)}`);
    } else {
      console.warn(`[⚠️ Timeline Data Missing] LLM did not return timeline_data for ${normalizedName} - Preserving existing data`);
    }

    // Upsert: 있으면 업데이트, 없으면 삽입
    await db
      .insert(entityProfiles)
      .values(profileData)
      .onConflictDoUpdate({
        target: entityProfiles.agentName,
        set: updateSet,
      });

    console.log(`[💾 Entity DB] Upserted: ${normalizedName} (${volatility})`);
  } catch (error: any) {
    console.error('[❌ Entity DB] Upsert 실패:', error);
  }
}

/**
 * 🔍 Entity Profile 조회
 * 
 * @param agentName 인물/조직 이름
 * @returns Entity 정보 또는 null
 */
export async function getEntityProfile(agentName: string): Promise<string | null> {
  try {
    const normalizedName = agentName.trim();
    const result = await db
      .select()
      .from(entityProfiles)
      .where(eq(entityProfiles.agentName, normalizedName))
      .limit(1);

    if (result.length === 0) {
      console.log(`[🔍 Entity DB] Not found: ${normalizedName}`);
      return null;
    }

    const profile = result[0];
    
    // ✅ Backward Compatibility: Null check for timeline_data
    const timelineInfo = profile.timelineData 
      ? `\nTimeline: ${JSON.stringify(profile.timelineData)}`
      : '';
    
    const entityContext = `Name: ${profile.agentName}
Summary: ${profile.bioSummary}
Tags: ${JSON.stringify(profile.tags)}${timelineInfo}
Last Updated: ${profile.lastUpdated?.toISOString() || 'Unknown'}`;

    console.log(`[✅ Entity DB] Found: ${normalizedName}${profile.timelineData ? ' (with timeline data)' : ''}`);
    return entityContext;
  } catch (error: any) {
    console.error('[❌ Entity DB] 조회 실패:', error);
    return null;
  }
}

/**
 * 📅 Adaptive TTL 계산
 * 
 * @param volatility Volatility 레벨
 * @returns TTL (초 단위)
 */
export function calculateAdaptiveTTL(volatility: VolatilityLevel): number {
  switch (volatility) {
    case 'HIGH':
      return 6 * 60 * 60; // 6시간
    case 'MEDIUM':
      return 3 * 24 * 60 * 60; // 3일
    case 'LOW':
      return 14 * 24 * 60 * 60; // 14일
    default:
      return 7 * 24 * 60 * 60; // 기본값: 7일
  }
}
