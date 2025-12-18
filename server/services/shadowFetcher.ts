/**
 * Shadow Source Fetcher v2
 * 커뮤니티/트렌드 기반 소스만 수집 (뉴스 기사 금지)
 * 
 * 지원 소스:
 * - Reddit RSS (.rss 형식)
 * - GitHub Trending
 * - Wikipedia Top Read (지역별)
 */

import Parser from 'rss-parser';

const parser = new Parser({
  timeout: 15000,
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  },
});

export interface ShadowSource {
  title: string;
  url: string;
  region: 'KR' | 'US';
  sourceProvider: 'reddit' | 'github_trending' | 'wikipedia_top';
  pubDate?: string;
}

// Reddit RSS feeds (더 많은 서브레딧 추가)
const REDDIT_SUBREDDITS: Record<string, string[]> = {
  KR: ['korea', 'hanguk', 'kpop', 'kdrama', 'Korean'],
  US: ['wallstreetbets', 'technology', 'stocks', 'news', 'worldnews', 'CryptoCurrency'],
};

// Wikipedia Top Read API endpoints
const WIKIPEDIA_API: Record<string, string> = {
  KR: 'https://wikimedia.org/api/rest_v1/metrics/pageviews/top/ko.wikipedia/all-access',
  US: 'https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access',
};

/**
 * Reddit RSS 피드에서 소스 수집
 * .rss 형식 사용 (JSON API보다 안정적)
 */
export async function fetchRedditSources(region: 'KR' | 'US' = 'KR'): Promise<ShadowSource[]> {
  const subreddits = REDDIT_SUBREDDITS[region] || [];
  const sources: ShadowSource[] = [];
  
  for (const subreddit of subreddits) {
    try {
      // RSS 형식 사용 (더 안정적)
      const rssUrl = `https://www.reddit.com/r/${subreddit}/hot/.rss`;
      const feed = await parser.parseURL(rssUrl);
      
      for (const item of (feed.items || []).slice(0, 8)) {
        const title = item.title?.trim();
        const link = item.link?.trim();
        
        if (!title || !link) continue;
        
        // NSFW 필터링 (제목 기반)
        if (/nsfw|porn|xxx|adult/i.test(title)) continue;
        
        sources.push({
          title,
          url: link,
          region,
          sourceProvider: 'reddit',
          pubDate: item.pubDate,
        });
      }
      
      console.log(`[ShadowFetcher] Reddit r/${subreddit}: ${(feed.items || []).length} items`);
    } catch (error) {
      console.warn(`[ShadowFetcher] Reddit r/${subreddit} RSS error:`, (error as Error).message);
      
      // RSS 실패 시 JSON API 폴백
      try {
        const response = await fetch(
          `https://www.reddit.com/r/${subreddit}/hot.json?limit=10`,
          {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            },
          }
        );

        if (response.ok) {
          const data = await response.json();
          const posts = data?.data?.children || [];

          for (const post of posts) {
            const postData = post?.data;
            if (!postData) continue;

            const title = postData.title?.trim();
            const permalink = `https://www.reddit.com${postData.permalink}`;

            if (!title || postData.stickied || postData.over_18) continue;

            sources.push({
              title,
              url: permalink,
              region,
              sourceProvider: 'reddit',
              pubDate: new Date(postData.created_utc * 1000).toISOString(),
            });
          }
          console.log(`[ShadowFetcher] Reddit r/${subreddit} JSON fallback: ${posts.length} items`);
        }
      } catch (jsonError) {
        console.warn(`[ShadowFetcher] Reddit r/${subreddit} JSON also failed`);
      }
    }
  }

  console.log(`[ShadowFetcher] Reddit ${region} total: ${sources.length} items`);
  return sources;
}

/**
 * GitHub Trending 페이지에서 소스 수집
 * HTML 파싱 없이 GitHub RSS 사용
 */
export async function fetchGitHubTrending(): Promise<ShadowSource[]> {
  const sources: ShadowSource[] = [];
  
  try {
    // GitHub의 공식 trending은 RSS가 없으므로 대안 사용
    // GitHub blog RSS (tech trends 관련)
    const rssUrl = 'https://github.blog/feed/';
    const feed = await parser.parseURL(rssUrl);
    
    for (const item of (feed.items || []).slice(0, 10)) {
      const title = item.title?.trim();
      const link = item.link?.trim();
      
      if (!title || !link) continue;
      
      sources.push({
        title,
        url: link,
        region: 'US',
        sourceProvider: 'github_trending',
        pubDate: item.pubDate,
      });
    }
    
    console.log(`[ShadowFetcher] GitHub Blog: ${sources.length} items`);
  } catch (error) {
    console.warn(`[ShadowFetcher] GitHub Blog error:`, (error as Error).message);
  }
  
  return sources;
}

/**
 * Wikipedia Top Read (가장 많이 읽힌 문서)
 * 지역별 트렌드 파악에 유용
 */
export async function fetchWikipediaTopRead(region: 'KR' | 'US' = 'KR'): Promise<ShadowSource[]> {
  const sources: ShadowSource[] = [];
  
  try {
    // 어제 날짜 계산 (Wikipedia API는 당일 데이터 없음)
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
    
    // 상위 15개만 (특수 페이지 제외)
    const filtered = articles
      .filter((a: any) => !a.article.startsWith('Special:') && !a.article.startsWith('Main_Page'))
      .slice(0, 15);
    
    for (const article of filtered) {
      const title = article.article.replace(/_/g, ' ');
      const wikiUrl = `https://${wikiLang}.wikipedia.org/wiki/${encodeURIComponent(article.article)}`;
      
      sources.push({
        title,
        url: wikiUrl,
        region,
        sourceProvider: 'wikipedia_top',
        pubDate: new Date().toISOString(),
      });
    }
    
    console.log(`[ShadowFetcher] Wikipedia Top ${region}: ${sources.length} items`);
  } catch (error) {
    console.warn(`[ShadowFetcher] Wikipedia ${region} error:`, (error as Error).message);
  }
  
  return sources;
}

/**
 * 모든 Shadow 소스 수집 (뉴스 기사 제외)
 */
export async function fetchAllShadowSources(region: 'KR' | 'US' = 'KR'): Promise<ShadowSource[]> {
  const [redditSources, wikiSources, githubSources] = await Promise.all([
    fetchRedditSources(region),
    fetchWikipediaTopRead(region),
    region === 'US' ? fetchGitHubTrending() : Promise.resolve([]),
  ]);

  const combined = [...redditSources, ...wikiSources, ...githubSources];
  console.log(`[ShadowFetcher] Total ${region}: ${combined.length} sources (Reddit: ${redditSources.length}, Wiki: ${wikiSources.length}, GitHub: ${githubSources.length})`);
  
  return combined;
}
