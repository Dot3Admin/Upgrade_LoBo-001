import { useState, useEffect, useRef, useCallback } from "react";
import { useGhostWallet, NewsOdds } from "@/hooks/useGhostWallet";
import { getTierByPoints } from "@/utils/tierSystem";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Target, Loader2, ExternalLink, Search, Lock, Unlock, Clock } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export type BettingType = 'TRUTH' | 'MARKET' | 'VERSUS' | 'TIMELINE' | 'OVER_UNDER' | 'OUTCOME' | 'NONE';

type LanguageCode = 'ko' | 'en' | 'ja' | 'zh' | 'de' | 'fr';

interface PredictionModalTranslations {
  title: string;
  readSource: string;
  deepSearch: string;
  analystBriefing: string;
  deepDiveAnalysis: string;
  riskAssessment: string;
  historicalContext: string;
  sentimentAnalysis: string;
  riskAssessmentContent: string;
  historicalContextContent: string;
  sentimentAnalysisContent: string;
  unlockFor: string;
  manaContribution: string;
  balance: string;
  maxCap: string;
  projectedReturn: string;
  multiplier: string;
  reviewInfo: string;
  skip: string;
  submitPrediction: string;
  researchHint: string;
  predictionSubmitted: string;
  predictionFailed: string;
  invalidAmount: string;
  insufficientMana: string;
  analysisUnlocked: string;
  open: string;
  vs: string;
  addMana: string;
  potentialWin: string;
  currentBet: string;
  tapToBet: string;
}

