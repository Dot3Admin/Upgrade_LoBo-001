import { useState, useEffect, useCallback } from "react";
import { X, BookOpen } from "lucide-react";
import { resolveLang } from "@/lib/lang";

interface SampleStoryData {
  lang: string;
  title: string;
  body: string;
}

interface SampleStoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SampleStoryModal({ isOpen, onClose }: SampleStoryModalProps) {
  const [data, setData] = useState<SampleStoryData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const fetchSample = useCallback(async () => {
    setLoading(true);
    setError(false);
    const lang = resolveLang();
    const url = `/api/sample-story?lang=${lang}`;
    console.log(`[SAMPLE_UI][FETCH] lang=${lang}`);
    console.log(`[LANG][FETCH] sample-story url=${url}`);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`status=${res.status}`);
      const json: SampleStoryData = await res.json();
      console.log(`[SAMPLE_UI][OK] lang=${json.lang} len=${json.body?.length || 0}`);
      setData(json);
    } catch (err: any) {
      console.error(`[SAMPLE_UI][FAIL] ${err.message}`);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      setData(null);
      fetchSample();
    }
  }, [isOpen, fetchSample]);

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-[9998]"
        style={{ background: "rgba(0,0,0,0.6)" }}
        onClick={onClose}
        data-testid="sample-story-backdrop"
      />
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
        onClick={onClose}
      >
        <div
          className="w-full max-w-md rounded-2xl overflow-hidden"
          style={{
            background: "linear-gradient(180deg, #1A1C3A 0%, #12142A 100%)",
            boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
            maxHeight: "80vh",
          }}
          onClick={(e) => e.stopPropagation()}
          data-testid="modal-sample-story"
        >
          <div className="flex items-center justify-between px-5 pt-5 pb-3">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#B56BFF]" />
              <h3 className="text-[#F5F1FF] font-bold text-lg">
                {loading ? "..." : data?.title || "샘플 팬픽"}
              </h3>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full"
              style={{ background: "rgba(255,255,255,0.08)" }}
              data-testid="button-close-sample"
            >
              <X className="w-4 h-4 text-white/60" />
            </button>
          </div>

          <div className="px-5 pb-5 overflow-y-auto" style={{ maxHeight: "calc(80vh - 80px)" }}>
            {loading && (
              <div className="space-y-3 py-4">
                <div className="h-4 bg-white/5 rounded-lg animate-pulse w-full" />
                <div className="h-4 bg-white/5 rounded-lg animate-pulse w-5/6" />
                <div className="h-4 bg-white/5 rounded-lg animate-pulse w-4/6" />
                <div className="h-4 bg-white/5 rounded-lg animate-pulse w-full" />
                <div className="h-4 bg-white/5 rounded-lg animate-pulse w-3/4" />
              </div>
            )}

            {!loading && error && (
              <p className="text-xs text-white/40 py-6 text-center">
                샘플을 불러올 수 없습니다.
              </p>
            )}

            {!loading && !error && data && (
              <div
                className="p-4 rounded-xl"
                style={{ background: "rgba(181,107,255,0.06)", border: "1px solid rgba(181,107,255,0.12)" }}
              >
                <p className="text-sm text-white/80 leading-relaxed whitespace-pre-wrap">
                  {data.body}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
