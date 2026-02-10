import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { User, Plus, Lock, ChevronDown, Heart, Pencil } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useUserPersona, type FavoriteCharacter } from "@/hooks/useUserPersona";
import { UserPersonaModal } from "@/components/UserPersonaModal";
import { useToast } from "@/hooks/use-toast";

interface PeopleI18nEntry {
  btnLabel: string;
  btnMe: string;
  btnFav: string;
  btnMeCreate: string;
  btnFavCreate: string;
  optMe: string;
  optAddFav: string;
  lockRemaining: string;
  unlockBadge: string;
  unlockRemainingShort: string;
  unlockRemainingLong: string;
  favLockRow: string;
  meNeedSetup: string;
  meAdded: string;
  meAvailable: string;
  meSetupRequired: string;
  favLockedToast: string;
}

const peopleI18n: Record<string, PeopleI18nEntry> = {
  ko: {
    btnLabel: "+ 내 최애",
    btnMe: "+ 나",
    btnFav: "+ 최애",
    btnMeCreate: "나 만들기",
    btnFavCreate: "최애 만들기",
    optMe: "나",
    optAddFav: "최애 추가",
    lockRemaining: "최애 해금까지 {n}편",
    unlockBadge: "+1",
    unlockRemainingShort: "{n}편 남음",
    unlockRemainingLong: "최애 해금까지 {n}편",
    favLockRow: "다음 최애 해금까지 {n}편 남음",
    meNeedSetup: "먼저 만들어야 해요",
    meAdded: "추가됨",
    meAvailable: "추가 가능",
    meSetupRequired: "설정 필요",
    favLockedToast: "이야기를 {n}편 더 만들면 새 최애 슬롯이 열려요!",
  },
  en: {
    btnLabel: "+ my faves",
    btnMe: "+ Me",
    btnFav: "+ Faves",
    btnMeCreate: "Create Me",
    btnFavCreate: "Create Fave",
    optMe: "Me",
    optAddFav: "Add fave",
    lockRemaining: "{n} more to unlock",
    unlockBadge: "+1",
    unlockRemainingShort: "{n} left",
    unlockRemainingLong: "{n} more to unlock fave",
    favLockRow: "{n} more fics to unlock next fave",
    meNeedSetup: "Set up first",
    meAdded: "Added",
    meAvailable: "Available",
    meSetupRequired: "Setup needed",
    favLockedToast: "Create {n} more stories to unlock a new fave slot!",
  },
  ja: {
    btnLabel: "+ 推し",
    btnMe: "+ 自分",
    btnFav: "+ 推し",
    btnMeCreate: "自分を作る",
    btnFavCreate: "推しを作る",
    optMe: "自分",
    optAddFav: "推し追加",
    lockRemaining: "あと{n}作品で解放",
    unlockBadge: "+1",
    unlockRemainingShort: "残り{n}作",
    unlockRemainingLong: "推し解放まであと{n}作品",
    favLockRow: "次の推し解放まであと{n}作品",
    meNeedSetup: "先に作成してね",
    meAdded: "追加済み",
    meAvailable: "追加可能",
    meSetupRequired: "設定が必要",
    favLockedToast: "あと{n}作品で新しい推し枠が開放されます！",
  },
  jp: {
    btnLabel: "+ 推し",
    btnMe: "+ 自分",
    btnFav: "+ 推し",
    btnMeCreate: "自分を作る",
    btnFavCreate: "推しを作る",
    optMe: "自分",
    optAddFav: "推し追加",
    lockRemaining: "あと{n}作品で解放",
    unlockBadge: "+1",
    unlockRemainingShort: "残り{n}作",
    unlockRemainingLong: "推し解放まであと{n}作品",
    favLockRow: "次の推し解放まであと{n}作品",
    meNeedSetup: "先に作成してね",
    meAdded: "追加済み",
    meAvailable: "追加可能",
    meSetupRequired: "設定が必要",
    favLockedToast: "あと{n}作品で新しい推し枠が開放されます！",
  },
  zh: {
    btnLabel: "+ 我的本命",
    btnMe: "+ 我",
    btnFav: "+ 本命",
    btnMeCreate: "创建我",
    btnFavCreate: "创建本命",
    optMe: "我",
    optAddFav: "添加本命",
    lockRemaining: "还需{n}篇解锁",
    unlockBadge: "+1",
    unlockRemainingShort: "还需{n}篇",
    unlockRemainingLong: "本命解锁还需{n}篇",
    favLockRow: "下一个本命解锁还需{n}篇",
    meNeedSetup: "需要先创建",
    meAdded: "已添加",
    meAvailable: "可添加",
    meSetupRequired: "需要设置",
    favLockedToast: "再创作{n}篇故事即可解锁新本命位！",
  },
  "zh-Hans": {
    btnLabel: "+ 我的本命",
    btnMe: "+ 我",
    btnFav: "+ 本命",
    btnMeCreate: "创建我",
    btnFavCreate: "创建本命",
    optMe: "我",
    optAddFav: "添加本命",
    lockRemaining: "还需{n}篇解锁",
    unlockBadge: "+1",
    unlockRemainingShort: "还需{n}篇",
    unlockRemainingLong: "本命解锁还需{n}篇",
    favLockRow: "下一个本命解锁还需{n}篇",
    meNeedSetup: "需要先创建",
    meAdded: "已添加",
    meAvailable: "可添加",
    meSetupRequired: "需要设置",
    favLockedToast: "再创作{n}篇故事即可解锁新本命位！",
  },
  "zh-Hant": {
    btnLabel: "+ 我的本命",
    btnMe: "+ 我",
    btnFav: "+ 本命",
    btnMeCreate: "建立我",
    btnFavCreate: "建立本命",
    optMe: "我",
    optAddFav: "新增本命",
    lockRemaining: "還需{n}篇解鎖",
    unlockBadge: "+1",
    unlockRemainingShort: "還需{n}篇",
    unlockRemainingLong: "本命解鎖還需{n}篇",
    favLockRow: "下一個本命解鎖還需{n}篇",
    meNeedSetup: "需要先建立",
    meAdded: "已新增",
    meAvailable: "可新增",
    meSetupRequired: "需要設定",
    favLockedToast: "再創作{n}篇故事即可解鎖新本命位！",
  },
  es: {
    btnLabel: "+ Mis favs",
    btnMe: "+ Yo",
    btnFav: "+ Favs",
    btnMeCreate: "Crear Yo",
    btnFavCreate: "Crear Fav",
    optMe: "Yo",
    optAddFav: "Añadir fav",
    lockRemaining: "{n} más para desbloquear",
    unlockBadge: "+1",
    unlockRemainingShort: "faltan {n}",
    unlockRemainingLong: "{n} más para desbloquear fav",
    favLockRow: "{n} fics más para desbloquear siguiente fav",
    meNeedSetup: "Configura primero",
    meAdded: "Añadido",
    meAvailable: "Disponible",
    meSetupRequired: "Configuración necesaria",
    favLockedToast: "¡Crea {n} historias más para desbloquear un nuevo fav!",
  },
  fr: {
    btnLabel: "+ Mes favs",
    btnMe: "+ Moi",
    btnFav: "+ Favs",
    btnMeCreate: "Créer Moi",
    btnFavCreate: "Créer Fav",
    optMe: "Moi",
    optAddFav: "Ajouter fav",
    lockRemaining: "Encore {n} pour débloquer",
    unlockBadge: "+1",
    unlockRemainingShort: "encore {n}",
    unlockRemainingLong: "Encore {n} pour débloquer fav",
    favLockRow: "Encore {n} fics pour débloquer le prochain fav",
    meNeedSetup: "À créer d'abord",
    meAdded: "Ajouté",
    meAvailable: "Disponible",
    meSetupRequired: "Configuration requise",
    favLockedToast: "Créez {n} histoires de plus pour débloquer un nouveau fav !",
  },
  de: {
    btnLabel: "+ Meine Favs",
    btnMe: "+ Ich",
    btnFav: "+ Favs",
    btnMeCreate: "Ich erstellen",
    btnFavCreate: "Fav erstellen",
    optMe: "Ich",
    optAddFav: "Fav hinzufügen",
    lockRemaining: "Noch {n} zum Freischalten",
    unlockBadge: "+1",
    unlockRemainingShort: "noch {n}",
    unlockRemainingLong: "Noch {n} zum Freischalten",
    favLockRow: "Noch {n} Fics bis zum nächsten Fav",
    meNeedSetup: "Erst erstellen",
    meAdded: "Hinzugefügt",
    meAvailable: "Verfügbar",
    meSetupRequired: "Einrichtung nötig",
    favLockedToast: "Erstelle noch {n} Geschichten, um einen neuen Fav freizuschalten!",
  },
  pt: {
    btnLabel: "+ Meus favs",
    btnMe: "+ Eu",
    btnFav: "+ Favs",
    btnMeCreate: "Criar Eu",
    btnFavCreate: "Criar Fav",
    optMe: "Eu",
    optAddFav: "Adicionar fav",
    lockRemaining: "{n} para desbloquear",
    unlockBadge: "+1",
    unlockRemainingShort: "faltam {n}",
    unlockRemainingLong: "{n} para desbloquear fav",
    favLockRow: "Mais {n} fics para desbloquear próximo fav",
    meNeedSetup: "Crie primeiro",
    meAdded: "Adicionado",
    meAvailable: "Disponível",
    meSetupRequired: "Configuração necessária",
    favLockedToast: "Crie mais {n} histórias para desbloquear um novo fav!",
  },
  "pt-BR": {
    btnLabel: "+ Meus favs",
    btnMe: "+ Eu",
    btnFav: "+ Favs",
    btnMeCreate: "Criar Eu",
    btnFavCreate: "Criar Fav",
    optMe: "Eu",
    optAddFav: "Adicionar fav",
    lockRemaining: "{n} para desbloquear",
    unlockBadge: "+1",
    unlockRemainingShort: "faltam {n}",
    unlockRemainingLong: "{n} para desbloquear fav",
    favLockRow: "Mais {n} fics para desbloquear próximo fav",
    meNeedSetup: "Crie primeiro",
    meAdded: "Adicionado",
    meAvailable: "Disponível",
    meSetupRequired: "Configuração necessária",
    favLockedToast: "Crie mais {n} histórias para desbloquear um novo fav!",
  },
  it: {
    btnLabel: "+ I miei pref",
    btnMe: "+ Io",
    btnFav: "+ Pref",
    btnMeCreate: "Crea Io",
    btnFavCreate: "Crea Pref",
    optMe: "Io",
    optAddFav: "Aggiungi pref",
    lockRemaining: "Ancora {n} per sbloccare",
    unlockBadge: "+1",
    unlockRemainingShort: "ancora {n}",
    unlockRemainingLong: "Ancora {n} per sbloccare pref",
    favLockRow: "Ancora {n} fic per sbloccare il prossimo pref",
    meNeedSetup: "Prima crea",
    meAdded: "Aggiunto",
    meAvailable: "Disponibile",
    meSetupRequired: "Configurazione necessaria",
    favLockedToast: "Crea altre {n} storie per sbloccare un nuovo pref!",
  },
  ru: {
    btnLabel: "+ Мои фавы",
    btnMe: "+ Я",
    btnFav: "+ Фавы",
    btnMeCreate: "Создать Я",
    btnFavCreate: "Создать Фав",
    optMe: "Я",
    optAddFav: "Добавить фав",
    lockRemaining: "Ещё {n} до разблокировки",
    unlockBadge: "+1",
    unlockRemainingShort: "ещё {n}",
    unlockRemainingLong: "Ещё {n} до разблокировки фава",
    favLockRow: "Ещё {n} фиков до разблокировки",
    meNeedSetup: "Сначала создайте",
    meAdded: "Добавлен",
    meAvailable: "Доступен",
    meSetupRequired: "Нужна настройка",
    favLockedToast: "Создайте ещё {n} историй, чтобы разблокировать нового фава!",
  },
  ph: {
    btnLabel: "+ My faves",
    btnMe: "+ Me",
    btnFav: "+ Faves",
    btnMeCreate: "Create Me",
    btnFavCreate: "Create Fave",
    optMe: "Ako",
    optAddFav: "Add fave",
    lockRemaining: "{n} more to unlock",
    unlockBadge: "+1",
    unlockRemainingShort: "{n} left",
    unlockRemainingLong: "{n} more to unlock fave",
    favLockRow: "{n} more fics to unlock next fave",
    meNeedSetup: "Set up first",
    meAdded: "Added",
    meAvailable: "Available",
    meSetupRequired: "Setup needed",
    favLockedToast: "Create {n} more stories to unlock a new fave slot!",
  },
  th: {
    btnLabel: "+ ตัวโปรด",
    btnMe: "+ ฉัน",
    btnFav: "+ ตัวโปรด",
    btnMeCreate: "สร้างฉัน",
    btnFavCreate: "สร้างตัวโปรด",
    optMe: "ฉัน",
    optAddFav: "เพิ่มตัวโปรด",
    lockRemaining: "อีก {n} เรื่องปลดล็อก",
    unlockBadge: "+1",
    unlockRemainingShort: "อีก {n}",
    unlockRemainingLong: "อีก {n} เรื่องปลดล็อก",
    favLockRow: "อีก {n} เรื่องปลดล็อกตัวโปรดถัดไป",
    meNeedSetup: "ต้องสร้างก่อน",
    meAdded: "เพิ่มแล้ว",
    meAvailable: "เพิ่มได้",
    meSetupRequired: "ต้องตั้งค่า",
    favLockedToast: "สร้างอีก {n} เรื่องเพื่อปลดล็อกตัวโปรดใหม่!",
  },
  hi: {
    btnLabel: "+ मेरे पसंदीदा",
    btnMe: "+ मैं",
    btnFav: "+ पसंदीदा",
    btnMeCreate: "मैं बनाएं",
    btnFavCreate: "पसंदीदा बनाएं",
    optMe: "मैं",
    optAddFav: "पसंदीदा जोड़ें",
    lockRemaining: "{n} और अनलॉक करें",
    unlockBadge: "+1",
    unlockRemainingShort: "{n} बाकी",
    unlockRemainingLong: "पसंदीदा अनलॉक तक {n} और",
    favLockRow: "अगला अनलॉक करने के लिए {n} और फ़िक",
    meNeedSetup: "पहले बनाएं",
    meAdded: "जोड़ा गया",
    meAvailable: "उपलब्ध",
    meSetupRequired: "सेटअप आवश्यक",
    favLockedToast: "नया पसंदीदा स्लॉट अनलॉक करने के लिए {n} और कहानियाँ बनाएं!",
  },
  vi: {
    btnLabel: "+ Yêu thích",
    btnMe: "+ Tôi",
    btnFav: "+ Yêu thích",
    btnMeCreate: "Tạo Tôi",
    btnFavCreate: "Tạo Yêu thích",
    optMe: "Tôi",
    optAddFav: "Thêm yêu thích",
    lockRemaining: "Còn {n} để mở khoá",
    unlockBadge: "+1",
    unlockRemainingShort: "còn {n}",
    unlockRemainingLong: "Còn {n} để mở khoá yêu thích",
    favLockRow: "Còn {n} truyện để mở khoá yêu thích tiếp theo",
    meNeedSetup: "Hãy tạo trước",
    meAdded: "Đã thêm",
    meAvailable: "Có thể thêm",
    meSetupRequired: "Cần thiết lập",
    favLockedToast: "Tạo thêm {n} truyện để mở khoá ô yêu thích mới!",
  },
};

