import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Gift, Sparkles } from 'lucide-react';
import mydeluText from '../assets/mydelu-text.png';
import mydeluStars from '../assets/mydelu-stars.png';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getDisclaimerContent } from "@/lib/disclaimerTerms";
import type { CountryCode } from "@/lib/countryConfig";
import { isMyDeluHomeEnabled } from "@/lib/featureFlags";

const STORAGE_KEY = 'mydelu_alpha_onboarding_completed';

type SupportedLanguage =   | 'ko' | 'en' | 'ja' | 'zh-CN' | 'zh-TW' | 'es' | 'es-ES' | 'fr' | 'de' | 'pt' | 'pt-PT' | 'fil' | 'th' | 'vi' | 'id' | 'hi' | 'ar' | 'ru' ;

const LANG_TO_COUNTRY_CODE: Record<SupportedLanguage, CountryCode> = {
   ko: 'kr',
   en: 'us',
   ja: 'jp',
   'zh-CN': 'cn',
   'zh-TW': 'tw',
   es: 'mx',        // 라틴아메리카 → 멕시코 기준
   'es-ES': 'es',   // 유럽 스페인
   fr: 'fr',
   de: 'de',
   pt: 'br',        // 브라질
   'pt-PT': 'pt',   // 유럽 포르투갈
   fil: 'ph',
   th: 'th',
   vi: 'vn',
   id: 'id',
   ar: 'sa',         // 사우디아라비아 기준 (표준 아랍어)      
   hi: 'in',
   ru: 'ru', 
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
    pioneer_intro: "<b>당신은 알파 개척자입니다.</b> myDelu를 가장 먼저 경험하는 전 세계 소수의 사용자 중 한 명으로 초대되었습니다. 지금 이 순간, 당신은 myDelu의 시작을 함께 하고 있습니다.",
    crafting_msg: "<b>아직 개발 중입니다.</b> myDelu는 현재 알파 단계에 있으며, 일부 기능은 미완성이거나 예기치 않은 오류가 발생할 수 있습니다. 완성 전 과정을 미리 체험하는 단계라고 생각해 주세요.",
    voice_is_code: "<b>당신의 피드백이 myDelu의 미래를 만듭니다.</b> 당신은 단순한 사용자가 아닙니다. 사용 경험과 의견 하나하나가 myDelu의 다음 모습을 결정하는 데 직접 반영됩니다.",
    privilege_title: "[알파 개척자 혜택: 올 액세스]",
    privilege_msg: "<b>알파 테스트 기간 동안 모든 창작 기능을 무료로 이용하실 수 있습니다.</b> 제한 없이 사용해 보시고, 느낀 점이나 문제를 자유롭게 알려 주세요. 여러분의 피드백이 가장 큰 도움이 됩니다.",
    legal_notice: "아래 버튼을 클릭하면 본 서비스가 테스트 버전임을 이해하고, 이용 약관에 동의한 것으로 간주됩니다. 알파 버전 특성상 서비스 안정성 및 데이터 보존은 보장되지 않을 수 있습니다.",
    legal_link: "이용 약관",
    btn_join: "myDelu 알파 테스트 참여하기"
  },
  en: {
    welcome_title: "Welcome to myDelu - Alpha Test",
    pioneer_intro: "<b>You are the Chosen Few.</b> You are among the very first in the world (and in the universe) to step into myDelu. This isn't just a test; you are joining us at the 'Genesis' stage.",
    crafting_msg: "<b>We’re Still Crafting.</b> myDelu is currently in its Alpha stage. This means you might encounter some rough edges, unexpected bugs, or work-in-progress features. Think of this as a behind-the-scenes look at a masterpiece in the making.",
    voice_is_code: "<b>Your Voice is Our Code.</b> You aren't just a user; you are an extension of our development team. Your interactions and feedback will directly shape the future of this universe.",
    privilege_title: "[Pioneer's Privilege: All-Access Pass]",
    privilege_msg: "<b>As an Alpha Pioneer, you have full access to all creative features at no cost.</b> We want you to push the limits of your imagination without any barriers. In return, your honest feedback and bug reports will be our greatest asset.",
    legal_notice: "By clicking the button below, you acknowledge that this is a test version and agree to our Terms of Use. As an Alpha version, stability and data persistence are not guaranteed.",
    legal_link: "Terms of Use",
    btn_join: "Join myDelu Alpha"
  },
  ja: {
    welcome_title: "myDeluアルファテストへようこそ",
    pioneer_intro: "<b>あなたはアルファ開拓者です。</b> あなたは、世界でmyDeluを最初に体験する少数のユーザーとして招待されました。今この瞬間、あなたはmyDeluの始まりを共にしています。",
    crafting_msg: "<b>まだ開発中です。</b> myDeluは現在アルファ段階にあり、一部の機能が未完成であったり、予期せぬエラーが発生したりする可能性があります。これは、完成前のプロセスをいち早く体験できる特別な段階だとご理解ください。",
    voice_is_code: "<b>あなたのフィードバックが、myDeluの未来をつくります。</b> あなたはただのユーザーではありません。あなたの体験や意見ひとつひとつが、myDeluの次の姿を直接形づけていきます。",
    privilege_title: "[アルファ開拓者特典：フルアクセス]",
    privilege_msg: "<b>アルファテスト期間中、すべての創作機能を無料でご利用いただけます。</b> 制限なく自由に使ってみてください。感じたことや問題点を、どうぞ遠慮なくお知らせください。あなたのフィードバックが、私たちにとって最大の助けになります。",
    legal_notice: "下のボタンをクリックすると、本サービスがテスト版であることを理解し、利用規約に同意したものとみなされます。アルファ版の特性上、サービスの安定性およびデータの保存が保証されない場合があります。",
    legal_link: "利用規約",
    btn_join: "myDeluアルファテストに参加"
  },
  'zh-CN': {
    welcome_title: "欢迎加入 myDelu 阿尔法测试",
    pioneer_intro: "<b>您是开创者。</b> 您是全球极少数首批体验 myDelu 的用户之一。此刻，您正与我们共同书写 myDelu 的第一章。",
    crafting_msg: "<b>仍在精心打磨中。</b> myDelu 目前处于阿尔法阶段，部分功能可能尚未完善，或偶有意外状况。请将此视为提前见证一件杰作诞生的珍贵机会。",
    voice_is_code: "<b>您的反馈，就是我们的代码。</b> 您不只是用户，更是共创者。您的每一条建议，都将直接塑造 myDelu 的未来形态。",
    privilege_title: "[阿尔法开创者特权：全功能畅用]",
    privilege_msg: "<b>阿尔法测试期间，所有创作功能免费开放。</b> 请尽情发挥想象力，无拘无束地探索。使用中的任何感受或问题，都欢迎随时告诉我们——您的声音，对我们无比珍贵。",
    legal_notice: "点击下方按钮，即表示您已知悉本服务为测试版本，并同意相关使用条款。由于处于阿尔法阶段，服务稳定性与数据保存可能无法得到保障。",
    legal_link: "使用条款",
    btn_join: "立即加入 myDelu 阿尔法测试"
  },
  'zh-TW': {
    welcome_title: "歡迎加入 myDelu 阿爾法測試",
    pioneer_intro: "<b>您是開創者。</b> 您是全球極少數首批體驗 myDelu 的用戶之一。此刻，您正與我們共同書寫 myDelu 的第一章。",
    crafting_msg: "<b>仍在精心打磨中。</b> myDelu 目前處於阿爾法階段，部分功能可能尚未完善，或偶有意外狀況。請將此視為提前見證一件傑作誕生的珍貴機會。",
    voice_is_code: "<b>您的回饋，就是我們的程式碼。</b> 您不只是使用者，更是共同創作者。您的每一條建議，都將直接塑造 myDelu 的未來形態。",
    privilege_title: "[阿爾法開創者特權：全功能暢用]",
    privilege_msg: "<b>阿爾法測試期間，所有創作功能免費開放。</b> 請盡情發揮想像力，無拘無束地探索。使用中的任何感受或問題，都歡迎隨時告訴我們——您的聲音，對我們無比珍貴。",
    legal_notice: "點擊下方按鈕，即表示您已知悉本服務為測試版本，並同意相關使用條款。由於處於阿爾法階段，服務穩定性與資料保存可能無法得到保障。",
    legal_link: "使用條款",
    btn_join: "立即加入 myDelu 阿爾法測試"
  },
  es: {
    welcome_title: "Bienvenido a myDelu - Prueba Alfa",
    pioneer_intro: "<b>Eres de los Elegidos.</b> Estás entre los primeros en el mundo (and in the universe) en entrar a myDelu. Esto no es solo una prueba; te estás uniendo a nosotros en la etapa del 'Génesis'.",
    crafting_msg: "<b>Todavía Estamos Creando.</b> myDelu está actualmente en su etapa Alfa. Esto significa que podrías encontrar algunas asperezas, bugs inesperados o funciones en desarrollo. Piensa en esto como un vistazo detrás de cámaras de una obra maestra en proceso.",
    voice_is_code: "<b>Tu Voz es Nuestro Código.</b> No eres solo un usuario; eres una extensión de nuestro equipo de desarrollo. Tus interacciones y comentarios moldearán directamente el futuro de este universo.",
    privilege_title: "[Privilegio del Pionero: Pase de Acceso Total]",
    privilege_msg: "<b>Como Pionero Alfa, tienes acceso completo a todas las funciones creativas sin costo alguno.</b> Queremos que lleves tu imaginación al límite sin barreras. A cambio, tus comentarios honestos y reportes de bugs serán nuestro mayor tesoro.",
    legal_notice: "Al hacer clic en el botón de abajo, reconoces que esta es una versión de prueba y aceptas nuestros Términos de Uso. Como versión Alfa, la estabilidad y persistencia de datos no están garantizadas.",
    legal_link: "Términos de Uso",
    btn_join: "Únete a myDelu Alfa"
  },
  'es-ES': {
    welcome_title: "Bienvenido a la Prueba Alfa de myDelu",
    pioneer_intro: "<b>Eres uno de los primeros en el universo.</b> No es solo una prueba: estás presenciando el 'Génesis' de myDelu. Tu presencia aquí es histórica.",
    crafting_msg: "<b>Aún estamos tallando la piedra.</b> myDelu está en fase Alfa: encontrarás aristas sin pulir, sorpresas inesperadas y funciones en gestación. Es como asomarte al taller de un escultor mientras da forma a una obra maestra.",
    voice_is_code: "<b>Tu voz escribe nuestro código.</b> No eres un usuario: eres coautor de este universo digital. Cada clic, cada comentario, teje el futuro de myDelu.",
    privilege_title: "[Privilegio del Pionero Alfa: Acceso Total]",
    privilege_msg: "<b>Como pionero, disfrutas de todas las herramientas creativas sin coste alguno.</b> Rompe límites, explora lo imposible. A cambio, tus críticas sinceras y hallazgos serán el alma de esta creación.",
    legal_notice: "Al pulsar el botón, reconoces que esta es una versión de prueba y aceptas nuestros Términos de Uso. Al ser Alfa, no garantizamos estabilidad ni persistencia de datos.",
    legal_link: "Términos de Uso",
    btn_join: "Unirme a la Prueba Alfa"
  },
  fr: {
    welcome_title: "Bienvenue dans le Test Alpha de myDelu",
    pioneer_intro: "<b>Vous êtes parmi les Élus du Commencement.</b> Ce n’est pas un simple test : vous assistez à la genèse d’un nouvel univers. Votre présence ici est historique.",
    crafting_msg: "<b>Nous sculptons encore l’œuvre.</b> myDelu est en phase Alpha : vous croiserez des aspérités, des surprises inattendues, des fonctions en devenir. Imaginez-vous dans l’atelier d’un artiste façonnant une œuvre vivante.",
    voice_is_code: "<b>Votre voix devient notre code.</b> Vous n’êtes pas un utilisateur : vous êtes co-créateur. Chaque interaction, chaque retour, tisse l’avenir de cet univers.",
    privilege_title: "[Privilège du Pionnier Alpha : Accès Total]",
    privilege_msg: "<b>En tant que pionnier, vous bénéficiez de toutes les fonctionnalités créatives gratuitement.</b> Osez l’impossible, repoussez les frontières. En échange, vos retours sincères seront l’âme de cette création.",
    legal_notice: "En cliquant ci-dessous, vous reconnaissez utiliser une version de test et acceptez nos Conditions d’Utilisation. Étant en phase Alpha, la stabilité et la persistance des données ne sont pas garanties.",
    legal_link: "Conditions d’Utilisation",
    btn_join: "Rejoindre le Test Alpha"
  },
  de: {
    welcome_title: "Willkommen zum myDelu Alpha-Test",
    pioneer_intro: "<b>Sie gehören zu den Ersten im Universum.</b> Dies ist keine gewöhnliche Testphase – Sie erleben die „Genesis“ von myDelu. Ihre Anwesenheit hier ist historisch.",
    crafting_msg: "<b>Wir formen das Werk noch.</b> myDelu befindet sich in der Alpha-Phase: Sie werden auf raue Kanten, unerwartete Entdeckungen und Funktionen im Werden stoßen. Stellen Sie sich vor, Sie blicken in die Werkstatt eines Künstlers, der ein Meisterwerk erschafft.",
    voice_is_code: "<b>Ihre Stimme schreibt unseren Code.</b> Sie sind kein Nutzer – Sie sind Mitgestalter. Jeder Klick, jedes Feedback webt die Zukunft von myDelu.",
    privilege_title: "[Alpha-Pionier-Vorteil: Vollzugriff]",
    privilege_msg: "<b>Als Pionier nutzen Sie alle kreativen Funktionen kostenlos.</b> Brechen Sie Grenzen, erforschen Sie das Unmögliche. Im Gegenzug werden Ihre ehrlichen Rückmeldungen die Seele dieser Schöpfung sein.",
    legal_notice: "Mit Klick auf die Schaltfläche bestätigen Sie, dass dies eine Testversion ist, und stimmen unseren Nutzungsbedingungen zu. In der Alpha-Phase können Stabilität und Datensicherheit nicht garantiert werden.",
    legal_link: "Nutzungsbedingungen",
    btn_join: "Am Alpha-Test teilnehmen"
  },
  pt: {
    welcome_title: "Bem-vindo ao myDelu - Teste Alfa",
    pioneer_intro: "<b>Você é um dos Escolhidos.</b> Você está entre os primeiros no mundo (e no universo) a entrar no myDelu. Isso não é apenas um teste; você está se juntando a nós no estágio 'Gênesis'.",
    crafting_msg: "<b>Ainda Estamos Criando.</b> myDelu está atualmente em sua fase Alfa. Isso significa que você pode encontrar algumas arestas, bugs inesperados ou recursos em desenvolvimento. Pense nisso como uma olhada nos bastidores de uma obra-prima sendo criada.",
    voice_is_code: "<b>Sua Voz é Nosso Código.</b> Você não é apenas um usuário; você é uma extensão da nossa equipe de desenvolvimento. Suas interações e feedback moldarão diretamente o futuro deste universo.",
    privilege_title: "[Privilégio do Pioneiro: Passe de Acesso Total]",
    privilege_msg: "<b>Como Pioneiro Alpha, você tem acesso completo a todos os recursos criativos sem custo.</b> Queremos que você leve sua imaginação ao limite sem barreiras. Em troca, seu feedback honesto e relatórios de bugs serão nosso maior patrimônio.",
    legal_notice: "Ao clicar no botão abaixo, você reconhece que esta é uma versão de teste e concorda com nossos Termos de Uso. Como versão Alfa, a estabilidade e persistência de dados não são garantidas.",
    legal_link: "Termos de Uso",
    btn_join: "Entrar no myDelu Alfa"
  },
  'pt-PT': {
    welcome_title: "Bem-vindo ao Teste Alfa do myDelu",
    pioneer_intro: "<b>É um dos Primeiros no Universo.</b> Isto não é apenas um teste: está a testemunhar a 'Génese' do myDelu. A sua presença aqui é histórica.",
    crafting_msg: "<b>Ainda estamos a esculpir a obra.</b> O myDelu está em fase Alfa: encontrará arestas por polir, surpresas inesperadas e funcionalidades em gestação. Imagine-se na oficina de um artista a dar forma a uma obra-prima viva.",
    voice_is_code: "<b>A sua voz escreve o nosso código.</b> Não é um utilizador: é co-criador. Cada clique, cada comentário, tece o futuro do myDelu.",
    privilege_title: "[Privilégio do Pioneiro Alfa: Acesso Total]",
    privilege_msg: "<b>Como pioneiro, tem acesso gratuito a todas as funcionalidades criativas.</b> Desafie limites, explore o impossível. Em troca, os seus comentários sinceros serão a alma desta criação.",
    legal_notice: "Ao clicar no botão, reconhece que esta é uma versão de teste e aceita os nossos Termos de Utilização. Por estar em fase Alfa, não garantimos estabilidade nem persistência de dados.",
    legal_link: "Termos de Utilização",
    btn_join: "Juntar-se ao Teste Alfa"
  },
  fil: {
    welcome_title: "Maligayang pagdating sa Alpha Test ng myDelu!",
    pioneer_intro: "<b>Ikaw ay tunay na Pioneer!</b> Isa ka sa unang grupo ng users sa buong mundo na mararanasan ang myDelu. Ngayon, kasama mo kaming sumusulat ng unang kabanata ng myDelu.",
    crafting_msg: "<b>Pinapaganda pa namin ito nang detalyado.</b> Nasa Alpha stage pa ang myDelu — maaaring hindi pa perpekto ang ilang feature o may minor bugs. Tingnan mo ito bilang bihirang pagkakataon na makita ang isang obra maestra habang ginagawa!",
    voice_is_code: "<b>Ang feedback mo ay code namin.</b> Hindi ka lang user — kasama kang gumagawa. Lahat ng suggestion mo ay direktang magdidikta sa hinaharap ng myDelu.",
    privilege_title: "[Alpha Pioneer Perk: Libreng Access sa Lahat ng Feature!]",
    privilege_msg: "<b>Sa buong Alpha test, LIBRE mong magagamit ang LAHAT ng creative feature.</b> Galawin ang imagination mo nang walang takot! Kung may sasabihin ka man, sabihin mo lang — ang boses mo ang pinakamahalaga para sa amin.",
    legal_notice: "Sa pag-click sa button sa ibaba, inaamin mong nauunawaan mo na ito ay test version at pumapayag ka sa aming Terms of Use. Dahil ito ay Alpha version, maaaring hindi magarantiyado ang stability at data retention.",
    legal_link: "Terms of Use",
    btn_join: "Sumali sa Alpha Test Ngayon!"
  },
  th: {
    welcome_title: "ยินดีต้อนรับสู่การทดสอบอัลฟ่าของ myDelu",
    pioneer_intro: "<b>คุณคือผู้บุกเบิกตัวจริง!</b> คุณได้รับเชิญให้เป็นหนึ่งในกลุ่มผู้ใช้งานจำนวนน้อยทั่วโลกที่ได้สัมผัส myDelu เป็นคนแรก ตอนนี้ คุณกำลังร่วมสร้างประวัติศาสตร์ไปกับเรา",
    crafting_msg: "<b>เรายังคงขัดเกลาอย่างตั้งใจ</b> myDelu อยู่ในช่วงอัลฟ่า บางฟีเจอร์อาจยังไม่สมบูรณ์ หรือมีข้อผิดพลาดเล็กน้อย แต่นี่คือโอกาสพิเศษที่คุณจะได้เห็นผลงานชิ้นเอกถูกหล่อหลอมแบบเรียลไทม์!",
    voice_is_code: "<b>ความคิดเห็นของคุณ คือโค้ดของเรา</b> คุณไม่ใช่แค่ผู้ใช้งาน แต่คือผู้ร่วมสร้าง myDelu ทุกคำแนะนำของคุณจะถูกนำไปใช้จริงเพื่อสร้างอนาคตของ myDelu",
    privilege_title: "[สิทธิพิเศษผู้บุกเบิกอัลฟ่า: ใช้งานทุกฟีเจอร์ฟรี!]",
    privilege_msg: "<b>ตลอดช่วงอัลฟ่า คุณสามารถใช้ฟีเจอร์สร้างสรรค์ทั้งหมดได้โดยไม่มีค่าใช้จ่าย</b> ลองเล่นให้เต็มที่ ไม่ต้องกังวล! หากมีอะไรอยากบอก โปรดแชร์กับเราเสมอ — ความคิดเห็นของคุณมีค่ามากกว่าที่คุณคิด",
    legal_notice: "การคลิกปุ่มด้านล่าง ถือว่าคุณเข้าใจแล้วว่าบริการนี้เป็นเวอร์ชันทดสอบ และคุณยอมรับข้อกำหนดการใช้งาน โปรดทราบว่าเนื่องจากเป็นเวอร์ชันอัลฟ่า ความเสถียรของบริการและการเก็บรักษาข้อมูลอาจไม่ได้รับการรับประกัน",
    legal_link: "ข้อกำหนดการใช้งาน",
    btn_join: "เข้าร่วมการทดสอบอัลฟ่าเลยตอนนี้!"
  },
  vi: {
    welcome_title: "Chào mừng bạn đến với bản thử nghiệm Alpha của myDelu!",
    pioneer_intro: "<b>Bạn chính là người tiên phong!</b> Bạn được chọn vào nhóm người dùng đầu tiên trên thế giới trải nghiệm myDelu. Ngay lúc này, bạn đang cùng chúng tôi viết nên chương đầu tiên của myDelu.",
    crafting_msg: "<b>Chúng tôi vẫn đang hoàn thiện từng chi tiết.</b> myDelu hiện ở giai đoạn Alpha — một số tính năng có thể chưa hoàn chỉnh hoặc xảy ra lỗi nhỏ. Hãy xem đây là cơ hội hiếm có để chứng kiến một kiệt tác được hình thành theo thời gian thực!",
    voice_is_code: "<b>Ý kiến của bạn chính là mã nguồn của chúng tôi.</b> Bạn không chỉ là người dùng, mà là cộng sự sáng tạo. Mọi phản hồi của bạn sẽ trực tiếp định hình tương lai của myDelu.",
    privilege_title: "[Đặc quyền Tiên phong Alpha: Truy cập mọi tính năng miễn phí!]",
    privilege_msg: "<b>Trong suốt giai đoạn Alpha, bạn được sử dụng MIỄN PHÍ mọi tính năng sáng tạo.</b> Hãy tha hồ khám phá, không giới hạn! Nếu có bất kỳ cảm nhận hay vấn đề nào, đừng ngần ngại chia sẻ — ý kiến của bạn là điều quý giá nhất với chúng tôi.",
    legal_notice: "Bằng cách nhấn nút bên dưới, bạn xác nhận đã hiểu đây là phiên bản thử nghiệm và đồng ý với Điều khoản sử dụng. Do đây là bản Alpha, độ ổn định và lưu trữ dữ liệu có thể không được đảm bảo.",
    legal_link: "Điều khoản sử dụng",
    btn_join: "Tham gia thử nghiệm Alpha ngay!"
  },
  id: {
    welcome_title: "Selamat datang di Uji Coba Alpha myDelu!",
    pioneer_intro: "<b>Kamu adalah pelopor sejati!</b> Kamu termasuk segelintir orang pertama di dunia yang mencoba myDelu. Saat ini, kamu sedang menulis bab pertama sejarah myDelu bersama kami.",
    crafting_msg: "<b>Kami masih menyempurnakan setiap detail.</b> myDelu saat ini dalam tahap Alpha — beberapa fitur mungkin belum sempurna atau ada bug kecil. Anggap ini sebagai kesempatan langka menyaksikan sebuah mahakarya terbentuk secara langsung!",
    voice_is_code: "<b>Saranmu adalah kode kami.</b> Kamu bukan sekadar pengguna, tapi rekan kreator. Setiap masukanmu akan langsung membentuk masa depan myDelu.",
    privilege_title: "[Hak Istimewa Pelopor Alpha: Akses Semua Fitur Gratis!]",
    privilege_msg: "<b>Sepanjang uji coba Alpha, kamu bisa menggunakan SEMUA fitur kreatif secara GRATIS.</b> Jelajahi sepuasnya, tanpa batas! Jika ada masukan atau masalah, jangan ragu beri tahu kami — suaramu adalah hal paling berharga bagi kami.",
    legal_notice: "Dengan menekan tombol di bawah, kamu mengonfirmasi bahwa ini adalah versi uji coba dan menyetujui Ketentuan Penggunaan. Karena ini versi Alpha, stabilitas layanan dan penyimpanan data mungkin tidak dijamin.",
    legal_link: "Ketentuan Penggunaan",
    btn_join: "Gabung Uji Coba Alpha Sekarang!"
  },
  hi: {
    welcome_title: "myDelu अल्फा टेस्ट में आपका स्वागत है!",
    pioneer_intro: "<b>आप एक सच्चे अग्रदूत हैं!</b> आप दुनिया के उन कुछ चुनिंदा उपयोगकर्ताओं में से हैं जिन्हें myDelu का पहला अनुभव करने का मौका मिला है। इस पल, आप हमारे साथ myDelu का पहला अध्याय लिख रहे हैं।",
    crafting_msg: "<b>हम अभी भी हर विवरण को सुधार रहे हैं।</b> myDelu अभी अल्फा चरण में है — कुछ सुविधाएँ अभी पूरी नहीं हुई हो सकतीं या छोटी त्रुटियाँ हो सकती हैं। इसे एक दुर्लभ अवसर मानें जहाँ आप एक शाहकार को जन्म लेते हुए देख सकते हैं!",
    voice_is_code: "<b>आपकी राय हमारा कोड है।</b> आप केवल उपयोगकर्ता नहीं, बल्कि सह-निर्माता हैं। आपका हर सुझाव myDelu के भविष्य को सीधे आकार देगा।",
    privilege_title: "[अल्फा अग्रदूत लाभ: सभी सुविधाओं का निःशुल्क उपयोग!]",
    privilege_msg: "<b>अल्फा टेस्ट के दौरान, आप सभी रचनात्मक सुविधाओं का निःशुल्क उपयोग कर सकते हैं।</b> बिना किसी डर के अपनी कल्पना को आज़ादी से उड़ाएँ! अगर कुछ कहना हो, तो बिल्कुल संकोच न करें — आपकी आवाज़ हमारे लिए सबसे कीमती है।",
    legal_notice: "नीचे दिए गए बटन पर क्लिक करके, आप पुष्टि करते हैं कि यह एक टेस्ट वर्जन है और आप हमारी उपयोग की शर्तों से सहमत हैं। चूँकि यह अल्फा वर्जन है, सेवा स्थिरता और डेटा संरक्षण की गारंटी नहीं है।",
    legal_link: "उपयोग की शर्तें",
    btn_join: "अभी अल्फा टेस्ट में शामिल हों!"
  },
  ar: {
    welcome_title: "مرحباً بك في اختبار ألفا لـ myDelu",
    pioneer_intro: "<b>أنت من السبّاقين الأوائل في هذا الكون.</b> هذه ليست مجرد تجربة عادية — بل أنت تشهد 'التكوين' الأول لـ myDelu. وجودك هنا تاريخي.",
    crafting_msg: "<b>ما زلنا ننحت التحفة.</b> myDelu الآن في مرحلة ألفا: ستجد زوايا خشنة، مفاجآت غير متوقعة، وميزات قيد التكوّن. تخيّل أنك داخل ورشة فنانٍ يصوغ عملاً خالداً أمام عينيك.",
    voice_is_code: "<b>صوتك هو كودنا.</b> لست مجرد مستخدم — بل شريك في الإبداع. كل نقرة، وكل تعليق، ينسجان مستقبل هذا الكون.",
    privilege_title: "[امتياز رائد ألفا: وصول كامل]",
    privilege_msg: "<b>كمُبتكر أول، يمكنك استخدام جميع الميزات الإبداعية مجاناً.</b> اكسر الحدود، استكشف المستحيل. وفي المقابل، ستكون ملاحظاتك الصادقة هي روح هذا الإبداع.",
    legal_notice: "بالنقر على الزر أدناه، فإنك تقر بأن هذه نسخة تجريبية وتوافق على شروط الاستخدام. وبما أنها نسخة ألفا، فلا يمكن ضمان استقرار الخدمة أو بقاء البيانات.",
    legal_link: "شروط الاستخدام",
    btn_join: "الانضمام إلى اختبار ألفا الآن"
  },
  ru: {
    welcome_title: "Добро пожаловать в myDelu - Альфа-тест",
    pioneer_intro: "<b>Вы - Избранные.</b> Вы среди самых первых в мире (и во вселенной), кто входит в myDelu. Это не просто тест; вы присоединяетесь к нам на этапе 'Генезиса'.",
    crafting_msg: "<b>Мы Всё Ещё Создаём.</b> myDelu находится на стадии Альфа-версии. Это означает, что вы можете столкнуться с некоторыми недоработками, неожиданными багами или функциями в разработке. Представьте это как взгляд за кулисы создания шедевра.",
    voice_is_code: "<b>Ваш Голос - Наш Код.</b> Вы не просто пользователь; вы - продолжение нашей команды разработчиков. Ваши действия и отзывы напрямую формируют будущее этой вселенной.",
    privilege_title: "[Привилегия Первопроходца: Полный Доступ]",
    privilege_msg: "<b>Как Альфа-первопроходец, вы имеете полный доступ ко всем творческим функциям бесплатно.</b> Мы хотим, чтобы вы раздвинули границы своего воображения без каких-либо барьеров. В ответ ваши честные отзывы и баг-репорты станут нашим величайшим достоянием.",
    legal_notice: "Нажимая кнопку ниже, вы подтверждаете, что это тестовая версия, и соглашаетесь с нашими Условиями использования. Как Альфа-версия, стабильность и сохранность данных не гарантируются.",
    legal_link: "Условия использования",
    btn_join: "Присоединиться к myDelu Альфа"
  }
};

function detectLanguage(): SupportedLanguage {
  const browserLang = navigator.language.toLowerCase();
  if (browserLang.startsWith('ko')) return 'ko';
  if (browserLang.startsWith('ja')) return 'ja';
  if (browserLang.includes('tw') || browserLang.includes('hk')) return 'zh-TW';
  if (browserLang.startsWith('zh')) return 'zh-CN';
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
    // V640: MyDeluHome 활성화 시 이 온보딩 모달 표시하지 않음
    if (isMyDeluHomeEnabled()) {
      setIsVisible(false);
      return;
    }
    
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
                <h3 className="font-semibold text-white mb-2" dangerouslySetInnerHTML={{ __html: section.h }} />
                {section.p.map((paragraph, pIdx) => (
                  <p key={pIdx} className="mb-2 leading-relaxed" dangerouslySetInnerHTML={{ __html: paragraph }} />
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