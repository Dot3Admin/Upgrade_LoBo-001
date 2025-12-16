/**
 * 🌐 Market Watcher Service
 * 
 * 글로벌 시장 실시간 감시 시스템
 * - 4대 지수 (DJI, NASDAQ, S&P500, SOX) 모니터링
 * - 시장 분위기(Mood) 판정
 * - 급등 종목(Top Movers) 감지
 * - 10분 주기 캐싱 (미국 장 시간에만 갱신)
 */

import YahooFinance from 'yahoo-finance2';
import { GoogleGenerativeAI } from '@google/generative-ai';

const yahooFinance = new YahooFinance();

// Gemini AI 초기화 (브리핑 생성용)
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

// 이전 주기의 surgeReason 캐시 (상태 유지 시 재검색 방지)
let previousSurgeReasons: Map<string, { reason: string; status: 'UP' | 'DOWN' }> = new Map();

// 브리핑 캐시 (장 마감 후에도 유지)
let cachedBriefing: { text: string; tickers: string[] } | null = null;

// ═══════════════════════════════════════════════════════════════════════════
// 🎯 인터페이스 정의
// ═══════════════════════════════════════════════════════════════════════════

export type MarketMood = 'VERY_BULL' | 'BULL' | 'BEAR' | 'VERY_BEAR' | 'MIXED';

export interface IndexData {
  symbol: string;
  name: string;
  nameKo: string;
  currentPrice: number | null;
  changePercent: number | null;
  status: 'UP' | 'DOWN' | 'FLAT';
}

export interface TopMover {
  ticker: string;
  name: string;
  changePercent: number;
  currentPrice: number;
  volume: number;
  outperformance: number; // 시장(SPY) 대비 초과 수익률
  surgeReason?: string;   // 급등 원인 (검색으로 채워짐)
}

export interface MarketOverview {
  indices: IndexData[];
  mood: MarketMood;
  summary: string;
  summaryKo: string;
  topMovers: TopMover[];
  spyChangePercent: number | null; // 시장 기준 (S&P 500 ETF)
  lastUpdated: string;
  isMarketOpen: boolean;
  briefing?: string; // AI 생성 시장 브리핑 (장 시간에만 업데이트)
  briefingTickers?: string[]; // 브리핑에서 언급된 종목들
}

// ═══════════════════════════════════════════════════════════════════════════
// 🎯 상수 정의
// ═══════════════════════════════════════════════════════════════════════════

const MAJOR_INDICES = [
  { symbol: '^DJI', name: 'Dow Jones', nameKo: '다우존스' },
  { symbol: '^IXIC', name: 'Nasdaq', nameKo: '나스닥' },
  { symbol: '^GSPC', name: 'S&P 500', nameKo: 'S&P 500' },
  { symbol: '^SOX', name: 'Philadelphia Semiconductor', nameKo: '필라델피아 반도체' },
];

const POPULAR_STOCKS = [
  'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'TSLA', 
  'AMD', 'PLTR', 'COIN', 'AVGO', 'CRM', 'NFLX', 'ORCL'
];

const UPDATE_INTERVAL_MS = 10 * 60 * 1000; // 10분

// ═══════════════════════════════════════════════════════════════════════════
// 🎯 전역 캐시 (In-Memory)
// ═══════════════════════════════════════════════════════════════════════════

let cachedMarketData: MarketOverview | null = null;
let updateTimer: NodeJS.Timeout | null = null;

// ═══════════════════════════════════════════════════════════════════════════
// 🎯 시간 체크 함수 (DST-aware using Intl.DateTimeFormat)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * DST-aware Eastern Time 추출
 * Intl.DateTimeFormat을 사용하여 자동으로 EST/EDT 전환 처리
 */
