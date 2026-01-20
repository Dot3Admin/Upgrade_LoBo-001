import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, Sparkles, Star, Gift, MessageCircle } from 'lucide-react';

const STORAGE_KEY = 'mydelu_alpha_onboarding_completed';

type SupportedLanguage = 'ko' | 'en' | 'jp' | 'zh' | 'es' | 'pt' | 'ph' | 'th' | 'hi' | 'ru';

interface OnboardingTexts {
  welcome_title: string;
  pioneer_intro: string;
  crafting_msg: string;
  voice_is_code: string;
  privilege_title: string;
  privilege_msg: string;
  found_glitch: string;
  btn_feedback: string;
  legal_notice: string;
  legal_link: string;
  btn_join: string;
}

const translations: Record<SupportedLanguage, OnboardingTexts> = {
  ko: {
    welcome_title: "myDelu의 시작, 알파 테스트에 오신 여러분을 환영합니다!",
    pioneer_intro: "반가워요! 당신은 아주 특별한 소수 중 한 명입니다. 전 세계에서 가장 먼저 myDelu의 우주에 발을 들인 주인공이 되신 걸 축하드려요. 이건 단순한 테스트가 아니라, myDelu가 태동하는 '제네시스(Genesis)' 단계에 저희와 함께하는 뜻깊은 여정입니다.",
    crafting_msg: "우리는 지금 멋진 작품을 다듬는 중이에요: myDelu는 현재 알파 단계라 조금 투박하거나 예상치 못한 버그를 만날 수도 있습니다. 하지만 이 과정을 위대한 명작이 탄생하는 '비하인드 씬'을 함께 즐기는 특별한 경험으로 생각해주셨으면 해요.",
    voice_is_code: "여러분의 한마디가 곧 저희의 코드가 됩니다: 여러분은 단순한 사용자가 아니라, 저희 개발팀의 든든한 파트너입니다. 여러분이 건네주시는 소중한 피드백 하나하나가 이 유니버스의 미래를 직접 그려나가는 밑거름이 될 거예요.",
    privilege_title: "개척자만을 위한 특별한 혜택",
    privilege_msg: "알파 파이오니어(Alpha Pioneer)인 여러분은 모든 창작 기능을 무료로 마음껏 이용하실 수 있습니다. 장벽 없는 상상력의 끝을 보여주세요! 그 대신 전해주시는 여러분의 솔직한 의견과 제보가 저희에겐 가장 큰 힘이 됩니다.",
    found_glitch: "혹시 이용 중에 불편한 점이나 반짝이는 아이디어가 떠올랐나요?",
    btn_feedback: "오류 제보 및 제안하기",
    legal_notice: "아래 버튼을 누르면 본 서비스가 테스트 버전임을 인지하고, 면책 조항 및 이용 약관에 동의하는 것으로 간주됩니다. 알파 버전 특성상 데이터 보존이 완벽하지 않을 수 있다는 점 너그러이 이해 부탁드려요.",
    legal_link: "면책 조항 및 이용 약관",
    btn_join: "반가워요, myDelu 알파 참여하기"
  },
  en: {
    welcome_title: "Welcome to the Genesis of myDelu Alpha!",
    pioneer_intro: "Hello! You are one of the chosen few. Congratulations on being among the very first in the world to step into the myDelu universe. This isn't just a test; it's a meaningful journey at the 'Genesis' stage.",
    crafting_msg: "We're currently crafting a masterpiece: As an Alpha version, things might feel a bit unpolished. Think of this as an exclusive 'behind-the-scenes' pass to see how a great work is born.",
    voice_is_code: "Your voice becomes our code: You aren't just a user; you are our development partner. Every piece of feedback you share will directly paint the future of this universe.",
    privilege_title: "Pioneer's Exclusive Privilege",
    privilege_msg: "As an Alpha Pioneer, you have full, free access to all creative features. Push the limits of your imagination! In return, your honest feedback and bug reports will be our greatest asset.",
    found_glitch: "Found a glitch or have a brilliant idea to share?",
    btn_feedback: "Report Bugs & Suggest",
    legal_notice: "By clicking below, you acknowledge this is a test version and agree to our Terms of Use. Please understand that data persistence isn't guaranteed in Alpha.",
    legal_link: "Terms of Use",
    btn_join: "Nice to meet you, Join myDelu Alpha"
  },
  jp: {
    welcome_title: "myDeluの始まり、アルファテストへようこそ！",
    pioneer_intro: "こんにちは！あなたは選ばれし数少ない一人です。世界で誰よりも早くmyDeluの世界に足を踏み入れたことを心から歓迎します。これは単なるテストではなく、'Genesis'段階を共に歩む大切な旅の始まりです。",
    crafting_msg: "現在、最高の一作を磨き上げている最中です：アルファ版のため、少し荒削りな部分や予期せぬ不具合があるかもしれません。名作が誕生する「舞台裏」を一緒に楽しむ特別な体験だと思ってください。",
    voice_is_code: "あなたの声が私たちのコードになります：あなたは単なるユーザーではなく、開発チームの大切なパートナーです。あなたのフィードバックが、このユニバースの未来を形作ります。",
    privilege_title: "開拓者だけの特別な特典",
    privilege_msg: "アルファパイオニア（Alpha Pioneer）として、全ての創作機能を無料で自由にご利用いただけます。想像力を存分に発揮してください！その代わり、皆様の率直なご意見が私たちの最大の力になります。",
    found_glitch: "不具合を見つけたり、素晴らしいアイデアが浮かんだりしましたか？",
    btn_feedback: "不具合報告・提案する",
    legal_notice: "下のボタンをクリックすることで、テスト版であることを理解し利用規約に同意したものとみなされます。アルファ版のため、データ保存が完全でない可能性があることをご了承ください。",
    legal_link: "利用規約",
    btn_join: "はじめまして、myDeluアルファに参加する"
  },
  zh: {
    welcome_title: "欢迎来到 myDelu 的起点 — Alpha 测试！",
    pioneer_intro: "你好！你是天选之子之一。恭喜你成为全球首批进入 myDelu 宇宙的主角。这不仅是一次测试，更是加入我们'创世（Genesis）'阶段的非凡旅程。",
    crafting_msg: "我们正在雕琢一部杰作：目前处于 Alpha 阶段，可能会遇到一些不完美或 Bug。请将其视为见证杰作诞生'幕后花絮'的特别机会。",
    voice_is_code: "你的每一句话都会变成我们的代码：你不仅是用户，更是我们的合作伙伴。你的每一次反馈都将直接描绘出这个宇宙的未来。",
    privilege_title: "开拓者专属特权",
    privilege_msg: "作为 Alpha 开拓者，你可以免费尽情体验所有创意功能。请尽情发挥你的想象力！作为回报，你最真实的建议将是我们最宝贵的财富。",
    found_glitch: "发现了 Bug 或有什么奇思妙想？",
    btn_feedback: "报告错误并建议",
    legal_notice: "点击下方按钮即表示你知悉这是测试版本，并同意我们的免责声明及使用条款。请理解 Alpha 版数据可能无法永久保存。",
    legal_link: "免责声明及使用条款",
    btn_join: "很高兴遇见你，加入 myDelu Alpha"
  },
  es: {
    welcome_title: "¡Bienvenido al Génesis de myDelu Alpha!",
    pioneer_intro: "¡Hola! Eres uno de los pocos elegidos. Felicidades por ser de los primeros en el mundo en entrar al universo de myDelu. Esto no es solo una prueba; es un viaje significativo en la etapa 'Génesis'.",
    crafting_msg: "Estamos puliendo una obra maestra: Al ser una versión Alpha, podrías encontrar errores. Considéralo como un pase exclusivo al 'detrás de escena' de la creación de algo grande.",
    voice_is_code: "Tu voz es nuestro código: Eres nuestro socio de desarrollo. Cada comentario que compartas pintará directamente el futuro de este universo.",
    privilege_title: "Privilegio Exclusivo del Pionero",
    privilege_msg: "Como Pionero Alpha, tienes acceso total gratuito a todas las funciones. ¡Lleva tu imaginación al límite! A cambio, tus comentarios honestos serán nuestro mayor activo.",
    found_glitch: "¿Encontraste un error o tienes una idea brillante?",
    btn_feedback: "Reportar errores y sugerir",
    legal_notice: "Al hacer clic abajo, aceptas que es una versión de prueba y estás de acuerdo con nuestros Términos de Uso. Por favor, entiende que la persistencia de datos no está garantizada.",
    legal_link: "Términos de Uso",
    btn_join: "Encantado de conocerte, Unirse a myDelu Alpha"
  },
  pt: {
    welcome_title: "Bem-vindo ao Génesis do myDelu Alpha!",
    pioneer_intro: "Olá! Você é um dos poucos escolhidos. Parabéns por ser um dos primeiros no mundo a entrar no universo myDelu. Isso não é apenas um teste; é uma jornada significativa na fase 'Génesis'.",
    crafting_msg: "Estamos polindo uma obra-prima: Como versão Alpha, as coisas podem parecer um pouco brutas. Pense nisso como um passe exclusivo para os 'bastidores' de como uma grande obra nasce.",
    voice_is_code: "Sua voz se torna nosso código: Você não é apenas um usuário; você é nosso parceiro de desenvolvimento. Cada feedback que você compartilhar pintará diretamente o futuro deste universo.",
    privilege_title: "Privilégio Exclusivo do Pioneiro",
    privilege_msg: "Como Pioneiro Alpha, você tem acesso total e gratuito a todos os recursos criativos. Leve sua imaginação ao limite! Em troca, seu feedback honesto será nosso maior ativo.",
    found_glitch: "Encontrou um bug ou tem uma ideia brilhante para compartilhar?",
    btn_feedback: "Reportar Bugs e Sugerir",
    legal_notice: "Ao clicar abaixo, você reconhece que esta é uma versão de teste e concorda com nossos Termos de Uso. Por favor, entenda que a persistência de dados não é garantida no Alpha.",
    legal_link: "Termos de Uso",
    btn_join: "Prazer em conhecê-lo, Junte-se ao myDelu Alpha"
  },
  ph: {
    welcome_title: "Maligayang Pagdating sa Genesis ng myDelu Alpha!",
    pioneer_intro: "Hello! Isa ka sa mga napiling iilan. Binabati kita sa pagiging isa sa mga unang-una sa mundo na pumasok sa myDelu universe. Hindi ito simpleng test lamang; ito ay isang makabuluhang paglalakbay sa 'Genesis' stage.",
    crafting_msg: "Kasalukuyan naming ginagawa ang isang masterpiece: Bilang Alpha version, maaaring may mga hindi pa perpektong bahagi. Isipin mo ito bilang exclusive 'behind-the-scenes' pass para makita kung paano ipinanganak ang isang dakilang gawa.",
    voice_is_code: "Ang iyong boses ang magiging code namin: Hindi ka lang user; ikaw ang aming development partner. Bawat feedback na ibabahagi mo ay direktang magpipinta ng kinabukasan ng universe na ito.",
    privilege_title: "Eksklusibong Pribilehiyo ng Pioneer",
    privilege_msg: "Bilang Alpha Pioneer, may full at libreng access ka sa lahat ng creative features. Itulak ang hangganan ng iyong imahinasyon! Kapalit nito, ang iyong tapat na feedback at bug reports ang magiging pinakamahalagang asset namin.",
    found_glitch: "Nakakita ka ba ng glitch o may brilliant idea na gusto mong ibahagi?",
    btn_feedback: "Mag-report ng Bugs at Magmungkahi",
    legal_notice: "Sa pag-click sa ibaba, kinikilala mo na ito ay test version at sumasang-ayon ka sa aming Terms of Use. Pakiintindi na hindi garantisado ang data persistence sa Alpha.",
    legal_link: "Terms of Use",
    btn_join: "Ikinagagalak kitang makilala, Sumali sa myDelu Alpha"
  },
  th: {
    welcome_title: "ยินดีต้อนรับสู่จุดเริ่มต้นของ myDelu Alpha!",
    pioneer_intro: "สวัสดี! คุณคือผู้ที่ได้รับเลือก ยินดีด้วยที่คุณเป็นกลุ่มแรกในโลกที่ได้สัมผัสจักรวาล myDelu นี่ไม่ใช่แค่การทดสอบ แต่คือการเดินทางในช่วง 'Genesis' ไปพร้อมกับเรา",
    crafting_msg: "เรากำลังขัดเกลาผลงานชิ้นเอก: ในช่วง Alpha อาจมีจุดที่ยังไม่สมบูรณ์บ้าง โปรดมองว่านี่คือการชม 'เบื้องหลัง' การสร้างสรรค์ผลงานที่ยิ่งใหญ่",
    voice_is_code: "เสียงของคุณคือรหัสของเรา: คุณคือคู่คิดในการพัฒนาของเรา ทุกความคิดเห็นของคุณจะกำหนดอนาคตของจักรวาลนี้โดยตรง",
    privilege_title: "สิทธิพิเศษสำหรับผู้บุกเบิก",
    privilege_msg: "ในฐานะ Alpha Pioneer คุณสามารถใช้ฟีเจอร์สร้างสรรค์ทั้งหมดได้ฟรี! ปลดปล่อยจินตนาการให้เต็มที่ ความคิดเห็นที่ตรงไปตรงมาของคุณคือสิ่งที่มีค่าที่สุดสำหรับเรา",
    found_glitch: "พบข้อผิดพลาดหรือมีไอเดียดีๆ จะแชร์ไหม?",
    btn_feedback: "รายงานข้อผิดพลาดและเสนอแนะ",
    legal_notice: "การคลิกปุ่มด้านล่างแสดงว่าคุณยอมรับว่านี่คือเวอร์ชันทดสอบและยอมรับเงื่อนไขการใช้งาน โปรดเข้าใจว่าข้อมูลอาจไม่ถูกเก็บรักษาไว้อย่างถาวร",
    legal_link: "เงื่อนไขการใช้งาน",
    btn_join: "ยินดีที่ได้รู้จัก, เข้าร่วม myDelu Alpha"
  },
  hi: {
    welcome_title: "myDelu Alpha की शुरुआत में आपका स्वागत है!",
    pioneer_intro: "नमस्ते! आप चुने हुए कुछ खास लोगों में से एक हैं। myDelu ब्रह्मांड में कदम रखने वाले दुनिया के पहले लोगों में शामिल होने पर बधाई। यह सिर्फ एक टेस्ट नहीं है; यह 'Genesis' चरण में एक सार्थक यात्रा है।",
    crafting_msg: "हम वर्तमान में एक उत्कृष्ट कृति तैयार कर रहे हैं: Alpha संस्करण होने के कारण, चीजें थोड़ी अधूरी लग सकती हैं। इसे एक विशेष 'बिहाइंड-द-सीन्स' पास समझें जो दिखाता है कि एक महान काम कैसे जन्म लेता है।",
    voice_is_code: "आपकी आवाज़ हमारा कोड बन जाती है: आप सिर्फ एक उपयोगकर्ता नहीं हैं; आप हमारे विकास भागीदार हैं। आपकी हर प्रतिक्रिया इस ब्रह्मांड के भविष्य को सीधे आकार देगी।",
    privilege_title: "पायनियर का विशेष विशेषाधिकार",
    privilege_msg: "Alpha Pioneer के रूप में, आपके पास सभी रचनात्मक सुविधाओं तक पूर्ण, मुफ्त पहुंच है। अपनी कल्पना की सीमाओं को आगे बढ़ाएं! बदले में, आपकी ईमानदार प्रतिक्रिया हमारी सबसे बड़ी संपत्ति होगी।",
    found_glitch: "कोई त्रुटि मिली या साझा करने के लिए कोई शानदार विचार है?",
    btn_feedback: "बग रिपोर्ट करें और सुझाव दें",
    legal_notice: "नीचे क्लिक करके, आप स्वीकार करते हैं कि यह एक परीक्षण संस्करण है और हमारी उपयोग की शर्तों से सहमत हैं। कृपया समझें कि Alpha में डेटा स्थायित्व की गारंटी नहीं है।",
    legal_link: "उपयोग की शर्तें",
    btn_join: "आपसे मिलकर खुशी हुई, myDelu Alpha में शामिल हों"
  },
  ru: {
    welcome_title: "Добро пожаловать в начало myDelu Alpha!",
    pioneer_intro: "Привет! Вы один из немногих избранных. Поздравляем с тем, что вы одни из первых в мире, кто вступил во вселенную myDelu. Это не просто тест; это значимое путешествие на стадии 'Genesis'.",
    crafting_msg: "Мы создаём шедевр: Как Alpha-версия, некоторые вещи могут казаться немного незавершёнными. Считайте это эксклюзивным пропуском 'за кулисы', чтобы увидеть, как рождается великое произведение.",
    voice_is_code: "Ваш голос становится нашим кодом: Вы не просто пользователь; вы наш партнёр по разработке. Каждый отзыв, которым вы делитесь, напрямую формирует будущее этой вселенной.",
    privilege_title: "Эксклюзивная привилегия пионера",
    privilege_msg: "Как Alpha Pioneer, у вас есть полный бесплатный доступ ко всем творческим функциям. Раздвигайте границы воображения! Взамен ваши честные отзывы будут нашим главным активом.",
    found_glitch: "Нашли ошибку или есть блестящая идея?",
    btn_feedback: "Сообщить об ошибке и предложить",
    legal_notice: "Нажимая ниже, вы подтверждаете, что это тестовая версия, и соглашаетесь с нашими Условиями использования. Пожалуйста, поймите, что сохранность данных в Alpha не гарантируется.",
    legal_link: "Условия использования",
    btn_join: "Рады знакомству, присоединиться к myDelu Alpha"
  }
};

