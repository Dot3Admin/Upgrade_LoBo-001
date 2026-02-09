import { useState, useRef, useEffect } from 'react';
import { Edit3, User, Heart, Plus, Lock, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useUserPersona, type FavoriteCharacter } from '@/hooks/useUserPersona';

const editDropdownI18n: Record<string, {
  btnLabel: string;
  optMe: string;
  optAddFav: string;
  lockHint: string;
  lockRemaining: string;
}> = {
  ko: {
    btnLabel: '인물 설정',
    optMe: '나',
    optAddFav: '+ 최애 추가',
    lockHint: '팬픽 50개마다 1명 해금',
    lockRemaining: '다음 해금까지 {n}개',
  },
  en: {
    btnLabel: 'Character Settings',
    optMe: 'Me',
    optAddFav: '+ Add Favorite',
    lockHint: 'Unlock 1 per 50 fanfics',
    lockRemaining: '{n} more to unlock',
  },
  jp: {
    btnLabel: '人物設定',
    optMe: '私',
    optAddFav: '+ 推し追加',
    lockHint: '50作品ごとに1人解放',
    lockRemaining: '解放まであと{n}作品',
  },
  zh: {
    btnLabel: '人物设置',
    optMe: '我',
    optAddFav: '+ 添加最爱',
    lockHint: '每50篇解锁1人',
    lockRemaining: '再{n}篇即可解锁',
  },
  es: {
    btnLabel: 'Config. Personaje',
    optMe: 'Yo',
    optAddFav: '+ Añadir Favorito',
    lockHint: '1 desbloqueo cada 50 fanfics',
    lockRemaining: '{n} más para desbloquear',
  },
  pt: {
    btnLabel: 'Config. Personagem',
    optMe: 'Eu',
    optAddFav: '+ Adicionar Favorito',
    lockHint: '1 desbloqueio a cada 50 fanfics',
    lockRemaining: 'Mais {n} para desbloquear',
  },
  ph: {
    btnLabel: 'Character Settings',
    optMe: 'Ako',
    optAddFav: '+ Add Favorite',
    lockHint: 'Unlock 1 per 50 fanfics',
    lockRemaining: '{n} pa para ma-unlock',
  },
  th: {
    btnLabel: 'ตั้งค่าตัวละคร',
    optMe: 'ฉัน',
    optAddFav: '+ เพิ่มตัวโปรด',
    lockHint: 'ปลดล็อก 1 คนทุก 50 เรื่อง',
    lockRemaining: 'อีก {n} เรื่องจะปลดล็อก',
  },
  hi: {
    btnLabel: 'पात्र सेटिंग',
    optMe: 'मैं',
    optAddFav: '+ पसंदीदा जोड़ें',
    lockHint: 'हर 50 फैनफिक पर 1 अनलॉक',
    lockRemaining: 'अनलॉक तक {n} और',
  },
  ru: {
    btnLabel: 'Настр. персонажа',
    optMe: 'Я',
    optAddFav: '+ Добавить любимого',
    lockHint: '1 разблокировка каждые 50 фанфиков',
    lockRemaining: 'Ещё {n} до разблокировки',
  },
};

interface EditCharacterDropdownProps {
  onEditMe: () => void;
  onEditFavorite: (fav: FavoriteCharacter) => void;
  onAddNewFavorite: () => void;
  hasPersona: boolean;
  personaAlias?: string;
}

export function EditCharacterDropdown({
  onEditMe,
  onEditFavorite,
  onAddNewFavorite,
  hasPersona,
  personaAlias,
}: EditCharacterDropdownProps) {
  const { i18n } = useTranslation();
  const { canAddFavorite, favRemaining, favorites } = useUserPersona();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentLang = i18n.language?.substring(0, 2) || 'en';
  const dt = editDropdownI18n[currentLang] || editDropdownI18n.en;

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleMeClick = () => {
    setIsOpen(false);
    onEditMe();
  };

  const handleFavClick = (fav: FavoriteCharacter) => {
    setIsOpen(false);
    onEditFavorite(fav);
  };

  const handleAddFavClick = () => {
    if (!canAddFavorite) return;
    setIsOpen(false);
    onAddNewFavorite();
  };

  return (
    <div ref={dropdownRef} className="relative" data-testid="edit-character-dropdown">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all bg-gradient-to-r from-cyan-600/30 to-blue-600/30 border border-cyan-500/50 text-cyan-400 hover:from-cyan-500/40 hover:to-blue-500/40"
        data-testid="button-edit-character"
      >
        <Edit3 className="w-3.5 h-3.5" />
        <span>{dt.btnLabel}</span>
        <ChevronDown className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div
          className="absolute top-full mt-1 left-0 z-[100] min-w-[220px] bg-slate-800 border border-slate-600 rounded-xl shadow-2xl overflow-hidden"
          data-testid="dropdown-edit-character-menu"
        >
          <button
            type="button"
            onClick={handleMeClick}
            className="w-full flex items-center gap-3 px-4 py-3 text-sm text-white hover:bg-slate-700 transition-colors"
            data-testid="dropdown-edit-option-me"
          >
            <User className="w-4 h-4 flex-shrink-0" />
            <span className="font-medium">{dt.optMe}</span>
            {hasPersona && personaAlias && (
              <span className="ml-auto text-xs text-slate-400 truncate max-w-[80px]">{personaAlias}</span>
            )}
          </button>

          <div className="h-px bg-slate-700" />

          {favorites.map((fav) => (
            <button
              key={fav.id}
              type="button"
              onClick={() => handleFavClick(fav)}
              className="w-full flex items-center gap-3 px-4 py-3 text-sm text-white hover:bg-slate-700 transition-colors"
              data-testid={`dropdown-edit-option-fav-${fav.id}`}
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
            data-testid="dropdown-edit-option-add-fav"
          >
            {canAddFavorite ? (
              <Plus className="w-4 h-4 flex-shrink-0" />
            ) : (
              <Lock className="w-4 h-4 flex-shrink-0 text-slate-500" />
            )}
            <span className="font-medium">{dt.optAddFav}</span>
            {!canAddFavorite && (
              <span className="ml-auto text-xs text-amber-400/70" data-testid="text-edit-fav-lock-remaining">
                {dt.lockRemaining.replace('{n}', String(favRemaining))}
              </span>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
