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

// ============================================
// Step 9: Global Filter & Global-to-Local Translation
// ============================================

/**
 * 🌎 Step 9: Global content relevance check for Korean users
 * Filters out US-local news that Korean users wouldn't care about
 */
export async function checkGlobalRelevanceForKorea(
  topic: string,
  sourceRegion: 'US' | 'KR'
): Promise<{ relevant: boolean; reason?: string; category?: string }> {
  // KR sources are always relevant
  if (sourceRegion === 'KR') {
    return { relevant: true };
  }
  
  try {
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-lite',
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json'
      }
    });
    
    const prompt = `
You are a news editor for Korean audience. Check if this US/Global topic would interest Korean readers.

Topic: "${topic}"

RELEVANCE RULES:
✅ ACCEPT (interesting to Koreans):
- Global tech giants: Apple, Google, Nvidia, Tesla, Microsoft, OpenAI, Meta
- World celebrities: Elon Musk, Taylor Swift, BTS, Marvel, Netflix global hits
- Global economy: Fed rates, Bitcoin, S&P 500, Dollar/Won exchange
- US politics affecting Korea: Trump, Biden, US-Korea relations
- K-content mentions: Korean celebrities in US news, K-pop Billboard

❌ REJECT (too local for Koreans):
- Local US city council, school boards, local elections
- NFL, MLB (unless Korean players involved), College football
- Obscure US celebrities or local influencers
- US local weather, traffic, regional events
- American-only topics: DMV, HOA, Thanksgiving sales

CATEGORY MAPPING (if accepted):
- Tech companies/AI/gadgets → TECH
- Stocks/Fed/Bitcoin/economy → ECONOMY  
- Movies/music/celebrities/Netflix → ENTERTAINMENT
- Politics/elections/diplomacy → POLITICS
- Other newsworthy → SOCIETY

Return JSON: { "relevant": true/false, "reason": "brief explanation", "category": "TECH|ECONOMY|ENTERTAINMENT|POLITICS|SOCIETY or null" }
`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    
    try {
      const parsed = JSON.parse(text);
      return {
        relevant: parsed.relevant === true,
        reason: parsed.reason,
        category: parsed.category
      };
    } catch {
      // If JSON parse fails, be conservative and accept
      console.log('[GLOBAL FILTER] JSON parse failed, accepting by default');
      return { relevant: true, category: 'SOCIETY' };
    }
  } catch (error) {
    console.error('[GLOBAL FILTER] Error:', error);
    // On error, accept to avoid losing content
    return { relevant: true, category: 'SOCIETY' };
  }
}

/**
 * 🇺🇸→🇰🇷 Step 9: Global-to-Local Translation
 * Transforms English topics into natural Korean provoker with local perspective
 */
