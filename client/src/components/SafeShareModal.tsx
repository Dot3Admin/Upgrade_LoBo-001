import { useState, useCallback, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, ShieldCheck, Eye, Copy, Check, AlertTriangle, Loader2, FileCheck } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import type { CharacterMetadata } from '@shared/schema';

type MainStep = 1 | 2 | 3 | 4;
type SubPhase = 
  | 'step1_processing' | 'step1_done'
  | 'step2_processing' | 'step2_done'
  | 'step3_ready' | 'step3_done'
  | 'step4_ready' | 'step4_done';

interface StepInfo {
  step: MainStep;
  title: string;
  subtitle: string;
  isProcessing: boolean;
}

const STEP_CONFIG: Record<string, Record<MainStep, { name: string; title: string; subtitle: string }>> = {
  ko: {
    1: { name: "익명화", title: "익명화 보호 적용", subtitle: "캐릭터 정보를 안전하게 마스킹합니다" },
    2: { name: "안전 템플릿", title: "안전 템플릿 변환", subtitle: "공유 링크를 생성합니다" },
    3: { name: "미리보기", title: "미리보기 확인", subtitle: "변환된 페이지를 확인해주세요" },
    4: { name: "확인 및 복사", title: "최종 확인", subtitle: "아래 항목 확인 후 공유하세요" }
  },
  en: {
    1: { name: "Anonymize", title: "Applying Anonymization", subtitle: "Safely masking character info" },
    2: { name: "Safe Template", title: "Safe Template Conversion", subtitle: "Creating share link" },
    3: { name: "Preview", title: "Preview Check", subtitle: "Please verify the converted page" },
    4: { name: "Confirm & Copy", title: "Final Confirmation", subtitle: "Confirm items below before sharing" }
  },
  ja: {
    1: { name: "匿名化", title: "匿名化保護適用", subtitle: "キャラクター情報を安全にマスキング" },
    2: { name: "安全テンプレート", title: "安全テンプレート変換", subtitle: "共有リンクを作成中" },
    3: { name: "プレビュー", title: "プレビュー確認", subtitle: "変換されたページをご確認ください" },
    4: { name: "確認・コピー", title: "最終確認", subtitle: "以下を確認後、共有してください" }
  },
  zh: {
    1: { name: "匿名化", title: "应用匿名保护", subtitle: "安全隐藏角色信息" },
    2: { name: "安全模板", title: "安全模板转换", subtitle: "正在创建共享链接" },
    3: { name: "预览", title: "预览确认", subtitle: "请确认转换后的页面" },
    4: { name: "确认复制", title: "最终确认", subtitle: "确认以下项目后分享" }
  },
  es: {
    1: { name: "Anonimizar", title: "Aplicando anonimización", subtitle: "Enmascarando información" },
    2: { name: "Plantilla", title: "Conversión de plantilla", subtitle: "Creando enlace" },
    3: { name: "Vista previa", title: "Verificar vista previa", subtitle: "Verifique la página" },
    4: { name: "Confirmar", title: "Confirmación final", subtitle: "Confirme antes de compartir" }
  },
  pt: {
    1: { name: "Anonimizar", title: "Aplicando anonimização", subtitle: "Mascarando informações" },
    2: { name: "Modelo", title: "Conversão de modelo", subtitle: "Criando link" },
    3: { name: "Prévia", title: "Verificar prévia", subtitle: "Verifique a página" },
    4: { name: "Confirmar", title: "Confirmação final", subtitle: "Confirme antes de compartilhar" }
  },
  tl: {
    1: { name: "Anonymize", title: "Inaapply ang anonymization", subtitle: "Tinatago ang impormasyon" },
    2: { name: "Template", title: "Pag-convert ng template", subtitle: "Ginagawa ang link" },
    3: { name: "Preview", title: "I-verify ang preview", subtitle: "I-check ang page" },
    4: { name: "Confirm", title: "Final na confirmation", subtitle: "I-confirm bago mag-share" }
  },
  th: {
    1: { name: "ปกปิด", title: "กำลังปกปิดข้อมูล", subtitle: "ซ่อนข้อมูลตัวละคร" },
    2: { name: "เทมเพลต", title: "แปลงเทมเพลต", subtitle: "กำลังสร้างลิงก์" },
    3: { name: "ตัวอย่าง", title: "ตรวจสอบตัวอย่าง", subtitle: "ตรวจสอบหน้าที่แปลงแล้ว" },
    4: { name: "ยืนยัน", title: "ยืนยันสุดท้าย", subtitle: "ยืนยันก่อนแชร์" }
  },
  hi: {
    1: { name: "गुमनामी", title: "गुमनामी लागू", subtitle: "जानकारी छिपाई जा रही है" },
    2: { name: "टेम्पलेट", title: "टेम्पलेट रूपांतरण", subtitle: "लिंक बनाया जा रहा है" },
    3: { name: "पूर्वावलोकन", title: "पूर्वावलोकन जांचें", subtitle: "पृष्ठ सत्यापित करें" },
    4: { name: "पुष्टि", title: "अंतिम पुष्टि", subtitle: "साझा करने से पहले पुष्टि करें" }
  },
  ru: {
    1: { name: "Анонимизация", title: "Применение анонимизации", subtitle: "Скрытие информации" },
    2: { name: "Шаблон", title: "Преобразование шаблона", subtitle: "Создание ссылки" },
    3: { name: "Предпросмотр", title: "Проверка предпросмотра", subtitle: "Проверьте страницу" },
    4: { name: "Подтверждение", title: "Финальное подтверждение", subtitle: "Подтвердите перед отправкой" }
  }
};