const TRANSLATIONS: Record<LanguageCode, PredictionModalTranslations> = {
  ko: {
    title: '예측 터미널',
    readSource: '원문 보기',
    deepSearch: '심층 검색',
    analystBriefing: '애널리스트 브리핑',
    deepDiveAnalysis: '심층 분석',
    riskAssessment: '리스크 분석',
    historicalContext: '역사적 맥락',
    sentimentAnalysis: '여론 분석',
    riskAssessmentContent: '과거 패턴과 현재 시장 상황을 기반으로 이 예측 결과에 영향을 미칠 수 있는 잠재적 리스크와 변동성 요인을 분석합니다.',
    historicalContextContent: '과거 유사한 상황과 그 결과를 검토하여 정보에 입각한 예측을 위한 맥락을 제공합니다.',
    sentimentAnalysisContent: '이 예측 결과에 영향을 미칠 수 있는 현재 여론과 소셜 미디어 트렌드를 분석합니다.',
    unlockFor: '잠금 해제',
    manaContribution: 'MANA 기여',
    balance: '잔액',
    maxCap: '최대 (50% 제한)',
    projectedReturn: '예상 수익',
    multiplier: '배수',
    reviewInfo: '정보 검토 중',
    skip: '건너뛰기',
    submitPrediction: '예측 제출',
    researchHint: '확신이 없다면? 예측 전에 심층 검색을 활용해보세요.',
    predictionSubmitted: '🎯 예측 제출 완료!',
    predictionFailed: '예측 실패',
    invalidAmount: '금액 오류',
    insufficientMana: 'MANA 부족',
    analysisUnlocked: '🔓 분석 잠금 해제!',
    open: '진행중 남은 시간',
    vs: 'VS',
    addMana: '+50 MANA',
    potentialWin: '예상 획득',
    currentBet: '베팅',
    tapToBet: '탭하여 베팅',
  },
  en: {
    title: 'Prediction Terminal',
    readSource: 'Read Source',
    deepSearch: 'Deep Search',
    analystBriefing: 'Analyst Briefing',
    deepDiveAnalysis: 'Deep Dive Analysis',
    riskAssessment: 'Risk Assessment',
    historicalContext: 'Historical Context',
    sentimentAnalysis: 'Sentiment Analysis',
    riskAssessmentContent: 'Analysis of potential risks and volatility factors affecting this prediction outcome based on historical patterns and current market conditions.',
    historicalContextContent: 'Review of similar situations in the past and their outcomes, providing context for making informed predictions.',
    sentimentAnalysisContent: 'Current public sentiment and social media trends that could influence the outcome of this prediction.',
    unlockFor: 'Unlock for',
    manaContribution: 'MANA Contribution',
    balance: 'Balance',
    maxCap: 'Max (50% cap)',
    projectedReturn: 'Projected Return',
    multiplier: 'multiplier',
    reviewInfo: 'Review Info',
    skip: 'Skip',
    submitPrediction: 'Submit Prediction',
    researchHint: 'Not sure? Use Deep Search to research before predicting.',
    predictionSubmitted: '🎯 Prediction Submitted!',
    predictionFailed: 'Prediction Failed',
    invalidAmount: 'Invalid Amount',
    insufficientMana: 'Insufficient MANA',
    analysisUnlocked: '🔓 Analysis Unlocked!',
    open: 'OPEN',
    vs: 'VS',
    addMana: '+50 MANA',
    potentialWin: 'Potential Win',
    currentBet: 'Betting',
    tapToBet: 'Tap to bet',
  },
  ja: {
    title: '予測ターミナル',
    readSource: '記事を読む',
    deepSearch: '詳細検索',
    analystBriefing: 'アナリストブリーフィング',
    deepDiveAnalysis: '詳細分析',
    riskAssessment: 'リスク評価',
    historicalContext: '歴史的背景',
    sentimentAnalysis: '感情分析',
    riskAssessmentContent: '過去のパターンと現在の市場状況に基づいて、この予測結果に影響を与える可能性のあるリスクと変動性要因を分析します。',
    historicalContextContent: '過去の類似状況とその結果をレビューし、情報に基づいた予測のためのコンテキストを提供します。',
    sentimentAnalysisContent: 'この予測結果に影響を与える可能性のある現在の世論とソーシャルメディアのトレンドを分析します。',
    unlockFor: 'アンロック',
    manaContribution: 'MANA貢献',
    balance: '残高',
    maxCap: '最大 (50%制限)',
    projectedReturn: '予想リターン',
    multiplier: '倍率',
    reviewInfo: '情報確認中',
    skip: 'スキップ',
    submitPrediction: '予測を送信',
    researchHint: '自信がない？予測前に詳細検索を活用してください。',
    predictionSubmitted: '🎯 予測が送信されました！',
    predictionFailed: '予測に失敗しました',
    invalidAmount: '無効な金額',
    insufficientMana: 'MANAが不足しています',
    analysisUnlocked: '🔓 分析がアンロックされました！',
    open: '進行中',
    vs: 'VS',
    addMana: '+50 MANA',
    potentialWin: '予想獲得',
    currentBet: 'ベット',
    tapToBet: 'タップしてベット',
  },
  zh: {
    title: '预测终端',
    readSource: '阅读原文',
    deepSearch: '深度搜索',
    analystBriefing: '分析师简报',
    deepDiveAnalysis: '深度分析',
    riskAssessment: '风险评估',
    historicalContext: '历史背景',
    sentimentAnalysis: '情绪分析',
    riskAssessmentContent: '基于历史模式和当前市场状况，分析影响此预测结果的潜在风险和波动性因素。',
    historicalContextContent: '回顾过去类似情况及其结果，为做出明智的预测提供背景信息。',
    sentimentAnalysisContent: '分析可能影响此预测结果的当前公众舆论和社交媒体趋势。',
    unlockFor: '解锁',
    manaContribution: 'MANA贡献',
    balance: '余额',
    maxCap: '最大 (50%限制)',
    projectedReturn: '预计收益',
    multiplier: '倍数',
    reviewInfo: '审核信息中',
    skip: '跳过',
    submitPrediction: '提交预测',
    researchHint: '不确定？预测前使用深度搜索进行研究。',
    predictionSubmitted: '🎯 预测已提交！',
    predictionFailed: '预测失败',
    invalidAmount: '金额无效',
    insufficientMana: 'MANA不足',
    analysisUnlocked: '🔓 分析已解锁！',
    open: '进行中',
    vs: 'VS',
    addMana: '+50 MANA',
    potentialWin: '预计获得',
    currentBet: '投注',
    tapToBet: '点击投注',
  },
  de: {
    title: 'Vorhersage-Terminal',
    readSource: 'Quelle lesen',
    deepSearch: 'Tiefensuche',
    analystBriefing: 'Analysten-Briefing',
    deepDiveAnalysis: 'Tiefenanalyse',
    riskAssessment: 'Risikobewertung',
    historicalContext: 'Historischer Kontext',
    sentimentAnalysis: 'Stimmungsanalyse',
    riskAssessmentContent: 'Analyse potenzieller Risiken und Volatilitätsfaktoren, die dieses Vorhersageergebnis auf der Grundlage historischer Muster und aktueller Marktbedingungen beeinflussen.',
    historicalContextContent: 'Überprüfung ähnlicher Situationen in der Vergangenheit und ihrer Ergebnisse, um Kontext für fundierte Vorhersagen zu bieten.',
    sentimentAnalysisContent: 'Aktuelle öffentliche Meinung und Social-Media-Trends, die das Ergebnis dieser Vorhersage beeinflussen könnten.',
    unlockFor: 'Freischalten für',
    manaContribution: 'MANA-Beitrag',
    balance: 'Guthaben',
    maxCap: 'Max (50% Limit)',
    projectedReturn: 'Erwartete Rendite',
    multiplier: 'Multiplikator',
    reviewInfo: 'Infos prüfen',
    skip: 'Überspringen',
    submitPrediction: 'Vorhersage einreichen',
    researchHint: 'Unsicher? Nutze die Tiefensuche vor der Vorhersage.',
    predictionSubmitted: '🎯 Vorhersage eingereicht!',
    predictionFailed: 'Vorhersage fehlgeschlagen',
    invalidAmount: 'Ungültiger Betrag',
    insufficientMana: 'Nicht genügend MANA',
    analysisUnlocked: '🔓 Analyse freigeschaltet!',
    open: 'OFFEN',
    vs: 'VS',
    addMana: '+50 MANA',
    potentialWin: 'Potenzieller Gewinn',
    currentBet: 'Einsatz',
    tapToBet: 'Tippen zum Wetten',
  },
  fr: {
    title: 'Terminal de Prédiction',
    readSource: 'Lire la source',
    deepSearch: 'Recherche approfondie',
    analystBriefing: 'Briefing Analyste',
    deepDiveAnalysis: 'Analyse approfondie',
    riskAssessment: 'Évaluation des risques',
    historicalContext: 'Contexte historique',
    sentimentAnalysis: 'Analyse des sentiments',
    riskAssessmentContent: 'Analyse des risques potentiels et des facteurs de volatilité affectant ce résultat de prédiction basée sur les modèles historiques et les conditions actuelles du marché.',
    historicalContextContent: 'Examen de situations similaires dans le passé et de leurs résultats, fournissant un contexte pour des prédictions éclairées.',
    sentimentAnalysisContent: 'Sentiment public actuel et tendances des médias sociaux qui pourraient influencer le résultat de cette prédiction.',
    unlockFor: 'Débloquer pour',
    manaContribution: 'Contribution MANA',
    balance: 'Solde',
    maxCap: 'Max (limite 50%)',
    projectedReturn: 'Retour estimé',
    multiplier: 'multiplicateur',
    reviewInfo: 'Vérification',
    skip: 'Passer',
    submitPrediction: 'Soumettre la prédiction',
    researchHint: 'Pas sûr? Utilisez la recherche approfondie avant de prédire.',
    predictionSubmitted: '🎯 Prédiction soumise!',
    predictionFailed: 'Échec de la prédiction',
    invalidAmount: 'Montant invalide',
    insufficientMana: 'MANA insuffisant',
    analysisUnlocked: '🔓 Analyse débloquée!',
    open: 'OUVERT',
    vs: 'VS',
    addMana: '+50 MANA',
    potentialWin: 'Gain potentiel',
    currentBet: 'Mise',
    tapToBet: 'Appuyez pour parier',
  },
};

