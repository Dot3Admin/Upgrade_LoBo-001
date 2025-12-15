import { useState, useEffect, useRef, useMemo } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { Target, Send, Plus, Coins, TrendingUp, BarChart3 } from "lucide-react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { useGhostWallet } from "@/hooks/useGhostWallet";
import { useTranslation } from "react-i18next";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";

interface FloatingText {
  id: number;
  text: string;
  direction: "up" | "down";
}

interface UnifiedStockPredictionModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticker: string;
  companyName: string;
  currentPrice: number;
  priceChangePercent: number;
  targetDate?: string;
  targetPriceCondition?: string;
  roundId?: number;
  ghostUserId?: string;
  userId?: string;
}

function parseAiTargetPrice(targetPriceCondition: string | undefined): number | null {
  if (!targetPriceCondition) return null;
  const match = targetPriceCondition.match(/\$?([\d.]+)/);
  return match ? parseFloat(match[1]) : null;
}

function calculateDynamicOdds(userPredictedPrice: number, aiTargetPrice: number | null, currentPrice: number, predictionPercent: number): number {
  if (aiTargetPrice) {
    const diffPercent = Math.abs(userPredictedPrice - aiTargetPrice) / currentPrice * 100;
    const odds = 1.1 + (diffPercent * 0.5);
    return Math.min(10, Math.max(1.1, Math.round(odds * 100) / 100));
  }
  const diffPercent = Math.abs(predictionPercent);
  const odds = 1.1 + (diffPercent * 0.3);
  return Math.min(8, Math.max(1.1, Math.round(odds * 100) / 100));
}

