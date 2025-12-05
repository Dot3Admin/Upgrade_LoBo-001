/**
 * 🧠 Knowledge Pool System v1.0
 * 
 * Hybrid Knowledge Strategy for VERDICT debates:
 * - Phase A: Pre-Chat Batch Search (6-8 parallel queries)
 * - Phase B: Cyclic Deep-Dive (Every 4 turns)
 */

import { executeGoogleSearch } from './searchClient';
import type { SearchChunk } from './snippetFilter';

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

const activePools = new Map<string, KnowledgePool>();

/**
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
 * Phase A: Pre-Chat Batch Search
 * Execute 6-8 parallel searches before conversation starts
 */
export async function initializeKnowledgePool(
  topic: string,
  onProgress?: (message: string) => void
): Promise<BatchSearchResult> {
  const startTime = Date.now();
  const poolId = `pool_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  console.log(`[🧠 Knowledge Pool] 초기화 시작: "${topic}"`);
  onProgress?.('주제를 분석하고 있습니다...');
  
  const queries = generateBatchQueries(topic);
  console.log(`[🧠 Knowledge Pool] 생성된 쿼리: H=${queries.horizontal.length}, V=${queries.vertical.length}`);
  
  const allChunks: KnowledgeChunk[] = [];
  
  const progressMessages = [
    '다양한 관점을 수집하고 있습니다...',
    '관련 통계와 데이터를 확인 중입니다...',
    '전문가 의견을 검토하고 있습니다...',
    '법적/제도적 배경을 조사 중입니다...'
  ];
  
  const horizontalPromises = queries.horizontal.map((query, idx) => 
    executeGoogleSearch(query, 10, true, false)
      .then(chunks => {
        onProgress?.(progressMessages[idx] || '정보를 수집 중입니다...');
        return chunks.map(c => ({
          ...c,
          queryType: 'horizontal' as const,
          queryContext: query,
          addedAt: new Date()
        }));
      })
      .catch(err => {
        console.error(`[🧠 Knowledge Pool] Horizontal 검색 실패: ${query}`, err);
        return [];
      })
  );
  
  const verticalPromises = queries.vertical.map((query, idx) =>
    executeGoogleSearch(query, 10, true, false)
      .then(chunks => {
        onProgress?.(progressMessages[idx] || '심층 데이터를 확인 중입니다...');
        return chunks.map(c => ({
          ...c,
          queryType: 'vertical' as const,
          queryContext: query,
          addedAt: new Date()
        }));
      })
      .catch(err => {
        console.error(`[🧠 Knowledge Pool] Vertical 검색 실패: ${query}`, err);
        return [];
      })
  );
  
  const allPromises = [...horizontalPromises, ...verticalPromises];
  
  const timeoutPromise = new Promise<KnowledgeChunk[][]>((_, reject) => 
    setTimeout(() => reject(new Error('Batch search timeout')), 15000)
  );
  
  try {
    const results = await Promise.race([
      Promise.all(allPromises),
      timeoutPromise
    ]);
    
    for (const chunks of results) {
      allChunks.push(...chunks);
    }
  } catch (error) {
    console.error('[🧠 Knowledge Pool] Batch 검색 타임아웃 또는 오류:', error);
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
    searchCount: 0
  };
  
  activePools.set(poolId, pool);
  
  const searchTimeMs = Date.now() - startTime;
  const horizontalCount = uniqueChunks.filter(c => c.queryType === 'horizontal').length;
  const verticalCount = uniqueChunks.filter(c => c.queryType === 'vertical').length;
  
  console.log(`[🧠 Knowledge Pool] 초기화 완료: ${uniqueChunks.length}개 청크 (H=${horizontalCount}, V=${verticalCount}) in ${searchTimeMs}ms`);
  onProgress?.(`${uniqueChunks.length}개의 관련 정보를 수집했습니다.`);
  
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
 * Phase B: Cyclic Deep-Dive (Every 4 turns)
 * Performs deep search to add new knowledge chunks
 * NOTE: Does NOT modify turnCount - caller should use incrementTurnCount separately
 * 
 * 🔄 Static Search Fix: 쿼리를 현재 사용자 질문에 맞게 동적으로 생성
 */
export async function checkAndPerformDeepSearch(
  poolId: string,
  agentName: string,
  currentContext: string
): Promise<{ shouldSearch: boolean; newChunks: KnowledgeChunk[] }> {
  const pool = activePools.get(poolId);
  if (!pool) return { shouldSearch: false, newChunks: [] };
  
  // NOTE: turnCount is managed by incrementTurnCount() called from routes.ts
  // This function just performs the deep search
  
  console.log(`[🧠 Knowledge Pool] Deep Search Mode 실행 (Pool turnCount: ${pool.turnCount})`);
  
  // 🔄 Static Search Fix: 현재 질문에서 키워드 추출하여 동적 쿼리 생성
  // 초기 주제(pool.topic)와 현재 질문(currentContext)을 결합
  const extractKeywords = (text: string): string[] => {
    // 2글자 이상 단어 추출 (한글, 영어 모두)
    const words = text.match(/[가-힣a-zA-Z]{2,}/g) || [];
    // 불용어 제거
    const stopwords = ['으로', '에서', '입니다', '합니다', '있습니다', '하는', '하고', '되는', '것이', '이런', '저런', '어떤', 'the', 'is', 'are', 'what', 'how'];
    return words.filter(w => !stopwords.includes(w.toLowerCase())).slice(0, 5);
  };
  
  const currentKeywords = extractKeywords(currentContext);
  const topicKeywords = extractKeywords(pool.topic);
  
  // 키워드 결합 (현재 질문 우선, 초기 주제 보조)
  const combinedKeywords = [...new Set([...currentKeywords.slice(0, 3), ...topicKeywords.slice(0, 2)])];
  
  // 🔄 Fallback v2: 키워드가 비어있으면 원본 텍스트 사용 (공백/이모지만 있는 경우도 처리)
  let deepQuery: string;
  
  // 유효한 텍스트인지 확인 (공백, 이모지만 있는 경우 무효)
  const hasValidContent = (text: string): boolean => {
    if (!text) return false;
    // 한글, 영어, 숫자가 최소 2글자 이상 있어야 유효
    const validChars = text.match(/[가-힣a-zA-Z0-9]{2,}/g);
    return validChars !== null && validChars.length > 0;
  };
  
  if (combinedKeywords.length === 0) {
    // 키워드 추출 실패 시 원본 텍스트 사용
    const fallbackText = hasValidContent(currentContext) 
      ? currentContext.slice(0, 50).trim()
      : hasValidContent(pool.topic)
        ? pool.topic.slice(0, 50).trim()
        : null;
    
    if (!fallbackText) {
      // 원본 텍스트도 유효하지 않으면 검색 건너뛰기
      console.log(`[🧠 Knowledge Pool] ⚠️ No valid query content - skipping Deep Search`);
      return { shouldSearch: false, newChunks: [] };
    }
    
    deepQuery = `${fallbackText} 최신 심층 분석 통계 2025`;
    console.log(`[🧠 Knowledge Pool] ⚠️ Keyword extraction failed - using fallback: "${deepQuery}"`);
  } else {
    deepQuery = `${combinedKeywords.join(' ')} 최신 심층 분석 통계 2025`;
    console.log(`[🧠 Knowledge Pool] Dynamic Deep Query: "${deepQuery}" (from current: "${currentContext.slice(0, 50)}...")`);
  }
  
  try {
    const rawChunks = await executeGoogleSearch(deepQuery, 8, true, false);
    const newChunks: KnowledgeChunk[] = rawChunks.map(c => ({
      ...c,
      queryType: 'vertical',
      queryContext: `Deep Search (turnCount: ${pool.turnCount})`,
      addedAt: new Date()
    }));
    
    const existingUrls = new Set(pool.chunks.map(c => c.url));
    const uniqueNewChunks = newChunks.filter(c => !existingUrls.has(c.url));
    
    pool.chunks.push(...uniqueNewChunks);
    pool.lastUpdatedAt = new Date();
    
    console.log(`[🧠 Knowledge Pool] Deep Search 완료: ${uniqueNewChunks.length}개 새 청크 추가 (전체: ${pool.chunks.length})`);
    
    return { shouldSearch: true, newChunks: uniqueNewChunks };
  } catch (error) {
    console.error('[🧠 Knowledge Pool] Deep Search 실패:', error);
    return { shouldSearch: true, newChunks: [] };
  }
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
 */
export function getKnowledgePool(poolId: string): KnowledgePool | undefined {
  return activePools.get(poolId);
}

/**
 * Delete pool when conversation ends
 */
export function deleteKnowledgePool(poolId: string): boolean {
  return activePools.delete(poolId);
}

/**
 * Get all chunks as SearchChunk format (for compatibility)
 */
export function getPoolAsSearchChunks(poolId: string): SearchChunk[] {
  const pool = activePools.get(poolId);
  if (!pool) return [];
  
  return pool.chunks.map(({ queryType, queryContext, addedAt, relevanceScore, ...searchChunk }) => searchChunk);
}
