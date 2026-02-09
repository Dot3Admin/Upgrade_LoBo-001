import { useState, useRef, useEffect } from 'react';
import { User, Plus, Lock, ChevronDown, Heart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useUserPersona, type FavoriteCharacter } from '@/hooks/useUserPersona';
import { UserPersonaModal, type CharacterModalMode } from '@/components/UserPersonaModal';

const dropdownI18n: Record<string, {
  btnLabel: string;
  optMe: string;
  optAddFav: string;
  lockHint: string;
  lockRemaining: string;
}> = {
  ko: {
    btnLabel: '인물 추가',
    optMe: '나',
    optAddFav: '+ 최애 추가',
    lockHint: '팬픽 50개마다 1명 해금',
    lockRemaining: '다음 해금까지 {n}개',
  },
  en: {
    btnLabel: 'Add Character',
    optMe: 'Me',
    optAddFav: '+ Add Favorite',
    lockHint: 'Unlock 1 per 50 fanfics',
    lockRemaining: '{n} more to unlock',
  },
  jp: {
    btnLabel: '人物追加',
    optMe: '私',
    optAddFav: '+ 推し追加',
    lockHint: '50作品ごとに1人解放',
    lockRemaining: '解放まであと{n}作品',
  },
  zh: {
    btnLabel: '添加人物',
    optMe: '我',
    optAddFav: '+ 添加最爱',
    lockHint: '每50篇解锁1人',
    lockRemaining: '再{n}篇即可解锁',
  },
  es: {
    btnLabel: 'Añadir Personaje',
    optMe: 'Yo',
    optAddFav: '+ Añadir Favorito',
    lockHint: '1 desbloqueo cada 50 fanfics',
    lockRemaining: '{n} más para desbloquear',
  },
  pt: {
    btnLabel: 'Adicionar Personagem',
    optMe: 'Eu',
    optAddFav: '+ Adicionar Favorito',
    lockHint: '1 desbloqueio a cada 50 fanfics',
    lockRemaining: 'Mais {n} para desbloquear',
  },
  ph: {
    btnLabel: 'Add Character',
    optMe: 'Ako',
    optAddFav: '+ Add Favorite',
    lockHint: 'Unlock 1 per 50 fanfics',
    lockRemaining: '{n} pa para ma-unlock',
  },
  th: {
    btnLabel: 'เพิ่มตัวละคร',
    optMe: 'ฉัน',
    optAddFav: '+ เพิ่มตัวโปรด',
    lockHint: 'ปลดล็อก 1 คนทุก 50 เรื่อง',
    lockRemaining: 'อีก {n} เรื่องจะปลดล็อก',
  },
  hi: {
    btnLabel: 'पात्र जोड़ें',
    optMe: 'मैं',
    optAddFav: '+ पसंदीदा जोड़ें',
    lockHint: 'हर 50 फैनफिक पर 1 अनलॉक',
    lockRemaining: 'अनलॉक तक {n} और',
  },
  ru: {
    btnLabel: 'Добавить персонажа',
    optMe: 'Я',
    optAddFav: '+ Добавить любимого',
    lockHint: '1 разблокировка каждые 50 фанфиков',
    lockRemaining: 'Ещё {n} до разблокировки',
  },
};

interface AddCharacterDropdownProps {
  onAddMe: () => void;
  onAddFavorite: (fav: FavoriteCharacter) => void;
  hasMe: boolean;
  hasPersona: boolean;
  onOpenPersonaModal: () => void;
  compact?: boolean;
}