export function UnifiedStockPredictionModal({
  isOpen,
  onClose,
  ticker,
  companyName,
  currentPrice,
  priceChangePercent,
  targetDate,
  targetPriceCondition,
  roundId,
  ghostUserId,
  userId,
}: UnifiedStockPredictionModalProps) {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [predictionPercent, setPredictionPercent] = useState(0);
  const [hasVoted, setHasVoted] = useState(false);
  const [betAmount, setBetAmount] = useState(50);
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const floatingIdRef = useRef(0);
  const { user } = useGhostWallet();
  const [showChart, setShowChart] = useState(false);

  const isPalantir = ticker === 'PLTR' && roundId !== undefined;
  const currentLang = i18n.language || 'ko';

  const { data: priceHistoryData } = useQuery<{ history: Array<{ recordedAt: string; currentPrice: number; aiTargetPrice: number }> }>({
    queryKey: ['/api/palantir/price-history'],
    enabled: isOpen && showChart && isPalantir,
  });

  const aiTargetPrice = useMemo(() => {
    if (targetPriceCondition) {
      return parseAiTargetPrice(targetPriceCondition);
    }
    return currentPrice * 1.05;
  }, [targetPriceCondition, currentPrice]);

  const aiPredictionPercent = useMemo(() => {
    if (!aiTargetPrice) return 5.0;
    return ((aiTargetPrice - currentPrice) / currentPrice) * 100;
  }, [aiTargetPrice, currentPrice]);

  const actualTargetDate = useMemo(() => {
    if (targetDate) return new Date(targetDate);
    const date = new Date();
    date.setDate(date.getDate() + 6);
    return date;
  }, [targetDate]);

  useEffect(() => {
    if (isOpen) {
      setPredictionPercent(Math.round(priceChangePercent * 10) / 10);
      setBetAmount(50);
      setFloatingTexts([]);
      setHasVoted(false);
    }
  }, [isOpen, priceChangePercent]);

  const handleAddBet = () => {
    const maxBet = user?.points || 1000;
    if (betAmount + 50 > maxBet) {
      toast({
        title: t('stockPrediction.insufficientBalance'),
        description: t('stockPrediction.maxBetMessage', { max: maxBet }),
        variant: "destructive",
      });
      return;
    }
    setBetAmount(prev => prev + 50);
    const newId = ++floatingIdRef.current;
    setFloatingTexts(prev => [...prev, { id: newId, text: "+50", direction: "up" }]);
    setTimeout(() => setFloatingTexts(prev => prev.filter(f => f.id !== newId)), 800);
  };

  const handleReduceBet = () => {
    if (betAmount <= 50) {
      toast({
        title: t('stockPrediction.minBet'),
        description: t('stockPrediction.minBetMessage'),
        variant: "destructive",
      });
      return;
    }
    setBetAmount(prev => prev - 50);
    const newId = ++floatingIdRef.current;
    setFloatingTexts(prev => [...prev, { id: newId, text: "-50", direction: "down" }]);
    setTimeout(() => setFloatingTexts(prev => prev.filter(f => f.id !== newId)), 800);
  };

  const currentBalance = user?.points || 0;
  const remainingBalance = currentBalance - betAmount;
  const predictedPrice = currentPrice * (1 + predictionPercent / 100);
  
  const dynamicOdds = useMemo(() => {
    return calculateDynamicOdds(predictedPrice, aiTargetPrice, currentPrice, predictionPercent);
  }, [predictedPrice, aiTargetPrice, currentPrice, predictionPercent]);

  const potentialWinnings = Math.round(betAmount * dynamicOdds);

  const palantirVoteMutation = useMutation({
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
        title: t('stockPrediction.predictionCompleted'),
        description: t('stockPrediction.predictionRegistered', {
          ticker,
          direction: predictionPercent >= 0 ? t('stockPrediction.up') : t('stockPrediction.down'),
          percent: Math.abs(predictionPercent).toFixed(1)
        }),
      });
      setHasVoted(true);
      queryClient.invalidateQueries({ queryKey: ['/api/palantir/round'] });
      queryClient.invalidateQueries({ queryKey: ["/api/ghost/init"] });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: t('stockPrediction.error'),
        description: error?.message || "Error occurred",
        variant: "destructive",
      });
    },
  });

  const stockPredictMutation = useMutation({
    mutationFn: async (data: { ticker: string; predictedPercent: number; predictedPrice: number; betAmount: number; ghostUserId?: string; userId?: string }) => {
      const res = await fetch("/api/stock/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to place prediction");
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ghost/init"] });
      setHasVoted(true);
      toast({
        title: t('stockPrediction.predictionCompleted'),
        description: t('stockPrediction.predictionRegistered', {
          ticker,
          direction: predictionPercent >= 0 ? t('stockPrediction.up') : t('stockPrediction.down'),
          percent: Math.abs(predictionPercent).toFixed(1)
        }),
      });
      setTimeout(() => onClose(), 1500);
    },
    onError: (error: Error) => {
      toast({
        title: t('stockPrediction.error'),
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = () => {
    if (hasVoted) return;
    
    if (isPalantir && roundId) {
      const choice: "BULL" | "BEAR" = predictionPercent >= 0 ? "BULL" : "BEAR";
      palantirVoteMutation.mutate({ roundId, choice, predictionPercent, ghostUserId, userId });
    } else {
      stockPredictMutation.mutate({ ticker, predictedPercent: predictionPercent, predictedPrice, betAmount, ghostUserId, userId });
    }
  };

  const isPending = palantirVoteMutation.isPending || stockPredictMutation.isPending;
  const isBullish = predictionPercent >= 0;
  const isHighOdds = dynamicOdds >= 3.0;
  const isLowOdds = dynamicOdds <= 1.5;

  const formatDateTime = () => {
    const now = new Date();
    const locale = currentLang === 'ko' ? 'ko-KR' : currentLang === 'jp' ? 'ja-JP' : 'en-US';
    return now.toLocaleDateString(locale, { month: 'short', day: 'numeric' }) + ', ' + 
      now.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const formatTargetDate = () => {
    const locale = currentLang === 'ko' ? 'ko-KR' : currentLang === 'jp' ? 'ja-JP' : 'en-US';
    return actualTargetDate.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-[#0f172a] border-slate-700 text-white max-w-md p-0 overflow-hidden" data-testid="unified-stock-prediction-modal">
        <div className="p-6 space-y-6">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-white tracking-wide">
              {companyName.toUpperCase()} ({ticker}) {t('stockPrediction.title')}
            </h2>
          </div>

          <div className="text-center">
            <div className="flex items-baseline justify-center gap-3">
              <span className="text-5xl font-bold text-white">${currentPrice.toFixed(2)}</span>
              <div className="text-right">
                <div className={`text-sm font-medium ${priceChangePercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {priceChangePercent >= 0 ? '+' : ''}{priceChangePercent.toFixed(2)}%
                </div>
                <div className="text-xs text-slate-400">{formatDateTime()}</div>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-r from-slate-800 to-slate-700 border border-slate-600 rounded-xl p-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-cyan-400" />
                <div>
                  <div className="text-sm font-medium text-cyan-400">{t('stockPrediction.aiForecast')}</div>
                  <div className="text-[10px] text-slate-400 max-w-[140px] leading-tight">{t('stockPrediction.aiTargetDesc')}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-white">${aiTargetPrice?.toFixed(2)}</div>
                <div className={`text-sm ${aiPredictionPercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {aiPredictionPercent >= 0 ? '+' : ''}{aiPredictionPercent.toFixed(1)}% ({formatTargetDate()})
                </div>
              </div>
            </div>
            
            <button 
              onClick={() => setShowChart(!showChart)}
              className="w-full mt-3 pt-3 border-t border-slate-600 flex items-center justify-center gap-2 text-sm text-slate-400 hover:text-cyan-400 transition-colors"
              data-testid="button-toggle-chart"
            >
              <BarChart3 className="w-4 h-4" />
              {showChart ? 'Hide Chart' : t('stockPrediction.prediction')}
            </button>
            
            {showChart && isPalantir && (
              <div className="mt-3 h-32" data-testid="price-history-chart">
                {priceHistoryData?.history && priceHistoryData.history.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={priceHistoryData.history}>
                      <XAxis dataKey="recordedAt" tick={false} axisLine={{ stroke: '#475569' }} />
                      <YAxis domain={['auto', 'auto']} tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={{ stroke: '#475569' }} width={45} tickFormatter={(value) => `$${value}`} />
                      <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #475569', borderRadius: '8px', color: '#fff' }} formatter={(value: number, name: string) => [`$${value.toFixed(2)}`, name === 'currentPrice' ? 'Actual Price' : 'AI Target']} labelFormatter={(label) => new Date(label).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} />
                      <Line type="monotone" dataKey="currentPrice" stroke="#4ade80" strokeWidth={2} dot={false} name="currentPrice" />
                      <Line type="monotone" dataKey="aiTargetPrice" stroke="#a78bfa" strokeWidth={2} strokeDasharray="5 5" dot={false} name="aiTargetPrice" />
                      {aiTargetPrice && <ReferenceLine y={aiTargetPrice} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: 'AI Target', fill: '#f59e0b', fontSize: 10 }} />}
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-slate-500 text-xs">No history data available yet</div>
                )}
              </div>
            )}
          </div>

          <div className="text-center space-y-2">
            <div className="text-sm text-slate-400">
              {t('stockPrediction.expectedTarget')} <span className={`font-bold ${isBullish ? 'text-cyan-400' : 'text-red-400'}`}>${predictedPrice.toFixed(2)}</span>
            </div>
            <div className={`text-5xl font-bold ${isBullish ? 'text-green-400' : 'text-red-400'}`}>
              {predictionPercent >= 0 ? '+' : ''}{predictionPercent.toFixed(1)}%
            </div>
          </div>

          <div className="space-y-2 px-2">
            <Slider value={[predictionPercent]} onValueChange={(values) => setPredictionPercent(Math.round(values[0] * 10) / 10)} min={-20} max={20} step={0.1} className="w-full" data-testid="slider-prediction" />
            <div className="flex justify-between text-xs text-slate-500">
              <span>-20%</span>
              <span>0%</span>
              <span>+20%</span>
            </div>
          </div>

          <div className="flex flex-col items-center">
            <div className={`px-8 py-3 border-2 rounded-lg ${isHighOdds ? 'border-orange-400 text-orange-400' : isLowOdds ? 'border-blue-400 text-blue-400' : 'border-slate-500 text-white'}`}>
              <span className="text-3xl font-bold" data-testid="text-dynamic-odds">x{dynamicOdds.toFixed(2)}</span>
            </div>
            <span className="text-sm text-slate-400 mt-2">{t('stockPrediction.odds')}</span>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-slate-300">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="text-sm">{t('stockPrediction.betting')} <span className="text-amber-400 font-bold">{betAmount}</span> MANA</span>
              <span className="text-xs text-slate-500 ml-auto">(Balance: {remainingBalance.toLocaleString()} | Win: +{potentialWinnings.toLocaleString()})</span>
            </div>
            
            <div className="flex gap-2">
              <div className="relative">
                <Button variant="outline" className="h-12 px-5 bg-slate-700 border-slate-600 text-slate-300 hover:bg-red-500/20 hover:border-red-500 hover:text-red-400 font-bold" onClick={handleReduceBet} disabled={isPending || betAmount <= 50} data-testid="button-reduce-bet">-50</Button>
                {floatingTexts.filter(ft => ft.direction === "down").map((ft) => (
                  <span key={ft.id} className="absolute left-1/2 -translate-x-1/2 text-red-400 font-bold text-lg pointer-events-none" style={{ bottom: '-10px', animation: 'floatDown 0.8s ease-out forwards' }}>{ft.text}</span>
                ))}
              </div>

              <div className="relative flex-1">
                <Button variant="outline" className="w-full h-12 bg-slate-800 border-amber-500/50 text-amber-400 hover:bg-amber-500/20 hover:border-amber-500 font-bold" onClick={handleAddBet} disabled={isPending || remainingBalance < 50} data-testid="button-add-bet">
                  <Plus className="w-4 h-4 mr-1" />+50
                </Button>
                {floatingTexts.filter(ft => ft.direction === "up").map((ft) => (
                  <span key={ft.id} className="absolute left-1/2 -translate-x-1/2 text-amber-400 font-bold text-lg pointer-events-none" style={{ top: '-10px', animation: 'floatUp 0.8s ease-out forwards' }}>{ft.text}</span>
                ))}
              </div>
              
              <Button className="h-12 px-6 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-bold" onClick={handleSubmit} disabled={isPending || remainingBalance < 0} data-testid="button-submit-prediction">
                {isPending ? <span className="animate-pulse">...</span> : <><Send className="w-4 h-4 mr-2" />{t('stockPrediction.placePrediction')}</>}
              </Button>
            </div>
          </div>
        </div>
        
        <style>{`
          @keyframes floatUp { 0% { opacity: 1; transform: translateX(-50%) translateY(0); } 100% { opacity: 0; transform: translateX(-50%) translateY(-30px); } }
          @keyframes floatDown { 0% { opacity: 1; transform: translateX(-50%) translateY(0); } 100% { opacity: 0; transform: translateX(-50%) translateY(30px); } }
        `}</style>
      </DialogContent>
    </Dialog>
  );
}

export default UnifiedStockPredictionModal;
