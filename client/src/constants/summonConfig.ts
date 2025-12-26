// ═══════════════════════════════════════════════════════════════════════════
// 시스템 태그 (System Tags)
// LLM 응답 파싱에 사용되는 마커 태그
// ═══════════════════════════════════════════════════════════════════════════
export const SYSTEM_TAGS = {
  METADATA_PERSONAS_START: '[METADATA_PERSONAS]',
  METADATA_PERSONAS_END: '[/METADATA_PERSONAS]',
  OBJECTIVE_SUMMARY_START: '[OBJECTIVE_SUMMARY]',
  OBJECTIVE_SUMMARY_END: '[/OBJECTIVE_SUMMARY]',
  SPEAKER_PREFIX: '[SPEAKER:',
  SPEAKER_SUFFIX: ']',
  END_SPEAKER: '[END_SPEAKER]',
  SUGGESTED_QUESTIONS: '[SUGGESTED_QUESTIONS]',
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// 스트림 구분자 (Stream Delimiter)
// 스트리밍 응답에서 각 발언을 구분하는 구분자
// ═══════════════════════════════════════════════════════════════════════════
export const STREAM_DELIMITER = '|||';

// ═══════════════════════════════════════════════════════════════════════════
// 페르소나 설정 (Persona Configuration)
// 토론에 참여하는 페르소나 수 관련 설정
// ═══════════════════════════════════════════════════════════════════════════
export const PERSONA_CONFIG = {
  MIN_PERSONAS: 10,
  MAX_PERSONAS: 12,
  INITIAL_SPEAKERS: 2,  // 처음 대화 시 보여줄 발언자 수
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// 타임아웃 설정 (Timeout Configuration)
// 각종 API 호출 및 스트리밍 관련 타임아웃 (밀리초)
// ═══════════════════════════════════════════════════════════════════════════
export const TIMEOUT_CONFIG = {
  STREAM_TIMEOUT_MS: 180000,        // 스트림 전체 타임아웃 (3분)
  CACHE_STREAM_TIMEOUT_MS: 30000,   // 캐시 스트림 타임아웃 (30초)
  EVIDENCE_TIMEOUT_MS: 3000,        // 증거 검색 타임아웃 (3초)
  API_TIMEOUT_MS: 30000,            // 일반 API 타임아웃 (30초)
  SEARCH_TIMEOUT_MS: 8000,          // 검색 타임아웃 (8초)
  DEEP_SEARCH_TIMEOUT_MS: 15000,    // 딥서치 타임아웃 (15초)
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// 검증 배지 (Verification Badges)
// ═══════════════════════════════════════════════════════════════════════════
export const VERIFICATION_BADGES = {
  VERIFIED: {
    label: "📰 NEWS",
    color: "bg-blue-500",
    textColor: "text-white",
    icon: "✅"
  },
  UNVERIFIED: {
    label: "🔥 BUZZ",
    color: "bg-yellow-500",
    textColor: "text-black",
    icon: "⚡"
  }
} as const;

export const DISCLAIMER_TEXTS = {
  UNVERIFIED_FOOTER: "※ 이 콘텐츠는 커뮤니티 반응을 요약한 '썰'이며, 사실 확인이 되지 않았습니다.",
  UNVERIFIED_MODAL: "잠깐! ✋ 이건 온라인 커뮤니티에서 떠도는 '루머/반응'이에요. 공식 뉴스가 아니니 재미로만 즐겨주세요! (Facts Not Checked)"
} as const;

export const MEME_BANK = [
  "폼 미쳤다",
  "나락",
  "알빠노",
  "ㄹㅇ",
  "개쩔어",
  "레전드",
  "찐이야",
  "극혐",
  "대박사건",
  "어쩔티비",
  "킹받네",
  "쌉가능",
  "개꿀",
  "헐",
  "ㅋㅋㅋㅋ",
  "팩트폭격",
  "인정",
  "띠용",
  "갓생",
  "역대급"
] as const;

export const TRIGGER_TYPES = {
  ANGER: 'anger',         // 분노 유발 (이게 말이 돼?)
  MOCKERY: 'mockery',     // 조롱/돌리기 (ㅋㅋㅋ 꼴좋다)
  ANXIETY: 'anxiety',     // 불안/생존 (나만 손해 봄?)
  WORSHIP: 'worship'      // 숭배/팬덤 (역시 갓갓!)
} as const;

export type TriggerType = typeof TRIGGER_TYPES[keyof typeof TRIGGER_TYPES];

export const TRIGGER_TYPE_CONFIG: Record<TriggerType, { emoji: string; label: string; labelKo: string; color: string }> = {
  anger: { emoji: '😡', label: 'Anger', labelKo: '분노', color: 'bg-red-500' },
  mockery: { emoji: '🤣', label: 'Mockery', labelKo: '조롱', color: 'bg-yellow-500' },
  anxiety: { emoji: '😱', label: 'Anxiety', labelKo: '불안', color: 'bg-purple-500' },
  worship: { emoji: '😍', label: 'Worship', labelKo: '숭배', color: 'bg-pink-500' }
};

export const DOMAIN_CONFIG: Record<string, { emoji: string; label: string }> = {
  kpop: { emoji: '🎤', label: 'K-POP' },
  tech: { emoji: '💻', label: 'Tech' },
  politics: { emoji: '🏛️', label: 'Politics' },
  crypto: { emoji: '₿', label: 'Crypto' },
  sports: { emoji: '⚽', label: 'Sports' },
  entertainment: { emoji: '🎬', label: 'Entertainment' },
  business: { emoji: '💼', label: 'Business' },
  social: { emoji: '🌐', label: 'Social' },
  general: { emoji: '📰', label: 'General' }
};

export const HEAT_SCORE_THRESHOLDS = {
  HOT: 80,
  WARM: 50,
  COLD: 20
} as const;
