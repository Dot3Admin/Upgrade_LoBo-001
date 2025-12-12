import { useState, useEffect } from "react";
import { useGhostWallet, NewsOdds } from "@/hooks/useGhostWallet";
import { getTierByPoints } from "@/utils/tierSystem";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { TrendingUp, Zap, Target, Loader2, ExternalLink, Search } from "lucide-react";

interface PredictionModalProps {
  isOpen: boolean;
  onClose: () => void;
  newsId: string;
  newsTitle: string;
  sideA: string;
  sideB: string;
  sourceUrl?: string;
  initialChoice?: "A" | "B";
}

const QUICK_AMOUNTS = [50, 100, 250, 500];

const ECONOMY_CONFIG = {
  MAX_BET_PERCENTAGE: 0.5,      // 50%
  MICRO_BET_THRESHOLD: 100,     // 잔액 < 100이면 100% 허용
  MIN_BET_AMOUNT: 10,           // 최소 베팅
};

export function PredictionModal({
  isOpen,
  onClose,
  newsId,
  newsTitle,
  sideA,
  sideB,
  sourceUrl,
  initialChoice = "A",
}: PredictionModalProps) {
  const { user, placeBet, isBetting, fetchOdds } = useGhostWallet();
  const { toast } = useToast();
  
  const [choice, setChoice] = useState<"A" | "B">(initialChoice);
  const [amount, setAmount] = useState(100);
  const [odds, setOdds] = useState<NewsOdds | null>(null);
  const [isLoadingOdds, setIsLoadingOdds] = useState(false);

  useEffect(() => {
    setChoice(initialChoice);
  }, [initialChoice]);

  useEffect(() => {
    if (isOpen && newsId) {
      setIsLoadingOdds(true);
      fetchOdds(newsId)
        .then(setOdds)
        .catch(console.error)
        .finally(() => setIsLoadingOdds(false));
    }
  }, [isOpen, newsId, fetchOdds]);

  if (!user) return null;

  const tier = getTierByPoints(user.points);
  const currentOdds = choice === "A" ? (odds?.oddsA ?? 1.9) : (odds?.oddsB ?? 1.9);
  const projectedReturn = Math.floor(currentOdds * 100);
  const potentialWin = Math.floor(amount * currentOdds);
  
  // Economy safeguard: 50% cap unless micro-balance
  const isMicroBalance = user.points < ECONOMY_CONFIG.MICRO_BET_THRESHOLD;
  const maxBetByPercentage = isMicroBalance 
    ? user.points 
    : Math.floor(user.points * ECONOMY_CONFIG.MAX_BET_PERCENTAGE);
  const maxAmount = Math.max(maxBetByPercentage, ECONOMY_CONFIG.MIN_BET_AMOUNT);
  const showDiversifyWarning = !isMicroBalance && user.points >= 100;

  const handlePredict = async () => {
    if (amount < 10 || amount > maxAmount) {
      toast({
        title: "Invalid Amount",
        description: `Contribution must be between 10 and ${maxAmount} MANA`,
        variant: "destructive",
      });
      return;
    }

    try {
      const result = await placeBet({
        newsId,
        newsTitle,
        choice,
        amount,
      });

      toast({
        title: "🎯 Prediction Submitted!",
        description: `Projected return: ${result.bet.potentialWin} MANA`,
      });
      
      onClose();
    } catch (error: any) {
      toast({
        title: "Prediction Failed",
        description: error.message || "Could not submit prediction",
        variant: "destructive",
      });
    }
  };

  const handleDeepSearch = () => {
    const searchQuery = encodeURIComponent(newsTitle);
    window.open(`https://www.google.com/search?q=${searchQuery}`, '_blank');
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md bg-gradient-to-b from-slate-900 to-slate-950 border-purple-500/30 text-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Target className="w-5 h-5 text-purple-400" />
            Prediction Terminal
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          <div className="p-3 bg-slate-800/50 rounded-lg border border-slate-700">
            <p className="text-sm text-gray-300 line-clamp-2">{newsTitle}</p>
            <div className="flex gap-2 mt-2">
              {sourceUrl && (
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
                  data-testid="read-source-link"
                >
                  <ExternalLink className="w-3 h-3" />
                  Read Original Source
                </a>
              )}
              <button
                onClick={handleDeepSearch}
                className="inline-flex items-center gap-1 text-xs text-purple-400 hover:text-purple-300 transition-colors"
                data-testid="deep-search-button"
              >
                <Search className="w-3 h-3" />
                🔍 Deep Search
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              className={`h-24 flex flex-col items-center justify-center gap-2 transition-all border-2 ${
                choice === "A"
                  ? "border-cyan-500 bg-cyan-500/20 text-cyan-300 scale-105 shadow-lg shadow-cyan-500/20"
                  : "border-slate-600 text-slate-400 hover:border-cyan-500/50"
              }`}
              onClick={() => setChoice("A")}
              data-testid="predict-a-button"
            >
              <span className="text-sm font-bold uppercase tracking-wide">PREDICT</span>
              <span className="text-base font-medium">{sideA || "Option A"}</span>
              <Badge
                variant="secondary"
                className={`font-mono text-sm ${
                  choice === "A" ? "bg-cyan-500/30 text-cyan-200" : "bg-slate-700"
                }`}
              >
                {projectedReturn}% Return
              </Badge>
            </Button>
            <Button
              variant="outline"
              className={`h-24 flex flex-col items-center justify-center gap-2 transition-all border-2 ${
                choice === "B"
                  ? "border-purple-500 bg-purple-500/20 text-purple-300 scale-105 shadow-lg shadow-purple-500/20"
                  : "border-slate-600 text-slate-400 hover:border-purple-500/50"
              }`}
              onClick={() => setChoice("B")}
              data-testid="predict-b-button"
            >
              <span className="text-sm font-bold uppercase tracking-wide">PREDICT</span>
              <span className="text-base font-medium">{sideB || "Option B"}</span>
              <Badge
                variant="secondary"
                className={`font-mono text-sm ${
                  choice === "B" ? "bg-purple-500/30 text-purple-200" : "bg-slate-700"
                }`}
              >
                {Math.floor((odds?.oddsB ?? 1.9) * 100)}% Return
              </Badge>
            </Button>
          </div>

          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-slate-400">MANA Contribution</span>
              <div className="text-right">
                <span className={`text-sm ${tier.color}`}>
                  Balance: {user.points.toLocaleString()} MANA
                </span>
                {showDiversifyWarning && (
                  <p className="text-xs text-amber-400">
                    Max: {maxAmount} (50% cap)
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Input
                type="number"
                value={amount}
                onChange={(e) => setAmount(Math.max(10, Math.min(maxAmount, parseInt(e.target.value) || 10)))}
                className="bg-slate-800 border-slate-600 text-center text-xl font-bold focus:border-purple-500"
                min={10}
                max={maxAmount}
                data-testid="contribution-amount-input"
              />
              <span className="text-purple-400 font-medium">MANA</span>
            </div>

            <Slider
              value={[amount]}
              onValueChange={([val]) => setAmount(val)}
              min={10}
              max={maxAmount}
              step={10}
              className="py-2"
            />

            <div className="flex gap-2">
              {QUICK_AMOUNTS.filter((a) => a <= maxAmount).map((quickAmount) => (
                <Button
                  key={quickAmount}
                  variant="outline"
                  size="sm"
                  className={`flex-1 ${
                    amount === quickAmount
                      ? "border-purple-500 bg-purple-500/20 text-purple-300"
                      : "border-slate-600 text-slate-400"
                  }`}
                  onClick={() => setAmount(quickAmount)}
                >
                  {quickAmount}
                </Button>
              ))}
              <Button
                variant="outline"
                size="sm"
                className="flex-1 border-cyan-500/50 text-cyan-400"
                onClick={() => setAmount(maxAmount)}
              >
                MAX
              </Button>
            </div>
          </div>

          <div className="p-4 bg-gradient-to-r from-purple-500/10 to-cyan-500/10 rounded-lg border border-purple-500/30">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-purple-400" />
                <span className="text-slate-300">Projected Return</span>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-cyan-400 bg-clip-text text-transparent">
                  +{potentialWin.toLocaleString()} MANA
                </p>
                <p className="text-xs text-slate-500">
                  {projectedReturn}% projected return
                </p>
              </div>
            </div>
          </div>

          <Button
            className="w-full h-12 bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-700 hover:to-cyan-700 text-white font-bold text-lg shadow-lg shadow-purple-500/20"
            onClick={handlePredict}
            disabled={isBetting || amount < 10 || amount > maxAmount}
            data-testid="confirm-prediction-button"
          >
            {isBetting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <Target className="w-5 h-5 mr-2" />
                Submit Prediction
              </>
            )}
          </Button>

          <p className="text-xs text-center text-slate-500">
            Not sure? Use 🔍 Deep Search to research before predicting.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
