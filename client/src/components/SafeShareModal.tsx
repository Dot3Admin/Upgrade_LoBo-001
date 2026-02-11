import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { resolveLang } from '@/lib/lang';
import { motion } from 'framer-motion';
import { Copy, Check, AlertTriangle, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'wouter';
import type { CharacterMetadata } from '@shared/schema';
import { extractAllCharacterMetadata } from '@shared/characterAnonymizer';

// 🚀 GA4: content_share_click - 공유 버튼 클릭 (모달 열림)
const trackContentShareClick = (contentId: string): void => {
  if (typeof window === 'undefined' || !(window as any).gtag) return;
  
  (window as any).gtag('event', 'content_share_click', {
    'summon_visitor_id': localStorage.getItem('summon_visitor_id'),
    'content_id': contentId
  });
  console.log(`✅ [GA4] content_share_click 추적: ${contentId}`);
};

// 🚀 GA4: share_link_copy - 공유 링크 복사 성공
const trackShareLinkCopy = (contentId: string, shareUrl: string): void => {
  if (typeof window === 'undefined' || !(window as any).gtag) return;
  
  (window as any).gtag('event', 'share_link_copy', {
    'summon_visitor_id': localStorage.getItem('summon_visitor_id'),
    'content_id': contentId,
    'share_url': shareUrl
  });
  console.log(`✅ [GA4] share_link_copy 추적: ${contentId}`);
};
// 🚀 GA4: story_complete_save - 소설 완결 (공유 시 발생)
const trackStoryComplete = (contentId: string, totalWordCount: number, totalScenes: number): void => {
  if (typeof window === 'undefined' || !(window as any).gtag) return;
  
  (window as any).gtag('event', 'story_complete_save', {
    'summon_visitor_id': localStorage.getItem('summon_visitor_id'),
    'content_id': contentId,
    'total_word_count': totalWordCount,
    'total_scenes': totalScenes
  });
  console.log(`🏁 [GA4] story_complete_save: ${contentId}, ${totalWordCount} words, ${totalScenes} scenes`);
};


type MainStep = 1 | 2 | 3 | 4;

// V561: SafeShareModal용 최소 fanfic 타입
interface SafeShareFanfic {
  id: string;
  title: string;
  turns: Array<{
    speaker: string;
    content: string;
    rawContent?: string;
  }>;
  characters: string[];
  genre?: string;
  sceneCount?: number;
  totalTurns?: number;
  updatedAt?: string;
  scenarioFields?: {
    title?: string;
    [key: string]: any;
  };
}

interface SafeShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmShare: () => Promise<string | null>;
  characters: CharacterMetadata[];
  shareId?: string | null;
  previewUrl?: string;
  fanfic?: SafeShareFanfic | null;
}

