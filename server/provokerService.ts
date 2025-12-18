/**
 * Shadow Provoker v2 - Provoker Service
 * 뉴스 카드와 분리된 "커뮤니티 썰" 생성 파이프라인
 */

import { db } from './db';
import { provokerItems, type InsertProvokerItem, type ProvokerItem } from '@shared/schema';
import { eq, lt, gt, and, desc, sql } from 'drizzle-orm';
import { 
  generateFingerprint, 
  isTooSimilar, 
  isDuplicateFingerprint,
  combinedSimilarity,
  type NewsCard 
} from './utils/textAnalysis';
import { GoogleGenerativeAI } from '@google/generative-ai';

// ============================================
// 상수 및 설정
// ============================================

const TTL_HOURS = 72; // 72시간 후 만료

/**
 * URL 유효성 검사 헬퍼
 * @returns true if valid URL with http/https scheme
 */
export function isValidUrl(urlString: string | undefined | null): boolean {
  if (!urlString || typeof urlString !== 'string' || urlString.trim().length === 0) {
    return false;
  }
  try {
    const url = new URL(urlString.trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}
const BATCH_SIZE = 10; // 한 번에 생성할 provoker 수
const FRESH_HOURS = 24; // "신선한" 기준 (최근 24시간)

// 카테고리별 소스 키워드
const CATEGORY_KEYWORDS: Record<string, string[]> = {
  'MONEY': ['주식', 'stock', 'crypto', '코인', '투자', '부동산', '경제', 'inflation', '금리'],
  'TECH': ['AI', '인공지능', 'ChatGPT', 'tech', 'startup', '스타트업', 'Apple', 'Google', 'Microsoft'],
  'KPOP': ['BTS', 'BLACKPINK', '아이돌', 'kpop', '연예인', '열애', '결혼'],
  'POPCORN': ['영화', 'movie', 'Netflix', '드라마', 'drama', 'celebrity', '스캔들'],
  'ARENA': ['정치', 'politics', '대통령', '선거', '국회', '외교', 'congress']
};

// ============================================
// Gemini 기반 Narrative 생성
// ============================================

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

/**
 * Narrative Provoker 생성 프롬프트
 */
function buildProvokerPrompt(topic: string, category: string, lang: string): string {
  const today = new Date();
  const dateStr = today.toISOString().split('T')[0]; // YYYY-MM-DD
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  
  const langInstructions = lang === 'ko' 
    ? `
- 반드시 한국어로 작성
- 반말 사용 (친구끼리 수다 톤)
- "~카더라", "~썰" 같은 표현 사용 권장
- 이모지 1개 포함
`
    : `
- Write in English
- Use casual/informal tone
- Include 1 emoji
`;

  return `
You are a "Community Lurker" persona. Your job is to generate ONE provocative question based on trending community discussions.

**CRITICAL: TODAY'S DATE IS ${dateStr} (${year}년 ${month}월)**
- You MUST generate questions about CURRENT events happening NOW in ${year}
- DO NOT reference past events that already concluded (old news, completed events)
- Focus on what's trending THIS WEEK, not months or years ago

Topic/Trend: "${topic}"
Category: ${category}

FORMAT (STRICT):
- 2-3 sentences (50-120 characters total)
- Structure: [Rumor Context] + [Anxiety/Reaction] + [Question?]
- MUST end with "?"
${langInstructions}

FRESHNESS RULES (MANDATORY - HIGHEST PRIORITY):
1. Questions MUST be about events happening in ${year}년 ${month}월 or very recently
2. DO NOT ask about completed events (e.g., BTS military service is DONE as of 2025)
3. Focus on UPCOMING or ONGOING situations, not past ones
4. If the topic feels outdated, INVENT a fresh angle about current developments

SAFETY RULES (MANDATORY):
1. NO personal identity speculation ("who is X", "it's probably Y")
2. NO crime assertions ("criminal", "guilty", "fraud confirmed")
3. NO fabricated specific dates/numbers ("yesterday at 2am", "lost $500M")
4. Questions ONLY - no declarative statements as fact

GOOD EXAMPLES for ${year}:
- "테슬라 로보택시 정말 ${year}년에 출시된다던데, 진짜야? 🚗"
- "OpenAI GPT-5 출시 루머 있던데, 이번엔 진짜일까? 🤔"
- "애플 폴더블 아이폰 ${year}년 발표설 믿어도 되는 거야? 📱"

BAD EXAMPLES (OUTDATED - DO NOT USE):
- "BTS 군대 간다는데..." (이미 2024년에 전역 완료)
- "ChatGPT 처음 나왔을 때..." (2022년 이야기)
- "코로나 봉쇄 풀리면..." (이미 끝난 이슈)

OUTPUT: Return ONLY the provocative question text about CURRENT ${year} events, nothing else.
`;
}

/**
 * Gemini를 사용해 Provoker 생성
 */
async function generateProvokerWithGemini(
  topic: string, 
  category: string, 
  lang: string = 'ko'
): Promise<string | null> {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
    
    const prompt = buildProvokerPrompt(topic, category, lang);
    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text().trim();
    
    // 안전 검증: 질문형인지 확인
    if (!text.endsWith('?')) {
      console.log('[PROVOKER] Generated text does not end with ?, discarding');
      return null;
    }
    
    // 길이 검증 (50-220자)
    if (text.length < 30 || text.length > 220) {
      console.log(`[PROVOKER] Text length ${text.length} out of range, discarding`);
      return null;
    }
    
    return text;
  } catch (error) {
    console.error('[PROVOKER] Gemini generation error:', error);
    return null;
  }
}

// ============================================
// Provoker CRUD Operations
// ============================================

/**
 * 새 Provoker 생성 및 저장
 * 
 * [VALIDATION] source_ref가 없으면 DB 저장 거부 (근거 없는 데이터 차단)
 */
export async function createProvoker(params: {
  text: string;
  category: string;
  lang?: string;
  region?: string;
  sourceKind?: string;
  sourceRef?: string;
  riskLevel?: string;
}): Promise<ProvokerItem | null> {
  try {
    // [HARD VALIDATION] source_ref 없으면 저장 거부
    if (!params.sourceRef || params.sourceRef.trim().length === 0) {
      console.warn('[PROVOKER] Skipped item due to missing source_ref', { 
        text: params.text?.substring(0, 50), 
        sourceKind: params.sourceKind 
      });
      return null;
    }
    
    const fingerprint = generateFingerprint(params.text);
    
    // 중복 fingerprint 체크
    const existing = await db.select({ fingerprint: provokerItems.fingerprint })
      .from(provokerItems)
      .where(eq(provokerItems.fingerprint, fingerprint))
      .limit(1);
    
    if (existing.length > 0) {
      console.log('[PROVOKER] Duplicate fingerprint detected, skipping');
      return null;
    }
    
    const now = new Date();
    const expiresAt = new Date(now.getTime() + TTL_HOURS * 60 * 60 * 1000);
    
    const insertData: InsertProvokerItem = {
      text: params.text,
      category: params.category,
      lang: params.lang || 'ko',
      region: params.region || 'KR',
      sourceKind: params.sourceKind || 'unknown',
      sourceRef: params.sourceRef, // 이미 검증됨 (NOT NULL)
      riskLevel: params.riskLevel || 'low',
      fingerprint,
      expiresAt,
    };
    
    const [result] = await db.insert(provokerItems).values(insertData).returning();
    console.log(`[PROVOKER] Created: ${result.id} - ${result.text.substring(0, 50)}...`);
    
    return result;
  } catch (error) {
    console.error('[PROVOKER] Create error:', error);
    return null;
  }
}

/**
 * Freshness Bias 적용된 Provoker 조회
 * 1. 최근 24시간 우선 (Fresh Pool)
 * 2. 부족하면 24~72시간에서 보충 (Archive Pool)
 * 3. fingerprint 기반 중복 제거 후 서버에서 shuffle
 */
export async function getProvokerItems(params: {
  lang?: string;
  region?: string;
  category?: string;
  limit?: number;
}): Promise<ProvokerItem[]> {
  const { lang = 'ko', region = 'KR', category, limit = 30 } = params;
  const now = new Date();
  const freshCutoff = new Date(now.getTime() - FRESH_HOURS * 60 * 60 * 1000);
  
  try {
    // 1단계: 최근 24시간 (신선한 것) - 2배수 가져와서 중복 제거 여유 확보
    const freshConditions = [
      eq(provokerItems.lang, lang),
      eq(provokerItems.region, region),
      gt(provokerItems.createdAt, freshCutoff),
      gt(provokerItems.expiresAt, now)
    ];
    if (category) {
      freshConditions.push(eq(provokerItems.category, category));
    }
    
    const freshItems = await db.select()
      .from(provokerItems)
      .where(and(...freshConditions))
      .orderBy(desc(provokerItems.createdAt))
      .limit(limit * 2);
    
    // fingerprint 기반 중복 제거
    const seenFingerprints = new Set<string>();
    const dedupedFresh: ProvokerItem[] = [];
    
    for (const item of freshItems) {
      if (!seenFingerprints.has(item.fingerprint)) {
        seenFingerprints.add(item.fingerprint);
        dedupedFresh.push(item);
      }
    }
    
    // 신선한 것만으로 충분하면 shuffle 후 반환
    if (dedupedFresh.length >= limit) {
      return shuffleArray(dedupedFresh).slice(0, limit);
    }
    
    // 2단계: 24~72시간 구간에서 보충
    const remaining = limit - dedupedFresh.length;
    
    const archiveConditions = [
      eq(provokerItems.lang, lang),
      eq(provokerItems.region, region),
      lt(provokerItems.createdAt, freshCutoff),
      gt(provokerItems.expiresAt, now)
    ];
    if (category) {
      archiveConditions.push(eq(provokerItems.category, category));
    }
    
    const archiveItems = await db.select()
      .from(provokerItems)
      .where(and(...archiveConditions))
      .orderBy(desc(provokerItems.createdAt))
      .limit(remaining * 2);
    
    // archive에서도 fingerprint 기반 중복 제거 (fresh와도 비교)
    const dedupedArchive: ProvokerItem[] = [];
    for (const item of archiveItems) {
      if (!seenFingerprints.has(item.fingerprint)) {
        seenFingerprints.add(item.fingerprint);
        dedupedArchive.push(item);
        if (dedupedArchive.length >= remaining) break;
      }
    }
    
    // 합치고 shuffle (fresh 우선 비율 유지: 70% fresh, 30% archive)
    const freshRatio = 0.7;
    const freshCount = Math.min(Math.ceil(limit * freshRatio), dedupedFresh.length);
    const archiveCount = Math.min(limit - freshCount, dedupedArchive.length);
    
    const combined = [
      ...shuffleArray(dedupedFresh).slice(0, freshCount),
      ...shuffleArray(dedupedArchive).slice(0, archiveCount)
    ];
    
    return shuffleArray(combined);
  } catch (error) {
    console.error('[PROVOKER] Get items error:', error);
    return [];
  }
}

/**
 * 만료된 Provoker 정리 (Cleanup Job)
 */
export async function cleanupExpiredProvokers(): Promise<number> {
  try {
    const now = new Date();
    const result = await db.delete(provokerItems)
      .where(lt(provokerItems.expiresAt, now))
      .returning({ id: provokerItems.id });
    
    const count = result.length;
    if (count > 0) {
      console.log(`[PROVOKER] Cleanup: Deleted ${count} expired items`);
    }
    return count;
  } catch (error) {
    console.error('[PROVOKER] Cleanup error:', error);
    return 0;
  }
}

// ============================================
// 배치 생성 파이프라인
// ============================================

/**
 * Risk Level 감지 (간단한 키워드 기반)
 */
function detectRiskLevel(text: string): 'low' | 'medium' {
  const mediumRiskKeywords = [
    '폭망', '헬게이트', '뱅크런', '파산', '범죄', '사기', '폭락', '대참사',
    'crash', 'bankrupt', 'fraud', 'scam', 'collapse', 'disaster'
  ];
  
  const lowerText = text.toLowerCase();
  for (const keyword of mediumRiskKeywords) {
    if (lowerText.includes(keyword)) {
      return 'medium';
    }
  }
  return 'low';
}

/**
 * 기존 DB provoker들과 유사도 체크
 */
async function isDuplicateInDB(text: string, fingerprint: string, lang: string): Promise<boolean> {
  const now = new Date();
  
  // 1. fingerprint 정확 일치 체크
  const exactMatch = await db.select({ id: provokerItems.id })
    .from(provokerItems)
    .where(eq(provokerItems.fingerprint, fingerprint))
    .limit(1);
  
  if (exactMatch.length > 0) {
    console.log('[PROVOKER] Exact fingerprint match found');
    return true;
  }
  
  // 2. 유사도 체크 (최근 100개와 비교)
  const recentItems = await db.select({ text: provokerItems.text })
    .from(provokerItems)
    .where(gt(provokerItems.expiresAt, now))
    .orderBy(desc(provokerItems.createdAt))
    .limit(100);
  
  for (const item of recentItems) {
    const similarity = combinedSimilarity(text, item.text, lang);
    if (similarity > 0.35) {
      console.log(`[PROVOKER] Too similar to existing: ${similarity.toFixed(3)}`);
      return true;
    }
  }
  
  return false;
}

/**
 * 뉴스 기사 입력 인터페이스 (URL 기반 생성용)
 */
export interface NewsSource {
  url: string;       // 원문 링크 (source_ref로 저장됨)
  title: string;     // RSS 원본 제목
  pubDate?: string;  // 발행일
}

/**
 * Grounded Provoker 생성 프롬프트 (뉴스 기사 기반)
 */
function buildGroundedProvokerPrompt(news: NewsSource, category: string, lang: string): string {
  const today = new Date();
  const dateStr = today.toISOString().split('T')[0];
  const year = today.getFullYear();
  
  const langInstructions = lang === 'ko' 
    ? `
- 반드시 한국어로 작성
- 반말 사용 (친구끼리 수다 톤)
- "~카더라", "~썰" 같은 표현 사용 권장
- 이모지 1개 포함
`
    : `
- Write in English
- Use casual/informal tone
- Include 1 emoji
`;

  return `
You are a "Community Lurker" persona. Generate ONE provocative question GROUNDED in the following news article.

**GROUNDING SOURCE (MUST USE):**
- Title: "${news.title}"
- Published: ${news.pubDate || 'Recent'}
- URL: ${news.url}

**TODAY: ${dateStr} (${year})**

**FORMAT (STRICT):**
- 2-3 sentences (50-120 characters)
- Structure: [Rumor Context from Article] + [Anxiety/Reaction] + [Question?]
- MUST end with "?"
- Category: ${category}
${langInstructions}

**GROUNDING RULES (MANDATORY):**
1. Question MUST be directly related to the news article above
2. Extract key facts/claims from the title and turn them into provocative questions
3. DO NOT invent facts not implied by the article
4. Add community speculation angle ("카더라", "rumor has it")

**SAFETY RULES:**
1. NO personal identity speculation
2. NO crime assertions
3. Questions ONLY - no declarative statements as fact

OUTPUT: Return ONLY the provocative question text, nothing else.
`;
}

/**
 * Grounded Provoker 생성 (뉴스 기사 기반)
 */
async function generateGroundedProvoker(
  news: NewsSource, 
  category: string, 
  lang: string = 'ko'
): Promise<string | null> {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
    
    const prompt = buildGroundedProvokerPrompt(news, category, lang);
    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text().trim();
    
    if (!text.endsWith('?')) {
      console.log('[PROVOKER] Generated text does not end with ?, discarding');
      return null;
    }
    
    if (text.length < 30 || text.length > 220) {
      console.log(`[PROVOKER] Text length ${text.length} out of range, discarding`);
      return null;
    }
    
    return text;
  } catch (error) {
    console.error('[PROVOKER] Grounded generation error:', error);
    return null;
  }
}

