import { useState, useEffect, useRef } from "react";
import { useGhostWallet, NewsOdds } from "@/hooks/useGhostWallet";
import { getTierByPoints } from "@/utils/tierSystem";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { Zap, Target, Loader2, ExternalLink, Search, Lock, Unlock, MessageCircle, Send, Clock } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export type BettingType = 'TRUTH' | 'MARKET' | 'VERSUS' | 'TIMELINE' | 'OVER_UNDER' | 'OUTCOME' | 'NONE';

export const BETTING_TYPE_CONFIG: Record<BettingType, { icon: string; label: string; color: string }> = {
  TRUTH: { icon: '🕵️', label: 'Fact Check', color: '#FBBF24' },
  MARKET: { icon: '📈', label: 'Bull vs Bear', color: '#22C55E' },
  VERSUS: { icon: '🥊', label: 'A vs B', color: '#EF4444' },
  TIMELINE: { icon: '⏳', label: 'Soon vs Later', color: '#3B82F6' },
  OVER_UNDER: { icon: '📊', label: 'Over vs Under', color: '#A855F7' },
  OUTCOME: { icon: '🎯', label: 'Hit vs Flop', color: '#F97316' },
  NONE: { icon: '❌', label: 'No Betting', color: '#6B7280' }
};

interface DeepDiveReport {
  type: 'risk' | 'history' | 'sentiment';
  title: string;
  content: string;
  cost: number;
}

interface PredictionModalProps {
  isOpen: boolean;
  onClose: () => void;
  newsId: string;
  newsTitle: string;
  sideA: string;
  sideB: string;
  sourceUrl?: string;
  initialChoice?: "A" | "B";
  bettingType?: BettingType;
  voteOptions?: { A: string; B: string };
  deepDives?: DeepDiveReport[];
  briefingA?: string;
  briefingB?: string;
}

const QUICK_AMOUNTS = [50, 100, 250, 500];