function getEasternTime(): { hour: number; minute: number; dayOfWeek: number } {
  const now = new Date();
  
  // Intl.DateTimeFormat으로 America/New_York 시간대의 시간 추출
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    hour: 'numeric',
    minute: 'numeric',
    weekday: 'short',
    hour12: false
  });
  
  const parts = formatter.formatToParts(now);
  const hourPart = parts.find(p => p.type === 'hour');
  const minutePart = parts.find(p => p.type === 'minute');
  const weekdayPart = parts.find(p => p.type === 'weekday');
  
  const hour = parseInt(hourPart?.value || '0', 10);
  const minute = parseInt(minutePart?.value || '0', 10);
  
  // weekday를 숫자로 변환 (Sun=0, Mon=1, ..., Sat=6)
  const weekdayMap: Record<string, number> = {
    'Sun': 0, 'Mon': 1, 'Tue': 2, 'Wed': 3, 'Thu': 4, 'Fri': 5, 'Sat': 6
  };
  const dayOfWeek = weekdayMap[weekdayPart?.value || 'Mon'] ?? 1;
  
  return { hour, minute, dayOfWeek };
}

/**
 * 미국 주식 시장 운영 시간인지 확인 (ET 09:30 ~ 16:00)
 * DST를 자동으로 처리하는 Intl.DateTimeFormat 사용
 */
export function isUSMarketOpen(): boolean {
  const { hour, minute, dayOfWeek } = getEasternTime();
  
  // 주말 체크 (토요일=6, 일요일=0)
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    return false;
  }
  
  // 09:30 ~ 16:00 체크
  const marketOpenMinutes = 9 * 60 + 30;  // 09:30
  const marketCloseMinutes = 16 * 60;      // 16:00
  const currentMinutes = hour * 60 + minute;
  
  return currentMinutes >= marketOpenMinutes && currentMinutes < marketCloseMinutes;
}

/**
 * 프리마켓/애프터마켓 시간인지 확인 (DST-aware)
 */
export function isExtendedHours(): boolean {
  const { hour, dayOfWeek } = getEasternTime();
  
  if (dayOfWeek === 0 || dayOfWeek === 6) return false;
  
  // 프리마켓: 04:00 ~ 09:30, 애프터마켓: 16:00 ~ 20:00
  return (hour >= 4 && hour < 9) || (hour >= 16 && hour < 20);
}

// ═══════════════════════════════════════════════════════════════════════════
// 🎯 데이터 수집 함수
// ═══════════════════════════════════════════════════════════════════════════

/**
 * 4대 지수 데이터 수집
 */
async function fetchIndicesData(): Promise<IndexData[]> {
  const results: IndexData[] = [];
  
  for (const index of MAJOR_INDICES) {
    try {
      const quote = await yahooFinance.quote(index.symbol) as any;
      
      if (quote) {
        const changePercent = quote.regularMarketChangePercent ?? 0;
        results.push({
          symbol: index.symbol,
          name: index.name,
          nameKo: index.nameKo,
          currentPrice: quote.regularMarketPrice ?? null,
          changePercent: changePercent,
          status: changePercent > 0.1 ? 'UP' : changePercent < -0.1 ? 'DOWN' : 'FLAT'
        });
        console.log(`[MarketWatcher] ✅ ${index.name}: ${changePercent?.toFixed(2)}%`);
      }
    } catch (error: any) {
      console.error(`[MarketWatcher] ❌ Error fetching ${index.symbol}:`, error?.message);
      results.push({
        symbol: index.symbol,
        name: index.name,
        nameKo: index.nameKo,
        currentPrice: null,
        changePercent: null,
        status: 'FLAT'
      });
    }
  }
  
  return results;
}

/**
 * SPY(S&P 500 ETF) 수익률 조회 - 시장 기준선
 */
async function fetchSPYChange(): Promise<number | null> {
  try {
    const quote = await yahooFinance.quote('SPY') as any;
    return quote?.regularMarketChangePercent ?? null;
  } catch (error) {
    console.error('[MarketWatcher] ❌ Error fetching SPY:', error);
    return null;
  }
}

/**
 * 뉴스 제목 정제 - 불필요한 태그, 언론사명, 종목코드 제거
 */
function sanitizeNewsTitle(title: string, ticker: string): string {
  let sanitized = title
    // HTML 태그 제거
    .replace(/<[^>]*>/g, '')
    // [속보], [단독], [긴급] 등 태그 제거
    .replace(/\[[^\]]*\]/g, '')
    // 언론사명 제거 패턴 (- Reuters, | Bloomberg 등)
    .replace(/\s*[-|–—]\s*(Reuters|Bloomberg|CNBC|Yahoo|WSJ|AP|AFP|Yonhap|연합뉴스).*$/i, '')
    // 종목 코드 제거
    .replace(new RegExp(`\\b${ticker}\\b`, 'gi'), '')
    .replace(/\([A-Z]{1,5}\)/g, '')
    // 따옴표 정리
    .replace(/[""'']/g, '')
    // 연속 공백 정리
    .replace(/\s+/g, ' ')
    .trim();
  
  // 45자 초과 시 자르기
  if (sanitized.length > 45) {
    sanitized = sanitized.substring(0, 44) + '…';
  }
  
  return sanitized;
}

