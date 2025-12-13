import { useState, useEffect, useRef } from "react";
import { useGhostWallet, NewsOdds } from "@/hooks/useGhostWallet";
import { getTierByPoints } from "@/utils/tierSystem";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { TrendingUp, Zap, Target, Loader2, ExternalLink, Clock, Lock, Sparkles, Send, MessageCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { ScrollArea } from "@/components/ui/scroll-area";

interface BettingModalProps {
  isOpen: boolean;
  onClose: () => void;
  newsId: string;
  newsTitle: string;
  sideA: string;
  sideB: string;
  sourceUrl?: string | null;
  briefingA?: string | null;
  briefingB?: string | null;
  initialOddsA?: number | null;
  initialOddsB?: number | null;
  initialChoice?: "A" | "B";
}

const QUICK_AMOUNTS = [50, 100, 250, 500];
const READ_TO_PREDICT_SECONDS = 3;
const DEEP_DIVE_COST = 5;
const ASK_AI_COST = 10;

interface DeepDiveInsight {
  id: string;
  title: string;
  icon: string;
  content: string;
}

const DEEP_DIVE_INSIGHTS: DeepDiveInsight[] = [
  { id: "risk", title: "Risk Analysis", icon: "📉", content: "Historical data suggests moderate volatility. Past similar events had a 65% resolution within 2 weeks. Key risk factors include public sentiment shifts and regulatory announcements." },
  { id: "trend", title: "Market Trends", icon: "📊", content: "Current betting patterns show a shift towards the underdog. Early bettors are taking contrarian positions. Volume increased 40% in the last hour." },
  { id: "insider", title: "Expert Take", icon: "🎯", content: "Industry analysts are divided 60/40 on this outcome. Recent developments may not be fully priced into current odds. Watch for breaking news that could swing momentum." },
];

export function BettingModal({
  isOpen,
  onClose,
  newsId,
  newsTitle,
  sideA,
  sideB,
  sourceUrl,
  briefingA,
  briefingB,
  initialOddsA,
  initialOddsB,
  initialChoice = "A",
}: BettingModalProps) {
  const { user, placeBet, isBetting, fetchOdds, refetchUser } = useGhostWallet();
  const { toast } = useToast();
  
  const [choice, setChoice] = useState<"A" | "B">(initialChoice);
  const [amount, setAmount] = useState(100);
  const [odds, setOdds] = useState<NewsOdds | null>(null);
  const [isLoadingOdds, setIsLoadingOdds] = useState(false);
  const [isReadyToPredict, setIsReadyToPredict] = useState(false);
  const [countdown, setCountdown] = useState(READ_TO_PREDICT_SECONDS);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const [unlockedInsights, setUnlockedInsights] = useState<Set<string>>(new Set());
  const [unlockingInsight, setUnlockingInsight] = useState<string | null>(null);
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [isAskingAi, setIsAskingAi] = useState(false);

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

  useEffect(() => {
    if (isOpen) {
      setIsReadyToPredict(false);
      setCountdown(READ_TO_PREDICT_SECONDS);
      setUnlockedInsights(() => new Set());
      setAiResponse(null);
      setAiQuestion("");
      
      timerRef.current = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            setIsReadyToPredict(true);
            if (timerRef.current) clearInterval(timerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
    
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isOpen]);

  const handleReadSource = () => {
    setIsReadyToPredict(true);
    setCountdown(0);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const handleUnlockInsight = async (insightId: string) => {
    if (!user || user.points < DEEP_DIVE_COST) {
      toast({
        title: "Insufficient MANA",
        description: `You need ${DEEP_DIVE_COST} MANA to unlock this insight.`,
        variant: "destructive",
      });
      return;
    }

    setUnlockingInsight(insightId);
    try {
      const res = await fetch("/api/ghost/spend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          amount: DEEP_DIVE_COST,
          reason: `Unlock insight: ${insightId}`,
        }),
      });

      if (!res.ok) throw new Error("Failed to deduct MANA");

      await refetchUser();
      setUnlockedInsights((prev) => new Set([...prev, insightId]));
      toast({
        title: "🔓 Insight Unlocked!",
        description: `-${DEEP_DIVE_COST} MANA`,
      });
    } catch {
      toast({
        title: "Unlock Failed",
        description: "Could not unlock insight. Please try again.",
        variant: "destructive",
      });
    } finally {
      setUnlockingInsight(null);
    }
  };

  const handleAskAi = async () => {
    if (!aiQuestion.trim()) return;
    if (!user || user.points < ASK_AI_COST) {
      toast({
        title: "Insufficient MANA",
        description: `You need ${ASK_AI_COST} MANA to ask AI.`,
        variant: "destructive",
      });
      return;
    }

    setIsAskingAi(true);
    try {
      const res = await fetch("/api/ghost/spend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          amount: ASK_AI_COST,
          reason: "Ask AI question",
        }),
      });

      if (!res.ok) throw new Error("Failed to deduct MANA");

      await refetchUser();
      await new Promise((r) => setTimeout(r, 1500));
      
      const mockResponses = [
        `Based on historical patterns, the probability leans slightly toward ${choice === "A" ? sideA : sideB}. However, sentiment is volatile.`,
        `This topic is contentious. Consider both outcomes carefully. The current odds may not fully reflect recent developments.`,
        `Expert consensus is mixed. I recommend a moderate position given the uncertainty in this case.`,
      ];
      setAiResponse(mockResponses[Math.floor(Math.random() * mockResponses.length)]);
      setAiQuestion("");
      
      toast({
        title: "🤖 AI Responded!",
        description: `-${ASK_AI_COST} MANA`,
      });
    } catch {
      toast({
        title: "Ask Failed",
        description: "Could not get AI response. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsAskingAi(false);
    }
  };

  if (!user) return null;

  const tier = getTierByPoints(user.points);
  const displayOddsA = odds?.oddsA ?? initialOddsA ?? 1.9;
  const displayOddsB = odds?.oddsB ?? initialOddsB ?? 1.9;
  const currentOdds = choice === "A" ? displayOddsA : displayOddsB;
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
          <div className="p-3 bg-gray-800 rounded-lg space-y-2">
            <p className="text-sm text-gray-400 line-clamp-2">{newsTitle}</p>
            {sourceUrl && (
              <a
                href={sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleReadSource}
                className="inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
                data-testid="read-source-link"
              >
                <ExternalLink className="w-3 h-3" />
                Read Original Source {!isReadyToPredict && "(Skip Wait)"}
              </a>
            )}
          </div>

          {(briefingA || briefingB) && (
            <div className="grid grid-cols-2 gap-2">
              {briefingA && (
                <div className="p-2.5 rounded-lg bg-green-500/10 border border-green-500/30">
                  <p className="text-xs font-medium text-green-400 mb-1">📗 For {sideA || "Side A"}</p>
                  <p className="text-xs text-gray-400 line-clamp-3">{briefingA}</p>
                </div>
              )}
              {briefingB && (
                <div className="p-2.5 rounded-lg bg-pink-500/10 border border-pink-500/30">
                  <p className="text-xs font-medium text-pink-400 mb-1">📕 For {sideB || "Side B"}</p>
                  <p className="text-xs text-gray-400 line-clamp-3">{briefingB}</p>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <Sparkles className="w-3 h-3" />
              <span>Deep Dive Insights</span>
              <Badge variant="outline" className="text-[10px] border-purple-500/50 text-purple-400 ml-auto">
                {DEEP_DIVE_COST} MANA each
              </Badge>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DEEP_DIVE_INSIGHTS.map((insight) => {
                const isUnlocked = unlockedInsights.has(insight.id);
                const isUnlocking = unlockingInsight === insight.id;
                const canAfford = user.points >= DEEP_DIVE_COST;
                
                return (
                  <motion.div
                    key={insight.id}
                    className={`relative p-2 rounded-lg border transition-all cursor-pointer ${
                      isUnlocked
                        ? "bg-purple-500/10 border-purple-500/40"
                        : canAfford
                          ? "bg-gray-800/50 border-gray-700 hover:border-purple-500/50"
                          : "bg-gray-800/30 border-gray-700/50 opacity-50 cursor-not-allowed"
                    }`}
                    onClick={() => !isUnlocked && canAfford && handleUnlockInsight(insight.id)}
                    whileHover={!isUnlocked && canAfford ? { scale: 1.02 } : {}}
                    whileTap={!isUnlocked && canAfford ? { scale: 0.98 } : {}}
                    data-testid={`insight-${insight.id}`}
                  >
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-sm">{insight.icon}</span>
                      <span className="text-[10px] font-medium text-gray-300 truncate">{insight.title}</span>
                    </div>
                    
                    {isUnlocked ? (
                      <p className="text-[10px] text-gray-400 line-clamp-3">{insight.content}</p>
                    ) : (
                      <div className="relative">
                        <p className="text-[10px] text-gray-600 line-clamp-2 blur-[3px] select-none">
                          {insight.content}
                        </p>
                        <div className="absolute inset-0 flex items-center justify-center">
                          {isUnlocking ? (
                            <Loader2 className="w-3.5 h-3.5 text-purple-400 animate-spin" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-purple-400" />
                          )}
                        </div>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <MessageCircle className="w-3 h-3" />
              <span>Ask AI Analyst</span>
              <Badge variant="outline" className="text-[10px] border-cyan-500/50 text-cyan-400 ml-auto">
                {ASK_AI_COST} MANA
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <Input
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                placeholder="Ask about this prediction..."
                className="flex-1 bg-gray-800 border-gray-600 text-xs h-8"
                onKeyDown={(e) => e.key === "Enter" && !isAskingAi && handleAskAi()}
                disabled={isAskingAi || user.points < ASK_AI_COST}
                data-testid="ask-ai-input"
              />
              <Button
                size="sm"
                onClick={handleAskAi}
                disabled={isAskingAi || !aiQuestion.trim() || user.points < ASK_AI_COST}
                className="bg-cyan-600 hover:bg-cyan-700 h-8 px-2"
                data-testid="ask-ai-button"
              >
                {isAskingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              </Button>
            </div>
            <AnimatePresence>
              {aiResponse && (
                <motion.div
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="p-2.5 rounded-lg bg-cyan-500/10 border border-cyan-500/30"
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="text-sm">🤖</span>
                    <span className="text-[10px] font-medium text-cyan-400">AI Analyst</span>
                  </div>
                  <p className="text-xs text-gray-400">{aiResponse}</p>
                </motion.div>
              )}
            </AnimatePresence>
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
            className={`w-full h-12 font-bold text-lg transition-all ${
              isReadyToPredict
                ? "bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white"
                : "bg-gray-700 text-gray-400 cursor-not-allowed"
            }`}
            onClick={handlePlaceBet}
            disabled={isBetting || amount < 10 || amount > maxBet || !isReadyToPredict}
            data-testid="confirm-bet-button"
          >
            {isBetting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : !isReadyToPredict ? (
              <motion.div
                className="flex items-center gap-2"
                initial={{ opacity: 0.8 }}
                animate={{ opacity: [0.8, 1, 0.8] }}
                transition={{ duration: 1, repeat: Infinity }}
              >
                <Clock className="w-5 h-5" />
                <span>Read First... {countdown}s</span>
              </motion.div>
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
