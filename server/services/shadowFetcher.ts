/**
 * Shadow Source Fetcher
 * Google Trends RSS와 Reddit에서 커뮤니티 "떡밥" 소스를 수집
 */

import Parser from 'rss-parser';

const parser = new Parser({
  timeout: 10000,
  headers: {
    'User-Agent': 'Mozilla/5.0 (compatible; ShadowFetcher/1.0)',
  },
});

export interface ShadowSource {
  title: string;
  url: string;
  region: 'KR' | 'US';
  sourceProvider: 'google_trends' | 'reddit';
  pubDate?: string;
}

const GOOGLE_TRENDS_RSS: Record<string, string> = {
  KR: 'https://trends.google.com/trends/trendingsearches/daily/rss?geo=KR',
  US: 'https://trends.google.com/trends/trendingsearches/daily/rss?geo=US',
};

const REDDIT_SUBREDDITS: Record<string, string[]> = {
  KR: ['korea', 'hanguk', 'kpop'],
  US: ['news', 'technology', 'stocks'],
};

export async function fetchGoogleTrendsSources(region: 'KR' | 'US' = 'KR'): Promise<ShadowSource[]> {
  const url = GOOGLE_TRENDS_RSS[region];
  if (!url) return [];

  try {
    const feed = await parser.parseURL(url);
    const sources: ShadowSource[] = [];

    for (const item of (feed.items || []).slice(0, 20)) {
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

    console.log(`[ShadowFetcher] Google Trends ${region}: ${sources.length} items`);
    return sources;
  } catch (error) {
    console.error(`[ShadowFetcher] Google Trends ${region} error:`, error);
    return [];
  }
}

export async function fetchRedditSources(region: 'KR' | 'US' = 'KR'): Promise<ShadowSource[]> {
  const subreddits = REDDIT_SUBREDDITS[region] || [];
  const sources: ShadowSource[] = [];

  for (const subreddit of subreddits) {
    try {
      const response = await fetch(
        `https://www.reddit.com/r/${subreddit}/hot.json?limit=10`,
        {
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; ShadowFetcher/1.0)',
          },
        }
      );

      if (!response.ok) continue;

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
    } catch (error) {
      console.warn(`[ShadowFetcher] Reddit r/${subreddit} error:`, error);
    }
  }

  console.log(`[ShadowFetcher] Reddit ${region}: ${sources.length} items`);
  return sources;
}

export async function fetchAllShadowSources(region: 'KR' | 'US' = 'KR'): Promise<ShadowSource[]> {
  const [trendsSources, redditSources] = await Promise.all([
    fetchGoogleTrendsSources(region),
    fetchRedditSources(region),
  ]);

  const combined = [...trendsSources, ...redditSources];
  console.log(`[ShadowFetcher] Total ${region}: ${combined.length} sources`);
  
  return combined;
}
