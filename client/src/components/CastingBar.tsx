import { useState, useEffect, useCallback } from "react";
import { X, Sparkles } from "lucide-react";
import { type CastingPrefs, loadCastingPrefs, saveCastingPrefs } from "@/lib/castingPrefs";

interface CastingBarProps {
  onApply: (prefs: CastingPrefs) => void;
}

export default function CastingBar({ onApply }: CastingBarProps) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<CastingPrefs>(() => loadCastingPrefs());

  useEffect(() => {
    if (open) setForm(loadCastingPrefs());
  }, [open]);

  const hasPrefs = form.maleBias || form.femaleBias || form.groupName || form.myNickname;

  const handleApply = useCallback(() => {
    saveCastingPrefs(form);
    onApply(form);
    setOpen(false);
  }, [form, onApply]);

  const handleReset = useCallback(() => {
    const empty: CastingPrefs = { maleBias: '', femaleBias: '', groupName: '', myNickname: '' };
    setForm(empty);
    saveCastingPrefs(empty);
    onApply(empty);
    setOpen(false);
  }, [onApply]);

  const updateField = (key: keyof CastingPrefs, value: string) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  return (
    <>
      <button
        data-testid="button-casting-open"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-40 flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-purple-600/80 text-purple-50 text-sm font-semibold shadow-lg shadow-purple-900/40 hover:bg-purple-500/80 active:scale-95 transition-all border border-purple-400/30 backdrop-blur-sm"
      >
        <Sparkles className="w-4 h-4" />
        캐스팅 설정
        {hasPrefs && <span className="w-2 h-2 rounded-full bg-green-400 ml-1" />}
      </button>

      {open && (
        <>
          <div
            data-testid="casting-backdrop"
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <div
            data-testid="casting-sheet"
            className="fixed bottom-0 left-0 right-0 z-50 rounded-t-2xl border-t border-purple-700/40 px-5 pt-5 pb-8 animate-in slide-in-from-bottom duration-200"
            style={{ background: 'linear-gradient(180deg, #1e0f35 0%, #140a24 100%)' }}
          >
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-purple-100 font-semibold text-base">캐스팅 설정</h3>
              <button
                data-testid="button-casting-close"
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg text-purple-400/60 hover:text-purple-200 hover:bg-purple-800/30 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="text-purple-300/70 text-xs mb-1 block">남자 최애 (이름 또는 그룹)</span>
                <input
                  data-testid="input-male-bias"
                  type="text"
                  maxLength={30}
                  value={form.maleBias}
                  onChange={e => updateField('maleBias', e.target.value)}
                  placeholder="예: 차은우, 정국"
                  className="w-full px-3 py-2.5 rounded-xl bg-purple-950/50 border border-purple-800/30 text-purple-100 placeholder-purple-500/40 text-sm focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/30"
                />
              </label>

              <label className="block">
                <span className="text-purple-300/70 text-xs mb-1 block">여자 최애 (이름 또는 그룹)</span>
                <input
                  data-testid="input-female-bias"
                  type="text"
                  maxLength={30}
                  value={form.femaleBias}
                  onChange={e => updateField('femaleBias', e.target.value)}
                  placeholder="예: 윈터, 카리나"
                  className="w-full px-3 py-2.5 rounded-xl bg-purple-950/50 border border-purple-800/30 text-purple-100 placeholder-purple-500/40 text-sm focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/30"
                />
              </label>

              <label className="block">
                <span className="text-purple-300/70 text-xs mb-1 block">최애 그룹명</span>
                <input
                  data-testid="input-group-name"
                  type="text"
                  maxLength={30}
                  value={form.groupName}
                  onChange={e => updateField('groupName', e.target.value)}
                  placeholder="예: BTS, 에스파"
                  className="w-full px-3 py-2.5 rounded-xl bg-purple-950/50 border border-purple-800/30 text-purple-100 placeholder-purple-500/40 text-sm focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/30"
                />
              </label>

              <label className="block">
                <span className="text-purple-300/70 text-xs mb-1 block">내 호칭</span>
                <input
                  data-testid="input-my-nickname"
                  type="text"
                  maxLength={20}
                  value={form.myNickname}
                  onChange={e => updateField('myNickname', e.target.value)}
                  placeholder="예: 오빠, 자기, 언니, 형"
                  className="w-full px-3 py-2.5 rounded-xl bg-purple-950/50 border border-purple-800/30 text-purple-100 placeholder-purple-500/40 text-sm focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/30"
                />
              </label>
            </div>

            <div className="flex gap-2 mt-5">
              {hasPrefs && (
                <button
                  data-testid="button-casting-reset"
                  onClick={handleReset}
                  className="flex-shrink-0 px-4 py-2.5 rounded-xl bg-purple-950/40 text-purple-400 text-sm border border-purple-800/30 hover:bg-purple-900/40 transition-all"
                >
                  초기화
                </button>
              )}
              <button
                data-testid="button-casting-apply"
                onClick={handleApply}
                className="flex-1 py-2.5 rounded-xl bg-purple-600/60 text-purple-50 text-sm font-semibold border border-purple-400/40 hover:bg-purple-500/60 active:scale-[0.98] transition-all"
              >
                적용하기
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
