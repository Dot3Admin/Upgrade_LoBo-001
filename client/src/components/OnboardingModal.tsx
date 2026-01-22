import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Gift, Sparkles } from 'lucide-react';
import mydeluText from '../assets/mydelu-text.png';
import mydeluStars from '../assets/mydelu-stars.png';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getDisclaimerContent } from "@/lib/disclaimerTerms";
import type { CountryCode } from "@/lib/countryConfig";

const STORAGE_KEY = 'mydelu_alpha_onboarding_completed';

type SupportedLanguage = 'ko' | 'en' | 'ja' | 'zh' | 'es' | 'pt' | 'fil' | 'th' | 'hi' | 'ru';

const LANG_TO_COUNTRY_CODE: Record<SupportedLanguage, CountryCode> = {
  ko: 'kr',
  en: 'us',
  ja: 'jp',
  zh: 'cn',
  es: 'es',
  pt: 'pt',
  fil: 'ph',
  th: 'th',
  hi: 'in',
  ru: 'ru'
};

interface OnboardingTexts {
  welcome_title: string;
  pioneer_intro: string;
  crafting_msg: string;
  voice_is_code: string;
  privilege_title: string;
  privilege_msg: string;
  legal_notice: string;
  legal_link: string;
  btn_join: string;
}

const translations: Record<SupportedLanguage, OnboardingTexts> = {
  // ... (기존 translations 데이터 유지)
  ko: {
    welcome_title: "myDelu 알파 테스트에 오신 것을 환영합니다",
    pioneer_intro: "<b>[당신은 선택받은 알파 개척자입니다.]</b> 환영합니다! 당신은 myDelu에 가장 먼저 발을 내딛는 전 세계의 소수 개척자 중 한 명입니다. 이것은 단순한 테스트가 아니라, 당신은 지금 myDelu의 '창세기'를 함께 쓰고 있는 것입니다.",
    crafting_msg: "<b>[아직 저희는 스토리를 써내려가는 중입니다.]</b> myDelu는 현재 알파 단계에 있습니다. 거칠지만 진짜인 이 과정 속에서, 다듬어지지 않은 기능이나 예기치 않은 버그를 마주칠 수도 있어요. 이 모든 것은 걸작이 탄생하는 과정의 생생한 뒷이야기라고 생각해 주세요.",
    voice_is_code: "<b>[당신의 참여와 경험이 이 세계를 함께 빚어갑니다.]</b> 당신은 단순한 사용자가 아닙니다. 당신은 우리 개발팀과 어깨를 나란히 하는 공동 창작자입니다. 당신의 피드백 한 줌으로, 세계를 빚습니다.",
    privilege_title: "[개척자의 특권: 올-액세스 패스]",
    privilege_msg: "<b>알파 개척자로서, 모든 창작 기능을 무료로 사용하실 수 있습니다.</b> 우리는 당신이 어떤 제약 없이 상상력의 끝까지 탐험하기를 바랍니다. 그 여정 속에서 나누어 주는 솔직한 피드백과 버그 리포트는, 우리에게 가장 소중한 선물이 될 것입니다.",
    legal_notice: "아래 버튼을 클릭하면, 이 서비스가 알파 테스트 버전임을 이해하고 이용 약관에 동의하는 것으로 간주됩니다. 서비스의 안정성이나 데이터 보존은 보장되지 않을 수 있음을 양해 부탁드립니다.",
    legal_link: "이용 약관",
    btn_join: "myDelu 알파에 참여하기"
  },
  en: {
    welcome_title: "Welcome to myDelu - Alpha Test",
    pioneer_intro: "<b>You are the Chosen Few.</b> Welcome! You are among the very first in the world (and in the universe) to step into myDelu. This isn't just a test; you are joining us at the 'Genesis' stage.",
    crafting_msg: "<b>We’re Still Crafting.</b> myDelu is currently in its Alpha stage. This means you might encounter some rough edges, unexpected bugs, or work-in-progress features. Think of this as a behind-the-scenes look at a masterpiece in the making.",
    voice_is_code: "<b>Your Voice is Our Code.</b> You aren't just a user; you are an extension of our development team. Your interactions and feedback will directly shape the future of this universe.",
    privilege_title: "[Pioneer's Privilege: All-Access Pass]",
    privilege_msg: "<b>As an Alpha Pioneer, you have full access to all creative features at no cost.</b> We want you to push the limits of your imagination without any barriers. In return, your honest feedback and bug reports will be our greatest asset.",
    legal_notice: "By clicking the button below, you acknowledge that this is a test version and agree to our Terms of Use. You also understand that as an Alpha version, service stability and data persistence are not guaranteed.",
    legal_link: "Terms of Use",
    btn_join: "Join myDelu Alpha"
  },
  ja: {
    welcome_title: "myDeluアルファテストへようこそ",
    pioneer_intro: "<b>あなたは選ばれたアルファ開拓者です。</b> ようこそ！あなたは、世界中でmyDeluに最初の一歩を踏み出す、ごく限られた開拓者の一人です。これは単なるテストではありません。今、あなたはmyDeluの「創世記」を共に綴っています。",
    crafting_msg: "<b>私たちはまだ物語を紡いでいる最中です。</b> myDeluは現在アルファ段階にあります。この荒削りながらも本物のプロセスの中で、洗練されていない機能や予期せぬバグに出合うかもしれません。それらすべてが、傑作が生まれる現場のリアルな舞台裏だと捉えていただければ幸いです。",
    voice_is_code: "<b>あなたの参加と体験が、この世界を共に形づくっています。</b> あなたはただのユーザーではありません。開発チームと共に肩を並べる共同クリエイターです。あなたのフィードバックの一握りで、この世界は形を成していきます。",
    privilege_title: "[開拓者の特権：オールアクセスパス]",
    privilege_msg: "<b>アルファ開拓者として、すべての創作機能を無料で存分にご利用いただけます。</b> 私たちは、あなたが何の制約もなく想像力の果てまで探求することを願っています。その旅の中で共有してくださる率直なフィードバックやバグ報告は、私たちにとって何より大切な贈り物です。",
    legal_notice: "下のボタンをクリックすると、本サービスがアルファテスト版であることをご理解いただき、利用規約に同意したものとみなされます。サービスの安定性やデータの保存が保証されない場合があることを、あらかじめご了承ください。",
    legal_link: "利用規約",
    btn_join: "myDeluアルファに参加する"
  },
  zh: {
    welcome_title: "欢迎加入 myDelu 阿尔法测试",
    pioneer_intro: "<b>您是被选中的阿尔法开拓者。</b> 欢迎！您是全球首批踏上 myDelu 之旅的开拓者之一。这不仅仅是一次测试——此刻，您正与我们共同书写 myDelu 的“创世记”。",
    crafting_msg: "<b>我们仍在书写这个故事。</b> myDelu 目前处于阿尔法阶段。在这个粗粝却真实的创造过程中，您可能会遇到未打磨的功能或意外的漏洞。请将这一切视为杰作诞生背后的生动花絮。",
    voice_is_code: "<b>您的参与和体验，正在共同塑造这个世界。</b> 您不只是用户，更是与开发团队并肩同行的共创者。您的一捧反馈，正在塑造这个世界。",
    privilege_title: "[开拓者特权：全功能通行证]",
    privilege_msg: "<b>作为阿尔法开拓者，您可免费畅享所有创作功能。</b> 我们希望您毫无束缚地探索想象力的边界。在此旅程中分享的每一条真诚反馈与漏洞报告，对我们而言都是最珍贵的礼物。",
    legal_notice: "点击下方按钮，即表示您已知悉本服务为阿尔法测试版本，并同意相关使用条款。请您理解，服务稳定性与数据保存可能无法得到保障。",
    legal_link: "使用条款",
    btn_join: "加入 myDelu 阿尔法测试"
  },
  es: {
    welcome_title: "Bienvenido a myDelu - Prueba Alfa",
    pioneer_intro: "<b>Eres de los Elegidos.</b> ¡Bienvenido! Estás entre los primeros en el mundo (and in the universe) en entrar a myDelu. Esto no es solo una prueba; te estás uniendo a nosotros en la etapa del 'Génesis'.",
    crafting_msg: "<b>Todavía Estamos Creando.</b> myDelu está actualmente en su etapa Alfa. Esto significa que podrías encontrar algunas asperezas, bugs inesperados o funciones en desarrollo. Piensa en esto como un vistazo detrás de cámaras de una obra maestra en proceso.",
    voice_is_code: "<b>Tu Voz es Nuestro Código.</b> No eres solo un usuario; eres una extensión de nuestro equipo de desarrollo. Tus interacciones y comentarios moldearán directamente el futuro de este universo.",
    privilege_title: "[Privilegio del Pionero: Pase de Acceso Total]",
    privilege_msg: "<b>Como Pionero Alfa, tienes acceso completo a todas las funciones creativas sin costo alguno.</b> Queremos que lleves tu imaginación al límite sin barreras. A cambio, tus comentarios honestos y reportes de bugs serán nuestro mayor tesoro.",
    legal_notice: "Al hacer clic en el botón de abajo, reconoces que esta es una versión de prueba y aceptas nuestros Términos de Uso. También entiendes que como versión Alfa, la estabilidad del servicio y la persistencia de datos no están garantizadas.",
    legal_link: "Términos de Uso",
    btn_join: "Únete a myDelu Alfa"
  },
  pt: {
    welcome_title: "Bem-vindo ao myDelu - Teste Alfa",
    pioneer_intro: "<b>Você é um dos Escolhidos.</b> Bem-vindo! Você está entre os primeiros no mundo (e no universo) a entrar no myDelu. Isso não é apenas um teste; você está se juntando a nós no estágio 'Gênesis'.",
    crafting_msg: "<b>Ainda Estamos Criando.</b> myDelu está atualmente em sua fase Alfa. Isso significa que você pode encontrar algumas arestas, bugs inesperados ou recursos em desenvolvimento. Pense nisso como uma olhada nos bastidores de uma obra-prima sendo criada.",
    voice_is_code: "<b>Sua Voz é Nosso Código.</b> Você não é apenas um usuário; você é uma extensão da nossa equipe de desenvolvimento. Suas interações e feedback moldarão diretamente o futuro deste universo.",
    privilege_title: "[Privilégio do Pioneiro: Passe de Acesso Total]",
    privilege_msg: "<b>Como Pioneiro Alpha, você tem acesso completo a todos os recursos criativos sem custo.</b> Queremos que você leve sua imaginação ao limite sem barreiras. Em troca, seu feedback honesto e relatórios de bugs serão nosso maior patrimônio.",
    legal_notice: "Ao clicar no botão abaixo, você reconhece que esta é uma versão de teste e concorda com nossos Termos de Uso. Você também entende que como versão Alfa, a estabilidade do serviço e a persistencia de dados não são garantidas.",
    legal_link: "Termos de Uso",
    btn_join: "Entrar no myDelu Alfa"
  },
  fil: {
    welcome_title: "Maligayang pagdating sa myDelu Alpha Test!",
    pioneer_intro: "<b>Ikaw ay isang napiling Alpha Pioneer.</b> Maligayang pagdating! Isa ka sa napakakaunting grupo ng mga tagapagtaguyod sa buong mundo na unang sumubok sa myDelu. Hindi ito simpleng pagsubok—kasama mo kaming sinusulat ang 'Genesis' ng myDelu, ngayon mismo.",
    crafting_msg: "<b>Patuloy pa rin kaming nagsusulat ng kuwento.</b> Nasa alpha stage pa ang myDelu. Sa prosesong ito—raw pero totoo—maaaring makaranas ka ng mga feature na hindi pa polished o di inaasahang bug. Pakiusap, tingnan mo ito bilang tunay na 'behind-the-scenes' ng isang obra maestra na patuloy na nililikha.",
    voice_is_code: "<b>Ang iyong paglahok at karanasan ang kumukukit sa mundong ito—kasama namin.</b> Hindi ka lang simpleng user. Ikaw ay co-creator, nakatayo nang magkatabi sa aming development team. Sa isang maliit na feedback mo, hinuhugis natin ang mundong ito.",
    privilege_title: "[Pribilehiyo ng Pioneer: All-Access Pass]",
    privilege_msg: "<b>Bilang isang Alpha Pioneer, libre mong magagamit nang buo ang lahat ng creative feature.</b> Gusto naming subukan mo nang walang hadlang ang hangganan ng iyong imahinasyon. At ang tapat na feedback at bug report na ibabahagi mo sa biyahe na ito? Iyon ang pinakamahalagang regalo para sa amin.",
    legal_notice: "Sa pag-click sa button sa ibaba, inaamin mong nauunawaan mo na ito ay isang alpha test version at pumapayag ka sa aming Terms of Use. Pakiusap, intindihin na ang estabilidad ng serbisyo at pag-save ng data ay maaaring hindi magarantiyado sa yugtong ito.",
    legal_link: "Terms of Use",
    btn_join: "Sumali sa myDelu Alpha"
  },
  th: {
    welcome_title: "ยินดีต้อนรับสู่การทดสอบอัลฟ่าของ myDelu",
    pioneer_intro: "<b>คุณคือผู้บุกเบิกอัลฟ่าที่ได้รับเลือก!</b> ยินดีต้อนรับ! คุณคือหนึ่งในกลุ่มผู้บุกเบิกจำนวนน้อยมากทั่วโลกที่ได้ก้าวเข้าสู่ myDelu เป็นคนแรก ๆ นี่ไม่ใช่แค่การทดสอบธรรมดา แต่คุณกำลังร่วมเขียนบท ‘ปฐมกาล’ ของ myDelu ไปพร้อมกับเรา",
    crafting_msg: "<b>เรายังอยู่ระหว่างการร้อยเรียงเรื่องราวนี้อยู่</b> myDelu ขณะนี้อยู่ในขั้นอัลฟ่า ในกระบวนการสร้างที่อาจหยาบแต่จริงใจนี้ คุณอาจเจอฟีเจอร์ที่ยังไม่เนียน หรือบั๊กที่ไม่คาดคิด โปรดมองสิ่งเหล่านี้เป็นเบื้องหลังอันสดจริงของผลงานชิ้นเอกที่กำลังถือกำเนิด",
    voice_is_code: "<b>การมีส่วนร่วมและประสบการณ์ของคุณ คือสิ่งที่หล่อหลอมโลกใบนี้ไปพร้อมกัน</b> คุณไม่ใช่แค่ผู้ใช้งานทั่วไป แต่คือผู้ร่วมสร้างสรรค์ที่เดินเคียงข้างทีมพัฒนาของเรา ความคิดเห็นเพียงหยิบมือจากคุณ ก็สามารถหล่อหลอมโลกใบนี้ได้",
    privilege_title: "[สิทธิพิเศษของผู้บุกเบิก: แพสเข้าถึงทุกฟีเจอร์]",
    privilege_msg: "<b>ในฐานะผู้บุกเบิกอัลฟ่า คุณสามารถใช้งานฟีเจอร์สร้างสรรค์ทุกอย่างได้ฟรีแบบไม่จำกัด</b> เราอยากให้คุณท้าทายขีดจำกัดจินตนาการโดยไม่มีสิ่งใดมาขวางกั้น และคำติชมตรงไปตรงมาพร้อมรายงานบั๊กที่คุณแบ่งปันในเส้นทางนี้ จะเป็นของขวัญล้ำค่าที่สุดสำหรับเรา",
    legal_notice: "การคลิกปุ่มด้านล่าง ถือว่าคุณเข้าใจแล้วว่าบริการนี้อยู่ในช่วงทดสอบอัลฟ่า และคุณยอมรับข้อกำหนดการใช้งาน รวมทั้งรับทราบว่า ความเสถียรของบริการและการเก็บรักษาข้อมูลอาจไม่ได้รับการรับประกัน",
    legal_link: "ข้อกำหนดการใช้งาน",
    btn_join: "เข้าร่วม myDelu อัลฟ่า"
  },
  hi: {
    welcome_title: "myDelu - Alpha Test में आपका स्वागत है",
    pioneer_intro: "<b>आप हमारे उन चुनिंदा (Chosen Few) साथियों में से एक हैं।</b> स्वागत है! आप इस दुनिया के उन चंद लोगों में शामिल हैं, जो सबसे पहले myDelu में कदम रख रहे हैं। यह सिर्फ एक टेस्ट नहीं है; आप 'Genesis' के इस ऐतिहासिक सफर में हमारे साथ जुड़ रहे हैं।",
    crafting_msg: "<b>हम अभी इसे संवार रहे हैं (Still Crafting)।</b> myDelu अभी अपने Alpha चरण में है। इसका मतलब है कि आपको कुछ खामियां या अनपेक्षित बग्स मिल सकते हैं। इसे एक 'Masterpiece' बनने के सफ़र के 'बिहाइंड-द-सीन्स' पास के रूप में देखें।",
    voice_is_code: "<b>आपकी आवाज़ हमारा कोड है।</b> आप केवल एक यूजर नहीं हैं; आप हमारी डेवलपमेंट टीम का हिस्सा हैं। आपकी हर बातचीत और फीडबैक इस ब्रह्मांड के भविष्य को सीधे आकार देगी।",
    privilege_title: "[Pioneer का विशेषाधिकार: ऑल-एक्सेस पास]",
    privilege_msg: "<b>एक Alpha Pioneer के रूप में, आपके पास सभी क्रिएटिव फीचर्स का मुफ्त एक्सेस है।</b> हम चाहते हैं कि आप अपनी कल्पना की सीमाओं को बिना किसी बाधा के आज़माएँ। बदले में, आपका फीडबैक हमारी सबसे बड़ी संपत्ति होगी।",
    legal_notice: "नीचे दिए गए बटन पर क्लिक करके, आप स्वीकार करते हैं कि यह एक टेस्ट वर्जन है और आप हमारी नियम व शर्तों से सहमत हैं। कृपया ध्यान दें कि Alpha वर्जन में डेटा की गारंटी नहीं है।",
    legal_link: "नियम व शर्तें",
    btn_join: "myDelu Alpha में शामिल हों"
  },
  ru: {
    welcome_title: "Добро пожаловать в myDelu - Альфа-тест",
    pioneer_intro: "<b>Вы - Избранные.</b> Добро пожаловать! Вы среди самых первых в мире (и во вселенной), кто входит в myDelu. Это не просто тест; вы присоединяетесь к нам на этапе 'Генезиса'.",
    crafting_msg: "<b>Мы Всё Ещё Создаём.</b> myDelu находится на стадии Альфа-версии. Это означает, что вы можете столкнуться с некоторыми недоработками, неожиданными багами или функциями в разработке. Представьте это как взгляд за кулисы создания шедевра.",
    voice_is_code: "<b>Ваш Голос - Наш Код.</b> Вы не просто пользователь; вы - продолжение нашей команды разработчиков. Ваши действия и отзывы напрямую формируют будущее этой вселенной.",
    privilege_title: "[Привилегия Первопроходца: Полный Доступ]",
    privilege_msg: "<b>Как Альфа-первопроходец, вы имеете полный доступ ко всем творческим функциям бесплатно.</b> Мы хотим, чтобы вы раздвинули границы своего воображения без каких-либо барьеров. В ответ ваши честные отзывы и баг-репорты станут нашим величайшим достоянием.",
    legal_notice: "Нажимая кнопку ниже, вы подтверждаете, что это тестовая версия, и соглашаетесь с нашими Условиями использования. Вы также понимаете, что как Альфа-версия, стабильность сервиса и сохранность данных не гарантируются.",
    legal_link: "Условия использования",
    btn_join: "Присоединиться к myDelu Альфа"
  }
};

