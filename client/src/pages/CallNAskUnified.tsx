import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Send, ExternalLink, Plus, MessageCircle, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { MessageReference, FollowUpQuestion, TrendingTopic } from "@shared/schema";
import { getRandomQuestions, extractCharacterName, type SampleQuestion } from "@/data/sampleQuestions";

interface Agent {
  id: number;
  name: string;
  icon: string;
  backgroundColor: string;
  category?: string;
  description?: string;
}

interface PersonaMetadata {
  name: string;
  role: string;
  stance: string;
  sentiment: 'positive' | 'negative' | 'neutral' | 'critical';
  supportive_indices: number[];
  color: string;
}

interface PerspectiveData {
  success?: boolean;
  errorCode?: string;
  message?: string;
  perspectives: PersonaMetadata[];
  query: string;
  sourcesReused?: boolean;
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
  perspectives?: PersonaMetadata[];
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
  const [messageInput, setMessageInput] = useState("");
  const [isWaitingForResponse, setIsWaitingForResponse] = useState(false);
  const [selectedAgentId, setSelectedAgentId] = useState<number | null>(null);
  const [randomSampleQuestions, setRandomSampleQuestions] = useState<SampleQuestion[]>([]);
  const [showManageModal, setShowManageModal] = useState(false);
  const [activeTab, setActiveTab] = useState<"your-views" | "create-view">("your-views");
  const [createViewInput, setCreateViewInput] = useState("");
  const [quickCreateInput, setQuickCreateInput] = useState("");
  const [showCandidatesDialog, setShowCandidatesDialog] = useState(false);
  const [candidatesList, setCandidatesList] = useState<Candidate[]>([]);
  const [showDetailedSearch, setShowDetailedSearch] = useState(false);
  const [occupation, setOccupation] = useState("");
  const [affiliation, setAffiliation] = useState("");
  const [activePeriod, setActivePeriod] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageCountWhenSent = useRef<number>(0);
  const lastSubmitTimeStamp = useRef<number>(0);
  const pendingQuestionRef = useRef<{ characterName: string; question: string } | null>(null);
  
  // 🎭 Perspectives 상태 관리
  const [perspectivesByMessage, setPerspectivesByMessage] = useState<Record<number, PersonaMetadata[]>>({});
  const [loadingPerspectives, setLoadingPerspectives] = useState(false);
  const [currentPerspective, setCurrentPerspective] = useState<Record<number, PersonaMetadata | null>>({});
  const [failedPerspectiveIds, setFailedPerspectiveIds] = useState<number[]>([]); // ✅ Set 대신 배열 사용
  
  // 🗣️ Perspective replies (1인칭 토론 답변)
  const [perspectiveReplies, setPerspectiveReplies] = useState<Record<number, Array<{persona: string, role: string, reply: string, color: string}>>>({});
  const [loadingPerspectiveReply, setLoadingPerspectiveReply] = useState<Record<number, string | null>>({});

  const activeAgent = agents.find(a => a.id === selectedAgentId) || agents[0];
  
  // Initialize random sample questions on mount
  useEffect(() => {
    setRandomSampleQuestions(getRandomQuestions(5));
  }, []);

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

