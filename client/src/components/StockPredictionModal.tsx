import { useState, useEffect, useRef, useMemo } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { Target, Send, Plus, TrendingUp, BarChart3 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useGhostWallet } from "@/hooks/useGhostWallet";
import { useTranslation } from "react-i18next";

interface FloatingText {
  id: number;
  text: string;
  direction: "up" | "down";
}

interface StockPredictionModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticker: string;
  companyName: string;
  currentPrice: number;
  priceChangePercent: number;
  ghostUserId?: string;
  userId?: string;
}

export function StockPredictionModal({
  isOpen,
  onClose,
  ticker,
  companyName,
  currentPrice,
  priceChangePercent,
  ghostUserId,
  userId,
}: StockPredictionModalProps) {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [predictionPercent, setPredictionPercent] = useState(0);
  const [hasVoted, setHasVoted] = useState(false);
  const [betAmount, setBetAmount] = useState(50);
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const floatingIdRef = useRef(0);
  const { user } = useGhostWallet();

  const currentLang = i18n.language || 'ko';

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
    
    setTimeout(() => {
      setFloatingTexts(prev => prev.filter(f => f.id !== newId));
    }, 800);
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
    
    setTimeout(() => {
      setFloatingTexts(prev => prev.filter(f => f.id !== newId));
    }, 800);
  };

  const currentBalance = user?.points || 0;
  const remainingBalance = currentBalance - betAmount;
  
  const predictedPrice = currentPrice * (1 + predictionPercent / 100);
  
  const dynamicOdds = useMemo(() => {
    const diffPercent = Math.abs(predictionPercent);
    const odds = 1.1 + (diffPercent * 0.3);
    return Math.min(8, Math.max(1.1, Math.round(odds * 100) / 100));
  }, [predictionPercent]);

  const aiTargetPrice = currentPrice * 1.05;
  const aiPredictionPercent = 5.0;
  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() + 6);

  const voteMutation = useMutation({
    mutationFn: async (data: { 
      ticker: string; 
      predictedPercent: number; 
      predictedPrice: number;
      betAmount: number;
      ghostUserId?: string;
      userId?: string;
    }) => {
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
      setTimeout(() => {
        onClose();
      }, 1500);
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
    
    voteMutation.mutate({
      ticker,
      predictedPercent: predictionPercent,
      predictedPrice,
      betAmount,
      ghostUserId,
      userId,
    });
  };

  const formatDateTime = () => {
    const now = new Date();
    const locale = currentLang === 'ko' ? 'ko-KR' : currentLang === 'jp' ? 'ja-JP' : 'en-US';
    return now.toLocaleDateString(locale, { 
      month: 'short', 
      day: 'numeric' 
    }) + ', ' + now.toLocaleTimeString(locale, { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    });
  };

  const formatTargetDate = () => {
    const locale = currentLang === 'ko' ? 'ko-KR' : currentLang === 'jp' ? 'ja-JP' : 'en-US';
    return targetDate.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-[#0f172a] border-slate-700 text-white max-w-md p-0 overflow-hidden">
        <div className="p-5 space-y-5">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-yellow-400" />
            <h2 className="text-lg font-bold tracking-wide">
              {companyName.toUpperCase()} ({ticker}) {t('stockPrediction.title')}
            </h2>
          </div>

          <div className="text-center py-2">
            <div className="flex items-baseline justify-center gap-3">
              <span className="text-4xl font-bold text-white">${currentPrice.toFixed(2)}</span>
              <div className="text-right">
                <span className={`text-sm font-medium ${priceChangePercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {priceChangePercent >= 0 ? '+' : ''}{priceChangePercent.toFixed(2)}%
                </span>
                <p className="text-xs text-slate-400">{formatDateTime()}</p>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-r from-slate-800 to-slate-700 border border-slate-600 rounded-xl p-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-cyan-400" />
                <div>
                  <div className="text-sm font-medium text-cyan-400">{t('stockPrediction.aiForecast')}</div>
                  <div className="text-xs text-slate-400">{t('stockPrediction.aiTarget')}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-white">${aiTargetPrice.toFixed(2)}</div>
                <div className="text-sm text-green-400">
                  +{aiPredictionPercent.toFixed(1)}% ({formatTargetDate()})
                </div>
              </div>
            </div>
            
            <button 
              className="w-full mt-3 pt-3 border-t border-slate-600 flex items-center justify-center gap-2 text-sm text-slate-400 hover:text-cyan-400 transition-colors"
              data-testid="button-toggle-prediction"
            >
              <BarChart3 className="w-4 h-4" />
              {t('stockPrediction.prediction')}
            </button>
          </div>

          <div className="text-center space-y-2">
            <div className="text-slate-400 text-sm">
              {t('stockPrediction.expectedTarget')} <span className="text-cyan-400 font-semibold">${predictedPrice.toFixed(2)}</span>
            </div>
            
            <div className={`text-5xl font-bold ${predictionPercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {predictionPercent >= 0 ? '+' : ''}{predictionPercent.toFixed(1)}%
            </div>
          </div>

          <div className="px-2 space-y-2">
            <Slider
              value={[predictionPercent]}
              onValueChange={(value) => setPredictionPercent(value[0])}
              min={-20}
              max={20}
              step={0.5}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-slate-500 px-1">
              <span>-20%</span>
              <span>0%</span>
              <span>+20%</span>
            </div>
          </div>

          <div className="flex justify-center">
            <div className="border-2 border-slate-600 rounded-lg px-6 py-3 text-center">
              <div className="text-2xl font-bold text-white">x{dynamicOdds.toFixed(2)}</div>
              <div className="text-xs text-slate-400">{t('stockPrediction.odds')}</div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-full bg-gradient-to-r from-orange-400 to-yellow-400 flex items-center justify-center">
                <span className="text-[10px] font-bold text-white">M</span>
              </div>
              <span className="text-sm text-slate-300">
                {t('stockPrediction.betting')} <span className="text-orange-400 font-bold">{betAmount}</span> MANA
              </span>
            </div>
            
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={handleReduceBet}
                className="flex-1 h-12 bg-slate-700/50 border-slate-600 text-slate-300 hover:bg-slate-700 hover:text-white font-medium"
                data-testid="stock-reduce-bet"
              >
                -50
              </Button>
              
              <div className="flex-1 relative">
                <Button
                  variant="outline"
                  onClick={handleAddBet}
                  className="w-full h-12 bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100 font-medium"
                  data-testid="stock-add-bet"
                >
                  <Plus className="w-4 h-4 mr-1" />
                  +50
                </Button>
                {floatingTexts.map(ft => (
                  <span 
                    key={ft.id}
                    className={`absolute left-1/2 top-0 font-bold ${ft.direction === 'up' ? 'text-green-400' : 'text-red-400'}`}
                    style={{
                      animation: ft.direction === 'up' ? 'floatUp 0.8s ease-out forwards' : 'floatDown 0.8s ease-out forwards'
                    }}
                  >
                    {ft.text}
                  </span>
                ))}
              </div>
              
              <Button
                onClick={handleSubmit}
                disabled={voteMutation.isPending || hasVoted || remainingBalance < 0}
                className="flex-[1.5] h-12 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 text-white font-bold rounded-lg"
                data-testid="stock-submit-prediction"
              >
                {voteMutation.isPending ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : hasVoted ? (
                  t('stockPrediction.completed')
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    {t('stockPrediction.placePrediction')}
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

export default StockPredictionModal;
