import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  Fragment,
  Children,
  isValidElement,
  cloneElement,
  type ReactNode,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerClose,
} from "@/components/ui/drawer";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Send,
  ExternalLink,
  Plus,
  MessageCircle,
  Check,
  Home,
  RotateCcw,
  Newspaper,
  Globe,
  Building2,
  Laptop,
  Tv,
  Trophy,
  Heart,
  Star,
  TrendingUp,
  Link2,
  Lightbulb,
  Swords,
  ChevronRight,
  Sparkles,
  Share2,
  ChevronDown,
  Target,
  Zap,
  Search,
  Loader2,
  X,
  Reply,
  Info,
  Users,
  AlertTriangle,
  Edit3,
  Trash2,
  ArrowLeftRight,
  Save,
  Play,
  RefreshCw,
  User,
  Copy,
  FileText,
  FolderOpen,
  Eye,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
// NodeBar removed - replaced by inline TeaserCarousel (Step 16)
import { SmartChip, type SmartChipData } from "@/components/SmartChip";
import { DeepDivePanel } from "@/components/DeepDivePanel";
import { TeaserCarousel, type TeaserCard } from "@/components/TeaserCarousel";
import { COUNTRY_CONFIGS, type CountryCode } from "@/lib/countryConfig";
import { useToast } from "@/hooks/use-toast";
import { useSSE } from "@/hooks/useSSE";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type {
  MessageReference,
  FollowUpQuestion,
  TrendingTopic,
} from "@shared/schema";
import {
  getRandomQuestions,
  extractCharacterName,
  type SampleQuestion,
} from "@/data/sampleQuestions";
import {
  EmotionAvatar,
  extractCharacterNameFromMessage,
  mapEmotionalToneToEmotion,
  analyzeEmotionFromContent,
  type AvatarEmotionType,
} from "@/components/EmotionAvatar";
// 🚫 DISABLED: 배팅 기능 관련 (이 버전에서 제외)
// import { useGhostWallet, formatPoints, NewsOdds } from "@/hooks/useGhostWallet";
// import { getTierByPoints } from "@/utils/tierSystem";
// import { GhostWalletHeader } from "@/components/GhostWalletHeader";
// import { PredictionModal } from "@/components/PredictionModal";
// import { BetHistoryModal } from "@/components/BetHistoryModal";
import { PalantirInsightCard } from "@/components/PalantirInsightCard";
import { MarketOverviewCard } from "@/components/MarketOverviewCard";
import {
  StockArenaCarousel,
  type ArenaCard,
} from "@/components/StockArenaCarousel";
import { FearGreedGauge } from "@/components/FearGreedGauge";
import myDeluTextLogo from "@/assets/mydelu-text.png";
import myDeluStarsLogo from "@/assets/mydelu-stars.png";
import { MarketTickerBar } from "@/components/MarketTickerBar";
import { UnifiedStockPredictionModal } from "@/components/UnifiedStockPredictionModal";
import { PixelHand } from "@/components/ui/PixelHand";
import { OnboardingModal } from "@/components/OnboardingModal";
import type {
  SuggestedQuestion,
  ProvokerQueueItem,
  QuestionSource,
} from "@/types/news";
import { isValidProvokerQuestion, getTextFingerprint } from "@/types/news";
import {
  initAnalytics,
  trackTabSelect,
  trackCardClick,
  trackSearchSubmit,
  trackRoomEnter,
  trackHandShown,
  trackHandClickShuffle,
  trackHandClickInsert,
  trackSuggestedQuestionSubmit,
  trackPageView,
} from "@/lib/analyticsTracker";
import {
  SYSTEM_TAGS,
  SYSTEM_TAG_NAMES,
  isInvalidPersonaName,
} from "@/constants/summonConfig";
import { cleanAgentName, sanitizeMessageContent } from "@/utils/streamParser";
import { ensureAuthorUuid, useSummonAuthor } from "@/hooks/useSummonAuthor";
import {
  useUserPersona,
  getUserPersonaFromStorage,
} from "@/hooks/useUserPersona";
import { UserPersonaModal } from "@/components/UserPersonaModal";
import { isHomeV2Enabled } from "@/lib/featureFlags";
import {
  ScenarioDropdowns,
  getDefaultScenarioOptionsV2,
} from "@/components/ScenarioDropdowns";
import {
  GENRE_AUTO_FILL,
  type ScenarioOptionsV2,
  type GenreValue,
} from "@shared/scenarioOptionsV2";
import { useTranslation } from "react-i18next";
import { LegalShieldBadge } from "@/components/LegalShieldBadge";
import { AnonymizationAnimation } from "@/components/AnonymizationAnimation";
import { SafeShareModal } from "@/components/SafeShareModal";
import {
  extractAllCharacterMetadata,
  anonymizeStoryText,
} from "@shared/characterAnonymizer";
import type { CharacterMetadata } from "@shared/schema";
import { detectNarrativeLoop, generateAntiLoopHint } from "@/lib/narrativeLoopDetector";

// 🎭 V310.0: Character Trait Parsing - "이름(설정)" → displayName + characterTrait
function parseCharacterDisplayName(input: string): string {
  const trimmed = input.trim();
  // 정규식: "이름(설정)" 형식 감지 - 괄호 안 내용 제거
  const match = trimmed.match(/^(.+?)\s*\((.+)\)$/);
  return match ? match[1].trim() : trimmed;
}

interface Agent {
  id: number;
  name: string;
  icon: string;
  backgroundColor: string;
  category?: string;
  description?: string;
}

interface PersonaMetadata {
  name: string;
  role: string;
  stance: string;
  sentiment: "positive" | "negative" | "neutral" | "critical";
  supportive_indices: number[];
  color: string;
  dialogue?: string; // 🎬 시나리오 작가 모드: 1인칭 반박 대사
  isActive?: boolean; // 🎯 V10.7: 실제 발언자(true) vs 대기자(false)
}

interface PerspectiveData {
  success?: boolean;
  errorCode?: string;
  message?: string;
  perspectives: PersonaMetadata[];
  query: string;
  sourcesReused?: boolean;
  perspectiveAvailability?: Record<string, boolean>;
}

// 🌐 V533: 공유 토스트 다국어 번역
const SHARE_TOAST_TRANSLATIONS: Record<
  string,
  {
    successTitle: string;
    successDesc: string;
    failTitle: string;
    failDesc: string;
  }
> = {
  ko: {
    successTitle: "🎬 공유 링크 생성 완료",
    successDesc:
      "링크가 클립보드에 복사되었습니다. 이 링크를 통해 대화를 재생할 수 있습니다.",
    failTitle: "공유 실패",
    failDesc: "공유 링크를 생성할 수 없습니다.",
  },
  en: {
    successTitle: "🎬 Share Link Created",
    successDesc:
      "Link copied to clipboard. Use this link to replay the conversation.",
    failTitle: "Share Failed",
    failDesc: "Unable to create share link.",
  },
  jp: {
    successTitle: "🎬 共有リンク作成完了",
    successDesc:
      "リンクがクリップボードにコピーされました。このリンクで会話を再生できます。",
    failTitle: "共有失敗",
    failDesc: "共有リンクを作成できませんでした。",
  },
  es: {
    successTitle: "🎬 Enlace compartido creado",
    successDesc:
      "Enlace copiado al portapapeles. Usa este enlace para reproducir la conversación.",
    failTitle: "Error al compartir",
    failDesc: "No se pudo crear el enlace.",
  },
  pt: {
    successTitle: "🎬 Link de compartilhamento criado",
    successDesc:
      "Link copiado para a área de transferência. Use este link para reproduzir a conversa.",
    failTitle: "Falha ao compartilhar",
    failDesc: "Não foi possível criar o link.",
  },
  ph: {
    successTitle: "🎬 Na-create ang Share Link",
    successDesc:
      "Nakopya ang link sa clipboard. Gamitin ang link na ito para i-replay ang conversation.",
    failTitle: "Hindi na-share",
    failDesc: "Hindi makalikha ng share link.",
  },
  zh: {
    successTitle: "🎬 分享链接已创建",
    successDesc: "链接已复制到剪贴板。使用此链接可以重播对话。",
    failTitle: "分享失败",
    failDesc: "无法创建分享链接。",
  },
  th: {
    successTitle: "🎬 สร้างลิงก์แชร์แล้ว",
    successDesc:
      "คัดลอกลิงก์ไปยังคลิปบอร์ดแล้ว ใช้ลิงก์นี้เพื่อเล่นการสนทนาซ้ำ",
    failTitle: "แชร์ล้มเหลว",
    failDesc: "ไม่สามารถสร้างลิงก์แชร์ได้",
  },
  hi: {
    successTitle: "🎬 शेयर लिंक बनाया गया",
    successDesc:
      "लिंक क्लिपबोर्ड पर कॉपी किया गया। इस लिंक का उपयोग बातचीत को दोबारा चलाने के लिए करें।",
    failTitle: "शेयर विफल",
    failDesc: "शेयर लिंक नहीं बनाया जा सका।",
  },
  ru: {
    successTitle: "🎬 Ссылка создана",
    successDesc:
      "Ссылка скопирована в буфер обмена. Используйте её для воспроизведения разговора.",
    failTitle: "Ошибка",
    failDesc: "Не удалось создать ссылку.",
  },
};

const SHARE_LANG_MAP: Record<CountryCode, string> = {
  kr: "ko",
  us: "en",
  jp: "jp",
  es: "es",
  pt: "pt",
  ph: "ph",
  cn: "zh",
  th: "th",
  in: "hi",
  ru: "ru",
};

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  경제_투자: [
    "투자",
    "경제",
    "금융",
    "CEO",
    "Finance",
    "앵커",
    "애널리스트",
    "주식",
    "펀드",
    "자산",
    "은행",
    "증권",
  ],
  정치_정책: [
    "정치",
    "정책",
    "의원",
    "장관",
    "대통령",
    "검사",
    "법원",
    "외교",
    "국회",
    "청와대",
    "정부",
  ],
  사회_반응: [
    "시민",
    "사회",
    "여론",
    "활동가",
    "단체",
    "국민",
    "네티즌",
    "교수",
    "학자",
  ],
  기술_미래: [
    "기술",
    "IT",
    "AI",
    "테크",
    "개발",
    "엔지니어",
    "CTO",
    "반도체",
    "소프트웨어",
    "하드웨어",
  ],
};

const getRoleCategoryByKeyword = (role: string): string | null => {
  const roleLower = role.toLowerCase();
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some((keyword) => roleLower.includes(keyword.toLowerCase()))) {
      return category;
    }
  }
  return null;
};

// 🎭 Step 46: SuggestionChip 인터페이스
interface SuggestionChip {
  name: string;
  title: string;
  action: "more_info" | "new_entry";
  desc: string;
}

// 📚 Perplexity 스타일 인용 출처 인터페이스
interface SourceChunk {
  title?: string;
  url: string;
  snippet?: string;
}

interface SourceSupport {
  startIndex: number;
  endIndex: number;
  text: string;
  chunkIndices: number[];
}

// MessageSources는 두 가지 형식을 지원:
// 1. 새 형식: {chunks: [...], supports: [...]}
// 2. 레거시 형식: [{url, title, snippet}] (flat array)
type MessageSources =
  | { chunks: SourceChunk[]; supports?: SourceSupport[] }
  | SourceChunk[];

// 🎯 Step 74: 발언 유형 메타데이터 (Grounded vs Inferred)
interface TurnMetadata {
  type: "grounded" | "inferred";
  confidence?: number;
  evidenceSnippet?: string;
  referenceSources?: number[]; // 🎯 V10.3: 참조한 소스 번호 목록 [1,3,5] 형태
}

interface Message {
  id: number;
  content: string;
  senderId?: number | null; // Step 32: AI 메시지 구분용
  senderName?: string;
  sender?: { id: number; username: string } | null; // Step 32: API 응답의 sender 객체
  agentId?: number;
  agentName?: string;
  agent?: Agent;
  createdAt: string;
  references?: MessageReference[];
  followUpQuestions?: FollowUpQuestion[];
  perspectives?: PersonaMetadata[];
  suggestionChips?: SuggestionChip[]; // 🎭 Step 46: VERDICT에서 생성한 추천 화자 칩
  sources?: MessageSources; // 📚 Perplexity 스타일 인용 출처
  metadata?: TurnMetadata; // 🎯 Step 74: Grounded vs Inferred 표시
  smartChip?: SmartChipData; // 🎯 Step 13: 심화 분석 트리거 버튼 데이터
  analysisResult?: {
    // 🎯 Step 152+153: 동적 질문 및 검색 결과 없음 플래그
    dynamicDeepDiveQuestions?: Array<{
      id: string;
      nickname: string;
      icon: string;
      question: string;
    }> | null;
    hasNoSearchResults?: boolean;
  } | null;
  isContextBriefing?: boolean; // 🎯 Step 206: 질문 배경 설명 메시지 (뉴스 카드 클릭 시)
}

interface Candidate {
  fullName: string;
  primaryDescriptor: string;
  notability: number;
  confidence: number;
  isUnique: boolean;
}

interface CallNAskUnifiedProps {
  embedCode: string;
  guestToken: string | null;
  agents: Agent[];
  groupChatId?: number;
  onAgentsUpdate?: () => void;
}

// 📰 Google News 인터페이스
interface NewsItem {
  id: string;
  title: string; // 원본 RSS 제목
  transformedTitle?: string; // AI가 재작성한 VERDICT 스타일 제목
  verdictQuestion: string;
  source: string;
  link: string;
  sourceUrl?: string; // 🎯 Step 82: DB 컬럼명 (URL 기반 캐싱용)
  pubDate: string;
  section: string;
  titleType?: "conflict" | "insight"; // 콘텐츠 유형 (기본: insight)
  sideA?: string; // conflict 타입일 때 Side A 레이블
  sideB?: string; // conflict 타입일 때 Side B 레이블
  insightContext?: string; // insight 타입일 때 배경 설명
  controversyScore?: number; // 🎯 Prediction eligibility score (0-10)
  briefingA?: string; // 🎯 Argument/reason to support Side A (max 80 chars)
  briefingB?: string; // 🎯 Argument/reason to support Side B (max 80 chars)
  // 🆕 v3.0 - Verification & Heat System
  isVerified?: boolean; // true: 언론사(Official) / false: 커뮤니티(Buzz/Rumor)
  heatScore?: number; // 0~100 (도파민 점수)
  triggerType?: string; // 4대 감정 트리거
  // 🆕 v3.0 - Gamification & Classification
  suggestedQuestions?: string[]; // 네티즌이 따지는 날카로운 질문 10개
  domain?: string; // 소재 분류 (kpop, tech, politics, crypto...)
  // 🎯 Step 150: 심층 분석 질문 (대화방 컨텍스트 복원용)
  deepDiveQuestions?: Array<{
    id: string;
    nickname: string;
    icon: string;
    question: string;
  }>;
  // 🎯 계층형 질문: DB 하위 질문 배열 (있으면 AI 생성 대신 사용)
  subQuestions?: string[];
}

interface CachedNews {
  items: NewsItem[];
  lastUpdated: string;
  nextUpdate: string;
}

interface NewsResponse {
  success: boolean;
  sections: Record<string, string>;
  news: Record<string, CachedNews>;
  cacheStatus: {
    sections: string[];
    lastUpdated: string | null;
    nextUpdate: string;
    itemCount: number;
  };
}

// ============================================================
// 📰 NEW: 5-Category News System
// ============================================================
interface NewsCategoryConfig {
  id: string;
  emoji: string;
  label: string;
  labelKo: string;
}

// ============================================================
// 📰 NEWS CATEGORIES - Internal DB System v1.0
// ============================================================
// Now using internal news_cards database table
// Categories: SPORTS, POLITICS, GAME, KPOP, ENTERTAINMENT
// (QUESTIONS is separate - used for hand icon suggestions)
// ============================================================
const NEWS_CATEGORIES: NewsCategoryConfig[] = [
  { id: "SPORTS", emoji: "🏟️", label: "SPORTS", labelKo: "스포츠" },
  { id: "POLITICS", emoji: "🏛️", label: "POLITICS", labelKo: "정치" },
  { id: "GAME", emoji: "🎮", label: "GAME", labelKo: "게임" },
  { id: "KPOP", emoji: "🎤", label: "KPOP", labelKo: "케이팝" },
  { id: "ENTERTAINMENT", emoji: "🍿", label: "ENTERTAINMENT", labelKo: "엔터" },
];

// Icon mapping for news categories
const NEWS_SECTION_ICONS: Record<string, JSX.Element> = {
  SPORTS: <span className="text-base">🏟️</span>,
  POLITICS: <span className="text-base">🏛️</span>,
  GAME: <span className="text-base">🎮</span>,
  KPOP: <span className="text-base">🎤</span>,
  ENTERTAINMENT: <span className="text-base">🍿</span>,
  // Legacy (for backward compatibility)
  money: <span className="text-base">💸</span>,
  tech: <span className="text-base">💻</span>,
  kpop: <span className="text-base">🎤</span>,
  popcorn: <span className="text-base">🍿</span>,
  arena: <span className="text-base">🏟️</span>,
  home: <Home className="w-4 h-4" />,
  recommended: <Star className="w-4 h-4" />,
  korea: <TrendingUp className="w-4 h-4" />,
  world: <Globe className="w-4 h-4" />,
  business: <Building2 className="w-4 h-4" />,
  technology: <Laptop className="w-4 h-4" />,
  entertainment: <Tv className="w-4 h-4" />,
  sports: <Trophy className="w-4 h-4" />,
  health: <Heart className="w-4 h-4" />,
};

// 📰 뉴스 제목 정리 함수 - 출처와 불필요한 태그 제거
const cleanNewsTitle = (title: string): string => {
  let cleaned = title;

  // 🎯 Step 207: insightContext raw 데이터 패턴 제거
  // **Target_Entity:** ... **News_Summary:** ... **Verdict_Question:** ... 패턴 제거
  cleaned = cleaned.replace(/\*\*Target[_\\]*Entity:\*\*[\s\S]*$/i, "");
  cleaned = cleaned.replace(/Target[_\\]*Entity:[\s\S]*$/i, "");

  // 1. 끝부분의 출처 제거 (- 경향신문, - 조선일보, - 한겨레 등)
  cleaned = cleaned.replace(/\s*[-–]\s*[가-힣A-Za-z0-9\s]+$/, "");

  // 2. 앞부분의 태그 제거 ([르포], [속보], [단독], [인터뷰], [기획] 등)
  cleaned = cleaned.replace(/^\s*\[[^\]]+\]\s*/g, "");

  return cleaned.trim();
};

// 🎨 CSS 색상 이름 → rgba 변환 함수
const getColorWithOpacity = (color: string, opacity: number): string => {
  const colorMap: Record<string, string> = {
    red: "220, 38, 38",
    blue: "37, 99, 235",
    green: "22, 163, 74",
    yellow: "202, 138, 4",
    gray: "75, 85, 99",
  };

  const rgb = colorMap[color.toLowerCase()] || "75, 85, 99"; // fallback to gray
  return `rgba(${rgb}, ${opacity})`;
};

// 🎨 Step 45: 캐릭터별 고유 색상 생성 (통일된 포맷 + 색상 차별화)
const CHARACTER_COLORS = [
  {
    primary: "#3B82F6",
    light: "rgba(59, 130, 246, 0.08)",
    border: "rgba(59, 130, 246, 0.3)",
  }, // Blue
  {
    primary: "#10B981",
    light: "rgba(16, 185, 129, 0.08)",
    border: "rgba(16, 185, 129, 0.3)",
  }, // Emerald
  {
    primary: "#F59E0B",
    light: "rgba(245, 158, 11, 0.08)",
    border: "rgba(245, 158, 11, 0.3)",
  }, // Amber
  {
    primary: "#EF4444",
    light: "rgba(239, 68, 68, 0.08)",
    border: "rgba(239, 68, 68, 0.3)",
  }, // Red
  {
    primary: "#8B5CF6",
    light: "rgba(139, 92, 246, 0.08)",
    border: "rgba(139, 92, 246, 0.3)",
  }, // Violet
  {
    primary: "#EC4899",
    light: "rgba(236, 72, 153, 0.08)",
    border: "rgba(236, 72, 153, 0.3)",
  }, // Pink
  {
    primary: "#06B6D4",
    light: "rgba(6, 182, 212, 0.08)",
    border: "rgba(6, 182, 212, 0.3)",
  }, // Cyan
  {
    primary: "#84CC16",
    light: "rgba(132, 204, 22, 0.08)",
    border: "rgba(132, 204, 22, 0.3)",
  }, // Lime
];

// 🎬 V128.0: 시나리오 전용 파스텔 메신저 색상
const SCENARIO_PASTEL_COLORS = [
  {
    primary: "#6366F1",
    light: "rgba(99, 102, 241, 0.15)",
    border: "rgba(99, 102, 241, 0.25)",
  }, // Indigo pastel
  {
    primary: "#F472B6",
    light: "rgba(244, 114, 182, 0.15)",
    border: "rgba(244, 114, 182, 0.25)",
  }, // Pink pastel
  {
    primary: "#34D399",
    light: "rgba(52, 211, 153, 0.15)",
    border: "rgba(52, 211, 153, 0.25)",
  }, // Emerald pastel
  {
    primary: "#FBBF24",
    light: "rgba(251, 191, 36, 0.15)",
    border: "rgba(251, 191, 36, 0.25)",
  }, // Amber pastel
  {
    primary: "#A78BFA",
    light: "rgba(167, 139, 250, 0.15)",
    border: "rgba(167, 139, 250, 0.25)",
  }, // Violet pastel
  {
    primary: "#22D3EE",
    light: "rgba(34, 211, 238, 0.15)",
    border: "rgba(34, 211, 238, 0.25)",
  }, // Cyan pastel
  {
    primary: "#FB7185",
    light: "rgba(251, 113, 133, 0.15)",
    border: "rgba(251, 113, 133, 0.25)",
  }, // Rose pastel
  {
    primary: "#4ADE80",
    light: "rgba(74, 222, 128, 0.15)",
    border: "rgba(74, 222, 128, 0.25)",
  }, // Green pastel
];

const scenarioPastelColorCache: Record<
  string,
  (typeof SCENARIO_PASTEL_COLORS)[0]
> = {};
let scenarioPastelColorIndex = 0;

// 🎬 V134.6: 통일된 말풍선 스타일 법칙 - 모든 메시지에 동일 적용
// 핵심 원칙:
// 1. 모든 말풍선은 동일한 폰트 크기, 줄 높이, 패딩 사용
// 2. Director Mode 편집 시에도 완전히 동일한 스타일 적용 (줄바꿈 위치 동일)
// 3. 같은 인물 = 같은 색상, 다른 인물 = 다른 색상
// 4. 시나리오 모드: 말풍선 꼬리 + 80% 너비 제한
const BUBBLE_STYLE = {
  // 말풍선 컨테이너 공통 스타일
  container: "px-3 sm:px-4 py-2.5 sm:py-3 shadow-sm border",
  // 말풍선 라운딩 (일반)
  rounded: "rounded-2xl",
  // 말풍선 라운딩 (시나리오 모드 - 꼬리 포함)
  roundedLeft: "rounded-[16px] rounded-bl-[4px]",
  roundedRight: "rounded-[16px] rounded-br-[4px]",
  // 말풍선 내용 텍스트 스타일 (핵심: 모든 모드에서 동일)
  text: "text-[16px] leading-[1.6] text-slate-100",
  // Director Mode 편집 시 추가 스타일 (whitespace-pre-wrap 필수!)
  editable: "focus:outline-none cursor-text whitespace-pre-wrap min-h-[1.6em]",
  // 너비 제한 (시나리오 모드)
  maxWidthScenario: "max-w-[80%] sm:max-w-[75%]",
  // 너비 제한 (일반 모드)
  maxWidthNormal: "max-w-[95%] sm:max-w-[85%]",
} as const;

// 📖 V133.0: 웹소설 전용 UI - image_1767872467886.png 레퍼런스 기반
// 핵심 원칙:
// 1. 말풍선, 아바타, 하트 아이콘 완전 제거
// 2. 단일 컬럼 중앙 흐름, 좌우 정렬 폐기
// 3. 대사: 화자이름: "대사" 형식 (화자별 고유 색상)
// 4. 지문: 이탤릭체 + 연한 회색
// 5. 씬 헤더: SCENE N + [TIME]/[LOCATION] + 줄거리
const NOVEL_STYLE = {
  // 전체 배경: 다크 페이퍼 테마
  wrapper: "bg-[#0a1929] min-h-screen",
  // 컨테이너: 중앙 정렬, 최대 너비 제한, 충분한 패딩
  container: "max-w-3xl mx-auto px-4 sm:px-10 py-5",
  // === 씬 헤더 영역 ===
  // 씬 타이틀: SCENE N (볼드 중앙)
  sceneHeader: "text-center mb-6",
  sceneTitle: "text-lg font-bold text-slate-100 tracking-widest mb-4",
  // 씬 메타 박스: [TIME]/[LOCATION] + 줄거리 (반투명 배경 - 다크 페이퍼 테마)
  sceneMeta:
    "bg-[#0a1929]/80 border border-slate-700/50 rounded-lg px-5 py-4 mb-4 text-center",
  sceneMetaTag: "text-cyan-400 font-medium",
  sceneMetaText: "text-slate-300 text-sm leading-relaxed",
  sceneMetaSummary: "text-slate-500 text-xs mt-2 leading-relaxed italic",
  // 데코레이티브 디바이더: ---✦---
  divider: "flex items-center justify-center gap-3 my-6",
  dividerLine:
    "w-20 h-px bg-gradient-to-r from-transparent via-slate-600 to-transparent",
  dividerStar: "text-slate-500 text-sm",
  // === 대사 영역 ===
  // 대사 텍스트: 가독성 최적화 (line-height 1.8)
  dialogue: "text-[17px] leading-[1.85] text-slate-100 mb-6",
  // 화자 이름 스타일: 볼드 + 고유 색상
  speaker: "font-bold mr-0.5",
  // 대사 내용 (따옴표 포함)
  quote: "text-slate-100",
  // 지문/내레이션: 이탤릭 + 연한 회색
  narration: "text-[16px] leading-[1.8] text-slate-400 italic mb-5 text-center",
  // 문단 간격
  paragraph: "mb-5",
  // Director Mode 편집 시 추가 스타일 (block 유지로 WYSIWYG 보장)
  editable: "focus:outline-none cursor-text whitespace-pre-wrap",
  // 씬 타이틀 텍스트 (기존 호환용)
  sceneTitleText: "text-lg font-bold text-slate-100 tracking-widest",
  sceneInfo: "text-sm text-slate-500 mt-2",
  // 🎬 V155.2: 시나리오 제목 (다이아몬드 디바이더 아래)
  scenarioTitle: "text-base font-medium text-slate-300 mb-4 text-center",
  scenarioTitleEditable:
    "focus:outline-none cursor-text bg-slate-800/50 border border-slate-600 rounded px-3 py-1.5 text-center",
  // 📖 V136.0: 웹소설 포맷 - 서술문+대사 블록
  webNovelBlock: "text-[17px] leading-[1.85] text-slate-100 mb-6",
  webNovelContent: "space-y-2",
  // V136.0: 서술문 (화자 행동/표정 묘사) - 일반 텍스트
  webNovelNarration: "text-slate-300 leading-[1.8]",
  // V136.0: 대사 (따옴표로 감싸진 텍스트) - 강조
  webNovelDialogue: "text-slate-100 font-medium",
} as const;

// 📖 V136.0: 웹소설 콘텐츠 렌더러 - 서술문과 대사를 구분하여 스타일링
// 서술문: 일반 텍스트 (화자 행동/표정/심리 묘사)
// 대사: 따옴표로 감싸진 텍스트 (강조 + 스피커 색상)
// V136.5: 지문과 대사가 한 줄에 붙어있어도 분리하여 행갈이
// 📖 V136.7: Director Mode WYSIWYG - 일반 모드 레이아웃 유지하면서 인라인 편집
// 📖 V136.14: 지문/대사 독립 색상 관리
// 📖 V155.0: 화자별 대사 색상 차별화 - 서술문에서 화자 감지 후 대사에 고유 색상 적용

// V520.0: HSLA 해시 기반 화자별 대사 색상 - 이름 해시로 고유 색상 생성
// 장점: 인물 수가 늘어나도 색상 충돌 최소화
const generateHSLAColorFromName = (name: string): string => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
    hash = hash & hash; // Convert to 32bit integer
  }

  // Hue: 0-360 (전체 색상 범위, 단 너무 어둡거나 밝은 색상 제외)
  const hue = Math.abs(hash) % 360;
  // Saturation: 65-85% (충분히 생생한 색상)
  const saturation = 65 + (Math.abs(hash >> 8) % 20);
  // Lightness: 55-70% (어두운 배경에서 가독성 확보)
  const lightness = 55 + (Math.abs(hash >> 16) % 15);

  return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
};

// V155.0: 화자별 대사 색상 팔레트 (fallback용)
const DIALOGUE_SPEAKER_COLORS = [
  "#4ade80", // Green
  "#60a5fa", // Blue
  "#f472b6", // Pink
  "#fbbf24", // Amber
  "#a78bfa", // Violet
  "#2dd4bf", // Teal
  "#fb7185", // Rose
  "#34d399", // Emerald
];

// V520.0: 화자별 HSLA 색상 캐시 (성능 최적화)
const dialogueSpeakerColorCache: Record<string, string> = {};
let dialogueSpeakerColorIndex = 0;

// 🛡️ V520.21: 화자 이름 정규화 레지스트리 - 다국어 변형을 동일 색상에 매핑
// key: 변형 이름 (소문자), value: 정규화된 기준 이름
const speakerNameRegistry: Record<string, string> = {};

// 🛡️ V520.21: 화자 이름 등록 - 모든 변형을 같은 기준 이름에 매핑
const registerSpeakerVariation = (canonicalName: string, variation: string) => {
  const normalizedVariation = variation.toLowerCase().trim();
  if (!speakerNameRegistry[normalizedVariation]) {
    speakerNameRegistry[normalizedVariation] = canonicalName;
  }
};

// 🛡️ V520.21: 화자 이름 정규화 - 변형 이름을 기준 이름으로 변환
const normalizeSpeakerName = (speakerName: string): string => {
  const normalized = speakerName.toLowerCase().trim();
  // 레지스트리에 등록된 경우 기준 이름 반환
  if (speakerNameRegistry[normalized]) {
    return speakerNameRegistry[normalized];
  }
  // 등록되지 않은 경우 첫 번째 출현을 기준으로 등록
  speakerNameRegistry[normalized] = speakerName;
  return speakerName;
};

// 🛡️ V520.21: CharacterMetadata에서 nameVariations을 사용하여 정규화 레지스트리 시드
// 🛡️ V520.21.1: 기존 항목 덮어쓰기 + 색상 캐시 클리어로 렌더링 타이밍 이슈 해결
const seedSpeakerNormalizationFromMetadata = (
  characterMetadata: CharacterMetadata[] | null | undefined,
): void => {
  if (!characterMetadata || characterMetadata.length === 0) return;

  // 색상 캐시 클리어 - 새 정규화 매핑이 적용되도록
  Object.keys(dialogueSpeakerColorCache).forEach(
    (key) => delete dialogueSpeakerColorCache[key],
  );

  for (const char of characterMetadata) {
    const canonicalName = char.displayName;
    if (!canonicalName) continue;

    // displayName 등록 (덮어쓰기 - 항상 canonical이 우선)
    speakerNameRegistry[canonicalName.toLowerCase().trim()] = canonicalName;

    // nameVariations의 모든 변형 등록 (덮어쓰기)
    if (char.nameVariations && char.nameVariations.length > 0) {
      for (const variation of char.nameVariations) {
        if (variation) {
          speakerNameRegistry[variation.toLowerCase().trim()] = canonicalName;
        }
      }
    }

    // originalName도 등록 (덮어쓰기)
    if (char.originalName) {
      speakerNameRegistry[char.originalName.toLowerCase().trim()] =
        canonicalName;
    }
  }
};

// V155.0: 서술문에서 화자 이름 감지
const extractSpeakerFromNarration = (narration: string): string | null => {
  // 한국어 패턴: "이름은", "이름이", "이름의", "이름도"
  const koreanPatterns = [
    /^([가-힣]{2,10})(?:은|는|이|가|의|도)\s/,
    /([가-힣]{2,10})(?:은|는|이|가).*(?:말했다|외쳤다|중얼거렸다|속삭였다|대답했다|소리쳤다|웃으며|울며)/,
  ];

  for (const pattern of koreanPatterns) {
    const match = narration.match(pattern);
    if (match) {
      return match[1];
    }
  }
  return null;
};

// V520.0: 화자별 HSLA 해시 기반 고유 색상 반환
// 🛡️ V520.21: 정규화된 이름으로 색상 캐싱 - 다국어 변형 동일 색상 보장
const getDialogueSpeakerColor = (speakerName: string): string => {
  // V520.21: 이름 정규화 - 한글/영어 변형을 같은 색상에 매핑
  const normalizedName = normalizeSpeakerName(speakerName);

  if (dialogueSpeakerColorCache[normalizedName]) {
    return dialogueSpeakerColorCache[normalizedName];
  }
  // V520.0: HSLA 해시 사용 - 정규화된 이름 기반 고유 색상
  const color = generateHSLAColorFromName(normalizedName);
  dialogueSpeakerColorCache[normalizedName] = color;
  return color;
};

// 🎬 V160.12: 역할 라벨 및 메타데이터 제거 유틸리티 함수
// 일반 bold/italic은 유지하고, 역할 라벨 패턴만 제거
const stripRoleLabelAndMetadata = (text: string): string => {
  if (!text) return "";

  let result = text;
  
  // V557: "X vs Y" 패턴 첫 줄 완전 제거 (캐릭터+장르 레거시 형식)
  const lines = result.split("\n");
  if (lines.length > 0) {
    const firstLine = lines[0].trim();
    // "순이 vs 철수 로맨스", "철수 vs 민희 빙의" 등 패턴 감지
    if (/^.+ vs .+/.test(firstLine)) {
      lines.shift(); // 첫 줄 제거
      // 앞부분 빈 줄 제거
      while (lines.length > 0 && lines[0].trim() === "") {
        lines.shift();
      }
      result = lines.join("\n");
    }
  }

  // 🛡️ V520.21: V520 화자 태그 보존 - sanitization 전에 플레이스홀더로 대체
  // [이름] "대사" 패턴을 임시 플레이스홀더로 보호
  const v520Placeholders: string[] = [];
  const v520Pattern = /\[([^\]]{1,30})\]\s*(["\u201C\u201D])/g;
  result = result.replace(v520Pattern, (match, speaker, quote) => {
    const placeholder = `__V520_SPEAKER_${v520Placeholders.length}__${quote}`;
    v520Placeholders.push(speaker);
    return placeholder;
  });

  // 🔥 V520.7: ||| ###PERSONAS### 및 이후 모든 텍스트 완전 제거 (최우선 처리)
  const personasIndex = result.indexOf("###PERSONAS###");
  if (personasIndex !== -1) {
    // ###PERSONAS### 앞의 ||| 구분자도 함께 제거
    const beforePersonas = result.substring(0, personasIndex);
    result = beforePersonas.replace(/\s*\|\|\|\s*$/, "").trim();
  }

  // 🎬 V520.20: "Scene N 시작 - 이전 장면에서..." 자동 생성 프롬프트 제거
  result = result.replace(
    /^Scene\s*\d+\s*시작\s*-\s*이전\s*장면에서\s*이어지는\s*이야기를?\s*자연스럽게\s*전개해\s*주세요\.?\s*$/gm,
    "",
  );

  // 🛡️ V520.21: Sanitization 후 V520 화자 태그 복원
  result = result
    // 🔥 V520.14: 모든 NARRATOR 패턴 완벽 제거 (위치 무관, 최우선 처리)
    // 모든 **...NARRATOR...** 변형 (이모지 포함/미포함, 공백 변형 모두 포함)
    .replace(/\*\*[^*]*NARRATOR[^*]*\*\*/gi, "")
    .replace(/\*\*[^*]*__NARRATOR__[^*]*\*\*/gi, "")
    .replace(/__NARRATOR__\s*:?\s*/gi, "")
    .replace(/NARRATOR\s*:?\s*/gi, "")
    .replace(/\[\s*NARRATOR\s*\]/gi, "")
    // 🔥 V520.12: **[이름]** 볼드 대괄호 패턴 제거 (이름만 추출하지 않고 전체 제거)
    .replace(/\*\*\s*\[[^\]]+\]\s*\*\*/g, "")
    // 🔥 V520.12: 줄 시작의 **이 :�** 역할 헤더 제거 (한글/영어 이름)
    .replace(/^\*\*[가-힣A-Za-z\s]+\*\*\s*/gm, "")
    // 🔥 V520.7: **⚖️ __NARRATOR__** 시작 패턴 완벽 제거
    .replace(/^\*\*⚖️\s*__NARRATOR__\s*\*\*\s*/gm, "")
    .replace(/^\*\*⚖️[^*]*\*\*\s*/gm, "")
    // V520.5: 기타 bold 역할 헤더 제거
    .replace(
      /^\*\*[⚖️\u{1F5E3}\uFE0F💬🎭🎤👤🧑‍🎤🎬📢🎯✨🔊📣💡🌟⭐🎪🎨🎶🎵📖✍️🖊️]+\s*[^*\n]*\*\*\s*/gmu,
      "",
    )
    // **💬 💬 토론자** 형식 완전 제거 (이모지 + 역할명) - 줄 시작에서만
    .replace(
      /^\*\*[\u{1F5E3}\uFE0F💬🎭🎤👤🧑‍🎤🎬📢🎯✨🔊📣💡🌟⭐🎪🎨🎶🎵]+\s*[\u{1F5E3}\uFE0F💬🎭🎤👤🧑‍🎤🎬📢🎯✨🔊📣💡🌟⭐🎪🎨🎶🎵]*\s*[^*\n]+\*\*\s*/gmu,
      "",
    )
    // [name::icon::role] 메타데이터 제거 (줄 시작)
    .replace(/^\[?[^:\[\]\n]+::[^:\[\]\n]+::[^:\[\]\n]*\]?\s*/gm, "")
    // 중간의 메타데이터 제거
    .replace(/\[([^\[\]]+)::([^\[\]]+)::([^\[\]]*)\]\s*/g, "")
    // V520.4: ||| 턴 구분자 제거 (줄 시작/끝/독립)
    .replace(/^\|\|\|\s*/gm, "")
    .replace(/\s*\|\|\|\s*$/gm, "")
    .replace(/\s*\|\|\|/g, "")
    .trim();

  // 🛡️ V520.21: V520 화자 태그 복원 - 플레이스홀더를 원래 [이름] 형식으로 되돌림
  v520Placeholders.forEach((speaker, idx) => {
    const placeholderPattern = new RegExp(
      `__V520_SPEAKER_${idx}__(["\u201C\u201D])`,
      "g",
    );
    result = result.replace(placeholderPattern, `[${speaker}] $1`);
  });

  return result;
};

// 📖 V520.18: 중앙 정수기 (Universal Sanitizer) - 모든 Markdown 출력은 이 컴포넌트를 통해야 함
// ReactMarkdown을 직접 호출하지 않고 이 컴포넌트를 통해 stripRoleLabelAndMetadata 필터 강제 적용
interface SanitizedMarkdownProps {
  children: string;
  remarkPlugins?: any[];
  components?: any;
  className?: string;
}
const SanitizedMarkdown = ({
  children,
  remarkPlugins,
  components,
  className,
}: SanitizedMarkdownProps) => {
  const sanitizedContent = stripRoleLabelAndMetadata(children);
  return (
    <ReactMarkdown
      remarkPlugins={remarkPlugins}
      components={components}
      className={className}
    >
      {sanitizedContent}
    </ReactMarkdown>
  );
};

interface WebNovelContentProps {
  content: string;
  speakerColor: string;
  narrationColor?: string; // V136.14: 지문 전용 색상
  isEditable?: boolean;
  messageId?: number;
  onContentChange?: (newContent: string) => void;
  onDialogueColorChange?: (color: string) => void;
  onNarrationColorChange?: (color: string) => void; // V136.14: 지문 색상 변경 콜백
  colorPalette?: string[];
}
const WebNovelContent = ({
  content,
  speakerColor,
  narrationColor,
  isEditable = false,
  messageId,
  onContentChange,
  onDialogueColorChange,
  onNarrationColorChange,
  colorPalette = [
    "#f472b6",
    "#60a5fa",
    "#4ade80",
    "#fbbf24",
    "#a78bfa",
    "#f87171",
    "#2dd4bf",
    "#e2e8f0",
  ],
}: WebNovelContentProps) => {
  // 📖 V136.1: [name::icon::role] 메타데이터 스트리핑
  // 🎬 V160.12: 공용 유틸리티 함수 사용 (역할 라벨만 제거, 일반 bold/italic 유지)
  let cleanedContent = stripRoleLabelAndMetadata(content);

  // V136.5: 전체를 감싸는 바깥 따옴표 제거 (LLM이 전체 텍스트를 따옴표로 감싸는 경우)
  // 예: "지문... "대사"" → 지문... "대사"
  if (
    (cleanedContent.startsWith('"') && cleanedContent.endsWith('"')) ||
    (cleanedContent.startsWith('"') && cleanedContent.endsWith('"'))
  ) {
    cleanedContent = cleanedContent.slice(1, -1).trim();
  }

  // 📖 V520.4: Visual Narrative 파싱 - [이름] 태그 숨김 + 화자별 색상
  // [이름] 태그는 화면에서 숨기고, 대사에 화자별 고유 색상 적용
  const segments: {
    type: "narration" | "dialogue";
    text: string;
    speaker?: string;
  }[] = [];

  // 🔥 V520.7: 간결한 [이름] "대사" 패턴만 지원 - 대괄호 + 단일 큰따옴표만 허용
  // 📖 V520.17: 곡선 따옴표("") 지원 추가 - LLM이 출력하는 Unicode 따옴표도 매칭
  // 🛡️ V520.21: 화자 이름은 30자 이하로 제한 - Scene 설명 [...] 과 구분
  // Unicode: " = \u201C (LEFT DOUBLE QUOTATION MARK), " = \u201D (RIGHT DOUBLE QUOTATION MARK)
  const hasVisualNarrative = /\[[^\]]{1,30}\]\s*["\u201C\u201D]/.test(
    cleanedContent,
  );

  if (hasVisualNarrative) {
    // 🔥 V520.7: Visual Narrative 모드 - [이름] 먼저 읽어 색상 할당, 그 후 [이름] 태그 숨김
    let lastIndex = 0;
    let currentSpeaker: string | undefined;

    // 🔥 V520.7: 단순화된 정규식 - [화자] + "대사" (직선/곡선 따옴표 모두 지원)
    // 📖 V520.17: ["\u201C\u201D] 시작, [^"\u201C\u201D\n]+ 내용 (줄바꿈 제외), ["\u201C\u201D] 종료
    // 🛡️ V520.21: 화자 이름 30자 제한으로 Scene 설명과 구분
    const dialoguePattern =
      /\[([^\]]{1,30})\]\s*["\u201C\u201D]([^"\u201C\u201D\n]+)["\u201C\u201D]/g;
    let match;

    while ((match = dialoguePattern.exec(cleanedContent)) !== null) {
      // 대사 앞의 지문 추가
      const narrationBefore = cleanedContent
        .slice(lastIndex, match.index)
        .trim();
      if (narrationBefore) {
        // 지문에서 [이름] 마커 제거
        const cleanNarration = narrationBefore
          .replace(/\s*\[[^\]]+\]\s*$/, "")
          .trim();
        if (cleanNarration) {
          segments.push({ type: "narration", text: cleanNarration });
        }
      }

      // 🔥 V520.7: 화자 추출 - [이름] (match[1])
      const extractedSpeaker = match[1];
      if (extractedSpeaker) {
        currentSpeaker = extractedSpeaker.trim();
      }

      // 🔥 V520.7: 대사 텍스트 추출 - "대사" (match[2])
      const dialogueContent = match[2];
      if (dialogueContent) {
        segments.push({
          type: "dialogue",
          text: `"${dialogueContent}"`,
          speaker: currentSpeaker,
        });
      }
      lastIndex = match.index + match[0].length;
    }

    // 마지막 대사 이후의 지문 추가
    const remainingNarration = cleanedContent.slice(lastIndex).trim();
    if (remainingNarration) {
      segments.push({ type: "narration", text: remainingNarration });
    }
  } else {
    // 기존 로직: 줄바꿈 문단 우선 + 따옴표 패턴 폴백
    const paragraphs = cleanedContent
      .split(/\n\n+/)
      .map((p) => p.trim())
      .filter((p) => p);

    if (paragraphs.length > 1) {
      paragraphs.forEach((paragraph) => {
        // 📖 V520.17: Unicode 곡선 따옴표 지원
        const isDialogue = /^["\u201C\u201D].*["\u201C\u201D]$|^「.*」$/.test(
          paragraph.trim(),
        );
        segments.push({
          type: isDialogue ? "dialogue" : "narration",
          text: paragraph,
        });
      });
    } else {
      // 📖 V520.17: Unicode 곡선 따옴표 지원
      const dialoguePattern =
        /["\u201C\u201D]([^"\u201C\u201D]+)["\u201C\u201D]|「([^」]+)」/g;
      let lastIndex = 0;
      let match;

      while ((match = dialoguePattern.exec(cleanedContent)) !== null) {
        const narrationBefore = cleanedContent
          .slice(lastIndex, match.index)
          .trim();
        if (narrationBefore) {
          segments.push({ type: "narration", text: narrationBefore });
        }
        segments.push({ type: "dialogue", text: match[0] });
        lastIndex = match.index + match[0].length;
      }

      const remainingNarration = cleanedContent.slice(lastIndex).trim();
      if (remainingNarration) {
        segments.push({ type: "narration", text: remainingNarration });
      }
    }
  }

  // 대사가 없으면 전체를 지문으로 처리
  if (segments.length === 0) {
    segments.push({ type: "narration", text: cleanedContent });
  }

  // 📖 V136.13: 편집 모드 - 각 세그먼트별로 개별 편집 가능
  // 📖 V155.0: 화자별 대사 색상 차별화 (편집 모드에서도 적용)
  // 대사에는 색상 피커 표시, 지문에는 표시하지 않음
  if (isEditable) {
    // V520.1: Visual Narrative speaker 우선, 없으면 지문에서 추출
    // 🛡️ V541.7: 화자 감지는 바로 다음 대사에만 적용, 그 후 인덱스 기반 색상 사용
    let editCurrentSpeaker: string | null = null;
    let editDialogueIndex = 0;
    const editSegmentsWithSpeaker = segments.map((segment) => {
      if (segment.type === "narration") {
        const detectedSpeaker = extractSpeakerFromNarration(segment.text);
        if (detectedSpeaker) {
          editCurrentSpeaker = detectedSpeaker;
        }
        return { ...segment, speaker: null, dialogueIdx: -1 };
      } else {
        const thisDialogueIdx = editDialogueIndex;
        editDialogueIndex++;
        // V520.1: Visual Narrative에서 파싱된 speaker를 우선 사용
        const resolvedSpeaker = segment.speaker || editCurrentSpeaker;
        // 🛡️ V541.7: 대사 처리 후 화자 초기화 - 다음 대사는 새로 감지하거나 인덱스 기반 색상 사용
        editCurrentSpeaker = null;
        return {
          ...segment,
          speaker: resolvedSpeaker,
          dialogueIdx: thisDialogueIdx,
        };
      }
    });

    return (
      <div className="space-y-2">
        {editSegmentsWithSpeaker.map((segment, idx) => {
          if (segment.type === "dialogue") {
            // V155.0: 화자별 대사 색상 차별화 - 우선순위 시스템 (편집 모드)
            // 1순위: 사용자가 수동 설정한 speakerColor
            // 2순위: 화자 감지 성공 시 해당 화자의 고유 색상
            // 3순위: 화자 감지 실패 시 대사 인덱스 기반 색상 순환
            let editDialogueColor: string;
            if (
              speakerColor &&
              speakerColor !== "#e2e8f0" &&
              speakerColor !== "rgb(226, 232, 240)"
            ) {
              editDialogueColor = speakerColor;
            } else if (segment.speaker) {
              editDialogueColor = getDialogueSpeakerColor(segment.speaker);
            } else {
              editDialogueColor =
                DIALOGUE_SPEAKER_COLORS[
                  segment.dialogueIdx % DIALOGUE_SPEAKER_COLORS.length
                ];
            }
            // 대사: 색상 피커 + 편집 가능
            return (
              <div key={idx} className="relative group">
                {/* 대사 색상 피커 - 호버 시 표시 */}
                <div className="absolute -top-7 left-0 hidden group-focus-within:flex gap-1 z-10 bg-slate-900/90 rounded-lg px-2 py-1 shadow-lg">
                  {colorPalette.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault(); // blur 방지
                        onDialogueColorChange?.(color);
                      }}
                      className={`w-4 h-4 rounded-full border-2 transition-all ${
                        editDialogueColor === color
                          ? "border-white scale-110"
                          : "border-transparent hover:border-slate-400"
                      }`}
                      style={{ backgroundColor: color }}
                      data-testid={`inline-color-${messageId}-${idx}-${color}`}
                    />
                  ))}
                </div>
                <div
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={(e) => {
                    const newText = e.currentTarget.textContent || "";
                    // 전체 content 재구성
                    const newSegments = [...segments];
                    newSegments[idx] = { ...segment, text: newText };
                    const newContent = newSegments
                      .map((s) => s.text)
                      .join("\n\n");
                    onContentChange?.(newContent);
                  }}
                  className={`${NOVEL_STYLE.webNovelDialogue} ${NOVEL_STYLE.editable}`}
                  style={{ color: editDialogueColor }}
                  data-testid={`editable-dialogue-${messageId}-${idx}`}
                >
                  {segment.text}
                </div>
              </div>
            );
          } else {
            // 📖 V136.14: 지문 - 별도 색상 피커 + 독립 색상 관리
            const currentNarrationColor = narrationColor || "#cbd5e1"; // 기본값: slate-300
            return (
              <div key={idx} className="relative group">
                {/* 지문 색상 피커 - 호버 시 표시 */}
                <div className="absolute -top-7 left-0 hidden group-focus-within:flex gap-1 z-10 bg-slate-900/90 rounded-lg px-2 py-1 shadow-lg">
                  {colorPalette.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault(); // blur 방지
                        onNarrationColorChange?.(color); // V136.14: 지문 전용 콜백
                      }}
                      className={`w-4 h-4 rounded-full border-2 transition-all ${
                        currentNarrationColor === color
                          ? "border-white scale-110"
                          : "border-transparent hover:border-slate-400"
                      }`}
                      style={{ backgroundColor: color }}
                      data-testid={`inline-color-narration-${messageId}-${idx}-${color}`}
                    />
                  ))}
                </div>
                <div
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={(e) => {
                    const newText = e.currentTarget.textContent || "";
                    // 전체 content 재구성
                    const newSegments = [...segments];
                    newSegments[idx] = { ...segment, text: newText };
                    const newContent = newSegments
                      .map((s) => s.text)
                      .join("\n\n");
                    onContentChange?.(newContent);
                  }}
                  className={`${NOVEL_STYLE.webNovelNarration} ${NOVEL_STYLE.editable}`}
                  style={{ color: currentNarrationColor }} // V136.14: 지문 색상 적용
                  data-testid={`editable-narration-${messageId}-${idx}`}
                >
                  {segment.text}
                </div>
              </div>
            );
          }
        })}
      </div>
    );
  }

  // 일반 모드 렌더링
  // 📖 V136.14: 지문에도 색상 적용
  // 📖 V155.0: 화자별 대사 색상 차별화 - 이중 전략
  // 전략 1: 서술문에서 화자 감지 → 해당 화자 색상 적용
  // 전략 2: 화자 감지 실패 시 대사 인덱스 기반 색상 순환 (각 대사마다 다른 색상)
  const currentNarrationColor = narrationColor || "#cbd5e1"; // 기본값: slate-300

  // V520.1: Visual Narrative speaker 우선, 없으면 서술문에서 감지
  // 🛡️ V541.7: 화자 감지는 바로 다음 대사에만 적용, 그 후 인덱스 기반 색상 사용
  let currentSpeaker: string | null = null;
  let dialogueIndex = 0;
  const segmentsWithSpeaker = segments.map((segment) => {
    if (segment.type === "narration") {
      // 서술문에서 화자 감지
      const detectedSpeaker = extractSpeakerFromNarration(segment.text);
      if (detectedSpeaker) {
        currentSpeaker = detectedSpeaker;
      }
      return { ...segment, speaker: null, dialogueIdx: -1 };
    } else {
      // 대사: Visual Narrative speaker 우선, 없으면 감지된 화자 사용
      const thisDialogueIdx = dialogueIndex;
      dialogueIndex++;
      const resolvedSpeaker = segment.speaker || currentSpeaker;
      // 🛡️ V541.7: 대사 처리 후 화자 초기화 - 다음 대사는 새로 감지하거나 인덱스 기반 색상 사용
      currentSpeaker = null;
      return {
        ...segment,
        speaker: resolvedSpeaker,
        dialogueIdx: thisDialogueIdx,
      };
    }
  });

  return (
    <div className="space-y-2">
      {segmentsWithSpeaker.map((segment, idx) => {
        if (segment.type === "dialogue") {
          // 🔥 V520.7: 화자별 대사 색상 차별화 - 화자 우선 정책
          // 1순위: 화자 감지 성공 시 해당 화자의 고유 HSLA 색상 (핵심!)
          // 2순위: 화자 감지 실패 시 대사 인덱스 기반 색상 순환
          // 3순위: 폴백으로 기본 speakerColor 사용
          let dialogueColor: string;
          if (segment.speaker) {
            // 🔥 V520.7: 화자 감지 성공 시 항상 해당 화자의 고유 HSLA 색상 사용
            dialogueColor = getDialogueSpeakerColor(segment.speaker);
          } else {
            // 화자 감지 실패: 대사 인덱스 기반 색상 순환
            dialogueColor =
              DIALOGUE_SPEAKER_COLORS[
                segment.dialogueIdx % DIALOGUE_SPEAKER_COLORS.length
              ];
          }
          return (
            <div
              key={idx}
              className={NOVEL_STYLE.webNovelDialogue}
              style={{ color: dialogueColor }}
            >
              {segment.text}
            </div>
          );
        } else {
          return (
            <div
              key={idx}
              className={NOVEL_STYLE.webNovelNarration}
              style={{ color: currentNarrationColor }} // V136.14: 지문 색상 적용
            >
              {segment.text}
            </div>
          );
        }
      })}
    </div>
  );
};

const getScenarioPastelColor = (characterName: string) => {
  if (scenarioPastelColorCache[characterName]) {
    return scenarioPastelColorCache[characterName];
  }
  const color =
    SCENARIO_PASTEL_COLORS[
      scenarioPastelColorIndex % SCENARIO_PASTEL_COLORS.length
    ];
  scenarioPastelColorCache[characterName] = color;
  scenarioPastelColorIndex++;
  return color;
};

const characterColorCache: Record<string, (typeof CHARACTER_COLORS)[0]> = {};
let colorIndex = 0;

const getCharacterColor = (characterName: string) => {
  if (characterColorCache[characterName]) {
    return characterColorCache[characterName];
  }
  const color = CHARACTER_COLORS[colorIndex % CHARACTER_COLORS.length];
  characterColorCache[characterName] = color;
  colorIndex++;
  return color;
};

// 🎭 캐릭터 이름 파싱: 아바타 표시용 이름과 역할 추출
// 예: "쿠팡 관계자 (관계자)" → { displayName: "쿠팡", role: "관계자" }
// 예: "박상혁 (더불어민주당 의원)" → { displayName: "박상혁", role: "더불어민주당 의원" }
// 예: "Jester" → { displayName: "Jester", role: "" }
const parseCharacterForAvatar = (
  fullName: string,
): { displayName: string; role: string } => {
  // 🎯 Stage 4: streamParser 함수 사용
  const cleanedFullName = cleanAgentName(fullName);

  // 괄호 안의 역할 추출
  const roleMatch = cleanedFullName.match(/\(([^)]+)\)/);
  const role = roleMatch ? roleMatch[1] : "";

  // 괄호 제거한 이름
  const nameWithoutRole = cleanedFullName
    .replace(/\s*\([^)]+\)\s*/g, "")
    .trim();

  // 한글 이름인지 확인 (한글이 포함되어 있으면)
  const isKorean = /[\uAC00-\uD7AF]/.test(nameWithoutRole);

  // 🎯 V80.6: 관점 목록과 말풍선 이름 완전 일치
  // 모든 이름(한글/영문)을 자르지 않고 전체 표시
  // "표트르 톨스토이" → "표트르 톨스토이", "안나레나 배어복" → "안나레나 배어복"
  return { displayName: nameWithoutRole, role };
};

// 📚 Perplexity 스타일 인라인 인용 컴포넌트
// URL에서 도메인 이름 추출 (예: https://www.hani.co.kr/... → 한겨레)
const extractDomainName = (url: string): string => {
  try {
    const hostname = new URL(url).hostname.replace("www.", "");
    // 한국 뉴스 도메인 매핑
    const domainMap: Record<string, string> = {
      "hani.co.kr": "한겨레",
      "chosun.com": "조선일보",
      "donga.com": "동아일보",
      "joongang.co.kr": "중앙일보",
      "khan.co.kr": "경향신문",
      "yna.co.kr": "연합뉴스",
      "yonhapnews.co.kr": "연합뉴스",
      "news.sbs.co.kr": "SBS",
      "news.kbs.co.kr": "KBS",
      "imnews.imbc.com": "MBC",
      "news.jtbc.co.kr": "JTBC",
      "newsis.com": "뉴시스",
      "news1.kr": "뉴스1",
      "mk.co.kr": "매일경제",
      "hankyung.com": "한국경제",
      "sedaily.com": "서울경제",
      "mt.co.kr": "머니투데이",
      "edaily.co.kr": "이데일리",
      "biz.chosun.com": "조선비즈",
      "nocutnews.co.kr": "CBS노컷",
      "hankookilbo.com": "한국일보",
      "sisain.co.kr": "시사인",
      "ohmynews.com": "오마이뉴스",
      "mediatoday.co.kr": "미디어오늘",
      "pressian.com": "프레시안",
    };
    return domainMap[hostname] || hostname.split(".")[0];
  } catch {
    return "출처";
  }
};

// 🎯 V57.0 GATE 3.4: React children에서 [n] 패턴을 CitationBadge로 변환
// 🔧 V57.0: fullCatalog만 사용, 인덱스 폴백 완전 제거
// [n]은 fullCatalog의 id를 의미하며, fullCatalog.find(s => s.id === n)으로만 조회
const transformChildrenWithCitations = (
  children: ReactNode,
  fullCatalog: Array<{
    id: number;
    title: string;
    url: string;
    snippet?: string;
  }>,
): ReactNode => {
  if (!children) return children;

  return Children.map(children, (child, childIndex) => {
    if (typeof child === "string") {
      const citationPattern = /\[(\d+)\]/g;
      const parts: (string | JSX.Element)[] = [];
      let lastIndex = 0;
      let match;

      while ((match = citationPattern.exec(child)) !== null) {
        if (match.index > lastIndex) {
          parts.push(child.slice(lastIndex, match.index));
        }

        const citationNumber = parseInt(match[1], 10);

        // 🎯 V57.0 GATE 3.4: fullCatalog ID 기반 lookup만 사용 (인덱스 폴백 제거)
        const matchedSource = fullCatalog.find((s) => s.id === citationNumber);

        if (matchedSource) {
          parts.push(
            <CitationBadge
              key={`cite-${childIndex}-${match.index}`}
              number={citationNumber}
              chunk={matchedSource as SourceChunk}
            />,
          );
        } else {
          // 🎯 V67.0: 인덱스 기반 폴백 - fullCatalog 순서로 검색 (ID 불일치 시)
          const fallbackSource = fullCatalog[citationNumber - 1]; // 1-based index

          if (fallbackSource) {
            // 인덱스 기반 폴백 성공 - 클릭 가능한 동그라미 배지
            parts.push(
              <CitationBadge
                key={`cite-fallback-${childIndex}-${match.index}`}
                number={citationNumber}
                chunk={fallbackSource as SourceChunk}
              />,
            );
          } else {
            // 🎯 V67.0: 검색 기반 폴백 - 구글 검색 링크로 동그라미 배지 생성
            console.warn(
              `[⚠️ V67.0] Citation [${citationNumber}] not found, using search fallback`,
            );
            const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(`citation ${citationNumber}`)}`;
            parts.push(
              <Popover key={`cite-search-${childIndex}-${match.index}`}>
                <PopoverTrigger asChild>
                  <button
                    className="inline-flex items-center justify-center w-4 h-4 text-[9px] font-normal rounded-full transition-colors ml-0.5 align-super cursor-pointer bg-blue-600/50 text-blue-300 hover:bg-blue-500/60"
                    data-testid={`citation-fallback-${citationNumber}`}
                    title={`Citation ${citationNumber}`}
                  >
                    {citationNumber}
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-64 p-2 bg-slate-900 border-slate-700">
                  <p className="text-xs text-slate-400">
                    인용 #{citationNumber}
                  </p>
                  <a
                    href={searchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-blue-400 hover:underline flex items-center gap-1 mt-1"
                  >
                    <ExternalLink className="w-3 h-3" />
                    관련 자료 검색
                  </a>
                </PopoverContent>
              </Popover>,
            );
          }
        }

        lastIndex = match.index + match[0].length;
      }

      if (lastIndex < child.length) {
        parts.push(child.slice(lastIndex));
      }

      return parts.length > 0 ? <>{parts}</> : child;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if (isValidElement(child) && (child.props as any).children) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return cloneElement(child as any, {
        ...child.props,
        children: transformChildrenWithCitations(
          (child.props as any).children,
          fullCatalog,
        ),
      });
    }

    return child;
  });
};

// 🎯 V57.5: 링크 상태에 따른 폴백 검색 URL 생성
const createFallbackSearchUrl = (url: string, title: string): string => {
  try {
    const domain = new URL(url).hostname
      .replace(/^www\./, "")
      .replace(/^m\./, "");
    return `https://www.google.com/search?q=site:${domain}+${encodeURIComponent(title)}`;
  } catch {
    return `https://www.google.com/search?q=${encodeURIComponent(title)}`;
  }
};

// 인용 번호 뱃지 컴포넌트
interface CitationBadgeProps {
  number: number;
  chunk: SourceChunk & { linkStatus?: string };
}

const CitationBadge = ({ number, chunk }: CitationBadgeProps) => {
  const [open, setOpen] = useState(false);
  const sourceName = extractDomainName(chunk.url);

  // 🎯 V57.5: 링크 상태 확인 (section 또는 redirected-to-section인 경우 폴백 버튼 표시)
  const isBadLink =
    chunk.linkStatus === "section" ||
    chunk.linkStatus === "redirected-to-section";
  const fallbackSearchUrl = isBadLink
    ? createFallbackSearchUrl(chunk.url, chunk.title)
    : null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className={`inline-flex items-center justify-center w-4 h-4 text-[9px] font-normal rounded-sm transition-colors ml-0.5 align-super cursor-pointer ${
            isBadLink
              ? "bg-amber-700/50 dark:bg-amber-700/40 text-amber-400 hover:bg-amber-600/60"
              : "bg-slate-700/50 dark:bg-slate-700/40 text-slate-400 dark:text-slate-500 hover:bg-slate-600/60 dark:hover:bg-slate-600/50 hover:text-slate-300"
          }`}
          data-testid={`citation-badge-${number}`}
        >
          {number}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0 shadow-lg" side="top" sideOffset={5}>
        <a
          href={chunk.url}
          target="_blank"
          rel="noopener noreferrer"
          className="block p-3 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors rounded-t-lg"
          onClick={() => setOpen(false)}
          data-testid={`citation-link-${number}`}
        >
          <div className="flex items-start gap-2">
            <div
              className={`flex-shrink-0 w-6 h-6 rounded flex items-center justify-center ${
                isBadLink
                  ? "bg-amber-100 dark:bg-amber-900/30"
                  : "bg-blue-100 dark:bg-blue-900/30"
              }`}
            >
              <Link2
                className={`w-3 h-3 ${isBadLink ? "text-amber-600 dark:text-amber-400" : "text-blue-600 dark:text-blue-400"}`}
              />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-1">
                <span
                  className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                    isBadLink
                      ? "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20"
                      : "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20"
                  }`}
                >
                  {sourceName}
                </span>
                <ExternalLink className="w-3 h-3 text-gray-400" />
              </div>
              <p className="text-sm font-medium text-gray-900 dark:text-gray-100 line-clamp-2 leading-snug">
                {chunk.title}
              </p>
              {chunk.snippet && (
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
                  {chunk.snippet}
                </p>
              )}
            </div>
          </div>
        </a>

        {/* 🎯 V57.5: 링크 상태가 불량인 경우 폴백 버튼 표시 */}
        {isBadLink && fallbackSearchUrl && (
          <div className="border-t border-gray-200 dark:border-gray-700 p-2">
            <p className="text-[10px] text-amber-600 dark:text-amber-400 mb-1.5 px-1">
              ⚠️ 링크가 섹션 페이지로 연결될 수 있습니다
            </p>
            <a
              href={fallbackSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 w-full px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded transition-colors"
              onClick={() => setOpen(false)}
              data-testid={`citation-fallback-${number}`}
            >
              <Search className="w-3 h-3" />
              제목으로 다시 찾기
            </a>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};

// 🎯 Step 74: AI 추론 배지 컴포넌트
// Translations for InferredBadge
const INFERRED_TRANSLATIONS: Record<
  string,
  {
    aiInference: string;
    aiInferenceStatement: string;
    aiInferenceDescription: string;
  }
> = {
  ko: {
    aiInference: "AI 추론",
    aiInferenceStatement: "AI 추론 발언",
    aiInferenceDescription:
      "실제 발언이 아닙니다. 인물의 데이터와 성향을 분석하여 AI가 재구성한 답변입니다.",
  },
  en: {
    aiInference: "AI Inference",
    aiInferenceStatement: "AI-Inferred Statement",
    aiInferenceDescription:
      "This is not an actual statement. It is a reconstructed response based on AI analysis of the person's data and tendencies.",
  },
  ja: {
    aiInference: "AI推論",
    aiInferenceStatement: "AI推論発言",
    aiInferenceDescription:
      "実際の発言ではありません。人物のデータと傾向を分析してAIが再構成した回答です。",
  },
  zh: {
    aiInference: "AI推断",
    aiInferenceStatement: "AI推断发言",
    aiInferenceDescription:
      "这不是实际发言。这是基于AI分析人物数据和倾向重构的回答。",
  },
};

const getInferredTranslations = (languageCode: string) => {
  return INFERRED_TRANSLATIONS[languageCode] || INFERRED_TRANSLATIONS["en"];
};

// 🎯 V86.0: AI 추론 근거 참조 타입 (서버에서 주입)
interface TurnReference {
  id: number;
  title: string;
  url: string;
  source?: string;
}

interface InferredBadgeProps {
  onShowDisclaimer: () => void;
  languageCode?: string;
  sources?: SourceChunk[]; // 🔧 AI 추론에 사용된 검색 소스
  referenceSources?: number[]; // 🎯 V10.3: 해당 추론에 참조된 소스 번호 [1,3,5]
  references?: TurnReference[]; // 🎯 V86.0: 서버에서 주입된 AI 추론 근거
}

// 도메인명 추출 헬퍼
const extractDomain = (url: string): string => {
  try {
    const hostname = new URL(url).hostname;
    return hostname.replace(/^www\./, "");
  } catch {
    return url.substring(0, 30);
  }
};

const InferredBadge = ({
  onShowDisclaimer,
  languageCode = "en",
  sources = [],
  referenceSources = [],
  references = [],
}: InferredBadgeProps) => {
  const [showTooltip, setShowTooltip] = useState(false);
  const it = getInferredTranslations(languageCode);

  // 소스 라벨 (다국어)
  const sourceLabel =
    languageCode === "ko"
      ? "참고 자료"
      : languageCode === "ja"
        ? "参考資料"
        : languageCode === "zh"
          ? "参考资料"
          : "Sources";

  // 🎯 V86.0: 근거 자료 라벨 (다국어)
  const evidenceLabel =
    languageCode === "ko"
      ? "AI 추론 근거"
      : languageCode === "ja"
        ? "AI推論の根拠"
        : languageCode === "zh"
          ? "AI推断依据"
          : "Evidence";

  // 🎯 V10.3: 참조 소스 표시 텍스트
  const hasReferenceSources = referenceSources && referenceSources.length > 0;
  const referenceText = hasReferenceSources
    ? `[${referenceSources.join(",")}]`
    : "";

  // 🎯 V86.0: 서버에서 주입된 references 우선 사용
  const hasReferences = references && references.length > 0;

  return (
    <Popover open={showTooltip} onOpenChange={setShowTooltip}>
      <PopoverTrigger asChild>
        <button
          className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium bg-slate-600/40 dark:bg-slate-600/30 text-slate-400 dark:text-slate-500 rounded hover:bg-slate-500/50 dark:hover:bg-slate-500/40 hover:text-slate-300 transition-colors cursor-pointer"
          data-testid="inferred-badge"
          onClick={(e) => {
            e.stopPropagation();
            setShowTooltip(!showTooltip);
          }}
        >
          <Sparkles className="w-3 h-3" />
          {it.aiInference}
          {/* 🎯 V10.3: 참조 소스 번호 표시 */}
          {hasReferenceSources && (
            <span className="text-cyan-400 font-mono text-[9px]">
              {referenceText}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-80 p-3 shadow-lg bg-slate-800 border-slate-700"
        side="top"
        sideOffset={5}
      >
        <div className="space-y-3">
          {/* AI 추론 설명 */}
          <div className="flex items-start gap-2">
            <div className="flex-shrink-0 w-6 h-6 bg-amber-500/20 rounded flex items-center justify-center">
              <Sparkles className="w-3 h-3 text-amber-400" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-medium text-slate-200 mb-1">
                {it.aiInferenceStatement}
              </p>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {it.aiInferenceDescription}
              </p>
            </div>
          </div>

          {/* 🎯 V86.0: AI 추론 근거 목록 (서버에서 주입된 references 우선) */}
          {hasReferences && (
            <div className="border-t border-slate-700 pt-2">
              <p className="text-[10px] font-medium text-cyan-400 uppercase tracking-wide mb-2">
                🔗 {evidenceLabel} ({references.length})
              </p>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {references.slice(0, 5).map((ref, idx) => (
                  <a
                    key={`ref-${ref.id}-${idx}`}
                    href={ref.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-2 bg-slate-700/50 rounded hover:bg-slate-700 transition-colors group"
                    data-testid={`reference-source-${idx}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-start gap-2">
                      <span className="flex-shrink-0 w-5 h-5 bg-cyan-500/20 rounded text-[10px] font-medium text-cyan-400 flex items-center justify-center">
                        [{idx + 1}]
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-medium text-slate-200 truncate group-hover:text-cyan-300 transition-colors">
                          {ref.title}
                        </p>
                        <p className="text-[10px] text-slate-500 truncate">
                          {ref.source || extractDomain(ref.url)}
                        </p>
                      </div>
                      <ExternalLink className="w-3 h-3 text-slate-500 group-hover:text-cyan-400 flex-shrink-0" />
                    </div>
                  </a>
                ))}
              </div>
              {references.length > 5 && (
                <p className="text-[10px] text-slate-500 text-center mt-1">
                  +{references.length - 5} more
                </p>
              )}
            </div>
          )}

          {/* 🔧 참고 자료 목록 (fallback - references가 없을 때만) */}
          {!hasReferences && sources.length > 0 && (
            <div className="border-t border-slate-700 pt-2">
              <p className="text-[10px] font-medium text-slate-500 uppercase tracking-wide mb-2">
                📚 {sourceLabel} ({sources.length})
              </p>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {sources.slice(0, 5).map((source, idx) => (
                  <a
                    key={`inferred-source-${idx}`}
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-2 bg-slate-700/50 rounded hover:bg-slate-700 transition-colors group"
                    data-testid={`inferred-source-${idx}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-start gap-2">
                      <span className="flex-shrink-0 w-4 h-4 bg-cyan-500/20 rounded text-[10px] font-medium text-cyan-400 flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-medium text-slate-200 truncate group-hover:text-cyan-300 transition-colors">
                          {source.title || extractDomain(source.url)}
                        </p>
                        <p className="text-[10px] text-slate-500 truncate">
                          {extractDomain(source.url)}
                        </p>
                        {source.snippet && (
                          <p className="text-[10px] text-slate-400 line-clamp-2 mt-0.5">
                            {source.snippet.substring(0, 100)}...
                          </p>
                        )}
                      </div>
                      <ExternalLink className="w-3 h-3 text-slate-500 group-hover:text-cyan-400 flex-shrink-0" />
                    </div>
                  </a>
                ))}
              </div>
              {sources.length > 5 && (
                <p className="text-[10px] text-slate-500 text-center mt-1">
                  +{sources.length - 5} more
                </p>
              )}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};

// 메시지 내용에 인용 번호를 삽입하는 컴포넌트 (Perplexity 스타일)
// 마크다운을 한 번만 렌더링하고, 내용 끝에 인용 배지들을 인라인으로 추가
interface CitationContentProps {
  content: string;
  sources?: MessageSources;
  metadata?: TurnMetadata; // 🎯 Step 74: Grounded vs Inferred
  languageCode?: string;
  conversationSources?: SourceChunk[]; // 🔧 대화 전체에서 사용된 검색 결과 (AI 추론 배지용)
  likeButton?: React.ReactNode; // 🎯 Step 216: 번호 배지 행의 오른쪽에 배치할 하트 버튼
  isLastChunk?: boolean; // 🎯 Step 218: 마지막 청크일 때만 배지 영역 표시
  fullCatalog?: Array<{
    id: number;
    title: string;
    url: string;
    snippet?: string;
  }>; // 🎯 V57.0 GATE 3.4: citation lookup용 (필수)
  references?: TurnReference[]; // 🎯 V86.0: 서버에서 주입된 AI 추론 근거
  hideReactionsAndCitations?: boolean; // 🎬 V128.0: 시나리오 모드에서 citation/heart/divider 숨김
}

const CitationContent = ({
  content,
  sources,
  metadata,
  languageCode = "en",
  conversationSources = [],
  likeButton,
  isLastChunk = true,
  fullCatalog = [],
  references = [],
  hideReactionsAndCitations = false,
}: CitationContentProps) => {
  const { toast } = useToast();
  const it = getInferredTranslations(languageCode);

  // 단순화: sources 배열 정규화 (🎯 V50.0: conversationSources fallback 추가)
  const sourcesList: SourceChunk[] = (() => {
    if (sources) {
      if (Array.isArray(sources) && sources.length > 0) return sources;
      if (
        sources.chunks &&
        Array.isArray(sources.chunks) &&
        sources.chunks.length > 0
      )
        return sources.chunks;
    }
    // 🎯 V50.0: message.sources가 없으면 대화 전체의 sources 사용 (fallback)
    if (conversationSources && conversationSources.length > 0)
      return conversationSources;
    return [];
  })();

  const handleShowDisclaimer = () => {
    toast({
      title: it.aiInferenceStatement,
      description: it.aiInferenceDescription,
      duration: 5000,
    });
  };

  // 🎯 Step 74: metadata.type에 따른 분기 렌더링
  // 🔧 Step 104 Fix: metadata가 없고 sources도 없으면 AI 추론으로 간주
  // 🎯 V59.1: metadata.type === 'inferred'면 sourcesList와 관계없이 AI 추론 배지 표시
  const isInferred =
    metadata?.type === "inferred" || (!metadata && sourcesList.length === 0);
  const isGrounded =
    metadata?.type === "grounded" ||
    (!metadata && !isInferred && sourcesList.length > 0);

  // 🔧 AI 추론 배지에 보여줄 소스: 현재 메시지의 소스 또는 대화 전체의 소스
  const inferredSources =
    sourcesList.length > 0 ? sourcesList : conversationSources;

  // 🎯 V57.0 GATE 3.4: 마크다운 렌더링 후 [n] 인용을 인라인 클릭 가능한 뱃지로 변환
  // fullCatalog만 사용하여 citation lookup (인덱스 폴백 제거)
  const citationComponents = useMemo(() => {
    // 🎯 V57.0: fullCatalog가 없으면 sourcesList를 임시 catalog로 변환
    const catalogForLookup =
      fullCatalog.length > 0
        ? fullCatalog
        : sourcesList.map((s, i) => ({
            id: (s as any).id ?? i + 1,
            title: s.title,
            url: s.url,
            snippet: s.snippet,
          }));

    if (catalogForLookup.length === 0) {
      return {}; // 소스가 없으면 기본 렌더링
    }

    // 모든 인라인 텍스트 컨테이너에 인용 변환 적용
    const createCitationWrapper = (Tag: keyof JSX.IntrinsicElements) => {
      return ({
        children,
        ...props
      }: {
        children?: ReactNode;
        [key: string]: unknown;
      }) => {
        const Component = Tag as keyof JSX.IntrinsicElements;
        return (
          <Component {...(props as object)}>
            {transformChildrenWithCitations(children, catalogForLookup)}
          </Component>
        );
      };
    };

    return {
      p: createCitationWrapper("p"),
      li: createCitationWrapper("li"),
      h1: createCitationWrapper("h1"),
      h2: createCitationWrapper("h2"),
      h3: createCitationWrapper("h3"),
      h4: createCitationWrapper("h4"),
      h5: createCitationWrapper("h5"),
      h6: createCitationWrapper("h6"),
      blockquote: createCitationWrapper("blockquote"),
      td: createCitationWrapper("td"),
      th: createCitationWrapper("th"),
      strong: createCitationWrapper("strong"),
      em: createCitationWrapper("em"),
    };
  }, [fullCatalog, sourcesList]);

  // 🎬 V128.0 → V154.0: 시나리오 모드에서도 괄호 내용은 일반 텍스트와 동일하게 표시
  // 📖 V520.18: 중앙 정수기 적용 - 모든 메시지 콘텐츠에 stripRoleLabelAndMetadata 필터 강제
  const processedContent = stripRoleLabelAndMetadata(content);

  return (
    <div
      className={`prose prose-sm max-w-none dark:prose-invert leading-relaxed [&_strong]:text-inherit [&_b]:text-inherit [&_em]:text-inherit`}
    >
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={
          hideReactionsAndCitations ? {} : (citationComponents as any)
        }
        allowedElements={hideReactionsAndCitations ? undefined : undefined}
      >
        {processedContent}
      </ReactMarkdown>

      {/* 🎬 V128.0: 시나리오 모드에서는 citation/reaction/divider 완전 숨김 */}
      {!hideReactionsAndCitations && (
        <>
          {/* 🎯 Step 74+216+218 + V56.0: Grounded (사실 기반) - 인용 번호 배지 + 하트 버튼 같은 행 (마지막 청크만) */}
          {/* 🔧 V56.0: id 기반 표시 - chunk.id가 있으면 사용, 없으면 인덱스+1 폴백 */}
          {isLastChunk &&
            (isGrounded || (!metadata && sourcesList.length > 0)) &&
            sourcesList.length > 0 && (
              <div className="mt-3 pt-2 border-t border-gray-200 dark:border-gray-700">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex flex-wrap gap-1.5">
                    {sourcesList.map((chunk, idx) => (
                      <CitationBadge
                        key={`cite-${(chunk as any).id ?? idx}`}
                        number={(chunk as any).id ?? idx + 1}
                        chunk={chunk}
                      />
                    ))}
                  </div>
                  {likeButton}
                </div>
              </div>
            )}

          {/* 🎯 Step 74+216+218: Inferred (AI 추론) - "AI 추론" 배지 + 하트 버튼 같은 행 (마지막 청크만) */}
          {isLastChunk && isInferred && (
            <div className="mt-3 pt-2 border-t border-slate-700/50">
              <div className="flex items-center justify-between gap-2">
                <InferredBadge
                  onShowDisclaimer={handleShowDisclaimer}
                  languageCode={languageCode}
                  sources={inferredSources}
                  referenceSources={metadata?.referenceSources}
                  references={references}
                />
                {likeButton}
              </div>
            </div>
          )}

          {/* 🎯 Step 216+218: 소스 없는 경우에도 하트 버튼 표시 (마지막 청크만) */}
          {isLastChunk &&
            !isGrounded &&
            !isInferred &&
            sourcesList.length === 0 &&
            likeButton && (
              <div className="mt-2 flex justify-end">{likeButton}</div>
            )}
        </>
      )}
    </div>
  );
};

// ============================================================
// 📊 Step 107: Analytics Session Manager (Centralized Lifecycle)
// ============================================================

// Session Storage Keys
const VISITOR_ID_KEY = "summon_user_id";
const SESSION_ID_KEY = "summon_session_id";
const SESSION_START_KEY = "summon_session_start";
const SESSION_START_SENT_KEY = "summon_session_start_sent"; // Tracks if session_start was already sent

// Get or create visitor ID (persists in localStorage)
const getVisitorId = (): string => {
  let visitorId = localStorage.getItem(VISITOR_ID_KEY);
  if (!visitorId) {
    visitorId = "v_" + crypto.randomUUID();
    localStorage.setItem(VISITOR_ID_KEY, visitorId);
  }
  return visitorId;
};

// Get or create session (creates new if none exists)
const getOrCreateSession = (): string => {
  let sessionId = sessionStorage.getItem(SESSION_ID_KEY);
  if (!sessionId) {
    sessionId = "s_" + crypto.randomUUID();
    sessionStorage.setItem(SESSION_ID_KEY, sessionId);
    sessionStorage.setItem(SESSION_START_KEY, Date.now().toString());
    sessionStorage.removeItem(SESSION_START_SENT_KEY); // New session, not sent yet
  }
  return sessionId;
};

// Check if session_start was already sent this session
const isSessionStartSent = (): boolean => {
  return sessionStorage.getItem(SESSION_START_SENT_KEY) === "true";
};

// Mark session_start as sent
const markSessionStartSent = (): void => {
  sessionStorage.setItem(SESSION_START_SENT_KEY, "true");
};

// Clear entire session (call before session_end)
const clearSession = (): void => {
  sessionStorage.removeItem(SESSION_ID_KEY);
  sessionStorage.removeItem(SESSION_START_KEY);
  sessionStorage.removeItem(SESSION_START_SENT_KEY);
};

// 📊 Session end tracking - Module-level (persists across SPA navigation)
let sessionEndListenerRegistered = false;
const registerSessionEndListener = () => {
  if (sessionEndListenerRegistered || typeof window === "undefined") return;
  sessionEndListenerRegistered = true;

  window.addEventListener("beforeunload", () => {
    const sessionStart = sessionStorage.getItem(SESSION_START_KEY);
    const sessionId = sessionStorage.getItem(SESSION_ID_KEY);
    if (sessionStart && sessionId) {
      const durationSeconds = Math.floor(
        (Date.now() - parseInt(sessionStart)) / 1000,
      );
      if (durationSeconds > 0) {
        navigator.sendBeacon(
          "/api/summon/analytics/end-session",
          JSON.stringify({
            sessionId,
            durationSeconds,
          }),
        );
        // Clear session so new tab/refresh creates new session
        clearSession();
      }
    }
  });
};
// Register immediately at module load
registerSessionEndListener();

// Core analytics tracking function
const trackAnalyticsEvent = async (
  eventType: string,
  options?: {
    topic?: string;
    eventData?: any;
    country?: string;
    countryCode?: string;
    pageUrl?: string;
  },
) => {
  try {
    const visitorId = getVisitorId();
    const sessionId = getOrCreateSession();

    // session_start: Only send ONCE per session
    if (eventType === "session_start") {
      if (isSessionStartSent()) {
        return; // Already sent this session, skip
      }
      markSessionStartSent(); // Mark as sent before sending
    }

    await fetch("/api/summon/analytics/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        visitorId,
        sessionId,
        eventType,
        eventData: options?.eventData || null,
        topic: options?.topic || null,
        country: options?.country || null,
        countryCode: options?.countryCode || null,
        pageUrl: options?.pageUrl || window.location.pathname,
        deviceType: /Mobile|Android|iPhone/i.test(navigator.userAgent)
          ? "mobile"
          : "desktop",
        browser: navigator.userAgent.includes("Chrome")
          ? "Chrome"
          : navigator.userAgent.includes("Firefox")
            ? "Firefox"
            : navigator.userAgent.includes("Safari")
              ? "Safari"
              : "Other",
        os: navigator.platform,
        referrer: document.referrer || null,
      }),
    });
  } catch (error) {
    console.log("[📊 Analytics] Tracking failed (non-blocking):", error);
  }
};

export default function CallNAskUnified({
  embedCode,
  guestToken,
  agents,
  groupChatId: initialGroupChatId,
  onAgentsUpdate,
}: CallNAskUnifiedProps) {
  const { toast } = useToast();
  const { t, i18n } = useTranslation(["chat", "callnask"]);
  const queryClient = useQueryClient();

  // 🎭 V2.0: Anonymous Author System - 닉네임 관리
  const {
    nickname,
    hasNickname,
    setNickname,
    checkNicknameAvailable,
    isSettingNickname,
    isCheckingNickname,
  } = useSummonAuthor();
  const [showNicknameModal, setShowNicknameModal] = useState(false);
  const [nicknameInput, setNicknameInput] = useState("");
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [isCheckingAvailability, setIsCheckingAvailability] = useState(false);
  const [nicknameAvailable, setNicknameAvailable] = useState<boolean | null>(
    null,
  );

  // 📜 V530: Disclaimer Modal
  const [showDisclaimerModal, setShowDisclaimerModal] = useState(false);

  // 🎬 V541: Scene Limit Modal - 8씬 도달 시 강제 피날레 안내
  const [showSceneLimitModal, setShowSceneLimitModal] = useState(false);
  const sceneLimitWarningShownRef = useRef(false); // 5씬 경고 중복 방지

  // 🎬 V165.7: CallNAsk 전용 스크롤 잠금 - 채팅 인터페이스용 고정 레이아웃
  useEffect(() => {
    document.documentElement.classList.add("callnask-scroll-lock");
    return () => {
      document.documentElement.classList.remove("callnask-scroll-lock");
    };
  }, []);

  // 🎯 V67.0: SSE 연결 강제 - CallNAsk에서 Watch 브로드캐스트 수신
  // groupChatId가 있으면 forceConnect=true로 SSE 클라이언트 유지
  const [localGroupChatId, setLocalGroupChatId] = useState(initialGroupChatId);
  const groupChatId = localGroupChatId ?? initialGroupChatId;

  // SSE 연결 (forceConnect=true: 인증 없이도 /callnask 경로에서 연결)
  useSSE(false, undefined, window.location.pathname, groupChatId, true);

  // 🎯 Step 154: groupChatId ref (queryFn closure stale 방지)
  const groupChatIdRef = useRef(groupChatId);
  const prevGroupChatIdRef = useRef(groupChatId);

  // 🎯 V60.5: Watch Mode 이벤트 큐 (groupChatId 초기화 전 도착한 이벤트 상세 저장)
  // CustomEvent 객체 대신 detail만 저장하여 브라우저 재사용 문제 방지
  const watchModeEventQueueRef = useRef<
    Array<{ status: string; groupChatId: number; [key: string]: any }>
  >([]);
  useEffect(() => {
    // groupChatId 변경 시 추천 질문 리셋 (threaded room jump 등에서도 적용)
    if (prevGroupChatIdRef.current !== groupChatId) {
      const now = Date.now();
      const timeSinceReceived = now - suggestedQuestionsReceivedAtRef.current;
      const GRACE_PERIOD_MS = 3000; // 3초 grace period

      // 🎯 Step 160: 추천 질문이 방금 수신됐으면 (3초 이내) 초기화 스킵
      if (
        timeSinceReceived < GRACE_PERIOD_MS &&
        currentSuggestedQuestions.length > 0
      ) {
        console.log(
          `[🎯 Step 160] groupChatId changed: ${prevGroupChatIdRef.current} → ${groupChatId}, BUT skipping reset (questions received ${timeSinceReceived}ms ago)`,
        );
        prevGroupChatIdRef.current = groupChatId;
        // 질문 보존, sessionStorage도 새 groupChatId로 업데이트
        try {
          sessionStorage.setItem(
            `summon_suggested_questions_${embedCode}`,
            JSON.stringify({
              groupChatId,
              questions: currentSuggestedQuestions,
              receivedAt: now,
            }),
          );
        } catch (e) {
          /* ignore */
        }
      } else {
        console.log(
          `[🎯 FINAL] groupChatId changed: ${prevGroupChatIdRef.current} → ${groupChatId}, resetting suggested questions`,
        );
        prevGroupChatIdRef.current = groupChatId;
        setSuggestedQuestion(null);
        setCurrentSuggestedQuestions([]);
        // 🎯 Step 225: groupChatId 변경 시 objective summary도 초기화
        setObjectiveSummary(null);
        // 🎯 V10.1: groupChatId 변경 시 anchorTeaser도 초기화
        setAnchorTeaser(null);
        setSourcesCatalog([]);
        setIsSimulation(false);
        // sessionStorage도 정리
        try {
          sessionStorage.removeItem(`summon_suggested_questions_${embedCode}`);
        } catch (e) {
          /* ignore */
        }
      }
    }
    groupChatIdRef.current = groupChatId;

    // 🎯 SSE hook에 현재 활성 groupChatId 알림 (통합 모드 SSE 매칭용)
    if (groupChatId) {
      window.dispatchEvent(
        new CustomEvent("activeGroupChatChange", {
          detail: { groupChatId },
        }),
      );

      // 🎯 V60.5: 큐에 저장된 Watch Mode 이벤트 플러시 (FIFO 순서 유지)
      if (watchModeEventQueueRef.current.length > 0) {
        console.log(
          `[🎯 V60.5 QUEUE] Flushing ${watchModeEventQueueRef.current.length} queued Watch Mode events for groupChatId=${groupChatId}`,
        );
        const queuedDetails = [...watchModeEventQueueRef.current];
        watchModeEventQueueRef.current = [];

        // 일치하는 이벤트만 다시 dispatch (FIFO 순서 유지)
        queuedDetails.forEach((detail) => {
          const eventGroupChatId = Number(detail.groupChatId);
          if (eventGroupChatId === groupChatId) {
            console.log(
              `[🎯 V60.5 QUEUE] Re-dispatching queued event: ${detail.status}`,
            );
            window.dispatchEvent(
              new CustomEvent("groupChatStatus", { detail: { ...detail } }),
            );
          } else {
            console.log(
              `[🎯 V60.5 QUEUE] Discarding queued event (ID mismatch): ${eventGroupChatId} !== ${groupChatId}`,
            );
          }
        });
      }
    }
  }, [groupChatId]);
  // 🎯 Step 155: messages 처리 기록 ref (동일 메시지셋 재처리 방지)
  const lastProcessedMessagesRef = useRef<string>("");
  // 🎯 Step 155-B: snapshot 처리 완료 추적 (groupChatId별)
  const lastSnapshotRestoredRef = useRef<number | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<CountryCode>(() => {
    // 1. 저장된 국가가 있으면 우선 사용
    const saved = localStorage.getItem("summon_country");
    if (saved && ["kr", "us", "jp", "in", "cn", "eu"].includes(saved)) {
      return saved as CountryCode;
    }

    // 2. 브라우저 언어 기반 국가 감지
    const browserLang = navigator.language.toLowerCase();
    const langToCountry: Record<string, CountryCode> = {
      ko: "kr",
      "ko-kr": "kr",
      ja: "jp",
      "ja-jp": "jp",
      zh: "cn",
      "zh-cn": "cn",
      "zh-hans": "cn",
      "zh-tw": "cn",
      "zh-hk": "cn",
      hi: "in",
      "hi-in": "in",
      "en-in": "in",
      de: "eu",
      "de-de": "eu",
      "de-at": "eu",
      "de-ch": "eu",
      fr: "eu",
      "fr-fr": "eu",
      "fr-be": "eu",
      "fr-ch": "eu",
      es: "eu",
      "es-es": "eu",
      it: "eu",
      "it-it": "eu",
      nl: "eu",
      "nl-nl": "eu",
      "nl-be": "eu",
      pt: "eu",
      "pt-pt": "eu",
      pl: "eu",
      "pl-pl": "eu",
      "en-gb": "eu",
      "en-ie": "eu",
    };

    // 정확한 매칭 시도
    if (langToCountry[browserLang]) {
      return langToCountry[browserLang];
    }

    // 언어 코드만으로 매칭 시도 (예: 'ko-KR' -> 'ko')
    const langCode = browserLang.split("-")[0];
    if (langToCountry[langCode]) {
      return langToCountry[langCode];
    }

    // 3. 타임존 기반 국가 감지
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const tzToCountry: Record<string, CountryCode> = {
        "Asia/Seoul": "kr",
        "Asia/Tokyo": "jp",
        "Asia/Shanghai": "cn",
        "Asia/Chongqing": "cn",
        "Asia/Hong_Kong": "cn",
        "Asia/Kolkata": "in",
        "Asia/Mumbai": "in",
        "Asia/Calcutta": "in",
        "Europe/London": "eu",
        "Europe/Paris": "eu",
        "Europe/Berlin": "eu",
        "Europe/Rome": "eu",
        "Europe/Madrid": "eu",
        "Europe/Amsterdam": "eu",
        "Europe/Brussels": "eu",
        "Europe/Vienna": "eu",
        "Europe/Warsaw": "eu",
        "Europe/Stockholm": "eu",
        "Europe/Oslo": "eu",
        "Europe/Copenhagen": "eu",
        "Europe/Helsinki": "eu",
        "Europe/Dublin": "eu",
        "Europe/Lisbon": "eu",
        "Europe/Athens": "eu",
        "Europe/Zurich": "eu",
        "Europe/Prague": "eu",
      };

      if (tzToCountry[timezone]) {
        return tzToCountry[timezone];
      }

      // 유럽 타임존 패턴 매칭
      if (timezone.startsWith("Europe/")) {
        return "eu";
      }
    } catch (e) {
      // 타임존 감지 실패 시 무시
    }

    // 4. 기본값: 미국
    return "us";
  });
  const [messageInput, setMessageInput] = useState("");
  const [isWaitingForResponse, setIsWaitingForResponse] = useState(false);
  // 🎯 Step 206 Fix: 동기적 가드 ref (React 상태 업데이트 전 race condition 방지)
  const isWaitingForResponseRef = useRef(false);
  // 🎬 V109.2: 턴 생성 진행률 추적 (0/12 형식)
  const [generatingSceneNumber, setGeneratingSceneNumber] = useState<number | null>(null); // 🎬 V552: 생성 중인 Scene 번호 고정
  const [generationProgress, setGenerationProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const generationStartAiMessageCountRef = useRef(0); // AI 메시지만 카운트
  // 🎯 V81.8: 4번째 AI 메시지 후 12초 지연 로딩 인디케이터
  const [showDelayedLoading, setShowDelayedLoading] = useState(false);
  const delayedLoadingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const lastAiMessageCountRef = useRef(0);
  // 🎯 Step 16v2: 노드 질문 제출 시 단일 노드만 응답하도록 추적
  const [pendingNodeId, setPendingNodeId] = useState<string | null>(null);
  // 🎯 Step 19: Threaded Reply - 특정 발언 꼬리 물기
  // 🎯 Step 208: fullContent 추가 - 딤 오버레이에서 전체 메시지 표시용
  const [replyToMessage, setReplyToMessage] = useState<{
    id: number;
    agentName: string;
    agentId?: number;
    content: string;
    fullContent: string; // 🎯 Step 208: 전체 메시지 내용
    themeColor?: string;
  } | null>(null);
  // 🎯 Step 208-INLINE v3: iOS Safari에서 재진입 시에도 키보드 열리도록 counter 추가
  // counter가 바뀌면 Input key가 변경되어 autoFocus가 다시 트리거됨
  const [replyActivationCounter, setReplyActivationCounter] = useState(0);

  // 🎯 Step 208-INLINE v2: Reply 모드 활성화 시 자동 스크롤 + 자동 포커스
  // handleReplyInputFocus에서는 추가 스크롤 하지 않음 (활성화 시 한 번만)

  useEffect(() => {
    if (!replyToMessage) {
      return;
    }

    console.log("[REPLY_INLINE] open, targetMessageId=", replyToMessage.id);

    const isMobile = window.innerWidth < 640; // sm breakpoint

    if (isMobile) {
      // 🎯 Step 1: 타겟 메시지를 스크롤 컨테이너 상단에 위치시킴
      // sticky 블록이 그 바로 아래에 나타나고, 키보드가 올라와도 유지됨
      setTimeout(() => {
        const targetMessageEl = document.querySelector(
          `[data-testid="message-${replyToMessage.id}"]`,
        ) as HTMLElement;
        const scrollContainer = messagesContainerRef.current;

        if (targetMessageEl && scrollContainer) {
          // 타겟 메시지를 스크롤 컨테이너 상단으로 이동 (sticky 블록 높이 고려)
          const stickyBlockHeight = 180; // 대략적인 sticky 블록 높이 (px)
          const targetOffset = targetMessageEl.offsetTop;
          const scrollTop = Math.max(0, targetOffset - 20); // 약간의 여백

          scrollContainer.scrollTo({ top: scrollTop, behavior: "auto" }); // smooth 대신 auto로 즉시 이동
          console.log(
            "[REPLY_INLINE] scrolled to target message, offset:",
            targetOffset,
          );
        }

        // 🎯 Step 2: 자동 포커스로 키보드 열기 (취소 후 재진입 시에도 작동)
        setTimeout(() => {
          if (replyInputRef.current) {
            replyInputRef.current.focus();
            console.log("[REPLY_INLINE] auto-focused reply input on mobile");
          }
        }, 100);
      }, 50);
    } else {
      // 데스크톱: Drawer 내 mainInputRef로 포커스
      let retryCount = 0;
      const focusInput = () => {
        if (
          mainInputRef.current &&
          document.activeElement !== mainInputRef.current
        ) {
          mainInputRef.current.focus();
          console.log(
            "[REPLY_INLINE] focused input (desktop), retry:",
            retryCount,
          );

          if (
            document.activeElement !== mainInputRef.current &&
            retryCount < 3
          ) {
            retryCount++;
            setTimeout(focusInput, 100);
          }
        }
      };

      const focusTimeout = setTimeout(focusInput, 100);
      return () => clearTimeout(focusTimeout);
    }
  }, [replyToMessage]);
  // 🆕 v3.0 - 네티즌 질문 (손드는 캐릭터용)
  // 🎯 Step 160: sessionStorage 기반 persistence로 화면 전환 시에도 유지
  // 🎯 Step 160-FIX: receivedAt도 함께 복원하여 grace period 검사 정상 작동
  const restoredQuestionsData = useMemo(() => {
    try {
      const saved = sessionStorage.getItem(
        `summon_suggested_questions_${embedCode}`,
      );
      if (saved) {
        const parsed = JSON.parse(saved);
        // groupChatId 일치 + 5분 이내 저장된 데이터만 복원
        const age = Date.now() - (parsed.receivedAt || 0);
        if (
          parsed.questions &&
          parsed.groupChatId === initialGroupChatId &&
          age < 5 * 60 * 1000
        ) {
          console.log(
            "[🎯 Step 160] Restored suggestedQuestions from sessionStorage:",
            parsed.questions.length,
            `(age: ${Math.round(age / 1000)}s)`,
          );
          return {
            questions: parsed.questions,
            receivedAt: parsed.receivedAt || Date.now(),
          };
        }
      }
    } catch (e) {
      /* ignore */
    }
    return { questions: [], receivedAt: 0 };
  }, [embedCode, initialGroupChatId]);

  const [currentSuggestedQuestions, setCurrentSuggestedQuestions] = useState<
    string[]
  >(restoredQuestionsData.questions);
  // 🎯 Step 225: 초기 대화 객관적 요약
  const [objectiveSummary, setObjectiveSummary] = useState<string | null>(null);
  // 🎯 V10.1: 논쟁 배경 설명 (anchorTeaser)
  const [anchorTeaser, setAnchorTeaser] = useState<string | null>(null);
  // 🎯 V10.1: 서버 제공 sourcesCatalog (순서 불변) - 레거시 호환
  const [sourcesCatalog, setSourcesCatalog] = useState<
    Array<{
      id: number;
      title: string;
      url: string;
      snippet?: string;
      personaTag?: string;
    }>
  >([]);
  // 🎯 V57.0: FullCatalog (확장된 메타데이터, 단일 SourceOfTruth)
  const [fullCatalog, setFullCatalog] = useState<
    Array<{
      id: number;
      title: string;
      url: string;
      snippet?: string;
      canonicalUrl?: string;
      trustTier?: string;
      deltaGeneration?: number;
      fetchedAt?: string;
    }>
  >([]);
  // 🎯 V10.1: 가상 시나리오 여부
  const [isSimulation, setIsSimulation] = useState<boolean>(false);
  // 🎬 V59.0: Watch Mode 상태
  const [watchState, setWatchState] = useState<"idle" | "running" | "stopped">(
    "idle",
  );
  // 🎬 V59.0: Watch Mode 비활성 타이머 (10분 경고 + 강퇴)
  const [watchInactivityWarning, setWatchInactivityWarning] = useState(false);
  const watchInactivityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const watchKickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const watchUserRespondedRef = useRef(false);
  const [watchModeScript, setWatchModeScript] = useState<{
    scriptId: string;
    totalTurns: number;
    turns: Array<{
      i: number;
      speakerId: string;
      speakerLabel: string;
      text: string;
      linkedReceiptIds?: number[];
      references?: TurnReference[]; // 🎯 V86.0: AI 추론 근거
      meta?: {
        typingProfile?:
          | "burst"
          | "slow"
          | "hesitate"
          | "multi-bubble"
          | "correction";
        plannedDelayMs?: number;
        messageStyle?: "short" | "medium" | "long";
        isContinuation?: boolean;
        isInterruption?: boolean;
        hasTypingFakeout?: boolean;
      };
    }>;
    cadence?: { baseMs: number; jitterMs: number };
  } | null>(null);
  // 🎬 V59.1: 타이핑 펄스 상태 (on/off 반복 효과)
  const [typingState, setTypingState] = useState<{
    speakerIds: string[];
    speakerLabels: string[];
    visible: boolean;
    isPulsing?: boolean; // 펄스 효과 활성화
  }>({ speakerIds: [], speakerLabels: [], visible: false, isPulsing: false });
  const [currentTurnIndex, setCurrentTurnIndex] = useState<number>(0);
  const [watchModeTurns, setWatchModeTurns] = useState<
    Array<{
      turnIndex: number;
      speakerId: string;
      speakerLabel: string;
      text: string;
      rawContent?: string; // 🛡️ V520.22: 원본 V520 패턴 보존 (공유 시 [이름] "대사" 포맷 유지)
      linkedReceiptIds?: number[];
      references?: TurnReference[]; // 🎯 V86.0: AI 추론 근거
      speakerPosition?: "left" | "right"; // 🎬 V132.9: Director Mode 위치 편집 저장용
      sceneGenre?: string; // 📖 V520.17: 턴 생성 시점의 장르 저장 - UI 상태와 독립적으로 렌더링
    }>
  >([]);
  // 🎬 V132.6: watchModeTurns ref - Director Mode 저장/취소 시 사용

  // 🎬 V160.9: 팬픽 불러오기 시 로드된 메시지 수 - 이 수를 초과해야 scene 전환 트리거
  const loadedDisplayedMessagesLengthRef = useRef<number>(0);
  // 🎬 V132.6: watchModeTurns ref - Director Mode 저장/취소 시 사용
  const watchTurnsRef = useRef<typeof watchModeTurns>([]);
  // 🎬 V132.6: watchTurnsRef와 watchModeTurns 동기화
  useEffect(() => {
    watchTurnsRef.current = watchModeTurns;
  }, [watchModeTurns]);
  // 🎯 Step 160: 추천 질문 수신 시점 추적 (grace period용)
  // 🎯 Step 160-FIX: sessionStorage에서 복원한 경우 해당 시점으로 초기화
  const suggestedQuestionsReceivedAtRef = useRef<number>(
    restoredQuestionsData.receivedAt,
  );
  // 🎯 계층형 질문 시스템: 상위 질문으로 진입 시 하위 질문을 추천으로 표시
  const [hierarchicalQuestionsActive, setHierarchicalQuestionsActive] =
    useState(false);
  const hierarchicalQuestionsActiveRef = useRef(false); // SSE 핸들러에서 참조용
  // 🎯 Task 3: activeRequestId 기반 추천 질문 매칭
  const activeRequestIdRef = useRef<string | null>(null);
  const [isAwaitingSuggestedQuestions, setIsAwaitingSuggestedQuestions] =
    useState(false);
  const suggestedQuestionsFallbackTimerRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  // 🎯 Step 206 Fix: Context briefing 후 mutation 지연 타이머 (race condition 방지)
  const contextBriefingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  // 🆕 Deep-dive analyst questions (context-aware from news card)
  const [currentDeepDiveQuestions, setCurrentDeepDiveQuestions] =
    useState<Array<{
      id: string;
      nickname: string;
      icon: string;
      question: string;
    }> | null>(null);
  // 🎯 Step 153: 검색 결과 없음 상태 (손 아이콘 비활성화용)
  const [hasNoSearchResults, setHasNoSearchResults] = useState(false);
  const [showQuestionsPopover, setShowQuestionsPopover] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("");
  const [selectedAgentId, setSelectedAgentId] = useState<number | null>(null);
  const [randomSampleQuestions, setRandomSampleQuestions] = useState<
    SampleQuestion[]
  >([]);
  const [showManageModal, setShowManageModal] = useState(false);
  const [activeTab, setActiveTab] = useState<"your-views" | "create-view">(
    "your-views",
  );
  const [createViewInput, setCreateViewInput] = useState("");
  const [quickCreateInput, setQuickCreateInput] = useState("");
  const [showCandidatesDialog, setShowCandidatesDialog] = useState(false);
  const [candidatesList, setCandidatesList] = useState<Candidate[]>([]);
  const [showDetailedSearch, setShowDetailedSearch] = useState(false);
  const [occupation, setOccupation] = useState("");
  const [affiliation, setAffiliation] = useState("");
  const [activePeriod, setActivePeriod] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null); // 🎯 Step 204: 스크롤 컨테이너 ref
  const userHasScrolledUpRef = useRef<boolean>(false); // 🎯 Step 204: 사용자가 위로 스크롤했는지 추적
  const firstResponseReceivedRef = useRef<boolean>(false); // 🎯 Step 204: 첫 AI 응답 수신 여부 (이후 자동 스크롤 중지)
  // 🎯 Step 204 v13: 메시지 ID 기반 응답 세션 관리
  // - active: 세션 활성 여부
  // - lastSeenMessageId: 질문 전송 시점의 마지막 메시지 ID
  // - 새 메시지(id > lastSeenMessageId) + AI 메시지 → 스크롤 후 래치
  const responseSessionRef = useRef<{
    active: boolean;
    lastSeenMessageId: number;
  }>({ active: false, lastSeenMessageId: -1 });
  const isProgrammaticScrollRef = useRef<boolean>(false); // 🎯 Step 204 Fix: 프로그래매틱 스크롤 가드
  const pendingSceneAnchorRef = useRef<number | null>(null); // 🎬 V536.10: 새 Scene 생성 시 스크롤할 messageStartIndex (safeScrollToBottom 차단용)
  const lastMessageIdWhenSent = useRef<number>(-1); // Step 28: ID 기반 로딩 종료 (-1 = 미설정)
  const lastSubmitTimeStamp = useRef<number>(0);
  const hasShownTimeoutWarning = useRef<boolean>(false); // Step 99: 타임아웃 경고 중복 방지
  const pendingQuestionRef = useRef<{
    characterName: string;
    question: string;
  } | null>(null);

  // 🎬 Step 44: 순차 메시지 표시 (메신저 스타일 말풍선)
  const [displayedMessages, setDisplayedMessages] = useState<Message[]>([]);
  const messageQueueRef = useRef<Message[]>([]);
  const isProcessingQueueRef = useRef<boolean>(false);
  const lastDisplayedIdRef = useRef<number>(0);

  // ❤️ 좋아요 상태 관리 (낙관적 업데이트용 + showPlusOne 애니메이션)
  const [messageLikesState, setMessageLikesState] = useState<
    Record<number, { isLiked: boolean; count: number; showPlusOne?: boolean }>
  >({});
  const [characterTotalLikes, setCharacterTotalLikes] = useState<
    Record<string, number>
  >({});

  // 🎯 Step 13: Hybrid Contextual Summoning (SmartChip only - NodeBar removed)
  const [activeDeepDive, setActiveDeepDive] = useState<{
    nodeId: "time" | "compare" | "fact" | "future";
    archetype: any;
  } | null>(null);
  const [currentNewsCategory, setCurrentNewsCategory] =
    useState<string>("ECONOMY");
  const nodeMode =
    currentNewsCategory === "ENTERTAINMENT" || currentNewsCategory === "LIFE"
      ? "SOFT"
      : "HARD";

  // 🎯 Step 16: Teaser Carousel (인스트림 도발 카드)
  const [teaserCards, setTeaserCards] = useState<TeaserCard[]>([]);
  const [teaserVisible, setTeaserVisible] = useState(false);
  const hasFetchedTeaserRef = useRef(false);

  // 🎯 Step 16: embedCode 변경 시 티저 상태 및 추천 질문 리셋
  // 🎯 V60.8: Watch 취소 로직은 stopWatchLoop 정의 후에 배치 (아래 참조)
  const prevEmbedCodeRef = useRef(embedCode);
  const prevGroupChatIdForCleanupRef = useRef<number | null>(null);

  // 🎯 V60.8: groupChatId 변경 시 이전 값 추적 (cleanup 패턴)
  // cleanup에서 현재 값을 저장하여 다음 대화방 전환 시 사용
  useEffect(() => {
    // 새 groupChatId 설정 시 로그
    if (groupChatId) {
      console.log(
        `[🎯 V60.8] groupChatId effect: current=${groupChatId}, prev stored=${prevGroupChatIdForCleanupRef.current}`,
      );
    }

    // cleanup: 이 effect가 다시 실행되기 전에 현재 값을 저장
    return () => {
      if (groupChatId) {
        prevGroupChatIdForCleanupRef.current = groupChatId;
        console.log(
          `[🎯 V60.8] cleanup: storing ${groupChatId} for next room transition`,
        );
      }
    };
  }, [groupChatId]);

  // 🎯 Step 152+153+154: SSE로 전달된 동적 추천 질문 수신 리스너
  // 🎯 Step 154: groupChatId 검증 추가 - 현재 대화방의 이벤트만 처리
  useEffect(() => {
    const handleDynamicQuestions = (
      e: CustomEvent<{
        groupChatId: number;
        questions: Array<{
          id: string;
          nickname: string;
          icon: string;
          question: string;
        }> | null;
        hasNoSearchResults: boolean;
      }>,
    ) => {
      const eventGroupChatId = e.detail.groupChatId;
      const currentGroupChatId = groupChatIdRef.current;

      // 🎯 Step 154: groupChatId 불일치 시 무시 (다른 대화방의 이벤트)
      if (eventGroupChatId && eventGroupChatId !== currentGroupChatId) {
        console.log(
          `[🎯 Step 154 SSE] Ignoring event for different chatId: expected=${currentGroupChatId}, got=${eventGroupChatId}`,
        );
        return;
      }

      console.log(
        `[🎯 Step 152+154 SSE] Dynamic questions event received (chatId=${eventGroupChatId}):`,
        e.detail,
      );

      if (e.detail.questions && e.detail.questions.length > 0) {
        setCurrentDeepDiveQuestions(e.detail.questions);
        setHasNoSearchResults(false);
      } else if (e.detail.hasNoSearchResults) {
        setHasNoSearchResults(true);
        setCurrentDeepDiveQuestions(null);
      }
    };

    window.addEventListener(
      "dynamicDeepDiveQuestions",
      handleDynamicQuestions as EventListener,
    );

    return () => {
      window.removeEventListener(
        "dynamicDeepDiveQuestions",
        handleDynamicQuestions as EventListener,
      );
    };
  }, []);

  // 🆕 LLM이 생성한 추천 질문 SSE 이벤트 수신 리스너
  // 🎯 Task 3: clientRequestId 기반 매칭으로 업그레이드
  // 🎯 Step 160: deepDiveQuestions도 함께 수신
  useEffect(() => {
    const handleSuggestedQuestions = (
      e: CustomEvent<{
        groupChatId: number;
        status: string;
        questions?: string[];
        deepDiveQuestions?: Array<{
          id: string;
          icon: string;
          nickname: string;
          question: string;
        }>;
        clientRequestId?: string | null; // 🎯 Task 3: 추천 질문 매칭용
      }>,
    ) => {
      // 'suggested_questions' 상태 이벤트만 처리
      if (e.detail.status !== "suggested_questions") return;

      // 🔧 타입 안전 비교: Number()로 형변환
      const eventGroupChatId = Number(e.detail.groupChatId);
      const currentGroupChatId = Number(groupChatIdRef.current);
      const eventRequestId = e.detail.clientRequestId;
      const activeRequestId = activeRequestIdRef.current;

      console.log(
        "%c[🔮 SUGGESTED_QUESTIONS EVENT]",
        "color: blue; font-size: 14px; font-weight: bold;",
        `eventChatId=${eventGroupChatId}, currentChatId=${currentGroupChatId}, questions=${e.detail.questions?.length || 0}, eventRequestId=${eventRequestId || "none"}, activeRequestId=${activeRequestId || "none"}`,
      );

      // 🎯 Task 3: clientRequestId 기반 매칭 (더 정확한 매칭)
      if (
        eventRequestId &&
        activeRequestId &&
        eventRequestId !== activeRequestId
      ) {
        console.log("[SUGGESTED] dropped", {
          reason: "ID_MISMATCH",
          eventRequestId,
          activeRequestId,
        });
        return;
      }

      // 🎯 계층형 질문 시스템: 상위 질문의 하위 질문이 활성화된 경우 SSE 추천 질문 무시
      // ref + sessionStorage 이중 확인 (타이밍 이슈 방지)
      if (hierarchicalQuestionsActiveRef.current) {
        console.log(
          "[🎯 Hierarchical] Skipping SSE suggested_questions - hierarchicalQuestionsActive ref is true",
        );
        return;
      }
      const hierarchicalData = sessionStorage.getItem(
        `summon_hierarchical_questions_${embedCode}`,
      );
      if (hierarchicalData) {
        try {
          const parsed = JSON.parse(hierarchicalData);
          const age = Date.now() - (parsed.savedAt || 0);
          // 5분 이내에 저장된 hierarchical questions가 있으면 SSE 무시
          if (
            parsed.subQuestions &&
            parsed.subQuestions.length > 0 &&
            age < 5 * 60 * 1000
          ) {
            console.log(
              "[🎯 Hierarchical] Skipping SSE suggested_questions - using hierarchical subQuestions from sessionStorage",
            );
            return;
          }
        } catch (e) {
          /* ignore */
        }
      }

      // groupChatId 불일치 시 무시 (NaN 체크 포함) - 폴백 검증
      if (
        eventGroupChatId &&
        currentGroupChatId &&
        eventGroupChatId !== currentGroupChatId
      ) {
        console.log(
          `[🔮 SSE] Ignoring suggested_questions for different chatId: expected=${currentGroupChatId}, got=${eventGroupChatId}`,
        );
        return;
      }

      // 🎯 Step 160: deepDiveQuestions 처리 (함께 전송될 경우)
      if (e.detail.deepDiveQuestions && e.detail.deepDiveQuestions.length > 0) {
        console.log(
          `[🔮 SSE] Received ${e.detail.deepDiveQuestions.length} deepDiveQuestions`,
        );
        setCurrentDeepDiveQuestions(e.detail.deepDiveQuestions);
      }

      if (e.detail.questions && e.detail.questions.length > 0) {
        const now = Date.now();
        console.log("[SUGGESTED] filled", {
          activeRequestId: activeRequestId || eventRequestId,
          count: e.detail.questions.length,
          deepDiveCount: e.detail.deepDiveQuestions?.length || 0,
        });

        // 🎯 Task 3: Fallback 타이머 취소 (SSE가 도착했으므로)
        if (suggestedQuestionsFallbackTimerRef.current) {
          clearTimeout(suggestedQuestionsFallbackTimerRef.current);
          suggestedQuestionsFallbackTimerRef.current = null;
        }

        // 🎯 Task 3: 대기 상태 해제
        setIsAwaitingSuggestedQuestions(false);

        // 🎯 Step 160: 수신 시점 기록 (grace period 체크용)
        suggestedQuestionsReceivedAtRef.current = now;
        setCurrentSuggestedQuestions(e.detail.questions);

        // 🎯 Step 160: sessionStorage에 저장 (화면 전환 시에도 유지)
        try {
          sessionStorage.setItem(
            `summon_suggested_questions_${embedCode}`,
            JSON.stringify({
              groupChatId: currentGroupChatId,
              questions: e.detail.questions,
              receivedAt: now,
            }),
          );
          console.log(
            "[🎯 Step 160] Saved suggestedQuestions to sessionStorage",
          );
        } catch (e) {
          /* ignore storage errors */
        }
      }
    };

    window.addEventListener(
      "groupChatStatus",
      handleSuggestedQuestions as EventListener,
    );

    return () => {
      window.removeEventListener(
        "groupChatStatus",
        handleSuggestedQuestions as EventListener,
      );
    };
  }, [embedCode]);

  // 🎯 Step 225: 초기 대화 객관적 요약 SSE 이벤트 수신 리스너
  useEffect(() => {
    const handleObjectiveSummary = (
      e: CustomEvent<{
        status: string;
        groupChatId: number;
        summary?: string;
      }>,
    ) => {
      // 'objective_summary' 상태 이벤트만 처리
      if (e.detail.status !== "objective_summary") return;

      const eventGroupChatId = Number(e.detail.groupChatId);
      const currentGroupChatId = Number(groupChatIdRef.current);

      // 🛡️ V60.5 FIX: currentGroupChatId가 없으면 이벤트 detail을 큐에 저장
      if (!currentGroupChatId) {
        console.log(
          `[📋 Step 225] Queuing objective_summary - groupChatId not initialized`,
        );
        watchModeEventQueueRef.current.push({ ...e.detail });
        return;
      }

      // 다른 대화방의 이벤트는 무시
      if (eventGroupChatId && eventGroupChatId !== currentGroupChatId) {
        console.log(
          `[📋 Step 225] Skipping objective_summary for different groupChat: event=${eventGroupChatId}, current=${currentGroupChatId}`,
        );
        return;
      }

      // 🔒 방어 코드: 빈 문자열/공백 무시
      const trimmedSummary = e.detail.summary?.trim();
      if (trimmedSummary && trimmedSummary.length > 0) {
        console.log(
          `[📋 Step 225] Received objective summary: "${trimmedSummary.substring(0, 50)}..."`,
        );
        setObjectiveSummary(trimmedSummary);
      }
    };

    window.addEventListener(
      "groupChatStatus",
      handleObjectiveSummary as EventListener,
    );

    return () => {
      window.removeEventListener(
        "groupChatStatus",
        handleObjectiveSummary as EventListener,
      );
    };
  }, []);

  // 🎯 V57.0: 논쟁 배경 설명 (anchorTeaser) + FullCatalog SSE 이벤트 수신 리스너
  useEffect(() => {
    const handleAnchorTeaser = (
      e: CustomEvent<{
        status: string;
        groupChatId: number;
        anchorTeaser?: string;
        sourcesCatalog?: Array<{
          id: number;
          title: string;
          url: string;
          snippet?: string;
          personaTag?: string;
        }>;
        fullCatalog?: Array<{
          id: number;
          title: string;
          url: string;
          snippet?: string;
          canonicalUrl?: string;
          trustTier?: string;
          deltaGeneration?: number;
          fetchedAt?: string;
        }>;
        isSimulation?: boolean;
      }>,
    ) => {
      // 'anchor_teaser' 상태 이벤트만 처리
      if (e.detail.status !== "anchor_teaser") return;

      const eventGroupChatId = Number(e.detail.groupChatId);
      const currentGroupChatId = Number(groupChatIdRef.current);

      // 🛡️ V60.5 FIX: currentGroupChatId가 없으면 이벤트 detail을 큐에 저장
      if (!currentGroupChatId) {
        console.log(
          `[📋 V57.0] Queuing anchor_teaser - groupChatId not initialized`,
        );
        watchModeEventQueueRef.current.push({ ...e.detail });
        return;
      }

      // 다른 대화방의 이벤트는 무시
      if (eventGroupChatId && eventGroupChatId !== currentGroupChatId) {
        console.log(
          `[📋 V57.0] Skipping anchor_teaser for different groupChat: event=${eventGroupChatId}, current=${currentGroupChatId}`,
        );
        return;
      }

      // anchorTeaser 설정
      const trimmedTeaser = e.detail.anchorTeaser?.trim();
      if (trimmedTeaser && trimmedTeaser.length > 0) {
        console.log(
          `[📋 V57.0] Received anchor teaser: "${trimmedTeaser.substring(0, 50)}..."`,
        );
        setAnchorTeaser(trimmedTeaser);
      }

      // sourcesCatalog 설정 (순서 불변) - 레거시 호환
      if (e.detail.sourcesCatalog && e.detail.sourcesCatalog.length > 0) {
        console.log(
          `[📋 V57.0] Received sourcesCatalog: ${e.detail.sourcesCatalog.length}개`,
        );
        setSourcesCatalog(e.detail.sourcesCatalog);
      }

      // 🎯 V57.0: fullCatalog 설정 (단일 SourceOfTruth)
      if (e.detail.fullCatalog && e.detail.fullCatalog.length > 0) {
        console.log(
          `[📋 V57.0] Received fullCatalog: ${e.detail.fullCatalog.length}개`,
        );
        setFullCatalog(e.detail.fullCatalog);
      }

      // isSimulation 설정
      if (e.detail.isSimulation !== undefined) {
        console.log(
          `[📋 V57.0] Received isSimulation: ${e.detail.isSimulation}`,
        );
        setIsSimulation(e.detail.isSimulation);
      }
    };

    window.addEventListener(
      "groupChatStatus",
      handleAnchorTeaser as EventListener,
    );

    return () => {
      window.removeEventListener(
        "groupChatStatus",
        handleAnchorTeaser as EventListener,
      );
    };
  }, []);

  // 🎬 V59.0: Watch Mode SSE 이벤트 핸들러 + 스케줄러
  // watchModeSchedulerRef: 스케줄링 타이머 저장 (cleanup용)
  const watchModeSchedulerRef = useRef<NodeJS.Timeout[]>([]);
  const watchStateRef = useRef<"idle" | "running" | "stopped">("idle");

  // 🎬 V59.0: HOME 세션에서 자동 POST 방지 (세션당 1회만)
  const hasAutoPostedWatchModeRef = useRef<boolean>(false);

  // 🎬 V59.0: Watch Loop 중단 함수 (사용자 개입 시 호출)
  // 🔐 V60.6: 서버에 Watch 취소 요청 추가 (대화방 격리 강화)
  const stopWatchLoop = useCallback(
    async (options?: { groupChatIdToCancel?: number }) => {
      const targetGroupChatId =
        options?.groupChatIdToCancel || groupChatIdRef.current;
      console.log(
        `[WATCH] stopWatchLoop called - groupChatId=${targetGroupChatId}`,
      );

      // 1. 클라이언트 타이머 정리
      watchModeSchedulerRef.current.forEach((t) => clearTimeout(t));
      watchModeSchedulerRef.current = [];
      setWatchState("stopped");
      watchStateRef.current = "stopped";
      setTypingState({ speakerIds: [], speakerLabels: [], visible: false });

      // 2. 🎯 V60.8: 서버에 Watch 취소 요청 (keepalive로 SPA 네비게이션 중에도 안정적 전송)
      if (targetGroupChatId) {
        try {
          if (guestToken) {
            // 🎯 V60.8: Guest 세션 - sendBeacon 우선 사용 (페이지 언로드 시에도 안정적)
            // Authorization 헤더를 보낼 수 없으므로 body에 guestToken 포함
            const payload = JSON.stringify({
              groupChatId: targetGroupChatId,
              guestToken: guestToken,
            });

            if (navigator.sendBeacon) {
              const blob = new Blob([payload], { type: "application/json" });
              const sent = navigator.sendBeacon("/api/watch/cancel", blob);
              console.log(
                `[WATCH_CANCEL_BEACON] ${sent ? "Success" : "Failed"}: groupChatId=${targetGroupChatId}`,
              );
            } else {
              // sendBeacon 미지원 시 fetch keepalive 사용
              fetch("/api/watch/cancel", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: payload,
                keepalive: true,
              }).catch(() => {});
              console.log(
                `[WATCH_CANCEL_KEEPALIVE] Sent: groupChatId=${targetGroupChatId}`,
              );
            }
          } else {
            // 🎯 V60.8: 인증된 사용자 - fetch keepalive 사용 (credentials 필요)
            fetch("/api/watch/cancel", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ groupChatId: targetGroupChatId }),
              credentials: "include",
              keepalive: true,
            }).catch(() => {});
            console.log(
              `[WATCH_CANCEL_KEEPALIVE_AUTH] Sent: groupChatId=${targetGroupChatId}`,
            );
          }
        } catch (error) {
          console.error(
            `[WATCH_CANCEL_API] Failed: groupChatId=${targetGroupChatId}`,
            error,
          );
        }
      }
    },
    [guestToken],
  );

  // 🎯 V60.8: embedCode 변경 시 이전 대화방 Watch 정리 (stopWatchLoop 정의 후 배치)
  useEffect(() => {
    if (prevEmbedCodeRef.current !== embedCode) {
      // 🎯 V60.8: 먼저 이전 값들을 캡처 (ref 업데이트 전)
      const oldEmbedCode = prevEmbedCodeRef.current;
      const oldGroupChatId =
        prevGroupChatIdForCleanupRef.current || groupChatIdRef.current;

      // 🎯 V60.8: 이전 대화방 Watch 정리 - stopWatchLoop 헬퍼 사용
      if (oldGroupChatId) {
        console.log(
          `[🎯 V60.8] embedCode changed: ${oldEmbedCode} → ${embedCode}, calling stopWatchLoop for oldGroupChatId=${oldGroupChatId}`,
        );
        stopWatchLoop({ groupChatIdToCancel: oldGroupChatId });
      }

      console.log(
        `[🎯 Step 16] embedCode changed: ${oldEmbedCode} → ${embedCode}, resetting teaser and suggested questions`,
      );

      // 🎯 V60.8: 이전 embedCode로 sessionStorage 정리 (ref 업데이트 전)
      try {
        sessionStorage.removeItem(`summon_suggested_questions_${oldEmbedCode}`);
      } catch (e) {
        /* ignore */
      }

      // 🎯 V60.8: ref 업데이트는 정리 작업 완료 후
      prevEmbedCodeRef.current = embedCode;
      setTeaserCards([]);
      setTeaserVisible(false);
      hasFetchedTeaserRef.current = false;
      setCurrentDeepDiveQuestions(null);
      setHasNoSearchResults(false);
      setSuggestedQuestion(null);
      setCurrentSuggestedQuestions([]);
    }
  }, [embedCode, stopWatchLoop]);

  useEffect(() => {
    const handleWatchMode = (
      e: CustomEvent<{
        status: string;
        groupChatId: number;
        watchScript?: {
          scriptId: string;
          totalTurns: number;
          turns: Array<{
            i: number;
            speakerId: string;
            speakerLabel: string;
            text: string;
            linkedReceiptIds?: number[];
            references?: TurnReference[]; // 🎯 V86.0: AI 추론 근거
          }>;
          cadence?: { baseMs: number; jitterMs: number };
        };
        watchStopReason?: "user_interrupted" | "ended";
      }>,
    ) => {
      const eventGroupChatId = Number(e.detail.groupChatId);
      const currentGroupChatId = Number(groupChatIdRef.current);

      // 🛡️ V60.5 FIX: currentGroupChatId가 없으면 이벤트 detail을 큐에 저장
      if (!currentGroupChatId) {
        console.log(
          `[WATCH] Queuing event - groupChatId not yet initialized, event=${eventGroupChatId}`,
        );
        watchModeEventQueueRef.current.push({ ...e.detail });
        return;
      }

      // 🛡️ V59.1 FIX: STRICT groupChatId filtering to prevent cross-chat contamination
      if (eventGroupChatId && eventGroupChatId !== currentGroupChatId) {
        console.log(
          `[WATCH] Ignoring event for different chatId: event=${eventGroupChatId}, current=${currentGroupChatId}`,
        );
        return;
      }

      // watch_script_ready: 전체 스크립트 수신 + 프론트 스케줄링 시작
      if (e.detail.status === "watch_script_ready" && e.detail.watchScript) {
        const script = e.detail.watchScript;
        const cadence = script.cadence || { baseMs: 12000, jitterMs: 3000 };

        // 🎯 DEVTOOLS PROOF
        console.log(
          "[WATCH] script received",
          script.scriptId,
          script.turns.length,
        );
        console.log(
          `[WATCH] cadence: base=${cadence.baseMs}ms, jitter=±${cadence.jitterMs}ms`,
        );

        setWatchModeScript(script);
        setWatchState("running");
        watchStateRef.current = "running";
        setCurrentTurnIndex(0);
        setWatchModeTurns([]);

        // 🎯 V60.5 FIX: Watch Mode에서도 viewMode는 'CHAT' 유지 (버튼 표시 유지)
        // watchState로 Watch Mode 상태를 별도 추적
        console.log("[WATCH] watchState=running, viewMode stays CHAT");

        // 🎯 V60.5: Watch Mode 스크립트에서 고유 캐릭터 추출하여 speakerChips 설정
        const uniqueSpeakers = new Map<string, RecommendedSpeaker>();
        script.turns.forEach((turn) => {
          if (turn.speakerLabel && !uniqueSpeakers.has(turn.speakerId)) {
            // Parse "이름 (역할)" format into separate name and title
            const labelMatch = turn.speakerLabel.match(/^(.+?)\s*\(([^)]+)\)$/);
            const parsedName = labelMatch
              ? labelMatch[1].trim()
              : turn.speakerLabel;
            const parsedTitle = labelMatch ? labelMatch[2].trim() : "";

            uniqueSpeakers.set(turn.speakerId, {
              name: parsedName,
              title: parsedTitle,
              reason: "",
              stance: "neutral",
              speaker_icon: "",
              isExisting: true, // Treat as existing to skip progressive activation
              speakerId: turn.speakerId, // 🎯 V80.6: speakerId 기반 매칭용
            });
          }
        });
        const watchSpeakers = Array.from(uniqueSpeakers.values());
        if (watchSpeakers.length > 0) {
          setSpeakerChips(watchSpeakers);
          console.log(
            `[WATCH] Set speakerChips from script: ${watchSpeakers.map((s) => `${s.name} (${s.title})`).join(", ")}`,
          );
        }

        // 기존 타이머 정리
        watchModeSchedulerRef.current.forEach((t) => clearTimeout(t));
        watchModeSchedulerRef.current = [];

        // 🎬 V59.0: 즉시 가짜 타이핑 인디케이터 표시 + 스크롤
        // 첫 번째 턴의 발언자로 가짜 인디케이터 표시
        const firstTurn = script.turns[0];
        if (firstTurn) {
          setTypingState({
            speakerIds: [firstTurn.speakerId],
            speakerLabels: [firstTurn.speakerLabel],
            visible: true,
          });
          // 스크롤
          setTimeout(() => {
            messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
          }, 100);
        }

        // 🎬 V59.1 WATCH LOOP: Meta-aware timing + Typing pulses
        let cumulativeDelay = 5000; // 초기 4턴 전달 후 5초 대기
        const DUAL_TYPING_CHANCE = 0.18; // 18% 확률로 2명 동시 타이핑
        const TYPING_FAKEOUT_CHANCE = 0.12; // 12% 확률로 타이핑 취소

        script.turns.forEach((turn, idx) => {
          const meta = turn.meta || {};

          // 🎬 V59.1: meta.plannedDelayMs 사용 (없으면 fallback)
          const baseDelay =
            meta.plannedDelayMs ||
            cadence.baseMs + (Math.random() - 0.5) * 2 * cadence.jitterMs;

          // 타이핑 프로필에 따른 duration 계산
          let typingDuration: number;
          switch (meta.typingProfile) {
            case "burst":
              typingDuration = 800 + Math.random() * 600; // 0.8~1.4초 (빠른 연타)
              break;
            case "hesitate":
              typingDuration = 2500 + Math.random() * 1500; // 2.5~4초 (망설임)
              break;
            case "multi-bubble":
              typingDuration = 1800 + Math.random() * 800; // 1.8~2.6초
              break;
            case "correction":
              typingDuration = 3000 + Math.random() * 1000; // 3~4초 (수정 중)
              break;
            default: // 'slow'
              typingDuration = 1400 + Math.random() * 1200; // 1.4~2.6초
          }

          // 연속 발언이면 더 빠르게
          if (meta.isContinuation) {
            typingDuration = Math.min(typingDuration, 1200);
          }

          // 듀얼 타이핑 여부
          const nextTurn = script.turns[idx + 1];
          const isDualTyping =
            Math.random() < DUAL_TYPING_CHANCE &&
            nextTurn &&
            !meta.isContinuation;

          // 🎬 V59.1: 타이핑 fakeout (시작했다가 취소)
          const hasFakeout =
            meta.hasTypingFakeout || Math.random() < TYPING_FAKEOUT_CHANCE;

          // (1) 타이핑 인디케이터 표시
          const typingTimer = setTimeout(() => {
            if (watchStateRef.current !== "running") return;

            const speakerIds =
              isDualTyping && nextTurn
                ? [turn.speakerId, nextTurn.speakerId]
                : [turn.speakerId];
            const speakerLabels =
              isDualTyping && nextTurn
                ? [turn.speakerLabel, nextTurn.speakerLabel]
                : [turn.speakerLabel];

            setTypingState({
              speakerIds,
              speakerLabels,
              visible: true,
              isPulsing: true,
            });
            setCurrentTurnIndex(idx);

            // 스크롤
            setTimeout(() => {
              messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
            }, 100);

            // 🎬 V59.1: Fakeout - 타이핑 시작했다가 잠시 멈춤
            if (hasFakeout) {
              const fakeoutOff = setTimeout(
                () => {
                  if (watchStateRef.current !== "running") return;
                  setTypingState((prev) => ({ ...prev, visible: false }));
                },
                800 + Math.random() * 400,
              );
              watchModeSchedulerRef.current.push(fakeoutOff);

              const fakeoutBack = setTimeout(
                () => {
                  if (watchStateRef.current !== "running") return;
                  setTypingState({
                    speakerIds,
                    speakerLabels,
                    visible: true,
                    isPulsing: true,
                  });
                },
                1500 + Math.random() * 500,
              );
              watchModeSchedulerRef.current.push(fakeoutBack);
            }
          }, cumulativeDelay);
          watchModeSchedulerRef.current.push(typingTimer);

          // (2) 메시지 전송
          const turnTimer = setTimeout(
            () => {
              if (watchStateRef.current !== "running") return;

              setTypingState({
                speakerIds: [],
                speakerLabels: [],
                visible: false,
                isPulsing: false,
              });

              setWatchModeTurns((prev) => [
                ...prev,
                {
                  turnIndex: turn.i,
                  speakerId: turn.speakerId,
                  speakerLabel: turn.speakerLabel,
                  text: turn.text,
                  rawContent: turn.text, // 🛡️ V520.22: 원본 V520 패턴 보존 (공유 시 [이름] "대사" 포맷 유지)
                  linkedReceiptIds: turn.linkedReceiptIds,
                  references: turn.references, // 🎯 V86.0: AI 추론 근거 전달
                  sceneGenre:
                    activeScenarioGenreRef.current ||
                    normalizeGenreFE(selectedGenre) ||
                    undefined, // 📖 V520.17: ref 우선 (Scene 전환 후에도 유지)
                },
              ]);
              setCurrentTurnIndex(idx + 1);
              console.log(
                `[WATCH] turn ${turn.i}: ${turn.speakerLabel} (${meta.typingProfile || "slow"})`,
              );

              // 스크롤
              setTimeout(() => {
                messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
              }, 100);

              // 마지막 턴이면 종료
              if (idx === script.turns.length - 1) {
                setTimeout(() => {
                  setWatchState("idle");
                  watchStateRef.current = "idle";
                  console.log("[WATCH] ended naturally");

                  if (!watchUserRespondedRef.current) {
                    console.log("[WATCH] Starting 10-minute inactivity timer");
                    watchInactivityTimerRef.current = setTimeout(
                      () => {
                        if (watchUserRespondedRef.current) return;
                        setWatchInactivityWarning(true);
                        console.log("[WATCH] Showing inactivity warning");

                        watchKickTimerRef.current = setTimeout(() => {
                          if (watchUserRespondedRef.current) {
                            setWatchInactivityWarning(false);
                            return;
                          }
                          console.log("[WATCH] Kicking user due to inactivity");
                          window.location.href = "/";
                        }, 30000);
                      },
                      10 * 60 * 1000,
                    );
                  }
                }, 2000);
              }
            },
            cumulativeDelay + typingDuration + (hasFakeout ? 1000 : 0),
          );
          watchModeSchedulerRef.current.push(turnTimer);

          // (3) 다음 턴까지 대기 시간 계산
          const effectiveDelay = meta.isContinuation
            ? 1500 + Math.random() * 1500 // 연속 발언: 1.5~3초
            : baseDelay;
          const remainingTime = Math.max(1500, effectiveDelay - typingDuration);
          cumulativeDelay +=
            typingDuration + remainingTime + (hasFakeout ? 1000 : 0);
        });
      }

      // watch_stop: 서버에서 중단 신호 (사용자 개입)
      if (e.detail.status === "watch_stop") {
        console.log(`[WATCH] stopped by server: ${e.detail.watchStopReason}`);
        stopWatchLoop();
      }
    };

    window.addEventListener(
      "groupChatStatus",
      handleWatchMode as EventListener,
    );

    return () => {
      window.removeEventListener(
        "groupChatStatus",
        handleWatchMode as EventListener,
      );
      watchModeSchedulerRef.current.forEach((t) => clearTimeout(t));
      // 🎬 V59.0: 비활성 타이머도 cleanup
      if (watchInactivityTimerRef.current) {
        clearTimeout(watchInactivityTimerRef.current);
        watchInactivityTimerRef.current = null;
      }
      if (watchKickTimerRef.current) {
        clearTimeout(watchKickTimerRef.current);
        watchKickTimerRef.current = null;
      }
    };
  }, [stopWatchLoop]);

  // 🎯 V57.0 GATE 3.3: catalog_update SSE 이벤트로 deltaEntries append
  useEffect(() => {
    const handleCatalogUpdate = (
      e: CustomEvent<{
        status: string;
        groupChatId: number;
        deltaEntries?: Array<{
          id: number;
          title: string;
          url: string;
          snippet?: string;
          canonicalUrl?: string;
          trustTier?: string;
          deltaGeneration?: number;
          fetchedAt?: string;
        }>;
      }>,
    ) => {
      if (e.detail.status !== "catalog_update") return;

      const eventGroupChatId = Number(e.detail.groupChatId);
      const currentGroupChatId = Number(groupChatIdRef.current);

      // 🛡️ V60.5 FIX: currentGroupChatId가 없으면 이벤트 detail을 큐에 저장
      if (!currentGroupChatId) {
        console.log(
          `[📋 V57.0] Queuing catalog_update - groupChatId not initialized`,
        );
        watchModeEventQueueRef.current.push({ ...e.detail });
        return;
      }

      if (eventGroupChatId && eventGroupChatId !== currentGroupChatId) {
        console.log(
          `[📋 V57.0] Skipping catalog_update for different groupChat: event=${eventGroupChatId}, current=${currentGroupChatId}`,
        );
        return;
      }

      const deltaEntries = e.detail.deltaEntries || [];
      if (deltaEntries.length > 0) {
        console.log(
          `[📋 V57.0 GATE 3.3] Appending ${deltaEntries.length} deltaEntries to fullCatalog`,
        );
        setFullCatalog((prev) => [...prev, ...deltaEntries]);
      }
    };

    window.addEventListener(
      "groupChatStatus",
      handleCatalogUpdate as EventListener,
    );

    return () => {
      window.removeEventListener(
        "groupChatStatus",
        handleCatalogUpdate as EventListener,
      );
    };
  }, []);

  // 🎯 Step 225 Revised: 메타데이터 페르소나 SSE 이벤트 수신 리스너 (하단 목록용)
  useEffect(() => {
    const handleMetadataPersonas = (
      e: CustomEvent<{
        status: string;
        groupChatId: number;
        personas?: Array<{
          name: string;
          title: string;
          icon: string;
          role: string;
        }>;
      }>,
    ) => {
      // 'metadata_personas' 상태 이벤트만 처리
      if (e.detail.status !== "metadata_personas") return;

      const eventGroupChatId = Number(e.detail.groupChatId);
      const currentGroupChatId = Number(groupChatIdRef.current);

      // 🛡️ V60.5 FIX: currentGroupChatId가 없으면 이벤트 detail을 큐에 저장
      if (!currentGroupChatId) {
        console.log(
          `[📋 Step 225] Queuing metadata_personas - groupChatId not initialized`,
        );
        watchModeEventQueueRef.current.push({ ...e.detail });
        return;
      }

      // 다른 대화방의 이벤트는 무시
      if (eventGroupChatId && eventGroupChatId !== currentGroupChatId) {
        console.log(
          `[📋 Step 225] Skipping metadata_personas for different groupChat: event=${eventGroupChatId}, current=${currentGroupChatId}`,
        );
        return;
      }

      const personas = e.detail.personas || [];
      if (personas.length > 0) {
        console.log(
          `[📋 Step 225] Received ${personas.length} personas for bottom list`,
        );

        // 🎯 Step 225: role → stance 매핑
        const roleToStance = (
          role: string,
        ): "support" | "oppose" | "neutral" | "authority" => {
          switch (role.toLowerCase()) {
            case "protagonist":
              return "support";
            case "antagonist":
              return "oppose";
            case "jester":
              return "neutral";
            case "authority":
              return "authority";
            default:
              return "neutral";
          }
        };

        // 🎯 V11.3: 시스템 태그가 포함된 이름 필터링 (정규식 기반)
        const cleanPersonas = personas.filter((p) => {
          const name = p.name || "";
          // V11.3: 공유 유효성 검사 함수 사용
          if (isInvalidPersonaName(name)) return false;
          // 추가 검사: 시스템 태그 포함 여부
          if (SYSTEM_TAG_NAMES.some((tag) => name.includes(tag))) return false;
          if (name.includes(SYSTEM_TAGS.SPEAKER_PREFIX)) return false;
          if (name.includes(SYSTEM_TAGS.END_SPEAKER)) return false;
          if (name.startsWith("SPEAKER:")) return false;
          if (name.includes("[/")) return false;
          return true;
        });

        // 🎯 Step 225 FIX: 중복 제거 (이름 기준)
        const seenNames = new Set<string>();
        const uniquePersonas = cleanPersonas.filter((p) => {
          const cleaned = cleanAgentName(p.name);
          if (seenNames.has(cleaned)) return false;
          seenNames.add(cleaned);
          return true;
        });

        // 🎯 Step 225 FIX: 페르소나 필드 방어 처리
        const newSpeakerChips = uniquePersonas.slice(0, 12).map((p) => {
          const cleanName = cleanAgentName(p.name || "");
          let safeTitle = p.title || "";
          const safeRole = p.role || "neutral";

          // 🎯 Step 225 FIX: LLM이 title에 stance 키워드를 출력한 경우 fallback 처리
          const stanceKeywords = [
            "protagonist",
            "antagonist",
            "jester",
            "authority",
            "support",
            "oppose",
            "neutral",
          ];
          const lowerTitle = safeTitle.toLowerCase();
          if (
            stanceKeywords.some((kw) => lowerTitle.includes(kw)) ||
            safeTitle === ""
          ) {
            // 기본 직함 생성 (이름 기반)
            safeTitle =
              cleanName.length > 0 ? `${cleanName} 전문가` : "토론 참여자";
          }

          return {
            name: cleanName,
            title: safeTitle,
            reason: safeTitle
              ? `${safeTitle} 관점에서 의견 제시`
              : "토론 참여자",
            stance: roleToStance(safeRole),
            speaker_icon: p.icon || "💬",
            isExisting: false,
            isNew: true,
          };
        });

        if (newSpeakerChips.length > 0) {
          // 🎯 Step 225 FIX: Replace 모드 - 기존 칩 완전 교체 (12개 제한)
          setSpeakerChips(newSpeakerChips);
          console.log(
            `[📋 Step 225] 하단 목록 교체: ${newSpeakerChips.length}명`,
          );
        }
      }
    };

    window.addEventListener(
      "groupChatStatus",
      handleMetadataPersonas as EventListener,
    );

    return () => {
      window.removeEventListener(
        "groupChatStatus",
        handleMetadataPersonas as EventListener,
      );
    };
  }, []);

  // 📚 Pending sources 저장소 (메시지가 아직 없을 때 잠시 보관)
  const pendingSourcesRef = useRef<
    Map<number, Array<{ url: string; title?: string; snippet?: string }>>
  >(new Map());

  // 📚 메시지 sources 업데이트 SSE 이벤트 수신 리스너 (Perplexity 스타일 인라인 인용)
  useEffect(() => {
    const applySourcesWithRetry = (
      messageId: number,
      sources: Array<{ url: string; title?: string; snippet?: string }>,
      retryCount = 0,
    ) => {
      setDisplayedMessages((prev) => {
        const messageExists = prev.some((msg) => msg.id === messageId);

        if (messageExists) {
          console.log(
            `[📚 SOURCES APPLIED] 메시지 ${messageId}에 sources 적용 (retry=${retryCount})`,
          );
          pendingSourcesRef.current.delete(messageId);
          return prev.map((msg) =>
            msg.id === messageId ? { ...msg, sources } : msg,
          );
        }

        // 메시지가 없으면 pending에 저장하고 재시도
        if (retryCount < 5) {
          console.log(
            `[📚 SOURCES PENDING] 메시지 ${messageId} 대기 중 (retry=${retryCount})`,
          );
          pendingSourcesRef.current.set(messageId, sources);
          setTimeout(
            () => applySourcesWithRetry(messageId, sources, retryCount + 1),
            500,
          );
        } else {
          console.log(
            `[📚 SOURCES STORED] 메시지 ${messageId}에 대한 sources 저장됨 (displayedMessages 업데이트 시 적용)`,
          );
          pendingSourcesRef.current.set(messageId, sources);
        }

        return prev;
      });
    };

    const handleMessageSourcesUpdate = (
      e: CustomEvent<{
        groupChatId: number;
        messageId: number;
        sources: Array<{ url: string; title?: string; snippet?: string }>;
      }>,
    ) => {
      const eventGroupChatId = Number(e.detail.groupChatId);
      const currentGroupChatId = Number(groupChatIdRef.current);

      // 다른 대화방의 이벤트는 무시
      if (
        eventGroupChatId &&
        currentGroupChatId &&
        eventGroupChatId !== currentGroupChatId
      ) {
        return;
      }

      const { messageId, sources } = e.detail;

      console.log(
        `[📚 SOURCES EVENT] 메시지 ${messageId}에 ${sources?.length || 0}개 sources 수신`,
      );

      // 재시도 로직으로 sources 적용
      applySourcesWithRetry(messageId, sources);
    };

    window.addEventListener(
      "messageSourcesUpdate",
      handleMessageSourcesUpdate as EventListener,
    );

    return () => {
      window.removeEventListener(
        "messageSourcesUpdate",
        handleMessageSourcesUpdate as EventListener,
      );
    };
  }, []);

  // 🎬 V536.31: agentStreamingComplete SSE 이벤트 수신 - Scene 스크롤 잠금 해제
  // 이것이 가장 신뢰할 수 있는 스트림 완료 신호
  useEffect(() => {
    const handleStreamingComplete = (e: CustomEvent) => {
      const { groupChatId: eventGroupChatId } = e.detail;

      // groupChatId 필터링 (현재 대화방에 해당하는 이벤트만 처리)
      const currentGroupChatId = groupChatIdRef.current;
      if (currentGroupChatId && eventGroupChatId !== currentGroupChatId) {
        return;
      }

      // Scene 스크롤 잠금이 활성화되어 있으면 해제
      if (activeSceneKeyRef.current !== null) {
        console.log(
          `[🎬 V536.31] agentStreamingComplete received, releasing scene lock: ${activeSceneKeyRef.current}`,
        );
        sceneScrollLockActiveRef.current = false;
        activeSceneKeyRef.current = null;
      }
    };

    window.addEventListener(
      "agentStreamingComplete",
      handleStreamingComplete as EventListener,
    );

    return () => {
      window.removeEventListener(
        "agentStreamingComplete",
        handleStreamingComplete as EventListener,
      );
    };
  }, []);

  // 📚 displayedMessages가 변경될 때 pending sources 적용
  useEffect(() => {
    if (pendingSourcesRef.current.size === 0) return;

    const pendingSources = pendingSourcesRef.current;
    let appliedCount = 0;

    setDisplayedMessages((prev) => {
      let updated = prev;
      pendingSources.forEach((sources, messageId) => {
        const messageExists = prev.some((msg) => msg.id === messageId);
        if (messageExists) {
          updated = updated.map((msg) =>
            msg.id === messageId && !msg.sources ? { ...msg, sources } : msg,
          );
          pendingSources.delete(messageId);
          appliedCount++;
        }
      });

      if (appliedCount > 0) {
        console.log(
          `[📚 PENDING SOURCES APPLIED] ${appliedCount}개 메시지에 pending sources 적용`,
        );
        return updated;
      }
      return prev;
    });
  }, [displayedMessages.length]);

  // 🏠 Step 123: 명시적 ViewMode 상태 (데이터 기반 → 상태 기반 렌더링)
  // 'HOME': 뉴스 카드 목록 (Empty State)
  // 'CHAT': 대화 화면
  const [viewMode, setViewMode] = useState<"HOME" | "CHAT">("HOME");
  const viewModeRef = useRef<"HOME" | "CHAT">("HOME");

  // 🎯 계층형 질문 시스템: hierarchicalQuestionsActive ref 동기화
  useEffect(() => {
    hierarchicalQuestionsActiveRef.current = hierarchicalQuestionsActive;
  }, [hierarchicalQuestionsActive]);

  // 🎯 계층형 질문 시스템: viewMode가 CHAT으로 변경될 때 hierarchical subQuestions 확인 및 적용
  const prevViewModeForHierarchicalRef = useRef<"HOME" | "CHAT">("HOME");
  useEffect(() => {
    const prevMode = prevViewModeForHierarchicalRef.current;
    prevViewModeForHierarchicalRef.current = viewMode;

    // HOME → CHAT 전환 시에만 확인
    if (prevMode === "HOME" && viewMode === "CHAT") {
      try {
        const hierarchicalData = sessionStorage.getItem(
          `summon_hierarchical_questions_${embedCode}`,
        );
        if (hierarchicalData) {
          const parsed = JSON.parse(hierarchicalData);
          const age = Date.now() - (parsed.savedAt || 0);

          // 5분 이내에 저장된 유효한 hierarchical questions인지 확인
          if (
            parsed.subQuestions &&
            parsed.subQuestions.length > 0 &&
            age < 5 * 60 * 1000
          ) {
            console.log(
              "[🎯 Hierarchical] Applying subQuestions as suggested questions:",
              parsed.subQuestions.length,
              "items",
            );
            setCurrentSuggestedQuestions(parsed.subQuestions);
            setHierarchicalQuestionsActive(true);
            hierarchicalQuestionsActiveRef.current = true;
            suggestedQuestionsReceivedAtRef.current = Date.now();
            return;
          }
        }
      } catch (e) {
        /* ignore */
      }

      // hierarchical questions가 없으면 기본 상태
      setHierarchicalQuestionsActive(false);
      hierarchicalQuestionsActiveRef.current = false;
    }

    // CHAT → HOME 전환 시 hierarchical questions 데이터 정리
    // 🎬 V534.2: editingFanficId는 여기서 초기화하지 않음 (handleGoHome에서만 초기화)
    // viewMode useEffect는 보관함 불러오기 등 다른 경로로도 트리거될 수 있어서 너무 공격적
    if (prevMode === "CHAT" && viewMode === "HOME") {
      sessionStorage.removeItem(`summon_hierarchical_questions_${embedCode}`);
      setHierarchicalQuestionsActive(false);
      hierarchicalQuestionsActiveRef.current = false;
      console.log(
        "[🎯 Hierarchical] Cleared hierarchical questions on return to HOME",
      );
    }
  }, [viewMode, embedCode]);

  // 🔑 Step 126: 세션 기반 캐시 분리 - 각 대화방마다 고유한 chatSessionId
  // 새 대화 시작 시 갱신되어 이전 대화방 캐시와 분리됨
  const [chatSessionId, setChatSessionId] = useState<string>(
    () => `chat_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
  );
  const chatSessionIdRef = useRef<string>(chatSessionId);

  // 🛡️ Step 126: 세션 시작 타임스탬프 - 이 시간 이후의 메시지만 표시
  // 서버가 DELETE 완료 전에 이전 메시지를 반환해도 필터링됨
  const [sessionStartTime, setSessionStartTime] = useState<number>(() =>
    Date.now(),
  );
  const sessionStartTimeRef = useRef<number>(sessionStartTime);

  // 🛡️ Step 126: Session Epoch Guard - 늦게 도착하는 응답 폐기용
  // 세션이 바뀔 때마다 epoch가 증가하여, 이전 세션의 mutation 응답을 무시
  const sessionEpochRef = useRef<number>(0);

  // 📖 V537.4: 보관함 로드 플래그 - Step126 reset이 보관함 복원을 덮어쓰지 않도록 보호
  const isLoadingFromArchiveRef = useRef<boolean>(false);

  // chatSessionIdRef를 항상 최신 상태로 유지
  useEffect(() => {
    chatSessionIdRef.current = chatSessionId;
  }, [chatSessionId]);

  // 🔑 Step 126+154: chatSessionId가 변경되면 모든 로컬 상태 초기화
  // (handleGoHome에서도 동일한 작업을 하지만, 이중 안전장치)
  const prevChatSessionIdRef = useRef<string>(chatSessionId);
  useEffect(() => {
    if (prevChatSessionIdRef.current !== chatSessionId) {
      // 📖 V537.4: 보관함 로드 중이면 상태 리셋 건너뛰기 - 복원된 데이터 보호
      if (isLoadingFromArchiveRef.current) {
        console.log(
          `[🔑 Step 126+154] chatSessionId changed BUT skipping reset (archive loading in progress)`,
        );
        prevChatSessionIdRef.current = chatSessionId;
        return;
      }

      console.log(
        `[🔑 Step 126+154] chatSessionId changed: ${prevChatSessionIdRef.current} -> ${chatSessionId}, clearing local state`,
      );
      prevChatSessionIdRef.current = chatSessionId;
      // 로컬 메시지 상태 초기화
      setDisplayedMessages([]);
      messageQueueRef.current = [];
      queuedIdsRef.current.clear();
      isProcessingQueueRef.current = false;
      lastDisplayedIdRef.current = 0;
      // perspectives 관련 상태도 초기화
      setPerspectivesByMessage({});
      setPerspectiveAvailabilityByMessage({});
      setCurrentPerspective({});
      setFailedPerspectiveIds([]);
      setPerspectiveReplies({});
      setSpeakerChips([]);
      speakersLoadedRef.current = false;
      // 🔐 V62.1: Watch Mode 턴 상태 초기화 (이전 대화방 메시지가 새 방에서 보이지 않도록)
      setWatchModeTurns([]);
      setWatchModeScript(null);
      setCurrentTurnIndex(0);
      // 🎯 Step 154 FINAL: 추천질문 상태도 초기화 (이전 대화방의 질문이 남지 않도록)
      setCurrentDeepDiveQuestions(null);
      setHasNoSearchResults(false);

      // 🎯 Step 160: 추천 질문 grace period 체크 - 방금 수신됐으면 보존
      const now = Date.now();
      const timeSinceReceived = now - suggestedQuestionsReceivedAtRef.current;
      const GRACE_PERIOD_MS = 3000;

      if (
        timeSinceReceived < GRACE_PERIOD_MS &&
        currentSuggestedQuestions.length > 0
      ) {
        console.log(
          `[🎯 Step 160] chatSessionId changed, BUT preserving suggestedQuestions (received ${timeSinceReceived}ms ago)`,
        );
        // suggestedQuestion만 초기화, currentSuggestedQuestions는 보존
        setSuggestedQuestion(null);
      } else {
        // 🆕 FINAL FIX: chatSessionId 변경 시 추천 질문 확실히 초기화 (홈페이지 직접 질문 시에도 적용)
        setSuggestedQuestion(null);
        setCurrentSuggestedQuestions([]);
        try {
          sessionStorage.removeItem(`summon_suggested_questions_${embedCode}`);
        } catch (e) {
          /* ignore */
        }
      }
    }
  }, [chatSessionId, embedCode]);

  // viewModeRef를 항상 최신 상태로 유지 (SSE 핸들러용)
  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  // 🎭 Perspectives 상태 관리
  const [perspectivesByMessage, setPerspectivesByMessage] = useState<
    Record<number, PersonaMetadata[]>
  >({});
  const [
    perspectiveAvailabilityByMessage,
    setPerspectiveAvailabilityByMessage,
  ] = useState<Record<number, Record<string, boolean>>>({});
  const [loadingPerspectives, setLoadingPerspectives] = useState(false);
  const [currentPerspective, setCurrentPerspective] = useState<
    Record<number, PersonaMetadata | null>
  >({});
  const [failedPerspectiveIds, setFailedPerspectiveIds] = useState<number[]>(
    [],
  ); // ✅ Set 대신 배열 사용

  // 🗣️ Perspective replies (1인칭 토론 답변) - 🎬 시나리오 작가 모드: dialogue 즉시 표시
  const [perspectiveReplies, setPerspectiveReplies] = useState<
    Record<
      number,
      Array<{ persona: string; role: string; reply: string; color: string }>
    >
  >({});

  // 🚫 DISABLED: Ghost Wallet - Gamified Prediction Market (이 버전에서 제외)
  // const ghostWallet = useGhostWallet();
  const ghostWallet = { userId: null, fetchTodayBetsCount: null }; // Stub
  const [bettingNews, setBettingNews] = useState<{
    newsId: string;
    newsTitle: string;
    cleanTitle?: string;
    sideA: string;
    sideB: string;
    briefingA?: string;
    briefingB?: string;
    initialChoice: "A" | "B";
  } | null>(null);
  const [showBetHistory, setShowBetHistory] = useState(false);
  // const [newsOddsCache, setNewsOddsCache] = useState<Record<string, NewsOdds>>({});
  const [newsOddsCache, setNewsOddsCache] = useState<Record<string, any>>({}); // Stub
  const [currentNewsForBetting, setCurrentNewsForBetting] =
    useState<NewsItem | null>(null);

  // 🔮 Palantir Prediction - 대화방 내 예측 기능
  const [palantirRoundData, setPalantirRoundData] = useState<{
    id: number;
    currentPrice: number;
    priceChangePercent: number;
    targetDate: string;
    targetPriceCondition: string;
  } | null>(null);
  const [isPalantirPredictionModalOpen, setIsPalantirPredictionModalOpen] =
    useState(false);

  // 🎯 Auto-Provoker: 메인 토론 입력창 타이핑 애니메이션 상태
  const [autoProvokerGhostText, setAutoProvokerGhostText] = useState("");
  const [autoProvokerKeywordIndex, setAutoProvokerKeywordIndex] = useState(0);
  const [autoProvokerPhase, setAutoProvokerPhase] = useState<
    "typing" | "pausing" | "deleting" | "waiting"
  >("waiting");
  const [showUnverifiedBadge, setShowUnverifiedBadge] = useState(false);
  const [isHandAnimating, setIsHandAnimating] = useState(false);
  const [showQuestionList, setShowQuestionList] = useState(false); // 🎯 Step 16v2: 질문 목록 팝업
  const [showSuggestedQuestionsSheet, setShowSuggestedQuestionsSheet] =
    useState(false); // 🎯 Step 224: 바텀 시트
  const [isCustomInputMode, setIsCustomInputMode] = useState(false); // 🎯 Step 224: 직접 입력 모드
  const [customQuestionInput, setCustomQuestionInput] = useState(""); // 🎯 Step 224: 직접 입력 텍스트

  // 🎯 Step 206: 모바일 UI 개편
  const [showDisclaimerSheet, setShowDisclaimerSheet] = useState(false); // 통합 고지 Bottom Sheet
  const autoProvokerAnimationRef = useRef<NodeJS.Timeout | null>(null);

  // 🎬 V94.0: Director Mode - 편집 모드 상태
  const [isDirectorMode, setIsDirectorMode] = useState(false); // 편집 모드 활성화 여부
  const [directorEditedMessages, setDirectorEditedMessages] = useState<
    Record<
      number,
      {
        content?: string;
        senderName?: string;
        position?: "left" | "right";
        deleted?: boolean;
        textColor?: string; // 📖 V136.6: 웹소설 포맷 대사 텍스트 색상
        narrationColor?: string; // 📖 V136.14: 웹소설 포맷 지문 색상
      }
    >
  >({}); // 편집된 메시지 내용
  const [originalMessagesSnapshot, setOriginalMessagesSnapshot] = useState<
    Message[]
  >([]); // 취소 시 복원용 원본
  const [originalWatchTurnsSnapshot, setOriginalWatchTurnsSnapshot] = useState<
    WatchModeTurn[]
  >([]); // V132.1: Watch Mode 취소 시 복원용
  // 🎬 V133.7: Director Mode 진입 전 각 메시지 버블의 렌더링 높이 저장
  const [bubbleHeightsSnapshot, setBubbleHeightsSnapshot] = useState<
    Record<number, number>
  >({});

  // 🎬 V94.0: Director Mode - 이름/위치 변경 캐스케이드 다이얼로그
  const [cascadeDialog, setCascadeDialog] = useState<{
    type: "name" | "position";
    messageId: number;
    originalName?: string;
    newName?: string;
    newPosition?: "left" | "right";
  } | null>(null);

  // 🎬 V133.3: 정렬 판별 헬퍼 함수 - 저장/렌더링에서 공유 사용
  // displayedMessages용 (일반 채팅 메시지)
  const computeMessageAlignment = useCallback(
    (msg: {
      agentId?: number | null;
      agentName?: string | null;
      senderName?: string | null;
      senderId?: string | null;
      content?: string | null;
      isContextBriefing?: boolean;
      isSummonedByUser?: boolean;
      analysisResult?: { isSummonedByUser?: boolean };
      metadata?: {
        speakerPosition?: "left" | "right";
        isContextBriefing?: boolean;
      };
    }): "left" | "right" => {
      // 1. 배경 설명 메시지 체크
      const isContextBriefing =
        msg.isContextBriefing === true ||
        (msg.metadata as any)?.isContextBriefing === true;

      // 2. Verdict 메시지 체크 (【캐릭터명】 패턴)
      const verdictName = !msg.senderName
        ? extractCharacterNameFromMessage(msg.content || "")
        : null;
      const isVerdictMessage = !!verdictName;

      // 3. 앵커 티저 체크
      const hasAnchorMeta = msg.agentName === "🎙️ 진행자";
      const isLegacyAnchorPattern =
        !msg.agentName &&
        !msg.senderId &&
        !msg.agentId &&
        msg.content &&
        (msg.content.includes("시작합니다") ||
          msg.content.includes("알아보겠습니다") ||
          msg.content.includes("따져보겠습니다") ||
          msg.content.includes("입장을 들어보겠습니다") ||
          msg.content.includes("검증하겠습니다") ||
          msg.content.includes("흥미로운 상황입니다") ||
          msg.content.includes("답변을") ||
          msg.content.includes("관계자들 입장"));
      const isAnchorTeaser =
        !isVerdictMessage && (hasAnchorMeta || isLegacyAnchorPattern);

      // 4. 시스템 메시지 체크
      const isSystemMessage =
        msg.agentName === "System" ||
        (msg.content && msg.content.startsWith("🚫"));

      // 5. Scene Break 체크
      const isSceneBreak =
        msg.senderName === "Scene Break" ||
        (msg.content && /^---\s*Scene\s+\d+\s*---$/i.test(msg.content));

      // 6. 사용자 메시지 체크
      const isUser =
        !msg.agentId &&
        !isVerdictMessage &&
        !isAnchorTeaser &&
        !isSystemMessage &&
        !isContextBriefing &&
        !isSceneBreak;

      // 7. 사용자 선택/소환 체크
      const isUserSelection = msg.senderId === "user-selection";
      const isUserSummoned =
        !!msg.isSummonedByUser ||
        (msg.analysisResult as any)?.isSummonedByUser === true;

      // 8. 최종 정렬 결정 (렌더링 로직과 동일: 9692 라인)
      const defaultRightAligned =
        (isUser || isAnchorTeaser || isUserSelection || isUserSummoned) &&
        !isContextBriefing;
      return defaultRightAligned ? "right" : "left";
    },
    [],
  );

  // 🎬 V98.7: Three-Step Scenario Flow - 확장 필드 상태
  const [isScenarioExpanded, setIsScenarioExpanded] = useState(false);
  const [scenarioFields, setScenarioFields] = useState({
    title: "", // 🎬 V155.2: 시나리오 제목 (예: "정국 vs 원영 vs 유진 코미디")
    time: "",
    location: "",
    worldview: "",
    plot: "",
    coreSituation: "", // 🎬 V116.0: Director's Situation Priority
    // 🎬 V524-L.2: Narrative State Management - 서사 상태 추적
    narrativeState: {
      eventRegistry: {} as Record<string, "COMPLETED" | "ONGOING">, // 완료된 이벤트
      sceneAnchor: { location: "", time: "", isLocked: false }, // 현재 장면 고정 정보
      characterStates: {} as Record<string, string>, // 캐릭터 관계 상태
      lastUpdatedScene: 0, // 마지막 업데이트된 씬 번호
    },
  });
  const [isScenarioFieldsLoading, setIsScenarioFieldsLoading] = useState(false);

  // 🎬 V524-L.2 Improved: Narrative State Updater - 실제 캐릭터명 기반 상태 추출
  const updateNarrativeStateFromScene = useCallback((sceneContent: string, sceneNumber: number, characterNames?: string[]) => {
    setScenarioFields(prev => {
      const currentState = prev.narrativeState || {
        eventRegistry: {} as Record<string, "COMPLETED" | "ONGOING">,
        sceneAnchor: { location: "", time: "", isLocked: false },
        characterStates: {} as Record<string, string>,
        lastUpdatedScene: 0
      };
      
      // 🏠 장소 추출 (AI 출력에서 직접 추출 또는 폼 값 사용)
      const locationPatterns = [
        /(?:장소|곳)(?:는|은|:)?s*['"]?([가-힣A-Za-z0-9 ]+)['"]?/,
        /(?:버스 ?정류장|별장|카페|사무실|원룸|집|호텔|공원|학교|대학교)/gi,
        /at (?:the )?([A-Za-z ]+)/i
      ];
      
      let extractedLocation = prev.location || "";
      for (const pattern of locationPatterns) {
        const match = sceneContent.match(pattern);
        if (match) {
          extractedLocation = match[1] || match[0];
          break;
        }
      }
      
      // 시간 추출
      const timePatterns = [
        /(?:늦은 ?밤|아침|점심|저녁|밤|새벽|오후|오전)/gi,
        /(?:morning|afternoon|evening|night|midnight|dawn)/gi
      ];
      let extractedTime = prev.time || "";
      for (const pattern of timePatterns) {
        const match = sceneContent.match(pattern);
        if (match) {
          extractedTime = match[0];
          break;
        }
      }
      
      // 씬 1에서 장소/시간 고정
      if (sceneNumber === 1 || !currentState.sceneAnchor.isLocked) {
        currentState.sceneAnchor = {
          location: extractedLocation,
          time: extractedTime,
          isLocked: true // 첫 씬 후 장소 고정
        };
      }
      
      // 📋 캐릭터 등장 감지 - 실제 이름 추출
      // 패턴: "XXX(이/가) 들어왔다/나타났다" 또는 "낯선 XXX"
      const koreanAppearancePatterns = [
        /([가-힣]{2,6})(이|가)s*(들어왔|나타났|등장했|문을 열)/g,
        /낯선s*(여자|남자|사람|인물)(?:[가-힣]*s*([가-힣]{2,6}))?/g,
        /"([가-힣]{2,6})!?s*여기서s*뭐s*해/g, // "XXX! 여기서 뭐 해?"
        /([가-힣]{2,6})(이|가)s*활짝s*열/g // XXX가 활짝 열며
      ];
      
      const englishAppearancePatterns = [
        /([A-Z][a-z]+)s*(entered|appeared|walked in|burst in)/g,
        /as*(stranger|woman|man)(?:s*nameds*([A-Z][a-z]+))?/gi
      ];
      
      const detectedCharacters = new Set<string>();
      
      // 한국어 패턴
      for (const pattern of koreanAppearancePatterns) {
        let match;
        while ((match = pattern.exec(sceneContent)) !== null) {
          const charName = match[1] || match[2];
          if (charName && charName.length >= 2 && charName.length <= 6) {
            // 일반 명사 제외 (여자, 남자, 사람 등)
            if (!['여자', '남자', '사람', '인물', '그녀', '그', '문'].includes(charName)) {
              detectedCharacters.add(charName);
            }
          }
        }
      }
      
      // 영어 패턴
      for (const pattern of englishAppearancePatterns) {
        let match;
        while ((match = pattern.exec(sceneContent)) !== null) {
          const charName = match[1] || match[2];
          if (charName && !['stranger', 'woman', 'man', 'a'].includes(charName.toLowerCase())) {
            detectedCharacters.add(charName);
          }
        }
      }
      
      // 새로 감지된 캐릭터를 이벤트 레지스트리에 추가
      detectedCharacters.forEach(charName => {
        const eventKey = `${charName}_등장`; // 예: "수현_등장"
        if (!currentState.eventRegistry[eventKey]) {
          currentState.eventRegistry[eventKey] = "COMPLETED";
          console.log(`[🎬 V524-L.2] 새 캐릭터 등장 감지: ${charName}`);
        }
      });
      
      // 🎬 V524-L.3: 주요 이벤트 자동 감지 및 COMPLETED 등록
      // 이벤트가 한 번 발생하면 COMPLETED로 등록하여 반복 방지
      const eventPatterns: Array<{ pattern: RegExp; eventKey: string }> = [
        // 펜던트/아이템 발광
        { pattern: /펜던트.{0,20}(빛|발광|반짝|새어|번쩍)/gi, eventKey: "펜던트_발광" },
        { pattern: /pendant.{0,20}(glow|light|shine|flash)/gi, eventKey: "펜던트_발광" },
        // 손 잡기
        { pattern: /(손을|손에).{0,10}(잡|쥐|꽉|움켜)/gi, eventKey: "손_잡기" },
        { pattern: /(hold|grab|clasp).{0,10}hand/gi, eventKey: "손_잡기" },
        // 지켜주겠다 약속
        { pattern: /지켜(주|줄)겠?다?|보호해|守る/gi, eventKey: "보호_약속" },
        { pattern: /protect you|keep you safe/gi, eventKey: "보호_약속" },
        // 눈물/감동
        { pattern: /눈물.{0,10}(글썽|흘|떨어|닦)/gi, eventKey: "눈물_흘림" },
        { pattern: /tear.{0,10}(eye|face|cheek|roll|wipe)/gi, eventKey: "눈물_흘림" },
        // 포옹
        { pattern: /(안|끌어안|품에|가슴에).{0,10}(았|았다|안음|껴안)/gi, eventKey: "포옹" },
        { pattern: /(hug|embrace|hold.{0,5}close)/gi, eventKey: "포옹" },
        // 키스
        { pattern: /(입술|키스|뽀뽀).{0,10}(맞|닿|했|가까)/gi, eventKey: "키스" },
        { pattern: /(kiss|lip.{0,5}touch)/gi, eventKey: "키스" },
        // 고백
        { pattern: /(좋아해|사랑해|사귀|연인)/gi, eventKey: "고백" },
        { pattern: /(I love you|I like you|be my|dating)/gi, eventKey: "고백" },
      ];
      
      for (const { pattern, eventKey } of eventPatterns) {
        if (pattern.test(sceneContent)) {
          if (!currentState.eventRegistry[eventKey]) {
            currentState.eventRegistry[eventKey] = "COMPLETED";
            console.log(`[🎬 V524-L.3] 이벤트 자동 감지: ${eventKey}`);
          }
        }
      }
      
      // 💕 관계 상태 감지 - 실제 캐릭터명 사용
      const relationshipPatterns = [
        /([가-힣]{2,6})(씨|아|야)?,?s*(저랑|나랑)?s*(사귈래|좋아해)/g,
        /([가-힣]{2,6})(을|를)s*(좋아|사랑)/g,
        /Is*(love|like)s*([A-Z][a-z]+)/gi
      ];
      
      // 고백/수락 감지
      if (/사귈래|좋아해|연인|커플|dating|love you|together/i.test(sceneContent)) {
        // 등장 인물들의 이름을 사용 (전달된 characterNames 또는 감지된 캐릭터)
        const chars = characterNames && characterNames.length >= 2 
          ? characterNames.slice(0, 2) 
          : Array.from(detectedCharacters).slice(0, 2);
        
        if (chars.length >= 2) {
          const relationKey = `${chars[0]}_${chars[1]}`;
          currentState.characterStates[relationKey] = "연인 관계 확정";
        } else if (chars.length === 1) {
          // 단일 캐릭터의 경우 - 상대방은 "주인공"으로 가정
          currentState.characterStates[`${chars[0]}_주인공`] = "연인 관계 확정";
        }
      }
      
      currentState.lastUpdatedScene = sceneNumber;
      
      console.log(`[🎬 V524-L.2] NarrativeState updated for Scene ${sceneNumber}:`, {
        events: Object.keys(currentState.eventRegistry),
        anchor: currentState.sceneAnchor.location,
        charStates: currentState.characterStates
      });
      
      return {
        ...prev,
        narrativeState: currentState
      };
    });
  }, []);

  const [scenarioAutoRecommendCooldown, setScenarioAutoRecommendCooldown] =
    useState(0); // 남은 초
  const scenarioCooldownTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [scenarioTargetTokens, setScenarioTargetTokens] = useState(4000); // 🎬 V265.0: 토큰 수 조절 (1000-8000, 콘텐츠 길이 제어)
  const [scenarioTargetTurns, setScenarioTargetTurns] = useState(12); // 🎬 V510.1: 턴 수 기본값

  // 🎬 V126.0: Textarea refs for auto-resize during AI typing animation
  const scenarioTimeRef = useRef<HTMLTextAreaElement>(null);
  const scenarioLocationRef = useRef<HTMLTextAreaElement>(null);
  const scenarioWorldviewRef = useRef<HTMLTextAreaElement>(null);
  const scenarioPlotRef = useRef<HTMLTextAreaElement>(null);

  // 🎬 V115.2: Director's Note - 통합 연출 엔진
  const [showDirectorsNote, setShowDirectorsNote] = useState(false); // Director's Note 팝업 표시
  const [directorsNoteFields, setDirectorsNoteFields] = useState({
    coreSituation: "", // 연출하고 싶은 핵심 상황
    time: "",
    location: "",
    plot: "",
    worldview: "", // 🎬 V118.0: 세계관 필드 복구
  });
  const [directorsNoteNewCharacter, setDirectorsNoteNewCharacter] =
    useState(""); // 새 인물 입력
  const [isDirectorsNoteAILoading, setIsDirectorsNoteAILoading] =
    useState(false); // AI 추천 로딩 상태
  const [lastScenarioSettingsHash, setLastScenarioSettingsHash] = useState(""); // 설정 변경 감지용 해시
  // 🎬 V540: 전개 방식 8종 (Scene Development Mode) - AI 추천 버튼과 통합
  const [sceneDevelopmentMode, setSceneDevelopmentMode] = useState<
    "deepen" | "progress" | "relocate" | "timeskip" | "event" | "perspective" | "conclude" | "finale"
  >("deepen");
  const [showAIRecommendOptions, setShowAIRecommendOptions] = useState(false); // AI 추천 옵션 드롭다운 표시
  // 🎬 V131.0: Director's Note 초기값 저장 (리셋용)
  const [initialDirectorsNoteFields, setInitialDirectorsNoteFields] = useState({
    coreSituation: "",
    time: "",
    location: "",
    plot: "",
    worldview: "",
  });
  // 🎬 V544: 이전 씬 설정값 저장 (placeholder용)
  const [previousSceneSettings, setPreviousSceneSettings] = useState({
    coreSituation: "",
    worldview: "",
    plot: "",
  });
  // 🎬 V544: AI 추천에서 선택된 전개 방식 (하단 버튼 활성화용)
  const [selectedDevelopmentMode, setSelectedDevelopmentMode] = useState<
    "deepen" | "progress" | "relocate" | "timeskip" | "event" | "perspective" | "conclude" | "finale" | null
  >(null);

  // 🎬 V108.0: Episodic Storytelling & Context Bridge
  const SCENE_TURN_THRESHOLD = 12; // Scene 종료 기준 턴 수 (10-15턴 중간값)
  const [currentSceneNumber, setCurrentSceneNumber] = useState(1); // 현재 Scene 번호
  const [turnsInCurrentScene, setTurnsInCurrentScene] = useState(0); // 현재 Scene의 턴 수
  // 🎬 V161.9: showSceneTransition 삭제됨 - Scene 전환 팝업 기능 제거
  const [sceneHistory, setSceneHistory] = useState<
    Array<{
      id: string; // 🎬 V117.0: 고유 Scene ID
      sceneNumber: number;
      summary: string; // LLM이 생성한 Scene 요약
      keyConflict: string; // 핵심 갈등
      characterRelations: string; // 인물 관계
      cliffhanger: string; // Scene 종료 시 클리프행어
      settings: {
        time: string;
        location: string;
        worldview: string;
        plot: string;
        coreSituation: string;
      }; // 🎬 V117.0: coreSituation 추가
      characters: string[]; // 🎬 V117.0: 해당 Scene의 캐릭터 목록
      messageStartIndex: number; // 해당 Scene의 시작 메시지 인덱스
      messageEndIndex: number; // 해당 Scene의 종료 메시지 인덱스
      genre?: ScenarioGenre; // 🎬 V161.0: Scene별 장르 저장
      fanficOptions?: FanficOptions; // 🎬 V161.0: Scene별 창작 옵션 저장
    }>
  >([]); // Scene 히스토리

  // 🎬 V162.8: Scene Break 마커 (watchModeTurns 인덱스 기준)
  // 각 값은 해당 Scene이 끝나는 watchModeTurns 인덱스 (exclusive end)
  // 예: [10, 25] → Scene 1: turns 0-9, Scene 2: turns 10-24, Scene 3: turns 25+
  const [sceneBreakMarkers, setSceneBreakMarkers] = useState<number[]>([]);

  // 🎬 V117.0: Scene Focus & Navigation
  const [focusedSceneIndex, setFocusedSceneIndex] = useState<number | null>(
    null,
  ); // 포커스된 Scene 인덱스 (null = 새 Scene 모드)
  const [directorsNoteMode, setDirectorsNoteMode] = useState<"new" | "edit">(
    "new",
  ); // Director's Note 모드
  const [regeneratingSceneIndex, setRegeneratingSceneIndex] = useState<
    number | null
  >(null); // 🎬 V119.0: 재생성 중인 Scene 인덱스
  const pendingSubsequentMessagesRef = useRef<typeof displayedMessages>([]); // 🎬 V119.0: 재생성 시 후속 Scene 메시지 보관
  const pendingSubsequentScenesRef = useRef<typeof sceneHistory>([]); // 🎬 V119.0: 재생성 시 후속 Scene 객체 전체 보관
  const regenerationStartIndexRef = useRef<number | null>(null); // 🎬 V119.2: 재생성 시작 인덱스 (null = 재생성 아님)
  const regenerationJustCompletedRef = useRef<boolean>(false); // 🎬 V563.4: 재생성 직후 플래그 - Step 126 필터링 일시 건너뛰기
  const regenerationBackupRef = useRef<{ messages: typeof displayedMessages; scenes: typeof sceneHistory } | null>(null); // 🎬 V552.2: 재생성 실패 시 복원용 백업
  const [pendingSceneSummary, setPendingSceneSummary] = useState<{
    summary: string;
    keyConflict: string;
    characterRelations: string;
    cliffhanger: string;
  } | null>(null); // 생성 중인 Scene 요약 (전체 구조)
  const [isGeneratingSceneSummary, setIsGeneratingSceneSummary] =
    useState(false);
  // 🎬 V161.9: lastTransitionShownForSceneRef 삭제됨 - Scene 전환 팝업 기능 제거

  // 🎯 Step 58: 첫 질문 (후속 질문 맥락 유지용) - V108.0 Scene API에서 사용
  const [originalTopic, setOriginalTopic] = useState<string | null>(null);

  // 🎬 V94.0: Director Mode 진입 시 Watch Mode 취소 (기존 메시지는 유지)
  useEffect(() => {
    if (isDirectorMode && groupChatId) {
      // Watch Mode 타이머 정리 (진행 중인 스케줄링만 중단, 기존 메시지는 유지)
      watchModeSchedulerRef.current.forEach((t) => clearTimeout(t));
      watchModeSchedulerRef.current = [];

      // 서버에 Watch Mode 취소 요청
      fetch("/api/watch/cancel", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(guestToken ? { Authorization: `Bearer ${guestToken}` } : {}),
        },
        body: JSON.stringify({
          groupChatId,
          guestToken,
        }),
      })
        .then((res) => {
          if (res.ok) {
            console.log(
              "[🎬 Director Mode] Watch Mode 취소 완료 (기존 메시지 유지)",
            );
          }
        })
        .catch((err) => {
          console.error("[🎬 Director Mode] Watch Mode 취소 실패:", err);
        });
    }
  }, [isDirectorMode, groupChatId, guestToken]);

  const mainInputRef = useRef<HTMLTextAreaElement>(null);
  const replyInputRef = useRef<HTMLTextAreaElement>(null); // 🎯 Step 208: 전용 reply textarea ref

  // 🎯 자동 높이 조절: messageInput 변경 시 textarea 높이 자동 조절 (손버튼 등 프로그래밍 방식 입력 지원)
  useEffect(() => {
    if (mainInputRef.current) {
      const textarea = mainInputRef.current;
      if (messageInput.length === 0) {
        textarea.style.height = "48px";
      } else {
        textarea.style.height = "48px"; // 먼저 최소 높이로 리셋
        const maxHeight = 120;
        const newHeight = Math.min(textarea.scrollHeight, maxHeight);
        textarea.style.height = `${newHeight}px`;
      }
    }
  }, [messageInput]);

  // ✋ Shadow Provoker v2: 항상 표시되는 손 아이콘 + 2모드 클릭 (shuffle/insert)
  const [provokerQueue, setProvokerQueue] = useState<ProvokerQueueItem[]>([]);
  const [provokerIndex, setProvokerIndex] = useState(0);
  const [suggestedQuestion, setSuggestedQuestion] =
    useState<SuggestedQuestion | null>(null);
  const [lastPerspectivesCache, setLastPerspectivesCache] = useState<string[]>(
    [],
  );
  const provokerQueueLoadedRef = useRef(false);

  // 📈 Stock Search - 종목 검색 기능
  const [stockSearchQuery, setStockSearchQuery] = useState("");
  const [isSearchingStock, setIsSearchingStock] = useState(false);
  const [searchedTicker, setSearchedTicker] = useState<string | null>(null);
  const [searchedCompanyName, setSearchedCompanyName] = useState<string>("");
  const [stockSearchResults, setStockSearchResults] = useState<
    Array<{ symbol: string; shortname: string; exchange: string }>
  >([]);
  const [showStockDropdown, setShowStockDropdown] = useState(false);
  const stockSearchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // 📈 Stock Prediction - 주식 예측 기능
  const [stockQuoteData, setStockQuoteData] = useState<{
    ticker: string;
    currentPrice: number;
    changePercent: number;
    companyName: string;
  } | null>(null);
  const [isStockPredictionModalOpen, setIsStockPredictionModalOpen] =
    useState(false);

  // 🎯 Daily Quest: Today's bet count
  const [todayBetsCount, setTodayBetsCount] = useState<number>(0);

  // 🎯 Daily Quest: Category-based bet tracking (5 categories: game, tech, popcorn, money, arena)
  const [betCategoriesCompleted, setBetCategoriesCompleted] = useState<
    Record<string, boolean>
  >({
    game: false,
    tech: false,
    popcorn: false,
    money: false,
    arena: false,
  });

  // Fetch today's bets count on mount and after betting
  useEffect(() => {
    if (ghostWallet.fetchTodayBetsCount) {
      ghostWallet.fetchTodayBetsCount().then(setTodayBetsCount);
    }
  }, [ghostWallet.fetchTodayBetsCount, ghostWallet.user?.totalBets]);

  // 📊 Analytics v2: 초기화 및 페이지뷰 추적
  useEffect(() => {
    initAnalytics();
    trackPageView("/callnask");
  }, []);

  // 📊 Analytics v2: 탭 변경 추적
  useEffect(() => {
    trackTabSelect(activeTab);
  }, [activeTab]);

  // 📊 Analytics v2: 손아이콘 표시 추적 (suggestedQuestion이 생길 때)
  useEffect(() => {
    if (suggestedQuestion) {
      trackHandShown(activeTab);
    }
  }, [suggestedQuestion, activeTab]);

  // 🎯 Fetch and match today's bets to categories
  // Track a version to trigger refresh when bets are placed
  const [betCategoryRefreshTrigger, setBetCategoryRefreshTrigger] = useState(0);

  useEffect(() => {
    const matchBetsToCategories = async () => {
      if (!ghostWallet.fetchTodayBetNewsIds) return;

      const todayBetNewsIds = await ghostWallet.fetchTodayBetNewsIds();
      if (todayBetNewsIds.length === 0) {
        setBetCategoriesCompleted({
          game: false,
          tech: false,
          popcorn: false,
          money: false,
          arena: false,
        });
        return;
      }

      // Match newsIds against current news by category
      const completedCategories: Record<string, boolean> = {
        game: false,
        tech: false,
        popcorn: false,
        money: false,
        arena: false,
      };

      // Check each category's news with country parameter
      const categoriesToCheck = ["game", "tech", "popcorn", "money", "arena"];
      for (const categoryId of categoriesToCheck) {
        try {
          const res = await fetch(
            `/api/news/category/${categoryId}?country=${selectedCountry}`,
          );
          if (res.ok) {
            const data = await res.json();
            const categoryNews = data.news || [];
            // Check if any bet newsId matches this category's news
            const hasMatchingBet = categoryNews.some((news: NewsItem) =>
              todayBetNewsIds.includes(news.id),
            );
            if (hasMatchingBet) {
              completedCategories[categoryId] = true;
            }
          }
        } catch (err) {
          console.log(
            `[Daily Quest] Failed to check category ${categoryId}:`,
            err,
          );
        }
      }

      setBetCategoriesCompleted(completedCategories);
    };

    matchBetsToCategories();
  }, [
    ghostWallet.fetchTodayBetNewsIds,
    selectedCountry,
    betCategoryRefreshTrigger,
  ]);

  // 🎭 Step 46: Interactive Speaker Chips - 토론 참여자 + 추천 인물
  interface RecommendedSpeaker {
    name: string;
    title: string;
    reason: string;
    stance: "support" | "oppose" | "neutral" | "authority";
    speaker_icon: string;
    isExisting: boolean;
    isNew?: boolean;
    // 🎯 Step 210: 점진적 활성화용 추가 필드
    searchedEvidence?: { title: string; snippet: string; url: string }[];
    useProxyCharacter?: boolean;
    // 🎯 V80.6: speakerId 기반 매칭용
    speakerId?: string;
  }
  const [speakerChips, setSpeakerChips] = useState<RecommendedSpeaker[]>([]);
  const [loadingSpeakers, setLoadingSpeakers] = useState(false);
  const [expandingSpeaker, setExpandingSpeaker] = useState<string | null>(null);
  const [knowledgePoolId, setKnowledgePoolId] = useState<string | null>(null); // 🧠 Step 51 Fix: Deep Search용 Pool ID

  // 🎯 Step 210: 스피커 칩 점진적 활성화 시스템
  // clickCounts: 스피커별 클릭 횟수 추적
  // activatedSpeakers: 검색 후 자료 발견된 스피커 (밝게 전환)
  // searchingSpeaker: 현재 검색 중인 스피커
  const [speakerClickCounts, setSpeakerClickCounts] = useState<
    Record<string, number>
  >({});
  const [activatedSpeakers, setActivatedSpeakers] = useState<Set<string>>(
    new Set(),
  );
  const [searchingSpeaker, setSearchingSpeaker] = useState<string | null>(null);

  // 🎬 V100.0 + V510.0 + V520.18 + V521.2: Scenario Studio Interface - Genre 2.0 라인업
  // V521.2: 'possession', 'other' 추가 - HOME V2 GenreValue와 일치
  type ScenarioGenre =
    | "romance"
    | "possession"
    | "regression"
    | "office"
    | "fantasy"
    | "comedy"
    | "fanfic"
    | "school"
    | "other";

  // 🎬 V535.0: 창작 장르 - 'other' 포함 (기타 장르에서도 V520 Visual Narrative 적용)
  const CREATIVE_GENRES: ScenarioGenre[] = [
    "romance",
    "possession",
    "regression",
    "office",
    "fantasy",
    "comedy",
    "fanfic",
    "school",
    "other",
  ];

  // V521.2: GenreValue → ScenarioGenre 매핑 (V1 레거시 호환)
  // V2에서 선택된 장르를 V1에서도 사용할 수 있도록 매핑
  const normalizeGenreFE = (
    genre: string | null | undefined,
  ): ScenarioGenre | null => {
    if (!genre) return null;
    const normalized = genre.toLowerCase().trim();
    const genreMap: Record<string, ScenarioGenre> = {
      romance: "romance",
      로맨스: "romance",
      possession: "possession",
      빙의물: "possession",
      빙의: "possession",
      regression: "regression",
      회귀: "regression",
      회귀물: "regression",
      "빙의/회귀": "regression",
      office: "office",
      오피스: "office",
      오피스물: "office",
      fantasy: "fantasy",
      판타지: "fantasy",
      school: "school",
      academy: "school",
      학원: "school",
      학원물: "school",
      comedy: "comedy",
      코미디: "comedy",
      만담: "comedy",
      "만담/코미디": "comedy",
      fanfic: "fanfic",
      팬픽: "fanfic",
      other: "other",
      기타: "other",
    };
    return genreMap[normalized] ?? null;
  };

  // 🎬 V535.0: V1 레거시용 장르 정규화 (possession→regression, other는 유지)
  const normalizeGenreForV1 = (
    genre: string | null | undefined,
  ): ScenarioGenre | null => {
    const normalized = normalizeGenreFE(genre);
    if (normalized === "possession") return "regression"; // 빙의물 → 빙의/회귀로 그룹화
    // V535.0: 기타(other)도 V520 Visual Narrative 지원
    return normalized;
  };

  // 📖 V520.18: activeScenarioGenreRef를 참조하기 위해 함수 내부에서 선언 불가
  // isCreativeGenreFE는 순수 함수로 유지, ref 폴백은 호출 시점에서 처리
  const isCreativeGenreFE = (genre: string | null | undefined): boolean => {
    const normalized = normalizeGenreFE(genre);
    return normalized ? CREATIVE_GENRES.includes(normalized) : false;
  };

  const [selectedGenre, setSelectedGenre] = useState<ScenarioGenre | null>(
    null,
  );
  // 🌐 V545: 스토리 언어 상태 - 팬픽이 생성된 언어를 추적 (씬 추가 시 동일 언어로 생성)
  const [storyLanguage, setStoryLanguage] = useState<string | null>(null);
  // 📖 V520.17: 시나리오 장르 ref - Scene 전환 시에도 유지되는 안정적인 장르 소스
  // selectedGenre는 UI 상태로 Scene 2 시작 시 null이 되지만, 이 ref는 시나리오 전체에서 유지됨
  const activeScenarioGenreRef = useRef<string | null>(null);

  // 📖 V520.17: selectedGenre가 창작 장르로 설정되면 ref에 저장 (Scene 전환 후에도 유지)
  useEffect(() => {
    if (selectedGenre && isCreativeGenreFE(selectedGenre)) {
      activeScenarioGenreRef.current = normalizeGenreFE(selectedGenre);
      console.log(
        "[📖 V520.17] activeScenarioGenreRef updated:",
        activeScenarioGenreRef.current,
      );
    }
  }, [selectedGenre]);

  const [characterInputChips, setCharacterInputChips] = useState<string[]>([]); // 캐릭터 칩 목록
  const [characterInputValue, setCharacterInputValue] = useState(""); // 현재 입력 중인 캐릭터
  const [showScenarioSettings, setShowScenarioSettings] = useState(false); // 상세 설정 아코디언 표시
  // 🎬 V510.0: Auto-fill - 인물 기반 장르 자동 추천
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  const [autoFillRecommendation, setAutoFillRecommendation] = useState<{
    genre: string;
    reason: string;
    keywords: string[];
  } | null>(null);

  // 🎭 V500.0: Phase 5 - 유저 프로필 시스템 ("나" 기능)
  const {
    persona: userPersona,
    hasPersona,
    getPersonaForAI,
  } = useUserPersona();
  const [showUserPersonaModal, setShowUserPersonaModal] = useState(false);

  // 📖 V520.0: 5-Tier Fanfic Options System - 확장된 옵션 (각 10개+)
  type FanficToneValue =
    | "fluff"
    | "angst"
    | "crack"
    | "romantic"
    | "dramatic"
    | "sensual"
    | "melancholy"
    | "chaotic"
    | "tender"
    | "bittersweet"
    | "suspenseful"
    | "whimsical";
  type FanficStyleValue =
    | "descriptive"
    | "dialogue"
    | "internal"
    | "cinematic"
    | "poetic"
    | "minimalist"
    | "epistolary"
    | "stream_of_consciousness"
    | "retrospective"
    | "omniscient"
    | "first_person";
  type FanficPlotValue =
    | "slice_of_life"
    | "conflict"
    | "reunion"
    | "confession"
    | "misunderstanding"
    | "revelation"
    | "farewell"
    | "arranged_marriage"
    | "revenge"
    | "rescue"
    | "betrayal"
    | "redemption";
  type FanficTropeValue =
    | "hurt_comfort"
    | "fake_dating"
    | "jealousy"
    | "childhood_friends"
    | "love_triangle"
    | "hate_to_love"
    | "forbidden_love"
    | "second_chance"
    | "forced_proximity"
    | "mutual_pining"
    | "enemies_to_lovers"
    | "contract_relationship";
  interface FanficOptions {
    tone?: FanficToneValue | FanficToneValue[]; // V151.0: 복수 선택 지원
    style?: FanficStyleValue | FanficStyleValue[]; // V151.0: 복수 선택 지원
    plot?: FanficPlotValue | FanficPlotValue[]; // V151.0: 복수 선택 지원
    trope?: FanficTropeValue | FanficTropeValue[]; // V151.0: 복수 선택 지원
    adultContent?: boolean;
    // 🎬 V524: Director's Note 드롭다운 그리드 추가 속성
    relationship?: string; // 관계설정
    location?: string; // 장소
    time?: string; // 시간/시대
    hook?: string; // 서사 훅
    // 🎨 V520.0: 스마트 AI 채우기 - AI가 채운 필드 추적
    aiSuggested?: {
      tone?: FanficToneValue[];
      style?: FanficStyleValue[];
      plot?: FanficPlotValue[];
      trope?: FanficTropeValue[];
    };
  }
  const [fanficOptions, setFanficOptions] = useState<FanficOptions>({});
  // 🔒 V520.8: 스타일 잠금 - 옵션 변경 방지 및 AI 문체 일관성 유지
  const [styleLocked, setStyleLocked] = useState(false);

  // 🎬 V521.0: HOME V2 - 새 폼 옵션 시스템
  const [scenarioOptionsV2, setScenarioOptionsV2] = useState<ScenarioOptionsV2>(
    getDefaultScenarioOptionsV2(),
  );

  // 🎬 V521.1: HOME V2 - 장르 동기화 (V2 → selectedGenre)
  useEffect(() => {
    if (isHomeV2Enabled() && scenarioOptionsV2.genre && !selectedGenre) {
      setSelectedGenre(scenarioOptionsV2.genre as ScenarioGenre);
    }
  }, [scenarioOptionsV2.genre, selectedGenre]);

  // 🎬 V160.0: 팬픽 저장 및 불러오기 시스템
  // 🎬 V160.10: 확장된 턴 인터페이스 - 색상/위치 정보 포함
  interface SavedFanficTurn {
    speaker: string;
    content: string;
    rawContent?: string; // 🛡️ V520.22: 원본 V520 패턴 보존 (공유 시 [이름] "대사" 포맷 유지)
    // 🎬 V160.10: 스타일 정보 추가
    textColor?: string; // 대사 색상 (Director 편집)
    narrationColor?: string; // 지문 색상 (Director 편집)
    position?: "left" | "right"; // 좌우 정렬 (Director 편집)
    // 📖 V520.17: 턴 생성 시점 장르 저장 (Scene 전환 후에도 웹소설 포맷 유지)
    sceneGenre?: string;
  }
  interface SavedSceneEntry {
    id: string;
    sceneNumber: number;
    summary: string;
    keyConflict: string;
    characterRelations: string;
    cliffhanger: string;
    settings: {
      time: string;
      location: string;
      worldview: string;
      plot: string;
      coreSituation: string;
    };
    characters: string[];
    messageStartIndex: number;
    messageEndIndex: number;
  }
  interface SavedFanfic {
    id: string;
    title: string;
    turns: SavedFanficTurn[]; // V160.1: 턴 배열로 직접 저장
    previewText: string; // 미리보기용 텍스트
    characters: string[];
    genre: ScenarioGenre;
    fanficOptions: FanficOptions;
    scenarioFields: {
      title: string;
      time: string;
      location: string;
      worldview: string;
      plot: string;
      coreSituation: string;
    };
    targetTokens: number; // V265.0: 토큰 수 (1000-8000)
    targetTurns?: number; // Legacy: 하위 호환용
    totalTurns: number; // V160.2: 실제 생성된 턴 수
    sceneCount: number; // V160.2: 씬 수
    sceneHistory?: SavedSceneEntry[]; // V160.6: 전체 씬 히스토리 저장 (optional for legacy)
    // 🎬 V162.12: scene break 위치 저장 (watchModeTurns 인덱스 기준)
    sceneBreakMarkers?: number[];
    // 🎬 V160.10: 화자별 색상 매핑 저장 - 원래 생성 시 색상 복원용
    speakerColors?: Record<
      string,
      { primary: string; light: string; border: string }
    >;
    // ❤️ V2.0: 공유 연결 - 좋아요 추적용
    shareId?: string;
    viewCount?: number;
    likeCount?: number;
    isPublic?: boolean; // V260: 공유 ON/OFF 상태
    // 🚨 V533: 차단 상태 추적
    isBlocked?: boolean;
    reportId?: string;
    hasAppeal?: boolean;
    // 🌐 V545: 스토리 언어 저장 - 씬 추가 시 원본 언어 유지
    storyLanguage?: string;
    createdAt: number;
    updatedAt: number;
  }

  const FANFIC_STORAGE_KEY = "lobo_saved_fanfics";

  // 🛡️ V520.27: 삭제된 팬픽 ID 추적 - restore 경로에서 부활 방지
  const deletedFanficIdsRef = useRef<Set<string>>(new Set());

  // 🛡️ V520.27: 중복 제거 및 삭제된 ID 필터링 헬퍼
  const writeSavedFanfics = useCallback(
    (fanfics: SavedFanfic[], source?: string) => {
      // 삭제된 ID 필터링
      const filtered = fanfics.filter(
        (f) => !deletedFanficIdsRef.current.has(f.id)
      );
      // ID 기준 중복 제거 (최신 항목 유지, rawContent 보존)
      const deduped = filtered.reduce((acc, fanfic) => {
        const existingIdx = acc.findIndex((f) => f.id === fanfic.id);
        if (existingIdx >= 0) {
          // 기존 항목이 있으면 rawContent 보존하며 병합
          const existing = acc[existingIdx];
          acc[existingIdx] = {
            ...fanfic,
            turns: fanfic.turns.map((t, i) => ({
              ...t,
              rawContent: t.rawContent || existing.turns?.[i]?.rawContent,
            })),
          };
        } else {
          acc.push(fanfic);
        }
        return acc;
      }, [] as SavedFanfic[]);
      
      const sliced = deduped.slice(0, 50);
      localStorage.setItem(FANFIC_STORAGE_KEY, JSON.stringify(sliced));
      setSavedFanficsList(sliced);
      if (source) {
        console.log(`[🛡️ V520.27] writeSavedFanfics from ${source}: ${sliced.length} items (filtered ${fanfics.length - sliced.length} deleted/dupes)`);
      }
      return sliced;
    },
    []
  );


  // LocalStorage 유틸리티 함수들
  const getSavedFanfics = useCallback((): SavedFanfic[] => {
    try {
      const stored = localStorage.getItem(FANFIC_STORAGE_KEY);
      const parsed: SavedFanfic[] = stored ? JSON.parse(stored) : [];
      // 🛡️ V520.27: 삭제된 ID 필터링 - 모든 로드 경로에서 부활 방지
      return parsed.filter((f) => !deletedFanficIdsRef.current.has(f.id));
    } catch (e) {
      console.error("[V160.0] Failed to load saved fanfics:", e);
      return [];
    }
  }, []);
  const saveFanfic = useCallback(
    (fanfic: SavedFanfic) => {
      try {
        // 🛡️ V520.27: 삭제된 ID로 저장 시도 차단
        if (deletedFanficIdsRef.current.has(fanfic.id)) {
          console.log(`[🛡️ V520.27] Blocked save for deleted fanfic: ${fanfic.id}`);
          return false;
        }
        const existing = getSavedFanfics();
        const existingIndex = existing.findIndex((f) => f.id === fanfic.id);
        if (existingIndex >= 0) {
          existing[existingIndex] = { ...fanfic, updatedAt: Date.now() };
        } else {
          existing.unshift(fanfic);
        }
        localStorage.setItem(
          FANFIC_STORAGE_KEY,
          JSON.stringify(existing.slice(0, 50)),
        ); // 최대 50개 저장
        setSavedFanficsList(existing.slice(0, 50));
        return true;
      } catch (e) {
        console.error("[V160.0] Failed to save fanfic:", e);
        return false;
      }
    },

    [getSavedFanfics],
  );
  const deleteFanfic = useCallback(
    (id: string) => {
      try {
        // 🛡️ V520.27: 삭제된 ID 추적 - restore 경로에서 부활 방지
        deletedFanficIdsRef.current.add(id);
        console.log(`[🛡️ V520.27] Marked fanfic as deleted: ${id}`);
        const existing = getSavedFanfics().filter((f) => f.id !== id);
        localStorage.setItem(FANFIC_STORAGE_KEY, JSON.stringify(existing));
        setSavedFanficsList(existing);
        return true;
      } catch (e) {
        console.error("[V160.0] Failed to delete fanfic:", e);
        return false;
      }
    },
    [getSavedFanfics],
  );
  const [savedFanficsList, setSavedFanficsList] = useState<SavedFanfic[]>([]);

  // V557: 자동 제목 생성 함수 - "무제_날짜_번호" 형식
  const generateAutoTitle = useCallback((existingTitles: string[] = []) => {
    // V557: 무제_YYYYMMDD_N 형식 (하이픈 없음, 제로 패딩 없음)
    const untitledWord = t('callnask:title.untitled') || '무제';
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const dateStr = year + month + day; // YYYYMMDD (no hyphens)
    
    // 오늘 날짜로 시작하는 무제 제목들 중 가장 큰 번호 찾기
    // 로케일 독립적: 무제/Untitled/無題 등 어떤 접두사든 동일 날짜 패턴 매칭
    const todayPattern = new RegExp('^' + untitledWord + '_' + dateStr + '_(\\d+)$');
    let maxNum = 0;
    
    existingTitles.forEach(title => {
      const match = title.match(todayPattern);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    });
    
    // 제로 패딩 없이 숫자만 반환
    return untitledWord + '_' + dateStr + '_' + (maxNum + 1);
  }, [t]);

  // V557: 저작권 경고 상태
  const [showCopyrightWarning, setShowCopyrightWarning] = useState(false);
  const [pendingTitleSave, setPendingTitleSave] = useState<{
    fanficId: string;
    newTitle: string;
  } | null>(null);
  const [showFanficLibrary, setShowFanficLibrary] = useState(false);
  const [editingFanficId, setEditingFanficId] = useState<string | null>(null); // 현재 편집 중인 팬픽 ID

  // 🚨 V533: 차단 안내 및 소명 모달 상태
  const [blockedFanficModal, setBlockedFanficModal] = useState<{
    open: boolean;
    fanfic: SavedFanfic | null;
  }>({ open: false, fanfic: null });
  const [appealText, setAppealText] = useState("");
  const [isSubmittingAppeal, setIsSubmittingAppeal] = useState(false);

  // 🛡️ V537: 익명화 애니메이션 상태
  const [showAnonymizationAnimation, setShowAnonymizationAnimation] =
    useState(false);
  // 🛡️ V541: SafeShare 모달 상태
  // V562: showSafeShareModal 제거 - safeShareFanfic !== null로 대체
  const [safeShareFanfic, setSafeShareFanfic] = useState<SavedFanfic | null>(null);
  const [isSafeShareModalOpen, setIsSafeShareModalOpen] = useState(false);
  const [anonymizationCharacters, setAnonymizationCharacters] = useState<
    CharacterMetadata[]
  >([]);
  const [pendingShareData, setPendingShareData] = useState<{
    anonymizedMessages: any[];
    storyTemplate: string;
    characterMetadata: CharacterMetadata[];
    fanficIdForShare?: string | null; // V542: 자동 저장 시 새 ID 전달용
  } | null>(null);

  // 초기 로드
  useEffect(() => {
    setSavedFanficsList(getSavedFanfics());
  }, [getSavedFanfics]);

  // 🛡️ V520.21.2: useMemo를 사용하여 렌더링 전에 정규화 레지스트리 시드
  // useMemo는 렌더링 전에 동기적으로 실행되므로 첫 렌더링에서도 올바른 색상 보장
  const speakerNormalizationSeeded = useMemo(() => {
    if (anonymizationCharacters && anonymizationCharacters.length > 0) {
      seedSpeakerNormalizationFromMetadata(anonymizationCharacters);
      return true;
    }
    return false;
  }, [anonymizationCharacters]);

  // ❤️ V2.0: 보관함 열 때 공유된 팬픽의 좋아요/조회수 + 🚨 V533: 차단 상태 가져오기
  useEffect(() => {
    if (!showFanficLibrary) return;

    const fetchShareStats = async () => {
      const fanfics = getSavedFanfics();
      const sharedFanfics = fanfics.filter((f) => f.shareId);
      if (sharedFanfics.length === 0) return;

      let updated = false;
      const updatedFanfics = [...fanfics];

      for (const fanfic of sharedFanfics) {
        try {
          // 조회수/좋아요 가져오기
          const res = await fetch(`/api/share/${fanfic.shareId}`);
          // 🚨 V533: 차단 상태 가져오기
          const blockRes = await fetch(
            `/api/share/${fanfic.shareId}/block-status`,
          );

          const idx = updatedFanfics.findIndex((f) => f.id === fanfic.id);
          if (idx >= 0) {
            let needsUpdate = false;
            const updates: Partial<SavedFanfic> = {};

            if (res.ok) {
              const data = await res.json();
              if (
                updatedFanfics[idx].viewCount !== data.viewCount ||
                updatedFanfics[idx].likeCount !== data.likeCount
              ) {
                updates.viewCount = data.viewCount || 0;
                updates.likeCount = data.likeCount || 0;
                needsUpdate = true;
              }
            }

            if (blockRes.ok) {
              const blockData = await blockRes.json();
              if (
                updatedFanfics[idx].isBlocked !== blockData.isBlocked ||
                updatedFanfics[idx].reportId !== blockData.reportId ||
                updatedFanfics[idx].hasAppeal !== blockData.hasAppeal
              ) {
                updates.isBlocked = blockData.isBlocked;
                updates.reportId = blockData.reportId;
                updates.hasAppeal = blockData.hasAppeal;
                needsUpdate = true;
              }
            }

            if (needsUpdate) {
              updatedFanfics[idx] = { ...updatedFanfics[idx], ...updates };
              updated = true;
            }
          }
        } catch (e) {
          console.error("[V2.0] Failed to fetch share stats:", e);
        }
      }

      if (updated) {
        localStorage.setItem(
          FANFIC_STORAGE_KEY,
          JSON.stringify(updatedFanfics),
        );
        setSavedFanficsList(updatedFanfics);
      }
    };

    fetchShareStats();
  }, [showFanficLibrary, getSavedFanfics]);

  // 🎬 V160.4: 수동 저장 시스템 - 변경 사항 추적
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showSaveConfirmDialog, setShowSaveConfirmDialog] = useState(false);
  const lastSavedContentCountRef = useRef<number>(0);

  // 변경 사항 감지: watchModeTurns 또는 displayedMessages 길이가 변경되면 unsaved로 표시
  useEffect(() => {
    if (!selectedGenre || !isCreativeGenreFE(selectedGenre)) return;
    const currentContentCount =
      watchModeTurns.length > 0
        ? watchModeTurns.length
        : displayedMessages.length;
    if (currentContentCount > lastSavedContentCountRef.current) {
      setHasUnsavedChanges(true);
    }
  }, [watchModeTurns.length, displayedMessages.length, selectedGenre]);

  // 수동 저장 함수 - watchModeTurns 또는 displayedMessages 사용
  const handleManualSave = useCallback(() => {
    if (!selectedGenre) return false;

    // 🎬 V162.2: Director's Note 병합 후 저장 시 displayedMessages 우선 사용
    // displayedMessages에 양수 ID(서버 메시지)가 있으면 새 콘텐츠가 병합된 상태
    // 이 경우 watchModeTurns는 stale하므로 displayedMessages를 사용해야 함
    const hasPositiveIdMessages = displayedMessages.some((m) => m.id > 0);
    const shouldUseDisplayedMessages =
      hasPositiveIdMessages || displayedMessages.length > watchModeTurns.length;

    console.log(
      `[🎬 V162.2] Save source decision: watchModeTurns=${watchModeTurns.length}, displayedMessages=${displayedMessages.length}, hasPositiveId=${hasPositiveIdMessages}, useDisplayed=${shouldUseDisplayedMessages}`,
    );

    // 🎬 V160.14: 저장 시 렌더링 색상 항상 보존 (원본 화자 이름으로 캐시 조회 → 이름 변경 시에도 색상 유지)
    // 🎬 V162.2: displayedMessages에 양수 ID가 있거나 더 길면 displayedMessages 사용
    const turnsToSave: SavedFanficTurn[] =
      watchModeTurns.length > 0 && !shouldUseDisplayedMessages
        ? watchModeTurns.map((t, idx) => {
            const watchMessageId = -(idx + 1000);
            const edited = directorEditedMessages[watchMessageId];
            const speakerLabel = edited?.senderName ?? t.speakerLabel;
            // 🎬 V160.14: 원본 화자 이름(t.speakerLabel)로 먼저 캐시 조회 → 이름 변경 시에도 원래 색상 유지
            const originalCachedColor =
              scenarioPastelColorCache[t.speakerLabel];
            const renamedCachedColor = scenarioPastelColorCache[speakerLabel];
            const cachedColor = originalCachedColor || renamedCachedColor;
            return {
              speaker: speakerLabel,
              content: edited?.content ?? t.text,
              rawContent: t.rawContent || t.text, // 🛡️ V520.22: 원본 V520 패턴 보존
              textColor: edited?.textColor ?? cachedColor?.primary,
              narrationColor: edited?.narrationColor,
              position: edited?.position,
              // 📖 V520.17: 턴  � 저장된 장르 유지
              sceneGenre: t.sceneGenre,
            };
          })
        : displayedMessages.map((m) => {
            const edited = directorEditedMessages[m.id];
            const speakerLabel = edited?.senderName ?? m.senderName ?? "화자";
            const originalLabel = m.senderName ?? "화자";
            const originalCachedColor = scenarioPastelColorCache[originalLabel];
            const renamedCachedColor = scenarioPastelColorCache[speakerLabel];
            const cachedColor = originalCachedColor || renamedCachedColor;
            return {
              speaker: speakerLabel,
              content: edited?.content ?? m.content,
              rawContent: m.content, // 🛡️ V520.22: 원본 V520 패턴 보존
              textColor: edited?.textColor ?? cachedColor?.primary,
              narrationColor: edited?.narrationColor,
              position: edited?.position,
              // 📖 V520.17: ref 우선 (Scene 전환 후에도 유지)
              sceneGenre:
                activeScenarioGenreRef.current ||
                normalizeGenreFE(selectedGenre) ||
                undefined,
            };
          });

    if (turnsToSave.length < 1) return false;

    const now = Date.now();
    // V557: 제목 자동 생성
    const existingTitles = getSavedFanfics().map(f => f.title);
    // V557: 캐릭터+장르 패턴 감지 - "X vs Y 장르" 형태면 자동 제목 생성
      const isCharGenrePattern = scenarioFields.title && /^.+ vs .+/.test(scenarioFields.title);
      const autoTitle = (!scenarioFields.title || isCharGenrePattern) ? generateAutoTitle(existingTitles) : scenarioFields.title;

    const previewText = turnsToSave
      .slice(0, 2)
      .map((t) => t.content)
      .join(" ")
      .slice(0, 100);

    // V160.6: sceneHistory를 SavedSceneEntry[] 형식으로 변환하여 저장
    // 원본 인덱스 값 유지 (기본값 사용 시에만 turnsToSave.length 사용)
    const savedSceneHistory: SavedSceneEntry[] =
      sceneHistory.length > 0
        ? sceneHistory.map((s) => ({
            id: s.id,
            sceneNumber: s.sceneNumber,
            summary: s.summary || "",
            keyConflict: s.keyConflict || "",
            characterRelations: s.characterRelations || "",
            cliffhanger: s.cliffhanger || "",
            settings: {
              time: s.settings?.time || "",
              location: s.settings?.location || "",
              worldview: s.settings?.worldview || "",
              plot: s.settings?.plot || "",
              coreSituation: s.settings?.coreSituation || "",
            },
            characters: [...(s.characters || [])],
            messageStartIndex: s.messageStartIndex ?? 0,
            messageEndIndex: s.messageEndIndex ?? turnsToSave.length, // undefined일 때만 기본값
          }))
        : [
            {
              id: `scene_${now}_1`,
              sceneNumber: 1,
              summary: "",
              keyConflict: "",
              characterRelations: "",
              cliffhanger: "",
              settings: {
                time: scenarioFields.time || "",
                location: scenarioFields.location || "",
                worldview: scenarioFields.worldview || "",
                plot: scenarioFields.plot || "",
                coreSituation: scenarioFields.coreSituation || "",
              },
              characters: [...characterInputChips],
              messageStartIndex: 0,
              messageEndIndex: turnsToSave.length,
            },
          ];

    // 🎬 V160.10: 현재 scenarioPastelColorCache 저장 (화자별 색상 매핑)
    const speakerColorsToSave: Record<
      string,
      { primary: string; light: string; border: string }
    > = {};
    for (const [speaker, color] of Object.entries(scenarioPastelColorCache)) {
      speakerColorsToSave[speaker] = { ...color };
    }

    const fanficToSave: SavedFanfic = {
      id: editingFanficId || `fanfic_${now}`,
      title: autoTitle,
      turns: turnsToSave,
      previewText,
      characters: characterInputChips,
      genre: selectedGenre,
      fanficOptions: { ...fanficOptions },
      scenarioFields: {
        title: autoTitle, // V557: autoTitle과 동기화
        time: scenarioFields.time || "",
        location: scenarioFields.location || "",
        worldview: scenarioFields.worldview || "",
        plot: scenarioFields.plot || "",
        coreSituation: scenarioFields.coreSituation || "",
      },
      targetTokens: scenarioTargetTokens, // V265.0: 토큰 기반
      totalTurns: turnsToSave.length,
      sceneCount: sceneHistory.length || 1,
      sceneHistory: savedSceneHistory, // V160.6: 전체 씬 히스토리 저장
      sceneBreakMarkers: [...sceneBreakMarkers], // 🎬 V162.12: scene break 위치 저장
      speakerColors: speakerColorsToSave, // 🎬 V160.10: 화자별 색상 매핑 저장
      // 🌐 V545: 스토리 언어 저장 - 기존 저장된 언어 유지, 없으면 현재 언어 사용
      storyLanguage:
        storyLanguage || i18n.language || countryConfig.languageCode || "ko",
      createdAt: editingFanficId
        ? getSavedFanfics().find((f) => f.id === editingFanficId)?.createdAt ||
          now
        : now,
      updatedAt: now,
    };

    const success = saveFanfic(fanficToSave);
    if (success) {
      if (!editingFanficId) {
        setEditingFanficId(fanficToSave.id);
      }
      lastSavedContentCountRef.current = turnsToSave.length;
      setHasUnsavedChanges(false);
      setSavedFanficsList(getSavedFanfics()); // V160.4: 목록 즉시 갱신
      console.log(
        "[🎬 V160.4] Manual save successful:",
        fanficToSave.id,
        "turns:",
        turnsToSave.length,
      );
    }
    return success;
  }, [
    selectedGenre,
    watchModeTurns,
    displayedMessages,
    scenarioFields,
    characterInputChips,
    fanficOptions,
    scenarioTargetTokens,
    sceneHistory.length,
    editingFanficId,
    saveFanfic,
    getSavedFanfics,
    sceneBreakMarkers,
  ]);

  // 홈으로 가기 전 저장 확인
  const handleGoHomeWithCheck = useCallback(() => {
    const hasContent =
      watchModeTurns.length >= 1 || displayedMessages.length >= 1;
    if (hasUnsavedChanges && hasContent && isCreativeGenreFE(selectedGenre)) {
      setShowSaveConfirmDialog(true);
    } else {
      // 저장할 변경 사항 없으면 바로 홈으로
      handleGoHome();
    }
  }, [
    hasUnsavedChanges,
    watchModeTurns.length,
    displayedMessages.length,
    selectedGenre,
  ]);

  // 📖 V133.0: 웹소설 전용 UI 플래그 - 시나리오 모드 + CHAT/Watch/Director 뷰에서 활성화
  const isNovelMode = !!selectedGenre && viewMode !== "HOME";

  // 🎬 V119.0: Scene 1 즉시 인덱싱 - 시나리오 시작 시 sceneHistory[0] 자동 생성
  // 🎬 V161.0: genre와 fanficOptions도 Scene에 저장
  useEffect(() => {
    // 조건: 시나리오 모드 + 메시지 존재 + sceneHistory 비어있음
    if (
      selectedGenre &&
      displayedMessages.length > 0 &&
      sceneHistory.length === 0
    ) {
      const scene1Entry = {
        id: `scene_${Date.now()}_1`,
        sceneNumber: 1,
        summary: "",
        keyConflict: "",
        characterRelations: "",
        cliffhanger: "",
        settings: {
          time: scenarioFields.time || "",
          location: scenarioFields.location || "",
          worldview: scenarioFields.worldview || "",
          plot: scenarioFields.plot || "",
          coreSituation: scenarioFields.coreSituation || "",
        },
        characters: [...characterInputChips],
        messageStartIndex: 0,
        messageEndIndex: displayedMessages.length,
        genre: selectedGenre, // 🎬 V161.0
        fanficOptions: { ...fanficOptions }, // 🎬 V161.0
      };

      setSceneHistory([scene1Entry]);
      console.log("[🎬 V119.0] Scene 1 auto-indexed:", scene1Entry);
    }
  }, [
    selectedGenre,
    displayedMessages.length,
    sceneHistory.length,
    scenarioFields,
    characterInputChips,
    fanficOptions,
  ]);

  // 🎬 V119.0: 재생성 중 Scene의 messageEndIndex 실시간 동기화 (재생성 전용)
  // 🎬 V162.9: 일반 Scene endIndex 동기화는 V162.9 effect로 이동
  useEffect(() => {
    // V162.9로 이동된 일반 동기화는 건너뜀 - 재생성 중일 때만 실행
    if (
      sceneHistory.length === 0 ||
      !selectedGenre ||
      regeneratingSceneIndex === null
    )
      return;

    const targetSceneIdx = regeneratingSceneIndex;
    const targetScene = sceneHistory[targetSceneIdx];

    if (!targetScene) return;

    // 재생성 중일 때 후속 Scene들은 -1 마킹되어 있으므로 shift 불필요
    // 단순히 현재 메시지 수를 endIndex로 설정
    const newEndIndex = displayedMessages.length;

    if (
      targetScene.messageEndIndex !== newEndIndex &&
      targetScene.messageEndIndex >= 0
    ) {
      setSceneHistory((prev) => {
        const updated = [...prev];
        updated[targetSceneIdx] = {
          ...updated[targetSceneIdx],
          messageEndIndex: newEndIndex,
        };
        return updated;
      });
      console.log(
        `[🎬 V119.0] Scene ${targetScene.sceneNumber} messageEndIndex synced: ${newEndIndex} (regenerating)`,
      );
    }
  }, [displayedMessages.length, selectedGenre, regeneratingSceneIndex]);

  // 🎬 V162.9: sceneBreakMarkers 기반 sceneHistory 완전 파생
  // Scene 추가 + 마지막 Scene의 endIndex 실시간 업데이트
  useEffect(() => {
    if (!selectedGenre || sceneHistory.length === 0) return;

    // 필요한 Scene 수 계산
    const requiredSceneCount = sceneBreakMarkers.length + 1;
    const currentTurnCount = watchModeTurns.length;

    // Case 1: Scene 추가 필요
    if (sceneHistory.length < requiredSceneCount) {
      const newScenes: typeof sceneHistory = [];

      for (let i = sceneHistory.length; i < requiredSceneCount; i++) {
        const sceneNumber = i + 1;
        const startIndex = i === 0 ? 0 : sceneBreakMarkers[i - 1];
        const endIndex =
          i < sceneBreakMarkers.length
            ? sceneBreakMarkers[i]
            : currentTurnCount;

        newScenes.push({
          id: `scene_${Date.now()}_${sceneNumber}`,
          sceneNumber,
          summary: "",
          keyConflict: "",
          characterRelations: "",
          cliffhanger: "",
          settings: {
            time: scenarioFields.time || "",
            location: scenarioFields.location || "",
            worldview: scenarioFields.worldview || "",
            plot: scenarioFields.plot || "",
            coreSituation: scenarioFields.coreSituation || "",
          },
          characters: [...characterInputChips],
          messageStartIndex: startIndex,
          messageEndIndex: endIndex,
          genre: selectedGenre,
          fanficOptions: { ...fanficOptions },
        });
      }

      if (newScenes.length > 0) {
        setSceneHistory((prev) => [...prev, ...newScenes]);
        console.log(
          `[🎬 V162.9] Added ${newScenes.length} scene(s) from break markers`,
        );
      }
      return; // 추가 후 다음 렌더에서 endIndex 업데이트됨
    }

    // Case 2: 마지막 Scene의 endIndex 실시간 업데이트 (턴 스트리밍 중)
    const lastScene = sceneHistory[sceneHistory.length - 1];
    if (
      lastScene &&
      lastScene.messageEndIndex !== currentTurnCount &&
      currentTurnCount > 0
    ) {
      setSceneHistory((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          ...updated[updated.length - 1],
          messageEndIndex: currentTurnCount,
        };
        return updated;
      });
      console.log(
        `[🎬 V162.9] Scene ${lastScene.sceneNumber} endIndex synced: ${currentTurnCount}`,
      );
    }
  }, [
    sceneBreakMarkers,
    selectedGenre,
    sceneHistory.length,
    scenarioFields,
    characterInputChips,
    fanficOptions,
    watchModeTurns.length,
  ]);

  // 🆕 Step 113: NEW 뱃지 5초 후 자동 숨김
  useEffect(() => {
    const hasNewSpeakers = speakerChips.some((s) => s.isNew);
    if (!hasNewSpeakers) return;

    const timer = setTimeout(() => {
      setSpeakerChips((prev) => prev.map((s) => ({ ...s, isNew: false })));
      console.log("[🆕 Step 113] NEW badges auto-hidden after 5 seconds");
    }, 5000);

    return () => clearTimeout(timer);
  }, [speakerChips]);

  // ❤️ 스피커 칩 변경 시 캐릭터 누적 좋아요 수 조회
  const speakerChipNames = speakerChips.map((s) => s.name).join(",");
  useEffect(() => {
    if (speakerChips.length === 0) return;

    const fetchCharacterLikes = async () => {
      const newLikes: Record<string, number> = {};

      for (const speaker of speakerChips) {
        // V510.4: __NARRATOR__ 등 시스템 마커는 통계 API 호출 스킵
        if (speaker.name === "__NARRATOR__" || speaker.name.startsWith("__"))
          continue;

        try {
          const response = await fetch(
            `/api/characters/${encodeURIComponent(speaker.name)}/total-likes`,
          );
          if (response.ok) {
            const data = await response.json();
            newLikes[speaker.name] = data.totalLikes || 0;
          }
        } catch (error) {
          // 조용히 실패 (필수 기능 아님)
        }
      }

      setCharacterTotalLikes((prev) => ({ ...prev, ...newLikes }));
    };

    fetchCharacterLikes();
  }, [speakerChipNames]);

  // 🎯 Step 16: Teaser Carousel 표시 트리거 - 3개 이상 메시지 + 로딩 완료 시
  // 🔧 Task 2: displayedMessages 참조를 useMemo로 안정화
  const displayedMessagesCount = displayedMessages.length;
  const firstMessageContent =
    displayedMessages[0]?.content?.slice(0, 200) || "";
  const lastThreeMessages = displayedMessages.slice(-3);

  useEffect(() => {
    // 🔧 Task 2: STATE_CHECK 로그 추가 (teaser 트리거 직전)
    console.log("[STATE_CHECK]", {
      uiMessagesCount: displayedMessagesCount,
      groupChatId: groupChatIdRef.current,
      viewMode,
      chatSessionId: chatSessionIdRef.current,
    });
    console.log(
      `[🎯 Step 16 DEBUG] Teaser trigger check: messages=${displayedMessagesCount}, waiting=${isWaitingForResponse}, fetched=${hasFetchedTeaserRef.current}, viewMode=${viewMode}`,
    );

    // viewMode가 CHAT일 때만 티저 표시
    if (viewMode !== "CHAT") return;

    if (
      displayedMessagesCount >= 3 &&
      !isWaitingForResponse &&
      !hasFetchedTeaserRef.current
    ) {
      console.log(`[🎯 Step 16] Conditions met! Fetching teaser hooks...`);
      hasFetchedTeaserRef.current = true;

      // 티저 훅 API 호출
      const fetchTeaserHooks = async () => {
        try {
          const topic = firstMessageContent;
          const context = lastThreeMessages.map((m) => m.content).join("\n");

          const response = await fetch("/api/teaser-hooks", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              topic,
              context,
              category: currentNewsCategory,
            }),
          });

          const data = await response.json();
          if (data.success && data.cards) {
            setTeaserCards(data.cards);
            setTeaserVisible(true);
            console.log(
              "[🎯 Step 16] Teaser Carousel activated with",
              data.cards.length,
              "hooks",
            );
          }
        } catch (error) {
          console.error("[Teaser Hooks] Fetch error:", error);
          // 에러 시 기본 티저 표시
          setTeaserCards([
            {
              node_id: "compare",
              icon: "📊",
              name: "비교 분석관",
              text: "다른 사례랑 비교해볼까?",
              color: "#10B981",
            },
            {
              node_id: "fact",
              icon: "🕵️",
              name: "팩트 체크",
              text: "이거 팩트 맞아?",
              color: "#F59E0B",
            },
            {
              node_id: "time",
              icon: "🕰️",
              name: "타임라인",
              text: "타임라인 정리해줄까?",
              color: "#3B82F6",
            },
            {
              node_id: "future",
              icon: "⚖️",
              name: "시나리오",
              text: "앞으로 어떻게 될까?",
              color: "#8B5CF6",
            },
          ]);
          setTeaserVisible(true);
        }
      };

      // 1.5초 딜레이 후 티저 카드 표시
      const timer = setTimeout(fetchTeaserHooks, 1500);
      return () => clearTimeout(timer);
    }
    // 새 AI 턴이 시작되면 DeepDive 패널 닫기 (stale briefing 방지)
    if (isWaitingForResponse && activeDeepDive) {
      setActiveDeepDive(null);
    }
  }, [
    displayedMessagesCount,
    firstMessageContent,
    lastThreeMessages,
    isWaitingForResponse,
    activeDeepDive,
    currentNewsCategory,
    viewMode,
  ]);

  // ✋ Shadow Provoker v2: CHAT 모드 진입 시 Provoker 큐 로딩
  useEffect(() => {
    if (viewMode !== "CHAT") {
      provokerQueueLoadedRef.current = false;
      return;
    }

    if (provokerQueueLoadedRef.current) return;

    const loadProvokerQueue = async () => {
      try {
        const lang = selectedCountry === "kr" ? "ko" : "en";
        const region = selectedCountry.toUpperCase();

        const response = await fetch(
          `/api/provoker/items?lang=${lang}&region=${region}&limit=120`,
        );
        if (!response.ok) throw new Error("Failed to fetch provoker items");

        const data = await response.json();
        if (data.success && data.items) {
          const validItems = data.items.filter((item: ProvokerQueueItem) =>
            isValidProvokerQuestion(item.text),
          );
          setProvokerQueue(validItems);
          setProvokerIndex(0);
          provokerQueueLoadedRef.current = true;
          console.log(
            `[✋ PROVOKER] Loaded ${validItems.length} provoker items`,
          );
        }
      } catch (error) {
        console.error("[✋ PROVOKER] Failed to load provoker queue:", error);
      }
    };

    loadProvokerQueue();
  }, [viewMode, selectedCountry]);

  // 🎯 Phase 6: 손 아이콘 질문 순환 제한 (30개)
  // 프론트엔드 상수 - server/provokerConfig.ts의 HAND_ICON_QUESTION_COUNT와 동기화 필요
  const HAND_ICON_QUESTION_LIMIT = 30;

  // ✋ Shadow Provoker v2: Suggested Question 계산 (perspectives → provoker → fallback)
  // 이 effect는 displayedMessages가 변경될 때마다 실행됨
  useEffect(() => {
    if (viewMode !== "CHAT") {
      setSuggestedQuestion(null);
      return;
    }

    const lastMessage = displayedMessages[displayedMessages.length - 1];
    const perspectives = lastMessage?.id
      ? perspectivesByMessage[lastMessage.id]
      : undefined;

    // 1. perspectives가 있으면 우선 사용 (🎯 첫 5개만 사용)
    if (perspectives && perspectives.length > 0) {
      const perspectiveQuestions = perspectives
        .filter((p) => p.dialogue)
        .map((p) => p.dialogue!)
        .filter((d) => d.trim().endsWith("?"))
        .slice(0, HAND_ICON_QUESTION_LIMIT); // 🎯 Phase 6: 최대 5개로 제한

      if (perspectiveQuestions.length > 0) {
        setSuggestedQuestion({
          text: perspectiveQuestions[0], // 🎯 첫 번째 질문부터 시작 (랜덤 X)
          source: "PERSPECTIVES",
        });
        setLastPerspectivesCache(perspectiveQuestions);
        return;
      }
    }

    // 2. provoker 큐에서 폴백 (🎯 첫 5개만 순환)
    if (provokerQueue.length > 0) {
      const cycleLimit = Math.min(
        provokerQueue.length,
        HAND_ICON_QUESTION_LIMIT,
      );
      const currentProvoker = provokerQueue[provokerIndex % cycleLimit];
      if (currentProvoker) {
        setSuggestedQuestion({
          text: currentProvoker.text,
          source: "PROVOKER",
          badge: "UNVERIFIED",
          disclaimerShort:
            currentProvoker.disclaimerShort || "커뮤니티 썰 기반",
          provokerId: currentProvoker.id,
        });
        return;
      }
    }

    // 3. 최종 폴백 (안전한 기본 질문)
    const fallbackQuestions = [
      "이 주제에 대해 더 자세히 알려줄 수 있나요?",
      "반대 의견은 어떤 게 있을까요?",
      "실제 사례가 있나요?",
    ];
    setSuggestedQuestion({
      text: fallbackQuestions[
        Math.floor(Math.random() * fallbackQuestions.length)
      ],
      source: "FALLBACK",
    });
  }, [
    viewMode,
    displayedMessages,
    perspectivesByMessage,
    provokerQueue,
    provokerIndex,
  ]);

  // 🎬 V108.0 + V119.0: Scene Turn Detection - 턴 수 업데이트만 (팝업 제거됨 V161.9)
  useEffect(() => {
    if (viewMode !== "CHAT") return;
    if (regeneratingSceneIndex !== null) return;

    // 🎬 V119.0: currentSceneNumber로 해당 Scene 찾기
    const activeSceneIdx = sceneHistory.findIndex(
      (s) => s.sceneNumber === currentSceneNumber,
    );
    const activeScene =
      activeSceneIdx >= 0 ? sceneHistory[activeSceneIdx] : null;
    const currentSceneStartIdx = activeScene
      ? activeScene.messageStartIndex
      : 0;

    // AI 응답 메시지만 카운트 (현재 Scene 범위 내에서)
    const currentSceneMessages = displayedMessages.slice(currentSceneStartIdx);
    const aiMessagesInScene = currentSceneMessages.filter(
      (m) => m.agentId !== null,
    );
    const turnsThisScene = aiMessagesInScene.length;

    setTurnsInCurrentScene(turnsThisScene);
    // 🎬 V161.9: Scene 전환 팝업 제거됨 - 사용자 요청에 의해 자동 팝업 기능 삭제
  }, [
    displayedMessages.length,
    viewMode,
    regeneratingSceneIndex,
    currentSceneNumber,
    sceneHistory,
  ]);

  // 🎬 V119.0: 재생성 완료 시 후속 메시지 재첨부 및 Scene 복원
  useEffect(() => {
    const regenIdx = regeneratingSceneIndex;
    if (
      !isWaitingForResponse &&
      regenIdx !== null &&
      displayedMessages.length > 0
    ) {
      // 후속 Scene 메시지 및 객체가 있으면 다시 append
      if (
        pendingSubsequentMessagesRef.current.length > 0 ||
        pendingSubsequentScenesRef.current.length > 0
      ) {
        const subsequentMsgs = pendingSubsequentMessagesRef.current;
        const subsequentScenes = pendingSubsequentScenesRef.current as Array<
          (typeof sceneHistory)[0] & { _originalMsgCount?: number }
        >;
        const currentMsgCount = displayedMessages.length;

        // 후속 메시지 재첨부
        setDisplayedMessages((prev) => [...prev, ...subsequentMsgs]);

        // Scene 복원 및 인덱스 재계산
        setSceneHistory((prev) => {
          const updated = [...prev];

          // 재생성된 Scene의 endIndex 업데이트
          updated[regenIdx] = {
            ...updated[regenIdx],
            messageEndIndex: currentMsgCount,
          };

          // 후속 Scene들 복원 (저장된 개수 기반으로 인덱스 재계산)
          let runningIndex = currentMsgCount;
          for (const savedScene of subsequentScenes) {
            const msgCount = (savedScene as any)._originalMsgCount ?? 0;

            const restoredScene = {
              ...savedScene,
              messageStartIndex: runningIndex,
              messageEndIndex: runningIndex + msgCount,
            };
            delete (restoredScene as any)._originalMsgCount;

            updated.push(restoredScene);
            console.log(
              `[🎬 V119.0] Scene ${restoredScene.sceneNumber} restored: ${runningIndex}-${runningIndex + msgCount} (count: ${msgCount})`,
            );
            runningIndex += msgCount;
          }

          return updated;
        });

        console.log(
          `[🎬 V119.0] Reattached ${subsequentMsgs.length} subsequent messages, ${subsequentScenes.length} scenes`,
        );
        pendingSubsequentMessagesRef.current = [];
        pendingSubsequentScenesRef.current = [];
      }

      // 🎬 V119.2: 재생성 상태 클리어 (서버 메시지 동기화 재활성화)
      // 🎬 V563.3: 재생성 완료 시 sessionStartTimeRef 업데이트 - Step 126 필터링 통과 보장
      // displayedMessages의 가장 오래된 메시지보다 이전 시간으로 설정하여 모든 메시지 보존
      // Infinity로 초기화하여 메시지가 없으면 기존 sessionStartTimeRef 유지
      const oldestMsgTime = displayedMessages.reduce((oldest, msg) => {
        if (!msg.createdAt) return oldest;
        const msgTime = new Date(msg.createdAt).getTime();
        return isNaN(msgTime) ? oldest : Math.min(oldest, msgTime);
      }, Infinity);
      // 메시지가 있으면 가장 오래된 시간 기준, 없으면 기존값 유지
      if (oldestMsgTime !== Infinity) {
        sessionStartTimeRef.current = oldestMsgTime - 5000; // 5초 버퍼
        console.log(`[🎬 V563.3] Regeneration complete - sessionStartTimeRef set to oldest msg - 5s: ${sessionStartTimeRef.current}`);
      } else {
        console.log(`[🎬 V563.3] Regeneration complete - no messages, keeping existing sessionStartTimeRef: ${sessionStartTimeRef.current}`);
      }



      // 🎬 V563.4: 재생성 직후 플래그 설정 - 다음 query에서 Step 126 필터링 건너뛰기
      regenerationJustCompletedRef.current = true;
      regenerationStartIndexRef.current = null;
      setRegeneratingSceneIndex(null);
      setGeneratingSceneNumber(null); // 🎬 V552: 재생성 완료 시 Scene 번호 리셋
      regenerationBackupRef.current = null; // 🎬 V552.2: 재생성 성공 시 백업 정리
    }
  }, [isWaitingForResponse, regeneratingSceneIndex, displayedMessages.length]);

  // 🎬 V161.9: handleSceneComplete 삭제됨 - Scene 전환 팝업 기능 제거

  // 🎬 V108.0: 다음 Scene 시작 (Infinite Append) + Context Carry-over
  const handleStartNextScene = useCallback(async () => {
    // 🎬 V550.1: objectiveSummary 우선 사용 - 서버에서 받은 씬 요약을 storySoFar에 활용
    // pendingSceneSummary가 없으면 objectiveSummary를 summary로 사용
    const summaryData = pendingSceneSummary || {
      summary: objectiveSummary || "",
      keyConflict: "",
      characterRelations: "",
      cliffhanger: "",
    };

    if (objectiveSummary && !pendingSceneSummary?.summary) {
      console.log(
        `[🎬 V550.1] Using objectiveSummary for scene history: ${objectiveSummary.slice(0, 50)}...`,
      );
    }

    // 현재 Scene을 히스토리에 저장
    const startIdx =
      sceneHistory.length > 0
        ? sceneHistory[sceneHistory.length - 1].messageEndIndex
        : 0;

    // 구조화된 Scene 엔트리 생성 (pendingSceneSummary 직접 참조)
    const newSceneEntry = {
      id: `scene_${Date.now()}_${currentSceneNumber}`, // 🎬 V117.0: 고유 ID
      sceneNumber: currentSceneNumber,
      summary: summaryData.summary,
      keyConflict: summaryData.keyConflict,
      characterRelations: summaryData.characterRelations,
      cliffhanger: summaryData.cliffhanger,
      settings: {
        ...scenarioFields,
        coreSituation:
          scenarioFields.coreSituation ||
          directorsNoteFields.coreSituation ||
          "", // 🎬 V117.0
      },
      characters: [...characterInputChips], // 🎬 V117.0: 해당 Scene의 캐릭터
      messageStartIndex: startIdx,
      messageEndIndex: displayedMessages.length,
    };

    // 로컬 변수로 히스토리 구성 (state 비동기 문제 방지)
    const updatedHistory = [...sceneHistory, newSceneEntry];
      
      // 🎬 V524-L.2 Improved: 씬 생성 완료 후 Narrative State 업데이트 (실제 캐릭터명 전달)
      if (newSceneEntry && typeof updateNarrativeStateFromScene === 'function') {
        const sceneContent = displayedMessages
          .slice(newSceneEntry.messageStartIndex, newSceneEntry.messageEndIndex + 1)
          .map(m => m.content)
          .join(' ');
        // 선택된 에이전트들의 이름을 전달
        const selectedCharNames = selectedAgents?.map(a => a.name || a.characterName).filter(Boolean) || [];
        updateNarrativeStateFromScene(sceneContent, currentSceneNumber, selectedCharNames);
        
        // 🔄 V524-L.2: 서사적 루프 감지 (이전 씬과 유사도 체크)
        if (sceneHistory.length > 0) {
          const prevScene = sceneHistory[sceneHistory.length - 1];
          const prevContent = displayedMessages
            .slice(prevScene.messageStartIndex, prevScene.messageEndIndex + 1)
            .map(m => m.content)
            .join(' ');
          const loopResult = detectNarrativeLoop(prevContent, sceneContent, 0.3);
          if (loopResult.isLoop) {
            // 🔄 V524-L.2: 루프 감지 시 사용자에게 경고 토스트 표시
            toast({
              title: "⚠️ 서사 반복 감지",
              description: "이전 씬과 유사한 내용이 감지되었습니다. 다음 씬에서 새로운 전개를 시도해보세요.",
              duration: 5000,
            });
            console.warn(`[🔄 V524-L.2 LOOP DETECTED] ${loopResult.details}`);
            console.log(generateAntiLoopHint(loopResult.details));
          }
        }
      }

    console.log(`[🎬 V108.0] Scene ${currentSceneNumber} saved to history:`, {
      summary: newSceneEntry.summary.slice(0, 50),
      keyConflict: newSceneEntry.keyConflict.slice(0, 50),
      cliffhanger: newSceneEntry.cliffhanger.slice(0, 50),
    });

    // State 업데이트
    setSceneHistory(updatedHistory);

    // 🎬 V108.0 → V520.25: Context Carry-over API 비활성화
    // 사용자 요청: 새 씬 생성 시 요약글이 나오지 않도록 함
    // contextBridge가 worldview에 저장되면 AI가 요약문을 출력하는 문제 발생
    // 기존 코드는 주석 처리하여 필요 시 복원 가능
    console.log(
      `[🎬 V520.25] Context bridge API disabled - no summary text for new scenes`,
    );

    // 다음 Scene으로 전환
    setCurrentSceneNumber((prev) => prev + 1);
    setTurnsInCurrentScene(0);
    setPendingSceneSummary(null);
    // 🎬 V161.9: Scene 전환 팝업 관련 코드 삭제됨

    console.log(`[🎬 V108.0] Starting Scene ${currentSceneNumber + 1}`);
  }, [
    currentSceneNumber,
    sceneHistory,
    scenarioFields,
    displayedMessages.length,
    pendingSceneSummary,
    guestToken,
    objectiveSummary,
  ]);

  // 🎬 V115.2: Director's Note - 설정 해시 생성 (변경 감지용)
  const getSettingsHash = useCallback(
    (
      characters: string[],
      plot: string,
      coreSituation: string,
      time: string,
      location: string,
    ) => {
      // Clone array before sort to avoid mutating state
      const sortedCharacters = [...characters].sort().join(",");
      return `${sortedCharacters}|${plot}|${coreSituation}|${time}|${location}`;
    },
    [],
  );

  // 🎬 Step 3: 핵심 상황 중복 체크 함수 (50% 이상 단어 중복 감지)
  const checkWordOverlap = useCallback(
    (
      text1: string,
      text2: string,
    ): { overlapPercent: number; isWarning: boolean } => {
      if (!text1?.trim() || !text2?.trim())
        return { overlapPercent: 0, isWarning: false };

      const extractWords = (text: string) => {
        return text
          .toLowerCase()
          .replace(/[^\w\s가-힣]/g, " ")
          .split(/\s+/)
          .filter((word) => word.length > 1);
      };

      const words1 = new Set(extractWords(text1));
      const words2 = extractWords(text2);

      if (words1.size === 0 || words2.length === 0)
        return { overlapPercent: 0, isWarning: false };

      const overlappingWords = words2.filter((word) => words1.has(word));
      const overlapPercent = Math.round(
        (overlappingWords.length / words2.length) * 100,
      );

      return {
        overlapPercent,
        isWarning: overlapPercent >= 50,
      };
    },
    [],
  );

  // 🎬 Step 3: 이전 씬 요약 메모이제이션 (툴팁용 - 안정적인 렌더링 보장)
  const previousSceneSummary = useMemo((): string | null => {
    if (sceneHistory.length === 0) return null;
    const lastScene = sceneHistory[sceneHistory.length - 1];
    const parts: string[] = [];
    if (lastScene.settings?.location)
      parts.push(`장소: ${lastScene.settings.location}`);
    if (lastScene.settings?.time)
      parts.push(`시간: ${lastScene.settings.time}`);
    if (lastScene.settings?.coreSituation)
      parts.push(`상황: ${lastScene.settings.coreSituation}`);
    if (lastScene.cliffhanger)
      parts.push(`클리프행어: ${lastScene.cliffhanger}`);
    return parts.length > 0 ? parts.join(" | ") : "이전 Scene 정보 없음";
  }, [sceneHistory]);

  // 🎬 V115.2: Director's Note - 새 인물 추가
  const handleDirectorsNoteAddCharacter = useCallback(() => {
    const trimmed = directorsNoteNewCharacter.trim();
    if (trimmed && !characterInputChips.includes(trimmed)) {
      setCharacterInputChips((prev) => [...prev, trimmed]);
      setDirectorsNoteNewCharacter("");
      console.log(`[🎬 V115.2] Director's Note: Added character "${trimmed}"`);
    }
  }, [directorsNoteNewCharacter, characterInputChips]);

  // 🎬 V115.2: Director's Note - 인물 제거
  const handleDirectorsNoteRemoveCharacter = useCallback((name: string) => {
    setCharacterInputChips((prev) => prev.filter((c) => c !== name));
    console.log(`[🎬 V115.2] Director's Note: Removed character "${name}"`);
  }, []);

  // 🎬 V325: Director's Note - AI 추천 (One-Click Flow: 모드 선택 즉시 실행)
  const handleDirectorsNoteAIRecommend = useCallback(
    async (mode?: "deepen" | "progress" | "relocate" | "timeskip" | "event" | "perspective" | "conclude" | "finale") => {
      // 드롭다운 닫기 (메인 버튼 클릭 또는 모드 선택 시)
      setShowAIRecommendOptions(false);

      // 🎬 V541: 전방위 씬 한계 가드레일
      const currentSceneCount = sceneHistory.length;
      
      // 8씬 하드 제한: conclude/finale 외에는 진행 불가 + 모달 표시
      if (currentSceneCount >= 8 && mode !== 'conclude' && mode !== 'finale') {
        setShowSceneLimitModal(true);
        return;
      }
      
      // 6-7씬 경고: 경고만 표시하고 계속 진행
      if (currentSceneCount >= 6 && currentSceneCount < 8) {
        toast({
          title: t('callnask:sceneWarning.memoryWeakening'),
          description: t('callnask:sceneWarning.recommendConclude'),
          variant: 'default',
          duration: 4000,
        });
      }
      
      // 5씬 완료 시 첫 번째 경고 (중복 방지)
      if (currentSceneCount === 5 && !sceneLimitWarningShownRef.current) {
        sceneLimitWarningShownRef.current = true;
        toast({
          title: t('callnask:sceneWarning.prepareConclusion'),
          description: t('callnask:sceneWarning.prepareDesc'),
          variant: 'default',
          duration: 5000,
        });
      }

      // 모드가 전달되면 설정
      const targetMode = mode || sceneDevelopmentMode;
      if (mode) {
        setSceneDevelopmentMode(mode);
      }

      setIsDirectorsNoteAILoading(true);

      try {
        // 🎬 V541: 슬라이딩 윈도우 컨텍스트 보호
        // 9씬 이상일 경우 1-3번 씬은 요약본으로 대체하여 토큰 오버플로우 방지
        const previousScenesSummary = sceneHistory.map((scene, index) => {
          // 9씬 이상이고 1-3번 씬인 경우 경량화된 요약만 전송
          if (sceneHistory.length >= 9 && index < 3) {
            return {
              sceneNumber: scene.sceneNumber,
              summary: scene.summary || "[초기 씬 - 요약 참조]",
              // keyConflict, cliffhanger, settings 제외하여 토큰 절약
            };
          }
          // 나머지 씬은 전체 정보 전송
          return {
            sceneNumber: scene.sceneNumber,
            summary: scene.summary,
            keyConflict: scene.keyConflict,
            cliffhanger: scene.cliffhanger,
            settings: scene.settings,
          };
        });

        const response = await fetch("/api/scenario/ai-recommend", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(guestToken ? { Authorization: `Bearer ${guestToken}` } : {}),
          },
          body: JSON.stringify({
            coreSituation: directorsNoteFields.coreSituation || "",
            characters: characterInputChips,
            genre: selectedGenre,
            currentContext: originalTopic,
            // 🎬 V131.0: 추가 컨텍스트
            previousScenes: previousScenesSummary,
            targetTokens: scenarioTargetTokens,
            currentSceneNumber: currentSceneNumber,
            // 🎬 V325: 선택된 전개 방식 (One-Click Flow)
            developmentMode: targetMode,
            narrativeState: scenarioFields.narrativeState,
            // 🎬 V540-Final: 성인향 여부 (토큰 로깅용)
            adultContent: scenarioOptionsV2.adultContent || false,
            // 🌍 V560: 언어 코드 전달 - AI 자동 채우기 다국어 지원
            languageCode: storyLanguage || i18n.language || countryConfig.languageCode || "ko",
          }),
        });

        if (response.ok) {
          const { time, location, plot, worldview, coreSituation } =
            await response.json();
          setDirectorsNoteFields((prev) => ({
            ...prev,
            coreSituation: coreSituation || prev.coreSituation,
            time: time || prev.time,
            location: location || prev.location,
            plot: plot || prev.plot,
            worldview: worldview || prev.worldview,
          }));
          console.log(`[🎬 V325] AI Recommendation applied (${targetMode}):`, {
            coreSituation,
            time,
            location,
            plot,
            worldview,
          });

          // 🔧 V536.7: AI 채우기 후 모든 Director's Note textarea 높이 자동 조정
          setTimeout(() => {
            const textareaIds = [
              "input-core-situation",
              "input-directors-worldview",
              "input-directors-plot",
            ];
            textareaIds.forEach((id) => {
              const textarea = document.querySelector(
                `[data-testid="${id}"]`,
              ) as HTMLTextAreaElement;
              if (textarea) {
                textarea.style.height = "auto";
                textarea.style.height = textarea.scrollHeight + "px";
              }
            });
          }, 50);
        } else {
          toast({
            title: t("toast.aiFillFailed"),
            description: t("toast.aiFillFailedDesc"),
            variant: "destructive",
          });
        }
      } catch (error) {
        console.error("[🎬 V325] AI Recommendation error:", error);
        toast({
          title: t("toast.aiFillError"),
          description: t("toast.aiFillErrorDesc"),
          variant: "destructive",
        });
      } finally {
        setIsDirectorsNoteAILoading(false);
      }
    },
    [
      directorsNoteFields.coreSituation,
      characterInputChips,
      selectedGenre,
      originalTopic,
      guestToken,
      toast,
      sceneHistory,
      scenarioTargetTokens,
      currentSceneNumber,
      sceneDevelopmentMode,
    ],
  );

  // 🎬 V115.2 + V117.0: Director's Note - 진행 (모드별 분기)
  const handleDirectorsNoteSubmit = useCallback(async () => {
    // 🎬 V161.3 DEBUG: 함수 호출 확인 - 모든 관련 상태값 로깅
    console.log("[🎬 V161.3 DEBUG] handleDirectorsNoteSubmit 호출됨:", {
      directorsNoteMode,
      focusedSceneIndex,
      hasCoreSituation: !!directorsNoteFields.coreSituation.trim(),
      coreSituationLength: directorsNoteFields.coreSituation.length,
      hasPlot: !!directorsNoteFields.plot.trim(),
      plotLength: directorsNoteFields.plot.length,
      displayedMessagesLength: displayedMessages.length,
      sceneHistoryLength: sceneHistory.length,
    });

    // 📖 V520.24: Director's Note 생성 시 activeScenarioGenreRef 동기화
    // 이렇게 해야 submitQuestion에서 생성되는 턴에 올바른 sceneGenre가 할당되고
    // V520 Visual Narrative 렌더링이 정상 작동함
    if (selectedGenre) {
      const normalizedGenre = normalizeGenreFE(selectedGenre);
      if (normalizedGenre) {
        activeScenarioGenreRef.current = normalizedGenre;
        console.log(
          `[📖 V520.24] Director's Note: activeScenarioGenreRef synced to '${normalizedGenre}'`,
        );
      }
    }

    // 🎬 Step 3: 새 Scene 생성 시 이전 Scene과 핵심 상황 중복 체크
    if (
      focusedSceneIndex === null &&
      sceneHistory.length > 0 &&
      directorsNoteFields.coreSituation.trim()
    ) {
      const lastScene = sceneHistory[sceneHistory.length - 1];
      const previousCoreSituation = lastScene.settings?.coreSituation || "";
      const { overlapPercent, isWarning } = checkWordOverlap(
        previousCoreSituation,
        directorsNoteFields.coreSituation,
      );

      if (isWarning) {
        const confirmProceed = window.confirm(
          `⚠️ 장면이 반복될 수 있습니다\n\n` +
            `현재 핵심 상황이 이전 Scene과 ${overlapPercent}% 유사합니다.\n` +
            `전개를 조금 더 구체화해 보세요.\n\n` +
            `그래도 진행하시겠습니까?`,
        );
        if (!confirmProceed) {
          console.log(
            `[🎬 Step 3] Scene overlap warning - user cancelled (${overlapPercent}% overlap)`,
          );
          return;
        }
        console.log(
          `[🎬 Step 3] Scene overlap warning - user proceeded anyway (${overlapPercent}% overlap)`,
        );
      }
    }

    // 🎬 V117.0: Edit 모드 - 기존 Scene 수정 및 재생성
    if (directorsNoteMode === "edit" && focusedSceneIndex !== null) {
      const scene = sceneHistory[focusedSceneIndex];
      if (!scene) {
        console.error("[🎬 V117.0] Cannot find focused scene");
        setShowDirectorsNote(false);
        return;
      }

      console.log(`[🎬 V117.0] Updating Scene ${scene.sceneNumber} settings`);

      // 🎬 V119.0: Scene 설정 업데이트 (worldview와 coreSituation 독립 관리)
      const updatedScene = {
        ...scene,
        settings: {
          time: directorsNoteFields.time || scene.settings.time,
          location: directorsNoteFields.location || scene.settings.location,
          worldview: directorsNoteFields.worldview || scene.settings.worldview, // V119.0: 독립 필드
          plot: directorsNoteFields.plot || scene.settings.plot,
          coreSituation:
            directorsNoteFields.coreSituation || scene.settings.coreSituation, // V119.0: 독립 필드
        },
        characters: [...characterInputChips],
      };

      // 해당 Scene 메시지 범위 삭제 (재생성 준비)
      const startIdx = scene.messageStartIndex;
      const endIdx = scene.messageEndIndex;

      // 🎬 V119.2 FIX: 재생성 가드를 DB 삭제 **전에** 설정
      // 이렇게 해야 DB 삭제 중 useQuery refetch가 발생해도 메시지 동기화가 차단됨
      regenerationStartIndexRef.current = startIdx;
      console.log(
        `[🎬 V119.2] Regeneration guard set BEFORE DB delete: startIdx=${startIdx}`,
      );

      // 🎬 V119.1: 삭제할 메시지 ID 수집 (DB에서 삭제하기 위해)
      const messagesToDelete = displayedMessages.slice(startIdx, endIdx);
      const messageIdsToDelete = messagesToDelete
        .map((m) => m.id)
        .filter((id): id is number => typeof id === "number" && id > 0);

      // 🎬 V119.1: DB에서 메시지 삭제
      if (messageIdsToDelete.length > 0 && embedCode && guestToken) {
        try {
          console.log(
            `[🎬 V119.1] Deleting ${messageIdsToDelete.length} messages from DB:`,
            messageIdsToDelete,
          );
          const response = await fetch(
            `/api/embed/${embedCode}/messages/range`,
            {
              method: "DELETE",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${guestToken}`,
              },
              body: JSON.stringify({ messageIds: messageIdsToDelete }),
            },
          );

          if (response.ok) {
            const result = await response.json();
            console.log(
              `[🎬 V119.1] Successfully deleted ${result.deletedCount} messages from DB`,
            );
          } else {
            console.error(
              "[🎬 V119.1] Failed to delete messages from DB:",
              await response.text(),
            );
          }
        } catch (error) {
          console.error("[🎬 V119.1] Error deleting messages from DB:", error);
        }
      }

      // 🎬 V119.0: 후속 Scene 메시지 임시 보관 (detach pattern)
      // 중간 Scene 재생성 시 후속 메시지를 분리하고, 재생성 완료 후 다시 붙임
      const isMiddleSceneRegen = focusedSceneIndex < sceneHistory.length - 1;

      if (isMiddleSceneRegen) {
        // 후속 Scene 메시지들 저장 (재생성 완료 후 다시 append)
        pendingSubsequentMessagesRef.current = displayedMessages.slice(endIdx);

        // 🎬 V119.0: 후속 Scene 객체들 전체 저장 (메시지 개수 포함)
        const subsequentScenes = sceneHistory
          .slice(focusedSceneIndex + 1)
          .map((s) => ({
            ...s,
            // 원래 메시지 개수 저장 (인덱스 재계산에 사용)
            _originalMsgCount: s.messageEndIndex - s.messageStartIndex,
          }));
        pendingSubsequentScenesRef.current = subsequentScenes as any;

        console.log(
          `[🎬 V119.0] Detached ${pendingSubsequentMessagesRef.current.length} subsequent messages, ${subsequentScenes.length} scenes`,
        );
      } else {
        pendingSubsequentMessagesRef.current = [];
        pendingSubsequentScenesRef.current = [];
      }

      // 🎬 V552.2: 재생성 실패 시 복원을 위한 백업 저장
      regenerationBackupRef.current = {
        messages: [...displayedMessages],
        scenes: [...sceneHistory],
      };

      // 🎬 V119.0: 해당 Scene + 후속 메시지 모두 삭제 (재생성 시 append로 추가됨)
      setDisplayedMessages((prev) => prev.slice(0, startIdx));

      // 🎬 V119.0: Scene history 업데이트 - 재생성 대상 Scene만 리셋
      // 후속 Scene들은 sceneHistory에서 일시적으로 제거 (재생성 완료 후 복원)
      setSceneHistory((prev) => {
        const updated = [...prev];
        // 현재 Scene 설정 업데이트 + messageEndIndex를 startIdx로 리셋
        updated[focusedSceneIndex] = {
          ...updatedScene,
          messageEndIndex: startIdx,
        };

        // 후속 Scene들 제거 (재생성 완료 시 다시 추가)
        return updated.slice(0, focusedSceneIndex + 1);
      });

      // Director's Note 팝업 닫기
      setShowDirectorsNote(false);
      setFocusedSceneIndex(null);
      setDirectorsNoteMode("new");

      // 🎬 V119.0: 재생성할 Scene 추적 (messageEndIndex 동기화용)
      setRegeneratingSceneIndex(focusedSceneIndex);
      setGeneratingSceneNumber(scene.sceneNumber); // 🎬 V552: 재생성 시 Scene 번호 고정
      setCurrentSceneNumber(scene.sceneNumber);

      // Scene 재생성 트리거
      const regeneratePrompt =
        directorsNoteFields.coreSituation.trim() ||
        directorsNoteFields.plot.trim() ||
        `Scene ${scene.sceneNumber} regenerate`;
      toast({
        title: t("callnask:toast.sceneRegenerating", {
          number: scene.sceneNumber,
        }),
        description: t("callnask:toast.sceneRegeneratingDesc"),
      });
      submitQuestion(regeneratePrompt, true);
      return;
    }

    // 🎬 V115.2: New 모드 - 기존 로직 (새 Scene 추가)
    const currentHash = getSettingsHash(
      characterInputChips,
      directorsNoteFields.plot,
      directorsNoteFields.coreSituation,
      directorsNoteFields.time,
      directorsNoteFields.location,
    );
    const isSettingChanged =
      lastScenarioSettingsHash !== "" &&
      currentHash !== lastScenarioSettingsHash;

    // 설정 해시 업데이트
    setLastScenarioSettingsHash(currentHash);

    // 🎬 V119.0: scenarioFields에 Director's Note 필드 동기화 (worldview와 coreSituation 독립 관리)
    setScenarioFields((prev) => ({
      ...prev,
      time: directorsNoteFields.time || prev.time,
      location: directorsNoteFields.location || prev.location,
      plot: directorsNoteFields.plot || prev.plot,
      worldview: directorsNoteFields.worldview || prev.worldview, // V119.0: 독립 필드
      coreSituation: directorsNoteFields.coreSituation || prev.coreSituation,
    }));

    // Case A: 설정 변경 → 새로운 Scene 생성
    if (
      isSettingChanged ||
      (displayedMessages.length > 0 &&
        (directorsNoteFields.coreSituation.trim() ||
          directorsNoteFields.plot.trim()))
    ) {
      console.log(
        `[🎬 V115.2] Director's Note: Scene change detected - creating Scene ${currentSceneNumber + 1}`,
      );

      // 현재 Scene 요약 생성 후 다음 Scene 시작
      if (displayedMessages.length > 0) {
        // Scene 구분선용 메시지 추가 (시각적 구분)
        const sceneBreakMessage: Message = {
          id: Date.now(),
          groupChatId: groupChatId || 0,
          senderType: "system",
          senderName: "Scene Break",
          senderAgentId: null,
          content: `--- Scene ${currentSceneNumber + 1} ---`,
          isRead: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          replyToId: null,
          likeCount: 0,
          reactions: null,
        };

        // 🎬 V162.8: Scene break 마커 기록 (순수 파생 접근법)
        const newSceneNumber = currentSceneNumber + 1;
        const currentTurnCount = watchModeTurns.length;

        setDisplayedMessages((prev) => [...prev, sceneBreakMessage]);
        setCurrentSceneNumber(newSceneNumber);
        setTurnsInCurrentScene(0);

        // Scene break 마커 추가 (현재 턴 수를 Scene 1의 종료 지점으로 기록)
        setSceneBreakMarkers((prev) => [...prev, currentTurnCount]);
        console.log(
          `[🎬 V162.8] Scene break marker added at turn ${currentTurnCount}`,
        );

        // 🎬 V550.0: 씬 완료 시 자동 요약 생성 - 종료된 씬의 내용을 2~3줄로 요약
        const endingSceneNumber = currentSceneNumber;
        const endingSceneStartIndex =
          sceneBreakMarkers.length > 0
            ? sceneBreakMarkers[sceneBreakMarkers.length - 1]
            : 0;
        const endingSceneTurns = watchModeTurns.slice(
          endingSceneStartIndex,
          currentTurnCount,
        );

        if (endingSceneTurns.length > 0) {
          console.log(
            `[🎬 V550.0] Auto-summarizing Scene ${endingSceneNumber}: ${endingSceneTurns.length} turns`,
          );

          // 비동기 요약 생성 (UI 블로킹 없음)
          (async () => {
            try {
              setIsGeneratingSceneSummary(true);
              const messagesForSummary = endingSceneTurns.map((t) => ({
                speaker: t.speaker || "Narrator",
                content: t.content,
              }));

              const summaryResponse = await fetch("/api/scene/summarize", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  sceneNumber: endingSceneNumber,
                  messages: messagesForSummary,
                  currentSettings: scenarioFields,
                  genre: selectedGenre,
                  topic: originalTopic,
                }),
              });

              if (summaryResponse.ok) {
                const summaryData = await summaryResponse.json();
                console.log(
                  `[🎬 V550.0] Scene ${endingSceneNumber} summary generated:`,
                  summaryData.summary?.slice(0, 100),
                );

                // sceneHistory에 요약 저장
                setSceneHistory((prev) =>
                  prev.map((s) =>
                    s.sceneNumber === endingSceneNumber
                      ? {
                          ...s,
                          summary: summaryData.summary || "",
                          keyConflict: summaryData.keyConflict || "",
                          cliffhanger: summaryData.cliffhanger || "",
                        }
                      : s,
                  ),
                );
              }
            } catch (err) {
              console.error(
                `[🎬 V550.0] Scene summary generation failed:`,
                err,
              );
            } finally {
              setIsGeneratingSceneSummary(false);
            }
          })();
        }
      }
    } else {
      // Case B: 설정 유지 → 대화 이어가기
      console.log(
        `[🎬 V115.2] Director's Note: No setting change - continuing current scene`,
      );
    }

    // Director's Note 팝업 닫기
    setShowDirectorsNote(false);

    // 🎬 V161.2: 대화 생성 트리거 수정 - focusedSceneIndex === null로 새 Scene 모드 판단
    // directorsNoteMode 상태보다 focusedSceneIndex가 더 신뢰할 수 있는 기준
    const hasNewCoreSituation = directorsNoteFields.coreSituation.trim();
    const isActuallyNewSceneMode = focusedSceneIndex === null; // 더 신뢰할 수 있는 기준

    // 🎬 V161.7: Director's Note 생성 시 라이브러리 보호 해제
    // 새 메시지가 서버에서 도착할 수 있도록 loadedDisplayedMessagesLengthRef 초기화
    // 이렇게 해야 V161.7 가드가 새 메시지를 차단하지 않음
    loadedDisplayedMessagesLengthRef.current = 0;
    console.log(
      "[🎬 V161.7] Director's Note generation started - library protection cleared",
    );

    if (hasNewCoreSituation) {
      // 🎬 V546.1: coreSituation을 question으로 전달 (언어 감지용)
      // 중복 출력 방지는 서버 측 V545.3/V545.4 프롬프트로 처리
      console.log(
        "[🎬 V546.1] Director's Note: Using coreSituation as prompt (echo prevention via V545.3)",
      );
      submitQuestion(
        directorsNoteFields.coreSituation.trim(),
        displayedMessages.length > 0,
      );
    } else if (directorsNoteFields.plot.trim()) {
      // coreSituation 없고 plot만 있으면 plot으로 생성
      console.log("[🎬 V161.2] Director's Note: Using plot as prompt");
      submitQuestion(
        directorsNoteFields.plot.trim(),
        displayedMessages.length > 0,
      );
    } else if (isActuallyNewSceneMode) {
      // 새 Scene 모드인데 내용이 전혀 없으면 자동 프롬프트 생성
      const autoPrompt = `Scene ${currentSceneNumber} 시작 - 이전 장면에서 이어지는 이야기를 자연스럽게 전개해주세요.`;
      console.log(
        "[🎬 V161.2] Directors Note: Auto-generating scene prompt:",
        autoPrompt,
      );
      submitQuestion(autoPrompt, displayedMessages.length > 0);
    } else {
      // Edit 모드에서 아무 내용도 없으면 아무것도 하지 않음
      console.log(
        "[🎬 V161.2] Directors Note: No action taken (edit mode with no content)",
      );
    }
  }, [
    characterInputChips,
    directorsNoteFields,
    lastScenarioSettingsHash,
    getSettingsHash,
    displayedMessages.length,
    currentSceneNumber,
    groupChatId,
    directorsNoteMode,
    focusedSceneIndex,
    sceneHistory,
    toast,
    scenarioFields,
    selectedGenre,
    fanficOptions,
    checkWordOverlap,
    normalizeGenreFE, // 🎬 V162.4 + Step 3 + V520.24
    // Note: submitQuestion is intentionally omitted - defined later in component
  ]);

  // 🎬 V117.0: Scene 포커스 핸들러 (클릭 시 해당 Scene 설정 로드)
  // 🎬 V161.0: genre와 fanficOptions도 로드
  const handleFocusScene = useCallback(
    (sceneIndex: number) => {
      const scene = sceneHistory[sceneIndex];
      if (!scene) return;

      console.log(
        `[🎬 V117.0] Focusing Scene ${scene.sceneNumber}:`,
        scene.settings,
      );

      setFocusedSceneIndex(sceneIndex);
      setDirectorsNoteMode("edit");
      setDirectorsNoteFields({
        coreSituation: scene.settings.coreSituation || "",
        time: scene.settings.time || "",
        location: scene.settings.location || "",
        plot: scene.settings.plot || "",
        worldview: scene.settings.worldview || "", // 🎬 V118.0
      });
      // Scene의 캐릭터도 로드
      if (scene.characters && scene.characters.length > 0) {
        setCharacterInputChips(scene.characters);
      }
      // 🎬 V161.0: Scene의 genre와 fanficOptions 로드
      if (scene.genre) {
        setSelectedGenre(scene.genre);
      }
      if (scene.fanficOptions) {
        setFanficOptions(scene.fanficOptions);
      }
      setShowDirectorsNote(true);
    },
    [sceneHistory],
  );

  // 🎬 V117.0: Scene 클릭으로 스크롤 및 포커스
  const handleSceneNavClick = useCallback(
    (sceneIndex: number) => {
      const scene = sceneHistory[sceneIndex];
      if (!scene) return;

      // 해당 Scene의 첫 메시지로 스크롤
      const messageElement = document.querySelector(
        `[data-message-index="${scene.messageStartIndex}"]`,
      );
      if (messageElement) {
        messageElement.scrollIntoView({ behavior: "smooth", block: "center" });
      }

      // Scene 포커스 설정 (Director's Note 자동으로 열지 않음)
      setFocusedSceneIndex(sceneIndex);
      console.log(`[🎬 V117.0] Navigated to Scene ${scene.sceneNumber}`);
    },
    [sceneHistory],
  );

  // 🎬 V115.2 + V117.0: Director's Note 열 때 모드에 따른 초기화
  // 🎬 V161.0: 새 Scene 생성 시 가장 최근 Scene의 설정을 상속 (genre, fanficOptions 포함)
  const handleOpenDirectorsNote = useCallback(() => {
    // 🎬 V161.3 + V161.6: Director's Note 열 때 isWaitingForResponse 초기화 (state + ref 모두)
    // 이전 시나리오 실행 후 남아있는 latch를 해제하여 "진행" 버튼 활성화
    // V161.6: submitQuestion 내부에서 ref도 체크하므로 ref도 함께 초기화해야 함
    setIsWaitingForResponse(false);
    isWaitingForResponseRef.current = false; // 🎬 V161.6: ref도 동기 초기화
    console.log(
      "[🎬 V161.6] Director's Note opened - isWaitingForResponse cleared (state + ref)",
    );

    if (focusedSceneIndex !== null && sceneHistory[focusedSceneIndex]) {
      // 🎬 V117.0: 기존 Scene 수정 모드
      const scene = sceneHistory[focusedSceneIndex];
      setDirectorsNoteMode("edit");
      const fields = {
        coreSituation: scene.settings.coreSituation || "",
        time: scene.settings.time || "",
        location: scene.settings.location || "",
        plot: scene.settings.plot || "",
        worldview: scene.settings.worldview || "", // 🎬 V118.0
      };
      setDirectorsNoteFields(fields);
      setInitialDirectorsNoteFields(fields); // 🎬 V131.0: 초기값 저장
      // 🎬 V161.0: Scene의 genre와 fanficOptions 로드
      if (scene.genre) {
        setSelectedGenre(scene.genre);
      }
      if (scene.fanficOptions) {
        setFanficOptions(scene.fanficOptions);
      }
    } else {
      // 새로운 Scene 추가 모드
      setDirectorsNoteMode("new");
      setFocusedSceneIndex(null);

      // 🎬 V544: 이전 씬 설정값을 placeholder용으로 저장
      const lastScene =
        sceneHistory.length > 0 ? sceneHistory[sceneHistory.length - 1] : null;
      setPreviousSceneSettings({
        coreSituation: lastScene?.settings.coreSituation || "",
        worldview:
          lastScene?.settings.worldview || scenarioFields.worldview || "",
        plot: lastScene?.settings.plot || "",
      });

      // 🎬 V544: 모든 필드를 비우고 placeholder로만 이전 값 참조
      const fields = {
        coreSituation: "", // 비워둠 - placeholder로 이전 값 참조
        time: lastScene?.settings.time || scenarioFields.time,
        location: lastScene?.settings.location || scenarioFields.location,
        plot: "", // 비워둠 - placeholder로 이전 값 참조
        worldview: "", // 🎬 V544: 비워둠 - placeholder로 이전 값 참조
      };
      setDirectorsNoteFields(fields);
      setInitialDirectorsNoteFields(fields); // 🎬 V131.0: 초기값 저장
      setSelectedDevelopmentMode(null); // 🎬 V544: 전개 방식 선택 초기화

      // 🎬 V161.0: 가장 최근 Scene의 genre와 fanficOptions 상속
      if (lastScene?.genre) {
        setSelectedGenre(lastScene.genre);
      }
      if (lastScene?.fanficOptions) {
        setFanficOptions(lastScene.fanficOptions);
      }
    }
    setShowDirectorsNote(true);
  }, [scenarioFields, focusedSceneIndex, sceneHistory]);

  // 🎬 V131.0: Director's Note 리셋 핸들러
  const handleDirectorsNoteReset = useCallback(() => {
    setDirectorsNoteFields(initialDirectorsNoteFields);
    console.log("[🎬 V131.0] Director's Note: Reset to initial values");
  }, [initialDirectorsNoteFields]);

  const handleProvokerShuffle = useCallback(() => {
    if (!suggestedQuestion) return;

    trackHandClickShuffle(activeTab, suggestedQuestion.source); // 📊 Analytics v2

    setIsHandAnimating(true);
    setTimeout(() => setIsHandAnimating(false), 200);

    if (
      suggestedQuestion.source === "PERSPECTIVES" &&
      lastPerspectivesCache.length > 1
    ) {
      const currentIdx = lastPerspectivesCache.indexOf(suggestedQuestion.text);
      const cycleLimit = Math.min(
        lastPerspectivesCache.length,
        HAND_ICON_QUESTION_LIMIT,
      );
      const nextIdx = (currentIdx + 1) % cycleLimit;
      setSuggestedQuestion({
        text: lastPerspectivesCache[nextIdx],
        source: "PERSPECTIVES",
      });
    } else if (
      suggestedQuestion.source === "PROVOKER" ||
      suggestedQuestion.source === "FALLBACK"
    ) {
      if (provokerQueue.length > 0) {
        const cycleLimit = Math.min(
          provokerQueue.length,
          HAND_ICON_QUESTION_LIMIT,
        );
        const nextIdx = (provokerIndex + 1) % cycleLimit;
        setProvokerIndex(nextIdx);
      }
    }
  }, [
    suggestedQuestion,
    lastPerspectivesCache,
    provokerQueue,
    provokerIndex,
    activeTab,
  ]);

  // ✋ Shadow Provoker v2: Insert 핸들러 → 🎯 Step 16v2: 질문 목록 팝업으로 변경
  const handleProvokerInsert = useCallback(() => {
    setIsHandAnimating(true);
    setTimeout(() => setIsHandAnimating(false), 300);

    // 질문 목록 팝업 열기
    setShowQuestionList(true);
    console.log("[🎯 Step 16v2] Question list popup opened");
  }, []);

  // 🎯 Step 16v2: 질문 목록에서 질문 선택 시
  const handleSelectQuestion = useCallback(
    (
      questionText: string,
      isNodeQuestion: boolean = false,
      nodeId?: string,
    ) => {
      trackHandClickInsert(
        activeTab,
        questionText,
        isNodeQuestion ? "NODE" : "PROVOKER",
      );

      setShowQuestionList(false);

      if (isNodeQuestion && nodeId) {
        // 🎯 노드 질문: 입력창에 삽입 + pendingNodeId 설정 (단일 노드만 응답)
        setMessageInput(questionText);
        setPendingNodeId(nodeId);
        setShowUnverifiedBadge(false);
        mainInputRef.current?.focus();
        console.log(`[🎯 Step 16v2] Node question prepared: ${nodeId}`);
      } else {
        // 일반 질문: 입력창에 삽입
        setMessageInput(questionText);
        setShowUnverifiedBadge(true);
        mainInputRef.current?.focus();
      }

      console.log(
        `[🎯 Step 16v2] Question selected: "${questionText.slice(0, 30)}..." isNode=${isNodeQuestion}`,
      );
    },
    [activeTab],
  );

  const [lastDebateQuestion, setLastDebateQuestion] = useState<string | null>(
    null,
  ); // 🧠 Step 51 Fix: Deep Search용 원래 질문
  const speakersLoadedRef = useRef(false);

  // 🛑 Step 86: 네비게이션 시 스트리밍 취소를 위한 AbortController Set
  // 여러 개의 병렬 요청을 동시에 추적하고, 네비게이션 시에만 모두 취소
  const activeControllersRef = useRef<Set<AbortController>>(new Set());
  const isComponentMountedRef = useRef<boolean>(true);
  // 🛑 Step 122: "홈으로" 버튼 클릭 후 비동기 캐시 업데이트 방지
  const isResettingRef = useRef<boolean>(false);

  // 새 요청 시작 시 controller 등록
  const registerAbortController = () => {
    const controller = new AbortController();
    activeControllersRef.current.add(controller);
    return controller;
  };

  // 요청 완료 시 controller 제거
  const unregisterAbortController = (controller: AbortController) => {
    activeControllersRef.current.delete(controller);
  };

  // 네비게이션 시 모든 요청 취소
  const abortAllRequests = () => {
    console.log(
      `[🛑 ABORT ALL] Cancelling ${activeControllersRef.current.size} in-progress requests`,
    );
    activeControllersRef.current.forEach((controller) => controller.abort());
    activeControllersRef.current.clear();
  };

  // 🖱️ 스피커 칩 드래그 스크롤 (마우스 전용, 터치는 네이티브 스크롤 사용)
  const speakerChipsRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef({
    isMouseDown: false,
    hasDragged: false,
    startX: 0,
    scrollStartX: 0,
  });

  const handleSpeakerChipsMouseDown = (e: React.MouseEvent) => {
    const container = speakerChipsRef.current;
    if (!container) return;

    dragStateRef.current = {
      isMouseDown: true,
      hasDragged: false,
      startX: e.clientX,
      scrollStartX: container.scrollLeft,
    };
  };

  const handleSpeakerChipsMouseMove = (e: React.MouseEvent) => {
    const state = dragStateRef.current;
    if (!state.isMouseDown) return;

    const container = speakerChipsRef.current;
    if (!container) return;

    const deltaX = state.startX - e.clientX;

    // 5px 이상 이동하면 드래그로 판단
    if (Math.abs(deltaX) > 5) {
      state.hasDragged = true;
      container.scrollLeft = state.scrollStartX + deltaX;
    }
  };

  const handleSpeakerChipsMouseUp = () => {
    setTimeout(() => {
      dragStateRef.current.isMouseDown = false;
      dragStateRef.current.hasDragged = false;
    }, 50);
  };

  const handleSpeakerChipsMouseLeave = () => {
    dragStateRef.current.isMouseDown = false;
    dragStateRef.current.hasDragged = false;
  };

  // 📰 Google News 상태 - The Big 5 Categories
  const [selectedNewsSection, setSelectedNewsSection] =
    useState<string>("SPORTS"); // Default to 🏟️ SPORTS

  // 🎯 Daily Quest System: Track today's betting count
  const [showAllNews, setShowAllNews] = useState(false); // Toggle for viewing all news vs Today's Pick only
  const DAILY_QUEST_TARGET = 3; // Target: 3 predictions per day

  // 🖱️ 뉴스 섹션 탭 드래그 스크롤 (마우스 전용, 터치는 네이티브 스크롤 사용)
  const newsSectionRef = useRef<HTMLDivElement>(null);
  const newsSectionDragRef = useRef({
    isMouseDown: false,
    hasDragged: false,
    startX: 0,
    scrollStartX: 0,
  });

  const handleNewsSectionMouseDown = (e: React.MouseEvent) => {
    const container = newsSectionRef.current;
    if (!container) return;

    newsSectionDragRef.current = {
      isMouseDown: true,
      hasDragged: false,
      startX: e.clientX,
      scrollStartX: container.scrollLeft,
    };
  };

  const handleNewsSectionMouseMove = (e: React.MouseEvent) => {
    const state = newsSectionDragRef.current;
    if (!state.isMouseDown) return;

    const container = newsSectionRef.current;
    if (!container) return;

    const deltaX = state.startX - e.clientX;

    if (Math.abs(deltaX) > 5) {
      state.hasDragged = true;
      container.scrollLeft = state.scrollStartX + deltaX;
    }
  };

  const handleNewsSectionMouseUp = () => {
    setTimeout(() => {
      newsSectionDragRef.current.isMouseDown = false;
      newsSectionDragRef.current.hasDragged = false;
    }, 50);
  };

  const handleNewsSectionMouseLeave = () => {
    newsSectionDragRef.current.isMouseDown = false;
    newsSectionDragRef.current.hasDragged = false;
  };

  const activeAgent = agents.find((a) => a.id === selectedAgentId) || agents[0];

  // 🔄 Step 205: 새 질문을 위한 세션 초기화 (카드 클릭 시 사용)
  // handleGoHome과 달리 HOME 모드로 전환하지 않음 - 새 대화 시작 전 세션 정리용
  // 🎯 세션 초기화와 새 질문 전송을 순차적으로 처리하기 위해 Promise 반환
  const resetSessionForNewQuestion = async (): Promise<void> => {
    console.log(
      "[🔄 Step 205] resetSessionForNewQuestion called - clearing session for new question",
    );

    // 0. 🔐 V60.6: Watch Mode 정리 + 서버 취소 (대화방 격리 강화)
    // 이전 groupChatId 저장 후 서버에 취소 요청
    const oldGroupChatId = groupChatIdRef.current;
    if (watchStateRef.current === "running" || oldGroupChatId) {
      console.log(
        `[🔄 Step 205] Stopping Watch Mode for chat room isolation - oldGroupChatId=${oldGroupChatId}`,
      );
      await stopWatchLoop({ groupChatIdToCancel: oldGroupChatId });
    }
    setWatchState("idle");
    // 🔐 V62.1: Watch Mode 턴 상태 초기화 (이전 대화방 메시지가 새 방에서 보이지 않도록)
    setWatchModeTurns([]);
    setWatchModeScript(null);
    setCurrentTurnIndex(0);

    // 1. 진행 중인 요청 취소
    abortAllRequests();

    // 2. 리셋 플래그 설정
    isResettingRef.current = true;

    // 3. 세션 epoch 증가 + 새 세션 ID + 시작 시간 생성
    sessionEpochRef.current += 1;
    const newStartTime = Date.now();
    const newSessionId = `chat_${newStartTime}_${Math.random().toString(36).slice(2, 9)}`;
    setChatSessionId(newSessionId);
    chatSessionIdRef.current = newSessionId;
    setSessionStartTime(newStartTime);
    sessionStartTimeRef.current = newStartTime;
    console.log(
      `[🔄 Step 205] New session: epoch=${sessionEpochRef.current}, id=${newSessionId}, startTime=${newStartTime}`,
    );

    // 4. 클라이언트 상태 즉시 초기화
    setDisplayedMessages([]);
    messageQueueRef.current = [];
    queuedIdsRef.current.clear();
    isProcessingQueueRef.current = false;
    lastDisplayedIdRef.current = 0;
    setIsWaitingForResponse(false);
    isWaitingForResponseRef.current = false;
    setLoadingPerspectives(false);
    setExpandingSpeaker(null);
    setSpeakerChips([]);
    speakersLoadedRef.current = false;
    // 캐릭터 색상 캐시도 초기화
    Object.keys(characterColorCache).forEach(
      (key) => delete characterColorCache[key],
    );
    colorIndex = 0;
    // 추천 질문 및 검색 결과 없음 플래그 초기화
    setCurrentDeepDiveQuestions(null);
    setHasNoSearchResults(false);
    // 🎯 Step 225: 초기 대화 요약 초기화
    setObjectiveSummary(null);
    // 🎯 V10.1: anchorTeaser 및 sourcesCatalog 초기화
    setAnchorTeaser(null);
    setSourcesCatalog([]);
    setIsSimulation(false);
    // 메시지 처리 기록 초기화
    lastProcessedMessagesRef.current = "";
    // snapshot 복원 기록 초기화
    lastSnapshotRestoredRef.current = null;

    // 5. 이전 세션 쿼리 취소 + 캐시 삭제
    queryClient.cancelQueries({
      queryKey: [`/api/embed/${embedCode}/messages`],
    });
    queryClient.cancelQueries({ queryKey: ["embed", embedCode, "messages"] });
    queryClient.removeQueries({
      queryKey: [`/api/embed/${embedCode}/messages`],
    });
    queryClient.removeQueries({ queryKey: ["embed", embedCode, "messages"] });

    // 6. 새 세션의 캐시를 빈 배열로 미리 설정 (기존 쿼리 키 사용 - useQuery와 일치)
    queryClient.setQueryData(
      ["embed", embedCode, "messages", newSessionId],
      [],
    );

    // 7. 서버 측 메시지 삭제 및 새 groupChatId 받기 (동기적 대기) - 🎯 Step 211: 토스트 표시 안함
    try {
      await resetChatMutation.mutateAsync({ showToast: false });
      console.log("[🔄 Step 205] Reset mutation completed successfully");
    } catch (error) {
      console.error("[🔄 Step 205] Reset mutation failed:", error);
    } finally {
      // 8. 리셋 플래그 해제 (mutation 완료 후)
      isResettingRef.current = false;
    }
  };

  // 🏠 Step 123 + V144.0: 홈으로 돌아가기 핸들러 - 즉시 모든 상태 초기화
  // V144.0: preserveGenre 매개변수 추가 - 수동 홈 이동 시에만 장르 유지
  // V534.2: resetEditingId 매개변수 추가 - 새 시나리오 시작 시에만 editingFanficId 초기화
  const handleGoHome = (options?: {
    preserveGenre?: boolean;
    resetEditingId?: boolean;
  }) => {
    const { preserveGenre = false, resetEditingId = true } = options || {};
    console.log(
      `[🏠 Step 123+V144.0] handleGoHome called - switching to HOME mode (preserveGenre=${preserveGenre})`,
    );
    // 0. 🔐 V60.6: Watch Mode 정리 + 서버 취소 (대화방 격리 강화)
    // 이전 groupChatId 저장 후 서버에 취소 요청
    const oldGroupChatId = groupChatIdRef.current;
    if (watchStateRef.current === "running" || oldGroupChatId) {
      console.log(
        `[🏠 Step 123] Stopping Watch Mode for chat room isolation - oldGroupChatId=${oldGroupChatId}`,
      );
      stopWatchLoop({ groupChatIdToCancel: oldGroupChatId });
    }
    setWatchState("idle");
    // 🔐 V62.1: Watch Mode 턴 상태 초기화 (이전 대화방 메시지가 새 방에서 보이지 않도록)
    setWatchModeTurns([]);
    setWatchModeScript(null);
    setCurrentTurnIndex(0);

    // 🎬 V126.1 + V144.0: 시나리오 설정 리셋
    setCharacterInputChips([]);
    // V144.0: preserveGenre가 true일 때만 장르 유지 (수동 홈 이동)
    // 자동 리셋(409 복구 등)에서는 장르도 초기화
    if (!preserveGenre) {
      setSelectedGenre(null);
      // 📖 V520.17: 시나리오 완전 리셋 시 ref도 초기화 (새 시나리오 시작 대비)
      activeScenarioGenreRef.current = null;
      console.log(
        "[📖 V520.17] activeScenarioGenreRef reset to null (full scenario reset)",
      );
    }
    setMessageInput("");
    setScenarioFields({
      title: "",
      time: "",
      location: "",
      worldview: "",
      plot: "",
      coreSituation: "",
    });
    setScenarioTargetTurns(12);
    // 🎬 V559.2: 씬 히스토리 및 씬 번호 완전 초기화 - 새 팬픽 시작 시 이전 세션 컨텍스트 완전 제거
    setSceneHistory([]);
    setCurrentSceneNumber(1);
    // 🎬 V541: 새 세션 시작 시 5씬 경고 ref 리셋
    sceneLimitWarningShownRef.current = false;
    setSceneBreakMarkers([]); // 🎬 V559.2: 씬 구분 마커도 초기화
    pendingSubsequentScenesRef.current = []; // 🎬 V559.2: 대기 중인 후속 씬 초기화
    setFanficOptions({}); // V144.0: fanfic 옵션은 항상 리셋
    // 🎬 V534.2: 보관함 편집 ID 초기화 (resetEditingId가 true일 때만)
    // 새 시나리오 시작 시에는 초기화, 보관함에서 불러오기 전 등에서는 유지
    if (resetEditingId) {
      setEditingFanficId(null);
      console.log("[🏠 V534.2] editingFanficId reset to null");
    }
    console.log(
      `[🏠 V126.1+V144.0+V534.2] Scenario settings reset - characters, input, fields, turns, fanficOptions (genre preserved=${preserveGenre}, resetEditingId=${resetEditingId})`,
    );

    // 1. 즉시 화면 전환 (가장 먼저!)
    setViewMode("HOME");
    // 2. 진행 중인 요청 취소
    abortAllRequests();
    // 3. 리셋 플래그 설정
    isResettingRef.current = true;

    // 4. 🔑 Step 126: 세션 epoch 증가 + 새 세션 ID + 시작 시간 생성
    // - epoch 증가로 이전 세션의 늦게 도착하는 mutation 응답 폐기
    // - 새 chatSessionId로 캐시 키 분리 (이전 대화방 메시지와 완전 분리)
    // - 새 sessionStartTime으로 이전 메시지 필터링
    sessionEpochRef.current += 1;
    const newStartTime = Date.now();
    const newSessionId = `chat_${newStartTime}_${Math.random().toString(36).slice(2, 9)}`;
    setChatSessionId(newSessionId);
    chatSessionIdRef.current = newSessionId;
    setSessionStartTime(newStartTime);
    sessionStartTimeRef.current = newStartTime;
    console.log(
      `[🔑 Step 126] New session: epoch=${sessionEpochRef.current}, id=${newSessionId}, startTime=${newStartTime}`,
    );

    // 5. 🔥 Step 124: 클라이언트 상태 즉시 초기화 (mutation 완료 전에!)
    setDisplayedMessages([]);
    messageQueueRef.current = [];
    queuedIdsRef.current.clear();
    isProcessingQueueRef.current = false;
    lastDisplayedIdRef.current = 0;
    setIsWaitingForResponse(false);
    isWaitingForResponseRef.current = false;
    setLoadingPerspectives(false);
    setExpandingSpeaker(null);
    setSpeakerChips([]);
    speakersLoadedRef.current = false;
    // 캐릭터 색상 캐시도 초기화
    Object.keys(characterColorCache).forEach(
      (key) => delete characterColorCache[key],
    );
    colorIndex = 0;
    // 🎯 Step 152+153+155: 추천 질문 및 검색 결과 없음 플래그 초기화
    setCurrentDeepDiveQuestions(null);
    setHasNoSearchResults(false);
    // 🎯 Step 225: 초기 대화 요약 초기화
    setObjectiveSummary(null);
    // 🎯 V10.1: anchorTeaser 및 sourcesCatalog 초기화
    setAnchorTeaser(null);
    setSourcesCatalog([]);
    setIsSimulation(false);
    // 🎯 Step 155: 메시지 처리 기록 초기화 (새 대화방에서 재처리 허용)
    lastProcessedMessagesRef.current = "";
    // 🎯 Step 155-B: snapshot 복원 기록 초기화 (새 대화방에서 snapshot 재처리 허용)
    lastSnapshotRestoredRef.current = null;

    // 6. 🔥 Step 126: 이전 세션 쿼리 취소 + 캐시 삭제
    // cancelQueries로 진행 중인 요청 취소 → removeQueries로 캐시 삭제
    queryClient.cancelQueries({
      queryKey: [`/api/embed/${embedCode}/messages`],
    });
    queryClient.cancelQueries({ queryKey: ["embed", embedCode, "messages"] });
    queryClient.removeQueries({
      queryKey: [`/api/embed/${embedCode}/messages`],
    });
    queryClient.removeQueries({ queryKey: ["embed", embedCode, "messages"] });

    // 7. 🛡️ Step 126: 새 세션의 캐시를 빈 배열로 미리 설정
    // DELETE가 완료되기 전에 새 쿼리가 시작되더라도 빈 배열이 표시됨
    const newQueryKey = ["embed", embedCode, "messages", newSessionId];
    queryClient.setQueryData(newQueryKey, []);
    console.log("[🛡️ Step 126] New session cache initialized to empty array");

    // 8. 서버 측 메시지 삭제 (백그라운드) - 🎯 Step 211: 홈 이동 시 토스트 표시 안함
    resetChatMutation.mutate({ showToast: false });
  };

  // 🛡️ V62.1 BLOCK E: 409 세션 불일치 복구 헬퍼 (재시도 로직 포함)
  // 서버가 EMBED_GROUPCHAT_MISMATCH를 반환하면 세션 갱신 후 1회 재시도, 실패 시 홈으로 이동
  const retry409CountRef = useRef<number>(0);
  const handle409SessionMismatch = async (errorData: {
    code?: string;
    mismatchType?: string;
    traceId?: string;
  }) => {
    console.error(
      `[🚨 V62.1 BLOCK E] 409 EMBED_GROUPCHAT_MISMATCH detected - mismatchType=${errorData.mismatchType}, traceId=${errorData.traceId}, retryCount=${retry409CountRef.current}`,
    );

    // 최대 1회 재시도
    if (retry409CountRef.current < 1) {
      retry409CountRef.current += 1;
      console.log(
        `[🔄 V62.1 BLOCK E] Attempting recovery - refreshing session (attempt ${retry409CountRef.current})`,
      );

      try {
        // 세션 갱신: 서버 리셋 API 호출
        await resetChatMutation.mutateAsync({ showToast: false });
        console.log(
          `[✅ V62.1 BLOCK E] Session refresh successful - retry will happen automatically via React Query`,
        );
        // React Query가 자동으로 메시지를 다시 가져옴
        return;
      } catch (refreshError) {
        console.error(
          `[❌ V62.1 BLOCK E] Session refresh failed:`,
          refreshError,
        );
      }
    }

    // 재시도 실패 또는 최대 횟수 초과: 홈으로 이동
    retry409CountRef.current = 0; // 카운터 리셋

    // 토스트로 사용자에게 알림
    toast({
      title: t("toast.sessionExpired"),
      description: t("toast.sessionExpiredDesc"),
      variant: "destructive",
    });

    // handleGoHome 호출하여 전체 리셋 (groupChatId 초기화, Watch Mode 중단, 서버 리셋 포함)
    handleGoHome();
    console.log(
      `[🛡️ V62.1 BLOCK E] Recovery complete via handleGoHome after max retries`,
    );
  };

  // 🎬 V94.0 + V132.1 + V133.7: Director Mode - 편집 모드 진입
  // V132.1: Watch Mode 메시지만 있는 경우에도 진입 가능하도록 조건 수정 + Watch Mode 스냅샷 저장
  // V133.7: 진입 전 각 메시지 버블의 높이를 캡처하여 textarea 높이에 적용
  const enterDirectorMode = useCallback(() => {
    if (displayedMessages.length === 0 && watchModeTurns.length === 0) {
      toast({
        title: t("toast.noMessagesToEdit"),
        description: t("toast.noMessagesToEditDesc"),
        variant: "destructive",
      });
      return;
    }

    // --- 🚀 GA4: 직접 문장 수정(manual) 진입 추적 추가 ---
    try {
      if (window.gtag) {
        window.gtag('event', 'click_manual_edit', {
          'current_scene_edit_type': 'manual', // 수동 편집 모드
          'scene_number': currentSceneNumber,  // 현재 도달한 씬 번호
          'selected_genre': selectedGenre || 'none'
        });
        console.log("✅ GA4: click_manual_edit (manual) 전송 성공!");
      }
    } catch (e) {
      console.error("❌ GA4 Manual Edit 추적 오류:", e);
    }
    // ------------------------------------------------

    // 🎬 V133.7: 진입 전 모든 메시지 버블의 높이 캡처
    const heights: Record<number, number> = {};

    // displayedMessages의 버블 높이 캡처
    displayedMessages.forEach((msg) => {
      const bubbleEl = document.querySelector(`[data-bubble-id="${msg.id}"]`);
      if (bubbleEl) {
        heights[msg.id] = bubbleEl.clientHeight;
      }
    });

    // Watch Mode 턴의 버블 높이 캡처 (음수 ID 사용)
    watchModeTurns.forEach((_, idx) => {
      const watchMessageId = -(idx + 1000);
      const bubbleEl = document.querySelector(
        `[data-bubble-id="${watchMessageId}"]`,
      );
      if (bubbleEl) {
        heights[watchMessageId] = bubbleEl.clientHeight;
      }
    });

    setBubbleHeightsSnapshot(heights);
    console.log(
      "[🎬 V133.7] Captured bubble heights:",
      Object.keys(heights).length,
    );

    setOriginalMessagesSnapshot([...displayedMessages]);
    // V132.1: Watch Mode 턴도 스냅샷 저장 (취소 시 복원용)
    setOriginalWatchTurnsSnapshot([...watchModeTurns]);
    setDirectorEditedMessages({});
    setIsDirectorMode(true);
    console.log(
      "[🎬 V132.1] Director Mode: Entered (displayedMessages=%d, watchModeTurns=%d)",
      displayedMessages.length,
      watchModeTurns.length,
    );
  }, [displayedMessages, watchModeTurns, toast]);

  // 🎬 V94.0 + V132.1: Director Mode - 편집 모드 취소
  // V132.1: Watch Mode 스냅샷 복원 추가
  const cancelDirectorMode = useCallback(() => {
    setDirectorEditedMessages({});
    setIsDirectorMode(false);
    setCascadeDialog(null);
    // V132.1: Watch Mode 원본 복원
    if (originalWatchTurnsSnapshot.length > 0) {
      watchTurnsRef.current = [...originalWatchTurnsSnapshot];
      setWatchModeTurns([...originalWatchTurnsSnapshot]);
    }
    console.log(
      "[🎬 V132.1] Director Mode: Cancelled (restored watchModeTurns=%d)",
      originalWatchTurnsSnapshot.length,
    );
  }, [originalWatchTurnsSnapshot]);

  // 🎬 V542: 저장 로직 헬퍼 함수 - 저장 성공 시 fanficId 반환, 실패 시 null
  // showToast 옵션: true면 저장 완료 토스트 표시, false면 조용히 저장 (공유 시 자동 저장용)
  const doSaveAndGetId = useCallback(
    (showToast: boolean = true): string | null => {
      if (!selectedGenre || !isCreativeGenreFE(selectedGenre)) {
        if (showToast) {
          toast({
            title: t("toast.creativeGenreOnly"),
            description: t("toast.creativeGenreOnlyDesc"),
            variant: "destructive",
          });
        }
        return null;
      }

      // 🎬 V160.14: 저장 시 렌더링 색상 항상 보존 (원본 화자 이름으로 캐시 조회 → 이름 변경 시에도 색상 유지)
      const turnsToSave: SavedFanficTurn[] =
        watchModeTurns.length > 0
          ? watchModeTurns.map((t, idx) => {
              const watchMessageId = -(idx + 1000);
              const edited = directorEditedMessages[watchMessageId];
              const speakerLabel = edited?.senderName ?? t.speakerLabel;
              // 🎬 V160.14: 원본 화자 이름(t.speakerLabel)로 먼저 캐시 조회 → 이름 변경 시에도 원래 색상 유지
              const originalCachedColor =
                scenarioPastelColorCache[t.speakerLabel];
              const renamedCachedColor = scenarioPastelColorCache[speakerLabel];
              const cachedColor = originalCachedColor || renamedCachedColor;
              return {
                speaker: speakerLabel,
                content: edited?.content ?? t.text,
                rawContent: t.rawContent || t.text, // 🛡️ V520.22: 원본 V520 패턴 보존
                textColor: edited?.textColor ?? cachedColor?.primary,
                narrationColor: edited?.narrationColor,
                position: edited?.position,
                // 📖 V520.17: 턴에 저장된 장르 유지
                sceneGenre: t.sceneGenre,
              };
            })
          : displayedMessages.map((m) => {
              const edited = directorEditedMessages[m.id];
              const speakerLabel = edited?.senderName ?? m.senderName ?? "화자";
              const originalLabel = m.senderName ?? "화자";
              const originalCachedColor =
                scenarioPastelColorCache[originalLabel];
              const renamedCachedColor = scenarioPastelColorCache[speakerLabel];
              const cachedColor = originalCachedColor || renamedCachedColor;
              return {
                speaker: speakerLabel,
                content: edited?.content ?? m.content,
                rawContent: m.content, // 🛡️ V520.22: 원본 V520 패턴 보존
                textColor: edited?.textColor ?? cachedColor?.primary,
                narrationColor: edited?.narrationColor,
                position: edited?.position,
                // 📖 V520.17: ref 우선 (Scene 전환 후에도 유지)
                sceneGenre:
                  activeScenarioGenreRef.current ||
                  normalizeGenreFE(selectedGenre) ||
                  undefined,
              };
            });

      if (turnsToSave.length === 0) {
        if (showToast) {
          toast({
            title: t("toast.noContentToSave"),
            description: t("toast.noContentToSaveDesc"),
            variant: "destructive",
          });
        }
        return null;
      }

      // 미리보기 텍스트 생성
      const previewText = turnsToSave
        .slice(0, 2)
        .map((t) => t.content)
        .join(" ")
        .slice(0, 100);

      // V557: 제목 자동 생성 - scenarioFields.title 우선, 없으면 generateAutoTitle 사용
      const existingTitles = getSavedFanfics().map(f => f.title);
      // V557: 캐릭터+장르 패턴 감지 - "X vs Y 장르" 형태면 자동 제목 생성
      const isCharGenrePattern = scenarioFields.title && /^.+ vs .+/.test(scenarioFields.title);
      const autoTitle = (!scenarioFields.title || isCharGenrePattern) ? generateAutoTitle(existingTitles) : scenarioFields.title;

      const now = Date.now();

      // V160.6: sceneHistory를 SavedSceneEntry[] 형식으로 변환하여 저장
      // 원본 인덱스 값 유지 (기본값 사용 시에만 turnsToSave.length 사용)
      const savedSceneHistory: SavedSceneEntry[] =
        sceneHistory.length > 0
          ? sceneHistory.map((s) => ({
              id: s.id,
              sceneNumber: s.sceneNumber,
              summary: s.summary || "",
              keyConflict: s.keyConflict || "",
              characterRelations: s.characterRelations || "",
              cliffhanger: s.cliffhanger || "",
              settings: {
                time: s.settings?.time || "",
                location: s.settings?.location || "",
                worldview: s.settings?.worldview || "",
                plot: s.settings?.plot || "",
                coreSituation: s.settings?.coreSituation || "",
              },
              characters: [...(s.characters || [])],
              messageStartIndex: s.messageStartIndex ?? 0,
              messageEndIndex: s.messageEndIndex ?? turnsToSave.length, // undefined일 때만 기본값
            }))
          : [
              {
                id: `scene_${now}_1`,
                sceneNumber: 1,
                summary: "",
                keyConflict: "",
                characterRelations: "",
                cliffhanger: "",
                settings: {
                  time: scenarioFields.time || "",
                  location: scenarioFields.location || "",
                  worldview: scenarioFields.worldview || "",
                  plot: scenarioFields.plot || "",
                  coreSituation: scenarioFields.coreSituation || "",
                },
                characters: [...characterInputChips],
                messageStartIndex: 0,
                messageEndIndex: turnsToSave.length,
              },
            ];

      // 🎬 V160.10: 현재 scenarioPastelColorCache 저장 (화자별 색상 매핑)
      const speakerColorsToSave: Record<
        string,
        { primary: string; light: string; border: string }
      > = {};
      for (const [speaker, color] of Object.entries(scenarioPastelColorCache)) {
        speakerColorsToSave[speaker] = { ...color };
      }

      const newFanfic: SavedFanfic = {
        id: editingFanficId || `fanfic_${now}`,
        title: autoTitle,
        turns: turnsToSave,
        previewText,
        characters: characterInputChips,
        genre: selectedGenre,
        fanficOptions: { ...fanficOptions },
        scenarioFields: {
          title: autoTitle, // V557: autoTitle과 동기화
          time: scenarioFields.time || "",
          location: scenarioFields.location || "",
          worldview: scenarioFields.worldview || "",
          plot: scenarioFields.plot || "",
          coreSituation: scenarioFields.coreSituation || "",
        },
        targetTokens: scenarioTargetTokens, // V265.0: 토큰 기반
        totalTurns: turnsToSave.length, // V160.2: 실제 턴 수
        sceneCount: sceneHistory.length || 1, // V160.2: 씬 수
        sceneHistory: savedSceneHistory, // V160.6: 전체 씬 히스토리 저장
        speakerColors: speakerColorsToSave, // 🎬 V160.10: 화자별 색상 매핑 저장
        // 🌐 V545: 스토리 언어 저장 - 기존 저장된 언어 유지, 없으면 현재 언어 사용
        storyLanguage:
          storyLanguage || i18n.language || countryConfig.languageCode || "ko",
        createdAt: editingFanficId
          ? getSavedFanfics().find((f) => f.id === editingFanficId)
              ?.createdAt || now
          : now,
        updatedAt: now,
      };

      const success = saveFanfic(newFanfic);
      if (success) {
        // V557: React 상태 동기화 - 저장된 제목과 일치
        setScenarioFields(prev => ({ ...prev, title: autoTitle }));
        setEditingFanficId(newFanfic.id);
        setSavedFanficsList(getSavedFanfics()); // V160.4: 목록 즉시 갱신
        if (showToast) {
          toast({
            title: t("toast.saveSuccess"),
            description: t("toast.saveSuccessDesc", { title: autoTitle }),
          });
        }
        return newFanfic.id;
      } else {
        if (showToast) {
          toast({
            title: t("toast.saveFailed"),
            description: t("toast.saveFailedDesc"),
            variant: "destructive",
          });
        }
        return null;
      }
    },
    [
      selectedGenre,
      watchModeTurns,
      displayedMessages,
      scenarioFields,
      characterInputChips,
      fanficOptions,
      scenarioTargetTokens,
      editingFanficId,
      saveFanfic,
      getSavedFanfics,
      toast,
      t,
      sceneHistory,
      directorEditedMessages,
      scenarioPastelColorCache,
    ],
  );

  // 🎬 V160.0: 팬픽 저장 핸들러 (doSaveAndGetId 래퍼)
  const handleSaveFanfic = useCallback(() => {
    doSaveAndGetId(true); // 토스트 표시 포함
  }, [doSaveAndGetId]);

  // 🎬 V160.0: 팬픽 불러오기 핸들러
  const handleLoadFanfic = useCallback(
    (fanfic: SavedFanfic) => {
      // 🛡️ V520.25: 보관함 로드 시 watchTurnsRef를 먼저 리셋 - 첫 번째 항목도 새로운 turns로 구성되도록
      // 문제: 첫 번째 클릭 시 동일 렌더 사이클 내에서 stale 데이터 사용됨
      // 해결: 먼저 빈 배열로 리셋하여 React가 새로운 상태를 인식하도록 함
      watchTurnsRef.current = [];
      setWatchModeTurns([]);
      console.log("[🛡️ V520.25] watchTurnsRef reset before archive load");

      // 📖 V537.4: 보관함 로드 시작 - Step126 reset이 복원된 데이터를 덮어쓰지 않도록 플래그 설정
      isLoadingFromArchiveRef.current = true;
      console.log(
        "[📖 V537.4] Archive load started - protecting restored data from Step126 reset",
      );

      // 📖 V535.2: 장르 정규화 및 레거시 호환 - 빈 문자열/undefined는 'other'로 폴백
      // V520 Visual Narrative는 창작 장르가 필요하므로 레거시 팬픽도 렌더링되도록 보장
      const normalizedGenre =
        fanfic.genre && fanfic.genre.trim() ? fanfic.genre : "other";

      // 🛡️ V520.23: 레거시 데이터 마이그레이션 - rawContent가 없는 turns에 content를 복사
      // V520.22 이전에 저장된 팬픽은 rawContent가 없어 Visual Narrative 스타일링이 적용되지 않음
      // V557: fanfic.turns 직접 수정 금지 - hydratedFanfic 생성 후 수정
      let needsMigration = false;
      if (fanfic.turns && fanfic.turns.length > 0) {
        // V557: 읽기 전용 검사 - 실제 rawContent 수정은 hydratedFanfic.turns에서 수행
        needsMigration = fanfic.turns.some(turn => !turn.rawContent && turn.content);
        if (needsMigration) {
          // V520.24: V520 패턴 유무 확인 - 패턴이 없으면 경고 로그
          const v520PatternCheck = /\[.{1,30}\]\s*["“”]/.test(fanfic.turns.map(t => t.content).join(' '));
          if (v520PatternCheck) {
            console.log("[🛡️ V520.23] Legacy migration required for", fanfic.turns.length, "turns - V520 pattern found");
          } else {
            console.warn("[⚠️ V520.24] Legacy fanfic lacks V520 pattern - Visual Narrative styling unavailable. Re-save from current session to fix. Title:", fanfic.title);
          }
          // V557: localStorage 저장은 hydratedFanfic 업데이트에서 통합 처리
          // (stale fanfic 객체 저장 방지)
        }
      }

      // 옵션 복원
      setSelectedGenre(normalizedGenre);
      // 📖 V535.2: activeScenarioGenreRef도 동기화 - V520 Visual Narrative 렌더링을 위한 필수 조건
      // 렌더링 시 effectiveGenre = turn.sceneGenre || activeScenarioGenreRef.current || selectedGenre
      // 레거시 팬픽(turn.sceneGenre 없음)에서 V520 스타일링이 적용되도록 ref 업데이트
      activeScenarioGenreRef.current = normalizedGenre;
      console.log(
        "[📖 V535.2] activeScenarioGenreRef synced for archive load:",
        normalizedGenre,
        "(original:",
        fanfic.genre,
        ")",
      );

      // 🌐 V545: 스토리 언어 복원 - 씬 추가 시 원본 언어로 생성되도록
      if (fanfic.storyLanguage) {
        setStoryLanguage(fanfic.storyLanguage);
        console.log(
          "[🌐 V545] storyLanguage restored from archive:",
          fanfic.storyLanguage,
        );
      } else if (fanfic.turns && fanfic.turns.length > 0) {
        // 🌐 V545.1: 레거시 팬픽 - 기존 콘텐츠에서 언어 감지
        const sampleText = fanfic.turns
          .slice(0, 3)
          .map((t) => t.content)
          .join(" ")
          .slice(0, 500);
        // 한글 문자 비율로 언어 판별 (한글 5% 이상이면 한국어)
        const koreanChars = (
          sampleText.match(/[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/g) || []
        ).length;
        const totalChars = sampleText.replace(/\s/g, "").length || 1;
        const koreanRatio = koreanChars / totalChars;
        const detectedLanguage = koreanRatio > 0.05 ? "ko" : "en";
        setStoryLanguage(detectedLanguage);
        console.log(
          "[🌐 V545.1] storyLanguage detected from legacy content:",
          detectedLanguage,
          "(koreanRatio:",
          koreanRatio.toFixed(2),
          ")",
        );
      }

      setCharacterInputChips(fanfic.characters);
      setFanficOptions(fanfic.fanficOptions);
      // V265.0: 토큰 기반 로드, 레거시 턴 기반은 4000으로 변환
      setScenarioTargetTokens(
        fanfic.targetTokens ||
          (fanfic.targetTurns ? fanfic.targetTurns * 300 : 4000),
      );
      // V557 Comprehensive Fix: hydratedFanfic 생성 및 모든 참조에서 사용
      const loadedTitle = fanfic.title || fanfic.scenarioFields?.title || "";
      const isLoadedCharGenrePattern = /^.+ vs .+/.test(loadedTitle);
      const currentFanfics = savedFanficsList.length > 0 ? savedFanficsList : getSavedFanfics();
      const existingTitlesForLoad = currentFanfics.map(f => f.title);
      const correctedTitle = isLoadedCharGenrePattern ? generateAutoTitle(existingTitlesForLoad) : loadedTitle;
      
      // V557: hydratedFanfic - 수정된 제목이 적용된 팬픽 객체 (이후 모든 참조에서 사용)
      // Deep copy turns array to prevent mutation from affecting original fanfic
      const hydratedFanfic = {
        ...fanfic,
        title: correctedTitle,
        scenarioFields: { ...fanfic.scenarioFields, title: correctedTitle },
        turns: fanfic.turns ? fanfic.turns.map(t => ({ ...t })) : [],
        characters: fanfic.characters ? [...fanfic.characters] : [],
      };
      
      // V557: hydratedFanfic.turns에서 레거시 마이그레이션 수행 (deep copied array)
      if (needsMigration && hydratedFanfic.turns.length > 0) {
        for (const turn of hydratedFanfic.turns) {
          if (!turn.rawContent && turn.content) {
            turn.rawContent = turn.content;
          }
        }
        console.log("[🛡️ V520.23] Legacy migration applied to hydratedFanfic.turns");
      }
      
      // V557: 항상 savedFanficsList와 localStorage 업데이트
      const updatedFanficsForLoad = currentFanfics.map(f => 
        f.id === hydratedFanfic.id ? hydratedFanfic : f
      );
      localStorage.setItem(FANFIC_STORAGE_KEY, JSON.stringify(updatedFanficsForLoad));
      setSavedFanficsList(updatedFanficsForLoad);
      if (isLoadedCharGenrePattern) {
        console.log('[V557] Auto-corrected character+genre title on load:', loadedTitle, '->', correctedTitle);
      }
      
      setScenarioFields({
        time: hydratedFanfic.scenarioFields.time,
        location: hydratedFanfic.scenarioFields.location,
        worldview: hydratedFanfic.scenarioFields.worldview,
        plot: hydratedFanfic.scenarioFields.plot,
        coreSituation: hydratedFanfic.scenarioFields.coreSituation,
        title: correctedTitle,
      });

      // 🎬 V160.10: 색상 캐시 클리어 후 저장된 색상 복원
      // 기존 캐시 비우기 (새 팬픽 로드 시 이전 색상 제거)
      for (const key of Object.keys(scenarioPastelColorCache)) {
        delete scenarioPastelColorCache[key];
      }
      scenarioPastelColorIndex = 0;

      // 저장된 색상 매핑 복원 (있으면)
      if (
        hydratedFanfic.speakerColors &&
        Object.keys(hydratedFanfic.speakerColors).length > 0
      ) {
        for (const [speaker, color] of Object.entries(hydratedFanfic.speakerColors)) {
          scenarioPastelColorCache[speaker] = { ...color };
        }
        scenarioPastelColorIndex = Object.keys(hydratedFanfic.speakerColors).length;
        console.log(
          "[🎬 V160.10] Restored speakerColors:",
          Object.keys(hydratedFanfic.speakerColors),
        );
      } else {
        // 🎬 V160.10: 레거시 호환 - turns에서 unique speaker 순서로 색상 캐시 재구축
        // characters만으로는 모든 화자를 커버하지 못할 수 있음
        const uniqueSpeakersInOrder: string[] = [];
        if (hydratedFanfic.turns && hydratedFanfic.turns.length > 0) {
          for (const turn of hydratedFanfic.turns) {
            if (turn.speaker && !uniqueSpeakersInOrder.includes(turn.speaker)) {
              uniqueSpeakersInOrder.push(turn.speaker);
            }
          }
        }
        // turns에 화자가 없으면 characters 사용
        const speakersToInit =
          uniqueSpeakersInOrder.length > 0
            ? uniqueSpeakersInOrder
            : hydratedFanfic.characters;
        speakersToInit.forEach((speaker, idx) => {
          const color =
            SCENARIO_PASTEL_COLORS[idx % SCENARIO_PASTEL_COLORS.length];
          scenarioPastelColorCache[speaker] = color;
        });
        scenarioPastelColorIndex = speakersToInit.length;
        console.log(
          "[🎬 V160.10] Legacy color init from turns/characters:",
          speakersToInit,
        );
      }

      // 🎬 V160.10: directorEditedMessages 클리어 후 턴별 스타일 복원
      const restoredDirectorEdits: Record<
        number,
        {
          content?: string;
          senderName?: string;
          position?: "left" | "right";
          textColor?: string;
          narrationColor?: string;
        }
      > = {};

      // V160.4: 턴 배열 직접 복원 - WatchModeTurn 타입에 맞게 변환
      // 🎬 V160.15: 항상 directorEditedMessages에 색상 복원 (레거시 팬픽 호환)
      // - 저장된 textColor가 있으면 사용
      // - 없으면 방금 복원된 scenarioPastelColorCache에서 조회
      const restoredTurns =
        hydratedFanfic.turns && hydratedFanfic.turns.length > 0
          ? hydratedFanfic.turns.map((t, idx) => {
              const watchMessageId = -(idx + 1000);
              // 🎬 V160.15: 저장된 textColor 우선, 없으면 캐시에서 조회 (레거시 호환)
              const cachedColor = scenarioPastelColorCache[t.speaker]?.primary;
              const resolvedTextColor = t.textColor || cachedColor;
              // 항상 색상을 directorEditedMessages에 채움 (렌더링 일관성 보장)
              if (resolvedTextColor || t.narrationColor || t.position) {
                restoredDirectorEdits[watchMessageId] = {
                  textColor: resolvedTextColor,
                  narrationColor: t.narrationColor,
                  position: t.position,
                };
              }
              return {
                turnIndex: idx,
                speakerId: t.speaker,
                speakerLabel: t.speaker,
                text: t.rawContent || t.content, // 🛡️ V520.22: rawContent 우선 사용 (Visual Narrative 패턴 보존)
                rawContent: t.rawContent || t.content, // 🛡️ V520.22: 원본 V520 패턴 복원
                // 🎬 V160.10: speakerPosition도 복원
                speakerPosition: t.position,
                // 📖 V520.17: sceneGenre 복원 - 저장된 per-turn 장르 우선, hydratedFanfic.genre는 레거시 폴백
                sceneGenre:
                  t.sceneGenre || normalizeGenreFE(hydratedFanfic.genre) || undefined,
              };
            })
          : []; // 레거시 호환: turns가 없으면 빈 배열

      // directorEditedMessages 설정 (스타일 복원)
      if (Object.keys(restoredDirectorEdits).length > 0) {
        setDirectorEditedMessages(restoredDirectorEdits);
        console.log(
          "[🎬 V160.10] Restored directorEdits:",
          Object.keys(restoredDirectorEdits).length,
        );
      } else {
        setDirectorEditedMessages({});
      }

      watchTurnsRef.current = restoredTurns;
      setWatchModeTurns(restoredTurns);

      // 🎬 V160.9: displayedMessages 복원 - Scene 전환 감지용 (UI 렌더링은 watchModeTurns 우선)
      // Scene 전환 로직이 displayedMessages 기반이므로 동기화 필요
      // agentId를 non-null로 설정하여 AI 턴으로 인식되게 함 (scene 카운팅용)
      const restoredMessages = restoredTurns.map(
        (t, idx) =>
          ({
            id: -(idx + 2000), // 임시 음수 ID
            content: t.text,
            senderId: -(idx + 2000),
            senderName: t.speakerLabel,
            createdAt: new Date(fanfic.updatedAt || Date.now()).toISOString(),
            groupChatId: groupChatIdRef.current || 0,
            agentId: -1, // 🎬 V160.9: AI 턴으로 카운트되도록 non-null 값 설정
          }) as Message,
      );
      setDisplayedMessages(restoredMessages);

      // 🎬 V162.14: sceneHistory + sceneBreakMarkers 복원 (backward compatibility 포함)
      if (fanfic.sceneHistory && fanfic.sceneHistory.length > 0) {
        const actualTurnCount = restoredTurns.length;
        const sceneCount = fanfic.sceneHistory.length;

        // sceneBreakMarkers 복원 또는 파생
        let loadedMarkers: number[];

        if (fanfic.sceneBreakMarkers && fanfic.sceneBreakMarkers.length > 0) {
          // 저장된 마커 사용 (유효한 값만)
          loadedMarkers = fanfic.sceneBreakMarkers.filter(
            (m) => m <= actualTurnCount,
          );
        } else if (sceneCount > 1) {
          // 🎬 V162.14: 레거시 backward compatibility
          // 저장된 sceneHistory에서 마커 파생 (각 Scene의 messageEndIndex, 마지막 제외)
          // 인덱스가 turnCount를 초과하면 조정
          loadedMarkers = fanfic.sceneHistory.slice(0, -1).map((scene, idx) => {
            // 각 scene break마다 1씩 오프셋 보정 (scene break 메시지 제외)
            const rawEnd = scene.messageEndIndex;
            const correctedEnd = Math.max(0, rawEnd - (idx + 1));
            return Math.min(correctedEnd, actualTurnCount);
          });
          console.log(
            `[🎬 V162.14] Legacy migration: derived markers from sceneHistory`,
          );
        } else {
          // 단일 Scene - 마커 없음
          loadedMarkers = [];
        }

        // sceneHistory 재구축 (마커 기반 정확한 인덱스)
        const rebuiltHistory = fanfic.sceneHistory.map((scene, idx) => {
          const startIndex = idx === 0 ? 0 : loadedMarkers[idx - 1] || 0;
          const endIndex =
            idx < loadedMarkers.length ? loadedMarkers[idx] : actualTurnCount;

          return {
            ...scene,
            messageStartIndex: Math.min(startIndex, actualTurnCount),
            messageEndIndex: Math.min(endIndex, actualTurnCount),
          };
        });

        setSceneHistory(rebuiltHistory);
        const lastSceneNumber =
          rebuiltHistory[rebuiltHistory.length - 1].sceneNumber;
        setCurrentSceneNumber(lastSceneNumber);
        setSceneBreakMarkers(loadedMarkers);
        console.log(
          `[🎬 V162.14] Loaded: turns=${actualTurnCount}, scenes=${sceneCount}, markers=${JSON.stringify(loadedMarkers)}`,
        );
      } else {
        // 레거시 호환: sceneHistory가 없으면 단일 Scene 1 생성
        const scene1Entry = {
          id: `scene_${Date.now()}_1`,
          sceneNumber: 1,
          summary: "",
          keyConflict: "",
          characterRelations: "",
          cliffhanger: "",
          settings: {
            time: fanfic.scenarioFields.time || "",
            location: fanfic.scenarioFields.location || "",
            worldview: fanfic.scenarioFields.worldview || "",
            plot: fanfic.scenarioFields.plot || "",
            coreSituation: fanfic.scenarioFields.coreSituation || "",
          },
          characters: [...hydratedFanfic.characters],
          messageStartIndex: 0,
          messageEndIndex: restoredTurns.length,
        };
        setSceneHistory([scene1Entry]);
        setCurrentSceneNumber(1);
        // 🎬 V162.8: 단일 Scene이면 break marker 없음
        setSceneBreakMarkers([]);
      }

      setEditingFanficId(hydratedFanfic.id);
      setShowFanficLibrary(false);
      // V160.4: 저장된 콘텐츠 불러오기 시 unsaved 상태 리셋
      setHasUnsavedChanges(false);
      lastSavedContentCountRef.current = restoredTurns.length;
      setViewMode("CHAT"); // V160.4: WATCH 대신 CHAT 모드로 진입 (WATCH는 enum에 없음)
      // 🎬 V161.9: Scene 전환 팝업 관련 코드 삭제됨
      setPendingSceneSummary(null);
      setIsGeneratingSceneSummary(false);

      // 🎬 V160.9: 불러오기 후 Scene 전환 트리거 방지 - 로드된 메시지 수 기록
      loadedDisplayedMessagesLengthRef.current = restoredMessages.length;

      toast({
        title: t("toast.loadSuccess"),
        description: t("toast.loadSuccessDesc", { title: correctedTitle }),
      });
      console.log(
        "[🎬 V160.9] Loaded fanfic:",
        hydratedFanfic.id,
        "turns:",
        restoredTurns.length,
        "loadedLength:",
        loadedDisplayedMessagesLengthRef.current,
      );

      // 📖 V537.4: 보관함 로드 완료 - 다음 렌더링 사이클 후 플래그 해제
      // setTimeout을 사용하여 모든 상태 업데이트가 처리된 후 플래그 해제
      // 참고: handleLoadFanfic에는 early return이 없으므로 항상 이 코드에 도달함
      setTimeout(() => {
        isLoadingFromArchiveRef.current = false;
        console.log(
          "[📖 V537.4] Archive load completed - protection flag cleared",
        );
      }, 100);
    },
    [toast, savedFanficsList],
  );

  // 🎬 V160.0: 팬픽 삭제 핸들러
  const handleDeleteFanfic = useCallback(
    (id: string, title: string) => {
      if (window.confirm(t("callnask:toast.deleteConfirm"))) {
        deleteFanfic(id);
        if (editingFanficId === id) {
          setEditingFanficId(null);
        }
        toast({
          title: t("callnask:toast.deleteComplete"),
          description: t("callnask:toast.deleteSuccessDesc", { title }),
        });
      }
    },
    [deleteFanfic, editingFanficId, toast, t],
  );

  // 🔒 V260: 공유 상태 토글 핸들러
  const handleTogglePublic = useCallback(
    async (fanficId: string, shareId: string, isPublic: boolean) => {
      try {
        // V2 키 우선, 레거시 키 폴백
        const authorUuid =
          localStorage.getItem("summon_author_uuid_v2") ||
          localStorage.getItem("summon_author_uuid");
        if (!authorUuid) {
          toast({
            title: t("callnask:toast.error"),
            description: t("callnask:toast.authorNotFound"),
            variant: "destructive",
          });
          return;
        }

        const response = await fetch(`/api/share/${shareId}/toggle-public`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ authorId: authorUuid, isPublic }),
        });

        if (!response.ok) {
          throw new Error("공유 상태 변경 실패");
        }

        // 로컬 상태 업데이트
        const updated = getSavedFanfics().map((f) =>
          f.id === fanficId ? { ...f, isPublic } : f,
        );
        localStorage.setItem(FANFIC_STORAGE_KEY, JSON.stringify(updated));
        setSavedFanficsList(updated);

        toast({
          title: isPublic
            ? t("callnask:toast.publicToggle")
            : t("callnask:toast.privateToggle"),
          description: isPublic
            ? t("callnask:toast.publicToggleDesc")
            : t("callnask:toast.privateToggleDesc"),
        });
      } catch (error) {
        console.error("[V260] Toggle public failed:", error);
        toast({
          title: t("callnask:toast.error"),
          description: t("callnask:toast.shareStatusFailedDesc"),
          variant: "destructive",
        });
      }
    },
    [getSavedFanfics, toast, t],
  );

  // 🔄 V534.3: 공유되지 않은 팬픽 자동 공유 생성 핸들러
  const handleCreateShare = useCallback(
    async (fanfic: SavedFanfic) => {
      try {
        const authorUuid =
          localStorage.getItem("summon_author_uuid_v2") ||
          localStorage.getItem("summon_author_uuid") ||
          ensureAuthorUuid();

        // 메시지 형식 변환 (turns → messages)
        // 🛡️ V520.22: rawContent 우선 사용 (V520 패턴 [이름] "대사" 보존)
        const messages = fanfic.turns.map((turn, idx) => ({
          id: idx,
          content: turn.rawContent || turn.content, // 🛡️ V520.22: 원본 V520 패턴 우선
          senderName: turn.speaker,
          createdAt: fanfic.updatedAt || new Date().toISOString(),
        }));

        const response = await fetch("/api/share", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            // V557: scenarioFields.title 우선 사용 (캐릭터+장르 패턴 수정된 값)
            title: fanfic.scenarioFields?.title || fanfic.title,
            messages,
            speakerChips: fanfic.characters,
            metadata: {
              genre: fanfic.genre,
              scenarioFields: fanfic.scenarioFields,
              sceneCount: fanfic.sceneCount || 1,
              totalTurns: fanfic.totalTurns || fanfic.turns.length,
            },
            createdBy: "guest",
            authorId: authorUuid,
          }),
        });

        if (!response.ok) {
          throw new Error("공유 생성 실패");
        }

        const data = await response.json();
        const newShareId = data.shareId;

        // 로컬 저장소 업데이트 - shareId와 isPublic 추가
        const updated = getSavedFanfics().map((f) =>
          f.id === fanfic.id
            ? { ...f, shareId: newShareId, isPublic: true }
            : f,
        );
        localStorage.setItem(FANFIC_STORAGE_KEY, JSON.stringify(updated));
        setSavedFanficsList(updated);


        return newShareId;
      } catch (error) {
        console.error("[V534.3] Create share failed:", error);
        toast({
          title: t("callnask:toast.error"),
          description: t("callnask:toast.shareFailedDesc"),
          variant: "destructive",
        });
        return null;
      }
    },
    [getSavedFanfics, toast, t],
  );

  // 🛡️ V537 + V542: 공유 실행 함수 (익명화 포함)
  // V542: overrideFanficId 매개변수 추가 - 자동 저장 후 바로 공유할 때 사용 (상태 업데이트 전 새 ID 전달)
  const executeShare = useCallback(
    async (
      messages: any[],
      storyTemplate: string | null,
      characterMetadata: CharacterMetadata[] | null,
      overrideFanficId?: string | null,
    ) => {
      try {
        const isAnonymized =
          storyTemplate !== null && characterMetadata !== null;

        // V539.4: 제목 생성 - characterInputChips + 장르명으로 구성 (기본값 "대화" 대신)
        const genreLabelsByLang: Record<string, Record<string, string>> = {
          ko: {
            romance: "로맨스",
            possession: "빙의",
            regression: "회귀",
            office: "오피스",
            school: "학원물",
            fantasy: "판타지",
            comedy: "코미디",
            fanfic: "팬픽",
          },
          en: {
            romance: "Romance",
            possession: "Possession",
            regression: "Regression",
            office: "Office",
            school: "School",
            fantasy: "Fantasy",
            comedy: "Comedy",
            fanfic: "Fanfic",
          },
          ja: {
            romance: "ロマンス",
            possession: "憑依",
            regression: "回帰",
            office: "オフィス",
            school: "学園",
            fantasy: "ファンタジー",
            comedy: "コメディ",
            fanfic: "二次創作",
          },
          zh: {
            romance: "浪漫",
            possession: "附身",
            regression: "回归",
            office: "办公室",
            school: "校园",
            fantasy: "奇幻",
            comedy: "喜剧",
            fanfic: "同人",
          },
          es: {
            romance: "Romance",
            possession: "Posesión",
            regression: "Regresión",
            office: "Oficina",
            school: "Escuela",
            fantasy: "Fantasía",
            comedy: "Comedia",
            fanfic: "Fanfic",
          },
          pt: {
            romance: "Romance",
            possession: "Possessão",
            regression: "Regressão",
            office: "Escritório",
            school: "Escola",
            fantasy: "Fantasia",
            comedy: "Comédia",
            fanfic: "Fanfic",
          },
          th: {
            romance: "โรแมนติก",
            possession: "สิง",
            regression: "ย้อนเวลา",
            office: "ออฟฟิศ",
            school: "โรงเรียน",
            fantasy: "แฟนตาซี",
            comedy: "ตลก",
            fanfic: "แฟนฟิค",
          },
          hi: {
            romance: "रोमांस",
            possession: "कब्ज़ा",
            regression: "प्रतिगमन",
            office: "कार्यालय",
            school: "स्कूल",
            fantasy: "कल्पना",
            comedy: "कॉमेडी",
            fanfic: "फैनफिक",
          },
          ru: {
            romance: "Романтика",
            possession: "Одержимость",
            regression: "Регрессия",
            office: "Офис",
            school: "Школа",
            fantasy: "Фэнтези",
            comedy: "Комедия",
            fanfic: "Фанфик",
          },
        };
        const countryToLang: Record<string, string> = {
          kr: "ko",
          us: "en",
          jp: "ja",
          cn: "zh",
          tw: "zh",
          es: "es",
          mx: "es",
          pt: "pt",
          br: "pt",
          th: "th",
          in: "hi",
          ru: "ru",
          ph: "en",
        };
        const derivedLang =
          countryToLang[selectedCountry?.toLowerCase() || ""] || "ko";
        const genreLabelMap =
          genreLabelsByLang[derivedLang] || genreLabelsByLang["ko"];
        const genreLabel = selectedGenre
          ? genreLabelMap[selectedGenre] || genreLabelMap["fanfic"] || "팬픽"
          : "";
        // V558.3: Use auto-generated title and persist back to state/localStorage
        const existingTitlesForShare = getSavedFanfics().map(f => f.title);
        let shareTitle = scenarioFields.title;
        if (!shareTitle || /^.+ vs .+/.test(shareTitle)) {
          shareTitle = generateAutoTitle(existingTitlesForShare);
          setScenarioFields(prev => ({ ...prev, title: shareTitle }));
          if (editingFanficId) {
            const updated = getSavedFanfics().map(f => 
              f.id === editingFanficId ? { ...f, title: shareTitle, scenarioFields: { ...f.scenarioFields, title: shareTitle }, updatedAt: Date.now() } : f
            );
            localStorage.setItem('summon_saved_fanfics', JSON.stringify(updated));
            setSavedFanficsList(updated);
          }
        }

        const response = await fetch("/api/share", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            embedCode,
            groupChatId: groupChatId,
            title: shareTitle,
            messages: messages,
            speakerChips: speakerChips,
            metadata: {
              directorMode: isDirectorMode,
              watchMode: !!watchModeScript,
              createdAt: new Date().toISOString(),
              genre: selectedGenre || undefined,
              isWebNovel: !!selectedGenre && isCreativeGenreFE(selectedGenre),
              scenarioContext: selectedGenre
                ? {
                    time: scenarioFields.time,
                    location: scenarioFields.location,
                    worldview: scenarioFields.worldview,
                    plot: scenarioFields.plot,
                    // 🛡️ V537: 익명화된 경우 원본 캐릭터 이름 제외, 메타데이터 라벨만 포함
                    characters:
                      isAnonymized && characterMetadata
                        ? characterMetadata.map((c) =>
                            `{{${c.charKey}}} (${c.ageGroup || ""} ${c.gender || ""} ${c.occupation || ""})`.trim(),
                          )
                        : characterInputChips,
                    fanficOptions: fanficOptions,
                  }
                : undefined,
            },
            createdBy: guestToken || "anonymous",
            authorId: ensureAuthorUuid(),
            // 🛡️ V537: 익명화 데이터
            isAnonymized,
            storyTemplate: storyTemplate || undefined,
            characterMetadata: characterMetadata || undefined,
          }),
        });

        const data = await response.json();

        if (data.success && data.shareUrl) {
          const fullShareUrl = `${window.location.origin}${data.shareUrl}`;

          // V542: overrideFanficId가 있으면 우선 사용 (자동 저장 직후 공유 시)
          const fanficIdToUpdate = overrideFanficId || editingFanficId;
          if (fanficIdToUpdate && data.shareId) {
            const existing = getSavedFanfics();
            const fanficIndex = existing.findIndex(
              (f) => f.id === fanficIdToUpdate,
            );
            if (fanficIndex >= 0) {
              existing[fanficIndex] = {
                ...existing[fanficIndex],
                shareId: data.shareId,
                updatedAt: Date.now(),
              };
              localStorage.setItem(
                FANFIC_STORAGE_KEY,
                JSON.stringify(existing),
              );
              setSavedFanficsList(existing);
            }
          }


          
          // V541: SafeShareModal에서 사용할 수 있도록 shareId 반환
          return data.shareId;
        } else {
          throw new Error(data.message || "Share link creation failed");
        }
      } catch (error: any) {
        console.error("[Share Error]", error);
        const shareLang = SHARE_LANG_MAP[selectedCountry] || "en";
        const shareT =
          SHARE_TOAST_TRANSLATIONS[shareLang] || SHARE_TOAST_TRANSLATIONS["en"];
        toast({
          title: shareT.failTitle,
          description: error.message || shareT.failDesc,
          variant: "destructive",
        });
      }
    },
    [
      embedCode,
      groupChatId,
      messageInput,
      speakerChips,
      isDirectorMode,
      watchModeScript,
      selectedGenre,
      scenarioFields,
      characterInputChips,
      fanficOptions,
      guestToken,
      editingFanficId,
      getSavedFanfics,
      selectedCountry,
      toast,
      i18n.language,
    ],
  );

  // 🛡️ V537 + V542 + V541: 익명화 애니메이션 완료 핸들러 → SafeShareModal 열기
  const handleAnonymizationComplete = useCallback(async () => {
    setShowAnonymizationAnimation(false);
    
    // V541: 익명화 완료 후 항상 SafeShareModal 열기 (법적 동의 UI)
    // safeShareFanfic 또는 pendingShareData가 있으면 모달 열기
    if (safeShareFanfic || pendingShareData) {
      // V562: 불필요 - setSafeShareFanfic만으로 모달 열림
    }
  }, [safeShareFanfic, pendingShareData]);

  // 🔗 V260: URL 복사 핸들러
  const handleCopyShareUrl = useCallback(
    async (shareId: string) => {
      try {
        const fullUrl = `${window.location.origin}/share/${shareId}`;
        await navigator.clipboard.writeText(fullUrl);
        toast({
          title: t("callnask:toast.urlCopied"),
          description: fullUrl,
        });
      } catch (error) {
        console.error("[V260] Copy URL failed:", error);
        toast({
          title: t("callnask:toast.copyFailed"),
          description: t("callnask:toast.copyFailedDesc"),
          variant: "destructive",
        });
      }
    },
    [toast, t],
  );

  // ❤️ V534: 현재 편집 중인 팬픽 좋아요 핸들러
  const [currentFanficLikeCount, setCurrentFanficLikeCount] =
    useState<number>(0);
  const [isLiking, setIsLiking] = useState(false);

  // 현재 편집 중인 팬픽 정보 가져오기
  const currentEditingFanfic = useMemo(() => {
    if (!editingFanficId) return null;
    return savedFanficsList.find((f) => f.id === editingFanficId) || null;
  }, [editingFanficId, savedFanficsList]);

  // 편집 중인 팬픽 변경 시 좋아요 수 업데이트
  useEffect(() => {
    if (currentEditingFanfic) {
      setCurrentFanficLikeCount(currentEditingFanfic.likeCount || 0);
    } else {
      setCurrentFanficLikeCount(0);
    }
  }, [currentEditingFanfic]);

  const handleLikeFanfic = useCallback(async () => {
    if (!currentEditingFanfic?.shareId) {
      toast({
        title: t("callnask:toast.error"),
        description: "공유된 작품만 좋아요할 수 있습니다.",
        variant: "destructive",
      });
      return;
    }

    setIsLiking(true);
    try {
      const authorUuid = ensureAuthorUuid();
      const response = await fetch(
        `/api/share/${currentEditingFanfic.shareId}/like`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ visitorUuid: authorUuid }),
        },
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP ${response.status}`);
      }

      const data = await response.json();

      // API returns: { success: true, isLiked: boolean, likeCount: number }
      // Or for self-like: { success: true, counted: false, reason: 'self_like' }
      if (data.success) {
        const newLikeCount = data.likeCount ?? currentFanficLikeCount;
        setCurrentFanficLikeCount(newLikeCount);

        // 로컬 스토리지 업데이트 (자가좋아요가 아닌 경우에만)
        if (data.counted !== false) {
          const updated = getSavedFanfics().map((f) =>
            f.id === editingFanficId ? { ...f, likeCount: newLikeCount } : f,
          );
          localStorage.setItem(FANFIC_STORAGE_KEY, JSON.stringify(updated));
          setSavedFanficsList(updated);

          toast({
            title: data.isLiked ? "❤️ 좋아요!" : "💔 좋아요 취소",
            description: data.isLiked
              ? "이 작품을 좋아합니다."
              : "좋아요를 취소했습니다.",
          });
        } else {
          toast({
            title: "작가 본인",
            description: "본인의 작품은 좋아요가 집계되지 않습니다.",
          });
        }
      } else {
        throw new Error(data.message || "Like failed");
      }
    } catch (error: any) {
      console.error("[V534] Like fanfic failed:", error);
      toast({
        title: t("callnask:toast.error"),
        description: error.message || "좋아요 처리에 실패했습니다.",
        variant: "destructive",
      });
    } finally {
      setIsLiking(false);
    }
  }, [
    currentEditingFanfic,
    editingFanficId,
    currentFanficLikeCount,
    getSavedFanfics,
    toast,
    t,
  ]);

  // 🎬 V122.1: Director Mode - 메시지 편집 저장 (음수 ID 필터링 + props guestToken 사용)
  const saveDirectorEdits = useCallback(async () => {
    const allEditCount = Object.keys(directorEditedMessages).length;
    if (allEditCount === 0) {
      setIsDirectorMode(false);
      return;
    }

    try {
      // 🎬 V122.1: props로 전달된 guestToken 사용 (localStorage 아님!)
      if (!guestToken) {
        throw new Error("Guest token not found");
      }

      // 🎬 V122.0: groupChatId 유효성 검증
      const currentGroupChatId = groupChatIdRef.current;
      if (!currentGroupChatId) {
        console.warn(
          "[🎬 V122.0] groupChatId is null - attempting to save without it",
        );
      }

      // 🎬 V122.0: Anti-Ghost Save - 음수 ID 필터링 (Watch Mode 임시 메시지 제외)
      // 음수 ID는 DB에 실재하지 않으므로 서버 전송에서 제외
      // 🎬 V134.1: Verdict 메시지의 senderName 보존 - DB에도 저장하여 리로드 후에도 유지
      const dbEdits: Record<
        number,
        {
          content?: string;
          senderName?: string;
          position?: "left" | "right";
          deleted?: boolean;
          textColor?: string; // 📖 V136.6: 웹소설 포맷 대사 색상
          narrationColor?: string; // 📖 V136.14: 웹소설 포맷 지문 색상
          webNovelFormat?: boolean; // 📖 V136.10: 웹소설 포맷 플래그
        }
      > = {};
      const watchModeEditCount = { skipped: 0 };

      for (const [idStr, edit] of Object.entries(directorEditedMessages)) {
        const id = parseInt(idStr, 10);
        if (id >= 0) {
          // 양수 ID만 서버로 전송 (DB에 실재하는 레코드)
          // 🎬 V134.1: Verdict 메시지의 경우 senderName이 없으면 원본에서 추출하여 포함
          const originalMsg = displayedMessages.find((m) => m.id === id);
          let enrichedEdit = { ...edit };

          if (!edit.senderName && originalMsg) {
            // senderName이 없고 원본도 senderName이 null인 verdict 메시지인 경우
            if (!originalMsg.senderName) {
              const verdictName = extractCharacterNameFromMessage(
                originalMsg.content || "",
              );
              if (verdictName) {
                enrichedEdit.senderName = verdictName;
                console.log(
                  `[🎬 V134.1] Preserving verdict name for ID=${id}: ${verdictName}`,
                );
              }
            }
          }

          // 📖 V136.11: webNovelFormat 플래그 보존/설정
          // 우선순위: 1) 현재 장르가 창작 장르 2) 기존 메시지에 webNovelFormat 플래그가 있는 경우 보존
          // 📖 V510.2: 6개 창작 장르 전체 지원 (romance, regression, office, school, comedy, fanfic)
          const isWebNovelGenre =
            selectedGenre && isCreativeGenreFE(selectedGenre.toLowerCase());
          const existingWebNovelFormat = (originalMsg?.metadata as any)
            ?.webNovelFormat;
          if (isWebNovelGenre || existingWebNovelFormat === true) {
            enrichedEdit.webNovelFormat = true;
          }
          dbEdits[id] = enrichedEdit;
        } else {
          // 음수 ID는 Watch Mode 임시 메시지 - 로컬 편집만 유지
          watchModeEditCount.skipped++;
          console.log(
            `[🎬 V122.0] Skipping Watch Mode message ID=${id} (not in DB)`,
          );
        }
      }

      const dbEditCount = Object.keys(dbEdits).length;
      console.log(
        `[🎬 V122.0] Filtering edits: total=${allEditCount}, DB=${dbEditCount}, WatchMode=${watchModeEditCount.skipped}`,
      );

      // DB에 저장할 편집이 있는 경우에만 서버 호출
      if (dbEditCount > 0) {
        const response = await fetch(
          `/api/embed/${embedCode}/messages/director-edit`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${guestToken}`,
            },
            body: JSON.stringify({
              edits: dbEdits,
              groupChatId: currentGroupChatId,
            }),
          },
        );

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.message || "Failed to save edits");
        }

        const result = await response.json();
        console.log(`[🎬 V122.0] Server saved ${result.editCount} edits`);
      }

      // 🎬 V133.3: 로컬 상태 업데이트 - 공유 헬퍼 함수 사용
      // 🎬 V134.1: Verdict 메시지의 캐릭터 이름 보존 - 편집 후에도 아바타/이름 유지
      setDisplayedMessages((prev) => {
        const updated = prev
          .map((msg) => {
            const edit = directorEditedMessages[msg.id];
            if (!edit) return msg;
            if (edit.deleted) return null;

            // 🎬 V133.3: 공유 헬퍼 함수로 기본 정렬 계산
            const existingPosition = (msg as any).metadata?.speakerPosition;
            const defaultPosition = computeMessageAlignment(msg as any);
            const computedPosition =
              edit.position ?? existingPosition ?? defaultPosition;

            // 🎬 V134.1: Verdict 메시지 (senderName이 null이고 내용에서 【캐릭터명】 추출하는 경우)
            // 편집 시 senderName이 명시적으로 설정되지 않았으면 원본 캐릭터 이름 보존
            let preservedSenderName = edit.senderName ?? msg.senderName;
            let preservedAgentName = edit.senderName ?? msg.agentName;

            // senderName이 여전히 null이면 원본 내용에서 캐릭터 이름 추출하여 보존
            if (!preservedSenderName && !edit.senderName) {
              const originalVerdictName = extractCharacterNameFromMessage(
                msg.content || "",
              );
              if (originalVerdictName) {
                preservedSenderName = originalVerdictName;
                preservedAgentName = originalVerdictName;
              }
            }

            return {
              ...msg,
              content: edit.content ?? msg.content,
              senderName: preservedSenderName,
              agentName: preservedAgentName,
              metadata: {
                ...((msg as any).metadata || {}),
                speakerPosition: computedPosition,
                textColor: edit.textColor ?? (msg as any).metadata?.textColor, // 📖 V136.6: 웹소설 포맷 대사 색상 보존
                narrationColor:
                  edit.narrationColor ?? (msg as any).metadata?.narrationColor, // 📖 V136.14: 웹소설 포맷 지문 색상 보존
                // 📖 V136.11: webNovelFormat 플래그 보존/설정 - 장르 또는 기존 플래그 기준
                // 📖 V510.2: 6개 창작 장르 전체 지원
                webNovelFormat:
                  (selectedGenre &&
                    isCreativeGenreFE(selectedGenre.toLowerCase())) ||
                  (msg as any).metadata?.webNovelFormat === true
                    ? true
                    : (msg as any).metadata?.webNovelFormat,
              },
            };
          })
          .filter((msg): msg is Message => msg !== null);
        return updated;
      });

      // 🎬 V133.0: Watch Mode 턴 업데이트 - 편집된 턴의 현재 위치를 명시적으로 저장
      // 위치가 undefined인 경우 현재 렌더링 시점의 alignment를 계산하여 저장
      // 🎬 V134.1: speakerLabel 보존 - 편집 후에도 아바타/이름 유지
      if (watchTurnsRef.current.length > 0) {
        // 첫 번째 발화자(주인공) 계산 - 렌더링 로직과 동일
        const firstSpeakerId =
          watchTurnsRef.current.find((t) => t.speakerId)?.speakerId || "";

        const updatedWatchTurns = watchTurnsRef.current
          .map((turn, idx) => {
            const watchMessageId = -(idx + 1000);
            const edit = directorEditedMessages[watchMessageId];
            if (!edit) return turn;
            if (edit.deleted) return null;

            // 🎬 V133.0: 편집된 턴의 현재 위치를 명시적으로 계산하여 저장
            // 우선순위: 1) edit.position (사용자가 명시적으로 변경) 2) turn.speakerPosition (이전 저장값) 3) isProtagonist 계산
            const isProtagonist = turn.speakerId === firstSpeakerId;
            const computedPosition =
              edit.position ??
              turn.speakerPosition ??
              (isProtagonist ? "right" : "left");

            // 🎬 V134.1: speakerLabel 보존 - edit.senderName이 undefined면 원본 유지
            // null coalescing이 정확히 작동하도록 명시적 체크
            const preservedSpeakerLabel =
              edit.senderName !== undefined
                ? edit.senderName
                : turn.speakerLabel;

            return {
              ...turn,
              text: edit.content ?? turn.text,
              speakerLabel: preservedSpeakerLabel,
              speakerPosition: computedPosition, // 🎬 V133.0: 항상 명시적 위치 저장
              textColor: edit.textColor ?? (turn as any).textColor, // 📖 V136.6: 대사 색상 유지
              narrationColor:
                edit.narrationColor ?? (turn as any).narrationColor, // 📖 V136.14: 지문 색상 유지
            };
          })
          .filter((turn): turn is NonNullable<typeof turn> => turn !== null);
        watchTurnsRef.current = updatedWatchTurns;
        setWatchModeTurns(updatedWatchTurns);
      }

      // 성공 메시지 표시
      const savedMsg =
        dbEditCount > 0
          ? `${dbEditCount}개의 변경사항이 저장되었습니다.`
          : "로컬 변경사항이 적용되었습니다.";
      const watchModeNote =
        watchModeEditCount.skipped > 0
          ? ` (Watch Mode ${watchModeEditCount.skipped}개는 세션 내에서만 유지)`
          : "";

      toast({
        title: "저장 완료",
        description: savedMsg + watchModeNote,
      });

      setDirectorEditedMessages({});
      setIsDirectorMode(false);
      console.log(
        `[🎬 V122.0] Director Mode: Saved DB=${dbEditCount}, Local=${watchModeEditCount.skipped}`,
      );
    } catch (error) {
      console.error("[🎬 V122.0] Director Mode save error:", error);
      toast({
        title: "저장 실패",
        description:
          error instanceof Error
            ? error.message
            : "변경사항을 저장하는 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    }
  }, [directorEditedMessages, embedCode, guestToken, toast]);

  // 🎬 V134.0: Director Mode - HTML 이스케이프 (XSS 방지)
  // contentEditable에서 dangerouslySetInnerHTML 사용 시 필수
  const escapeHtml = useCallback((text: string): string => {
    if (!text) return "";
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }, []);

  // 🎬 V134.5: Director Mode - 텍스트를 안전한 HTML로 변환 (이스케이프 + 줄바꿈 처리)
  // 핵심 변경: <p> 래퍼 제거 → 브라우저가 블록 요소로 처리하지 않음
  // 단순히 줄바꿈  � <br>로 변환하여 인라인 렌더링 유지
  const textToSafeHtml = useCallback(
    (text: string): string => {
      if (!text) return "";
      const escaped = escapeHtml(text);
      // 줄바꿈을 <br>로 변환 (인라인 유지, 블록 요소 없음)
      return escaped.replace(/\n/g, "<br>");
    },
    [escapeHtml],
  );

  // 🎬 V134.8: Director Mode - contentEditable에서 텍스트 추출 (브라우저 삽입 태그 무시)
  // 핵심: 브라우저가 focus/blur 시 삽입하는 <br>/<div>는 무시하고
  //       사용자가 Shift+Enter로 입력한 명시적 줄바꿈만 \n으로 변환
  //
  // 브라우저 동작 패턴:
  //   - Safari/Chrome: 빈 contentEditable에 <br> 삽입
  //   - 일부 브라우저: 텍스트를 <div>로 래핑
  //   - Enter 키: <div>text</div> 구조 생성
  //   - Shift+Enter: 텍스트 중간에 <br> 삽입 (의도적 줄바꿈)
  const getTextFromContentEditable = useCallback(
    (element: HTMLElement): string => {
      let html = element.innerHTML;
      if (!html) return "";

      // 1. 먼저 경계에 있는 브라우저 삽입 <br> 제거 (텍스트 끝의 <br>)
      // 예: "텍스트<br>" → "텍스트"
      html = html.replace(/<br\s*\/?>\s*$/gi, "");
      html = html.replace(/^\s*<br\s*\/?>/gi, "");

      // 2. 단일 <div> 래퍼 제거 (브라우저가 전체를 감싼 경우)
      // 예: "<div>텍스트</div>" → "텍스트"
      const singleDivMatch = html.match(/^<div[^>]*>([\s\S]*)<\/div>$/i);
      if (singleDivMatch && !singleDivMatch[1].includes("<div")) {
        html = singleDivMatch[1];
      }

      // 3. 다중 <div> 블록 처리 (사용자가 Enter를 눌러 생성한 경우만 줄바꿈으로)
      // 하지만 우리는 Enter를 blur로 처리하므로 이런 경우가 거의 없음
      // 안전을 위해 </div><div>만 줄바꿈으로 변환
      html = html.replace(/<\/div>\s*<div[^>]*>/gi, "\n");

      // 4. 남은 <div> 태그 제거 (래핑만 제거, 내용 유지)
      html = html.replace(/<\/?div[^>]*>/gi, "");

      // 5. 이제 남은 <br>은 사용자가 Shift+Enter로 입력한 의도적 줄바꿈
      html = html.replace(/<br\s*\/?>/gi, "\n");

      // 6. <p> 태그 처리
      html = html.replace(/<\/p>\s*<p[^>]*>/gi, "\n\n");
      html = html.replace(/<\/?p[^>]*>/gi, "");

      // 7. 나머지 HTML 태그 제거 (span, strong, em 등)
      html = html.replace(/<[^>]+>/g, "");

      // 8. HTML 엔티티 디코딩
      let text = html
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#039;/g, "'");

      // 9. 줄바꿈 정규화: 3개 이상 연속은 2개로
      text = text.replace(/\n{3,}/g, "\n\n");

      // 10. 앞뒤 공백만 트림 (내부 줄바꿈/빈 줄은 보존)
      text = text.trim();

      return text;
    },
    [],
  );

  // 🎬 V94.0: Director Mode - 개별 메시지 편집
  const updateDirectorEdit = useCallback(
    (
      messageId: number,
      update: {
        content?: string;
        senderName?: string;
        position?: "left" | "right";
        deleted?: boolean;
        textColor?: string; // 📖 V136.6: 웹소설 포맷 텍스트 색상
      },
    ) => {
      setDirectorEditedMessages((prev) => ({
        ...prev,
        [messageId]: {
          ...prev[messageId],
          ...update,
        },
      }));
    },
    [],
  );

  // 🎬 V94.0: Director Mode - 캐스케이드 이름 변경
  const applyCascadeNameChange = useCallback(
    (
      scope: "current" | "global" | "forward",
      messageId: number,
      originalName: string,
      newName: string,
    ) => {
      setDirectorEditedMessages((prev) => {
        const newEdits = { ...prev };

        if (scope === "current") {
          // 현재 메시지만 변경
          newEdits[messageId] = { ...newEdits[messageId], senderName: newName };
        } else {
          // 🎬 V94.8: 정규화 함수 - 괄호 내용 제거 + 공백 정리 + 소문자 변환
          const normalizeName = (name: string): string => {
            const { displayName } = parseCharacterForAvatar(name);
            return displayName.trim().toLowerCase();
          };

          const normalizedOriginal = normalizeName(originalName);

          // 🎬 V94.8: displayedMessages + watchModeTurns 통합 처리
          // displayedMessages 인덱스 계산
          const displayedTargetIndex = displayedMessages.findIndex(
            (m) => m.id === messageId,
          );
          // watchModeTurns 인덱스 계산 (음수 ID 사용)
          const watchTargetIndex = watchModeTurns.findIndex(
            (_, idx) => -(idx + 1000) === messageId,
          );
          // 통합 인덱스: displayedMessages 먼저, 그 다음 watchModeTurns
          const targetIndex =
            displayedTargetIndex >= 0
              ? displayedTargetIndex
              : displayedMessages.length +
                (watchTargetIndex >= 0 ? watchTargetIndex : 0);

          // displayedMessages 처리
          displayedMessages.forEach((msg, idx) => {
            const msgName = msg.agentName || msg.senderName || "";
            const verdictName = extractCharacterNameFromMessage(msg.content);

            const normalizedMsgName = normalizeName(msgName);
            const normalizedVerdictName = verdictName
              ? normalizeName(verdictName)
              : "";

            const isDirectMatch =
              normalizedMsgName &&
              (normalizedMsgName === normalizedOriginal ||
                normalizedMsgName.includes(normalizedOriginal) ||
                normalizedOriginal.includes(normalizedMsgName));
            const isVerdictMatch =
              normalizedVerdictName &&
              (normalizedVerdictName === normalizedOriginal ||
                normalizedVerdictName.includes(normalizedOriginal) ||
                normalizedOriginal.includes(normalizedVerdictName));
            const isMatch = isDirectMatch || isVerdictMatch;

            if (isMatch) {
              if (
                scope === "global" ||
                (scope === "forward" && idx >= targetIndex)
              ) {
                newEdits[msg.id] = { ...newEdits[msg.id], senderName: newName };
              }
            }
          });

          // 🎬 V94.8: watchModeTurns 처리 (음수 ID 사용)
          watchModeTurns.forEach((turn, idx) => {
            const watchId = -(idx + 1000);
            const turnName = turn.speakerLabel || "";
            const normalizedTurnName = normalizeName(turnName);

            const isMatch =
              normalizedTurnName &&
              (normalizedTurnName === normalizedOriginal ||
                normalizedTurnName.includes(normalizedOriginal) ||
                normalizedOriginal.includes(normalizedTurnName));

            if (isMatch) {
              const combinedIdx = displayedMessages.length + idx;
              if (
                scope === "global" ||
                (scope === "forward" && combinedIdx >= targetIndex)
              ) {
                newEdits[watchId] = {
                  ...newEdits[watchId],
                  senderName: newName,
                };
              }
            }
          });
        }

        return newEdits;
      });
      setCascadeDialog(null);
    },
    [displayedMessages, watchModeTurns],
  );

  // 🎬 V94.0: Director Mode - 캐스케이드 위치 변경
  const applyCascadePositionChange = useCallback(
    (
      scope: "current" | "global" | "forward",
      messageId: number,
      originalName: string,
      newPosition: "left" | "right",
    ) => {
      setDirectorEditedMessages((prev) => {
        const newEdits = { ...prev };

        if (scope === "current") {
          newEdits[messageId] = {
            ...newEdits[messageId],
            position: newPosition,
          };
        } else {
          // 🎬 V94.9: 정규화 함수 - 괄호 내용 제거 + 공백 정리
          const normalizeName = (name: string): string => {
            const { displayName } = parseCharacterForAvatar(name);
            return displayName.trim().toLowerCase();
          };

          const normalizedOriginal = normalizeName(originalName);

          // 🎬 V94.9: displayedMessages + watchModeTurns 통합 처리 (forward 지원)
          const displayedTargetIndex = displayedMessages.findIndex(
            (m) => m.id === messageId,
          );
          const watchTargetIndex = watchModeTurns.findIndex(
            (_, idx) => -(idx + 1000) === messageId,
          );
          const targetIndex =
            displayedTargetIndex >= 0
              ? displayedTargetIndex
              : displayedMessages.length +
                (watchTargetIndex >= 0 ? watchTargetIndex : 0);

          // displayedMessages 처리
          displayedMessages.forEach((msg, idx) => {
            const msgName = msg.agentName || msg.senderName || "";
            const verdictName = extractCharacterNameFromMessage(msg.content);

            const normalizedMsgName = normalizeName(msgName);
            const normalizedVerdictName = verdictName
              ? normalizeName(verdictName)
              : "";

            const isDirectMatch =
              normalizedMsgName &&
              (normalizedMsgName === normalizedOriginal ||
                normalizedMsgName.includes(normalizedOriginal) ||
                normalizedOriginal.includes(normalizedMsgName));
            const isVerdictMatch =
              normalizedVerdictName &&
              (normalizedVerdictName === normalizedOriginal ||
                normalizedVerdictName.includes(normalizedOriginal) ||
                normalizedOriginal.includes(normalizedVerdictName));
            const isMatch = isDirectMatch || isVerdictMatch;

            if (isMatch) {
              if (
                scope === "global" ||
                (scope === "forward" && idx >= targetIndex)
              ) {
                newEdits[msg.id] = {
                  ...newEdits[msg.id],
                  position: newPosition,
                };
              }
            }
          });

          // 🎬 V94.9: watchModeTurns 처리 (음수 ID 사용)
          watchModeTurns.forEach((turn, idx) => {
            const watchId = -(idx + 1000);
            const turnName = turn.speakerLabel || "";
            const normalizedTurnName = normalizeName(turnName);

            const isMatch =
              normalizedTurnName &&
              (normalizedTurnName === normalizedOriginal ||
                normalizedTurnName.includes(normalizedOriginal) ||
                normalizedOriginal.includes(normalizedTurnName));

            if (isMatch) {
              const combinedIdx = displayedMessages.length + idx;
              if (
                scope === "global" ||
                (scope === "forward" && combinedIdx >= targetIndex)
              ) {
                newEdits[watchId] = {
                  ...newEdits[watchId],
                  position: newPosition,
                };
              }
            }
          });
        }

        return newEdits;
      });
      setCascadeDialog(null);
    },
    [displayedMessages, watchModeTurns],
  );

  // 🎬 V98.7: Three-Step Scenario Flow - 쿨다운 관리
  const SCENARIO_COOLDOWN_SECONDS = 10 * 60; // 10분
  const SCENARIO_COOLDOWN_KEY = `summon_scenario_cooldown_${embedCode}`; // embed별 분리

  // 쿨다운 초기화 (페이지 로드 시)
  useEffect(() => {
    const stored = localStorage.getItem(SCENARIO_COOLDOWN_KEY);
    if (stored) {
      const endTime = parseInt(stored, 10);
      const remaining = Math.max(0, Math.floor((endTime - Date.now()) / 1000));
      if (remaining > 0) {
        setScenarioAutoRecommendCooldown(remaining);
      } else {
        localStorage.removeItem(SCENARIO_COOLDOWN_KEY);
      }
    }
  }, []);

  // 쿨다운 타이머 효과
  useEffect(() => {
    if (scenarioAutoRecommendCooldown > 0) {
      scenarioCooldownTimerRef.current = setTimeout(() => {
        setScenarioAutoRecommendCooldown((prev) => Math.max(0, prev - 1));
      }, 1000);
      return () => {
        if (scenarioCooldownTimerRef.current) {
          clearTimeout(scenarioCooldownTimerRef.current);
        }
      };
    }
  }, [scenarioAutoRecommendCooldown]);

  // 🎬 V126.0: Textarea auto-resize on scenarioFields change (for AI typing animation)
  useEffect(() => {
    const resizeTextarea = (el: HTMLTextAreaElement | null) => {
      if (el) {
        el.style.height = "auto";
        el.style.height = el.scrollHeight + "px";
      }
    };
    resizeTextarea(scenarioTimeRef.current);
    resizeTextarea(scenarioLocationRef.current);
    resizeTextarea(scenarioWorldviewRef.current);
    resizeTextarea(scenarioPlotRef.current);
  }, [
    scenarioFields.time,
    scenarioFields.location,
    scenarioFields.worldview,
    scenarioFields.plot,
  ]);

  // 🎬 V126.0 + V521.3: 시나리오 자동 추천 요청 - 빈 필드 + 드롭다운 custom 상태 채우기
  const requestScenarioAutoRecommend = useCallback(async () => {
    if (scenarioAutoRecommendCooldown > 0 || isScenarioFieldsLoading) return;

    // 🎬 V102.1: characterInputChips 사용 (최소 2명 필요)
    const selectedCharacters =
      characterInputChips.length > 0
        ? characterInputChips
        : speakerChips
            .filter((s) => s.isExisting || s.isNew)
            .map((s) => s.name);
    const currentTopic = messageInput.trim();

    if (selectedCharacters.length < 1) {
      toast({
        title: t("toast.characterInsufficient"),
        description: t("toast.characterInsufficientDesc"),
        variant: "destructive",
      });
      return;
    }

    if (!selectedGenre) {
      toast({
        title: t("toast.genreRequired"),
        description: t("toast.genreRequiredDesc"),
        variant: "destructive",
      });
      return;
    }

    // 🎬 V128.0 + V521.3: 빈 필드 식별 (하단 5곳 + 드롭다운 custom 상태)
    const emptyFields: string[] = [];
    if (!scenarioFields.coreSituation?.trim())
      emptyFields.push("coreSituation");
    if (!scenarioFields.time.trim()) emptyFields.push("time");
    if (!scenarioFields.location.trim()) emptyFields.push("location");
    if (!scenarioFields.worldview.trim()) emptyFields.push("worldview");
    if (!scenarioFields.plot.trim()) emptyFields.push("plot");

    // 🎬 V521.3: 드롭다운 'custom' 상태이면서 커스텀 텍스트 비어있는 경우
    const emptyDropdowns: string[] = [];
    if (isHomeV2Enabled()) {
      if (
        scenarioOptionsV2.relationship === "custom" &&
        !scenarioOptionsV2.relationshipCustom?.trim()
      ) {
        emptyDropdowns.push("relationship");
      }
      if (
        scenarioOptionsV2.location === "custom" &&
        !scenarioOptionsV2.locationCustom?.trim()
      ) {
        emptyDropdowns.push("location");
      }
      if (
        scenarioOptionsV2.time === "custom" &&
        !scenarioOptionsV2.timeCustom?.trim()
      ) {
        emptyDropdowns.push("time");
      }
      if (
        scenarioOptionsV2.hook === "custom" &&
        !scenarioOptionsV2.hookCustom?.trim()
      ) {
        emptyDropdowns.push("hook");
      }
      if (
        scenarioOptionsV2.trope === "custom" &&
        !scenarioOptionsV2.tropeCustom?.trim()
      ) {
        emptyDropdowns.push("trope");
      }
      if (
        scenarioOptionsV2.tone === "custom" &&
        !scenarioOptionsV2.toneCustom?.trim()
      ) {
        emptyDropdowns.push("tone");
      }
      if (
        scenarioOptionsV2.style === "custom" &&
        !scenarioOptionsV2.styleCustom?.trim()
      ) {
        emptyDropdowns.push("style");
      }
    }

    if (emptyFields.length === 0 && emptyDropdowns.length === 0) {
      toast({
        title: "모든 필드가 입력되었습니다",
        description: "AI 추천이 필요한 빈 필드가 없습니다.",
      });
      return;
    }

    setIsScenarioFieldsLoading(true);

    try {
      // 🎬 V126.0 + V521.3: /api/scenario/suggest 엔드포인트 - 드롭다운 포함
      const response = await fetch("/api/scenario/suggest", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(guestToken ? { Authorization: `Bearer ${guestToken}` } : {}),
        },
        body: JSON.stringify({
          characters: selectedCharacters,
          topic: currentTopic,
          genre: selectedGenre,
          embedCode,
          // 🌐 V545: 스토리 언어 우선 사용 - 보관함에서 로드한 팬픽의 원본 언어 유지
          // 🌐 V565: UI 언어를 국가 설정보다 우선 적용 (새 팬픽 언어 버그 수정)
          languageCode:
            storyLanguage ||
            i18n.language ||
            countryConfig.languageCode ||
            "ko",
          // V128.0: 사용자가 이미 입력한 필드 전달 (덮어쓰기 방지)
          existingFields: {
            coreSituation: scenarioFields.coreSituation?.trim() || null,
            worldview: scenarioFields.worldview.trim() || null,
            plot: scenarioFields.plot.trim() || null,
          },
          emptyFields, // 채워야 할 하단 필드 목록
          emptyDropdowns, // V521.3: 채워야 할 드롭다운 목록
          // V300: 성인향 모드 상태 전달
          adultContent: scenarioOptionsV2.adultContent || false,
          adultIntensity: scenarioFields.adultIntensity || undefined,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to get recommendations");
      }

      const data = await response.json();

      // 🎬 V128.0: 타이핑 애니메이션으로 하단 빈 필드 채우기 (5개 필드)
      const fieldsToFill: Array<
        "coreSituation" | "time" | "location" | "worldview" | "plot"
      > = emptyFields as Array<
        "coreSituation" | "time" | "location" | "worldview" | "plot"
      >;
      for (const field of fieldsToFill) {
        if (data[field]) {
          const text = data[field];
          const words = text.split(/(\s+)/); // 공백 포함 분리
          let accumulated = "";

          for (const word of words) {
            accumulated += word;
            setScenarioFields((prev) => ({ ...prev, [field]: accumulated }));
            await new Promise((resolve) => setTimeout(resolve, 25)); // 단어당 25ms (빠르게)
          }
          await new Promise((resolve) => setTimeout(resolve, 60)); // 필드 간 딜레이
        }
      }

      // 🎬 V521.3: 드롭다운 커스텀 텍스트 채우기 (타이핑 애니메이션)
      for (const dropdown of emptyDropdowns) {
        const customKey = `${dropdown}Custom` as keyof typeof data;
        if (data[customKey]) {
          const text = data[customKey] as string;
          const words = text.split(/(\s+)/);
          let accumulated = "";

          for (const word of words) {
            accumulated += word;
            setScenarioOptionsV2((prev) => ({
              ...prev,
              [`${dropdown}Custom`]: accumulated,
            }));
            await new Promise((resolve) => setTimeout(resolve, 25));
          }
          await new Promise((resolve) => setTimeout(resolve, 60));
        }
      }

      // 쿨다운 시작 (10초로 단축 - 빈 필드만 채우므로)
      const shortCooldown = 10;
      const endTime = Date.now() + shortCooldown * 1000;
      localStorage.setItem(SCENARIO_COOLDOWN_KEY, endTime.toString());
      setScenarioAutoRecommendCooldown(shortCooldown);

      const totalFilled = fieldsToFill.length + emptyDropdowns.length;
      toast({
        title: t("callnask:toast.aiRecommendComplete"),
        description: t("callnask:toast.fieldsFilledDescription", {
          count: totalFilled,
        }),
      });
    } catch (error) {
      console.error("[🎬 V126.0] Scenario suggest error:", error);
      toast({
        title: t("callnask:toast.recommendFailed"),
        description: t("callnask:toast.scenarioLoadError"),
        variant: "destructive",
      });
    } finally {
      setIsScenarioFieldsLoading(false);
    }
  }, [
    scenarioAutoRecommendCooldown,
    isScenarioFieldsLoading,
    speakerChips,
    characterInputChips,
    messageInput,
    selectedGenre,
    embedCode,
    guestToken,
    toast,
    scenarioFields,
    scenarioOptionsV2,
    i18n.language,
  ]);

  // 🎬 V98.7: 쿨다운 시간 포맷
  const formatCooldown = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  // ❤️ 좋아요 토글 함수 (낙관적 업데이트 + +1 애니메이션)
  const toggleMessageLike = async (
    messageId: number,
    agentName: string | null,
  ) => {
    const currentState = messageLikesState[messageId] || {
      isLiked: false,
      count: 0,
    };
    const newIsLiked = !currentState.isLiked;
    const newCount = newIsLiked
      ? currentState.count + 1
      : Math.max(0, currentState.count - 1);

    // 1. 낙관적 UI 업데이트 + showPlusOne 애니메이션 트리거 (좋아요 추가 시에만)
    setMessageLikesState((prev) => ({
      ...prev,
      [messageId]: {
        isLiked: newIsLiked,
        count: newCount,
        showPlusOne: newIsLiked,
      },
    }));

    // 2. +1 애니메이션 자동 제거 (800ms 후) - 안정성 가드 추가
    if (newIsLiked) {
      setTimeout(() => {
        setMessageLikesState((prev) => {
          // 가드: 메시지가 이미 삭제되었거나 세션이 리셋된 경우 무시
          if (!prev[messageId]) return prev;
          return {
            ...prev,
            [messageId]: { ...prev[messageId], showPlusOne: false },
          };
        });
      }, 800);
    }

    // 2. 캐릭터 누적 점수도 낙관적 업데이트
    if (agentName) {
      setCharacterTotalLikes((prev) => ({
        ...prev,
        [agentName]: Math.max(
          0,
          (prev[agentName] || 0) + (newIsLiked ? 1 : -1),
        ),
      }));
    }

    // 3. 서버에 요청 (백그라운드)
    try {
      const response = await fetch(`/api/messages/${messageId}/like`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: chatSessionId || guestToken || "anonymous",
        }),
      });

      if (!response.ok) {
        // 실패 시 롤백
        setMessageLikesState((prev) => ({
          ...prev,
          [messageId]: currentState,
        }));
        if (agentName) {
          setCharacterTotalLikes((prev) => ({
            ...prev,
            [agentName]: Math.max(
              0,
              (prev[agentName] || 0) + (newIsLiked ? -1 : 1),
            ),
          }));
        }
      }
    } catch (error) {
      console.error("[❤️ LIKE ERROR]", error);
      // 롤백
      setMessageLikesState((prev) => ({
        ...prev,
        [messageId]: currentState,
      }));
    }
  };

  // 🔓 언어 잠금 해제 함수
  const clearLanguageLock = async (groupChatId: number) => {
    try {
      await fetch(`/api/callnask/language-lock/${groupChatId}`, {
        method: "DELETE",
      });
      console.log(`[🔓 Language Lock] Cleared for groupChatId=${groupChatId}`);
    } catch (error) {
      console.error("[🔓 Language Lock] Clear failed:", error);
    }
  };

  // 🏠 새 대화 시작 mutation
  // 🎯 Step 211: showToast 변수 추가 - handleGoHome에서는 토스트 표시 안함
  const resetChatMutation = useMutation({
    mutationFn: async (options?: { showToast?: boolean }) => {
      // 🛡️ V564: embedCode 또는 guestToken이 없으면 조기 반환 (에러 방지)
      if (!embedCode || !guestToken) {
        console.log("[🛡️ V564] No embedCode or guestToken - skipping reset API call");
        return { newGroupChatId: null, showToast: options?.showToast ?? true };
      }

      // 🛑 Step 86: 진행 중인 모든 스트리밍 요청 취소
      abortAllRequests();
      // 🛑 Step 122: 비동기 mutation 캐시 업데이트 방지 플래그
      isResettingRef.current = true;
      console.log(
        "[🛑 Step 122] isResettingRef set to TRUE - blocking async cache updates",
      );

      // 🔓 언어 잠금 해제 (새 대화 시작 전)
      if (localGroupChatId) {
        await clearLanguageLock(localGroupChatId);
      }

      const response = await fetch(`/api/embed/${embedCode}/messages`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${guestToken}`,
          "Content-Type": "application/json",
        },
      });
      if (!response.ok) throw new Error("Failed to reset chat");
      const data = await response.json();
      return { ...data, showToast: options?.showToast ?? true };
    },
    onSuccess: (data) => {
      // 🎯 Step 127+128: 서버에서 새 groupChatId가 반환됨
      // 로컬 상태 업데이트 → useEffect가 트리거되어 speakerChips 자동 초기화
      // 🎬 V562: Scene 재생성 중일 때는 groupChatId 변경 무시 - 기존 메시지 보존
      if (data?.newGroupChatId) {
        if (regenerationStartIndexRef.current !== null) {
          console.log(
            `[🎬 V562] Scene regeneration in progress - SKIPPING groupChatId update: ${localGroupChatId} → ${data.newGroupChatId} (blocked)`,
          );
        } else {
          console.log(
            `[🎯 Step 128+154] Updating localGroupChatId: ${localGroupChatId} → ${data.newGroupChatId}`,
          );
          setLocalGroupChatId(data.newGroupChatId);
          // 🎯 Step 154: ref도 동기적으로 업데이트 (SSE 이벤트 필터링용)
          // useEffect는 비동기이므로, SSE 이벤트가 먼저 도착하면 이전 값으로 필터링됨
          groupChatIdRef.current = data.newGroupChatId;
        }
      }

      // 클라이언트 상태 초기화
      setDisplayedMessages([]);
      messageQueueRef.current = [];
      queuedIdsRef.current.clear();
      isProcessingQueueRef.current = false;
      lastDisplayedIdRef.current = 0;
      setIsStreaming(false);
      setIsQuestionSubmitted(false);
      setSceneNumber(1);
      previousFetchedIdsRef.current = new Set();
      // 🎯 Step 127: speakerChips도 초기화 (useEffect에서 localGroupChatId 변경 감지)
      // setSpeakerChips([]);  // useEffect가 자동 초기화
      pendingAgentIdsRef.current = null;
      cardClickedAgentIdsRef.current = [];
      setPendingDirectorsNote(null);
      regenerationStartIndexRef.current = null;
      // 🎯 Step 211: handleGoHome에서 호출 시에는 토스트 표시 안함
      if (data.showToast !== false) {
        toast({
          title: "새 대화 시작",
          description: "대화가 초기화되었습니다. 새로운 질문을 입력해보세요!",
        });
      }
    },
    onError: (error) => {
      console.error("Reset chat error:", error);
      toast({
        title: "오류",
        description: "대화 초기화에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  // 🛑 Step 86: Component unmount cleanup + 📊 Step 107: Analytics Session Tracking
  useEffect(() => {
    isComponentMountedRef.current = true;

    // 📊 Step 107: Session Start & Page View Tracking - with country info
    // session_start FIRST (only fires once per session due to SESSION_START_SENT_KEY)
    trackAnalyticsEvent("session_start", {
      pageUrl: window.location.pathname,
      country: countryConfig.name,
      countryCode: countryConfig.code,
    });
    // page_view SECOND (fires on every component mount)
    trackAnalyticsEvent("page_view", {
      pageUrl: window.location.pathname,
      country: countryConfig.name,
      countryCode: countryConfig.code,
    });

    // Note: Session end tracking is handled at module level (registerSessionEndListener)
    // This ensures the listener persists across SPA navigation

    return () => {
      isComponentMountedRef.current = false;
      // 진행 중인 모든 스트리밍 요청 취소
      abortAllRequests();
      // 🔓 페이지 이탈 시 언어 잠금 해제
      if (groupChatIdRef.current) {
        fetch(`/api/callnask/language-lock/${groupChatIdRef.current}`, {
          method: "DELETE",
        }).catch(() => {});
      }
    };
  }, []);

  // Initialize random sample questions on mount
  useEffect(() => {
    setRandomSampleQuestions(getRandomQuestions(5));
  }, []);

  // 🎯 로딩 메시지 설정 (로딩 시작 시)
  useEffect(() => {
    if (isWaitingForResponse) {
      setLoadingMessage(getUITranslation("loadingMessage"));
    }
  }, [isWaitingForResponse]);

  // 🎯 V81.8: 4번째 AI 메시지 후 12초 지연 로딩 인디케이터
  // 워치 모드가 시작되기 전 30초+ 대기 시간 동안 사용자에게 피드백 제공
  useEffect(() => {
    // AI 메시지 개수 계산 (사용자 메시지 및 시스템 메시지 제외)
    const aiMessages = displayedMessages.filter(
      (m) =>
        m.senderId !== "user" &&
        m.senderId !== "user-selection" &&
        m.agentName &&
        !m.agentName.includes("METADATA"),
    );
    const aiMessageCount = aiMessages.length;

    // 새 AI 메시지가 도착하면 타이머 취소 및 지연 로딩 숨김
    if (aiMessageCount > lastAiMessageCountRef.current) {
      lastAiMessageCountRef.current = aiMessageCount;
      setShowDelayedLoading(false);
      if (delayedLoadingTimerRef.current) {
        clearTimeout(delayedLoadingTimerRef.current);
        delayedLoadingTimerRef.current = null;
      }
    }

    // 정확히 4개 AI 메시지일 때 12초 타이머 시작
    if (
      aiMessageCount === 4 &&
      !delayedLoadingTimerRef.current &&
      !isWaitingForResponse
    ) {
      console.log("[🎯 V81.8] 4번째 AI 메시지 감지, 12초 타이머 시작");
      delayedLoadingTimerRef.current = setTimeout(() => {
        console.log("[🎯 V81.8] 12초 경과, 지연 로딩 인디케이터 표시");
        setShowDelayedLoading(true);
        delayedLoadingTimerRef.current = null;
      }, 12000);
    }

    // 5개 이상 메시지가 있으면 타이머 취소 (이미 워치 모드 진입)
    if (aiMessageCount >= 5 && delayedLoadingTimerRef.current) {
      clearTimeout(delayedLoadingTimerRef.current);
      delayedLoadingTimerRef.current = null;
      setShowDelayedLoading(false);
    }

    // Cleanup on unmount
    return () => {
      if (delayedLoadingTimerRef.current) {
        clearTimeout(delayedLoadingTimerRef.current);
      }
    };
  }, [displayedMessages, isWaitingForResponse]);

  // 🎬 V109.2: 턴 생성 진행률 실시간 업데이트
  // displayedMessages 개수 변화를 감지하여 progress 업데이트
  useEffect(() => {
    if (!generationProgress) return;

    // 현재 AI 메시지 개수 계산
    const currentAiMessages = displayedMessages.filter(
      (m) =>
        m.senderId !== "user" &&
        m.senderId !== "user-selection" &&
        m.agentName &&
        !m.agentName.includes("METADATA"),
    ).length;

    // 생성 시작 시점 기준으로 새로 추가된 턴 수 계산
    const newTurnsGenerated = Math.max(
      0,
      currentAiMessages - generationStartAiMessageCountRef.current,
    );

    // 진행률 업데이트 (최소 0, 최대 total)
    if (
      newTurnsGenerated !== generationProgress.current &&
      newTurnsGenerated >= 0
    ) {
      setGenerationProgress((prev) =>
        prev
          ? {
              ...prev,
              current: Math.min(newTurnsGenerated, prev.total),
            }
          : null,
      );
    }
  }, [displayedMessages.length, generationProgress]);

  // 🎬 V109.2: 로딩 종료 시 progress bar 숨김
  useEffect(() => {
    if (!isWaitingForResponse && generationProgress) {
      // 로딩 종료 후 1.5초 뒤에 progress 숨김 (마지막 턴 표시 시간 확보)
      const hideTimer = setTimeout(() => {
        setGenerationProgress(null);
        setGeneratingSceneNumber(null); // 🎬 V552: 생성 완료 시 Scene 번호 리셋
      }, 1500);
      return () => clearTimeout(hideTimer);
    }
  }, [isWaitingForResponse, generationProgress]);

  // Initialize selectedAgentId when agents change
  useEffect(() => {
    if (!selectedAgentId && agents.length > 0) {
      setSelectedAgentId(agents[0].id);
    }
  }, [agents, selectedAgentId]);

  // 🔑 Step 126: 세션 기반 캐시 키 (각 대화방마다 독립된 캐시)
  const messagesQueryKey = [
    "embed",
    embedCode,
    "messages",
    chatSessionId,
  ] as const;

  const { data: messages = [], isLoading: isMessagesLoading } = useQuery<
    Message[]
  >({
    queryKey: messagesQueryKey,
    // 🔥 Step 125: HOME 모드에서는 쿼리 비활성화 - refetch로 인한 메시지 중첩 방지
    enabled: !!guestToken && viewMode === "CHAT",
    refetchInterval: viewMode === "CHAT" ? 3000 : false,
    // 🛡️ Step 126: 캐시된 빈 배열을 3초간 신선하게 유지
    // handleGoHome에서 setQueryData로 빈 배열 설정 후 DELETE 완료 전까지 서버 요청 방지
    staleTime: 3000,
    queryFn: async () => {
      const response = await fetch(`/api/embed/${embedCode}/messages`, {
        headers: {
          Authorization: `Bearer ${guestToken}`,
          Origin: window.location.origin,
          "Cache-Control": "no-cache",
        },
      });
      // 🛡️ V62.1 BLOCK E: 409 세션 불일치 시 복구 플로우 (async 함수 호출)
      if (response.status === 409) {
        const errorData = await response.json();
        if (
          errorData.code === "EMBED_GROUPCHAT_MISMATCH" ||
          errorData.code === "EMBED_SESSION_MISMATCH"
        ) {
          await handle409SessionMismatch(errorData);
          return []; // 빈 배열 반환하여 메시지 추가 차단
        }
      }
      if (!response.ok) throw new Error("Failed to fetch messages");

      const rawMessages = await response.json();

      // 🎯 Step 155: queryFn을 순수 함수로 유지 - setState 호출 제거
      // 스냅샷 데이터는 메시지에 포함하여 반환, useEffect에서 상태 업데이트

      // 🛡️ Step 126: 세션 시작 시간 이후의 메시지만 표시
      // DELETE가 완료되기 전에 서버가 이전 메시지를 반환해도 필터링됨
      // 🎬 V561: Scene 재생성 중일 때는 세션 필터링 건너뛰기 - 기존 메시지 보존
      const isSceneRegeneration = regenerationStartIndexRef.current !== null || regenerationJustCompletedRef.current;
      const currentSessionStart = sessionStartTimeRef.current;
      const baseMessages = rawMessages.filter((msg: Message) => {
        // 🎬 V561: Scene 재생성 중이면 모든 메시지 허용
        if (isSceneRegeneration) {
          return true;
        }
        // createdAt을 밀리초로 변환 (ISO 문자열 또는 Date 객체 모두 처리)
        let msgTime: number;
        if (msg.createdAt) {
          const parsed = new Date(msg.createdAt).getTime();
          msgTime = isNaN(parsed) ? Date.now() : parsed;
        } else {
          msgTime = Date.now();
        }
        // 세션 시작 1초 전부터의 메시지 허용 (시간 동기화 오차 보정)
        const isAfterSessionStart = msgTime >= currentSessionStart - 1000;
        if (!isAfterSessionStart) {
          console.log(
            `[🛡️ Step 126] Filtering out message ${msg.id} (created: ${msgTime}, session: ${currentSessionStart})`,
          );
        }
        return isAfterSessionStart;
      });
      // 🎬 V563.4: 재생성 직후 플래그 리셋 - 다음 query부터 정상 필터링 재개
      if (regenerationJustCompletedRef.current) {
        console.log("[🎬 V563.4] Regeneration just completed flag reset");
        regenerationJustCompletedRef.current = false;
      }

      // 🔍 Debug: Check sources in messages (주석 처리 - 과도한 로그 출력 방지)
      // const sourcesCheck = baseMessages.filter((m: Message) => m.sources);
      // if (sourcesCheck.length > 0) {
      //   console.log('[📚 SOURCES CHECK] Messages with sources:', sourcesCheck.length);
      //   sourcesCheck.forEach((m: Message) => {
      //     console.log(`  - Message ${m.id}: sources type=${typeof m.sources}, isArray=${Array.isArray(m.sources)}`, m.sources);
      //   });
      // }

      const messagesWithExtras = await Promise.all(
        baseMessages.map(async (msg: Message) => {
          if (!msg.agentId) return msg;

          try {
            const [refsRes, followUpsRes] = await Promise.all([
              fetch(`/api/embed/${embedCode}/messages/${msg.id}/references`, {
                headers: {
                  Authorization: `Bearer ${guestToken}`,
                  Origin: window.location.origin,
                },
              }),
              fetch(`/api/embed/${embedCode}/messages/${msg.id}/followups`, {
                headers: {
                  Authorization: `Bearer ${guestToken}`,
                  Origin: window.location.origin,
                },
              }),
            ]);

            const references = refsRes.ok ? await refsRes.json() : [];
            const followUpQuestions = followUpsRes.ok
              ? await followUpsRes.json()
              : [];

            return { ...msg, references, followUpQuestions };
          } catch (error) {
            console.error("Error fetching message extras:", error);
            return msg;
          }
        }),
      );

      return messagesWithExtras;
    },
    retry: false,
  });

  // 🎯 Step 204 v13 Fix: messages 배열의 최신 참조 (setTimeout 콜백 내 stale closure 방지)
  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // 🎯 Step 155: messages 데이터 변경 시 추천 질문 상태 업데이트
  // queryFn에서 setState 호출 제거 후, 별도 useEffect에서 처리 (순수 함수 유지)
  useEffect(() => {
    // HOME 모드에서는 처리하지 않음
    if (viewModeRef.current === "HOME") return;

    // 메시지가 없으면 스킵 (초기화는 handleGoHome에서 처리)
    if (!messages || messages.length === 0) return;

    // 동일한 메시지셋 재처리 방지 (ID 시그니처 기반)
    const messagesSignature = messages.map((m) => `${m.id}`).join(",");
    if (messagesSignature === lastProcessedMessagesRef.current) return;
    lastProcessedMessagesRef.current = messagesSignature;

    const currentGroupChatId = groupChatIdRef.current;

    console.log(
      `[🎯 Step 155] Processing messages for deep-dive questions (chatId=${currentGroupChatId})`,
    );

    // 📸 Step 155-B: newsCardSnapshot에서 suggestedQuestions 및 deepDiveQuestions 복원 (첫 번째 메시지에 주입됨)
    // 동일한 groupChatId에 대해 한 번만 복원 (재처리 방지)
    const firstMessage = messages[0] as any;
    if (
      firstMessage?._newsCardSnapshot &&
      lastSnapshotRestoredRef.current !== currentGroupChatId
    ) {
      const snapshot = firstMessage._newsCardSnapshot as NewsItem;
      console.log(
        `[📸 Step 155-B] Processing newsCardSnapshot for question restoration (chatId=${currentGroupChatId})`,
      );

      // 이 groupChatId에 대해 snapshot 복원 완료 표시
      lastSnapshotRestoredRef.current = currentGroupChatId;

      // suggestedQuestions 복원
      if (
        snapshot.suggestedQuestions &&
        Array.isArray(snapshot.suggestedQuestions) &&
        snapshot.suggestedQuestions.length > 0
      ) {
        console.log(
          `[📸 Step 155-B] Restoring ${snapshot.suggestedQuestions.length} suggestedQuestions from newsCardSnapshot`,
        );
        setCurrentSuggestedQuestions(snapshot.suggestedQuestions);
      }

      // deepDiveQuestions 복원 (snapshot에 저장된 경우)
      // Legacy 형식: { analystType, icon?, ... } → 현재 형식: { id, nickname, icon, question }
      const snapshotAny = snapshot as any;
      if (
        snapshotAny.deepDiveQuestions &&
        Array.isArray(snapshotAny.deepDiveQuestions) &&
        snapshotAny.deepDiveQuestions.length > 0
      ) {
        // 🔄 Normalization: legacy 형식 → 현재 형식 변환
        const normalizedQuestions = snapshotAny.deepDiveQuestions
          .map((q: any, idx: number) => {
            // 이미 정규화된 형태인지 확인
            if (q.id && q.nickname && q.icon && q.question) {
              return q;
            }
            // Legacy 형식 변환
            const analystId = q.analystType || q.id || `analyst-${idx}`;
            const analystNicknames: Record<string, string> = {
              time: "시간축 분석가",
              compare: "비교 분석가",
              fact: "팩트체커",
              future: "미래 예측가",
            };
            const analystIcons: Record<string, string> = {
              time: "⏳",
              compare: "⚖️",
              fact: "🔍",
              future: "🔮",
            };
            return {
              id: analystId,
              nickname:
                q.nickname ||
                analystNicknames[analystId] ||
                `분석가 ${idx + 1}`,
              icon: q.icon || analystIcons[analystId] || "💡",
              question: q.question || q.text || "",
            };
          })
          .filter((q: any) => q.question); // 빈 질문 필터링

        if (normalizedQuestions.length > 0) {
          console.log(
            `[📸 Step 155-B] Restoring ${normalizedQuestions.length} deepDiveQuestions from newsCardSnapshot (normalized)`,
          );
          setCurrentDeepDiveQuestions(normalizedQuestions);
        }
      }

      // snapshot 복원 시 hasNoSearchResults를 false로 리셋 (UI 비활성화 방지)
      setHasNoSearchResults(false);
    }

    // 🎯 Step 230: debateCache에서 가져온 suggestedQuestions 복원 (SSE 연결 실패 시 fallback)
    // _cachedSuggestedQuestions가 있고, currentSuggestedQuestions가 비어있으면 적용
    if (
      firstMessage?._cachedSuggestedQuestions &&
      Array.isArray(firstMessage._cachedSuggestedQuestions)
    ) {
      const cachedQuestions =
        firstMessage._cachedSuggestedQuestions as string[];
      if (cachedQuestions.length > 0) {
        // 현재 suggestedQuestions가 비어있거나 hierarchical questions가 아닌 경우에만 적용
        if (!hierarchicalQuestionsActiveRef.current) {
          console.log(
            `[🎯 Step 230] Applying ${cachedQuestions.length} suggestedQuestions from debateCache fallback`,
          );
          setCurrentSuggestedQuestions(cachedQuestions);
        }
      }
    }

    // 🎯 V57.0: anchorTeaser + fullCatalog 복원 (SSE 실패 시 HTTP fallback)
    if (firstMessage?._anchorTeaser && !anchorTeaser) {
      const httpAnchorTeaser = firstMessage._anchorTeaser as string;
      if (httpAnchorTeaser && httpAnchorTeaser.length > 0) {
        console.log(
          `[🎯 V57.0] Applying anchorTeaser from HTTP fallback: "${httpAnchorTeaser.substring(0, 50)}..."`,
        );
        setAnchorTeaser(httpAnchorTeaser);
      }
    }

    // sourcesCatalog 복원 (레거시 호환)
    if (
      firstMessage._sourcesCatalog &&
      Array.isArray(firstMessage._sourcesCatalog)
    ) {
      setSourcesCatalog(firstMessage._sourcesCatalog);
    }

    // 🎯 V57.0: fullCatalog 복원 (단일 SourceOfTruth)
    if (firstMessage._fullCatalog && Array.isArray(firstMessage._fullCatalog)) {
      console.log(
        `[🎯 V57.0] Applying fullCatalog from HTTP fallback: ${firstMessage._fullCatalog.length}개`,
      );
      setFullCatalog(firstMessage._fullCatalog);
    }

    if (firstMessage._isSimulation !== undefined) {
      setIsSimulation(!!firstMessage._isSimulation);
    }

    // 🎬 V59.0: Watch Mode HTTP Fallback - SSE 누락 시 스크립트 복구
    if (firstMessage._watchScript && watchStateRef.current === "idle") {
      const script = firstMessage._watchScript as {
        scriptId: string;
        totalTurns: number;
        turns: Array<{
          i: number;
          speakerId: string;
          speakerLabel: string;
          text: string;
          linkedReceiptIds?: number[];
          references?: TurnReference[]; // 🎯 V86.0: AI 추론 근거
        }>;
        cadence?: { baseMs: number; jitterMs: number };
      };

      console.log(
        "%c[🎬 WATCH] http_fallback received",
        "color: orange; font-size: 14px; font-weight: bold;",
        `scriptId=${script.scriptId}, turns=${script.totalTurns}`,
      );

      // SSE 이벤트와 동일하게 처리 - groupChatStatus 이벤트 발행
      const watchEvent = new CustomEvent("groupChatStatus", {
        detail: {
          status: "watch_script_ready",
          groupChatId: currentGroupChatId,
          watchScript: script,
        },
      });
      window.dispatchEvent(watchEvent);
    }

    // 가장 최근 AI 메시지의 analysisResult에서 동적 질문 정보 추출
    const latestAiMessage = messages
      .filter((m: Message) => m.agentId && m.analysisResult)
      .sort((a: Message, b: Message) => {
        const aTime = new Date(a.createdAt || 0).getTime();
        const bTime = new Date(b.createdAt || 0).getTime();
        return bTime - aTime;
      })[0];

    if (latestAiMessage?.analysisResult) {
      const analysisResult = latestAiMessage.analysisResult as any;
      const analysisGroupChatId = analysisResult.groupChatId;

      // groupChatId 검증 - 현재 대화방의 추천 질문만 표시
      const isValidChatId =
        analysisGroupChatId && analysisGroupChatId === currentGroupChatId;

      if (!isValidChatId) {
        if (analysisGroupChatId) {
          console.log(
            `[🎯 Step 155] Ignoring stale analysisResult: expected=${currentGroupChatId}, got=${analysisGroupChatId}`,
          );
        } else {
          console.log(
            `[🎯 Step 155] Ignoring legacy analysisResult without groupChatId`,
          );
        }
      } else {
        // groupChatId가 일치 - 현재 대화방의 데이터
        if (
          analysisResult.dynamicDeepDiveQuestions &&
          Array.isArray(analysisResult.dynamicDeepDiveQuestions)
        ) {
          console.log(
            `[🎯 Step 155] Setting deep-dive questions: ${analysisResult.dynamicDeepDiveQuestions.length} (chatId=${analysisGroupChatId})`,
          );
          setCurrentDeepDiveQuestions(analysisResult.dynamicDeepDiveQuestions);
          setHasNoSearchResults(false);
        } else if (analysisResult.hasNoSearchResults === true) {
          console.log(
            "[🎯 Step 155] No search results flag - disabling hand icon",
          );
          setHasNoSearchResults(true);
          setCurrentDeepDiveQuestions(null);
        }
      }
    }
  }, [messages]);

  // 🏠 Step 123: Smart Initialization - 기존 세션이 있으면 CHAT 모드로 자동 전환
  // 새로고침이나 직접 링크 진입 시 대화 컨텍스트 유지
  const hasInitializedViewModeRef = useRef(false);
  useEffect(() => {
    // 한 번만 실행
    if (hasInitializedViewModeRef.current) return;
    // 메시지 로드 중이면 대기
    if (isMessagesLoading) return;
    // 이미 CHAT 모드면 스킵
    if (viewMode === "CHAT") return;

    // 메시지가 있으면 기존 세션 → CHAT 모드로 초기화
    if (messages && messages.length > 0) {
      console.log(
        "[🏠 Step 123] Existing session detected, switching to CHAT mode",
      );
      setViewMode("CHAT");
      hasInitializedViewModeRef.current = true;
    } else {
      // 메시지가 없으면 HOME 모드 유지
      hasInitializedViewModeRef.current = true;
    }
  }, [messages, isMessagesLoading, viewMode]);

  // 🎬 Step 44: 순차 메시지 표시 로직 (메신저 스타일)
  // 새 메시지가 여러 개 도착하면 1.5~2초 간격으로 하나씩 표시
  const queuedIdsRef = useRef<Set<number>>(new Set()); // 🔧 Fix: 이미 큐에 추가된 ID 추적
  const lastMessageIdsRef = useRef<string>(""); // 🔧 Fix3: 전체 메시지 ID 시그니처 추적

  useEffect(() => {
    // 🏠 Step 123: HOME 모드일 때는 displayedMessages 업데이트 차단
    // 백그라운드에서 메시지가 들어와도 UI가 변경되지 않음
    if (viewModeRef.current === "HOME") {
      // console.log('[🏠 Step 123] viewMode=HOME, skipping message display update');
      return;
    }

    // 🎬 V119.2: Scene 재생성 중에는 서버 메시지 동기화 차단
    // regenerationStartIndexRef가 설정되어 있으면 재생성 진행 중
    // 이 상태에서 useQuery refetch가 발생해도 삭제된 메시지가 다시 표시되지 않음
    if (regenerationStartIndexRef.current !== null) {
      console.log(
        "[🎬 V119.2] Scene regeneration in progress, skipping server message sync",
      );
      return;
    }

    // 🛡️ Step 126: 현재 세션 시작 시간 이후의 메시지만 처리
    // (queryFn에서도 필터링하지만, 여기서 이중 체크)
    const currentSessionStart = sessionStartTimeRef.current;
    const sessionFilteredMessages = messages.filter((msg) => {
      if (!msg.createdAt) return true; // createdAt이 없으면 새 메시지로 간주
      const msgTime = new Date(msg.createdAt).getTime();
      return isNaN(msgTime) || msgTime >= currentSessionStart - 1000;
    });

    // 🔧 Fix3: 메시지 ID 시그니처로 변경 감지 (방 전환, 삭제, 클리어 모두 처리)
    const currentIdsSignature = sessionFilteredMessages
      .map((m) => m.id)
      .join(",");
    const prevIdsSignature = lastMessageIdsRef.current;

    // 메시지가 비어있으면 UI 클리어
    // 🎬 V160.9: 단, 불러온 팬픽이 있으면 클리어하지 않음
    // loadedDisplayedMessagesLengthRef > 0 이면 라이브러리에서 불러온 콘텐츠가 있는 상태
    if (!sessionFilteredMessages || sessionFilteredMessages.length === 0) {
      const isLibraryLoaded = loadedDisplayedMessagesLengthRef.current > 0;
      if (
        (displayedMessages.length > 0 || messageQueueRef.current.length > 0) &&
        !isLibraryLoaded
      ) {
        console.log(
          `[🎬 Step 44] 메시지 클리어 감지 (session filtered), UI 리셋`,
        );
        setDisplayedMessages([]);
        messageQueueRef.current = [];
        queuedIdsRef.current.clear();
        isProcessingQueueRef.current = false;
        lastDisplayedIdRef.current = 0;
      }
      lastMessageIdsRef.current = "";
      return;
    }

    // 🔧 Fix3: 메시지가 삭제되거나 방이 바뀌면 displayedMessages를 서버 상태와 동기화
    // 시그니처가 변경되고, 새 메시지 중 displayedMessages에 없는 것이 없으면 = 삭제 발생
    const serverIds = new Set(sessionFilteredMessages.map((m) => m.id));
    const displayedIds = new Set(displayedMessages.map((m) => m.id));

    // displayedMessages에 있지만 서버에 없는 메시지 = 삭제됨
    // 🎯 V81.7: 사용자 선택 메시지(senderId='user-selection')는 보존
    // 🎬 V161.7: 음수 ID 메시지(라이브러리 로드)는 삭제 대상에서 제외
    const deletedFromDisplay = displayedMessages.filter(
      (m) =>
        !serverIds.has(m.id) && m.senderId !== "user-selection" && m.id >= 0,
    );

    // 방 전환 감지: 첫 메시지 ID가 완전히 다르면 완전 리셋
    const currentFirstId = sessionFilteredMessages[0]?.id;
    const displayedFirstId = displayedMessages[0]?.id;
    const isRoomSwitch =
      displayedFirstId &&
      currentFirstId &&
      displayedFirstId !== currentFirstId &&
      !serverIds.has(displayedFirstId);

    // 🎬 V161.7: 라이브러리에서 팬픽 로드 시 서버 메시지로 덮어쓰지 않음
    // 로드된 팬픽이 있으면 방 전환 감지를 무시하고 기존 컨텐츠 보존
    const isLibraryLoaded = loadedDisplayedMessagesLengthRef.current > 0;

    // 🎬 V161.7: 음수 ID 메시지가 있으면 로드된 팬픽이 표시 중
    // 이 경우 새 서버 메시지를 추가(append)해야 함
    const hasNegativeIdMessages = displayedMessages.some((m) => m.id < 0);

    if (isRoomSwitch && hasNegativeIdMessages) {
      // 🎬 V161.7: 로드된 팬픽(음수 ID) + 새 서버 메시지(양수 ID) 병합
      // 기존 음수 ID 메시지 보존 + 새 양수 ID 메시지 추가
      console.log(
        `[🎬 V161.7] Fanfic loaded - merging ${sessionFilteredMessages.length} new server messages with existing content`,
      );
      messageQueueRef.current = [];
      queuedIdsRef.current.clear();
      isProcessingQueueRef.current = false;
      lastMessageIdsRef.current = currentIdsSignature;

      // 기존 음수 ID 메시지 유지 + 새 양수 ID 메시지 추가
      const existingNegativeIds = displayedMessages.filter((m) => m.id < 0);
      const newPositiveIds = sessionFilteredMessages.filter((m) => m.id > 0);
      const mergedMessages = [...existingNegativeIds, ...newPositiveIds];

      console.log(
        `[🎬 V161.7] Merged: ${existingNegativeIds.length} library + ${newPositiveIds.length} new = ${mergedMessages.length} total`,
      );
      setDisplayedMessages(mergedMessages);
      lastDisplayedIdRef.current =
        mergedMessages[mergedMessages.length - 1]?.id || 0;
      // 🎬 V162.0: 병합 후 ref 업데이트 - 새 메시지가 잘려나가지 않도록 보호
      loadedDisplayedMessagesLengthRef.current = mergedMessages.length;
      // 🎬 V162.1: 병합 후 저장 버튼 활성화 - 새 콘텐츠가 추가되었음을 표시
      if (newPositiveIds.length > 0) {
        setHasUnsavedChanges(true);
        console.log("[🎬 V162.1] Save button enabled - new content merged");
        // 🎬 V162.3: 기존 watchModeTurns 메타데이터 유지 + 새 턴만 추가
        // 기존 라이브러리 턴의 메타데이터(색상, 위치 등)를 보존하면서 새 콘텐츠 추가
        const existingTurnsCount = watchModeTurns.length;
        const newTurns = newPositiveIds.map((m, idx) => ({
          turnIndex: existingTurnsCount + idx,
          speakerId: m.senderName || m.agentName || "화자",
          speakerLabel: m.senderName || m.agentName || "화자",
          text: m.content,
          rawContent: m.content, // 🛡️ V520.22: 원본 V520 패턴 보존 (공유 시 [이름] "대사" 포맷 유지)
          linkedReceiptIds: undefined,
          references: undefined,
          speakerPosition: m.position as "left" | "right" | undefined,
          sceneGenre:
            activeScenarioGenreRef.current ||
            normalizeGenreFE(selectedGenre) ||
            undefined, // 📖 V520.17: ref 우선 (Scene 전환 후에도 유지)
        }));
        setWatchModeTurns((prev) => [...prev, ...newTurns]);
        console.log(
          `[🎬 V162.3] watchModeTurns extended: ${existingTurnsCount} existing + ${newTurns.length} new = ${existingTurnsCount + newTurns.length} total`,
        );
      }
      return;
    } else if (isRoomSwitch && isLibraryLoaded && !hasNegativeIdMessages) {
      // 🎬 V161.7: 라이브러리 로드 상태에서는 서버 메시지 무시
      console.log(
        `[🎬 V161.7] Library content protected - ignoring server room switch (loaded: ${loadedDisplayedMessagesLengthRef.current} messages)`,
      );
      return;
    } else if (isRoomSwitch && !isLibraryLoaded && !hasNegativeIdMessages) {
      console.log(
        `[🎬 Step 44] 방 전환 감지: ${displayedFirstId} → ${currentFirstId}, 완전 리셋`,
      );
      // 🎬 V161.4: 방 전환 시 새 메시지를 동기적으로 즉시 표시
      // setTimeout 없이 바로 setDisplayedMessages 호출 (세션 가드 불필요)
      messageQueueRef.current = [];
      queuedIdsRef.current.clear();
      isProcessingQueueRef.current = false;
      lastDisplayedIdRef.current =
        sessionFilteredMessages[sessionFilteredMessages.length - 1]?.id || 0;
      lastMessageIdsRef.current = currentIdsSignature;
      // 🎬 V160.9: 방 전환 시 라이브러리 로드 상태 클리어
      loadedDisplayedMessagesLengthRef.current = 0;
      // 🎬 V161.4: 새 채팅방의 메시지를 동기적으로 표시
      console.log(
        `[🎬 V161.4] 방 전환 후 새 메시지 ${sessionFilteredMessages.length}개 즉시 표시`,
      );
      setDisplayedMessages(sessionFilteredMessages);
      return;
    }

    // 삭제된 메시지가 있으면 displayedMessages에서 제거
    // 🎯 V81.7: 사용자 선택 메시지(senderId='user-selection')는 보존
    // 🎬 V161.7: 음수 ID 메시지(라이브러리 로드)도 보존
    if (deletedFromDisplay.length > 0) {
      console.log(
        `[🎬 Step 44] ${deletedFromDisplay.length}개 메시지 삭제 감지, UI 동기화`,
      );
      setDisplayedMessages((prev) =>
        prev.filter(
          (m) =>
            serverIds.has(m.id) || m.senderId === "user-selection" || m.id < 0, // 🎬 V161.7: 음수 ID = 라이브러리 로드된 메시지 보존
        ),
      );
      deletedFromDisplay.forEach((m) => queuedIdsRef.current.delete(m.id));
    }

    // 🔧 Fix: 큐에서 서버에 없는 메시지 필터링 + queuedIdsRef에서도 제거
    const queuedButDeleted = messageQueueRef.current.filter(
      (m) => !serverIds.has(m.id),
    );
    if (queuedButDeleted.length > 0) {
      console.log(
        `[🎬 Step 44] 큐에서 ${queuedButDeleted.length}개 삭제된 메시지 제거`,
      );
      messageQueueRef.current = messageQueueRef.current.filter((m) =>
        serverIds.has(m.id),
      );
      queuedButDeleted.forEach((m) => queuedIdsRef.current.delete(m.id));
    }

    lastMessageIdsRef.current = currentIdsSignature;

    // 🔧 Fix4: displayedIds를 삭제 동기화 후 다시 계산 (레이스 컨디션 방지)
    // 이렇게 해야 삭제 후 다시 나타난 메시지를 올바르게 처리
    // 🎯 V81.7: 사용자 선택 메시지도 포함
    const updatedDisplayedIds = new Set(
      displayedMessages
        .filter((m) => serverIds.has(m.id) || m.senderId === "user-selection")
        .map((m) => m.id),
    );

    // 🔧 Fix: 이미 표시됐거나 큐에 있는 메시지는 제외
    const newMessages = sessionFilteredMessages.filter(
      (m) => !updatedDisplayedIds.has(m.id) && !queuedIdsRef.current.has(m.id),
    );

    if (newMessages.length === 0) return;

    // 🎬 V160.9: 새 서버 메시지 도착 시 라이브러리 로드 상태 클리어
    // 라이브 세션이 시작되면 라이브러리 보호 해제
    if (loadedDisplayedMessagesLengthRef.current > 0) {
      console.log(
        "[🎬 V160.9] New server messages arrived, clearing library load flag",
      );
      loadedDisplayedMessagesLengthRef.current = 0;
    }

    console.log(
      `[🎬 Step 44] 새 메시지 ${newMessages.length}개 발견, 큐에 추가`,
    );

    // 🔍 V520.6 DEBUG: Raw AI 응답 데이터 로깅 (파싱 전 원본)
    newMessages.forEach((msg, idx) => {
      console.log(
        `[🔍 RAW_AI_DATA #${idx + 1}] agentName="${msg.agentName || ""}", content:`,
        msg.content,
      );
    });

    // 새 메시지 ID 기록
    newMessages.forEach((m) => queuedIdsRef.current.add(m.id));

    // 🔧 Fix5: 서버 순서 유지 - 전체 큐를 서버(sessionFilteredMessages) 순서대로 재정렬
    // 일시 삭제 후 복원된 메시지도 올바른 위치에 삽입됨
    const serverOrderMap = new Map(
      sessionFilteredMessages.map((m, idx) => [m.id, idx]),
    );
    const combinedQueue = [...messageQueueRef.current, ...newMessages];
    const sortedQueue = combinedQueue.sort((a, b) => {
      const aIdx = serverOrderMap.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const bIdx = serverOrderMap.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return aIdx - bIdx;
    });
    messageQueueRef.current = sortedQueue;

    // 🔧 Step 44 Fix: 초기 로드시 모든 메시지 즉시 표시, 새 메시지만 순차 표시
    // 페이지 로드 시 이미 DB에 있던 메시지는 바로 표시하고
    // 이후 새로 추가되는 메시지만 순차적으로 표시
    const isInitialLoad =
      displayedMessages.length === 0 && newMessages.length > 1;

    if (isInitialLoad) {
      // 초기 로드: 캐시된 메시지 - 3초 인디케이터 후 표시
      console.log(
        `[🎬 Step 44] 초기 로드: ${newMessages.length}개 메시지 - 3초 인디케이터 표시 후 로드`,
      );
      setIsWaitingForResponse(true);
      isWaitingForResponseRef.current = true;
      setTimeout(() => {
        setDisplayedMessages(sessionFilteredMessages);
        messageQueueRef.current = [];
        newMessages.forEach((m) => queuedIdsRef.current.delete(m.id));
        isProcessingQueueRef.current = false;
        setIsWaitingForResponse(false);
        isWaitingForResponseRef.current = false;
        console.log(
          `[🎬 Step 44] 초기 로드 완료: ${sessionFilteredMessages.length}개 메시지 표시`,
        );
      }, 3000);
    } else {
      // 새 메시지 도착: 순차 표시
      const processNext = () => {
        if (messageQueueRef.current.length === 0) {
          isProcessingQueueRef.current = false;
          return;
        }

        const nextMessage = messageQueueRef.current.shift()!;
        const isUserMessage =
          !nextMessage.agentId && (nextMessage.senderId || nextMessage.sender);

        // 메시지 추가 (sources 보존)
        setDisplayedMessages((prev) => {
          if (prev.some((m) => m.id === nextMessage.id)) return prev;
          lastDisplayedIdRef.current = nextMessage.id;
          return [...prev, nextMessage];
        });

        queuedIdsRef.current.delete(nextMessage.id);
        console.log(
          `[🎬 Step 44] 메시지 표시: ID=${nextMessage.id}, sources=${!!nextMessage.sources}`,
        );

        if (messageQueueRef.current.length > 0) {
          const delay = isUserMessage ? 500 : 1500; // 새 메시지는 빠르게
          setTimeout(processNext, delay);
        } else {
          isProcessingQueueRef.current = false;
        }
      };

      if (!isProcessingQueueRef.current && messageQueueRef.current.length > 0) {
        isProcessingQueueRef.current = true;
        processNext();
      }
    }
  }, [messages]);

  // 🎭 Perspectives fetch 함수
  const fetchPerspectives = async (
    topic: string,
    question: string,
    messageId: number,
  ) => {
    console.log(
      `[🎭 FETCH START] Fetching perspectives for message ${messageId}`,
    );
    setLoadingPerspectives(true);

    // 🛑 Step 86: 병렬 요청 지원 AbortController
    const controller = registerAbortController();

    // 🕐 타임아웃 180초로 설정 (Step 10 Texturing + 심층 검색 + 분석 시간 고려)
    const timeoutId = setTimeout(() => controller.abort(), 180000);

    try {
      // 🎬 시나리오 작가 모드: 메인 답변(originalAnswer) 찾기
      const message = messages.find((m) => m.id === messageId);
      const originalAnswer = message?.content || "";
      const agentName = message?.agent?.name || ""; // ✅ 답변 작성 agent 이름 추출

      const response = await fetch("/api/search/perspectives", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${guestToken}`,
          Origin: window.location.origin,
        },
        body: JSON.stringify({
          topic,
          question,
          messageId, // ✅ 답변 메시지의 sources 재사용
          originalAnswer, // 🎬 시나리오 작가 모드: 대사 생성을 위한 메인 답변
          agentName, // ✅ Dynamic Title Recognition용 agent 이름
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) throw new Error("Failed to fetch perspectives");

      const data: PerspectiveData = await response.json();

      // ✅ 에러 처리: success: false 응답
      if (!data.success) {
        console.error(
          `[❌ PERSPECTIVES] ${data.errorCode || "UNKNOWN"}:`,
          data.message,
        );

        // 🛑 실패한 메시지 ID 추적하여 무한 루프 방지 (불변 배열)
        setFailedPerspectiveIds((prev) =>
          prev.includes(messageId) ? prev : [...prev, messageId],
        );

        toast({
          variant: "destructive",
          title: "관점 분석 실패",
          description: data.message || "관점을 찾을 수 없습니다.",
        });
        return;
      }

      // ✅ 빈 배열 체크
      if (!data.perspectives || data.perspectives.length === 0) {
        console.warn(
          `[⚠️ PERSPECTIVES] No perspectives for message ${messageId}`,
        );

        // 🛑 빈 배열도 실패로 추적 (불변 배열)
        setFailedPerspectiveIds((prev) =>
          prev.includes(messageId) ? prev : [...prev, messageId],
        );

        toast({
          title: "관점 없음",
          description: "이 주제에서 다양한 관점을 찾을 수 없었습니다.",
        });
        return;
      }

      console.log(
        `[🎭 PERSPECTIVES] Fetched ${data.perspectives.length} perspectives for message ${messageId} (reused: ${data.sourcesReused || false})`,
        data,
      );

      // ✅ 성공 시 실패 목록에서 제거 (일시적 오류 복구)
      setFailedPerspectiveIds((prev) => prev.filter((id) => id !== messageId));

      setPerspectivesByMessage((prev) => {
        const updated = {
          ...prev,
          [messageId]: data.perspectives,
        };

        // ✅ 첫 번째 persona를 자동 선택하여 즉시 표시
        if (data.perspectives.length > 0) {
          setCurrentPerspective((prevPerspective) => ({
            ...prevPerspective,
            [messageId]: data.perspectives[0],
          }));
          console.log(
            `[🎭 AUTO-SELECT] Selected first persona: ${data.perspectives[0].name} for message ${messageId}`,
          );
        }

        return updated;
      });

      // 📊 perspectiveAvailability 저장 (카테고리별 데이터 유무)
      if (data.perspectiveAvailability) {
        setPerspectiveAvailabilityByMessage((prev) => ({
          ...prev,
          [messageId]: data.perspectiveAvailability!,
        }));
        console.log(
          `[📊 PERSPECTIVE AVAILABILITY] Stored for message ${messageId}:`,
          data.perspectiveAvailability,
        );
      }
    } catch (error: any) {
      clearTimeout(timeoutId);

      // 🛑 Step 86: AbortError는 무시 (사용자가 네비게이션으로 취소한 경우)
      if (error?.name === "AbortError") {
        console.log(
          "[🛑 ABORTED] fetchPerspectives cancelled by user navigation",
        );
        return;
      }

      console.error("[🎭 ERROR] Failed to fetch perspectives:", error);

      // 🛑 컴포넌트 언마운트 후에는 상태 업데이트 하지 않음
      if (!isComponentMountedRef.current) return;

      // 🛑 네트워크 오류도 실패로 추적 (불변 배열)
      setFailedPerspectiveIds((prev) =>
        prev.includes(messageId) ? prev : [...prev, messageId],
      );

      toast({
        variant: "destructive",
        title: "네트워크 오류",
        description:
          "관점을 불러오는 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
      });
    } finally {
      unregisterAbortController(controller);
      if (isComponentMountedRef.current) {
        setLoadingPerspectives(false);
      }
    }
  };

  // 🗣️ Generate perspective reply (1인칭 토론 답변)

  // 🎭 자동 perspectives 로드 (첫 번째 에이전트 답변에 대해)
  useEffect(() => {
    // console.log('[🎭 PERSPECTIVES DEBUG]', {
    //   embedCode,
    //   messagesLength: messages.length,
    //   messages: messages.map(m => ({ id: m.id, agentId: m.agentId, content: m.content?.substring(0, 30) })),
    //   perspectivesByMessage,
    //   loadingPerspectives
    // });

    // 📚 Debug: Check sources in messages here (주석 처리 - 과도한 로그)
    // const msgsWithSources = messages.filter(m => m.sources);
    // if (msgsWithSources.length > 0) {
    //   console.log(`[📚 SOURCES EFFECT] Found ${msgsWithSources.length} messages with sources:`);
    //   msgsWithSources.forEach(m => {
    //     console.log(`  - Message ${m.id}: sources=`, m.sources);
    //   });
    // } else if (messages.length > 0) {
    //   console.log(`[📚 SOURCES EFFECT] No sources found in ${messages.length} messages`);
    // }

    if (!embedCode || messages.length === 0) {
      // console.log('[🎭 SKIP] No embedCode or messages');
      return;
    }

    // 마지막 2개 메시지 확인 (사용자 질문 + 에이전트 답변)
    if (messages.length >= 2) {
      const lastMsg = messages[messages.length - 1];
      const prevMsg = messages[messages.length - 2];

      // ✅ 빈 배열 체크 수정
      const currentPerspectives = lastMsg.id
        ? perspectivesByMessage[lastMsg.id]
        : undefined;
      const hasPerspectives =
        currentPerspectives && currentPerspectives.length > 0;

      // 🛑 이미 실패한 메시지는 재시도하지 않음
      const hasFailed = lastMsg.id && failedPerspectiveIds.includes(lastMsg.id);

      console.log("[🎭 CHECK]", {
        lastMsgId: lastMsg.id,
        lastMsgAgentId: lastMsg.agentId,
        prevMsgAgentId: prevMsg.agentId,
        hasPerspectives,
        perspectivesCount: currentPerspectives?.length || 0,
        isLoading: loadingPerspectives,
        hasFailed, // ✅ 실패 여부 추가
      });

      // 에이전트 메시지이고, 이전 메시지가 사용자 메시지이며, 아직 perspectives가 없고, 실패하지 않은 경우
      if (
        lastMsg.agentId &&
        !prevMsg.agentId && // 이전 메시지가 사용자 메시지 (agentId 없음)
        lastMsg.id &&
        !hasPerspectives && // ✅ 빈 배열 체크 수정
        !loadingPerspectives &&
        !hasFailed // 🛑 실패한 메시지 제외
      ) {
        // 질문 내용에서 topic 추출 (간단하게 처음 50자 사용)
        const question = prevMsg.content;
        const topic = question.substring(0, 50).replace(/\?/g, "").trim();

        console.log(
          `[🎭 AUTO FETCH] Fetching perspectives for message ${lastMsg.id}`,
        );
        fetchPerspectives(topic, question, lastMsg.id);
      }
    }
  }, [
    messages,
    embedCode,
    perspectivesByMessage,
    loadingPerspectives,
    failedPerspectiveIds,
  ]);

  const { data: trendingTopics = [] } = useQuery<TrendingTopic[]>({
    queryKey: [`/api/embed/${embedCode}/trending`],
    enabled: !!guestToken,
    queryFn: async () => {
      const response = await fetch(`/api/embed/${embedCode}/trending`, {
        headers: {
          Authorization: `Bearer ${guestToken}`,
          Origin: window.location.origin,
        },
      });
      if (!response.ok) throw new Error("Failed to fetch trending topics");
      return response.json();
    },
  });

  // 🌍 국가/언어 변경 핸들러 - i18next 연동
  const handleCountryChange = (country: CountryCode) => {
    setSelectedCountry(country);
    localStorage.setItem("summon_country", country);

    // 🌐 i18next 언어 변경 (localStorage 자동 저장)
    const langCode = COUNTRY_CONFIGS[country].languageCode;
    i18n.changeLanguage(langCode);
    localStorage.setItem("i18nextLng", langCode);

    // Invalidate all news queries to force refetch with new country
    queryClient.invalidateQueries({ queryKey: ["/api/news"] });
    queryClient.invalidateQueries({ queryKey: ["/api/news/category"] });
  };

  // 📈 Stock Search 핸들러 (디바운스 검색)
  const handleStockSearchInput = (value: string) => {
    setStockSearchQuery(value);

    if (stockSearchTimeoutRef.current) {
      clearTimeout(stockSearchTimeoutRef.current);
    }

    if (!value.trim()) {
      setStockSearchResults([]);
      setShowStockDropdown(false);
      return;
    }

    stockSearchTimeoutRef.current = setTimeout(async () => {
      setIsSearchingStock(true);
      try {
        const response = await fetch(
          `/api/search-stock?q=${encodeURIComponent(value.trim())}`,
        );
        if (!response.ok) throw new Error("Search failed");

        const data = await response.json();
        setStockSearchResults(data.results || []);
        setShowStockDropdown(true);
      } catch (error) {
        console.error("[StockSearch] Error:", error);
        setStockSearchResults([]);
      } finally {
        setIsSearchingStock(false);
      }
    }, 300);
  };

  // 📈 Stock Search 결과 클릭 핸들러
  const handleStockResultClick = async (symbol: string, shortname: string) => {
    // 🔄 Step 205: 기존 대화가 있으면 세션 초기화 후 대기
    if (displayedMessages.length > 0) {
      console.log(
        "[🔄 Step 205] Stock search click with existing messages - resetting session",
      );
      await resetSessionForNewQuestion();
    }

    setShowStockDropdown(false);
    setStockSearchQuery("");
    setSearchedTicker(symbol);
    setSearchedCompanyName(shortname);
    setCurrentNewsForBetting(null);

    // 주식 시세 데이터 불러오기
    try {
      const response = await fetch(`/api/stock/quote?ticker=${symbol}`);
      const data = await response.json();
      if (data.success && data.data) {
        setStockQuoteData({
          ticker: symbol,
          currentPrice: data.data.currentPrice,
          changePercent: data.data.changePercent || 0,
          companyName: shortname,
        });
        console.log(
          `[Stock Quote] ✅ Fetched ${symbol}: $${data.data.currentPrice}`,
        );
      }
    } catch (error) {
      console.error("[Stock Quote Error]:", error);
    }

    // 대화방 열기: 팔란티어와 유사한 질문 생성
    const question = `${shortname} (${symbol}) 주가 전망은 어떨까요?`;
    setMessageInput(question);
    submitQuestion(question);

    trackAnalyticsEvent("card_click", {
      topic: `Stock Search: ${symbol}`,
      country: countryConfig.name,
      countryCode: countryConfig.code,
    });
  };

  const countryConfig = COUNTRY_CONFIGS[selectedCountry];

  // 🎯 Shadow Provoker v2: Provoker Items 쿼리 (72h TTL, Freshness Bias)
  interface ProvokerItem {
    id: string;
    text: string;
    category: string;
    riskLevel: string;
    badge: string;
    disclaimerShort: string;
    createdAt: string;
  }

  const { data: provokerData } = useQuery<{
    success: boolean;
    items: ProvokerItem[];
  }>({
    queryKey: [
      "/api/provoker/items",
      countryConfig.languageCode,
      selectedCountry,
    ],
    queryFn: async () => {
      const response = await fetch(
        `/api/provoker/items?lang=${countryConfig.languageCode}&region=${selectedCountry}&limit=120`,
      );
      if (!response.ok) throw new Error("Failed to fetch provoker items");
      return response.json();
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: 10 * 60 * 1000,
  });

  // 🎬 V59.0: HOME 세션에서 자동 synthetic POST (Watch Mode 트리거)
  // 조건: HOME + groupChatId 있음 + 새 세션 (10초 이내) + provoker item 있음 + 1회만
  useEffect(() => {
    // 이미 자동 POST 했으면 스킵
    if (hasAutoPostedWatchModeRef.current) return;

    // HOME 모드가 아니면 스킵
    if (viewMode !== "HOME") return;

    // groupChatId가 없으면 스킵 (세션 미생성)
    if (!groupChatId) return;

    // guestToken이 없으면 스킵
    if (!guestToken) return;

    // 🛡️ V59.0: 세션 시작 후 10초 이내에만 synthetic POST 허용 (기존 대화 복귀 방지)
    const sessionAge = Date.now() - sessionStartTimeRef.current;
    if (sessionAge > 10000) {
      console.log(
        `[🎬 WATCH] synthetic POST skipped - session too old (${Math.round(sessionAge / 1000)}s)`,
      );
      return;
    }

    // provoker item이 없으면 스킵
    const provokerItems = provokerData?.items || [];
    if (provokerItems.length === 0) return;

    // 🎬 V59.0: 랜덤 provoker item 선택하여 synthetic POST 실행
    hasAutoPostedWatchModeRef.current = true;
    const randomItem =
      provokerItems[Math.floor(Math.random() * provokerItems.length)];
    const syntheticQuestion = randomItem.text;

    console.log(
      "%c[🎬 WATCH] synthetic POST triggered",
      "color: lime; font-size: 14px; font-weight: bold;",
      `question="${syntheticQuestion.substring(0, 50)}...", groupChatId=${groupChatId}, sessionAge=${Math.round(sessionAge / 1000)}s`,
    );

    // 짧은 지연 후 POST 실행 (세션 완전 초기화 대기)
    setTimeout(async () => {
      try {
        const response = await fetch(`/api/embed/${embedCode}/messages`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${guestToken}`,
            "X-Synthetic-Post": "true",
          },
          body: JSON.stringify({ content: syntheticQuestion }),
        });

        // 🛡️ V62.1 BLOCK E: 409 세션 불일치 시 복구 플로우
        if (response.status === 409) {
          const errorData = await response.json();
          if (
            errorData.code === "EMBED_GROUPCHAT_MISMATCH" ||
            errorData.code === "EMBED_SESSION_MISMATCH"
          ) {
            await handle409SessionMismatch(errorData);
            return;
          }
        }
        if (!response.ok) {
          console.error(
            "[🎬 WATCH] synthetic POST failed:",
            await response.text(),
          );
          return;
        }

        console.log(
          "[🎬 WATCH] synthetic POST success - Watch Mode should start",
        );

        // 메시지 캐시 무효화
        queryClient.invalidateQueries({
          queryKey: ["embed", embedCode, "messages"],
        });
      } catch (error) {
        console.error("[🎬 WATCH] synthetic POST error:", error);
      }
    }, 2000);
  }, [viewMode, groupChatId, guestToken, provokerData, embedCode, queryClient]);

  // Fallback to hot-keywords if provoker DB is empty
  const { data: hotKeywordsData } = useQuery<{
    success: boolean;
    keywords: {
      text: string;
      sourceTier: string;
      risk: string;
      safetyLabel?: string;
      isFallback?: boolean;
    }[];
  }>({
    queryKey: ["/api/news/hot-keywords"],
    queryFn: async () => {
      const response = await fetch("/api/news/hot-keywords?lang=ko");
      if (!response.ok) throw new Error("Failed to fetch hot keywords");
      return response.json();
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: 10 * 60 * 1000,
    enabled: (provokerData?.items?.length || 0) === 0, // Only fetch if no provoker items
  });

  // 📰 Internal DB QUESTIONS category with hierarchical sub-questions
  interface InternalQuestion {
    id: number;
    categoryId: string;
    headline: string;
    subQuestions: string[];
    subQuestionsCount: number;
  }
  const { data: internalQuestionsData } = useQuery<{
    success: boolean;
    questions: InternalQuestion[];
  }>({
    queryKey: ["/api/news-cards/questions"],
    queryFn: async () => {
      const response = await fetch("/api/news-cards/questions");
      if (!response.ok) throw new Error("Failed to fetch internal questions");
      return response.json();
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: 10 * 60 * 1000,
  });

  // Merge: Provoker items first, then hot keywords, then internal DB questions
  const provokerItemsList = provokerData?.items || [];
  const hotKeywordsFallback = hotKeywordsData?.keywords || [];
  const internalQuestionsFallback = internalQuestionsData?.questions || [];

  // Convert to unified format - cascade fallback system
  // 🇺🇸 US: Use ONLY internal DB verdict_question (internalQuestionsFallback)
  // 🇰🇷 KR: Priority: Provoker DB > Hot Keywords > Internal QUESTIONS DB
  const hotKeywords =
    selectedCountry === "us"
      ? internalQuestionsFallback.map((q) => ({
          text: q.headline,
          sourceTier: "verified_cluster" as const,
          risk: "low" as "low" | "medium" | "high",
          safetyLabel: undefined,
          isFallback: false,
          isProvoker: false,
          subQuestions: q.subQuestions,
        }))
      : provokerItemsList.length > 0
        ? provokerItemsList.map((item) => ({
            text: item.text,
            sourceTier: "unverified_buzz" as const,
            risk: item.riskLevel as "low" | "medium" | "high",
            safetyLabel: "UNVERIFIED" as const,
            isFallback: false,
            isProvoker: true,
            subQuestions: undefined as string[] | undefined,
          }))
        : hotKeywordsFallback.length > 0
          ? hotKeywordsFallback.map((kw) => ({
              text: kw.text,
              sourceTier: kw.sourceTier as
                | "verified_cluster"
                | "unverified_buzz",
              risk: kw.risk as "low" | "medium" | "high",
              safetyLabel: kw.safetyLabel as "UNVERIFIED" | undefined,
              isFallback: kw.isFallback,
              isProvoker: false,
              subQuestions: undefined as string[] | undefined,
            }))
          : internalQuestionsFallback.map((q) => ({
              text: q.headline,
              sourceTier: "verified_cluster" as const,
              risk: "low" as "low" | "medium" | "high",
              safetyLabel: undefined,
              isFallback: true,
              isProvoker: false,
              subQuestions: q.subQuestions,
            }));

  const currentHotKeyword = hotKeywords[autoProvokerKeywordIndex];

  // 🎯 Auto-Provoker: 타이핑 애니메이션 로직
  const clearAutoProvokerAnimation = useCallback(() => {
    if (autoProvokerAnimationRef.current) {
      clearTimeout(autoProvokerAnimationRef.current);
      autoProvokerAnimationRef.current = null;
    }
  }, []);

  const isUserTypingInMain = messageInput.length > 0;

  useEffect(() => {
    // HOME 모드가 아니거나, 사용자가 타이핑 중이거나, 키워드가 없으면 애니메이션 중지
    if (viewMode !== "HOME" || isUserTypingInMain || hotKeywords.length === 0) {
      clearAutoProvokerAnimation();
      setAutoProvokerGhostText("");
      setAutoProvokerPhase("waiting");
      return;
    }

    const targetText = currentHotKeyword?.text || "";

    const runAnimation = () => {
      switch (autoProvokerPhase) {
        case "waiting":
          autoProvokerAnimationRef.current = setTimeout(() => {
            setAutoProvokerPhase("typing");
          }, 500);
          break;

        case "typing":
          if (autoProvokerGhostText.length < targetText.length) {
            autoProvokerAnimationRef.current = setTimeout(
              () => {
                setAutoProvokerGhostText(
                  targetText.slice(0, autoProvokerGhostText.length + 1),
                );
              },
              80 + Math.random() * 40,
            );
          } else {
            setAutoProvokerPhase("pausing");
          }
          break;

        case "pausing":
          autoProvokerAnimationRef.current = setTimeout(() => {
            setAutoProvokerPhase("deleting");
          }, 2500);
          break;

        case "deleting":
          if (autoProvokerGhostText.length > 0) {
            autoProvokerAnimationRef.current = setTimeout(() => {
              setAutoProvokerGhostText(autoProvokerGhostText.slice(0, -1));
            }, 40);
          } else {
            setAutoProvokerKeywordIndex(
              (prev) => (prev + 1) % hotKeywords.length,
            );
            setAutoProvokerPhase("waiting");
          }
          break;
      }
    };

    runAnimation();

    return () => clearAutoProvokerAnimation();
  }, [
    autoProvokerPhase,
    autoProvokerGhostText,
    currentHotKeyword,
    isUserTypingInMain,
    viewMode,
    hotKeywords,
    clearAutoProvokerAnimation,
  ]);

  // 🎯 Auto-Provoker: 손든 버튼 클릭 핸들러
  const handleHandButtonClick = () => {
    if (!currentHotKeyword || hotKeywords.length === 0) return;

    // 🔍 디버그: currentHotKeyword 확인
    console.log("[🎯 Hierarchical DEBUG] currentHotKeyword:", {
      text: currentHotKeyword.text?.substring(0, 50),
      hasSubQuestions: !!currentHotKeyword.subQuestions,
      subQuestionsLength: currentHotKeyword.subQuestions?.length || 0,
      embedCode,
    });

    setIsHandAnimating(true);
    setTimeout(() => setIsHandAnimating(false), 300);

    clearAutoProvokerAnimation();
    setAutoProvokerGhostText("");
    setAutoProvokerPhase("waiting");

    setMessageInput(currentHotKeyword.text);
    setShowUnverifiedBadge(
      currentHotKeyword.safetyLabel === "UNVERIFIED" ||
        currentHotKeyword.isFallback === true,
    );

    // 🎯 계층형 질문: subQuestions가 있으면 sessionStorage에 저장 + state/ref 업데이트
    if (
      currentHotKeyword.subQuestions &&
      currentHotKeyword.subQuestions.length > 0
    ) {
      sessionStorage.setItem(
        `summon_hierarchical_questions_${embedCode}`,
        JSON.stringify({
          parentQuestion: currentHotKeyword.text,
          subQuestions: currentHotKeyword.subQuestions,
          savedAt: Date.now(),
        }),
      );
      console.log(
        "[🎯 Hierarchical] Saved subQuestions for parent:",
        currentHotKeyword.text,
        currentHotKeyword.subQuestions.length,
        "items",
      );
      // 🎯 바로 setCurrentSuggestedQuestions에도 설정 + ref 업데이트 (SSE 무시용)
      setCurrentSuggestedQuestions(currentHotKeyword.subQuestions);
      setHierarchicalQuestionsActive(true);
      hierarchicalQuestionsActiveRef.current = true;
      suggestedQuestionsReceivedAtRef.current = Date.now();
    } else {
      // 계층형 질문이 아닌 경우 기존 저장 데이터 제거
      sessionStorage.removeItem(`summon_hierarchical_questions_${embedCode}`);
      setHierarchicalQuestionsActive(false);
      hierarchicalQuestionsActiveRef.current = false;
      console.log("[🎯 Hierarchical DEBUG] No subQuestions found");
    }

    // 다음 클릭을 위해 인덱스를 다음 키워드로 이동
    setAutoProvokerKeywordIndex((prev) => (prev + 1) % hotKeywords.length);

    mainInputRef.current?.focus();
  };

  // 🌐 DB 기반 번역 로드 (Step 89)
  const { data: translationsData } = useQuery<{
    success: boolean;
    translations: Record<string, string>;
  }>({
    queryKey: ["/api/translations", countryConfig.languageCode],
    queryFn: async () => {
      const response = await fetch(
        `/api/translations/${countryConfig.languageCode}`,
      );
      if (!response.ok) throw new Error("Failed to fetch translations");
      return response.json();
    },
    staleTime: 5 * 60 * 1000, // 5분 캐싱
  });

  // fallback 번역 (DB 로드 전 또는 실패 시)
  const fallbackTranslations: Record<string, string> = {
    tagline: "Explore perspectives and insights. AI Research Assistant",
    placeholder: "Enter a debate topic...",
    followUpPlaceholder: "👈 Tap for insights",
    send: "Send",
    home: "Home",
    share: "Share",
    liveTopics: "Live Topics",
    insight: "INSIGHT",
    recommended: "Recommended",
    disclaimer:
      "This is an AI tool that generates perspectives based on public news. Generated conversations may differ from actual facts and have no legal effect.",
    aiInference: "AI Inference",
    sources: "Sources",
    loading: "Loading...",
    selectCountry: "Select Country",
    loadingMessage: "Collecting data... Generating perspective simulation",
    generating: "Generating...",
    shareCopied: "Share link copied to clipboard.",
    errorGenerating: "Error generating AI response. Please try again.",
    otherPerspectives:
      "Want to hear other perspectives? Click on a person below.",
    locale: "en-US",
    todaysRecommendedBetting: "Today's Featured Bet",
    recommendedBetting: "Featured Bet",
    bettingCompleted: "Bet Placed",
    completed: "Done",
    predictStockPrice: "📈 주가 예측하기",
  };

  const getUITranslation = (key: string): string => {
    return (
      translationsData?.translations?.[key] || fallbackTranslations[key] || key
    );
  };

  // 📰 Legacy Google News 쿼리 (fallback용)
  const { data: newsData, isLoading: isNewsLoading } = useQuery<NewsResponse>({
    queryKey: ["/api/news", selectedCountry],
    queryFn: async () => {
      const { hl, gl, ceid } = countryConfig.googleNewsParams;
      const response = await fetch(`/api/news?hl=${hl}&gl=${gl}&ceid=${ceid}`);
      if (!response.ok) throw new Error("Failed to fetch news");
      return response.json();
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: 10 * 60 * 1000,
    enabled: false, // Disabled - using category-based API
  });

  // 📰 NEW: Internal DB-based news query
  interface InternalNewsCard {
    id: number;
    categoryName: string; // DB column name is category_name
    categoryId: string;
    headline: string;
    summary: string | null; // 🔧 Step 206: hookLine → summary (DB 필드명과 일치)
    proHeadline: string | null;
    proDescription: string | null;
    conHeadline: string | null;
    conDescription: string | null;
    communityComments: string[];
    discussionQuestions: string[];
    subQuestions: string[]; // 🎯 계층형 질문: DB 하위 질문 배열
    sources: Array<{ name: string; url: string }>; // Parser outputs { name, url }
    createdAt: string;
  }

  interface InternalNewsResponse {
    success: boolean;
    cards: InternalNewsCard[];
    count: number; // API returns 'count' not 'total'
  }

  const {
    data: internalNewsData,
    isLoading: isInternalNewsLoading,
    error: internalNewsError,
    refetch: refetchInternalNews,
  } = useQuery<InternalNewsResponse>({
    queryKey: ["/api/news-cards/public", selectedNewsSection],
    queryFn: async () => {
      const response = await fetch(
        `/api/news-cards/public?category=${selectedNewsSection}`,
      );
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error("[News Cards] Load failed:", errorData);
        throw new Error(errorData.hint || "Failed to fetch internal news");
      }
      return response.json();
    },
    staleTime: 5 * 60 * 1000, // 5분 캐싱
    refetchInterval: 10 * 60 * 1000, // 10분마다 새로고침
    retry: 2, // 2회 재시도
    retryDelay: 1000,
  });

  // 📰 Transform internal news cards to NewsItem format for compatibility
  const currentSectionNews: NewsItem[] = (internalNewsData?.cards || []).map(
    (card, index) => ({
      id: `internal-${card.id}`,
      title: card.headline,
      verdictQuestion: card.discussionQuestions?.[0] || card.headline,
      link: card.sources?.[0]?.url || "",
      pubDate: card.createdAt,
      source: card.sources?.[0]?.name || "Internal", // Use 'name' not 'title'
      description: card.summary || "", // 🔧 Step 206: hookLine → summary (News_Summary 필드 사용)
      section: card.categoryName, // Use categoryName from DB
      category: card.categoryName, // Use categoryName from DB
      categoryId: card.categoryId,
      // Extended fields for debate display
      sideA: card.proHeadline || undefined,
      sideB: card.conHeadline || undefined,
      briefingA: card.proDescription || undefined,
      briefingB: card.conDescription || undefined,
      titleType: "conflict" as const,
      // 🎯 계층형 질문: DB 하위 질문 포함
      subQuestions: card.subQuestions || [],
    }),
  );

  const isEmptyCategory =
    !internalNewsData?.cards?.length && !internalNewsError;
  const hasLoadError = !!internalNewsError;
  const emptyMessage =
    "현재 이 카테고리에 뉴스가 없습니다. (No news in this category)";
  const errorMessage =
    "데이터를 불러오는 데 실패했습니다. (Failed to load data)";

  const disambiguateMutation = useMutation({
    mutationFn: async (characterName: string) => {
      // 🛡️ Step 126: 요청 시작 시점의 epoch 캡처
      const startEpoch = sessionEpochRef.current;
      const startSessionId = chatSessionIdRef.current;

      const response = await fetch(`/api/embed/${embedCode}/disambiguate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${guestToken}`,
          Origin: window.location.origin,
        },
        body: JSON.stringify({ characterName }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to search character");
      }
      const serverData = await response.json();
      return {
        ...serverData,
        _clientEpoch: startEpoch,
        _clientSessionId: startSessionId,
      };
    },
    retry: false,
    onSuccess: (data: {
      status: "unique" | "needsSelection";
      candidates: Candidate[];
      _clientEpoch: number;
      _clientSessionId: string;
    }) => {
      // 🛡️ Step 126: Epoch Guard - 세션이 바뀌었으면 응답 폐기
      if (
        data._clientEpoch !== sessionEpochRef.current ||
        data._clientSessionId !== chatSessionIdRef.current
      ) {
        console.log(
          `[🛡️ Step 126] disambiguateMutation response discarded - epoch mismatch`,
        );
        return;
      }
      if (data.status === "unique" && data.candidates.length > 0) {
        if (!confirmCharacterMutation.isPending) {
          confirmCharacterMutation.mutate(data.candidates[0]);
        }
      } else if (
        data.status === "needsSelection" &&
        data.candidates.length > 0
      ) {
        setCandidatesList(data.candidates);
        setShowCandidatesDialog(true);
      } else {
        pendingQuestionRef.current = null;
        toast({
          title: "인물을 찾을 수 없습니다",
          description: "다른 이름을 시도해 주세요.",
        });
      }
    },
    onError: (error: any) => {
      // 에러 발생 시 pendingQuestion 초기화
      pendingQuestionRef.current = null;
      toast({
        title: "오류",
        description: error.message || "인물 검색에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const detailedSearchMutation = useMutation({
    mutationFn: async (params: {
      characterName: string;
      occupation?: string;
      affiliation?: string;
      activePeriod?: string;
    }) => {
      const response = await fetch(`/api/embed/${embedCode}/detailed-search`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${guestToken}`,
          Origin: window.location.origin,
        },
        body: JSON.stringify(params),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to search character details");
      }
      return response.json();
    },
    retry: false,
    onSuccess: (data: {
      status: "matched" | "new";
      profile: any;
      dbCandidates: any[];
    }) => {
      // 초기화
      setShowDetailedSearch(false);
      setOccupation("");
      setAffiliation("");
      setActivePeriod("");

      // matched든 new든 모두 confirmCharacterMutation 호출
      // 백엔드에서 중복 체크 후 기존 agent 재사용 or 신규 생성
      if (data.status === "matched") {
        toast({
          title: "기존 NODE 발견",
          description: `${data.profile.fullName} NODE가 이미 존재합니다. 해당 NODE로 전환합니다.`,
        });
      } else {
        toast({
          title: "신규 NODE 확인",
          description: `${data.profile.fullName}에 대한 정보를 찾았습니다. 새 NODE를 소환합니다.`,
        });
      }

      const candidate: Candidate = {
        fullName: data.profile.fullName,
        primaryDescriptor: data.profile.primaryDescriptor,
        notability: 10,
        confidence: data.profile.confidence || 1.0,
        isUnique: true,
      };

      confirmCharacterMutation.mutate(candidate);
    },
    onError: (error: any) => {
      toast({
        title: "오류",
        description: error.message || "상세 검색에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const confirmCharacterMutation = useMutation({
    mutationFn: async (candidate: Candidate) => {
      // 🛡️ Step 126: 요청 시작 시점의 epoch 캡처
      const startEpoch = sessionEpochRef.current;
      const startSessionId = chatSessionIdRef.current;

      const response = await fetch(
        `/api/embed/${embedCode}/confirm-character`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${guestToken}`,
            Origin: window.location.origin,
          },
          body: JSON.stringify({ candidate }),
        },
      );
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to create character");
      }
      const serverData = await response.json();
      return {
        ...serverData,
        _clientEpoch: startEpoch,
        _clientSessionId: startSessionId,
      };
    },
    retry: false,
    onSuccess: async (data: {
      agent: Agent;
      selectedAgentIds?: number[];
      _clientEpoch: number;
      _clientSessionId: string;
    }) => {
      // 🛑 Step 122: "홈으로" 버튼 클릭 후에는 캐시 업데이트 차단
      if (isResettingRef.current) {
        console.log(
          "[🛑 Step 122] confirmCharacterMutation.onSuccess blocked by isResettingRef",
        );
        return;
      }
      // 🛡️ Step 126: Epoch Guard - 세션이 바뀌었으면 응답 폐기
      if (
        data._clientEpoch !== sessionEpochRef.current ||
        data._clientSessionId !== chatSessionIdRef.current
      ) {
        console.log(
          `[🛡️ Step 126] confirmCharacterMutation response discarded - epoch mismatch`,
        );
        return;
      }
      setSelectedAgentId(data.agent.id);

      // selectedAgentIds가 백엔드에서 자동으로 업데이트되지 않은 경우 수동으로 선택
      if (
        !data.selectedAgentIds ||
        !data.selectedAgentIds.includes(data.agent.id)
      ) {
        try {
          await fetch(`/api/embed/${embedCode}/select-agent`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${guestToken}`,
              Origin: window.location.origin,
            },
            body: JSON.stringify({ agentId: data.agent.id }),
          });
        } catch (error) {
          console.error("Failed to auto-select agent:", error);
        }
      }

      await queryClient.invalidateQueries({
        queryKey: [`/api/embed/${embedCode}/agents`],
      });
      await queryClient.refetchQueries({
        queryKey: [`/api/embed/${embedCode}/agents`],
      });
      if (onAgentsUpdate) {
        onAgentsUpdate();
      }
      toast({
        title: "NODE 소환 완료",
        description: `${data.agent.name} NODE가 활성화되었습니다.`,
      });

      // 질문 예시로부터 생성된 경우 자동으로 질문 전송
      // characterName이 일치하는 경우에만 전송 (동시성 버그 방지)
      if (
        pendingQuestionRef.current &&
        data.agent.name === pendingQuestionRef.current.characterName
      ) {
        const questionToSend = pendingQuestionRef.current.question;
        pendingQuestionRef.current = null;

        // 짧은 지연 후 질문 전송 (agent 선택이 완전히 완료되도록)
        setTimeout(() => {
          // 🎯 Step 204 v13 Fix: messagesRef.current로 최신 messages 참조 (stale closure 방지)
          const freshMessages = messagesRef.current;
          const lastMsg = freshMessages[freshMessages.length - 1];
          lastMessageIdWhenSent.current = lastMsg?.id ?? 0;
          console.log(
            `[🔄 LOADING START] Step 28: Stored lastMessageId=${lastMessageIdWhenSent.current}`,
          );

          // 🔧 Fix: mutation 호출 전에 로딩 상태 설정
          setIsWaitingForResponse(true);
          isWaitingForResponseRef.current = true;

          // 🎯 Step 204 v13: 새 질문 전송 시 스크롤 상태 리셋
          userHasScrolledUpRef.current = false;
          firstResponseReceivedRef.current = false;
          responseSessionRef.current = {
            active: true,
            lastSeenMessageId: lastMsg?.id ?? 0,
          };
          isProgrammaticScrollRef.current = false;
          scrollCountDuringLoadingRef.current = 0;

          sendMessageMutation.mutate(questionToSend);
        }, 300);
      }
    },
    onError: (error: any) => {
      pendingQuestionRef.current = null;
      toast({
        title: "오류",
        description: error.message || "NODE 소환에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const sendMessageMutation = useMutation({
    mutationFn: async (content: string) => {
      // 🎬 V59.0: 사용자 입력 시 Watch Mode 중단
      if (watchStateRef.current === "running") {
        stopWatchLoop();
      }

      // 🛡️ Step 126: 요청 시작 시점의 epoch 캡처
      const startEpoch = sessionEpochRef.current;
      const startSessionId = chatSessionIdRef.current;

      // 🛑 Step 86: 병렬 요청 지원 AbortController
      const controller = registerAbortController();

      try {
        const response = await fetch(`/api/embed/${embedCode}/messages`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${guestToken}`,
            Origin: window.location.origin,
          },
          body: JSON.stringify({ content }),
          signal: controller.signal,
        });
        // 🛡️ V62.1 BLOCK E: 409 세션 불일치 시 복구 플로우
        if (response.status === 409) {
          const errorData = await response.json();
          if (
            errorData.code === "EMBED_GROUPCHAT_MISMATCH" ||
            errorData.code === "EMBED_SESSION_MISMATCH"
          ) {
            await handle409SessionMismatch(errorData);
            throw new Error("SESSION_MISMATCH"); // mutation 중단
          }
        }
        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.message || "Failed to send message");
        }
        const serverData = await response.json();
        return {
          ...serverData,
          _clientEpoch: startEpoch,
          _clientSessionId: startSessionId,
        };
      } finally {
        unregisterAbortController(controller);
      }
    },
    retry: false,
    onSuccess: (data) => {
      if (!isComponentMountedRef.current) return; // 🛑 Step 86: 마운트 체크
      // 🛑 Step 122: "홈으로" 버튼 클릭 후에는 캐시 업데이트 차단
      if (isResettingRef.current) {
        console.log(
          "[🛑 Step 122] sendMessageMutation.onSuccess blocked by isResettingRef",
        );
        return;
      }
      // 🛡️ Step 126: Epoch Guard - 세션이 바뀌었으면 응답 폐기
      if (
        data._clientEpoch !== sessionEpochRef.current ||
        data._clientSessionId !== chatSessionIdRef.current
      ) {
        console.log(
          `[🛡️ Step 126] sendMessageMutation response discarded - epoch mismatch`,
        );
        return;
      }
      setMessageInput("");
      queryClient.invalidateQueries({
        queryKey: ["embed", embedCode, "messages", chatSessionIdRef.current],
      });
    },
    onError: (error: any) => {
      // 🛑 Step 86: AbortError는 무시 (사용자가 네비게이션으로 취소한 경우)
      if (error.name === "AbortError") {
        console.log(
          "[🛑 ABORTED] sendMessageMutation cancelled by user navigation",
        );
        return;
      }
      if (!isComponentMountedRef.current) return;
      if (isResettingRef.current) return; // 🛑 Step 122
      setIsWaitingForResponse(false);
      isWaitingForResponseRef.current = false;
      lastMessageIdWhenSent.current = -1;
      toast({
        title: "오류",
        description: error.message || "메시지 전송에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  // 🎬 시나리오 기반 질문 처리 Mutation
  // 🎯 Dual-Track: displayTopic (AI Hook) + searchQuery (Original Title) 분리
  const scenarioMutation = useMutation({
    mutationFn: async ({
      question,
      mainCharacter,
      originalTopic,
      isFollowUp,
      isFromSpeakerChip,
      sourceUrl,
      languageCode,
      selectedCountry,
      displayTopic,
      searchQuery,
      newsCardSnapshot,
      replyTo,
      clientRequestId,
      scenarioContext,
    }: {
      question: string;
      mainCharacter?: string;
      originalTopic?: string | null; // 🎯 Step 58: 첫 질문 (후속 질문 맥락용)
      isFollowUp?: boolean; // 🎯 Step 58: 후속 질문 여부
      isFromSpeakerChip?: boolean; // 🎯 Step 59: 스피커 칩에서 온 질문 여부
      sourceUrl?: string; // 🎯 Step 82: URL 기반 캐싱용 뉴스 원본 URL
      languageCode?: string; // 🌍 Step 89: 국가별 언어 설정
      selectedCountry?: string; // 🌍 V530.5: 서버 언어 결정용 국가 코드
      displayTopic?: string; // 🎯 Dual-Track: AI Hook for UI/Persona
      searchQuery?: string; // 🎯 Dual-Track: Original Title for Search
      newsCardSnapshot?: NewsItem; // 📸 뉴스 카드 스냅샷 (뉴스 업데이트 후에도 원본 컨텍스트 유지)
      // 🎯 Step 19: Threaded Reply - 특정 캐릭터에게 직접 질문
      replyTo?: {
        messageId: number;
        agentName: string;
        agentId?: number;
        content: string;
      };
      clientRequestId?: string; // 🎯 Task 3: 추천 질문 매칭용 요청 ID
      scenarioContext?: {
        time?: string;
        location?: string;
        worldview?: string;
        plot?: string;
        characters?: string[];
        genre?: string;
        coreSituation?: string;
        targetTokens?: number;
        fanficOptions?: FanficOptions;
        visualNarrative?: boolean;
        previousSceneLastContent?: string;
        currentSceneLabel?: string;
        userPersonaInfo?: any;
      }; // 🎬 V520.10: Director Mode Context + visualNarrative flag
    }) => {
      // 🎬 V59.0: 사용자 입력 시 Watch Mode 중단
      if (watchStateRef.current === "running") {
        stopWatchLoop();
      }

      // 🛡️ Step 126: 요청 시작 시점의 epoch 캡처 (늦게 도착하는 응답 폐기용)
      const startEpoch = sessionEpochRef.current;
      const startSessionId = chatSessionIdRef.current;

      // 🛑 Step 86: 병렬 요청 지원 AbortController
      const controller = registerAbortController();

      try {
        const response = await fetch(`/api/embed/${embedCode}/scenario`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${guestToken}`,
            Origin: window.location.origin,
          },
          body: JSON.stringify({
            question,
            mainCharacter,
            originalTopic,
            isFollowUp,
            isFromSpeakerChip,
            sourceUrl,
            languageCode,
            selectedCountry,
            displayTopic,
            searchQuery,
            newsCardSnapshot,
            replyTo,
            clientRequestId,
            scenarioContext,
          }),
          signal: controller.signal,
        });
        // 🛡️ V62.1 BLOCK E: 409 세션 불일치 시 복구 플로우
        if (response.status === 409) {
          const errorData = await response.json();
          if (
            errorData.code === "EMBED_GROUPCHAT_MISMATCH" ||
            errorData.code === "EMBED_SESSION_MISMATCH"
          ) {
            await handle409SessionMismatch(errorData);
            throw new Error("SESSION_MISMATCH"); // mutation 중단
          }
        }
        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.message || "Failed to generate scenario");
        }
        const serverData = await response.json();
        // 🛡️ Step 126: 클라이언트측 epoch 정보를 응답에 추가
        return {
          ...serverData,
          _clientEpoch: startEpoch,
          _clientSessionId: startSessionId,
        };
      } finally {
        unregisterAbortController(controller);
      }
    },
    retry: false,
    onSuccess: (data) => {
      if (!isComponentMountedRef.current) return; // 🛑 Step 86: 마운트 체크
      // 🛑 Step 122: "홈으로" 버튼 클릭 후에는 캐시 업데이트 차단
      if (isResettingRef.current) {
        console.log(
          "[🛑 Step 122] scenarioMutation.onSuccess blocked by isResettingRef",
        );
        return;
      }
      // 🛡️ Step 126: Epoch Guard - 세션이 바뀌었으면 응답 폐기
      if (
        data._clientEpoch !== sessionEpochRef.current ||
        data._clientSessionId !== chatSessionIdRef.current
      ) {
        console.log(
          `[🛡️ Step 126] scenarioMutation response discarded - epoch mismatch (${data._clientEpoch} vs ${sessionEpochRef.current})`,
        );
        return;
      }
      setMessageInput("");
      // 🧠 Step 51 Fix: poolId 저장 (Deep Search용)
      if (data?.poolId) {
        setKnowledgePoolId(data.poolId);
        console.log(`[🧠 Step 51] Knowledge Pool ID 저장: ${data.poolId}`);
      }

      // 🎯 Step 59: 증거 없는 인물 요청 - 소환 거부 처리
      if (data?.declined === true && data?.declinedCharacter) {
        setIsWaitingForResponse(false);
        isWaitingForResponseRef.current = false;
        lastMessageIdWhenSent.current = -1;
        // 인물이 해당 주제에 대해 발언한 기록이 없음
        toast({
          title: "NODE 소환 불가",
          description: `${data.declinedCharacter} NODE는 이 주제에 대한 관련 정보가 없어 소환되지 않았습니다.`,
          variant: "default",
        });
        console.log(
          `[🎯 Step 59] Character "${data.declinedCharacter}" declined - no verified statement`,
        );
        // 메시지 새로고침 (거부 메시지가 브로드캐스트되었을 수 있음)
        queryClient.invalidateQueries({
          queryKey: ["embed", embedCode, "messages", chatSessionIdRef.current],
        });
        return;
      }

      // 🎭 Step 57 + Step 58: 관련 없는 질문 감지 - 몰입감 있는 메시지
      if (
        data?.success === false &&
        data?.errorCode === "NO_PERSPECTIVES_FOUND"
      ) {
        setIsWaitingForResponse(false);
        isWaitingForResponseRef.current = false;
        lastMessageIdWhenSent.current = -1;
        // 🎯 Step 58: 후속 질문 여부에 따라 다른 메시지
        const isFollowUpError = displayedMessages.length > 0;
        toast({
          title: "NODE 소환 불가",
          description: isFollowUpError
            ? "이 후속 질문에 해당하는 NODE를 찾을 수 없습니다. 다른 질문을 시도해주세요."
            : "이 주제에 해당하는 NODE를 찾지 못했습니다. 다른 질문을 시도해주세요.",
          variant: "default",
        });
        console.log(
          "[🎭 Step 58] No perspectives found - immersive message shown",
        );
        return;
      }

      // 🔧 Fix: 로딩은 mutation 호출 전에 설정됨 (여기서 제거)
      queryClient.invalidateQueries({
        queryKey: ["embed", embedCode, "messages", chatSessionIdRef.current],
      });
    },
    onError: (error: any) => {
      // 🛑 Step 86: AbortError는 무시 (사용자가 네비게이션으로 취소한 경우)
      if (error.name === "AbortError") {
        console.log(
          "[🛑 ABORTED] scenarioMutation cancelled by user navigation",
        );
        return;
      }
      if (!isComponentMountedRef.current) return;
      if (isResettingRef.current) return; // 🛑 Step 122

      setIsWaitingForResponse(false);
      isWaitingForResponseRef.current = false;
      lastMessageIdWhenSent.current = -1; // Step 28: 에러 시 리셋 (-1 = 미설정)

      // 🎭 Step 57 + Step 58: 몰입감 있는 에러 메시지
      const errorMessage =
        error.message || "시나리오를 생성하는 중 오류가 발생했습니다.";
      const isNoCharactersError =
        errorMessage.includes("관점") ||
        errorMessage.includes("인물") ||
        errorMessage.includes("perspective") ||
        errorMessage.includes("소환");

      // 특정 인물명 추출 시도 (후속 질문에서 인물명이 있을 경우)
      const characterMatch = errorMessage.match(
        /([가-힣a-zA-Z\s]+)(?:님|씨|대표|교수)?은?\s/,
      );
      const characterName = characterMatch ? characterMatch[1].trim() : null;

      let description: string;
      if (isNoCharactersError && characterName) {
        description = `${characterName} NODE는 이 질문에 대한 관련 정보가 없어 소환되지 않았습니다.`;
      } else if (isNoCharactersError) {
        description =
          "해당 NODE는 이 질문에 대한 관련 정보가 없어 소환되지 않았습니다.";
      } else {
        description = errorMessage;
      }

      toast({
        title: isNoCharactersError ? "NODE 소환 불가" : "시나리오 생성 실패",
        description,
        variant: "destructive",
      });
    },
  });

  // 🎯 V81.6: 자동 티키타카 시스템 상수 및 refs (expandSpeakerMutation보다 먼저 선언)
  const autoDialogueActiveRef = useRef<boolean>(false);
  const autoDialogueTurnCountRef = useRef<number>(0);
  const MAX_AUTO_DIALOGUE_TURNS = 4; // 최대 자동 대화 턴 수
  const triggerAutoDialogueRef = useRef<
    ((lastSpeakerName: string) => Promise<void>) | null
  >(null);

  // 🎭 Step 46: Speaker Chips - 발언자 목록 가져오기
  const fetchSpeakersMutation = useMutation({
    mutationFn: async () => {
      if (!groupChatId) return { speakers: [] };

      const response = await fetch(`/api/verdict/speakers`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${guestToken}`,
          Origin: window.location.origin,
        },
        body: JSON.stringify({
          groupChatId,
          languageCode: COUNTRY_CONFIGS[selectedCountry]?.languageCode || "ko",
        }),
      });
      if (!response.ok) throw new Error("Failed to fetch speakers");
      return response.json();
    },
    onSuccess: (data) => {
      setLoadingSpeakers(false);
      // 🎭 Step 46: Stale-response 가드 - 새 응답 생성 중이면 무시
      // speakersLoadedRef가 false이면 이미 새 질문이 시작되었다는 의미
      if (!speakersLoadedRef.current) {
        console.log(
          "[🎭 Step 46] Stale response - ignoring speakers (new question started)",
        );
        return;
      }
      if (data.speakers && data.speakers.length > 0) {
        // 🎯 Step 225 Fix: OBJECTIVE_SUMMARY 관련 항목 필터링
        const filteredSpeakers = data.speakers.filter(
          (s: RecommendedSpeaker) =>
            !s.name.includes("OBJECTIVE") &&
            !s.name.includes("SUMMARY") &&
            s.name.length >= 2,
        );
        setSpeakerChips(filteredSpeakers);
        console.log(
          `[🎭 Step 46] Loaded ${filteredSpeakers.length} speakers (filtered from ${data.speakers.length})`,
        );
      }
    },
    onError: (error) => {
      setLoadingSpeakers(false);
      console.error("[🎭 Step 46] Failed to fetch speakers:", error);
    },
  });

  // 🎭 Step 46: Speaker Expansion - 인물 추가 발언 생성
  const expandSpeakerMutation = useMutation({
    mutationFn: async (speaker: RecommendedSpeaker) => {
      if (!groupChatId) throw new Error("No group chat ID");

      // 🛑 Step 86: 병렬 요청 지원 AbortController
      const controller = registerAbortController();

      try {
        // 🎭 Step 46 Fix: chat_history를 함께 전송 (백엔드에서 대화 맥락 파악용)
        const chatHistory = displayedMessages.map((msg) => ({
          id: msg.id,
          content: msg.content,
          agentName: msg.agentName || null,
          senderId: msg.senderId || null,
          createdAt: msg.createdAt,
        }));

        const response = await fetch(`/api/verdict/expand-speaker`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${guestToken}`,
            Origin: window.location.origin,
          },
          body: JSON.stringify({
            groupChatId,
            speakerName: speaker.name,
            speakerTitle: speaker.title,
            isExisting: speaker.isExisting,
            chatHistory, // 🎭 대화 히스토리 전송
            poolId: knowledgePoolId, // 🧠 Step 51 Fix: Deep Search용 Pool ID 전달
            question: lastDebateQuestion, // 🧠 Step 51 Fix: Deep Search용 원래 질문 전달
            // 🎯 Step 210: 점진적 활성화용 추가 파라미터
            searchedEvidence: speaker.searchedEvidence,
            useProxyCharacter: speaker.useProxyCharacter,
          }),
          signal: controller.signal,
        });
        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.message || "Failed to expand speaker");
        }
        return response.json();
      } finally {
        unregisterAbortController(controller);
      }
    },
    onSuccess: (data) => {
      if (!isComponentMountedRef.current) return; // 🛑 Step 86: 마운트 체크
      setIsWaitingForResponse(false);
      isWaitingForResponseRef.current = false;
      setExpandingSpeaker(null);

      // 🚫 Step 60 Strict Fact-Check: Handle SUMMON_FAILED
      if (data.status === "SUMMON_FAILED") {
        const failedName = data.name || "해당 NODE";
        // Add system message to chat
        const systemMessage = {
          id: Date.now(),
          content: `🚫 ${failedName} NODE가 소환되지 않았습니다.`,
          createdAt: new Date().toISOString(),
          agentName: "System",
          senderId: null,
          senderName: null,
          groupChatId: groupChatId,
          sources: null,
          debateMode: "system",
        };
        // Add to displayedMessages
        setDisplayedMessages((prev) => [...prev, systemMessage as any]);
        toast({
          title: "NODE 소환 불가",
          description: `${failedName} NODE는 해당 주제에 대한 관련 정보가 없습니다.`,
          variant: "destructive",
        });
        return;
      }

      queryClient.invalidateQueries({
        queryKey: ["embed", embedCode, "messages", chatSessionIdRef.current],
      });
      // 🎯 Step 223: Toast 알림 제거 - 메시지 자체가 피드백이므로 불필요

      // 🎯 V81.6: 자동 티키타카 트리거 - 응답 후 다른 스피커와 자동 대화
      const respondedSpeaker = data.speakerName || data.name;
      if (
        respondedSpeaker &&
        autoDialogueTurnCountRef.current < MAX_AUTO_DIALOGUE_TURNS
      ) {
        // 다음 프레임에서 자동 대화 트리거 (순환 참조 방지)
        setTimeout(() => {
          if (
            !autoDialogueActiveRef.current &&
            triggerAutoDialogueRef.current
          ) {
            triggerAutoDialogueRef.current(respondedSpeaker);
          }
        }, 100);
      } else {
        // 자동 대화 종료 시 턴 카운트 리셋
        autoDialogueTurnCountRef.current = 0;
      }
    },
    onError: (error: any) => {
      // 🛑 Step 86: AbortError는 무시 (사용자가 네비게이션으로 취소한 경우)
      if (error.name === "AbortError") {
        console.log(
          "[🛑 ABORTED] expandSpeakerMutation cancelled by user navigation",
        );
        return;
      }
      if (!isComponentMountedRef.current) return;
      setIsWaitingForResponse(false);
      isWaitingForResponseRef.current = false;
      setExpandingSpeaker(null);
      toast({
        title: "발언 생성 실패",
        description:
          error.message || "추가 발언을 생성하는 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  // 🎯 Step 69 Fix: 채팅방(세션) 변경 시 스피커 칩 상태 완전 리셋
  // 이전 세션의 speakersLoadedRef가 남아있으면 새 세션에서 칩이 로드되지 않는 버그 수정
  // 🛡️ prevGroupChatIdRef는 725라인에서 이미 선언됨 - 재사용
  const prevGroupChatIdForChipsRef = useRef<number | null>(null);
  useEffect(() => {
    // 🛡️ 무한 루프 방지: 실제로 groupChatId가 변경되었을 때만 리셋
    if (prevGroupChatIdForChipsRef.current !== groupChatId) {
      console.log(
        `[🎯 Step 69] groupChatId changed from ${prevGroupChatIdForChipsRef.current} to ${groupChatId} - resetting speaker chips`,
      );
      prevGroupChatIdForChipsRef.current = groupChatId;
      speakersLoadedRef.current = false;
      // 칩이 있을 때만 리셋 (불필요한 setState 호출 방지)
      setSpeakerChips((prev) => (prev.length > 0 ? [] : prev));

      // 🔵 useSSE 훅의 activeGroupChatIdRef 동기화를 위해 커스텀 이벤트 발송
      // 이렇게 해야 SSE 이벤트 필터링이 정확하게 동작함 (activeId: null 방지)
      if (groupChatId) {
        console.log(
          `[🔵 activeGroupChatChange] Dispatching event for groupChatId: ${groupChatId}`,
        );
        window.dispatchEvent(
          new CustomEvent("activeGroupChatChange", {
            detail: { groupChatId },
          }),
        );
      }
    }
  }, [groupChatId]);

  // 🎯 Step 70 Fix: 컴포넌트 마운트 시 speakersLoadedRef 리셋
  // HMR이나 페이지 새로고침 후에도 칩이 로드되도록 함
  useEffect(() => {
    console.log(`[🎯 Step 70] Component mounted - resetting speakersLoadedRef`);
    speakersLoadedRef.current = false;
    // 마운트 시에는 칩을 비우지 않음 - 이미 있는 칩이 있을 수 있음
  }, []);

  // 🎭 Step 46-1: 응답 생성 중에는 로드 플래그만 리셋 (칩은 Step 69에서 보존)
  useEffect(() => {
    if (
      isWaitingForResponse ||
      sendMessageMutation.isPending ||
      scenarioMutation.isPending
    ) {
      // 🎯 Step 69: 응답 대기 시 칩 삭제하지 않음 - 팔로업 시 기존 칩 보존
      // 로드 플래그만 리셋하여 새 칩이 추가될 수 있도록 함
      speakersLoadedRef.current = false;
    }
  }, [
    isWaitingForResponse,
    sendMessageMutation.isPending,
    scenarioMutation.isPending,
  ]);

  // 🎭 Step 46-2 v2: 메시지에서 직접 suggestionChips 읽기 (마지막 사용자 질문 이후만 검색)
  // 🎯 Step 70 Fix: speakersLoadedRef 의존성 제거 - 메시지 suggestionChips 직접 비교
  useEffect(() => {
    // console.log(`[🎭 Step 46 ENTRY] messages=${messages.length}, isWaiting=${isWaitingForResponse}, sendPending=${sendMessageMutation.isPending}, scenarioPending=${scenarioMutation.isPending}, chips=${speakerChips.length}`);

    // 새 대화 시작 시 리셋 - 이미 비어있으면 setState 호출 생략 (무한 루프 방지)
    if (messages.length === 0) {
      if (speakerChips.length > 0) {
        // console.log(`[🎭 Step 46] GUARD: messages empty, resetting speakerChips`);
        setSpeakerChips([]);
      }
      return;
    }

    // 응답 대기 중이면 로드 안함
    if (
      isWaitingForResponse ||
      sendMessageMutation.isPending ||
      scenarioMutation.isPending
    ) {
      // console.log(`[🎭 Step 46] GUARD: waiting for response, skipping`);
      return;
    }

    // 🎭 Step 50 Fix: 마지막 사용자 메시지 찾기 (senderId가 있는 메시지 = 사용자 질문)
    // 후속 질문 시 이전 질문의 칩이 아닌 새 질문의 칩만 찾도록 함
    let lastUserMessageIndex = -1;
    for (let i = messages.length - 1; i >= 0; i--) {
      // 사용자 메시지: senderId가 있거나 guestToken이 있고 agentName이 없는 경우
      if (
        messages[i].senderId ||
        (messages[i].senderName && !messages[i].agentName)
      ) {
        lastUserMessageIndex = i;
        break;
      }
    }

    // 마지막 사용자 메시지 이후의 AI 메시지만 카운트
    const messagesAfterLastQuestion =
      lastUserMessageIndex >= 0
        ? messages.slice(lastUserMessageIndex + 1)
        : messages;

    const aiMessagesAfterQuestion = messagesAfterLastQuestion.filter(
      (m) => m.agentName && !m.senderId && m.content && m.content.length > 50,
    );

    // console.log(`[🎭 Step 46 v2] lastUserIdx: ${lastUserMessageIndex}, AI after: ${aiMessagesAfterQuestion.length}, speakerChips: ${speakerChips.length}`);

    // 🎭 Step 46 New: 마지막 사용자 질문 이후의 메시지에서만 suggestionChips 찾기
    for (let i = messages.length - 1; i > lastUserMessageIndex; i--) {
      const msg = messages[i];
      // 메시지에 suggestionChips가 있으면 사용
      if (
        msg.suggestionChips &&
        Array.isArray(msg.suggestionChips) &&
        msg.suggestionChips.length > 0
      ) {
        console.log(
          `[🎭 Step 46] Found suggestionChips in message ${msg.id}: ${msg.suggestionChips.length} chips`,
        );

        // suggestionChips를 RecommendedSpeaker 형식으로 변환
        const convertedSpeakers: RecommendedSpeaker[] = msg.suggestionChips.map(
          (chip: any) => ({
            name: chip.name,
            title: chip.title,
            reason: chip.desc || "",
            stance: chip.action === "more_info" ? "neutral" : "authority",
            speaker_icon: chip.action === "more_info" ? "💬" : "🆕",
            isExisting: chip.action === "more_info",
          }),
        );

        // 🎯 Step 70 Fix: 현재 칩과 새 칩을 직접 비교하여 동기화
        // speakersLoadedRef 없이 현재 speakerChips가 비어있거나 새 칩이 있으면 업데이트
        // 🎯 Step 112: 새 칩은 왼쪽(앞쪽)에 배치하여 사용자에게 최신 관점 우선 표시
        setSpeakerChips((prev) => {
          const existingNames = new Set(prev.map((s) => s.name));
          const newChips = convertedSpeakers.filter(
            (s) => !existingNames.has(s.name),
          );

          // 현재 칩이 비어있으면 전체 설정, 새 칩이 있으면 왼쪽에 누적
          if (prev.length === 0) {
            console.log(
              `[🎭 Step 70] Setting ${convertedSpeakers.length} chips (was empty)`,
            );
            return convertedSpeakers;
          }
          if (newChips.length > 0) {
            // 🆕 Step 113: 새로운 speaker에 isNew 플래그 설정 → NEW 뱃지 표시용
            const newChipsWithFlag = newChips.map((chip) => ({
              ...chip,
              isNew: true,
            }));
            console.log(
              `[🎭 Step 112] Adding ${newChips.length} NEW chips to LEFT of existing ${prev.length} chips`,
            );
            return [...newChipsWithFlag, ...prev];
          }
          return prev;
        });
        return;
      }
    }

    // Fallback: suggestionChips가 없는 경우 기존 API 호출 (backwards compatibility)
    // 🎯 Step 100c Fix: 마지막 사용자 질문 이후 AI 메시지가 2개 이상이면 토론 완료로 판단 (기존 4개 → 2개로 완화)
    const lastMessage = messages[messages.length - 1];
    const isDebateComplete =
      aiMessagesAfterQuestion.length >= 2 &&
      lastMessage?.agentName &&
      !lastMessage?.senderId &&
      lastMessage?.content?.length > 50;

    // 🎯 Step 70 Fix: speakerChips가 비어있고 로딩 중이 아니면 API fallback 호출
    if (
      groupChatId &&
      isDebateComplete &&
      !loadingSpeakers &&
      speakerChips.length === 0
    ) {
      console.log(
        `[🎭 Step 46] No embedded chips, fallback to API: ${aiMessagesAfterQuestion.length} AI messages`,
      );
      // 🎯 Step 100c Fix: API 호출 전에 로드 플래그 설정 (stale-response 가드 통과용)
      speakersLoadedRef.current = true;
      setLoadingSpeakers(true);
      fetchSpeakersMutation.mutate();
    }
  }, [
    messages,
    isWaitingForResponse,
    groupChatId,
    sendMessageMutation.isPending,
    scenarioMutation.isPending,
    speakerChips.length,
    loadingSpeakers,
  ]);

  // 🎯 V81.5: 사용자 선택/호출 메시지 생성 헬퍼 (오른쪽 말풍선으로 표시)
  const addUserSelectionMessage = (
    speakerName: string,
    speakerTitle?: string,
    isDirectSummon: boolean = false,
  ) => {
    const selectionMessage = {
      id: Date.now() + Math.random(), // 고유 ID
      content: isDirectSummon
        ? `📢 ${speakerName} 호출`
        : `👆 ${speakerName}${speakerTitle ? ` (${speakerTitle})` : ""} 선택`,
      createdAt: new Date().toISOString(),
      agentName: null,
      agentId: null,
      senderId: "user-selection", // senderId가 있으면 isUser=true
      senderName: null,
      groupChatId: groupChatId,
      sources: null,
    };
    setDisplayedMessages((prev) => [...prev, selectionMessage as any]);
  };

  // 🎯 Step 210: 스피커 칩 점진적 활성화 클릭 핸들러
  const handleSpeakerChipClick = async (speaker: RecommendedSpeaker) => {
    if (expandSpeakerMutation.isPending || searchingSpeaker) return;

    // 🎯 V60.5: 관점 선택 시 워치모드 즉시 정지
    if (watchStateRef.current === "running") {
      console.log("[WATCH] Stopping due to perspective selection");
      stopWatchLoop();
    }

    // 현재 클릭 횟수 가져오기
    const currentClickCount = speakerClickCounts[speaker.name] || 0;
    const newClickCount = currentClickCount + 1;

    // 클릭 횟수 업데이트
    setSpeakerClickCounts((prev) => ({
      ...prev,
      [speaker.name]: newClickCount,
    }));

    // 카테고리 확인
    const speakerCategory = speaker.title
      ? getRoleCategoryByKeyword(speaker.title)
      : null;
    const isAlreadyActivated = activatedSpeakers.has(speaker.name);

    // 이미 활성화되었거나 카테고리가 있으면 기존 로직 실행
    if (speakerCategory || isAlreadyActivated) {
      // 🎯 V81.5: 사용자 선택 메시지 추가 (오른쪽 말풍선)
      addUserSelectionMessage(speaker.name, speaker.title, false);

      setIsWaitingForResponse(true);
      isWaitingForResponseRef.current = true;
      userHasScrolledUpRef.current = false;
      firstResponseReceivedRef.current = false;
      const lastMsg = messages[messages.length - 1];
      responseSessionRef.current = {
        active: true,
        lastSeenMessageId: lastMsg?.id ?? 0,
      };
      isProgrammaticScrollRef.current = false;
      scrollCountDuringLoadingRef.current = 0;
      setExpandingSpeaker(speaker.name);
      expandSpeakerMutation.mutate(speaker);
      return;
    }

    // 🎯 Step 210: 비활성화 상태에서의 점진적 활성화 로직
    if (newClickCount === 1) {
      // 첫 번째 클릭: 기존 자 V�로 답변 시도
      console.log(
        `[🎯 Step 210] First click on inactive speaker: ${speaker.name}, attempting response with existing data`,
      );
      // 🎯 V81.5: 사용자 선택 메시지 추가 (오른쪽 말풍선)
      addUserSelectionMessage(speaker.name, speaker.title, false);

      setIsWaitingForResponse(true);
      isWaitingForResponseRef.current = true;
      userHasScrolledUpRef.current = false;
      firstResponseReceivedRef.current = false;
      const lastMsg = messages[messages.length - 1];
      responseSessionRef.current = {
        active: true,
        lastSeenMessageId: lastMsg?.id ?? 0,
      };
      isProgrammaticScrollRef.current = false;
      scrollCountDuringLoadingRef.current = 0;
      setExpandingSpeaker(speaker.name);
      // 기존 mutation 호출 (한 번 답변 시도)
      expandSpeakerMutation.mutate(speaker);
    } else if (newClickCount >= 2) {
      // 두 번째 클릭: 해당 인물 관련 추가 검색 실행
      console.log(
        `[🎯 Step 210] Second+ click on inactive speaker: ${speaker.name}, searching for related data...`,
      );
      setSearchingSpeaker(speaker.name);

      try {
        const lastUserQuestion =
          messages
            .filter((m) => m.senderId !== null && m.senderId !== undefined)
            .slice(-1)[0]?.content || "";

        const response = await fetch("/api/speaker-search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            speakerName: speaker.name,
            speakerTitle: speaker.title,
            context: lastUserQuestion,
            groupChatId: groupChatIdRef.current,
          }),
        });

        const result = await response.json();

        if (result.hasData) {
          // 자료 발견 → 활성화 + 답변
          console.log(
            `[🎯 Step 210] Data found for ${speaker.name}, activating and responding`,
          );
          setActivatedSpeakers((prev) => new Set([...prev, speaker.name]));
          setIsWaitingForResponse(true);
          isWaitingForResponseRef.current = true;
          userHasScrolledUpRef.current = false;
          firstResponseReceivedRef.current = false;
          const lastMsg = messages[messages.length - 1];
          responseSessionRef.current = {
            active: true,
            lastSeenMessageId: lastMsg?.id ?? 0,
          };
          isProgrammaticScrollRef.current = false;
          scrollCountDuringLoadingRef.current = 0;
          setExpandingSpeaker(speaker.name);
          // 검색된 자료와 함께 mutation 호출
          expandSpeakerMutation.mutate({
            ...speaker,
            searchedEvidence: result.evidence,
          });
        } else {
          // 자료 없음 → 가상 캐릭터가 AI 추론 뱃지와 함께 대리 답변
          console.log(
            `[🎯 Step 210] No data found for ${speaker.name}, proxy response with AI inference badge`,
          );
          setIsWaitingForResponse(true);
          isWaitingForResponseRef.current = true;
          userHasScrolledUpRef.current = false;
          firstResponseReceivedRef.current = false;
          const lastMsg = messages[messages.length - 1];
          responseSessionRef.current = {
            active: true,
            lastSeenMessageId: lastMsg?.id ?? 0,
          };
          isProgrammaticScrollRef.current = false;
          scrollCountDuringLoadingRef.current = 0;
          setExpandingSpeaker(speaker.name);
          // 프록시 모드로 mutation 호출
          expandSpeakerMutation.mutate({ ...speaker, useProxyCharacter: true });
        }
      } catch (error) {
        console.error(`[🎯 Step 210] Speaker search failed:`, error);
        // 에러 시에도 프록시 모드로 폴백
        setIsWaitingForResponse(true);
        isWaitingForResponseRef.current = true;
        setExpandingSpeaker(speaker.name);
        expandSpeakerMutation.mutate({ ...speaker, useProxyCharacter: true });
      } finally {
        setSearchingSpeaker(null);
      }
    }
  };

  // 🎯 Step 221: 중복 소환 방지 ref
  const summonInProgressRef = useRef<string | null>(null);

  // 🎯 V81.6: triggerAutoDialogueRef에 실제 함수 할당
  triggerAutoDialogueRef.current = async (lastSpeakerName: string) => {
    // 이미 자동 대화 중이거나 최대 턴 도달 시 종료
    if (
      autoDialogueActiveRef.current ||
      autoDialogueTurnCountRef.current >= MAX_AUTO_DIALOGUE_TURNS
    ) {
      console.log(
        `[🎯 V81.6 AUTO-DIALOGUE] Stopping - active: ${autoDialogueActiveRef.current}, turns: ${autoDialogueTurnCountRef.current}`,
      );
      autoDialogueTurnCountRef.current = 0;
      return;
    }

    // 대화 가능한 다른 스피커 찾기 (마지막 발언자 제외)
    const availableSpeakers = speakerChips.filter(
      (s) =>
        s.name !== lastSpeakerName &&
        (activatedSpeakers.has(s.name) || s.title), // 활성화되었거나 카테고리가 있는 스피커
    );

    if (availableSpeakers.length === 0) {
      console.log(
        `[🎯 V81.6 AUTO-DIALOGUE] No available speakers for dialogue`,
      );
      autoDialogueTurnCountRef.current = 0;
      return;
    }

    // 랜덤하게 또는 가장 적합한 스피커 선택 (첫 번째 스피커 사용)
    const nextSpeaker = availableSpeakers[0];
    console.log(
      `[🎯 V81.6 AUTO-DIALOGUE] Turn ${autoDialogueTurnCountRef.current + 1}: ${nextSpeaker.name} responding to ${lastSpeakerName}`,
    );

    autoDialogueActiveRef.current = true;
    autoDialogueTurnCountRef.current += 1;

    // 잠시 대기 후 다음 스피커 응답 (자연스러운 대화 흐름)
    await new Promise((resolve) => setTimeout(resolve, 800));

    // 로딩 상태 설정
    setIsWaitingForResponse(true);
    isWaitingForResponseRef.current = true;
    setExpandingSpeaker(nextSpeaker.name);

    // 스크롤
    requestAnimationFrame(() => {
      messagesContainerRef.current?.scrollTo({
        top: messagesContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
    });

    // 다음 스피커 응답 트리거
    expandSpeakerMutation.mutate(nextSpeaker, {
      onSettled: () => {
        autoDialogueActiveRef.current = false;
      },
    });
  };

  // 📰 Step 47: 핵심 제출 로직 추출 (직접 호출 가능)
  // 🎯 Step 59 Fix: isFromSpeakerChip 플래그 추가 - 스피커 칩에서 온 질문은 Deep Search 리셋 안함
  // 🎯 Step 82: sourceUrl 추가 - URL 기반 캐싱용 뉴스 원본 URL
  // 🎯 Dual-Track: displayTopic (AI Hook for Persona) + searchQuery (Original Title for Search)
  // 📸 newsCardSnapshot: 뉴스 카드 전체 스냅샷 (공유 URL에서 원본 컨텍스트 유지용)
  // 🎯 Step 19: replyToData - Threaded Reply용 (특정 캐릭터 직접 질문)
  const submitQuestion = (
    question: string,
    isFromSpeakerChip: boolean = false,
    sourceUrl?: string,
    displayTopic?: string,
    searchQuery?: string,
    newsCardSnapshot?: NewsItem,
    replyToData?: {
      messageId: number;
      agentName: string;
      agentId?: number;
      content: string;
    },
  ) => {
    // 🎬 V541: 전방위 입력 차단 및 경고
    const currentSceneCount = sceneHistory.length;
    
    // 8씬 이후 차단
    if (currentSceneCount >= 8) {
      setShowSceneLimitModal(true);
      return;
    }
    
    // 6-7씬 경고 (토스트 표시 후 계속 진행)
    if (currentSceneCount >= 6 && currentSceneCount < 8) {
      toast({
        title: t('callnask:sceneWarning.memoryWeakening'),
        description: t('callnask:sceneWarning.recommendConclude'),
        variant: 'default',
        duration: 4000,
      });
    }
    
    // 🎯 Step 206 Fix: ref 기반 동기적 가드 (React 상태 업데이트 전 race condition 방지)
    if (
      sendMessageMutation.isPending ||
      isWaitingForResponse ||
      isWaitingForResponseRef.current ||
      scenarioMutation.isPending ||
      disambiguateMutation.isPending ||
      confirmCharacterMutation.isPending
    ) {
      return;
    }

    // 🎯 Step 206 Fix: 즉시 ref 가드 설정 (동기적)
    isWaitingForResponseRef.current = true;

    if (!question.trim()) return;

    // 🎯 V87.9: 사용자 직접 입력 시 워치모드 즉시 정지
    if (watchStateRef.current === "running") {
      console.log("[WATCH] Stopping due to user question submission");
      stopWatchLoop();
    }

    // 🛑 Step 122: 새 질문 시작 시 리셋 플래그 해제
    isResettingRef.current = false;

    // 🎯 Step 212: 질문 제출 시 즉시 입력창 비우기 (onSuccess 대기 없이)
    // 대화방 입력창에 원래 질문이 남아있는 문제 수정
    setMessageInput("");

    // 🏠 Step 123: 새 질문 시작 시 CHAT 모드로 전환
    // 🎬 V161.5: viewModeRef.current도 동기적으로 업데이트해야 메시지 표시 useEffect(6545)에서
    // 조기 return하지 않음 (ref는 useEffect보다 먼저 실행되지 않으면 race condition 발생)
    if (viewMode === "HOME") {
      console.log(
        "[🏠 Step 123] New question submitted, switching to CHAT mode",
      );
      setViewMode("CHAT");
      viewModeRef.current = "CHAT"; // 🎬 V161.5: 동기 업데이트 - race condition 방지
    }

    // 🎯 Step 16: 새 토론 시작 시 티저 리셋
    setTeaserCards([]);
    setTeaserVisible(false);
    hasFetchedTeaserRef.current = false;
    setActiveDeepDive(null);

    // 🎯 Task 3: activeRequestId 생성 및 대기 상태 머신 시작
    const newRequestId = crypto.randomUUID();
    activeRequestIdRef.current = newRequestId;
    setIsAwaitingSuggestedQuestions(true);

    // 🎯 Task 3: Fallback 타이머 설정 (3초 후 Safe Pool 표시)
    if (suggestedQuestionsFallbackTimerRef.current) {
      clearTimeout(suggestedQuestionsFallbackTimerRef.current);
    }
    suggestedQuestionsFallbackTimerRef.current = setTimeout(() => {
      // 🎯 계층형 질문: hierarchicalQuestionsActive가 true면 폴백 적용하지 않음 (DB subQuestions 보존)
      if (hierarchicalQuestionsActiveRef.current) {
        console.log(
          "[🎯 Hierarchical] Skipping fallback - DB subQuestions already active",
        );
        setIsAwaitingSuggestedQuestions(false);
        return;
      }
      if (
        activeRequestIdRef.current === newRequestId &&
        isAwaitingSuggestedQuestions
      ) {
        console.log("[SUGGESTED] fallback_safe_pool", {
          activeRequestId: newRequestId,
        });
        // 🌐 V38.0: Multi-language Safe Pool fallback questions
        const safePool =
          countryConfig.languageCode === "ko"
            ? [
                "이 사안에 대해 더 자세히 알려줘",
                "다른 관점에서 분석해줘",
                "앞으로 어떻게 될까?",
              ]
            : countryConfig.languageCode === "ja"
              ? [
                  "この件についてもっと詳しく教えて",
                  "別の視点から分析して",
                  "今後どうなるかな?",
                ]
              : [
                  "Tell me more about this issue",
                  "Analyze from a different perspective",
                  "What happens next?",
                ];
        setCurrentSuggestedQuestions(safePool);
        setIsAwaitingSuggestedQuestions(false);
      }
    }, 3000);

    // 🧹 Ghost Data Fix: 수동 입력 질문 시에만 이전 추천 질문 초기화 (cross-room bleed 방지)
    // Speaker chip 클릭 시에는 추천 질문 유지 (chip이 사라지면 안됨)
    // 🎯 계층형 질문: hierarchicalQuestionsActive가 true일 때도 초기화하지 않음 (DB subQuestions 보존)
    if (!isFromSpeakerChip && !hierarchicalQuestionsActiveRef.current) {
      console.log("[SUGGESTED] cleared", { activeRequestId: newRequestId });
      setSuggestedQuestion(null);
      setCurrentSuggestedQuestions([]);
      // 🎯 Ghost Data Fix v3: 직접 입력 시 이전 뉴스 카드 폴백도 초기화
      // 이전 뉴스 카드의 suggestedQuestions 및 deepDiveQuestions가 새 검색에 표시되는 것 방지
      setCurrentNewsForBetting(null);
      setCurrentDeepDiveQuestions(null);
    } else if (hierarchicalQuestionsActiveRef.current) {
      console.log(
        "[🎯 Hierarchical] Skipping currentSuggestedQuestions reset - preserving DB subQuestions",
      );
    }

    // 🎯 계층형 질문 시스템: 질문 제출 시 hierarchical questions 유지
    // DB 하위 질문은 팔로업 팝오버에서 계속 표시되어야 함
    // SSE에서 새로운 suggested_questions가 도착할 때만 정리됨 (ref 체크로 무시)
    // sessionStorage 및 상태는 유지하여 팔로업 시 카테고리 레이블 없이 표시
    console.log(
      "[🎯 Hierarchical] Keeping hierarchical questions for follow-up display",
    );

    // 🎯 Step 13: 뉴스 카테고리 업데이트 (newsCardSnapshot.section에서 추출)
    if (newsCardSnapshot?.section) {
      const sectionToCategory: Record<string, string> = {
        money: "ECONOMY",
        economy: "ECONOMY",
        business: "ECONOMY",
        arena: "ECONOMY",
        stock: "ECONOMY",
        kpop: "ENTERTAINMENT",
        entertainment: "ENTERTAINMENT",
        life: "LIFE",
        politics: "POLITICS",
        nation: "POLITICS",
        tech: "TECH",
        technology: "TECH",
        popcorn: "SOCIETY",
        society: "SOCIETY",
      };
      const mappedCategory =
        sectionToCategory[newsCardSnapshot.section.toLowerCase()] || "ECONOMY";
      setCurrentNewsCategory(mappedCategory);
      console.log(
        `[🎯 Step 13] News category updated: ${newsCardSnapshot.section} → ${mappedCategory}`,
      );
    }

    const input = question.trim();

    // Step 28: mutation 호출 전에 직접 ID 설정 (stale closure 방지)
    const lastMsg = messages[messages.length - 1];
    lastMessageIdWhenSent.current = lastMsg?.id ?? 0;
    console.log(
      `[🔄 LOADING START] Step 28: Stored lastMessageId=${lastMessageIdWhenSent.current}`,
    );

    // 🎯 Step 69: 팔로업 질문 시 기존 speaker chips 보존
    // 첫 질문이면 초기화, 팔로업 질문이면 기존 칩 유지 (SUMMON_FAILED 대비)
    const isFollowUp = displayedMessages.length > 0;
    if (!isFollowUp) {
      setSpeakerChips([]);
    }
    // speakersLoadedRef는 리셋하여 새 칩 로드 허용
    speakersLoadedRef.current = false;

    // 🔧 Fix: mutation 호출 전에 로딩 상태 설정 (onSuccess에서 제거)
    setIsWaitingForResponse(true);
    isWaitingForResponseRef.current = true;

    // 🎬 V109.2: 턴 생성 진행률 초기화 (12턴 목표)
    // AI 메시지만 카운트하여 정확한 baseline 설정
    const currentAiCount = displayedMessages.filter(
      (m) =>
        m.senderId !== "user" &&
        m.senderId !== "user-selection" &&
        m.agentName &&
        !m.agentName.includes("METADATA"),
    ).length;
    generationStartAiMessageCountRef.current = currentAiCount;
    // 🎬 V265.0: 시나리오 모드에서는 토큰을 예상 턴 수로 변환 (400 토큰/턴)
    const expectedTurns = selectedGenre
      ? Math.max(1, Math.round(scenarioTargetTokens / 400))
      : 12;
    setGenerationProgress({ current: 0, total: expectedTurns });
    // 🎬 V552.1: 재생성 중(edit 모드)일 때는 이미 설정된 Scene 번호 유지
    // regeneratingSceneIndex !== null이면 handleDirectorsNoteSubmit에서 이미 scene.sceneNumber로 설정됨
    if (regeneratingSceneIndex === null) {
      setGeneratingSceneNumber(sceneHistory.length + 1); // 🎬 V552: 새 Scene 생성 시에만 다음 번호 설정
    }

    // 🎯 Step 204 v13: 새 질문 전송 시 스크롤 상태 리셋
    userHasScrolledUpRef.current = false;
    firstResponseReceivedRef.current = false;
    responseSessionRef.current = {
      active: true,
      lastSeenMessageId: lastMsg?.id ?? 0,
    };
    isProgrammaticScrollRef.current = false;
    scrollCountDuringLoadingRef.current = 0; // 스크롤 카운트 리셋

    // 🧠 Step 51 Fix: Deep Search를 위해 원래 질문 저장
    setLastDebateQuestion(input);

    // 🎯 Step 58: 후속 질문 맥락 유지
    const isFollowUpQuestion = displayedMessages.length > 0;
    const currentOriginalTopic = isFollowUpQuestion ? originalTopic : null;

    // 첫 질문이면 originalTopic으로 저장
    if (!isFollowUpQuestion) {
      setOriginalTopic(input);
      console.log(
        `[🎯 Step 58] First question, setting originalTopic: ${input}`,
      );
    } else {
      console.log(
        `[🎯 Step 58] Follow-up question: "${input}" (original: "${currentOriginalTopic}")`,
      );
    }

    // 🎯 Step 59: 질문에서 인물명 추출 (첫 질문에서도 증거 검증 가능하도록)
    // 더 유연한 패턴: "X의 Y 의견은?", "X대통령 의견", "X에게 물어볼게" 등
    const characterPatterns = [
      // 🎯 Step 66: "민희진 대표의 생각은?" - 이름 + 띄어쓰기 + 직함 + 의 + 키워드 (우선순위 높음)
      /^([가-힣a-zA-Z]{2,15})\s*(대통령|장관|대표|의원|교수|박사|사장|회장|총리|위원장)의?\s+(의견|생각|입장|견해)/,
      // "트럼프의 BTS 의견은?" - 이름 + 소유격 + 중간단어 허용 + 키워드
      /^([가-힣a-zA-Z]{2,20})(의|가|는|은)\s.{0,30}(의견|생각|입장|견해|말|반응|어떻게|뭐라고)/,
      // "트럼프 BTS 의견" - 이름으로 시작 + 키워드 어딘가에
      /^([가-힣a-zA-Z]{2,20})\s+.{0,40}(의견|생각|입장|견해)/,
      // "트럼프대통령 의견" - 이름 + 직함 (붙어있는 형태) + 키워드
      /^([가-힣a-zA-Z]{2,15})(대통령|장관|대표|의원|교수|박사|사장|회장|총리|위원장).*?(의견|생각|입장)/,
      // "X에게 물어볼게" 패턴
      /([가-힣a-zA-Z]{2,20})\s*에게\s*(물어|질문)/,
      // "X한테 물어봐" 패턴
      /([가-힣a-zA-Z]{2,20})\s*한테\s*(물어|질문)/,
    ];

    let extractedMainCharacter: string | undefined;
    for (const pattern of characterPatterns) {
      const match = input.match(pattern);
      if (match) {
        // 추출된 이름이 너무 일반적인 단어가 아닌지 확인
        const name = match[1].trim();
        const commonWords = [
          "어떻게",
          "무엇",
          "왜",
          "언제",
          "어디",
          "누가",
          "뭐가",
          "이것",
          "저것",
          "그것",
        ];
        if (!commonWords.includes(name) && name.length >= 2) {
          extractedMainCharacter = name;
          console.log(
            `[🎯 Step 59] Extracted mainCharacter from question: "${extractedMainCharacter}"`,
          );
          break;
        }
      }
    }

    // 📊 Step 107: Analytics Tracking
    trackAnalyticsEvent(
      isFollowUpQuestion ? "followup_search" : "query_search",
      {
        topic: input.slice(0, 100),
        country: countryConfig.name,
        countryCode: countryConfig.code,
      },
    );

    // 🎯 Step 206: 뉴스 카드 클릭 시 배경 설명 메시지 즉시 표시
    // AI 응답 대기 중에 사용자가 질문의 맥락을 이해할 수 있도록
    console.log(
      "[🎯 Step 206 DEBUG] newsCardSnapshot:",
      newsCardSnapshot ? "EXISTS" : "NULL",
      "insightContext:",
      newsCardSnapshot?.insightContext?.slice(0, 30),
      "title:",
      newsCardSnapshot?.title?.slice(0, 30),
    );

    // 🎯 Step 206 Fix: 이전 context briefing 타이머 취소 (race condition 방지)
    if (contextBriefingTimerRef.current) {
      clearTimeout(contextBriefingTimerRef.current);
      contextBriefingTimerRef.current = null;
    }

    // 🎯 Step 206 Fix: Context briefing을 먼저 표시하고 지연 후 mutation 시작
    const startMutation = () => {
      // 🎬 V99.0 + V113.0 + V547.2: ScenarioObject 통합 - Character Lockdown 강화
      // V547.2: 4단계 독립적 캐릭터 복구 (else if 체인 제거)
      let selectedCharactersForContext: string[] = [];

      // 1단계: characterInputChips에서 가져오기 (사용자가 직접 입력한 캐릭터)
      if (characterInputChips.length > 0) {
        selectedCharactersForContext = [...characterInputChips];
        console.log(
          "[🎬 V547.2] Characters from characterInputChips:",
          selectedCharactersForContext.length,
        );
      }

      // 2단계: speakerChips에서 가져오기 (기존 화자들) - 독립 단계
      if (
        selectedCharactersForContext.length === 0 &&
        speakerChips.length > 0
      ) {
        const validSpeakers = speakerChips
          .filter(
            (s) =>
              s.name && s.name !== "__NARRATOR__" && !s.name.startsWith("__"),
          )
          .map((s) => s.name);
        if (validSpeakers.length > 0) {
          selectedCharactersForContext = validSpeakers;
          console.log(
            "[🎬 V547.2] Characters from speakerChips:",
            selectedCharactersForContext.length,
          );
        }
      }

      // 3단계: sceneHistory에서 가져오기 (이전 씬의 캐릭터들) - 독립 단계
      if (
        selectedCharactersForContext.length === 0 &&
        sceneHistory.length > 0
      ) {
        const lastSceneChars =
          sceneHistory[sceneHistory.length - 1]?.characters || [];
        if (lastSceneChars.length > 0) {
          selectedCharactersForContext = [...lastSceneChars];
          console.log(
            "[🎬 V547.2] Characters from sceneHistory:",
            selectedCharactersForContext.length,
          );
        }
      }

      // 4단계: displayedMessages에서 화자 추출 (최후의 폴백) - 개선된 정규식
      if (
        selectedCharactersForContext.length === 0 &&
        displayedMessages.length > 0
      ) {
        const speakersFromMessages = new Set<string>();
        displayedMessages.forEach((m) => {
          // 대화 화자 패턴: [한글/영문 이름] (숫자/특수문자 제외, 1-20자)
          const matches = (m.content || "").matchAll(
            /\[([A-Za-z가-힣\s]{1,20})\]/g,
          );
          for (const match of matches) {
            const name = match[1].trim();
            // 단어 블랙리스트: 스테이지 디렉션 키워드 제외
            const blacklist = [
              "note",
              "scene",
              "act",
              "end",
              "cut",
              "fade",
              "time",
              "시간",
              "장소",
              "배경",
              "효과",
            ];
            if (
              name &&
              !blacklist.some((b) => name.toLowerCase().includes(b))
            ) {
              speakersFromMessages.add(name);
            }
          }
        });
        if (speakersFromMessages.size > 0) {
          selectedCharactersForContext = Array.from(speakersFromMessages);
          console.log(
            "[🎬 V547.2] Characters from displayedMessages:",
            selectedCharactersForContext.length,
          );
        }
      }

      // 🎬 V116.0: coreSituation 우선순위 - directorsNoteFields (최신) > scenarioFields (기존)
      const activeSituation =
        directorsNoteFields.coreSituation ||
        scenarioFields.coreSituation ||
        undefined;

      // 🎬 Step 1: 이전 씬 마지막 컨텐츠 추출 (씬 연장 시 반복 방지)
      // 시나리오 모드이고 메시지가 있을 때만 추출
      let previousSceneLastContent: string | undefined;
      let currentSceneLabel: string | undefined;

      if (selectedGenre && displayedMessages.length > 0) {
        // 마지막 3개 AI 메시지에서 텍스트 추출 (사용자 메시지 제외)
        const lastAiMessages = displayedMessages
          .filter(
            (m) =>
              m.senderType !== "user" &&
              m.content &&
              !m.content.startsWith("---"),
          )
          .slice(-3);

        if (lastAiMessages.length > 0) {
          // 각 메시지에서 마지막 2-3 문장 추출
          const lastSentences = lastAiMessages
            .map((m) => {
              const content = m.content || "";
              // 문장 분리 (한국어/영어 모두 지원)
              const sentences = content
                .split(/(?<=[.!?。！？])\s+/)
                .filter((s) => s.trim());
              // 마지막 2-3 문장
              return sentences.slice(-3).join(" ");
            })
            .filter((s) => s.length > 0);

          if (lastSentences.length > 0) {
            previousSceneLastContent = lastSentences.slice(-2).join("\n");
            console.log(
              `[🎬 Step 1] Extracted previousSceneLastContent (${previousSceneLastContent.length} chars)`,
            );
          }
        }

        // Scene 라벨 생성 (연장 시 1-1, 1-2 형식 또는 새 Scene 번호)
        const lastScene =
          sceneHistory.length > 0
            ? sceneHistory[sceneHistory.length - 1]
            : null;
        if (lastScene) {
          // 동일 Scene 연장인지 새 Scene인지 판단 (null-safe trimming)
          const isSceneExtension =
            !(directorsNoteFields.coreSituation ?? "").trim() &&
            !(directorsNoteFields.plot ?? "").trim();
          if (isSceneExtension) {
            // Scene 연장: 1-1, 1-2 형식 (sceneNumber에 서브인덱스 추가)
            const baseSceneNumber = lastScene.sceneNumber;
            const extensionCount = (lastScene as any).extensionCount || 0;
            currentSceneLabel = `${baseSceneNumber}-${extensionCount + 1}`;
            console.log(`[🎬 Step 1] Scene extension: ${currentSceneLabel}`);
          } else {
            // 새 Scene: 다음 번호
            currentSceneLabel = `${currentSceneNumber + 1}`;
            console.log(`[🎬 Step 1] New scene: ${currentSceneLabel}`);
          }
        }
      }

      // 🎭 V500.0: Phase 5 - "나" 포함 여부 확인 및 유저 프로필 주입
      const meTranslation = t("callnask:characters.me");
      const hasMeCharacter = selectedCharactersForContext.some((c) =>
        c.startsWith(`${meTranslation}(`),
      );
      const userPersonaInfo =
        hasMeCharacter && hasPersona ? getPersonaForAI() : undefined;

      // 🎬 V520.10: 이전 Scene 데이터 자동 상속 (인물, 시간, 장소가 비어있을 때)
      const lastScene =
        sceneHistory.length > 0 ? sceneHistory[sceneHistory.length - 1] : null;
      const inheritedCharacters =
        selectedCharactersForContext.length > 0
          ? selectedCharactersForContext
          : lastScene?.characters && lastScene.characters.length > 0
            ? lastScene.characters
            : undefined;
      const inheritedTime =
        scenarioFields.time || lastScene?.settings?.time || undefined;
      const inheritedLocation =
        scenarioFields.location || lastScene?.settings?.location || undefined;

      // 🎬 V520.10: 창작 장르 판별 - 무조건 fanficOptions 전송 (대소문자 정규화)
      const isCreativeGenre =
        selectedGenre && isCreativeGenreFE(selectedGenre.toLowerCase());

      // 🎬 V521 Phase 3: 드롭다운 옵션 값 추출 (custom이면 customText 사용)
      const getOptionValue = (value: string, customValue?: string) => {
        if (value === "custom" && customValue?.trim())
          return customValue.trim();
        if (value && value !== "custom") return value;
        return undefined;
      };

      // 🎬 V521 Phase 3 + V520.24: 드롭다운 옵션들을 fanficOptions에 병합
      // V520.24: isHomeV2Enabled() 조건 제거 - Director's Note에서도 scenarioOptionsV2 값이 병합되어야 함
      // 창작 장르일 때는 항상 scenarioOptionsV2 드롭다운 값을 fanficOptions에 우선 병합
      const mergedFanficOptions = isCreativeGenre
        ? {
            ...fanficOptions,
            // V520.24: 조건 없이 항상 병합 (Director's Note, HOME V2 모두 지원)
            relationship: getOptionValue(
              scenarioOptionsV2.relationship,
              scenarioOptionsV2.relationshipCustom,
            ),
            hook: getOptionValue(
              scenarioOptionsV2.hook,
              scenarioOptionsV2.hookCustom,
            ),
            trope: getOptionValue(
              scenarioOptionsV2.trope,
              scenarioOptionsV2.tropeCustom,
            ),
            tone: getOptionValue(
              scenarioOptionsV2.tone,
              scenarioOptionsV2.toneCustom,
            ),
            style: getOptionValue(
              scenarioOptionsV2.style,
              scenarioOptionsV2.styleCustom,
            ),
            location: getOptionValue(
              scenarioOptionsV2.location,
              scenarioOptionsV2.locationCustom,
            ),
            time: getOptionValue(
              scenarioOptionsV2.time,
              scenarioOptionsV2.timeCustom,
            ),
            adultContent: scenarioOptionsV2.adultContent || undefined,
          }
        : undefined;

      // 🎬 V535.1: 캐릭터 수 기반 토큰 예산 동적 조절
      // 캐릭터가 적으면 토큰 예산을 줄여 생성 시간 단축, 캐릭터가 많으면 충분한 분량 확보
      // 캐릭터 0명 또는 미지정 시 기본값 1.0 (기존 동작 유지)
      const characterCount = inheritedCharacters?.length || 0;
      const tokenMultiplier =
        characterCount === 0
          ? 1.0
          : characterCount <= 2
            ? 0.75
            : characterCount === 3
              ? 0.875
              : 1.0;
      // 최소 1000 토큰 보장 (API 제한 및 품질 유지)
      const adjustedTokens = Math.max(
        1000,
        Math.round(scenarioTargetTokens * tokenMultiplier),
      );
      console.log(
        `[🎬 V535.1] Token budget: ${scenarioTargetTokens} × ${tokenMultiplier} (${characterCount} chars) = ${adjustedTokens}`,
      );

      // 🎬 V550.0: 컨텍스트 재구성 - storySoFar (요약) + recentContext (직전 15문장)
      // 오래된 씬들: 저장된 sceneSummary들만 합쳐서 '지금까지의 줄거리' 섹션
      // 가장 최근 씬: 마지막 15문장 정도를 원본 그대로 '직전 문맥' 섹션
      let storySoFar: string | undefined;
      let recentContext: string | undefined;

      // 🎬 V550.1 DEBUG: 전체 상태 로깅 (displayedMessages 포함)
      // Scenario 모드에서는 role이 '__NARRATOR__', 캐릭터명 등이므로 role !== 'user'로 필터링
      const aiMsgs = displayedMessages.filter((m) => m.role !== "user");
      console.log(
        `[🎬 V550.1 DEBUG] sceneHistory=${sceneHistory.length}, watchModeTurns=${watchModeTurns.length}, displayedMessages=${displayedMessages.length}, aiMsgs=${aiMsgs.length}, currentScene=${currentSceneNumber}`,
      );
      if (sceneHistory.length > 0) {
        console.log(
          `[🎬 V550.1 DEBUG] sceneHistory summaries:`,
          sceneHistory.map((s) => ({
            sceneNumber: s.sceneNumber,
            hasSummary: !!s.summary,
            summaryPreview: s.summary?.slice(0, 50),
          })),
        );
      }

      if (sceneHistory.length > 1) {
        // 오래된 씬들의 요약만 합침 (마지막 씬 제외)
        const olderScenes = sceneHistory.slice(0, -1);
        const summaries = olderScenes
          .filter((s) => s.summary && s.summary.trim())
          .map((s) => `[Scene ${s.sceneNumber}] ${s.summary}`);
        if (summaries.length > 0) {
          storySoFar = summaries.join("\n");
          console.log(
            `[🎬 V550.1] storySoFar: ${olderScenes.length} scenes summarized`,
          );
        }
      }

      // 🎬 V550.1: storySoFar가 비어있고 objectiveSummary가 있으면 fallback으로 사용
      if (!storySoFar && objectiveSummary) {
        storySoFar = `[Previous] ${objectiveSummary}`;
        console.log(
          `[🎬 V550.1] storySoFar fallback from objectiveSummary: ${objectiveSummary.slice(0, 50)}...`,
        );
      }

      // 직전 씬의 마지막 15문장 추출 (원본 그대로)
      // 🎬 V550.1: watchModeTurns 우선, 없으면 displayedMessages fallback (role !== 'user')
      const turnsSource = watchModeTurns.length > 0 ? watchModeTurns : aiMsgs;
      console.log(
        `[🎬 V550.1 DEBUG] turnsSource: using ${watchModeTurns.length > 0 ? "watchModeTurns" : "aiMsgs"}, count=${turnsSource.length}`,
      );

      if (turnsSource.length > 0) {
        const recentTurns = turnsSource.slice(-10); // 최근 10턴
        const allContent = recentTurns.map((t) => t.content).join("\n");
        // 문장 분리 후 마지막 15문장
        const sentences = allContent
          .split(/(?<=[.!?。！？])\s+/)
          .filter((s) => s.trim().length > 5);
        recentContext = sentences.slice(-15).join(" ");
        console.log(
          `[🎬 V550.1] recentContext generated: ${sentences.length} sentences → ${recentContext?.length || 0} chars`,
        );
      } else {
        console.log(
          `[🎬 V550.1 DEBUG] turnsSource is empty - no recentContext generated`,
        );
      }

      const scenarioContext = {
        time: inheritedTime,
        location: inheritedLocation,
        worldview: scenarioFields.worldview || undefined,
        plot: scenarioFields.plot || undefined,
        characters: inheritedCharacters, // 🎬 V520.10: 이전 Scene에서 상속
        // 🌐 V545: activeScenarioGenreRef 우선 사용 - 보관함에서 로드한 팬픽의 장르 유지
        genre: activeScenarioGenreRef.current || selectedGenre || undefined,
        coreSituation: activeSituation, // 🎬 V116.0: Director's Situation Priority
        targetTokens: adjustedTokens, // 🎬 V535.1: 캐릭터 수 기반 동적 토큰 (1000-8000)
        // 🎬 V521 Phase 3: fanficOptions에 HOME V2 옵션들 포함하여 전송
        fanficOptions: mergedFanficOptions,
        // 🎬 V520.10: Visual Narrative 플래그 - 창작 장르면 무조건 true
        visualNarrative: isCreativeGenre ? true : undefined,
        // 🎬 Step 1: 이전 씬 마지막 컨텐츠 (반복 방지용) - V550.0에서 recentContext로 대체
        previousSceneLastContent,
        // 🎬 Step 1: Scene 라벨 (연장 추적용)
        currentSceneLabel,
        // 🎭 V500.0: Phase 5 - 유저 프로필 ("나" 인물 정보)
        userPersonaInfo,
        // 🎬 V550.0: 새로운 컨텍스트 포맷 - 토큰 효율적인 맥락 전달
        storySoFar,
        recentContext,
        // 🎬 V524-L.2: Narrative State 전달 - 이벤트/장소/관계 제약 조건
        narrativeState: scenarioFields.narrativeState,
      };

      // 🌐 V545: 첫 씬 생성 시 스토리 언어 고정 - 이후 씬은 동일 언어로 생성됨
      const effectiveLanguage =
        storyLanguage || i18n.language || countryConfig.languageCode || "ko";
      if (!storyLanguage && isCreativeGenre) {
        setStoryLanguage(effectiveLanguage);
        console.log(
          "[🌐 V545] storyLanguage initialized on first scene:",
          effectiveLanguage,
        );
      }
      // 🎬 V563.1: 첫 Scene 생성 시에만 sessionStartTimeRef 업데이트 - Step 126 필터링 통과 보장
      // 조건: displayedMessages가 비어있고 watchModeTurns도 비어있을 때 (진정한 첫 Scene)
      // 이미 진행 중인 세션에서는 기존 메시지를 보존하기 위해 업데이트하지 않음
      const isFirstScene = displayedMessages.length === 0 && watchModeTurns.length === 0;
      if (isFirstScene) {
        const newSessionStart = Date.now() - 2000; // 2초 버퍼 (서버 시간 동기화 오차 보정)
        sessionStartTimeRef.current = newSessionStart;
        console.log(
          `[🎬 V563.1] First scene - sessionStartTimeRef updated: ${newSessionStart}`,
        );
        // 🎬 V566: 첫 씬 생성 시 viewMode를 CHAT으로 전환 - 빈 화면 버그 수정
        if (viewMode === "HOME") {
          console.log("[🎬 V566] First scene - switching viewMode to CHAT");
          setViewMode("CHAT");
          viewModeRef.current = "CHAT";
        }
      }

      scenarioMutation.mutate({
        question: input,
        mainCharacter: extractedMainCharacter,
        originalTopic: currentOriginalTopic,
        isFollowUp: isFollowUpQuestion,
        isFromSpeakerChip: isFromSpeakerChip,
        sourceUrl: sourceUrl,
        // 🌐 V545: 스토리 언어 우선 사용 - 보관함에서 로드한 팬픽의 원본 언어 유지
        languageCode: effectiveLanguage,
        selectedCountry: selectedCountry, // 🌍 V530.1: Server-side language derivation
        displayTopic: displayTopic,
        searchQuery: searchQuery,
        newsCardSnapshot: newsCardSnapshot,
        replyTo: replyToData,
        clientRequestId: newRequestId,
        scenarioContext: Object.values(scenarioContext).some((v) => v)
          ? scenarioContext
          : undefined,
      });
    };

    // 🎯 Step 209: 클라이언트 context briefing 제거
    // 서버 앵커 티저가 이제 DB 배경 요약을 사용하므로 클라이언트에서 중복 표시 불필요
    // 서버에서 newsCardSnapshot의 insightContext/summary/briefingA/briefingB를 앵커 티저로 사용
    console.log(
      "[🎯 Step 209] Context briefing delegated to server anchor teaser",
    );
    startMutation();
  };

  const handleSubmit = (e: React.FormEvent | React.KeyboardEvent) => {
    e.preventDefault();

    const currentTimeStamp = "timeStamp" in e ? e.timeStamp : Date.now();
    if (currentTimeStamp === lastSubmitTimeStamp.current) {
      return;
    }
    lastSubmitTimeStamp.current = currentTimeStamp;

    // 🎬 V59.0: 사용자 반응 시 비활성 타이머 취소
    if (!watchUserRespondedRef.current) {
      watchUserRespondedRef.current = true;
      setWatchInactivityWarning(false);
      if (watchInactivityTimerRef.current) {
        clearTimeout(watchInactivityTimerRef.current);
        watchInactivityTimerRef.current = null;
      }
      if (watchKickTimerRef.current) {
        clearTimeout(watchKickTimerRef.current);
        watchKickTimerRef.current = null;
      }
      console.log("[WATCH] User responded, inactivity timer cancelled");
    }

    // 📊 Analytics v2: 손아이콘으로 삽입된 질문 제출 추적
    if (suggestedQuestion && messageInput === suggestedQuestion.text) {
      trackSuggestedQuestionSubmit(
        activeTab,
        messageInput,
        suggestedQuestion.source,
      );
    }

    // 🎯 Step 19: Threaded Reply 데이터 준비
    const replyToData = replyToMessage
      ? {
          messageId: replyToMessage.id,
          agentName: replyToMessage.agentName,
          agentId: replyToMessage.agentId,
          content: replyToMessage.content,
        }
      : undefined;

    // 🎯 Step 16v2: 노드 질문인 경우 프리픽스 추가 (백엔드에서 단일 노드 응답 처리)
    if (pendingNodeId) {
      const nodeQuestion = `[DEEPDIVE:${pendingNodeId}] ${messageInput}`;
      submitQuestion(
        nodeQuestion,
        false,
        undefined,
        undefined,
        undefined,
        undefined,
        replyToData,
      );
      setPendingNodeId(null);
    } else {
      // 사용자 직접 입력 = isFromSpeakerChip: false (기본값)
      submitQuestion(
        messageInput,
        false,
        undefined,
        undefined,
        undefined,
        undefined,
        replyToData,
      );
    }

    // 🎯 Step 19: 전송 후 Reply 모드 해제
    if (replyToMessage) {
      setReplyToMessage(null);
    }
  };

  const handleFollowUpClick = (question: string) => {
    setMessageInput(question);
    // 🎯 Step 59 Fix: 스피커 칩에서 온 질문은 Deep Search 리셋 안함
    submitQuestion(question, true);
  };

  const handleQuestionExampleClick = (example: TrendingTopic) => {
    setMessageInput(example.title);
  };

  const handleSampleQuestionClick = (sample: SampleQuestion) => {
    // 인물명 추출 및 질문 저장 (characterName도 함께 저장하여 동시성 버그 방지)
    const characterName = extractCharacterName(sample.character);
    pendingQuestionRef.current = {
      characterName,
      question: sample.question,
    };

    // 관점 생성 (confirmCharacterMutation의 onSuccess에서 자동으로 질문 전송됨)
    disambiguateMutation.mutate(characterName);
  };

  // 🎬 Hot Topic 클릭 - 시나리오 기반 질문 처리
  const handleHotTopicClick = (topic: any) => {
    const characterName = topic.character || topic.title;
    const question = topic.question || topic.subtitle;

    // 전체 질문 포맷: "인물에게: 질문"
    const fullQuestion = `${characterName}에게: ${question}`;

    // 🎯 Task 3: activeRequestId 생성
    const hotTopicRequestId = crypto.randomUUID();
    activeRequestIdRef.current = hotTopicRequestId;
    setIsAwaitingSuggestedQuestions(true);
    console.log("[SUGGESTED] cleared", { activeRequestId: hotTopicRequestId });
    setCurrentSuggestedQuestions([]);

    // Step 28: mutation 호출 전에 직접 ID 설정 (stale closure 방지)
    const lastMsg = messages[messages.length - 1];
    lastMessageIdWhenSent.current = lastMsg?.id ?? 0;
    console.log(
      `[🔄 LOADING START] Step 28: Stored lastMessageId=${lastMessageIdWhenSent.current}`,
    );

    // 🔧 Fix: mutation 호출 전에 로딩 상태 설정
    setIsWaitingForResponse(true);
    isWaitingForResponseRef.current = true;

    // 🎯 Step 204 v13: 새 질문 전송 시 스크롤 상태 리셋
    userHasScrolledUpRef.current = false;
    firstResponseReceivedRef.current = false;
    responseSessionRef.current = {
      active: true,
      lastSeenMessageId: lastMsg?.id ?? 0,
    };
    isProgrammaticScrollRef.current = false;
    scrollCountDuringLoadingRef.current = 0;

    // 🧠 Step 51 Fix: Deep Search를 위해 원래 질문 저장
    setLastDebateQuestion(fullQuestion);

    // 📊 Step 107: Analytics Tracking - Hot Topic / Speaker Chip Click
    trackAnalyticsEvent("perspective_click", {
      topic: fullQuestion.slice(0, 100),
      country: countryConfig.name,
      countryCode: countryConfig.code,
    });

    // 시나리오 생성 API 호출
    // 🎯 Step 59: Hot Topic은 시스템 생성 질문이므로 Deep Search 리셋 안함
    // 🌐 V545: 스토리 언어 우선 사용
    // 🎬 V563.1: 첫 Scene 생성 시에만 sessionStartTimeRef 업데이트
    const isFirstScene = displayedMessages.length === 0 && watchModeTurns.length === 0;
    if (isFirstScene) {
      const newSessionStart = Date.now() - 2000;
      sessionStartTimeRef.current = newSessionStart;
      console.log(`[🎬 V563.1] Hot topic first scene - sessionStartTimeRef updated: ${newSessionStart}`);
      // 🎬 V566: 첫 씬 생성 시 viewMode를 CHAT으로 전환 - 빈 화면 버그 수정
      if (viewMode === "HOME") {
        console.log("[🎬 V566] Hot topic first scene - switching viewMode to CHAT");
        setViewMode("CHAT");
        viewModeRef.current = "CHAT";
      }
    }


    scenarioMutation.mutate({
      question: fullQuestion,
      mainCharacter: characterName,
      isFromSpeakerChip: true,
      languageCode:
        storyLanguage || i18n.language || countryConfig.languageCode || "ko",
      selectedCountry: selectedCountry,
      clientRequestId: hotTopicRequestId,
    });
  };

  const handleSelectAgent = async (agentId: number) => {
    // 수동 선택 시 pendingQuestion 초기화 (sample question 플로우가 아님)
    pendingQuestionRef.current = null;

    try {
      await fetch(`/api/embed/${embedCode}/select-agent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${guestToken}`,
          Origin: window.location.origin,
        },
        body: JSON.stringify({ agentId }),
      });

      setSelectedAgentId(agentId);
      setShowManageModal(false);

      await queryClient.invalidateQueries({
        queryKey: [`/api/embed/${embedCode}/agents`],
      });
      if (onAgentsUpdate) {
        onAgentsUpdate();
      }

      const agent = agents.find((a) => a.id === agentId);
      toast({
        title: "NODE 선택 완료",
        description: `${agent?.name} NODE로 전환되었습니다.`,
      });
    } catch (error) {
      toast({
        title: "오류",
        description: "NODE 선택에 실패했습니다.",
        variant: "destructive",
      });
    }
  };

  const handleCreateView = () => {
    if (!createViewInput.trim()) {
      toast({
        title: "오류",
        description: "NODE 이름을 입력해주세요.",
        variant: "destructive",
      });
      return;
    }

    // 수동 생성 시 pendingQuestion 초기화 (sample question 플로우가 아님)
    pendingQuestionRef.current = null;

    disambiguateMutation.mutate(createViewInput.trim());
    setCreateViewInput("");
    setShowManageModal(false);
  };

  const handleQuickCreate = (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (!quickCreateInput.trim()) {
      toast({
        title: "오류",
        description: "NODE 이름을 입력해주세요.",
        variant: "destructive",
      });
      return;
    }

    // 수동 생성 시 pendingQuestion 초기화 (sample question 플로우가 아님)
    pendingQuestionRef.current = null;

    // 상세 검색 모드인 경우 detailed-search API 호출
    if (showDetailedSearch && (occupation || affiliation || activePeriod)) {
      detailedSearchMutation.mutate({
        characterName: quickCreateInput.trim(),
        occupation: occupation.trim() || undefined,
        affiliation: affiliation.trim() || undefined,
        activePeriod: activePeriod.trim() || undefined,
      });
      setQuickCreateInput("");
    } else {
      // 기본 동명이인 검색
      disambiguateMutation.mutate(quickCreateInput.trim());
      setQuickCreateInput("");
    }
  };

  // 🎯 Step 204: 스크롤 이벤트 핸들러 - 사용자가 위로 스크롤했는지 감지
  // 사용자가 맨 아래에서 50px 이상 떨어져 있으면 "위로 스크롤함"으로 간주
  // 🎯 Step 204 Fix: 프로그래매틱 스크롤 중에는 무시 (자동 스크롤이 사용자 스크롤로 오인되는 것 방지)
  const handleScroll = useCallback(() => {
    // 프로그래매틱 스크롤 중이면 무시
    if (isProgrammaticScrollRef.current) return;

    const container = messagesContainerRef.current;
    if (!container) return;

    const { scrollTop, scrollHeight, clientHeight } = container;
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;

    // 사용자가 위로 스크롤한 경우 자동 스크롤 비활성화
    // 맨 아래로 돌아오면 다시 활성화
    userHasScrolledUpRef.current = !isAtBottom;

    // 🎬 V536.31: 사용자가 수동으로 스크롤하면 Scene 잠금 해제
    // 이것이 가장 신뢰할 수 있는 완료 신호 - 사용자가 스크롤을 원함
    if (activeSceneKeyRef.current !== null) {
      console.log(
        `[🎬 V536.31] User scrolled manually, releasing scene lock: ${activeSceneKeyRef.current}`,
      );
      sceneScrollLockActiveRef.current = false;
      activeSceneKeyRef.current = null;
    }
  }, []);

  // 🎯 Step 204 Fix: 안전한 스크롤 함수 - try/finally로 가드 보장 해제
  const safeScrollToBottom = useCallback(() => {
    // 🎬 V536.28: activeSceneKeyRef가 설정되어 있으면 즉시 종료
    // 이것이 가장 신뢰할 수 있는 가드 - Scene 스트리밍 중에는 무조건 차단
    // isWaitingForResponse와 독립적으로 작동
    if (activeSceneKeyRef.current !== null) {
      console.log(
        `[🎬 V536.28] safeScrollToBottom BLOCKED by activeSceneKey: ${activeSceneKeyRef.current}`,
      );
      return;
    }

    const container = messagesContainerRef.current;
    const endElement = messagesEndRef.current;

    // 🎯 Step 204: 컨테이너나 대상 엘리먼트 없으면 즉시 종료 (가드 설정 안함)
    if (!container || !endElement) {
      return;
    }

    // 🎯 Architect 지시: try/finally로 가드가 항상 해제되도록 보장
    isProgrammaticScrollRef.current = true;

    try {
      endElement.scrollIntoView({ behavior: "smooth" });

      // requestAnimationFrame 기반 가드 해제 - scrollTop이 안정화될 때까지 대기
      let lastScrollTop = container.scrollTop;
      let stableCount = 0;
      const maxIterations = 60; // 최대 1초 (60fps)
      let iterations = 0;

      const checkScrollStable = () => {
        iterations++;

        // 컨테이너가 사라진 경우 즉시 해제
        if (!messagesContainerRef.current) {
          isProgrammaticScrollRef.current = false;
          return;
        }

        const currentScrollTop = messagesContainerRef.current.scrollTop;

        if (currentScrollTop === lastScrollTop) {
          stableCount++;
          if (stableCount >= 3) {
            // 3프레임 연속 안정 시 완료
            isProgrammaticScrollRef.current = false;
            return;
          }
        } else {
          stableCount = 0;
          lastScrollTop = currentScrollTop;
        }

        if (iterations < maxIterations) {
          requestAnimationFrame(checkScrollStable);
        } else {
          // 타임아웃 시 강제 해제
          isProgrammaticScrollRef.current = false;
        }
      };

      requestAnimationFrame(checkScrollStable);
    } catch {
      // scrollIntoView 또는 RAF 실패 시 즉시 가드 해제
      isProgrammaticScrollRef.current = false;
    }
    // Note: RAF가 성공하면 RAF 내부에서 가드 해제됨
    // catch에서 예외 발생 시 가드 해제됨
  }, []);

  // 🎯 Step 204: 스크롤 이벤트 리스너 등록
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, [handleScroll]);

  // 🎬 Step 44 Fix: displayedMessages 변경 시 스크롤 (순차 표시와 연동)
  // 🎯 Step 204 v13: 메시지 ID 기반 세션 + AI 응답 래치
  // - responseSessionRef.active = false (히스토리 로드): 스크롤 안함
  // - responseSessionRef.active = true (새 응답 세션):
  //   - 새 메시지(id > lastSeenMessageId) 중 첫 AI 응답: 스크롤 후 래치 + 세션 종료
  //   - 이후: 완전 차단
  // 핵심: isWaitingForResponse와 독립적으로 작동하여 순차 표시 중에도 정상 동작
  const prevMessageCountRef = useRef(0);
  const scrollCountDuringLoadingRef = useRef(0);
  const sceneAnchorQueueRef = useRef<Array<{ index: number; key: string }>>([]); // 🎬 V536.29: FIFO 큐
  const processedSceneKeysRef = useRef<Set<string>>(new Set()); // 🎬 V536.29: 처리된 Scene 키 Set
  const sceneScrollLockActiveRef = useRef(false); // 🎬 V536.29: Scene 스크롤 잠금 플래그 (safeScrollToBottom 가드)
  const activeSceneKeyRef = useRef<string | null>(null); // 🎬 V536.29: 현재 스트리밍 중인 Scene 키
  const lockReleaseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  ); // 🎬 V536.29: debounce 기반 잠금 해제 타이머
  useEffect(() => {
    const currentCount = displayedMessages.length;
    const prevCount = prevMessageCountRef.current;

    // 🎬 V536.27: 개선된 Scene 스크롤 로직
    // 핵심: 새 Scene 헤더 도착 시 이전 잠금 해제 + 현재 Scene 잠금 활성화
    let forceSkipBottomScroll = false;

    // 🎬 V536.27: 스크롤 잠금이 활성화되어 있으면 즉시 차단
    if (sceneScrollLockActiveRef.current) {
      forceSkipBottomScroll = true;
    }

    // 🎬 V536.27: 모든 Scene 2+를 큐에 추가 (아직 처리되지 않은 것만)
    for (const scene of sceneHistory) {
      if (
        scene.sceneNumber > 1 &&
        typeof scene.messageStartIndex === "number"
      ) {
        const sceneKey = `${scene.sceneNumber}:${scene.messageStartIndex}`;

        // 이미 처리되었거나 큐에 있으면 스킵
        if (processedSceneKeysRef.current.has(sceneKey)) continue;
        if (sceneAnchorQueueRef.current.some((q) => q.key === sceneKey))
          continue;

        // 🎬 V536.27: 새 Scene 도착 = 이전 Scene 스트리밍 완료
        // 이전 Scene이 있었다면 잠금 해제 가능 상태로 전환
        if (
          activeSceneKeyRef.current !== null &&
          activeSceneKeyRef.current !== sceneKey
        ) {
          console.log(
            `[🎬 V536.27] New Scene ${scene.sceneNumber} arrived, previous Scene ${activeSceneKeyRef.current} streaming complete`,
          );
          // 이전 Scene은 완료되었으므로 잠금 해제 (새 Scene에서 다시 잠금)
        }

        // 큐에 추가 + 스크롤 잠금 활성화 + 현재 Scene 키 저장
        sceneAnchorQueueRef.current.push({
          index: scene.messageStartIndex,
          key: sceneKey,
        });
        sceneScrollLockActiveRef.current = true;
        activeSceneKeyRef.current = sceneKey;
        console.log(
          `[🎬 V536.27] Queued Scene anchor: index=${scene.messageStartIndex}, key=${sceneKey}, queueLength=${sceneAnchorQueueRef.current.length}, lock=ON`,
        );
      }
    }

    // 🎬 V536.26: 스크롤 잠금이 활성화되어 있으면 차단
    if (sceneScrollLockActiveRef.current) {
      forceSkipBottomScroll = true;
    }

    // 🎬 V536.26: while 루프로 모든 큐 항목 한 번에 처리
    let didSceneAnchorScroll = false;
    let pendingAnchorRetry = false;

    while (sceneAnchorQueueRef.current.length > 0) {
      const firstAnchor = sceneAnchorQueueRef.current[0];

      if (firstAnchor.index < currentCount) {
        const messageElement = document.querySelector(
          `[data-message-index="${firstAnchor.index}"]`,
        );
        if (messageElement) {
          isProgrammaticScrollRef.current = true;
          messageElement.scrollIntoView({ behavior: "smooth", block: "start" });
          console.log(
            `[🎬 V536.26] Scene anchor scroll to index ${firstAnchor.index}, key=${firstAnchor.key}`,
          );

          // 처리 완료: 큐에서 제거하고 Set에 추가 (스크롤 잠금은 유지!)
          sceneAnchorQueueRef.current.shift();
          processedSceneKeysRef.current.add(firstAnchor.key);
          didSceneAnchorScroll = true;
          forceSkipBottomScroll = true;

          setTimeout(() => {
            isProgrammaticScrollRef.current = false;
          }, 500);

          // 다음 항목도 처리 가능하면 계속 (단, DOM이 있어야 함)
          continue;
        } else {
          // DOM 미준비 - RAF로 재시도하고 루프 종료
          console.log(
            `[🎬 V536.26] DOM not ready for index ${firstAnchor.index}, will retry via RAF`,
          );
          pendingAnchorRetry = true;
          forceSkipBottomScroll = true;

          const savedAnchor = { ...firstAnchor };
          requestAnimationFrame(() => {
            const retryElement = document.querySelector(
              `[data-message-index="${savedAnchor.index}"]`,
            );
            if (
              retryElement &&
              sceneAnchorQueueRef.current[0]?.key === savedAnchor.key
            ) {
              isProgrammaticScrollRef.current = true;
              retryElement.scrollIntoView({
                behavior: "smooth",
                block: "start",
              });
              console.log(
                `[🎬 V536.26] Scene anchor scroll (RAF retry) to index ${savedAnchor.index}, key=${savedAnchor.key}`,
              );
              sceneAnchorQueueRef.current.shift();
              processedSceneKeysRef.current.add(savedAnchor.key);
              setTimeout(() => {
                isProgrammaticScrollRef.current = false;
              }, 500);
            }
          });
          break; // DOM 미준비 시 루프 종료
        }
      } else {
        // 메시지 미도착 - 대기 후 루프 종료
        console.log(
          `[🎬 V536.26] Anchor index ${firstAnchor.index} >= currentCount ${currentCount}, waiting for messages`,
        );
        pendingAnchorRetry = true;
        forceSkipBottomScroll = true;
        break;
      }
    }

    // 🎬 V536.29: 잠금 해제 조건
    // 1. sceneHistory가 비어있으면 즉시 상태 초기화
    if (
      sceneHistory.length === 0 &&
      (processedSceneKeysRef.current.size > 0 ||
        activeSceneKeyRef.current !== null)
    ) {
      console.log(
        `[🎬 V536.29] sceneHistory reset, clearing all state and releasing lock`,
      );
      processedSceneKeysRef.current.clear();
      sceneAnchorQueueRef.current = [];
      sceneScrollLockActiveRef.current = false;
      activeSceneKeyRef.current = null;
      if (lockReleaseTimeoutRef.current) {
        clearTimeout(lockReleaseTimeoutRef.current);
        lockReleaseTimeoutRef.current = null;
      }
    }

    // 🎬 V536.31: 세션 기반 잠금 해제 제거 - agentStreamingComplete 이벤트가 주 신호
    // 사용자 수동 스크롤도 보조 해제 방법으로 유지

    // 🎬 V536.17: Scene 앵커 관련이면 safeScrollToBottom 완전 차단
    const skipBottomScroll =
      didSceneAnchorScroll || pendingAnchorRetry || forceSkipBottomScroll;

    // 메시지 개수가 실제로 증가했을 때만 래치/스크롤 처리
    if (currentCount > prevCount) {
      // 🎯 Step 204 v13: 세션 확인 - 세션 외에는 스크롤 안함 (히스토리 로드 등)
      // 단, Scene 앵커 스크롤 관련이면 통과하여 래치 설정 진행
      if (!responseSessionRef.current.active && !skipBottomScroll) {
        prevMessageCountRef.current = currentCount;
        return;
      }

      // 🎯 Step 204 v13: 래치 확인 - 래치가 설정되면 스크롤 완전 차단 (Scene 앵커 관련 제외)
      if (firstResponseReceivedRef.current && !skipBottomScroll) {
        console.log(
          `[🎯 Step 204] Scroll BLOCKED (latch active, count=${currentCount})`,
        );
        prevMessageCountRef.current = currentCount;
        return;
      }

      // 사용자가 위로 스크롤한 경우에도 차단 (Scene 앵커 관련 제외)
      if (userHasScrolledUpRef.current && !skipBottomScroll) {
        console.log(`[🎯 Step 204] Scroll BLOCKED (user scrolled up)`);
        prevMessageCountRef.current = currentCount;
        return;
      }

      const newestMessage = displayedMessages[displayedMessages.length - 1];

      // 🎯 Step 204 v13: 새 메시지인지 확인 (id > lastSeenMessageId)
      const isNewMessage =
        newestMessage?.id &&
        newestMessage.id > responseSessionRef.current.lastSeenMessageId;

      // AI 메시지 판별:
      // 1. agentId 또는 agentName이 있으면 AI 메시지
      // 2. sender가 없고 content가 **로 시작하면 시나리오 AI 메시지
      const isNormalAIResponse =
        newestMessage?.agentId || newestMessage?.agentName;
      const isScenarioMessage =
        !newestMessage?.sender &&
        !newestMessage?.senderName &&
        newestMessage?.content?.startsWith("**");
      const isAIMessage = isNormalAIResponse || isScenarioMessage;

      // 앵커 티저(🎙️ 진행자)는 래치 설정하지 않음 - 토론 시작 전
      const isAnchorTeaser = newestMessage?.agentName === "🎙️ 진행자";

      // 🎬 V536.14: Scene 앵커 관련이면 safeScrollToBottom 건너뜀
      if (!skipBottomScroll) {
        scrollCountDuringLoadingRef.current++;
        safeScrollToBottom();
      }

      // 래치 설정 조건: 새 메시지 + AI 메시지 + 앵커 티저가 아닌 경우
      if (isNewMessage && isAIMessage && !isAnchorTeaser) {
        firstResponseReceivedRef.current = true;
        // 세션 종료: active = false, lastSeenMessageId 업데이트 (후속 스트리밍 청크 필터링용)
        responseSessionRef.current = {
          active: false,
          lastSeenMessageId: newestMessage.id,
        };
        console.log(
          `[🎯 Step 204] Scroll #${scrollCountDuringLoadingRef.current} + LATCH SET (AI response id=${newestMessage.id}, session ended)`,
        );
      } else if (!skipBottomScroll) {
        console.log(
          `[🎯 Step 204] Scroll #${scrollCountDuringLoadingRef.current} (no latch - user/teaser/old)`,
        );
      }
    }
    prevMessageCountRef.current = currentCount;
  }, [
    displayedMessages,
    safeScrollToBottom,
    sceneHistory,
    isWaitingForResponse,
  ]); // 🎬 V536.19: isWaitingForResponse 의존성 추가 (스트리밍 완료 감지)

  // 🎬 V536.17: V536.16 useEffect는 백업 역할 - displayedMessages에서 이미 처리하므로 비활성화
  // (displayedMessages useEffect에서 직접 sceneHistory 확인하여 타이밍 문제 해결)
  const prevLastSceneKeyRef = useRef("");
  useEffect(() => {
    if (sceneHistory.length === 0) {
      prevLastSceneKeyRef.current = "";
      return;
    }

    const lastScene = sceneHistory[sceneHistory.length - 1];
    const currentKey = `${lastScene.sceneNumber}:${lastScene.messageStartIndex}`;

    // V536.17: displayedMessages useEffect에서 이미 처리하므로 로그만 출력
    if (currentKey !== prevLastSceneKeyRef.current) {
      console.log(
        `[🎬 V536.17 BACKUP] sceneHistory changed - key="${currentKey}", length=${sceneHistory.length}`,
      );
    }

    prevLastSceneKeyRef.current = currentKey;
  }, [sceneHistory]);

  // 🎯 Step 16v2: 인디케이터 표시 시 스크롤
  // 🎯 Step 204 v13: 래치 전 + 세션 중에만 스크롤
  // 🎬 V536.10: pendingSceneAnchorRef 활성 시 차단
  useEffect(() => {
    if (
      isWaitingForResponse &&
      responseSessionRef.current.active &&
      !firstResponseReceivedRef.current &&
      !userHasScrolledUpRef.current &&
      pendingSceneAnchorRef.current === null
    ) {
      safeScrollToBottom();
    }
  }, [isWaitingForResponse, safeScrollToBottom]);

  // 🎯 Step 204 v13: 로딩 종료 시 세션 정리 (에러/타임아웃 등)
  // 조건: 로딩 종료 + 래치 미설정 + 메시지 큐 비어있음 → 에러/타임아웃 케이스
  // 순차 표시 중에는 큐에 메시지가 있으므로 정리되지 않음
  const prevIsWaitingRef = useRef(isWaitingForResponse);
  const sessionCleanupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  useEffect(() => {
    // 타이머 정리
    if (sessionCleanupTimerRef.current) {
      clearTimeout(sessionCleanupTimerRef.current);
      sessionCleanupTimerRef.current = null;
    }

    // isWaitingForResponse가 true → false로 변경됨
    if (prevIsWaitingRef.current && !isWaitingForResponse) {
      // 지연된 정리: 순차 표시 완료 후 정리 (500ms 후 큐 확인)
      sessionCleanupTimerRef.current = setTimeout(() => {
        // 래치가 이미 설정됐으면 (성공적으로 AI 응답 받음) 무시
        if (firstResponseReceivedRef.current) return;

        // 세션이 아직 활성이고 큐가 비어있으면 (에러/타임아웃) 정리
        if (
          responseSessionRef.current.active &&
          messageQueueRef.current.length === 0
        ) {
          console.log(
            `[🎯 Step 204] Session cleanup: no AI response received, clearing session`,
          );
          // active만 false로, lastSeenMessageId 보존 (히스토리가 새 메시지로 오인되지 않도록)
          responseSessionRef.current.active = false;
        }
      }, 500);
    }

    // 항상 ref 업데이트 (조건 블록 밖에서)
    prevIsWaitingRef.current = isWaitingForResponse;
  }, [isWaitingForResponse]);

  // Step 28+32: ID 기반 로딩 종료 - 저장된 ID보다 큰 AI 메시지가 도착하면 로딩 종료
  // 핵심: lastMessage.id > lastMessageIdWhenSent AND 마지막이 AI 응답
  // 장점: 시계 동기화 불필요, 서버 ID는 항상 순차적으로 증가
  // 초기값 -1: 빈 대화에서 첫 질문 시에도 정상 작동 (0 > -1 = true)
  // Step 32 수정: VERDICT 시나리오는 agentId/agentName 없이 senderId=null로 AI 메시지 구분
  // 🔧 Fix: 앵커 티저(🎙️ 진행자)는 Phase 1이므로 로딩 유지, Phase 2 토론 턴이 도착해야 종료
  useEffect(() => {
    if (isWaitingForResponse && lastMessageIdWhenSent.current >= 0) {
      const lastMessage = messages[messages.length - 1];

      // AI 응답 확인:
      // 1. agentId 또는 agentName이 있으면 AI 메시지 (일반 채팅)
      // 2. sender가 null/undefined이고 content에 캐릭터 형식(**이모지 이름**)이 있으면 VERDICT 시나리오 메시지
      const isNormalAIResponse = lastMessage?.agentId || lastMessage?.agentName;
      const isScenarioMessage =
        !lastMessage?.sender &&
        !lastMessage?.senderName &&
        lastMessage?.content?.startsWith("**");
      const isAIResponse = isNormalAIResponse || isScenarioMessage;

      // 🔧 Fix: 앵커 티저(🎙️ 진행자)가 도착한 경우 로딩 유지 (Phase 2 대기)
      // agentName이 "🎙️ 진행자"이면 아직 토론 턴이 오지 않은 것
      const isAnchorTeaser = lastMessage?.agentName === "🎙️ 진행자";

      // 저장된 ID보다 큰 새 AI 메시지가 도착했으면 로딩 종료 (앵커 티저 제외)
      if (
        isAIResponse &&
        !isAnchorTeaser &&
        lastMessage?.id &&
        lastMessage.id > lastMessageIdWhenSent.current
      ) {
        console.log(
          `[🔄 LOADING END] Step 32: New AI message! (storedId: ${lastMessageIdWhenSent.current}, newId: ${lastMessage.id}, isScenario: ${isScenarioMessage})`,
        );
        setIsWaitingForResponse(false);
        isWaitingForResponseRef.current = false;
        lastMessageIdWhenSent.current = -1; // 리셋 (-1 = 미설정)
      } else if (
        isAnchorTeaser &&
        lastMessage?.id &&
        lastMessage.id > lastMessageIdWhenSent.current
      ) {
        console.log(
          `[🔄 LOADING CONTINUE] Anchor teaser arrived, waiting for Phase 2 debate turns...`,
        );
      }
    }
  }, [messages, isWaitingForResponse]);

  // 🎯 Step 99 v3: 개선된 타임아웃 처리 (백엔드와 동기화)
  // - 60초: "응답이 지연되고 있습니다" 경고 표시 (요청당 1회만)
  // - 120초: 최종 타임아웃 (백엔드 처리 시간 고려)
  useEffect(() => {
    if (!isWaitingForResponse) {
      // 로딩 종료 시 경고 플래그 리셋
      hasShownTimeoutWarning.current = false;
      return;
    }

    // 60초 후 경고 메시지 (요청당 1회만 표시)
    const warningId = setTimeout(() => {
      if (!hasShownTimeoutWarning.current) {
        hasShownTimeoutWarning.current = true;
        toast({
          title: t("toast.responseDelayed"),
          description: t("toast.pleaseWait"),
        });
      }
    }, 60000);

    // 120초 후 최종 타임아웃 (백엔드 처리 시간 고려)
    const timeoutId = setTimeout(() => {
      setIsWaitingForResponse(false);
      isWaitingForResponseRef.current = false;
      lastMessageIdWhenSent.current = -1; // Step 28: 타임아웃 시 리셋 (-1 = 미설정)
      hasShownTimeoutWarning.current = false;
      toast({
        title: t("toast.timeout"),
        description: t("toast.errorGenerating"),
        variant: "destructive",
      });
    }, 120000); // 120초 (Step 99 v3)

    return () => {
      clearTimeout(warningId);
      clearTimeout(timeoutId);
    };
  }, [isWaitingForResponse]);

  const formatMessageTime = (dateString: string) => {
    const messageDate = new Date(dateString);
    return messageDate.toLocaleTimeString(getUITranslation("locale"), {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // 🎭 하단 버튼: Perspectives만 표시 (trending topics fallback 제거)
  // 🎬 V160.9: messages가 비어있으면 displayedMessages에서 마지막 메시지 가져오기 (불러온 팬픽 지원)
  const lastMessage =
    messages.length > 0
      ? messages[messages.length - 1]
      : displayedMessages[displayedMessages.length - 1];
  const lastMessagePerspectives =
    lastMessage?.id && lastMessage.agentId
      ? perspectivesByMessage[lastMessage.id]
      : undefined;

  // ✅ perspectives가 있을 때만 표시 (trending topics로 fallback 안함)
  const randomExamples =
    lastMessagePerspectives && lastMessagePerspectives.length > 0
      ? lastMessagePerspectives.map((p) => ({
          id: `perspective-${p.name}`,
          title: `${p.name} (${p.role})`,
          iconEmoji: "",
          persona: p,
        }))
      : []; // trending topics 제거 - suggestion_chips만 사용

  // 🎬 V520.22: HOME 뷰 3-프레임 레이아웃용 액션 바 (하단 고정)
  // 🎬 V521.3: 드롭다운 'custom' 상태 + 빈 텍스트도 빈 필드로 간주
  const renderScenarioActionBar = () => {
    // 🛡️ V520.21.3: V2 모드에서는 scenarioOptionsV2의 드롭다운 값도 고려
    // time/location이 V2 드롭다운에서 선택되었으면 빈 필드가 아님
    const hasTimeValue = isHomeV2Enabled()
      ? (scenarioOptionsV2.time && scenarioOptionsV2.time !== "custom") ||
        scenarioOptionsV2.timeCustom?.trim()
      : scenarioFields.time.trim();
    const hasLocationValue = isHomeV2Enabled()
      ? (scenarioOptionsV2.location &&
          scenarioOptionsV2.location !== "custom") ||
        scenarioOptionsV2.locationCustom?.trim()
      : scenarioFields.location.trim();

    // 하단 5곳 빈 필드 체크 (coreSituation, time, location, worldview, plot)
    const hasEmptyBottomFields =
      !scenarioFields.coreSituation?.trim() ||
      !hasTimeValue ||
      !hasLocationValue ||
      !scenarioFields.worldview.trim() ||
      !scenarioFields.plot.trim();

    // 드롭다운 'custom' 상태이면서 커스텀 텍스트 비어있는 경우
    const hasEmptyDropdowns =
      isHomeV2Enabled() &&
      ((scenarioOptionsV2.relationship === "custom" &&
        !scenarioOptionsV2.relationshipCustom?.trim()) ||
        (scenarioOptionsV2.location === "custom" &&
          !scenarioOptionsV2.locationCustom?.trim()) ||
        (scenarioOptionsV2.time === "custom" &&
          !scenarioOptionsV2.timeCustom?.trim()) ||
        (scenarioOptionsV2.hook === "custom" &&
          !scenarioOptionsV2.hookCustom?.trim()) ||
        (scenarioOptionsV2.trope === "custom" &&
          !scenarioOptionsV2.tropeCustom?.trim()) ||
        (scenarioOptionsV2.tone === "custom" &&
          !scenarioOptionsV2.toneCustom?.trim()) ||
        (scenarioOptionsV2.style === "custom" &&
          !scenarioOptionsV2.styleCustom?.trim()));

    const hasEmptyFields = hasEmptyBottomFields || hasEmptyDropdowns;
    const hasMinChars = characterInputChips.length >= 1;
    const hasGenre = !!selectedGenre;

    return (
      <div
        className="flex items-center gap-3"
        data-testid="scenario-action-bar"
      >
        {/* 왼쪽: 내 보관함 버튼 */}
        <button
          type="button"
          onClick={() => setShowFanficLibrary(true)}
          className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg font-medium transition-all bg-white/80 border border-pink-400 text-pink-600 hover:bg-white hover:border-pink-500 flex-shrink-0"
          data-testid="button-fanfic-library-footer"
        >
          <Heart className="w-4 h-4" />
          <span className="text-sm">
            {savedFanficsList.length > 0
              ? `${t("callnask:actions.archive")} (${savedFanficsList.length})`
              : t("callnask:actions.archive")}
          </span>
        </button>

        {/* 오른쪽: AI 채우기 또는 NEXT 버튼 */}
        {hasEmptyFields ? (
          <button
            type="button"
            onClick={() => {
              // --- 🚀 GA4 하단 유도 버튼 추적 ---
              try {
                if (window.gtag) {
                  window.gtag("event", "click_ai_autofill_footer", {
                    event_category: "engagement",
                    location: "footer_sticky_bar",
                    selected_genre: selectedGenre || "none",
                  });
                  console.log("✅ GA4: 하단 보라색 버튼 클릭 전송!");
                }
              } catch (e) {
                console.error("GA4 Error:", e);
              }
              // 기존 기능 실행
              requestScenarioAutoRecommend();
            }}
            disabled={
              scenarioAutoRecommendCooldown > 0 || isScenarioFieldsLoading
            }
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg font-medium transition-all ${
              scenarioAutoRecommendCooldown > 0 || isScenarioFieldsLoading
                ? "bg-slate-700 text-slate-500 cursor-not-allowed"
                : "bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white shadow-lg"
            }`}
            data-testid="button-scenario-auto-recommend-footer"
          >
            {isScenarioFieldsLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>...</span>
              </>
            ) : scenarioAutoRecommendCooldown > 0 ? (
              <span>⏱️ {formatCooldown(scenarioAutoRecommendCooldown)}</span>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{t("callnask:actions.aiFill")}</span>
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            disabled={!hasMinChars || !hasGenre}
            onClick={() => {
              // --- 🚀 GA4 최종 전환(NEXT) 추적 시작 ---
              try {
                if (window.gtag) {
                  window.gtag("event", "click_next_step", {
                    event_category: "conversion",
                    step: "complete_story_setup",
                    is_ai_used: !!fanficOptions.aiSuggested, // AI를 썼는지 여부
                    selected_genre: selectedGenre || "none", // 선택된 장르
                    character_count: characterInputChips.length, // 캐릭터 수
                  });
                  console.log("✅ GA4: click_next_step 이벤트 전송 성공!");
                }
              } catch (e) {
                console.error("❌ GA4 전환 추적 오류:", e);
              }
              // --- 🚀 GA4 추적 끝 ---
              // 🌍 V530.3: Multi-language genre labels based on selectedCountry
              const genreLabelsByLang: Record<
                string,
                Record<string, string>
              > = {
                ko: {
                  romance: "로맨스",
                  possession: "빙의",
                  regression: "회귀",
                  office: "오피스",
                  school: "학원물",
                  fantasy: "판타지",
                  comedy: "코미디",
                  fanfic: "팬픽",
                },
                en: {
                  romance: "Romance",
                  possession: "Possession",
                  regression: "Regression",
                  office: "Office",
                  school: "School",
                  fantasy: "Fantasy",
                  comedy: "Comedy",
                  fanfic: "Fanfic",
                },
                ja: {
                  romance: "ロマンス",
                  possession: "憑依",
                  regression: "回帰",
                  office: "オフィス",
                  school: "学園",
                  fantasy: "ファンタジー",
                  comedy: "コメディ",
                  fanfic: "二次創作",
                },
                zh: {
                  romance: "浪漫",
                  possession: "附身",
                  regression: "回归",
                  office: "办公室",
                  school: "校园",
                  fantasy: "奇幻",
                  comedy: "喜剧",
                  fanfic: "同人",
                },
                es: {
                  romance: "Romance",
                  possession: "Posesión",
                  regression: "Regresión",
                  office: "Oficina",
                  school: "Escuela",
                  fantasy: "Fantasía",
                  comedy: "Comedia",
                  fanfic: "Fanfic",
                },
                pt: {
                  romance: "Romance",
                  possession: "Possessão",
                  regression: "Regressão",
                  office: "Escritório",
                  school: "Escola",
                  fantasy: "Fantasia",
                  comedy: "Comédia",
                  fanfic: "Fanfic",
                },
                th: {
                  romance: "โรแมนติก",
                  possession: "สิง",
                  regression: "ย้อนเวลา",
                  office: "ออฟฟิศ",
                  school: "โรงเรียน",
                  fantasy: "แฟนตาซี",
                  comedy: "ตลก",
                  fanfic: "แฟนฟิค",
                },
                hi: {
                  romance: "रोमांस",
                  possession: "कब्ज़ा",
                  regression: "प्रतिगमन",
                  office: "कार्यालय",
                  school: "स्कूल",
                  fantasy: "कल्पना",
                  comedy: "कॉमेडी",
                  fanfic: "फैनफिक",
                },
                ru: {
                  romance: "Романтика",
                  possession: "Одержимость",
                  regression: "Регрессия",
                  office: "Офис",
                  school: "Школа",
                  fantasy: "Фэнтези",
                  comedy: "Комедия",
                  fanfic: "Фанфик",
                },
              };
              const countryToLang: Record<string, string> = {
                kr: "ko",
                us: "en",
                jp: "ja",
                cn: "zh",
                tw: "zh",
                es: "es",
                mx: "es",
                pt: "pt",
                br: "pt",
                th: "th",
                in: "hi",
                ru: "ru",
                ph: "en",
              };
              const derivedLang =
                countryToLang[selectedCountry?.toLowerCase() || ""] || "en";
              const genreLabelMap =
                genreLabelsByLang[derivedLang] || genreLabelsByLang["en"];
              const genreLabel =
                genreLabelMap[selectedGenre] ||
                genreLabelMap["fanfic"] ||
                "Fanfic";
              // V558: topic uses characters + genre for AI, but title is auto-generated separately
              const topic = messageInput.trim() || 
                (characterInputChips.length > 0 ? characterInputChips.join(", ") + " " + genreLabel : genreLabel);
              // V558: Auto-generate title immediately when starting scenario
              const existingTitlesForNext = getSavedFanfics().map(f => f.title);
              const autoTitleForNext = generateAutoTitle(existingTitlesForNext);
              setScenarioFields(prev => ({ ...prev, title: autoTitleForNext }));
              console.log(
                "[V128.0] NEXT clicked - starting scenario directly:",
                {
                  characters: characterInputChips,
                  genre: selectedGenre,
                  topic,
                },
              );
              // V557: title은 저장 시 자동 생성 - NEXT 클릭 시 설정하지 않음
              submitQuestion(topic, false, characterInputChips[0]);
            }}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg font-medium transition-all ${
              !hasMinChars || !hasGenre
                ? "bg-slate-700 text-slate-500 cursor-not-allowed"
                : "bg-gradient-to-r from-purple-600 to-fuchsia-500 hover:from-purple-500 hover:to-fuchsia-400 text-white font-bold shadow-xl shadow-purple-500/40 ring-2 ring-white/50"
            }`}
            data-testid="button-next-to-chat-footer"
          >
            <span>{t("callnask:actions.next")}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    );
  };

  // 검색 입력 폼 렌더링 함수 (컴포넌트 아닌 함수로 변경하여 포커스 유지)
  // isFollowUp: true이면 채팅 중 추가 질문 모드
  // hideActionBar: true이면 하단 액션 바 숨김 (3-프레임 레이아웃에서 푸터로 분리)
  const renderSearchInputForm = (
    isFollowUp: boolean,
    hideActionBar: boolean = false,
  ) => (
    <form
      onSubmit={handleSubmit}
      data-testid="chat-form"
      className="flex flex-col gap-3 p-3 bg-slate-900 rounded-lg border border-slate-700"
    >
      {/* 🎬 V521.1: HOME V2 - 새 폼 UI (Feature Flag) - 순서: 인물 → +19 → 장르 → 드롭다운 */}
      {!isFollowUp && isHomeV2Enabled() && (
        <>
          {/* 1. Characters (인물) - 맨 위 */}
          <div className="space-y-2">
            <label className="text-sm text-slate-400 font-medium">
              🎭 {t("callnask:characters.title")}
            </label>
            <div className="flex flex-wrap gap-2 items-center">
              {characterInputChips.map((char, idx) => (
                <div
                  key={`char-chip-v2-${idx}`}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-purple-600/30 to-pink-600/30 border border-purple-500/50 rounded-full text-sm text-white"
                  data-testid={`chip-character-v2-${idx}`}
                  title={
                    char !== parseCharacterDisplayName(char) ? char : undefined
                  }
                >
                  <span>{parseCharacterDisplayName(char)}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setCharacterInputChips((prev) =>
                        prev.filter((_, i) => i !== idx),
                      )
                    }
                    className="w-4 h-4 flex items-center justify-center hover:bg-white/20 rounded-full transition-colors"
                    data-testid={`button-remove-character-v2-${idx}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              <input
                type="text"
                value={characterInputValue}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value.includes(",")) {
                    const parts = value
                      .split(",")
                      .map((p) => p.trim())
                      .filter((p) => p.length > 0);
                    if (parts.length > 0) {
                      setCharacterInputChips((prev) => [...prev, ...parts]);
                      setCharacterInputValue("");
                      return;
                    }
                  }
                  setCharacterInputValue(value);
                }}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === "Enter" && characterInputValue.trim()) {
                    e.preventDefault();
                    setCharacterInputChips((prev) => [
                      ...prev,
                      characterInputValue.trim(),
                    ]);
                    setCharacterInputValue("");
                  } else if (
                    e.key === "Backspace" &&
                    !characterInputValue &&
                    characterInputChips.length > 0
                  ) {
                    setCharacterInputChips((prev) => prev.slice(0, -1));
                  }
                }}
                placeholder={
                  characterInputChips.length === 0
                    ? t("callnask:characters.placeholder")
                    : t("callnask:characters.addMore")
                }
                className="flex-1 min-w-[120px] px-3 py-1.5 bg-slate-800 border border-slate-600 rounded-full text-sm text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
                data-testid="input-character-v2"
              />
              <button
                type="button"
                onClick={() => {
                  if (!hasPersona) {
                    setShowUserPersonaModal(true);
                    return;
                  }
                  const meTranslation = t("callnask:characters.me");
                  const meLabel = `${meTranslation}(${userPersona.alias})`;
                  if (
                    !characterInputChips.includes(meLabel) &&
                    !characterInputChips.some((c) =>
                      c.startsWith(`${meTranslation}(`),
                    )
                  ) {
                    setCharacterInputChips((prev) => [...prev, meLabel]);
                  }
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                  hasPersona &&
                  characterInputChips.some((c) =>
                    c.startsWith(`${t("callnask:characters.me")}(`),
                  )
                    ? "bg-cyan-600/30 border border-cyan-500/50 text-cyan-400 cursor-not-allowed"
                    : hasPersona
                      ? "bg-gradient-to-r from-cyan-600/30 to-blue-600/30 border border-cyan-500/50 text-cyan-400 hover:from-cyan-500/40 hover:to-blue-500/40"
                      : "bg-slate-700 border border-slate-600 text-slate-400 hover:bg-slate-600"
                }`}
                disabled={
                  hasPersona &&
                  characterInputChips.some((c) =>
                    c.startsWith(`${t("callnask:characters.me")}(`),
                  )
                }
                data-testid="button-add-me-v2"
              >
                <User className="w-3.5 h-3.5" />
                <span>
                  {hasPersona
                    ? t("callnask:characters.addMe")
                    : t("callnask:characters.setProfile")}
                </span>
              </button>
              {/* V543.1: 프로필 편집 버튼 - 프로필 설정된 경우에만 표시 */}
              {hasPersona && (
                <button
                  type="button"
                  onClick={() => setShowUserPersonaModal(true)}
                  className="flex items-center justify-center w-8 h-8 rounded-full bg-slate-700 border border-slate-600 text-slate-400 hover:bg-slate-600 hover:text-cyan-400 transition-all"
                  title={t("callnask:characters.editProfile")}
                  data-testid="button-edit-profile-v2"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* V523: +19 토글이 ScenarioDropdowns 내부 드롭다운 그리드로 이동됨 */}

          {/* 2. Genre Buttons - 인물 다음 */}
          <div className="flex flex-wrap gap-2">
            {[
              { value: "romance", label: t("callnask:genres.romance") },
              { value: "possession", label: t("callnask:genres.possession") },
              { value: "regression", label: t("callnask:genres.regression") },
              { value: "office", label: t("callnask:genres.office") },
              { value: "school", label: t("callnask:genres.school") },
              { value: "fantasy", label: t("callnask:genres.fantasy") },
              { value: "comedy", label: t("callnask:genres.comedy") },
              { value: "other", label: t("callnask:genres.other") },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  const newGenre = option.value as GenreValue;
                  const autoFill = GENRE_AUTO_FILL[newGenre];
                  setScenarioOptionsV2((prev) => ({
                    ...prev,
                    genre: newGenre,
                    ...autoFill,
                  }));
                  setSelectedGenre(newGenre as ScenarioGenre);
                }}
                disabled={isWaitingForResponse}
                className={`px-3 py-1.5 rounded-full text-sm transition-all ${
                  scenarioOptionsV2.genre === option.value
                    ? "bg-gradient-to-r from-purple-500 to-purple-400 text-white font-medium ring-2 ring-purple-400/50"
                    : "bg-[#1a1f2e] text-gray-300 hover:bg-gray-700"
                }`}
                data-testid={`genre-v2-${option.value}`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {/* 4. Dropdowns - 장르 다음 (hideGenreAndAdult=true) */}
          <ScenarioDropdowns
            value={scenarioOptionsV2}
            onChange={(newOptions) => {
              setScenarioOptionsV2(newOptions);
              if (newOptions.genre !== scenarioOptionsV2.genre) {
                setSelectedGenre(newOptions.genre as ScenarioGenre);
              }
              if (newOptions.adultContent !== fanficOptions.adultContent) {
                setFanficOptions((prev) => ({
                  ...prev,
                  adultContent: newOptions.adultContent,
                }));
              }
            }}
            disabled={isWaitingForResponse}
            hideGenreAndAdult={true}
          />
        </>
      )}

      {/* 🎬 V128.0: UI 재구성 - 1. 장르 선택 (최상단) - 기존 UI (V1) */}
      {!isFollowUp && !isHomeV2Enabled() && (
        <div className="space-y-2">
          <label className="text-sm text-slate-400 font-medium">🎬 Genre</label>
          <div className="flex flex-wrap gap-2">
            {[
              {
                id: "romance" as ScenarioGenre,
                labelKey: "genres.romance",
                icon: "💕",
                color: "from-pink-600/30 to-rose-600/30 border-pink-500/50",
              },
              {
                id: "regression" as ScenarioGenre,
                labelKey: "genres.regression",
                icon: "🔄",
                color:
                  "from-purple-600/30 to-violet-600/30 border-purple-500/50",
              },
              {
                id: "office" as ScenarioGenre,
                labelKey: "genres.office",
                icon: "🏢",
                color: "from-slate-600/30 to-gray-600/30 border-slate-500/50",
              },
              {
                id: "fantasy" as ScenarioGenre,
                labelKey: "genres.fantasy",
                icon: "🧙",
                color: "from-indigo-600/30 to-blue-600/30 border-indigo-500/50",
              },
              {
                id: "comedy" as ScenarioGenre,
                labelKey: "genres.comedy",
                icon: "😂",
                color:
                  "from-yellow-600/30 to-amber-600/30 border-yellow-500/50",
              },
              {
                id: "fanfic" as ScenarioGenre,
                labelKey: "genres.other",
                icon: "📝",
                color:
                  "from-emerald-600/30 to-teal-600/30 border-emerald-500/50",
              },
            ].map((genre) => (
              <button
                key={genre.id}
                type="button"
                onClick={() =>
                  setSelectedGenre((prev) =>
                    prev === genre.id ? null : genre.id,
                  )
                }
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  selectedGenre === genre.id
                    ? `bg-gradient-to-r ${genre.color} text-white ring-2 ring-white/30`
                    : "bg-slate-800 border border-slate-600 text-slate-300 hover:bg-slate-700"
                }`}
                data-testid={`button-genre-${genre.id}`}
              >
                <span>{genre.icon}</span>
                <span>{t("callnask:" + genre.labelKey)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 📖 V144.0: 5-Tier Fanfic Options - 팬픽/코미디 장르 전용 (V1 UI) */}
      {!isFollowUp &&
        !isHomeV2Enabled() &&
        selectedGenre &&
        isCreativeGenreFE(selectedGenre) && (
          <div className="space-y-3 p-3 bg-slate-800/50 rounded-lg border border-purple-500/30">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <label className="text-sm text-purple-400 font-medium">
                  📖 창작 옵션 (V520.0)
                </label>
                {/* 🔒 V520.8: 스타일 잠금 토글 */}
                <button
                  type="button"
                  onClick={() => setStyleLocked((prev) => !prev)}
                  className={`flex items-center gap-1 px-2 py-0.5 text-xs rounded-full transition-all ${
                    styleLocked
                      ? "bg-amber-600/50 text-amber-200 ring-1 ring-amber-400/50"
                      : "bg-slate-700/50 text-slate-400 hover:bg-slate-600/50"
                  }`}
                  title={
                    styleLocked
                      ? "스타일 잠금 해제"
                      : "현재 스타일 고정 (옵션 변경 방지 + AI 문체 일관성)"
                  }
                  data-testid="button-style-lock"
                >
                  {styleLocked ? "🔒" : "🔓"} {styleLocked ? "잠금" : "고정"}
                </button>
                {/* 💾 V520.8: 스타일 스냅샷 저장/복원 */}
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const snapshot = {
                        fanficOptions,
                        savedAt: new Date().toISOString(),
                      };
                      localStorage.setItem(
                        "lobo_style_snapshot",
                        JSON.stringify(snapshot),
                      );
                      toast({
                        title: "스타일 저장됨",
                        description: "현재 창작 옵션이 저장되었습니다.",
                      });
                    } catch (e) {
                      toast({
                        title: "저장 실패",
                        description: "스타일을 저장할 수 없습니다.",
                        variant: "destructive",
                      });
                    }
                  }}
                  className="flex items-center gap-1 px-2 py-0.5 text-xs rounded-full bg-blue-600/30 text-blue-300 hover:bg-blue-600/50 transition-all"
                  title="현재 창작 옵션을 저장"
                  data-testid="button-style-save"
                >
                  💾 저장
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const saved = localStorage.getItem("lobo_style_snapshot");
                      if (!saved) {
                        toast({
                          title: "저장된 스타일 없음",
                          description: "먼저 스타일을 저장해주세요.",
                          variant: "destructive",
                        });
                        return;
                      }
                      const snapshot = JSON.parse(saved);
                      if (snapshot.fanficOptions) {
                        setFanficOptions(snapshot.fanficOptions);
                        setStyleLocked(true);
                        toast({
                          title: "스타일 복원됨",
                          description:
                            "저장된 창작 옵션이 복원되고 잠금되었습니다.",
                        });
                      }
                    } catch (e) {
                      toast({
                        title: "복원 실패",
                        description: "스타일을 복원할 수 없습니다.",
                        variant: "destructive",
                      });
                    }
                  }}
                  className="flex items-center gap-1 px-2 py-0.5 text-xs rounded-full bg-green-600/30 text-green-300 hover:bg-green-600/50 transition-all"
                  title="저장된 창작 옵션 복원"
                  data-testid="button-style-load"
                >
                  📂 불러오기
                </button>
              </div>
              {/* 🎨 V520.1: 스마트 AI 채우기 버튼 - 빈 필드만 채움 */}
              <button
                type="button"
                onClick={() => {
                  // --- 🚀 GA4 상세 추적 코드 시작 ---
                  try {
                    const autoFilledList = [];
                    if (
                      !(
                        fanficOptions.tone &&
                        (Array.isArray(fanficOptions.tone)
                          ? fanficOptions.tone.length > 0
                          : true)
                      )
                    )
                      autoFilledList.push("tone");
                    if (
                      !(
                        fanficOptions.style &&
                        (Array.isArray(fanficOptions.style)
                          ? fanficOptions.style.length > 0
                          : true)
                      )
                    )
                      autoFilledList.push("style");
                    if (
                      !(
                        fanficOptions.plot &&
                        (Array.isArray(fanficOptions.plot)
                          ? fanficOptions.plot.length > 0
                          : true)
                      )
                    )
                      autoFilledList.push("plot");
                    if (
                      !(
                        fanficOptions.trope &&
                        (Array.isArray(fanficOptions.trope)
                          ? fanficOptions.trope.length > 0
                          : true)
                      )
                    )
                      autoFilledList.push("trope");

                    window.gtag("event", "click_ai_autofill", {
                      event_category: "engagement",
                      selected_genre: selectedGenre, // 장르 (로맨스, 판타지 등)
                      filled_fields_list: autoFilledList.join(","), // 채워진 필드 목록 (예: "tone,plot")
                      filled_count: autoFilledList.length, // 몇 개나 채웠는지
                      is_fully_automated: autoFilledList.length === 4, // 4개 다 비어있었는지 여부
                    });
                  } catch (e) {
                    console.error("GA4 Error:", e);
                  }
                  // --- 🚀 GA4 상세 추적 코드 끝 ---

                  // 빈 필드가 있는지 확인
                  const hasTone =
                    fanficOptions.tone &&
                    (Array.isArray(fanficOptions.tone)
                      ? fanficOptions.tone.length > 0
                      : true);
                  const hasStyle =
                    fanficOptions.style &&
                    (Array.isArray(fanficOptions.style)
                      ? fanficOptions.style.length > 0
                      : true);
                  const hasPlot =
                    fanficOptions.plot &&
                    (Array.isArray(fanficOptions.plot)
                      ? fanficOptions.plot.length > 0
                      : true);
                  const hasTrope =
                    fanficOptions.trope &&
                    (Array.isArray(fanficOptions.trope)
                      ? fanficOptions.trope.length > 0
                      : true);

                  // 모든 필드가 채워져 있으면 아무것도 하지 않음
                  if (hasTone && hasStyle && hasPlot && hasTrope) {
                    return;
                  }

                  // AI 추천 - 빈 필드만 채움
                  const suggestions: FanficOptions["aiSuggested"] = {
                    ...fanficOptions.aiSuggested,
                  };
                  const newOptions = { ...fanficOptions };

                  // 장르별 추천 로직 (V520.18: 'school' 추가)
                  const genrePresets: Record<
                    ScenarioGenre,
                    {
                      tone: FanficToneValue;
                      style: FanficStyleValue;
                      plot: FanficPlotValue;
                      trope: FanficTropeValue;
                    }
                  > = {
                    romance: {
                      tone: "romantic",
                      style: "dialogue",
                      plot: "confession",
                      trope: "mutual_pining",
                    },
                    regression: {
                      tone: "dramatic",
                      style: "internal",
                      plot: "revenge",
                      trope: "second_chance",
                    },
                    office: {
                      tone: "tender",
                      style: "cinematic",
                      plot: "misunderstanding",
                      trope: "fake_dating",
                    },
                    fantasy: {
                      tone: "suspenseful",
                      style: "descriptive",
                      plot: "revelation",
                      trope: "forbidden_love",
                    },
                    comedy: {
                      tone: "chaotic",
                      style: "dialogue",
                      plot: "misunderstanding",
                      trope: "fake_dating",
                    },
                    fanfic: {
                      tone: "fluff",
                      style: "descriptive",
                      plot: "slice_of_life",
                      trope: "hurt_comfort",
                    },
                    school: {
                      tone: "romantic",
                      style: "dialogue",
                      plot: "confession",
                      trope: "childhood_friends",
                    },
                  };

                  const preset = genrePresets[selectedGenre];

                  // 빈 필드만 채움
                  if (!hasTone) {
                    newOptions.tone = [preset.tone];
                    suggestions.tone = [preset.tone];
                  }
                  if (!hasStyle) {
                    newOptions.style = [preset.style];
                    suggestions.style = [preset.style];
                  }
                  if (!hasPlot) {
                    newOptions.plot = [preset.plot];
                    suggestions.plot = [preset.plot];
                  }
                  if (!hasTrope) {
                    newOptions.trope = [preset.trope];
                    suggestions.trope = [preset.trope];
                  }

                  newOptions.aiSuggested = suggestions;
                  setFanficOptions(newOptions);
                }}
                disabled={
                  fanficOptions.tone &&
                  (Array.isArray(fanficOptions.tone)
                    ? fanficOptions.tone.length > 0
                    : true) &&
                  fanficOptions.style &&
                  (Array.isArray(fanficOptions.style)
                    ? fanficOptions.style.length > 0
                    : true) &&
                  fanficOptions.plot &&
                  (Array.isArray(fanficOptions.plot)
                    ? fanficOptions.plot.length > 0
                    : true) &&
                  fanficOptions.trope &&
                  (Array.isArray(fanficOptions.trope)
                    ? fanficOptions.trope.length > 0
                    : true)
                }
                className={`px-2 py-1 text-xs rounded border transition-all ${
                  fanficOptions.tone &&
                  (Array.isArray(fanficOptions.tone)
                    ? fanficOptions.tone.length > 0
                    : true) &&
                  fanficOptions.style &&
                  (Array.isArray(fanficOptions.style)
                    ? fanficOptions.style.length > 0
                    : true) &&
                  fanficOptions.plot &&
                  (Array.isArray(fanficOptions.plot)
                    ? fanficOptions.plot.length > 0
                    : true) &&
                  fanficOptions.trope &&
                  (Array.isArray(fanficOptions.trope)
                    ? fanficOptions.trope.length > 0
                    : true)
                    ? "bg-slate-700/30 text-slate-500 border-slate-600/30 cursor-not-allowed"
                    : "bg-violet-600/30 hover:bg-violet-600/50 text-violet-300 border-violet-500/50"
                }`}
                data-testid="button-ai-autofill"
              >
                ✨ AI 채우기
              </button>
            </div>

            {/* 🎯 V151.0: 복수 선택 지원 헬퍼 함수 */}
            {/* Tone 선택 (복수 선택 가능 - 최대 2개) */}
            <div className="space-y-1">
              <span className="text-xs text-slate-500">
                분위기 (Tone) <span className="text-purple-400">최대 2개</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    id: "fluff" as FanficToneValue,
                    label: "달달한",
                    icon: "🍬",
                  },
                  { id: "angst" as FanficToneValue, label: "슬픈", icon: "💔" },
                  {
                    id: "crack" as FanficToneValue,
                    label: "유쾌한",
                    icon: "🤣",
                  },
                  {
                    id: "romantic" as FanficToneValue,
                    label: "로맨틱",
                    icon: "💗",
                  },
                  {
                    id: "dramatic" as FanficToneValue,
                    label: "극적인",
                    icon: "🎭",
                  },
                  {
                    id: "sensual" as FanficToneValue,
                    label: "관능적",
                    icon: "🔥",
                  },
                  {
                    id: "melancholy" as FanficToneValue,
                    label: "피폐한",
                    icon: "🥀",
                  },
                  {
                    id: "chaotic" as FanficToneValue,
                    label: "병맛",
                    icon: "🤪",
                  },
                  {
                    id: "tender" as FanficToneValue,
                    label: "애틋한",
                    icon: "🌸",
                  },
                  {
                    id: "bittersweet" as FanficToneValue,
                    label: "씁쓸한",
                    icon: "🍂",
                  },
                  {
                    id: "suspenseful" as FanficToneValue,
                    label: "긴장감",
                    icon: "😰",
                  },
                  {
                    id: "whimsical" as FanficToneValue,
                    label: "몽환적",
                    icon: "🌙",
                  },
                ].map((opt) => {
                  const currentTones: FanficToneValue[] = Array.isArray(
                    fanficOptions.tone,
                  )
                    ? fanficOptions.tone
                    : fanficOptions.tone
                      ? [fanficOptions.tone]
                      : [];
                  const isSelected = currentTones.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={styleLocked}
                      onClick={() =>
                        setFanficOptions((prev) => {
                          const current: FanficToneValue[] = Array.isArray(
                            prev.tone,
                          )
                            ? prev.tone
                            : prev.tone
                              ? [prev.tone]
                              : [];
                          // V520.1: 사용자 클릭 시 해당 필드의 AI 마커 제거
                          const newAiSuggested = prev.aiSuggested
                            ? { ...prev.aiSuggested, tone: undefined }
                            : undefined;
                          if (current.includes(opt.id)) {
                            const filtered = current.filter(
                              (t) => t !== opt.id,
                            );
                            return {
                              ...prev,
                              tone: filtered.length > 0 ? filtered : undefined,
                              aiSuggested: newAiSuggested,
                            };
                          } else if (current.length < 2) {
                            return {
                              ...prev,
                              tone: [...current, opt.id] as FanficToneValue[],
                              aiSuggested: newAiSuggested,
                            };
                          }
                          return prev;
                        })
                      }
                      className={`px-2 py-1 rounded text-xs transition-all ${
                        styleLocked ? "opacity-50 cursor-not-allowed" : ""
                      } ${
                        isSelected
                          ? fanficOptions.aiSuggested?.tone?.includes(opt.id)
                            ? "bg-violet-600 text-white ring-2 ring-violet-400 shadow-violet-500/30 shadow-lg"
                            : "bg-purple-600 text-white ring-1 ring-purple-400"
                          : fanficOptions.aiSuggested?.tone?.includes(opt.id)
                            ? "bg-slate-700 text-violet-300 ring-1 ring-violet-500/50 hover:bg-slate-600"
                            : "bg-slate-700 text-slate-300 hover:bg-slate-600"
                      }`}
                      data-testid={`button-tone-${opt.id}`}
                    >
                      {opt.icon} {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Style 선택 (복수 선택 가능 - 최대 2개) */}
            <div className="space-y-1">
              <span className="text-xs text-slate-500">
                서술방식 (Style){" "}
                <span className="text-purple-400">최대 2개</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    id: "descriptive" as FanficStyleValue,
                    label: "묘사 중심",
                    icon: "📝",
                  },
                  {
                    id: "dialogue" as FanficStyleValue,
                    label: "대화 중심",
                    icon: "💬",
                  },
                  {
                    id: "internal" as FanficStyleValue,
                    label: "내면 독백",
                    icon: "🧠",
                  },
                  {
                    id: "cinematic" as FanficStyleValue,
                    label: "영화적",
                    icon: "🎬",
                  },
                  {
                    id: "poetic" as FanficStyleValue,
                    label: "시적",
                    icon: "✨",
                  },
                  {
                    id: "minimalist" as FanficStyleValue,
                    label: "미니멀",
                    icon: "🔲",
                  },
                  {
                    id: "epistolary" as FanficStyleValue,
                    label: "서간체",
                    icon: "✉️",
                  },
                  {
                    id: "stream_of_consciousness" as FanficStyleValue,
                    label: "의식의 흐름",
                    icon: "🌊",
                  },
                  {
                    id: "retrospective" as FanficStyleValue,
                    label: "회상체",
                    icon: "⏪",
                  },
                  {
                    id: "omniscient" as FanficStyleValue,
                    label: "전지적",
                    icon: "👁️",
                  },
                  {
                    id: "first_person" as FanficStyleValue,
                    label: "1인칭",
                    icon: "👤",
                  },
                ].map((opt) => {
                  const currentStyles: FanficStyleValue[] = Array.isArray(
                    fanficOptions.style,
                  )
                    ? fanficOptions.style
                    : fanficOptions.style
                      ? [fanficOptions.style]
                      : [];
                  const isSelected = currentStyles.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={styleLocked}
                      onClick={() =>
                        setFanficOptions((prev) => {
                          const current: FanficStyleValue[] = Array.isArray(
                            prev.style,
                          )
                            ? prev.style
                            : prev.style
                              ? [prev.style]
                              : [];
                          // V520.1: 사용자 클릭 시 해당 필드의 AI 마커 제거
                          const newAiSuggested = prev.aiSuggested
                            ? { ...prev.aiSuggested, style: undefined }
                            : undefined;
                          if (current.includes(opt.id)) {
                            const filtered = current.filter(
                              (s) => s !== opt.id,
                            );
                            return {
                              ...prev,
                              style: filtered.length > 0 ? filtered : undefined,
                              aiSuggested: newAiSuggested,
                            };
                          } else if (current.length < 2) {
                            return {
                              ...prev,
                              style: [...current, opt.id] as FanficStyleValue[],
                              aiSuggested: newAiSuggested,
                            };
                          }
                          return prev;
                        })
                      }
                      className={`px-2 py-1 rounded text-xs transition-all ${
                        styleLocked ? "opacity-50 cursor-not-allowed" : ""
                      } ${
                        isSelected
                          ? fanficOptions.aiSuggested?.style?.includes(opt.id)
                            ? "bg-violet-600 text-white ring-2 ring-violet-400 shadow-violet-500/30 shadow-lg"
                            : "bg-purple-600 text-white ring-1 ring-purple-400"
                          : fanficOptions.aiSuggested?.style?.includes(opt.id)
                            ? "bg-slate-700 text-violet-300 ring-1 ring-violet-500/50 hover:bg-slate-600"
                            : "bg-slate-700 text-slate-300 hover:bg-slate-600"
                      }`}
                      data-testid={`button-style-${opt.id}`}
                    >
                      {opt.icon} {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Plot 선택 (복수 선택 가능 - 최대 2개) */}
            <div className="space-y-1">
              <span className="text-xs text-slate-500">
                플롯구조 (Plot){" "}
                <span className="text-purple-400">최대 2개</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    id: "slice_of_life" as FanficPlotValue,
                    label: "일상",
                    icon: "☕",
                  },
                  {
                    id: "conflict" as FanficPlotValue,
                    label: "갈등-해결",
                    icon: "⚔️",
                  },
                  {
                    id: "reunion" as FanficPlotValue,
                    label: "재회",
                    icon: "🔄",
                  },
                  {
                    id: "confession" as FanficPlotValue,
                    label: "고백",
                    icon: "💌",
                  },
                  {
                    id: "misunderstanding" as FanficPlotValue,
                    label: "오해-화해",
                    icon: "🤝",
                  },
                  {
                    id: "revelation" as FanficPlotValue,
                    label: "비밀폭로",
                    icon: "🔓",
                  },
                  {
                    id: "farewell" as FanficPlotValue,
                    label: "이별",
                    icon: "👋",
                  },
                  {
                    id: "arranged_marriage" as FanficPlotValue,
                    label: "정략결혼",
                    icon: "💒",
                  },
                  {
                    id: "revenge" as FanficPlotValue,
                    label: "복수",
                    icon: "🗡️",
                  },
                  {
                    id: "rescue" as FanficPlotValue,
                    label: "구출",
                    icon: "🦸",
                  },
                  {
                    id: "betrayal" as FanficPlotValue,
                    label: "배신",
                    icon: "🗡️",
                  },
                  {
                    id: "redemption" as FanficPlotValue,
                    label: "속죄",
                    icon: "🙏",
                  },
                ].map((opt) => {
                  const currentPlots: FanficPlotValue[] = Array.isArray(
                    fanficOptions.plot,
                  )
                    ? fanficOptions.plot
                    : fanficOptions.plot
                      ? [fanficOptions.plot]
                      : [];
                  const isSelected = currentPlots.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={styleLocked}
                      onClick={() =>
                        setFanficOptions((prev) => {
                          const current: FanficPlotValue[] = Array.isArray(
                            prev.plot,
                          )
                            ? prev.plot
                            : prev.plot
                              ? [prev.plot]
                              : [];
                          // V520.1: 사용자 클릭 시 해당 필드의 AI 마커 제거
                          const newAiSuggested = prev.aiSuggested
                            ? { ...prev.aiSuggested, plot: undefined }
                            : undefined;
                          if (current.includes(opt.id)) {
                            const filtered = current.filter(
                              (p) => p !== opt.id,
                            );
                            return {
                              ...prev,
                              plot: filtered.length > 0 ? filtered : undefined,
                              aiSuggested: newAiSuggested,
                            };
                          } else if (current.length < 2) {
                            return {
                              ...prev,
                              plot: [...current, opt.id] as FanficPlotValue[],
                              aiSuggested: newAiSuggested,
                            };
                          }
                          return prev;
                        })
                      }
                      className={`px-2 py-1 rounded text-xs transition-all ${
                        styleLocked ? "opacity-50 cursor-not-allowed" : ""
                      } ${
                        isSelected
                          ? fanficOptions.aiSuggested?.plot?.includes(opt.id)
                            ? "bg-violet-600 text-white ring-2 ring-violet-400 shadow-violet-500/30 shadow-lg"
                            : "bg-purple-600 text-white ring-1 ring-purple-400"
                          : fanficOptions.aiSuggested?.plot?.includes(opt.id)
                            ? "bg-slate-700 text-violet-300 ring-1 ring-violet-500/50 hover:bg-slate-600"
                            : "bg-slate-700 text-slate-300 hover:bg-slate-600"
                      }`}
                      data-testid={`button-plot-${opt.id}`}
                    >
                      {opt.icon} {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Trope 선택 (복수 선택 가능 - 최대 2개) */}
            <div className="space-y-1">
              <span className="text-xs text-slate-500">
                클리셰 (Trope) <span className="text-purple-400">최대 2개</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    id: "hurt_comfort" as FanficTropeValue,
                    label: "상처-위로",
                    icon: "🩹",
                  },
                  {
                    id: "fake_dating" as FanficTropeValue,
                    label: "가짜 연애",
                    icon: "💍",
                  },
                  {
                    id: "jealousy" as FanficTropeValue,
                    label: "질투",
                    icon: "😤",
                  },
                  {
                    id: "childhood_friends" as FanficTropeValue,
                    label: "소꿉친구",
                    icon: "👫",
                  },
                  {
                    id: "love_triangle" as FanficTropeValue,
                    label: "삼각관계",
                    icon: "💔",
                  },
                  {
                    id: "hate_to_love" as FanficTropeValue,
                    label: "혐관",
                    icon: "😠",
                  },
                  {
                    id: "forbidden_love" as FanficTropeValue,
                    label: "금지된 사랑",
                    icon: "🚫",
                  },
                  {
                    id: "second_chance" as FanficTropeValue,
                    label: "두번째 기회",
                    icon: "🔁",
                  },
                  {
                    id: "forced_proximity" as FanficTropeValue,
                    label: "강제 동거",
                    icon: "🏠",
                  },
                  {
                    id: "mutual_pining" as FanficTropeValue,
                    label: "짝사랑",
                    icon: "💭",
                  },
                  {
                    id: "enemies_to_lovers" as FanficTropeValue,
                    label: "원수→연인",
                    icon: "⚔️💕",
                  },
                  {
                    id: "contract_relationship" as FanficTropeValue,
                    label: "계약 관계",
                    icon: "📜",
                  },
                ].map((opt) => {
                  const currentTropes: FanficTropeValue[] = Array.isArray(
                    fanficOptions.trope,
                  )
                    ? fanficOptions.trope
                    : fanficOptions.trope
                      ? [fanficOptions.trope]
                      : [];
                  const isSelected = currentTropes.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={styleLocked}
                      onClick={() =>
                        setFanficOptions((prev) => {
                          const current: FanficTropeValue[] = Array.isArray(
                            prev.trope,
                          )
                            ? prev.trope
                            : prev.trope
                              ? [prev.trope]
                              : [];
                          // V520.1: 사용자 클릭 시 해당 필드의 AI 마커 제거
                          const newAiSuggested = prev.aiSuggested
                            ? { ...prev.aiSuggested, trope: undefined }
                            : undefined;
                          if (current.includes(opt.id)) {
                            const filtered = current.filter(
                              (t) => t !== opt.id,
                            );
                            return {
                              ...prev,
                              trope: filtered.length > 0 ? filtered : undefined,
                              aiSuggested: newAiSuggested,
                            };
                          } else if (current.length < 2) {
                            return {
                              ...prev,
                              trope: [...current, opt.id] as FanficTropeValue[],
                              aiSuggested: newAiSuggested,
                            };
                          }
                          return prev;
                        })
                      }
                      className={`px-2 py-1 rounded text-xs transition-all ${
                        styleLocked ? "opacity-50 cursor-not-allowed" : ""
                      } ${
                        isSelected
                          ? fanficOptions.aiSuggested?.trope?.includes(opt.id)
                            ? "bg-violet-600 text-white ring-2 ring-violet-400 shadow-violet-500/30 shadow-lg"
                            : "bg-purple-600 text-white ring-1 ring-purple-400"
                          : fanficOptions.aiSuggested?.trope?.includes(opt.id)
                            ? "bg-slate-700 text-violet-300 ring-1 ring-violet-500/50 hover:bg-slate-600"
                            : "bg-slate-700 text-slate-300 hover:bg-slate-600"
                      }`}
                      data-testid={`button-trope-${opt.id}`}
                    >
                      {opt.icon} {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Adult Content Toggle */}
            <div className="flex items-center gap-2 pt-2 border-t border-slate-600">
              <button
                type="button"
                disabled={styleLocked}
                onClick={() =>
                  setFanficOptions((prev) => ({
                    ...prev,
                    adultContent: !prev.adultContent,
                  }))
                }
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-all ${
                  styleLocked ? "opacity-50 cursor-not-allowed" : ""
                } ${
                  fanficOptions.adultContent
                    ? "bg-red-600 text-white"
                    : "bg-slate-700 text-slate-400 hover:bg-slate-600"
                }`}
                data-testid="button-adult-toggle"
              >
                <span>🔞</span>
                <span>19+ 성인향</span>
              </button>
              {fanficOptions.adultContent && (
                <span className="text-xs text-red-400">
                  성인 콘텐츠가 활성화됩니다
                </span>
              )}
            </div>
          </div>
        )}

      {/* 🎬 V128.0: UI 재구성 - 2. 등장인물 (장르 다음) - V2에서는 위에서 렌더링됨 */}
      {!isFollowUp && !isHomeV2Enabled() && (
        <div className="space-y-2">
          <label className="text-sm text-slate-400 font-medium">
            🎭 {t("callnask:characters.title")}
          </label>
          <div className="flex flex-wrap gap-2 items-center">
            {/* 입력된 캐릭터 칩들 - 🎭 V310.0: displayName만 표시 (설정값은 백엔드로만 전달) */}
            {characterInputChips.map((char, idx) => (
              <div
                key={`char-chip-${idx}`}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-purple-600/30 to-pink-600/30 border border-purple-500/50 rounded-full text-sm text-white"
                data-testid={`chip-character-${idx}`}
                title={
                  char !== parseCharacterDisplayName(char) ? char : undefined
                }
              >
                <span>{parseCharacterDisplayName(char)}</span>
                <button
                  type="button"
                  onClick={() =>
                    setCharacterInputChips((prev) =>
                      prev.filter((_, i) => i !== idx),
                    )
                  }
                  className="w-4 h-4 flex items-center justify-center hover:bg-white/20 rounded-full transition-colors"
                  data-testid={`button-remove-character-${idx}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
            {/* 🎬 V102.1: 캐릭터 입력 필드 - 쉼표/엔터로 칩 변환 */}
            <input
              type="text"
              value={characterInputValue}
              onChange={(e) => {
                const value = e.target.value;
                // 쉼표 입력 시 즉시 칩으로 변환
                if (value.includes(",")) {
                  const parts = value
                    .split(",")
                    .map((p) => p.trim())
                    .filter((p) => p.length > 0);
                  if (parts.length > 0) {
                    setCharacterInputChips((prev) => [...prev, ...parts]);
                    setCharacterInputValue("");
                    return;
                  }
                }
                setCharacterInputValue(value);
              }}
              onKeyDown={(e) => {
                // 🔧 V160.3: 한글 IME 조합 중 엔터키 중복 입력 버그 수정
                if (e.nativeEvent.isComposing) return;

                if (e.key === "Enter" && characterInputValue.trim()) {
                  e.preventDefault();
                  setCharacterInputChips((prev) => [
                    ...prev,
                    characterInputValue.trim(),
                  ]);
                  setCharacterInputValue("");
                } else if (
                  e.key === "Backspace" &&
                  !characterInputValue &&
                  characterInputChips.length > 0
                ) {
                  setCharacterInputChips((prev) => prev.slice(0, -1));
                }
              }}
              placeholder={
                characterInputChips.length === 0
                  ? t("callnask:characters.placeholder")
                  : t("callnask:characters.addMore")
              }
              className="flex-1 min-w-[120px] px-3 py-1.5 bg-slate-800 border border-slate-600 rounded-full text-sm text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
              data-testid="input-character"
            />
            {/* 🎭 V500.0: Phase 5 - "나 추가" 버튼 */}
            <button
              type="button"
              onClick={() => {
                if (!hasPersona) {
                  setShowUserPersonaModal(true);
                  return;
                }
                const meTranslation = t("callnask:characters.me");
                const meLabel = `${meTranslation}(${userPersona.alias})`;
                if (
                  !characterInputChips.includes(meLabel) &&
                  !characterInputChips.some((c) =>
                    c.startsWith(`${meTranslation}(`),
                  )
                ) {
                  setCharacterInputChips((prev) => [...prev, meLabel]);
                }
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                hasPersona &&
                characterInputChips.some((c) =>
                  c.startsWith(`${t("callnask:characters.me")}(`),
                )
                  ? "bg-cyan-600/30 border border-cyan-500/50 text-cyan-400 cursor-not-allowed"
                  : hasPersona
                    ? "bg-gradient-to-r from-cyan-600/30 to-blue-600/30 border border-cyan-500/50 text-cyan-400 hover:from-cyan-500/40 hover:to-blue-500/40"
                    : "bg-slate-700 border border-slate-600 text-slate-400 hover:bg-slate-600"
              }`}
              disabled={
                hasPersona &&
                characterInputChips.some((c) =>
                  c.startsWith(`${t("callnask:characters.me")}(`),
                )
              }
              data-testid="button-add-me"
            >
              <User className="w-3.5 h-3.5" />
              <span>
                {hasPersona
                  ? t("callnask:characters.addMe")
                  : t("callnask:characters.setProfile")}
              </span>
            </button>
            {/* V543.1: 프로필 편집 버튼 - 프로필 설정된 경우에만 표시 */}
            {hasPersona && (
              <button
                type="button"
                onClick={() => setShowUserPersonaModal(true)}
                className="flex items-center justify-center w-8 h-8 rounded-full bg-slate-700 border border-slate-600 text-slate-400 hover:bg-slate-600 hover:text-cyan-400 transition-all"
                title={t("callnask:characters.editProfile")}
                data-testid="button-edit-profile"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* 🎯 Step 208-FIX: Reply Context Bar 완전 제거 - ReplyOverlay가 대체함 */}
      {/* [REPLY_BAR] rendered=false (overlay handles reply UI) */}
      <div className="flex gap-3">
        {/* ✋ Shadow Provoker v2: 손 아이콘 → 🎯 Step 16v2: 질문 목록 팝업 */}
        {/* 🎯 Step 153: 검색 결과 없으면 비활성화 */}
        {/* 🔧 AI 응답 중 비활성화 */}
        {/* 🔧 추천 질문이 아직 없으면 비활성화 */}
        {/* 🔧 FINAL FIX: key prop으로 대화방 변경 시 완전 리마운트 - SSE 구독 및 모든 내부 상태 초기화 보장 */}
        {isFollowUp &&
          (() => {
            // 🔧 손 버튼 비활성화 조건: 검색 결과 없음 OR AI 응답 중 OR 추천 질문 미생성
            const newsSuggested = (currentNewsForBetting as any)
              ?.suggestedQuestions;
            const hasSuggestedQuestions =
              (currentSuggestedQuestions &&
                currentSuggestedQuestions.length > 0) ||
              (newsSuggested &&
                Array.isArray(newsSuggested) &&
                newsSuggested.length > 0);
            const isHandDisabled =
              hasNoSearchResults ||
              isWaitingForResponse ||
              !hasSuggestedQuestions;

            return (
              <Popover
                key={`popover-${chatSessionId}-${groupChatId}`}
                open={isHandDisabled ? false : showQuestionList}
                onOpenChange={isHandDisabled ? undefined : setShowQuestionList}
              >
                <PopoverTrigger asChild>
                  <div
                    className={`flex-shrink-0 w-12 h-12 flex items-center justify-center rounded-md border-2 
                ${
                  isHandDisabled
                    ? "border-slate-600/30 bg-slate-800/50 opacity-40 cursor-not-allowed"
                    : isHandAnimating
                      ? "scale-90 border-amber-400 bg-amber-900/30"
                      : suggestedQuestion?.source === "PERSPECTIVES"
                        ? "border-cyan-500/50 bg-gradient-to-br from-cyan-500/20 to-blue-500/20"
                        : suggestedQuestion?.source === "PROVOKER"
                          ? "border-amber-500/50 bg-gradient-to-br from-amber-500/20 to-orange-500/20"
                          : "border-slate-500/50 bg-slate-800"
                }
                ${!isHandDisabled && "hover:bg-amber-500/30 hover:border-amber-400/50 hover:drop-shadow-[0_0_8px_rgba(251,191,36,0.4)] active:scale-95 cursor-pointer"}
                transition-all duration-100 ease-in-out`}
                    data-testid="button-provoker-v2"
                    aria-label={
                      isHandDisabled ? "추천 질문 없음" : "추천 질문 목록 보기"
                    }
                    onClick={isHandDisabled ? undefined : handleProvokerInsert}
                  >
                    <PixelHand
                      className={`w-10 h-10 ${!isHandDisabled && !isHandAnimating && (suggestedQuestion || teaserCards.length > 0) ? "animate-[wiggle_1s_ease-in-out_infinite]" : ""} ${isHandDisabled ? "grayscale" : ""}`}
                      modeHint={
                        isHandDisabled ? undefined : suggestedQuestion?.source
                      }
                      onLongPress={
                        isHandDisabled ? undefined : handleProvokerShuffle
                      }
                    />
                  </div>
                </PopoverTrigger>
                <PopoverContent
                  side="top"
                  align="start"
                  className="w-80 max-h-96 overflow-y-auto p-0 bg-slate-900 border-slate-700"
                >
                  <div className="p-2 space-y-1">
                    {/* 🎯 Step 16v3: AI 생성 추천 질문 10개 (심층 4개 + 날카로운 6개 통합) */}
                    {(() => {
                      // 🛡️ Fallback Guard: 토론 진행 중일 때는 뉴스 카드 질문 사용 안 함
                      // 🎯 Ghost Data Fix v3: 직접 입력 모드 감지
                      // currentNewsForBetting이 null이면 직접 입력 플로우 → 뉴스 폴백 완전 차단
                      // currentNewsForBetting이 있으면 뉴스 카드 플로우 → 폴백 허용 (즉시 표시)
                      const isDirectInputMode = !currentNewsForBetting;
                      const isDirectInputAwaitingSSE =
                        isAwaitingSuggestedQuestions && isDirectInputMode;
                      const shouldBlockFallback =
                        isWaitingForResponse || isDirectInputAwaitingSSE;

                      // 🎯 Ghost Data Fix v3: 직접 입력 모드에서는 sectionFirstSuggested도 사용하지 않음
                      // 이유: 이전 섹션의 뉴스 질문이 새 검색에 표시되는 것 방지
                      const newsSuggested = (currentNewsForBetting as any)
                        ?.suggestedQuestions;
                      const sectionFirstSuggested =
                        !isDirectInputMode && currentSectionNews.length > 0
                          ? (currentSectionNews[0] as any)?.suggestedQuestions
                          : null;

                      let effectiveSuggested: string[] = [];

                      if (
                        currentSuggestedQuestions &&
                        currentSuggestedQuestions.length > 0
                      ) {
                        // LLM 생성 질문이 있으면 우선 사용
                        effectiveSuggested = currentSuggestedQuestions;
                      } else if (!shouldBlockFallback) {
                        // 폴백 가드가 비활성화된 경우에만 뉴스 카드 질문 사용
                        if (
                          newsSuggested &&
                          Array.isArray(newsSuggested) &&
                          newsSuggested.length > 0
                        ) {
                          effectiveSuggested = newsSuggested;
                        } else if (
                          sectionFirstSuggested &&
                          Array.isArray(sectionFirstSuggested) &&
                          sectionFirstSuggested.length > 0
                        ) {
                          effectiveSuggested = sectionFirstSuggested;
                        }
                      }

                      // console.log('[🔍 SUGGESTED RENDER] current:', currentSuggestedQuestions?.length, 'news:', newsSuggested?.length, 'blocked:', shouldBlockFallback, 'effective:', effectiveSuggested?.length);

                      if (effectiveSuggested.length === 0) return null;

                      // 🎨 10개 질문을 2열 그리드로 배치
                      // 심층 질문 4개: 📊🕵️🕰️⚖️ + 날카로운 질문 6개: 🔥💡🎯❓🤔💬
                      const getCategoryIcon = (
                        q: string,
                        idx: number,
                      ): { icon: string; category: string } => {
                        const lower = q.toLowerCase();
                        // 💰 돈/손익
                        if (
                          lower.includes("돈") ||
                          lower.includes("물리") ||
                          lower.includes("손해") ||
                          lower.includes("이익") ||
                          lower.includes("가격") ||
                          lower.includes("주가") ||
                          lower.includes("money") ||
                          lower.includes("profit") ||
                          lower.includes("buy") ||
                          lower.includes("sell") ||
                          lower.includes("price") ||
                          lower.includes("cost")
                        )
                          return { icon: "💰", category: "돈/손익" };
                        // 🎯 타이밍/의도
                        if (
                          lower.includes("왜 하필") ||
                          lower.includes("타이밍") ||
                          lower.includes("의도") ||
                          lower.includes("이득 보는") ||
                          lower.includes("why now") ||
                          lower.includes("timing") ||
                          lower.includes("benefit") ||
                          lower.includes("who gains")
                        )
                          return { icon: "🎯", category: "타이밍" };
                        // 📊 팩트체크
                        if (
                          lower.includes("근거") ||
                          lower.includes("팩트") ||
                          lower.includes("숫자") ||
                          lower.includes("통계") ||
                          lower.includes("출처") ||
                          lower.includes("source") ||
                          lower.includes("fact") ||
                          lower.includes("evidence") ||
                          lower.includes("data") ||
                          lower.includes("number")
                        )
                          return { icon: "📊", category: "팩트체크" };
                        // ⚖️ 책임
                        if (
                          lower.includes("책임") ||
                          lower.includes("피해") ||
                          lower.includes("보상") ||
                          lower.includes("처벌") ||
                          lower.includes("responsibility") ||
                          lower.includes("accountab") ||
                          lower.includes("victim") ||
                          lower.includes("compensat")
                        )
                          return { icon: "⚖️", category: "책임" };
                        // 🏠 생활
                        if (
                          lower.includes("나한테") ||
                          lower.includes("체감") ||
                          lower.includes("생활") ||
                          lower.includes("달라") ||
                          lower.includes("affect me") ||
                          lower.includes("impact") ||
                          lower.includes("real life") ||
                          lower.includes("my")
                        )
                          return { icon: "🏠", category: "생활" };
                        // 🔄 반전
                        if (
                          lower.includes("오히려") ||
                          lower.includes("반대로") ||
                          lower.includes("뒤집") ||
                          lower.includes("actually") ||
                          lower.includes("contrarian") ||
                          lower.includes("opposite") ||
                          lower.includes("overblown")
                        )
                          return { icon: "🔄", category: "반전" };
                        // 😒 냉소
                        if (
                          lower.includes("또") ||
                          lower.includes("레퍼토리") ||
                          lower.includes("팔려고") ||
                          lower.includes("again") ||
                          lower.includes("playbook") ||
                          lower.includes("selling") ||
                          lower.includes("same old")
                        )
                          return { icon: "😒", category: "냉소" };
                        // 🔥 속보
                        if (
                          lower.includes("속보") ||
                          lower.includes("추가") ||
                          lower.includes("더 나온") ||
                          lower.includes("update") ||
                          lower.includes("breaking") ||
                          lower.includes("new development") ||
                          lower.includes("latest")
                        )
                          return { icon: "🔥", category: "속보" };
                        // 📢 공식입장
                        if (
                          lower.includes("공식") ||
                          lower.includes("입장") ||
                          lower.includes("정정") ||
                          lower.includes("발표") ||
                          lower.includes("official") ||
                          lower.includes("statement") ||
                          lower.includes("correction") ||
                          lower.includes("response")
                        )
                          return { icon: "📢", category: "공식입장" };
                        // 💬 여론
                        if (
                          lower.includes("여론") ||
                          lower.includes("반응") ||
                          lower.includes("댓글") ||
                          lower.includes("빡친") ||
                          lower.includes("public") ||
                          lower.includes("opinion") ||
                          lower.includes("outrage") ||
                          lower.includes("reaction")
                        )
                          return { icon: "💬", category: "여론" };
                        // 기본값: 인덱스 기반 이모지
                        const defaultIcons = [
                          "📊",
                          "🕵️",
                          "🕰️",
                          "⚖️",
                          "🔥",
                          "💡",
                          "🎯",
                          "❓",
                          "🤔",
                          "💬",
                        ];
                        const defaultCategories = [
                          "비교분석",
                          "팩트체크",
                          "타임라인",
                          "시나리오",
                          "숨은 동기",
                          "놓친 포인트",
                          "핵심 쟁점",
                          "반대 의견",
                          "파급효과",
                          "시민 관점",
                        ];
                        return {
                          icon: defaultIcons[idx % 10],
                          category: defaultCategories[idx % 10],
                        };
                      };

                      // 🎯 DB 하위 질문인지 확인 (상태 + sessionStorage 이중 확인)
                      const checkIsHierarchicalFromDB = (): boolean => {
                        // 상태 확인
                        if (hierarchicalQuestionsActive) return true;
                        // sessionStorage 확인 (상태가 sync되지 않았을 경우 대비)
                        try {
                          const hierarchicalData = sessionStorage.getItem(
                            `summon_hierarchical_questions_${embedCode}`,
                          );
                          if (hierarchicalData) {
                            const parsed = JSON.parse(hierarchicalData);
                            const age = Date.now() - (parsed.savedAt || 0);
                            if (
                              parsed.subQuestions &&
                              parsed.subQuestions.length > 0 &&
                              age < 5 * 60 * 1000
                            ) {
                              return true;
                            }
                          }
                        } catch (e) {
                          /* ignore */
                        }
                        return false;
                      };
                      const isFromDB = checkIsHierarchicalFromDB();

                      return (
                        <>
                          {/* 🎨 1열 레이아웃으로 10개 버튼 배치 */}
                          {/* 🎯 DB 하위 질문일 때는 카테고리 없이 질문만 표시 */}
                          <div className="space-y-1">
                            {effectiveSuggested
                              .slice(0, 10)
                              .map((question: string, idx: number) => {
                                const { icon, category } = getCategoryIcon(
                                  question,
                                  idx,
                                );

                                return (
                                  <button
                                    key={`suggested-${idx}`}
                                    type="button"
                                    onClick={() => {
                                      handleSelectQuestion(question, false);
                                      setShowQuestionList(false);
                                    }}
                                    className="w-full text-left p-2 rounded-md hover:bg-slate-800 transition-colors group"
                                    data-testid={`question-suggested-${idx}`}
                                  >
                                    {isFromDB ? (
                                      <p className="text-sm text-slate-200 group-hover:text-white">
                                        {question}
                                      </p>
                                    ) : (
                                      <div className="flex items-start gap-2">
                                        <span className="text-lg flex-shrink-0">
                                          {icon}
                                        </span>
                                        <div className="flex-1 min-w-0">
                                          <p className="text-xs font-medium text-slate-400 mb-0.5">
                                            {category}
                                          </p>
                                          <p className="text-sm text-slate-200 group-hover:text-white">
                                            {question}
                                          </p>
                                        </div>
                                      </div>
                                    )}
                                  </button>
                                );
                              })}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </PopoverContent>
              </Popover>
            );
          })()}

        {/* 🎬 V102.0: Hot-Topic 버튼 제거됨 */}

        {/* 🎬 V128.0: 입력창 래퍼 - CHAT 모드에서만 표시 (HOME 모드에서는 하단 coreSituation 사용) */}
        {isFollowUp && (
          <div className="relative flex-1 flex items-end">
            <textarea
              ref={mainInputRef}
              value={messageInput}
              onChange={(e) => {
                setMessageInput(e.target.value);
                if (e.target.value.length === 0) {
                  setShowUnverifiedBadge(false);
                  // 🎯 입력이 비어지면 높이 초기화
                  e.target.style.height = "48px";
                } else {
                  // 🎯 자동 높이 조절 - requestAnimationFrame으로 레이아웃 계산 보장
                  requestAnimationFrame(() => {
                    const textarea = e.target;
                    textarea.style.height = "48px"; // 먼저 최소 높이로 리셋
                    const maxHeight = 120; // 최대 5줄 정도
                    const newHeight = Math.min(
                      textarea.scrollHeight,
                      maxHeight,
                    );
                    textarea.style.height = `${newHeight}px`;
                  });
                }
              }}
              placeholder={
                countryConfig.languageCode === "ko"
                  ? "👈 칩을 탭해서 인사이트 얻기"
                  : "👈 Tap for insights"
              }
              rows={1}
              className="w-full py-3 px-3 text-base sm:text-base text-[13px] font-mono bg-slate-800 border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 placeholder:whitespace-nowrap placeholder:tracking-tight focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/20 focus:outline-none resize-none"
              style={{ height: "48px", maxHeight: "120px", overflowY: "auto" }}
              disabled={
                sendMessageMutation.isPending ||
                isWaitingForResponse ||
                disambiguateMutation.isPending ||
                confirmCharacterMutation.isPending
              }
              data-testid="input-message"
              aria-label="추가 질문 입력"
              onKeyDown={(e) => {
                // Enter로 전송, Shift+Enter로 줄바꿈
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (messageInput.trim()) {
                    const form = e.currentTarget.closest("form");
                    if (form) {
                      form.dispatchEvent(
                        new Event("submit", {
                          bubbles: true,
                          cancelable: true,
                        }),
                      );
                    }
                  }
                }
              }}
            />

            {/* ✋ UNVERIFIED 배지 (PROVOKER 소스일 때) */}
            {showUnverifiedBadge && messageInput && (
              <div className="absolute top-1 right-1 flex items-center gap-1 px-1.5 py-0.5 bg-amber-500/20 border border-amber-500/30 rounded text-[10px] text-amber-400">
                <span>UNVERIFIED</span>
              </div>
            )}
          </div>
        )}

        {/* 🎬 V128.0: CHAT 모드에서만 Send 버튼 표시, HOME 모드에서는 하단 시나리오 설정의 버튼 사용 */}
        {isFollowUp && (
          <Button
            type="submit"
            disabled={
              !messageInput.trim() ||
              sendMessageMutation.isPending ||
              isWaitingForResponse ||
              disambiguateMutation.isPending ||
              confirmCharacterMutation.isPending
            }
            className="h-12 px-6 bg-cyan-600 hover:bg-cyan-500 text-white font-medium transition-colors"
            data-testid="button-send"
            aria-label="전송"
          >
            {disambiguateMutation.isPending ||
            confirmCharacterMutation.isPending ? (
              <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
            ) : (
              <Send className="h-5 w-5" />
            )}
          </Button>
        )}
      </div>

      {/* 🎬 V128.0: Scenario Studio Dashboard - 시나리오 설정 (모바일: 1열) */}
      {!isFollowUp && (
        <div className="space-y-3 pt-2 border-t border-slate-700/50">
          {/* 🎬 V128.0: 핵심 상황 (coreSituation) - 가장 중요한 필드 */}
          <div className="space-y-1">
            <label className="text-xs text-slate-500 uppercase tracking-wide flex items-center gap-1">
              💡 {t("callnask:scenario.keySituation")}
            </label>
            <textarea
              value={scenarioFields.coreSituation || ""}
              onChange={(e) => {
                setScenarioFields((prev) => ({
                  ...prev,
                  coreSituation: e.target.value,
                }));
                e.target.style.height = "auto";
                e.target.style.height = e.target.scrollHeight + "px";
              }}
              onInput={(e) => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = "auto";
                target.style.height = target.scrollHeight + "px";
              }}
              ref={(el) => {
                if (el && scenarioFields.coreSituation) {
                  el.style.height = "auto";
                  el.style.height = el.scrollHeight + "px";
                }
              }}
              placeholder={t("callnask:scenario.keySituationPlaceholder")}
              className={`w-full px-3 py-2 text-sm bg-slate-800 border border-slate-600 rounded text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none resize-none overflow-hidden ${
                isScenarioFieldsLoading ? "animate-pulse bg-slate-700" : ""
              }`}
              disabled={isScenarioFieldsLoading}
              data-testid="input-scenario-core-situation"
              style={{ minHeight: "56px" }}
            />
          </div>

          {/* 🎬 V128.0: 세계관 */}
          <div className="space-y-1">
            <label className="text-xs text-slate-500 uppercase tracking-wide flex items-center gap-1">
              🌍 {t("callnask:scenario.worldview")}
            </label>
            <textarea
              ref={scenarioWorldviewRef}
              value={scenarioFields.worldview}
              onChange={(e) => {
                setScenarioFields((prev) => ({
                  ...prev,
                  worldview: e.target.value,
                }));
                e.target.style.height = "auto";
                e.target.style.height = e.target.scrollHeight + "px";
              }}
              placeholder={t("callnask:scenario.worldviewPlaceholder")}
              rows={1}
              className={`w-full px-3 py-2 text-sm bg-slate-800 border border-slate-600 rounded text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none resize-none ${
                isScenarioFieldsLoading ? "animate-pulse bg-slate-700" : ""
              }`}
              disabled={isScenarioFieldsLoading}
              data-testid="input-scenario-worldview"
              style={{ minHeight: "40px" }}
            />
          </div>

          {/* 🎬 V128.0: 플롯 */}
          <div className="space-y-1">
            <label className="text-xs text-slate-500 uppercase tracking-wide flex items-center gap-1">
              📖 {t("callnask:scenario.plot")}
            </label>
            <textarea
              ref={scenarioPlotRef}
              value={scenarioFields.plot}
              onChange={(e) => {
                setScenarioFields((prev) => ({
                  ...prev,
                  plot: e.target.value,
                }));
                e.target.style.height = "auto";
                e.target.style.height = e.target.scrollHeight + "px";
              }}
              placeholder={t("callnask:scenario.plotPlaceholder")}
              rows={2}
              className={`w-full px-3 py-2 text-sm bg-slate-800 border border-slate-600 rounded text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none resize-none ${
                isScenarioFieldsLoading ? "animate-pulse bg-slate-700" : ""
              }`}
              disabled={isScenarioFieldsLoading}
              data-testid="input-scenario-plot"
              style={{ minHeight: "56px" }}
            />
          </div>

          {/* 🎬 V265.0: 콘텐츠 분량 조절 슬라이더 (토큰 기반) */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between">
              <label className="text-xs text-slate-500 uppercase tracking-wide flex items-center gap-1">
                📏 {t("callnask:length.title")}
              </label>
              <span className="text-sm text-cyan-400 font-medium">
                {scenarioTargetTokens <= 2000
                  ? t("callnask:length.short")
                  : scenarioTargetTokens <= 4000
                    ? t("callnask:length.normal")
                    : scenarioTargetTokens <= 6000
                      ? t("callnask:length.normal")
                      : t("callnask:length.max")}
              </span>
            </div>
            <input
              type="range"
              min={1000}
              max={8000}
              step={500}
              value={scenarioTargetTokens}
              onChange={(e) => setScenarioTargetTokens(Number(e.target.value))}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
              data-testid="slider-scenario-tokens"
            />
            <div className="flex justify-between text-xs text-slate-500">
              <span>{t("callnask:length.short")}</span>
              <span>{t("callnask:length.max")}</span>
            </div>
          </div>

          {/* 📜 V536.4: Legal Disclaimer - 접근성 개선: 폰트 크기 12px, 터치 영역 확대 */}
          <div
            className="mt-8 mb-4 pb-32 text-center pointer-events-none"
            data-testid="legal-disclaimer-home"
          >
            <p className="text-[12px] text-[#999] leading-relaxed">
              myDelu is an AI-powered creative writing platform. All characters
              and stories generated are fictional and do not represent the views
              or identities of any real person or entity.
            </p>
            <button
              onClick={() => setShowDisclaimerModal(true)}
              className="mt-4 text-[12px] text-cyan-500 hover:text-cyan-400 underline transition-colors pointer-events-auto py-3 px-4 min-h-[44px] flex items-center justify-center"
              data-testid="link-disclaimer-terms"
            >
              Disclaimer & Terms of Use
            </button>
          </div>

          {/* 🎬 V520.22: 하단 액션 바 - hideActionBar가 false일 때만 표시 (3-프레임 레이아웃에서는 푸터로 분리) */}
          {!hideActionBar && renderScenarioActionBar()}

          {/* 작가 애니메이션 */}
          {isScenarioFieldsLoading && !hideActionBar && (
            <div className="flex items-center gap-2 text-sm text-purple-400 animate-pulse">
              <Edit3 className="w-4 h-4" />
              <span>작가가 시나리오를 구상하고 있습니다...</span>
              <span className="inline-flex gap-0.5">
                <span
                  className="w-1 h-1 bg-purple-400 rounded-full animate-bounce"
                  style={{ animationDelay: "0ms" }}
                ></span>
                <span
                  className="w-1 h-1 bg-purple-400 rounded-full animate-bounce"
                  style={{ animationDelay: "150ms" }}
                ></span>
                <span
                  className="w-1 h-1 bg-purple-400 rounded-full animate-bounce"
                  style={{ animationDelay: "300ms" }}
                ></span>
              </span>
            </div>
          )}
        </div>
      )}

      {/* ✋ PROVOKER Disclaimer (PROVOKER 소스일 때만 표시) */}
      {isFollowUp &&
        showUnverifiedBadge &&
        suggestedQuestion?.source === "PROVOKER" && (
          <div className="px-2 py-1 bg-amber-900/20 border border-amber-700/30 rounded text-xs text-amber-400/80">
            ⚠️{" "}
            {suggestedQuestion.disclaimerShort ||
              "커뮤니티 썰 기반. 사실 아님."}
          </div>
        )}
    </form>
  );

  return (
    <>
      {/* 🎭 Onboarding Modal - First-time visitor welcome */}
      <OnboardingModal />
      {/* 🎭 V500.0: Phase 5 - 유저 프로필(나) 설정 모달 */}
      <UserPersonaModal
        open={showUserPersonaModal}
        onOpenChange={setShowUserPersonaModal}
      />
      {/* 🎭 V2.0: 필명(닉네임) 설정 모달 */}
      <Dialog open={showNicknameModal} onOpenChange={setShowNicknameModal}>
        <DialogContent className="bg-slate-900 border-slate-700 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <User className="w-5 h-5 text-cyan-400" />
              {t("callnask:authorNickname.title")}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <p className="text-sm text-slate-400">
              {t("callnask:authorNickname.description")}
            </p>
            <div className="space-y-2">
              <input
                type="text"
                value={nicknameInput}
                onChange={async (e) => {
                  const value = e.target.value;
                  setNicknameInput(value);
                  setNicknameError(null);
                  setNicknameAvailable(null);
                  setIsCheckingAvailability(false);

                  if (value.length >= 3 && value.length <= 15) {
                    if (value === nickname) {
                      setNicknameAvailable(true);
                    } else {
                      setIsCheckingAvailability(true);
                      const available = await checkNicknameAvailable(value);
                      setNicknameAvailable(available);
                      setIsCheckingAvailability(false);
                      if (!available) {
                        setNicknameError("이미 사용 중인 필명입니다.");
                      }
                    }
                  }
                }}
                placeholder="3~15자 필명 입력"
                className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                data-testid="input-nickname"
              />
              <div className="flex items-center gap-2 text-sm">
                {isCheckingAvailability && (
                  <span className="text-slate-400 flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    확인 중...
                  </span>
                )}
                {!isCheckingAvailability &&
                  nicknameAvailable === true &&
                  nicknameInput !== nickname && (
                    <span className="text-green-400 flex items-center gap-1">
                      <Check className="w-3 h-3" />
                      사용 가능한 필명입니다
                    </span>
                  )}
                {nicknameError && (
                  <span className="text-red-400">{nicknameError}</span>
                )}
              </div>
            </div>
            <div className="flex gap-2 justify-end pt-2">
              <button
                onClick={() => setShowNicknameModal(false)}
                className="px-4 py-2 text-sm text-slate-400 hover:text-slate-300 transition-colors"
                data-testid="btn-cancel-nickname"
              >
                취소
              </button>
              <button
                onClick={async () => {
                  if (nicknameInput.length < 3) {
                    setNicknameError("필명은 최소 3자 이상이어야 합니다.");
                    return;
                  }
                  if (nicknameInput.length > 15) {
                    setNicknameError("필명은 최대 15자까지 가능합니다.");
                    return;
                  }
                  const result = await setNickname(nicknameInput);
                  if (result.success) {
                    toast({
                      title: "필명이 설정되었습니다",
                      description: `"${nicknameInput}"(으)로 설정되었습니다.`,
                    });
                    setShowNicknameModal(false);
                  } else {
                    setNicknameError(result.error || "설정에 실패했습니다.");
                  }
                }}
                disabled={
                  isSettingNickname ||
                  isCheckingAvailability ||
                  nicknameInput.length < 3 ||
                  (nicknameAvailable === false && nicknameInput !== nickname)
                }
                className="px-4 py-2 text-sm bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                data-testid="btn-save-nickname"
              >
                {isSettingNickname && (
                  <Loader2 className="w-3 h-3 animate-spin" />
                )}
                저장
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 🎬 V541: Scene Limit Modal - 8씬 도달 시 강제 피날레 안내 */}
      <AlertDialog open={showSceneLimitModal} onOpenChange={setShowSceneLimitModal}>
        <AlertDialogContent className="bg-slate-900 border-slate-700 max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-400" />
              {t('callnask:sceneWarning.narrativeLimitReached')}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-300">
              {t('callnask:sceneWarning.narrativeLimitDesc')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex gap-2 mt-4">
            <AlertDialogCancel className="bg-slate-700 text-white hover:bg-slate-600 border-slate-600">
              {t('common:cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white"
              onClick={() => {
                setShowSceneLimitModal(false);
                handleDirectorsNoteAIRecommend('finale');
              }}
            >
              {t('callnask:sceneWarning.completeStory')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 📜 V530: Disclaimer & Terms of Use Modal */}
      <Dialog open={showDisclaimerModal} onOpenChange={setShowDisclaimerModal}>
        <DialogContent className="bg-slate-900 border-slate-700 max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-cyan-400" />
              Disclaimer & Terms of Use
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2 text-slate-300 text-sm leading-relaxed">
            <section>
              <h3 className="text-white font-semibold mb-2">
                1. Nature of Content
              </h3>
              <p>
                myDelu is an AI-powered creative writing platform. All
                characters, stories, dialogues, and scenarios generated through
                this service are entirely fictional and are created solely for
                entertainment and creative purposes.
              </p>
            </section>

            <section>
              <h3 className="text-white font-semibold mb-2">
                2. No Real Person Representation
              </h3>
              <p>
                The characters and narratives produced do not represent,
                endorse, or reflect the views, beliefs, opinions, or identities
                of any real person, living or deceased, or any real organization
                or entity. Any resemblance to actual persons or events is purely
                coincidental and unintentional.
              </p>
            </section>

            <section>
              <h3 className="text-white font-semibold mb-2">
                3. User Responsibility
              </h3>
              <p>
                Users are responsible for their use of the generated content.
                Users agree not to use the platform to create content that is
                defamatory, harassing, or infringing on the rights of others.
                Users should exercise discretion when sharing generated content
                publicly.
              </p>
            </section>

            <section>
              <h3 className="text-white font-semibold mb-2">4. No Warranty</h3>
              <p>
                The service is provided "as is" without warranties of any kind.
                We do not guarantee the accuracy, completeness, or reliability
                of any generated content.
              </p>
            </section>

            <section>
              <h3 className="text-white font-semibold mb-2">
                5. Limitation of Liability
              </h3>
              <p>
                myDelu and its operators shall not be liable for any damages
                arising from the use of this service or the content generated
                through it.
              </p>
            </section>

            <section>
              <h3 className="text-white font-semibold mb-2">
                6. Age Restriction
              </h3>
              <p>
                Users must be at least 18 years of age to access content marked
                as adult (+19). By enabling adult content filters, users confirm
                they meet this age requirement.
              </p>
            </section>

            <div className="pt-4 border-t border-slate-700 text-center">
              <p className="text-xs text-slate-500">
                Last updated: January 2026
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 🎬 V94.0: Director Mode - 캐스케이드 옵션 다이얼로그 */}
      <Dialog
        open={cascadeDialog !== null}
        onOpenChange={(open) => !open && setCascadeDialog(null)}
      >
        <DialogContent className="bg-slate-900 border-slate-700 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white">
              {cascadeDialog?.type === "name"
                ? "이름 변경 범위 선택"
                : "위치 변경 범위 선택"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            {cascadeDialog?.type === "name" ? (
              <>
                <p className="text-sm text-slate-400">
                  "{cascadeDialog?.originalName}" → "{cascadeDialog?.newName}"
                </p>
                <div className="space-y-2">
                  <button
                    onClick={() =>
                      cascadeDialog &&
                      applyCascadeNameChange(
                        "current",
                        cascadeDialog.messageId,
                        cascadeDialog.originalName!,
                        cascadeDialog.newName!,
                      )
                    }
                    className="w-full py-3 px-4 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-lg text-left transition-colors"
                    data-testid="button-cascade-current"
                  >
                    <div className="font-medium text-white">이 발언만</div>
                    <div className="text-xs text-slate-400">
                      현재 말풍선의 이름만 변경합니다
                    </div>
                  </button>
                  <button
                    onClick={() =>
                      cascadeDialog &&
                      applyCascadeNameChange(
                        "forward",
                        cascadeDialog.messageId,
                        cascadeDialog.originalName!,
                        cascadeDialog.newName!,
                      )
                    }
                    className="w-full py-3 px-4 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-lg text-left transition-colors"
                    data-testid="button-cascade-forward"
                  >
                    <div className="font-medium text-white">이후 발언 전체</div>
                    <div className="text-xs text-slate-400">
                      이 시점부터 이후 모든 동일 화자 변경
                    </div>
                  </button>
                  <button
                    onClick={() =>
                      cascadeDialog &&
                      applyCascadeNameChange(
                        "global",
                        cascadeDialog.messageId,
                        cascadeDialog.originalName!,
                        cascadeDialog.newName!,
                      )
                    }
                    className="w-full py-3 px-4 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-lg text-left transition-colors"
                    data-testid="button-cascade-global"
                  >
                    <div className="font-medium text-white">전체 대화</div>
                    <div className="text-xs text-slate-400">
                      세션 내 모든 동일 화자 이름 변경
                    </div>
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-slate-400">
                  "{cascadeDialog?.originalName}" 말풍선을{" "}
                  {cascadeDialog?.newPosition === "left" ? "왼쪽" : "오른쪽"}
                  으로 이동
                </p>
                <div className="space-y-2">
                  <button
                    onClick={() =>
                      cascadeDialog &&
                      applyCascadePositionChange(
                        "current",
                        cascadeDialog.messageId,
                        cascadeDialog.originalName!,
                        cascadeDialog.newPosition!,
                      )
                    }
                    className="w-full py-3 px-4 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-lg text-left transition-colors"
                    data-testid="button-cascade-position-current"
                  >
                    <div className="font-medium text-white">이 발언만</div>
                    <div className="text-xs text-slate-400">
                      현재 말풍선만 위치 변경
                    </div>
                  </button>
                  <button
                    onClick={() =>
                      cascadeDialog &&
                      applyCascadePositionChange(
                        "forward",
                        cascadeDialog.messageId,
                        cascadeDialog.originalName!,
                        cascadeDialog.newPosition!,
                      )
                    }
                    className="w-full py-3 px-4 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-lg text-left transition-colors"
                    data-testid="button-cascade-position-forward"
                  >
                    <div className="font-medium text-white">이후 발언 전체</div>
                    <div className="text-xs text-slate-400">
                      이 시점부터 이후 모든 동일 화자 위치 변경
                    </div>
                  </button>
                  <button
                    onClick={() =>
                      cascadeDialog &&
                      applyCascadePositionChange(
                        "global",
                        cascadeDialog.messageId,
                        cascadeDialog.originalName!,
                        cascadeDialog.newPosition!,
                      )
                    }
                    className="w-full py-3 px-4 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-lg text-left transition-colors"
                    data-testid="button-cascade-position-global"
                  >
                    <div className="font-medium text-white">전체 대화</div>
                    <div className="text-xs text-slate-400">
                      세션 내 모든 동일 화자 위치 일괄 변경
                    </div>
                  </button>
                </div>
              </>
            )}
            <button
              onClick={() => setCascadeDialog(null)}
              className="w-full py-2 text-sm text-slate-400 hover:text-white transition-colors"
              data-testid="button-cascade-cancel"
            >
              취소
            </button>
          </div>
        </DialogContent>
      </Dialog>
      {/* 📖 V133.0: 시나리오 모드 루트 래퍼 - 다크 페이퍼 테마 (HOME 제외) */}
      <div
        className={`h-[100dvh] grid grid-rows-[auto_1fr_auto] overflow-x-hidden ${selectedGenre && viewMode !== "HOME" ? "bg-[#0a1929]" : "bg-slate-950"}`}
      >
        {/* 1. 상단 Hero 영역 - Terminal Style (고정: 스크롤 영향 없음) */}
        {/* 📖 V133.0: 시나리오 모드 헤더 - 다크 페이퍼 테마 적용 */}
        <div
          className={`sticky top-0 z-50 border-b ${selectedGenre && viewMode !== "HOME" ? "border-purple-300 bg-[#D8D0F0]/95 backdrop-blur-sm" : "border-purple-200 bg-[#D8D0F0]"}`}
        >
          <div className="px-4 py-4 space-y-4 max-w-6xl mx-auto bg-[#D8D0F0]">
            {/* 랜딩 페이지: 로고 + 검색창 */}
            {/* 🏠 Step 123: viewMode 기반 렌더링 (데이터 유무가 아닌 명시적 상태로 분기) */}
            {viewMode === "HOME" ? (
              <>
                {/* 로고 영역 + 국가 선택 - V527: 양 끝 배치 레이아웃 */}
                <div className="flex items-center justify-between px-5 h-[48px] md:h-[56px] overflow-visible bg-[#D8D0F0]">
                  {/* 왼쪽: 닉네임 드롭다운 메뉴 */}
                  <div className="flex-1 flex justify-start mt-4">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-purple-700 bg-white/80 border border-purple-300 rounded-lg hover:bg-white hover:border-purple-400 transition-colors"
                          data-testid="btn-nickname"
                        >
                          <User className="w-4 h-4" />
                          <span className="hidden sm:inline">
                            {hasNickname
                              ? t("callnask:authorNickname.displayWithSuffix", {
                                  name: nickname,
                                })
                              : t("callnask:authorNickname.title")}
                          </span>
                          <ChevronDown className="w-3 h-3 text-slate-400" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="start"
                        className="bg-white border-purple-200 min-w-[180px] shadow-lg"
                      >
                        <DropdownMenuItem
                          onClick={() => {
                            setNicknameInput(nickname || "");
                            setNicknameError(null);
                            setNicknameAvailable(null);
                            setShowNicknameModal(true);
                          }}
                          className="flex items-center gap-2 cursor-pointer text-purple-700 focus:bg-purple-200 focus:text-purple-800"
                          data-testid="menu-edit-nickname"
                        >
                          <User className="w-4 h-4" />
                          <span>
                            {hasNickname
                              ? t("callnask:authorNickname.change")
                              : t("callnask:authorNickname.title")}
                          </span>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setShowDisclaimerModal(true)}
                          className="flex items-center gap-2 cursor-pointer text-purple-700 focus:bg-purple-200 focus:text-purple-800"
                          data-testid="menu-disclaimer-terms"
                        >
                          <FileText className="w-4 h-4" />
                          <span>Disclaimer & Terms</span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  {/* 중앙: 로고 (고정) - 클릭 시 홈 초기화 */}
                  <div
                    className="text-center flex-shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
                    onClick={() => {
                      // 설정 변경 여부 확인: 장르 선택, 캐릭터 입력, 드롭다운 선택 등
                      const hasChanges =
                        selectedGenre ||
                        scenarioCharacters.some((c) => c.trim()) ||
                        Object.values(scenarioDropdowns).some(
                          (v) => v && v.trim(),
                        );

                      if (hasChanges) {
                        if (
                          window.confirm(
                            countryConfig.languageCode === "ko"
                              ? "현재 입력한 모든 설정이 초기화됩니다. 홈 화면으로 새로고침 하시겠습니까?"
                              : "All current settings will be reset. Refresh to home screen?",
                          )
                        ) {
                          window.location.href = "/callnask";
                        }
                      } else {
                        window.location.href = "/callnask";
                      }
                    }}
                    data-testid="logo-home-button"
                  >
                    {/* 🎨 V522: myDelu 로고 (텍스트 고정 + 별 회전) */}
                    <div className="relative h-[75px] md:h-[86px] flex items-center justify-center overflow-visible mt-6">
                      {/* 텍스트 이미지 (고정) */}
                      <img
                        src={myDeluTextLogo}
                        alt="myDelu"
                        className="h-full object-contain relative z-10"
                        data-testid="img-logo"
                      />
                      {/* 별 이미지 (8초 회전) - 중앙 상단 배치 */}
                      <motion.img
                        src={myDeluStarsLogo}
                        alt=""
                        animate={{ rotate: [0, 360] }}
                        transition={{ duration: 80, repeat: Infinity, ease: 'linear' }}
                        className="absolute z-0 pointer-events-none"
                        style={{ 
                          left: '73%',
                          top: '-10%',
                          transform: 'translateX(0%)',
                          width: '35%',
                          height: 'auto',
                        }}
                      />
                    </div>
                  </div>
                  {/* 오른쪽: 언어 선택 버튼 */}
                  <div className="flex-1 flex justify-end mt-4">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-purple-700 bg-white/80 border border-purple-300 rounded-lg hover:bg-white hover:border-purple-400 transition-colors"
                          data-testid="dropdown-country"
                        >
                          <Globe className="w-4 h-4" />
                          <ChevronDown className="w-3 h-3 text-slate-400" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className="bg-white border-purple-200 shadow-lg"
                      >
                        {Object.values(COUNTRY_CONFIGS).map((country) => (
                          <DropdownMenuItem
                            key={country.code}
                            onClick={() => handleCountryChange(country.code)}
                            className={`flex items-center gap-2 cursor-pointer ${
                              selectedCountry === country.code
                                ? "bg-purple-300 text-purple-900 font-medium"
                                : "text-purple-700 focus:bg-purple-200 focus:text-purple-800"
                            }`}
                            data-testid={`country-option-${country.code}`}
                          >
                            <span>{country.name}</span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
                {/* 🎬 V520.22: 검색창이 중앙 영역으로 이동됨 - 3프레임 레이아웃 */}
              </>
            ) : (
              /* 채팅 화면: 홈 버튼 + 통합 고지 + 편집/공유 버튼 */
              <div className="flex items-center gap-2">
                {/* 🎬 V94.0: Director Mode - 취소/저장 버튼 (편집 모드일 때) */}
                {isDirectorMode ? (
                  <>
                    <button
                      onClick={cancelDirectorMode}
                      className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 hover:border-slate-400 transition-colors"
                      data-testid="button-director-cancel"
                    >
                      <X className="w-4 h-4" />
                      <span className="hidden sm:inline">{t('callnask:editMode.cancel')}</span>
                    </button>

                    {/* 편집 모드 표시 */}
                    <div className="flex-1 flex items-center justify-center">
                      <span className="text-sm text-purple-200 font-bold">
                        ✏️ {t('callnask:editMode.title')}{" "}
                        {Object.keys(directorEditedMessages).length > 0 &&
                          t('callnask:editMode.changesCount', { count: Object.keys(directorEditedMessages).length })}
                      </span>
                    </div>

                    <button
                      onClick={saveDirectorEdits}
                      disabled={
                        Object.keys(directorEditedMessages).length === 0
                      }
                      className={`flex-shrink-0 flex items-center gap-1.5 px-2 sm:px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                        Object.keys(directorEditedMessages).length > 0
                          ? "text-white bg-emerald-500 border border-emerald-500 hover:bg-emerald-600 shadow-md shadow-emerald-500/30"
                          : "text-slate-400 bg-slate-200 border border-slate-300 cursor-not-allowed opacity-60"
                      }`}
                      data-testid="button-director-save"
                    >
                      <Save className="w-4 h-4" />
                      <span className="hidden sm:inline">{t('callnask:editMode.save')}</span>
                    </button>

                    {/* 🎬 V160.0: 팬픽 저장 버튼 (팬픽/코미디 장르에서만) */}
                    {selectedGenre && isCreativeGenreFE(selectedGenre) && (
                      <button
                        onClick={handleSaveFanfic}
                        disabled={Object.keys(directorEditedMessages).length === 0}
                        className={`flex-shrink-0 flex items-center gap-1.5 px-2 sm:px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                          Object.keys(directorEditedMessages).length > 0
                            ? "text-fuchsia-600 bg-white border border-fuchsia-400 hover:bg-fuchsia-50 hover:border-fuchsia-500"
                            : "text-slate-400 bg-slate-200 border border-slate-300 cursor-not-allowed opacity-60"
                        }`}
                        data-testid="button-fanfic-save"
                      >
                        <Heart className="w-4 h-4" />
                        <span className="hidden sm:inline">{t('callnask:editMode.archive')}</span>
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    {/* 🎬 V531: 좌측 - myDelu 로고 (클릭 시 홈으로 이동) - V551: 돌아가는 별 애니메이션 */}
                    <button
                      onClick={handleGoHomeWithCheck}
                      disabled={resetChatMutation.isPending || isDirectorMode}
                      className="flex-shrink-0 flex items-center transition-opacity hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed"
                      data-testid="button-logo-home"
                    >
                      {resetChatMutation.isPending ? (
                        <RotateCcw className="w-6 h-6 animate-spin text-slate-400" />
                      ) : (
                        <div className="relative h-[36px] flex items-center justify-center overflow-visible">
                          <img
                            src={myDeluTextLogo}
                            alt="myDelu"
                            className="h-full object-contain relative z-10"
                          />
                          <motion.img
                            src={myDeluStarsLogo}
                            alt=""
                            animate={{ rotate: [0, 360] }}
                            transition={{ duration: 80, repeat: Infinity, ease: 'linear' }}
                            className="absolute z-0 pointer-events-none"
                            style={{ 
                              left: '73%',
                              top: '-15%',
                              transform: 'translateX(0%)',
                              width: '35%',
                              height: 'auto',
                            }}
                          />
                        </div>
                      )}
                    </button>

                    {/* 🛡️ V537: Legal Shield 배지 (창작 장르 + 캐릭터 있을 때) */}
                    {selectedGenre &&
                      isCreativeGenreFE(selectedGenre) &&
                      characterInputChips.length > 0 && (
                        <LegalShieldBadge
                          variant="header"
                          isActive={true}
                          className="ml-3"
                        />
                      )}

                    {/* 🎬 V531: 중앙 스페이서 - 버튼들을 우측으로 밀기 */}
                    <div className="flex-1" />

                    {/* 🎬 V531: 우측 버튼 그룹 - 좋아요 → 보관함 → 저장 → 편집 → 공유 순서 */}
                    {/* 🎬 V534: 보관함 버튼 (Folder 아이콘으로 변경) */}
                    {selectedGenre &&
                      isCreativeGenreFE(selectedGenre) &&
                      savedFanficsList.length > 0 && (
                        <button
                          onClick={() => setShowFanficLibrary(true)}
                          className="flex-shrink-0 flex items-center gap-1 px-2 sm:px-3 py-2 text-sm font-medium text-purple-700 bg-white border border-purple-300 rounded-lg hover:bg-purple-100 hover:border-purple-400 transition-colors"
                          data-testid="button-fanfic-library"
                        >
                          <FolderOpen className="w-4 h-4" />
                          <span className="hidden sm:inline">
                            {t("callnask:actions.archive")}
                          </span>
                          <span className="sm:hidden">
                            {savedFanficsList.length}
                          </span>
                        </button>
                      )}

                    {/* 🎬 V531: 저장 버튼 (팬픽/코미디 + 콘텐츠 있을 때) */}
                    {selectedGenre &&
                      isCreativeGenreFE(selectedGenre) &&
                      (watchModeTurns.length >= 1 ||
                        displayedMessages.length >= 1) && (
                        <button
                          onClick={() => {
                            if (!hasUnsavedChanges) return;
                            const success = handleManualSave();
                            if (success) {
                              console.log(
                                "[🎬 V531] Save button clicked - saved successfully",
                              );
                              toast({
                                title: t("callnask:save.success"),
                                description: t("callnask:save.successDesc"),
                                duration: 2000,
                              });
                            }
                          }}
                          disabled={!hasUnsavedChanges}
                          className={`flex-shrink-0 flex items-center gap-1.5 px-2 sm:px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                            hasUnsavedChanges
                              ? "text-white bg-emerald-500 border border-emerald-500 hover:bg-emerald-600 hover:border-emerald-600 shadow-md shadow-emerald-500/30"
                              : "text-slate-400 bg-slate-200 border border-slate-300 cursor-not-allowed opacity-60"
                          }`}
                          data-testid="button-manual-save"
                        >
                          <Save className="w-4 h-4" />
                          <span className="hidden sm:inline">
                            {t("callnask:actions.save")}
                          </span>
                        </button>
                      )}

                    {/* 🎬 V531: 편집 버튼 */}
                    <button
                      onClick={enterDirectorMode}
                      disabled={
                        isWaitingForResponse ||
                        (displayedMessages.length === 0 &&
                          watchModeTurns.length === 0)
                      }
                      className="flex-shrink-0 flex items-center gap-1.5 px-2 sm:px-3 py-2 text-sm font-medium text-purple-700 bg-white border border-purple-300 rounded-lg hover:bg-purple-100 hover:border-purple-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      data-testid="button-director-edit"
                    >
                      <Edit3 className="w-4 h-4" />
                      <span className="hidden sm:inline">
                        {t("callnask:actions.edit")}
                      </span>
                    </button>

                    {/* 📢 V95.0 + V537 + V542: 공유 버튼 - 저장 안된 경우 자동 저장 후 익명화 애니메이션 후 공유 */}
                    <button
                      onClick={async () => {
                        try {
                          if (
                            !displayedMessages ||
                            displayedMessages.length === 0
                          ) {
                            toast({
                              title: "공유할 수 없음",
                              description: "공유할 메시지가 없습니다.",
                              variant: "destructive",
                            });
                            return;
                          }

                          // 🛡️ V537: 창작 장르 + 캐릭터 있으면 익명화 처리
                          const isCreativeMode =
                            selectedGenre && isCreativeGenreFE(selectedGenre);

                          // 🎬 V542: fanficIdForShare - 자동 저장 시 새 ID, 기존 저장된 경우 editingFanficId
                          let fanficIdForShare: string | null = editingFanficId;

                          // 🎬 V542: 저장되지 않은 상태에서 공유 시 자동 저장
                          if (isCreativeMode && !editingFanficId) {
                            console.log(
                              "[📢 V542] Auto-saving before share...",
                            );
                            const savedId = doSaveAndGetId(false); // 조용히 저장 (토스트 없이)
                            if (!savedId) {
                              // 저장 실패 시 공유 중단
                              toast({
                                title: t("toast.saveFailed"),
                                description: t(
                                  "callnask:toast.autoSaveBeforeShareFailed",
                                ),
                                variant: "destructive",
                              });
                              return;
                            }
                            // V542: 새로 저장된 ID를 공유에 사용
                            fanficIdForShare = savedId;
                            // 자동 저장 성공 안내
                            toast({
                              title: t("callnask:toast.autoSaved"),
                              description: t(
                                "callnask:toast.autoSavedBeforeShare",
                              ),
                              duration: 2000,
                            });
                          }
                          const hasCharacters = characterInputChips.length > 0;

                          if (isCreativeMode && hasCharacters) {
                            // V560: 즉시 모달 열기
                            setIsSafeShareModalOpen(true);
                            // V539: Gemini API로 캐릭터 분석 + personaLabel 생성
                            const rawMetadata =
                              extractAllCharacterMetadata(characterInputChips);

                            // V539: API 호출로 personaLabel 동적 생성
                            let charMetadata = rawMetadata;
                            try {
                              const apiResponse = await fetch(
                                "/api/analyze-characters",
                                {
                                  method: "POST",
                                  headers: {
                                    "Content-Type": "application/json",
                                  },
                                  body: JSON.stringify({
                                    characters: rawMetadata.map(
                                      (c) => c.displayName,
                                    ),
                                    language:
                                      selectedCountry === "KR"
                                        ? "ko"
                                        : selectedCountry === "JP"
                                          ? "ja"
                                          : "en",
                                  }),
                                },
                              );

                              if (apiResponse.ok) {
                                const analyzed = await apiResponse.json();
                                // V539.1: 분석 결과를 메타데이터에 병합 (성별, 연령대, 스토리역할 포함)
                                // V541.11: translatedName을 displayName으로 사용, 원본 이름은 nameVariations에 추가
                                charMetadata = rawMetadata.map((meta, idx) => {
                                  const matchedAnalysis =
                                    analyzed.characters?.find(
                                      (a: {
                                        name: string;
                                        personaLabel: string;
                                        occupation: string;
                                        gender?: string;
                                        ageGroup?: string;
                                        storyRole?: string;
                                        translatedName?: string;
                                      }) => a.name === meta.displayName,
                                    );
                                  if (matchedAnalysis) {
                                    // V541.11: translatedName이 있고 원본과 다르면 번역된 이름 사용
                                    const translatedName =
                                      matchedAnalysis.translatedName;
                                    const shouldUseTranslated =
                                      translatedName &&
                                      translatedName !== meta.displayName;
                                    const newNameVariations =
                                      shouldUseTranslated
                                        ? [
                                            ...(meta.nameVariations || []),
                                            meta.displayName,
                                          ] // 원본 이름을 variations에 추가
                                        : meta.nameVariations;

                                    return {
                                      ...meta,
                                      displayName: shouldUseTranslated
                                        ? translatedName
                                        : meta.displayName,
                                      nameVariations: newNameVariations,
                                      personaLabel:
                                        matchedAnalysis.personaLabel ||
                                        meta.personaLabel,
                                      occupation:
                                        matchedAnalysis.occupation ||
                                        meta.occupation,
                                      // V539.1: 기존 값 유지하며 병합 (undefined 덮어쓰기 방지)
                                      gender:
                                        matchedAnalysis.gender &&
                                        matchedAnalysis.gender !== "unknown"
                                          ? matchedAnalysis.gender
                                          : meta.gender,
                                      ageGroup:
                                        matchedAnalysis.ageGroup ||
                                        meta.ageGroup,
                                      storyRole:
                                        matchedAnalysis.storyRole ||
                                        (idx === 0
                                          ? "protagonist"
                                          : idx === 1
                                            ? "love_interest"
                                            : "supporting"),
                                    };
                                  }
                                  // V539.1: 매칭 실패 시에도 순서 기반 storyRole 부여
                                  return {
                                    ...meta,
                                    storyRole:
                                      idx === 0
                                        ? "protagonist"
                                        : idx === 1
                                          ? "love_interest"
                                          : "supporting",
                                  };
                                });
                              }
                            } catch (err) {
                              console.warn(
                                "[V539] Character analysis API failed, using fallback:",
                                err,
                              );
                            }

                            if (charMetadata.length > 0) {
                              // 전체 스토리 텍스트 합치기
                              const fullStoryText = displayedMessages
                                .map((m) => m.content)
                                .join("\n\n");
                              const storyTemplate = anonymizeStoryText(
                                fullStoryText,
                                charMetadata,
                              );

                              // 익명화된 메시지 생성
                              const anonymizedMessages = displayedMessages.map(
                                (msg: Message) => ({
                                  id: msg.id,
                                  content: anonymizeStoryText(
                                    msg.content,
                                    charMetadata,
                                  ),
                                  agentName: msg.agentName,
                                  senderName: msg.senderName,
                                  sources: msg.sources,
                                  isGrounded: msg.isGrounded,
                                  metadata: msg.metadata,
                                  position: msg.position,
                                }),
                              );

                              // 애니메이션 데이터 설정 - V542: fanficIdForShare 포함
                              setAnonymizationCharacters(charMetadata);
                              setPendingShareData({
                                anonymizedMessages,
                                storyTemplate,
                                characterMetadata: charMetadata,
                                fanficIdForShare, // V542: 자동 저장된 ID 전달
                              });
                              return; // SafeShareModal이 공유 흐름을 처리
                            }
                          }

                          // 익명화 없이 바로 공유 (비창작 장르) - V542: fanficIdForShare 전달
                          await executeShare(
                            displayedMessages.map((msg: Message) => ({
                              id: msg.id,
                              content: msg.content,
                              agentName: msg.agentName,
                              senderName: msg.senderName,
                              sources: msg.sources,
                              isGrounded: msg.isGrounded,
                              metadata: msg.metadata,
                              position: msg.position,
                            })),
                            null,
                            null,
                            fanficIdForShare,
                          );
                        } catch (error: any) {
                          console.error("[Share Error]", error);
                          const shareLang =
                            SHARE_LANG_MAP[selectedCountry] || "en";
                          const shareT =
                            SHARE_TOAST_TRANSLATIONS[shareLang] ||
                            SHARE_TOAST_TRANSLATIONS["en"];
                          toast({
                            title: shareT.failTitle,
                            description: error.message || shareT.failDesc,
                            variant: "destructive",
                          });
                        }
                      }}
                      disabled={
                        isWaitingForResponse || displayedMessages.length === 0
                      }
                      className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-fuchsia-600 bg-white border border-fuchsia-300 rounded-lg hover:bg-fuchsia-100 hover:border-fuchsia-400 active:bg-fuchsia-200 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      data-testid="button-share"
                    >
                      <Share2 className="w-4 h-4" />
                      <span className="hidden sm:inline">
                        {t("actions.share")}
                      </span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 2. 중앙 영역 (Empty State / 대화 내용) - 이 영역만 스크롤 (세로만) */}
        <div
          className="overflow-y-auto overflow-x-hidden min-h-0"
          style={{
            overscrollBehaviorY: "contain",
            touchAction: "pan-y pinch-zoom",
          }}
        >
          {/* 🏠 Step 123: viewMode 기반 렌더링 */}
          {viewMode === "HOME" ? (
            /* 🎬 V520.22: 3-프레임 레이아웃 - 시나리오 폼이 중앙 스크롤 영역에 배치 */
            <div className="flex flex-col flex-1 bg-gradient-to-b from-[#6B5B95] to-[#8B4B6B]">
              <div className="flex-1 px-4 py-4">
                <div className="max-w-2xl mx-auto">
                  {/* 🎬 V520.22: 시나리오 설정 폼 (액션 바는 푸터로 분리) */}
                  {renderSearchInputForm(false, true)}
                </div>
              </div>
              {/* Legacy: 뉴스 그리드 영역 숨김 처리 */}
              <div className="hidden flex-1 overflow-y-auto px-4 py-6 bg-slate-950">
                <div className="max-w-6xl mx-auto">
                  {/* 💸 MONEY TAB v3.5 - Stock Arena Layout */}
                  {selectedNewsSection === "money" && (
                    <div className="mb-6 space-y-6">
                      {/* [Level 3: Anchor] Global Market Ticker Bar - 최상단 얇은 띠 */}
                      <div className="-mx-4 -mt-6">
                        <MarketTickerBar
                          languageCode={countryConfig.languageCode}
                        />
                      </div>

                      {/* [Level 1: Hero] Stock Arena - VS Cards Carousel */}
                      <StockArenaCarousel
                        cards={(() => {
                          const arenaCards: ArenaCard[] = [
                            ...currentSectionNews,
                          ]
                            .sort(
                              (a, b) =>
                                (b.heatScore ?? b.controversyScore ?? 0) -
                                (a.heatScore ?? a.controversyScore ?? 0),
                            )
                            .slice(0, 4)
                            .map((news) => ({
                              id: news.id,
                              // 🎯 Step 207 Fix: transformedTitle에도 cleanNewsTitle 적용
                              title: cleanNewsTitle(
                                news.transformedTitle || news.title,
                              ),
                              vsQuestion:
                                news.verdictQuestion || "어떻게 생각하세요?",
                              sideA: news.sideA || "긍정적",
                              sideB: news.sideB || "부정적",
                              heatScore:
                                news.heatScore ?? news.controversyScore ?? 50,
                              isVerified: news.isVerified !== false,
                              originalUrl: news.sourceUrl || news.link,
                            }));
                          return arenaCards;
                        })()}
                        onCardClick={async (card) => {
                          const news = currentSectionNews.find(
                            (n) => n.id === card.id,
                          );
                          if (!news) return;

                          // 🔄 Step 205: 기존 대화가 있으면 세션 초기화 후 대기 (이전 대화와 분리)
                          if (displayedMessages.length > 0) {
                            console.log(
                              "[🔄 Step 205] StockArena card click with existing messages - resetting session",
                            );
                            await resetSessionForNewQuestion();
                          }

                          trackAnalyticsEvent("card_click", {
                            topic: card.title.slice(0, 100),
                            country: countryConfig.name,
                            countryCode: countryConfig.code,
                          });
                          setCurrentNewsForBetting(news);
                          setStockQuoteData(null);
                          // 🎯 Step 207: 입력창에 깔끔한 질문만 표시 (raw insightContext 제거)
                          setMessageInput(news.verdictQuestion || card.title);
                          // 🎯 계층형 질문: DB subQuestions가 있으면 sessionStorage에 저장 + 상태 설정
                          if (
                            news.subQuestions &&
                            news.subQuestions.length > 0
                          ) {
                            sessionStorage.setItem(
                              `summon_hierarchical_questions_${embedCode}`,
                              JSON.stringify({
                                parentQuestion: news.title,
                                subQuestions: news.subQuestions,
                                savedAt: Date.now(),
                              }),
                            );
                            console.log(
                              "[🎯 Hierarchical] Saved DB subQuestions for news card:",
                              news.title,
                              news.subQuestions.length,
                              "items",
                            );
                            setCurrentSuggestedQuestions(news.subQuestions);
                            setHierarchicalQuestionsActive(true);
                            hierarchicalQuestionsActiveRef.current = true;
                          } else {
                            sessionStorage.removeItem(
                              `summon_hierarchical_questions_${embedCode}`,
                            );
                            setCurrentSuggestedQuestions(
                              news.suggestedQuestions || [],
                            );
                            setHierarchicalQuestionsActive(false);
                            hierarchicalQuestionsActiveRef.current = false;
                          }
                          const deepDive = news.deepDiveQuestions || null;
                          console.log(
                            "[🔍 DEEP-DIVE DEBUG] StockArena click - news.deepDiveQuestions:",
                            deepDive,
                          );
                          setCurrentDeepDiveQuestions(deepDive);
                          // 🔄 Step 205: 세션 초기화 후 항상 첫 질문으로 처리
                          const isFirstQuestion = true;
                          // 🎯 Step 150: 스냅샷에 deepDiveQuestions 포함 (대화방 컨텍스트 복원용)
                          const snapshotWithQuestions: NewsItem | undefined =
                            isFirstQuestion
                              ? {
                                  ...news,
                                  deepDiveQuestions: deepDive || undefined,
                                }
                              : undefined;
                          // 🎯 Step 203: 뉴스 카드 클릭 시 미리 생성된 verdictQuestion 사용 (LLM 확장 없음)
                          submitQuestion(
                            news.verdictQuestion || card.title, // 📰 DB에 저장된 질문 그대로 사용
                            false,
                            card.originalUrl,
                            card.title, // displayTopic은 viral hook 유지 (UI 표시용)
                            news.title, // searchQuery는 원본 제목 유지 (검색용)
                            snapshotWithQuestions,
                          );
                        }}
                        isLoading={isInternalNewsLoading}
                      />

                      {/* [Level 2: Sub] Fear & Greed Gauge */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FearGreedGauge
                          value={(() => {
                            if (currentSectionNews.length === 0) return 50;
                            const avgHeat =
                              currentSectionNews.reduce(
                                (sum, n) =>
                                  sum +
                                  (n.heatScore ?? n.controversyScore ?? 50),
                                0,
                              ) / currentSectionNews.length;
                            return Math.round(avgHeat);
                          })()}
                          isLoading={isInternalNewsLoading}
                        />

                        {/* 📈 종목 검색 (Stock Search) */}
                        <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
                          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
                            <Search className="w-4 h-4 text-cyan-400" />
                            <span>종목 검색</span>
                          </h3>
                          <div className="relative">
                            <div className="relative">
                              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none z-10" />
                              <Input
                                value={stockSearchQuery}
                                onChange={(e) =>
                                  handleStockSearchInput(e.target.value)
                                }
                                onKeyDown={(e) => {
                                  if (
                                    e.key === "Enter" &&
                                    stockSearchQuery.trim()
                                  ) {
                                    e.preventDefault();
                                    const tickerMatch =
                                      stockSearchQuery.match(/\$?([A-Z]{1,5})/);
                                    if (tickerMatch) {
                                      handleStockResultClick(
                                        tickerMatch[1],
                                        "",
                                      );
                                    } else {
                                      setMessageInput(stockSearchQuery);
                                      submitQuestion(stockSearchQuery, false);
                                    }
                                  }
                                }}
                                placeholder="종목명/티커 입력 (예: AAPL, 테슬라)"
                                disabled={
                                  sendMessageMutation.isPending ||
                                  isWaitingForResponse
                                }
                                className="h-10 pl-10 pr-3 text-sm bg-slate-900/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/20"
                                data-testid="input-stock-search"
                              />
                              {isSearchingStock && (
                                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                  <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
                                </div>
                              )}
                            </div>
                          </div>

                          {/* 🔽 Search Results Dropdown */}
                          {showStockDropdown &&
                            stockSearchResults.length > 0 && (
                              <div className="absolute z-50 w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg shadow-xl overflow-hidden">
                                {stockSearchResults.map((result, idx) => (
                                  <button
                                    key={`${result.symbol}-${idx}`}
                                    onClick={() =>
                                      handleStockResultClick(
                                        result.symbol,
                                        result.shortname,
                                      )
                                    }
                                    className="w-full px-3 py-2.5 flex items-center justify-between hover:bg-slate-700 transition-colors text-left border-b border-slate-700/50 last:border-b-0"
                                    data-testid={`stock-result-${result.symbol}`}
                                  >
                                    <div className="flex items-center gap-2">
                                      <span className="font-bold text-cyan-400 text-sm">
                                        {result.symbol}
                                      </span>
                                      <span className="text-slate-300 text-sm truncate max-w-[180px]">
                                        {result.shortname}
                                      </span>
                                    </div>
                                    <span className="text-xs text-slate-500">
                                      {result.exchange}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}

                          {searchedTicker && (
                            <div className="mt-2 flex items-center gap-2">
                              <Badge
                                variant="secondary"
                                className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30"
                              >
                                {searchedTicker}
                              </Badge>
                              <button
                                onClick={() => setSearchedTicker(null)}
                                className="text-xs text-slate-500 hover:text-slate-300"
                                data-testid="clear-searched-ticker"
                              >
                                Clear
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 뉴스 그리드 */}
                  {isInternalNewsLoading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {[1, 2, 3, 4, 5, 6].map((i) => (
                        <div
                          key={i}
                          className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4 animate-pulse"
                        >
                          <div className="flex items-start gap-3 mb-3">
                            <div className="w-8 h-8 bg-slate-700 rounded-full flex-shrink-0"></div>
                            <div className="flex-1 space-y-2">
                              <div className="h-4 bg-slate-700 rounded w-3/4"></div>
                              <div className="h-3 bg-slate-700/60 rounded w-1/2"></div>
                            </div>
                          </div>
                          <div className="space-y-2">
                            <div className="h-3 bg-slate-700/50 rounded w-full"></div>
                            <div className="h-3 bg-slate-700/50 rounded w-5/6"></div>
                            <div className="h-3 bg-slate-700/50 rounded w-4/6"></div>
                          </div>
                          <div className="mt-4 flex gap-2">
                            <div className="h-6 w-16 bg-slate-700/40 rounded"></div>
                            <div className="h-6 w-16 bg-slate-700/40 rounded"></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : hasLoadError ? (
                    <div className="text-center py-16 text-slate-500">
                      <AlertTriangle className="w-12 h-12 mx-auto mb-3 text-red-400 opacity-70" />
                      <p className="text-sm font-mono text-red-400 mb-4">
                        {errorMessage}
                      </p>
                      <button
                        onClick={() => refetchInternalNews()}
                        className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm rounded-lg transition-colors"
                        data-testid="retry-load-news"
                      >
                        다시 시도 (Retry)
                      </button>
                    </div>
                  ) : isEmptyCategory || currentSectionNews.length === 0 ? (
                    <div className="text-center py-16 text-slate-500">
                      <Newspaper className="w-12 h-12 mx-auto mb-3 opacity-30" />
                      <p className="text-sm font-mono">{emptyMessage}</p>
                    </div>
                  ) : currentSectionNews.length > 0 ? (
                    <div className="animate-fade-in">
                      {/* 💸 MONEY 탭: Arena 아래 나머지 뉴스 (접기/펼치기) - TOP 4 already shown in Arena */}
                      {selectedNewsSection === "money" ? (
                        <>
                          {/* View All Toggle Button */}
                          {currentSectionNews.length > 4 && (
                            <button
                              onClick={() => setShowAllNews(!showAllNews)}
                              className="w-full mb-4 py-3 px-4 bg-slate-800/50 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors flex items-center justify-center gap-2 text-sm font-medium text-slate-300 hover:text-white"
                              data-testid="toggle-all-news"
                            >
                              <ChevronDown
                                className={`w-4 h-4 transition-transform ${showAllNews ? "rotate-180" : ""}`}
                              />
                              {showAllNews
                                ? "접기"
                                : `전체 뉴스 보기 (${currentSectionNews.length - 4}개 더)`}
                            </button>
                          )}

                          {/* Remaining News (Compact List) - Skip first 4 already in Arena */}
                          {showAllNews && currentSectionNews.length > 4 && (
                            <div className="space-y-2">
                              {[...currentSectionNews]
                                .sort(
                                  (a, b) =>
                                    (b.controversyScore ?? 0) -
                                    (a.controversyScore ?? 0),
                                )
                                .slice(4)
                                .map((news) => {
                                  const currentCategory = NEWS_CATEGORIES.find(
                                    (c) => c.id === selectedNewsSection,
                                  );
                                  return (
                                    <button
                                      key={news.id}
                                      onClick={() => {
                                        trackAnalyticsEvent("card_click", {
                                          topic: (
                                            news.transformedTitle || news.title
                                          ).slice(0, 100),
                                          country: countryConfig.name,
                                          countryCode: countryConfig.code,
                                        });
                                        setCurrentNewsForBetting(news);
                                        setStockQuoteData(null);
                                        // 🎯 Step 207 Fix: cleanNewsTitle을 transformedTitle에도 적용
                                        const cleanTitle = cleanNewsTitle(
                                          news.transformedTitle || news.title,
                                        );
                                        setMessageInput(
                                          news.verdictQuestion || cleanTitle,
                                        );
                                        // 🎯 계층형 질문: DB subQuestions가 있으면 sessionStorage에 저장 + 상태 설정
                                        if (
                                          news.subQuestions &&
                                          news.subQuestions.length > 0
                                        ) {
                                          sessionStorage.setItem(
                                            `summon_hierarchical_questions_${embedCode}`,
                                            JSON.stringify({
                                              parentQuestion: news.title,
                                              subQuestions: news.subQuestions,
                                              savedAt: Date.now(),
                                            }),
                                          );
                                          console.log(
                                            "[🎯 Hierarchical] Saved DB subQuestions for compact list:",
                                            news.title,
                                            news.subQuestions.length,
                                            "items",
                                          );
                                          setCurrentSuggestedQuestions(
                                            news.subQuestions,
                                          );
                                          setHierarchicalQuestionsActive(true);
                                          hierarchicalQuestionsActiveRef.current = true;
                                        } else {
                                          sessionStorage.removeItem(
                                            `summon_hierarchical_questions_${embedCode}`,
                                          );
                                          setCurrentSuggestedQuestions(
                                            news.suggestedQuestions || [],
                                          );
                                          setHierarchicalQuestionsActive(false);
                                          hierarchicalQuestionsActiveRef.current = false;
                                        }
                                        console.log(
                                          "[🔍 DEEP-DIVE DEBUG] Compact list click - news.deepDiveQuestions:",
                                          (news as any).deepDiveQuestions,
                                        );
                                        setCurrentDeepDiveQuestions(
                                          (news as any).deepDiveQuestions ||
                                            null,
                                        );
                                        const isFirstQuestion =
                                          displayedMessages.length === 0;
                                        // 🎯 Step 203: 뉴스 카드 클릭 시 미리 생성된 verdictQuestion 사용
                                        submitQuestion(
                                          news.verdictQuestion || cleanTitle, // 📰 DB 질문 우선
                                          false,
                                          news.sourceUrl || news.link,
                                          cleanTitle, // displayTopic
                                          news.title, // searchQuery
                                          isFirstQuestion ? news : undefined,
                                        );
                                      }}
                                      className="group w-full text-left bg-slate-900/50 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 rounded-lg p-3 transition-all duration-200 flex items-center gap-3"
                                      data-testid={`news-item-${news.id}`}
                                      disabled={
                                        sendMessageMutation.isPending ||
                                        isWaitingForResponse
                                      }
                                    >
                                      <span className="text-lg flex-shrink-0">
                                        {currentCategory?.emoji || "🔥"}
                                      </span>
                                      <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-slate-200 truncate">
                                          {cleanNewsTitle(
                                            news.transformedTitle || news.title,
                                          )}
                                        </p>
                                      </div>
                                      {(news.controversyScore ?? 0) >= 6 && (
                                        <span className="px-2 py-0.5 text-xs font-bold bg-red-500/20 text-red-400 rounded-full flex-shrink-0">
                                          🎯
                                        </span>
                                      )}
                                      <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 flex-shrink-0" />
                                    </button>
                                  );
                                })}
                            </div>
                          )}
                        </>
                      ) : (
                        /* 다른 카테고리: 추천 배팅 카드 + 기존 그리드 레이아웃 */
                        <>
                          {/* 🎯 Recommended Betting Card for this Category */}
                          {(() => {
                            const recommendedNews = [...currentSectionNews]
                              .filter((n) => (n.controversyScore ?? 0) >= 6)
                              .sort(
                                (a, b) =>
                                  (b.controversyScore ?? 0) -
                                  (a.controversyScore ?? 0),
                              )[0];
                            const currentCategory = NEWS_CATEGORIES.find(
                              (c) => c.id === selectedNewsSection,
                            );
                            const isCategoryCompleted =
                              betCategoriesCompleted[selectedNewsSection];

                            if (!recommendedNews) return null;

                            return (
                              <div className="mb-6">
                                <div className="flex items-center gap-2 mb-3">
                                  <Target className="w-4 h-4 text-yellow-400" />
                                  <h3 className="text-sm font-bold text-white">
                                    {getUITranslation(
                                      "todaysRecommendedBetting",
                                    )}
                                  </h3>
                                  {isCategoryCompleted && (
                                    <span className="px-2 py-0.5 text-xs font-bold bg-green-500/20 text-green-400 rounded-full border border-green-500/30 flex items-center gap-1">
                                      <Check className="w-3 h-3" />{" "}
                                      {getUITranslation("completed")}
                                    </span>
                                  )}
                                </div>
                                <button
                                  onClick={() => {
                                    // 🎯 Step 207 Fix: cleanNewsTitle을 transformedTitle에도 적용
                                    const cleanTitle = cleanNewsTitle(
                                      recommendedNews.transformedTitle ||
                                        recommendedNews.title,
                                    );
                                    trackAnalyticsEvent("card_click", {
                                      topic: cleanTitle.slice(0, 100),
                                      country: countryConfig.name,
                                      countryCode: countryConfig.code,
                                    });
                                    setCurrentNewsForBetting(recommendedNews);
                                    setStockQuoteData(null);
                                    setMessageInput(
                                      recommendedNews.verdictQuestion ||
                                        cleanTitle,
                                    );
                                    const isFirstQuestion =
                                      displayedMessages.length === 0;
                                    // 🎯 Step 203: 뉴스 카드 클릭 시 미리 생성된 verdictQuestion 사용
                                    submitQuestion(
                                      recommendedNews.verdictQuestion ||
                                        cleanTitle, // 📰 DB 질문 우선
                                      false,
                                      recommendedNews.sourceUrl ||
                                        recommendedNews.link,
                                      cleanTitle, // displayTopic
                                      recommendedNews.title, // searchQuery
                                      isFirstQuestion
                                        ? recommendedNews
                                        : undefined,
                                    );
                                  }}
                                  className={`w-full text-left rounded-xl overflow-hidden transition-all duration-200
                                  ${
                                    isCategoryCompleted
                                      ? "bg-gradient-to-r from-green-900/30 via-slate-900 to-green-900/30 border-2 border-green-500/40"
                                      : "bg-gradient-to-r from-yellow-900/30 via-slate-900 to-orange-900/30 border-2 border-yellow-500/40 hover:border-yellow-400"
                                  }
                                  hover:shadow-lg hover:shadow-yellow-500/10 hover:-translate-y-0.5
                                  active:scale-[0.99]
                                `}
                                  data-testid={`recommended-betting-${recommendedNews.id}`}
                                  disabled={
                                    sendMessageMutation.isPending ||
                                    isWaitingForResponse
                                  }
                                >
                                  <div className="px-4 py-2 flex items-center justify-between bg-slate-800/50">
                                    <div className="flex items-center gap-2">
                                      <span className="text-lg">
                                        {currentCategory?.emoji || "🎯"}
                                      </span>
                                      <span
                                        className={`px-2 py-0.5 text-xs font-bold rounded-full ${
                                          isCategoryCompleted
                                            ? "bg-green-500/20 text-green-400 border border-green-500/30"
                                            : "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 animate-pulse"
                                        }`}
                                      >
                                        {isCategoryCompleted
                                          ? `✅ ${getUITranslation("bettingCompleted")}`
                                          : `🎯 ${getUITranslation("recommendedBetting")}`}
                                      </span>
                                    </div>
                                    <ChevronRight className="w-5 h-5 text-slate-400" />
                                  </div>
                                  <div className="px-4 py-4">
                                    <p className="text-lg font-bold text-white mb-2 line-clamp-2">
                                      {cleanNewsTitle(
                                        recommendedNews.transformedTitle ||
                                          recommendedNews.title,
                                      )}
                                    </p>
                                    <p className="text-sm text-slate-400 line-clamp-3">
                                      {recommendedNews.description ||
                                        recommendedNews.verdictQuestion}
                                    </p>
                                  </div>
                                </button>
                              </div>
                            );
                          })()}
                          {/* All News Grid */}
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {currentSectionNews.map((news) => {
                              const currentCategory = NEWS_CATEGORIES.find(
                                (c) => c.id === selectedNewsSection,
                              );
                              return (
                                <button
                                  key={news.id}
                                  onClick={() => {
                                    trackAnalyticsEvent("card_click", {
                                      topic: (
                                        news.transformedTitle || news.title
                                      ).slice(0, 100),
                                      country: countryConfig.name,
                                      countryCode: countryConfig.code,
                                    });
                                    setCurrentNewsForBetting(news);
                                    setStockQuoteData(null);
                                    // 🎯 Step 207 Fix: cleanNewsTitle을 transformedTitle에도 적용
                                    const cleanTitle = cleanNewsTitle(
                                      news.transformedTitle || news.title,
                                    );
                                    setMessageInput(
                                      news.verdictQuestion || cleanTitle,
                                    );
                                    // 🎯 계층형 질문: DB subQuestions가 있으면 sessionStorage에 저장 + 상태 설정
                                    if (
                                      news.subQuestions &&
                                      news.subQuestions.length > 0
                                    ) {
                                      sessionStorage.setItem(
                                        `summon_hierarchical_questions_${embedCode}`,
                                        JSON.stringify({
                                          parentQuestion: news.title,
                                          subQuestions: news.subQuestions,
                                          savedAt: Date.now(),
                                        }),
                                      );
                                      console.log(
                                        "[🎯 Hierarchical] Saved DB subQuestions for grid:",
                                        news.title,
                                        news.subQuestions.length,
                                        "items",
                                      );
                                      setCurrentSuggestedQuestions(
                                        news.subQuestions,
                                      );
                                      setHierarchicalQuestionsActive(true);
                                      hierarchicalQuestionsActiveRef.current = true;
                                    } else {
                                      sessionStorage.removeItem(
                                        `summon_hierarchical_questions_${embedCode}`,
                                      );
                                      setCurrentSuggestedQuestions(
                                        news.suggestedQuestions || [],
                                      );
                                      setHierarchicalQuestionsActive(false);
                                      hierarchicalQuestionsActiveRef.current = false;
                                    }
                                    const deepDive =
                                      news.deepDiveQuestions || null;
                                    console.log(
                                      "[🔍 DEEP-DIVE DEBUG] Grid click - news.deepDiveQuestions:",
                                      deepDive,
                                    );
                                    setCurrentDeepDiveQuestions(deepDive);
                                    const isFirstQuestion =
                                      displayedMessages.length === 0;
                                    // 🎯 Step 150: 스냅샷에 deepDiveQuestions 포함 (대화방 컨텍스트 복원용)
                                    const snapshotWithQuestions:
                                      | NewsItem
                                      | undefined = isFirstQuestion
                                      ? {
                                          ...news,
                                          deepDiveQuestions:
                                            deepDive || undefined,
                                        }
                                      : undefined;
                                    // 🎯 Step 203: 뉴스 카드 클릭 시 미리 생성된 verdictQuestion 사용
                                    submitQuestion(
                                      news.verdictQuestion || cleanTitle, // 📰 DB 질문 우선
                                      false,
                                      news.sourceUrl || news.link,
                                      cleanTitle, // displayTopic
                                      news.title, // searchQuery
                                      snapshotWithQuestions,
                                    );
                                  }}
                                  className={`group w-full text-left bg-slate-900 border border-slate-800 rounded-lg overflow-hidden transition-all duration-200 
                                hover:border-slate-600 hover:bg-slate-800/70 hover:shadow-lg hover:shadow-slate-900/50 hover:-translate-y-0.5
                                active:scale-[0.98] active:shadow-md active:translate-y-0 active:bg-slate-800
                                focus:outline-none focus:ring-2 focus:ring-cyan-500/50
                                disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none
                                border-l-2 border-l-cyan-500
                              `}
                                  data-testid={`news-item-${news.id}`}
                                  disabled={
                                    sendMessageMutation.isPending ||
                                    isWaitingForResponse
                                  }
                                >
                                  <div className="px-4 py-2 border-b border-slate-800 flex items-center justify-between bg-slate-900">
                                    <div className="flex items-center gap-2">
                                      <span className="text-sm">
                                        {currentCategory?.emoji || "🔥"}
                                      </span>
                                      <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                                        {currentCategory?.label || "NOW"}
                                      </span>
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors" />
                                  </div>

                                  <div className="px-4 py-3">
                                    <p className="text-[16px] font-medium text-slate-100 mb-3 line-clamp-2 leading-[1.6]">
                                      {cleanNewsTitle(
                                        news.transformedTitle || news.title,
                                      )}
                                    </p>

                                    <p className="text-[16px] text-slate-400 line-clamp-3 leading-[1.6]">
                                      {news.description || news.verdictQuestion}
                                    </p>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          ) : (
            /* 대화 기록 - 🎬 Step 44: displayedMessages 사용 (순차 표시) */
            /* 🎯 Step 204: 스크롤 컨테이너 ref 추가 - 사용자 스크롤 감지용 */
            /* 🎯 Step 205 v3: Grid 레이아웃에서 중앙 영역 스크롤 컨테이너 */
            /* 📖 V133.0: 시나리오 모드 - 중앙 정렬 너비 조정 */
            <div className="relative h-full flex">
              {/* 메시지 컨테이너 */}
              <div
                ref={messagesContainerRef}
                className="h-full flex-1 py-4 overflow-y-auto">
              <div
                className={`space-y-3 sm:space-y-4 ${selectedGenre ? "max-w-3xl" : "max-w-4xl"} mx-auto`}
              >
                {/* 🎯 Step 213: Current NODE 박스 제거됨 - 데스크탑 상단 바에 법적 고지 통합 */}

                {/* 🎯 V87.7: anchorTeaser 카드를 메시지 리스트 앞에 한 번만 렌더링 (사용자 질문 위치 보존) */}
                {/* 🎬 V118.0: 시나리오 모드에서는 논쟁 배경 숨김 */}
                {anchorTeaser &&
                  displayedMessages.length > 0 &&
                  !selectedGenre && (
                    <div
                      className="w-full my-4 p-5 bg-gradient-to-r from-slate-900/60 to-slate-800/40 border-l-4 border-emerald-500 rounded-r-lg"
                      data-testid="anchor-teaser-card-top"
                    >
                      <div className="flex items-center gap-2 mb-3">
                        <span className="text-sm font-medium text-emerald-400">
                          {countryConfig.languageCode === "ko"
                            ? "📋 논쟁 배경"
                            : "📋 Discussion Background"}
                        </span>
                        {isSimulation && (
                          <span className="text-xs px-2 py-0.5 bg-amber-500/20 text-amber-400 rounded-full">
                            {countryConfig.languageCode === "ko"
                              ? "🎭 AI 시뮬레이션"
                              : "🎭 AI Simulation"}
                          </span>
                        )}
                      </div>
                      <div className="text-[15px] leading-relaxed text-slate-200 whitespace-pre-line">
                        {anchorTeaser}
                      </div>
                    </div>
                  )}

                {/* 🎯 Step 225: Objective Summary 카드는 메시지 리스트 내에서 렌더링됨 (첫 번째 AI 응답 전에) */}

                {/* 🎯 Step 208-INLINE: 인라인 Reply 블록은 타겟 메시지 바로 다음에 렌더링됨 (아래 참조) */}
                {/* 🎬 Step 44: displayedMessages 사용 (순차 표시, sources 보존) */}
                {/* 🔧 대화 전체에서 모든 검색 소스 수집 (AI 추론 배지용) */}
                {/* V160.8: watchModeTurns가 있으면 해당 렌더링 사용, displayedMessages 렌더링 건너뜀 */}
                {watchModeTurns.length === 0 &&
                  (() => {
                    // 모든 메시지에서 sources를 추출하여 병합 (URL 기준 중복 제거)
                    const rawSources: SourceChunk[] = displayedMessages.flatMap(
                      (msg) => {
                        const msgSources = msg.sources;
                        if (!msgSources) return [];
                        if (Array.isArray(msgSources)) return msgSources;
                        if (
                          msgSources.chunks &&
                          Array.isArray(msgSources.chunks)
                        )
                          return msgSources.chunks;
                        return [];
                      },
                    );

                    // 🎯 V57.0: fullCatalog를 SourceChunk 형식으로 변환 (단일 SourceOfTruth)
                    const fullCatalogAsChunks: SourceChunk[] = fullCatalog.map(
                      (c) => ({
                        id: c.id,
                        title: c.title,
                        url: c.url,
                        snippet: c.snippet,
                      }),
                    );

                    // 🔧 V32.5: sourcesCatalog를 SourceChunk 형식으로 변환 (레거시 fallback용)
                    const catalogAsChunks: SourceChunk[] = sourcesCatalog.map(
                      (c) => ({
                        id: c.id,
                        title: c.title,
                        url: c.url,
                        snippet: c.snippet,
                      }),
                    );

                    // 🎯 V57.0: fullCatalog > rawSources > sourcesCatalog 우선순위
                    const combinedSources =
                      fullCatalogAsChunks.length > 0
                        ? fullCatalogAsChunks
                        : rawSources.length > 0
                          ? rawSources
                          : catalogAsChunks;

                    // URL 기반 중복 제거
                    const seenUrls = new Set<string>();
                    const allConversationSources = combinedSources.filter(
                      (src) => {
                        if (!src.url || seenUrls.has(src.url)) return false;
                        seenUrls.add(src.url);
                        return true;
                      },
                    );

                    // 🎯 Step 225: 첫 번째 AI 메시지 index 찾기 (요약 카드 삽입 위치)
                    const firstAiMessageIndex = displayedMessages.findIndex(
                      (msg) => {
                        const verdictName = !msg.senderName
                          ? extractCharacterNameFromMessage(msg.content)
                          : null;
                        const isVerdict = !!verdictName;
                        const hasAgent = !!msg.agentId || !!msg.agentName;
                        return isVerdict || hasAgent;
                      },
                    );

                    return displayedMessages.map((message, msgIndex) => {
                      // 🎯 Step 225 Revised: 시스템 태그 완전 필터링
                      const agentNameRaw = message.agentName || "";
                      const contentRaw = message.content || "";

                      // 시스템 메시지 체크 (렌더링 스킵)
                      const isMetadataPersonasMessage =
                        agentNameRaw === "METADATA_PERSONAS" ||
                        agentNameRaw.includes("METADATA_PERSONAS") ||
                        contentRaw.includes(
                          SYSTEM_TAGS.METADATA_PERSONAS_START,
                        ) ||
                        contentRaw.includes(SYSTEM_TAGS.METADATA_PERSONAS_END);

                      const isObjectiveSummaryMessage =
                        agentNameRaw === "OBJECTIVE_SUMMARY" ||
                        agentNameRaw.includes("OBJECTIVE_SUMMARY") ||
                        contentRaw.includes(
                          SYSTEM_TAGS.OBJECTIVE_SUMMARY_START,
                        ) ||
                        contentRaw.includes(SYSTEM_TAGS.OBJECTIVE_SUMMARY_END);

                      const isSpeakerTagOnly =
                        agentNameRaw.startsWith("SPEAKER:") ||
                        agentNameRaw.includes(SYSTEM_TAGS.SPEAKER_PREFIX) ||
                        agentNameRaw.includes(SYSTEM_TAGS.END_SPEAKER);

                      if (
                        isMetadataPersonasMessage ||
                        isObjectiveSummaryMessage
                      ) {
                        console.log(
                          "[🚫 Step 225] 시스템 태그 메시지 렌더링 스킵:",
                          agentNameRaw || contentRaw.slice(0, 30),
                        );
                        return null;
                      }

                      // 🎬 V94.5: Director Mode - 삭제된 메시지 완전 숨김
                      // 1. 로컬 편집 상태에서 삭제된 경우
                      // 2. 서버에서 이미 삭제된 경우 (metadata.directorDeleted)
                      // Director Mode에서도 삭제된 메시지는 보이지 않음 (저장 후 영구 삭제)
                      const isLocallyDeleted =
                        directorEditedMessages[message.id]?.deleted;
                      const isPersistedDeleted =
                        (message as any).metadata?.directorDeleted === true;
                      if (isLocallyDeleted || isPersistedDeleted) {
                        return null;
                      }

                      // 🎯 Stage 4: streamParser 함수 사용으로 태그 처리 통합
                      const cleanedAgentName = cleanAgentName(agentNameRaw);

                      // 정리 후 빈 이름이면 스킵
                      if (isSpeakerTagOnly && !cleanedAgentName) {
                        console.log(
                          "[🚫 Step 225] 빈 SPEAKER 이름 메시지 스킵",
                        );
                        return null;
                      }

                      // 🎯 Stage 4: sanitizeMessageContent로 content 정리
                      const cleanContent = sanitizeMessageContent(contentRaw);

                      // 메시지 객체에 정리된 이름과 content 적용 (렌더링 전용)
                      const getFinalAgentName = (): string => {
                        if (cleanedAgentName && cleanedAgentName.length >= 2) {
                          return cleanedAgentName;
                        }
                        // 폴백: streamParser 함수로 정리
                        const fallbackName = cleanAgentName(
                          message.agentName || "",
                        );
                        if (
                          fallbackName.startsWith("[") ||
                          fallbackName.includes("SPEAKER")
                        ) {
                          return "";
                        }
                        return fallbackName;
                      };

                      const cleanedMessage = {
                        ...message,
                        agentName: getFinalAgentName(),
                        content: cleanContent || message.content,
                      };

                      // 🎯 Step 225: 첫 번째 AI 메시지 바로 앞에 요약 카드 삽입
                      const shouldShowSummaryHere =
                        objectiveSummary && msgIndex === firstAiMessageIndex;

                      // 🎯 Step 225 FIX: 이후 모든 로직에서 cleanedMessage 사용
                      // 🎯 Step 206: 배경 설명 메시지 먼저 감지 (다른 타입 체크 전에)
                      const isContextBriefing =
                        cleanedMessage.isContextBriefing === true;

                      // 🎯 Step 206 Fix: isContextBriefing이면 verdict 추출 스킵
                      // 📖 V136.11: 창작 장르에서는 senderName이 있어도 캐릭터 메시지로 처리
                      // 편집 후 senderName이 설정되어도 웹소설 포맷 렌더링이 유지되어야 함
                      // 📖 V510.2: 6개 창작 장르 전체 지원 (romance, regression, office, school, comedy, fanfic)
                      // 📖 V540.1: 서버 로드 메시지 지원 - message.metadata?.sceneGenre 폴백 추가
                      const messageSceneGenreForVerdict = (
                        cleanedMessage.metadata as any
                      )?.sceneGenre;
                      const effectiveGenreForVerdict =
                        messageSceneGenreForVerdict ||
                        selectedGenre ||
                        activeScenarioGenreRef.current;
                      const isWebNovelGenre =
                        effectiveGenreForVerdict &&
                        isCreativeGenreFE(
                          effectiveGenreForVerdict.toLowerCase?.() ||
                            effectiveGenreForVerdict,
                        );
                      const hasWebNovelFormatFlag =
                        (cleanedMessage.metadata as any)?.webNovelFormat ===
                        true;
                      // 📖 V540.1: 패턴 기반 감지 - [이름] "대사" 패턴이 있으면 무조건 V520 활성화
                      const hasVisualNarrativePatternForVerdict =
                        /\[[^\]]+\]\s*[\u201C\u201D""''][^"'\u201C\u201D]*[\u201C\u201D""'']/.test(
                          cleanContent,
                        );
                      const extractedCharName = !isContextBriefing
                        ? extractCharacterNameFromMessage(
                            cleanedMessage.content,
                          )
                        : null;
                      // 웹소설 장르/플래그인 경우: senderName 또는 추출된 이름 사용
                      // 📖 V540.1: 패턴 기반 렌더링 추가 - [이름] "대사" 패턴이 있으면 senderName 또는 추출된 이름 사용
                      // 일반 모드: 기존 로직 유지 (senderName 없을 때만 추출)
                      const verdictCharacterName = isContextBriefing
                        ? null
                        : isWebNovelGenre ||
                            hasWebNovelFormatFlag ||
                            hasVisualNarrativePatternForVerdict
                          ? cleanedMessage.senderName || extractedCharName
                          : !cleanedMessage.senderName
                            ? extractedCharName
                            : null;
                      const isVerdictMessage = !!verdictCharacterName;

                      // 🎙️ Step 48: 앵커 티저 감지 - 하이브리드 방식
                      // 앵커는 agentName='🎙️ 진행자'로 식별 (새 메시지)
                      // 레거시 메시지는 content 휴리스틱으로 감지 (senderId/agentId 없음)
                      const hasAnchorMetadata =
                        cleanedMessage.agentName === "🎙️ 진행자";
                      // 레거시: agentName 없고, 사용자 아님(senderId 없음), 에이전트 아님(agentId 없음)
                      const isLegacyAnchorPattern =
                        !cleanedMessage.agentName &&
                        !cleanedMessage.senderId &&
                        !cleanedMessage.agentId &&
                        cleanedMessage.content &&
                        (cleanedMessage.content.includes("시작합니다") ||
                          cleanedMessage.content.includes("알아보겠습니다") ||
                          cleanedMessage.content.includes("따져보겠습니다") ||
                          cleanedMessage.content.includes(
                            "입장을 들어보겠습니다",
                          ) ||
                          cleanedMessage.content.includes("검증하겠습니다") ||
                          cleanedMessage.content.includes(
                            "흥미로운 상황입니다",
                          ) ||
                          cleanedMessage.content.includes("답변을") ||
                          cleanedMessage.content.includes("관계자들 입장"));
                      // 새 메시지: agentName 메타데이터로 확정 감지
                      // 레거시: content 패턴 + 메타데이터 부재로 감지
                      const isAnchorTeaser =
                        !isVerdictMessage &&
                        (hasAnchorMetadata || isLegacyAnchorPattern);

                      // 🚫 Step 60: SUMMON_FAILED 시스템 메시지 감지
                      const isSystemMessage =
                        cleanedMessage.agentName === "System" ||
                        (cleanedMessage.content &&
                          cleanedMessage.content.startsWith("🚫"));

                      // 🎬 V118.0: Scene Break 메시지 감지
                      const isSceneBreak =
                        (cleanedMessage as any).senderName === "Scene Break" ||
                        (cleanedMessage.content &&
                          cleanedMessage.content.match(
                            /^---\s*Scene\s+\d+\s*---$/i,
                          ));

                      const isUser =
                        !cleanedMessage.agentId &&
                        !isVerdictMessage &&
                        !isAnchorTeaser &&
                        !isSystemMessage &&
                        !isContextBriefing &&
                        !isSceneBreak;

                      // 🎯 Step 16v2: 앵커 티저 감지 헬퍼 함수
                      const checkIsAnchorTeaser = (msg: typeof message) => {
                        const verdictName = !msg.senderName
                          ? extractCharacterNameFromMessage(msg.content)
                          : null;
                        const isVerdict = !!verdictName;
                        const hasAnchorMeta = msg.agentName === "🎙️ 진행자";
                        const isLegacyPattern =
                          !msg.agentName &&
                          !msg.senderId &&
                          !msg.agentId &&
                          msg.content &&
                          (msg.content.includes("시작합니다") ||
                            msg.content.includes("알아보겠습니다") ||
                            msg.content.includes("따져보겠습니다") ||
                            msg.content.includes("입장을 들어보겠습니다") ||
                            msg.content.includes("검증하겠습니다") ||
                            msg.content.includes("흥미로운 상황입니다") ||
                            msg.content.includes("답변을") ||
                            msg.content.includes("관계자들 입장"));
                        return !isVerdict && (hasAnchorMeta || isLegacyPattern);
                      };

                      const checkIsUserMessage = (msg: typeof message) => {
                        const verdictName = !msg.senderName
                          ? extractCharacterNameFromMessage(msg.content)
                          : null;
                        const isVerdict = !!verdictName;
                        const isTeaserMsg = checkIsAnchorTeaser(msg);
                        const isSystemMsg =
                          msg.agentName === "System" ||
                          (msg.content && msg.content.startsWith("🚫"));
                        return (
                          !msg.agentId &&
                          !isVerdict &&
                          !isTeaserMsg &&
                          !isSystemMsg
                        );
                      };

                      // 🎯 Step 16v2 Final: 사용자 질문 → 앵커 티저 교체 로직
                      // 다음 메시지가 앵커 티저라면 현재 사용자 질문은 숨김 (교체 효과)
                      const nextMessage = displayedMessages[msgIndex + 1];
                      const nextIsAnchorTeaser =
                        nextMessage && checkIsAnchorTeaser(nextMessage);
                      // 🎬 V118.0: 시나리오 모드에서 첫 번째 사용자 질문 숨김
                      const isFirstUserMessage = isUser && msgIndex === 0;
                      const hideUserQuestion =
                        isUser &&
                        (nextIsAnchorTeaser ||
                          (selectedGenre && isFirstUserMessage));

                      const agent = cleanedMessage.agent;
                      const hasPerspectives =
                        cleanedMessage.id &&
                        perspectivesByMessage[cleanedMessage.id]?.length > 0;

                      // 🎯 V87.8: 사용자가 선택한 관점 또는 소환한 인물 감지
                      const isUserSelection =
                        cleanedMessage.senderId === "user-selection";
                      const isUserSummoned =
                        !!(cleanedMessage as any).isSummonedByUser ||
                        (cleanedMessage.analysisResult as any)
                          ?.isSummonedByUser === true;

                      // 🎯 V87.8: 오른쪽 정렬 조건 확장
                      // 1. 사용자 질문 (isUser)
                      // 2. 사용자가 선택한 관점 (isUserSelection)
                      // 3. 사용자가 소환한 인물 (isUserSummoned)
                      // 4. 앵커 티저 (isAnchorTeaser)
                      // 단, 배경 설명 메시지(isContextBriefing)는 왼쪽 정렬 유지
                      // 🎬 V132.9: Director Mode - 위치 우선순위: 현재 편집 > 저장된 metadata > 기본 정렬
                      const directorPosition =
                        directorEditedMessages[message.id]?.position;
                      const savedPosition = (message.metadata as any)
                        ?.speakerPosition;
                      const defaultAlignment =
                        (isUser ||
                          isAnchorTeaser ||
                          isUserSelection ||
                          isUserSummoned) &&
                        !isContextBriefing;
                      const isRightAligned = directorPosition
                        ? directorPosition === "right"
                        : savedPosition
                          ? savedPosition === "right"
                          : defaultAlignment;

                      // 사용자 질문이 앵커 티저로 교체될 경우 렌더링 건너뛰기
                      if (hideUserQuestion) {
                        return null;
                      }

                      // 🎯 V87.7: anchorTeaser 카드는 메시지 리스트 앞에서 한 번만 렌더링됨 (7498-7518 라인)

                      // 🎯 Step 225 Fix: 요약 카드 - 전체 폭 카드 디자인 (border-l-4)
                      const summaryCard = shouldShowSummaryHere ? (
                        <div
                          key="objective-summary-inline"
                          className="w-full my-4 p-5 bg-slate-900/40 border-l-4 border-blue-500 rounded-r-lg"
                          data-testid="objective-summary-card-inline"
                        >
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-sm font-medium text-blue-400">
                              💡 Objective Summary
                            </span>
                          </div>
                          <p className="text-[15px] leading-relaxed text-slate-200">
                            {objectiveSummary}
                          </p>
                        </div>
                      ) : null;

                      // 🎯 Step 208-INLINE: Reply 모드에서 다른 메시지 dimming (모바일만)
                      const shouldDimMessage =
                        replyToMessage &&
                        cleanedMessage.id !== replyToMessage.id;
                      const isReplyTarget =
                        replyToMessage &&
                        cleanedMessage.id === replyToMessage.id;

                      // 🎯 Step 208-INLINE: 타겟 메시지 바로 다음에 인라인 reply 블록 렌더링
                      // "Tap to focus" 제거, 자동 포커스로 키보드 즉시 열림
                      const inlineReplyBlock = isReplyTarget ? (
                        <div
                          key={`reply-block-${cleanedMessage.id}`}
                          className="sm:hidden sticky top-0 z-20 my-3 bg-slate-950/98 backdrop-blur-sm rounded-xl border-2 border-cyan-500/60 shadow-xl shadow-cyan-900/30 p-3"
                          data-testid="inline-reply-block"
                        >
                          {/* 헤더: 취소 버튼 */}
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs text-cyan-400 font-medium">
                              {countryConfig.languageCode === "ko"
                                ? "💬 답장 작성 중"
                                : "💬 Replying"}
                            </span>
                            <button
                              type="button"
                              onClick={() => setReplyToMessage(null)}
                              className="text-xs text-slate-400 hover:text-slate-200 px-2 py-1 rounded bg-slate-800/80"
                              data-testid="button-cancel-inline-reply"
                            >
                              {countryConfig.languageCode === "ko"
                                ? "✕ 취소"
                                : "✕ Cancel"}
                            </button>
                          </div>

                          {/* 압축된 타겟 메시지 미리보기 */}
                          <div
                            className="rounded-lg px-3 py-2 mb-3 border text-slate-300 text-sm max-h-[12vh] overflow-y-auto"
                            style={{
                              backgroundColor: `${replyToMessage.themeColor ?? "#06b6d4"}08`,
                              borderColor: `${replyToMessage.themeColor ?? "#06b6d4"}30`,
                            }}
                          >
                            <div className="flex items-center gap-1.5 mb-1">
                              <span
                                className="font-bold text-xs"
                                style={{
                                  color: replyToMessage.themeColor ?? "#06b6d4",
                                }}
                              >
                                {replyToMessage.agentName}
                              </span>
                            </div>
                            <div className="leading-relaxed line-clamp-2">
                              {replyToMessage.fullContent}
                            </div>
                          </div>

                          {/* 전용 reply 입력 폼 - autoFocus로 키보드 자동 열림, 멀티라인 지원 */}
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (
                                messageInput.trim() &&
                                !sendMessageMutation.isPending &&
                                !isWaitingForResponse
                              ) {
                                submitQuestion(messageInput.trim(), true);
                                setReplyToMessage(null);
                              }
                            }}
                            className="flex gap-2 items-end"
                          >
                            <div className="flex-1 min-w-0">
                              <textarea
                                key={`reply-input-${replyActivationCounter}`}
                                ref={replyInputRef}
                                autoFocus
                                value={messageInput}
                                onChange={(e) => {
                                  setMessageInput(e.target.value);
                                  // 🎯 Step 208-MULTI: 동적 높이 조절 (최대 5행)
                                  const textarea = e.target;
                                  textarea.style.height = "auto";
                                  const lineHeight = 20;
                                  const maxRows = 5;
                                  const maxHeight = lineHeight * maxRows;
                                  textarea.style.height = `${Math.min(textarea.scrollHeight, maxHeight)}px`;
                                }}
                                onKeyDown={(e) => {
                                  // Enter로 제출, Shift+Enter로 줄바꿈
                                  if (e.key === "Enter" && !e.shiftKey) {
                                    e.preventDefault();
                                    if (
                                      messageInput.trim() &&
                                      !sendMessageMutation.isPending &&
                                      !isWaitingForResponse
                                    ) {
                                      submitQuestion(messageInput.trim(), true);
                                      setReplyToMessage(null);
                                    }
                                  }
                                }}
                                placeholder={
                                  countryConfig.languageCode === "ko"
                                    ? "질문을 입력하세요..."
                                    : "Type your question..."
                                }
                                disabled={
                                  sendMessageMutation.isPending ||
                                  isWaitingForResponse
                                }
                                rows={1}
                                className="w-full min-h-[40px] max-h-[100px] py-2.5 px-3 text-sm bg-slate-800/80 border border-slate-600 rounded-md text-white placeholder:text-slate-500 resize-none focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
                                style={{
                                  lineHeight: "20px",
                                  whiteSpace: "pre-wrap",
                                  wordWrap: "break-word",
                                  overflowWrap: "break-word",
                                  wordBreak: "break-word",
                                  overflowY: "auto",
                                }}
                                data-testid="input-inline-reply"
                              />
                            </div>
                            <Button
                              type="submit"
                              disabled={
                                !messageInput.trim() ||
                                sendMessageMutation.isPending ||
                                isWaitingForResponse
                              }
                              size="sm"
                              className="h-10 px-4 bg-cyan-600 hover:bg-cyan-500 flex-shrink-0"
                              data-testid="button-submit-inline-reply"
                            >
                              {sendMessageMutation.isPending ||
                              isWaitingForResponse ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Send className="w-4 h-4" />
                              )}
                            </Button>
                          </form>
                        </div>
                      ) : null;

                      return (
                        <Fragment
                          key={`${message.id}-${hasPerspectives ? "with-perspectives" : "no-perspectives"}`}
                        >
                          {/* 🎯 V87.7: anchorTeaser 카드는 메시지 리스트 앞에서 한 번만 렌더링됨 */}
                          {/* 🎯 Step 225: 첫 번째 AI 메시지 앞에 요약 카드 인라인 렌더링 */}
                          {summaryCard}
                          {/* 📖 V131.0: 시나리오 모드 - 중앙 정렬 단일 컬럼 / 일반 모드 - 좌우 정렬 */}
                          <div
                            className={`flex ${selectedGenre ? "justify-center" : isRightAligned ? "justify-end" : "justify-start"} transition-opacity ${shouldDimMessage ? "opacity-30 sm:opacity-100" : ""}`}
                            data-testid={`message-${message.id}`}
                          >
                            <div
                              className={`${selectedGenre ? "w-full" : isRightAligned ? "max-w-[85%]" : "max-w-[95%] sm:max-w-[85%]"} ${isRightAligned && !selectedGenre ? "" : "order-1"}`}
                            >
                              {/* 🎯 Step 206: 배경 설명 메시지 - 질문 맥락을 AI 응답 전에 표시 */}
                              {isContextBriefing && (
                                <div className="flex items-start gap-2 sm:gap-3">
                                  {/* 아이콘 영역 */}
                                  <div className="flex-shrink-0 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br from-slate-700 to-slate-800 flex items-center justify-center border border-slate-600">
                                    <span className="text-sm sm:text-base">
                                      📰
                                    </span>
                                  </div>

                                  {/* 말풍선 영역 */}
                                  <div className="flex-1">
                                    <div
                                      className="relative px-3 sm:px-4 py-2 sm:py-3 rounded-xl sm:rounded-2xl border"
                                      style={{
                                        background:
                                          "linear-gradient(135deg, rgba(51, 65, 85, 0.9) 0%, rgba(30, 41, 59, 0.95) 100%)",
                                        borderColor: "rgba(100, 116, 139, 0.4)",
                                        boxShadow:
                                          "0 2px 8px rgba(0, 0, 0, 0.15)",
                                      }}
                                    >
                                      {/* 헤더: Context 라벨 */}
                                      <div className="flex items-center gap-1.5 mb-1.5">
                                        <span className="text-[10px] sm:text-xs font-medium text-slate-400 uppercase tracking-wider">
                                          {countryConfig?.languageCode === "ko"
                                            ? "배경"
                                            : "Context"}
                                        </span>
                                      </div>
                                      {/* 내용 */}
                                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                                        {message.content}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {/* VERDICT 캐릭터 메시지 - Step 45: 통일된 포맷 + 캐릭터별 색상 */}
                              {/* 🎯 Step 16v2: 긴 메시지는 의미 기반으로 2-3개 말풍선으로 분할 */}
                              {isVerdictMessage &&
                                verdictCharacterName &&
                                (() => {
                                  const charColor =
                                    getCharacterColor(verdictCharacterName);
                                  const { displayName: parsedName, role } =
                                    parseCharacterForAvatar(
                                      verdictCharacterName,
                                    );
                                  // 🎬 V94.0: Director Mode - 편집된 이름 우선 사용
                                  let displayName =
                                    directorEditedMessages[message.id]
                                      ?.senderName ?? parsedName;

                                  // 🎬 V118.0: Persona Identity Lockdown - 시나리오 모드에서 Casting 이름으로 100% 강제 치환
                                  if (
                                    selectedGenre &&
                                    characterInputChips.length > 0
                                  ) {
                                    // Casting 이름과 가장 유사한 이름 찾기 (부분 매칭)
                                    const matchedCastName =
                                      characterInputChips.find((castName) => {
                                        const castNameNormalized = castName
                                          .toLowerCase()
                                          .trim();
                                        const displayNameNormalized =
                                          displayName.toLowerCase().trim();
                                        // 정확 매칭 또는 포함 관계
                                        return (
                                          castNameNormalized ===
                                            displayNameNormalized ||
                                          castNameNormalized.includes(
                                            displayNameNormalized,
                                          ) ||
                                          displayNameNormalized.includes(
                                            castNameNormalized,
                                          )
                                        );
                                      });
                                    if (matchedCastName) {
                                      displayName = matchedCastName; // Casting 이름으로 치환
                                    } else {
                                      // 🎬 V118.0 Fix: 시스템 페르소나 명칭이면 role에서 힌트 찾기, 없으면 원본 유지
                                      const systemLabels = [
                                        "교수",
                                        "박사",
                                        "전문가",
                                        "professor",
                                        "expert",
                                        "doctor",
                                        "연구원",
                                        "분석가",
                                        "학자",
                                      ];
                                      const isSystemLabel = systemLabels.some(
                                        (label) =>
                                          displayName
                                            .toLowerCase()
                                            .includes(label.toLowerCase()),
                                      );
                                      if (isSystemLabel && role) {
                                        // role에서 캐스팅 매칭 시도
                                        const roleMatchedCast =
                                          characterInputChips.find(
                                            (castName) =>
                                              role
                                                .toLowerCase()
                                                .includes(
                                                  castName.toLowerCase(),
                                                ) ||
                                              castName
                                                .toLowerCase()
                                                .includes(role.toLowerCase()),
                                          );
                                        if (roleMatchedCast) {
                                          displayName = roleMatchedCast;
                                        }
                                        // 매칭 안 되면 원본 displayName 유지 (misattribution 방지)
                                      }
                                    }
                                  }

                                  // 메시지 내용 정리
                                  // 🎬 V132.5: Director 편집 내용이 있으면 우선 적용 (편집 후에도 입력 유지)
                                  let cleanContent =
                                    directorEditedMessages[message.id]
                                      ?.content ?? message.content;
                                  // 🎯 Step 225 Fix: 시스템 태그 완전 제거 (Director 편집이 없을 때만 정제)
                                  if (
                                    !directorEditedMessages[message.id]?.content
                                  ) {
                                    cleanContent = cleanContent
                                      .replace(
                                        new RegExp(
                                          `${SYSTEM_TAGS.OBJECTIVE_SUMMARY_START.replace(/[[\]]/g, "\\$&")}[\\s\\S]*?${SYSTEM_TAGS.OBJECTIVE_SUMMARY_END.replace(/[[\]]/g, "\\$&")}`,
                                          "g",
                                        ),
                                        "",
                                      )
                                      .replace(
                                        new RegExp(
                                          SYSTEM_TAGS.OBJECTIVE_SUMMARY_END.replace(
                                            /[[\]]/g,
                                            "\\$&",
                                          ),
                                          "g",
                                        ),
                                        "",
                                      )
                                      .replace(
                                        new RegExp(
                                          SYSTEM_TAGS.OBJECTIVE_SUMMARY_START.replace(
                                            /[[\]]/g,
                                            "\\$&",
                                          ),
                                          "g",
                                        ),
                                        "",
                                      )
                                      .replace(
                                        /\[[^\]]+::[^\]]+::[^\]]+::[^\]]+\]/g,
                                        "",
                                      ) // [Name::Title::Icon::Role] 패턴 제거
                                      .replace(
                                        /\[[^\]]+::[^\]]+::[^\]]+\]/g,
                                        "",
                                      ) // [Name::Title::Role] 패턴 제거
                                      .replace(/\[[^\]]+::[^\]]+\]/g, ""); // [Name::Role] 패턴 제거
                                    cleanContent = cleanContent.replace(
                                      /^\*\*[^\s\*]+\s*[^\*]+\*\*\s*\n*/m,
                                      "",
                                    );

                                    // 🎬 V118.0: 시나리오 모드에서 뉴스 주석([1], [2] 등) 완벽 필터링
                                    if (selectedGenre) {
                                      cleanContent = cleanContent.replace(
                                        /\[\d+\]/g,
                                        "",
                                      ); // [1], [2], [3] 등 제거
                                      cleanContent = cleanContent.replace(
                                        /\s+/g,
                                        " ",
                                      ); // 연속 공백 정리
                                    }
                                    cleanContent = cleanContent.trim();
                                  }

                                  // 🎯 의미 기반 분할 로직
                                  const computeSemanticChunks = (
                                    text: string,
                                  ): string[] => {
                                    // 최소 분할 길이: 200자 이상일 때만 분할 시도
                                    if (text.length < 200) return [text];

                                    // 한국어 전환어/구조 마커 (우선순위별)
                                    const transitionMarkers = [
                                      // 결론/요약 (최고 우선순위)
                                      {
                                        pattern:
                                          /\.\s*(결국|요약하면|정리하면|결론적으로|내 생각엔|내 생각에)/g,
                                        score: 5,
                                      },
                                      // 대조/전환 (높은 우선순위)
                                      {
                                        pattern:
                                          /\.\s*(하지만|그런데|그러나|반면|반대로|한편|솔직히)/g,
                                        score: 4,
                                      },
                                      // 추가/발전 (중간 우선순위)
                                      {
                                        pattern:
                                          /\.\s*(게다가|더욱이|또한|그리고|심지어|뿐만 아니라)/g,
                                        score: 3,
                                      },
                                      // 예시/설명 (낮은 우선순위)
                                      {
                                        pattern:
                                          /\.\s*(예를 들어|예컨대|즉|다시 말해)/g,
                                        score: 2,
                                      },
                                      // 시간 전환
                                      {
                                        pattern:
                                          /\.\s*(지금|현재|요즘|과거에는?|예전에는?|그때)/g,
                                        score: 3,
                                      },
                                    ];

                                    // 문장 단위로 분할 (마침표, 물음표, 느낌표 기준)
                                    const sentences = text
                                      .split(/(?<=[.?!])\s+/)
                                      .filter((s) => s.trim());
                                    if (sentences.length < 2) return [text];

                                    // 각 문장 시작점에 점수 매기기
                                    const candidates: {
                                      index: number;
                                      score: number;
                                      pos: number;
                                    }[] = [];
                                    let charPos = 0;

                                    for (let i = 1; i < sentences.length; i++) {
                                      charPos += sentences[i - 1].length + 1;
                                      let score = 0;

                                      // 전환어 점수 계산
                                      for (const marker of transitionMarkers) {
                                        if (
                                          marker.pattern.test(
                                            "." + sentences[i],
                                          )
                                        ) {
                                          score = Math.max(score, marker.score);
                                        }
                                        marker.pattern.lastIndex = 0; // 정규식 리셋
                                      }

                                      // 빈 줄(단락 구분)이 있으면 추가 점수
                                      if (
                                        text
                                          .substring(charPos - 5, charPos + 5)
                                          .includes("\n\n")
                                      ) {
                                        score += 2;
                                      }

                                      // 길이 균형 점수 (중간 지점에 가까울수록 높음)
                                      const ratio = charPos / text.length;
                                      if (ratio > 0.3 && ratio < 0.7)
                                        score += 1;

                                      if (score > 0) {
                                        candidates.push({
                                          index: i,
                                          score,
                                          pos: charPos,
                                        });
                                      }
                                    }

                                    // 점수 높은 순 정렬
                                    candidates.sort(
                                      (a, b) => b.score - a.score,
                                    );

                                    // 분할점 선택 (최대 2개 = 3청크)
                                    const MIN_CHUNK_LENGTH = 120;
                                    const splitIndices: number[] = [];

                                    for (const cand of candidates) {
                                      if (splitIndices.length >= 2) break;

                                      // 이미 선택된 분할점과 너무 가까우면 스킵
                                      const tooClose = splitIndices.some(
                                        (idx) => {
                                          const existingPos = sentences
                                            .slice(0, idx)
                                            .join(" ").length;
                                          return (
                                            Math.abs(cand.pos - existingPos) <
                                            MIN_CHUNK_LENGTH
                                          );
                                        },
                                      );

                                      if (!tooClose) {
                                        splitIndices.push(cand.index);
                                      }
                                    }

                                    // 분할점이 없으면 원본 반환
                                    if (splitIndices.length === 0)
                                      return [text];

                                    // 청크 생성
                                    splitIndices.sort((a, b) => a - b);
                                    const chunks: string[] = [];
                                    let start = 0;

                                    for (const idx of splitIndices) {
                                      const chunk = sentences
                                        .slice(start, idx)
                                        .join(" ")
                                        .trim();
                                      if (chunk.length >= MIN_CHUNK_LENGTH) {
                                        chunks.push(chunk);
                                        start = idx;
                                      }
                                    }

                                    // 마지막 청크
                                    const lastChunk = sentences
                                      .slice(start)
                                      .join(" ")
                                      .trim();
                                    if (lastChunk.length > 0) {
                                      // 마지막 청크가 너무 짧으면 이전 청크에 병합
                                      if (
                                        lastChunk.length < MIN_CHUNK_LENGTH &&
                                        chunks.length > 0
                                      ) {
                                        chunks[chunks.length - 1] +=
                                          " " + lastChunk;
                                      } else {
                                        chunks.push(lastChunk);
                                      }
                                    }

                                    return chunks.length > 0 ? chunks : [text];
                                  };

                                  // 🎬 V132.4: Director Mode일 때 chunk 분할 건너뛰기 - 전체 내용을 단일 블록으로 편집
                                  const chunks = isDirectorMode
                                    ? [cleanContent]
                                    : computeSemanticChunks(cleanContent);

                                  // 🎯 Step 207: 디버그 로그 - VERDICT 메시지 렌더링 확인 (세션당 1회)
                                  if (
                                    typeof window !== "undefined" &&
                                    !(window as any).__step207LogShown
                                  ) {
                                    console.log(
                                      "[📱 Step 207] VERDICT 메시지 렌더링: CallNAskUnified.tsx - 모바일 헤더 적용됨",
                                    );
                                    (window as any).__step207LogShown = true;
                                  }

                                  // 🎯 Step 217v3: 아바타에 표시할 첫 글자 추출
                                  const avatarInitial =
                                    verdictCharacterName
                                      ?.charAt(0)
                                      ?.toUpperCase() || "?";

                                  // 📖 V131.0: 시나리오 모드 - 웹소설 스타일 렌더링
                                  // 말풍선, 아바타, 하트 아이콘 제거, 대사 형식으로 변환
                                  // 🎬 V160.16: isWebNovelFormat일 때는 모든 콘텐츠를 WebNovelContent로 통일 (스타일 일관성)
                                  // 📖 V540.1: effectiveGenre 계산 - message.metadata?.sceneGenre 폴백 추가 (서버 로드 팬픽 지원)
                                  // 우선순위: message.metadata?.sceneGenre > selectedGenre > activeScenarioGenreRef
                                  const messageSceneGenre = (
                                    message.metadata as any
                                  )?.sceneGenre;
                                  const effectiveGenreForDisplay =
                                    messageSceneGenre ||
                                    selectedGenre ||
                                    activeScenarioGenreRef.current;
                                  // 📖 V520.18: 패턴 기반 렌더링 - [이름] "대사" 패턴이 있으면 장르와 관계없이 V520 적용
                                  // 📖 V540.1: 정규식 확장 - 일반 따옴표("") 및 작은따옴표('') 지원 추가
                                  const hasVisualNarrativePattern =
                                    /\[[^\]]+\]\s*[\u201C\u201D""''][^"'\u201C\u201D]*[\u201C\u201D""'']/.test(
                                      cleanContent,
                                    );

                                  if (
                                    effectiveGenreForDisplay ||
                                    hasVisualNarrativePattern
                                  ) {
                                    // 📖 V136.0: 창작 장르는 웹소설 포맷 (화자 라벨 숨김 + 지문/대사 분리)
                                    // 📖 V136.10: metadata.webNovelFormat 플래그로 편집 후에도 웹소설 렌더링 유지
                                    // 📖 V520.18: 7개 창작 장르 전체 지원 + 패턴 우선 렌더링
                                    const isWebNovelFormat =
                                      hasVisualNarrativePattern ||
                                      (effectiveGenreForDisplay &&
                                        isCreativeGenreFE(
                                          effectiveGenreForDisplay.toLowerCase?.() ||
                                            effectiveGenreForDisplay,
                                        )) ||
                                      (message.metadata as any)
                                        ?.webNovelFormat === true;

                                    // 📖 V131.1: 확장된 지문/내레이션 감지 패턴
                                    // 🎬 V160.16: isWebNovelFormat이 아닌 시나리오 모드에서만 사용 (debate/documentary)
                                    const narrationPatterns = [
                                      /^\(/, // (지문)
                                      /^\*/, // *액션*
                                      /^\[장면/,
                                      /^\[지문/,
                                      /^\[시간\]/,
                                      /^\[장소\]/,
                                      /^\[배경\]/,
                                      /^\[분위기\]/,
                                      /^\[상황\]/,
                                      /^\[time\]/i,
                                      /^\[location\]/i,
                                      /^\[setting\]/i,
                                      /^\[scene\]/i,
                                      /^\[mood\]/i,
                                      /^\[place\]/i,
                                      /^\[늦은/,
                                      /^\[어느/,
                                      /^\[오후/,
                                      /^\[오전/,
                                      /^\[아침/,
                                      /^\[저녁/,
                                      /^\[밤/,
                                      /^\[새벽/,
                                      /^\[(late|early|morning|evening|night|afternoon|dawn|dusk)/i,
                                    ];
                                    const trimmedContent = cleanContent.trim();
                                    const isNarration = narrationPatterns.some(
                                      (pattern) => pattern.test(trimmedContent),
                                    );

                                    return (
                                      <div
                                        className={NOVEL_STYLE.container}
                                        data-testid={`novel-message-${message.id}`}
                                      >
                                        {/* 🎬 V160.16: isWebNovelFormat(fanfic/comedy)일 때는 모든 콘텐츠를 WebNovelContent로 렌더링 */}
                                        {isNarration && !isWebNovelFormat ? (
                                          // 지문/내레이션 스타일 (debate/documentary 등 비-웹소설 시나리오용)
                                          <div
                                            className={NOVEL_STYLE.narration}
                                          >
                                            {isDirectorMode ? (
                                              <div
                                                contentEditable
                                                suppressContentEditableWarning
                                                onBlur={(e) => {
                                                  const newContent =
                                                    getTextFromContentEditable(
                                                      e.currentTarget,
                                                    );
                                                  updateDirectorEdit(
                                                    message.id,
                                                    { content: newContent },
                                                  );
                                                }}
                                                onKeyDown={(e) => {
                                                  if (
                                                    e.key === "Enter" &&
                                                    !e.shiftKey
                                                  ) {
                                                    e.preventDefault();
                                                    e.currentTarget.blur();
                                                  }
                                                }}
                                                className={NOVEL_STYLE.editable}
                                                data-testid={`editable-narration-${message.id}`}
                                                dangerouslySetInnerHTML={{
                                                  __html: textToSafeHtml(
                                                    directorEditedMessages[
                                                      message.id
                                                    ]?.content ?? cleanContent,
                                                  ),
                                                }}
                                              />
                                            ) : (
                                              <span>{cleanContent}</span>
                                            )}
                                          </div>
                                        ) : isWebNovelFormat ? (
                                          // 📖 V136.0: 웹소설 포맷 - 화자 라벨 숨김 + 지문/대사 분리 행갈이
                                          // 📖 V136.7: Director Mode WYSIWYG - 일반 모드 레이아웃 유지하면서 인라인 편집
                                          <div
                                            className={
                                              NOVEL_STYLE.webNovelBlock
                                            }
                                          >
                                            <WebNovelContent
                                              content={
                                                directorEditedMessages[
                                                  message.id
                                                ]?.content ?? cleanContent
                                              }
                                              speakerColor={
                                                directorEditedMessages[
                                                  message.id
                                                ]?.textColor ??
                                                (message.metadata as any)
                                                  ?.textColor
                                              }
                                              narrationColor={
                                                directorEditedMessages[
                                                  message.id
                                                ]?.narrationColor ??
                                                (message.metadata as any)
                                                  ?.narrationColor
                                              }
                                              isEditable={isDirectorMode}
                                              messageId={message.id}
                                              onContentChange={(newContent) =>
                                                updateDirectorEdit(message.id, {
                                                  content: newContent,
                                                })
                                              }
                                              onDialogueColorChange={(color) =>
                                                updateDirectorEdit(message.id, {
                                                  textColor: color,
                                                })
                                              }
                                              onNarrationColorChange={(color) =>
                                                updateDirectorEdit(message.id, {
                                                  narrationColor: color,
                                                })
                                              }
                                            />
                                          </div>
                                        ) : (
                                          // 대사 스타일: [화자 이름]: "대사"
                                          <div className={NOVEL_STYLE.dialogue}>
                                            <span
                                              className={NOVEL_STYLE.speaker}
                                              style={{
                                                color: charColor.primary,
                                              }}
                                            >
                                              {isDirectorMode ? (
                                                <input
                                                  type="text"
                                                  key={`novel-name-${message.id}-${displayName}`}
                                                  defaultValue={
                                                    directorEditedMessages[
                                                      message.id
                                                    ]?.senderName ?? displayName
                                                  }
                                                  onBlur={(e) => {
                                                    const newName =
                                                      e.target.value.trim();
                                                    const originalValue =
                                                      directorEditedMessages[
                                                        message.id
                                                      ]?.senderName ??
                                                      displayName;
                                                    if (
                                                      newName &&
                                                      newName !== originalValue
                                                    ) {
                                                      setCascadeDialog({
                                                        type: "name",
                                                        messageId: message.id,
                                                        originalName:
                                                          displayName,
                                                        newName: newName,
                                                      });
                                                    }
                                                  }}
                                                  onKeyDown={(e) =>
                                                    e.key === "Enter" &&
                                                    e.currentTarget.blur()
                                                  }
                                                  className="bg-transparent border-b border-amber-500/50 focus:border-amber-500 focus:outline-none font-semibold"
                                                  style={{
                                                    color: charColor.primary,
                                                  }}
                                                  data-testid={`novel-edit-name-${message.id}`}
                                                />
                                              ) : (
                                                displayName
                                              )}
                                              :
                                            </span>
                                            {/* 📖 V131.2: 따옴표는 contentEditable 외부에 배치하여 중복 방지 */}
                                            <span className={NOVEL_STYLE.quote}>
                                              <span className="select-none pointer-events-none">
                                                "
                                              </span>
                                              {isDirectorMode ? (
                                                <span
                                                  contentEditable
                                                  suppressContentEditableWarning
                                                  onBlur={(e) => {
                                                    const newContent =
                                                      getTextFromContentEditable(
                                                        e.currentTarget,
                                                      );
                                                    updateDirectorEdit(
                                                      message.id,
                                                      { content: newContent },
                                                    );
                                                  }}
                                                  onKeyDown={(e) => {
                                                    if (
                                                      e.key === "Enter" &&
                                                      !e.shiftKey
                                                    ) {
                                                      e.preventDefault();
                                                      e.currentTarget.blur();
                                                    }
                                                  }}
                                                  className={
                                                    NOVEL_STYLE.editable
                                                  }
                                                  data-testid={`editable-dialogue-${message.id}`}
                                                  dangerouslySetInnerHTML={{
                                                    __html: textToSafeHtml(
                                                      directorEditedMessages[
                                                        message.id
                                                      ]?.content ??
                                                        cleanContent,
                                                    ),
                                                  }}
                                                />
                                              ) : (
                                                cleanContent
                                              )}
                                              <span className="select-none pointer-events-none">
                                                "
                                              </span>
                                            </span>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  }

                                  // 일반 모드 - 기존 말풍선 스타일 유지
                                  return (
                                    <div className="flex flex-col gap-3">
                                      {chunks.map((chunk, chunkIndex) => (
                                        <div
                                          key={chunkIndex}
                                          className="relative"
                                        >
                                          {/* 🎯 Step 217v3: 아바타 - absolute로 왼쪽 바깥에 배치 */}
                                          {chunkIndex === 0 && (
                                            <div
                                              className="absolute -left-1 top-0 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white font-bold text-lg shadow-md"
                                              style={{
                                                backgroundColor:
                                                  charColor.primary,
                                              }}
                                            >
                                              {avatarInitial}
                                            </div>
                                          )}

                                          {/* 이름+역할 헤더와 말풍선 - 동일한 들여쓰기 (ml-12) */}
                                          <div className="">
                                            {/* 🎯 Step 217v3: 이름+역할 헤더 - 말풍선과 동일한 왼쪽 가이드 */}
                                            {chunkIndex === 0 && (
                                              <div className="flex items-baseline gap-2 mb-1 min-w-0">
                                                {/* 🎬 V94.0: Director Mode - 이름 편집 가능 */}
                                                {isDirectorMode ? (
                                                  <input
                                                    type="text"
                                                    // 🎬 V94.6: key를 추가하여 cascade 변경 시 input 재렌더링
                                                    key={`name-input-${message.id}-${directorEditedMessages[message.id]?.senderName || displayName}`}
                                                    defaultValue={
                                                      directorEditedMessages[
                                                        message.id
                                                      ]?.senderName ??
                                                      displayName
                                                    }
                                                    onBlur={(e) => {
                                                      const newName =
                                                        e.target.value.trim();
                                                      const originalValue =
                                                        directorEditedMessages[
                                                          message.id
                                                        ]?.senderName ??
                                                        displayName;
                                                      if (
                                                        newName &&
                                                        newName !==
                                                          originalValue
                                                      ) {
                                                        setCascadeDialog({
                                                          type: "name",
                                                          messageId: message.id,
                                                          originalName:
                                                            displayName,
                                                          newName: newName,
                                                        });
                                                      }
                                                    }}
                                                    onKeyDown={(e) => {
                                                      if (e.key === "Enter") {
                                                        e.currentTarget.blur();
                                                      }
                                                    }}
                                                    className="font-semibold text-sm sm:text-base bg-transparent border-b border-amber-500/50 focus:border-amber-500 focus:outline-none px-1"
                                                    style={{
                                                      color: charColor.primary,
                                                      maxWidth: "180px",
                                                    }}
                                                    data-testid={`input-edit-name-${message.id}`}
                                                  />
                                                ) : (
                                                  <span
                                                    className="font-semibold text-sm sm:text-base truncate"
                                                    style={{
                                                      color: charColor.primary,
                                                    }}
                                                  >
                                                    {displayName}
                                                  </span>
                                                )}
                                                {role && (
                                                  <span className="text-xs sm:text-sm text-slate-400 truncate">
                                                    {role}
                                                  </span>
                                                )}

                                                {/* 🎬 V94.0: Director Mode - 편집 툴바 */}
                                                {isDirectorMode &&
                                                  chunkIndex === 0 && (
                                                    <div className="flex items-center gap-1 ml-auto">
                                                      {/* 위치 변경 토글 */}
                                                      <button
                                                        onClick={() => {
                                                          const currentPosition =
                                                            directorEditedMessages[
                                                              message.id
                                                            ]?.position;
                                                          const isCurrentlyLeft =
                                                            currentPosition
                                                              ? currentPosition ===
                                                                "left"
                                                              : true;
                                                          setCascadeDialog({
                                                            type: "position",
                                                            messageId:
                                                              message.id,
                                                            originalName:
                                                              displayName,
                                                            newPosition:
                                                              isCurrentlyLeft
                                                                ? "right"
                                                                : "left",
                                                          });
                                                        }}
                                                        className="p-1 rounded hover:bg-amber-500/20 text-amber-400 transition-colors"
                                                        title="위치 변경"
                                                        data-testid={`button-swap-position-${message.id}`}
                                                      >
                                                        <ArrowLeftRight className="w-4 h-4" />
                                                      </button>
                                                      {/* 삭제 버튼 */}
                                                      <button
                                                        onClick={() =>
                                                          updateDirectorEdit(
                                                            message.id,
                                                            { deleted: true },
                                                          )
                                                        }
                                                        className="p-1 rounded hover:bg-red-500/20 text-red-400 transition-colors"
                                                        title="삭제"
                                                        data-testid={`button-delete-message-${message.id}`}
                                                      >
                                                        <Trash2 className="w-4 h-4" />
                                                      </button>
                                                    </div>
                                                  )}
                                              </div>
                                            )}

                                            {/* 말풍선 영역 */}
                                            <div className="flex-1 relative group">
                                              <div
                                                data-bubble-id={message.id}
                                                className={`${BUBBLE_STYLE.container} ${BUBBLE_STYLE.rounded} ${BUBBLE_STYLE.text} ${
                                                  directorEditedMessages[
                                                    message.id
                                                  ]?.deleted ||
                                                  (message as any).metadata
                                                    ?.directorDeleted
                                                    ? "opacity-30 line-through"
                                                    : ""
                                                }`}
                                                style={{
                                                  backgroundColor:
                                                    charColor.light,
                                                  borderColor:
                                                    directorEditedMessages[
                                                      message.id
                                                    ]?.deleted ||
                                                    (message as any).metadata
                                                      ?.directorDeleted
                                                      ? "rgba(239, 68, 68, 0.5)"
                                                      : charColor.border,
                                                }}
                                              >
                                                {/* 🎬 V134.0: Director Mode - contentEditable div로 변경 (prose와 동일한 렌더링) */}
                                                {isDirectorMode ? (
                                                  <div
                                                    contentEditable
                                                    suppressContentEditableWarning
                                                    onBlur={(e) => {
                                                      // 🎬 V134.8: innerHTML에서 브라우저 삽입 태그 무시, Shift+Enter만 줄바꿈으로 처리
                                                      const newContent =
                                                        getTextFromContentEditable(
                                                          e.currentTarget,
                                                        );
                                                      updateDirectorEdit(
                                                        message.id,
                                                        { content: newContent },
                                                      );
                                                    }}
                                                    onKeyDown={(e) => {
                                                      // 🎬 V134.2: Shift+Enter만 줄바꿈, Enter는 blur 처리
                                                      if (e.key === "Enter") {
                                                        if (e.shiftKey) {
                                                          e.preventDefault();
                                                          document.execCommand(
                                                            "insertLineBreak",
                                                          );
                                                        } else {
                                                          e.preventDefault();
                                                          e.currentTarget.blur();
                                                        }
                                                      }
                                                    }}
                                                    className={`${BUBBLE_STYLE.text} ${BUBBLE_STYLE.editable}`}
                                                    data-testid={`editable-message-content-${message.id}`}
                                                    dangerouslySetInnerHTML={{
                                                      __html: textToSafeHtml(
                                                        directorEditedMessages[
                                                          message.id
                                                        ]?.content ??
                                                          cleanContent,
                                                      ),
                                                    }}
                                                  />
                                                ) : (
                                                  <div
                                                    className={`${BUBBLE_STYLE.text} [&_p]:text-slate-100 [&_li]:text-slate-100 [&_span]:text-slate-100`}
                                                  >
                                                    <CitationContent
                                                      content={chunk}
                                                      languageCode={
                                                        countryConfig.languageCode
                                                      }
                                                      sources={message.sources}
                                                      metadata={
                                                        message.metadata
                                                      }
                                                      conversationSources={
                                                        allConversationSources
                                                      }
                                                      isLastChunk={
                                                        chunkIndex ===
                                                        chunks.length - 1
                                                      }
                                                      likeButton={
                                                        chunkIndex ===
                                                        chunks.length - 1 ? (
                                                          <button
                                                            type="button"
                                                            onClick={() =>
                                                              toggleMessageLike(
                                                                message.id,
                                                                verdictCharacterName,
                                                              )
                                                            }
                                                            className="flex-shrink-0 flex items-center gap-1 px-1.5 py-0.5 rounded transition-all hover:scale-105 active:scale-95 relative touch-manipulation cursor-pointer"
                                                            data-testid={`button-like-${message.id}`}
                                                            aria-label="좋아요"
                                                          >
                                                            {/* +1 애니메이션 */}
                                                            {messageLikesState[
                                                              message.id
                                                            ]?.showPlusOne && (
                                                              <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-xs font-bold text-red-400 animate-float-up pointer-events-none">
                                                                +1
                                                              </span>
                                                            )}
                                                            {/* 숫자 먼저 표시 */}
                                                            <span
                                                              className={`text-sm font-medium ${
                                                                messageLikesState[
                                                                  message.id
                                                                ]?.isLiked
                                                                  ? "text-red-400"
                                                                  : "text-slate-400"
                                                              }`}
                                                            >
                                                              {(messageLikesState[
                                                                message.id
                                                              ]?.count ||
                                                                message.likeCount ||
                                                                0) > 0
                                                                ? messageLikesState[
                                                                    message.id
                                                                  ]?.count ||
                                                                  message.likeCount ||
                                                                  0
                                                                : ""}
                                                            </span>
                                                            {/* 하트 아이콘 */}
                                                            {messageLikesState[
                                                              message.id
                                                            ]?.isLiked ? (
                                                              <span className="text-red-500 text-base">
                                                                ❤️
                                                              </span>
                                                            ) : (
                                                              <span className="text-slate-400 text-base">
                                                                ♡
                                                              </span>
                                                            )}
                                                          </button>
                                                        ) : undefined
                                                      }
                                                    />
                                                  </div>
                                                )}

                                                {/* Smart Chip - 마지막 말풍선에만 표시 */}
                                                {chunkIndex ===
                                                  chunks.length - 1 &&
                                                  message.smartChip &&
                                                  message.smartChip
                                                    .targetNodeId &&
                                                  message.smartChip.label && (
                                                    <SmartChip
                                                      chip={message.smartChip}
                                                      mode={nodeMode}
                                                      onClick={(chip) => {
                                                        console.log(
                                                          `[🎯 SMART CHIP CLICK] ${chip.targetNodeId} from ${verdictCharacterName}`,
                                                        );
                                                        setActiveDeepDive({
                                                          nodeId:
                                                            chip.targetNodeId,
                                                          archetype: {
                                                            nodeId:
                                                              chip.targetNodeId,
                                                            name: chip.label,
                                                            role: chip.targetNodeId,
                                                            desc:
                                                              chip.contextForNode?.slice(
                                                                0,
                                                                50,
                                                              ) || "",
                                                            icon:
                                                              chip.targetNodeId ===
                                                              "time"
                                                                ? "🕰️"
                                                                : chip.targetNodeId ===
                                                                    "compare"
                                                                  ? "📊"
                                                                  : chip.targetNodeId ===
                                                                      "fact"
                                                                    ? "🕵️"
                                                                    : "⚖️",
                                                            color:
                                                              chip.targetNodeId ===
                                                              "time"
                                                                ? "#3B82F6"
                                                                : chip.targetNodeId ===
                                                                    "compare"
                                                                  ? "#10B981"
                                                                  : chip.targetNodeId ===
                                                                      "fact"
                                                                    ? "#F59E0B"
                                                                    : "#8B5CF6",
                                                            sampleDialogue:
                                                              chip.contextForNode ||
                                                              "",
                                                          },
                                                        });
                                                      }}
                                                    />
                                                  )}
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  );
                                })()}

                              {/* 🎙️ 앵커 티저 메시지 - 사용자 질문과 같은 오른쪽 정렬 스타일 */}
                              {isAnchorTeaser && (
                                <div
                                  className="user-question"
                                  style={{ marginBottom: "8px" }}
                                >
                                  <div className="[&_p]:text-white [&_*]:text-white leading-[1.6] text-[16px]">
                                    {/* 앵커 티저 내용에서 불필요한 패턴 제거 + V520.18: 중앙 정수기 적용 */}
                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                      {stripRoleLabelAndMetadata(
                                        message.content
                                          .replace(
                                            /[^\n]*너는 어디 쪽\??[^\n]*/g,
                                            "",
                                          )
                                          .replace(
                                            /[^\n]*너는 어느\s*쪽\??[^\n]*/g,
                                            "",
                                          )
                                          .replace(/\n{2,}/g, "\n")
                                          .trim(),
                                      )}
                                    </ReactMarkdown>
                                  </div>
                                </div>
                              )}

                              {/* 🚫 Step 60: SUMMON_FAILED 시스템 메시지 - 회색/빨간 스타일 */}
                              {isSystemMessage && (
                                <div
                                  className="rounded-xl px-4 py-3 shadow-sm border bg-slate-700/50 border-red-800/50 text-slate-400"
                                  style={{ marginBottom: "8px" }}
                                  data-testid="system-message-summon-failed"
                                >
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm text-slate-400 italic">
                                      {message.content}
                                    </span>
                                  </div>
                                </div>
                              )}

                              {/* 📖 V520.19: Scene Break block removed - no SCENE N headers displayed */}

                              {/* 일반 에이전트 메시지 헤더 */}
                              {!isUser &&
                                !isVerdictMessage &&
                                !isAnchorTeaser &&
                                !isSystemMessage &&
                                agent && (
                                  <div className="flex items-center gap-2 mb-2">
                                    <div
                                      className="w-8 h-8 rounded-full flex items-center justify-center text-sm"
                                      style={{
                                        backgroundColor: agent.backgroundColor,
                                      }}
                                    >
                                      <span>{agent.icon || "🤖"}</span>
                                    </div>
                                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                      {agent.name}
                                    </span>
                                    <span className="text-xs text-gray-500">
                                      {formatMessageTime(message.createdAt)}
                                    </span>
                                  </div>
                                )}

                              {/* 일반 메시지 (VERDICT이 아닌 경우, 앵커 티저도 아닌 경우, 시스템 메시지도 아닌 경우, Scene Break도 아닌 경우) */}
                              {!isVerdictMessage &&
                                !isAnchorTeaser &&
                                !isSystemMessage &&
                                !isSceneBreak && (
                                  <div
                                    className={
                                      isUser
                                        ? "user-question"
                                        : "minimal-message assistant"
                                    }
                                    style={{ marginBottom: "8px" }}
                                  >
                                    <div
                                      className={`${isUser ? "[&_p]:text-white [&_*]:text-white" : "prose prose-sm max-w-none dark:prose-invert"} leading-[1.6] text-[16px]`}
                                    >
                                      {/* 📚 사용자 메시지가 아닌 경우 Perplexity 스타일 인용 지원 */}
                                      {isUser ? (
                                        <>
                                          {/* 🎯 Step 16v2 Fix: 사용자 질문 - 줄바꿈 없이 자연스럽게 표시 */}
                                          <span className="text-white whitespace-normal">
                                            {message.content}
                                          </span>
                                        </>
                                      ) : (
                                        <CitationContent
                                          content={message.content}
                                          sources={message.sources}
                                          metadata={message.metadata}
                                          languageCode={
                                            countryConfig.languageCode
                                          }
                                          conversationSources={
                                            allConversationSources
                                          }
                                        />
                                      )}
                                    </div>
                                  </div>
                                )}

                              {!isUser &&
                                message.references &&
                                message.references.length > 0 && (
                                  <div className="mt-2 space-y-1">
                                    {message.references.map((ref, idx) => (
                                      <a
                                        key={ref.id}
                                        href={ref.url || "#"}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-2 text-xs text-blue-600 dark:text-blue-400 hover:underline"
                                        data-testid={`reference-${ref.id}`}
                                      >
                                        <ExternalLink className="h-3 w-3" />
                                        <span>
                                          {idx + 1}. {ref.title}
                                        </span>
                                      </a>
                                    ))}
                                  </div>
                                )}

                              {!isUser &&
                                message.followUpQuestions &&
                                message.followUpQuestions.length > 0 && (
                                  <div className="mt-3 space-y-2">
                                    <p className="text-xs font-medium text-gray-600 dark:text-gray-400">
                                      {countryConfig.languageCode === "ko"
                                        ? "이 관점에서 더 알아보기:"
                                        : countryConfig.languageCode === "ja"
                                          ? "この視点でもっと詳しく:"
                                          : "Explore more from this perspective:"}
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                      {message.followUpQuestions.map(
                                        (followUp) => (
                                          <Button
                                            key={followUp.id}
                                            variant="outline"
                                            size="sm"
                                            onClick={() =>
                                              handleFollowUpClick(
                                                followUp.question,
                                              )
                                            }
                                            className="text-xs h-auto py-2 px-3 min-h-[44px]"
                                            data-testid={`followup-${followUp.id}`}
                                          >
                                            {followUp.question}
                                          </Button>
                                        ),
                                      )}
                                    </div>
                                  </div>
                                )}

                              {/* 🎬 V113.0: 시나리오 모드에서는 "다른 관점" 섹션 숨김 (Character Lockdown) */}
                              {!isUser &&
                                message.id &&
                                perspectivesByMessage[message.id] &&
                                perspectivesByMessage[message.id].length > 0 &&
                                !selectedGenre && (
                                  <div className="mt-3 space-y-2">
                                    <p className="text-xs font-medium text-gray-600 dark:text-gray-400">
                                      {countryConfig.languageCode === "ko"
                                        ? "다른 관점에서 보기:"
                                        : countryConfig.languageCode === "ja"
                                          ? "他の視点から見る:"
                                          : "See other perspectives:"}
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                      <TooltipProvider>
                                        {perspectivesByMessage[message.id]
                                          .filter((persona) => persona.dialogue) // 🎬 시나리오 작가 모드: dialogue 없는 persona 제외
                                          .map((persona) => {
                                            console.log(
                                              `[🎨 RENDER] Rendering perspective button: ${persona.name} for message ${message.id}`,
                                            );

                                            // Check if already replied
                                            const hasReplied =
                                              perspectiveReplies[
                                                message.id
                                              ]?.some(
                                                (r) =>
                                                  r.persona === persona.name,
                                              );

                                            // 📊 카테고리별 데이터 가용성 확인 (이름에서 키워드 추출 → 카테고리 매핑)
                                            // persona.role은 시스템 역할(jester, protagonist 등)이므로 persona.name에서 직업/분야 키워드를 찾음
                                            const availability =
                                              perspectiveAvailabilityByMessage[
                                                message.id!
                                              ];
                                            const category =
                                              getRoleCategoryByKeyword(
                                                persona.name,
                                              );
                                            const hasData =
                                              !availability ||
                                              !category ||
                                              availability[category] !== false;
                                            console.log(
                                              `[📊 AVAILABILITY CHECK] ${persona.name}: role=${persona.role}, category=${category}, hasData=${hasData}, availability=`,
                                              availability,
                                            );

                                            // 🎯 V10.7: 실제 발언자(isActive=true) vs 대기자(isActive=false) 스타일 분기
                                            const isActiveSpeaker =
                                              persona.isActive !== false; // 기본값 true (하위 호환)

                                            const buttonContent = (
                                              <Button
                                                key={persona.name}
                                                variant={
                                                  hasReplied
                                                    ? "default"
                                                    : "outline"
                                                }
                                                size="sm"
                                                onClick={() => {
                                                  // Always update current perspective for visual feedback
                                                  setCurrentPerspective(
                                                    (prev) => ({
                                                      ...prev,
                                                      [message.id!]: persona,
                                                    }),
                                                  );

                                                  // 🎬 시나리오 작가 모드: dialogue 즉시 표시 (API 재호출 없음)
                                                  if (
                                                    !hasReplied &&
                                                    persona.dialogue
                                                  ) {
                                                    console.log(
                                                      `[💬 INSTANT REPLY] Showing pre-generated dialogue for ${persona.name}`,
                                                    );

                                                    setPerspectiveReplies(
                                                      (prev) => ({
                                                        ...prev,
                                                        [message.id!]: [
                                                          ...(prev[
                                                            message.id!
                                                          ] || []),
                                                          {
                                                            persona:
                                                              persona.name,
                                                            role: persona.role,
                                                            reply:
                                                              persona.dialogue ||
                                                              "",
                                                            color:
                                                              persona.color,
                                                          },
                                                        ],
                                                      }),
                                                    );
                                                  }
                                                }}
                                                disabled={hasReplied}
                                                className={`text-xs h-auto py-2 px-3 min-h-[44px] transition-all duration-150
                                    ${!hasReplied ? "hover:scale-[1.02] hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] active:translate-y-0 active:shadow-sm" : ""}
                                    ${!hasData ? "opacity-50 grayscale" : ""}
                                    ${!isActiveSpeaker ? "opacity-60 border-dashed" : ""}
                                  `}
                                                style={{
                                                  borderColor: hasReplied
                                                    ? persona.color
                                                    : !isActiveSpeaker
                                                      ? "#9CA3AF"
                                                      : undefined,
                                                  backgroundColor: hasReplied
                                                    ? `${persona.color}20`
                                                    : undefined,
                                                }}
                                                data-testid={`perspective-${message.id}-${persona.name}`}
                                              >
                                                {/* 🎯 V10.7: 실제 발언자는 체크마크, 대기자는 점선 원 */}
                                                {isActiveSpeaker ? (
                                                  <span
                                                    className="inline-block w-2 h-2 rounded-full mr-2"
                                                    style={{
                                                      backgroundColor: hasData
                                                        ? persona.color
                                                        : "#9CA3AF",
                                                    }}
                                                  />
                                                ) : (
                                                  <span
                                                    className="inline-block w-2 h-2 rounded-full mr-2 border border-dashed"
                                                    style={{
                                                      borderColor: "#9CA3AF",
                                                    }}
                                                  />
                                                )}
                                                {persona.name} ({persona.role})
                                                {isActiveSpeaker && (
                                                  <span className="ml-1 text-green-500">
                                                    ✓
                                                  </span>
                                                )}
                                              </Button>
                                            );

                                            // 📊 데이터 없는 경우 툴팁 래핑
                                            if (!hasData) {
                                              return (
                                                <Tooltip key={persona.name}>
                                                  <TooltipTrigger asChild>
                                                    {buttonContent}
                                                  </TooltipTrigger>
                                                  <TooltipContent>
                                                    <p>추가 정보 없음</p>
                                                  </TooltipContent>
                                                </Tooltip>
                                              );
                                            }

                                            return buttonContent;
                                          })}
                                      </TooltipProvider>
                                    </div>
                                  </div>
                                )}

                              {!isUser &&
                                message.id &&
                                perspectiveReplies[message.id] &&
                                perspectiveReplies[message.id].length > 0 && (
                                  <div className="mt-4 space-y-3 w-full">
                                    {perspectiveReplies[message.id].map(
                                      (reply, idx) => (
                                        <div
                                          key={`${reply.persona}-${idx}`}
                                          className="flex items-start gap-3 w-full"
                                        >
                                          <div className="flex-shrink-0 text-2xl mt-1">
                                            ↳
                                          </div>
                                          <div
                                            className="flex-1 min-w-0 p-4 rounded-xl shadow-sm border"
                                            style={{
                                              backgroundColor:
                                                getColorWithOpacity(
                                                  reply.color,
                                                  0.03,
                                                ),
                                              borderColor: getColorWithOpacity(
                                                reply.color,
                                                0.3,
                                              ),
                                            }}
                                          >
                                            <div className="flex items-center gap-2 mb-2">
                                              <span
                                                className="inline-block w-2.5 h-2.5 rounded-full"
                                                style={{
                                                  backgroundColor: reply.color,
                                                }}
                                              />
                                              <span className="font-bold text-sm text-gray-700 dark:text-gray-300">
                                                {reply.persona}의 반박
                                              </span>
                                              <span className="text-xs text-gray-500 dark:text-gray-400">
                                                ({reply.role})
                                              </span>
                                            </div>
                                            <p className="text-gray-800 dark:text-gray-200 leading-relaxed whitespace-pre-wrap break-words">
                                              {reply.reply}
                                            </p>
                                          </div>
                                        </div>
                                      ),
                                    )}
                                  </div>
                                )}

                              {isUser && (
                                <div className="text-xs text-gray-400 dark:text-gray-500 mt-1 text-center">
                                  {formatMessageTime(message.createdAt)}
                                </div>
                              )}
                            </div>
                          </div>
                          {/* 🎯 Step 208-INLINE: 타겟 메시지 바로 다음에 인라인 reply 블록 */}
                          {inlineReplyBlock}
                        </Fragment>
                      );
                    });
                  })()}

                {/* 🎯 V87.6: 표준 챗봇 타이핑 인디케이터 - 왼쪽 배치 (AI 응답이 올 자리) */}
                {/* generationProgress가 없을 때만 작은 인디케이터 표시 (전체화면 오버레이가 대신 표시됨) */}
                {(isWaitingForResponse || expandingSpeaker) &&
                  !generationProgress && (
                    <div className="flex justify-start">
                      <div className="bg-slate-700/60 rounded-2xl px-4 py-3">
                        <div className="flex gap-1">
                          <div
                            className="w-2 h-2 bg-slate-300 rounded-full animate-bounce"
                            style={{
                              animationDuration: "0.6s",
                              animationDelay: "0ms",
                            }}
                          ></div>
                          <div
                            className="w-2 h-2 bg-slate-300 rounded-full animate-bounce"
                            style={{
                              animationDuration: "0.6s",
                              animationDelay: "150ms",
                            }}
                          ></div>
                          <div
                            className="w-2 h-2 bg-slate-300 rounded-full animate-bounce"
                            style={{
                              animationDuration: "0.6s",
                              animationDelay: "300ms",
                            }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  )}

                {/* 🎯 V81.8: 4번째 AI 메시지 후 12초 지연 로딩 인디케이터 - 왼쪽 배치 (AI가 곧 응답할 예정) */}
                {showDelayedLoading &&
                  !isWaitingForResponse &&
                  !expandingSpeaker && (
                    <div className="flex justify-start">
                      <div className="bg-slate-700/60 rounded-2xl px-4 py-3">
                        <div className="flex gap-1">
                          <div
                            className="w-2 h-2 bg-slate-300 rounded-full animate-bounce"
                            style={{
                              animationDuration: "0.6s",
                              animationDelay: "0ms",
                            }}
                          ></div>
                          <div
                            className="w-2 h-2 bg-slate-300 rounded-full animate-bounce"
                            style={{
                              animationDuration: "0.6s",
                              animationDelay: "150ms",
                            }}
                          ></div>
                          <div
                            className="w-2 h-2 bg-slate-300 rounded-full animate-bounce"
                            style={{
                              animationDuration: "0.6s",
                              animationDelay: "300ms",
                            }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  )}

                {/* 🎯 Step 16v2: TeaserCarousel 제거됨 - 노드 질문은 손 아이콘 팝업에 통합 */}

                {/* 🎯 Step 13: DeepDivePanel - 노드 클릭 시 심화 브리핑 */}
                <DeepDivePanel
                  isOpen={!!activeDeepDive}
                  onClose={() => setActiveDeepDive(null)}
                  node={activeDeepDive?.archetype || null}
                  topic={displayedMessages[0]?.content?.slice(0, 100) || ""}
                  context={displayedMessages
                    .slice(-3)
                    .map((m) => m.content)
                    .join("\n")}
                  mode={nodeMode}
                  onRequestBriefing={async (nodeId: string, ctx: string) => {
                    const response = await fetch("/api/node-briefing", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        nodeId,
                        topic:
                          displayedMessages[0]?.content?.slice(0, 200) || "",
                        context: ctx,
                        mode: nodeMode,
                      }),
                    });
                    const data = await response.json();
                    if (data.success) {
                      return data.briefing;
                    }
                    throw new Error(data.error || "Failed to get briefing");
                  }}
                />

                {/* 🎯 Step 215: Legal disclaimer removed from chat area - now only in top bar + modal */}

                {/* 🎬 V59.0: Watch Mode 턴 렌더링 - VERDICT 메시지와 완전히 동일한 CSS/컴포넌트 공유 */}
                {/* 🎬 V128.0: 시나리오 모드에서 메신저 스타일 간격 조정 */}
                {/* 🎬 V129.0: 첫 번째 발화자를 주인공으로 판별 */}
                {/* 🎬 V130.0: 다인원 시나리오를 위한 지능형 단체 채팅 레이아웃 */}
                {watchModeTurns.length > 0 &&
                  (() => {
                    // 🎬 V129.0: 첫 번째 발화자(주인공) 판별 - 시나리오 모드에서만
                    const firstSpeakerId =
                      watchModeTurns.find((t) => t.speakerId)?.speakerId || "";

                    // 🎬 V130.0: 참여자 수 파악 (3인 이상 대화 감지)
                    const uniqueSpeakerIds = new Set(
                      watchModeTurns.map((t) => t.speakerId).filter(Boolean),
                    );
                    const isMultilateralConversation =
                      uniqueSpeakerIds.size >= 3;

                    // 📖 V520.16: Scene 타이틀 중복 필터링을 위한 추적 Set
                    const renderedSceneTitles = new Set<string>();

                    return (
                      <div
                        className={selectedGenre ? "space-y-4" : "space-y-3"}
                        data-testid="watch-mode-turns"
                      >
                        {/* 📖 V558.2: 시나리오 제목 표시 - 항상 노출 (조건 없음), 즉시 동기화 */}
                        <div className={NOVEL_STYLE.sceneHeader}>
                          <div className="flex items-center gap-2 mb-3">
                            <input
                              type="text"
                              value={scenarioFields.title || ""}
                              onChange={(e) => {
                                const newTitle = e.target.value;
                                setScenarioFields(prev => ({ ...prev, title: newTitle }));
                                if (editingFanficId) {
                                  const updated = getSavedFanfics().map(f => 
                                    f.id === editingFanficId ? { ...f, title: newTitle, scenarioFields: { ...f.scenarioFields, title: newTitle }, updatedAt: Date.now() } : f
                                  );
                                  localStorage.setItem('summon_saved_fanfics', JSON.stringify(updated));
                                  setSavedFanficsList(updated);
                                }
                              }}
                              placeholder={t('callnask:title.untitled') || '무제'}
                              className="flex-1 bg-transparent text-base sm:text-lg font-medium text-slate-300 border-b border-slate-600 focus:border-cyan-400 focus:outline-none transition-colors px-1 py-0.5"
                              data-testid="scenario-title-input"
                            />
                            <Edit3 className="w-4 h-4 text-slate-500" />
                          </div>
                          <div className={NOVEL_STYLE.divider}>
                            <div className={NOVEL_STYLE.dividerLine} />
                            <span className={NOVEL_STYLE.dividerStar}>✦</span>
                            <div className={NOVEL_STYLE.dividerLine} />
                          </div>
                        </div>
                        {watchModeTurns.map((turn, idx) => {
                          // 🎬 V130.0: 이전 발화자 확인 (연속 발화 감지)
                          const prevTurn =
                            idx > 0 ? watchModeTurns[idx - 1] : null;
                          const isConsecutiveSameSpeaker =
                            prevTurn && prevTurn.speakerId === turn.speakerId;
                          // 🎬 V94.8: Watch Mode 임시 메시지 ID (음수 + idx 기반으로 각 메시지 고유 ID)
                          const watchMessageId = -(idx + 1000);

                          // 🎬 V94.7: Director Mode - 삭제된 Watch Mode 메시지 숨김
                          const isLocallyDeleted =
                            directorEditedMessages[watchMessageId]?.deleted;
                          if (isLocallyDeleted) {
                            return null;
                          }

                          // 🎬 V94.8: Director Mode - 위치 변경 적용
                          const editedPosition =
                            directorEditedMessages[watchMessageId]?.position;

                          // 🎯 V68.5: speakerId는 내부용 - UI에는 speakerLabel만 표시 (축약 ID 노출 방지)
                          const effectiveLabel = turn.speakerLabel || "참여자";

                          // 📖 V540.0: effectiveGenre 계산을 isScenarioMode 전에 배치 (순서 변경)
                          // turn.sceneGenre > ref > selectedGenre 3단계 폴백
                          const effectiveGenre =
                            turn.sceneGenre ||
                            activeScenarioGenreRef.current ||
                            selectedGenre;

                          // 🎬 V128.0+V540.0: 시나리오 모드 판별 - effectiveGenre 기반으로 확장
                          // 보관함에서 불러온 경우 selectedGenre가 아직 업데이트되지 않아도 effectiveGenre로 판별
                          const isScenarioMode = !!(
                            selectedGenre || effectiveGenre
                          );

                          // 📖 V136.0: 웹소설 포맷 엔진 - 창작 장르에서 화자 라벨 숨기고 서술+대사 분리 표시
                          // V136.4: 웹소설 포맷 감지 개선 - 대괄호 유무와 관계없이 감지
                          // 웹소설 포맷 특징: 서술문(주어가 화자) + 따옴표 대사 (분리 레이아웃)
                          // 토론 포맷 특징: 메타데이터 + 대사가 한 줄에 붙어있음
                          // 📖 V510.2: 6개 창작 장르 전체 지원
                          const hasQuotedDialogue =
                            /"[^"]+"|"[^"]+"|「[^」]+」/.test(turn.text);
                          const lines = turn.text
                            .split("\n")
                            .filter((l) => l.trim());
                          // 메타데이터 패턴: [name::icon::role] 또는 name::icon::role (대괄호 없음)
                          // 이모지 포함 지원: (?:[^\[\]]+) 대신 더 넓은 패턴 사용
                          const metadataOnlyPattern =
                            /^(?:\[)?([^:\[\]\n]+)::[^:\[\]\n]+::[^:\[\]\n]*(?:\])?\s*$/;
                          const firstLineIsMetadataOnly =
                            lines.length > 0 &&
                            metadataOnlyPattern.test(lines[0]);
                          // 서술문 패턴: 한글/영어 주어로 시작하는 문장 (화자 이름 포함)
                          const hasNarrationStyle =
                            lines.length >= 2 &&
                            !lines[0].startsWith('"') &&
                            !lines[0].startsWith('"') &&
                            (firstLineIsMetadataOnly ||
                              /^[가-힣A-Za-z]/.test(lines[0]));
                          // 📖 V520.18 (effectiveGenre는 V540.0에서 상단으로 이동됨)
                          // 📖 V520.18: 패턴 기반 렌더링 - [이름] "대사" 패턴이 있으면 장르와 관계없이 V520 적용
                          // 📖 V540.1: 정규식 확장 - 일반 따옴표("") 및 작은따옴표('') 지원 추가
                          const hasVisualNarrativePatternWT =
                            /\[[^\]]+\]\s*[\u201C\u201D""''][^"'\u201C\u201D]*[\u201C\u201D""'']/.test(
                              turn.text,
                            );
                          const isWebNovelFormat =
                            hasVisualNarrativePatternWT ||
                            (effectiveGenre &&
                              isCreativeGenreFE(
                                effectiveGenre.toLowerCase?.() ||
                                  effectiveGenre,
                              )) ||
                            (hasNarrationStyle && hasQuotedDialogue);

                          // 🎬 V129.0: 첫 번째 발화자(주인공)는 오른쪽, 나머지는 왼쪽
                          const isProtagonist =
                            isScenarioMode && turn.speakerId === firstSpeakerId;
                          // 🎬 V132.9: Director Mode 위치 우선순위: 현재 편집 > 저장된 위치 > 자동 배치
                          const savedPosition = turn.speakerPosition;
                          const isRightAligned = editedPosition
                            ? editedPosition === "right"
                            : savedPosition
                              ? savedPosition === "right"
                              : isProtagonist;

                          const charColor = isScenarioMode
                            ? getScenarioPastelColor(effectiveLabel)
                            : getCharacterColor(effectiveLabel);
                          const avatarInitial =
                            effectiveLabel.charAt(0)?.toUpperCase() || "?";
                          let { displayName, role } =
                            parseCharacterForAvatar(effectiveLabel);

                          // 🎯 V80.6: speakerId 기반으로 speakerChips에서 정확한 정보 조회
                          // speakerLabel에 역할이 없거나, 관점 목록과 일치시키기 위해 speakerChips 참조
                          const matchingSpeaker = speakerChips.find(
                            (s) => s.speakerId === turn.speakerId,
                          );
                          if (matchingSpeaker) {
                            displayName = matchingSpeaker.name; // 관점 목록과 동일한 이름 사용
                            // 🎬 V128.0: 시나리오 모드에서는 자동 직함 숨김
                            role = isScenarioMode
                              ? ""
                              : matchingSpeaker.title || role;
                          } else if (!role) {
                            // speakerId 매칭 실패 시 이름 기반 fallback
                            const fallbackSpeaker = speakerChips.find(
                              (s) =>
                                displayName.includes(s.name) ||
                                s.name.includes(displayName),
                            );
                            if (fallbackSpeaker?.title && !isScenarioMode) {
                              role = fallbackSpeaker.title;
                              displayName = fallbackSpeaker.name;
                            } else if (fallbackSpeaker) {
                              displayName = fallbackSpeaker.name;
                              role = ""; // 🎬 V128.0: 시나리오 모드 직함 숨김
                            }
                          }

                          // 🎬 V128.0: 시나리오 모드에서 자동 생성 직함 제거
                          if (isScenarioMode) {
                            role = "";
                          }

                          // 🎬 V129.0: Scene 타이틀 중앙 배치 검사 (--- Scene N --- 패턴)
                          // 📖 V520.16: "Scene N 시작" 패턴도 Scene 타이틀로 감지하여 중복 렌더링 방지
                          const isSceneTitle =
                            /^---\s*Scene\s*\d+/i.test(turn.text.trim()) ||
                            /^【.*】$/.test(turn.text.trim()) ||
                            (turn.text.trim().startsWith("---") &&
                              turn.text.trim().endsWith("---")) ||
                            /^Scene\s*\d+\s*시작/i.test(turn.text.trim());

                          // 📖 V520.16: Scene 타이틀 중복 필터링 - 이미 렌더링된 Scene 타이틀은 스킵
                          if (isSceneTitle) {
                            const sceneTitleKey = turn.text
                              .trim()
                              .toLowerCase();
                            if (renderedSceneTitles.has(sceneTitleKey)) {
                              return null; // 중복 Scene 타이틀 스킵
                            }
                            renderedSceneTitles.add(sceneTitleKey);
                          }

                          // 🎬 V130.0: 지문(Stage Direction) 감지 - 3인 이상 대화에서만 특별 처리
                          // 지문 패턴: (지문 텍스트), *액션*, [배경 설명]
                          const isStageDirection =
                            isScenarioMode &&
                            isMultilateralConversation && // *액션*
                            (/^\(.*\)$/.test(turn.text.trim()) || // (지문)
                              /^\*.*\*$/.test(turn.text.trim()) ||
                              /^\[.*\]$/.test(turn.text.trim())); // [배경 설명]

                          // 🎬 V131.0: Scene 소개/내레이션 감지 (개선된 패턴 매칭)
                          // Scene 소개는 말풍선 없이 중앙 정렬로 표시
                          // 감지 기준: 텍스트 내용에 Scene 설정 태그 포함 또는 speakerId가 narrator

                          // 확장된 Scene 소개 패턴 (대소문자 무관)
                          const sceneIntroPatterns = [
                            // 영어 태그
                            /\[time\]/i,
                            /\[location\]/i,
                            /\[setting\]/i,
                            /\[scene\]/i,
                            /\[mood\]/i,
                            /\[place\]/i,
                            // 한국어 태그
                            /\[시간\]/,
                            /\[장소\]/,
                            /\[배경\]/,
                            /\[분위기\]/,
                            /\[상황\]/,
                            // 한국어 시간/장소 표현 (대괄호 포함)
                            /\[늦은\s*(밤|오후|아침|저녁|새벽)/i,
                            /\[어 ��\s*(날|늦은|이른|화창한)/i,
                            /\[오후|오전|아침|저녁|밤|새벽]/,
                            // 영어 시간 표현
                            /\[(late|early|morning|evening|night|afternoon|dawn|dusk)/i,
                            // 장소 시작 패턴
                            /\[(서울|부산|대전|인천|카페|학교|공원|거리|집|사무실|연습실)/,
                            /\[(seoul|tokyo|new york|café|school|park|street|home|office)/i,
                          ];

                          const hasSceneIntroTag = sceneIntroPatterns.some(
                            (pattern) => pattern.test(turn.text),
                          );

                          // 내레이터/시스템 감지 (대소문자 무관)
                          const speakerIdLower = (
                            turn.speakerId || ""
                          ).toLowerCase();
                          const speakerLabelLower = (
                            turn.speakerLabel || ""
                          ).toLowerCase();
                          const isNarratorSpeaker =
                            !turn.speakerId ||
                            speakerIdLower === "narrator" ||
                            speakerIdLower === "system" ||
                            speakerIdLower.includes("narrator") ||
                            !turn.speakerLabel ||
                            speakerLabelLower.includes("narrator") ||
                            speakerLabelLower.includes("내레이터") ||
                            speakerLabelLower === "진행자" ||
                            speakerLabelLower === "해설" ||
                            speakerLabelLower === "나레이션";

                          // 📖 V520.23: sceneBoxContent를 먼저 계산하고 sanitized 텍스트에서 Visual Narrative 패턴 재확인
                          // Scene 3+에서 raw turn.text에 메타데이터가 포함되어 있어도 sanitized 텍스트에서 패턴 검사
                          const sceneBoxContentPreCheck =
                            stripRoleLabelAndMetadata(
                              directorEditedMessages[watchMessageId]?.content ??
                                turn.text,
                            );
                          // 📖 V520.24: Scene intro 태그([시간], [장소], [location], [time] 등)를 제외하고 캐릭터 대화만 매칭
                          // [Name] + 따옴표가 있는 패턴만 Visual Narrative로 인식
                          const hasVisualNarrativeInSanitized =
                            /\[[A-Za-z가-힣\s]{1,20}\]\s*[\u201C\u201D""'']/m.test(
                              sceneBoxContentPreCheck,
                            );

                          // 📖 V520.22 + V520.23: Visual Narrative 패턴이 있으면 isSceneIntro를 false로 → WebNovelContent로 렌더링
                          // raw turn.text 또는 sanitized sceneBoxContent 중 하나에서라도 패턴이 있으면 WebNovelContent 적용
                          const isSceneIntro =
                            isScenarioMode &&
                            (hasSceneIntroTag || isNarratorSpeaker) &&
                            !hasVisualNarrativePatternWT &&
                            !hasVisualNarrativeInSanitized;

                          // 🎬 V129.0 + V130.0 + V131.0 + V132.0: Scene 타이틀, 지문, Scene 소개는 중앙 배치
                          // V132.0: Scene 박스도 편집/삭제 가능
                          if (
                            isScenarioMode &&
                            (isSceneTitle || isStageDirection || isSceneIntro)
                          ) {
                            const isSceneBoxDeleted =
                              directorEditedMessages[watchMessageId]?.deleted;
                            // 🎬 V134.0: contentEditable 사용으로 normalizeSoftBreaks 불필요
                            // V520.23: 이미 계산된 sceneBoxContentPreCheck 재사용
                            const sceneBoxContent = sceneBoxContentPreCheck;

                            // 삭제된 Scene 박스는 표시하지 않음
                            if (isSceneBoxDeleted && !isDirectorMode) {
                              return null;
                            }

                            return (
                              <div
                                key={`watch-${idx}-${watchMessageId}`}
                                className={`flex justify-center animate-fadeIn relative group ${isSceneBoxDeleted ? "opacity-30" : ""}`}
                                data-testid={`watch-turn-${idx}`}
                                data-message-index={idx}
                              >
                                <div
                                  data-bubble-id={watchMessageId}
                                  className={`text-center max-w-[95%] relative ${
                                    isSceneTitle
                                      ? "px-4 py-2 text-sm text-slate-400 italic border-t border-b border-slate-700/50"
                                      : isSceneIntro
                                        ? "px-6 py-4 text-sm text-slate-300 bg-slate-800/60 border border-slate-700 rounded-lg"
                                        : "px-6 py-3 text-sm text-slate-400 italic opacity-70 w-full"
                                  } ${isSceneBoxDeleted ? "line-through border-red-500/50" : ""}`}
                                >
                                  {/* 🎬 V134.0: Director Mode - Scene 박스도 contentEditable div로 변경 */}
                                  {isDirectorMode ? (
                                    <div className="relative">
                                      <div
                                        contentEditable
                                        suppressContentEditableWarning
                                        onBlur={(e) => {
                                          // 🎬 V134.2: innerHTML에서 명시적 <br>만 줄바꿈으로 추출 (레이아웃 줄바꿈 무시)
                                          const newContent =
                                            getTextFromContentEditable(
                                              e.currentTarget,
                                            );
                                          if (newContent !== turn.text) {
                                            updateDirectorEdit(watchMessageId, {
                                              content: newContent,
                                            });
                                          }
                                        }}
                                        className="w-full bg-slate-900/50 border border-slate-600 rounded text-sm text-slate-300 focus:outline-none focus:border-blue-500 min-h-[1.6em] whitespace-pre-wrap"
                                        data-testid={`editable-scene-box-${idx}`}
                                        dangerouslySetInnerHTML={{
                                          __html:
                                            textToSafeHtml(sceneBoxContent),
                                        }}
                                      />
                                      {/* 삭제/복원 버튼 */}
                                      <div className="absolute -top-2 -right-2 flex gap-1">
                                        {isSceneBoxDeleted ? (
                                          <button
                                            onClick={() =>
                                              updateDirectorEdit(
                                                watchMessageId,
                                                { deleted: false },
                                              )
                                            }
                                            className="p-1.5 rounded-full bg-green-500/20 hover:bg-green-500/40 text-green-400 transition-colors"
                                            title="복원"
                                            data-testid={`button-restore-scene-${idx}`}
                                          >
                                            <RotateCcw className="w-3.5 h-3.5" />
                                          </button>
                                        ) : (
                                          <button
                                            onClick={() =>
                                              updateDirectorEdit(
                                                watchMessageId,
                                                { deleted: true },
                                              )
                                            }
                                            className="p-1.5 rounded-full bg-red-500/20 hover:bg-red-500/40 text-red-400 transition-colors"
                                            title="삭제"
                                            data-testid={`button-delete-scene-${idx}`}
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  ) : (
                                    sceneBoxContent
                                  )}
                                </div>
                              </div>
                            );
                          }
                          // 🎯 V59.1: linkedReceiptIds를 fullCatalog에서 매칭하여 sources로 변환
                          const turnSources: SourceChunk[] = (
                            turn.linkedReceiptIds || []
                          )
                            .map((id) => fullCatalog.find((c) => c.id === id))
                            .filter(
                              (c): c is (typeof fullCatalog)[number] => !!c,
                            )
                            .map((c) => ({
                              title: c.title,
                              url: c.url || "",
                              text: c.snippet || "",
                              id: c.id,
                            }));
                          const turnConversationSources: SourceChunk[] =
                            fullCatalog.map((c) => ({
                              title: c.title,
                              url: c.url || "",
                              text: c.snippet || "",
                              id: c.id,
                            }));

                          // 📖 V131.0: Watch Mode + 시나리오 모드 - 웹소설 스타일 렌더링
                          // 📖 V136.1: isWebNovelFormat (fanfic/comedy)도 웹소설 스타일 렌더링 활성화
                          // 🎬 V160.16: isWebNovelFormat일 때는 모든 콘텐츠를 WebNovelContent로 통일 (스타일 일관성)
                          // 📖 V520.18: 입구 개방 - selectedGenre 없어도 effectiveGenre, 패턴, 또는 시나리오 모드로 진입
                          if (
                            isScenarioMode ||
                            isWebNovelFormat ||
                            hasVisualNarrativePatternWT ||
                            effectiveGenre
                          ) {
                            // 📖 V131.1: 확장된 지문/내레이션 감지 패턴 (메인 렌더링과 동일)
                            // 🎬 V160.16: isWebNovelFormat이 아닌 시나리오 모드에서만 사용 (debate/documentary)
                            const narrationPatterns = [
                              /^\(/,
                              /^\*/,
                              /^\[장면/,
                              /^\[지문/,
                              /^\[시간\]/,
                              /^\[장소\]/,
                              /^\[배경\]/,
                              /^\[분위기\]/,
                              /^\[상황\]/,
                              /^\[time\]/i,
                              /^\[location\]/i,
                              /^\[setting\]/i,
                              /^\[scene\]/i,
                              /^\[mood\]/i,
                              /^\[place\]/i,
                              /^\[늦은/,
                              /^\[어느/,
                              /^\[오후/,
                              /^\[오전/,
                              /^\[아침/,
                              /^\[저녁/,
                              /^\[밤/,
                              /^\[새벽/,
                              /^\[(late|early|morning|evening|night|afternoon|dawn|dusk)/i,
                            ];
                            const trimmedText = turn.text.trim();
                            const isNarrationContent = narrationPatterns.some(
                              (pattern) => pattern.test(trimmedText),
                            );

                            // 🎬 V160.12: 역할 라벨 및 메타데이터 제거 적용 (일반 bold/italic 유지)
                            // 🛡️ V520.26: rawContent 우선 사용 - stale turn.text 대신 원본 V520 패턴 보존
                            const rawWatchContent =
                              directorEditedMessages[watchMessageId]?.content ??
                              turn.rawContent ??
                              turn.text;
                            let watchContent =
                              stripRoleLabelAndMetadata(rawWatchContent);

                            // 📖 V520.11 + V557: 첫 번째 턴에서 제목 줄 제거 (헤더에 이미 표시되므로 중복 방지)
                            // V557: "X vs Y" 패턴 첫 줄도 제거 (캐릭터+장르 형식)
                            if (idx === 0) {
                              const firstLine = watchContent.split("\n")[0]?.trim() || "";
                              const isVsPatternFirstLine = /^.+ vs .+/.test(firstLine);
                              if (isVsPatternFirstLine) {
                                const lines = watchContent.split("\n");
                                lines.shift(); // 첫 줄 제거
                                while (lines.length > 0 && lines[0].trim() === "") {
                                  lines.shift();
                                }
                                // V557: 새 제목을 첫 줄에 삽입
                                const newTitle = scenarioFields.title || currentEditingFanfic?.title;
                                if (newTitle && !/^.+ vs .+/.test(newTitle)) {
                                  lines.unshift(newTitle + "\n");
                                }
                                watchContent = lines.join("\n");
                                console.log('[V557] Replaced X vs Y with new title:', newTitle);
                              }
                            }
                            // 📖 V520.11: scenarioFields.title과 일치하는 줄도 제거
                            if (idx === 0 && scenarioFields.title) {
                              // 제목에서 알파벳/한글/숫자만 추출하여 정규화
                              const normalizeTitle = (s: string) =>
                                s
                                  .toLowerCase()
                                  .replace(/[^a-z0-9가-힣ㄱ-ㅎㅏ-ㅣ]/g, "");
                              const titleNorm = normalizeTitle(
                                scenarioFields.title,
                              );
                              const lines = watchContent.split("\n");
                              let removed = false;
                              // 첫 3줄 내에서 제목과 정확히 일치하는 줄만 제거
                              for (
                                let i = 0;
                                i < Math.min(3, lines.length);
                                i++
                              ) {
                                const lineNorm = normalizeTitle(lines[i]);
                                // 정규화된 문자열이 정확히 일치하면 제거 (단독 제목 줄만)
                                if (
                                  lineNorm.length > 0 &&
                                  lineNorm === titleNorm
                                ) {
                                  lines.splice(i, 1);
                                  removed = true;
                                  break;
                                }
                              }
                              if (removed) {
                                // 앞부분 빈 줄 제거
                                while (
                                  lines.length > 0 &&
                                  lines[0].trim() === ""
                                ) {
                                  lines.shift();
                                }
                                watchContent = lines.join("\n");
                              }
                            }

                            return (
                              <div
                                key={`watch-${idx}-${watchMessageId}`}
                                className={NOVEL_STYLE.container}
                                data-testid={`watch-novel-${idx}`}
                                data-message-index={idx}
                              >
                                {/* 🎬 V160.16: isWebNovelFormat(fanfic/comedy)일 때는 모든 콘텐츠를 WebNovelContent로 렌더링 */}
                                {/* WebNovelContent가 내부적으로 지문/대사를 분리하므로 외부 분기 불필요 */}
                                {isNarrationContent && !isWebNovelFormat ? (
                                  // 지문/내레이션 스타일 (debate/documentary 등 비-웹소설 시나리오용)
                                  <div className={NOVEL_STYLE.narration}>
                                    {isDirectorMode ? (
                                      <div
                                        contentEditable
                                        suppressContentEditableWarning
                                        onBlur={(e) => {
                                          const newContent =
                                            getTextFromContentEditable(
                                              e.currentTarget,
                                            );
                                          updateDirectorEdit(watchMessageId, {
                                            content: newContent,
                                          });
                                        }}
                                        onKeyDown={(e) => {
                                          if (
                                            e.key === "Enter" &&
                                            !e.shiftKey
                                          ) {
                                            e.preventDefault();
                                            e.currentTarget.blur();
                                          }
                                        }}
                                        className={NOVEL_STYLE.editable}
                                        data-testid={`editable-watch-narration-${idx}`}
                                        dangerouslySetInnerHTML={{
                                          __html: textToSafeHtml(watchContent),
                                        }}
                                      />
                                    ) : (
                                      <span>{watchContent}</span>
                                    )}
                                  </div>
                                ) : (
                                  // 📖 V136.0: 웹소설 포맷 - fanfic/comedy에서는 서술문에 화자가 포함되어 있으므로 이름 라벨 숨김
                                  // 대사 스타일: 기존 "[화자 이름]: 대사" vs V136.0 "서술문 + 대사" (이름 라벨 없음)
                                  <div
                                    className={
                                      isWebNovelFormat
                                        ? NOVEL_STYLE.webNovelBlock
                                        : NOVEL_STYLE.dialogue
                                    }
                                  >
                                    {/* 📖 V136.0: 웹소설 포맷에서는 displayName: 라벨 숨김 (서술문이 화자 식별) */}
                                    {!isWebNovelFormat && (
                                      <span
                                        className={NOVEL_STYLE.speaker}
                                        style={{ color: charColor.primary }}
                                      >
                                        {isDirectorMode ? (
                                          <input
                                            type="text"
                                            key={`watch-novel-name-${watchMessageId}-${displayName}`}
                                            defaultValue={
                                              directorEditedMessages[
                                                watchMessageId
                                              ]?.senderName ?? displayName
                                            }
                                            onBlur={(e) => {
                                              const newName =
                                                e.target.value.trim();
                                              const originalValue =
                                                directorEditedMessages[
                                                  watchMessageId
                                                ]?.senderName ?? displayName;
                                              if (
                                                newName &&
                                                newName !== originalValue
                                              ) {
                                                setCascadeDialog({
                                                  type: "name",
                                                  messageId: watchMessageId,
                                                  originalName: displayName,
                                                  newName: newName,
                                                });
                                              }
                                            }}
                                            onKeyDown={(e) =>
                                              e.key === "Enter" &&
                                              e.currentTarget.blur()
                                            }
                                            className="bg-transparent border-b border-amber-500/50 focus:border-amber-500 focus:outline-none font-semibold"
                                            style={{ color: charColor.primary }}
                                            data-testid={`watch-novel-edit-name-${idx}`}
                                          />
                                        ) : (
                                          displayName
                                        )}
                                        :
                                      </span>
                                    )}
                                    {/* 📖 V136.0: 웹소설 포맷은 서술문+대사 전체를 그대로 렌더링 (따옴표 감싸기 생략) */}
                                    {/* 🎬 V520.5: Director Mode에서도 WebNovelContent 사용 - Visual Narrative 스타일 유지 */}
                                    {isWebNovelFormat ? (
                                      <div
                                        className={NOVEL_STYLE.webNovelContent}
                                      >
                                        <WebNovelContent
                                          content={
                                            directorEditedMessages[
                                              watchMessageId
                                            ]?.content ?? watchContent
                                          }
                                          speakerColor={
                                            directorEditedMessages[
                                              watchMessageId
                                            ]?.textColor
                                          }
                                          narrationColor={
                                            directorEditedMessages[
                                              watchMessageId
                                            ]?.narrationColor
                                          }
                                          isEditable={isDirectorMode}
                                          messageId={watchMessageId}
                                          onContentChange={(newContent) =>
                                            updateDirectorEdit(watchMessageId, {
                                              content: newContent,
                                            })
                                          }
                                          onDialogueColorChange={(color) =>
                                            updateDirectorEdit(watchMessageId, {
                                              textColor: color,
                                            })
                                          }
                                          onNarrationColorChange={(color) =>
                                            updateDirectorEdit(watchMessageId, {
                                              narrationColor: color,
                                            })
                                          }
                                        />
                                      </div>
                                    ) : (
                                      <>
                                        {/* 📖 V131.2: 따옴표는 contentEditable 외부에 배치하여 중복 방지 */}
                                        <span className={NOVEL_STYLE.quote}>
                                          <span className="select-none pointer-events-none">
                                            "
                                          </span>
                                          {isDirectorMode ? (
                                            <span
                                              contentEditable
                                              suppressContentEditableWarning
                                              onBlur={(e) => {
                                                const newContent =
                                                  getTextFromContentEditable(
                                                    e.currentTarget,
                                                  );
                                                updateDirectorEdit(
                                                  watchMessageId,
                                                  { content: newContent },
                                                );
                                              }}
                                              onKeyDown={(e) => {
                                                if (
                                                  e.key === "Enter" &&
                                                  !e.shiftKey
                                                ) {
                                                  e.preventDefault();
                                                  e.currentTarget.blur();
                                                }
                                              }}
                                              className={NOVEL_STYLE.editable}
                                              data-testid={`editable-watch-dialogue-${idx}`}
                                              dangerouslySetInnerHTML={{
                                                __html:
                                                  textToSafeHtml(watchContent),
                                              }}
                                            />
                                          ) : (
                                            watchContent
                                          )}
                                          <span className="select-none pointer-events-none">
                                            "
                                          </span>
                                        </span>
                                      </>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          }

                          // 일반 Watch Mode - 기존 말풍선 스타일
                          return (
                            <div
                              key={`watch-${idx}-${watchMessageId}`}
                              className={`flex ${isScenarioMode && isRightAligned ? "justify-end" : editedPosition === "right" ? "justify-end" : "justify-start"} animate-fadeIn`}
                              data-testid={`watch-turn-${idx}`}
                              data-message-index={idx}
                            >
                              {/* 🎬 V129.0: 모바일 최적화 - 80% 너비 제한 */}
                              <div
                                className={
                                  isScenarioMode
                                    ? "max-w-[80%] sm:max-w-[75%]"
                                    : "max-w-[95%] sm:max-w-[85%]"
                                }
                              >
                                {/* 🎯 V129.0: 좌우 정렬에 따른 레이아웃 변경 */}
                                {/* 🎬 V130.0: 연속 발화 시 세로 길이 최적화 */}
                                <div
                                  className={`relative ${isScenarioMode && isRightAligned ? "flex flex-col items-end" : ""}`}
                                >
                                  {/* 🎯 아바타 - 오른쪽 정렬 시 숨김, 연속 발화 시에도 숨김 */}
                                  {!(isScenarioMode && isRightAligned) &&
                                    !(
                                      isScenarioMode && isConsecutiveSameSpeaker
                                    ) && (
                                      <div
                                        className="absolute -left-1 top-0 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white font-bold text-lg shadow-md"
                                        style={{
                                          backgroundColor: charColor.primary,
                                        }}
                                      >
                                        {avatarInitial}
                                      </div>
                                    )}

                                  {/* 이름+역할 헤더와 말풍선 */}
                                  {/* 🎬 V130.0: 연속 발화 시 ml-12 유지하되 왼쪽 정렬 시에만 (아바타 공간 확보) */}
                                  <div
                                    className={
                                      isScenarioMode && isRightAligned
                                        ? ""
                                        : ""
                                    }
                                  >
                                    {/* 🎯 V129.0 + V130.0: 이름+역할 헤더 - 오른쪽 정렬 또는 연속 발화 시 생략 */}
                                    {!(
                                      isScenarioMode && isConsecutiveSameSpeaker
                                    ) ? (
                                      <div
                                        className={`flex items-baseline gap-2 mb-1 min-w-0 ${isScenarioMode && isRightAligned ? "justify-end" : ""}`}
                                      >
                                        {/* 🎬 V94.7: Director Mode - Watch Mode 메시지도 이름 편집 가능 */}
                                        {isDirectorMode ? (
                                          <input
                                            type="text"
                                            key={`watch-name-input-${watchMessageId}-${directorEditedMessages[watchMessageId]?.senderName || displayName}`}
                                            defaultValue={
                                              directorEditedMessages[
                                                watchMessageId
                                              ]?.senderName ?? displayName
                                            }
                                            onBlur={(e) => {
                                              const newName =
                                                e.target.value.trim();
                                              const originalValue =
                                                directorEditedMessages[
                                                  watchMessageId
                                                ]?.senderName ?? displayName;
                                              if (
                                                newName &&
                                                newName !== originalValue
                                              ) {
                                                setCascadeDialog({
                                                  type: "name",
                                                  messageId: watchMessageId,
                                                  originalName: displayName,
                                                  newName: newName,
                                                });
                                              }
                                            }}
                                            onKeyDown={(e) => {
                                              if (e.key === "Enter") {
                                                e.currentTarget.blur();
                                              }
                                            }}
                                            className="font-semibold text-sm sm:text-base bg-transparent border-b border-amber-500/50 focus:border-amber-500 focus:outline-none px-1"
                                            style={{
                                              color: charColor.primary,
                                              maxWidth: "180px",
                                            }}
                                            data-testid={`input-edit-watch-name-${idx}`}
                                          />
                                        ) : (
                                          <span
                                            className="font-semibold text-sm sm:text-base truncate"
                                            style={{ color: charColor.primary }}
                                          >
                                            {displayName}
                                          </span>
                                        )}
                                        {role && (
                                          <span className="text-xs sm:text-sm text-slate-400 truncate">
                                            {role}
                                          </span>
                                        )}

                                        {/* 🎬 V94.8: Director Mode - Watch Mode 편집 툴바 */}
                                        {isDirectorMode && (
                                          <div className="flex items-center gap-1 ml-auto">
                                            {/* 위치 변경 토글 */}
                                            <button
                                              onClick={() => {
                                                const isCurrentlyLeft =
                                                  editedPosition
                                                    ? editedPosition === "left"
                                                    : true;
                                                setCascadeDialog({
                                                  type: "position",
                                                  messageId: watchMessageId,
                                                  originalName: displayName,
                                                  newPosition: isCurrentlyLeft
                                                    ? "right"
                                                    : "left",
                                                });
                                              }}
                                              className="p-1 rounded hover:bg-amber-500/20 text-amber-400 transition-colors"
                                              title="위치 변경"
                                              data-testid={`button-swap-watch-position-${idx}`}
                                            >
                                              <ArrowLeftRight className="w-4 h-4" />
                                            </button>
                                            {/* 삭제 버튼 */}
                                            <button
                                              onClick={() =>
                                                updateDirectorEdit(
                                                  watchMessageId,
                                                  { deleted: true },
                                                )
                                              }
                                              className="p-1 rounded hover:bg-red-500/20 text-red-400 transition-colors"
                                              title="삭제"
                                              data-testid={`button-delete-watch-message-${idx}`}
                                            >
                                              <Trash2 className="w-4 h-4" />
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    ) : null}

                                    {/* 🎬 V128.0 + V129.0 + V130.0 + V132.0: 말풍선 - 좌우 정렬에 따른 꼬리 포함 메신저 스타일 */}
                                    {/* 🎬 V130.0: 연속 발화 시 간격 축소 */}
                                    {/* 🎬 V132.0: Director Mode에서 말풍선 내용 편집 가능 */}
                                    <div
                                      className={`flex-1 relative group ${isScenarioMode && isConsecutiveSameSpeaker ? "mt-1" : ""}`}
                                    >
                                      <div
                                        data-bubble-id={watchMessageId}
                                        className={`${BUBBLE_STYLE.container} ${BUBBLE_STYLE.text} relative ${
                                          isScenarioMode
                                            ? isRightAligned
                                              ? BUBBLE_STYLE.roundedRight
                                              : BUBBLE_STYLE.roundedLeft
                                            : BUBBLE_STYLE.rounded
                                        }`}
                                        style={{
                                          backgroundColor: charColor.light,
                                          borderColor: charColor.border,
                                        }}
                                      >
                                        {/* 🎬 V134.0: Director Mode - contentEditable div로 변경 (prose와 동일한 렌더링) */}
                                        {isDirectorMode ? (
                                          <div
                                            contentEditable
                                            suppressContentEditableWarning
                                            onBlur={(e) => {
                                              // 🎬 V134.2: innerHTML에서 명시적 <br>만 줄바꿈으로 추출 (레이아웃 줄바꿈 무시)
                                              const newContent =
                                                getTextFromContentEditable(
                                                  e.currentTarget,
                                                );
                                              updateDirectorEdit(
                                                watchMessageId,
                                                { content: newContent },
                                              );
                                            }}
                                            onKeyDown={(e) => {
                                              // 🎬 V134.2: Shift+Enter만 줄바꿈, Enter는 blur 처리
                                              if (e.key === "Enter") {
                                                if (e.shiftKey) {
                                                  e.preventDefault();
                                                  document.execCommand(
                                                    "insertLineBreak",
                                                  );
                                                } else {
                                                  e.preventDefault();
                                                  e.currentTarget.blur();
                                                }
                                              }
                                            }}
                                            className={`${BUBBLE_STYLE.text} ${BUBBLE_STYLE.editable}`}
                                            data-testid={`editable-bubble-content-${idx}`}
                                            dangerouslySetInnerHTML={{
                                              __html: textToSafeHtml(
                                                directorEditedMessages[
                                                  watchMessageId
                                                ]?.content ?? turn.text,
                                              ),
                                            }}
                                          />
                                        ) : (
                                          /* 🎬 V128.0: 시나리오 모드에서 citation/heart 숨김 */
                                          <div
                                            className={`${BUBBLE_STYLE.text} [&_p]:text-slate-100 [&_li]:text-slate-100 [&_span]:text-slate-100`}
                                          >
                                            <CitationContent
                                              content={
                                                directorEditedMessages[
                                                  watchMessageId
                                                ]?.content ?? turn.text
                                              }
                                              languageCode={
                                                countryConfig.languageCode
                                              }
                                              sources={undefined}
                                              metadata={{
                                                type: "inferred",
                                                referenceSources:
                                                  turn.linkedReceiptIds || [],
                                              }}
                                              conversationSources={turnSources}
                                              isLastChunk={true}
                                              references={turn.references || []}
                                              hideReactionsAndCitations={
                                                isScenarioMode
                                              }
                                              likeButton={
                                                isScenarioMode ? undefined : (
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      toggleMessageLike(
                                                        watchMessageId,
                                                        turn.speakerLabel,
                                                      )
                                                    }
                                                    className="flex-shrink-0 flex items-center gap-1 px-1.5 py-0.5 rounded transition-all hover:scale-105 active:scale-95 relative touch-manipulation cursor-pointer"
                                                    data-testid={`button-like-watch-${idx}`}
                                                    aria-label="좋아요"
                                                  >
                                                    {messageLikesState[
                                                      watchMessageId
                                                    ]?.showPlusOne && (
                                                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-xs font-bold text-red-400 animate-float-up pointer-events-none">
                                                        +1
                                                      </span>
                                                    )}
                                                    <span
                                                      className={`text-sm font-medium ${
                                                        messageLikesState[
                                                          watchMessageId
                                                        ]?.isLiked
                                                          ? "text-red-400"
                                                          : "text-slate-400"
                                                      }`}
                                                    >
                                                      {(messageLikesState[
                                                        watchMessageId
                                                      ]?.count || 0) > 0
                                                        ? messageLikesState[
                                                            watchMessageId
                                                          ]?.count
                                                        : ""}
                                                    </span>
                                                    {messageLikesState[
                                                      watchMessageId
                                                    ]?.isLiked ? (
                                                      <span className="text-red-500 text-base">
                                                        ❤️
                                                      </span>
                                                    ) : (
                                                      <span className="text-slate-400 text-base">
                                                        ♡
                                                      </span>
                                                    )}
                                                  </button>
                                                )
                                              }
                                              fullCatalog={fullCatalog}
                                            />
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}

                {/* 🎬 V59.1: Watch Mode 타이핑 인디케이터 - 펄스 효과 + 동시 타이핑 지원 */}
                {watchState === "running" &&
                  typingState.visible &&
                  typingState.speakerLabels.length > 0 &&
                  (() => {
                    const isDualTyping = typingState.speakerLabels.length >= 2;

                    return (
                      <div
                        className="space-y-2 animate-fadeIn"
                        data-testid="watch-mode-typing"
                      >
                        {typingState.speakerLabels
                          .slice(0, 2)
                          .map((speakerName, speakerIdx) => {
                            const speakerId =
                              typingState.speakerIds?.[speakerIdx];
                            const charColor = getCharacterColor(speakerName);
                            const avatarInitial =
                              speakerName?.charAt(0)?.toUpperCase() || "?";
                            let { displayName, role } =
                              parseCharacterForAvatar(speakerName);

                            // 🎯 V80.6: speakerId 기반으로 speakerChips에서 정확한 정보 조회
                            const matchingSpeaker = speakerId
                              ? speakerChips.find(
                                  (s) => s.speakerId === speakerId,
                                )
                              : null;
                            if (matchingSpeaker) {
                              displayName = matchingSpeaker.name;
                              role = matchingSpeaker.title || role;
                            } else if (!role) {
                              // speakerId 매칭 실패 시 이름 기반 fallback
                              const fallbackSpeaker = speakerChips.find(
                                (s) =>
                                  displayName.includes(s.name) ||
                                  s.name.includes(displayName),
                              );
                              if (fallbackSpeaker?.title) {
                                role = fallbackSpeaker.title;
                                displayName = fallbackSpeaker.name;
                              }
                            }

                            return (
                              <div
                                key={speakerIdx}
                                className="flex justify-start"
                              >
                                <div className="max-w-[95%] sm:max-w-[85%]">
                                  <div className="relative">
                                    {/* 아바타 */}
                                    <div
                                      className="absolute -left-1 top-0 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white font-bold text-lg shadow-md"
                                      style={{
                                        backgroundColor: charColor.primary,
                                      }}
                                    >
                                      {avatarInitial}
                                    </div>

                                    {/* 이름 헤더와 타이핑 버블 */}
                                    <div className="">
                                      {/* 이름 헤더 */}
                                      <div className="flex items-baseline gap-2 mb-1 min-w-0">
                                        <span
                                          className="font-semibold text-sm sm:text-base truncate"
                                          style={{ color: charColor.primary }}
                                        >
                                          {displayName}
                                        </span>
                                        {role && (
                                          <span className="text-xs sm:text-sm text-slate-400 truncate">
                                            {role}
                                          </span>
                                        )}
                                      </div>

                                      {/* 타이핑 버블 - 펄스 효과 */}
                                      <div
                                        className={`inline-flex rounded-2xl px-4 py-3 shadow-sm border transition-opacity ${
                                          typingState.isPulsing
                                            ? "opacity-100"
                                            : "opacity-60"
                                        }`}
                                        style={{
                                          backgroundColor: charColor.light,
                                          borderColor: charColor.border,
                                        }}
                                      >
                                        <div className="flex items-center gap-1.5">
                                          <div
                                            className="w-2.5 h-2.5 rounded-full animate-bounce"
                                            style={{
                                              backgroundColor:
                                                charColor.primary,
                                              animationDelay: "0ms",
                                              animationDuration: "0.6s",
                                            }}
                                          />
                                          <div
                                            className="w-2.5 h-2.5 rounded-full animate-bounce"
                                            style={{
                                              backgroundColor:
                                                charColor.primary,
                                              animationDelay: "150ms",
                                              animationDuration: "0.6s",
                                            }}
                                          />
                                          <div
                                            className="w-2.5 h-2.5 rounded-full animate-bounce"
                                            style={{
                                              backgroundColor:
                                                charColor.primary,
                                              animationDelay: "300ms",
                                              animationDuration: "0.6s",
                                            }}
                                          />
                                        </div>
                                      </div>

                                      {/* 동시 타이핑일 때 힌트 */}
                                      {isDualTyping && speakerIdx === 0 && (
                                        <div className="text-xs text-slate-500 mt-1">
                                          +1{" "}
                                          {countryConfig?.languageCode === "ko"
                                            ? "입력 중"
                                            : "typing"}
                                          ...
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    );
                  })()}

                {/* 🎬 V59.0: Watch Mode 비활성 경고 메시지 (방장으로부터) */}
                {watchInactivityWarning && (
                  <div
                    className="animate-fadeIn"
                    data-testid="watch-inactivity-warning"
                  >
                    <div className="flex justify-start">
                      <div className="max-w-[95%] sm:max-w-[85%]">
                        <div className="relative">
                          {/* 방장 아바타 */}
                          <div className="absolute -left-1 top-0 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white font-bold text-lg shadow-md bg-gradient-to-br from-red-500 to-orange-500">
                            🚨
                          </div>

                          <div className="">
                            {/* 방장 헤더 */}
                            <div className="flex items-baseline gap-2 mb-1 min-w-0">
                              <span className="font-semibold text-sm sm:text-base text-red-400">
                                방장
                              </span>
                              <span className="text-xs sm:text-sm text-slate-400">
                                시스템
                              </span>
                            </div>

                            {/* 경고 메시지 버블 */}
                            <div className="rounded-2xl px-4 py-3 shadow-sm border border-red-500/50 bg-red-500/10">
                              <p className="text-red-300 text-[16px] leading-[1.6]">
                                ⚠️ 오랫동안 반응이 없네요! 30초 내에 질문하거나
                                반응하지 않으면 대화방에서 나가게 됩니다.
                              </p>
                              <button
                                onClick={() => {
                                  watchUserRespondedRef.current = true;
                                  setWatchInactivityWarning(false);
                                  if (watchKickTimerRef.current) {
                                    clearTimeout(watchKickTimerRef.current);
                                    watchKickTimerRef.current = null;
                                  }
                                  console.log(
                                    "[WATCH] User dismissed warning, staying in room",
                                  );
                                }}
                                className="mt-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg font-medium transition-colors"
                                data-testid="button-stay-in-room"
                              >
                                계속 있을게요
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            </div>
            </div>
          )}
        </div>

        {/* 3. 하단 영역 (질문 입력 및 흥미 유발) - 고정: 스크롤 영향 없음 */}
        {/* 📖 V133.0: 시나리오 모드 푸터 - 다크 페이퍼 테마 적용 */}
        <div
          className={`border-t overflow-x-hidden ${selectedGenre && viewMode !== "HOME" ? "border-purple-200 bg-[#D8D0F0]/95" : "border-purple-200 bg-[#D8D0F0]"}`}
        >
          <div className="max-w-6xl mx-auto space-y-3 p-4">
            {/* 🎬 V520.22: HOME 뷰 - 고정 액션 바 (보관함 + AI 채우기/Next) */}
            {viewMode === "HOME" && (
              <div className="max-w-2xl mx-auto">
                {renderScenarioActionBar()}
              </div>
            )}

            {/* 🔮 Palantir Prediction Button - PLTR 토론방에서만 표시 (stockQuoteData.ticker로 판별) */}
            {palantirRoundData &&
              stockQuoteData?.ticker === "PLTR" &&
              displayedMessages.length > 0 &&
              !isWaitingForResponse && (
                <div className="flex justify-center mb-2">
                  <button
                    onClick={() => setIsPalantirPredictionModalOpen(true)}
                    className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold rounded-full shadow-lg hover:shadow-xl transition-all hover:scale-105"
                    data-testid="palantir-predict-button"
                  >
                    <TrendingUp className="w-5 h-5" />
                    {getUITranslation("predictStockPrice")}
                  </button>
                </div>
              )}

            {/* 📈 Stock Prediction Button - PLTR 외 다른 주식 대화방에서 표시 (뉴스 대화방 제외) */}
            {stockQuoteData &&
              stockQuoteData.ticker !== "PLTR" &&
              !currentNewsForBetting &&
              displayedMessages.length > 0 &&
              !isWaitingForResponse && (
                <div className="flex justify-center mb-2">
                  <button
                    onClick={() => setIsStockPredictionModalOpen(true)}
                    className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold rounded-full shadow-lg hover:shadow-xl transition-all hover:scale-105"
                    data-testid="stock-predict-button"
                  >
                    <TrendingUp className="w-5 h-5" />
                    <Target className="w-4 h-4" />
                    주가 예측하기
                  </button>
                </div>
              )}

            {/* 🎰 News Betting Button - 뉴스 대화방에서 배팅 버튼 표시 (controversyScore >= 6) */}
            {currentNewsForBetting &&
              (currentNewsForBetting.controversyScore ?? 0) >= 6 &&
              displayedMessages.length > 0 &&
              !isWaitingForResponse && (
                <div className="flex justify-center mb-2">
                  <button
                    onClick={() => {
                      if (currentNewsForBetting) {
                        setBettingNews({
                          newsId: currentNewsForBetting.id,
                          newsTitle:
                            currentNewsForBetting.transformedTitle ||
                            currentNewsForBetting.title,
                          cleanTitle: cleanNewsTitle(
                            currentNewsForBetting.title,
                          ),
                          sideA: currentNewsForBetting.sideA || "찬성",
                          sideB: currentNewsForBetting.sideB || "반대",
                          briefingA: currentNewsForBetting.briefingA,
                          briefingB: currentNewsForBetting.briefingB,
                          initialChoice: "A",
                        });
                      }
                    }}
                    className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-purple-500 to-pink-500 text-white font-bold rounded-full shadow-lg hover:shadow-xl transition-all hover:scale-105"
                    data-testid="news-betting-button"
                  >
                    <Target className="w-5 h-5" />
                    🎰 배팅하기
                  </button>
                </div>
              )}

            {/* 🎯 V55.2: 스피커 칩 가로 스크롤 리스트 완전 제거됨 - 하단 관점목록 버튼으로 대체 */}

            {/* 🎬 V161.9: Scene 전환 팝업 완전 삭제됨 - 사용자 요청에 의해 기능 제거 */}

            {/* 🎬 V551: Scene/Turn 상단 인디케이터 삭제 - 왼쪽 책갈피로 이동 */}

            {/* 🎯 V59.0: 하단 액션 바 - Director's Note / Ask (편집 모드에서는 숨김) */}
            {viewMode === "CHAT" && lastMessage && !isDirectorMode && (
              <div className="pt-2 px-3 pb-3">
                {/* 🎬 V59.0: Watch Mode 팁 말풍선 - 진행률 표시 제거 */}
                {watchState === "running" && currentTurnIndex <= 3 && (
                  <div
                    className={`text-center mb-2 transition-opacity duration-700 ${currentTurnIndex === 3 ? "opacity-0" : "opacity-100"}`}
                  >
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 bg-cyan-500/20 border border-cyan-500/40 rounded-full text-xs text-cyan-400 animate-pulse">
                      💡 참견하거나 다른 질문자를 소환할 수 있습니다
                    </span>
                  </div>
                )}

                <div className="flex gap-2">
                  {/* 🎬 V115.2: Director's Note 버튼 - 연출 전용 팝업 */}
                  {selectedGenre ? (
                    <button
                      onClick={handleOpenDirectorsNote}
                      disabled={
                        sendMessageMutation.isPending || isWaitingForResponse
                      }
                      className="flex-1 py-3 bg-gradient-to-r from-purple-600 to-fuchsia-500 hover:from-purple-500 hover:to-fuchsia-400 rounded-xl text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all text-sm flex items-center justify-center gap-2"
                      data-testid="button-directors-note"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="w-4 h-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M12 20h9" />
                        <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                      </svg>
                      {t("callnask:director.directorsNote")}
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setShowSuggestedQuestionsSheet(true);
                        setIsCustomInputMode(true);
                        setCustomQuestionInput("");
                      }}
                      disabled={
                        sendMessageMutation.isPending || isWaitingForResponse
                      }
                      className="flex-1 py-3 bg-teal-600 hover:bg-teal-500 rounded-xl text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm"
                      data-testid="button-ask"
                    >
                      Ask
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 🎯 Step 224: Suggested Questions 바텀 시트 - Drawer 사용 (스크롤 점프 방지) */}
            <Drawer
              open={showSuggestedQuestionsSheet}
              onOpenChange={(open) => {
                setShowSuggestedQuestionsSheet(open);
                if (!open) {
                  setIsCustomInputMode(false);
                }
              }}
            >
              <DrawerContent className="bg-slate-900 border-slate-700 pb-safe max-h-[70vh]">
                <DrawerHeader className="text-center pb-2 border-b border-slate-700">
                  <DrawerTitle className="text-lg font-semibold text-white">
                    {isCustomInputMode
                      ? countryConfig.languageCode === "ko"
                        ? "질문 입력"
                        : "Type your question"
                      : countryConfig.languageCode === "ko"
                        ? "추천 질문"
                        : "Suggested Questions"}
                  </DrawerTitle>
                </DrawerHeader>

                {/* 컨텐츠 영역 */}
                <div className="flex-1 overflow-y-auto p-4">
                  {isCustomInputMode ? (
                    /* 직접 입력 모드 */
                    <div className="space-y-4">
                      <textarea
                        value={customQuestionInput}
                        onChange={(e) => setCustomQuestionInput(e.target.value)}
                        placeholder={
                          countryConfig.languageCode === "ko"
                            ? "질문을 입력하세요..."
                            : "Enter your question..."
                        }
                        className="w-full p-4 bg-slate-800 border border-slate-600 rounded-xl text-white placeholder:text-slate-400 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/20 focus:outline-none resize-none"
                        rows={4}
                        autoFocus
                        disabled={
                          sendMessageMutation.isPending || isWaitingForResponse
                        }
                      />
                      <div className="flex gap-3">
                        <button
                          onClick={() => {
                            setIsCustomInputMode(false);
                            setCustomQuestionInput("");
                            setShowSuggestedQuestionsSheet(false);
                          }}
                          className="flex-1 py-3 bg-slate-700 hover:bg-slate-600 text-white rounded-xl transition-colors"
                        >
                          {countryConfig.languageCode === "ko"
                            ? "취소"
                            : "Cancel"}
                        </button>
                        <button
                          onClick={() => {
                            if (
                              customQuestionInput.trim() &&
                              !sendMessageMutation.isPending &&
                              !isWaitingForResponse
                            ) {
                              submitQuestion(customQuestionInput.trim(), false);
                              setShowSuggestedQuestionsSheet(false);
                              setIsCustomInputMode(false);
                              setCustomQuestionInput("");
                            }
                          }}
                          disabled={
                            !customQuestionInput.trim() ||
                            sendMessageMutation.isPending ||
                            isWaitingForResponse
                          }
                          className="flex-1 py-3 bg-teal-600 hover:bg-teal-500 disabled:bg-slate-700 disabled:text-slate-500 text-white rounded-xl transition-colors font-medium"
                        >
                          {countryConfig.languageCode === "ko"
                            ? "전송"
                            : "Send"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* 추천 질문 리스트 */
                    <div className="space-y-2">
                      {(() => {
                        const newsSuggested = (currentNewsForBetting as any)
                          ?.suggestedQuestions;
                        let effectiveSuggested: string[] = [];

                        if (
                          currentSuggestedQuestions &&
                          currentSuggestedQuestions.length > 0
                        ) {
                          effectiveSuggested = currentSuggestedQuestions;
                        } else if (
                          newsSuggested &&
                          Array.isArray(newsSuggested) &&
                          newsSuggested.length > 0
                        ) {
                          effectiveSuggested = newsSuggested;
                        }

                        if (effectiveSuggested.length === 0) {
                          return (
                            <div className="text-center py-8 text-slate-400">
                              {countryConfig.languageCode === "ko"
                                ? "추천 질문이 없습니다"
                                : "No suggested questions available"}
                            </div>
                          );
                        }

                        return effectiveSuggested
                          .slice(0, 10)
                          .map((question: string, idx: number) => (
                            <button
                              key={`sheet-question-${idx}`}
                              onClick={() => {
                                console.log(
                                  `[🎯 Step 229 Debug] Suggested question clicked: "${question.slice(0, 30)}..." isPending=${sendMessageMutation.isPending} isWaiting=${isWaitingForResponse}`,
                                );
                                if (
                                  !sendMessageMutation.isPending &&
                                  !isWaitingForResponse
                                ) {
                                  // 🎯 Step 229 Fix: 질문 선택 시 바로 전송 (handleSelectQuestion 대신 submitQuestion 사용)
                                  console.log(
                                    `[🎯 Step 229] Calling submitQuestion...`,
                                  );
                                  submitQuestion(question, false);
                                  setShowSuggestedQuestionsSheet(false);
                                } else {
                                  console.log(
                                    `[🎯 Step 229] Blocked by guard condition`,
                                  );
                                }
                              }}
                              disabled={
                                sendMessageMutation.isPending ||
                                isWaitingForResponse
                              }
                              className="w-full text-left p-4 bg-slate-800/50 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed border border-slate-700 rounded-xl transition-colors"
                              data-testid={`sheet-question-${idx}`}
                            >
                              <p className="text-sm text-slate-200 leading-relaxed">
                                {question}
                              </p>
                            </button>
                          ));
                      })()}
                      {/* 직접 입력 버튼 */}
                      <button
                        onClick={() => setIsCustomInputMode(true)}
                        className="w-full p-4 mt-4 bg-slate-800 hover:bg-slate-700 border-2 border-dashed border-slate-600 rounded-xl transition-colors"
                        data-testid="button-type-own-question"
                      >
                        <span className="text-slate-300 font-medium">
                          ✍️ Type your own question
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </DrawerContent>
            </Drawer>

            {/* 🎬 V115.2: Director's Note Drawer */}
            {/* 🎬 V161.0: 높이 80vh로 조정 + 내부 스크롤 최적화 */}
            <Drawer
              open={showDirectorsNote}
              onOpenChange={(open) => setShowDirectorsNote(open)}
            >
              <DrawerContent className="bg-slate-900 border-slate-700 pb-safe max-h-[80vh]">
                <DrawerHeader className="text-center pb-3 border-b border-slate-700">
                  <DrawerTitle className="text-lg font-bold text-white flex items-center justify-center gap-2">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="w-5 h-5 text-amber-400"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                    {t("callnask:director.directorsNote")}
                  </DrawerTitle>
                  <p className="text-xs text-slate-400 mt-1">
                    {t("callnask:director.directorsNoteDesc")}
                  </p>

                  {/* 🎬 V117.0: Mode Toggle */}
                  {/* 🎬 V161.0: 새 Scene 버튼 클릭 시 가장 최근 Scene 설정 상속 (genre, fanficOptions 포함) */}
                  <div className="flex justify-center gap-2 mt-3">
                    <button
                      onClick={() => {
                        setDirectorsNoteMode("new");
                        setFocusedSceneIndex(null);
                        // 🎬 V161.0: 가장 최근 Scene의 설정을 상속 (없으면 scenarioFields 사용)
                        // 🎬 V520.9: coreSituation과 plot은 항상 비워두고 새로 작성
                        const lastScene =
                          sceneHistory.length > 0
                            ? sceneHistory[sceneHistory.length - 1]
                            : null;

                        // 🧪 V523: 테스트 로그 - 씬 전환 시 옵션값 상속 확인
                        console.log(
                          "[🧪 SCENE_INHERIT] New Scene button clicked:",
                          {
                            previousSceneNumber: lastScene?.sceneNumber || 0,
                            inheritedSettings: {
                              time:
                                lastScene?.settings.time || scenarioFields.time,
                              location:
                                lastScene?.settings.location ||
                                scenarioFields.location,
                              worldview:
                                lastScene?.settings.worldview ||
                                scenarioFields.worldview,
                            },
                            inheritedGenre: lastScene?.genre,
                            inheritedFanficOptions: lastScene?.fanficOptions,
                            currentScenarioOptionsV2: scenarioOptionsV2,
                          },
                        );

                        setDirectorsNoteFields({
                          coreSituation: "", // 항상 새로 입력
                          time: lastScene?.settings.time || scenarioFields.time,
                          location:
                            lastScene?.settings.location ||
                            scenarioFields.location,
                          plot: "", // 🎬 V520.9: 항상 새로 입력
                          worldview:
                            lastScene?.settings.worldview ||
                            scenarioFields.worldview,
                        });
                        // 🎬 V161.0: 가장 최근 Scene의 genre와 fanficOptions 상속
                        if (lastScene?.genre) {
                          setSelectedGenre(lastScene.genre);
                        }
                        if (lastScene?.fanficOptions) {
                          setFanficOptions(lastScene.fanficOptions);
                        }
                      }}
                      disabled={sceneHistory.length >= 8}
                      className={`px-3 py-1.5 text-xs rounded-full transition-all ${
                        sceneHistory.length >= 8
                          ? "bg-slate-800 text-slate-500 cursor-not-allowed opacity-50"
                          : directorsNoteMode === "new"
                          ? "bg-green-600 text-white"
                          : "bg-slate-700 text-slate-400 hover:bg-slate-600"
                      }`}
                      data-testid="button-mode-new-scene"
                    >
                      {t("callnask:director.newScene")}
                    </button>
                    <button
                      onClick={() => {
                        if (sceneHistory.length > 0) {
                          handleFocusScene(sceneHistory.length - 1);
                        }
                      }}
                      disabled={sceneHistory.length === 0}
                      className={`px-3 py-1.5 text-xs rounded-full transition-all ${
                        directorsNoteMode === "edit"
                          ? "bg-amber-600 text-white"
                          : "bg-slate-700 text-slate-400 hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                      }`}
                      data-testid="button-mode-edit-scene"
                    >
                      {focusedSceneIndex !== null &&
                      sceneHistory[focusedSceneIndex]
                        ? `${t("callnask:director.scene")} ${sceneHistory[focusedSceneIndex].sceneNumber}`
                        : t("callnask:director.editScene")}
                    </button>
                  </div>

                  {/* 🎬 V117.0: Scene Selector (Edit 모드에서만 표시) */}
                  {directorsNoteMode === "edit" && sceneHistory.length > 0 && (
                    <div className="flex gap-1 mt-2 justify-center flex-wrap">
                      {sceneHistory.map((scene, idx) => (
                        <button
                          key={scene.id}
                          onClick={() => handleFocusScene(idx)}
                          className={`w-8 h-8 rounded-full text-xs font-bold transition-all ${
                            focusedSceneIndex === idx
                              ? "bg-amber-500 text-white scale-110"
                              : "bg-slate-700 text-slate-300 hover:bg-slate-600"
                          }`}
                          data-testid={`button-select-scene-${scene.sceneNumber}`}
                        >
                          {scene.sceneNumber}
                        </button>
                      ))}
                    </div>
                  )}
                </DrawerHeader>

                <div className="flex-1 overflow-y-auto p-4 space-y-5">
                  {/* 🎬 V524: 1. CASTING (인물 관리) - 순서 변경: 최상단 */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="text-amber-400 font-semibold text-sm">
                        {t("callnask:director.characters")}
                      </span>
                      <div className="flex-1 h-px bg-slate-700" />
                    </div>

                    {/* 현재 참여 인물 리스트 */}
                    <div className="flex flex-wrap gap-2">
                      {characterInputChips.length === 0 ? (
                        <span className="text-xs text-slate-500 italic">
                          {t("callnask:characters.noParticipants")}
                        </span>
                      ) : (
                        characterInputChips.map((char, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-1 px-2 py-1 bg-purple-600/30 border border-purple-500/50 rounded-full text-xs text-purple-300"
                            title={
                              char !== parseCharacterDisplayName(char)
                                ? char
                                : undefined
                            }
                          >
                            <span>{parseCharacterDisplayName(char)}</span>
                            <button
                              onClick={() =>
                                handleDirectorsNoteRemoveCharacter(char)
                              }
                              className="w-4 h-4 flex items-center justify-center hover:bg-purple-500/50 rounded-full transition-colors"
                              data-testid={`button-remove-character-${idx}`}
                            >
                              ×
                            </button>
                          </div>
                        ))
                      )}
                    </div>

                    {/* 새 인물 추가 */}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={directorsNoteNewCharacter}
                        onChange={(e) =>
                          setDirectorsNoteNewCharacter(e.target.value)
                        }
                        onKeyDown={(e) =>
                          e.key === "Enter" && handleDirectorsNoteAddCharacter()
                        }
                        placeholder={t("callnask:characters.placeholder")}
                        className="flex-1 px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-sm text-white placeholder:text-slate-500 focus:border-purple-500 focus:outline-none"
                        data-testid="input-new-character"
                      />
                      <button
                        onClick={handleDirectorsNoteAddCharacter}
                        disabled={!directorsNoteNewCharacter.trim()}
                        className="px-3 py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 disabled:text-slate-500 text-white text-sm rounded-lg transition-colors"
                        data-testid="button-add-character"
                      >
                        {t("callnask:director.newCharacter")}
                      </button>
                    </div>
                  </div>

                  {/* 🎬 V524: 2. CONTENT LENGTH (분량 조절) */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="text-amber-400 font-semibold text-sm">
                        {t("callnask:director.contentLengthLabel")}
                      </span>
                      <div className="flex-1 h-px bg-slate-700" />
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <label className="text-xs text-slate-400">
                          {t("callnask:length.thisScene")}
                        </label>
                        <span className="text-sm font-bold text-cyan-400">
                          {scenarioTargetTokens <= 2000
                            ? t("callnask:length.short")
                            : scenarioTargetTokens <= 4000
                              ? t("callnask:length.normal")
                              : scenarioTargetTokens <= 6000
                                ? t("callnask:length.normal")
                                : t("callnask:length.max")}
                        </span>
                      </div>
                      <input
                        type="range"
                        min="1000"
                        max="8000"
                        step="500"
                        value={scenarioTargetTokens}
                        onChange={(e) =>
                          setScenarioTargetTokens(Number(e.target.value))
                        }
                        className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                        data-testid="slider-directors-note-tokens"
                      />
                      <div className="flex justify-between text-xs text-slate-500">
                        <span>{t("callnask:length.short")}</span>
                        <span>{t("callnask:length.max")}</span>
                      </div>
                    </div>
                  </div>

                  {/* 🎬 V544: SCENE DIRECTION 섹션 제거 - AI 추천 드롭다운이 하단 버튼으로 이동 */}

                  {/* 🎬 V536.5: 3. 핵심 상황 입력 (재배치) */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="text-amber-400 font-semibold text-sm">
                        {t("callnask:scenario.keySituation").toUpperCase()}
                      </span>
                      <div className="flex-1 h-px bg-slate-700" />
                    </div>
                    <textarea
                      value={directorsNoteFields.coreSituation}
                      onChange={(e) =>
                        setDirectorsNoteFields((prev) => ({
                          ...prev,
                          coreSituation: e.target.value,
                        }))
                      }
                      onInput={(e) => {
                        const target = e.target as HTMLTextAreaElement;
                        target.style.height = "auto";
                        target.style.height = target.scrollHeight + "px";
                      }}
                      placeholder={
                        previousSceneSettings.coreSituation ||
                        t("callnask:scenario.keySituationPlaceholder")
                      }
                      className="w-full px-3 py-2 bg-slate-800 border border-amber-500/50 rounded-lg text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none resize-none overflow-hidden"
                      style={{ minHeight: "4rem" }}
                      data-testid="input-core-situation"
                    />
                  </div>

                  {/* 🎬 V536.5: 4. 세계관 입력 (재배치) */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="text-amber-400 font-semibold text-sm">
                        {t("callnask:scenario.worldview").toUpperCase()}
                      </span>
                      <div className="flex-1 h-px bg-slate-700" />
                    </div>
                    <textarea
                      value={directorsNoteFields.worldview}
                      onChange={(e) =>
                        setDirectorsNoteFields((prev) => ({
                          ...prev,
                          worldview: e.target.value,
                        }))
                      }
                      onInput={(e) => {
                        const target = e.target as HTMLTextAreaElement;
                        target.style.height = "auto";
                        target.style.height = target.scrollHeight + "px";
                      }}
                      placeholder={
                        previousSceneSettings.worldview ||
                        t("callnask:scenario.worldviewPlaceholder")
                      }
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-sm text-white placeholder:text-slate-500 focus:border-slate-500 focus:outline-none resize-none overflow-hidden"
                      style={{ minHeight: "3rem" }}
                      data-testid="input-directors-worldview"
                    />
                  </div>

                  {/* 🎬 V536.5: 5. 플롯 입력 (재배치) */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="text-amber-400 font-semibold text-sm">
                        {t("callnask:scenario.plot").toUpperCase()}
                      </span>
                      <div className="flex-1 h-px bg-slate-700" />
                    </div>
                    <textarea
                      value={directorsNoteFields.plot}
                      onChange={(e) =>
                        setDirectorsNoteFields((prev) => ({
                          ...prev,
                          plot: e.target.value,
                        }))
                      }
                      onInput={(e) => {
                        const target = e.target as HTMLTextAreaElement;
                        target.style.height = "auto";
                        target.style.height = target.scrollHeight + "px";
                      }}
                      placeholder={
                        previousSceneSettings.plot ||
                        t("callnask:scenario.plotPlaceholder")
                      }
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-sm text-white placeholder:text-slate-500 focus:border-slate-500 focus:outline-none resize-none overflow-hidden"
                      style={{ minHeight: "3rem" }}
                      data-testid="input-directors-plot"
                    />
                  </div>

                  {/* 🎬 V536.5: 6. GENRE (장르 선택) */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="text-amber-400 font-semibold text-sm">
                        {t("callnask:director.genre")}
                      </span>
                      <div className="flex-1 h-px bg-slate-700" />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[
                        {
                          id: "romance" as ScenarioGenre,
                          labelKey: "genres.romance",
                          icon: "💕",
                          color:
                            "from-pink-600/30 to-rose-600/30 border-pink-500/50",
                        },
                        {
                          id: "regression" as ScenarioGenre,
                          labelKey: "genres.regression",
                          icon: "🔄",
                          color:
                            "from-purple-600/30 to-violet-600/30 border-purple-500/50",
                        },
                        {
                          id: "office" as ScenarioGenre,
                          labelKey: "genres.office",
                          icon: "🏢",
                          color:
                            "from-slate-600/30 to-gray-600/30 border-slate-500/50",
                        },
                        {
                          id: "school" as ScenarioGenre,
                          labelKey: "genres.school",
                          icon: "🏫",
                          color:
                            "from-blue-600/30 to-cyan-600/30 border-blue-500/50",
                        },
                        {
                          id: "comedy" as ScenarioGenre,
                          labelKey: "genres.comedy",
                          icon: "😂",
                          color:
                            "from-yellow-600/30 to-amber-600/30 border-yellow-500/50",
                        },
                        {
                          id: "fanfic" as ScenarioGenre,
                          labelKey: "genres.other",
                          icon: "📝",
                          color:
                            "from-emerald-600/30 to-teal-600/30 border-emerald-500/50",
                        },
                      ].map((genre) => (
                        <button
                          key={genre.id}
                          type="button"
                          onClick={() =>
                            setSelectedGenre((prev) =>
                              prev === genre.id ? null : genre.id,
                            )
                          }
                          className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                            selectedGenre === genre.id
                              ? `bg-gradient-to-r ${genre.color} text-white ring-2 ring-white/30`
                              : "bg-slate-800 border border-slate-600 text-slate-300 hover:bg-slate-700"
                          }`}
                          data-testid={`directors-note-genre-${genre.id}`}
                        >
                          <span>{genre.icon}</span>
                          <span>{t(`callnask:${genre.labelKey}`)}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 🎬 V524: 5. 옵션 드롭다운 그리드 (HOME V2 스타일) - fanficOptions 상태 유지 */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="text-amber-400 font-semibold text-sm">
                        {t("callnask:director.options")}
                      </span>
                      <div className="flex-1 h-px bg-slate-700" />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {/* 관계설정 드롭다운 */}
                      <div className="relative">
                        <select
                          value={fanficOptions.relationship || ""}
                          onChange={(e) =>
                            setFanficOptions((prev) => ({
                              ...prev,
                              relationship: e.target.value || undefined,
                            }))
                          }
                          className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-xs text-white appearance-none cursor-pointer hover:border-slate-500 focus:border-purple-500 focus:outline-none"
                          data-testid="dropdown-directors-relationship"
                        >
                          <option value="">
                            💕 {t("callnask:dropdown.selectRelationship")}
                          </option>
                          <option value="first_love">
                            {t("callnask:relationshipOptions.first_love")}
                          </option>
                          <option value="ex_lovers">
                            {t("callnask:relationshipOptions.ex_lovers")}
                          </option>
                          <option value="enemies">
                            {t("callnask:relationshipOptions.enemies")}
                          </option>
                          <option value="boss_employee">
                            {t("callnask:relationshipOptions.boss_employee")}
                          </option>
                          <option value="strangers">
                            {t("callnask:relationshipOptions.strangers")}
                          </option>
                          <option value="friends">
                            {t("callnask:relationshipOptions.friends")}
                          </option>
                          <option value="siblings">
                            {t("callnask:relationshipOptions.siblings")}
                          </option>
                          <option value="mentor_student">
                            {t("callnask:relationshipOptions.mentor_student")}
                          </option>
                        </select>
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                          ▼
                        </div>
                      </div>

                      {/* Location 드롭다운 */}
                      <div className="relative">
                        <select
                          value={fanficOptions.location || ""}
                          onChange={(e) =>
                            setFanficOptions((prev) => ({
                              ...prev,
                              location: e.target.value || undefined,
                            }))
                          }
                          className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-xs text-white appearance-none cursor-pointer hover:border-slate-500 focus:border-purple-500 focus:outline-none"
                          data-testid="dropdown-directors-location"
                        >
                          <option value="">
                            📍 {t("callnask:dropdown.selectLocation")}
                          </option>
                          <option value="office">
                            {t("callnask:locationOptions.office")}
                          </option>
                          <option value="school">
                            {t("callnask:locationOptions.school")}
                          </option>
                          <option value="cafe">
                            {t("callnask:locationOptions.cafe")}
                          </option>
                          <option value="home">
                            {t("callnask:locationOptions.home")}
                          </option>
                          <option value="outdoor">
                            {t("callnask:locationOptions.outdoor")}
                          </option>
                          <option value="restaurant">
                            {t("callnask:locationOptions.restaurant")}
                          </option>
                          <option value="hospital">
                            {t("callnask:locationOptions.hospital")}
                          </option>
                          <option value="fantasy">
                            {t("callnask:locationOptions.fantasy")}
                          </option>
                        </select>
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                          ▼
                        </div>
                      </div>

                      {/* Time 드롭다운 */}
                      <div className="relative">
                        <select
                          value={fanficOptions.time || ""}
                          onChange={(e) =>
                            setFanficOptions((prev) => ({
                              ...prev,
                              time: e.target.value || undefined,
                            }))
                          }
                          className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-xs text-white appearance-none cursor-pointer hover:border-slate-500 focus:border-purple-500 focus:outline-none"
                          data-testid="dropdown-directors-time"
                        >
                          <option value="">
                            ⏰ {t("callnask:dropdown.selectTime")}
                          </option>
                          <option value="modern">
                            {t("callnask:timeOptions.modern")}
                          </option>
                          <option value="historical">
                            {t("callnask:timeOptions.historical")}
                          </option>
                          <option value="future">
                            {t("callnask:timeOptions.future")}
                          </option>
                          <option value="morning">
                            {t("callnask:timeOptions.morning")}
                          </option>
                          <option value="afternoon">
                            {t("callnask:timeOptions.afternoon")}
                          </option>
                          <option value="evening">
                            {t("callnask:timeOptions.evening")}
                          </option>
                          <option value="night">
                            {t("callnask:timeOptions.night")}
                          </option>
                          <option value="dawn">
                            {t("callnask:timeOptions.dawn")}
                          </option>
                        </select>
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                          ▼
                        </div>
                      </div>

                      {/* Hook 드롭다운 */}
                      <div className="relative">
                        <select
                          value={fanficOptions.hook || ""}
                          onChange={(e) =>
                            setFanficOptions((prev) => ({
                              ...prev,
                              hook: e.target.value || undefined,
                            }))
                          }
                          className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-xs text-white appearance-none cursor-pointer hover:border-slate-500 focus:border-purple-500 focus:outline-none"
                          data-testid="dropdown-directors-hook"
                        >
                          <option value="">
                            🪝 {t("callnask:dropdown.selectHook")}
                          </option>
                          <option value="amnesia">
                            {t("callnask:hookOptions.amnesia")}
                          </option>
                          <option value="time_loop">
                            {t("callnask:hookOptions.time_loop")}
                          </option>
                          <option value="bodyswap">
                            {t("callnask:hookOptions.bodyswap")}
                          </option>
                          <option value="secret_identity">
                            {t("callnask:hookOptions.secret_identity")}
                          </option>
                          <option value="forbidden">
                            {t("callnask:hookOptions.forbidden")}
                          </option>
                          <option value="contract">
                            {t("callnask:hookOptions.contract")}
                          </option>
                          <option value="revenge">
                            {t("callnask:hookOptions.revenge")}
                          </option>
                          <option value="redemption">
                            {t("callnask:hookOptions.redemption")}
                          </option>
                        </select>
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                          ▼
                        </div>
                      </div>

                      {/* Trope 드롭다운 */}
                      <div className="relative">
                        <select
                          value={
                            Array.isArray(fanficOptions.trope)
                              ? fanficOptions.trope[0] || ""
                              : fanficOptions.trope || ""
                          }
                          onChange={(e) =>
                            setFanficOptions((prev) => ({
                              ...prev,
                              trope: e.target.value
                                ? [e.target.value as FanficTropeValue]
                                : undefined,
                            }))
                          }
                          className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-xs text-white appearance-none cursor-pointer hover:border-slate-500 focus:border-purple-500 focus:outline-none"
                          data-testid="dropdown-directors-trope"
                        >
                          <option value="">
                            🎭 {t("callnask:dropdown.selectTrope")}
                          </option>
                          <option value="hurt_comfort">
                            {t("callnask:tropeOptions.hurt_comfort")}
                          </option>
                          <option value="fake_dating">
                            {t("callnask:tropeOptions.fake_dating")}
                          </option>
                          <option value="jealousy">
                            {t("callnask:tropeOptions.jealousy")}
                          </option>
                          <option value="childhood_friends">
                            {t("callnask:tropeOptions.childhood_friends")}
                          </option>
                          <option value="love_triangle">
                            {t("callnask:tropeOptions.love_triangle")}
                          </option>
                        </select>
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                          ▼
                        </div>
                      </div>

                      {/* Tone 드롭다운 */}
                      <div className="relative">
                        <select
                          value={
                            Array.isArray(fanficOptions.tone)
                              ? fanficOptions.tone[0] || ""
                              : fanficOptions.tone || ""
                          }
                          onChange={(e) =>
                            setFanficOptions((prev) => ({
                              ...prev,
                              tone: e.target.value
                                ? [e.target.value as FanficToneValue]
                                : undefined,
                            }))
                          }
                          className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-xs text-white appearance-none cursor-pointer hover:border-slate-500 focus:border-purple-500 focus:outline-none"
                          data-testid="dropdown-directors-tone"
                        >
                          <option value="">
                            🎨 {t("callnask:dropdown.selectTone")}
                          </option>
                          <option value="fluff">
                            {t("callnask:toneOptions.fluff")}
                          </option>
                          <option value="angst">
                            {t("callnask:toneOptions.angst")}
                          </option>
                          <option value="crack">
                            {t("callnask:toneOptions.crack")}
                          </option>
                          <option value="romantic">
                            {t("callnask:toneOptions.romantic")}
                          </option>
                          <option value="dramatic">
                            {t("callnask:toneOptions.dramatic")}
                          </option>
                          <option value="sensual">
                            {t("callnask:toneOptions.sensual")}
                          </option>
                        </select>
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                          ▼
                        </div>
                      </div>

                      {/* Style 드롭다운 */}
                      <div className="relative">
                        <select
                          value={
                            Array.isArray(fanficOptions.style)
                              ? fanficOptions.style[0] || ""
                              : fanficOptions.style || ""
                          }
                          onChange={(e) =>
                            setFanficOptions((prev) => ({
                              ...prev,
                              style: e.target.value
                                ? [e.target.value as FanficStyleValue]
                                : undefined,
                            }))
                          }
                          className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-xs text-white appearance-none cursor-pointer hover:border-slate-500 focus:border-purple-500 focus:outline-none"
                          data-testid="dropdown-directors-style"
                        >
                          <option value="">
                            ✍️ {t("callnask:dropdown.selectStyle")}
                          </option>
                          <option value="descriptive">
                            {t("callnask:styleOptions.descriptive")}
                          </option>
                          <option value="dialogue">
                            {t("callnask:styleOptions.dialogue")}
                          </option>
                          <option value="internal">
                            {t("callnask:styleOptions.internal")}
                          </option>
                          <option value="cinematic">
                            {t("callnask:styleOptions.cinematic")}
                          </option>
                          <option value="poetic">
                            {t("callnask:styleOptions.poetic")}
                          </option>
                        </select>
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                          ▼
                        </div>
                      </div>

                      {/* +19 ON/OFF 버튼 */}
                      <button
                        type="button"
                        onClick={() =>
                          setFanficOptions((prev) => ({
                            ...prev,
                            adultContent: !prev.adultContent,
                          }))
                        }
                        className={`w-full px-3 py-2 rounded-lg text-xs font-medium transition-all border ${
                          fanficOptions.adultContent
                            ? "bg-red-600/30 border-red-500 text-red-300"
                            : "bg-slate-800 border-slate-600 text-slate-400 hover:border-slate-500"
                        }`}
                        data-testid="button-directors-adult"
                      >
                        🔞 +19{" "}
                        {fanficOptions.adultContent
                          ? t("callnask:adult.on")
                          : t("callnask:adult.off")}
                      </button>
                    </div>
                  </div>
                </div>

                {/* 🎬 V544: 하단 액션 버튼 - 3개 버튼 구조 [취소] [장면 전환] [씬 생성] */}
                <div className="flex-shrink-0 border-t border-slate-700 p-4 flex gap-2 relative">
                  {/* 1. 취소 버튼 */}
                  <button
                    onClick={() => setShowDirectorsNote(false)}
                    className="flex-1 py-3 bg-slate-700 hover:bg-slate-600 text-white rounded-xl transition-colors text-sm font-medium"
                    data-testid="button-directors-cancel"
                  >
                    {t("callnask:director.cancel")}
                  </button>

                  {/* 2. 장면 전환 버튼 (AI 추천 드롭다운) */}
                  <div className="flex-1 relative">
                    <button
                      onClick={() =>
                        setShowAIRecommendOptions(!showAIRecommendOptions)
                      }
                      disabled={isDirectorsNoteAILoading}
                      className={`w-full py-3 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 text-white font-medium rounded-xl transition-all flex items-center justify-center gap-2 text-sm ${showAIRecommendOptions ? "ring-2 ring-purple-400" : ""}`}
                      data-testid="button-scene-transition"
                    >
                      {isDirectorsNoteAILoading ? (
                        <>
                          <svg
                            className="w-4 h-4 animate-spin"
                            viewBox="0 0 24 24"
                            fill="none"
                          >
                            <circle
                              className="opacity-25"
                              cx="12"
                              cy="12"
                              r="10"
                              stroke="currentColor"
                              strokeWidth="4"
                            />
                            <path
                              className="opacity-75"
                              fill="currentColor"
                              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                            />
                          </svg>
                          AI...
                        </>
                      ) : (
                        <>
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="w-4 h-4"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path d="M5 12h14M12 5l7 7-7 7" />
                          </svg>
                          {t("callnask:director.sceneTransitionBtn")}
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className={`w-3 h-3 transition-transform ${showAIRecommendOptions ? "" : "rotate-180"}`}
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path d="M6 9l6 6 6-6" />
                          </svg>
                        </>
                      )}
                    </button>

                    {/* AI 추천 옵션 드롭다운 (위로 펼쳐짐) */}
                    {showAIRecommendOptions && !isDirectorsNoteAILoading && (
                      <>
                        {/* Outside Click 핸들러 */}
                        <div
                          className="fixed inset-0 z-40"
                          onClick={() => setShowAIRecommendOptions(false)}
                        />
                        <div className="absolute left-1/2 -translate-x-1/2 w-[70vw] sm:w-[280px] bottom-full mb-2 bg-gradient-to-b from-slate-800 to-slate-900 border border-purple-500/50 rounded-lg shadow-xl shadow-purple-500/10 z-50 overflow-hidden">
                          <div className="px-3 py-2 bg-gradient-to-r from-purple-600/20 to-blue-600/20 border-b border-purple-500/30">
                            <span className="text-xs font-medium text-purple-300">
                              {t("callnask:director.selectDevelopment")}
                            </span>
                          </div>
                          <div className="p-2 space-y-1 max-h-[320px] overflow-y-auto">
                            {/* 🎬 V540: 8종 전개 방식 */}
                            {/* 1. 장면 심화 */}
                            <button
                              onClick={() => {
                                setSelectedDevelopmentMode("deepen");
                                handleDirectorsNoteAIRecommend("deepen");
                                setShowAIRecommendOptions(false);
                              }}
                              className={`w-full px-3 py-2 rounded-lg text-left transition-all ${
                                selectedDevelopmentMode === "deepen"
                                  ? "bg-cyan-600/30 border border-cyan-500 text-cyan-300"
                                  : "bg-slate-800/50 border border-transparent text-slate-300 hover:bg-slate-700/50 hover:border-slate-600"
                              }`}
                              data-testid="button-mode-deepen"
                            >
                              <div className="flex items-center gap-2">
                                <div className={`w-5 h-5 rounded-full flex items-center justify-center ${selectedDevelopmentMode === "deepen" ? "bg-cyan-500" : "bg-slate-700"}`}>
                                  <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M12 3v18M3 12h18" />
                                  </svg>
                                </div>
                                <div>
                                  <span className="text-xs font-medium">{t('callnask:developmentModes.deepen')}</span>
                                  <p className="text-[9px] text-slate-500">{t('callnask:developmentModes.deepenDesc')}</p>
                                </div>
                              </div>
                            </button>
                            {/* 2. 상황 진전 */}
                            <button
                              onClick={() => {
                                setSelectedDevelopmentMode("progress");
                                handleDirectorsNoteAIRecommend("progress");
                                setShowAIRecommendOptions(false);
                              }}
                              className={`w-full px-3 py-2 rounded-lg text-left transition-all ${
                                selectedDevelopmentMode === "progress"
                                  ? "bg-green-600/30 border border-green-500 text-green-300"
                                  : "bg-slate-800/50 border border-transparent text-slate-300 hover:bg-slate-700/50 hover:border-slate-600"
                              }`}
                              data-testid="button-mode-progress"
                            >
                              <div className="flex items-center gap-2">
                                <div className={`w-5 h-5 rounded-full flex items-center justify-center ${selectedDevelopmentMode === "progress" ? "bg-green-500" : "bg-slate-700"}`}>
                                  <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M5 12h14M12 5l7 7-7 7" />
                                  </svg>
                                </div>
                                <div>
                                  <span className="text-xs font-medium">{t('callnask:developmentModes.progress')}</span>
                                  <p className="text-[9px] text-slate-500">{t('callnask:developmentModes.progressDesc')}</p>
                                </div>
                              </div>
                            </button>
                            {/* 3. 장소 이동 */}
                            <button
                              onClick={() => {
                                setSelectedDevelopmentMode("relocate");
                                handleDirectorsNoteAIRecommend("relocate");
                                setShowAIRecommendOptions(false);
                              }}
                              className={`w-full px-3 py-2 rounded-lg text-left transition-all ${
                                selectedDevelopmentMode === "relocate"
                                  ? "bg-purple-600/30 border border-purple-500 text-purple-300"
                                  : "bg-slate-800/50 border border-transparent text-slate-300 hover:bg-slate-700/50 hover:border-slate-600"
                              }`}
                              data-testid="button-mode-relocate"
                            >
                              <div className="flex items-center gap-2">
                                <div className={`w-5 h-5 rounded-full flex items-center justify-center ${selectedDevelopmentMode === "relocate" ? "bg-purple-500" : "bg-slate-700"}`}>
                                  <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                                    <circle cx="12" cy="10" r="3" />
                                  </svg>
                                </div>
                                <div>
                                  <span className="text-xs font-medium">{t('callnask:developmentModes.relocate')}</span>
                                  <p className="text-[9px] text-slate-500">{t('callnask:developmentModes.relocateDesc')}</p>
                                </div>
                              </div>
                            </button>
                            {/* 4. 시간 경과 */}
                            <button
                              onClick={() => {
                                setSelectedDevelopmentMode("timeskip");
                                handleDirectorsNoteAIRecommend("timeskip");
                                setShowAIRecommendOptions(false);
                              }}
                              className={`w-full px-3 py-2 rounded-lg text-left transition-all ${
                                selectedDevelopmentMode === "timeskip"
                                  ? "bg-blue-600/30 border border-blue-500 text-blue-300"
                                  : "bg-slate-800/50 border border-transparent text-slate-300 hover:bg-slate-700/50 hover:border-slate-600"
                              }`}
                              data-testid="button-mode-timeskip"
                            >
                              <div className="flex items-center gap-2">
                                <div className={`w-5 h-5 rounded-full flex items-center justify-center ${selectedDevelopmentMode === "timeskip" ? "bg-blue-500" : "bg-slate-700"}`}>
                                  <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <circle cx="12" cy="12" r="10" />
                                    <polyline points="12 6 12 12 16 14" />
                                  </svg>
                                </div>
                                <div>
                                  <span className="text-xs font-medium">{t('callnask:developmentModes.timeskip')}</span>
                                  <p className="text-[9px] text-slate-500">{t('callnask:developmentModes.timeskipDesc')}</p>
                                </div>
                              </div>
                            </button>
                            {/* 5. 사건 발생 */}
                            <button
                              onClick={() => {
                                setSelectedDevelopmentMode("event");
                                handleDirectorsNoteAIRecommend("event");
                                setShowAIRecommendOptions(false);
                              }}
                              className={`w-full px-3 py-2 rounded-lg text-left transition-all ${
                                selectedDevelopmentMode === "event"
                                  ? "bg-red-600/30 border border-red-500 text-red-300"
                                  : "bg-slate-800/50 border border-transparent text-slate-300 hover:bg-slate-700/50 hover:border-slate-600"
                              }`}
                              data-testid="button-mode-event"
                            >
                              <div className="flex items-center gap-2">
                                <div className={`w-5 h-5 rounded-full flex items-center justify-center ${selectedDevelopmentMode === "event" ? "bg-red-500" : "bg-slate-700"}`}>
                                  <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                                  </svg>
                                </div>
                                <div>
                                  <span className="text-xs font-medium">{t('callnask:developmentModes.event')}</span>
                                  <p className="text-[9px] text-slate-500">{t('callnask:developmentModes.eventDesc')}</p>
                                </div>
                              </div>
                            </button>
                            {/* 6. 시점 변경 */}
                            <button
                              onClick={() => {
                                setSelectedDevelopmentMode("perspective");
                                handleDirectorsNoteAIRecommend("perspective");
                                setShowAIRecommendOptions(false);
                              }}
                              className={`w-full px-3 py-2 rounded-lg text-left transition-all ${
                                selectedDevelopmentMode === "perspective"
                                  ? "bg-amber-600/30 border border-amber-500 text-amber-300"
                                  : "bg-slate-800/50 border border-transparent text-slate-300 hover:bg-slate-700/50 hover:border-slate-600"
                              }`}
                              data-testid="button-mode-perspective"
                            >
                              <div className="flex items-center gap-2">
                                <div className={`w-5 h-5 rounded-full flex items-center justify-center ${selectedDevelopmentMode === "perspective" ? "bg-amber-500" : "bg-slate-700"}`}>
                                  <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <circle cx="12" cy="12" r="3" />
                                    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z" />
                                  </svg>
                                </div>
                                <div>
                                  <span className="text-xs font-medium">{t('callnask:developmentModes.perspective')}</span>
                                  <p className="text-[9px] text-slate-500">{t('callnask:developmentModes.perspectiveDesc')}</p>
                                </div>
                              </div>
                            </button>
                            {/* 7. 장면 종결 */}
                            <button
                              onClick={() => {
                                setSelectedDevelopmentMode("conclude");
                                handleDirectorsNoteAIRecommend("conclude");
                                setShowAIRecommendOptions(false);
                              }}
                              className={`w-full px-3 py-2 rounded-lg text-left transition-all ${
                                selectedDevelopmentMode === "conclude"
                                  ? "bg-slate-500/30 border border-slate-400 text-slate-300"
                                  : "bg-slate-800/50 border border-transparent text-slate-300 hover:bg-slate-700/50 hover:border-slate-600"
                              }`}
                              data-testid="button-mode-conclude"
                            >
                              <div className="flex items-center gap-2">
                                <div className={`w-5 h-5 rounded-full flex items-center justify-center ${selectedDevelopmentMode === "conclude" ? "bg-slate-500" : "bg-slate-700"}`}>
                                  <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M18 6L6 18M6 6l12 12" />
                                  </svg>
                                </div>
                                <div>
                                  <span className="text-xs font-medium">{t('callnask:developmentModes.conclude')}</span>
                                  <p className="text-[9px] text-slate-500">{t('callnask:developmentModes.concludeDesc')}</p>
                                </div>
                              </div>
                            </button>
                            {/* 8. 전체 완결 */}
                            <button
                              onClick={() => {
                                setSelectedDevelopmentMode("finale");
                                handleDirectorsNoteAIRecommend("finale");
                                setShowAIRecommendOptions(false);
                              }}
                              className={`w-full px-3 py-2 rounded-lg text-left transition-all ${
                                selectedDevelopmentMode === "finale"
                                  ? "bg-rose-600/30 border border-rose-500 text-rose-300"
                                  : "bg-slate-800/50 border border-transparent text-slate-300 hover:bg-slate-700/50 hover:border-slate-600"
                              }`}
                              data-testid="button-mode-finale"
                            >
                              <div className="flex items-center gap-2">
                                <div className={`w-5 h-5 rounded-full flex items-center justify-center ${selectedDevelopmentMode === "finale" ? "bg-rose-500" : "bg-slate-700"}`}>
                                  <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M12 2L2 7l10 5 10-5-10-5z" />
                                    <path d="M2 17l10 5 10-5" />
                                    <path d="M2 12l10 5 10-5" />
                                  </svg>
                                </div>
                                <div>
                                  <span className="text-xs font-medium">{t('callnask:developmentModes.finale')}</span>
                                  <p className="text-[9px] text-slate-500">{t('callnask:developmentModes.finaleDesc')}</p>
                                </div>
                              </div>
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  {/* 3. 씬 생성 버튼 - 핵심상황+세계관+플롯 모두 입력 시에만 활성화 */}
                  <button
                    onClick={handleDirectorsNoteSubmit}
                    disabled={
                      sendMessageMutation.isPending ||
                      isWaitingForResponse ||
                      !directorsNoteFields.coreSituation.trim() ||
                      !directorsNoteFields.worldview.trim() ||
                      !directorsNoteFields.plot.trim()
                    }
                    className={`flex-1 py-3 ${
                      directorsNoteFields.coreSituation.trim() &&
                      directorsNoteFields.worldview.trim() &&
                      directorsNoteFields.plot.trim()
                        ? "bg-gradient-to-r from-purple-600 to-fuchsia-500 hover:from-purple-500 hover:to-fuchsia-400"
                        : "bg-slate-700"
                    } disabled:from-slate-700 disabled:to-slate-700 disabled:opacity-60 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 text-sm`}
                    data-testid="button-directors-submit"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="w-4 h-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <polygon points="5 3 19 12 5 21 5 3" />
                    </svg>
                    {directorsNoteMode === "edit"
                      ? t("callnask:directorNote.transition")
                      : t("callnask:director.sceneGenerate")}
                  </button>
                </div>
              </DrawerContent>
            </Drawer>
          </div>
        </div>

        {/* 🎯 Step 208-DRAWER: Reply 모드 - 데스크톱 전용 Drawer (모바일은 인라인 사용) */}
        {/* 데스크톱에서는 Drawer가 키보드 문제 없이 잘 작동함 */}
        <div className="hidden sm:block">
          <Drawer
            open={!!replyToMessage}
            onOpenChange={(open) => !open && setReplyToMessage(null)}
          >
            <DrawerContent className="bg-slate-900 border-slate-700 max-h-[85vh]">
              {replyToMessage && (
                <div className="flex flex-col h-full">
                  {/* 대상 메시지 버블 */}
                  <div className="px-4 py-3 overflow-y-auto flex-1">
                    <div
                      className="rounded-2xl px-4 py-3 border-2 text-slate-100"
                      style={{
                        backgroundColor: `${replyToMessage.themeColor ?? "#06b6d4"}15`,
                        borderColor: replyToMessage.themeColor ?? "#06b6d4",
                      }}
                    >
                      <div
                        className="flex items-center gap-2 mb-2 pb-2 border-b"
                        style={{
                          borderColor: `${replyToMessage.themeColor ?? "#06b6d4"}30`,
                        }}
                      >
                        <span
                          className="font-bold text-sm"
                          style={{
                            color: replyToMessage.themeColor ?? "#06b6d4",
                          }}
                        >
                          {replyToMessage.agentName}
                        </span>
                        <span className="text-xs text-slate-500">
                          {countryConfig.languageCode === "ko"
                            ? "에게 질문하기"
                            : "Ask a question"}
                        </span>
                      </div>
                      <div className="text-sm leading-relaxed text-slate-200 whitespace-pre-wrap max-h-[25vh] overflow-y-auto">
                        {replyToMessage.fullContent}
                      </div>
                    </div>
                  </div>

                  {/* 입력 영역 - 데스크톱 Drawer용 textarea */}
                  <div
                    className="flex-shrink-0 border-t border-slate-700 p-3 bg-slate-900"
                    style={{
                      paddingBottom:
                        "calc(0.75rem + env(safe-area-inset-bottom, 0px))",
                    }}
                  >
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (
                          messageInput.trim() &&
                          !sendMessageMutation.isPending &&
                          !isWaitingForResponse
                        ) {
                          const replyToData = {
                            messageId: replyToMessage.id,
                            agentName: replyToMessage.agentName,
                            agentId: replyToMessage.agentId,
                            content: replyToMessage.content,
                          };
                          submitQuestion(
                            messageInput.trim(),
                            false,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            replyToData,
                          );
                          setReplyToMessage(null);
                        }
                      }}
                      className="flex gap-2 items-end"
                    >
                      <div className="flex-1 min-w-0">
                        <textarea
                          ref={
                            mainInputRef as unknown as React.RefObject<HTMLTextAreaElement>
                          }
                          value={messageInput}
                          onChange={(e) => {
                            setMessageInput(e.target.value);
                            // 동적 높이 조절 (최대 5행)
                            const textarea = e.target;
                            textarea.style.height = "auto";
                            const lineHeight = 20;
                            const maxRows = 5;
                            const maxHeight = lineHeight * maxRows;
                            textarea.style.height = `${Math.min(textarea.scrollHeight, maxHeight)}px`;
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              if (
                                messageInput.trim() &&
                                !sendMessageMutation.isPending &&
                                !isWaitingForResponse
                              ) {
                                const replyToData = {
                                  messageId: replyToMessage.id,
                                  agentName: replyToMessage.agentName,
                                  agentId: replyToMessage.agentId,
                                  content: replyToMessage.content,
                                };
                                submitQuestion(
                                  messageInput.trim(),
                                  false,
                                  undefined,
                                  undefined,
                                  undefined,
                                  undefined,
                                  replyToData,
                                );
                                setReplyToMessage(null);
                              }
                            }
                          }}
                          placeholder={
                            countryConfig.languageCode === "ko"
                              ? "질문을 입력하세요..."
                              : "Type your question..."
                          }
                          disabled={
                            sendMessageMutation.isPending ||
                            isWaitingForResponse
                          }
                          rows={1}
                          className="w-full min-h-[44px] max-h-[100px] py-2.5 px-3 text-base bg-slate-800 border border-slate-700 rounded-md text-white placeholder:text-slate-500 resize-none focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
                          style={{
                            lineHeight: "20px",
                            whiteSpace: "pre-wrap",
                            wordWrap: "break-word",
                            overflowWrap: "break-word",
                            wordBreak: "break-word",
                            overflowY: "auto",
                          }}
                          data-testid="input-drawer-reply"
                        />
                      </div>
                      <Button
                        type="submit"
                        disabled={
                          !messageInput.trim() ||
                          sendMessageMutation.isPending ||
                          isWaitingForResponse
                        }
                        className="h-11 px-6 bg-cyan-600 hover:bg-cyan-500 flex-shrink-0"
                        data-testid="button-submit-drawer-reply"
                      >
                        {sendMessageMutation.isPending ||
                        isWaitingForResponse ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <Send className="w-5 h-5" />
                        )}
                      </Button>
                    </form>
                  </div>
                </div>
              )}
            </DrawerContent>
          </Drawer>
        </div>

        {/* 관점 관리 모달 */}
        <Dialog open={showManageModal} onOpenChange={setShowManageModal}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>관점 관리</DialogTitle>
            </DialogHeader>

            <Tabs
              value={activeTab}
              onValueChange={(v) =>
                setActiveTab(v as "your-views" | "create-view")
              }
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="your-views" data-testid="tab-your-views">
                  Your Views
                </TabsTrigger>
                <TabsTrigger value="create-view" data-testid="tab-create-view">
                  Create View
                </TabsTrigger>
              </TabsList>

              <TabsContent value="your-views" className="space-y-4 mt-4">
                {agents.length === 0 ? (
                  <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                    <p>아직 생성된 관점이 없습니다.</p>
                    <p className="text-sm mt-2">
                      Create View 탭에서 새로운 관점을 만들어보세요.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {agents.map((agent) => (
                      <button
                        key={agent.id}
                        onClick={() => handleSelectAgent(agent.id)}
                        className={`p-4 rounded-lg border transition-all ${
                          selectedAgentId === agent.id
                            ? "border-blue-500 bg-blue-50 dark:bg-blue-950"
                            : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
                        }`}
                        data-testid={`agent-card-${agent.id}`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className="w-12 h-12 rounded-full flex items-center justify-center text-2xl flex-shrink-0"
                            style={{ backgroundColor: agent.backgroundColor }}
                          >
                            <span>{agent.icon || "🤖"}</span>
                          </div>
                          <div className="flex-1 text-left min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className="font-medium text-gray-900 dark:text-white truncate">
                                {agent.name}
                              </h3>
                              {selectedAgentId === agent.id && (
                                <Check className="h-4 w-4 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                              )}
                            </div>
                            {agent.description && (
                              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 line-clamp-2">
                                {agent.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="create-view" className="space-y-4 mt-4">
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 block">
                      NODE 이름 입력
                    </label>
                    <Input
                      value={createViewInput}
                      onChange={(e) => setCreateViewInput(e.target.value)}
                      placeholder="어떤 NODE를 소환할까요? (예: 이재명, 트럼프, 애플, 양자역학)"
                      data-testid="input-create-view"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleCreateView();
                        }
                      }}
                    />
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                      역사적 인물, 정치인, 과학자, 기업, 개념 등 다양한 NODE를
                      소환할 수 있습니다.
                    </p>
                  </div>

                  <Button
                    onClick={handleCreateView}
                    disabled={
                      !createViewInput.trim() ||
                      disambiguateMutation.isPending ||
                      confirmCharacterMutation.isPending
                    }
                    className="w-full"
                    data-testid="button-create-view"
                  >
                    {disambiguateMutation.isPending ||
                    confirmCharacterMutation.isPending ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        생성 중...
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4 mr-2" />
                        NODE 소환
                      </>
                    )}
                  </Button>
                </div>
              </TabsContent>
            </Tabs>
          </DialogContent>
        </Dialog>

        {/* 🆕 후보 선택 다이얼로그 */}
        <Dialog
          open={showCandidatesDialog}
          onOpenChange={setShowCandidatesDialog}
        >
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>NODE 선택</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 mt-4">
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {candidatesList.length}개의 NODE를 찾았습니다. 소환할 NODE를
                선택하세요:
              </p>
              {candidatesList.map((candidate, idx) => (
                <Card
                  key={idx}
                  className="cursor-pointer hover:border-blue-500 transition-all"
                  onClick={() => {
                    setShowCandidatesDialog(false);
                    confirmCharacterMutation.mutate(candidate);
                  }}
                  data-testid={`card-candidate-${idx}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="font-semibold text-lg text-gray-900 dark:text-white">
                          {candidate.fullName}
                        </h3>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                          {candidate.primaryDescriptor}
                        </p>
                      </div>
                      <Badge variant="secondary" className="ml-2">
                        인지도 {candidate.notability}/10
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            <div className="mt-4 space-y-3">
              {/* 안내 메시지 */}
              <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                <p className="text-sm text-blue-900 dark:text-blue-100">
                  💡{" "}
                  <span className="font-semibold">
                    다른 동명이인을 찾으시나요?
                  </span>
                </p>
                <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                  직업, 소속, 활동 시기 등 추가 정보를 입력하면 더 정확한 결과를
                  얻을 수 있습니다.
                </p>
              </div>

              {/* 버튼 */}
              <div className="flex gap-2 justify-end">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowCandidatesDialog(false);
                    pendingQuestionRef.current = null;
                  }}
                  data-testid="button-cancel-selection"
                >
                  취소
                </Button>
                <Button
                  variant="default"
                  onClick={() => {
                    setShowCandidatesDialog(false);
                    setShowManageModal(true);
                    setActiveTab("create-view");
                    setShowDetailedSearch(true);

                    // 캐릭터 이름 자동 입력: pendingQuestion 또는 candidatesList에서 가져오기
                    const characterName =
                      pendingQuestionRef.current?.characterName ||
                      candidatesList[0]?.fullName ||
                      "";
                    setCreateViewInput(characterName);
                  }}
                  data-testid="button-detailed-search"
                >
                  🔍 다른 동명이인 검색
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* 🚫 DISABLED: Prediction Modal (배팅 기능 제외) */}
        {/* 🚫 DISABLED: Prediction History Modal (배팅 기능 제외) */}

        {/* 🔮 Unified Stock Prediction Modal - Palantir and other stocks */}
        {palantirRoundData && (
          <UnifiedStockPredictionModal
            isOpen={isPalantirPredictionModalOpen}
            onClose={() => setIsPalantirPredictionModalOpen(false)}
            ticker="PLTR"
            companyName="Palantir"
            roundId={palantirRoundData.id}
            currentPrice={palantirRoundData.currentPrice}
            priceChangePercent={palantirRoundData.priceChangePercent}
            targetDate={palantirRoundData.targetDate}
            targetPriceCondition={palantirRoundData.targetPriceCondition}
            ghostUserId={ghostWallet.userId || undefined}
          />
        )}

        {/* 📈 Unified Stock Prediction Modal - General stocks */}
        {stockQuoteData && (
          <UnifiedStockPredictionModal
            isOpen={isStockPredictionModalOpen}
            onClose={() => setIsStockPredictionModalOpen(false)}
            ticker={stockQuoteData.ticker}
            companyName={stockQuoteData.companyName}
            currentPrice={stockQuoteData.currentPrice}
            priceChangePercent={stockQuoteData.changePercent}
            ghostUserId={ghostWallet.userId || undefined}
          />
        )}

        {/* 🎬 V160.4 + V520.21: 저장 확인 다이얼로그 - UI 개선 */}
        <AlertDialog
          open={showSaveConfirmDialog}
          onOpenChange={setShowSaveConfirmDialog}
        >
          <AlertDialogContent
            className="border-slate-700 max-w-sm rounded-xl"
            style={{ backgroundColor: "#121826" }}
          >
            <AlertDialogHeader>
              <AlertDialogTitle className="text-white flex items-center gap-2">
                <Save className="w-5 h-5 text-amber-400" />
                {t("callnask:dialog.saveChanges")}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-slate-400">
                {t("callnask:dialog.unsavedChangesDesc")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="flex flex-row justify-end gap-2">
              <AlertDialogCancel
                className="bg-transparent border-slate-700 text-slate-500 hover:bg-slate-800/50 hover:text-slate-400"
                onClick={() => setShowSaveConfirmDialog(false)}
              >
                {t("callnask:dialog.cancel")}
              </AlertDialogCancel>
              <Button
                variant="outline"
                className="border-red-500/50 bg-transparent hover:bg-red-500/10"
                style={{ color: "#EF4444" }}
                onClick={() => {
                  setShowSaveConfirmDialog(false);
                  setHasUnsavedChanges(false);
                  lastSavedContentCountRef.current = 0;
                  handleGoHome({ preserveGenre: true });
                }}
              >
                {t("callnask:dialog.discardChanges")}
              </Button>
              <Button
                className="text-white hover:opacity-90"
                style={{ backgroundColor: "#22C55E" }}
                onClick={() => {
                  handleManualSave();
                  setShowSaveConfirmDialog(false);
                  handleGoHome({ preserveGenre: true });
                }}
              >
                <Save className="w-4 h-4 mr-2" />
                {t("callnask:dialog.saveAndMove")}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* V557: 저작권/초상권 경고 다이얼로그 */}
        <AlertDialog open={showCopyrightWarning} onOpenChange={setShowCopyrightWarning}>
          <AlertDialogContent className="bg-slate-800 border-slate-700 max-w-md">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-amber-400 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                {t('callnask:title.copyrightWarningTitle')}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-slate-300 text-sm leading-relaxed">
                {t('callnask:title.copyrightWarningMessage')}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="flex flex-row justify-end gap-3 mt-4">
              <AlertDialogCancel
                onClick={() => {
                  setPendingTitleSave(null);
                }}
                className="flex-1 bg-slate-700 text-slate-300 hover:bg-slate-600 border-0"
              >
                {t('callnask:title.copyrightCancel')}
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (pendingTitleSave) {
                    const newTitle = pendingTitleSave.newTitle;
                    const targetFanficId = pendingTitleSave.fanficId;
                    
                    // V557: 현재 편집 중인 팬픽이면 React 상태도 업데이트
                    if (targetFanficId === editingFanficId) {
                      setScenarioFields(prev => ({ ...prev, title: newTitle }));
                    }
                    
                    if (targetFanficId && targetFanficId !== '') {
                      const updated = savedFanficsList.map((f) =>
                        f.id === targetFanficId ? {
                          ...f,
                          title: newTitle,
                          scenarioFields: { ...f.scenarioFields, title: newTitle }
                        } : f
                      );
                      setSavedFanficsList(updated);
                      localStorage.setItem(FANFIC_STORAGE_KEY, JSON.stringify(updated));
                    }
                    
                    toast({
                      title: t('callnask:title.titleSaved'),
                      duration: 2000,
                    });
                  }
                  setPendingTitleSave(null);
                }}
                className="flex-1 bg-amber-600 text-white hover:bg-amber-500"
              >
                {t('callnask:title.copyrightConfirm')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* 🛡️ V537: 익명화 애니메이션 모달 */}
        <AnonymizationAnimation
          isOpen={showAnonymizationAnimation}
          onComplete={() => setShowAnonymizationAnimation(false)}
          characters={anonymizationCharacters}
          onAnimationComplete={handleAnonymizationComplete}
        />

        {/* 🛡️ V541: SafeShare 모달 */}
        <SafeShareModal
          isOpen={isSafeShareModalOpen || safeShareFanfic !== null || pendingShareData !== null}
          onClose={() => {
            setIsSafeShareModalOpen(false);
            setSafeShareFanfic(null);
            setPendingShareData(null);
            setAnonymizationCharacters([]);
          }}
          onConfirmShare={async () => {
            // V541: safeShareFanfic 또는 pendingShareData 처리
            if (safeShareFanfic) {
              return await handleCreateShare(safeShareFanfic);
            } else if (pendingShareData) {
              // pendingShareData가 있으면 executeShare 호출
              const result = await executeShare(
                pendingShareData.anonymizedMessages,
                pendingShareData.storyTemplate,
                pendingShareData.characterMetadata,
                pendingShareData.fanficIdForShare,
              );
              return result;
            }
            return null;
          }}
          characters={safeShareFanfic?.scenarioFields?.characterMetadata || anonymizationCharacters || []}
          shareId={safeShareFanfic?.shareId || null}
          fanfic={safeShareFanfic}
        />

        {/* 🎬 V160.3: 팬픽 보관함 Bottom Sheet - max-height 66vh, slide-up 애니메이션 */}
        <Drawer open={showFanficLibrary} onOpenChange={setShowFanficLibrary}>
          <DrawerContent
            className="bg-slate-900 border-slate-700 pb-safe flex flex-col animate-in slide-in-from-bottom duration-300"
            style={{ maxHeight: "66vh" }}
          >
            <DrawerHeader className="text-left pb-2 flex-shrink-0 border-b border-slate-800 relative">
              <DrawerClose asChild>
                <button
                  className="absolute right-4 top-3 p-1 text-slate-400 hover:text-white transition-colors rounded-lg hover:bg-slate-700/50"
                  data-testid="button-close-archive-header"
                >
                  <X className="w-5 h-5" />
                </button>
              </DrawerClose>
              <DrawerTitle className="text-lg font-bold text-white flex items-center gap-2">
                <Heart className="w-5 h-5 text-pink-400" />
                {t("callnask:dialog.myArchive")}
                {savedFanficsList.length > 0 && (
                  <span className="text-sm font-normal text-slate-400">
                    ({savedFanficsList.length}
                    {t("callnask:dialog.items")})
                  </span>
                )}
              </DrawerTitle>
              <p className="text-xs text-slate-500 mt-1">
                {t("callnask:archiveModal.tapToLoad")}
              </p>
            </DrawerHeader>

            <div className="flex-1 px-4 overflow-y-auto min-h-0 space-y-3">
              {savedFanficsList.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-slate-500">
                  <Heart className="w-12 h-12 mb-4 opacity-50" />
                  <p className="font-medium">
                    {t("callnask:archiveModal.emptyTitle")}
                  </p>
                  <p className="text-xs mt-2 text-center">
                    {t("callnask:archiveModal.emptyDesc")}
                  </p>
                </div>
              ) : (
                savedFanficsList.map((fanfic) => {
                  const isCurrentlyEditing = editingFanficId === fanfic.id;
                  const isPublic = fanfic.shareId && fanfic.isPublic !== false;

                  // V536: 동적 장르 조합 로직 - 선택된 트로프들을 합쳐서 표시
                  const TROPE_KEYS = [
                    "regression",
                    "possession",
                    "reincarnation",
                    "time_slip",
                    "isekai",
                    "superpower",
                    "overpowered",
                    "disguise",
                    "terminal",
                    "amnesia",
                    "prophecy",
                    "alpha_omega",
                    "guideverse",
                    "nameverse",
                    "love_triangle",
                    "fake_dating",
                    "contract",
                    "office",
                    "school",
                    "fantasy",
                    "entertainment",
                  ] as const;
                  const selectedTropes: string[] = [];

                  // V536.1: fanficOptions 안전 파싱 (문자열인 경우 JSON.parse)
                  let opts: Record<string, any> | undefined;
                  try {
                    if (typeof fanfic.fanficOptions === "string") {
                      opts = JSON.parse(fanfic.fanficOptions);
                    } else {
                      opts = fanfic.fanficOptions as
                        | Record<string, any>
                        | undefined;
                    }
                  } catch {
                    opts = undefined;
                  }

                  if (opts) {
                    // V536.2: 모든 소스에서 트로프 추출 후 중복 제거
                    const hooks = Array.isArray(opts.hook)
                      ? opts.hook
                      : opts.hook
                        ? [opts.hook]
                        : [];
                    const tropes = Array.isArray(opts.trope)
                      ? opts.trope
                      : opts.trope
                        ? [opts.trope]
                        : [];
                    const plots = Array.isArray(opts.plot)
                      ? opts.plot
                      : opts.plot
                        ? [opts.plot]
                        : [];

                    // 모든 소스에서 유효한 트로프만 수집
                    [...hooks, ...tropes, ...plots].forEach((item: string) => {
                      if (
                        TROPE_KEYS.includes(item as any) &&
                        !selectedTropes.includes(item)
                      ) {
                        selectedTropes.push(item);
                      }
                    });
                  }

                  // 트로프를 번역된 이름으로 변환하여 조합
                  const combinedGenre =
                    selectedTropes.length > 0
                      ? selectedTropes
                          .map((tr) => t(`callnask:trope.${tr}`, tr))
                          .join(" · ")
                      : t("callnask:archive.other");

                  // V536: 파일 크기 계산 (JSON 문자열 기준 추정)
                  const estimatedSize = JSON.stringify(fanfic).length;
                  const fileSizeStr =
                    estimatedSize < 1024
                      ? `${estimatedSize} B`
                      : estimatedSize < 1024 * 1024
                        ? `${(estimatedSize / 1024).toFixed(1)} KB`
                        : `${(estimatedSize / (1024 * 1024)).toFixed(1)} MB`;

                  // V536: 최종 수정일 (updatedAt 또는 createdAt)
                  const lastModified = fanfic.updatedAt || fanfic.createdAt;
                  const lastModifiedStr = lastModified
                    ? new Date(lastModified).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })
                    : "";

                  return (
                    <div
                      key={fanfic.id}
                      className={`relative border-2 rounded-xl p-4 transition-all cursor-pointer group select-none touch-manipulation ${
                        isCurrentlyEditing
                          ? "bg-emerald-900/40 border-emerald-500 ring-2 ring-emerald-400/50 shadow-lg shadow-emerald-500/20 hover:bg-emerald-900/50"
                          : "bg-slate-800/60 border-slate-700 hover:bg-slate-800 hover:border-pink-700/50"
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        console.log("[📂 VAULT CARD] Click detected:", fanfic.id, fanfic.title);
                        if (fanfic.isBlocked) {
                          setBlockedFanficModal({ open: true, fanfic });
                          setAppealText("");
                        } else {
                          handleLoadFanfic(fanfic);
                        }
                      }}
                      onTouchEnd={(e) => {
                        e.stopPropagation();
                        console.log("[📂 VAULT CARD] Touch detected:", fanfic.id, fanfic.title);
                        if (fanfic.isBlocked) {
                          setBlockedFanficModal({ open: true, fanfic });
                          setAppealText("");
                        } else {
                          handleLoadFanfic(fanfic);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          if (fanfic.isBlocked) {
                            setBlockedFanficModal({ open: true, fanfic });
                            setAppealText("");
                          } else {
                            handleLoadFanfic(fanfic);
                          }
                        }
                      }}
                      data-testid={`fanfic-card-${fanfic.id}`}
                    >
                      {/* V536: 수직 레이아웃 리뉴얼 */}
                      <div className="flex flex-col gap-2">
                        {/* 1. 제목 + 차단/편집중 뱃지 */}
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-medium text-white text-base leading-tight flex items-center gap-1.5 pointer-events-auto">
                            <span>{fanfic.title}</span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                const newTitle = prompt(
                                  t("callnask:title.editTitlePrompt") || "새 제목을 입력하세요:",
                                  fanfic.title
                                );
                                if (newTitle && newTitle.trim() && newTitle !== fanfic.title) {
                                  setPendingTitleSave({
                                    fanficId: fanfic.id,
                                    newTitle: newTitle.trim()
                                  });
                                  setShowCopyrightWarning(true);
                                }
                              }}
                              className="p-1 text-slate-400 hover:text-cyan-400 transition-colors"
                              title={t("callnask:title.editTitle") || "제목 편집"}
                              data-testid={`edit-title-${fanfic.id}`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </h4>
                          {fanfic.isBlocked && (
                            <Badge className="bg-red-600 text-white text-[10px] px-1.5 py-0.5 flex-shrink-0">
                              {t("callnask:archive.blocked")}
                            </Badge>
                          )}
                          {isCurrentlyEditing && (
                            <Badge className="bg-emerald-600 text-white text-[10px] px-1.5 py-0.5 flex-shrink-0">
                              {t("callnask:archive.editing")}
                            </Badge>
                          )}
                          {fanfic.scenarioFields?.isAdult && (
                            <Badge className="bg-red-600/80 text-white text-[10px] px-1.5 py-0.5 font-bold flex-shrink-0">
                              🔞 19+
                            </Badge>
                          )}
                        </div>

                        {/* 2. 등장인물 태그 (캡슐형) */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {fanfic.characters.map((char, i) => (
                            <Badge
                              key={i}
                              variant="outline"
                              className="text-xs border-cyan-700/50 text-cyan-400 px-2 py-0.5"
                            >
                              {char}
                            </Badge>
                          ))}
                        </div>

                        {/* 3. 조합형 장르 라인 */}
                        <p className="text-xs text-pink-400">
                          📚 {combinedGenre}
                        </p>

                        {/* 4. 파일 크기 + 수정일 + 뷰 + 좋아요 (i18n 라벨) */}
                        <div className="flex items-center gap-3 text-[11px] text-slate-500 flex-wrap">
                          <span>
                            💾 {t("callnask:archive.fileSize")}: {fileSizeStr}
                          </span>
                          {lastModifiedStr && (
                            <span>
                              📅 {t("callnask:archive.lastModified")}:{" "}
                              {lastModifiedStr}
                            </span>
                          )}
                          {/* V564: 뷰와 좋아요 정보 표시 */}
                          <span className="flex items-center gap-1">
                            <Eye className="w-3 h-3" />
                            {fanfic.viewCount || 0}
                          </span>
                          <span className="flex items-center gap-1">
                            <Heart className={`w-3 h-3 ${(fanfic.likeCount || 0) > 0 ? "fill-rose-400 text-rose-400" : "text-slate-500"}`} />
                            {fanfic.likeCount || 0}
                          </span>
                        </div>

                        {/* 5. 하단 액션 바 (공개토글 | URL복사 | 삭제) */}
                        <div
                          className="flex items-center gap-3 pt-3 mt-1 border-t border-slate-700/50 pointer-events-auto"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {/* 공개/비공개 토글 (V536.1: 모바일 터치 영역 36px 보장) */}
                          <div className="flex items-center gap-2 px-2 py-1.5 min-h-[36px] rounded-lg hover:bg-slate-700/30 transition-colors">
                            <span
                              className={`text-xs ${isPublic ? "text-cyan-400" : "text-slate-500"}`}
                            >
                              {isPublic
                                ? t("callnask:archive.public")
                                : t("callnask:archive.private")}
                            </span>
                            <Switch
                              checked={!!isPublic}
                              onCheckedChange={async (checked) => {
                                if (checked) {
                                  // V541: 공유 켤 때 항상 SafeShare 모달 열기 (법적 동의 필수)
                                  setSafeShareFanfic(fanfic);
                                  // V562: 불필요 - setSafeShareFanfic만으로 모달 열림
                                } else if (fanfic.shareId) {
                                  // 공유 끌 때만 바로 토글
                                  handleTogglePublic(
                                    fanfic.id,
                                    fanfic.shareId,
                                    checked,
                                  );
                                }
                              }}
                              className={`h-5 w-9 ${isPublic ? "data-[state=checked]:bg-cyan-500" : "bg-slate-600"}`}
                              data-testid={`switch-public-${fanfic.id}`}
                            />
                          </div>

                          {/* URL 복사 버튼 - 공개 상태일 때만 표시 */}
                          {isPublic && fanfic.shareId && (
                            <button
                              onClick={async (e) => {
                                e.stopPropagation();
                                const btn = e.currentTarget;
                                btn.classList.add('bg-cyan-500/30');
                                await handleCopyShareUrl(fanfic.shareId!);
                                setTimeout(() => btn.classList.remove('bg-cyan-500/30'), 300);
                              }}
                              className="flex items-center gap-1.5 px-3 py-2 text-xs text-cyan-400 hover:text-cyan-300 hover:bg-cyan-900/30 rounded-lg transition-all min-h-[36px] border border-cyan-500/50"
                              data-testid={`button-copy-url-${fanfic.id}`}
                            >
                              <Copy className="w-4 h-4" />
                              <span>{t("callnask:archive.copyUrl")}</span>
                            </button>
                          )}

                          {/* 삭제 버튼 */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteFanfic(fanfic.id, fanfic.title);
                            }}
                            className="flex items-center gap-1.5 px-3 py-2 text-xs text-slate-500 hover:text-red-400 hover:bg-red-900/30 rounded-lg transition-all ml-auto min-h-[36px]"
                            data-testid={`button-delete-fanfic-${fanfic.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                            <span>{t("callnask:archive.delete")}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </DrawerContent>
        </Drawer>

        {/* 🚨 V533: 차단 안내 및 소명 모달 */}
        <Dialog
          open={blockedFanficModal.open}
          onOpenChange={(open) =>
            !open && setBlockedFanficModal({ open: false, fanfic: null })
          }
        >
          <DialogContent className="bg-slate-900 border-slate-700 max-w-md">
            <DialogHeader>
              <DialogTitle className="text-red-400 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                {t("callnask:archive.blockedTitle")}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-slate-300 text-sm">
                {t("callnask:archive.blockedDescription")}
              </p>

              {blockedFanficModal.fanfic?.hasAppeal ? (
                <div className="bg-blue-900/30 border border-blue-700/50 rounded-lg p-3">
                  <p className="text-blue-300 text-sm">
                    {t("callnask:archive.appealSubmitted")}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-slate-400 text-xs">
                    {t("callnask:archive.appealGuide")}
                  </p>
                  <Textarea
                    value={appealText}
                    onChange={(e) => setAppealText(e.target.value)}
                    placeholder={t("callnask:archive.appealPlaceholder")}
                    className="bg-slate-800 border-slate-700 text-white min-h-[100px]"
                    data-testid="appeal-textarea"
                  />
                  <Button
                    onClick={async () => {
                      if (
                        !blockedFanficModal.fanfic?.reportId ||
                        appealText.trim().length < 10
                      )
                        return;
                      setIsSubmittingAppeal(true);
                      try {
                        const res = await fetch(
                          `/api/reports/${blockedFanficModal.fanfic.reportId}/appeal`,
                          {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ appeal: appealText.trim() }),
                          },
                        );
                        if (res.ok) {
                          toast({ title: t("callnask:archive.appealSuccess") });
                          // 로컬 상태 업데이트
                          const updatedFanfics = savedFanficsList.map((f) =>
                            f.id === blockedFanficModal.fanfic?.id
                              ? { ...f, hasAppeal: true }
                              : f,
                          );
                          localStorage.setItem(
                            FANFIC_STORAGE_KEY,
                            JSON.stringify(updatedFanfics),
                          );
                          setSavedFanficsList(updatedFanfics);
                          setBlockedFanficModal({ open: false, fanfic: null });
                        } else {
                          const data = await res.json();
                          toast({
                            title: t("callnask:archive.appealError"),
                            description: data.error,
                            variant: "destructive",
                          });
                        }
                      } catch (e) {
                        toast({
                          title: t("callnask:archive.appealError"),
                          variant: "destructive",
                        });
                      } finally {
                        setIsSubmittingAppeal(false);
                      }
                    }}
                    disabled={
                      isSubmittingAppeal || appealText.trim().length < 10
                    }
                    className="w-full bg-blue-600 hover:bg-blue-700"
                    data-testid="submit-appeal-button"
                  >
                    {isSubmittingAppeal
                      ? t("callnask:archive.submitting")
                      : t("callnask:archive.submitAppeal")}
                  </Button>
                </div>
              )}

              <Button
                variant="outline"
                onClick={() =>
                  setBlockedFanficModal({ open: false, fanfic: null })
                }
                className="w-full border-slate-600 text-slate-300"
                data-testid="close-blocked-modal"
              >
                {t("callnask:actions.close")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* 🎯 Step 206: 통합 고지 Bottom Sheet (모바일) */}
        <Drawer
          open={showDisclaimerSheet}
          onOpenChange={setShowDisclaimerSheet}
        >
          <DrawerContent className="bg-slate-900 border-slate-700 pb-safe">
            <DrawerHeader className="text-left">
              <DrawerTitle className="text-lg font-bold text-white flex items-center gap-2">
                <Info className="w-5 h-5 text-cyan-400" />
                {countryConfig.languageCode === "ko"
                  ? "중요 안내"
                  : "Important Notice"}
              </DrawerTitle>
            </DrawerHeader>
            <div className="px-4 pb-6 space-y-4">
              <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
                {countryConfig.languageCode === "ko" ? (
                  <>
                    <p className="flex gap-2">
                      <span className="text-cyan-400 font-bold">1.</span>이
                      대화는 AI가 생성하며, 일부 내용은 요약·추론·가정이 포함될
                      수 있습니다.
                    </p>
                    <p className="flex gap-2">
                      <span className="text-cyan-400 font-bold">2.</span>
                      제공되는 링크/출처가 있는 경우에도, 최종 판단 전 원문
                      확인을 권장합니다.
                    </p>
                    <p className="flex gap-2">
                      <span className="text-cyan-400 font-bold">3.</span>
                      루머(UNVERIFIED) 표시는 확인되지 않은 커뮤니티 반응을
                      다루며, 사실로 단정하지 않습니다.
                    </p>
                    <p className="flex gap-2">
                      <span className="text-cyan-400 font-bold">4.</span>
                      의료/법률/투자 등 고위험 의사결정은 전문가 상담이
                      필요합니다.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="flex gap-2">
                      <span className="text-cyan-400 font-bold">1.</span>
                      <span>
                        This chat is a{" "}
                        <strong className="text-white">
                          synthetic simulation
                        </strong>{" "}
                        of public perspectives. Responses are AI-generated and
                        do not represent factual quotes or the actual opinions
                        of any individual.
                      </span>
                    </p>
                    <p className="flex gap-2">
                      <span className="text-cyan-400 font-bold">2.</span>
                      <span>
                        Information is synthesized from{" "}
                        <strong className="text-white">public records</strong>.
                        Always independently verify original references before
                        making decisions.
                      </span>
                    </p>
                    <p className="flex gap-2">
                      <span className="text-cyan-400 font-bold">3.</span>
                      <span>
                        This is a '
                        <strong className="text-white">
                          Perspective Search Engine
                        </strong>
                        ' for analytical purposes. AI-generated inferences are
                        probabilistic and are not confirmed facts.
                      </span>
                    </p>
                    <p className="flex gap-2">
                      <span className="text-cyan-400 font-bold">4.</span>
                      <span>
                        This service is{" "}
                        <strong className="text-white">not a substitute</strong>{" "}
                        for professional medical, legal, or financial advice.
                        Consult qualified professionals for such matters.
                      </span>
                    </p>
                  </>
                )}
              </div>
              <DrawerClose asChild>
                <Button
                  variant="outline"
                  className="w-full border-slate-600 text-slate-300 hover:bg-slate-800"
                  data-testid="button-close-disclaimer"
                >
                  {countryConfig.languageCode === "ko" ? "닫기" : "Close"}
                </Button>
              </DrawerClose>
            </div>
          </DrawerContent>
        </Drawer>

        {/* 🎬 V528: 씬 생성 전체화면 로딩 오버레이 */}
        {generationProgress && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center transition-opacity duration-500"
            style={{
              backgroundColor: "rgba(0, 0, 0, 0.5)",
            }}
            data-testid="scene-generation-overlay"
          >
            <div className="flex flex-col items-center gap-6">
              {/* 펜 쓰는 애니메이션 아이콘 */}
              <div className="relative">
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-purple-500/20 to-cyan-500/20 flex items-center justify-center">
                  <Edit3 className="w-10 h-10 text-purple-400 animate-pulse" />
                </div>
                {/* 펜 주변 반짝이 효과 */}
                <div className="absolute -top-1 -right-1 w-3 h-3 bg-cyan-400 rounded-full animate-ping" />
                <div
                  className="absolute -bottom-1 -left-1 w-2 h-2 bg-purple-400 rounded-full animate-ping"
                  style={{ animationDelay: "0.5s" }}
                />
              </div>

              {/* 메시지 */}
              <div className="text-center space-y-3">
                <p className="text-xl font-medium text-white">
                  {t("callnask:director.authorWriting", {
                    scene: generatingSceneNumber || sceneHistory.length + 1, // 🎬 V552: 고정된 Scene 번호 사용
                  })}
                </p>

                {/* 진행률 표시 */}
                <div className="flex flex-col items-center gap-2">
                  <div className="flex items-center gap-2 text-sm text-slate-400">
                    <span className="text-purple-400 font-medium">
                      {generationProgress.current}
                    </span>
                    <span>/</span>
                    <span>{generationProgress.total}</span>
                    <span>{t("callnask:director.turns")}</span>
                  </div>
                  <div className="w-48 h-2 bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-purple-500 to-cyan-500 rounded-full transition-all duration-300 ease-out"
                      style={{
                        width: `${(generationProgress.current / generationProgress.total) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* 타이핑 도트 */}
              <div className="flex gap-1.5">
                <div
                  className="w-2 h-2 bg-purple-400 rounded-full animate-bounce"
                  style={{ animationDelay: "0ms" }}
                />
                <div
                  className="w-2 h-2 bg-purple-400 rounded-full animate-bounce"
                  style={{ animationDelay: "150ms" }}
                />
                <div
                  className="w-2 h-2 bg-purple-400 rounded-full animate-bounce"
                  style={{ animationDelay: "300ms" }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
