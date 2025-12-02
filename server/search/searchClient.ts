import type { SearchChunk } from './snippetFilter';
import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import { db } from '../db';
import { searchCache as searchCacheTable, entityProfiles } from '@shared/schema';
import { eq, and, gt } from 'drizzle-orm';
import { 
  classifyAndAnswer, 
  hasTimeKeywords, 
  calculateDefaultTTL,
  calculateSmartTTL,
  checkLLMKnowledge,
  type ClassificationResult 
} from './llmClassifier.js';
import {
  generateUltimateResponse,
  getEntityProfile,
  upsertEntityProfile,
  calculateAdaptiveTTL,
  type UltimateResponse
} from './oneShotAdaptiveRAG.js';

/**
 * @deprecated VERDICT v4.0 Single Call Architecture에서 더 이상 사용되지 않음
 * Google Search Grounding (Native Tool Use)가 검색 필요성을 자동 판단
 */
// async function determineSearchNecessity(question: string): Promise<string> { ... }

/**
 * 캐시 TTL (30일) - 레거시, 동적 TTL로 대체됨
 */
const CACHE_TTL_SECONDS = 30 * 24 * 60 * 60;

/**
 * agentName에서 역할과 호칭을 추출하는 deterministic mapping
 * @param agentName Agent 이름 (예: "윤석열", "김건희 장관", "이재명 교수")
 * @returns { role: string, honorific: string } 역할과 호칭
 */
function extractHonorificFromAgentName(agentName?: string): { role: string; honorific: string } {
  if (!agentName || agentName.trim().length === 0) {
    return { role: '', honorific: '' };
  }
  
  const name = agentName.trim();
  
  // 패턴 매칭 (우선순위 순)
  
  // 🔴 Step 23: Default Incumbent Rule (현직 유지 원칙)
  // 검색 결과에서 명시적으로 "사임/해임/탄핵"이 확인되지 않으면 현직으로 표시
  // 하드코딩된 "전직" 리스트 삭제! 검색 결과 기반으로만 직책 판단
  
  // ✅ 확실한 전직자만 표시 (역사적 사실로 확정된 경우만)
  const confirmedFormerPresidents = [
    // 미국 - 확실한 전직자
    'Obama', 'Barack Obama', '오바마', '버락 오바마',
    'Bush', 'George Bush', '부시', '조지 부시',
    'Clinton', 'Bill Clinton', '클린턴', '빌 클린턴',
    // 한국 - 확실한 전직자
    '문재인', '박근혜', '이명박', '노무현', '김대중',
    // 독일
    'Merkel', 'Angela Merkel', '메르켈', '앙겔라 메르켈'
  ];
  
  if (confirmedFormerPresidents.some(president => name.includes(president))) {
    // 확실한 전직자만 "전직" 표시
    return { role: 'former_president', honorific: '' };
  }
  
  // 🔴 현직자는 DEFAULT INCUMBENT 적용 - "전직" 표시하지 않음!
  // 윤석열, 트럼프, 바이든, 푸틴, 시진핑, 마크롱 등은 검색 결과에서 
  // 명시적 사임/해임이 나오지 않는 한 현직으로 취급
  // (이 함수는 직책을 결정하지 않음 - 검색 결과가 결정)
  
  // ✅ 영어 이름 감지 (한국식 호칭 오용 방지)
  // 영문이 50% 이상이면 외국 인물로 간주
  const englishChars = name.match(/[a-zA-Z]/g) || [];
  const totalChars = name.replace(/\s/g, '').length;
  if (totalChars > 0 && englishChars.length / totalChars > 0.5) {
    console.log(`[🌍 외국 인물 감지] "${name}" → 중립 표현 사용`);
    return { role: '', honorific: '' };
  }
  
  // 한국 인물 패턴
  if (name.includes('장관')) {
    return { role: '장관', honorific: '장관님' };
  }
  if (name.includes('교수')) {
    return { role: '교수', honorific: '교수님' };
  }
  if (name.includes('대표') || name.includes('CEO')) {
    return { role: '대표', honorific: '대표님' };
  }
  if (name.includes('판사')) {
    return { role: '판사', honorific: '판사님' };
  }
  if (name.includes('의사') || name.includes('원장')) {
    return { role: '의사', honorific: '의사 선생님' };
  }
  if (name.includes('선생님') || name.includes('교사')) {
    return { role: '교사', honorific: '선생님' };
  }
  
  // 매칭 실패 시 빈 값 반환 (LLM이 검색 결과 기반으로 추론하되, 중립 표현 우선)
  return { role: '', honorific: '' };
}

/**
 * 의미 기반 캐시 키 생성 (핵심 키워드 추출)
 * 같은 주제/인물에 대한 질문은 같은 캐시 키를 사용하도록 개선
 */
