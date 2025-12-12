import { useState, useEffect } from "react";
import { useGhostWallet, NewsOdds } from "@/hooks/useGhostWallet";
import { getTierByPoints } from "@/utils/tierSystem";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { TrendingUp, Zap, Target, Loader2 } from "lucide-react";

interface BettingModalProps {
  isOpen: boolean;
  onClose: () => void;
  newsId: string;
  newsTitle: string;
  sideA: string;
  sideB: string;
  initialChoice?: "A" | "B";
}

const QUICK_AMOUNTS = [50, 100, 250, 500];

export function BettingModal({
  isOpen,
  onClose,
  newsId,
  newsTitle,
  sideA,
  sideB,
  initialChoice = "A",
}: BettingModalProps) {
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
  const potentialWin = Math.floor(amount * currentOdds);
  const maxBet = Math.min(user.points, 10000);

  const handlePlaceBet = async () => {
    if (amount < 10 || amount > maxBet) {
      toast({
        title: "Invalid Amount",
        description: `Bet must be between 10 and ${maxBet} MANA`,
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
        title: "🎯 Bet Placed!",
        description: `Potential win: ${result.bet.potentialWin} MANA`,
      });
      
      onClose();
    } catch (error: any) {
      toast({
        title: "Bet Failed",
        description: error.message || "Could not place bet",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md bg-gray-900 border-gray-700 text-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Target className="w-5 h-5 text-purple-400" />
            Place Your Bet
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          <div className="p-3 bg-gray-800 rounded-lg">
            <p className="text-sm text-gray-400 line-clamp-2">{newsTitle}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              className={`h-20 flex flex-col items-center justify-center gap-1 transition-all ${
                choice === "A"
                  ? "border-green-500 bg-green-500/20 text-green-400 scale-105"
                  : "border-gray-600 text-gray-400 hover:border-green-500/50"
              }`}
              onClick={() => setChoice("A")}
              data-testid="choice-a-button"
            >
              <span className="text-sm font-medium">{sideA || "Side A"}</span>
              <Badge
                variant="secondary"
                className={`font-mono text-lg ${
                  choice === "A" ? "bg-green-500/30 text-green-300" : "bg-gray-700"
                }`}
              >
                x{(odds?.oddsA ?? 1.9).toFixed(2)}
              </Badge>
            </Button>
            <Button
              variant="outline"
              className={`h-20 flex flex-col items-center justify-center gap-1 transition-all ${
                choice === "B"
                  ? "border-pink-500 bg-pink-500/20 text-pink-400 scale-105"
                  : "border-gray-600 text-gray-400 hover:border-pink-500/50"
              }`}
              onClick={() => setChoice("B")}
              data-testid="choice-b-button"
            >
              <span className="text-sm font-medium">{sideB || "Side B"}</span>
              <Badge
                variant="secondary"
                className={`font-mono text-lg ${
                  choice === "B" ? "bg-pink-500/30 text-pink-300" : "bg-gray-700"
                }`}
              >
                x{(odds?.oddsB ?? 1.9).toFixed(2)}
              </Badge>
            </Button>
          </div>

          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-400">Bet Amount</span>
              <span className={`text-sm ${tier.color}`}>
                Balance: {user.points.toLocaleString()} MANA
              </span>
            </div>

            <div className="flex items-center gap-3">
              <Input
                type="number"
                value={amount}
                onChange={(e) => setAmount(Math.max(10, Math.min(maxBet, parseInt(e.target.value) || 10)))}
                className="bg-gray-800 border-gray-600 text-center text-xl font-bold"
                min={10}
                max={maxBet}
                data-testid="bet-amount-input"
              />
              <span className="text-gray-400 font-medium">MANA</span>
            </div>

            <Slider
              value={[amount]}
              onValueChange={([val]) => setAmount(val)}
              min={10}
              max={maxBet}
              step={10}
              className="py-2"
            />

            <div className="flex gap-2">
              {QUICK_AMOUNTS.filter((a) => a <= maxBet).map((quickAmount) => (
                <Button
                  key={quickAmount}
                  variant="outline"
                  size="sm"
                  className={`flex-1 ${
                    amount === quickAmount
                      ? "border-purple-500 bg-purple-500/20 text-purple-400"
                      : "border-gray-600 text-gray-400"
                  }`}
                  onClick={() => setAmount(quickAmount)}
                >
                  {quickAmount}
                </Button>
              ))}
              <Button
                variant="outline"
                size="sm"
                className="flex-1 border-yellow-500/50 text-yellow-400"
                onClick={() => setAmount(maxBet)}
              >
                MAX
              </Button>
            </div>
          </div>

          <div className="p-4 bg-gradient-to-r from-purple-500/10 to-pink-500/10 rounded-lg border border-purple-500/30">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-yellow-400" />
                <span className="text-gray-300">Potential Win</span>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-yellow-400">
                  +{potentialWin.toLocaleString()} MANA
                </p>
                <p className="text-xs text-gray-500">
                  at x{currentOdds.toFixed(2)} odds
                </p>
              </div>
            </div>
          </div>

          <Button
            className="w-full h-12 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white font-bold text-lg"
            onClick={handlePlaceBet}
            disabled={isBetting || amount < 10 || amount > maxBet}
            data-testid="confirm-bet-button"
          >
            {isBetting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <TrendingUp className="w-5 h-5 mr-2" />
                Place Bet
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
