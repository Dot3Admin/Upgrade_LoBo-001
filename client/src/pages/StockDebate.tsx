import { useState, useEffect, useRef } from 'react';
import { Loader2, TrendingUp, TrendingDown, User, Star, AlertCircle, RefreshCw } from 'lucide-react';

interface Participant {
  name: string;
  role: string;
}

interface ChatLogEntry {
  speaker: string;
  text: string;
}

interface StockData {
  ticker: string;
  currentPrice: number | null;
  changePercent: number | null;
  volume: number | null;
  marketCap: number | null;
  fiftyDayAverage: number | null;
}

interface DebateResponse {
  success: boolean;
  ticker: string;
  mode: 'NEWS_DEBATE' | 'TECHNICAL_ONLY';
  participants: Participant[];
  chat_log: ChatLogEntry[];
  stockData?: StockData | null;
  newsSummary?: string;
  error?: string;
}

const SPEAKER_COLORS: Record<string, string> = {
  '앵커': 'bg-blue-600',
  'Anchor': 'bg-blue-600',
  'CEO 대변인': 'bg-purple-600',
  'CEO Spokesperson': 'bg-purple-600',
  '트레이더': 'bg-green-600',
  'Trader': 'bg-green-600',
  '강세론자': 'bg-emerald-500',
  'Bull': 'bg-emerald-500',
  '약세론자': 'bg-red-500',
  'Bear': 'bg-red-500',
};

function getParticipantColor(name: string): string {
  return SPEAKER_COLORS[name] || 'bg-amber-500';
}

function isVIP(name: string, participants: Participant[]): boolean {
  const participant = participants.find(p => p.name === name);
  return participant?.role?.toLowerCase().includes('vip') || 
         participant?.role?.toLowerCase().includes('guest') ||
         !Object.keys(SPEAKER_COLORS).includes(name);
}

