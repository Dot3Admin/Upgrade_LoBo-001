import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { AlertTriangle, Send, X } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { CountryCode, COUNTRY_CONFIGS } from '@/lib/countryConfig';

// 🌐 다국어 신고 사유 및 UI 텍스트
const REPORT_TRANSLATIONS: Record<string, {
  title: string;
  description: string;
  reasons: {
    pornography: string;
    violence: string;
    copyright: string;
    defamation: string;
    other: string;
  };
  detailPlaceholder: string;
  submitButton: string;
  cancelButton: string;
  successMessage: string;
  errorMessage: string;
}> = {
  ko: {
    title: '콘텐츠 신고',
    description: '부적절한 콘텐츠를 신고해 주세요. 검토 후 조치하겠습니다.',
    reasons: {
      pornography: '음란물',
      violence: '폭력성',
      copyright: '저작권 침해',
      defamation: '명예훼손',
      other: '기타',
    },
    detailPlaceholder: '상세한 신고 사유를 입력해 주세요 (선택사항)',
    submitButton: '신고하기',
    cancelButton: '취소',
    successMessage: '신고가 접수되었습니다. 깨끗한 커뮤니티를 위해 노력하겠습니다.',
    errorMessage: '신고 접수에 실패했습니다. 잠시 후 다시 시도해 주세요.',
  },
  en: {
    title: 'Report Content',
    description: 'Please report inappropriate content. We will review and take action.',
    reasons: {
      pornography: 'Pornography',
      violence: 'Violence',
      copyright: 'Copyright Infringement',
      defamation: 'Defamation',
      other: 'Other',
    },
    detailPlaceholder: 'Please provide additional details (optional)',
    submitButton: 'Submit Report',
    cancelButton: 'Cancel',
    successMessage: 'Your report has been submitted. We are committed to maintaining a clean community.',
    errorMessage: 'Failed to submit report. Please try again later.',
  },
  jp: {
    title: 'コンテンツを報告',
    description: '不適切なコンテンツを報告してください。確認後、対応いたします。',
    reasons: {
      pornography: 'ポルノ',
      violence: '暴力',
      copyright: '著作権侵害',
      defamation: '名誉毀損',
      other: 'その他',
    },
    detailPlaceholder: '詳細な報告理由を入力してください（任意）',
    submitButton: '報告する',
    cancelButton: 'キャンセル',
    successMessage: '報告が受理されました。クリーンなコミュニティのために努力いたします。',
    errorMessage: '報告の送信に失敗しました。しばらくしてから再度お試しください。',
  },
  es: {
    title: 'Reportar Contenido',
    description: 'Por favor, reporta el contenido inapropiado. Lo revisaremos y tomaremos medidas.',
    reasons: {
      pornography: 'Pornografía',
      violence: 'Violencia',
      copyright: 'Infracción de Derechos de Autor',
      defamation: 'Difamación',
      other: 'Otro',
    },
    detailPlaceholder: 'Por favor, proporciona detalles adicionales (opcional)',
    submitButton: 'Enviar Reporte',
    cancelButton: 'Cancelar',
    successMessage: 'Tu reporte ha sido enviado. Estamos comprometidos con mantener una comunidad limpia.',
    errorMessage: 'Error al enviar el reporte. Por favor, inténtalo de nuevo más tarde.',
  },
  pt: {
    title: 'Denunciar Conteúdo',
    description: 'Por favor, denuncie conteúdo inadequado. Analisaremos e tomaremos providências.',
    reasons: {
      pornography: 'Pornografia',
      violence: 'Violência',
      copyright: 'Violação de Direitos Autorais',
      defamation: 'Difamação',
      other: 'Outro',
    },
    detailPlaceholder: 'Por favor, forneça detalhes adicionais (opcional)',
    submitButton: 'Enviar Denúncia',
    cancelButton: 'Cancelar',
    successMessage: 'Sua denúncia foi enviada. Estamos comprometidos em manter uma comunidade limpa.',
    errorMessage: 'Falha ao enviar a denúncia. Por favor, tente novamente mais tarde.',
  },
  ph: {
    title: 'Iulat ang Nilalaman',
    description: 'Mangyaring iulat ang hindi naaangkop na nilalaman. Susuriin namin at magsasagawa ng aksyon.',
    reasons: {
      pornography: 'Pornograpiya',
      violence: 'Karahasan',
      copyright: 'Paglabag sa Copyright',
      defamation: 'Paninirang-puri',
      other: 'Iba pa',
    },
    detailPlaceholder: 'Mangyaring magbigay ng karagdagang detalye (opsyonal)',
    submitButton: 'Isumite ang Ulat',
    cancelButton: 'Kanselahin',
    successMessage: 'Naisumite na ang iyong ulat. Nakatuon kami sa pagpapanatili ng malinis na komunidad.',
    errorMessage: 'Hindi naisumite ang ulat. Mangyaring subukan muli mamaya.',
  },
  zh: {
    title: '举报内容',
    description: '请举报不当内容。我们将审核并采取措施。',
    reasons: {
      pornography: '色情内容',
      violence: '暴力内容',
      copyright: '侵犯版权',
      defamation: '诽谤',
      other: '其他',
    },
    detailPlaceholder: '请提供详细信息（可选）',
    submitButton: '提交举报',
    cancelButton: '取消',
    successMessage: '您的举报已提交。我们致力于维护一个干净的社区。',
    errorMessage: '提交举报失败。请稍后再试。',
  },
  th: {
    title: 'รายงานเนื้อหา',
    description: 'กรุณารายงานเนื้อหาที่ไม่เหมาะสม เราจะตรวจสอบและดำเนินการ',
    reasons: {
      pornography: 'สื่อลามก',
      violence: 'ความรุนแรง',
      copyright: 'ละเมิดลิขสิทธิ์',
      defamation: 'หมิ่นประมาท',
      other: 'อื่นๆ',
    },
    detailPlaceholder: 'กรุณาให้รายละเอียดเพิ่มเติม (ไม่บังคับ)',
    submitButton: 'ส่งรายงาน',
    cancelButton: 'ยกเลิก',
    successMessage: 'รายงานของคุณได้รับการส่งแล้ว เรามุ่งมั่นที่จะรักษาชุมชนให้สะอาด',
    errorMessage: 'ไม่สามารถส่งรายงานได้ กรุณาลองอีกครั้งในภายหลัง',
  },
  hi: {
    title: 'सामग्री की रिपोर्ट करें',
    description: 'कृपया अनुचित सामग्री की रिपोर्ट करें। हम समीक्षा करेंगे और कार्रवाई करेंगे।',
    reasons: {
      pornography: 'अश्लील सामग्री',
      violence: 'हिंसा',
      copyright: 'कॉपीराइट उल्लंघन',
      defamation: 'मानहानि',
      other: 'अन्य',
    },
    detailPlaceholder: 'कृपया अतिरिक्त विवरण प्रदान करें (वैकल्पिक)',
    submitButton: 'रिपोर्ट सबमिट करें',
    cancelButton: 'रद्द करें',
    successMessage: 'आपकी रिपोर्ट सबमिट कर दी गई है। हम एक स्वच्छ समुदाय बनाए रखने के लिए प्रतिबद्ध हैं।',
    errorMessage: 'रिपोर्ट सबमिट करने में विफल। कृपया बाद में पुनः प्रयास करें।',
  },
  ru: {
    title: 'Пожаловаться на контент',
    description: 'Пожалуйста, сообщите о неприемлемом контенте. Мы рассмотрим и примем меры.',
    reasons: {
      pornography: 'Порнография',
      violence: 'Насилие',
      copyright: 'Нарушение авторских прав',
      defamation: 'Клевета',
      other: 'Другое',
    },
    detailPlaceholder: 'Пожалуйста, предоставьте дополнительные детали (необязательно)',
    submitButton: 'Отправить жалобу',
    cancelButton: 'Отмена',
    successMessage: 'Ваша жалоба отправлена. Мы стремимся поддерживать чистое сообщество.',
    errorMessage: 'Не удалось отправить жалобу. Пожалуйста, попробуйте позже.',
  },
};

