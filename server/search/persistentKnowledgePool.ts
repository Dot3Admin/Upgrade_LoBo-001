import { db } from '../db';
import { searchQueries, searchResults } from '@shared/schema';
import { eq, and, gt, sql } from 'drizzle-orm';
import crypto from 'crypto';

export interface CachedSearchResult {
  url: string;
  title: string;
  snippet: string;
  source?: string;
  publishedAt?: Date;
}

export interface CachedQuery {
  id: number;
  rawQuery: string;
  normalizedQuery: string;
  results: CachedSearchResult[];
  hitCount: number;
  createdAt: Date;
  expiresAt: Date;
  isStale: boolean;
}

const DEFAULT_TTL_HOURS = 24;
const NEWS_TTL_HOURS = 6;
const HISTORICAL_TTL_HOURS = 168; // 7일

function normalizeQuery(query: string): string {
  return query
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[?!.,;:'"]/g, '');
}

/**
 * 🎯 Step 83: URL 정규화 함수
 * - utm 파라미터 등 불필요한 쿼리스트링 제거
 * - 순수 URL을 캐시 키로 사용
 */
export function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    
    // 제거할 파라미터 패턴들
    const paramsToRemove = [
      'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
      'fbclid', 'gclid', 'ref', 'source', 'from', 'mc_cid', 'mc_eid',
      '_ga', '_gid', 'pk_campaign', 'pk_kwd', 'pk_source', 'pk_medium'
    ];
    
    paramsToRemove.forEach(param => {
      parsed.searchParams.delete(param);
    });
    
    // 정규화된 URL 반환 (쿼리스트링이 비어있으면 제거)
    const cleanUrl = parsed.origin + parsed.pathname + (parsed.searchParams.toString() ? '?' + parsed.searchParams.toString() : '');
    
    return cleanUrl.toLowerCase().replace(/\/+$/, ''); // 후행 슬래시 제거
  } catch (e) {
    // URL 파싱 실패 시 원본 그대로 반환 (소문자 변환만)
    return url.toLowerCase().trim();
  }
}

/**
 * 🎯 Step 83: 캐시 키 생성 (URL 우선, fallback으로 질문 텍스트)
 * - sourceUrl이 있으면 정규화된 URL 사용
 * - 없으면 기존처럼 질문 텍스트 사용
 */
export function generateCacheKey(query: string, sourceUrl?: string): string {
  if (sourceUrl && sourceUrl.startsWith('http')) {
    const normalizedUrl = normalizeUrl(sourceUrl);
    console.log(`[🔑 CacheKey] URL 기반: "${normalizedUrl.substring(0, 60)}..."`);
    return `url:${normalizedUrl}`;
  }
  
  const normalized = normalizeQuery(query);
  console.log(`[🔑 CacheKey] 질문 기반: "${normalized.substring(0, 60)}..."`);
  return `original:${normalized}`;
}

function hashQuery(normalizedQuery: string): string {
  return crypto.createHash('sha256').update(normalizedQuery).digest('hex');
}

function calculateTTL(query: string, category?: string): Date {
  let ttlHours = DEFAULT_TTL_HOURS;
  
  const timeKeywords = ['오늘', '어제', '최근', '지금', '현재', 'today', 'recent', 'now', 'latest'];
  const hasTimeKeyword = timeKeywords.some(kw => query.toLowerCase().includes(kw));
  
  if (hasTimeKeyword || category === 'news') {
    ttlHours = NEWS_TTL_HOURS;
  }
  
  const historicalKeywords = ['역사', '과거', '전통', 'history', 'historical', '고전'];
  const isHistorical = historicalKeywords.some(kw => query.toLowerCase().includes(kw));
  
  if (isHistorical) {
    ttlHours = HISTORICAL_TTL_HOURS;
  }
  
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + ttlHours);
  return expiresAt;
}

