import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { Copy, Check, AlertTriangle, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import type { CharacterMetadata } from '@shared/schema';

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

const STEP_LABELS: Record<string, {
  step1Title: string;
  step1Subtitle: string;
  step1Processing: string;
  step1Done: string;
  step2Title: string;
  step2Subtitle: string;
  step2Processing: string;
  step2Done: string;
  step3Title: string;
  step3Subtitle: string;
  step3Button: string;
  step3Done: string;
  step4Title: string;
  step4Subtitle: string;
  checkSectionTitle: string;
  check1: string;
  check2: string;
  copyButton: string;
  copied: string;
}> = {
  ko: {
    step1Title: "익명화 보호 적용 중...",
    step1Subtitle: "캐릭터 정보를 안전한 앨범닉으로 변환하고 있습니다.",
    step1Processing: "익명화 보호 적용 중...",
    step1Done: "익명화 보호 적용 완료",
    step2Title: "창작자 보호를 위한 안전 템플릿 변환 중...",
    step2Subtitle: "공유 링크를 생성하고 있습니다.",
    step2Processing: "창작자 보호를 위한 안전 템플릿 변환 중...",
    step2Done: "창작자 보호를 위한 안전 템플릿 변환 완료",
    step3Title: "공유 전 아래 항목을 확인해 주세요.",
    step3Subtitle: "미리보기 페이지를 확인해 주세요.",
    step3Button: "미리보기 페이지 보기",
    step3Done: "미리보기 페이지 보기",
    step4Title: "공유 준비 완료",
    step4Subtitle: "URL 링크를 복사해 공유할 수 있습니다.",
    checkSectionTitle: "확인 체크 항목",
    check1: "[필수] 익명화된 페이지를 최종 확인하였으며, 식별 정보가 포함되지 않았음을 확인합니다.\nmyDelu는 기술 도구만을 제공합니다.",
    check2: "[필수] 콘텐츠 배포 책임은 본인에게 있으며,\nmyDelu는 기술 도구만을 제공함을 인지합니다.",
    copyButton: "URL 링크 복사하기",
    copied: "복사 완료!"
  },
  en: {
    step1Title: "Applying Anonymization...",
    step1Subtitle: "Converting character info to safe aliases.",
    step1Processing: "Applying Anonymization...",
    step1Done: "Anonymization Applied",
    step2Title: "Converting to Safe Template...",
    step2Subtitle: "Creating share link.",
    step2Processing: "Converting to Safe Template...",
    step2Done: "Safe Template Conversion Complete",
    step3Title: "Please verify before sharing.",
    step3Subtitle: "Check the preview page.",
    step3Button: "View Preview Page",
    step3Done: "View Preview Page",
    step4Title: "Ready to Share",
    step4Subtitle: "You can copy and share the URL link.",
    checkSectionTitle: "Confirmation Checklist",
    check1: "[Required] I have verified the masked page and confirm no identifying info remains.\nmyDelu provides technical tools only.",
    check2: "[Required] I acknowledge that distribution responsibility lies with me.\nmyDelu provides technical tools only.",
    copyButton: "Copy Share Link",
    copied: "Copied!"
  },
  ja: {
    step1Title: "匿名化保護を適用中...",
    step1Subtitle: "キャラクター情報を安全なエイリアスに変換しています。",
    step1Processing: "匿名化保護を適用中...",
    step1Done: "匿名化保護適用完了",
    step2Title: "安全テンプレートに変換中...",
    step2Subtitle: "共有リンクを作成しています。",
    step2Processing: "安全テンプレートに変換中...",
    step2Done: "安全テンプレート変換完了",
    step3Title: "共有前にご確認ください。",
    step3Subtitle: "プレビューページをご確認ください。",
    step3Button: "プレビューページを見る",
    step3Done: "プレビューページを見る",
    step4Title: "共有準備完了",
    step4Subtitle: "URLリンクをコピーして共有できます。",
    checkSectionTitle: "確認チェック項目",
    check1: "[必須] 匿名化されたページを確認し、識別情報が含まれていないことを確認しました。\nmyDeluは技術ツールのみを提供します。",
    check2: "[必須] コンテンツ配布の責任は本人にあることを承諾します。\nmyDeluは技術ツールのみを提供します。",
    copyButton: "共有リンクをコピー",
    copied: "コピー完了!"
  },
  zh: {
    step1Title: "正在应用匿名保护...",
    step1Subtitle: "正在将角色信息转换为安全别名。",
    step1Processing: "正在应用匿名保护...",
    step1Done: "匿名保护应用完成",
    step2Title: "正在转换为安全模板...",
    step2Subtitle: "正在创建共享链接。",
    step2Processing: "正在转换为安全模板...",
    step2Done: "安全模板转换完成",
    step3Title: "分享前请确认。",
    step3Subtitle: "请查看预览页面。",
    step3Button: "查看预览页面",
    step3Done: "查看预览页面",
    step4Title: "准备分享",
    step4Subtitle: "您可以复制并分享URL链接。",
    checkSectionTitle: "确认事项",
    check1: "[必选] 我已确认匿名化页面，确保不包含任何身份识别信息。\nmyDelu仅提供技术工具。",
    check2: "[必选] 我了解分发责任由本人承担。\nmyDelu仅提供技术工具。",
    copyButton: "复制共享链接",
    copied: "已复制!"
  },
  es: {
    step1Title: "Aplicando anonimización...",
    step1Subtitle: "Convirtiendo información a alias seguros.",
    step1Processing: "Aplicando anonimización...",
    step1Done: "Anonimización aplicada",
    step2Title: "Convirtiendo a plantilla segura...",
    step2Subtitle: "Creando enlace para compartir.",
    step2Processing: "Convirtiendo a plantilla segura...",
    step2Done: "Conversión de plantilla segura completa",
    step3Title: "Por favor verifique antes de compartir.",
    step3Subtitle: "Revise la página de vista previa.",
    step3Button: "Ver página de vista previa",
    step3Done: "Ver página de vista previa",
    step4Title: "Listo para compartir",
    step4Subtitle: "Puede copiar y compartir el enlace URL.",
    checkSectionTitle: "Lista de verificación",
    check1: "[Obligatorio] He verificado la página y confirmo que no hay información identificable.\nmyDelu solo proporciona herramientas técnicas.",
    check2: "[Obligatorio] Acepto que la responsabilidad de distribución es mía.\nmyDelu solo proporciona herramientas técnicas.",
    copyButton: "Copiar enlace",
    copied: "¡Copiado!"
  },
  pt: {
    step1Title: "Aplicando anonimização...",
    step1Subtitle: "Convertendo informações para aliases seguros.",
    step1Processing: "Aplicando anonimização...",
    step1Done: "Anonimização aplicada",
    step2Title: "Convertendo para modelo seguro...",
    step2Subtitle: "Criando link de compartilhamento.",
    step2Processing: "Convertendo para modelo seguro...",
    step2Done: "Conversão de modelo seguro completa",
    step3Title: "Por favor, verifique antes de compartilhar.",
    step3Subtitle: "Verifique a página de visualização.",
    step3Button: "Ver página de visualização",
    step3Done: "Ver página de visualização",
    step4Title: "Pronto para compartilhar",
    step4Subtitle: "Você pode copiar e compartilhar o link URL.",
    checkSectionTitle: "Lista de verificação",
    check1: "[Obrigatório] Verifiquei a página e confirmo que não há informações identificáveis.\nmyDelu fornece apenas ferramentas técnicas.",
    check2: "[Obrigatório] Reconheço que a responsabilidade de distribuição é minha.\nmyDelu fornece apenas ferramentas técnicas.",
    copyButton: "Copiar link",
    copied: "Copiado!"
  },
  tl: {
    step1Title: "Inaaplay ang Anonymization...",
    step1Subtitle: "Kinukumbert ang impormasyon sa mga ligtas na alias.",
    step1Processing: "Inaaplay ang Anonymization...",
    step1Done: "Naaplay na ang Anonymization",
    step2Title: "Kinukumbert sa Safe Template...",
    step2Subtitle: "Ginagawa ang share link.",
    step2Processing: "Kinukumbert sa Safe Template...",
    step2Done: "Kumpleto na ang Safe Template",
    step3Title: "Pakisuri bago mag-share.",
    step3Subtitle: "Tingnan ang preview page.",
    step3Button: "Tingnan ang Preview Page",
    step3Done: "Tingnan ang Preview Page",
    step4Title: "Handa nang I-share",
    step4Subtitle: "Maaari mong kopyahin at i-share ang URL link.",
    checkSectionTitle: "Listahan ng Kumpirmasyon",
    check1: "[Required] Na-verify ko ang page at kumpirmadong walang identifying info.\nmyDelu ay nagbibigay lamang ng technical tools.",
    check2: "[Required] Kinikilala ko na ang responsibilidad sa pamamahagi ay akin.\nmyDelu ay nagbibigay lamang ng technical tools.",
    copyButton: "Kopyahin ang Share Link",
    copied: "Nakopya!"
  },
  th: {
    step1Title: "กำลังใช้การปกปิด...",
    step1Subtitle: "กำลังแปลงข้อมูลเป็นนามแฝงที่ปลอดภัย",
    step1Processing: "กำลังใช้การปกปิด...",
    step1Done: "การปกปิดเสร็จสมบูรณ์",
    step2Title: "กำลังแปลงเป็นเทมเพลตปลอดภัย...",
    step2Subtitle: "กำลังสร้างลิงก์แชร์",
    step2Processing: "กำลังแปลงเป็นเทมเพลตปลอดภัย...",
    step2Done: "การแปลงเทมเพลตเสร็จสมบูรณ์",
    step3Title: "กรุณาตรวจสอบก่อนแชร์",
    step3Subtitle: "ตรวจสอบหน้าตัวอย่าง",
    step3Button: "ดูหน้าตัวอย่าง",
    step3Done: "ดูหน้าตัวอย่าง",
    step4Title: "พร้อมแชร์",
    step4Subtitle: "คุณสามารถคัดลอกและแชร์ลิงก์ URL ได้",
    checkSectionTitle: "รายการยืนยัน",
    check1: "[จำเป็น] ฉันได้ตรวจสอบหน้าเว็บแล้วและยืนยันว่าไม่มีข้อมูลระบุตัวตน\nmyDelu ให้บริการเครื่องมือทางเทคนิคเท่านั้น",
    check2: "[จำเป็น] ฉันยอมรับว่าความรับผิดชอบในการเผยแพร่อยู่ที่ฉัน\nmyDelu ให้บริการเครื่องมือทางเทคนิคเท่านั้น",
    copyButton: "คัดลอกลิงก์แชร์",
    copied: "คัดลอกแล้ว!"
  },
  hi: {
    step1Title: "गुमनामी लागू हो रही है...",
    step1Subtitle: "जानकारी को सुरक्षित उपनामों में परिवर्तित कर रहा है।",
    step1Processing: "गुमनामी लागू हो रही है...",
    step1Done: "गुमनामी लागू",
    step2Title: "सुरक्षित टेम्पलेट में परिवर्तित हो रहा है...",
    step2Subtitle: "शेयर लिंक बना रहा है।",
    step2Processing: "सुरक्षित टेम्पलेट में परिवर्तित हो रहा है...",
    step2Done: "सुरक्षित टेम्पलेट रूपांतरण पूर्ण",
    step3Title: "कृपया साझा करने से पहले सत्यापित करें।",
    step3Subtitle: "पूर्वावलोकन पृष्ठ की जाँच करें।",
    step3Button: "पूर्वावलोकन पृष्ठ देखें",
    step3Done: "पूर्वावलोकन पृष्ठ देखें",
    step4Title: "साझा करने के लिए तैयार",
    step4Subtitle: "आप URL लिंक कॉपी और साझा कर सकते हैं।",
    checkSectionTitle: "पुष्टि सूची",
    check1: "[अनिवार्य] मैंने पेज की पुष्टि कर ली है कि कोई पहचान योग्य जानकारी नहीं है।\nmyDelu केवल तकनीकी उपकरण प्रदान करता है।",
    check2: "[अनिवार्य] मैं स्वीकार करता हूँ कि वितरण की जिम्मेदारी मेरी है।\nmyDelu केवल तकनीकी उपकरण प्रदान करता है।",
    copyButton: "शेयर लिंक कॉपी करें",
    copied: "कॉपी हो गया!"
  },
  ru: {
    step1Title: "Применение анонимизации...",
    step1Subtitle: "Преобразование информации в безопасные псевдонимы.",
    step1Processing: "Применение анонимизации...",
    step1Done: "Анонимизация применена",
    step2Title: "Преобразование в безопасный шаблон...",
    step2Subtitle: "Создание ссылки для обмена.",
    step2Processing: "Преобразование в безопасный шаблон...",
    step2Done: "Преобразование шаблона завершено",
    step3Title: "Пожалуйста, проверьте перед отправкой.",
    step3Subtitle: "Проверьте страницу предпросмотра.",
    step3Button: "Просмотреть страницу",
    step3Done: "Просмотреть страницу",
    step4Title: "Готово к отправке",
    step4Subtitle: "Вы можете скопировать и поделиться ссылкой URL.",
    checkSectionTitle: "Контрольный список",
    check1: "[Обязательно] Я проверил страницу и подтверждаю отсутствие личных данных.\nmyDelu предоставляет только технические инструменты.",
    check2: "[Обязательно] Я признаю, что ответственность за распространение несу я.\nmyDelu предоставляет только технические инструменты.",
    copyButton: "Копировать ссылку",
    copied: "Скопировано!"
  }
};

function detectLanguage(): string {
  const browserLang = navigator.language?.toLowerCase() || 'en';
  const langCode = browserLang.split('-')[0];
  return STEP_LABELS[langCode] ? langCode : 'en';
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
  const lang = useMemo(() => detectLanguage(), []);
  const labels = useMemo(() => STEP_LABELS[lang] || STEP_LABELS.en, [lang]);

  const [currentStep, setCurrentStep] = useState<MainStep>(1);
  const [currentShareId, setCurrentShareId] = useState<string | null>(shareId || null);
  const [checkedAnonymization, setCheckedAnonymization] = useState(false);
  const [checkedResponsibility, setCheckedResponsibility] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [previewOpened, setPreviewOpened] = useState(false);

  // V561: fanfic prop을 사용하여 직접 공유 생성 (closure 문제 해결)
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
      setCheckedAnonymization(false);
      setCheckedResponsibility(false);
      setIsCopied(false);
      setPreviewOpened(false);
      setShareError(false);
      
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
    if (currentShareId) {
      window.open(`/share/${currentShareId}`, '_blank');
      setPreviewOpened(true);
    }
  }, [currentShareId]);

  const canCopy = currentStep === 4 && checkedAnonymization && checkedResponsibility && currentShareId;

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
      console.error('Failed to copy:', error);
      toast({
        title: "Error",
        description: "Failed to copy link",
        variant: "destructive",
      });
    }
  }, [canCopy, currentShareId, checkedAnonymization, checkedResponsibility, toast, lang, labels, onClose]);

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
        className="max-w-md bg-slate-900 border border-slate-700 text-white max-h-[90vh] overflow-hidden flex flex-col p-0"
        aria-describedby={undefined}
      >
        <VisuallyHidden>
          <DialogTitle>Safe Share</DialogTitle>
          <DialogDescription>Share your content safely with anonymization</DialogDescription>
        </VisuallyHidden>

        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {/* Step 1: Anonymization */}
          <StepRow 
            status={getStepStatus(1)}
            title={labels.step1Title}
            subtitle={labels.step1Subtitle}
            processingText={labels.step1Processing}
            doneText={labels.step1Done}
          />

          {/* Step 2: Safe Template */}
          {shareError ? (
            <div className="space-y-2 p-3 bg-red-900/30 rounded-lg border border-red-700">
              <div className="flex items-center gap-2 text-red-400">
                <AlertTriangle className="w-5 h-5" />
                <span className="font-medium">
                  {lang === 'ko' ? '공유 링크 생성에 실패했습니다.' : 'Failed to create share link.'}
                </span>
              </div>
              <p className="text-sm text-red-300">
                {lang === 'ko' ? '잠시 후 다시 시도해 주세요.' : 'Please try again later.'}
              </p>
              <Button
                onClick={onClose}
                variant="outline"
                className="w-full mt-2 border-red-600 text-red-400 hover:bg-red-900/50"
              >
                {lang === 'ko' ? '닫기' : 'Close'}
              </Button>
            </div>
          ) : (
            <StepRow 
              status={getStepStatus(2)}
              title={labels.step2Title}
              subtitle={labels.step2Subtitle}
              processingText={labels.step2Processing}
              doneText={labels.step2Done}
            />
          )}

          {/* Step 3: Preview */}
          <div className="space-y-1">
            <h3 className="font-bold text-base text-white">
              {labels.step3Title}
            </h3>
            <p className="text-sm text-slate-400">{labels.step3Subtitle}</p>
            
            {getStepStatus(3) === 'waiting' ? (
              <div className="mt-2 py-3 text-center text-slate-500 text-sm">
                {labels.step3Button}
              </div>
            ) : getStepStatus(3) === 'done' || previewOpened ? (
              <Button
                onClick={handleOpenPreview}
                className="w-full mt-2 py-3 bg-slate-700 hover:bg-slate-600 text-slate-300 font-medium"
                data-testid="button-preview-done"
              >
                {labels.step3Done}
              </Button>
            ) : (
              <Button
                onClick={handleOpenPreview}
                disabled={!currentShareId}
                className="w-full mt-2 py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-medium disabled:from-slate-600 disabled:to-slate-600 disabled:opacity-50"
                data-testid="button-preview"
              >
                {!currentShareId ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : null}
                {labels.step3Button}
              </Button>
            )}
          </div>

          {/* Step 4: Confirm & Share */}
          <div className="space-y-1 pt-2">
            <h3 className="font-bold text-base text-white">
              {currentStep === 4 ? labels.step4Title : labels.step4Title}
            </h3>
            <p className="text-sm text-slate-400">{labels.step4Subtitle}</p>

            <div className="mt-3 space-y-3">
              <div className={`bg-slate-800 rounded-lg p-4 space-y-3 border border-slate-700 transition-opacity ${!currentShareId ? 'opacity-50' : 'opacity-100'}`}>
                <h4 className="font-bold text-sm text-white">{labels.checkSectionTitle}</h4>
                
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="check-anon"
                    checked={checkedAnonymization}
                    onCheckedChange={(checked) => setCheckedAnonymization(!!checked)}
                    disabled={!currentShareId}
                    className="mt-1 border-slate-500 data-[state=checked]:bg-pink-600 data-[state=checked]:border-pink-600 disabled:opacity-50 disabled:cursor-not-allowed"
                    data-testid="checkbox-anonymization"
                  />
                  <label 
                    htmlFor="check-anon" 
                    className={`text-xs leading-relaxed whitespace-pre-line ${!currentShareId ? 'text-slate-500 cursor-not-allowed' : 'text-slate-300 cursor-pointer'}`}
                  >
                    {labels.check1}
                  </label>
                </div>

                <div className="flex items-start gap-3">
                  <Checkbox
                    id="check-resp"
                    checked={checkedResponsibility}
                    onCheckedChange={(checked) => setCheckedResponsibility(!!checked)}
                    disabled={!currentShareId}
                    className="mt-1 border-slate-500 data-[state=checked]:bg-pink-600 data-[state=checked]:border-pink-600 disabled:opacity-50 disabled:cursor-not-allowed"
                    data-testid="checkbox-responsibility"
                  />
                  <label 
                    htmlFor="check-resp" 
                    className={`text-xs leading-relaxed whitespace-pre-line ${!currentShareId ? 'text-slate-500 cursor-not-allowed' : 'text-slate-300 cursor-pointer'}`}
                  >
                    {labels.check2}
                  </label>
                </div>
              </div>

              <Button
                onClick={handleCopyLink}
                disabled={!canCopy || isCopied}
                className={`w-full py-4 font-bold text-base transition-all ${
                  isCopied 
                    ? 'bg-emerald-600 hover:bg-emerald-600 text-white'
                    : canCopy
                      ? 'bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white'
                      : 'bg-slate-700 text-slate-500 cursor-not-allowed'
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
                    {labels.copyButton}
                  </>
                )}
              </Button>
            </div>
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
