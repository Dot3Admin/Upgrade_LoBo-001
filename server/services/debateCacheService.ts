import { db } from "../db";
import { debateCache, type DebateCache, type InsertDebateCache } from "@shared/schema";
import { eq, and, gt, sql } from "drizzle-orm";
import crypto from "crypto";
import { SYSTEM_TAGS, SYSTEM_TAG_NAMES, PERSONA_CONFIG } from "@shared/constants";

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

const sessionLanguageLock = new Map<number, { language: string; lockedAt: Date }>();
const LANGUAGE_LOCK_TTL_MS = 30 * 60 * 1000;

const DEFAULT_TTL_HOURS = 24;

// 🔥 V30.0 Cache Version - 버전 변경 시 기존 캐시 자동 무효화
const CACHE_VERSION = 'v30.0-persona-rampage';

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
  // 🔥 V30.0: 버전 접두어 추가로 기존 캐시 자동 무효화
  return crypto.createHash('sha256').update(`${CACHE_VERSION}:${str}`).digest('hex');
}

export class DebateCacheService {
  async getByUrl(url: string, languageCode?: string): Promise<CachedDebate | null> {
    // 🌍 Step 214: Include languageCode in URL-based cache key too
    const normalizedUrl = normalizeUrl(url);
    const langSuffix = languageCode ? `:${languageCode.toLowerCase()}` : '';
    const urlHash = hashString(normalizedUrl + langSuffix);
    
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

  async getByQuestion(question: string, languageCode?: string): Promise<CachedDebate | null> {
    // 🌍 Step 214: Include languageCode in cache key to prevent cross-language cache hits
    const normalizedQuestion = question.trim().toLowerCase();
    const langSuffix = languageCode ? `:${languageCode.toLowerCase()}` : '';
    const questionHash = hashString(normalizedQuestion + langSuffix);
    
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

  async get(url: string | null, question: string, languageCode?: string): Promise<CachedDebate | null> {
    // 🎯 Step 99 v3: 캐시 조회에 5초 타임아웃 추가
    // - 타임아웃 발생 시 즉시 null 반환 (pending 쿼리는 무시됨)
    // 🌍 Step 214: Include languageCode to prevent cross-language cache hits
    const CACHE_TIMEOUT_MS = 5000;
    
    try {
      const cachePromise = (async () => {
        if (url) {
          // 🌍 Step 214: Pass languageCode to URL-based lookup too
          const urlResult = await this.getByUrl(url, languageCode);
          if (urlResult) return urlResult;
        }
        return this.getByQuestion(question, languageCode);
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
    deepDiveQuestions?: DeepDiveQuestion[],
    languageCode?: string,
    isInitialDebate?: boolean
  ): Promise<void> {
    // 🎯 Step 225: 시스템 태그가 포함된 speaker 이름은 항상 거부 (모든 캐시 경로에서)
    const systemTagPatterns = [
      ...SYSTEM_TAG_NAMES,
      'SPEAKER:',
      SYSTEM_TAGS.SPEAKER_PREFIX,
      SYSTEM_TAGS.END_SPEAKER
    ];
    const hasSystemTagInSpeakers = speakerNames.some(name => 
      systemTagPatterns.some(tag => name.includes(tag))
    );
    
    // 🎯 시스템 태그가 포함된 경우 항상 캐시 저장 거부 (isInitialDebate 여부 무관)
    if (hasSystemTagInSpeakers) {
      console.warn(`[🎭 Step 225] ⛔ Debate cache REJECTED: 시스템 태그가 speaker 이름에 포함됨 [${speakerNames.join(', ')}]`);
      return; // 캐시 저장하지 않음
    }
    
    // 🎯 초기 대화 모드에서 2명 미만 발언자 거부 (추가 검증)
    if (isInitialDebate) {
      // 유효한 발언자만 카운트 (시스템 태그 제외 - 위에서 이미 체크했지만 방어적 코딩)
      const validSpeakers = speakerNames.filter(name => 
        !systemTagPatterns.some(tag => name.includes(tag))
      );
      
      if (validSpeakers.length < 2) {
        console.warn(`[🎭 Step 225] ⛔ Debate cache REJECTED: 초기 대화 모드에서 ${validSpeakers.length}명의 유효한 발언자만 감지 (최소 2명 필요)`);
        console.warn(`[🎭 Step 225] ⛔ 원본 speakers: [${speakerNames.join(', ')}], 유효: [${validSpeakers.join(', ')}]`);
        return; // 캐시 저장하지 않음
      }
    }
    
    // 🌍 Step 214: Include languageCode in cache key to separate caches by language
    const normalizedQuestion = question.trim().toLowerCase();
    const langSuffix = languageCode ? `:${languageCode.toLowerCase()}` : '';
    const questionHash = hashString(normalizedQuestion + langSuffix);
    // 🌍 Step 214: URL hash also includes language suffix for consistent language separation
    const urlHash = url ? hashString(normalizeUrl(url) + langSuffix) : hashString(normalizedQuestion + langSuffix);
    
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

  setLanguageLock(groupChatId: number, language: string): void {
    sessionLanguageLock.set(groupChatId, { language, lockedAt: new Date() });
    console.log(`[🔒 Language Lock] groupChatId=${groupChatId} locked to "${language}"`);
  }

  getLanguageLock(groupChatId: number): string | null {
    const lock = sessionLanguageLock.get(groupChatId);
    if (!lock) return null;
    
    const now = Date.now();
    if (now - lock.lockedAt.getTime() > LANGUAGE_LOCK_TTL_MS) {
      sessionLanguageLock.delete(groupChatId);
      console.log(`[🔓 Language Lock] groupChatId=${groupChatId} expired`);
      return null;
    }
    
    return lock.language;
  }

  clearLanguageLock(groupChatId: number): void {
    sessionLanguageLock.delete(groupChatId);
  }
}

export const debateCacheService = new DebateCacheService();