export async function getCachedResults(query: string): Promise<CachedQuery | null> {
  // 🚫 V89.5: 세션 격리를 위해 캐시 완전 비활성화
  // - 캐시는 groupChatId 스코핑 없이 query hash만으로 작동
  // - 이전 세션의 검색 결과(소방당국, 바 매니저)가 새 세션에 유입되는 근본 원인
  // - 세션 간 격리를 보장하기 위해 캐시 조회 비활성화
  console.log(`[🚫 V89.5 SESSION ISOLATION] getCachedResults 비활성화 - 세션 오염 방지`);
  return null;
  
  /* 🚫 V89.5: 비활성화됨 - 세션 격리 강화
  try {
    const normalized = normalizeQuery(query);
    const hash = hashQuery(normalized);
    const now = new Date();
    
    const cached = await db
      .select()
      .from(searchQueries)
      .where(eq(searchQueries.queryHash, hash))
      .limit(1);
    
    if (cached.length === 0) {
      console.log(`[KnowledgePool] Cache MISS: "${query.substring(0, 50)}..."`);
      return null;
    }
    
    const queryRecord = cached[0];
    const isStale = queryRecord.expiresAt < now;
    
    await db
      .update(searchQueries)
      .set({
        hitCount: sql`${searchQueries.hitCount} + 1`,
        lastHitAt: now,
      })
      .where(eq(searchQueries.id, queryRecord.id));
    
    const results = await db
      .select()
      .from(searchResults)
      .where(eq(searchResults.queryId, queryRecord.id))
      .orderBy(searchResults.resultRank);
    
    console.log(`[KnowledgePool] Cache HIT: "${query.substring(0, 50)}..." (hits: ${queryRecord.hitCount + 1}, stale: ${isStale})`);
    
    return {
      id: queryRecord.id,
      rawQuery: queryRecord.rawQuery,
      normalizedQuery: queryRecord.normalizedQuery,
      results: results.map(r => ({
        url: r.url,
        title: r.title,
        snippet: r.snippet || '',
        source: r.source || undefined,
        publishedAt: r.publishedAt || undefined,
      })),
      hitCount: queryRecord.hitCount + 1,
      createdAt: queryRecord.createdAt,
      expiresAt: queryRecord.expiresAt,
      isStale,
    };
  } catch (error) {
    console.error('[KnowledgePool] Cache lookup error:', error);
    return null;
  }
  */
}

export async function cacheSearchResults(
  query: string,
  results: Array<{ url: string; title: string; snippet?: string; source?: string; publishedAt?: Date }>,
  category?: string
): Promise<number | null> {
  // 🚫 V89.5: 세션 격리를 위해 캐시 저장 비활성화
  // - 캐시 저장이 groupChatId 스코핑 없이 작동하면 향후 재활성화 시 오염 발생
  // - 캐시 저장도 비활성화하여 세션 격리 보장
  console.log(`[🚫 V89.5 SESSION ISOLATION] cacheSearchResults 비활성화 - 세션 오염 방지`);
  return null;
  
  /* 🚫 V89.5: 비활성화됨 - 세션 격리 강화
  try {
    const normalized = normalizeQuery(query);
    const hash = hashQuery(normalized);
    const expiresAt = calculateTTL(query, category);
    
    const existing = await db
      .select({ id: searchQueries.id })
      .from(searchQueries)
      .where(eq(searchQueries.queryHash, hash))
      .limit(1);
    
    let queryId: number;
    
    if (existing.length > 0) {
      queryId = existing[0].id;
      
      await db
        .update(searchQueries)
        .set({
          expiresAt,
          lastHitAt: new Date(),
        })
        .where(eq(searchQueries.id, queryId));
      
      await db
        .delete(searchResults)
        .where(eq(searchResults.queryId, queryId));
    } else {
      const inserted = await db
        .insert(searchQueries)
        .values({
          rawQuery: query,
          normalizedQuery: normalized,
          queryHash: hash,
          category: category || 'general',
          expiresAt,
        })
        .returning({ id: searchQueries.id });
      
      queryId = inserted[0].id;
    }
    
    if (results.length > 0) {
      const resultRows = results.slice(0, 10).map((r, idx) => ({
        queryId,
        resultRank: idx + 1,
        url: r.url,
        title: r.title,
        snippet: r.snippet || null,
        source: r.source || null,
        publishedAt: r.publishedAt || null,
        rawPayload: r as unknown as Record<string, unknown>,
      }));
      
      await db.insert(searchResults).values(resultRows);
    }
    
    console.log(`[KnowledgePool] Cached: "${query.substring(0, 50)}..." (${results.length} results, expires: ${expiresAt.toISOString()})`);
    return queryId;
  } catch (error) {
    console.error('[KnowledgePool] Cache save error:', error);
    return null;
  }
  */
}

