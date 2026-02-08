import { useState, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Heart, Search, Plus, Flame, Clock, Filter } from "lucide-react";
import myDeluTextLogo from "@/assets/mydelu-text.png";
import myDeluStarsLogo from "@/assets/mydelu-stars.png";

interface FeedItem {
  shareId: string;
  title: string;
  genre: string;
  penName: string;
  likeCount: number;
  viewCount: number;
  createdAt: string;
  isAdult: boolean;
}

interface FeedResponse {
  items: FeedItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

type SortType = 'popular' | 'latest';
type FilterType = 'all' | 'trending' | 'latest';

export default function DeluFeed() {
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<'feed' | 'maker'>('feed');
  const [filter, setFilter] = useState<FilterType>('trending');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAdult, setShowAdult] = useState(false);
  const [page, setPage] = useState(1);

  const sortMap: Record<FilterType, SortType> = {
    all: 'popular',
    trending: 'popular',
    latest: 'latest',
  };

  const { data, isLoading } = useQuery<FeedResponse>({
    queryKey: ['/api/feed', { sort: sortMap[filter], page, search: searchQuery }],
    queryFn: async () => {
      const params = new URLSearchParams({
        sort: sortMap[filter],
        page: String(page),
        limit: '20',
        ...(searchQuery.trim() ? { search: searchQuery.trim() } : {}),
      });
      const res = await fetch(`/api/feed?${params}`);
      if (!res.ok) throw new Error('Failed to fetch feed');
      return res.json();
    },
  });

