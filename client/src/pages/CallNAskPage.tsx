import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import myDeluLogo from "@/assets/mydelu-logo.png";
import { getServiceDescriptor } from "@/lib/serviceDescriptor";

export default function CallNAskPage() {
  const [, setLocation] = useLocation();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const createNewSession = async () => {
      try {
        console.log('[VERDICT 고정 URL] 새 세션 생성 시작...');

        const roomsResponse = await fetch('/api/callnask/rooms');
        if (!roomsResponse.ok) {
          throw new Error('템플릿 목록을 불러올 수 없습니다.');
        }

        const rooms = await roomsResponse.json();
        console.log('[VERDICT 고정 URL] 전체 목록:', rooms);

        const templates = rooms.filter((room: any) => room.isCallnaskTemplate === true);
        console.log('[VERDICT 고정 URL] 템플릿 목록:', templates);

        if (!templates || templates.length === 0) {
          throw new Error('사용 가능한 템플릿이 없습니다.');
        }

        const defaultTemplate = templates[0];
        console.log('[VERDICT 고정 URL] 기본 템플릿 선택:', defaultTemplate);

        const cloneResponse = await fetch(`/api/callnask/rooms/${defaultTemplate.id}/clone`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });

        if (!cloneResponse.ok) {
          throw new Error('새 세션을 생성할 수 없습니다.');
        }

        const newRoom = await cloneResponse.json();
        console.log('[VERDICT 고정 URL] 새 세션 생성 완료:', newRoom);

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

  return (
    <div className="h-screen flex flex-col items-center justify-center" style={{ backgroundColor: '#0B0E14' }}>
      <img src={myDeluLogo} alt="myDelu" className="w-48 h-auto mb-6" />
      <div className="flex gap-2 mb-4">
        <span className="w-2 h-2 bg-cyan-400 rounded-full animate-pulse" style={{ animationDelay: '0ms' }}></span>
        <span className="w-2 h-2 bg-cyan-400 rounded-full animate-pulse" style={{ animationDelay: '150ms' }}></span>
        <span className="w-2 h-2 bg-cyan-400 rounded-full animate-pulse" style={{ animationDelay: '300ms' }}></span>
      </div>
      <p className="text-sm text-slate-400">{getServiceDescriptor()}</p>
    </div>
  );
}