  // 🎭 Perspectives fetch 함수
  const fetchPerspectives = async (topic: string, question: string, messageId: number) => {
    console.log(`[🎭 FETCH START] Fetching perspectives for message ${messageId}`);
    setLoadingPerspectives(true);
    try {
      const response = await fetch('/api/search/perspectives', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${guestToken}`,
          'Origin': window.location.origin
        },
        body: JSON.stringify({ 
          topic, 
          question,
          messageId // ✅ 답변 메시지의 sources 재사용
        })
      });
      
      if (!response.ok) throw new Error('Failed to fetch perspectives');
      
      const data: PerspectiveData = await response.json();
      
      // ✅ 에러 처리: success: false 응답
      if (!data.success) {
        console.error(`[❌ PERSPECTIVES] ${data.errorCode || 'UNKNOWN'}:`, data.message);
        
        // 🛑 실패한 메시지 ID 추적하여 무한 루프 방지 (불변 배열)
        setFailedPerspectiveIds(prev => prev.includes(messageId) ? prev : [...prev, messageId]);
        
        toast({
          variant: "destructive",
          title: "관점 분석 실패",
          description: data.message || "관점을 찾을 수 없습니다.",
        });
        return;
      }
      
      // ✅ 빈 배열 체크
      if (!data.perspectives || data.perspectives.length === 0) {
        console.warn(`[⚠️ PERSPECTIVES] No perspectives for message ${messageId}`);
        
        // 🛑 빈 배열도 실패로 추적 (불변 배열)
        setFailedPerspectiveIds(prev => prev.includes(messageId) ? prev : [...prev, messageId]);
        
        toast({
          title: "관점 없음",
          description: "이 주제에서 다양한 관점을 찾을 수 없었습니다.",
        });
        return;
      }
      
      console.log(`[🎭 PERSPECTIVES] Fetched ${data.perspectives.length} perspectives for message ${messageId} (reused: ${data.sourcesReused || false})`, data);
      
      // ✅ 성공 시 실패 목록에서 제거 (일시적 오류 복구)
      setFailedPerspectiveIds(prev => prev.filter(id => id !== messageId));
      
      setPerspectivesByMessage(prev => {
        const updated = {
          ...prev,
          [messageId]: data.perspectives
        };
        
        // ✅ 첫 번째 persona를 자동 선택하여 즉시 표시
        if (data.perspectives.length > 0) {
          setCurrentPerspective(prevPerspective => ({
            ...prevPerspective,
            [messageId]: data.perspectives[0]
          }));
          console.log(`[🎭 AUTO-SELECT] Selected first persona: ${data.perspectives[0].name} for message ${messageId}`);
        }
        
        return updated;
      });
    } catch (error) {
      console.error('[🎭 ERROR] Failed to fetch perspectives:', error);
      
      // 🛑 네트워크 오류도 실패로 추적 (불변 배열)
      setFailedPerspectiveIds(prev => prev.includes(messageId) ? prev : [...prev, messageId]);
      
      toast({
        variant: "destructive",
        title: "네트워크 오류",
        description: "관점을 불러오는 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
      });
    } finally {
      setLoadingPerspectives(false);
    }
  };
  
  // 🗣️ Generate perspective reply (1인칭 토론 답변)
  const generatePerspectiveReply = async (messageId: number, persona: PersonaMetadata, originalAnswer: string, question: string) => {
    console.log(`[🗣️ GENERATE REPLY] Generating reply for ${persona.name} on message ${messageId}`);
    
    // 🛑 Guard against duplicate calls
    const alreadyReplied = perspectiveReplies[messageId]?.some(r => r.persona === persona.name);
    if (alreadyReplied) {
      console.log(`[⚠️ DUPLICATE GUARD] Reply already exists for ${persona.name} on message ${messageId}`);
      return;
    }
    
    // Mark as loading
    setLoadingPerspectiveReply(prev => ({
      ...prev,
      [messageId]: persona.name
    }));
    
    try {
      // Get supportive evidence
      const message = messages.find(m => m.id === messageId);
      const evidenceArticles = message?.references?.filter((_, idx) => 
        persona.supportive_indices.includes(idx)
      ) || [];
      
      const response = await fetch('/api/generate/perspective-reply', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${guestToken}`,
          'Origin': window.location.origin
        },
        body: JSON.stringify({
          originalAnswer,
          targetPersona: persona.name,
          personaData: {
            role: persona.role,
            stance: persona.stance
          },
          evidence: evidenceArticles,
          question
        })
      });
      
