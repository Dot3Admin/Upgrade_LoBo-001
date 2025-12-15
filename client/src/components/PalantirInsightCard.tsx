import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Clock, MessageCircle, Users, ChevronRight, Target } from 'lucide-react';
import type { ChatHistoryEntry } from '@shared/schema';
import { StockChatModal } from './StockChatModal';

interface PredictionRound {
  id: number;
  ticker: string;
  status: string;
  targetPriceCondition: string;
  targetDate: string;
  startPrice: string;
  currentPrice: string;
  priceChangePercent: string;
  bullVotes: number;
  bearVotes: number;
  chatHistory: ChatHistoryEntry[];
  winnerSide: string | null;
  createdAt: string;
}

interface PalantirData {
  round: PredictionRound | null;
  sentiment: { bull: number; bear: number };
  message?: string;
}

interface PalantirInsightCardProps {
  ghostUserId?: string;
  userId?: string;
  compact?: boolean;
  onCardClick?: (question: string, roundData: PredictionRound) => void;
  languageCode?: string;
}

// Translations for PalantirInsightCard
const PALANTIR_TRANSLATIONS: Record<string, {
  officialWeeklyMatch: string;
  palantirWeeklyInsight: string;
  target: string;
  deadline: string;
  marketSentimentAnalysis: string;
  clickToJoinDiscussion: string;
  completed: string;
  rise: string;
  fall: string;
  neutral: string;
  sharpDrop: string;
  sharpRise: string;
  steady: string;
  volatile: string;
  questionTemplate: string;
}> = {
  ko: {
    officialWeeklyMatch: '공식 주간 매치',
    palantirWeeklyInsight: '팔란티어 주간 인사이트',
    target: '목표',
    deadline: '마감',
    marketSentimentAnalysis: '시장 심리 분석',
    clickToJoinDiscussion: '카드를 클릭하여 전문가 토론을 보고 예측에 참여하세요',
    completed: '완료',
    rise: '상승',
    fall: '하락',
    neutral: '중립',
    sharpDrop: '급락',
    sharpRise: '급등',
    steady: '보합',
    volatile: '변동성',
    questionTemplate: '팔란티어(PLTR) 주가가 이번 주 어떻게 될까? 현재 ${price} (${change})',
  },
  en: {
    officialWeeklyMatch: 'Official Weekly Match',
    palantirWeeklyInsight: 'Palantir Weekly Insight',
    target: 'Target',
    deadline: 'Deadline',
    marketSentimentAnalysis: 'Market Sentiment Analysis',
    clickToJoinDiscussion: 'Click the card to view expert discussion and join predictions',
    completed: 'Done',
    rise: 'Rise',
    fall: 'Fall',
    neutral: 'Neutral',
    sharpDrop: 'Sharp Drop',
    sharpRise: 'Sharp Rise',
    steady: 'Steady',
    volatile: 'Volatile',
    questionTemplate: "What will happen to Palantir (PLTR) stock this week? Currently ${price} (${change})",
  },
  ja: {
    officialWeeklyMatch: '公式週間マッチ',
    palantirWeeklyInsight: 'パランティア週間インサイト',
    target: '目標',
    deadline: '締切',
    marketSentimentAnalysis: '市場センチメント分析',
    clickToJoinDiscussion: 'カードをクリックして専門家の討論を見て予測に参加',
    completed: '完了',
    rise: '上昇',
    fall: '下落',
    neutral: '中立',
    sharpDrop: '急落',
    sharpRise: '急騰',
    steady: '横ばい',
    volatile: 'ボラティリティ',
    questionTemplate: 'パランティア（PLTR）の株価は今週どうなる？現在 ${price} (${change})',
  },
  zh: {
    officialWeeklyMatch: '官方周赛',
    palantirWeeklyInsight: 'Palantir周度洞察',
    target: '目标',
    deadline: '截止',
    marketSentimentAnalysis: '市场情绪分析',
    clickToJoinDiscussion: '点击卡片查看专家讨论并参与预测',
    completed: '完成',
    rise: '上涨',
    fall: '下跌',
    neutral: '中性',
    sharpDrop: '暴跌',
    sharpRise: '暴涨',
    steady: '稳定',
    volatile: '波动',
    questionTemplate: 'Palantir (PLTR) 本周股价走势如何？当前 ${price} (${change})',
  },
};

const getPalantirTranslations = (languageCode: string) => {
  return PALANTIR_TRANSLATIONS[languageCode] || PALANTIR_TRANSLATIONS['en'];
};

