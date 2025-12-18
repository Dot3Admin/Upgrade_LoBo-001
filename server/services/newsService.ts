import Parser from 'rss-parser';
import { logRssUsage } from '../utils/tokenLogger';

const parser = new Parser({
  timeout: 10000,
  headers: {
    'User-Agent': 'Mozilla/5.0 (compatible; NewsBot/1.0)'
  }
});

export type SearchMode = 'NEWS' | 'FINANCIALS' | 'SENTIMENT' | 'RISK';

export const QUERY_PATTERNS: Record<SearchMode, string[]> = {
  FINANCIALS: ['earnings revenue', 'margin guidance forecast', 'earnings call transcript'],
  SENTIMENT: ['analyst upgrade downgrade', 'price target', 'short interest options flow'],
  RISK: ['lawsuit investigation SEC', 'regulatory recall FDA', 'competitor threat market share'],
  NEWS: ['latest news announcement', 'partnership deal acquisition', 'CEO interview statement']
};

export const TTL_CONFIG: Record<SearchMode, number> = {
  NEWS: 30 * 60 * 1000,
  SENTIMENT: 2 * 60 * 60 * 1000,
  FINANCIALS: 24 * 60 * 60 * 1000,
  RISK: 24 * 60 * 60 * 1000
};

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
}

const newsCache = new Map<string, CacheEntry<InsightCard[]>>();

export interface NewsItem {
  title: string;
  link: string;
  contentSnippet: string | null;
  pubDate: string | null;
  source: string | null;
}

export interface InsightCard {
  mode: SearchMode;
  title: string;
  source: string;
  date: string;
  fact: string;
  tags: string[];
  url: string;
}

function getCacheKey(ticker: string, mode: SearchMode, language: 'ko' | 'en'): string {
  return `${ticker.toUpperCase()}_${mode}_${language}`;
}

function getFromCache(key: string): InsightCard[] | null {
  const entry = newsCache.get(key);
  if (!entry) return null;
  
  const now = Date.now();
  if (now - entry.timestamp > entry.ttl) {
    newsCache.delete(key);
    console.log(`[NewsService] Cache expired for: ${key}`);
    return null;
  }
  
  console.log(`[NewsService] ✅ Cache hit for: ${key}`);
  return entry.data;
}

function setCache(key: string, data: InsightCard[], ttl: number): void {
  newsCache.set(key, {
    data,
    timestamp: Date.now(),
    ttl
  });
  console.log(`[NewsService] Cached ${data.length} items for ${key} (TTL: ${ttl / 60000}min)`);
}

function extractSource(title: string): { cleanTitle: string; source: string } {
  const sourceMatch = title.match(/ - ([^-]+)$/);
  if (sourceMatch) {
    return {
      cleanTitle: title.replace(/ - [^-]+$/, '').trim(),
      source: sourceMatch[1].trim()
    };
  }
  return { cleanTitle: title, source: 'Unknown' };
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return 'N/A';
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return 'N/A';
  }
}

function extractTags(title: string, mode: SearchMode): string[] {
  const tags: string[] = [mode];
  const lowerTitle = title.toLowerCase();
  
  if (lowerTitle.includes('earnings')) tags.push('EARNINGS');
  if (lowerTitle.includes('upgrade')) tags.push('UPGRADE');
  if (lowerTitle.includes('downgrade')) tags.push('DOWNGRADE');
  if (lowerTitle.includes('price target')) tags.push('PT');
  if (lowerTitle.includes('buy') || lowerTitle.includes('bullish')) tags.push('BULLISH');
  if (lowerTitle.includes('sell') || lowerTitle.includes('bearish')) tags.push('BEARISH');
  if (lowerTitle.includes('lawsuit') || lowerTitle.includes('sec')) tags.push('LEGAL');
  if (lowerTitle.includes('fda') || lowerTitle.includes('regulatory')) tags.push('REGULATORY');
  if (lowerTitle.includes('ceo') || lowerTitle.includes('executive')) tags.push('EXEC');
  if (lowerTitle.includes('acquisition') || lowerTitle.includes('merger')) tags.push('M&A');
  
  return [...new Set(tags)].slice(0, 4);
}

