import { useState, useEffect, useCallback, useRef } from "react";
import { X, Sparkles, Save } from "lucide-react";
import { type DeluCastingPrefs, loadDeluCastingPrefs, saveDeluCastingPrefs } from "@/lib/deluCastingPrefs";
import PersonalityChipEditor from "./PersonalityChipEditor";

const LABELS: Record<string, Record<string, string>> = {
  ko: { title: '캐스팅 바', myTitle: '내 호칭', favMale: '최애 남', favFemale: '최애 여', favGroupMale: '최애 그룹(남)', favGroupFemale: '최애 그룹(여)', save: '저장' },
  en: { title: 'Casting Bar', myTitle: 'My title', favMale: 'Favorite (M)', favFemale: 'Favorite (F)', favGroupMale: 'Favorite group (M)', favGroupFemale: 'Favorite group (F)', save: 'Save' },
  jp: { title: 'キャスティングバー', myTitle: '自分の呼称', favMale: '推し（男性）', favFemale: '推し（女性）', favGroupMale: '推しグループ（男性）', favGroupFemale: '推しグループ（女性）', save: '保存' },
  zh: { title: '选角栏', myTitle: '我的称呼', favMale: '本命（男）', favFemale: '本命（女）', favGroupMale: '本命团体（男）', favGroupFemale: '本命团体（女）', save: '保存' },
  'zh-TW': { title: '選角欄', myTitle: '我的稱呼', favMale: '本命（男）', favFemale: '本命（女）', favGroupMale: '本命團體（男）', favGroupFemale: '本命團體（女）', save: '儲存' },
  es: { title: 'Barra de casting', myTitle: 'Mi apelativo', favMale: 'Favorito (H)', favFemale: 'Favorita (M)', favGroupMale: 'Grupo favorito (H)', favGroupFemale: 'Grupo favorito (M)', save: 'Guardar' },
  fr: { title: 'Barre de casting', myTitle: 'Mon appellation', favMale: 'Favori (H)', favFemale: 'Favorite (F)', favGroupMale: 'Groupe favori (H)', favGroupFemale: 'Groupe favori (F)', save: 'Enregistrer' },
  de: { title: 'Casting-Leiste', myTitle: 'Meine Anrede', favMale: 'Favorit (M)', favFemale: 'Favoritin (W)', favGroupMale: 'Lieblingsgruppe (M)', favGroupFemale: 'Lieblingsgruppe (W)', save: 'Speichern' },
  pt: { title: 'Barra de elenco', myTitle: 'Meu tratamento', favMale: 'Favorito (M)', favFemale: 'Favorita (F)', favGroupMale: 'Grupo favorito (M)', favGroupFemale: 'Grupo favorito (F)', save: 'Salvar' },
  vi: { title: 'Thanh phân vai', myTitle: 'Cách gọi tôi', favMale: 'Thần tượng (Nam)', favFemale: 'Thần tượng (Nữ)', favGroupMale: 'Nhóm yêu thích (Nam)', favGroupFemale: 'Nhóm yêu thích (Nữ)', save: 'Lưu' },
  ph: { title: 'Casting Bar', myTitle: 'Aking titulo', favMale: 'Paborito (L)', favFemale: 'Paborito (B)', favGroupMale: 'Paboritong grupo (L)', favGroupFemale: 'Paboritong grupo (B)', save: 'I-save' },
  th: { title: 'แถบแคสติ้ง', myTitle: 'ชื่อเรียกฉัน', favMale: 'ตัวเต็ง (ชาย)', favFemale: 'ตัวเต็ง (หญิง)', favGroupMale: 'กลุ่มโปรด (ชาย)', favGroupFemale: 'กลุ่มโปรด (หญิง)', save: 'บันทึก' },
  hi: { title: 'कास्टिंग बार', myTitle: 'मेरा शीर्षक', favMale: 'पसंदीदा (पुरुष)', favFemale: 'पसंदीदा (महिला)', favGroupMale: 'पसंदीदा समूह (पुरुष)', favGroupFemale: 'पसंदीदा समूह (महिला)', save: 'सहेजें' },
  ru: { title: 'Панель кастинга', myTitle: 'Моё обращение', favMale: 'Фаворит (М)', favFemale: 'Фаворит (Ж)', favGroupMale: 'Любимая группа (М)', favGroupFemale: 'Любимая группа (Ж)', save: 'Сохранить' },
};

function getLabels(): Record<string, string> {
  try {
    const saved = localStorage.getItem('preferred_language') || localStorage.getItem('i18nextLng') || 'ko';
    const lang = saved.split('-')[0];
    if (saved.startsWith('zh-TW') || saved.startsWith('zh-Hant')) return LABELS['zh-TW'];
    return LABELS[lang] || LABELS['ko'];
  } catch {
    return LABELS['ko'];
  }
}

interface DeluCastingBarProps {
  value: DeluCastingPrefs;
  onChange: (prefs: DeluCastingPrefs) => void;
}

