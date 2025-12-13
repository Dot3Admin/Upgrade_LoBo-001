import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Clock, MessageCircle, Users, ChevronRight, Target } from 'lucide-react';
import type { ChatHistoryEntry } from '@shared/schema';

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

export function PalantirInsightCard({ ghostUserId, userId, compact = false, onCardClick, languageCode = 'en' }: PalantirInsightCardProps) {
  const [expanded, setExpanded] = useState(!compact);

  const { data, isLoading, error } = useQuery<PalantirData>({
    queryKey: [`/api/palantir/round?lang=${languageCode}`],
    refetchInterval: 60000,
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
              🔥 공식 주간 매치
            </Badge>
            <div className="h-5 w-12 bg-slate-700 rounded animate-pulse"></div>
          </div>
          <div className="h-4 w-8 bg-slate-700 rounded animate-pulse"></div>
        </div>
        <CardTitle className="text-lg text-white flex items-center gap-2">
          팔란티어 주간 인사이트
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
  
  if (error || !data?.round) {
    console.log('[PalantirCard] No round data - showing skeleton');
    return renderLoadingSkeleton();
  }

  const { round, sentiment } = data;
  const priceChange = parseFloat(round.priceChangePercent || '0');
  const isBullish = priceChange >= 0;
  const currentPrice = parseFloat(round.currentPrice || '0');

  const handleCardClick = () => {
    if (onCardClick && round) {
      const question = `팔란티어(PLTR) 주가가 이번 주 어떻게 될까? 현재 $${currentPrice.toFixed(2)} (${isBullish ? '+' : ''}${priceChange.toFixed(2)}%)`;
      onCardClick(question, round);
    }
  };

  const getBadgeTypeKorean = (badgeType: string): string => {
    switch (badgeType) {
      case 'bullish': return '상승';
      case 'bearish': return '하락';
      default: return '중립';
    }
  };

  const translateBadge = (badge: string): string => {
    if (badge.includes('Sharp Drop')) {
      return badge.replace('Sharp Drop', '급락');
    }
    if (badge.includes('Sharp Rise')) {
      return badge.replace('Sharp Rise', '급등');
    }
    if (badge.includes('Steady')) {
      return badge.replace('Steady', '보합');
    }
    if (badge.includes('Volatile')) {
      return badge.replace('Volatile', '변동성');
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
              🔥 공식 주간 매치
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
          팔란티어 주간 인사이트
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
            목표: {round.targetPriceCondition}
          </span>
          <span className="flex items-center gap-1">
            <Target className="h-3 w-3" />
            마감: {new Date(round.targetDate).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' })}
          </span>
        </div>

        {expanded && round.chatHistory && (round.chatHistory as ChatHistoryEntry[]).length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1 text-sm text-slate-400">
              <MessageCircle className="h-3 w-3" />
              시장 심리 분석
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
          카드를 클릭하여 전문가 토론을 보고 예측에 참여하세요
        </div>
      </CardContent>
    </Card>
  );
}

export default PalantirInsightCard;
