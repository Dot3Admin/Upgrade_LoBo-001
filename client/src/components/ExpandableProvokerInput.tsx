/**
 * Shadow Provoker v2 - Expandable Provoker Input
 * 확장형 textarea + 손든 버튼 + dirty 감지 + 스낵바 확인
 */

import { useState, useRef, useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PixelHand } from '@/components/ui/PixelHand';
import { Send, AlertTriangle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export interface ProvokerItem {
  id: string;
  text: string;
  category: string;
  riskLevel: string;
  badge: string;
  disclaimerShort: string;
  createdAt: string;
  sourceTitle?: string | null;
  sourcePublishedAt?: string | null;
}

interface ExpandableProvokerInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  placeholder?: string;
  lang?: string;
  region?: string;
  className?: string;
}

type AnimationPhase = 'waiting' | 'typing' | 'pausing' | 'deleting';

export function ExpandableProvokerInput({
  value,
  onChange,
  onSubmit,
  disabled = false,
  placeholder = '토론할 주제를 입력하세요...',
  lang = 'ko',
  region = 'KR',
  className = '',
}: ExpandableProvokerInputProps) {
  const { toast } = useToast();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const animationRef = useRef<NodeJS.Timeout | null>(null);
  
  // State
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [ghostText, setGhostText] = useState('');
  const [animationPhase, setAnimationPhase] = useState<AnimationPhase>('waiting');
  const [isHandAnimating, setIsHandAnimating] = useState(false);
  const [showUnverifiedBadge, setShowUnverifiedBadge] = useState(false);
  const [pendingConfirmation, setPendingConfirmation] = useState(false);
  const [lastHandInsertedText, setLastHandInsertedText] = useState<string | null>(null);
  const [activeProvokerDate, setActiveProvokerDate] = useState<string | null>(null);
  
  // Provoker 아이템 쿼리
  const { data: provokerData } = useQuery<{ success: boolean; items: ProvokerItem[] }>({
    queryKey: ['/api/provoker/items', lang, region],
    queryFn: async () => {
      const response = await fetch(`/api/provoker/items?lang=${lang}&region=${region}&limit=120`);
      if (!response.ok) throw new Error('Failed to fetch provoker items');
      return response.json();
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: 10 * 60 * 1000,
  });
  
  const provokerItems = provokerData?.items || [];
  const currentProvoker = provokerItems[currentIndex];
  
  // 사용자 입력 감지 (dirty 상태)
  // 손든 버튼으로 삽입된 텍스트는 dirty로 취급하지 않음
  const handleInputChange = (newValue: string) => {
    onChange(newValue);
    
    // 입력이 비어있으면 dirty 해제
    if (newValue.length === 0) {
      setIsDirty(false);
      setShowUnverifiedBadge(false);
      setActiveProvokerDate(null);
      setLastHandInsertedText(null);
      return;
    }
    
    // 손든 버튼으로 삽입된 텍스트와 동일하면 dirty 아님
    if (lastHandInsertedText && newValue === lastHandInsertedText) {
      return;
    }
    
    // 손든 버튼으로 삽입된 텍스트를 수정한 경우만 dirty
    if (lastHandInsertedText && newValue !== lastHandInsertedText) {
      setIsDirty(true);
    }
    
    // 손든 버튼 사용 없이 직접 타이핑한 경우
    if (!lastHandInsertedText && newValue.length > 0) {
      setIsDirty(true);
    }
  };
  
  // 애니메이션 정리
  const clearAnimation = useCallback(() => {
    if (animationRef.current) {
      clearTimeout(animationRef.current);
      animationRef.current = null;
    }
  }, []);
  
  // 타이핑 애니메이션
  useEffect(() => {
    // 사용자가 타이핑 중이거나, 아이템이 없으면 애니메이션 중지
    if (value.length > 0 || provokerItems.length === 0) {
      clearAnimation();
      setGhostText('');
      setAnimationPhase('waiting');
      return;
    }
    
    const targetText = currentProvoker?.text || '';
    
    const runAnimation = () => {
      switch (animationPhase) {
        case 'waiting':
          animationRef.current = setTimeout(() => {
            setAnimationPhase('typing');
          }, 500);
          break;
          
        case 'typing':
          if (ghostText.length < targetText.length) {
            animationRef.current = setTimeout(() => {
              setGhostText(targetText.slice(0, ghostText.length + 1));
            }, 60 + Math.random() * 30);
          } else {
            setAnimationPhase('pausing');
          }
          break;
          
        case 'pausing':
          animationRef.current = setTimeout(() => {
            setAnimationPhase('deleting');
          }, 3000);
          break;
          
        case 'deleting':
          if (ghostText.length > 0) {
            animationRef.current = setTimeout(() => {
              setGhostText(ghostText.slice(0, -1));
            }, 30);
          } else {
            setCurrentIndex((prev) => (prev + 1) % provokerItems.length);
            setAnimationPhase('waiting');
          }
          break;
      }
    };
    
    runAnimation();
    
    return () => clearAnimation();
  }, [animationPhase, ghostText, currentProvoker, value, provokerItems, clearAnimation]);
  
  // ✋ 손든 버튼 클릭 핸들러
  const handleHandClick = () => {
    if (!currentProvoker || provokerItems.length === 0) return;
    
    // dirty 상태인데 교체하려는 경우 확인 요청
    if (isDirty && value.length > 0 && !pendingConfirmation) {
      setPendingConfirmation(true);
      toast({
        title: "교체할까요?",
        description: "지금 입력한 내용이 사라집니다.",
        action: (
          <div className="flex gap-2 mt-2">
            <button
              onClick={() => {
                confirmReplace();
                setPendingConfirmation(false);
              }}
              className="px-3 py-1 bg-amber-500 text-black rounded text-sm font-medium"
              data-testid="button-confirm-replace"
            >
              교체
            </button>
            <button
              onClick={() => setPendingConfirmation(false)}
              className="px-3 py-1 bg-slate-600 text-white rounded text-sm"
              data-testid="button-cancel-replace"
            >
              유지
            </button>
          </div>
        ),
        duration: 5000,
      });
      return;
    }
    
    confirmReplace();
  };
  
  // 교체 확정
  const confirmReplace = () => {
    if (!currentProvoker) return;
    
    setIsHandAnimating(true);
    setTimeout(() => setIsHandAnimating(false), 300);
    
    // 애니메이션 중지
    clearAnimation();
    setGhostText('');
    setAnimationPhase('waiting');
    
    // 현재 provoker 텍스트 삽입
    const insertedText = currentProvoker.text;
    onChange(insertedText);
    setLastHandInsertedText(insertedText);
    setShowUnverifiedBadge(true);
    setActiveProvokerDate(currentProvoker.sourcePublishedAt || null);
    setIsExpanded(true);
    setIsDirty(false);
    
    // 다음 인덱스로 이동 (다음 클릭 대비)
    setCurrentIndex((prev) => (prev + 1) % provokerItems.length);
    
    // 포커스
    textareaRef.current?.focus();
  };
  
  // Enter 키 제출
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && value.trim()) {
      e.preventDefault();
      onSubmit();
      setIsExpanded(false);
      setIsDirty(false);
      setShowUnverifiedBadge(false);
      setActiveProvokerDate(null);
    }
  };
  
  // 포커스 시 확장
  const handleFocus = () => {
    if (value.length > 0) {
      setIsExpanded(true);
    }
  };
  
  // 블러 시 축소 (값이 없으면)
  const handleBlur = () => {
    if (value.length === 0) {
      setIsExpanded(false);
    }
  };
  
  return (
    <div className={`relative ${className}`}>
      {/* 🎯 z-index 오버레이 래퍼 */}
      <div className={`relative transition-all duration-200 ${
        isExpanded ? 'z-50' : 'z-10'
      }`}>
        <div className="flex items-start gap-2">
          {/* ✋ 손든 버튼 */}
          {provokerItems.length > 0 && (
            <button
              type="button"
              onClick={handleHandClick}
              disabled={disabled || !currentProvoker}
              className={`flex-shrink-0 w-12 h-12 flex items-center justify-center rounded-md border-2 
                ${isHandAnimating ? 'scale-90 border-amber-400 bg-amber-900/30' : 'border-amber-500/30 bg-gradient-to-br from-amber-500/20 to-orange-500/20'}
                hover:bg-amber-500/30 hover:border-amber-400/50 hover:drop-shadow-[0_0_8px_rgba(251,191,36,0.4)]
                active:scale-95
                transition-all duration-100 ease-in-out
                disabled:opacity-50 disabled:cursor-not-allowed`}
              data-testid="button-provoker-hand"
              aria-label="트렌딩 질문 입력하기"
              title="클릭하면 떡밥 교체"
            >
              <PixelHand className={`w-10 h-10 ${!isHandAnimating && currentProvoker ? 'animate-[wiggle_1s_ease-in-out_infinite]' : ''}`} />
            </button>
          )}
          
          {/* Textarea 래퍼 */}
          <div className="relative flex-1">
            <textarea
              ref={textareaRef}
              value={value}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={handleFocus}
              onBlur={handleBlur}
              disabled={disabled}
              rows={isExpanded ? 3 : 1}
              className={`w-full resize-none font-mono text-base bg-slate-800 border-slate-700 text-slate-100 
                placeholder:text-slate-500 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/20
                rounded-md px-3 py-3 transition-all duration-200
                ${isExpanded ? 'min-h-[100px]' : 'h-12 overflow-hidden'}
                disabled:opacity-50 disabled:cursor-not-allowed`}
              placeholder=""
              data-testid="input-provoker-message"
            />
            
            {/* 고스트 텍스트 (타이핑 애니메이션) */}
            {value.length === 0 && ghostText && (
              <div className="absolute inset-0 flex items-center px-3 pointer-events-none overflow-hidden">
                <span className={`text-base font-mono truncate ${
                  animationPhase === 'typing' || animationPhase === 'pausing' 
                    ? 'text-cyan-400/80' 
                    : 'text-slate-500/60'
                }`}>
                  {ghostText}
                  {animationPhase === 'typing' && (
                    <span className="inline-block w-0.5 h-5 bg-cyan-400 ml-0.5 animate-pulse" />
                  )}
                </span>
              </div>
            )}
            
            {/* 기본 placeholder */}
            {value.length === 0 && !ghostText && (
              <div className="absolute inset-0 flex items-center px-3 pointer-events-none">
                <span className="text-base font-mono text-slate-500/60 truncate">
                  {placeholder}
                </span>
              </div>
            )}
            
            {/* UNVERIFIED 배지 + 날짜 */}
            {showUnverifiedBadge && value.length > 0 && (
              <div className="absolute top-1 right-1 flex items-center gap-1.5 px-1.5 py-0.5 bg-amber-500/20 border border-amber-500/30 rounded text-[10px] text-amber-400">
                <AlertTriangle className="w-3 h-3" />
                <span>UNVERIFIED</span>
                {activeProvokerDate && (
                  <span className="text-amber-500/60 border-l border-amber-500/30 pl-1.5">
                    {new Date(activeProvokerDate).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' })}
                  </span>
                )}
              </div>
            )}
          </div>
          
          {/* 전송 버튼 */}
          <button
            type="button"
            onClick={() => {
              if (value.trim()) {
                onSubmit();
                setIsExpanded(false);
                setIsDirty(false);
                setShowUnverifiedBadge(false);
                setActiveProvokerDate(null);
              }
            }}
            disabled={disabled || !value.trim()}
            className="flex-shrink-0 w-12 h-12 flex items-center justify-center rounded-md 
              bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-700 disabled:cursor-not-allowed
              transition-colors duration-150"
            data-testid="button-provoker-submit"
          >
            <Send className="w-5 h-5 text-white" />
          </button>
        </div>
        
        {/* Disclaimer (확장 시 표시) */}
        {isExpanded && showUnverifiedBadge && (
          <div className="mt-2 px-3 py-1.5 bg-amber-900/20 border border-amber-700/30 rounded text-xs text-amber-400/80">
            ⚠️ 커뮤니티 썰 기반. 사실 아님. 재미로만 봐주세요!
          </div>
        )}
      </div>
      
      {/* 확장 시 배경 오버레이 */}
      {isExpanded && (
        <div 
          className="fixed inset-0 bg-black/30 z-40"
          onClick={() => {
            if (value.length === 0) {
              setIsExpanded(false);
            }
          }}
        />
      )}
    </div>
  );
}
