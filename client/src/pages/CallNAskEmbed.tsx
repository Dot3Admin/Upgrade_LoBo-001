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

  // 🚀 V584: 로딩 화면 간소화 - 빈 배경만 표시하여 깜빡임 최소화
  if (loadingStage !== 'READY') {
    return (
      <div className="h-screen" style={{ backgroundColor: '#0B0E14' }} />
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
