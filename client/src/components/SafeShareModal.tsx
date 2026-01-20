import { useState, useCallback, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, ShieldCheck, Eye, Copy, Check, AlertTriangle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import type { CharacterMetadata } from '@shared/schema';

const TRANSLATIONS: Record<string, {
  title: string;
  desc: string;
  check1: string;
  check2: string;
  preview: string;
  copy: string;
  disclaimer: string;
}> = {
  en: {
    title: "Safe Template Conversion for Creator Protection",
    desc: "Key identifiers have been masked for narrative safety.",
    check1: "[Required] I have verified the masked page and confirm no identifying info remains.",
    check2: "[Required] I acknowledge that distribution responsibility lies with the author.",
    preview: "Preview Masked Share Page",
    copy: "Copy Share Link",
    disclaimer: "myDelu provides technical tools; distribution liability belongs to the author (Terms Art. 12)."
  },
  ko: {
    title: "창작자 보호를 위한 '안전 템플릿' 변환 완료",
    desc: "지정한 식별 키워드를 기술적으로 마스킹하여 서사적 안전성을 확보했습니다.",
    check1: "[필수] 익명화된 페이지를 최종 확인하였으며, 식별 정보가 포함되지 않았음을 확인합니다.",
    check2: "[필수] 콘텐츠 배포 책임은 본인에게 있으며, myDelu는 기술 도구만을 제공함을 인지합니다.",
    preview: "익명화된 공유 페이지 미리보기",
    copy: "URL 링크 복사하기",
    disclaimer: "본 서비스는 기술적 보호 도구를 제공하며, 배포 책임은 작성자에게 귀속됩니다."
  },
  ja: {
    title: "創作者保護のための「安全テンプレート」変換完了",
    desc: "識別キーワードを技術的にマスキングし、叙述的な安全性を確保しました。",
    check1: "[必須] 匿名化されたページを確認し、識別情報が含まれていないことを確認します。",
    check2: "[必須] コンテンツ配布の責任は本人にあり、myDeluは技術ツールのみを提供することを承諾します。",
    preview: "匿名化された共有ページのプレビュー",
    copy: "共有リンクをコピー",
    disclaimer: "本サービスは技術的保護ツールを提供し、配布の責任は作者に帰属します。"
  },
  zh: {
    title: '为保护创作者而完成的「安全模板」转换',
    desc: "已对指定标识符进行技术掩码，以确保叙事安全。",
    check1: "[必选] 我已确认匿名化页面，并确保不包含任何身份识别信息。",
    check2: "[必选] 我了解分发责任由作者承担，myDelu 仅提供技术工具。",
    preview: "预览匿名化共享页面",
    copy: "复制共享链接",
    disclaimer: "本服务提供技术保护工具，分发责任归属于创作者。"
  },
  es: {
    title: "Conversión de plantilla segura para la protección del creador",
    desc: "Los identificadores clave han sido enmascarados para la seguridad narrativa.",
    check1: "[Obligatorio] He verificado la página y confirmo que no hay información identificable.",
    check2: "[Obligatorio] Acepto que la responsabilidad de distribución recae en el autor.",
    preview: "Vista previa de página compartida",
    copy: "Copiar enlace",
    disclaimer: "myDelu proporciona herramientas técnicas; la responsabilidad es del autor."
  },
  pt: {
    title: "Conversão de modelo seguro para proteção do criador",
    desc: "Identificadores foram mascarados para segurança narrativa.",
    check1: "[Obrigatório] Verifiquei a página e confirmo que não há informações identificáveis.",
    check2: "[Obrigatório] Reconheço que a responsabilidade de distribuição é do autor.",
    preview: "Prévia da página compartilhada",
    copy: "Copiar link de compartilhamento",
    disclaimer: "O myDelu fornece ferramentas técnicas; a responsabilidade é do autor."
  },
  tl: {
    title: "Safe Template para sa Proteksyon ng Creator",
    desc: "Ang mga identifier ay na-mask para sa kaligtasan ng kwento.",
    check1: "[Required] Na-verify ko ang page at kumpirmadong walang identifying info.",
    check2: "[Required] Kinikilala ko na ang responsibilidad sa pamamahagi ay nasa may-akda.",
    preview: "I-preview ang Masked Page",
    copy: "Kopyahin ang Share Link",
    disclaimer: "Nagbibigay ang myDelu ng technical tools; responsibilidad ng may-akda ang pamamahagi."
  },
  th: {
    title: "การแปลงเทมเพลตที่ปลอดภัยเพื่อการปกป้องผู้สร้าง",
    desc: "ข้อมูลระบุตัวตนถูกปิดบังเพื่อความปลอดภัยของเนื้อหา",
    check1: "[จำเป็น] ฉันได้ตรวจสอบหน้าเว็บแล้วและยืนยันว่าไม่มีข้อมูลระบุตัวตน",
    check2: "[จำเป็น] ฉันยอมรับว่าความรับผิดชอบในการเผยแพร่อยู่ที่ผู้เขียน",
    preview: "ดูตัวอย่างหน้าแชร์ที่ปิดบังข้อมูล",
    copy: "คัดลอกลิงก์แชร์",
    disclaimer: "myDelu ให้บริการเครื่องมือทางเทคนิค ความรับผิดชอบอยู่ที่ผู้สร้าง"
  },
  hi: {
    title: "निर्माता सुरक्षा के लिए सुरक्षित टेम्पलेट रूपांतरण",
    desc: "सुरक्षा के लिए पहचानकर्ताओं को मास्क किया गया है।",
    check1: "[अनिवार्य] मैंने पेज की पुष्टि कर ली है कि कोई पहचान योग्य जानकारी नहीं है।",
    check2: "[अनिवार्य] मैं स्वीकार करता हूँ कि वितरण की जिम्मेदारी लेखक की है।",
    preview: "शेयर पेज का पूर्वावलोकन करें",
    copy: "शेयर लिंक कॉपी करें",
    disclaimer: "myDelu तकनीकी उपकरण प्रदान करता है; वितरण जिम्मेदारी लेखक की है।"
  },
  ru: {
    title: "Безопасный шаблон для защиты автора",
    desc: "Ключевые идентификаторы скрыты для безопасности повествования.",
    check1: "[Обязательно] Я проверил страницу и подтверждаю отсутствие личных данных.",
    check2: "[Обязательно] Я признаю, что ответственность за распространение несет автор.",
    preview: "Предпросмотр страницы",
    copy: "Копировать ссылку",
    disclaimer: "myDelu предоставляет инструменты; ответственность несет автор."
  }
};

function detectLanguage(): string {
  const browserLang = navigator.language?.toLowerCase() || 'en';
  const langCode = browserLang.split('-')[0];
  return TRANSLATIONS[langCode] ? langCode : 'en';
}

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

type ShareStep = 'idle' | 'previewed' | 'consented' | 'ready';

export function SafeShareModal({
  isOpen,
  onClose,
  onConfirmShare,
  characters,
  shareId,
  previewUrl
}: SafeShareModalProps) {
  const { toast } = useToast();
  const lang = useMemo(() => detectLanguage(), []);
  const t = TRANSLATIONS[lang];
  
  const [step, setStep] = useState<ShareStep>('idle');
  const [checkedAnonymization, setCheckedAnonymization] = useState(false);
  const [checkedResponsibility, setCheckedResponsibility] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [currentShareId, setCurrentShareId] = useState<string | null>(shareId || null);
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (shareId) {
      setCurrentShareId(shareId);
    }
  }, [shareId]);

  useEffect(() => {
    if (!isOpen) {
      setStep('idle');
      setCheckedAnonymization(false);
      setCheckedResponsibility(false);
      setIsCopied(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (checkedAnonymization && checkedResponsibility && step === 'previewed') {
      setStep('consented');
    } else if (step === 'consented' && (!checkedAnonymization || !checkedResponsibility)) {
      setStep('previewed');
    }
  }, [checkedAnonymization, checkedResponsibility, step]);

  useEffect(() => {
    if (step === 'consented' && currentShareId) {
      setStep('ready');
    }
  }, [step, currentShareId]);

  const formatMetadataLabel = useCallback((char: CharacterMetadata): string => {
    const parts: string[] = [];
    
    if (char.ageGroup) {
      const ageLabels: Record<string, Record<string, string>> = {
        ko: { teen: '10대', twenties: '20대', thirties: '30대', forties: '40대', fifties: '50대 이상', '10대': '10대', '20대': '20대', '30대': '30대', '40대': '40대', '50대': '50대 이상' },
        en: { teen: 'Teen', twenties: '20s', thirties: '30s', forties: '40s', fifties: '50s+', '10대': 'Teen', '20대': '20s', '30대': '30s', '40대': '40s', '50대': '50s+' }
      };
      const langKey = lang === 'ko' ? 'ko' : 'en';
      parts.push(ageLabels[langKey][char.ageGroup] || char.ageGroup);
    }
    
    if (char.gender) {
      const genderLabels: Record<string, Record<string, string>> = {
        ko: { male: '남성', female: '여성', other: '기타' },
        en: { male: 'Male', female: 'Female', other: 'Other' }
      };
      const langKey = lang === 'ko' ? 'ko' : 'en';
      parts.push(genderLabels[langKey][char.gender] || char.gender);
    }
    
    if (char.occupation) {
      parts.push(char.occupation.toUpperCase());
    }
    
    return parts.join(' ');
  }, [lang]);

  const characterMappings: CharacterMapping[] = characters.map((char, idx) => ({
    original: char.displayName || char.originalName || `CHAR_${idx + 1}`,
    anonymized: char.charKey || `{{CHAR_${idx + 1}}}`,
    metadata: formatMetadataLabel(char)
  }));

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

  const handlePreview = useCallback(() => {
    if (!currentShareId || isSharing) return;
    const url = previewUrl || `/share/${currentShareId}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    setStep('previewed');
  }, [currentShareId, isSharing, previewUrl]);

  const handleCopyLink = useCallback(async () => {
    if (step !== 'ready' || !currentShareId) return;
    
    try {
      const fullUrl = `${window.location.origin}/share/${currentShareId}`;
      await navigator.clipboard.writeText(fullUrl);
      
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
      
      toast({
        title: lang === 'ko' ? "복사 완료!" : "Copied!",
        description: lang === 'ko' 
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

      setTimeout(() => onClose(), 1500);
    } catch (error) {
      console.error('Copy failed:', error);
      toast({
        title: lang === 'ko' ? "복사 실패" : "Copy failed",
        description: lang === 'ko' ? "다시 시도해주세요." : "Please try again.",
        variant: "destructive",
      });
    }
  }, [step, currentShareId, checkedAnonymization, checkedResponsibility, toast, lang, onClose]);

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-md bg-gradient-to-b from-slate-900 via-slate-900 to-purple-950/30 border border-purple-500/40 text-white max-h-[90vh] overflow-hidden shadow-[0_0_40px_rgba(147,51,234,0.15)] flex flex-col">
          <DialogHeader className="space-y-3 flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center shadow-[0_0_20px_rgba(147,51,234,0.5)]">
                <ShieldCheck className="w-6 h-6 text-white" />
              </div>
              <DialogTitle className="text-lg font-bold text-white leading-tight">
                {t.title}
              </DialogTitle>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              {t.desc}
            </p>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto space-y-4 mt-4 pr-1">
            <AnimatePresence mode="popLayout">
              {step === 'ready' && (
                <motion.div
                  key="copy-section"
                  initial={{ opacity: 0, y: -20, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -20, scale: 0.95 }}
                  transition={{ type: "spring", stiffness: 300, damping: 25 }}
                  className="relative"
                >
                  <Button
                    onClick={handleCopyLink}
                    disabled={isCopied}
                    className={`w-full py-6 text-lg font-bold transition-all shadow-[0_0_30px_rgba(147,51,234,0.4)] ${
                      isCopied 
                        ? 'bg-emerald-600 hover:bg-emerald-600 text-white'
                        : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white'
                    }`}
                    data-testid="button-copy-share-link"
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-5 h-5 mr-2" />
                        {lang === 'ko' ? '복사됨!' : 'Copied!'}
                      </>
                    ) : (
                      <>
                        <Copy className="w-5 h-5 mr-2" />
                        {t.copy}
                      </>
                    )}
                  </Button>
                </motion.div>
              )}

              {(step === 'previewed' || step === 'consented' || step === 'ready') && (
                <motion.div
                  key="checkbox-section"
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ type: "spring", stiffness: 300, damping: 25, delay: 0.1 }}
                  className="space-y-3 bg-slate-800/50 rounded-lg p-4 border border-purple-500/20"
                >
                  <div className="flex items-start gap-3">
                    <Checkbox
                      id="check-anonymization"
                      checked={checkedAnonymization}
                      onCheckedChange={(checked) => setCheckedAnonymization(!!checked)}
                      className="mt-0.5 border-purple-500 data-[state=checked]:bg-purple-500 data-[state=checked]:border-purple-500"
                      data-testid="checkbox-anonymization"
                    />
                    <label htmlFor="check-anonymization" className="text-sm text-slate-300 leading-relaxed cursor-pointer">
                      {t.check1}
                    </label>
                  </div>

                  <div className="flex items-start gap-3">
                    <Checkbox
                      id="check-responsibility"
                      checked={checkedResponsibility}
                      onCheckedChange={(checked) => setCheckedResponsibility(!!checked)}
                      className="mt-0.5 border-purple-500 data-[state=checked]:bg-purple-500 data-[state=checked]:border-purple-500"
                      data-testid="checkbox-responsibility"
                    />
                    <label htmlFor="check-responsibility" className="text-sm text-slate-300 leading-relaxed cursor-pointer">
                      {t.check2}
                    </label>
                  </div>
                </motion.div>
              )}

              <motion.div
                key="preview-section"
                layout
                className="relative"
              >
                <Button
                  onClick={handlePreview}
                  variant="outline"
                  disabled={!currentShareId || isSharing}
                  className={`w-full py-6 border-2 transition-all ${
                    step !== 'idle'
                      ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20' 
                      : !currentShareId || isSharing
                        ? 'border-slate-600 bg-slate-800 text-slate-500 cursor-not-allowed'
                        : 'border-purple-500/50 bg-purple-500/10 text-purple-300 hover:bg-purple-500/20 shadow-[0_0_15px_rgba(147,51,234,0.2)]'
                  }`}
                  data-testid="button-preview-anonymized"
                >
                  {!currentShareId || isSharing ? (
                    <>
                      <div className="w-4 h-4 border-2 border-slate-400/30 border-t-purple-400 rounded-full animate-spin mr-2" />
                      {lang === 'ko' ? "공유 링크 생성 중..." : "Creating share link..."}
                    </>
                  ) : step !== 'idle' ? (
                    <>
                      <Check className="w-5 h-5 mr-2" />
                      {lang === 'ko' ? "✓ 미리보기 확인 완료" : "✓ Preview Confirmed"}
                    </>
                  ) : (
                    <>
                      <Eye className="w-5 h-5 mr-2" />
                      {t.preview}
                    </>
                  )}
                </Button>
              </motion.div>

              {characterMappings.length > 0 && (
                <motion.div
                  key="masking-list"
                  layout
                  className="bg-slate-800/30 rounded-lg p-4 space-y-3 border border-slate-700/50 max-h-[200px] overflow-y-auto"
                >
                  <div className="flex items-center gap-2 text-sm font-medium text-purple-300 sticky top-0 bg-slate-800/80 -mx-4 px-4 py-2 -mt-4 backdrop-blur-sm border-b border-slate-700/50">
                    <Shield className="w-4 h-4" />
                    {lang === 'ko' ? "보호 대상 캐릭터" : "Protected Characters"}
                  </div>
                  <div className="space-y-2 pt-1">
                    {characterMappings.map((mapping, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        className="flex items-center gap-2 text-sm flex-wrap"
                      >
                        <span className="px-2 py-1 bg-rose-500/20 text-rose-300 rounded-md font-medium border border-rose-500/30 text-xs">
                          {mapping.original}
                        </span>
                        <span className="text-slate-500">→</span>
                        <span className="px-2 py-1 bg-emerald-500/20 text-emerald-300 rounded-md font-medium border border-emerald-500/30 text-xs">
                          {mapping.metadata || mapping.anonymized}
                        </span>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="flex-shrink-0 pt-4 mt-2 border-t border-slate-700/50">
            <div className="flex items-start gap-2 text-xs text-slate-500">
              <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0 text-amber-500/70" />
              <span>{t.disclaimer}</span>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
