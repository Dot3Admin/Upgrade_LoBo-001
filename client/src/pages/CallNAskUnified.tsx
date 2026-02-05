import {
  useEffect,
  useCallback,
  useMemo,
  Children,
  cloneElement,
} from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import {
  DialogContent,
  DialogTitle,
import {
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogFooter,
  AlertDialogAction,
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
  Popover,
  PopoverTrigger,
import {
  TooltipContent,
  TooltipTrigger,
import {
  DropdownMenuContent,
  DropdownMenuTrigger,
import {
  DrawerContent,
  DrawerTitle,
} from "@/components/ui/drawer";
  Collapsible,
  CollapsibleTrigger,
import {
  ExternalLink,
  MessageCircle,
  Home,
  Newspaper,
  Building2,
  Tv,
  Heart,
  TrendingUp,
  Lightbulb,
  ChevronRight,
  Share2,
  Target,
  Search,
  X,
  Info,
  AlertTriangle,
  Trash2,
  Save,
  RefreshCw,
  Copy,
  FolderOpen,
} from "lucide-react";
// NodeBar removed - replaced by inline TeaserCarousel (Step 16)
import { DeepDivePanel } from "@/components/DeepDivePanel";
import { COUNTRY_CONFIGS, type CountryCode } from "@/lib/countryConfig";
import { useToast } from "@/hooks/use-toast";
import ReactMarkdown from "react-markdown";
import type {
  FollowUpQuestion,
} from "@shared/schema";
  getRandomQuestions,
  type SampleQuestion,
import {
  extractCharacterNameFromMessage,
  analyzeEmotionFromContent,
} from "@/components/EmotionAvatar";
// import { useGhostWallet, formatPoints, NewsOdds } from "@/hooks/useGhostWallet";
// import { GhostWalletHeader } from "@/components/GhostWalletHeader";
// import { BetHistoryModal } from "@/components/BetHistoryModal";
import { MarketOverviewCard } from "@/components/MarketOverviewCard";
  StockArenaCarousel,
} from "@/components/StockArenaCarousel";
import myDeluTextLogo from "@/assets/mydelu-text.png";
import { MarketTickerBar } from "@/components/MarketTickerBar";
import { PixelHand } from "@/components/ui/PixelHand";
import type {
  ProvokerQueueItem,
} from "@/types/news";
import {
  trackTabSelect,
  trackSearchSubmit,
  trackHandShown,
  trackHandClickInsert,
  trackPageView,
import {
  SYSTEM_TAG_NAMES,
} from "@/constants/summonConfig";
import { ensureAuthorUuid, useSummonAuthor } from "@/hooks/useSummonAuthor";
  useUserPersona,
} from "@/hooks/useUserPersona";
import { isHomeV2Enabled, isMyDeluHomeEnabled } from "@/lib/featureFlags";
import {
  getDefaultScenarioOptionsV2,
import {
  type ScenarioOptionsV2,
} from "@shared/scenarioOptionsV2";
import { InfoDropdownButton } from "@/components/InfoDropdownButton";
import { SafeShareModal } from "@/components/SafeShareModal";
  extractAllCharacterMetadata,
  sanitizeSelfInsertMarker,
import type { CharacterMetadata } from "@shared/schema";
import { detectNarrativeLoop, generateAntiLoopHint } from "@/lib/narrativeLoopDetector";
import { type GenrePreset, extractDirectInputValue } from "@/constants/genrePresets";
// 🎭 V310.0: Character Trait Parsing - "이름(설정)" -> displayName + characterTrait
  const trimmed = input.trim();
  const match = trimmed.match(/^(.+?)\s*\((.+)\)$/);
}
interface Agent {
  name: string;
  backgroundColor: string;
  description?: string;

  name: string;
  stance: string;
  supportive_indices: number[];
  dialogue?: string; // 🎬 시나리오 작가 모드: 1인칭 반박 대사
}
interface PerspectiveData {
  errorCode?: string;
  perspectives: PersonaMetadata[];
  sourcesReused?: boolean;
}
// 🌐 V533: 공유 토스트 다국어 번역
  string,
    successTitle: string;
    failTitle: string;
  }
  ko: {
    successDesc:
    failTitle: "공유 실패",
  },
    successTitle: "🎬 Share Link Created",
      "Link copied to clipboard. Use this link to replay the conversation.",
    failDesc: "Unable to create share link.",
  jp: {
    successDesc:
    failTitle: "共有失敗",
  },
    successTitle: "🎬 Enlace compartido creado",
      "Enlace copiado al portapapeles. Usa este enlace para reproducir la conversación.",
    failDesc: "No se pudo crear el enlace.",
  pt: {
    successDesc:
    failTitle: "Falha ao compartilhar",
  },
    successTitle: "🎬 Na-create ang Share Link",
      "Nakopya ang link sa clipboard. Gamitin ang link na ito para i-replay ang conversation.",
    failDesc: "Hindi makalikha ng share link.",
  zh: {
    successDesc: "链接已复制到剪贴板。使用此链接可以重播对话。",
    failDesc: "无法创建分享链接。",
  th: {
    successDesc:
    failTitle: "แชร์ล้มเหลว",
  },
    successTitle: "🎬 शेयर लिंक बनाया गया",
      "लिंक क्लिपबोर्ड पर कॉपी किया गया। इस लिंक का उपयोग बातचीत को दोबारा चलाने के लिए करें।",
    failDesc: "शेयर लिंक नहीं बनाया जा सका।",
  ru: {
    successDesc:
    failTitle: "Ошибка",
  },

  kr: "ko",
  jp: "jp",
  pt: "pt",
  cn: "zh",
  in: "hi",
};
const CATEGORY_KEYWORDS: Record<string, string[]> = {
    "투자",
    "금융",
    "Finance",
    "애널리스트",
    "펀드",
    "은행",
  ],
    "정치",
    "의원",
    "대통령",
    "법원",
    "국회",
    "정부",
  사회_반응: [
    "사회",
    "활동가",
    "국민",
    "교수",
  ],
    "기술",
    "AI",
    "개발",
    "CTO",
    "소프트웨어",
  ],

  const roleLower = role.toLowerCase();
    if (keywords.some((keyword) => roleLower.includes(keyword.toLowerCase()))) {
    }
  return null;

interface SuggestionChip {
  title: string;
  desc: string;

interface SourceChunk {
  url: string;
}
interface SourceSupport {
  endIndex: number;
  chunkIndices: number[];

// 1. 새 형식: {chunks: [...], supports: [...]}
type MessageSources =
  | SourceChunk[];
// 🎯 Step 74: 발언 유형 메타데이터 (Grounded vs Inferred)
  type: "grounded" | "inferred";
  evidenceSnippet?: string;
}
interface Message {
  content: string;
  senderName?: string;
  agentId?: number;
  agent?: Agent;
  references?: MessageReference[];
  perspectives?: PersonaMetadata[];
  sources?: MessageSources; // 📚 Perplexity 스타일 인용 출처
  smartChip?: SmartChipData; // 🎯 Step 13: 심화 분석 트리거 버튼 데이터
    // 🎯 Step 152+153: 동적 질문 및 검색 결과 없음 플래그
      id: string;
      icon: string;
    }> | null;
  } | null;
}
interface Candidate {
  primaryDescriptor: string;
  confidence: number;
}
interface CallNAskUnifiedProps {
  guestToken: string | null;
  groupChatId?: number;
}
// 📰 Google News 인터페이스
  id: string;
  transformedTitle?: string; // AI가 재작성한 VERDICT 스타일 제목
  source: string;
  sourceUrl?: string; // 🎯 Step 82: DB 컬럼명 (URL 기반 캐싱용)
  section: string;
  sideA?: string; // conflict 타입일 때 Side A 레이블
  insightContext?: string; // insight 타입일 때 배경 설명
  briefingA?: string; // 🎯 Argument/reason to support Side A (max 80 chars)
  // 🆕 v3.0 - Verification & Heat System
  heatScore?: number; // 0~100 (도파민 점수)
  // 🆕 v3.0 - Gamification & Classification
  domain?: string; // 소재 분류 (kpop, tech, politics, crypto...)
  deepDiveQuestions?: Array<{
    nickname: string;
    question: string;
  // 🎯 계층형 질문: DB 하위 질문 배열 (있으면 AI 생성 대신 사용)
}
interface CachedNews {
  lastUpdated: string;
}
interface NewsResponse {
  sections: Record<string, string>;
  cacheStatus: {
    lastUpdated: string | null;
    itemCount: number;
}
// ============================================================
// ============================================================
  id: string;
  label: string;
}
// ============================================================
// ============================================================
// Categories: SPORTS, POLITICS, GAME, KPOP, ENTERTAINMENT
// ============================================================
  { id: "SPORTS", emoji: "🏟️", label: "SPORTS", labelKo: "스포츠" },
  { id: "GAME", emoji: "🎮", label: "GAME", labelKo: "게임" },
  { id: "ENTERTAINMENT", emoji: "🍿", label: "ENTERTAINMENT", labelKo: "엔터" },

const NEWS_SECTION_ICONS: Record<string, JSX.Element> = {
  POLITICS: <span className="text-base">🏛️</span>,
  KPOP: <span className="text-base">🎤</span>,
  // Legacy (for backward compatibility)
  tech: <span className="text-base">💻</span>,
  popcorn: <span className="text-base">🍿</span>,
  home: <Home className="w-4 h-4" />,
  korea: <TrendingUp className="w-4 h-4" />,
  business: <Building2 className="w-4 h-4" />,
  entertainment: <Tv className="w-4 h-4" />,
  health: <Heart className="w-4 h-4" />,

const cleanNewsTitle = (title: string): string => {

  // **Target_Entity:** ... **News_Summary:** ... **Verdict_Question:** ... 패턴 제거
  cleaned = cleaned.replace(/Target[_\\]*Entity:[\s\S]*$/i, "");
  // 1. 끝부분의 출처 제거 (- 경향신문, - 조선일보, - 한겨레 등)

  cleaned = cleaned.replace(/^\s*\[[^\]]+\]\s*/g, "");
  return cleaned.trim();

const getColorWithOpacity = (color: string, opacity: number): string => {
    red: "220, 38, 38",
    green: "22, 163, 74",
    gray: "75, 85, 99",

  return `rgba(${rgb}, ${opacity})`;

const CHARACTER_COLORS = [
    primary: "#3B82F6",
    border: "rgba(59, 130, 246, 0.3)",
  {
    light: "rgba(16, 185, 129, 0.08)",
  }, // Emerald
    primary: "#F59E0B",
    border: "rgba(245, 158, 11, 0.3)",
  {
    light: "rgba(239, 68, 68, 0.08)",
  }, // Red
    primary: "#8B5CF6",
    border: "rgba(139, 92, 246, 0.3)",
  {
    light: "rgba(236, 72, 153, 0.08)",
  }, // Pink
    primary: "#06B6D4",
    border: "rgba(6, 182, 212, 0.3)",
  {
    light: "rgba(132, 204, 22, 0.08)",
  }, // Lime

const SCENARIO_PASTEL_COLORS = [
    primary: "#6366F1",
    border: "rgba(99, 102, 241, 0.25)",
  {
    light: "rgba(244, 114, 182, 0.15)",
  }, // Pink pastel
    primary: "#34D399",
    border: "rgba(52, 211, 153, 0.25)",
  {
    light: "rgba(251, 191, 36, 0.15)",
  }, // Amber pastel
    primary: "#A78BFA",
    border: "rgba(167, 139, 250, 0.25)",
  {
    light: "rgba(34, 211, 238, 0.15)",
  }, // Cyan pastel
    primary: "#FB7185",
    border: "rgba(251, 113, 133, 0.25)",
  {
    light: "rgba(74, 222, 128, 0.15)",
  }, // Green pastel

  string,
> = {};

// 핵심 원칙:
// 2. Director Mode 편집 시에도 완전히 동일한 스타일 적용 (줄바꿈 위치 동일)
// 4. 시나리오 모드: 말풍선 꼬리 + 80% 너비 제한
  // 말풍선 컨테이너 공통 스타일
  // 말풍선 라운딩 (일반)
  // 말풍선 라운딩 (시나리오 모드 - 꼬리 포함)
  roundedRight: "rounded-[16px] rounded-br-[4px]",
  text: "text-[16px] leading-[1.6] text-slate-100",
  editable: "focus:outline-none cursor-text whitespace-pre-wrap min-h-[1.6em]",
  maxWidthScenario: "max-w-[80%] sm:max-w-[75%]",
  maxWidthNormal: "max-w-[95%] sm:max-w-[85%]",

// 핵심 원칙:
// 2. 단일 컬럼 중앙 흐름, 좌우 정렬 폐기
// 4. 지문: 이탤릭체 + 연한 회색
const NOVEL_STYLE = {
  wrapper: "bg-[#040404] min-h-screen",
  container: "max-w-3xl mx-auto px-4 sm:px-10 py-5",
  // 씬 타이틀: SCENE N (볼드 중앙)
  sceneTitle: "text-lg font-bold text-slate-100 tracking-widest mb-4",
  sceneMeta:
  sceneMetaTag: "text-cyan-400 font-medium",
  sceneMetaSummary: "text-slate-500 text-xs mt-2 leading-relaxed italic",
  divider: "flex items-center justify-center gap-3 my-6",
    "w-20 h-px bg-gradient-to-r from-transparent via-slate-600 to-transparent",
  // === 대사 영역 ===
  dialogue: "text-[17px] leading-[1.85] text-slate-100 mb-6",
  speaker: "font-bold mr-0.5",
  quote: "text-slate-100",
  narration: "text-[16px] leading-[1.8] text-slate-400 italic mb-5 text-center",
  paragraph: "mb-5",
  editable: "focus:outline-none cursor-text whitespace-pre-wrap",
  sceneTitleText: "text-lg font-bold text-slate-100 tracking-widest",
  // 🎬 V155.2: 시나리오 제목 (다이아몬드 디바이더 아래)
  scenarioTitleEditable:
  // 📖 V136.0: 웹소설 포맷 - 서술문+대사 블록
  webNovelContent: "space-y-2",
  webNovelNarration: "text-slate-300 leading-[1.8]",
  webNovelDialogue: "text-slate-100 font-medium",

// 서술문: 일반 텍스트 (화자 행동/표정/심리 묘사)
// V136.5: 지문과 대사가 한 줄에 붙어있어도 분리하여 행갈이
// 📖 V136.14: 지문/대사 독립 색상 관리

// 장점: 인물 수가 늘어나도 색상 충돌 최소화
  let hash = 0;
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  // Hue: 0-360 (전체 색상 범위, 단 너무 어둡거나 밝은 색상 제외)
  // Saturation: 65-85% (충분히 생생한 색상)
  // Lightness: 55-70% (어두운 배경에서 가독성 확보)

};
// V155.0: 화자별 대사 색상 팔레트 (fallback용)
  "#4ade80", // Green
  "#f472b6", // Pink
  "#a78bfa", // Violet
  "#fb7185", // Rose
];
// V520.0: 화자별 HSLA 색상 캐시 (성능 최적화)
let dialogueSpeakerColorIndex = 0;
// 🛡️ V520.21: 화자 이름 정규화 레지스트리 - 다국어 변형을 동일 색상에 매핑
const speakerNameRegistry: Record<string, string> = {};
// 🛡️ V520.21: 화자 이름 등록 - 모든 변형을 같은 기준 이름에 매핑
  const normalizedVariation = variation.toLowerCase().trim();
    speakerNameRegistry[normalizedVariation] = canonicalName;
};
// 🛡️ V520.21: 화자 이름 정규화 - 변형 이름을 기준 이름으로 변환
  const normalized = speakerName.toLowerCase().trim();
  if (speakerNameRegistry[normalized]) {
  }
  speakerNameRegistry[normalized] = speakerName;
};
// 🛡️ V520.21: CharacterMetadata에서 nameVariations을 사용하여 정규화 레지스트리 시드
const seedSpeakerNormalizationFromMetadata = (
): void => {

  Object.keys(dialogueSpeakerColorCache).forEach(
  );
  for (const char of characterMetadata) {
    if (!canonicalName) continue;
    // displayName 등록 (덮어쓰기 - 항상 canonical이 우선)

    if (char.nameVariations && char.nameVariations.length > 0) {
        if (variation) {
        }
    }
    // originalName도 등록 (덮어쓰기)
      speakerNameRegistry[char.originalName.toLowerCase().trim()] =
    }
};
// V155.0: 서술문에서 화자 이름 감지
  // 🌍 V588: 다국어 화자 감지 - 모든 언어 지원
  // 1순위: 서술문 끝 "Speaker:" 패턴 (영어, 스페인어, 포르투갈어 등)
  const colonPattern = /[.!?]\s*([A-Za-z\u00C0-\u024F\u0400-\u04FF\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]{1,30}):\s*$/;
  if (colonMatch) {
  }
  // 2순위: [Speaker] 대괄호 패턴 (V520 Visual Narrative 형식)
  const bracketPattern = /\[([^\]]{1,30})\]\s*$/;
  if (bracketMatch) {
  }
  // 3순위: 한국어 패턴: "이름은", "이름이", "이름의", "이름도"
    /^([가-힣]{2,10})(?:은|는|이|가|의|도)\s/,
  ];
  for (const pattern of koreanPatterns) {
    if (match) {
    }
  
  const japanesePatterns = [
  ];
  for (const pattern of japanesePatterns) {
    if (match) {
    }
  
};
// V520.0: 화자별 HSLA 해시 기반 고유 색상 반환
const getDialogueSpeakerColor = (speakerName: string): string => {
  const normalizedName = normalizeSpeakerName(speakerName);
  if (dialogueSpeakerColorCache[normalizedName]) {
  }
  const color = generateHSLAColorFromName(normalizedName);
  return color;

// 일반 bold/italic은 유지하고, 역할 라벨 패턴만 제거
  if (!text) return "";
  let result = text;
  // V557: "X vs Y" 패턴 첫 줄 완전 제거 (캐릭터+장르 레거시 형식)
  if (lines.length > 0) {
    // "순이 vs 철수 로맨스", "철수 vs 민희 빙의" 등 패턴 감지
      lines.shift(); // 첫 줄 제거
      while (lines.length > 0 && lines[0].trim() === "") {
      }
    }

  // [이름] "대사" 패턴을 임시 플레이스홀더로 보호
  const v520Pattern = /\[([^\]]{1,30})\]\s*(["\u201C\u201D])/g;
    const placeholder = `__V520_SPEAKER_${v520Placeholders.length}__${quote}`;
    return placeholder;

  const personasIndex = result.indexOf("###PERSONAS###");
    // ###PERSONAS### 앞의 ||| 구분자도 함께 제거
    result = beforePersonas.replace(/\s*\|\|\|\s*$/, "").trim();

  result = result.replace(
    "",

  result = result
    // 모든 **...NARRATOR...** 변형 (이모지 포함/미포함, 공백 변형 모두 포함)
    .replace(/\*\*[^*]*__NARRATOR__[^*]*\*\*/gi, "")
    .replace(/NARRATOR\s*:?\s*/gi, "")
    // 🔥 V520.12: **[이름]** 볼드 대괄호 패턴 제거 (이름만 추출하지 않고 전체 제거)
    // 🔥 V520.12: 줄 시작의 **이 :�** 역할 헤더 제거 (한글/영어 이름)
    // 🔥 V520.7: **⚖️ __NARRATOR__** 시작 패턴 완벽 제거
    .replace(/^\*\*⚖️[^*]*\*\*\s*/gm, "")
    .replace(
      "",
    // **💬 💬 토론자** 형식 완전 제거 (이모지 + 역할명) - 줄 시작에서만
      /^\*\*[\u{1F5E3}\uFE0F💬🎭🎤👤🧑‍🎤🎬📢🎯✨🔊📣💡🌟⭐🎪🎨🎶🎵]+\s*[\u{1F5E3}\uFE0F💬🎭🎤👤🧑‍🎤🎬📢🎯✨🔊📣💡🌟⭐🎪🎨🎶🎵]*\s*[^*\n]+\*\*\s*/gmu,
    )
    .replace(/^\[?[^:\[\]\n]+::[^:\[\]\n]+::[^:\[\]\n]*\]?\s*/gm, "")
    .replace(/\[([^\[\]]+)::([^\[\]]+)::([^\[\]]*)\]\s*/g, "")
    .replace(/^\|\|\|\s*/gm, "")
    .replace(/\s*\|\|\|/g, "")

  v520Placeholders.forEach((speaker, idx) => {
      `__V520_SPEAKER_${idx}__(["\u201C\u201D])`,
    );
  });
  return result;

// ReactMarkdown을 직접 호출하지 않고 이 컴포넌트를 통해 stripRoleLabelAndMetadata 필터 강제 적용
  children: string;
  components?: any;
}
  children,
  components,
}: SanitizedMarkdownProps) => {
  return (
      remarkPlugins={remarkPlugins}
      className={className}
      {sanitizedContent}
  );

  content: string;
  narrationColor?: string; // V136.14: 지문 전용 색상
  messageId?: number;
  onDialogueColorChange?: (color: string) => void;
  colorPalette?: string[];
const WebNovelContent = ({
  speakerColor,
  isEditable = false,
  onContentChange,
  onNarrationColorChange,
    "#f472b6",
    "#4ade80",
    "#a78bfa",
    "#2dd4bf",
  ],
  // 📖 V136.1: [name::icon::role] 메타데이터 스트리핑
  let cleanedContent = stripRoleLabelAndMetadata(content);
  // 🔥 V646.10: STATE MACHINE FORMAT 파싱 - <<NARRATION>>과 <<DIALOGUE>> 블록 처리
  const hasStateMachineFormat = /<<(NARRATION|DIALOGUE)>>/.test(cleanedContent);
    // 🛡️ V650.1: 첫 번째 태그 앞의 쓰레기 텍스트 제거 (AI가 잘못 출력한 경우 방어)
    cleanedContent = cleanedContent.replace(/^[^<]*(?=<<(NARRATION|DIALOGUE)>>)/, "");
    // 상태 블록 파싱: <<NARRATION>> 내용... <<DIALOGUE>> [화자] "대사" ...
    let reconstructed = "";
    for (let i = 0; i < blocks.length; i++) {
      if (block === "NARRATION" || block === "DIALOGUE") {
        lastBlockType = block;
      }
      // AI가 NARRATION 안에 대사를 넣은 경우 방어
      if (lastBlockType === "NARRATION") {
        cleanBlock = block.replace(/^[""][^""]*[""]\s*/g, "").trim();
      // 콘텐츠 블록 - 앞에 줄바꿈 추가하여 문단 분리
        reconstructed += "\n\n";
      if (cleanBlock) {
      }
    cleanedContent = reconstructed.trim();

  if (
    (cleanedContent.startsWith('"') && cleanedContent.endsWith('"'))
    cleanedContent = cleanedContent.slice(1, -1).trim();

  // [이름] 태그는 화면에서 숨기고, 대사에 화자별 고유 색상 적용
    type: "narration" | "dialogue";
    speaker?: string;

  // 📖 V520.17: 곡선 따옴표("") 지원 추가 - LLM이 출력하는 Unicode 따옴표도 매칭
  // Unicode: " = \u201C (LEFT DOUBLE QUOTATION MARK), " = \u201D (RIGHT DOUBLE QUOTATION MARK)
    cleanedContent,

    // 🔥 V520.7: Visual Narrative 모드 - [이름] 먼저 읽어 색상 할당, 그 후 [이름] 태그 숨김
    let currentSpeaker: string | undefined;
    // 🔥 V520.7: 단순화된 정규식 - [화자] + "대사" (직선/곡선 따옴표 모두 지원)
    // 🛡️ V520.21: 화자 이름 30자 제한으로 Scene 설명과 구분
      /\[([^\]]{1,30})\]\s*["\u201C\u201D]([^"\u201C\u201D\n]+)["\u201C\u201D]/g;

      // 대사 앞의 지문 추가
        .slice(lastIndex, match.index)
      if (narrationBefore) {
        const cleanNarration = narrationBefore
          .trim();
          segments.push({ type: "narration", text: cleanNarration });
      }
      // 🔥 V520.7: 화자 추출 - [이름] (match[1])
      if (extractedSpeaker) {
      }
      // 🔥 V520.7: 대사 텍스트 추출 - "대사" (match[2])
      if (dialogueContent) {
          type: "dialogue",
          speaker: currentSpeaker,

      lastIndex = match.index + match[0].length;

    const remainingNarration = cleanedContent.slice(lastIndex).trim();
      segments.push({ type: "narration", text: remainingNarration });
  } else {
    const paragraphs = cleanedContent
      .map((p) => p.trim())

    // 기존: 문단 전체가 "대사"로 시작/끝나야 대사 인식 → "대사" 지문 형식 미지원
    if (paragraphs.length >= 1) {
        // 📖 V646.8: 문단 내 대사 추출 패턴 (Unicode 곡선 따옴표 지원)
          /["\u201C\u201D]([^"\u201C\u201D]+)["\u201C\u201D]|「([^」]+)」/g;
        let match;

          // 대사 앞 지문
          if (narrationBefore) {
            hasContent = true;
          // 대사
          hasContent = true;
        }
        // 마지막 대사 이후 지문
        if (remainingNarration) {
          hasContent = true;

        if (!hasContent) {
        }
    }

    segments.push({ type: "narration", text: cleanedContent });

  // 📖 V155.0: 화자별 대사 색상 차별화 (편집 모드에서도 적용)
  if (isEditable) {
    // 🛡️ V541.7: 화자 감지는 바로 다음 대사에만 적용, 그 후 인덱스 기반 색상 사용
    let editDialogueIndex = 0;
      if (segment.type === "narration") {
        if (detectedSpeaker) {
        }
      } else {
        editDialogueIndex++;
        const resolvedSpeaker = segment.speaker || editCurrentSpeaker;
        editCurrentSpeaker = null;
          ...segment,
          dialogueIdx: thisDialogueIdx,
      }

    return (
        {editSegmentsWithSpeaker.map((segment, idx) => {
            // V155.0: 화자별 대사 색상 차별화 - 우선순위 시스템 (편집 모드)
            // 2순위: 화자 감지 성공 시 해당 화자의 고유 색상
            let editDialogueColor: string;
              speakerColor &&
              speakerColor !== "rgb(226, 232, 240)"
              editDialogueColor = speakerColor;
              editDialogueColor = getDialogueSpeakerColor(segment.speaker);
              editDialogueColor =
                  segment.dialogueIdx % DIALOGUE_SPEAKER_COLORS.length
            }
            return (
                {/* 대사 색상 피커 - 호버 시 표시 */}
                  {colorPalette.map((color) => (
                      key={color}
                      onMouseDown={(e) => {
                        onDialogueColorChange?.(color);
                      className={`w-4 h-4 rounded-full border-2 transition-all ${
                          ? "border-white scale-110"
                      }`}
                      data-testid={`inline-color-${messageId}-${idx}-${color}`}
                  ))}
                <div
                  suppressContentEditableWarning
                    const newText = e.currentTarget.textContent || "";
                    const newSegments = [...segments];
                    const newContent = newSegments
                      .join("\n\n");
                  }}
                  style={{ color: editDialogueColor }}
                >
                </div>
            );
            // 📖 V136.14: 지문 - 별도 색상 피커 + 독립 색상 관리
            return (
                {/* 지문 색상 피커 - 호버 시 표시 */}
                  {colorPalette.map((color) => (
                      key={color}
                      onMouseDown={(e) => {
                        onNarrationColorChange?.(color); // V136.14: 지문 전용 콜백
                      className={`w-4 h-4 rounded-full border-2 transition-all ${
                          ? "border-white scale-110"
                      }`}
                      data-testid={`inline-color-narration-${messageId}-${idx}-${color}`}
                  ))}
                <div
                  suppressContentEditableWarning
                    const newText = e.currentTarget.textContent || "";
                    const newSegments = [...segments];
                    const newContent = newSegments
                      .join("\n\n");
                  }}
                  style={{ color: currentNarrationColor }} // V136.14: 지문 색상 적용
                >
                </div>
            );
        })}
    );

  // 📖 V136.14: 지문에도 색상 적용
  // 전략 1: 서술문에서 화자 감지 -> 해당 화자 색상 적용
  const currentNarrationColor = narrationColor || "#cbd5e1"; // 기본값: slate-300
  // V520.1: Visual Narrative speaker 우선, 없으면 서술문에서 감지
  let currentSpeaker: string | null = null;
  const segmentsWithSpeaker = segments.map((segment) => {
      // 서술문에서 화자 감지
      if (detectedSpeaker) {
      }
    } else {
      const thisDialogueIdx = dialogueIndex;
      const resolvedSpeaker = segment.speaker || currentSpeaker;
      currentSpeaker = null;
        ...segment,
        dialogueIdx: thisDialogueIdx,
    }

    <div className="space-y-2">
        if (segment.type === "dialogue") {
          // 1순위: 화자 감지 성공 시 해당 화자의 고유 HSLA 색상 (핵심!)
          // 3순위: 폴백으로 기본 speakerColor 사용
          if (segment.speaker) {
            dialogueColor = getDialogueSpeakerColor(segment.speaker);
            // 화자 감지 실패: 대사 인덱스 기반 색상 순환
              DIALOGUE_SPEAKER_COLORS[
              ];
          return (
              key={idx}
              style={{ color: dialogueColor }}
              {segment.text}
          );
          return (
              key={idx}
              style={{ color: currentNarrationColor }} // V136.14: 지문 색상 적용
              {segment.text}
          );
      })}
  );

  if (scenarioPastelColorCache[characterName]) {
  }
    SCENARIO_PASTEL_COLORS[
    ];
  scenarioPastelColorIndex++;
};
const characterColorCache: Record<string, (typeof CHARACTER_COLORS)[0]> = {};

  if (characterColorCache[characterName]) {
  }
  characterColorCache[characterName] = color;
  return color;

// 예: "쿠팡 관계자 (관계자)" -> { displayName: "쿠팡", role: "관계자" }
// 예: "Jester" -> { displayName: "Jester", role: "" }
  fullName: string,
  // 🎯 Stage 4: streamParser 함수 사용

  const roleMatch = cleanedFullName.match(/\(([^)]+)\)/);

  const nameWithoutRole = cleanedFullName
    .trim();
  // 한글 이름인지 확인 (한글이 포함되어 있으면)

  // 모든 이름(한글/영문)을 자르지 않고 전체 표시
  return { displayName: nameWithoutRole, role };

// URL에서 도메인 이름 추출 (예: https://www.hani.co.kr/... -> 한겨레)
  try {
    // 한국 뉴스 도메인 매핑
      "hani.co.kr": "한겨레",
      "donga.com": "동아일보",
      "khan.co.kr": "경향신문",
      "yonhapnews.co.kr": "연합뉴스",
      "news.kbs.co.kr": "KBS",
      "news.jtbc.co.kr": "JTBC",
      "news1.kr": "뉴스1",
      "hankyung.com": "한국경제",
      "mt.co.kr": "머니투데이",
      "biz.chosun.com": "조선비즈",
      "hankookilbo.com": "한국일보",
      "ohmynews.com": "오마이뉴스",
      "pressian.com": "프레시안",
    return domainMap[hostname] || hostname.split(".")[0];
    return "출처";
};
// 🎯 V57.0 GATE 3.4: React children에서 [n] 패턴을 CitationBadge로 변환
// [n]은 fullCatalog의 id를 의미하며, fullCatalog.find(s => s.id === n)으로만 조회
  children: ReactNode,
    id: number;
    url: string;
  }>,
  if (!children) return children;
  return Children.map(children, (child, childIndex) => {
      const citationPattern = /\[(\d+)\]/g;
      let lastIndex = 0;

        if (match.index > lastIndex) {
        }
        const citationNumber = parseInt(match[1], 10);
        // 🎯 V57.0 GATE 3.4: fullCatalog ID 기반 lookup만 사용 (인덱스 폴백 제거)

          parts.push(
              key={`cite-${childIndex}-${match.index}`}
              chunk={matchedSource as SourceChunk}
          );
          // 🎯 V67.0: 인덱스 기반 폴백 - fullCatalog 순서로 검색 (ID 불일치 시)

            // 인덱스 기반 폴백 성공 - 클릭 가능한 동그라미 배지
              <CitationBadge
                number={citationNumber}
              />,
          } else {
            console.warn(
            );
            parts.push(
                <PopoverTrigger asChild>
                    className="inline-flex items-center justify-center w-4 h-4 text-[9px] font-normal rounded-full transition-colors ml-0.5 align-super cursor-pointer bg-blue-600/50 text-blue-300 hover:bg-blue-500/60"
                    title={`Citation ${citationNumber}`}
                    {citationNumber}
                </PopoverTrigger>
                  <p className="text-xs text-slate-400">
                  </p>
                    href={searchUrl}
                    rel="noopener noreferrer"
                  >
                    관련 자료 검색
                </PopoverContent>
            );
        }
        lastIndex = match.index + match[0].length;

        parts.push(child.slice(lastIndex));

    }
    if (isValidElement(child) && (child.props as any).children) {
        (child.props as any).children,
      );
      // 🔧 V641.26: Fragment는 key와 children만 허용 - props spread 금지
      if (child.type === Fragment) {
      }
      // 일반 요소는 기존대로 cloneElement 사용
      return cloneElement(child as any, {
        children: transformedChildren,
    }
    return child;
};
// 🎯 V57.5: 링크 상태에 따른 폴백 검색 URL 생성
  try {
      .replace(/^www\./, "")
    return `https://www.google.com/search?q=site:${domain}+${encodeURIComponent(title)}`;
    return `https://www.google.com/search?q=${encodeURIComponent(title)}`;
};
// 인용 번호 뱃지 컴포넌트
  number: number;
}
const CitationBadge = ({ number, chunk }: CitationBadgeProps) => {
  const sourceName = extractDomainName(chunk.url);
  // 🎯 V57.5: 링크 상태 확인 (section 또는 redirected-to-section인 경우 폴백 버튼 표시)
    chunk.linkStatus === "section" ||
  const fallbackSearchUrl = isBadLink
    : null;
  return (
      <PopoverTrigger asChild>
          className={`inline-flex items-center justify-center w-4 h-4 text-[9px] font-normal rounded-sm transition-colors ml-0.5 align-super cursor-pointer ${
              ? "bg-amber-700/50 dark:bg-amber-700/40 text-amber-400 hover:bg-amber-600/60"
          }`}
        >
        </button>
      <PopoverContent className="w-72 p-0 shadow-lg" side="top" sideOffset={5}>
          href={chunk.url}
          rel="noopener noreferrer"
          onClick={() => setOpen(false)}
        >
            <div
                isBadLink
                  : "bg-blue-100 dark:bg-blue-900/30"
            >
                className={`w-3 h-3 ${isBadLink ? "text-amber-600 dark:text-amber-400" : "text-blue-600 dark:text-blue-400"}`}
            </div>
              <div className="flex items-center gap-1.5 mb-1">
                  className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                      ? "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20"
                  }`}
                  {sourceName}
                <ExternalLink className="w-3 h-3 text-gray-400" />
              <p className="text-sm font-medium text-gray-900 dark:text-gray-100 line-clamp-2 leading-snug">
              </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
                </p>
            </div>
        </a>
        {/* 🎯 V57.5: 링크 상태가 불량인 경우 폴백 버튼 표시 */}
          <div className="border-t border-gray-200 dark:border-gray-700 p-2">
              ⚠️ 링크가 섹션 페이지로 연결될 수 있습니다
            <a
              target="_blank"
              className="flex items-center justify-center gap-1.5 w-full px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded transition-colors"
              data-testid={`citation-fallback-${number}`}
              <Search className="w-3 h-3" />
            </a>
        )}
    </Popover>
};
// 🎯 Step 74: AI 추론 배지 컴포넌트
const INFERRED_TRANSLATIONS: Record<
  {
    aiInferenceStatement: string;
  }
  ko: {
    aiInferenceStatement: "AI 추론 발언",
      "실제 발언이 아닙니다. 인물의 데이터와 성향을 분석하여 AI가 재구성한 답변입니다.",
  en: {
    aiInferenceStatement: "AI-Inferred Statement",
      "This is not an actual statement. It is a reconstructed response based on AI analysis of the person's data and tendencies.",
  ja: {
    aiInferenceStatement: "AI推論発言",
      "実際の発言ではありません。人物のデータと傾向を分析してAIが再構成した回答です。",
  zh: {
    aiInferenceStatement: "AI推断发言",
      "这不是实际发言。这是基于AI分析人物数据和倾向重构的回答。",
};
const getInferredTranslations = (languageCode: string) => {
};
// 🎯 V86.0: AI 추론 근거 참조 타입 (서버에서 주입)
  id: number;
  url: string;
}
interface InferredBadgeProps {
  languageCode?: string;
  referenceSources?: number[]; // 🎯 V10.3: 해당 추론에 참조된 소스 번호 [1,3,5]
}
// 도메인명 추출 헬퍼
  try {
    return hostname.replace(/^www\./, "");
    return url.substring(0, 30);
};
const InferredBadge = ({
  languageCode = "en",
  referenceSources = [],
}: InferredBadgeProps) => {
  const it = getInferredTranslations(languageCode);
  // 소스 라벨 (다국어)
    languageCode === "ko"
      : languageCode === "ja"
        : languageCode === "zh"
          : "Sources";
  // 🎯 V86.0: 근거 자료 라벨 (다국어)
    languageCode === "ko"
      : languageCode === "ja"
        : languageCode === "zh"
          : "Evidence";
  // 🎯 V10.3: 참조 소스 표시 텍스트
  const referenceText = hasReferenceSources
    : "";
  // 🎯 V86.0: 서버에서 주입된 references 우선 사용

    <Popover open={showTooltip} onOpenChange={setShowTooltip}>
        <button
          data-testid="inferred-badge"
            e.stopPropagation();
          }}
          <Sparkles className="w-3 h-3" />
          {/* 🎯 V10.3: 참조 소스 번호 표시 */}
            <span className="text-cyan-400 font-mono text-[9px]">
            </span>
        </button>
      <PopoverContent
        side="top"
      >
          {/* AI 추론 설명 */}
            <div className="flex-shrink-0 w-6 h-6 bg-amber-500/20 rounded flex items-center justify-center">
            </div>
              <p className="text-xs font-medium text-slate-200 mb-1">
              </p>
                {it.aiInferenceDescription}
            </div>

          {hasReferences && (
              <p className="text-[10px] font-medium text-cyan-400 uppercase tracking-wide mb-2">
              </p>
                {references.slice(0, 5).map((ref, idx) => (
                    key={`ref-${ref.id}-${idx}`}
                    target="_blank"
                    className="block p-2 bg-slate-700/50 rounded hover:bg-slate-700 transition-colors group"
                    onClick={(e) => e.stopPropagation()}
                    <div className="flex items-start gap-2">
                        [{idx + 1}]
                      <div className="flex-1 min-w-0">
                          {ref.title}
                        <p className="text-[10px] text-slate-500 truncate">
                        </p>
                      <ExternalLink className="w-3 h-3 text-slate-500 group-hover:text-cyan-400 flex-shrink-0" />
                  </a>
              </div>
                <p className="text-[10px] text-slate-500 text-center mt-1">
                </p>
            </div>

          {!hasReferences && sources.length > 0 && (
              <p className="text-[10px] font-medium text-slate-500 uppercase tracking-wide mb-2">
              </p>
                {sources.slice(0, 5).map((source, idx) => (
                    key={`inferred-source-${idx}`}
                    target="_blank"
                    className="block p-2 bg-slate-700/50 rounded hover:bg-slate-700 transition-colors group"
                    onClick={(e) => e.stopPropagation()}
                    <div className="flex items-start gap-2">
                        {idx + 1}
                      <div className="flex-1 min-w-0">
                          {source.title || extractDomain(source.url)}
                        <p className="text-[10px] text-slate-500 truncate">
                        </p>
                          <p className="text-[10px] text-slate-400 line-clamp-2 mt-0.5">
                          </p>
                      </div>
                    </div>
                ))}
              {sources.length > 5 && (
                  +{sources.length - 5} more
              )}
          )}
      </PopoverContent>
  );

// 마크다운을 한 번만 렌더링하고, 내용 끝에 인용 배지들을 인라인으로 추가
  content: string;
  metadata?: TurnMetadata; // 🎯 Step 74: Grounded vs Inferred
  conversationSources?: SourceChunk[]; // 🔧 대화 전체에서 사용된 검색 결과 (AI 추론 배지용)
  isLastChunk?: boolean; // 🎯 Step 218: 마지막 청크일 때만 배지 영역 표시
    id: number;
    url: string;
  }>; // 🎯 V57.0 GATE 3.4: citation lookup용 (필수)
  hideReactionsAndCitations?: boolean; // 🎬 V128.0: 시나리오 모드에서 citation/heart/divider 숨김

  content,
  metadata,
  conversationSources = [],
  isLastChunk = true,
  references = [],
}: CitationContentProps) => {
  const it = getInferredTranslations(languageCode);
  // 단순화: sources 배열 정규화 (🎯 V50.0: conversationSources fallback 추가)
    if (sources) {
      if (
        Array.isArray(sources.chunks) &&
      )
    }
    if (conversationSources && conversationSources.length > 0)
    return [];

    toast({
      description: it.aiInferenceDescription,
    });
  };
  // 🎯 Step 74: metadata.type에 따른 분기 렌더링
  // 🎯 V59.1: metadata.type === 'inferred'면 sourcesList와 관계없이 AI 추론 배지 표시
    metadata?.type === "inferred" || (!metadata && sourcesList.length === 0);
    metadata?.type === "grounded" ||

  const inferredSources =

  // fullCatalog만 사용하여 citation lookup (인덱스 폴백 제거)
    // 🎯 V57.0: fullCatalog가 없으면 sourcesList를 임시 catalog로 변환
      fullCatalog.length > 0
        : sourcesList.map((s, i) => ({
            title: s.title,
            snippet: s.snippet,

      return {}; // 소스가 없으면 기본 렌더링

    const createCitationWrapper = (Tag: keyof JSX.IntrinsicElements) => {
        children,
      }: {
        [key: string]: unknown;
        const Component = Tag as keyof JSX.IntrinsicElements;
          <Component {...(props as object)}>
          </Component>
      };

      p: createCitationWrapper("p"),
      h1: createCitationWrapper("h1"),
      h3: createCitationWrapper("h3"),
      h5: createCitationWrapper("h5"),
      blockquote: createCitationWrapper("blockquote"),
      th: createCitationWrapper("th"),
      em: createCitationWrapper("em"),
  }, [fullCatalog, sourcesList]);
  // 🎬 V128.0 -> V154.0: 시나리오 모드에서도 괄호 내용은 일반 텍스트와 동일하게 표시
  const processedContent = stripRoleLabelAndMetadata(content);
  return (
      className={`prose prose-sm max-w-none dark:prose-invert leading-relaxed [&_strong]:text-inherit [&_b]:text-inherit [&_em]:text-inherit`}
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        remarkPlugins={[remarkGfm]}
          hideReactionsAndCitations ? {} : (citationComponents as any)
        allowedElements={hideReactionsAndCitations ? undefined : undefined}
        {processedContent}

      {!hideReactionsAndCitations && (
          {/* 🎯 Step 74+216+218 + V56.0: Grounded (사실 기반) - 인용 번호 배지 + 하트 버튼 같은 행 (마지막 청크만) */}
          {isLastChunk &&
            sourcesList.length > 0 && (
                <div className="flex items-center justify-between gap-2">
                    {sourcesList.map((chunk, idx) => (
                        key={`cite-${(chunk as any).id ?? idx}`}
                        chunk={chunk}
                    ))}
                  {likeButton}
              </div>

          {isLastChunk && isInferred && (
              <div className="flex items-center justify-between gap-2">
                  onShowDisclaimer={handleShowDisclaimer}
                  sources={inferredSources}
                  references={references}
                {likeButton}
            </div>

          {isLastChunk &&
            !isInferred &&
            likeButton && (
            )}
      )}
  );

// 📊 Step 107: Analytics Session Manager (Centralized Lifecycle)

const VISITOR_ID_KEY = "summon_user_id";
const SESSION_START_KEY = "summon_session_start";

const getVisitorId = (): string => {
  if (!visitorId) {
    localStorage.setItem(VISITOR_ID_KEY, visitorId);
  return visitorId;

const getOrCreateSession = (): string => {
  if (!sessionId) {
    sessionStorage.setItem(SESSION_ID_KEY, sessionId);
    sessionStorage.removeItem(SESSION_START_SENT_KEY); // New session, not sent yet
  return sessionId;

const isSessionStartSent = (): boolean => {
};
// Mark session_start as sent
  sessionStorage.setItem(SESSION_START_SENT_KEY, "true");

const clearSession = (): void => {
  sessionStorage.removeItem(SESSION_START_KEY);
};
// 📊 Session end tracking - Module-level (persists across SPA navigation)
const registerSessionEndListener = () => {
  sessionEndListenerRegistered = true;
  window.addEventListener("beforeunload", () => {
    const sessionId = sessionStorage.getItem(SESSION_ID_KEY);
      const durationSeconds = Math.floor(
      );
        navigator.sendBeacon(
          JSON.stringify({
            durationSeconds,
        );
        clearSession();
    }
};
registerSessionEndListener();
/**
 * [EVENT] profile_setup_save
 */
  if (typeof window === 'undefined' || !(window as any).gtag) return;
  (window as any).gtag('event', 'profile_setup_save', {
    'selection_value': 'add_self_to_story',
    'is_profile_completed': 'true'

};

 * 🚀 GA4: 스토리 설정 및 AI 생성 단계 추적
 * [EVENT] first_scene_confirm: 설정 완료 후 '다음' 버튼 클릭 시 발생
 */
  if (typeof window === 'undefined' || !(window as any).gtag) return;
    'summon_visitor_id': localStorage.getItem('summon_visitor_id'),
    'context': 'first_scene'
  console.log("✅ [GA4] setup_ai_autofill 추적");

  if (typeof window === 'undefined' || !(window as any).gtag) return;
    'summon_visitor_id': localStorage.getItem('summon_visitor_id'),
    'selection_value': genre,
  });
};
const trackFirstSceneAbandoned = (waitedSeconds: number): void => {
  (window as any).gtag('event', 'first_scene_abandoned', {
    'waited_seconds': waitedSeconds,
  });
};
/**
 * [EVENT] scene_generate_complete: 성공적으로 결과가 표시된 경우
const trackFirstSceneSuccess = (startTime: number, wordCount: number): void => {

  const generationDuration = Math.floor((Date.now() - startTime) / 1000);
  (window as any).gtag('event', 'scene_generate_complete', {
    'scene_index': 1,
    'generation_time': generationDuration
  console.log("✅ [GA4] scene_generate_complete 추적:", { generationDuration, wordCount });

 * 🚀 GA4: 스토리 관리 최종 통합 코드
 * [EVENT] pen_name_setup: 필명 저장 (is_pen_name_update 사용)
 */
// 1. 유저가 씬에서 [Save] 버튼을 누를 때 (편집 여부 무관)
  if (typeof window === 'undefined' || !(window as any).gtag) return;
  (window as any).gtag('event', 'scene_save_edit', {
    'content_id': storyId,
    'is_update': isUpdate ? 'true' : 'false',
    'save_location': 'editor_main'
  console.log(`💾 [GA4] scene_save_edit: Scene ${sceneIdx}, isUpdate=${isUpdate}, ${charCount} chars`);

const trackPenNameSetup = (startTime: number, isUpdate: boolean): void => {
  
  
    'summon_visitor_id': localStorage.getItem('summon_visitor_id'),
    'is_pen_name_update': isUpdate ? 'true' : 'false'
  console.log(`✅ [GA4] pen_name_setup: ${duration}초, isPenNameUpdate=${isUpdate}`);

const trackStoryComplete = (storyId: string, totalWords: number, totalScenes: number): void => {

    'summon_visitor_id': localStorage.getItem('summon_visitor_id'),
    'total_word_count': totalWords,
  });
};
/**
 * [EVENT] continue_click: 본문 하단 [이어쓰기] 버튼 클릭
 * [EVENT] next_scene_confirm: 최종 [다음 씬 생성] 버튼 클릭
 */
// 1. 본문 하단 [Write Next] 버튼 클릭 시
  if (typeof window === 'undefined' || !(window as any).gtag) return;
  (window as any).gtag('event', 'continue_click', {
    'current_scene_index': currentSceneIndex,
  });
};
// 2. 이어쓰기 화면에서 AI 스토리 흐름 제안 클릭 시
  if (typeof window === 'undefined' || !(window as any).gtag) return;
  (window as any).gtag('event', 'continue_ai_autofill', {
    'flow_type': flowType,
    'ai_used': 'true'
  console.log(`✅ [GA4] continue_ai_autofill 추적: ${flowType}, Scene ${sceneIndex}`);

const trackNextSceneConfirm = (index: number, isAiSuggested: boolean, isEdited: boolean): void => {

    'summon_visitor_id': localStorage.getItem('summon_visitor_id'),
    'ai_suggest_used': isAiSuggested ? 'true' : 'false',
  });
};
// 4. 연속 클릭 추적 (연속해서 몇 개의 씬을 뽑아내는지)
  if (typeof window === 'undefined' || !(window as any).gtag) return;
  (window as any).gtag('event', 'write_next_chain', {
    'chain_length': chainLength,
  });
};
// ------------------------------------------------------------

// Core analytics tracking function
  eventType: string,
    topic?: string;
    country?: string;
    pageUrl?: string;
) => {
    const visitorId = getVisitorId();

    if (eventType === "session_start") {
        return; // Already sent this session, skip
      markSessionStartSent(); // Mark as sent before sending

      method: "POST",
      body: JSON.stringify({
        sessionId,
        eventData: options?.eventData || null,
        country: options?.country || null,
        pageUrl: options?.pageUrl || window.location.pathname,
          ? "mobile"
        browser: navigator.userAgent.includes("Chrome")
          : navigator.userAgent.includes("Firefox")
            : navigator.userAgent.includes("Safari")
              : "Other",
        referrer: document.referrer || null,
    });
  } catch (error) {
  }

function MountTracker({ tag }: { tag: string }) {
  useEffect(() => {
    return () => { if ((window as any).__debugEnabled) console.log('[UNMOUNT]', tag); }
  return null;

  embedCode,
  agents,
  onAgentsUpdate,
  // V641.22: Debug Kill Switch 초기화
  console.log("[BUILD_STAMP] V641.33 running - CallNAskUnified");
    const debugEnabled = params.get('debug') === '1';
    if (debugEnabled) {
    }

  const { t, i18n } = useTranslation(["chat", "callnask"]);

  const {
    hasNickname,
    checkNicknameAvailable,
    isCheckingNickname,
  const [showNicknameModal, setShowNicknameModal] = useState(false);
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [nicknameAvailable, setNicknameAvailable] = useState<boolean | null>(
  );

  const [showDisclaimerModal, setShowDisclaimerModal] = useState(false);
  // 🎬 V541: Scene Limit Modal - 8씬 도달 시 강제 피날레 안내
  const sceneLimitWarningShownRef = useRef(false); // 5씬 경고 중복 방지
  // 🔓 V654.2: CallNAsk 전용 스크롤 잠금 - 단일 관리자 유틸 사용
    lockScroll("CallNAskUnified");
      unlockScroll("CallNAskUnified");
  }, []);
  // 🎯 V67.0: SSE 연결 강제 - CallNAsk에서 Watch 브로드캐스트 수신
  const [localGroupChatId, setLocalGroupChatId] = useState(initialGroupChatId);

  useSSE(false, undefined, window.location.pathname, groupChatId, true);
  // 🎯 Step 154: groupChatId ref (queryFn closure stale 방지)
  const prevGroupChatIdRef = useRef(groupChatId);
  // 🎯 V60.5: Watch Mode 이벤트 큐 (groupChatId 초기화 전 도착한 이벤트 상세 저장)
  const watchModeEventQueueRef = useRef<
  >([]);
    // groupChatId 변경 시 추천 질문 리셋 (threaded room jump 등에서도 적용)
      const now = Date.now();
      const GRACE_PERIOD_MS = 3000; // 3초 grace period
      // 🎯 Step 160: 추천 질문이 방금 수신됐으면 (3초 이내) 초기화 스킵
        timeSinceReceived < GRACE_PERIOD_MS &&
      ) {
          `[🎯 Step 160] groupChatId changed: ${prevGroupChatIdRef.current} -> ${groupChatId}, BUT skipping reset (questions received ${timeSinceReceived}ms ago)`,
        prevGroupChatIdRef.current = groupChatId;
        try {
            `summon_suggested_questions_${embedCode}`,
              groupChatId,
              receivedAt: now,
          );
          /* ignore */
      } else {
          `[🎯 FINAL] groupChatId changed: ${prevGroupChatIdRef.current} -> ${groupChatId}, resetting suggested questions`,
        prevGroupChatIdRef.current = groupChatId;
        setCurrentSuggestedQuestions([]);
        setObjectiveSummary(null);
        setAnchorTeaser(null);
        setIsSimulation(false);
        try {
        } catch (e) {
        }
    }

    if (groupChatId) {
        new CustomEvent("activeGroupChatChange", {
        }),

      if (watchModeEventQueueRef.current.length > 0) {
          `[🎯 V60.5 QUEUE] Flushing ${watchModeEventQueueRef.current.length} queued Watch Mode events for groupChatId=${groupChatId}`,
        const queuedDetails = [...watchModeEventQueueRef.current];

        queuedDetails.forEach((detail) => {
          if (eventGroupChatId === groupChatId) {
              `[🎯 V60.5 QUEUE] Re-dispatching queued event: ${detail.status}`,
            window.dispatchEvent(
            );
            console.log(
            );
        });
      }
  }, [groupChatId]);
  const lastProcessedMessagesRef = useRef<string>("");
  const lastSnapshotRestoredRef = useRef<number | null>(null);
    // 1. 저장된 국가가 있으면 우선 사용
    if (saved && ["kr", "us", "jp", "in", "cn", "eu"].includes(saved)) {
    }
    // 2. 브라우저 언어 기반 국가 감지
    const langToCountry: Record<string, CountryCode> = {
      "ko-kr": "kr",
      "ja-jp": "jp",
      "zh-cn": "cn",
      "zh-tw": "cn",
      hi: "in",
      "en-in": "in",
      "de-de": "eu",
      "de-ch": "eu",
      "fr-fr": "eu",
      "fr-ch": "eu",
      "es-es": "eu",
      "it-it": "eu",
      "nl-nl": "eu",
      pt: "eu",
      pl: "eu",
      "en-gb": "eu",
    };
    // 정확한 매칭 시도
      return langToCountry[browserLang];

    const langCode = browserLang.split("-")[0];
      return langToCountry[langCode];

    try {
      const tzToCountry: Record<string, CountryCode> = {
        "Asia/Tokyo": "jp",
        "Asia/Chongqing": "cn",
        "Asia/Kolkata": "in",
        "Asia/Calcutta": "in",
        "Europe/Paris": "eu",
        "Europe/Rome": "eu",
        "Europe/Amsterdam": "eu",
        "Europe/Vienna": "eu",
        "Europe/Stockholm": "eu",
        "Europe/Copenhagen": "eu",
        "Europe/Dublin": "eu",
        "Europe/Athens": "eu",
        "Europe/Prague": "eu",

        return tzToCountry[timezone];

      if (timezone.startsWith("Europe/")) {
      }
      // 타임존 감지 실패 시 무시

    return "us";
  const [messageInput, setMessageInput] = useState("");
  // 🔧 V648.2: 에러 복구 UI를 위한 에러 상태 저장
    message: string;
    timestamp: number;
  // 🎯 Step 206 Fix: 동기적 가드 ref (React 상태 업데이트 전 race condition 방지)
  // 🔧 V648.2: 마지막 시나리오 요청 payload 저장 (재시도용)
  // 🎬 V641.12: 상태 머신 - 첫 스트리밍 chunk 수신 여부 (PREPARING → STREAMING 전환 감지)
  // 🎬 V109.2: 턴 생성 진행률 추적 (0/12 형식)
  const [generationProgress, setGenerationProgress] = useState<{
    total: number;
  // 🎬 V583: 씬 생성 로딩 메시지 시스템 (시간대별 랜덤 메시지)
  const generationStartTimeRef = useRef<number>(0);
  // 🎯 V81.8: 4번째 AI 메시지 후 12초 지연 로딩 인디케이터
  const delayedLoadingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
  );
  // 🎯 Step 16v2: 노드 질문 제출 시 단일 노드만 응답하도록 추적
  // 🎯 Step 19: Threaded Reply - 특정 발언 꼬리 물기
  const [replyToMessage, setReplyToMessage] = useState<{
    agentName: string;
    content: string;
    themeColor?: string;
  // 🎯 Step 208-INLINE v3: iOS Safari에서 재진입 시에도 키보드 열리도록 counter 추가
  const [replyActivationCounter, setReplyActivationCounter] = useState(0);
  // 🎯 Step 208-INLINE v2: Reply 모드 활성화 시 자동 스크롤 + 자동 포커스

    if (!replyToMessage) {
    }
    console.log("[REPLY_INLINE] open, targetMessageId=", replyToMessage.id);
    const isMobile = window.innerWidth < 640; // sm breakpoint
    if (isMobile) {
      // sticky 블록이 그 바로 아래에 나타나고, 키보드가 올라와도 유지됨
        const targetMessageEl = document.querySelector(
        ) as HTMLElement;

          // 타겟 메시지를 스크롤 컨테이너 상단으로 이동 (sticky 블록 높이 고려)
          const targetOffset = targetMessageEl.offsetTop;

          console.log(
            targetOffset,
        }
        // 🎯 Step 2: 자동 포커스로 키보드 열기 (취소 후 재진입 시에도 작동)
          if (replyInputRef.current) {
            console.log("[REPLY_INLINE] auto-focused reply input on mobile");
        }, 100);
    } else {
      let retryCount = 0;
        if (
          document.activeElement !== mainInputRef.current
          mainInputRef.current.focus();
            "[REPLY_INLINE] focused input (desktop), retry:",
          );
          if (
            retryCount < 3
            retryCount++;
          }
      };
      const focusTimeout = setTimeout(focusInput, 100);
    }
  // 🆕 v3.0 - 네티즌 질문 (손드는 캐릭터용)
  // 🎯 Step 160-FIX: receivedAt도 함께 복원하여 grace period 검사 정상 작동
    try {
        `summon_suggested_questions_${embedCode}`,
      if (saved) {
        // groupChatId 일치 + 5분 이내 저장된 데이터만 복원
        if (
          parsed.groupChatId === initialGroupChatId &&
        ) {
            "[🎯 Step 160] Restored suggestedQuestions from sessionStorage:",
            `(age: ${Math.round(age / 1000)}s)`,
          return {
            receivedAt: parsed.receivedAt || Date.now(),
        }
    } catch (e) {
    }
  }, [embedCode, initialGroupChatId]);
  const [currentSuggestedQuestions, setCurrentSuggestedQuestions] = useState<
  >(restoredQuestionsData.questions);
  const [objectiveSummary, setObjectiveSummary] = useState<string | null>(null);
  const [anchorTeaser, setAnchorTeaser] = useState<string | null>(null);
  const [sourcesCatalog, setSourcesCatalog] = useState<
      id: number;
      url: string;
      personaTag?: string;
  >([]);
  const [fullCatalog, setFullCatalog] = useState<
      id: number;
      url: string;
      canonicalUrl?: string;
      deltaGeneration?: number;
    }>
  // 🎯 V10.1: 가상 시나리오 여부
  // 🎬 V59.0: Watch Mode 상태
    "idle",
  // 🎬 V59.0: Watch Mode 비활성 타이머 (10분 경고 + 강퇴)
  const watchInactivityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
  );
  const watchUserRespondedRef = useRef(false);
    scriptId: string;
    turns: Array<{
      speakerId: string;
      text: string;
      references?: TurnReference[]; // 🎯 V86.0: AI 추론 근거
        typingProfile?:
          | "slow"
          | "multi-bubble"
        plannedDelayMs?: number;
        isContinuation?: boolean;
        hasTypingFakeout?: boolean;
    }>;
  } | null>(null);
  const [typingState, setTypingState] = useState<{
    speakerLabels: string[];
    isPulsing?: boolean; // 펄스 효과 활성화
  const [currentTurnIndex, setCurrentTurnIndex] = useState<number>(0);
    Array<{
      speakerId: string;
      text: string;
      linkedReceiptIds?: number[];
      speakerPosition?: "left" | "right"; // 🎬 V132.9: Director Mode 위치 편집 저장용
    }>
  // 🎬 V132.6: watchModeTurns ref - Director Mode 저장/취소 시 사용
  // 🎬 V160.9: 팬픽 불러오기 시 로드된 메시지 수 - 이 수를 초과해야 scene 전환 트리거
  // 🎬 V132.6: watchModeTurns ref - Director Mode 저장/취소 시 사용
  // 🎬 V132.6: watchTurnsRef와 watchModeTurns 동기화
    watchTurnsRef.current = watchModeTurns;
  // 🎯 Step 160: 추천 질문 수신 시점 추적 (grace period용)
  const suggestedQuestionsReceivedAtRef = useRef<number>(
  );
  const [hierarchicalQuestionsActive, setHierarchicalQuestionsActive] =
  const hierarchicalQuestionsActiveRef = useRef(false); // SSE 핸들러에서 참조용
  const activeRequestIdRef = useRef<string | null>(null);
    useState(false);
  const streamRequestIdRef = useRef<string | null>(null);
  const suggestedQuestionsFallbackTimerRef = useRef<ReturnType<
  > | null>(null);
  const contextBriefingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
  );
  const [currentDeepDiveQuestions, setCurrentDeepDiveQuestions] =
      id: string;
      icon: string;
    }> | null>(null);
  const [hasNoSearchResults, setHasNoSearchResults] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("");
  const [randomSampleQuestions, setRandomSampleQuestions] = useState<
  >([]);
  const [activeTab, setActiveTab] = useState<"your-views" | "create-view">(
  );
  const [quickCreateInput, setQuickCreateInput] = useState("");
  const [candidatesList, setCandidatesList] = useState<Candidate[]>([]);
  const [occupation, setOccupation] = useState("");
  const [activePeriod, setActivePeriod] = useState("");
  const messagesContainerRef = useRef<HTMLDivElement>(null); // 🎯 Step 204: 스크롤 컨테이너 ref
  const firstResponseReceivedRef = useRef<boolean>(false); // 🎯 Step 204: 첫 AI 응답 수신 여부 (이후 자동 스크롤 중지)
  // - active: 세션 활성 여부
  // - 새 메시지(id > lastSeenMessageId) + AI 메시지 -> 스크롤 후 래치
    active: boolean;
  }>({ active: false, lastSeenMessageId: -1 });
  const pendingSceneAnchorRef = useRef<number | null>(null); // 🎬 V536.10: 새 Scene 생성 시 스크롤할 messageStartIndex (safeScrollToBottom 차단용)
  const lastSubmitTimeStamp = useRef<number>(0);
  const pendingQuestionRef = useRef<{
    question: string;

  const [displayedMessages, setDisplayedMessagesInternal] = useState<Message[]>([]);
  // 🔬 V641.10: displayedMessages 갱신 추적 래퍼
  const setDisplayedMessages = useCallback((
    label: string = "UNKNOWN"
    setDisplayedMessagesInternal((prev) => {
      
      const seenIds = new Set<number>();
        if (!msg.id) return true; // id 없는 메시지는 유지
          console.log(`[🚫 V641.32 DEDUPE] 중복 메시지 제거: id=${msg.id}`);
        }
        return true;
      
      const nextLast3 = dedupedNext.slice(-3).map(m => ({ id: m.id, uniqueKey: (m as any).uniqueKey, _isStreaming: (m as any)._isStreaming }));
      const isSameLastId = prev[prev.length - 1]?.id === dedupedNext[dedupedNext.length - 1]?.id;
      console.log(`[SETDISPLAYED] label=${label} prevLen=${prev.length} nextLen=${dedupedNext.length} changed=${changed} prevLast3=${JSON.stringify(prevLast3)} nextLast3=${JSON.stringify(nextLast3)}`);
    });
  const messageQueueRef = useRef<Message[]>([]);
  const lastDisplayedIdRef = useRef<number>(0);
  // ❤️ 좋아요 상태 관리 (낙관적 업데이트용 + showPlusOne 애니메이션)
    Record<number, { isLiked: boolean; count: number; showPlusOne?: boolean }>
  const [characterTotalLikes, setCharacterTotalLikes] = useState<
  >({});
  // 🎯 Step 13: Hybrid Contextual Summoning (SmartChip only - NodeBar removed)
    nodeId: "time" | "compare" | "fact" | "future";
  } | null>(null);
    useState<string>("ECONOMY");
    currentNewsCategory === "ENTERTAINMENT" || currentNewsCategory === "LIFE"
      : "HARD";
  // 🎯 Step 16: Teaser Carousel (인스트림 도발 카드)
  const [teaserVisible, setTeaserVisible] = useState(false);

  // 🎯 V60.8: Watch 취소 로직은 stopWatchLoop 정의 후에 배치 (아래 참조)
  const prevGroupChatIdForCleanupRef = useRef<number | null>(null);
  // 🎯 V60.8: groupChatId 변경 시 이전 값 추적 (cleanup 패턴)
  useEffect(() => {
    if (groupChatId) {
        `[🎯 V60.8] groupChatId effect: current=${groupChatId}, prev stored=${prevGroupChatIdForCleanupRef.current}`,
    }
    // cleanup: 이 effect가 다시 실행되기 전에 현재 값을 저장
      if (groupChatId) {
        console.log(
        );
    };

  // 🎯 Step 154: groupChatId 검증 추가 - 현재 대화방의 이벤트만 처리
    const handleDynamicQuestions = (
        groupChatId: number;
          id: string;
          icon: string;
        }> | null;
      }>,
      const eventGroupChatId = e.detail.groupChatId;

      if (eventGroupChatId && eventGroupChatId !== currentGroupChatId) {
          `[🎯 Step 154 SSE] Ignoring event for different chatId: expected=${currentGroupChatId}, got=${eventGroupChatId}`,
        return;

        `[🎯 Step 152+154 SSE] Dynamic questions event received (chatId=${eventGroupChatId}):`,
      );
      if (e.detail.questions && e.detail.questions.length > 0) {
        setHasNoSearchResults(false);
        setHasNoSearchResults(true);
      }

      "dynamicDeepDiveQuestions",
    );
    return () => {
        "dynamicDeepDiveQuestions",
      );
  }, []);
  // 🆕 LLM이 생성한 추천 질문 SSE 이벤트 수신 리스너
  // 🎯 Step 160: deepDiveQuestions도 함께 수신
    const handleSuggestedQuestions = (
        groupChatId: number;
        questions?: string[];
          id: string;
          nickname: string;
        }>;
      }>,
      // 'suggested_questions' 상태 이벤트만 처리

      const eventGroupChatId = Number(e.detail.groupChatId);
      const eventRequestId = e.detail.clientRequestId;

        "%c[🔮 SUGGESTED_QUESTIONS EVENT]",
        `eventChatId=${eventGroupChatId}, currentChatId=${currentGroupChatId}, questions=${e.detail.questions?.length || 0}, eventRequestId=${eventRequestId || "none"}, activeRequestId=${activeRequestId || "none"}`,

      if (
        activeRequestId &&
      ) {
          reason: "ID_MISMATCH",
          activeRequestId,

      }
      // 🎯 계층형 질문 시스템: 상위 질문의 하위 질문이 활성화된 경우 SSE 추천 질문 무시
      if (hierarchicalQuestionsActiveRef.current) {
          "[🎯 Hierarchical] Skipping SSE suggested_questions - hierarchicalQuestionsActive ref is true",
        return;
      const hierarchicalData = sessionStorage.getItem(
      );
        try {
          const age = Date.now() - (parsed.savedAt || 0);
          if (
            parsed.subQuestions.length > 0 &&
          ) {
              "[🎯 Hierarchical] Skipping SSE suggested_questions - using hierarchical subQuestions from sessionStorage",
            return;
        } catch (e) {
        }

      if (
        currentGroupChatId &&
      ) {
          `[🔮 SSE] Ignoring suggested_questions for different chatId: expected=${currentGroupChatId}, got=${eventGroupChatId}`,
        return;

      if (e.detail.deepDiveQuestions && e.detail.deepDiveQuestions.length > 0) {
          `[🔮 SSE] Received ${e.detail.deepDiveQuestions.length} deepDiveQuestions`,
        setCurrentDeepDiveQuestions(e.detail.deepDiveQuestions);

        const now = Date.now();
          activeRequestId: activeRequestId || eventRequestId,
          deepDiveCount: e.detail.deepDiveQuestions?.length || 0,

        // 🎯 Task 3: Fallback 타이머 취소 (SSE가 도착했으므로)
          clearTimeout(suggestedQuestionsFallbackTimerRef.current);
        }
        // 🎯 Task 3: 대기 상태 해제

        suggestedQuestionsReceivedAtRef.current = now;

        try {
            `summon_suggested_questions_${embedCode}`,
              groupChatId: currentGroupChatId,
              receivedAt: now,
          );
            "[🎯 Step 160] Saved suggestedQuestions to sessionStorage",
        } catch (e) {
        }
    };
    window.addEventListener(
      handleSuggestedQuestions as EventListener,

      window.removeEventListener(
        handleSuggestedQuestions as EventListener,
    };

  useEffect(() => {
      e: CustomEvent<{
        groupChatId: number;
      }>,
      // 'objective_summary' 상태 이벤트만 처리

      const currentGroupChatId = Number(groupChatIdRef.current);
      // 🛡️ V60.5 FIX: currentGroupChatId가 없으면 이벤트 detail을 큐에 저장
        console.log(
        );
        return;

      if (eventGroupChatId && eventGroupChatId !== currentGroupChatId) {
          `[📋 Step 225] Skipping objective_summary for different groupChat: event=${eventGroupChatId}, current=${currentGroupChatId}`,
        return;

      const trimmedSummary = e.detail.summary?.trim();
        console.log(
        );
      }

      "groupChatStatus",
    );
    return () => {
        "groupChatStatus",
      );
  }, []);
  // 🎯 V57.0: 논쟁 배경 설명 (anchorTeaser) + FullCatalog SSE 이벤트 수신 리스너
    const handleAnchorTeaser = (
        status: string;
        anchorTeaser?: string;
          id: number;
          url: string;
          personaTag?: string;
        fullCatalog?: Array<{
          title: string;
          snippet?: string;
          trustTier?: string;
          fetchedAt?: string;
        isSimulation?: boolean;
    ) => {
      if (e.detail.status !== "anchor_teaser") return;
      const eventGroupChatId = Number(e.detail.groupChatId);

      if (!currentGroupChatId) {
          `[📋 V57.0] Queuing anchor_teaser - groupChatId not initialized`,
        watchModeEventQueueRef.current.push({ ...e.detail });
      }
      // 다른 대화방의 이벤트는 무시
        console.log(
        );
      }
      // anchorTeaser 설정
      if (trimmedTeaser && trimmedTeaser.length > 0) {
          `[📋 V57.0] Received anchor teaser: "${trimmedTeaser.substring(0, 50)}..."`,
        setAnchorTeaser(trimmedTeaser);

      if (e.detail.sourcesCatalog && e.detail.sourcesCatalog.length > 0) {
          `[📋 V57.0] Received sourcesCatalog: ${e.detail.sourcesCatalog.length}개`,
        setSourcesCatalog(e.detail.sourcesCatalog);

      if (e.detail.fullCatalog && e.detail.fullCatalog.length > 0) {
          `[📋 V57.0] Received fullCatalog: ${e.detail.fullCatalog.length}개`,
        setFullCatalog(e.detail.fullCatalog);

      if (e.detail.isSimulation !== undefined) {
          `[📋 V57.0] Received isSimulation: ${e.detail.isSimulation}`,
        setIsSimulation(e.detail.isSimulation);
    };
    window.addEventListener(
      handleAnchorTeaser as EventListener,

      window.removeEventListener(
        handleAnchorTeaser as EventListener,
    };

  // watchModeSchedulerRef: 스케줄링 타이머 저장 (cleanup용)
  const watchStateRef = useRef<"idle" | "running" | "stopped">("idle");
  // 🎬 V59.0: HOME 세션에서 자동 POST 방지 (세션당 1회만)

  // 🔐 V60.6: 서버에 Watch 취소 요청 추가 (대화방 격리 강화)
    async (options?: { groupChatIdToCancel?: number }) => {
        options?.groupChatIdToCancel || groupChatIdRef.current;
        `[WATCH] stopWatchLoop called - groupChatId=${targetGroupChatId}`,

      watchModeSchedulerRef.current.forEach((t) => clearTimeout(t));
      setWatchState("stopped");
      setTypingState({ speakerIds: [], speakerLabels: [], visible: false });
      // 2. 🎯 V60.8: 서버에 Watch 취소 요청 (keepalive로 SPA 네비게이션 중에도 안정적 전송)
        try {
            // 🎯 V60.8: Guest 세션 - sendBeacon 우선 사용 (페이지 언로드 시에도 안정적)
            const payload = JSON.stringify({
              guestToken: guestToken,

            if (navigator.sendBeacon) {
              const sent = navigator.sendBeacon("/api/watch/cancel", blob);
                `[WATCH_CANCEL_BEACON] ${sent ? "Success" : "Failed"}: groupChatId=${targetGroupChatId}`,
            } else {
              fetch("/api/watch/cancel", {
                headers: { "Content-Type": "application/json" },
                keepalive: true,
              console.log(
              );
          } else {
            fetch("/api/watch/cancel", {
              headers: { "Content-Type": "application/json" },
              credentials: "include",
            }).catch(() => {});
              `[WATCH_CANCEL_KEEPALIVE_AUTH] Sent: groupChatId=${targetGroupChatId}`,
          }
          console.error(
            error,
        }
    },
  );
  // 🎯 V60.8: embedCode 변경 시 이전 대화방 Watch 정리 (stopWatchLoop 정의 후 배치)
    if (prevEmbedCodeRef.current !== embedCode) {
      const oldEmbedCode = prevEmbedCodeRef.current;
        prevGroupChatIdForCleanupRef.current || groupChatIdRef.current;
      // 🎯 V60.8: 이전 대화방 Watch 정리 - stopWatchLoop 헬퍼 사용
        console.log(
        );
      }
      console.log(
      );
      // 🎯 V60.8: 이전 embedCode로 sessionStorage 정리 (ref 업데이트 전)
        sessionStorage.removeItem(`summon_suggested_questions_${oldEmbedCode}`);
        /* ignore */

      prevEmbedCodeRef.current = embedCode;
      setTeaserVisible(false);
      setCurrentDeepDiveQuestions(null);
      setSuggestedQuestion(null);
    }

    const handleWatchMode = (
        status: string;
        watchScript?: {
          totalTurns: number;
            i: number;
            speakerLabel: string;
            linkedReceiptIds?: number[];
          }>;
        };
      }>,
      const eventGroupChatId = Number(e.detail.groupChatId);

      if (!currentGroupChatId) {
          `[WATCH] Queuing event - groupChatId not yet initialized, event=${eventGroupChatId}`,
        watchModeEventQueueRef.current.push({ ...e.detail });
      }
      // 🛡️ V59.1 FIX: STRICT groupChatId filtering to prevent cross-chat contamination
        console.log(
        );
      }
      // watch_script_ready: 전체 스크립트 수신 + 프론트 스케줄링 시작
        // 🎬 V600: myDelu 팬픽 모드에서 Watch Mode 완전 차단
          console.log("[🚫 V600] Watch Mode blocked - fanfic/scenario mode active, genre:", selectedGenre || activeScenarioGenreRef.current);
        }
        const script = e.detail.watchScript;

        console.log(
          script.scriptId,
        );
          `[WATCH] cadence: base=${cadence.baseMs}ms, jitter=±${cadence.jitterMs}ms`,

        setWatchState("running");
        setCurrentTurnIndex(0);

        // watchState로 Watch Mode 상태를 별도 추적

        const uniqueSpeakers = new Map<string, RecommendedSpeaker>();
          if (turn.speakerLabel && !uniqueSpeakers.has(turn.speakerId)) {
            const labelMatch = turn.speakerLabel.match(/^(.+?)\s*\(([^)]+)\)$/);
              ? labelMatch[1].trim()
            const parsedTitle = labelMatch ? labelMatch[2].trim() : "";
            uniqueSpeakers.set(turn.speakerId, {
              title: parsedTitle,
              stance: "neutral",
              isExisting: true, // Treat as existing to skip progressive activation
            });
          }

        if (watchSpeakers.length > 0) {
          console.log(
          );

        watchModeSchedulerRef.current.forEach((t) => clearTimeout(t));

        // 첫 번째 턴의 발언자로 가짜 인디케이터 표시
        if (firstTurn) {
            speakerIds: [firstTurn.speakerId],
            visible: true,

          setTimeout(() => {
          }, 100);

        let cumulativeDelay = 5000; // 초기 4턴 전달 후 5초 대기
        const TYPING_FAKEOUT_CHANCE = 0.12; // 12% 확률로 타이핑 취소
        script.turns.forEach((turn, idx) => {

          const baseDelay =
            cadence.baseMs + (Math.random() - 0.5) * 2 * cadence.jitterMs;
          // 타이핑 프로필에 따른 duration 계산
          switch (meta.typingProfile) {
              typingDuration = 800 + Math.random() * 600; // 0.8~1.4초 (빠른 연타)
            case "hesitate":
              break;
              typingDuration = 1800 + Math.random() * 800; // 1.8~2.6초
            case "correction":
              break;
              typingDuration = 1400 + Math.random() * 1200; // 1.4~2.6초

          if (meta.isContinuation) {
          }
          // 듀얼 타이핑 여부
          const isDualTyping =
            nextTurn &&

          const hasFakeout =

          const typingTimer = setTimeout(() => {

              isDualTyping && nextTurn
                : [turn.speakerId];
              isDualTyping && nextTurn
                : [turn.speakerLabel];
            setTypingState({
              speakerLabels,
              isPulsing: true,


            setTimeout(() => {
            }, 100);
            // 🎬 V59.1: Fakeout - 타이핑 시작했다가 잠시 멈춤
              const fakeoutOff = setTimeout(
                  if (watchStateRef.current !== "running") return;
                },
              );

                () => {
                  setTypingState({
                    speakerLabels,
                    isPulsing: true,

                1500 + Math.random() * 500,
              watchModeSchedulerRef.current.push(fakeoutBack);
          }, cumulativeDelay);

          const turnTimer = setTimeout(
              if (watchStateRef.current !== "running") return;
              setTypingState({
                speakerLabels: [],
                isPulsing: false,

              setWatchModeTurns((prev) => [
                {
                  speakerId: turn.speakerId,
                  text: turn.text,
                  linkedReceiptIds: turn.linkedReceiptIds,
                  sceneGenre:
                    normalizeGenreFE(selectedGenre) ||
                },
              setCurrentTurnIndex(idx + 1);
                `[WATCH] turn ${turn.i}: ${turn.speakerLabel} (${meta.typingProfile || "slow"})`,

              setTimeout(() => {
              }, 100);
              // 마지막 턴이면 종료
                setTimeout(() => {
                  watchStateRef.current = "idle";

                    console.log("[WATCH] Starting 10-minute inactivity timer");
                      () => {
                        setWatchInactivityWarning(true);

                          if (watchUserRespondedRef.current) {
                            return;
                          console.log("[WATCH] Kicking user due to inactivity");
                        }, 30000);
                      10 * 60 * 1000,
                  }
              }
            cumulativeDelay + typingDuration + (hasFakeout ? 1000 : 0),
          watchModeSchedulerRef.current.push(turnTimer);
          // (3) 다음 턴까지 대기 시간 계산
            ? 1500 + Math.random() * 1500 // 연속 발언: 1.5~3초
          const remainingTime = Math.max(1500, effectiveDelay - typingDuration);
            typingDuration + remainingTime + (hasFakeout ? 1000 : 0);


      if (e.detail.status === "watch_stop") {
        stopWatchLoop();
    };
    window.addEventListener(
      handleWatchMode as EventListener,

      window.removeEventListener(
        handleWatchMode as EventListener,
      watchModeSchedulerRef.current.forEach((t) => clearTimeout(t));
      if (watchInactivityTimerRef.current) {
        watchInactivityTimerRef.current = null;
      if (watchKickTimerRef.current) {
        watchKickTimerRef.current = null;
    };

  useEffect(() => {
      e: CustomEvent<{
        groupChatId: number;
          id: number;
          url: string;
          canonicalUrl?: string;
          deltaGeneration?: number;
        }>;
    ) => {

      const currentGroupChatId = Number(groupChatIdRef.current);
      // 🛡️ V60.5 FIX: currentGroupChatId가 없으면 이벤트 detail을 큐에 저장
        console.log(
        );
        return;

        console.log(
        );
      }
      const deltaEntries = e.detail.deltaEntries || [];
        console.log(
        );
      }

      "groupChatStatus",
    );
    return () => {
        "groupChatStatus",
      );
  }, []);
  // 🎯 Step 225 Revised: 메타데이터 페르소나 SSE 이벤트 수신 리스너 (하단 목록용)
    const handleMetadataPersonas = (
        status: string;
        personas?: Array<{
          title: string;
          role: string;
      }>,
      // 'metadata_personas' 상태 이벤트만 처리

      const currentGroupChatId = Number(groupChatIdRef.current);
      // 🛡️ V60.5 FIX: currentGroupChatId가 없으면 이벤트 detail을 큐에 저장
        console.log(
        );
        return;

      if (eventGroupChatId && eventGroupChatId !== currentGroupChatId) {
          `[📋 Step 225] Skipping metadata_personas for different groupChat: event=${eventGroupChatId}, current=${currentGroupChatId}`,
        return;

      if (personas.length > 0) {
          `[📋 Step 225] Received ${personas.length} personas for bottom list`,

        const roleToStance = (
        ): "support" | "oppose" | "neutral" | "authority" => {
            case "protagonist":
            case "antagonist":
            case "jester":
            case "authority":
            default:
          }

        const cleanPersonas = personas.filter((p) => {
          // V11.3: 공유 유효성 검사 함수 사용
          // 추가 검사: 시스템 태그 포함 여부
          if (name.includes(SYSTEM_TAGS.SPEAKER_PREFIX)) return false;
          if (name.startsWith("SPEAKER:")) return false;
          return true;

        // 🎯 Step 225 FIX: 중복 제거 (이름 기준)
        const uniquePersonas = cleanPersonas.filter((p) => {
          if (seenNames.has(cleaned)) return false;
          return true;

        // 🎯 Step 225 FIX: 페르소나 필드 방어 처리
          const cleanName = cleanAgentName(p.name || "");
          const safeRole = p.role || "neutral";
          // 🎯 Step 225 FIX: LLM이 title에 stance 키워드를 출력한 경우 fallback 처리
            "protagonist",
            "jester",
            "support",
            "neutral",
          const lowerTitle = safeTitle.toLowerCase();
            stanceKeywords.some((kw) => lowerTitle.includes(kw)) ||
          ) {
            safeTitle =
          }
          return {
            title: safeTitle,
              ? `${safeTitle} 관점에서 의견 제시`
            stance: roleToStance(safeRole),
            isExisting: false,
          };

        if (newSpeakerChips.length > 0) {
          setSpeakerChips(newSpeakerChips);
            `[📋 Step 225] 하단 목록 교체: ${newSpeakerChips.length}명`,
        }
    };
    window.addEventListener(
      handleMetadataPersonas as EventListener,

      window.removeEventListener(
        handleMetadataPersonas as EventListener,
    };

  const pendingSourcesRef = useRef<
  >(new Map());
  // 📚 메시지 sources 업데이트 SSE 이벤트 수신 리스너 (Perplexity 스타일 인라인 인용)
    const applySourcesWithRetry = (
      sources: Array<{ url: string; title?: string; snippet?: string }>,
    ) => {
        const messageExists = prev.some((msg) => msg.id === messageId);
        if (messageExists) {
            `[📚 SOURCES APPLIED] 메시지 ${messageId}에 sources 적용 (retry=${retryCount})`,
          pendingSourcesRef.current.delete(messageId);
            msg.id === messageId ? { ...msg, sources } : msg,
        }
        // 메시지가 없으면 pending에 저장하고 재시도
          console.log(
          );
          setTimeout(
            500,
        } else {
            `[📚 SOURCES STORED] 메시지 ${messageId}에 대한 sources 저장됨 (displayedMessages 업데이트 시 적용)`,
          pendingSourcesRef.current.set(messageId, sources);

      });
    };
    const handleMessageSourcesUpdate = (
        groupChatId: number;
        sources: Array<{ url: string; title?: string; snippet?: string }>;
    ) => {
      const currentGroupChatId = Number(groupChatIdRef.current);
      // 다른 대화방의 이벤트는 무시
        eventGroupChatId &&
        eventGroupChatId !== currentGroupChatId
        return;


        `[📚 SOURCES EVENT] 메시지 ${messageId}에 ${sources?.length || 0}개 sources 수신`,

      applySourcesWithRetry(messageId, sources);

      "messageSourcesUpdate",
    );
    return () => {
        "messageSourcesUpdate",
      );
  }, []);
  // 🎬 V641.1: agentStreaming SSE 이벤트 수신 - 충돌 방지 키 기반 실시간 스트리밍
    const handleAgentStreaming = (e: any) => {
      if (!d) return;
      const { groupChatId, userTurnId, partialContent } = d;
      // ✅ 충돌 방지 키

      if (completedKeysRef.current.has(key)) {
        return;

      const activeId = groupChatIdRef.current;
        return;

      if (!incoming) return;
      // 🎯 (3) V641.31: UI 리스너 수신 로그
      (window as any).__streamAccLen = accLen;
      console.log(`[🎬 V641.1 SSE] agentStreaming: key=${key}, len=${incoming.length}`);
      // 🎬 V641.12: 첫 chunk 수신 → 인디케이터 숨김 (PREPARING → STREAMING 전환)

      // 서버에서 새 key가 와도 초기 key를 계속 사용하여 React key 안정화
        initialStreamingKeyRef.current = key;
      }

      setLatestStreamingKey(stableKey);
      // 🔧 V641.33: useSSE에서 이미 delta만 전송하므로 단순 append만 수행
      setStreamingByKey((prev) => {
        const next = current + incoming; // 🔧 V641.33: 항상 append (incoming은 이미 delta)
        // 🔍 V641.33: 간소화된 로그 (매 50번째만)
        (window as any).__chunkCount = chunkCount;
          console.log(`[🔧 V641.33 APPEND] key=${stableKey} prevLen=${current.length} deltaLen=${incoming.length} totalLen=${next.length}`);

      });

    const bindId = Date.now();
    console.log(`[DUPTRACE_BIND] type=agentStreaming action=ADD bindId=${bindId} bindCount=${(window as any).__agentStreamingBindCount} ts=${Date.now()}`);
    window.addEventListener("agentStreaming", handleAgentStreaming as EventListener);
      (window as any).__agentStreamingBindCount = Math.max(0, ((window as any).__agentStreamingBindCount || 1) - 1);
      window.removeEventListener("agentStreaming", handleAgentStreaming as EventListener);
  }, []);
  // 🎬 V641.1: agentStreamingComplete SSE 이벤트 수신 - 스트리밍 완료 처리
    const handleStreamingComplete = (e: any) => {
      if (!d) return;
      const { groupChatId, userTurnId } = d;
      // ✅ 충돌 방지 키 생성


      completedKeysRef.current.add(key);
      // 🎬 V641.9: 스트리밍 key 저장 - 완료 메시지에 동일한 uniqueKey 적용용
      const completionStableKey = initialStreamingKeyRef.current || key;

      const currentGroupChatId = groupChatIdRef.current;
        return;

      if (activeSceneKeyRef.current !== null) {
          `[🎬 V536.31] agentStreamingComplete received, releasing scene lock: ${activeSceneKeyRef.current}`,
        sceneScrollLockActiveRef.current = false;
      }
      // 🎬 V641.14: 초기 key 사용
      
      const t = () => Math.round(performance.now());
        serverKey: key, 
        streamingContentLen: streamingByKey[stableKey]?.length ?? 0 
      
      if ((window as any).__debugEnabled) {
          endDebugSession(streamingByKey[stableKey]?.length ?? 0);
      }
        typingVisible: typingState.visible, 
        hasFirstStreamChunk, 
        latestStreamingKey
      
      // completedKeysRef에만 마킹하고, streamingByKey는 유지
      console.log(`[SET @${t()}] streamingByKey KEEP-ALIVE (not deleting)`);
      
      setGenerationProgress(null);
      
      setTypingState({ speakerIds: [], speakerLabels: [], visible: false });
      
      setHasFirstStreamChunk(false);

      // 이전: setLatestStreamingKey((prev) => (prev === stableKey ? null : prev));
      
      initialStreamingKeyRef.current = null;

    return () => window.removeEventListener("agentStreamingComplete", handleStreamingComplete as EventListener);

  // → 깜빡임 방지: streamingByKey를 즉시 삭제하지 않고, 실제 메시지 렌더링 후 삭제
  
    const handleFinalMessage = (e: CustomEvent<{ groupChatId: number; messageId: number; userTurnId?: string }>) => {
      const activeId = window.__activeGroupChatIdRef?.current;
      if (activeId && Number(activeId) === Number(groupChatId)) {
        
        // ❌ setLatestStreamingKey(null) 호출 제거 - 여기서 null로 만들면 즉시 화면 깜빡임!
        const isRelevantKey = capturedStreamingKey && capturedStreamingKey.startsWith(`${groupChatId}:`);
        
        setIsWaitingForResponse(false);
        console.log(`[🧹 V646.2] isWaitingForResponse 즉시 해제 (finalMessageReceived)`);
        // 🎯 V646.5: pending cleanup 예약 - streamingKey 포함 (displayedMessages에 메시지 나타날 때 정리)
          groupChatId, 
          timestamp: Date.now(),
        };
        // 🎯 V646.7: 타임아웃 폴백 - 마킹만! 아무것도 삭제하지 않음
        // displayedMessages에 DB 메시지가 나타날 때만 모든 cleanup 수행
          const pending = pendingStreamCleanupRef.current;
            console.log(`[🧹 V646.7 SOFT TIMEOUT] 3초 경과 - 마킹만: msgId=${messageId}, key=${pending.streamingKey}`);
            // 🎯 V646.7: 아무것도 삭제하지 않음! UI 렌더링 유지!
            // latestStreamingKey 도 건드리지 않음
            
            pending.timedOut = true;
        }, 3000);
        // 🎯 V646.7: HARD TIMEOUT 제거 - displayedMessages useEffect가 유일한 cleanup 경로
      }
    
    return () => window.removeEventListener('finalMessageReceived', handleFinalMessage as EventListener);
  
  // SOFT TIMEOUT 이후에도 여기서만 latestStreamingKey를 null로 설정해 UI 깜빡임 방지
    const pending = pendingStreamCleanupRef.current;
    
    const hasMessage = displayedMessages.some(m => m.id === pending.messageId);
    // 🎯 V646.6: DB 메시지가 displayedMessages에 있을 때만 최종 cleanup
    if (hasMessage) {
      console.log(`[🧹 V646.6 FINAL CLEANUP] displayedMessages에 msgId=${pending.messageId} 확인됨${wasTimedOut}`);
      // 1) streamingByKey 정리 (타임아웃에서 이미 삭제됐을 수 있지만 안전하게 다시 시도)
        setStreamingByKey((prev) => {
            const newState = { ...prev };
            console.log(`[🧹 V646.6 FINAL CLEANUP] streamingByKey 삭제: ${pending.streamingKey}`);
          }
        });
        // 2) latestStreamingKey 정리 (여기서 비로소 null로! - 이것이 핵심)
          if (prev === pending.streamingKey) {
            return null;
          return prev;
      }
      pendingStreamCleanupRef.current = null;
    }

  useEffect(() => {

    let appliedCount = 0;
    setDisplayedMessages((prev) => {
      pendingSources.forEach((sources, messageId) => {
        if (messageExists) {
            msg.id === messageId && !msg.sources ? { ...msg, sources } : msg,
          pendingSources.delete(messageId);
        }

      if (appliedCount > 0) {
          `[📚 PENDING SOURCES APPLIED] ${appliedCount}개 메시지에 pending sources 적용`,
        return updated;
      return prev;


  // 'HOME': 뉴스 카드 목록 (Empty State)
  // 🎬 V599: 첫 방문 온보딩 시스템
  const [isFirstVisit, setIsFirstVisit] = useState(false);

  useEffect(() => {
    const hasVisited = localStorage.getItem(FIRST_VISIT_KEY);
    // V640: MyDeluHome 활성화 시 기존 온보딩 모달 표시하지 않음
      setIsFirstVisit(true);
    }

  // 🎬 V599: 온보딩 닫기 핸들러
  const viewModeRef = useRef<"HOME" | "CHAT">("HOME");
  // 🎬 V599: 온보딩 닫기 핸들러
    setShowCharacterOnboarding(false);
  };
  // 🎯 계층형 질문 시스템: hierarchicalQuestionsActive ref 동기화
    hierarchicalQuestionsActiveRef.current = hierarchicalQuestionsActive;

  const prevViewModeForHierarchicalRef = useRef<"HOME" | "CHAT">("HOME");
    const prevMode = prevViewModeForHierarchicalRef.current;

    if (prevMode === "HOME" && viewMode === "CHAT") {
        const hierarchicalData = sessionStorage.getItem(
        );
          const parsed = JSON.parse(hierarchicalData);

          if (
            parsed.subQuestions.length > 0 &&
          ) {
              "[🎯 Hierarchical] Applying subQuestions as suggested questions:",
              "items",
            setCurrentSuggestedQuestions(parsed.subQuestions);
            hierarchicalQuestionsActiveRef.current = true;
            return;
        }
        /* ignore */

      setHierarchicalQuestionsActive(false);
    }
    // CHAT -> HOME 전환 시 hierarchical questions 데이터 정리
    // viewMode useEffect는 보관함 불러오기 등 다른 경로로도 트리거될 수 있어서 너무 공격적
      sessionStorage.removeItem(`summon_hierarchical_questions_${embedCode}`);
      hierarchicalQuestionsActiveRef.current = false;
        "[🎯 Hierarchical] Cleared hierarchical questions on return to HOME",
    }

  // 새 대화 시작 시 갱신되어 이전 대화방 캐시와 분리됨
    () => `chat_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
  const chatSessionIdRef = useRef<string>(chatSessionId);
  // 🛡️ Step 126: 세션 시작 타임스탬프 - 이 시간 이후의 메시지만 표시
  const [sessionStartTime, setSessionStartTime] = useState<number>(() =>
  );

  // 세션이 바뀔 때마다 epoch가 증가하여, 이전 세션의 mutation 응답을 무시

  const isLoadingFromArchiveRef = useRef<boolean>(false);
  // chatSessionIdRef를 항상 최신 상태로 유지
    chatSessionIdRef.current = chatSessionId;

  // (handleGoHome에서도 동일한 작업을 하지만, 이중 안전장치)
  useEffect(() => {
      // 📖 V537.4: 보관함 로드 중이면 상태 리셋 건너뛰기 - 복원된 데이터 보호
        console.log(
        );
        return;

        `[🔑 Step 126+154] chatSessionId changed: ${prevChatSessionIdRef.current} -> ${chatSessionId}, clearing local state`,
      prevChatSessionIdRef.current = chatSessionId;
      setDisplayedMessages([]);
      queuedIdsRef.current.clear();
      lastDisplayedIdRef.current = 0;
      setPerspectivesByMessage({});
      setCurrentPerspective({});
      setPerspectiveReplies({});
      speakersLoadedRef.current = false;
      setWatchModeTurns([]);
      setCurrentTurnIndex(0);
      setCurrentDeepDiveQuestions(null);

      const now = Date.now();
      const GRACE_PERIOD_MS = 3000;
      if (
        currentSuggestedQuestions.length > 0
        console.log(
        );
        setSuggestedQuestion(null);
        // 🆕 FINAL FIX: chatSessionId 변경 시 추천 질문 확실히 초기화 (홈페이지 직접 질문 시에도 적용)
        setCurrentSuggestedQuestions([]);
          sessionStorage.removeItem(`summon_suggested_questions_${embedCode}`);
          /* ignore */
      }
  }, [chatSessionId, embedCode]);
  // viewModeRef를 항상 최신 상태로 유지 (SSE 핸들러용)
    viewModeRef.current = viewMode;

  const [perspectivesByMessage, setPerspectivesByMessage] = useState<
  >({});
    perspectiveAvailabilityByMessage,
  ] = useState<Record<number, Record<string, boolean>>>({});
  const [currentPerspective, setCurrentPerspective] = useState<
  >({});
    [],

  const [perspectiveReplies, setPerspectiveReplies] = useState<
      number,
    >

  // const ghostWallet = useGhostWallet();
  const [bettingNews, setBettingNews] = useState<{
    newsTitle: string;
    sideA: string;
    briefingA?: string;
    initialChoice: "A" | "B";
  const [showBetHistory, setShowBetHistory] = useState(false);
  const [newsOddsCache, setNewsOddsCache] = useState<Record<string, any>>({}); // Stub
    useState<NewsItem | null>(null);
  // 🔮 Palantir Prediction - 대화방 내 예측 기능
    id: number;
    priceChangePercent: number;
    targetPriceCondition: string;
  const [isPalantirPredictionModalOpen, setIsPalantirPredictionModalOpen] =

  const [autoProvokerGhostText, setAutoProvokerGhostText] = useState("");
  const [autoProvokerPhase, setAutoProvokerPhase] = useState<
  >("waiting");
  const [isHandAnimating, setIsHandAnimating] = useState(false);
  const [showSuggestedQuestionsSheet, setShowSuggestedQuestionsSheet] =
  const [isCustomInputMode, setIsCustomInputMode] = useState(false); // 🎯 Step 224: 직접 입력 모드

  const [showDisclaimerSheet, setShowDisclaimerSheet] = useState(false); // 통합 고지 Bottom Sheet

  const [isDirectorMode, setIsDirectorMode] = useState(false); // 편집 모드 활성화 여부
    Record<
      {
        senderName?: string;
        deleted?: boolean;
        narrationColor?: string; // 📖 V136.14: 웹소설 포맷 지문 색상
    >
  const [originalMessagesSnapshot, setOriginalMessagesSnapshot] = useState<
  >([]); // 취소 시 복원용 원본
    WatchModeTurn[]
  // 🎬 V133.7: Director Mode 진입 전 각 메시지 버블의 렌더링 높이 저장
    Record<number, number>

  const [cascadeDialog, setCascadeDialog] = useState<{
    messageId: number;
    newName?: string;
  } | null>(null);
  // 🎬 V133.3: 정렬 판별 헬퍼 함수 - 저장/렌더링에서 공유 사용
  const computeMessageAlignment = useCallback(
      agentId?: number | null;
      senderName?: string | null;
      content?: string | null;
      isSummonedByUser?: boolean;
      metadata?: {
        isContextBriefing?: boolean;
    }): "left" | "right" => {
      const isContextBriefing =
        (msg.metadata as any)?.isContextBriefing === true;
      // 2. Verdict 메시지 체크 (【캐릭터명】 패턴)
        ? extractCharacterNameFromMessage(msg.content || "")
      const isVerdictMessage = !!verdictName;
      // 3. 앵커 티저 체크
      const isLegacyAnchorPattern =
        !msg.senderId &&
        msg.content &&
          msg.content.includes("알아보겠습니다") ||
          msg.content.includes("입장을 들어보겠습니다") ||
          msg.content.includes("흥미로운 상황입니다") ||
          msg.content.includes("관계자들 입장"));
        !isVerdictMessage && (hasAnchorMeta || isLegacyAnchorPattern);
      // 4. 시스템 메시지 체크
        msg.agentName === "System" ||

      const isSceneBreak =
        (msg.content && /^---\s*Scene\s+\d+\s*---$/i.test(msg.content));
      // 6. 사용자 메시지 체크
        !msg.agentId &&
        !isAnchorTeaser &&
        !isContextBriefing &&

      const isUserSelection = msg.senderId === "user-selection";
        !!msg.isSummonedByUser ||

      const defaultRightAligned =
        !isContextBriefing;
    },
  );
  // 🎬 V98.7: Three-Step Scenario Flow - 확장 필드 상태
  const [scenarioFields, setScenarioFields] = useState({
    time: "",
    worldview: "",
    coreSituation: "", // 🎬 V116.0: Director's Situation Priority
    narrativeState: {
      sceneAnchor: { location: "", time: "", isLocked: false }, // 현재 장면 고정 정보
      lastUpdatedScene: 0, // 마지막 업데이트된 씬 번호
  });

  const aiUsedForSetupRef = useRef<boolean>(false);
  const loadingStartTimeRef = useRef<number>(0);
  const sceneViewStartTimeRef = useRef<number>(Date.now()); // 🚀 GA4: 현재 씬 시작 시간
  const chainTimesRef = useRef<number[]>([]); // 🚀 GA4: 씬 간 시간 기록

  useEffect(() => {
      if (document.visibilityState === 'hidden' && chainLengthRef.current > 1) {
          ? Math.floor(chainTimesRef.current.reduce((a, b) => a + b, 0) / chainTimesRef.current.length)
        trackWriteNextChain(chainLengthRef.current, avgTime);
        chainLengthRef.current = 0;
      }
    
    return () => {
      // 컴포넌트 언마운트 시에도 체인 추적
        const avgTime = chainTimesRef.current.length > 0 
          : 0;
      }
  }, []);
  const updateNarrativeStateFromScene = useCallback((sceneContent: string, sceneNumber: number, characterNames?: string[]) => {
      const currentState = prev.narrativeState || {
        sceneAnchor: { location: "", time: "", isLocked: false },
        lastUpdatedScene: 0
      
      const locationPatterns = [
        /(?:버스 ?정류장|별장|카페|사무실|원룸|집|호텔|공원|학교|대학교)/gi,
      ];
      let extractedLocation = prev.location || "";
        const match = sceneContent.match(pattern);
          extractedLocation = match[1] || match[0];
        }
      
      const timePatterns = [
        /(?:morning|afternoon|evening|night|midnight|dawn)/gi
      let extractedTime = prev.time || "";
        const match = sceneContent.match(pattern);
          extractedTime = match[0];
        }
      
      if (sceneNumber === 1 || !currentState.sceneAnchor.isLocked) {
          location: extractedLocation,
          isLocked: true // 첫 씬 후 장소 고정
      }
      // 📋 캐릭터 등장 감지 - 실제 이름 추출
      const koreanAppearancePatterns = [
        /낯선s*(여자|남자|사람|인물)(?:[가-힣]*s*([가-힣]{2,6}))?/g,
        /([가-힣]{2,6})(이|가)s*활짝s*열/g // XXX가 활짝 열며
      
        /([A-Z][a-z]+)s*(entered|appeared|walked in|burst in)/g,
      ];
      const detectedCharacters = new Set<string>();
      // 한국어 패턴
        let match;
          const charName = match[1] || match[2];
            // 일반 명사 제외 (여자, 남자, 사람 등)
              detectedCharacters.add(charName);
          }
      }
      // 영어 패턴
        let match;
          const charName = match[1] || match[2];
            detectedCharacters.add(charName);
        }
      
      detectedCharacters.forEach(charName => {
        if (!currentState.eventRegistry[eventKey]) {
          console.log(`[🎬 V524-L.2] 새 캐릭터 등장 감지: ${charName}`);
      });
      
      // 이벤트가 한 번 발생하면 COMPLETED로 등록하여 반복 방지
        // 펜던트/아이템 발광
        { pattern: /pendant.{0,20}(glow|light|shine|flash)/gi, eventKey: "펜던트_발광" },
        { pattern: /(손을|손에).{0,10}(잡|쥐|꽉|움켜)/gi, eventKey: "손_잡기" },
        // 지켜주겠다 약속
        { pattern: /protect you|keep you safe/gi, eventKey: "보호_약속" },
        { pattern: /눈물.{0,10}(글썽|흘|떨어|닦)/gi, eventKey: "눈물_흘림" },
        // 포옹
        { pattern: /(hug|embrace|hold.{0,5}close)/gi, eventKey: "포옹" },
        { pattern: /(입술|키스|뽀뽀).{0,10}(맞|닿|했|가까)/gi, eventKey: "키스" },
        // 고백
        { pattern: /(I love you|I like you|be my|dating)/gi, eventKey: "고백" },
      
        if (pattern.test(sceneContent)) {
            currentState.eventRegistry[eventKey] = "COMPLETED";
          }
      }
      // 💕 관계 상태 감지 - 실제 캐릭터명 사용
        /([가-힣]{2,6})(씨|아|야)?,?s*(저랑|나랑)?s*(사귈래|좋아해)/g,
        /Is*(love|like)s*([A-Z][a-z]+)/gi
      
      if (/사귈래|좋아해|연인|커플|dating|love you|together/i.test(sceneContent)) {
        const chars = characterNames && characterNames.length >= 2 
          : Array.from(detectedCharacters).slice(0, 2);
        if (chars.length >= 2) {
          currentState.characterStates[relationKey] = "연인 관계 확정";
          // 단일 캐릭터의 경우 - 상대방은 "주인공"으로 가정
        }
      
      
        events: Object.keys(currentState.eventRegistry),
        charStates: currentState.characterStates

      return {
        narrativeState: currentState
    });
  }, []);
  const [scenarioAutoRecommendCooldown, setScenarioAutoRecommendCooldown] =
  const scenarioCooldownTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [scenarioTargetTurns, setScenarioTargetTurns] = useState(12); // 🎬 V510.1: 턴 수 기본값
  // 🎬 V126.0: Textarea refs for auto-resize during AI typing animation
  const scenarioLocationRef = useRef<HTMLTextAreaElement>(null);
  const scenarioPlotRef = useRef<HTMLTextAreaElement>(null);
  // 🎬 V115.2: Director's Note - 통합 연출 엔진
  const [directorsNoteFields, setDirectorsNoteFields] = useState({
    time: "",
    plot: "",
  });
    useState(""); // 새 인물 입력
    useState(false); // AI 추천 로딩 상태
  // 🎬 V540: 전개 방식 8종 (Scene Development Mode) - AI 추천 버튼과 통합
  const [generatedTitle, setGeneratedTitle] = useState<string | null>(null);
  // V648.1: 플레이스홀더 무결성 검증 (결정론적 방식)
  const validateTitlePlaceholders = (userEditedTitle: string, originalCharacters: string[]): boolean => {
    
    const placeholderPattern = /\{\{CHAR_(\d+)\}\}/g;
    
      // 플레이스홀더가 없는 제목은 유효성 검증 불필요
    }
    // 원본 rawTitle에서 플레이스홀더를 실제 캐릭터명으로 치환한 "정규 제목" 생성
    originalCharacters.forEach((char, idx) => {
    });
    // 사용자 편집 제목이 정규 제목과 동일하면 플레이스홀더 무결성 유지
  };
  // V648.1: 사용자 제목 편집 시 rawTitle 폐기 처리 (A안)
    setScenarioFields(prev => ({ ...prev, title: newTitle }));
    // V648.1: 플레이스홀더 유효성 검증 - 깨지면 rawTitle 즉시 폐기 + 사용자 경고
      // 로그: rawTitle 폐기 기록
      
      setGeneratedTitle(null);
      // 사용자에게 익명화 보장 포기 경고 토스트 (1회성)
        title: "익명화 보장 해제",
        variant: "destructive",
      });
  };
    "deepen" | "progress" | "relocate" | "timeskip" | "event" | "perspective" | "conclude" | "finale"
  const [showAIRecommendOptions, setShowAIRecommendOptions] = useState(false); // AI 추천 옵션 드롭다운 표시
  const [initialDirectorsNoteFields, setInitialDirectorsNoteFields] = useState({
    time: "",
    plot: "",
  });
  const [previousSceneSettings, setPreviousSceneSettings] = useState({
    worldview: "",
  });
  const [selectedDevelopmentMode, setSelectedDevelopmentMode] = useState<
  >(null);
  // 🎬 V108.0: Episodic Storytelling & Context Bridge
  const [currentSceneNumber, setCurrentSceneNumber] = useState(1); // 현재 Scene 번호
  // 🎬 V161.9: showSceneTransition 삭제됨 - Scene 전환 팝업 기능 제거
    Array<{
      sceneNumber: number;
      keyConflict: string; // 핵심 갈등
      cliffhanger: string; // Scene 종료 시 클리프행어
        time: string;
        worldview: string;
        coreSituation: string;
      characters: string[]; // 🎬 V117.0: 해당 Scene의 캐릭터 목록
      messageEndIndex: number; // 해당 Scene의 종료 메시지 인덱스
      fanficOptions?: FanficOptions; // 🎬 V161.0: Scene별 창작 옵션 저장
  >([]); // Scene 히스토리
  // 🎬 V162.8: Scene Break 마커 (watchModeTurns 인덱스 기준)
  // 예: [10, 25] -> Scene 1: turns 0-9, Scene 2: turns 10-24, Scene 3: turns 25+

  const [focusedSceneIndex, setFocusedSceneIndex] = useState<number | null>(
  ); // 포커스된 Scene 인덱스 (null = 새 Scene 모드)
    "new",
  const [regeneratingSceneIndex, setRegeneratingSceneIndex] = useState<
  >(null); // 🎬 V119.0: 재생성 중인 Scene 인덱스
  const pendingSubsequentScenesRef = useRef<typeof sceneHistory>([]); // 🎬 V119.0: 재생성 시 후속 Scene 객체 전체 보관
  const regenerationJustCompletedRef = useRef<boolean>(false); // 🎬 V563.4: 재생성 직후 플래그 - Step 126 필터링 일시 건너뛰기
  const [pendingSceneSummary, setPendingSceneSummary] = useState<{
    keyConflict: string;
    cliffhanger: string;
  const [isGeneratingSceneSummary, setIsGeneratingSceneSummary] =
  // 🎬 V161.9: lastTransitionShownForSceneRef 삭제됨 - Scene 전환 팝업 기능 제거
  // 🎯 Step 58: 첫 질문 (후속 질문 맥락 유지용) - V108.0 Scene API에서 사용

  useEffect(() => {
      // Watch Mode 타이머 정리 (진행 중인 스케줄링만 중단, 기존 메시지는 유지)
      watchModeSchedulerRef.current = [];
      // 서버에 Watch Mode 취소 요청
        method: "POST",
          "Content-Type": "application/json",
        },
          groupChatId,
        }),
        .then((res) => {
            console.log(
            );
        })
          console.error("[🎬 Director Mode] Watch Mode 취소 실패:", err);

  }, [isDirectorMode, groupChatId, guestToken]);
  const mainInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
      const textarea = mainInputRef.current;
        textarea.style.height = "48px";
        textarea.style.height = "48px"; // 먼저 최소 높이로 리셋
        const newHeight = Math.min(textarea.scrollHeight, maxHeight);
      }
  }, [messageInput]);
  // ✋ Shadow Provoker v2: 항상 표시되는 손 아이콘 + 2모드 클릭 (shuffle/insert)
  const [provokerIndex, setProvokerIndex] = useState(0);
    useState<SuggestedQuestion | null>(null);
    [],
  const provokerQueueLoadedRef = useRef(false);
  // 📈 Stock Search - 종목 검색 기능
  const [isSearchingStock, setIsSearchingStock] = useState(false);
  const [searchedCompanyName, setSearchedCompanyName] = useState<string>("");
    Array<{ symbol: string; shortname: string; exchange: string }>
  const [showStockDropdown, setShowStockDropdown] = useState(false);

  const [stockQuoteData, setStockQuoteData] = useState<{
    currentPrice: number;
    companyName: string;
  const [isStockPredictionModalOpen, setIsStockPredictionModalOpen] =

  const [todayBetsCount, setTodayBetsCount] = useState<number>(0);
  // 🎯 Daily Quest: Category-based bet tracking (5 categories: game, tech, popcorn, money, arena)
    Record<string, boolean>
    game: false,
    popcorn: false,
    arena: false,

  useEffect(() => {
      ghostWallet.fetchTodayBetsCount().then(setTodayBetsCount);
  }, [ghostWallet.fetchTodayBetsCount, ghostWallet.user?.totalBets]);
  // 📊 Analytics v2: 초기화 및 페이지뷰 추적
    initAnalytics();
  }, []);
  // 📊 Analytics v2: 탭 변경 추적
    trackTabSelect(activeTab);

  useEffect(() => {
      trackHandShown(activeTab);
  }, [suggestedQuestion, activeTab]);
  // 🎯 Fetch and match today's bets to categories
  const [betCategoryRefreshTrigger, setBetCategoryRefreshTrigger] = useState(0);
  useEffect(() => {
      if (!ghostWallet.fetchTodayBetNewsIds) return;
      const todayBetNewsIds = await ghostWallet.fetchTodayBetNewsIds();
        setBetCategoriesCompleted({
          tech: false,
          money: false,
        });
        return;

      const completedCategories: Record<string, boolean> = {
        tech: false,
        money: false,
      };
      // Check each category's news with country parameter
      for (const categoryId of categoriesToCheck) {
          const res = await fetch(
          );
            const data = await res.json();
            // Check if any bet newsId matches this category's news
              todayBetNewsIds.includes(news.id),
            if (hasMatchingBet) {
            }
        } catch (err) {
            `[Daily Quest] Failed to check category ${categoryId}:`,
          );
      }
      setBetCategoriesCompleted(completedCategories);

  }, [
    selectedCountry,
  ]);
  // 🎭 Step 46: Interactive Speaker Chips - 토론 참여자 + 추천 인물
    name: string;
    reason: string;
    speaker_icon: string;
    isNew?: boolean;
    searchedEvidence?: { title: string; snippet: string; url: string }[];
    // 🎯 V80.6: speakerId 기반 매칭용
  }
  const [loadingSpeakers, setLoadingSpeakers] = useState(false);
  const [knowledgePoolId, setKnowledgePoolId] = useState<string | null>(null); // 🧠 Step 51 Fix: Deep Search용 Pool ID
  // 🎯 Step 210: 스피커 칩 점진적 활성화 시스템
  // activatedSpeakers: 검색 후 자료 발견된 스피커 (밝게 전환)
  const [speakerClickCounts, setSpeakerClickCounts] = useState<
  >({});
    new Set(),
  const [searchingSpeaker, setSearchingSpeaker] = useState<string | null>(null);
  // 🎬 V100.0 + V510.0 + V520.18 + V521.2: Scenario Studio Interface - Genre 2.0 라인업
  type ScenarioGenre =
    | "possession"
    | "office"
    | "comedy"
    | "school"

  const CREATIVE_GENRES: ScenarioGenre[] = [
    "possession",
    "office",
    "comedy",
    "school",
  ];
  // V521.2: GenreValue -> ScenarioGenre 매핑 (V1 레거시 호환)
  const normalizeGenreFE = (
  ): ScenarioGenre | null => {
    const normalized = genre.toLowerCase().trim();
      romance: "romance",
      possession: "possession",
      빙의: "possession",
      회귀: "regression",
      "빙의/회귀": "regression",
      오피스: "office",
      fantasy: "fantasy",
      school: "school",
      학원: "school",
      comedy: "comedy",
      만담: "comedy",
      fanfic: "fanfic",
      other: "other",
    };
  };
  // 🎬 V535.0: V1 레거시용 장르 정규화 (possession->regression, other는 유지)
    genre: string | null | undefined,
    const normalized = normalizeGenreFE(genre);
    // V535.0: 기타(other)도 V520 Visual Narrative 지원
  };
  // 📖 V520.18: activeScenarioGenreRef를 참조하기 위해 함수 내부에서 선언 불가
  const isCreativeGenreFE = (genre: string | null | undefined): boolean => {
    return normalized ? CREATIVE_GENRES.includes(normalized) : false;

    null,

  const handleOnboardingAutofill = (characters: string[], firstVisit: boolean, preset: GenrePreset) => {
    setShowCharacterOnboarding(false);
    // AI 자동 채우기 트리거
    // V600.1: genre 필드 추가 - 프리셋별 다양한 장르 지원
      ...prev,
      relationship: preset.relationship,
      time: preset.era,
      trope: preset.trope as FanficTropeValue,
      style: preset.style as FanficStyleValue,
    setActivePreset(preset);
    
      // Path A: 첫 방문자 → 전체화면 소설 생성으로 바로 이동
      // V600.1: 프리셋 장르로 설정 (다양한 장르 지원)
      
      setViewMode("CHAT");
      // 🎬 V599.1: 첫 씬 자동 생성 트리거 - 캐릭터 설정 후 자동으로 첫 씬 생성
    } else {
      console.log("[V599 Onboarding] Path B: Returning visitor, showing auto-fill demo");
  };
  const handleOnboardingDetailedSetup = (characters: string[], preset: GenrePreset) => {
    setCharacterInputChips(characters);
    
    // UI 장르 탭: romance, possession, regression, office, fantasy, comedy, fanfic, school, other
      romance: 'romance',
      comedy: 'comedy',
      scifi: 'other',
    };
    // 한국어 장르 이름 (기타 장르용)
      thriller: '스릴러',
      action: '액션',
    
    const customGenreName = genreKoreanName[preset.genre] || '';
    console.log("[V600.2] Genre mapping:", { presetGenre: preset.genre, uiGenre, customGenreName });
    // V600.1: 프리셋 장르로 설정 (다양한 장르 지원)
    localStorage.setItem("mydelu_first_visit_completed", "true");
    
    // V600.1: genre 필드 추가 - 프리셋별 다양한 장르 지원
      ...prev,
      relationship: preset.relationship,
      time: preset.era,
      trope: preset.trope as FanficTropeValue,
      style: preset.style as FanficStyleValue,
    
    // [직접] 접두사가 있으면 custom으로 설정하고 customText에 값 주입
      const { isDirect, keyword } = extractDirectInputValue(value);
        return { selectValue: 'custom', customValue: keyword };
      return { selectValue: value };
    
    const locationField = processField(preset.location);
    const hookField = processField(preset.trigger);
    const toneField = processField(preset.mood);
    
    setScenarioOptionsV2(prev => ({
      genre: uiGenre as any,
      relationship: relationshipField.selectValue as any,
      location: locationField.selectValue as any,
      time: timeField.selectValue as any,
      hook: hookField.selectValue as any,
      trope: tropeField.selectValue as any,
      tone: toneField.selectValue as any,
      style: styleField.selectValue as any,
    }));
      relationship: relationshipField,
      time: timeField,
      trope: tropeField,
      style: styleField,
    
    setActivePreset(preset);
    // AI 자동 채우기 트리거
  };
  const [storyLanguage, setStoryLanguage] = useState<string | null>(null);
  // selectedGenre는 UI 상태로 Scene 2 시작 시 null이 되지만, 이 ref는 시나리오 전체에서 유지됨

  useEffect(() => {
      activeScenarioGenreRef.current = normalizeGenreFE(selectedGenre);
        "[📖 V520.17] activeScenarioGenreRef updated:",
      );
  }, [selectedGenre]);

  // 문제: 사용자가 태국어로 씬 생성 후 한국어로 변경해도 storyLanguage가 'th'로 유지되어
  useEffect(() => {
    if (storyLanguage && storyLanguage !== currentUILanguage) {
        `[🌐 V622] UI language changed: ${storyLanguage} → ${currentUILanguage}, syncing storyLanguage`,
      setStoryLanguage(currentUILanguage);

  const [characterInputChips, setCharacterInputChips] = useState<string[]>([]); // 캐릭터 칩 목록
  const [showScenarioSettings, setShowScenarioSettings] = useState(false); // 상세 설정 아코디언 표시
  // 🎬 V599.1: 온보딩 첫 씬 자동 생성용 pending 캐릭터
  // 🎬 V643: MyDeluHome에서 전달받은 스토리 설정 (줄거리, 장면 등)
  // 🎬 V601.11: 무한 루프 방지용 처리 플래그 ref
  // 🎬 V599.5: 상세 설정 AI 자동 채우기용 pending 캐릭터
  // V600: 선택된 장르 프리셋 (Hard-binding용)

  const [autoFillRecommendation, setAutoFillRecommendation] = useState<{
    reason: string;
  } | null>(null);
  // 🎭 V500.0: Phase 5 - 유저 프로필 시스템 ("나" 기능)
    persona: userPersona,
    getPersonaForAI,
  const [showUserPersonaModal, setShowUserPersonaModal] = useState(false);
  // 📖 V520.0: 5-Tier Fanfic Options System - 확장된 옵션 (각 10개+)
    | "fluff"
    | "crack"
    | "dramatic"
    | "melancholy"
    | "tender"
    | "suspenseful"
  type FanficStyleValue =
    | "dialogue"
    | "cinematic"
    | "minimalist"
    | "stream_of_consciousness"
    | "omniscient"
  type FanficPlotValue =
    | "conflict"
    | "confession"
    | "revelation"
    | "arranged_marriage"
    | "rescue"
    | "redemption";
    | "hurt_comfort"
    | "jealousy"
    | "love_triangle"
    | "forbidden_love"
    | "forced_proximity"
    | "enemies_to_lovers"
  interface FanficOptions {
    style?: FanficStyleValue | FanficStyleValue[]; // V151.0: 복수 선택 지원
    trope?: FanficTropeValue | FanficTropeValue[]; // V151.0: 복수 선택 지원
    // 🎬 V603: genre와 adultIntensity 추가 (서버 타입과 동기화)
    adultIntensity?: 'none' | 'soft' | 'medium' | 'v300'; // V300 고수위 모드
    relationship?: string; // 관계설정
    time?: string; // 시간/시대
    // 🎨 V520.0: 스마트 AI 채우기 - AI가 채운 필드 추적
      tone?: FanficToneValue[];
      plot?: FanficPlotValue[];
    };
  const [fanficOptions, setFanficOptions] = useState<FanficOptions>({});
  const [styleLocked, setStyleLocked] = useState(false);
  // 🎬 V521.0: HOME V2 - 새 폼 옵션 시스템
    getDefaultScenarioOptionsV2(),

  useEffect(() => {
      setSelectedGenre(scenarioOptionsV2.genre as ScenarioGenre);
  }, [scenarioOptionsV2.genre, selectedGenre]);
  // 🎬 V160.0: 팬픽 저장 및 불러오기 시스템
  interface SavedFanficTurn {
    content: string;
    // 🎬 V160.10: 스타일 정보 추가
    narrationColor?: string; // 지문 색상 (Director 편집)
    // 📖 V520.17: 턴 생성 시점 장르 저장 (Scene 전환 후에도 웹소설 포맷 유지)
  }
    id: string;
    summary: string;
    characterRelations: string;
    settings: {
      location: string;
      plot: string;
    };
    messageStartIndex: number;
  }
    id: string;
    rawTitle?: string; // V648: Title with {{CHAR_N}} placeholders for SharePage
    previewText: string; // 미리보기용 텍스트
    genre: ScenarioGenre;
    scenarioFields: {
      time: string;
      worldview: string;
      coreSituation: string;
    targetTokens: number; // V265.0: 토큰 수 (1000-8000)
    totalTurns: number; // V160.2: 실제 생성된 턴 수
    sceneHistory?: SavedSceneEntry[]; // V160.6: 전체 씬 히스토리 저장 (optional for legacy)
    sceneBreakMarkers?: number[];
    speakerColors?: Record<
      { primary: string; light: string; border: string }
    // ❤️ V2.0: 공유 연결 - 좋아요 추적용
    viewCount?: number;
    isPublic?: boolean; // V260: 공유 ON/OFF 상태
    isBlocked?: boolean;
    hasAppeal?: boolean;
    storyLanguage?: string;
    updatedAt: number;


  // 🎬 V641.1: 스트리밍 상태 관리 (충돌 방지 키 기반)
  const completedKeysRef = useRef<Set<string>>(new Set());
  // 🎬 V641.9: 스트리밍 key와 완료 메시지 인덱스 매핑 - React key 안정화용
  const streamingKeyForCompletionRef = useRef<string | null>(null);
  // 🎯 V646.5: stale closure 방지용 ref - event handler에서 최신값 참조
  useEffect(() => { latestStreamingKeyRef.current = latestStreamingKey; }, [latestStreamingKey]);
  // 🎬 V641.14: 스트리밍 시작 시 첫 번째 key 저장 - 스트리밍 중 key 변경 방지 (깜빡임 수정)
  const initialStreamingKeyRef = useRef<string | null>(null);
  // 🔬 V641.13 DEBUG: 타임스탬프 헬퍼
  
  useEffect(() => {
    console.log(`[STATE @${perf()}]`, {
      generationProgress: generationProgress ? `${generationProgress.current}/${generationProgress.total}` : null,
      latestStreamingKey,
      displayedLen: displayedMessages.length,
    });


  const writeSavedFanfics = useCallback(
      // 삭제된 ID 필터링
        (f) => !deletedFanficIdsRef.current.has(f.id)
      // ID 기준 중복 제거 (최신 항목 유지, rawContent 보존)
        const existingIdx = acc.findIndex((f) => f.id === fanfic.id);
          // 기존 항목이 있으면 rawContent 보존하며 병합
          acc[existingIdx] = {
            turns: fanfic.turns.map((t, i) => ({
              rawContent: t.rawContent || existing.turns?.[i]?.rawContent,
          };
          acc.push(fanfic);
        return acc;
      
      localStorage.setItem(FANFIC_STORAGE_KEY, JSON.stringify(sliced));
      if (source) {
      }
    },
  );

  const getSavedFanfics = useCallback((): SavedFanfic[] => {
      const stored = localStorage.getItem(FANFIC_STORAGE_KEY);
      // 🛡️ V520.27: 삭제된 ID 필터링 - 모든 로드 경로에서 부활 방지
    } catch (e) {
      return [];
  }, []);
    (fanfic: SavedFanfic) => {
        // 🛡️ V520.27: 삭제된 ID로 저장 시도 차단
          console.log(`[🛡️ V520.27] Blocked save for deleted fanfic: ${fanfic.id}`);
        }
        const existingIndex = existing.findIndex((f) => f.id === fanfic.id);
          existing[existingIndex] = { ...fanfic, updatedAt: Date.now() };
          existing.unshift(fanfic);
        localStorage.setItem(
          JSON.stringify(existing.slice(0, 50)),
        setSavedFanficsList(existing.slice(0, 50));
      } catch (e) {
        return false;
    },
    [getSavedFanfics],
  const deleteFanfic = useCallback(
      try {
        deletedFanficIdsRef.current.add(id);
        const existing = getSavedFanfics().filter((f) => f.id !== id);
        setSavedFanficsList(existing);
      } catch (e) {
        return false;
    },
  );

  const generateAutoTitle = useCallback((existingTitles: string[] = []) => {
    const untitledWord = t('callnask:title.untitled') || '무제';
    const year = today.getFullYear();
    const day = String(today.getDate()).padStart(2, '0');
    
    // 로케일 독립적: 무제/Untitled/無題 등 어떤 접두사든 동일 날짜 패턴 매칭
    let maxNum = 0;
    existingTitles.forEach(title => {
      if (match) {
        if (num > maxNum) maxNum = num;
    });
    
    return untitledWord + '_' + dateStr + '_' + (maxNum + 1);

  const [showCopyrightWarning, setShowCopyrightWarning] = useState(false);
    fanficId: string;
  } | null>(null);
  const [editingFanficId, setEditingFanficId] = useState<string | null>(null); // 현재 편집 중인 팬픽 ID
  // V405: Adult consent dialog state
  const ADULT_CONSENT_KEY = "mydelu_adult_consent";
  // V405: Adult label based on language (KR: +19, others: +18)
  // V405: Handler for adult toggle with one-time consent
    console.log("[V405 DEBUG] handleAdultToggle called, current adultContent:", fanficOptions.adultContent);
      // Turning OFF - no consent needed
      setScenarioOptionsV2((prev) => ({ ...prev, adultContent: false }));
      // Turning ON - check for consent
      if (hasConsent) {
        setScenarioOptionsV2((prev) => ({ ...prev, adultContent: true }));
      } else {
        setShowAdultConsentDialog(true);
    }

  const handleAdultConsentConfirm = useCallback(() => {
    setFanficOptions((prev) => ({ ...prev, adultContent: true }));
    setScenarioOptionsV2((prev) => ({ ...prev, adultContent: true }));
    console.log("[V405 DEBUG] Consent confirmed, adultContent set to true in both fanficOptions and scenarioOptionsV2");

  const [blockedFanficModal, setBlockedFanficModal] = useState<{
    fanfic: SavedFanfic | null;
  const [appealText, setAppealText] = useState("");

  const [showAnonymizationAnimation, setShowAnonymizationAnimation] =
  // 🛡️ V541: SafeShare 모달 상태
  const [safeShareFanfic, setSafeShareFanfic] = useState<SavedFanfic | null>(null);
  const [anonymizationCharacters, setAnonymizationCharacters] = useState<
  >([]);
    anonymizedMessages: any[];
    characterMetadata: CharacterMetadata[];
  } | null>(null);
  // 🛡️ V649: 공유 레이스 컨디션 방지 - 스트리밍 완료 대기 후 공유
  const pendingShareTriggerRef = useRef<(() => void) | null>(null);
  // 초기 로드
    setSavedFanficsList(getSavedFanfics());

  // useMemo는 렌더링 전에 동기적으로 실행되므로 첫 렌더링에서도 올바른 색상 보장
    if (anonymizationCharacters && anonymizationCharacters.length > 0) {
      return true;
    return false;

  useEffect(() => {

      const fanfics = getSavedFanfics();
      if (sharedFanfics.length === 0) return;
      let updated = false;

        try {
          const res = await fetch(`/api/share/${fanfic.shareId}`);
          const blockRes = await fetch(
          );
          const idx = updatedFanfics.findIndex((f) => f.id === fanfic.id);
            let needsUpdate = false;

              const data = await res.json();
                updatedFanfics[idx].viewCount !== data.viewCount ||
              ) {
                updates.likeCount = data.likeCount || 0;
              }

              const blockData = await blockRes.json();
                updatedFanfics[idx].isBlocked !== blockData.isBlocked ||
                updatedFanfics[idx].hasAppeal !== blockData.hasAppeal
                updates.isBlocked = blockData.isBlocked;
                updates.hasAppeal = blockData.hasAppeal;
              }

              updatedFanfics[idx] = { ...updatedFanfics[idx], ...updates };
            }
        } catch (e) {
        }

        localStorage.setItem(
          JSON.stringify(updatedFanfics),
        setSavedFanficsList(updatedFanfics);
    };
    fetchShareStats();

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const lastSavedContentCountRef = useRef<number>(0);
  // 변경 사항 감지: watchModeTurns 또는 displayedMessages 길이가 변경되면 unsaved로 표시
    // 🐛 V590.4: activeScenarioGenreRef.current 폴백 추가
    const currentContentCount =
        ? watchModeTurns.length
    if (currentContentCount > lastSavedContentCountRef.current) {
    }

  const handleManualSave = useCallback(() => {

    // displayedMessages에 양수 ID(서버 메시지)가 있으면 새 콘텐츠가 병합된 상태
    const hasPositiveIdMessages = displayedMessages.some((m) => m.id > 0);
      hasPositiveIdMessages || displayedMessages.length > watchModeTurns.length;
    console.log(
    );
    // 🎬 V160.14: 저장 시 렌더링 색상 항상 보존 (원본 화자 이름으로 캐시 조회 -> 이름 변경 시에도 색상 유지)
    const turnsToSave: SavedFanficTurn[] =
        ? watchModeTurns.map((t, idx) => {
            const edited = directorEditedMessages[watchMessageId];
            // 🎬 V160.14: 원본 화자 이름(t.speakerLabel)로 먼저 캐시 조회 -> 이름 변경 시에도 원래 색상 유지
              scenarioPastelColorCache[t.speakerLabel];
            const cachedColor = originalCachedColor || renamedCachedColor;
              speaker: speakerLabel,
              rawContent: t.rawContent || t.text, // 🛡️ V520.22: 원본 V520 패턴 보존
              narrationColor: edited?.narrationColor,
              // 📖 V520.17: 턴  � 저장된 장르 유지
            };
        : displayedMessages.map((m) => {
            const speakerLabel = edited?.senderName ?? m.senderName ?? "화자";
            const originalCachedColor = scenarioPastelColorCache[originalLabel];
            const cachedColor = originalCachedColor || renamedCachedColor;
              speaker: speakerLabel,
              rawContent: m.content, // 🛡️ V520.22: 원본 V520 패턴 보존
              narrationColor: edited?.narrationColor,
              // 📖 V520.17: ref 우선 (Scene 전환 후에도 유지)
                activeScenarioGenreRef.current ||
                undefined,
          });


    // V648.1: 제목 정책 - rawTitle(generatedTitle) 기반 제목 결정
    
    let officialTitle = "";
      officialTitle = generatedTitle;
        officialTitle = officialTitle.replace(new RegExp(`\\{\\{CHAR_${idx + 1}\\}\\}`, 'g'), char);
      // 🛡️ V650.2: AI가 {{CHAR_N}} 대신 {{캐릭터명}}을 출력한 경우 방어
    }
    // V648.1: autoTitle 결정 - rawTitle 있으면 officialTitle, 없으면 fallback
    const saveMode = generatedTitle ? 'normal' : 'fallback';
    
    
    if (!generatedTitle) {
      toast({
        description: "이 제목은 익명화가 보장되지 않을 수 있어요. 공유하면 제목이 그대로 보일 수 있습니다.",
        duration: 5000,
    }
    const previewText = turnsToSave
      .map((t) => t.content)
      .slice(0, 100);
    // V160.6: sceneHistory를 SavedSceneEntry[] 형식으로 변환하여 저장
    const savedSceneHistory: SavedSceneEntry[] =
        ? sceneHistory.map((s) => ({
            sceneNumber: s.sceneNumber,
            keyConflict: s.keyConflict || "",
            cliffhanger: s.cliffhanger || "",
              time: s.settings?.time || "",
              worldview: s.settings?.worldview || "",
              coreSituation: s.settings?.coreSituation || "",
            characters: [...(s.characters || [])],
            messageEndIndex: s.messageEndIndex ?? turnsToSave.length, // undefined일 때만 기본값
        : [
              id: `scene_${now}_1`,
              summary: "",
              characterRelations: "",
              settings: {
                location: scenarioFields.location || "",
                plot: scenarioFields.plot || "",
              },
              messageStartIndex: 0,
            },

    const speakerColorsToSave: Record<
      { primary: string; light: string; border: string }
    for (const [speaker, color] of Object.entries(scenarioPastelColorCache)) {
    }
    const fanficToSave: SavedFanfic = {
      title: autoTitle,
      previewText,
      genre: selectedGenre,
      scenarioFields: {
        time: scenarioFields.time || "",
        worldview: scenarioFields.worldview || "",
        coreSituation: scenarioFields.coreSituation || "",
      targetTokens: scenarioTargetTokens, // V265.0: 토큰 기반
      sceneCount: sceneHistory.length || 1,
      sceneBreakMarkers: [...sceneBreakMarkers], // 🎬 V162.12: scene break 위치 저장
      // 🌐 V545: 스토리 언어 저장 - 기존 저장된 언어 유지, 없으면 현재 언어 사용
        storyLanguage || i18n.language || countryConfig.languageCode || "ko",
        ? getSavedFanfics().find((f) => f.id === editingFanficId)?.createdAt ||
        : now,
    };
    const success = saveFanfic(fanficToSave);
      if (!editingFanficId) {
      }
      setHasUnsavedChanges(false);
      console.log(
        fanficToSave.id,
        turnsToSave.length,
    }
  }, [
    watchModeTurns,
    scenarioFields,
    fanficOptions,
    sceneHistory.length,
    saveFanfic,
    sceneBreakMarkers,

  // 🐛 V589: hasContent가 있으면 hasUnsavedChanges와 관계없이 확인 다이얼로그 표시
  const handleGoHomeWithCheck = useCallback(() => {
      watchModeTurns.length >= 1 || displayedMessages.length >= 1;
    
    // hasUnsavedChanges 여부와 관계없이 보호
      console.log(`[🐛 V589] Showing save confirm dialog - hasContent=${hasContent}, genre=${selectedGenre}`);
    } else {
      handleGoHome();
  }, [
    watchModeTurns.length,
    selectedGenre,
  ]);
  // 📖 V133.0: 웹소설 전용 UI 플래그 - 시나리오 모드 + CHAT/Watch/Director 뷰에서 활성화

  // 🎬 V161.0: genre와 fanficOptions도 Scene에 저장
    // 조건: 시나리오 모드 + 메시지 존재 + sceneHistory 비어있음
      selectedGenre &&
      sceneHistory.length === 0
      const scene1Entry = {
        sceneNumber: 1,
        keyConflict: "",
        cliffhanger: "",
          time: scenarioFields.time || "",
          worldview: scenarioFields.worldview || "",
          coreSituation: scenarioFields.coreSituation || "",
        characters: [...characterInputChips],
        messageEndIndex: displayedMessages.length,
        fanficOptions: { ...fanficOptions }, // 🎬 V161.0

      sceneViewStartTimeRef.current = Date.now(); // 🚀 GA4: 씬 시작 시간 리셋
    }
    selectedGenre,
    sceneHistory.length,
    characterInputChips,
  ]);
  // 🎬 V119.0: 재생성 중 Scene의 messageEndIndex 실시간 동기화 (재생성 전용)
  useEffect(() => {
    if (
      !selectedGenre ||
    )

    const targetScene = sceneHistory[targetSceneIdx];
    if (!targetScene) return;
    // 재생성 중일 때 후속 Scene들은 -1 마킹되어 있으므로 shift 불필요
    const newEndIndex = displayedMessages.length;
    if (
      targetScene.messageEndIndex >= 0
      setSceneHistory((prev) => {
        updated[targetSceneIdx] = {
          messageEndIndex: newEndIndex,
        return updated;

        `[🎬 V119.0] Scene ${targetScene.sceneNumber} messageEndIndex synced: ${newEndIndex} (regenerating)`,
    }

  // Scene 추가 + 마지막 Scene의 endIndex 실시간 업데이트
    if (!selectedGenre || sceneHistory.length === 0) return;
    // 필요한 Scene 수 계산
    const currentTurnCount = watchModeTurns.length;
    // Case 1: Scene 추가 필요
      const newScenes: typeof sceneHistory = [];
      for (let i = sceneHistory.length; i < requiredSceneCount; i++) {
        const startIndex = i === 0 ? 0 : sceneBreakMarkers[i - 1];
          i < sceneBreakMarkers.length
            : currentTurnCount;
        newScenes.push({
          sceneNumber,
          keyConflict: "",
          cliffhanger: "",
            time: scenarioFields.time || "",
            worldview: scenarioFields.worldview || "",
            coreSituation: scenarioFields.coreSituation || "",
          characters: [...characterInputChips],
          messageEndIndex: endIndex,
          fanficOptions: { ...fanficOptions },


        setSceneHistory((prev) => [...prev, ...newScenes]);
        console.log(
        );
      return; // 추가 후 다음 렌더에서 endIndex 업데이트됨

    const lastScene = sceneHistory[sceneHistory.length - 1];
      lastScene &&
      currentTurnCount > 0
      setSceneHistory((prev) => {
        updated[updated.length - 1] = {
          messageEndIndex: currentTurnCount,
        return updated;

        `[🎬 V162.9] Scene ${lastScene.sceneNumber} endIndex synced: ${currentTurnCount}`,
    }
    sceneBreakMarkers,
    sceneHistory.length,
    characterInputChips,
    watchModeTurns.length,

  useEffect(() => {
    if (!hasNewSpeakers) return;
    const timer = setTimeout(() => {
      console.log("[🆕 Step 113] NEW badges auto-hidden after 5 seconds");

  }, [speakerChips]);
  // ❤️ 스피커 칩 변경 시 캐릭터 누적 좋아요 수 조회
  useEffect(() => {

      const newLikes: Record<string, number> = {};
      for (const speaker of speakerChips) {
        if (speaker.name === "__NARRATOR__" || speaker.name.startsWith("__"))

          const response = await fetch(
          );
            const data = await response.json();
          }
          // 조용히 실패 (필수 기능 아님)
      }
      setCharacterTotalLikes((prev) => ({ ...prev, ...newLikes }));

  }, [speakerChipNames]);
  // 🎯 Step 16: Teaser Carousel 표시 트리거 - 3개 이상 메시지 + 로딩 완료 시
  const displayedMessagesCount = displayedMessages.length;
    displayedMessages[0]?.content?.slice(0, 200) || "";

    // 🔧 Task 2: STATE_CHECK 로그 추가 (teaser 트리거 직전)
      uiMessagesCount: displayedMessagesCount,
      viewMode,
    });
    if ((window as any).__debugEnabled) console.log(`[🎯 Step 16 DEBUG] Teaser trigger check: messages=${displayedMessagesCount}, waiting=${isWaitingForResponse}, fetched=${hasFetchedTeaserRef.current}, viewMode=${viewMode}`,

    if (viewMode !== "CHAT") return;
    if (
      !isWaitingForResponse &&
    ) {
      hasFetchedTeaserRef.current = true;
      // 티저 훅 API 호출
        try {
          const context = lastThreeMessages.map((m) => m.content).join("\n");
          const response = await fetch("/api/teaser-hooks", {
            headers: { "Content-Type": "application/json" },
              topic,
              category: currentNewsCategory,
          });

          if (data.success && data.cards) {
            setTeaserVisible(true);
              "[🎯 Step 16] Teaser Carousel activated with",
              "hooks",
          }
          console.error("[Teaser Hooks] Fetch error:", error);
          setTeaserCards([
              node_id: "compare",
              name: "비교 분석관",
              color: "#10B981",
            {
              icon: "🕵️",
              text: "이거 팩트 맞아?",
            },
              node_id: "time",
              name: "타임라인",
              color: "#3B82F6",
            {
              icon: "⚖️",
              text: "앞으로 어떻게 될까?",
            },
          setTeaserVisible(true);
      };
      // 1.5초 딜레이 후 티저 카드 표시
      return () => clearTimeout(timer);
    // 새 AI 턴이 시작되면 DeepDive 패널 닫기 (stale briefing 방지)
      setActiveDeepDive(null);
  }, [
    firstMessageContent,
    isWaitingForResponse,
    currentNewsCategory,
  ]);
  // ✋ Shadow Provoker v2: CHAT 모드 진입 시 Provoker 큐 로딩
    if (viewMode !== "CHAT") {
      return;


      try {
        const region = selectedCountry.toUpperCase();
        const response = await fetch(
        );

        if (data.success && data.items) {
            isValidProvokerQuestion(item.text),
          setProvokerQueue(validItems);
          provokerQueueLoadedRef.current = true;
            `[✋ PROVOKER] Loaded ${validItems.length} provoker items`,
        }
        console.error("[✋ PROVOKER] Failed to load provoker queue:", error);
    };
    loadProvokerQueue();

  // 프론트엔드 상수 - server/provokerConfig.ts의 HAND_ICON_QUESTION_COUNT와 동기화 필요

  // 이 effect는 displayedMessages가 변경될 때마다 실행됨
    if (viewMode !== "CHAT") {
      return;

    const perspectives = lastMessage?.id
      : undefined;
    // 1. perspectives가 있으면 우선 사용 (🎯 첫 5개만 사용)
      const perspectiveQuestions = perspectives
        .map((p) => p.dialogue!)
        .slice(0, HAND_ICON_QUESTION_LIMIT); // 🎯 Phase 6: 최대 5개로 제한
      if (perspectiveQuestions.length > 0) {
          text: perspectiveQuestions[0], // 🎯 첫 번째 질문부터 시작 (랜덤 X)
        });
        setLastPerspectivesCache(perspectiveQuestions);
      }

    if (provokerQueue.length > 0) {
        provokerQueue.length,
      );
      if (currentProvoker) {
          text: currentProvoker.text,
          badge: "UNVERIFIED",
            currentProvoker.disclaimerShort || "커뮤니티 썰 기반",
        });
        return;
    }
    // 3. 최종 폴백 (안전한 기본 질문)
      "이 주제에 대해 더 자세히 알려줄 수 있나요?",
      "실제 사례가 있나요?",
    setSuggestedQuestion({
        Math.floor(Math.random() * fallbackQuestions.length)
      source: "FALLBACK",

    viewMode,
    perspectivesByMessage,
    provokerIndex,

  useEffect(() => {
    if (regeneratingSceneIndex !== null) return;
    // 🎬 V119.0: currentSceneNumber로 해당 Scene 찾기
      (s) => s.sceneNumber === currentSceneNumber,
    const activeScene =
    const currentSceneStartIdx = activeScene
      : 0;
    // AI 응답 메시지만 카운트 (현재 Scene 범위 내에서)
    const aiMessagesInScene = currentSceneMessages.filter(
    );

    // 🎬 V161.9: Scene 전환 팝업 제거됨 - 사용자 요청에 의해 자동 팝업 기능 삭제
    displayedMessages.length,
    regeneratingSceneIndex,
    sceneHistory,
  // 🎬 V119.0: 재생성 완료 시 후속 메시지 재첨부 및 Scene 복원
  useEffect(() => {
    
    // displayedMessages가 비어있어도 재생성 완료로 처리
      // 🎬 V569: displayedMessages가 비어있으면 재생성 가드만 해제하고 종료
      if (displayedMessages.length === 0) {
        regenerationJustCompletedRef.current = true;
        setTimeout(() => { regenerationJustCompletedRef.current = false; console.log("[🎬 V592.1-T] Timeout 리셋 완료"); }, 1000);
        
        queryClient.invalidateQueries({ queryKey: messagesQueryKey });
        requestAnimationFrame(() => {
          setGeneratingSceneNumber(null);
        regenerationBackupRef.current = null;
      }
      // 후속 Scene 메시지 및 객체가 있으면 다시 append
        pendingSubsequentMessagesRef.current.length > 0 ||
      ) {
        const subsequentScenes = pendingSubsequentScenesRef.current as Array<
        >;

        setDisplayedMessages((prev) => [...prev, ...subsequentMsgs], "subsequent_msgs_6890");
        // Scene 복원 및 인덱스 재계산
          const updated = [...prev];
          // 재생성된 Scene의 endIndex 업데이트
            ...updated[regenIdx],
          };
          // 후속 Scene들 복원 (저장된 개수 기반으로 인덱스 재계산)
          for (const savedScene of subsequentScenes) {

              ...savedScene,
              messageEndIndex: runningIndex + msgCount,
            delete (restoredScene as any)._originalMsgCount;
            updated.push(restoredScene);
              `[🎬 V119.0] Scene ${restoredScene.sceneNumber} restored: ${runningIndex}-${runningIndex + msgCount} (count: ${msgCount})`,
            runningIndex += msgCount;

        });

          `[🎬 V119.0] Reattached ${subsequentMsgs.length} subsequent messages, ${subsequentScenes.length} scenes`,
        pendingSubsequentMessagesRef.current = [];
      }
      // 🎬 V119.2: 재생성 상태 클리어 (서버 메시지 동기화 재활성화)
      // displayedMessages의 가장 오래된 메시지보다 이전 시간으로 설정하여 모든 메시지 보존
      const oldestMsgTime = displayedMessages.reduce((oldest, msg) => {
        const msgTime = new Date(msg.createdAt).getTime();
      }, Infinity);
      if (oldestMsgTime !== Infinity) {
        console.log(`[🎬 V563.3] Regeneration complete - sessionStartTimeRef set to oldest msg - 5s: ${sessionStartTimeRef.current}`);
        // 🎬 V571: displayedMessages가 비어있을 때 sessionStartTimeRef를 현재 시간으로 리셋
        sessionStartTimeRef.current = Date.now() - 10000; console.log("[🔍 V590.1 DEBUG] Session set by V571 (regeneration no msgs):", sessionStartTimeRef.current);
      }

      regenerationJustCompletedRef.current = true;
        setTimeout(() => { regenerationJustCompletedRef.current = false; console.log("[🎬 V592.1-T] Timeout 리셋 완료"); }, 1000);
      // 🐛 V590.4: 즉시 refetch 트리거 - 3초 폴링 대기 없이 메시지 표시
      
      // requestAnimationFrame을 사용하여 콘텐츠가 화면에 렌더링된 후 인디케이터를 끔
        setRegeneratingSceneIndex(null);
      });
    }


  const handleStartNextScene = useCallback(async () => {
    // pendingSceneSummary가 없으면 objectiveSummary를 summary로 사용
      summary: objectiveSummary || "",
      characterRelations: "",
    };
    if (objectiveSummary && !pendingSceneSummary?.summary) {
        `[🎬 V550.1] Using objectiveSummary for scene history: ${objectiveSummary.slice(0, 50)}...`,
    }
    // 현재 Scene을 히스토리에 저장
      sceneHistory.length > 0
        : 0;
    // 구조화된 Scene 엔트리 생성 (pendingSceneSummary 직접 참조)
      id: `scene_${Date.now()}_${currentSceneNumber}`, // 🎬 V117.0: 고유 ID
      summary: summaryData.summary,
      characterRelations: summaryData.characterRelations,
      settings: {
        coreSituation:
          directorsNoteFields.coreSituation ||
      },
      messageStartIndex: startIdx,
    };
    // 로컬 변수로 히스토리 구성 (state 비동기 문제 방지)
      
      if (newSceneEntry && typeof updateNarrativeStateFromScene === 'function') {
          .slice(newSceneEntry.messageStartIndex, newSceneEntry.messageEndIndex + 1)
          .join(' ');
        const selectedCharNames = selectedAgents?.map(a => a.name || a.characterName).filter(Boolean) || [];
        
        if (sceneHistory.length > 0) {
          const prevContent = displayedMessages
            .map(m => m.content)
          const loopResult = detectNarrativeLoop(prevContent, sceneContent, 0.3);
            // 🔄 V524-L.2: 루프 감지 시 사용자에게 경고 토스트 표시
              title: "⚠️ 서사 반복 감지",
              duration: 5000,

            console.log(generateAntiLoopHint(loopResult.details));
        }

      summary: newSceneEntry.summary.slice(0, 50),
      cliffhanger: newSceneEntry.cliffhanger.slice(0, 50),

    // State 업데이트

    // 사용자 요청: 새 씬 생성 시 요약글이 나오지 않도록 함
    // 기존 코드는 주석 처리하여 필요 시 복원 가능
      `[🎬 V520.25] Context bridge API disabled - no summary text for new scenes`,

    setCurrentSceneNumber((prev) => prev + 1);
    setPendingSceneSummary(null);

  }, [
    sceneHistory,
    displayedMessages.length,
    guestToken,
  ]);
  // 🎬 V115.2: Director's Note - 설정 해시 생성 (변경 감지용)
    (
      plot: string,
      time: string,
    ) => {
      const sortedCharacters = [...characters].sort().join(",");
    },
  );
  // 🎬 Step 3: 핵심 상황 중복 체크 함수 (50% 이상 단어 중복 감지)
    (
      text2: string,
      if (!text1?.trim() || !text2?.trim())

        return text
          .replace(/[^\w\s가-힣]/g, " ")
          .filter((word) => word.length > 1);

      const words2 = extractWords(text2);
      if (words1.size === 0 || words2.length === 0)

      const overlapPercent = Math.round(
      );
      return {
        isWarning: overlapPercent >= 50,
    },
  );
  // 🎬 Step 3: 이전 씬 요약 메모이제이션 (툴팁용 - 안정적인 렌더링 보장)
    if (sceneHistory.length === 0) return null;
    const parts: string[] = [];
      parts.push(`장소: ${lastScene.settings.location}`);
      parts.push(`시간: ${lastScene.settings.time}`);
      parts.push(`상황: ${lastScene.settings.coreSituation}`);
      parts.push(`클리프행어: ${lastScene.cliffhanger}`);
  }, [sceneHistory]);
  // 🎬 V115.2: Director's Note - 새 인물 추가
    const trimmed = directorsNoteNewCharacter.trim();
      setCharacterInputChips((prev) => [...prev, trimmed]);
      console.log(`[🎬 V115.2] Director's Note: Added character "${trimmed}"`);
  }, [directorsNoteNewCharacter, characterInputChips]);
  // 🎬 V115.2: Director's Note - 인물 제거
    setCharacterInputChips((prev) => prev.filter((c) => c !== name));
  }, []);
  // 🎬 V325: Director's Note - AI 추천 (One-Click Flow: 모드 선택 즉시 실행)
    async (mode?: "deepen" | "progress" | "relocate" | "timeskip" | "event" | "perspective" | "conclude" | "finale") => {
      // 드롭다운 닫기 (메인 버튼 클릭 또는 모드 선택 시)
      // V620 DISABLED: 
      // V620 DISABLED:       const currentSceneCount = sceneHistory.length;
      // V620 DISABLED:       // 8씬 하드 제한: conclude/finale 외에는 진행 불가 + 모달 표시
      // V620 DISABLED:         setShowSceneLimitModal(true);
      // V620 DISABLED:       }
      // V620 DISABLED:       // 6-7씬 경고: 경고만 표시하고 계속 진행
      // V620 DISABLED:         toast({
      // V620 DISABLED:           description: t('callnask:sceneWarning.recommendConclude'),
      // V620 DISABLED:           duration: 4000,
      // V620 DISABLED: 
      // V620 DISABLED:       
      // V620 DISABLED:       if (currentSceneCount === 5 && !sceneLimitWarningShownRef.current) {
      // V620 DISABLED:         toast({
      // V620 DISABLED:           description: t('callnask:sceneWarning.prepareDesc'),
      // V620 DISABLED:           duration: 5000,
      // V620 DISABLED: 

      const targetMode = mode || sceneDevelopmentMode;
        setSceneDevelopmentMode(mode);


        // 🎬 V541: 슬라이딩 윈도우 컨텍스트 보호
        const previousScenesSummary = sceneHistory.map((scene, index) => {
          if (sceneHistory.length >= 9 && index < 3) {
              sceneNumber: scene.sceneNumber,
              // keyConflict, cliffhanger, settings 제외하여 토큰 절약
          }
          return {
            summary: scene.summary,
            cliffhanger: scene.cliffhanger,
          };

        const response = await fetch("/api/scenario/ai-recommend", {
          headers: {
            ...(guestToken ? { Authorization: `Bearer ${guestToken}` } : {}),
          body: JSON.stringify({
            characters: characterInputChips,
            currentContext: originalTopic,
            previousScenes: previousScenesSummary,
            currentSceneNumber: currentSceneNumber,
            developmentMode: targetMode,
            // 🎬 V540-Final: 성인향 여부 (토큰 로깅용)
            // 🌍 V560: 언어 코드 전달 - AI 자동 채우기 다국어 지원
          }),

        if (response.ok) {
            await response.json();
            ...prev,
            time: time || prev.time,
            plot: plot || prev.plot,
          }));
            coreSituation,
            location,
            worldview,

          // V651: AI가 {{CHAR_N}} 없이 실제 이름(영어/한글)을 사용한 경우 거부
            const hasPlaceholders = /\{\{CHAR_\d+\}\}/.test(title);
              setGeneratedTitle(title);
            } else {
              // 플레이스홀더 없으면 rawTitle null 유지 → 익명화 불가능 경고
          } else if (title && generatedTitle) {
          }
          // 🔧 V536.7: AI 채우기 후 모든 Director's Note textarea 높이 자동 조정
            const textareaIds = [
              "input-directors-worldview",
            ];
              const textarea = document.querySelector(
              ) as HTMLTextAreaElement;
                textarea.style.height = "auto";
              }

        } else {
            title: t("toast.aiFillFailed"),
            variant: "destructive",

      } catch (error) {
        toast({
          description: t("toast.aiFillErrorDesc"),
        });
      } finally {
      }
    [
      characterInputChips,
      originalTopic,
      toast,
      scenarioTargetTokens,
      sceneDevelopmentMode,
  );
  // 🎬 V115.2 + V117.0: Director's Note - 진행 (모드별 분기)
    // 🎬 V161.3 DEBUG: 함수 호출 확인 - 모든 관련 상태값 로깅
      directorsNoteMode,
      hasCoreSituation: !!directorsNoteFields.coreSituation.trim(),
      hasPlot: !!directorsNoteFields.plot.trim(),
      displayedMessagesLength: displayedMessages.length,
    });

    const isEdited = directorsNoteMode === "edit";
    loadingStartTimeRef.current = Date.now(); // 🚀 GA4: 씬 생성 시간 측정 시작
    // 🔍 V656: 스트리밍 판정 로그 - requestId 생성 및 START
    streamRequestIdRef.current = newStreamRequestId;
    // 🔍 V656: window 객체에 저장 (useSSE에서 접근용)
    (window as any).__streamStartTime = streamStartTimeRef.current;

    const initialExpectedTurns = 6;
    indicatorHideTriggeredRef.current = false;
    // 🎬 V641: Scene 2+ 로딩 오버레이에 올바른 Scene 번호 설정

    // 이렇게 해야 submitQuestion에서 생성되는 턴에 올바른 sceneGenre가 할당되고
    if (selectedGenre) {
      if (normalizedGenre) {
        console.log(
        );
    }

    if (
      sceneHistory.length > 0 &&
    ) {
      const previousCoreSituation = lastScene.settings?.coreSituation || "";
        previousCoreSituation,
      );
      if (isWarning) {
          `⚠️ 장면이 반복될 수 있습니다\n\n` +
            `전개를 조금 더 구체화해 보세요.\n\n` +
        );
          console.log(
          );
        }
          `[🎬 Step 3] Scene overlap warning - user proceeded anyway (${overlapPercent}% overlap)`,
      }

    if (directorsNoteMode === "edit" && focusedSceneIndex !== null) {
      if (!scene) {
        setShowDirectorsNote(false);
      }
      console.log(`[🎬 V117.0] Updating Scene ${scene.sceneNumber} settings`);
      // 🎬 V119.0: Scene 설정 업데이트 (worldview와 coreSituation 독립 관리)
        ...scene,
          time: directorsNoteFields.time || scene.settings.time,
          worldview: directorsNoteFields.worldview || scene.settings.worldview, // V119.0: 독립 필드
          coreSituation:
        },
      };
      // 🎬 V567.1: 새 팬픽에서 sceneHistory 인덱스가 부정확할 수 있으므로 포괄적 유효성 검사
      let endIdx = scene.messageEndIndex;
      console.log(`[🎬 V567.1] Original scene range: startIdx=${startIdx}, endIdx=${endIdx}, focusedSceneIndex=${focusedSceneIndex}, sceneHistory.length=${sceneHistory.length}`);
      // V567.1: startIdx 재계산 - 첫 번째 씬이 아닌데 startIdx가 0인 경우
        const prevScene = sceneHistory[focusedSceneIndex - 1];
          startIdx = prevScene.messageEndIndex;
        }

      if (focusedSceneIndex < sceneHistory.length - 1) {
        const nextScene = sceneHistory[focusedSceneIndex + 1];
          endIdx = nextScene.messageStartIndex;
        } else if (endIdx <= startIdx) {
          const marker = sceneBreakMarkers[focusedSceneIndex];
            endIdx = marker;
          } else {
            console.log(`[🎬 V567.1] endIdx fallback to displayedMessages.length: ${endIdx}`);
        }
        // 마지막 씬: displayedMessages.length 사용
        console.log(`[🎬 V567.1] Last scene endIdx: ${endIdx}`);

      if (endIdx <= startIdx) {
        // 첫 씬이면 0부터, 아니면 이전 씬 끝부터
          startIdx = 0;
        endIdx = displayedMessages.length;


      // 이렇게 해야 DB 삭제 중 useQuery refetch가 발생해도 메시지 동기화가 차단됨
      // 🎬 V572: 재생성 시작 시 sessionStartTimeRef를 10초 전으로 강제 리셋
      sessionStartTimeRef.current = Date.now() - 10000;
      console.log(
      );
      // 🎬 V119.1: 삭제할 메시지 ID 수집 (DB에서 삭제하기 위해)
      const messageIdsToDelete = messagesToDelete
        .filter((id): id is number => typeof id === "number" && id > 0);
      // 🎬 V119.1: DB에서 메시지 삭제
        try {
            `[🎬 V119.1] Deleting ${messageIdsToDelete.length} messages from DB:`,
          );
            `/api/embed/${embedCode}/messages/range`,
              method: "DELETE",
                "Content-Type": "application/json",
              },
            },

            const result = await response.json();
              `[🎬 V119.1] Successfully deleted ${result.deletedCount} messages from DB`,
          } else {
              "[🎬 V119.1] Failed to delete messages from DB:",
            );
        } catch (error) {
        }

      // 중간 Scene 재생성 시 후속 메시지를 분리하고, 재생성 완료 후 다시 붙임

        // 후속 Scene 메시지들 저장 (재생성 완료 후 다시 append)

        const subsequentScenes = sceneHistory
          .map((s) => ({
            // 원래 메시지 개수 저장 (인덱스 재계산에 사용)
          }));

          `[🎬 V119.0] Detached ${pendingSubsequentMessagesRef.current.length} subsequent messages, ${subsequentScenes.length} scenes`,
      } else {
        pendingSubsequentScenesRef.current = [];

      regenerationBackupRef.current = {
        scenes: [...sceneHistory],

      setDisplayedMessages((prev) => prev.slice(0, startIdx), "slice_7574");
      // 🎬 V119.0: Scene history 업데이트 - 재생성 대상 Scene만 리셋
      setSceneHistory((prev) => {
        // 현재 Scene 설정 업데이트 + messageEndIndex를 startIdx로 리셋
          ...updatedScene,
        };
        // 후속 Scene들 제거 (재생성 완료 시 다시 추가)
      });

      setShowDirectorsNote(false);
      setDirectorsNoteMode("new");
      // 🎬 V119.0: 재생성할 Scene 추적 (messageEndIndex 동기화용)
      setGeneratingSceneNumber(scene.sceneNumber); // 🎬 V552: 재생성 시 Scene 번호 고정

      // submitQuestion 내부의 isWaitingForResponse 가드에 의해 차단되는 것을 방지
      isWaitingForResponseRef.current = false;

      const regeneratePrompt =
        directorsNoteFields.plot.trim() ||
      toast({
          number: scene.sceneNumber,
        description: t("callnask:toast.sceneRegeneratingDesc"),

      console.log(`[🎬 V568] Calling submitQuestion for scene regeneration: "${regeneratePrompt.substring(0, 50)}..."`);
      return;

    const currentHash = getSettingsHash(
      directorsNoteFields.plot,
      directorsNoteFields.time,
    );
      lastScenarioSettingsHash !== "" &&

    setLastScenarioSettingsHash(currentHash);
    // 🎬 V119.0: scenarioFields에 Director's Note 필드 동기화 (worldview와 coreSituation 독립 관리)
      ...prev,
      location: directorsNoteFields.location || prev.location,
      worldview: directorsNoteFields.worldview || prev.worldview, // V119.0: 독립 필드
    }));
    // Case A: 설정 변경 -> 새로운 Scene 생성
      isSettingChanged ||
        (directorsNoteFields.coreSituation.trim() ||
    ) {
        `[🎬 V115.2] Director's Note: Scene change detected - creating Scene ${currentSceneNumber + 1}`,

      if (displayedMessages.length > 0) {
        const sceneBreakMessage: Message = {
          groupChatId: groupChatId || 0,
          senderName: "Scene Break",
          content: `--- Scene ${currentSceneNumber + 1} ---`,
          createdAt: new Date(),
          replyToId: null,
          reactions: null,

        const newSceneNumber = currentSceneNumber + 1;

        setCurrentSceneNumber(newSceneNumber);

        setSceneBreakMarkers((prev) => [...prev, currentTurnCount]);
          `[🎬 V162.8] Scene break marker added at turn ${currentTurnCount}`,

        const endingSceneNumber = currentSceneNumber;
          sceneBreakMarkers.length > 0
            : 0;
          endingSceneStartIndex,
        );
        if (endingSceneTurns.length > 0) {
            `[🎬 V550.0] Auto-summarizing Scene ${endingSceneNumber}: ${endingSceneTurns.length} turns`,

          (async () => {
              setIsGeneratingSceneSummary(true);
                speaker: t.speaker || "Narrator",
              }));
              const summaryResponse = await fetch("/api/scene/summarize", {
                headers: { "Content-Type": "application/json" },
                  sceneNumber: endingSceneNumber,
                  currentSettings: scenarioFields,
                  topic: originalTopic,
              });

                const summaryData = await summaryResponse.json();
                  `[🎬 V550.0] Scene ${endingSceneNumber} summary generated:`,
                );
                // sceneHistory에 요약 저장
                  prev.map((s) =>
                      ? {
                          summary: summaryData.summary || "",
                          cliffhanger: summaryData.cliffhanger || "",
                      : s,
                );
            } catch (err) {
                `[🎬 V550.0] Scene summary generation failed:`,
              );
              setIsGeneratingSceneSummary(false);
          })();
      }
      // Case B: 설정 유지 -> 대화 이어가기
        `[🎬 V115.2] Director's Note: No setting change - continuing current scene`,
    }
    // Director's Note 팝업 닫기

    // directorsNoteMode 상태보다 focusedSceneIndex가 더 신뢰할 수 있는 기준
    const isActuallyNewSceneMode = focusedSceneIndex === null; // 더 신뢰할 수 있는 기준
    // 🎬 V161.7: Director's Note 생성 시 라이브러리 보호 해제
    // 이렇게 해야 V161.7 가드가 새 메시지를 차단하지 않음
    console.log(
    );
    if (hasNewCoreSituation) {
      // 중복 출력 방지는 서버 측 V545.3/V545.4 프롬프트로 처리
        "[🎬 V546.1] Director's Note: Using coreSituation as prompt (echo prevention via V545.3)",
      submitQuestion(
        displayedMessages.length > 0,
    } else if (directorsNoteFields.plot.trim()) {
      console.log("[🎬 V161.2] Director's Note: Using plot as prompt");
        directorsNoteFields.plot.trim(),
      );
      // 새 Scene 모드인데 내용이 전혀 없으면 자동 프롬프트 생성
      console.log(
        autoPrompt,
      submitQuestion(autoPrompt, displayedMessages.length > 0);
      // Edit 모드에서 아무 내용도 없으면 아무것도 하지 않음
        "[🎬 V161.2] Directors Note: No action taken (edit mode with no content)",
    }
    characterInputChips,
    lastScenarioSettingsHash,
    displayedMessages.length,
    groupChatId,
    focusedSceneIndex,
    toast,
    selectedGenre,
    checkWordOverlap,
    // Note: submitQuestion is intentionally omitted - defined later in component

  // 🎬 V161.0: genre와 fanficOptions도 로드
    (sceneIndex: number) => {
      if (!scene) return;
      console.log(
        scene.settings,

      setDirectorsNoteMode("edit");
        coreSituation: scene.settings.coreSituation || "",
        location: scene.settings.location || "",
        worldview: scene.settings.worldview || "", // 🎬 V118.0

      if (scene.characters && scene.characters.length > 0) {
      }
      if (scene.genre) {
      }
        setFanficOptions(scene.fanficOptions);
      setShowDirectorsNote(true);
    [sceneHistory],

  const handleSceneNavClick = useCallback(
      const scene = sceneHistory[sceneIndex];

      const messageElement = document.querySelector(
      );
        messageElement.scrollIntoView({ behavior: "smooth", block: "center" });

      setFocusedSceneIndex(sceneIndex);
    },
  );
  // 🎬 V115.2 + V117.0: Director's Note 열 때 모드에 따른 초기화
  const handleOpenDirectorsNote = useCallback(() => {
    // 이전 시나리오 실행 후 남아있는 latch를 해제하여 "진행" 버튼 활성화
    setIsWaitingForResponse(false);
    console.log(
    );
    // 🚀 GA4: continue_click 추적 - Write Next 버튼 클릭
    const timeOnScene = Math.floor((Date.now() - sceneViewStartTimeRef.current) / 1000);
    aiSuggestUsedRef.current = false; // AI 제안 사용 여부 초기화
    if (focusedSceneIndex !== null && sceneHistory[focusedSceneIndex]) {
      const scene = sceneHistory[focusedSceneIndex];
      const fields = {
        time: scene.settings.time || "",
        plot: scene.settings.plot || "",
      };
      setInitialDirectorsNoteFields(fields); // 🎬 V131.0: 초기값 저장
      if (scene.genre) {
      }
        setFanficOptions(scene.fanficOptions);
    } else {
      setDirectorsNoteMode("new");

      const lastScene =
      setPreviousSceneSettings({
        worldview:
        plot: lastScene?.settings.plot || "",

      // 🎬 V544: 모든 필드를 비우고 placeholder로만 이전 값 참조
        coreSituation: "", // 비워둠 - placeholder로 이전 값 참조
        location: lastScene?.settings.location || scenarioFields.location,
        worldview: "", // 🎬 V544: 비워둠 - placeholder로 이전 값 참조
      setDirectorsNoteFields(fields);
      setSelectedDevelopmentMode(null); // 🎬 V544: 전개 방식 선택 초기화
      // 🎬 V161.0: 가장 최근 Scene의 genre와 fanficOptions 상속
        setSelectedGenre(lastScene.genre);
      if (lastScene?.fanficOptions) {
      }
    setShowDirectorsNote(true);

  const handleDirectorsNoteReset = useCallback(() => {
    console.log("[🎬 V131.0] Director's Note: Reset to initial values");

    if (!suggestedQuestion) return;
    trackHandClickShuffle(activeTab, suggestedQuestion.source); // 📊 Analytics v2
    setIsHandAnimating(true);

      suggestedQuestion.source === "PERSPECTIVES" &&
    ) {
      const cycleLimit = Math.min(
        HAND_ICON_QUESTION_LIMIT,
      const nextIdx = (currentIdx + 1) % cycleLimit;
        text: lastPerspectivesCache[nextIdx],
      });
    } else if (
      suggestedQuestion.source === "FALLBACK"
      if (provokerQueue.length > 0) {
          provokerQueue.length,
        );
        setProvokerIndex(nextIdx);
    }
    suggestedQuestion,
    provokerQueue,
    activeTab,

  const handleProvokerInsert = useCallback(() => {
    setTimeout(() => setIsHandAnimating(false), 300);
    // 질문 목록 팝업 열기
    console.log("[🎯 Step 16v2] Question list popup opened");

  const handleSelectQuestion = useCallback(
      questionText: string,
      nodeId?: string,
      trackHandClickInsert(
        questionText,
      );
      setShowQuestionList(false);
      if (isNodeQuestion && nodeId) {
        setMessageInput(questionText);
        setShowUnverifiedBadge(false);
        console.log(`[🎯 Step 16v2] Node question prepared: ${nodeId}`);
        // 일반 질문: 입력창에 삽입
        setShowUnverifiedBadge(true);
      }
      console.log(
      );
    [activeTab],

    null,
  const speakersLoadedRef = useRef(false);
  // 🛑 Step 86: 네비게이션 시 스트리밍 취소를 위한 AbortController Set
  const activeControllersRef = useRef<Set<AbortController>>(new Set());
  // 🛑 Step 122: "홈으로" 버튼 클릭 후 비동기 캐시 업데이트 방지

  const registerAbortController = () => {
    activeControllersRef.current.add(controller);
  };
  // 요청 완료 시 controller 제거
    activeControllersRef.current.delete(controller);

  const abortAllRequests = () => {
      `[🛑 ABORT ALL] Cancelling ${activeControllersRef.current.size} in-progress requests`,
    activeControllersRef.current.forEach((controller) => controller.abort());
  };
  // 🖱️ 스피커 칩 드래그 스크롤 (마우스 전용, 터치는 네이티브 스크롤 사용)
  const dragStateRef = useRef({
    hasDragged: false,
    scrollStartX: 0,

    const container = speakerChipsRef.current;

      isMouseDown: true,
      startX: e.clientX,
    };

    const state = dragStateRef.current;

    if (!container) return;
    const deltaX = state.startX - e.clientX;
    // 5px 이상 이동하면 드래그로 판단
      state.hasDragged = true;
    }

    setTimeout(() => {
      dragStateRef.current.hasDragged = false;
  };
  const handleSpeakerChipsMouseLeave = () => {
    dragStateRef.current.hasDragged = false;

  const [selectedNewsSection, setSelectedNewsSection] =

  const [showAllNews, setShowAllNews] = useState(false); // Toggle for viewing all news vs Today's Pick only

  const newsSectionRef = useRef<HTMLDivElement>(null);
    isMouseDown: false,
    startX: 0,
  });
  const handleNewsSectionMouseDown = (e: React.MouseEvent) => {
    if (!container) return;
    newsSectionDragRef.current = {
      hasDragged: false,
      scrollStartX: container.scrollLeft,
  };
  const handleNewsSectionMouseMove = (e: React.MouseEvent) => {
    if (!state.isMouseDown) return;
    const container = newsSectionRef.current;


      state.hasDragged = true;
    }

    setTimeout(() => {
      newsSectionDragRef.current.hasDragged = false;
  };
  const handleNewsSectionMouseLeave = () => {
    newsSectionDragRef.current.hasDragged = false;


  // handleGoHome과 달리 HOME 모드로 전환하지 않음 - 새 대화 시작 전 세션 정리용
  const resetSessionForNewQuestion = async (): Promise<void> => {
      "[🔄 Step 205] resetSessionForNewQuestion called - clearing session for new question",

    // 이전 groupChatId 저장 후 서버에 취소 요청
    if (watchStateRef.current === "running" || oldGroupChatId) {
        `[🔄 Step 205] Stopping Watch Mode for chat room isolation - oldGroupChatId=${oldGroupChatId}`,
      await stopWatchLoop({ groupChatIdToCancel: oldGroupChatId });
    setWatchState("idle");
    setWatchModeTurns([]);
    setCurrentTurnIndex(0);
    // 1. 진행 중인 요청 취소

    isResettingRef.current = true;
    // 3. 세션 epoch 증가 + 새 세션 ID + 시작 시간 생성
    const newStartTime = Date.now();
    setChatSessionId(newSessionId);
    setSessionStartTime(newStartTime);
    console.log(
    );
    // 4. 클라이언트 상태 즉시 초기화
    messageQueueRef.current = [];
    isProcessingQueueRef.current = false;
    setIsWaitingForResponse(false);
    setLoadingPerspectives(false);
    setSpeakerChips([]);
    // 캐릭터 색상 캐시도 초기화
      (key) => delete characterColorCache[key],
    colorIndex = 0;
    setCurrentDeepDiveQuestions(null);
    // 🎯 Step 225: 초기 대화 요약 초기화
    // 🎯 V10.1: anchorTeaser 및 sourcesCatalog 초기화
    setSourcesCatalog([]);
    // 메시지 처리 기록 초기화
    // snapshot 복원 기록 초기화

    queryClient.cancelQueries({
    });
    queryClient.cancelQueries({ queryKey: ["embed", embedCode, "messages"] });
      queryKey: [`/api/embed/${embedCode}/messages`],


    queryClient.setQueryData(
      [],

    try {
      console.log("[🔄 Step 205] Reset mutation completed successfully");
      console.error("[🔄 Step 205] Reset mutation failed:", error);
      // 8. 리셋 플래그 해제 (mutation 완료 후)
    }

  // V144.0: preserveGenre 매개변수 추가 - 수동 홈 이동 시에만 장르 유지
  const handleGoHome = (options?: {
    resetEditingId?: boolean;
    const { preserveGenre = false, resetEditingId = true } = options || {};
    console.log(`[🏠 Step 123+V144.0] handleGoHome called - switching to HOME mode (preserveGenre=${preserveGenre})`);
    console.log(`[🐛 V589 DEBUG] Current state: displayedMessages.length=${displayedMessages.length}, sceneHistory.length=${sceneHistory.length}`);
    // 이전 groupChatId 저장 후 서버에 취소 요청
    if (watchStateRef.current === "running" || oldGroupChatId) {
        `[🏠 Step 123] Stopping Watch Mode for chat room isolation - oldGroupChatId=${oldGroupChatId}`,
      stopWatchLoop({ groupChatIdToCancel: oldGroupChatId });
    setWatchState("idle");
    setWatchModeTurns([]);
    setCurrentTurnIndex(0);
    // 🎬 V126.1 + V144.0: 시나리오 설정 리셋
    // V144.0: preserveGenre가 true일 때만 장르 유지 (수동 홈 이동)
    if (!preserveGenre) {
      // 📖 V520.17: 시나리오 완전 리셋 시 ref도 초기화 (새 시나리오 시작 대비)
      console.log(
      );
    setMessageInput("");
      title: "",
      location: "",
      plot: "",
    });
    // V648: Reset AI-generated title when going back home
    setScenarioTargetTurns(12);
    setSceneHistory([]);
    // 🎬 V541: 새 세션 시작 시 5씬 경고 ref 리셋
    setSceneBreakMarkers([]); // 🎬 V559.2: 씬 구분 마커도 초기화
    setFanficOptions({}); // V144.0: fanfic 옵션은 항상 리셋
    // 새 시나리오 시작 시에는 초기화, 보관함에서 불러오기 전 등에서는 유지
      setEditingFanficId(null);
    }
      `[🏠 V126.1+V144.0+V534.2] Scenario settings reset - characters, input, fields, turns, fanficOptions (genre preserved=${preserveGenre}, resetEditingId=${resetEditingId})`,

    setViewMode("HOME");
    abortAllRequests();
    isResettingRef.current = true;
    // 4. 🔑 Step 126: 세션 epoch 증가 + 새 세션 ID + 시작 시간 생성
    // - 새 chatSessionId로 캐시 키 분리 (이전 대화방 메시지와 완전 분리)
    sessionEpochRef.current += 1;
    const newSessionId = `chat_${newStartTime}_${Math.random().toString(36).slice(2, 9)}`;
    chatSessionIdRef.current = newSessionId;
    sessionStartTimeRef.current = newStartTime;
      `[🔑 Step 126] New session: epoch=${sessionEpochRef.current}, id=${newSessionId}, startTime=${newStartTime}`,

    setDisplayedMessages([]);
    queuedIdsRef.current.clear();
    lastDisplayedIdRef.current = 0;
    isWaitingForResponseRef.current = false;
    setExpandingSpeaker(null);
    speakersLoadedRef.current = false;
    Object.keys(characterColorCache).forEach(
    );
    // 🎯 Step 152+153+155: 추천 질문 및 검색 결과 없음 플래그 초기화
    setHasNoSearchResults(false);
    setObjectiveSummary(null);
    setAnchorTeaser(null);
    setIsSimulation(false);
    lastProcessedMessagesRef.current = "";
    lastSnapshotRestoredRef.current = null;
    // 6. 🔥 Step 126: 이전 세션 쿼리 취소 + 캐시 삭제
    queryClient.cancelQueries({
    });
    queryClient.cancelQueries({ queryKey: ["embed", embedCode, "messages"] });
      queryKey: [`/api/embed/${embedCode}/messages`],


    // DELETE가 완료되기 전에 새 쿼리가 시작되더라도 빈 배열이 표시됨
    queryClient.setQueryData(newQueryKey, []);

    resetChatMutation.mutate({ showToast: false });

  // 서버가 EMBED_GROUPCHAT_MISMATCH를 반환하면 세션 갱신 후 1회 재시도, 실패 시 홈으로 이동
  const handle409SessionMismatch = async (errorData: {
    mismatchType?: string;
  }) => {
      `[🚨 V62.1 BLOCK E] 409 EMBED_GROUPCHAT_MISMATCH detected - mismatchType=${errorData.mismatchType}, traceId=${errorData.traceId}, retryCount=${retry409CountRef.current}`,

    if (retry409CountRef.current < 1) {
      console.log(
      );
      try {
        await resetChatMutation.mutateAsync({ showToast: false });
          `[✅ V62.1 BLOCK E] Session refresh successful - retry will happen automatically via React Query`,
        // React Query가 자동으로 메시지를 다시 가져옴
      } catch (refreshError) {
          `[❌ V62.1 BLOCK E] Session refresh failed:`,
        );
    }
    // 재시도 실패 또는 최대 횟수 초과: 홈으로 이동

    toast({
      description: t("toast.sessionExpiredDesc"),
    });

    handleGoHome();
      `[🛡️ V62.1 BLOCK E] Recovery complete via handleGoHome after max retries`,
  };
  // 🎬 V94.0 + V132.1 + V133.7: Director Mode - 편집 모드 진입
  // V133.7: 진입 전 각 메시지 버블의 높이를 캡처하여 textarea 높이에 적용
    if (displayedMessages.length === 0 && watchModeTurns.length === 0) {
        title: t("toast.noMessagesToEdit"),
        variant: "destructive",

    }
    // 🎬 V133.7: 진입 전 모든 메시지 버블의 높이 캡처

    displayedMessages.forEach((msg) => {
      if (bubbleEl) {
      }

    // Watch Mode 턴의 버블 높이 캡처 (음수 ID 사용)
      const watchMessageId = -(idx + 1000);
        `[data-bubble-id="${watchMessageId}"]`,
      if (bubbleEl) {
      }

    setBubbleHeightsSnapshot(heights);
      "[🎬 V133.7] Captured bubble heights:",
    );
    setOriginalMessagesSnapshot([...displayedMessages]);
    setOriginalWatchTurnsSnapshot([...watchModeTurns]);
    editStartTimeRef.current = Date.now(); // 🚀 GA4: 편집 시작 시간 추적
    console.log(
      displayedMessages.length,
    );

  // V132.1: Watch Mode 스냅샷 복원 추가
    setDirectorEditedMessages({});
    setCascadeDialog(null);
    if (originalWatchTurnsSnapshot.length > 0) {
      setWatchModeTurns([...originalWatchTurnsSnapshot]);
    console.log(
      originalWatchTurnsSnapshot.length,
  }, [originalWatchTurnsSnapshot]);
  // 🎬 V542: 저장 로직 헬퍼 함수 - 저장 성공 시 fanficId 반환, 실패 시 null
  const doSaveAndGetId = useCallback(
      if ((!selectedGenre || !isCreativeGenreFE(selectedGenre)) && !isCreativeGenreFE(activeScenarioGenreRef.current)) { // 🐛 V590.4
          toast({
            description: t("toast.creativeGenreOnlyDesc"),
          });
        }
      }
      // 🎬 V160.14: 저장 시 렌더링 색상 항상 보존 (원본 화자 이름으로 캐시 조회 -> 이름 변경 시에도 색상 유지)
        watchModeTurns.length > 0
              const watchMessageId = -(idx + 1000);
              const speakerLabel = edited?.senderName ?? t.speakerLabel;
              const originalCachedColor =
              const renamedCachedColor = scenarioPastelColorCache[speakerLabel];
              return {
                content: edited?.content ?? t.text,
                textColor: edited?.textColor ?? cachedColor?.primary,
                position: edited?.position,
                sceneGenre: t.sceneGenre,
            })
              const edited = directorEditedMessages[m.id];
              const originalLabel = m.senderName ?? "화자";
                scenarioPastelColorCache[originalLabel];
              const cachedColor = originalCachedColor || renamedCachedColor;
                speaker: speakerLabel,
                rawContent: m.content, // 🛡️ V520.22: 원본 V520 패턴 보존
                narrationColor: edited?.narrationColor,
                // 📖 V520.17: ref 우선 (Scene 전환 후에도 유지)
                  activeScenarioGenreRef.current ||
                  undefined,
            });

        if (showToast) {
            title: t("toast.noContentToSave"),
            variant: "destructive",

        return null;

      const previewText = turnsToSave
        .map((t) => t.content)
        .slice(0, 100);
      // V648.1: 제목 정책 - rawTitle(generatedTitle) 기반 제목 결정
      
      let officialTitle = "";
        officialTitle = generatedTitle;
          officialTitle = officialTitle.replace(new RegExp(`\\{\\{CHAR_${idx + 1}\\}\\}`, 'g'), char);
        // 🛡️ V650.2: AI가 {{CHAR_N}} 대신 {{캐릭터명}}을 출력한 경우 방어
      }
      // V648.1: autoTitle 결정 - rawTitle 있으면 officialTitle, 없으면 fallback
      const saveMode = generatedTitle ? 'normal' : 'fallback';
      
      
      if (!generatedTitle) {
        toast({
          description: "이 제목은 익명화가 보장되지 않을 수 있어요. 공유하면 제목이 그대로 보일 수 있습니다.",
          duration: 5000,
      }
      const now = Date.now();
      // V160.6: sceneHistory를 SavedSceneEntry[] 형식으로 변환하여 저장
      const savedSceneHistory: SavedSceneEntry[] =
          ? sceneHistory.map((s) => ({
              sceneNumber: s.sceneNumber,
              keyConflict: s.keyConflict || "",
              cliffhanger: s.cliffhanger || "",
                time: s.settings?.time || "",
                worldview: s.settings?.worldview || "",
                coreSituation: s.settings?.coreSituation || "",
              characters: [...(s.characters || [])],
              messageEndIndex: s.messageEndIndex ?? turnsToSave.length, // undefined일 때만 기본값
          : [
                id: `scene_${now}_1`,
                summary: "",
                characterRelations: "",
                settings: {
                  location: scenarioFields.location || "",
                  plot: scenarioFields.plot || "",
                },
                messageStartIndex: 0,
              },

      const speakerColorsToSave: Record<
        { primary: string; light: string; border: string }
      for (const [speaker, color] of Object.entries(scenarioPastelColorCache)) {
      }
      // V648.1: 익명화 비활성화 경고 - rawTitle 없으면 공유 시 익명화 불가
        console.warn("[⚠️ V648.1] Saving without rawTitle - anonymization will be disabled for this story");
          title: "익명화 비활성화",
          variant: "default",
        });
      
        id: editingFanficId || `fanfic_${now}`,
        rawTitle: generatedTitle || undefined, // V648: Title with {{CHAR_N}} placeholders for SharePage
        previewText,
        genre: selectedGenre,
        scenarioFields: {
          time: scenarioFields.time || "",
          worldview: scenarioFields.worldview || "",
          coreSituation: scenarioFields.coreSituation || "",
        targetTokens: scenarioTargetTokens, // V265.0: 토큰 기반
        sceneCount: sceneHistory.length || 1, // V160.2: 씬 수
        speakerColors: speakerColorsToSave, // 🎬 V160.10: 화자별 색상 매핑 저장
        storyLanguage:
        createdAt: editingFanficId
              ?.createdAt || now
        updatedAt: now,

      if (success) {
        setScenarioFields(prev => ({ ...prev, title: autoTitle }));
        setSavedFanficsList(getSavedFanfics()); // V160.4: 목록 즉시 갱신
          toast({
            description: t("toast.saveSuccessDesc", { title: autoTitle }),

        return newFanfic.id;
        if (showToast) {
            title: t("toast.saveFailed"),
            variant: "destructive",

        return null;
    },
      selectedGenre,
      displayedMessages,
      characterInputChips,
      scenarioTargetTokens,
      saveFanfic,
      toast,
      sceneHistory,
      scenarioPastelColorCache,
  );
  // 🎬 V160.0: 팬픽 저장 핸들러 (doSaveAndGetId 래퍼)
    doSaveAndGetId(true); // 토스트 표시 포함

  const handleLoadFanfic = useCallback(
      // 🛡️ V520.25: 보관함 로드 시 watchTurnsRef를 먼저 리셋 - 첫 번째 항목도 새로운 turns로 구성되도록
      // 해결: 먼저 빈 배열로 리셋하여 React가 새로운 상태를 인식하도록 함
      setWatchModeTurns([]);

      isLoadingFromArchiveRef.current = true;
        "[📖 V537.4] Archive load started - protecting restored data from Step126 reset",

      // V520 Visual Narrative는 창작 장르가 필요하므로 레거시 팬픽도 렌더링되도록 보장
        fanfic.genre && fanfic.genre.trim() ? fanfic.genre : "other";
      // 🛡️ V520.23: 레거시 데이터 마이그레이션 - rawContent가 없는 turns에 content를 복사
      // V557: fanfic.turns 직접 수정 금지 - hydratedFanfic 생성 후 수정
      if (fanfic.turns && fanfic.turns.length > 0) {
        needsMigration = fanfic.turns.some(turn => !turn.rawContent && turn.content);
          // V520.24: V520 패턴 유무 확인 - 패턴이 없으면 경고 로그
          if (v520PatternCheck) {
          } else {
          }
          // (stale fanfic 객체 저장 방지)
      }
      // 옵션 복원
      // 📖 V535.2: activeScenarioGenreRef도 동기화 - V520 Visual Narrative 렌더링을 위한 필수 조건
      // 레거시 팬픽(turn.sceneGenre 없음)에서 V520 스타일링이 적용되도록 ref 업데이트
      console.log(
        normalizedGenre,
        fanfic.genre,
      );
      // 🌐 V545: 스토리 언어 복원 - 씬 추가 시 원본 언어로 생성되도록
        setStoryLanguage(fanfic.storyLanguage);
          "[🌐 V545] storyLanguage restored from archive:",
        );
        // 🌐 V545.1: 레거시 팬픽 - 기존 콘텐츠에서 언어 감지
          .slice(0, 3)
          .join(" ")
        // 한글 문자 비율로 언어 판별 (한글 5% 이상이면 한국어)
          sampleText.match(/[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/g) || []
        const totalChars = sampleText.replace(/\s/g, "").length || 1;
        const detectedLanguage = koreanRatio > 0.05 ? "ko" : "en";
        console.log(
          detectedLanguage,
          koreanRatio.toFixed(2),
        );

      setFanficOptions(fanfic.fanficOptions);
      setScenarioTargetTokens(
          (fanfic.targetTurns ? fanfic.targetTurns * 300 : 4000),
      // V557 Comprehensive Fix: hydratedFanfic 생성 및 모든 참조에서 사용
      const loadedTitle = fanfic.title || fanfic.scenarioFields?.title || "";
      
      // Deep copy turns array to prevent mutation from affecting original fanfic
        ...fanfic,
        scenarioFields: { ...fanfic.scenarioFields, title: loadedTitle },
        characters: fanfic.characters ? [...fanfic.characters] : [],
      
      if (needsMigration && hydratedFanfic.turns.length > 0) {
          if (!turn.rawContent && turn.content) {
          }
        console.log("[🛡️ V520.23] Legacy migration applied to hydratedFanfic.turns");
      
      const updatedFanficsForLoad = currentFanfics.map(f => 
      );
      setSavedFanficsList(updatedFanficsForLoad);
      
        time: hydratedFanfic.scenarioFields.time,
        worldview: hydratedFanfic.scenarioFields.worldview,
        coreSituation: hydratedFanfic.scenarioFields.coreSituation,
      });

      // 기존 캐시 비우기 (새 팬픽 로드 시 이전 색상 제거)
        delete scenarioPastelColorCache[key];
      scenarioPastelColorIndex = 0;
      // 저장된 색상 매핑 복원 (있으면)
        hydratedFanfic.speakerColors &&
      ) {
          scenarioPastelColorCache[speaker] = { ...color };
        scenarioPastelColorIndex = Object.keys(hydratedFanfic.speakerColors).length;
          "[🎬 V160.10] Restored speakerColors:",
        );
        // 🎬 V160.10: 레거시 호환 - turns에서 unique speaker 순서로 색상 캐시 재구축
        const uniqueSpeakersInOrder: string[] = [];
          for (const turn of hydratedFanfic.turns) {
              uniqueSpeakersInOrder.push(turn.speaker);
          }
        // turns에 화자가 없으면 characters 사용
          uniqueSpeakersInOrder.length > 0
            : hydratedFanfic.characters;
          const color =
          scenarioPastelColorCache[speaker] = color;

        console.log(
          speakersToInit,
      }
      // 🎬 V160.10: directorEditedMessages 클리어 후 턴별 스타일 복원
        number,
          content?: string;
          position?: "left" | "right";
          narrationColor?: string;
      > = {};
      // V160.4: 턴 배열 직접 복원 - WatchModeTurn 타입에 맞게 변환
      // - 저장된 textColor가 있으면 사용
      const restoredTurns =
          ? hydratedFanfic.turns.map((t, idx) => {
              // 🎬 V160.15: 저장된 textColor 우선, 없으면 캐시에서 조회 (레거시 호환)
              const resolvedTextColor = t.textColor || cachedColor;
              if (resolvedTextColor || t.narrationColor || t.position) {
                  textColor: resolvedTextColor,
                  position: t.position,
              }
                turnIndex: idx,
                speakerLabel: t.speaker,
                rawContent: t.rawContent || t.content, // 🛡️ V520.22: 원본 V520 패턴 복원
                speakerPosition: t.position,
                sceneGenre:
              };
          : []; // 레거시 호환: turns가 없으면 빈 배열
      // directorEditedMessages 설정 (스타일 복원)
        setDirectorEditedMessages(restoredDirectorEdits);
          "[🎬 V160.10] Restored directorEdits:",
        );
        setDirectorEditedMessages({});

      setWatchModeTurns(restoredTurns);
      // 🎬 V160.9: displayedMessages 복원 - Scene 전환 감지용 (UI 렌더링은 watchModeTurns 우선)
      // agentId를 non-null로 설정하여 AI 턴으로 인식되게 함 (scene 카운팅용)
        (t, idx) =>
            id: -(idx + 2000), // 임시 음수 ID
            senderId: -(idx + 2000),
            createdAt: new Date(fanfic.updatedAt || Date.now()).toISOString(),
            agentId: -1, // 🎬 V160.9: AI 턴으로 카운트되도록 non-null 값 설정
      );

      if (fanfic.sceneHistory && fanfic.sceneHistory.length > 0) {
        const sceneCount = fanfic.sceneHistory.length;
        // sceneBreakMarkers 복원 또는 파생

          // 저장된 마커 사용 (유효한 값만)
            (m) => m <= actualTurnCount,
        } else if (sceneCount > 1) {
          // 저장된 sceneHistory에서 마커 파생 (각 Scene의 messageEndIndex, 마지막 제외)
          loadedMarkers = fanfic.sceneHistory.slice(0, -1).map((scene, idx) => {
            const rawEnd = scene.messageEndIndex;
            return Math.min(correctedEnd, actualTurnCount);

            `[🎬 V162.14] Legacy migration: derived markers from sceneHistory`,
        } else {
          loadedMarkers = [];

        const rebuiltHistory = fanfic.sceneHistory.map((scene, idx) => {
          const endIndex =

            ...scene,
            messageEndIndex: Math.min(endIndex, actualTurnCount),
        });

        const lastSceneNumber =
        setCurrentSceneNumber(lastSceneNumber);
        console.log(
        );
        // 레거시 호환: sceneHistory가 없으면 단일 Scene 1 생성
          id: `scene_${Date.now()}_1`,
          summary: "",
          characterRelations: "",
          settings: {
            location: fanfic.scenarioFields.location || "",
            plot: fanfic.scenarioFields.plot || "",
          },
          messageStartIndex: 0,
        };
      sceneViewStartTimeRef.current = Date.now(); // 🚀 GA4: 씬 시작 시간 리셋
        // 🎬 V162.8: 단일 Scene이면 break marker 없음
      }
      setEditingFanficId(hydratedFanfic.id);
      // V160.4: 저장된 콘텐츠 불러오기 시 unsaved 상태 리셋
      lastSavedContentCountRef.current = restoredTurns.length;
      // 🎬 V161.9: Scene 전환 팝업 관련 코드 삭제됨
      setIsGeneratingSceneSummary(false);
      // 🎬 V160.9: 불러오기 후 Scene 전환 트리거 방지 - 로드된 메시지 수 기록

        title: t("toast.loadSuccess"),
      });
      console.log(
        hydratedFanfic.id,
        restoredTurns.length,
        loadedDisplayedMessagesLengthRef.current,

      // setTimeout을 사용하여 모든 상태 업데이트가 처리된 후 플래그 해제
      setTimeout(() => {
        console.log(
        );
    },
  );
  // 🎬 V160.0: 팬픽 삭제 핸들러
    (id: string, title: string) => {
        deleteFanfic(id);
          setEditingFanficId(null);
        toast({
          description: t("callnask:toast.deleteSuccessDesc", { title }),

    },
  );
  // 🔒 V260: 공유 상태 토글 핸들러
    async (fanficId: string, shareId: string, isPublic: boolean) => {
        // V2 키 우선, 레거시 키 폴백
          localStorage.getItem("summon_author_uuid_v2") ||
        if (!authorUuid) {
            title: t("callnask:toast.error"),
            variant: "destructive",

        }
        const response = await fetch(`/api/share/${shareId}/toggle-public`, {
          headers: { "Content-Type": "application/json" },
        });

          throw new Error("공유 상태 변경 실패");

        const updated = getSavedFanfics().map((f) =>
        );
        setSavedFanficsList(updated);
        toast({
            ? t("callnask:toast.publicToggle")
          description: isPublic
            : t("callnask:toast.privateToggleDesc"),

        console.error("[V260] Toggle public failed:", error);
          title: t("callnask:toast.error"),
          variant: "destructive",

    },
  );
  // 🔄 V534.3: 공유되지 않은 팬픽 자동 공유 생성 핸들러
    async (fanfic: SavedFanfic) => {
        const authorUuid =
          localStorage.getItem("summon_author_uuid") ||

        // 🛡️ V520.22: rawContent 우선 사용 (V520 패턴 [이름] "대사" 보존)
          id: idx,
          senderName: turn.speaker,
        }));
        const response = await fetch("/api/share", {
          headers: { "Content-Type": "application/json" },
            // V557: scenarioFields.title 우선 사용 (캐릭터+장르 패턴 수정된 값)
            rawTitle: fanfic.rawTitle, // V648: Title with {{CHAR_N}} placeholders for SharePage
            messages,
            metadata: {
              scenarioFields: fanfic.scenarioFields,
              totalTurns: fanfic.totalTurns || fanfic.turns.length,
            createdBy: "guest",
          }),

        if (!response.ok) {
        }
        const data = await response.json();

        const updated = getSavedFanfics().map((f) =>
            ? { ...f, shareId: newShareId, isPublic: true }
        );
        setSavedFanficsList(updated);

      } catch (error) {
        toast({
          description: t("callnask:toast.shareFailedDesc"),
        });
        return null;
    },
  );
  // 🛡️ V537 + V542: 공유 실행 함수 (익명화 포함)
  const executeShare = useCallback(
      messages: any[],
      characterMetadata: CharacterMetadata[] | null,
    ) => {
        const isAnonymized =

        const genreLabelsByLang: Record<string, Record<string, string>> = {
            romance: "로맨스",
            regression: "회귀",
            school: "학원물",
            comedy: "코미디",
          },
            romance: "Romance",
            regression: "Regression",
            school: "School",
            comedy: "Comedy",
          },
            romance: "ロマンス",
            regression: "回帰",
            school: "学園",
            comedy: "コメディ",
          },
            romance: "浪漫",
            regression: "回归",
            school: "校园",
            comedy: "喜剧",
          },
            romance: "Romance",
            regression: "Regresión",
            school: "Escuela",
            comedy: "Comedia",
          },
            romance: "Romance",
            regression: "Regressão",
            school: "Escola",
            comedy: "Comédia",
          },
            romance: "โรแมนติก",
            regression: "ย้อนเวลา",
            school: "โรงเรียน",
            comedy: "ตลก",
          },
            romance: "रोमांस",
            regression: "प्रतिगमन",
            school: "स्कूल",
            comedy: "कॉमेडी",
          },
            romance: "Романтика",
            regression: "Регрессия",
            school: "Школа",
            comedy: "Комедия",
          },
        const countryToLang: Record<string, string> = {
          us: "en",
          cn: "zh",
          es: "es",
          pt: "pt",
          th: "th",
          ru: "ru",
        };
          countryToLang[selectedCountry?.toLowerCase() || ""] || "ko";
          genreLabelsByLang[derivedLang] || genreLabelsByLang["ko"];
          ? genreLabelMap[selectedGenre] || genreLabelMap["fanfic"] || "팬픽"
        // 🎬 V648.1: 공유 시 자동 title 생성 제거 - 제목 필수
        if (!shareTitle) {
          toast({
            description: "제목이 없어 공유할 수 없습니다. 먼저 콘텐츠를 생성해주세요.",
            duration: 4000,
          setShowShareModal(false);
        }
        // V648.1: rawTitle 없으면 익명화 비활성화 - 로그만 남기고 진행 (사용자는 이미 경고받음)
          console.log("[SHARE] rawTitle_absent=true anonymization=disabled");

          method: "POST",
          body: JSON.stringify({
            groupChatId: groupChatId,
            rawTitle: generatedTitle || undefined, // V648.1: If null, anonymization disabled
            messages: messages,
            metadata: {
              watchMode: !!watchModeScript,
              genre: selectedGenre || undefined,
              scenarioContext: selectedGenre
                    time: scenarioFields.time,
                    worldview: scenarioFields.worldview,
                    // 🛡️ V537: 익명화된 경우 원본 캐릭터 이름 제외, 메타데이터 라벨만 포함
                      isAnonymized && characterMetadata
                            `{{${c.charKey}}} (${c.ageGroup || ""} ${c.gender || ""} ${c.occupation || ""})`.trim(),
                        : characterInputChips,
                  }
            },
            authorId: ensureAuthorUuid(),
            isAnonymized,
            characterMetadata: characterMetadata || undefined,
        });


          const fullShareUrl = `${window.location.origin}${data.shareUrl}`;
          // V542: overrideFanficId가 있으면 우선 사용 (자동 저장 직후 공유 시)
          if (fanficIdToUpdate && data.shareId) {
            const fanficIndex = existing.findIndex(
            );
              existing[fanficIndex] = {
                shareId: data.shareId,
              };
                FANFIC_STORAGE_KEY,
              );
            }

          
          return data.shareId;
          throw new Error(data.message || "Share link creation failed");
      } catch (error: any) {
        const shareLang = SHARE_LANG_MAP[selectedCountry] || "en";
          SHARE_TOAST_TRANSLATIONS[shareLang] || SHARE_TOAST_TRANSLATIONS["en"];
          title: shareT.failTitle,
          variant: "destructive",

    },
      embedCode,
      messageInput,
      isDirectorMode,
      selectedGenre,
      characterInputChips,
      guestToken,
      getSavedFanfics,
      toast,
    activePreset, // V600: 프리셋 필드 제외를 위해 추가
  );
  // 🛡️ V537 + V542 + V541: 익명화 애니메이션 완료 핸들러 -> SafeShareModal 열기
    setShowAnonymizationAnimation(false);
    // V541: 익명화 완료 후 항상 SafeShareModal 열기 (법적 동의 UI)
    if (safeShareFanfic || pendingShareData) {
    }
  
  useEffect(() => {
      const lastMsg = displayedMessages[displayedMessages.length - 1];
      
        console.log("[🛡️ V649] pendingShare resolved - triggering share after 300ms");
          setPendingShare(false);
          if (pendingShareTriggerRef.current) {
            pendingShareTriggerRef.current = null;
        }, 300);
      }
  }, [pendingShare, isWaitingForResponse, displayedMessages]);
  // 🔗 V260: URL 복사 핸들러
    async (shareId: string) => {
        const fullUrl = `${window.location.origin}/share/${shareId}`;
        toast({
          description: fullUrl,

        console.error("[V260] Copy URL failed:", error);
          title: t("callnask:toast.copyFailed"),
          variant: "destructive",

    },
  );
  // ❤️ V534: 현재 편집 중인 팬픽 좋아요 핸들러
    useState<number>(0);

  const currentEditingFanfic = useMemo(() => {
    return savedFanficsList.find((f) => f.id === editingFanficId) || null;

  useEffect(() => {
      setCurrentFanficLikeCount(currentEditingFanfic.likeCount || 0);
      setCurrentFanficLikeCount(0);
  }, [currentEditingFanfic]);
  const handleLikeFanfic = useCallback(async () => {
      toast({
        description: "공유된 작품만 좋아요할 수 있습니다.",
      });
      return;

    try {
      const response = await fetch(
        {
          headers: { "Content-Type": "application/json" },
        },

        const errorData = await response.json().catch(() => ({}));
      }
      const data = await response.json();
      // API returns: { success: true, isLiked: boolean, likeCount: number }
      if (data.success) {
        setCurrentFanficLikeCount(newLikeCount);
        // 로컬 스토리지 업데이트 (자가좋아요가 아닌 경우에만)
          const updated = getSavedFanfics().map((f) =>
          );
          setSavedFanficsList(updated);
          toast({
            description: data.isLiked
              : "좋아요를 취소했습니다.",

          toast({
            description: "본인의 작품은 좋아요가 집계되지 않습니다.",

      } else {
      }
      console.error("[V534] Like fanfic failed:", error);
        title: t("callnask:toast.error"),
        variant: "destructive",

      setIsLiking(false);
  }, [
    editingFanficId,
    getSavedFanfics,
    t,

  const saveDirectorEdits = useCallback(async () => {
    if (allEditCount === 0) {
      return;

      // 🎬 V122.1: props로 전달된 guestToken 사용 (localStorage 아님!)
        throw new Error("Guest token not found");

      const currentGroupChatId = groupChatIdRef.current;
        console.warn(
        );

      // 음수 ID는 DB에 실재하지 않으므로 서버 전송에서 제외
      const dbEdits: Record<
        {
          senderName?: string;
          deleted?: boolean;
          narrationColor?: string; // 📖 V136.14: 웹소설 포맷 지문 색상
        }
      const watchModeEditCount = { skipped: 0 };
      for (const [idStr, edit] of Object.entries(directorEditedMessages)) {
        if (id >= 0) {
          // 🎬 V134.1: Verdict 메시지의 경우 senderName이 없으면 원본에서 추출하여 포함
          let enrichedEdit = { ...edit };
          if (!edit.senderName && originalMsg) {
            if (!originalMsg.senderName) {
                originalMsg.content || "",
              if (verdictName) {
                console.log(
                );
            }

          // 우선순위: 1) 현재 장르가 창작 장르 2) 기존 메시지에 webNovelFormat 플래그가 있는 경우 보존
          const isWebNovelGenre =
          const existingWebNovelFormat = (originalMsg?.metadata as any)
          if (isWebNovelGenre || existingWebNovelFormat === true) {
          }
        } else {
          watchModeEditCount.skipped++;
            `[🎬 V122.0] Skipping Watch Mode message ID=${id} (not in DB)`,
        }

      console.log(
      );
      // DB에 저장할 편집이 있는 경우에만 서버 호출
        const response = await fetch(
          {
            headers: {
              Authorization: `Bearer ${guestToken}`,
            body: JSON.stringify({
              groupChatId: currentGroupChatId,
          },

          const errorData = await response.json().catch(() => ({}));
        }
        const result = await response.json();
      }
      // 🎬 V133.3: 로컬 상태 업데이트 - 공유 헬퍼 함수 사용
      setDisplayedMessages((prev) => {
          .map((msg) => {
            if (!edit) return msg;

            const existingPosition = (msg as any).metadata?.speakerPosition;
            const computedPosition =

            // 편집 시 senderName이 명시적으로 설정되지 않았으면 원본 캐릭터 이름 보존
            let preservedAgentName = edit.senderName ?? msg.agentName;
            // senderName이 여전히 null이면 원본 내용에서 캐릭터 이름 추출하여 보존
              const originalVerdictName = extractCharacterNameFromMessage(
              );
                preservedSenderName = originalVerdictName;
              }

              ...msg,
              senderName: preservedSenderName,
              metadata: {
                speakerPosition: computedPosition,
                narrationColor:
                // 📖 V136.11: webNovelFormat 플래그 보존/설정 - 장르 또는 기존 플래그 기준
                webNovelFormat:
                    isCreativeGenreFE(selectedGenre.toLowerCase())) ||
                    ? true
              },
          })
        return updated;

      // 🎬 V133.0: Watch Mode 턴 업데이트 - 편집된 턴의 현재 위치를 명시적으로 저장
      // 🎬 V134.1: speakerLabel 보존 - 편집 후에도 아바타/이름 유지
        // 첫 번째 발화자(주인공) 계산 - 렌더링 로직과 동일
          watchTurnsRef.current.find((t) => t.speakerId)?.speakerId || "";
        const updatedWatchTurns = watchTurnsRef.current
            const watchMessageId = -(idx + 1000);
            if (!edit) return turn;

            // 우선순위: 1) edit.position (사용자가 명시적으로 변경) 2) turn.speakerPosition (이전 저장값) 3) isProtagonist 계산
            const computedPosition =
              turn.speakerPosition ??

            // null coalescing이 정확히 작동하도록 명시적 체크
              edit.senderName !== undefined
                : turn.speakerLabel;
            return {
              text: edit.content ?? turn.text,
              speakerPosition: computedPosition, // 🎬 V133.0: 항상 명시적 위치 저장
              narrationColor:
            };
          .filter((turn): turn is NonNullable<typeof turn> => turn !== null);
        setWatchModeTurns(updatedWatchTurns);

      const savedMsg =
          ? `${dbEditCount}개의 변경사항이 저장되었습니다.`
      const watchModeNote =
          ? ` (Watch Mode ${watchModeEditCount.skipped}개는 세션 내에서만 유지)`

      {
        const hasEdits = editStartTimeRef.current > 0;
          ? Object.values(directorEditedMessages)
              .join(' ')
        const charCount = hasEdits ? allContent.length : 0;
        trackSceneSaveEdit(editingFanficId || 'unknown', sceneIndex, isUpdate, charCount);

        title: "저장 완료",
      });

      setIsDirectorMode(false);
        `[🎬 V122.0] Director Mode: Saved DB=${dbEditCount}, Local=${watchModeEditCount.skipped}`,
    } catch (error) {
      toast({
        description:
            ? error.message
        variant: "destructive",

  }, [directorEditedMessages, embedCode, guestToken, toast]);
  // 🎬 V134.0: Director Mode - HTML 이스케이프 (XSS 방지)
  const escapeHtml = useCallback((text: string): string => {
    return text
      .replace(/</g, "&lt;")
      .replace(/"/g, "&quot;")
  }, []);
  // 🎬 V134.5: Director Mode - 텍스트를 안전한 HTML로 변환 (이스케이프 + 줄바꿈 처리)
  // 단순히 줄바꿈  � <br>로 변환하여 인라인 렌더링 유지
    (text: string): string => {
      const escaped = escapeHtml(text);
      return escaped.replace(/\n/g, "<br>");
    [escapeHtml],

  // 핵심: 브라우저가 focus/blur 시 삽입하는 <br>/<div>는 무시하고
  //
  //   - Safari/Chrome: 빈 contentEditable에 <br> 삽입
  //   - Enter 키: <div>text</div> 구조 생성
  const getTextFromContentEditable = useCallback(
      let html = element.innerHTML;

      // 예: "텍스트<br>" -> "텍스트"
      html = html.replace(/^\s*<br\s*\/?>/gi, "");
      // 2. 단일 <div> 래퍼 제거 (브라우저가 전체를 감싼 경우)
      const singleDivMatch = html.match(/^<div[^>]*>([\s\S]*)<\/div>$/i);
        html = singleDivMatch[1];

      // 하지만 우리는 Enter를 blur로 처리하므로 이런 경우가 거의 없음
      html = html.replace(/<\/div>\s*<div[^>]*>/gi, "\n");
      // 4. 남은 <div> 태그 제거 (래핑만 제거, 내용 유지)

      html = html.replace(/<br\s*\/?>/gi, "\n");
      // 6. <p> 태그 처리
      html = html.replace(/<\/?p[^>]*>/gi, "");
      // 7. 나머지 HTML 태그 제거 (span, strong, em 등)

      let text = html
        .replace(/&amp;/g, "&")
        .replace(/&gt;/g, ">")
        .replace(/&#039;/g, "'");
      // 9. 줄바꿈 정규화: 3개 이상 연속은 2개로

      text = text.trim();
      return text;
    [],

  const updateDirectorEdit = useCallback(
      messageId: number,
        content?: string;
        position?: "left" | "right";
        textColor?: string; // 📖 V136.6: 웹소설 포맷 텍스트 색상
    ) => {
        ...prev,
          ...prev[messageId],
        },
    },
  );
  // 🎬 V94.0: Director Mode - 캐스케이드 이름 변경
    (
      messageId: number,
      newName: string,
      setDirectorEditedMessages((prev) => {

          // 현재 메시지만 변경
        } else {
          const normalizeName = (name: string): string => {
            return displayName.trim().toLowerCase();


          // displayedMessages 인덱스 계산
            (m) => m.id === messageId,
          // watchModeTurns 인덱스 계산 (음수 ID 사용)
            (_, idx) => -(idx + 1000) === messageId,
          // 통합 인덱스: displayedMessages 먼저, 그 다음 watchModeTurns
            displayedTargetIndex >= 0
              : displayedMessages.length +

          displayedMessages.forEach((msg, idx) => {
            const verdictName = extractCharacterNameFromMessage(msg.content);
            const normalizedMsgName = normalizeName(msgName);
              ? normalizeName(verdictName)

              normalizedMsgName &&
                normalizedMsgName.includes(normalizedOriginal) ||
            const isVerdictMatch =
              (normalizedVerdictName === normalizedOriginal ||
                normalizedOriginal.includes(normalizedVerdictName));

              if (
                (scope === "forward" && idx >= targetIndex)
                newEdits[msg.id] = { ...newEdits[msg.id], senderName: newName };
            }

          // 🎬 V94.8: watchModeTurns 처리 (음수 ID 사용)
            const watchId = -(idx + 1000);
            const normalizedTurnName = normalizeName(turnName);
            const isMatch =
              (normalizedTurnName === normalizedOriginal ||
                normalizedOriginal.includes(normalizedTurnName));
            if (isMatch) {
              if (
                (scope === "forward" && combinedIdx >= targetIndex)
                newEdits[watchId] = {
                  senderName: newName,
              }
          });
        }
        return newEdits;

    },
  );
  // 🎬 V94.0: Director Mode - 캐스케이드 위치 변경
    (
      messageId: number,
      newPosition: "left" | "right",
      setDirectorEditedMessages((prev) => {

          newEdits[messageId] = {
            position: newPosition,
        } else {
          const normalizeName = (name: string): string => {
            return displayName.trim().toLowerCase();


          const displayedTargetIndex = displayedMessages.findIndex(
          );
            (_, idx) => -(idx + 1000) === messageId,
          const targetIndex =
              ? displayedTargetIndex
                (watchTargetIndex >= 0 ? watchTargetIndex : 0);
          // displayedMessages 처리
            const msgName = msg.agentName || msg.senderName || "";

            const normalizedVerdictName = verdictName
              : "";
            const isDirectMatch =
              (normalizedMsgName === normalizedOriginal ||
                normalizedOriginal.includes(normalizedMsgName));
              normalizedVerdictName &&
                normalizedVerdictName.includes(normalizedOriginal) ||
            const isMatch = isDirectMatch || isVerdictMatch;
            if (isMatch) {
                scope === "global" ||
              ) {
                  ...newEdits[msg.id],
                };
            }

          // 🎬 V94.9: watchModeTurns 처리 (음수 ID 사용)
            const watchId = -(idx + 1000);
            const normalizedTurnName = normalizeName(turnName);
            const isMatch =
              (normalizedTurnName === normalizedOriginal ||
                normalizedOriginal.includes(normalizedTurnName));
            if (isMatch) {
              if (
                (scope === "forward" && combinedIdx >= targetIndex)
                newEdits[watchId] = {
                  position: newPosition,
              }
          });
        }
        return newEdits;

    },
  );
  // 🎬 V98.7: Three-Step Scenario Flow - 쿨다운 관리
  const SCENARIO_COOLDOWN_KEY = `summon_scenario_cooldown_${embedCode}`; // embed별 분리
  // 쿨다운 초기화 (페이지 로드 시)
    const stored = localStorage.getItem(SCENARIO_COOLDOWN_KEY);
      const endTime = parseInt(stored, 10);
      if (remaining > 0) {
      } else {
      }
  }, []);
  // 쿨다운 타이머 효과
    if (scenarioAutoRecommendCooldown > 0) {
        setScenarioAutoRecommendCooldown((prev) => Math.max(0, prev - 1));
      return () => {
          clearTimeout(scenarioCooldownTimerRef.current);
      };
  }, [scenarioAutoRecommendCooldown]);
  // 🎬 V126.0: Textarea auto-resize on scenarioFields change (for AI typing animation)
    const resizeTextarea = (el: HTMLTextAreaElement | null) => {
        el.style.height = "auto";
      }
    resizeTextarea(scenarioTimeRef.current);
    resizeTextarea(scenarioWorldviewRef.current);
  }, [
    scenarioFields.location,
    scenarioFields.plot,

  const requestScenarioAutoRecommend = useCallback(async (forceRefill: boolean = false) => {

    const selectedCharacters =
        ? characterInputChips
            .filter((s) => s.isExisting || s.isNew)
    const currentTopic = messageInput.trim();
    if (selectedCharacters.length < 1) {
        title: t("callnask:toast.characterInsufficient"),
        variant: "destructive",

    }
    if (!selectedGenre) {
        title: t("callnask:toast.genreRequired"),
        variant: "destructive",

    }
    // 🎬 V128.0 + V521.3: 빈 필드 식별 (하단 5곳 + 드롭다운 custom 상태)
    if (!scenarioFields.coreSituation?.trim())
    if (!scenarioFields.time.trim()) emptyFields.push("time");
    if (!scenarioFields.worldview.trim()) emptyFields.push("worldview");

    const emptyDropdowns: string[] = [];
      if (
        !scenarioOptionsV2.relationshipCustom?.trim()
        emptyDropdowns.push("relationship");
      if (
        !scenarioOptionsV2.locationCustom?.trim()
        emptyDropdowns.push("location");
      if (
        !scenarioOptionsV2.timeCustom?.trim()
        emptyDropdowns.push("time");
      if (
        !scenarioOptionsV2.hookCustom?.trim()
        emptyDropdowns.push("hook");
      if (
        !scenarioOptionsV2.tropeCustom?.trim()
        emptyDropdowns.push("trope");
      if (
        !scenarioOptionsV2.toneCustom?.trim()
        emptyDropdowns.push("tone");
      if (
        !scenarioOptionsV2.styleCustom?.trim()
        emptyDropdowns.push("style");
    }

    // 프리셋 필드는 이미 설정되어 있으므로 AI가 덮어쓰지 않도록 함
      const presetFieldNames = ["relationship", "location", "time", "hook", "trope", "tone", "style"];
      emptyDropdowns.length = 0;
      console.log("[V600] Preset active, excluding preset fields from emptyDropdowns:", originalDropdowns, "->", emptyDropdowns);
    // 🎬 V599.6: forceRefill이면 3개 핵심 필드를 강제로 다시 채우기
      if (!emptyFields.includes("coreSituation")) emptyFields.push("coreSituation");
      if (!emptyFields.includes("plot")) emptyFields.push("plot");
    if (emptyFields.length === 0 && emptyDropdowns.length === 0 && !forceRefill) {
        title: "모든 필드가 입력되었습니다",
      });
      return;


      // 🎬 V600.3: 인물 정보와 드롭다운 필드 전달 확인 로그
        characters: selectedCharacters,
        dropdowns: {
          location: scenarioOptionsV2.location,
          hook: scenarioOptionsV2.hook,
          tone: scenarioOptionsV2.tone,
        }
      
      const response = await fetch("/api/scenario/suggest", {
        headers: {
          ...(guestToken ? { Authorization: `Bearer ${guestToken}` } : {}),
        body: JSON.stringify({
          topic: currentTopic,
          embedCode,
          isContentCreation: true,
          // 🌐 V586: HOME 화면에서는 UI 언어 우선, CHAT 모드에서는 스토리 언어 유지
          languageCode:
              ? (i18n.language || countryConfig.languageCode || "ko")
          // V128.0: 사용자가 이미 입력한 필드 전달 (덮어쓰기 방지)
          // V600.5: 빈 값일 때 activePreset 폴백 추가로 AI 컨텍스트 유지
            Object.entries({
                ? scenarioOptionsV2.relationshipCustom?.trim() 
              location: (scenarioOptionsV2.location === 'custom' 
                : scenarioOptionsV2.location) || activePreset?.location || null,
                ? scenarioOptionsV2.timeCustom?.trim() 
              trigger: (scenarioOptionsV2.hook === 'custom' 
                : scenarioOptionsV2.hook) || activePreset?.trigger || null,
                ? scenarioOptionsV2.tropeCustom?.trim() 
              mood: (scenarioOptionsV2.tone === 'custom' 
                : scenarioOptionsV2.tone) || activePreset?.mood || null,
                ? scenarioOptionsV2.styleCustom?.trim() 
              coreSituation: scenarioFields.coreSituation?.trim() || null,
              plot: scenarioFields.plot.trim() || null,
          ),
          emptyDropdowns, // V521.3: 채워야 할 드롭다운 목록
          adultContent: scenarioOptionsV2.adultContent || false,
        }),

      if (!response.ok) {
      }
      const data = await response.json();
      // 🎬 V128.0: 타이핑 애니메이션으로 하단 빈 필드 채우기 (5개 필드)
        "coreSituation" | "time" | "location" | "worldview" | "plot"
        "coreSituation" | "time" | "location" | "worldview" | "plot"
      for (const field of fieldsToFill) {
          const text = data[field];
          let accumulated = "";
          for (const word of words) {
            setScenarioFields((prev) => ({ ...prev, [field]: accumulated }));
          }
        }

      for (const dropdown of emptyDropdowns) {
        if (data[customKey]) {
          const words = text.split(/(\s+)/);

            accumulated += word;
              ...prev,
            }));
          }
        }

      const shortCooldown = 10;
      // localStorage.setItem(SCENARIO_COOLDOWN_KEY, endTime.toString());
      // setScenarioAutoRecommendCooldown(shortCooldown);
      const totalFilled = fieldsToFill.length + emptyDropdowns.length;
        title: t("callnask:toast.aiRecommendComplete"),
          count: totalFilled,
      });
    } catch (error) {
      toast({
        description: t("callnask:toast.scenarioLoadError"),
      });
    } finally {
    }
    scenarioAutoRecommendCooldown,
    speakerChips,
    messageInput,
    embedCode,
    toast,
    scenarioOptionsV2,
    activePreset, // V600: 프리셋 필드 제외를 위해 추가

  const formatCooldown = (seconds: number): string => {
    const secs = seconds % 60;
  };
  // ❤️ 좋아요 토글 함수 (낙관적 업데이트 + +1 애니메이션)
    messageId: number,
  ) => {
      isLiked: false,
    };
    const newCount = newIsLiked
      : Math.max(0, currentState.count - 1);
    // 1. 낙관적 UI 업데이트 + showPlusOne 애니메이션 트리거 (좋아요 추가 시에만)
      ...prev,
        isLiked: newIsLiked,
        showPlusOne: newIsLiked,
    }));
    // 2. +1 애니메이션 자동 제거 (800ms 후) - 안정성 가드 추가
      setTimeout(() => {
          // 가드: 메시지가 이미 삭제되었거나 세션이 리셋된 경우 무시
          return {
            [messageId]: { ...prev[messageId], showPlusOne: false },
        });
      }, 800);

    if (agentName) {
        ...prev,
          0,
        ),
    }
    // 3. 서버에 요청 (백그라운드)
      const response = await fetch(`/api/messages/${messageId}/like`, {
        headers: { "Content-Type": "application/json" },
          sessionId: chatSessionId || guestToken || "anonymous",
      });

        // 실패 시 롤백
          ...prev,
        }));
          setCharacterTotalLikes((prev) => ({
            [agentName]: Math.max(
              (prev[agentName] || 0) + (newIsLiked ? -1 : 1),
          }));
      }
      console.error("[❤️ LIKE ERROR]", error);
      setMessageLikesState((prev) => ({
        [messageId]: currentState,
    }

  const clearLanguageLock = async (groupChatId: number) => {
      await fetch(`/api/callnask/language-lock/${groupChatId}`, {
      });
      console.log(`[🔓 Language Lock] Cleared for groupChatId=${groupChatId}`);
      console.error("[🔓 Language Lock] Clear failed:", error);
  };
  // 🏠 새 대화 시작 mutation
  const resetChatMutation = useMutation({
      // 🛡️ V564: embedCode 또는 guestToken이 없으면 조기 반환 (에러 방지)
        console.log("[🛡️ V564] No embedCode or guestToken - skipping reset API call");
      }
      // 🛑 Step 86: 진행 중인 모든 스트리밍 요청 취소
      // 🛑 Step 122: 비동기 mutation 캐시 업데이트 방지 플래그
      console.log(
      );
      // 🔓 언어 잠금 해제 (새 대화 시작 전)
        await clearLanguageLock(localGroupChatId);

        method: "DELETE",
          Authorization: `Bearer ${guestToken}`,
        },

      const data = await response.json();
    },
      // 🎯 Step 127+128: 서버에서 새 groupChatId가 반환됨
      // 🎬 V562: Scene 재생성 중일 때는 groupChatId 변경 무시 - 기존 메시지 보존
        if (regenerationStartIndexRef.current !== null) {
            `[🎬 V562] Scene regeneration in progress - SKIPPING groupChatId update: ${localGroupChatId} -> ${data.newGroupChatId} (blocked)`,
        } else {
            `[🎯 Step 128+154] Updating localGroupChatId: ${localGroupChatId} -> ${data.newGroupChatId}`,
          setLocalGroupChatId(data.newGroupChatId);
          // useEffect는 비동기이므로, SSE 이벤트가 먼저 도착하면 이전 값으로 필터링됨
        }

      setDisplayedMessages([]);
      queuedIdsRef.current.clear();
      lastDisplayedIdRef.current = 0;
      setIsQuestionSubmitted(false);
      previousFetchedIdsRef.current = new Set();
      // setSpeakerChips([]);  // useEffect가 자동 초기화
      cardClickedAgentIdsRef.current = [];
      regenerationStartIndexRef.current = null;
      if (data.showToast !== false) {
          title: "새 대화 시작",
        });
      }
    onError: (error, variables) => {
      // 🏠 V576: handleGoHome 호출 시 에러 토스트 숨김 (세션 전환 중 실패는 정상)
        console.log("[🏠 V576] Suppressing error toast - home navigation in progress");
      }
        title: "오류",
        variant: "destructive",
    },

  useEffect(() => {

    // session_start FIRST (only fires once per session due to SESSION_START_SENT_KEY)
      pageUrl: window.location.pathname,
      countryCode: countryConfig.code,

    trackAnalyticsEvent("page_view", {
      country: countryConfig.name,
    });

    // This ensures the listener persists across SPA navigation
    return () => {
      // 진행 중인 모든 스트리밍 요청 취소
      // 🔓 페이지 이탈 시 언어 잠금 해제
        fetch(`/api/callnask/language-lock/${groupChatIdRef.current}`, {
        }).catch(() => {});
    };

  useEffect(() => {
  }, []);
  // 🎯 로딩 메시지 설정 (로딩 시작 시)
    if (isWaitingForResponse) {
    }

  // 워치 모드가 시작되기 전 30초+ 대기 시간 동안 사용자에게 피드백 제공
    // AI 메시지 개수 계산 (사용자 메시지 및 시스템 메시지 제외)
      (m) =>
        m.senderId !== "user-selection" &&
        !m.agentName.includes("METADATA"),
    const aiMessageCount = aiMessages.length;
    // 새 AI 메시지가 도착하면 타이머 취소 및 지연 로딩 숨김
      lastAiMessageCountRef.current = aiMessageCount;
      if (delayedLoadingTimerRef.current) {
        delayedLoadingTimerRef.current = null;
    }
    // 정확히 4개 AI 메시지일 때 12초 타이머 시작
      aiMessageCount === 4 &&
      !isWaitingForResponse
      console.log("[🎯 V81.8] 4번째 AI 메시지 감지, 12초 타이머 시작");
        console.log("[🎯 V81.8] 12초 경과, 지연 로딩 인디케이터 표시");
        delayedLoadingTimerRef.current = null;
    }
    // 5개 이상 메시지가 있으면 타이머 취소 (이미 워치 모드 진입)
      clearTimeout(delayedLoadingTimerRef.current);
      setShowDelayedLoading(false);

    return () => {
        clearTimeout(delayedLoadingTimerRef.current);
    };

  // displayedMessages 개수 변화를 감지하여 progress 업데이트
    if (!generationProgress) return;
    // 현재 AI 메시지 개수 계산
      (m) =>
        m.senderId !== "user-selection" &&
        !m.agentName.includes("METADATA"),

    const newTurnsGenerated = Math.max(
      currentAiMessages - generationStartAiMessageCountRef.current,

    if (
      newTurnsGenerated >= 0
      setGenerationProgress((prev) =>
          ? {
              current: Math.min(newTurnsGenerated, prev.total),
          : null,
    }

  // 핵심 원칙: 인디케이터는 "콘텐츠가 화면에 보일 때까지" 유지
  const indicatorHideTriggeredRef = useRef(false);
  // V610: generationProgress 설정 시 시작 메시지 수 기록
    if (generationProgress && !indicatorHideTriggeredRef.current) {
      if (generationStartCountRef.current === 0 || displayedMessages.length < generationStartCountRef.current) {
        console.log(`[V610] Generation started - baseline: ${generationStartCountRef.current} messages`);
    }
  
  // 🎯 V612.2: Scene 2+ 지원 - generationStartCountRef 기준으로 새 메시지 감지
  useEffect(() => {
    
    const startCount = generationStartCountRef.current || 0;
    // 🎬 V641.1: Scene 2+ 생성 중에는 숨기기 로직 차단
    if (hasNewMessages && isWaitingForResponse && !isScene2PlusGenerating) {
      isWaitingForResponseRef.current = false;
      indicatorHideTriggeredRef.current = true;
      setGeneratingSceneNumber(null);
      generationStartCountRef.current = 0;
  }, [displayedMessages.length, isWaitingForResponse, generatingSceneNumber]);
  // V614: AI 메시지 감지 및 isWaitingForResponse 해제 (generationProgress와 독립적)
  useEffect(() => {
    if (!isWaitingForResponse && !generationProgress) return;
    
    const startCount = generationStartCountRef.current || 0;
    const hasNewAIMessage = newMessages.some(msg => msg.role === 'assistant' && msg.content && msg.content.length > 0);
    // 🎬 V641.1: Scene 2+ 생성 중에는 숨기기 로직 차단
    if (isScene2PlusGenerating_V614) return;
      console.log(`[V614] AI message detected - isWaitingForResponse=false + hiding indicator (startCount=${startCount}, total=${displayedMessages.length})`);
      setIsWaitingForResponse(false);
      indicatorHideTriggeredRef.current = true;
      // AI 메시지가 화면에 표시된 후 즉시 인디케이터 숨김
      setGeneratingSceneNumber(null);
      setTimeout(() => {
        indicatorHideTriggeredRef.current = false;
    }
  useEffect(() => {
    const isScene2PlusGenerating_Fallback = generatingSceneNumber && generatingSceneNumber > 1;
      // isWaitingForResponse가 false가 되었지만 아직 메시지가 안 왔으면 10초 후 강제 숨김
      const fallbackTimer = setTimeout(() => {
          console.log("[V610] Fallback timeout (10s) - hiding indicator");
          setGenerationProgress(null);
          generationStartCountRef.current = 0;
        }
      return () => clearTimeout(fallbackTimer);
  }, [isWaitingForResponse, generationProgress, generatingSceneNumber]);
  // 🎬 V583: 시간대별 랜덤 로딩 메시지 시스템
  useEffect(() => {
      generationStartTimeRef.current = 0;
      return;

    if (generationStartTimeRef.current === 0) {
    }
    const getTimeBasedMessage = () => {
      
      if (elapsedSeconds < 5) {
        const earlyMessages = ["early1", "early2"];
      } else if (elapsedSeconds < 10) {
        const midMessages = ["mid1", "mid2"];
      } else {
        const lateMessages = ["late1", "late2"];
      }

    setLoadingMessageKey(getTimeBasedMessage());
    // 5초마다 메시지 변경
      setLoadingMessageKey(getTimeBasedMessage());

  }, [generationProgress]);
  // Initialize selectedAgentId when agents change
    if (!selectedAgentId && agents.length > 0) {
    }

  const messagesQueryKey = [
    embedCode,
    chatSessionId,

    Message[]
    queryKey: messagesQueryKey,
    // 🛡️ V593.2: viewMode 조건 제거 - 순환 의존성 해결 (HOME에서도 초기 fetch 허용)
    // viewMode가 HOME이고 초기화되지 않았으면 첫 fetch 허용, 이후에는 CHAT에서만 refetch
    // 🎬 V612.3: Zero Latency UX - 응답 대기 중 폴링 0.5초로 단축
    refetchInterval: viewMode === "CHAT" ? (hasFirstStreamChunk ? false : (isWaitingForResponse ? 500 : 3000)) : false,
    // handleGoHome에서 setQueryData로 빈 배열 설정 후 DELETE 완료 전까지 서버 요청 방지
    staleTime: 0,
      const response = await fetch(`/api/embed/${embedCode}/messages`, {
          Authorization: `Bearer ${guestToken}`,
          "Cache-Control": "no-cache",
      });
      // 🛡️ V62.1 BLOCK E: 409 세션 불일치 시 복구 플로우 (async 함수 호출)
        const errorData = await response.json();
          errorData.code === "EMBED_GROUPCHAT_MISMATCH" ||
        ) {
          return []; // 빈 배열 반환하여 메시지 추가 차단
      }


      // 스냅샷 데이터는 메시지에 포함하여 반환, useEffect에서 상태 업데이트
      // 🛡️ Step 126: 세션 시작 시간 이후의 메시지만 표시
      // 🎬 V561: Scene 재생성 중일 때는 세션 필터링 건너뛰기 - 기존 메시지 보존
      // 🐛 V590.3: 크리에이티브 장르에서는 Step 126 필터 완전 건너뛰기 (Scene 1 포함)
      const isCreativeMode = isCreativeGenreFE(selectedGenre) || isCreativeGenreFE(activeScenarioGenreRef.current);
      const currentSessionStart = sessionStartTimeRef.current;
        // 🎬 V561: Scene 재생성 중이면 모든 메시지 허용
        if (isCreativeMode) {
        }
          return true;
        // createdAt을 밀리초로 변환 (ISO 문자열 또는 Date 객체 모두 처리)
        if (msg.createdAt) {
          msgTime = isNaN(parsed) ? Date.now() : parsed;
          msgTime = Date.now();
        // 세션 시작 1초 전부터의 메시지 허용 (시간 동기화 오차 보정)
        if (!isAfterSessionStart) {
            `[🛡️ Step 126] Filtering out message ${msg.id} (created: ${msgTime}, session: ${currentSessionStart})`,
        }
      });
      // 🎬 V592.1 FIX: regeneration flag 리셋 로직 반전
      // displayedMessages가 있으면 -> 기존 컨텐츠 보호를 위해 유지
      if (regenerationJustCompletedRef.current) {
        if (displayedMessages.length > 0 || baseMessages.length > 0) {
          regenerationJustCompletedRef.current = false;
          // 🛡️ V592.7: 서버가 빈 히스토리를 확인하고 로딩 완료되면 fail-safe 리셋
          regenerationJustCompletedRef.current = false;
          console.log(`[🎬 V592.1] displayedMessages 없음 - regeneration flag 유지 (화면 보호)`);
      }
      // 🔍 Debug: Check sources in messages (주석 처리 - 과도한 로그 출력 방지)
      // if (sourcesCheck.length > 0) {
      //   sourcesCheck.forEach((m: Message) => {
      //   });

        baseMessages.map(async (msg: Message) => {

            const [refsRes, followUpsRes] = await Promise.all([
                headers: {
                  Origin: window.location.origin,
              }),
                headers: {
                  Origin: window.location.origin,
              }),

            const followUpQuestions = followUpsRes.ok
              : [];
            return { ...msg, references, followUpQuestions };
            console.error("Error fetching message extras:", error);
          }
      );
      return messagesWithExtras;
    retry: false,

  const messagesRef = useRef(messages);
    messagesRef.current = messages;

  // queryFn에서 setState 호출 제거 후, 별도 useEffect에서 처리 (순수 함수 유지)
    // HOME 모드에서는 처리하지 않음

    if (!messages || messages.length === 0) return;
    // 동일한 메시지셋 재처리 방지 (ID 시그니처 기반)
    if (messagesSignature === lastProcessedMessagesRef.current) return;


      `[🎯 Step 155] Processing messages for deep-dive questions (chatId=${currentGroupChatId})`,

    // 동일한 groupChatId에 대해 한 번만 복원 (재처리 방지)
    if (
      lastSnapshotRestoredRef.current !== currentGroupChatId
      const snapshot = firstMessage._newsCardSnapshot as NewsItem;
        `[📸 Step 155-B] Processing newsCardSnapshot for question restoration (chatId=${currentGroupChatId})`,

      lastSnapshotRestoredRef.current = currentGroupChatId;
      // suggestedQuestions 복원
        snapshot.suggestedQuestions &&
        snapshot.suggestedQuestions.length > 0
        console.log(
        );
      }
      // deepDiveQuestions 복원 (snapshot에 저장된 경우)
      const snapshotAny = snapshot as any;
        snapshotAny.deepDiveQuestions &&
        snapshotAny.deepDiveQuestions.length > 0
        // 🔄 Normalization: legacy 형식 -> 현재 형식 변환
          .map((q: any, idx: number) => {
            if (q.id && q.nickname && q.icon && q.question) {
            }
            const analystId = q.analystType || q.id || `analyst-${idx}`;
              time: "시간축 분석가",
              fact: "팩트체커",
            };
              time: "⏳",
              fact: "🔍",
            };
              id: analystId,
                q.nickname ||
                `분석가 ${idx + 1}`,
              question: q.question || q.text || "",
          })

          console.log(
          );
        }

      setHasNoSearchResults(false);

    // _cachedSuggestedQuestions가 있고, currentSuggestedQuestions가 비어있으면 적용
      firstMessage?._cachedSuggestedQuestions &&
    ) {
        firstMessage._cachedSuggestedQuestions as string[];
        // 현재 suggestedQuestions가 비어있거나 hierarchical questions가 아닌 경우에만 적용
          console.log(
          );
        }
    }
    // 🎯 V57.0: anchorTeaser + fullCatalog 복원 (SSE 실패 시 HTTP fallback)
      const httpAnchorTeaser = firstMessage._anchorTeaser as string;
        console.log(
        );
      }

    if (
      Array.isArray(firstMessage._sourcesCatalog)
      setSourcesCatalog(firstMessage._sourcesCatalog);

    if (firstMessage._fullCatalog && Array.isArray(firstMessage._fullCatalog)) {
        `[🎯 V57.0] Applying fullCatalog from HTTP fallback: ${firstMessage._fullCatalog.length}개`,
      setFullCatalog(firstMessage._fullCatalog);

      setIsSimulation(!!firstMessage._isSimulation);

    if (firstMessage._watchScript && watchStateRef.current === "idle") {
        scriptId: string;
        turns: Array<{
          speakerId: string;
          text: string;
          references?: TurnReference[]; // 🎯 V86.0: AI 추론 근거
        cadence?: { baseMs: number; jitterMs: number };

        "%c[🎬 WATCH] http_fallback received",
        `scriptId=${script.scriptId}, turns=${script.totalTurns}`,

      const watchEvent = new CustomEvent("groupChatStatus", {
          status: "watch_script_ready",
          watchScript: script,
      });
      window.dispatchEvent(watchEvent);

    const latestAiMessage = messages
      .sort((a: Message, b: Message) => {
        const bTime = new Date(b.createdAt || 0).getTime();
      })[0];
    if (latestAiMessage?.analysisResult) {
      const analysisGroupChatId = analysisResult.groupChatId;
      // groupChatId 검증 - 현재 대화방의 추천 질문만 표시
        analysisGroupChatId && analysisGroupChatId === currentGroupChatId;
      if (!isValidChatId) {
          console.log(
          );
          console.log(
          );
      } else {
        if (
          Array.isArray(analysisResult.dynamicDeepDiveQuestions)
          console.log(
          );
          setHasNoSearchResults(false);
          console.log(
          );
          setCurrentDeepDiveQuestions(null);
      }
  }, [messages]);
  // 🏠 Step 123: Smart Initialization - 기존 세션이 있으면 CHAT 모드로 자동 전환
  const hasInitializedViewModeRef = useRef(false);
    // 한 번만 실행
    // 메시지 로드 중이면 대기
    // 이미 CHAT 모드면 스킵

    if (messages && messages.length > 0) {
        "[🏠 Step 123] Existing session detected, switching to CHAT mode",
      setViewMode("CHAT");
      // 🎬 V599.1: 첫 씬 자동 생성 트리거 - 캐릭터 설정 후 자동으로 첫 씬 생성
    } else {
      hasInitializedViewModeRef.current = true;
  }, [messages, isMessagesLoading, viewMode]);
  // 🎬 Step 44: 순차 메시지 표시 로직 (메신저 스타일)
  const queuedIdsRef = useRef<Set<number>>(new Set()); // 🔧 Fix: 이미 큐에 추가된 ID 추적

    // 🔍 V594 DEBUG: useQuery 원본 추적
    console.log('[🔍 V594.1] useEffect 진입', {
      messagesLength: messages?.length ?? 'undefined',
      displayedMessagesLength: displayedMessages.length,
      dataUpdatedAt,
      guestToken: guestToken ? 'exists' : 'null'
    */
    // 백그라운드에서 메시지가 들어와도 UI가 변경되지 않음
      // console.log('[🔍 V594.2] EARLY RETURN #1: viewMode=HOME');
    }
    // 🛡️ V592.8: 최상위 중앙 보호 - displayedMessages가 있고 서버 메시지가 없으면 모든 로직 건너뜀
    if (displayedMessages.length > 0 && (!messages || messages.length === 0)) {
      return;

    // regenerationStartIndexRef가 설정되어 있으면 재생성 진행 중
    if (regenerationStartIndexRef.current !== null) {
        "[🔍 V594.4] EARLY RETURN #3: Scene regeneration in progress",
      return;

    // handleGoHome 등으로 ref가 null이 되어도 메시지 메타데이터에서 장르 복구
      const firstMsgGenre = (messages[0] as any)?.metadata?.sceneGenre;
        activeScenarioGenreRef.current = firstMsgGenre;
      }

    // 🐛 V591.1: 서버 메시지가 있으면 세션 필터 건너뛰기 - 장르와 무관하게 서버 데이터 신뢰
    const isCreativeModeForEffect = isCreativeGenreFE(selectedGenre) || isCreativeGenreFE(activeScenarioGenreRef.current);
    // 서버에서 메시지가 반환되면 세션 필터 건너뛰기 (장르 무관)
      if (!msg.createdAt) return true;
      return isNaN(msgTime) || msgTime >= currentSessionStart - 1000;

    /* V594 DEBUG: disabled
      hasServerMessages,
      sessionFilteredLength: sessionFilteredMessages.length,
      isCreativeMode: isCreativeModeForEffect
    */
    const currentIdsSignature = sessionFilteredMessages
      .join(",");

    if (displayedMessages.length > 0) {
      // V592.2: 조기 return 제거 - 메시지 표시 프로세스 계속 진행
      // displayedMessages가 비어있고 sessionFilteredMessages도 없는 경우
      const isRegeneration = regenerationJustCompletedRef.current || regenerationStartIndexRef.current !== null;
      
        console.log(`[🛡️ V592.0] 클리어 방지 - library:${isLibraryLoaded}, regen:${isRegeneration}, server:${serverReturnedMessages}, queue:${messageQueueRef.current.length}`);
        if (serverReturnedMessages && displayedMessages.length === 0) {
          setDisplayedMessages(messages, "direct_set_11641");
          lastDisplayedIdRef.current = messages[messages.length - 1]?.id || 0;
        }
      } else {
        console.log(`[🎬 Step 44] 빈 상태 감지 - 시그니처만 리셋`);
        // V592.2: return 제거 - 아래 로직 계속 진행
    } else {
      console.log(`[🔍 V594.6 V592.10] displayedMessages 없음, sessionFilteredMessages ${sessionFilteredMessages.length}개 즉시 표시`);
      lastMessageIdsRef.current = sessionFilteredMessages.map((m) => m.id).join(",");
      return;

    // Fix3 삭제/동기화 로직 전체 건너뛰기 - 화면 데이터 보존 최우선
      console.log(`[🔍 V594.7 V592.6] displayedMessages (${displayedMessages.length}개) 보호 - Fix3 삭제 로직 전체 건너뜀`);
    }
    // 🔧 Fix3: 메시지가 삭제되거나 방이 바뀌면 displayedMessages를 서버 상태와 동기화
    const displayedIds = new Set(displayedMessages.map((m) => m.id));
    // 🛡️ V592.9: sessionFilteredMessages가 displayedMessages의 ID를 하나도 포함하지 않으면 보존
    const hasIntersection = displayedMessages.some((m) => serverIds.has(m.id) || m.senderId === "user-selection" || m.id < 0);
      console.log(`[🛡️ V592.9] displayedMessages (${displayedMessages.length}개)와 sessionFilteredMessages (${sessionFilteredMessages.length}개) 교집합 없음 - UI 보존`);
      const newMessages = sessionFilteredMessages.filter((m) => !displayedIds.has(m.id));
        console.log(`[🛡️ V592.9] ${newMessages.length}개 새 메시지를 기존 UI에 추가`);
        lastMessageIdsRef.current = [...displayedMessages, ...newMessages].map((m) => m.id).join(",");
      return;


    // 🎯 V81.7: 사용자 선택 메시지(senderId='user-selection')는 보존
    const deletedFromDisplay = displayedMessages.filter(
        !serverIds.has(m.id) && m.senderId !== "user-selection" && m.id >= 0,

    const currentFirstId = sessionFilteredMessages[0]?.id;
    const isRoomSwitch =
      currentFirstId &&
      !serverIds.has(displayedFirstId);
    // 🎬 V161.7: 라이브러리에서 팬픽 로드 시 서버 메시지로 덮어쓰지 않음
    const isLibraryLoaded = loadedDisplayedMessagesLengthRef.current > 0;
    // 🎬 V161.7: 음수 ID 메시지가 있으면 로드된 팬픽이 표시 중
    const hasNegativeIdMessages = displayedMessages.some((m) => m.id < 0);
    if (isRoomSwitch && hasNegativeIdMessages) {
      // 기존 음수 ID 메시지 보존 + 새 양수 ID 메시지 추가
        `[🎬 V161.7] Fanfic loaded - merging ${sessionFilteredMessages.length} new server messages with existing content`,
      messageQueueRef.current = [];
      isProcessingQueueRef.current = false;

      const existingNegativeIds = displayedMessages.filter((m) => m.id < 0);
      const mergedMessages = [...existingNegativeIds, ...newPositiveIds];
      console.log(
      );
      lastDisplayedIdRef.current =
      // 🎬 V162.0: 병합 후 ref 업데이트 - 새 메시지가 잘려나가지 않도록 보호
      // 🎬 V162.1: 병합 후 저장 버튼 활성화 - 새 콘텐츠가 추가되었음을 표시
        setHasUnsavedChanges(true);
        // 🎬 V162.3: 기존 watchModeTurns 메타데이터 유지 + 새 턴만 추가
        const existingTurnsCount = watchModeTurns.length;
          turnIndex: existingTurnsCount + idx,
          speakerLabel: m.senderName || m.agentName || "화자",
          rawContent: m.content, // 🛡️ V520.22: 원본 V520 패턴 보존 (공유 시 [이름] "대사" 포맷 유지)
          references: undefined,
          sceneGenre:
            normalizeGenreFE(selectedGenre) ||
        }));
        console.log(
        );
      return;
      // 🎬 V161.7: 라이브러리 로드 상태에서는 서버 메시지 무시
        `[🎬 V161.7] Library content protected - ignoring server room switch (loaded: ${loadedDisplayedMessagesLengthRef.current} messages)`,
      return;
      // 🛡️ V592.3: 방 전환 시에도 displayedMessages 보호
      if (sessionFilteredMessages.length === 0 && displayedMessages.length > 0) {
          `[🛡️ V592.3] 방 전환 시 빈 데이터 방지 - displayedMessages (${displayedMessages.length}개) 보존`,
        // 🛡️ V592.4: 방 전환 시 regeneration flag fail-safe 리셋
          console.log(`[🛡️ V592.4] 방 전환 시 regeneration flag fail-safe 리셋`);
        }
      }
        `[🎬 Step 44] 방 전환 감지: ${displayedFirstId} -> ${currentFirstId}, 완전 리셋`,
      messageQueueRef.current = [];
      isProcessingQueueRef.current = false;
        sessionFilteredMessages[sessionFilteredMessages.length - 1]?.id || 0;
      loadedDisplayedMessagesLengthRef.current = 0;
      if (regenerationJustCompletedRef.current) {
        regenerationJustCompletedRef.current = false;
      console.log(
      );
      return;

    // 🎯 V81.7: 사용자 선택 메시지(senderId='user-selection')는 보존
    if (deletedFromDisplay.length > 0) {
        `[🎬 Step 44] ${deletedFromDisplay.length}개 메시지 삭제 감지, UI 동기화`,
      setDisplayedMessages((prev) =>
          (m) =>
        ),
      deletedFromDisplay.forEach((m) => queuedIdsRef.current.delete(m.id));

    const queuedButDeleted = messageQueueRef.current.filter(
    );
      console.log(
      );
        serverIds.has(m.id),
      queuedButDeleted.forEach((m) => queuedIdsRef.current.delete(m.id));


    // 이렇게 해야 삭제 후 다시 나타난 메시지를 올바르게 처리
    const updatedDisplayedIds = new Set(
        .filter((m) => serverIds.has(m.id) || m.senderId === "user-selection")
    );
    // 🔧 Fix: 이미 표시됐거나 큐에 있는 메시지는 제외
      (m) => !updatedDisplayedIds.has(m.id) && !queuedIdsRef.current.has(m.id),


    // 라이브 세션이 시작되면 라이브러리 보호 해제
      console.log(
      );
    }
    console.log(
    );
    // 🔍 V520.6 DEBUG: Raw AI 응답 데이터 로깅 (파싱 전 원본)
      console.log(
        msg.content,
    });

    newMessages.forEach((m) => queuedIdsRef.current.add(m.id));
    // 🔧 Fix5: 서버 순서 유지 - 전체 큐를 서버(sessionFilteredMessages) 순서대로 재정렬
    const serverOrderMap = new Map(
    );
    const sortedQueue = combinedQueue.sort((a, b) => {
      const bIdx = serverOrderMap.get(b.id) ?? Number.MAX_SAFE_INTEGER;
    });
    messageQueueRef.current = sortedQueue;
    // 🔧 Step 44 Fix: 초기 로드시 모든 메시지 즉시 표시, 새 메시지만 순차 표시
    // 이후 새로 추가되는 메시지만 순차적으로 표시
      displayedMessages.length === 0 && newMessages.length > 1;
    if (isInitialLoad) {
      console.log(
      );
      // 🎯 V599.2: 첫 씬 생성 진행 상황 오버레이 표시
    setGenerationProgress({ current: 0, total: initialExpectedTurns });
    
      isWaitingForResponseRef.current = true;
        setDisplayedMessages(sessionFilteredMessages);
        newMessages.forEach((m) => queuedIdsRef.current.delete(m.id));
        setIsWaitingForResponse(false);
        console.log(
        );
    } else {
      const processNext = () => {
          isProcessingQueueRef.current = false;
        }
        const nextMessage = messageQueueRef.current.shift()!;
          !nextMessage.agentId && (nextMessage.senderId || nextMessage.sender);
        // 메시지 추가 (sources 보존)
          if (prev.some((m) => m.id === nextMessage.id)) return prev;
          return [...prev, nextMessage];

        queuedIdsRef.current.delete(nextMessage.id);
          `[🎬 Step 44] 메시지 표시: ID=${nextMessage.id}, sources=${!!nextMessage.sources}`,

          const delay = isUserMessage ? 500 : 1500; // 새 메시지는 빠르게
        } else {
        }

        isProcessingQueueRef.current = true;
      }
  }, [messages]);
  // 🎭 Perspectives fetch 함수
    topic: string,
    messageId: number,
    console.log(
    );

    const controller = registerAbortController();
    // 🕐 타임아웃 180초로 설정 (Step 10 Texturing + 심층 검색 + 분석 시간 고려)

      // 🎬 시나리오 작가 모드: 메인 답변(originalAnswer) 찾기
      const originalAnswer = message?.content || "";

        method: "POST",
          "Content-Type": "application/json",
          Origin: window.location.origin,
        body: JSON.stringify({
          question,
          originalAnswer, // 🎬 시나리오 작가 모드: 대사 생성을 위한 메인 답변
        }),
      });




      if (!data.success) {
          `[❌ PERSPECTIVES] ${data.errorCode || "UNKNOWN"}:`,
        );
        // 🛑 실패한 메시지 ID 추적하여 무한 루프 방지 (불변 배열)
          prev.includes(messageId) ? prev : [...prev, messageId],

          variant: "destructive",
          description: data.message || "관점을 찾을 수 없습니다.",

      }
      // ✅ 빈 배열 체크
        console.warn(
        );
        // 🛑 빈 배열도 실패로 추적 (불변 배열)
          prev.includes(messageId) ? prev : [...prev, messageId],

          title: "관점 없음",
        });
        return;

        `[🎭 PERSPECTIVES] Fetched ${data.perspectives.length} perspectives for message ${messageId} (reused: ${data.sourcesReused || false})`,
      );
      // ✅ 성공 시 실패 목록에서 제거 (일시적 오류 복구)

        const updated = {
          [messageId]: data.perspectives,

        if (data.perspectives.length > 0) {
            ...prevPerspective,
          }));
            `[🎭 AUTO-SELECT] Selected first persona: ${data.perspectives[0].name} for message ${messageId}`,
        }
        return updated;

      // 📊 perspectiveAvailability 저장 (카테고리별 데이터 유무)
        setPerspectiveAvailabilityByMessage((prev) => ({
          [messageId]: data.perspectiveAvailability!,
        console.log(
          data.perspectiveAvailability,
      }
      clearTimeout(timeoutId);
      // 🛑 Step 86: AbortError는 무시 (사용자가 네비게이션으로 취소한 경우)
        console.log(
        );
      }
      console.error("[🎭 ERROR] Failed to fetch perspectives:", error);
      // 🛑 컴포넌트 언마운트 후에는 상태 업데이트 하지 않음

      setFailedPerspectiveIds((prev) =>
      );
      toast({
        title: "네트워크 오류",
          "관점을 불러오는 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",

      unregisterAbortController(controller);
        setLoadingPerspectives(false);
    }


  useEffect(() => {
    //   embedCode,
    //   messages: messages.map(m => ({ id: m.id, agentId: m.agentId, content: m.content?.substring(0, 30) })),
    //   loadingPerspectives

    // const msgsWithSources = messages.filter(m => m.sources);
    //   console.log(`[📚 SOURCES EFFECT] Found ${msgsWithSources.length} messages with sources:`);
    //     console.log(`  - Message ${m.id}: sources=`, m.sources);
    // } else if (messages.length > 0) {
    // }
    if (!embedCode || messages.length === 0) {
      return;

    if (messages.length >= 2) {
      const prevMsg = messages[messages.length - 2];
      // ✅ 빈 배열 체크 수정
        ? perspectivesByMessage[lastMsg.id]
      const hasPerspectives =

      const hasFailed = lastMsg.id && failedPerspectiveIds.includes(lastMsg.id);
      console.log("[🎭 CHECK]", {
        lastMsgAgentId: lastMsg.agentId,
        hasPerspectives,
        isLoading: loadingPerspectives,
      });

      if (
        !prevMsg.agentId && // 이전 메시지가 사용자 메시지 (agentId 없음)
        !hasPerspectives && // ✅ 빈 배열 체크 수정
        !hasFailed // 🛑 실패한 메시지 제외
        // 질문 내용에서 topic 추출 (간단하게 처음 50자 사용)
        const topic = question.substring(0, 50).replace(/\?/g, "").trim();
        console.log(
        );
      }
  }, [
    embedCode,
    loadingPerspectives,
  ]);
  const { data: trendingTopics = [] } = useQuery<TrendingTopic[]>({
    // 🛡️ V593.3: HOME에서도 첫 fetch 허용하되, Step 123이 CHAT 전환 처리
    enabled: !!guestToken,
      const response = await fetch(`/api/embed/${embedCode}/trending`, {
          Authorization: `Bearer ${guestToken}`,
        },

      return response.json();
  });
  // 🌍 국가/언어 변경 핸들러 - i18next 연동
    console.log("[TEMP_LANGUAGE_TRACE] handleCountryChange - BEFORE setState:", { prevCountry: selectedCountry, newCountry: country });
    localStorage.setItem("summon_country", country);
    // 🌐 i18next 언어 변경 (localStorage 자동 저장)
    i18n.changeLanguage(langCode);

    queryClient.invalidateQueries({ queryKey: ["/api/news"] });
  };
  // 📈 Stock Search 핸들러 (디바운스 검색)
    setStockSearchQuery(value);
    if (stockSearchTimeoutRef.current) {
    }
    if (!value.trim()) {
      setShowStockDropdown(false);
    }
    stockSearchTimeoutRef.current = setTimeout(async () => {
      try {
          `/api/search-stock?q=${encodeURIComponent(value.trim())}`,
        if (!response.ok) throw new Error("Search failed");
        const data = await response.json();
        setShowStockDropdown(true);
        console.error("[StockSearch] Error:", error);
      } finally {
      }
  };
  // 📈 Stock Search 결과 클릭 핸들러
    // 🔄 Step 205: 기존 대화가 있으면 세션 초기화 후 대기
      console.log(
      );
    }
    setShowStockDropdown(false);
    setSearchedTicker(symbol);
    setCurrentNewsForBetting(null);
    // 주식 시세 데이터 불러오기
      const response = await fetch(`/api/stock/quote?ticker=${symbol}`);
      if (data.success && data.data) {
          ticker: symbol,
          changePercent: data.data.changePercent || 0,
        });
        console.log(
        );
    } catch (error) {
    }
    // 대화방 열기: 팔란티어와 유사한 질문 생성
    setMessageInput(question);

      topic: `Stock Search: ${symbol}`,
      countryCode: countryConfig.code,


  const disclaimerContent = useMemo(() => getDisclaimerContent(selectedCountry), [selectedCountry]);
  // 🎯 Shadow Provoker v2: Provoker Items 쿼리 (72h TTL, Freshness Bias)
    id: string;
    category: string;
    badge: string;
    createdAt: string;

    success: boolean;
  }>({
      "/api/provoker/items",
      selectedCountry,
    queryFn: async () => {
        `/api/provoker/items?lang=${countryConfig.languageCode}&region=${selectedCountry}&limit=120`,
      if (!response.ok) throw new Error("Failed to fetch provoker items");
    },
    refetchInterval: 10 * 60 * 1000,

  // 조건: HOME + groupChatId 있음 + 새 세션 (10초 이내) + provoker item 있음 + 1회만
    // 이미 자동 POST 했으면 스킵

    if (viewMode !== "HOME") return;
    // groupChatId가 없으면 스킵 (세션 미생성)

    if (!guestToken) return;
    // 🛡️ V59.0: 세션 시작 후 10초 이내에만 synthetic POST 허용 (기존 대화 복귀 방지)
    if (sessionAge > 10000) {
        `[🎬 WATCH] synthetic POST skipped - session too old (${Math.round(sessionAge / 1000)}s)`,
      return;

    const provokerItems = provokerData?.items || [];

    hasAutoPostedWatchModeRef.current = true;
      provokerItems[Math.floor(Math.random() * provokerItems.length)];

      "%c[🎬 WATCH] synthetic POST triggered",
      `question="${syntheticQuestion.substring(0, 50)}...", groupChatId=${groupChatId}, sessionAge=${Math.round(sessionAge / 1000)}s`,

    setTimeout(async () => {
        const response = await fetch(`/api/embed/${embedCode}/messages`, {
          headers: {
            Authorization: `Bearer ${guestToken}`,
          },
        });

        if (response.status === 409) {
          if (
            errorData.code === "EMBED_SESSION_MISMATCH"
            await handle409SessionMismatch(errorData);
          }
        if (!response.ok) {
            "[🎬 WATCH] synthetic POST failed:",
          );
        }
        console.log(
        );
        // 메시지 캐시 무효화
      queryClient.refetchQueries({
        });
      } catch (error) {
      }
  }, [viewMode, groupChatId, guestToken, provokerData, embedCode, queryClient]);
  // Fallback to hot-keywords if provoker DB is empty
    success: boolean;
      text: string;
      risk: string;
      isFallback?: boolean;
  }>({
    queryFn: async () => {
      if (!response.ok) throw new Error("Failed to fetch hot keywords");
    },
    refetchInterval: 10 * 60 * 1000,
  });
  // 📰 Internal DB QUESTIONS category with hierarchical sub-questions
    id: number;
    headline: string;
    subQuestionsCount: number;
  const { data: internalQuestionsData } = useQuery<{
    questions: InternalQuestion[];
    queryKey: ["/api/news-cards/questions"],
      const response = await fetch("/api/news-cards/questions");
      return response.json();
    staleTime: 5 * 60 * 1000,
  });
  // Merge: Provoker items first, then hot keywords, then internal DB questions
  const hotKeywordsFallback = hotKeywordsData?.keywords || [];

  // 🇺🇸 US: Use ONLY internal DB verdict_question (internalQuestionsFallback)
  const hotKeywords =
      ? internalQuestionsFallback.map((q) => ({
          sourceTier: "verified_cluster" as const,
          safetyLabel: undefined,
          isProvoker: false,
        }))
        ? provokerItemsList.map((item) => ({
            sourceTier: "unverified_buzz" as const,
            safetyLabel: "UNVERIFIED" as const,
            isProvoker: true,
          }))
          ? hotKeywordsFallback.map((kw) => ({
              sourceTier: kw.sourceTier as
                | "unverified_buzz",
              safetyLabel: kw.safetyLabel as "UNVERIFIED" | undefined,
              isProvoker: false,
            }))
              text: q.headline,
              risk: "low" as "low" | "medium" | "high",
              isFallback: true,
              subQuestions: q.subQuestions,


  const clearAutoProvokerAnimation = useCallback(() => {
      clearTimeout(autoProvokerAnimationRef.current);
    }


    // HOME 모드가 아니거나, 사용자가 타이핑 중이거나, 키워드가 없으면 애니메이션 중지
      clearAutoProvokerAnimation();
      setAutoProvokerPhase("waiting");
    }
    const targetText = currentHotKeyword?.text || "";
    const runAnimation = () => {
        case "waiting":
            setAutoProvokerPhase("typing");
          break;
        case "typing":
            autoProvokerAnimationRef.current = setTimeout(
                setAutoProvokerGhostText(
                );
              80 + Math.random() * 40,
          } else {
          }

          autoProvokerAnimationRef.current = setTimeout(() => {
          }, 2500);

          if (autoProvokerGhostText.length > 0) {
              setAutoProvokerGhostText(autoProvokerGhostText.slice(0, -1));
          } else {
              (prev) => (prev + 1) % hotKeywords.length,
            setAutoProvokerPhase("waiting");
          break;
    };
    runAnimation();
    return () => clearAutoProvokerAnimation();
    autoProvokerPhase,
    currentHotKeyword,
    viewMode,
    clearAutoProvokerAnimation,

  const handleHandButtonClick = () => {

    console.log("[🎯 Hierarchical DEBUG] currentHotKeyword:", {
      hasSubQuestions: !!currentHotKeyword.subQuestions,
      embedCode,

    setIsHandAnimating(true);

    setAutoProvokerGhostText("");

    setShowUnverifiedBadge(
        currentHotKeyword.isFallback === true,

    if (
      currentHotKeyword.subQuestions.length > 0
      sessionStorage.setItem(
        JSON.stringify({
          subQuestions: currentHotKeyword.subQuestions,
        }),
      console.log(
        currentHotKeyword.text,
        "items",
      // 🎯 바로 setCurrentSuggestedQuestions에도 설정 + ref 업데이트 (SSE 무시용)
      setHierarchicalQuestionsActive(true);
      suggestedQuestionsReceivedAtRef.current = Date.now();
      // 계층형 질문이 아닌 경우 기존 저장 데이터 제거
      setHierarchicalQuestionsActive(false);
      console.log("[🎯 Hierarchical DEBUG] No subQuestions found");

    setAutoProvokerKeywordIndex((prev) => (prev + 1) % hotKeywords.length);
    mainInputRef.current?.focus();

  const { data: translationsData } = useQuery<{
    translations: Record<string, string>;
    queryKey: ["/api/translations", countryConfig.languageCode],
      const response = await fetch(
      );
      return response.json();
    staleTime: 5 * 60 * 1000, // 5분 캐싱

  const fallbackTranslations: Record<string, string> = {
    placeholder: "Enter a debate topic...",
    send: "Send",
    share: "Share",
    insight: "INSIGHT",
    disclaimer:
    aiInference: "AI Inference",
    loading: "Loading...",
    loadingMessage: "Collecting data... Generating perspective simulation",
    shareCopied: "Share link copied to clipboard.",
    otherPerspectives:
    locale: "en-US",
    recommendedBetting: "Featured Bet",
    completed: "Done",
  };
  const getUITranslation = (key: string): string => {
      translationsData?.translations?.[key] || fallbackTranslations[key] || key
  };
  // 📰 Legacy Google News 쿼리 (fallback용)
    queryKey: ["/api/news", selectedCountry],
      const { hl, gl, ceid } = countryConfig.googleNewsParams;
      if (!response.ok) throw new Error("Failed to fetch news");
    },
    refetchInterval: 10 * 60 * 1000,
  });
  // 📰 NEW: Internal DB-based news query
    id: number;
    categoryId: string;
    summary: string | null; // 🔧 Step 206: hookLine -> summary (DB 필드명과 일치)
    proDescription: string | null;
    conDescription: string | null;
    discussionQuestions: string[];
    sources: Array<{ name: string; url: string }>; // Parser outputs { name, url }
  }
  interface InternalNewsResponse {
    cards: InternalNewsCard[];
  }
  const {
    isLoading: isInternalNewsLoading,
    refetch: refetchInternalNews,
    queryKey: ["/api/news-cards/public", selectedNewsSection],
      const response = await fetch(
      );
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.hint || "Failed to fetch internal news");
      return response.json();
    staleTime: 5 * 60 * 1000, // 5분 캐싱
    retry: 2, // 2회 재시도
  });
  // 📰 Transform internal news cards to NewsItem format for compatibility
    (card, index) => ({
      title: card.headline,
      link: card.sources?.[0]?.url || "",
      source: card.sources?.[0]?.name || "Internal", // Use 'name' not 'title'
      section: card.categoryName, // Use categoryName from DB
      categoryId: card.categoryId,
      sideA: card.proHeadline || undefined,
      briefingA: card.proDescription || undefined,
      titleType: "conflict" as const,
      subQuestions: card.subQuestions || [],
  );
  const isEmptyCategory =
  const hasLoadError = !!internalNewsError;
    "현재 이 카테고리에 뉴스가 없습니다. (No news in this category)";
    "데이터를 불러오는 데 실패했습니다. (Failed to load data)";
  const disambiguateMutation = useMutation({
      // 🛡️ Step 126: 요청 시작 시점의 epoch 캡처
      const startSessionId = chatSessionIdRef.current;
      const response = await fetch(`/api/embed/${embedCode}/disambiguate`, {
        headers: {
          Authorization: `Bearer ${guestToken}`,
        },
      });
      if (!response.ok) {
        throw new Error(error.message || "Failed to search character");
      const serverData = await response.json();
        ...serverData,
        _clientSessionId: startSessionId,
    },
    onSuccess: (data: {
      candidates: Candidate[];
      _clientSessionId: string;
      // 🛡️ Step 126: Epoch Guard - 세션이 바뀌었으면 응답 폐기
        data._clientEpoch !== sessionEpochRef.current ||
      ) {
          `[🛡️ Step 126] disambiguateMutation response discarded - epoch mismatch`,
        return;
      if (data.status === "unique" && data.candidates.length > 0) {
          confirmCharacterMutation.mutate(data.candidates[0]);
      } else if (
        data.candidates.length > 0
        setCandidatesList(data.candidates);
      } else {
        toast({
          description: "다른 이름을 시도해 주세요.",

    },
      // 에러 발생 시 pendingQuestion 초기화
      toast({
        description: error.message || "인물 검색에 실패했습니다.",
      });
    },

    mutationFn: async (params: {
      occupation?: string;
      activePeriod?: string;
      const response = await fetch(`/api/embed/${embedCode}/detailed-search`, {
        headers: {
          Authorization: `Bearer ${guestToken}`,
        },
      });
      if (!response.ok) {
        throw new Error(error.message || "Failed to search character details");
      return response.json();
    retry: false,
      status: "matched" | "new";
      dbCandidates: any[];
      // 초기화
      setOccupation("");
      setActivePeriod("");
      // matched든 new든 모두 confirmCharacterMutation 호출
      if (data.status === "matched") {
          title: "기존 NODE 발견",
        });
      } else {
          title: "신규 NODE 확인",
        });
      }
      const candidate: Candidate = {
        primaryDescriptor: data.profile.primaryDescriptor,
        confidence: data.profile.confidence || 1.0,
      };
      confirmCharacterMutation.mutate(candidate);
    onError: (error: any) => {
        title: "오류",
        variant: "destructive",

  });
  const confirmCharacterMutation = useMutation({
      // 🛡️ Step 126: 요청 시작 시점의 epoch 캡처
      const startSessionId = chatSessionIdRef.current;
      const response = await fetch(
        {
          headers: {
            Authorization: `Bearer ${guestToken}`,
          },
        },
      if (!response.ok) {
        throw new Error(error.message || "Failed to create character");
      const serverData = await response.json();
        ...serverData,
        _clientSessionId: startSessionId,
    },
    onSuccess: async (data: {
      selectedAgentIds?: number[];
      _clientSessionId: string;
      // 🛑 Step 122: "홈으로" 버튼 클릭 후에는 캐시 업데이트 차단
        console.log(
        );
      }
      if (
        data._clientSessionId !== chatSessionIdRef.current
        console.log(
        );
      }

      if (
        !data.selectedAgentIds.includes(data.agent.id)
        try {
            method: "POST",
              "Content-Type": "application/json",
              Origin: window.location.origin,
            body: JSON.stringify({ agentId: data.agent.id }),

          console.error("Failed to auto-select agent:", error);
      }
      await // 🛡️ V593.0: refetchQueries로 변경 - invalidateQueries는 즉시 refetch를 보장하지 않음
        queryKey: [`/api/embed/${embedCode}/agents`],

        queryKey: [`/api/embed/${embedCode}/agents`],

        onAgentsUpdate();
      toast({
        description: `${data.agent.name} NODE가 활성화되었습니다.`,

      // 질문 예시로부터 생성된 경우 자동으로 질문 전송
      if (
        data.agent.name === pendingQuestionRef.current.characterName
        const questionToSend = pendingQuestionRef.current.question;

        setTimeout(() => {
          const freshMessages = messagesRef.current;
          lastMessageIdWhenSent.current = lastMsg?.id ?? 0;
            `[🔄 LOADING START] Step 28: Stored lastMessageId=${lastMessageIdWhenSent.current}`,


    const initialExpectedTurns = Math.max(1, Math.round(scenarioTargetTokens / 400));
    // 🎬 V641: Scene 2+ 로딩 오버레이에 올바른 Scene 번호 설정
    setIsWaitingForResponse(true);

          userHasScrolledUpRef.current = false;
          responseSessionRef.current = {
            lastSeenMessageId: lastMsg?.id ?? 0,
          isProgrammaticScrollRef.current = false;

        }, 300);
    },
      pendingQuestionRef.current = null;
        title: "오류",
        variant: "destructive",

  });
  const sendMessageMutation = useMutation({
      // 🔧 V641.31: 새 콘텐츠 생성 시작 시 activeGroupChatIdRef 리셋
        (window as any).__activeGroupChatIdRef.current = null;
        console.log(`[🔄 V641.31 RESET] activeGroupChatIdRef 리셋 (새 콘텐츠 생성 시작)`);
      
      initDuptraceRunId();
      if (watchStateRef.current === "running") {
      }
      // 🛡️ Step 126: 요청 시작 시점의 epoch 캡처
      const startSessionId = chatSessionIdRef.current;
      // 🛑 Step 86: 병렬 요청 지원 AbortController

        const response = await fetch(`/api/embed/${embedCode}/messages`, {
          headers: {
            Authorization: `Bearer ${guestToken}`,
          },
          signal: controller.signal,

        if (response.status === 409) {
          if (
            errorData.code === "EMBED_SESSION_MISMATCH"
            await handle409SessionMismatch(errorData);
          }
        if (!response.ok) {
          throw new Error(error.message || "Failed to send message");
        const serverData = await response.json();
          ...serverData,
          _clientSessionId: startSessionId,
      } finally {
      }
    retry: false,
      if (!isComponentMountedRef.current) return; // 🛑 Step 86: 마운트 체크
      if (isResettingRef.current) {
          "[🛑 Step 122] sendMessageMutation.onSuccess blocked by isResettingRef",
        return;
      // 🛡️ Step 126: Epoch Guard - 세션이 바뀌었으면 응답 폐기
        data._clientEpoch !== sessionEpochRef.current ||
      ) {
          `[🛡️ Step 126] sendMessageMutation response discarded - epoch mismatch`,
        return;
      setMessageInput("");
      queryClient.refetchQueries({
      });

    onError: (error: any) => {
      if (error.name === "AbortError") {
          "[🛑 ABORTED] sendMessageMutation cancelled by user navigation",
        return;
      if (!isComponentMountedRef.current) return;
      setIsWaitingForResponse(false);
      lastMessageIdWhenSent.current = -1;
        title: "오류",
        variant: "destructive",

  });
  // 🎬 시나리오 기반 질문 처리 Mutation
  const scenarioMutation = useMutation({
      question,
      originalTopic,
      isFromSpeakerChip,
      languageCode,
      displayTopic,
      newsCardSnapshot,
      clientRequestId,
    }: {
      mainCharacter?: string;
      isFollowUp?: boolean; // 🎯 Step 58: 후속 질문 여부
      sourceUrl?: string; // 🎯 Step 82: URL 기반 캐싱용 뉴스 원본 URL
      selectedCountry?: string; // 🌍 V530.5: 서버 언어 결정용 국가 코드
      searchQuery?: string; // 🎯 Dual-Track: Original Title for Search
      // 🎯 Step 19: Threaded Reply - 특정 캐릭터에게 직접 질문
        messageId: number;
        agentId?: number;
      };
      scenarioContext?: {
        location?: string;
        plot?: string;
        genre?: string;
        targetTokens?: number;
        visualNarrative?: boolean;
        currentSceneLabel?: string;
      }; // 🎬 V520.10: Director Mode Context + visualNarrative flag
      // 🎬 V59.0: 사용자 입력 시 Watch Mode 중단
        stopWatchLoop();

      const startEpoch = sessionEpochRef.current;

      const controller = registerAbortController();
      // 🔧 V648.2: 재시도를 위해 payload 저장
        question,
        originalTopic,
        isFromSpeakerChip,
        languageCode,
        displayTopic,
        newsCardSnapshot,
        clientRequestId,
      };

        const response = await fetch(`/api/embed/${embedCode}/scenario`, {
          headers: {
            Authorization: `Bearer ${guestToken}`,
          },
            question,
            originalTopic,
            isFromSpeakerChip,
            languageCode,
            displayTopic,
            newsCardSnapshot,
            clientRequestId,
          }),
        });
        // 🛡️ V62.1 BLOCK E: 409 세션 불일치 시 복구 플로우
          const errorData = await response.json();
            errorData.code === "EMBED_GROUPCHAT_MISMATCH" ||
          ) {
            throw new Error("SESSION_MISMATCH"); // mutation 중단
        }
          const error = await response.json();
        }
        // 🛡️ Step 126: 클라이언트측 epoch 정보를 응답에 추가
          ...serverData,
          _clientSessionId: startSessionId,
      } finally {
      }
    retry: false,
      if (!isComponentMountedRef.current) return; // 🛑 Step 86: 마운트 체크
      // 🔧 V648.2: 성공 시 에러 상태 클리어
      
      // 원자적으로 두 가지 조건을 동시에 해제
      const prevRegeneration = regenerationStartIndexRef.current;
      
      viewModeRef.current = "CHAT";
      console.log(`[✅ V596] All guards cleared: viewMode=${prevViewMode}->CHAT, regeneration=${prevRegeneration}->null`);
      if (isResettingRef.current) {
          "[🛑 Step 122] scenarioMutation.onSuccess blocked by isResettingRef",
        return;
      // 🛡️ Step 126: Epoch Guard - 세션이 바뀌었으면 응답 폐기
        data._clientEpoch !== sessionEpochRef.current ||
      ) {
          `[🛡️ Step 126] scenarioMutation response discarded - epoch mismatch (${data._clientEpoch} vs ${sessionEpochRef.current})`,
        return;
      setMessageInput("");
      if (data?.poolId) {
        console.log(`[🧠 Step 51] Knowledge Pool ID 저장: ${data.poolId}`);

      if (data?.declined === true && data?.declinedCharacter) {
        isWaitingForResponseRef.current = false;
        // 인물이 해당 주제에 대해 발언한 기록이 없음
          title: "NODE 소환 불가",
          variant: "default",

          `[🎯 Step 59] Character "${data.declinedCharacter}" declined - no verified statement`,
        // 메시지 새로고침 (거부 메시지가 브로드캐스트되었을 수 있음)
      queryClient.refetchQueries({
        });
        return;

      if (
        data?.errorCode === "NO_PERSPECTIVES_FOUND"
        setIsWaitingForResponse(false);
        lastMessageIdWhenSent.current = -1;
        const isFollowUpError = displayedMessages.length > 0;
          title: "NODE 소환 불가",
            ? "이 후속 질문에 해당하는 NODE를 찾을 수 없습니다. 다른 질문을 시도해주세요."
          variant: "default",

          "[🎭 Step 58] No perspectives found - immersive message shown",
        return;

      if (loadingStartTimeRef.current > 0) {
        const contentText = data?.content || data?.response || data?.message || '';
          ? contentText.split(/\s+/).filter((w: string) => w.length > 0).length 
        trackFirstSceneSuccess(loadingStartTimeRef.current, wordCount);
      }
      // 🎬 V613.1: isWaitingForResponse 해제를 displayedMessages AI 메시지 도착까지 지연
      console.log("[🎬 V613.1] isWaitingForResponse 해제 지연 - displayedMessages에 AI 메시지 도착 시 해제됨");
      // 🔧 Fix: 로딩은 mutation 호출 전에 설정됨 (여기서 제거)
      queryClient.refetchQueries({
      });
      // 🎬 V639: Scene 2+ 로딩 오버레이 강제 숨김 (24초 후)
      if (generatingSceneNumber !== null && generatingSceneNumber >= 2) {
          console.log("[V639] Force clearing Scene 2+ loading state after 24s");
          isWaitingForResponseRef.current = false;
          setGeneratingSceneNumber(null);
          generationStartCountRef.current = 0;
      }
    },
      // 🛑 Step 86: AbortError는 무시 (사용자가 네비게이션으로 취소한 경우)
        console.log(
        );
      }
      if (isResettingRef.current) return; // 🛑 Step 122
      // 🔧 V648.2: 모든 로딩 상태 즉시 정리
      setGenerationProgress(null);
      indicatorHideTriggeredRef.current = true;
      
      setScenarioError({
        lastPayload: lastScenarioPayloadRef.current,
      });

      lastMessageIdWhenSent.current = -1; // Step 28: 에러 시 리셋 (-1 = 미설정)
      // 🎭 Step 57 + Step 58: 몰입감 있는 에러 메시지
        error.message || "시나리오를 생성하는 중 오류가 발생했습니다.";
        errorMessage.includes("관점") ||
        errorMessage.includes("perspective") ||

      const characterMatch = errorMessage.match(
      );

      if (isNoCharactersError && characterName) {
      } else if (isNoCharactersError) {
          "해당 NODE는 이 질문에 대한 관련 정보가 없어 소환되지 않았습니다.";
        description = errorMessage;

        title: isNoCharactersError ? "NODE 소환 불가" : "시나리오 생성 실패",
        variant: "destructive",

  });
  // 🚀 GA4: Track abandonment if user leaves during first scene generation
    if (!scenarioMutation.isPending) return;
    const handleBeforeUnload = () => {
        const waitedSeconds = Math.floor((Date.now() - loadingStartTimeRef.current) / 1000);
      }
    
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);

  useEffect(() => {
    console.log("[🎬 V599.5] Triggering AI autofill for detailed setup:", pendingDetailedSetupChars);
    const timer = setTimeout(() => {
      setPendingDetailedSetupChars(null);
    return () => clearTimeout(timer);

  // 🎬 V601: 프리셋 기반 AI 자동 채우기 후 콘텐츠 생성
  useEffect(() => {
    console.log("[🎬 V601.12 DEBUG] useEffect triggered:", {
      charCount: pendingOnboardingChars?.length,
      scenarioMutationPending: scenarioMutation.isPending,
      activePreset: activePreset?.labelKey
    
      console.log("[🎬 V601.12 GUARD] No chars or < 2 chars");
    }
      console.log("[🎬 V601.12 GUARD] Already processing (ref=true)");
    }
      console.log("[🎬 V601.12 GUARD] scenarioMutation.isPending");
    }
      console.log("[🎬 V601.12 GUARD] No groupChatId");
    }
    // 🎬 V601.12: 처리 시작 표시 (ref는 리렌더 트리거 안함)
    const capturedChars = [...pendingOnboardingChars];
    // 🎬 V643: 스토리 설정 캡처 (줄거리, 꼭 보고 싶은 장면 등)
    setPendingOnboardingChars(null);
    
    console.log("[🎬 V601.12] ✅ All guards passed! Auto-triggering first scene with characters:", capturedChars, "preset:", capturedPreset?.labelKey);
    if (isMyDeluHomeEnabled()) {
      setViewMode("CHAT");
    }
    // V602: 다국어 설정
    const langCode = effectiveLanguage.split("-")[0].toLowerCase();
    
    const genreLabelsByLang: Record<string, Record<string, string>> = {
      en: { romance: "Romance", possession: "Possession", regression: "Regression", office: "Office", school: "School", fantasy: "Fantasy", comedy: "Comedy", fanfic: "Fanfic" },
      zh: { romance: "浪漫", possession: "附身", regression: "回归", office: "办公室", school: "校园", fantasy: "奇幻", comedy: "喜剧", fanfic: "同人" },
      fr: { romance: "Romance", possession: "Possession", regression: "Régression", office: "Bureau", school: "École", fantasy: "Fantasy", comedy: "Comédie", fanfic: "Fanfic" },
      vi: { romance: "Lãng mạn", possession: "Nhập xác", regression: "Hồi quy", office: "Văn phòng", school: "Học đường", fantasy: "Kỳ ảo", comedy: "Hài", fanfic: "Fanfic" },
      id: { romance: "Romansa", possession: "Kerasukan", regression: "Regresi", office: "Kantor", school: "Sekolah", fantasy: "Fantasi", comedy: "Komedi", fanfic: "Fanfic" },
    const genreLabels = genreLabelsByLang[langCode] || genreLabelsByLang.ko;
    // 🎬 V603: 기본 장르를 "romance"로 설정 - "fanfic"은 메타 픽션 유발
    const genreLabel = genreLabels[effectiveGenre] || genreLabels["romance"] || "로맨스";
    
    // generatedTitle이 없으면 빈 문자열로 시작 (저장 시 검증)
    if (generatedTitle) {
      // Replace {{CHAR_N}} placeholders with actual character names
        officialTitle = officialTitle.replace(new RegExp(`\\{\\{CHAR_${idx + 1}\\}\\}`, "g"), char);
      // 🛡️ V650.2: AI가 {{CHAR_N}} 대신 {{캐릭터명}}을 출력한 경우 방어
      officialTitle = officialTitle.replace(/\{\{([^}]+)\}\}/g, "$1");
    } else {
    }
    // 🎬 V603: 완전한 fanficOptions (정식 [다음] 버튼과 동일) + genre 포함
      tone: fanficOptions.tone || "dramatic",
      trope: fanficOptions.trope || "first_meeting",
      adultIntensity: scenarioFields.adultIntensity || undefined,
    };
    setScenarioFields(prev => ({ 
      title: officialTitle, 
    }));
    setSelectedGenre(effectiveGenre);

    // 🎯 V602 + V609: 첫 씬 생성 진행 상황 오버레이 표시
    const maxTokensForAutoGenerate = 8000;
    setGenerationProgress({ current: 0, total: initialExpectedTurns });
    
    setScenarioTargetTokens(maxTokensForAutoGenerate);
    setIsWaitingForResponse(true);
    generationStartCountRef.current = displayedMessages.length;
    isWaitingForResponseRef.current = true;
    // 🎬 V601.11: 취소 플래그 (cleanup에서 사용)
    
      let aiGeneratedFields = { coreSituation: '', worldview: '', plot: '' };
      // 🎬 V601.1: 항상 AI에게 3개 필드 자동 생성 요청 (프리셋 유무 관계없이)
        // 🎬 V601.7: 프리셋 필드 준비 - 프리셋이 없으면 기본값 또는 fanficOptions 사용
          relationship: capturedPreset.relationship,
          era: capturedPreset.era,
          trope: capturedPreset.trope,
          style: capturedPreset.style,
          relationship: fanficOptions.relationship || undefined,
          era: fanficOptions.time || undefined,
          trope: fanficOptions.trope || undefined,
          style: fanficOptions.style || undefined,
        
        const suggestResponse = await fetch("/api/scenario/suggest", {
          headers: {
            ...(guestToken ? { Authorization: `Bearer ${guestToken}` } : {}),
          body: JSON.stringify({
            topic: "",
            embedCode,
            existingFields: presetFields,
            emptyDropdowns: [],
            adultIntensity: scenarioFields.adultIntensity || undefined,
            isContentCreation: true,
          }),
        
        if (isCancelled) {
          return;
        
          const suggestData = await suggestResponse.json();
            coreSituation: suggestData.coreSituation || '',
            plot: suggestData.plot || '',
          console.log("[🎬 V601.2] AI generated fields:", aiGeneratedFields);
          // 🔧 V648.1 HOTFIX: 레이스 컨디션 방지 - suggestData.title을 local로 캡처
          
          // V651: AI가 {{CHAR_N}} 없이 실제 이름(영어/한글)을 사용한 경우 거부
            const hasPlaceholders = /\{\{CHAR_\d+\}\}/.test(suggestedRawTitle);
              setGeneratedTitle(suggestedRawTitle);
            } else {
            }
            console.log(`[🏷️ V648.1] Skipping suggest title - already exists: ${generatedTitle}`);
          
          // 1순위: suggest에서 받은 title 치환
          // 3순위: fallback (빈값 방지 안전장치)
          let questionTitle = "";
            // {{CHAR_N}} 플레이스홀더를 실제 캐릭터명으로 치환
            capturedChars.forEach((char: string, idx: number) => {
            });
            questionTitle = questionTitle.replace(/\{\{([^}]+)\}\}/g, "$1");
          
          if (!questionTitle.trim()) {
            questionTitle = `${charsPart} ${genreLabel}`.trim();
          }
          // 🔧 V648.1 HOTFIX: 하드 가드 - 어떤 경우에도 빈값 금지
            questionTitle = "새로운 이야기";
          }
          // 🔧 V648.1 HOTFIX: 로컬 변수에 저장 (scenarioMutation에서 사용)
          (aiGeneratedFields as any).suggestedRawTitle = suggestedRawTitle; // 디버그용
            questionTitle, 
            rawTitleToUse,
          });
          if (!isCancelled) {
              ...prev,
              worldview: aiGeneratedFields.worldview,
            }));
        } else {
        }
        console.error("[🎬 V601.2] AI suggest error:", error);
      
      if (isCancelled) {
        return;
      
      // 🎬 V601.8: 프리셋 필드를 fanficOptions에 병합
        ...effectiveFanficOptions,
          relationship: capturedPreset.relationship,
          time: capturedPreset.era,
        } : {}),
      
      const finalQuestionTitle = (aiGeneratedFields as any).questionTitle || officialTitle || "새로운 이야기";
      
      if (!finalQuestionTitle.trim()) {
      }
      
        safeQuestionTitle, 
        characters: capturedChars,
      });
      scenarioMutation.mutate({
        languageCode: effectiveLanguage,
        scenarioContext: {
          genre: effectiveGenre,
          forceMaxTokens: maxTokensForAutoGenerate,
          visualNarrative: true,
          coreSituation: aiGeneratedFields.coreSituation,
          plot: aiGeneratedFields.plot,
          userPlotSummary: capturedStorySettings?.plotSummary || null,
          userLocation: capturedStorySettings?.location || null,
          userTrope: capturedStorySettings?.trope || null,
        },
      
      onboardingProcessingRef.current = false;
    };
    generateWithPreset();
    // 🎬 V601.12: 클린업 함수 - 언마운트 시에만 ref 리셋 (의존성 변경으로 인한 취소 방지)
    // cleanup이 호출되면 진행 중인 API 호출이 취소되는 문제 방지
      // 🎬 V601.12: 언마운트 시에만 ref 리셋 - 다음 세션을 위해
    };
  // 🎯 V81.6: 자동 티키타카 시스템 상수 및 refs (expandSpeakerMutation보다 먼저 선언)
  const autoDialogueTurnCountRef = useRef<number>(0);
  const triggerAutoDialogueRef = useRef<
  >(null);
  // 🎭 Step 46: Speaker Chips - 발언자 목록 가져오기
    mutationFn: async () => {

        method: "POST",
          "Content-Type": "application/json",
          Origin: window.location.origin,
        body: JSON.stringify({
          languageCode: COUNTRY_CONFIGS[selectedCountry]?.languageCode || "ko",
      });
      if (!response.ok) throw new Error("Failed to fetch speakers");
    },
      setLoadingSpeakers(false);
      // speakersLoadedRef가 false이면 이미 새 질문이 시작되었다는 의미
        console.log(
        );
      }
        // 🎯 Step 225 Fix: OBJECTIVE_SUMMARY 관련 항목 필터링
          (s: RecommendedSpeaker) =>
            !s.name.includes("SUMMARY") &&
        );
        console.log(
        );
    },
      setLoadingSpeakers(false);
    },

  const expandSpeakerMutation = useMutation({
      if (!groupChatId) throw new Error("No group chat ID");
      // 🛑 Step 86: 병렬 요청 지원 AbortController

        // 🎭 Step 46 Fix: chat_history를 함께 전송 (백엔드에서 대화 맥락 파악용)
          id: msg.id,
          agentName: msg.agentName || null,
          createdAt: msg.createdAt,

          method: "POST",
            "Content-Type": "application/json",
            Origin: window.location.origin,
          body: JSON.stringify({
            speakerName: speaker.name,
            isExisting: speaker.isExisting,
            poolId: knowledgePoolId, // 🧠 Step 51 Fix: Deep Search용 Pool ID 전달
            // 🎯 Step 210: 점진적 활성화용 추가 파라미터
            useProxyCharacter: speaker.useProxyCharacter,
          signal: controller.signal,

          const error = await response.json();
        }
      } finally {
      }
    onSuccess: (data) => {
      setIsWaitingForResponse(false);
      setExpandingSpeaker(null);
      // 🚫 Step 60 Strict Fact-Check: Handle SUMMON_FAILED
        const failedName = data.name || "해당 NODE";
        const systemMessage = {
          content: `🚫 ${failedName} NODE가 소환되지 않았습니다.`,
          agentName: "System",
          senderName: null,
          sources: null,
        };
        setDisplayedMessages((prev) => [...prev, systemMessage as any]);
          title: "NODE 소환 불가",
          variant: "destructive",

      }
      // 🛡️ V593.0: refetchQueries로 변경 - invalidateQueries는 즉시 refetch를 보장하지 않음
        queryKey: ["embed", embedCode, "messages", chatSessionIdRef.current],


      const respondedSpeaker = data.speakerName || data.name;
        respondedSpeaker &&
      ) {
        setTimeout(() => {
            !autoDialogueActiveRef.current &&
          ) {
          }
      } else {
        autoDialogueTurnCountRef.current = 0;
    },
      // 🛑 Step 86: AbortError는 무시 (사용자가 네비게이션으로 취소한 경우)
        console.log(
        );
      }
      setIsWaitingForResponse(false);
      setExpandingSpeaker(null);
        title: "발언 생성 실패",
          error.message || "추가 발언을 생성하는 중 오류가 발생했습니다.",
      });
    },

  // 이전 세션의 speakersLoadedRef가 남아있으면 새 세션에서 칩이 로드되지 않는 버그 수정
  const prevGroupChatIdForChipsRef = useRef<number | null>(null);
    // 🛡️ 무한 루프 방지: 실제로 groupChatId가 변경되었을 때만 리셋
      console.log(
      );
      speakersLoadedRef.current = false;
      setSpeakerChips((prev) => (prev.length > 0 ? [] : prev));
      // 🔵 useSSE 훅의 activeGroupChatIdRef 동기화를 위해 커스텀 이벤트 발송
      if (groupChatId) {
          `[🔵 activeGroupChatChange] Dispatching event for groupChatId: ${groupChatId}`,
        window.dispatchEvent(
            detail: { groupChatId },
        );
    }

  // HMR이나 페이지 새로고침 후에도 칩이 로드되도록 함
    console.log(`[🎯 Step 70] Component mounted - resetting speakersLoadedRef`);
    // 마운트 시에는 칩을 비우지 않음 - 이미 있는 칩이 있을 수 있음

  useEffect(() => {
      isWaitingForResponse ||
      scenarioMutation.isPending
      // 🎯 Step 69: 응답 대기 시 칩 삭제하지 않음 - 팔로업 시 기존 칩 보존
      speakersLoadedRef.current = false;
  }, [
    sendMessageMutation.isPending,
  ]);
  // 🎭 Step 46-2 v2: 메시지에서 직접 suggestionChips 읽기 (마지막 사용자 질문 이후만 검색)
  useEffect(() => {

    if (messages.length === 0) {
        // console.log(`[🎭 Step 46] GUARD: messages empty, resetting speakerChips`);
      }
    }
    // 응답 대기 중이면 로드 안함
      isWaitingForResponse ||
      scenarioMutation.isPending
      // console.log(`[🎭 Step 46] GUARD: waiting for response, skipping`);
    }
    // 🎭 Step 50 Fix: 마지막 사용자 메시지 찾기 (senderId가 있는 메시지 = 사용자 질문)
    let lastUserMessageIndex = -1;
      // 사용자 메시지: senderId가 있거나 guestToken이 있고 agentName이 없는 경우
        messages[i].senderId ||
      ) {
        break;
    }
    // 마지막 사용자 메시지 이후의 AI 메시지만 카운트
      lastUserMessageIndex >= 0
        : messages;
    const aiMessagesAfterQuestion = messagesAfterLastQuestion.filter(
    );
    // console.log(`[🎭 Step 46 v2] lastUserIdx: ${lastUserMessageIndex}, AI after: ${aiMessagesAfterQuestion.length}, speakerChips: ${speakerChips.length}`);
    // 🎭 Step 46 New: 마지막 사용자 질문 이후의 메시지에서만 suggestionChips 찾기
      const msg = messages[i];
      if (
        Array.isArray(msg.suggestionChips) &&
      ) {
          `[🎭 Step 46] Found suggestionChips in message ${msg.id}: ${msg.suggestionChips.length} chips`,

        const convertedSpeakers: RecommendedSpeaker[] = msg.suggestionChips.map(
            name: chip.name,
            reason: chip.desc || "",
            speaker_icon: chip.action === "more_info" ? "💬" : "🆕",
          }),

        // speakersLoadedRef 없이 현재 speakerChips가 비어있거나 새 칩이 있으면 업데이트
        setSpeakerChips((prev) => {
          const newChips = convertedSpeakers.filter(
          );
          // 현재 칩이 비어있으면 전체 설정, 새 칩이 있으면 왼쪽에 누적
            console.log(
            );
          }
            // 🆕 Step 113: 새로운 speaker에 isNew 플래그 설정 -> NEW 뱃지 표시용
              ...chip,
            }));
              `[🎭 Step 112] Adding ${newChips.length} NEW chips to LEFT of existing ${prev.length} chips`,
            return [...newChipsWithFlag, ...prev];
          return prev;

      }

    // 🎯 Step 100c Fix: 마지막 사용자 질문 이후 AI 메시지가 2개 이상이면 토론 완료로 판단 (기존 4개 -> 2개로 완화)
    const isDebateComplete =
      lastMessage?.agentName &&
      lastMessage?.content?.length > 50;
    // 🎯 Step 70 Fix: speakerChips가 비어있고 로딩 중이 아니면 API fallback 호출
      groupChatId &&
      !loadingSpeakers &&
    ) {
        `[🎭 Step 46] No embedded chips, fallback to API: ${aiMessagesAfterQuestion.length} AI messages`,
      // 🎯 Step 100c Fix: API 호출 전에 로드 플래그 설정 (stale-response 가드 통과용)
      setLoadingSpeakers(true);
    }
    messages,
    groupChatId,
    scenarioMutation.isPending,
    loadingSpeakers,

  const addUserSelectionMessage = (
    speakerTitle?: string,
  ) => {
      id: Date.now() + Math.random(), // 고유 ID
        ? `📢 ${speakerName} 호출`
      createdAt: new Date().toISOString(),
      agentId: null,
      senderName: null,
      sources: null,
    setDisplayedMessages((prev) => [...prev, selectionMessage as any]);

  const handleSpeakerChipClick = async (speaker: RecommendedSpeaker) => {

    if (watchStateRef.current === "running") {
      stopWatchLoop();

    const currentClickCount = speakerClickCounts[speaker.name] || 0;

    setSpeakerClickCounts((prev) => ({
      [speaker.name]: newClickCount,

    const speakerCategory = speaker.title
      : null;

    if (speakerCategory || isAlreadyActivated) {
      addUserSelectionMessage(speaker.name, speaker.title, false);

    const initialExpectedTurns = Math.max(1, Math.round(scenarioTargetTokens / 400));
    // 🎬 V641: Scene 2+ 로딩 오버레이에 올바른 Scene 번호 설정
    setIsWaitingForResponse(true);
      userHasScrolledUpRef.current = false;
      const lastMsg = messages[messages.length - 1];
        active: true,
      };
      scrollCountDuringLoadingRef.current = 0;
      expandSpeakerMutation.mutate(speaker);
    }
    // 🎯 Step 210: 비활성화 상태에서의 점진적 활성화 로직
      // 첫 번째 클릭: 기존 자 V�로 답변 시도
        `[🎯 Step 210] First click on inactive speaker: ${speaker.name}, attempting response with existing data`,
      // 🎯 V81.5: 사용자 선택 메시지 추가 (오른쪽 말풍선)

      // 🎯 V599.2: 첫 씬 생성 진행 상황 오버레이 표시
    setGenerationProgress({ current: 0, total: initialExpectedTurns });
    
      isWaitingForResponseRef.current = true;
      firstResponseReceivedRef.current = false;
      responseSessionRef.current = {
        lastSeenMessageId: lastMsg?.id ?? 0,
      isProgrammaticScrollRef.current = false;
      setExpandingSpeaker(speaker.name);
      expandSpeakerMutation.mutate(speaker);
      // 두 번째 클릭: 해당 인물 관련 추가 검색 실행
        `[🎯 Step 210] Second+ click on inactive speaker: ${speaker.name}, searching for related data...`,
      setSearchingSpeaker(speaker.name);
      try {
          messages
            .slice(-1)[0]?.content || "";
        const response = await fetch("/api/speaker-search", {
          headers: { "Content-Type": "application/json" },
            speakerName: speaker.name,
            context: lastUserQuestion,
          }),

        const result = await response.json();
        if (result.hasData) {
          console.log(
          );

    const initialExpectedTurns = Math.max(1, Math.round(scenarioTargetTokens / 400));
    // 🎬 V641: Scene 2+ 로딩 오버레이에 올바른 Scene 번호 설정
    setIsWaitingForResponse(true);
          userHasScrolledUpRef.current = false;
          const lastMsg = messages[messages.length - 1];
            active: true,
          };
          scrollCountDuringLoadingRef.current = 0;
          // 검색된 자료와 함께 mutation 호출
            ...speaker,
          });
        } else {
          console.log(
          );
          // 🎯 V599.2: 첫 씬 생성 진행 상황 오버레이 표시
    setGenerationProgress({ current: 0, total: initialExpectedTurns });
    
          isWaitingForResponseRef.current = true;
          firstResponseReceivedRef.current = false;
          responseSessionRef.current = {
            lastSeenMessageId: lastMsg?.id ?? 0,
          isProgrammaticScrollRef.current = false;
          setExpandingSpeaker(speaker.name);
          expandSpeakerMutation.mutate({ ...speaker, useProxyCharacter: true });
      } catch (error) {
        // 에러 시에도 프록시 모드로 폴백
        // 🎯 V599.2: 첫 씬 생성 진행 상황 오버레이 표시
    setGenerationProgress({ current: 0, total: initialExpectedTurns });
    
        isWaitingForResponseRef.current = true;
        expandSpeakerMutation.mutate({ ...speaker, useProxyCharacter: true });
        setSearchingSpeaker(null);
    }

  const summonInProgressRef = useRef<string | null>(null);
  // 🎯 V81.6: triggerAutoDialogueRef에 실제 함수 할당
    // 이미 자동 대화 중이거나 최대 턴 도달 시 종료
      autoDialogueActiveRef.current ||
    ) {
        `[🎯 V81.6 AUTO-DIALOGUE] Stopping - active: ${autoDialogueActiveRef.current}, turns: ${autoDialogueTurnCountRef.current}`,
      autoDialogueTurnCountRef.current = 0;
    }
    // 대화 가능한 다른 스피커 찾기 (마지막 발언자 제외)
      (s) =>
        (activatedSpeakers.has(s.name) || s.title), // 활성화되었거나 카테고리가 있는 스피커

      console.log(
      );
      return;

    const nextSpeaker = availableSpeakers[0];
      `[🎯 V81.6 AUTO-DIALOGUE] Turn ${autoDialogueTurnCountRef.current + 1}: ${nextSpeaker.name} responding to ${lastSpeakerName}`,

    autoDialogueTurnCountRef.current += 1;
    // 잠시 대기 후 다음 스피커 응답 (자연스러운 대화 흐름)


    const initialExpectedTurns = Math.max(1, Math.round(scenarioTargetTokens / 400));
    // 🎬 V641: Scene 2+ 로딩 오버레이에 올바른 Scene 번호 설정
    setIsWaitingForResponse(true);
    setExpandingSpeaker(nextSpeaker.name);
    // 스크롤
      messagesContainerRef.current?.scrollTo({
        behavior: "smooth",


    // 다음 스피커 응답 트리거
      onSettled: () => {
      },


  // 🎯 Step 59 Fix: isFromSpeakerChip 플래그 추가 - 스피커 칩에서 온 질문은 Deep Search 리셋 안함
  // 🎯 Dual-Track: displayTopic (AI Hook for Persona) + searchQuery (Original Title for Search)
  // 🎯 Step 19: replyToData - Threaded Reply용 (특정 캐릭터 직접 질문)
    question: string,
    sourceUrl?: string,
    searchQuery?: string,
    replyToData?: {
      agentName: string;
      content: string;
  ) => {
    // V620 DISABLED:     const currentSceneCount = sceneHistory.length;
    // V620 DISABLED:     // 8씬 이후 차단
    // V620 DISABLED:       setShowSceneLimitModal(true);
    // V620 DISABLED:     }
    // V620 DISABLED:     // 6-7씬 경고 (토스트 표시 후 계속 진행)
    // V620 DISABLED:       toast({
    // V620 DISABLED:         description: t('callnask:sceneWarning.recommendConclude'),
    // V620 DISABLED:         duration: 4000,
    // V620 DISABLED: 
    // V620 DISABLED:     
    if (
      isWaitingForResponse ||
      scenarioMutation.isPending ||
      confirmCharacterMutation.isPending
      return;

    isWaitingForResponseRef.current = true;
    if (!question.trim()) return;
    // 🎯 V87.9: 사용자 직접 입력 시 워치모드 즉시 정지
      console.log("[WATCH] Stopping due to user question submission");
    }
    // 🛑 Step 122: 새 질문 시작 시 리셋 플래그 해제

    // 대화방 입력창에 원래 질문이 남아있는 문제 수정

    // 🎬 V161.5: viewModeRef.current도 동기적으로 업데이트해야 메시지 표시 useEffect(6545)에서
    if (viewMode === "HOME") {
        "[🏠 Step 123] New question submitted, switching to CHAT mode",
      setViewMode("CHAT");
      // 🎬 V599.1: 첫 씬 자동 생성 트리거 - 캐릭터 설정 후 자동으로 첫 씬 생성
    }
    // 🎯 Step 16: 새 토론 시작 시 티저 리셋
    setTeaserVisible(false);
    setActiveDeepDive(null);
    // 🔧 V655: SSE 구독 확인 (서버 재시작 후 스트리밍 보장)
      const roomKey = `gc_${currentGroupChatId}`;
        if (!subscribed) {
        }
    }
    // 🎯 Task 3: activeRequestId 생성 및 대기 상태 머신 시작
    activeRequestIdRef.current = newRequestId;

    if (suggestedQuestionsFallbackTimerRef.current) {
    }
      // 🎯 계층형 질문: hierarchicalQuestionsActive가 true면 폴백 적용하지 않음 (DB subQuestions 보존)
        console.log(
        );
        return;
      if (
        isAwaitingSuggestedQuestions
        console.log("[SUGGESTED] fallback_safe_pool", {
        });
        // 🌐 V38.0: Multi-language Safe Pool fallback questions
          countryConfig.languageCode === "ko"
                "이 사안에 대해 더 자세히 알려줘",
                "앞으로 어떻게 될까?",
            : countryConfig.languageCode === "ja"
                  "この件についてもっと詳しく教えて",
                  "今後どうなるかな?",
              : [
                  "Analyze from a different perspective",
                ];
        setIsAwaitingSuggestedQuestions(false);
    }, 3000);
    // 🧹 Ghost Data Fix: 수동 입력 질문 시에만 이전 추천 질문 초기화 (cross-room bleed 방지)
    // 🎯 계층형 질문: hierarchicalQuestionsActive가 true일 때도 초기화하지 않음 (DB subQuestions 보존)
      console.log("[SUGGESTED] cleared", { activeRequestId: newRequestId });
      setCurrentSuggestedQuestions([]);
      // 이전 뉴스 카드의 suggestedQuestions 및 deepDiveQuestions가 새 검색에 표시되는 것 방지
      setCurrentDeepDiveQuestions(null);
      console.log(
      );

    // DB 하위 질문은 팔로업 팝오버에서 계속 표시되어야 함
    // sessionStorage 및 상태는 유지하여 팔로업 시 카테고리 레이블 없이 표시
      "[🎯 Hierarchical] Keeping hierarchical questions for follow-up display",

    if (newsCardSnapshot?.section) {
        money: "ECONOMY",
        business: "ECONOMY",
        stock: "ECONOMY",
        entertainment: "ENTERTAINMENT",
        politics: "POLITICS",
        tech: "TECH",
        popcorn: "SOCIETY",
      };
        sectionToCategory[newsCardSnapshot.section.toLowerCase()] || "ECONOMY";
      console.log(
      );


    const lastMsg = messages[messages.length - 1];
    console.log(
    );
    // 🎯 Step 69: 팔로업 질문 시 기존 speaker chips 보존
    const isFollowUp = displayedMessages.length > 0;
      setSpeakerChips([]);
    // speakersLoadedRef는 리셋하여 새 칩 로드 허용


    const initialExpectedTurns = Math.max(1, Math.round(scenarioTargetTokens / 400));
    // 🎬 V641: Scene 2+ 로딩 오버레이에 올바른 Scene 번호 설정
    setIsWaitingForResponse(true);

    // AI 메시지만 카운트하여 정확한 baseline 설정
      (m) =>
        m.senderId !== "user-selection" &&
        !m.agentName.includes("METADATA"),
    generationStartAiMessageCountRef.current = currentAiCount;
    const expectedTurns = selectedGenre
      : 12;
    // 🎬 V552.1: 재생성 중(edit 모드)일 때는 이미 설정된 Scene 번호 유지
    if (regeneratingSceneIndex === null) {
    }
    // 🎯 Step 204 v13: 새 질문 전송 시 스크롤 상태 리셋
    firstResponseReceivedRef.current = false;
      active: true,
    };
    scrollCountDuringLoadingRef.current = 0; // 스크롤 카운트 리셋
    // 🧠 Step 51 Fix: Deep Search를 위해 원래 질문 저장

    const isFollowUpQuestion = displayedMessages.length > 0;

    if (!isFollowUpQuestion) {
      console.log(
      );
      console.log(
      );

    // 더 유연한 패턴: "X의 Y 의견은?", "X대통령 의견", "X에게 물어볼게" 등
      // 🎯 Step 66: "민희진 대표의 생각은?" - 이름 + 띄어쓰기 + 직함 + 의 + 키워드 (우선순위 높음)
      // "트럼프의 BTS 의견은?" - 이름 + 소유격 + 중간단어 허용 + 키워드
      // "트럼프 BTS 의견" - 이름으로 시작 + 키워드 어딘가에
      // "트럼프대통령 의견" - 이름 + 직함 (붙어있는 형태) + 키워드
      // "X에게 물어볼게" 패턴
      // "X한테 물어봐" 패턴
    ];
    let extractedMainCharacter: string | undefined;
      const match = input.match(pattern);
        // 추출된 이름이 너무 일반적인 단어가 아닌지 확인
        const commonWords = [
          "무엇",
          "언제",
          "누가",
          "이것",
          "그것",
        if (!commonWords.includes(name) && name.length >= 2) {
          console.log(
          );
        }
    }
    // 📊 Step 107: Analytics Tracking
      isFollowUpQuestion ? "followup_search" : "query_search",
        topic: input.slice(0, 100),
        countryCode: countryConfig.code,
    );
    // 🎯 Step 206: 뉴스 카드 클릭 시 배경 설명 메시지 즉시 표시
    console.log(
      newsCardSnapshot ? "EXISTS" : "NULL",
      newsCardSnapshot?.insightContext?.slice(0, 30),
      newsCardSnapshot?.title?.slice(0, 30),

    if (contextBriefingTimerRef.current) {
      contextBriefingTimerRef.current = null;

    const startMutation = () => {
      // V547.2: 4단계 독립적 캐릭터 복구 (else if 체인 제거)

      if (characterInputChips.length > 0) {
        console.log(
          selectedCharactersForContext.length,
      }
      // 2단계: speakerChips에서 가져오기 (기존 화자들) - 독립 단계
        selectedCharactersForContext.length === 0 &&
      ) {
          .filter(
              s.name && s.name !== "__NARRATOR__" && !s.name.startsWith("__"),
          .map((s) => s.name);
          selectedCharactersForContext = validSpeakers;
            "[🎬 V547.2] Characters from speakerChips:",
          );
      }
      // 3단계: sceneHistory에서 가져오기 (이전 씬의 캐릭터들) - 독립 단계
        selectedCharactersForContext.length === 0 &&
      ) {
          sceneHistory[sceneHistory.length - 1]?.characters || [];
          selectedCharactersForContext = [...lastSceneChars];
            "[🎬 V547.2] Characters from sceneHistory:",
          );
      }
      // 4단계: displayedMessages에서 화자 추출 (최후의 폴백) - 개선된 정규식
        selectedCharactersForContext.length === 0 &&
      ) {
        displayedMessages.forEach((m) => {
          const matches = (m.content || "").matchAll(
          );
            const name = match[1].trim();
            const blacklist = [
              "scene",
              "end",
              "fade",
              "시간",
              "배경",
            ];
              name &&
            ) {
            }
        });
        if (speakersFromMessages.size > 0) {
          console.log(
            selectedCharactersForContext.length,
        }

      const activeSituation =
        scenarioFields.coreSituation ||

      // 시나리오 모드이고 메시지가 있을 때만 추출
      let currentSceneLabel: string | undefined;
      if (selectedGenre && displayedMessages.length > 0) {
        const lastAiMessages = displayedMessages
            (m) =>
              m.content &&
          )

          // 각 메시지에서 마지막 2-3 문장 추출
            .map((m) => {
              // 문장 분리 (한국어/영어 모두 지원)
                .split(/(?<=[.!?。！？])\s+/)
              // 마지막 2-3 문장
            })

            previousSceneLastContent = lastSentences.slice(-2).join("\n");
              `[🎬 Step 1] Extracted previousSceneLastContent (${previousSceneLastContent.length} chars)`,
          }

        const lastScene =
            ? sceneHistory[sceneHistory.length - 1]
        if (lastScene) {
          const isSceneExtension =
            !(directorsNoteFields.plot ?? "").trim();
            // Scene 연장: 1-1, 1-2 형식 (sceneNumber에 서브인덱스 추가)
            const extensionCount = (lastScene as any).extensionCount || 0;
            console.log(`[🎬 Step 1] Scene extension: ${currentSceneLabel}`);
            // 새 Scene: 다음 번호
            console.log(`[🎬 Step 1] New scene: ${currentSceneLabel}`);
        }

      const meTranslation = t("callnask:characters.me");
        c.startsWith(`${meTranslation}(`),
      const userPersonaInfo =

      const lastScene =
      const inheritedCharacters =
          ? selectedCharactersForContext
            ? lastScene.characters
      const inheritedTime =
      const inheritedLocation =

      const isCreativeGenre =

      const getOptionValue = (value: string, customValue?: string) => {
          return customValue.trim();
        return undefined;

      // V520.24: isHomeV2Enabled() 조건 제거 - Director's Note에서도 scenarioOptionsV2 값이 병합되어야 함
      const mergedFanficOptions = isCreativeGenre
            ...fanficOptions,
            relationship: getOptionValue(
              scenarioOptionsV2.relationshipCustom,
            hook: getOptionValue(
              scenarioOptionsV2.hookCustom,
            trope: getOptionValue(
              scenarioOptionsV2.tropeCustom,
            tone: getOptionValue(
              scenarioOptionsV2.toneCustom,
            style: getOptionValue(
              scenarioOptionsV2.styleCustom,
            location: getOptionValue(
              scenarioOptionsV2.locationCustom,
            time: getOptionValue(
              scenarioOptionsV2.timeCustom,
            adultContent: scenarioOptionsV2.adultContent || undefined,
        : undefined;
      // 🎬 V535.1: 캐릭터 수 기반 토큰 예산 동적 조절
      // 캐릭터 0명 또는 미지정 시 기본값 1.0 (기존 동작 유지)
      const tokenMultiplier =
          ? 1.0
            ? 0.75
              ? 0.875
      // 최소 1000 토큰 보장 (API 제한 및 품질 유지)
        1000,
      );
        `[🎬 V535.1] Token budget: ${scenarioTargetTokens} × ${tokenMultiplier} (${characterCount} chars) = ${adjustedTokens}`,

      // 오래된 씬들: 저장된 sceneSummary들만 합쳐서 '지금까지의 줄거리' 섹션
      let storySoFar: string | undefined;

      // Scenario 모드에서는 role이 '__NARRATOR__', 캐릭터명 등이므로 role !== 'user'로 필터링
      console.log(
      );
        console.log(
          sceneHistory.map((s) => ({
            hasSummary: !!s.summary,
          })),
      }
      if (sceneHistory.length > 1) {
        const olderScenes = sceneHistory.slice(0, -1);
          .filter((s) => s.summary && s.summary.trim())
        if (summaries.length > 0) {
          console.log(
          );
      }
      // 🎬 V550.1: storySoFar가 비어있고 objectiveSummary가 있으면 fallback으로 사용
        storySoFar = `[Previous] ${objectiveSummary}`;
          `[🎬 V550.1] storySoFar fallback from objectiveSummary: ${objectiveSummary.slice(0, 50)}...`,
      }
      // 직전 씬의 마지막 15문장 추출 (원본 그대로)
      const turnsSource = watchModeTurns.length > 0 ? watchModeTurns : aiMsgs;
        `[🎬 V550.1 DEBUG] turnsSource: using ${watchModeTurns.length > 0 ? "watchModeTurns" : "aiMsgs"}, count=${turnsSource.length}`,

        const recentTurns = turnsSource.slice(-10); // 최근 10턴
        // 문장 분리 후 마지막 15문장
          .split(/(?<=[.!?。！？])\s+/)
        recentContext = sentences.slice(-15).join(" ");
          `[🎬 V550.1] recentContext generated: ${sentences.length} sentences -> ${recentContext?.length || 0} chars`,
      } else {
          `[🎬 V550.1 DEBUG] turnsSource is empty - no recentContext generated`,
      }
      const scenarioContext = {
        location: inheritedLocation,
        plot: scenarioFields.plot || undefined,
        // 🌐 V545: activeScenarioGenreRef 우선 사용 - 보관함에서 로드한 팬픽의 장르 유지
        coreSituation: activeSituation, // 🎬 V116.0: Director's Situation Priority
        // 🎬 V521 Phase 3: fanficOptions에 HOME V2 옵션들 포함하여 전송
        // 🎬 V520.10: Visual Narrative 플래그 - 창작 장르면 무조건 true
        // 🎬 Step 1: 이전 씬 마지막 컨텐츠 (반복 방지용) - V550.0에서 recentContext로 대체
        // 🎬 Step 1: Scene 라벨 (연장 추적용)
        // 🎭 V500.0: Phase 5 - 유저 프로필 ("나" 인물 정보)
        // 🎬 V550.0: 새로운 컨텍스트 포맷 - 토큰 효율적인 맥락 전달
        recentContext,
        narrativeState: scenarioFields.narrativeState,

      const effectiveLanguage =
      if (!storyLanguage && isCreativeGenre) {
        console.log(
          effectiveLanguage,
      }
      // 조건: displayedMessages가 비어있고 watchModeTurns도 비어있을 때 (진정한 첫 Scene)
      // 🎬 V573: 재생성 중일 때는 sessionStartTimeRef 업데이트 건너뛰기
      // 🐛 V590: sceneHistory.length도 체크하여 이어쓰기 중인지 확인 (Scene 2+ 생성 시 잘못된 세션 리셋 방지)
      const hasExistingScenes = sceneHistory.length > 0;
      if (isFirstScene) {
        sessionStartTimeRef.current = newSessionStart;
          `[🎬 V563.1] First scene - sessionStartTimeRef updated: ${newSessionStart}`,
        // 🎬 V566: 첫 씬 생성 시 viewMode를 CHAT으로 전환 - 빈 화면 버그 수정
          console.log("[🎬 V566] First scene - switching viewMode to CHAT");
      
          viewModeRef.current = "CHAT";
      }
      console.log("[TEMP_LANGUAGE_TRACE] scenarioMutation.mutate - payload:", { selectedCountry, languageCode: effectiveLanguage });
      // 🔧 V648.3: 빈 question 가드 - 서버 400 방지
        console.warn("[🔧 V648.3] Blocked scenarioMutation: empty question (이어쓰기)", { input });
          title: "입력 필요",
          variant: "destructive",
        setIsWaitingForResponse(false);
        return;
      
        question: input,
        originalTopic: currentOriginalTopic,
        isFromSpeakerChip: isFromSpeakerChip,
        // 🌐 V586: HOME 화면에서는 UI 언어 우선, CHAT 모드에서는 스토리 언어 우선
        selectedCountry: selectedCountry, // 🌍 V530.1: Server-side language derivation
        searchQuery: searchQuery,
        replyTo: replyToData,
        scenarioContext: (scenarioContext.genre || Object.values(scenarioContext).some((v) => v))
          : undefined,


    // 서버 앵커 티저가 이제 DB 배경 요약을 사용하므로 클라이언트에서 중복 표시 불필요
    console.log(
    );
  };
  const handleSubmit = (e: React.FormEvent | React.KeyboardEvent) => {

    if (currentTimeStamp === lastSubmitTimeStamp.current) {
    }

    if (!watchUserRespondedRef.current) {
      setWatchInactivityWarning(false);
        clearTimeout(watchInactivityTimerRef.current);
      }
        clearTimeout(watchKickTimerRef.current);
      }
    }
    // 📊 Analytics v2: 손아이콘으로 삽입된 질문 제출 추적
      trackSuggestedQuestionSubmit(
        messageInput,
      );

    const replyToData = replyToMessage
          messageId: replyToMessage.id,
          agentId: replyToMessage.agentId,
        }

    if (pendingNodeId) {
      submitQuestion(
        false,
        undefined,
        undefined,
      );
    } else {
      submitQuestion(
        false,
        undefined,
        undefined,
      );

    if (replyToMessage) {
    }

    setMessageInput(question);
    submitQuestion(question, true);

    setMessageInput(example.title);

    // 인물명 추출 및 질문 저장 (characterName도 함께 저장하여 동시성 버그 방지)
    pendingQuestionRef.current = {
      question: sample.question,

    disambiguateMutation.mutate(characterName);

  const handleHotTopicClick = (topic: any) => {
    const question = topic.question || topic.subtitle;
    // 전체 질문 포맷: "인물에게: 질문"

    if (currentGroupChatId) {
      ensureSSESubscribed(roomKey).then(subscribed => {
          console.warn(`[V655] SSE subscription failed for ${roomKey}`);
      });

    const hotTopicRequestId = crypto.randomUUID();
    setIsAwaitingSuggestedQuestions(true);
    setCurrentSuggestedQuestions([]);
    // Step 28: mutation 호출 전에 직접 ID 설정 (stale closure 방지)
    lastMessageIdWhenSent.current = lastMsg?.id ?? 0;
      `[🔄 LOADING START] Step 28: Stored lastMessageId=${lastMessageIdWhenSent.current}`,


    const initialExpectedTurns = Math.max(1, Math.round(scenarioTargetTokens / 400));
    // 🎬 V641: Scene 2+ 로딩 오버레이에 올바른 Scene 번호 설정
    setIsWaitingForResponse(true);

    userHasScrolledUpRef.current = false;
    responseSessionRef.current = {
      lastSeenMessageId: lastMsg?.id ?? 0,
    isProgrammaticScrollRef.current = false;

    setLastDebateQuestion(fullQuestion);
    // 📊 Step 107: Analytics Tracking - Hot Topic / Speaker Chip Click
      topic: fullQuestion.slice(0, 100),
      countryCode: countryConfig.code,

    // 시나리오 생성 API 호출
    // 🌐 V545: 스토리 언어 우선 사용
    // 🎬 V573: 재생성 중일 때는 sessionStartTimeRef 업데이트 건너뛰기
      // 🐛 V590: sceneHistory.length도 체크하여 이어쓰기 중인지 확인 (Scene 2+ 생성 시 잘못된 세션 리셋 방지)
      const hasExistingScenes = sceneHistory.length > 0;
    if (isFirstScene) {
      sessionStartTimeRef.current = newSessionStart;
      // 🎬 V566: 첫 씬 생성 시 viewMode를 CHAT으로 전환 - 빈 화면 버그 수정
        console.log("[🎬 V566] Hot topic first scene - switching viewMode to CHAT");
      
        viewModeRef.current = "CHAT";
    }

    
    if (!fullQuestion || !fullQuestion.trim()) {
      toast({
        description: "선택한 주제가 비어있습니다. 다른 주제를 선택해주세요.",
      });
      isWaitingForResponseRef.current = false;
    }
    scenarioMutation.mutate({
      mainCharacter: characterName,
      languageCode:
      selectedCountry: selectedCountry,
    });
  };
  const handleSelectAgent = async (agentId: number) => {
    pendingQuestionRef.current = null;
    try {
        method: "POST",
          "Content-Type": "application/json",
          Origin: window.location.origin,
        body: JSON.stringify({ agentId }),

      setSelectedAgentId(agentId);

      queryClient.refetchQueries({
      });
      if (onAgentsUpdate) {
      }
      const agent = agents.find((a) => a.id === agentId);
        title: "NODE 선택 완료",
      });
    } catch (error) {
        title: "오류",
        variant: "destructive",

  };
  const handleCreateView = () => {
      toast({
        description: "NODE 이름을 입력해주세요.",
      });
      return;

    pendingQuestionRef.current = null;
    disambiguateMutation.mutate(createViewInput.trim());
    setShowManageModal(false);

    if (e) e.preventDefault();
    if (!quickCreateInput.trim()) {
        title: "오류",
        variant: "destructive",

    }
    // 수동 생성 시 pendingQuestion 초기화 (sample question 플로우가 아님)

    if (showDetailedSearch && (occupation || affiliation || activePeriod)) {
        characterName: quickCreateInput.trim(),
        affiliation: affiliation.trim() || undefined,
      });
      setQuickCreateInput("");
      // 기본 동명이인 검색
      setQuickCreateInput("");
  };
  // 🎯 Step 204: 스크롤 이벤트 핸들러 - 사용자가 위로 스크롤했는지 감지
  // 🎯 Step 204 Fix: 프로그래매틱 스크롤 중에는 무시 (자동 스크롤이 사용자 스크롤로 오인되는 것 방지)
    // 프로그래매틱 스크롤 중이면 무시

    if (!container) return;
    const { scrollTop, scrollHeight, clientHeight } = container;

    // 맨 아래로 돌아오면 다시 활성화

    // 이것이 가장 신뢰할 수 있는 완료 신호 - 사용자가 스크롤을 원함
      console.log(
      );
      activeSceneKeyRef.current = null;
  }, []);
  // 🎯 Step 204 Fix: 안전한 스크롤 함수 - try/finally로 가드 보장 해제
    // 🎬 V536.28: activeSceneKeyRef가 설정되어 있으면 즉시 종료
    // isWaitingForResponse와 독립적으로 작동
      console.log(
      );
    }
    const container = messagesContainerRef.current;

    if (!container || !endElement) {
    }
    // 🎯 Architect 지시: try/finally로 가드가 항상 해제되도록 보장

      endElement.scrollIntoView({ behavior: "smooth" });
      // requestAnimationFrame 기반 가드 해제 - scrollTop이 안정화될 때까지 대기
      let stableCount = 0;
      let iterations = 0;
      const checkScrollStable = () => {

        if (!messagesContainerRef.current) {
          return;


          stableCount++;
            // 3프레임 연속 안정 시 완료
            return;
        } else {
          lastScrollTop = currentScrollTop;

          requestAnimationFrame(checkScrollStable);
          // 타임아웃 시 강제 해제
        }

    } catch {
      isProgrammaticScrollRef.current = false;
    // Note: RAF가 성공하면 RAF 내부에서 가드 해제됨
  }, []);
  // 🎯 Step 204: 스크롤 이벤트 리스너 등록
    const container = messagesContainerRef.current;

    return () => container.removeEventListener("scroll", handleScroll);

  // 🎯 Step 204 v13: 메시지 ID 기반 세션 + AI 응답 래치
  // - responseSessionRef.active = true (새 응답 세션):
  //   - 이후: 완전 차단
  const prevMessageCountRef = useRef(0);
  const sceneAnchorQueueRef = useRef<Array<{ index: number; key: string }>>([]); // 🎬 V536.29: FIFO 큐
  const sceneScrollLockActiveRef = useRef(false); // 🎬 V536.29: Scene 스크롤 잠금 플래그 (safeScrollToBottom 가드)
  const lockReleaseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
  ); // 🎬 V536.29: debounce 기반 잠금 해제 타이머
    const currentCount = displayedMessages.length;

    // 핵심: 새 Scene 헤더 도착 시 이전 잠금 해제 + 현재 Scene 잠금 활성화

    if (sceneScrollLockActiveRef.current) {
    }
    // 🎬 V585: 모든 Scene (Scene 1 포함)을 큐에 추가 (아직 처리되지 않은 것만)
    for (const scene of sceneHistory) {
        scene.sceneNumber >= 1 &&
      ) {

        if (processedSceneKeysRef.current.has(sceneKey)) continue;
          continue;
        // 🎬 V536.27: 새 Scene 도착 = 이전 Scene 스트리밍 완료
        if (
          activeSceneKeyRef.current !== sceneKey
          console.log(
          );
        }
        // 큐에 추가 + 스크롤 잠금 활성화 + 현재 Scene 키 저장
          index: scene.messageStartIndex,
        });
        sceneScrollLockActiveRef.current = true;
        console.log(
        );
    }
    // 🎬 V536.26: 스크롤 잠금이 활성화되어 있으면 차단
      forceSkipBottomScroll = true;

    let didSceneAnchorScroll = false;

      const firstAnchor = sceneAnchorQueueRef.current[0];
      if (firstAnchor.index < currentCount) {
          `[data-message-index="${firstAnchor.index}"]`,
        if (messageElement) {
          messageElement.scrollIntoView({ behavior: "smooth", block: "start" });
            `[🎬 V536.26] Scene anchor scroll to index ${firstAnchor.index}, key=${firstAnchor.key}`,

          sceneAnchorQueueRef.current.shift();
          didSceneAnchorScroll = true;

            isProgrammaticScrollRef.current = false;

          continue;
          // DOM 미준비 - RAF로 재시도하고 루프 종료
            `[🎬 V536.26] DOM not ready for index ${firstAnchor.index}, will retry via RAF`,
          pendingAnchorRetry = true;

          requestAnimationFrame(() => {
              `[data-message-index="${savedAnchor.index}"]`,
            if (
              sceneAnchorQueueRef.current[0]?.key === savedAnchor.key
              isProgrammaticScrollRef.current = true;
                behavior: "smooth",
              });
              console.log(
              );
              processedSceneKeysRef.current.add(savedAnchor.key);
                isProgrammaticScrollRef.current = false;
            }

        }
        // 메시지 미도착 - 대기 후 루프 종료
          `[🎬 V536.26] Anchor index ${firstAnchor.index} >= currentCount ${currentCount}, waiting for messages`,
        pendingAnchorRetry = true;
        break;
    }
    // 🎬 V536.29: 잠금 해제 조건
    if (
      (processedSceneKeysRef.current.size > 0 ||
    ) {
        `[🎬 V536.29] sceneHistory reset, clearing all state and releasing lock`,
      processedSceneKeysRef.current.clear();
      sceneScrollLockActiveRef.current = false;
      if (lockReleaseTimeoutRef.current) {
        lockReleaseTimeoutRef.current = null;
    }
    // 🎬 V536.31: 세션 기반 잠금 해제 제거 - agentStreamingComplete 이벤트가 주 신호

    const skipBottomScroll =

    if (currentCount > prevCount) {
      // 단, Scene 앵커 스크롤 관련이면 통과하여 래치 설정 진행
        prevMessageCountRef.current = currentCount;
      }
      // 🎯 Step 204 v13: 래치 확인 - 래치가 설정되면 스크롤 완전 차단 (Scene 앵커 관련 제외)
        console.log(
        );
        return;

      if (userHasScrolledUpRef.current && !skipBottomScroll) {
        prevMessageCountRef.current = currentCount;
      }
      const newestMessage = displayedMessages[displayedMessages.length - 1];
      // 🎯 Step 204 v13: 새 메시지인지 확인 (id > lastSeenMessageId)
        newestMessage?.id &&

      // 1. agentId 또는 agentName이 있으면 AI 메시지
      const isNormalAIResponse =
      const isScenarioMessage =
        !newestMessage?.senderName &&
      const isAIMessage = isNormalAIResponse || isScenarioMessage;
      // 앵커 티저(🎙️ 진행자)는 래치 설정하지 않음 - 토론 시작 전

      if (!skipBottomScroll) {
        safeScrollToBottom();

      if (isNewMessage && isAIMessage && !isAnchorTeaser) {
        // 세션 종료: active = false, lastSeenMessageId 업데이트 (후속 스트리밍 청크 필터링용)
          active: false,
        };
          `[🎯 Step 204] Scroll #${scrollCountDuringLoadingRef.current} + LATCH SET (AI response id=${newestMessage.id}, session ended)`,
      } else if (!skipBottomScroll) {
          `[🎯 Step 204] Scroll #${scrollCountDuringLoadingRef.current} (no latch - user/teaser/old)`,
      }
    prevMessageCountRef.current = currentCount;
    displayedMessages,
    sceneHistory,
  ]); // 🎬 V536.19: isWaitingForResponse 의존성 추가 (스트리밍 완료 감지)
  // 🎬 V536.17: V536.16 useEffect는 백업 역할 - displayedMessages에서 이미 처리하므로 비활성화
  const prevLastSceneKeyRef = useRef("");
    if (sceneHistory.length === 0) {
      return;

    const currentKey = `${lastScene.sceneNumber}:${lastScene.messageStartIndex}`;
    // V536.17: displayedMessages useEffect에서 이미 처리하므로 로그만 출력
      console.log(
      );

  }, [sceneHistory]);
  // 🎯 Step 16v2: 인디케이터 표시 시 스크롤
  // 🎬 V536.10: pendingSceneAnchorRef 활성 시 차단
    if (
      responseSessionRef.current.active &&
      !userHasScrolledUpRef.current &&
    ) {
    }

  // 조건: 로딩 종료 + 래치 미설정 + 메시지 큐 비어있음 -> 에러/타임아웃 케이스
  const prevIsWaitingRef = useRef(isWaitingForResponse);
    null,
  useEffect(() => {
    if (sessionCleanupTimerRef.current) {
      sessionCleanupTimerRef.current = null;

    if (prevIsWaitingRef.current && !isWaitingForResponse) {
      sessionCleanupTimerRef.current = setTimeout(() => {
        if (firstResponseReceivedRef.current) return;
        // 🎬 V569.1: 재생성 직후에는 세션 클리어 스킵 (서버 메시지 수신 대기)
          console.log(`[🎯 Step 204] Session cleanup skipped: regeneration just completed`);
        }
        // 🐛 V590.5: 크리에이티브 장르에서는 세션 정리 스킵 - 팬픽 모드에서 메시지 유지
        if (isCreativeModeForCleanup) {
          return;

        if (
          messageQueueRef.current.length === 0
          console.log(
          );
          responseSessionRef.current.active = false;
      }, 500);

    prevIsWaitingRef.current = isWaitingForResponse;

  // 핵심: lastMessage.id > lastMessageIdWhenSent AND 마지막이 AI 응답
  // 초기값 -1: 빈 대화에서 첫 질문 시에도 정상 작동 (0 > -1 = true)
  // 🔧 Fix: 앵커 티저(🎙️ 진행자)는 Phase 1이므로 로딩 유지, Phase 2 토론 턴이 도착해야 종료
    if (isWaitingForResponse && lastMessageIdWhenSent.current >= 0) {

      // 1. agentId 또는 agentName이 있으면 AI 메시지 (일반 채팅)
      const isNormalAIResponse = lastMessage?.agentId || lastMessage?.agentName;
        !lastMessage?.sender &&
        lastMessage?.content?.startsWith("**");

      // agentName이 "🎙️ 진행자"이면 아직 토론 턴이 오지 않은 것

      if (
        !isAnchorTeaser &&
        lastMessage.id > lastMessageIdWhenSent.current
        console.log(
        );
        isWaitingForResponseRef.current = false;
      } else if (
        lastMessage?.id &&
      ) {
          `[🔄 LOADING CONTINUE] Anchor teaser arrived, waiting for Phase 2 debate turns...`,
      }
  }, [messages, isWaitingForResponse]);
  // 🎯 Step 99 v3: 개선된 타임아웃 처리 (백엔드와 동기화)
  // - 180초: 최종 타임아웃 (V620 장편 콘텐츠 생성에 2-3분 필요)
    if (!isWaitingForResponse) {
      hasShownTimeoutWarning.current = false;
    }
    // 90초 후 경고 메시지 (요청당 1회만 표시) - V620 장편용
      if (!hasShownTimeoutWarning.current) {
        toast({
          description: t("toast.pleaseWait"),

    }, 90000); // V620: 60초→90초로 증가 (장편 콘텐츠용)
    // 180초 후 최종 타임아웃 (V620 장편 콘텐츠 생성에 2-3분 필요)
      setIsWaitingForResponse(false);
      lastMessageIdWhenSent.current = -1; // Step 28: 타임아웃 시 리셋 (-1 = 미설정)
      toast({
        description: t("toast.errorGenerating"),
      });
    }, 180000); // V620: 180초로 증가 (12000자+ 장편 콘텐츠 생성에 2-3분 필요)
    return () => {
      clearTimeout(timeoutId);
  }, [isWaitingForResponse]);
  const formatMessageTime = (dateString: string) => {
    return messageDate.toLocaleTimeString(getUITranslation("locale"), {
      minute: "2-digit",


  // 🎬 V160.9: messages가 비어있으면 displayedMessages에서 마지막 메시지 가져오기 (불러온 팬픽 지원)
    messages.length > 0
      : displayedMessages[displayedMessages.length - 1];
    lastMessage?.id && lastMessage.agentId
      : undefined;
  // ✅ perspectives가 있을 때만 표시 (trending topics로 fallback 안함)
    lastMessagePerspectives && lastMessagePerspectives.length > 0
          id: `perspective-${p.name}`,
          iconEmoji: "",
        }))

  // 🎬 V521.3: 드롭다운 'custom' 상태 + 빈 텍스트도 빈 필드로 간주
    // 🛡️ V520.21.3: V2 모드에서는 scenarioOptionsV2의 드롭다운 값도 고려
    const hasTimeValue = isHomeV2Enabled()
        scenarioOptionsV2.timeCustom?.trim()
    const hasLocationValue = isHomeV2Enabled()
          scenarioOptionsV2.location !== "custom") ||
      : scenarioFields.location.trim();
    // 하단 5곳 빈 필드 체크 (coreSituation, time, location, worldview, plot)
      !scenarioFields.coreSituation?.trim() ||
      !hasLocationValue ||
      !scenarioFields.plot.trim();
    // 드롭다운 'custom' 상태이면서 커스텀 텍스트 비어있는 경우
      isHomeV2Enabled() &&
        !scenarioOptionsV2.relationshipCustom?.trim()) ||
          !scenarioOptionsV2.locationCustom?.trim()) ||
          !scenarioOptionsV2.timeCustom?.trim()) ||
          !scenarioOptionsV2.hookCustom?.trim()) ||
          !scenarioOptionsV2.tropeCustom?.trim()) ||
          !scenarioOptionsV2.toneCustom?.trim()) ||
          !scenarioOptionsV2.styleCustom?.trim()));
    const hasEmptyFields = hasEmptyBottomFields || hasEmptyDropdowns;
    const hasGenre = !!selectedGenre;
    return (
        className="flex items-center gap-3"
      >
        <button
          onClick={() => setShowFanficLibrary(true)}
          data-testid="button-fanfic-library-footer"
          <Heart className="w-4 h-4" />
            {savedFanficsList.length > 0
              : t("callnask:actions.archive")}
        </button>
        {/* 중간: 필드 AI 채우기 버튼 - V600.6: 등장인물 없으면 비활성화 */}
          type="button"
            // 기존 기능 실행
            aiUsedForSetupRef.current = true;
          }}
            isScenarioFieldsLoading || characterInputChips.length === 0
          className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg font-medium transition-all ${
              ? "bg-slate-700 text-slate-500 cursor-not-allowed"
          }`}
        >
            <>
              <span>...</span>
          ) : (
              <Sparkles className="w-4 h-4" />
            </>
        </button>
        {/* 오른쪽: 다음 버튼 */}
          type="button"
          onClick={() => {
            const genreLabelsByLang: Record<string, Record<string, string>> = {
              en: { romance: "Romance", possession: "Possession", regression: "Regression", office: "Office", school: "School", fantasy: "Fantasy", comedy: "Comedy", fanfic: "Fanfic" },
              zh: { romance: "浪漫", possession: "附身", regression: "回归", office: "办公室", school: "校园", fantasy: "奇幻", comedy: "喜剧", fanfic: "同人" },
              pt: { romance: "Romance", possession: "Possessão", regression: "Regressão", office: "Escritório", school: "Escola", fantasy: "Fantasia", comedy: "Comédia", fanfic: "Fanfic" },
              hi: { romance: "रोमांस", possession: "कब्ज़ा", regression: "प्रतिगमन", office: "कार्यालय", school: "स्कूल", fantasy: "कल्पना", comedy: "कॉमेडी", fanfic: "फैनफिक" },
            };
            const derivedLang = countryToLang[selectedCountry?.toLowerCase() || ""] || "en";
            const genreLabel = genreLabelMap[selectedGenre] || genreLabelMap["fanfic"] || "Fanfic";
            const existingTitlesForNext = getSavedFanfics().map(f => f.title);
            setScenarioFields(prev => ({ ...prev, title: autoTitleForNext }));
            const setupTime = Math.floor((Date.now() - setupStartTimeRef.current) / 1000);
            loadingStartTimeRef.current = Date.now();
          }}
            !hasMinChars || !hasGenre || hasEmptyFields
              : "bg-gradient-to-r from-emerald-500 to-green-500 hover:from-emerald-400 hover:to-green-400 text-white font-bold shadow-xl shadow-green-500/40"
          data-testid="button-next-to-chat-footer"
          <span>{t("callnask:actions.next")}</span>
        </button>
    );

  // isFollowUp: true이면 채팅 중 추가 질문 모드
  const renderSearchInputForm = (
    hideActionBar: boolean = false,
    <form
      data-testid="chat-form"
    >
      {!isFollowUp && isHomeV2Enabled() && (
          {/* 1. Characters (인물) - 맨 위 */}
            <label className="text-sm text-slate-400 font-medium">
            </label>
              {characterInputChips.map((char, idx) => (
                  key={`char-chip-v2-${idx}`}
                  data-testid={`chip-character-v2-${idx}`}
                    char !== parseCharacterDisplayName(char) ? char : undefined
                >
                  <button
                    onClick={() =>
                        prev.filter((_, i) => i !== idx),
                    }
                    data-testid={`button-remove-character-v2-${idx}`}
                    <X className="w-3 h-3" />
                </div>
              <input
                value={characterInputValue}
                  const value = e.target.value;
                    const parts = value
                      .map((p) => p.trim())
                    if (parts.length > 0) {
                      setCharacterInputValue("");
                    }
                  setCharacterInputValue(value);
                onKeyDown={(e) => {
                  if (e.key === "Enter" && characterInputValue.trim()) {
                    setCharacterInputChips((prev) => [
                      characterInputValue.trim(),
                    setCharacterInputValue("");
                    e.key === "Backspace" &&
                    characterInputChips.length > 0
                    setCharacterInputChips((prev) => prev.slice(0, -1));
                }}
                  characterInputChips.length === 0
                    : t("callnask:characters.addMore")
                className="flex-1 min-w-[120px] px-3 py-1.5 bg-slate-800 border border-slate-600 rounded-full text-sm text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
              />
                type="button"
                  if (!hasPersona) {
                    return;
                  const meTranslation = t("callnask:characters.me");
                  if (
                    !characterInputChips.some((c) =>
                    )
                    setCharacterInputChips((prev) => [...prev, meLabel]);
                  }
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                  characterInputChips.some((c) =>
                  )
                    : hasPersona
                      : "bg-slate-700 border border-slate-600 text-slate-400 hover:bg-slate-600"
                disabled={
                  characterInputChips.some((c) =>
                  )
                data-testid="button-add-me-v2"
                <User className="w-3.5 h-3.5" />
                  {hasPersona
                    : t("callnask:characters.setProfile")}
              </button>
              {hasPersona && (
                  type="button"
                  className="flex items-center justify-center w-8 h-8 rounded-full bg-slate-700 border border-slate-600 text-slate-400 hover:bg-slate-600 hover:text-cyan-400 transition-all"
                  data-testid="button-edit-profile-v2"
                  <Edit3 className="w-3.5 h-3.5" />
              )}
          </div>
          {/* V523: +19 토글이 ScenarioDropdowns 내부 드롭다운 그리드로 이동됨 */}
          {/* 2. Genre Buttons - 인물 다음 */}
          <div className="flex flex-wrap gap-2">
              { value: "romance", label: t("callnask:genres.romance") },
              { value: "regression", label: t("callnask:genres.regression") },
              { value: "school", label: t("callnask:genres.school") },
              { value: "comedy", label: t("callnask:genres.comedy") },
              { value: "other", label: scenarioOptionsV2.genreCustom ? `${t("callnask:genres.other")}: ${scenarioOptionsV2.genreCustom}` : t("callnask:genres.other") },
              <button
                type="button"
                  const newGenre = option.value as GenreValue;
                  setScenarioOptionsV2((prev) => ({
                    genre: newGenre,
                  }));
                }}
                className={`px-3 py-1.5 rounded-full text-sm transition-all ${
                    ? "bg-gradient-to-r from-purple-500 to-purple-400 text-white font-medium ring-2 ring-purple-400/50"
                }`}
              >
              </button>
          </div>
          {/* 4. Dropdowns - 장르 다음 (hideGenreAndAdult=true) */}
            value={scenarioOptionsV2}
              setScenarioOptionsV2(newOptions);
                setSelectedGenre(newOptions.genre as ScenarioGenre);
              if (newOptions.adultContent !== fanficOptions.adultContent) {
                  ...prev,
                }));
            }}
            hideGenreAndAdult={true}
          />
      )}
      {/* 🎬 V128.0: UI 재구성 - 1. 장르 선택 (최상단) - 기존 UI (V1) */}
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
              {
                labelKey: "genres.romance",
                color: "from-pink-600/30 to-rose-600/30 border-pink-500/50",
              {
                labelKey: "genres.regression",
                color:
              },
                id: "office" as ScenarioGenre,
                icon: "🏢",
              },
                id: "fantasy" as ScenarioGenre,
                icon: "🧙",
              },
                id: "comedy" as ScenarioGenre,
                icon: "😂",
                  "from-yellow-600/30 to-amber-600/30 border-yellow-500/50",
              {
                labelKey: "genres.other",
                color:
              },
              <button
                type="button"
                  setSelectedGenre((prev) =>
                  )
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                    ? `bg-gradient-to-r ${genre.color} text-white ring-2 ring-white/30`
                }`}
              >
                <span>{t("callnask:" + genre.labelKey)}</span>
            ))}
        </div>

      {!isFollowUp &&
        selectedGenre &&
          <div className="space-y-3 p-3 bg-slate-800/50 rounded-lg border border-purple-500/30">
              <div className="flex items-center gap-2">
                  📖 창작 옵션 (V520.0)
                {/* 🔒 V520.8: 스타일 잠금 토글 */}
                  type="button"
                  className={`flex items-center gap-1 px-2 py-0.5 text-xs rounded-full transition-all ${
                      ? "bg-amber-600/50 text-amber-200 ring-1 ring-amber-400/50"
                  }`}
                    styleLocked
                      : "현재 스타일 고정 (옵션 변경 방지 + AI 문체 일관성)"
                  data-testid="button-style-lock"
                  {styleLocked ? "🔒" : "🔓"} {styleLocked ? "잠금" : "고정"}
                {/* 💾 V520.8: 스타일 스냅샷 저장/복원 */}
                  type="button"
                    try {
                        fanficOptions,
                      };
                        "lobo_style_snapshot",
                      );
                        title: "스타일 저장됨",
                      });
                    } catch (e) {
                        title: "저장 실패",
                        variant: "destructive",

                  }}
                  title="현재 창작 옵션을 저장"
                >
                </button>
                  type="button"
                    try {
                      if (!saved) {
                          title: "저장된 스타일 없음",
                          variant: "destructive",

                      }
                      if (snapshot.fanficOptions) {
                        setStyleLocked(true);
                          title: "스타일 복원됨",
                            "저장된 창작 옵션이 복원되고 잠금되었습니다.",

                    } catch (e) {
                        title: "복원 실패",
                        variant: "destructive",

                  }}
                  title="저장된 창작 옵션 복원"
                >
                </button>
              {/* 🎨 V520.1: 스마트 AI 채우기 버튼 - 빈 필드만 채움 */}
                type="button"

                  const hasTone =
                    (Array.isArray(fanficOptions.tone)
                      : true);
                    fanficOptions.style &&
                      ? fanficOptions.style.length > 0
                  const hasPlot =
                    (Array.isArray(fanficOptions.plot)
                      : true);
                    fanficOptions.trope &&
                      ? fanficOptions.trope.length > 0

                  if (hasTone && hasStyle && hasPlot && hasTrope) {
                  }
                  // AI 추천 - 빈 필드만 채움
                    ...fanficOptions.aiSuggested,
                  const newOptions = { ...fanficOptions };
                  // 장르별 추천 로직 (V520.18: 'school' 추가)
                    ScenarioGenre,
                      tone: FanficToneValue;
                      plot: FanficPlotValue;
                    }
                    romance: {
                      style: "dialogue",
                      trope: "mutual_pining",
                    regression: {
                      style: "internal",
                      trope: "second_chance",
                    office: {
                      style: "cinematic",
                      trope: "fake_dating",
                    fantasy: {
                      style: "descriptive",
                      trope: "forbidden_love",
                    comedy: {
                      style: "dialogue",
                      trope: "fake_dating",
                    fanfic: {
                      style: "descriptive",
                      trope: "hurt_comfort",
                    school: {
                      style: "dialogue",
                      trope: "childhood_friends",
                  };
                  const preset = genrePresets[selectedGenre];
                  // 빈 필드만 채움
                    newOptions.tone = [preset.tone];
                  }
                    newOptions.style = [preset.style];
                  }
                    newOptions.plot = [preset.plot];
                  }
                    newOptions.trope = [preset.trope];
                  }
                  newOptions.aiSuggested = suggestions;
                }}
                  fanficOptions.tone &&
                    ? fanficOptions.tone.length > 0
                  fanficOptions.style &&
                    ? fanficOptions.style.length > 0
                  fanficOptions.plot &&
                    ? fanficOptions.plot.length > 0
                  fanficOptions.trope &&
                    ? fanficOptions.trope.length > 0
                }
                  fanficOptions.tone &&
                    ? fanficOptions.tone.length > 0
                  fanficOptions.style &&
                    ? fanficOptions.style.length > 0
                  fanficOptions.plot &&
                    ? fanficOptions.plot.length > 0
                  fanficOptions.trope &&
                    ? fanficOptions.trope.length > 0
                    ? "bg-slate-700/30 text-slate-500 border-slate-600/30 cursor-not-allowed"
                }`}
              >
              </button>

            {/* Tone 선택 (복수 선택 가능 - 최대 2개) */}
              <span className="text-xs text-slate-500">
              </span>
                {[
                    id: "fluff" as FanficToneValue,
                    icon: "🍬",
                  { id: "angst" as FanficToneValue, label: "슬픈", icon: "💔" },
                    id: "crack" as FanficToneValue,
                    icon: "🤣",
                  {
                    label: "로맨틱",
                  },
                    id: "dramatic" as FanficToneValue,
                    icon: "🎭",
                  {
                    label: "관능적",
                  },
                    id: "melancholy" as FanficToneValue,
                    icon: "🥀",
                  {
                    label: "병맛",
                  },
                    id: "tender" as FanficToneValue,
                    icon: "🌸",
                  {
                    label: "씁쓸한",
                  },
                    id: "suspenseful" as FanficToneValue,
                    icon: "😰",
                  {
                    label: "몽환적",
                  },
                  const currentTones: FanficToneValue[] = Array.isArray(
                  )
                    : fanficOptions.tone
                      : [];
                  return (
                      key={opt.id}
                      disabled={styleLocked}
                        setFanficOptions((prev) => {
                            prev.tone,
                            ? prev.tone
                              ? [prev.tone]
                          // V520.1: 사용자 클릭 시 해당 필드의 AI 마커 제거
                            ? { ...prev.aiSuggested, tone: undefined }
                          if (current.includes(opt.id)) {
                              (t) => t !== opt.id,
                            return {
                              tone: filtered.length > 0 ? filtered : undefined,
                            };
                            return {
                              tone: [...current, opt.id] as FanficToneValue[],
                            };
                          return prev;
                      }
                        styleLocked ? "opacity-50 cursor-not-allowed" : ""
                        isSelected
                            ? "bg-violet-600 text-white ring-2 ring-violet-400 shadow-violet-500/30 shadow-lg"
                          : fanficOptions.aiSuggested?.tone?.includes(opt.id)
                            : "bg-slate-700 text-slate-300 hover:bg-slate-600"
                      data-testid={`button-tone-${opt.id}`}
                      {opt.icon} {opt.label}
                  );
              </div>

            <div className="space-y-1">
                서술방식 (Style){" "}
              </span>
                {[
                    id: "descriptive" as FanficStyleValue,
                    icon: "📝",
                  {
                    label: "대화 중심",
                  },
                    id: "internal" as FanficStyleValue,
                    icon: "🧠",
                  {
                    label: "영화적",
                  },
                    id: "poetic" as FanficStyleValue,
                    icon: "✨",
                  {
                    label: "미니멀",
                  },
                    id: "epistolary" as FanficStyleValue,
                    icon: "✉️",
                  {
                    label: "의식의 흐름",
                  },
                    id: "retrospective" as FanficStyleValue,
                    icon: "⏪",
                  {
                    label: "전지적",
                  },
                    id: "first_person" as FanficStyleValue,
                    icon: "👤",
                ].map((opt) => {
                    fanficOptions.style,
                    ? fanficOptions.style
                      ? [fanficOptions.style]
                  const isSelected = currentStyles.includes(opt.id);
                    <button
                      type="button"
                      onClick={() =>
                          const current: FanficStyleValue[] = Array.isArray(
                          )
                            : prev.style
                              : [];
                          const newAiSuggested = prev.aiSuggested
                            : undefined;
                            const filtered = current.filter(
                            );
                              ...prev,
                              aiSuggested: newAiSuggested,
                          } else if (current.length < 2) {
                              ...prev,
                              aiSuggested: newAiSuggested,
                          }
                        })
                      className={`px-2 py-1 rounded text-xs transition-all ${
                      } ${
                          ? fanficOptions.aiSuggested?.style?.includes(opt.id)
                            : "bg-purple-600 text-white ring-1 ring-purple-400"
                            ? "bg-slate-700 text-violet-300 ring-1 ring-violet-500/50 hover:bg-slate-600"
                      }`}
                    >
                    </button>
                })}
            </div>
            {/* Plot 선택 (복수 선택 가능 - 최대 2개) */}
              <span className="text-xs text-slate-500">
                <span className="text-purple-400">최대 2개</span>
              <div className="flex flex-wrap gap-1.5">
                  {
                    label: "일상",
                  },
                    id: "conflict" as FanficPlotValue,
                    icon: "⚔️",
                  {
                    label: "재회",
                  },
                    id: "confession" as FanficPlotValue,
                    icon: "💌",
                  {
                    label: "오해-화해",
                  },
                    id: "revelation" as FanficPlotValue,
                    icon: "🔓",
                  {
                    label: "이별",
                  },
                    id: "arranged_marriage" as FanficPlotValue,
                    icon: "💒",
                  {
                    label: "복수",
                  },
                    id: "rescue" as FanficPlotValue,
                    icon: "🦸",
                  {
                    label: "배신",
                  },
                    id: "redemption" as FanficPlotValue,
                    icon: "🙏",
                ].map((opt) => {
                    fanficOptions.plot,
                    ? fanficOptions.plot
                      ? [fanficOptions.plot]
                  const isSelected = currentPlots.includes(opt.id);
                    <button
                      type="button"
                      onClick={() =>
                          const current: FanficPlotValue[] = Array.isArray(
                          )
                            : prev.plot
                              : [];
                          const newAiSuggested = prev.aiSuggested
                            : undefined;
                            const filtered = current.filter(
                            );
                              ...prev,
                              aiSuggested: newAiSuggested,
                          } else if (current.length < 2) {
                              ...prev,
                              aiSuggested: newAiSuggested,
                          }
                        })
                      className={`px-2 py-1 rounded text-xs transition-all ${
                      } ${
                          ? fanficOptions.aiSuggested?.plot?.includes(opt.id)
                            : "bg-purple-600 text-white ring-1 ring-purple-400"
                            ? "bg-slate-700 text-violet-300 ring-1 ring-violet-500/50 hover:bg-slate-600"
                      }`}
                    >
                    </button>
                })}
            </div>
            {/* Trope 선택 (복수 선택 가능 - 최대 2개) */}
              <span className="text-xs text-slate-500">
              </span>
                {[
                    id: "hurt_comfort" as FanficTropeValue,
                    icon: "🩹",
                  {
                    label: "가짜 연애",
                  },
                    id: "jealousy" as FanficTropeValue,
                    icon: "😤",
                  {
                    label: "소꿉친구",
                  },
                    id: "love_triangle" as FanficTropeValue,
                    icon: "💔",
                  {
                    label: "혐관",
                  },
                    id: "forbidden_love" as FanficTropeValue,
                    icon: "🚫",
                  {
                    label: "두번째 기회",
                  },
                    id: "forced_proximity" as FanficTropeValue,
                    icon: "🏠",
                  {
                    label: "짝사랑",
                  },
                    id: "enemies_to_lovers" as FanficTropeValue,
                    icon: "⚔️💕",
                  {
                    label: "계약 관계",
                  },
                  const currentTropes: FanficTropeValue[] = Array.isArray(
                  )
                    : fanficOptions.trope
                      : [];
                  return (
                      key={opt.id}
                      disabled={styleLocked}
                        setFanficOptions((prev) => {
                            prev.trope,
                            ? prev.trope
                              ? [prev.trope]
                          // V520.1: 사용자 클릭 시 해당 필드의 AI 마커 제거
                            ? { ...prev.aiSuggested, trope: undefined }
                          if (current.includes(opt.id)) {
                              (t) => t !== opt.id,
                            return {
                              trope: filtered.length > 0 ? filtered : undefined,
                            };
                            return {
                              trope: [...current, opt.id] as FanficTropeValue[],
                            };
                          return prev;
                      }
                        styleLocked ? "opacity-50 cursor-not-allowed" : ""
                        isSelected
                            ? "bg-violet-600 text-white ring-2 ring-violet-400 shadow-violet-500/30 shadow-lg"
                          : fanficOptions.aiSuggested?.trope?.includes(opt.id)
                            : "bg-slate-700 text-slate-300 hover:bg-slate-600"
                      data-testid={`button-trope-${opt.id}`}
                      {opt.icon} {opt.label}
                  );
              </div>

            <div className="flex flex-col gap-2 pt-2 border-t border-slate-600">
                <button
                  disabled={styleLocked}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-all ${
                  } ${
                      ? "bg-red-600 text-white"
                  }`}
                >
                  <span>{t("callnask:adult_mode.label")}</span>
                {fanficOptions.adultContent && (
                    {fanficOptions.adultContent ? t("callnask:adult.on") : t("callnask:adult.off")}
                )}
              {fanficOptions.adultContent && (
                  <Tooltip>
                      <span className="text-[10px] text-slate-500 cursor-help max-w-full">
                      </span>
                    <TooltipContent side="bottom" className="bg-slate-800 text-slate-200 text-xs max-w-[200px]">
                    </TooltipContent>
                </TooltipProvider>
            </div>
        )}
      {!isFollowUp && !isHomeV2Enabled() && (
          <label className="text-sm text-slate-400 font-medium">
          </label>
            {/* 입력된 캐릭터 칩들 - 🎭 V310.0: displayName만 표시 (설정값은 백엔드로만 전달) */}
              <div
                className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-purple-600/30 to-pink-600/30 border border-purple-500/50 rounded-full text-sm text-white"
                title={
                }
                <span>{parseCharacterDisplayName(char)}</span>
                  type="button"
                    setCharacterInputChips((prev) =>
                    )
                  className="w-4 h-4 flex items-center justify-center hover:bg-white/20 rounded-full transition-colors"
                >
                </button>
            ))}
            <input
              value={characterInputValue}
                const value = e.target.value;
                if (value.includes(",")) {
                    .split(",")
                    .filter((p) => p.length > 0);
                    setCharacterInputChips((prev) => [...prev, ...parts]);
                    return;
                }
              }}
                // 🔧 V160.3: 한글 IME 조합 중 엔터키 중복 입력 버그 수정

                  e.preventDefault();
                    ...prev,
                  ]);
                } else if (
                  !characterInputValue &&
                ) {
                }
              placeholder={
                  ? t("callnask:characters.placeholder")
              }
              data-testid="input-character"
            {/* 🎭 V500.0: Phase 5 - "나 추가" 버튼 */}
              type="button"
                if (!hasPersona) {
                  return;
                const meTranslation = t("callnask:characters.me");
                if (
                  !characterInputChips.some((c) =>
                  )
                  setCharacterInputChips((prev) => [...prev, meLabel]);
                }
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                characterInputChips.some((c) =>
                )
                  : hasPersona
                    : "bg-slate-700 border border-slate-600 text-slate-400 hover:bg-slate-600"
              disabled={
                characterInputChips.some((c) =>
                )
              data-testid="button-add-me"
              <User className="w-3.5 h-3.5" />
                {hasPersona
                  : t("callnask:characters.setProfile")}
            </button>
            {hasPersona && (
                type="button"
                className="flex items-center justify-center w-8 h-8 rounded-full bg-slate-700 border border-slate-600 text-slate-400 hover:bg-slate-600 hover:text-cyan-400 transition-all"
                data-testid="button-edit-profile"
                <Edit3 className="w-3.5 h-3.5" />
            )}
        </div>

      {/* [REPLY_BAR] rendered=false (overlay handles reply UI) */}
        {/* ✋ Shadow Provoker v2: 손 아이콘 -> 🎯 Step 16v2: 질문 목록 팝업 */}
        {/* 🔧 AI 응답 중 비활성화 */}
        {/* 🔧 FINAL FIX: key prop으로 대화방 변경 시 완전 리마운트 - SSE 구독 및 모든 내부 상태 초기화 보장 */}
          (() => {
            const newsSuggested = (currentNewsForBetting as any)
            const hasSuggestedQuestions =
                currentSuggestedQuestions.length > 0) ||
                Array.isArray(newsSuggested) &&
            const isHandDisabled =
              isWaitingForResponse ||

              <Popover
                open={isHandDisabled ? false : showQuestionList}
              >
                  <div
                ${
                    ? "border-slate-600/30 bg-slate-800/50 opacity-40 cursor-not-allowed"
                      ? "scale-90 border-amber-400 bg-amber-900/30"
                        ? "border-cyan-500/50 bg-gradient-to-br from-cyan-500/20 to-blue-500/20"
                          ? "border-amber-500/50 bg-gradient-to-br from-amber-500/20 to-orange-500/20"
                }
                transition-all duration-100 ease-in-out`}
                    aria-label={
                    }
                  >
                      className={`w-10 h-10 ${!isHandDisabled && !isHandAnimating && (suggestedQuestion || teaserCards.length > 0) ? "animate-[wiggle_1s_ease-in-out_infinite]" : ""} ${isHandDisabled ? "grayscale" : ""}`}
                        isHandDisabled ? undefined : suggestedQuestion?.source
                      onLongPress={
                      }
                  </div>
                <PopoverContent
                  align="start"
                >
                    {/* 🎯 Step 16v3: AI 생성 추천 질문 10개 (심층 4개 + 날카로운 6개 통합) */}
                      // 🛡️ Fallback Guard: 토론 진행 중일 때는 뉴스 카드 질문 사용 안 함
                      // currentNewsForBetting이 null이면 직접 입력 플로우 -> 뉴스 폴백 완전 차단
                      const isDirectInputMode = !currentNewsForBetting;
                        isAwaitingSuggestedQuestions && isDirectInputMode;
                        isWaitingForResponse || isDirectInputAwaitingSSE;
                      // 🎯 Ghost Data Fix v3: 직접 입력 모드에서는 sectionFirstSuggested도 사용하지 않음
                      const newsSuggested = (currentNewsForBetting as any)
                      const sectionFirstSuggested =
                          ? (currentSectionNews[0] as any)?.suggestedQuestions


                        currentSuggestedQuestions &&
                      ) {
                        effectiveSuggested = currentSuggestedQuestions;
                        // 폴백 가드가 비활성화된 경우에만 뉴스 카드 질문 사용
                          newsSuggested &&
                          newsSuggested.length > 0
                          effectiveSuggested = newsSuggested;
                          sectionFirstSuggested &&
                          sectionFirstSuggested.length > 0
                          effectiveSuggested = sectionFirstSuggested;
                      }
                      // console.log('[🔍 SUGGESTED RENDER] current:', currentSuggestedQuestions?.length, 'news:', newsSuggested?.length, 'blocked:', shouldBlockFallback, 'effective:', effectiveSuggested?.length);
                      if (effectiveSuggested.length === 0) return null;
                      // 🎨 10개 질문을 2열 그리드로 배치
                      const getCategoryIcon = (
                        idx: number,
                        const lower = q.toLowerCase();
                        if (
                          lower.includes("물리") ||
                          lower.includes("이익") ||
                          lower.includes("주가") ||
                          lower.includes("profit") ||
                          lower.includes("sell") ||
                          lower.includes("cost")
                          return { icon: "💰", category: "돈/손익" };
                        if (
                          lower.includes("타이밍") ||
                          lower.includes("이득 보는") ||
                          lower.includes("timing") ||
                          lower.includes("who gains")
                          return { icon: "🎯", category: "타이밍" };
                        if (
                          lower.includes("팩트") ||
                          lower.includes("통계") ||
                          lower.includes("source") ||
                          lower.includes("evidence") ||
                          lower.includes("number")
                          return { icon: "📊", category: "팩트체크" };
                        if (
                          lower.includes("피해") ||
                          lower.includes("처벌") ||
                          lower.includes("accountab") ||
                          lower.includes("compensat")
                          return { icon: "⚖️", category: "책임" };
                        if (
                          lower.includes("체감") ||
                          lower.includes("달라") ||
                          lower.includes("impact") ||
                          lower.includes("my")
                          return { icon: "🏠", category: "생활" };
                        if (
                          lower.includes("반대로") ||
                          lower.includes("actually") ||
                          lower.includes("opposite") ||
                        )
                        // 😒 냉소
                          lower.includes("또") ||
                          lower.includes("팔려고") ||
                          lower.includes("playbook") ||
                          lower.includes("same old")
                          return { icon: "😒", category: "냉소" };
                        if (
                          lower.includes("추가") ||
                          lower.includes("update") ||
                          lower.includes("new development") ||
                        )
                        // 📢 공식입장
                          lower.includes("공식") ||
                          lower.includes("정정") ||
                          lower.includes("official") ||
                          lower.includes("correction") ||
                        )
                        // 💬 여론
                          lower.includes("여론") ||
                          lower.includes("댓글") ||
                          lower.includes("public") ||
                          lower.includes("outrage") ||
                        )
                        // 기본값: 인덱스 기반 이모지
                          "📊",
                          "🕰️",
                          "🔥",
                          "🎯",
                          "🤔",
                        ];
                          "비교분석",
                          "타임라인",
                          "숨은 동기",
                          "핵심 쟁점",
                          "파급효과",
                        ];
                          icon: defaultIcons[idx % 10],
                        };

                      const checkIsHierarchicalFromDB = (): boolean => {
                        if (hierarchicalQuestionsActive) return true;
                        try {
                            `summon_hierarchical_questions_${embedCode}`,
                          if (hierarchicalData) {
                            const age = Date.now() - (parsed.savedAt || 0);
                              parsed.subQuestions &&
                              age < 5 * 60 * 1000
                              return true;
                          }
                          /* ignore */
                        return false;
                      const isFromDB = checkIsHierarchicalFromDB();
                      return (
                          {/* 🎨 1열 레이아웃으로 10개 버튼 배치 */}
                          <div className="space-y-1">
                              .slice(0, 10)
                                const { icon, category } = getCategoryIcon(
                                  idx,

                                  <button
                                    type="button"
                                      handleSelectQuestion(question, false);
                                    }}
                                    data-testid={`question-suggested-${idx}`}
                                    {isFromDB ? (
                                        {question}
                                    ) : (
                                        <span className="text-lg flex-shrink-0">
                                        </span>
                                          <p className="text-xs font-medium text-slate-400 mb-0.5">
                                          </p>
                                            {question}
                                        </div>
                                    )}
                                );
                          </div>
                      );
                  </div>
              </Popover>
          })()}
        {/* 🎬 V102.0: Hot-Topic 버튼 제거됨 */}
        {/* 🎬 V128.0: 입력창 래퍼 - CHAT 모드에서만 표시 (HOME 모드에서는 하단 coreSituation 사용) */}
          <div className="relative flex-1 flex items-end">
              ref={mainInputRef}
              onChange={(e) => {
                if (e.target.value.length === 0) {
                  // 🎯 입력이 비어지면 높이 초기화
                } else {
                  requestAnimationFrame(() => {
                    textarea.style.height = "48px"; // 먼저 최소 높이로 리셋
                    const newHeight = Math.min(
                      maxHeight,
                    textarea.style.height = `${newHeight}px`;

              }}
                countryConfig.languageCode === "ko"
                  : "👈 Tap for insights"
              rows={1}
              style={{ height: "48px", maxHeight: "120px", overflowY: "auto" }}
                sendMessageMutation.isPending ||
                disambiguateMutation.isPending ||
              }
              aria-label="추가 질문 입력"
                // Enter로 전송, Shift+Enter로 줄바꿈
                  e.preventDefault();
                    const form = e.currentTarget.closest("form");
                      form.dispatchEvent(
                          bubbles: true,
                        }),
                    }
                }
            />
            {/* ✋ UNVERIFIED 배지 (PROVOKER 소스일 때) */}
              <div className="absolute top-1 right-1 flex items-center gap-1 px-1.5 py-0.5 bg-amber-500/20 border border-amber-500/30 rounded text-[10px] text-amber-400">
              </div>
          </div>

        {isFollowUp && (
            type="submit"
              !messageInput.trim() ||
              isWaitingForResponse ||
              confirmCharacterMutation.isPending
            className="h-12 px-6 bg-cyan-600 hover:bg-cyan-500 text-white font-medium transition-colors"
            aria-label="전송"
            {disambiguateMutation.isPending ||
              <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
              <Send className="h-5 w-5" />
          </Button>
      </div>
      {/* 🎬 V128.0: Scenario Studio Dashboard - 시나리오 설정 (모바일: 1열) */}
        <div className="space-y-3 pt-2 border-t border-slate-700/50">
          <p className="text-xs text-slate-400 mb-2">{t("callnask:helper.fields")}</p>
          <div className="space-y-1">
              💡 {t("callnask:scenario.keySituation")}
            <textarea
              onChange={(e) => {
                  ...prev,
                }));
                e.target.style.height = e.target.scrollHeight + "px";
              onInput={(e) => {
                target.style.height = "auto";
              }}
                if (el && scenarioFields.coreSituation) {
                  el.style.height = el.scrollHeight + "px";
              }}
              className={`w-full px-3 py-2 text-sm bg-slate-800 border border-slate-600 rounded text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none resize-none overflow-hidden ${
              }`}
              data-testid="input-scenario-core-situation"
            />

          <div className="space-y-1">
              🌍 {t("callnask:scenario.worldview")}
            <textarea
              value={scenarioFields.worldview}
                setScenarioFields((prev) => ({
                  worldview: e.target.value,
                e.target.style.height = "auto";
              }}
              rows={1}
                isScenarioFieldsLoading ? "animate-pulse bg-slate-700" : ""
              disabled={isScenarioFieldsLoading}
              style={{ minHeight: "40px" }}
          </div>
          {/* 🎬 V128.0: 플롯 */}
            <label className="text-xs text-slate-500 uppercase tracking-wide flex items-center gap-1">
            </label>
              ref={scenarioPlotRef}
              onChange={(e) => {
                  ...prev,
                }));
                e.target.style.height = e.target.scrollHeight + "px";
              placeholder={t("callnask:scenario.plotPlaceholder")}
              className={`w-full px-3 py-2 text-sm bg-slate-800 border border-slate-600 rounded text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none resize-none overflow-hidden ${
              }`}
              data-testid="input-scenario-plot"
            />

          <div className="space-y-2 pt-2">
              <label className="text-xs text-slate-500 uppercase tracking-wide flex items-center gap-1">
              </label>
                {scenarioTargetTokens <= 2000
                  : scenarioTargetTokens <= 4000
                    : scenarioTargetTokens <= 6000
                      : t("callnask:length.max")}
            </div>
              type="range"
              max={8000}
              value={scenarioTargetTokens}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
            />
              <span>{t("callnask:length.short")}</span>
            </div>

          <div
            data-testid="legal-disclaimer-home"
            <p className="text-[12px] text-[#999] leading-relaxed">
            </p>
              onClick={() => setShowDisclaimerModal(true)}
              data-testid="link-disclaimer-terms"
              {t('callnask:footer.disclaimer_terms')}
            <a
              className="mt-2 text-[12px] text-purple-400 hover:text-purple-300 underline transition-colors pointer-events-auto py-3 px-4 min-h-[44px] inline-flex items-center justify-center"
            >
            </a>

          {!hideActionBar && renderScenarioActionBar()}
          {/* 작가 애니메이션 */}
            <div className="flex items-center gap-2 text-sm text-purple-400 animate-pulse">
              <span>작가가 시나리오를 구상하고 있습니다...</span>
                <span
                  style={{ animationDelay: "0ms" }}
                <span
                  style={{ animationDelay: "150ms" }}
                <span
                  style={{ animationDelay: "300ms" }}
              </span>
          )}
      )}
      {/* ✋ PROVOKER Disclaimer (PROVOKER 소스일 때만 표시) */}
        showUnverifiedBadge &&
          <div className="px-2 py-1 bg-amber-900/20 border border-amber-700/30 rounded text-xs text-amber-400/80">
            {suggestedQuestion.disclaimerShort ||
          </div>
    </form>

    <>
      {!(viewMode === "HOME" && isMyDeluHomeEnabled()) && <OnboardingModal />}
      <UserPersonaModal
        onOpenChange={setShowUserPersonaModal}
      {/* 🎭 V2.0: 필명(닉네임) 설정 모달 */}
        <DialogContent className="bg-slate-900 border-slate-700 max-w-md">
            <DialogTitle className="text-white flex items-center gap-2">
              {t("callnask:authorNickname.title")}
          </DialogHeader>
            <p className="text-sm text-slate-400">
            </p>
              <input
                value={nicknameInput}
                  const value = e.target.value;
                  setNicknameError(null);
                  setIsCheckingAvailability(false);
                  if (value.length >= 3 && value.length <= 15) {
                      setNicknameAvailable(true);
                      setIsCheckingAvailability(true);
                      setNicknameAvailable(available);
                      if (!available) {
                      }
                  }
                placeholder="3~15자 필명 입력"
                data-testid="input-nickname"
              <div className="flex items-center gap-2 text-sm">
                  <span className="text-slate-400 flex items-center gap-1">
                    확인 중...
                )}
                  nicknameAvailable === true &&
                    <span className="text-green-400 flex items-center gap-1">
                      사용 가능한 필명입니다
                  )}
                  <span className="text-red-400">{nicknameError}</span>
              </div>
            <div className="flex gap-2 justify-end pt-2">
                onClick={() => setShowNicknameModal(false)}
                data-testid="btn-cancel-nickname"
                취소
              <button
                  if (nicknameInput.length < 3) {
                    return;
                  if (nicknameInput.length > 15) {
                    return;
                  const result = await setNickname(nicknameInput);
                    toast({
                      description: `"${nicknameInput}"(으)로 설정되었습니다.`,

                    trackPenNameSetup(nicknameModalOpenTimeRef.current, isUpdate);
                  } else {
                  }
                disabled={
                  isCheckingAvailability ||
                  (nicknameAvailable === false && nicknameInput !== nickname)
                className="px-4 py-2 text-sm bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                  <Loader2 className="w-3 h-3 animate-spin" />
                저장
            </div>
        </DialogContent>

      <AlertDialog open={showSceneLimitModal} onOpenChange={setShowSceneLimitModal}>
          <AlertDialogHeader>
              <AlertTriangle className="w-5 h-5 text-amber-400" />
            </AlertDialogTitle>
              {t('callnask:sceneWarning.narrativeLimitDesc')}
          </AlertDialogHeader>
            <AlertDialogCancel className="bg-slate-700 text-white hover:bg-slate-600 border-slate-600">
            </AlertDialogCancel>
              className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white"
                setShowSceneLimitModal(false);
              }}
              {t('callnask:sceneWarning.completeStory')}
          </AlertDialogFooter>
      </AlertDialog>

      <AlertDialog open={showAdultConsentDialog} onOpenChange={setShowAdultConsentDialog}>
          <AlertDialogHeader>
              🔞 {t("callnask:adult_mode.label")}
            <AlertDialogDescription className="text-slate-300">
            </AlertDialogDescription>
          <AlertDialogFooter className="flex gap-2 mt-4">
              className="bg-slate-700 text-white hover:bg-slate-600 border-slate-600"
            >
            </AlertDialogCancel>
              className="bg-red-600 hover:bg-red-700 text-white"
              data-testid="button-adult-consent-confirm"
              {t("callnask:adult_mode.confirm")}
          </AlertDialogFooter>
      </AlertDialog>
      <Dialog open={showDisclaimerModal} onOpenChange={setShowDisclaimerModal}>
          <DialogHeader>
              <FileText className="w-5 h-5 text-cyan-400" />
            </DialogTitle>
          <div className="space-y-4 pt-2 text-slate-300 text-sm leading-relaxed">
              <section key={index}>
                  {section.h}
                <div className="space-y-2">{section.p.map((paragraph, pIndex) => (<p key={pIndex} dangerouslySetInnerHTML={{ __html: paragraph }} />))}</div>
            ))}
            <div className="pt-4 border-t border-slate-700 text-center">
                {disclaimerContent.last_updated}
            </div>
        </DialogContent>

      <Dialog
        onOpenChange={(open) => !open && setCascadeDialog(null)}
        <DialogContent className="bg-slate-900 border-slate-700 max-w-md">
            <DialogTitle className="text-white">
                ? "이름 변경 범위 선택"
            </DialogTitle>
          <div className="space-y-3 pt-2">
              <>
                  "{cascadeDialog?.originalName}" → "{cascadeDialog?.newName}"
                <div className="space-y-2">
                    onClick={() =>
                      applyCascadeNameChange(
                        cascadeDialog.messageId,
                        cascadeDialog.newName!,
                    }
                    data-testid="button-cascade-current"
                    <div className="font-medium text-white">이 발언만</div>
                      현재 말풍선의 이름만 변경합니다
                  </button>
                    onClick={() =>
                      applyCascadeNameChange(
                        cascadeDialog.messageId,
                        cascadeDialog.newName!,
                    }
                    data-testid="button-cascade-forward"
                    <div className="font-medium text-white">이후 발언 전체</div>
                      이 시점부터 이후 모든 동일 화자 변경
                  </button>
                    onClick={() =>
                      applyCascadeNameChange(
                        cascadeDialog.messageId,
                        cascadeDialog.newName!,
                    }
                    data-testid="button-cascade-global"
                    <div className="font-medium text-white">전체 대화</div>
                      세션 내 모든 동일 화자 이름 변경
                  </button>
              </>
              <>
                  "{cascadeDialog?.originalName}" 말풍선을{" "}
                  으로 이동
                <div className="space-y-2">
                    onClick={() =>
                      applyCascadePositionChange(
                        cascadeDialog.messageId,
                        cascadeDialog.newPosition!,
                    }
                    data-testid="button-cascade-position-current"
                    <div className="font-medium text-white">이 발언만</div>
                      현재 말풍선만 위치 변경
                  </button>
                    onClick={() =>
                      applyCascadePositionChange(
                        cascadeDialog.messageId,
                        cascadeDialog.newPosition!,
                    }
                    data-testid="button-cascade-position-forward"
                    <div className="font-medium text-white">이후 발언 전체</div>
                      이 시점부터 이후 모든 동일 화자 위치 변경
                  </button>
                    onClick={() =>
                      applyCascadePositionChange(
                        cascadeDialog.messageId,
                        cascadeDialog.newPosition!,
                    }
                    data-testid="button-cascade-position-global"
                    <div className="font-medium text-white">전체 대화</div>
                      세션 내 모든 동일 화자 위치 일괄 변경
                  </button>
              </>
            <button
              className="w-full py-2 text-sm text-slate-400 hover:text-white transition-colors"
            >
            </button>
        </DialogContent>
      {/* 📖 V133.0: 시나리오 모드 루트 래퍼 - 다크 페이퍼 테마 (HOME 제외) */}
        className={`h-[100dvh] grid grid-rows-[auto_1fr_auto] overflow-x-hidden ${selectedGenre && viewMode !== "HOME" ? "bg-[#040404]" : "bg-[#040404]"}`}
        {/* 1. 상단 Hero 영역 - Terminal Style (고정: 스크롤 영향 없음) */}
        <div
          className={`sticky top-0 z-50 ${selectedGenre && viewMode !== "HOME" ? " bg-gradient-to-b from-[#10122B] to-[#0F1020]/95 backdrop-blur-sm" : "bg-gradient-to-b from-[#10122B] to-[#0F1020]"}`}
          <div className="px-4 py-4 space-y-4 max-w-6xl mx-auto bg-gradient-to-b from-[#10122B] to-[#0F1020]">
            {/* 🏠 Step 123: viewMode 기반 렌더링 (데이터 유무가 아닌 명시적 상태로 분기) */}
              <>
                <div className="flex items-center justify-between px-5 h-[48px] md:h-[56px] overflow-visible bg-gradient-to-b from-[#10122B] to-[#0F1020]">
                  <div className="flex-1 flex justify-start mt-4">
                      <DropdownMenuTrigger asChild>
                          className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-purple-700 bg-white/80 border border-purple-300 rounded-lg hover:bg-white hover:border-purple-400 transition-colors"
                        >
                          <span className="hidden sm:inline">
                              ? t("callnask:authorNickname.displayWithSuffix", {
                                })
                          </span>
                        </button>
                      <DropdownMenuContent
                        className="bg-white border-purple-200 min-w-[180px] shadow-lg"
                        <DropdownMenuItem
                            setNicknameInput(nickname || "");
                            setNicknameAvailable(null);
                            setShowNicknameModal(true);
                          className="flex items-center gap-2 cursor-pointer text-purple-700 focus:bg-purple-200 focus:text-purple-800"
                        >
                          <span>
                              ? t("callnask:authorNickname.change")
                          </span>
                        <DropdownMenuItem
                          className="flex items-center gap-2 cursor-pointer text-purple-700 focus:bg-purple-200 focus:text-purple-800"
                        >
                          <span>Disclaimer & Terms</span>
                      </DropdownMenuContent>
                  </div>
                  <div
                    onClick={() => {
                      const hasChanges =
                        scenarioCharacters.some((c) => c.trim()) ||
                          (v) => v && v.trim(),

                        if (
                            countryConfig.languageCode === "ko"
                              : "All current settings will be reset. Refresh to home screen?",
                        ) {
                        }
                        window.location.href = "/callnask";
                    }}
                  >
                    <div className="relative h-[75px] md:h-[86px] flex items-center justify-center overflow-visible mt-6">
                      <img
                        alt="myDelu"
                        data-testid="img-logo"
                      {/* 별 이미지 (8초 회전) - 중앙 상단 배치 */}
                        src={myDeluStarsLogo}
                        animate={{ rotate: [0, 360] }}
                        className="absolute z-0 pointer-events-none"
                          left: '73%',
                          transform: 'translateX(0%)',
                          height: 'auto',
                      />
                  </div>
                  <div className="flex-1 flex justify-end mt-4">
                      <DropdownMenuTrigger asChild>
                          className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-purple-700 bg-white/80 border border-purple-300 rounded-lg hover:bg-white hover:border-purple-400 transition-colors"
                        >
                          <ChevronDown className="w-3 h-3 text-slate-400" />
                      </DropdownMenuTrigger>
<DropdownMenuContent
                        align="end"
                        className="border-0"
                        style={{
                          background: "#FFFFFF",
                          boxShadow: "0 12px 30px rgba(0,0,0,0.35)"
                        }}
                      >
                        {Object.values(COUNTRY_CONFIGS).map((country) => (
                          <DropdownMenuItem
                            key={country.code}
                            onClick={() => handleCountryChange(country.code)}
                            className="flex items-center gap-2 cursor-pointer"
                            style={{
                              color: "#3A0F2E",
                              background: selectedCountry === country.code ? "#E6D4FF" : "transparent",
                              fontWeight: selectedCountry === country.code ? 500 : 400
                            }}
                            data-testid={`country-option-${country.code}`}
                          >
                            <span>{country.name}</span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
<DropdownMenuContent
                        align="end"
                        className="border-0"
                        style={{
                          background: "#FFFFFF",
                          boxShadow: "0 12px 30px rgba(0,0,0,0.35)"
                        }}
                      >
                        {Object.values(COUNTRY_CONFIGS).map((country) => (
                          <DropdownMenuItem
                            key={country.code}
                            onClick={() => handleCountryChange(country.code)}
                            className="flex items-center gap-2 cursor-pointer"
                            style={{
                              color: "#3A0F2E",
                              background: selectedCountry === country.code ? "#E6D4FF" : "transparent",
                              fontWeight: selectedCountry === country.code ? 500 : 400
                            }}
                            data-testid={`country-option-${country.code}`}
                          >
                            <span>{country.name}</span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
<DropdownMenuContent
                        align="end"
                        className="border-0"
                        style={{
                          background: "#FFFFFF",
                          boxShadow: "0 12px 30px rgba(0,0,0,0.35)"
                        }}
                      >
                        {Object.values(COUNTRY_CONFIGS).map((country) => (
                          <DropdownMenuItem
                            key={country.code}
                            onClick={() => handleCountryChange(country.code)}
                            className="flex items-center gap-2 cursor-pointer"
                            style={{
                              color: "#3A0F2E",
                              background: selectedCountry === country.code ? "#E6D4FF" : "transparent",
                              fontWeight: selectedCountry === country.code ? 500 : 400
                            }}
                            data-testid={`country-option-${country.code}`}
                          >
                            <span>{country.name}</span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
<DropdownMenuContent
                        align="end"
                        className="border-0"
                        style={{
                          background: "#FFFFFF",
                          boxShadow: "0 12px 30px rgba(0,0,0,0.35)"
                        }}
                      >
                        {Object.values(COUNTRY_CONFIGS).map((country) => (
                          <DropdownMenuItem
                            key={country.code}
                            onClick={() => handleCountryChange(country.code)}
                            className="flex items-center gap-2 cursor-pointer"
                            style={{
                              color: "#3A0F2E",
                              background: selectedCountry === country.code ? "#E6D4FF" : "transparent",
                              fontWeight: selectedCountry === country.code ? 500 : 400
                            }}
                            data-testid={`country-option-${country.code}`}
                          >
                            <span>{country.name}</span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
<DropdownMenuContent
                        align="end"
                        className="border-0"
                        style={{
                          background: "#FFFFFF",
                          boxShadow: "0 12px 30px rgba(0,0,0,0.35)"
                        }}
                      >
                        {Object.values(COUNTRY_CONFIGS).map((country) => (
                          <DropdownMenuItem
                            key={country.code}
                            onClick={() => handleCountryChange(country.code)}
                            className="flex items-center gap-2 cursor-pointer"
                            style={{
                              color: "#3A0F2E",
                              background: selectedCountry === country.code ? "#E6D4FF" : "transparent",
                              fontWeight: selectedCountry === country.code ? 500 : 400
                            }}
                            data-testid={`country-option-${country.code}`}
                          >
                            <span>{country.name}</span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
<DropdownMenuContent
                        align="end"
                        className="border-0"
                        style={{
                          background: "#FFFFFF",
                          boxShadow: "0 12px 30px rgba(0,0,0,0.35)"
                        }}
                      >
                        {Object.values(COUNTRY_CONFIGS).map((country) => (
                          <DropdownMenuItem
                            key={country.code}
                            onClick={() => handleCountryChange(country.code)}
                            className="flex items-center gap-2 cursor-pointer"
                            style={{
                              color: "#3A0F2E",
                              background: selectedCountry === country.code ? "#E6D4FF" : "transparent",
                              fontWeight: selectedCountry === country.code ? 500 : 400
                            }}
                            data-testid={`country-option-${country.code}`}
                          >
                            <span>{country.name}</span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
<DropdownMenuContent
                        align="end"
                        className="border-0"
                        style={{
                          background: "#FFFFFF",
                          boxShadow: "0 12px 30px rgba(0,0,0,0.35)"
                        }}
                      >
                        {Object.values(COUNTRY_CONFIGS).map((country) => (
                          <DropdownMenuItem
                            key={country.code}
                            onClick={() => handleCountryChange(country.code)}
                            className="flex items-center gap-2 cursor-pointer"
                            style={{
                              color: "#3A0F2E",
                              background: selectedCountry === country.code ? "#E6D4FF" : "transparent",
                              fontWeight: selectedCountry === country.code ? 500 : 400
                            }}
                            data-testid={`country-option-${country.code}`}
                          >
                            <span>{country.name}</span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
<DropdownMenuContent
                        align="end"
                        className="border-0"
                        style={{
                          background: "#FFFFFF",
                          boxShadow: "0 12px 30px rgba(0,0,0,0.35)"
                        }}
                      >
                        {Object.values(COUNTRY_CONFIGS).map((country) => (
                          <DropdownMenuItem
                            key={country.code}
                            onClick={() => handleCountryChange(country.code)}
                            className="flex items-center gap-2 cursor-pointer"
                            style={{
                              color: "#3A0F2E",
                              background: selectedCountry === country.code ? "#E6D4FF" : "transparent",
                              fontWeight: selectedCountry === country.code ? 500 : 400
                            }}
                            data-testid={`country-option-${country.code}`}
                          >
                            <span>{country.name}</span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
<DropdownMenuContent
                        align="end"
                        className="border-0"
                        style={{
                          background: "#FFFFFF",
                          boxShadow: "0 12px 30px rgba(0,0,0,0.35)"
                        }}
                      >
                        {Object.values(COUNTRY_CONFIGS).map((country) => (
                          <DropdownMenuItem
                            key={country.code}
                            onClick={() => handleCountryChange(country.code)}
                            className="flex items-center gap-2 cursor-pointer"
                            style={{
                              color: "#3A0F2E",
                              background: selectedCountry === country.code ? "#E6D4FF" : "transparent",
                              fontWeight: selectedCountry === country.code ? 500 : 400
                            }}
                            data-testid={`country-option-${country.code}`}
                          >
                            <span>{country.name}</span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                </div>
              </>
              /* 채팅 화면: 홈 버튼 + 통합 고지 + 편집/공유 버튼 */
                {/* 🎬 V94.0: Director Mode - 취소/저장 버튼 (편집 모드일 때) */}
                  <>
                      onClick={cancelDirectorMode}
                      data-testid="button-director-cancel"
                      <X className="w-4 h-4" />
                    </button>
                    {/* 편집 모드 표시 */}
                      <span className="text-sm text-purple-700 font-bold">
                        {Object.keys(directorEditedMessages).length > 0 &&
                      </span>

                      onClick={saveDirectorEdits}
                        Object.keys(directorEditedMessages).length === 0
                      className={`flex-shrink-0 flex items-center gap-1.5 px-2 sm:px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                          ? "text-white bg-emerald-500 border border-emerald-500 hover:bg-emerald-600 shadow-md shadow-emerald-500/30"
                      }`}
                    >
                      <span className="hidden sm:inline">{t('callnask:editMode.save')}</span>

                    {selectedGenre && isCreativeGenreFE(selectedGenre) && (
                        onClick={handleSaveFanfic}
                        className={`flex-shrink-0 flex items-center gap-1.5 px-2 sm:px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                            ? "text-fuchsia-600 bg-white border border-fuchsia-400 hover:bg-fuchsia-50 hover:border-fuchsia-500"
                        }`}
                      >
                        <span className="hidden sm:inline">{t('callnask:editMode.archive')}</span>
                    )}
                ) : (
                    {/* 🎬 V531: 좌측 - myDelu 로고 (클릭 시 홈으로 이동) - V551: 돌아가는 별 애니메이션 */}
                      onClick={handleGoHomeWithCheck}
                      className="flex-shrink-0 flex items-center transition-opacity hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <RotateCcw className="w-6 h-6 animate-spin text-slate-400" />
                        <div className="relative h-[36px] flex items-center justify-center overflow-visible">
                            src={myDeluTextLogo}
                            className="h-full object-contain relative z-10"
                          <motion.img
                            alt=""
                            transition={{ duration: 80, repeat: Infinity, ease: 'linear' }}
                            style={{ 
                              top: '-15%',
                              width: '35%',
                            }}
                        </div>
                    </button>
                    {/* ℹ️ V579: Info Dropdown 버튼 */}
                      countryCode={selectedCountry}
                    />
                    {/* 🎬 V531: 중앙 스페이서 - 버튼들을 우측으로 밀기 */}

                    {/* 🎬 V534: 보관함 버튼 (Folder 아이콘으로 변경) */}
                      isCreativeGenreFE(selectedGenre) &&
                        <button
                          className="flex-shrink-0 flex items-center gap-1 px-2 sm:px-3 py-2 text-sm font-medium text-purple-700 bg-white border border-purple-300 rounded-lg hover:bg-purple-100 hover:border-purple-400 transition-colors"
                        >
                          <span className="hidden sm:inline">
                          </span>
                            {savedFanficsList.length}
                        </button>

                    {selectedGenre &&
                      (watchModeTurns.length >= 1 ||
                        <button
                            if (!hasUnsavedChanges) return;
                            if (success) {
                                "[🎬 V531] Save button clicked - saved successfully",
                              toast({
                                description: t("callnask:save.successDesc"),
                              });
                            }
                          disabled={!hasUnsavedChanges}
                            hasUnsavedChanges
                              : "text-slate-400 bg-slate-200 border border-slate-300 cursor-not-allowed opacity-60"
                          data-testid="button-manual-save"
                          <Save className="w-4 h-4" />
                            {t("callnask:actions.save")}
                        </button>

                    <button
                      disabled={
                        (displayedMessages.length === 0 &&
                      }
                      data-testid="button-director-edit"
                      <Edit3 className="w-4 h-4" />
                        {t("callnask:actions.edit")}
                    </button>
                    {/* 📢 V95.0 + V537 + V542: 공유 버튼 - 저장 안된 경우 자동 저장 후 익명화 애니메이션 후 공유 */}
                      onClick={async () => {
                          if (
                            displayedMessages.length === 0
                            toast({
                              description: "공유할 메시지가 없습니다.",
                            });
                            return;
                          
                          const lastMsg = displayedMessages[displayedMessages.length - 1];
                            !isWaitingForResponse &&
                            (lastMsg?.content?.length ?? 0) > 20;
                          console.log("[🛡️ V649 SHARE GUARD]", {
                            messageCount: displayedMessages.length,
                            hasFinalContent
                          
                            setPendingShare(true);
                            pendingShareTriggerRef.current = async () => {
                              document.querySelector('[data-testid="button-share"]')?.dispatchEvent(
                              );
                            toast({
                              description: "마지막 문장을 정리 중입니다...",
                            });
                          }
                          // 🛡️ V537: 창작 장르 + 캐릭터 있으면 익명화 처리
                            selectedGenre && isCreativeGenreFE(selectedGenre);
                          // 🎬 V542: fanficIdForShare - 자동 저장 시 새 ID, 기존 저장된 경우 editingFanficId

                          if (isCreativeMode && !editingFanficId) {
                              "[📢 V542] Auto-saving before share...",
                            const savedId = doSaveAndGetId(false); // 조용히 저장 (토스트 없이)
                              // 저장 실패 시 공유 중단
                                title: t("toast.saveFailed"),
                                  "callnask:toast.autoSaveBeforeShareFailed",
                                variant: "destructive",

                            }
                            fanficIdForShare = savedId;
                            toast({
                              description: t(
                              ),
                            });
                          }

                            // V560: 즉시 모달 열기
                            // V539: Gemini API로 캐릭터 분석 + personaLabel 생성
                              extractAllCharacterMetadata(characterInputChips);
                            // V539: API 호출로 personaLabel 동적 생성
                            try {
                                "/api/analyze-characters",
                                  method: "POST",
                                    "Content-Type": "application/json",
                                  body: JSON.stringify({
                                      (c) => c.displayName,
                                    language:
                                        ? "ko"
                                          ? "ja"
                                  }),
                              );
                              if (apiResponse.ok) {
                                // V539.1: 분석 결과를 메타데이터에 병합 (성별, 연령대, 스토리역할 포함)
                                charMetadata = rawMetadata.map((meta, idx) => {
                                    analyzed.characters?.find(
                                        name: string;
                                        occupation: string;
                                        ageGroup?: string;
                                        translatedName?: string;
                                    );
                                    // V541.11: translatedName이 있고 원본과 다르면 번역된 이름 사용
                                      matchedAnalysis.translatedName;
                                      translatedName &&
                                    const newNameVariations =
                                        ? [
                                            meta.displayName,
                                        : meta.nameVariations;
                                    return {
                                      displayName: shouldUseTranslated
                                        : meta.displayName,
                                      personaLabel:
                                        meta.personaLabel,
                                        matchedAnalysis.occupation ||
                                      // V539.1: 기존 값 유지하며 병합 (undefined 덮어쓰기 방지)
                                        matchedAnalysis.gender &&
                                          ? matchedAnalysis.gender
                                      ageGroup:
                                        meta.ageGroup,
                                        matchedAnalysis.storyRole ||
                                          ? "protagonist"
                                            ? "love_interest"
                                    };
                                  // V539.1: 매칭 실패 시에도 순서 기반 storyRole 부여
                                    ...meta,
                                      idx === 0
                                        : idx === 1
                                          : "supporting",
                                });
                              }
                              console.warn(
                                err,
                            }
                            if (charMetadata.length > 0) {
                              const fullStoryText = displayedMessages
                                .join("\n\n");
                                fullStoryText,
                              );
                              // 익명화된 메시지 생성
                                (msg: Message) => ({
                                  content: anonymizeStoryText(
                                    charMetadata,
                                  agentName: msg.agentName,
                                  sources: msg.sources,
                                  metadata: msg.metadata,
                                }),

                              setAnonymizationCharacters(charMetadata);
                                anonymizedMessages,
                                characterMetadata: charMetadata,
                              });
                              return; // SafeShareModal이 공유 흐름을 처리
                          }
                          // 익명화 없이 바로 공유 (비창작 장르) - V542: fanficIdForShare 전달
                            displayedMessages.map((msg: Message) => ({
                              content: msg.content,
                              senderName: msg.senderName,
                              isGrounded: msg.isGrounded,
                              position: msg.position,
                            null,
                            fanficIdForShare,
                        } catch (error: any) {
                          const shareLang =
                          const shareT =
                            SHARE_TOAST_TRANSLATIONS["en"];
                            title: shareT.failTitle,
                            variant: "destructive",

                      }}
                        isWaitingForResponse || displayedMessages.length === 0
                      className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-fuchsia-600 bg-white border border-fuchsia-300 rounded-lg hover:bg-fuchsia-100 hover:border-fuchsia-400 active:bg-fuchsia-200 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span className="hidden sm:inline">
                      </span>
                  </>
              </div>
          </div>

        <div
          style={{
            touchAction: "pan-y pinch-zoom",
        >
          {viewMode === "HOME" ? (
            isMyDeluHomeEnabled() ? (
                onCreateNovel={(chars, preset, storySettings) => {
                  setCharacterInputChips(chars);
                    setSelectedGenre(preset.genre);
                  }
                  if (storySettings) {
                    setPendingStorySettings(storySettings);
                  // V640: AI 추천 트래킹
                  aiUsedForSetupRef.current = true;
                  setPendingOnboardingChars(chars);
                onOpenStorage={() => setShowFanficLibrary(true)}
                userPersona={userPersona}
                isGenerating={isWaitingForResponse}
                onAdultToggle={handleAdultToggle}
            ) : (
              <div className="flex flex-col flex-1 bg-gradient-to-b from-[#6B5B95] to-[#8B4B6B]">
                  <div className="max-w-2xl mx-auto">
                    {renderSearchInputForm(false, true)}
                </div>
                <div className="hidden flex-1 overflow-y-auto px-4 py-6 bg-[#040404]">
                    {/* 💸 MONEY TAB v3.5 - Stock Arena Layout */}
                    <div className="mb-6 space-y-6">
                      <div className="-mx-4 -mt-6">
                          languageCode={countryConfig.languageCode}
                      </div>
                      {/* [Level 1: Hero] Stock Arena - VS Cards Carousel */}
                        cards={(() => {
                            ...currentSectionNews,
                            .sort(
                                (b.heatScore ?? b.controversyScore ?? 0) -
                            )
                            .map((news) => ({
                              // 🎯 Step 207 Fix: transformedTitle에도 cleanNewsTitle 적용
                                news.transformedTitle || news.title,
                              vsQuestion:
                              sideA: news.sideA || "긍정적",
                              heatScore:
                              isVerified: news.isVerified !== false,
                            }));
                        })()}
                          const news = currentSectionNews.find(
                          );

                          if (displayedMessages.length > 0) {
                              "[🔄 Step 205] StockArena card click with existing messages - resetting session",
                            await resetSessionForNewQuestion();

                            topic: card.title.slice(0, 100),
                            countryCode: countryConfig.code,

                          setStockQuoteData(null);
                          setMessageInput(news.verdictQuestion || card.title);
                          if (
                            news.subQuestions.length > 0
                            sessionStorage.setItem(
                              JSON.stringify({
                                subQuestions: news.subQuestions,
                              }),
                            console.log(
                              news.title,
                              "items",
                            setCurrentSuggestedQuestions(news.subQuestions);
                            hierarchicalQuestionsActiveRef.current = true;
                            sessionStorage.removeItem(
                            );
                              news.suggestedQuestions || [],
                            setHierarchicalQuestionsActive(false);
                          }
                          console.log(
                            deepDive,
                          setCurrentDeepDiveQuestions(deepDive);
                          const isFirstQuestion = true;
                          const snapshotWithQuestions: NewsItem | undefined =
                              ? {
                                  deepDiveQuestions: deepDive || undefined,
                              : undefined;
                          submitQuestion(
                            false,
                            card.title, // displayTopic은 viral hook 유지 (UI 표시용)
                            snapshotWithQuestions,
                        }}
                      />
                      {/* [Level 2: Sub] Fear & Greed Gauge */}
                        <FearGreedGauge
                            if (currentSectionNews.length === 0) return 50;
                              currentSectionNews.reduce(
                                  sum +
                                0,
                            return Math.round(avgHeat);
                          isLoading={isInternalNewsLoading}

                        <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
                            <Search className="w-4 h-4 text-cyan-400" />
                          </h3>
                            <div className="relative">
                              <Input
                                onChange={(e) =>
                                }
                                  if (
                                    stockSearchQuery.trim()
                                    e.preventDefault();
                                      stockSearchQuery.match(/\$?([A-Z]{1,5})/);
                                      handleStockResultClick(
                                        "",
                                    } else {
                                      submitQuestion(stockSearchQuery, false);
                                  }
                                placeholder="종목명/티커 입력 (예: AAPL, 테슬라)"
                                  sendMessageMutation.isPending ||
                                }
                                data-testid="input-stock-search"
                              {isSearchingStock && (
                                  <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
                              )}
                          </div>
                          {/* 🔽 Search Results Dropdown */}
                            stockSearchResults.length > 0 && (
                                {stockSearchResults.map((result, idx) => (
                                    key={`${result.symbol}-${idx}`}
                                      handleStockResultClick(
                                        result.shortname,
                                    }
                                    data-testid={`stock-result-${result.symbol}`}
                                    <div className="flex items-center gap-2">
                                        {result.symbol}
                                      <span className="text-slate-300 text-sm truncate max-w-[180px]">
                                      </span>
                                    <span className="text-xs text-slate-500">
                                    </span>
                                ))}
                            )}
                          {searchedTicker && (
                              <Badge
                                className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30"
                                {searchedTicker}
                              <button
                                className="text-xs text-slate-500 hover:text-slate-300"
                              >
                              </button>
                          )}
                      </div>
                  )}
                  {/* 뉴스 그리드 */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <div
                          className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4 animate-pulse"
                          <div className="flex items-start gap-3 mb-3">
                            <div className="flex-1 space-y-2">
                              <div className="h-3 bg-slate-700/60 rounded w-1/2"></div>
                          </div>
                            <div className="h-3 bg-slate-700/50 rounded w-full"></div>
                            <div className="h-3 bg-slate-700/50 rounded w-4/6"></div>
                          <div className="mt-4 flex gap-2">
                            <div className="h-6 w-16 bg-slate-700/40 rounded"></div>
                        </div>
                    </div>
                    <div className="text-center py-16 text-slate-500">
                      <p className="text-sm font-mono text-red-400 mb-4">
                      </p>
                        onClick={() => refetchInternalNews()}
                        data-testid="retry-load-news"
                        다시 시도 (Retry)
                    </div>
                    <div className="text-center py-16 text-slate-500">
                      <p className="text-sm font-mono">{emptyMessage}</p>
                  ) : currentSectionNews.length > 0 ? (
                      {/* 💸 MONEY 탭: Arena 아래 나머지 뉴스 (접기/펼치기) - TOP 4 already shown in Arena */}
                        <>
                          {currentSectionNews.length > 4 && (
                              onClick={() => setShowAllNews(!showAllNews)}
                              data-testid="toggle-all-news"
                              <ChevronDown
                              />
                                ? "접기"
                            </button>

                          {showAllNews && currentSectionNews.length > 4 && (
                              {[...currentSectionNews]
                                  (a, b) =>
                                    (a.controversyScore ?? 0),
                                .slice(4)
                                  const currentCategory = NEWS_CATEGORIES.find(
                                  );
                                    <button
                                      onClick={() => {
                                          topic: (
                                          ).slice(0, 100),
                                          countryCode: countryConfig.code,

                                        setStockQuoteData(null);
                                        const cleanTitle = cleanNewsTitle(
                                        );
                                          news.verdictQuestion || cleanTitle,
                                        // 🎯 계층형 질문: DB subQuestions가 있으면 sessionStorage에 저장 + 상태 설정
                                          news.subQuestions &&
                                        ) {
                                            `summon_hierarchical_questions_${embedCode}`,
                                              parentQuestion: news.title,
                                              savedAt: Date.now(),
                                          );
                                            "[🎯 Hierarchical] Saved DB subQuestions for compact list:",
                                            news.subQuestions.length,
                                          );
                                            news.subQuestions,
                                          setHierarchicalQuestionsActive(true);
                                        } else {
                                            `summon_hierarchical_questions_${embedCode}`,
                                          setCurrentSuggestedQuestions(
                                          );
                                          hierarchicalQuestionsActiveRef.current = false;
                                        console.log(
                                          (news as any).deepDiveQuestions,
                                        setCurrentDeepDiveQuestions(
                                            null,
                                        const isFirstQuestion =
                                        // 🎯 Step 203: 뉴스 카드 클릭 시 미리 생성된 verdictQuestion 사용
                                          news.verdictQuestion || cleanTitle, // 📰 DB 질문 우선
                                          news.sourceUrl || news.link,
                                          news.title, // searchQuery
                                        );
                                      className="group w-full text-left bg-slate-900/50 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 rounded-lg p-3 transition-all duration-200 flex items-center gap-3"
                                      disabled={
                                        isWaitingForResponse
                                    >
                                        {currentCategory?.emoji || "🔥"}
                                      <div className="flex-1 min-w-0">
                                          {cleanNewsTitle(
                                          )}
                                      </div>
                                        <span className="px-2 py-0.5 text-xs font-bold bg-red-500/20 text-red-400 rounded-full flex-shrink-0">
                                        </span>
                                      <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 flex-shrink-0" />
                                  );
                            </div>
                        </>
                        /* 다른 카테고리: 추천 배팅 카드 + 기존 그리드 레이아웃 */
                          {/* 🎯 Recommended Betting Card for this Category */}
                            const recommendedNews = [...currentSectionNews]
                              .sort(
                                  (b.controversyScore ?? 0) -
                              )[0];
                              (c) => c.id === selectedNewsSection,
                            const isCategoryCompleted =


                              <div className="mb-6">
                                  <Target className="w-4 h-4 text-yellow-400" />
                                    {getUITranslation(
                                    )}
                                  {isCategoryCompleted && (
                                      <Check className="w-3 h-3" />{" "}
                                    </span>
                                </div>
                                  onClick={() => {
                                    const cleanTitle = cleanNewsTitle(
                                        recommendedNews.title,
                                    trackAnalyticsEvent("card_click", {
                                      country: countryConfig.name,
                                    });
                                    setCurrentNewsForBetting(recommendedNews);
                                    setMessageInput(
                                        cleanTitle,
                                    const isFirstQuestion =
                                    // 🎯 Step 203: 뉴스 카드 클릭 시 미리 생성된 verdictQuestion 사용
                                      recommendedNews.verdictQuestion ||
                                      false,
                                        recommendedNews.link,
                                      recommendedNews.title, // searchQuery
                                        ? recommendedNews
                                    );
                                  className={`w-full text-left rounded-xl overflow-hidden transition-all duration-200
                                    isCategoryCompleted
                                      : "bg-gradient-to-r from-yellow-900/30 via-slate-900 to-orange-900/30 border-2 border-yellow-500/40 hover:border-yellow-400"
                                  hover:shadow-lg hover:shadow-yellow-500/10 hover:-translate-y-0.5
                                `}
                                  disabled={
                                    isWaitingForResponse
                                >
                                    <div className="flex items-center gap-2">
                                        {currentCategory?.emoji || "🎯"}
                                      <span
                                          isCategoryCompleted
                                            : "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 animate-pulse"
                                      >
                                          ? `✅ ${getUITranslation("bettingCompleted")}`
                                      </span>
                                    <ChevronRight className="w-5 h-5 text-slate-400" />
                                  <div className="px-4 py-4">
                                      {cleanNewsTitle(
                                          recommendedNews.title,
                                    </p>
                                      {recommendedNews.description ||
                                    </p>
                                </button>
                            );
                          {/* All News Grid */}
                            {currentSectionNews.map((news) => {
                                (c) => c.id === selectedNewsSection,
                              return (
                                  key={news.id}
                                    trackAnalyticsEvent("card_click", {
                                        news.transformedTitle || news.title
                                      country: countryConfig.name,
                                    });
                                    setCurrentNewsForBetting(news);
                                    // 🎯 Step 207 Fix: cleanNewsTitle을 transformedTitle에도 적용
                                      news.transformedTitle || news.title,
                                    setMessageInput(
                                    );
                                    if (
                                      news.subQuestions.length > 0
                                      sessionStorage.setItem(
                                        JSON.stringify({
                                          subQuestions: news.subQuestions,
                                        }),
                                      console.log(
                                        news.title,
                                        "items",
                                      setCurrentSuggestedQuestions(
                                      );
                                      hierarchicalQuestionsActiveRef.current = true;
                                      sessionStorage.removeItem(
                                      );
                                        news.suggestedQuestions || [],
                                      setHierarchicalQuestionsActive(false);
                                    }
                                      news.deepDiveQuestions || null;
                                      "[🔍 DEEP-DIVE DEBUG] Grid click - news.deepDiveQuestions:",
                                    );
                                    const isFirstQuestion =
                                    // 🎯 Step 150: 스냅샷에 deepDiveQuestions 포함 (대화방 컨텍스트 복원용)
                                      | NewsItem
                                      ? {
                                          deepDiveQuestions:
                                        }
                                    // 🎯 Step 203: 뉴스 카드 클릭 시 미리 생성된 verdictQuestion 사용
                                      news.verdictQuestion || cleanTitle, // 📰 DB 질문 우선
                                      news.sourceUrl || news.link,
                                      news.title, // searchQuery
                                    );
                                  className={`group w-full text-left bg-slate-900 border border-slate-800 rounded-lg overflow-hidden transition-all duration-200 
                                active:scale-[0.98] active:shadow-md active:translate-y-0 active:bg-slate-800
                                disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none
                              `}
                                  disabled={
                                    isWaitingForResponse
                                >
                                    <div className="flex items-center gap-2">
                                        {currentCategory?.emoji || "🔥"}
                                      <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                                      </span>
                                    <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors" />

                                    <p className="text-[16px] font-medium text-slate-100 mb-3 line-clamp-2 leading-[1.6]">
                                        news.transformedTitle || news.title,
                                    </p>
                                    <p className="text-[16px] text-slate-400 line-clamp-3 leading-[1.6]">
                                    </p>
                                </button>
                            })}
                        </>
                    </div>
                </div>
            </div>
          ) : (
            /* 🎯 Step 204: 스크롤 컨테이너 ref 추가 - 사용자 스크롤 감지용 */
            /* 📖 V133.0: 시나리오 모드 - 중앙 정렬 너비 조정 */
              {/* 메시지 컨테이너 */}
                ref={messagesContainerRef}
              <div
              >

                {/* 🎬 V118.0: 시나리오 모드에서는 논쟁 배경 숨김 */}
                  displayedMessages.length > 0 &&
                    <div
                      data-testid="anchor-teaser-card-top"
                      <div className="flex items-center gap-2 mb-3">
                          {countryConfig.languageCode === "ko"
                            : "📋 Discussion Background"}
                        {isSimulation && (
                            {countryConfig.languageCode === "ko"
                              : "🎭 AI Simulation"}
                        )}
                      <div className="text-[15px] leading-relaxed text-slate-200 whitespace-pre-line">
                      </div>
                  )}
                {/* 🎯 Step 225: Objective Summary 카드는 메시지 리스트 내에서 렌더링됨 (첫 번째 AI 응답 전에) */}
                {/* 🎯 Step 208-INLINE: 인라인 Reply 블록은 타겟 메시지 바로 다음에 렌더링됨 (아래 참조) */}
                {/* 🔧 대화 전체에서 모든 검색 소스 수집 (AI 추론 배지용) */}
                {watchModeTurns.length === 0 &&
                    // 모든 메시지에서 sources를 추출하여 병합 (URL 기준 중복 제거)
                      (msg) => {
                        if (!msgSources) return [];
                        if (
                          Array.isArray(msgSources.chunks)
                          return msgSources.chunks;
                      },

                    const fullCatalogAsChunks: SourceChunk[] = fullCatalog.map(
                        id: c.id,
                        url: c.url,
                      }),

                    const catalogAsChunks: SourceChunk[] = sourcesCatalog.map(
                        id: c.id,
                        url: c.url,
                      }),

                    const combinedSources =
                        ? fullCatalogAsChunks
                          ? rawSources

                    const seenUrls = new Set<string>();
                      (src) => {
                        seenUrls.add(src.url);
                      },

                    const firstAiMessageIndex = displayedMessages.findIndex(
                        const verdictName = !msg.senderName
                          : null;
                        const hasAgent = !!msg.agentId || !!msg.agentName;
                      },

                    const streamingText = latestStreamingKey && !completedKeysRef.current.has(latestStreamingKey)
                      : "";
                    const streamingMessage: any = streamingText
                          id: `__streaming__${latestStreamingKey}`, // 동적 ID로 key 충돌 방지
                          role: "assistant" as const,
                          agentName: "📖 소설",
                          createdAt: new Date().toISOString(),
                          uniqueKey: `stream-${latestStreamingKey}`,
                            sceneGenre: activeScenarioGenreRef.current || selectedGenre,
                          },
                      : null;
                    // V645: 메시지 content에서 [[나:이름]] 마커 제거 (DB에서 가져온 메시지 포함)
                      if (!Array.isArray(msgs)) return msgs;
                    };
                      ? [...displayedMessages, streamingMessage]
                          // 스트리밍 완료 직후: 마지막 메시지에 streamingKey 기반 uniqueKey 적용
                          if (savedKey && displayedMessages.length > 0) {
                            const lastMsg = displayedMessages[lastIndex];
                            if (!lastMsg.senderName && lastMsg.role !== 'user') {
                              return [...displayedMessages.slice(0, lastIndex), patched];
                          }
                        })();

                    if (streamingMessage) {
                        streamingMsgId: streamingMessage.id,
                        streamingMsgMetadata: streamingMessage.metadata,
                        lastMsgId: messagesForRender[messagesForRender.length - 1]?.id,
                      });

                      // 🔬 V641.11: [MAP_LOOP] 로그 - 계측 작동 확인용
                      
                      const isStreamingMsg = !!(message as any)._isStreaming;
                      const isLastMsg = msgIndex === messagesForRender.length - 1;
                      if (isStreamingMsg || isLastMsg) {
                          id: message.id,
                          _isStreaming: isStreamingMsg,
                          agentId: message.agentId,
                          senderName: message.senderName,
                          metadataExists: !!msgMetadata,
                          metadataSceneGenre: msgMetadata?.sceneGenre,
                        });

                      const agentNameRaw = message.agentName || "";

                      const isMetadataPersonasMessage =
                        agentNameRaw.includes("METADATA_PERSONAS") ||
                          SYSTEM_TAGS.METADATA_PERSONAS_START,
                        contentRaw.includes(SYSTEM_TAGS.METADATA_PERSONAS_END);
                      const isObjectiveSummaryMessage =
                        agentNameRaw.includes("OBJECTIVE_SUMMARY") ||
                          SYSTEM_TAGS.OBJECTIVE_SUMMARY_START,
                        contentRaw.includes(SYSTEM_TAGS.OBJECTIVE_SUMMARY_END);
                      const isSpeakerTagOnly =
                        agentNameRaw.includes(SYSTEM_TAGS.SPEAKER_PREFIX) ||

                        isMetadataPersonasMessage ||
                      ) {
                          "[🚫 Step 225] 시스템 태그 메시지 렌더링 스킵:",
                        );
                      }
                      // 🎬 V94.5: Director Mode - 삭제된 메시지 완전 숨김
                      // 2. 서버에서 이미 삭제된 경우 (metadata.directorDeleted)
                      const isLocallyDeleted =
                      const isPersistedDeleted =
                      if (isLocallyDeleted || isPersistedDeleted) {
                      }
                      // 🎯 Stage 4: streamParser 함수 사용으로 태그 처리 통합

                      if (isSpeakerTagOnly && !cleanedAgentName) {
                          "[🚫 Step 225] 빈 SPEAKER 이름 메시지 스킵",
                        return null;

                      const cleanContent = sanitizeMessageContent(contentRaw);
                      // 메시지 객체에 정리된 이름과 content 적용 (렌더링 전용)
                        if (cleanedAgentName && cleanedAgentName.length >= 2) {
                        }
                        const fallbackName = cleanAgentName(
                        );
                          fallbackName.startsWith("[") ||
                        ) {
                        }
                      };
                      const cleanedMessage = {
                        agentName: getFinalAgentName(),
                      };
                      // 🔬 V641.5 진단: cleanedMessage 생성 후 metadata 유실 확인
                        const cleanedMeta = (cleanedMessage as any).metadata;
                          beforeMetadata: !!msgMetadata,
                          afterMetadataKeys: cleanedMeta ? Object.keys(cleanedMeta) : [],
                          afterWebNovelFormat: cleanedMeta?.webNovelFormat,
                      }
                      // 🎯 Step 225: 첫 번째 AI 메시지 바로 앞에 요약 카드 삽입
                        objectiveSummary && msgIndex === firstAiMessageIndex;
                      // 🎯 Step 225 FIX: 이후 모든 로직에서 cleanedMessage 사용
                      const isContextBriefing =

                      // 📖 V136.11: 창작 장르에서는 senderName이 있어도 캐릭터 메시지로 처리
                      // 📖 V510.2: 6개 창작 장르 전체 지원 (romance, regression, office, school, comedy, fanfic)
                      const messageSceneGenreForVerdict = (
                      )?.sceneGenre;
                        messageSceneGenreForVerdict ||
                        activeScenarioGenreRef.current;
                      // 스트리밍 메시지는 metadata.webNovelFormat이 true이면 강제 활성화
                        isStreamingMsg && 
                         (cleanedMessage as any).metadata?.sceneGenre);
                        isStreamingWithCreativeGenre || // 🔬 V641.6: 스트리밍 강제 활성화
                        isCreativeGenreFE(
                            effectiveGenreForVerdict,
                      const hasWebNovelFormatFlag =
                        true;
                      const hasVisualNarrativePatternForVerdict =
                          cleanContent,
                      const extractedCharName = !isContextBriefing
                            cleanedMessage.content,
                        : null;
                      // 📖 V540.1: 패턴 기반 렌더링 추가 - [이름] "대사" 패턴이 있으면 senderName 또는 추출된 이름 사용
                      // 🔬 V641.7: 스트리밍 메시지에서 verdictCharacterName fallback 추가
                      // isStreamingWithCreativeGenre면 "__NARRATOR__" fallback 사용
                      const verdictCharacterName = isContextBriefing
                        : isWebNovelGenre ||
                            hasVisualNarrativePatternForVerdict
                          : !cleanedMessage.senderName
                            : null;

                      const isLastTwo = msgIndex >= messagesForRender.length - 2;
                        if ((window as any).__debugEnabled) console.log(`[🔬 V641.3 V520 진단] ${(cleanedMessage as any)._isStreaming ? "스트리밍" : "완료"} 메시지:`, {
                          _isStreaming: !!(cleanedMessage as any)._isStreaming,
                          senderName: cleanedMessage.senderName,
                          sceneGenre: (cleanedMessage as any).metadata?.sceneGenre,
                          selectedGenre,
                          effectiveGenreForVerdict,
                          hasWebNovelFormatFlag,
                          extractedCharName,
                          isVerdictMessage,
                      }
                      // 🎙️ Step 48: 앵커 티저 감지 - 하이브리드 방식
                      // 레거시 메시지는 content 휴리스틱으로 감지 (senderId/agentId 없음)
                        cleanedMessage.agentName === "🎙️ 진행자";
                      const isLegacyAnchorPattern =
                        !cleanedMessage.senderId &&
                        cleanedMessage.content &&
                          cleanedMessage.content.includes("알아보겠습니다") ||
                          cleanedMessage.content.includes(
                          ) ||
                          cleanedMessage.content.includes(
                          ) ||
                          cleanedMessage.content.includes("관계자들 입장"));
                      // 레거시: content 패턴 + 메타데이터 부재로 감지
                        !isVerdictMessage &&

                      const isSystemMessage =
                        (cleanedMessage.content &&

                      const isSceneBreak =
                        (cleanedMessage.content &&
                            /^---\s*Scene\s+\d+\s*---$/i,

                      const isUser =
                        cleanedMessage.role !== "assistant" &&
                        !isVerdictMessage &&
                        !isSystemMessage &&
                        !isSceneBreak;
                      const checkIsAnchorTeaser = (msg: typeof message) => {
                          ? extractCharacterNameFromMessage(msg.content)
                        const isVerdict = !!verdictName;
                        const isLegacyPattern =
                          !msg.senderId &&
                          msg.content &&
                            msg.content.includes("알아보겠습니다") ||
                            msg.content.includes("입장을 들어보겠습니다") ||
                            msg.content.includes("흥미로운 상황입니다") ||
                            msg.content.includes("관계자들 입장"));
                      };
                      const checkIsUserMessage = (msg: typeof message) => {
                          ? extractCharacterNameFromMessage(msg.content)
                        const isVerdict = !!verdictName;
                        const isSystemMsg =
                          (msg.content && msg.content.startsWith("🚫"));
                          !msg.agentId &&
                          !isTeaserMsg &&
                        );

                      // 다음 메시지가 앵커 티저라면 현재 사용자 질문은 숨김 (교체 효과)
                      const nextIsAnchorTeaser =
                      // 🎬 V118.0: 시나리오 모드에서 첫 번째 사용자 질문 숨김
                      const hideUserQuestion =
                        (nextIsAnchorTeaser ||

                      const hasPerspectives =
                        perspectivesByMessage[cleanedMessage.id]?.length > 0;
                      // 🎯 V87.8: 사용자가 선택한 관점 또는 소환한 인물 감지
                        cleanedMessage.senderId === "user-selection";
                        !!(cleanedMessage as any).isSummonedByUser ||
                          ?.isSummonedByUser === true;
                      // 🎯 V87.8: 오른쪽 정렬 조건 확장
                      // 2. 사용자가 선택한 관점 (isUserSelection)
                      // 4. 앵커 티저 (isAnchorTeaser)
                      // 🎬 V132.9: Director Mode - 위치 우선순위: 현재 편집 > 저장된 metadata > 기본 정렬
                        directorEditedMessages[message.id]?.position;
                        ?.speakerPosition;
                        (isUser ||
                          isUserSelection ||
                        !isContextBriefing;
                        ? directorPosition === "right"
                          ? savedPosition === "right"

                      if (hideUserQuestion) {
                      }
                      // 🎯 V87.7: anchorTeaser 카드는 메시지 리스트 앞에서 한 번만 렌더링됨 (7498-7518 라인)
                      // 🎯 Step 225 Fix: 요약 카드 - 전체 폭 카드 디자인 (border-l-4)
                        <div
                          className="w-full my-4 p-5 bg-slate-900/40 border-l-4 border-blue-500 rounded-r-lg"
                        >
                            <span className="text-sm font-medium text-blue-400">
                            </span>
                          <p className="text-[15px] leading-relaxed text-slate-200">
                          </p>
                      ) : null;
                      // 🎯 Step 208-INLINE: Reply 모드에서 다른 메시지 dimming (모바일만)
                        replyToMessage &&
                      const isReplyTarget =
                        cleanedMessage.id === replyToMessage.id;
                      // 🎯 Step 208-INLINE: 타겟 메시지 바로 다음에 인라인 reply 블록 렌더링
                      const inlineReplyBlock = isReplyTarget ? (
                          key={`reply-block-${cleanedMessage.id}`}
                          data-testid="inline-reply-block"
                          {/* 헤더: 취소 버튼 */}
                            <span className="text-xs text-cyan-400 font-medium">
                                ? "💬 답장 작성 중"
                            </span>
                              type="button"
                              className="text-xs text-slate-400 hover:text-slate-200 px-2 py-1 rounded bg-slate-800/80"
                            >
                                ? "✕ 취소"
                            </button>

                          <div
                            style={{
                              borderColor: `${replyToMessage.themeColor ?? "#06b6d4"}30`,
                          >
                              <span
                                style={{
                                }}
                                {replyToMessage.agentName}
                            </div>
                              {replyToMessage.fullContent}
                          </div>
                          {/* 전용 reply 입력 폼 - autoFocus로 키보드 자동 열림, 멀티라인 지원 */}
                            onSubmit={(e) => {
                              if (
                                !sendMessageMutation.isPending &&
                              ) {
                                setReplyToMessage(null);
                            }}
                          >
                              <textarea
                                ref={replyInputRef}
                                value={messageInput}
                                  setMessageInput(e.target.value);
                                  const textarea = e.target;
                                  const lineHeight = 20;
                                  const maxHeight = lineHeight * maxRows;
                                }}
                                  // Enter로 제출, Shift+Enter로 줄바꿈
                                    e.preventDefault();
                                      messageInput.trim() &&
                                      !isWaitingForResponse
                                      submitQuestion(messageInput.trim(), true);
                                    }
                                }}
                                  countryConfig.languageCode === "ko"
                                    : "Type your question..."
                                disabled={
                                  isWaitingForResponse
                                rows={1}
                                style={{
                                  whiteSpace: "pre-wrap",
                                  overflowWrap: "break-word",
                                  overflowY: "auto",
                                data-testid="input-inline-reply"
                            </div>
                              type="submit"
                                !messageInput.trim() ||
                                isWaitingForResponse
                              size="sm"
                              data-testid="button-submit-inline-reply"
                              {sendMessageMutation.isPending ||
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <Send className="w-4 h-4" />
                            </Button>
                        </div>

                        <div className="contents"
                          key={(message as any).uniqueKey || message.id}
                          {/* 🔬 V641.11: MOUNT/UNMOUNT 추적 */}
                          {/* 🎯 V87.7: anchorTeaser 카드는 메시지 리스트 앞에서 한 번만 렌더링됨 */}
                          {summaryCard}
                          <div
                            data-testid={`message-${message.id}`}
                            <div
                            >
                              {isContextBriefing && (
                                  {/* 아이콘 영역 */}
                                    <span className="text-sm sm:text-base">
                                    </span>

                                  <div className="flex-1">
                                      className="relative px-3 sm:px-4 py-2 sm:py-3 rounded-xl sm:rounded-2xl border"
                                        background:
                                        borderColor: "rgba(100, 116, 139, 0.4)",
                                          "0 2px 8px rgba(0, 0, 0, 0.15)",
                                    >
                                      <div className="flex items-center gap-1.5 mb-1.5">
                                          {countryConfig?.languageCode === "ko"
                                            : "Context"}
                                      </div>
                                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                                      </p>
                                  </div>
                              )}
                              {/* 🔬 V641.8: RENDERPATH 로그 - 렌더 경로 확인 */}
                                const renderPath = isVerdictMessage && verdictCharacterName ? 'V520_VERDICT_BLOCK' : (!isVerdictMessage ? 'GENERIC_TEXT_BLOCK' : 'VERDICT_NO_CHARNAME');
                                // [RENDERPATH] 로그 제거됨 (V641.22)
                              })()}
                              {/* VERDICT 캐릭터 메시지 - Step 45: 통일된 포맷 + 캐릭터별 색상 */}
                              {isVerdictMessage &&
                                (() => {
                                    getCharacterColor(verdictCharacterName);
                                    parseCharacterForAvatar(
                                    );
                                  let displayName =
                                      ?.senderName ?? parsedName;
                                  // 🎬 V118.0: Persona Identity Lockdown - 시나리오 모드에서 Casting 이름으로 100% 강제 치환
                                    selectedGenre &&
                                  ) {
                                    const matchedCastName =
                                        const castNameNormalized = castName
                                          .trim();
                                          displayName.toLowerCase().trim();
                                        return (
                                            displayNameNormalized ||
                                            displayNameNormalized,
                                          displayNameNormalized.includes(
                                          )
                                      });
                                    if (matchedCastName) {
                                    } else {
                                      const systemLabels = [
                                        "박사",
                                        "professor",
                                        "doctor",
                                        "분석가",
                                      ];
                                        (label) =>
                                            .toLowerCase()
                                      );
                                        // role에서 캐스팅 매칭 시도
                                          characterInputChips.find(
                                              role
                                                .includes(
                                                ) ||
                                                .toLowerCase()
                                          );
                                          displayName = roleMatchedCast;
                                        // 매칭 안 되면 원본 displayName 유지 (misattribution 방지)
                                    }

                                  // 🎬 V132.5: Director 편집 내용이 있으면 우선 적용 (편집 후에도 입력 유지)
                                    directorEditedMessages[message.id]
                                  // 🎯 Step 225 Fix: 시스템 태그 완전 제거 (Director 편집이 없을 때만 정제)
                                    !directorEditedMessages[message.id]?.content
                                    cleanContent = cleanContent
                                        new RegExp(
                                          "g",
                                        "",
                                      .replace(
                                          SYSTEM_TAGS.OBJECTIVE_SUMMARY_END.replace(
                                            "\\$&",
                                          "g",
                                        "",
                                      .replace(
                                          SYSTEM_TAGS.OBJECTIVE_SUMMARY_START.replace(
                                            "\\$&",
                                          "g",
                                        "",
                                      .replace(
                                        "",
                                      .replace(
                                        "",
                                      .replace(/\[[^\]]+::[^\]]+\]/g, ""); // [Name::Role] 패턴 제거
                                      /^\*\*[^\s\*]+\s*[^\*]+\*\*\s*\n*/m,
                                    );
                                    // 🎬 V118.0: 시나리오 모드에서 뉴스 주석([1], [2] 등) 완벽 필터링
                                      cleanContent = cleanContent.replace(
                                        "",
                                      cleanContent = cleanContent.replace(
                                        " ",
                                    }
                                  }
                                  // 🎯 의미 기반 분할 로직
                                    text: string,
                                    // 최소 분할 길이: 200자 이상일 때만 분할 시도

                                    const transitionMarkers = [
                                      {
                                          /\.\s*(결국|요약하면|정리하면|결론적으로|내 생각엔|내 생각에)/g,
                                      },
                                      {
                                          /\.\s*(하지만|그런데|그러나|반면|반대로|한편|솔직히)/g,
                                      },
                                      {
                                          /\.\s*(게다가|더욱이|또한|그리고|심지어|뿐만 아니라)/g,
                                      },
                                      {
                                          /\.\s*(예를 들어|예컨대|즉|다시 말해)/g,
                                      },
                                      {
                                          /\.\s*(지금|현재|요즘|과거에는?|예전에는?|그때)/g,
                                      },

                                    const sentences = text
                                      .filter((s) => s.trim());

                                    const candidates: {
                                      score: number;
                                    }[] = [];

                                      charPos += sentences[i - 1].length + 1;

                                      for (const marker of transitionMarkers) {
                                          marker.pattern.test(
                                          )
                                          score = Math.max(score, marker.score);
                                        marker.pattern.lastIndex = 0; // 정규식 리셋

                                      if (
                                          .substring(charPos - 5, charPos + 5)
                                      ) {
                                      }
                                      // 길이 균형 점수 (중간 지점에 가까울수록 높음)
                                      if (ratio > 0.3 && ratio < 0.7)

                                        candidates.push({
                                          score,
                                        });
                                      }

                                    candidates.sort(
                                    );
                                    // 분할점 선택 (최대 2개 = 3청크)
                                    const splitIndices: number[] = [];
                                    for (const cand of candidates) {

                                      const tooClose = splitIndices.some(
                                          const existingPos = sentences
                                            .join(" ").length;
                                            Math.abs(cand.pos - existingPos) <
                                          );
                                      );
                                      if (!tooClose) {
                                      }

                                    if (splitIndices.length === 0)

                                    splitIndices.sort((a, b) => a - b);
                                    let start = 0;
                                    for (const idx of splitIndices) {
                                        .slice(start, idx)
                                        .trim();
                                        chunks.push(chunk);
                                      }

                                    const lastChunk = sentences
                                      .join(" ")
                                    if (lastChunk.length > 0) {
                                      if (
                                        chunks.length > 0
                                        chunks[chunks.length - 1] +=
                                      } else {
                                      }

                                  };
                                  // 🎬 V132.4: Director Mode일 때 chunk 분할 건너뛰기 - 전체 내용을 단일 블록으로 편집
                                    ? [cleanContent]

                                  if (
                                    !(window as any).__step207LogShown
                                    console.log(
                                    );
                                  }
                                  // 🎯 Step 217v3: 아바타에 표시할 첫 글자 추출
                                    verdictCharacterName
                                      ?.toUpperCase() || "?";
                                  // 📖 V131.0: 시나리오 모드 - 웹소설 스타일 렌더링
                                  // 🎬 V160.16: isWebNovelFormat일 때는 모든 콘텐츠를 WebNovelContent로 통일 (스타일 일관성)
                                  // 우선순위: message.metadata?.sceneGenre > selectedGenre > activeScenarioGenreRef
                                    message.metadata as any
                                  const effectiveGenreForDisplay =
                                    selectedGenre ||
                                  // 📖 V520.18: 패턴 기반 렌더링 - [이름] "대사" 패턴이 있으면 장르와 관계없이 V520 적용
                                  const hasVisualNarrativePattern =
                                      cleanContent,

                                    effectiveGenreForDisplay ||
                                  ) {
                                    // 📖 V136.10: metadata.webNovelFormat 플래그로 편집 후에도 웹소설 렌더링 유지
                                    const isWebNovelFormat =
                                      (effectiveGenreForDisplay &&
                                          effectiveGenreForDisplay.toLowerCase?.() ||
                                        )) ||
                                        ?.webNovelFormat === true;
                                    // 📖 V131.1: 확장된 지문/내레이션 감지 패턴
                                    const narrationPatterns = [
                                      /^\*/, // *액션*
                                      /^\[지문/,
                                      /^\[장소\]/,
                                      /^\[분위기\]/,
                                      /^\[time\]/i,
                                      /^\[setting\]/i,
                                      /^\[mood\]/i,
                                      /^\[늦은/,
                                      /^\[오후/,
                                      /^\[아침/,
                                      /^\[밤/,
                                      /^\[(late|early|morning|evening|night|afternoon|dawn|dusk)/i,
                                    const trimmedContent = cleanContent.trim();
                                      (pattern) => pattern.test(trimmedContent),

                                      <div
                                        data-testid={`novel-message-${message.id}`}
                                        {/* 🎬 V160.16: isWebNovelFormat(fanfic/comedy)일 때는 모든 콘텐츠를 WebNovelContent로 렌더링 */}
                                          // 지문/내레이션 스타일 (debate/documentary 등 비-웹소설 시나리오용)
                                            className={NOVEL_STYLE.narration}
                                            {isDirectorMode ? (
                                                contentEditable
                                                onBlur={(e) => {
                                                    getTextFromContentEditable(
                                                    );
                                                    message.id,
                                                  );
                                                onKeyDown={(e) => {
                                                    e.key === "Enter" &&
                                                  ) {
                                                    e.currentTarget.blur();
                                                }}
                                                data-testid={`editable-narration-${message.id}`}
                                                  __html: textToSafeHtml(
                                                      message.id
                                                  ),
                                              />
                                              <span>{cleanContent}</span>
                                          </div>
                                          // 📖 V136.0: 웹소설 포맷 - 화자 라벨 숨김 + 지문/대사 분리 행갈이
                                          <div
                                              NOVEL_STYLE.webNovelBlock
                                          >
                                              content={
                                                  message.id
                                              }
                                                directorEditedMessages[
                                                ]?.textColor ??
                                                  ?.textColor
                                              narrationColor={
                                                  message.id
                                                (message.metadata as any)
                                              }
                                              messageId={message.id}
                                                updateDirectorEdit(message.id, {
                                                })
                                              onDialogueColorChange={(color) =>
                                                  textColor: color,
                                              }
                                                updateDirectorEdit(message.id, {
                                                })
                                            />
                                        ) : (
                                          <div className={NOVEL_STYLE.dialogue}>
                                              className={NOVEL_STYLE.speaker}
                                                color: charColor.primary,
                                            >
                                                <input
                                                  key={`novel-name-${message.id}-${displayName}`}
                                                    directorEditedMessages[
                                                    ]?.senderName ?? displayName
                                                  onBlur={(e) => {
                                                      e.target.value.trim();
                                                      directorEditedMessages[
                                                      ]?.senderName ??
                                                    if (
                                                      newName !== originalValue
                                                      setCascadeDialog({
                                                        messageId: message.id,
                                                          displayName,
                                                      });
                                                    }
                                                  onKeyDown={(e) =>
                                                    e.currentTarget.blur()
                                                  className="bg-transparent border-b border-amber-500/50 focus:border-amber-500 focus:outline-none font-semibold"
                                                    color: charColor.primary,
                                                  data-testid={`novel-edit-name-${message.id}`}
                                              ) : (
                                              )}
                                            </span>
                                            <span className={NOVEL_STYLE.quote}>
                                                "
                                              {isDirectorMode ? (
                                                  contentEditable
                                                  onBlur={(e) => {
                                                      getTextFromContentEditable(
                                                      );
                                                      message.id,
                                                    );
                                                  onKeyDown={(e) => {
                                                      e.key === "Enter" &&
                                                    ) {
                                                      e.currentTarget.blur();
                                                  }}
                                                    NOVEL_STYLE.editable
                                                  data-testid={`editable-dialogue-${message.id}`}
                                                    __html: textToSafeHtml(
                                                        message.id
                                                        cleanContent,
                                                  }}
                                              ) : (
                                              )}
                                                "
                                            </span>
                                        )}
                                    );

                                  return (
                                      {chunks.map((chunk, chunkIndex) => (
                                          key={chunkIndex}
                                        >
                                          {chunkIndex === 0 && (
                                              className="absolute -left-1 top-0 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white font-bold text-lg shadow-md"
                                                backgroundColor:
                                              }}
                                              {avatarInitial}
                                          )}
                                          {/* 이름+역할 헤더와 말풍선 - 동일한 들여쓰기 (ml-12) */}
                                            {/* 🎯 Step 217v3: 이름+역할 헤더 - 말풍선과 동일한 왼쪽 가이드 */}
                                              <div className="flex items-baseline gap-2 mb-1 min-w-0">
                                                {isDirectorMode ? (
                                                    type="text"
                                                    key={`name-input-${message.id}-${directorEditedMessages[message.id]?.senderName || displayName}`}
                                                      directorEditedMessages[
                                                      ]?.senderName ??
                                                    }
                                                      const newName =
                                                      const originalValue =
                                                          message.id
                                                        displayName;
                                                        newName &&
                                                          originalValue
                                                        setCascadeDialog({
                                                          messageId: message.id,
                                                            displayName,
                                                        });
                                                      }
                                                    onKeyDown={(e) => {
                                                        e.currentTarget.blur();
                                                    }}
                                                    style={{
                                                      maxWidth: "180px",
                                                    data-testid={`input-edit-name-${message.id}`}
                                                ) : (
                                                    className="font-semibold text-sm sm:text-base truncate"
                                                      color: charColor.primary,
                                                  >
                                                  </span>
                                                {role && (
                                                    {role}
                                                )}
                                                {/* 🎬 V94.0: Director Mode - 편집 툴바 */}
                                                  chunkIndex === 0 && (
                                                      {/* 위치 변경 토글 */}
                                                        onClick={() => {
                                                            directorEditedMessages[
                                                            ]?.position;
                                                            currentPosition
                                                                "left"
                                                          setCascadeDialog({
                                                            messageId:
                                                            originalName:
                                                            newPosition:
                                                                ? "right"
                                                          });
                                                        }}
                                                        title="위치 변경"
                                                      >
                                                      </button>
                                                      <button
                                                          updateDirectorEdit(
                                                            { deleted: true },
                                                        }
                                                        title="삭제"
                                                      >
                                                      </button>
                                                  )}
                                            )}
                                            {/* 말풍선 영역 */}
                                              <div
                                                className={`${BUBBLE_STYLE.container} ${BUBBLE_STYLE.rounded} ${BUBBLE_STYLE.text} ${
                                                    message.id
                                                  (message as any).metadata
                                                    ? "opacity-30 line-through"
                                                }`}
                                                  backgroundColor:
                                                  borderColor:
                                                      message.id
                                                    (message as any).metadata
                                                      ? "rgba(239, 68, 68, 0.5)"
                                                }}
                                                {/* 🎬 V134.0: Director Mode - contentEditable div로 변경 (prose와 동일한 렌더링) */}
                                                  <div
                                                    suppressContentEditableWarning
                                                      // 🎬 V134.8: innerHTML에서 브라우저 삽입 태그 무시, Shift+Enter만 줄바꿈으로 처리
                                                        getTextFromContentEditable(
                                                        );
                                                        message.id,
                                                      );
                                                    onKeyDown={(e) => {
                                                      if (e.key === "Enter") {
                                                          e.preventDefault();
                                                            "insertLineBreak",
                                                        } else {
                                                          e.currentTarget.blur();
                                                      }
                                                    className={`${BUBBLE_STYLE.text} ${BUBBLE_STYLE.editable}`}
                                                    dangerouslySetInnerHTML={{
                                                        directorEditedMessages[
                                                        ]?.content ??
                                                      ),
                                                  />
                                                  <div
                                                  >
                                                      content={chunk}
                                                        countryConfig.languageCode
                                                      sources={message.sources}
                                                        message.metadata
                                                      conversationSources={
                                                      }
                                                        chunkIndex ===
                                                      }
                                                        chunkIndex ===
                                                          <button
                                                            onClick={() =>
                                                                message.id,
                                                              )
                                                            className="flex-shrink-0 flex items-center gap-1 px-1.5 py-0.5 rounded transition-all hover:scale-105 active:scale-95 relative touch-manipulation cursor-pointer"
                                                            aria-label="좋아요"
                                                            {/* +1 애니메이션 */}
                                                              message.id
                                                              <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-xs font-bold text-red-400 animate-float-up pointer-events-none">
                                                              </span>
                                                            {/* 숫자 먼저 표시 */}
                                                              className={`text-sm font-medium ${
                                                                  message.id
                                                                  ? "text-red-400"
                                                              }`}
                                                              {(messageLikesState[
                                                              ]?.count ||
                                                                0) > 0
                                                                    message.id
                                                                  message.likeCount ||
                                                                : ""}
                                                            {/* 하트 아이콘 */}
                                                              message.id
                                                              <span className="text-red-500 text-base">
                                                              </span>
                                                              <span className="text-slate-400 text-base">
                                                              </span>
                                                          </button>
                                                      }
                                                  </div>

                                                {chunkIndex ===
                                                  message.smartChip &&
                                                    .targetNodeId &&
                                                    <SmartChip
                                                      mode={nodeMode}
                                                        console.log(
                                                        );
                                                          nodeId:
                                                          archetype: {
                                                              chip.targetNodeId,
                                                            role: chip.targetNodeId,
                                                              chip.contextForNode?.slice(
                                                                50,
                                                            icon:
                                                              "time"
                                                                : chip.targetNodeId ===
                                                                  ? "📊"
                                                                      "fact"
                                                                    : "⚖️",
                                                              chip.targetNodeId ===
                                                                ? "#3B82F6"
                                                                    "compare"
                                                                  : chip.targetNodeId ===
                                                                    ? "#F59E0B"
                                                            sampleDialogue:
                                                              "",
                                                        });
                                                      }}
                                                  )}
                                            </div>
                                        </div>
                                    </div>
                                })()}
                              {/* 🎙️ 앵커 티저 메시지 - 사용자 질문과 같은 오른쪽 정렬 스타일 */}
                                <div
                                  style={{ marginBottom: "8px" }}
                                  <div className="[&_p]:text-white [&_*]:text-white leading-[1.6] text-[16px]">
                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                        message.content
                                            /[^\n]*너는 어디 쪽\??[^\n]*/g,
                                          )
                                            /[^\n]*너는 어느\s*쪽\??[^\n]*/g,
                                          )
                                          .trim(),
                                    </ReactMarkdown>
                                </div>

                              {isSystemMessage && (
                                  className="rounded-xl px-4 py-3 shadow-sm border bg-slate-700/50 border-red-800/50 text-slate-400"
                                  data-testid="system-message-summon-failed"
                                  <div className="flex items-center gap-2">
                                      {message.content}
                                  </div>
                              )}
                              {/* 📖 V520.19: Scene Break block removed - no SCENE N headers displayed */}
                              {/* 일반 에이전트 메시지 헤더 */}
                                !isVerdictMessage &&
                                !isSystemMessage &&
                                  <div className="flex items-center gap-2 mb-2">
                                      className="w-8 h-8 rounded-full flex items-center justify-center text-sm"
                                        backgroundColor: agent.backgroundColor,
                                    >
                                    </div>
                                      {agent.name}
                                    <span className="text-xs text-gray-500">
                                    </span>
                                )}
                              {/* 일반 메시지 (VERDICT이 아닌 경우, 앵커 티저도 아닌 경우, 시스템 메시지도 아닌 경우, Scene Break도 아닌 경우) */}
                                !isAnchorTeaser &&
                                !isSceneBreak && (
                                    className={
                                        ? "user-question"
                                    }
                                  >
                                      className={`${isUser ? "[&_p]:text-white [&_*]:text-white" : "prose prose-sm max-w-none dark:prose-invert"} leading-[1.6] text-[16px]`}
                                      {/* 📚 사용자 메시지가 아닌 경우 Perplexity 스타일 인용 지원 */}
                                        <>
                                          <span className="text-white whitespace-normal">
                                          </span>
                                      ) : (
                                          content={message.content}
                                          metadata={message.metadata}
                                            countryConfig.languageCode
                                          conversationSources={
                                          }
                                      )}
                                  </div>

                                message.references &&
                                  <div className="mt-2 space-y-1">
                                      <a
                                        href={ref.url || "#"}
                                        rel="noopener noreferrer"
                                        data-testid={`reference-${ref.id}`}
                                        <ExternalLink className="h-3 w-3" />
                                          {idx + 1}. {ref.title}
                                      </a>
                                  </div>

                                message.followUpQuestions &&
                                  <div className="mt-3 space-y-2">
                                      {countryConfig.languageCode === "ko"
                                        : countryConfig.languageCode === "ja"
                                          : "Explore more from this perspective:"}
                                    <div className="flex flex-wrap gap-2">
                                        (followUp) => (
                                            key={followUp.id}
                                            size="sm"
                                              handleFollowUpClick(
                                              )
                                            className="text-xs h-auto py-2 px-3 min-h-[44px]"
                                          >
                                          </Button>
                                      )}
                                  </div>

                              {!isUser &&
                                perspectivesByMessage[message.id] &&
                                !selectedGenre && (
                                    <p className="text-xs font-medium text-gray-600 dark:text-gray-400">
                                        ? "다른 관점에서 보기:"
                                          ? "他の視点から見る:"
                                    </p>
                                      <TooltipProvider>
                                          .filter((persona) => persona.dialogue) // 🎬 시나리오 작가 모드: dialogue 없는 persona 제외
                                            console.log(
                                            );
                                            // Check if already replied
                                              perspectiveReplies[
                                              ]?.some(
                                                  r.persona === persona.name,

                                            // persona.role은 시스템 역할(jester, protagonist 등)이므로 persona.name에서 직업/분야 키워드를 찾음
                                              perspectiveAvailabilityByMessage[
                                              ];
                                              getRoleCategoryByKeyword(
                                              );
                                              !availability ||
                                              availability[category] !== false;
                                              `[📊 AVAILABILITY CHECK] ${persona.name}: role=${persona.role}, category=${category}, hasData=${hasData}, availability=`,
                                            );
                                            // 🎯 V10.7: 실제 발언자(isActive=true) vs 대기자(isActive=false) 스타일 분기
                                              persona.isActive !== false; // 기본값 true (하위 호환)
                                            const buttonContent = (
                                                key={persona.name}
                                                  hasReplied
                                                    : "outline"
                                                size="sm"
                                                  // Always update current perspective for visual feedback
                                                    (prev) => ({
                                                      [message.id!]: persona,
                                                  );
                                                  // 🎬 시나리오 작가 모드: dialogue 즉시 표시 (API 재호출 없음)
                                                    !hasReplied &&
                                                  ) {
                                                      `[💬 INSTANT REPLY] Showing pre-generated dialogue for ${persona.name}`,

                                                      (prev) => ({
                                                        [message.id!]: [
                                                            message.id!
                                                          {
                                                              persona.name,
                                                            reply:
                                                              "",
                                                              persona.color,
                                                        ],
                                                    );
                                                }}
                                                className={`text-xs h-auto py-2 px-3 min-h-[44px] transition-all duration-150
                                    ${!hasData ? "opacity-50 grayscale" : ""}
                                  `}
                                                  borderColor: hasReplied
                                                    : !isActiveSpeaker
                                                      : undefined,
                                                    ? `${persona.color}20`
                                                }}
                                              >
                                                {isActiveSpeaker ? (
                                                    className="inline-block w-2 h-2 rounded-full mr-2"
                                                      backgroundColor: hasData
                                                        : "#9CA3AF",
                                                  />
                                                  <span
                                                    style={{
                                                    }}
                                                )}
                                                {isActiveSpeaker && (
                                                    ✓
                                                )}
                                            );
                                            // 📊 데이터 없는 경우 툴팁 래핑
                                              return (
                                                  <TooltipTrigger asChild>
                                                  </TooltipTrigger>
                                                    <p>추가 정보 없음</p>
                                                </Tooltip>
                                            }
                                            return buttonContent;
                                      </TooltipProvider>
                                  </div>

                                message.id &&
                                perspectiveReplies[message.id].length > 0 && (
                                    {perspectiveReplies[message.id].map(
                                        <div
                                          className="flex items-start gap-3 w-full"
                                          <div className="flex-shrink-0 text-2xl mt-1">
                                          </div>
                                            className="flex-1 min-w-0 p-4 rounded-xl shadow-sm border"
                                              backgroundColor:
                                                  reply.color,
                                                ),
                                                reply.color,
                                              ),
                                          >
                                              <span
                                                style={{
                                                }}
                                              <span className="font-bold text-sm text-gray-700 dark:text-gray-300">
                                              </span>
                                                ({reply.role})
                                            </div>
                                              {reply.reply}
                                          </div>
                                      ),
                                  </div>

                                <div className="text-xs text-gray-400 dark:text-gray-500 mt-1 text-center">
                                </div>
                            </div>
                          {/* 🎯 Step 208-INLINE: 타겟 메시지 바로 다음에 인라인 reply 블록 */}
                        </div>
                    });
                  })()}
                {/* 🎯 V87.6: 표준 챗봇 타이핑 인디케이터 - 왼쪽 배치 (AI 응답이 올 자리) */}
                {/* 🎯 V646: 스트리밍 완료 직후 깜빡임 방지 - 실제 스트리밍 콘텐츠가 있으면 인디케이터 숨김 */}
                  // V646.1: 실제 스트리밍 콘텐츠 존재 여부만 체크 (키 존재만으로는 억제하지 않음)
                  return (isWaitingForResponse || expandingSpeaker) && !generationProgress && !hasActiveStreamingContent;
                    <div className="flex justify-start">
                        <div className="flex gap-1">
                            className="w-2 h-2 bg-slate-300 rounded-full animate-bounce"
                              animationDuration: "0.6s",
                            }}
                          <div
                            style={{
                              animationDelay: "150ms",
                          ></div>
                            className="w-2 h-2 bg-slate-300 rounded-full animate-bounce"
                              animationDuration: "0.6s",
                            }}
                        </div>
                    </div>

                {showDelayedLoading &&
                  !expandingSpeaker && (
                      <div className="bg-slate-700/60 rounded-2xl px-4 py-3">
                          <div
                            style={{
                              animationDelay: "0ms",
                          ></div>
                            className="w-2 h-2 bg-slate-300 rounded-full animate-bounce"
                              animationDuration: "0.6s",
                            }}
                          <div
                            style={{
                              animationDelay: "300ms",
                          ></div>
                      </div>
                  )}
                {/* 🎯 Step 16v2: TeaserCarousel 제거됨 - 노드 질문은 손 아이콘 팝업에 통합 */}
                {/* 🎯 Step 13: DeepDivePanel - 노드 클릭 시 심화 브리핑 */}
                  isOpen={!!activeDeepDive}
                  node={activeDeepDive?.archetype || null}
                  context={displayedMessages
                    .map((m) => m.content)
                  mode={nodeMode}
                    const response = await fetch("/api/node-briefing", {
                      headers: { "Content-Type": "application/json" },
                        nodeId,
                          displayedMessages[0]?.content?.slice(0, 200) || "",
                        mode: nodeMode,
                    });
                    const data = await response.json();
                      return data.briefing;
                    throw new Error(data.error || "Failed to get briefing");
                />
                {/* 🎯 Step 215: Legal disclaimer removed from chat area - now only in top bar + modal */}
                {/* 🎬 V59.0: Watch Mode 턴 렌더링 - VERDICT 메시지와 완전히 동일한 CSS/컴포넌트 공유 */}
                {/* 🎬 V129.0: 첫 번째 발화자를 주인공으로 판별 */}
                {watchModeTurns.length > 0 &&
                    // 🎬 V129.0: 첫 번째 발화자(주인공) 판별 - 시나리오 모드에서만
                      watchModeTurns.find((t) => t.speakerId)?.speakerId || "";
                    // 🎬 V130.0: 참여자 수 파악 (3인 이상 대화 감지)
                      watchModeTurns.map((t) => t.speakerId).filter(Boolean),
                    const isMultilateralConversation =

                    const renderedSceneTitles = new Set<string>();
                    return (
                        className={selectedGenre ? "space-y-4" : "space-y-3"}
                      >
                        <div className={NOVEL_STYLE.sceneHeader}>
                            <input
                              value={scenarioFields.title || ""}
                                const newTitle = e.target.value;
                                if (editingFanficId) {
                                    f.id === editingFanficId ? { ...f, title: newTitle, scenarioFields: { ...f.scenarioFields, title: newTitle }, updatedAt: Date.now() } : f
                                  localStorage.setItem('summon_saved_fanfics', JSON.stringify(updated));
                                }
                              placeholder={t('callnask:title.untitled') || '무제'}
                              data-testid="scenario-title-input"
                            <Edit3 className="w-4 h-4 text-slate-500" />
                          <div className={NOVEL_STYLE.divider}>
                            <span className={NOVEL_STYLE.dividerStar}>✦</span>
                          </div>
                        {watchModeTurns.map((turn, idx) => {
                          const prevTurn =
                          const isConsecutiveSameSpeaker =
                          // 🎬 V94.8: Watch Mode 임시 메시지 ID (음수 + idx 기반으로 각 메시지 고유 ID)

                          const isLocallyDeleted =
                          if (isLocallyDeleted) {
                          }
                          // 🎬 V94.8: Director Mode - 위치 변경 적용
                            directorEditedMessages[watchMessageId]?.position;
                          // 🎯 V68.5: speakerId는 내부용 - UI에는 speakerLabel만 표시 (축약 ID 노출 방지)

                          // turn.sceneGenre > ref > selectedGenre 3단계 폴백
                            turn.sceneGenre ||
                            selectedGenre;
                          // 🎬 V128.0+V540.0: 시나리오 모드 판별 - effectiveGenre 기반으로 확장
                          const isScenarioMode = !!(
                          );
                          // 📖 V136.0: 웹소설 포맷 엔진 - 창작 장르에서 화자 라벨 숨기고 서술+대사 분리 표시
                          // 웹소설 포맷 특징: 서술문(주어가 화자) + 따옴표 대사 (분리 레이아웃)
                          // 📖 V510.2: 6개 창작 장르 전체 지원
                            /"[^"]+"|"[^"]+"|「[^」]+」/.test(turn.text);
                            .split("\n")
                          // 메타데이터 패턴: [name::icon::role] 또는 name::icon::role (대괄호 없음)
                          const metadataOnlyPattern =
                          const firstLineIsMetadataOnly =
                            metadataOnlyPattern.test(lines[0]);
                          const hasNarrationStyle =
                            !lines[0].startsWith('"') &&
                            (firstLineIsMetadataOnly ||
                          // 📖 V520.18 (effectiveGenre는 V540.0에서 상단으로 이동됨)
                          // 📖 V540.1: 정규식 확장 - 일반 따옴표("") 및 작은따옴표('') 지원 추가
                            /\[[^\]]+\]\s*[\u201C\u201D""''][^"'\u201C\u201D]*[\u201C\u201D""'']/.test(
                            );
                            hasVisualNarrativePatternWT ||
                              isCreativeGenreFE(
                                  effectiveGenre,
                            (hasNarrationStyle && hasQuotedDialogue);
                          // 🎬 V129.0: 첫 번째 발화자(주인공)는 오른쪽, 나머지는 왼쪽
                            isScenarioMode && turn.speakerId === firstSpeakerId;
                          const savedPosition = turn.speakerPosition;
                            ? editedPosition === "right"
                              ? savedPosition === "right"

                            ? getScenarioPastelColor(effectiveLabel)
                          const avatarInitial =
                          let { displayName, role } =

                          // speakerLabel에 역할이 없거나, 관점 목록과 일치시키기 위해 speakerChips 참조
                            (s) => s.speakerId === turn.speakerId,
                          if (matchingSpeaker) {
                            // 🎬 V128.0: 시나리오 모드에서는 자동 직함 숨김
                              ? ""
                          } else if (!role) {
                            const fallbackSpeaker = speakerChips.find(
                                displayName.includes(s.name) ||
                            );
                              role = fallbackSpeaker.title;
                            } else if (fallbackSpeaker) {
                              role = ""; // 🎬 V128.0: 시나리오 모드 직함 숨김
                          }
                          // 🎬 V128.0: 시나리오 모드에서 자동 생성 직함 제거
                            role = "";

                          // 📖 V520.16: "Scene N 시작" 패턴도 Scene 타이틀로 감지하여 중복 렌더링 방지
                            /^---\s*Scene\s*\d+/i.test(turn.text.trim()) ||
                            (turn.text.trim().startsWith("---") &&
                            /^Scene\s*\d+\s*시작/i.test(turn.text.trim());
                          // 📖 V520.16: Scene 타이틀 중복 필터링 - 이미 렌더링된 Scene 타이틀은 스킵
                            const sceneTitleKey = turn.text
                              .toLowerCase();
                              return null; // 중복 Scene 타이틀 스킵
                            renderedSceneTitles.add(sceneTitleKey);

                          // 지문 패턴: (지문 텍스트), *액션*, [배경 설명]
                            isScenarioMode &&
                            (/^\(.*\)$/.test(turn.text.trim()) || // (지문)
                              /^\[.*\]$/.test(turn.text.trim())); // [배경 설명]
                          // 🎬 V131.0: Scene 소개/내레이션 감지 (개선된 패턴 매칭)
                          // 감지 기준: 텍스트 내용에 Scene 설정 태그 포함 또는 speakerId가 narrator
                          // 확장된 Scene 소개 패턴 (대소문자 무관)
                            // 영어 태그
                            /\[location\]/i,
                            /\[scene\]/i,
                            /\[place\]/i,
                            /\[시간\]/,
                            /\[배경\]/,
                            /\[상황\]/,
                            /\[늦은\s*(밤|오후|아침|저녁|새벽)/i,
                            /\[오후|오전|아침|저녁|밤|새벽]/,
                            /\[(late|early|morning|evening|night|afternoon|dawn|dusk)/i,
                            /\[(서울|부산|대전|인천|카페|학교|공원|거리|집|사무실|연습실)/,
                          ];
                          const hasSceneIntroTag = sceneIntroPatterns.some(
                          );
                          // 내레이터/시스템 감지 (대소문자 무관)
                            turn.speakerId || ""
                          const speakerLabelLower = (
                          ).toLowerCase();
                            !turn.speakerId ||
                            speakerIdLower === "system" ||
                            !turn.speakerLabel ||
                            speakerLabelLower.includes("내레이터") ||
                            speakerLabelLower === "해설" ||

                          // Scene 3+에서 raw turn.text에 메타데이터가 포함되어 있어도 sanitized 텍스트에서 패턴 검사
                            stripRoleLabelAndMetadata(
                                turn.text,
                          // 📖 V520.24: Scene intro 태그([시간], [장소], [location], [time] 등)를 제외하고 캐릭터 대화만 매칭
                          const hasVisualNarrativeInSanitized =
                              sceneBoxContentPreCheck,

                          // raw turn.text 또는 sanitized sceneBoxContent 중 하나에서라도 패턴이 있으면 WebNovelContent 적용
                            isScenarioMode &&
                            !hasVisualNarrativePatternWT &&

                          // V132.0: Scene 박스도 편집/삭제 가능
                            isScenarioMode &&
                          ) {
                              directorEditedMessages[watchMessageId]?.deleted;
                            // V520.23: 이미 계산된 sceneBoxContentPreCheck 재사용

                            if (isSceneBoxDeleted && !isDirectorMode) {
                            }
                            return (
                                key={`watch-${idx}-${watchMessageId}`}
                                data-testid={`watch-turn-${idx}`}
                              >
                                  data-bubble-id={watchMessageId}
                                    isSceneTitle
                                      : isSceneIntro
                                        : "px-6 py-3 text-sm text-slate-400 italic opacity-70 w-full"
                                >
                                  {isDirectorMode ? (
                                      <div
                                        suppressContentEditableWarning
                                          // 🎬 V134.2: innerHTML에서 명시적 <br>만 줄바꿈으로 추출 (레이아웃 줄바꿈 무시)
                                            getTextFromContentEditable(
                                            );
                                            updateDirectorEdit(watchMessageId, {
                                            });
                                          }
                                        className="w-full bg-slate-900/50 border border-slate-600 rounded text-sm text-slate-300 focus:outline-none focus:border-blue-500 min-h-[1.6em] whitespace-pre-wrap"
                                        dangerouslySetInnerHTML={{
                                            textToSafeHtml(sceneBoxContent),
                                      />
                                      <div className="absolute -top-2 -right-2 flex gap-1">
                                          <button
                                              updateDirectorEdit(
                                                { deleted: false },
                                            }
                                            title="복원"
                                          >
                                          </button>
                                          <button
                                              updateDirectorEdit(
                                                { deleted: true },
                                            }
                                            title="삭제"
                                          >
                                          </button>
                                      </div>
                                  ) : (
                                  )}
                              </div>
                          }
                          const turnSources: SourceChunk[] = (
                          )
                            .filter(
                            )
                              title: c.title,
                              text: c.snippet || "",
                            }));
                            fullCatalog.map((c) => ({
                              url: c.url || "",
                              id: c.id,

                          // 📖 V136.1: isWebNovelFormat (fanfic/comedy)도 웹소설 스타일 렌더링 활성화
                          // 📖 V520.18: 입구 개방 - selectedGenre 없어도 effectiveGenre, 패턴, 또는 시나리오 모드로 진입
                            isScenarioMode ||
                            hasVisualNarrativePatternWT ||
                          ) {
                            // 🎬 V160.16: isWebNovelFormat이 아닌 시나리오 모드에서만 사용 (debate/documentary)
                              /^\(/,
                              /^\[장면/,
                              /^\[시간\]/,
                              /^\[배경\]/,
                              /^\[상황\]/,
                              /^\[location\]/i,
                              /^\[scene\]/i,
                              /^\[place\]/i,
                              /^\[어느/,
                              /^\[오전/,
                              /^\[저녁/,
                              /^\[새벽/,
                            ];
                            const isNarrationContent = narrationPatterns.some(
                            );
                            // 🎬 V160.12: 역할 라벨 및 메타데이터 제거 적용 (일반 bold/italic 유지)
                            const rawWatchContent =
                              turn.rawContent ??
                            let watchContent =

                            // V557: "X vs Y" 패턴 첫 줄도 제거 (캐릭터+장르 형식)
                              const firstLine = watchContent.split("\n")[0]?.trim() || "";
                              if (isVsPatternFirstLine) {
                                lines.shift(); // 첫 줄 제거
                                  lines.shift();
                                // V557: 새 제목을 첫 줄에 삽입
                                if (newTitle && !/^.+ vs .+/.test(newTitle)) {
                                }
                                console.log('[V557] Replaced X vs Y with new title:', newTitle);
                            }
                            if (idx === 0 && scenarioFields.title) {
                              const normalizeTitle = (s: string) =>
                                  .toLowerCase()
                              const titleNorm = normalizeTitle(
                              );
                              let removed = false;
                              for (
                                i < Math.min(3, lines.length);
                              ) {
                                // 정규화된 문자열이 정확히 일치하면 제거 (단독 제목 줄만)
                                  lineNorm.length > 0 &&
                                ) {
                                  removed = true;
                                }
                              if (removed) {
                                while (
                                  lines[0].trim() === ""
                                  lines.shift();
                                watchContent = lines.join("\n");
                            }
                            return (
                                key={`watch-${idx}-${watchMessageId}`}
                                data-testid={`watch-novel-${idx}`}
                              >
                                {/* WebNovelContent가 내부적으로 지문/대사를 분리하므로 외부 분기 불필요 */}
                                  // 지문/내레이션 스타일 (debate/documentary 등 비-웹소설 시나리오용)
                                    {isDirectorMode ? (
                                        contentEditable
                                        onBlur={(e) => {
                                            getTextFromContentEditable(
                                            );
                                            content: newContent,

                                        onKeyDown={(e) => {
                                            e.key === "Enter" &&
                                          ) {
                                            e.currentTarget.blur();
                                        }}
                                        data-testid={`editable-watch-narration-${idx}`}
                                          __html: textToSafeHtml(watchContent),
                                      />
                                      <span>{watchContent}</span>
                                  </div>
                                  // 📖 V136.0: 웹소설 포맷 - fanfic/comedy에서는 서술문에 화자가 포함되어 있으므로 이름 라벨 숨김
                                  <div
                                      isWebNovelFormat
                                        : NOVEL_STYLE.dialogue
                                  >
                                    {!isWebNovelFormat && (
                                        className={NOVEL_STYLE.speaker}
                                      >
                                          <input
                                            key={`watch-novel-name-${watchMessageId}-${displayName}`}
                                              directorEditedMessages[
                                              ]?.senderName ?? displayName
                                            onBlur={(e) => {
                                                e.target.value.trim();
                                                directorEditedMessages[
                                                ]?.senderName ?? displayName;
                                                newName &&
                                              ) {
                                                  type: "name",
                                                  originalName: displayName,
                                                });
                                              }
                                            onKeyDown={(e) =>
                                              e.currentTarget.blur()
                                            className="bg-transparent border-b border-amber-500/50 focus:border-amber-500 focus:outline-none font-semibold"
                                            data-testid={`watch-novel-edit-name-${idx}`}
                                        ) : (
                                        )}
                                      </span>
                                    {/* 📖 V136.0: 웹소설 포맷은 서술문+대사 전체를 그대로 렌더링 (따옴표 감싸기 생략) */}
                                    {isWebNovelFormat ? (
                                        className={NOVEL_STYLE.webNovelContent}
                                        <WebNovelContent
                                            directorEditedMessages[
                                            ]?.content ?? watchContent
                                          speakerColor={
                                              watchMessageId
                                          }
                                            directorEditedMessages[
                                            ]?.narrationColor
                                          isEditable={isDirectorMode}
                                          onContentChange={(newContent) =>
                                              content: newContent,
                                          }
                                            updateDirectorEdit(watchMessageId, {
                                            })
                                          onNarrationColorChange={(color) =>
                                              narrationColor: color,
                                          }
                                      </div>
                                      <>
                                        <span className={NOVEL_STYLE.quote}>
                                            "
                                          {isDirectorMode ? (
                                              contentEditable
                                              onBlur={(e) => {
                                                  getTextFromContentEditable(
                                                  );
                                                  watchMessageId,
                                                );
                                              onKeyDown={(e) => {
                                                  e.key === "Enter" &&
                                                ) {
                                                  e.currentTarget.blur();
                                              }}
                                              data-testid={`editable-watch-dialogue-${idx}`}
                                                __html:
                                              }}
                                          ) : (
                                          )}
                                            "
                                        </span>
                                    )}
                                )}
                            );

                          return (
                              key={`watch-${idx}-${watchMessageId}`}
                              data-testid={`watch-turn-${idx}`}
                            >
                              <div
                                  isScenarioMode
                                    : "max-w-[95%] sm:max-w-[85%]"
                              >
                                {/* 🎬 V130.0: 연속 발화 시 세로 길이 최적화 */}
                                  className={`relative ${isScenarioMode && isRightAligned ? "flex flex-col items-end" : ""}`}
                                  {/* 🎯 아바타 - 오른쪽 정렬 시 숨김, 연속 발화 시에도 숨김 */}
                                    !(
                                    ) && (
                                        className="absolute -left-1 top-0 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white font-bold text-lg shadow-md"
                                          backgroundColor: charColor.primary,
                                      >
                                      </div>

                                  {/* 🎬 V130.0: 연속 발화 시 ml-12 유지하되 왼쪽 정렬 시에만 (아바타 공간 확보) */}
                                    className={
                                        ? ""
                                    }
                                    {/* 🎯 V129.0 + V130.0: 이름+역할 헤더 - 오른쪽 정렬 또는 연속 발화 시 생략 */}
                                      isScenarioMode && isConsecutiveSameSpeaker
                                      <div
                                      >
                                        {isDirectorMode ? (
                                            type="text"
                                            defaultValue={
                                                watchMessageId
                                            }
                                              const newName =
                                              const originalValue =
                                                  watchMessageId
                                              if (
                                                newName !== originalValue
                                                setCascadeDialog({
                                                  messageId: watchMessageId,
                                                  newName: newName,

                                            }}
                                              if (e.key === "Enter") {
                                              }
                                            className="font-semibold text-sm sm:text-base bg-transparent border-b border-amber-500/50 focus:border-amber-500 focus:outline-none px-1"
                                              color: charColor.primary,
                                            }}
                                          />
                                          <span
                                            style={{ color: charColor.primary }}
                                            {displayName}
                                        )}
                                          <span className="text-xs sm:text-sm text-slate-400 truncate">
                                          </span>

                                        {isDirectorMode && (
                                            {/* 위치 변경 토글 */}
                                              onClick={() => {
                                                  editedPosition
                                                    : true;
                                                  type: "position",
                                                  originalName: displayName,
                                                    ? "right"
                                                });
                                              }}
                                              title="위치 변경"
                                            >
                                            </button>
                                            <button
                                                updateDirectorEdit(
                                                  { deleted: true },
                                              }
                                              title="삭제"
                                            >
                                            </button>
                                        )}
                                    ) : null}
                                    {/* 🎬 V128.0 + V129.0 + V130.0 + V132.0: 말풍선 - 좌우 정렬에 따른 꼬리 포함 메신저 스타일 */}
                                    {/* 🎬 V132.0: Director Mode에서 말풍선 내용 편집 가능 */}
                                      className={`flex-1 relative group ${isScenarioMode && isConsecutiveSameSpeaker ? "mt-1" : ""}`}
                                      <div
                                        className={`${BUBBLE_STYLE.container} ${BUBBLE_STYLE.text} relative ${
                                            ? isRightAligned
                                              : BUBBLE_STYLE.roundedLeft
                                        }`}
                                          backgroundColor: charColor.light,
                                        }}
                                        {/* 🎬 V134.0: Director Mode - contentEditable div로 변경 (prose와 동일한 렌더링) */}
                                          <div
                                            suppressContentEditableWarning
                                              // 🎬 V134.2: innerHTML에서 명시적 <br>만 줄바꿈으로 추출 (레이아웃 줄바꿈 무시)
                                                getTextFromContentEditable(
                                                );
                                                watchMessageId,
                                              );
                                            onKeyDown={(e) => {
                                              if (e.key === "Enter") {
                                                  e.preventDefault();
                                                    "insertLineBreak",
                                                } else {
                                                  e.currentTarget.blur();
                                              }
                                            className={`${BUBBLE_STYLE.text} ${BUBBLE_STYLE.editable}`}
                                            dangerouslySetInnerHTML={{
                                                directorEditedMessages[
                                                ]?.content ?? turn.text,
                                            }}
                                        ) : (
                                          <div
                                          >
                                              content={
                                                  watchMessageId
                                              }
                                                countryConfig.languageCode
                                              sources={undefined}
                                                type: "inferred",
                                                  turn.linkedReceiptIds || [],
                                              conversationSources={turnSources}
                                              references={turn.references || []}
                                                isScenarioMode
                                              likeButton={
                                                  <button
                                                    onClick={() =>
                                                        watchMessageId,
                                                      )
                                                    className="flex-shrink-0 flex items-center gap-1 px-1.5 py-0.5 rounded transition-all hover:scale-105 active:scale-95 relative touch-manipulation cursor-pointer"
                                                    aria-label="좋아요"
                                                    {messageLikesState[
                                                    ]?.showPlusOne && (
                                                        +1
                                                    )}
                                                      className={`text-sm font-medium ${
                                                          watchMessageId
                                                          ? "text-red-400"
                                                      }`}
                                                      {(messageLikesState[
                                                      ]?.count || 0) > 0
                                                            watchMessageId
                                                        : ""}
                                                    {messageLikesState[
                                                    ]?.isLiked ? (
                                                        ❤️
                                                    ) : (
                                                        ♡
                                                    )}
                                                )
                                              fullCatalog={fullCatalog}
                                          </div>
                                      </div>
                                  </div>
                              </div>
                          );
                      </div>
                  })()}
                {/* 🎬 V59.1: Watch Mode 타이핑 인디케이터 - 펄스 효과 + 동시 타이핑 지원 */}
                {watchState === "running" &&
                  typingState.visible &&
                  (() => {

                      <div
                        data-testid="watch-mode-typing"
                        {typingState.speakerLabels
                          .map((speakerName, speakerIdx) => {
                              typingState.speakerIds?.[speakerIdx];
                            const avatarInitial =
                            let { displayName, role } =

                            const matchingSpeaker = speakerId
                                  (s) => s.speakerId === speakerId,
                              : null;
                              displayName = matchingSpeaker.name;
                            } else if (!role) {
                              const fallbackSpeaker = speakerChips.find(
                                  displayName.includes(s.name) ||
                              );
                                role = fallbackSpeaker.title;
                              }

                              <div
                                className="flex justify-start"
                                <div className="max-w-[95%] sm:max-w-[85%]">
                                    {/* 아바타 */}
                                      className="absolute -left-1 top-0 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white font-bold text-lg shadow-md"
                                        backgroundColor: charColor.primary,
                                    >
                                    </div>
                                    {/* 이름 헤더와 타이핑 버블 */}
                                      {/* 이름 헤더 */}
                                        <span
                                          style={{ color: charColor.primary }}
                                          {displayName}
                                        {role && (
                                            {role}
                                        )}

                                      <div
                                          typingState.isPulsing
                                            : "opacity-60"
                                        style={{
                                          borderColor: charColor.border,
                                      >
                                          <div
                                            style={{
                                                charColor.primary,
                                              animationDuration: "0.6s",
                                          />
                                            className="w-2.5 h-2.5 rounded-full animate-bounce"
                                              backgroundColor:
                                              animationDelay: "150ms",
                                            }}
                                          <div
                                            style={{
                                                charColor.primary,
                                              animationDuration: "0.6s",
                                          />
                                      </div>
                                      {/* 동시 타이핑일 때 힌트 */}
                                        <div className="text-xs text-slate-500 mt-1">
                                          {countryConfig?.languageCode === "ko"
                                            : "typing"}
                                        </div>
                                    </div>
                                </div>
                            );
                      </div>
                  })()}
                {/* 🎬 V59.0: Watch Mode 비활성 경고 메시지 (방장으로부터) */}
                  <div
                    data-testid="watch-inactivity-warning"
                    <div className="flex justify-start">
                        <div className="relative">
                          <div className="absolute -left-1 top-0 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white font-bold text-lg shadow-md bg-gradient-to-br from-red-500 to-orange-500">
                          </div>
                          <div className="">
                            <div className="flex items-baseline gap-2 mb-1 min-w-0">
                                방장
                              <span className="text-xs sm:text-sm text-slate-400">
                              </span>

                            <div className="rounded-2xl px-4 py-3 shadow-sm border border-red-500/50 bg-red-500/10">
                                ⚠️ 오랫동안 반응이 없네요! 30초 내에 질문하거나
                              </p>
                                onClick={() => {
                                  setWatchInactivityWarning(false);
                                    clearTimeout(watchKickTimerRef.current);
                                  }
                                    "[WATCH] User dismissed warning, staying in room",
                                }}
                                data-testid="button-stay-in-room"
                                계속 있을게요
                            </div>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>
          )}

        {/* 📖 V133.0: 시나리오 모드 푸터 - 다크 페이퍼 테마 적용 */}
          className={`border-t overflow-x-hidden ${selectedGenre && viewMode !== "HOME" ? "bg-gradient-to-b from-[#10122B] to-[#0F1020]/95" : "bg-gradient-to-b from-[#10122B] to-[#0F1020]"} ${viewMode === "HOME" && isMyDeluHomeEnabled() ? "hidden" : ""}`}
          <div className="max-w-6xl mx-auto space-y-3 p-4">
            {viewMode === "HOME" && !isMyDeluHomeEnabled() && (
                {renderScenarioActionBar()}
            )}
            {/* 🔮 Palantir Prediction Button - PLTR 토론방에서만 표시 (stockQuoteData.ticker로 판별) */}
              stockQuoteData?.ticker === "PLTR" &&
              !isWaitingForResponse && (
                  <button
                    className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold rounded-full shadow-lg hover:shadow-xl transition-all hover:scale-105"
                  >
                    {getUITranslation("predictStockPrice")}
                </div>

            {stockQuoteData &&
              !currentNewsForBetting &&
              !isWaitingForResponse && (
                  <button
                    className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold rounded-full shadow-lg hover:shadow-xl transition-all hover:scale-105"
                  >
                    <Target className="w-4 h-4" />
                  </button>
              )}
            {/* 🎰 News Betting Button - 뉴스 대화방에서 배팅 버튼 표시 (controversyScore >= 6) */}
              (currentNewsForBetting.controversyScore ?? 0) >= 6 &&
              !isWaitingForResponse && (
                  <button
                      if (currentNewsForBetting) {
                          newsId: currentNewsForBetting.id,
                            currentNewsForBetting.transformedTitle ||
                          cleanTitle: cleanNewsTitle(
                          ),
                          sideB: currentNewsForBetting.sideB || "반대",
                          briefingB: currentNewsForBetting.briefingB,
                        });
                      }
                    className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-purple-500 to-pink-500 text-white font-bold rounded-full shadow-lg hover:shadow-xl transition-all hover:scale-105"
                  >
                    🎰 배팅하기
                </div>




            {viewMode === "CHAT" && lastMessage && !isDirectorMode && (
                {/* 🎬 V59.0: Watch Mode 팁 말풍선 - 진행률 표시 제거 */}
                  <div
                  >
                      💡 참견하거나 다른 질문자를 소환할 수 있습니다
                  </div>

                  {/* 🎬 V115.2: Director's Note 버튼 - 연출 전용 팝업 */}
                    <button
                      disabled={
                      }
                      data-testid="button-directors-note"
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        strokeWidth="2"
                        strokeLinejoin="round"
                        <path d="M12 20h9" />
                      </svg>
                    </button>
                    <button
                        setShowSuggestedQuestionsSheet(true);
                        setCustomQuestionInput("");
                      disabled={
                      }
                      data-testid="button-ask"
                      Ask
                  )}
              </div>

            <Drawer
              onOpenChange={(open) => {
                if (!open) {
                }
            >
                <DrawerHeader className="text-center pb-2 border-b border-slate-700">
                    {isCustomInputMode
                        ? "질문 입력"
                      : countryConfig.languageCode === "ko"
                        : "Suggested Questions"}
                </DrawerHeader>
                {/* 컨텐츠 영역 */}
                  {isCustomInputMode ? (
                    <div className="space-y-4">
                        value={customQuestionInput}
                        placeholder={
                            ? "질문을 입력하세요..."
                        }
                        rows={4}
                        disabled={
                        }
                      <div className="flex gap-3">
                          onClick={() => {
                            setCustomQuestionInput("");
                          }}
                        >
                            ? "취소"
                        </button>
                          onClick={() => {
                              customQuestionInput.trim() &&
                              !isWaitingForResponse
                              submitQuestion(customQuestionInput.trim(), false);
                              setIsCustomInputMode(false);
                            }
                          disabled={
                            sendMessageMutation.isPending ||
                          }
                        >
                            ? "전송"
                        </button>
                    </div>
                    /* 추천 질문 리스트 */
                      {(() => {
                          ?.suggestedQuestions;

                          currentSuggestedQuestions &&
                        ) {
                        } else if (
                          Array.isArray(newsSuggested) &&
                        ) {
                        }
                        if (effectiveSuggested.length === 0) {
                            <div className="text-center py-8 text-slate-400">
                                ? "추천 질문이 없습니다"
                            </div>
                        }
                        return effectiveSuggested
                          .map((question: string, idx: number) => (
                              key={`sheet-question-${idx}`}
                                console.log(
                                );
                                  !sendMessageMutation.isPending &&
                                ) {
                                  console.log(
                                  );
                                  setShowSuggestedQuestionsSheet(false);
                                  console.log(
                                  );
                              }}
                                sendMessageMutation.isPending ||
                              }
                              data-testid={`sheet-question-${idx}`}
                              <p className="text-sm text-slate-200 leading-relaxed">
                              </p>
                          ));
                      {/* 직접 입력 버튼 */}
                        onClick={() => setIsCustomInputMode(true)}
                        data-testid="button-type-own-question"
                        <span className="text-slate-300 font-medium">
                        </span>
                    </div>
                </div>
            </Drawer>
            {/* 🎬 V115.2: Director's Note Drawer */}
            <Drawer
              onOpenChange={(open) => setShowDirectorsNote(open)}
              <DrawerContent className="bg-slate-900 border-slate-700 pb-safe max-h-[80vh]">
                  <DrawerTitle className="text-lg font-bold text-white flex items-center justify-center gap-2">
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeLinecap="round"
                    >
                      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    {t("callnask:director.directorsNote")}
                  <p className="text-xs text-slate-400 mt-1">
                  </p>
                  {/* 🎬 V117.0: Mode Toggle */}
                  <div className="flex justify-center gap-2 mt-3">
                      onClick={() => {
                        setFocusedSceneIndex(null);
                        // 🎬 V520.9: coreSituation과 plot은 항상 비워두고 새로 작성
                          sceneHistory.length > 0
                            : null;
                        // 🧪 V523: 테스트 로그 - 씬 전환 시 옵션값 상속 확인
                          "[🧪 SCENE_INHERIT] New Scene button clicked:",
                            previousSceneNumber: lastScene?.sceneNumber || 0,
                              time:
                              location:
                                scenarioFields.location,
                                lastScene?.settings.worldview ||
                            },
                            inheritedFanficOptions: lastScene?.fanficOptions,
                          },

                          coreSituation: "", // 항상 새로 입력
                          location:
                            scenarioFields.location,
                          worldview:
                            scenarioFields.worldview,

                        if (lastScene?.genre) {
                        }
                          setFanficOptions(lastScene.fanficOptions);
                      }}
                      className={`px-3 py-1.5 text-xs rounded-full transition-all ${
                          ? "bg-slate-800 text-slate-500 cursor-not-allowed opacity-50"
                          ? "bg-green-600 text-white"
                      }`}
                    >
                    </button>
                      onClick={() => {
                          handleFocusScene(sceneHistory.length - 1);
                      }}
                      className={`px-3 py-1.5 text-xs rounded-full transition-all ${
                          ? "bg-amber-600 text-white"
                      }`}
                    >
                      sceneHistory[focusedSceneIndex]
                        : t("callnask:director.editScene")}
                  </div>
                  {/* 🎬 V117.0: Scene Selector (Edit 모드에서만 표시) */}
                    <div className="flex gap-1 mt-2 justify-center flex-wrap">
                        <button
                          onClick={() => handleFocusScene(idx)}
                            focusedSceneIndex === idx
                              : "bg-slate-700 text-slate-300 hover:bg-slate-600"
                          data-testid={`button-select-scene-${scene.sceneNumber}`}
                          {scene.sceneNumber}
                      ))}
                  )}

                  {/* 🎬 V524: 1. CASTING (인물 관리) - 순서 변경: 최상단 */}
                    <div className="flex items-center gap-2">
                        {t("callnask:director.characters")}
                      <div className="flex-1 h-px bg-slate-700" />

                    <div className="flex flex-wrap gap-2">
                        <span className="text-xs text-slate-500 italic">
                        </span>
                        characterInputChips.map((char, idx) => (
                            key={idx}
                            title={
                                ? char
                            }
                            <span>{parseCharacterDisplayName(char)}</span>
                              onClick={() =>
                              }
                              data-testid={`button-remove-character-${idx}`}
                              ×
                          </div>
                      )}

                    <div className="flex gap-2">
                        type="text"
                        onChange={(e) =>
                        }
                          e.key === "Enter" && handleDirectorsNoteAddCharacter()
                        placeholder={t("callnask:characters.placeholder")}
                        data-testid="input-new-character"
                      <button
                        disabled={!directorsNoteNewCharacter.trim()}
                        data-testid="button-add-character"
                        {t("callnask:director.newCharacter")}
                    </div>

                  <div className="space-y-3">
                      <span className="text-amber-400 font-semibold text-sm">
                      </span>
                    </div>
                    <div className="space-y-2">
                        <label className="text-xs text-slate-400">
                        </label>
                          {scenarioTargetTokens <= 2000
                            : scenarioTargetTokens <= 4000
                              : scenarioTargetTokens <= 6000
                                : t("callnask:length.max")}
                      </div>
                        type="range"
                        max="8000"
                        value={scenarioTargetTokens}
                          setScenarioTargetTokens(Number(e.target.value))
                        className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                      />
                        <span>{t("callnask:length.short")}</span>
                      </div>
                  </div>
                  {/* 🎬 V544: SCENE DIRECTION 섹션 제거 - AI 추천 드롭다운이 하단 버튼으로 이동 */}
                  {/* 🎬 V536.5: 3. 핵심 상황 입력 (재배치) */}
                    <div className="flex items-center gap-2">
                        {t("callnask:scenario.keySituation").toUpperCase()}
                      <div className="flex-1 h-px bg-slate-700" />
                    <textarea
                      onChange={(e) =>
                          ...prev,
                        }))
                      onInput={(e) => {
                        target.style.height = "auto";
                      }}
                        previousSceneSettings.coreSituation ||
                      }
                      style={{ minHeight: "4rem" }}
                    />

                  <div className="space-y-3">
                      <span className="text-amber-400 font-semibold text-sm">
                      </span>
                    </div>
                      value={directorsNoteFields.worldview}
                        setDirectorsNoteFields((prev) => ({
                          worldview: e.target.value,
                      }
                        const target = e.target as HTMLTextAreaElement;
                        target.style.height = target.scrollHeight + "px";
                      placeholder={
                        t("callnask:scenario.worldviewPlaceholder")
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-sm text-white placeholder:text-slate-500 focus:border-slate-500 focus:outline-none resize-none overflow-hidden"
                      data-testid="input-directors-worldview"
                  </div>
                  {/* 🎬 V536.5: 5. 플롯 입력 (재배치) */}
                    <div className="flex items-center gap-2">
                        {t("callnask:scenario.plot").toUpperCase()}
                      <div className="flex-1 h-px bg-slate-700" />
                    <textarea
                      onChange={(e) =>
                          ...prev,
                        }))
                      onInput={(e) => {
                        target.style.height = "auto";
                      }}
                        previousSceneSettings.plot ||
                      }
                      style={{ minHeight: "3rem" }}
                    />

                  <div className="space-y-3">
                      <span className="text-amber-400 font-semibold text-sm">
                      </span>
                    </div>
                      {[
                          id: "romance" as ScenarioGenre,
                          icon: "💕",
                            "from-pink-600/30 to-rose-600/30 border-pink-500/50",
                        {
                          labelKey: "genres.regression",
                          color:
                        },
                          id: "office" as ScenarioGenre,
                          icon: "🏢",
                            "from-slate-600/30 to-gray-600/30 border-slate-500/50",
                        {
                          labelKey: "genres.school",
                          color:
                        },
                          id: "comedy" as ScenarioGenre,
                          icon: "😂",
                            "from-yellow-600/30 to-amber-600/30 border-yellow-500/50",
                        {
                          labelKey: "genres.other",
                          color:
                        },
                        <button
                          type="button"
                            setSelectedGenre((prev) =>
                            )
                          className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                              ? `bg-gradient-to-r ${genre.color} text-white ring-2 ring-white/30`
                          }`}
                        >
                          <span>{t(`callnask:${genre.labelKey}`)}</span>
                      ))}
                  </div>
                  {/* 🎬 V524: 5. 옵션 드롭다운 그리드 (HOME V2 스타일) - fanficOptions 상태 유지 */}
                    <div className="flex items-center gap-2">
                        {t("callnask:director.options")}
                      <div className="flex-1 h-px bg-slate-700" />

                      {/* 관계설정 드롭다운 */}
                        <select
                          onChange={(e) =>
                              ...prev,
                            }))
                          className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-xs text-white appearance-none cursor-pointer hover:border-slate-500 focus:border-purple-500 focus:outline-none"
                        >
                            💕 {t("callnask:dropdown.selectRelationship")}
                          <option value="first_love">
                          </option>
                            {t("callnask:relationshipOptions.ex_lovers")}
                          <option value="enemies">
                          </option>
                            {t("callnask:relationshipOptions.boss_employee")}
                          <option value="strangers">
                          </option>
                            {t("callnask:relationshipOptions.friends")}
                          <option value="siblings">
                          </option>
                            {t("callnask:relationshipOptions.mentor_student")}
                        </select>
                          ▼
                      </div>
                      {/* Location 드롭다운 */}
                        <select
                          onChange={(e) =>
                              ...prev,
                            }))
                          className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-xs text-white appearance-none cursor-pointer hover:border-slate-500 focus:border-purple-500 focus:outline-none"
                        >
                            📍 {t("callnask:dropdown.selectLocation")}
                          <option value="office">
                          </option>
                            {t("callnask:locationOptions.school")}
                          <option value="cafe">
                          </option>
                            {t("callnask:locationOptions.home")}
                          <option value="outdoor">
                          </option>
                            {t("callnask:locationOptions.restaurant")}
                          <option value="hospital">
                          </option>
                            {t("callnask:locationOptions.fantasy")}
                        </select>
                          ▼
                      </div>
                      {/* Time 드롭다운 */}
                        <select
                          onChange={(e) =>
                              ...prev,
                            }))
                          className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-xs text-white appearance-none cursor-pointer hover:border-slate-500 focus:border-purple-500 focus:outline-none"
                        >
                            ⏰ {t("callnask:dropdown.selectTime")}
                          <option value="modern">
                          </option>
                            {t("callnask:timeOptions.historical")}
                          <option value="future">
                          </option>
                            {t("callnask:timeOptions.morning")}
                          <option value="afternoon">
                          </option>
                            {t("callnask:timeOptions.evening")}
                          <option value="night">
                          </option>
                            {t("callnask:timeOptions.dawn")}
                        </select>
                          ▼
                      </div>
                      {/* Hook 드롭다운 */}
                        <select
                          onChange={(e) =>
                              ...prev,
                            }))
                          className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-xs text-white appearance-none cursor-pointer hover:border-slate-500 focus:border-purple-500 focus:outline-none"
                        >
                            🪝 {t("callnask:dropdown.selectHook")}
                          <option value="amnesia">
                          </option>
                            {t("callnask:hookOptions.time_loop")}
                          <option value="bodyswap">
                          </option>
                            {t("callnask:hookOptions.secret_identity")}
                          <option value="forbidden">
                          </option>
                            {t("callnask:hookOptions.contract")}
                          <option value="revenge">
                          </option>
                            {t("callnask:hookOptions.redemption")}
                        </select>
                          ▼
                      </div>
                      {/* Trope 드롭다운 */}
                        <select
                            Array.isArray(fanficOptions.trope)
                              : fanficOptions.trope || ""
                          onChange={(e) =>
                              ...prev,
                                ? [e.target.value as FanficTropeValue]
                            }))
                          className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-xs text-white appearance-none cursor-pointer hover:border-slate-500 focus:border-purple-500 focus:outline-none"
                        >
                            🎭 {t("callnask:dropdown.selectTrope")}
                          <option value="hurt_comfort">
                          </option>
                            {t("callnask:tropeOptions.fake_dating")}
                          <option value="jealousy">
                          </option>
                            {t("callnask:tropeOptions.childhood_friends")}
                          <option value="love_triangle">
                          </option>
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                        </div>

                      <div className="relative">
                          value={
                              ? fanficOptions.tone[0] || ""
                          }
                            setFanficOptions((prev) => ({
                              tone: e.target.value
                                : undefined,
                          }
                          data-testid="dropdown-directors-tone"
                          <option value="">
                          </option>
                            {t("callnask:toneOptions.fluff")}
                          <option value="angst">
                          </option>
                            {t("callnask:toneOptions.crack")}
                          <option value="romantic">
                          </option>
                            {t("callnask:toneOptions.dramatic")}
                          <option value="sensual">
                          </option>
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                        </div>

                      <div className="relative">
                          value={
                              ? fanficOptions.style[0] || ""
                          }
                            setFanficOptions((prev) => ({
                              style: e.target.value
                                : undefined,
                          }
                          data-testid="dropdown-directors-style"
                          <option value="">
                          </option>
                            {t("callnask:styleOptions.descriptive")}
                          <option value="dialogue">
                          </option>
                            {t("callnask:styleOptions.internal")}
                          <option value="cinematic">
                          </option>
                            {t("callnask:styleOptions.poetic")}
                        </select>
                          ▼
                      </div>
                      {/* +19/+18 ON/OFF 버튼 - V405 */}
                        type="button"
                        className={`w-full px-3 py-2 rounded-lg text-xs font-medium transition-all border ${
                            ? "bg-red-600/30 border-red-500 text-red-300"
                        }`}
                      >
                        {fanficOptions.adultContent
                          : t("callnask:adult.off")}
                      {fanficOptions.adultContent && (
                          <Tooltip>
                              <span className="text-[10px] text-slate-500 cursor-help block mt-1">
                              </span>
                            <TooltipContent side="top" className="bg-slate-800 text-slate-200 text-xs max-w-[200px]">
                            </TooltipContent>
                        </TooltipProvider>
                    </div>
                </div>
                {/* 🎬 V544: 하단 액션 버튼 - 3개 버튼 구조 [취소] [장면 전환] [씬 생성] */}
                  {/* 1. 취소 버튼 */}
                    onClick={() => setShowDirectorsNote(false)}
                    data-testid="button-directors-cancel"
                    {t("callnask:director.cancel")}

                  <div className="flex-1 relative">
                      onClick={() =>
                      }
                      className={`w-full py-3 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 text-white font-medium rounded-xl transition-all flex items-center justify-center gap-2 text-sm ${showAIRecommendOptions ? "ring-2 ring-purple-400" : ""}`}
                    >
                        <>
                            className="w-4 h-4 animate-spin"
                            fill="none"
                            <circle
                              cx="12"
                              r="10"
                              strokeWidth="4"
                            <path
                              fill="currentColor"
                            />
                          AI...
                      ) : (
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            strokeWidth="2"
                            <path d="M5 12h14M12 5l7 7-7 7" />
                          {t("callnask:director.sceneTransitionBtn")}
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                          </svg>
                      )}

                    {showAIRecommendOptions && !isDirectorsNoteAILoading && (
                        {/* Outside Click 핸들러 */}
                          className="fixed inset-0 z-40"
                        />
                          <div className="px-3 py-2 bg-gradient-to-r from-purple-600/20 to-blue-600/20 border-b border-purple-500/30">
                              {t("callnask:director.selectDevelopment")}
                          </div>
                            {/* 🎬 V540: 8종 전개 방식 */}
                            <button
                                setSelectedDevelopmentMode("deepen");
                                handleDirectorsNoteAIRecommend("deepen");
                              }}
                                selectedDevelopmentMode === "deepen"
                                  : "bg-slate-800/50 border border-transparent text-slate-300 hover:bg-slate-700/50 hover:border-slate-600"
                              data-testid="button-mode-deepen"
                              <div className="flex items-center gap-2">
                                  <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  </svg>
                                <div>
                                  <p className="text-[9px] text-slate-500">{t('callnask:developmentModes.deepenDesc')}</p>
                              </div>
                            {/* 2. 상황 진전 */}
                              onClick={() => {
                                trackContinueAiAutofill("progress", sceneHistory.length);
                                setShowAIRecommendOptions(false);
                              className={`w-full px-3 py-2 rounded-lg text-left transition-all ${
                                  ? "bg-green-600/30 border border-green-500 text-green-300"
                              }`}
                            >
                                <div className={`w-5 h-5 rounded-full flex items-center justify-center ${selectedDevelopmentMode === "progress" ? "bg-green-500" : "bg-slate-700"}`}>
                                    <path d="M5 12h14M12 5l7 7-7 7" />
                                </div>
                                  <span className="text-xs font-medium">{t('callnask:developmentModes.progress')}</span>
                                </div>
                            </button>
                            <button
                                setSelectedDevelopmentMode("relocate");
                                handleDirectorsNoteAIRecommend("relocate");
                              }}
                                selectedDevelopmentMode === "relocate"
                                  : "bg-slate-800/50 border border-transparent text-slate-300 hover:bg-slate-700/50 hover:border-slate-600"
                              data-testid="button-mode-relocate"
                              <div className="flex items-center gap-2">
                                  <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <circle cx="12" cy="10" r="3" />
                                </div>
                                  <span className="text-xs font-medium">{t('callnask:developmentModes.relocate')}</span>
                                </div>
                            </button>
                            <button
                                setSelectedDevelopmentMode("timeskip");
                                handleDirectorsNoteAIRecommend("timeskip");
                              }}
                                selectedDevelopmentMode === "timeskip"
                                  : "bg-slate-800/50 border border-transparent text-slate-300 hover:bg-slate-700/50 hover:border-slate-600"
                              data-testid="button-mode-timeskip"
                              <div className="flex items-center gap-2">
                                  <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <polyline points="12 6 12 12 16 14" />
                                </div>
                                  <span className="text-xs font-medium">{t('callnask:developmentModes.timeskip')}</span>
                                </div>
                            </button>
                            <button
                                setSelectedDevelopmentMode("event");
                                handleDirectorsNoteAIRecommend("event");
                              }}
                                selectedDevelopmentMode === "event"
                                  : "bg-slate-800/50 border border-transparent text-slate-300 hover:bg-slate-700/50 hover:border-slate-600"
                              data-testid="button-mode-event"
                              <div className="flex items-center gap-2">
                                  <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  </svg>
                                <div>
                                  <p className="text-[9px] text-slate-500">{t('callnask:developmentModes.eventDesc')}</p>
                              </div>
                            {/* 6. 시점 변경 */}
                              onClick={() => {
                                trackContinueAiAutofill("perspective", sceneHistory.length);
                                setShowAIRecommendOptions(false);
                              className={`w-full px-3 py-2 rounded-lg text-left transition-all ${
                                  ? "bg-amber-600/30 border border-amber-500 text-amber-300"
                              }`}
                            >
                                <div className={`w-5 h-5 rounded-full flex items-center justify-center ${selectedDevelopmentMode === "perspective" ? "bg-amber-500" : "bg-slate-700"}`}>
                                    <circle cx="12" cy="12" r="3" />
                                  </svg>
                                <div>
                                  <p className="text-[9px] text-slate-500">{t('callnask:developmentModes.perspectiveDesc')}</p>
                              </div>
                            {/* 7. 장면 종결 */}
                              onClick={() => {
                                trackContinueAiAutofill("conclude", sceneHistory.length);
                                setShowAIRecommendOptions(false);
                              className={`w-full px-3 py-2 rounded-lg text-left transition-all ${
                                  ? "bg-slate-500/30 border border-slate-400 text-slate-300"
                              }`}
                            >
                                <div className={`w-5 h-5 rounded-full flex items-center justify-center ${selectedDevelopmentMode === "conclude" ? "bg-slate-500" : "bg-slate-700"}`}>
                                    <path d="M18 6L6 18M6 6l12 12" />
                                </div>
                                  <span className="text-xs font-medium">{t('callnask:developmentModes.conclude')}</span>
                                </div>
                            </button>
                            <button
                                setSelectedDevelopmentMode("finale");
                                handleDirectorsNoteAIRecommend("finale");
                              }}
                                selectedDevelopmentMode === "finale"
                                  : "bg-slate-800/50 border border-transparent text-slate-300 hover:bg-slate-700/50 hover:border-slate-600"
                              data-testid="button-mode-finale"
                              <div className="flex items-center gap-2">
                                  <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M2 17l10 5 10-5" />
                                  </svg>
                                <div>
                                  <p className="text-[9px] text-slate-500">{t('callnask:developmentModes.finaleDesc')}</p>
                              </div>
                          </div>
                      </>
                  </div>
                  {/* 3. 씬 생성 버튼 - 핵심상황+세계관+플롯 모두 입력 시에만 활성화 */}
                    onClick={handleDirectorsNoteSubmit}
                      sendMessageMutation.isPending ||
                      !directorsNoteFields.coreSituation.trim() ||
                      !directorsNoteFields.plot.trim()
                    className={`flex-1 py-3 ${
                      directorsNoteFields.worldview.trim() &&
                        ? "bg-gradient-to-r from-purple-600 to-fuchsia-500 hover:from-purple-500 hover:to-fuchsia-400"
                    } disabled:from-slate-700 disabled:to-slate-700 disabled:opacity-60 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 text-sm`}
                  >
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                    </svg>
                      ? t("callnask:directorNote.transition")
                  </button>
              </DrawerContent>
          </div>

        {/* 데스크톱에서는 Drawer가 키보드 문제 없이 잘 작동함 */}
          <Drawer
            onOpenChange={(open) => !open && setReplyToMessage(null)}
            <DrawerContent className="bg-slate-900 border-slate-700 max-h-[85vh]">
                <div className="flex flex-col h-full">
                  <div className="px-4 py-3 overflow-y-auto flex-1">
                      className="rounded-2xl px-4 py-3 border-2 text-slate-100"
                        backgroundColor: `${replyToMessage.themeColor ?? "#06b6d4"}15`,
                      }}
                      <div
                        style={{
                        }}
                        <span
                          style={{
                          }}
                          {replyToMessage.agentName}
                        <span className="text-xs text-slate-500">
                            ? "에게 질문하기"
                        </span>
                      <div className="text-sm leading-relaxed text-slate-200 whitespace-pre-wrap max-h-[25vh] overflow-y-auto">
                      </div>
                  </div>
                  {/* 입력 영역 - 데스크톱 Drawer용 textarea */}
                    className="flex-shrink-0 border-t border-slate-700 p-3 bg-slate-900"
                      paddingBottom:
                    }}
                    <form
                        e.preventDefault();
                          messageInput.trim() &&
                          !isWaitingForResponse
                          const replyToData = {
                            agentName: replyToMessage.agentName,
                            content: replyToMessage.content,
                          submitQuestion(
                            false,
                            undefined,
                            undefined,
                          );
                        }
                      className="flex gap-2 items-end"
                      <div className="flex-1 min-w-0">
                          ref={
                          }
                          onChange={(e) => {
                            // 동적 높이 조절 (최대 5행)
                            textarea.style.height = "auto";
                            const maxRows = 5;
                            textarea.style.height = `${Math.min(textarea.scrollHeight, maxHeight)}px`;
                          onKeyDown={(e) => {
                              e.preventDefault();
                                messageInput.trim() &&
                                !isWaitingForResponse
                                const replyToData = {
                                  agentName: replyToMessage.agentName,
                                  content: replyToMessage.content,
                                submitQuestion(
                                  false,
                                  undefined,
                                  undefined,
                                );
                              }
                          }}
                            countryConfig.languageCode === "ko"
                              : "Type your question..."
                          disabled={
                            isWaitingForResponse
                          rows={1}
                          style={{
                            whiteSpace: "pre-wrap",
                            overflowWrap: "break-word",
                            overflowY: "auto",
                          data-testid="input-drawer-reply"
                      </div>
                        type="submit"
                          !messageInput.trim() ||
                          isWaitingForResponse
                        className="h-11 px-6 bg-cyan-600 hover:bg-cyan-500 flex-shrink-0"
                      >
                        isWaitingForResponse ? (
                        ) : (
                        )}
                    </form>
                </div>
            </DrawerContent>
        </div>
        {/* 관점 관리 모달 */}
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
              <DialogTitle>관점 관리</DialogTitle>

              value={activeTab}
                setActiveTab(v as "your-views" | "create-view")
            >
                <TabsTrigger value="your-views" data-testid="tab-your-views">
                </TabsTrigger>
                  Create View
              </TabsList>
              <TabsContent value="your-views" className="space-y-4 mt-4">
                  <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                    <p className="text-sm mt-2">
                    </p>
                ) : (
                    {agents.map((agent) => (
                        key={agent.id}
                        className={`p-4 rounded-lg border transition-all ${
                            ? "border-blue-500 bg-blue-50 dark:bg-blue-950"
                        }`}
                      >
                          <div
                            style={{ backgroundColor: agent.backgroundColor }}
                            <span>{agent.icon || "🤖"}</span>
                          <div className="flex-1 text-left min-w-0">
                              <h3 className="font-medium text-gray-900 dark:text-white truncate">
                              </h3>
                                <Check className="h-4 w-4 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                            </div>
                              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 line-clamp-2">
                              </p>
                          </div>
                      </button>
                  </div>
              </TabsContent>
              <TabsContent value="create-view" className="space-y-4 mt-4">
                  <div>
                      NODE 이름 입력
                    <Input
                      onChange={(e) => setCreateViewInput(e.target.value)}
                      data-testid="input-create-view"
                        if (e.key === "Enter") {
                          handleCreateView();
                      }}
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                      소환할 수 있습니다.
                  </div>
                  <Button
                    disabled={
                      disambiguateMutation.isPending ||
                    }
                    data-testid="button-create-view"
                    {disambiguateMutation.isPending ||
                      <>
                        생성 중...
                    ) : (
                        <Plus className="h-4 w-4 mr-2" />
                      </>
                  </Button>
              </TabsContent>
          </DialogContent>

        <Dialog
          onOpenChange={setShowCandidatesDialog}
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
              <DialogTitle>NODE 선택</DialogTitle>
            <div className="space-y-3 mt-4">
                {candidatesList.length}개의 NODE를 찾았습니다. 소환할 NODE를
              </p>
                <Card
                  className="cursor-pointer hover:border-blue-500 transition-all"
                    setShowCandidatesDialog(false);
                  }}
                >
                    <div className="flex items-start justify-between">
                        <h3 className="font-semibold text-lg text-gray-900 dark:text-white">
                        </h3>
                          {candidate.primaryDescriptor}
                      </div>
                        인지도 {candidate.notability}/10
                    </div>
                </Card>
            </div>
              {/* 안내 메시지 */}
                <p className="text-sm text-blue-900 dark:text-blue-100">
                  <span className="font-semibold">
                  </span>
                <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                  얻을 수 있습니다.
              </div>
              {/* 버튼 */}
                <Button
                  onClick={() => {
                    pendingQuestionRef.current = null;
                  data-testid="button-cancel-selection"
                  취소
                <Button
                  onClick={() => {
                    setShowManageModal(true);
                    setShowDetailedSearch(true);
                    // 캐릭터 이름 자동 입력: pendingQuestion 또는 candidatesList에서 가져오기
                      pendingQuestionRef.current?.characterName ||
                      "";
                  }}
                >
                </Button>
            </div>
        </Dialog>
        {/* 🚫 DISABLED: Prediction Modal (배팅 기능 제외) */}

        {palantirRoundData && (
            isOpen={isPalantirPredictionModalOpen}
            ticker="PLTR"
            roundId={palantirRoundData.id}
            priceChangePercent={palantirRoundData.priceChangePercent}
            targetPriceCondition={palantirRoundData.targetPriceCondition}
          />

        {stockQuoteData && (
            isOpen={isStockPredictionModalOpen}
            ticker={stockQuoteData.ticker}
            currentPrice={stockQuoteData.currentPrice}
            ghostUserId={ghostWallet.userId || undefined}
        )}
        {/* 🎬 V160.4 + V520.21: 저장 확인 다이얼로그 - UI 개선 */}
          open={showSaveConfirmDialog}
        >
            className="border-slate-700 max-w-sm rounded-xl"
          >
              <AlertDialogTitle className="text-white flex items-center gap-2">
                {t("callnask:dialog.saveChanges")}
              <AlertDialogDescription className="text-slate-400">
              </AlertDialogDescription>
            <AlertDialogFooter className="flex flex-row justify-end gap-2">
                className="bg-transparent border-slate-700 text-slate-500 hover:bg-slate-800/50 hover:text-slate-400"
              >
              </AlertDialogCancel>
                variant="outline"
                style={{ color: "#EF4444" }}
                  setShowSaveConfirmDialog(false);
                  lastSavedContentCountRef.current = 0;
                }}
                {t("callnask:dialog.discardChanges")}
              <Button
                style={{ backgroundColor: "#22C55E" }}
                  handleManualSave();
                  handleGoHome({ preserveGenre: true });
              >
                {t("callnask:dialog.saveAndMove")}
            </AlertDialogFooter>
        </AlertDialog>
        {/* V557: 저작권/초상권 경고 다이얼로그 */}
          <AlertDialogContent className="bg-slate-800 border-slate-700 max-w-md">
              <AlertDialogTitle className="text-amber-400 flex items-center gap-2">
                {t('callnask:title.copyrightWarningTitle')}
              <AlertDialogDescription className="text-slate-300 text-sm leading-relaxed">
              </AlertDialogDescription>
            <AlertDialogFooter className="flex flex-row justify-end gap-3 mt-4">
                onClick={() => {
                }}
              >
              </AlertDialogCancel>
                onClick={() => {
                    const newTitle = pendingTitleSave.newTitle;
                    
                    if (targetFanficId === editingFanficId) {
                    }
                    if (targetFanficId && targetFanficId !== '') {
                        f.id === targetFanficId ? {
                          title: newTitle,
                        } : f
                      setSavedFanficsList(updated);
                    }
                    toast({
                      duration: 2000,

                  setPendingTitleSave(null);
                className="flex-1 bg-amber-600 text-white hover:bg-amber-500"
                {t('callnask:title.copyrightConfirm')}
            </AlertDialogFooter>
        </AlertDialog>
        {/* 🛡️ V537: 익명화 애니메이션 모달 */}
          isOpen={showAnonymizationAnimation}
          characters={anonymizationCharacters}
        />
        {/* 🛡️ V541: SafeShare 모달 */}
          isOpen={isSafeShareModalOpen || safeShareFanfic !== null || pendingShareData !== null}
            setIsSafeShareModalOpen(false);
            setPendingShareData(null);
          }}
            // V541: safeShareFanfic 또는 pendingShareData 처리
              return await handleCreateShare(safeShareFanfic);
              // pendingShareData가 있으면 executeShare 호출
                pendingShareData.anonymizedMessages,
                pendingShareData.characterMetadata,
              );
            }
          }}
          shareId={safeShareFanfic?.shareId || null}
        />
        {/* 🎬 V160.3: 팬픽 보관함 Bottom Sheet - max-height 66vh, slide-up 애니메이션 */}
          <DrawerContent
            style={{ maxHeight: "66vh" }}
            <DrawerHeader className="text-left pb-2 flex-shrink-0 border-b border-slate-800 relative">
                <button
                  data-testid="button-close-archive-header"
                  <X className="w-5 h-5" />
              </DrawerClose>
                <Heart className="w-5 h-5 text-pink-400" />
                {savedFanficsList.length > 0 && (
                    ({savedFanficsList.length}
                  </span>
              </DrawerTitle>
                {t("callnask:archiveModal.tapToLoad")}
            </DrawerHeader>
            <div className="flex-1 px-4 overflow-y-auto min-h-0 space-y-3">
                <div className="flex flex-col items-center justify-center py-12 text-slate-500">
                  <p className="font-medium">
                  </p>
                    {t("callnask:archiveModal.emptyDesc")}
                </div>
                savedFanficsList.map((fanfic) => {
                  const isPublic = fanfic.shareId && fanfic.isPublic !== false;
                  // V536: 동적 장르 조합 로직 - 선택된 트로프들을 합쳐서 표시
                    "regression",
                    "reincarnation",
                    "isekai",
                    "overpowered",
                    "terminal",
                    "prophecy",
                    "guideverse",
                    "love_triangle",
                    "contract",
                    "school",
                    "entertainment",
                  const selectedTropes: string[] = [];
                  // V536.1: fanficOptions 안전 파싱 (문자열인 경우 JSON.parse)
                  try {
                      opts = JSON.parse(fanfic.fanficOptions);
                      opts = fanfic.fanficOptions as
                        | undefined;
                  } catch {
                  }
                  if (opts) {
                    const hooks = Array.isArray(opts.hook)
                      : opts.hook
                        : [];
                      ? opts.trope
                        ? [opts.trope]
                    const plots = Array.isArray(opts.plot)
                      : opts.plot
                        : [];
                    // 모든 소스에서 유효한 트로프만 수집
                      if (
                        !selectedTropes.includes(item)
                        selectedTropes.push(item);
                    });
                  }
                  // 트로프를 번역된 이름으로 변환하여 조합
                    selectedTropes.length > 0
                          .map((tr) => t(`callnask:trope.${tr}`, tr))
                      : t("callnask:archive.other");
                  // V536: 파일 크기 계산 (JSON 문자열 기준 추정)
                  const fileSizeStr =
                      ? `${estimatedSize} B`
                        ? `${(estimatedSize / 1024).toFixed(1)} KB`

                  const lastModified = fanfic.updatedAt || fanfic.createdAt;
                    ? new Date(lastModified).toLocaleDateString(undefined, {
                        day: "numeric",
                    : "";
                  return (
                      key={fanfic.id}
                        isCurrentlyEditing
                          : "bg-slate-800/60 border-slate-700 hover:bg-slate-800 hover:border-pink-700/50"
                      onClick={(e) => {
                        console.log("[📂 VAULT CARD] Click detected:", fanfic.id, fanfic.title);
                          setBlockedFanficModal({ open: true, fanfic });
                        } else {
                        }
                      onTouchEnd={(e) => {
                        console.log("[📂 VAULT CARD] Touch detected:", fanfic.id, fanfic.title);
                          setBlockedFanficModal({ open: true, fanfic });
                        } else {
                        }
                      role="button"
                      onKeyDown={(e) => {
                          e.preventDefault();
                            setBlockedFanficModal({ open: true, fanfic });
                          } else {
                          }
                      }}
                    >
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span>{fanfic.title}</span>
                              onClick={(e) => {
                                const newTitle = prompt(
                                  fanfic.title
                                if (newTitle && newTitle.trim() && newTitle !== fanfic.title) {
                                    fanficId: fanfic.id,
                                  });
                                  setShowCopyrightWarning(true);
                              }}
                              title={t("callnask:title.editTitle") || "제목 편집"}
                            >
                            </button>
                          {fanfic.isBlocked && (
                              {t("callnask:archive.blocked")}
                          )}
                            <Badge className="bg-emerald-600 text-white text-[10px] px-1.5 py-0.5 flex-shrink-0">
                            </Badge>
                          {fanfic.scenarioFields?.isAdult && (
                              🔞 19+
                          )}

                        <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge
                              variant="outline"
                            >
                            </Badge>
                        </div>
                        {/* 3. 조합형 장르 라인 */}
                          📚 {combinedGenre}

                        <div className="flex items-center gap-3 text-[11px] text-slate-500 flex-wrap">
                            💾 {t("callnask:archive.fileSize")}: {fileSizeStr}
                          {lastModifiedStr && (
                              📅 {t("callnask:archive.lastModified")}:{" "}
                            </span>
                          {/* V564: 뷰와 좋아요 정보 표시 */}
                            <Eye className="w-3 h-3" />
                          </span>
                            <Heart className={`w-3 h-3 ${(fanfic.likeCount || 0) > 0 ? "fill-rose-400 text-rose-400" : "text-slate-500"}`} />
                          </span>

                        <div
                          onClick={(e) => e.stopPropagation()}
                          {/* 공개/비공개 토글 (V536.1: 모바일 터치 영역 36px 보장) */}
                            <span
                            >
                                ? t("callnask:archive.public")
                            </span>
                              checked={!!isPublic}
                                if (checked) {
                                  setSafeShareFanfic(fanfic);
                                } else if (fanfic.shareId) {
                                  handleTogglePublic(
                                    fanfic.shareId,
                                  );
                              }}
                              data-testid={`switch-public-${fanfic.id}`}
                          </div>
                          {/* URL 복사 버튼 - 공개 상태일 때만 표시 */}
                            <button
                                e.stopPropagation();
                                btn.classList.add('bg-cyan-500/30');
                                setTimeout(() => btn.classList.remove('bg-cyan-500/30'), 300);
                              className="flex items-center gap-1.5 px-3 py-2 text-xs text-cyan-400 hover:text-cyan-300 hover:bg-cyan-900/30 rounded-lg transition-all min-h-[36px] border border-cyan-500/50"
                            >
                              <span>{t("callnask:archive.copyUrl")}</span>
                          )}
                          {/* 삭제 버튼 */}
                            onClick={(e) => {
                              handleDeleteFanfic(fanfic.id, fanfic.title);
                            className="flex items-center gap-1.5 px-3 py-2 text-xs text-slate-500 hover:text-red-400 hover:bg-red-900/30 rounded-lg transition-all ml-auto min-h-[36px]"
                          >
                            <span>{t("callnask:archive.delete")}</span>
                        </div>
                    </div>
                })
            </div>
        </Drawer>
        {/* 🚨 V533: 차단 안내 및 소명 모달 */}
          open={blockedFanficModal.open}
            !open && setBlockedFanficModal({ open: false, fanfic: null })
        >
            <DialogHeader>
                <AlertTriangle className="w-5 h-5" />
              </DialogTitle>
            <div className="space-y-4">
                {t("callnask:archive.blockedDescription")}

                <div className="bg-blue-900/30 border border-blue-700/50 rounded-lg p-3">
                    {t("callnask:archive.appealSubmitted")}
                </div>
                <div className="space-y-3">
                    {t("callnask:archive.appealGuide")}
                  <Textarea
                    onChange={(e) => setAppealText(e.target.value)}
                    className="bg-slate-800 border-slate-700 text-white min-h-[100px]"
                  />
                    onClick={async () => {
                        !blockedFanficModal.fanfic?.reportId ||
                      )
                      setIsSubmittingAppeal(true);
                        const res = await fetch(
                          {
                            headers: { "Content-Type": "application/json" },
                          },
                        if (res.ok) {
                          // 로컬 상태 업데이트
                            f.id === blockedFanficModal.fanfic?.id
                              : f,
                          localStorage.setItem(
                            JSON.stringify(updatedFanfics),
                          setSavedFanficsList(updatedFanfics);
                        } else {
                          toast({
                            description: data.error,
                          });
                        }
                        toast({
                          variant: "destructive",

                        setIsSubmittingAppeal(false);
                    }}
                      isSubmittingAppeal || appealText.trim().length < 10
                    className="w-full bg-blue-600 hover:bg-blue-700"
                  >
                      ? t("callnask:archive.submitting")
                  </Button>
              )}
              <Button
                onClick={() =>
                }
                data-testid="close-blocked-modal"
                {t("callnask:actions.close")}
            </div>
        </Dialog>
        {/* 🎯 Step 206: 통합 고지 Bottom Sheet (모바일) */}
          open={showDisclaimerSheet}
        >
            <DrawerHeader className="text-left">
                <Info className="w-5 h-5 text-cyan-400" />
                  ? "중요 안내"
              </DrawerTitle>
            <div className="px-4 pb-6 space-y-4">
                {countryConfig.languageCode === "ko" ? (
                    <p className="flex gap-2">
                      대화는 AI가 생성하며, 일부 내용은 요약·추론·가정이 포함될
                    </p>
                      <span className="text-cyan-400 font-bold">2.</span>
                      확인을 권장합니다.
                    <p className="flex gap-2">
                      루머(UNVERIFIED) 표시는 확인되지 않은 커뮤니티 반응을
                    </p>
                      <span className="text-cyan-400 font-bold">4.</span>
                      필요합니다.
                  </>
                  <>
                      <span className="text-cyan-400 font-bold">1.</span>
                        This chat is a{" "}
                          synthetic simulation
                        of public perspectives. Responses are AI-generated and
                        of any individual.
                    </p>
                      <span className="text-cyan-400 font-bold">2.</span>
                        Information is synthesized from{" "}
                        Always independently verify original references before
                      </span>
                    <p className="flex gap-2">
                      <span>
                        <strong className="text-white">
                        </strong>
                        probabilistic and are not confirmed facts.
                    </p>
                      <span className="text-cyan-400 font-bold">4.</span>
                        This service is{" "}
                        for professional medical, legal, or financial advice.
                      </span>
                  </>
              </div>
                <Button
                  className="w-full border-slate-600 text-slate-300 hover:bg-slate-800"
                >
                </Button>
            </div>
        </Drawer>
        {/* 🎬 V528: 씬 생성 전체화면 로딩 오버레이 */}
        {generationProgress && !hasFirstStreamChunk && (
            className="fixed inset-0 z-[100] flex items-center justify-center transition-opacity duration-500"
              backgroundColor: "rgba(0, 0, 0, 0.5)",
            data-testid="scene-generation-overlay"
            {/* 🔬 V641.13 DEBUG: 오버레이 MOUNT/UNMOUNT 추적 */}
            <div className="flex flex-col items-center gap-6">
              <div className="relative">
                  <Edit3 className="w-10 h-10 text-purple-400 animate-pulse" />
                {/* 펜 주변 반짝이 효과 */}
                <div
                  style={{ animationDelay: "0.5s" }}
              </div>
              {/* 메시지 */}
                {/* 🎬 V583: 시간대별 랜덤 로딩 메시지 */}
                  {t(`callnask:director.loadingMessages.${loadingMessageKey}`)}

                <div className="flex flex-col items-center gap-2">
                    <div
                      style={{
                      }}
                  </div>
              </div>
              {/* 타이핑 도트 */}
                <div
                  style={{ animationDelay: "0ms" }}
                <div
                  style={{ animationDelay: "150ms" }}
                <div
                  style={{ animationDelay: "300ms" }}
              </div>
          </div>

        {scenarioError && displayedMessages.length === 0 && watchModeTurns.length === 0 && !generationProgress && (
            className="fixed inset-0 z-[99] flex items-center justify-center"
            data-testid="scenario-error-recovery"
            <div className="flex flex-col items-center gap-6 p-8 max-w-md text-center">
              <div className="w-20 h-20 rounded-full bg-red-500/20 flex items-center justify-center">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </div>
              {/* 에러 메시지 */}
                <h3 className="text-xl font-semibold text-white">콘텐츠 생성 실패</h3>
                  {scenarioError.message.length > 100 
                    : scenarioError.message}
              </div>
              {/* 액션 버튼 */}
                {/* 다시 시도 버튼 */}
                  <button
                      console.log("[🔧 V648.2] Retry with last payload");
                      if (!scenarioError.lastPayload?.question?.trim()) {
                        toast({
                          description: "저장된 요청 정보가 없습니다. 홈으로 이동해주세요.",
                        });
                      }
                      setIsWaitingForResponse(true);
                      setGenerationProgress({ current: 0, total: 10 });
                    }}
                    data-testid="button-retry-scenario"
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    </svg>
                  </button>
                
                <button
                    console.log("[🔧 V648.2] Going home, resetting state");
                    handleResetAndGoHome();
                  className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-slate-600 hover:bg-slate-700 text-white font-medium rounded-lg transition-colors"
                >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                  홈으로
              </div>
          </div>

        {!(viewMode === "HOME" && isMyDeluHomeEnabled()) && (
            isOpen={showCharacterOnboarding}
            onAutofill={handleOnboardingAutofill}
            onDetailedSetup={handleOnboardingDetailedSetup}
        )}
    </>
}
