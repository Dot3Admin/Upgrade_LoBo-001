import { useState, useEffect, useRef } from "react";
import { useParams } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Users, MessageCircle, Send, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Agent {
  id: number;
  name: string;
  icon: string;
  backgroundColor: string;
  category?: string;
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

export default function CallNAskEmbed() {
  const { embedCode } = useParams<{ embedCode: string }>();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [guestToken, setGuestToken] = useState<string | null>(null);
  const [selectedAgentIds, setSelectedAgentIds] = useState<number[]>([]);
  const [activeTab, setActiveTab] = useState<"select" | "chat">("select");
  const [messageInput, setMessageInput] = useState("");
  const isRefreshing = useRef(false);

  // Token 리프레시 함수 (401 에러 시 자동 호출, race condition 방지)
  const refreshToken = () => {
    if (isRefreshing.current) {
      console.log('[CallNAsk] Token refresh already in progress, skipping...');
      return;
    }
    
    console.log('[CallNAsk] Token expired, refreshing...');
    isRefreshing.current = true;
    
    // ✅ 현재 선택된 에이전트를 localStorage에 저장 (복원용)
    if (selectedAgentIds.length > 0) {
      localStorage.setItem(`callnask_selection_${embedCode}`, JSON.stringify(selectedAgentIds));
      console.log('[CallNAsk] Saved selected agents for recovery:', selectedAgentIds);
    }
    
    localStorage.removeItem(`callnask_token_${embedCode}`);
    setGuestToken(null);
    createSessionMutation.mutate();
  };

  // Guest 세션 생성
  const createSessionMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/embed/${embedCode}/session`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Origin': window.location.origin
        },
      });
      if (!response.ok) {
        throw new Error('Failed to create session');
      }
      return response.json();
    },
    onSuccess: (data: { token: string; expiresAt: string }) => {
      setGuestToken(data.token);
      localStorage.setItem(`callnask_token_${embedCode}`, data.token);
      isRefreshing.current = false;
      console.log('[CallNAsk] New session created, expires:', data.expiresAt);
      
      // ✅ 저장된 에이전트 선택 복원
      const savedSelection = localStorage.getItem(`callnask_selection_${embedCode}`);
      if (savedSelection) {
        try {
          const agentIds = JSON.parse(savedSelection);
          console.log('[CallNAsk] Recovering saved selection:', agentIds);
          
          // 각 에이전트를 다시 선택
          for (const agentId of agentIds) {
            toggleAgentMutation.mutate({ agentId, action: 'select' });
          }
        } catch (e) {
          console.error('[CallNAsk] Failed to recover selection:', e);
        }
      }
      
      // Invalidate queries to refetch with new token
      queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/agents`] });
      queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/messages`] });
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

  // 에이전트 선택/해제
  const toggleAgentMutation = useMutation({
    mutationFn: async ({ agentId, action }: { agentId: number; action: 'select' | 'deselect' }) => {
      const response = await fetch(`/api/embed/${embedCode}/agents`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${guestToken}`,
          'Origin': window.location.origin
        },
        body: JSON.stringify({ agentId, action }),
      });
      if (response.status === 401) {
        refreshToken();
        throw new Error('Token expired');
      }
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to toggle agent');
      }
      return response.json();
    },
    onSuccess: (data: { selectedAgentIds: number[] }) => {
      setSelectedAgentIds(data.selectedAgentIds);
    },
    onError: (error: any) => {
      if (error.message !== 'Token expired') {
        toast({
          title: "오류",
          description: error.message || "에이전트 선택에 실패했습니다.",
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

  const handleToggleAgent = (agentId: number) => {
    const isSelected = selectedAgentIds.includes(agentId);
    
    if (!isSelected && selectedAgentIds.length >= maxAgents) {
      toast({
        title: "제한 초과",
        description: `최대 ${maxAgents}명의 캐릭터만 선택할 수 있습니다.`,
        variant: "destructive",
      });
      return;
    }

    toggleAgentMutation.mutate({
      agentId,
      action: isSelected ? 'deselect' : 'select'
    });
  };

  const handleSendMessage = () => {
    if (!messageInput.trim()) return;

    if (selectedAgentIds.length === 0) {
      toast({
        title: "캐릭터 미선택",
        description: "최소 1명의 캐릭터를 선택해주세요.",
        variant: "destructive",
      });
      setActiveTab("select");
      return;
    }

    sendMessageMutation.mutate(messageInput.trim());
  };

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

  return (
    <div className="h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex-shrink-0">
        <h1 className="text-lg font-semibold">CallNAsk</h1>
        <p className="text-sm text-gray-500">캐릭터를 선택하고 대화하세요</p>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "select" | "chat")} className="flex-1 flex flex-col">
        <TabsList className="w-full rounded-none border-b bg-white">
          <TabsTrigger value="select" className="flex-1" data-testid="tab-select-agents">
            <Users className="w-4 h-4 mr-2" />
            캐릭터 선택 ({selectedAgentIds.length}/{maxAgents})
          </TabsTrigger>
          <TabsTrigger value="chat" className="flex-1" data-testid="tab-chat">
            <MessageCircle className="w-4 h-4 mr-2" />
            채팅
          </TabsTrigger>
        </TabsList>

        {/* 캐릭터 선택 탭 */}
        <TabsContent value="select" className="flex-1 overflow-y-auto p-4 m-0">
          <div className="space-y-3">
            {agents.map((agent) => {
              const isSelected = selectedAgentIds.includes(agent.id);
              return (
                <Card
                  key={agent.id}
                  className={`cursor-pointer transition-all ${
                    isSelected ? 'ring-2 ring-blue-500 bg-blue-50' : ''
                  }`}
                  onClick={() => handleToggleAgent(agent.id)}
                  data-testid={`agent-card-${agent.id}`}
                >
                  <CardContent className="p-4 flex items-center gap-3">
                    <div
                      className="w-12 h-12 rounded-full flex items-center justify-center text-2xl flex-shrink-0"
                      style={{ backgroundColor: agent.backgroundColor }}
                    >
                      {agent.icon}
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium">{agent.name}</h3>
                      {agent.category && (
                        <Badge variant="secondary" className="mt-1 text-xs">
                          {agent.category}
                        </Badge>
                      )}
                    </div>
                    {isSelected && (
                      <Check className="w-6 h-6 text-blue-600" data-testid={`check-icon-${agent.id}`} />
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* 채팅 탭 */}
        <TabsContent value="chat" className="flex-1 flex flex-col m-0">
          {/* 메시지 목록 */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.agentId ? 'justify-start' : 'justify-end'}`}
                data-testid={`message-${message.id}`}
              >
                <div
                  className={`max-w-[80%] rounded-lg px-4 py-2 ${
                    message.agentId
                      ? 'bg-white border border-gray-200'
                      : 'bg-blue-600 text-white'
                  }`}
                >
                  {message.agentId && message.agent && (
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xl">{message.agent.icon}</span>
                      <span className="font-medium text-sm">{message.agent.name}</span>
                    </div>
                  )}
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                </div>
              </div>
            ))}
          </div>

          {/* 메시지 입력 */}
          <div className="border-t bg-white p-4 flex-shrink-0">
            <div className="flex gap-2">
              <Input
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="메시지를 입력하세요..."
                disabled={sendMessageMutation.isPending}
                data-testid="input-message"
              />
              <Button
                onClick={handleSendMessage}
                disabled={!messageInput.trim() || sendMessageMutation.isPending}
                data-testid="button-send-message"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