export function PalantirInsightCard({ ghostUserId, userId, compact = false, onCardClick, languageCode = 'en' }: PalantirInsightCardProps) {
  const [expanded, setExpanded] = useState(!compact);
  const [isStockChatOpen, setIsStockChatOpen] = useState(false);
  const t = getPalantirTranslations(languageCode);

  const { data, isLoading, error, refetch } = useQuery<PalantirData>({
    queryKey: ['/api/palantir/round', languageCode],
    queryFn: async () => {
      const response = await fetch(`/api/palantir/round?lang=${languageCode}`);
      if (!response.ok) {
        throw new Error(`Failed to fetch: ${response.status}`);
      }
      return response.json();
    },
    refetchInterval: 60000,
    staleTime: 30000,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
  });

  const renderLoadingSkeleton = () => (
    <Card 
      className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 border-slate-700 overflow-hidden"
      data-testid="palantir-card-loading"
    >
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="bg-amber-500/20 text-amber-400 border-amber-500/30">
              🔥 {t.officialWeeklyMatch}
            </Badge>
            <div className="h-5 w-12 bg-slate-700 rounded animate-pulse"></div>
          </div>
          <div className="h-4 w-8 bg-slate-700 rounded animate-pulse"></div>
        </div>
        <CardTitle className="text-lg text-white flex items-center gap-2">
          {t.palantirWeeklyInsight}
          <span className="h-4 w-32 bg-slate-700 rounded animate-pulse inline-block"></span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="h-4 w-40 bg-slate-700 rounded animate-pulse"></div>
          <div className="h-4 w-28 bg-slate-700 rounded animate-pulse"></div>
        </div>
        <div className="space-y-2">
          <div className="h-4 w-24 bg-slate-700 rounded animate-pulse"></div>
          <div className="h-48 rounded-md border border-slate-700 bg-slate-900/50 p-3 space-y-3">
            <div className="flex items-center gap-2">
              <div className="h-5 w-20 bg-slate-700 rounded animate-pulse"></div>
              <div className="h-4 w-16 bg-slate-700 rounded animate-pulse"></div>
            </div>
            <div className="space-y-2">
              <div className="h-4 bg-slate-700 rounded w-full animate-pulse"></div>
              <div className="h-4 bg-slate-700 rounded w-5/6 animate-pulse"></div>
              <div className="h-4 bg-slate-700 rounded w-4/6 animate-pulse"></div>
            </div>
            <div className="flex items-center gap-2 mt-4">
              <div className="h-5 w-20 bg-slate-700 rounded animate-pulse"></div>
              <div className="h-4 w-16 bg-slate-700 rounded animate-pulse"></div>
            </div>
            <div className="space-y-2">
              <div className="h-4 bg-slate-700 rounded w-full animate-pulse"></div>
              <div className="h-4 bg-slate-700 rounded w-3/4 animate-pulse"></div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  if (isLoading) {
    return renderLoadingSkeleton();
  }

  console.log('[PalantirCard] Debug:', { data, error, isLoading, languageCode, hasRound: !!data?.round });
  
  // Show error state with retry button
  if (error) {
    console.log('[PalantirCard] Error fetching data:', error);
    return (
      <Card 
        className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 border-slate-700 overflow-hidden"
        data-testid="palantir-card-error"
      >
        <CardHeader className="pb-2">
          <Badge variant="secondary" className="bg-amber-500/20 text-amber-400 border-amber-500/30 w-fit">
            🔥 {t.officialWeeklyMatch}
          </Badge>
          <CardTitle className="text-lg text-white">{t.palantirWeeklyInsight}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center py-8 gap-3">
          <p className="text-sm text-slate-400">Failed to load data</p>
          <button 
            onClick={() => refetch()}
            className="px-4 py-2 bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 rounded-lg text-sm transition-colors"
            data-testid="button-retry-palantir"
          >
            Retry
          </button>
        </CardContent>
      </Card>
    );
  }
  
  if (!data?.round) {
    console.log('[PalantirCard] No round data - showing skeleton');
    return renderLoadingSkeleton();
  }

  const { round, sentiment } = data;
  const priceChange = parseFloat(round.priceChangePercent || '0');
  const isBullish = priceChange >= 0;
  const currentPrice = parseFloat(round.currentPrice || '0');

  const handleCardClick = () => {
    if (onCardClick && round) {
      const priceStr = `$${currentPrice.toFixed(2)}`;
      const changeStr = `${isBullish ? '+' : ''}${priceChange.toFixed(2)}%`;
      const question = t.questionTemplate
        .replace('${price}', priceStr)
        .replace('${change}', changeStr);
      onCardClick(question, round);
    } else {
      setIsStockChatOpen(true);
    }
  };

  const getBadgeTypeLabel = (badgeType: string): string => {
    switch (badgeType) {
      case 'bullish': return t.rise;
      case 'bearish': return t.fall;
      default: return t.neutral;
    }
  };

  const translateBadge = (badge: string): string => {
    if (badge.includes('Sharp Drop')) {
      return badge.replace('Sharp Drop', t.sharpDrop);
    }
    if (badge.includes('Sharp Rise')) {
      return badge.replace('Sharp Rise', t.sharpRise);
    }
    if (badge.includes('Steady')) {
      return badge.replace('Steady', t.steady);
    }
    if (badge.includes('Volatile')) {
      return badge.replace('Volatile', t.volatile);
    }
    return badge;
  };

  return (
    <Card 
      className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 border-slate-700 overflow-hidden hover:border-amber-500/50 transition-all duration-200 cursor-pointer group"
      data-testid="palantir-insight-card"
      onClick={handleCardClick}
    >
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="bg-amber-500/20 text-amber-400 border-amber-500/30">
              🔥 {t.officialWeeklyMatch}
            </Badge>
            <Badge variant="outline" className="text-xs border-slate-600 text-slate-400">
              {round.ticker}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 text-xs text-slate-500">
              <Users className="h-3 w-3" />
              {round.bullVotes + round.bearVotes}
            </span>
            <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-amber-400 transition-colors" />
          </div>
        </div>
        <CardTitle className="text-lg text-white flex items-center gap-2">
          {t.palantirWeeklyInsight}
          <span className={`text-sm font-normal ${isBullish ? 'text-green-400' : 'text-red-400'}`}>
            ${currentPrice.toFixed(2)}
            <span className="ml-1">
              ({isBullish ? '+' : ''}{priceChange.toFixed(2)}%)
            </span>
          </span>
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex items-center justify-between text-sm text-slate-400">
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {t.target}: {round.targetPriceCondition}
          </span>
          <span className="flex items-center gap-1">
            <Target className="h-3 w-3" />
            {t.deadline}: {new Date(round.targetDate).toLocaleDateString(languageCode === 'ko' ? 'ko-KR' : languageCode === 'ja' ? 'ja-JP' : languageCode === 'zh' ? 'zh-CN' : 'en-US', { month: 'short', day: 'numeric' })}
          </span>
        </div>

        {expanded && round.chatHistory && (round.chatHistory as ChatHistoryEntry[]).length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1 text-sm text-slate-400">
              <MessageCircle className="h-3 w-3" />
              {t.marketSentimentAnalysis}
            </div>
            <ScrollArea className="h-48 rounded-md border border-slate-700 bg-slate-900/50 p-3">
              {(round.chatHistory as ChatHistoryEntry[]).map((entry, idx) => (
                <div key={idx} className="mb-4 last:mb-0">
                  <div className="flex items-center gap-2 mb-2">
                    <Badge 
                      variant="outline" 
                      className={`text-xs ${
                        entry.badgeType === 'bullish' 
                          ? 'border-green-500/50 text-green-400 bg-green-500/10'
                          : entry.badgeType === 'bearish'
                            ? 'border-red-500/50 text-red-400 bg-red-500/10'
                            : 'border-slate-500/50 text-slate-400 bg-slate-500/10'
                      }`}
                    >
                      {translateBadge(entry.badge)}
                    </Badge>
                    <span className="text-xs text-slate-500">{entry.time}</span>
                  </div>
                  {entry.speakers.map((speaker, sIdx) => (
                    <div key={sIdx} className="flex gap-2 mb-2 last:mb-0">
                      <div 
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                          speaker.role === 'BULL' 
                            ? 'bg-green-500/20 text-green-400' 
                            : 'bg-red-500/20 text-red-400'
                        }`}
                      >
                        {speaker.name.charAt(0)}
                      </div>
                      <div className="flex-1">
                        <div className={`text-xs font-medium ${
                          speaker.role === 'BULL' ? 'text-green-400' : 'text-red-400'
                        }`}>
                          {speaker.name}
                        </div>
                        <div className="text-sm text-slate-300">{speaker.message}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </ScrollArea>
          </div>
        )}

        <div className="text-center text-xs text-slate-500 pt-2 border-t border-slate-700">
          {t.clickToJoinDiscussion}
        </div>
      </CardContent>

      <StockChatModal
        isOpen={isStockChatOpen}
        onClose={() => setIsStockChatOpen(false)}
        ticker={round.ticker}
        tickerName={t.palantirWeeklyInsight}
        language={languageCode === 'ko' ? 'ko' : 'en'}
      />
    </Card>
  );
}

export default PalantirInsightCard;