const getTranslation = (languageCode: string): PredictionModalTranslations => {
  const code = languageCode as LanguageCode;
  return TRANSLATIONS[code] || TRANSLATIONS.en;
};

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
  cleanTitle?: string;
  sideA: string;
  sideB: string;
  sourceUrl?: string;
  initialChoice?: "A" | "B";
  bettingType?: BettingType;
  voteOptions?: { A: string; B: string };
  deepDives?: DeepDiveReport[];
  briefingA?: string;
  briefingB?: string;
  languageCode?: string;
  sentimentScore?: number;
  controversyScore?: number;
}

interface PopupAnimation {
  id: number;
  x: number;
  side: "A" | "B";
}

const getLocalizedDeepDives = (t: PredictionModalTranslations): DeepDiveReport[] => [
  { type: 'risk', title: t.riskAssessment, content: t.riskAssessmentContent, cost: 5 },
  { type: 'history', title: t.historicalContext, content: t.historicalContextContent, cost: 5 },
  { type: 'sentiment', title: t.sentimentAnalysis, content: t.sentimentAnalysisContent, cost: 5 },
];

const ECONOMY_CONFIG = {
  MAX_BET_PERCENTAGE: 0.5,
  MICRO_BET_THRESHOLD: 100,
  MIN_BET_AMOUNT: 10,
  TAP_INCREMENT: 50,
};

