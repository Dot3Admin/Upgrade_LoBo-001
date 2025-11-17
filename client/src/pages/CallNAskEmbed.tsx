import { useState, useEffect, useRef } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Users, MessageCircle, Send, Check, ChevronLeft, Settings, X, ChevronRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import CallNAskHome from "./CallNAskHome";
import CallNAskChat from "./CallNAskChat";

interface Agent {
  id: number;
  name: string;
  icon: string;
  backgroundColor: string;
  category?: string;
  description?: string;
}

interface Message {
  id: number;
  content: string;
  senderName?: string;
  agentId?: number;
  agentName?: string;
  agent?: Agent;
  createdAt: string;
}

interface Candidate {
  fullName: string;
  primaryDescriptor: string;
  notability: number;
  confidence: number;
  isUnique: boolean;
}

export default function CallNAskEmbed() {
  const { embedCode } = useParams<{ embedCode: string }>();
  const [location, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [guestToken, setGuestToken] = useState<string | null>(null);
  const [selectedAgentIds, setSelectedAgentIds] = useState<number[]>([]);
  const [view, setView] = useState<"home" | "create" | "chat">("home");
  const [activeTab, setActiveTab] = useState<"create" | "chat">("create");
  const [messageInput, setMessageInput] = useState("");
  const [characterInput, setCharacterInput] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [showCandidateSelection, setShowCandidateSelection] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const [isWaitingForResponse, setIsWaitingForResponse] = useState(false);
  const messageCountWhenSent = useRef<number>(0); // 메시지 전송 시점의 메시지 개수
  const isRefreshing = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastSubmitTimeStamp = useRef<number>(0); // React StrictMode 중복 방지용

  // Token 리프레시 함수 (401 에러 시 자동 호출, race condition 방지)
  const refreshToken = () => {
    if (isRefreshing.current) {
      console.log('[CallNAsk] Token refresh already in progress, skipping...');
      return;
    }
    
    console.log('[CallNAsk] Token expired, refreshing...');
    isRefreshing.current = true;
    
    localStorage.removeItem(`callnask_token_${embedCode}`);
    setGuestToken(null);
    createSessionMutation.mutate();
  };

  // Guest 세션 생성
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
          requestStartTime, // 서버에서 latency 계산용
        }),
      });
      if (!response.ok) {
        throw new Error('Failed to create session');
      }
      return response.json();
    },
    onSuccess: async (data: { token: string; expiresAt: string }) => {
      try {
        setGuestToken(data.token);
        localStorage.setItem(`callnask_token_${embedCode}`, data.token);
        console.log('[CallNAsk] New session created, expires:', data.expiresAt);
        
        // Invalidate queries to refetch with new token
        // Note: 생성된 캐릭터는 서버의 guestSession에 저장되므로 자동으로 복원됨
        queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/agents`] });
        queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/messages`] });
      } finally {
        // Always reset refresh flag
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

  // 공개 에이전트 목록 조회
  const { data: agentsData } = useQuery<{ agents: Agent[]; selectedAgents?: number[]; maxAgents: number }>({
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
      const data = await response.json();
      
      // 서버로부터 선택된 에이전트 복원
      if (data.selectedAgents && Array.isArray(data.selectedAgents)) {
        setSelectedAgentIds(data.selectedAgents);
        console.log('[CallNAsk] Restored selected agents:', data.selectedAgents);
      }
      
      return data;
    },
    retry: false,
  });

  const agents = agentsData?.agents || [];
  const maxAgents = agentsData?.maxAgents || 5;

  // 메시지 목록 조회
  const { data: messages = [] } = useQuery<Message[]>({
    queryKey: [`/api/embed/${embedCode}/messages`],
    enabled: activeTab === "chat" && !!guestToken,
    refetchInterval: 3000,
    queryFn: async () => {
      const response = await fetch(`/api/embed/${embedCode}/messages`, {
        headers: {
          'Authorization': `Bearer ${guestToken}`,
          'Origin': window.location.origin
        }
      });
      if (response.status === 401) {
        refreshToken();
        throw new Error('Token expired');
      }
      if (!response.ok) throw new Error('Failed to fetch messages');
      return response.json();
    },
    retry: false,
  });

  // 🔎 인물 검색 mutation (disambiguate)
  const disambiguateMutation = useMutation({
    mutationFn: async (characterName: string) => {
      const response = await fetch(`/api/embed/${embedCode}/disambiguate`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${guestToken}`,
          'Origin': window.location.origin
        },
        body: JSON.stringify({ characterName }),
      });
      if (response.status === 401) {
        refreshToken();
        throw new Error('Token expired');
      }
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to disambiguate character');
      }
      return response.json();
    },
    onSuccess: (data: { status: 'unique' | 'needsSelection'; candidates: Candidate[]; query: string }) => {
      if (data.status === 'unique' && data.candidates.length > 0) {
        // 유일한 인물이면 바로 생성
        confirmCharacterMutation.mutate(data.candidates[0]);
      } else {
        // 여러 후보가 있으면 선택 UI 표시
        setCandidates(data.candidates);
        setShowCandidateSelection(true);
        setCurrentPage(0);
      }
    },
    onError: (error: any) => {
      if (error.message !== 'Token expired') {
        toast({
          title: "오류",
          description: error.message || "인물 검색에 실패했습니다.",
          variant: "destructive",
        });
      }
    },
  });

  // ✅ 선택된 인물로 캐릭터 생성 mutation (confirm-character)
  const confirmCharacterMutation = useMutation({
    mutationFn: async (candidate: Candidate) => {
      const response = await fetch(`/api/embed/${embedCode}/confirm-character`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${guestToken}`,
          'Origin': window.location.origin
        },
        body: JSON.stringify({ candidate }),
      });
      if (response.status === 401) {
        refreshToken();
        throw new Error('Token expired');
      }
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to confirm character');
      }
      return response.json();
    },
    onSuccess: (data: { agent: Agent; selectedAgentIds: number[] }) => {
      setSelectedAgentIds(data.selectedAgentIds);
      setCharacterInput("");
      setCandidates([]);
      setShowCandidateSelection(false);
      queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/agents`] });
      toast({
        title: "캐릭터 생성 완료",
        description: `${data.agent.name} 캐릭터가 생성되었습니다.`,
      });
    },
    onError: (error: any) => {
      if (error.message !== 'Token expired') {
        toast({
          title: "오류",
          description: error.message || "캐릭터 생성에 실패했습니다.",
          variant: "destructive",
        });
      }
    },
  });

  // 🎭 캐릭터 생성 mutation (레거시, 하위 호환성 유지)
  const generateCharacterMutation = useMutation({
    mutationFn: async (characterName: string) => {
      const response = await fetch(`/api/embed/${embedCode}/generate-character`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${guestToken}`,
          'Origin': window.location.origin
        },
        body: JSON.stringify({ characterName }),
      });
      if (response.status === 401) {
        refreshToken();
        throw new Error('Token expired');
      }
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to generate character');
      }
      return response.json();
    },
    onSuccess: (data: { agent: Agent; selectedAgentIds: number[] }) => {
      setSelectedAgentIds(data.selectedAgentIds);
      setCharacterInput("");
      queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/agents`] });
      toast({
        title: "캐릭터 생성 완료",
        description: `${data.agent.name} 캐릭터가 생성되었습니다.`,
      });
    },
    onError: (error: any) => {
      if (error.message !== 'Token expired') {
        toast({
          title: "오류",
          description: error.message || "캐릭터 생성에 실패했습니다.",
          variant: "destructive",
        });
      }
    },
  });

  // 캐릭터 삭제 mutation
  const deleteCharacterMutation = useMutation({
    mutationFn: async (agentId: number) => {
      const response = await fetch(`/api/embed/${embedCode}/character/${agentId}`, {
        method: 'DELETE',
        headers: { 
          'Authorization': `Bearer ${guestToken}`,
          'Origin': window.location.origin
        },
      });
      if (response.status === 401) {
        refreshToken();
        throw new Error('Token expired');
      }
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to delete character');
      }
      return response.json();
    },
    onSuccess: (data: { selectedAgentIds: number[] }) => {
      setSelectedAgentIds(data.selectedAgentIds);
      queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/agents`] });
      toast({
        title: "캐릭터 삭제",
        description: "캐릭터가 삭제되었습니다.",
      });
    },
    onError: (error: any) => {
      if (error.message !== 'Token expired') {
        toast({
          title: "오류",
          description: error.message || "캐릭터 삭제에 실패했습니다.",
          variant: "destructive",
        });
      }
    },
  });

  // 메시지 전송
  const sendMessageMutation = useMutation({
    mutationFn: async (content: string) => {
      const response = await fetch(`/api/embed/${embedCode}/messages`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${guestToken}`,
          'Origin': window.location.origin
        },
        body: JSON.stringify({ content }),
      });
      if (response.status === 401) {
        refreshToken();
        throw new Error('Token expired');
      }
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to send message');
      }
      return response.json();
    },
    onSuccess: () => {
      setMessageInput("");
      console.log('[SPINNER] Setting isWaitingForResponse = true');
      setIsWaitingForResponse(true);
      queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/messages`] });
    },
    onError: (error: any) => {
      if (error.message !== 'Token expired') {
        toast({
          title: "오류",
          description: error.message || "메시지 전송에 실패했습니다.",
          variant: "destructive",
        });
      }
    },
  });

  // 초기 세션 생성 또는 복원
  useEffect(() => {
    const savedToken = localStorage.getItem(`callnask_token_${embedCode}`);
    if (savedToken) {
      setGuestToken(savedToken);
    } else {
      createSessionMutation.mutate();
    }
  }, [embedCode]);

  // Form submit 핸들러 (단일 진입점) - React StrictMode 중복 방지
  const handleSubmit = (e: React.FormEvent | React.KeyboardEvent) => {
    e.preventDefault(); // 브라우저 기본 submit 동작 차단
    
    // Guard 1: StrictMode 중복 방지 (같은 timeStamp의 이벤트는 무시)
    const currentTimeStamp = e.timeStamp;
    if (currentTimeStamp === lastSubmitTimeStamp.current) {
      console.log('[GUARD] StrictMode 중복 이벤트 차단: timeStamp=', currentTimeStamp);
      return;
    }
    lastSubmitTimeStamp.current = currentTimeStamp;
    
    // Guard 2: 빠른 재전송 방지 (이미 전송 중이거나 응답 대기 중이면 무시)
    if (sendMessageMutation.isPending || isWaitingForResponse) {
      console.log('[GUARD] 재전송 차단: isPending=', sendMessageMutation.isPending, 'isWaiting=', isWaitingForResponse);
      return;
    }
    
    if (!messageInput.trim()) return;

    if (selectedAgentIds.length === 0) {
      toast({
        title: "캐릭터 미선택",
        description: "최소 1명의 캐릭터를 생성해주세요.",
        variant: "destructive",
      });
      setActiveTab("create");
      return;
    }

    // 메시지 전송 전 현재 메시지 개수 저장
    messageCountWhenSent.current = messages.length;
    console.log('[SUBMIT] Sending message, timeStamp:', currentTimeStamp, 'count:', messages.length);
    sendMessageMutation.mutate(messageInput.trim());
  };

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // 봇 응답이 도착하면 스피너 숨김
  useEffect(() => {
    console.log('[SPINNER] useEffect - messages.length:', messages.length, 'isWaitingForResponse:', isWaitingForResponse, 'messageCountWhenSent:', messageCountWhenSent.current);
    
    // 스피너가 활성화되어 있고, 메시지가 추가되었을 때만 체크
    if (isWaitingForResponse && messages.length > messageCountWhenSent.current) {
      const lastMessage = messages[messages.length - 1];
      console.log('[SPINNER] New message detected! lastMessage:', lastMessage, 'hasAgentId:', !!lastMessage.agentId);
      
      // 마지막 메시지가 봇 메시지(agentId가 있음)라면 스피너 숨김
      if (lastMessage.agentId) {
        console.log('[SPINNER] Setting isWaitingForResponse = false (bot message received)');
        setIsWaitingForResponse(false);
      }
    }
  }, [messages, isWaitingForResponse]);

  const formatMessageTime = (dateString: string) => {
    const messageDate = new Date(dateString);
    return messageDate.toLocaleTimeString('ko-KR', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  // Check URL for view parameter
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    if (viewParam === 'chat' && selectedAgentIds.length > 0) {
      setView('chat');
    } else if (viewParam === 'create') {
      setView('create');
    } else {
      setView('home');
    }
  }, [selectedAgentIds.length]);

  if (!guestToken) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">세션 초기화 중...</p>
        </div>
      </div>
    );
  }

  // Show new Perplexity-style home page
  if (view === "home") {
    return (
      <CallNAskHome
        embedCode={embedCode!}
        guestToken={guestToken}
        onCharacterCreated={async () => {
          await queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/agents`] });
          await queryClient.refetchQueries({ queryKey: [`/api/embed/${embedCode}/agents`] });
          setView('chat');
        }}
      />
    );
  }

  // Show improved chat interface
  if (view === "chat" && selectedAgentIds.length > 0) {
    return (
      <CallNAskChat
        embedCode={embedCode!}
        guestToken={guestToken}
        selectedAgents={agents.filter(a => selectedAgentIds.includes(a.id))}
        onBack={() => setView('home')}
      />
    );
  }

  // Fallback: Legacy character creation view
  return (
    <div className="h-screen flex flex-col bg-white dark:bg-gray-900">
      {/* Header - Apple Messages Style */}
      <div className="flex-shrink-0 bg-gradient-to-b from-gray-50 to-white dark:from-gray-800 dark:to-gray-900 border-b border-gray-200 dark:border-gray-700">
        <div className="px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setView('home')}
              data-testid="button-back-home"
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-lg font-semibold text-gray-900 dark:text-white">CallNAsk</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setActiveTab(activeTab === "create" ? "chat" : "create")}
              className="text-xs font-semibold"
              data-testid="button-toggle-view"
            >
              <Users className="w-4 h-4 mr-2" />
              <div className="flex flex-col items-start">
                <span className="text-[10px] text-gray-500 dark:text-gray-400">Call Board</span>
                <span>{selectedAgentIds.length}/{maxAgents}명</span>
              </div>
            </Button>
          </div>
        </div>
      </div>

      {activeTab === "create" ? (
        /* 캐릭터 생성 화면 */
        <div className="flex-1 overflow-y-auto p-4 bg-gray-50 dark:bg-gray-900">
          <div className="max-w-2xl mx-auto space-y-4">
            <div className="text-center mb-6">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">캐릭터 생성</h2>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                캐릭터 이름을 입력하면 AI가 자동으로 프로필을 생성합니다
              </p>
            </div>
            
            {/* 캐릭터 생성 폼 */}
            <Card>
              <CardContent className="p-4">
                <div className="flex gap-2">
                  <Input
                    value={characterInput}
                    onChange={(e) => setCharacterInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && characterInput.trim() && !disambiguateMutation.isPending && !confirmCharacterMutation.isPending) {
                        e.preventDefault();
                        disambiguateMutation.mutate(characterInput.trim());
                      }
                    }}
                    placeholder="캐릭터 이름 입력 (예: 공자, 아인슈타인, 트럼프...)"
                    className="flex-1"
                    disabled={disambiguateMutation.isPending || confirmCharacterMutation.isPending}
                    data-testid="input-character-name"
                  />
                  <Button
                    onClick={() => {
                      if (characterInput.trim() && !disambiguateMutation.isPending && !confirmCharacterMutation.isPending) {
                        disambiguateMutation.mutate(characterInput.trim());
                      }
                    }}
                    disabled={!characterInput.trim() || disambiguateMutation.isPending || confirmCharacterMutation.isPending}
                    data-testid="button-generate-character"
                  >
                    {disambiguateMutation.isPending || confirmCharacterMutation.isPending ? "검색 중..." : "생성"}
                  </Button>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  최대 {maxAgents}명까지 생성 가능 (현재 {selectedAgentIds.length}명)
                </p>
              </CardContent>
            </Card>
            
            {/* 생성된 캐릭터 목록 */}
            {agents.filter(a => selectedAgentIds.includes(a.id)).length > 0 && (
              <>
                <div className="text-sm font-medium text-gray-700 dark:text-gray-300 mt-6 mb-2">
                  생성된 캐릭터 ({selectedAgentIds.length}명)
                </div>
                {agents.filter(a => selectedAgentIds.includes(a.id)).map((agent) => {
                  const isCustomIcon = agent.icon?.startsWith('/uploads/');
                  return (
                    <Card key={agent.id} data-testid={`generated-agent-${agent.id}`}>
                      <CardContent className="p-4 flex items-center gap-3">
                        <div
                          className="w-12 h-12 rounded-full flex items-center justify-center text-2xl flex-shrink-0 overflow-hidden"
                          style={{ backgroundColor: agent.backgroundColor }}
                        >
                          {isCustomIcon ? (
                            <img 
                              src={agent.icon} 
                              alt={agent.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span>{agent.icon || '🤖'}</span>
                          )}
                        </div>
                        <div className="flex-1">
                          <h3 className="font-medium text-gray-900 dark:text-white">{agent.name}</h3>
                          {agent.description && (
                            <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">{agent.description}</p>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteCharacterMutation.mutate(agent.id)}
                          disabled={deleteCharacterMutation.isPending}
                          className="h-8 w-8 p-0 hover:bg-red-100 dark:hover:bg-red-900"
                          data-testid={`button-delete-character-${agent.id}`}
                        >
                          <X className="w-4 h-4 text-red-600 dark:text-red-400" />
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
                
                <Button
                  onClick={() => setActiveTab("chat")}
                  className="w-full mt-4"
                  data-testid="button-start-chat"
                >
                  <MessageCircle className="w-4 h-4 mr-2" />
                  Ask Room으로 이동
                </Button>
              </>
            )}
          </div>
        </div>
      ) : (
        /* 채팅 화면 - Apple Messages Style */
        <>
          <div className="flex-1 overflow-y-auto p-4 bg-gray-50 dark:bg-gray-900">
            <div className="max-w-4xl mx-auto space-y-6">
              {messages.map((message, index) => {
                const isGuest = !message.agentId;
                const prevMessage = index > 0 ? messages[index - 1] : null;
                const showTimestamp = !prevMessage || 
                  new Date(message.createdAt).getTime() - new Date(prevMessage.createdAt).getTime() > 60000;

                return (
                  <div key={message.id} data-testid={`message-${message.id}`}>
                    {showTimestamp && (
                      <div className="text-center mb-2">
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {formatMessageTime(message.createdAt)}
                        </span>
                      </div>
                    )}
                    <div className={`flex ${isGuest ? 'justify-end' : 'justify-start'} mb-1`}>
                      <div className={`max-w-[70%] ${isGuest ? 'ml-auto' : 'mr-auto'}`}>
                        {!isGuest && message.agent && (
                          <div className="flex items-center gap-2 mb-1 ml-2">
                            <div
                              className="w-6 h-6 rounded-full flex items-center justify-center text-sm overflow-hidden"
                              style={{ backgroundColor: message.agent.backgroundColor }}
                            >
                              {message.agent.icon?.startsWith('/uploads/') ? (
                                <img 
                                  src={message.agent.icon} 
                                  alt={message.agent.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-xs">{message.agent.icon || '🤖'}</span>
                              )}
                            </div>
                            <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
                              {message.agent.name}
                            </span>
                          </div>
                        )}
                        <div
                          className={`rounded-2xl px-4 py-2 ${
                            isGuest
                              ? 'bg-blue-500 text-white rounded-br-sm'
                              : 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700 rounded-bl-sm'
                          }`}
                        >
                          <div className={`text-sm leading-relaxed prose prose-sm max-w-none ${isGuest ? 'prose-invert [&_*]:!text-white' : 'dark:prose-invert'}`}>
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm]}
                              components={{
                                p: ({ children }) => <p className="mb-0">{children}</p>,
                                a: ({ href, children }) => (
                                  <a href={href} className={isGuest ? "text-white underline decoration-white/70" : "text-blue-600 dark:text-blue-400 underline"} target="_blank" rel="noopener noreferrer">
                                    {children}
                                  </a>
                                ),
                              }}
                            >
                              {message.content}
                            </ReactMarkdown>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
              
              {/* 챗봇 응답 대기 중 스피너 */}
              {isWaitingForResponse && (
                <div className="flex justify-start mb-1">
                  <div className="max-w-[70%] mr-auto">
                    <div className="rounded-2xl px-4 py-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-bl-sm">
                      <div className="flex items-center gap-2">
                        <div className="flex gap-1">
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                        </div>
                        <span className="text-sm text-gray-500">답변을 준비하는 중...</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* 메시지 입력 - Apple Messages Style */}
          <div className="flex-shrink-0 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 p-4">
            <form onSubmit={handleSubmit} className="max-w-4xl mx-auto flex gap-2 items-end">
              <Textarea
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit(e);
                  }
                }}
                placeholder="Ask Room에 메시지를 입력하세요..."
                disabled={sendMessageMutation.isPending}
                className="flex-1 min-h-[44px] max-h-[120px] resize-none rounded-full px-4 py-3 bg-gray-100 dark:bg-gray-700 border-none focus:ring-2 focus:ring-blue-500"
                rows={1}
                data-testid="input-message"
              />
              <Button
                type="submit"
                disabled={!messageInput.trim() || sendMessageMutation.isPending}
                className="rounded-full w-10 h-10 p-0 flex items-center justify-center bg-blue-500 hover:bg-blue-600 text-white"
                data-testid="button-send-message"
              >
                <Send className="w-5 h-5" />
              </Button>
            </form>
          </div>
        </>
      )}

      {/* 인물 선택 Dialog */}
      <Dialog open={showCandidateSelection} onOpenChange={setShowCandidateSelection}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>인물 선택</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              검색된 인물 중 하나를 선택해주세요
            </p>
            
            {/* 페이지네이션된 후보 목록 (10개씩) */}
            {candidates.slice(currentPage * 10, (currentPage + 1) * 10).map((candidate, idx) => (
              <Card
                key={idx}
                className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                onClick={() => confirmCharacterMutation.mutate(candidate)}
                data-testid={`candidate-${currentPage * 10 + idx}`}
              >
                <CardContent className="p-5">
                  <div className="space-y-2">
                    <h3 className="font-bold text-lg text-gray-900 dark:text-white">
                      {candidate.fullName}
                    </h3>
                    <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
                      {candidate.primaryDescriptor}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
            
            {/* 페이지네이션 컨트롤 */}
            {candidates.length > 10 && (
              <div className="flex items-center justify-between pt-4 border-t">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(Math.max(0, currentPage - 1))}
                  disabled={currentPage === 0}
                  data-testid="button-prev-page"
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  이전
                </Button>
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {currentPage + 1} / {Math.ceil(candidates.length / 10)} 페이지
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(Math.min(Math.ceil(candidates.length / 10) - 1, currentPage + 1))}
                  disabled={(currentPage + 1) * 10 >= candidates.length}
                  data-testid="button-next-page"
                >
                  다음
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
