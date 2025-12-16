import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, Minus, Globe, Activity, ChevronRight, RefreshCw } from 'lucide-react';

interface IndexData {
  name: string;
  symbol: string;
  change: number;
  status: 'UP' | 'DOWN' | 'FLAT';
}

interface TopMover {
  ticker: string;
  name: string;
  change: number;
  outperformance: number;
  surgeReason?: string;
}

interface MarketCardData {
  success: boolean;
  card: {
    title: string;
    subtitle: string;
    mood: 'VERY_BULL' | 'BULL' | 'BEAR' | 'VERY_BEAR' | 'MIXED';
    isMarketOpen: boolean;
    indices: IndexData[];
    spyChange: number;
    topMovers: TopMover[];
    lastUpdated: string;
    briefing?: string;
    briefingTickers?: string[];
  };
}

interface MarketOverviewCardProps {
  languageCode?: string;
  onStockClick?: (ticker: string, question: string) => void;
}

const TRANSLATIONS: Record<string, {
  globalMarket: string;
  marketClosed: string;
  marketOpen: string;
  topMovers: string;
  vsMarket: string;
  loading: string;
  error: string;
  retry: string;
  lastUpdated: string;
  clickToDiscuss: string;
  aiBriefing: string;
  relatedStocks: string;
}> = {
  ko: {
    globalMarket: '글로벌 시장',
    marketClosed: '장 마감',
    marketOpen: '거래중',
    topMovers: '급등/급락',
    vsMarket: '시장 대비',
    loading: '시장 데이터 불러오는 중...',
    error: '데이터 로드 실패',
    retry: '다시 시도',
    lastUpdated: '업데이트',
    clickToDiscuss: '종목 클릭하여 토론 참여',
    aiBriefing: 'AI 시장 브리핑',
    relatedStocks: '관련 종목',
  },
  en: {
    globalMarket: 'Global Market',
    marketClosed: 'Closed',
    marketOpen: 'Open',
    topMovers: 'Top Movers',
    vsMarket: 'vs Market',
    loading: 'Loading market data...',
    error: 'Failed to load data',
    retry: 'Retry',
    lastUpdated: 'Updated',
    clickToDiscuss: 'Click a stock to join discussion',
    aiBriefing: 'AI Market Briefing',
    relatedStocks: 'Related Stocks',
  },
  ja: {
    globalMarket: 'グローバル市場',
    marketClosed: '終了',
    marketOpen: '取引中',
    topMovers: '急騰/急落',
    vsMarket: '市場比',
    loading: '市場データを読み込み中...',
    error: 'データの読み込みに失敗',
    retry: '再試行',
    lastUpdated: '更新',
    clickToDiscuss: '銘柄をクリックして討論に参加',
    aiBriefing: 'AI市場ブリーフィング',
    relatedStocks: '関連銘柄',
  },
};

const getMoodEmoji = (mood: string) => {
  switch (mood) {
    case 'VERY_BULL': return '🚀';
    case 'BULL': return '📈';
    case 'BEAR': return '📉';
    case 'VERY_BEAR': return '🔻';
    default: return '↔️';
  }
};

const getMoodColor = (mood: string) => {
  switch (mood) {
    case 'VERY_BULL':
    case 'BULL':
      return 'text-green-400';
    case 'VERY_BEAR':
    case 'BEAR':
      return 'text-red-400';
    default:
      return 'text-yellow-400';
  }
};

/**
 * 브리핑 텍스트에서 티커 심볼을 강조 표시
 */
const highlightTickers = (text: string, tickers: string[]): string => {
  if (!tickers || tickers.length === 0) return text;
  
  let highlighted = text;
  tickers.forEach(ticker => {
    const regex = new RegExp(`\\b(${ticker})\\b`, 'g');
    highlighted = highlighted.replace(
      regex,
      `<span class="font-bold text-cyan-400">$1</span>`
    );
  });
  
  return highlighted;
};

