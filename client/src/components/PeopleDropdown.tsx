import { useState, useRef, useEffect, useCallback } from "react";
import { User, Plus, Lock, ChevronDown, Heart, Pencil } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useUserPersona, type FavoriteCharacter } from "@/hooks/useUserPersona";
import { UserPersonaModal } from "@/components/UserPersonaModal";

const peopleI18n: Record<
  string,
  {
    btnLabel: string;
    btnMe: string;
    btnFav: string;
    optMe: string;
    optAddFav: string;
    lockRemaining: string;
    unlockBadge: string;
    favLockRow: string;
  }
> = {
  ko: {
    btnLabel: "+ 내 최애",
    btnMe: "+ 나",
    btnFav: "+ 최애",
    optMe: "나",
    optAddFav: "최애 추가",
    lockRemaining: "최애 해금까지 {n}편",
    unlockBadge: "+1",
    favLockRow: "다음 최애 해금까지 {n}편 남음",
  },
  en: {
    btnLabel: "+ my faves",
    btnMe: "+ Me",
    btnFav: "+ Faves",
    optMe: "Me",
    optAddFav: "My faves",
    lockRemaining: "{n} more to unlock",
    unlockBadge: "+1",
    favLockRow: "{n} more fics to unlock next faves",
  },
  jp: {
    btnLabel: "+ 推し",
    btnMe: "+ 自分",
    btnFav: "+ 推し",
    optMe: "自分",
    optAddFav: "推し追加",
    lockRemaining: "あと{n}作品で解放",
    unlockBadge: "+1",
    favLockRow: "次の推し解放まであと{n}作品",
  },
  zh: {
    btnLabel: "+ 我的本命",
    btnMe: "+ 我",
    btnFav: "+ 本命",
    optMe: "我",
    optAddFav: "本命角色",
    lockRemaining: "还需{n}篇解锁",
    unlockBadge: "+1",
    favLockRow: "下一个本命解锁还需{n}篇",
  },
  es: {
    btnLabel: "+ Mis favs",
    btnMe: "+ Yo",
    btnFav: "+ Favs",
    optMe: "Yo",
    optAddFav: "Mis favs",
    lockRemaining: "{n} más para desbloquear",
    unlockBadge: "+1",
    favLockRow: "{n} fics más para desbloquear siguiente fav",
  },
  pt: {
    btnLabel: "+ Meus favs",
    btnMe: "+ Eu",
    btnFav: "+ Favs",
    optMe: "Eu",
    optAddFav: "Meus favs",
    lockRemaining: "{n} para desbloquear",
    unlockBadge: "+1",
    favLockRow: "Mais {n} fics para desbloquear próximo fav",
  },
  ph: {
    btnLabel: "+ My faves",
    btnMe: "+ Me",
    btnFav: "+ Faves",
    optMe: "Ako",
    optAddFav: "My faves",
    lockRemaining: "{n} more to unlock",
    unlockBadge: "+1",
    favLockRow: "{n} more fics to unlock next fave",
  },
  th: {
    btnLabel: "+ ตัวโปรด",
    btnMe: "+ ฉัน",
    btnFav: "+ ตัวโปรด",
    optMe: "ฉัน",
    optAddFav: "เพิ่มตัวโปรด",
    lockRemaining: "อีก {n} เรื่องปลดล็อก",
    unlockBadge: "+1",
    favLockRow: "อีก {n} เรื่องปลดล็อกตัวโปรดถัดไป",
  },
  hi: {
    btnLabel: "+ मेरे पसंदीदा",
    btnMe: "+ मैं",
    btnFav: "+ पसंदीदा",
    optMe: "मैं",
    optAddFav: "पसंदीदा जोड़ें",
    lockRemaining: "{n} और अनलॉक करें",
    unlockBadge: "+1",
    favLockRow: "अगला अनलॉक करने के लिए {n} और फ़िक",
  },
  ru: {
    btnLabel: "+ Мои фавы",
    btnMe: "+ Я",
    btnFav: "+ Фавы",
    optMe: "Я",
    optAddFav: "Мои фавы",
    lockRemaining: "Ещё {n} до разблокировки",
    unlockBadge: "+1",
    favLockRow: "Ещё {n} фиков до разблокировки",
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
  const [isOpen, setIsOpen] = useState(false);
  const [showFavModal, setShowFavModal] = useState(false);
  const [showMeModal, setShowMeModal] = useState(false);
  const [splitClickSource, setSplitClickSource] = useState<"me" | "faves" | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const pendingMeAutoAddRef = useRef(false);

  const currentLang = i18n.language?.substring(0, 2) || "en";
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
    if (!showMeModal && pendingMeAutoAddRef.current && hasPersona && !hasMe) {
      pendingMeAutoAddRef.current = false;
      console.log(`${logTag} auto_add_me after_modal_save`);
      onToggleMe();
    }
  }, [showMeModal, hasPersona, hasMe, onToggleMe, logTag]);

  useEffect(() => {
    if (!isOpen) return;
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
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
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
    } else {
      onToggleMe();
    }
    console.log(
      `${logTag} toggle_character id=me name=나 nowSelected=${!hasMe}`,
    );
    setIsOpen(false);
  }, [hasPersona, hasMe, onEditMe, onToggleMe, logTag]);

  const handleFavRowClick = useCallback(
    (fav: FavoriteCharacter) => {
      const nowSelected = !isFavInChips(fav);
      onToggleFavorite(fav);
      console.log(
        `${logTag} toggle_character id=${fav.id} name=${fav.name} nowSelected=${nowSelected}`,
      );
      setIsOpen(false);
    },
    [onToggleFavorite, isFavInChips, logTag],
  );

  const handleEditClick = useCallback(
    (e: React.MouseEvent, type: "me" | "fav", fav?: FavoriteCharacter) => {
      e.stopPropagation();
      e.preventDefault();
      if (type === "me") {
        console.log(`${logTag} edit_character id=me name=나`);
        onEditMe();
      } else if (fav) {
        console.log(`${logTag} edit_character id=${fav.id} name=${fav.name}`);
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
        onToggleFavorite(created);
      }
    },
    [addFavorite, onToggleFavorite],
  );

  const favDropdownMenu = (
    <div
      className={`absolute top-full mt-1 z-[100] min-w-[260px] bg-slate-800 border border-slate-600 rounded-xl shadow-2xl overflow-hidden ${splitMode || fullWidth ? 'left-0 right-0' : 'right-0'}`}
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
            data-testid="text-fav-lock-remaining"
          >
            {dt.lockRemaining.replace("{n}", String(favRemaining))}
          </span>
        )}
      </button>
    </div>
  );

  if (splitMode) {
    const handleSplitClick = (source: "me" | "faves") => {
      console.log(`[UI][PEOPLE_DROPDOWN] open mode=${source}`);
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
      onToggleMe();
      console.log(`${logTag} toggle_character id=me name=나 nowSelected=${!hasMe}`);
      setIsOpen(false);
    };

    const handleMeEditSplit = (e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      console.log(`${logTag} edit_character id=me name=나`);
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
      }
    };

    const meSubText = !isMeCreated
      ? "먼저 만들어야 해요"
      : isMeSelectedInChips
        ? "추가됨"
        : "추가 가능";

    const meDropdownMenu = (
      <div
        className="absolute top-full mt-1 z-[100] min-w-[260px] bg-slate-800 border border-slate-600 rounded-xl shadow-2xl overflow-hidden left-0 right-0"
        data-testid="dropdown-me-menu"
      >
        <div
          role="button"
          tabIndex={0}
          onClick={handleMeRowClickSplit}
          onKeyDown={(e) => { if (e.key === "Enter") handleMeRowClickSplit(); }}
          className={`w-full flex items-center gap-3 px-4 py-3 text-sm transition-colors cursor-pointer select-none ${
            hasMe && hasPersona
              ? "bg-cyan-900/30 text-cyan-300"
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
            <span className="text-[10px] text-amber-400">설정 필요</span>
          )}
          {hasMe && hasPersona && (
            <span className="text-xs text-cyan-400">✓</span>
          )}
        </div>
      </div>
    );

    const favesDropdownMenu = (
      <div
        className="absolute top-full mt-1 z-[100] min-w-[260px] bg-slate-800 border border-slate-600 rounded-xl shadow-2xl overflow-hidden left-0 right-0"
        data-testid="dropdown-faves-menu"
      >
        {remainingToNextFavoriteSlot > 0 && (
          <div
            className="sticky top-0 z-10 bg-slate-700/90 backdrop-blur-sm px-4 py-2 text-[11px] text-amber-300 font-medium border-b border-slate-600"
            data-testid="text-fav-unlock-sticky"
          >
            {dt.favLockRow.replace("{n}", String(remainingToNextFavoriteSlot))}
          </div>
        )}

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

        {favorites.length > 0 && <div className="h-px bg-slate-700" />}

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
              data-testid="text-fav-lock-remaining"
            >
              {dt.lockRemaining.replace("{n}", String(favRemaining))}
            </span>
          )}
        </button>
      </div>
    );

    return (
      <>
        <div ref={dropdownRef} className="relative w-full" data-testid="people-split-buttons">
          <div className="flex gap-2 w-full">
            <button
              type="button"
              onClick={() => handleSplitClick("me")}
              className={`relative flex-1 flex items-center justify-center gap-1.5 rounded-full text-sm font-medium transition-all px-3 min-h-[44px]
                ${isMeSelectedInChips && isMeCreated
                  ? "bg-gradient-to-r from-cyan-500/40 to-blue-500/40 border border-cyan-400/60 text-cyan-300"
                  : "bg-gradient-to-r from-cyan-600/30 to-blue-600/30 border border-cyan-500/50 text-cyan-400 hover:from-cyan-500/40 hover:to-blue-500/40"
                }`}
              data-testid="button-people-me"
            >
              <User className="w-3.5 h-3.5" />
              <span>{dt.btnMe}</span>
              <span
                className={`text-[10px] ${isMeSelectedInChips ? "text-cyan-300" : "text-cyan-500"}`}
                data-testid="text-me-status"
              >
                {meSubText}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSplitClick("faves")}
              className="relative flex-1 flex items-center justify-center gap-1.5 rounded-full text-sm font-medium transition-all px-3 min-h-[44px]
                bg-gradient-to-r from-pink-600/30 to-purple-600/30 border border-pink-500/50 text-pink-400 hover:from-pink-500/40 hover:to-purple-500/40"
              data-testid="button-people-fav"
            >
              <Heart className="w-3.5 h-3.5" />
              <span>{dt.btnFav}</span>
              {remainingToNextFavoriteSlot > 0 ? (
                <span
                  className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-amber-500/80 text-white text-[10px] font-bold leading-none px-1"
                  data-testid="badge-fav-remaining"
                >
                  {remainingToNextFavoriteSlot}
                </span>
              ) : (
                <span
                  className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-green-500 text-white text-[10px] font-bold leading-none px-1"
                  data-testid="badge-fav-new"
                >
                  +1
                </span>
              )}
            </button>
          </div>

          {isOpen && splitClickSource === "me" && meDropdownMenu}
          {isOpen && splitClickSource === "faves" && favesDropdownMenu}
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
