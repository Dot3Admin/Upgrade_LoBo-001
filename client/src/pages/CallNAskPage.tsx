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

  // 🚀 V585.1: 스켈레톤 UI - 실제 폼과 동일한 전체 높이/구조 표시
  return (
    <div className="h-screen flex flex-col overflow-hidden" style={{ backgroundColor: '#D8D0F0' }}>
      {/* 헤더 스켈레톤 */}
      <div className="flex-shrink-0 px-4 py-4 border-b border-purple-200">
        <div className="flex items-center justify-between max-w-6xl mx-auto">
          <div className="w-28 h-9 bg-purple-300/40 rounded-lg animate-pulse" />
          <div className="w-24 h-14 bg-purple-300/40 rounded-lg animate-pulse" />
          <div className="w-16 h-9 bg-purple-300/40 rounded-lg animate-pulse" />
        </div>
      </div>
      
      {/* 폼 스켈레톤 - 스크롤 영역 */}
      <div className="flex-1 overflow-y-auto bg-gradient-to-b from-[#6B5B95] to-[#8B4B6B] px-4 py-4">
        <div className="max-w-2xl mx-auto">
          <div className="bg-slate-900/95 rounded-xl p-4 space-y-4">
            
            {/* 1. Characters 입력 */}
            <div className="space-y-2">
              <div className="w-24 h-4 bg-slate-700/60 rounded animate-pulse" />
              <div className="flex gap-2 items-center">
                <div className="flex-1 h-10 bg-slate-800/80 rounded-lg animate-pulse" />
                <div className="w-20 h-10 bg-cyan-600/40 rounded-lg animate-pulse" />
                <div className="w-10 h-10 bg-slate-700/50 rounded-lg animate-pulse" />
              </div>
            </div>
            
            {/* 2. Genre 버튼 (8개) */}
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div key={i} className={`h-8 rounded-full animate-pulse ${i === 1 ? 'w-20 bg-purple-500/50' : 'w-20 bg-slate-700/50'}`} />
              ))}
            </div>
            
            {/* 3. Dropdowns 그리드 (8개 = 4행 2열) */}
            <div className="grid grid-cols-2 gap-3">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div key={i} className="space-y-1">
                  <div className="w-20 h-3 bg-slate-700/40 rounded animate-pulse" />
                  <div className="h-10 bg-slate-800/80 rounded-lg animate-pulse" />
                </div>
              ))}
            </div>
            
            {/* 4. KEY SITUATION TO PORTRAY */}
            <div className="space-y-2">
              <div className="w-40 h-4 bg-slate-700/60 rounded animate-pulse" />
              <div className="h-16 bg-slate-800/80 rounded-lg animate-pulse" />
            </div>
            
            {/* 5. WORLDVIEW */}
            <div className="space-y-2">
              <div className="w-24 h-4 bg-slate-700/60 rounded animate-pulse" />
              <div className="h-12 bg-slate-800/80 rounded-lg animate-pulse" />
            </div>
            
            {/* 6. PLOT */}
            <div className="space-y-2">
              <div className="w-16 h-4 bg-slate-700/60 rounded animate-pulse" />
              <div className="h-12 bg-slate-800/80 rounded-lg animate-pulse" />
            </div>
            
            {/* 7. LENGTH 슬라이더 */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <div className="w-20 h-4 bg-slate-700/60 rounded animate-pulse" />
                <div className="w-16 h-4 bg-cyan-500/40 rounded animate-pulse" />
              </div>
              <div className="h-2 bg-slate-700/50 rounded-full animate-pulse" />
              <div className="flex justify-between">
                <div className="w-10 h-3 bg-slate-700/40 rounded animate-pulse" />
                <div className="w-10 h-3 bg-slate-700/40 rounded animate-pulse" />
              </div>
            </div>
            
            {/* 8. Footer disclaimer */}
            <div className="text-center space-y-2 pt-2">
              <div className="h-3 bg-slate-700/30 rounded mx-auto w-4/5 animate-pulse" />
              <div className="h-3 bg-slate-700/30 rounded mx-auto w-3/5 animate-pulse" />
              <div className="flex justify-center gap-4 pt-1">
                <div className="w-32 h-3 bg-slate-700/40 rounded animate-pulse" />
                <div className="w-28 h-3 bg-slate-700/40 rounded animate-pulse" />
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* 9. 하단 액션 바 */}
      <div className="flex-shrink-0 px-4 py-3 bg-slate-900/95 border-t border-slate-700">
        <div className="max-w-2xl mx-auto flex gap-3">
          <div className="w-28 h-12 bg-slate-800 border border-slate-600 rounded-full animate-pulse" />
          <div className="flex-1 h-12 bg-gradient-to-r from-pink-600/50 to-purple-600/50 rounded-full animate-pulse" />
        </div>
      </div>
    </div>
  );
}
