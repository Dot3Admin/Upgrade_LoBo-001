import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useGhostWallet, Bet, getTierEmoji, getTierColor } from "@/hooks/useGhostWallet";
import { getTierByPoints } from "@/utils/tierSystem";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  ArrowLeft, 
  Trophy, 
  Skull, 
  Clock, 
  TrendingUp, 
  TrendingDown,
  Coins,
  Target,
  Sparkles,
  MessageCircle
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ko, ja, zhCN, de, fr, enUS, Locale } from "date-fns/locale";
import { motion } from "framer-motion";

type LanguageCode = 'ko' | 'en' | 'ja' | 'zh' | 'de' | 'fr';

interface DashboardTranslations {
  myPage: string;
  totalAssets: string;
  record: string;
  wins: string;
  losses: string;
  winRate: string;
  profitLoss: string;
  pending: string;
  noPredictions: string;
  return: string;
  projected: string;
  backToVerdict: string;
  allBets: string;
  pendingBets: string;
  resolvedBets: string;
}

const TRANSLATIONS: Record<LanguageCode, DashboardTranslations> = {
  ko: {
    myPage: '마이 페이지',
    totalAssets: '총 자산',
    record: '전적',
    wins: '승',
    losses: '패',
    winRate: '승률',
    profitLoss: '손익',
    pending: '대기중',
    noPredictions: '아직 예측이 없습니다',
    return: '수익률',
    projected: '예상',
    backToVerdict: 'VERDICT로 돌아가기',
    allBets: '전체 베팅',
    pendingBets: '대기중',
    resolvedBets: '완료됨',
  },
  en: {
    myPage: 'My Page',
    totalAssets: 'Total Assets',
    record: 'Record',
    wins: 'W',
    losses: 'L',
    winRate: 'Win Rate',
    profitLoss: 'Profit/Loss',
    pending: 'Pending',
    noPredictions: 'No predictions yet',
    return: 'return',
    projected: 'Projected',
    backToVerdict: 'Back to VERDICT',
    allBets: 'All Bets',
    pendingBets: 'Pending',
    resolvedBets: 'Resolved',
  },
  ja: {
    myPage: 'マイページ',
    totalAssets: '総資産',
    record: '戦績',
    wins: '勝',
    losses: '敗',
    winRate: '勝率',
    profitLoss: '損益',
    pending: '保留中',
    noPredictions: 'まだ予測がありません',
    return: '収益率',
    projected: '予想',
    backToVerdict: 'VERDICTに戻る',
    allBets: '全てのベット',
    pendingBets: '保留中',
    resolvedBets: '解決済み',
  },
  zh: {
    myPage: '我的页面',
    totalAssets: '总资产',
    record: '战绩',
    wins: '胜',
    losses: '负',
    winRate: '胜率',
    profitLoss: '盈亏',
    pending: '待定',
    noPredictions: '暂无预测',
    return: '收益率',
    projected: '预计',
    backToVerdict: '返回VERDICT',
    allBets: '所有投注',
    pendingBets: '待定',
    resolvedBets: '已解决',
  },
  de: {
    myPage: 'Meine Seite',
    totalAssets: 'Gesamtvermögen',
    record: 'Bilanz',
    wins: 'S',
    losses: 'N',
    winRate: 'Gewinnrate',
    profitLoss: 'Gewinn/Verlust',
    pending: 'Ausstehend',
    noPredictions: 'Noch keine Vorhersagen',
    return: 'Rendite',
    projected: 'Voraussichtlich',
    backToVerdict: 'Zurück zu VERDICT',
    allBets: 'Alle Wetten',
    pendingBets: 'Ausstehend',
    resolvedBets: 'Abgeschlossen',
  },
  fr: {
    myPage: 'Ma Page',
    totalAssets: 'Actifs Totaux',
    record: 'Bilan',
    wins: 'V',
    losses: 'D',
    winRate: 'Taux de Victoire',
    profitLoss: 'Profit/Perte',
    pending: 'En attente',
    noPredictions: 'Pas encore de prédictions',
    return: 'rendement',
    projected: 'Prévu',
    backToVerdict: 'Retour à VERDICT',
    allBets: 'Tous les Paris',
    pendingBets: 'En attente',
    resolvedBets: 'Résolus',
  },
};

