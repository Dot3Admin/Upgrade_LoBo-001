import { useState } from 'react';
import { Shield, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface LegalShieldBadgeProps {
  variant?: 'header' | 'card' | 'compact';
  isActive?: boolean;
  className?: string;
}

export function LegalShieldBadge({ 
  variant = 'header', 
  isActive = true,
  className 
}: LegalShieldBadgeProps) {
  const { t, i18n } = useTranslation(['callnask', 'common']);
  const [showInfoDialog, setShowInfoDialog] = useState(false);
  
  const isKorean = i18n.language?.startsWith('ko');
  
  const badgeText = isKorean 
    ? (isActive ? '법적 보호 활성화' : '법적 보호')
    : (isActive ? 'Legal Shield: Active' : 'Legal Shield');
  
  const compactText = isKorean ? '보호됨' : 'Protected';

  const baseStyles = "cursor-pointer transition-all duration-300 flex items-center gap-1.5 font-semibold";
  
  const variantStyles = {
    header: cn(
      baseStyles,
      "px-3 py-1.5 rounded-full text-xs",
      isActive 
        ? "bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 text-emerald-400 border border-emerald-500/40 shadow-[0_0_12px_rgba(16,185,129,0.3)] hover:shadow-[0_0_20px_rgba(16,185,129,0.5)]"
        : "bg-slate-700/50 text-slate-400 border border-slate-600/50"
    ),
    card: cn(
      baseStyles,
      "px-2 py-1 rounded-md text-[10px]",
      isActive
        ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
        : "bg-slate-700/30 text-slate-500 border border-slate-600/30"
    ),
    compact: cn(
      baseStyles,
      "px-1.5 py-0.5 rounded text-[9px]",
      isActive
        ? "bg-emerald-500/20 text-emerald-400"
        : "bg-slate-700/30 text-slate-500"
    )
  };

  const iconSize = variant === 'header' ? 14 : variant === 'card' ? 12 : 10;

  return (
    <>
      <button
        onClick={() => setShowInfoDialog(true)}
        className={cn(variantStyles[variant], className)}
        data-testid="badge-legal-shield"
        aria-label={badgeText}
      >
        {isActive ? (
          <ShieldCheck size={iconSize} className="animate-pulse" />
        ) : (
          <Shield size={iconSize} />
        )}
        <span>{variant === 'compact' ? compactText : badgeText}</span>
      </button>

      <Dialog open={showInfoDialog} onOpenChange={setShowInfoDialog}>
        <DialogContent className="bg-slate-900 border-emerald-500/30 max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
              {isKorean ? '익명화 보호 시스템' : 'Anonymization Protection System'}
            </DialogTitle>
            <DialogDescription className="text-slate-300 pt-4 space-y-3">
              <p>
                {isKorean 
                  ? '귀하의 인물 설정은 익명화 엔진을 통해 보호받고 있습니다.'
                  : 'Your character settings are protected through our anonymization engine.'}
              </p>
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3 text-sm">
                <p className="font-medium text-emerald-400 mb-2">
                  {isKorean ? '작동 방식:' : 'How it works:'}
                </p>
                <ul className="space-y-1 text-slate-400 text-xs">
                  <li>• {isKorean 
                    ? '실제 인물 이름 → 메타데이터 템플릿으로 자동 변환' 
                    : 'Real names → Automatic metadata template conversion'}
                  </li>
                  <li>• {isKorean 
                    ? '원본 이름은 서버에 안전하게 보관' 
                    : 'Original names stored securely on server'}
                  </li>
                  <li>• {isKorean 
                    ? '공유 URL에는 익명화된 템플릿만 포함' 
                    : 'Shared URLs contain only anonymized templates'}
                  </li>
                  <li>• {isKorean 
                    ? '독자가 원하는 이름으로 개인화 가능' 
                    : 'Readers can personalize with their preferred names'}
                  </li>
                </ul>
              </div>
              <p className="text-xs text-slate-500">
                {isKorean 
                  ? '이 시스템은 창작물의 법적 안전성을 높이고, 실존 인물 관련 저작권 이슈를 예방합니다.'
                  : 'This system enhances legal safety of your creative works and prevents copyright issues related to real people.'}
              </p>
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </>
  );
}
