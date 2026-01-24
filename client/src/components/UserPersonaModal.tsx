import { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { User, Save, Trash2 } from 'lucide-react';
import { useUserPersona } from '@/hooks/useUserPersona';
import { useToast } from '@/hooks/use-toast';
import { useTranslation } from 'react-i18next';

/**
 * 🚀 GA4: 프로필 설정 여정 추적
 */
const trackProfileStarted = (): void => {
  if (typeof window === 'undefined' || !(window as any).gtag) return;
  (window as any).gtag('event', 'profile_started', {
    'summon_visitor_id': localStorage.getItem('summon_visitor_id'),
    'platform_name': 'myDelu_web'
  });
  console.log("✅ [GA4] 프로필 설정 시작 추적");
};

const trackProfileSetupSave = (isCustomName: boolean): void => {
  if (typeof window === 'undefined' || !(window as any).gtag) return;
  (window as any).gtag('event', 'profile_setup_save', {
    'summon_visitor_id': localStorage.getItem('summon_visitor_id'),
    'pen_name_status': isCustomName ? 'custom' : 'default',
    'is_profile_completed': 'true'
  });
  console.log("✅ [GA4] 프로필 설정 저장 추적");
};

const trackProfileAbandoned = (timeSpentSeconds: number): void => {
  if (typeof window === 'undefined' || !(window as any).gtag) return;
  (window as any).gtag('event', 'profile_abandoned', {
    'summon_visitor_id': localStorage.getItem('summon_visitor_id'),
    'time_spent': timeSpentSeconds,
    'drop_off_reason': 'inactivity_or_exit'
  });
  console.log("✅ [GA4] 프로필 설정 이탈 추적:", timeSpentSeconds, "초");
};

interface UserPersonaModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const translations: Record<string, {
  title: string;
  description: string;
  aliasLabel: string;
  aliasPlaceholder: string;
  descriptionLabel: string;
  descriptionPlaceholder: string;
  save: string;
  delete: string;
  enterName: string;
  enterNameDesc: string;
  profileSaved: string;
  profileSavedDesc: string;
  profileDeleted: string;
  profileDeletedDesc: string;
}> = {
  ko: {
    title: '내 프로필 설정',
    description: '시나리오에서 "나"로 참여할 때 사용할 프로필을 설정하세요.',
    aliasLabel: '이름 (별명)',
    aliasPlaceholder: '예: 민수, Alex, 나',
    descriptionLabel: '상세 자기소개 (선택)',
    descriptionPlaceholder: '예: 30대 개발자, 논리적인 말투 선호, INTJ, 커피를 좋아함',
    save: '저장',
    delete: '삭제',
    enterName: '이름을 입력해주세요',
    enterNameDesc: '"나"로 사용할 이름(별명)을 입력해주세요.',
    profileSaved: '프로필 저장됨',
    profileSavedDesc: '프로필이 저장되었습니다.',
    profileDeleted: '프로필 삭제됨',
    profileDeletedDesc: '내 프로필 정보가 삭제되었습니다.',
  },
  en: {
    title: 'My Profile Settings',
    description: 'Set up your profile to use as "me" in scenarios.',
    aliasLabel: 'Name (Nickname)',
    aliasPlaceholder: 'e.g., John, Alex, Me',
    descriptionLabel: 'Detailed Bio (Optional)',
    descriptionPlaceholder: 'e.g., 30s developer, prefer logical speech, INTJ, loves coffee',
    save: 'Save',
    delete: 'Delete',
    enterName: 'Please enter a name',
    enterNameDesc: 'Please enter a name (nickname) to use as "me".',
    profileSaved: 'Profile Saved',
    profileSavedDesc: 'Your profile has been saved.',
    profileDeleted: 'Profile Deleted',
    profileDeletedDesc: 'Your profile has been deleted.',
  },
  jp: {
    title: 'マイプロフィール設定',
    description: 'シナリオで「私」として参加する際に使用するプロフィールを設定してください。',
    aliasLabel: '名前（ニックネーム）',
    aliasPlaceholder: '例：太郎、Alex、私',
    descriptionLabel: '詳細な自己紹介（任意）',
    descriptionPlaceholder: '例：30代開発者、論理的な話し方を好む、INTJ、コーヒーが好き',
    save: '保存',
    delete: '削除',
    enterName: '名前を入力してください',
    enterNameDesc: '「私」として使用する名前（ニックネーム）を入力してください。',
    profileSaved: 'プロフィール保存完了',
    profileSavedDesc: 'プロフィールが保存されました。',
    profileDeleted: 'プロフィール削除完了',
    profileDeletedDesc: 'プロフィールが削除されました。',
  },
  zh: {
    title: '我的个人资料设置',
    description: '设置在场景中作为"我"参与时使用的个人资料。',
    aliasLabel: '名字（昵称）',
    aliasPlaceholder: '例：小明、Alex、我',
    descriptionLabel: '详细自我介绍（可选）',
    descriptionPlaceholder: '例：30岁开发者，喜欢逻辑性的说话方式，INTJ，喜欢咖啡',
    save: '保存',
    delete: '删除',
    enterName: '请输入名字',
    enterNameDesc: '请输入作为"我"使用的名字（昵称）。',
    profileSaved: '个人资料已保存',
    profileSavedDesc: '您的个人资料已保存。',
    profileDeleted: '个人资料已删除',
    profileDeletedDesc: '您的个人资料已删除。',
  },
  es: {
    title: 'Configuración de Mi Perfil',
    description: 'Configura tu perfil para usarlo como "yo" en los escenarios.',
    aliasLabel: 'Nombre (Apodo)',
    aliasPlaceholder: 'ej: Juan, Alex, Yo',
    descriptionLabel: 'Biografía Detallada (Opcional)',
    descriptionPlaceholder: 'ej: Desarrollador de 30s, prefiere hablar lógicamente, INTJ, ama el café',
    save: 'Guardar',
    delete: 'Eliminar',
    enterName: 'Por favor ingresa un nombre',
    enterNameDesc: 'Por favor ingresa un nombre (apodo) para usar como "yo".',
    profileSaved: 'Perfil Guardado',
    profileSavedDesc: 'Tu perfil ha sido guardado.',
    profileDeleted: 'Perfil Eliminado',
    profileDeletedDesc: 'Tu perfil ha sido eliminado.',
  },
  pt: {
    title: 'Configurações do Meu Perfil',
    description: 'Configure seu perfil para usar como "eu" nos cenários.',
    aliasLabel: 'Nome (Apelido)',
    aliasPlaceholder: 'ex: João, Alex, Eu',
    descriptionLabel: 'Biografia Detalhada (Opcional)',
    descriptionPlaceholder: 'ex: Desenvolvedor de 30 anos, prefere falar logicamente, INTJ, ama café',
    save: 'Salvar',
    delete: 'Excluir',
    enterName: 'Por favor insira um nome',
    enterNameDesc: 'Por favor insira um nome (apelido) para usar como "eu".',
    profileSaved: 'Perfil Salvo',
    profileSavedDesc: 'Seu perfil foi salvo.',
    profileDeleted: 'Perfil Excluído',
    profileDeletedDesc: 'Seu perfil foi excluído.',
  },
  ph: {
    title: 'My Profile Settings',
    description: 'Set up your profile to use as "me" in scenarios.',
    aliasLabel: 'Name (Nickname)',
    aliasPlaceholder: 'e.g., Juan, Alex, Me',
    descriptionLabel: 'Detailed Bio (Optional)',
    descriptionPlaceholder: 'e.g., 30s developer, prefer logical speech, INTJ, loves coffee',
    save: 'Save',
    delete: 'Delete',
    enterName: 'Please enter a name',
    enterNameDesc: 'Please enter a name (nickname) to use as "me".',
    profileSaved: 'Profile Saved',
    profileSavedDesc: 'Your profile has been saved.',
    profileDeleted: 'Profile Deleted',
    profileDeletedDesc: 'Your profile has been deleted.',
  },
  th: {
    title: 'ตั้งค่าโปรไฟล์ของฉัน',
    description: 'ตั้งค่าโปรไฟล์เพื่อใช้เป็น "ฉัน" ในสถานการณ์',
    aliasLabel: 'ชื่อ (ชื่อเล่น)',
    aliasPlaceholder: 'เช่น: มานะ, Alex, ฉัน',
    descriptionLabel: 'ประวัติโดยละเอียด (ไม่บังคับ)',
    descriptionPlaceholder: 'เช่น: นักพัฒนาอายุ 30, ชอบพูดแบบมีตรรกะ, INTJ, ชอบกาแฟ',
    save: 'บันทึก',
    delete: 'ลบ',
    enterName: 'กรุณาใส่ชื่อ',
    enterNameDesc: 'กรุณาใส่ชื่อ (ชื่อเล่น) เพื่อใช้เป็น "ฉัน"',
    profileSaved: 'บันทึกโปรไฟล์แล้ว',
    profileSavedDesc: 'โปรไฟล์ของคุณถูกบันทึกแล้ว',
    profileDeleted: 'ลบโปรไฟล์แล้ว',
    profileDeletedDesc: 'โปรไฟล์ของคุณถูกลบแล้ว',
  },
  hi: {
    title: 'मेरी प्रोफ़ाइल सेटिंग्स',
    description: 'परिदृश्यों में "मैं" के रूप में उपयोग करने के लिए अपनी प्रोफ़ाइल सेट करें।',
    aliasLabel: 'नाम (उपनाम)',
    aliasPlaceholder: 'उदा: राहुल, Alex, मैं',
    descriptionLabel: 'विस्तृत परिचय (वैकल्पिक)',
    descriptionPlaceholder: 'उदा: 30 के दशक के डेवलपर, तार्किक भाषण पसंद करते हैं, INTJ, कॉफी पसंद है',
    save: 'सहेजें',
    delete: 'हटाएं',
    enterName: 'कृपया एक नाम दर्ज करें',
    enterNameDesc: '"मैं" के रूप में उपयोग करने के लिए कृपया एक नाम (उपनाम) दर्ज करें।',
    profileSaved: 'प्रोफ़ाइल सहेजी गई',
    profileSavedDesc: 'आपकी प्रोफ़ाइल सहेज दी गई है।',
    profileDeleted: 'प्रोफ़ाइल हटाई गई',
    profileDeletedDesc: 'आपकी प्रोफ़ाइल हटा दी गई है।',
  },
  ru: {
    title: 'Настройки моего профиля',
    description: 'Настройте свой профиль для использования в качестве "меня" в сценариях.',
    aliasLabel: 'Имя (Никнейм)',
    aliasPlaceholder: 'напр.: Иван, Alex, Я',
    descriptionLabel: 'Подробная биография (Необязательно)',
    descriptionPlaceholder: 'напр.: Разработчик 30 лет, предпочитаю логичную речь, INTJ, люблю кофе',
    save: 'Сохранить',
    delete: 'Удалить',
    enterName: 'Пожалуйста, введите имя',
    enterNameDesc: 'Пожалуйста, введите имя (никнейм) для использования как "я".',
    profileSaved: 'Профиль сохранён',
    profileSavedDesc: 'Ваш профиль был сохранён.',
    profileDeleted: 'Профиль удалён',
    profileDeletedDesc: 'Ваш профиль был удалён.',
  },
};

export function UserPersonaModal({ open, onOpenChange }: UserPersonaModalProps) {
  const { persona, setPersona, clearPersona, hasPersona } = useUserPersona();
  const { toast } = useToast();
  const { i18n } = useTranslation();
  
  const [alias, setAlias] = useState('');
  const [description, setDescription] = useState('');

  const openTimeRef = useRef<number>(0);
  const savedRef = useRef<boolean>(false);

  const currentLang = i18n.language?.substring(0, 2) || 'en';
  const t = translations[currentLang] || translations.en;

  useEffect(() => {
    if (open) {
      setAlias(persona.alias);
      setDescription(persona.description);
      openTimeRef.current = Date.now();
      savedRef.current = false;
      trackProfileStarted();
    } else {
      if (openTimeRef.current > 0 && !savedRef.current) {
        const timeSpent = Math.floor((Date.now() - openTimeRef.current) / 1000);
        if (timeSpent > 0) {
          trackProfileAbandoned(timeSpent);
        }
      }
    }
  }, [open, persona]);

  const handleSave = () => {
    if (!alias.trim()) {
      toast({
        title: t.enterName,
        description: t.enterNameDesc,
        variant: 'destructive',
      });
      return;
    }

    setPersona({
      alias: alias.trim(),
      description: description.trim(),
    });

    savedRef.current = true;
    const isCustomName = alias.trim() !== persona.alias;
    trackProfileSetupSave(isCustomName);
  
    toast({
      title: t.profileSaved,
      description: `"${alias.trim()}" ${t.profileSavedDesc}`,
    });

    onOpenChange(false);
  };

  const handleClear = () => {
    clearPersona();
    setAlias('');
    setDescription('');
    toast({
      title: t.profileDeleted,
      description: t.profileDeletedDesc,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <User className="w-5 h-5 text-cyan-400" />
            {t.title}
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            {t.description}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="alias" className="text-slate-300">
              {t.aliasLabel} <span className="text-red-400">*</span>
            </Label>
            <Input
              id="alias"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder={t.aliasPlaceholder}
              className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500"
              maxLength={30}
              data-testid="input-persona-alias"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description" className="text-slate-300">
              {t.descriptionLabel}
            </Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t.descriptionPlaceholder}
              className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500 min-h-[100px] resize-none"
              maxLength={500}
              data-testid="input-persona-description"
            />
            <p className="text-xs text-slate-500">{description.length}/500</p>
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              onClick={handleSave}
              className="flex-1 bg-cyan-600 hover:bg-cyan-700 text-white"
              data-testid="button-save-persona"
            >
              <Save className="w-4 h-4 mr-2" />
              {t.save}
            </Button>
            {hasPersona && (
              <Button
                onClick={handleClear}
                variant="outline"
                className="border-red-600 text-red-400 hover:bg-red-600/20"
                data-testid="button-clear-persona"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                {t.delete}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
