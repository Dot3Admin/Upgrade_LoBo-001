import { useState, useEffect } from 'react';
import { useSummonAuthor } from '@/hooks/useSummonAuthor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Loader2, Check, X, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';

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
  const { t } = useTranslation('callnask');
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
          setError(t('authorNickname.alreadyUsed'));
        } else {
          setError(null);
        }
      }, 500);
      setDebounceTimer(timer);
    } else {
      setIsAvailable(null);
      if (inputValue.length > 0 && inputValue.length < 2) {
        setError(t('authorNickname.minLength'));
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
      setError(result.error || t('authorNickname.setError'));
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
            {t('authorNickname.title')}
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            {t('authorNickname.descriptionDetailed')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          <div className="relative">
            <Input
              data-testid="nickname-input"
              placeholder={t('authorNickname.placeholderWithLimit')}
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
            <p className="text-sm text-green-400" data-testid="nickname-available">{t('authorNickname.available')}</p>
          )}

          <div className="flex justify-end gap-2">
            {trigger === 'manual' && (
              <Button
                variant="ghost"
                onClick={handleClose}
                className="text-slate-400 hover:text-white"
                data-testid="nickname-cancel-button"
              >
                {t('authorNickname.cancel')}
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
                  {t('authorNickname.settingUp')}
                </>
              ) : (
                t('authorNickname.title')
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function NicknameDisplay() {
  const { t } = useTranslation('callnask');
  const { nickname, hasNickname, isLoading } = useSummonAuthor();
  const [showSetup, setShowSetup] = useState(false);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-slate-400">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span className="text-sm">{t('authorNickname.loading')}</span>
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
          {hasNickname ? nickname : t('authorNickname.title')}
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
