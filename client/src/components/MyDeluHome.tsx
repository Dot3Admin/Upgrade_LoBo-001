import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  type KeyboardEvent,
  type ChangeEvent,
} from "react";
import { useTranslation } from "react-i18next";
import i18n from "i18next";
import {
  X,
  User,
  RefreshCw,
  Settings2,
  SlidersHorizontal,
  ChevronUp,
  ChevronDown,
  Check,
} from "lucide-react";
import { createPortal } from "react-dom";
import { UnifiedInput } from "@/components/ui/unified-input";
import type { FavoriteCharacter } from "@/hooks/useUserPersona";
import {
  GENRE_PRESETS,
  getRandomPreset,
  getNValueForPreset,
  type GenrePreset,
} from "@/constants/genrePresets";
import { getAdultLabelByLanguage } from "@/lib/countryConfig";
import {
  RELATIONSHIP_OPTIONS,
  LOCATION_OPTIONS,
  TIME_OPTIONS,
  HOOK_OPTIONS,
  TROPE_OPTIONS,
  TONE_OPTIONS,
  STYLE_OPTIONS,
} from "@shared/scenarioOptionsV2";
import { correctParticlesForNames } from "@shared/koreanParticles";
import { lockScroll, unlockScroll } from "@shared/scrollLock";
import { FeaturedBottomSheet } from "@/components/FeaturedBottomSheet";
import { SampleStoryModal } from "@/components/SampleStoryModal";

type DetailSettings = {
  relationship: string | null;
  location: string | null;
  era: string | null;
  trigger: string | null;
  trope: string | null;
  mood: string | null;
  style: string | null;
};

const ALLOWED: Record<keyof DetailSettings, Set<string>> = {
  relationship: new Set(RELATIONSHIP_OPTIONS.map((o) => o.value)),
  location: new Set(LOCATION_OPTIONS.map((o) => o.value)),
  era: new Set(TIME_OPTIONS.map((o) => o.value)),
  trigger: new Set(HOOK_OPTIONS.map((o) => o.value)),
  trope: new Set(TROPE_OPTIONS.map((o) => o.value)),
  mood: new Set(TONE_OPTIONS.map((o) => o.value)),
  style: new Set(STYLE_OPTIONS.map((o) => o.value)),
};

function sanitizeDetailSettings(ds: DetailSettings): DetailSettings {
  const clean = { ...ds };
  (Object.keys(ALLOWED) as (keyof typeof ALLOWED)[]).forEach((k) => {
    const v = clean[k];
    if (v != null && !v.startsWith("[직접]") && !ALLOWED[k].has(v)) {
      clean[k] = null;
    }
  });
  return clean;
}

function deriveEffectiveSettings(
  preset: GenrePreset | null,
  raw: DetailSettings,
): DetailSettings {
  const ds = sanitizeDetailSettings(raw);
  return {
    relationship: ds.relationship ?? preset?.relationship ?? null,
    location: ds.location ?? preset?.location ?? null,
    era: ds.era ?? preset?.era ?? null,
    trigger: ds.trigger ?? preset?.trigger ?? null,
    trope: ds.trope ?? preset?.trope ?? null,
    mood: ds.mood ?? preset?.mood ?? null,
    style: ds.style ?? preset?.style ?? null,
  };
}

// V657: 3레벨 Viewport 상태 시스템
// - Large: width >= 430 && height >= 800 (iPhone 15 Pro Max 기준)
// - Medium: width 360-429 && height 650-799
// - Small: width <= 359 OR height <= 649 OR keyboard open
type ViewportLevel = "large" | "medium" | "small";

interface ViewportState {
  level: ViewportLevel;
  isKeyboardOpen: boolean;
  viewportWidth: number;
  viewportHeight: number;
}

function useViewportState(): ViewportState {
  const [state, setState] = useState<ViewportState>({
    level: "large",
    isKeyboardOpen: false,
    viewportWidth: typeof window !== "undefined" ? window.innerWidth : 430,
    viewportHeight: typeof window !== "undefined" ? window.innerHeight : 800,
  });

  useEffect(() => {
    const calculateState = (): ViewportState => {
      const width = window.visualViewport?.width ?? window.innerWidth;
      const height = window.visualViewport?.height ?? window.innerHeight;
      const fullHeight = window.innerHeight;

      // 키보드 감지: visualViewport 높이가 전체 높이보다 150px 이상 작으면 키보드 열림
      const isKeyboardOpen = fullHeight - height > 150;

      // V658: Apple HIG 기준 브레이크포인트 (CSS와 일치)
      // - Large: width >= 430px (iPhone 15 Pro Max 기준)
      // - Medium: width 375-429px (iPhone X ~ 14)
      // - Small: width < 375px OR 키보드 열림
      let level: ViewportLevel = "large";

      if (isKeyboardOpen || width < 375) {
        level = "small";
      } else if (width < 430) {
        level = "medium";
      } else {
        level = "large";
      }

      return {
        level,
        isKeyboardOpen,
        viewportWidth: width,
        viewportHeight: height,
      };
    };

    setState(calculateState());

    const handleChange = () => {
      const newState = calculateState();
      setState(newState);

      // V657: html에 클래스 추가해서 CSS가 keyboard 상태에 반응
      if (newState.isKeyboardOpen) {
        document.documentElement.classList.add("keyboard-open");
      } else {
        document.documentElement.classList.remove("keyboard-open");
      }

      // viewport level 클래스도 추가
      document.documentElement.classList.remove(
        "viewport-small",
        "viewport-medium",
        "viewport-large",
      );
      document.documentElement.classList.add(`viewport-${newState.level}`);
    };

    // 초기 실행
    handleChange();

    window.addEventListener("resize", handleChange);
    window.visualViewport?.addEventListener("resize", handleChange);
    window.visualViewport?.addEventListener("scroll", handleChange);

    return () => {
      window.removeEventListener("resize", handleChange);
      window.visualViewport?.removeEventListener("resize", handleChange);
      window.visualViewport?.removeEventListener("scroll", handleChange);
    };
  }, []);

  return state;
}

export interface MyDeluStorySettings {
  location: string | null;
  era: string | null;
  trope: string | null;
  tone: string | null;
  plotSummary: string | null;
  mustSeeScenes: string | null;
}

interface MyDeluHomeProps {
  onCreateNovel: (
    characters: string[],
    preset: GenrePreset,
    storySettings?: MyDeluStorySettings,
  ) => void;
  onOpenStorage: () => void;
  hasPersona: boolean;
  hasFavorites: boolean;
  favorites: FavoriteCharacter[];
  userPersona: { alias: string } | null;
  onOpenPersonaModal: () => void;
  onEditFavorite: (fav: FavoriteCharacter) => void;
  onAddNewFavorite: () => void;
  isGenerating?: boolean;
  isAdultOn?: boolean;
  onAdultToggle?: () => void;
}

