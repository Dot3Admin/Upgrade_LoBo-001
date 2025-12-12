import { useState, useEffect } from "react";
import { useGhostWallet, formatPoints, getTierColor } from "@/hooks/useGhostWallet";
import { getProgressToNextTier, getTierByPoints } from "@/utils/tierSystem";
import { Bell, History, TrendingUp, Award, Gift, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const ECONOMY_CONFIG = {
  BANKRUPTCY_THRESHOLD: 20,
};

interface GhostWalletHeaderProps {
  onHistoryClick?: () => void;
}

export function GhostWalletHeader({ onHistoryClick }: GhostWalletHeaderProps) {
  const { user, tierInfo, notifications, hasUnread, isInitializing, claimDailyBonus, claimFreeRefill, syncBets } = useGhostWallet();
  const [showNotifications, setShowNotifications] = useState(false);
  const [isClaimingRefill, setIsClaimingRefill] = useState(false);
  const [hasSyncedOnMount, setHasSyncedOnMount] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (user && claimDailyBonus) {
      claimDailyBonus().then((result) => {
        if (result?.claimed) {
          toast({
            title: "🎁 Daily Bonus!",
            description: `Welcome back! +${result.bonusAmount} MANA`,
          });
        }
      }).catch(console.error);
    }
  }, [user?.id]);

  useEffect(() => {
    if (user && syncBets && !hasSyncedOnMount) {
      setHasSyncedOnMount(true);
      syncBets().then((result) => {
        if (result?.synced && result.summary?.totalSettled > 0) {
          const { winsCount, lossesCount, netProfit } = result.summary;
          if (winsCount > 0 || lossesCount > 0) {
            const profitText = netProfit >= 0 ? `+${netProfit.toLocaleString()}` : `${netProfit.toLocaleString()}`;
            const emoji = netProfit >= 0 ? "🏆" : "💀";
            toast({
              title: `${emoji} Bets Settled!`,
              description: `${winsCount} wins, ${lossesCount} losses (${profitText} MANA)`,
              duration: 6000,
            });
          }
        }
      }).catch(console.error);
    }
  }, [user?.id, syncBets, hasSyncedOnMount]);

  const handleFreeRefill = async () => {
    if (!claimFreeRefill || isClaimingRefill) return;
    
    setIsClaimingRefill(true);
    try {
      const result = await claimFreeRefill();
      if (result?.ok && result?.success) {
        toast({
          title: "🆘 Rescue Complete!",
          description: `+${result.refillAmount} MANA added to your wallet`,
        });
      } else {
        toast({
          title: "Cannot Refill",
          description: result?.message || "Please try again later",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to process refill",
        variant: "destructive",
      });
    } finally {
      setIsClaimingRefill(false);
    }
  };

  if (isInitializing || !user) {
    return (
      <div className="flex items-center gap-2 animate-pulse">
        <div className="h-8 w-24 bg-gray-700 rounded-lg" />
      </div>
    );
  }

  const tier = getTierByPoints(user.points);
  const { progress, pointsNeeded, next } = getProgressToNextTier(user.points);
  const isBankrupt = user.points < ECONOMY_CONFIG.BANKRUPTCY_THRESHOLD;

  return (
    <div className="flex items-center gap-3">
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            className={`flex items-center gap-2 px-3 py-2 h-auto rounded-xl ${tier.bgColor} hover:opacity-90 transition-all`}
            data-testid="ghost-wallet-button"
          >
            <span className="text-lg">{tier.emoji}</span>
            <span className={`font-bold ${tier.color}`}>
              {formatPoints(user.points)} MANA
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-0 bg-gray-900 border-gray-700" align="end">
          <div className="p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-400">Your Balance</p>
                <p className={`text-2xl font-bold ${tier.color}`}>
                  {user.points.toLocaleString()} MANA
                </p>
              </div>
              <div className={`p-3 rounded-full ${tier.bgColor}`}>
                <span className="text-2xl">{tier.emoji}</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className={tier.color}>{tier.emoji} {tier.name}</span>
                {next && (
                  <span className="text-gray-400">
                    {pointsNeeded} MANA to {next.emoji}
                  </span>
                )}
              </div>
              <Progress value={progress} className="h-2" />
            </div>

            <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-gray-700">
              <div>
                <p className="text-lg font-bold text-white">{user.totalBets}</p>
                <p className="text-xs text-gray-400">Predictions</p>
              </div>
              <div>
                <p className="text-lg font-bold text-green-400">{user.totalWins}</p>
                <p className="text-xs text-gray-400">Accurate</p>
              </div>
              <div>
                <p className="text-lg font-bold text-red-400">{user.totalLosses}</p>
                <p className="text-xs text-gray-400">Inaccurate</p>
              </div>
            </div>

            {onHistoryClick && (
              <Button
                variant="outline"
                className="w-full border-gray-600 text-gray-300 hover:bg-gray-800"
                onClick={onHistoryClick}
                data-testid="view-history-button"
              >
                <History className="w-4 h-4 mr-2" />
                View Prediction History
              </Button>
            )}

            {isBankrupt && (
              <Button
                variant="outline"
                className="w-full border-amber-500/50 text-amber-400 hover:bg-amber-500/10"
                onClick={handleFreeRefill}
                disabled={isClaimingRefill}
                data-testid="free-refill-button"
              >
                <Gift className="w-4 h-4 mr-2" />
                {isClaimingRefill ? "Claiming..." : "🆘 Free Rescue (+50 MANA)"}
              </Button>
            )}
          </div>
        </PopoverContent>
      </Popover>

      <Popover open={showNotifications} onOpenChange={setShowNotifications}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            data-testid="notifications-button"
          >
            <Bell className="w-5 h-5 text-gray-400" />
            {hasUnread && (
              <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-pulse" />
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0 bg-gray-900 border-gray-700" align="end">
          <div className="p-3 border-b border-gray-700">
            <h3 className="font-semibold text-white flex items-center gap-2">
              <Bell className="w-4 h-4" />
              Recent Results
            </h3>
          </div>
          <div className="max-h-64 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-4 text-center text-gray-400">
                No recent notifications
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`p-3 border-b border-gray-800 last:border-0 ${
                    notif.type === "win" ? "bg-green-500/5" : "bg-red-500/5"
                  }`}
                  data-testid={`notification-${notif.id}`}
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-300 truncate">
                        {notif.newsTitle}
                      </p>
                      <p className={`text-sm font-medium ${
                        notif.type === "win" ? "text-yellow-400" : "text-gray-500"
                      }`}>
                        {notif.message}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={`ml-2 shrink-0 ${
                        notif.type === "win"
                          ? "border-green-500 text-green-400"
                          : "border-gray-600 text-gray-500"
                      }`}
                    >
                      {notif.choice}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
