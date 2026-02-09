import { useState, useEffect, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sparkles, Save, Trash2, X, Plus, Info } from 'lucide-react';
import { useUserPersona } from '@/hooks/useUserPersona';
import { useToast } from '@/hooks/use-toast';
import { useTranslation } from 'react-i18next';
import { isValidTraitWord } from '@/lib/deluCastingPrefs';
import { Lock, Unlock } from 'lucide-react';

const MAX_TRAITS_ABSOLUTE = 10;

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
  descriptionSub: string;
  aliasLabel: string;
  aliasPlaceholder: string;
  traitsLabel: string;
  traitsPlaceholder: string;
  traitsHelp1: string;
  traitsHelp2: string;
  traitsHelp3: string;
  addBtn: string;
  save: string;
  saveSub: string;
  delete: string;
  enterName: string;
  enterNameDesc: string;
  needTraits: string;
  needTraitsDesc: string;
  profileSaved: string;
  profileSavedDesc: string;
  profileDeleted: string;
  profileDeletedDesc: string;
  singleWordOnly: string;
  duplicateWord: string;
  maxReached: string;
  unlockLabel: string;
  unlockRemaining: string;
  unlockMaxed: string;
  slotLocked: string;
}> = {
  ko: {
    title: '내 캐릭터 설정',
    description: "이야기 속 '나'를 어떤 느낌으로 보여줄지, 키워드로 설정해요.",
    descriptionSub: '입력한 키워드는 다음 팬픽에 반영돼요.',
    aliasLabel: '호칭 (필수)',
    aliasPlaceholder: '예: 민수, Alex, 나',
    traitsLabel: '성향 키워드 (필수)',
    traitsPlaceholder: '한 단어 입력 후 Enter (예: 다정, 서울, 20대)',
    traitsHelp1: '한 번에 한 단어만 입력할 수 있어요. 입력하면 칩으로 저장돼요.',
    traitsHelp2: '예: 성별, 나이, 국가/도시, 성격, 매력 포인트, 취미, 최애',
    traitsHelp3: '최소 1개는 꼭 필요해요.',
    addBtn: '추가',
    save: '저장',
    saveSub: '저장하면 다음 생성에 반영',
    delete: '삭제',
    enterName: '호칭을 입력해주세요',
    enterNameDesc: '"나"로 사용할 호칭을 입력해주세요.',
    needTraits: '성향 키워드 필요',
    needTraitsDesc: '성향 키워드를 최소 1개 입력해주세요.',
    profileSaved: '캐릭터 설정 저장됨',
    profileSavedDesc: '이 저장되었습니다.',
    profileDeleted: '캐릭터 설정 삭제됨',
    profileDeletedDesc: '내 캐릭터 정보가 삭제되었습니다.',
    singleWordOnly: '한 단어만 입력해 주세요',
    duplicateWord: '이미 추가된 키워드예요',
    maxReached: `최대 ${MAX_TRAITS_ABSOLUTE}개까지 추가할 수 있어요`,
    unlockLabel: '키워드 슬롯',
    unlockRemaining: '다음 해금까지 팬픽 {n}개',
    unlockMaxed: '모든 슬롯 해금 완료!',
    slotLocked: '팬픽을 더 만들면 슬롯이 해금돼요',
  },
  en: {
    title: 'My Character Setup',
    description: "Set keywords to define how 'me' appears in stories.",
    descriptionSub: 'Your keywords will be applied to the next fanfic.',
    aliasLabel: 'Nickname (Required)',
    aliasPlaceholder: 'e.g., John, Alex, Me',
    traitsLabel: 'Personality Keywords (Required)',
    traitsPlaceholder: 'Type a word & press Enter (e.g., kind, NYC, 20s)',
    traitsHelp1: 'Enter one word at a time. Each word becomes a chip.',
    traitsHelp2: 'e.g., gender, age, city, personality, charm, hobby, bias',
    traitsHelp3: 'At least 1 keyword is required.',
    addBtn: 'Add',
    save: 'Save',
    saveSub: 'Applied to next generation',
    delete: 'Delete',
    enterName: 'Please enter a nickname',
    enterNameDesc: 'Enter a nickname to use as "me".',
    needTraits: 'Keywords needed',
    needTraitsDesc: 'Please add at least 1 personality keyword.',
    profileSaved: 'Character Setup Saved',
    profileSavedDesc: ' has been saved.',
    profileDeleted: 'Character Setup Deleted',
    profileDeletedDesc: 'Your character info has been deleted.',
    singleWordOnly: 'Please enter a single word',
    duplicateWord: 'This keyword is already added',
    maxReached: `Up to ${MAX_TRAITS_ABSOLUTE} keywords allowed`,
    unlockLabel: 'Keyword Slots',
    unlockRemaining: '{n} more fanfics to unlock next slot',
    unlockMaxed: 'All slots unlocked!',
    slotLocked: 'Create more fanfics to unlock slots',
  },
  jp: {
    title: '自分キャラ設定',
    description: '物語の中の「私」をどんなイメージにするか、キーワードで設定しましょう。',
    descriptionSub: '入力したキーワードは次のファンフィクに反映されます。',
    aliasLabel: '呼び名（必須）',
    aliasPlaceholder: '例：太郎、Alex、私',
    traitsLabel: '性格キーワード（必須）',
    traitsPlaceholder: '一語入力してEnter（例：優しい、東京、20代）',
    traitsHelp1: '一度に一語だけ入力できます。入力するとチップになります。',
    traitsHelp2: '例：性別、年齢、都市、性格、魅力、趣味、推し',
    traitsHelp3: '最低1つは必要です。',
    addBtn: '追加',
    save: '保存',
    saveSub: '次の生成に反映',
    delete: '削除',
    enterName: '呼び名を入力してください',
    enterNameDesc: '「私」として使う呼び名を入力してください。',
    needTraits: 'キーワードが必要',
    needTraitsDesc: '性格キーワードを最低1つ入力してください。',
    profileSaved: 'キャラ設定を保存',
    profileSavedDesc: ' が保存されました。',
    profileDeleted: 'キャラ設定を削除',
    profileDeletedDesc: 'キャラ情報が削除されました。',
    singleWordOnly: '一語だけ入力してください',
    duplicateWord: 'すでに追加されたキーワードです',
    maxReached: `最大${MAX_TRAITS_ABSOLUTE}個まで追加できます`,
    unlockLabel: 'キーワードスロット',
    unlockRemaining: '次の解放まであと{n}作品',
    unlockMaxed: '全スロット解放済み！',
    slotLocked: '作品を作るとスロットが解放されます',
  },
  zh: {
    title: '我的角色设置',
    description: '用关键词设定故事中"我"的形象。',
    descriptionSub: '输入的关键词会应用到下一篇同人文。',
    aliasLabel: '称呼（必填）',
    aliasPlaceholder: '例：小明、Alex、我',
    traitsLabel: '性格关键词（必填）',
    traitsPlaceholder: '输入一个词后按Enter（例：温柔、北京、20多岁）',
    traitsHelp1: '每次只能输入一个词，输入后会变成标签。',
    traitsHelp2: '例：性别、年龄、城市、性格、魅力点、爱好、本命',
    traitsHelp3: '至少需要1个。',
    addBtn: '添加',
    save: '保存',
    saveSub: '保存后应用于下次生成',
    delete: '删除',
    enterName: '请输入称呼',
    enterNameDesc: '请输入作为"我"使用的称呼。',
    needTraits: '需要关键词',
    needTraitsDesc: '请至少添加1个性格关键词。',
    profileSaved: '角色设置已保存',
    profileSavedDesc: ' 已保存。',
    profileDeleted: '角色设置已删除',
    profileDeletedDesc: '角色信息已删除。',
    singleWordOnly: '请只输入一个词',
    duplicateWord: '该关键词已存在',
    maxReached: `最多可添加${MAX_TRAITS_ABSOLUTE}个`,
    unlockLabel: '关键词槽位',
    unlockRemaining: '再创作{n}篇即可解锁下一个',
    unlockMaxed: '所有槽位已解锁！',
    slotLocked: '创作更多同人文解锁槽位',
  },
  es: {
    title: 'Configuración de Mi Personaje',
    description: 'Configura con palabras clave cómo aparece "yo" en las historias.',
    descriptionSub: 'Las palabras clave se aplicarán al próximo fanfic.',
    aliasLabel: 'Apodo (Obligatorio)',
    aliasPlaceholder: 'ej: Juan, Alex, Yo',
    traitsLabel: 'Palabras Clave de Personalidad (Obligatorio)',
    traitsPlaceholder: 'Escribe una palabra y pulsa Enter (ej: amable, Madrid, 20s)',
    traitsHelp1: 'Solo una palabra a la vez. Cada palabra se convierte en una etiqueta.',
    traitsHelp2: 'ej: género, edad, ciudad, personalidad, encanto, hobby, bias',
    traitsHelp3: 'Se requiere al menos 1.',
    addBtn: 'Añadir',
    save: 'Guardar',
    saveSub: 'Se aplica a la próxima generación',
    delete: 'Eliminar',
    enterName: 'Ingresa un apodo',
    enterNameDesc: 'Ingresa un apodo para usar como "yo".',
    needTraits: 'Se necesitan palabras clave',
    needTraitsDesc: 'Agrega al menos 1 palabra clave de personalidad.',
    profileSaved: 'Personaje Guardado',
    profileSavedDesc: ' ha sido guardado.',
    profileDeleted: 'Personaje Eliminado',
    profileDeletedDesc: 'La información del personaje ha sido eliminada.',
    singleWordOnly: 'Ingresa solo una palabra',
    duplicateWord: 'Esta palabra clave ya fue añadida',
    maxReached: `Máximo ${MAX_TRAITS_ABSOLUTE} palabras clave`,
    unlockLabel: 'Ranuras de palabras clave',
    unlockRemaining: '{n} fanfics más para desbloquear',
    unlockMaxed: '¡Todas las ranuras desbloqueadas!',
    slotLocked: 'Crea más fanfics para desbloquear',
  },
  pt: {
    title: 'Configuração do Meu Personagem',
    description: 'Defina com palavras-chave como "eu" aparece nas histórias.',
    descriptionSub: 'As palavras-chave serão aplicadas ao próximo fanfic.',
    aliasLabel: 'Apelido (Obrigatório)',
    aliasPlaceholder: 'ex: João, Alex, Eu',
    traitsLabel: 'Palavras-chave de Personalidade (Obrigatório)',
    traitsPlaceholder: 'Digite uma palavra e pressione Enter (ex: gentil, SP, 20s)',
    traitsHelp1: 'Uma palavra de cada vez. Cada palavra vira uma etiqueta.',
    traitsHelp2: 'ex: gênero, idade, cidade, personalidade, charme, hobby, bias',
    traitsHelp3: 'Pelo menos 1 é obrigatório.',
    addBtn: 'Adicionar',
    save: 'Salvar',
    saveSub: 'Aplicado na próxima geração',
    delete: 'Excluir',
    enterName: 'Insira um apelido',
    enterNameDesc: 'Insira um apelido para usar como "eu".',
    needTraits: 'Palavras-chave necessárias',
    needTraitsDesc: 'Adicione pelo menos 1 palavra-chave de personalidade.',
    profileSaved: 'Personagem Salvo',
    profileSavedDesc: ' foi salvo.',
    profileDeleted: 'Personagem Excluído',
    profileDeletedDesc: 'As informações do personagem foram excluídas.',
    singleWordOnly: 'Digite apenas uma palavra',
    duplicateWord: 'Esta palavra-chave já foi adicionada',
    maxReached: `Máximo de ${MAX_TRAITS_ABSOLUTE} palavras-chave`,
    unlockLabel: 'Slots de palavras-chave',
    unlockRemaining: 'Mais {n} fanfics para desbloquear',
    unlockMaxed: 'Todos os slots desbloqueados!',
    slotLocked: 'Crie mais fanfics para desbloquear',
  },
  ph: {
    title: 'My Character Setup',
    description: "Set keywords to define how 'me' appears in stories.",
    descriptionSub: 'Your keywords will be applied to the next fanfic.',
    aliasLabel: 'Nickname (Required)',
    aliasPlaceholder: 'e.g., Juan, Alex, Me',
    traitsLabel: 'Personality Keywords (Required)',
    traitsPlaceholder: 'Type a word & press Enter (e.g., mabait, Manila, 20s)',
    traitsHelp1: 'Isang salita lang bawat pag-enter. Magiging chip ang bawat salita.',
    traitsHelp2: 'hal: kasarian, edad, lungsod, ugali, kagandahan, libangan, bias',
    traitsHelp3: 'Kailangan ng kahit 1.',
    addBtn: 'Idagdag',
    save: 'I-save',
    saveSub: 'Applied sa susunod na generation',
    delete: 'I-delete',
    enterName: 'Maglagay ng nickname',
    enterNameDesc: 'Maglagay ng nickname na gagamitin bilang "ako".',
    needTraits: 'Kailangan ng keywords',
    needTraitsDesc: 'Magdagdag ng kahit 1 personality keyword.',
    profileSaved: 'Na-save ang Character',
    profileSavedDesc: ' ay na-save na.',
    profileDeleted: 'Na-delete ang Character',
    profileDeletedDesc: 'Na-delete na ang character info.',
    singleWordOnly: 'Isang salita lang po',
    duplicateWord: 'Naidagdag na ang keyword na ito',
    maxReached: `Hanggang ${MAX_TRAITS_ABSOLUTE} keywords lang`,
    unlockLabel: 'Keyword Slots',
    unlockRemaining: '{n} pang fanfic para ma-unlock',
    unlockMaxed: 'Lahat ng slots na-unlock na!',
    slotLocked: 'Gumawa ng mas maraming fanfic para ma-unlock',
  },
  th: {
    title: 'ตั้งค่าตัวละครของฉัน',
    description: 'ตั้งค่าด้วยคีย์เวิร์ดว่า "ฉัน" จะปรากฏในเรื่องอย่างไร',
    descriptionSub: 'คีย์เวิร์ดจะถูกนำไปใช้ในแฟนฟิคถัดไป',
    aliasLabel: 'ชื่อเรียก (จำเป็น)',
    aliasPlaceholder: 'เช่น: มานะ, Alex, ฉัน',
    traitsLabel: 'คีย์เวิร์ดบุคลิก (จำเป็น)',
    traitsPlaceholder: 'พิมพ์คำแล้วกด Enter (เช่น: ใจดี, กรุงเทพ, 20s)',
    traitsHelp1: 'พิมพ์ทีละคำ แต่ละคำจะกลายเป็นชิป',
    traitsHelp2: 'เช่น: เพศ, อายุ, เมือง, นิสัย, เสน่ห์, งานอดิเรก, ไอดอล',
    traitsHelp3: 'ต้องมีอย่างน้อย 1 คำ',
    addBtn: 'เพิ่ม',
    save: 'บันทึก',
    saveSub: 'ใช้กับการสร้างครั้งถัดไป',
    delete: 'ลบ',
    enterName: 'กรุณาใส่ชื่อเรียก',
    enterNameDesc: 'กรุณาใส่ชื่อเรียกที่จะใช้เป็น "ฉัน"',
    needTraits: 'ต้องการคีย์เวิร์ด',
    needTraitsDesc: 'กรุณาเพิ่มคีย์เวิร์ดบุคลิกอย่างน้อย 1 คำ',
    profileSaved: 'บันทึกตัวละครแล้ว',
    profileSavedDesc: ' ถูกบันทึกแล้ว',
    profileDeleted: 'ลบตัวละครแล้ว',
    profileDeletedDesc: 'ข้อมูลตัวละครถูกลบแล้ว',
    singleWordOnly: 'กรุณาพิมพ์คำเดียวเท่านั้น',
    duplicateWord: 'คีย์เวิร์ดนี้ถูกเพิ่มแล้ว',
    maxReached: `เพิ่มได้สูงสุด ${MAX_TRAITS_ABSOLUTE} คำ`,
    unlockLabel: 'สล็อตคีย์เวิร์ด',
    unlockRemaining: 'อีก {n} เรื่องจะปลดล็อกสล็อตถัดไป',
    unlockMaxed: 'ปลดล็อกทุกสล็อตแล้ว!',
    slotLocked: 'สร้างแฟนฟิคเพิ่มเพื่อปลดล็อก',
  },
  hi: {
    title: 'मेरा कैरेक्टर सेटअप',
    description: 'कीवर्ड से सेट करें कि कहानी में "मैं" कैसा दिखूंगा।',
    descriptionSub: 'आपके कीवर्ड अगले फैनफिक में लागू होंगे।',
    aliasLabel: 'उपनाम (आवश्यक)',
    aliasPlaceholder: 'उदा: राहुल, Alex, मैं',
    traitsLabel: 'व्यक्तित्व कीवर्ड (आवश्यक)',
    traitsPlaceholder: 'एक शब्द टाइप करें और Enter दबाएं (उदा: दयालु, दिल्ली, 20s)',
    traitsHelp1: 'एक बार में एक ही शब्द। हर शब्द चिप बन जाता है।',
    traitsHelp2: 'उदा: लिंग, उम्र, शहर, स्वभाव, आकर्षण, शौक, बायस',
    traitsHelp3: 'कम से कम 1 जरूरी है।',
    addBtn: 'जोड़ें',
    save: 'सहेजें',
    saveSub: 'अगली बार लागू होगा',
    delete: 'हटाएं',
    enterName: 'कृपया उपनाम दर्ज करें',
    enterNameDesc: '"मैं" के रूप में उपयोग करने के लिए उपनाम दर्ज करें।',
    needTraits: 'कीवर्ड आवश्यक',
    needTraitsDesc: 'कम से कम 1 व्यक्तित्व कीवर्ड जोड़ें।',
    profileSaved: 'कैरेक्टर सेटअप सहेजा गया',
    profileSavedDesc: ' सहेज दिया गया है।',
    profileDeleted: 'कैरेक्टर सेटअप हटाया गया',
    profileDeletedDesc: 'कैरेक्टर जानकारी हटा दी गई है।',
    singleWordOnly: 'कृपया केवल एक शब्द दर्ज करें',
    duplicateWord: 'यह कीवर्ड पहले से जोड़ा गया है',
    maxReached: `अधिकतम ${MAX_TRAITS_ABSOLUTE} कीवर्ड`,
    unlockLabel: 'कीवर्ड स्लॉट',
    unlockRemaining: 'अगला स्लॉट खोलने के लिए {n} और फैनफिक',
    unlockMaxed: 'सभी स्लॉट खुल गए!',
    slotLocked: 'और फैनफिक बनाकर स्लॉट खोलें',
  },
  ru: {
    title: 'Настройка моего персонажа',
    description: 'Задайте ключевые слова, определяющие образ "меня" в историях.',
    descriptionSub: 'Ваши ключевые слова будут использованы в следующем фанфике.',
    aliasLabel: 'Имя (Обязательно)',
    aliasPlaceholder: 'напр.: Иван, Alex, Я',
    traitsLabel: 'Ключевые слова личности (Обязательно)',
    traitsPlaceholder: 'Введите слово и нажмите Enter (напр.: добрый, Москва, 20+)',
    traitsHelp1: 'По одному слову за раз. Каждое слово становится тегом.',
    traitsHelp2: 'напр.: пол, возраст, город, характер, хобби, кумир',
    traitsHelp3: 'Нужно хотя бы 1.',
    addBtn: 'Добавить',
    save: 'Сохранить',
    saveSub: 'Применится к следующей генерации',
    delete: 'Удалить',
    enterName: 'Введите имя',
    enterNameDesc: 'Введите имя для использования как "я".',
    needTraits: 'Нужны ключевые слова',
    needTraitsDesc: 'Добавьте хотя бы 1 ключевое слово личности.',
    profileSaved: 'Персонаж сохранён',
    profileSavedDesc: ' сохранён.',
    profileDeleted: 'Персонаж удалён',
    profileDeletedDesc: 'Информация о персонаже удалена.',
    singleWordOnly: 'Введите только одно слово',
    duplicateWord: 'Это ключевое слово уже добавлено',
    maxReached: `Максимум ${MAX_TRAITS_ABSOLUTE} ключевых слов`,
    unlockLabel: 'Слоты ключевых слов',
    unlockRemaining: 'Ещё {n} фанфиков до следующего слота',
    unlockMaxed: 'Все слоты разблокированы!',
    slotLocked: 'Создавайте фанфики, чтобы разблокировать',
  },
};

