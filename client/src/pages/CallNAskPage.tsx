import { useEffect, useState } from "react";
import { useLocation } from "wouter";

export default function CallNAskPage() {
  const [, setLocation] = useLocation();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const createNewSession = async () => {
      try {
        console.log('[VERDICT 고정 URL] 새 세션 생성 시작...');

        // 1. 템플릿 목록 조회
        const roomsResponse = await fetch('/api/callnask/rooms');
        if (!roomsResponse.ok) {
          throw new Error('템플릿 목록을 불러올 수 없습니다.');
        }

        const rooms = await roomsResponse.json();
        console.log('[VERDICT 고정 URL] 전체 목록:', rooms);

        // 템플릿만 필터링
        const templates = rooms.filter((room: any) => room.isCallnaskTemplate === true);
        console.log('[VERDICT 고정 URL] 템플릿 목록:', templates);

        if (!templates || templates.length === 0) {
          throw new Error('사용 가능한 템플릿이 없습니다.');
        }

        // 2. 첫 번째 템플릿을 기본값으로 사용
        const defaultTemplate = templates[0];
        console.log('[VERDICT 고정 URL] 기본 템플릿 선택:', defaultTemplate);

        // 3. 템플릿 복제하여 새 세션 생성
        const cloneResponse = await fetch(`/api/callnask/rooms/${defaultTemplate.id}/clone`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });

        if (!cloneResponse.ok) {
          throw new Error('새 세션을 생성할 수 없습니다.');
        }

        const newRoom = await cloneResponse.json();
        console.log('[VERDICT 고정 URL] 새 세션 생성 완료:', newRoom);

        // 4. 새로운 embedCode로 리다이렉트
        console.log('[VERDICT 고정 URL] 리다이렉트:', `/callnask/${newRoom.embedCode}`);
        window.location.href = `/callnask/${newRoom.embedCode}`;
      } catch (err: any) {
        console.error('[VERDICT 고정 URL] 세션 생성 실패:', err);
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

  // 🎯 Step 219: 다크 테마 스켈레톤 UI - SUMMON 로고 + 펄스 애니메이션
  return (
    <div className="min-h-screen" style={{ backgroundColor: '#0B0E14' }}>
      {/* SUMMON 로고 + 펄스 애니메이션 */}
      <div className="flex flex-col items-center justify-center pt-16 pb-8">
        <h1 className="text-3xl font-bold text-white tracking-widest mb-4">SUMMON</h1>
        <div className="flex gap-2 mb-4">
          <span className="w-2 h-2 bg-cyan-400 rounded-full animate-pulse" style={{ animationDelay: '0ms' }}></span>
          <span className="w-2 h-2 bg-cyan-400 rounded-full animate-pulse" style={{ animationDelay: '150ms' }}></span>
          <span className="w-2 h-2 bg-cyan-400 rounded-full animate-pulse" style={{ animationDelay: '300ms' }}></span>
        </div>
        <p className="text-sm text-slate-400">Summoning perspectives...</p>
      </div>

      {/* 헤더 스켈레톤 - 다크 테마 */}
      <div className="border-b border-slate-800">
        <div className="flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-slate-700 animate-pulse" />
            <div className="w-24 h-5 bg-slate-700 rounded animate-pulse" />
          </div>
          <div className="flex items-center gap-2">
            <div className="w-20 h-8 bg-slate-700 rounded-full animate-pulse" />
            <div className="w-8 h-8 bg-slate-700 rounded-full animate-pulse" />
          </div>
        </div>
      </div>

      {/* 탭 스켈레톤 - 다크 테마 */}
      <div className="border-b border-slate-800">
        <div className="flex justify-center gap-8 py-3">
          <div className="w-16 h-6 bg-slate-700 rounded animate-pulse" />
          <div className="w-16 h-6 bg-slate-700 rounded animate-pulse" />
        </div>
      </div>

      {/* 콘텐츠 영역 스켈레톤 - 다크 테마 */}
      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div 
            key={i} 
            className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4 animate-pulse"
          >
            <div className="flex items-start gap-3 mb-3">
              <div className="w-8 h-8 bg-slate-700 rounded-full flex-shrink-0"></div>
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-slate-700 rounded w-3/4"></div>
                <div className="h-3 bg-slate-700/60 rounded w-1/2"></div>
              </div>
            </div>
            <div className="space-y-2">
              <div className="h-3 bg-slate-700/50 rounded w-full"></div>
              <div className="h-3 bg-slate-700/50 rounded w-5/6"></div>
              <div className="h-3 bg-slate-700/50 rounded w-4/6"></div>
            </div>
            <div className="mt-4 flex gap-2">
              <div className="h-6 w-16 bg-slate-700/40 rounded"></div>
              <div className="h-6 w-16 bg-slate-700/40 rounded"></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
