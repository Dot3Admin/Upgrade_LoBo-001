import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { Star, LogOut, RefreshCw, Eye, ExternalLink, ChevronUp, ChevronDown, X, Plus, Minus, Globe } from "lucide-react";
import { forceUnlockScroll } from "@shared/scrollLock";

const ADMIN_LANGS = ['en','ko','ja','zh','es','pt','ru','hi','th','ph'] as const;
const LANG_LABELS: Record<string, string> = {
  en: 'EN', ko: 'KO', ja: 'JA', zh: 'ZH', es: 'ES', pt: 'PT', ru: 'RU', hi: 'HI', th: 'TH', ph: 'PH',
};
const LS_KEY = 'admin_featured_lang';

interface FeaturedItem {
  id: number;
  shareId: string;
  title: string;
  genre: string;
  penName: string;
  isAdult: boolean;
  isFeatured: boolean;
  featuredOrder: number;
  featuredAt: string | null;
  featuredNote: string | null;
  viewCount: number;
  likeCount: number;
  createdAt: string;
  openingPreview: string;
  metadata?: Record<string, any>;
}

export default function AdminFeatured() {
  const [, setLocation] = useLocation();
  const [selectedLang, setSelectedLang] = useState<string>(() => {
    const stored = localStorage.getItem(LS_KEY);
    return stored && (ADMIN_LANGS as readonly string[]).includes(stored) ? stored : 'en';
  });
  const [featured, setFeatured] = useState<FeaturedItem[]>([]);
  const [recentPublic, setRecentPublic] = useState<FeaturedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<FeaturedItem | null>(null);

  const handleLangChange = (lang: string) => {
    setSelectedLang(lang);
    localStorage.setItem(LS_KEY, lang);
    console.log("[LANG_SWITCH] setLang", lang);
    console.log(`[ADMIN_UI][LANG] set lang=${lang}`);
  };

  const fetchList = useCallback(async () => {
    setLoading(true);
    const adminUrl = `/api/admin/featured/list?lang=${selectedLang}`;
    console.log("[FEATURED_ADMIN_UI] lang=", selectedLang, "url=", adminUrl);
    console.log(`[LANG][FETCH] admin-featured-list url=${adminUrl}`);
    try {
      const res = await fetch(adminUrl, { credentials: "include" });
      if (res.status === 401 || res.status === 403) {
        console.log("[ADMIN_UI][FEATURED] unauthorized -> redirect");
        setLocation("/admin/login");
        return;
      }
      const data = await res.json();
      setFeatured(data.featured || []);
      setRecentPublic(data.recentPublic || []);
      console.log(`[ADMIN_UI][FEATURED] loaded lang=${selectedLang} featured=${(data.featured || []).length} recent=${(data.recentPublic || []).length}`);
    } catch {
      setToast("목록 로드 실패");
    } finally {
      setLoading(false);
    }
  }, [setLocation, selectedLang]);

  useEffect(() => {
    forceUnlockScroll("ADMIN_FEATURED");
    document.documentElement.style.overflow = "auto";
    document.documentElement.style.position = "static";
    document.documentElement.style.height = "auto";
    document.body.style.overflow = "auto";
    document.body.style.position = "static";
    document.body.style.height = "auto";
    const root = document.getElementById("root");
    if (root) {
      root.style.overflow = "visible";
      root.style.height = "auto";
    }
    console.log("[ADMIN_UI][BOOT] AdminFeatured v=20260211-3");
    console.log("[LANG_RENDER] currentLang", selectedLang);
  }, []);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const handleSetFeatured = async (shareId: string, isFeatured: boolean) => {
    setSaving((prev) => ({ ...prev, [shareId]: true }));

    let order = 0;
    if (isFeatured) {
      const maxOrder = featured.reduce((max, item) => Math.max(max, item.featuredOrder || 0), 0);
      order = maxOrder + 10;
    }

    console.log(`[ADMIN_UI][FEATURED] set shareId=${shareId} isFeatured=${isFeatured}${isFeatured ? ` order=${order}` : ""}`);

    try {
      const res = await fetch("/api/admin/featured/set", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shareId,
          isFeatured,
          featuredOrder: isFeatured ? order : 0,
          featuredLang: selectedLang,
        }),
        credentials: "include",
      });
      if (res.status === 401 || res.status === 403) {
        setLocation("/admin/login");
        return;
      }
      const data = await res.json();
      if (data.ok) {
        setToast(isFeatured ? "추천 등록 완료" : "추천 해제 완료");
        await fetchList();
      } else {
        setToast("저장 실패");
      }
    } catch {
      setToast("네트워크 오류");
    } finally {
      setSaving((prev) => ({ ...prev, [shareId]: false }));
    }
  };

  const handleReorder = async (shareId: string, direction: "up" | "down") => {
    const idx = featured.findIndex((f) => f.shareId === shareId);
    if (idx === -1) return;

    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= featured.length) return;

    const currentOrder = featured[idx].featuredOrder;
    const swapOrder = featured[swapIdx].featuredOrder;

    const newOrderCurrent = swapOrder;
    const newOrderSwap = currentOrder;

    console.log(`[ADMIN_UI][FEATURED] reorder shareId=${shareId} newOrder=${newOrderCurrent}`);

    setSaving((prev) => ({ ...prev, [shareId]: true, [featured[swapIdx].shareId]: true }));

    try {
      await Promise.all([
        fetch("/api/admin/featured/set", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ shareId, isFeatured: true, featuredOrder: newOrderCurrent, featuredLang: selectedLang }),
          credentials: "include",
        }),
        fetch("/api/admin/featured/set", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ shareId: featured[swapIdx].shareId, isFeatured: true, featuredOrder: newOrderSwap, featuredLang: selectedLang }),
          credentials: "include",
        }),
      ]);
      await fetchList();
    } catch {
      setToast("순서 변경 실패");
    } finally {
      setSaving((prev) => ({ ...prev, [shareId]: false, [featured[swapIdx].shareId]: false }));
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST", credentials: "include" });
    console.log("[ADMIN_UI][LOGOUT] done");
    setLocation("/admin/login");
  };

  const openPreview = (item: FeaturedItem) => {
    console.log("[FEATURED_ADMIN_PREVIEW_UI] lang=", selectedLang, "shareId=", item.shareId);
    console.log(`[ADMIN_UI][PREVIEW] open shareId=${item.shareId} len=${(item.openingPreview || '').length}`);
    setPreviewItem(item);
  };

  const openSharePage = (shareId: string) => {
    console.log(`[ADMIN_UI][PREVIEW] open_share shareId=${shareId}`);
    window.open(`/share/${shareId}`, "_blank");
  };

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 2500);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const formatDate = (d: string) => {
    try {
      return new Date(d).toLocaleDateString("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
    } catch {
      return d;
    }
  };

  const renderFeaturedCard = (item: FeaturedItem, index: number) => {
    const isSaving = saving[item.shareId] || false;
    return (
      <div
        key={item.shareId}
        className="flex flex-col gap-2 p-4 rounded-xl mb-3"
        style={{ background: "rgba(181,107,255,0.1)", border: "1px solid rgba(181,107,255,0.2)" }}
        data-testid={`row-featured-${item.shareId}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h4 className="text-sm font-semibold text-[#F5F1FF] truncate">{item.title}</h4>
              {item.isAdult && (
                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-500/20 text-red-400">19+</span>
              )}
              <Star className="w-3.5 h-3.5 text-[#FFCC00] flex-shrink-0" fill="#FFCC00" />
            </div>
            <p className="text-[10px] text-white/30 font-mono truncate">{item.shareId}</p>
            <p className="text-[10px] text-white/40 mt-0.5">
              {item.genre} · {item.penName} · {formatDate(item.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-1 flex-wrap">
          <button
            onClick={() => openPreview(item)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-white/70 hover:bg-white/10 transition-colors border border-white/10"
            data-testid={`button-preview-${item.shareId}`}
          >
            <Eye className="w-3 h-3" />
            미리보기
          </button>

          <div className="flex items-center gap-1">
            <button
              onClick={() => handleReorder(item.shareId, "up")}
              disabled={index === 0 || isSaving}
              className="p-1.5 rounded-lg text-white/60 hover:bg-white/10 transition-colors disabled:opacity-20"
              data-testid={`button-up-${item.shareId}`}
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleReorder(item.shareId, "down")}
              disabled={index === featured.length - 1 || isSaving}
              className="p-1.5 rounded-lg text-white/60 hover:bg-white/10 transition-colors disabled:opacity-20"
              data-testid={`button-down-${item.shareId}`}
            >
              <ChevronDown className="w-4 h-4" />
            </button>
            <span className="text-[10px] text-white/30 ml-1">#{item.featuredOrder}</span>
          </div>

          <button
            onClick={() => handleSetFeatured(item.shareId, false)}
            disabled={isSaving}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all disabled:opacity-40 bg-red-500/20 text-red-400 hover:bg-red-500/30 ml-auto"
            data-testid={`button-unfeature-${item.shareId}`}
          >
            <Minus className="w-3 h-3" />
            {isSaving ? "..." : "추천 해제"}
          </button>
        </div>
      </div>
    );
  };

  const renderRecentCard = (item: FeaturedItem) => {
    const isSaving = saving[item.shareId] || false;
    if (item.isFeatured) return null;
    return (
      <div
        key={item.shareId}
        className="flex flex-col gap-2 p-4 rounded-xl mb-3"
        style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}
        data-testid={`row-recent-${item.shareId}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h4 className="text-sm font-semibold text-[#F5F1FF] truncate">{item.title}</h4>
              {item.isAdult && (
                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-500/20 text-red-400">19+</span>
              )}
            </div>
            <p className="text-[10px] text-white/30 font-mono truncate">{item.shareId}</p>
            <p className="text-[10px] text-white/40 mt-0.5">
              {item.genre} · {item.penName} · {formatDate(item.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-1">
          <button
            onClick={() => openPreview(item)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-white/70 hover:bg-white/10 transition-colors border border-white/10"
            data-testid={`button-preview-${item.shareId}`}
          >
            <Eye className="w-3 h-3" />
            미리보기
          </button>

          <button
            onClick={() => handleSetFeatured(item.shareId, true)}
            disabled={isSaving}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all disabled:opacity-40 ml-auto"
            style={{ background: "linear-gradient(135deg, #B56BFF, #8B5CF6)", color: "#fff" }}
            data-testid={`button-feature-${item.shareId}`}
          >
            <Plus className="w-3 h-3" />
            {isSaving ? "..." : "추천 등록"}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className="bg-[#0F1020] text-white"
      style={{
        position: 'fixed',
        inset: 0,
        overflowY: 'auto',
        WebkitOverflowScrolling: 'touch',
        zIndex: 50,
      }}
    >
      <div className="max-w-3xl mx-auto p-4 pb-16">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Star className="w-6 h-6 text-[#FFCC00]" fill="#FFCC00" />
            <h1 className="text-xl font-bold text-[#F5F1FF]" data-testid="text-featured-title">추천작 관리</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchList}
              disabled={loading}
              className="p-2 rounded-lg transition-colors hover:bg-white/10"
              data-testid="button-refresh"
            >
              <RefreshCw className={`w-4 h-4 text-white/60 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs text-white/60 hover:bg-white/10 transition-colors"
              data-testid="button-admin-logout"
            >
              <LogOut className="w-3.5 h-3.5" />
              로그아웃
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 mb-5 flex-wrap">
          <Globe className="w-4 h-4 text-white/40 flex-shrink-0" />
          {ADMIN_LANGS.map((lang) => (
            <button
              key={lang}
              onClick={() => handleLangChange(lang)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                selectedLang === lang
                  ? 'bg-[#B56BFF] text-white shadow-lg shadow-[#B56BFF]/30'
                  : 'bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/60'
              }`}
              data-testid={`button-lang-${lang}`}
            >
              {LANG_LABELS[lang]}
            </button>
          ))}
          <span className="ml-2 text-[11px] text-white/30">현재 언어: {selectedLang.toUpperCase()}</span>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <RefreshCw className="w-6 h-6 text-[#B56BFF] animate-spin" />
          </div>
        ) : (
          <>
            <section className="mb-8">
              <h2 className="text-sm font-semibold text-[#B56BFF] uppercase tracking-wider mb-3" data-testid="text-section-featured">
                추천 중 ({featured.length})
              </h2>
              {featured.length === 0 ? (
                <p className="text-xs text-white/30 py-4 text-center">추천작이 없습니다</p>
              ) : (
                featured.map((item, index) => renderFeaturedCard(item, index))
              )}
            </section>

            <section>
              <h2 className="text-sm font-semibold text-white/50 uppercase tracking-wider mb-3" data-testid="text-section-recent">
                최근 공개작 ({recentPublic.filter(r => !r.isFeatured).length})
              </h2>
              {recentPublic.filter(r => !r.isFeatured).length === 0 ? (
                <p className="text-xs text-white/30 py-4 text-center">공개작이 없습니다</p>
              ) : (
                recentPublic.map(renderRecentCard)
              )}
            </section>
          </>
        )}
      </div>

      {previewItem && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
          style={{ background: "rgba(0,0,0,0.7)" }}
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl p-6 max-h-[80vh] overflow-y-auto"
            style={{ background: "#1A1C3A", boxShadow: "0 8px 32px rgba(0,0,0,0.5)" }}
            onClick={(e) => e.stopPropagation()}
            data-testid="modal-preview"
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1 min-w-0 mr-4">
                <h3 className="text-lg font-bold text-[#F5F1FF] mb-1">{previewItem.title}</h3>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs text-white/50">{previewItem.genre}</span>
                  <span className="text-xs text-white/30">·</span>
                  <span className="text-xs text-white/50">{previewItem.penName}</span>
                  {previewItem.isAdult && (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-500/20 text-red-400">19+</span>
                  )}
                </div>
              </div>
              <button
                onClick={() => setPreviewItem(null)}
                className="p-1 rounded-lg text-white/40 hover:bg-white/10 transition-colors"
                data-testid="button-close-preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mb-4">
              <h4 className="text-xs font-semibold text-[#B56BFF] uppercase tracking-wider mb-2">오프닝 미리보기</h4>
              <div className="p-3 rounded-xl bg-[#12142A] border border-white/10">
                {previewItem.openingPreview ? (
                  <p className="text-sm text-white/80 leading-relaxed whitespace-pre-wrap">{previewItem.openingPreview}</p>
                ) : (
                  <div className="text-center py-3">
                    <p className="text-xs text-white/30 mb-1.5">미리보기 텍스트 없음</p>
                    <p className="text-[10px] text-white/20 leading-relaxed">이 작품은 공유 스냅샷에 오프닝 텍스트가 저장되지 않았습니다</p>
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={() => openSharePage(previewItem.shareId)}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-medium transition-all"
              style={{ background: "linear-gradient(135deg, #B56BFF, #8B5CF6)", color: "#fff" }}
              data-testid="button-open-share"
            >
              <ExternalLink className="w-4 h-4" />
              공유페이지 열기
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 px-5 py-2.5 rounded-xl text-sm font-medium z-[99999]"
          style={{ background: "#B56BFF", color: "#fff", boxShadow: "0 4px 16px rgba(181,107,255,0.4)" }}
          data-testid="text-toast"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
