import type { TriggerType } from '@/constants/summonConfig';

export interface SummonCard {
  // [Content Core]
  title: string;
  summary: string;
  share_quote: string;

  // [Interactive - Gamification]
  poll_question: string;
  poll_options: [string, string];
  suggested_questions: string[];

  // [Classification]
  domain: string;
  category: string;
  trigger_type: TriggerType;

  // [Safety & Meta]
  is_verified: boolean;
  heat_score: number;

  // [Context]
  original_link: string;
}

export interface SummonCardResponse {
  cards: SummonCard[];
  total: number;
  category: string;
}

// ============================================================
// SUMMON v3.5 - Chat Chaos Multi-Persona System
// ============================================================

export type Emotion = "neutral" | "angry" | "crying" | "panic" | "smug";
export type GalleryRole = "Fan" | "Anti" | "Reporter" | "Bystander";
export type SourceTier = "verified_cluster" | "unverified_buzz";

export interface GalleryReaction {
  role: GalleryRole;
  text: string;
  intensity: 1 | 2 | 3;
}

export interface ChaosMainResponse {
  text: string;
  emotion: Emotion;
  isShouting: boolean;
  citeAnchors: string[];
}

export interface ChaosModeration {
  sourceTier: SourceTier;
  rumorLabel?: "UNVERIFIED" | "ALLEGED";
  disclaimerShort?: string;
}

export interface ChaosResponse {
  mainResponse: ChaosMainResponse;
  galleryReactions: GalleryReaction[];
  heatLevel: number;
  moderation: ChaosModeration;
}

// Heat calculation utility (client-side)
export function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, n));
}

export function calcHeat(params: {
  previousHeat: number;
  turnCount: number;
  sourceTier: SourceTier;
}): number {
  const base = clamp(params.previousHeat);
  // Turn 1-2: +8, Turn 3-4: +18, Turn 5+: +30
  let add = 8;
  if (params.turnCount >= 3) add = 18;
  if (params.turnCount >= 5) add = 30;
  
  // [Safety Brake] 미확인 썰(Buzz)은 너무 과열되지 않게 제동 (-8)
  if (params.sourceTier === "unverified_buzz") add = Math.max(0, add - 8);
  
  return clamp(base + add);
}

// Heat-based gallery reaction count
export function getGalleryCount(heatLevel: number): number {
  if (heatLevel >= 70) return 3;
  if (heatLevel >= 40) return 2;
  return 1;
}

// Heat-based emotion mapping
export function getEmotionFromHeat(heatLevel: number): Emotion {
  if (heatLevel >= 70) return "angry";
  if (heatLevel >= 40) return "panic";
  return "neutral";
}
