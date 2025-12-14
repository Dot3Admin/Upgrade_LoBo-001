import YahooFinance from 'yahoo-finance2';

const yahooFinance = new YahooFinance();

export interface StockData {
  ticker: string;
  currentPrice: number | null;
  changePercent: number | null;
  volume: number | null;
  marketCap: number | null;
  previousClose: number | null;
  dayHigh: number | null;
  dayLow: number | null;
  fiftyDayAverage: number | null;
  twoHundredDayAverage: number | null;
  fiftyTwoWeekHigh: number | null;
  fiftyTwoWeekLow: number | null;
  peRatio: number | null;
  eps: number | null;
  dividendYield: number | null;
  fetchedAt: string;
}

export async function getStockData(ticker: string): Promise<StockData | null> {
  try {
    const quote = await yahooFinance.quote(ticker) as any;
    
    if (!quote) {
      console.log(`[MarketService] No data found for ticker: ${ticker}`);
      return null;
    }

    const stockData: StockData = {
      ticker: ticker.toUpperCase(),
      currentPrice: quote.regularMarketPrice ?? null,
      changePercent: quote.regularMarketChangePercent ?? null,
      volume: quote.regularMarketVolume ?? null,
      marketCap: quote.marketCap ?? null,
      previousClose: quote.regularMarketPreviousClose ?? null,
      dayHigh: quote.regularMarketDayHigh ?? null,
      dayLow: quote.regularMarketDayLow ?? null,
      fiftyDayAverage: quote.fiftyDayAverage ?? null,
      twoHundredDayAverage: quote.twoHundredDayAverage ?? null,
      fiftyTwoWeekHigh: quote.fiftyTwoWeekHigh ?? null,
      fiftyTwoWeekLow: quote.fiftyTwoWeekLow ?? null,
      peRatio: quote.trailingPE ?? null,
      eps: quote.epsTrailingTwelveMonths ?? null,
      dividendYield: quote.dividendYield ?? null,
      fetchedAt: new Date().toISOString()
    };

    console.log(`[MarketService] ✅ Fetched data for ${ticker}: $${stockData.currentPrice} (${stockData.changePercent?.toFixed(2)}%)`);
    
    return stockData;
  } catch (error: any) {
    console.error(`[MarketService] ❌ Error fetching ${ticker}:`, error?.message || error);
    return null;
  }
}

export interface SearchResult {
  symbol: string;
  shortname: string;
  score: number;
  exchange: string;
  quoteType: string;
}

export async function searchSymbol(query: string): Promise<SearchResult[]> {
  try {
    const results = await yahooFinance.search(query) as any;
    
    if (!results?.quotes || results.quotes.length === 0) {
      console.log(`[MarketService] No search results for: ${query}`);
      return [];
    }

    const filteredResults: SearchResult[] = results.quotes
      .filter((q: any) => q.quoteType === 'EQUITY')
      .map((q: any) => ({
        symbol: q.symbol,
        shortname: q.shortname || q.longname || q.symbol,
        score: q.score || 0,
        exchange: q.exchange || '',
        quoteType: q.quoteType,
      }))
      .sort((a: SearchResult, b: SearchResult) => {
        const aIsUS = ['NMS', 'NYQ', 'NGM', 'NAS', 'NYSE', 'NASDAQ'].includes(a.exchange);
        const bIsUS = ['NMS', 'NYQ', 'NGM', 'NAS', 'NYSE', 'NASDAQ'].includes(b.exchange);
        if (aIsUS && !bIsUS) return -1;
        if (!aIsUS && bIsUS) return 1;
        return b.score - a.score;
      })
      .slice(0, 5);

    console.log(`[MarketService] ✅ Found ${filteredResults.length} results for "${query}"`);
    return filteredResults;
  } catch (error: any) {
    console.error(`[MarketService] ❌ Search error for "${query}":`, error?.message || error);
    return [];
  }
}

export function formatStockSummary(data: StockData): string {
  if (!data.currentPrice) {
    return `${data.ticker}: 데이터 없음`;
  }
  
  const changeSign = (data.changePercent ?? 0) >= 0 ? '+' : '';
  const changeStr = data.changePercent !== null ? `${changeSign}${data.changePercent.toFixed(2)}%` : 'N/A';
  
  let summary = `${data.ticker}: $${data.currentPrice.toFixed(2)} (${changeStr})`;
  
  if (data.volume) {
    const volumeM = (data.volume / 1_000_000).toFixed(2);
    summary += ` | 거래량: ${volumeM}M`;
  }
  
  if (data.marketCap) {
    const marketCapB = (data.marketCap / 1_000_000_000).toFixed(2);
    summary += ` | 시총: $${marketCapB}B`;
  }
  
  if (data.fiftyDayAverage && data.currentPrice) {
    const aboveMA = data.currentPrice > data.fiftyDayAverage;
    summary += ` | 50일선 ${aboveMA ? '상향' : '하향'}`;
  }
  
  return summary;
}
