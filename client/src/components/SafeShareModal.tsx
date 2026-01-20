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
  mainTitle: string;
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
    mainTitle: "\"누군지 모르게, 하지만 더 재미있게\"",
    step1Title: "지정 인물 익명화 진행중...",
    step1Subtitle: "등장 인물이 어떤 매력적인 캐릭터로 재탄생했는지\n공유 페이지 미리보기로 확인해 보세요.\n실명과의 연결 고리를 끊어내는 myDelu만의 익명화 공유로\n창작의 즐거움을 친구들과 나눠보세요.",
    step1Processing: "지정 인물 익명화 진행중...",
    step1Done: "지정 인물 익명화 완료",
    step2Title: "",
    step2Subtitle: "",
    step2Processing: "",
    step2Done: "",
    step3Title: "",
    step3Subtitle: "",
    step3Button: "공유 페이지 미리보기",
    step3Done: "공유 페이지 미리보기",
    step4Title: "",
    step4Subtitle: "",
    checkSectionTitle: "",
    check1: "[필수] 익명화된 결과를 확인했어요.\n개인 식별 정보 없이 안전하게 잘 처리되었습니다.",
    check2: "[필수] 이 콘텐츠는 타인의 권리를 침해하지 않아요.\n배포에 대한 책임은 저에게 있음을 이해합니다.",
    copyButton: "URL 링크 복사하기",
    copied: "복사 완료!"
  },
  en: {
    mainTitle: "\"Anonymous, but more fun\"",
    step1Title: "Anonymizing Characters...",
    step1Subtitle: "Discover how your characters are transformed into charming new personas.\nCheck the preview to see the magic.\nmyDelu's unique anonymization breaks all real-name connections.\nShare your creative joy with friends!",
    step1Processing: "Anonymizing Characters...",
    step1Done: "Character Anonymization Complete",
    step2Title: "",
    step2Subtitle: "",
    step2Processing: "",
    step2Done: "",
    step3Title: "",
    step3Subtitle: "",
    step3Button: "Preview Share Page",
    step3Done: "Preview Share Page",
    step4Title: "",
    step4Subtitle: "",
    checkSectionTitle: "",
    check1: "[Required] I've verified the anonymized result.\nPersonal info has been safely processed.",
    check2: "[Required] This content doesn't infringe on others' rights.\nI understand I'm responsible for distribution.",
    copyButton: "Copy Share Link",
    copied: "Copied!"
  },
  ja: {
    mainTitle: "「誰かわからないけど、もっと楽しく」",
    step1Title: "指定人物匿名化進行中...",
    step1Subtitle: "登場人物がどんな魅力的なキャラクターに生まれ変わったか\n共有ページのプレビューで確認してください。\n実名との繋がりを断つmyDeluならではの匿名化共有で\n創作の喜びを友達と分かち合いましょう。",
    step1Processing: "指定人物匿名化進行中...",
    step1Done: "指定人物匿名化完了",
    step2Title: "",
    step2Subtitle: "",
    step2Processing: "",
    step2Done: "",
    step3Title: "",
    step3Subtitle: "",
    step3Button: "共有ページプレビュー",
    step3Done: "共有ページプレビュー",
    step4Title: "",
    step4Subtitle: "",
    checkSectionTitle: "",
    check1: "[必須] 匿名化された結果を確認しました。\n個人識別情報なく安全に処理されました。",
    check2: "[必須] このコンテンツは他人の権利を侵害しません。\n配布の責任は私にあることを理解しています。",
    copyButton: "共有リンクをコピー",
    copied: "コピー完了!"
  },
  zh: {
    mainTitle: "\"匿名，但更有趣\"",
    step1Title: "指定人物匿名化进行中...",
    step1Subtitle: "看看您的角色变成了什么迷人的新身份。\n在预览页面查看魔法效果。\nmyDelu独特的匿名化功能切断所有真名关联。\n与朋友分享您的创作乐趣！",
    step1Processing: "指定人物匿名化进行中...",
    step1Done: "指定人物匿名化完成",
    step2Title: "",
    step2Subtitle: "",
    step2Processing: "",
    step2Done: "",
    step3Title: "",
    step3Subtitle: "",
    step3Button: "预览共享页面",
    step3Done: "预览共享页面",
    step4Title: "",
    step4Subtitle: "",
    checkSectionTitle: "",
    check1: "[必选] 我已确认匿名化结果。\n个人识别信息已安全处理。",
    check2: "[必选] 此内容不侵犯他人权利。\n我理解分发责任在我。",
    copyButton: "复制共享链接",
    copied: "已复制!"
  },
  es: {
    mainTitle: "\"Anónimo, pero más divertido\"",
    step1Title: "Anonimizando personajes...",
    step1Subtitle: "Descubre cómo tus personajes se transforman en nuevas personas encantadoras.\nRevisa la vista previa para ver la magia.\nLa anonimización única de myDelu rompe todas las conexiones con nombres reales.\n¡Comparte tu alegría creativa con amigos!",
    step1Processing: "Anonimizando personajes...",
    step1Done: "Anonimización de personajes completada",
    step2Title: "",
    step2Subtitle: "",
    step2Processing: "",
    step2Done: "",
    step3Title: "",
    step3Subtitle: "",
    step3Button: "Vista previa de página compartida",
    step3Done: "Vista previa de página compartida",
    step4Title: "",
    step4Subtitle: "",
    checkSectionTitle: "",
    check1: "[Obligatorio] He verificado el resultado anonimizado.\nLa info personal se procesó de forma segura.",
    check2: "[Obligatorio] Este contenido no infringe derechos de otros.\nEntiendo que soy responsable de la distribución.",
    copyButton: "Copiar enlace",
    copied: "¡Copiado!"
  },
  pt: {
    mainTitle: "\"Anônimo, mas mais divertido\"",
    step1Title: "Anonimizando personagens...",
    step1Subtitle: "Descubra como seus personagens se transformam em novas personas encantadoras.\nConfira a prévia para ver a mágica.\nA anonimização única do myDelu quebra todas as conexões com nomes reais.\nCompartilhe sua alegria criativa com amigos!",
    step1Processing: "Anonimizando personagens...",
    step1Done: "Anonimização de personagens completa",
    step2Title: "",
    step2Subtitle: "",
    step2Processing: "",
    step2Done: "",
    step3Title: "",
    step3Subtitle: "",
    step3Button: "Prévia da página compartilhada",
    step3Done: "Prévia da página compartilhada",
    step4Title: "",
    step4Subtitle: "",
    checkSectionTitle: "",
    check1: "[Obrigatório] Verifiquei o resultado anonimizado.\nInfo pessoal foi processada com segurança.",
    check2: "[Obrigatório] Este conteúdo não infringe direitos de outros.\nEntendo que sou responsável pela distribuição.",
    copyButton: "Copiar link",
    copied: "Copiado!"
  },
  tl: {
    mainTitle: "\"Hindi kilala, pero mas masaya\"",
    step1Title: "Inaanonymize ang mga karakter...",
    step1Subtitle: "Alamin kung paano nagbago ang iyong mga karakter sa bagong encantadong mga persona.\nTingnan ang preview upang makita ang magic.\nPinaputol ng kakaibang anonymization ng myDelu ang lahat ng koneksyon sa tunay na pangalan.\nIbahagi ang iyong creative joy sa mga kaibigan!",
    step1Processing: "Inaanonymize ang mga karakter...",
    step1Done: "Kumpleto na ang pag-anonymize ng karakter",
    step2Title: "",
    step2Subtitle: "",
    step2Processing: "",
    step2Done: "",
    step3Title: "",
    step3Subtitle: "",
    step3Button: "Preview ng Share Page",
    step3Done: "Preview ng Share Page",
    step4Title: "",
    step4Subtitle: "",
    checkSectionTitle: "",
    check1: "[Kinakailangan] Na-verify ko ang anonymized na resulta.\nAng personal na info ay ligtas na naproseso.",
    check2: "[Kinakailangan] Hindi lumalabag sa karapatan ng iba ang content na ito.\nNaiintindihan ko na ako ang responsable sa pamamahagi.",
    copyButton: "Kopyahin ang Share Link",
    copied: "Nakopya!"
  },
  th: {
    mainTitle: "\"ไม่รู้ว่าใคร แต่สนุกกว่า\"",
    step1Title: "กำลังทำให้ตัวละครไม่ระบุตัวตน...",
    step1Subtitle: "ค้นพบว่าตัวละครของคุณเปลี่ยนเป็นบุคลิกใหม่ที่น่าหลงใหลอย่างไร\nดูตัวอย่างเพื่อดูความมหัศจรรย์\nการไม่ระบุตัวตนเฉพาะของ myDelu ตัดการเชื่อมต่อกับชื่อจริงทั้งหมด\nแบ่งปันความสุขในการสร้างสรรค์กับเพื่อน!",
    step1Processing: "กำลังทำให้ตัวละครไม่ระบุตัวตน...",
    step1Done: "การไม่ระบุตัวตนของตัวละครเสร็จสมบูรณ์",
    step2Title: "",
    step2Subtitle: "",
    step2Processing: "",
    step2Done: "",
    step3Title: "",
    step3Subtitle: "",
    step3Button: "ตัวอย่างหน้าแชร์",
    step3Done: "ตัวอย่างหน้าแชร์",
    step4Title: "",
    step4Subtitle: "",
    checkSectionTitle: "",
    check1: "[จำเป็น] ฉันได้ยืนยันผลลัพธ์ที่ไม่ระบุตัวตนแล้ว\nข้อมูลส่วนบุคคลถูกประมวลผลอย่างปลอดภัย",
    check2: "[จำเป็น] เนื้อหานี้ไม่ละเมิดสิทธิ์ของผู้อื่น\nฉันเข้าใจว่าความรับผิดชอบในการเผยแพร่อยู่ที่ฉัน",
    copyButton: "คัดลอกลิงก์แชร์",
    copied: "คัดลอกแล้ว!"
  },
  hi: {
    mainTitle: "\"गुमनाम, लेकिन अधिक मज़ेदार\"",
    step1Title: "पात्रों को गुमनाम कर रहा है...",
    step1Subtitle: "देखें कि आपके पात्र कैसे आकर्षक नए व्यक्तित्व में बदल गए।\nजादू देखने के लिए पूर्वावलोकन देखें।\nmyDelu की अनूठी गुमनामी सभी असली नाम कनेक्शन तोड़ देती है।\nअपने रचनात्मक आनंद को दोस्तों के साथ साझा करें!",
    step1Processing: "पात्रों को गुमनाम कर रहा है...",
    step1Done: "पात्र गुमनामी पूर्ण",
    step2Title: "",
    step2Subtitle: "",
    step2Processing: "",
    step2Done: "",
    step3Title: "",
    step3Subtitle: "",
    step3Button: "साझा पृष्ठ पूर्वावलोकन",
    step3Done: "साझा पृष्ठ पूर्वावलोकन",
    step4Title: "",
    step4Subtitle: "",
    checkSectionTitle: "",
    check1: "[अनिवार्य] मैंने गुमनाम परिणाम की पुष्टि कर ली है।\nव्यक्तिगत जानकारी सुरक्षित रूप से संसाधित हुई।",
    check2: "[अनिवार्य] यह सामग्री दूसरों के अधिकारों का उल्लंघन नहीं करती।\nमैं समझता हूँ कि वितरण की जिम्मेदारी मेरी है।",
    copyButton: "शेयर लिंक कॉपी करें",
    copied: "कॉपी हो गया!"
  },
  ru: {
    mainTitle: "\"Анонимно, но веселее\"",
    step1Title: "Анонимизация персонажей...",
    step1Subtitle: "Узнайте, как ваши персонажи превращаются в очаровательные новые личности.\nПроверьте предпросмотр, чтобы увидеть магию.\nУникальная анонимизация myDelu разрывает все связи с реальными именами.\nДелитесь творческой радостью с друзьями!",
    step1Processing: "Анонимизация персонажей...",
    step1Done: "Анонимизация персонажей завершена",
    step2Title: "",
    step2Subtitle: "",
    step2Processing: "",
    step2Done: "",
    step3Title: "",
    step3Subtitle: "",
    step3Button: "Предпросмотр страницы",
    step3Done: "Предпросмотр страницы",
    step4Title: "",
    step4Subtitle: "",
    checkSectionTitle: "",
    check1: "[Обязательно] Я проверил анонимизированный результат.\nЛичная информация безопасно обработана.",
    check2: "[Обязательно] Этот контент не нарушает права других.\nЯ понимаю, что ответственность за распространение лежит на мне.",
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
            {labels.mainTitle}
          </h2>
          
          {/* Subtitle Description */}
          <p className="text-sm text-purple-700 text-center whitespace-pre-line leading-relaxed">
            {labels.step1Subtitle}
          </p>

          {/* Combined Step: Character Anonymization (Step 1 + Step 2 merged) */}
          {shareError ? (
            <div className="space-y-2 p-3 bg-red-50 rounded-lg border border-red-200">
              <div className="flex items-center gap-2 text-red-700">
                <AlertTriangle className="w-5 h-5" />
                <span className="font-medium">
                  {lang === 'ko' ? '공유 링크 생성에 실패했습니다.' : 'Failed to create share link.'}
                </span>
              </div>
              <p className="text-sm text-red-600">
                {lang === 'ko' ? '잠시 후 다시 시도해 주세요.' : 'Please try again later.'}
              </p>
              <Button
                onClick={onClose}
                variant="outline"
                className="w-full mt-2 border-red-300 text-red-700 hover:bg-red-100"
              >
                {lang === 'ko' ? '닫기' : 'Close'}
              </Button>
            </div>
          ) : currentStep >= 3 ? (
            /* Done state: no box, just purple text */
            <div className="text-center py-2 text-purple-600 font-medium">
              {labels.step1Done}
            </div>
          ) : (
            /* Processing state: box with purple background */
            <div className="py-3 px-4 bg-purple-600 text-white rounded-lg flex items-center justify-center gap-2 text-sm font-medium">
              <Loader2 className="w-4 h-4 animate-spin" />
              {labels.step1Processing}
            </div>
          )}

          {/* Step 3: Preview Button */}
          <Button
            onClick={handleOpenPreview}
            disabled={!currentShareId}
            variant="outline"
            className="w-full py-4 font-medium text-base transition-all border-purple-300 bg-white hover:bg-purple-100 text-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
            data-testid="button-preview"
          >
            {labels.step3Button}
          </Button>

          {/* Checkboxes & Share Button */}
          <div className={`space-y-3 pt-2 transition-opacity ${!currentShareId ? 'opacity-50' : 'opacity-100'}`}>
            <div className="flex items-start gap-3">
              <Checkbox
                id="check-anon"
                checked={checkedAnonymization}
                onCheckedChange={(checked) => setCheckedAnonymization(!!checked)}
                disabled={!currentShareId}
                className="mt-1 border-purple-400 data-[state=checked]:bg-purple-600 data-[state=checked]:border-purple-600 data-[state=checked]:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                data-testid="checkbox-anonymization"
              />
              <label 
                htmlFor="check-anon" 
                className={`text-xs leading-relaxed whitespace-pre-line ${!currentShareId ? 'text-purple-400 cursor-not-allowed' : 'text-purple-700 cursor-pointer'}`}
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
                className="mt-1 border-purple-400 data-[state=checked]:bg-purple-600 data-[state=checked]:border-purple-600 data-[state=checked]:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                data-testid="checkbox-responsibility"
              />
              <label 
                htmlFor="check-resp" 
                className={`text-xs leading-relaxed whitespace-pre-line ${!currentShareId ? 'text-purple-400 cursor-not-allowed' : 'text-purple-700 cursor-pointer'}`}
              >
                {labels.check2}
              </label>
            </div>

            <Button
              onClick={handleCopyLink}
              disabled={!canCopy || isCopied}
              variant="outline"
              className={`w-full py-4 font-medium text-base transition-all border-purple-300 ${
                isCopied 
                  ? 'bg-emerald-600 hover:bg-emerald-600 text-white border-emerald-600'
                  : canCopy
                    ? 'bg-white hover:bg-purple-100 text-purple-700'
                    : 'bg-purple-100 text-purple-400 cursor-not-allowed'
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
