import { useState, useEffect } from "react";
import { useGhostWallet, Bet } from "@/hooks/useGhostWallet";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { History, Trophy, Skull, Clock, TrendingUp, TrendingDown } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface BetHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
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

export function BetHistoryModal({ isOpen, onClose }: BetHistoryModalProps) {
  const { fetchHistory } = useGhostWallet();
  const [historyData, setHistoryData] = useState<HistoryData | null>(null);
  const [activeTab, setActiveTab] = useState("all");
  const [isLoading, setIsLoading] = useState(false);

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
            Prediction History
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-4 gap-2 p-3 bg-gray-800 rounded-lg">
          <div className="text-center">
            <p className="text-xl font-bold text-white">{stats.totalBets}</p>
            <p className="text-xs text-gray-400">Total</p>
          </div>
          <div className="text-center">
            <p className="text-xl font-bold text-green-400">{stats.totalWins}</p>
            <p className="text-xs text-gray-400">Accurate</p>
          </div>
          <div className="text-center">
            <p className="text-xl font-bold text-red-400">{stats.totalLosses}</p>
            <p className="text-xs text-gray-400">Inaccurate</p>
          </div>
          <div className="text-center">
            <p className="text-xl font-bold text-yellow-400">{winRate}%</p>
            <p className="text-xs text-gray-400">Accuracy</p>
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
          <span className="text-gray-400 text-sm">Profit/Loss</span>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4 bg-gray-800">
            <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
            <TabsTrigger value="pending" className="text-xs">
              <Clock className="w-3 h-3 mr-1" />
              Pending
            </TabsTrigger>
            <TabsTrigger value="won" className="text-xs">
              <Trophy className="w-3 h-3 mr-1" />
              Accurate
            </TabsTrigger>
            <TabsTrigger value="lost" className="text-xs">
              <Skull className="w-3 h-3 mr-1" />
              Inaccurate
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
                  <p>No predictions yet</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredBets.map((bet) => (
                    <BetHistoryItem key={bet.id} bet={bet} />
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

function BetHistoryItem({ bet }: { bet: Bet }) {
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
              {(parseFloat(bet.odds) * 100).toFixed(0)}% return
            </span>
            <span className="text-xs text-gray-500">
              {formatDistanceToNow(new Date(bet.createdAt), { addSuffix: true })}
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
              Projected: +{bet.potentialWin.toLocaleString()}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
