/**
 * 🧠 Knowledge Pool System v2.0 - V89.0 Radical Session Isolation
 * 
 * Hybrid Knowledge Strategy for VERDICT debates:
 * - Phase A: Pre-Chat Batch Search (6-8 parallel queries)
 * - Phase B: Cyclic Deep-Dive (Every 4 turns)
 * 
 * 🎯 V89.0: Radical Session Isolation & Zero-Downtime Purge
 * - poolId에 groupChatId 필수 바인딩 → 세션 간 데이터 완전 격리
 * - TTL 기반 캐시 시스템 → 30분 자동 만료
 * - Security Check 레이어 → LLM 전달 전 groupChatId 검증
 * - Force Destruct → 불일치 세션 데이터 자동 파괴
 * 
 * 🎯 Step 82 v4: Rate Limiter는 searchClient.ts에 통합
 * - executeGoogleSearch 내부에서 자동 Rate Limiting 적용
 * - 모든 Gemini API 호출이 자동으로 1초 간격 + 429 시 백오프
 */

import { executeGoogleSearch, extractUSTickerFromTopic } from './searchClient';
import type { SearchChunk } from './snippetFilter';
import { 
  getOriginalQueryCache, 
  saveOriginalQueryCache,
  type CachedSearchResult 
} from './persistentKnowledgePool';

export interface KnowledgeChunk extends SearchChunk {
  queryType: 'horizontal' | 'vertical';
  queryContext: string;
  addedAt: Date;
  relevanceScore?: number;
}

export interface KnowledgePool {
  id: string;
  topic: string;
  createdAt: Date;
  lastUpdatedAt: Date;
  chunks: KnowledgeChunk[];
  turnCount: number;
  agentStates: Map<string, AgentState>;
  // 지수적 검색 간격 추적 (2, 4, 8, 16...)
  nextSearchInterval: number;  // 다음 검색까지 필요한 턴 수
  nextSearchTurn: number;      // 다음 검색이 트리거될 턴 번호
  searchCount: number;         // 지금까지 수행한 deep search 횟수
  // 🎯 Step 114 v4: 초기화 시 감지된 US 티커/로케일 저장 (Deep Search 재사용)
  detectedTicker?: string;     // 감지된 US 티커 (예: "AVGO")
  searchLocale?: 'en' | 'ko';  // 검색 언어 ('en' = US 주식, 'ko' = 한국)
  // 🎯 V89.0: 세션 격리를 위한 필수 필드
  groupChatId: number;         // 세션 식별자 (필수)
  expiresAt: Date;             // TTL 만료 시간 (30분)
}

export interface AgentState {
  name: string;
  consecutiveTurnCount: number;
  status: 'active' | 'cooldown' | 'deactivated';
  lastSpokenAt?: Date;
  cooldownUntilTurn?: number;
}

export interface BatchSearchResult {
  pool: KnowledgePool;
  horizontalCount: number;
  verticalCount: number;
  totalChunks: number;
  searchTimeMs: number;
}

// 🎯 V89.0: TTL 기반 세션 격리 캐시 시스템
const POOL_TTL_MS = 30 * 60 * 1000;  // 30분 TTL
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;  // 5분마다 만료 pool 정리

const activePools = new Map<string, KnowledgePool>();

/**
 * 🎯 V89.5: Namespace Hard-Lock - SESSION_{groupChatId}_{topicHash} 형식 강제
 * 동일 주제라도 세션이 다르면 완전히 다른 pool 사용
 * 이 형식을 따르지 않는 모든 데이터 접근 원천 차단
 */
export function generatePoolId(groupChatId: number, topicHash?: string): string {
  const hash = topicHash || Math.random().toString(36).substr(2, 9);
  // 🚨 V89.5: SESSION_ 접두사 필수 - 세션 격리 네임스페이스
  return `SESSION_${groupChatId}_${Date.now()}_${hash}`;
}

/**
 * 🎯 V89.5: poolId 형식 검증 - SESSION_{groupChatId}_ 형식이 아니면 거부
 */
export function validatePoolIdFormat(poolId: string, expectedGroupChatId: number): boolean {
  const expectedPrefix = `SESSION_${expectedGroupChatId}_`;
  if (!poolId.startsWith(expectedPrefix)) {
    console.error(`[🚨 V89.5 NAMESPACE VIOLATION] poolId "${poolId}" does not match expected namespace "${expectedPrefix}*"`);
    return false;
  }
  return true;
}

/**
 * 🎯 V89.0: 현재 세션과 불일치하는 모든 pool 강제 파괴
 * Watch 모드/시나리오 생성 시작 시 서버가 선제적으로 호출
 */
export function purgeOrphanedPools(currentGroupChatId: number): number {
  let purgedCount = 0;
  const now = new Date();
  
  for (const [poolId, pool] of activePools.entries()) {
    // 현재 세션과 불일치하거나 TTL 만료된 pool 삭제
    if (pool.groupChatId !== currentGroupChatId || now > pool.expiresAt) {
      console.log(`[🗑️ V89.0 PURGE] Destroying orphaned pool: ${poolId} (groupChatId=${pool.groupChatId}, current=${currentGroupChatId}, expired=${now > pool.expiresAt})`);
      activePools.delete(poolId);
      backgroundSearchStates.delete(poolId);
      purgedCount++;
    }
  }
  
  if (purgedCount > 0) {
    console.log(`[🗑️ V89.0 PURGE] Force destroyed ${purgedCount} orphaned pools for session ${currentGroupChatId}`);
  }
  
  return purgedCount;
}

/**
 * 🎯 V89.0: TTL 만료된 pool 자동 정리 (주기적 호출)
 */
export function cleanupExpiredPools(): number {
  let cleanedCount = 0;
  const now = new Date();
  
  for (const [poolId, pool] of activePools.entries()) {
    if (now > pool.expiresAt) {
      console.log(`[🧹 V89.0 CLEANUP] TTL expired pool: ${poolId} (created=${pool.createdAt.toISOString()})`);
      activePools.delete(poolId);
      backgroundSearchStates.delete(poolId);
      cleanedCount++;
    }
  }
  
  return cleanedCount;
}

/**
 * 🎯 V89.5: Security Check - poolId와 groupChatId 일치 검증 + 네임스페이스 검증
 * LLM에 지식 전달 전 최종 검증
 */
export function verifyPoolOwnership(poolId: string, requestGroupChatId: number): boolean {
  // 🚨 V89.5: 네임스페이스 형식 검증 먼저
  if (!validatePoolIdFormat(poolId, requestGroupChatId)) {
    console.error(`[🚨 V89.5 SECURITY] Namespace format validation failed: ${poolId}`);
    return false;
  }
  
  const pool = activePools.get(poolId);
  if (!pool) {
    console.warn(`[🔒 V89.5 SECURITY] Pool not found: ${poolId}`);
    return false;
  }
  
  if (pool.groupChatId !== requestGroupChatId) {
    console.error(`[🚨 V89.5 SECURITY VIOLATION] Pool ownership mismatch! poolId=${poolId}, pool.groupChatId=${pool.groupChatId}, request.groupChatId=${requestGroupChatId}`);
    return false;
  }
  
  // TTL 검증
  if (new Date() > pool.expiresAt) {
    console.warn(`[🔒 V89.5 SECURITY] Pool expired: ${poolId}`);
    return false;
  }
  
  return true;
}

/**
 * 🎯 V89.0: 현재 groupChatId에 속한 pool 찾기
 */
export function findPoolByGroupChatId(groupChatId: number): KnowledgePool | undefined {
  for (const pool of activePools.values()) {
    if (pool.groupChatId === groupChatId && new Date() <= pool.expiresAt) {
      return pool;
    }
  }
  return undefined;
}

// 🎯 V89.0: 주기적 TTL 정리 (서버 시작 시 1회 실행)
let cleanupIntervalStarted = false;
export function startPoolCleanupInterval(): void {
  if (cleanupIntervalStarted) return;
  cleanupIntervalStarted = true;
  
  setInterval(() => {
    const cleaned = cleanupExpiredPools();
    if (cleaned > 0) {
      console.log(`[🧹 V89.0] Periodic cleanup: removed ${cleaned} expired pools`);
    }
  }, CLEANUP_INTERVAL_MS);
  
  console.log(`[🧹 V89.0] Pool cleanup interval started (every ${CLEANUP_INTERVAL_MS / 60000} minutes)`);
}

/**
 * 🎯 Step 120: 통합 검색 쿼리 생성 (Universal US Stock Search Logic)
 * 8개 병렬 API 호출을 1개 통합 쿼리로 변경하여 429 에러 방지
 * Gemini가 자동으로 여러 검색 쿼리를 확장하여 실행함
 * 
 * 🎯 Step 114/120: US 주식 티커 감지 시 영어 주식 전용 쿼리 생성
 * @param topic 토론 주제
 * @param locale 검색 언어 ('en' | 'ko')
 * @param ticker 감지된 US 주식 티커 (예: "META", "AVGO")
 */
function generateUnifiedQuery(topic: string, locale?: 'en' | 'ko', ticker?: string): string {
  const cleanTopic = topic.replace(/[?!.。？！]/g, '').trim();
  
  // 🎯 Step 120: US 주식 티커 감지 시 영어 주식 전용 쿼리 생성
  if (locale === 'en' && ticker) {
    console.log(`[🇺🇸 Step 120] 주식 전용 영어 쿼리 생성: ${ticker}`);
    return `Search for "${ticker}" stock (${cleanTopic}):
1. ${ticker} stock latest news and analysis
2. ${ticker} analyst ratings and price targets
3. ${ticker} earnings reports and financial data
4. ${ticker} market sentiment and investor opinions
5. ${ticker} stock price forecast 2024-2025
6. ${ticker} company fundamentals and growth outlook
7. ${ticker} risks and concerns critics
8. ${ticker} SEC filings and regulatory news

Find balanced stock analysis from major financial sources (Bloomberg, Reuters, CNBC, Yahoo Finance).`;
  }
  
  // 🎯 Step 114: US 주식인 경우 영어로 쿼리 생성 (티커 없이)
  if (locale === 'en') {
    return `Search comprehensively for "${cleanTopic}":
1. Supporting arguments and positive outlook
2. Criticism and negative perspectives
3. Expert analysis and evaluation
4. Public opinion and market sentiment
5. Statistics, data (2024-2025)
6. Legal/regulatory background
7. Key figures' statements and interviews
8. Historical cases and similar events

Find balanced information from all perspectives.`;
  }
  
  // 통합 프롬프트: Gemini가 자동으로 여러 검색 쿼리를 생성하도록 유도
  return `"${cleanTopic}"에 대해 다음 관점을 모두 포함하여 종합적으로 검색해주세요:
1. 찬성 의견과 지지 논점
2. 반대 의견과 비판 문제점  
3. 전문가 분석 및 평가
4. 대중 여론과 반응
5. 관련 통계, 수치, 데이터 (2024-2025)
6. 법적/제도적 배경
7. 관련 인물 발언 및 인터뷰
8. 역사적 사례 및 유사 사건

모든 관점에서 균형 잡힌 정보를 찾아주세요.`;
}