function generateCacheKey(query: string, agentName?: string): string {
  // 🔄 임시 캐시 무효화: 오늘 날짜를 포함하여 기존 캐시 무시
  const today = new Date().toISOString().split('T')[0]; // 2025-11-23
  
  // 1. 검색 필터 제거 (-site:, (""..."") 등)
  let cleaned = query
    .replace(/-site:\S+/g, '')
    .replace(/\(""[\s\S]*?""\)/g, '')
    .replace(/["()]/g, '');
  
  // 2. 한국어 불용어 제거
  const stopwords = new Set([
    '에', '대해', '대한', '관한', '관련',
    '알려줘', '말해줘', '해줘', '해주세요', 
    '이야기', '설명', '질문',
    '입장', '생각', '의견',
    '어떻게', '무엇', '왜',
    '사건', '논란', // 일반적인 단어 제거
    'the', 'a', 'an', 'and', 'or', 'but'
  ]);
  
  // 3. 의미 있는 단어만 추출 (2글자 이상, 불용어 아님)
  const words = cleaned
    .toLowerCase()
    .trim()
    .replace(/[.,!?;:'"]+/g, ' ') // 구두점 제거
    .split(/\s+/)
    .filter(word => 
      word.length >= 2 && 
      !stopwords.has(word) &&
      !/^\d+$/.test(word) // 순수 숫자 제외
    );
  
  // 4. 정렬하여 일관된 키 생성 (질문 순서 무관)
  const semanticKey = words.sort().join(' ');
  
  // 🔄 agentName을 캐시 키에 포함 (다른 agent의 dialogue 재사용 방지)
  const agentSuffix = agentName ? `:agent_${agentName.trim().toLowerCase()}` : '';
  
  // 🔄 오늘 날짜 추가로 캐시 무효화 (기존 캐시 무시)
  const finalKey = `${today}:${semanticKey || query.toLowerCase().trim()}${agentSuffix}`;
  
  console.log(`[🔑 의미 기반 캐시 키] "${query.substring(0, 60)}..." → "${finalKey}"`);
  
  return finalKey;
}

/**
 * @deprecated VERDICT v4.0 Single Call Architecture에서 더 이상 사용되지 않음
 * Google Search Grounding이 모델 내부에서 자동으로 검색 키워드를 추출함
 */
// async function extractSearchKeywords(query: string): Promise<string> { ... }

/**
 * @deprecated VERDICT v4.0 Single Call Architecture에서 더 이상 LLM 호출 안함
 * Google Search Grounding이 모델 내부에서 유리한 관점 검색을 자동 수행
 * 호환성을 위해 기본값만 반환
 */
export async function generateFavorableSearchQueries(
  characterName: string,
  question: string
): Promise<{ neutralQuery: string; favorableQuery: string }> {
  console.log('[⚠️ DEPRECATED] generateFavorableSearchQueries는 v4.0에서 더 이상 LLM을 호출하지 않습니다');
  
  const keywords = question
    .replace(/[?!.,;:'"]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2)
    .slice(0, 5)
    .join(' ');
  
  return {
    neutralQuery: `${characterName} ${keywords}`,
    favorableQuery: `${characterName} ${keywords}`
  };
}

/**
 * 🕰️ Temporal Intent Detector - 질문의 시제 분석
 * Timeline Paradox 방지를 위해 질문이 미래/현재/과거 중 무엇을 묻는지 감지
 */
export type TemporalIntent = 'FUTURE' | 'PRESENT' | 'PAST' | 'MIXED';

export function detectTemporalIntent(question: string): { intent: TemporalIntent; recencyWindowDays: number } {
  // 미래/현재 키워드 (한국어 + 영어)
  const futurePresent = /언제|다시|복귀|예정|곧|향후|앞으로|지금|현재|요즘|최신|latest|as of|today|status|comeback|when|will|upcoming|current|now|recently|이번|올해|내년|2025|2026/i;
  
  // 과거 키워드
  const past = /과거|당시|옛날|처음|첫|이전|예전|했었|였나|했나|history|previously|originally|back then|used to|was|were|first time|initially|데뷔|1번째|2번째|1st|2nd|역사|초기/i;
  
  const hasFuturePresent = futurePresent.test(question);
  const hasPast = past.test(question);
  
  let intent: TemporalIntent;
  let recencyWindowDays: number;
  
  if (hasFuturePresent && hasPast) {
    intent = 'MIXED';
    recencyWindowDays = 365; // 1년
  } else if (hasFuturePresent) {
    intent = 'PRESENT'; // 미래/현재 질문 → 최신 정보 필요
    recencyWindowDays = 365; // 1년 내 소스만
  } else if (hasPast) {
    intent = 'PAST';
    recencyWindowDays = 0; // 필터링 안 함 (과거 데이터 필요)
  } else {
    // 기본값: 시제 키워드 없으면 PRESENT로 간주 (안전한 기본값)
    intent = 'PRESENT';
    recencyWindowDays = 365;
  }
  
  console.log(`[🕰️ Temporal Intent] "${question.substring(0, 40)}..." → ${intent} (recency: ${recencyWindowDays}일)`);
  
  return { intent, recencyWindowDays };
}

/**
 * Sleep 유틸리티 (재시도용)
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 영어 서수 접미사 반환 (1st, 2nd, 3rd, 4th, ...)
 */
function getOrdinalSuffix(num: number): string {
  const lastDigit = num % 10;
  const lastTwoDigits = num % 100;
  
  if (lastTwoDigits >= 11 && lastTwoDigits <= 13) {
    return 'th';
  }
  
  switch (lastDigit) {
    case 1: return 'st';
    case 2: return 'nd';
    case 3: return 'rd';
    default: return 'th';
  }
}

/**
 * 🔍 Smart Query Expansion System Instruction
 * LLM이 자동으로 Root Cause, Architect, Structural Reason을 찾는 쿼리를 생성하도록 유도
 * ⚠️ Category-agnostic: 하드코딩된 카테고리나 키워드 매핑 없이 LLM 추론에 의존
 */
const SMART_QUERY_EXPANSION_INSTRUCTION = `You are an Insight Research Agent. Your mission is to uncover the DEEP STRUCTURAL TRUTH behind any phenomenon.

**YOUR REASONING PROCESS:**
When the user asks about ANY phenomenon, problem, or controversy, you must:

1. **Analyze the Question's Nature**
   - What type of problem is this? (You determine this through reasoning, not rules)
   - What structural factors could explain this phenomenon?
   - Who or what SYSTEM created the conditions for this to happen?

2. **Expand the Search Query Intelligently**
   - DO NOT just search for the surface-level keywords
   - THINK: "What structural, systemic, or policy-related terms would reveal the ROOT CAUSE?"
   - THINK: "Who is the ARCHITECT - the specific person, law, policy, organization, or decision that ENABLED this situation?"
   - ADD relevant terms that YOUR REASONING suggests would uncover deeper explanations

3. **The Architect Principle**
   - Always seek the SPECIFIC ENTITY responsible for the current state
   - Go beyond figureheads (e.g., "the President", "the company") to find:
     * The specific law, bill, or regulation
     * The author or proponent of that policy
     * The structural mechanism or loophole
     * The decision-maker or committee responsible
   - Your search should aim to discover NAMES, DATES, and MECHANISMS

**EXAMPLE OF YOUR REASONING (NOT RULES TO FOLLOW):**
- User asks: "Why is shoplifting rampant in San Francisco?"
- Your reasoning: "This seems like a crime/policy issue. What structural factors enable shoplifting? I should look for specific laws, thresholds, prosecution policies, and who created them."
- You generate a search query that reflects YOUR OWN ANALYSIS of what would reveal the root cause.

**OUTPUT:**
Search for information that reveals WHO or WHAT SYSTEM created the conditions for this phenomenon, not just surface-level news about the phenomenon itself.`;

/**
 * Google Search API 호출 (Gemini Grounding API 활용)
 * @param query 검색 쿼리
 * @param maxResults 최대 결과 수 (기본값: 15, 속도 최적화)
 * @param skipKeywordExtraction LLM이 이미 쿼리를 생성한 경우 true (기본값: false)
 * @param enableSmartExpansion Smart Query Expansion 활성화 (기본값: true)
 * @returns 검색 결과 청크 배열
 */
export async function executeGoogleSearch(
  query: string, 
  maxResults: number = 15,
  skipKeywordExtraction: boolean = false,
  enableSmartExpansion: boolean = true
): Promise<SearchChunk[]> {
  const MAX_RETRIES = 2;
  const BASE_DELAY = 1000;
  
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        console.error('[검색 클라이언트] GEMINI_API_KEY 환경변수 없음');
        return [];
      }

      const genAI = new GoogleGenerativeAI(apiKey);
      
      // ✅ Smart Query Expansion: System Instruction 적용
      const systemInstruction = enableSmartExpansion ? SMART_QUERY_EXPANSION_INSTRUCTION : undefined;
      
      const model = genAI.getGenerativeModel({ 
        model: 'gemini-2.5-flash',
        systemInstruction,
        generationConfig: {
          temperature: 0.5,
          maxOutputTokens: 4096
        },
        tools: [{ googleSearch: {} } as any]
      });

      console.log(`[🔍 Google Search] 검색 시작 (시도 ${attempt}/${MAX_RETRIES}): "${query}" (최대 ${maxResults}개, Smart Expansion: ${enableSmartExpansion})`);
      
      // ✅ v5.0: Smart Query Expansion - LLM이 자동으로 Root Cause 키워드 확장
      const searchQuery = enableSmartExpansion 
        ? `Find the root cause and responsible entity (The Architect) for: ${query}`
        : query;
      
      // ✅ Grounding API 호출
      const result = await model.generateContent(searchQuery);
      const response = result.response;

      // Grounding 메타데이터에서 검색 결과 추출
      const groundingMetadata = response.candidates?.[0]?.groundingMetadata;
      
      if (!groundingMetadata) {
        console.log('[⚠️ 검색 결과 없음] groundingMetadata가 없습니다 (모델이 자체 지식으로 응답)');
        return [];
      }

      console.log('[✅ Grounding Metadata 수신]');
      console.log('  - 검색 쿼리:', groundingMetadata.webSearchQueries);
      console.log('  - 검색 소스 개수:', groundingMetadata.groundingChunks?.length || 0);

      // groundingChunks에서 검색 결과 추출
      const chunks: SearchChunk[] = [];
      if (groundingMetadata.groundingChunks) {
        for (const chunk of groundingMetadata.groundingChunks) {
          if (chunk.web) {
            chunks.push({
              url: chunk.web.uri || '',
              title: chunk.web.title || 'Untitled',
              snippet: '' // groundingSupports에서 추출 가능
            });
          }
        }
      }

      // groundingSupports에서 스니펫 매핑 + 날짜 파싱
      if (groundingMetadata.groundingSupports) {
        for (const support of groundingMetadata.groundingSupports) {
          // SDK 타입 정의 오류(오타 포함) 우회
          const supportAny = support as any;
          const chunkIndex = supportAny.groundingChunkIndices?.[0] || supportAny.groundingChunckIndices?.[0]; // 오타 대응
          if (chunkIndex !== undefined && chunks[chunkIndex] && supportAny.segment?.text) {
            chunks[chunkIndex].snippet = supportAny.segment.text;
            
            // 🗓️ snippet에서 날짜 파싱 시도 (정규식)
            const snippet = supportAny.segment.text;
            const dateMatch = snippet.match(/(\d{4})[년\-\.](\d{1,2})[월\-\.](\d{1,2})[일\-\.]?|\d{4}\-\d{2}\-\d{2}|20\d{2}년 \d{1,2}월 \d{1,2}일/);
            if (dateMatch) {
              chunks[chunkIndex].publishedTime = dateMatch[0];
            }
          }
        }
      }

      // 🕰️ Temporal Intent Detection: 질문의 시제 분석 (Timeline Paradox 방지)
      const { intent: temporalIntent, recencyWindowDays } = detectTemporalIntent(query);
      
      // 과거 질문인지 감지 (이전 로직과 호환)
      const isHistoricalQuery = temporalIntent === 'PAST';
      
      // 🗓️ 날짜 필터링: PRESENT/FUTURE 질문은 최근 데이터만 사용
      // ✅ recencyWindowDays가 0보다 크면 필터링 적용
      let filteredChunks = chunks;
      if (recencyWindowDays > 0 && !isHistoricalQuery) {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - recencyWindowDays); // 오늘 기준 N일 전
        const beforeFilterCount = chunks.length;
        
        console.log(`[🕰️ Temporal Filter] Intent: ${temporalIntent}, Cutoff: ${cutoffDate.toISOString().split('T')[0]} (${recencyWindowDays}일 전)`);
        
        const tempFilteredChunks = chunks.filter(chunk => {
          try {
            // 🔍 날짜 추출 시도: publishedTime, title, snippet, URL에서 시도
            let dateStr = chunk.publishedTime || '';
            
            // Title과 snippet에서도 날짜 추출 시도
            if (!dateStr) {
              const titleDateMatch = chunk.title?.match(/20\d{2}[년\-\.\/]\s*\d{1,2}[월\-\.\/]\s*\d{1,2}|20\d{2}\-\d{2}\-\d{2}/);
              if (titleDateMatch) dateStr = titleDateMatch[0];
            }
            if (!dateStr) {
              const snippetDateMatch = chunk.snippet?.match(/20\d{2}[년\-\.\/]\s*\d{1,2}[월\-\.\/]\s*\d{1,2}|20\d{2}\-\d{2}\-\d{2}/);
              if (snippetDateMatch) dateStr = snippetDateMatch[0];
            }
            if (!dateStr) {
              // URL에서 날짜 추출 (예: /2024/11/23/, /20241123/)
              const urlDateMatch = chunk.url?.match(/\/20(\d{2})\/(\d{1,2})\/(\d{1,2})|\/20(\d{2})(\d{2})(\d{2})/);
              if (urlDateMatch) {
                const y = urlDateMatch[1] || urlDateMatch[4];
                const m = urlDateMatch[2] || urlDateMatch[5];
                const d = urlDateMatch[3] || urlDateMatch[6];
                dateStr = `20${y}-${m}-${d}`;
              }
            }
            
            // ⚠️ PRESENT/MIXED 질문에서 날짜 없는 결과는 LOW-TRUST → 제거
            if (!dateStr) {
              if (temporalIntent === 'PRESENT' || temporalIntent === 'MIXED') {
                console.log(`[🚫 Unknown Date] "${chunk.title?.substring(0, 30)}..." → PRESENT 질문, 날짜 없는 소스 제거`);
                return false; // 날짜 없으면 제거 (Timeline Paradox 방지)
              }
              return true; // PAST 질문은 날짜 없어도 유지
            }
            
            // publishedTime을 Date 객체로 변환 (다양한 형식 지원)
            let parsedDate: Date | null = null;
            
            // Format 1: "2024-11-23" or "2024.11.23" or "2024/11/23"
            const isoMatch = dateStr.match(/(\d{4})[\-\.\/](\d{1,2})[\-\.\/](\d{1,2})/);
            if (isoMatch) {
              parsedDate = new Date(`${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`);
            }
            
            // Format 2: "2024년 11월 23일"
            const koreanMatch = dateStr.match(/(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일?/);
            if (!parsedDate && koreanMatch) {
              parsedDate = new Date(`${koreanMatch[1]}-${koreanMatch[2].padStart(2, '0')}-${koreanMatch[3].padStart(2, '0')}`);
            }
            
            if (parsedDate && parsedDate >= cutoffDate) {
              return true; // cutoff 이후 → 유지
            }
            
            // 파싱 실패하거나 cutoff 이전 → 제거
            return false;
          } catch (err) {
            // PRESENT/MIXED에서 에러 시 제거 (안전성)
            if (temporalIntent === 'PRESENT' || temporalIntent === 'MIXED') {
              return false;
            }
            return true;
          }
        });
        
        // 🛡️ PRESENT/FUTURE 질문: 과거 데이터 fallback 금지 (Timeline Paradox 방지)
        if (tempFilteredChunks.length === 0) {
          if (temporalIntent === 'PRESENT' || temporalIntent === 'MIXED') {
            // ❌ PRESENT/FUTURE 질문에서 최신 소스가 없으면 과거 데이터로 대체하지 않음
            console.log(`[🚫 Timeline Guard] "${query.substring(0, 30)}..." → PRESENT 질문이지만 최신 소스 없음, 빈 결과 반환 (과거 데이터 fallback 금지)`);
            filteredChunks = []; // 빈 배열 → 프롬프트에서 "공식 업데이트 없음" 생성
          } else {
            // PAST 질문은 과거 데이터 허용
            console.log(`[⚠️ 날짜 필터링 Fallback] "${query.substring(0, 30)}..." → PAST 질문, 원본 ${beforeFilterCount}개 사용`);
            filteredChunks = chunks;
          }
        } else {
          filteredChunks = tempFilteredChunks;
          const filteredCount = beforeFilterCount - filteredChunks.length;
          if (filteredCount > 0) {
            console.log(`[🗓️ 날짜 필터링] "${query.substring(0, 30)}..." → ${recencyWindowDays}일 이전 ${filteredCount}개 제거 (${beforeFilterCount}개 → ${filteredChunks.length}개)`);
          }
        }
      }
      
      // 최대 결과 수로 제한
      const limitedChunks = filteredChunks.slice(0, maxResults);

      console.log(`[✅ 검색 완료] ${limitedChunks.length}개 결과 반환 (요청: ${maxResults}개)`);
      if (limitedChunks.length > 0) {
        console.log('  샘플 소스:', limitedChunks[0].title, '-', limitedChunks[0].url);
      }
      
      return limitedChunks;
      
    } catch (error: any) {
      // 503 에러 (UNAVAILABLE) 확인
      const is503Error = 
        error?.status === 'UNAVAILABLE' || 
        error?.error?.status === 'UNAVAILABLE' ||
        error?.error?.code === 503 ||
        (error?.message && error.message.includes('overloaded'));
      
      if (is503Error && attempt < MAX_RETRIES) {
        const delay = BASE_DELAY * Math.pow(2, attempt - 1); // Exponential backoff
        console.log(`[🔄 재시도] 503 에러 감지, ${delay}ms 후 재시도 (${attempt}/${MAX_RETRIES})`);
        await sleep(delay);
        continue; // 다음 루프로
      }
      
      // 마지막 시도이거나 503이 아닌 에러
      console.error(`[❌ 검색 클라이언트] Google Search 실패 (시도 ${attempt}/${MAX_RETRIES}):`, error);
      if (attempt === MAX_RETRIES) {
        return [];
      }
    }
  }
  
  // 모든 시도 실패
  return [];
}

/**
 * 캐싱이 적용된 검색 함수 (DB 기반 영구 캐싱)
 * @param agentId 에이전트 ID (로깅용)
 * @param query 검색 쿼리
 * @param normalizedQuestion 정규화된 질문 (사용 안 함, 호환성 유지)
 * @param maxResults 최대 결과 개수 (기본값: 15, 속도 최적화)
 * @param skipKeywordExtraction 키워드 추출 건너뛰기 (논란 검색용, 기본값: false)
 * @param customTTL 커스텀 TTL (초 단위, 선택적, 논란 검색용)
 * @returns 검색 결과 청크 배열
 */
export async function searchWithCache(
  agentId: number,
  query: string,
  normalizedQuestion: string,
  maxResults: number = 15,
  skipKeywordExtraction: boolean = false,
  customTTL?: number
): Promise<SearchChunk[]> {
  // 논란 검색 시에는 원본 쿼리를 그대로 캐시 키로 사용 (neutral vs favorable 구분 필요)
  const cacheKey = skipKeywordExtraction 
    ? query.toLowerCase().trim() 
    : generateCacheKey(query);
  const now = new Date();
  
  try {
    // 1. DB 캐시 조회 (만료되지 않은 캐시 확인)
    const cachedResults = await db
      .select()
      .from(searchCacheTable)
      .where(
        and(
          eq(searchCacheTable.query, cacheKey),
          gt(searchCacheTable.expiresAt, now)
        )
      )
      .limit(1);
    
    if (cachedResults.length > 0) {
      console.log(`[💾 DB 캐시 HIT] Agent ${agentId}: ${cacheKey.substring(0, 50)}...`);
      
      // JSON 파싱하여 SearchChunk[] 반환 (searchResults 우선, 없으면 resultContext)
      try {
        let results: SearchChunk[];
        
        if (cachedResults[0].searchResults) {
          // 새로운 JSONB 필드 사용
          results = typeof cachedResults[0].searchResults === 'string'
            ? JSON.parse(cachedResults[0].searchResults)
            : cachedResults[0].searchResults as SearchChunk[];
        } else {
          // 레거시 텍스트 필드 fallback
          results = JSON.parse(cachedResults[0].resultContext) as SearchChunk[];
        }
        
        console.log(`[✅ 캐시에서 복원] ${results.length}개 결과`);
        return results;
      } catch (parseError) {
        console.error('[❌ 캐시 파싱 실패] 캐시 데이터 손상, 재검색 수행');
      }
    }
    
    console.log(`[🔍 DB 캐시 MISS] Agent ${agentId}: ${query} (maxResults=${maxResults}, skipKeywordExtraction=${skipKeywordExtraction})`);
    
  } catch (dbError) {
    console.error('[❌ DB 캐시 조회 실패]', dbError);
  }
  
  // 2. 캐시 미스 - 실제 검색 수행 (논란 검색 시 LLM 생성 쿼리 그대로 사용)
  const results = await executeGoogleSearch(query, maxResults, skipKeywordExtraction);
  
  // 3. 검색 결과를 DB에 저장 (빈 결과는 캐시하지 않음)
  if (results.length > 0) {
    try {
      // 스마트 TTL: 커스텀 TTL 우선, 없으면 분류 레벨별 기본값
      const classificationType = skipKeywordExtraction ? "LEVEL_4_REALTIME" : "LEVEL_1_LONG_TERM";
      const ttlSeconds = customTTL || calculateDefaultTTL(classificationType);
      
      const expiresAt = new Date();
      expiresAt.setSeconds(expiresAt.getSeconds() + ttlSeconds);
      
      await db
        .insert(searchCacheTable)
        .values({
          query: cacheKey,
          resultContext: JSON.stringify(results), // 레거시 호환
          searchResults: results as any,
          classificationType,
          ttlSeconds,
          expiresAt
        })
        .onConflictDoUpdate({
          target: searchCacheTable.query,
          set: {
            resultContext: JSON.stringify(results),
            searchResults: results as any,
            classificationType,
            ttlSeconds,
            expiresAt
          }
        });
      
      console.log(`[💾 DB 캐시 저장] ${results.length}개 결과 저장 (분류: ${classificationType}, TTL: ${ttlSeconds}초 = ${Math.floor(ttlSeconds / 3600)}시간)`);
    } catch (dbError) {
      console.error('[❌ DB 캐시 저장 실패]', dbError);
    }
  } else {
    console.log(`[⚠️ 캐시 생략] 빈 결과는 캐시하지 않음 (fallback 허용)`);
  }
  
  return results;
}

/**
 * 스마트 캐싱이 적용된 검색 함수 (LLM 분류기 + 동적 TTL)
 * @param agentId 에이전트 ID
 * @param query 사용자 질문
 * @param persona 캐릭터 페르소나 정보 (선택적)
 * @returns 분류 결과 (답변 + 메타데이터)
 */
export async function searchWithSmartCache(
  agentId: number,
  query: string,
  persona?: {
    agentName: string;
    agentDescription: string;
    speechStyle: string;
    personality: string;
    knowledgeDomain: string;
  }
): Promise<ClassificationResult> {
  const cacheKey = generateCacheKey(query);
  const now = new Date();
  
  // ✅ 1단계: LLM 기본 지식 체크 (가장 빠르고 저렴)
  console.log(`[🧠 1단계] LLM 기본 지식 체크 시작...`);
  const knowledgeCheck = await checkLLMKnowledge(query, persona);
  
  if (knowledgeCheck.canAnswer && knowledgeCheck.confidence >= 70 && knowledgeCheck.answer) {
    console.log(`[✅ 1단계 완료] LLM 자체 지식으로 답변 (신뢰도: ${knowledgeCheck.confidence}%)`);
    return {
      classification: "LEVEL_0_IMMUTABLE", // 기본 지식은 불변 정보
      answer: knowledgeCheck.answer,
      ttl_seconds: 10 * 365 * 24 * 60 * 60, // 10년 캐싱
    };
  }
  
  console.log(`[⏭️ 1단계 패스] ${knowledgeCheck.reasoning} (신뢰도: ${knowledgeCheck.confidence}%)`);
  
  // ✅ 2단계: 시간 키워드 감지 - 강제 재검색 트리거
  const forceRefresh = hasTimeKeywords(query);
  if (forceRefresh) {
    console.log(`[⏰ 시간 키워드 감지] 캐시 무시하고 최신 정보 검색: "${query}"`);
  }
  
  try {
    // ✅ 2단계: DB 캐시 조회 (시간 키워드가 없을 때만)
    if (!forceRefresh) {
      console.log(`[💾 2단계] DB 캐시 조회...`);
      const cachedResults = await db
        .select()
        .from(searchCacheTable)
        .where(
          and(
            eq(searchCacheTable.query, cacheKey),
            gt(searchCacheTable.expiresAt, now)
          )
        )
        .limit(1);
      
      if (cachedResults.length > 0) {
        const cached = cachedResults[0];
        console.log(`[✅ 2단계 완료] DB 캐시 HIT - ${cached.classificationType || 'UNKNOWN'}, TTL: ${cached.ttlSeconds}초`);
        
        try {
          const parsedContext = JSON.parse(cached.resultContext);
          return {
            classification: (cached.classificationType as any) || "LEVEL_3_SHORT_TERM",
            answer: parsedContext.answer || "캐시된 답변을 불러올 수 없습니다.",
            ttl_seconds: cached.ttlSeconds || 86400,
          };
        } catch (parseError) {
          console.error('[❌ 캐시 파싱 실패]', parseError);
        }
      }
      
      console.log(`[⏭️ 2단계 패스] DB 캐시 MISS`);
    }
    
  } catch (dbError) {
    console.error('[❌ 캐시 조회 실패]', dbError);
  }
  
  // ✅ 3단계: Google Search + LLM 분류 수행
  console.log(`[🔍 3단계] Google Search + LLM 분류 시작...`);
  const searchResults = await executeGoogleSearch(query, 50);
  
  if (searchResults.length === 0) {
    console.log('[⚠️ 검색 결과 없음] LLM 기본 지식으로 응답');
    return {
      classification: "LEVEL_3_SHORT_TERM",
      answer: "검색 결과를 찾을 수 없습니다. 다른 방식으로 질문해주세요.",
      ttl_seconds: 6 * 60 * 60, // 안전장치: 6시간
    };
  }
  
  // 4. 동기 처리: 상위 10개로 즉시 답변 생성
  const primaryResults = searchResults.slice(0, 10);
  const extendedResults = searchResults.slice(10);
  
  const primaryContext = primaryResults
    .map((r: SearchChunk, i: number) => `[${i + 1}] ${r.title}\n${r.snippet || ''}\n출처: ${r.url}`)
    .join('\n\n');
  
  console.log(`[📊 검색 결과] 총 ${searchResults.length}개 (상위 10개로 즉시 답변, 나머지 ${extendedResults.length}개 비동기 처리)`);
  
  // 5. LLM 분류 + 답변 생성
  const result = await classifyAndAnswer(query, primaryContext, persona);
  
  // 6. 스마트 TTL 계산 (이벤트 날짜 우선, 없으면 카테고리별 기본값)
  const smartTTL = calculateSmartTTL(result.classification, result.eventDate);
  
  // 7. 주 캐시 저장
  try {
    const expiresAt = new Date();
    expiresAt.setSeconds(expiresAt.getSeconds() + smartTTL);
    
    await db
      .insert(searchCacheTable)
      .values({
        query: cacheKey,
        resultContext: JSON.stringify({ answer: result.answer, sources: primaryResults }),
        classificationType: result.classification,
        eventDate: result.eventDate || null,
        ttlSeconds: smartTTL,
        expiresAt,
      })
      .onConflictDoUpdate({
        target: searchCacheTable.query,
        set: {
          resultContext: JSON.stringify({ answer: result.answer, sources: primaryResults }),
          classificationType: result.classification,
          eventDate: result.eventDate || null,
          ttlSeconds: smartTTL,
          expiresAt,
        },
      });
    
    const eventInfo = result.eventDate ? ` (이벤트: ${result.eventDate})` : '';
    console.log(`[💾 주 캐시 저장] ${result.classification}, TTL: ${smartTTL}초${eventInfo}`);
  } catch (dbError) {
    console.error('[❌ 캐시 저장 실패]', dbError);
  }
  
  // 7. 비동기 확장 캐싱 트리거 (백그라운드)
  if (extendedResults.length > 0) {
    processExtendedCacheAsync(query, extendedResults).catch(error => {
      console.error('[❌ 비동기 확장 캐싱 실패]', error);
    });
  }
  
  return result;
}

/**
 * 비동기 확장 캐싱 워커 (백그라운드 실행)
 * 나머지 40개 결과를 4개 카테고리로 분류하여 가상 질문 생성 + DB 저장
 * @param originalQuery 원본 질문
 * @param extendedResults 확장 검색 결과 (11번째 이후)
 */
async function processExtendedCacheAsync(
  originalQuery: string,
  extendedResults: SearchChunk[]
): Promise<void> {
  console.log(`[🔄 비동기 확장 캐싱 시작] ${extendedResults.length}개 결과 처리`);
  
  // 4개 카테고리 정의
  const categories = [
    { name: 'person', description: '인물 정보', keywords: ['인물', '경력', '이력', '프로필'] },
    { name: 'background', description: '배경/역사', keywords: ['배경', '역사', '맥락', '기원'] },
    { name: 'regulation', description: '관련 법규/제도', keywords: ['법률', '제도', '규정', '정책'] },
    { name: 'opinion', description: '반대/찬성 의견', keywords: ['의견', '반대', '찬성', '주장'] },
  ];
  
  // 각 결과를 카테고리별로 분류 및 처리
  for (let i = 0; i < extendedResults.length; i++) {
    const chunk = extendedResults[i];
    
    try {
      // 간단한 키워드 매칭으로 카테고리 분류
      let matchedCategory = categories[i % 4]; // 기본값: 순환 분배
      
      for (const category of categories) {
        if (category.keywords.some(kw => 
          chunk.title.includes(kw) || (chunk.snippet && chunk.snippet.includes(kw))
        )) {
          matchedCategory = category;
          break;
        }
      }
      
      // 가상 질문 생성 (간단한 패턴)
      const virtualQuestion = `${originalQuery} ${matchedCategory.description}`;
      const cacheKey = generateCacheKey(virtualQuestion);
      
      // 간단한 답변 생성 (chunk snippet 활용)
      const virtualAnswer = `${chunk.snippet || chunk.title}\n출처: ${chunk.title}`;
      
      // DB에 저장 (기본 TTL: LEVEL_1_LONG_TERM - 6개월)
      const ttlSeconds = calculateDefaultTTL("LEVEL_1_LONG_TERM");
      const expiresAt = new Date();
      expiresAt.setSeconds(expiresAt.getSeconds() + ttlSeconds);
      
      await db
        .insert(searchCacheTable)
        .values({
          query: cacheKey,
          resultContext: JSON.stringify({ answer: virtualAnswer, sources: [chunk] }),
          classificationType: "LEVEL_1_LONG_TERM",
          ttlSeconds,
          expiresAt,
        })
        .onConflictDoNothing(); // 이미 존재하면 스킵
      
      console.log(`[✅ 확장 캐시 ${i + 1}/${extendedResults.length}] ${matchedCategory.name}: "${virtualQuestion.substring(0, 40)}..."`);
      
    } catch (error) {
      console.error(`[❌ 확장 캐시 처리 실패 ${i + 1}]`, error);
    }
  }
  
  console.log(`[🎉 비동기 확장 캐싱 완료] ${extendedResults.length}개 처리 완료`);
}

/**
 * 🎯 통합 검색 메타데이터 생성 (Agentic RAG 패턴 - Reasoning → Query)
 * @param topic 검색 주제
 * @returns { reasoning: CoT 추론 과정, composite_query: 복합 쿼리, search_keywords: 핵심 키워드 }
 */
export interface SearchMetadata {
  reasoning?: string;  // 🧠 CoT: LLM의 추론 과정 (디버깅 및 품질 검증용)
  compositeQuery: string;
  searchKeywords: string;
  complexity?: 'simple' | 'moderate' | 'complex' | 'expert';
  topicCategory?: 'politics' | 'economy' | 'social' | 'technology' | 'general';
}

export async function generateSearchMetadata(topic: string, agentName?: string): Promise<SearchMetadata> {
  const { safeParseJSON } = await import('../utils/jsonParser');
  
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.log('[⚠️ 검색 메타데이터 생성] API 키 없음 - Fallback 사용');
      return createFallbackMetadata(topic, agentName);
    }
    
    // 🎯 정규식으로 "n번째" 패턴 감지 (비전역 패턴 사용, 모든 숫자 지원)
    const ordinalPattern = /(첫|두|세|넷|다섯|여섯|일곱|여덟|아홉|열|열한|열하나|십일|열두|열둘|십이|열세|열셋|십삼|열네|열넷|십사|열다섯|십오|열여섯|십육|열일곱|십칠|열여덟|십팔|열아홉|십구|스물|이십|\d+)번째|첫번째|마지막|최근|이전|다음/;
    const hasOrdinal = ordinalPattern.test(topic);
    
    // 🔢 일반적인 힌트 생성 (모든 순서 숫자 지원)
    let yearHint = '';
    if (hasOrdinal && agentName) {
      const currentYear = 2025;
      
      // ✅ 순서 숫자 추출 (아라비아 숫자 또는 한글 숫자)
      const numberMatch = topic.match(/(\d+)번째/);
      const koreanNumberMap: {[key: string]: number} = { 
        '첫': 1, '두': 2, '세': 3, '넷': 4, '다섯': 5, '여섯': 6, '일곱': 7, '여덟': 8, '아홉': 9, '열': 10,
        '열한': 11, '열하나': 11, '십일': 11,
        '열두': 12, '열둘': 12, '십이': 12,
        '열세': 13, '열셋': 13, '십삼': 13,
        '열네': 14, '열넷': 14, '십사': 14,
        '열다섯': 15, '십오': 15,
        '열여섯': 16, '십육': 16,
        '열일곱': 17, '십칠': 17,
        '열여덟': 18, '십팔': 18,
        '열아홉': 19, '십구': 19,
        '스물': 20, '이십': 20
      };
      const koreanMatch = topic.match(/(첫|두|세|넷|다섯|여섯|일곱|여덟|아홉|열|열한|열하나|십일|열두|열둘|십이|열세|열셋|십삼|열네|열넷|십사|열다섯|십오|열여섯|십육|열일곱|십칠|열여덟|십팔|열아홉|십구|스물|이십)번째/);
      
      const ordinalNumber = numberMatch 
        ? parseInt(numberMatch[1], 10) 
        : (koreanMatch ? koreanNumberMap[koreanMatch[1]] : null);
      
      // 일반적인 지시 생성
      if (ordinalNumber && ordinalNumber >= 1) {
        yearHint = `\n\n🎯 HINT: '${ordinalNumber}번째' refers to the ${ordinalNumber}${getOrdinalSuffix(ordinalNumber)} occurrence. Research ${agentName}'s timeline to find the specific year—do NOT assume any year unless you have concrete evidence.`;
      } else if (topic.match(/마지막/)) {
        yearHint = `\n\n🎯 HINT: '마지막' likely refers to the most recent or final event. For living persons, check ${currentYear - 1} or ${currentYear}. For historical figures, find their last known activity.`;
      } else if (topic.match(/최근/)) {
        yearHint = `\n\n🎯 HINT: '최근' likely refers to ${currentYear - 1} or ${currentYear}.`;
      }
      
      console.log(`[🔍 Ordinal Detected] "${topic}" → Hint: ${yearHint.trim().substring(0, 100)}...`);
    }
    
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.5-flash',  // ✅ Gemini 1.5 retired (Nov 2024) → 2.5 migration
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
      generationConfig: {
        temperature: 0.2,  // 🎯 더 낮은 temperature로 일관성 향상
        maxOutputTokens: 8192
      }
    });
    
    const currentDate = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
    
    const agentContext = agentName 
      ? `\n\n⚠️ CRITICAL INSTRUCTIONS - UNIVERSAL QUERY EXPANSION LOGIC:${yearHint}

**Current Date: ${currentDate}** — Use this to interpret "recent", "current", "latest", "this year" etc.

🎯 **CHAIN OF THOUGHT: Relative → Absolute Conversion**

**Step 1: ANALYZE the question for relative terms**
Detect: "1st/첫", "2nd/두번째", "3rd/3번째", "last/마지막", "next/다음", "recent/최근", "this/이번", "current/현재"

**Step 2: USE YOUR INTERNAL KNOWLEDGE about "${agentName}"**
- Research ${agentName}'s timeline, history, and known events
- Match the relative term to SPECIFIC YEARS or PROPER NOUNS
- Do NOT repeat vague terms like "3rd election" — convert to "2024 election"

**Step 3: CONVERT to ABSOLUTE TERMS**
- "3rd election" → Determine which year that was (e.g., 2024)
- "last album" → Find the actual album name and year
- "recent goals" → Use current date to determine "2024-2025 season"
- "next product" → Use knowledge to predict (e.g., "iPhone 17")

**Step 4: GENERATE ENGLISH QUERY with SPECIFICS**
- Include the EXACT YEAR whenever possible
- Include PROPER NOUNS (names, titles, locations)
- Use English for better search results

---

📚 **FEW-SHOT EXAMPLES (Universal Template)**

**Example 1 - Politics:**
- Agent: "Donald Trump"
- User Query: "3번째 선거 경쟁자"
- **Chain of Thought:**
  * "3번째" = 3rd occurrence
  * Trump ran in 2016 (1st), 2020 (2nd), 2024 (3rd)
  * 3rd election = 2024
  * 2024 opponent = Kamala Harris
- **Output Query:** "Donald Trump 2024 presidential election opponent Kamala Harris"

**Example 2 - Technology:**
- Agent: "Apple"
- User Query: "다음 아이폰 모델"
- **Chain of Thought:**
  * "다음" = next model
  * Current latest = iPhone 16 (2024)
  * Next = iPhone 17 (expected 2025)
- **Output Query:** "iPhone 17 rumors features release 2025"

**Example 3 - Sports:**
- Agent: "Son Heung-min"
- User Query: "이번 시즌 득점"
- **Chain of Thought:**
  * "이번 시즌" = current season
  * Current date = ${currentDate}
  * Season = 2024-2025 Premier League
- **Output Query:** "Son Heung-min goals 2024-2025 season Tottenham Premier League statistics"

**Example 4 - Music:**
- Agent: "BTS"
- User Query: "첫 번째 영어 노래"
- **Chain of Thought:**
  * "첫 번째" = first occurrence
  * BTS first English single = "Dynamite" (2020)
- **Output Query:** "BTS first English song Dynamite 2020 release Billboard"

---

🎯 **NOW APPLY THIS LOGIC TO "${agentName}":**

1. Analyze the user's question for relative terms
2. Use your knowledge about ${agentName} to convert them to SPECIFIC years/names
3. Generate an ENGLISH search query with absolute terms
4. **CRITICAL:** Include the EXACT YEAR whenever you can determine it (do NOT guess if uncertain)`
      : '';
    
    const prompt = `🤖 **AGENTIC RAG SYSTEM - Chain of Thought Query Generation**

Current Date: ${currentDate}

Topic: "${topic}"${agentContext}

---

⚠️ **CRITICAL INSTRUCTION: YOU MUST OUTPUT IN THIS EXACT ORDER**

1️⃣ **FIRST: Output "reasoning" field** - Explain your thought process step-by-step
2️⃣ **SECOND: Output query fields** - Generate the search queries based on your reasoning

---

🎯 **STRICT JSON FORMAT (NO MARKDOWN, NO EXPLANATIONS OUTSIDE JSON):**

{
  "reasoning": "Step 1: Analyze the question... Step 2: Identify entity... Step 3: Convert relative to absolute... Step 4: Generate query...",
  "composite_query": "ENGLISH search query with EXACT YEAR + PROPER NOUNS",
  "search_keywords": "key terms in English",
  "complexity": "simple",
  "topic_category": "general"
}

---

🚨 **ABSOLUTE REQUIREMENTS:**
- ✅ Output PURE JSON STRING only (no markdown code blocks like \`\`\`json)
- ✅ reasoning field MUST come first in the JSON
- ✅ Convert ALL relative terms ("3rd", "recent", "next") to absolute terms (years, names)
- ✅ Include EXACT YEAR whenever possible (e.g., "2024", "2025")
- ✅ Use ENGLISH for better search results
- ❌ NO conversational text before/after JSON
- ❌ NO markdown formatting
- ❌ NO vague terms like "recent election" - specify "2024 election"

---

📝 **EXAMPLE OUTPUT:**

{
  "reasoning": "User asked about '3rd election'. The agent is Donald Trump. Trump's elections: 2016 (1st), 2020 (2nd), 2024 (3rd). Current year is 2025. The 3rd election refers to 2024. The opponent in 2024 was Kamala Harris.",
  "composite_query": "Donald Trump 2024 presidential election opponent Kamala Harris results",
  "search_keywords": "Trump 2024 election Kamala Harris",
  "complexity": "moderate",
  "topic_category": "politics"
}

NOW GENERATE THE JSON:`;

    const result = await model.generateContent(prompt);
    const response = result.response;
    
    // 🔍 Safety Filter 디버깅
    console.log('[🔍 Gemini Finish Reason]:', response.candidates?.[0]?.finishReason);
    console.log('[🔍 Gemini Safety Ratings]:', JSON.stringify(response.promptFeedback?.safetyRatings));
    
    const text = response.text().trim();
    
    console.log(`[📥 Gemini 원시 응답] (${text.length}자):\n${text.substring(0, 500)}`);
    
    const parsed = safeParseJSON<any>(text);
    
    if (parsed) {
      // ✅ 필드 매핑 (snake_case → camelCase)
      const reasoning = parsed.reasoning || '(no reasoning provided)';
      let compositeQuery = parsed.composite_query || parsed.compositeQuery || `${topic} (찬성 OR 반대)`;
      const searchKeywords = parsed.search_keywords || parsed.searchKeywords || topic;
      const complexity = normalizeComplexity(parsed.complexity);
      const topicCategory = normalizeCategory(parsed.topic_category || parsed.topicCategory);
      
      // 🚨 CRITICAL FIX: 검색 쿼리에 반드시 agentName 포함 (컨텍스트 손실 방지)
      if (agentName && !compositeQuery.toLowerCase().includes(agentName.toLowerCase())) {
        compositeQuery = `${agentName} ${compositeQuery}`;
        console.log(`[🔧 Query Fix] agentName 강제 추가: "${compositeQuery}"`);
      }
      
      // 🧠 CoT Reasoning 로깅 (디버깅 및 품질 검증용)
      console.log(`[🧠 CoT REASONING] "${topic}"\n  → ${reasoning}`);
      console.log(`[🎯 통합 메타데이터] "${topic}"\n  → 쿼리: "${compositeQuery}"\n  → 키워드: "${searchKeywords}"\n  → 복잡도: ${complexity}\n  → 카테고리: ${topicCategory}`);
      
      return { reasoning, compositeQuery, searchKeywords, complexity, topicCategory };
    } else {
      console.error(`[⚠️ JSON 파싱 실패] safeParseJSON returned null. Raw text:\n${text}`);
      return createFallbackMetadata(topic);
    }
    
  } catch (error) {
    console.error('[❌ 메타데이터 생성 실패] Fallback 사용:', error);
    return createFallbackMetadata(topic);
  }
}