// 언어 코드 매핑 (CountryCode -> 번역 키)
const LANGUAGE_MAP: Record<CountryCode, string> = {
  kr: 'ko',
  us: 'en',
  jp: 'jp',
  es: 'es',
  pt: 'pt',
  ph: 'ph',
  cn: 'zh',
  th: 'th',
  in: 'hi',
  ru: 'ru',
};

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  sharedPageId: string;
  snapshot?: any;
  language?: CountryCode;
}

export function ReportModal({ isOpen, onClose, sharedPageId, snapshot, language = 'us' }: ReportModalProps) {
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [reasonDetail, setReasonDetail] = useState('');
  const { toast } = useToast();

  // 언어별 번역 가져오기
  const langKey = LANGUAGE_MAP[language] || 'en';
  const t = REPORT_TRANSLATIONS[langKey] || REPORT_TRANSLATIONS['en'];

  // 위치 정보 가져오기
  const getLocationInfo = async () => {
    try {
      // localStorage에서 기존 위치 정보 확인
      const storedCountry = localStorage.getItem('selectedCountry') as CountryCode | null;
      const storedCity = localStorage.getItem('detectedCity');
      
      return {
        country: storedCountry || 'unknown',
        city: storedCity || 'unknown',
        cookieId: localStorage.getItem('summon_author_uuid_v2') || localStorage.getItem('summon_author_uuid') || 'anonymous',
      };
    } catch (error) {
      return {
        country: 'unknown',
        city: 'unknown',
        cookieId: 'anonymous',
      };
    }
  };

  // 신고 제출 mutation
  const reportMutation = useMutation({
    mutationFn: async (data: { 
      sharedPageId: string; 
      reason: string; 
      reasonDetail: string; 
      snapshot: any;
      reporterInfo: any;
    }) => {
      return await apiRequest('POST', '/api/reports', data);
    },
    onSuccess: async (response) => {
      const data = await response.json();
      
      // GA4 이벤트 발생
      if (typeof window !== 'undefined' && (window as any).gtag) {
        (window as any).gtag('event', 'report_submitted', {
          report_id: data.reportId,
          reason: selectedReason,
          shared_page_id: sharedPageId,
        });
      }

      toast({
        title: '✓',
        description: t.successMessage,
        duration: 5000,
      });

      // 폼 초기화 및 모달 닫기
      setSelectedReason('');
      setReasonDetail('');
      onClose();
    },
    onError: () => {
      toast({
        title: '⚠',
        description: t.errorMessage,
        variant: 'destructive',
        duration: 5000,
      });
    },
  });

  const handleSubmit = async () => {
    if (!selectedReason) return;

    const reporterInfo = await getLocationInfo();

    reportMutation.mutate({
      sharedPageId,
      reason: selectedReason,
      reasonDetail,
      snapshot,
      reporterInfo,
    });
  };

  const reasonOptions = [
    { value: 'pornography', label: t.reasons.pornography },
    { value: 'violence', label: t.reasons.violence },
    { value: 'copyright', label: t.reasons.copyright },
    { value: 'defamation', label: t.reasons.defamation },
    { value: 'other', label: t.reasons.other },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700 max-w-md" data-testid="report-modal">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            {t.title}
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            {t.description}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <RadioGroup 
            value={selectedReason} 
            onValueChange={setSelectedReason}
            className="space-y-2"
          >
            {reasonOptions.map((option) => (
              <div 
                key={option.value} 
                className="flex items-center space-x-3 p-3 rounded-lg bg-slate-800/50 hover:bg-slate-800 transition-colors cursor-pointer"
                onClick={() => setSelectedReason(option.value)}
              >
                <RadioGroupItem 
                  value={option.value} 
                  id={option.value}
                  className="border-slate-500 text-cyan-400"
                  data-testid={`report-reason-${option.value}`}
                />
                <Label 
                  htmlFor={option.value} 
                  className="text-slate-200 cursor-pointer flex-1"
                >
                  {option.label}
                </Label>
              </div>
            ))}
          </RadioGroup>

          <Textarea
            placeholder={t.detailPlaceholder}
            value={reasonDetail}
            onChange={(e) => setReasonDetail(e.target.value)}
            className="bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-500 min-h-[80px]"
            data-testid="report-detail-input"
          />

          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              onClick={onClose}
              className="flex-1 border-slate-600 text-slate-300 hover:bg-slate-800"
              data-testid="report-cancel-button"
            >
              <X className="w-4 h-4 mr-2" />
              {t.cancelButton}
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!selectedReason || reportMutation.isPending}
              className="flex-1 bg-red-600 hover:bg-red-500 text-white disabled:opacity-50"
              data-testid="report-submit-button"
            >
              {reportMutation.isPending ? (
                <span className="animate-spin mr-2">⏳</span>
              ) : (
                <Send className="w-4 h-4 mr-2" />
              )}
              {t.submitButton}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
