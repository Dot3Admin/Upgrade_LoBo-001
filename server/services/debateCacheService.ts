import { db } from "../db";
import { debateCache, type DebateCache, type InsertDebateCache } from "@shared/schema";
import { eq, and, gt, sql } from "drizzle-orm";
import crypto from "crypto";

interface DebateMessage {
  role: string;
  content: string;
  name?: string;
  speaker_icon?: string;
  speaker_title?: string;
  agentId?: number;
  sources?: any[];
  isGrounded?: boolean;
}

interface DeepDiveQuestion {
  id: string;
  icon: string;
  nickname: string;
  question: string;
}

interface CachedDebate {
  messages: DebateMessage[];
  turnCount: number;
  speakerNames: string[];
  hitCount: number;
  suggestedQuestions?: string[];
  deepDiveQuestions?: DeepDiveQuestion[];
}

const DEFAULT_TTL_HOURS = 24;

function normalizeUrl(url: string): string {
  try {
    const urlObj = new URL(url);
    const cleanParams = new URLSearchParams();
    urlObj.searchParams.forEach((value, key) => {
      if (!key.startsWith('utm_') && !['fbclid', 'gclid', 'ref', 'source'].includes(key)) {
        cleanParams.append(key, value);
      }
    });
    urlObj.search = cleanParams.toString();
    return urlObj.toString().toLowerCase();
  } catch {
    return url.toLowerCase().trim();
  }
}

function hashString(str: string): string {
  return crypto.createHash('sha256').update(str).digest('hex');
}

export class DebateCacheService {
  async getByUrl(url: string): Promise<CachedDebate | null> {
    const normalizedUrl = normalizeUrl(url);
    const urlHash = hashString(normalizedUrl);
    
    const cached = await db
      .select()
      .from(debateCache)
      .where(and(
        eq(debateCache.urlHash, urlHash),
        gt(debateCache.expiresAt, new Date())
      ))
      .limit(1);

    if (cached.length === 0) {
      console.log(`[🎭 Step 84] Debate cache MISS (URL): ${normalizedUrl.substring(0, 50)}...`);
      return null;
    }

    await db
      .update(debateCache)
      .set({
        hitCount: sql`${debateCache.hitCount} + 1`,
        lastHitAt: new Date()
      })
      .where(eq(debateCache.id, cached[0].id));

    console.log(`[🎭 Step 84] ⚡ Debate cache HIT! URL 기반 → ${cached[0].turnCount}턴, hits: ${cached[0].hitCount + 1}`);
    
    return {
      messages: cached[0].debateResult as DebateMessage[],
      turnCount: cached[0].turnCount,
      speakerNames: cached[0].speakerNames || [],
      hitCount: cached[0].hitCount + 1,
      suggestedQuestions: cached[0].suggestedQuestions || undefined,
      deepDiveQuestions: cached[0].deepDiveQuestions as DeepDiveQuestion[] || undefined
    };
  }

  async getByQuestion(question: string): Promise<CachedDebate | null> {
    const normalizedQuestion = question.trim().toLowerCase();
    const questionHash = hashString(normalizedQuestion);
    
    const cached = await db
      .select()
      .from(debateCache)
      .where(and(
        eq(debateCache.questionHash, questionHash),
        gt(debateCache.expiresAt, new Date())
      ))
      .limit(1);

    if (cached.length === 0) {
      console.log(`[🎭 Step 84] Debate cache MISS (Question): "${question.substring(0, 30)}..."`);
      return null;
    }

    await db
      .update(debateCache)
      .set({
        hitCount: sql`${debateCache.hitCount} + 1`,
        lastHitAt: new Date()
      })
      .where(eq(debateCache.id, cached[0].id));

    console.log(`[🎭 Step 84] ⚡ Debate cache HIT! 질문 기반 → ${cached[0].turnCount}턴, hits: ${cached[0].hitCount + 1}`);
    
    return {
      messages: cached[0].debateResult as DebateMessage[],
      turnCount: cached[0].turnCount,
      speakerNames: cached[0].speakerNames || [],
      hitCount: cached[0].hitCount + 1,
      suggestedQuestions: cached[0].suggestedQuestions || undefined,
      deepDiveQuestions: cached[0].deepDiveQuestions as DeepDiveQuestion[] || undefined
    };
  }

  async get(url: string | null, question: string): Promise<CachedDebate | null> {
    // 🎯 Step 99 v3: 캐시 조회에 5초 타임아웃 추가
    // - 타임아웃 발생 시 즉시 null 반환 (pending 쿼리는 무시됨)
    const CACHE_TIMEOUT_MS = 5000;
    
    try {
      const cachePromise = (async () => {
        if (url) {
          const urlResult = await this.getByUrl(url);
          if (urlResult) return urlResult;
        }
        return this.getByQuestion(question);
      })();
      
      const timeoutPromise = new Promise<null>((_, reject) => {
        setTimeout(() => {
          reject(new Error('CACHE_TIMEOUT'));
        }, CACHE_TIMEOUT_MS);
      });
      
      return await Promise.race([cachePromise, timeoutPromise]);
    } catch (error: any) {
      if (error?.message === 'CACHE_TIMEOUT') {
        console.warn(`[🎭 Step 99] ⚠️ Debate cache lookup TIMEOUT (${CACHE_TIMEOUT_MS}ms) - proceeding without cache`);
        return null;
      }
      console.error(`[🎭 Step 99] ❌ Debate cache lookup ERROR:`, error);
      return null;
    }
  }

  async save(
    url: string | null,
    question: string,
    messages: DebateMessage[],
    speakerNames: string[],
    ttlHours: number = DEFAULT_TTL_HOURS,
    suggestedQuestions?: string[],
    deepDiveQuestions?: DeepDiveQuestion[]
  ): Promise<void> {
    const normalizedQuestion = question.trim().toLowerCase();
    const questionHash = hashString(normalizedQuestion);
    const urlHash = url ? hashString(normalizeUrl(url)) : hashString(normalizedQuestion);
    
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + ttlHours);

    const insertData: InsertDebateCache = {
      urlHash,
      questionHash,
      originalUrl: url || null,
      originalQuestion: question,
      debateResult: messages,
      turnCount: messages.length,
      speakerNames,
      suggestedQuestions: suggestedQuestions || null,
      deepDiveQuestions: deepDiveQuestions || null,
      expiresAt
    };

    await db.insert(debateCache).values(insertData);
    
    console.log(`[🎭 Step 84] ✅ Debate cache SAVED: ${messages.length}턴, speakers: [${speakerNames.join(', ')}], questions: ${suggestedQuestions?.length || 0}, TTL: ${ttlHours}h`);
  }

  async cleanExpired(): Promise<number> {
    const result = await db
      .delete(debateCache)
      .where(sql`${debateCache.expiresAt} < NOW()`);
    
    return 0;
  }
}

export const debateCacheService = new DebateCacheService();