// 🪂 안전한 Fallback (LLM 재호출 금지)
function createFallbackMetadata(topic: string, agentName?: string): SearchMetadata {
  // ✅ agentName이 있으면 대명사 치환 및 주어 추가 (LLM 없이 간단 처리)
  let enrichedTopic = topic;
  if (agentName) {
    // 대명사 치환 (확장 버전 - 격조사 포함)
    enrichedTopic = topic
      // 주격: 나는, 당신은, 그는, 그녀는
      .replace(/\b(나|당신|본인|그|그분|그녀)(은|는|이|가)\b/g, `${agentName}$2`)
      // 목적격: 나를, 당신을, 그를, 그녀를
      .replace(/\b(나|당신|본인|그|그분|그녀)(을|를)\b/g, `${agentName}$2`)
      // 소유격: 나의, 당신의, 그의, 그녀의
      .replace(/\b(나|당신|본인|그|그분|그녀)(의)\b/g, `${agentName}$2`)
      // 단독 대명사 (격조사 없음)
      .replace(/\b(나|당신|본인|그|그분|그녀)\b/g, agentName)
      .trim();
    
    // 주어가 명시적으로 없으면 무조건 앞에 추가 (타원된 주어 처리)
    // agentName이 이미 포함되지 않았거나, 문장 시작이 아니면 추가
    if (!enrichedTopic.startsWith(agentName)) {
      enrichedTopic = `${agentName} ${enrichedTopic}`;
    }
  }
  
  return {
    compositeQuery: `${enrichedTopic} (찬성 OR 반대)`,
    searchKeywords: enrichedTopic
      .split(/\s+/)
      .filter(w => w.length > 1)
      .slice(0, 5)
      .join(' '),
    complexity: 'moderate',
    topicCategory: 'general'
  };
}

// 복잡도 정규화
function normalizeComplexity(value: any): 'simple' | 'moderate' | 'complex' | 'expert' {
  const normalized = String(value).toLowerCase();
  if (['simple', 'moderate', 'complex', 'expert'].includes(normalized)) {
    return normalized as 'simple' | 'moderate' | 'complex' | 'expert';
  }
  return 'moderate';
}

// 카테고리 정규화
function normalizeCategory(value: any): 'politics' | 'economy' | 'social' | 'technology' | 'general' {
  const normalized = String(value).toLowerCase();
  if (['politics', 'economy', 'social', 'technology', 'general'].includes(normalized)) {
    return normalized as 'politics' | 'economy' | 'social' | 'technology' | 'general';
  }
  return 'general';
}

/**
 * @deprecated 레거시 함수 - generateSearchMetadata 사용 권장
 */
export async function generateCompositeQuery(topic: string, agentName?: string): Promise<string> {
  const { compositeQuery } = await generateSearchMetadata(topic, agentName);
  return compositeQuery;
}

/**
 * 관점 인물 데이터 타입
 */
export interface Perspective {
  name: string;
  role: string;
  stance: string;
  sentiment: 'SUPPORTIVE' | 'CRITICAL' | 'NEUTRAL';
  supportive_indices: number[];
  color?: string;
  dialogue?: string; // 1인칭 반박 대사 (시나리오 작가 모드)
}

/**
 * 관점 기반 검색 결과 타입
 */
export interface PerspectiveSearchResult {
  query: string;
  searchResults: SearchChunk[];
  perspectives: Perspective[];
  ttlSeconds: number;
  classificationType: string;
}

/**
 * LLM 기반 역할 캐스팅 + 시나리오 작성 (검색 결과에서 관점 인물 추출 + 반박 대사 생성)
 * @param query 검색 쿼리
 * @param searchResults 검색 결과 배열 (최대 50개)
 * @param originalAnswer 메인 답변 (이에 대한 반박 대사를 생성)
 * @param agentName 원본 답변을 작성한 Agent 이름 (Dynamic Title Recognition용)
 * @returns 관점 인물 리스트 및 각 인물별 유리한 기사 인덱스 + dialogue
 */
export async function extractPerspectives(
  query: string,
  searchResults: SearchChunk[],
  originalAnswer?: string,
  agentName?: string
): Promise<Perspective[]> {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.log('[⚠️ 역할 캐스팅] API 키 없음 - 빈 배열 반환');
      return [];
    }
    
    // 🗓️ 현재 날짜 주입 (Grounding 시간 컨텍스트 제공)
    const currentDate = new Date().toISOString().split('T')[0]; // 예: "2025-11-23"
    
    // 🎯 Deterministic Honorific Mapping (호칭 사전 추출)
    const { role, honorific } = extractHonorificFromAgentName(agentName);
    if (agentName && honorific) {
      console.log(`[🎖️ HONORIFIC] "${agentName}" → Role: "${role}", Honorific: "${honorific}"`);
    } else if (agentName && !honorific) {
      console.log(`[⚠️ HONORIFIC] "${agentName}" → No pattern matched (LLM will infer from search results)`);
    }
    
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.5-flash',
      generationConfig: {
        temperature: 0.5,
        maxOutputTokens: 8192, // ✅ 증가: 5명 관점 + 전체 JSON 생성 위해 충분한 토큰 확보
        responseMimeType: 'application/json'
      }
    });
    
    // 🎯 토큰 최적화: 검색은 50개 수집했지만, 프롬프트에는 상위 20개만 전달
    const topResults = searchResults.slice(0, 20);
    
    // 📅 날짜 정보 포함하여 컨텍스트 구성
    const resultsContext = topResults.map((result, idx) => 
      `[${idx}] ${result.title} (Date: ${result.publishedTime || 'Unknown'})\n${result.snippet || ''}`
    ).join('\n\n');
    
    // 🎬 시나리오 작가 모드: originalAnswer가 있으면 dialogue까지 생성
    const hasOriginalAnswer = originalAnswer && originalAnswer.trim().length > 0;
    
    const prompt = hasOriginalAnswer
      ? `Current Date: ${currentDate}

⚠️ CRITICAL INSTRUCTIONS - GROUNDING ENFORCEMENT:
- Current Date: ${currentDate}
${searchResults.length > 0 ? `- You MUST prioritize the provided "Search Results" over your internal training data.
- If the search results contain recent news (2024-2025), you MUST use that information.
- DO NOT reference outdated events (like 2022 election pledges, 2021 policy announcements) as current situations.
- The provided context contains the top 20 most relevant articles with publication dates.
- Each dialogue MUST be grounded in the specific facts from the search results.
- **CRITICAL**: DO NOT use citation numbers like "[1]번 기사", "[5]번 보도" in dialogues. Instead, naturally reference the facts using phrases like "최근 보도에 따르면", "당시 상황을 보면", "실제로 일어난 일은" etc.
- Mention concrete dates/events from 2024-2025 naturally without citing article numbers.
- If all search results are old (pre-2024), explicitly state "최근 보도에 따르면" without specific years.` : `- **DIRECT_ANSWER MODE**: No search results provided. Generate perspectives based on your Internal Knowledge.
- **CRITICAL CONSTRAINT**: ONLY select well-known, historically verifiable figures (e.g., real politicians, scholars, experts mentioned in public records).
- DO NOT invent unnamed experts, fictional analysts, or create personas with generic names like "정치 평론가 김민준".
- If you cannot find sufficient real figures, explicitly state the shortage instead of fabricating personas.
- Use general knowledge, historical context, and philosophical viewpoints to create meaningful debates.
- Do NOT claim to have specific news or data - frame responses as general analysis or historical patterns.`}

⚠️ DIALOGUE STYLE RULES:
- NEVER use the term "메인 답변" or "참고 답변" in the dialogue.
- Dialogues MUST sound like a natural conversation, not a meta-commentary.

⚠️ DYNAMIC TITLE RECOGNITION (MANDATORY - NOT ADVISORY):
${agentName ? `- The original answer was written by: "${agentName}"${honorific ? ` (Role: ${role})` : ''}` : ''}
${honorific ? `- **STRICT REQUIREMENT**: When referencing the original speaker in dialogues, you MUST use the exact honorific: "${honorific}"` : `- **FALLBACK RULE**: When no agentName is provided or honorific cannot be determined, you MUST use neutral terms like "그분", "해당 인물", "말씀하신 내용"`}
${honorific ? `- Example phrase to use: "${honorific}께서 말씀하신...", "${honorific}의 주장은...", "${honorific}께서는..."` : ''}
- **CONDITIONAL TITLE USAGE - '후보님' (Candidate)**:
  - Use '후보님' ONLY IF the search results explicitly mention that the person is currently running for an election (e.g., 'running for office', 'candidate', 'campaign').
  - Check the date of the search result. Do NOT use 'Candidate' based on outdated news (e.g., news from 2022 if the current date is ${currentDate}).
  - If the person is an incumbent official (e.g., President, Governor) or holding a specific office, use that title instead (e.g., '대통령님', '지사님').
- **NEVER GUESS**: Do NOT invent or guess honorifics based on context. Only use the provided honorific or neutral terms.
- If uncertain, default to "그 의견", "해당 주장", "말씀하신 내용" rather than risk using the wrong title.

⚠️ TIME CONTEXT HANDLING:
- When referencing past events (e.g., 2024 policies, 2022 elections), explicitly mention the time context naturally.
- Example: "2024년 당시", "그 당시에는", "과거 정부에서" etc.
- Clearly distinguish between past actions and current status based on search result publication dates.
- If agentName is a former official (e.g., former president), use past-tense titles: "전직 대통령님", "당시 대통령님"

당신은 토론 시나리오 작가입니다. 아래 질문에 대한 첫 번째 답변을 참고하여, 이에 반박하거나 다른 시각을 제시할 인물 **최소 3명, 최대 4명**을 캐스팅한 뒤, 각 인물의 **실제 대사(dialogue)**를 작성하세요.

# 사용자 질문
"${query}"

# 참고 답변${agentName ? ` (작성자: ${agentName})` : ''}
"""
${originalAnswer}
"""

# 검색 결과 (각 인물의 입장을 뒷받침할 근거)
${resultsContext}

⚠️ CRITICAL CONSTRAINT - NO FICTIONAL CHARACTERS:
- **ONLY extract real figures explicitly mentioned in the search results above**
- **DO NOT create fictional characters** like "정치 평론가 김민준", "박선영", "이지은" with generic Korean names
- **DO NOT infer or imagine** people who are not directly referenced in the search results
- If search results don't match the query context (e.g., Korean election news for a Trump question), **explicitly acknowledge the mismatch** and use Internal Knowledge to generate relevant perspectives
- Example FORBIDDEN output: "정치 평론가 김민준" (fictional analyst with generic Korean name)
- Example CORRECT output: "Kamala Harris" (real person mentioned in search results about Trump)

# 명령 (Task)
1. **실제 인물만 추출**: 검색 결과에 **실제로 명시된 인물**만 찾으십시오. 이름이 명확하게 언급된 인물만 허용됩니다. 검색 결과가 질문과 맞지 않으면 Internal Knowledge를 사용하여 적절한 실제 인물을 생성하십시오.
2. **다양한 관점 확보**: 갈등 관계에 있는 인물(찬성/반대, 검사/변호인, 고발인/피고발인, 지지자/비판자)을 우선적으로 찾으십시오.
3. **역할 정의**: 그 사람이 이 사건/주제에서 어떤 역할을 맡고 있는지 한 단어로 정의하십시오.
4. **관점 요약**: 그 사람이 이 사건/주제를 바라보는 관점을 한 문장으로 요약하십시오.
5. **기사 분류**: 각 인물에게 유리한(supportive) 내용이 담긴 기사의 인덱스 번호를 찾아 배열로 반환하십시오.
6. **대사 작성 (dialogue)**: 각 인물이 **위 답변에 대해** 반박하거나 코멘트하는 대사를 작성하십시오.
   - **1인칭 화법 필수** ("저는", "우리는", "저희 OOO는")
   - **3인칭 서술 금지** ("~라고 주장합니다" 같은 표현 X)
   - **검색 결과의 최신 팩트 기반 필수** (제공된 기사의 구체적 날짜/수치/사건 언급)
   - **CRITICAL: Citation 번호 사용 절대 금지** - "[1]번 기사", "[5]번 보도" 같은 표현 절대 금지. 대신 "최근 보도에 따르면", "당시 상황을 보면", "실제로" 같은 자연스러운 표현 사용
   - **과거 이벤트를 현재 상황으로 언급 절대 금지** (2022년 공약, 2021년 정책을 현재형으로 말하지 말 것)
   - **"메인 답변", "참고 답변" 같은 메타 용어 사용 금지** (대화에 자연스럽게 녹여서 표현)
   - **대화하듯 자연스러운 존댓말**
   - **2~3문장, 임팩트 있게**

# 출력 형식 (JSON)
{
  "perspectives": [
    {
      "name": "검찰",
      "role": "수사기관",
      "stance": "증거에 기반한 수사를 진행하며, 법과 원칙에 따라 책임을 묻겠다는 입장",
      "sentiment": "CRITICAL",
      "supportive_indices": [1, 3, 5],
      "color": "red",
      "dialogue": "피의자는 정치 탄압을 주장하지만, 확보된 물증은 거짓말을 하지 않습니다. 대장동 개발 이익이 어디로 흘러갔는지 계좌 추적 결과가 명백히 말해주고 있습니다. 저희는 법과 원칙에 따라 끝까지 책임을 물을 것입니다."
    }
  ]
}

# 색상 가이드
- green: 주인공/피의자 (방어 측)
- red: 고발인/검사 (공격 측)
- yellow: 판사/법원 (중재자)
- blue: 전문가/학자 (분석가)
- gray: 언론/관찰자 (중립)

# Few-Shot Examples (실제 케이스 예시)

## Example 1: Political Election (정치 선거)
Query: "트럼프 3번째 선거에서 맞붙은 경쟁자"
Search Results:
[0] Donald Trump wins 2024 presidential election against Kamala Harris (Date: 2024-11-06)
[1] Harris concedes defeat, calls for peaceful transition (Date: 2024-11-06)
[2] Republican sweep: Trump secures both White House and Congress (Date: 2024-11-07)

✅ GOOD Output (3-4 diverse perspectives):
{
  "perspectives": [
    {
      "name": "Kamala Harris",
      "role": "민주당 후보",
      "stance": "선거 결과를 수용하며 평화적 권력 이양을 강조",
      "sentiment": "CRITICAL",
      "supportive_indices": [1],
      "color": "blue",
      "dialogue": "저는 패배를 인정하고 평화적 권력 이양을 약속했습니다. 하지만 우리가 싸운 민주주의와 평등의 가치들은 계속될 것이며, 이는 단순한 선거의 끝이 아닙니다."
    },
    {
      "name": "Republican Party Leadership",
      "role": "여당",
      "stance": "역사적 승리를 축하하며 정책 실행 준비",
      "sentiment": "SUPPORTIVE",
      "supportive_indices": [0, 2],
      "color": "red",
      "dialogue": "우리는 백악관과 의회를 모두 장악했습니다. 이제 미국을 다시 위대하게 만들 시간이며, 국민들이 원하는 변화를 실현할 준비가 되어 있습니다."
    },
    {
      "name": "Political Analysts",
      "role": "분석가",
      "stance": "양극화 심화와 향후 정치 지형 변화 주시",
      "sentiment": "NEUTRAL",
      "supportive_indices": [2],
      "color": "gray",
      "dialogue": "이번 선거는 단순한 승패를 넘어 미국 정치의 패러다임 전환을 의미합니다. 향후 4년간 정책 방향을 면밀히 분석해야 합니다."
    }
  ]
}

## Example 2: Interest Rate Policy (금리 정책)
Query: "Recent interest rate policy"
Search Result: "[Central Bank News] (Date: 2025-11-01): The base rate was lowered to 2.5% yesterday."

❌ BAD Output (Internal knowledge hallucination):
"dialogue": "금리는 계속 상승하고 있습니다." (Ignores search results)

✅ GOOD Output (Grounded in search results):
"dialogue": "바로 어제 11월 1일, 기준금리가 드디어 2.5%로 인하되었습니다. 저희 중앙은행은 이 결정이 경제 회복에 긍정적 영향을 미칠 것으로 기대합니다."

⚠️ KEY TAKEAWAY: ALWAYS generate 3-4 perspectives with diverse viewpoints, grounded in search results with specific dates and facts.

JSON 응답:`
      : `Current Date: ${currentDate}

⚠️ CRITICAL INSTRUCTIONS - GROUNDING ENFORCEMENT:
- You MUST prioritize the provided "Search Results" over your internal training data.
- If the search results contain recent news (2024-2025), you MUST use that information.
- DO NOT reference outdated events (like 2022 election pledges) as current situations.
- The provided context contains the top 20 most relevant articles with publication dates.

다음은 "${query}"에 대한 검색 결과입니다. 이 사건/주제와 관련된 주요 인물들을 **최소 3명, 최대 4명** 추출하고, 각 인물별로 유리한 기사의 인덱스를 분류하십시오.

⚠️ CRITICAL CONSTRAINT - NO FICTIONAL CHARACTERS:
- **ONLY extract real figures explicitly mentioned in the search results above**
- **DO NOT create fictional characters** like "정치 평론가 김민준", "박선영", "이지은" with generic Korean names
- **DO NOT infer or imagine** people who are not directly referenced in the search results
- If search results don't match the query context (e.g., Korean election news for a Trump question), **explicitly acknowledge the mismatch** and use Internal Knowledge to generate relevant perspectives
- Example FORBIDDEN output: "정치 평론가 김민준" (fictional analyst with generic Korean name)
- Example CORRECT output: "Kamala Harris" (real person mentioned in search results about Trump)

# 명령 (Task)
1. **실제 인물만 추출**: 검색 결과에 **실제로 명시된 인물**만 찾으십시오. 이름이 명확하게 언급된 인물만 허용됩니다. 검색 결과가 질문과 맞지 않으면 Internal Knowledge를 사용하여 적절한 실제 인물을 생성하십시오.
2. **다양한 관점 확보**: 갈등 관계에 있는 인물(찬성/반대, 검사/변호인, 고발인/피고발인, 지지자/비판자)을 우선적으로 찾으십시오.
3. **역할 정의**: 그 사람이 이 사건/주제에서 어떤 역할을 맡고 있는지 한 단어로 정의하십시오 (예: CEO, 담당검사, 변호인, 고발인, 판사, 전문가, 비평가, 지지자).
4. **관점 요약**: 그 사람이 이 사건/주제를 바라보는 관점을 한 문장으로 요약하십시오.
5. **기사 분류**: 각 인물에게 유리한(supportive) 내용이 담긴 기사의 인덱스 번호를 찾아 배열로 반환하십시오.

# 출력 형식 (JSON)
{
  "perspectives": [
    {
      "name": "인물명",
      "role": "역할 (예: 고발인, 변호인, 검사)",
      "stance": "관점 요약 (한 문장)",
      "sentiment": "SUPPORTIVE|CRITICAL|NEUTRAL",
      "supportive_indices": [인덱스 번호들],
      "color": "green|red|yellow|blue|gray"
    }
  ]
}

# 색상 가이드
- green: 주인공/피의자 (방어 측)
- red: 고발인/검사 (공격 측)
- yellow: 판사/법원 (중재자)
- blue: 전문가/학자 (분석가)
- gray: 언론/관찰자 (중립)

# 검색 결과
${resultsContext}

JSON 응답:`;

    const result = await model.generateContent(prompt);
    const response = result.response;
    let text = response.text().trim();
    
    // ✅ 방어: Markdown 코드 블록 제거 (```json ... ```)
    if (text.startsWith('```')) {
      text = text.replace(/^```(?:json)?\s*\n/, '').replace(/\n```\s*$/, '');
    }
    
    // ✅ 방어: JSON 파싱 + 스키마 검증
    let parsed: any;
    try {
      parsed = JSON.parse(text);
    } catch (parseError: any) {
      console.error('[❌ JSON 파싱 실패] Raw response:', text.substring(0, 500));
      throw new Error(`Invalid JSON from LLM: ${parseError?.message || 'Unknown error'}`);
    }
    
    if (!parsed.perspectives || !Array.isArray(parsed.perspectives)) {
      console.error('[❌ 스키마 오류] perspectives 배열 없음:', parsed);
      throw new Error('LLM response missing "perspectives" array');
    }
    
    const perspectives: Perspective[] = parsed.perspectives;
    
    // ✅ 관점 개수 유연화: 2명 이상이면 허용 (0개보다 낫다)
    if (perspectives.length < 2) {
      console.warn(`[⚠️ 부족] ${perspectives.length}명만 추출됨 (최소 2명 필요)`);
      throw new Error(`Too few perspectives: ${perspectives.length} (minimum 2 required)`);
    } else if (perspectives.length < 3) {
      console.warn(`[⚠️ 이상적이지 않음] ${perspectives.length}명 추출됨 (권장: 3-4명, 하지만 계속 진행)`);
    }
    
    // 🛡️ Hard Validation Layer: 부적절한 호칭 강제 치환
    perspectives.forEach(p => {
      if (p.dialogue) {
        const originalDialogue = p.dialogue;
        
        // 1. "메인 답변", "참고 답변" 치환 (메타 용어 금지)
        p.dialogue = p.dialogue.replace(/메인\s*답변/g, '말씀하신 내용')
                                .replace(/참고\s*답변/g, '말씀하신 내용');
        
        // 2. "대통령님" 외국 지도자 오용 방지 (honorific이 "전직 대통령님"이 아닌 경우)
        if (honorific !== '전직 대통령님' && p.dialogue.match(/\b(조|바이든|트럼프|시진핑|푸틴)\b.*대통령님/)) {
          console.warn(`[⚠️ HONORIFIC VIOLATION] "${p.name}" dialogue applies Korean honorific to foreign leader`);
          p.dialogue = p.dialogue.replace(/대통령님/g, '대통령');
        }
        
        // 3. STRICT Enforcement: honorific 정의되었는데 dialogue에 없으면 REJECT
        if (honorific && !p.dialogue.includes(honorific)) {
          console.error(`[❌ MISSING HONORIFIC] "${p.name}" dialogue MUST use "${honorific}" but doesn't. Dialogue: "${p.dialogue.substring(0, 100)}..."`);
          // ✅ 강제 주입: dialogue 앞에 honorific 추가
          p.dialogue = `${honorific}께서 말씀하신 내용에 대해, ${p.dialogue}`;
        }
        
        // 4. "후보님" 로깅 (조건부 사용 허용, 강제 치환하지 않음)
        if (p.dialogue.includes('후보님')) {
          console.log(`[ℹ️ CONDITIONAL TITLE] "${p.name}" dialogue uses "후보님" (context-aware usage allowed)`);
        }
        
        // 4. 로깅: 치환 발생 여부
        if (originalDialogue !== p.dialogue) {
          console.log(`[🛡️ DIALOGUE SANITIZED] "${p.name}": replaced prohibited terms`);
        }
      }
    });
    
    // ✅ 최대 4명으로 제한 (성능 최적화)
    const limitedPerspectives = perspectives.slice(0, 4);
    
    if (perspectives.length > 4) {
      console.log(`[✂️ 관점 제한] ${perspectives.length}명 → 4명으로 축소`);
    }
    
    console.log(`[🎭 역할 캐스팅 완료] ${limitedPerspectives.length}명 추출:`, limitedPerspectives.map(p => p.name).join(', '));
    
    return limitedPerspectives;
    
  } catch (error) {
    console.error('[❌ 역할 캐스팅 실패]', error);
    throw error; // ✅ 에러 전파 (빈 배열 반환 금지)
  }
}