/**
 * @deprecated Step 81에서 generateUnifiedQuery로 대체됨
 * Generate diverse search queries for a topic
 * - Horizontal: Different stakeholder perspectives (3-4 queries)
 * - Vertical: Deep factual data (3-4 queries)
 */
function generateBatchQueries(topic: string): { horizontal: string[]; vertical: string[] } {
  const cleanTopic = topic.replace(/[?!.。？！]/g, '').trim();
  
  const horizontal = [
    `${cleanTopic} 찬성 의견 논점`,
    `${cleanTopic} 반대 비판 문제점`,
    `${cleanTopic} 전문가 분석 평가`,
    `${cleanTopic} 대중 여론 반응`
  ];
  
  const vertical = [
    `${cleanTopic} 2024 2025 통계 수치 데이터`,
    `${cleanTopic} 법안 규정 제도 원문`,
    `${cleanTopic} 관련 인물 발언 인터뷰`,
    `${cleanTopic} 역사적 사례 유사 사건`
  ];
  
  return { horizontal, vertical };
}

/**
 * 🎯 Step 83: Phase A - Pre-Chat Batch Search
 * Execute 6-8 parallel searches before conversation starts
 * 
 * 🎯 V89.0: groupChatId 필수 - 세션 격리 보장
 * 
 * @param topic 사용자 질문 또는 뉴스 제목
 * @param groupChatId 세션 식별자 (필수 - 세션 격리용)
 * @param onProgress 진행 상황 콜백
 * @param sourceUrl 뉴스 기사 URL (있으면 URL 기반 캐싱, 없으면 질문 텍스트 기반)
 */
export async function initializeKnowledgePool(
  topic: string,
  groupChatId: number,
  onProgress?: (message: string) => void,
  sourceUrl?: string
): Promise<BatchSearchResult> {
  const startTime = Date.now();
  
  // 🎯 V89.0: groupChatId 포함 poolId 생성 (세션 격리)
  const poolId = generatePoolId(groupChatId);
  const expiresAt = new Date(Date.now() + POOL_TTL_MS);
  
  // 🎯 V89.0: 현재 세션과 불일치하는 기존 pool 선제 파괴
  purgeOrphanedPools(groupChatId);
  
  // 🚨 V89.5: 이전 세션의 background search 상태 정리 (화자 오염 방지)
  clearAllBackgroundSearchStates(groupChatId);
  console.log(`[🧹 V89.5 SESSION RESET] Background search states purged for new session (groupChatId=${groupChatId})`);

  
  console.log(`[🧠 Knowledge Pool] 초기화 시작: "${topic.slice(0, 50)}..."${sourceUrl ? ` (URL: ${sourceUrl.slice(0, 50)}...)` : ''}`);
  onProgress?.('주제를 분석하고 있습니다...');
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 🚨 V89.5: 검색 결과 캐시 완전 비활성화 (세션 오염 방지)
  // - getOriginalQueryCache는 groupChatId를 필터링하지 않음
  // - 이전 세션의 검색 결과(소방당국, 바 매니저)가 새 세션에 유입되는 근본 원인
  // - 캐시 비활성화로 매번 새 검색 수행하여 세션 격리 보장
  // ═══════════════════════════════════════════════════════════════════════════
  console.log(`[🚫 V89.5 SESSION ISOLATION] Knowledge Pool 캐시 완전 비활성화 - 세션 격리 강화`);
  console.log(`[🚫 V89.5] groupChatId=${groupChatId}, poolId=${poolId} - 새 검색 강제 수행`);
  
  // 🎯 Step 114 v4: 티커 감지 (캐시 경로 스킵해도 필요)
  const earlyDetectedTicker = extractUSTickerFromTopic(topic);
  const earlySearchLocale = earlyDetectedTicker ? 'en' as const : undefined;
  if (earlyDetectedTicker) {
    console.log(`[🇺🇸 Step 114 v4] US 티커 감지: "${earlyDetectedTicker}"`);
  }
  
  // 🚫 V89.5: 캐시 조회 비활성화 - 세션 오염 원인
  /*
  try {
    const cached = await getOriginalQueryCache(topic, sourceUrl);
    if (cached && !cached.isStale && cached.results.length > 0) {
      console.log(`[🎯 Step 83] ⚡ CACHE HIT! ${sourceUrl ? 'URL' : '질문'} 기반 → ${cached.results.length}개 결과 즉시 반환`);
      onProgress?.(`캐시된 ${cached.results.length}개 정보를 불러왔습니다 (즉시 응답)`);
      
      const cachedChunks: KnowledgeChunk[] = cached.results.map(r => ({
        url: r.url,
        title: r.title,
        snippet: r.snippet,
        publishedTime: r.publishedAt?.toISOString(),
        queryType: 'horizontal' as const,
        queryContext: `Cached: ${topic.slice(0, 30)}`,
        addedAt: new Date()
      }));
      
      const pool: KnowledgePool = {
        id: poolId,
        topic,
        createdAt: new Date(),
        lastUpdatedAt: new Date(),
        chunks: cachedChunks,
        turnCount: 0,
        agentStates: new Map(),
        nextSearchInterval: 2,
        nextSearchTurn: 2,
        searchCount: 0,
        detectedTicker: earlyDetectedTicker || undefined,
        searchLocale: earlySearchLocale || undefined,
        groupChatId,
        expiresAt
      };
      
      activePools.set(poolId, pool);
      initBackgroundSearch(poolId);
      console.log(`[🎯 Step 79] Background Search 초기화 완료 (캐시 HIT 경로)`);
      
      const searchTimeMs = Date.now() - startTime;
      console.log(`[🎯 Step 78] 캐시 풀 생성 완료: ${cachedChunks.length}개 청크 in ${searchTimeMs}ms`);
      
      return {
        pool,
        horizontalCount: cachedChunks.length,
        verticalCount: 0,
        totalChunks: cachedChunks.length,
        searchTimeMs
      };
    }
    console.log(`[🎯 Step 78] CACHE MISS - 새 검색 진행`);
  } catch (cacheError) {
    console.error('[🎯 Step 78] 캐시 조회 오류 (검색 진행):', cacheError);
  }
  */
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 🎯 Step 81: 통합 검색 (8개 병렬 → 1개 통합)
  // API 호출 87.5% 감소로 429 에러 방지
  // ═══════════════════════════════════════════════════════════════════════════
  
  // 🎯 Step 120: US 주식 티커 감지 → 영어 검색
  const detectedTicker = extractUSTickerFromTopic(topic);
  const searchLocale = detectedTicker ? 'en' as const : undefined;
  if (detectedTicker) {
    console.log(`[🇺🇸 Step 120] US 티커 감지: "${detectedTicker}" → 영어 검색 모드`);
  }
  
  // 🎯 Step 120: 티커를 전달하여 주식 전용 쿼리 생성
  const unifiedQuery = generateUnifiedQuery(topic, searchLocale, detectedTicker || undefined);
  console.log(`[🧠 Step 120] 통합 검색 시작: "${topic.slice(0, 40)}..." (locale: ${searchLocale || 'ko'}, ticker: ${detectedTicker || 'none'})`);
  onProgress?.('다양한 관점에서 정보를 수집하고 있습니다...');
  
  const allChunks: KnowledgeChunk[] = [];
  
  try {
    // 🚀 Step 95 v3: Primary 4초 + Fallback 3초 = 최대 7초 (Custom Search API는 1-2초면 충분)
    const searchResults = await Promise.race([
      executeGoogleSearch(unifiedQuery, 20, true, true, false, false, searchLocale),
      new Promise<never>((_, reject) => 
        setTimeout(() => reject(new Error('Unified search timeout')), 4000)
      )
    ]);
    
    // 검색 결과를 KnowledgeChunk로 변환 (절반은 vertical로 분류하여 다양성 유지)
    const halfIndex = Math.floor(searchResults.length / 2);
    for (let i = 0; i < searchResults.length; i++) {
      const chunk = searchResults[i];
      allChunks.push({
        ...chunk,
        queryType: i < halfIndex ? 'horizontal' as const : 'vertical' as const,
        queryContext: unifiedQuery.slice(0, 50),
        addedAt: new Date()
      });
    }
    
    console.log(`[🧠 Step 81] 통합 검색 완료: ${allChunks.length}개 결과`);
    onProgress?.(`${allChunks.length}개의 관련 정보를 수집했습니다.`);
  } catch (error) {
    console.error('[🧠 Step 81] 통합 검색 오류:', error);
    
    // 🚀 Step 93: 4개 순차 검색 → 1개 통합 프롬프트로 개선 (40초 → 10초)
    console.log('[🧠 Step 93] Fallback: 통합 프롬프트 검색으로 전환');
    
    try {
      // 🎯 Step 120: 하나의 통합 프롬프트로 다각도 검색
      // US 주식 티커 감지 시 영어 주식 전용 fallback 쿼리
      const integratedQuery = (searchLocale === 'en' && detectedTicker)
        ? `${detectedTicker} stock:
1. ${detectedTicker} stock news and analysis
2. ${detectedTicker} analyst ratings
3. ${detectedTicker} price forecast
4. ${detectedTicker} risks and outlook`
        : searchLocale === 'en'
        ? `Search for "${topic}" from multiple angles:
1. Supporting/positive arguments
2. Criticism/negative perspectives
3. Statistics, data, numbers
4. Legal/regulatory background and expert opinions`
        : `"${topic}"에 대해 다각도로 검색해주세요:
1. 찬성/지지 입장과 근거
2. 반대/비판 입장과 문제점
3. 관련 통계, 수치, 데이터
4. 법적/제도적 배경 및 전문가 의견`;
      
      const results = await Promise.race([
        executeGoogleSearch(integratedQuery, 16, true, true, false, false, searchLocale),
        new Promise<never>((_, reject) => 
          setTimeout(() => reject(new Error('Fallback search timeout')), 3000)
        )
      ]);
      
      const halfIdx = Math.floor(results.length / 2);
      for (let i = 0; i < results.length; i++) {
        allChunks.push({
          ...results[i],
          queryType: i < halfIdx ? 'horizontal' as const : 'vertical' as const,
          queryContext: 'integrated-fallback',
          addedAt: new Date()
        });
      }
      console.log(`[🧠 Step 93] 통합 Fallback 완료: ${results.length}개 결과`);
    } catch (fallbackError) {
      console.error('[🧠 Step 93] Fallback 검색도 실패:', fallbackError);
    }
  }
  
  const uniqueChunks = deduplicateChunks(allChunks);
  
  const pool: KnowledgePool = {
    id: poolId,
    topic,
    createdAt: new Date(),
    lastUpdatedAt: new Date(),
    chunks: uniqueChunks,
    turnCount: 0,
    agentStates: new Map(),
    // 지수적 검색: 첫 검색은 2턴 후, 이후 4, 8, 16...
    nextSearchInterval: 2,
    nextSearchTurn: 2,
    searchCount: 0,
    // 🎯 Step 114 v4: 초기화 시 감지된 US 티커/로케일 저장 (Deep Search 재사용)
    detectedTicker: detectedTicker || undefined,
    searchLocale: searchLocale || undefined,
    // 🎯 V89.0: 세션 격리 필수 필드
    groupChatId,
    expiresAt
  };
  
  activePools.set(poolId, pool);
  
  const searchTimeMs = Date.now() - startTime;
  const horizontalCount = uniqueChunks.filter(c => c.queryType === 'horizontal').length;
  const verticalCount = uniqueChunks.filter(c => c.queryType === 'vertical').length;
  
  console.log(`[🧠 Knowledge Pool] 초기화 완료: ${uniqueChunks.length}개 청크 (H=${horizontalCount}, V=${verticalCount}) in ${searchTimeMs}ms`);
  onProgress?.(`${uniqueChunks.length}개의 관련 정보를 수집했습니다.`);
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 🎯 Step 83: 검색 결과 캐시 저장 (URL 기반 우선, 비동기)
  // ═══════════════════════════════════════════════════════════════════════════
  if (uniqueChunks.length > 0) {
    saveOriginalQueryCache(
      topic,
      uniqueChunks.map(c => ({
        url: c.url,
        title: c.title,
        snippet: c.snippet || '',
        publishedAt: c.publishedTime ? new Date(c.publishedTime) : undefined
      })),
      sourceUrl // 🎯 Step 83: URL 기반 캐싱 지원
    ).then(queryId => {
      if (queryId) {
        console.log(`[🎯 Step 83] ✅ CACHE SAVED: ${sourceUrl ? 'URL' : '질문'} 기반 (${uniqueChunks.length} results)`);
      }
    }).catch(err => {
      console.error('[🎯 Step 83] 캐시 저장 오류:', err);
    });
  }
  
  return {
    pool,
    horizontalCount,
    verticalCount,
    totalChunks: uniqueChunks.length,
    searchTimeMs
  };
}

