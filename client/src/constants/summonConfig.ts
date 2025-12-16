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
  FOMO: 'fomo',           // 놓치면 손해! (Fear Of Missing Out)
  OUTRAGE: 'outrage',     // 분노 유발 (이게 말이 돼?)
  CURIOSITY: 'curiosity', // 궁금증 자극 (어떻게 될까?)
  SCHADENFREUDE: 'schadenfreude'  // 남의 불행에서 즐거움 (쌤통!)
} as const;

export type TriggerType = typeof TRIGGER_TYPES[keyof typeof TRIGGER_TYPES];

export const HEAT_SCORE_THRESHOLDS = {
  HOT: 80,
  WARM: 50,
  COLD: 20
} as const;