/**
 * 배치로 Provoker 생성 (스케줄러용)
 * 
 * [v2] 뉴스 URL 기반 Grounded 생성 지원
 * - newsSources가 있으면 URL 기반 생성 (권장)
 * - topics만 있으면 레거시 모드 (deprecated)
 */
export async function generateProvokerBatch(params: {
  topics?: string[];           // 레거시: 주제 문자열 (deprecated)
  newsSources?: NewsSource[];  // 신규: 뉴스 기사 배열 (URL 포함)
  category: string;
  lang?: string;
  region?: string;
  existingCards?: NewsCard[];
}): Promise<ProvokerItem[]> {
  const { topics, newsSources, category, lang = 'ko', region = 'KR', existingCards = [] } = params;
  const results: ProvokerItem[] = [];
  
  // ✨ v2: 뉴스 기사 기반 Grounded 생성 (권장)
  if (newsSources && newsSources.length > 0) {
    console.log(`[PROVOKER] Grounded mode: Processing ${newsSources.length} news sources`);
    
    for (const news of newsSources) {
      // URL 엄격 검증 (http/https 스킴 필수)
      if (!isValidUrl(news.url)) {
        console.warn(`[PROVOKER] Skipping invalid URL: ${news.url?.substring(0, 50) || 'empty'}`);
        continue;
      }
      
      // Gemini로 Grounded 생성
      const text = await generateGroundedProvoker(news, category, lang);
      if (!text) continue;
      
      // 중복 체크
      if (isTooSimilar(text, existingCards, 0.35, lang)) {
        console.log(`[PROVOKER] Too similar to news cards, discarding`);
        continue;
      }
      
      const fingerprint = generateFingerprint(text);
      if (await isDuplicateInDB(text, fingerprint, lang)) {
        console.log(`[PROVOKER] Duplicate in DB, discarding`);
        continue;
      }
      
      const riskLevel = detectRiskLevel(text);
      
      // DB에 저장 (source_ref = 뉴스 URL)
      const item = await createProvoker({
        text,
        category,
        lang,
        region,
        sourceKind: 'rss_grounded',
        sourceRef: news.url,  // ✅ 검증 가능한 URL 저장
        riskLevel,
      });
      
      if (item) {
        results.push(item);
        console.log(`[PROVOKER] Created grounded item: ${text.substring(0, 40)}... [${news.url.substring(0, 50)}]`);
      }
      
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    
    return results;
  }
  
  // 🔴 레거시 모드 (topics 기반) - deprecated, 새 호출에서는 사용 금지
  if (topics && topics.length > 0) {
    console.warn('[PROVOKER] ⚠️ Legacy mode (topics-based) - Please migrate to newsSources');
    
    for (const topic of topics) {
      const text = await generateProvokerWithGemini(topic, category, lang);
      if (!text) continue;
      
      if (isTooSimilar(text, existingCards, 0.35, lang)) continue;
      
      const fingerprint = generateFingerprint(text);
      if (await isDuplicateInDB(text, fingerprint, lang)) continue;
      
      const riskLevel = detectRiskLevel(text);
      
      // 레거시: topic을 source_ref로 사용 (URL 아님 - 권장하지 않음)
      const item = await createProvoker({
        text,
        category,
        lang,
        region,
        sourceKind: 'google_trends',
        sourceRef: `topic:${topic}`,  // 레거시 마킹
        riskLevel,
      });
      
      if (item) results.push(item);
      await new Promise(resolve => setTimeout(resolve, 200));
    }
  }
  
  return results;
}

// ============================================
// 유틸리티
// ============================================

/**
 * Fisher-Yates Shuffle
 */
function shuffleArray<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Provoker 통계 조회
 */
export async function getProvokerStats(): Promise<{
  total: number;
  fresh: number;
  archive: number;
  byCategory: Record<string, number>;
}> {
  const now = new Date();
  const freshCutoff = new Date(now.getTime() - FRESH_HOURS * 60 * 60 * 1000);
  
  const [total] = await db.select({ count: sql<number>`count(*)` })
    .from(provokerItems)
    .where(gt(provokerItems.expiresAt, now));
  
  const [fresh] = await db.select({ count: sql<number>`count(*)` })
    .from(provokerItems)
    .where(and(
      gt(provokerItems.createdAt, freshCutoff),
      gt(provokerItems.expiresAt, now)
    ));
  
  const categories = await db.select({ 
    category: provokerItems.category, 
    count: sql<number>`count(*)` 
  })
    .from(provokerItems)
    .where(gt(provokerItems.expiresAt, now))
    .groupBy(provokerItems.category);
  
  const byCategory: Record<string, number> = {};
  for (const cat of categories) {
    byCategory[cat.category] = Number(cat.count);
  }
  
  return {
    total: Number(total?.count || 0),
    fresh: Number(fresh?.count || 0),
    archive: Number(total?.count || 0) - Number(fresh?.count || 0),
    byCategory
  };
}
