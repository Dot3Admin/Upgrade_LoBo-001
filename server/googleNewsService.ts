import { GoogleGenerativeAI } from '@google/generative-ai';
import { db } from './db';
import { newsCache as newsCacheTable, newsCacheMeta } from '../shared/schema';
import { eq } from 'drizzle-orm';

// Google News RSS 피드 URL (카테고리별) - 한국어 뉴스
// 참고: https://news.google.com/rss/headlines/section/topic/{TOPIC}?hl=ko&gl=KR&ceid=KR:ko
const NEWS_FEEDS: Record<string, string> = {
  home: 'https://news.google.com/rss?hl=ko&gl=KR&ceid=KR:ko',
  recommended: 'https://news.google.com/rss/headlines/section/topic/SCIENCE?hl=ko&gl=KR&ceid=KR:ko',
  korea: 'https://news.google.com/rss/search?q=South+Korea+politics+society&hl=ko&gl=KR&ceid=KR:ko', // 대한민국 정치/사회
  world: 'https://news.google.com/rss/headlines/section/topic/WORLD?hl=ko&gl=KR&ceid=KR:ko',
  business: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=ko&gl=KR&ceid=KR:ko',
  technology: 'https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=ko&gl=KR&ceid=KR:ko',
  entertainment: 'https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=ko&gl=KR&ceid=KR:ko',
  sports: 'https://news.google.com/rss/headlines/section/topic/SPORTS?hl=ko&gl=KR&ceid=KR:ko',
  health: 'https://news.google.com/rss/headlines/section/topic/HEALTH?hl=ko&gl=KR&ceid=KR:ko'
};

// 🌍 국제 뉴스 섹션 이름 (언어별)
const INTERNATIONAL_SECTION_NAMES: Record<string, Record<string, string>> = {
  en: {
    home: 'Home',
    recommended: 'Recommended',
    nation: 'Nation',
    world: 'World',
    business: 'Business',
    technology: 'Technology',
    entertainment: 'Entertainment',
    sports: 'Sports',
    health: 'Health'
  },
  ja: {
    home: 'ホーム',
    recommended: 'おすすめ',
    nation: '日本',
    world: '世界',
    business: 'ビジネス',
    technology: 'テクノロジー',
    entertainment: 'エンタメ',
    sports: 'スポーツ',
    health: '健康'
  },
  zh: {
    home: '首页',
    recommended: '推荐',
    nation: '国内',
    world: '国际',
    business: '财经',
    technology: '科技',
    entertainment: '娱乐',
    sports: '体育',
    health: '健康'
  }
};

// 캐시 초기화 완료 플래그
let cacheInitialized = false;
let cacheInitializationPromise: Promise<void> | null = null;

// 백그라운드 업데이트 진행 중 플래그 (Stale-While-Revalidate)
let isBackgroundUpdating = false;

// 백그라운드 업데이트 상태 확인
export function isUpdating(): boolean {
  return isBackgroundUpdating;
}

// 섹션 이름 (한글)
export const SECTION_NAMES: Record<string, string> = {
  home: '홈',
  recommended: '추천',
  korea: '대한민국',
  world: '세계',
  business: '비즈니스',
  technology: '과학&기술',
  entertainment: '엔터테인먼트',
  sports: '스포츠',
  health: '건강'
};

export interface NewsItem {
  id: string;
  title: string;  // 원본 RSS 제목
  transformedTitle?: string;  // AI가 재작성한 VERDICT 스타일 제목
  verdictQuestion: string;  // VERDICT용 질문 형식
  source: string;
  link: string;
  pubDate: string;
  section: string;
  titleType?: 'conflict' | 'insight';  // 콘텐츠 유형 (기본: insight)
  sideA?: string;  // conflict 타입일 때 Side A 레이블
  sideB?: string;  // conflict 타입일 때 Side B 레이블
  insightContext?: string;  // insight 타입일 때 배경 설명
}

export interface CachedNews {
  items: NewsItem[];
  lastUpdated: string;
  nextUpdate: string;
}

// 캐시 저장소
const newsCache: Record<string, CachedNews> = {};
let lastFetchTime: number = 0;

/**
 * 뉴스 제목에서 언론사명 제거
 * RSS source 필드와 비교하여 확실한 언론사명만 제거
 * 
 * @param rawTitle 원본 제목 (예: "제목 - 경향신문")
 * @param source RSS source 필드 (예: "경향신문")
 */