  const items = (data?.items || []).map(item => ({
    ...item,
    title: item.title.replace(/\{\{[^}]+\}\}/g, '○○').replace(/\s+/g, ' ').trim(),
  }));
  const filteredItems = showAdult ? items : items.filter(item => !item.isAdult);

  const handleMakerTab = useCallback(async () => {
    setActiveTab('maker');
    try {
      const roomsResponse = await fetch('/api/callnask/rooms');
      if (!roomsResponse.ok) throw new Error('Failed');
      const rooms = await roomsResponse.json();
      const templates = rooms.filter((room: any) => room.isCallnaskTemplate === true);
      if (!templates || templates.length === 0) throw new Error('No templates');
      const defaultTemplate = templates[0];
      const cloneResponse = await fetch(`/api/callnask/rooms/${defaultTemplate.id}/clone`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!cloneResponse.ok) throw new Error('Clone failed');
      const newRoom = await cloneResponse.json();
      setLocation(`/callnask/${newRoom.embedCode}`);
    } catch {
      setActiveTab('feed');
    }
  }, [setLocation]);

  const handleCardClick = (shareId: string) => {
    setLocation(`/share/${shareId}`);
  };

  const formatTimeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours < 1) return '방금 전';
    if (hours < 24) return `${hours}시간 전`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}일 전`;
    return `${Math.floor(days / 7)}주 전`;
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        background: 'linear-gradient(180deg, #1a0a2e 0%, #0d0618 30%, #0B0E14 100%)',
      }}
      data-testid="delu-feed-page"
    >
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-[#1a0a2e]/80 border-b border-purple-900/30">
        <div className="flex items-center justify-center pt-4 pb-2">
          <div className="relative">
            <img
              src={myDeluStarsLogo}
              alt=""
              className="absolute -top-1 -right-3 w-6 h-6"
            />
            <img
              src={myDeluTextLogo}
              alt="myDelu"
              className="h-10 object-contain"
            />
          </div>
        </div>

        <div className="flex justify-center gap-1 px-4 pb-3">
          <button
            data-testid="tab-feed"
            onClick={() => setActiveTab('feed')}
            className={`px-6 py-2 rounded-full text-sm font-semibold transition-all ${
              activeTab === 'feed'
                ? 'bg-purple-600/40 text-purple-200 border border-purple-400/50 shadow-lg shadow-purple-500/20'
                : 'text-purple-400/60 hover:text-purple-300'
            }`}
          >
            델루 피드
          </button>
          <button
            data-testid="tab-maker"
            onClick={handleMakerTab}
            className={`px-6 py-2 rounded-full text-sm font-semibold transition-all ${
              activeTab === 'maker'
                ? 'bg-purple-600/40 text-purple-200 border border-purple-400/50 shadow-lg shadow-purple-500/20'
                : 'text-purple-400/60 hover:text-purple-300'
            }`}
          >
            델루 메이커
          </button>
        </div>
      </header>

      <div className="px-4 pt-3 pb-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-purple-400/60" />
          <input
            data-testid="input-search"
            type="text"
            placeholder="들러보기"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-purple-950/40 border border-purple-800/30 text-purple-100 placeholder-purple-500/50 text-sm focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/30"
          />
          {searchQuery && (
            <button
              data-testid="button-clear-search"
              onClick={() => { setSearchQuery(''); setPage(1); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-purple-400/60 hover:text-purple-300"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <div className="px-4 pb-3 flex items-center gap-2 overflow-x-auto scrollbar-hide">
        <button
          data-testid="filter-all"
          onClick={() => { setFilter('all'); setPage(1); }}
          className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
            filter === 'all'
              ? 'bg-purple-600/30 text-purple-200 border border-purple-400/40'
              : 'text-purple-400/50 border border-transparent hover:text-purple-300'
          }`}
        >
          ○ 전체
        </button>
        <button
          data-testid="filter-trending"
          onClick={() => { setFilter('trending'); setPage(1); }}
          className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center gap-1 ${
            filter === 'trending'
              ? 'bg-purple-600/30 text-purple-200 border border-purple-400/40'
              : 'text-purple-400/50 border border-transparent hover:text-purple-300'
          }`}
        >
          <Flame className="w-3 h-3" /> 인기 급상승
        </button>
        <button
          data-testid="filter-latest"
          onClick={() => { setFilter('latest'); setPage(1); }}
          className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-1 ${
            filter === 'latest'
              ? 'bg-purple-600/30 text-purple-200 border border-purple-400/40'
              : 'text-purple-400/50 border border-transparent hover:text-purple-300'
          }`}
        >
          <Clock className="w-3 h-3" /> 최신
        </button>

        <div className="flex-shrink-0 ml-auto flex items-center gap-1.5">
          <span className="text-[11px] text-purple-400/50">18+</span>
          <button
            data-testid="toggle-adult"
            onClick={() => setShowAdult(!showAdult)}
            className={`relative w-9 h-5 rounded-full transition-colors ${
              showAdult ? 'bg-purple-500' : 'bg-purple-900/50 border border-purple-700/30'
            }`}
          >
            <span
              className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                showAdult ? 'translate-x-4' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>
      </div>

      <div className="flex-1 px-4 pb-24 space-y-3 overflow-y-auto">
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="rounded-xl bg-purple-950/30 border border-purple-800/20 p-4 animate-pulse"
              >
                <div className="h-5 bg-purple-800/30 rounded w-3/4 mb-2" />
                <div className="h-3 bg-purple-800/20 rounded w-1/3 mb-2" />
                <div className="h-3 bg-purple-800/15 rounded w-full" />
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-purple-500/40 text-sm">
              {searchQuery ? '검색 결과가 없습니다' : '아직 작품이 없습니다'}
            </div>
          </div>
        ) : (
          filteredItems.map((item) => (
            <button
              key={item.shareId}
              data-testid={`card-feed-${item.shareId}`}
              onClick={() => handleCardClick(item.shareId)}
              className="w-full text-left rounded-xl bg-purple-950/25 border border-purple-800/20 p-4 hover:bg-purple-900/30 hover:border-purple-700/30 transition-all active:scale-[0.99] group"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    {item.isAdult && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-900/50 text-red-300 border border-red-700/40">
                        18+
                      </span>
                    )}
                    <h3 className="text-[15px] font-semibold text-purple-100 truncate group-hover:text-purple-50">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-xs text-purple-400/50 mb-1.5">{item.penName}</p>
                  <p className="text-xs text-purple-300/40 line-clamp-1">
                    {item.genre === 'romance' ? '로맨스' : item.genre} · {formatTimeAgo(item.createdAt)}
                  </p>
                </div>
                <div className="flex-shrink-0 flex items-center gap-1 text-purple-400/60">
                  <Heart className="w-3.5 h-3.5" />
                  <span className="text-xs">{item.likeCount}</span>
                </div>
              </div>
            </button>
          ))
        )}

        {data && data.pagination.totalPages > 1 && (
          <div className="flex justify-center gap-2 pt-4 pb-4">
            <button
              data-testid="button-prev-page"
              disabled={page <= 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
              className="px-4 py-2 rounded-lg bg-purple-950/30 border border-purple-800/20 text-purple-300 text-xs disabled:opacity-30 disabled:cursor-not-allowed hover:bg-purple-900/40"
            >
              이전
            </button>
            <span className="px-3 py-2 text-purple-400/50 text-xs">
              {page} / {data.pagination.totalPages}
            </span>
            <button
              data-testid="button-next-page"
              disabled={page >= data.pagination.totalPages}
              onClick={() => setPage(p => p + 1)}
              className="px-4 py-2 rounded-lg bg-purple-950/30 border border-purple-800/20 text-purple-300 text-xs disabled:opacity-30 disabled:cursor-not-allowed hover:bg-purple-900/40"
            >
              다음
            </button>
          </div>
        )}
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-50 px-4 pb-4 pt-2 bg-gradient-to-t from-[#0B0E14] via-[#0B0E14]/95 to-transparent">
        <button
          data-testid="button-cta-maker"
          onClick={handleMakerTab}
          className="w-full py-3.5 rounded-xl bg-purple-900/50 border border-purple-700/40 text-purple-200 text-sm font-semibold hover:bg-purple-800/50 hover:border-purple-600/50 transition-all active:scale-[0.98] flex items-center justify-center gap-2 shadow-lg shadow-purple-900/30"
        >
          <Plus className="w-4 h-4" />
          지금 떠오르는 망상 이어쓰기
        </button>
      </div>
    </div>
  );
}