export function MyDeluHome({
  onCreateNovel,
  onOpenStorage,
  hasPersona,
  hasFavorites,
  favorites,
  userPersona,
  onOpenPersonaModal,
  onEditFavorite,
  onAddNewFavorite,
  isGenerating = false,
  isAdultOn = false,
  onAdultToggle,
}: MyDeluHomeProps) {
  console.log("[PAGE] render MyDeluHome");
  const [homeMount] = useState(() => performance.now());
  useEffect(() => {
    console.log(
      `[HOME][RENDER] first_paint ms=${Math.round(performance.now() - homeMount)}`,
    );
  }, []);
  const { t, i18n } = useTranslation();

  // V657: 3레벨 Viewport 상태
  const viewport = useViewportState();
  const isSmall = viewport.level === "small";
  const isKeyboardOpen = viewport.isKeyboardOpen;

  // V657: Small 상태에서는 싱글 카드 모드 강제
  const isSingleOpenMode = isSmall || viewport.level === "medium";

  // V657: 현재 활성 카드 (Small에서 한 화면 한 작업)
  const [activeCardId, setActiveCardId] = useState<
    "characters" | "genre" | "plot" | null
  >("characters");

  const [characters, setCharacters] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [inputFocused, setInputFocused] = useState(false);
  const [isGenreExpanded, setIsGenreExpanded] = useState(false);
  const [isPlotExpanded, setIsPlotExpanded] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<GenrePreset | null>(
    null,
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
  const [isSampleStoryOpen, setIsSampleStoryOpen] = useState(false);
  const [isSimpleMeModalOpen, setIsSimpleMeModalOpen] = useState(false);
  const [simpleMeNameInput, setSimpleMeNameInput] = useState("");
  const [isCharSettingsDropdownOpen, setIsCharSettingsDropdownOpen] =
    useState(false);
  const charSettingsRef = useRef<HTMLDivElement>(null);
  const [bottomSheetOptions, setBottomSheetOptions] = useState<{
    options: any[];
    value: string | null;
    onChange: (v: string) => void;
    label: string;
  } | null>(null);
  const settingsScrollRef = useRef<HTMLDivElement>(null);
  const charInputRef = useRef<HTMLInputElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);

  // V657: 카드 열기/닫기 - activeCardId 기반
  const openCard = useCallback(
    (card: "characters" | "genre" | "plot") => {
      if (isSingleOpenMode) {
        // 싱글 오픈: activeCardId만 변경
        setActiveCardId((prev) => (prev === card ? null : card));
        // UI 상태도 동기화
        if (card === "genre") {
          setIsGenreExpanded(true);
          setIsPlotExpanded(false);
          setIsSettingsOpen(false);
        } else if (card === "plot") {
          setIsPlotExpanded(true);
          setIsGenreExpanded(false);
          setIsSettingsOpen(false);
        } else if (card === "characters") {
          setIsGenreExpanded(false);
          setIsPlotExpanded(false);
          setIsSettingsOpen(false);
        }
      } else {
        // 멀티 오픈: 개별 토글
        if (card === "genre") setIsGenreExpanded((prev) => !prev);
        if (card === "plot") setIsPlotExpanded((prev) => !prev);
      }
    },
    [isSingleOpenMode],
  );

  // V657: 카드 가시성 결정 (Small + 키보드에서 한 화면 한 작업)
  const isCardVisible = useCallback(
    (card: "characters" | "genre" | "plot") => {
      if (isSmall && isKeyboardOpen) {
        // 키보드 열려있을 때: 활성 카드만 표시
        return activeCardId === card;
      }
      // 그 외에는 모두 표시
      return true;
    },
    [isSmall, isKeyboardOpen, activeCardId],
  );

  // V643: 기본값을 null로 설정 - 사용자가 명시적으로 선택하지 않으면 AI가 장르에 맞게 창의적으로 채움
  const [detailSettings, setDetailSettings] = useState<{
    relationship: string | null;
    location: string | null;
    era: string | null;
    trigger: string | null;
    trope: string | null;
    mood: string | null;
    style: string | null;
  }>({
    relationship: null,
    location: null,
    era: null,
    trigger: null,
    trope: null,
    mood: null,
    style: null,
  });

  const effectiveSettings = useMemo(
    () => deriveEffectiveSettings(selectedPreset ?? null, detailSettings),
    [selectedPreset, detailSettings],
  );

  // 3개 입력 필드 상태
  const [plotFields, setPlotFields] = useState({
    plotSummary: "",
    keyScene: "",
    tension: "",
  });

  // AI 자동 생성 관련 상태
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [lastGeneratedHash, setLastGeneratedHash] = useState<string | null>(
    null,
  );

  const getCurrentSettingsHash = () => {
    const settingsData = {
      characters: characters.sort().join(","),
      preset: selectedPreset?.id || "random",
      isAdultOn,
      ...effectiveSettings,
    };
    return JSON.stringify(settingsData);
  };

  const hasCharacters = characters.length >= 1;
  const hasMinCharacters = characters.length >= 2;
  const meLabel =
    hasPersona && userPersona
      ? `${t("callnask:characters.me")}(${userPersona.alias})`
      : "";
  const hasMe = characters.some((c) =>
    c.startsWith(`${t("callnask:characters.me")}(`),
  );

  const adultLabel = getAdultLabelByLanguage(i18n.language);

  const getOnboardingMessage = () => {
    if (!hasCharacters) {
      return t("callnask:myDeluHome.onboarding.noCharacters");
    }
    // 한 명의 캐릭터만 입력된 경우
    if (characters.length === 1) {
      if (hasMe) {
        // "나"가 추가된 경우
        return t("callnask:myDeluHome.onboarding.oneCharacterWithMe");
      } else {
        // "나"가 추가되지 않은 경우
        return t("callnask:myDeluHome.onboarding.oneCharacterNoMe");
      }
    }
    // 두 명 이상의 캐릭터가 입력된 경우
    return t("callnask:myDeluHome.onboarding.hasCharacters");
  };

  const handleAddCharacter = (name: string) => {
    const trimmed = name.trim();
    if (trimmed && !characters.includes(trimmed)) {
      setCharacters((prev) => [...prev, trimmed]);
    }
  };

  const handleRemoveCharacter = (index: number) => {
    setCharacters((prev) => {
      const newCharacters = prev.filter((_, i) => i !== index);

      // 삭제 후 2명 미만이면 프리셋 선택 취소 + 카드 닫힘
      if (newCharacters.length < 2) {
        setSelectedPreset(null);
        setIsGenreExpanded(false);
        setIsPlotExpanded(false);
        // 줄거리 정보도 초기화
        setPlotFields({ plotSummary: "", keyScene: "", tension: "" });
      } else if (selectedPreset && index <= 1) {
        // 3명 이상이고 프리셋에 사용된 캐릭터(인덱스 0 또는 1)가 삭제된 경우
        // 남은 캐릭터로 대체됨 - 줄거리 재설정 필요
        setIsPlotExpanded(false);
        // 줄거리 정보 초기화하여 재설정 유도
        setPlotFields({ plotSummary: "", keyScene: "", tension: "" });
      }

      return newCharacters;
    });
  };

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;

    if (e.key === "Enter" && inputValue.trim()) {
      e.preventDefault();
      handleAddCharacter(inputValue.trim());
      setInputValue("");
    } else if (e.key === "Backspace" && !inputValue && characters.length > 0) {
      handleRemoveCharacter(characters.length - 1);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (value.includes(",")) {
      const parts = value
        .split(",")
        .map((p) => p.trim())
        .filter((p) => p.length > 0);
      if (parts.length > 0) {
        parts.forEach((part) => handleAddCharacter(part));
        setInputValue("");
        return;
      }
    }
    setInputValue(value);
  };

  /*
   * ── UI-AUDIT: Input Field Inventory ──────────────────────────────
   * 1. input-character-home      | MyDeluHome.tsx         | 등장인물 이름 입력 (dark bg, light text)
   * 2. input-plot-summary        | MyDeluHome.tsx         | 줄거리 (off-white bg #F2F2F5, dark text)
   * 3. input-key-scene           | MyDeluHome.tsx         | 꼭 보고 싶은 장면 (off-white bg #F2F2F5, dark text)
   * 4. input-tension             | MyDeluHome.tsx         | 텐션/분위기 (off-white bg #F2F2F5, dark text)
   * 5. settings-custom-textarea  | MyDeluHome.tsx         | 세부설정 커스텀 (rgba white bg, light text)
   * 6. input-persona-alias       | UserPersonaModal.tsx   | 호칭/별명 (slate-800 bg, white text)
   * 7. input-fav-name            | UserPersonaModal.tsx   | 최애 이름 (slate-800 bg, white text)
   * 8. input-persona-trait       | UserPersonaModal.tsx   | 성향 키워드 (slate-800 bg, white text)
   * 9. input-character-v2        | CallNAskUnified.tsx    | 캐릭터 입력 칩필드 (transparent, light text)
   * 10. input-scenario-core      | CallNAskUnified.tsx    | 핵심 상황 HOME (slate-800 bg, slate text)
   * 11. input-scenario-worldview | CallNAskUnified.tsx    | 세계관 HOME (slate-800 bg, slate text)
   * 12. input-scenario-plot      | CallNAskUnified.tsx    | 플롯 HOME (slate-800 bg, slate text)
   * 13. input-core-situation     | CallNAskUnified.tsx    | 핵심 상황 Director (slate-800 bg, amber border)
   * 14. input-directors-worldview| CallNAskUnified.tsx    | 세계관 Director (slate-800 bg, slate border)
   * 15. input-directors-plot     | CallNAskUnified.tsx    | 플롯 Director (slate-800 bg, slate border)
   * 16. input-new-character      | CallNAskUnified.tsx    | 새 인물 추가 Director (slate-800 bg)
   * 17. chat-message-input       | CallNAskUnified.tsx    | 채팅 입력 (follow-up)
   * ─────────────────────────────────────────────────────────────────
   */

  useEffect(() => {
    if (import.meta.env.DEV) {
      const auditFields = [
        {
          field: "input-character-home",
          component: "MyDeluHome",
          file: "MyDeluHome.tsx",
        },
        {
          field: "input-plot-summary",
          component: "MyDeluHome",
          file: "MyDeluHome.tsx",
        },
        {
          field: "input-key-scene",
          component: "MyDeluHome",
          file: "MyDeluHome.tsx",
        },
        {
          field: "input-tension",
          component: "MyDeluHome",
          file: "MyDeluHome.tsx",
        },
        {
          field: "settings-custom-textarea",
          component: "MyDeluHome",
          file: "MyDeluHome.tsx",
        },
        {
          field: "input-persona-alias",
          component: "UserPersonaModal",
          file: "UserPersonaModal.tsx",
        },
        {
          field: "input-fav-name",
          component: "UserPersonaModal",
          file: "UserPersonaModal.tsx",
        },
        {
          field: "input-persona-trait",
          component: "UserPersonaModal",
          file: "UserPersonaModal.tsx",
        },
        {
          field: "input-character-v2",
          component: "CallNAskUnified",
          file: "CallNAskUnified.tsx",
        },
        {
          field: "input-scenario-core-situation",
          component: "CallNAskUnified",
          file: "CallNAskUnified.tsx",
        },
        {
          field: "input-scenario-worldview",
          component: "CallNAskUnified",
          file: "CallNAskUnified.tsx",
        },
        {
          field: "input-scenario-plot",
          component: "CallNAskUnified",
          file: "CallNAskUnified.tsx",
        },
        {
          field: "input-core-situation",
          component: "CallNAskUnified",
          file: "CallNAskUnified.tsx",
        },
        {
          field: "input-directors-worldview",
          component: "CallNAskUnified",
          file: "CallNAskUnified.tsx",
        },
        {
          field: "input-directors-plot",
          component: "CallNAskUnified",
          file: "CallNAskUnified.tsx",
        },
        {
          field: "input-new-character",
          component: "CallNAskUnified",
          file: "CallNAskUnified.tsx",
        },
        {
          field: "chat-message-input",
          component: "CallNAskUnified",
          file: "CallNAskUnified.tsx",
        },
      ];
      auditFields.forEach(({ field, component, file }) => {
        console.log(
          `[UI-AUDIT] field=${field} component=${component} file=${file}`,
        );
      });
    }
  }, []);

  const handleCharInputFocus = useCallback(() => {
    setInputFocused(true);
    const vv = window.visualViewport;
    const viewportH = vv ? Math.round(vv.height) : window.innerHeight;
    const offsetTop = charInputRef.current
      ? Math.round(charInputRef.current.getBoundingClientRect().top)
      : 0;
    if (import.meta.env.DEV)
      console.log(
        `[UI][PEOPLE_INPUT] focus viewportH=${viewportH} offsetTop=${offsetTop}`,
      );
    setTimeout(() => {
      if (ctaRef.current) {
        const rect = ctaRef.current.getBoundingClientRect();
        const vh = window.visualViewport
          ? window.visualViewport.height
          : window.innerHeight;
        if (rect.bottom > vh) {
          ctaRef.current.scrollIntoView({
            block: "nearest",
            behavior: "smooth",
          });
        }
      }
    }, 350);
  }, []);

  const handleCharInputBlur = useCallback(() => {
    setInputFocused(false);
    const vv = window.visualViewport;
    const viewportH = vv ? Math.round(vv.height) : window.innerHeight;
    if (import.meta.env.DEV)
      console.log(`[UI][PEOPLE_INPUT] blur viewportH=${viewportH}`);
  }, []);

  const handleAddMe = () => {
    if (!hasPersona) {
      onOpenPersonaModal();
      return;
    }
    if (meLabel && !characters.includes(meLabel) && !hasMe) {
      setCharacters((prev) => [...prev, meLabel]);
    }
  };

  const handleGenreCardClick = () => {
    if (!hasMinCharacters) return;
    setIsGenreExpanded(!isGenreExpanded);
    setIsPlotExpanded(false);
  };

  const handlePresetSelect = (preset: GenrePreset) => {
    setSelectedPreset(preset);
    // 프리셋 선택만 하고 카드 이동은 하지 않음 (사용자가 직접 이동)
  };

  const handleCreateNovel = () => {
    if (!hasMinCharacters) return;
    const preset = selectedPreset || getRandomPreset();

    // 줄거리 미리보기 카드 확장하고 장르 카드 닫기
    setIsPlotExpanded(true);
    setIsGenreExpanded(false);
    setIsSettingsOpen(false);

    // 선택된 프리셋 저장 (랜덤 선택된 경우도 포함)
    if (!selectedPreset) {
      setSelectedPreset(preset);
    }

    const eff = deriveEffectiveSettings(preset, detailSettings);
    const storySettings: MyDeluStorySettings = {
      location: eff.location,
      era: eff.era,
      trope: eff.trope,
      tone: eff.mood,
      plotSummary: plotFields.plotSummary?.trim() || null,
      mustSeeScenes: plotFields.keyScene?.trim() || null,
    };

    console.log("[🎬 V643] MyDeluHome passing storySettings:", storySettings);

    // 소설 생성 시작 - 세부 설정 포함
    onCreateNovel(characters, preset, storySettings);
  };

  const meI18n: Record<
    string,
    {
      btnLabel: string;
      modalTitle: string;
      modalPlaceholder: string;
      modalDesc: string;
      modalSave: string;
    }
  > = {
    ko: {
      btnLabel: "나 추가",
      modalTitle: "내 이름 입력",
      modalPlaceholder: "예: 지우",
      modalDesc: "저장하면 내 이름이 등장인물로 추가돼요.",
      modalSave: "저장",
    },
    en: {
      btnLabel: "Add Me",
      modalTitle: "Enter your name",
      modalPlaceholder: "e.g. Luna",
      modalDesc: "Your name will be added as a character.",
      modalSave: "Save",
    },
    ja: {
      btnLabel: "自分追加",
      modalTitle: "自分の名前を入力",
      modalPlaceholder: "例: さくら",
      modalDesc: "保存すると、あなたの名前がキャラクターとして追加されます。",
      modalSave: "保存",
    },
    zh: {
      btnLabel: "添加我",
      modalTitle: "输入我的名字",
      modalPlaceholder: "例: 若曦",
      modalDesc: "保存后，你的名字将作为角色添加。",
      modalSave: "保存",
    },
    es: {
      btnLabel: "+ Yo",
      modalTitle: "Ingresa tu nombre",
      modalPlaceholder: "Ej: Valeria",
      modalDesc: "Tu nombre se añadirá como personaje.",
      modalSave: "Guardar",
    },
    ph: {
      btnLabel: "+ Ako",
      modalTitle: "Ilagay ang iyong pangalan",
      modalPlaceholder: "Hal: Mika",
      modalDesc: "Idadagdag ang iyong pangalan bilang karakter.",
      modalSave: "I-save",
    },
    ru: {
      btnLabel: "+ Я",
      modalTitle: "Введите ваше имя",
      modalPlaceholder: "Напр.: Алина",
      modalDesc: "Ваше имя будет добавлено как персонаж.",
      modalSave: "Сохранить",
    },
    pt: {
      btnLabel: "+ Eu",
      modalTitle: "Digite seu nome",
      modalPlaceholder: "Ex: Isabella",
      modalDesc: "Seu nome será adicionado como personagem.",
      modalSave: "Salvar",
    },
    hi: {
      btnLabel: "मुझे जोड़ें",
      modalTitle: "अपना नाम दर्ज करें",
      modalPlaceholder: "उदाहरण: अनाया",
      modalDesc: "सहेजने पर आपका नाम एक पात्र के रूप में जोड़ा जाएगा।",
      modalSave: "सहेजें",
    },
    th: {
      btnLabel: "เพิ่มฉัน",
      modalTitle: "ใส่ชื่อของคุณ",
      modalPlaceholder: "เช่น: แพร",
      modalDesc: "เมื่อบันทึกแล้ว ชื่อของคุณจะถูกเพิ่มเป็นตัวละคร",
      modalSave: "บันทึก",
    },
  };
  const rawMeLang = i18n.language || "en";
  const meLang = meI18n[rawMeLang] ? rawMeLang : rawMeLang.split("-")[0];
  const meTexts = meI18n[meLang] || meI18n["en"];

  const handleSimpleMeSave = () => {
    const name = simpleMeNameInput.trim();
    if (!name) return;
    const meTranslation = t("callnask:characters.me");
    const newMeLabel = `${meTranslation}(${name})`;
    setCharacters((prev) => [...prev, newMeLabel]);
    setSimpleMeNameInput("");
    setIsSimpleMeModalOpen(false);
  };

  useEffect(() => {
    if (!isCharSettingsDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        charSettingsRef.current &&
        !charSettingsRef.current.contains(e.target as Node)
      ) {
        setIsCharSettingsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isCharSettingsDropdownOpen]);

  const charSettingsI18n: Record<
    string,
    { createMe: string; editMe: string; createFave: string; editFave: string }
  > = {
    ko: {
      createMe: "나 만들기",
      editMe: "나 설정",
      createFave: "최애 만들기",
      editFave: "최애 설정",
    },
    en: {
      createMe: "Create Me",
      editMe: "Me Settings",
      createFave: "Create Favorite",
      editFave: "Favorite Settings",
    },
    ja: {
      createMe: "自分を作る",
      editMe: "自分の設定",
      createFave: "推しを作る",
      editFave: "推しの設定",
    },
    zh: {
      createMe: "创建自己",
      editMe: "自己设置",
      createFave: "创建最爱",
      editFave: "最爱设置",
    },
    es: {
      createMe: "Crear Yo",
      editMe: "Mi Configuración",
      createFave: "Crear Favorito",
      editFave: "Config. Favorito",
    },
    pt: {
      createMe: "Criar Eu",
      editMe: "Config. Eu",
      createFave: "Criar Favorito",
      editFave: "Config. Favorito",
    },
    ph: {
      createMe: "Gawa Ko",
      editMe: "Setting Ko",
      createFave: "Gawa Favorite",
      editFave: "Setting Favorite",
    },
    th: {
      createMe: "สร้างฉัน",
      editMe: "ตั้งค่าฉัน",
      createFave: "สร้างตัวโปรด",
      editFave: "ตั้งค่าตัวโปรด",
    },
    hi: {
      createMe: "मुझे बनाएं",
      editMe: "मेरी सेटिंग",
      createFave: "पसंदीदा बनाएं",
      editFave: "पसंदीदा सेटिंग",
    },
    ru: {
      createMe: "Создать Меня",
      editMe: "Настройки Меня",
      createFave: "Создать Любимого",
      editFave: "Настройки Любимого",
    },
  };
  const csLang = charSettingsI18n[rawMeLang]
    ? rawMeLang
    : charSettingsI18n[rawMeLang.split("-")[0]]
      ? rawMeLang.split("-")[0]
      : "en";
  const csTexts = charSettingsI18n[csLang] || charSettingsI18n["en"];

  const handleAdultToggleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onAdultToggle) {
      onAdultToggle();
    }
  };

  const handleSettingsClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsSettingsOpen(true);
    setIsGenreExpanded(true);
    setIsPlotExpanded(false);
  };

  const handleSettingsClose = () => {
    setIsSettingsOpen(false);
  };

  // AI 필드 자동 생성
  const generatePlotFields = async (forceRegenerate = false) => {
    const currentHash = getCurrentSettingsHash();

    if (
      !forceRegenerate &&
      lastGeneratedHash === currentHash &&
      plotFields.plotSummary
    ) {
      return;
    }

    setIsAiGenerating(true);

    try {
      const response = await fetch("/api/mydelu/ai-fields", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characters,
          genre: selectedPreset?.genre || "romance",
          ...effectiveSettings,
          languageCode: i18n.language,
          source: selectedPreset ? "preset" : "manual",
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setPlotFields({
          plotSummary: data.plotSummary || "",
          keyScene: data.keyScene || "",
          tension: data.tension || "",
        });
        setLastGeneratedHash(currentHash);
      }
    } catch (error) {
      console.error("[MyDeluHome] AI field generation failed:", error);
    } finally {
      setIsAiGenerating(false);
    }
  };

  const handleSettingsConfirm = () => {
    setIsSettingsOpen(false);
  };

  const handleCharacterCardClick = () => {
    setIsGenreExpanded(false);
    setIsPlotExpanded(false);
    setIsSettingsOpen(false);
  };

  const handlePlotCardClick = () => {
    if (!hasMinCharacters) return;

    const wasExpanded = isPlotExpanded;
    setIsPlotExpanded(!isPlotExpanded);

    // 이야기 카드를 열 때만 장르 카드를 닫음 (닫을 때는 장르 카드 상태 유지)
    if (!wasExpanded) {
      setIsGenreExpanded(false);
      setIsSettingsOpen(false);
      generatePlotFields();
    }
  };

  const updateDetailSetting = (key: string, value: string) => {
    setDetailSettings((prev) => ({ ...prev, [key]: value }));
  };

  useEffect(() => {
    if (!isPlotExpanded || !hasMinCharacters || !selectedPreset) return;
    setLastGeneratedHash(null);
    generatePlotFields();
  }, [isAdultOn, selectedPreset?.id]);

  // 🔓 V654.2: 모바일에서 전체 화면 스크롤 방지 - 단일 관리자 유틸 사용
  useEffect(() => {
    lockScroll("MyDeluHome");
    return () => {
      unlockScroll("MyDeluHome");
    };
  }, []);

  return (
    <div
      className="relative flex flex-col h-full bg-[#0F1020]"
      style={{ overscrollBehavior: "contain" }}
    >
      {/* 스택 레이아웃 컨테이너 */}
      <div className="flex-1 relative overflow-visible">
        {/* 인물 입력 카드 (가장 아래 레이어 - z-10) */}
        <div
          className="absolute inset-x-0 z-10 mx-4"
          style={{
            top: "16px",
            bottom: "55px",
          }}
        >
          <div
            className="h-full flex flex-col overflow-visible relative"
            style={{
              background: "#12142A",
              backgroundImage:
                "linear-gradient(180deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.00) 60%)",
              borderRadius: "24px 24px 0 0",
              boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
            }}
          >
            {/* 이음새 페이드 오버레이 */}
            <div
              className="absolute bottom-0 left-0 right-0 h-[10px] pointer-events-none z-10"
              style={{
                background:
                  "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.35) 100%)",
              }}
            />
            {/* 카드 헤더 - 타이틀 행: 좌측 타이틀 / 우측 인물설정(⚙︎) */}
            <div
              className="flex items-center justify-between px-4 pt-4 pb-2 cursor-pointer"
              onClick={handleCharacterCardClick}
              data-testid="button-character-header"
            >
              <div className="w-9 flex-shrink-0" />
              <h2
                className="text-lg font-bold text-[#F5F1FF] text-center flex-1"
                dangerouslySetInnerHTML={{
                  __html: isSingleOpenMode
                    ? t("callnask:myDeluHome.cardTitleShort")
                    : t("callnask:myDeluHome.cardTitle"),
                }}
              />
              {/* 우측: 인물 설정(⚙︎) 아이콘만 - 타이틀 행 오른쪽 끝 고정 */}
              <div
                className="flex-shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="relative" ref={charSettingsRef}>
                  <button
                    type="button"
                    onClick={() => setIsCharSettingsDropdownOpen((p) => !p)}
                    className="w-9 h-9 flex items-center justify-center rounded-full transition-all text-[#B8AFD1] hover:text-[#B56BFF] hover:bg-white/10"
                    data-testid="button-char-settings"
                  >
                    <Settings2 className="w-5 h-5" />
                  </button>
                  {isCharSettingsDropdownOpen && (
                    <div
                      className="absolute right-0 top-full mt-1 rounded-xl overflow-hidden"
                      style={{
                        background: "#1E1F3B",
                        boxShadow: "0 12px 32px rgba(0,0,0,0.55)",
                        zIndex: 99999,
                        minWidth: "160px",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setIsCharSettingsDropdownOpen(false);
                          onOpenPersonaModal();
                        }}
                        className="w-full px-4 py-3 text-left text-sm text-[#F5F1FF] hover:bg-white/10 flex items-center gap-2 transition-colors"
                        data-testid="button-create-persona"
                      >
                        <User className="w-4 h-4 text-purple-400" />
                        <span>
                          {hasPersona ? csTexts.editMe : csTexts.createMe}
                        </span>
                      </button>
                      <div
                        style={{
                          height: "1px",
                          background: "rgba(255,255,255,0.08)",
                        }}
                      />
                      {favorites.length > 0 ? (
                        <>
                          {favorites.map((fav) => {
                            const alreadyAdded = characters.some(
                              (c) => c === fav.name,
                            );
                            return (
                              <div
                                key={fav.id}
                                className="flex items-center hover:bg-white/10 transition-colors"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!alreadyAdded) {
                                      setCharacters((prev) => [
                                        ...prev,
                                        fav.name,
                                      ]);
                                    }
                                    setIsCharSettingsDropdownOpen(false);
                                  }}
                                  disabled={alreadyAdded}
                                  className={`flex-1 px-4 py-3 text-left text-sm flex items-center gap-2 ${
                                    alreadyAdded
                                      ? "text-slate-500 cursor-not-allowed"
                                      : "text-[#F5F1FF]"
                                  }`}
                                  data-testid={`button-add-fav-${fav.id}`}
                                >
                                  <span className="text-pink-400">★</span>
                                  <span className="truncate">{fav.name}</span>
                                  {alreadyAdded && (
                                    <span className="text-xs text-slate-500 ml-auto">
                                      ✓
                                    </span>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setIsCharSettingsDropdownOpen(false);
                                    onEditFavorite(fav);
                                  }}
                                  className="px-3 py-3 text-slate-400 hover:text-white transition-colors"
                                  data-testid={`button-edit-fav-${fav.id}`}
                                >
                                  <Settings2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          })}
                          <div
                            style={{
                              height: "1px",
                              background: "rgba(255,255,255,0.08)",
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setIsCharSettingsDropdownOpen(false);
                              onAddNewFavorite();
                            }}
                            className="w-full px-4 py-3 text-left text-sm text-[#F5F1FF]/70 hover:bg-white/10 flex items-center gap-2 transition-colors"
                            data-testid="button-create-favorite"
                          >
                            <span className="text-pink-400 text-xs">+</span>
                            <span>{csTexts.createFave}</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setIsCharSettingsDropdownOpen(false);
                            onAddNewFavorite();
                          }}
                          className="w-full px-4 py-3 text-left text-sm text-[#F5F1FF] hover:bg-white/10 flex items-center gap-2 transition-colors"
                          data-testid="button-create-favorite"
                        >
                          <span className="text-pink-400">★</span>
                          <span>{csTexts.createFave}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 입력 필드 + "+나" 버튼 같은 Row */}
            <div className="px-4 py-3">
              <div
                className="flex items-center gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex-1">
                  <UnifiedInput
                    ref={charInputRef as React.Ref<HTMLInputElement>}
                    fieldId="input-character-home"
                    type="text"
                    value={inputValue}
                    onChange={handleInputChange}
                    onKeyDown={handleInputKeyDown}
                    onFocus={handleCharInputFocus}
                    onBlur={handleCharInputBlur}
                    placeholder={
                      characters.length === 1
                        ? t(
                            "callnask:myDeluHome.onboarding.inputPlaceholderOneChar",
                          )
                        : t("callnask:myDeluHome.inputPlaceholder")
                    }
                    className="text-center shadow-[0_6px_16px_rgba(0,0,0,0.35)]"
                  />
                </div>
                {/* +나 pill 버튼 - 입력 필드 오른쪽 */}
                <button
                  type="button"
                  disabled={hasMe}
                  onClick={() => {
                    if (hasPersona) {
                      handleAddMe();
                    } else {
                      setIsSimpleMeModalOpen(true);
                    }
                  }}
                  className={`flex items-center gap-1 px-3 rounded-full text-xs font-semibold transition-all flex-shrink-0 ${
                    hasMe
                      ? "bg-slate-700/50 text-slate-500 cursor-not-allowed"
                      : "text-white hover:opacity-90 shadow-md"
                  }`}
                  style={{
                    height: "42px",
                    minWidth: "64px",
                    opacity: hasMe ? 0.5 : 1,
                    ...(!hasMe
                      ? {
                          background:
                            "linear-gradient(135deg, #8B5CF6, #EC4899)",
                        }
                      : {}),
                  }}
                  data-testid="button-add-me-alpha"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>{meTexts.btnLabel}</span>
                </button>
              </div>

              {/* 캐릭터 칩들 - 입력 필드 아래 왼쪽 정렬 */}
              {characters.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap mt-3 px-1">
                  {[...characters].reverse().map((char, visualIdx) => {
                    const originalIdx = characters.length - 1 - visualIdx;
                    const chipBg =
                      originalIdx === 0
                        ? "#EC4899"
                        : originalIdx === 1
                          ? "#8B5CF6"
                          : "#334155";
                    const chipHoverBg =
                      originalIdx === 0
                        ? "#DB2777"
                        : originalIdx === 1
                          ? "#7C3AED"
                          : "#475569";
                    return (
                      <div
                        key={`char-${originalIdx}`}
                        className="flex items-center gap-1.5 transition-all cursor-default touch-target"
                        style={{
                          background: chipBg,
                          border: "none",
                          borderRadius: "var(--radius-full)",
                          color: "#FFFFFF",
                          boxShadow: "0 4px 12px rgba(0,0,0,0.35)",
                          height: "var(--chip-h)",
                          paddingLeft: "var(--chip-px)",
                          paddingRight: "var(--chip-px)",
                          fontSize: "var(--text-sm)",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = chipHoverBg;
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = chipBg;
                        }}
                        data-testid={`chip-character-${originalIdx}`}
                      >
                        <span>{char}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveCharacter(originalIdx)}
                          className="relative flex items-center justify-center transition-colors ml-1"
                          style={{
                            color: "rgba(255,255,255,0.7)",
                            width: "16px",
                            height: "16px",
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.color = "#FFFFFF";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.color =
                              "rgba(255,255,255,0.7)";
                          }}
                          data-testid={`button-remove-character-${originalIdx}`}
                        >
                          <X className="w-3 h-3" />
                          <span
                            className="absolute inset-0 -m-3.5"
                            style={{ minWidth: "44px", minHeight: "44px" }}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="text-[#B8AFD1] text-sm text-center mt-2 leading-relaxed">
                <p>
                  {t("callnask:myDeluHome.characterGuide.firstIsProtagonist")}
                </p>
                <p className="text-xs text-[#8B7FA8] mt-1">
                  {t("callnask:myDeluHome.characterGuide.minimumRequired")}
                </p>
              </div>
            </div>

            {/* 온보딩 메시지 */}
            <div className="flex-1 flex items-start justify-center px-6 pt-6">
              <p
                className="text-[#B8AFD1] text-lg leading-relaxed text-center font-medium"
                dangerouslySetInnerHTML={{
                  __html: getOnboardingMessage().replace(/\n/g, "<br>"),
                }}
              />
            </div>
          </div>
        </div>

        {/* 장르 선택 카드 (중간 레이어 - z-20) */}
        <div
          className="absolute inset-x-0 z-20 mx-4 overflow-visible"
          style={{
            top: isGenreExpanded || isPlotExpanded ? "72px" : "auto",
            bottom: "0px",
            height: isGenreExpanded || isPlotExpanded ? "auto" : "110px",
            transition: "all 0.2s ease-out",
            borderRadius: "0",
            transform:
              isGenreExpanded || isPlotExpanded
                ? "translateY(0)"
                : "translateY(8px)",
            opacity: 1,
          }}
        >
          <div
            className="h-full flex flex-col relative"
            style={{
              background:
                isGenreExpanded || isPlotExpanded ? "#4A2438" : "#3A1C2E",
              borderRadius: "0",
              boxShadow:
                isGenreExpanded || isPlotExpanded
                  ? "0 12px 32px rgba(0,0,0,0.45)"
                  : "0 2px 10px rgba(0,0,0,0.18)",
              transition: "all 0.2s ease-out",
            }}
          >
            {/* 상단 고정 헤더 - 세부 설정 모드 또는 장르 선택 모드 */}
            {isSettingsOpen ? (
              /* 세부 설정 헤더 */
              <div
                className="flex items-center justify-between px-4 py-3"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0) 100%)",
                }}
              >
                <button
                  type="button"
                  onClick={handleSettingsClose}
                  className="w-10 h-10 flex items-center justify-center rounded-full bg-orange-500 text-white"
                  data-testid="button-settings-close"
                >
                  <X className="w-5 h-5" />
                </button>
                <h3 className="text-lg font-bold text-[#F5F1FF]">
                  {t("callnask:myDeluHome.genreDetailTitle")}
                </h3>
                <button
                  type="button"
                  onClick={handleSettingsConfirm}
                  className="w-10 h-10 flex items-center justify-center rounded-full bg-green-500 text-white"
                  data-testid="button-settings-confirm"
                >
                  <Check className="w-5 h-5" />
                </button>
              </div>
            ) : (
              /* 장르 선택 헤더 - V658.1: 높이 낮춤 */
              <div
                className={`flex items-center justify-between px-4 py-2 ${
                  hasMinCharacters ? "cursor-pointer" : "cursor-not-allowed"
                }`}
                style={{
                  background:
                    "linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0) 100%)",
                }}
                onClick={handleGenreCardClick}
                data-testid="button-genre-header"
              >
                {/* 좌측: 장르 세부 설정 아이콘 (슬라이더 - 인물 설정 gear와 구분) */}
                <button
                  type="button"
                  className={`w-8 h-8 flex items-center justify-center rounded-lg transition-all ${isGenreExpanded ? "text-[#B56BFF]" : "text-[#B8AFD1]"} hover:text-[#B56BFF] hover:bg-white/10`}
                  onClick={handleSettingsClick}
                  data-testid="button-genre-settings"
                >
                  <SlidersHorizontal className="w-5 h-5" />
                </button>

                {/* 중앙: 타이틀 */}
                <div className="flex items-center gap-2">
                  <h2
                    className={`text-lg font-bold ${hasMinCharacters ? "text-[#F5F1FF]" : "text-[#F5F1FF]/40"}`}
                  >
                    {selectedPreset && !isSingleOpenMode
                      ? correctParticlesForNames(
                          t(`callnask:${selectedPreset.labelKey}`, {
                            인물1: characters[0] || "{{인물1}}",
                            인물2: characters[1] || "{{인물2}}",
                            n: getNValueForPreset(selectedPreset.id),
                          }),
                          characters.filter(Boolean),
                        )
                      : t("callnask:myDeluHome.genreTitle")}
                  </h2>
                  {isGenreExpanded ? (
                    <ChevronDown
                      className={`w-5 h-5 ${hasMinCharacters ? "text-[#B56BFF]" : "text-[#B8AFD1]/40"}`}
                    />
                  ) : (
                    <ChevronUp
                      className={`w-5 h-5 ${hasMinCharacters ? "text-[#B8AFD1]" : "text-[#B8AFD1]/40"}`}
                    />
                  )}
                </div>

                {/* V686 Alpha: 18+ 아이콘 (토글) - 행 오른쪽 끝 기준 정렬 */}
                <button
                  type="button"
                  onClick={handleAdultToggleClick}
                  className="flex items-center justify-center transition-all flex-shrink-0"
                  style={{ marginRight: "4px" }}
                  data-testid="button-adult-toggle"
                >
                  {isAdultOn ? (
                    <div
                      className="flex items-center justify-center"
                      style={{
                        width: "36px",
                        height: "36px",
                        borderRadius: "50%",
                        background: "#DC2626",
                      }}
                    >
                      <span
                        style={{
                          color: "#FFFFFF",
                          fontSize: "13px",
                          fontWeight: 800,
                          lineHeight: 1,
                        }}
                      >
                        18
                      </span>
                    </div>
                  ) : (
                    <div
                      className="flex items-center justify-center relative"
                      style={{
                        width: "36px",
                        height: "36px",
                        borderRadius: "50%",
                        background: "linear-gradient(135deg, #6366F1, #EC4899)",
                        border: "2px solid rgba(255,255,255,0.25)",
                        overflow: "hidden",
                      }}
                    >
                      <span
                        style={{
                          color: "#FFFFFF",
                          fontSize: "12px",
                          fontWeight: 800,
                          lineHeight: 1,
                          position: "relative",
                          zIndex: 2,
                        }}
                      >
                        18+
                      </span>
                      {/* 대각선 슬래시 - 🔞 스타일 */}
                      <div
                        style={{
                          position: "absolute",
                          top: "50%",
                          left: "50%",
                          width: "110%",
                          height: "3px",
                          background: "rgba(255,255,255,0.85)",
                          transform: "translate(-50%, -50%) rotate(-45deg)",
                          zIndex: 3,
                          borderRadius: "2px",
                        }}
                      />
                    </div>
                  )}
                </button>
              </div>
            )}

            {/* 줄거리 미리보기 열렸을 때만 캐릭터 칩 영역 표시 */}
            {isPlotExpanded && characters.length > 0 && (
              <div className="bg-[#F27F90] px-4 py-2 flex items-center gap-2 flex-wrap">
                {[...characters].reverse().map((char, visualIdx) => {
                  const originalIdx = characters.length - 1 - visualIdx;
                  const chipBg =
                    originalIdx === 0
                      ? "#EC4899"
                      : originalIdx === 1
                        ? "#8B5CF6"
                        : "#334155";
                  return (
                    <div
                      key={`genre-char-${originalIdx}`}
                      className="flex items-center gap-1.5 px-3 py-1 rounded-full text-sm text-white"
                      style={{ background: chipBg }}
                    >
                      <span>{char}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveCharacter(originalIdx);
                        }}
                        className="w-4 h-4 flex items-center justify-center hover:bg-white/20 rounded-full transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 하단 스크롤 영역: 세부 설정 또는 프리셋 목록 */}
            {isGenreExpanded &&
              (isSettingsOpen ? (
                <div
                  ref={settingsScrollRef}
                  className="flex-1 overflow-y-auto bg-[#4a1230]"
                  style={{
                    touchAction: "pan-y",
                    WebkitOverflowScrolling: "touch",
                    overscrollBehavior: "contain",
                  }}
                >
                  {/* 세부 설정 드롭다운들 */}
                  <div className="p-4 space-y-4 pb-24">
                    {/* 관계 설정 & 장소 */}
                    <div className="grid grid-cols-2 gap-3">
                      <SettingDropdown
                        icon="💕"
                        label={t("callnask:myDeluHome.settings.relationship")}
                        dropdownId="relationship"
                        value={effectiveSettings.relationship}
                        options={RELATIONSHIP_OPTIONS}
                        onChange={(v) => updateDetailSetting("relationship", v)}
                        openDropdown={openDropdown}
                        setOpenDropdown={setOpenDropdown}
                        scrollContainerRef={settingsScrollRef}
                      />
                      <SettingDropdown
                        icon="📍"
                        label={t("callnask:myDeluHome.settings.location")}
                        dropdownId="location"
                        value={effectiveSettings.location}
                        options={LOCATION_OPTIONS}
                        onChange={(v) => updateDetailSetting("location", v)}
                        openDropdown={openDropdown}
                        setOpenDropdown={setOpenDropdown}
                        scrollContainerRef={settingsScrollRef}
                      />
                    </div>

                    {/* 시대 & 계기 */}
                    <div className="grid grid-cols-2 gap-3">
                      <SettingDropdown
                        icon="🌏"
                        label={t("callnask:myDeluHome.settings.era")}
                        dropdownId="era"
                        value={effectiveSettings.era}
                        options={TIME_OPTIONS}
                        onChange={(v) => updateDetailSetting("era", v)}
                        openDropdown={openDropdown}
                        setOpenDropdown={setOpenDropdown}
                        scrollContainerRef={settingsScrollRef}
                      />
                      <SettingDropdown
                        icon="🔗"
                        label={t("callnask:myDeluHome.settings.trigger")}
                        dropdownId="trigger"
                        value={effectiveSettings.trigger}
                        options={HOOK_OPTIONS}
                        onChange={(v) => updateDetailSetting("trigger", v)}
                        openDropdown={openDropdown}
                        setOpenDropdown={setOpenDropdown}
                        scrollContainerRef={settingsScrollRef}
                      />
                    </div>

                    {/* 트로프 & 분위기 */}
                    <div className="grid grid-cols-2 gap-3">
                      <SettingDropdown
                        icon="🎭"
                        label={t("callnask:myDeluHome.settings.trope")}
                        dropdownId="trope"
                        value={effectiveSettings.trope}
                        options={TROPE_OPTIONS}
                        onChange={(v) => updateDetailSetting("trope", v)}
                        openDropdown={openDropdown}
                        setOpenDropdown={setOpenDropdown}
                        scrollContainerRef={settingsScrollRef}
                      />
                      <SettingDropdown
                        icon="🎨"
                        label={t("callnask:myDeluHome.settings.mood")}
                        dropdownId="mood"
                        value={effectiveSettings.mood}
                        options={TONE_OPTIONS}
                        onChange={(v) => updateDetailSetting("mood", v)}
                        openDropdown={openDropdown}
                        setOpenDropdown={setOpenDropdown}
                        scrollContainerRef={settingsScrollRef}
                      />
                    </div>

                    {/* 문체 */}
                    <div className="grid grid-cols-2 gap-3">
                      <SettingDropdown
                        icon="✍️"
                        label={t("callnask:myDeluHome.settings.style")}
                        dropdownId="style"
                        value={effectiveSettings.style}
                        options={STYLE_OPTIONS}
                        onChange={(v) => updateDetailSetting("style", v)}
                        openDropdown={openDropdown}
                        setOpenDropdown={setOpenDropdown}
                        scrollContainerRef={settingsScrollRef}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className="flex-1 overflow-y-auto"
                  style={{
                    touchAction: "pan-y",
                    WebkitOverflowScrolling: "touch",
                    overscrollBehavior: "contain",
                  }}
                >
                  {GENRE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handlePresetSelect(preset)}
                      className="w-full px-4 py-3 text-left transition-all"
                      style={{
                        background:
                          selectedPreset?.id === preset.id
                            ? "#5A2D45"
                            : "#3F1F33",
                      }}
                      onMouseEnter={(e) => {
                        if (selectedPreset?.id !== preset.id) {
                          e.currentTarget.style.background = "#4F2840";
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (selectedPreset?.id !== preset.id) {
                          e.currentTarget.style.background = "#3F1F33";
                        }
                      }}
                      data-testid={`button-preset-${preset.id}`}
                    >
                      <div
                        className="font-medium text-base"
                        style={{
                          color:
                            selectedPreset?.id === preset.id
                              ? "#FFCC00"
                              : "#F5F1FF",
                        }}
                      >
                        {correctParticlesForNames(
                          t(`callnask:${preset.labelKey}`, {
                            인물1: characters[0] || "{{인물1}}",
                            인물2: characters[1] || "{{인물2}}",
                            n: getNValueForPreset(preset.id),
                          }),
                          characters.filter(Boolean),
                        )}
                      </div>
                      <div
                        className="text-sm mt-0.5"
                        style={{ color: "rgba(245,241,255,0.65)" }}
                      >
                        {getPresetDescription(preset, t)}
                      </div>
                    </button>
                  ))}
                </div>
              ))}
          </div>
        </div>

        {/* 줄거리 미리보기 카드 (상단 레이어 - z-30) */}
        <div
          className="absolute inset-x-0 z-30 mx-4 overflow-visible"
          style={{
            bottom: "0px",
            top: isPlotExpanded ? "118px" : "auto",
            height: isPlotExpanded ? "auto" : "55px",
            transition: "all 0.2s ease-out",
            borderRadius: "0 0 24px 24px",
            transform: isPlotExpanded ? "translateY(0)" : "translateY(0px)",
            opacity: 1,
          }}
        >
          <div
            className={`h-full flex flex-col relative ${
              hasMinCharacters ? "cursor-pointer" : "cursor-not-allowed"
            }`}
            style={{
              background: hasMinCharacters
                ? isPlotExpanded
                  ? "#4A3D65"
                  : "#3A3050"
                : "rgba(58,48,80,0.70)",
              borderRadius: "0 0 24px 24px",
              boxShadow: isPlotExpanded
                ? "0 18px 48px rgba(0,0,0,0.55)"
                : "0 2px 8px rgba(0,0,0,0.15)",
              transition: "all 0.2s ease-out",
            }}
            onClick={handlePlotCardClick}
            data-testid="button-plot-card"
          >
            {/* 헤더 - 새로고침 버튼 포함 - V658.1: 높이 높임 */}
            <div
              className="flex items-center justify-between px-4 py-4"
              style={{
                background: isPlotExpanded ? "#564570" : "#463860",
              }}
            >
              <div className="w-10" /> {/* 좌측 여백 */}
              <div className="flex items-center gap-2">
                <h2
                  className={`text-lg font-bold ${hasMinCharacters ? "text-[#F5F1FF]" : "text-[#F5F1FF]/50"}`}
                >
                  {t("callnask:myDeluHome.plotTitle")}
                </h2>
                {isPlotExpanded ? (
                  <ChevronDown
                    className={`w-5 h-5 ${hasMinCharacters ? "text-[#B56BFF]" : "text-[#B8AFD1]/50"}`}
                  />
                ) : (
                  <ChevronUp
                    className={`w-5 h-5 ${hasMinCharacters ? "text-[#B8AFD1]" : "text-[#B8AFD1]/50"}`}
                  />
                )}
              </div>
              {/* 새로고침 버튼 - 타이틀 바 우측 */}
              {isPlotExpanded ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    generatePlotFields(true);
                  }}
                  disabled={isAiGenerating}
                  className="w-8 h-8 flex items-center justify-center transition-colors"
                  style={{
                    background: "rgba(255,255,255,0.15)",
                    borderRadius: "50%",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "rgba(255,255,255,0.25)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "rgba(255,255,255,0.15)";
                  }}
                  data-testid="button-refresh-fields"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${isAiGenerating ? "animate-spin" : ""}`}
                    style={{ color: "#F5F3FF" }}
                  />
                </button>
              ) : (
                <div className="w-8" />
              )}
            </div>

            {/* 확장된 내용 */}
            {isPlotExpanded && (
              <div
                className="flex-1 overflow-y-auto px-4 pt-3 pb-4"
                style={{
                  touchAction: "pan-y",
                  WebkitOverflowScrolling: "touch",
                  overscrollBehavior: "contain",
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {isAiGenerating ? (
                  /* AI 생성 중 상태 */
                  <div className="flex flex-col items-center justify-center py-8 space-y-4">
                    <div className="relative">
                      <div className="w-12 h-12 border-4 border-[#d4708a] border-t-[#8a4060] rounded-full animate-spin" />
                    </div>
                    <div className="text-center">
                      <p className="text-[#F5F1FF] font-bold text-lg">
                        {t("callnask:myDeluHome.plot.generating")}
                      </p>
                      <p className="text-[#8a4060] text-sm mt-1">
                        {t("callnask:myDeluHome.plot.generatingStory", {
                          characters: characters.join(", "),
                        })}
                      </p>
                    </div>
                  </div>
                ) : (
                  /* 3개 입력 필드 */
                  <div className="text-[#F5F1FF] text-sm space-y-4">
                    {/* 줄거리 필드 — Primary variant */}
                    <div>
                      <UnifiedInput
                        multiline
                        autoGrow
                        fieldId="input-plot-summary"
                        label={t("callnask:myDeluHome.plot.summaryLabel")}
                        value={plotFields.plotSummary}
                        onChange={(e) =>
                          setPlotFields((prev) => ({
                            ...prev,
                            plotSummary: e.target.value,
                          }))
                        }
                        placeholder={t(
                          "callnask:myDeluHome.plot.summaryPlaceholder",
                        )}
                        rows={3}
                        className="min-h-[96px] text-[15px] shadow-[0_8px_20px_rgba(0,0,0,0.35)]"
                        onFocus={() => {
                          if (import.meta.env.DEV)
                            console.log(
                              "[UI] unified_input_applied field=opening ok=true",
                            );
                        }}
                      />
                    </div>

                    {/* 꼭 보고 싶은 장면 필드 — Standard */}
                    <div>
                      <UnifiedInput
                        multiline
                        autoGrow
                        fieldId="input-key-scene"
                        label={t("callnask:myDeluHome.plot.keySceneLabel")}
                        value={plotFields.keyScene}
                        onChange={(e) =>
                          setPlotFields((prev) => ({
                            ...prev,
                            keyScene: e.target.value,
                          }))
                        }
                        placeholder={t(
                          "callnask:myDeluHome.plot.keyScenePlaceholder",
                        )}
                        rows={3}
                        className="min-h-[96px] shadow-[0_8px_20px_rgba(0,0,0,0.35)]"
                        onFocus={() => {
                          if (import.meta.env.DEV)
                            console.log(
                              "[UI] unified_input_applied field=scene ok=true",
                            );
                        }}
                      />
                    </div>

                    {/* 텐션 필드 — Compact */}
                    <div>
                      <UnifiedInput
                        multiline
                        autoGrow
                        fieldId="input-tension"
                        label={t("callnask:myDeluHome.plot.tensionLabel")}
                        value={plotFields.tension}
                        onChange={(e) =>
                          setPlotFields((prev) => ({
                            ...prev,
                            tension: e.target.value,
                          }))
                        }
                        placeholder={t(
                          "callnask:myDeluHome.plot.tensionPlaceholder",
                        )}
                        rows={2}
                        className="min-h-[60px] py-2.5 shadow-[0_8px_20px_rgba(0,0,0,0.35)]"
                        onFocus={() => {
                          if (import.meta.env.DEV)
                            console.log(
                              "[UI] unified_input_applied field=tone ok=true",
                            );
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* V686 Alpha: "이런 이야기가 나와요" 비활성화 */}

      {/* V658: 하단 CTA - Apple HIG 44px+ 터치 타겟 */}
      <div
        className="fixed bottom-0 left-0 right-0 z-40 bg-[#151733] flex transition-all duration-200"
        style={{
          padding: isKeyboardOpen
            ? "4px 8px"
            : "var(--space-md) var(--space-lg)",
          paddingBottom: isKeyboardOpen
            ? "4px"
            : "max(var(--space-md), env(safe-area-inset-bottom))",
          gap: isKeyboardOpen ? "8px" : "var(--space-md)",
          boxShadow: "0 -4px 20px rgba(0,0,0,0.4)",
        }}
      >
        {/* 보관함 버튼 - 44px 터치 타겟 유지 */}
        <button
          type="button"
          onClick={onOpenStorage}
          className="flex-shrink-0 text-[#07210F] font-medium transition-all touch-target"
          style={{
            background: "#22C55E",
            borderRadius: isKeyboardOpen ? "10px" : "var(--radius-lg)",
            boxShadow: isKeyboardOpen ? "none" : "0 6px 16px rgba(0,0,0,0.35)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            height: isKeyboardOpen ? "44px" : "var(--cta-h)",
            minWidth: isKeyboardOpen ? "44px" : "auto",
            paddingLeft: isKeyboardOpen ? "0" : "var(--space-xl)",
            paddingRight: isKeyboardOpen ? "0" : "var(--space-xl)",
            fontSize: "var(--cta-text)",
          }}
          data-testid="button-storage"
        >
          {isKeyboardOpen ? "📚" : t("callnask:myDeluHome.storageButton")}
        </button>

        {/* 나만의 소설 만들기 버튼 */}
        <button
          type="button"
          onClick={handleCreateNovel}
          disabled={!hasMinCharacters || isGenerating}
          className="flex-1 font-bold transition-all touch-target"
          style={{
            borderRadius: isKeyboardOpen ? "10px" : "var(--radius-lg)",
            background:
              hasMinCharacters && !isGenerating
                ? "#FF2D8D"
                : "rgba(245,241,255,0.12)",
            color:
              hasMinCharacters && !isGenerating
                ? "#FFFFFF"
                : "rgba(245,241,255,0.35)",
            boxShadow:
              hasMinCharacters && !isGenerating && !isKeyboardOpen
                ? "0 6px 20px rgba(255,45,141,0.25), 0 6px 16px rgba(0,0,0,0.35)"
                : "none",
            cursor:
              hasMinCharacters && !isGenerating ? "pointer" : "not-allowed",
            height: isKeyboardOpen ? "44px" : "var(--cta-h)",
            fontSize: "var(--cta-text)",
          }}
          data-testid="button-create-novel"
        >
          {isGenerating
            ? t("callnask:myDeluHome.creatingButton")
            : t("callnask:myDeluHome.createButton")}
        </button>
      </div>

      {/* V658: CTA 공간 확보용 스페이서 */}
      <div
        className="flex-shrink-0"
        style={{
          height: isKeyboardOpen
            ? "56px"
            : "calc(var(--cta-h) + var(--space-lg) + env(safe-area-inset-bottom))",
        }}
      />

      {/* V656: Bottom Sheet for dropdown (compact/phone) */}
      {isBottomSheetOpen && bottomSheetOptions && (
        <div
          className="fixed inset-0 z-[99999] flex items-end"
          onClick={() => setIsBottomSheetOpen(false)}
        >
          <div className="absolute inset-0 bg-black/60" />
          <div
            className="relative w-full bg-[#1A1D35] rounded-t-3xl max-h-[60vh] overflow-hidden animate-slide-up"
            onClick={(e) => e.stopPropagation()}
            style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
          >
            <div className="p-4 border-b border-white/10">
              <div className="w-10 h-1 bg-white/30 rounded-full mx-auto mb-3" />
              <h3 className="text-white text-lg font-medium text-center">
                {bottomSheetOptions.label}
              </h3>
            </div>
            <div className="overflow-y-auto max-h-[45vh] p-2">
              {bottomSheetOptions.options
                .filter((o) => o.value !== "custom")
                .map((option) => {
                  const isSelected = option.value === bottomSheetOptions.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        bottomSheetOptions.onChange(option.value);
                        setIsBottomSheetOpen(false);
                      }}
                      className="w-full px-4 py-3 text-left text-base rounded-xl mb-1 transition-colors"
                      style={{
                        background: isSelected
                          ? "rgba(181,107,255,0.2)"
                          : "transparent",
                        color: isSelected ? "#FFCC00" : "#F5F1FF",
                      }}
                    >
                      {(() => {
                        const searchOrder = [
                          "trope",
                          "location",
                          "time",
                          "hook",
                          "tone",
                          "relationship",
                        ];
                        for (const category of searchOrder) {
                          const key = `callnask:myDeluHome.settingsOptions.${category}.${option.value}`;
                          if (i18n.exists(key)) return t(key);
                        }
                        return t(option.labelKey);
                      })()}
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* V686: FeaturedBottomSheet 일시 비활성화 - 별도 요청 시 재활성화 */}
      {/* <FeaturedBottomSheet isAdultOn={isAdultOn} /> */}
      <SampleStoryModal
        isOpen={isSampleStoryOpen}
        onClose={() => setIsSampleStoryOpen(false)}
      />

      {/* V686 Alpha: 간단 "+나" 이름 입력 모달 */}
      {isSimpleMeModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center"
            style={{ background: "rgba(0,0,0,0.6)" }}
            onClick={() => {
              setIsSimpleMeModalOpen(false);
              setSimpleMeNameInput("");
            }}
          >
            <div
              className="bg-[#1E1F3B] rounded-2xl p-6 mx-4 w-full max-w-xs shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-white">
                  {meTexts.modalTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setIsSimpleMeModalOpen(false);
                    setSimpleMeNameInput("");
                  }}
                  className="text-slate-400 hover:text-white transition-colors"
                  data-testid="button-close-me-modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <input
                type="text"
                value={simpleMeNameInput}
                onChange={(e) => setSimpleMeNameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSimpleMeSave();
                }}
                placeholder={meTexts.modalPlaceholder}
                className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-xl text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none text-sm"
                autoFocus
                data-testid="input-me-name-alpha"
              />
              <p className="text-xs text-slate-400 mt-2 mb-4">
                {meTexts.modalDesc}
              </p>
              <button
                type="button"
                onClick={handleSimpleMeSave}
                disabled={!simpleMeNameInput.trim()}
                className={`w-full py-3 rounded-xl text-sm font-bold transition-all ${
                  simpleMeNameInput.trim()
                    ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:from-purple-600 hover:to-pink-600"
                    : "bg-slate-700 text-slate-500 cursor-not-allowed"
                }`}
                data-testid="button-save-me-alpha"
              >
                {meTexts.modalSave}
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

interface SettingDropdownProps {
  icon: string;
  label: string;
  dropdownId: string;
  value: string;
  options: readonly { value: string; labelKey: string }[];
  onChange: (value: string) => void;
  openDropdown: string | null;
  setOpenDropdown: (id: string | null) => void;
  scrollContainerRef?: React.RefObject<HTMLDivElement>;
}

function SettingDropdown({
  icon,
  label,
  dropdownId,
  value,
  options,
  onChange,
  openDropdown,
  setOpenDropdown,
  scrollContainerRef,
}: SettingDropdownProps) {
  const { t } = useTranslation();
  const isOpen = openDropdown === dropdownId;
  const isCustom = value === "custom" || (value?.startsWith("[직접]") ?? false);
  const [customText, setCustomText] = useState(
    value?.startsWith("[직접]") ? value.replace("[직접]", "") : "",
  );
  const [openUpward, setOpenUpward] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // 외부 클릭 시 드롭다운 닫기
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setOpenDropdown(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, setOpenDropdown]);

  // 드롭다운 방향 결정 (위/아래)
  // 기본적으로 아래로 열고, 아래 공간이 부족하고 위에 충분한 공간이 있을 때만 위로 열기
  useEffect(() => {
    if (isOpen && dropdownRef.current) {
      const rect = dropdownRef.current.getBoundingClientRect();
      const menuHeight = 180;
      // 플롯 카드 영역 고려 (하단 여백)
      const bottomOffset = 200;
      const spaceBelow = window.innerHeight - rect.bottom - bottomOffset;
      // 위쪽 공간: 장르 카드 헤더(약 80px) 이하로는 열지 않음
      const spaceAbove = rect.top - 100;

      // 아래 공간이 부족하고, 위에 충분한 공간이 있을 때만 위로 열기
      const shouldOpenUpward =
        spaceBelow < menuHeight && spaceAbove > menuHeight;
      setOpenUpward(shouldOpenUpward);
    }
  }, [isOpen]);

  const selectedOption = options.find((o) => o.value === value);

  // displayValue 결정: 선택된 옵션이 있으면 번역된 라벨, 없으면 빈 문자열
  const getDisplayValue = () => {
    if (isCustom) {
      return customText || t("callnask:myDeluHome.settings.customInput");
    }
    if (!value) {
      return ""; // 값이 없으면 빈 상태
    }
    if (selectedOption) {
      return t(selectedOption.labelKey);
    }
    // 옵션에 없는 값이면 scenarioOptions에서 번역 시도 (i18n.exists로 실제 존재 여부 확인)
    const tryCategories = [
      "trope",
      "location",
      "time",
      "hook",
      "tone",
      "relationship",
    ];
    for (const category of tryCategories) {
      const key = `callnask:scenarioOptions.${category}.${value}`;
      if (i18n.exists(key)) {
        return t(key);
      }
    }
    return ""; // 번역을 찾지 못하면 빈 상태
  };

  const displayValue = getDisplayValue();
  const hasSelectedValue = !!value && displayValue !== "";

  const handleToggle = () => {
    if (isOpen) {
      setOpenDropdown(null);
    } else {
      setOpenDropdown(dropdownId);
      setTimeout(() => {
        if (scrollContainerRef?.current && dropdownRef.current) {
          const container = scrollContainerRef.current;
          const dropdown = dropdownRef.current;
          const dropdownRect = dropdown.getBoundingClientRect();
          const containerRect = container.getBoundingClientRect();
          if (dropdownRect.bottom > containerRect.bottom - 200) {
            container.scrollTo({
              top: container.scrollTop + 150,
              behavior: "smooth",
            });
          }
        }
      }, 50);
    }
  };

  const handleCustomSelect = () => {
    onChange("custom");
    setOpenDropdown(null);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
  };

  const handleCustomInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    setCustomText(text);
    if (text) {
      onChange(`[직접]${text}`);
    } else {
      onChange("custom");
    }
  };

  return (
    <div className="space-y-1.5" ref={dropdownRef}>
      <div className="text-xs text-[#B8AFD1] flex items-center gap-1">
        <span>{icon}</span>
        <span>{label}</span>
      </div>
      <div className="relative">
        {isCustom ? (
          <div className="flex gap-1 items-start">
            <textarea
              ref={inputRef as React.RefObject<HTMLTextAreaElement>}
              value={customText}
              onChange={handleCustomInput}
              placeholder={t(
                "callnask:myDeluHome.settings.customInputPlaceholder",
              )}
              className="flex-1 px-4 py-3 text-sm font-medium focus:outline-none placeholder:text-[rgba(245,241,255,0.45)] resize-none"
              style={{
                background: "rgba(255,255,255,0.08)",
                color: "#F5F1FF",
                minHeight: "48px",
                maxHeight: "96px",
                borderRadius: "16px",
                boxShadow: "0 4px 12px rgba(0,0,0,0.30)",
              }}
              rows={1}
              onInput={(e) => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = "48px";
                target.style.height = Math.min(target.scrollHeight, 96) + "px";
              }}
              data-testid={`input-custom-${dropdownId}`}
              autoFocus
            />
            <button
              type="button"
              onClick={handleToggle}
              className="w-12 flex items-center justify-center transition-all flex-shrink-0"
              style={{
                background: "rgba(255,255,255,0.08)",
                minHeight: "48px",
                alignSelf: "stretch",
                borderRadius: "16px",
                boxShadow: isOpen
                  ? "0 0 0 2px #B56BFF, 0 0 0 6px rgba(181,107,255,0.18), 0 4px 12px rgba(0,0,0,0.30)"
                  : "0 4px 12px rgba(0,0,0,0.30)",
                color: isOpen ? "#B56BFF" : "rgba(245,241,255,0.70)",
              }}
              data-testid={`dropdown-${dropdownId}-toggle`}
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
              />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleToggle}
            className="w-full px-4 text-sm font-medium flex items-center justify-between transition-all"
            style={{
              background: "rgba(255,255,255,0.06)",
              minHeight: "48px",
              padding: "12px 16px",
              borderRadius: "16px",
              boxShadow: isOpen
                ? "0 0 0 2px #B56BFF, 0 0 0 6px rgba(181,107,255,0.18), 0 4px 12px rgba(0,0,0,0.30)"
                : "0 0 0 1px rgba(255,255,255,0.04), 0 4px 12px rgba(0,0,0,0.30)",
            }}
            data-testid={`dropdown-${dropdownId}`}
          >
            <span
              className={
                isCustom && customText
                  ? "text-left break-words whitespace-pre-wrap"
                  : "truncate"
              }
              style={{
                color: hasSelectedValue ? "#F5F1FF" : "rgba(245,241,255,0.45)",
                flex: 1,
                marginRight: "8px",
              }}
            >
              {displayValue}
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform flex-shrink-0 self-start mt-0.5 ${isOpen ? "rotate-180" : ""}`}
              style={{ color: isOpen ? "#B56BFF" : "rgba(245,241,255,0.70)" }}
            />
          </button>
        )}

        {isOpen && (
          <div
            ref={menuRef}
            className={`absolute left-0 right-0 rounded-lg ${
              openUpward ? "bottom-full mb-1" : "top-full mt-1"
            }`}
            style={{
              background: "#151733",
              boxShadow: "0 16px 40px rgba(0,0,0,0.55)",
              zIndex: 99999,
              maxHeight: "140px",
              overflowY: "scroll",
              WebkitOverflowScrolling: "touch",
            }}
          >
            {options
              .filter((o) => o.value !== "custom")
              .map((option) => {
                const isSelected = option.value === value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      onChange(option.value);
                      setOpenDropdown(null);
                      setCustomText("");
                    }}
                    className="w-full px-3 py-2.5 text-left text-sm transition-colors flex items-center gap-2"
                    style={{
                      background: isSelected
                        ? "rgba(181,107,255,0.18)"
                        : "transparent",
                      color: isSelected ? "#FFCC00" : "#F5F1FF",
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected)
                        e.currentTarget.style.background =
                          "rgba(181,107,255,0.12)";
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected)
                        e.currentTarget.style.background = isSelected
                          ? "rgba(181,107,255,0.18)"
                          : "transparent";
                    }}
                  >
                    {isSelected && (
                      <span style={{ color: "#FFCC00", fontSize: "10px" }}>
                        ●
                      </span>
                    )}
                    <span>{t(option.labelKey)}</span>
                  </button>
                );
              })}
            <button
              type="button"
              onClick={handleCustomSelect}
              className="w-full px-3 py-2.5 text-left text-sm transition-colors flex items-center gap-2"
              style={{
                background: isCustom ? "rgba(181,107,255,0.18)" : "transparent",
                color: isCustom ? "#FFCC00" : "#F5F1FF",
              }}
              onMouseEnter={(e) => {
                if (!isCustom)
                  e.currentTarget.style.background = "rgba(181,107,255,0.12)";
              }}
              onMouseLeave={(e) => {
                if (!isCustom)
                  e.currentTarget.style.background = isCustom
                    ? "rgba(181,107,255,0.18)"
                    : "transparent";
              }}
            >
              {isCustom && (
                <span style={{ color: "#FFCC00", fontSize: "10px" }}>●</span>
              )}
              <span>✏️ {t("callnask:myDeluHome.settings.customInput")}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// 장르/트롭/시대 한국어 매핑
function getPresetDescription(
  preset: GenrePreset,
  t: (key: string, options?: any) => string,
): string {
  const parts: string[] = [];

  if (preset.genre) {
    const key = `callnask:presetTags.genre.${preset.genre}`;
    const label = t(key, { defaultValue: preset.genre });
    if (label && label !== key) parts.push(label);
  }
  if (preset.trope) {
    const key = `callnask:presetTags.trope.${preset.trope}`;
    const label = t(key, { defaultValue: preset.trope });
    if (label && label !== key) parts.push(label);
  }
  if (preset.era) {
    const key = `callnask:presetTags.era.${preset.era}`;
    const label = t(key, { defaultValue: preset.era });
    if (label && label !== key) parts.push(label);
  }

  return parts.length > 0 ? parts.join(" · ") : "";
}