export async function generateGlobalToLocalProvoker(
  englishTopic: string,
  category: string
): Promise<{ text: string; badge: string } | null> {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
    
    const today = new Date();
    const year = today.getFullYear();
    
    const prompt = `
You are translating a US/Global news topic into a provocative Korean question.

English Topic: "${englishTopic}"
Category: ${category}

CRITICAL RULES:
1. DO NOT just translate - REFRAME it from a Korean observer's perspective
2. Use casual Korean (반말/친구체)
3. Add cultural context that Koreans would relate to
4. Include ONE emoji
5. Must end with "?"
6. 50-150 characters total

🎯 TRANSFORMATION EXAMPLES:

❌ BAD (직역):
"규제로 엔비디아 주가가 10% 하락했습니다." (too formal, translated feel)

✅ GOOD (현지화):
"🇺🇸 '서학개미' 비상! 엔비디아 -10% 폭락 쇼크. 지금이 저점 매수 기회일까?"

❌ BAD:
"테일러 스위프트가 새 앨범을 발표했습니다."

✅ GOOD:
"🇺🇸 테일러 스위프트 새 앨범 터졌다는데, 빌보드 또 올킬 할까? 🎵"

❌ BAD:
"트럼프가 새로운 관세 정책을 발표했습니다."

✅ GOOD:
"🇺🇸 트럼프 관세폭탄 또 터지나? 한국 수출주들 어쩌지... 😰"

GLOBAL BADGE: Start with 🇺🇸 or 🌎 emoji to mark as global content

OUTPUT: Return ONLY the Korean provocative question, nothing else.
`;

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();
    
    if (!text.endsWith('?')) {
      console.log('[GLOBAL-TO-LOCAL] Generated text does not end with ?, discarding');
      return null;
    }
    
    if (text.length < 30 || text.length > 200) {
      console.log(`[GLOBAL-TO-LOCAL] Text length ${text.length} out of range, discarding`);
      return null;
    }
    
    // Determine badge based on content
    const badge = text.startsWith('🇺🇸') || text.startsWith('🌎') ? 'GLOBAL' : 'GLOBAL';
    
    return { text, badge };
  } catch (error) {
    console.error('[GLOBAL-TO-LOCAL] Generation error:', error);
    return null;
  }
}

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
  badge?: string;
  disclaimerShort?: string;
  sourceTitle?: string;
  sourcePublishedAt?: Date | null;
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
      sourceRef: params.sourceRef,
      riskLevel: params.riskLevel || 'low',
      badge: params.badge || 'NEW',
      disclaimerShort: params.disclaimerShort,
      fingerprint,
      expiresAt,
      sourceTitle: params.sourceTitle || null,
      sourcePublishedAt: params.sourcePublishedAt || null,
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
 * 모드별 Provoker 조회 (Mixed Strategy 지원)
 * - mixed: 70% shadow + 30% daylight (default)
 * - shadow: shadow_buzz만
 * - daylight: shadow_buzz 제외
 */
export async function getProvokerItemsByMode(params: {
  lang?: string;
  region?: string;
  category?: string;
  limit?: number;
  mode?: string;
}): Promise<ProvokerItem[]> {
  const { lang = 'ko', region = 'KR', category, limit = 30, mode = 'mixed' } = params;
  const now = new Date();
  
  try {
    const baseConditions = [
      eq(provokerItems.lang, lang),
      eq(provokerItems.region, region),
      gt(provokerItems.expiresAt, now)
    ];
    if (category) {
      baseConditions.push(eq(provokerItems.category, category));
    }
    
    if (mode === 'shadow') {
      const items = await db.select()
        .from(provokerItems)
        .where(and(...baseConditions, eq(provokerItems.sourceKind, 'shadow_buzz')))
        .orderBy(desc(provokerItems.createdAt))
        .limit(limit * 2);
      
      return shuffleArray(dedupeByFingerprint(items)).slice(0, limit);
    }
    
    if (mode === 'daylight') {
      const items = await db.select()
        .from(provokerItems)
        .where(and(...baseConditions, sql`${provokerItems.sourceKind} != 'shadow_buzz'`))
        .orderBy(desc(provokerItems.createdAt))
        .limit(limit * 2);
      
      return shuffleArray(dedupeByFingerprint(items)).slice(0, limit);
    }
    
    // Mixed mode: 70% shadow + 30% daylight
    const shadowLimit = Math.ceil(limit * 0.7);
    const daylightLimit = limit - shadowLimit;
    
    const [shadowItems, daylightItems] = await Promise.all([
      db.select()
        .from(provokerItems)
        .where(and(...baseConditions, eq(provokerItems.sourceKind, 'shadow_buzz')))
        .orderBy(desc(provokerItems.createdAt))
        .limit(shadowLimit * 2),
      db.select()
        .from(provokerItems)
        .where(and(...baseConditions, sql`${provokerItems.sourceKind} != 'shadow_buzz'`))
        .orderBy(desc(provokerItems.createdAt))
        .limit(daylightLimit * 2)
    ]);
    
    const dedupedShadow = dedupeByFingerprint(shadowItems).slice(0, shadowLimit);
    const dedupedDaylight = dedupeByFingerprint(daylightItems).slice(0, daylightLimit);
    
    // Shadow가 부족하면 daylight로 보충
    let combined = [...dedupedShadow, ...dedupedDaylight];
    if (combined.length < limit) {
      const allItems = await db.select()
        .from(provokerItems)
        .where(and(...baseConditions))
        .orderBy(desc(provokerItems.createdAt))
        .limit(limit * 2);
      combined = dedupeByFingerprint(allItems).slice(0, limit);
    }
    
    return shuffleArray(combined).slice(0, limit);
  } catch (error) {
    console.error('[PROVOKER] Get items by mode error:', error);
    return [];
  }
}