function extractOneLiner(title: string, snippet: string | null): string {
  if (snippet && snippet.length > 20) {
    const sentences = snippet.split(/[.!?]/);
    if (sentences[0] && sentences[0].length > 20) {
      return sentences[0].trim().slice(0, 100);
    }
  }
  return title.slice(0, 80);
}

function newsItemToInsightCard(item: NewsItem, mode: SearchMode): InsightCard {
  const { cleanTitle, source } = extractSource(item.title);
  
  return {
    mode,
    title: cleanTitle,
    source,
    date: formatDate(item.pubDate),
    fact: extractOneLiner(cleanTitle, item.contentSnippet),
    tags: extractTags(cleanTitle, mode),
    url: item.link
  };
}

export function formatInsightCard(card: InsightCard): string {
  return `[${card.mode}] ${card.title} | ${card.source} | ${card.date} | ${card.fact} | ${card.tags.join(',')}`;
}

export function formatInsightCards(cards: InsightCard[]): string {
  return cards.map(formatInsightCard).join('\n');
}

async function fetchNewsRSS(query: string, language: 'ko' | 'en', limit: number): Promise<NewsItem[]> {
  try {
    const encodedQuery = encodeURIComponent(query);
    const langParams = language === 'ko' 
      ? 'hl=ko&gl=KR&ceid=KR:ko'
      : 'hl=en-US&gl=US&ceid=US:en';
    
    const rssUrl = `https://news.google.com/rss/search?q=${encodedQuery}&${langParams}`;
    
    const feed = await parser.parseURL(rssUrl);
    
    // RSS 사용량 로깅
    logRssUsage({
      feature: 'news-search',
      feedUrl: rssUrl,
      articleCount: feed.items?.length || 0,
    }).catch(() => {});
    
    if (!feed.items || feed.items.length === 0) {
      return [];
    }

    return feed.items.slice(0, limit).map(item => {
      const { source } = extractSource(item.title || '');
      return {
        title: item.title || 'No title',
        link: item.link || '',
        contentSnippet: item.contentSnippet || item.content || null,
        pubDate: item.pubDate || item.isoDate || null,
        source
      };
    });
  } catch (error: any) {
    console.error(`[NewsService] ❌ RSS fetch error:`, error?.message || error);
    return [];
  }
}

export async function getInsightsByMode(
  ticker: string,
  mode: SearchMode,
  language: 'ko' | 'en' = 'en',
  limit: number = 5
): Promise<InsightCard[]> {
  const cacheKey = getCacheKey(ticker, mode, language);
  
  const cached = getFromCache(cacheKey);
  if (cached) {
    return cached.slice(0, limit);
  }
  
  console.log(`[NewsService] 🔍 Fetching ${mode} insights for ${ticker} (${language})`);
  
  const patterns = QUERY_PATTERNS[mode];
  const allItems: NewsItem[] = [];
  
  const fetchPromises = patterns.map(pattern => {
    const query = `${ticker} ${pattern}`;
    return fetchNewsRSS(query, language, 5);
  });
  
  const results = await Promise.all(fetchPromises);
  
  results.forEach(items => {
    allItems.push(...items);
  });
  
  const uniqueUrls = new Set<string>();
  const uniqueItems = allItems.filter(item => {
    if (uniqueUrls.has(item.link)) return false;
    uniqueUrls.add(item.link);
    return true;
  });
  
  const insights = uniqueItems
    .slice(0, limit * 2)
    .map(item => newsItemToInsightCard(item, mode));
  
  setCache(cacheKey, insights, TTL_CONFIG[mode]);
  
  console.log(`[NewsService] ✅ Fetched ${insights.length} ${mode} insights for ${ticker}`);
  
  return insights.slice(0, limit);
}

