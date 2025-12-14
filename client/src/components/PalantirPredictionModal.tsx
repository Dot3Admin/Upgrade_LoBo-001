import { useState, useEffect, useRef, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { TrendingUp, TrendingDown, Target, ChevronUp, ChevronDown, Send, Plus, Coins, Sparkles, BarChart3 } from "lucide-react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { useGhostWallet } from "@/hooks/useGhostWallet";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";

interface FloatingText {
  id: number;
  text: string;
  direction: "up" | "down";
}

interface PalantirPredictionModalProps {
  isOpen: boolean;
  onClose: () => void;
  roundId: number;
  currentPrice: number;
  priceChangePercent: number;
  targetDate: string;
  targetPriceCondition: string;
  ghostUserId?: string;
  userId?: string;
}

function parseAiTargetPrice(targetPriceCondition: string | undefined): number | null {
  if (!targetPriceCondition) return null;
  const match = targetPriceCondition.match(/\$?([\d.]+)/);
  return match ? parseFloat(match[1]) : null;
}

function calculateDynamicOdds(userPredictedPrice: number, aiTargetPrice: number, currentPrice: number): number {
  const diffPercent = Math.abs(userPredictedPrice - aiTargetPrice) / currentPrice * 100;
  const odds = 1.1 + (diffPercent * 0.5);
  return Math.min(10, Math.max(1.1, Math.round(odds * 100) / 100));
}

export function PalantirPredictionModal({
  isOpen,
  onClose,
  roundId,
  currentPrice,
  priceChangePercent,
  targetDate,
  targetPriceCondition,
  ghostUserId,
  userId,
}: PalantirPredictionModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [predictionPercent, setPredictionPercent] = useState(0);
  const [hasVoted, setHasVoted] = useState(false);
  const [betAmount, setBetAmount] = useState(50);
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const floatingIdRef = useRef(0);
  const { user } = useGhostWallet();
  const [showChart, setShowChart] = useState(false);
  
  const { data: priceHistoryData } = useQuery({
    queryKey: ['/api/palantir/price-history'],
    enabled: isOpen && showChart,
  });
  
  const aiTargetPrice = useMemo(() => parseAiTargetPrice(targetPriceCondition), [targetPriceCondition]);
  const aiPredictionPercent = useMemo(() => {
    if (!aiTargetPrice) return 0;
    return ((aiTargetPrice - currentPrice) / currentPrice) * 100;
  }, [aiTargetPrice, currentPrice]);

  useEffect(() => {
    if (isOpen) {
      setPredictionPercent(Math.round(priceChangePercent * 10) / 10);
      setBetAmount(50);
      setFloatingTexts([]);
    }
  }, [isOpen, priceChangePercent]);

  const handleAddBet = () => {
    const maxBet = user?.points || 1000;
    if (betAmount + 50 > maxBet) {
      toast({
        title: "잔액 부족",
        description: `최대 ${maxBet} MANA까지 배팅 가능합니다.`,
        variant: "destructive",
      });
      return;
    }
    
    setBetAmount(prev => prev + 50);
    
    const newId = ++floatingIdRef.current;
    setFloatingTexts(prev => [...prev, { id: newId, text: "+50", direction: "up" }]);
    
    setTimeout(() => {
      setFloatingTexts(prev => prev.filter(f => f.id !== newId));
    }, 800);
  };

  const handleReduceBet = () => {
    if (betAmount <= 50) {
      toast({
        title: "최소 배팅",
        description: "최소 배팅 금액은 50 MANA입니다.",
        variant: "destructive",
      });
      return;
    }
    
    setBetAmount(prev => prev - 50);
    
    const newId = ++floatingIdRef.current;
    setFloatingTexts(prev => [...prev, { id: newId, text: "-50", direction: "down" }]);
    
    setTimeout(() => {
      setFloatingTexts(prev => prev.filter(f => f.id !== newId));
    }, 800);
  };

  const currentBalance = user?.points || 0;
  const remainingBalance = currentBalance - betAmount;
  
  const predictedPrice = currentPrice * (1 + predictionPercent / 100);
  const dynamicOdds = useMemo(() => {
    if (!aiTargetPrice) return 1.95;
    return calculateDynamicOdds(predictedPrice, aiTargetPrice, currentPrice);
  }, [predictedPrice, aiTargetPrice, currentPrice]);
  
  const potentialWinnings = Math.round(betAmount * dynamicOdds);

  const submitVoteMutation = useMutation({
    mutationFn: async (data: { roundId: number; choice: "BULL" | "BEAR"; predictionPercent: number; ghostUserId?: string; userId?: string }) => {
      const response = await fetch('/api/palantir/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to submit vote');
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "🎯 예측 제출 완료!",
        description: `${predictionPercent >= 0 ? '+' : ''}${predictionPercent.toFixed(1)}% 예측이 등록되었습니다.`,
      });
      setHasVoted(true);
      queryClient.invalidateQueries({ queryKey: ['/api/palantir/round'] });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "예측 실패",
        description: error?.message || "이미 투표하셨거나 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = () => {
    const choice: "BULL" | "BEAR" = predictionPercent >= 0 ? "BULL" : "BEAR";
    submitVoteMutation.mutate({
      roundId,
      choice,
      predictionPercent,
      ghostUserId,
      userId,
    });
  };

  const adjustPrediction = (delta: number) => {
    setPredictionPercent(prev => {
      const newValue = Math.round((prev + delta) * 10) / 10;
      return Math.max(-20, Math.min(20, newValue));
    });
  };

  const isBullish = predictionPercent >= 0;
  const isHighOdds = dynamicOdds >= 3.0;
  const isLowOdds = dynamicOdds <= 1.5;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 border-slate-700 text-white max-w-md" data-testid="palantir-prediction-modal">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Target className="w-5 h-5 text-amber-400" />
            팔란티어 주가 예측
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="text-center space-y-2">
            <div className="text-3xl font-bold text-white">
              ${currentPrice.toFixed(2)}
            </div>
            <div className={`text-sm ${priceChangePercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              현재 {priceChangePercent >= 0 ? '+' : ''}{priceChangePercent.toFixed(2)}%
            </div>
          </div>
          
          {aiTargetPrice && (
            <div className="bg-gradient-to-r from-purple-500/20 to-blue-500/20 border border-purple-500/30 rounded-lg p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  <span className="text-sm text-purple-300">AI 예측 목표가</span>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold text-purple-200">${aiTargetPrice.toFixed(2)}</div>
                  <div className={`text-xs ${aiPredictionPercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {aiPredictionPercent >= 0 ? '+' : ''}{aiPredictionPercent.toFixed(1)}%
                  </div>
                </div>
              </div>
              
              <button 
                onClick={() => setShowChart(!showChart)}
                className="w-full mt-2 pt-2 border-t border-purple-500/20 flex items-center justify-center gap-1 text-xs text-purple-400 hover:text-purple-300 transition-colors"
                data-testid="button-toggle-chart"
              >
                <BarChart3 className="w-3 h-3" />
                {showChart ? '차트 숨기기' : '가격 추이 보기'}
              </button>
              
              {showChart && (
                <div className="mt-3 h-32" data-testid="price-history-chart">
                  {priceHistoryData?.history?.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={priceHistoryData.history}>
                        <XAxis 
                          dataKey="recordedAt" 
                          tick={false}
                          axisLine={{ stroke: '#475569' }}
                        />
                        <YAxis 
                          domain={['auto', 'auto']}
                          tick={{ fill: '#94a3b8', fontSize: 10 }}
                          axisLine={{ stroke: '#475569' }}
                          width={45}
                          tickFormatter={(value) => `$${value}`}
                        />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: '#1e293b', 
                            border: '1px solid #475569',
                            borderRadius: '8px',
                            color: '#fff'
                          }}
                          formatter={(value: number, name: string) => [
                            `$${value.toFixed(2)}`,
                            name === 'currentPrice' ? '실제 가격' : 'AI 목표가'
                          ]}
                          labelFormatter={(label) => new Date(label).toLocaleString('ko-KR', { 
                            month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                          })}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="currentPrice" 
                          stroke="#4ade80" 
                          strokeWidth={2}
                          dot={false}
                          name="currentPrice"
                        />
                        <Line 
                          type="monotone" 
                          dataKey="aiTargetPrice" 
                          stroke="#a78bfa" 
                          strokeWidth={2}
                          strokeDasharray="5 5"
                          dot={false}
                          name="aiTargetPrice"
                        />
                        {aiTargetPrice && (
                          <ReferenceLine 
                            y={aiTargetPrice} 
                            stroke="#f59e0b" 
                            strokeDasharray="3 3"
                            label={{ value: 'AI 목표', fill: '#f59e0b', fontSize: 10 }}
                          />
                        )}
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-slate-500 text-xs">
                      아직 히스토리 데이터가 없습니다
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="bg-slate-800/50 rounded-xl p-4 space-y-4">
            <div className="text-center">
              <div className="text-sm text-slate-400 mb-2">마감일까지 예상 변동률</div>
              <div className="flex items-center justify-center gap-4">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-10 w-10 rounded-full border-slate-600 hover:bg-red-500/20 hover:border-red-500"
                  onClick={() => adjustPrediction(-1)}
                  data-testid="button-decrease-1"
                >
                  <ChevronDown className="h-5 w-5" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 rounded-full border-slate-600 hover:bg-red-500/20 hover:border-red-500"
                  onClick={() => adjustPrediction(-0.1)}
                  data-testid="button-decrease-01"
                >
                  <span className="text-xs">-0.1</span>
                </Button>
                <div className={`text-4xl font-bold min-w-[120px] text-center ${isBullish ? 'text-green-400' : 'text-red-400'}`}>
                  {predictionPercent >= 0 ? '+' : ''}{predictionPercent.toFixed(1)}%
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 rounded-full border-slate-600 hover:bg-green-500/20 hover:border-green-500"
                  onClick={() => adjustPrediction(0.1)}
                  data-testid="button-increase-01"
                >
                  <span className="text-xs">+0.1</span>
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-10 w-10 rounded-full border-slate-600 hover:bg-green-500/20 hover:border-green-500"
                  onClick={() => adjustPrediction(1)}
                  data-testid="button-increase-1"
                >
                  <ChevronUp className="h-5 w-5" />
                </Button>
              </div>
            </div>

            <div className="relative pt-2">
              <Slider
                value={[predictionPercent]}
                onValueChange={(values) => setPredictionPercent(Math.round(values[0] * 10) / 10)}
                min={-20}
                max={20}
                step={0.1}
                className="w-full"
                data-testid="slider-prediction"
              />
              <div className="flex justify-between text-xs text-slate-500 mt-1">
                <span>-20%</span>
                <span>0%</span>
                <span>+20%</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-700">
              <div className="text-sm text-slate-400">예상 목표가</div>
              <div className={`text-lg font-bold ${isBullish ? 'text-green-400' : 'text-red-400'}`}>
                ${predictedPrice.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-sm text-slate-400">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className={`${isBullish ? 'border-green-500/50 text-green-400 bg-green-500/10' : 'border-red-500/50 text-red-400 bg-red-500/10'}`}>
                {isBullish ? <TrendingUp className="w-3 h-3 mr-1" /> : <TrendingDown className="w-3 h-3 mr-1" />}
                {isBullish ? '상승' : '하락'} 예측
              </Badge>
              <span className="text-xs">
                마감: {new Date(targetDate).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            <Badge 
              variant="outline" 
              className={`font-bold ${
                isHighOdds 
                  ? 'border-orange-500/50 text-orange-400 bg-orange-500/10 animate-pulse' 
                  : isLowOdds 
                    ? 'border-blue-500/50 text-blue-400 bg-blue-500/10' 
                    : 'border-yellow-500/50 text-yellow-400 bg-yellow-500/10'
              }`}
              data-testid="badge-dynamic-odds"
            >
              x{dynamicOdds.toFixed(2)}
            </Badge>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm px-1">
              <div className="flex items-center gap-2 text-slate-400">
                <Coins className="w-4 h-4 text-amber-400" />
                <span>배팅: <span className="text-amber-400 font-bold">{betAmount}</span> MANA</span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="text-slate-500">
                  잔액: <span className={remainingBalance < 0 ? 'text-red-400' : 'text-slate-300'}>{remainingBalance.toLocaleString()}</span>
                </span>
                <span className="text-green-400">
                  수익: +{potentialWinnings.toLocaleString()}
                </span>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-2">
              <div className="flex gap-1">
                <div className="relative w-[30%]">
                  <Button
                    variant="outline"
                    className="w-full h-12 border-slate-600 text-slate-400 hover:bg-red-500/20 hover:border-red-500 hover:text-red-400 font-bold px-2"
                    onClick={handleReduceBet}
                    disabled={submitVoteMutation.isPending || betAmount <= 50}
                    data-testid="button-reduce-bet"
                  >
                    -50
                  </Button>
                  {floatingTexts.filter(ft => ft.direction === "down").map((ft) => (
                    <span
                      key={ft.id}
                      className="absolute left-1/2 -translate-x-1/2 text-red-400 font-bold text-lg pointer-events-none"
                      style={{
                        bottom: '-10px',
                        animation: 'floatDown 0.8s ease-out forwards',
                      }}
                    >
                      {ft.text}
                    </span>
                  ))}
                </div>
                <div className="relative flex-1">
                  <Button
                    variant="outline"
                    className="w-full h-12 border-amber-500/50 text-amber-400 hover:bg-amber-500/20 hover:border-amber-500 font-bold"
                    onClick={handleAddBet}
                    disabled={submitVoteMutation.isPending || remainingBalance < 50}
                    data-testid="button-add-bet"
                  >
                    <Plus className="w-4 h-4 mr-1" />
                    +50
                  </Button>
                  {floatingTexts.filter(ft => ft.direction === "up").map((ft) => (
                    <span
                      key={ft.id}
                      className="absolute left-1/2 -translate-x-1/2 text-amber-400 font-bold text-lg pointer-events-none"
                      style={{
                        top: '-10px',
                        animation: 'floatUp 0.8s ease-out forwards',
                      }}
                    >
                      {ft.text}
                    </span>
                  ))}
                </div>
              </div>
              
              <Button
                className="w-full h-12 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-medium"
                onClick={handleSubmit}
                disabled={submitVoteMutation.isPending || remainingBalance < 0}
                data-testid="button-submit-prediction"
              >
                {submitVoteMutation.isPending ? (
                  <span className="animate-pulse">제출 중...</span>
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    예측 제출하기
                  </>
                )}
              </Button>
            </div>
          </div>
          
          <style>{`
            @keyframes floatUp {
              0% {
                opacity: 1;
                transform: translateX(-50%) translateY(0);
              }
              100% {
                opacity: 0;
                transform: translateX(-50%) translateY(-30px);
              }
            }
            @keyframes floatDown {
              0% {
                opacity: 1;
                transform: translateX(-50%) translateY(0);
              }
              100% {
                opacity: 0;
                transform: translateX(-50%) translateY(30px);
              }
            }
          `}</style>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default PalantirPredictionModal;
