import { useState, useEffect, useRef, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Hand, AlertTriangle, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface HotKeyword {
  text: string;
  sourceTier: "verified_cluster" | "unverified_buzz";
  risk: "low" | "medium" | "high";
  safetyLabel?: "UNVERIFIED";
  isFallback?: boolean;
}

interface AutoProvokerSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  isLoading?: boolean;
  className?: string;
}

type TypewriterPhase = 'typing' | 'pausing' | 'deleting' | 'waiting';

export function AutoProvokerSearchBar({
  value,
  onChange,
  onSubmit,
  placeholder = "종목명 입력. 지금 싸움 포인트 3줄 요약해줌.",
  disabled = false,
  isLoading = false,
  className
}: AutoProvokerSearchBarProps) {
  const [ghostText, setGhostText] = useState('');
  const [currentKeywordIndex, setCurrentKeywordIndex] = useState(0);
  const [phase, setPhase] = useState<TypewriterPhase>('waiting');
  const [showUnverifiedBadge, setShowUnverifiedBadge] = useState(false);
  const [isHandAnimating, setIsHandAnimating] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const animationRef = useRef<NodeJS.Timeout | null>(null);
  const isUserTyping = value.length > 0;

  const { data: hotKeywordsData } = useQuery<{ success: boolean; keywords: HotKeyword[] }>({
    queryKey: ['/api/news/hot-keywords'],
    queryFn: async () => {
      const response = await fetch('/api/news/hot-keywords?lang=ko');
      if (!response.ok) throw new Error('Failed to fetch hot keywords');
      return response.json();
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: 10 * 60 * 1000,
  });

  const keywords = hotKeywordsData?.keywords || [];
  const currentKeyword = keywords[currentKeywordIndex];

  const clearAnimation = useCallback(() => {
    if (animationRef.current) {
      clearTimeout(animationRef.current);
      animationRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (isUserTyping || disabled || keywords.length === 0) {
      clearAnimation();
      setGhostText('');
      setPhase('waiting');
      return;
    }

    const targetText = currentKeyword?.text || '';
    
    const runAnimation = () => {
      switch (phase) {
        case 'waiting':
          animationRef.current = setTimeout(() => {
            setPhase('typing');
          }, 500);
          break;
          
        case 'typing':
          if (ghostText.length < targetText.length) {
            animationRef.current = setTimeout(() => {
              setGhostText(targetText.slice(0, ghostText.length + 1));
            }, 80 + Math.random() * 40);
          } else {
            setPhase('pausing');
          }
          break;
          
        case 'pausing':
          animationRef.current = setTimeout(() => {
            setPhase('deleting');
          }, 2500);
          break;
          
        case 'deleting':
          if (ghostText.length > 0) {
            animationRef.current = setTimeout(() => {
              setGhostText(ghostText.slice(0, -1));
            }, 40);
          } else {
            setCurrentKeywordIndex((prev) => (prev + 1) % keywords.length);
            setPhase('waiting');
          }
          break;
      }
    };

    runAnimation();

    return () => clearAnimation();
  }, [phase, ghostText, currentKeyword, isUserTyping, disabled, keywords, clearAnimation]);

  const handleHandClick = () => {
    if (!currentKeyword || disabled) return;
    
    setIsHandAnimating(true);
    setTimeout(() => setIsHandAnimating(false), 300);
    
    clearAnimation();
    setGhostText('');
    setPhase('waiting');
    
    onChange(currentKeyword.text);
    setShowUnverifiedBadge(currentKeyword.safetyLabel === 'UNVERIFIED');
    
    inputRef.current?.focus();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value);
    if (e.target.value.length === 0) {
      setShowUnverifiedBadge(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && value.trim()) {
      e.preventDefault();
      onSubmit(value.trim());
    }
  };

  return (
    <div className={cn("relative", className)}>
      <div className="relative flex items-center gap-2">
        <button
          type="button"
          onClick={handleHandClick}
          disabled={disabled || !currentKeyword}
          className={cn(
            "flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-lg",
            "bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/30",
            "hover:from-amber-500/30 hover:to-orange-500/30 hover:border-amber-400/50",
            "transition-all duration-200",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            isHandAnimating && "scale-90 animate-pulse"
          )}
          data-testid="button-hand-raise"
          title="현재 보이는 질문 입력하기"
        >
          <Hand className={cn(
            "w-5 h-5 text-amber-400",
            !disabled && currentKeyword && "animate-[wiggle_1s_ease-in-out_infinite]"
          )} />
        </button>

        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none z-10" />
          
          <Input
            ref={inputRef}
            type="text"
            value={value}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder=""
            disabled={disabled}
            className={cn(
              "h-10 pl-10 pr-3 text-sm bg-slate-900/50 border-slate-600 text-white",
              "placeholder:text-slate-500 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/20",
              "transition-all duration-200"
            )}
            data-testid="input-auto-provoker"
          />
          
          {!isUserTyping && ghostText && (
            <div className="absolute inset-0 flex items-center pl-10 pr-3 pointer-events-none overflow-hidden">
              <span className={cn(
                "text-sm truncate",
                phase === 'typing' || phase === 'pausing' 
                  ? "text-cyan-400/80" 
                  : "text-slate-500/60"
              )}>
                {ghostText}
                {phase === 'typing' && (
                  <span className="inline-block w-0.5 h-4 bg-cyan-400 ml-0.5 animate-pulse" />
                )}
              </span>
            </div>
          )}
          
          {!isUserTyping && !ghostText && (
            <div className="absolute inset-0 flex items-center pl-10 pr-3 pointer-events-none">
              <span className="text-sm text-slate-500/60 truncate">
                {placeholder}
              </span>
            </div>
          )}

          {isLoading && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
            </div>
          )}
        </div>
      </div>

      {showUnverifiedBadge && value && (
        <div className="mt-2 flex items-center gap-1.5 text-xs text-amber-400/80">
          <AlertTriangle className="w-3 h-3" />
          <span>미확인 정보 - 검증 필요</span>
        </div>
      )}
      
      <style>{`
        @keyframes wiggle {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(-8deg); }
          75% { transform: rotate(8deg); }
        }
      `}</style>
    </div>
  );
}