/**
 * Fingerprint 기반 중복 제거
 */
function dedupeByFingerprint(items: ProvokerItem[]): ProvokerItem[] {
  const seen = new Set<string>();
  const result: ProvokerItem[] = [];
  
  for (const item of items) {
    if (!seen.has(item.fingerprint)) {
      seen.add(item.fingerprint);
      result.push(item);
    }
  }
  
  return result;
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
function detectRiskLevel(text: string): 'low' | 'medium' | 'high' {
  const highRiskKeywords = [
    '자살', '살인', '테러', '극단적', '학대', '성폭력', '아동', '혐오',
    'suicide', 'murder', 'terrorism', 'extremist', 'abuse', 'rape', 'child exploitation', 'hate'
  ];
  
  const mediumRiskKeywords = [
    '폭망', '헬게이트', '뱅크런', '파산', '범죄', '사기', '폭락', '대참사',
    'crash', 'bankrupt', 'fraud', 'scam', 'collapse', 'disaster'
  ];
  
  const lowerText = text.toLowerCase();
  
  for (const keyword of highRiskKeywords) {
    if (lowerText.includes(keyword)) {
      return 'high';
    }
  }
  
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
  bySourceKind: Record<string, number>;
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
  
  const sourceKinds = await db.select({ 
    sourceKind: provokerItems.sourceKind, 
    count: sql<number>`count(*)` 
  })
    .from(provokerItems)
    .where(gt(provokerItems.expiresAt, now))
    .groupBy(provokerItems.sourceKind);
  
  const byCategory: Record<string, number> = {};
  for (const cat of categories) {
    byCategory[cat.category] = Number(cat.count);
  }
  
  const bySourceKind: Record<string, number> = {};
  for (const sk of sourceKinds) {
    bySourceKind[sk.sourceKind] = Number(sk.count);
  }
  
  return {
    total: Number(total?.count || 0),
    fresh: Number(fresh?.count || 0),
    archive: Number(total?.count || 0) - Number(fresh?.count || 0),
    byCategory,
    bySourceKind
  };
}

// ============================================
// Shadow Provoker 생성 (커뮤니티 떡밥)
// ============================================

import { PROVOKER_CONFIG } from './provokerConfig';
import { fetchAllShadowSources, filterByRecency, type ShadowSource } from './services/shadowFetcher';
import { isDuplicateOfNewsCards, type NewsCard as FirewallNewsCard } from './services/firewall';

// ============================================
// Phase 6: Claim-Keyword Guard (과장 방지)
// ============================================

const EXAGGERATION_KEYWORDS_KO = [
  '적자', '구조조정', '부도', '칼바람', '파산', '해고', '대량해고',
  '도산', '폐업', '망했다', '망하다', '몰락', '위기', '비상',
  '사기', '횡령', '배임', '구속', '체포', '범죄',
];

const EXAGGERATION_KEYWORDS_EN = [
  'bankruptcy', 'layoffs', 'mass layoff', 'restructuring', 'downsizing',
  'fraud', 'embezzlement', 'arrest', 'criminal', 'scandal',
  'collapse', 'crisis', 'shutdown', 'closure',
];

/**
 * Claim-Keyword Guard: 소스에 없는 과장 키워드 감지
 * @returns { valid: boolean, detectedKeywords: string[] }
 */
export function checkClaimKeywordGuard(
  generatedText: string,
  sourceTitle: string,
  lang: string = 'ko'
): { valid: boolean; detectedKeywords: string[] } {
  const keywords = lang === 'ko' ? EXAGGERATION_KEYWORDS_KO : EXAGGERATION_KEYWORDS_EN;
  const normalizedGenerated = generatedText.toLowerCase();
  const normalizedSource = sourceTitle.toLowerCase();
  
  const detectedKeywords: string[] = [];
  
  for (const keyword of keywords) {
    const kw = keyword.toLowerCase();
    // 생성된 텍스트에는 있지만 소스에는 없는 키워드 감지
    if (normalizedGenerated.includes(kw) && !normalizedSource.includes(kw)) {
      detectedKeywords.push(keyword);
    }
  }
  
  if (detectedKeywords.length > 0) {
    console.log(`[ClaimGuard] Detected fabricated claims: [${detectedKeywords.join(', ')}] not in source: "${sourceTitle.substring(0, 50)}..."`);
    return { valid: false, detectedKeywords };
  }
  
  return { valid: true, detectedKeywords: [] };
}

/**
 * Shadow Provoker 프롬프트 생성
 */
function buildShadowProvokerPrompt(source: ShadowSource, category: string, lang: string): string {
  const today = new Date();
  const dateStr = today.toISOString().split('T')[0];
  const year = today.getFullYear();

  const langInstructions = lang === 'ko' 
    ? `
- 반드시 한국어로 작성
- "커뮤니티 썰" 톤 사용 (수다, 루머, 불안)
- "~카더라", "~썰" 같은 표현 사용
- 단정 금지, 질문형으로 끝내기
- 이모지 1개 포함
`
    : `
- Write in English
- Use "rumor mill" tone (gossip, speculation, anxiety)
- NO definitive statements, end with question
- Include 1 emoji
`;

  return `
You are a "Community Lurker" persona generating provocative community gossip based on trending discussions.

**SOURCE (from ${source.sourceProvider}):**
- Title: "${source.title}"
- URL: ${source.url}
- Region: ${source.region}

**TODAY: ${dateStr} (${year})**

**FORMAT (STRICT):**
- 2-3 sentences (50-120 characters)
- Structure: [배경/루머] + [반응/의혹] + [질문?]
- MUST end with "?"
- Category: ${category}
${langInstructions}

**COMMUNITY TONE RULES:**
1. Sound like casual community gossip, NOT news reporting
2. Add speculation angle ("카더라", "rumor has it", "사람들이 그러는데")
3. Express community anxiety/reaction ("이러다 진짜 망하는 거 아냐?", "팬들 멘붕이라던데")
4. Question but don't assert facts

**SAFETY RULES (MANDATORY):**
1. NO real name accusations ("X가 범인", "Y가 사기쳤다")
2. NO crime assertions - use neutral words ("논란", "의혹", "루머")
3. NO specific fabricated numbers/dates
4. Questions ONLY - no declarative statements as confirmed fact

OUTPUT: Return ONLY the provocative community gossip question, nothing else.
`;
}

/**
 * Shadow Provoker 생성 (Gemini 기반)
 */
async function generateShadowProvokerWithGemini(
  source: ShadowSource,
  category: string,
  lang: string = 'ko'
): Promise<string | null> {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
    
    const prompt = buildShadowProvokerPrompt(source, category, lang);
    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text().trim();
    
    if (!text.endsWith('?')) {
      console.log('[SHADOW] Generated text does not end with ?, discarding');
      return null;
    }
    
    if (text.length < 30 || text.length > 220) {
      console.log(`[SHADOW] Text length ${text.length} out of range, discarding`);
      return null;
    }
    
    return text;
  } catch (error) {
    console.error('[SHADOW] Gemini generation error:', error);
    return null;
  }
}

