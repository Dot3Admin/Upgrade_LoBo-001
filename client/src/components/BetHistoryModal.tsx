import { useState, useEffect } from "react";
import { useGhostWallet, Bet } from "@/hooks/useGhostWallet";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { History, Trophy, Skull, Clock, TrendingUp, TrendingDown } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ko, ja, zhCN, de, fr, enUS, Locale } from "date-fns/locale";

type LanguageCode = 'ko' | 'en' | 'ja' | 'zh' | 'de' | 'fr';

interface BetHistoryTranslations {
  predictionHistory: string;
  total: string;
  accurate: string;
  inaccurate: string;
  accuracy: string;
  profitLoss: string;
  all: string;
  pending: string;
  noPredictions: string;
  return: string;
  projected: string;
}

const TRANSLATIONS: Record<LanguageCode, BetHistoryTranslations> = {
  ko: {
    predictionHistory: '예측 기록',
    total: '전체',
    accurate: '적중',
    inaccurate: '미적중',
    accuracy: '적중률',
    profitLoss: '손익',
    all: '전체',
    pending: '대기중',
    noPredictions: '아직 예측이 없습니다',
    return: '수익률',
    projected: '예상',
  },
  en: {
    predictionHistory: 'Prediction History',
    total: 'Total',
    accurate: 'Accurate',
    inaccurate: 'Inaccurate',
    accuracy: 'Accuracy',
    profitLoss: 'Profit/Loss',
    all: 'All',
    pending: 'Pending',
    noPredictions: 'No predictions yet',
    return: 'return',
    projected: 'Projected',
  },
  ja: {
    predictionHistory: '予測履歴',
    total: '合計',
    accurate: '的中',
    inaccurate: '不的中',
    accuracy: '的中率',
    profitLoss: '損益',
    all: '全て',
    pending: '保留中',
    noPredictions: 'まだ予測がありません',
    return: '収益率',
    projected: '予想',
  },
  zh: {
    predictionHistory: '预测记录',
    total: '总计',
    accurate: '准确',
    inaccurate: '不准确',
    accuracy: '准确率',
    profitLoss: '盈亏',
    all: '全部',
    pending: '待定',
    noPredictions: '暂无预测',
    return: '收益率',
    projected: '预计',
  },
  de: {
    predictionHistory: 'Vorhersage-Verlauf',
    total: 'Gesamt',
    accurate: 'Richtig',
    inaccurate: 'Falsch',
    accuracy: 'Genauigkeit',
    profitLoss: 'Gewinn/Verlust',
    all: 'Alle',
    pending: 'Ausstehend',
    noPredictions: 'Noch keine Vorhersagen',
    return: 'Rendite',
    projected: 'Voraussichtlich',
  },
  fr: {
    predictionHistory: 'Historique des prédictions',
    total: 'Total',
    accurate: 'Exact',
    inaccurate: 'Inexact',
    accuracy: 'Précision',
    profitLoss: 'Profit/Perte',
    all: 'Tout',
    pending: 'En attente',
    noPredictions: 'Pas encore de prédictions',
    return: 'rendement',
    projected: 'Prévu',
  },
};

const getDateLocale = (languageCode: string) => {
  switch (languageCode) {
    case 'ko': return ko;
    case 'ja': return ja;
    case 'zh': return zhCN;
    case 'de': return de;
    case 'fr': return fr;
    default: return enUS;
  }
};

const getTranslation = (languageCode: string): BetHistoryTranslations => {
  const code = languageCode as LanguageCode;
  return TRANSLATIONS[code] || TRANSLATIONS.en;
};

interface BetHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  languageCode?: string;
}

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

