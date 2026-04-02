import { useState, useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Heart, Search, Flame, Clock, ArrowLeft } from "lucide-react";
import { resolveLang } from "@/lib/lang";
import myDeluTextLogo from "@/assets/mydelu-text.png";
import myDeluStarsLogo from "@/assets/mydelu-stars.png";
import DeluCastingBar from "@/components/DeluCastingBar";
import { type DeluCastingPrefs, loadDeluCastingPrefs } from "@/lib/deluCastingPrefs";
import { type CastingPrefs, loadCastingPrefs, applyCasting } from "@/lib/castingPrefs";
import { KPOP_GROUPS } from "@shared/kpopGroups";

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

type Gender = 'male' | 'female';
const groupTokenMap: Map<string, Gender> = new Map();
const memberTokenMap: Map<string, Gender> = new Map();

for (const g of KPOP_GROUPS) {
  const gen = g.gender as Gender;
  groupTokenMap.set(g.name, gen);
  if (g.nameEn) groupTokenMap.set(g.nameEn, gen);
  for (const a of g.aliases) groupTokenMap.set(a, gen);

  for (const m of g.members) {
    memberTokenMap.set(m.name, gen);
    if (m.nameEn) memberTokenMap.set(m.nameEn, gen);
    if (m.aliases) {
      for (const a of m.aliases) memberTokenMap.set(a, gen);
    }
  }
}

const groupTokensByLen = [...groupTokenMap.entries()].sort((a, b) => b[0].length - a[0].length);
const memberTokensByLen = [...memberTokenMap.entries()].sort((a, b) => b[0].length - a[0].length);

function applyDeluCasting(text: string | null | undefined, prefs: DeluCastingPrefs): string {
  if (!text) return '';
  let t = text;

  // (a) 내 이름 토큰: MINSOO/minsoo/민수 → myTitle
  if (prefs.myTitle) {
    t = t.replace(/\bMINSOO\b/gi, prefs.myTitle);
    t = t.replaceAll('민수', prefs.myTitle);
    t = t.replace(/나\(([^)]+)\)/g, `나(${prefs.myTitle})`);
    t = t.replace(/나\[([^\]]+)\]/g, `나[${prefs.myTitle}]`);
    t = t.replace(/^나,/, `나(${prefs.myTitle}),`);
    t = t.replace(/^나\s/, `나(${prefs.myTitle}) `);
  }

  // (b) 그룹명 치환 (긴 토큰부터 매칭)
  for (const [token, gender] of groupTokensByLen) {
    const replacement = gender === 'female' ? prefs.favGroupFemale : prefs.favGroupMale;
    if (!replacement) continue;
    const re = new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    t = t.replace(re, replacement);
  }

  // (c) 멤버명 치환 (긴 토큰부터 매칭)
  for (const [token, gender] of memberTokensByLen) {
    if (token.length < 2) continue;
    const replacement = gender === 'female' ? prefs.favFemale : prefs.favMale;
    if (!replacement) continue;
    const re = new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    t = t.replace(re, replacement);
  }

  return t;
}

function hasBatchim(ch: string): boolean {
  const code = ch.charCodeAt(0);
  if (code < 0xAC00 || code > 0xD7A3) return false;
  return (code - 0xAC00) % 28 !== 0;
}

function fixJosa(text: string): string {
  const boundary = '(?=[^ㄱ-ㅎㅏ-ㅣ\\uAC00-\\uD7A3]|$)';
  return text
    .replace(new RegExp(`([\\uAC00-\\uD7A3])(과|와)${boundary}`, 'g'), (_, prev) => {
      return prev + (hasBatchim(prev) ? '과' : '와');
    })
    .replace(new RegExp(`([\\uAC00-\\uD7A3])(은|는)${boundary}`, 'g'), (_, prev) => {
      return prev + (hasBatchim(prev) ? '은' : '는');
    })
    .replace(new RegExp(`([\\uAC00-\\uD7A3])(이|가)${boundary}`, 'g'), (_, prev) => {
      return prev + (hasBatchim(prev) ? '이' : '가');
    })
    .replace(new RegExp(`([\\uAC00-\\uD7A3])(을|를)${boundary}`, 'g'), (_, prev) => {
      return prev + (hasBatchim(prev) ? '을' : '를');
    });
}

function isAsciiOnly(s: string): boolean {
  return /^[A-Za-z0-9]+$/.test(s);
}

function postProcessDeluText(text: string, prefs: DeluCastingPrefs): string {
  let t = text;

  const groupVals = [prefs.favGroupMale, prefs.favGroupFemale].filter(Boolean) as string[];
  for (const gv of groupVals) {
    if (isAsciiOnly(gv) && gv !== gv.toUpperCase()) {
      t = t.replaceAll(gv, gv.toUpperCase());
    }
  }

  const validGroupSet = new Set(groupVals.map(v => isAsciiOnly(v) ? v.toUpperCase() : v));
  const myTitleVal = prefs.myTitle || '';
  t = t.replace(/([\uAC00-\uD7A3A-Za-z]+)\(([^)]+)\)/g, (match, name, inside) => {
    if (name === '나') return match;
    if (myTitleVal && inside === myTitleVal) return match;
    const normalizedInside = isAsciiOnly(inside) ? inside.toUpperCase() : inside;
    if (validGroupSet.has(normalizedInside)) return `${name}(${normalizedInside})`;
    return name;
  });

  t = fixJosa(t);

  return t;
}

