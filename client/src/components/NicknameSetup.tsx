import { useState, useEffect } from 'react';
import { useSummonAuthor } from '@/hooks/useSummonAuthor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Loader2, Check, X, User } from 'lucide-react';

interface NicknameSetupProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSuccess?: (nickname: string) => void;
  trigger?: 'auto' | 'manual';
}

export function NicknameSetup({ 
  open: controlledOpen, 
  onOpenChange, 
  onSuccess,
  trigger = 'manual'
}: NicknameSetupProps) {
  const { 
    author, 
    hasNickname, 
    setNickname, 
    checkNicknameAvailable, 
    isSettingNickname,
    isCheckingNickname 
  } = useSummonAuthor();
  
  const [inputValue, setInputValue] = useState('');
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [debounceTimer, setDebounceTimer] = useState<NodeJS.Timeout | null>(null);
  const [internalOpen, setInternalOpen] = useState(false);

  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : internalOpen;

  useEffect(() => {
    if (trigger === 'auto' && !hasNickname && author) {
      if (isControlled) {
        onOpenChange?.(true);
      } else {
        setInternalOpen(true);
      }
    }
  }, [trigger, hasNickname, author, isControlled, onOpenChange]);

  useEffect(() => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }

    if (inputValue.length >= 2) {
      const timer = setTimeout(async () => {
        const available = await checkNicknameAvailable(inputValue);
        setIsAvailable(available);
        if (!available) {
          setError('이미 사용 중인 필명입니다.');
        } else {
          setError(null);
        }
      }, 500);
      setDebounceTimer(timer);
    } else {
      setIsAvailable(null);
      if (inputValue.length > 0 && inputValue.length < 2) {
        setError('필명은 최소 2자 이상이어야 합니다.');
      } else {
        setError(null);
      }
    }

    return () => {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }
    };
  }, [inputValue]);

  const handleSubmit = async () => {
    if (!inputValue || inputValue.length < 2 || !isAvailable) return;

    const result = await setNickname(inputValue);
    if (result.success) {
      onSuccess?.(inputValue);
      handleClose();
    } else {
      setError(result.error || '닉네임 설정에 실패했습니다.');
    }
  };

  const handleClose = () => {
    setInputValue('');
    setError(null);
    setIsAvailable(null);
    if (isControlled) {
      onOpenChange?.(false);
    } else {
      setInternalOpen(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && isAvailable && !isSettingNickname) {
      handleSubmit();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={isControlled ? onOpenChange : setInternalOpen}>
      <DialogContent className="sm:max-w-md bg-slate-900 border-slate-700" data-testid="nickname-setup-dialog">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center gap-2">
            <User className="w-5 h-5 text-cyan-400" />
            필명 설정
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            창작물에 표시될 필명을 설정하세요. 다른 사용자들이 당신의 작품을 찾을 때 이 이름으로 검색할 수 있습니다.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          <div className="relative">
            <Input
              data-testid="nickname-input"
              placeholder="필명을 입력하세요 (2-20자)"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              maxLength={20}
              className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500 pr-10"
              disabled={isSettingNickname}
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              {isCheckingNickname && (
                <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
              )}
              {!isCheckingNickname && isAvailable === true && (
                <Check className="w-4 h-4 text-green-400" />
              )}
              {!isCheckingNickname && isAvailable === false && (
                <X className="w-4 h-4 text-red-400" />
              )}
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-400" data-testid="nickname-error">{error}</p>
          )}

          {isAvailable && !error && (
            <p className="text-sm text-green-400" data-testid="nickname-available">사용 가능한 필명입니다!</p>
          )}

          <div className="flex justify-end gap-2">
            {trigger === 'manual' && (
              <Button
                variant="ghost"
                onClick={handleClose}
                className="text-slate-400 hover:text-white"
                data-testid="nickname-cancel-button"
              >
                취소
              </Button>
            )}
            <Button
              onClick={handleSubmit}
              disabled={!isAvailable || isSettingNickname || inputValue.length < 2}
              className="bg-cyan-600 hover:bg-cyan-500 text-white"
              data-testid="nickname-submit-button"
            >
              {isSettingNickname ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  설정 중...
                </>
              ) : (
                '필명 설정'
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function NicknameDisplay() {
  const { nickname, hasNickname, isLoading } = useSummonAuthor();
  const [showSetup, setShowSetup] = useState(false);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-slate-400">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span className="text-sm">로딩 중...</span>
      </div>
    );
  }

  return (
    <>
      <button
        onClick={() => setShowSetup(true)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 transition-colors"
        data-testid="nickname-display-button"
      >
        <User className="w-4 h-4 text-cyan-400" />
        <span className="text-sm text-white">
          {hasNickname ? nickname : '필명 설정'}
        </span>
      </button>
      <NicknameSetup 
        open={showSetup} 
        onOpenChange={setShowSetup}
        trigger="manual"
      />
    </>
  );
}
