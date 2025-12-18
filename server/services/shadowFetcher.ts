/**
 * Shadow Source Fetcher v3
 * 커뮤니티/트렌드 기반 소스 수집 시스템
 * 
 * Provider 우선순위:
 * 1. Reddit RSS (가장 추천)
 * 2. Wikipedia Top Read
 * 3. Product Hunt
 * 4. Google Trends RSS (옵션)
 * 5. Google News RSS (비상 fallback)
 */

import Parser from 'rss-parser';

const parser = new Parser({
  timeout: 15000,
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  },
});

export interface ShadowSource {
  title: string;
  url: string;
  region: 'KR' | 'US';
  sourceProvider: 'reddit_rss' | 'wikipedia_topread' | 'producthunt' | 'google_trends' | 'google_news_fallback';
  pubDate?: string;
  isGlobal?: boolean;  // Step 9: Global-to-Local marker
  globalBadge?: '🇺🇸' | '🌎' | null;  // Step 9: Visual badge for global content
}

export interface ProviderStats {
  reddit_rss: number;
  wikipedia_topread: number;
  producthunt: number;
  google_trends: number;
  google_news_fallback: number;
}

export interface FetchResult {
  sources: ShadowSource[];
  stats: ProviderStats;
  errors: string[];
}

// ============================================
// Phase 6: Recency Filter (7-day cutoff)
// ============================================

const RECENCY_CUTOFF_DAYS = 7;

/**
 * Parse pubDate string to Date object
 * Handles various date formats from RSS feeds
 */
