import Parser from 'rss-parser';

const parser = new Parser({
  timeout: 10000,
  headers: {
    'User-Agent': 'Mozilla/5.0 (compatible; NewsBot/1.0)'
  }
});

export interface NewsItem {
  title: string;
  link: string;
  contentSnippet: string | null;
  pubDate: string | null;
  source: string | null;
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
