import { useState, useRef, useEffect, useCallback } from "react";
import { X, Plus, Info } from "lucide-react";
import { isValidTraitWord, MAX_TRAITS } from "@/lib/deluCastingPrefs";

const LABELS: Record<string, {
  sectionTitle: string;
  placeholder: string;
  addBtn: string;
  minOneRequired: string;
  singleWordOnly: string;
  duplicateWord: string;
  maxReached: string;
  nextTraitHint: string;
}> = {
  ko: {
    sectionTitle: '내 성향',
    placeholder: '한 단어로 입력',
    addBtn: '추가',
    minOneRequired: '최소 1개 성향이 필요해요',
    singleWordOnly: '한 단어만 입력해 주세요',
    duplicateWord: '이미 추가된 성향이에요',
    maxReached: `최대 ${MAX_TRAITS}개까지 추가할 수 있어요`,
    nextTraitHint: '성향을 추가하면 더 맞춤형 스토리를 만들어 드려요',
  },
  en: {
    sectionTitle: 'My Personality',
    placeholder: 'One word only',
    addBtn: 'Add',
    minOneRequired: 'At least 1 trait is required',
    singleWordOnly: 'Please enter a single word',
    duplicateWord: 'This trait is already added',
    maxReached: `Up to ${MAX_TRAITS} traits allowed`,
    nextTraitHint: 'Add more traits for a more personalized story',
  },
  jp: {
    sectionTitle: '私の性向',
    placeholder: '一言で入力',
    addBtn: '追加',
    minOneRequired: '最低1つの性向が必要です',
    singleWordOnly: '一言だけ入力してください',
    duplicateWord: 'すでに追加された性向です',
    maxReached: `最大${MAX_TRAITS}個まで追加できます`,
    nextTraitHint: '性向を追加すると、よりカスタマイズされたストーリーを作れます',
  },
  zh: {
    sectionTitle: '我的性格',
    placeholder: '输入一个词',
    addBtn: '添加',
    minOneRequired: '至少需要1个性格标签',
    singleWordOnly: '请只输入一个词',
    duplicateWord: '该性格标签已存在',
    maxReached: `最多可添加${MAX_TRAITS}个`,
    nextTraitHint: '添加更多性格标签，获得更个性化的故事',
  },
  es: {
    sectionTitle: 'Mi personalidad',
    placeholder: 'Una sola palabra',
    addBtn: 'Añadir',
    minOneRequired: 'Se requiere al menos 1 rasgo',
    singleWordOnly: 'Ingresa solo una palabra',
    duplicateWord: 'Este rasgo ya fue añadido',
    maxReached: `Máximo ${MAX_TRAITS} rasgos permitidos`,
    nextTraitHint: 'Añade más rasgos para una historia más personalizada',
  },
  pt: {
    sectionTitle: 'Minha personalidade',
    placeholder: 'Uma palavra só',
    addBtn: 'Adicionar',
    minOneRequired: 'É necessário pelo menos 1 traço',
    singleWordOnly: 'Digite apenas uma palavra',
    duplicateWord: 'Este traço já foi adicionado',
    maxReached: `Máximo de ${MAX_TRAITS} traços permitidos`,
    nextTraitHint: 'Adicione mais traços para uma história mais personalizada',
  },
  ph: {
    sectionTitle: 'Aking pagkatao',
    placeholder: 'Isang salita lang',
    addBtn: 'Idagdag',
    minOneRequired: 'Kailangan ng kahit 1 katangian',
    singleWordOnly: 'Isang salita lang po',
    duplicateWord: 'Naidagdag na ang katangiang ito',
    maxReached: `Hanggang ${MAX_TRAITS} katangian lang`,
    nextTraitHint: 'Magdagdag ng katangian para sa mas personalized na kwento',
  },
  th: {
    sectionTitle: 'บุคลิกของฉัน',
    placeholder: 'พิมพ์คำเดียว',
    addBtn: 'เพิ่ม',
    minOneRequired: 'ต้องมีอย่างน้อย 1 ลักษณะ',
    singleWordOnly: 'กรุณาพิมพ์คำเดียวเท่านั้น',
    duplicateWord: 'ลักษณะนี้ถูกเพิ่มแล้ว',
    maxReached: `เพิ่มได้สูงสุด ${MAX_TRAITS} ลักษณะ`,
    nextTraitHint: 'เพิ่มลักษณะเพิ่มเติมเพื่อเรื่องราวที่เป็นส่วนตัวมากขึ้น',
  },
  hi: {
    sectionTitle: 'मेरा व्यक्तित्व',
    placeholder: 'एक शब्द दर्ज करें',
    addBtn: 'जोड़ें',
    minOneRequired: 'कम से कम 1 विशेषता आवश्यक है',
    singleWordOnly: 'कृपया केवल एक शब्द दर्ज करें',
    duplicateWord: 'यह विशेषता पहले से जोड़ी गई है',
    maxReached: `अधिकतम ${MAX_TRAITS} विशेषताएँ अनुमत`,
    nextTraitHint: 'अधिक व्यक्तिगत कहानी के लिए और विशेषताएँ जोड़ें',
  },
  ru: {
    sectionTitle: 'Моя личность',
    placeholder: 'Одно слово',
    addBtn: 'Добавить',
    minOneRequired: 'Нужна хотя бы 1 черта',
    singleWordOnly: 'Введите только одно слово',
    duplicateWord: 'Эта черта уже добавлена',
    maxReached: `Максимум ${MAX_TRAITS} черт`,
    nextTraitHint: 'Добавьте больше черт для более персонализированной истории',
  },
};