const LABELS: Record<string, {
  check1: string;
  check2: string;
  preview: string;
  previewConfirm: string;
  copy: string;
  copied: string;
  disclaimer: string;
  protectedChars: string;
  copyrightWarning: string;
  processing: string;
  complete: string;
}> = {
  ko: {
    check1: "[필수] 익명화된 페이지를 최종 확인하였으며, 식별 정보가 포함되지 않았음을 확인합니다.",
    check2: "[필수] 콘텐츠 배포 책임은 본인에게 있으며, myDelu는 기술 도구만을 제공함을 인지합니다.",
    preview: "익명화된 공유 페이지 미리보기",
    previewConfirm: "미리보기 확인 완료",
    copy: "URL 링크 복사하기",
    copied: "복사 완료!",
    disclaimer: "본 서비스는 기술적 보호 도구를 제공하며, 배포 책임은 작성자에게 귀속됩니다.",
    protectedChars: "보호 대상 캐릭터",
    copyrightWarning: "타인의 초상권 및 저작권을 침해하지 않도록 주의해 주세요.",
    processing: "처리 중...",
    complete: "완료"
  },
  en: {
    check1: "[Required] I have verified the masked page and confirm no identifying info remains.",
    check2: "[Required] I acknowledge that distribution responsibility lies with the author.",
    preview: "Preview Masked Share Page",
    previewConfirm: "Preview Confirmed",
    copy: "Copy Share Link",
    copied: "Copied!",
    disclaimer: "myDelu provides technical tools; distribution liability belongs to the author.",
    protectedChars: "Protected Characters",
    copyrightWarning: "Please be careful not to infringe on others' portrait rights or copyrights.",
    processing: "Processing...",
    complete: "Complete"
  },
  ja: {
    check1: "[必須] 匿名化されたページを確認し、識別情報が含まれていないことを確認します。",
    check2: "[必須] コンテンツ配布の責任は本人にあり、myDeluは技術ツールのみを提供することを承諾します。",
    preview: "匿名化された共有ページのプレビュー",
    previewConfirm: "プレビュー確認完了",
    copy: "共有リンクをコピー",
    copied: "コピー完了!",
    disclaimer: "本サービスは技術的保護ツールを提供し、配布の責任は作者に帰属します。",
    protectedChars: "保護対象キャラクター",
    copyrightWarning: "他者の肖像権や著作権を侵害しないようご注意ください。",
    processing: "処理中...",
    complete: "完了"
  },
  zh: {
    check1: "[必选] 我已确认匿名化页面，并确保不包含任何身份识别信息。",
    check2: "[必选] 我了解分发责任由作者承担，myDelu 仅提供技术工具。",
    preview: "预览匿名化共享页面",
    previewConfirm: "预览确认完成",
    copy: "复制共享链接",
    copied: "已复制!",
    disclaimer: "本服务提供技术保护工具，分发责任归属于创作者。",
    protectedChars: "受保护角色",
    copyrightWarning: "请注意不要侵犯他人的肖像权或版权。",
    processing: "处理中...",
    complete: "完成"
  },
  es: {
    check1: "[Obligatorio] He verificado la página y confirmo que no hay información identificable.",
    check2: "[Obligatorio] Acepto que la responsabilidad de distribución recae en el autor.",
    preview: "Vista previa de página compartida",
    previewConfirm: "Vista previa confirmada",
    copy: "Copiar enlace",
    copied: "¡Copiado!",
    disclaimer: "myDelu proporciona herramientas técnicas; la responsabilidad es del autor.",
    protectedChars: "Personajes protegidos",
    copyrightWarning: "Por favor, tenga cuidado de no infringir los derechos de imagen o autor de otros.",
    processing: "Procesando...",
    complete: "Completo"
  },
  pt: {
    check1: "[Obrigatório] Verifiquei a página e confirmo que não há informações identificáveis.",
    check2: "[Obrigatório] Reconheço que a responsabilidade de distribuição é do autor.",
    preview: "Prévia da página compartilhada",
    previewConfirm: "Prévia confirmada",
    copy: "Copiar link",
    copied: "Copiado!",
    disclaimer: "O myDelu fornece ferramentas técnicas; a responsabilidade é do autor.",
    protectedChars: "Personagens protegidos",
    copyrightWarning: "Por favor, tenha cuidado para não infringir os direitos de imagem ou autorais de outros.",
    processing: "Processando...",
    complete: "Completo"
  },
  tl: {
    check1: "[Required] Na-verify ko ang page at kumpirmadong walang identifying info.",
    check2: "[Required] Kinikilala ko na ang responsibilidad sa pamamahagi ay nasa may-akda.",
    preview: "I-preview ang Masked Page",
    previewConfirm: "Na-confirm na ang Preview",
    copy: "Kopyahin ang Share Link",
    copied: "Nakopya!",
    disclaimer: "Nagbibigay ang myDelu ng technical tools; responsibilidad ng may-akda ang pamamahagi.",
    protectedChars: "Mga protektadong karakter",
    copyrightWarning: "Mag-ingat na hindi lumabag sa karapatan ng iba sa larawan o copyright.",
    processing: "Pinoproseso...",
    complete: "Kumpleto"
  },
  th: {
    check1: "[จำเป็น] ฉันได้ตรวจสอบหน้าเว็บแล้วและยืนยันว่าไม่มีข้อมูลระบุตัวตน",
    check2: "[จำเป็น] ฉันยอมรับว่าความรับผิดชอบในการเผยแพร่อยู่ที่ผู้เขียน",
    preview: "ดูตัวอย่างหน้าแชร์ที่ปิดบังข้อมูล",
    previewConfirm: "ยืนยันตัวอย่างแล้ว",
    copy: "คัดลอกลิงก์แชร์",
    copied: "คัดลอกแล้ว!",
    disclaimer: "myDelu ให้บริการเครื่องมือทางเทคนิค ความรับผิดชอบอยู่ที่ผู้สร้าง",
    protectedChars: "ตัวละครที่ได้รับการปกป้อง",
    copyrightWarning: "กรุณาระวังอย่าละเมิดสิทธิ์ในภาพหรือลิขสิทธิ์ของผู้อื่น",
    processing: "กำลังประมวลผล...",
    complete: "เสร็จสมบูรณ์"
  },
  hi: {
    check1: "[अनिवार्य] मैंने पेज की पुष्टि कर ली है कि कोई पहचान योग्य जानकारी नहीं है।",
    check2: "[अनिवार्य] मैं स्वीकार करता हूँ कि वितरण की जिम्मेदारी लेखक की है।",
    preview: "शेयर पेज का पूर्वावलोकन करें",
    previewConfirm: "पूर्वावलोकन पुष्टि",
    copy: "शेयर लिंक कॉपी करें",
    copied: "कॉपी हो गया!",
    disclaimer: "myDelu तकनीकी उपकरण प्रदान करता है; वितरण जिम्मेदारी लेखक की है।",
    protectedChars: "संरक्षित पात्र",
    copyrightWarning: "कृपया दूसरों के छवि अधिकारों या कॉपीराइट का उल्लंघन न करें।",
    processing: "प्रोसेसिंग...",
    complete: "पूर्ण"
  },
  ru: {
    check1: "[Обязательно] Я проверил страницу и подтверждаю отсутствие личных данных.",
    check2: "[Обязательно] Я признаю, что ответственность за распространение несет автор.",
    preview: "Предпросмотр страницы",
    previewConfirm: "Предпросмотр подтвержден",
    copy: "Копировать ссылку",
    copied: "Скопировано!",
    disclaimer: "myDelu предоставляет инструменты; ответственность несет автор.",
    protectedChars: "Защищенные персонажи",
    copyrightWarning: "Пожалуйста, не нарушайте права на изображения или авторские права других.",
    processing: "Обработка...",
    complete: "Готово"
  }
};

