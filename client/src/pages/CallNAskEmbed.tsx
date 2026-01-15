import { useState, useEffect, useRef } from "react";
import { useParams } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import CallNAskUnified from "./CallNAskUnified";
import myDeluLogo from "@/assets/mydelu-logo.png";
import { getServiceDescriptor } from "@/lib/serviceDescriptor";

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
        
        setLoadingStage('TRANSITIONING');
        setTimeout(() => {
          setLoadingStage('READY');
        }, 300);
        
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
      setLoadingStage('TRANSITIONING');
      setTimeout(() => {
        setLoadingStage('READY');
      }, 300);
    } else {
      createSessionMutation.mutate();
    }
  }, [embedCode]);

  if (loadingStage === 'INITIALIZING') {
    return (
      <div className="h-screen flex flex-col items-center justify-center animate-fade-in" style={{ backgroundColor: '#0B0E14' }}>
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

  if (loadingStage === 'TRANSITIONING') {
    return (
      <div className="h-screen flex flex-col items-center justify-center animate-fade-out" style={{ backgroundColor: '#0B0E14' }}>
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
