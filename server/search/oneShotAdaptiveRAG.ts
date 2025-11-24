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

  const systemPrompt = `You are an expert analyst engine. Your goal is to generate a persona-based answer, diverse perspectives, and entity profile data in ONE pass.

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

**Step 2: Content Generation**

Generate ALL of the following in a single JSON response:

1. **main_answer**: A first-person persona-based response from ${agentName}'s perspective.
   - DO NOT use "Candidate" unless actively running for office.
   - Use dynamic honorifics: "President", "CEO", "Former President", etc.
   - Speak naturally as if ${agentName} is directly answering.

2. **perspectives**: Array of 3-4 opposing/supporting viewpoints.
   - Each perspective should be a dialogue snippet from a different person.
   - Include their name, role, and a direct quote/rebuttal.
   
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
  "reasoning": "Your thought process about the query, dates, and disambiguation...",
  "main_answer": "${agentName}'s first-person response...",
  "perspectives": [
    { "name": "Person Name", "role": "Their Role", "dialogue": "Direct quote or rebuttal..." }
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

  try {
    console.log(`[🧠 One-Shot RAG] Generating for ${agentName}: "${userQuestion.slice(0, 50)}..."`);
    
    const result = await model.generateContent([systemPrompt, userPrompt]);

    const responseText = result.response.text();
    const response = JSON.parse(responseText) as UltimateResponse;

    console.log(`[✅ One-Shot RAG] Generated. Volatility: ${response.volatility}, Entity: ${response.entity_info ? 'Yes' : 'No'}`);

    return response;
  } catch (error: any) {
    console.error('[❌ One-Shot RAG] 생성 실패:', error);
    throw new Error(`One-Shot RAG 생성 실패: ${error.message}`);
  }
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
