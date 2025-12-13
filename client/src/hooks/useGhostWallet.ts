import { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export interface GhostUser {
  id: string;
  points: number;
  tier: string;
  totalBets: number;
  totalWins: number;
  totalLosses: number;
  highestPoints: number;
  createdAt: string;
  updatedAt: string;
}

export interface TierInfo {
  nextTier: string;
  pointsNeeded: number;
  progress: number;
}

export interface Bet {
  id: number;
  userId: string;
  newsId: string;
  newsTitle: string | null;
  choice: string;
  amount: number;
  odds: string;
  potentialWin: number;
  status: "PENDING" | "WON" | "LOST" | "CANCELLED";
  settledAt: string | null;
  payout: number | null;
  createdAt: string;
}

export interface NewsOdds {
  newsId: string;
  oddsA: number;
  oddsB: number;
  totalVotesA: number;
  totalVotesB: number;
  betCount: number;
  winner: string | null;
  isNew?: boolean;
}

export interface Notification {
  id: number;
  type: "win" | "loss";
  newsTitle: string;
  choice: string;
  amount: number;
  payout: number;
  profit: number;
  settledAt: string;
  message: string;
}

const GHOST_UUID_KEY = "summon_ghost_uuid";

function generateUUID(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function useGhostWallet() {
  const queryClient = useQueryClient();
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    let storedId = localStorage.getItem(GHOST_UUID_KEY);
    if (!storedId) {
      storedId = generateUUID();
      localStorage.setItem(GHOST_UUID_KEY, storedId);
    }
    setUserId(storedId);
  }, []);

  const { data: userData, isLoading: isInitializing, refetch: refetchUser } = useQuery({
    queryKey: ["/api/ghost/init"],
    queryFn: async () => {
      if (!userId) return null;
      const res = await fetch("/api/ghost/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (!res.ok) throw new Error("Failed to init ghost user");
      return res.json();
    },
    enabled: !!userId,
    staleTime: 30000,
  });

  const { data: notificationsData, refetch: refetchNotifications } = useQuery({
    queryKey: ["/api/ghost/notifications", userId],
    queryFn: async () => {
      if (!userId) return null;
      const res = await fetch(`/api/ghost/notifications/${userId}`);
      if (!res.ok) throw new Error("Failed to get notifications");
      return res.json();
    },
    enabled: !!userId,
    refetchInterval: 30000,
  });

  const placeBetMutation = useMutation({
    mutationFn: async ({
      newsId,
      newsTitle,
      choice,
      amount,
    }: {
      newsId: string;
      newsTitle: string;
      choice: "A" | "B";
      amount: number;
    }) => {
      const res = await fetch("/api/ghost/bet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, newsId, newsTitle, choice, amount }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to place bet");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ghost/init"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ghost/notifications", userId] });
    },
  });

  const fetchOdds = useCallback(async (newsId: string): Promise<NewsOdds> => {
    const res = await fetch(`/api/ghost/odds/${encodeURIComponent(newsId)}`);
    if (!res.ok) throw new Error("Failed to fetch odds");
    return res.json();
  }, []);

  const fetchHistory = useCallback(async (limit = 20, offset = 0, status?: string) => {
    if (!userId) return null;
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (status) params.set("status", status);
    const res = await fetch(`/api/ghost/${userId}/history?${params}`);
    if (!res.ok) throw new Error("Failed to fetch history");
    return res.json();
  }, [userId]);

  const claimDailyBonus = useCallback(async () => {
    if (!userId) return null;
    const res = await fetch(`/api/ghost/${userId}/daily-bonus`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    const data = await res.json();
    if (res.ok && data.claimed) {
      queryClient.invalidateQueries({ queryKey: ["/api/ghost/init"] });
    }
    return data;
  }, [userId, queryClient]);

  const claimFreeRefill = useCallback(async () => {
    if (!userId) return null;
    const res = await fetch(`/api/ghost/${userId}/free-refill`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    const data = await res.json();
    if (res.ok && data.success) {
      queryClient.invalidateQueries({ queryKey: ["/api/ghost/init"] });
    }
    return { ok: res.ok, ...data };
  }, [userId, queryClient]);

  const syncBets = useCallback(async (pendingBetIds?: number[]) => {
    if (!userId) return null;
    const res = await fetch("/api/ghost/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, pendingBetIds }),
    });
    const data = await res.json();
    if (res.ok && data.synced && data.settledBets.length > 0) {
      queryClient.invalidateQueries({ queryKey: ["/api/ghost/init"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ghost/notifications", userId] });
    }
    return data;
  }, [userId, queryClient]);

  const fetchTodayBetsCount = useCallback(async (): Promise<number> => {
    if (!userId) return 0;
    try {
      const res = await fetch(`/api/ghost/${userId}/history?limit=100&offset=0`);
      if (!res.ok) return 0;
      const data = await res.json();
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayBets = (data.bets || []).filter((bet: Bet) => {
        const betDate = new Date(bet.createdAt);
        return betDate >= today;
      });
      return todayBets.length;
    } catch {
      return 0;
    }
  }, [userId]);

  // 🎯 Fetch today's bet newsIds for category matching
  const fetchTodayBetNewsIds = useCallback(async (): Promise<string[]> => {
    if (!userId) return [];
    try {
      const res = await fetch(`/api/ghost/${userId}/history?limit=100&offset=0`);
      if (!res.ok) return [];
      const data = await res.json();
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayBets = (data.bets || []).filter((bet: Bet) => {
        const betDate = new Date(bet.createdAt);
        return betDate >= today;
      });
      return todayBets.map((bet: Bet) => bet.newsId);
    } catch {
      return [];
    }
  }, [userId]);

  const user: GhostUser | null = userData?.user ?? null;
  const tierInfo: TierInfo | null = userData?.tierInfo ?? null;
  const notifications: Notification[] = notificationsData?.notifications ?? [];
  const hasUnread = notificationsData?.hasUnread ?? false;

  return {
    userId,
    user,
    tierInfo,
    isInitializing,
    isNewUser: userData?.isNewUser ?? false,
    welcomeBonus: userData?.welcomeBonus ?? 0,
    pendingBetsCount: userData?.pendingBetsCount ?? 0,
    notifications,
    hasUnread,
    placeBet: placeBetMutation.mutateAsync,
    isBetting: placeBetMutation.isPending,
    betError: placeBetMutation.error?.message ?? null,
    fetchOdds,
    fetchHistory,
    fetchTodayBetsCount,
    fetchTodayBetNewsIds,
    refetchUser,
    refetchNotifications,
    claimDailyBonus,
    claimFreeRefill,
    syncBets,
  };
}

export function getTierEmoji(tier: string): string {
  if (tier.includes("SUMMONER")) return "💎";
  if (tier.includes("Oracle")) return "🥇";
  if (tier.includes("Analyst")) return "🥉";
  return "🌱";
}

export function getTierColor(tier: string): string {
  if (tier.includes("SUMMONER")) return "text-purple-400";
  if (tier.includes("Oracle")) return "text-yellow-400";
  if (tier.includes("Analyst")) return "text-orange-400";
  return "text-green-400";
}

export function formatPoints(points: number): string {
  if (points >= 10000) return `${(points / 1000).toFixed(1)}k`;
  return points.toLocaleString();
}