function getChipLabels(): typeof LABELS['ko'] {
  try {
    const saved = localStorage.getItem('preferred_language') || localStorage.getItem('i18nextLng') || 'ko';
    const lang = saved.split('-')[0];
    return LABELS[lang] || LABELS['ko'];
  } catch {
    return LABELS['ko'];
  }
}

interface PersonalityChipEditorProps {
  traits: string[];
  onChange: (traits: string[]) => void;
  autoFocus?: boolean;
}

export default function PersonalityChipEditor({ traits, onChange, autoFocus = false }: PersonalityChipEditorProps) {
  const [inputValue, setInputValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const labels = useRef(getChipLabels()).current;

  useEffect(() => {
    if (autoFocus && inputRef.current) {
      const timer = setTimeout(() => inputRef.current?.focus(), 150);
      return () => clearTimeout(timer);
    }
  }, [autoFocus]);

  const addTrait = useCallback(() => {
    const word = inputValue.trim();
    if (!word) return;

    if (!isValidTraitWord(word)) {
      setError(labels.singleWordOnly);
      return;
    }

    if (traits.length >= MAX_TRAITS) {
      setError(labels.maxReached);
      return;
    }

    const lower = word.toLowerCase();
    if (traits.some(t => t.toLowerCase() === lower)) {
      setError(labels.duplicateWord);
      return;
    }

    onChange([...traits, word]);
    setInputValue("");
    setError(null);
    inputRef.current?.focus();
  }, [inputValue, traits, onChange, labels]);

  const removeTrait = useCallback((index: number) => {
    if (traits.length <= 1) {
      setError(labels.minOneRequired);
      return;
    }
    const next = traits.filter((_, i) => i !== index);
    onChange(next);
    setError(null);
  }, [traits, onChange, labels]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addTrait();
    }
  };

  const canAddMore = traits.length < MAX_TRAITS;

  return (
    <div data-testid="personality-chip-editor">
      <span className="text-purple-300/70 text-xs mb-1.5 block">{labels.sectionTitle}</span>

      {traits.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2" data-testid="personality-chip-list">
          {traits.map((trait, i) => (
            <span
              key={`${trait}-${i}`}
              data-testid={`chip-trait-${i}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-purple-600/30 text-purple-200 border border-purple-500/30"
            >
              {trait}
              <button
                data-testid={`button-remove-trait-${i}`}
                type="button"
                onClick={() => removeTrait(i)}
                className="p-0.5 rounded-full hover:bg-purple-500/40 transition-colors"
                aria-label={`Remove ${trait}`}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <input
          ref={inputRef}
          data-testid="input-personality-trait"
          type="text"
          maxLength={20}
          value={inputValue}
          onChange={e => {
            setInputValue(e.target.value);
            setError(null);
          }}
          onKeyDown={handleKeyDown}
          placeholder={labels.placeholder}
          className="flex-1 px-3 py-2 rounded-xl bg-purple-950/50 border border-purple-800/30 text-purple-100 placeholder-purple-500/40 text-sm focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/30"
        />
        {canAddMore && (
          <button
            data-testid="button-add-trait"
            type="button"
            onClick={addTrait}
            disabled={!inputValue.trim()}
            className="px-3 py-2 rounded-xl bg-purple-700/40 text-purple-200 text-sm font-medium border border-purple-600/30 hover:bg-purple-600/40 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            {labels.addBtn}
          </button>
        )}
      </div>

      {error && (
        <p data-testid="text-trait-error" className="text-red-400/80 text-xs mt-1.5">{error}</p>
      )}

      {canAddMore && traits.length > 0 && (
        <p data-testid="text-trait-hint" className="flex items-center gap-1 text-purple-400/50 text-xs mt-2">
          <Info className="w-3 h-3 flex-shrink-0" />
          {labels.nextTraitHint}
        </p>
      )}
    </div>
  );
}
