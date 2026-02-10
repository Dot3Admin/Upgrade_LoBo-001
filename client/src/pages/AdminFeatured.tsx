import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { Star, LogOut, RefreshCw } from "lucide-react";

interface FeaturedItem {
  id: number;
  shareId: string;
  title: string;
  genre: string;
  penName: string;
  isFeatured: boolean;
  featuredOrder: number;
  featuredAt: string | null;
  featuredNote: string | null;
  viewCount: number;
  likeCount: number;
  createdAt: string;
  metadata?: Record<string, any>;
}

export default function AdminFeatured() {
  const [, setLocation] = useLocation();
  const [featured, setFeatured] = useState<FeaturedItem[]>([]);
  const [recentPublic, setRecentPublic] = useState<FeaturedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [editOrders, setEditOrders] = useState<Record<string, number>>({});

  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/featured/list", { credentials: "include" });
      if (res.status === 401 || res.status === 403) {
        setLocation("/admin/login");
        return;
      }
      const data = await res.json();
      setFeatured(data.featured || []);
      setRecentPublic(data.recentPublic || []);

      const orders: Record<string, number> = {};
      (data.featured || []).forEach((item: FeaturedItem) => {
        orders[item.shareId] = item.featuredOrder ?? 0;
      });
      (data.recentPublic || []).forEach((item: FeaturedItem) => {
        if (orders[item.shareId] === undefined) {
          orders[item.shareId] = item.featuredOrder ?? 0;
        }
      });
      setEditOrders(orders);

      console.log(`[ADMIN_UI] loaded featured=${(data.featured || []).length} recent=${(data.recentPublic || []).length}`);
    } catch {
      setToast("Failed to load list");
    } finally {
      setLoading(false);
    }
  }, [setLocation]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const handleSave = async (shareId: string, isFeatured: boolean) => {
    const order = editOrders[shareId] ?? 0;
    setSaving((prev) => ({ ...prev, [shareId]: true }));
    console.log(`[ADMIN_UI] save shareId=${shareId} isFeatured=${isFeatured} order=${order}`);

    try {
      const res = await fetch("/api/admin/featured/set", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shareId, isFeatured, featuredOrder: order }),
        credentials: "include",
      });
      if (res.status === 401 || res.status === 403) {
        setLocation("/admin/login");
        return;
      }
      const data = await res.json();
      if (data.ok) {
        setToast("Saved");
        await fetchList();
      } else {
        setToast("Save failed");
      }
    } catch {
      setToast("Network error");
    } finally {
      setSaving((prev) => ({ ...prev, [shareId]: false }));
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST", credentials: "include" });
    setLocation("/admin/login");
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

  const renderRow = (item: FeaturedItem) => {
    const isSaving = saving[item.shareId] || false;
    const isAdult = item.metadata && (item.metadata as any).isAdult;
    return (
      <div
        key={item.shareId}
        className="flex flex-col gap-2 p-4 rounded-xl mb-3"
        style={{ background: "rgba(181,107,255,0.06)", border: "1px solid rgba(181,107,255,0.12)" }}
        data-testid={`row-featured-${item.shareId}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h4 className="text-sm font-semibold text-[#F5F1FF] truncate">{item.title}</h4>
              {isAdult && (
                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-500/20 text-red-400" data-testid={`badge-adult-${item.shareId}`}>19+</span>
              )}
              {item.isFeatured && (
                <Star className="w-3.5 h-3.5 text-[#FFCC00] flex-shrink-0" fill="#FFCC00" />
              )}
            </div>
            <p className="text-[10px] text-white/30 font-mono truncate" data-testid={`text-shareid-${item.shareId}`}>
              {item.shareId}
            </p>
            <p className="text-[10px] text-white/40 mt-0.5">
              {item.genre} &middot; {item.penName} &middot; {formatDate(item.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 mt-1">
          <label className="flex items-center gap-2 cursor-pointer">
            <span className="text-xs text-white/50">Featured</span>
            <button
              onClick={() => handleSave(item.shareId, !item.isFeatured)}
              disabled={isSaving}
              className="relative w-10 h-5 rounded-full transition-colors"
              style={{ background: item.isFeatured ? "#B56BFF" : "rgba(255,255,255,0.1)" }}
              data-testid={`toggle-featured-${item.shareId}`}
            >
              <div
                className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform"
                style={{ left: item.isFeatured ? "22px" : "2px" }}
              />
            </button>
          </label>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-white/50">Order</span>
            <input
              type="number"
              value={editOrders[item.shareId] ?? 0}
              onChange={(e) => setEditOrders((prev) => ({ ...prev, [item.shareId]: parseInt(e.target.value) || 0 }))}
              className="w-16 px-2 py-1 rounded-lg text-xs text-white bg-[#12142A] border border-white/10 focus:border-[#B56BFF] focus:outline-none text-center"
              data-testid={`input-order-${item.shareId}`}
            />
          </div>

          <button
            onClick={() => handleSave(item.shareId, item.isFeatured)}
            disabled={isSaving}
            className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all disabled:opacity-40"
            style={{ background: "linear-gradient(135deg, #B56BFF, #8B5CF6)", color: "#fff" }}
            data-testid={`button-save-${item.shareId}`}
          >
            {isSaving ? "..." : "Save"}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#0F1020] text-white">
      <div className="max-w-3xl mx-auto p-4">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Star className="w-6 h-6 text-[#FFCC00]" fill="#FFCC00" />
            <h1 className="text-xl font-bold text-[#F5F1FF]" data-testid="text-featured-title">Featured Management</h1>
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
              Logout
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <RefreshCw className="w-6 h-6 text-[#B56BFF] animate-spin" />
          </div>
        ) : (
          <>
            <section className="mb-8">
              <h2 className="text-sm font-semibold text-[#B56BFF] uppercase tracking-wider mb-3" data-testid="text-section-featured">
                Featured ({featured.length})
              </h2>
              {featured.length === 0 ? (
                <p className="text-xs text-white/30 py-4 text-center">No featured items yet</p>
              ) : (
                featured.map(renderRow)
              )}
            </section>

            <section>
              <h2 className="text-sm font-semibold text-white/50 uppercase tracking-wider mb-3" data-testid="text-section-recent">
                Recent Public ({recentPublic.length})
              </h2>
              {recentPublic.length === 0 ? (
                <p className="text-xs text-white/30 py-4 text-center">No public items</p>
              ) : (
                recentPublic.map(renderRow)
              )}
            </section>
          </>
        )}
      </div>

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