export default function DeluCastingBar({ value, onChange }: DeluCastingBarProps) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<DeluCastingPrefs>(value);
  const [labels] = useState(getLabels);
  const [titleDone, setTitleDone] = useState(false);
  const myTitleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setForm(value);
      setTitleDone(!!value.myTitle);
      setTimeout(() => {
        if (!value.myTitle && myTitleRef.current) {
          myTitleRef.current.focus();
        }
      }, 200);
    }
  }, [open, value]);

  const hasPrefs = form.myTitle || form.favMale || form.favFemale || form.favGroupMale || form.favGroupFemale || form.personalityTraits.length > 0;

  const handleSave = useCallback(() => {
    saveDeluCastingPrefs(form);
    onChange(form);
    setOpen(false);
  }, [form, onChange]);

  const updateField = (key: keyof Omit<DeluCastingPrefs, 'updatedAt' | 'personalityTraits'>, val: string) => {
    setForm(prev => ({ ...prev, [key]: val }));
  };

  const handleTitleCommit = () => {
    if (form.myTitle.trim()) {
      setTitleDone(true);
    }
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleTitleCommit();
    }
  };

  const fields: { key: keyof Omit<DeluCastingPrefs, 'updatedAt' | 'personalityTraits'>; labelKey: string; placeholder: string; max: number }[] = [
    { key: 'favMale', labelKey: 'favMale', placeholder: '예: 차은우, 정국', max: 30 },
    { key: 'favFemale', labelKey: 'favFemale', placeholder: '예: 윈터, 카리나', max: 30 },
    { key: 'favGroupMale', labelKey: 'favGroupMale', placeholder: '예: BTS, 세븐틴', max: 30 },
    { key: 'favGroupFemale', labelKey: 'favGroupFemale', placeholder: '예: 에스파, 뉴진스', max: 30 },
  ];

  return (
    <>
      <button
        data-testid="button-delu-casting-open"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-40 flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-purple-600/80 text-purple-50 text-sm font-semibold shadow-lg shadow-purple-900/40 hover:bg-purple-500/80 active:scale-95 transition-all border border-purple-400/30 backdrop-blur-sm"
      >
        <Sparkles className="w-4 h-4" />
        {labels.title}
        {hasPrefs && <span className="w-2 h-2 rounded-full bg-green-400 ml-1" />}
      </button>

      {open && (
        <>
          <div
            data-testid="delu-casting-backdrop"
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <div
            data-testid="delu-casting-sheet"
            className="fixed bottom-0 left-0 right-0 z-50 rounded-t-2xl border-t border-purple-700/40 px-5 pt-5 pb-8 animate-in slide-in-from-bottom duration-200 max-h-[85vh] overflow-y-auto"
            style={{ background: 'linear-gradient(180deg, #1e0f35 0%, #140a24 100%)' }}
          >
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-purple-100 font-semibold text-base">{labels.title}</h3>
              <button
                data-testid="button-delu-casting-close"
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg text-purple-400/60 hover:text-purple-200 hover:bg-purple-800/30 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="text-purple-300/70 text-xs mb-1 block">{labels['myTitle']}</span>
                <input
                  ref={myTitleRef}
                  data-testid="input-delu-myTitle"
                  type="text"
                  maxLength={20}
                  value={form.myTitle}
                  onChange={e => updateField('myTitle', e.target.value)}
                  onBlur={handleTitleCommit}
                  onKeyDown={handleTitleKeyDown}
                  placeholder="예: 오빠, 자기, 언니"
                  className="w-full px-3 py-2.5 rounded-xl bg-purple-950/50 border border-purple-800/30 text-purple-100 placeholder-purple-500/40 text-sm focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/30"
                />
              </label>

              <PersonalityChipEditor
                traits={form.personalityTraits}
                onChange={(traits) => setForm(prev => ({ ...prev, personalityTraits: traits }))}
                autoFocus={titleDone && form.personalityTraits.length === 0}
              />

              {fields.map(f => (
                <label key={f.key} className="block">
                  <span className="text-purple-300/70 text-xs mb-1 block">{labels[f.labelKey]}</span>
                  <input
                    data-testid={`input-delu-${f.key}`}
                    type="text"
                    maxLength={f.max}
                    value={form[f.key]}
                    onChange={e => updateField(f.key, e.target.value)}
                    placeholder={f.placeholder}
                    className="w-full px-3 py-2.5 rounded-xl bg-purple-950/50 border border-purple-800/30 text-purple-100 placeholder-purple-500/40 text-sm focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/30"
                  />
                </label>
              ))}
            </div>

            <button
              data-testid="button-delu-casting-save"
              onClick={handleSave}
              className="w-full mt-5 py-2.5 rounded-xl bg-purple-600/60 text-purple-50 text-sm font-semibold border border-purple-400/40 hover:bg-purple-500/60 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" />
              {labels.save}
            </button>
          </div>
        </>
      )}
    </>
  );
}