export async function refreshStaleCache(queryId: number, newResults: Array<{ url: string; title: string; snippet?: string; source?: string; publishedAt?: Date }>): Promise<boolean> {
  try {
    const query = await db
      .select()
      .from(searchQueries)
      .where(eq(searchQueries.id, queryId))
      .limit(1);
    
    if (query.length === 0) return false;
    
    const newExpiresAt = calculateTTL(query[0].rawQuery, query[0].category || undefined);
    
    await db
      .update(searchQueries)
      .set({ expiresAt: newExpiresAt })
      .where(eq(searchQueries.id, queryId));
    
    await db
      .delete(searchResults)
      .where(eq(searchResults.queryId, queryId));
    
    if (newResults.length > 0) {
      const resultRows = newResults.slice(0, 10).map((r, idx) => ({
        queryId,
        resultRank: idx + 1,
        url: r.url,
        title: r.title,
        snippet: r.snippet || null,
        source: r.source || null,
        publishedAt: r.publishedAt || null,
        rawPayload: r as unknown as Record<string, unknown>,
      }));
      
      await db.insert(searchResults).values(resultRows);
    }
    
    console.log(`[KnowledgePool] Refreshed stale cache: queryId=${queryId}`);
    return true;
  } catch (error) {
    console.error('[KnowledgePool] Refresh error:', error);
    return false;
  }
}

