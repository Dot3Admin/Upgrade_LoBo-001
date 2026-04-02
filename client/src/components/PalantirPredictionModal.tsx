import { useState, useEffect, useRef, useMemo } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { Target, Send, Plus, Coins, TrendingUp, BarChart3 } from "lucide-react";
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
  
  const { data: priceHistoryData } = useQuery<{ history: Array<{ recordedAt: string; currentPrice: number; aiTargetPrice: number }> }>({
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

  const isBullish = predictionPercent >= 0;
  const isHighOdds = dynamicOdds >= 3.0;
  const isLowOdds = dynamicOdds <= 1.5;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-[#0f172a] border-slate-700 text-white max-w-md p-0 overflow-hidden" data-testid="palantir-prediction-modal">
        <div className="p-6 space-y-6">
          {/* Header */}
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-white tracking-wide">
              PALANTIR (PLTR) PRICE PREDICTION
            </h2>
          </div>

          {/* Current Price Display */}
          <div className="text-center">
            <div className="flex items-baseline justify-center gap-3">
              <span className="text-5xl font-bold text-white">
                ${currentPrice.toFixed(2)}
              </span>
              <div className="text-right">
                <div className={`text-sm font-medium ${priceChangePercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {priceChangePercent >= 0 ? '+' : ''}{priceChangePercent.toFixed(2)}%
                </div>
                <div className="text-xs text-slate-400">
                  {new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })}
                </div>
              </div>
            </div>
          </div>

          {/* AI Forecast Card */}
          {aiTargetPrice && (
            <div className="bg-gradient-to-r from-slate-800 to-slate-700 border border-slate-600 rounded-xl p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-cyan-400" />
                  <div>
                    <div className="text-sm font-medium text-cyan-400">AI Forecast</div>
                    <div className="text-xs text-slate-400">AI Target:</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-white">${aiTargetPrice.toFixed(2)}</div>
                  <div className={`text-sm ${aiPredictionPercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {aiPredictionPercent >= 0 ? '+' : ''}{aiPredictionPercent.toFixed(1)}% ({new Date(targetDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})
                  </div>
                </div>
              </div>
              
              <button 
                onClick={() => setShowChart(!showChart)}
                className="w-full mt-3 pt-3 border-t border-slate-600 flex items-center justify-center gap-2 text-sm text-slate-400 hover:text-cyan-400 transition-colors"
                data-testid="button-toggle-chart"
              >
                <BarChart3 className="w-4 h-4" />
                {showChart ? 'Hide Chart' : 'Prediction'}
              </button>
              
              {showChart && (
                <div className="mt-3 h-32" data-testid="price-history-chart">
                  {priceHistoryData?.history && priceHistoryData.history.length > 0 ? (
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
                            name === 'currentPrice' ? 'Actual Price' : 'AI Target'
                          ]}
                          labelFormatter={(label) => new Date(label).toLocaleString('en-US', { 
                            month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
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
                            label={{ value: 'AI Target', fill: '#f59e0b', fontSize: 10 }}
                          />
                        )}
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-slate-500 text-xs">
                      No history data available yet
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Expected Target Section */}
          <div className="text-center space-y-2">
            <div className="text-sm text-slate-400">
              Expected Target: <span className={`font-bold ${isBullish ? 'text-cyan-400' : 'text-red-400'}`}>${predictedPrice.toFixed(2)}</span>
            </div>
            <div className={`text-5xl font-bold ${isBullish ? 'text-green-400' : 'text-red-400'}`}>
              {predictionPercent >= 0 ? '+' : ''}{predictionPercent.toFixed(1)}%
            </div>
          </div>

          {/* Prediction Slider */}
          <div className="space-y-2 px-2">
            <Slider
              value={[predictionPercent]}
              onValueChange={(values) => setPredictionPercent(Math.round(values[0] * 10) / 10)}
              min={-20}
              max={20}
              step={0.1}
              className="w-full"
              data-testid="slider-prediction"
            />
            <div className="flex justify-between text-xs text-slate-500">
              <span>-20%</span>
              <span>0%</span>
              <span>+20%</span>
            </div>
          </div>

          {/* Odds Display */}
          <div className="flex flex-col items-center">
            <div className={`px-8 py-3 border-2 rounded-lg ${
              isHighOdds 
                ? 'border-orange-400 text-orange-400' 
                : isLowOdds 
                  ? 'border-blue-400 text-blue-400' 
                  : 'border-slate-500 text-white'
            }`}>
              <span className="text-3xl font-bold" data-testid="text-dynamic-odds">x{dynamicOdds.toFixed(2)}</span>
            </div>
            <span className="text-sm text-slate-400 mt-2">Odds</span>
          </div>

          {/* Betting Section */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-slate-300">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="text-sm">Betting: <span className="text-amber-400 font-bold">{betAmount}</span> MANA</span>
              <span className="text-xs text-slate-500 ml-auto">
                (Balance: {remainingBalance.toLocaleString()} | Win: +{potentialWinnings.toLocaleString()})
              </span>
            </div>
            
            <div className="flex gap-2">
              {/* -50 Button */}
              <div className="relative">
                <Button
                  variant="outline"
                  className="h-12 px-5 bg-slate-700 border-slate-600 text-slate-300 hover:bg-red-500/20 hover:border-red-500 hover:text-red-400 font-bold"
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

              {/* +50 Button */}
              <div className="relative flex-1">
                <Button
                  variant="outline"
                  className="w-full h-12 bg-slate-800 border-amber-500/50 text-amber-400 hover:bg-amber-500/20 hover:border-amber-500 font-bold"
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
              
              {/* Place Prediction Button */}
              <Button
                className="h-12 px-6 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-bold"
                onClick={handleSubmit}
                disabled={submitVoteMutation.isPending || remainingBalance < 0}
                data-testid="button-submit-prediction"
              >
                {submitVoteMutation.isPending ? (
                  <span className="animate-pulse">...</span>
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    PLACE PREDICTION
                  </>
                )}
              </Button>
            </div>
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
      </DialogContent>
    </Dialog>
  );
}

export default PalantirPredictionModal;