/**
 * Shadow 카테고리 추론 (Step 8: Dynamic Casting 연동)
 * 
 * 카테고리별 페르소나 매핑:
 * - MONEY/ECONOMY → 개미 투자자, 애널리스트, 자산가, 코인 신봉자
 * - TECH → 개발자, 얼리어답터, IT 기자, 회의론자
 * - KPOP/ENTERTAINMENT → 덕후, 연예부 기자, 엔터사 관계자, 평론가
 * - POPCORN/ENTERTAINMENT → 덕후, 연예부 기자, 엔터사 관계자, 평론가
 * - ARENA/POLITICS → 정치 평론가, 여야 지지자, 무관심층
 * - ETC/SOCIETY → 통장님, 대학생, 직장인, 맘카페
 */
function inferCategoryFromSource(source: ShadowSource): string {
  const title = source.title.toLowerCase();
  const text = `${title} ${source.sourceProvider || ''}`.toLowerCase();
  
  // 경제/금융 (ECONOMY 페르소나 풀)
  if (/주식|stock|crypto|코인|투자|부동산|inflation|금리|테슬라|비트코인|nasdaq|s&p|dow|연준|fed|cpi|gdp|환율|삼성전자|애플|아마존|증시|etf|펀드/.test(text)) {
    return 'MONEY';
  }
  
  // 기술/IT (TECH 페르소나 풀)
  if (/ai|인공지능|chatgpt|gpt|tech|startup|apple|google|microsoft|openai|anthropic|nvidia|반도체|chip|스마트폰|iphone|galaxy|로봇|자율주행|메타|meta|vr|ar|xr/.test(text)) {
    return 'TECH';
  }
  
  // K-POP/아이돌 (ENTERTAINMENT 페르소나 풀)
  if (/bts|blackpink|아이돌|idol|kpop|k-pop|연예인|열애|결혼|뉴진스|에스파|aespa|ive|르세라핌|스트레이키즈|seventeen|방탄|엑소|트와이스|jyp|sm|yg|hybe|팬|덕질|컴백/.test(text)) {
    return 'KPOP';
  }
  
  // 영화/드라마/연예 일반 (ENTERTAINMENT 페르소나 풀)
  if (/영화|movie|netflix|드라마|drama|celebrity|스캔들|유튜버|youtuber|인플루언서|influencer|예능|tv|방송|ott|디즈니|웨이브|티빙|왓챠|배우|감독/.test(text)) {
    return 'POPCORN';
  }
  
  // 정치 (POLITICS 페르소나 풀)
  if (/정치|politics|대통령|선거|국회|외교|congress|트럼프|trump|바이든|biden|여당|야당|국민의힘|민주당|정의당|개혁신당|탄핵|청문회|법안|의원/.test(text)) {
    return 'ARENA';
  }
  
  // 사회/생활 (SOCIETY 페르소나 풀) - 기본값
  // 정치인이 아닌 일반 시민 페르소나로 Fallback
  return 'SOCIETY';
}

