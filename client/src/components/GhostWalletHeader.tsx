import { useState, useEffect } from "react";
import { useGhostWallet, formatPoints, getTierColor } from "@/hooks/useGhostWallet";
import { getProgressToNextTier, getTierByPoints } from "@/utils/tierSystem";
import { Bell, History, TrendingUp, Award, Gift, AlertCircle, User } from "lucide-react";
import { Link } from "wouter";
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

type LanguageCode = 'ko' | 'en' | 'ja' | 'zh' | 'de' | 'fr';

interface WalletTranslations {
  yourBalance: string;
  predictions: string;
  accurate: string;
  inaccurate: string;
  viewPredictionHistory: string;
  recentResults: string;
  noRecentNotifications: string;
  dailyBonus: string;
  welcomeBack: string;
  betsSettled: string;
  wins: string;
  losses: string;
  cannotRefill: string;
  error: string;
  freeRescue: string;
  claiming: string;
  manaTo: string;
}

const TRANSLATIONS: Record<LanguageCode, WalletTranslations> = {
  ko: {
    yourBalance: '내 잔액',
    predictions: '예측',
    accurate: '적중',
    inaccurate: '미적중',
    viewPredictionHistory: '예측 기록 보기',
    recentResults: '최근 결과',
    noRecentNotifications: '최근 알림 없음',
    dailyBonus: '🎁 일일 보너스!',
    welcomeBack: '돌아오셨네요!',
    betsSettled: '베팅 정산 완료!',
    wins: '적중',
    losses: '미적중',
    cannotRefill: '충전 불가',
    error: '오류',
    freeRescue: '🆘 무료 구조 (+50 MANA)',
    claiming: '처리중...',
    manaTo: 'MANA 남음',
  },
  en: {
    yourBalance: 'Your Balance',
    predictions: 'Predictions',
    accurate: 'Accurate',
    inaccurate: 'Inaccurate',
    viewPredictionHistory: 'View Prediction History',
    recentResults: 'Recent Results',
    noRecentNotifications: 'No recent notifications',
    dailyBonus: '🎁 Daily Bonus!',
    welcomeBack: 'Welcome back!',
    betsSettled: 'Bets Settled!',
    wins: 'wins',
    losses: 'losses',
    cannotRefill: 'Cannot Refill',
    error: 'Error',
    freeRescue: '🆘 Free Rescue (+50 MANA)',
    claiming: 'Claiming...',
    manaTo: 'MANA to',
  },
  ja: {
    yourBalance: '残高',
    predictions: '予測',
    accurate: '的中',
    inaccurate: '不的中',
    viewPredictionHistory: '予測履歴を見る',
    recentResults: '最近の結果',
    noRecentNotifications: '最近の通知はありません',
    dailyBonus: '🎁 デイリーボーナス！',
    welcomeBack: 'おかえりなさい！',
    betsSettled: 'ベット精算完了！',
    wins: '的中',
    losses: '不的中',
    cannotRefill: '補充できません',
    error: 'エラー',
    freeRescue: '🆘 無料救済 (+50 MANA)',
    claiming: '処理中...',
    manaTo: 'MANA まで',
  },
  zh: {
    yourBalance: '余额',
    predictions: '预测',
    accurate: '准确',
    inaccurate: '不准确',
    viewPredictionHistory: '查看预测记录',
    recentResults: '最近结果',
    noRecentNotifications: '暂无最近通知',
    dailyBonus: '🎁 每日奖励！',
    welcomeBack: '欢迎回来！',
    betsSettled: '投注已结算！',
    wins: '正确',
    losses: '错误',
    cannotRefill: '无法充值',
    error: '错误',
    freeRescue: '🆘 免费救援 (+50 MANA)',
    claiming: '处理中...',
    manaTo: 'MANA 达到',
  },
  de: {
    yourBalance: 'Ihr Guthaben',
    predictions: 'Vorhersagen',
    accurate: 'Richtig',
    inaccurate: 'Falsch',
    viewPredictionHistory: 'Vorhersage-Verlauf anzeigen',
    recentResults: 'Letzte Ergebnisse',
    noRecentNotifications: 'Keine aktuellen Benachrichtigungen',
    dailyBonus: '🎁 Täglicher Bonus!',
    welcomeBack: 'Willkommen zurück!',
    betsSettled: 'Wetten abgerechnet!',
    wins: 'Gewinne',
    losses: 'Verluste',
    cannotRefill: 'Nachfüllen nicht möglich',
    error: 'Fehler',
    freeRescue: '🆘 Kostenlose Rettung (+50 MANA)',
    claiming: 'Wird verarbeitet...',
    manaTo: 'MANA bis',
  },
  fr: {
    yourBalance: 'Votre solde',
    predictions: 'Prédictions',
    accurate: 'Exact',
    inaccurate: 'Inexact',
    viewPredictionHistory: 'Voir historique des prédictions',
    recentResults: 'Résultats récents',
    noRecentNotifications: 'Pas de notifications récentes',
    dailyBonus: '🎁 Bonus quotidien!',
    welcomeBack: 'Bon retour!',
    betsSettled: 'Paris réglés!',
    wins: 'gagnés',
    losses: 'perdus',
    cannotRefill: 'Impossible de recharger',
    error: 'Erreur',
    freeRescue: '🆘 Secours gratuit (+50 MANA)',
    claiming: 'En cours...',
    manaTo: 'MANA vers',
  },
};

