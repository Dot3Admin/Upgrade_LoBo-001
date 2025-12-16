import { useState, useEffect } from "react";
import { useGhostWallet } from "@/hooks/useGhostWallet";
import { getTierByPoints } from "@/utils/tierSystem";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { Sparkles, Send, Loader2, ExternalLink, Coins, MessageCircle, Clock, Users, History } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import type { ConflictData } from "./ConflictCard";

interface BackgroundStage {
  stageTitle: string;
  period: string;
  content: string;
}

interface RelatedPersona {
  name: string;
  role: string;
  initialMessage: string;
}

interface DeepResearchResult {
  backgroundContext: BackgroundStage[];
  relatedPersonas: RelatedPersona[];
  searchQueries: string[];
  totalSources: number;
}

type TabType = "origins" | "personas" | "chat";

interface Expert {
  id: string;
  name: string;
  icon: string;
  role: string;
  color: string;
  cost: number;
}

interface ChatMessage {
  id: string;
  type: "system" | "expert" | "user";
  sender: string;
  icon?: string;
  color?: string;
  content: string;
  timestamp: Date;
}

const EXPERTS: Expert[] = [
  { id: "risk", name: "Risk Analyst", icon: "📉", role: "Identifies potential risks and red flags", color: "#EF4444", cost: 20 },
  { id: "insider", name: "Insider", icon: "🕵️", role: "Reveals hidden context and backstory", color: "#8B5CF6", cost: 20 },
  { id: "historian", name: "Historian", icon: "📜", role: "Compares to historical precedents", color: "#F59E0B", cost: 20 },
];

const EXPERT_RESPONSES: Record<string, string[]> = {
  risk: [
    "Based on my analysis, there's significant volatility ahead. The key risk factors include market sentiment shifts and regulatory uncertainty. I'd rate the risk level at 7/10.",
    "Looking at the data, this situation has classic warning signs. Historical patterns suggest a 60% chance of an unfavorable outcome within 30 days.",
    "The risk profile here is asymmetric. Downside exposure outweighs potential gains by approximately 2:1. Proceed with caution.",
  ],
  insider: [
    "Here's what most people don't know: there are behind-the-scenes negotiations happening that could flip the narrative entirely. Watch for announcements next week.",
    "My sources indicate this is just the tip of the iceberg. The real story involves players not yet publicly connected to this situation.",
    "The public narrative is missing crucial context. There's a strategic reason why this story broke when it did.",
  ],
  historian: [
    "This mirrors the 2018 incident almost exactly. Back then, the initial reaction was wrong, and the situation reversed within 6 weeks.",
    "Historical precedent suggests caution here. Similar situations have a 70% reversal rate within the first quarter.",
    "Looking at 10 comparable cases from the past decade, the most likely outcome is stabilization followed by gradual resolution.",
  ],
};

interface NewsDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  conflict: ConflictData | null;
  onStartChat?: (topic: string) => void;
}

const QUESTION_COST = 10;