export function AddCharacterDropdown({
  onAddMe,
  onAddFavorite,
  hasMe,
  hasPersona,
  onOpenPersonaModal,
  compact = false,
}: AddCharacterDropdownProps) {
  const { i18n } = useTranslation();
  const { canAddFavorite, favRemaining, addFavorite, favorites, fanficsCreated, maxTraitsAllowed, remainingForNext, favUnlockCount, serverUnlock } = useUserPersona();
  const [isOpen, setIsOpen] = useState(false);
  const [showFavModal, setShowFavModal] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentLang = i18n.language?.substring(0, 2) || 'en';
  const dt = dropdownI18n[currentLang] || dropdownI18n.en;

  useEffect(() => {
    if (!isOpen) return;
    console.log(`[UI][UNLOCK] total=${fanficsCreated} remainKeyword=${remainingForNext} remainFav=${favRemaining} nextFavAt=${serverUnlock?.nextFavUnlockAt ?? 'N/A'} unlockedFavSlots=${favUnlockCount} keywordSlots=${maxTraitsAllowed}`);
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleMeClick = () => {
    if (!hasPersona) {
      onOpenPersonaModal();
    } else {
      onAddMe();
    }
    setIsOpen(false);
  };

  const handleAddFavClick = () => {
    if (!canAddFavorite) return;
    setIsOpen(false);
    setShowFavModal(true);
  };

  const handleSaveFavorite = (payload: { id?: string; name: string; traits: string[] }) => {
    const created = addFavorite({ name: payload.name, traits: payload.traits });
    if (created) {
      onAddFavorite(created);
    }
  };

  return (
    <>
      <div ref={dropdownRef} className="relative" data-testid="add-character-dropdown">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={`flex items-center gap-1.5 rounded-full text-sm font-medium transition-all
            bg-gradient-to-r from-cyan-600/30 to-blue-600/30 border border-cyan-500/50 text-cyan-400 hover:from-cyan-500/40 hover:to-blue-500/40
            ${compact ? 'w-9 h-9 justify-center' : 'px-3 py-1.5'}
          `}
          data-testid="button-add-character"
        >
          <User className={compact ? 'w-5 h-5' : 'w-3.5 h-3.5'} />
          {!compact && (
            <>
              <span>{dt.btnLabel}</span>
              <ChevronDown className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </>
          )}
        </button>

        {isOpen && (
          <div
            className="absolute top-full mt-1 right-0 z-[100] min-w-[220px] bg-slate-800 border border-slate-600 rounded-xl shadow-2xl overflow-hidden"
            data-testid="dropdown-character-menu"
          >
            <button
              type="button"
              onClick={handleMeClick}
              disabled={hasMe}
              className={`w-full flex items-center gap-3 px-4 py-3 text-sm transition-colors ${
                hasMe
                  ? 'text-slate-500 cursor-not-allowed bg-slate-800/50'
                  : 'text-white hover:bg-slate-700'
              }`}
              data-testid="dropdown-option-me"
            >
              <User className="w-4 h-4 flex-shrink-0" />
              <span className="font-medium">{dt.optMe}</span>
              {hasMe && <span className="ml-auto text-xs text-slate-500">✓</span>}
            </button>

            <div className="h-px bg-slate-700" />

            {favorites.map((fav) => (
              <button
                key={fav.id}
                type="button"
                onClick={() => {
                  onAddFavorite(fav);
                  setIsOpen(false);
                }}
                className="w-full flex items-center gap-3 px-4 py-3 text-sm text-white hover:bg-slate-700 transition-colors"
                data-testid={`dropdown-option-fav-${fav.id}`}
              >
                <Heart className="w-4 h-4 flex-shrink-0 text-pink-400" />
                <span className="font-medium">{fav.name}</span>
                {fav.traits.length > 0 && (
                  <span className="ml-auto text-xs text-slate-400 truncate max-w-[80px]">
                    {fav.traits.slice(0, 2).join(', ')}
                  </span>
                )}
              </button>
            ))}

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
              data-testid="dropdown-option-add-fav"
            >
              {canAddFavorite ? (
                <Plus className="w-4 h-4 flex-shrink-0" />
              ) : (
                <Lock className="w-4 h-4 flex-shrink-0 text-slate-500" />
              )}
              <span className="font-medium">{dt.optAddFav}</span>
              {!canAddFavorite && (
                <span className="ml-auto text-xs text-amber-400/70" data-testid="text-fav-lock-remaining">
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