function NextUpdateCountdown() {
  const [timeLeft, setTimeLeft] = useState("");
  
  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = new Date();
      const kst = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
      const hours = kst.getHours();
      
      let targetHour = hours < 8 ? 8 : hours < 20 ? 20 : 32;
      const target = new Date(kst);
      target.setHours(targetHour % 24, 0, 0, 0);
      if (targetHour >= 24) target.setDate(target.getDate() + 1);
      
      const diff = Math.max(0, Math.floor((target.getTime() - kst.getTime()) / 1000));
      const h = Math.floor(diff / 3600);
      const m = Math.floor((diff % 3600) / 60);
      const s = diff % 60;
      return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };
    
    setTimeLeft(calculateTimeLeft());
    const timer = setInterval(() => setTimeLeft(calculateTimeLeft()), 1000);
    return () => clearInterval(timer);
  }, []);
  
  return <span className="text-slate-500 font-mono text-xs">{timeLeft}</span>;
}

const calculateDynamicOdds = (sentimentScore?: number, controversyScore?: number) => {
  let oddsA = 1.90;
  let oddsB = 1.90;
  
  if (sentimentScore !== undefined) {
    const adjustment = sentimentScore * 0.5;
    oddsA = Math.max(1.2, Math.min(3.0, 1.90 - adjustment));
    oddsB = Math.max(1.2, Math.min(3.0, 1.90 + adjustment));
  }
  
  if (controversyScore !== undefined && controversyScore > 5) {
    const spreadIncrease = (controversyScore - 5) * 0.1;
    const midpoint = (oddsA + oddsB) / 2;
    oddsA = Math.max(1.2, Math.min(3.0, midpoint - spreadIncrease));
    oddsB = Math.max(1.2, Math.min(3.0, midpoint + spreadIncrease));
  }
  
  return { oddsA, oddsB };
};