export async function getAllModeInsights(
  ticker: string,
  language: 'ko' | 'en' = 'en',
  limitPerMode: number = 3
): Promise<Record<SearchMode, InsightCard[]>> {
  console.log(`[NewsService] 🎯 Fetching all mode insights for ${ticker}`);
  
  const modes: SearchMode[] = ['NEWS', 'FINANCIALS', 'SENTIMENT', 'RISK'];
  
  const results = await Promise.all(
    modes.map(mode => getInsightsByMode(ticker, mode, language, limitPerMode))
  );
  
  const insights: Record<SearchMode, InsightCard[]> = {
    NEWS: results[0],
    FINANCIALS: results[1],
    SENTIMENT: results[2],
    RISK: results[3]
  };
  
  console.log(`[NewsService] ✅ All modes fetched: NEWS(${insights.NEWS.length}), FINANCIALS(${insights.FINANCIALS.length}), SENTIMENT(${insights.SENTIMENT.length}), RISK(${insights.RISK.length})`);
  
  return insights;
}

export async function getRecentNews(ticker: string, limit: number = 10): Promise<NewsItem[]> {
  try {
    const encodedTicker = encodeURIComponent(ticker);
    const rssUrl = `https://news.google.com/rss/search?q=${encodedTicker}&hl=en-US&gl=US&ceid=US:en`;
    
    console.log(`[NewsService] Fetching news for: ${ticker}`);
    
    const feed = await parser.parseURL(rssUrl);
    
    if (!feed.items || feed.items.length === 0) {
      console.log(`[NewsService] No news found for: ${ticker}`);
      return [];
    }

    const newsItems: NewsItem[] = feed.items.slice(0, limit).map(item => {
      let source: string | null = null;
      if (item.title) {
        const sourceMatch = item.title.match(/ - ([^-]+)$/);
        if (sourceMatch) {
          source = sourceMatch[1].trim();
        }
      }
      
      return {
        title: item.title || 'No title',
        link: item.link || '',
        contentSnippet: item.contentSnippet || item.content || null,
        pubDate: item.pubDate || item.isoDate || null,
        source
      };
    });

    console.log(`[NewsService] ✅ Fetched ${newsItems.length} news items for ${ticker}`);
    
    return newsItems;
  } catch (error: any) {
    console.error(`[NewsService] ❌ Error fetching news for ${ticker}:`, error?.message || error);
    return [];
  }
}

export async function getRecentNewsKorean(ticker: string, limit: number = 10): Promise<NewsItem[]> {
  try {
    const encodedTicker = encodeURIComponent(ticker);
    const rssUrl = `https://news.google.com/rss/search?q=${encodedTicker}&hl=ko&gl=KR&ceid=KR:ko`;
    
    console.log(`[NewsService] Fetching Korean news for: ${ticker}`);
    
    const feed = await parser.parseURL(rssUrl);
    
    if (!feed.items || feed.items.length === 0) {
      console.log(`[NewsService] No Korean news found for: ${ticker}`);
      return [];
    }

    const newsItems: NewsItem[] = feed.items.slice(0, limit).map(item => {
      let source: string | null = null;
      if (item.title) {
        const sourceMatch = item.title.match(/ - ([^-]+)$/);
        if (sourceMatch) {
          source = sourceMatch[1].trim();
        }
      }
      
      return {
        title: item.title || 'No title',
        link: item.link || '',
        contentSnippet: item.contentSnippet || item.content || null,
        pubDate: item.pubDate || item.isoDate || null,
        source
      };
    });

    console.log(`[NewsService] ✅ Fetched ${newsItems.length} Korean news items for ${ticker}`);
    
    return newsItems;
  } catch (error: any) {
    console.error(`[NewsService] ❌ Error fetching Korean news for ${ticker}:`, error?.message || error);
    return [];
  }
}

export function formatNewsSummary(news: NewsItem[]): string {
  if (news.length === 0) {
    return '관련 뉴스 없음';
  }
  
  return news
    .slice(0, 5)
    .map((item, i) => {
      const date = item.pubDate ? new Date(item.pubDate).toLocaleDateString('ko-KR') : '';
      const source = item.source ? ` [${item.source}]` : '';
      return `${i + 1}. ${item.title}${source} (${date})`;
    })
    .join('\n');
}
