import { useState, useRef, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Send, Loader2, TrendingUp, FileText, Users, AlertTriangle, ChevronDown, ExternalLink, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import ReactMarkdown from 'react-markdown';

interface Source {
  title: string;
  source: string;
  url: string;
  date: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode?: string;
  modeLabel?: string;
  sources?: Source[];
  timestamp: Date;
}

interface StockChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticker: string;
  tickerName?: string;
  language?: 'ko' | 'en';
}

const MODE_ICONS: Record<string, typeof TrendingUp> = {
  NEWS: TrendingUp,
  FINANCIALS: FileText,
  SENTIMENT: Users,
  RISK: AlertTriangle,
};

const MODE_COLORS: Record<string, string> = {
  NEWS: 'bg-blue-500',
  FINANCIALS: 'bg-green-500',
  SENTIMENT: 'bg-purple-500',
  RISK: 'bg-red-500',
};

function generateSessionId(): string {
  return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

export function StockChatModal({ isOpen, onClose, ticker, tickerName, language = 'ko' }: StockChatModalProps) {
  const { toast } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sessionId] = useState(() => generateSessionId());
  const [isExhausted, setIsExhausted] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      sendMessage(language === 'ko' ? `${ticker}에 대해 분석해주세요.` : `Analyze ${ticker} for me.`);
    }
  }, [isOpen]);

  const chatMutation = useMutation({
    mutationFn: async (message: string) => {
      const response = await apiRequest('POST', '/api/stock-chat', {
        ticker,
        message,
        sessionId,
        language
      });
      return response.json();
    },
    onSuccess: (data) => {
      if (data.exhausted) {
        setIsExhausted(true);
        setMessages(prev => [...prev, {
          id: `msg_${Date.now()}`,
          role: 'assistant',
          content: data.message,
          timestamp: new Date()
        }]);
      } else if (data.success) {
        setMessages(prev => [...prev, {
          id: `msg_${Date.now()}`,
          role: 'assistant',
          content: data.response,
          mode: data.mode,
          modeLabel: data.modeLabel,
          sources: data.sources,
          timestamp: new Date()
        }]);
      }
      scrollToBottom();
    },
    onError: (error: Error) => {
      toast({
        title: language === 'ko' ? '오류 발생' : 'Error',
        description: error.message,
        variant: 'destructive'
      });
    }
  });

  const sendMessage = (content: string) => {
    if (!content.trim() || chatMutation.isPending || isExhausted) return;

    const userMessage: ChatMessage = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date()
    };
    
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    scrollToBottom();
    chatMutation.mutate(content);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const resetSession = async () => {
    try {
      await apiRequest('DELETE', '/api/stock-chat/session', { ticker, sessionId });
      setMessages([]);
      setIsExhausted(false);
      sendMessage(language === 'ko' ? `${ticker}에 대해 분석해주세요.` : `Analyze ${ticker} for me.`);
    } catch (error) {
      console.error('Failed to reset session:', error);
    }
  };

  const renderMessage = (message: ChatMessage) => {
    const isUser = message.role === 'user';
    const ModeIcon = message.mode ? MODE_ICONS[message.mode] : null;
    const modeColor = message.mode ? MODE_COLORS[message.mode] : '';

    return (
      <div
        key={message.id}
        className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}
        data-testid={`message-${message.id}`}
      >
        <div className={`max-w-[85%] ${isUser ? 'order-2' : 'order-1'}`}>
          {!isUser && message.mode && (
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="secondary" className={`${modeColor} text-white text-xs`}>
                {ModeIcon && <ModeIcon className="w-3 h-3 mr-1" />}
                {message.modeLabel || message.mode}
              </Badge>
            </div>
          )}
          
          <div
            className={`rounded-2xl px-4 py-3 ${
              isUser
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted'
            }`}
          >
            {isUser ? (
              <p>{message.content}</p>
            ) : (
              <div className="prose prose-sm dark:prose-invert max-w-none">
                <ReactMarkdown>{message.content}</ReactMarkdown>
              </div>
            )}
          </div>

          {!isUser && message.sources && message.sources.length > 0 && (
            <Collapsible className="mt-2">
              <CollapsibleTrigger className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
                <ChevronDown className="w-3 h-3" />
                <span>
                  {language === 'ko' 
                    ? `[참고] ${message.sources.map(s => s.source).slice(0, 2).join(', ')}${message.sources.length > 2 ? ` 외 ${message.sources.length - 2}건` : ''}`
                    : `[Sources] ${message.sources.map(s => s.source).slice(0, 2).join(', ')}${message.sources.length > 2 ? ` +${message.sources.length - 2} more` : ''}`
                  }
                </span>
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-2 space-y-1">
                {message.sources.map((source, idx) => (
                  <a
                    key={idx}
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-xs text-muted-foreground hover:text-primary transition-colors p-1 rounded hover:bg-muted/50"
                    data-testid={`source-link-${idx}`}
                  >
                    <ExternalLink className="w-3 h-3 flex-shrink-0" />
                    <span className="truncate">{source.title}</span>
                    <span className="text-[10px] opacity-70">({source.source})</span>
                  </a>
                ))}
              </CollapsibleContent>
            </Collapsible>
          )}
        </div>
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl h-[80vh] flex flex-col p-0">
        <DialogHeader className="px-6 py-4 border-b">
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              {tickerName || ticker} {language === 'ko' ? '분석' : 'Analysis'}
            </DialogTitle>
            {isExhausted && (
              <Button
                variant="ghost"
                size="sm"
                onClick={resetSession}
                className="text-xs"
                data-testid="button-reset-session"
              >
                <RefreshCw className="w-3 h-3 mr-1" />
                {language === 'ko' ? '새 분석' : 'New Analysis'}
              </Button>
            )}
          </div>
        </DialogHeader>

        <ScrollArea className="flex-1 px-6 py-4">
          <div className="space-y-2">
            {messages.map(renderMessage)}
            
            {chatMutation.isPending && (
              <div className="flex justify-start mb-4">
                <div className="bg-muted rounded-2xl px-4 py-3 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm text-muted-foreground">
                    {language === 'ko' ? '🔍 시장 데이터를 분석 중입니다...' : '🔍 Analyzing market data...'}
                  </span>
                </div>
              </div>
            )}
            
            <div ref={scrollRef} />
          </div>
        </ScrollArea>

        <form onSubmit={handleSubmit} className="px-6 py-4 border-t">
          <div className="flex gap-2">
            <Input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isExhausted 
                  ? (language === 'ko' ? '모든 분석 완료 - 새 분석을 시작하세요' : 'All analysis complete - start a new analysis')
                  : (language === 'ko' ? '추가 질문을 입력하세요...' : 'Ask a follow-up question...')
              }
              disabled={chatMutation.isPending || isExhausted}
              className="flex-1"
              data-testid="input-chat-message"
            />
            <Button 
              type="submit" 
              disabled={chatMutation.isPending || isExhausted || !input.trim()}
              data-testid="button-send-message"
            >
              {chatMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </Button>
          </div>
          
          {!isExhausted && (
            <p className="text-xs text-muted-foreground mt-2 text-center">
              {language === 'ko' 
                ? '질문할수록 더 깊은 분석을 제공합니다 (뉴스 → 재무 → 심리 → 리스크)'
                : 'Each question unlocks deeper analysis (News → Financials → Sentiment → Risk)'}
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
