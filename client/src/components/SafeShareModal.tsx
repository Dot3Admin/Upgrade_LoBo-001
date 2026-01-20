import { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, ShieldCheck, Eye, Copy, ExternalLink, Check, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import type { CharacterMetadata } from '@shared/schema';

interface SafeShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmShare: () => Promise<string | null>;
  characters: CharacterMetadata[];
  shareId?: string | null;
  previewUrl?: string;
}

interface CharacterMapping {
  original: string;
  anonymized: string;
  metadata: string;
}

export function SafeShareModal({
  isOpen,
  onClose,
  onConfirmShare,
  characters,
  shareId,
  previewUrl
}: SafeShareModalProps) {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const isKorean = i18n.language?.startsWith('ko');
  
  const [checkedAnonymization, setCheckedAnonymization] = useState(false);
  const [checkedResponsibility, setCheckedResponsibility] = useState(false);
  const [hasPreviewedOnce, setHasPreviewedOnce] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [currentShareId, setCurrentShareId] = useState<string | null>(shareId || null);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    if (shareId) {
      setCurrentShareId(shareId);
    }
  }, [shareId]);

  useEffect(() => {
    if (!isOpen) {
      setCheckedAnonymization(false);
      setCheckedResponsibility(false);
      setHasPreviewedOnce(false);
      setShowPreview(false);
    }
  }, [isOpen]);

  const formatMetadataLabel = useCallback((char: CharacterMetadata): string => {
    const parts: string[] = [];
    
    if (char.ageGroup) {
      const ageLabels: Record<string, Record<string, string>> = {
        ko: { teen: '10대', twenties: '20대', thirties: '30대', forties: '40대', fifties: '50대 이상' },
        en: { teen: 'Teen', twenties: '20s', thirties: '30s', forties: '40s', fifties: '50s+' }
      };
      const lang = isKorean ? 'ko' : 'en';
      parts.push(ageLabels[lang][char.ageGroup] || char.ageGroup);
    }
    
    if (char.gender) {
      const genderLabels: Record<string, Record<string, string>> = {
        ko: { male: '남성', female: '여성', other: '기타' },
        en: { male: 'Male', female: 'Female', other: 'Other' }
      };
      const lang = isKorean ? 'ko' : 'en';
      parts.push(genderLabels[lang][char.gender] || char.gender);
    }
    
    if (char.occupation) {
      parts.push(char.occupation.toUpperCase());
    }
    
    return parts.join(' ');
  }, [isKorean]);

  const characterMappings: CharacterMapping[] = characters.map((char, idx) => ({
    original: char.displayName || char.originalName || `CHAR_${idx + 1}`,
    anonymized: char.charKey || `{{CHAR_${idx + 1}}}`,
    metadata: formatMetadataLabel(char)
  }));

  const canCopyLink = checkedAnonymization && checkedResponsibility && hasPreviewedOnce && currentShareId;

  const handlePreview = useCallback(() => {
    setHasPreviewedOnce(true);
    setShowPreview(true);
  }, []);

  const handleConfirmShare = useCallback(async () => {
    if (!canCopyLink) return;
    
    setIsSharing(true);
    try {
      const fullUrl = `${window.location.origin}/share/${currentShareId}`;
      await navigator.clipboard.writeText(fullUrl);
      
      toast({
        title: isKorean ? "복사 완료!" : "Copied!",
        description: isKorean 
          ? "이제 어디든 안심하고 공유하세요." 
          : "You can now safely share anywhere.",
        duration: 3000,
      });

      await fetch('/api/share/log-share-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shareId: currentShareId,
          action: 'copy_link',
          consentTimestamp: new Date().toISOString(),
          anonymizationConfirmed: checkedAnonymization,
          responsibilityConfirmed: checkedResponsibility,
        })
      }).catch(console.error);

      onClose();
    } catch (error) {
      console.error('Copy failed:', error);
      toast({
        title: isKorean ? "복사 실패" : "Copy failed",
        description: isKorean ? "다시 시도해주세요." : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSharing(false);
    }
  }, [canCopyLink, currentShareId, checkedAnonymization, checkedResponsibility, toast, isKorean, onClose]);

  const handleCreateAndShare = useCallback(async () => {
    if (!currentShareId) {
      setIsSharing(true);
      try {
        const newShareId = await onConfirmShare();
        if (newShareId) {
          setCurrentShareId(newShareId);
        }
      } finally {
        setIsSharing(false);
      }
    }
  }, [currentShareId, onConfirmShare]);

  useEffect(() => {
    if (isOpen && !currentShareId) {
      handleCreateAndShare();
    }
  }, [isOpen, currentShareId, handleCreateAndShare]);

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-md bg-slate-900 border-purple-500/30 text-white max-h-[90vh] overflow-y-auto">
          <DialogHeader className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6 text-white" />
              </div>
              <DialogTitle className="text-lg font-bold text-white leading-tight">
                {t('callnask:safeShare.title', "창작자 보호를 위한 '안전 템플릿' 변환 완료")}
              </DialogTitle>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              {t('callnask:safeShare.subtitle', "당신의 창작물은 이제 법적으로 보호받는 안전한 템플릿 상태입니다. 지정한 키워드가 기술적으로 마스킹되었습니다.")}
            </p>
          </DialogHeader>

          <div className="space-y-4 mt-4">
            {characterMappings.length > 0 && (
              <div className="bg-slate-800/50 rounded-lg p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-medium text-purple-300">
                  <Shield className="w-4 h-4" />
                  {t('callnask:safeShare.protectedCharacters', "보호 대상 캐릭터")}
                </div>
                <div className="space-y-2">
                  {characterMappings.map((mapping, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.1 }}
                      className="flex items-center gap-2 text-sm"
                    >
                      <span className="px-2 py-1 bg-rose-500/20 text-rose-300 rounded-md font-medium border border-rose-500/30">
                        {`{{${mapping.original}}}`}
                      </span>
                      <span className="text-slate-500">→</span>
                      <span className="px-2 py-1 bg-emerald-500/20 text-emerald-300 rounded-md font-medium border border-emerald-500/30">
                        {mapping.metadata || mapping.anonymized}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            <Button
              onClick={handlePreview}
              variant="outline"
              disabled={!currentShareId || isSharing}
              className={`w-full py-6 border-2 transition-all ${
                hasPreviewedOnce 
                  ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300' 
                  : !currentShareId || isSharing
                    ? 'border-slate-600 bg-slate-800 text-slate-500 cursor-not-allowed'
                    : 'border-purple-500/50 bg-purple-500/10 text-purple-300 hover:bg-purple-500/20'
              }`}
              data-testid="button-preview-anonymized"
            >
              {!currentShareId || isSharing ? (
                <>
                  <div className="w-4 h-4 border-2 border-slate-400/30 border-t-slate-400 rounded-full animate-spin mr-2" />
                  {isKorean ? "공유 링크 생성 중..." : "Creating share link..."}
                </>
              ) : (
                <>
                  <Eye className="w-5 h-5 mr-2" />
                  {hasPreviewedOnce 
                    ? (isKorean ? "✓ 미리보기 확인 완료" : "✓ Preview Confirmed")
                    : t('callnask:safeShare.previewButton', "익명화된 공유 페이지 미리보기")}
                </>
              )}
            </Button>

            <div className="space-y-3 bg-slate-800/30 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <Checkbox
                  id="check-anonymization"
                  checked={checkedAnonymization}
                  onCheckedChange={(checked) => setCheckedAnonymization(!!checked)}
                  className="mt-0.5 border-purple-500 data-[state=checked]:bg-purple-500"
                  data-testid="checkbox-anonymization"
                />
                <label htmlFor="check-anonymization" className="text-sm text-slate-300 leading-relaxed cursor-pointer">
                  <span className="text-purple-400 font-medium">[{t('callnask:safeShare.required', "필수")}]</span>{' '}
                  {t('callnask:safeShare.checkAnonymization', "익명화된 페이지를 확인했으며, 설정한 이름 외에 식별 정보가 없음을 확인합니다.")}
                </label>
              </div>

              <div className="flex items-start gap-3">
                <Checkbox
                  id="check-responsibility"
                  checked={checkedResponsibility}
                  onCheckedChange={(checked) => setCheckedResponsibility(!!checked)}
                  className="mt-0.5 border-purple-500 data-[state=checked]:bg-purple-500"
                  data-testid="checkbox-responsibility"
                />
                <label htmlFor="check-responsibility" className="text-sm text-slate-300 leading-relaxed cursor-pointer">
                  <span className="text-purple-400 font-medium">[{t('callnask:safeShare.required', "필수")}]</span>{' '}
                  {t('callnask:safeShare.checkResponsibility', "배포 책임은 본인에게 있으며, myDelu는 안전 창작 도구만을 제공함을 인지합니다.")}
                </label>
              </div>
            </div>

            <Button
              onClick={handleConfirmShare}
              disabled={!canCopyLink || isSharing}
              className={`w-full py-6 text-base font-bold transition-all ${
                canCopyLink
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-lg shadow-purple-500/25'
                  : 'bg-slate-700 text-slate-400 cursor-not-allowed'
              }`}
              data-testid="button-copy-share-link"
            >
              {isSharing ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {isKorean ? "처리 중..." : "Processing..."}
                </div>
              ) : (
                <>
                  <Copy className="w-5 h-5 mr-2" />
                  {t('callnask:safeShare.copyLink', "링크를 복사하고 붙여넣는 방법")}
                </>
              )}
            </Button>

            {!canCopyLink && (
              <div className="flex items-start gap-2 text-xs text-amber-400/80">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>
                  {!hasPreviewedOnce 
                    ? t('callnask:safeShare.needPreview', "미리보기를 먼저 확인해주세요.")
                    : t('callnask:safeShare.needCheckboxes', "필수 항목에 모두 동의해주세요.")}
                </span>
              </div>
            )}

            <div className="pt-3 border-t border-slate-700/50">
              <p className="text-[10px] text-slate-500 leading-relaxed">
                {t('callnask:safeShare.disclaimer', "본 서비스는 기술적 보호 도구를 제공하며, 이용약관 제12조에 의거하여 배포 책임은 작성자에게 귀속됩니다.")}
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-2xl max-h-[80vh] bg-slate-900 border-purple-500/30 text-white p-0 overflow-hidden">
          <div className="p-4 border-b border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Eye className="w-5 h-5 text-purple-400" />
              <span className="font-medium">{t('callnask:safeShare.previewTitle', "익명화된 공유 페이지 미리보기")}</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowPreview(false)}
              className="text-slate-400 hover:text-white"
            >
              {isKorean ? "닫기" : "Close"}
            </Button>
          </div>
          <div className="h-[60vh] bg-slate-950">
            {currentShareId ? (
              <iframe
                src={`/share/${currentShareId}?preview=true`}
                className="w-full h-full border-0"
                title="Share Preview"
              />
            ) : (
              <div className="flex items-center justify-center h-full text-slate-500">
                {isKorean ? "미리보기를 불러오는 중..." : "Loading preview..."}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
