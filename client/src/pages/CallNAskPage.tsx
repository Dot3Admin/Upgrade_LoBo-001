import { useEffect, useState } from "react";
import { useLocation } from "wouter";

export default function CallNAskPage() {
  const [, setLocation] = useLocation();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const createNewSession = async () => {
      try {
        console.log('[SUMMON] 새 세션 생성 시작...');

        // URL에서 topic 쿼리 파라미터 추출
        const urlParams = new URLSearchParams(window.location.search);
        const topic = urlParams.get('topic');
        const sourceUrl = urlParams.get('sourceUrl');
        
        console.log('[SUMMON] 토픽:', topic, '소스URL:', sourceUrl);

        // 1. 템플릿 목록 조회
        const roomsResponse = await fetch('/api/callnask/rooms');
        if (!roomsResponse.ok) {
          throw new Error('템플릿 목록을 불러올 수 없습니다.');
        }

        const rooms = await roomsResponse.json();
        console.log('[SUMMON] 전체 목록:', rooms);

        // 템플릿만 필터링
        const templates = rooms.filter((room: any) => room.isCallnaskTemplate === true);
        console.log('[SUMMON] 템플릿 목록:', templates);

        if (!templates || templates.length === 0) {
          throw new Error('사용 가능한 템플릿이 없습니다.');
        }

        // 2. 첫 번째 템플릿을 기본값으로 사용
        const defaultTemplate = templates[0];
        console.log('[SUMMON] 기본 템플릿 선택:', defaultTemplate);

        // 3. 템플릿 복제하여 새 세션 생성 (topic 포함)
        const cloneResponse = await fetch(`/api/callnask/rooms/${defaultTemplate.id}/clone`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            initialTopic: topic,
            sourceUrl: sourceUrl
          }),
        });

        if (!cloneResponse.ok) {
          throw new Error('새 세션을 생성할 수 없습니다.');
        }

        const newRoom = await cloneResponse.json();
        console.log('[SUMMON] 새 세션 생성 완료:', newRoom);

        // 4. 새로운 embedCode로 리다이렉트 (topic을 쿼리 파라미터로 유지)
        let redirectUrl = `/callnask/${newRoom.embedCode}`;
        if (topic) {
          redirectUrl += `?topic=${encodeURIComponent(topic)}`;
          if (sourceUrl) {
            redirectUrl += `&sourceUrl=${encodeURIComponent(sourceUrl)}`;
          }
        }
        console.log('[SUMMON] 리다이렉트:', redirectUrl);
        window.location.href = redirectUrl;
      } catch (err: any) {
        console.error('[SUMMON] 세션 생성 실패:', err);
        setError(err.message || '세션을 생성하는 중 오류가 발생했습니다.');
      }
    };

    createNewSession();
  }, [setLocation]);

  if (error) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-center space-y-4 p-8">
          <div className="text-red-500 dark:text-red-400 text-lg font-medium">
            오류가 발생했습니다
          </div>
          <div className="text-gray-600 dark:text-gray-400">
            {error}
          </div>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            다시 시도
          </button>
        </div>
      </div>
    );
  }

  // 스켈레톤 UI - 페이지 구조를 먼저 표시하고 데이터만 로딩
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* 헤더 스켈레톤 */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700 animate-pulse" />
            <div className="w-24 h-5 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
          </div>
          <div className="flex items-center gap-2">
            <div className="w-20 h-8 bg-gray-200 dark:bg-gray-700 rounded-full animate-pulse" />
            <div className="w-8 h-8 bg-gray-200 dark:bg-gray-700 rounded-full animate-pulse" />
          </div>
        </div>
      </div>

      {/* 탭 스켈레톤 */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="flex justify-center gap-8 py-3">
          <div className="w-16 h-6 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
          <div className="w-16 h-6 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
        </div>
      </div>

      {/* 콘텐츠 영역 스켈레톤 */}
      <div className="p-4 space-y-4">
        {/* 뉴스 카드 스켈레톤 */}
        {[1, 2, 3].map((i) => (
          <div 
            key={i} 
            className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-200 dark:border-gray-700"
          >
            <div className="flex gap-3">
              <div className="w-20 h-20 bg-gray-200 dark:bg-gray-700 rounded-lg animate-pulse flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="w-full h-4 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                <div className="w-3/4 h-4 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                <div className="w-1/2 h-3 bg-gray-200 dark:bg-gray-700 rounded animate-pulse mt-2" />
              </div>
            </div>
          </div>
        ))}

        {/* 로딩 상태 표시 - 하단에 작게 */}
        <div className="flex items-center justify-center gap-2 py-4 text-gray-500 dark:text-gray-400">
          <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm">세션 준비 중...</span>
        </div>
      </div>
    </div>
  );
}
