/**
 * 🔬 Deep Research Service for Global Saga
 * 
 * AI가 웹 검색을 통해 이슈의 역사적 배경과 관련 인물을 자동 조사
 * - Google Custom Search API로 다각도 검색
 * - Gemini 2.0 Flash로 정보 구조화
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { executeCustomSearch } from '../search/searchClient';
import { logGeminiUsage } from '../utils/tokenLogger';

// ═══════════════════════════════════════════════════════════════════════════
// 📋 타입 정의
// ═══════════════════════════════════════════════════════════════════════════

export interface BackgroundStage {
  stageTitle: string;
  period: string;
  content: string;
}

export interface RelatedPersona {
  name: string;
  role: string;
  initialMessage: string;
}

export interface DeepResearchResult {
  backgroundContext: BackgroundStage[];
  relatedPersonas: RelatedPersona[];
  searchQueries: string[];
  totalSources: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// 🤖 Gemini 모델 초기화
// ═══════════════════════════════════════════════════════════════════════════

let genAI: GoogleGenerativeAI | null = null;

function getGenAI(): GoogleGenerativeAI | null {
  if (!genAI) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error('[ResearchService] GEMINI_API_KEY not found');
      return null;
    }
    genAI = new GoogleGenerativeAI(apiKey);
  }
  return genAI;
}

// ═══════════════════════════════════════════════════════════════════════════
// 🔍 Step 1: 다각도 검색 쿼리 생성
// ═══════════════════════════════════════════════════════════════════════════

async function generateSearchQueries(topic: string): Promise<string[]> {
  const ai = getGenAI();
  if (!ai) {
    return getDefaultQueries(topic);
  }

  try {
    const model = ai.getGenerativeModel({
      model: 'gemini-2.0-flash-lite',
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 300,
        responseMimeType: 'application/json',
      }
    });

    const prompt = `Given the news topic: "${topic}"

Generate 3 English search queries for deep research:
1. ROOT_CAUSE: Historical origins and background
2. TIMELINE: Key events and timeline
3. KEY_PLAYERS: Important figures and stakeholders

Return JSON:
{
  "queries": [
    {"type": "ROOT_CAUSE", "query": "..."},
    {"type": "TIMELINE", "query": "..."},
    {"type": "KEY_PLAYERS", "query": "..."}
  ]
}`;

    const requestStartTime = Date.now();
    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();
    
    // V404: Research Query Generation 로깅
    await logGeminiUsage({
      model: 'gemini-2.0-flash-lite',
      promptTokens: Math.ceil(prompt.length / 4),
      completionTokens: Math.ceil(text.length / 4),
      feature: 'research-query-generation',
      requestStartTime,
    }).catch(err => console.error('[V404] Research query generation logging failed:', err));
    console.log(`[V404] research-query-generation 로깅 완료`);
    
    const parsed = JSON.parse(text);

    if (parsed.queries && Array.isArray(parsed.queries)) {
      console.log('[ResearchService] Generated queries:', parsed.queries.map((q: any) => q.query));
      return parsed.queries.map((q: any) => q.query);
    }
  } catch (error) {
    console.error('[ResearchService] Query generation failed:', error);
  }

  return getDefaultQueries(topic);
}

function getDefaultQueries(topic: string): string[] {
  return [
    `${topic} origins history background cause`,
    `${topic} timeline key events chronology`,
    `${topic} key figures people involved stakeholders`
  ];
}

// ═══════════════════════════════════════════════════════════════════════════
// 🌐 Step 2: 병렬 웹 검색 실행
// ═══════════════════════════════════════════════════════════════════════════

interface SearchResults {
  rootCause: string[];
  timeline: string[];
  keyPlayers: string[];
}

async function executeParallelSearches(queries: string[]): Promise<SearchResults> {
  console.log('[ResearchService] Executing parallel searches...');
  
  const [rootCauseResults, timelineResults, keyPlayersResults] = await Promise.all([
    executeCustomSearch(queries[0] || '', 5, 'en'),
    executeCustomSearch(queries[1] || '', 5, 'en'),
    executeCustomSearch(queries[2] || '', 5, 'en'),
  ]);

  const extractSnippets = (results: any[]) => 
    results.map(r => `${r.title}: ${r.content || r.snippet || ''}`).filter(s => s.length > 10);

  const searchResults: SearchResults = {
    rootCause: extractSnippets(rootCauseResults),
    timeline: extractSnippets(timelineResults),
    keyPlayers: extractSnippets(keyPlayersResults),
  };

  const totalSources = rootCauseResults.length + timelineResults.length + keyPlayersResults.length;
  console.log(`[ResearchService] Found ${totalSources} sources total`);

  return searchResults;
}

// ═══════════════════════════════════════════════════════════════════════════
// 🧠 Step 3: LLM으로 정보 구조화
// ═══════════════════════════════════════════════════════════════════════════

async function structureResearchData(
  topic: string,
  searchResults: SearchResults
): Promise<{ backgroundContext: BackgroundStage[]; relatedPersonas: RelatedPersona[] }> {
  const ai = getGenAI();
  if (!ai) {
    return getDefaultStructure(topic);
  }

  try {
    const model = ai.getGenerativeModel({
      model: 'gemini-2.0-flash',
      generationConfig: {
        temperature: 0.5,
        maxOutputTokens: 2000,
        responseMimeType: 'application/json',
      }
    });

    const combinedSources = [
      '=== ROOT CAUSE & HISTORY ===',
      ...searchResults.rootCause,
      '',
      '=== TIMELINE & KEY EVENTS ===',
      ...searchResults.timeline,
      '',
      '=== KEY PLAYERS & STAKEHOLDERS ===',
      ...searchResults.keyPlayers,
    ].join('\n');

    const prompt = `You are a research analyst. Based on the following search results about "${topic}", create a structured analysis.

SEARCH RESULTS:
${combinedSources}

Create a JSON response with:

1. "backgroundContext": Array of exactly 4 historical stages, each with:
   - "stageTitle": Brief title with year/period (e.g., "1991: Civil War Begins")
   - "period": Time period (e.g., "1990s", "2000-2010", "Present")
   - "content": 2-3 sentence explanation in Korean (한국어로 작성)

2. "relatedPersonas": Array of exactly 3 key figures, each with:
   - "name": Full name in original language
   - "role": Their position/role
   - "initialMessage": A quote or statement representing their perspective (in Korean, 한국어로 작성, 1-2 sentences, speaking as if they are that person)

Important:
- Use ONLY information from the search results
- Write content and initialMessage in Korean (한국어)
- Make backgroundContext chronological
- Choose diverse perspectives for personas (e.g., government, opposition, affected community)

Return ONLY valid JSON.`;

    console.log('[ResearchService] Structuring data with LLM...');
    const requestStartTime = Date.now();
    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();
    
    // V404: Research Data Structuring 로깅
    await logGeminiUsage({
      model: 'gemini-2.0-flash',
      promptTokens: Math.ceil(prompt.length / 4),
      completionTokens: Math.ceil(text.length / 4),
      feature: 'research-data-structuring',
      requestStartTime,
    }).catch(err => console.error('[V404] Research data structuring logging failed:', err));
    console.log(`[V404] research-data-structuring 로깅 완료`);
    
    const parsed = JSON.parse(text);

    if (parsed.backgroundContext && parsed.relatedPersonas) {
      console.log(`[ResearchService] Structured: ${parsed.backgroundContext.length} stages, ${parsed.relatedPersonas.length} personas`);
      return {
        backgroundContext: parsed.backgroundContext.slice(0, 4),
        relatedPersonas: parsed.relatedPersonas.slice(0, 3),
      };
    }
  } catch (error) {
    console.error('[ResearchService] Structure generation failed:', error);
  }

  return getDefaultStructure(topic);
}

function getDefaultStructure(topic: string): { backgroundContext: BackgroundStage[]; relatedPersonas: RelatedPersona[] } {
  return {
    backgroundContext: [
      {
        stageTitle: '배경 조사 중',
        period: 'N/A',
        content: `"${topic}"에 대한 역사적 배경을 조사하지 못했습니다.`
      }
    ],
    relatedPersonas: [
      {
        name: '관련 인물',
        role: '조사 필요',
        initialMessage: '이 이슈에 대한 입장을 조사 중입니다.'
      }
    ]
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// 🚀 메인 함수: performDeepResearch
// ═══════════════════════════════════════════════════════════════════════════

export async function performDeepResearch(topic: string): Promise<DeepResearchResult> {
  console.log(`\n${'═'.repeat(60)}`);
  console.log(`[🔬 ResearchService] Starting deep research for: "${topic}"`);
  console.log(`${'═'.repeat(60)}`);

  const startTime = Date.now();

  // Step 1: 검색 쿼리 생성
  const queries = await generateSearchQueries(topic);

  // Step 2: 병렬 검색 실행
  const searchResults = await executeParallelSearches(queries);
  const totalSources = searchResults.rootCause.length + 
                       searchResults.timeline.length + 
                       searchResults.keyPlayers.length;

  // Step 3: LLM으로 구조화
  const { backgroundContext, relatedPersonas } = await structureResearchData(topic, searchResults);

  const elapsed = Date.now() - startTime;
  console.log(`[🔬 ResearchService] Completed in ${elapsed}ms`);
  console.log(`${'═'.repeat(60)}\n`);

  return {
    backgroundContext,
    relatedPersonas,
    searchQueries: queries,
    totalSources,
  };
}
