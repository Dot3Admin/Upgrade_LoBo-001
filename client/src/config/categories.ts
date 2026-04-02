// ============================================================
// SUMMON Content Engine v2.0 - The Big 5 Categories
// ============================================================
// 도파민 추구 2030 유저를 위한 '싸움 구경 및 팬덤 플랫폼' 카테고리 구성
// ============================================================

export type SourceType = 'FIXED' | 'DYNAMIC';
export type TriggerType = 'outrage' | 'mockery' | 'anxiety' | 'worship';
export type TopicType = 'BUSINESS' | 'TECHNOLOGY' | 'ENTERTAINMENT' | 'NATION';

export interface CategorySource {
  type: SourceType;
  region?: string;
  topic: TopicType;
}

export interface CategoryConfig {
  id: string;
  name: string;
  description: string;
  source: CategorySource;
}

export const CATEGORY_CONFIG: CategoryConfig[] = [
  {
    id: 'money',
    name: '💸 MONEY GAME',
    description: 'Crypto, Stocks, and Greed',
    source: { type: 'FIXED', region: 'US', topic: 'BUSINESS' }
  },
  {
    id: 'tech',
    name: '🤖 TECH WAR',
    description: 'AI, Apple vs Samsung, Dystopia',
    source: { type: 'FIXED', region: 'US', topic: 'TECHNOLOGY' }
  },
  {
    id: 'kpop',
    name: '🎤 K-SCANDAL',
    description: 'Idols, Agency Feuds, Fandom Wars',
    source: { type: 'FIXED', region: 'KR', topic: 'ENTERTAINMENT' }
  },
  {
    id: 'popcorn',
    name: '🍿 POPCORN',
    description: 'Hollywood, Netflix, Global Gossip',
    source: { type: 'FIXED', region: 'US', topic: 'ENTERTAINMENT' }
  },
  {
    id: 'arena',
    name: '🏟️ ARENA',
    description: 'Local Politics & Social Issues',
    source: { type: 'DYNAMIC', topic: 'NATION' }
  }
];

export const TRIGGER_TYPES: Record<TriggerType, { emoji: string; label: string; labelKo: string }> = {
  outrage: { emoji: '😡', label: 'Outrage', labelKo: '분노' },
  mockery: { emoji: '🤣', label: 'Mockery', labelKo: '비웃음' },
  anxiety: { emoji: '😱', label: 'Anxiety', labelKo: '위기감' },
  worship: { emoji: '😍', label: 'Worship', labelKo: '숭배' }
};

export function getCategoryById(id: string): CategoryConfig | undefined {
  return CATEGORY_CONFIG.find(c => c.id === id);
}

export function getCategoryRegion(id: string, userRegion: string = 'US'): string {
  const category = getCategoryById(id);
  if (!category) return userRegion;
  
  if (category.source.type === 'DYNAMIC') {
    return userRegion;
  }
  return category.source.region || 'US';
}
