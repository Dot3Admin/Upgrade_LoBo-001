import type { SearchChunk } from './snippetFilter';
import { GoogleGenAI } from '@google/genai';
import { db } from '../db';
import { searchCache as searchCacheTable } from '@shared/schema';
import { eq, and, gt } from 'drizzle-orm';

/**
 * 캐시 TTL (30일)
 */
const CACHE_TTL_SECONDS = 30 * 24 * 60 * 60;

/**
 * 캐시 키 생성 (쿼리 문자열 정규화)
 */
function generateCacheKey(query: string): string {
  return query.toLowerCase().trim();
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
    
    // ✅ SDK 요구사항: contents는 배열 형식, tools는 config 내부
    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash-lite',
      contents: [{
        role: 'user',
        parts: [{ text: query }]
      }],
      config: {
        tools: [{ googleSearch: {} }]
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
 * 캐싱이 적용된 검색 함수 (DB 기반 영구 캐싱)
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
      
      // JSON 파싱하여 SearchChunk[] 반환
      try {
        const results = JSON.parse(cachedResults[0].resultContext) as SearchChunk[];
        console.log(`[✅ 캐시에서 복원] ${results.length}개 결과`);
        return results;
      } catch (parseError) {
        console.error('[❌ 캐시 파싱 실패] 캐시 데이터 손상, 재검색 수행');
      }
    }
    
    console.log(`[🔍 DB 캐시 MISS] Agent ${agentId}: ${query}`);
    
  } catch (dbError) {
    console.error('[❌ DB 캐시 조회 실패]', dbError);
  }
  
  // 2. 캐시 미스 - 실제 검색 수행
  const results = await executeGoogleSearch(query);
  
  // 3. 검색 결과를 DB에 저장 (빈 결과는 캐시하지 않음)
  if (results.length > 0) {
    try {
      const expiresAt = new Date();
      expiresAt.setSeconds(expiresAt.getSeconds() + CACHE_TTL_SECONDS);
      
      await db
        .insert(searchCacheTable)
        .values({
          query: cacheKey,
          resultContext: JSON.stringify(results),
          expiresAt
        })
        .onConflictDoUpdate({
          target: searchCacheTable.query,
          set: {
            resultContext: JSON.stringify(results),
            expiresAt
          }
        });
      
      console.log(`[💾 DB 캐시 저장] ${results.length}개 결과 저장 (TTL: 30일)`);
    } catch (dbError) {
      console.error('[❌ DB 캐시 저장 실패]', dbError);
    }
  } else {
    console.log(`[⚠️ 캐시 생략] 빈 결과는 캐시하지 않음 (fallback 허용)`);
  }
  
  return results;
}