function cleanNewsTitle(rawTitle: string, source?: string): string {
  if (!rawTitle) return '';
  
  let cleaned = rawTitle.trim();
  
  // source가 없으면 원본 그대로 반환 (안전 우선)
  if (!source || source.length === 0) {
    return cleaned;
  }
  
  const sourceLower = source.toLowerCase().trim();
  const delimiters = [' - ', ' – ', ' — ', ' | ', ' · ', ' / '];
  
  for (const delimiter of delimiters) {
    const lastIndex = cleaned.lastIndexOf(delimiter);
    
    if (lastIndex > 0) {
      const content = cleaned.substring(0, lastIndex).trim();
      const suffix = cleaned.substring(lastIndex + delimiter.length).trim();
      const suffixLower = suffix.toLowerCase();
      
      // source 필드와 일치하거나 포함 관계인 경우만 제거
      // 예: source="경향신문", suffix="경향신문" 또는 "경향신" (잘린 경우)
      const isMatchingSource = 
        suffixLower === sourceLower ||                    // 완전 일치
        sourceLower.startsWith(suffixLower) ||            // suffix가 source의 앞부분
        suffixLower.startsWith(sourceLower) ||            // source가 suffix의 앞부분
        (suffix.length >= 2 && sourceLower.includes(suffixLower)); // source에 suffix 포함
      
      if (isMatchingSource && content.length >= 5) {
        cleaned = content;
        break;
      }
    }
  }
  
  // 끝에 남은 특수문자 정리
  cleaned = cleaned.replace(/[\s\-–—|·/]+$/, '').trim();
  
  return cleaned || rawTitle.trim();
}

// RSS XML 파싱 (간단한 정규식 사용)
function parseRSSXML(xml: string): { title: string; link: string; pubDate: string; source: string }[] {
  const items: { title: string; link: string; pubDate: string; source: string }[] = [];
  
  // <item> 블록 추출
  const itemMatches = xml.match(/<item>([\s\S]*?)<\/item>/g);
  if (!itemMatches) return items;
  
  for (const itemXml of itemMatches.slice(0, 20)) { // 최대 20개
    const titleMatch = itemXml.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>|<title>(.*?)<\/title>/);
    const linkMatch = itemXml.match(/<link>(.*?)<\/link>/);
    const pubDateMatch = itemXml.match(/<pubDate>(.*?)<\/pubDate>/);
    const sourceMatch = itemXml.match(/<source.*?>(.*?)<\/source>/);
    
    const rawTitle = titleMatch ? (titleMatch[1] || titleMatch[2] || '').trim() : '';
    const link = linkMatch ? linkMatch[1].trim() : '';
    const pubDate = pubDateMatch ? pubDateMatch[1].trim() : '';
    const source = sourceMatch ? sourceMatch[1].trim() : '뉴스';
    const title = cleanNewsTitle(rawTitle, source); // source와 비교하여 언론사명 제거
    
    if (title && link) {
      items.push({ title, link, pubDate, source });
    }
  }
  
  return items;
}

// 뉴스 분류 결과 인터페이스
interface VerdictMetadata {
  transformedTitle: string; // AI가 재작성한 VERDICT 스타일 제목
  verdictQuestion: string;
  titleType: 'conflict' | 'insight';
  sideA?: string;
  sideB?: string;
  insightContext?: string;
}