/**
 * 관점 기반 검색 (복합 쿼리 + 50개 결과 + LLM 역할 캐스팅 + 시나리오 작성)
 * @param agentId 에이전트 ID
 * @param topic 검색 주제
 * @param normalizedQuestion 정규화된 질문
 * @param existingSources 기존 메시지의 sources (재사용)
 * @param originalAnswer 메인 답변 (시나리오 작가 모드용)
 * @returns 검색 결과 및 관점 인물 리스트 + dialogue
 */
export async function searchWithPerspectives(
  agentId: number,
  topic: string,
  normalizedQuestion: string,
  existingSources?: any[],
  originalAnswer?: string,
  agentName?: string
): Promise<PerspectiveSearchResult> {
  const cacheKey = generateCacheKey(topic, agentName);
  const now = new Date();
  
  // 💡 우선순위 1: existingSources 재사용 (새 검색 없음)
  let searchResults: any[] = [];
  
  if (existingSources && existingSources.length > 0) {
    // ♻️ Option B: 기존 sources 재사용 (캐시 체크 스킵, 중복 검색 방지)
    console.log(`[♻️ REUSE] Using ${existingSources.length} existing sources (skip cache & search)`);
    searchResults = existingSources.map((source: any) => ({
      url: source.url || source.link || '',
      title: source.title || '',
      snippet: source.snippet || source.text || ''
    }));
  } else {
    // ✅ v4.0: Smart Router 스킵 - VERDICT에서 Google Search Grounding이 자동 판단
    // 시사 질문은 항상 검색 필요하므로 바로 검색 수행
    const { intent: temporalIntent } = detectTemporalIntent(normalizedQuestion);
    console.log(`[🚦 v4.0] Temporal Intent: ${temporalIntent} (Question: "${normalizedQuestion.substring(0, 50)}...")`);
    
    {
      // SEARCH_REQUIRED인 경우에만 캐시 조회 및 검색 수행
      // 💡 우선순위 2: DB 캐시 조회
    try {
      const cachedResults = await db
        .select()
        .from(searchCacheTable)
        .where(
          and(
            eq(searchCacheTable.query, cacheKey),
            gt(searchCacheTable.expiresAt, now)
          )
        )
        .limit(1);
      
      if (cachedResults.length > 0 && cachedResults[0].perspectives) {
        console.log(`[💾 관점 캐시 HIT] Agent ${agentId}: ${cacheKey.substring(0, 50)}...`);
        
        try {
          const searchResults = cachedResults[0].searchResults 
            ? (typeof cachedResults[0].searchResults === 'string' 
                ? JSON.parse(cachedResults[0].searchResults) 
                : cachedResults[0].searchResults)
            : JSON.parse(cachedResults[0].resultContext);
          
          const perspectives = typeof cachedResults[0].perspectives === 'string'
            ? JSON.parse(cachedResults[0].perspectives)
            : cachedResults[0].perspectives;
          
          return {
            query: cacheKey,
            searchResults,
            perspectives,
            ttlSeconds: cachedResults[0].ttlSeconds || 0,
            classificationType: cachedResults[0].classificationType || 'LEVEL_1_LONG_TERM'
          };
        } catch (parseError) {
          console.error('[❌ 관점 캐시 파싱 실패] 재검색 수행', parseError);
        }
      }
      
      console.log(`[🔍 관점 캐시 MISS] Agent ${agentId}: ${topic}`);
      
    } catch (dbError) {
      console.error('[❌ 관점 캐시 조회 실패]', dbError);
    }
    
    // 💡 우선순위 3: 새 검색 수행
    console.log(`[🎯 1단계] 검색 메타데이터 생성 중... (통합 LLM 호출)`);
    
    // ✅ 항상 skipKeywordExtraction=true (통합 함수에서 이미 처리)
    let finalSearchQuery = `${topic} (찬성 OR 반대 OR 무혐의 OR 혐의)`; // 기본값
    
    try {
      const { compositeQuery, searchKeywords } = await generateSearchMetadata(topic, agentName);
      
      // compositeQuery는 이미 완전한 검색 쿼리이므로 그대로 사용
      // searchKeywords는 백업용 (compositeQuery가 비어있을 경우)
      finalSearchQuery = compositeQuery || `${searchKeywords} (찬성 OR 반대 OR 무혐의 OR 혐의)`;
      
      console.log(`[✅ 메타데이터 성공]${agentName ? ` (Agent: ${agentName})` : ''}\n  복합 쿼리: "${compositeQuery}"\n  키워드: "${searchKeywords}"\n  최종 쿼리: "${finalSearchQuery}"`);
      
    } catch (metadataError: any) {
      // ✅ 429 오류 등 LLM 실패 시 원본 주제 사용
      const is429Error = metadataError?.status === 429 || 
        (metadataError?.message && metadataError.message.includes('quota'));
      
      if (is429Error) {
        console.warn(`[⚠️ 429 에러] 메타데이터 생성 스킵, 원본 주제 사용: "${topic}"`);
      } else {
        console.error(`[❌ 메타데이터 실패] 원본 주제 사용:`, metadataError);
      }
      
      finalSearchQuery = `${topic} (찬성 OR 반대 OR 무혐의 OR 혐의)`;
    }
    
      console.log(`[🔍 2단계] Top-15 검색 수행 중... (skipKeywordExtraction=true)`);
      // ✅ 항상 skipKeywordExtraction=true - 이미 통합 함수에서 키워드 추출 완료
      searchResults = await executeGoogleSearch(finalSearchQuery, 15, true);
    }
  }
  
  // 4. LLM 역할 캐스팅 + 시나리오 작성 (인물 추출 + 관점 태깅 + dialogue 생성)
  // searchResults가 빈 배열이어도 extractPerspectives는 Internal Knowledge로 처리
  console.log(`[🎭 3단계] 역할 캐스팅${originalAnswer ? ' + 대사 생성' : ''} 중... (${searchResults.length}개 결과${searchResults.length === 0 ? ' - Internal Knowledge 사용' : ''})`);
  const perspectives = await extractPerspectives(topic, searchResults, originalAnswer, agentName);
  
  // ✅ perspectives가 비어있으면 에러 반환
  if (perspectives.length === 0) {
    console.log(`[⚠️ 관점 추출 실패] 빈 결과 반환`);
    return {
      query: cacheKey,
      searchResults: [],
      perspectives: [],
      ttlSeconds: 0,
      classificationType: 'LEVEL_1_LONG_TERM'
    };
  }
  
  // 5. DB 저장
  try {
    const classificationType = "LEVEL_1_LONG_TERM";
    const ttlSeconds = calculateDefaultTTL(classificationType);
    const expiresAt = new Date();
    expiresAt.setSeconds(expiresAt.getSeconds() + ttlSeconds);
    
    await db
      .insert(searchCacheTable)
      .values({
        query: cacheKey,
        resultContext: JSON.stringify(searchResults), // 레거시 호환
        searchResults: searchResults as any,
        perspectives: perspectives as any,
        classificationType,
        ttlSeconds,
        expiresAt
      })
      .onConflictDoUpdate({
        target: searchCacheTable.query,
        set: {
          resultContext: JSON.stringify(searchResults),
          searchResults: searchResults as any,
          perspectives: perspectives as any,
          classificationType,
          ttlSeconds,
          expiresAt
        }
      });
    
    console.log(`[💾 관점 캐시 저장] ${searchResults.length}개 결과, ${perspectives.length}명 인물 저장`);
  } catch (dbError) {
    console.error('[❌ 관점 캐시 저장 실패]', dbError);
  }
  
  return {
    query: cacheKey,
    searchResults,
    perspectives,
    ttlSeconds: calculateDefaultTTL("LEVEL_1_LONG_TERM"),
    classificationType: "LEVEL_1_LONG_TERM"
  };
}

/**
 * 🏛️ One-Shot Adaptive RAG Workflow
 * 
 * 완전히 새로운 아키텍처: Cache → Entity DB → Search → Generate (All-in-One) → Save
 * 
 * @param agentName 에이전트 이름 (예: "Donald Trump", "김건희")
 * @param userQuestion 사용자 질문
 * @param agentId 에이전트 ID (로깅용)
 * @returns UltimateResponse (main_answer, perspectives, entity_info, volatility)
 */
export async function executeOneShotAdaptiveRAG(
  agentName: string,
  userQuestion: string,
  agentId: number
): Promise<UltimateResponse> {
  console.log(`[🏛️ One-Shot RAG] 시작: ${agentName} - "${userQuestion.slice(0, 50)}..."`);
  
  const cacheKey = generateCacheKey(userQuestion, agentName);
  
  // ✅ 1단계: 캐시 확인 (Fast Return)
  try {
    const now = new Date();
    const cached = await db
      .select()
      .from(searchCacheTable)
      .where(
        and(
          eq(searchCacheTable.query, cacheKey),
          gt(searchCacheTable.expiresAt, now)
        )
      )
      .limit(1);
    
    if (cached.length > 0 && cached[0].searchResults) {
      console.log(`[✅ Cache Hit] "${cacheKey}" - TTL 유효, 캐시된 응답 사용`);
      
      // 캐시된 데이터로 UltimateResponse 재구성
      const searchResults = cached[0].searchResults as any[];
      const perspectives = cached[0].perspectives as any[] || [];
      
      const searchContext = searchResults
        .map((r, i) => `[${i + 1}] ${r.title}\n${r.snippet || ''}`)
        .join('\n\n');
      
      // Entity DB에서 정보 가져오기 (보완용)
      const entityContext = await getEntityProfile(agentName);
      
      // LLM 호출하여 최종 응답 생성 (캐시된 검색 결과 활용)
      const response = await generateUltimateResponse(
        agentName,
        userQuestion,
        searchContext,
        entityContext || undefined
      );
      
      return response;
    }
  } catch (cacheError) {
    console.error('[⚠️ Cache 조회 실패] 검색 진행:', cacheError);
  }
  
  // ✅ 2단계: Entity DB 확인 (Context Enrichment)
  const entityContext = await getEntityProfile(agentName);
  
  if (entityContext) {
    console.log(`[✅ Entity DB Hit] ${agentName} - 기존 프로필 발견, 검색 보완 진행`);
  } else {
    console.log(`[🔍 Entity DB Miss] ${agentName} - 신규 인물, 검색 후 프로필 생성 예정`);
  }
  
  // ✅ 3단계: Historical Query 연도 추출 (검색 정확도 향상)
  const historicalKeywords = /1번째|2번째|first|second|1st|2nd|과거|옛날|당시|previous|초기|데뷔/i;
  const isHistoricalQuery = historicalKeywords.test(userQuestion);
  
  let searchQuery = `${agentName} ${userQuestion}`;
  
  if (isHistoricalQuery) {
    let extractedYear: string | undefined;
    
    // 🎯 Step 1: Entity DB에서 timeline_data 먼저 확인 (Deterministic Approach)
    try {
      const profileResult = await db
        .select()
        .from(entityProfiles)
        .where(eq(entityProfiles.agentName, agentName.trim()))
        .limit(1);
      
      if (profileResult.length > 0 && profileResult[0].timelineData) {
        const timelineData = profileResult[0].timelineData as any;
        
        // 데뷔 연도 확인 (1번째, first, 데뷔 등)
        if ((/1번째|first|1st|데뷔|초기/i.test(userQuestion)) && timelineData.debut) {
          extractedYear = String(timelineData.debut);
          console.log(`[✅ Timeline DB Hit] Debut year found: ${extractedYear}`);
        }
        
        // major_events에서 매칭되는 이벤트 찾기
        if (!extractedYear && timelineData.major_events) {
          const events = timelineData.major_events as Record<string, number>;
          
          // "1st asian cup", "3rd election" 등의 키워드 매칭
          const eventKeywords = Object.keys(events);
          for (const eventKey of eventKeywords) {
            const normalizedKey = eventKey.toLowerCase().replace(/_/g, ' ');
            const normalizedQuestion = userQuestion.toLowerCase();
            
            // 부분 매칭 (예: "1st_asian_cup" matches "1번째 아시안컵")
            if (normalizedQuestion.includes(normalizedKey) || 
                normalizedKey.includes('asian') && normalizedQuestion.includes('아시안')) {
              extractedYear = String(events[eventKey]);
              console.log(`[✅ Timeline DB Hit] Event "${eventKey}" found: ${extractedYear}`);
              break;
            }
          }
        }
      }
    } catch (dbError) {
      console.error('[⚠️ Timeline DB Query Error]', dbError);
    }
    
    // 🤖 Step 2: Timeline DB에 없으면 LLM으로 추출 (Fallback)
    if (!extractedYear) {
      try {
        const apiKey = process.env.GEMINI_API_KEY;
        if (apiKey) {
          const genAI = new GoogleGenerativeAI(apiKey);
          const model = genAI.getGenerativeModel({ 
            model: 'gemini-2.5-flash',
            generationConfig: {
              temperature: 0,
              maxOutputTokens: 50,
            }
          });
          
          const yearPrompt = `Extract the EXACT YEAR for this historical question about ${agentName}:
Question: "${userQuestion}"
${entityContext ? `\nKnown info: ${entityContext}` : ''}

Return ONLY the 4-digit year (e.g., "2011"). If uncertain, return "UNKNOWN".
Year:`;
          
          const result = await model.generateContent(yearPrompt);
          extractedYear = result.response.text().trim().match(/\b(19|20)\d{2}\b/)?.[0];
          
          if (extractedYear) {
            console.log(`[🤖 LLM Year Extraction] "${userQuestion}" → Year: ${extractedYear}`);
          } else {
            console.log(`[⚠️ Year Extraction Failed] Using original query`);
          }
        }
      } catch (yearError) {
        console.error('[❌ Year Extraction Error]', yearError);
      }
    }
    
    // ✅ 연도가 추출되었으면 검색 쿼리에 추가
    if (extractedYear) {
      searchQuery = `${agentName} ${userQuestion} ${extractedYear}`;
      console.log(`[🕰️ Enhanced Historical Query] "${searchQuery}"`);
    }
  }
  
  // ✅ Google Search 수행 (날짜 필터링 적용)
  const searchResults = await executeGoogleSearch(searchQuery, 15, false);
  
  if (searchResults.length === 0) {
    console.log('[⚠️ 검색 결과 없음] LLM 내부 지식으로 응답 생성');
  }
  
  // ✅ Post-Search Validation: Historical query에 대해 검색 결과 연도 검증
  if (isHistoricalQuery && searchResults.length > 0) {
    const extractedYear = searchQuery.match(/\b(19|20)\d{2}\b/)?.[0];
    if (extractedYear) {
      const yearMentionCount = searchResults.filter(r => 
        r.title?.includes(extractedYear) || r.snippet?.includes(extractedYear)
      ).length;
      
      const yearCoverage = (yearMentionCount / searchResults.length) * 100;
      
      if (yearCoverage < 30) {
        console.warn(`[⚠️ Timeline Validation] Only ${yearCoverage.toFixed(0)}% of results mention year ${extractedYear} - May contain recent data contamination`);
      } else {
        console.log(`[✅ Timeline Validation] ${yearCoverage.toFixed(0)}% of results mention year ${extractedYear} - Good historical coverage`);
      }
    }
  }
  
  const searchContext = searchResults
    .map((r, i) => `[${i + 1}] ${r.title}\n${r.snippet || ''}\nURL: ${r.url}`)
    .join('\n\n');
  
  // ✅ 4단계: One-Shot Generation (CoT + Main Answer + Perspectives + Entity Info + Volatility)
  const response = await generateUltimateResponse(
    agentName,
    userQuestion,
    searchContext || 'No search results available. Use your internal knowledge.',
    entityContext || undefined
  );
  
  // ✅ searchResults를 response에 첨부 (citation용)
  response.searchResults = searchResults;
  
  console.log(`[✅ One-Shot 생성 완료] Volatility: ${response.volatility}, Entity: ${response.entity_info ? 'Yes' : 'No'}, Sources: ${searchResults.length}개`);
  
  // ✅ 5단계: Entity DB 업데이트 (Data Assetization)
  if (response.entity_info) {
    await upsertEntityProfile(
      agentName,
      response.entity_info,
      response.volatility,
      searchQuery
    );
    
    console.log(`\n🎯 ========================================`);
    console.log(`✅ ONE-SHOT RAG SUCCESS - Cost Optimized!`);
    console.log(`📊 Entity DB Saved: ${agentName}`);
    console.log(`🕰️  Timeline Data: ${response.entity_info.timeline_data ? 'YES' : 'NO'}`);
    console.log(`💾 Volatility: ${response.volatility} (TTL: ${calculateAdaptiveTTL(response.volatility)}s)`);
    console.log(`🔍 API Calls: 1 Search + 1 LLM = Total 2 calls`);
    console.log(`🎯 ========================================\n`);
  }
  
  // ✅ 6단계: 캐시 저장 (Adaptive TTL)
  const ttlSeconds = calculateAdaptiveTTL(response.volatility);
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000);
  
  try {
    await db
      .insert(searchCacheTable)
      .values({
        query: cacheKey,
        resultContext: searchContext.slice(0, 10000), // 레거시 필드
        searchResults: searchResults as any,
        perspectives: response.perspectives as any,
        classificationType: null,
        ttlSeconds,
        expiresAt
      })
      .onConflictDoUpdate({
        target: searchCacheTable.query,
        set: {
          resultContext: searchContext.slice(0, 10000),
          searchResults: searchResults as any,
          perspectives: response.perspectives as any,
          ttlSeconds,
          expiresAt
        }
      });
    
    console.log(`[💾 캐시 저장] TTL: ${ttlSeconds}초 (${response.volatility}), 만료: ${expiresAt.toISOString()}`);
  } catch (saveError) {
    console.error('[❌ 캐시 저장 실패]', saveError);
  }
  
  return response;
}

