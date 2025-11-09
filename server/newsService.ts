import Parser from 'rss-parser';
import type { IStorage } from './storage';
import type { InsertNewsArticle, NewsArticle } from '@shared/schema';

// RSS 피드 리스트 (한국 주요 언론사)
const RSS_FEEDS = [
  { url: 'https://www.yonhapnewstv.co.kr/category/news/politics/feed/', category: 'politics', source: '연합뉴스TV' },
  { url: 'https://www.yonhapnewstv.co.kr/category/news/economy/feed/', category: 'economy', source: '연합뉴스TV' },
  { url: 'https://www.yonhapnewstv.co.kr/category/news/international/feed/', category: 'international', source: '연합뉴스TV' },
  { url: 'https://www.yonhapnewstv.co.kr/category/news/tech/feed/', category: 'technology', source: '연합뉴스TV' },
  { url: 'https://www.yonhapnewstv.co.kr/category/news/society/feed/', category: 'society', source: '연합뉴스TV' },
];

interface NewsItem {
  title: string;
  content: string;
  summary?: string;
  source: string;
  sourceUrl: string;
  category: string;
  publishedAt: Date;
}

export class NewsService {
  private parser: Parser;
  private storage: IStorage;

  constructor(storage: IStorage) {
    this.parser = new Parser({
      customFields: {
        item: ['content:encoded', 'description']
      }
    });
    this.storage = storage;
  }

  /**
   * RSS 피드에서 뉴스 수집 및 DB 저장
   */
  async fetchAndStoreRSSFeeds(): Promise<number> {
    let totalSaved = 0;

    for (const feed of RSS_FEEDS) {
      try {
        console.log(`[📰 RSS] Fetching ${feed.source} (${feed.category})...`);
        const parsed = await this.parser.parseURL(feed.url);

        for (const item of parsed.items.slice(0, 10)) { // 각 피드에서 최신 10개만
          if (!item.title || !item.link) continue;

          // 중복 체크 (sourceUrl로 확인)
          const existing = await this.storage.searchNewsArticles(item.link, undefined, 1);
          if (existing.length > 0) {
            console.log(`[📰 RSS] 중복 스킵: ${item.title}`);
            continue;
          }

          const content = (item['content:encoded'] as string) || item.contentSnippet || item.description || '';
          const summary = item.contentSnippet || content.substring(0, 200);

          const newsArticle: InsertNewsArticle = {
            title: item.title,
            content: content,
            summary: summary,
            source: feed.source,
            sourceUrl: item.link,
            category: feed.category,
            publishedAt: item.pubDate ? new Date(item.pubDate) : new Date(),
            metadata: {
              author: item.creator || item.author,
              guid: item.guid,
            }
          };

          await this.storage.createNewsArticle(newsArticle);
          totalSaved++;
          console.log(`[✅ RSS] 저장 완료: ${item.title}`);
        }
      } catch (error) {
        console.error(`[❌ RSS] ${feed.source} 피드 오류:`, error);
      }
    }

    console.log(`[📰 RSS] 총 ${totalSaved}개 뉴스 저장 완료`);
    return totalSaved;
  }

  /**
   * 질문 유형 판단: 실시간 검색이 필요한지 여부
   * - 실시간 키워드: "지금", "현재", "오늘", "최근", "방금", "실시간"
   * - 일반 키워드: "~에 대해", "~이란", "~분석", "~의견"
   */
  isRealTimeQuery(userMessage: string): boolean {
    const realTimeKeywords = ['지금', '현재', '오늘', '최근', '방금', '실시간', '지금까지', '현재까지', '최신'];
    return realTimeKeywords.some(keyword => userMessage.includes(keyword));
  }

  /**
   * Hybrid 뉴스 검색: 실시간 vs 저장된 DB
   * @param query 검색 쿼리
   * @param userMessage 사용자 메시지 (실시간 판단용)
   * @param limit 결과 개수
   * @returns 뉴스 리스트
   */
  async searchNews(query: string, userMessage: string, limit: number = 5): Promise<NewsArticle[]> {
    const isRealTime = this.isRealTimeQuery(userMessage);

    if (isRealTime) {
      console.log(`[🔍 뉴스] 실시간 웹 검색 모드: "${query}"`);
      // 실시간 웹 검색 시도
      try {
        const webResults = await this.performWebSearch(query, limit);
        if (webResults.length > 0) {
          console.log(`[✅ 웹 검색] ${webResults.length}개 실시간 뉴스 발견`);
          return webResults;
        }
      } catch (error) {
        console.error(`[❌ 웹 검색] 실패, DB로 폴백:`, error);
      }
      // 웹 검색 실패 시 DB 폴백
      return await this.storage.searchNewsArticles(query, undefined, limit);
    } else {
      console.log(`[📚 뉴스] DB 검색 모드: "${query}"`);
      return await this.storage.searchNewsArticles(query, undefined, limit);
    }
  }
  
  /**
   * 실시간 웹 검색 (Replit web_search 사용)
   */
  private async performWebSearch(query: string, limit: number): Promise<NewsArticle[]> {
    // 뉴스 전용 검색 쿼리 생성
    const newsQuery = `${query} 뉴스 최신 소식`;
    
    // Replit web_search는 직접 사용할 수 없으므로 빈 배열 반환
    // (실제 웹 검색은 agentOrchestrator에서 web_search 도구 사용)
    console.log(`[🌐 웹 검색] 쿼리: "${newsQuery}" (실제 구현 필요)`);
    return [];
  }

  /**
   * 카테고리별 최신 뉴스 가져오기
   */
  async getNewsByCategory(category: string, limit: number = 10): Promise<NewsArticle[]> {
    return await this.storage.getNewsArticlesByCategory(category, limit);
  }

  /**
   * 오래된 뉴스 정리 (30일 이상)
   */
  async cleanupOldNews(daysToKeep: number = 30): Promise<number> {
    const deleted = await this.storage.deleteOldNewsArticles(daysToKeep);
    console.log(`[🗑️ 뉴스] ${daysToKeep}일 이상 된 뉴스 ${deleted}개 삭제 완료`);
    return deleted;
  }
}

// 싱글톤 인스턴스 (storage는 나중에 주입)
let newsServiceInstance: NewsService | null = null;

export function initNewsService(storage: IStorage): NewsService {
  if (!newsServiceInstance) {
    newsServiceInstance = new NewsService(storage);
  }
  return newsServiceInstance;
}

export function getNewsService(): NewsService {
  if (!newsServiceInstance) {
    throw new Error('NewsService not initialized. Call initNewsService() first.');
  }
  return newsServiceInstance;
}
