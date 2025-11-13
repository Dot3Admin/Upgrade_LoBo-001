import type { SearchChunk } from './snippetFilter';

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
    // Gemini Grounding API는 이미 routes.ts의 POST /api/group-chats/:id/search-sources에 구현되어 있음
    // 여기서는 해당 API를 재사용
    const { generateGeminiChatResponse } = await import('../gemini');
    
    // Gemini에게 검색만 요청 (답변은 무시)
    const searchPrompt = `다음 쿼리에 대한 검색 결과만 제공해주세요: "${query}"`;
    
    const response = await generateGeminiChatResponse({
      messages: [{ role: 'user', content: searchPrompt }],
      modelName: 'gemini-2.0-flash-exp',
      temperature: 0.35,
      systemPrompt: '검색 결과만 제공하세요.',
      useGrounding: true // Grounding 활성화
    });
    
    // Grounding 메타데이터에서 검색 결과 추출
    if (response.sources && response.sources.chunks) {
      return response.sources.chunks.map((chunk: any) => ({
        url: chunk.url || chunk.uri || '',
        title: chunk.title || 'Untitled',
        snippet: chunk.snippet || chunk.text || ''
      }));
    }
    
    return [];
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
