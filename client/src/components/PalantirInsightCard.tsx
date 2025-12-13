import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { TrendingUp, TrendingDown, Clock, MessageCircle, Users, ChevronDown, ChevronUp, Target, ChevronRight } from 'lucide-react';
import { apiRequest, queryClient } from '@/lib/queryClient';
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
}

export function PalantirInsightCard({ ghostUserId, userId, compact = false, onCardClick }: PalantirInsightCardProps) {
  const [expanded, setExpanded] = useState(!compact);
  const [hasVoted, setHasVoted] = useState(false);
  const [predictedPercent, setPredictedPercent] = useState('');
  const [showPredictionInput, setShowPredictionInput] = useState(false);

  const { data, isLoading, error } = useQuery<PalantirData>({
    queryKey: ['/api/palantir/round'],
    refetchInterval: 60000,
  });

  const voteMutation = useMutation({
    mutationFn: async (percentChange: number) => {
      return apiRequest('POST', '/api/palantir/vote', {
        roundId: data?.round?.id,
        predictedPercent: percentChange,
        ghostUserId,
        userId
      });
    },
    onSuccess: () => {
      setHasVoted(true);
      setShowPredictionInput(false);
      queryClient.invalidateQueries({ queryKey: ['/api/palantir/round'] });
    }
  });

  if (isLoading) {
    return (
      <Card className="bg-gradient-to-br from-slate-900 to-slate-800 border-slate-700" data-testid="palantir-card-loading">
        <CardContent className="p-4">
          <div className="animate-pulse flex space-x-4">
            <div className="flex-1 space-y-4 py-1">
              <div className="h-4 bg-slate-700 rounded w-3/4"></div>
              <div className="h-4 bg-slate-700 rounded w-1/2"></div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !data?.round) {
    return null;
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

  const handlePredictionSubmit = () => {
    const percent = parseFloat(predictedPercent);
    if (!isNaN(percent) && percent >= -99 && percent <= 99) {
      voteMutation.mutate(percent);
    }
  };

  return (
    <Card 
      className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 border-slate-700 overflow-hidden hover:border-amber-500/50 transition-all duration-200 cursor-pointer"
      data-testid="palantir-insight-card"
      onClick={handleCardClick}
    >
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="bg-amber-500/20 text-amber-400 border-amber-500/30">
              🔥 Official Weekly Match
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
            <ChevronRight className="w-4 h-4 text-slate-500" />
          </div>
        </div>
        <CardTitle className="text-lg text-white flex items-center gap-2">
          Palantir Weekly Insight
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
            Target: {round.targetPriceCondition}
          </span>
          <span className="flex items-center gap-1">
            <Target className="h-3 w-3" />
            예측 마감: {new Date(round.targetDate).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' })}
          </span>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-green-400 font-medium">📈 상승 {sentiment.bull}%</span>
            <span className="text-red-400 font-medium">{sentiment.bear}% 하락 📉</span>
          </div>
          <div className="relative h-3 bg-red-500/30 rounded-full overflow-hidden">
            <div 
              className="absolute left-0 top-0 h-full bg-gradient-to-r from-green-500 to-green-400 transition-all duration-500"
              style={{ width: `${sentiment.bull}%` }}
            />
          </div>
        </div>

        {!hasVoted && round.status === 'OPEN' && (
          <div className="space-y-3">
            {!showPredictionInput ? (
              <Button 
                className="w-full bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white font-semibold"
                onClick={(e) => { e.stopPropagation(); setShowPredictionInput(true); }}
                data-testid="start-prediction"
              >
                <Target className="h-4 w-4 mr-2" />
                주가 예측하기
              </Button>
            ) : (
              <div className="space-y-3 p-3 bg-slate-800/50 rounded-lg border border-slate-700" onClick={(e) => e.stopPropagation()}>
                <div className="text-sm text-slate-300 text-center">
                  이번 주 {round.ticker} 주가 변동을 예측하세요
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 relative">
                    <Input
                      type="number"
                      placeholder="예: -5 또는 +3"
                      value={predictedPercent}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '' || val === '-' || (parseFloat(val) >= -99 && parseFloat(val) <= 99)) {
                          setPredictedPercent(val);
                        }
                      }}
                      className="bg-slate-900 border-slate-600 text-white text-center text-lg font-bold pr-8"
                      data-testid="prediction-input"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">%</span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button 
                    variant="outline"
                    className="flex-1 border-slate-600 text-slate-400 hover:bg-slate-700"
                    onClick={(e) => { e.stopPropagation(); setShowPredictionInput(false); setPredictedPercent(''); }}
                    data-testid="cancel-prediction"
                  >
                    취소
                  </Button>
                  <Button 
                    className={`flex-1 font-semibold ${
                      parseFloat(predictedPercent) >= 0 
                        ? 'bg-green-600 hover:bg-green-700' 
                        : 'bg-red-600 hover:bg-red-700'
                    } text-white`}
                    onClick={(e) => { e.stopPropagation(); handlePredictionSubmit(); }}
                    disabled={voteMutation.isPending || predictedPercent === '' || predictedPercent === '-'}
                    data-testid="submit-prediction"
                  >
                    {voteMutation.isPending ? '제출 중...' : (
                      <>
                        {parseFloat(predictedPercent) >= 0 ? (
                          <TrendingUp className="h-4 w-4 mr-1" />
                        ) : (
                          <TrendingDown className="h-4 w-4 mr-1" />
                        )}
                        {predictedPercent}% 예측
                      </>
                    )}
                  </Button>
                </div>
                <div className="text-xs text-slate-500 text-center">
                  -99% ~ +99% 사이의 값을 입력하세요
                </div>
              </div>
            )}
          </div>
        )}

        {hasVoted && (
          <div className="text-center text-sm text-amber-400 py-2 bg-amber-500/10 rounded-lg border border-amber-500/20">
            ✓ {predictedPercent}% 예측이 등록되었습니다
          </div>
        )}

        {expanded && round.chatHistory && (round.chatHistory as ChatHistoryEntry[]).length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1 text-sm text-slate-400">
              <MessageCircle className="h-3 w-3" />
              Market Sentiment Analysis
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
                      {entry.badge}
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
      </CardContent>
    </Card>
  );
}

export default PalantirInsightCard;
