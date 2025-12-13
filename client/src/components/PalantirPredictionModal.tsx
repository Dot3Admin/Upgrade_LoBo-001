import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { TrendingUp, TrendingDown, Target, ChevronUp, ChevronDown, Send } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

interface PalantirPredictionModalProps {
  isOpen: boolean;
  onClose: () => void;
  roundId: number;
  currentPrice: number;
  priceChangePercent: number;
  targetDate: string;
  ghostUserId?: string;
  userId?: string;
}

export function PalantirPredictionModal({
  isOpen,
  onClose,
  roundId,
  currentPrice,
  priceChangePercent,
  targetDate,
  ghostUserId,
  userId,
}: PalantirPredictionModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [predictionPercent, setPredictionPercent] = useState(0);
  const [hasVoted, setHasVoted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPredictionPercent(Math.round(priceChangePercent * 10) / 10);
    }
  }, [isOpen, priceChangePercent]);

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

  const predictedPrice = currentPrice * (1 + predictionPercent / 100);
  const isBullish = predictionPercent >= 0;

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

          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Badge variant="outline" className={`${isBullish ? 'border-green-500/50 text-green-400 bg-green-500/10' : 'border-red-500/50 text-red-400 bg-red-500/10'}`}>
              {isBullish ? <TrendingUp className="w-3 h-3 mr-1" /> : <TrendingDown className="w-3 h-3 mr-1" />}
              {isBullish ? '상승' : '하락'} 예측
            </Badge>
            <span className="text-xs">
              마감: {new Date(targetDate).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>

          <Button
            className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-medium py-3"
            onClick={handleSubmit}
            disabled={submitVoteMutation.isPending}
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
      </DialogContent>
    </Dialog>
  );
}

export default PalantirPredictionModal;