/**
 * 종목 관련 뉴스 검색 및 원인 추출 (비용: $0, Custom Search API 사용)
 */
async function fetchSurgeReason(ticker: string, isUp: boolean): Promise<string | undefined> {
  try {
    const apiKey = process.env.GOOGLE_CUSTOM_SEARCH_API_KEY;
    const searchEngineId = process.env.GOOGLE_CUSTOM_SEARCH_ENGINE_ID;
    
    if (!apiKey || !searchEngineId) {
      return undefined;
    }
    
    // 급등/급락에 맞는 검색어 생성
    const direction = isUp ? 'surge rise rally' : 'drop fall decline';
    const query = `${ticker} stock ${direction} today`;
    
    const url = `https://www.googleapis.com/customsearch/v1?key=${apiKey}&cx=${searchEngineId}&q=${encodeURIComponent(query)}&num=3&dateRestrict=d1`;
    
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    
    if (!response.ok) return undefined;
    
    const data = await response.json();
    const items = data.items || [];
    
    if (items.length === 0) return undefined;
    
    // 첫 번째 검색 결과의 제목 사용
    const firstTitle = items[0].title || '';
    const sanitized = sanitizeNewsTitle(firstTitle, ticker);
    
    if (sanitized.length > 3) {
      console.log(`[MarketWatcher] 📰 ${ticker} reason: "${sanitized}"`);
      return sanitized;
    }
    
    return undefined;
  } catch (error) {
    // 에러 시 조용히 무시 (비필수 기능)
    return undefined;
  }
}

/**
 * 인기 종목 중 급등 종목 감지 (Top Movers)
 */
async function fetchTopMovers(spyChange: number | null): Promise<TopMover[]> {
  const movers: TopMover[] = [];
  const spyBaseline = spyChange ?? 0;
  const newSurgeReasons: Map<string, { reason: string; status: 'UP' | 'DOWN' }> = new Map();
  
  for (const ticker of POPULAR_STOCKS) {
    try {
      const quote = await yahooFinance.quote(ticker) as any;
      
      if (quote && quote.regularMarketChangePercent !== undefined) {
        const changePercent = quote.regularMarketChangePercent;
        const outperformance = changePercent - spyBaseline;
        
        // 조건: 5% 이상 급등 OR 시장 대비 3% 초과 수익
        const isSignificantMove = Math.abs(changePercent) >= 5 || Math.abs(outperformance) >= 3;
        
        if (isSignificantMove) {
          const isUp = changePercent > 0;
          const currentStatus: 'UP' | 'DOWN' = isUp ? 'UP' : 'DOWN';
          
          // 캐시된 reason 확인 (같은 방향이면 재사용)
          const cached = previousSurgeReasons.get(ticker);
          let surgeReason: string | undefined;
          
          if (cached && cached.status === currentStatus && cached.reason) {
            // 상태가 같으면 이전 reason 재사용 (검색 비용 절감)
            surgeReason = cached.reason;
            console.log(`[MarketWatcher] ♻️ ${ticker} reason cached: "${surgeReason}"`);
          } else {
            // 새로운 상태거나 캐시 없음 → 검색
            surgeReason = await fetchSurgeReason(ticker, isUp);
          }
          
          // 새 캐시 저장
          if (surgeReason) {
            newSurgeReasons.set(ticker, { reason: surgeReason, status: currentStatus });
          }
          
          movers.push({
            ticker,
            name: quote.shortName || quote.longName || ticker,
            changePercent,
            currentPrice: quote.regularMarketPrice ?? 0,
            volume: quote.regularMarketVolume ?? 0,
            outperformance,
            surgeReason
          });
          console.log(`[MarketWatcher] 🔥 Top Mover: ${ticker} ${changePercent > 0 ? '+' : ''}${changePercent.toFixed(2)}% (시장 대비 ${outperformance > 0 ? '+' : ''}${outperformance.toFixed(2)}%)`);
        }
      }
    } catch (error: any) {
      // 개별 종목 에러는 무시
    }
  }
  
  // 캐시 업데이트
  previousSurgeReasons = newSurgeReasons;
  
  // 등락률 절대값 기준 내림차순 정렬
  return movers.sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent)).slice(0, 5);
}