export function UserPersonaModal({ open, onOpenChange }: UserPersonaModalProps) {
  const { persona, setPersona, clearPersona, hasPersona, maxTraitsAllowed, remainingForNext } = useUserPersona();
  const { toast } = useToast();
  const { i18n } = useTranslation();
  
  const [alias, setAlias] = useState('');
  const [traits, setTraits] = useState<string[]>([]);
  const [traitInput, setTraitInput] = useState('');
  const [traitError, setTraitError] = useState<string | null>(null);

  const aliasInputRef = useRef<HTMLInputElement>(null);
  const traitInputRef = useRef<HTMLInputElement>(null);
  const openTimeRef = useRef<number>(0);
  const savedRef = useRef<boolean>(false);
  const modalRef = useRef<HTMLDivElement>(null);
  const [viewportHeight, setViewportHeight] = useState<number>(typeof window !== 'undefined' ? window.innerHeight : 800);

  const currentLang = i18n.language?.substring(0, 2) || 'en';
  const t = translations[currentLang] || translations.en;

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    document.addEventListener('keydown', handleEsc);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = '';
    };
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => setViewportHeight(vv.height);
    vv.addEventListener('resize', onResize);
    setViewportHeight(vv.height);
    return () => vv.removeEventListener('resize', onResize);
  }, [open]);

  useEffect(() => {
    if (open) {
      setAlias(persona.alias);
      setTraits(persona.personalityTraits || []);
      setTraitInput('');
      setTraitError(null);
      openTimeRef.current = Date.now();
      savedRef.current = false;
      trackProfileStarted();

      if (persona.alias || (persona.personalityTraits && persona.personalityTraits.length > 0)) {
        console.log('[B1-MODAL] Loaded from storage:', { alias: persona.alias, traitsCount: persona.personalityTraits?.length || 0 });
      }

      setTimeout(() => aliasInputRef.current?.focus(), 200);
    } else {
      if (openTimeRef.current > 0 && !savedRef.current) {
        const timeSpent = Math.floor((Date.now() - openTimeRef.current) / 1000);
        if (timeSpent > 0) {
          trackProfileAbandoned(timeSpent);
        }
      }
    }
  }, [open, persona]);

  const addTrait = useCallback(() => {
    const word = traitInput.trim();
    if (!word) return;

    if (!isValidTraitWord(word)) {
      setTraitError(t.singleWordOnly);
      return;
    }

    const effectiveMax = Math.min(maxTraitsAllowed, MAX_TRAITS_ABSOLUTE);
    if (traits.length >= effectiveMax) {
      setTraitError(traits.length >= MAX_TRAITS_ABSOLUTE ? t.maxReached : t.slotLocked);
      return;
    }

    const lower = word.toLowerCase();
    if (traits.some(tr => tr.toLowerCase() === lower)) {
      setTraitError(t.duplicateWord);
      return;
    }

    setTraits(prev => [...prev, word]);
    setTraitInput('');
    setTraitError(null);
    traitInputRef.current?.focus();
  }, [traitInput, traits, t]);

  const removeTrait = useCallback((index: number) => {
    setTraits(prev => prev.filter((_, i) => i !== index));
    setTraitError(null);
  }, []);

  const handleTraitKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter' || e.key === ',' || e.key === 'Tab') {
      e.preventDefault();
      addTrait();
    }
  };

  const handleAliasKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      traitInputRef.current?.focus();
    }
  };

  const handleSave = () => {
    if (!alias.trim()) {
      toast({
        title: t.enterName,
        description: t.enterNameDesc,
        variant: 'destructive',
      });
      aliasInputRef.current?.focus();
      return;
    }

    if (traits.length === 0) {
      toast({
        title: t.needTraits,
        description: t.needTraitsDesc,
        variant: 'destructive',
      });
      traitInputRef.current?.focus();
      return;
    }

    setPersona({
      alias: alias.trim(),
      description: traits.join(', '),
      personalityTraits: traits,
    });

    savedRef.current = true;
    const isCustomName = alias.trim() !== persona.alias;
    trackProfileSetupSave(isCustomName);

    console.log('[B1-MODAL] Saved:', { alias: alias.trim(), traitsCount: traits.length, traitsPreviewFirst3: traits.slice(0, 3) });

    toast({
      title: t.profileSaved,
      description: `"${alias.trim()}"${t.profileSavedDesc}`,
    });

    onOpenChange(false);
  };

  const handleClear = () => {
    clearPersona();
    setAlias('');
    setTraits([]);
    setTraitInput('');
    toast({
      title: t.profileDeleted,
      description: t.profileDeletedDesc,
    });
    onOpenChange(false);
  };

  if (!open) return null;

  const maxContentHeight = viewportHeight - 100;
  const effectiveMax = Math.min(maxTraitsAllowed, MAX_TRAITS_ABSOLUTE);
  const canAddMore = traits.length < effectiveMax;
  const totalCreated = persona.unlock?.totalCreated ?? 0;

  return (
    <div
      className="fixed inset-0 z-[9999]"
      data-testid="persona-modal-overlay"
    >
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={() => onOpenChange(false)}
      />

      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="persona-modal-title"
        className="fixed left-1/2 -translate-x-1/2 w-[92vw] max-w-[720px] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden"
        style={{
          top: 'max(env(safe-area-inset-top, 0px), 12px)',
          maxHeight: `${maxContentHeight}px`,
        }}
        data-testid="persona-modal-container"
      >
        <div className="flex flex-col" style={{ maxHeight: `${maxContentHeight}px` }}>
          <div className="flex items-center justify-between px-5 pt-4 pb-2 flex-shrink-0">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-purple-400" />
              <h2 id="persona-modal-title" className="text-lg font-bold text-white" data-testid="text-persona-title">{t.title}</h2>
            </div>
            <button
              onClick={() => onOpenChange(false)}
              className="p-1.5 rounded-full hover:bg-slate-700/60 transition-colors"
              data-testid="button-close-persona"
            >
              <X className="w-5 h-5 text-slate-400" />
            </button>
          </div>

          <p className="px-5 text-sm text-slate-400 leading-relaxed flex-shrink-0" data-testid="text-persona-desc">
            {t.description}
            <br />
            <span className="text-purple-400/70 text-xs">{t.descriptionSub}</span>
          </p>

          <div className="flex-1 overflow-y-auto px-5 pt-3 pb-4 space-y-4" data-testid="persona-modal-body">
            <div className="space-y-1.5">
              <Label htmlFor="persona-alias" className="text-slate-300 text-sm font-medium">
                {t.aliasLabel} <span className="text-red-400">*</span>
              </Label>
              <Input
                ref={aliasInputRef}
                id="persona-alias"
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                onKeyDown={handleAliasKeyDown}
                placeholder={t.aliasPlaceholder}
                className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-500"
                maxLength={30}
                data-testid="input-persona-alias"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="persona-traits" className="text-slate-300 text-sm font-medium">
                {t.traitsLabel} <span className="text-red-400">*</span>
              </Label>

              {traits.length > 0 && (
                <div className="flex flex-wrap gap-1.5 py-1" data-testid="persona-chip-list">
                  {traits.map((trait, i) => (
                    <span
                      key={`${trait}-${i}`}
                      data-testid={`chip-persona-trait-${i}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-purple-600/30 text-purple-200 border border-purple-500/30"
                    >
                      {trait}
                      <button
                        data-testid={`button-remove-persona-trait-${i}`}
                        type="button"
                        onClick={() => removeTrait(i)}
                        className="p-0.5 rounded-full hover:bg-purple-500/40 transition-colors"
                        aria-label={`Remove ${trait}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  ref={traitInputRef}
                  id="persona-traits"
                  data-testid="input-persona-trait"
                  type="text"
                  maxLength={20}
                  value={traitInput}
                  onChange={e => {
                    setTraitInput(e.target.value);
                    setTraitError(null);
                  }}
                  onKeyDown={handleTraitKeyDown}
                  placeholder={t.traitsPlaceholder}
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-800 border border-slate-600 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/30"
                />
                {canAddMore && (
                  <button
                    data-testid="button-add-persona-trait"
                    type="button"
                    onClick={addTrait}
                    disabled={!traitInput.trim()}
                    className="px-3 py-2 rounded-xl bg-purple-700/40 text-purple-200 text-sm font-medium border border-purple-600/30 hover:bg-purple-600/40 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {t.addBtn}
                  </button>
                )}
              </div>

              {traitError && (
                <p data-testid="text-persona-trait-error" className="text-red-400/80 text-xs mt-1">{traitError}</p>
              )}

              <div className="flex items-center justify-between px-3 py-2 mt-2 rounded-xl bg-slate-800/60 border border-slate-700/50" data-testid="persona-unlock-info">
                <div className="flex items-center gap-2">
                  {effectiveMax >= MAX_TRAITS_ABSOLUTE ? (
                    <Unlock className="w-3.5 h-3.5 text-green-400" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                  )}
                  <span className="text-xs text-slate-300">
                    {t.unlockLabel}
                  </span>
                  <span className="text-xs font-bold text-purple-300" data-testid="text-trait-count">
                    {traits.length}/{effectiveMax}
                  </span>
                </div>
                <div className="text-xs">
                  {effectiveMax >= MAX_TRAITS_ABSOLUTE ? (
                    <span className="text-green-400/80" data-testid="text-unlock-maxed">{t.unlockMaxed}</span>
                  ) : (
                    <span className="text-amber-400/80" data-testid="text-unlock-remaining">
                      {t.unlockRemaining.replace('{n}', String(remainingForNext))}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-0.5 pt-1">
                <p className="flex items-start gap-1.5 text-slate-500 text-xs leading-relaxed">
                  <Info className="w-3 h-3 flex-shrink-0 mt-0.5" />
                  {t.traitsHelp1}
                </p>
                <p className="text-slate-500/70 text-xs pl-[18px]">{t.traitsHelp2}</p>
                <p className="text-purple-400/60 text-xs pl-[18px] font-medium">{t.traitsHelp3}</p>
              </div>
            </div>
          </div>

          <div className="px-5 pb-4 pt-2 flex-shrink-0 border-t border-slate-800/50">
            <div className="flex gap-2">
              <Button
                onClick={handleSave}
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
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
            <p className="text-center text-xs text-slate-500/60 mt-1.5">{t.saveSub}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
