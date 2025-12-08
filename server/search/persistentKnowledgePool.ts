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
}

export async function cacheSearchResults(
  query: string,
  results: Array<{ url: string; title: string; snippet?: string; source?: string; publishedAt?: Date }>,
  category?: string
): Promise<number | null> {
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