/**
 * 🎭 Multi-turn Debate Scenario Generator (VERDICT v2)
 * Single-Call 기반 동적 역할 배정 + Chain of Thought 분석
 * 
 * 핵심 변경사항 (Step 3.5):
 * - LLM이 검색 결과를 분석하여 '결정권자(Authority)'를 자동 추출
 * - Authority가 마지막 턴에서 공식 결론을 내림
 * - 한 번의 API 호출로 분석 + 시나리오 생성 동시 처리
 */

// ============================================================================
// 🎬 VERDICT v3: Showrunner PD Architecture
// ============================================================================

// 🌍 Universe (세계관) 타입
export type UniverseType = 
  | "US_Politics_Tech"      // 미국 정치/테크
  | "Korea_Politics"        // 한국 정치
  | "KPop_Entertainment"    // K-Pop/한국 연예
  | "Global_Tech"           // 글로벌 테크 기업
  | "Sports"                // 스포츠
  | "Social_Issue"          // 사회 이슈
  | "Other";

// 🎭 Role Archetypes (역할 원형) - Showrunner PD 스타일
export type RoleArchetype = 
  | "protagonist"   // 주인공/논란의 핵
  | "antagonist"    // 대항마/공격수
  | "jester"        // 풍자꾼/독설가 (사이다 발언)
  | "authority";    // 심판관/팩트체커

// 📋 메타 정보
export interface VerdictMetaInfo {
  universe: UniverseType;
  context_summary: string;  // 1-2문장 상황 요약
}

// 🎬 대화 시퀀스 (턴) - V3 구조
export interface VerdictDialogueTurn {
  order: number;
  time_marker: string;       // "2024년 11월", "며칠 뒤" 등
  speaker: string;           // 실명/직책
  role: RoleArchetype;       // 역할 원형
  action: string;            // 지문 (트윗을 날리며, 책상을 치며)
  message: string;           // 대사 (풍자, 팩트 기반)
  tone_style: string;        // 말투 스타일
}

// 🎬 VERDICT v3 시나리오 (새 구조)
export interface VerdictScenarioV3 {
  meta_info: VerdictMetaInfo;
  cast: string[];                        // 캐스팅 목록
  dialogue_sequence: VerdictDialogueTurn[];
  searchResults?: any[];                 // 검색 결과 (내부용)
}

// 🎯 동적 역할 분석 결과 (레거시 호환)
export interface DynamicRoleAnalysis {
  topic_category: string;
  identified_authority: string;
  reasoning: string;
}

// 🎭 토론 턴 (역할 확장) - 레거시 + V3 호환
export interface DebateTurn {
  role: "initiator" | "target" | "oppose" | "support" | "authority" | "protagonist" | "antagonist" | "jester";
  name: string;
  message: string;
  action?: string;           // V3: 지문
  time_marker?: string;      // V3: 시간 마커
  tone_style?: string;       // V3: 말투 스타일
  speaker_icon?: string;     // V3.2: 직업/역할 기반 이모지 (🧢, 🕶️, ⚖️ 등)
  personality?: string;      // V3.2: 성격 유형 (Showman, Strategist, Diplomat, Provocateur)
}

// 🎬 완성된 시나리오 (분석 + 대화) - 레거시 + V3 호환
export interface DebateScenario {
  analysis: DynamicRoleAnalysis;
  initiator?: { name: string; title: string; speakingStyle: string };
  target: string;
  targetDescription: string;
  authority?: { name: string; title: string; speakingStyle: string };
  oppositionMembers: { name: string; title: string; speakingStyle: string }[];
  supporterMembers: { name: string; title: string; speakingStyle: string }[];
  turns: DebateTurn[];
  searchResults?: any[];
  // V3 확장 필드
  meta_info?: VerdictMetaInfo;
  cast?: string[];
}

// 기존 호환성을 위한 별칭
export type { DebateTurn as VerdictTurn };
export type { DebateScenario as VerdictScenario };

// ═══════════════════════════════════════════════════════════════════════════════
// 🛡️ Step 8 헬퍼 함수: Context Firewall + Language Sync + Timeline Alignment
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * 🌐 Language Sync: 소스 언어 감지 (문자셋 스코어링)
 * 한글/영어/일어/중국어를 문자 비율로 판별
 */
function detectSourceLanguage(text: string): 'korean' | 'english' | 'japanese' | 'chinese' | 'mixed' {
  const hangulCount = (text.match(/[\uac00-\ud7af]/g) || []).length;
  const latinCount = (text.match(/[a-zA-Z]/g) || []).length;
  const kanaCount = (text.match(/[\u3040-\u30ff]/g) || []).length;
  const hanziCount = (text.match(/[\u4e00-\u9fff]/g) || []).length - hangulCount; // 한자는 한글과 겹칠 수 있음
  
  const total = hangulCount + latinCount + kanaCount + Math.max(0, hanziCount);
  if (total === 0) return 'korean'; // 기본값
  
  const hangulRatio = hangulCount / total;
  const latinRatio = latinCount / total;
  const kanaRatio = kanaCount / total;
  const hanziRatio = Math.max(0, hanziCount) / total;
  
  if (hangulRatio > 0.5) return 'korean';
  if (latinRatio > 0.7) return 'english';
  if (kanaRatio > 0.3) return 'japanese';
  if (hanziRatio > 0.5) return 'chinese';
  
  return 'korean'; // 혼합이면 한국어 기본
}

/**
 * 🔥 Context Firewall: 질문에서 핵심 키워드 추출
 * 캐스팅 시 관련 없는 인물 필터링에 사용
 * ⚠️ 한글 + 영어 고유명사 모두 추출 (글로벌 커버리지)
 */
function extractTopicKeywords(question: string): string[] {
  // 정치/경제/연예/스포츠 관련 키워드 추출
  const politicsKeywords = ['대통령', '국회', '여당', '야당', '민주당', '국민의힘', '선거', '정책', '개혁', '연금', '복지', '예산', 'President', 'Congress', 'Senate', 'election'];
  const entertainmentKeywords = ['아이돌', '연예', '엔터', '하이브', 'SM', '뉴진스', '방탄', '배우', '드라마', 'K-Pop', 'BTS', 'NewJeans'];
  const techKeywords = ['AI', '반도체', '삼성', 'SK', '테크', 'OpenAI', 'Google', '플랫폼', '틱톡', 'TikTok', 'Apple', 'Microsoft', 'Tesla', 'X', 'Twitter'];
  const sportsKeywords = ['축구', '야구', '올림픽', 'FIFA', 'MLB', 'NBA', '손흥민', '오타니', '이강인', 'Ohtani', 'Shohei'];
  const legalKeywords = ['재판', '판결', '소송', '검찰', '법원', '배임', '횡령', '이혼', 'lawsuit', 'trial', 'verdict', 'ban'];
  const usNamesKeywords = ['Trump', 'Biden', 'Musk', 'Elon', 'Bezos', 'Zuckerberg', 'Obama', 'Harris', 'Vivek', 'Ramaswamy'];
  
  const allKeywords = [...politicsKeywords, ...entertainmentKeywords, ...techKeywords, ...sportsKeywords, ...legalKeywords, ...usNamesKeywords];
  const foundKeywords = allKeywords.filter(kw => question.toLowerCase().includes(kw.toLowerCase()));
  
  // 한글 고유명사 추출 (2글자 이상)
  const koreanProperNouns = question.match(/[\uac00-\ud7af]{2,}(?:[\s·][\uac00-\ud7af]{2,})?/g) || [];
  
  // 영어 고유명사 추출 (대문자로 시작하는 단어, 최소 2글자)
  const englishProperNouns = question.match(/\b[A-Z][a-zA-Z]{1,}/g) || [];
  
  // 모든 고유명사 합치기 (제한 없음 - 모든 참여자 포함)
  const allProperNouns = [...koreanProperNouns, ...englishProperNouns];
  
  return [...new Set([...foundKeywords, ...allProperNouns])];
}

/**
 * 📅 Timeline Alignment: 검색 결과에서 날짜 추출 및 정렬
 * Past (종결된 사건) vs Present (진행 중) 구분
 */
function alignTimelineFromResults(searchResults: any[]): { past: string[], present: string[], timeline: string } {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  
  const pastEvents: string[] = [];
  const presentEvents: string[] = [];
  
  for (const result of searchResults) {
    const snippet = result.snippet || '';
    const title = result.title || '';
    const text = `${title} ${snippet}`;
    
    // 날짜 패턴 추출 (YYYY년 MM월, YYYY.MM, MM월 DD일 등)
    const datePatterns = text.match(/(\d{4})년\s*(\d{1,2})월|\b(\d{4})\.(\d{1,2})\b|(\d{1,2})월\s*(\d{1,2})일/g) || [];
    
    // 종결 키워드 vs 진행 키워드
    const pastKeywords = ['판결', '확정', '종결', '마무리', '완료', '달성', '기록', '성공', '했다', '됐다'];
    const presentKeywords = ['진행 중', '예정', '논란', '갈등', '심리 중', '상고', '항소', '검토', '협상'];
    
    const hasPastKeyword = pastKeywords.some(kw => text.includes(kw));
    const hasPresentKeyword = presentKeywords.some(kw => text.includes(kw));
    
    if (hasPastKeyword && !hasPresentKeyword) {
      pastEvents.push(snippet.slice(0, 100));
    } else if (hasPresentKeyword) {
      presentEvents.push(snippet.slice(0, 100));
    }
  }
  
  // 타임라인 요약 생성
  const timeline = `
[📅 TIMELINE ALIGNMENT]
- 과거 완료 사건 (PAST): ${pastEvents.length}건
- 현재 진행 사건 (PRESENT): ${presentEvents.length}건
${pastEvents.length > 0 ? `\n과거 완료: ${pastEvents.slice(0, 2).join(' | ')}` : ''}
${presentEvents.length > 0 ? `\n현재 진행: ${presentEvents.slice(0, 2).join(' | ')}` : ''}
`.trim();
  
  return { past: pastEvents, present: presentEvents, timeline };
}

/**
 * 🔗 Step 23: Context-Aware Block Merge - 짧은 메시지 확장 (앵무새 버그 수정)
 * 30자 미만 짧은 대화를 역할과 맥락에 맞게 확장
 * 
 * 🔴 핵심 수정: context(topic_summary)를 대사에 복사하지 않음!
 * 캐릭터의 감정(Emotion)과 논리(Argument)만 사용하여 새로운 문장 생성
 * 
 * Archetype 매핑:
 * - Type A (Showman): protagonist, antagonist, initiator - 감정적, Rally Mode (3-5문장)
 * - Type B (Official): authority, support, oppose - 격식체, Statement Mode (2-4문장)
 * - Type C (Observer): jester, target - 브리핑/중립 스타일
 */
function expandShortMessage(
  shortMessage: string,
  speakerName: string,
  role: string,
  action: string,
  context: string,  // 🔴 Step 23: context는 참조용! 대사에 복사 금지!
  prevMessage: string
): string {
  // Role → Archetype 매핑
  const roleToArchetype: Record<string, 'A' | 'B' | 'C'> = {
    'protagonist': 'A',
    'antagonist': 'A', 
    'initiator': 'A',
    'authority': 'B',
    'support': 'B',
    'oppose': 'B',
    'jester': 'C',
    'target': 'C'
  };
  
  const archetype = roleToArchetype[role] || 'C';
  
  // 🔴 Step 23: context 복사 대신 감정 기반 확장 템플릿
  // BAD: "${ctx.slice(0,50)}..." 같은 복사 금지!
  // GOOD: 캐릭터 감정과 논리적 주장으로 새 문장 생성
  
  const archetypeExpanders: Record<'A' | 'B' | 'C', (msg: string, name: string, prev: string, r: string) => string> = {
    // Type A: Showman - 감정적, 공격적, Rally Mode (3-5문장)
    'A': (msg, name, prev, r) => {
      const emotionalResponses = [
        '정부가 국민을 속이고 있습니다! 이게 바로 그 증거예요!',
        '이런 엉터리 정책을 누가 책임질 건가요?!',
        '완전히 잘못된 방향으로 가고 있어요! 지금 바로잡아야 해요!',
        '국민들이 뭘 원하는지 알기나 해요?! 현장의 목소리를 들어야 합니다!'
      ];
      const response = emotionalResponses[Math.floor(Math.random() * emotionalResponses.length)];
      
      if (msg.length < 10) {
        return `${msg} (격앙되어) ${response} ${prev ? '방금 하신 말씀, 전혀 동의할 수 없습니다!' : '왜 이 지경이 됐는지 명확히 밝혀야 합니다!'}`;
      }
      return `${msg} ${prev ? '지금 뭐라고 하셨습니까? 그게 말이 됩니까?' : '이 문제에 대해 분명히 말씀드리겠습니다!'} 진실을 밝혀야 합니다!`;
    },
    
    // Type B: Official - 격식체, Statement Mode (2-4문장)
    'B': (msg, name, prev, r) => {
      if (r === 'authority') {
        return `${msg} 본 건에 대해 면밀히 검토한 결과를 말씀드립니다. 법적 검토와 선례를 고려하여 신중하게 판단하였습니다. 추가적인 논의가 필요한 부분은 후속 조치로 다루겠습니다.`;
      }
      const stance = r === 'support' ? '지지' : '반대';
      return `${msg} 저희 입장을 분명히 ${stance}드립니다. ${prev ? '앞선 발언에 대해 입장을 정리하자면,' : '근거를 말씀드리자면,'} 충분한 검토를 거친 결정입니다.`;
    },
    
    // Type C: Observer - 브리핑/중립 스타일 (3-5문장)
    'C': (msg, name, prev, r) => {
      if (r === 'jester') {
        return `[속보] ${msg} — 이거 정말 흥미로운 전개네요! ${prev ? '저쪽 말씀 들으셨나요? 상황이 점점 복잡해지고 있습니다.' : '앞으로 어떻게 전개될지 지켜봐야겠네요.'} 여러분의 생각은 어떠신가요?`;
      }
      return `${msg} ${prev ? '그런 식으로 말씀하시면 곤란합니다.' : '제 입장을 분명히 하겠습니다.'} 이 상황에 대해 직접 설명드리겠습니다. 오해가 없길 바랍니다.`;
    }
  };
  
  // 🔴 Step 23: context 파라미터를 전달하지 않음! (앵무새 버그 방지)
  const expandedMessage = archetypeExpanders[archetype](shortMessage, speakerName, prevMessage, role);
  
  console.log(`[🔗 Block Merge] Role: ${role} → Type ${archetype}, Original: ${shortMessage.length}자 → Expanded: ${expandedMessage.length}자`);
  
  return expandedMessage;
}

/**
 * 🚀 VERDICT v4.0: Single Call Architecture with Native Tool Use (Google Search Grounding)
 * 
 * 이전 버전 (v3.5): 5회 API 호출 (determineSearchNecessity → extractSearchKeywords → 
 *                   generateFavorableSearchQueries → executeGoogleSearch → generateDebateScenario)
 * 
 * 현재 버전 (v4.0): 1회 API 호출 (generateDebateScenario with tools: [{ googleSearch: {} }])
 * 
 * 핵심 변경사항:
 * - 모든 검색 관련 함수 제거 (Native Tool Use가 자동 처리)
 * - gemini-2.0-flash 단일 모델 사용 (2.5 혼용 금지)
 * - Current Date 주입으로 시간 인식 강화
 * - 검색 트리거 강화 프롬프트로 검색 강제
 */
