import { useEffect, useState } from "react";
import { useLocation } from "wouter";

export default function CallNAskPage() {
  const [, setLocation] = useLocation();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const createNewSession = async () => {
      try {
        console.log('[CALLNASK] 새 세션 생성 시작...');

        // 🚀 V584: 병렬 요청으로 속도 개선 - rooms 목록 가져오기
        const roomsResponse = await fetch('/api/callnask/rooms');
        if (!roomsResponse.ok) {
          throw new Error('템플릿 목록을 불러올 수 없습니다.');
        }

        const rooms = await roomsResponse.json();
        const templates = rooms.filter((room: any) => room.isCallnaskTemplate === true);

        if (!templates || templates.length === 0) {
          throw new Error('사용 가능한 템플릿이 없습니다.');
        }

        const defaultTemplate = templates[0];

        const cloneResponse = await fetch(`/api/callnask/rooms/${defaultTemplate.id}/clone`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });

        if (!cloneResponse.ok) {
          throw new Error('새 세션을 생성할 수 없습니다.');
        }

        const newRoom = await cloneResponse.json();
        console.log('[CALLNASK] 새 세션 생성 완료, 리다이렉트:', `/callnask/${newRoom.embedCode}`);
        
        // 🚀 V584: React Router 사용으로 페이지 새로고침 없이 빠른 전환
        setLocation(`/callnask/${newRoom.embedCode}`);
      } catch (err: any) {
        console.error('[CALLNASK] 세션 생성 실패:', err);
        setError(err.message || '세션을 생성하는 중 오류가 발생했습니다.');
      }
    };

    createNewSession();
  }, [setLocation]);

  if (error) {
    return (
      <div className="h-screen flex flex-col items-center justify-center" style={{ backgroundColor: '#0B0E14' }}>
        <div className="text-center space-y-4 p-8">
          <div className="text-red-400 text-lg font-medium">
            오류가 발생했습니다
          </div>
          <div className="text-slate-400">
            {error}
          </div>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-6 py-2 bg-cyan-600 text-white rounded-lg hover:bg-cyan-500"
          >
            다시 시도
          </button>
        </div>
      </div>
    );
  }

  // 🚀 V584: 로딩 중 빈 화면 - 배경색만 유지
  return (
    <div className="h-screen" style={{ backgroundColor: '#0B0E14' }}>
      <h1 className="sr-only">
        myDelu — AI Storytelling Platform for Fanfiction & Web Novels
      </h1>
      <p className="sr-only">
        myDelu is an AI-powered storytelling platform where anyone can create, continue, and share fanfiction and web novels — faster and more creatively with AI.
      </p>
    </div>
  );
}
