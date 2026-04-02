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

// Opening Briefing - 3-Line Context for room entry
export interface OpeningBriefing {
  title: string;        // short hook with emoji, e.g. "🚨 속보: OOO 터짐"
  summary: string;      // 2 sentences max, conversational, includes Who/What/Why
  question: string;     // debate-trigger question
  badge: "VERIFIED" | "UNVERIFIED";
  disclaimerShort?: string; // required if badge=UNVERIFIED
}

export interface ChaosResponse {
  mainResponse: ChaosMainResponse;
  galleryReactions: GalleryReaction[];
  heatLevel: number;
  moderation: ChaosModeration;
  openingBriefing?: OpeningBriefing; // Generated on first turn only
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

// ============================================================
// Shadow Provoker v2 - Question Source Types
// ============================================================

export type QuestionSource = "PERSPECTIVES" | "PROVOKER" | "FALLBACK";

export interface SuggestedQuestion {
  text: string;
  source: QuestionSource;
  badge?: "UNVERIFIED" | "GLOBAL";
  disclaimerShort?: string;
  provokerId?: string;
  isGlobal?: boolean;  // Step 9: Global-to-Local marker
  globalBadge?: '🇺🇸' | '🌎';  // Step 9: Visual badge
}

export interface ProvokerQueueItem {
  id: string;
  text: string;
  category: string;
  riskLevel: string;
  badge: string;
  disclaimerShort: string;
  createdAt: string;
  isGlobal?: boolean;  // Step 9: Global-to-Local marker
  globalBadge?: '🇺🇸' | '🌎';  // Step 9: Visual badge
  region?: 'KR' | 'US';  // Step 9: Source region
}

// Client-side safety filter for provoker items
export function isValidProvokerQuestion(text: string): boolean {
  if (!text || text.length === 0) return false;
  if (!text.trim().endsWith('?')) return false;
  
  const forbiddenPatterns = [
    /확정적으로|확실히|분명히|틀림없이/,
    /범죄자|살인자|성범죄자|강간범/,
    /^[^가-힣a-zA-Z]*$/,
  ];
  
  for (const pattern of forbiddenPatterns) {
    if (pattern.test(text)) return false;
  }
  
  return true;
}

// Fingerprint-based dedup helper
export function getTextFingerprint(text: string): string {
  const normalized = text
    .toLowerCase()
    .replace(/[^\w\s가-힣]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  
  const chars = normalized.slice(0, 50);
  return chars;
}