// 뉴스 제목을 VERDICT 메타데이터로 변환 (통합된 분류 + 질문 생성)
async function enrichNewsWithVerdictMetadata(title: string): Promise<VerdictMetadata> {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
  // 제목에서 출처 제거 (- 뒤의 언론사명)
  const cleanTitle = title.replace(/\s*-\s*[^-]+$/, '').trim();
  
  if (!apiKey) {
    // API 키 없으면 기본값 반환
    return {
      transformedTitle: cleanTitle,
      verdictQuestion: `${cleanTitle}라는 소식이야. 이 상황에서 당사자들은 어떻게 생각할까?`,
      titleType: 'insight',
      insightContext: cleanTitle
    };
  }
  
  const models = ['gemini-2.0-flash-lite', 'gemini-1.5-flash'];
  
  for (const modelName of models) {
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: modelName });
      
      const prompt = `당신은 'VERDICT'라는 토론 인텔리전스 플랫폼의 편집장입니다.
뉴스 헤드라인을 분석하여 **클릭을 유발하는 VERDICT 스타일 제목**과 **토론용 질문**을 작성해주세요.

## 원본 뉴스 헤드라인:
"${title}"

## 🎯 핵심 미션: Dynamic Title Strategy
원본 제목을 그대로 사용하지 마세요. 완전히 새로 작성하세요.

### 분류 기준:
1. **conflict** (논쟁형): 명확히 대립하는 두 세력/관점이 있는 경우
2. **insight** (인사이트형): 트렌드, 이슈, 사건 보도로 명확한 대립 구도가 없는 경우

### transformedTitle 작성 규칙:

**[Conflict 타입인 경우]**
- 형식: "[Side A] vs [Side B]: [핵심 질문]?"
- 예시:
  - "정부 vs 의사: 의대 증원, 정말 필요한가?"
  - "쿠팡 vs 공정위: 독점 논란, 누가 옳은가?"
  - "윤석열 vs 이재명: 대선주자 지지율 역전?"

**[Insight 타입인 경우]**
- 형식: "[핵심 키워드]: [원인/영향에 대한 통찰 질문]?"
- 예시:
  - "엔비디아 폭락: AI 버블 붕괴의 시작인가?"
  - "삼성 AI연구소: 30대 상무가 이끄는 반격"
  - "수능 역대급 불수능: 왜 이렇게 어려워졌나?"

### verdictQuestion 작성 규칙 (챗봇 질문):
- 구체적인 사실 포함 (숫자, 이름, 날짜)
- 자연스러운 대화체
- 당사자 관점 언급

## 출력 형식 (JSON만):
{
  "titleType": "conflict" 또는 "insight",
  "transformedTitle": "VERDICT 스타일로 재작성한 제목 (25자 내외)",
  "verdictQuestion": "맥락이 포함된 자연스러운 한국어 질문 (80자 내외)",
  "sideA": "conflict일 때만: 첫 번째 당사자",
  "sideB": "conflict일 때만: 두 번째 당사자",
  "insightContext": "insight일 때만: 핵심 사실 요약"
}

## 주의사항:
- 원본 제목을 그대로 쓰면 안 됩니다. 반드시 재작성하세요.
- 도발적이고 클릭을 유발하는 톤 (Click-worthy)
- 한국어로 작성
- JSON만 출력`;

      const result = await model.generateContent(prompt);
      const responseText = result.response.text().trim();
      
      // JSON 파싱
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          transformedTitle: parsed.transformedTitle || cleanTitle,
          verdictQuestion: parsed.verdictQuestion || `${cleanTitle}에 대해 어떻게 생각하시나요?`,
          titleType: parsed.titleType === 'conflict' ? 'conflict' : 'insight',
          sideA: parsed.titleType === 'conflict' ? parsed.sideA : undefined,
          sideB: parsed.titleType === 'conflict' ? parsed.sideB : undefined,
          insightContext: parsed.titleType === 'insight' ? parsed.insightContext : undefined
        };
      }
      
      // JSON 파싱 실패 시 기본값
      return {
        transformedTitle: cleanTitle,
        verdictQuestion: `${cleanTitle}에 대해 당사자들은 어떤 입장일까요?`,
        titleType: 'insight',
        insightContext: cleanTitle
      };
      
    } catch (error: any) {
      // 429 에러 (Rate limit)인 경우 다음 모델로 폴백
      if (error?.status === 429 || error?.message?.includes('429') || error?.message?.includes('quota')) {
        console.log(`[GoogleNews] ${modelName} rate limited, trying fallback...`);
        continue;
      }
      console.error(`[GoogleNews] ${modelName} 분류 실패:`, error);
      // 다른 에러는 다음 모델로 시도
      continue;
    }
  }
  
  // 모든 모델 실패 시 기본값
  console.log('[GoogleNews] All models failed, using default metadata');
  return {
    transformedTitle: cleanTitle,
    verdictQuestion: `${cleanTitle}에 대해 당사자들은 어떤 입장일까요?`,
    titleType: 'insight',
    insightContext: cleanTitle
  };
}

// 기존 transformToVerdictQuestion은 하위 호환성을 위해 유지 (enrichNewsWithVerdictMetadata 래핑)
async function transformToVerdictQuestion(title: string): Promise<string> {
  const metadata = await enrichNewsWithVerdictMetadata(title);
  return metadata.verdictQuestion;
}

