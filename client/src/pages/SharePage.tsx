import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Home, ExternalLink, Play } from "lucide-react";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useState } from "react";

interface SharedMessage {
  id: number;
  content: string;
  agentName: string | null;
  createdAt: string;
  sources?: { url: string; title: string }[];
  isGrounded?: boolean | null;
  metadata?: any;
}

export default function SharePage() {
  const { groupChatId } = useParams<{ groupChatId: string }>();
  const [expandedSources, setExpandedSources] = useState<number | null>(null);

  const { data: sharedData, isLoading, error } = useQuery<{
    messages: SharedMessage[];
    title?: string;
    question?: string;
  }>({
    queryKey: ['/api/share', groupChatId],
    queryFn: async () => {
      const response = await fetch(`/api/share/${groupChatId}`);
      if (!response.ok) {
        throw new Error('공유된 대화를 불러올 수 없습니다.');
      }
      return response.json();
    },
    enabled: !!groupChatId,
  });

  const handleStartNew = () => {
    window.location.href = '/callnask';
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-cyan-500 border-t-transparent mx-auto mb-4"></div>
          <p className="text-slate-400 font-mono">대화를 불러오는 중...</p>
        </div>
      </div>
    );
  }

  if (error || !sharedData) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto px-4">
          <div className="text-6xl mb-4">🔒</div>
          <h1 className="text-2xl font-bold text-white mb-2">대화를 찾을 수 없습니다</h1>
          <p className="text-slate-400 mb-6">이 링크가 만료되었거나 존재하지 않는 대화입니다.</p>
          <Button 
            onClick={handleStartNew}
            className="bg-cyan-600 hover:bg-cyan-500 text-white"
          >
            <Play className="w-4 h-4 mr-2" />
            SUMMON 시작하기
          </Button>
        </div>
      </div>
    );
  }

  const messages = sharedData.messages || [];
  const userMessages = messages.filter(m => !m.agentName);
  const firstQuestion = userMessages[0]?.content || sharedData.question || '';

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">
      {/* 헤더 */}
      <div className="flex-shrink-0 border-b border-slate-800 bg-slate-900">
        <div className="px-4 py-4 max-w-4xl mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h1 
                className="text-xl font-bold text-white cursor-pointer hover:text-cyan-400 transition-colors"
                onClick={handleStartNew}
                data-testid="link-summon-home"
              >
                SUMMON
              </h1>
              <span className="text-xs font-mono text-slate-500 bg-slate-800 px-2 py-1 rounded">
                공유된 대화
              </span>
            </div>
            <Button
              onClick={handleStartNew}
              className="bg-cyan-600 hover:bg-cyan-500 text-white text-sm"
              data-testid="button-start-new"
            >
              <Play className="w-4 h-4 mr-1" />
              나도 시작하기
            </Button>
          </div>
        </div>
      </div>

      {/* 원래 질문 표시 */}
      {firstQuestion && (
        <div className="flex-shrink-0 bg-slate-900/50 border-b border-slate-800">
          <div className="px-4 py-3 max-w-4xl mx-auto">
            <p className="text-xs text-slate-500 mb-1 font-mono">원래 질문</p>
            <p className="text-sm text-white">{firstQuestion}</p>
          </div>
        </div>
      )}

      {/* 메시지 영역 */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
          {messages.map((message) => {
            const isUser = !message.agentName;
            const isAnchor = message.agentName?.includes('앵커') || message.agentName?.includes('진행자');
            const isInferred = message.isGrounded === false || message.metadata?.type === 'inferred';
            
            if (isUser) return null;

            return (
              <div 
                key={message.id} 
                className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50"
                data-testid={`message-${message.id}`}
              >
                {/* 발화자 헤더 */}
                <div className="flex items-center gap-2 mb-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                    isAnchor ? 'bg-purple-600' : 'bg-cyan-600'
                  }`}>
                    {message.agentName?.charAt(0) || '?'}
                  </div>
                  <div>
                    <span className="font-medium text-white">{message.agentName}</span>
                    {isInferred && (
                      <span className="ml-2 text-xs bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded font-mono">
                        AI 추론
                      </span>
                    )}
                  </div>
                </div>

                {/* 메시지 내용 */}
                <div className="prose prose-invert prose-sm max-w-none text-slate-200">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {message.content}
                  </ReactMarkdown>
                </div>

                {/* 출처 */}
                {message.sources && message.sources.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-slate-700/50">
                    <button
                      onClick={() => setExpandedSources(expandedSources === message.id ? null : message.id)}
                      className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      출처 {message.sources.length}개
                    </button>
                    {expandedSources === message.id && (
                      <div className="mt-2 space-y-1">
                        {message.sources.map((source, idx) => (
                          <a
                            key={idx}
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block text-xs text-slate-400 hover:text-cyan-400 truncate"
                          >
                            {source.title || source.url}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 하단 CTA */}
      <div className="flex-shrink-0 bg-slate-900 border-t border-slate-800 px-4 py-4">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-sm text-slate-400 mb-3">
            나만의 이슈로 토론을 시작해보세요
          </p>
          <Button
            onClick={handleStartNew}
            size="lg"
            className="bg-cyan-600 hover:bg-cyan-500 text-white px-8"
            data-testid="button-start-summon"
          >
            <Play className="w-5 h-5 mr-2" />
            SUMMON 시작하기
          </Button>
        </div>
      </div>

      {/* 면책 문구 */}
      <div className="flex-shrink-0 bg-slate-900 border-t border-slate-800 px-4 py-3">
        <p className="text-xs text-center text-slate-500 max-w-4xl mx-auto font-mono">
          SUMMON은 공개된 뉴스를 기반으로 인물의 관점을 시뮬레이션하는 AI 도구입니다. 생성된 대화는 실제 사실과 다를 수 있으며, 법적 효력이 없습니다.
        </p>
      </div>
    </div>
  );
}