function detectLanguage(): string {
  const browserLang = navigator.language?.toLowerCase() || 'en';
  const langCode = browserLang.split('-')[0];
  return STEP_CONFIG[langCode] ? langCode : 'en';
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

function StepIndicator({ 
  currentStep, 
  stepConfig, 
  isProcessing,
  isStep4Complete
}: { 
  currentStep: MainStep; 
  stepConfig: Record<MainStep, { name: string; title: string; subtitle: string }>;
  isProcessing: boolean;
  isStep4Complete: boolean;
}) {
  return (
    <div className="flex items-center justify-between mb-6 px-2">
      {([1, 2, 3, 4] as MainStep[]).map((step, idx) => {
        const isComplete = currentStep > step || (step === 4 && isStep4Complete);
        const isCurrent = currentStep === step && !isComplete;
        
        return (
          <div key={step} className="flex items-center">
            <div className="flex flex-col items-center">
              <motion.div
                initial={{ scale: 0.8 }}
                animate={{ 
                  scale: isCurrent ? 1.1 : 1,
                  backgroundColor: isComplete
                    ? 'rgb(16, 185, 129)' 
                    : isCurrent 
                      ? 'rgb(147, 51, 234)' 
                      : 'rgb(71, 85, 105)'
                }}
                className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold transition-all ${
                  isCurrent && isProcessing ? 'animate-pulse' : ''
                }`}
              >
                {isComplete ? (
                  <Check className="w-4 h-4" />
                ) : isCurrent && isProcessing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  step
                )}
              </motion.div>
              <span className={`text-[10px] mt-1 whitespace-nowrap ${
                currentStep >= step || isComplete ? 'text-purple-300' : 'text-slate-500'
              }`}>
                {stepConfig[step].name}
              </span>
            </div>
            {idx < 3 && (
              <div className={`w-8 h-0.5 mx-1 transition-colors ${
                currentStep > step || (step === 3 && currentStep === 4) ? 'bg-emerald-500' : 'bg-slate-600'
              }`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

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
  const stepConfig = STEP_CONFIG[lang] || STEP_CONFIG.en;
  const labels = LABELS[lang] || LABELS.en;
  
  const [currentStep, setCurrentStep] = useState<MainStep>(1);
  const [subPhase, setSubPhase] = useState<SubPhase>('step1_processing');
  const [checkedAnonymization, setCheckedAnonymization] = useState(false);
  const [checkedResponsibility, setCheckedResponsibility] = useState(false);
  const [currentShareId, setCurrentShareId] = useState<string | null>(shareId || null);
  const [isCopied, setIsCopied] = useState(false);

  const isProcessing = subPhase.endsWith('_processing');
  const isStep4Complete = isCopied;
  const canCopy = subPhase === 'step4_done' && currentShareId;

  useEffect(() => {
    if (shareId) {
      setCurrentShareId(shareId);
    }
  }, [shareId]);

  useEffect(() => {
    if (!isOpen) {
      setCurrentStep(1);
      setSubPhase('step1_processing');
      setCheckedAnonymization(false);
      setCheckedResponsibility(false);
      setIsCopied(false);
      setCurrentShareId(shareId || null);
    }
  }, [isOpen, shareId]);

  useEffect(() => {
    if (currentStep === 4 && checkedAnonymization && checkedResponsibility) {
      setSubPhase('step4_done');
    } else if (currentStep === 4 && subPhase === 'step4_done' && (!checkedAnonymization || !checkedResponsibility)) {
      setSubPhase('step4_ready');
    }
  }, [checkedAnonymization, checkedResponsibility, currentStep, subPhase]);

  const formatMetadataLabel = useCallback((char: CharacterMetadata): string => {
    const parts: string[] = [];
    
    if (char.ageGroup) {
      const ageLabels: Record<string, Record<string, string>> = {
        ko: { teen: '10대', twenties: '20대', thirties: '30대', forties: '40대', fifties: '50대 이상' },
        en: { teen: 'Teen', twenties: '20s', thirties: '30s', forties: '40s', fifties: '50s+' }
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

  useEffect(() => {
    if (!isOpen) return;
    
    const runStepSequence = async () => {
      setCurrentStep(1);
      setSubPhase('step1_processing');
      await new Promise(r => setTimeout(r, 1000));
      setSubPhase('step1_done');
      await new Promise(r => setTimeout(r, 500));
      
      setCurrentStep(2);
      setSubPhase('step2_processing');
      
      if (!currentShareId) {
        try {
          const newShareId = await onConfirmShare();
          if (newShareId) {
            setCurrentShareId(newShareId);
          }
        } catch (error) {
          console.error('Share creation failed:', error);
        }
      }
      
      await new Promise(r => setTimeout(r, 500));
      setSubPhase('step2_done');
      await new Promise(r => setTimeout(r, 500));
      
      setCurrentStep(3);
      setSubPhase('step3_ready');
    };
    
    runStepSequence();
  }, [isOpen]);

  const handleOpenPreview = useCallback(() => {
    if (!currentShareId) return;
    const url = previewUrl || `/share/${currentShareId}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }, [currentShareId, previewUrl]);

  const handleConfirmPreview = useCallback(() => {
    setSubPhase('step3_done');
    setTimeout(() => {
      setCurrentStep(4);
      setSubPhase('step4_ready');
    }, 300);
  }, []);

  const handleCopyLink = useCallback(async () => {
    if (!canCopy) return;
    
    try {
      const fullUrl = `${window.location.origin}/share/${currentShareId}`;
      await navigator.clipboard.writeText(fullUrl);
      
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
      
      toast({
        title: labels.copied,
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
  }, [canCopy, currentShareId, checkedAnonymization, checkedResponsibility, toast, lang, labels, onClose]);

  const currentStepInfo = stepConfig[currentStep];

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md bg-gradient-to-b from-slate-900 via-slate-900 to-purple-950/30 border border-purple-500/40 text-white max-h-[90vh] overflow-hidden shadow-[0_0_40px_rgba(147,51,234,0.15)] flex flex-col p-0" aria-describedby={undefined}>
        <VisuallyHidden>
          <DialogTitle>Safe Share</DialogTitle>
          <DialogDescription>Share your content safely with anonymization</DialogDescription>
        </VisuallyHidden>
        <div className="p-6 pb-0 flex-shrink-0">
          <StepIndicator 
            currentStep={currentStep} 
            stepConfig={stepConfig} 
            isProcessing={isProcessing}
            isStep4Complete={isStep4Complete}
          />
          
          <AnimatePresence mode="wait">
            <motion.div
              key={`${currentStep}-${subPhase}`}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.3 }}
              className="space-y-2"
            >
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(147,51,234,0.5)] ${
                  isProcessing 
                    ? 'bg-gradient-to-br from-amber-500 to-orange-600' 
                    : currentStep === 4 && subPhase === 'step4_done'
                      ? 'bg-gradient-to-br from-emerald-500 to-green-600'
                      : 'bg-gradient-to-br from-purple-500 to-indigo-600'
                }`}>
                  {isProcessing ? (
                    <Loader2 className="w-6 h-6 text-white animate-spin" />
                  ) : currentStep === 4 && subPhase === 'step4_done' ? (
                    <ShieldCheck className="w-6 h-6 text-white" />
                  ) : currentStep === 3 ? (
                    <Eye className="w-6 h-6 text-white" />
                  ) : currentStep === 4 ? (
                    <FileCheck className="w-6 h-6 text-white" />
                  ) : (
                    <Shield className="w-6 h-6 text-white" />
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-purple-400 bg-purple-500/20 px-2 py-0.5 rounded">
                      Step {currentStep}/4
                    </span>
                    {!isProcessing && subPhase.endsWith('_done') && currentStep < 4 && (
                      <span className="text-xs text-emerald-400">
                        <Check className="w-3 h-3 inline mr-1" />
                        {labels.complete}
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold text-white leading-tight mt-1">
                    {isProcessing ? `${currentStepInfo.title}...` : currentStepInfo.title}
                  </h2>
                  <p className="text-sm text-slate-400">
                    {currentStepInfo.subtitle}
                  </p>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex-1 overflow-y-auto p-6 pt-4 space-y-4">
          <AnimatePresence mode="popLayout">
            {currentStep === 4 && (
              <motion.div
                key="copy-button"
                initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                animate={{ opacity: 1, height: 'auto', marginBottom: 16 }}
                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
              >
                <Button
                  onClick={handleCopyLink}
                  disabled={!canCopy || isCopied}
                  className={`w-full py-6 text-lg font-bold transition-all ${
                    isCopied 
                      ? 'bg-emerald-600 hover:bg-emerald-600 text-white shadow-[0_0_30px_rgba(16,185,129,0.4)]'
                      : canCopy
                        ? 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-[0_0_30px_rgba(147,51,234,0.4)]'
                        : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                  }`}
                  data-testid="button-copy-share-link"
                >
                  {isCopied ? (
                    <>
                      <Check className="w-5 h-5 mr-2" />
                      {labels.copied}
                    </>
                  ) : (
                    <>
                      <Copy className="w-5 h-5 mr-2" />
                      {labels.copy}
                    </>
                  )}
                </Button>
              </motion.div>
            )}

            {currentStep === 4 && (
              <motion.div
                key="checkboxes"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
                className="space-y-3"
              >
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 mb-3">
                  <div className="flex items-start gap-2 text-sm text-amber-300">
                    <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>{labels.copyrightWarning}</span>
                  </div>
                </div>
                
                <div className="bg-slate-800/50 rounded-lg p-4 border border-purple-500/20 space-y-3">
                  <div className="flex items-start gap-3">
                    <Checkbox
                      id="check-anonymization"
                      checked={checkedAnonymization}
                      onCheckedChange={(checked) => setCheckedAnonymization(!!checked)}
                      className="mt-0.5 border-purple-500 data-[state=checked]:bg-purple-500 data-[state=checked]:border-purple-500"
                      data-testid="checkbox-anonymization"
                    />
                    <label htmlFor="check-anonymization" className="text-sm text-slate-300 leading-relaxed cursor-pointer">
                      {labels.check1}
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
                      {labels.check2}
                    </label>
                  </div>
                </div>
              </motion.div>
            )}

            {currentStep === 3 && subPhase === 'step3_ready' && (
              <motion.div
                key="preview-buttons"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
                className="space-y-3"
              >
                <Button
                  onClick={handleOpenPreview}
                  disabled={!currentShareId}
                  className="w-full py-6 border-2 border-purple-500/50 bg-purple-500/10 text-purple-300 hover:bg-purple-500/20 shadow-[0_0_15px_rgba(147,51,234,0.2)]"
                  variant="outline"
                  data-testid="button-preview-anonymized"
                >
                  {!currentShareId ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      {labels.processing}
                    </>
                  ) : (
                    <>
                      <Eye className="w-5 h-5 mr-2" />
                      {labels.preview}
                    </>
                  )}
                </Button>
                
                <Button
                  onClick={handleConfirmPreview}
                  disabled={!currentShareId}
                  className="w-full py-4 border-2 border-emerald-500/50 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                  variant="outline"
                  data-testid="button-confirm-preview"
                >
                  <Check className="w-5 h-5 mr-2" />
                  {labels.previewConfirm}
                </Button>
              </motion.div>
            )}

            {(currentStep === 3 && subPhase === 'step3_done') && (
              <motion.div
                key="preview-confirmed-badge"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center justify-center gap-2 py-3 text-emerald-400 text-sm bg-emerald-500/10 rounded-lg border border-emerald-500/20"
              >
                <Check className="w-4 h-4" />
                <span>{labels.previewConfirm}</span>
              </motion.div>
            )}

            {characterMappings.length > 0 && currentStep >= 2 && (
              <motion.div
                key="char-list"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="bg-slate-800/30 rounded-lg p-4 space-y-3 border border-slate-700/50 max-h-[150px] overflow-y-auto"
              >
                <div className="flex items-center gap-2 text-sm font-medium text-purple-300 sticky top-0 bg-slate-800/80 -mx-4 px-4 py-2 -mt-4 backdrop-blur-sm border-b border-slate-700/50">
                  <Shield className="w-4 h-4" />
                  {labels.protectedChars}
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

        <div className="flex-shrink-0 p-6 pt-4 border-t border-slate-700/50">
          <div className="flex items-start gap-2 text-xs text-slate-500">
            <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0 text-amber-500/70" />
            <span>{labels.disclaimer}</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
