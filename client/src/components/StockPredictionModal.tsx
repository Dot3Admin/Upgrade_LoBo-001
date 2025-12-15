import { useState, useEffect, useRef, useMemo } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { Target, Send, Plus, Coins, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useGhostWallet } from "@/hooks/useGhostWallet";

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
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [predictionPercent, setPredictionPercent] = useState(0);
  const [hasVoted, setHasVoted] = useState(false);
  const [betAmount, setBetAmount] = useState(50);
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const floatingIdRef = useRef(0);
  const { user } = useGhostWallet();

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
  const priceDiff = predictedPrice - currentPrice;
  
  const dynamicOdds = useMemo(() => {
    const diffPercent = Math.abs(predictionPercent);
    const odds = 1.1 + (diffPercent * 0.3);
    return Math.min(8, Math.max(1.1, Math.round(odds * 100) / 100));
  }, [predictionPercent]);

  const potentialWin = Math.round(betAmount * dynamicOdds);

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
        title: "예측 완료!",
        description: `${ticker} ${predictionPercent >= 0 ? '상승' : '하락'} ${Math.abs(predictionPercent).toFixed(1)}% 예측이 등록되었습니다.`,
      });
      setTimeout(() => {
        onClose();
      }, 1500);
    },
    onError: (error: Error) => {
      toast({
        title: "오류",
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

  const getPredictionIcon = () => {
    if (predictionPercent > 1) return <TrendingUp className="w-6 h-6 text-green-400" />;
    if (predictionPercent < -1) return <TrendingDown className="w-6 h-6 text-red-400" />;
    return <Minus className="w-6 h-6 text-yellow-400" />;
  };

  const getPredictionColor = () => {
    if (predictionPercent > 1) return "text-green-400";
    if (predictionPercent < -1) return "text-red-400";
    return "text-yellow-400";
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-slate-900/95 border-slate-700 text-white max-w-md p-0 overflow-hidden">
        <div className="bg-gradient-to-r from-cyan-600/20 to-blue-600/20 p-4 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
              <Target className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold">{ticker} 주가 예측</h2>
              <p className="text-sm text-slate-400">{companyName}</p>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-slate-800/80 rounded-xl p-3 border border-slate-700">
              <p className="text-xs text-slate-400 mb-1">현재 가격</p>
              <p className="text-xl font-bold text-white">${currentPrice.toFixed(2)}</p>
              <p className={`text-sm ${priceChangePercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {priceChangePercent >= 0 ? '+' : ''}{priceChangePercent.toFixed(2)}%
              </p>
            </div>

            <div className="bg-slate-800/80 rounded-xl p-3 border border-slate-700">
              <p className="text-xs text-slate-400 mb-1">내 예측</p>
              <p className={`text-xl font-bold ${getPredictionColor()}`}>
                ${predictedPrice.toFixed(2)}
              </p>
              <p className={`text-sm ${getPredictionColor()}`}>
                {predictionPercent >= 0 ? '+' : ''}{predictionPercent.toFixed(1)}%
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-400">예측 변동률</span>
              <div className="flex items-center gap-2">
                {getPredictionIcon()}
                <span className={`font-bold ${getPredictionColor()}`}>
                  {predictionPercent >= 0 ? '+' : ''}{predictionPercent.toFixed(1)}%
                </span>
              </div>
            </div>
            
            <div className="relative px-1">
              <Slider
                value={[predictionPercent]}
                onValueChange={(value) => setPredictionPercent(value[0])}
                min={-20}
                max={20}
                step={0.5}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-slate-500 mt-1">
                <span>-20%</span>
                <span>0%</span>
                <span>+20%</span>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-r from-orange-500/10 to-amber-500/10 rounded-xl p-4 border border-orange-500/30">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Coins className="w-5 h-5 text-orange-400" />
                <span className="text-sm font-medium text-orange-300">배팅 금액</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleReduceBet}
                  className="h-8 w-8 p-0 border-orange-500/30 text-orange-400 hover:bg-orange-500/20"
                  data-testid="stock-reduce-bet"
                >
                  <Minus className="w-4 h-4" />
                </Button>
                <div className="relative min-w-[80px] text-center">
                  <span className="text-2xl font-bold text-orange-400">{betAmount}</span>
                  {floatingTexts.map(ft => (
                    <span 
                      key={ft.id}
                      className={`absolute left-1/2 floating-text ${ft.direction === 'up' ? 'text-green-400' : 'text-red-400'}`}
                      style={{
                        animation: ft.direction === 'up' ? 'floatUp 0.8s ease-out forwards' : 'floatDown 0.8s ease-out forwards'
                      }}
                    >
                      {ft.text}
                    </span>
                  ))}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleAddBet}
                  className="h-8 w-8 p-0 border-orange-500/30 text-orange-400 hover:bg-orange-500/20"
                  data-testid="stock-add-bet"
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>
            
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">보유 MANA</span>
              <span className={remainingBalance < 0 ? 'text-red-400' : 'text-slate-300'}>
                {currentBalance} → {remainingBalance}
              </span>
            </div>
          </div>

          <div className="bg-slate-800/60 rounded-xl p-4 border border-slate-700">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-xs text-slate-400 mb-1">예상 배당률</p>
                <p className="text-xl font-bold text-cyan-400">x{dynamicOdds.toFixed(2)}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-400 mb-1">예상 수익</p>
                <p className="text-xl font-bold text-green-400">+{potentialWin} MANA</p>
              </div>
            </div>
          </div>

          <Button
            onClick={handleSubmit}
            disabled={voteMutation.isPending || hasVoted || remainingBalance < 0}
            className="w-full h-12 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold text-lg rounded-xl"
            data-testid="stock-submit-prediction"
          >
            {voteMutation.isPending ? (
              <span className="flex items-center gap-2">
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                처리 중...
              </span>
            ) : hasVoted ? (
              "예측 완료!"
            ) : (
              <span className="flex items-center gap-2">
                <Send className="w-5 h-5" />
                예측 등록하기
              </span>
            )}
          </Button>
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