const DEFAULT_DEEP_DIVES: DeepDiveReport[] = [
  { type: 'risk', title: 'Risk Assessment', content: 'Analysis of potential risks and volatility factors affecting this prediction outcome based on historical patterns and current market conditions.', cost: 5 },
  { type: 'history', title: 'Historical Context', content: 'Review of similar situations in the past and their outcomes, providing context for making informed predictions.', cost: 5 },
  { type: 'sentiment', title: 'Sentiment Analysis', content: 'Current public sentiment and social media trends that could influence the outcome of this prediction.', cost: 5 },
];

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
  bettingType = "VERSUS",
  voteOptions,
  deepDives = [],
  briefingA,
  briefingB,
}: PredictionModalProps) {
  const { user, placeBet, isBetting, fetchOdds, refetchUser } = useGhostWallet();
  const { toast } = useToast();
  
  const [choice, setChoice] = useState<"A" | "B">(initialChoice);
  const [amount, setAmount] = useState(100);
  const [odds, setOdds] = useState<NewsOdds | null>(null);
  const [isLoadingOdds, setIsLoadingOdds] = useState(false);
  const [unlockedDeepDives, setUnlockedDeepDives] = useState<Set<number>>(new Set());
  const [isUnlocking, setIsUnlocking] = useState<number | null>(null);
  const [isReadyToPredict, setIsReadyToPredict] = useState(false);
  const [countdown, setCountdown] = useState(3);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [isAskingAi, setIsAskingAi] = useState(false);

  const bettingConfig = BETTING_TYPE_CONFIG[bettingType];
  const displaySideA = voteOptions?.A || sideA || "Option A";
  const displaySideB = voteOptions?.B || sideB || "Option B";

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
      setCountdown(3);
      setUnlockedDeepDives(() => new Set());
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

  const handleSkipWait = () => {
    setIsReadyToPredict(true);
    setCountdown(0);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const handleAskAi = async () => {
    if (!aiQuestion.trim() || !user || user.points < 10) return;
    setIsAskingAi(true);
    try {
      const res = await fetch("/api/ghost/spend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, amount: 10, reason: "Ask AI" }),
      });
      if (!res.ok) throw new Error("Failed");
      await refetchUser();
      await new Promise((r) => setTimeout(r, 1500));
      setAiResponse(`Based on current data, ${choice === "A" ? displaySideA : displaySideB} has momentum. The situation is volatile.`);
      setAiQuestion("");
      toast({ title: "🤖 AI Responded!", description: "-10 MANA" });
    } catch {
      toast({ title: "Ask Failed", variant: "destructive" });
    } finally {
      setIsAskingAi(false);
    }
  };

  if (!user) return null;

  const tier = getTierByPoints(user.points);
  const currentOdds = choice === "A" ? (odds?.oddsA ?? 1.9) : (odds?.oddsB ?? 1.9);
  const returnMultiplierA = (odds?.oddsA ?? 1.9).toFixed(2);
  const returnMultiplierB = (odds?.oddsB ?? 1.9).toFixed(2);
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

  const handleUnlockDeepDive = async (index: number, cost: number) => {
    if (!user || user.points < cost) {
      toast({
        title: "Insufficient MANA",
        description: `You need ${cost} MANA to unlock this analysis.`,
        variant: "destructive",
      });
      return;
    }
    setIsUnlocking(index);
    await new Promise(resolve => setTimeout(resolve, 500));
    setUnlockedDeepDives(prev => new Set([...prev, index]));
    await refetchUser();
    setIsUnlocking(null);
    toast({
      title: "🔓 Analysis Unlocked!",
      description: `Deep dive report is now available.`,
    });
  };

  const getDeepDiveIcon = (type: string) => {
    switch (type) {
      case 'risk': return '⚠️';
      case 'history': return '📜';
      case 'sentiment': return '💭';
      default: return '📊';
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto bg-gradient-to-b from-slate-900 to-slate-950 border-purple-500/30 text-white">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2 text-lg">
              <Target className="w-5 h-5 text-purple-400" />
              Prediction Terminal
            </DialogTitle>
            <div 
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider"
              style={{ 
                backgroundColor: `${bettingConfig.color}20`,
                borderColor: bettingConfig.color,
                borderWidth: '1px',
                color: bettingConfig.color
              }}
              data-testid="betting-type-badge"
            >
              <span>{bettingConfig.icon}</span>
              <span>{bettingConfig.label}</span>
              <span className="opacity-60">|</span>
              <span className="text-green-400">OPEN</span>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4">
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
                  Read Source
                </a>
              )}
              <button
                onClick={handleDeepSearch}
                className="inline-flex items-center gap-1 text-xs text-purple-400 hover:text-purple-300 transition-colors"
                data-testid="deep-search-button"
              >
                <Search className="w-3 h-3" />
                Deep Search
              </button>
            </div>
          </div>

          {(briefingA || briefingB || sideA || sideB) && (
            <div className="space-y-2" data-testid="analyst-briefing-section">
              <p className="text-xs text-slate-500 uppercase tracking-wide">Analyst Briefing</p>
              <div className="flex flex-col gap-2">
                {(briefingA || sideA) && (
                  <div className="flex justify-start">
                    <div 
                      className="max-w-[85%] px-3 py-2 rounded-2xl rounded-bl-sm text-sm"
                      style={{ backgroundColor: `${bettingConfig.color}15`, borderLeft: `3px solid ${bettingConfig.color}` }}
                      data-testid="analyst-bubble-a"
                    >
                      <span className="font-semibold" style={{ color: bettingConfig.color }}>{displaySideA}:</span>
                      <span className="text-slate-300 ml-1">{briefingA || sideA}</span>
                    </div>
                  </div>
                )}
                {(briefingB || sideB) && (
                  <div className="flex justify-end">
                    <div 
                      className="max-w-[85%] px-3 py-2 rounded-2xl rounded-br-sm text-sm bg-slate-700/50 border-r-3"
                      style={{ borderRight: `3px solid #94a3b8` }}
                      data-testid="analyst-bubble-b"
                    >
                      <span className="font-semibold text-slate-400">{displaySideB}:</span>
                      <span className="text-slate-300 ml-1">{briefingB || sideB}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Deep Dive Analysis - Always rendered */}
          <div className="space-y-2" data-testid="deep-dives-section">
              <p className="text-xs text-slate-500 uppercase tracking-wide">Deep Dive Analysis</p>
              <div className="grid gap-2">
                {(deepDives.length > 0 ? deepDives : DEFAULT_DEEP_DIVES).map((dive, idx) => {
                  const isUnlocked = unlockedDeepDives.has(idx);
                  const isCurrentlyUnlocking = isUnlocking === idx;
                  return (
                    <div 
                      key={idx}
                      className={`relative p-3 rounded-lg border transition-all ${
                        isUnlocked 
                          ? 'bg-slate-800/70 border-slate-600' 
                          : 'bg-slate-800/30 border-slate-700/50'
                      }`}
                      data-testid={`deep-dive-card-${idx}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{getDeepDiveIcon(dive.type)}</span>
                          <span className="text-sm font-medium text-slate-200">{dive.title}</span>
                        </div>
                        {!isUnlocked && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs border-amber-500/50 text-amber-400 hover:bg-amber-500/20"
                            onClick={() => handleUnlockDeepDive(idx, dive.cost)}
                            disabled={isCurrentlyUnlocking}
                            data-testid={`unlock-deep-dive-${idx}`}
                          >
                            {isCurrentlyUnlocking ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <>
                                <Unlock className="w-3 h-3 mr-1" />
                                {dive.cost} MANA
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                      <div className={`mt-2 text-sm text-slate-400 ${!isUnlocked ? 'blur-sm select-none' : ''}`}>
                        {isUnlocked ? dive.content : dive.content.substring(0, 100) + '...'}
                      </div>
                      {!isUnlocked && (
                        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/40 rounded-lg backdrop-blur-[2px] pointer-events-none">
                          <div className="flex items-center gap-1 text-amber-400 text-xs font-medium">
                            <Lock className="w-3 h-3" />
                            Unlock for {dive.cost} MANA
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
          </div>

          <div className="grid grid-cols-2 gap-3" data-testid="prediction-buttons">
            <Button
              variant="outline"
              className={`h-28 flex flex-col items-center justify-center gap-2 transition-all duration-300 border-2 ${
                choice === "A"
                  ? "border-cyan-500 bg-cyan-500/20 text-cyan-300 scale-[1.02] shadow-lg shadow-cyan-500/30"
                  : "border-slate-600 text-slate-400 hover:border-cyan-500/50 hover:scale-[1.01]"
              }`}
              onClick={() => setChoice("A")}
              data-testid="predict-a-button"
              style={choice === "A" ? { 
                animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' 
              } : {}}
            >
              <span className="text-2xl">{bettingConfig.icon}</span>
              <span className="text-base font-bold">{displaySideA}</span>
              <Badge
                variant="secondary"
                className={`font-mono text-sm ${
                  choice === "A" ? "bg-cyan-500/30 text-cyan-200" : "bg-slate-700"
                }`}
              >
                x{returnMultiplierA}
              </Badge>
            </Button>
            <Button
              variant="outline"
              className={`h-28 flex flex-col items-center justify-center gap-2 transition-all duration-300 border-2 ${
                choice === "B"
                  ? "border-purple-500 bg-purple-500/20 text-purple-300 scale-[1.02] shadow-lg shadow-purple-500/30"
                  : "border-slate-600 text-slate-400 hover:border-purple-500/50 hover:scale-[1.01]"
              }`}
              onClick={() => setChoice("B")}
              data-testid="predict-b-button"
              style={choice === "B" ? { 
                animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' 
              } : {}}
            >
              <span className="text-2xl">🆚</span>
              <span className="text-base font-bold">{displaySideB}</span>
              <Badge
                variant="secondary"
                className={`font-mono text-sm ${
                  choice === "B" ? "bg-purple-500/30 text-purple-200" : "bg-slate-700"
                }`}
              >
                x{returnMultiplierB}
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
                  x{choice === "A" ? returnMultiplierA : returnMultiplierB} multiplier
                </p>
              </div>
            </div>
          </div>

          <Button
            className="w-full h-14 bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-700 hover:to-cyan-700 text-white font-bold text-lg shadow-lg shadow-purple-500/20 transition-transform active:scale-95"
            onClick={handlePredict}
            disabled={isBetting || amount < 10 || amount > maxAmount || !isReadyToPredict}
            data-testid="confirm-prediction-button"
          >
            {isBetting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : !isReadyToPredict ? (
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5" />
                <span>Review Info ({countdown}s)</span>
                <button
                  onClick={(e) => { e.stopPropagation(); handleSkipWait(); }}
                  className="ml-2 px-2 py-0.5 text-xs bg-white/10 rounded hover:bg-white/20"
                >
                  Skip
                </button>
              </div>
            ) : (
              <>
                <Target className="w-5 h-5 mr-2" />
                Submit Prediction
              </>
            )}
          </Button>

          <p className="text-xs text-center text-slate-500">
            Not sure? Use Deep Search to research before predicting.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