// ═══════════════════════════════════════════════════════════════════════════
// 🎯 Mood 판정 로직
// ═══════════════════════════════════════════════════════════════════════════

function determineMood(indices: IndexData[]): MarketMood {
  const upCount = indices.filter(i => i.status === 'UP').length;
  const downCount = indices.filter(i => i.status === 'DOWN').length;
  
  if (upCount === 4) return 'VERY_BULL';
  if (upCount >= 3) return 'BULL';
  if (downCount === 4) return 'VERY_BEAR';
  if (downCount >= 3) return 'BEAR';
  return 'MIXED';
}

// ═══════════════════════════════════════════════════════════════════════════
// 🎯 템플릿 기반 Summary 생성 (LLM 미사용, 비용 0원)
// ═══════════════════════════════════════════════════════════════════════════

function generateSummary(indices: IndexData[], mood: MarketMood): { en: string; ko: string } {
  // 가장 큰 등락폭을 보인 지수 찾기
  const sorted = [...indices]
    .filter(i => i.changePercent !== null)
    .sort((a, b) => Math.abs(b.changePercent!) - Math.abs(a.changePercent!));
  
  const leader = sorted[0];
  
  if (!leader || leader.changePercent === null) {
    return {
      en: 'Market data is currently being updated.',
      ko: '시장 데이터를 업데이트 중입니다.'
    };
  }
  
  const changeStr = leader.changePercent > 0 
    ? `+${leader.changePercent.toFixed(1)}%` 
    : `${leader.changePercent.toFixed(1)}%`;
  
  const moodTemplates: Record<MarketMood, { en: string; ko: string }> = {
    'VERY_BULL': {
      en: `Strong rally underway! ${leader.name} leads with ${changeStr}.`,
      ko: `강한 상승장! ${leader.nameKo}가 ${changeStr} 급등하며 시장을 주도하고 있습니다.`
    },
    'BULL': {
      en: `Markets trending higher. ${leader.name} up ${changeStr}.`,
      ko: `시장이 상승세입니다. ${leader.nameKo}가 ${changeStr} 상승 중입니다.`
    },
    'BEAR': {
      en: `Markets under pressure. ${leader.name} down ${changeStr}.`,
      ko: `시장이 하락세입니다. ${leader.nameKo}가 ${changeStr} 하락 중입니다.`
    },
    'VERY_BEAR': {
      en: `Heavy selling pressure. ${leader.name} drops ${changeStr}.`,
      ko: `강한 매도세! ${leader.nameKo}가 ${changeStr} 급락하며 시장이 하락하고 있습니다.`
    },
    'MIXED': {
      en: `Mixed signals today. ${leader.name} moves ${changeStr}.`,
      ko: `혼조세입니다. ${leader.nameKo}가 ${changeStr} 변동 중입니다.`
    }
  };
  
  return moodTemplates[mood];
}

// ═══════════════════════════════════════════════════════════════════════════
// 🎯 AI 시장 브리핑 생성 (장 시간에만 LLM 호출)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * AI가 시장 상황을 종합 분석하여 3문장 브리핑 생성
 * - 비용 절감: 미국 정규장 시간(09:30~16:00 ET)에만 LLM 호출
 * - 장 마감 후: 마지막 브리핑 캐시 유지
 */
