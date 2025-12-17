import { useQuery } from '@tanstack/react-query';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface IndexData {
  name: string;
  symbol: string;
  change: number;
  status: 'UP' | 'DOWN' | 'FLAT';
}

interface MarketCardData {
  success: boolean;
  card: {
    indices: IndexData[];
    mood: string;
    isMarketOpen: boolean;
    lastUpdated: string;
  };
}

interface MarketTickerBarProps {
  languageCode?: string;
}

export function MarketTickerBar({ languageCode = 'ko' }: MarketTickerBarProps) {
  const { data, isLoading, error } = useQuery<MarketCardData>({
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
      <div className="h-8 bg-slate-900/80 border-b border-slate-800 flex items-center justify-center">
        <div className="h-3 w-48 bg-slate-700 animate-pulse rounded" />
      </div>
    );
  }

  if (error || !data?.card?.indices) {
    return null;
  }

  const { indices, isMarketOpen } = data.card;

  const getIcon = (status: string) => {
    switch (status) {
      case 'UP': return <TrendingUp className="w-3 h-3 text-green-400" />;
      case 'DOWN': return <TrendingDown className="w-3 h-3 text-red-400" />;
      default: return <Minus className="w-3 h-3 text-slate-400" />;
    }
  };

  const getColor = (status: string) => {
    switch (status) {
      case 'UP': return 'text-green-400';
      case 'DOWN': return 'text-red-400';
      default: return 'text-slate-400';
    }
  };

  const formatChange = (change: number, status: string) => {
    const sign = status === 'UP' ? '+' : status === 'DOWN' ? '' : '';
    return `${sign}${change.toFixed(2)}%`;
  };

  return (
    <div 
      className="h-8 bg-slate-900/95 border-b border-slate-800 flex items-center px-4 overflow-hidden"
      data-testid="market-ticker-bar"
    >
      <div className="flex items-center gap-1 mr-3 flex-shrink-0">
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
          {isMarketOpen ? '🟢 LIVE' : '🔴 CLOSED'}
        </span>
      </div>

      <div className="flex items-center gap-4 overflow-x-auto scrollbar-hide">
        {indices.slice(0, 4).map((index) => (
          <div 
            key={index.symbol}
            className="flex items-center gap-1.5 flex-shrink-0"
          >
            <span className="text-xs font-bold text-slate-300">
              {index.symbol === '^DJI' ? 'DOW' : 
               index.symbol === '^IXIC' ? 'NASDAQ' :
               index.symbol === '^GSPC' ? 'S&P500' :
               index.symbol === '^SOX' ? 'SOX' : index.name}
            </span>
            <span className={`text-xs font-mono font-bold ${getColor(index.status)} flex items-center gap-0.5`}>
              {formatChange(index.change, index.status)}
              {getIcon(index.status)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