// 특정 섹션의 뉴스 가져오기 (LLM 변환 없이 빠르게)
async function fetchNewsForSection(section: string, skipLLM: boolean = false): Promise<NewsItem[]> {
  const feedUrl = NEWS_FEEDS[section];
  if (!feedUrl) {
    console.error(`[GoogleNews] Unknown section: ${section}`);
    return [];
  }
  
  try {
    console.log(`[GoogleNews] Fetching ${section} from: ${feedUrl}`);
    
    // AbortController로 30초 타임아웃 설정
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);
    
    const response = await fetch(feedUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/rss+xml, application/xml, text/xml, */*',
        'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7'
      },
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      console.error(`[GoogleNews] HTTP error for ${section}: ${response.status}`);
      throw new Error(`HTTP ${response.status}`);
    }
    
    const xml = await response.text();
    console.log(`[GoogleNews] ${section} XML length: ${xml.length}, contains items: ${xml.includes('<item>')}`);
    const rawItems = parseRSSXML(xml);
    console.log(`[GoogleNews] ${section} parsed ${rawItems.length} raw items`);
    
    // 빠른 초기화 모드: LLM 변환 없이 기본 질문 형식 사용
    if (skipLLM) {
      const items = rawItems.slice(0, 15).map((item, idx) => {
        // 제목에서 출처 제거 (- 뒤의 언론사명)
        const cleanTitle = item.title.replace(/\s*-\s*[^-]+$/, '').trim();
        return {
          id: `${section}-${idx}-${Date.now()}`,
          title: item.title,
          transformedTitle: cleanTitle, // 빠른 모드에서는 clean된 원본 제목 사용
          verdictQuestion: `${cleanTitle}라는 소식이야. 이 상황에서 당사자들은 어떻게 생각할까?`,
          source: item.source,
          link: item.link,
          pubDate: item.pubDate,
          section,
          titleType: 'insight' as const,
          insightContext: cleanTitle
        };
      });
      console.log(`[GoogleNews] Fast-fetched ${items.length} items for ${section}`);
      return items;
    }
    
    // LLM으로 분류 및 질문 변환 (병렬 처리, 최대 15개)
    const items: NewsItem[] = [];
    const batchSize = 5;
    
    for (let i = 0; i < Math.min(rawItems.length, 15); i += batchSize) {
      const batch = rawItems.slice(i, i + batchSize);
      const transformedBatch = await Promise.all(
        batch.map(async (item, idx) => {
          const metadata = await enrichNewsWithVerdictMetadata(item.title);
          return {
            id: `${section}-${i + idx}-${Date.now()}`,
            title: item.title,
            transformedTitle: metadata.transformedTitle,
            verdictQuestion: metadata.verdictQuestion,
            source: item.source,
            link: item.link,
            pubDate: item.pubDate,
            section,
            titleType: metadata.titleType,
            sideA: metadata.sideA,
            sideB: metadata.sideB,
            insightContext: metadata.insightContext
          };
        })
      );
      items.push(...transformedBatch);
    }
    
    console.log(`[GoogleNews] Fetched ${items.length} items for ${section}`);
    return items;
  } catch (error) {
    console.error(`[GoogleNews] Failed to fetch ${section}:`, error);
    return [];
  }
}

// 다음 업데이트 시간 계산 (KST 기준 오전 9시 또는 오후 7시)
function getNextUpdateTime(): Date {
  const now = new Date();
  const kstOffset = 9 * 60; // KST = UTC+9
  const utcNow = now.getTime() + (now.getTimezoneOffset() * 60000);
  const kstNow = new Date(utcNow + (kstOffset * 60000));
  
  const kstHour = kstNow.getHours();
  const kstDate = new Date(kstNow);
  
  // 오전 9시와 오후 7시 중 다음 시간 찾기
  if (kstHour < 9) {
    // 오늘 오전 9시
    kstDate.setHours(9, 0, 0, 0);
  } else if (kstHour < 19) {
    // 오늘 오후 7시
    kstDate.setHours(19, 0, 0, 0);
  } else {
    // 내일 오전 9시
    kstDate.setDate(kstDate.getDate() + 1);
    kstDate.setHours(9, 0, 0, 0);
  }
  
  // KST를 UTC로 변환
  return new Date(kstDate.getTime() - (kstOffset * 60000));
}

// 마지막 업데이트 이후 예정된 업데이트 시간(9시/19시)을 지났는지 확인
function hasPassedScheduledTime(lastFetch: number): boolean {
  const now = Date.now();
  
  // 현재 시간을 KST로 변환하여 오늘 날짜 파악
  const KST_OFFSET = 9 * 60 * 60 * 1000; // 9시간 in ms
  const kstNow = new Date(now + KST_OFFSET);
  
  // KST 기준 오늘 자정 (UTC 타임스탬프)
  // 예: KST 2025-12-05 22:33 → KST 자정 = 2025-12-05 00:00 KST = 2025-12-04 15:00 UTC
  const kstMidnightUTC = Date.UTC(
    kstNow.getUTCFullYear(),
    kstNow.getUTCMonth(),
    kstNow.getUTCDate()
  ) - KST_OFFSET;
  
  // 예정된 업데이트 시간들 (UTC 타임스탬프)
  const today9amKST = kstMidnightUTC + (9 * 60 * 60 * 1000);   // 오늘 KST 9시
  const today7pmKST = kstMidnightUTC + (19 * 60 * 60 * 1000);  // 오늘 KST 19시
  const yesterday7pmKST = today7pmKST - (24 * 60 * 60 * 1000); // 어제 KST 19시
  
  const scheduledTimes = [yesterday7pmKST, today9amKST, today7pmKST];
  
  for (const scheduled of scheduledTimes) {
    // 예정 시간이 마지막 업데이트 이후이고, 현재 시간 이전(또는 같음)이면 업데이트 필요
    if (scheduled > lastFetch && scheduled <= now) {
      const kstHour = new Date(scheduled + KST_OFFSET).getUTCHours();
      console.log(`[GoogleNews] Scheduled update time passed: KST ${kstHour}:00`);
      return true;
    }
  }
  
  return false;
}

// 업데이트가 필요한지 확인
function shouldUpdate(): boolean {
  const now = Date.now();
  
  // 캐시가 없으면 업데이트 필요
  if (Object.keys(newsCache).length === 0) {
    console.log('[GoogleNews] Cache empty, update needed');
    return true;
  }
  
  // 마지막 업데이트 이후 예정된 시간(9시/19시)을 지났으면 업데이트
  if (hasPassedScheduledTime(lastFetchTime)) {
    return true;
  }
  
  // 12시간 failsafe
  if (now - lastFetchTime > 12 * 60 * 60 * 1000) {
    console.log('[GoogleNews] 12-hour failsafe triggered');
    return true;
  }
  
  return false;
}

// 스냅샷 반환: 현재 캐시의 복사본 (mid-refresh 변경 방지)
function getSnapshotCopy(): Record<string, CachedNews> {
  // JSON 직렬화를 통한 deep copy (HTTP 응답 안전성)
  return JSON.parse(JSON.stringify(newsCache));
}

// 모든 섹션 뉴스 가져오기 (Stale-While-Revalidate 패턴)
export async function getAllNews(forceRefresh: boolean = false, fastMode: boolean = false): Promise<Record<string, CachedNews>> {
  const hasCachedData = Object.keys(newsCache).length > 0;
  
  // 1. 강제 새로고침 요청: 동기적으로 처리 (사용자가 명시적으로 요청한 경우)
  if (forceRefresh) {
    console.log('[GoogleNews] Force refresh requested, fetching synchronously');
    isBackgroundUpdating = true;
    try {
      await fetchAllSectionsInternal(fastMode);
      return getSnapshotCopy();
    } finally {
      isBackgroundUpdating = false;
    }
  }
  
  // 2. 백그라운드 업데이트 중 + 캐시 있음: stale 스냅샷 즉시 반환
  if (isBackgroundUpdating && hasCachedData) {
    console.log('[GoogleNews] Background update in progress, returning stale snapshot');
    return getSnapshotCopy();
  }
  
  // 3. 캐시가 있고 초기화 완료: 스냅샷 반환 + 필요시 백그라운드 갱신 트리거
  if (cacheInitialized && hasCachedData) {
    if (shouldUpdate() && !isBackgroundUpdating) {
      console.log('[GoogleNews] Stale cache, triggering background refresh');
      triggerBackgroundRefresh();
    }
    console.log('[GoogleNews] Returning cached news snapshot');
    return getSnapshotCopy();
  }
  
  // 4. 캐시 없음: 동기적으로 가져오기 (최초 로드)
  console.log('[GoogleNews] No cache available, fetching synchronously');
  isBackgroundUpdating = true;
  try {
    await fetchAllSectionsInternal(fastMode);
    return getSnapshotCopy();
  } finally {
    isBackgroundUpdating = false;
  }
}

// 백그라운드 갱신 트리거 (블로킹 없음)
function triggerBackgroundRefresh(): void {
  if (isBackgroundUpdating) return; // 이미 진행 중이면 스킵
  
  // isBackgroundUpdating를 callback 진입 시점에 설정 (pre-fetch 에러 방지)
  setTimeout(async () => {
    if (isBackgroundUpdating) return; // 다시 체크 (race condition 방지)
    isBackgroundUpdating = true;
    try {
      await fetchAllSectionsInternal(false);
      await saveNewsToDB();
      console.log('[GoogleNews] Background refresh completed');
    } catch (error) {
      console.error('[GoogleNews] Background refresh failed:', error);
    } finally {
      isBackgroundUpdating = false;
    }
  }, 100);
}

// 내부 함수: 모든 섹션 가져오기 (실제 fetch 수행) - Atomic Swap 패턴
async function fetchAllSectionsInternal(fastMode: boolean): Promise<Record<string, CachedNews>> {
  console.log(`[GoogleNews] Fetching all sections... (fastMode: ${fastMode})`);
  
  const sections = Object.keys(NEWS_FEEDS);
  const nextUpdate = getNextUpdateTime();
  const timestamp = new Date().toISOString();
  
  // 임시 버퍼에 새 데이터 수집 (기존 캐시 건드리지 않음)
  const tempBuffer: Record<string, CachedNews> = {};
  
  // 섹션별로 순차 처리 (API 부하 방지)
  for (const section of sections) {
    try {
      // fastMode: LLM 변환 스킵하여 빠르게 캐싱
      const items = await fetchNewsForSection(section, fastMode);
      tempBuffer[section] = {
        items,
        lastUpdated: timestamp,
        nextUpdate: nextUpdate.toISOString()
      };
      
      // 각 섹션 간 300ms 대기 (rate limiting - fast mode에서는 더 빠르게)
      await new Promise(resolve => setTimeout(resolve, fastMode ? 300 : 500));
    } catch (error) {
      console.error(`[GoogleNews] Error fetching ${section}:`, error);
      // 실패한 섹션은 기존 캐시에서 복사 (있으면)
      if (newsCache[section]) {
        tempBuffer[section] = newsCache[section];
      }
    }
  }
  
  // Atomic Swap: 모든 섹션 완료 후 한 번에 교체
  // 최소 1개 이상 섹션이 성공해야 swap
  if (Object.keys(tempBuffer).length > 0) {
    Object.keys(newsCache).forEach(key => delete newsCache[key]);
    Object.assign(newsCache, tempBuffer);
    lastFetchTime = Date.now();
    cacheInitialized = true;
    console.log(`[GoogleNews] Atomic swap completed: ${Object.keys(tempBuffer).length} sections updated`);
  } else {
    console.warn('[GoogleNews] No sections fetched, keeping existing cache');
  }
  
  return newsCache;
}

// 캐시 초기화 상태 확인
export function isCacheReady(): boolean {
  return cacheInitialized;
}

// 캐시 초기화가 완료될 때까지 대기
export async function waitForCacheReady(timeoutMs: number = 60000): Promise<boolean> {
  if (cacheInitialized) return true;
  
  if (cacheInitializationPromise) {
    try {
      await Promise.race([
        cacheInitializationPromise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('Cache init timeout')), timeoutMs))
      ]);
      return cacheInitialized;
    } catch (error) {
      console.error('[GoogleNews] Wait for cache timeout:', error);
      return false;
    }
  }
  
  return false;
}

// 특정 섹션 뉴스만 가져오기
export async function getNewsBySection(section: string): Promise<CachedNews | null> {
  // 캐시에 있으면 반환
  if (newsCache[section] && !shouldUpdate()) {
    return newsCache[section];
  }
  
  // 없으면 해당 섹션만 가져오기
  const items = await fetchNewsForSection(section);
  const nextUpdate = getNextUpdateTime();
  
  newsCache[section] = {
    items,
    lastUpdated: new Date().toISOString(),
    nextUpdate: nextUpdate.toISOString()
  };
  
  return newsCache[section];
}

// 캐시 상태 확인
export function getCacheStatus(): { 
  sections: string[]; 
  lastUpdated: string | null; 
  nextUpdate: string;
  itemCount: number;
} {
  const sections = Object.keys(newsCache);
  const lastUpdated = sections.length > 0 
    ? newsCache[sections[0]]?.lastUpdated 
    : null;
  
  let itemCount = 0;
  for (const section of sections) {
    itemCount += newsCache[section]?.items?.length || 0;
  }
  
  return {
    sections,
    lastUpdated,
    nextUpdate: getNextUpdateTime().toISOString(),
    itemCount
  };
}

// ============================================================================
// DB 저장/로드 함수 - 하이브리드 아키텍처 (DB 영구 저장 + 메모리 캐시)
// ============================================================================

// DB에서 뉴스 캐시 로드 (테이블이 없으면 gracefully fail)
async function loadNewsFromDB(): Promise<boolean> {
  try {
    console.log('[GoogleNews] Loading news cache from DB...');
    const startTime = Date.now();
    
    // 메타 정보 조회 - 데이터가 있는지 확인
    let metaRows;
    let newsRows;
    
    try {
      metaRows = await db.select().from(newsCacheMeta);
    } catch (tableError: any) {
      // 테이블이 없으면 (relation does not exist) 정상적으로 false 반환
      if (tableError?.message?.includes('does not exist') || tableError?.code === '42P01') {
        console.log('[GoogleNews] news_cache_meta table not found, skipping DB load');
        return false;
      }
      throw tableError;
    }
    
    if (metaRows.length === 0) {
      console.log('[GoogleNews] No cache data in DB');
      return false;
    }
    
    try {
      newsRows = await db.select().from(newsCacheTable);
    } catch (tableError: any) {
      if (tableError?.message?.includes('does not exist') || tableError?.code === '42P01') {
        console.log('[GoogleNews] news_cache table not found, skipping DB load');
        return false;
      }
      throw tableError;
    }
    
    if (newsRows.length === 0) {
      console.log('[GoogleNews] No news items in DB');
      return false;
    }
    
    // 메모리 캐시에 로드 (새 필드 포함 + 레거시 데이터 백필)
    const nextUpdate = getNextUpdateTime();
    for (const meta of metaRows) {
      const sectionItems = newsRows
        .filter(row => row.section === meta.section)
        .map(row => {
          const isConflict = row.titleType === 'conflict';
          // 레거시 데이터: transformedTitle 없으면 title에서 언론사 제거한 버전 사용
          const cleanTitle = row.title.replace(/\s*-\s*[^-]+$/, '').trim();
          return {
            id: row.newsId,
            title: row.title,
            transformedTitle: row.transformedTitle || cleanTitle, // 레거시 데이터 백필
            verdictQuestion: row.verdictQuestion,
            source: row.source || '뉴스',
            link: row.link,
            pubDate: row.pubDate || '',
            section: row.section,
            titleType: (row.titleType as 'conflict' | 'insight') || 'insight',
            sideA: isConflict ? (row.sideA || undefined) : undefined,
            sideB: isConflict ? (row.sideB || undefined) : undefined,
            // 레거시 데이터: insightContext 없으면 title로 대체
            insightContext: !isConflict ? (row.insightContext || row.title) : undefined
          };
        });
      
      if (sectionItems.length > 0) {
        newsCache[meta.section] = {
          items: sectionItems,
          lastUpdated: meta.lastUpdated.toISOString(),
          nextUpdate: nextUpdate.toISOString()
        };
      }
    }
    
    const elapsed = Date.now() - startTime;
    console.log(`[GoogleNews] Loaded ${newsRows.length} items from DB in ${elapsed}ms`);
    return Object.keys(newsCache).length > 0;
  } catch (error) {
    console.error('[GoogleNews] Failed to load from DB:', error);
    return false;
  }
}

// DB에 뉴스 캐시 저장 (테이블이 없으면 skip)
async function saveNewsToDB(): Promise<void> {
  try {
    console.log('[GoogleNews] Saving news cache to DB...');
    const startTime = Date.now();
    
    const sections = Object.keys(newsCache);
    if (sections.length === 0) {
      console.log('[GoogleNews] No cache to save');
      return;
    }
    
    // 기존 데이터 삭제 후 새로 삽입 (간단한 전략)
    try {
      await db.delete(newsCacheTable);
      await db.delete(newsCacheMeta);
    } catch (tableError: any) {
      // 테이블이 없으면 저장 skip (프로덕션에서 마이그레이션 전)
      if (tableError?.message?.includes('does not exist') || tableError?.code === '42P01') {
        console.log('[GoogleNews] DB tables not found, skipping save (using memory-only mode)');
        return;
      }
      throw tableError;
    }
    
    // 뉴스 아이템 삽입 (새 필드 포함)
    const allItems: { 
      section: string; 
      newsId: string; 
      title: string; 
      transformedTitle: string | null;
      verdictQuestion: string; 
      source: string | null; 
      link: string; 
      pubDate: string | null;
      titleType: string | null;
      sideA: string | null;
      sideB: string | null;
      insightContext: string | null;
    }[] = [];
    
    for (const section of sections) {
      const cached = newsCache[section];
      if (!cached) continue;
      
      for (const item of cached.items) {
        allItems.push({
          section: item.section,
          newsId: item.id,
          title: item.title,
          transformedTitle: item.transformedTitle || null,
          verdictQuestion: item.verdictQuestion,
          source: item.source,
          link: item.link,
          pubDate: item.pubDate,
          titleType: item.titleType || 'insight',
          sideA: item.sideA || null,
          sideB: item.sideB || null,
          insightContext: item.insightContext || null
        });
      }
      
      // 메타 정보 저장
      await db.insert(newsCacheMeta).values({
        section,
        lastUpdated: new Date(cached.lastUpdated),
        nextUpdate: new Date(cached.nextUpdate),
        itemCount: cached.items.length
      });
    }
    
    // 뉴스 아이템 일괄 삽입
    if (allItems.length > 0) {
      await db.insert(newsCacheTable).values(allItems);
    }
    
    const elapsed = Date.now() - startTime;
    console.log(`[GoogleNews] Saved ${allItems.length} items to DB in ${elapsed}ms`);
  } catch (error) {
    console.error('[GoogleNews] Failed to save to DB:', error);
  }
}

// 서버 시작 시 초기화 (Stale-While-Revalidate: DB 우선 → 백그라운드 RSS 갱신)
export async function initializeNewsCache(): Promise<void> {
  if (cacheInitializationPromise) {
    console.log('[GoogleNews] Cache initialization already in progress, waiting...');
    return cacheInitializationPromise;
  }
  
  console.log('[GoogleNews] Initializing news cache (Stale-While-Revalidate mode)...');
  
  cacheInitializationPromise = (async () => {
    try {
      // 1단계: DB에서 로드 시도 (즉시 사용 가능)
      const loadedFromDB = await loadNewsFromDB();
      
      if (loadedFromDB) {
        cacheInitialized = true;
        lastFetchTime = Date.now();
        console.log('[GoogleNews] News cache loaded from DB (instant ready)');
        
        // 백그라운드에서 RSS 갱신 필요 여부 확인
        if (shouldUpdate()) {
          console.log('[GoogleNews] Scheduling background RSS refresh with LLM...');
          isBackgroundUpdating = true;
          // 비동기로 RSS 갱신 (사용자 대기 없음) - LLM으로 제목 변환
          setTimeout(async () => {
            try {
              await getAllNews(true, false); // fastMode=false로 LLM 제목 변환 활성화
              await saveNewsToDB();
              console.log('[GoogleNews] Background refresh completed with AI titles');
            } catch (error) {
              console.error('[GoogleNews] Background refresh failed:', error);
            } finally {
              isBackgroundUpdating = false;
            }
          }, 1000);
        }
      } else {
        // 2단계: DB에 데이터 없으면 즉시 초기화 완료 표시 후 백그라운드에서 가져오기
        // Stale-While-Revalidate: 빈 상태라도 즉시 반환, 백그라운드에서 로드
        console.log('[GoogleNews] No DB cache, initializing with empty state (background fetch starting)...');
        cacheInitialized = true; // 즉시 초기화 완료 (빈 상태)
        isBackgroundUpdating = true;
        
        // 백그라운드에서 RSS 가져오기 시작 (사용자 대기 없음)
        setTimeout(async () => {
          try {
            console.log('[GoogleNews] Background: Fetching from RSS (fast mode)...');
            await getAllNews(true, true); // 빠른 모드로 가져오기
            await saveNewsToDB();
            console.log('[GoogleNews] Background: Fast news cache saved to DB');
            
            // 추가로 LLM 제목 생성 (더 나은 제목)
            setTimeout(async () => {
              try {
                console.log('[GoogleNews] Background LLM enrichment starting...');
                await getAllNews(true, false); // LLM으로 제목 변환
                await saveNewsToDB();
                console.log('[GoogleNews] AI titles generated and saved to DB');
              } catch (error) {
                console.error('[GoogleNews] Background LLM enrichment failed:', error);
              } finally {
                isBackgroundUpdating = false;
              }
            }, 2000);
          } catch (error) {
            console.error('[GoogleNews] Background fetch failed:', error);
            isBackgroundUpdating = false;
          }
        }, 100); // 빠르게 백그라운드 시작
      }
    } catch (error) {
      console.error('[GoogleNews] Cache initialization failed:', error);
      cacheInitialized = true; // 에러 시에도 초기화 완료 처리 (빈 상태)
      throw error;
    }
  })();
  
  return cacheInitializationPromise;
}

// 🌍 국제 뉴스 가져오기 (실시간, 캐시 없음)
export async function fetchInternationalNews(hl: string, gl: string, ceid: string) {
  const langCode = hl.split('-')[0]; // 'en-US' -> 'en'
  
  // 국제 뉴스용 섹션별 RSS URL 생성 (recommended, nation 포함)
  const sections = ['home', 'recommended', 'nation', 'world', 'business', 'technology', 'entertainment', 'sports', 'health'];
  const sectionTopics: Record<string, string> = {
    home: '',
    recommended: 'SCIENCE',
    nation: 'NATION',
    world: 'WORLD',
    business: 'BUSINESS',
    technology: 'TECHNOLOGY',
    entertainment: 'ENTERTAINMENT',
    sports: 'SPORTS',
    health: 'HEALTH'
  };
  
  const news: Record<string, { items: NewsItem[]; lastUpdated: string }> = {};
  const sectionNames = INTERNATIONAL_SECTION_NAMES[langCode] || INTERNATIONAL_SECTION_NAMES['en'];
  
  console.log(`[GoogleNews] Fetching international news for ${gl} (${hl})`);
  
  // 병렬로 모든 섹션 가져오기
  await Promise.all(sections.map(async (section) => {
    try {
      let url: string;
      if (section === 'home') {
        url = `https://news.google.com/rss?hl=${hl}&gl=${gl}&ceid=${ceid}`;
      } else {
        url = `https://news.google.com/rss/headlines/section/topic/${sectionTopics[section]}?hl=${hl}&gl=${gl}&ceid=${ceid}`;
      }
      
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });
      
      if (!response.ok) {
        console.error(`[GoogleNews] Failed to fetch ${section} for ${gl}: ${response.status}`);
        return;
      }
      
      const xml = await response.text();
      const items = parseRSSXML(xml);
      
      news[section] = {
        items: items.slice(0, 10).map((item, index) => ({
          id: `${section}-${gl}-${index}`,
          title: item.title,
          verdictQuestion: item.title,
          source: item.source,
          link: item.link,
          pubDate: item.pubDate,
          section,
          titleType: 'insight' as const
        })),
        lastUpdated: new Date().toISOString()
      };
    } catch (error) {
      console.error(`[GoogleNews] Error fetching ${section} for ${gl}:`, error);
    }
  }));
  
  console.log(`[GoogleNews] International news fetched for ${gl}: ${Object.keys(news).length} sections`);
  
  return {
    success: true,
    sections: sectionNames,
    news,
    cacheStatus: {
      itemCount: Object.values(news).reduce((acc, s) => acc + s.items.length, 0),
      lastUpdated: new Date().toISOString()
    },
    isUpdating: false
  };
}

