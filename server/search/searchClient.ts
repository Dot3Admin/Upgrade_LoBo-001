import type { SearchChunk } from './snippetFilter';
import { GoogleGenAI } from '@google/genai';

/**
 * 검색 캐시 (메모리 기반)
 */
const searchCache = new Map<string, {
  results: SearchChunk[];
  timestamp: number;
}>();

const CACHE_TTL_MS = 5 * 60 * 1000; // 5분

/**
 * 캐시 키 생성 (쿼리 문자열 포함)
 */
function generateCacheKey(query: string): string {
  // 쿼리 자체를 캐시 키로 사용 (정규화)
  return query.toLowerCase().replace(/\s+/g, '_').substring(0, 200);
}

/**
 * Google Search API 호출 (Gemini Grounding API 활용)
 * @param query 검색 쿼리
 * @returns 검색 결과 청크 배열
 */
export async function executeGoogleSearch(query: string): Promise<SearchChunk[]> {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error('[검색 클라이언트] GEMINI_API_KEY 환경변수 없음');
      return [];
    }

    // ✅ 새로운 @google/genai SDK 사용 (Google Search Grounding 지원)
    const ai = new GoogleGenAI({ apiKey });

    console.log(`[🔍 Google Search] 검색 시작: "${query}"`);
    
    // Google Search Grounding 활성화하여 검색 쿼리 실행
    const groundingTool = { googleSearch: {} };
    
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: query,
      config: {
        tools: [groundingTool]  // ✅ Google Search Grounding 활성화
      }
    });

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

    // groundingSupports에서 스니펫 매핑
    if (groundingMetadata.groundingSupports) {
      for (const support of groundingMetadata.groundingSupports) {
        const chunkIndex = support.groundingChunkIndices?.[0];
        if (chunkIndex !== undefined && chunks[chunkIndex] && support.segment?.text) {
          chunks[chunkIndex].snippet = support.segment.text;
        }
      }
    }

    console.log(`[✅ 검색 완료] ${chunks.length}개 결과 반환`);
    if (chunks.length > 0) {
      console.log('  샘플 소스:', chunks[0].title, '-', chunks[0].url);
    }
    
    return chunks;
    
  } catch (error) {
    console.error('[검색 클라이언트] Google Search 실패:', error);
    return [];
  }
}

/**
 * 캐싱이 적용된 검색 함수
 * @param agentId 에이전트 ID (로깅용)
 * @param query 검색 쿼리
 * @param normalizedQuestion 정규화된 질문 (사용 안 함, 호환성 유지)
 * @returns 검색 결과 청크 배열
 */
export async function searchWithCache(
  agentId: number,
  query: string,
  normalizedQuestion: string
): Promise<SearchChunk[]> {
  const cacheKey = generateCacheKey(query);
  
  // 캐시 확인
  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    console.log(`[🔍 검색 캐시 HIT] Agent ${agentId}: ${cacheKey.substring(0, 50)}...`);
    return cached.results;
  }
  
  // 캐시 미스 - 실제 검색 수행
  console.log(`[🔍 검색 캐시 MISS] Agent ${agentId}: ${query}`);
  const results = await executeGoogleSearch(query);
  
  // ⚠️ 빈 결과는 캐시하지 않음 (fallback 검색 허용)
  if (results.length > 0) {
    searchCache.set(cacheKey, {
      results,
      timestamp: Date.now()
    });
    console.log(`[💾 캐시 저장] ${results.length}개 결과 저장 (TTL: 5분)`);
  } else {
    console.log(`[⚠️ 캐시 생략] 빈 결과는 캐시하지 않음 (fallback 허용)`);
  }
  
  // 캐시 정리 (10분 이상 된 항목 제거)
  const now = Date.now();
  for (const [key, value] of searchCache.entries()) {
    if (now - value.timestamp > 10 * 60 * 1000) {
      searchCache.delete(key);
    }
  }
  
  return results;
}