export function SafeShareModal({
  isOpen,
  onClose,
  onConfirmShare,
  shareId,
  fanfic,
}: SafeShareModalProps) {
  const { toast } = useToast();
  const { t, i18n } = useTranslation('safeShare');
  const lang = i18n.language?.split('-')[0] || 'en';
  const [, navigate] = useLocation();

  const [currentStep, setCurrentStep] = useState<MainStep>(1);
  const [currentShareId, setCurrentShareId] = useState<string | null>(shareId || null);
  const [isCopied, setIsCopied] = useState(false);
  const [previewOpened, setPreviewOpened] = useState(false);

  // V561: fanfic prop을 사용하여 직접 공유 생성 (closure 문제 해결)
  // V644: characterMetadata 및 storyTemplate 생성하여 익명화 지원
  const createShareFromFanfic = useCallback(async (targetFanfic: SafeShareFanfic): Promise<string | null> => {
    try {
      const authorUuid = localStorage.getItem("summon_author_uuid_v2") ||
        localStorage.getItem("summon_author_uuid") ||
        crypto.randomUUID();
      
      const messages = targetFanfic.turns.map((turn, idx) => ({
        id: idx,
        content: (turn as any).rawContent || turn.content,
        senderName: turn.speaker,
        createdAt: targetFanfic.updatedAt || new Date().toISOString(),
      }));

      // V644: 캐릭터 메타데이터 생성 (익명화용)
      // 서버에서 characterMetadata를 사용하여 storyTemplate을 자동 생성함
      let characterMetadata: CharacterMetadata[] | undefined;
      
      if (targetFanfic.characters && targetFanfic.characters.length > 0) {
        characterMetadata = extractAllCharacterMetadata(targetFanfic.characters);
        
        console.log('[V644] SafeShareModal 캐릭터 메타데이터 생성:', {
          charCount: characterMetadata.length,
          chars: characterMetadata.map(c => ({ key: c.charKey, name: c.displayName })),
        });
      }

      const response = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: targetFanfic.scenarioFields?.title || targetFanfic.title,
          messages,
          speakerChips: targetFanfic.characters,
          metadata: {
            genre: targetFanfic.genre,
            scenarioFields: targetFanfic.scenarioFields,
            sceneCount: targetFanfic.sceneCount || 1,
            totalTurns: targetFanfic.totalTurns || targetFanfic.turns.length,
          },
          createdBy: "guest",
          authorId: authorUuid,
          lang: resolveLang(),
          // V644: 익명화 데이터 추가 - 서버에서 storyTemplate 자동 생성
          characterMetadata,
        }),
      });

      if (!response.ok) {
        throw new Error("Share creation failed");
      }

      const data = await response.json();
      return data.shareId;
    } catch (error) {
      console.error("[V561] Create share from fanfic failed:", error);
      return null;
    }
  }, []);

  const fanficRef = useRef(fanfic);
  const onConfirmShareRef = useRef(onConfirmShare);
  fanficRef.current = fanfic;
  onConfirmShareRef.current = onConfirmShare;
  
  const [shareError, setShareError] = useState(false);
  
  useEffect(() => {
    if (isOpen) {
      setCurrentStep(1);
      setCurrentShareId(shareId || null);
      setIsCopied(false);
      setPreviewOpened(false);
      setShareError(false);
      
      // 🚀 GA4: content_share_click 추적 - 공유 모달 열림
      const contentId = fanfic?.id || shareId || 'unknown';
      trackContentShareClick(contentId);
      
      console.log('[SafeShareModal] Modal opened, fanfic:', fanfic ? 'exists' : 'null', 'shareId:', shareId);
      
      let step2Completed = false;
      let pollIntervalId: NodeJS.Timeout;
      let isMounted = true;
      
      const step1Timer = setTimeout(async () => {
        if (!isMounted) return;
        setCurrentStep(2);
        console.log('[SafeShareModal] Step 2 started');
        
        const tryCreateShare = async (): Promise<string | null> => {
          const currentFanfic = fanficRef.current;
          console.log('[SafeShareModal] tryCreateShare - fanfic:', currentFanfic ? 'exists' : 'null');
          
          // V562: fanfic 우선, 없으면 onConfirmShare fallback
          if (currentFanfic) {
            try {
              console.log('[SafeShareModal] Creating share from fanfic');
              return await createShareFromFanfic(currentFanfic);
            } catch (error) {
              console.error('[SafeShareModal] Share creation failed:', error);
              return null;
            }
          } else if (onConfirmShareRef.current) {
            try {
              console.log('[SafeShareModal] Using onConfirmShare callback');
              return await onConfirmShareRef.current();
            } catch (error) {
              console.error('[SafeShareModal] onConfirmShare failed:', error);
              return null;
            }
          }
          
          console.log('[SafeShareModal] No fanfic and no callback - waiting...');
          return null;
        };
        
        const completeStep2 = (newShareId: string) => {
          if (!step2Completed && isMounted) {
            step2Completed = true;
            if (pollIntervalId) clearInterval(pollIntervalId);
            setCurrentShareId(newShareId);
            setCurrentStep(3);
            console.log('[SafeShareModal] Step 3 reached with shareId:', newShareId);
          }
        };
        
        const handleError = () => {
          if (!step2Completed && isMounted) {
            step2Completed = true;
            if (pollIntervalId) clearInterval(pollIntervalId);
            setShareError(true);
            console.log('[SafeShareModal] Share creation failed, showing error');
          }
        };
        
        const newShareId = await tryCreateShare();
        
        if (newShareId) {
          completeStep2(newShareId);
        } else if (shareId) {
          completeStep2(shareId);
        } else if (!step2Completed) {
          console.log('[SafeShareModal] No shareId yet, polling every 300ms (max 10s)...');
          let pollCount = 0;
          const maxPolls = 33;
          
          pollIntervalId = setInterval(async () => {
            if (!isMounted) {
              clearInterval(pollIntervalId);
              return;
            }
            pollCount++;
            console.log(`[SafeShareModal] Poll attempt ${pollCount}/${maxPolls}`);
            
            if (step2Completed) {
              clearInterval(pollIntervalId);
              return;
            }
            
            if (pollCount >= maxPolls) {
              clearInterval(pollIntervalId);
              handleError();
              return;
            }
            
            const polledShareId = await tryCreateShare();
            if (polledShareId) {
              completeStep2(polledShareId);
              clearInterval(pollIntervalId);
            }
          }, 300);
        }
      }, 1200);

      return () => {
        isMounted = false;
        clearTimeout(step1Timer);
        if (pollIntervalId) clearInterval(pollIntervalId);
      };
    }
  }, [isOpen, shareId, createShareFromFanfic]);

  // shareId 생성 시 자동으로 Step 4로 전환 (미리보기는 옵션)
  useEffect(() => {
    if (currentShareId && currentStep === 3) {
      setCurrentStep(4);
    }
  }, [currentShareId, currentStep]);

  const handleOpenPreview = useCallback(() => {
    const t0 = Date.now();
    const storyId = fanfic?.id || 'unknown';
    console.log(`[SHARE_PREVIEW][CLICK] t=${t0} storyId=${storyId} shareId=${currentShareId || 'none'}`);

    if (currentShareId) {
      const url = `/share/${currentShareId}?from=previewModal&t=${t0}`;
      console.log(`[SHARE_PREVIEW][NAVIGATE] to=${url} dt=${Date.now() - t0}ms mode=direct`);
      onClose();
      navigate(url);
      setPreviewOpened(true);
      return;
    }

    if (fanfic) {
      try {
        const pendingData = {
          title: fanfic.scenarioFields?.title || fanfic.title,
          characters: fanfic.characters,
          genre: fanfic.genre || 'romance',
          turns: fanfic.turns,
          sceneCount: fanfic.sceneCount || 1,
          totalTurns: fanfic.totalTurns || fanfic.turns.length,
          scenarioFields: fanfic.scenarioFields,
        };
        sessionStorage.setItem('pending_share_fanfic', JSON.stringify(pendingData));
        console.log(`[SHARE_PREVIEW][PENDING_STORE] chars=${fanfic.characters?.length || 0} turns=${fanfic.turns?.length || 0}`);
      } catch (e) {
        console.warn('[SHARE_PREVIEW][PENDING_STORE_ERR]', e);
      }

      const url = `/share/pending?storyId=${encodeURIComponent(storyId)}&from=previewModal&t=${t0}`;
      console.log(`[SHARE_PREVIEW][NAVIGATE] to=${url} dt=${Date.now() - t0}ms mode=pending`);
      onClose();
      navigate(url);
      setPreviewOpened(true);
    }
  }, [currentShareId, fanfic, navigate, onClose]);

  // V563: 통합 버튼 방식 - 체크박스 없이 버튼 활성화
  const canCopy = currentStep === 4 && currentShareId;

  const handleCopyLink = useCallback(async () => {
    if (!canCopy) return;
    
    try {
      // 🚀 GA4: Viral tracking - ref (referrer) + utm_source 추가
      const visitorId = localStorage.getItem('summon_visitor_id') || '';
      const baseUrl = `${window.location.origin}/share/${currentShareId}`;
      const fullUrl = `${baseUrl}?ref=${encodeURIComponent(visitorId)}&utm_source=link_copy`;
      
      await navigator.clipboard.writeText(fullUrl);
      
      // 🚀 GA4: share_link_copy 추적
      trackShareLinkCopy(currentShareId || '', fullUrl);
      
      // 🚀 GA4: story_complete_save 추적 (fanfic 정보 사용)
      if (fanfic) {
        const totalWordCount = fanfic.turns?.reduce((sum, turn) => {
          const content = turn.content || turn.rawContent || '';
          return sum + content.split(/\s+/).filter((w: string) => w.length > 0).length;
        }, 0) || 0;
        const totalScenes = fanfic.sceneCount || 1;
        trackStoryComplete(currentShareId || fanfic.id, totalWordCount, totalScenes);
      }
      
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
      
      toast({
        title: t('copy_success'),
        description: t('copy_success_desc'),
        duration: 3000,
      });

      // V563: 통합 버튼 방식 - 클릭 시 동의한 것으로 처리
      await fetch('/api/share/log-share-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shareId: currentShareId,
          action: 'copy_link',
          consentTimestamp: new Date().toISOString(),
          anonymizationConfirmed: true,
          responsibilityConfirmed: true,
        })
      }).catch(console.error);

      setTimeout(() => onClose(), 1500);

    } catch (error) {
      console.error('Failed to copy:', error);
      toast({
        title: t('error_title'),
        description: t('error_desc'),
        variant: "destructive",
      });
    }
  }, [canCopy, currentShareId, toast, t, onClose]);

  const getStepStatus = (step: MainStep): 'processing' | 'done' | 'waiting' | 'active' => {
    if (step < currentStep) return 'done';
    if (step === currentStep) {
      if (step === 1 || step === 2) return 'processing';
      return 'active';
    }
    return 'waiting';
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent 
        className="max-w-md bg-purple-50 border border-purple-200 text-gray-900 max-h-[90vh] overflow-hidden flex flex-col p-0"
        aria-describedby={undefined}
      >
        <VisuallyHidden>
          <DialogTitle>Safe Share</DialogTitle>
          <DialogDescription>Share your content safely with anonymization</DialogDescription>
        </VisuallyHidden>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Main Title */}
          <h2 className="text-lg font-bold text-center text-purple-900 italic">
            {t('title')}
          </h2>
          
          {/* Subtitle Description */}
          <p className="text-sm text-purple-700 text-center whitespace-pre-line leading-relaxed">
            {t('description')}
          </p>

          {/* Combined Step: Character Anonymization (Step 1 + Step 2 merged) */}
          {shareError ? (
            <div className="space-y-2 p-3 bg-red-50 rounded-lg border border-red-200">
              <div className="flex items-center gap-2 text-red-700">
                <AlertTriangle className="w-5 h-5" />
                <span className="font-medium">
                  {t('error_title')}
                </span>
              </div>
              <p className="text-sm text-red-600">
                {t('error_desc')}
              </p>
              <Button
                onClick={onClose}
                variant="outline"
                className="w-full mt-2 border-red-300 text-red-700 hover:bg-red-100"
              >
                {t('btn_close')}
              </Button>
            </div>
          ) : currentStep >= 3 ? (
            /* Done state: no box, just purple text */
            <div className="text-center py-2 text-purple-600 font-medium">
              {t('status_complete')}
            </div>
          ) : (
            /* Processing state: box with purple background */
            <div className="py-3 px-4 bg-purple-600 text-white rounded-lg flex items-center justify-center gap-2 text-sm font-medium">
              <Loader2 className="w-4 h-4 animate-spin" />
              {t('status_processing')}
            </div>
          )}

          {/* Step 3: Preview Button - always enabled when fanfic exists */}
          <Button
            onClick={handleOpenPreview}
            disabled={!currentShareId && !fanfic}
            className="w-full py-4 font-medium text-base transition-all bg-purple-600 hover:bg-purple-700 text-white disabled:bg-purple-300 disabled:text-white disabled:cursor-not-allowed"
            data-testid="button-preview"
          >
            {t('btn_preview')}
          </Button>

          {/* V563: 통합 동의 문구 & 버튼 */}
          <div className={`space-y-3 pt-2 transition-opacity ${!currentShareId ? 'opacity-50' : 'opacity-100'}`}>
            {/* 통합 동의 안내 문구 */}
            <p className={`text-xs text-center leading-relaxed px-2 ${!currentShareId ? 'text-purple-400' : 'text-purple-600'}`}>
              {t('consent_msg')}
            </p>

            <Button
              onClick={handleCopyLink}
              disabled={!canCopy || isCopied}
              className={`w-full py-4 font-medium text-base transition-all ${
                isCopied 
                  ? 'bg-emerald-600 hover:bg-emerald-600 text-white'
                  : canCopy
                    ? 'bg-purple-600 hover:bg-purple-700 text-white'
                    : 'bg-purple-300 text-white cursor-not-allowed'
              }`}
              data-testid="button-copy-share-link"
            >
              {isCopied ? (
                <>
                  <Check className="w-5 h-5 mr-2" />
                  {t('copy_success')}
                </>
              ) : (
                <>
                  <Copy className="w-5 h-5 mr-2" />
                  {t('btn_copy_agree')}
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface StepRowProps {
  status: 'processing' | 'done' | 'waiting' | 'active';
  title: string;
  subtitle: string;
  processingText: string;
  doneText: string;
}

function StepRow({ status, title, subtitle, processingText, doneText }: StepRowProps) {
  return (
    <div className="space-y-1">
      <h3 className="font-bold text-base text-white">{title}</h3>
      <p className="text-sm text-slate-400">{subtitle}</p>
      
      {status === 'processing' && (
        <div className="mt-2 py-3 px-4 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg flex items-center justify-center gap-2 text-sm font-medium">
          <Loader2 className="w-4 h-4 animate-spin" />
          {processingText}
        </div>
      )}
      
      {status === 'done' && (
        <div className="mt-2 py-3 px-4 bg-slate-700 text-slate-300 rounded-lg text-center text-sm font-medium">
          {doneText}
        </div>
      )}
      
      {status === 'waiting' && (
        <div className="mt-2 py-3 text-center text-slate-500 text-sm">
          {processingText.replace('...', '')}
        </div>
      )}
    </div>
  );
}