function detectLanguage(): SupportedLanguage {
  const browserLang = navigator.language.toLowerCase();
  if (browserLang.startsWith('ko')) return 'ko';
  if (browserLang.startsWith('ja')) return 'jp';
  if (browserLang.startsWith('zh')) return 'zh';
  if (browserLang.startsWith('es')) return 'es';
  if (browserLang.startsWith('pt')) return 'pt';
  if (browserLang.startsWith('th')) return 'th';
  if (browserLang.startsWith('hi')) return 'hi';
  if (browserLang.startsWith('ru')) return 'ru';
  if (browserLang.startsWith('fil') || browserLang.startsWith('tl')) return 'ph';
  return 'en';
}

function highlightKeywords(text: string): JSX.Element {
  const keywords = [
    'Genesis', 'genesis', 'Génesis', 'Gênesis',
    'Alpha Pioneer', 'Alpha', 'alpha',
    'Pioneer', 'Pionero', 'Pioneiro', 'Pioneer',
    '제네시스', '알파 파이오니어', '알파',
    'アルファパイオニア', 'アルファ', '開拓者',
    '创世', 'Alpha 开拓者', '开拓者',
    'Pionero Alpha', 'Pioneiro Alpha',
    'Alpha Pioneer', 'アルファパイオニア',
    'пионера', 'пионер', 'Alpha Pioneer',
    'ผู้บุกเบิก', 'Alpha Pioneer',
    'पायनियर', 'Alpha Pioneer',
  ];
  
  let result: (string | JSX.Element)[] = [text];
  
  keywords.forEach((keyword) => {
    result = result.flatMap((part, idx) => {
      if (typeof part !== 'string') return part;
      const parts = part.split(new RegExp(`(${keyword})`, 'gi'));
      return parts.map((p, i) => {
        if (p.toLowerCase() === keyword.toLowerCase()) {
          return (
            <span
              key={`${idx}-${i}-${keyword}`}
              className="font-bold"
              style={{
                background: 'linear-gradient(135deg, #c084fc 0%, #a855f7 50%, #7c3aed 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                textShadow: '0 0 20px rgba(168, 85, 247, 0.5)',
              }}
            >
              {p}
            </span>
          );
        }
        return p;
      });
    });
  });
  
  return <>{result}</>;
}

