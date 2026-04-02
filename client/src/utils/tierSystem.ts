export interface TierConfig {
  name: string;
  emoji: string;
  minPoints: number;
  maxPoints: number;
  color: string;
  bgColor: string;
  benefits: string[];
}

export const TIER_CONFIGS: TierConfig[] = [
  {
    name: "Newbie",
    emoji: "🌱",
    minPoints: 0,
    maxPoints: 999,
    color: "text-green-400",
    bgColor: "bg-green-500/20",
    benefits: ["Loss Forgiveness (10% cashback on losses)"],
  },
  {
    name: "Analyst",
    emoji: "🥉",
    minPoints: 1000,
    maxPoints: 4999,
    color: "text-orange-400",
    bgColor: "bg-orange-500/20",
    benefits: ["Daily Bonus: +50 MANA"],
  },
  {
    name: "Oracle",
    emoji: "🥇",
    minPoints: 5000,
    maxPoints: 9999,
    color: "text-yellow-400",
    bgColor: "bg-yellow-500/20",
    benefits: ["Early Access to Hot News", "5% Tax on winnings"],
  },
  {
    name: "SUMMONER",
    emoji: "💎",
    minPoints: 10000,
    maxPoints: Infinity,
    color: "text-purple-400",
    bgColor: "bg-purple-500/20",
    benefits: ["VIP Badge", "Leaderboard Priority", "Exclusive Events"],
  },
];

export function getTierByPoints(points: number): TierConfig {
  for (let i = TIER_CONFIGS.length - 1; i >= 0; i--) {
    if (points >= TIER_CONFIGS[i].minPoints) {
      return TIER_CONFIGS[i];
    }
  }
  return TIER_CONFIGS[0];
}

export function getNextTier(currentTier: TierConfig): TierConfig | null {
  const currentIndex = TIER_CONFIGS.findIndex((t) => t.name === currentTier.name);
  if (currentIndex < TIER_CONFIGS.length - 1) {
    return TIER_CONFIGS[currentIndex + 1];
  }
  return null;
}

export function getProgressToNextTier(points: number): {
  current: TierConfig;
  next: TierConfig | null;
  progress: number;
  pointsNeeded: number;
} {
  const current = getTierByPoints(points);
  const next = getNextTier(current);

  if (!next) {
    return { current, next: null, progress: 100, pointsNeeded: 0 };
  }

  const pointsInTier = points - current.minPoints;
  const tierRange = next.minPoints - current.minPoints;
  const progress = Math.min(100, (pointsInTier / tierRange) * 100);
  const pointsNeeded = next.minPoints - points;

  return { current, next, progress, pointsNeeded };
}

export function formatTierDisplay(points: number): string {
  const tier = getTierByPoints(points);
  return `${tier.emoji} ${tier.name}`;
}