/**
 * Remove duplicate chunks based on URL
 */
function deduplicateChunks(chunks: KnowledgeChunk[]): KnowledgeChunk[] {
  const seen = new Set<string>();
  return chunks.filter(chunk => {
    const key = chunk.url || chunk.title;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Get relevant chunks from pool for a specific agent/context
 */
export function getRelevantChunks(
  poolId: string,
  agentName: string,
  contextKeywords: string[],
  maxChunks: number = 10
): KnowledgeChunk[] {
  const pool = activePools.get(poolId);
  if (!pool) return [];
  
  const scoredChunks = pool.chunks.map(chunk => {
    let score = 0;
    const content = `${chunk.title} ${chunk.snippet}`.toLowerCase();
    
    for (const keyword of contextKeywords) {
      if (content.includes(keyword.toLowerCase())) {
        score += 2;
      }
    }
    
    if (agentName && content.includes(agentName.toLowerCase())) {
      score += 5;
    }
    
    return { chunk, score };
  });
  
  return scoredChunks
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxChunks)
    .map(s => ({ ...s.chunk, relevanceScore: s.score }));
}

/**
 * 🎯 Perspective Seed: 검색 결과에서 추출된 잠재적 새 관점
 */
export interface PerspectiveSeed {
  name: string;           // 인물/조직 이름
  role: string;           // 역할 (예: "법조계 전문가", "관련 단체")
  stance: 'supporting' | 'opposing' | 'neutral';
  evidenceSnippet: string;
  sourceUrl: string;
}

/**
 * Phase B: Progressive Deep-Dive with Horizontal/Vertical Expansion
 * 
 * 🔄 v2.0 Enhanced Features:
 * - 수평 확장: 관련 조직, 인물, 분야로 검색 확장
 * - 수직 확장: 근본 원인, 심층 분석으로 깊이 확장
 * - 스케일링 볼륨: searchCount에 따라 검색량 증가 (8 → 12 → 16 → 20)
 * - 관점 추출: 검색 결과에서 새로운 토론 참여자 후보 추출
 */
export async function checkAndPerformDeepSearch(
  poolId: string,
  agentName: string,
  currentContext: string
): Promise<{ 
  shouldSearch: boolean; 
  newChunks: KnowledgeChunk[]; 
  perspectiveSeeds: PerspectiveSeed[];
}> {
  const pool = activePools.get(poolId);
  if (!pool) return { shouldSearch: false, newChunks: [], perspectiveSeeds: [] };
  
  const searchCount = pool.searchCount + 1; // 이번이 몇 번째 검색인지
  console.log(`[🧠 Knowledge Pool] 🔍 Progressive Deep Search #${searchCount} 실행 (turnCount: ${pool.turnCount})`);
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 🎯 Step 114 v4: 저장된 티커/로케일 사용 (fallback: 현재 topic에서 재감지)
  // pool.searchLocale은 initializeKnowledgePool에서 저장된 값
  // ═══════════════════════════════════════════════════════════════════════════
  const detectedTicker = pool.detectedTicker || extractUSTickerFromTopic(pool.topic);
  // pool.searchLocale이 'en'인 경우에만 영어, 그 외는 한국어 기본
  const searchLocale: 'en' | 'ko' | undefined = pool.searchLocale === 'en' ? 'en' : (detectedTicker ? 'en' : undefined);
  if (detectedTicker) {
    console.log(`[🇺🇸 Step 114 v4] Deep Search US 티커: "${detectedTicker}" (from ${pool.detectedTicker ? 'pool' : 're-detect'}) → 영어 검색 모드`);
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 📊 스케일링 볼륨: searchCount에 따라 검색량 증가
  // ═══════════════════════════════════════════════════════════════════════════
  const baseResults = 8;
  const scalingFactor = Math.min(searchCount, 4); // 최대 4배까지
  const maxResultsPerQuery = baseResults + (scalingFactor - 1) * 4; // 8 → 12 → 16 → 20
  console.log(`[📊 Scaling] 검색량: ${maxResultsPerQuery}개/쿼리 (검색 횟수: ${searchCount})`);
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 🔑 키워드 추출
  // ═══════════════════════════════════════════════════════════════════════════
  const extractKeywords = (text: string): string[] => {
    const words = text.match(/[가-힣a-zA-Z]{2,}/g) || [];
    const stopwords = ['으로', '에서', '입니다', '합니다', '있습니다', '하는', '하고', '되는', '것이', '이런', '저런', '어떤', 'the', 'is', 'are', 'what', 'how', '대해', '대한', '관해', '무엇'];
    return words.filter(w => !stopwords.includes(w.toLowerCase()));
  };
  
  const extractEntities = (text: string): string[] => {
    // 인명 패턴 (2-4글자 한글 이름)
    const koreanNames = text.match(/[가-힣]{2,4}(?=\s|$|씨|님|대통령|총리|장관|의원|교수|박사|변호사|기자|대표|회장|사장)/g) || [];
    // 조직명 패턴
    const orgs = text.match(/[가-힣]+(?:교|당|부|청|원|회|단체|그룹|재단|협회|연구소|센터|학교|대학)/g) || [];
    return [...new Set([...koreanNames, ...orgs])];
  };
  
  const currentKeywords = extractKeywords(currentContext);
  const topicKeywords = extractKeywords(pool.topic);
  const entities = extractEntities(pool.topic + ' ' + currentContext);
  
  const coreKeywords = [...new Set([...currentKeywords.slice(0, 3), ...topicKeywords.slice(0, 2)])];
  
  if (coreKeywords.length === 0 && !detectedTicker) {
    console.log(`[🧠 Knowledge Pool] ⚠️ No valid keywords - skipping Deep Search`);
    return { shouldSearch: false, newChunks: [], perspectiveSeeds: [] };
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 🎯 Step 114 v4: US 티커 감지 시 영어 키워드 사용 (Hangul 키워드 대신)
  // ticker + 영문 컨텍스트 추출로 영어 검색 결과 품질 향상
  // ═══════════════════════════════════════════════════════════════════════════
  let queryKeywords: string;
  if (searchLocale === 'en' && detectedTicker) {
    // 🇺🇸 영어 키워드: 티커 + 영문 단어만 추출
    const englishWords = pool.topic.match(/[a-zA-Z]{2,}/g) || [];
    const cleanEnglishWords = englishWords.filter(w => 
      !['the', 'is', 'are', 'of', 'and', 'or', 'in', 'to', 'for'].includes(w.toLowerCase())
    );
    // 티커를 먼저, 그 다음 영문 단어들
    queryKeywords = [detectedTicker, ...cleanEnglishWords.slice(0, 2)].join(' ');
    console.log(`[🇺🇸 Step 114 v4] 영어 검색 키워드: "${queryKeywords}"`);
  } else {
    // 🇰🇷 한국어 키워드: 기존 방식
    queryKeywords = coreKeywords.join(' ');
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 🌐 수평 확장 쿼리 (관련 조직, 인물, 분야)
  // 🎯 Step 120: US 티커 감지 시 주식 전용 영어 쿼리 생성
  // ═══════════════════════════════════════════════════════════════════════════
  const horizontalQueries: string[] = [];
  
  if (searchLocale === 'en' && detectedTicker) {
    // 🇺🇸 US 주식: 티커 기반 주식 전용 쿼리 (Bloomberg, Reuters 등 영문 소스 타겟)
    horizontalQueries.push(`${detectedTicker} stock news latest 2025`);
    horizontalQueries.push(`${detectedTicker} analyst ratings buy sell hold`);
    horizontalQueries.push(`${detectedTicker} stock criticism concerns risks`);
  } else if (searchLocale === 'en') {
    // 🇺🇸 영어 검색 (티커 없음)
    horizontalQueries.push(`${queryKeywords} related companies organizations 2025`);
    horizontalQueries.push(`${queryKeywords} analysts experts opinions outlook`);
    horizontalQueries.push(`${queryKeywords} criticism concerns risks negative`);
  } else {
    // 🇰🇷 한국어 쿼리 (기존)
    if (entities.length > 0) {
      horizontalQueries.push(`${entities[0]} 관련 조직 단체 배경 2025`);
    }
    horizontalQueries.push(`${queryKeywords} 관련 인물 전문가 입장`);
    horizontalQueries.push(`${queryKeywords} 반대 의견 비판 논란`);
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 📉 수직 확장 쿼리 (근본 원인, 심층 분석)
  // 🎯 Step 120: US 티커 감지 시 주식 전용 영어 쿼리 생성
  // ═══════════════════════════════════════════════════════════════════════════
  const verticalQueries: string[] = [];
  
  if (searchLocale === 'en' && detectedTicker) {
    // 🇺🇸 US 주식: 티커 기반 주식 전용 쿼리 (재무/분석 데이터)
    verticalQueries.push(`${detectedTicker} earnings report revenue profit 2024 2025`);
    verticalQueries.push(`${detectedTicker} stock price target forecast`);
    verticalQueries.push(`${detectedTicker} SEC filings 10-K 10-Q`);
  } else if (searchLocale === 'en') {
    // 🇺🇸 영어 검색 (티커 없음)
    verticalQueries.push(`${queryKeywords} history background fundamentals`);
    verticalQueries.push(`${queryKeywords} statistics data earnings 2024 2025`);
    verticalQueries.push(`${queryKeywords} analyst ratings price target forecast`);
  } else {
    // 🇰🇷 한국어 쿼리 (기존)
    verticalQueries.push(`${queryKeywords} 근본 원인 배경 역사`);
    verticalQueries.push(`${queryKeywords} 심층 분석 통계 데이터 2025`);
    verticalQueries.push(`${queryKeywords} 전문가 분석 해설 의견`);
  }
  
  console.log(`[🌐 Horizontal] ${horizontalQueries.length}개 쿼리: ${horizontalQueries.map(q => q.slice(0, 30)).join(' | ')}`);
  console.log(`[📉 Vertical] ${verticalQueries.length}개 쿼리: ${verticalQueries.map(q => q.slice(0, 30)).join(' | ')}`);
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 🚀 병렬 검색 실행
  // ═══════════════════════════════════════════════════════════════════════════
  const existingUrls = new Set(pool.chunks.map(c => c.url));
  const allNewChunks: KnowledgeChunk[] = [];
  
  try {
    // 수평 검색 (병렬) - 🎯 Step 114 v3: locale 파라미터 전달
    const horizontalPromises = horizontalQueries.map(async (query) => {
      try {
        const chunks = await executeGoogleSearch(query, maxResultsPerQuery, true, false, false, false, searchLocale);
        return chunks.map(c => ({
          ...c,
          queryType: 'horizontal' as const,
          queryContext: `Horizontal Deep Search #${searchCount}: ${query.slice(0, 30)}`,
          addedAt: new Date()
        }));
      } catch (err) {
        console.error(`[🌐 Horizontal] 검색 실패: ${query}`, err);
        return [];
      }
    });
    
    // 수직 검색 (병렬) - 🎯 Step 114 v3: locale 파라미터 전달
    const verticalPromises = verticalQueries.map(async (query) => {
      try {
        const chunks = await executeGoogleSearch(query, maxResultsPerQuery, true, false, false, false, searchLocale);
        return chunks.map(c => ({
          ...c,
          queryType: 'vertical' as const,
          queryContext: `Vertical Deep Search #${searchCount}: ${query.slice(0, 30)}`,
          addedAt: new Date()
        }));
      } catch (err) {
        console.error(`[📉 Vertical] 검색 실패: ${query}`, err);
        return [];
      }
    });
    
    // 모든 검색 완료 대기 (15초 타임아웃)
    const timeoutPromise = new Promise<KnowledgeChunk[][]>((_, reject) => 
      setTimeout(() => reject(new Error('Deep Search timeout')), 15000)
    );
    
    const allResults = await Promise.race([
      Promise.all([...horizontalPromises, ...verticalPromises]),
      timeoutPromise
    ]);
    
    // 결과 수집 및 중복 제거
    for (const chunks of allResults) {
      for (const chunk of chunks) {
        if (!existingUrls.has(chunk.url)) {
          existingUrls.add(chunk.url);
          allNewChunks.push(chunk);
        }
      }
    }
    
    // Pool에 추가
    pool.chunks.push(...allNewChunks);
    pool.lastUpdatedAt = new Date();
    
    const horizontalCount = allNewChunks.filter(c => c.queryType === 'horizontal').length;
    const verticalCount = allNewChunks.filter(c => c.queryType === 'vertical').length;
    
    console.log(`[🧠 Knowledge Pool] Deep Search #${searchCount} 완료: ${allNewChunks.length}개 새 청크 (H=${horizontalCount}, V=${verticalCount})`);
    console.log(`[🧠 Knowledge Pool] 전체 청크 수: ${pool.chunks.length}개`);
    
  } catch (error) {
    console.error('[🧠 Knowledge Pool] Progressive Deep Search 실패:', error);
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 🎭 관점 추출 (Perspective Mining)
  // ═══════════════════════════════════════════════════════════════════════════
  const perspectiveSeeds = extractPerspectivesFromChunks(allNewChunks, pool.topic);
  
  if (perspectiveSeeds.length > 0) {
    console.log(`[🎭 Perspective Mining] ${perspectiveSeeds.length}개 새 관점 후보 발견:`);
    perspectiveSeeds.forEach((p, i) => {
      console.log(`  ${i + 1}. ${p.name} (${p.role}) - ${p.stance}`);
    });
  }
  
  return { shouldSearch: true, newChunks: allNewChunks, perspectiveSeeds };
}

/**
 * 🎭 검색 결과에서 새로운 관점(토론 참여자) 후보 추출
 */
function extractPerspectivesFromChunks(
  chunks: KnowledgeChunk[], 
  topic: string
): PerspectiveSeed[] {
  const perspectives: PerspectiveSeed[] = [];
  const seenNames = new Set<string>();
  
  // 역할 키워드 매핑
  const rolePatterns: { pattern: RegExp; role: string }[] = [
    { pattern: /([가-힣]{2,4})\s*(교수|박사|연구원)/, role: '학계 전문가' },
    { pattern: /([가-힣]{2,4})\s*(변호사|판사|검사)/, role: '법조계 전문가' },
    { pattern: /([가-힣]{2,4})\s*(의원|장관|차관|국장)/, role: '정치인/관료' },
    { pattern: /([가-힣]{2,4})\s*(대표|회장|사장|이사)/, role: '기업/조직 대표' },
    { pattern: /([가-힣]{2,4})\s*(기자|PD|앵커)/, role: '언론인' },
    { pattern: /([가-힣]+(?:교|당|부|청|회|단체|재단|협회))\s*(?:측|관계자)?/, role: '관련 단체' },
  ];
  
  // 입장 키워드
  const supportKeywords = ['지지', '찬성', '옹호', '긍정', '환영', '동의'];
  const opposeKeywords = ['반대', '비판', '우려', '부정', '규탄', '의혹', '논란'];
  
  for (const chunk of chunks) {
    const content = `${chunk.title} ${chunk.snippet || ''}`;
    
    for (const { pattern, role } of rolePatterns) {
      const matches = content.match(pattern);
      if (matches && matches[1]) {
        const name = matches[1];
        
        // 중복 체크
        if (seenNames.has(name) || name.length < 2) continue;
        
        // 주제와 관련 있는지 확인 (최소한의 연관성)
        const topicWords = topic.match(/[가-힣a-zA-Z]{2,}/g) || [];
        const isRelevant = topicWords.some(w => content.includes(w));
        if (!isRelevant) continue;
        
        // 입장 판별
        let stance: 'supporting' | 'opposing' | 'neutral' = 'neutral';
        if (supportKeywords.some(kw => content.includes(kw))) {
          stance = 'supporting';
        } else if (opposeKeywords.some(kw => content.includes(kw))) {
          stance = 'opposing';
        }
        
        seenNames.add(name);
        perspectives.push({
          name,
          role,
          stance,
          evidenceSnippet: chunk.snippet?.slice(0, 100) || chunk.title,
          sourceUrl: chunk.url
        });
        
        // 🎯 V58.2: 최대 12개까지
        if (perspectives.length >= 12) break;
      }
    }
    
    if (perspectives.length >= 12) break;
  }
  
  return perspectives;
}

/**
 * Check if agent's response is repetitive
 */
export function checkRepetition(
  poolId: string,
  agentName: string,
  proposedResponse: string,
  historyContext: string
): { isRepetitive: boolean; similarity: number } {
  const historyWords = new Set(historyContext.toLowerCase().split(/\s+/).filter(w => w.length > 2));
  const responseWords = proposedResponse.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  
  let overlap = 0;
  for (const word of responseWords) {
    if (historyWords.has(word)) overlap++;
  }
  
  const similarity = responseWords.length > 0 ? overlap / responseWords.length : 0;
  const isRepetitive = similarity > 0.6;
  
  return { isRepetitive, similarity };
}

/**
 * Handle agent lifecycle based on repetition
 */
export function handleAgentLifecycle(
  poolId: string,
  agentName: string,
  isKeyPersona: boolean
): AgentState {
  const pool = activePools.get(poolId);
  if (!pool) {
    return { name: agentName, consecutiveTurnCount: 0, status: 'active' };
  }
  
  let agentState = pool.agentStates.get(agentName);
  if (!agentState) {
    agentState = { name: agentName, consecutiveTurnCount: 0, status: 'active' };
    pool.agentStates.set(agentName, agentState);
  }
  
  if (isKeyPersona) {
    agentState.status = 'cooldown';
    agentState.cooldownUntilTurn = pool.turnCount + 3;
    console.log(`[🧠 Lifecycle] ${agentName}: Cooldown (until turn ${agentState.cooldownUntilTurn})`);
  } else {
    agentState.status = 'deactivated';
    console.log(`[🧠 Lifecycle] ${agentName}: Deactivated (Side Persona)`);
  }
  
  return agentState;
}

/**
 * Check if agent can speak (not in cooldown/deactivated)
 */
export function canAgentSpeak(poolId: string, agentName: string): boolean {
  const pool = activePools.get(poolId);
  if (!pool) return true;
  
  const agentState = pool.agentStates.get(agentName);
  if (!agentState) return true;
  
  if (agentState.status === 'deactivated') return false;
  
  if (agentState.status === 'cooldown') {
    if (agentState.cooldownUntilTurn && pool.turnCount >= agentState.cooldownUntilTurn) {
      agentState.status = 'active';
      agentState.consecutiveTurnCount = 0;
      console.log(`[🧠 Lifecycle] ${agentName}: Cooldown 종료, 재활성화`);
      return true;
    }
    return false;
  }
  
  return true;
}

/**
 * Increment the pool's turn count for every processed turn
 * This should be called for EVERY turn, not just deep search turns
 */
export function incrementTurnCount(poolId: string): number {
  const pool = activePools.get(poolId);
  if (!pool) return 0;
  
  pool.turnCount++;
  pool.lastUpdatedAt = new Date();
  console.log(`[🧠 Knowledge Pool] 턴 카운트 증가: ${pool.turnCount}`);
  return pool.turnCount;
}

/**
 * Check if deep search should be triggered based on exponential interval
 * Pattern: 2턴 → 6턴(+4) → 14턴(+8) → 30턴(+16) ...
 */
export function shouldTriggerDeepSearch(poolId: string): boolean {
  const pool = activePools.get(poolId);
  if (!pool) return false;
  
  // 지수적 간격: 현재 턴이 다음 검색 턴과 일치하면 트리거
  const shouldTrigger = pool.turnCount > 0 && pool.turnCount === pool.nextSearchTurn;
  
  console.log(`[🔍 Exponential] 체크: 현재 턴=${pool.turnCount}, 다음 검색=${pool.nextSearchTurn}, 트리거=${shouldTrigger}`);
  
  if (shouldTrigger) {
    console.log(`[🔍 Exponential Search] 🎯 트리거! 턴 ${pool.turnCount}, 검색 횟수 ${pool.searchCount + 1}번째`);
  }
  
  return shouldTrigger;
}

/**
 * Advance to next exponential search interval after a search is completed
 * Called after deep search is performed
 */
export function advanceSearchInterval(poolId: string): void {
  const pool = activePools.get(poolId);
  if (!pool) return;
  
  pool.searchCount++;
  const currentInterval = pool.nextSearchInterval;
  pool.nextSearchInterval = currentInterval * 2; // 2 → 4 → 8 → 16...
  pool.nextSearchTurn = pool.turnCount + pool.nextSearchInterval;
  
  console.log(`[🔍 Exponential Search] 다음 검색: ${pool.nextSearchTurn}턴 (간격: ${pool.nextSearchInterval}턴)`);
}

/**
 * Get pool by ID
 * 🎯 V89.0: 선택적 groupChatId 검증 지원
 * @param poolId Pool ID
 * @param verifyGroupChatId 선택적 검증용 groupChatId (제공 시 Security Check 수행)
 */
export function getKnowledgePool(poolId: string, verifyGroupChatId?: number): KnowledgePool | undefined {
  const pool = activePools.get(poolId);
  
  // 🎯 V89.0: Security Check - groupChatId 검증 요청 시 수행
  if (pool && verifyGroupChatId !== undefined) {
    if (!verifyPoolOwnership(poolId, verifyGroupChatId)) {
      console.error(`[🚨 V89.0 SECURITY] getKnowledgePool blocked: poolId=${poolId}, requested groupChatId=${verifyGroupChatId}`);
      return undefined;
    }
  }
  
  // 🎯 V89.0: TTL 만료 체크
  if (pool && new Date() > pool.expiresAt) {
    console.warn(`[🔒 V89.0] Pool TTL expired, removing: ${poolId}`);
    activePools.delete(poolId);
    backgroundSearchStates.delete(poolId);
    return undefined;
  }
  
  return pool;
}

/**
 * Delete pool when conversation ends
 */
export function deleteKnowledgePool(poolId: string): boolean {
  return activePools.delete(poolId);
}

/**
 * 🎯 Step 59 Fix: Reset Deep Search intervals after user direct input
 * 
 * When user submits a new direct question (not speaker chip follow-up),
 * reset the search intervals to start fresh while preserving existing chunks.
 * This ensures the search logic restarts from the beginning.
 */
export function resetDeepSearchIntervals(poolId: string): void {
  const pool = activePools.get(poolId);
  if (!pool) {
    console.log(`[🔄 Deep Search Reset] Pool not found: ${poolId}`);
    return;
  }
  
  // Reset turn count and search intervals to initial values
  pool.turnCount = 0;
  pool.nextSearchInterval = 2;  // Start at 2-turn interval
  pool.nextSearchTurn = 2;      // Next trigger at turn 2
  pool.searchCount = 0;
  pool.lastUpdatedAt = new Date();
  
  console.log(`[🔄 Deep Search Reset] Pool ${poolId} reset: turnCount=0, nextSearchTurn=2, chunks preserved=${pool.chunks.length}`);
}

/**
 * Get all chunks as SearchChunk format (for compatibility)
 */
export function getPoolAsSearchChunks(poolId: string): SearchChunk[] {
  const pool = activePools.get(poolId);
  if (!pool) return [];
  
  return pool.chunks.map(({ queryType, queryContext, addedAt, relevanceScore, ...searchChunk }) => searchChunk);
}

// ═══════════════════════════════════════════════════════════════════════════════
// 🚀 PREEMPTIVE BACKGROUND SEARCH SYSTEM v1.0
// 
// Architecture:
// - Turn 1 (after first answer) → Immediately start 2nd search in background
// - Turn reaches halfway to next trigger → Start next search preemptively
// - When user asks follow-up → Instantly use pre-loaded results (0s wait)
// 
// Trigger Pattern:
//   Current triggers: 2 → 6 → 14 → 30
//   Preemptive starts: 1 → 3 → 9 → 22 (halfway points)
// ═══════════════════════════════════════════════════════════════════════════════

interface PreemptiveSearchResult {
  searchNumber: number;
  chunks: KnowledgeChunk[];
  perspectiveSeeds: PerspectiveSeed[];
  completedAt: Date;
  status: 'pending' | 'running' | 'completed' | 'failed';
}

interface BackgroundSearchState {
  poolId: string;
  preloadedResults: Map<number, PreemptiveSearchResult>;  // searchNumber → result
  currentSearchNumber: number;
  isSearchRunning: boolean;
  lastContext: string;
}

const backgroundSearchStates = new Map<string, BackgroundSearchState>();

/**
 * 🚨 V89.5: Clear ALL background search states for session isolation
 * 이전 세션의 검색 상태/화자가 새 세션에 유입되지 않도록 보장
 */
export function clearAllBackgroundSearchStates(groupChatId: number): void {
  const keysToDelete: string[] = [];
  
  for (const [poolId, state] of backgroundSearchStates.entries()) {
    // SESSION_{groupChatId}_ 형식 체크
    if (!poolId.includes(`SESSION_${groupChatId}_`)) {
      keysToDelete.push(poolId);
    }
  }
  
  if (keysToDelete.length > 0) {
    console.log(`[🧹 V89.5 SESSION PURGE] Clearing ${keysToDelete.length} orphaned background search states`);
    for (const poolId of keysToDelete) {
      backgroundSearchStates.delete(poolId);
      console.log(`[🧹 V89.5] Deleted: ${poolId}`);
    }
  }
}

/**
 * 🚀 Initialize background search state for a pool
 * Called after initializeKnowledgePool completes
 */
export function initBackgroundSearch(poolId: string): void {
  backgroundSearchStates.set(poolId, {
    poolId,
    preloadedResults: new Map(),
    currentSearchNumber: 0,
    isSearchRunning: false,
    lastContext: ''
  });
  console.log(`[🚀 Preemptive] Background search state initialized for pool: ${poolId}`);
}

/**
 * 🎯 Start preemptive background search (non-blocking)
 * This runs in background and stores results for later use
 */
export async function startPreemptiveSearch(
  poolId: string,
  context: string,
  targetSearchNumber: number
): Promise<void> {
  const state = backgroundSearchStates.get(poolId);
  if (!state) {
    console.log(`[🚀 Preemptive] No state found for pool: ${poolId}`);
    return;
  }
  
  // 🔧 Step 56 Fix: Only skip if COMPLETED, allow retry for failed searches
  const existingResult = state.preloadedResults.get(targetSearchNumber);
  if (existingResult) {
    if (existingResult.status === 'completed') {
      console.log(`[🚀 Preemptive] Search #${targetSearchNumber} already completed, skipping`);
      return;
    }
    if (existingResult.status === 'running') {
      console.log(`[🚀 Preemptive] Search #${targetSearchNumber} already running, skipping`);
      return;
    }
    // If 'failed', delete and retry
    if (existingResult.status === 'failed') {
      console.log(`[🚀 Preemptive] Search #${targetSearchNumber} previously failed, retrying...`);
      state.preloadedResults.delete(targetSearchNumber);
    }
  }
  
  if (state.isSearchRunning) {
    console.log(`[🚀 Preemptive] Another search already running, skipping`);
    return;
  }
  
  state.isSearchRunning = true;
  state.lastContext = context;
  
  console.log(`[🚀 Preemptive] 🔥 Starting background Deep Search #${targetSearchNumber}`);
  const startTime = Date.now();
  
  // Mark as pending
  state.preloadedResults.set(targetSearchNumber, {
    searchNumber: targetSearchNumber,
    chunks: [],
    perspectiveSeeds: [],
    completedAt: new Date(),
    status: 'running'
  });
  
  try {
    // Run deep search (this is the actual search logic)
    const result = await performPreemptiveDeepSearch(poolId, context, targetSearchNumber);
    
    const elapsed = Date.now() - startTime;
    
    // Store result
    state.preloadedResults.set(targetSearchNumber, {
      searchNumber: targetSearchNumber,
      chunks: result.chunks,
      perspectiveSeeds: result.perspectiveSeeds,
      completedAt: new Date(),
      status: 'completed'
    });
    
    console.log(`[🚀 Preemptive] ✅ Background Search #${targetSearchNumber} completed in ${elapsed}ms`);
    console.log(`[🚀 Preemptive] 📦 Preloaded: ${result.chunks.length} chunks, ${result.perspectiveSeeds.length} perspectives`);
    
  } catch (error) {
    console.error(`[🚀 Preemptive] ❌ Background Search #${targetSearchNumber} failed:`, error);
    state.preloadedResults.set(targetSearchNumber, {
      searchNumber: targetSearchNumber,
      chunks: [],
      perspectiveSeeds: [],
      completedAt: new Date(),
      status: 'failed'
    });
  } finally {
    state.isSearchRunning = false;
  }
}

/**
 * 🔍 Perform the actual preemptive deep search
 * Similar to checkAndPerformDeepSearch but without modifying pool state
 * 
 * 🎯 v2.0: 원본 질문 단위 캐싱 추가
 * - 첫 번째 검색(#1)에서 pool.topic을 키로 캐시 체크
 * - 캐시 HIT 시 즉시 반환 (수 초 → 밀리초)
 * - 캐시 MISS 시 검색 후 저장
 */
async function performPreemptiveDeepSearch(
  poolId: string,
  currentContext: string,
  searchNumber: number
): Promise<{ chunks: KnowledgeChunk[]; perspectiveSeeds: PerspectiveSeed[] }> {
  const pool = activePools.get(poolId);
  if (!pool) return { chunks: [], perspectiveSeeds: [] };
  
  console.log(`[🚀 Preemptive] 🔍 Executing Deep Search #${searchNumber}`);
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 🎯 원본 질문 단위 캐시 체크 (첫 번째 검색에서만)
  // ═══════════════════════════════════════════════════════════════════════════
  if (searchNumber === 1) {
    const originalQuery = pool.topic;
    const cached = await getOriginalQueryCache(originalQuery);
    
    if (cached && !cached.isStale) {
      console.log(`[🎯 Original Cache] ⚡ HIT! 즉시 반환 (${cached.results.length}개 결과)`);
      
      // 캐시된 결과를 KnowledgeChunk 형식으로 변환
      const cachedChunks: KnowledgeChunk[] = cached.results.map(r => ({
        url: r.url,
        title: r.title,
        snippet: r.snippet,
        publishedTime: r.publishedAt?.toISOString(),
        queryType: 'horizontal' as const,
        queryContext: `Cached: ${originalQuery.slice(0, 30)}`,
        addedAt: new Date()
      }));
      
      // 캐시된 결과에서도 관점 추출
      const perspectiveSeeds = extractPerspectivesFromChunks(cachedChunks, pool.topic);
      
      return { chunks: cachedChunks, perspectiveSeeds };
    }
    
    console.log(`[🎯 Original Cache] MISS - 검색 진행`);
  }
  
  // Scaling volume based on search number
  const baseResults = 8;
  const scalingFactor = Math.min(searchNumber, 4);
  const maxResultsPerQuery = baseResults + (scalingFactor - 1) * 4;
  
  // Extract keywords
  const extractKeywords = (text: string): string[] => {
    const words = text.match(/[가-힣a-zA-Z]{2,}/g) || [];
    const stopwords = ['으로', '에서', '입니다', '합니다', '있습니다', '하는', '하고', '되는', '것이', '이런', '저런', '어떤', 'the', 'is', 'are', 'what', 'how', '대해', '대한', '관해', '무엇'];
    return words.filter(w => !stopwords.includes(w.toLowerCase()));
  };
  
  const currentKeywords = extractKeywords(currentContext);
  const topicKeywords = extractKeywords(pool.topic);
  const coreKeywords = [...new Set([...currentKeywords.slice(0, 3), ...topicKeywords.slice(0, 2)])];
  
  if (coreKeywords.length === 0) {
    return { chunks: [], perspectiveSeeds: [] };
  }
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 🎯 Step 81: 통합 검색 (6개 병렬 → 1개 통합)
  // API 호출 83% 감소로 429 에러 방지
  // 🔧 V37.1 FIX: Google Search는 간단한 키워드만 사용 (한국어 프롬프트 제거)
  // ═══════════════════════════════════════════════════════════════════════════
  const unifiedDeepQuery = coreKeywords.join(' ');
  
  const existingUrls = new Set(pool.chunks.map(c => c.url));
  const allNewChunks: KnowledgeChunk[] = [];
  
  try {
    console.log(`[🚀 Step 81] 통합 Deep Search 시작 (키워드: ${coreKeywords.join(', ')})`);
    
    // 🚀 Step 95 v3: Primary 4초 + Fallback 3초 = 최대 7초 (Custom Search API는 1-2초면 충분)
    const searchResults = await Promise.race([
      executeGoogleSearch(unifiedDeepQuery, maxResultsPerQuery * 2, true, true),
      new Promise<SearchChunk[]>((_, reject) => 
        setTimeout(() => reject(new Error('Unified deep search timeout')), 4000)
      )
    ]);
    
    for (const chunk of searchResults) {
      if (!existingUrls.has(chunk.url)) {
        existingUrls.add(chunk.url);
        allNewChunks.push({
          ...chunk,
          queryType: 'horizontal' as const,
          queryContext: `Preemptive #${searchNumber}: Unified Deep Search`,
          addedAt: new Date()
        });
      }
    }
    
    console.log(`[🚀 Step 81] 통합 Deep Search 완료: ${allNewChunks.length}개 새 결과`);
    
  } catch (error) {
    console.error('[🚀 Step 81] 통합 Deep Search 오류, Fallback 시도:', error);
    
    // 🚀 Step 93: 2개 순차 검색 → 1개 통합 프롬프트로 개선
    console.log(`[🚀 Step 93] Deep Search Fallback: 통합 프롬프트 검색`);
    
    try {
      // 🔧 V37.1 FIX: 간단한 키워드 쿼리 사용
      const integratedDeepQuery = coreKeywords.join(' ');
      
      const results = await Promise.race([
        executeGoogleSearch(integratedDeepQuery, maxResultsPerQuery * 2, true, true),
        new Promise<SearchChunk[]>((_, reject) => 
          setTimeout(() => reject(new Error('Deep fallback timeout')), 3000)
        )
      ]);
      
      for (const chunk of results) {
        if (!existingUrls.has(chunk.url)) {
          existingUrls.add(chunk.url);
          allNewChunks.push({
            ...chunk,
            queryType: 'horizontal' as const,
            queryContext: `Preemptive #${searchNumber}: integrated-fallback`,
            addedAt: new Date()
          });
        }
      }
      console.log(`[🚀 Step 93] Deep Fallback 완료: ${allNewChunks.length}개 새 결과`);
    } catch (fallbackError) {
      console.error('[🚀 Step 93] Fallback 검색도 실패:', fallbackError);
    }
  }
  
  // Extract perspectives
  const perspectiveSeeds = extractPerspectivesFromChunks(allNewChunks, pool.topic);
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 🎯 원본 질문 단위 캐시 저장 (첫 번째 검색에서만)
  // ═══════════════════════════════════════════════════════════════════════════
  if (searchNumber === 1 && allNewChunks.length > 0) {
    const originalQuery = pool.topic;
    
    // 비동기로 저장 (응답 지연 방지)
    saveOriginalQueryCache(
      originalQuery,
      allNewChunks.map(c => ({
        url: c.url,
        title: c.title,
        snippet: c.snippet || '',
        publishedAt: c.publishedTime ? new Date(c.publishedTime) : undefined
      }))
    ).then(queryId => {
      if (queryId) {
        console.log(`[🎯 Original Cache] ✅ Saved for "${originalQuery.slice(0, 40)}..." (${allNewChunks.length} results)`);
      }
    }).catch(err => {
      console.error('[🎯 Original Cache] Save failed:', err);
    });
  }
  
  return { chunks: allNewChunks, perspectiveSeeds };
}

/**
 * 📦 Get preloaded search results and apply to pool
 * Returns true if preloaded results were available
 */
export function applyPreloadedResults(
  poolId: string,
  searchNumber: number
): { applied: boolean; chunks: KnowledgeChunk[]; perspectiveSeeds: PerspectiveSeed[] } {
  const state = backgroundSearchStates.get(poolId);
  const pool = activePools.get(poolId);
  
  if (!state || !pool) {
    return { applied: false, chunks: [], perspectiveSeeds: [] };
  }
  
  const preloaded = state.preloadedResults.get(searchNumber);
  
  if (!preloaded || preloaded.status !== 'completed') {
    console.log(`[🚀 Preemptive] No preloaded results for Search #${searchNumber} (status: ${preloaded?.status || 'none'})`);
    return { applied: false, chunks: [], perspectiveSeeds: [] };
  }
  
  // Apply chunks to pool (deduplicated)
  const existingUrls = new Set(pool.chunks.map(c => c.url));
  const newChunks: KnowledgeChunk[] = [];
  
  for (const chunk of preloaded.chunks) {
    if (!existingUrls.has(chunk.url)) {
      existingUrls.add(chunk.url);
      newChunks.push(chunk);
      pool.chunks.push(chunk);
    }
  }
  
  pool.lastUpdatedAt = new Date();
  
  // Remove from preloaded cache (already applied)
  state.preloadedResults.delete(searchNumber);
  
  console.log(`[🚀 Preemptive] ✅ Applied preloaded Search #${searchNumber}: ${newChunks.length} new chunks added`);
  console.log(`[🚀 Preemptive] 📊 Total pool chunks: ${pool.chunks.length}`);
  
  return { 
    applied: true, 
    chunks: newChunks, 
    perspectiveSeeds: preloaded.perspectiveSeeds 
  };
}

/**
 * 🎯 Check and trigger preemptive search based on turn count
 * 
 * Logic:
 * - Turn 1: Start search for interval #1 (normally triggers at turn 2)
 * - Turn reaches halfway to next trigger: Start next search
 * 
 * Example with intervals 2→6→14→30:
 * - Turn 1: Start search #1 (halfwayTarget = 2/2 = 1)
 * - Turn 3: Start search #2 (halfwayTarget = 6/2 = 3, since we're at turn 3)
 * - Turn 9: Start search #3 (halfwayTarget = 14/2 ~= 7-9)
 */
export function checkAndStartPreemptiveSearch(
  poolId: string,
  context: string
): void {
  const pool = activePools.get(poolId);
  const state = backgroundSearchStates.get(poolId);
  
  if (!pool || !state) return;
  
  const currentTurn = pool.turnCount;
  const nextSearchTurn = pool.nextSearchTurn;
  const nextSearchNumber = pool.searchCount + 1;
  
  // Calculate halfway point
  // For first search: if nextSearchTurn is 2, halfway is 1
  // For second search: if nextSearchTurn is 6, halfway is 3
  const halfwayTurn = Math.floor(nextSearchTurn / 2);
  
  console.log(`[🚀 Preemptive] Turn check: current=${currentTurn}, nextTrigger=${nextSearchTurn}, halfway=${halfwayTurn}`);
  
  // Trigger preemptive search if we're at or past halfway
  if (currentTurn >= halfwayTurn && !state.preloadedResults.has(nextSearchNumber)) {
    console.log(`[🚀 Preemptive] 🎯 Halfway trigger! Starting preemptive Search #${nextSearchNumber}`);
    
    // Start in background (non-blocking)
    startPreemptiveSearch(poolId, context, nextSearchNumber)
      .catch(err => console.error('[🚀 Preemptive] Background search error:', err));
  }
}

/**
 * 🚀 Trigger immediate background search after first answer
 * Called at the end of Phase 2 debate generation
 * 🎯 Step 82: 3초 지연 후 시작 (Phase 1과 API 충돌 방지)
 */
export function triggerImmediateBackgroundSearch(
  poolId: string,
  context: string
): void {
  const pool = activePools.get(poolId);
  if (!pool) return;
  
  // Initialize background state if needed
  if (!backgroundSearchStates.has(poolId)) {
    initBackgroundSearch(poolId);
  }
  
  console.log(`[🚀 Preemptive] 🔥 Background search 예약 (3초 지연 - API 충돌 방지)`);
  
  // 🎯 Step 82: 3초 지연 후 시작 (Phase 1 응답과 API 충돌 방지)
  setTimeout(() => {
    console.log(`[🚀 Preemptive] 🔥 Background search #1 시작 (3초 지연 완료)`);
    // Start search #1 after delay (normally would wait until turn 2)
    startPreemptiveSearch(poolId, context, 1)
      .catch(err => console.error('[🚀 Preemptive] Immediate search error:', err));
  }, 3000);
}

/**
 * 🔍 Enhanced deep search that uses preloaded results if available
 * This replaces direct calls to checkAndPerformDeepSearch
 */
export async function performDeepSearchWithPreload(
  poolId: string,
  agentName: string,
  currentContext: string
): Promise<{ 
  shouldSearch: boolean; 
  newChunks: KnowledgeChunk[]; 
  perspectiveSeeds: PerspectiveSeed[];
  wasPreloaded: boolean;
}> {
  const pool = activePools.get(poolId);
  if (!pool) return { shouldSearch: false, newChunks: [], perspectiveSeeds: [], wasPreloaded: false };
  
  const searchNumber = pool.searchCount + 1;
  
  // Try to use preloaded results first
  const preloaded = applyPreloadedResults(poolId, searchNumber);
  
  if (preloaded.applied) {
    console.log(`[🧠 Knowledge Pool] ⚡ Using preloaded Deep Search #${searchNumber} (0s wait!)`);
    
    // Advance search interval
    advanceSearchInterval(poolId);
    
    // Start next preemptive search
    checkAndStartPreemptiveSearch(poolId, currentContext);
    
    return {
      shouldSearch: true,
      newChunks: preloaded.chunks,
      perspectiveSeeds: preloaded.perspectiveSeeds,
      wasPreloaded: true
    };
  }
  
  // Fallback to regular deep search if no preloaded results
  console.log(`[🧠 Knowledge Pool] No preloaded results, performing regular Deep Search #${searchNumber}`);
  
  const result = await checkAndPerformDeepSearch(poolId, agentName, currentContext);
  
  if (result.shouldSearch) {
    advanceSearchInterval(poolId);
    
    // Start next preemptive search
    checkAndStartPreemptiveSearch(poolId, currentContext);
  }
  
  return { ...result, wasPreloaded: false };
}

/**
 * Get background search status for debugging
 */
export function getBackgroundSearchStatus(poolId: string): {
  isRunning: boolean;
  preloadedCount: number;
  preloadedNumbers: number[];
} {
  const state = backgroundSearchStates.get(poolId);
  if (!state) {
    return { isRunning: false, preloadedCount: 0, preloadedNumbers: [] };
  }
  
  const completedNumbers = Array.from(state.preloadedResults.entries())
    .filter(([_, r]) => r.status === 'completed')
    .map(([num, _]) => num);
  
  return {
    isRunning: state.isSearchRunning,
    preloadedCount: completedNumbers.length,
    preloadedNumbers: completedNumbers
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// 🎯 Step 59: Evidence-Gated Casting - 실제 발언 검증 시스템
// ═══════════════════════════════════════════════════════════════════════════

/**
 * 🎯 Step 59 Fix: Extract core keywords from user question
 * 
 * Removes question suffixes, particles, and keeps only nouns/concepts
 * Uses token-based approach for reliable Hangul handling
 * 
 * Test cases (verified):
 * - "BTS의 2026년 전망" → "BTS 전망"
 * - "민희진 대표" → "민희진"
 * - "아미는 어떻게 생각해?" → "아미"
 * - "트럼프는 BTS에 대해 뭐라고 했어?" → "트럼프 BTS"
 */
function extractCoreKeywords(question: string): string {
  let cleaned = question;
  
  // Step 1: Remove question suffixes (질문어미)
  const questionPatterns = [
    /어떻게\s*생각해\??$/,
    /어떻게\s*봐\??$/,
    /뭐라고\s*했어\??$/,
    /뭐라고\s*말했어\??$/,
    /뭐라\s*발언했나\??$/,
    /뭐라고\s*발언\??$/,
    /한\s*적\s*있어\??$/,
    /어때\??$/, /뭐야\??$/, /있어\??$/, /할까\??$/,
    /인가\??$/, /일까\??$/, /했나\??$/, /했어\??$/, /했니\??$/,
  ];
  for (const pattern of questionPatterns) {
    cleaned = cleaned.replace(pattern, '');
  }
  
  // Step 2: Remove connective phrases
  cleaned = cleaned.replace(/에\s*대해서?/g, ' ');
  cleaned = cleaned.replace(/에\s*대한/g, ' ');
  cleaned = cleaned.replace(/에\s*관해서?/g, ' ');
  cleaned = cleaned.replace(/에\s*관한/g, ' ');
  
  // Step 3: Remove punctuation
  cleaned = cleaned.replace(/[?!.。？！,，:：]/g, ' ');
  
  // Step 4: Split into tokens and filter
  const tokens = cleaned.split(/\s+/).filter(t => t.length > 0);
  
  // Tokens to remove (particles, years, titles)
  const removePatterns = [
    /^(19|20)\d{2}년?$/,           // Years: 2026년, 2026
    /^(의|에|년|월|일|대표|님|씨)$/, // Single particles and titles
    /^(은|는|이|가|을|를)$/,         // Subject/object particles
  ];
  
  // Suffix particles to strip from token ends
  const suffixToStrip = ['은', '는', '이', '가', '을', '를', '의'];
  
  const cleanedTokens = tokens
    .filter(token => {
      // Remove tokens that match removal patterns
      return !removePatterns.some(p => p.test(token));
    })
    .map(token => {
      // Strip trailing particles from each token
      let t = token;
      for (const suffix of suffixToStrip) {
        if (t.endsWith(suffix) && t.length > suffix.length) {
          t = t.slice(0, -suffix.length);
        }
      }
      return t;
    })
    .filter(t => t.length >= 2); // Keep tokens with 2+ chars
  
  const result = cleanedTokens.join(' ');
  
  // Fallback if result is too short
  if (result.length < 2) {
    // Extract noun-like chunks from original
    const nounChunks = question
      .replace(/[?!.。？！,，]/g, '')
      .split(/(은|는|이|가|을|를|에게|한테|에서|으로|로|의)/)
      .filter(chunk => chunk.length >= 2)
      .filter(chunk => !['은', '는', '이', '가', '을', '를', '에게', '한테', '에서', '으로', '로', '의'].includes(chunk))
      .map(s => s.trim())
      .filter(s => s.length >= 2);
    
    if (nounChunks.length > 0) {
      const fallbackResult = nounChunks.join(' ');
      console.log(`[🎯 Step 59] Keyword extraction: "${question}" → "${fallbackResult}" (fallback)`);
      return fallbackResult;
    }
    
    // Last resort
    const lastResort = question.replace(/[?!.。？！]/g, '').trim();
    console.log(`[🎯 Step 59] Keyword extraction: "${question}" → "${lastResort}" (last resort)`);
    return lastResort;
  }
  
  console.log(`[🎯 Step 59] Keyword extraction: "${question}" → "${result}"`);
  return result;
}

export interface CharacterEvidence {
  characterName: string;
  topic: string;
  hasVerifiedStatement: boolean;
  evidenceSnippets: Array<{
    quote: string;
    source: string;
    url: string;
  }>;
  searchQueries: string[];
  searchTimeMs: number;
}

/**
 * 🎯 Step 59: Fetch verified statements by a specific character on a topic
 * 
 * This function searches for ACTUAL QUOTES/STATEMENTS from the character
 * to prevent hallucination of fabricated quotes.
 * 
 * @param characterName - The person/character to verify (e.g., "트럼프", "일론 머스크")
 * @param topic - The topic to verify statements about (e.g., "BTS 전망")
 * @param poolId - Optional: Check existing Knowledge Pool first
 * @returns Evidence object with verified statements or empty if none found
 */
export async function fetchCharacterStatementEvidence(
  characterName: string,
  topic: string,
  poolId?: string
): Promise<CharacterEvidence> {
  const startTime = Date.now();
  console.log(`[🎯 Step 59] Fetching evidence for "${characterName}" on "${topic}"`);
  
  // Clean up character name and topic
  const cleanName = characterName.replace(/[님씨대표]$/g, '').trim();
  
  // 🎯 Step 65: 집단 엔티티 감지 (팬덤, 대중, 네티즌 등)
  // 정규식 + 키워드 기반 하이브리드 감지
  const collectiveExactPatterns = [
    /^(아미|army)s?$/i,           // BTS 팬덤
    /^(블링크|blink)s?$/i,        // BLACKPINK 팬덤
    /^(엑소엘|exo-?l)s?$/i,       // EXO 팬덤
    /^(캐럿|carat)s?$/i,          // SEVENTEEN 팬덤
    /^(원스|once)s?$/i,           // TWICE 팬덤
    /^(네티즌|netizen)s?들?$/i,   // 네티즌, 네티즌들
    /^대중$/,                      // 대중
    /^여론$/,                      // 여론
    /^누리꾼(들)?$/,               // 누리꾼
  ];
  
  // 키워드 기반 감지 - 부분 매칭
  const collectiveKeywords = [
    '팬덤',      // XX 팬덤, 국내 팬덤
    '팬들',      // XX 팬들, 한국 팬들
    '팬 들',     // 팬 들 (띄어쓰기)
    '시청자',    // 시청자, 시청자들
    '구독자',    // 구독자, 구독자들
    '대중',      // 대중, 일반 대중
    '커뮤니티',  // XX커뮤니티
    '갤러리',    // XX갤러리
    '팬층',      // 팬층
    '독자',      // 독자, 독자들
    '유저',      // 유저, 유저들
    '이용자',    // 이용자, 이용자들
    '청중',      // 청중
    '관객',      // 관객, 관객들
  ];
  
  const cleanNameLower = cleanName.toLowerCase();
  const isCollectiveByPattern = collectiveExactPatterns.some(p => p.test(cleanName));
  const isCollectiveByKeyword = collectiveKeywords.some(kw => cleanNameLower.includes(kw));
  const isCollectiveEntity = isCollectiveByPattern || isCollectiveByKeyword;
  
  console.log(`[🎯 Step 65] Entity type: ${isCollectiveEntity ? '집단(Collective)' : '개인(Individual)'} - "${cleanName}" (pattern: ${isCollectiveByPattern}, keyword: ${isCollectiveByKeyword})`);
  
  // 🎯 Step 59 Fix: Extract core keywords from topic (not full question)
  const coreKeywords = extractCoreKeywords(topic);
  console.log(`[🎯 Step 59] Using core keywords for search: "${coreKeywords}"`);
  
  // 🎯 Step 65: 집단 vs 개인에 따라 다른 검색 쿼리 패턴 사용
  let searchQueries: string[];
  
  if (isCollectiveEntity) {
    // 집단 엔티티용 검색 패턴 - 반응, 의견, 분위기 등
    searchQueries = [
      `${cleanName} ${coreKeywords} 반응`,
      `${cleanName} ${coreKeywords} 의견`,
      `${cleanName} ${coreKeywords} 분위기`,
      `${cleanName} ${coreKeywords} 목소리`,
      `${cleanName} ${coreKeywords} 들끓`,  // 들끓다, 들끓고 등
      `${cleanName} ${coreKeywords} 환호`,
      `${cleanName} ${coreKeywords} 기대`,
    ];
    console.log(`[🎯 Step 65] Using COLLECTIVE search patterns for "${cleanName}"`);
  } else {
    // 개인용 검색 패턴 - 발언, 언급, 인터뷰 등
    searchQueries = [
      `"${cleanName}" ${coreKeywords} 발언`,
      `"${cleanName}" ${coreKeywords} 언급`,
      `${cleanName} ${coreKeywords} 말했다`,
      `${cleanName} ${coreKeywords} 인터뷰`,
      // Fallback: character-only query if core keywords are still too specific
      `"${cleanName}" 발언 인터뷰`
    ];
  }
  
  const evidenceSnippets: Array<{quote: string; source: string; url: string}> = [];
  
  // 🎯 Step 63: Extract topical keywords for alignment check
  // 주제 정렬 체크 - 증거가 실제 주제와 관련있는지 확인
  const topicKeywords = coreKeywords.toLowerCase().split(/\s+/).filter(k => k.length >= 2);
  console.log(`[🎯 Step 63] Topic keywords for alignment: [${topicKeywords.join(', ')}]`);
  
  // 🎯 Step 67: 동의어 확장 - 주요 용어의 다양한 표현 매핑
  const synonymMap: Record<string, string[]> = {
    'bts': ['bts', '방탄소년단', '방탄', 'bangtan', '비티에스'],
    '전망': ['전망', '미래', '앞으로', '향후', '예상', '예측', '내년', '2026', '2025'],
    '아미': ['아미', 'army', '팬', '팬덤'],
    '블링크': ['블링크', 'blink', '팬', '팬덤'],
    '컴백': ['컴백', '복귀', '활동재개', '컴', '돌아온'],
    '활동': ['활동', '투어', '공연', '콘서트', '앨범', '음반'],
  };
  
  // 토픽 키워드 확장 (동의어 추가)
  const expandedKeywords: string[] = [];
  for (const keyword of topicKeywords) {
    expandedKeywords.push(keyword);
    // 동의어가 있으면 추가
    if (synonymMap[keyword]) {
      expandedKeywords.push(...synonymMap[keyword]);
    }
  }
  const uniqueExpandedKeywords = [...new Set(expandedKeywords)];
  
  // Helper function to check topical alignment
  const hasTopicalAlignment = (content: string): boolean => {
    const lowerContent = content.toLowerCase();
    
    // 🎯 Step 67: 집단 엔티티의 경우 토픽 정렬 검사 완화
    // 팬덤 관련 콘텐츠는 해당 아티스트 관련 컨텐츠일 가능성 높음
    if (isCollectiveEntity) {
      // 집단 엔티티용 - 확장된 키워드 중 하나라도 매칭되면 OK
      const matchedKeywords = uniqueExpandedKeywords.filter(keyword => lowerContent.includes(keyword));
      const aligned = matchedKeywords.length > 0;
      if (!aligned && uniqueExpandedKeywords.length > 0) {
        console.log(`[🎯 Step 63] ❌ Collective topical check: none of [${uniqueExpandedKeywords.slice(0, 10).join(', ')}${uniqueExpandedKeywords.length > 10 ? '...' : ''}] found`);
      } else if (aligned) {
        console.log(`[🎯 Step 63] ✅ Collective match: [${matchedKeywords.join(', ')}]`);
      }
      return aligned;
    }
    
    // 개인 엔티티용 - 원래 키워드 중 하나 이상 매칭 필요
    const matchedKeywords = topicKeywords.filter(keyword => lowerContent.includes(keyword));
    const aligned = matchedKeywords.length > 0;
    if (!aligned && topicKeywords.length > 0) {
      console.log(`[🎯 Step 63] ❌ Topical misalignment: none of [${topicKeywords.join(', ')}] found in snippet`);
    }
    return aligned;
  };
  
  // 🎯 Step 68: 집단 엔티티 이름 동의어 매핑
  const collectiveNameSynonyms: Record<string, string[]> = {
    '아미': ['아미', 'army', '팬', '팬덤', '팬들', 'fan', 'fans', 'fandom'],
    '블링크': ['블링크', 'blink', '팬', '팬덤', '팬들', 'fan', 'fans', 'fandom'],
    '엑소엘': ['엑소엘', 'exo-l', 'exol', '팬', '팬덤', '팬들'],
    '캐럿': ['캐럿', 'carat', '팬', '팬덤', '팬들'],
    '원스': ['원스', 'once', '팬', '팬덤', '팬들'],
    '네티즌': ['네티즌', 'netizen', '누리꾼', '댓글', '반응'],
    '대중': ['대중', '여론', '국민', '시민'],
    '팬덤': ['팬덤', 'fandom', '팬', '팬들', '팬층'],
    '팬들': ['팬들', '팬', 'fans', '팬덤'],
  };
  
  // Helper to check if content matches collective entity name or its synonyms
  const hasNameMatch = (content: string, entityName: string): boolean => {
    const lowerContent = content.toLowerCase();
    const lowerName = entityName.toLowerCase();
    
    // 개인 엔티티 - 정확한 이름 매칭
    if (!isCollectiveEntity) {
      return lowerContent.includes(lowerName);
    }
    
    // 🎯 Step 68: 집단 엔티티 - 동의어 확장 매칭
    // 먼저 정확한 이름 체크
    if (lowerContent.includes(lowerName)) {
      return true;
    }
    
    // 동의어 매핑에서 찾기
    const synonyms = collectiveNameSynonyms[lowerName];
    if (synonyms) {
      const matched = synonyms.some(syn => lowerContent.includes(syn.toLowerCase()));
      if (matched) {
        console.log(`[🎯 Step 68] ✅ Collective name matched via synonym for "${entityName}"`);
      }
      return matched;
    }
    
    // 일반 집단 키워드로 폴백 (팬덤, 팬들 등이 포함된 경우)
    const genericCollectiveKeywords = ['팬', 'fan', '팬덤', 'fandom', '반응', '의견'];
    return genericCollectiveKeywords.some(kw => lowerContent.includes(kw));
  };
  
  // 🎯 Step 65: 집단 vs 개인에 따라 다른 인용 지표 사용
  const getQuoteIndicators = (content: string): boolean => {
    if (isCollectiveEntity) {
      // 집단용 인용 지표 - 반응, 의견, 분위기 등
      return content.includes('반응') || 
             content.includes('의견') || 
             content.includes('목소리') ||
             content.includes('분위기') ||
             content.includes('들끓') ||
             content.includes('환호') ||
             content.includes('기대') ||
             content.includes('열광') ||
             content.includes('흥분') ||
             content.includes('실망') ||
             content.includes('분노') ||
             content.includes('응원') ||
             content.includes('축하') ||
             content.includes('댓글') ||
             content.includes('트윗') ||
             content.includes('포스트');
    } else {
      // 개인용 인용 지표 - 발언, 언급, 인터뷰 등
      return content.includes('말했') || 
             content.includes('밝혔') || 
             content.includes('언급') ||
             content.includes('발언') ||
             content.includes('said') ||
             content.includes('stated') ||
             content.includes('"');
    }
  };
  
  // 1️⃣ First, check existing Knowledge Pool if available
  if (poolId) {
    const pool = activePools.get(poolId);
    if (pool) {
      const poolMatches = pool.chunks.filter(chunk => {
        const content = `${chunk.title} ${chunk.snippet}`.toLowerCase();
        // 🎯 Step 68: Use synonym-aware name matching for collective entities
        const nameMatch = hasNameMatch(content, cleanName);
        // 🎯 Step 65: Use entity-specific quote indicators
        const hasQuoteIndicator = getQuoteIndicators(content);
        // 🎯 Step 63: Add topical alignment check
        const topicAligned = hasTopicalAlignment(content);
        return nameMatch && hasQuoteIndicator && topicAligned;
      });
      
      if (poolMatches.length > 0) {
        console.log(`[🎯 Step 59] Found ${poolMatches.length} potential evidence from Knowledge Pool`);
        poolMatches.forEach(match => {
          evidenceSnippets.push({
            quote: match.snippet || '',
            source: match.title || '',
            url: match.url || ''
          });
        });
      }
    }
  }
  
  // 2️⃣ If not enough evidence from pool, search Google
  if (evidenceSnippets.length < 2) {
    console.log(`[🎯 Step 59] Pool evidence insufficient (${evidenceSnippets.length}), searching Google...`);
    
    try {
      // Search with the first 2 queries (most specific)
      // 🎯 Step 59: skipTemporalFilter=true to allow undated sources for evidence verification
      const searchPromises = searchQueries.slice(0, 2).map(query =>
        executeGoogleSearch(query, 5, true, false, true)
          .catch(err => {
            console.error(`[🎯 Step 59] Search failed for "${query}":`, err);
            return [];
          })
      );
      
      const results = await Promise.all(searchPromises);
      
      for (const chunks of results) {
        for (const chunk of chunks) {
          const content = `${chunk.title} ${chunk.snippet}`.toLowerCase();
          // 🎯 Step 68: Use synonym-aware name matching for collective entities
          const nameMatch = hasNameMatch(content, cleanName);
          // 🎯 Step 65: Use entity-specific quote indicators for Google results
          const hasQuoteIndicator = getQuoteIndicators(content);
          // 🎯 Step 63: Add topical alignment check for Google search results too
          const topicAligned = hasTopicalAlignment(content);
          
          // 🎯 Step 68 Debug: Log each condition for collective entities
          if (isCollectiveEntity) {
            console.log(`[🎯 Step 68 Debug] nameMatch=${nameMatch}, quoteIndicator=${hasQuoteIndicator}, topicAligned=${topicAligned} | snippet: "${content.substring(0, 80)}..."`);
          }
          
          if (nameMatch && hasQuoteIndicator && topicAligned) {
            evidenceSnippets.push({
              quote: chunk.snippet || '',
              source: chunk.title || '',
              url: chunk.url || ''
            });
          }
        }
      }
    } catch (error) {
      console.error(`[🎯 Step 59] Google search error:`, error);
    }
  }
  
  // Deduplicate evidence
  const seenUrls = new Set<string>();
  const uniqueEvidence = evidenceSnippets.filter(e => {
    if (seenUrls.has(e.url)) return false;
    seenUrls.add(e.url);
    return true;
  });
  
  const searchTimeMs = Date.now() - startTime;
  const hasVerifiedStatement = uniqueEvidence.length > 0;
  
  console.log(`[🎯 Step 59] Evidence result for "${cleanName}": ${hasVerifiedStatement ? `✅ ${uniqueEvidence.length} verified` : '❌ NONE FOUND'} (${searchTimeMs}ms)`);
  
  return {
    characterName: cleanName,
    topic: coreKeywords,
    hasVerifiedStatement,
    evidenceSnippets: uniqueEvidence,
    searchQueries,
    searchTimeMs
  };
}

/**
 * 🎯 Step 59: Batch verify multiple characters at once
 * For efficiency when checking multiple debate participants
 */
export async function batchVerifyCharacterEvidence(
  characters: string[],
  topic: string,
  poolId?: string
): Promise<Map<string, CharacterEvidence>> {
  console.log(`[🎯 Step 59] Batch verifying ${characters.length} characters for topic: "${topic}"`);
  
  const evidenceMap = new Map<string, CharacterEvidence>();
  
  // Run verifications in parallel (max 3 at a time to avoid rate limits)
  const batchSize = 3;
  for (let i = 0; i < characters.length; i += batchSize) {
    const batch = characters.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map(char => fetchCharacterStatementEvidence(char, topic, poolId))
    );
    
    results.forEach(result => {
      evidenceMap.set(result.characterName, result);
    });
  }
  
  // Log summary
  const verified = Array.from(evidenceMap.values()).filter(e => e.hasVerifiedStatement);
  console.log(`[🎯 Step 59] Batch result: ${verified.length}/${characters.length} characters have verified statements`);
  
  return evidenceMap;
}
