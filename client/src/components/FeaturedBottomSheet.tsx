import { useState, useEffect, useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import { X, Star, ChevronRight, EyeOff } from "lucide-react";
import { replaceAliasTokens } from "@/lib/aliasTokens";
import { resolveLang } from "@/lib/lang";
import { RichStoryRenderer } from "@/components/RichStoryRenderer";

interface FeaturedItem {
  shareId: string;
  title: string;
  genre: string;
  penName: string;
  isAdult: boolean;
  createdAt: string;
  openingPreview: string;
  featuredNote: string | null;
}

const LS_KEY = "featured_dont_show";

const GENRE_EMOJI: Record<string, string> = {
  romance: "💕",
  fantasy: "🔮",
  action: "⚔️",
  mystery: "🔍",
  horror: "👻",
  comedy: "😂",
  drama: "🎭",
  scifi: "🚀",
  slice_of_life: "🌿",
  thriller: "🔪",
};

function cleanPreview(raw: string): string {
  const aliased = replaceAliasTokens(raw, undefined, "AB");
  return aliased
    .replace(/\[.*?\]/g, "")
    .replace(/\*\*.*?\*\*/g, "")
    .replace(/__\w+__/g, "")
    .trim()
    .slice(0, 120);
}

interface FeaturedBottomSheetProps {
  isAdultOn?: boolean;
}

export function FeaturedBottomSheet({ isAdultOn = false }: FeaturedBottomSheetProps) {
  const { t, i18n } = useTranslation();
  const [, navigate] = useLocation();
  const [items, setItems] = useState<FeaturedItem[]>([]);
  const [isVisible, setIsVisible] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const startY = useRef(0);
  const currentY = useRef(0);

  useEffect(() => {
    import("../pages/SharePage");
    console.log("[CAST][PREFETCH] SharePage chunk triggered");
  }, []);

  useEffect(() => {
    const dismissed = localStorage.getItem(LS_KEY);
    if (dismissed === "true") {
      setIsDismissed(true);
      return;
    }

    const rawI18nLang = (i18n.language || '').split('-')[0].toLowerCase();
    const i18nLangMap: Record<string, string> = { jp: 'ja', fil: 'ph', tl: 'ph' };
    const i18nLang = i18nLangMap[rawI18nLang] || rawI18nLang;
    const lang = ['ko','en','ja','zh','es','pt','ru','hi','th','ph'].includes(i18nLang) ? i18nLang : resolveLang();
    const url = `/api/featured?lang=${lang}`;
    console.log("[FEATURED_UI] lang=", lang, "i18nLang=", i18nLang, "url=", url);
    console.log(`[LANG][FETCH] featured url=${url}`);
    fetch(url)
      .then(r => r.json())
      .then(data => {
        if (data.items && data.items.length > 0) {
          const filtered = isAdultOn ? data.items : data.items.filter((i: FeaturedItem) => !i.isAdult);
          if (filtered.length > 0) {
            setItems(filtered);
            setTimeout(() => {
              setIsVisible(true);
              setIsAnimating(true);
            }, 1200);
          }
        }
      })
      .catch(() => {});
  }, [isAdultOn, i18n.language]);

  const handleClose = useCallback(() => {
    setIsAnimating(false);
    setTimeout(() => setIsVisible(false), 300);
  }, []);

  const handleDontShowAgain = useCallback(() => {
    localStorage.setItem(LS_KEY, "true");
    setIsDismissed(true);
    handleClose();
  }, [handleClose]);

  const handleItemClick = useCallback((shareId: string) => {
    const t0 = Date.now();
    console.log(`[HOME][FEED_CLICK] shareId=${shareId} t=${t0}`);
    const url = `/share/${shareId}?from=home&t=${t0}`;
    console.log(`[HOME][FEED_CLICK] before_nav shareId=${shareId} dt=${Date.now() - t0}ms`);
    console.log(`[HOME][NAV_MODE] mode=navigate`);
    handleClose();
    navigate(url);
    console.log(`[HOME][FEED_CLICK] after_nav shareId=${shareId} dt=${Date.now() - t0}ms`);
  }, [navigate, handleClose]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    startY.current = e.touches[0].clientY;
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    currentY.current = e.touches[0].clientY;
    const diff = currentY.current - startY.current;
    if (diff > 0 && sheetRef.current) {
      sheetRef.current.style.transform = `translateY(${diff}px)`;
    }
  }, []);

  const handleTouchEnd = useCallback(() => {
    const diff = currentY.current - startY.current;
    if (diff > 80) {
      handleClose();
    } else if (sheetRef.current) {
      sheetRef.current.style.transform = "";
    }
    startY.current = 0;
    currentY.current = 0;
  }, [handleClose]);

  if (isDismissed || !isVisible || items.length === 0) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-[9998]"
        style={{
          background: "rgba(0,0,0,0.5)",
          opacity: isAnimating ? 1 : 0,
          transition: "opacity 300ms ease",
          pointerEvents: isAnimating ? "auto" : "none",
        }}
        onClick={handleClose}
        data-testid="featured-backdrop"
      />

      <div
        ref={sheetRef}
        className="fixed bottom-0 left-0 right-0 z-[9999]"
        style={{
          transform: isAnimating ? "translateY(0)" : "translateY(100%)",
          transition: "transform 300ms cubic-bezier(0.32, 0.72, 0, 1)",
          maxHeight: "70vh",
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        data-testid="featured-bottom-sheet"
      >
        <div
          className="rounded-t-[20px] overflow-hidden flex flex-col"
          style={{
            background: "linear-gradient(180deg, #1A1C3A 0%, #12142A 100%)",
            boxShadow: "0 -4px 24px rgba(0,0,0,0.5)",
            maxHeight: "70vh",
          }}
        >
          <div className="flex items-center justify-center pt-3 pb-1">
            <div className="w-10 h-1 rounded-full bg-white/20" />
          </div>

          <div className="flex items-center justify-between px-5 pt-2 pb-3">
            <div className="flex items-center gap-2">
              <Star className="w-5 h-5 text-[#FFCC00]" fill="#FFCC00" />
              <h3 className="text-[#F5F1FF] font-bold text-lg">
                {t("callnask:featured.title", { defaultValue: "추천 작품" })}
              </h3>
            </div>
            <button
              onClick={handleClose}
              className="p-1.5 rounded-full"
              style={{ background: "rgba(255,255,255,0.08)" }}
              data-testid="button-close-featured"
            >
              <X className="w-4 h-4 text-white/60" />
            </button>
          </div>

          <p className="px-5 pb-3 text-xs text-white/40">
            {t("callnask:featured.subtitle", { defaultValue: "이런 이야기는 어때요?" })}
          </p>

          <div className="flex-1 overflow-y-auto px-4 pb-3" style={{ maxHeight: "calc(70vh - 140px)" }}>
            {items.map((item) => {
              const emoji = GENRE_EMOJI[item.genre] || "📖";
              const preview = cleanPreview(item.openingPreview || "");
              const titleText = replaceAliasTokens(item.title || "", undefined, "AB");
              console.log("[FEATURED_UI][RAW_PREVIEW]", { shareId: item.shareId, sample: item.openingPreview?.slice(0,120) });
              console.log("[FEATURED_UI][ALIAS_PREVIEW]", { shareId: item.shareId, sample: preview.slice(0,120) });
              console.log("[FEATURED_UI][PREVIEW_RENDER]", { shareId: item.shareId, hasQuestionMark: preview.includes("?"), hasToken: preview.includes("{{CHAR_") });
              return (
                <button
                  key={item.shareId}
                  onClick={() => handleItemClick(item.shareId)}
                  className="w-full mb-3 rounded-2xl p-4 text-left transition-transform active:scale-[0.98]"
                  style={{
                    background: "rgba(181,107,255,0.08)",
                    border: "1px solid rgba(181,107,255,0.15)",
                  }}
                  data-testid={`card-featured-${item.shareId}`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-sm">{emoji}</span>
                        <span className="text-[10px] uppercase tracking-wider text-[#B56BFF] font-medium">
                          {t(`callnask:presetTags.genre.${item.genre}`, { defaultValue: item.genre })}
                        </span>
                      </div>
                      <h4 className="text-[#F5F1FF] font-semibold text-sm leading-snug truncate">
                        {titleText}
                      </h4>
                    </div>
                    <ChevronRight className="w-4 h-4 text-white/30 flex-shrink-0 mt-1" />
                  </div>
                  {preview && (
                    <div className="text-xs text-white/50 leading-relaxed line-clamp-2">
                      <RichStoryRenderer text={preview} lang={resolveLang()} compact />
                    </div>
                  )}
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-[10px] text-white/30">
                      ✍️ {item.penName || t("callnask:featured.anonymous", { defaultValue: "익명 작가" })}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="px-5 pb-5 pt-2 border-t border-white/5">
            <button
              onClick={handleDontShowAgain}
              className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl text-xs text-white/40 transition-colors"
              style={{ background: "rgba(255,255,255,0.04)" }}
              data-testid="button-dont-show-featured"
            >
              <EyeOff className="w-3.5 h-3.5" />
              {t("callnask:featured.dontShowAgain", { defaultValue: "다시 안 보기" })}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