const getTranslation = (languageCode: string): WalletTranslations => {
  const code = languageCode as LanguageCode;
  return TRANSLATIONS[code] || TRANSLATIONS.en;
};

const ECONOMY_CONFIG = {
  BANKRUPTCY_THRESHOLD: 20,
};

interface GhostWalletHeaderProps {
  onHistoryClick?: () => void;
  languageCode?: string;
}

export function GhostWalletHeader({ onHistoryClick, languageCode = "en" }: GhostWalletHeaderProps) {
  const { user, tierInfo, notifications, hasUnread, isInitializing, claimDailyBonus, claimFreeRefill, syncBets } = useGhostWallet();
  const [showNotifications, setShowNotifications] = useState(false);
  const [isClaimingRefill, setIsClaimingRefill] = useState(false);
  const [hasSyncedOnMount, setHasSyncedOnMount] = useState(false);
  const { toast } = useToast();
  const t = getTranslation(languageCode);

  useEffect(() => {
    if (user && claimDailyBonus) {
      claimDailyBonus().then((result) => {
        if (result?.claimed) {
          toast({
            title: t.dailyBonus,
            description: `${t.welcomeBack} +${result.bonusAmount} MANA`,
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
              title: `${emoji} ${t.betsSettled}`,
              description: `${winsCount} ${t.wins}, ${lossesCount} ${t.losses} (${profitText} MANA)`,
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
          title: t.cannotRefill,
          description: result?.message || "Please try again later",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: t.error,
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
                <p className="text-sm text-gray-400">{t.yourBalance}</p>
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
                    {pointsNeeded} {t.manaTo} {next.emoji}
                  </span>
                )}
              </div>
              <Progress value={progress} className="h-2" />
            </div>

            <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-gray-700">
              <div>
                <p className="text-lg font-bold text-white">{user.totalBets}</p>
                <p className="text-xs text-gray-400">{t.predictions}</p>
              </div>
              <div>
                <p className="text-lg font-bold text-green-400">{user.totalWins}</p>
                <p className="text-xs text-gray-400">{t.accurate}</p>
              </div>
              <div>
                <p className="text-lg font-bold text-red-400">{user.totalLosses}</p>
                <p className="text-xs text-gray-400">{t.inaccurate}</p>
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
                {t.viewPredictionHistory}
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
                {isClaimingRefill ? t.claiming : t.freeRescue}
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
              {t.recentResults}
            </h3>
          </div>
          <div className="max-h-64 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-4 text-center text-gray-400">
                {t.noRecentNotifications}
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

      <Link href="/my-page">
        <Button
          variant="ghost"
          size="icon"
          className="text-purple-400 hover:text-purple-300 hover:bg-purple-500/10"
          data-testid="button-my-page"
        >
          <User className="w-5 h-5" />
        </Button>
      </Link>
    </div>
  );
}