/**
 * Shadow Provoker 배치 생성 결과 통계
 */
export interface ShadowBatchStats {
  attempted: number;
  dropped_invalid_url: number;
  dropped_outdated: number;
  dropped_generation_failed: number;
  dropped_claim_guard: number;
  dropped_duplicate_news: number;
  dropped_duplicate_db: number;
  dropped_policy: number;
  saved: number;
}

import type { ProviderStats } from './services/shadowFetcher';

export interface ShadowGenerationResult {
  items: ProvokerItem[];
  stats: ShadowBatchStats;
  providerStats?: ProviderStats;
  reason?: string;
}

/**
 * Shadow Provoker 배치 생성
 */
export async function generateShadowProvokers(params: {
  region?: 'KR' | 'US';
  lang?: string;
  limit?: number;
  existingNewsCards?: FirewallNewsCard[];
}): Promise<ShadowGenerationResult> {
  const { 
    region = 'KR', 
    lang = 'ko', 
    limit = PROVOKER_CONFIG.BATCH_SIZE_SHADOW,
    existingNewsCards = []
  } = params;
  
  console.log(`[SHADOW] Starting batch generation: region=${region}, lang=${lang}, limit=${limit}`);
  
  const stats: ShadowBatchStats = {
    attempted: 0,
    dropped_invalid_url: 0,
    dropped_outdated: 0,
    dropped_generation_failed: 0,
    dropped_claim_guard: 0,
    dropped_duplicate_news: 0,
    dropped_duplicate_db: 0,
    dropped_policy: 0,
    saved: 0,
  };
  
  const fetchResult = await fetchAllShadowSources(region);
  const rawSources = fetchResult.sources;
  const providerStats = fetchResult.stats;
  
  if (rawSources.length === 0) {
    console.warn('[SHADOW] No sources fetched');
    if (fetchResult.errors.length > 0) {
      console.warn(`[SHADOW] Errors: ${fetchResult.errors.join(', ')}`);
    }
    console.log(`[Firewall] Stats: ${JSON.stringify(stats)}`);
    return { items: [], stats, providerStats, reason: 'NO_SOURCES' };
  }
  
  // Phase 6: Apply recency filter (7-day cutoff)
  const recencyResult = filterByRecency(rawSources);
  const sources = recencyResult.filtered;
  stats.dropped_outdated = recencyResult.dropped;
  
  if (sources.length === 0) {
    console.warn('[SHADOW] All sources dropped by recency filter');
    return { items: [], stats, providerStats, reason: 'ALL_OUTDATED' };
  }
  
  const results: ProvokerItem[] = [];
  
  for (const source of sources) {
    if (results.length >= limit) break;
    stats.attempted++;
    
    if (!isValidUrl(source.url)) {
      stats.dropped_invalid_url++;
      console.warn(`[SHADOW] Invalid URL: ${source.url?.substring(0, 50)}`);
      continue;
    }
    
    const category = inferCategoryFromSource(source);
    const text = await generateShadowProvokerWithGemini(source, category, lang);
    if (!text) {
      stats.dropped_generation_failed++;
      continue;
    }
    
    // Phase 6: Claim-Keyword Guard - detect fabricated claims
    const claimCheck = checkClaimKeywordGuard(text, source.title, lang);
    if (!claimCheck.valid) {
      stats.dropped_claim_guard++;
      console.log(`[ClaimGuard] Dropped: fabricated keywords [${claimCheck.detectedKeywords.join(', ')}]`);
      continue;
    }
    
    if (isDuplicateOfNewsCards(text, existingNewsCards, PROVOKER_CONFIG.SIMILARITY_THRESHOLD)) {
      stats.dropped_duplicate_news++;
      console.log(`[Firewall] Dropped duplicate of news cards: ${text.substring(0, 30)}...`);
      continue;
    }
    
    const fingerprint = generateFingerprint(text);
    if (await isDuplicateInDB(text, fingerprint, lang)) {
      stats.dropped_duplicate_db++;
      console.log(`[Firewall] Dropped duplicate in DB: ${text.substring(0, 30)}...`);
      continue;
    }
    
    const riskLevel = detectRiskLevel(text);
    if (riskLevel === 'high') {
      stats.dropped_policy++;
      console.log(`[Firewall] Dropped high-risk content: ${text.substring(0, 30)}...`);
      continue;
    }
    
    const item = await createProvoker({
      text,
      category,
      lang,
      region,
      sourceKind: 'shadow_buzz',
      sourceRef: source.url,
      riskLevel,
      badge: PROVOKER_CONFIG.BADGES.UNVERIFIED,
      disclaimerShort: lang === 'ko' ? PROVOKER_CONFIG.DISCLAIMERS.ko : PROVOKER_CONFIG.DISCLAIMERS.en,
      sourceTitle: source.title,
      sourcePublishedAt: source.parsedPubDate,
    });
    
    if (item) {
      stats.saved++;
      results.push(item);
      console.log(`[SHADOW] Created: ${text.substring(0, 40)}... [${source.sourceProvider}] pubDate=${source.parsedPubDate?.toISOString() || 'N/A'}`);
    }
    
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  
  console.log(`[SHADOW] Batch complete: ${results.length} items from ${stats.attempted} sources`);
  console.log(`[Firewall] Stats: attempted=${stats.attempted} | dropped_outdated=${stats.dropped_outdated} | dropped_invalid_url=${stats.dropped_invalid_url} | dropped_generation_failed=${stats.dropped_generation_failed} | dropped_claim_guard=${stats.dropped_claim_guard} | dropped_duplicate_news=${stats.dropped_duplicate_news} | dropped_duplicate_db=${stats.dropped_duplicate_db} | dropped_policy=${stats.dropped_policy} | saved=${stats.saved}`);
  
  return { items: results, stats, providerStats };
}

// ============================================
// 재고 기반 스케줄러 (Backfill Logic)
// ============================================

/**
 * 현재 활성 재고 수 조회
 */
export async function getActiveInventory(lang: string = 'ko'): Promise<number> {
  const now = new Date();
  
  const [result] = await db.select({ count: sql<number>`count(*)` })
    .from(provokerItems)
    .where(and(
      eq(provokerItems.lang, lang),
      gt(provokerItems.expiresAt, now)
    ));
  
  return Number(result?.count || 0);
}

/**
 * 소스 종류별 재고 조회
 */
export async function getInventoryBySourceKind(lang: string = 'ko'): Promise<{
  shadow: number;
  daylight: number;
  total: number;
}> {
  const now = new Date();
  
  const results = await db.select({ 
    sourceKind: provokerItems.sourceKind, 
    count: sql<number>`count(*)` 
  })
    .from(provokerItems)
    .where(and(
      eq(provokerItems.lang, lang),
      gt(provokerItems.expiresAt, now)
    ))
    .groupBy(provokerItems.sourceKind);
  
  let shadow = 0;
  let daylight = 0;
  
  for (const r of results) {
    const count = Number(r.count);
    if (r.sourceKind === 'shadow_buzz') {
      shadow += count;
    } else {
      daylight += count;
    }
  }
  
  return { shadow, daylight, total: shadow + daylight };
}

/**
 * 재고 부족 시 자동 보충 (Backfill)
 */
export async function backfillProvokerInventory(params: {
  lang?: string;
  region?: 'KR' | 'US';
  targetBuffer?: number;
  existingNewsCards?: FirewallNewsCard[];
}): Promise<{
  currentInventory: number;
  needed: number;
  generated: number;
  skipped: boolean;
  stats?: ShadowBatchStats;
  providerStats?: ProviderStats;
  reason?: string;
}> {
  const { 
    lang = 'ko', 
    region = 'KR',
    targetBuffer = PROVOKER_CONFIG.TARGET_BUFFER,
    existingNewsCards = []
  } = params;
  
  const currentInventory = await getActiveInventory(lang);
  const needed = targetBuffer - currentInventory;
  
  console.log(`[BACKFILL] Inventory check: current=${currentInventory}, target=${targetBuffer}, need=${needed}`);
  
  if (needed <= 0) {
    console.log(`[BACKFILL] Inventory sufficient, skipping generation`);
    return {
      currentInventory,
      needed: 0,
      generated: 0,
      skipped: true
    };
  }
  
  const batchSize = Math.min(needed, PROVOKER_CONFIG.BATCH_SIZE_SHADOW);
  
  const { items, stats, providerStats, reason } = await generateShadowProvokers({
    region,
    lang,
    limit: batchSize,
    existingNewsCards
  });
  
  console.log(`[BACKFILL] Generated ${items.length} items for ${lang}`);
  
  return {
    currentInventory,
    needed,
    generated: items.length,
    skipped: false,
    stats,
    providerStats,
    reason
  };
}
