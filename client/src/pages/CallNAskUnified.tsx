import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Search, Send, Plus, ExternalLink, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { MessageReference, FollowUpQuestion, TrendingTopic } from "@shared/schema";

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
  references?: MessageReference[];
  followUpQuestions?: FollowUpQuestion[];
}

interface Candidate {
  fullName: string;
  primaryDescriptor: string;
  notability: number;
  confidence: number;
  isUnique: boolean;
}

interface CallNAskUnifiedProps {
  embedCode: string;
  guestToken: string | null;
  agents: Agent[];
  onAgentsUpdate?: () => void;
}

export default function CallNAskUnified({ embedCode, guestToken, agents, onAgentsUpdate }: CallNAskUnifiedProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [messageInput, setMessageInput] = useState("");
  const [isWaitingForResponse, setIsWaitingForResponse] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedAgentId, setSelectedAgentId] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageCountWhenSent = useRef<number>(0);
  const lastSubmitTimeStamp = useRef<number>(0);

  const activeAgent = agents.find(a => a.id === selectedAgentId) || agents[0];

  // Initialize selectedAgentId when agents change
  useEffect(() => {
    if (!selectedAgentId && agents.length > 0) {
      setSelectedAgentId(agents[0].id);
    }
  }, [agents, selectedAgentId]);

  const { data: messages = [] } = useQuery<Message[]>({
    queryKey: [`/api/embed/${embedCode}/messages`],
    enabled: !!guestToken,
    refetchInterval: 3000,
    queryFn: async () => {
      const response = await fetch(`/api/embed/${embedCode}/messages`, {
        headers: {
          'Authorization': `Bearer ${guestToken}`,
          'Origin': window.location.origin
        }
      });
      if (!response.ok) throw new Error('Failed to fetch messages');
      
      const baseMessages = await response.json();
      
      const messagesWithExtras = await Promise.all(
        baseMessages.map(async (msg: Message) => {
          if (!msg.agentId) return msg;
          
          try {
            const [refsRes, followUpsRes] = await Promise.all([
              fetch(`/api/embed/${embedCode}/messages/${msg.id}/references`, {
                headers: {
                  'Authorization': `Bearer ${guestToken}`,
                  'Origin': window.location.origin
                }
              }),
              fetch(`/api/embed/${embedCode}/messages/${msg.id}/followups`, {
                headers: {
                  'Authorization': `Bearer ${guestToken}`,
                  'Origin': window.location.origin
                }
              })
            ]);
            
            const references = refsRes.ok ? await refsRes.json() : [];
            const followUpQuestions = followUpsRes.ok ? await followUpsRes.json() : [];
            
            return { ...msg, references, followUpQuestions };
          } catch (error) {
            console.error('Error fetching message extras:', error);
            return msg;
          }
        })
      );
      
      return messagesWithExtras;
    },
    retry: false,
  });

  const { data: trendingTopics = [] } = useQuery<TrendingTopic[]>({
    queryKey: [`/api/embed/${embedCode}/trending`],
    enabled: !!guestToken,
    queryFn: async () => {
      const response = await fetch(
        `/api/embed/${embedCode}/trending`,
        {
          headers: {
            'Authorization': `Bearer ${guestToken}`,
            'Origin': window.location.origin
          }
        }
      );
      if (!response.ok) throw new Error('Failed to fetch trending topics');
      return response.json();
    },
  });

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
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to search character');
      }
      return response.json();
    },
    onSuccess: (data: { status: 'unique' | 'needsSelection'; candidates: Candidate[] }) => {
      if (data.status === 'unique' && data.candidates.length > 0) {
        if (!confirmCharacterMutation.isPending) {
          confirmCharacterMutation.mutate(data.candidates[0]);
        }
      } else {
        toast({
          title: "여러 인물 발견",
          description: "더 구체적인 이름을 입력해 주세요.",
        });
      }
    },
    onError: (error: any) => {
      toast({
        title: "오류",
        description: error.message || "인물 검색에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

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
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to create character');
      }
      return response.json();
    },
    onSuccess: async (data: { agent: Agent }) => {
      setSearchQuery("");
      setShowAddModal(false);
      setSelectedAgentId(data.agent.id);
      await queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/agents`] });
      await queryClient.refetchQueries({ queryKey: [`/api/embed/${embedCode}/agents`] });
      if (onAgentsUpdate) {
        onAgentsUpdate();
      }
      toast({
        title: "관점 추가 완료",
        description: `${data.agent.name} 관점이 활성화되었습니다.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "오류",
        description: error.message || "캐릭터 생성에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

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
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to send message');
      }
      return response.json();
    },
    onSuccess: () => {
      setMessageInput("");
      setIsWaitingForResponse(true);
      queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/messages`] });
    },
    onError: (error: any) => {
      toast({
        title: "오류",
        description: error.message || "메시지 전송에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const handleSearch = (query: string) => {
    if (!query.trim()) return;
    if (disambiguateMutation.isPending || confirmCharacterMutation.isPending) {
      return;
    }
    disambiguateMutation.mutate(query.trim());
  };

  const handleSubmit = (e: React.FormEvent | React.KeyboardEvent) => {
    e.preventDefault();
    
    const currentTimeStamp = 'timeStamp' in e ? e.timeStamp : Date.now();
    if (currentTimeStamp === lastSubmitTimeStamp.current) {
      return;
    }
    lastSubmitTimeStamp.current = currentTimeStamp;
    
    if (sendMessageMutation.isPending || isWaitingForResponse) {
      return;
    }
    
    if (!messageInput.trim()) return;

    messageCountWhenSent.current = messages.length;
    sendMessageMutation.mutate(messageInput.trim());
  };

  const handleFollowUpClick = (question: string) => {
    setMessageInput(question);
    setTimeout(() => {
      const fakeEvent = { preventDefault: () => {}, timeStamp: Date.now() } as any;
      handleSubmit(fakeEvent);
    }, 100);
  };

  const handleQuestionExampleClick = (example: TrendingTopic) => {
    setMessageInput(example.title);
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (isWaitingForResponse && messages.length > messageCountWhenSent.current) {
      const lastMessage = messages[messages.length - 1];
      if (lastMessage.agentId) {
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

  const randomExamples = trendingTopics
    .sort(() => Math.random() - 0.5)
    .slice(0, 5);

  return (
    <div className="h-screen flex flex-col bg-white dark:bg-gray-900">
      {/* 1. 상단 영역 (서비스 정체성 및 관점 관리) */}
      <div className="flex-shrink-0 border-b border-gray-200 dark:border-gray-700 bg-gradient-to-b from-gray-50 to-white dark:from-gray-800 dark:to-gray-900">
        <div className="px-4 py-4 space-y-3">
          {/* 제목/로고 */}
          <div className="text-center">
            <h1 
              className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-2"
              data-testid="text-logo"
            >
              CallNAsk
            </h1>
            {/* 슬로건 */}
            <p className="text-sm md:text-base text-gray-600 dark:text-gray-400">
              매체의 필터를 거치지 않은, 당사자의 관점으로 세상을 이해하세요.
            </p>
          </div>

          {/* 현재 관점 + 관점 관리 버튼 */}
          <div className="flex items-center justify-between max-w-3xl mx-auto">
            {activeAgent ? (
              <div className="flex items-center gap-2">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-lg"
                  style={{ backgroundColor: activeAgent.backgroundColor }}
                >
                  <span>{activeAgent.icon || '🤖'}</span>
                </div>
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  현재 관점: {activeAgent.name}
                </span>
              </div>
            ) : (
              <span className="text-sm text-gray-500 dark:text-gray-400">
                🔍 관점 없음
              </span>
            )}
            
            <Button
              size="sm"
              onClick={() => setShowAddModal(true)}
              className="gap-2"
              data-testid="button-add-perspective"
            >
              <Plus className="h-4 w-4" />
              관점 추가/선택
            </Button>
          </div>
        </div>
      </div>

      {/* 2. 중앙 영역 (Empty State / 대화 내용) */}
      <div className="flex-1 overflow-y-auto p-4">
        {!activeAgent ? (
          /* Empty State */
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <div className="max-w-md space-y-6">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white">
                어떤 관점의 입장으로 들어볼까요?
              </h2>
              <p className="text-base text-gray-600 dark:text-gray-400">
                관점을 선택하거나 추가하여, 그들의 시각으로 현안을 질문해 보세요.
              </p>
              <Button
                size="lg"
                onClick={() => setShowAddModal(true)}
                className="gap-2 mt-4"
                data-testid="button-add-new-perspective"
              >
                <Plus className="h-5 w-5" />
                새로운 관점 추가
              </Button>
            </div>
          </div>
        ) : messages.length === 0 ? (
          /* 관점 선택 후 대화 전 */
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <div className="max-w-md space-y-4">
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center text-4xl mx-auto"
                style={{ backgroundColor: activeAgent.backgroundColor }}
              >
                <span>{activeAgent.icon || '🤖'}</span>
              </div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                {activeAgent.name}
              </h2>
              {activeAgent.description && (
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {activeAgent.description}
                </p>
              )}
              <p className="text-base text-gray-700 dark:text-gray-300 mt-4">
                이 관점에게 무엇이든 질문해보세요
              </p>
            </div>
          </div>
        ) : (
          /* 대화 기록 */
          <div className="space-y-4 max-w-3xl mx-auto">
            {messages.map((message) => {
              const isUser = !message.agentId;
              const agent = message.agent;
              
              return (
                <div
                  key={message.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  data-testid={`message-${message.id}`}
                >
                  <div className={`max-w-[80%] ${isUser ? 'order-2' : 'order-1'}`}>
                    {!isUser && agent && (
                      <div className="flex items-center gap-2 mb-2">
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center text-sm"
                          style={{ backgroundColor: agent.backgroundColor }}
                        >
                          <span>{agent.icon || '🤖'}</span>
                        </div>
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          {agent.name}
                        </span>
                        <span className="text-xs text-gray-500">
                          {formatMessageTime(message.createdAt)}
                        </span>
                      </div>
                    )}
                    
                    <div
                      className={`rounded-2xl px-4 py-3 ${
                        isUser
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white'
                      }`}
                    >
                      <div className="prose prose-sm max-w-none dark:prose-invert leading-relaxed">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {message.content}
                        </ReactMarkdown>
                      </div>
                    </div>

                    {!isUser && message.references && message.references.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {message.references.map((ref, idx) => (
                          <a
                            key={ref.id}
                            href={ref.url || '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 text-xs text-blue-600 dark:text-blue-400 hover:underline"
                            data-testid={`reference-${ref.id}`}
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>{idx + 1}. {ref.title}</span>
                          </a>
                        ))}
                      </div>
                    )}

                    {!isUser && message.followUpQuestions && message.followUpQuestions.length > 0 && (
                      <div className="mt-3 space-y-2">
                        <p className="text-xs font-medium text-gray-600 dark:text-gray-400">
                          이 관점에서 더 알아보기:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {message.followUpQuestions.map((followUp) => (
                            <Button
                              key={followUp.id}
                              variant="outline"
                              size="sm"
                              onClick={() => handleFollowUpClick(followUp.question)}
                              className="text-xs h-auto py-2 px-3 min-h-[44px]"
                              data-testid={`followup-${followUp.id}`}
                            >
                              {followUp.question}
                            </Button>
                          ))}
                        </div>
                      </div>
                    )}

                    {isUser && (
                      <div className="text-xs text-gray-500 mt-1 text-right">
                        {formatMessageTime(message.createdAt)}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {isWaitingForResponse && (
              <div className="flex justify-start">
                <div className="bg-gray-100 dark:bg-gray-800 rounded-2xl px-4 py-3">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* 3. 하단 영역 (질문 입력 및 흥미 유발) */}
      <div className="flex-shrink-0 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4">
        <div className="max-w-3xl mx-auto space-y-3">
          {/* 흥미로운 질문 예시 */}
          {randomExamples.length > 0 && (
            <div className="flex flex-wrap gap-2 justify-center">
              {randomExamples.map((example) => (
                <button
                  key={example.id}
                  onClick={() => handleQuestionExampleClick(example)}
                  className="px-3 py-1.5 rounded-full bg-gray-100 dark:bg-gray-800 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                  data-testid={`question-example-${example.id}`}
                >
                  {example.iconEmoji && <span className="mr-1">{example.iconEmoji}</span>}
                  {example.title}
                </button>
              ))}
            </div>
          )}

          {/* 질문 입력창 */}
          <form onSubmit={handleSubmit} className="flex gap-2">
            <Input
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              placeholder={activeAgent ? "관점에게 질문을 입력하세요..." : "먼저 관점을 선택해주세요"}
              className="flex-1"
              disabled={!activeAgent || sendMessageMutation.isPending || isWaitingForResponse}
              data-testid="input-message"
              aria-label="질문 입력"
            />
            <Button
              type="submit"
              disabled={!activeAgent || !messageInput.trim() || sendMessageMutation.isPending || isWaitingForResponse}
              className="min-h-[44px] min-w-[44px]"
              data-testid="button-send"
              aria-label="전송"
            >
              <Send className="h-5 w-5" />
            </Button>
          </form>
        </div>
      </div>

      {/* 4. 고지 및 신뢰 확보 문구 (Footer) */}
      <div className="flex-shrink-0 bg-gray-50 dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 px-4 py-3">
        <p className="text-xs text-center text-gray-600 dark:text-gray-400 max-w-4xl mx-auto">
          CallNAsk는 방대한 데이터를 기반으로 당사자의 관점과 입장을 최적으로 재현하기 위해 노력했습니다. 
          다만, 이 관점은 AI에 의해 생성되었으며, 실제 당사자의 현재 의견이나 공식적인 입장을 100% 대변하지 않을 수 있습니다. 
          이 관점을 다양한 입장을 이해하는 도구로 활용해 주십시오.
        </p>
      </div>

      {/* 관점 추가/선택 모달 */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="sm:max-w-md max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>관점 선택/추가</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* 기존 관점 목록 */}
            {agents.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  기존 관점 선택
                </p>
                <div className="space-y-2">
                  {agents.map((agent) => (
                    <button
                      key={agent.id}
                      onClick={() => {
                        setSelectedAgentId(agent.id);
                        setShowAddModal(false);
                        toast({
                          title: "관점 변경",
                          description: `${agent.name} 관점이 활성화되었습니다.`,
                        });
                      }}
                      className={`w-full flex items-center gap-3 p-3 rounded-lg border-2 transition-all ${
                        selectedAgentId === agent.id
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                          : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                      }`}
                      data-testid={`select-agent-${agent.id}`}
                    >
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center text-lg flex-shrink-0"
                        style={{ backgroundColor: agent.backgroundColor }}
                      >
                        <span>{agent.icon || '🤖'}</span>
                      </div>
                      <div className="flex-1 text-left">
                        <p className="font-medium text-gray-900 dark:text-white">
                          {agent.name}
                        </p>
                        {agent.description && (
                          <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-1">
                            {agent.description}
                          </p>
                        )}
                      </div>
                      {selectedAgentId === agent.id && (
                        <div className="text-blue-600">
                          <Search className="h-5 w-5" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 구분선 */}
            {agents.length > 0 && (
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-200 dark:border-gray-700"></div>
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-white dark:bg-gray-900 px-2 text-sm text-gray-500">또는</span>
                </div>
              </div>
            )}

            {/* 새 관점 추가 */}
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                새로운 관점 추가
              </p>
              <p className="text-xs text-gray-600 dark:text-gray-400">
                추가하고 싶은 인물의 이름을 입력하세요. AI가 자동으로 관점을 생성합니다.
              </p>
              <div className="flex gap-2">
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchQuery.trim()) {
                      handleSearch(searchQuery);
                    }
                  }}
                  placeholder='예: "이재명", "트럼프", "아인슈타인"'
                  className="flex-1"
                  data-testid="input-character-search"
                  aria-label="캐릭터 검색"
                  disabled={disambiguateMutation.isPending || confirmCharacterMutation.isPending}
                />
                <Button
                  onClick={() => handleSearch(searchQuery)}
                  disabled={!searchQuery.trim() || disambiguateMutation.isPending || confirmCharacterMutation.isPending}
                  data-testid="button-search-character"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              {(disambiguateMutation.isPending || confirmCharacterMutation.isPending) && (
                <div className="text-center py-4">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                  <p className="text-sm text-gray-600">관점을 생성하는 중...</p>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