export async function cleanupExpiredCache(): Promise<number> {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const deleted = await db
      .delete(searchQueries)
      .where(
        and(
          sql`${searchQueries.expiresAt} < NOW()`,
          sql`${searchQueries.lastHitAt} < ${thirtyDaysAgo}`
        )
      )
      .returning({ id: searchQueries.id });
    
    if (deleted.length > 0) {
      console.log(`[KnowledgePool] Cleaned up ${deleted.length} expired entries`);
    }
    
    return deleted.length;
  } catch (error) {
    console.error('[KnowledgePool] Cleanup error:', error);
    return 0;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// 🎯 원본 질문 단위 캐싱 (Deep Search 전체 결과)
// 
// sub-query별 캐싱과 별개로, 사용자의 원본 질문 전체를 키로
// Deep Search 결과를 통째로 저장하여 동일 질문 시 즉시 반환
// ═══════════════════════════════════════════════════════════════════════════════

const ORIGINAL_QUERY_TTL_HOURS = 6; // 원본 질문 캐시 TTL: 6시간

export interface OriginalQueryCacheResult {
  id: number;
  originalQuery: string;
  results: CachedSearchResult[];
  hitCount: number;
  createdAt: Date;
  expiresAt: Date;
  isStale: boolean;
}

/**
 * 🎯 Step 83: 원본 질문 또는 뉴스 URL로 캐시된 Deep Search 결과 조회
 * - sourceUrl이 있으면 URL 기반 캐시 조회 (우선)
 * - 없으면 기존처럼 질문 텍스트로 조회 (Fallback)
 * 
 * 🚫 V89.5: 세션 격리를 위해 캐시 조회 비활성화
 */
export async function getOriginalQueryCache(originalQuery: string, sourceUrl?: string): Promise<OriginalQueryCacheResult | null> {
  // 🚫 V89.5: 세션 격리를 위해 캐시 완전 비활성화
  // - 캐시는 groupChatId 스코핑 없이 query hash만으로 작동
  // - 이전 세션의 검색 결과가 새 세션에 유입되는 근본 원인
  console.log(`[🚫 V89.5 SESSION ISOLATION] getOriginalQueryCache 비활성화 - 세션 오염 방지`);
  return null;
  
  /* 🚫 V89.5: 비활성화됨 - 세션 격리 강화
  try {
    const cacheKey = generateCacheKey(originalQuery, sourceUrl);
    const hash = hashQuery(cacheKey);
    const now = new Date();
    
    const cached = await db
      .select()
      .from(searchQueries)
      .where(
        and(
          eq(searchQueries.queryHash, hash),
          eq(searchQueries.category, 'original_deep_search')
        )
      )
      .limit(1);
    
    if (cached.length === 0) {
      console.log(`[🔍 Original Cache] MISS: "${originalQuery.substring(0, 40)}..."`);
      return null;
    }
    
    const queryRecord = cached[0];
    const isStale = queryRecord.expiresAt < now;
    
    // 히트 카운트 업데이트
    await db
      .update(searchQueries)
      .set({
        hitCount: sql`${searchQueries.hitCount} + 1`,
        lastHitAt: now,
      })
      .where(eq(searchQueries.id, queryRecord.id));
    
    // 결과 조회
    const results = await db
      .select()
      .from(searchResults)
      .where(eq(searchResults.queryId, queryRecord.id))
      .orderBy(searchResults.resultRank);
    
    console.log(`[🔍 Original Cache] HIT: "${originalQuery.substring(0, 40)}..." (hits: ${queryRecord.hitCount + 1}, stale: ${isStale})`);
    
    return {
      id: queryRecord.id,
      originalQuery: queryRecord.rawQuery,
      results: results.map(r => ({
        url: r.url,
        title: r.title,
        snippet: r.snippet || '',
        source: r.source || undefined,
        publishedAt: r.publishedAt || undefined,
      })),
      hitCount: queryRecord.hitCount + 1,
      createdAt: queryRecord.createdAt,
      expiresAt: queryRecord.expiresAt,
      isStale,
    };
  } catch (error) {
    console.error('[🔍 Original Cache] Lookup error:', error);
    return null;
  }
  */
}

/**
 * 🎯 Step 83: 원본 질문 또는 뉴스 URL + Deep Search 전체 결과를 캐시에 저장
 * - sourceUrl이 있으면 URL 기반 캐시 키 사용
 * - 없으면 기존처럼 질문 텍스트 사용 (Fallback)
 * 
 * 🚫 V89.5: 세션 격리를 위해 캐시 저장 비활성화
 */
export async function saveOriginalQueryCache(
  originalQuery: string,
  results: Array<{ url: string; title: string; snippet?: string; source?: string; publishedAt?: Date }>,
  sourceUrl?: string
): Promise<number | null> {
  // 🚫 V89.5: 세션 격리를 위해 캐시 저장 완전 비활성화
  // - 캐시 저장이 groupChatId 스코핑 없이 작동하면 향후 재활성화 시 오염 발생
  console.log(`[🚫 V89.5 SESSION ISOLATION] saveOriginalQueryCache 비활성화 - 세션 오염 방지`);
  return null;
  
  /* 🚫 V89.5: 비활성화됨 - 세션 격리 강화
  try {
    const cacheKey = generateCacheKey(originalQuery, sourceUrl);
    const hash = hashQuery(cacheKey);
    const normalized = sourceUrl ? normalizeUrl(sourceUrl) : normalizeQuery(originalQuery);
    
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + ORIGINAL_QUERY_TTL_HOURS);
    
    // 기존 캐시 확인
    const existing = await db
      .select({ id: searchQueries.id })
      .from(searchQueries)
      .where(
        and(
          eq(searchQueries.queryHash, hash),
          eq(searchQueries.category, 'original_deep_search')
        )
      )
      .limit(1);
    
    let queryId: number;
    
    if (existing.length > 0) {
      // 기존 캐시 업데이트
      queryId = existing[0].id;
      
      await db
        .update(searchQueries)
        .set({
          expiresAt,
          lastHitAt: new Date(),
        })
        .where(eq(searchQueries.id, queryId));
      
      // 기존 결과 삭제 후 새로 저장
      await db
        .delete(searchResults)
        .where(eq(searchResults.queryId, queryId));
    } else {
      // 새 캐시 생성
      const inserted = await db
        .insert(searchQueries)
        .values({
          rawQuery: originalQuery,
          normalizedQuery: normalized,
          queryHash: hash,
          category: 'original_deep_search',
          expiresAt,
        })
        .returning({ id: searchQueries.id });
      
      queryId = inserted[0].id;
    }
    
    // 결과 저장 (최대 50개까지)
    if (results.length > 0) {
      const resultRows = results.slice(0, 50).map((r, idx) => ({
        queryId,
        resultRank: idx + 1,
        url: r.url,
        title: r.title,
        snippet: r.snippet || null,
        source: r.source || null,
        publishedAt: r.publishedAt || null,
        rawPayload: r as unknown as Record<string, unknown>,
      }));
      
      await db.insert(searchResults).values(resultRows);
    }
    
    console.log(`[🔍 Original Cache] Saved: "${originalQuery.substring(0, 40)}..." (${results.length} results, expires: ${expiresAt.toISOString()})`);
    return queryId;
  } catch (error) {
    console.error('[🔍 Original Cache] Save error:', error);
    return null;
  }
  */
}

export async function getCacheStats(): Promise<{
  totalQueries: number;
  totalResults: number;
  staleCount: number;
  topQueries: Array<{ query: string; hits: number }>;
}> {
  try {
    const [queryCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(searchQueries);
    
    const [resultCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(searchResults);
    
    const [staleCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(searchQueries)
      .where(sql`${searchQueries.expiresAt} < NOW()`);
    
    const topQueries = await db
      .select({
        query: searchQueries.rawQuery,
        hits: searchQueries.hitCount,
      })
      .from(searchQueries)
      .orderBy(sql`${searchQueries.hitCount} DESC`)
      .limit(10);
    
    return {
      totalQueries: Number(queryCount.count),
      totalResults: Number(resultCount.count),
      staleCount: Number(staleCount.count),
      topQueries: topQueries.map(q => ({
        query: q.query.substring(0, 100),
        hits: q.hits,
      })),
    };
  } catch (error) {
    console.error('[KnowledgePool] Stats error:', error);
    return {
      totalQueries: 0,
      totalResults: 0,
      staleCount: 0,
      topQueries: [],
    };
  }
}
