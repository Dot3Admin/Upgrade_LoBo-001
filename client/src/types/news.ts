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
