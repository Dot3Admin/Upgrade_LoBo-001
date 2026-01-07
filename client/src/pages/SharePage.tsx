import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Home, ExternalLink, Play, Share2, Copy, Check } from "lucide-react";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useState, useEffect, useRef, useCallback, useLayoutEffect } from "react";

interface SharedMessage {
  id: number;
  content: string;
  agentName: string | null;
  senderName?: string | null;
  createdAt?: string;
  sources?: { url: string; title: string }[];
  isGrounded?: boolean | null;
  metadata?: any;
  position?: 'left' | 'right';
  emotion?: string;
}

interface SnapshotData {
  shareId: string;
  title?: string;
  messages: SharedMessage[];
  speakerChips?: any[];
  metadata?: any;
  viewCount?: number;
  createdAt?: string;
}

export default function SharePage() {
  const { shareId } = useParams<{ shareId: string }>();
  const [expandedSources, setExpandedSources] = useState<number | null>(null);
  const [visibleCount, setVisibleCount] = useState(0);
  const [isTyping, setIsTyping] = useState(false);
  const [typingSpeaker, setTypingSpeaker] = useState<string | null>(null);
  const [playbackStarted, setPlaybackStarted] = useState(false);
  const [playbackPaused, setPlaybackPaused] = useState(false);
  const [copied, setCopied] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const playbackRef = useRef<NodeJS.Timeout | null>(null);
  
  // 🎬 V123.0: Closure 버그 수정 - visibleCount를 ref로 실시간 추적
  const visibleCountRef = useRef(0);
  const playbackPausedRef = useRef(false);
  
  // 🎬 V123.2: 이미 애니메이션된 메시지 인덱스 추적 (깜빡임 방지)
  const animatedIndicesRef = useRef<Set<number>>(new Set());
  // 🎬 V123.2: 방금 렌더된 새 메시지 인덱스 (첫 렌더 후 즉시 Set에 추가)
  const justRenderedIndexRef = useRef<number | null>(null);
  
  // 🎬 V123.2: 렌더 직후 즉시 애니메이션 완료로 표시 (깜빡임 방지)
  useLayoutEffect(() => {
    if (justRenderedIndexRef.current !== null) {
      animatedIndicesRef.current.add(justRenderedIndexRef.current);
      justRenderedIndexRef.current = null;
    }
  });
  
  // 🎬 V123.0: state 변경 시 ref 동기화
  useEffect(() => {
    visibleCountRef.current = visibleCount;
  }, [visibleCount]);
  
  useEffect(() => {
    playbackPausedRef.current = playbackPaused;
  }, [playbackPaused]);

  const { data: sharedData, isLoading, error } = useQuery<SnapshotData>({
    queryKey: ['/api/share', shareId],
    queryFn: async () => {
      const response = await fetch(`/api/share/${shareId}`);
      if (!response.ok) {
        throw new Error('공유된 대화를 불러올 수 없습니다.');
      }
      return response.json();
    },
    enabled: !!shareId,
  });

  const messages = sharedData?.messages || [];
  const allMessages = messages;

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  // 🎬 V123.0: Closure 버그 수정 - ref를 사용하여 최신 값 참조
  const showNextMessage = useCallback(() => {
    // 🎬 V123.0: ref로 최신 visibleCount 확인 (stale closure 방지)
    const currentIndex = visibleCountRef.current;
    
    if (currentIndex >= allMessages.length || playbackPausedRef.current) {
      // 🎬 V123.0: 플레이백 완료 시 타이핑 인디케이터 확실히 초기화
      setIsTyping(false);
      setTypingSpeaker(null);
      console.log(`[🎬 V123.0] Playback complete: index=${currentIndex}, total=${allMessages.length}`);
      return;
    }

    const currentMessage = allMessages[currentIndex];
    const speaker = currentMessage?.agentName || currentMessage?.senderName || '발언자';
    
    setIsTyping(true);
    setTypingSpeaker(speaker);

    const typingDuration = Math.min(1500, Math.max(600, (currentMessage?.content?.length || 100) * 8));

    playbackRef.current = setTimeout(() => {
      setIsTyping(false);
      setTypingSpeaker(null);
      
      // 🎬 V123.0: state와 ref 둘 다 업데이트
      const nextIndex = visibleCountRef.current + 1;
      visibleCountRef.current = nextIndex;
      
      // 🎬 V123.2: 렌더 전에 justRenderedIndexRef 설정 (useLayoutEffect에서 즉시 처리)
      justRenderedIndexRef.current = currentIndex;
      setVisibleCount(nextIndex);
      
      // 🎬 V123.2: scrollToBottom을 애니메이션 완료 후로 지연 (300ms 애니메이션 + 100ms 여유)
      setTimeout(scrollToBottom, 400);
      
      // 🎬 V123.2: 다음 메시지 표시를 애니메이션 완료 후로 지연 (500ms)
      setTimeout(() => {
        if (visibleCountRef.current >= allMessages.length) {
          // 플레이백 완료 - 타이핑 인디케이터 확실히 제거
          setIsTyping(false);
          setTypingSpeaker(null);
          console.log(`[🎬 V123.2] Playback finished after timeout check`);
          return;
        }
        showNextMessage();
      }, 500);
    }, typingDuration);
  }, [allMessages, scrollToBottom]); // 🎬 V123.0: visibleCount, playbackPaused 제거 (ref 사용)

  // 🎬 V123.0: startPlayback에서 pause ref도 초기화
  const startPlayback = useCallback(() => {
    if (playbackStarted && !playbackPaused) return;
    setPlaybackStarted(true);
    playbackPausedRef.current = false;
    setPlaybackPaused(false);
    showNextMessage();
  }, [playbackStarted, playbackPaused, showNextMessage]);

  // 🎬 V123.0: pausePlayback에서도 ref 업데이트
  const pausePlayback = useCallback(() => {
    playbackPausedRef.current = true;
    setPlaybackPaused(true);
    if (playbackRef.current) {
      clearTimeout(playbackRef.current);
      playbackRef.current = null;
    }
    setIsTyping(false);
    setTypingSpeaker(null);
  }, []);

  // 🎬 V123.1: skipToEnd에서 모든 메시지를 애니메이션 없이 표시
  const skipToEnd = useCallback(() => {
    pausePlayback();
    
    // 🎬 V123.1: 모든 메시지를 애니메이션 완료로 표시 (깜빡임 방지)
    for (let i = 0; i < allMessages.length; i++) {
      animatedIndicesRef.current.add(i);
    }
    
    visibleCountRef.current = allMessages.length;
    setVisibleCount(allMessages.length);
    setIsTyping(false);
    setTypingSpeaker(null);
    setTimeout(scrollToBottom, 100);
  }, [pausePlayback, allMessages.length, scrollToBottom]);

  useEffect(() => {
    if (sharedData && !playbackStarted && allMessages.length > 0) {
      const timer = setTimeout(() => {
        startPlayback();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [sharedData, playbackStarted, allMessages.length, startPlayback]);

  useEffect(() => {
    return () => {
      if (playbackRef.current) {
        clearTimeout(playbackRef.current);
      }
    };
  }, []);

  const handleStartNew = () => {
    window.location.href = '/callnask';
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: sharedData?.title || 'SUMMON 대화',
          text: 'SUMMON에서 생성된 대화를 확인해보세요',
          url: shareUrl,
        });
      } catch (err) {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } else {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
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

  const userMessages = messages.filter(m => m.senderName && !m.agentName);
  const firstQuestion = userMessages[0]?.content || sharedData.title || '';
  const visibleMessages = allMessages.slice(0, visibleCount);
  const isPlaybackComplete = visibleCount >= allMessages.length;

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
              {sharedData.viewCount && sharedData.viewCount > 1 && (
                <span className="text-xs text-slate-500">
                  {sharedData.viewCount.toLocaleString()} views
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                onClick={handleShare}
                variant="outline"
                size="sm"
                className="border-slate-700 text-slate-300 hover:bg-slate-800"
                data-testid="button-share"
              >
                {copied ? <Check className="w-4 h-4 mr-1 text-green-400" /> : <Share2 className="w-4 h-4 mr-1" />}
                {copied ? '복사됨' : '공유'}
              </Button>
              <Button
                onClick={handleStartNew}
                className="bg-cyan-600 hover:bg-cyan-500 text-white text-sm"
                data-testid="button-start-new"
              >
                <Home className="w-4 h-4 mr-1" />
                홈으로
              </Button>
            </div>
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

      {/* 재생 컨트롤 */}
      {!isPlaybackComplete && playbackStarted && (
        <div className="flex-shrink-0 bg-slate-800/50 border-b border-slate-700">
          <div className="px-4 py-2 max-w-4xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>{visibleCount} / {allMessages.length} 메시지</span>
              {isTyping && typingSpeaker && (
                <span className="text-cyan-400 animate-pulse">
                  {typingSpeaker} 입력 중...
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {playbackPaused ? (
                <Button
                  onClick={startPlayback}
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs border-slate-600"
                >
                  <Play className="w-3 h-3 mr-1" /> 계속
                </Button>
              ) : (
                <Button
                  onClick={pausePlayback}
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs border-slate-600"
                >
                  일시정지
                </Button>
              )}
              <Button
                onClick={skipToEnd}
                size="sm"
                variant="ghost"
                className="h-7 text-xs text-slate-400 hover:text-white"
              >
                전체 보기
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 메시지 영역 */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
          {visibleMessages.map((message, idx) => {
            const isUser = !message.agentName && message.senderName;
            const isAnchor = message.agentName?.includes('앵커') || message.agentName?.includes('진행자') || message.agentName?.includes('Host');
            const isInferred = message.isGrounded === false || message.metadata?.type === 'inferred';
            const position = message.position || (isUser ? 'right' : 'left');
            const speakerName = message.agentName || message.senderName || '발언자';
            
            // 🎬 V123.1: 이미 애니메이션된 메시지는 애니메이션 클래스 제거 (깜빡임 방지)
            const isNewMessage = idx === visibleCount - 1 && !animatedIndicesRef.current.has(idx);
            const animationClass = isNewMessage 
              ? 'animate-in fade-in slide-in-from-bottom-2 duration-300' 
              : '';

            return (
              <div 
                key={message.id || idx} 
                className={`flex ${position === 'right' ? 'justify-end' : 'justify-start'} ${animationClass}`}
                data-testid={`message-${message.id || idx}`}
              >
                <div className={`max-w-[85%] ${position === 'right' ? 'items-end' : 'items-start'}`}>
                  <div className={`rounded-xl p-4 border ${
                    isUser 
                      ? 'bg-cyan-900/30 border-cyan-700/50 rounded-tr-sm' 
                      : 'bg-slate-800/50 border-slate-700/50 rounded-tl-sm'
                  }`}>
                    {/* 발화자 헤더 */}
                    <div className="flex items-center gap-2 mb-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                        isUser ? 'bg-cyan-600' : isAnchor ? 'bg-purple-600' : 'bg-slate-600'
                      }`}>
                        {speakerName.charAt(0)}
                      </div>
                      <div>
                        <span className="font-medium text-white">{speakerName}</span>
                        {isUser && (
                          <span className="ml-2 text-xs bg-cyan-500/20 text-cyan-400 px-1.5 py-0.5 rounded font-mono">
                            질문
                          </span>
                        )}
                        {!isUser && isInferred && (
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
                          onClick={() => setExpandedSources(expandedSources === (message.id || idx) ? null : (message.id || idx))}
                          className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
                          data-testid={`button-sources-${message.id || idx}`}
                        >
                          <ExternalLink className="w-3 h-3" />
                          출처 {message.sources.length}개
                        </button>
                        {expandedSources === (message.id || idx) && (
                          <div className="mt-2 space-y-1">
                            {message.sources.map((source, sourceIdx) => (
                              <a
                                key={sourceIdx}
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
                </div>
              </div>
            );
          })}

          {/* 타이핑 인디케이터 */}
          {isTyping && typingSpeaker && (
            <div className="flex justify-start animate-in fade-in duration-200">
              <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50 rounded-tl-sm">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 rounded-full bg-cyan-600 flex items-center justify-center text-sm font-bold">
                    {typingSpeaker.charAt(0)}
                  </div>
                  <span className="font-medium text-white">{typingSpeaker}</span>
                </div>
                <div className="flex gap-1.5 py-2">
                  <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                  <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                  <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* 하단 CTA */}
      <div className="flex-shrink-0 bg-slate-900 border-t border-slate-800 px-4 py-4">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-sm text-slate-400 mb-3">
            나만의 이슈로 토론을 시작해보세요
          </p>
          <div className="flex items-center justify-center gap-3">
            <Button
              onClick={handleShare}
              variant="outline"
              size="lg"
              className="border-slate-700 text-slate-300 hover:bg-slate-800 px-6"
              data-testid="button-share-bottom"
            >
              {copied ? <Check className="w-5 h-5 mr-2 text-green-400" /> : <Share2 className="w-5 h-5 mr-2" />}
              {copied ? '복사됨' : '공유하기'}
            </Button>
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
