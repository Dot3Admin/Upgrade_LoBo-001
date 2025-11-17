import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Search, Send, X, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { MessageReference, FollowUpQuestion } from "@shared/schema";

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
  selectedAgents: Agent[];
  onAgentAdded?: () => void;
}

export default function CallNAskUnified({ embedCode, guestToken, selectedAgents, onAgentAdded }: CallNAskUnifiedProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [messageInput, setMessageInput] = useState("");
  const [isWaitingForResponse, setIsWaitingForResponse] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageCountWhenSent = useRef<number>(0);
  const lastSubmitTimeStamp = useRef<number>(0);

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
    onSuccess: async () => {
      setSearchQuery("");
      if (onAgentAdded) {
        await queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/agents`] });
        await queryClient.refetchQueries({ queryKey: [`/api/embed/${embedCode}/agents`] });
        onAgentAdded();
      }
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

  return (
    <div className="h-screen flex flex-col bg-white dark:bg-gray-900">
      {/* Header with Search */}
      <div className="flex-shrink-0 border-b border-gray-200 dark:border-gray-700 bg-gradient-to-b from-gray-50 to-white dark:from-gray-800 dark:to-gray-900">
        <div className="px-4 py-4 space-y-4">
          {/* Title */}
          <div className="text-center">
            <h1 
              className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white"
              data-testid="text-title"
            >
              관점을 불러 답을 구합니다.
            </h1>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              누구의 관점으로도 질문할 수 있습니다
            </p>
          </div>

          {/* Search Bar */}
          <div className="max-w-3xl mx-auto relative">
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchQuery.trim()) {
                  handleSearch(searchQuery);
                }
              }}
              placeholder='캐릭터 이름을 입력하세요 (예: "이재명", "트럼프")'
              className="h-12 pr-12 pl-4 text-base rounded-xl border-2 border-gray-200 dark:border-gray-700 focus:border-blue-500 dark:focus:border-blue-400"
              data-testid="input-search"
              aria-label="캐릭터 검색"
            />
            <Button
              size="icon"
              className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-blue-600 hover:bg-blue-700"
              onClick={() => handleSearch(searchQuery)}
              disabled={!searchQuery.trim()}
              data-testid="button-search"
              aria-label="검색"
            >
              <Search className="h-4 w-4" />
            </Button>
          </div>

          {/* Selected Agents */}
          {selectedAgents.length > 0 && (
            <div className="max-w-3xl mx-auto">
              <div className="flex flex-wrap gap-2">
                {selectedAgents.map((agent) => (
                  <Badge
                    key={agent.id}
                    variant="secondary"
                    className="px-3 py-1.5 text-sm flex items-center gap-2"
                    data-testid={`agent-badge-${agent.id}`}
                  >
                    <span>{agent.icon || '🤖'}</span>
                    <span>{agent.name}</span>
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {selectedAgents.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500 dark:text-gray-400">
              먼저 캐릭터를 추가해주세요
            </p>
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500 dark:text-gray-400">
              {selectedAgents[0]?.name}에게 질문해보세요
            </p>
          </div>
        ) : (
          messages.map((message) => {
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
                        {agent.icon?.startsWith('/uploads/') ? (
                          <img src={agent.icon} alt={agent.name} className="w-full h-full object-cover rounded-full" />
                        ) : (
                          <span>{agent.icon || '🤖'}</span>
                        )}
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
          })
        )}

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

      {/* Message Input */}
      {selectedAgents.length > 0 && (
        <div className="flex-shrink-0 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4">
          <form onSubmit={handleSubmit} className="flex gap-2 max-w-3xl mx-auto">
            <Input
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              placeholder="메시지를 입력하세요..."
              className="flex-1"
              disabled={sendMessageMutation.isPending || isWaitingForResponse}
              data-testid="input-message"
              aria-label="메시지 입력"
            />
            <Button
              type="submit"
              disabled={!messageInput.trim() || sendMessageMutation.isPending || isWaitingForResponse}
              className="min-h-[44px] min-w-[44px]"
              data-testid="button-send"
              aria-label="전송"
            >
              <Send className="h-5 w-5" />
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
