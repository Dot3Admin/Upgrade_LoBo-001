import { useState, useEffect, useRef } from "react";
import { useParams } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import CallNAskUnified from "./CallNAskUnified";

interface Agent {
  id: number;
  name: string;
  icon: string;
  backgroundColor: string;
  category?: string;
  description?: string;
}

type LoadingStage = 'INITIALIZING' | 'TRANSITIONING' | 'READY';

export default function CallNAskEmbed() {
  const { embedCode } = useParams<{ embedCode: string }>();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [guestToken, setGuestToken] = useState<string | null>(null);
  const [groupChatId, setGroupChatId] = useState<number | null>(null);
  const [loadingStage, setLoadingStage] = useState<LoadingStage>('INITIALIZING');
  const isRefreshing = useRef(false);

  const refreshToken = () => {
    if (isRefreshing.current) {
      return;
    }
    
    isRefreshing.current = true;
    localStorage.removeItem(`callnask_token_${embedCode}`);
    setGuestToken(null);
    setLoadingStage('INITIALIZING');
    createSessionMutation.mutate();
  };

  const createSessionMutation = useMutation({
    mutationFn: async () => {
      const requestStartTime = Date.now();
      
      const response = await fetch(`/api/embed/${embedCode}/session`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Origin': window.location.origin
        },
        body: JSON.stringify({
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          screenWidth: window.screen.width,
          screenHeight: window.screen.height,
          referrer: document.referrer || null,
          requestStartTime,
        }),
      });
      if (!response.ok) {
        throw new Error('Failed to create session');
      }
      return response.json();
    },
    onSuccess: async (data: { token: string; expiresAt: string; groupChatId: number }) => {
      try {
        setGuestToken(data.token);
        setGroupChatId(data.groupChatId);
        localStorage.setItem(`callnask_token_${embedCode}`, data.token);
        localStorage.setItem(`callnask_groupChatId_${embedCode}`, String(data.groupChatId));
        console.log('[VERDICT] New session created, groupChatId:', data.groupChatId, 'expires:', data.expiresAt);
        
        // 🚀 V584: 300ms 대기 제거 - 즉시 READY 상태로 전환
        setLoadingStage('READY');
        
        queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/agents`] });
        queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/messages`] });
      } finally {
        isRefreshing.current = false;
      }
    },
    onError: () => {
      isRefreshing.current = false;
      toast({
        title: "오류",
        description: "세션 생성에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const { data: agentsData } = useQuery<{ agents: Agent[]; maxAgents: number }>({
    queryKey: [`/api/embed/${embedCode}/agents`],
    enabled: !!guestToken,
    queryFn: async () => {
      const response = await fetch(`/api/embed/${embedCode}/agents`, {
        headers: { 
          'Authorization': `Bearer ${guestToken}`,
          'Origin': window.location.origin
        }
      });
      if (response.status === 401) {
        refreshToken();
        throw new Error('Token expired');
      }
      if (!response.ok) throw new Error('Failed to fetch agents');
      return response.json();
    },
    retry: false,
  });

  const agents = agentsData?.agents || [];

  useEffect(() => {
    const savedToken = localStorage.getItem(`callnask_token_${embedCode}`);
    const savedGroupChatId = localStorage.getItem(`callnask_groupChatId_${embedCode}`);
    if (savedToken) {
      setGuestToken(savedToken);
      if (savedGroupChatId) {
        setGroupChatId(parseInt(savedGroupChatId, 10));
      }
      // 🚀 V584: 300ms 대기 제거 - 즉시 READY 상태로 전환
      setLoadingStage('READY');
    } else {
      createSessionMutation.mutate();
    }
  }, [embedCode]);

  // 🚀 V585.1: 스켈레톤 UI - 실제 폼과 동일한 전체 높이/구조 표시
  if (loadingStage !== 'READY') {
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
                {['Romance', 'Possession', 'Regression', 'Office', 'School', 'Fantasy', 'Comedy', 'Other'].map((_, i) => (
                  <div key={i} className={`h-8 rounded-full animate-pulse ${i === 0 ? 'w-20 bg-purple-500/50' : 'w-20 bg-slate-700/50'}`} />
                ))}
              </div>
              
              {/* 3. Dropdowns 그리드 (8개 = 4행 2열) */}
              <div className="grid grid-cols-2 gap-3">
                {['Relationship', 'Location', 'Time', 'Hook', 'Trope', 'Tone', 'Style', '+18'].map((label, i) => (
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

  // 🚀 V585.3: 매끄러운 전환 - 배경 없이 페이드인만 적용
  return (
    <div className="animate-fade-in">
      <CallNAskUnified
        embedCode={embedCode!}
        guestToken={guestToken}
        agents={agents}
        groupChatId={groupChatId || undefined}
        onAgentsUpdate={() => {
          queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/agents`] });
        }}
      />
    </div>
  );
}