function parsePubDate(pubDateStr: string | undefined): Date | null {
  if (!pubDateStr) return null;
  
  try {
    const parsed = new Date(pubDateStr);
    if (isNaN(parsed.getTime())) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Check if source is within recency cutoff (7 days)
 * @returns { valid: boolean, date: Date | null, reason?: string }
 */
export function checkSourceRecency(source: ShadowSource): {
  valid: boolean;
  date: Date | null;
  reason?: string;
  shouldDowngrade?: boolean;
} {
  const now = new Date();
  const cutoffDate = new Date(now.getTime() - RECENCY_CUTOFF_DAYS * 24 * 60 * 60 * 1000);
  
  const pubDate = parsePubDate(source.pubDate);
  
  if (!pubDate) {
    // No date available - DROP (Phase 6 requirement: publishedAt없으면 DROP)
    return {
      valid: false,
      date: null,
      reason: 'no_pubdate',
    };
  }
  
  if (pubDate < cutoffDate) {
    // Too old - DROP
    return {
      valid: false,
      date: pubDate,
      reason: `outdated_${Math.floor((now.getTime() - pubDate.getTime()) / (24 * 60 * 60 * 1000))}_days`,
    };
  }
  
  return {
    valid: true,
    date: pubDate,
  };
}

/**
 * Filter sources by recency (7-day cutoff)
 * Drops sources: (1) older than 7 days, (2) missing pubDate
 * Returns filtered sources with parsed dates
 */
export function filterByRecency(sources: ShadowSource[]): {
  filtered: (ShadowSource & { parsedPubDate: Date })[];
  dropped: number;
  droppedReasons: { outdated: number; no_pubdate: number };
} {
  const filtered: (ShadowSource & { parsedPubDate: Date })[] = [];
  const droppedReasons = { outdated: 0, no_pubdate: 0 };
  
  for (const source of sources) {
    const recencyCheck = checkSourceRecency(source);
    
    if (!recencyCheck.valid) {
      if (recencyCheck.reason === 'no_pubdate') {
        droppedReasons.no_pubdate++;
        console.log(`[RecencyFilter] Dropped (no pubDate): ${source.title.substring(0, 40)}...`);
      } else {
        droppedReasons.outdated++;
        console.log(`[RecencyFilter] Dropped outdated: ${source.title.substring(0, 40)}... (${recencyCheck.reason})`);
      }
      continue;
    }
    
    // At this point, date is guaranteed to be valid
    filtered.push({
      ...source,
      parsedPubDate: recencyCheck.date!,
    });
  }
  
  const totalDropped = droppedReasons.outdated + droppedReasons.no_pubdate;
  if (totalDropped > 0) {
    console.log(`[RecencyFilter] Processed ${sources.length} sources: ${filtered.length} valid, ${droppedReasons.outdated} outdated, ${droppedReasons.no_pubdate} no_pubdate`);
  }
  
  return { filtered, dropped: totalDropped, droppedReasons };
}

const REDDIT_SUBREDDITS: Record<string, Record<string, string[]>> = {
  KR: {
    general: ['korea', 'hanguk', 'Korean'],
    kpop: ['kpop', 'kpopthoughts', 'KDRAMA'],
  },
  US: {
    money: ['wallstreetbets', 'stocks', 'CryptoCurrency', 'Bitcoin'],
    tech: ['technology', 'apple', 'nvidia', 'teslamotors'],
    entertainment: ['kpop', 'kpopthoughts', 'KDRAMA'],
  },
};

const GOOGLE_TRENDS_RSS: Record<string, string> = {
  KR: 'https://trends.google.com/trends/trendingsearches/daily/rss?geo=KR',
  US: 'https://trends.google.com/trends/trendingsearches/daily/rss?geo=US',
};

const GOOGLE_NEWS_RSS: Record<string, string> = {
  KR: 'https://news.google.com/rss?hl=ko&gl=KR&ceid=KR:ko',
  US: 'https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en',
};

/**
 * 1. Reddit RSS Provider
 */
async function fetchRedditRss(region: 'KR' | 'US'): Promise<{ sources: ShadowSource[]; error?: string }> {
  const sources: ShadowSource[] = [];
  const subredditGroups = REDDIT_SUBREDDITS[region] || {};
  const allSubreddits = Object.values(subredditGroups).flat();
  
  let successCount = 0;
  let failCount = 0;
  
  for (const subreddit of allSubreddits) {
    try {
      const rssUrl = `https://www.reddit.com/r/${subreddit}/hot/.rss`;
      const feed = await parser.parseURL(rssUrl);
      
      for (const item of (feed.items || []).slice(0, 5)) {
        const title = item.title?.trim();
        const link = item.link?.trim();
        
        if (!title || !link) continue;
        if (/nsfw|porn|xxx|adult/i.test(title)) continue;
        
        sources.push({
          title,
          url: link,
          region,
          sourceProvider: 'reddit_rss',
          pubDate: item.pubDate,
        });
      }
      successCount++;
    } catch (error) {
      failCount++;
    }
    
    await new Promise(r => setTimeout(r, 200));
  }
  
  console.log(`[ShadowFetcher] reddit_rss ${region}: ${sources.length} items (${successCount} ok, ${failCount} failed)`);
  
  if (sources.length === 0 && failCount > 0) {
    return { sources: [], error: `All ${failCount} subreddits blocked (403)` };
  }
  
  return { sources };
}

/**
 * 2. Wikipedia Top Read Provider
 */
async function fetchWikipediaTopRead(region: 'KR' | 'US'): Promise<{ sources: ShadowSource[]; error?: string }> {
  const sources: ShadowSource[] = [];
  
  try {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const year = yesterday.getFullYear();
    const month = String(yesterday.getMonth() + 1).padStart(2, '0');
    const day = String(yesterday.getDate()).padStart(2, '0');
    
    const wikiLang = region === 'KR' ? 'ko' : 'en';
    const apiUrl = `https://wikimedia.org/api/rest_v1/metrics/pageviews/top/${wikiLang}.wikipedia/all-access/${year}/${month}/${day}`;
    
    const response = await fetch(apiUrl, {
      headers: {
        'User-Agent': 'ShadowFetcher/1.0 (contact@lobo.ai)',
      },
    });
    
    if (!response.ok) {
      throw new Error(`Wikipedia API returned ${response.status}`);
    }
    
    const data = await response.json();
    const articles = data?.items?.[0]?.articles || [];
    
    const filtered = articles
      .filter((a: any) => 
        !a.article.startsWith('Special:') && 
        !a.article.startsWith('Main_Page') &&
        !a.article.startsWith('Wikipedia:') &&
        !a.article.startsWith('위키백과:') &&
        !a.article.startsWith('특수:') &&
        a.article !== '대문'
      )
      .slice(0, 15);
    
    for (const article of filtered) {
      const title = article.article.replace(/_/g, ' ');
      const wikiUrl = `https://${wikiLang}.wikipedia.org/wiki/${encodeURIComponent(article.article)}`;
      
      sources.push({
        title,
        url: wikiUrl,
        region,
        sourceProvider: 'wikipedia_topread',
        pubDate: new Date().toISOString(),
      });
    }
    
    console.log(`[ShadowFetcher] wikipedia_topread ${region}: ${sources.length} items`);
    return { sources };
  } catch (error) {
    const errMsg = (error as Error).message;
    console.warn(`[ShadowFetcher] wikipedia_topread ${region} error: ${errMsg}`);
    return { sources: [], error: errMsg };
  }
}

/**
 * 3. Product Hunt Provider
 */
async function fetchProductHunt(): Promise<{ sources: ShadowSource[]; error?: string }> {
  const sources: ShadowSource[] = [];
  
  try {
    const rssUrl = 'https://www.producthunt.com/feed';
    const feed = await parser.parseURL(rssUrl);
    
    for (const item of (feed.items || []).slice(0, 10)) {
      const title = item.title?.trim();
      const link = item.link?.trim();
      
      if (!title || !link) continue;
      
      sources.push({
        title,
        url: link,
        region: 'US',
        sourceProvider: 'producthunt',
        pubDate: item.pubDate,
      });
    }
    
    console.log(`[ShadowFetcher] producthunt: ${sources.length} items`);
    return { sources };
  } catch (error) {
    const errMsg = (error as Error).message;
    console.warn(`[ShadowFetcher] producthunt error: ${errMsg}`);
    return { sources: [], error: errMsg };
  }
}

/**
 * 4. Google Trends RSS (optional)
 */
async function fetchGoogleTrends(region: 'KR' | 'US'): Promise<{ sources: ShadowSource[]; error?: string }> {
  const sources: ShadowSource[] = [];
  const trendsUrl = GOOGLE_TRENDS_RSS[region];
  
  if (!trendsUrl) {
    return { sources: [], error: 'No trends URL for region' };
  }
  
  try {
    const feed = await parser.parseURL(trendsUrl);
    
    for (const item of (feed.items || []).slice(0, 15)) {
      const title = item.title?.trim();
      const link = item.link?.trim();
      
      if (!title || !link) continue;
      
      try {
        new URL(link);
      } catch {
        continue;
      }
      
      sources.push({
        title,
        url: link,
        region,
        sourceProvider: 'google_trends',
        pubDate: item.pubDate,
      });
    }
    
    console.log(`[ShadowFetcher] google_trends ${region}: ${sources.length} items`);
    return { sources };
  } catch (error) {
    const errMsg = (error as Error).message;
    console.warn(`[ShadowFetcher] google_trends ${region} error: ${errMsg}`);
    return { sources: [], error: errMsg };
  }
}

/**
 * 5. Google News RSS (fallback only)
 */
async function fetchGoogleNewsFallback(region: 'KR' | 'US'): Promise<{ sources: ShadowSource[]; error?: string }> {
  const sources: ShadowSource[] = [];
  const newsUrl = GOOGLE_NEWS_RSS[region];
  
  if (!newsUrl) {
    return { sources: [], error: 'No news URL for region' };
  }
  
  try {
    const feed = await parser.parseURL(newsUrl);
    
    for (const item of (feed.items || []).slice(0, 15)) {
      const title = item.title?.trim();
      const link = item.link?.trim();
      
      if (!title || !link) continue;
      
      sources.push({
        title,
        url: link,
        region,
        sourceProvider: 'google_news_fallback',
        pubDate: item.pubDate,
      });
    }
    
    console.log(`[ShadowFetcher] google_news_fallback ${region}: ${sources.length} items`);
    return { sources };
  } catch (error) {
    const errMsg = (error as Error).message;
    console.warn(`[ShadowFetcher] google_news_fallback ${region} error: ${errMsg}`);
    return { sources: [], error: errMsg };
  }
}

/**
 * 모든 Shadow 소스 수집 (우선순위 기반 폴백)
 */
export async function fetchAllShadowSources(region: 'KR' | 'US' = 'KR'): Promise<FetchResult> {
  const stats: ProviderStats = {
    reddit_rss: 0,
    wikipedia_topread: 0,
    producthunt: 0,
    google_trends: 0,
    google_news_fallback: 0,
  };
  const errors: string[] = [];
  const allSources: ShadowSource[] = [];
  
  // 1. Reddit RSS (최우선)
  const redditResult = await fetchRedditRss(region);
  stats.reddit_rss = redditResult.sources.length;
  if (redditResult.error) errors.push(`reddit_rss: ${redditResult.error}`);
  allSources.push(...redditResult.sources);
  
  // 2. Wikipedia Top Read
  const wikiResult = await fetchWikipediaTopRead(region);
  stats.wikipedia_topread = wikiResult.sources.length;
  if (wikiResult.error) errors.push(`wikipedia_topread: ${wikiResult.error}`);
  allSources.push(...wikiResult.sources);
  
  // 3. Product Hunt (US only, tech trends)
  if (region === 'US') {
    const phResult = await fetchProductHunt();
    stats.producthunt = phResult.sources.length;
    if (phResult.error) errors.push(`producthunt: ${phResult.error}`);
    allSources.push(...phResult.sources);
  }
  
  // 4. Google Trends (optional, often blocked)
  const trendsResult = await fetchGoogleTrends(region);
  stats.google_trends = trendsResult.sources.length;
  if (trendsResult.error) errors.push(`google_trends: ${trendsResult.error}`);
  allSources.push(...trendsResult.sources);
  
  // 5. Google News Fallback (뉴스 소스 부족할 때만)
  const communitySourceCount = stats.reddit_rss + stats.wikipedia_topread + stats.producthunt;
  if (communitySourceCount < 10) {
    console.log(`[ShadowFetcher] Community sources low (${communitySourceCount}), activating Google News fallback`);
    const newsResult = await fetchGoogleNewsFallback(region);
    stats.google_news_fallback = newsResult.sources.length;
    if (newsResult.error) errors.push(`google_news_fallback: ${newsResult.error}`);
    allSources.push(...newsResult.sources);
  }
  
  const total = Object.values(stats).reduce((a, b) => a + b, 0);
  console.log(`[ShadowFetcher] Total ${region}: ${total} sources | reddit=${stats.reddit_rss} wiki=${stats.wikipedia_topread} ph=${stats.producthunt} trends=${stats.google_trends} news_fallback=${stats.google_news_fallback}`);
  
  return {
    sources: allSources,
    stats,
    errors,
  };
}

// ============================================
// Step 9: Multi-Region Fetching (Global-to-Local)
// ============================================

const DOMESTIC_RATIO = 0.6;  // 60% Korean content
const GLOBAL_RATIO = 0.4;    // 40% Global (US) content

/**
 * 🌎 Step 9: Multi-Region Shadow Source Fetching
 * 
 * Fetches from both KR and US sources, then mixes them at 60:40 ratio
 * Marks US sources with globalBadge for frontend display
 */
export async function fetchMultiRegionShadowSources(options?: {
  targetCount?: number;
  domesticRatio?: number;
}): Promise<FetchResult & { mixRatio: { domestic: number; global: number } }> {
  const targetCount = options?.targetCount || 30;
  const domesticRatio = options?.domesticRatio || DOMESTIC_RATIO;
  const globalRatio = 1 - domesticRatio;
  
  console.log(`\n${'═'.repeat(60)}`);
  console.log(`🌎 [MULTI-REGION] Fetching KR (${Math.round(domesticRatio * 100)}%) + US (${Math.round(globalRatio * 100)}%)`);
  console.log(`${'═'.repeat(60)}\n`);
  
  // Parallel fetch from both regions
  const [krResult, usResult] = await Promise.all([
    fetchAllShadowSources('KR'),
    fetchAllShadowSources('US')
  ]);
  
  // Mark US sources as global
  const usSourcesMarked: ShadowSource[] = usResult.sources.map(source => ({
    ...source,
    isGlobal: true,
    globalBadge: '🇺🇸' as const
  }));
  
  // Calculate target counts based on ratio
  let targetDomestic = Math.round(targetCount * domesticRatio);
  let targetGlobal = Math.round(targetCount * globalRatio);
  
  // Apply recency filter to both
  const krFiltered = filterByRecency(krResult.sources);
  const usFiltered = filterByRecency(usSourcesMarked);
  
  console.log(`[MULTI-REGION] After recency filter: KR=${krFiltered.filtered.length}, US=${usFiltered.filtered.length}`);
  console.log(`[MULTI-REGION] Target allocation: KR=${targetDomestic}, US=${targetGlobal}`);
  
  // Handle underflow: redistribute quota when one region has insufficient sources
  const availableKr = krFiltered.filtered.length;
  const availableUs = usFiltered.filtered.length;
  
  if (availableKr < targetDomestic) {
    // KR underflow: give extra slots to US
    const shortfall = targetDomestic - availableKr;
    targetDomestic = availableKr;
    targetGlobal = Math.min(targetGlobal + shortfall, availableUs);
    console.log(`[MULTI-REGION] KR underflow (${shortfall}), reallocated to US: ${targetGlobal}`);
  }
  
  if (availableUs < targetGlobal) {
    // US underflow: give extra slots to KR
    const shortfall = targetGlobal - availableUs;
    targetGlobal = availableUs;
    targetDomestic = Math.min(targetDomestic + shortfall, availableKr);
    console.log(`[MULTI-REGION] US underflow (${shortfall}), reallocated to KR: ${targetDomestic}`);
  }
  
  // Shuffle and slice to enforced ratio with fallback
  const shuffledKr = shuffleArray([...krFiltered.filtered]).slice(0, targetDomestic);
  const shuffledUs = shuffleArray([...usFiltered.filtered]).slice(0, targetGlobal);
  
  // Combine and final shuffle
  const combined = shuffleArray([...shuffledKr, ...shuffledUs]);
  
  // Merge stats
  const mergedStats: ProviderStats = {
    reddit_rss: krResult.stats.reddit_rss + usResult.stats.reddit_rss,
    wikipedia_topread: krResult.stats.wikipedia_topread + usResult.stats.wikipedia_topread,
    producthunt: usResult.stats.producthunt,
    google_trends: krResult.stats.google_trends + usResult.stats.google_trends,
    google_news_fallback: krResult.stats.google_news_fallback + usResult.stats.google_news_fallback,
  };
  
  const actualDomestic = combined.filter(s => s.region === 'KR').length;
  const actualGlobal = combined.filter(s => s.region === 'US').length;
  
  console.log(`[MULTI-REGION] Final mix: KR=${actualDomestic} (${Math.round(actualDomestic / combined.length * 100)}%), US=${actualGlobal} (${Math.round(actualGlobal / combined.length * 100)}%)`);
  console.log(`${'═'.repeat(60)}\n`);
  
  return {
    sources: combined as ShadowSource[],
    stats: mergedStats,
    errors: [...krResult.errors, ...usResult.errors],
    mixRatio: {
      domestic: actualDomestic,
      global: actualGlobal
    }
  };
}

/**
 * Fisher-Yates shuffle
 */
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Export individual fetchers for testing
 */
export {
  fetchRedditRss,
  fetchWikipediaTopRead,
  fetchProductHunt,
  fetchGoogleTrends,
  fetchGoogleNewsFallback,
};