const KNOWN_KPOP_TOKENS = ['트와이스', '블랙핑크', '정국', '유진', '장원영', '에스파', '뉴진스', '방탄소년단', '윈터', '카리나', '민지', '하니'];
function checkRemainingTokens(text: string, prefs: DeluCastingPrefs): string[] {
  const prefsValues = new Set([prefs.myTitle, prefs.favMale, prefs.favFemale, prefs.favGroupMale, prefs.favGroupFemale].filter(Boolean));
  return KNOWN_KPOP_TOKENS.filter(tok => text.includes(tok) && !prefsValues.has(tok));
}

export default function DeluFeed() {
  const [, setLocation] = useLocation();
  const [filter, setFilter] = useState<FilterType>('trending');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAdult, setShowAdult] = useState(false);
  const [page, setPage] = useState(1);
  const [castingPrefs, setCastingPrefs] = useState<CastingPrefs>(() => loadCastingPrefs());
  const [deluPrefs, setDeluPrefs] = useState<DeluCastingPrefs>(() => loadDeluCastingPrefs());

  const handleCastingApply = useCallback((prefs: CastingPrefs) => {
    setCastingPrefs(prefs);
  }, []);

  const sortMap: Record<FilterType, SortType> = {
    all: 'popular',
    trending: 'popular',
    latest: 'latest',
  };

  const { data, isLoading } = useQuery<FeedResponse>({
    queryKey: ['/api/feed', { sort: sortMap[filter], page, search: searchQuery }],
    queryFn: async () => {
      const lang = resolveLang();
      const params = new URLSearchParams({
        sort: sortMap[filter],
        page: String(page),
        limit: '20',
        lang,
        ...(searchQuery.trim() ? { search: searchQuery.trim() } : {}),
      });
      const res = await fetch(`/api/feed?${params}`);
      if (!res.ok) throw new Error('Failed to fetch feed');
      return res.json();
    },
    refetchOnWindowFocus: false,
    staleTime: 60 * 1000,
  });

  const feedItems = data?.items;

  const processedItems = useMemo(() => {
    const items = (feedItems || []).map(item => ({
      ...item,
      title: item.title.replace(/\{\{[^}]+\}\}/g, '○○').replace(/\s+/g, ' ').trim(),
    }));
    return items.map(item => ({
      ...item,
      _finalTitle: postProcessDeluText(applyDeluCasting(applyCasting(item.title, castingPrefs), deluPrefs), deluPrefs),
      _finalPenName: postProcessDeluText(applyDeluCasting(item.penName, deluPrefs), deluPrefs),
    }));
  }, [feedItems, deluPrefs, castingPrefs]);

  if (import.meta.env.DEV && processedItems.length > 0) {
    console.log('[DEV-DIAG] deluPrefs:', deluPrefs);
    processedItems.slice(0, 30).forEach((s, i) => {
      const beforeTitle = s.title;
      const afterTitle = applyDeluCasting(applyCasting(beforeTitle, castingPrefs), deluPrefs);
      const finalTitle = s._finalTitle;
      const remaining = checkRemainingTokens(finalTitle, deluPrefs);
      const naParenOk = /나\([^)]+\)/.test(beforeTitle) ? /나\([^)]+\)/.test(finalTitle) : true;
      console.log(`[DEV-DIAG] title#${i} before="${beforeTitle}" → after="${afterTitle}" → final="${finalTitle}" 잔존=[${remaining.join(',')}] 나()보존=${naParenOk}`);
    });
    processedItems.slice(0, 3).forEach((s, i) => {
      const beforePen = s.penName;
      const afterPen = applyDeluCasting(beforePen, deluPrefs);
      const finalPen = s._finalPenName;
      console.log(`[DEV-DIAG] penName#${i} before="${beforePen}" → after="${afterPen}" → final="${finalPen}"`);
    });
  }
  const filteredItems = showAdult ? processedItems : processedItems.filter(item => !item.isAdult);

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
      className="h-screen flex flex-col overflow-hidden"
      style={{
        background: 'linear-gradient(180deg, #1a0a2e 0%, #0d0618 30%, #0B0E14 100%)',
      }}
      data-testid="delu-feed-page"
    >
      {import.meta.env.DEV && (
        <div className="px-3 py-1 bg-yellow-900/40 text-yellow-300/80 text-[10px] font-mono leading-tight border-b border-yellow-700/30" data-testid="dev-casting-diag">
          [DEV] prefsLoaded={String(!!deluPrefs)} | myTitle="{deluPrefs.myTitle}" favMale="{deluPrefs.favMale}" favFemale="{deluPrefs.favFemale}" favGroupMale="{deluPrefs.favGroupMale}" favGroupFemale="{deluPrefs.favGroupFemale}"
        </div>
      )}
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-[#1a0a2e]/80 border-b border-purple-900/30">
        <div className="flex items-center px-4 pt-4 pb-2">
          <button
            data-testid="button-back"
            onClick={() => setLocation('/callnask')}
            className="p-1.5 rounded-lg text-purple-400/60 hover:text-purple-300 hover:bg-purple-800/20 transition-all"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 flex justify-center">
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
          <div className="w-8" />
        </div>

        <div className="text-center pb-2">
          <span className="text-purple-300/80 text-xs font-medium">델루 피드</span>
        </div>

        <div className="px-4 pt-2 pb-2">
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
      </header>

      <div className="flex-1 px-4 pb-4 space-y-3 overflow-y-auto">
        {isLoading ? (
          <div className="space-y-3 pt-3">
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
                      {item._finalTitle}
                    </h3>
                  </div>
                  <p className="text-xs text-purple-400/50 mb-1.5">{item._finalPenName}</p>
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
      <DeluCastingBar value={deluPrefs} onChange={setDeluPrefs} />
    </div>
  );
}