async function generateMarketBriefing(
  indices: IndexData[],
  mood: MarketMood,
  topMovers: TopMover[]
): Promise<{ text: string; tickers: string[] } | null> {
  // 장 시간이 아니면 캐시된 브리핑 반환
  if (!isUSMarketOpen()) {
    console.log('[MarketWatcher] 💤 Market closed, using cached briefing');
    return cachedBriefing;
  }
  
  // API 키 확인
  if (!process.env.GEMINI_API_KEY) {
    console.log('[MarketWatcher] ⚠️ No Gemini API key, skipping briefing');
    return cachedBriefing;
  }
  
  try {
    // 4대 지수 현황 문자열
    const indicesInfo = indices
      .filter(i => i.changePercent !== null)
      .map(i => `${i.nameKo}(${i.name}): ${i.changePercent! > 0 ? '+' : ''}${i.changePercent!.toFixed(2)}%`)
      .join('\n');
    
    // Top Movers 정보 문자열
    const moversInfo = topMovers.length > 0
      ? topMovers.map(m => 
          `${m.ticker} (${m.name}): ${m.changePercent > 0 ? '+' : ''}${m.changePercent.toFixed(2)}%${m.surgeReason ? ` - "${m.surgeReason}"` : ''}`
        ).join('\n')
      : '특별한 급등/급락 종목 없음';
    
    // Mood 한글 변환
    const moodKo: Record<MarketMood, string> = {
      'VERY_BULL': '강한 상승장 🚀',
      'BULL': '상승장 📈',
      'BEAR': '하락장 📉',
      'VERY_BEAR': '강한 하락장 🔻',
      'MIXED': '혼조세 ↔️'
    };
    
    const prompt = `너는 베테랑 시황 캐스터야. 아래 데이터를 바탕으로 2~3문장의 짧은 '시장 종합 브리핑'을 작성해.

[오늘의 시장 분위기]
${moodKo[mood]}

[4대 지수 현황]
${indicesInfo}

[주요 등락 종목]
${moversInfo}

작성 규칙:
1. 전체적인 분위기(Mood)를 먼저 간단히 언급
2. 상승/하락을 주도하는 주요 종목의 원인을 엮어서 설명
3. 종목명(TSLA, COIN 등)을 자연스럽게 언급
4. 한국어로 작성, 존댓말 사용
5. 최대 3문장, 200자 이내로 간결하게

시장 브리핑:`;

    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens: 200,
        temperature: 0.7,
      },
    });
    
    const briefingText = result.response.text().trim();
    
    // 브리핑에서 언급된 종목 추출 (POPULAR_STOCKS에서 매칭)
    const mentionedTickers = POPULAR_STOCKS.filter(ticker => 
      briefingText.includes(ticker)
    );
    
    // 캐시 업데이트
    cachedBriefing = { text: briefingText, tickers: mentionedTickers };
    
    console.log(`[MarketWatcher] 🎙️ Briefing generated (${briefingText.length} chars, tickers: ${mentionedTickers.join(', ') || 'none'})`);
    
    return cachedBriefing;
  } catch (error: any) {
    console.error('[MarketWatcher] ❌ Briefing generation failed:', error?.message);
    return cachedBriefing; // 실패 시 캐시된 브리핑 반환
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// 🎯 메인 업데이트 함수
// ═══════════════════════════════════════════════════════════════════════════

export async function updateMarketData(): Promise<MarketOverview> {
  console.log(`\n${'═'.repeat(60)}`);
  console.log(`[MarketWatcher] 🔄 Updating market data...`);
  console.log(`${'═'.repeat(60)}`);
  
  const startTime = Date.now();
  
  // 병렬로 데이터 수집
  const [indices, spyChange] = await Promise.all([
    fetchIndicesData(),
    fetchSPYChange()
  ]);
  
  // Top Movers는 SPY 데이터 이후에 수집 (비교 기준 필요)
  const topMovers = await fetchTopMovers(spyChange);
  
  // Mood 판정
  const mood = determineMood(indices);
  
  // Summary 생성
  const summaryTexts = generateSummary(indices, mood);
  
  // AI 브리핑 생성 (장 시간에만)
  const briefingResult = await generateMarketBriefing(indices, mood, topMovers);
  
  const marketData: MarketOverview = {
    indices,
    mood,
    summary: summaryTexts.en,
    summaryKo: summaryTexts.ko,
    topMovers,
    spyChangePercent: spyChange,
    lastUpdated: new Date().toISOString(),
    isMarketOpen: isUSMarketOpen(),
    briefing: briefingResult?.text,
    briefingTickers: briefingResult?.tickers
  };
  
  cachedMarketData = marketData;
  
  const elapsed = Date.now() - startTime;
  console.log(`[MarketWatcher] ✅ Update complete in ${elapsed}ms`);
  console.log(`[MarketWatcher] 📊 Mood: ${mood}, Indices: ${indices.length}, TopMovers: ${topMovers.length}`);
  
  return marketData;
}

// ═══════════════════════════════════════════════════════════════════════════
// 🎯 스케줄러
// ═══════════════════════════════════════════════════════════════════════════

export function startMarketWatcher(): void {
  console.log('[MarketWatcher] 🚀 Starting Market Watcher service...');
  
  // 즉시 첫 업데이트 실행
  updateMarketData().catch(err => {
    console.error('[MarketWatcher] Initial update failed:', err);
  });
  
  // 10분마다 업데이트
  updateTimer = setInterval(async () => {
    // 미국 장 시간 또는 연장 거래 시간에만 업데이트
    if (isUSMarketOpen() || isExtendedHours()) {
      console.log('[MarketWatcher] ⏰ Scheduled update triggered');
      await updateMarketData().catch(err => {
        console.error('[MarketWatcher] Scheduled update failed:', err);
      });
    } else {
      console.log('[MarketWatcher] 💤 Market closed, skipping update');
    }
  }, UPDATE_INTERVAL_MS);
  
  console.log(`[MarketWatcher] ⏰ Scheduled updates every ${UPDATE_INTERVAL_MS / 60000} minutes`);
}

export function stopMarketWatcher(): void {
  if (updateTimer) {
    clearInterval(updateTimer);
    updateTimer = null;
    console.log('[MarketWatcher] 🛑 Market Watcher stopped');
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// 🎯 데이터 조회 함수 (비용 0원 - 캐시에서 읽기만)
// ═══════════════════════════════════════════════════════════════════════════

export function getMarketData(): MarketOverview | null {
  return cachedMarketData;
}

/**
 * AI 컨텍스트용 시장 상황 문자열 생성
 */
export function getMarketContextForAI(): string {
  if (!cachedMarketData) {
    return '[Market Context: Data not available]';
  }
  
  const { mood, indices, summaryKo, topMovers, spyChangePercent, isMarketOpen } = cachedMarketData;
  
  const moodKo: Record<MarketMood, string> = {
    'VERY_BULL': '강한 상승장 🚀',
    'BULL': '상승장 📈',
    'BEAR': '하락장 📉',
    'VERY_BEAR': '강한 하락장 🔻',
    'MIXED': '혼조세 ↔️'
  };
  
  const indicesStr = indices
    .map(i => `${i.nameKo}: ${i.changePercent !== null ? (i.changePercent > 0 ? '+' : '') + i.changePercent.toFixed(2) + '%' : 'N/A'}`)
    .join(', ');
  
  const topMoversStr = topMovers.length > 0
    ? topMovers.map(m => `${m.ticker}(${m.changePercent > 0 ? '+' : ''}${m.changePercent.toFixed(1)}%, 시장대비 ${m.outperformance > 0 ? '+' : ''}${m.outperformance.toFixed(1)}%)`).join(', ')
    : '없음';
  
  return `[Current Market Context]
- 시장 상태: ${isMarketOpen ? '개장 중' : '폐장'}
- 분위기: ${moodKo[mood]}
- 주요 지수: ${indicesStr}
- S&P 500 (SPY): ${spyChangePercent !== null ? (spyChangePercent > 0 ? '+' : '') + spyChangePercent.toFixed(2) + '%' : 'N/A'}
- 주요 급등/급락 종목: ${topMoversStr}
- 요약: ${summaryKo}

[지시사항]
위 시장 상황을 고려하여 답변하세요:
- 시장이 하락하는데 상승한 종목은 '강한 호재'가 있다고 판단하세요.
- 시장이 상승하는데 하락한 종목은 '개별 악재'가 있다고 판단하세요.
- 시장 분위기를 자연스럽게 언급하세요.`;
}

/**
 * 특정 종목이 시장 대비 outperformance인지 판단
 */
export function checkOutperformance(tickerChangePercent: number): {
  isOutperforming: boolean;
  outperformance: number;
  marketChange: number;
} {
  const marketChange = cachedMarketData?.spyChangePercent ?? 0;
  const outperformance = tickerChangePercent - marketChange;
  
  // 시장 대비 3% 이상 초과 수익이면 outperforming
  const isOutperforming = outperformance >= 3;
  
  return { isOutperforming, outperformance, marketChange };
}

/**
 * 종목이 급등 조건에 해당하는지 판단
 */
export function isSurging(changePercent: number): boolean {
  const marketChange = cachedMarketData?.spyChangePercent ?? 0;
  const outperformance = changePercent - marketChange;
  
  // 5% 이상 급등 OR 시장 대비 3% 초과
  return Math.abs(changePercent) >= 5 || outperformance >= 3;
}

// ═══════════════════════════════════════════════════════════════════════════
// 🎯 Stock Anomaly Detection (캐시 무효화 트리거용)
// ═══════════════════════════════════════════════════════════════════════════

export type StockStatus = 'SURGE' | 'INVERSE' | 'NORMAL';

export interface StockAnomalyResult {
  status: StockStatus;
  ticker: string;
  stockChange: number | null;
  marketChange: number | null;
  reason: string;
}

/**
 * 🚨 특정 종목의 시장 상태를 분석하여 Anomaly 감지
 * 
 * - SURGE: 5% 이상 급등/급락
 * - INVERSE: 시장과 반대 방향 (시장 하락인데 상승 OR 시장 상승인데 하락, 차이 3% 이상)
 * - NORMAL: 일반적인 움직임
 * 
 * @param ticker 종목 티커 (예: 'TSLA')
 * @returns StockAnomalyResult
 */
export async function getStockStatus(ticker: string): Promise<StockAnomalyResult> {
  const normalizedTicker = ticker.toUpperCase().trim();
  
  // 1. 캐시된 시장 데이터 확인
  const marketData = getMarketData();
  const marketChange = marketData?.spyChangePercent ?? null;
  const marketMood = marketData?.mood ?? 'MIXED';
  
  // 2. 캐시된 TopMovers에서 해당 종목 찾기 (무료)
  const cachedMover = marketData?.topMovers.find(m => m.ticker === normalizedTicker);
  
  let stockChange: number | null = null;
  
  if (cachedMover) {
    stockChange = cachedMover.changePercent;
    console.log(`[MarketWatcher] 📊 ${normalizedTicker} found in TopMovers cache: ${stockChange?.toFixed(2)}%`);
  } else {
    // 3. TopMovers에 없으면 Yahoo Finance에서 실시간 조회 (비용 발생하지만 필요한 경우만)
    try {
      const quote = await yahooFinance.quote(normalizedTicker) as any;
      stockChange = quote?.regularMarketChangePercent ?? null;
      console.log(`[MarketWatcher] 📡 ${normalizedTicker} fetched from Yahoo: ${stockChange?.toFixed(2)}%`);
    } catch (error: any) {
      console.warn(`[MarketWatcher] ⚠️ Failed to fetch ${normalizedTicker}:`, error?.message);
    }
  }
  
  // 4. Anomaly 판정
  if (stockChange === null) {
    return {
      status: 'NORMAL',
      ticker: normalizedTicker,
      stockChange: null,
      marketChange,
      reason: 'Unable to fetch stock data'
    };
  }
  
  // SURGE 조건 1: 5% 이상 급등/급락 (절대값)
  if (Math.abs(stockChange) >= 5) {
    const direction = stockChange > 0 ? '급등' : '급락';
    console.log(`[MarketWatcher] 🚨 SURGE detected: ${normalizedTicker} ${stockChange.toFixed(2)}% (${direction})`);
    return {
      status: 'SURGE',
      ticker: normalizedTicker,
      stockChange,
      marketChange,
      reason: `${direction} ${Math.abs(stockChange).toFixed(1)}%`
    };
  }
  
  // SURGE 조건 2: 시장 대비 3% 이상 outperformance (절대값 5% 미만이어도)
  if (marketChange !== null) {
    const outperformance = stockChange - marketChange;
    if (Math.abs(outperformance) >= 3) {
      const direction = outperformance > 0 ? '아웃퍼폼' : '언더퍼폼';
      console.log(`[MarketWatcher] 🚨 SURGE (outperformance) detected: ${normalizedTicker} ${stockChange.toFixed(2)}% vs Market ${marketChange.toFixed(2)}% (${direction} ${outperformance.toFixed(2)}%)`);
      return {
        status: 'SURGE',
        ticker: normalizedTicker,
        stockChange,
        marketChange,
        reason: `시장 대비 ${direction} ${Math.abs(outperformance).toFixed(1)}% (종목 ${stockChange >= 0 ? '+' : ''}${stockChange.toFixed(1)}%, 시장 ${marketChange >= 0 ? '+' : ''}${marketChange.toFixed(1)}%)`
      };
    }
  }
  
  // INVERSE: 시장과 반대 방향 (차이 3% 이상)
  if (marketChange !== null) {
    const isMarketDown = marketChange < -0.5; // 시장 0.5% 이상 하락
    const isMarketUp = marketChange > 0.5;    // 시장 0.5% 이상 상승
    const isStockUp = stockChange > 0.5;
    const isStockDown = stockChange < -0.5;
    const divergence = Math.abs(stockChange - marketChange);
    
    // 시장 하락 + 종목 상승 (디커플링)
    if (isMarketDown && isStockUp && divergence >= 3) {
      console.log(`[MarketWatcher] 🚨 INVERSE detected: ${normalizedTicker} +${stockChange.toFixed(2)}% vs Market ${marketChange.toFixed(2)}% (디커플링 상승)`);
      return {
        status: 'INVERSE',
        ticker: normalizedTicker,
        stockChange,
        marketChange,
        reason: `시장 역행 상승 (시장 ${marketChange.toFixed(1)}%, 종목 +${stockChange.toFixed(1)}%)`
      };
    }
    
    // 시장 상승 + 종목 하락 (언더퍼폼)
    if (isMarketUp && isStockDown && divergence >= 3) {
      console.log(`[MarketWatcher] 🚨 INVERSE detected: ${normalizedTicker} ${stockChange.toFixed(2)}% vs Market +${marketChange.toFixed(2)}% (언더퍼폼)`);
      return {
        status: 'INVERSE',
        ticker: normalizedTicker,
        stockChange,
        marketChange,
        reason: `시장 역행 하락 (시장 +${marketChange.toFixed(1)}%, 종목 ${stockChange.toFixed(1)}%)`
      };
    }
  }
  
  // NORMAL: 일반적인 움직임
  return {
    status: 'NORMAL',
    ticker: normalizedTicker,
    stockChange,
    marketChange,
    reason: '정상 범위 내 움직임'
  };
}

/**
 * 🔍 티커 추출 헬퍼 - 질문에서 US 주식 티커 감지
 */
export function extractTickerFromQuestion(question: string): string | null {
  // 패턴 1: 괄호 안의 티커 (예: "테슬라(TSLA)", "Tesla, Inc. (TSLA)")
  const parenMatch = question.match(/\(([A-Z]{1,5})\)/);
  if (parenMatch) return parenMatch[1];
  
  // 패턴 2: 티커 뒤에 "주가", "stock" 등 (예: "TSLA 주가", "NVDA stock")
  const tickerKeywordMatch = question.match(/\b([A-Z]{2,5})\s*(?:주가|stock|주식|shares)/i);
  if (tickerKeywordMatch) return tickerKeywordMatch[1].toUpperCase();
  
  // 패턴 3: 잘 알려진 종목명 → 티커 매핑
  const companyMap: Record<string, string> = {
    '테슬라': 'TSLA', 'tesla': 'TSLA',
    '애플': 'AAPL', 'apple': 'AAPL',
    '엔비디아': 'NVDA', 'nvidia': 'NVDA',
    '마이크로소프트': 'MSFT', 'microsoft': 'MSFT',
    '아마존': 'AMZN', 'amazon': 'AMZN',
    '구글': 'GOOGL', 'google': 'GOOGL', 'alphabet': 'GOOGL',
    '메타': 'META', 'meta': 'META', 'facebook': 'META',
    '팔란티어': 'PLTR', 'palantir': 'PLTR',
    '코인베이스': 'COIN', 'coinbase': 'COIN',
    '브로드컴': 'AVGO', 'broadcom': 'AVGO',
    '넷플릭스': 'NFLX', 'netflix': 'NFLX',
    'amd': 'AMD', 'AMD': 'AMD'
  };
  
  const lowerQ = question.toLowerCase();
  for (const [keyword, ticker] of Object.entries(companyMap)) {
    if (lowerQ.includes(keyword.toLowerCase())) {
      return ticker;
    }
  }
  
  return null;
}
