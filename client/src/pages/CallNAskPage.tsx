import { useState } from "react";
import { useLocation } from "wouter";
import myDeluTextLogo from "@/assets/mydelu-text.png";
import myDeluStarsLogo from "@/assets/mydelu-stars.png";
import { BookOpen, Sparkles } from "lucide-react";

export default function CallNAskPage() {
  const [, setLocation] = useLocation();
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleStartMaker = async () => {
    if (isCreating) return;
    setIsCreating(true);
    setError(null);
    try {
      const roomsResponse = await fetch('/api/callnask/rooms');
      if (!roomsResponse.ok) throw new Error('템플릿 목록을 불러올 수 없습니다.');
      const rooms = await roomsResponse.json();
      const templates = rooms.filter((room: any) => room.isCallnaskTemplate === true);
      if (!templates || templates.length === 0) throw new Error('사용 가능한 템플릿이 없습니다.');
      const defaultTemplate = templates[0];
      const cloneResponse = await fetch(`/api/callnask/rooms/${defaultTemplate.id}/clone`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!cloneResponse.ok) throw new Error('새 세션을 생성할 수 없습니다.');
      const newRoom = await cloneResponse.json();
      setLocation(`/callnask/${newRoom.embedCode}`);
    } catch (err: any) {
      setError(err.message || '오류가 발생했습니다.');
      setIsCreating(false);
    }
  };

  return (
    <div
      className="h-screen flex flex-col items-center justify-center"
      style={{
        background: 'linear-gradient(180deg, #1a0a2e 0%, #0d0618 40%, #0B0E14 100%)',
      }}
      data-testid="callnask-landing"
    >
      <div className="relative mb-8">
        <img
          src={myDeluStarsLogo}
          alt=""
          className="absolute -top-2 -right-4 w-8 h-8"
        />
        <img
          src={myDeluTextLogo}
          alt="myDelu"
          className="h-14 object-contain"
        />
      </div>

      <p className="text-purple-400/60 text-sm mb-10 text-center px-8">
        나만의 이야기를 만들어보세요
      </p>

      <div className="flex flex-col gap-3 w-64">
        <button
          data-testid="button-start-maker"
          onClick={handleStartMaker}
          disabled={isCreating}
          className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-purple-600/40 text-purple-100 border border-purple-400/50 font-semibold text-sm hover:bg-purple-600/60 transition-all shadow-lg shadow-purple-500/20 disabled:opacity-50"
        >
          {isCreating ? (
            <>
              <span className="flex gap-1">
                <span className="w-1.5 h-1.5 bg-purple-300 rounded-full animate-pulse" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 bg-purple-300 rounded-full animate-pulse" style={{ animationDelay: '150ms' }} />
                <span className="w-1.5 h-1.5 bg-purple-300 rounded-full animate-pulse" style={{ animationDelay: '300ms' }} />
              </span>
              준비 중...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              델루 메이커
            </>
          )}
        </button>

        <button
          data-testid="button-open-feed"
          onClick={() => setLocation('/callnask/feed')}
          className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-purple-950/40 text-purple-300 border border-purple-800/30 font-medium text-sm hover:bg-purple-900/40 hover:border-purple-700/40 transition-all"
        >
          <BookOpen className="w-4 h-4" />
          델루 피드
        </button>
      </div>

      {error && (
        <div className="mt-6 text-center">
          <p className="text-red-400/80 text-xs mb-2">{error}</p>
          <button
            data-testid="button-retry"
            onClick={() => { setError(null); handleStartMaker(); }}
            className="text-purple-400 text-xs underline hover:text-purple-300"
          >
            다시 시도
          </button>
        </div>
      )}
    </div>
  );
}