export function BetHistoryModal({ isOpen, onClose, languageCode = "en" }: BetHistoryModalProps) {
  const { fetchHistory } = useGhostWallet();
  const [historyData, setHistoryData] = useState<HistoryData | null>(null);
  const [activeTab, setActiveTab] = useState("all");
  const [isLoading, setIsLoading] = useState(false);
  const t = getTranslation(languageCode);
  const dateLocale = getDateLocale(languageCode);

  useEffect(() => {
    if (isOpen) {
      setIsLoading(true);
      fetchHistory(50, 0)
        .then((data) => setHistoryData(data))
        .catch(console.error)
        .finally(() => setIsLoading(false));
    }
  }, [isOpen, fetchHistory]);

  const filteredBets = historyData?.bets.filter((bet) => {
    if (activeTab === "all") return true;
    if (activeTab === "pending") return bet.status === "PENDING";
    if (activeTab === "won") return bet.status === "WON";
    if (activeTab === "lost") return bet.status === "LOST";
    return true;
  }) ?? [];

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

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg bg-gray-900 border-gray-700 text-white max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <History className="w-5 h-5 text-purple-400" />
            {t.predictionHistory}
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-4 gap-2 p-3 bg-gray-800 rounded-lg">
          <div className="text-center">
            <p className="text-xl font-bold text-white">{stats.totalBets}</p>
            <p className="text-xs text-gray-400">{t.total}</p>
          </div>
          <div className="text-center">
            <p className="text-xl font-bold text-green-400">{stats.totalWins}</p>
            <p className="text-xs text-gray-400">{t.accurate}</p>
          </div>
          <div className="text-center">
            <p className="text-xl font-bold text-red-400">{stats.totalLosses}</p>
            <p className="text-xs text-gray-400">{t.inaccurate}</p>
          </div>
          <div className="text-center">
            <p className="text-xl font-bold text-yellow-400">{winRate}%</p>
            <p className="text-xs text-gray-400">{t.accuracy}</p>
          </div>
        </div>

        <div className={`flex items-center justify-center gap-2 p-3 rounded-lg ${
          profitLoss >= 0 ? "bg-green-500/10" : "bg-red-500/10"
        }`}>
          {profitLoss >= 0 ? (
            <TrendingUp className="w-5 h-5 text-green-400" />
          ) : (
            <TrendingDown className="w-5 h-5 text-red-400" />
          )}
          <span className={`text-lg font-bold ${profitLoss >= 0 ? "text-green-400" : "text-red-400"}`}>
            {profitLoss >= 0 ? "+" : ""}{profitLoss.toLocaleString()} MANA
          </span>
          <span className="text-gray-400 text-sm">{t.profitLoss}</span>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4 bg-gray-800">
            <TabsTrigger value="all" className="text-xs">{t.all}</TabsTrigger>
            <TabsTrigger value="pending" className="text-xs">
              <Clock className="w-3 h-3 mr-1" />
              {t.pending}
            </TabsTrigger>
            <TabsTrigger value="won" className="text-xs">
              <Trophy className="w-3 h-3 mr-1" />
              {t.accurate}
            </TabsTrigger>
            <TabsTrigger value="lost" className="text-xs">
              <Skull className="w-3 h-3 mr-1" />
              {t.inaccurate}
            </TabsTrigger>
          </TabsList>

          <TabsContent value={activeTab} className="mt-3">
            <ScrollArea className="h-64">
              {isLoading ? (
                <div className="flex items-center justify-center h-32">
                  <div className="animate-spin w-6 h-6 border-2 border-purple-500 border-t-transparent rounded-full" />
                </div>
              ) : filteredBets.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-32 text-gray-400">
                  <History className="w-8 h-8 mb-2 opacity-50" />
                  <p>{t.noPredictions}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredBets.map((bet) => (
                    <BetHistoryItem key={bet.id} bet={bet} t={t} dateLocale={dateLocale} />
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function BetHistoryItem({ bet, t, dateLocale }: { bet: Bet; t: BetHistoryTranslations; dateLocale: Locale }) {
  const statusConfig = {
    PENDING: { color: "text-yellow-400", bg: "bg-yellow-500/10", icon: Clock },
    WON: { color: "text-green-400", bg: "bg-green-500/10", icon: Trophy },
    LOST: { color: "text-gray-500", bg: "bg-gray-500/10", icon: Skull },
    CANCELLED: { color: "text-gray-500", bg: "bg-gray-500/10", icon: History },
  };

  const config = statusConfig[bet.status] || statusConfig.PENDING;
  const StatusIcon = config.icon;

  return (
    <div
      className={`p-3 rounded-lg ${config.bg} border border-gray-700/50`}
      data-testid={`bet-history-item-${bet.id}`}
    >
      <div className="flex justify-between items-start gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm text-gray-300 truncate">
            {bet.newsTitle || "News Prediction"}
          </p>
          <div className="flex items-center gap-2 mt-1">
            <Badge
              variant="outline"
              className={`text-xs ${
                bet.choice === "A"
                  ? "border-green-500/50 text-green-400"
                  : "border-pink-500/50 text-pink-400"
              }`}
            >
              {bet.choice}
            </Badge>
            <span className="text-xs text-gray-500">
              {(parseFloat(bet.odds) * 100).toFixed(0)}% {t.return}
            </span>
            <span className="text-xs text-gray-500">
              {formatDistanceToNow(new Date(bet.createdAt), { addSuffix: true, locale: dateLocale })}
            </span>
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="flex items-center gap-1">
            <StatusIcon className={`w-4 h-4 ${config.color}`} />
            {bet.status === "WON" ? (
              <span className="text-sm font-bold text-yellow-400">
                +{bet.payout?.toLocaleString()} MANA
              </span>
            ) : bet.status === "LOST" ? (
              <span className="text-sm font-bold text-gray-500">
                -{bet.amount.toLocaleString()} MANA
              </span>
            ) : (
              <span className="text-sm font-bold text-yellow-400">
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
      </div>
    </div>
  );
}
