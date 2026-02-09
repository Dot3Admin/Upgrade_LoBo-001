import { useState, useRef, useEffect, useCallback } from 'react';
import { User, Plus, Lock, ChevronDown, Heart, Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useUserPersona, type FavoriteCharacter } from '@/hooks/useUserPersona';
import { UserPersonaModal } from '@/components/UserPersonaModal';

const peopleI18n: Record<string, {
  btnLabel: string;
  optMe: string;
  optAddFav: string;
  lockRemaining: string;
  unlockBadge: string;
  favLockRow: string;
}> = {
  ko: {
    btnLabel: '인물',
    optMe: '나',
    optAddFav: '+ 최애 추가',
    lockRemaining: '최애 해금까지 {n}편',
    unlockBadge: '+1',
    favLockRow: '다음 최애 해금까지 {n}편 남음',
  },
  en: {
    btnLabel: 'People',
    optMe: 'Me',
    optAddFav: '+ Add Favorite',
    lockRemaining: '{n} to unlock fav',
    unlockBadge: '+1',
    favLockRow: '{n} more fanfics to unlock next favorite',
  },
  jp: {
    btnLabel: '人物',
    optMe: '私',
    optAddFav: '+ 推し追加',
    lockRemaining: '推し解放まで{n}作品',
    unlockBadge: '+1',
    favLockRow: '次の推し解放まであと{n}作品',
  },
  zh: {
    btnLabel: '人物',
    optMe: '我',
    optAddFav: '+ 添加最爱',
    lockRemaining: '解锁最爱还需{n}篇',
    unlockBadge: '+1',
    favLockRow: '下一个最爱解锁还需{n}篇',
  },
  es: {
    btnLabel: 'Personajes',
    optMe: 'Yo',
    optAddFav: '+ Añadir Favorito',
    lockRemaining: '{n} para favorito',
    unlockBadge: '+1',
    favLockRow: '{n} fanfics más para desbloquear favorito',
  },
  pt: {
    btnLabel: 'Personagens',
    optMe: 'Eu',
    optAddFav: '+ Adicionar Favorito',
    lockRemaining: '{n} para favorito',
    unlockBadge: '+1',
    favLockRow: 'Mais {n} fanfics para desbloquear favorito',
  },
  ph: {
    btnLabel: 'People',
    optMe: 'Ako',
    optAddFav: '+ Add Favorite',
    lockRemaining: '{n} to unlock fav',
    unlockBadge: '+1',
    favLockRow: '{n} more fanfics to unlock next favorite',
  },
  th: {
    btnLabel: 'ตัวละคร',
    optMe: 'ฉัน',
    optAddFav: '+ เพิ่มตัวโปรด',
    lockRemaining: 'ปลดล็อกตัวโปรดอีก {n}',
    unlockBadge: '+1',
    favLockRow: 'ปลดล็อกตัวโปรดถัดไปอีก {n} เรื่อง',
  },
  hi: {
    btnLabel: 'पात्र',
    optMe: 'मैं',
    optAddFav: '+ पसंदीदा जोड़ें',
    lockRemaining: 'पसंदीदा अनलॉक {n} और',
    unlockBadge: '+1',
    favLockRow: 'अगला पसंदीदा अनलॉक करने के लिए {n} और फैनफिक',
  },
  ru: {
    btnLabel: 'Персонажи',
    optMe: 'Я',
    optAddFav: '+ Добавить любимого',
    lockRemaining: 'До разблокировки {n}',
    unlockBadge: '+1',
    favLockRow: 'Ещё {n} фанфиков до разблокировки любимого',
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
  logContext,
}: PeopleDropdownProps) {
  const { i18n } = useTranslation();
  const { canAddFavorite, favRemaining, favorites, fanficsCreated, remainingForNext, favUnlockCount, addFavorite } = useUserPersona();
  const [isOpen, setIsOpen] = useState(false);
  const [showFavModal, setShowFavModal] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentLang = i18n.language?.substring(0, 2) || 'en';
  const dt = peopleI18n[currentLang] || peopleI18n.en;

  const newUnlockedSlots = canAddFavorite ? Math.max(0, favUnlockCount - favorites.length) : 0;
  const logTag = logContext ? `[UI][PEOPLE_MENU][${logContext}]` : `[UI][PEOPLE_MENU]`;

  const isFavInChips = useCallback((fav: FavoriteCharacter) => {
    return selectedChips.includes(fav.name);
  }, [selectedChips]);

  useEffect(() => {
    if (!isOpen) return;
    console.log(`[UI] unlock_status total=${fanficsCreated} remainingFav=${favRemaining} remainingKeyword=${remainingForNext} favUnlocked=${canAddFavorite} favUnlockCount=${favUnlockCount}`);
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, fanficsCreated, canAddFavorite, favRemaining, remainingForNext, favUnlockCount, logTag]);

  const handleMeRowClick = useCallback(() => {
    if (!hasPersona) {
      onEditMe();
    } else {
      onToggleMe();
    }
    console.log(`${logTag} toggle_character id=me name=나 nowSelected=${!hasMe}`);
    setIsOpen(false);
  }, [hasPersona, hasMe, onEditMe, onToggleMe, logTag]);

  const handleFavRowClick = useCallback((fav: FavoriteCharacter) => {
    const nowSelected = !isFavInChips(fav);
    onToggleFavorite(fav);
    console.log(`${logTag} toggle_character id=${fav.id} name=${fav.name} nowSelected=${nowSelected}`);
    setIsOpen(false);
  }, [onToggleFavorite, isFavInChips, logTag]);

  const handleEditClick = useCallback((e: React.MouseEvent, type: 'me' | 'fav', fav?: FavoriteCharacter) => {
    e.stopPropagation();
    e.preventDefault();
    if (type === 'me') {
      console.log(`${logTag} edit_character id=me name=나`);
      onEditMe();
    } else if (fav) {
      console.log(`${logTag} edit_character id=${fav.id} name=${fav.name}`);
      onEditFavorite(fav);
    }
    setIsOpen(false);
  }, [onEditMe, onEditFavorite, logTag]);

  const handleAddFavClick = useCallback(() => {
    if (!canAddFavorite) return;
    setIsOpen(false);
    onAddNewFavorite();
  }, [canAddFavorite, onAddNewFavorite]);

  const handleSaveFavorite = useCallback((payload: { id?: string; name: string; traits: string[] }) => {
    const created = addFavorite({ name: payload.name, traits: payload.traits });
    if (created) {
      onToggleFavorite(created);
    }
  }, [addFavorite, onToggleFavorite]);

  return (
    <>
      <div ref={dropdownRef} className="relative" data-testid="people-dropdown">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={`relative flex items-center gap-1.5 rounded-full text-sm font-medium transition-all
            bg-gradient-to-r from-cyan-600/30 to-blue-600/30 border border-cyan-500/50 text-cyan-400 hover:from-cyan-500/40 hover:to-blue-500/40
            ${compact ? 'w-9 h-9 justify-center' : 'px-3 py-1.5'}
          `}
          data-testid="button-people"
        >
          <User className={compact ? 'w-5 h-5' : 'w-3.5 h-3.5'} />
          {!compact && (
            <>
              <span>{dt.btnLabel}</span>
              <ChevronDown className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </>
          )}
          {canAddFavorite ? (
            <span
              className={`absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-green-500 text-white text-[10px] font-bold leading-none px-1 ${newUnlockedSlots > 0 ? 'animate-pulse' : ''}`}
              data-testid="badge-people-unlock"
            >
              {dt.unlockBadge}
            </span>
          ) : favRemaining > 0 ? (
            <span
              className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-amber-500 text-white text-[10px] font-bold leading-none px-1"
              data-testid="badge-people-remaining"
            >
              {favRemaining}
            </span>
          ) : null}
        </button>

        {isOpen && (
          <div
            className="absolute top-full mt-1 right-0 z-[100] min-w-[260px] bg-slate-800 border border-slate-600 rounded-xl shadow-2xl overflow-hidden"
            data-testid="dropdown-people-menu"
          >
            <div
              role="button"
              tabIndex={0}
              onClick={handleMeRowClick}
              onKeyDown={(e) => { if (e.key === 'Enter') handleMeRowClick(); }}
              className={`w-full flex items-center gap-3 px-4 py-3 text-sm transition-colors cursor-pointer select-none ${
                hasMe && hasPersona
                  ? 'bg-cyan-900/30 text-cyan-300'
                  : 'text-white hover:bg-slate-700'
              }`}
              data-testid="people-row-me"
            >
              <button
                type="button"
                onClick={(e) => handleEditClick(e, 'me')}
                className="flex items-center justify-center w-[44px] h-[44px] -my-2 -ml-2 rounded-lg hover:bg-slate-600/50 transition-colors"
                data-testid="people-edit-me"
                aria-label="Edit me"
              >
                <Pencil className="w-3.5 h-3.5 text-slate-400" />
              </button>
              <span className="font-medium flex-1 text-left">{dt.optMe}</span>
              {hasPersona && personaAlias && (
                <span className="text-xs text-slate-400 truncate max-w-[80px] mr-1">{personaAlias}</span>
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
                  onKeyDown={(e) => { if (e.key === 'Enter') handleFavRowClick(fav); }}
                  className={`w-full flex items-center gap-3 px-4 py-3 text-sm transition-colors cursor-pointer select-none ${
                    isSelected
                      ? 'bg-pink-900/20 text-pink-300'
                      : 'text-white hover:bg-slate-700'
                  }`}
                  data-testid={`people-row-fav-${fav.id}`}
                >
                  <button
                    type="button"
                    onClick={(e) => handleEditClick(e, 'fav', fav)}
                    className="flex items-center justify-center w-[44px] h-[44px] -my-2 -ml-2 rounded-lg hover:bg-slate-600/50 transition-colors"
                    data-testid={`people-edit-fav-${fav.id}`}
                    aria-label={`Edit ${fav.name}`}
                  >
                    <Pencil className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                  <span className="font-medium flex-1 text-left">{fav.name}</span>
                  {fav.traits.length > 0 && (
                    <span className="text-xs text-slate-400 truncate max-w-[80px] mr-1">
                      {fav.traits.slice(0, 2).join(', ')}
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
                  ? 'text-pink-300 hover:bg-slate-700'
                  : 'text-slate-500 cursor-not-allowed'
              }`}
              data-testid="people-option-add-fav"
            >
              {canAddFavorite ? (
                <Plus className="w-4 h-4 flex-shrink-0" />
              ) : (
                <Lock className="w-4 h-4 flex-shrink-0 text-slate-500" />
              )}
              <span className="font-medium">{dt.optAddFav}</span>
              {canAddFavorite && (
                <span className={`ml-auto text-[10px] font-bold text-green-400 bg-green-500/20 px-1.5 py-0.5 rounded-full ${newUnlockedSlots > 0 ? 'animate-pulse' : ''}`} data-testid="badge-new-fav-slot">
                  {dt.unlockBadge}
                </span>
              )}
              {!canAddFavorite && (
                <span className="ml-auto flex-shrink-0 text-[10px] font-bold text-amber-400 bg-amber-500/20 px-1.5 py-0.5 rounded-full" data-testid="text-fav-lock-remaining">
                  {dt.lockRemaining.replace('{n}', String(favRemaining))}
                </span>
              )}
            </button>
          </div>
        )}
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
