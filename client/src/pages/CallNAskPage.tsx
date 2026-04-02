import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import myDeluTextLogo from "@/assets/mydelu-text.png";
import myDeluStarsLogo from "@/assets/mydelu-stars.png";

export default function CallNAskPage() {
  const [, setLocation] = useLocation();
  const [error, setError] = useState<string | null>(null);
  const attemptedRef = useRef(false);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (attemptedRef.current) return;
    attemptedRef.current = true;
    createAndRedirect();
  }, []);

  const createAndRedirect = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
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
      inFlightRef.current = false;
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

      {error ? (
        <div className="text-center">
          <p className="text-red-400/80 text-sm mb-3">{error}</p>
          <button
            data-testid="button-retry"
            onClick={() => { attemptedRef.current = false; createAndRedirect(); }}
            className="text-purple-400 text-sm underline hover:text-purple-300"
          >
            다시 시도
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4">
          <div className="flex gap-1.5">
            <span className="w-2 h-2 bg-purple-400 rounded-full animate-pulse" style={{ animationDelay: '0ms' }} />
            <span className="w-2 h-2 bg-purple-400 rounded-full animate-pulse" style={{ animationDelay: '150ms' }} />
            <span className="w-2 h-2 bg-purple-400 rounded-full animate-pulse" style={{ animationDelay: '300ms' }} />
          </div>
          <p className="text-purple-400/60 text-sm">준비 중...</p>
        </div>
      )}
    </div>
  );
}