const getDateLocale = (languageCode: string): Locale => {
  switch (languageCode) {
    case 'ko': return ko;
    case 'ja': return ja;
    case 'zh': return zhCN;
    case 'de': return de;
    case 'fr': return fr;
    default: return enUS;
  }
};

const getTranslation = (languageCode: string): DashboardTranslations => {
  const code = languageCode as LanguageCode;
  return TRANSLATIONS[code] || TRANSLATIONS.en;
};

interface HistoryData {
  bets: Bet[];
  stats: {
    totalBets: number;
    totalWins: number;
    totalLosses: number;
    totalPending: number;
    totalWagered: number;
    totalWon: number;
  };
}

function getAdvisorComment(profitLoss: number, totalBets: number, winRate: number): string {
  if (totalBets === 0) {
    return "아직 보여준 게 없군요. 실력을 증명해 보세요! 🎯";
  }
  if (profitLoss > 1000) {
    return "훌륭한 안목입니다! 이대로 화성까지 갑시다! 🚀";
  }
  if (profitLoss > 0) {
    return "좋은 흐름이에요! 계속 이 페이스를 유지하세요 ✨";
  }
  if (profitLoss < -500) {
    return "마이너스 실화인가요? 공부 좀 더 하세요... 📉";
  }
  if (profitLoss < 0) {
    return "조금 더 신중하게 베팅해보는 건 어떨까요? 🤔";
  }
  if (winRate >= 60) {
    return "와우! 진정한 예언가의 자질이 보이네요 🏆";
  }
  return "아직 본전치기군요. 더 분발해주세요! 💪";
}