interface OnboardingModalProps {
  onComplete?: () => void;
}

export function OnboardingModal({ onComplete }: OnboardingModalProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isJoinHovered, setIsJoinHovered] = useState(false);
  const [isFeedbackHovered, setIsFeedbackHovered] = useState(false);
  const [language, setLanguage] = useState<SupportedLanguage>('en');

  useEffect(() => {
    const hasCompleted = localStorage.getItem(STORAGE_KEY);
    if (!hasCompleted) {
      setIsVisible(true);
    }
    setLanguage(detectLanguage());
  }, []);

  const handleComplete = () => {
    localStorage.setItem(STORAGE_KEY, 'true');
    setIsVisible(false);
    onComplete?.();
  };

  const handleFeedback = () => {
    window.location.href = 'mailto:dev@dot3company.com?subject=[myDelu Alpha Feedback]';
  };

  const t = translations[language];

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.9)' }}
          data-testid="onboarding-modal-backdrop"
        >
          <div 
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage: `
                radial-gradient(circle at 20% 20%, rgba(168, 85, 247, 0.15) 0%, transparent 50%),
                radial-gradient(circle at 80% 80%, rgba(192, 132, 252, 0.15) 0%, transparent 50%),
                radial-gradient(circle at 50% 50%, rgba(139, 92, 246, 0.1) 0%, transparent 70%)
              `,
            }}
          />

          <motion.div
            initial={{ scale: 0.9, y: 30, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, y: 30, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl sm:rounded-3xl"
            style={{
              background: 'linear-gradient(180deg, rgba(30, 27, 45, 0.98) 0%, rgba(20, 18, 35, 0.99) 100%)',
              backdropFilter: 'blur(24px)',
              border: '1px solid rgba(168, 85, 247, 0.25)',
              boxShadow: '0 0 60px rgba(168, 85, 247, 0.2), 0 0 120px rgba(139, 92, 246, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
            }}
            data-testid="onboarding-modal-content"
          >
            <div 
              className="absolute top-0 left-0 right-0 h-[2px]"
              style={{
                background: 'linear-gradient(90deg, transparent, #a855f7, #c084fc, #a855f7, transparent)',
              }}
            />

            <div className="p-5 sm:p-8">
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="text-center mb-6 sm:mb-8"
              >
                <div className="flex justify-center mb-4">
                  <motion.div
                    animate={{ 
                      rotate: [0, 5, -5, 0],
                      scale: [1, 1.05, 1],
                    }}
                    transition={{ 
                      duration: 4,
                      repeat: Infinity,
                      repeatType: 'reverse',
                    }}
                    className="relative"
                  >
                    <Sparkles className="w-12 h-12 sm:w-16 sm:h-16 text-purple-400" />
                    <motion.div
                      className="absolute inset-0"
                      animate={{ opacity: [0.5, 1, 0.5] }}
                      transition={{ duration: 2, repeat: Infinity }}
                    >
                      <Star className="w-12 h-12 sm:w-16 sm:h-16 text-purple-300 opacity-50" />
                    </motion.div>
                  </motion.div>
                </div>

                <h1 
                  className="text-xl sm:text-2xl md:text-3xl font-bold mb-3 leading-tight px-2"
                  style={{ 
                    background: 'linear-gradient(135deg, #e9d5ff 0%, #c084fc 30%, #a855f7 60%, #7c3aed 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    textShadow: '0 0 40px rgba(168, 85, 247, 0.4)',
                  }}
                  data-testid="onboarding-title"
                >
                  {t.welcome_title}
                </h1>
              </motion.div>

              <div className="space-y-5 sm:space-y-6 mb-6 sm:mb-8">
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 }}
                  className="text-sm sm:text-base text-slate-300 leading-relaxed"
                >
                  {highlightKeywords(t.pioneer_intro)}
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 }}
                  className="text-sm sm:text-base text-slate-400 leading-relaxed"
                >
                  {highlightKeywords(t.crafting_msg)}
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 }}
                  className="text-sm sm:text-base text-slate-400 leading-relaxed"
                >
                  {highlightKeywords(t.voice_is_code)}
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 }}
                  className="relative p-4 sm:p-5 rounded-xl"
                  style={{
                    background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.1) 0%, rgba(139, 92, 246, 0.05) 100%)',
                    border: '1px solid rgba(168, 85, 247, 0.2)',
                  }}
                >
                  <div className="flex items-start gap-3">
                    <Gift className="w-5 h-5 sm:w-6 sm:h-6 text-purple-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <h3 
                        className="text-sm sm:text-base font-semibold mb-2"
                        style={{
                          background: 'linear-gradient(135deg, #c084fc 0%, #a855f7 100%)',
                          WebkitBackgroundClip: 'text',
                          WebkitTextFillColor: 'transparent',
                        }}
                      >
                        {t.privilege_title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        {highlightKeywords(t.privilege_msg)}
                      </p>
                    </div>
                  </div>
                </motion.div>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7 }}
                className="text-center mb-5 sm:mb-6"
              >
                <p className="text-xs sm:text-sm text-slate-400 mb-3 flex items-center justify-center gap-2">
                  <MessageCircle className="w-4 h-4" />
                  {t.found_glitch}
                </p>
                <button
                  onClick={handleFeedback}
                  onMouseEnter={() => setIsFeedbackHovered(true)}
                  onMouseLeave={() => setIsFeedbackHovered(false)}
                  className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-medium transition-all duration-300"
                  style={{
                    background: isFeedbackHovered 
                      ? 'rgba(168, 85, 247, 0.25)' 
                      : 'rgba(168, 85, 247, 0.15)',
                    border: '1px solid rgba(168, 85, 247, 0.4)',
                    color: '#c084fc',
                    boxShadow: isFeedbackHovered 
                      ? '0 0 20px rgba(168, 85, 247, 0.3)' 
                      : 'none',
                  }}
                  data-testid="onboarding-feedback-button"
                >
                  <Mail className="w-4 h-4" />
                  {t.btn_feedback}
                </button>
              </motion.div>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.8 }}
                className="text-[10px] sm:text-xs text-slate-500/70 text-center mb-5 sm:mb-6 px-2 leading-relaxed"
                data-testid="onboarding-disclaimer"
              >
                {t.legal_notice.split(t.legal_link)[0]}
                <a 
                  href="/terms" 
                  className="text-purple-400/80 hover:text-purple-300 underline underline-offset-2 transition-colors"
                  data-testid="onboarding-terms-link"
                >
                  {t.legal_link}
                </a>
                {t.legal_notice.split(t.legal_link)[1] || ''}
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.9 }}
                className="text-center"
              >
                <motion.button
                  onClick={handleComplete}
                  onMouseEnter={() => setIsJoinHovered(true)}
                  onMouseLeave={() => setIsJoinHovered(false)}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="relative w-full px-6 sm:px-8 py-3.5 sm:py-4 rounded-xl font-bold text-sm sm:text-base transition-all duration-300 overflow-hidden"
                  style={{
                    background: 'linear-gradient(135deg, #9333ea 0%, #a855f7 50%, #c026d3 100%)',
                    color: '#FFFFFF',
                    boxShadow: isJoinHovered 
                      ? '0 0 40px rgba(168, 85, 247, 0.6), 0 0 80px rgba(192, 38, 211, 0.3)' 
                      : '0 0 25px rgba(168, 85, 247, 0.4)',
                  }}
                  data-testid="onboarding-cta-button"
                >
                  <motion.div
                    className="absolute inset-0"
                    animate={{
                      background: [
                        'linear-gradient(135deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.1) 50%, rgba(255,255,255,0) 100%)',
                        'linear-gradient(135deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0) 50%, rgba(255,255,255,0.1) 100%)',
                      ],
                    }}
                    transition={{
                      duration: 2,
                      repeat: Infinity,
                      repeatType: 'reverse',
                    }}
                  />
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
                    {t.btn_join}
                  </span>
                </motion.button>
              </motion.div>
            </div>

            <div 
              className="absolute bottom-0 left-0 right-0 h-[2px]"
              style={{
                background: 'linear-gradient(90deg, transparent, #7c3aed, #a855f7, #7c3aed, transparent)',
              }}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default OnboardingModal;