export default function StockDebate() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DebateResponse | null>(null);
  const [ticker, setTicker] = useState('PLTR');
  const chatContainerRef = useRef<HTMLDivElement>(null);

  const fetchDebate = async (tickerSymbol: string) => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch(`/api/debate?ticker=${tickerSymbol}&lang=ko`);
      const result: DebateResponse = await response.json();
      
      if (!result.success) {
        throw new Error(result.error || '데이터를 불러오지 못했습니다.');
      }
      
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : '데이터를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDebate(ticker);
  }, []);

  useEffect(() => {
    if (chatContainerRef.current && data) {
      chatContainerRef.current.scrollTop = 0;
    }
  }, [data]);

  const handleRefresh = () => {
    fetchDebate(ticker);
  };

  const handleTickerChange = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const newTicker = (e.target as HTMLInputElement).value.toUpperCase();
      if (newTicker) {
        setTicker(newTicker);
        fetchDebate(newTicker);
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center text-white" data-testid="loading-container">
        <Loader2 className="w-16 h-16 animate-spin text-blue-500 mb-4" />
        <p className="text-xl font-medium">AI 분석가들을 소환하는 중입니다...</p>
        <p className="text-gray-400 mt-2 text-sm">실시간 뉴스와 시세를 분석 중</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center text-white" data-testid="error-container">
        <AlertCircle className="w-16 h-16 text-red-500 mb-4" />
        <p className="text-xl font-medium text-red-400">{error}</p>
        <button 
          onClick={handleRefresh}
          className="mt-4 px-6 py-2 bg-blue-600 rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
          data-testid="button-retry"
        >
          <RefreshCw className="w-4 h-4" />
          다시 시도
        </button>
      </div>
    );
  }

  if (!data) return null;

  const priceChange = data.stockData?.changePercent ?? 0;
  const isPositive = priceChange >= 0;

  return (
    <div className="min-h-screen bg-gray-900 text-white" data-testid="debate-page">
      <div className="max-w-4xl mx-auto p-4">
        <header className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <input
                type="text"
                defaultValue={ticker}
                onKeyDown={handleTickerChange}
                className="bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-2xl font-bold w-32 text-center focus:outline-none focus:border-blue-500"
                placeholder="TICKER"
                data-testid="input-ticker"
              />
              <span className="text-sm text-gray-400 bg-gray-800 px-3 py-1 rounded-full">
                {data.mode === 'NEWS_DEBATE' ? '📰 뉴스 기반 토론' : '📊 기술적 분석'}
              </span>
            </div>
            <button 
              onClick={handleRefresh}
              className="p-2 bg-gray-800 rounded-lg hover:bg-gray-700 transition"
              data-testid="button-refresh"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
          </div>

          {data.stockData && (
            <div className="bg-gray-800 rounded-xl p-4 flex items-center justify-between" data-testid="stock-info">
              <div>
                <p className="text-3xl font-bold">
                  ${data.stockData.currentPrice?.toFixed(2) ?? 'N/A'}
                </p>
                <div className={`flex items-center gap-1 ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
                  {isPositive ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                  <span className="font-medium">
                    {isPositive ? '+' : ''}{priceChange.toFixed(2)}%
                  </span>
                </div>
              </div>
              <div className="text-right text-sm text-gray-400">
                <p>거래량: {data.stockData.volume ? (data.stockData.volume / 1_000_000).toFixed(1) + 'M' : 'N/A'}</p>
                <p>시총: ${data.stockData.marketCap ? (data.stockData.marketCap / 1_000_000_000).toFixed(1) + 'B' : 'N/A'}</p>
              </div>
            </div>
          )}
        </header>

        <section className="mb-6">
          <h2 className="text-lg font-semibold mb-3 text-gray-300">토론 참여자</h2>
          <div className="flex flex-wrap gap-2" data-testid="participants-list">
            {data.participants.map((p, idx) => {
              const isVipParticipant = isVIP(p.name, data.participants);
              return (
                <div 
                  key={idx}
                  className={`flex items-center gap-2 px-3 py-2 rounded-full ${getParticipantColor(p.name)} ${isVipParticipant ? 'ring-2 ring-yellow-400' : ''}`}
                  data-testid={`participant-${idx}`}
                >
                  {isVipParticipant ? (
                    <Star className="w-4 h-4 text-yellow-300" />
                  ) : (
                    <User className="w-4 h-4" />
                  )}
                  <span className="text-sm font-medium">{p.name}</span>
                  {isVipParticipant && (
                    <span className="text-xs bg-yellow-500 text-black px-1.5 py-0.5 rounded font-bold">VIP</span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-3 text-gray-300">토론 내용</h2>
          <div 
            ref={chatContainerRef}
            className="bg-gray-800 rounded-xl p-4 max-h-[500px] overflow-y-auto space-y-4"
            data-testid="chat-container"
          >
            {data.chat_log.map((entry, idx) => {
              const isVipSpeaker = isVIP(entry.speaker, data.participants);
              return (
                <div key={idx} className="flex gap-3" data-testid={`chat-bubble-${idx}`}>
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${getParticipantColor(entry.speaker)}`}>
                    {isVipSpeaker ? (
                      <Star className="w-5 h-5 text-yellow-300" />
                    ) : (
                      <User className="w-5 h-5" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-white">{entry.speaker}</span>
                      {isVipSpeaker && (
                        <span className="text-xs bg-yellow-500 text-black px-1.5 py-0.5 rounded font-bold">VIP</span>
                      )}
                      {data.participants.find(p => p.name === entry.speaker)?.role && (
                        <span className="text-xs text-gray-400">
                          {data.participants.find(p => p.name === entry.speaker)?.role}
                        </span>
                      )}
                    </div>
                    <div className="bg-gray-700 rounded-2xl rounded-tl-none p-3 text-gray-100 leading-relaxed">
                      {entry.text}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {data.newsSummary && (
          <section className="mt-6">
            <h2 className="text-lg font-semibold mb-3 text-gray-300">참고 뉴스</h2>
            <div className="bg-gray-800 rounded-xl p-4 text-sm text-gray-400 whitespace-pre-line" data-testid="news-summary">
              {data.newsSummary}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