export default function BettingDashboard() {
  const [, setLocation] = useLocation();
  const { user, fetchHistory, isInitializing } = useGhostWallet();
  const [historyData, setHistoryData] = useState<HistoryData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<'all' | 'pending' | 'resolved'>('all');
  const languageCode = 'ko';
  const t = getTranslation(languageCode);
  const dateLocale = getDateLocale(languageCode);
  const tier = user ? getTierByPoints(user.points) : null;

  useEffect(() => {
    setIsLoading(true);
    fetchHistory(100, 0)
      .then((data) => setHistoryData(data))
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [fetchHistory]);

  const stats = historyData?.stats ?? {
    totalBets: 0,
    totalWins: 0,
    totalLosses: 0,
    totalPending: 0,
    totalWagered: 0,
    totalWon: 0,
  };

  const profitLoss = Number(stats.totalWon) - Number(stats.totalWagered);
  const totalResolved = Number(stats.totalWins) + Number(stats.totalLosses);
  const winRate = totalResolved > 0 
    ? ((Number(stats.totalWins) / totalResolved) * 100).toFixed(1)
    : "0.0";
  const returnRate = Number(stats.totalWagered) > 0
    ? ((profitLoss / Number(stats.totalWagered)) * 100).toFixed(1)
    : "0.0";

  const filteredBets = historyData?.bets.filter((bet) => {
    if (activeFilter === 'all') return true;
    if (activeFilter === 'pending') return bet.status === 'PENDING';
    if (activeFilter === 'resolved') return bet.status === 'WON' || bet.status === 'LOST';
    return true;
  }) ?? [];

  const advisorComment = getAdvisorComment(profitLoss, stats.totalBets, parseFloat(winRate));

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-purple-900/20 via-transparent to-transparent" />
      
      <div className="relative z-10 container mx-auto px-4 py-6 max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocation('/verdict')}
            className="text-gray-400 hover:text-white mb-4"
            data-testid="button-back-to-verdict"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            {t.backToVerdict}
          </Button>
          
          <h1 
            data-testid="my-page-title"
            className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-pink-400 to-cyan-400"
          >
            {t.myPage}
          </h1>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-6 p-6 rounded-2xl bg-gradient-to-br from-gray-800/80 to-gray-900/80 border border-gray-700/50 backdrop-blur-sm"
        >
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-3xl shadow-lg shadow-purple-500/20">
              {tier?.emoji || '🔮'}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className={`text-lg font-bold ${tier ? getTierColor(tier.name) : 'text-gray-300'}`}>
                  {tier?.name || 'Newbie'}
                </span>
                <Badge variant="outline" className="border-purple-500/50 text-purple-300 text-xs">
                  Lv.{Math.floor((user?.totalBets || 0) / 10) + 1}
                </Badge>
              </div>
              <div className="relative">
                <div className="bg-gray-800 rounded-lg p-3 relative">
                  <div className="absolute -left-2 top-3 w-0 h-0 border-t-8 border-b-8 border-r-8 border-transparent border-r-gray-800" />
                  <p className="text-sm text-gray-200 flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-purple-400" />
                    {advisorComment}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6"
        >
          <div className="p-4 rounded-xl bg-gradient-to-br from-yellow-500/20 to-orange-500/20 border border-yellow-500/30">
            <div className="flex items-center gap-2 mb-2">
              <Coins className="w-5 h-5 text-yellow-400" />
              <span className="text-xs text-gray-400">{t.totalAssets}</span>
            </div>
            {isLoading ? (
              <Skeleton className="h-8 w-24 bg-gray-700" />
            ) : (
              <p className="text-2xl font-bold text-yellow-400" data-testid="text-total-assets">
                {(user?.points || 0).toLocaleString()}
                <span className="text-sm ml-1 text-yellow-500/70">MANA</span>
              </p>
            )}
          </div>

          <div className="p-4 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-500/20 border border-cyan-500/30">
            <div className="flex items-center gap-2 mb-2">
              <Target className="w-5 h-5 text-cyan-400" />
              <span className="text-xs text-gray-400">{t.record}</span>
            </div>
            {isLoading ? (
              <Skeleton className="h-8 w-24 bg-gray-700" />
            ) : (
              <p className="text-2xl font-bold text-white" data-testid="text-record">
                <span className="text-green-400">{stats.totalWins}{t.wins}</span>
                <span className="text-gray-500 mx-1">/</span>
                <span className="text-red-400">{stats.totalLosses}{t.losses}</span>
              </p>
            )}
          </div>

          <div className="p-4 rounded-xl bg-gradient-to-br from-green-500/20 to-emerald-500/20 border border-green-500/30">
            <div className="flex items-center gap-2 mb-2">
              <Trophy className="w-5 h-5 text-green-400" />
              <span className="text-xs text-gray-400">{t.winRate}</span>
            </div>
            {isLoading ? (
              <Skeleton className="h-8 w-16 bg-gray-700" />
            ) : (
              <p className="text-2xl font-bold text-green-400" data-testid="text-win-rate">
                {winRate}%
              </p>
            )}
          </div>

          <div className={`p-4 rounded-xl border ${
            profitLoss >= 0 
              ? 'bg-gradient-to-br from-green-500/20 to-teal-500/20 border-green-500/30' 
              : 'bg-gradient-to-br from-red-500/20 to-pink-500/20 border-red-500/30'
          }`}>
            <div className="flex items-center gap-2 mb-2">
              {profitLoss >= 0 ? (
                <TrendingUp className="w-5 h-5 text-green-400" />
              ) : (
                <TrendingDown className="w-5 h-5 text-red-400" />
              )}
              <span className="text-xs text-gray-400">{t.profitLoss}</span>
            </div>
            {isLoading ? (
              <Skeleton className="h-8 w-24 bg-gray-700" />
            ) : (
              <p className={`text-2xl font-bold ${profitLoss >= 0 ? 'text-green-400' : 'text-red-400'}`} data-testid="text-profit-loss">
                {profitLoss >= 0 ? '+' : ''}{profitLoss.toLocaleString()}
                <span className="text-sm ml-1 opacity-70">({returnRate}%)</span>
              </p>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-purple-400" />
              <h2 className="text-lg font-semibold text-gray-200">
                {t.allBets}
              </h2>
              <span className="text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded-full">
                {stats.totalBets} total
              </span>
            </div>
            
            <div className="flex gap-2">
              {(['all', 'pending', 'resolved'] as const).map((filter) => (
                <Button
                  key={filter}
                  variant={activeFilter === filter ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setActiveFilter(filter)}
                  className={activeFilter === filter 
                    ? 'bg-purple-600 hover:bg-purple-500 text-white' 
                    : 'text-gray-400 hover:text-white'
                  }
                  data-testid={`button-filter-${filter}`}
                >
                  {filter === 'all' && t.allBets}
                  {filter === 'pending' && t.pendingBets}
                  {filter === 'resolved' && t.resolvedBets}
                </Button>
              ))}
            </div>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Skeleton key={i} className="h-32 bg-gray-800 rounded-xl" />
              ))}
            </div>
          ) : filteredBets.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-gray-400">
              <Target className="w-12 h-12 mb-4 opacity-30" />
              <p>{t.noPredictions}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredBets.map((bet, index) => (
                <motion.div
                  key={bet.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <BetCard bet={bet} t={t} dateLocale={dateLocale} />
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}

interface BetCardProps {
  bet: Bet;
  t: DashboardTranslations;
  dateLocale: Locale;
}

function BetCard({ bet, t, dateLocale }: BetCardProps) {
  const statusConfig = {
    PENDING: { 
      color: "text-yellow-400", 
      bg: "from-yellow-500/20 via-orange-500/10 to-amber-500/20", 
      border: "border-yellow-500/50",
      icon: Clock,
      glow: "shadow-[0_0_15px_rgba(234,179,8,0.3)]",
      stripe: "bg-gradient-to-b from-yellow-400 to-orange-500"
    },
    WON: { 
      color: "text-green-400", 
      bg: "from-green-500/20 via-emerald-500/10 to-teal-500/20", 
      border: "border-green-500/50",
      icon: Trophy,
      glow: "shadow-[0_0_20px_rgba(34,197,94,0.4)]",
      stripe: "bg-gradient-to-b from-green-400 to-emerald-500"
    },
    LOST: { 
      color: "text-red-400", 
      bg: "from-gray-800/50 via-gray-700/30 to-gray-800/50", 
      border: "border-gray-600/50",
      icon: Skull,
      glow: "shadow-none",
      stripe: "bg-gradient-to-b from-gray-500 to-gray-600"
    },
    CANCELLED: { 
      color: "text-gray-500", 
      bg: "from-gray-800/50 via-gray-700/30 to-gray-800/50", 
      border: "border-gray-600/50",
      icon: Clock,
      glow: "shadow-none",
      stripe: "bg-gradient-to-b from-gray-500 to-gray-600"
    },
  };

  const config = statusConfig[bet.status] || statusConfig.PENDING;
  const StatusIcon = config.icon;

  return (
    <div
      className={`relative overflow-hidden p-4 rounded-xl bg-gradient-to-br ${config.bg} border-2 ${config.border} ${config.glow} backdrop-blur-sm transition-all duration-300 hover:scale-[1.03] hover:shadow-2xl group`}
      data-testid={`bet-card-${bet.id}`}
    >
      <div className={`absolute left-0 top-0 bottom-0 w-1 ${config.stripe}`} />
      <div className="flex items-start justify-between gap-2 mb-3">
        <p className="text-sm text-gray-300 line-clamp-2 flex-1">
          {bet.newsTitle || "News Prediction"}
        </p>
        <StatusIcon className={`w-5 h-5 ${config.color} shrink-0`} />
      </div>
      
      <div className="flex items-center gap-2 mb-3">
        <Badge
          variant="outline"
          className={`text-xs font-bold px-3 py-1 ${
            bet.choice === "A"
              ? "border-green-500/50 text-green-400 bg-green-500/10"
              : "border-pink-500/50 text-pink-400 bg-pink-500/10"
          }`}
        >
          {bet.choice}
        </Badge>
        <span className="text-xs text-gray-500">
          @{(parseFloat(bet.odds) * 100).toFixed(0)}%
        </span>
      </div>

      <div className="flex items-center justify-between">
        <div>
          {bet.status === "WON" ? (
            <span className="text-lg font-bold text-green-400">
              +{bet.payout?.toLocaleString()} MANA
            </span>
          ) : bet.status === "LOST" ? (
            <span className="text-lg font-bold text-gray-500">
              -{bet.amount.toLocaleString()} MANA
            </span>
          ) : (
            <span className="text-lg font-bold text-yellow-400">
              {bet.amount.toLocaleString()} MANA
            </span>
          )}
        </div>
        {bet.status === "PENDING" && (
          <span className="text-xs text-gray-500">
            {t.projected}: +{bet.potentialWin.toLocaleString()}
          </span>
        )}
      </div>

      <div className="mt-2 pt-2 border-t border-gray-700/50">
        <span className="text-xs text-gray-500">
          {formatDistanceToNow(new Date(bet.createdAt), { addSuffix: true, locale: dateLocale })}
        </span>
      </div>
    </div>
  );
}