      if (!response.ok) throw new Error('Failed to generate perspective reply');
      
      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.message || 'Failed to generate reply');
      }
      
      console.log(`[✅ REPLY GENERATED] ${data.reply.length} chars for ${persona.name}`);
      
      // Add reply to perspectiveReplies
      setPerspectiveReplies(prev => ({
        ...prev,
        [messageId]: [
          ...(prev[messageId] || []),
          {
            persona: persona.name,
            role: persona.role,
            reply: data.reply,
            color: persona.color
          }
        ]
      }));
      
    } catch (error) {
      console.error('[❌ REPLY ERROR]', error);
      toast({
        variant: "destructive",
        title: "답변 생성 실패",
        description: "관점 답변을 생성하는 중 오류가 발생했습니다.",
      });
    } finally {
      setLoadingPerspectiveReply(prev => ({
        ...prev,
        [messageId]: null
      }));
    }
  };
  
  // 🎭 자동 perspectives 로드 (첫 번째 에이전트 답변에 대해)
  useEffect(() => {
    console.log('[🎭 PERSPECTIVES DEBUG]', {
      embedCode,
      messagesLength: messages.length,
      messages: messages.map(m => ({ id: m.id, agentId: m.agentId, content: m.content?.substring(0, 30) })),
      perspectivesByMessage,
      loadingPerspectives
    });
    
    if (!embedCode || messages.length === 0) {
      console.log('[🎭 SKIP] No embedCode or messages');
      return;
    }
    
    // 마지막 2개 메시지 확인 (사용자 질문 + 에이전트 답변)
    if (messages.length >= 2) {
      const lastMsg = messages[messages.length - 1];
      const prevMsg = messages[messages.length - 2];
      
      // ✅ 빈 배열 체크 수정
      const currentPerspectives = lastMsg.id ? perspectivesByMessage[lastMsg.id] : undefined;
      const hasPerspectives = currentPerspectives && currentPerspectives.length > 0;
      
      // 🛑 이미 실패한 메시지는 재시도하지 않음
      const hasFailed = lastMsg.id && failedPerspectiveIds.includes(lastMsg.id);
      
      console.log('[🎭 CHECK]', {
        lastMsgId: lastMsg.id,
        lastMsgAgentId: lastMsg.agentId,
        prevMsgAgentId: prevMsg.agentId,
        hasPerspectives,
        perspectivesCount: currentPerspectives?.length || 0,
        isLoading: loadingPerspectives,
        hasFailed // ✅ 실패 여부 추가
      });
      
      // 에이전트 메시지이고, 이전 메시지가 사용자 메시지이며, 아직 perspectives가 없고, 실패하지 않은 경우
      if (
        lastMsg.agentId && 
        !prevMsg.agentId && // 이전 메시지가 사용자 메시지 (agentId 없음)
        lastMsg.id &&
        !hasPerspectives && // ✅ 빈 배열 체크 수정
        !loadingPerspectives &&
        !hasFailed // 🛑 실패한 메시지 제외
      ) {
        // 질문 내용에서 topic 추출 (간단하게 처음 50자 사용)
        const question = prevMsg.content;
        const topic = question.substring(0, 50).replace(/\?/g, '').trim();
        
        console.log(`[🎭 AUTO FETCH] Fetching perspectives for message ${lastMsg.id}`);
        fetchPerspectives(topic, question, lastMsg.id);
      }
    }
  }, [messages, embedCode, perspectivesByMessage, loadingPerspectives, failedPerspectiveIds]);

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
    retry: false,
    onSuccess: (data: { status: 'unique' | 'needsSelection'; candidates: Candidate[] }) => {
      if (data.status === 'unique' && data.candidates.length > 0) {
        if (!confirmCharacterMutation.isPending) {
          confirmCharacterMutation.mutate(data.candidates[0]);
        }
      } else if (data.status === 'needsSelection' && data.candidates.length > 0) {
        // needsSelection 상태일 때 후보 목록 표시
        setCandidatesList(data.candidates);
        setShowCandidatesDialog(true);
      } else {
        // 후보가 없는 경우
        pendingQuestionRef.current = null;
        toast({
          title: "인물을 찾을 수 없습니다",
          description: "다른 이름을 시도해 주세요.",
        });
      }
    },
    onError: (error: any) => {
      // 에러 발생 시 pendingQuestion 초기화
      pendingQuestionRef.current = null;
      toast({
        title: "오류",
        description: error.message || "인물 검색에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const detailedSearchMutation = useMutation({
    mutationFn: async (params: { characterName: string; occupation?: string; affiliation?: string; activePeriod?: string }) => {
      const response = await fetch(`/api/embed/${embedCode}/detailed-search`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${guestToken}`,
          'Origin': window.location.origin
        },
        body: JSON.stringify(params),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to search character details');
      }
      return response.json();
    },
    retry: false,
    onSuccess: (data: { status: 'matched' | 'new'; profile: any; dbCandidates: any[] }) => {
      // 초기화
      setShowDetailedSearch(false);
      setOccupation("");
      setAffiliation("");
      setActivePeriod("");
      
      // matched든 new든 모두 confirmCharacterMutation 호출
      // 백엔드에서 중복 체크 후 기존 agent 재사용 or 신규 생성
      if (data.status === 'matched') {
        toast({
          title: "기존 인물 발견",
          description: `${data.profile.fullName}은(는) 이미 등록된 인물입니다. 해당 관점으로 전환합니다.`,
        });
      } else {
        toast({
          title: "신규 인물 확인",
          description: `${data.profile.fullName}에 대한 정보를 찾았습니다. 새 캐릭터를 생성합니다.`,
        });
      }
      
      const candidate: Candidate = {
        fullName: data.profile.fullName,
        primaryDescriptor: data.profile.primaryDescriptor,
        notability: 10,
        confidence: data.profile.confidence || 1.0,
        isUnique: true
      };
      
      confirmCharacterMutation.mutate(candidate);
    },
    onError: (error: any) => {
      toast({
        title: "오류",
        description: error.message || "상세 검색에 실패했습니다.",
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
    retry: false,
    onSuccess: async (data: { agent: Agent; selectedAgentIds?: number[] }) => {
      setSelectedAgentId(data.agent.id);
      
      // selectedAgentIds가 백엔드에서 자동으로 업데이트되지 않은 경우 수동으로 선택
      if (!data.selectedAgentIds || !data.selectedAgentIds.includes(data.agent.id)) {
        try {
          await fetch(`/api/embed/${embedCode}/select-agent`, {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${guestToken}`,
              'Origin': window.location.origin
            },
            body: JSON.stringify({ agentId: data.agent.id }),
          });
        } catch (error) {
          console.error('Failed to auto-select agent:', error);
        }
      }
      
      await queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/agents`] });
      await queryClient.refetchQueries({ queryKey: [`/api/embed/${embedCode}/agents`] });
      if (onAgentsUpdate) {
        onAgentsUpdate();
      }
      toast({
        title: "관점 추가 완료",
        description: `${data.agent.name} 관점이 활성화되었습니다.`,
      });
      
      // 질문 예시로부터 생성된 경우 자동으로 질문 전송
      // characterName이 일치하는 경우에만 전송 (동시성 버그 방지)
      if (pendingQuestionRef.current && data.agent.name === pendingQuestionRef.current.characterName) {
        const questionToSend = pendingQuestionRef.current.question;
        pendingQuestionRef.current = null;
        
        // 짧은 지연 후 질문 전송 (agent 선택이 완전히 완료되도록)
        setTimeout(() => {
          sendMessageMutation.mutate(questionToSend);
        }, 300);
      }
    },
    onError: (error: any) => {
      pendingQuestionRef.current = null;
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
    retry: false,
    onSuccess: () => {
      setMessageInput("");
      setIsWaitingForResponse(true);
      queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/messages`] });
    },
    onError: (error: any) => {
      setIsWaitingForResponse(false);
      toast({
        title: "오류",
        description: error.message || "메시지 전송에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent | React.KeyboardEvent) => {
    e.preventDefault();
    
    const currentTimeStamp = 'timeStamp' in e ? e.timeStamp : Date.now();
    if (currentTimeStamp === lastSubmitTimeStamp.current) {
      return;
    }
    lastSubmitTimeStamp.current = currentTimeStamp;
    
    if (sendMessageMutation.isPending || isWaitingForResponse || disambiguateMutation.isPending || confirmCharacterMutation.isPending) {
      return;
    }
    
    if (!messageInput.trim()) return;

    const input = messageInput.trim();

    // 관점이 없을 때: 입력을 인물명으로 간주하고 생성
    if (!activeAgent || agents.length === 0) {
      disambiguateMutation.mutate(input);
      setMessageInput("");
      return;
    }

    // 관점이 있을 때: 메시지 전송
    messageCountWhenSent.current = messages.length;
    sendMessageMutation.mutate(input);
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

  const handleSampleQuestionClick = (sample: SampleQuestion) => {
    // 인물명 추출 및 질문 저장 (characterName도 함께 저장하여 동시성 버그 방지)
    const characterName = extractCharacterName(sample.character);
    pendingQuestionRef.current = {
      characterName,
      question: sample.question
    };
    
    // 관점 생성 (confirmCharacterMutation의 onSuccess에서 자동으로 질문 전송됨)
    disambiguateMutation.mutate(characterName);
  };

  const handleSelectAgent = async (agentId: number) => {
    // 수동 선택 시 pendingQuestion 초기화 (sample question 플로우가 아님)
    pendingQuestionRef.current = null;
    
    try {
      await fetch(`/api/embed/${embedCode}/select-agent`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${guestToken}`,
          'Origin': window.location.origin
        },
        body: JSON.stringify({ agentId }),
      });
      
      setSelectedAgentId(agentId);
      setShowManageModal(false);
      
      await queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/agents`] });
      if (onAgentsUpdate) {
        onAgentsUpdate();
      }
      
      const agent = agents.find(a => a.id === agentId);
      toast({
        title: "관점 선택 완료",
        description: `${agent?.name} 관점으로 전환되었습니다.`,
      });
    } catch (error) {
      toast({
        title: "오류",
        description: "관점 선택에 실패했습니다.",
        variant: "destructive",
      });
    }
  };

  const handleCreateView = () => {
    if (!createViewInput.trim()) {
      toast({
        title: "오류",
        description: "인물 이름을 입력해주세요.",
        variant: "destructive",
      });
      return;
    }
    
    // 수동 생성 시 pendingQuestion 초기화 (sample question 플로우가 아님)
    pendingQuestionRef.current = null;
    
    disambiguateMutation.mutate(createViewInput.trim());
    setCreateViewInput("");
    setShowManageModal(false);
  };

  const handleQuickCreate = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    
    if (!quickCreateInput.trim()) {
      toast({
        title: "오류",
        description: "인물 이름을 입력해주세요.",
        variant: "destructive",
      });
      return;
    }
    
    // 수동 생성 시 pendingQuestion 초기화 (sample question 플로우가 아님)
    pendingQuestionRef.current = null;
    
    // 상세 검색 모드인 경우 detailed-search API 호출
    if (showDetailedSearch && (occupation || affiliation || activePeriod)) {
      detailedSearchMutation.mutate({
        characterName: quickCreateInput.trim(),
        occupation: occupation.trim() || undefined,
        affiliation: affiliation.trim() || undefined,
        activePeriod: activePeriod.trim() || undefined,
      });
      setQuickCreateInput("");
    } else {
      // 기본 동명이인 검색
      disambiguateMutation.mutate(quickCreateInput.trim());
      setQuickCreateInput("");
    }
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

  // 타임아웃 처리: 30초 이상 응답이 없으면 스피너 중지
  useEffect(() => {
    if (!isWaitingForResponse) return;
    
    const timeoutId = setTimeout(() => {
      setIsWaitingForResponse(false);
      toast({
        title: "응답 시간 초과",
        description: "AI 응답 생성 중 오류가 발생했습니다. 다시 시도해주세요.",
        variant: "destructive",
      });
    }, 30000); // 30초
    
    return () => clearTimeout(timeoutId);
  }, [isWaitingForResponse]);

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

          {/* 현재 관점 표시 */}
          {activeAgent && (
            <div className="flex items-center justify-center gap-2 max-w-3xl mx-auto">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-lg"
                style={{ backgroundColor: activeAgent.backgroundColor }}
              >
                <span>{activeAgent.icon || '🤖'}</span>
              </div>
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {activeAgent.name}의 관점
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 2. 중앙 영역 (Empty State / 대화 내용) */}
      <div className="flex-1 overflow-y-auto p-4">
        {messages.length === 0 ? (
          /* Empty State - 메시지가 없을 때는 항상 표시 */
          <div className="flex flex-col items-center justify-center h-full px-4 py-8">
            <div className="max-w-2xl w-full space-y-8">
              {/* 상단: 제목 + 입력창 */}
              <div className="text-center space-y-4">
                <p className="text-lg font-medium text-gray-700 dark:text-gray-300">
                  누구에게 입장을 들어 볼까요?
                </p>
                
                {/* 인물 이름 입력창 */}
                <div className="max-w-md mx-auto space-y-3">
                  <form onSubmit={handleQuickCreate} className="space-y-3">
                    <div className="flex gap-2">
                      <Input
                        value={quickCreateInput}
                        onChange={(e) => setQuickCreateInput(e.target.value)}
                        placeholder="인물 이름을 입력하세요 (예: 이재명, 트럼프, 아인슈타인)"
                        className="flex-1"
                        disabled={disambiguateMutation.isPending || confirmCharacterMutation.isPending || detailedSearchMutation.isPending}
                        data-testid="input-quick-create"
                      />
                      <Button
                        type="submit"
                        disabled={!quickCreateInput.trim() || disambiguateMutation.isPending || confirmCharacterMutation.isPending || detailedSearchMutation.isPending}
                        data-testid="button-quick-create"
                      >
                        {(disambiguateMutation.isPending || confirmCharacterMutation.isPending || detailedSearchMutation.isPending) ? (
                          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                        ) : (
                          <>
                            <Plus className="h-4 w-4 mr-1" />
                            생성
                          </>
                        )}
                      </Button>
                    </div>
                    
                    {/* 상세 검색 토글 */}
                    <div className="flex items-center justify-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowDetailedSearch(!showDetailedSearch)}
                        className="text-xs"
                        data-testid="button-toggle-detailed-search"
                      >
                        {showDetailedSearch ? '간단 검색' : '🔍 상세 검색'}
                      </Button>
                    </div>
                    
                    {/* 상세 검색 필드 */}
                    {showDetailedSearch && (
                      <div className="space-y-2 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
                        <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                          더 정확한 검색을 위해 추가 정보를 입력하세요
                        </p>
                        <Input
                          value={occupation}
                          onChange={(e) => setOccupation(e.target.value)}
                          placeholder="직업 (예: 정치인, 과학자, 배우)"
                          className="text-sm"
                          disabled={disambiguateMutation.isPending || confirmCharacterMutation.isPending || detailedSearchMutation.isPending}
                          data-testid="input-occupation"
                        />
                        <Input
                          value={affiliation}
                          onChange={(e) => setAffiliation(e.target.value)}
                          placeholder="소속 (예: 민주당, NASA, YG엔터테인먼트)"
                          className="text-sm"
                          disabled={disambiguateMutation.isPending || confirmCharacterMutation.isPending || detailedSearchMutation.isPending}
                          data-testid="input-affiliation"
                        />
                        <Input
                          value={activePeriod}
                          onChange={(e) => setActivePeriod(e.target.value)}
                          placeholder="활동 시기 (예: 2020년대, 19세기, 현재)"
                          className="text-sm"
                          disabled={disambiguateMutation.isPending || confirmCharacterMutation.isPending || detailedSearchMutation.isPending}
                          data-testid="input-active-period"
                        />
                      </div>
                    )}
                  </form>
                  
                  {/* 💡 안내 문구 */}
                  {!showDetailedSearch && (
                    <p className="text-xs text-center text-gray-500 dark:text-gray-400">
                      💡 더 정확한 결과를 위해 <button
                        onClick={() => setShowDetailedSearch(true)}
                        className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
                      >상세 검색</button>을 이용하세요
                    </p>
                  )}
                </div>

                {/* 기존 관점 선택 버튼 (있는 경우만 표시) */}
                {agents.length > 0 && (
                  <Button
                    onClick={() => setShowManageModal(true)}
                    variant="outline"
                    className="mx-auto"
                    data-testid="button-manage-viewpoints"
                  >
                    기존 관점 선택
                  </Button>
                )}
              </div>

              {/* 중앙: Hot Topic Views 제목 */}
              <div className="text-center">
                <h2 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white">
                  🔥 지금 가장 HOT한 이슈를 관점별로 분석해보세요
                </h2>
              </div>

              {/* Hot Topic Views 카드 */}
              {trendingTopics && trendingTopics.length > 0 && (
                <div className="space-y-3">
                  {trendingTopics.slice(0, 5).map((topic: any) => (
                    <button
                      key={topic.id}
                      onClick={() => handleSampleQuestionClick({
                        id: topic.id,
                        character: topic.character || topic.title,
                        question: topic.question || topic.subtitle
                      })}
                      className="w-full text-left p-4 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors shadow-sm hover:shadow-md group"
                      data-testid={`hot-topic-${topic.id}`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex-shrink-0 mt-0.5">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center text-white font-bold text-sm shadow-lg group-hover:shadow-xl transition-shadow">
                            🔥
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-900 dark:text-white mb-1">
                            {topic.character || topic.title}에게:
                          </p>
                          <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                            {topic.question || topic.subtitle}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              
              {/* 로딩 또는 데이터 없음 */}
              {(!trendingTopics || trendingTopics.length === 0) && (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                  <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">
                    최신 이슈를 불러오는 중...
                  </p>
                </div>
              )}

              {/* 하단: 안내 문구 */}
              <div className="text-center">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  또는 아래 입력창에 직접 인물 이름을 입력하세요 (예: "아인슈타인")
                </p>
              </div>
            </div>
          </div>
        ) : (
          /* 대화 기록 */
          <div className="space-y-4 max-w-3xl mx-auto">
            {messages.map((message) => {
              const isUser = !message.agentId;
              const agent = message.agent;
              const hasPerspectives = message.id && perspectivesByMessage[message.id]?.length > 0;
              
              return (
                <div
                  key={`${message.id}-${hasPerspectives ? 'with-perspectives' : 'no-perspectives'}`}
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
                      className={`minimal-message ${isUser ? 'user' : 'assistant'}`}
                      style={{ marginBottom: '8px' }}
                    >
                      <div className={`${isUser ? '' : 'prose prose-sm max-w-none dark:prose-invert'} leading-relaxed`}>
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

                    {!isUser && message.id && perspectivesByMessage[message.id] && perspectivesByMessage[message.id].length > 0 && (
                      <div className="mt-3 space-y-2">
                        <p className="text-xs font-medium text-gray-600 dark:text-gray-400">
                          다른 관점에서 보기:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {perspectivesByMessage[message.id].map((persona) => {
                            console.log(`[🎨 RENDER] Rendering perspective button: ${persona.name} for message ${message.id}`);
                            
                            // Check if already replied
                            const hasReplied = perspectiveReplies[message.id]?.some(r => r.persona === persona.name);
                            const isLoading = loadingPerspectiveReply[message.id] === persona.name;
                            
                            return (
                            <Button
                              key={persona.name}
                              variant={hasReplied ? "default" : "outline"}
                              size="sm"
                              onClick={() => {
                                // Always update current perspective for visual feedback
                                setCurrentPerspective(prev => ({
                                  ...prev,
                                  [message.id!]: persona
                                }));
                                
                                // Generate reply if not already replied (with loading guard)
                                if (!hasReplied && !isLoading) {
                                  // Get user question
                                  const msgIndex = messages.findIndex(m => m.id === message.id);
                                  const userQuestion = msgIndex > 0 ? messages[msgIndex - 1].content : '';
                                  
                                  generatePerspectiveReply(message.id!, persona, message.content, userQuestion);
                                }
                              }}
                              disabled={hasReplied || isLoading}
                              className="text-xs h-auto py-2 px-3 min-h-[44px]"
                              style={{
                                borderColor: hasReplied ? persona.color : undefined,
                                backgroundColor: hasReplied ? `${persona.color}20` : undefined,
                              }}
                              data-testid={`perspective-${message.id}-${persona.name}`}
                            >
                              {isLoading ? (
                                <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-current mr-2"></div>
                              ) : (
                                <span 
                                  className="inline-block w-2 h-2 rounded-full mr-2"
                                  style={{ backgroundColor: persona.color }}
                                />
                              )}
                              {persona.name} ({persona.role})
                            </Button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {!isUser && message.id && perspectiveReplies[message.id] && perspectiveReplies[message.id].length > 0 && (
                      <div className="mt-3 space-y-2">
                        {perspectiveReplies[message.id].map((reply, idx) => (
                          <div 
                            key={`${reply.persona}-${idx}`} 
                            className="flex items-start gap-2 p-3 rounded-lg bg-gray-50 dark:bg-gray-800 border-l-4"
                            style={{ borderLeftColor: reply.color }}
                          >
                            <div className="flex-shrink-0 text-lg">↳</div>
                            <div className="flex-1 text-sm">
                              <div className="flex items-center gap-2 mb-1">
                                <span 
                                  className="inline-block w-2 h-2 rounded-full"
                                  style={{ backgroundColor: reply.color }}
                                />
                                <span className="font-semibold text-gray-800 dark:text-gray-200">
                                  {reply.persona} ({reply.role})
                                </span>
                              </div>
                              <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                                {reply.reply}
                              </p>
                            </div>
                          </div>
                        ))}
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
              placeholder={activeAgent ? `${activeAgent.name}에게 질문하기...` : '누구의 관점으로 들어볼까요? (예: "아인슈타인")'}
              className="flex-1"
              disabled={sendMessageMutation.isPending || isWaitingForResponse || disambiguateMutation.isPending || confirmCharacterMutation.isPending}
              data-testid="input-message"
              aria-label="질문 입력"
            />
            <Button
              type="submit"
              disabled={!messageInput.trim() || sendMessageMutation.isPending || isWaitingForResponse || disambiguateMutation.isPending || confirmCharacterMutation.isPending}
              className="min-h-[44px] min-w-[44px]"
              data-testid="button-send"
              aria-label="전송"
            >
              {(disambiguateMutation.isPending || confirmCharacterMutation.isPending) ? (
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              ) : (
                <Send className="h-5 w-5" />
              )}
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

      {/* 관점 관리 모달 */}
      <Dialog open={showManageModal} onOpenChange={setShowManageModal}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>관점 관리</DialogTitle>
          </DialogHeader>
          
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "your-views" | "create-view")}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="your-views" data-testid="tab-your-views">Your Views</TabsTrigger>
              <TabsTrigger value="create-view" data-testid="tab-create-view">Create View</TabsTrigger>
            </TabsList>
            
            <TabsContent value="your-views" className="space-y-4 mt-4">
              {agents.length === 0 ? (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                  <p>아직 생성된 관점이 없습니다.</p>
                  <p className="text-sm mt-2">Create View 탭에서 새로운 관점을 만들어보세요.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {agents.map((agent) => (
                    <button
                      key={agent.id}
                      onClick={() => handleSelectAgent(agent.id)}
                      className={`p-4 rounded-lg border transition-all ${
                        selectedAgentId === agent.id
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-950'
                          : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                      }`}
                      data-testid={`agent-card-${agent.id}`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className="w-12 h-12 rounded-full flex items-center justify-center text-2xl flex-shrink-0"
                          style={{ backgroundColor: agent.backgroundColor }}
                        >
                          <span>{agent.icon || '🤖'}</span>
                        </div>
                        <div className="flex-1 text-left min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="font-medium text-gray-900 dark:text-white truncate">
                              {agent.name}
                            </h3>
                            {selectedAgentId === agent.id && (
                              <Check className="h-4 w-4 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                            )}
                          </div>
                          {agent.description && (
                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 line-clamp-2">
                              {agent.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </TabsContent>
            
            <TabsContent value="create-view" className="space-y-4 mt-4">
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 block">
                    인물 이름 입력
                  </label>
                  <Input
                    value={createViewInput}
                    onChange={(e) => setCreateViewInput(e.target.value)}
                    placeholder="예: 이재명, 트럼프, 아인슈타인"
                    data-testid="input-create-view"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCreateView();
                      }
                    }}
                  />
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                    역사적 인물, 정치인, 과학자 등 다양한 인물의 관점을 생성할 수 있습니다.
                  </p>
                </div>
                
                <Button
                  onClick={handleCreateView}
                  disabled={!createViewInput.trim() || disambiguateMutation.isPending || confirmCharacterMutation.isPending}
                  className="w-full"
                  data-testid="button-create-view"
                >
                  {(disambiguateMutation.isPending || confirmCharacterMutation.isPending) ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      생성 중...
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4 mr-2" />
                      관점 생성
                    </>
                  )}
                </Button>
              </div>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* 🆕 후보 선택 다이얼로그 */}
      <Dialog open={showCandidatesDialog} onOpenChange={setShowCandidatesDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>인물 선택</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-4">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {candidatesList.length}명의 인물을 찾았습니다. 원하는 인물을 선택하세요:
            </p>
            {candidatesList.map((candidate, idx) => (
              <Card
                key={idx}
                className="cursor-pointer hover:border-blue-500 transition-all"
                onClick={() => {
                  setShowCandidatesDialog(false);
                  confirmCharacterMutation.mutate(candidate);
                }}
                data-testid={`card-candidate-${idx}`}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg text-gray-900 dark:text-white">
                        {candidate.fullName}
                      </h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        {candidate.primaryDescriptor}
                      </p>
                    </div>
                    <Badge variant="secondary" className="ml-2">
                      인지도 {candidate.notability}/10
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="mt-4 space-y-3">
            {/* 안내 메시지 */}
            <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
              <p className="text-sm text-blue-900 dark:text-blue-100">
                💡 <span className="font-semibold">다른 동명이인을 찾으시나요?</span>
              </p>
              <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                직업, 소속, 활동 시기 등 추가 정보를 입력하면 더 정확한 결과를 얻을 수 있습니다.
              </p>
            </div>
            
            {/* 버튼 */}
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setShowCandidatesDialog(false);
                  pendingQuestionRef.current = null;
                }}
                data-testid="button-cancel-selection"
              >
                취소
              </Button>
              <Button
                variant="default"
                onClick={() => {
                  setShowCandidatesDialog(false);
                  setShowManageModal(true);
                  setActiveTab("create-view");
                  setShowDetailedSearch(true);
                  
                  // 캐릭터 이름 자동 입력: pendingQuestion 또는 candidatesList에서 가져오기
                  const characterName = pendingQuestionRef.current?.characterName 
                    || candidatesList[0]?.fullName 
                    || '';
                  setCreateViewInput(characterName);
                }}
                data-testid="button-detailed-search"
              >
                🔍 다른 동명이인 검색
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
}
