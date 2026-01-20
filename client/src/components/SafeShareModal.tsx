import { useState, useCallback, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, ShieldCheck, Eye, Copy, Check, AlertTriangle, Loader2 } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import type { CharacterMetadata } from '@shared/schema';

type SharePhase = 
  | 'applying'    // 익명화 보호 적용중...
  | 'applied'     // 익명화 완료
  | 'templating'  // 창작자 보호를 위한 안전 템플릿 변환 중
  | 'templated'   // 변환 완료 + 캐릭터 목록 + 미리보기 버튼
  | 'previewing'  // 미리보기 새 탭 열림 → "미리보기 확인 완료" 버튼 표시
  | 'previewed'   // 확인 완료 버튼 클릭 후 체크박스 표시
  | 'verified';   // 체크 완료 → 복사 버튼 활성화

const PHASE_CONFIG: Record<string, Record<SharePhase, { title: string; subtitle?: string }>> = {
  ko: {
    applying: { title: "익명화 보호 적용중...", subtitle: "잠시만 기다려주세요" },
    applied: { title: "익명화 완료", subtitle: "캐릭터 정보가 안전하게 마스킹되었습니다" },
    templating: { title: "창작자 보호를 위한 안전 템플릿 변환 중...", subtitle: "공유 링크를 생성하고 있습니다" },
    templated: { title: "창작자 보호를 위한 안전 템플릿 변환 완료", subtitle: "아래에서 미리보기를 확인해주세요" },
    previewing: { title: "미리보기 페이지가 열렸습니다", subtitle: "확인 후 아래 버튼을 눌러주세요" },
    previewed: { title: "미리보기 확인 완료", subtitle: "공유 전 아래 항목을 확인해주세요" },
    verified: { title: "공유 준비 완료", subtitle: "이제 안전하게 공유할 수 있습니다" }
  },
  en: {
    applying: { title: "Applying Anonymization...", subtitle: "Please wait a moment" },
    applied: { title: "Anonymization Complete", subtitle: "Character info has been safely masked" },
    templating: { title: "Converting to Safe Template...", subtitle: "Creating your share link" },
    templated: { title: "Safe Template Conversion Complete", subtitle: "Please verify the preview below" },
    previewing: { title: "Preview Page Opened", subtitle: "Click below after verifying" },
    previewed: { title: "Preview Confirmed", subtitle: "Please confirm the items below before sharing" },
    verified: { title: "Ready to Share", subtitle: "You can now share safely" }
  },
  ja: {
    applying: { title: "匿名化保護を適用中...", subtitle: "しばらくお待ちください" },
    applied: { title: "匿名化完了", subtitle: "キャラクター情報が安全にマスキングされました" },
    templating: { title: "安全テンプレートに変換中...", subtitle: "共有リンクを作成しています" },
    templated: { title: "安全テンプレート変換完了", subtitle: "以下でプレビューをご確認ください" },
    previewing: { title: "プレビューページが開きました", subtitle: "確認後、下のボタンを押してください" },
    previewed: { title: "プレビュー確認完了", subtitle: "共有前に以下の項目をご確認ください" },
    verified: { title: "共有準備完了", subtitle: "安全に共有できます" }
  },
  zh: {
    applying: { title: "正在应用匿名保护...", subtitle: "请稍候" },
    applied: { title: "匿名化完成", subtitle: "角色信息已安全掩码" },
    templating: { title: "正在转换为安全模板...", subtitle: "正在创建共享链接" },
    templated: { title: "安全模板转换完成", subtitle: "请确认下方预览" },
    previewing: { title: "预览页面已打开", subtitle: "确认后请点击下方按钮" },
    previewed: { title: "预览确认完成", subtitle: "分享前请确认以下项目" },
    verified: { title: "准备就绪", subtitle: "现在可以安全分享" }
  },
  es: {
    applying: { title: "Aplicando anonimización...", subtitle: "Por favor espere" },
    applied: { title: "Anonimización completada", subtitle: "La información ha sido enmascarada" },
    templating: { title: "Convirtiendo a plantilla segura...", subtitle: "Creando enlace" },
    templated: { title: "Conversión completada", subtitle: "Verifique la vista previa" },
    previewing: { title: "Página de vista previa abierta", subtitle: "Haga clic abajo después de verificar" },
    previewed: { title: "Vista previa confirmada", subtitle: "Confirme los elementos antes de compartir" },
    verified: { title: "Listo para compartir", subtitle: "Ahora puede compartir" }
  },
  pt: {
    applying: { title: "Aplicando anonimização...", subtitle: "Por favor aguarde" },
    applied: { title: "Anonimização concluída", subtitle: "Informações mascaradas com segurança" },
    templating: { title: "Convertendo para modelo seguro...", subtitle: "Criando link" },
    templated: { title: "Conversão concluída", subtitle: "Verifique a prévia abaixo" },
    previewing: { title: "Página de prévia aberta", subtitle: "Clique abaixo após verificar" },
    previewed: { title: "Prévia confirmada", subtitle: "Confirme os itens antes de compartilhar" },
    verified: { title: "Pronto para compartilhar", subtitle: "Agora pode compartilhar" }
  },
  tl: {
    applying: { title: "Inaapply ang anonymization...", subtitle: "Maghintay lamang" },
    applied: { title: "Kumpleto na ang anonymization", subtitle: "Na-mask na ang impormasyon" },
    templating: { title: "Kino-convert sa safe template...", subtitle: "Ginagawa ang link" },
    templated: { title: "Tapos na ang conversion", subtitle: "I-verify ang preview sa ibaba" },
    previewing: { title: "Bukas na ang preview page", subtitle: "I-click ang button pagkatapos i-verify" },
    previewed: { title: "Na-confirm na ang preview", subtitle: "I-confirm ang mga item bago mag-share" },
    verified: { title: "Handang i-share", subtitle: "Maaari nang i-share" }
  },
  th: {
    applying: { title: "กำลังใช้การปกปิด...", subtitle: "กรุณารอสักครู่" },
    applied: { title: "การปกปิดเสร็จสมบูรณ์", subtitle: "ข้อมูลถูกปกปิดอย่างปลอดภัย" },
    templating: { title: "กำลังแปลงเป็นเทมเพลตที่ปลอดภัย...", subtitle: "กำลังสร้างลิงก์" },
    templated: { title: "การแปลงเสร็จสมบูรณ์", subtitle: "กรุณาตรวจสอบตัวอย่างด้านล่าง" },
    previewing: { title: "เปิดหน้าตัวอย่างแล้ว", subtitle: "คลิกด้านล่างหลังจากยืนยัน" },
    previewed: { title: "ยืนยันตัวอย่างแล้ว", subtitle: "กรุณายืนยันรายการก่อนแชร์" },
    verified: { title: "พร้อมแชร์", subtitle: "ตอนนี้สามารถแชร์ได้อย่างปลอดภัย" }
  },
  hi: {
    applying: { title: "गुमनामी लागू हो रहा है...", subtitle: "कृपया प्रतीक्षा करें" },
    applied: { title: "गुमनामीकरण पूर्ण", subtitle: "जानकारी सुरक्षित रूप से छिपाई गई" },
    templating: { title: "सुरक्षित टेम्पलेट में परिवर्तित हो रहा है...", subtitle: "लिंक बना रहा है" },
    templated: { title: "रूपांतरण पूर्ण", subtitle: "नीचे पूर्वावलोकन सत्यापित करें" },
    previewing: { title: "पूर्वावलोकन पृष्ठ खुला", subtitle: "सत्यापित करने के बाद नीचे क्लिक करें" },
    previewed: { title: "पूर्वावलोकन पुष्टि", subtitle: "साझा करने से पहले आइटम की पुष्टि करें" },
    verified: { title: "साझा करने के लिए तैयार", subtitle: "अब सुरक्षित रूप से साझा कर सकते हैं" }
  },
  ru: {
    applying: { title: "Применение анонимизации...", subtitle: "Пожалуйста, подождите" },
    applied: { title: "Анонимизация завершена", subtitle: "Информация безопасно скрыта" },
    templating: { title: "Преобразование в безопасный шаблон...", subtitle: "Создание ссылки" },
    templated: { title: "Преобразование завершено", subtitle: "Проверьте предварительный просмотр" },
    previewing: { title: "Страница предпросмотра открыта", subtitle: "Нажмите ниже после проверки" },
    previewed: { title: "Предпросмотр подтвержден", subtitle: "Подтвердите пункты перед отправкой" },
    verified: { title: "Готово к отправке", subtitle: "Теперь можно безопасно поделиться" }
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
}> = {
  ko: {
    check1: "[필수] 익명화된 페이지를 최종 확인하였으며, 식별 정보가 포함되지 않았음을 확인합니다.",
    check2: "[필수] 콘텐츠 배포 책임은 본인에게 있으며, myDelu는 기술 도구만을 제공함을 인지합니다.",
    preview: "익명화된 공유 페이지 미리보기",
    previewConfirm: "미리보기 확인 완료",
    copy: "URL 링크 복사하기",
    copied: "복사 완료!",
    disclaimer: "본 서비스는 기술적 보호 도구를 제공하며, 배포 책임은 작성자에게 귀속됩니다.",
    protectedChars: "보호 대상 캐릭터"
  },
  en: {
    check1: "[Required] I have verified the masked page and confirm no identifying info remains.",
    check2: "[Required] I acknowledge that distribution responsibility lies with the author.",
    preview: "Preview Masked Share Page",
    previewConfirm: "Preview Confirmed",
    copy: "Copy Share Link",
    copied: "Copied!",
    disclaimer: "myDelu provides technical tools; distribution liability belongs to the author.",
    protectedChars: "Protected Characters"
  },
  ja: {
    check1: "[必須] 匿名化されたページを確認し、識別情報が含まれていないことを確認します。",
    check2: "[必須] コンテンツ配布の責任は本人にあり、myDeluは技術ツールのみを提供することを承諾します。",
    preview: "匿名化された共有ページのプレビュー",
    previewConfirm: "プレビュー確認完了",
    copy: "共有リンクをコピー",
    copied: "コピー完了!",
    disclaimer: "本サービスは技術的保護ツールを提供し、配布の責任は作者に帰属します。",
    protectedChars: "保護対象キャラクター"
  },
  zh: {
    check1: "[必选] 我已确认匿名化页面，并确保不包含任何身份识别信息。",
    check2: "[必选] 我了解分发责任由作者承担，myDelu 仅提供技术工具。",
    preview: "预览匿名化共享页面",
    previewConfirm: "预览确认完成",
    copy: "复制共享链接",
    copied: "已复制!",
    disclaimer: "本服务提供技术保护工具，分发责任归属于创作者。",
    protectedChars: "受保护角色"
  },
  es: {
    check1: "[Obligatorio] He verificado la página y confirmo que no hay información identificable.",
    check2: "[Obligatorio] Acepto que la responsabilidad de distribución recae en el autor.",
    preview: "Vista previa de página compartida",
    previewConfirm: "Vista previa confirmada",
    copy: "Copiar enlace",
    copied: "¡Copiado!",
    disclaimer: "myDelu proporciona herramientas técnicas; la responsabilidad es del autor.",
    protectedChars: "Personajes protegidos"
  },
  pt: {
    check1: "[Obrigatório] Verifiquei a página e confirmo que não há informações identificáveis.",
    check2: "[Obrigatório] Reconheço que a responsabilidade de distribuição é do autor.",
    preview: "Prévia da página compartilhada",
    previewConfirm: "Prévia confirmada",
    copy: "Copiar link",
    copied: "Copiado!",
    disclaimer: "O myDelu fornece ferramentas técnicas; a responsabilidade é do autor.",
    protectedChars: "Personagens protegidos"
  },
  tl: {
    check1: "[Required] Na-verify ko ang page at kumpirmadong walang identifying info.",
    check2: "[Required] Kinikilala ko na ang responsibilidad sa pamamahagi ay nasa may-akda.",
    preview: "I-preview ang Masked Page",
    previewConfirm: "Na-confirm na ang Preview",
    copy: "Kopyahin ang Share Link",
    copied: "Nakopya!",
    disclaimer: "Nagbibigay ang myDelu ng technical tools; responsibilidad ng may-akda ang pamamahagi.",
    protectedChars: "Mga protektadong karakter"
  },
  th: {
    check1: "[จำเป็น] ฉันได้ตรวจสอบหน้าเว็บแล้วและยืนยันว่าไม่มีข้อมูลระบุตัวตน",
    check2: "[จำเป็น] ฉันยอมรับว่าความรับผิดชอบในการเผยแพร่อยู่ที่ผู้เขียน",
    preview: "ดูตัวอย่างหน้าแชร์ที่ปิดบังข้อมูล",
    previewConfirm: "ยืนยันตัวอย่างแล้ว",
    copy: "คัดลอกลิงก์แชร์",
    copied: "คัดลอกแล้ว!",
    disclaimer: "myDelu ให้บริการเครื่องมือทางเทคนิค ความรับผิดชอบอยู่ที่ผู้สร้าง",
    protectedChars: "ตัวละครที่ได้รับการปกป้อง"
  },
  hi: {
    check1: "[अनिवार्य] मैंने पेज की पुष्टि कर ली है कि कोई पहचान योग्य जानकारी नहीं है।",
    check2: "[अनिवार्य] मैं स्वीकार करता हूँ कि वितरण की जिम्मेदारी लेखक की है।",
    preview: "शेयर पेज का पूर्वावलोकन करें",
    previewConfirm: "पूर्वावलोकन पुष्टि",
    copy: "शेयर लिंक कॉपी करें",
    copied: "कॉपी हो गया!",
    disclaimer: "myDelu तकनीकी उपकरण प्रदान करता है; वितरण जिम्मेदारी लेखक की है।",
    protectedChars: "संरक्षित पात्र"
  },
  ru: {
    check1: "[Обязательно] Я проверил страницу и подтверждаю отсутствие личных данных.",
    check2: "[Обязательно] Я признаю, что ответственность за распространение несет автор.",
    preview: "Предпросмотр страницы",
    previewConfirm: "Предпросмотр подтвержден",
    copy: "Копировать ссылку",
    copied: "Скопировано!",
    disclaimer: "myDelu предоставляет инструменты; ответственность несет автор.",
    protectedChars: "Защищенные персонажи"
  }
};

function detectLanguage(): string {
  const browserLang = navigator.language?.toLowerCase() || 'en';
  const langCode = browserLang.split('-')[0];
  return PHASE_CONFIG[langCode] ? langCode : 'en';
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
  const phaseConfig = PHASE_CONFIG[lang];
  const labels = LABELS[lang] || LABELS.en;
  
  const [phase, setPhase] = useState<SharePhase>('applying');
  const [checkedAnonymization, setCheckedAnonymization] = useState(false);
  const [checkedResponsibility, setCheckedResponsibility] = useState(false);
  const [currentShareId, setCurrentShareId] = useState<string | null>(shareId || null);
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (shareId) {
      setCurrentShareId(shareId);
    }
  }, [shareId]);

  useEffect(() => {
    if (!isOpen) {
      setPhase('applying');
      setCheckedAnonymization(false);
      setCheckedResponsibility(false);
      setIsCopied(false);
      setCurrentShareId(shareId || null);
    }
  }, [isOpen, shareId]);

  useEffect(() => {
    if (phase === 'previewed' && checkedAnonymization && checkedResponsibility) {
      setPhase('verified');
    } else if (phase === 'verified' && (!checkedAnonymization || !checkedResponsibility)) {
      setPhase('previewed');
    }
  }, [checkedAnonymization, checkedResponsibility, phase]);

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

  useEffect(() => {
    if (!isOpen) return;
    
    const runPhaseSequence = async () => {
      setPhase('applying');
      await new Promise(r => setTimeout(r, 800));
      
      setPhase('applied');
      await new Promise(r => setTimeout(r, 600));
      
      setPhase('templating');
      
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
      
      await new Promise(r => setTimeout(r, 400));
      setPhase('templated');
    };
    
    runPhaseSequence();
  }, [isOpen]);

  const handleOpenPreview = useCallback(() => {
    if (!currentShareId) return;
    const url = previewUrl || `/share/${currentShareId}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    setPhase('previewing');
  }, [currentShareId, previewUrl]);

  const handleConfirmPreview = useCallback(() => {
    setPhase('previewed');
  }, []);

  const handleCopyLink = useCallback(async () => {
    if (phase !== 'verified' || !currentShareId) return;
    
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
  }, [phase, currentShareId, checkedAnonymization, checkedResponsibility, toast, lang, labels, onClose]);

  const currentConfig = phaseConfig[phase];
  const isLoading = phase === 'applying' || phase === 'templating';

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md bg-gradient-to-b from-slate-900 via-slate-900 to-purple-950/30 border border-purple-500/40 text-white max-h-[90vh] overflow-hidden shadow-[0_0_40px_rgba(147,51,234,0.15)] flex flex-col p-0">
        <div className="p-6 pb-0 flex-shrink-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={phase}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.3 }}
              className="space-y-3"
            >
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(147,51,234,0.5)] ${
                  isLoading 
                    ? 'bg-gradient-to-br from-amber-500 to-orange-600' 
                    : phase === 'verified'
                      ? 'bg-gradient-to-br from-emerald-500 to-green-600'
                      : 'bg-gradient-to-br from-purple-500 to-indigo-600'
                }`}>
                  {isLoading ? (
                    <Loader2 className="w-6 h-6 text-white animate-spin" />
                  ) : (
                    <ShieldCheck className="w-6 h-6 text-white" />
                  )}
                </div>
                <div className="flex-1">
                  <h2 className="text-lg font-bold text-white leading-tight">
                    {currentConfig.title}
                  </h2>
                  {currentConfig.subtitle && (
                    <p className="text-sm text-slate-400 mt-1">
                      {currentConfig.subtitle}
                    </p>
                  )}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex-1 overflow-y-auto p-6 pt-4 space-y-4">
          <AnimatePresence mode="popLayout">
            {phase === 'verified' && (
              <motion.div
                key="copy-button"
                initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                animate={{ opacity: 1, height: 'auto', marginBottom: 16 }}
                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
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

            {(phase === 'previewed' || phase === 'verified') && (
              <motion.div
                key="checkboxes"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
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
              </motion.div>
            )}

            {phase === 'templated' && (
              <motion.div
                key="preview-button"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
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
                      {lang === 'ko' ? "공유 링크 생성 중..." : "Creating share link..."}
                    </>
                  ) : (
                    <>
                      <Eye className="w-5 h-5 mr-2" />
                      {labels.preview}
                    </>
                  )}
                </Button>
              </motion.div>
            )}

            {phase === 'previewing' && (
              <motion.div
                key="confirm-preview-button"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
              >
                <Button
                  onClick={handleConfirmPreview}
                  className="w-full py-6 border-2 border-emerald-500/50 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.2)]"
                  variant="outline"
                  data-testid="button-confirm-preview"
                >
                  <Check className="w-5 h-5 mr-2" />
                  {labels.previewConfirm}
                </Button>
              </motion.div>
            )}

            {(phase === 'previewed' || phase === 'verified') && (
              <motion.div
                key="preview-confirmed-badge"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center justify-center gap-2 py-2 text-emerald-400 text-sm bg-emerald-500/10 rounded-lg border border-emerald-500/20"
              >
                <Check className="w-4 h-4" />
                <span>{labels.previewConfirm}</span>
              </motion.div>
            )}

            {characterMappings.length > 0 && (phase === 'templated' || phase === 'previewing' || phase === 'previewed' || phase === 'verified') && (
              <motion.div
                key="char-list"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="bg-slate-800/30 rounded-lg p-4 space-y-3 border border-slate-700/50 max-h-[180px] overflow-y-auto"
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