export function PredictionModal({
  isOpen,
  onClose,
  newsId,
  newsTitle,
  cleanTitle,
  sideA,
  sideB,
  sourceUrl,
  initialChoice = "A",
  bettingType = "VERSUS",
  voteOptions,
  deepDives = [],
  briefingA,
  briefingB,
  languageCode = "en",
  sentimentScore,
  controversyScore,
}: PredictionModalProps) {
  const { user, placeBet, isBetting, fetchOdds, refetchUser } = useGhostWallet();
  const { toast } = useToast();
  const t = getTranslation(languageCode);
  
  const [choice, setChoice] = useState<"A" | "B" | null>(null);
  const [amount, setAmount] = useState(0);
  const [odds, setOdds] = useState<NewsOdds | null>(null);
  const [isLoadingOdds, setIsLoadingOdds] = useState(false);
  const [unlockedDeepDives, setUnlockedDeepDives] = useState<Set<number>>(new Set());
  const [isUnlocking, setIsUnlocking] = useState<number | null>(null);
  const [isReadyToPredict, setIsReadyToPredict] = useState(false);
  const [countdown, setCountdown] = useState(3);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const longPressRef = useRef<NodeJS.Timeout | null>(null);
  const [popups, setPopups] = useState<PopupAnimation[]>([]);
  const popupIdRef = useRef(0);
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [isAskingAi, setIsAskingAi] = useState(false);
  const [aiAnalysisContent, setAiAnalysisContent] = useState<Record<number, string>>({});

  const bettingConfig = BETTING_TYPE_CONFIG[bettingType];
  const displaySideA = voteOptions?.A || sideA || "Option A";
  const displaySideB = voteOptions?.B || sideB || "Option B";

  const dynamicOdds = calculateDynamicOdds(sentimentScore, controversyScore);
  const effectiveOddsA = odds?.oddsA ?? dynamicOdds.oddsA;
  const effectiveOddsB = odds?.oddsB ?? dynamicOdds.oddsB;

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
      setChoice(null);
      setAmount(0);
      setPopups([]);
      setIsReadyToPredict(false);
      setCountdown(3);
      setUnlockedDeepDives(() => new Set());
      setAiResponse(null);
      setAiQuestion("");
      setAiAnalysisContent({});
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
      if (longPressRef.current) {
        clearInterval(longPressRef.current);
        longPressRef.current = null;
      }
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (longPressRef.current) {
        clearInterval(longPressRef.current);
        longPressRef.current = null;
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
  const currentOdds = choice === "A" ? effectiveOddsA : effectiveOddsB;
  const returnMultiplierA = effectiveOddsA.toFixed(2);
  const returnMultiplierB = effectiveOddsB.toFixed(2);
  const potentialWin = Math.floor(amount * currentOdds);
  
  const isMicroBalance = user.points < ECONOMY_CONFIG.MICRO_BET_THRESHOLD;
  const maxBetByPercentage = isMicroBalance 
    ? user.points 
    : Math.floor(user.points * ECONOMY_CONFIG.MAX_BET_PERCENTAGE);
  const maxAmount = Math.max(maxBetByPercentage, ECONOMY_CONFIG.MIN_BET_AMOUNT);

  const addPopup = (side: "A" | "B") => {
    const id = popupIdRef.current++;
    const x = Math.random() * 40 - 20;
    setPopups(prev => [...prev, { id, x, side }]);
    setTimeout(() => {
      setPopups(prev => prev.filter(p => p.id !== id));
    }, 800);
  };

  const addBet = (side: "A" | "B") => {
    if (choice !== side) {
      setChoice(side);
      const initialBet = Math.min(ECONOMY_CONFIG.TAP_INCREMENT, maxAmount);
      setAmount(initialBet);
      addPopup(side);
    } else {
      if (amount >= maxAmount) return;
      const newAmount = amount + ECONOMY_CONFIG.TAP_INCREMENT;
      if (newAmount <= maxAmount) {
        setAmount(newAmount);
        addPopup(side);
      } else {
        setAmount(maxAmount);
        addPopup(side);
      }
    }
  };

  const handleTap = (side: "A" | "B") => {
    addBet(side);
  };

  const handleLongPressStart = (side: "A" | "B") => {
    if (longPressRef.current) clearInterval(longPressRef.current);
    longPressRef.current = setInterval(() => {
      addBet(side);
    }, 150);
  };

  const handleLongPressEnd = () => {
    if (longPressRef.current) {
      clearInterval(longPressRef.current);
      longPressRef.current = null;
    }
  };

  const handlePredict = async () => {
    if (!choice || amount < ECONOMY_CONFIG.MIN_BET_AMOUNT || amount > maxAmount) {
      toast({
        title: t.invalidAmount,
        description: `Bet must be between ${ECONOMY_CONFIG.MIN_BET_AMOUNT} and ${maxAmount} MANA`,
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
        title: t.predictionSubmitted,
        description: `${t.potentialWin}: ${result.bet.potentialWin} MANA`,
      });
      
      onClose();
    } catch (error: any) {
      toast({
        title: t.predictionFailed,
        description: error.message || "Could not submit prediction",
        variant: "destructive",
      });
    }
  };

  const handleDeepSearch = () => {
    const searchQuery = encodeURIComponent(cleanTitle || newsTitle);
    window.open(`https://www.google.com/search?q=${searchQuery}`, '_blank');
  };

  const handleUnlockDeepDive = async (index: number, cost: number, analysisType: 'risk' | 'history' | 'sentiment') => {
    if (!user || user.points < cost) {
      toast({
        title: t.insufficientMana,
        description: `You need ${cost} MANA to unlock this analysis.`,
        variant: "destructive",
      });
      return;
    }
    setIsUnlocking(index);
    
    try {
      const response = await fetch('/api/news/analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          newsId,
          newsTitle,
          cleanTitle: cleanTitle || newsTitle,
          analysisType,
          languageCode,
        }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to generate analysis');
      }
      
      const data = await response.json();
      
      setAiAnalysisContent(prev => ({
        ...prev,
        [index]: data.analysis.content
      }));
      setUnlockedDeepDives(prev => new Set([...prev, index]));
      await refetchUser();
      
      toast({
        title: t.analysisUnlocked,
        description: `-${cost} MANA`,
      });
    } catch (error: any) {
      toast({
        title: t.predictionFailed,
        description: error.message || 'Analysis failed',
        variant: "destructive",
      });
    } finally {
      setIsUnlocking(null);
    }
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
              {t.title}
            </DialogTitle>
            <div className="flex items-center gap-2 text-xs" data-testid="betting-type-badge">
              <span className="text-green-400 font-medium">{t.open}</span>
              <NextUpdateCountdown />
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <p className="text-base text-white font-medium leading-relaxed">{cleanTitle || newsTitle}</p>
            <div className="flex gap-3 mt-2">
              {sourceUrl && (
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
                  data-testid="read-source-link"
                >
                  <ExternalLink className="w-3 h-3" />
                  {t.readSource}
                </a>
              )}
              <button
                onClick={handleDeepSearch}
                className="inline-flex items-center gap-1 text-xs text-purple-400 hover:text-purple-300 transition-colors"
                data-testid="deep-search-button"
              >
                <Search className="w-3 h-3" />
                {t.deepSearch}
              </button>
            </div>
          </div>

          <div className="space-y-3" data-testid="analyst-briefing-section">
            
            <div className="flex flex-col gap-3" data-testid="prediction-buttons">
              <button
                onClick={() => handleTap("A")}
                onMouseDown={() => handleLongPressStart("A")}
                onMouseUp={handleLongPressEnd}
                onMouseLeave={handleLongPressEnd}
                onTouchStart={() => handleLongPressStart("A")}
                onTouchEnd={handleLongPressEnd}
                className={`relative flex flex-col p-4 rounded-xl transition-all duration-300 border-2 text-left select-none ${
                  choice === "A"
                    ? "border-cyan-500 bg-cyan-500/10 scale-[1.02] shadow-lg shadow-cyan-500/20"
                    : "border-slate-600 bg-slate-800/30 hover:border-cyan-500/50 hover:bg-slate-800/50"
                }`}
                data-testid="predict-a-button"
              >
                  
                <div className="flex items-center justify-between w-full mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{bettingConfig.icon}</span>
                    <span className={`font-bold text-lg ${choice === "A" ? "text-cyan-300" : "text-slate-300"}`}>
                      {displaySideA}
                    </span>
                  </div>
                  <Badge
                    variant="secondary"
                    className={`font-mono text-sm ${
                      choice === "A" ? "bg-cyan-500/30 text-cyan-200" : "bg-slate-700 text-slate-400"
                    }`}
                  >
                    x{returnMultiplierA}
                  </Badge>
                </div>
                
                {(briefingA || sideA) && (
                  <p className="text-xs text-slate-400 line-clamp-2 mb-2">
                    {briefingA || sideA}
                  </p>
                )}
                
                {choice === "A" && amount > 0 && (
                  <div className="mt-2 pt-2 border-t border-cyan-500/30">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-cyan-400">{t.currentBet}</span>
                      <div className="relative">
                        <span className="text-lg font-bold text-cyan-300">{amount} MANA</span>
                        <AnimatePresence>
                          {popups.filter(p => p.side === "A").map(popup => (
                            <motion.span
                              key={popup.id}
                              initial={{ opacity: 1, y: 0 }}
                              animate={{ opacity: 0, y: -30 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.6, ease: "easeOut" }}
                              className="absolute right-0 top-0 text-lg font-bold text-cyan-300 pointer-events-none"
                            >
                              +50
                            </motion.span>
                          ))}
                        </AnimatePresence>
                      </div>
                    </div>
                  </div>
                )}
                
                {choice !== "A" && (
                  <p className="text-xs text-slate-500 mt-2">{t.tapToBet}</p>
                )}
              </button>

              <div className="flex items-center justify-center py-1">
                <div className="flex-1 h-px bg-gradient-to-r from-transparent via-slate-600 to-transparent" />
                <span className="px-4 text-xl font-black text-slate-400 tracking-wider">{t.vs}</span>
                <div className="flex-1 h-px bg-gradient-to-r from-transparent via-slate-600 to-transparent" />
              </div>

              <button
                onClick={() => handleTap("B")}
                onMouseDown={() => handleLongPressStart("B")}
                onMouseUp={handleLongPressEnd}
                onMouseLeave={handleLongPressEnd}
                onTouchStart={() => handleLongPressStart("B")}
                onTouchEnd={handleLongPressEnd}
                className={`relative flex flex-col p-4 rounded-xl transition-all duration-300 border-2 text-left select-none ${
                  choice === "B"
                    ? "border-purple-500 bg-purple-500/10 scale-[1.02] shadow-lg shadow-purple-500/20"
                    : "border-slate-600 bg-slate-800/30 hover:border-purple-500/50 hover:bg-slate-800/50"
                }`}
                data-testid="predict-b-button"
              >
                <div className="flex items-center justify-between w-full mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">🆚</span>
                    <span className={`font-bold text-lg ${choice === "B" ? "text-purple-300" : "text-slate-300"}`}>
                      {displaySideB}
                    </span>
                  </div>
                  <Badge
                    variant="secondary"
                    className={`font-mono text-sm ${
                      choice === "B" ? "bg-purple-500/30 text-purple-200" : "bg-slate-700 text-slate-400"
                    }`}
                  >
                    x{returnMultiplierB}
                  </Badge>
                </div>
                
                {(briefingB || sideB) && (
                  <p className="text-xs text-slate-400 line-clamp-2 mb-2">
                    {briefingB || sideB}
                  </p>
                )}
                
                {choice === "B" && amount > 0 && (
                  <div className="mt-2 pt-2 border-t border-purple-500/30">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-purple-400">{t.currentBet}</span>
                      <div className="relative">
                        <span className="text-lg font-bold text-purple-300">{amount} MANA</span>
                        <AnimatePresence>
                          {popups.filter(p => p.side === "B").map(popup => (
                            <motion.span
                              key={popup.id}
                              initial={{ opacity: 1, y: 0 }}
                              animate={{ opacity: 0, y: -30 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.6, ease: "easeOut" }}
                              className="absolute right-0 top-0 text-lg font-bold text-purple-300 pointer-events-none"
                            >
                              +50
                            </motion.span>
                          ))}
                        </AnimatePresence>
                      </div>
                    </div>
                  </div>
                )}
                
                {choice !== "B" && (
                  <p className="text-xs text-slate-500 mt-2">{t.tapToBet}</p>
                )}
              </button>
            </div>

            <div className="bg-slate-800/80 rounded-xl p-4 mt-4 border border-slate-700/50" data-testid="mana-info-panel">
              <div className="flex justify-between items-center">
                <div className="text-center flex-1">
                  <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">보유</p>
                  <p className={`text-xl font-bold ${tier.color}`}>{user.points.toLocaleString()}</p>
                  <p className="text-xs text-slate-500">MANA</p>
                </div>
                {choice && amount > 0 ? (
                  <>
                    <div className="h-10 w-px bg-slate-700 mx-2" />
                    <div className="text-center flex-1">
                      <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">잔액</p>
                      <p className="text-xl font-bold text-amber-400">{(user.points - amount).toLocaleString()}</p>
                      <p className="text-xs text-slate-500">MANA</p>
                    </div>
                    <div className="h-10 w-px bg-slate-700 mx-2" />
                    <div className="text-center flex-1">
                      <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">예상 수익</p>
                      <p className="text-xl font-bold text-cyan-400">+{potentialWin.toLocaleString()}</p>
                      <p className="text-xs text-slate-500">MANA</p>
                    </div>
                  </>
                ) : (
                  <div className="text-center flex-1 text-slate-400">
                    <p className="text-sm">옵션을 탭하여 베팅하세요</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2 mt-4" data-testid="deep-dives-section">
            <p className="text-xs text-slate-500 uppercase tracking-wide">{t.deepDiveAnalysis}</p>
            <div className="grid gap-2">
              {(deepDives.length > 0 ? deepDives : getLocalizedDeepDives(t)).map((dive, idx) => {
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
                          onClick={() => handleUnlockDeepDive(idx, dive.cost, dive.type)}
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
                      {isUnlocked ? (aiAnalysisContent[idx] || dive.content) : dive.content.substring(0, 100) + '...'}
                    </div>
                    {!isUnlocked && (
                      <div className="absolute inset-0 flex items-center justify-center bg-slate-900/40 rounded-lg backdrop-blur-[2px] pointer-events-none">
                        <div className="flex items-center gap-1 text-amber-400 text-xs font-medium">
                          <Lock className="w-3 h-3" />
                          {t.unlockFor} {dive.cost} MANA
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 left-0 right-0 bg-gradient-to-t from-slate-950 via-slate-950 to-transparent pt-4 pb-2 -mx-6 px-6 -mb-6">
          <Button
            className="w-full h-14 bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-700 hover:to-cyan-700 text-white font-bold text-lg shadow-lg shadow-purple-500/20 transition-transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={handlePredict}
            disabled={isBetting || !choice || amount < ECONOMY_CONFIG.MIN_BET_AMOUNT || amount > maxAmount || !isReadyToPredict}
            data-testid="confirm-prediction-button"
          >
            {isBetting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : !isReadyToPredict ? (
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5" />
                <span>{t.reviewInfo} ({countdown}s)</span>
                <button
                  onClick={(e) => { e.stopPropagation(); handleSkipWait(); }}
                  className="ml-2 px-2 py-0.5 text-xs bg-white/10 rounded hover:bg-white/20"
                >
                  {t.skip}
                </button>
              </div>
            ) : !choice ? (
              <span className="text-slate-300">{t.tapToBet}</span>
            ) : (
              <>
                <Target className="w-5 h-5 mr-2" />
                {t.submitPrediction} ({amount} MANA)
              </>
            )}
          </Button>
          <p className="text-xs text-center text-slate-500 mt-2">
            {t.researchHint}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