export function MarketOverviewCard({ languageCode = 'ko', onStockClick }: MarketOverviewCardProps) {
  const t = TRANSLATIONS[languageCode] || TRANSLATIONS['en'];

  const { data, isLoading, error, refetch } = useQuery<MarketCardData>({
    queryKey: ['/api/market/card', languageCode],
    queryFn: async () => {
      const response = await fetch(`/api/market/card?lang=${languageCode}`);
      if (!response.ok) throw new Error('Failed to fetch market data');
      return response.json();
    },
    refetchInterval: 60000,
    staleTime: 30000,
    retry: 3,
  });

  if (isLoading) {
    return (
      <Card className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 border-slate-700" data-testid="market-card-loading">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-blue-400" />
            <CardTitle className="text-lg text-white">{t.globalMarket}</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-center py-8">
            <RefreshCw className="h-6 w-6 text-slate-400 animate-spin" />
            <span className="ml-2 text-sm text-slate-400">{t.loading}</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !data?.success) {
    return (
      <Card className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 border-slate-700" data-testid="market-card-error">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-blue-400" />
            <CardTitle className="text-lg text-white">{t.globalMarket}</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center py-8 gap-3">
          <p className="text-sm text-slate-400">{t.error}</p>
          <button
            onClick={() => refetch()}
            className="px-4 py-2 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 rounded-lg text-sm transition-colors"
            data-testid="button-retry-market"
          >
            {t.retry}
          </button>
        </CardContent>
      </Card>
    );
  }

  const { card } = data;

  const handleMoverClick = (mover: TopMover) => {
    if (onStockClick) {
      const changeStr = mover.change != null 
        ? (mover.change > 0 ? `+${mover.change.toFixed(2)}%` : `${mover.change.toFixed(2)}%`)
        : 'N/A';
      let question: string;
      if (languageCode === 'ko') {
        question = `${mover.name} (${mover.ticker}) 주가가 ${changeStr} 변동했어요. 무슨 일이죠?`;
      } else if (languageCode === 'ja') {
        question = `${mover.name} (${mover.ticker}) が${changeStr}変動しました。何が起きていますか？`;
      } else {
        question = `${mover.name} (${mover.ticker}) moved ${changeStr}. What's happening?`;
      }
      onStockClick(mover.ticker, question);
    }
  };

  return (
    <Card
      className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 border-slate-700 overflow-hidden"
      data-testid="market-overview-card"
    >
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-blue-400" />
            <CardTitle className="text-lg text-white">{t.globalMarket}</CardTitle>
            <span className={`text-lg ${getMoodColor(card.mood)}`}>
              {getMoodEmoji(card.mood)}
            </span>
          </div>
          <Badge
            variant="outline"
            className={card.isMarketOpen ? 'border-green-500/50 text-green-400' : 'border-slate-500/50 text-slate-400'}
          >
            {card.isMarketOpen ? t.marketOpen : t.marketClosed}
          </Badge>
        </div>
        <p className="text-sm text-slate-400 mt-1">{card.subtitle}</p>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {card.indices.map((index) => (
            <div
              key={index.symbol}
              className="flex items-center justify-between bg-slate-800/50 rounded-lg px-3 py-2"
            >
              <span className="text-xs text-slate-300 truncate">{index.name}</span>
              <div className="flex items-center gap-1">
                {index.status === 'UP' ? (
                  <TrendingUp className="h-3 w-3 text-green-400" />
                ) : index.status === 'DOWN' ? (
                  <TrendingDown className="h-3 w-3 text-red-400" />
                ) : (
                  <Minus className="h-3 w-3 text-slate-400" />
                )}
                <span
                  className={`text-xs font-medium ${
                    index.status === 'UP'
                      ? 'text-green-400'
                      : index.status === 'DOWN'
                        ? 'text-red-400'
                        : 'text-slate-400'
                  }`}
                >
                  {index.change != null ? `${index.change > 0 ? '+' : ''}${index.change.toFixed(2)}%` : 'N/A'}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* AI Market Briefing Section */}
        {card.briefing && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm text-cyan-400">
              <span className="text-base">🎙️</span>
              {t.aiBriefing}
            </div>
            <div className="bg-gradient-to-r from-slate-800/50 to-slate-800/30 rounded-lg p-3 border border-slate-700/50">
              <p 
                className="text-sm text-slate-200 leading-relaxed"
                data-testid="briefing-text"
                dangerouslySetInnerHTML={{
                  __html: highlightTickers(card.briefing, card.briefingTickers || [])
                }}
              />
            </div>
            
            {/* Ticker Chips */}
            {card.briefingTickers && card.briefingTickers.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-1 text-xs text-slate-500">
                  <Activity className="h-3 w-3" />
                  {t.relatedStocks}
                </div>
                <div className="flex flex-wrap gap-2">
                  {card.briefingTickers.map((ticker) => {
                    const mover = card.topMovers.find(m => m.ticker === ticker);
                    return (
                      <button
                        key={ticker}
                        onClick={() => {
                          if (onStockClick) {
                            const question = languageCode === 'ko'
                              ? `${ticker} 주가 변동에 대해 알려주세요.`
                              : languageCode === 'ja'
                              ? `${ticker}の株価について教えてください。`
                              : `Tell me about ${ticker} stock movement.`;
                            onStockClick(ticker, question);
                          }
                        }}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-700/50 hover:bg-slate-600/50 border border-slate-600/50 hover:border-cyan-500/50 rounded-full text-xs transition-all group"
                        data-testid={`chip-${ticker}`}
                      >
                        <span className="font-mono text-cyan-400 font-medium">{ticker}</span>
                        {mover && (
                          <span className={`font-medium ${mover.change > 0 ? 'text-green-400' : 'text-red-400'}`}>
                            {mover.change > 0 ? '+' : ''}{mover.change.toFixed(1)}%
                          </span>
                        )}
                        <ChevronRight className="h-3 w-3 text-slate-500 group-hover:text-cyan-400 transition-colors" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Fallback to Top Movers if no briefing */}
        {!card.briefing && card.topMovers && card.topMovers.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1 text-sm text-slate-400">
              <Activity className="h-3 w-3" />
              {t.topMovers}
            </div>
            <div className="space-y-1">
              {card.topMovers.map((mover) => (
                <div
                  key={mover.ticker}
                  className="flex items-center justify-between bg-slate-800/30 hover:bg-slate-700/50 rounded-lg px-3 py-2 cursor-pointer transition-colors group"
                  onClick={() => handleMoverClick(mover)}
                  data-testid={`mover-${mover.ticker}`}
                >
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <span className="text-[10px] text-slate-500 font-mono w-10 shrink-0">
                      {mover.ticker}
                    </span>
                    <span className="text-xs text-slate-200 font-medium truncate flex-1">
                      {mover.surgeReason ? (
                        <>
                          {mover.change > 0 ? '📈' : '📉'} {mover.surgeReason}
                        </>
                      ) : (
                        mover.name
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`text-xs font-bold ${
                        mover.change > 0 ? 'text-green-400' : 'text-red-400'
                      }`}
                    >
                      {mover.change != null ? `${mover.change > 0 ? '+' : ''}${mover.change.toFixed(1)}%` : 'N/A'}
                    </span>
                    <ChevronRight className="h-3 w-3 text-slate-500 group-hover:text-blue-400 transition-colors" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="text-center text-xs text-slate-500 pt-2 border-t border-slate-700">
          {t.clickToDiscuss}
        </div>
      </CardContent>
    </Card>
  );
}

export default MarketOverviewCard;