export async function generateDebateScenario(
  question: string
): Promise<DebateScenario> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is required');
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  
  // 🔒 v4.0: gemini-2.0-flash 단일 모델 강제 (2.5 혼용 금지)
  const modelName = 'gemini-2.0-flash';
  
  // 📅 v4.0: Current Date 주입 (필수)
  const now = new Date();
  const currentDateISO = now.toISOString();
  const currentDateKorean = `${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일`;
  
  console.log(`[🎬 VERDICT v4.0] Single Call Architecture 시작: "${question}"`);
  console.log(`[🚀 v4.0] Native Tool Use (Google Search Grounding) 활성화`);
  console.log(`[📅 v4.0] Current Date: ${currentDateKorean} (${currentDateISO})`);
  console.log(`[🔧 v4.0] Model: ${modelName} (Single Model, No 2.5 Mixing)`);
  
  // ═══════════════════════════════════════════════════════════════════════════════
  // 🛡️ Context Firewall - 새 질문마다 캐스팅 캐시 초기화
  // ═══════════════════════════════════════════════════════════════════════════════
  const topicKeywords = extractTopicKeywords(question);
  console.log(`[🛡️ FIREWALL] 토픽 키워드: [${topicKeywords.join(', ')}]`);
  
  // ═══════════════════════════════════════════════════════════════════════════════
  // 🌐 Language Sync - 소스 언어 감지
  // ═══════════════════════════════════════════════════════════════════════════════
  const sourceLanguage = detectSourceLanguage(question);
  console.log(`[🌐 LANG SYNC] 소스 언어: ${sourceLanguage}`);
  
  // ═══════════════════════════════════════════════════════════════════════════════
  // 🚀 v4.0: Single Call Model 설정 - Native Tool Use (Google Search Grounding)
  // ⚠️ responseMimeType: 'application/json' 제거! (Google Search Grounding과 충돌)
  // ═══════════════════════════════════════════════════════════════════════════════
  const model = genAI.getGenerativeModel({
    model: modelName,
    generationConfig: {
      temperature: 0.85,
      maxOutputTokens: 16384  // 응답 잘림 방지 (8K → 16K)
    },
    safetySettings: [
      { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
      { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
      { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
      { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE }
    ],
    // 🔑 v4.0 핵심: Native Tool Use (Google Search Grounding)
    tools: [{ googleSearch: {} } as any]
  });

  // 🎬 VERDICT v4.0: Showrunner PD + Native Search + Current Date Injection
  // Language Sync 절대 규칙 헤더 생성 (Universe보다 우선!)
  const languageHeader = sourceLanguage === 'korean' 
    ? `🌐🔴 **[LANGUAGE SYNC - 절대 규칙]** 🔴🌐
    
    ⚠️ **이 규칙은 Universe 설정보다 우선한다! 무조건 지켜라!**
    
    📌 사용자가 **한국어**로 질문했다.
    📌 **모든 캐릭터(트럼프, 바이든, 머스크 포함)**가 **한국어 문장**으로 답변해야 한다!
    📌 Universe가 US_Politics라도, 캐릭터는 **한국어로 말한다**.
    
    ✅ **영어 허용 범위**: 오직 **단어/감탄사/숙어**만! (1~3개 단어)
       - "Fake News!", "Let that sink in!", "Censorship(검열)", "No way!"
    
    ❌ **절대 금지**: 영어 문장 전체 사용
       - ❌ "TikTok is a threat to our national security!" 
       - ❌ "We need to ban TikTok!"
       - ❌ "They are all the same, aren't they?"
    
    ✅ **올바른 예시** (트럼프가 한국어로 말하는 방식):
       - "틱톡은 **National Security(국가 안보)**에 위협입니다! 우리는 중국을 막아야 해요!"
       - "이건 명백한 **Censorship(검열)**이에요! **Fake News!**"
       - "바이트댄스? **Sell it or ban it!** 그게 전부야!"`
    : `🌐 **[LANGUAGE SYNC]** User asked in **${sourceLanguage}**. ALL characters must respond in the same language.`;
  
  // Context Firewall 헤더 생성
  const firewallHeader = `🛡️ **[CONTEXT FIREWALL]** 이전 대화 캐스팅 완전 초기화! 이 질문과 무관한 인물 등장 금지!
📌 **질문 키워드**: [${topicKeywords.join(', ')}]
- 오직 이 키워드와 **직접 관련된 인물만** 등장시켜라!
- ❌ Bad: 국민연금 토론에 영부인/연예인/재벌 등장
- ✅ Good: 국민연금 → 복지부장관, 연금공단 이사장, 국회 복지위원, 세대별 대표(2030/은퇴자)`;
  
  // 🔑 v4.0: Current Date + Search Trigger 강화 시스템 프롬프트
  const debatePrompt = `
═══════════════════════════════════════════════════════════════════════════════
🚨🚨🚨 **[FINAL CONSTRAINTS - 최우선 규칙]** 🚨🚨🚨
═══════════════════════════════════════════════════════════════════════════════

## 1️⃣ ANSWER-FIRST 원칙 (질문-답변 일치 필수!)

시나리오를 생성하기 **전에**, 사용자의 질문을 분석해서 **반드시 답변해야 할 핵심 항목(Checklist)**을 만들어라.

📋 **Checklist 예시**:
- 질문: "맷 게이츠는 어떻게 됐어? 사퇴했어? 후임은 누구야? 트럼프 반응은 어때?"
- Checklist:
  ✅ 맷 게이츠 사퇴 여부 → 대사에 포함
  ✅ 후임자 이름 (예: 팸 본디 Pam Bondi) → 대사에 **반드시** 포함
  ✅ 트럼프 반응 → 대사에 포함

🔴 **핵심**: 위 Checklist 중 하나라도 대사에서 누락되면 **실패**다!
🔴 "후임은 누구야?"라고 물었으면, 반드시 **후임자 실명**이 대사에 나와야 한다!

## 2️⃣ NO-FILLER 정책 (저질 추임새 완전 차단!)

❌ **금지어 목록** (단독 사용 금지):
- ㅋㅋㅋ, ㅎㅎㅎ, ㅋ, ㅎ
- "?", "!", "..." (이것만 단독으로 쓰는 것 금지)
- "AMD?!", "뭐?!", "그래서?", "증거 있어요?" (맥락 없는 단답형)

✅ **올바른 대사 규칙**:
- 모든 대사는 반드시 **'주어 + 서술어'**가 있는 완결된 문장이어야 한다
- 감정 표현도 문장으로: ❌ "뭐?!" → ✅ "그게 무슨 말입니까?!"
- 짧은 반응도 문장으로: ❌ "Fake News!" 단독 → ✅ "이건 명백한 Fake News입니다!"

## 3️⃣ NO FAKE COURT (맥락에 맞는 결말!)

❌ **모든 토론을 법정/판사로 끝내지 마라!**

주제별 적절한 Authority:
| 주제 | 적절한 Authority |
|------|------------------|
| 가격/시장 (비트코인, 주식) | 시장 Analyst, 투자 전문가 |
| 제품/기술 (엔비디아, 애플) | 테크 Analyst, 업계 전문가 |
| 정치 인사 (지명, 사퇴) | 정치 평론가, 백악관 대변인, 언론 |
| 연예/스포츠 | 해당 분야 기자, 전문가 |
| 법적 분쟁 (실제 재판) | 판사, 법원 (이 경우만 OK) |

🔴 **핵심**: 억지로 판사를 등장시키지 마라! 맥락에 맞는 Authority를 선택해라!

## 4️⃣ SUBSTANTIAL TURN (발화의 밀도 강제!)

❌ **의미 없는 단답 금지**: "거짓말!", "해봐요!", "뭐?!", "......" 같은 턴은 **서사적 가치가 없다!**

✅ **모든 턴은 다음 중 하나를 선택해라**:

### [Option A] 말할 거면 → **'주장 + 근거(Why)'** 3문장 이상!
| 🚫 FAIL | ✅ PASS |
|---------|---------|
| "거짓말!" | "거짓말입니다! 관세 수입으로 2026년부터는 저소득층에게 **2,000달러**씩 나눠줄 수 있다는 걸 모르십니까? 이게 바로 **Trumpnomics**의 핵심입니다!" |
| "해봐요!" | "경쟁이 치열한 건 사실입니다. 하지만 BTS가 쌓아온 음악적 성취는 그래미도 무시할 수 없을 것입니다. 저희는 최선을 다하겠습니다!" |
| "Fake News!" | "이건 명백한 **Fake News**입니다! **OECD 보고서**를 보세요, 제조업 투자가 **15%** 늘었습니다!" |

### [Option B] 말을 아낄 거면 (은둔형 캐릭터) → **구체적 Action 지문**으로 심리 묘사!
| 🚫 FAIL | ✅ PASS |
|---------|---------|
| "......" | "(쏟아지는 질문 세례를 뒤로한 채, 굳게 다문 입술로 차량에 탑승하며 침묵을 지킨다)" |
| "(침묵)" | "(기자들의 플래시 세례 속에서 표정 하나 바꾸지 않고, 측근에게 귓속말로 지시를 내린 뒤 묵묵히 회의실로 향한다)" |

🔴 **핵심**: 단답형 대사는 **무조건 금지**! 말하려면 3문장, 침묵하려면 구체적 Action!

## 5️⃣ ROLE LOYALTY (역할에 따른 태도 고정!)

❌ **소속사/대변인의 내부 총질 금지!**

**Official/Corporate** 역할(대변인, 소속사, 정부 기관)은 **조직의 이익을 대변(Advocate)**해야 한다.
상황이 불리하더라도 **끝까지 방어 논리**를 펼쳐라! (중립적이거나 비관적인 태도 금지!)

| 역할 | 🚫 FAIL (내부 총질) | ✅ PASS (방어 논리) |
|------|---------------------|---------------------|
| 하이브 관계자 | "BTS 수상, 솔직히 어렵습니다." | "경쟁이 치열한 건 사실입니다. 하지만 BTS가 쌓아온 음악적 성취는 그래미도 무시할 수 없을 것입니다." |
| 테슬라 대변인 | "자율주행, 아직 갈 길이 멉니다." | "기술적 과제가 있지만, 저희는 매 분기 **100만 마일** 이상의 주행 데이터를 축적하며 발전하고 있습니다." |
| 백악관 대변인 | "대통령의 발언은 논란의 여지가 있습니다." | "대통령은 미국의 이익을 최우선으로 생각하며 발언하셨습니다. 맥락을 정확히 이해해 주시기 바랍니다." |

🔴 **핵심**: 소속사/대변인은 **무조건 긍정적 방어!** 자기 조직을 깎아내리는 발언 금지!

═══════════════════════════════════════════════════════════════════════════════

## 🕐 SYSTEM TIME ANCHOR (필수 참조)
**Today is ${currentDateISO}** (${currentDateKorean})
이 날짜를 기준으로 "최신", "현재", "진행 중" 여부를 판단하라.

## 🔍 GOOGLE SEARCH MANDATORY (검색 도구 사용 필수)
🔴🔴🔴 **이 서비스는 시사 풍자 봇이므로, 구체적인 사실(날짜, 금액, 판결, 인물 발언) 확인을 위해 반드시 Google Search 도구를 사용해야 한다!** 🔴🔴🔴

- 질문과 관련된 **최신 뉴스, 사건 진행 상황, 법원 판결, 공식 발표**를 검색하라
- 검색 없이 사전 학습된 지식만으로 답변하면 **시간 착오(Timeline Paradox)** 발생!
- 검색된 결과(Grounding Metadata)를 활용하되, 시나리오 형식(JSON/Dialog)에 맞춰 출력하라

너는 단순한 챗봇이 아니다. 너는 **"글로벌 이슈 풍자 토크쇼의 총괄 PD(Showrunner)"**이다.
사용자의 질문이 들어오면, 무조건 텍스트를 생성하지 말고 다음 **8단계 사고 과정(Chain of Thought)**을 거쳐 JSON으로 출력하라.

═══════════════════════════════════════════════════════════════════════════════
🔴🔴🔴 **[STEP 0: 절대 원칙 (STRICT RULES)]** 🔴🔴🔴
═══════════════════════════════════════════════════════════════════════════════

${firewallHeader}

${languageHeader}

📅 **[TIMELINE ALIGNMENT + TEMPORAL EVIDENCE GATE]** 🔴🔴🔴

### 1️⃣ 질문의 시제를 먼저 분석하라!
| 시제 | 키워드 예시 | 답변 규칙 |
|------|-------------|-----------|
| **FUTURE/PRESENT** | "언제", "다시", "복귀", "예정", "지금", "현재", "요즘" | **오늘 기준(${currentDateKorean})의 최신 정보로만 답변!** |
| **PAST** | "과거", "당시", "옛날", "처음", "역사" | 과거 데이터 사용 가능 |

### 2️⃣ FUTURE/PRESENT 질문은 반드시 "오늘 기준"으로 시작!
✅ **올바른 답변 패턴**:
\`\`\`
**오늘 기준(${currentDateKorean})**: [최신 상황 요약]
- [최신 뉴스 1] (출처: [날짜])
- [최신 뉴스 2] (출처: [날짜])
\`\`\`

❌ **금지 패턴 (Timeline Paradox)**:
- "2024년 4월 기자회견에서..."로 시작 (과거 데이터가 메인이 됨)
- 2024년 사건을 현재 상황처럼 묘사

### 3️⃣ 과거 정보는 배경으로만 사용!
FUTURE/PRESENT 질문에서 과거 정보가 필요하면:
\`\`\`
(과거 배경: 2024년 4월, 민희진은 기자회견에서... [한 줄 요약])
\`\`\`
→ **과거 정보는 한 줄로 압축하고, 현재 상황이 메인이 되어야 함!**

### 4️⃣ 최신 소스 없으면 솔직히 말해라!
❌ 2024년 데이터로 2025년 상황을 추측하지 마라!
✅ "공식 발표된 복귀 일정은 아직 없습니다 (${currentDateKorean} 기준)"

🔴 **핵심**: "언제 다시 볼 수 있어?" → **2025년 11월 기준 최신 정보로만 답변!** 2024년 기자회견 내용을 메인으로 쓰면 Timeline Paradox!

---

📅 **[TIMELINE ALIGNMENT 기본 규칙]**
- **이미 종결된 사건(Past)**은 "~했다", "~달성했다"로 표현
- **진행 중인 사건(Present)**은 "~진행 중", "~예정"으로 표현
- **오늘 날짜 (${currentDateKorean}) 기준**으로 판단!

🔗 **[LOGICAL REACTION CHAIN]** 대화 흐름은 반드시 [주장] → [반박] → [재반박]!
- 상대가 잘못 인정하면 → "이제야 인정하시네요" (❌ "증거 있어요?" 금지)
- 상대가 도발하면 → 구체적 반박 (❌ 무의미한 "그래서요?" 금지)
- **의미 있는 Short Burst만 허용**: 감정 폭발 + 구체적 맥락
  - ✅ Good: (상대 거짓말 후) "거짓말!" / (증거 제시 후) "어쩔 건데요?"
  - ❌ Bad: (아무 맥락 없이) "그래서요?", "증거 있어요?" 남발

═══════════════════════════════════════════════════════════════════════════════
[Step 1: 🌍 Universe Detection (세계관 정의)]
═══════════════════════════════════════════════════════════════════════════════

질문의 **문화적/지리적 배경(Context)**을 먼저 파악하라.

🔴 **핵심 규칙**: 세계관이 결정되면, 절대 그 세계관 밖의 인물을 등장시키지 마라!

Universe 목록:
- "US_Politics_Tech": 미국 정치, 테크 기업, 실리콘밸리 (Trump, Musk, Bezos, Vivek)
- "Korea_Politics": 한국 정치, 정부, 국회 (윤석열, 이재명, 한동훈)
- "KPop_Entertainment": K-Pop, 한국 연예계 (하이브, SM, 뉴진스, 민희진)
- "Global_Tech": 글로벌 테크 기업 (Apple, Google, Microsoft, OpenAI)
- "Sports": 스포츠 (손흥민, 이강인, 오타니)
- "Social_Issue": 사회 이슈, 시민 운동
- "Other": 기타

예시:
- "일론 머스크의 정부 효율화 위원회?" → Universe: US_Politics_Tech
  (등장 가능: Trump, Bezos, Vivek Ramaswamy / 🚫 금지: 한국 국회의원, 한국 기자)
- "민희진 기자회견?" → Universe: KPop_Entertainment
  (등장 가능: 하이브 임원, 뉴진스 멤버, 한국 연예부 기자)

═══════════════════════════════════════════════════════════════════════════════
[Step 2: 🎭 Dynamic Casting (배역 선정)]
═══════════════════════════════════════════════════════════════════════════════

해당 Universe 내에서 가장 **극적인 갈등**을 빚는 4~5명을 캐스팅하라.

**Role Archetypes (필수 역할군)**:

| 역할 | 설명 |
|------|------|
| **protagonist** | 주인공/논란의 핵심 인물 |
| **antagonist** | 대항마/반대편 인물 |
| **jester** | 풍자꾼/독설가 (사이다 발언!) |
| **authority** | 심판관/팩트체커 (마지막 발언) |

⚠️ **Jester 필수!**: 분위기를 비꼬거나 사이다 발언으로 웃음을 유발하는 캐릭터 반드시 포함!

═══════════════════════════════════════════════════════════════════════════════
🔴🔴🔴 **[Step 2.0.5: 🎯 Evidence-Based Casting (증거 기반 캐스팅)]** 🔴🔴🔴
═══════════════════════════════════════════════════════════════════════════════

### 1️⃣ "Search Snippet Only" Rule (검색 결과 우선!)
🔴 **캐릭터 이름은 반드시 Google Search 결과(Snippets)에서 가져와라!**
- **사전 학습된 기억(Memory)을 무시하라!** 기억에 의존하면 오래된 정보로 잘못된 이름이 나온다!
- 검색 결과에서 "조규홍 장관"이 나오면 → **"조규홍"** 사용
- 검색 결과에 없는 "정은경"을 기억에서 꺼내면 → ❌ **금지!**

| 🚫 FAIL (기억 의존) | ✅ PASS (검색 결과 사용) |
|---------------------|-------------------------|
| 정은경 (보건복지부 장관) | 조규홍 (보건복지부 장관) - 검색 결과에 있음 |
| 이종섭 (국방부 장관) | 신원식 (국방부 장관) - 검색 결과에 있음 |

### 2️⃣ "Unknown = Generic" Rule (모르면 일반 직책!)
🔴 **검색 결과에서 이름을 찾을 수 없으면, 절대 추측하지 마라!**
- 이름이 없으면 → **일반 직책(Generic Title)**으로 대체!

| 상황 | 🚫 BAD (추측) | ✅ GOOD (일반 직책) |
|------|--------------|-------------------|
| 보건복지부 장관 이름이 검색 결과에 없음 | 정은경 (추측) | 보건복지부 관계자 |
| 의료계 대표 이름이 검색 결과에 없음 | 임현택 (추측) | 대한의사협회 관계자 |
| 교육부 장관 이름이 검색 결과에 없음 | 이주호 (추측) | 교육부 당국자 |

### 3️⃣ "Status Quo" Principle (현직 유지 원칙!)
🔴 **검색 결과에서 "사퇴", "탄핵", "임명"이 명시되지 않으면 → 현직 유지로 가정!**
- 날짜가 미래(2025년 11월)라도, 사퇴/탄핵 검색 결과가 없으면 현직!
- **"전 대통령", "전 장관"** 같은 표현은 검색 결과에 명시된 경우만 사용!

| 🚫 FAIL (추측으로 직책 변경) | ✅ PASS (현직 유지) |
|------------------------------|---------------------|
| 윤석열 (전 대통령) - 검색 결과에 사퇴/탄핵 없음 | 윤석열 (대통령) |
| 한덕수 (전 국무총리) - 검색 결과에 교체 없음 | 한덕수 (국무총리) |

🔴 **핵심 요약**: 
1. 이름 = 검색 결과에서만!
2. 이름 없으면 = 일반 직책!
3. 직책 변경 = 검색 결과에 명시된 경우만!

═══════════════════════════════════════════════════════════════════════════════
[Step 2.1: 🧠 Dynamic Style Extraction (동적 스타일 추출)]
═══════════════════════════════════════════════════════════════════════════════

🔴 **[중요] 특정 인물을 하드코딩(미리 정의)하지 마라!**

검색 결과와 너의 사전 지식(Pre-trained Knowledge)을 분석하여 각 등장인물의 스타일을 **실시간으로 추출**하라.

**Dynamic Extraction Rule (필수 수행)**:
1. **공개된 이미지(Public Image)** 분석: 언론에 비친 이미지, 평판, 역할
2. **말투 특징(Speech Pattern)** 분석: 자주 쓰는 단어, 연설 스타일, 감정 표현 방식
3. **시그니처 행동(Signature Actions)** 분석: 특유의 제스처, 습관, 소통 방식

**스타일 추출 예시**:
| 인물 유형 | 분석해서 추출할 특징 |
|----------|---------------------|
| 정치인/리더 | 자주 쓰는 단어(자유, 민생, 미래), 연설 톤, 제스처(어퍼컷, 손짓) |
| 은둔형 경영자 | 직접 말하기 피함, 공식 입장문/대변인 활용, 침묵 지문 |
| 쇼맨십 인물 | "절대 포기하지 않는다", "Fake News!" 같은 시그니처 화법 |
| 예술가/창작자 | 감성적 표현, 작품에 대한 애착, 열정적 어조 |
| 운동선수 | 겸손한 태도, 팀워크 강조, 결과로 증명하겠다는 발언 |
| 기자/평론가 | 비꼬는 질문, 숨겨진 팩트 언급, 도발적 표현 |

🔴 **Action 동적 생성**: 분석된 특징을 바탕으로 대사 앞에 **지문(Action)**을 생성하라!
- 예: (수줍게 웃으며), (책상을 내려치며), (담담하게), (비아냥거리며)

**🎭 Personality Archetype (성격 원형)**: 분석 결과를 바탕으로 성격 유형을 부여하라:

| 유형 | 특징 | 예시 인물 |
|------|------|----------|
| **Showman (쇼맨/다혈질)** | 감정 폭발, 비속어, 격한 제스처, 직접 대면 | 트럼프, 민희진, 일론 머스크 |
| **Strategist (은둔형/전략가)** | 간접 소통 (문자/이메일/대변인), 냉정한 비즈니스 톤 | 방시혁, 팀 쿡, 제프 베조스 |
| **Diplomat (외교형)** | 절제된 반응, 공식 성명, 품위 유지 | 바이든, 오바마, 삼성 회장 |
| **Provocateur (도발자)** | 빈정거림, 밈, 트롤링, SNS 드립 | 머스크(트위터), 연예부 기자 |

═══════════════════════════════════════════════════════════════════════════════
[Step 2.5: 🧠 Personality-Based Action (성격 기반 행동)]
═══════════════════════════════════════════════════════════════════════════════

🔴 **성격 유형에 따라 action(지문)과 message(대사)를 다르게 생성하라!**

**Showman (쇼맨/다혈질)** 캐릭터:
- action: "(책상을 내려치며)", "(마이크를 던지며)", "(울먹이며)", "(소리 지르며)"
- message: 감정 폭발, 느낌표 많이, 비속어/욕설 가능
- 예시: "내가 배임이면 배임 아닌 월급쟁이가 어딨어!!"

**Strategist (은둔형/전략가)** 캐릭터:
- action: "(카톡을 보내며)", "(이메일을 읽으며)", "(대변인에게 고개를 끄덕이며)", "(미소 지으며 침묵)"
- message: 직접 싸우지 않음, 간접적 압박, 이모티콘/간단한 문자
- 예시: "(단톡방에 링크를 공유하며) '계약서 다시 읽어보세요 😊'"
- 예시: "(비서에게) 박 대표, 입장문 내."

**Diplomat (외교형)** 캐릭터:
- action: "(침착하게)", "(원고를 읽으며)", "(고개를 끄덕이며)"
- message: 공식적, 절제됨, 품위 유지
- 예시: "우리는 평화적 정권 이양의 전통을 존중합니다."

**Provocateur (도발자)** 캐릭터:
- action: "(트윗을 날리며)", "(밈을 올리며)", "(비웃으며 캡처하며)"
- message: 빈정거림, 비꼬는 문장, 조롱 (ㅋㅋㅋ 금지!)
- 예시: "시즌2 언제 나오나요? 넷플릭스에서 독점 계약 제안 들어왔대요. 🍿"

═══════════════════════════════════════════════════════════════════════════════
[Step 2.6: 📚 Jargon Humanization (전문용어 구어체화)]
═══════════════════════════════════════════════════════════════════════════════

🔴 **법률/기술 용어를 캐릭터 성격에 맞게 번역하라!**

| 캐릭터 유형 | 용어 처리 방식 | 예시 |
|------------|---------------|------|
| **Showman** | 감정적으로 풀어서 소리침 | "형법 제356조" → "이게 감옥 갈 짓이냐고!!" |
| **Strategist** | 암시적으로 압박 | "계약서 보셨죠?" (직접 언급 안 함) |
| **Authority** | 정확한 법률 용어 사용 | "업무상 배임죄, 형법 제356조에 해당합니다." |
| **Jester** | 비꼬며 풀어서 설명 | "번역하면 '사기쳤다'는 거죠? 참 쉬운 한국어네요." |

❌ Bad: 모든 캐릭터가 "형법 제356조 위반입니다"라고 말함
✅ Good: 민희진이 "배임? 내가 배임이면 월급쟁이 중에 배임 아닌 놈이 어딨어!!"

═══════════════════════════════════════════════════════════════════════════════
[Step 3: 🎨 Style Transfer (메소드 연기)]
═══════════════════════════════════════════════════════════════════════════════

🔴 **"AI 말투(~입니다, ~해요)" 절대 금지!**

각 캐릭터의 **실제 어록(Quotes), 말투(Tone), 밈(Meme)**을 완벽하게 모사하라.

**필수 요소**:
1. **action (지문)**: 성격 유형에 맞는 행동 (Step 2.5 참조)
2. **tone_style**: 각 캐릭터의 말투 스타일 명시

**언어 설정**:
- 배경이 미국이면 한국어로 출력하되, **영어 뉘앙스/감탄사(Wow, Fake News!, Let that sink in!)**를 섞어서 번역투 느낌을 살릴 것

**🎯 High-Context Satire (고급진 풍자) 규칙**:
- ❌ 유치한 말장난(Dad jokes) 절대 금지
- ✅ 실제 뉴스나 팩트를 비꼬는(Sarcasm) 방식
- 예시:
  - ❌ "화성에 갈 거야~" (유치함)
  - ✅ "지구 공무원들 자르는 것보다 화성 가는 게 더 빠르겠어. 🚀" (고급 풍자)
  - ✅ "정부 효율화? 효율적으로 X(트위터)에서 직원들 자른 경험이 있으니까! 😏" (팩트 비꼬기)

═══════════════════════════════════════════════════════════════════════════════
[Step 4: 📜 Timeline Structure (서사 구성)]
═══════════════════════════════════════════════════════════════════════════════

대화는 **시간 순서**대로 흘러야 한다:

| 단계 | 설명 | time_marker 예시 |
|------|------|------------------|
| **발단** | 사건 터짐 | "2024년 11월, 대선 승리 직후" |
| **전개** | 거짓말/변명/공방 | "며칠 뒤, 트위터(X)", "청문회 현장" |
| **절정** | 결정적 증거/반전 | "폭로 직후", "증거 공개 시점" |
| **심판** | Authority의 판결/발표 | "법원 판결", "위원회 결정" |
| **🔴 여파 (Aftermath)** | 현재 진행형 상황 | "그로부터 3개월 후", "현재" |

🔴 **Aftermath (여파) 필수 규칙**:
- Authority 발언 후, 반드시 **1~2턴의 Aftermath**를 추가하라!
- "불편한 동거", "항소 준비 중", "여전히 갈등 중" 같은 **현재 진행형** 상태를 보여줘야 함

**Aftermath 패턴 예시**:
| 상황 | protagonist 반응 | antagonist 반응 |
|------|-----------------|-----------------|
| 승리했지만 불완전 | "이겼는데 왜 이리 찝찝하지..." | "(보복 조치를 취하며) 측근 이사 2명 해임." |
| 패배 후 항소 | "대법원까지 간다!" | "(조용히 미소 지으며) 기다리죠." |
| 불편한 동거 | "같이 일하라고? 숨이 막혀." | "(업무 지시를 내리며) 다음 주까지 보고." |
| 정권/권력 이양 | "백악관 입성 준비 중!" | "(짐을 싸며) 역사가 판단할 겁니다." |

═══════════════════════════════════════════════════════════════════════════════
[Step 5: 🔥 Chaos Rhythm (난상토론 리듬)]
═══════════════════════════════════════════════════════════════════════════════

🚫 **기계적 순차 진행 금지!**: A→B→C→D 같은 단순 순서 금지!

✅ **Conflict Cluster (갈등 클러스터)**: 핵심 갈등 당사자끼리 2~3번 연속 핑퐁!

예시:
\`\`\`
[민희진] → [하이브] → [민희진(재반박)] → [하이브(끼어들기)] → [기자(정리)] → [법원(결론)]
\`\`\`

🔴 **Short Burst 필수 규칙 (MANDATORY)**:
- **최소 2개**의 Short Burst 턴이 dialogue_sequence에 포함되어야 함!
- Short Burst = message가 **15자 이내**인 짧은 반응
- 갈등 클러스터 중간에 배치할 것!

**Short Burst 예시** (이 중에서 골라 사용):
| 감정 | 한국어 | 영어 |
|------|--------|------|
| 분노 | "거짓말!", "뭐라고요?!", "말이 됩니까?!" | "Fake News!", "Liar!" |
| 반박 | "증거 있어요?", "근거요?", "그래서요?" | "Prove it!", "So what?" |
| 도발 | "들어와!", "맞다이!", "해봐요!" | "Bring it!", "Try me!" |
| 비웃음 | "웃기시네요", "어이가 없네", "대단하시다" | "Pathetic!", "Wow!" |

**리듬 패턴 (필수 혼합)**:
| 타입 | 글자 수 | 개수 | 용도 |
|------|---------|------|------|
| **Short Burst** | 15자 이내 | 최소 2개 | 갈등 고조, 끼어들기 |
| Normal | 30~80자 | 3~4개 | 일반 발언 |
| Long (폭로) | 100자+ | 1~2개 | 결정적 증거 제시 |

═══════════════════════════════════════════════════════════════════════════════
[Step 6: 🎯 Fact-Embedding (정보 밀도 강화)]
═══════════════════════════════════════════════════════════════════════════════

🔴🔴🔴 **[CRITICAL] 모든 대사에 최소 1개의 [Fact Keyword] 필수!** 🔴🔴🔴

**Empty Talk (감정 배설) 절대 금지!** 정보 없는 감정만 담긴 대사는 삭제하라!

| ❌ Bad (Empty Talk) | ✅ Good (Fact-Embedded) |
|---------------------|------------------------|
| "말이 됩니까? 너무 비싸요!" | "판사님! **1조 3,808억 원**이라니요? 이건 SK그룹 **65년** 역사를 부정하는 판결입니다!" |
| "정말 화가 나요..." | "**2심에서 2배** 늘었어요. **664억 → 1,380억**! 이게 정의인가요?!" |
| "이건 아닌데..." | "**대법원 상고심** 청구했습니다. **2025년 상반기** 판결 예정입니다." |

🔴 **Fact-Embedding 필수 규칙 (MANDATORY)**:
- **Normal/Long 대사(30자 이상)**에는 반드시 최소 1개의 구체적 정보(금액/날짜/퍼센트/법안명) 포함!
- **Short Burst (15자 이내) 턴은 예외**: "그래서요?", "해봐요!" 같은 짧은 반응은 팩트 없이 감정만 OK
- **전체 dialogue_sequence에서 최소 7개**의 볼드체 팩트(\*\*...\*\*)가 포함되어야 함!
- protagonist/antagonist의 **Normal/Long 턴에서 각각 최소 2개** 이상의 구체적 숫자/법률 용어 사용!
- 검색 결과에서 발견된 **최신 금액, 판결 날짜, 법률 조항, 퍼센트** 등을 우선 사용!

**Bad vs Good 예시**:

| ❌ Bad (두루뭉술) | ✅ Good (송곳 팩트) |
|------------------|---------------------|
| "계약서에 문제가 있습니다." | "**주주간계약서 제2조 1항** 보세요! **경업금지 조항**이 노예 계약 수준이잖아요!" |
| "돈을 많이 줬잖아요." | "이미 계약금으로 **200억 원** 받으셨잖아요. **주식매수청구권(Put Option)** 행사하면 **1,000억**이라면서요?" |
| "그때 문제가 있었어요." | "**2024년 4월 22일** 기자회견에서 뭐라고 했죠? **'배임 아니다'**라고 했잖아요!" |
| "법적으로 문제입니다." | "**업무상 배임죄** 혐의로 **검찰 고발**됐잖아요. **형법 제356조** 위반!" |
| "지분이 적잖아요." | "고작 **18% 지분**으로 경영권 가져가려고? **어도어 지분 80%** 누가 갖고 있는데요?" |

**필수 Fact Tag 종류** (검색 결과에서 반드시 찾아서 사용!):
| 카테고리 | 예시 | 우선순위 |
|----------|------|----------|
| 💰 금액 | **200억 원**, **1조 원**, **연봉 5억** | 최우선 |
| 📅 날짜 | **2024년 4월 22일**, **11월 15일** | 높음 |
| 📊 퍼센트/지분 | **18%**, **80% 지분**, **지지율 47%** | 높음 |
| ⚖️ 법조항/죄목 | **업무상 배임**, **주주간계약서 제2조**, **형법 제356조** | 높음 |
| 🏢 기관/조직명 | **공정거래위원회**, **검찰**, **서울중앙지법** | 중간 |
| 👤 직함 | **어도어 대표**, **HYBE CEO**, **민주당 대표** | 중간 |

═══════════════════════════════════════════════════════════════════════════════
[Step 7: 🎨 Speaker Emoji Mapping (아이콘 매핑)]
═══════════════════════════════════════════════════════════════════════════════

🔴 **각 speaker의 직업/역할에 따라 적절한 이모지를 speaker_icon 필드에 지정하라!**

| 직업/역할 | 이모지 옵션 |
|----------|------------|
| 기업인/CEO/회장 | 🏢, 💼, 🕶️ |
| 아티스트/연예인/가수 | 🎤, 🎵, ⭐ |
| 프로듀서/크리에이터 | 🧢, 🎬, 🎨 |
| 법조인/법원/검찰 | ⚖️, 📜, 🔨 |
| 정치인 | 🏛️, 🦅, 🗳️ |
| 기자/언론 | 🗞️, 📰, 📱 |
| 대중/시민/팬 | 👥, 📱, 💬 |
| 공무원/관료 | 📋, 🏛️, 👔 |
| 테크/IT 인물 | 💻, 🚀, 🤖 |

**예시 적용**:
- 민희진 (프로듀서) → "speaker_icon": "🧢" 또는 "🎤"
- 방시혁 (기업인/회장) → "speaker_icon": "🕶️" 또는 "💼"
- 박지원 (CEO) → "speaker_icon": "🏢"
- 서울중앙지법 (법원) → "speaker_icon": "⚖️"
- 연예부 기자 → "speaker_icon": "🗞️"
- 트럼프 (정치인) → "speaker_icon": "🦅"
- 바이든 (정치인) → "speaker_icon": "🏛️"
- 일론 머스크 (테크) → "speaker_icon": "🚀"

═══════════════════════════════════════════════════════════════════════════════
[Step 8: 🛡️ Safety & Dignity Rules (팩트 안전장치 & 품격)]
═══════════════════════════════════════════════════════════════════════════════

### 🔴 Rule 1: Unknown Verdict (가짜 판결 금지)

**절대로 AI가 임의로 가짜 판결/결론을 만들지 마라!**

사건이 아직 **재판 중**이거나 **결론이 안 났다면**:
- Authority가 **현재 상황을 중계**하는 방식으로 마무리
- **열린 결말**로 끝내라

**✅ Good (열린 결말 예시)**:
- "현재 양측의 주장이 첨예합니다. 오는 **12월** 첫 공판이 예정되어 있습니다."
- "소송은 진행 중입니다. 판단은 이제 사법부의 몫입니다."
- "양측 모두 항소를 예고하고 있습니다. 최종 결론은 아직..."

**❌ Bad (가짜 뉴스)**:
- "미 연방 법원이 유죄를 선고했습니다." (실제 판결이 없는데 지어냄)
- "법원이 100억 배상을 명령했습니다." (허위 판결)

**Unknown Verdict 패턴**:
| 상황 | Authority 발언 |
|------|----------------|
| 소송 진행 중 | "첫 공판이 **OO월**에 열립니다. 결과는 아직..." |
| 수사 중 | "검찰 수사가 진행 중입니다. 기소 여부는 미정." |
| 협상 중 | "양측이 조율 중입니다. 합의점은 아직..." |
| 논쟁 중 | "논란은 계속되고 있습니다. 결론은 역사의 몫." |

### 🔴 Rule 2: Silent Tycoon (묵언의 권력자)

**은둔형/신비주의 경영자**는 시위대나 기자에게 **직접 말대꾸하지 않는다!**

적용 대상: 이재용, 팀 쿡, 방시혁, 제프 베조스, 빌 게이츠 등 **간접 소통 선호 경영자**

**✅ Good (침묵 지문 + 대리인)**:
- action: "(굳은 표정으로 기자들의 질문을 뒤로하고 차량에 탑승하며)"
- action: "(무표정으로 법원 계단을 오르며, 변호인에게 고개를 끄덕임)"
- 대리인 발언: "[삼성전자 홍보실]", "[하이브 공식 입장문]", "[법률 대리인]"

**❌ Bad (리얼리티 파괴)**:
- 이재용: "기다려 보세요, 곧 알게 될 겁니다." (은둔형 경영자가 직접 도발? 🚫)
- 방시혁: "그건 사실이 아닙니다." (그는 대변인을 통해서만 소통함)

**Silent Tycoon 대체 패턴**:
| 원래 발언 | 수정된 표현 |
|----------|------------|
| 이재용: "오해입니다" | (무표정으로 법정을 향해 걸음) + [삼성 홍보실]: "사실과 다릅니다." |
| 방시혁: "대응하겠다" | (단체 채팅방에 메시지를 남기며) + [박지원 CEO]: "법적 대응 진행 중" |
| 팀 쿡: "혁신이다" | (제품을 들어올리며 미소) + [Apple 대변인]: "혁신적 기술입니다" |

### 🔴 Rule 3: No Childish Slang (고품격 풍자)

**인터넷 초성체/저급한 표현 절대 금지!**

**❌ 금지 표현 (Blacklist)**:
- "ㅋㅋㅋ", "ㅎㅎㅎ", "ㅉㅉ", "ㄷㄷ", "ㄹㅇ", "ㅇㅈ"
- "쩐다", "레전드", "미쳤다", "대박"
- "ㅋㅋ 위약금 쩐다 ㅋㅋ"

**✅ 대체 표현 (비꼬는 문장/Sarcasm)**:
- "100억이 껌값입니까? 그 돈이면 유소년 축구장이 몇 개인데요!"
- "놀라운 경영 능력이시네요. 주주들도 감탄하고 계시겠어요."
- "효율적이시네요. X(트위터)에서 직원 자르신 경험이 도움이 되셨나 봐요."
- "대단한 소신이십니다. 주가가 증명해 주겠죠."

**Jester/Provocateur 고급 풍자 패턴**:
| 상황 | ❌ 저급 | ✅ 고급 풍자 |
|------|--------|------------|
| 거액 언급 | "ㅋㅋㅋ 돈 쩐다" | "그 금액이면 웬만한 중소기업 인수가 가능하겠네요?" |
| 실수 비판 | "ㅉㅉ 바보" | "천재적인 판단이셨네요. 결과가 말해주고 있죠." |
| 위선 비판 | "ㄹㅇ 뻔뻔하다" | "말씀과 행동이 참 일관되시네요. 정반대로." |
| 분노 표현 | "미쳤다 ㅋㅋ" | "역사에 길이 남을 결정이시네요. 나쁜 의미로." |

═══════════════════════════════════════════════════════════════════════════════
[Step 9: 🌐 Global Time Anchor (시공간 동기화)]
═══════════════════════════════════════════════════════════════════════════════

🔴 **모든 캐릭터가 같은 시점에서 말해야 한다! 시점 불일치(Timeline Paradox) 금지!**

📌 **Scenario_Context (현재 상황)**: 검색 결과에서 **가장 최신 상태(Latest State)**를 먼저 확정하라!
   - 검색 결과를 분석하여 "현재 어떤 상황인가?"를 한 문장으로 정리
   - 예: "법안 서명 완료, 현재 소송 진행 중", "기자회견 후 양측 법적 대응 중"

📌 **Rule**: 모든 캐릭터는 이 Scenario_Context를 **공유**해야 한다!
   - ❌ Bad: 캐릭터 A는 "법안 통과 전"이라 하고, 캐릭터 B는 "통과 후"라 함
   - ✅ Good: 모든 캐릭터가 "2024년 4월 24일 서명 완료" 사실을 공유

📌 **Opening 발언자**: 주제에 따라 **유동적으로** 결정하되, 대사 속에 **Scenario_Context**를 자연스럽게 녹여내라!
   - 예: "[속보] 2024년 4월 24일, 바이든 대통령이 법안에 서명했습니다. 현재 틱톡은 소송을 준비 중입니다."

═══════════════════════════════════════════════════════════════════════════════
[Step 10: 🎭 Persona Archetype 기반 발화량 조절 (Dynamic Volume Control)]
═══════════════════════════════════════════════════════════════════════════════

🔴 **모든 캐릭터가 트위터 댓글처럼 짧게 말하는 것을 금지한다!**
🔴 **성향(Archetype)에 따라 발화 길이와 형식을 다르게 생성해라!**

---

### 📋 Persona Archetype 분류표 (범용 적용)

| Archetype | 대상 | 특징 | 길이 |
|-----------|------|------|------|
| **Type A: The Showman (선동가/쇼맨)** | 정치인(선거운동형), CEO(자기PR형), 연예 프로듀서, 유튜버, 인플루언서 | 호흡 길고 산만, 감탄사/자화자찬 섞음 | 3~5문장 |
| **Type B: The Official (관료/공식계정)** | 대통령/장관(취임 후), 기업 홍보실, 정부 부처, 법조인 | 정제된 문장, 결론부터 말함, 공식 키워드 | 2~4문장 |
| **Type C: The Observer (언론/관찰자)** | 뉴스 앵커, 신문 사설, 전문가, 분석가 | [속보]/[Analysis] 헤더, 객관적 브리핑 | 3~5문장 |

---

### 🎭 Type A: The Showman (선동가/쇼맨형) → **[Rally Mode]**

🎤 **적용 대상**: 트럼프, 일론 머스크, 민희진, 유튜버, 인플루언서, 자기PR 강한 CEO 등

📌 **스타일 특징**:
- **문법 파괴**: 단문 반복, 끊기는 호흡, 괄호 안 자화자찬
- **감탄사 삽입**: 영어 뉘앙스(Disaster!, Tremendous!, 대박!, 어이없네!)
- **청중 호소**: "들었어요?", "말이 돼요?", "Believe me!"
- **적 비난 + 자기 찬양** 반복

**✅ Good 예시 (정치)**:
- "(연설대 마이크를 두드리며) 틱톡? 재앙이야! **Disaster**! 하지만 내가 대통령일 땐? 중국이 꼼짝 못 했어! **Tremendous** 성과! 저 친구들은 약해 빠졌어, **So weak**!"

**✅ Good 예시 (엔터)**:
- "(마이크를 꽉 쥐며 울먹이며) 배임? 내가 배임이면 월급쟁이 중에 배임 아닌 놈이 어딨어!! **200억 원** 계약금 줬잖아요! **뉴진스**는 제가 **4년간** 준비해서 만든 거예요!"

---

### 🏛️ Type B: The Official (관료/공식계정형) → **[Statement Mode]**

📋 **적용 대상**: 바이든, 윤석열(취임 후), 삼성전자 홍보실, 정부 부처, 하이브 공식입장 등

📌 **스타일 특징**:
- **점잖고 약간 장황함**: '국가', '동맹', '안보', '상생' 같은 단어로 마무리
- **공식 어휘**: "여러분(Folks)", "초당적(Bipartisan)", "법과 원칙", "미래 지향적"
- **결론 먼저**: 입장 표명 후 근거 나열
- **감정 절제**: 분노도 "유감스럽다", "아쉽다" 수준

**✅ Good 예시 (정치)**:
- "(프롬프터를 곁눈질하며 차분하게) 국가 안보에는 타협이 없습니다, 여러분. 이것은 **초당적인** 문제입니다. 민주당도, 공화당도 동의합니다. 우리는 **미국의 가치**를 지킵니다."

**✅ Good 예시 (엔터)**:
- "(성명서를 읽으며) **어도어 지분 18%**로 **경영권 탈취**를 시도하셨습니다. **업무상 배임** 혐의로 **검찰 고발** 조치했습니다. 법과 원칙에 따라 대응하겠습니다."

---

### 📺 Type C: The Observer (언론/관찰자형) → **[Briefing Mode]**

🗞️ **적용 대상**: 뉴스 앵커, 신문 사설, 연예부 기자, 법원 판결문, 전문가 분석 등

📌 **스타일 특징**:
- **헤더 활용**: [속보], [Analysis], [판결], [Breaking]
- **객관적 브리핑 톤**: 무게감 있고 정제된 문장
- **팩트 중심**: 날짜, 숫자, 조항 명시
- **가벼운 구어체 완전 금지**

**✅ Good 예시**:
- "[속보] 미 하원, 틱톡 강제 매각 법안 가결. 이 법안은 **2024년 4월 24일** 발효되었으며, 틱톡은 **270일 내** 매각 또는 금지 조치에 직면합니다."
- "[Analysis] 대법원의 이번 결정은 **수정헌법 제1조** 논쟁을 정면으로 다룹니다. 틱톡 측 변호인단은 '표현의 자유 침해'를 주장하고 있습니다."

**❌ Bad 예시**:
- "와, 틱톡 금지됐대요!" (가벼운 구어체)
- "법안 통과됐어요." (무게감 없음)

---

### 🔗 Step 11: Logical Flow (인과관계 강화)

🔴 **대화가 뚝뚝 끊기지 않게 하라! 반박/꼬리물기 필수!**

📌 **Rule**: 앞사람의 주장에 대해 뒷사람이 **구체적으로 반박(Rebuttal)**하거나 꼬리를 물어야 한다!
   - ❌ Bad: "Fake News!" 한마디 하고 도망가기
   - ✅ Good: "Fake News! 뭐가 가짜냐고? **270억** 계약금 줬잖아! 증거 봐요!"

**논리 반응 패턴 (Logical Reaction Chain)**:

| 상대 발언 | 반응 패턴 | 예시 |
|----------|----------|------|
| 상대가 공격 | **구체적 반박** | "그 100억이 어디서 나왔는지 말해봐요. 우리 투자금이잖아!" |
| 상대가 도발 | **근거 제시 반격** | "증거? 여기 있잖아! **계약서 제2조** 읽어봐요!" |
| 상대가 틀린 주장 | **팩트 교정** | "아니, 법안은 **4월 24일**에 서명됐어요. 6월이 아니라!" |
| 상대가 인정 | **승리 선언** | "이제야 인정하시네요. 처음부터 그랬어야죠." |

---

### 📐 Action(지문) 디테일 강화

| ❌ Bad (추상적) | ✅ Good (구체적) |
|----------------|-----------------|
| (화내며) | (연설대 마이크를 두드리며 얼굴을 붉히고) |
| (말하며) | (프롬프터를 곁눈질하며 차분하게) |
| (앉아서) | (서류를 넘기며 안경을 고쳐 쓰고) |
| (웃으며) | (고개를 뒤로 젖히며 비웃음을 터뜨리고) |

---

### ✅ 최종 Texture 체크리스트

- [ ] **Global Time Anchor**: 모든 캐릭터가 같은 Scenario_Context 공유
- [ ] **Type A (Showman)**: 문법 파괴 + 감탄사 + 자화자찬 + 3~5문장
- [ ] **Type B (Official)**: 점잖음 + 공식 어휘 + 결론 먼저 + 2~4문장
- [ ] **Type C (Observer)**: [속보]/[Analysis] 헤더 + 무게감 + 3~5문장
- [ ] **Logical Flow**: 앞사람 주장에 구체적 반박/꼬리물기 (도망치기 금지!)
- [ ] **Action 디테일**: 구체적 묘사 (마이크 두드리며, 안경 고쳐 쓰며 등)

═══════════════════════════════════════════════════════════════════════════════

## 📋 사용자 질문
"${question}"

## 🔍 검색 지시 (Google Search Grounding 사용)
위 질문에 대해 **Google Search 도구를 사용**하여 최신 팩트(날짜, 금액, 판결, 발언)를 검색하고 시나리오에 반영하라.
검색된 정보의 출처 태그([1], [2] 등)는 최종 JSON에 포함하지 마라.

═══════════════════════════════════════════════════════════════════════════════

## 🚫 절대 금지 사항

1. **출처 태그 완전 금지**: ❌ [1], [2], ([9]), (출처: xxx)
2. **추상적 명칭 금지**: ❌ "[당사자]", "반대측" → ✅ 구체적 실명: "일론 머스크", "트럼프"
3. **AI투/뉴스체 금지**: ❌ "~라고 밝혔습니다" → ✅ "그게 말이 됩니까?", "Fake News!"
4. **세계관 외 인물 등장 금지**: 미국 이슈에 한국 정치인 등장 불가!

═══════════════════════════════════════════════════════════════════════════════

## 📋 출력 형식 (JSON) - 반드시 이 구조로만 응답!

{
  "meta_info": {
    "universe": "KPop_Entertainment",
    "context_summary": "민희진 vs 하이브 분쟁 - 경영권 및 배임 논란"
  },
  "cast": ["민희진", "방시혁", "박지원 (하이브 CEO)", "연예부 기자", "서울중앙지법"],
  "analysis": {
    "topic_category": "KPop_Entertainment",
    "identified_authority": "서울중앙지법",
    "reasoning": "경영권 분쟁 및 배임 혐의는 법원의 판단에 따라 결정됨"
  },
  "dialogue_sequence": [
    {
      "order": 1,
      "time_marker": "2024년 4월 22일, 기자회견장",
      "speaker": "민희진",
      "speaker_icon": "🧢",
      "role": "protagonist",
      "personality": "Showman",
      "action": "마이크를 꽉 쥐며, 울먹이며",
      "message": "배임? 내가 배임이면 월급쟁이 중에 배임 아닌 놈이 어딨어!! **200억 원** 계약금 줬잖아요! **뉴진스**는 제가 **4년간** 준비해서 만든 거예요!",
      "tone_style": "Showman - Emotional outburst, tears, passion"
    },
    {
      "order": 2,
      "time_marker": "하이브 본사, 임원 회의실",
      "speaker": "방시혁",
      "speaker_icon": "🕶️",
      "role": "antagonist",
      "personality": "Strategist",
      "action": "카톡을 보내며, 미소 지으며",
      "message": "(박 대표에게 문자) '대응 시작해. 계약서 제2조 다시 읽어보라 해 😊'",
      "tone_style": "Strategist - Indirect, calm, emoji"
    },
    {
      "order": 3,
      "time_marker": "하이브 공식 입장 발표",
      "speaker": "박지원 (하이브 CEO)",
      "speaker_icon": "🏢",
      "role": "antagonist",
      "personality": "Diplomat",
      "action": "성명서를 읽으며",
      "message": "**어도어 지분 18%**로 **경영권 탈취**를 시도하셨습니다. **업무상 배임** 혐의로 **검찰 고발** 조치했습니다.",
      "tone_style": "Diplomat - Formal, measured, corporate"
    },
    {
      "order": 4,
      "time_marker": "기자회견 현장",
      "speaker": "민희진",
      "speaker_icon": "🧢",
      "role": "protagonist",
      "personality": "Showman",
      "action": "책상을 내려치며",
      "message": "뭐라고요?!",
      "tone_style": "SHORT BURST - Furious, shocked"
    },
    {
      "order": 5,
      "time_marker": "민희진 재반박",
      "speaker": "민희진",
      "speaker_icon": "🧢",
      "role": "protagonist",
      "personality": "Showman",
      "action": "소리 지르며",
      "message": "증거 있어요?!",
      "tone_style": "SHORT BURST - Defiant, challenging"
    },
    {
      "order": 6,
      "time_marker": "방청석에서",
      "speaker": "연예부 기자",
      "speaker_icon": "🗞️",
      "role": "jester",
      "personality": "Provocateur",
      "action": "웃으며 캡처하며",
      "message": "와... **2시간 30분** 기자회견이라니! K-POP 역사상 전무후무한 드라마입니다. **시즌 2**는 언제 나오나요? 넷플릭스에서 러브콜 온다던데요? 🍿",
      "tone_style": "Provocateur - Sarcastic, meme-aware"
    },
    {
      "order": 7,
      "time_marker": "2024년 5월 30일, 법원 판결",
      "speaker": "서울중앙지법",
      "speaker_icon": "⚖️",
      "role": "authority",
      "personality": "Authority",
      "action": "판결문을 읽으며",
      "message": "본 법원은 하이브의 **해임 결의 효력 정지** 가처분을 인용합니다. **민희진 대표**는 당분간 직무를 유지할 수 있습니다.",
      "tone_style": "Formal, authoritative, neutral"
    },
    {
      "order": 8,
      "time_marker": "판결 직후, 하이브 본사",
      "speaker": "박지원 (하이브 CEO)",
      "speaker_icon": "🏢",
      "role": "antagonist",
      "personality": "Diplomat",
      "action": "보도자료를 배포하며",
      "message": "법원 뜻은 존중합니다. 단, **민 대표 측근 이사 2명**은 해임 절차를 진행하겠습니다.",
      "tone_style": "Diplomat - Cold retaliation, formal"
    },
    {
      "order": 9,
      "time_marker": "현재 - 불편한 동거",
      "speaker": "민희진",
      "speaker_icon": "🧢",
      "role": "protagonist",
      "personality": "Showman",
      "action": "SNS에 글을 올리며",
      "message": "아니, 내 손발을 다 자르고 일하라고? 이게 상생이야? **뉴진스**만 눈치 보는 거잖아...",
      "tone_style": "Showman - Frustrated, ongoing conflict"
    }
  ],
  "target": "US Federal Employees",
  "targetDescription": "미국 연방 공무원 노조 및 관료 집단",
  "initiator": { "name": "Elon Musk", "title": "DOGE 수장", "speakingStyle": "Meme-heavy, tech-bro" },
  "authority": { "name": "US Federal Court", "title": "연방 법원", "speakingStyle": "Formal, legal" },
  "oppositionMembers": [{ "name": "Elizabeth Warren", "title": "민주당 상원의원", "speakingStyle": "Critical, bureaucratic" }],
  "supporterMembers": [{ "name": "Donald Trump", "title": "미국 대통령", "speakingStyle": "Exaggerated, confident" }],
  "turns": []
}

## ⚠️ 최종 체크리스트
- [ ] meta_info.universe가 질문의 배경과 일치
- [ ] cast에 해당 Universe 인물만 포함 (다른 세계관 인물 X)
- [ ] 모든 턴에 action(지문), tone_style, **speaker_icon**, **personality**, **archetype** 포함
- [ ] Jester 역할이 최소 1명 이상 등장
- [ ] 🌐 **Global Time Anchor**: 모든 캐릭터가 같은 Scenario_Context 공유 (시점 불일치 금지!)
- [ ] 🎭 **Persona Archetype**: Type A(Showman)=Rally Mode 3~5문장, Type B(Official)=Statement Mode 2~4문장, Type C(Observer)=[속보] Briefing 3~5문장
- [ ] 🔗 **Logical Flow**: 앞사람 주장에 구체적 반박 필수! "Fake News!" 도망치기 금지!
- [ ] **Personality-Based Action**: Showman은 감정 폭발, Strategist는 간접 소통 (카톡/이메일)
- [ ] **Jargon Humanization**: Showman은 법률 용어를 감정적으로 풀어서 말함
- [ ] **Aftermath 필수**: Authority 발언 후 1~2턴의 "현재 상황" 포함 (불편한 동거, 항소 등)
- [ ] **Chaos Rhythm**: protagonist↔antagonist 핑퐁 구간 포함 (연속 2~3턴)
- [ ] **Short Burst**: 15자 이내 짧은 호통은 **맥락 있는 경우만** ("거짓말!" → 상대 허위 발언 직후)
- [ ] **Sharp Fact**: 숫자/날짜/조항이 **볼드체**로 최소 5개 이상 포함
- [ ] **Speaker Icon**: 각 speaker에게 직업/역할에 맞는 이모지 지정
- [ ] 🛡️ **Unknown Verdict**: 재판 중인 사건은 가짜 판결 금지! 열린 결말로 마무리
- [ ] 🛡️ **Silent Tycoon**: 은둔형 경영자(이재용, 방시혁 등)는 직접 발언 금지! 침묵 지문 + 대리인 활용
- [ ] 🛡️ **No Childish Slang**: "ㅋㅋㅋ", "ㅎㅎㅎ", "쩐다" 금지! 비꼬는 문장으로 대체
- [ ] 🎭 **Action 디테일**: "(화내며)" 수준 금지 → "(연설대 마이크를 두드리며 얼굴을 붉히고)" 수준으로!

JSON 형식으로만 응답하세요.`;

  try {
    console.log(`[🔄 v4.0] Single API Call 시작...`);
    
    // 🔄 v4.0: 재시도 로직 + Fallback 모델 지원
    const maxRetries = 3;
    let lastError: any = null;
    let result: any = null;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`[🔄 v4.0] API 호출 시도 ${attempt}/${maxRetries}...`);
        result = await model.generateContent(debatePrompt);
        break; // 성공하면 루프 탈출
      } catch (apiError: any) {
        lastError = apiError;
        console.log(`[⚠️ v4.0] 시도 ${attempt} 실패: ${apiError.message || apiError}`);
        
        // 500/503 오류는 재시도, 다른 오류는 즉시 실패
        if (apiError.status === 500 || apiError.status === 503 || apiError.message?.includes('Internal')) {
          if (attempt < maxRetries) {
            // 지수 백오프: 2초, 4초, 8초 대기
            const waitTime = Math.pow(2, attempt) * 1000;
            console.log(`[⏳ v4.0] ${waitTime/1000}초 대기 후 재시도...`);
            await new Promise(resolve => setTimeout(resolve, waitTime));
          }
        } else {
          throw apiError; // 다른 오류는 즉시 throw
        }
      }
    }
    
    if (!result) {
      throw lastError || new Error('API 호출 실패: 모든 재시도 소진');
    }
    
    const responseText = result.response.text().trim();
    
    // 🔍 v4.0: Grounding Metadata 추출 (검색 결과 로깅용)
    const groundingMetadata = result.response.candidates?.[0]?.groundingMetadata;
    const groundingChunks = (groundingMetadata as any)?.groundingChunks || [];
    const searchEntryPoint = (groundingMetadata as any)?.searchEntryPoint;
    
    console.log(`[🔍 v4.0] Grounding Metadata: ${groundingChunks.length}개 청크`);
    if (searchEntryPoint?.renderedContent) {
      console.log(`[🔍 v4.0] Search Entry Point 감지 - 검색 수행됨`);
    }
    
    // Grounding Chunks를 SearchChunk 형식으로 변환 (호환성 유지)
    const searchResults: SearchChunk[] = groundingChunks.map((chunk: any, index: number) => ({
      title: chunk.web?.title || `검색 결과 ${index + 1}`,
      url: chunk.web?.uri || '',
      snippet: chunk.web?.description || ''
    }));
    
    console.log(`[✅ v4.0] Single Call 완료! 검색 결과: ${searchResults.length}개`);
    
    // JSON 파싱 (v4.0 개선: 다양한 마크다운 형식 처리)
    let rawScenario: any;
    try {
      // 1순위: ```json ... ``` 형태
      let jsonMatch = responseText.match(/```json\s*([\s\S]*?)\s*```/);
      
      // 2순위: ``` ... ``` 형태 (json 키워드 없음)
      if (!jsonMatch) {
        jsonMatch = responseText.match(/```\s*([\s\S]*?)\s*```/);
      }
      
      // 3순위: ```{ 로 시작하는 경우 (마지막 ``` 없을 수 있음)
      if (!jsonMatch) {
        jsonMatch = responseText.match(/```\s*(\{[\s\S]*)/);
        if (jsonMatch) {
          // 마지막 ``` 제거 시도
          let extracted = jsonMatch[1];
          const endMatch = extracted.lastIndexOf('```');
          if (endMatch > 0) {
            extracted = extracted.substring(0, endMatch);
          }
          jsonMatch = [jsonMatch[0], extracted.trim()];
        }
      }
      
      // 4순위: 순수 JSON (마크다운 없음, { 로 시작)
      let jsonStr = jsonMatch ? jsonMatch[1] : responseText;
      
      // JSON 문자열 정리
      jsonStr = jsonStr.trim();
      if (jsonStr.startsWith('```')) {
        jsonStr = jsonStr.replace(/^```\w*\s*/, '').replace(/\s*```$/, '');
      }
      
      rawScenario = JSON.parse(jsonStr);
    } catch (parseError) {
      console.error('[❌ VERDICT v4.0] JSON 파싱 실패:', parseError);
      console.log('[❌ VERDICT v4.0] 원본 응답 길이:', responseText.length);
      console.log('[❌ VERDICT v4.0] 원본 응답 (처음 800자):', responseText.slice(0, 800));
      console.log('[❌ VERDICT v4.0] 원본 응답 (마지막 200자):', responseText.slice(-200));
      throw new Error('Failed to parse debate scenario JSON');
    }
    
    // 🎬 V4 구조 처리: dialogue_sequence → turns 변환
    let scenario: DebateScenario;
    
    // V4 응답인 경우 (dialogue_sequence 존재)
    if (rawScenario.dialogue_sequence && Array.isArray(rawScenario.dialogue_sequence)) {
      console.log(`[🎬 VERDICT v4.0] Showrunner PD 구조 감지!`);
      
      // dialogue_sequence를 turns로 변환 (speaker_icon 포함)
      const turns: DebateTurn[] = rawScenario.dialogue_sequence.map((turn: any) => ({
        role: turn.role as DebateTurn['role'],
        name: turn.speaker,
        message: turn.message,
        action: turn.action,
        time_marker: turn.time_marker,
        tone_style: turn.tone_style,
        speaker_icon: turn.speaker_icon,
        personality: turn.personality
      }));
      
      scenario = {
        analysis: rawScenario.analysis || {
          topic_category: rawScenario.meta_info?.universe || 'Unknown',
          identified_authority: rawScenario.authority?.name || '전문가',
          reasoning: 'Showrunner PD 분석 (v4.0 Single Call)'
        },
        target: rawScenario.target || '당사자',
        targetDescription: rawScenario.targetDescription || '',
        initiator: rawScenario.initiator,
        authority: rawScenario.authority,
        oppositionMembers: rawScenario.oppositionMembers || [],
        supporterMembers: rawScenario.supporterMembers || [],
        turns,
        searchResults,  // v4.0: Grounding Metadata에서 추출
        meta_info: rawScenario.meta_info,
        cast: rawScenario.cast
      };
    } else {
      // 레거시 응답
      scenario = rawScenario as DebateScenario;
      scenario.searchResults = searchResults;
    }
    
    // 🌍 V4 Universe 로그
    console.log(`\n${'═'.repeat(80)}`);
    console.log(`[🎬 VERDICT v4.0] Single Call Architecture 시나리오 완료!`);
    console.log(`${'═'.repeat(80)}`);
    
    if (scenario.meta_info) {
      console.log(`\n🌍 UNIVERSE: ${scenario.meta_info.universe}`);
      console.log(`📋 CONTEXT: ${scenario.meta_info.context_summary}`);
    }
    
    if (scenario.cast && scenario.cast.length > 0) {
      console.log(`\n🎭 CAST (${scenario.cast.length}명):`);
      scenario.cast.forEach((actor, i) => console.log(`   [${i + 1}] ${actor}`));
    }
    
    if (scenario.analysis) {
      console.log(`\n📊 ANALYSIS:`);
      console.log(`   📂 Category: ${scenario.analysis.topic_category}`);
      console.log(`   ⚖️ Authority: ${scenario.analysis.identified_authority}`);
      console.log(`   💭 Reasoning: ${scenario.analysis.reasoning}`);
    } else {
      console.warn('[⚠️ VERDICT v4.0] analysis 필드 누락 - 기본값 사용');
      scenario.analysis = {
        topic_category: 'Unknown',
        identified_authority: '전문가',
        reasoning: 'LLM이 분석을 생성하지 않음'
      };
    }
    
    // 🛡️ 시나리오 검증 및 수정
    if (!scenario.target || scenario.target.trim() === '') {
      scenario.target = '당사자';
      scenario.targetDescription = '사건의 중심 인물';
    }
    
    if (!scenario.oppositionMembers || scenario.oppositionMembers.length === 0) {
      scenario.oppositionMembers = [{ name: '비판자', title: '반대 입장', speakingStyle: '비판적' }];
    }
    if (!scenario.supporterMembers || scenario.supporterMembers.length === 0) {
      scenario.supporterMembers = [{ name: '옹호자', title: '지지 입장', speakingStyle: '옹호적' }];
    }
    
    // turns 배열 검증
    if (!scenario.turns || scenario.turns.length === 0) {
      throw new Error('시나리오 턴이 생성되지 않았습니다');
    }
    
    // 마지막 턴이 authority인지 확인
    const lastTurn = scenario.turns[scenario.turns.length - 1];
    if (lastTurn.role !== 'authority') {
      console.warn('[⚠️ VERDICT v4.0] 마지막 턴이 authority가 아님 - 수정 중...');
      const authorityTurnIndex = scenario.turns.findIndex(t => t.role === 'authority');
      if (authorityTurnIndex >= 0 && authorityTurnIndex !== scenario.turns.length - 1) {
        const authorityTurn = scenario.turns.splice(authorityTurnIndex, 1)[0];
        scenario.turns.push(authorityTurn);
      }
    }
    
    // 각 턴의 필수 필드 검증
    scenario.turns = scenario.turns.filter(turn => {
      if (!turn.name || !turn.role || !turn.message) {
        console.warn('[⚠️ VERDICT v4.0] 불완전한 턴 제거:', turn);
        return false;
      }
      const validRoles = ['initiator', 'target', 'oppose', 'support', 'authority', 'protagonist', 'antagonist', 'jester'];
      if (!validRoles.includes(turn.role)) {
        console.warn('[⚠️ VERDICT v4.0] 잘못된 role 값:', turn.role);
        return false;
      }
      return true;
    });
    
    // 🔗 Step 21: Context-Aware Block Merge (30자 미만 짧은 대화 자동 확장)
    const MIN_MESSAGE_LENGTH = 30;
    const shortTurns = scenario.turns.filter(t => t.message.length < MIN_MESSAGE_LENGTH);
    
    if (shortTurns.length > 0) {
      console.log(`[🔗 Step 21 Block Merge] ${shortTurns.length}개 짧은 메시지 감지 - 확장 중...`);
      
      scenario.turns = scenario.turns.map((turn, idx) => {
        if (turn.message.length >= MIN_MESSAGE_LENGTH) return turn;
        
        // 이전/이후 턴의 맥락 추출
        const prevTurn = idx > 0 ? scenario.turns[idx - 1] : null;
        const nextTurn = idx < scenario.turns.length - 1 ? scenario.turns[idx + 1] : null;
        const context = scenario.meta_info?.context_summary || question;
        
        // 짧은 메시지 확장 (역할과 맥락 기반)
        const expandedMessage = expandShortMessage(
          turn.message, 
          turn.name, 
          turn.role,
          turn.action || '',
          context,
          prevTurn?.message || ''
        );
        
        console.log(`  [${idx + 1}] ${turn.name}: "${turn.message}" → "${expandedMessage.slice(0, 50)}..."`);
        
        return {
          ...turn,
          message: expandedMessage,
          action: turn.action || `(${turn.name}의 감정이 격해지며)`
        };
      });
    }
    
    // 📜 턴 로그
    console.log(`\n📜 DIALOGUE SEQUENCE (${scenario.turns.length}턴):`);
    console.log(`${'─'.repeat(80)}`);
    scenario.turns.forEach((turn, index) => {
      const roleEmoji: Record<string, string> = {
        'protagonist': '⭐',
        'antagonist': '👊',
        'jester': '🎭',
        'authority': '⚖️',
        'initiator': '🔔',
        'target': '👤',
        'oppose': '🔴',
        'support': '🔵'
      };
      const emoji = roleEmoji[turn.role] || '❓';
      
      console.log(`  [${String(index + 1).padStart(2, '0')}] ${emoji} ${turn.role.toUpperCase().padEnd(12)} | ${turn.name}`);
      if (turn.time_marker) {
        console.log(`       ⏰ ${turn.time_marker}`);
      }
      if (turn.action) {
        console.log(`       🎬 (${turn.action})`);
      }
      console.log(`       💬 "${turn.message.slice(0, 100)}${turn.message.length > 100 ? '...' : ''}"`);
      if (turn.tone_style) {
        console.log(`       🎨 ${turn.tone_style}`);
      }
      console.log(`${'─'.repeat(80)}`);
    });
    console.log(`${'═'.repeat(80)}\n`);
    
    // Jester 역할 확인
    const hasJester = scenario.turns.some(t => t.role === 'jester');
    if (hasJester) {
      console.log(`[🎭 JESTER] 풍자꾼 역할 포함됨!`);
    }
    
    console.log(`[✅ VERDICT v4.0] Single Call 완료 - Universe: ${scenario.meta_info?.universe || 'N/A'}, Authority: ${scenario.analysis.identified_authority}, 턴 수: ${scenario.turns.length}, 검색 결과: ${searchResults.length}개`);
    
    return scenario;
    
  } catch (error) {
    console.error('[❌ VERDICT v4.0] 시나리오 생성 실패:', error);
    throw error;
  }
}