interface PeopleDropdownProps {
  onToggleMe: () => void;
  onToggleFavorite: (fav: FavoriteCharacter) => void;
  onEditMe: () => void;
  onEditFavorite: (fav: FavoriteCharacter) => void;
  onAddNewFavorite: () => void;
  hasMe: boolean;
  hasPersona: boolean;
  selectedChips: string[];
  personaAlias?: string;
  compact?: boolean;
  fullWidth?: boolean;
  splitMode?: boolean;
  logContext?: string;
  onOpenChange?: (open: boolean) => void;
}

export function PeopleDropdown({
  onToggleMe,
  onToggleFavorite,
  onEditMe,
  onEditFavorite,
  onAddNewFavorite,
  hasMe,
  hasPersona,
  selectedChips,
  personaAlias,
  compact = false,
  fullWidth = false,
  splitMode = false,
  logContext,
  onOpenChange,
}: PeopleDropdownProps) {
  const { i18n } = useTranslation();
  const {
    canAddFavorite,
    favRemaining,
    favorites,
    fanficsCreated,
    remainingForNext,
    favUnlockCount,
    maxTraitsAllowed,
    persona,
    addFavorite,
  } = useUserPersona();
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [showFavModal, setShowFavModal] = useState(false);
  const [showMeModal, setShowMeModal] = useState(false);
  const [splitClickSource, setSplitClickSource] = useState<"me" | "faves" | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const portalMenuRef = useRef<HTMLDivElement>(null);
  const pendingMeAutoAddRef = useRef(false);
  const [portalPos, setPortalPos] = useState<{ top: number; left: number; width: number } | null>(null);

  const rawLang = i18n.language || "en";
  const currentLang = peopleI18n[rawLang] ? rawLang
    : peopleI18n[rawLang.substring(0, 2)] ? rawLang.substring(0, 2)
    : "en";
  const dt = peopleI18n[currentLang] || peopleI18n.en;

  const availableFavSlots = Math.max(0, favUnlockCount - favorites.length);
  const availableKeywordSlots = Math.max(
    0,
    maxTraitsAllowed - persona.personalityTraits.length,
  );
  const totalAvailable = availableFavSlots + availableKeywordSlots;
  const renderPosition = splitMode ? "split_under_input" : fullWidth ? "under_input" : "header_right";
  const logTag = logContext
    ? `[UI][PEOPLE_MENU][${logContext}]`
    : `[UI][PEOPLE_MENU]`;

  const isMeCreated = hasPersona;
  const isMeSelectedInChips = hasMe;
  const favoriteSlotsUnlocked = favUnlockCount;
  const favoritesCreatedCount = favorites.length;
  const remainingToNextFavoriteSlot = favRemaining;

  const isFavInChips = useCallback(
    (fav: FavoriteCharacter) => {
      return selectedChips.includes(fav.name);
    },
    [selectedChips],
  );

  useEffect(() => {
    onOpenChange?.(isOpen);
  }, [isOpen, onOpenChange]);

  useEffect(() => {
    if (!showMeModal && pendingMeAutoAddRef.current && hasPersona && !hasMe) {
      pendingMeAutoAddRef.current = false;
      if (import.meta.env.DEV) console.log(`[UI][PEOPLE_CTA] saved target=me autoAdd=true`);
      onToggleMe();
    }
  }, [showMeModal, hasPersona, hasMe, onToggleMe]);

  useEffect(() => {
    if (!isOpen) {
      setPortalPos(null);
      return;
    }
    if (dropdownRef.current) {
      const rect = dropdownRef.current.getBoundingClientRect();
      setPortalPos({ top: rect.bottom + 4, left: rect.left, width: rect.width });
    }
    if (import.meta.env.DEV) {
      console.log(`[UI][PEOPLE_SPLIT] render_position=${renderPosition} splitMode=${splitMode}`);
      console.log(
        `[UI] unlock_status total=${fanficsCreated} availFav=${availableFavSlots} availKw=${availableKeywordSlots} totalAvailable=${totalAvailable} favUnlockCount=${favUnlockCount}`,
      );
      if (splitMode) {
        console.log(`[UI][ME_STATUS] created=${isMeCreated} selected=${isMeSelectedInChips}`);
        console.log(`[UI][FAV_STATUS] slotsUnlocked=${favoriteSlotsUnlocked} favoritesCreated=${favoritesCreatedCount} remainingToNext=${remainingToNextFavoriteSlot}`);
        if (splitClickSource === "faves") {
          console.log(`[UI][UNLOCK_VIEW] mode=faves totalFanfic=${fanficsCreated} remainingToNextFav=${remainingToNextFavoriteSlot} slotsUnlocked=${favoriteSlotsUnlocked} favoritesCreated=${favoritesCreatedCount}`);
        }
      }
    }
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(target) &&
        (!portalMenuRef.current || !portalMenuRef.current.contains(target))
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [
    isOpen,
    fanficsCreated,
    availableFavSlots,
    availableKeywordSlots,
    totalAvailable,
    favUnlockCount,
    logTag,
    splitMode,
    splitClickSource,
    isMeCreated,
    isMeSelectedInChips,
    favoriteSlotsUnlocked,
    favoritesCreatedCount,
    remainingToNextFavoriteSlot,
  ]);

  const handleMeRowClick = useCallback(() => {
    if (!hasPersona) {
      onEditMe();
      setIsOpen(false);
      return;
    }
    const alreadySelected = hasMe;
    if (import.meta.env.DEV) console.log(`[UI][PEOPLE_DD] pick id=me name=나 action=add alreadySelected=${alreadySelected}`);
    if (alreadySelected) {
      setIsOpen(false);
      return;
    }
    onToggleMe();
    setIsOpen(false);
  }, [hasPersona, hasMe, onEditMe, onToggleMe]);

  const handleFavRowClick = useCallback(
    (fav: FavoriteCharacter) => {
      const alreadySelected = isFavInChips(fav);
      if (import.meta.env.DEV) console.log(`[UI][PEOPLE_DD] pick id=${fav.id} name=${fav.name} action=add alreadySelected=${alreadySelected}`);
      if (alreadySelected) {
        setIsOpen(false);
        return;
      }
      onToggleFavorite(fav);
      setIsOpen(false);
    },
    [onToggleFavorite, isFavInChips],
  );

  const handleEditClick = useCallback(
    (e: React.MouseEvent, type: "me" | "fav", fav?: FavoriteCharacter) => {
      e.stopPropagation();
      e.preventDefault();
      if (type === "me") {
        if (import.meta.env.DEV) console.log(`${logTag} edit_character id=me name=나`);
        onEditMe();
      } else if (fav) {
        if (import.meta.env.DEV) console.log(`${logTag} edit_character id=${fav.id} name=${fav.name}`);
        onEditFavorite(fav);
      }
      setIsOpen(false);
    },
    [onEditMe, onEditFavorite, logTag],
  );

  const handleAddFavClick = useCallback(() => {
    if (!canAddFavorite) return;
    setIsOpen(false);
    onAddNewFavorite();
  }, [canAddFavorite, onAddNewFavorite]);

  const handleSaveFavorite = useCallback(
    (payload: { id?: string; name: string; traits: string[] }) => {
      const created = addFavorite({
        name: payload.name,
        traits: payload.traits,
      });
      if (created) {
        if (import.meta.env.DEV) console.log(`[UI][PEOPLE_CTA] saved target=fave autoAdd=true`);
        onToggleFavorite(created);
      }
    },
    [addFavorite, onToggleFavorite],
  );

  const favDropdownMenu = portalPos ? createPortal(
    <div
      ref={portalMenuRef}
      className="fixed z-[99990] min-w-[260px] bg-slate-800 border border-slate-600 rounded-xl shadow-2xl overflow-hidden"
      style={{ top: portalPos.top, left: portalPos.left, width: portalPos.width }}
      data-testid="dropdown-people-menu"
    >
      <div
        role="button"
        tabIndex={0}
        onClick={handleMeRowClick}
        onKeyDown={(e) => {
          if (e.key === "Enter") handleMeRowClick();
        }}
        className={`w-full flex items-center gap-3 px-4 py-3 text-sm transition-colors cursor-pointer select-none ${
          hasMe && hasPersona
            ? "bg-cyan-900/30 text-cyan-300"
            : "text-white hover:bg-slate-700"
        }`}
        data-testid="people-row-me"
      >
        <button
          type="button"
          onClick={(e) => handleEditClick(e, "me")}
          className="flex items-center justify-center w-[44px] h-[44px] -my-2 -ml-2 rounded-lg hover:bg-slate-600/50 transition-colors"
          data-testid="people-edit-me"
          aria-label="Edit me"
        >
          <Pencil className="w-3.5 h-3.5 text-slate-400" />
        </button>
        <span className="font-medium flex-1 text-left">{dt.optMe}</span>
        {hasPersona && personaAlias && (
          <span className="text-xs text-slate-400 truncate max-w-[80px] mr-1">
            {personaAlias}
          </span>
        )}
        {hasMe && hasPersona && (
          <span className="text-xs text-cyan-400">✓</span>
        )}
      </div>
      <div className="h-px bg-slate-700" />

      {favorites.map((fav) => {
        const isSelected = isFavInChips(fav);
        return (
          <div
            key={fav.id}
            role="button"
            tabIndex={0}
            onClick={() => handleFavRowClick(fav)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleFavRowClick(fav);
            }}
            className={`w-full flex items-center gap-3 px-4 py-3 text-sm transition-colors cursor-pointer select-none ${
              isSelected
                ? "bg-pink-900/20 text-pink-300"
                : "text-white hover:bg-slate-700"
            }`}
            data-testid={`people-row-fav-${fav.id}`}
          >
            <button
              type="button"
              onClick={(e) => handleEditClick(e, "fav", fav)}
              className="flex items-center justify-center w-[44px] h-[44px] -my-2 -ml-2 rounded-lg hover:bg-slate-600/50 transition-colors"
              data-testid={`people-edit-fav-${fav.id}`}
              aria-label={`Edit ${fav.name}`}
            >
              <Pencil className="w-3.5 h-3.5 text-slate-400" />
            </button>
            <span className="font-medium flex-1 text-left">
              {fav.name}
            </span>
            {fav.traits.length > 0 && (
              <span className="text-xs text-slate-400 truncate max-w-[80px] mr-1">
                {fav.traits.slice(0, 2).join(", ")}
              </span>
            )}
            {isSelected && (
              <span className="text-xs text-pink-400">✓</span>
            )}
          </div>
        );
      })}

      {favorites.length > 0 && <div className="h-px bg-slate-700" />}

      <button
        type="button"
        onClick={handleAddFavClick}
        disabled={!canAddFavorite}
        className={`w-full flex items-center gap-3 px-4 py-3 text-sm transition-colors ${
          canAddFavorite
            ? "text-pink-300 hover:bg-slate-700"
            : "text-slate-500 cursor-not-allowed"
        }`}
        data-testid="people-option-add-fav"
      >
        {canAddFavorite ? (
          <Plus className="w-4 h-4 flex-shrink-0" />
        ) : (
          <Lock className="w-4 h-4 flex-shrink-0 text-slate-500" />
        )}
        <span className="font-medium">{dt.optAddFav}</span>
        {canAddFavorite ? (
          <span
            className="ml-auto text-[10px] font-bold text-green-400 bg-green-500/20 px-1.5 py-0.5 rounded-full"
            data-testid="badge-new-fav-slot"
          >
            {dt.unlockBadge}
          </span>
        ) : (
          <span
            className="ml-auto flex-shrink-0 text-[10px] font-bold text-amber-400 bg-amber-500/20 px-1.5 py-0.5 rounded-full"
            title={dt.unlockRemainingLong.replace("{n}", String(favRemaining))}
            data-testid="text-fav-lock-remaining"
          >
            {dt.unlockRemainingShort.replace("{n}", String(favRemaining))}
          </span>
        )}
      </button>
    </div>,
    document.body
  ) : null;

  if (splitMode) {
    const handleSplitClick = (source: "me" | "faves") => {
      if (import.meta.env.DEV) console.log(`[UI][PEOPLE_DROPDOWN] open mode=${source}`);
      if (isOpen && splitClickSource === source) {
        setIsOpen(false);
      } else {
        setSplitClickSource(source);
        setIsOpen(true);
      }
    };

    const handleMeRowClickSplit = () => {
      if (!isMeCreated) {
        setIsOpen(false);
        pendingMeAutoAddRef.current = true;
        setShowMeModal(true);
        return;
      }
      const alreadySelected = hasMe;
      if (import.meta.env.DEV) console.log(`[UI][PEOPLE_DD] pick id=me name=나 action=add alreadySelected=${alreadySelected}`);
      if (alreadySelected) {
        setIsOpen(false);
        return;
      }
      onToggleMe();
      setIsOpen(false);
    };

    const handleMeEditSplit = (e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      if (import.meta.env.DEV) console.log(`${logTag} edit_character id=me name=나`);
      setIsOpen(false);
      if (!isMeCreated) {
        setShowMeModal(true);
      } else {
        onEditMe();
      }
    };

    const handleAddFavClickSplit = () => {
      setIsOpen(false);
      if (canAddFavorite) {
        setShowFavModal(true);
      } else {
        toast({
          title: dt.favLockedToast.replace("{n}", String(remainingToNextFavoriteSlot)),
        });
      }
    };

    const unifiedDropdownMenu = portalPos ? createPortal(
      <div
        ref={portalMenuRef}
        className="fixed z-[99990] min-w-[260px] bg-slate-800 border border-slate-600 rounded-xl shadow-2xl overflow-hidden"
        style={{ top: portalPos.top, left: portalPos.left, width: portalPos.width }}
        data-testid="dropdown-unified-menu"
      >
        <div
          role="button"
          tabIndex={0}
          onClick={handleMeRowClickSplit}
          onKeyDown={(e) => { if (e.key === "Enter") handleMeRowClickSplit(); }}
          className={`w-full flex items-center gap-3 px-4 py-3 text-sm transition-colors cursor-pointer select-none ${
            hasMe && hasPersona
              ? "bg-cyan-900/30 text-cyan-300"
              : splitClickSource === "me"
                ? "bg-slate-700/40 text-white hover:bg-slate-700"
                : "text-white hover:bg-slate-700"
          }`}
          data-testid="people-row-me"
        >
          <button
            type="button"
            onClick={handleMeEditSplit}
            className="flex items-center justify-center w-[44px] h-[44px] -my-2 -ml-2 rounded-lg hover:bg-slate-600/50 transition-colors"
            data-testid="people-edit-me"
            aria-label="Edit me"
          >
            <Pencil className="w-3.5 h-3.5 text-slate-400" />
          </button>
          <span className="font-medium flex-1 text-left">{dt.optMe}</span>
          {hasPersona && personaAlias && (
            <span className="text-xs text-slate-400 truncate max-w-[80px] mr-1">
              {personaAlias}
            </span>
          )}
          {!isMeCreated && (
            <span className="text-[10px] text-amber-400">{dt.meSetupRequired}</span>
          )}
          {hasMe && hasPersona && (
            <span className="text-xs text-cyan-400">✓</span>
          )}
        </div>

        <div className="h-px bg-slate-700" />

        {favorites.map((fav) => {
          const isSelected = isFavInChips(fav);
          return (
            <div
              key={fav.id}
              role="button"
              tabIndex={0}
              onClick={() => handleFavRowClick(fav)}
              onKeyDown={(e) => { if (e.key === "Enter") handleFavRowClick(fav); }}
              className={`w-full flex items-center gap-3 px-4 py-3 text-sm transition-colors cursor-pointer select-none ${
                isSelected
                  ? "bg-pink-900/20 text-pink-300"
                  : splitClickSource === "faves"
                    ? "bg-slate-700/40 text-white hover:bg-slate-700"
                    : "text-white hover:bg-slate-700"
              }`}
              data-testid={`people-row-fav-${fav.id}`}
            >
              <button
                type="button"
                onClick={(e) => handleEditClick(e, "fav", fav)}
                className="flex items-center justify-center w-[44px] h-[44px] -my-2 -ml-2 rounded-lg hover:bg-slate-600/50 transition-colors"
                data-testid={`people-edit-fav-${fav.id}`}
                aria-label={`Edit ${fav.name}`}
              >
                <Pencil className="w-3.5 h-3.5 text-slate-400" />
              </button>
              <span className="font-medium flex-1 text-left">{fav.name}</span>
              {fav.traits.length > 0 && (
                <span className="text-xs text-slate-400 truncate max-w-[80px] mr-1">
                  {fav.traits.slice(0, 2).join(", ")}
                </span>
              )}
              {isSelected && (
                <span className="text-xs text-pink-400">✓</span>
              )}
            </div>
          );
        })}

        {(favorites.length > 0 || !isMeCreated) && <div className="h-px bg-slate-700" />}

        <button
          type="button"
          onClick={handleAddFavClickSplit}
          className={`w-full flex items-center gap-3 px-4 py-3 text-sm transition-colors ${
            canAddFavorite
              ? "text-pink-300 hover:bg-slate-700"
              : "text-slate-500"
          }`}
          data-testid="people-option-add-fav"
        >
          {canAddFavorite ? (
            <Plus className="w-4 h-4 flex-shrink-0" />
          ) : (
            <Lock className="w-4 h-4 flex-shrink-0 text-slate-500" />
          )}
          <span className="font-medium">{dt.optAddFav}</span>
          {canAddFavorite ? (
            <span
              className="ml-auto text-[10px] font-bold text-green-400 bg-green-500/20 px-1.5 py-0.5 rounded-full"
              data-testid="badge-new-fav-slot"
            >
              {dt.unlockBadge}
            </span>
          ) : (
            <span
              className="ml-auto flex-shrink-0 text-[10px] font-bold text-amber-400 bg-amber-500/20 px-1.5 py-0.5 rounded-full"
              title={dt.unlockRemainingLong.replace("{n}", String(favRemaining))}
              data-testid="text-fav-lock-remaining"
            >
              {dt.unlockRemainingShort.replace("{n}", String(favRemaining))}
            </span>
          )}
        </button>

        {remainingToNextFavoriteSlot > 0 && (
          <div
            className="px-4 py-2 text-[11px] text-amber-300/70 font-medium border-t border-slate-700 bg-slate-800/80"
            title={dt.unlockRemainingLong.replace("{n}", String(remainingToNextFavoriteSlot))}
            data-testid="text-fav-unlock-sticky"
          >
            {dt.favLockRow.replace("{n}", String(remainingToNextFavoriteSlot))}
          </div>
        )}
      </div>,
      document.body
    ) : null;

    const meAdded = isMeSelectedInChips && isMeCreated;
    const allFavsInChips = favorites.length > 0 && favorites.every((f) => isFavInChips(f));
    const favFullyDone = allFavsInChips && !canAddFavorite;
    const hasAnyFave = favorites.length > 0;
    const meLabel = isMeCreated ? dt.btnMe : dt.btnMeCreate;
    const faveLabel = hasAnyFave ? dt.btnFav : dt.btnFavCreate;

    if (import.meta.env.DEV) {
      console.log(`[UI][PEOPLE_CTA] state hasMyPersona=${isMeCreated} hasAnyFave=${hasAnyFave} lang=${currentLang}`);
      console.log(`[UI][PEOPLE_CTA] render meLabel="${meLabel}" faveLabel="${faveLabel}"`);
      console.log(`[UI][PEOPLE_BTN] meAdded=${meAdded} favAddedCount=${favorites.filter((f) => isFavInChips(f)).length} favTotal=${favorites.length} remainingToUnlockFav=${remainingToNextFavoriteSlot}`);
    }

    const handleSegmentClick = (source: "me" | "faves") => {
      if (source === "me") {
        if (import.meta.env.DEV) console.log(`[UI][PEOPLE_CTA] click target=me hasMyPersona=${isMeCreated}`);
        if (!isMeCreated) {
          pendingMeAutoAddRef.current = true;
          setShowMeModal(true);
          return;
        }
      }
      if (source === "faves") {
        if (import.meta.env.DEV) console.log(`[UI][PEOPLE_CTA] click target=fave hasAnyFave=${hasAnyFave}`);
        if (!hasAnyFave) {
          if (canAddFavorite) {
            setShowFavModal(true);
          } else {
            toast({
              title: dt.favLockedToast.replace("{n}", String(remainingToNextFavoriteSlot)),
              variant: "destructive",
            });
          }
          return;
        }
      }
      handleSplitClick(source);
    };

    return (
      <>
        <div ref={dropdownRef} className="relative w-full" data-testid="people-split-buttons">
          <div
            className="flex w-full bg-slate-700/80 overflow-hidden"
            style={{ borderRadius: "4px" }}
          >
            <button
              type="button"
              onClick={() => handleSegmentClick("me")}
              className={`flex-1 flex items-center justify-center gap-1.5 text-sm font-medium transition-all min-h-[44px] px-3 ${
                meAdded
                  ? "bg-slate-900/60 text-slate-500"
                  : "text-white hover:bg-slate-600/60 active:bg-slate-600/80"
              } ${isOpen && splitClickSource === "me" && !meAdded ? "bg-slate-600/50" : ""}`}
              data-testid="button-people-me"
            >
              <User className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{meLabel}</span>
              {meAdded && (
                <span className="text-[10px] text-slate-600" data-testid="text-me-status">✓</span>
              )}
              {isMeCreated && (
                <ChevronDown className={`w-3 h-3 flex-shrink-0 transition-transform ${isOpen && splitClickSource === "me" ? "rotate-180" : ""}`} />
              )}
            </button>

            <div className="w-px bg-slate-500/60 my-2" />

            <button
              type="button"
              onClick={() => handleSegmentClick("faves")}
              className={`flex-1 flex items-center justify-center gap-1.5 text-sm font-medium transition-all min-h-[44px] px-3 ${
                favFullyDone
                  ? "bg-slate-900/60 text-slate-500"
                  : "text-white hover:bg-slate-600/60 active:bg-slate-600/80"
              } ${isOpen && splitClickSource === "faves" && !favFullyDone ? "bg-slate-600/50" : ""}`}
              data-testid="button-people-fav"
            >
              <Heart className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{faveLabel}</span>
              {availableFavSlots > 0 && (
                <span
                  className="text-[10px] font-bold text-green-400 bg-green-500/20 px-1.5 py-0.5 rounded-sm"
                  data-testid="badge-fav-available"
                >
                  {availableFavSlots}
                </span>
              )}
              {hasAnyFave && (
                <ChevronDown className={`w-3 h-3 flex-shrink-0 transition-transform ${isOpen && splitClickSource === "faves" ? "rotate-180" : ""}`} />
              )}
            </button>
          </div>

          {isOpen && unifiedDropdownMenu}
        </div>

        <UserPersonaModal
          open={showMeModal}
          onOpenChange={setShowMeModal}
          mode="me"
        />
        <UserPersonaModal
          open={showFavModal}
          onOpenChange={setShowFavModal}
          mode="favorite"
          onSaveFavorite={handleSaveFavorite}
        />
      </>
    );
  }

  return (
    <>
      <div ref={dropdownRef} className={`relative ${fullWidth ? 'w-full' : ''}`} data-testid="people-dropdown">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={`relative flex items-center gap-1.5 rounded-full text-sm font-medium transition-all
            bg-gradient-to-r from-cyan-600/30 to-blue-600/30 border border-cyan-500/50 text-cyan-400 hover:from-cyan-500/40 hover:to-blue-500/40
            ${fullWidth ? "w-full justify-center px-3 py-2" : compact ? "w-9 h-9 justify-center" : "px-3 py-1.5"}
          `}
          data-testid="button-people"
        >
          <User className={compact ? "w-5 h-5" : "w-3.5 h-3.5"} />
          {!compact && (
            <>
              <span>{dt.btnLabel}</span>
              <ChevronDown
                className={`w-3 h-3 transition-transform ${isOpen ? "rotate-180" : ""}`}
              />
            </>
          )}
          {totalAvailable > 0 && (
            <span
              className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-amber-500 text-white text-[10px] font-bold leading-none px-1"
              data-testid="badge-people-available"
            >
              {totalAvailable}
            </span>
          )}
        </button>

        {isOpen && favDropdownMenu}
      </div>

      <UserPersonaModal
        open={showFavModal}
        onOpenChange={setShowFavModal}
        mode="favorite"
        onSaveFavorite={handleSaveFavorite}
      />
    </>
  );
}
