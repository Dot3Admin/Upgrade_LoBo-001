/**
 * Provoker System Configuration
 * Shadow + Daylight Provoker 운영 상수
 */

export const PROVOKER_CONFIG = {
  TARGET_BUFFER: 80,
  TTL_HOURS: 48,
  DAILY_CAP_SHADOW: 300,
  BATCH_SIZE_SHADOW: 15,
  BATCH_SIZE_DAYLIGHT: 10,
  FRESH_HOURS: 24,
  HAND_ICON_QUESTION_COUNT: 5,
  
  MIX_RATIO: {
    SHADOW: 0.7,
    DAYLIGHT: 0.3,
  },
  
  SIMILARITY_THRESHOLD: 0.35,
  
  BADGES: {
    UNVERIFIED: 'UNVERIFIED',
    NEW: 'NEW',
    HOT: 'HOT',
  },
  
  DISCLAIMERS: {
    ko: '※ 확인 안 된 썰일 수 있음',
    en: '※ Unverified rumor',
  },
  
  SOURCE_KINDS: {
    SHADOW_BUZZ: 'shadow_buzz',
    RSS_GROUNDED: 'rss_grounded',
    GOOGLE_TRENDS: 'google_trends',
    REDDIT: 'reddit_api',
    MANUAL: 'manual',
  },
  
  SAFE_FALLBACKS_KO: [
    '요즘 AI가 일자리 다 뺏는다는데, 진짜 그럴까? 🤔',
    '주식 고점에서 샀는데, 이러다 물타기하다 망하는 거 아냐? 📉',
    '드라마 결말 논란 중인데, 제작진 뭐하는 거야? 🎬',
    '연예인 열애설 터졌다는데, 팬들 반응이 심상치 않네? 💔',
    '새 정책 발표됐는데, 이거 국민들한테 진짜 도움 되는 거야? 🏛️',
  ],
  
  SAFE_FALLBACKS_EN: [
    'They say AI is taking all our jobs, is that really true? 🤔',
    'Bought at the top, should I average down or cut losses? 📉',
    'That TV show ending was so controversial, what were they thinking? 🎬',
    'Celebrity dating news dropped, fans seem really upset? 💔',
    'New policy announced, will it actually help anyone? 🏛️',
  ],
} as const;

export type ProvokerBadge = typeof PROVOKER_CONFIG.BADGES[keyof typeof PROVOKER_CONFIG.BADGES];
export type SourceKind = typeof PROVOKER_CONFIG.SOURCE_KINDS[keyof typeof PROVOKER_CONFIG.SOURCE_KINDS];