export function NewsDetailModal({ isOpen, onClose, conflict, onStartChat }: NewsDetailModalProps) {
  const { user, refetchUser } = useGhostWallet();
  const { toast } = useToast();
  const tier = user ? getTierByPoints(user.points) : null;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [summoningExpert, setSummoningExpert] = useState<string | null>(null);
  
  const [activeTab, setActiveTab] = useState<TabType>("chat");
  const [researchData, setResearchData] = useState<DeepResearchResult | null>(null);
  const [isResearching, setIsResearching] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && conflict) {
      if (messages.length === 0) {
        setMessages([
          {
            id: "system-1",
            type: "system",
            sender: "Moderator",
            icon: "🎙️",
            content: `Welcome to the Summoning Room. Today's topic: "${conflict.conflictTitle}". Summon an expert below to get their insights, or ask a specific question.`,
            timestamp: new Date(),
          },
        ]);
      }
      
      if (!researchData && !isResearching) {
        performResearch(conflict.conflictTitle);
      }
    }
  }, [isOpen, conflict]);

  const performResearch = async (topic: string) => {
    setIsResearching(true);
    setResearchError(null);
    
    try {
      const res = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic }),
      });
      
      if (!res.ok) {
        throw new Error("Research failed");
      }
      
      const data = await res.json();
      if (data.success && data.data) {
        setResearchData(data.data);
      } else {
        throw new Error(data.error || "Unknown error");
      }
    } catch (error) {
      console.error("Research error:", error);
      setResearchError("조사에 실패했습니다. 다시 시도해주세요.");
    } finally {
      setIsResearching(false);
    }
  };

  if (!conflict) return null;

  const handleSummonExpert = async (expert: Expert) => {
    if (!user || user.points < expert.cost) {
      toast({
        title: "Insufficient MANA",
        description: `You need ${expert.cost} MANA to summon ${expert.name}.`,
        variant: "destructive",
      });
      return;
    }

    setSummoningExpert(expert.id);

    try {
      const res = await fetch("/api/ghost/spend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          amount: expert.cost,
          reason: `Summon ${expert.name}`,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to deduct MANA");
      }

      await refetchUser();

      await new Promise((resolve) => setTimeout(resolve, 1500));

      const responses = EXPERT_RESPONSES[expert.id] || [];
      const randomResponse = responses[Math.floor(Math.random() * responses.length)] || "Analysis in progress...";

      const newMessage: ChatMessage = {
        id: `expert-${Date.now()}`,
        type: "expert",
        sender: expert.name,
        icon: expert.icon,
        color: expert.color,
        content: randomResponse,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, newMessage]);

      toast({
        title: `${expert.icon} ${expert.name} Summoned!`,
        description: `-${expert.cost} MANA`,
      });
    } catch (error) {
      toast({
        title: "Summon Failed",
        description: "Could not summon expert. Please try again.",
        variant: "destructive",
      });
    } finally {
      setSummoningExpert(null);
    }
  };

  const handleAskQuestion = async () => {
    if (!question.trim()) return;
    if (!user || user.points < QUESTION_COST) {
      toast({
        title: "Insufficient MANA",
        description: `You need ${QUESTION_COST} MANA to ask a question.`,
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch("/api/ghost/spend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          amount: QUESTION_COST,
          reason: "Ask question",
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to deduct MANA");
      }

      await refetchUser();

      const userMessage: ChatMessage = {
        id: `user-${Date.now()}`,
        type: "user",
        sender: "You",
        content: question,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, userMessage]);
      setQuestion("");

      await new Promise((resolve) => setTimeout(resolve, 2000));

      const aiResponse: ChatMessage = {
        id: `ai-${Date.now()}`,
        type: "system",
        sender: "AI Analyst",
        icon: "🤖",
        content: `Regarding your question about "${question.substring(0, 50)}...": Based on available data and current trends, the situation suggests a nuanced outcome. Multiple factors are at play, and the resolution will likely depend on upcoming developments in the next 7-14 days.`,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, aiResponse]);

      toast({
        title: "Question Answered!",
        description: `-${QUESTION_COST} MANA`,
      });
    } catch (error) {
      toast({
        title: "Failed to Ask",
        description: "Could not process question. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setMessages([]);
    setQuestion("");
    setResearchData(null);
    setResearchError(null);
    setIsResearching(false);
    setActiveTab("chat");
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border-purple-500/30 text-white p-0 overflow-hidden">
        <DialogHeader className="p-4 pb-2 border-b border-slate-800">
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2 text-lg">
              <Sparkles className="w-5 h-5 text-purple-400" />
              Summoning Room
            </DialogTitle>
            {user && tier && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700">
                <Coins className="w-4 h-4 text-yellow-400" />
                <span className="font-bold text-yellow-400">{user.points.toLocaleString()}</span>
                <span className="text-xs text-gray-400">MANA</span>
              </div>
            )}
          </div>
        </DialogHeader>

        <div className="p-4 bg-slate-800/50 border-b border-slate-700">
          <p className="text-sm text-gray-300 line-clamp-2 font-medium">{conflict.conflictTitle}</p>
          {conflict.sourceUrl && (
            <a
              href={conflict.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 mt-2"
              data-testid="source-link"
            >
              <ExternalLink className="w-3 h-3" />
              Read Original Source
            </a>
          )}
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-700">
          <button
            onClick={() => setActiveTab("origins")}
            className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors ${
              activeTab === "origins"
                ? "text-cyan-400 border-b-2 border-cyan-400 bg-slate-800/30"
                : "text-gray-400 hover:text-gray-300"
            }`}
            data-testid="tab-origins"
          >
            {isResearching ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <History className="w-4 h-4" />
            )}
            Origins
            {researchData && <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />}
          </button>
          <button
            onClick={() => setActiveTab("personas")}
            className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors ${
              activeTab === "personas"
                ? "text-purple-400 border-b-2 border-purple-400 bg-slate-800/30"
                : "text-gray-400 hover:text-gray-300"
            }`}
            data-testid="tab-personas"
          >
            <Users className="w-4 h-4" />
            Personas
            {researchData && <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />}
          </button>
          <button
            onClick={() => setActiveTab("chat")}
            className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors ${
              activeTab === "chat"
                ? "text-amber-400 border-b-2 border-amber-400 bg-slate-800/30"
                : "text-gray-400 hover:text-gray-300"
            }`}
            data-testid="tab-chat"
          >
            <MessageCircle className="w-4 h-4" />
            Chat
          </button>
        </div>

        {/* Origins Tab */}
        {activeTab === "origins" && (
          <ScrollArea className="h-80 p-4">
            {isResearching ? (
              <div className="flex flex-col items-center justify-center h-full py-8">
                <Loader2 className="w-8 h-8 animate-spin text-cyan-400 mb-3" />
                <p className="text-sm text-gray-400">역사적 배경을 조사하는 중...</p>
                <p className="text-xs text-gray-500 mt-1">약 10초 소요</p>
              </div>
            ) : researchError ? (
              <div className="flex flex-col items-center justify-center h-full py-8">
                <p className="text-sm text-red-400">{researchError}</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={() => performResearch(conflict.conflictTitle)}
                >
                  다시 시도
                </Button>
              </div>
            ) : researchData?.backgroundContext ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <Clock className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs text-gray-400">
                    {researchData.totalSources}개 소스에서 수집
                  </span>
                </div>
                {researchData.backgroundContext.map((stage, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className="relative pl-6 pb-4 border-l-2 border-cyan-500/30 last:border-l-0"
                  >
                    <div className="absolute -left-2 top-0 w-4 h-4 rounded-full bg-cyan-500 flex items-center justify-center">
                      <span className="text-[10px] text-white font-bold">{index + 1}</span>
                    </div>
                    <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline" className="text-xs border-cyan-500/50 text-cyan-400">
                          {stage.period}
                        </Badge>
                      </div>
                      <h4 className="text-sm font-semibold text-white mb-1">{stage.stageTitle}</h4>
                      <p className="text-xs text-gray-400 leading-relaxed">{stage.content}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full py-8 text-gray-500">
                <History className="w-8 h-8 mb-2 opacity-50" />
                <p className="text-sm">조사 결과가 없습니다</p>
              </div>
            )}
          </ScrollArea>
        )}

        {/* Personas Tab */}
        {activeTab === "personas" && (
          <ScrollArea className="h-80 p-4">
            {isResearching ? (
              <div className="flex flex-col items-center justify-center h-full py-8">
                <Loader2 className="w-8 h-8 animate-spin text-purple-400 mb-3" />
                <p className="text-sm text-gray-400">관련 인물을 조사하는 중...</p>
              </div>
            ) : researchData?.relatedPersonas ? (
              <div className="space-y-3">
                {researchData.relatedPersonas.map((persona, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                    whileHover={{ scale: 1.02 }}
                    className="p-4 rounded-xl bg-gradient-to-r from-purple-900/30 to-slate-800/50 border border-purple-500/30 cursor-pointer hover:border-purple-400/50 transition-all"
                    data-testid={`persona-card-${index}`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center text-lg">
                        👤
                      </div>
                      <div className="flex-1">
                        <h4 className="text-sm font-semibold text-white">{persona.name}</h4>
                        <p className="text-xs text-purple-400 mb-2">{persona.role}</p>
                        <p className="text-xs text-gray-400 italic">"{persona.initialMessage}"</p>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full py-8 text-gray-500">
                <Users className="w-8 h-8 mb-2 opacity-50" />
                <p className="text-sm">관련 인물이 없습니다</p>
              </div>
            )}
          </ScrollArea>
        )}

        {/* Chat Tab */}
        {activeTab === "chat" && (
          <>
            {/* SUMMON 토론 시작 버튼 */}
            {onStartChat && (
              <div className="p-4 bg-gradient-to-r from-cyan-900/30 to-purple-900/30 border-b border-slate-700">
                <Button
                  onClick={() => {
                    if (conflict) {
                      onStartChat(conflict.conflictTitle);
                      onClose();
                    }
                  }}
                  className="w-full bg-gradient-to-r from-cyan-600 to-purple-600 hover:from-cyan-500 hover:to-purple-500 text-white font-bold py-3 rounded-lg"
                  data-testid="start-debate-button"
                >
                  <Sparkles className="w-4 h-4 mr-2" />
                  SUMMON에서 전문가와 토론하기
                </Button>
                <p className="text-xs text-gray-400 text-center mt-2">
                  클릭하면 이 주제로 AI 전문가들과 대화를 시작합니다
                </p>
              </div>
            )}
            
            <div className="flex items-center gap-2 p-3 bg-slate-800/30 border-b border-slate-700">
          <MessageCircle className="w-4 h-4 text-purple-400" />
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={`Ask specific question (${QUESTION_COST} MANA)...`}
            className="flex-1 bg-slate-900 border-slate-600 text-sm h-9"
            onKeyDown={(e) => e.key === "Enter" && !isLoading && handleAskQuestion()}
            disabled={isLoading}
            data-testid="question-input"
          />
          <Button
            size="sm"
            onClick={handleAskQuestion}
            disabled={isLoading || !question.trim() || !user || user.points < QUESTION_COST}
            className="bg-purple-600 hover:bg-purple-700 h-9 px-3"
            data-testid="ask-button"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </Button>
        </div>

        <ScrollArea className="h-64 p-4">
          <AnimatePresence mode="popLayout">
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={`mb-3 ${msg.type === "user" ? "flex justify-end" : ""}`}
              >
                {msg.type === "user" ? (
                  <div className="max-w-[80%] px-4 py-2 rounded-2xl rounded-br-sm bg-purple-600 text-white">
                    <p className="text-sm">{msg.content}</p>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-lg shrink-0"
                      style={{ backgroundColor: msg.color ? `${msg.color}20` : "#6366f120" }}
                    >
                      {msg.icon || "💬"}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-semibold" style={{ color: msg.color || "#a78bfa" }}>
                          {msg.sender}
                        </span>
                        <span className="text-xs text-gray-500">
                          {msg.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                      <div className="px-3 py-2 rounded-2xl rounded-tl-sm bg-slate-800 border border-slate-700">
                        <p className="text-sm text-gray-300">{msg.content}</p>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-gray-500 py-8">
              <Sparkles className="w-8 h-8 mb-2 opacity-50" />
              <p className="text-sm">Summon an expert to get started</p>
            </div>
          )}
        </ScrollArea>

        <div className="p-4 bg-gradient-to-t from-slate-950 to-transparent border-t border-slate-800">
          <p className="text-xs text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-2">
            <Sparkles className="w-3 h-3" />
            Summon Expert
          </p>
          <div className="grid grid-cols-3 gap-2">
            {EXPERTS.map((expert) => {
              const isSummoning = summoningExpert === expert.id;
              const canAfford = user && user.points >= expert.cost;

              return (
                <motion.button
                  key={expert.id}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleSummonExpert(expert)}
                  disabled={isSummoning || !canAfford}
                  className={`relative p-3 rounded-xl border-2 transition-all text-left ${
                    canAfford
                      ? "border-slate-600 hover:border-purple-500/50 bg-slate-800/50 hover:bg-slate-800"
                      : "border-slate-700 bg-slate-900/50 opacity-50 cursor-not-allowed"
                  }`}
                  data-testid={`summon-${expert.id}`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xl">{expert.icon}</span>
                    <span className="text-sm font-semibold text-white">{expert.name}</span>
                  </div>
                  <p className="text-xs text-gray-500 mb-2 line-clamp-1">{expert.role}</p>
                  <Badge
                    variant="outline"
                    className="text-xs border-amber-500/50 text-amber-400"
                  >
                    {isSummoning ? (
                      <Loader2 className="w-3 h-3 animate-spin mr-1" />
                    ) : (
                      "🔮"
                    )}{" "}
                    {expert.cost} MANA
                  </Badge>
                </motion.button>
              );
            })}
          </div>
        </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
