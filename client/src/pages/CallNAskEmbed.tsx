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

  // 🚀 V585: 스켈레톤 UI - 폼 레이아웃 플레이스홀더 표시
  if (loadingStage !== 'READY') {
    return (
      <div className="h-screen flex flex-col" style={{ backgroundColor: '#D8D0F0' }}>
        {/* 헤더 스켈레톤 */}
        <div className="px-4 py-4 border-b border-purple-200">
          <div className="flex items-center justify-between max-w-6xl mx-auto">
            {/* 닉네임 버튼 */}
            <div className="w-24 h-9 bg-purple-200/50 rounded-lg animate-pulse" />
            {/* 로고 */}
            <div className="w-32 h-16 bg-purple-200/50 rounded-lg animate-pulse" />
            {/* 언어/설정 */}
            <div className="w-20 h-9 bg-purple-200/50 rounded-lg animate-pulse" />
          </div>
        </div>
        
        {/* 폼 스켈레톤 */}
        <div className="flex-1 bg-gradient-to-b from-[#6B5B95] to-[#8B4B6B] px-4 py-6">
          <div className="max-w-2xl mx-auto">
            <div className="bg-slate-900/90 rounded-lg p-4 space-y-4">
              {/* 캐릭터 입력 영역 */}
              <div className="space-y-2">
                <div className="w-24 h-4 bg-slate-700 rounded animate-pulse" />
                <div className="flex gap-2">
                  <div className="w-20 h-8 bg-purple-600/30 rounded-full animate-pulse" />
                  <div className="w-24 h-8 bg-purple-600/30 rounded-full animate-pulse" />
                  <div className="flex-1 h-8 bg-slate-800 rounded-full animate-pulse" />
                </div>
              </div>
              
              {/* +19 토글 영역 */}
              <div className="flex items-center justify-between py-2">
                <div className="w-32 h-4 bg-slate-700 rounded animate-pulse" />
                <div className="w-12 h-6 bg-slate-700 rounded-full animate-pulse" />
              </div>
              
              {/* 장르 버튼 영역 */}
              <div className="space-y-2">
                <div className="w-20 h-4 bg-slate-700 rounded animate-pulse" />
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <div key={i} className="w-16 h-8 bg-slate-700/50 rounded-full animate-pulse" />
                  ))}
                </div>
              </div>
              
              {/* 드롭다운 영역 */}
              <div className="grid grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-10 bg-slate-800 rounded-lg animate-pulse" />
                ))}
              </div>
              
              {/* 입력창 영역 */}
              <div className="space-y-2">
                <div className="h-24 bg-slate-800 rounded-lg animate-pulse" />
                <div className="flex justify-end">
                  <div className="w-20 h-10 bg-purple-600/50 rounded-lg animate-pulse" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in" style={{ backgroundColor: '#0B0E14' }}>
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