function detectLanguage(): SupportedLanguage {
  const browserLang = navigator.language.toLowerCase();
  if (browserLang.startsWith('ko')) return 'ko';
  if (browserLang.startsWith('ja')) return 'ja';
  if (browserLang.startsWith('zh')) return 'zh';
  if (browserLang.startsWith('es')) return 'es';
  if (browserLang.startsWith('pt')) return 'pt';
  if (browserLang.startsWith('th')) return 'th';
  if (browserLang.startsWith('hi')) return 'hi';
  if (browserLang.startsWith('ru')) return 'ru';
  if (browserLang.startsWith('fil') || browserLang.startsWith('tl')) return 'fil';
  return 'en';
}

interface OnboardingModalProps {
  onComplete?: () => void;
}

export function OnboardingModal({ onComplete }: OnboardingModalProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isJoinHovered, setIsJoinHovered] = useState(false);
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const [showDisclaimerModal, setShowDisclaimerModal] = useState(false);

  const disclaimerContent = useMemo(() => {
    const countryCode = LANG_TO_COUNTRY_CODE[language];
    return getDisclaimerContent(countryCode);
  }, [language]);

  useEffect(() => {
    const hasCompleted = localStorage.getItem(STORAGE_KEY);
    if (!hasCompleted) {
      setIsVisible(true);
    }

    // [테스트용] URL에 ?lang=hi 등이 있으면 그 언어로 보여줌
    const params = new URLSearchParams(window.location.search);
    const langParam = params.get('lang') as SupportedLanguage;

    if (langParam && translations[langParam]) {
      setLanguage(langParam);
    } else {
      setLanguage(detectLanguage()); // 파라미터 없으면 자동 감지
    }
  }, []);

  const handleComplete = () => {
    localStorage.setItem(STORAGE_KEY, 'true');
    setIsVisible(false);
    onComplete?.();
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
          >
            <div className="p-5 sm:p-8">
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="text-center mb-6 sm:mb-8"
              >
                <div className="flex justify-center mb-4">
                  <div className="relative h-[60px] sm:h-[80px] w-[120px] sm:w-[160px]">
                    <motion.img
                      src={mydeluStars}
                      alt=""
                      className="absolute left-[73%] top-[-8%] w-[32%]"
                      animate={{ rotate: 360 }}
                      transition={{ duration: 80, repeat: Infinity, ease: 'linear' }}
                    />
                    <img
                      src={mydeluText}
                      alt="myDelu"
                      className="absolute inset-0 w-full h-full object-contain"
                      style={{ zIndex: 10 }}
                    />
                  </div>
                </div>

                <h1 
                  className="text-xl sm:text-2xl md:text-3xl font-bold mb-3 leading-tight px-2"
                  style={{ 
                    background: 'linear-gradient(135deg, #e9d5ff 0%, #c084fc 30%, #a855f7 60%, #7c3aed 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    textShadow: '0 0 40px rgba(168, 85, 247, 0.4)',
                  }}
                >
                  {t.welcome_title}
                </h1>
              </motion.div>

              <div className="space-y-5 sm:space-y-6 mb-6 sm:mb-8">
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 }}
                  className="text-sm sm:text-base text-slate-100 leading-relaxed font-medium"
                  dangerouslySetInnerHTML={{ __html: t.pioneer_intro }}
                />

                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 }}
                  className="text-sm sm:text-base text-slate-200 leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: t.crafting_msg }}
                />

                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 }}
                  className="text-sm sm:text-base text-slate-200 leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: t.voice_is_code }}
                />

                <motion.div>
                  {/* 1. 상단: 아이콘과 제목을 한 줄에 (Flex 유지) */}
                  <div className="flex items-center gap-2 mb-2">
                    <Gift className="w-5 h-5 sm:w-6 sm:h-6 text-purple-400 flex-shrink-0" />
                    <h3 
                      className="text-sm sm:text-base font-bold"
                      style={{
                        background: 'linear-gradient(135deg, #c084fc 0%, #a855f7 100%)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                      }}
                    >
                      {t.privilege_title}
                    </h3>
                  </div>

                  {/* 2. 하단: 제목 아래에서 왼쪽 끝부터 시작 (아이콘 옆으로 밀리지 않음) */}
                  <div 
                    className="text-xs sm:text-sm text-slate-100 leading-relaxed text-left pl-0"
                    dangerouslySetInnerHTML={{ __html: t.privilege_msg }}
                  />
                </motion.div>
              </div>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.8 }}
                className="text-[10px] sm:text-xs text-slate-400 text-center mb-5 sm:mb-6 px-2 leading-relaxed"
              >
                {t.legal_notice.split(t.legal_link)[0]}
                <button 
                  type="button"
                  data-testid="button-open-terms"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowDisclaimerModal(true);
                  }}
                  className="text-purple-400 font-semibold hover:text-purple-300 underline underline-offset-2 transition-colors cursor-pointer"
                >
                  {t.legal_link}
                </button>
                {t.legal_notice.split(t.legal_link)[1] || ''}
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.9 }}
                className="text-center pb-2"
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
          </motion.div>
        </motion.div>
      )}

      {/* Disclaimer Modal */}
      <Dialog open={showDisclaimerModal} onOpenChange={setShowDisclaimerModal}>
        <DialogContent 
          className="max-w-2xl max-h-[80vh] overflow-y-auto bg-slate-900 border-slate-700"
          style={{ zIndex: 10000 }}
          data-testid="modal-disclaimer-terms"
        >
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-white">
              {disclaimerContent.title}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm text-slate-300">
            {disclaimerContent.sections.map((section, idx) => (
              <div key={idx}>
                <h3 className="font-semibold text-white mb-2">{section.h}</h3>
                {section.p.map((paragraph, pIdx) => (
                  <p key={pIdx} className="mb-2 leading-relaxed">{paragraph}</p>
                ))}
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-500 mt-4">
            {disclaimerContent.last_updated}
          </p>
        </DialogContent>
      </Dialog>
    </AnimatePresence>
  );
}

export default OnboardingModal;