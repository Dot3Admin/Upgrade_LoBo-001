export type DisclaimerSection = {
  h: string;
  p: string[];
};

export type DisclaimerContent = {
  title: string;
  last_updated: string;
  sections: DisclaimerSection[];
};

// 1. 신규 언어 키 추가 (fil, hi, ar, pt-PT, es-ES) 1/22/26
export type DisclaimerLanguage =
  | "ko"
  | "en"
  | "ja"
  | "zh-CN"
  | "zh-TW"
  | "es"
  | "es-ES"
  | "fr"
  | "vi"
  | "th"
  | "id"
  | "de"
  | "pt"
  | "pt-PT"
  | "fil"
  | "hi"
  | "ar"
  | "ru";

export type AnonymizationContent = {
  title: string;
  p: string[];
  footer_link: string;
};

export const ANONYMIZATION_CONTENT: Record<
  DisclaimerLanguage,
  AnonymizationContent
> = {
  ko: {
    title: "익명화 보호 시스템",
    p: [
      "등장인물의 초상권 문제를 예방하기 위해, 읽는 사람이 원하는 인물로 이름을 변환하여 감상할 수 있는 기능입니다.",
      "독자는 자신이 원하는 이름으로 자유롭게 캐릭터를 바꿔 이야기에 더 깊이 몰입할 수 있습니다.",
    ],
    footer_link: "전체 면책 조항 및 이용 약관 보기",
  },
  en: {
    title: "Anonymization Protection System",
    p: [
      "This feature converts characters to prevent portrait rights issues, allowing readers to enjoy the story with any names they choose.",
      "Readers can freely switch character names to their preference for a more personalized and immersive experience.",
    ],
    footer_link: "View Full Disclaimer and Terms",
  },
  ja: {
    title: "匿名化保護システム",
    p: [
      "肖像権の問題を回避するため、読者が好きな名前にキャラクターを変換して楽しめる機能です。",
      "読者は自分好みの名前に自由に入れ替えることで、物語にさらに深く没入できます。",
    ],
    footer_link: "免責事項および利用規約の全文を表示",
  },
  "zh-CN": {
    title: "匿名保护系统",
    p: [
      "此功能可以转换角色名称以避免肖像权问题，允许读者将角色更名为自己喜欢的名称进行阅读。",
      "读者可以根据个人喜好自由更改名称，从而获得更具代入感的沉浸式体验。",
    ],
    footer_link: "查看免责声明及使用条款全文",
  },
  "zh-TW": {
    title: "匿名保護系統",
    p: [
      "此功能可以轉換角色名稱以避免肖像權問題，允許讀者將角色更名為自己喜歡의名稱進行閱讀。",
      "讀者可以根據個人喜好自由更改名稱，從而獲得更具代入感的沉浸式體驗。",
    ],
    footer_link: "查看免責聲明及使用條款全文",
  },
  es: {
    title: "Sistema de Protección de Anonimato",
    p: [
      "Esta función convierte los nombres de los personajes para evitar problemas de derechos de imagen, permitiendo que el lector elija los nombres que desee.",
      "Los lectores pueden cambiar libremente los nombres a su gusto para sumergirse mejor en la historia.",
    ],
    footer_link: "Ver Aviso Legal y Términos completos",
  },
  "es-ES": {
    title: "Sistema de Protección de Anonimato",
    p: [
      "Esta función modifica los nombres de los personajes para evitar conflictos de derechos de imagen, permitiendo al usuario elegir sus propios nombres.",
      "Los lectores pueden personalizar los nombres de los personajes para una experiencia más inmersiva.",
    ],
    footer_link: "Ver el Aviso Legal y los Términos de Uso completos",
  },
  fr: {
    title: "Système de Protection d'Anonymat",
    p: [
      "Cette fonction convertit les noms des personnages pour éviter les problèmes de droits à l'image, permettant aux lecteurs de choisir les noms qu'ils préfèrent.",
      "Les lecteurs peuvent changer librement les noms pour une immersion plus profonde et personnalisée dans l'histoire.",
    ],
    footer_link: "Voir les Mentions Légales et Conditions",
  },
  vi: {
    title: "Hệ Thống Bảo Vệ Ẩn Danh",
    p: [
      "Tính năng này chuyển đổi tên nhân vật để tránh các vấn đề về bản quyền hình ảnh, cho phép người đọc thay đổi tên theo ý muốn.",
      "Người đọc có thể tự do thay đổi tên nhân vật để tăng cường sự nhập vai và trải nghiệm câu chuyện tốt hơn.",
    ],
    footer_link: "Xem toàn bộ Miễn trừ trách nhiệm và Điều khoản",
  },
  th: {
    title: "ระบบปกป้องการนิรนาม",
    p: [
      "ฟีเจอร์นี้จะเปลี่ยนชื่อตัวละครเพื่อป้องกันปัญหาละเมิดสิทธิในภาพลักษณ์ โดยให้ผู้อ่านเลือกชื่อที่ต้องการได้เอง",
      "ผู้อ่านสามารถเปลี่ยนชื่อตัวละครได้อย่างอิสระตามความชอบ เพื่อความเพลิดเพลินและสมจริงยิ่งขึ้นในการอ่าน",
    ],
    footer_link: "ดูข้อสงวนสิทธิ์และเงื่อนไขทั้งหมด",
  },
  id: {
    title: "Sistem Perlindungan Anonimitas",
    p: [
      "Fitur ini mengubah nama karakter untuk menghindari masalah hak citra, memungkinkan pembaca memilih nama sesuai keinginan.",
      "Pembaca dapat mengganti nama karakter dengan bebas untuk pengalaman membaca yang lebih mendalam dan personal.",
    ],
    footer_link: "Lihat Penafian dan Ketentuan Lengkap",
  },
  de: {
    title: "Anonymisierungs-Schutzsystem",
    p: [
      "Diese Funktion wandelt Namen um, um Probleme mit Bildrechten zu vermeiden, sodass Leser die Namen nach Belieben anpassen können.",
      "Leser können Charakternamen frei wählen, um noch tiefer in die Geschichte einzutauchen.",
    ],
    footer_link: "Vollständigen Haftungsausschluss anzeigen",
  },
  pt: {
    title: "Sistema de Proteção de Anonimato",
    p: [
      "Este recurso converte os nomes dos personagens para evitar problemas de direitos de imagem, permitiendo que o leitor escolha os nomes que desejar.",
      "Os leitores podem alterar livremente os nomes para uma experiência mais profunda e imersiva.",
    ],
    footer_link: "Ver Aviso Legal e Termos Completos",
  },
  "pt-PT": {
    title: "Sistema de Proteção de Anonimato",
    p: [
      "Esta funcionalidade altera os nomes das personagens para evitar questões de direitos de imagem, permitindo ao leitor escolher os nomes que preferir.",
      "Os leitores podem mudar livremente os nomes para uma imersão mais profunda na história.",
    ],
    footer_link: "Ver Aviso Legal e Termos de Utilização",
  },
  fil: {
    title: "Sistema ng Proteksyon sa Pag-anonymize",
    p: [
      "Pinapalitan ng feature na ito ang mga pangalan ng karakter upang maiwasan ang isyu sa portrait rights, na nagbibigay-daan sa mga mambabasa na pumili ng pangalang gusto nila.",
      "Maaaring malayang baguhin ng mga mambabasa ang mga pangalan para sa mas personal at immersive na karanasan.",
    ],
    footer_link: "Tingnan ang Buong Disclaimer at Mga Tuntunin",
  },
  hi: {
    title: "अनामीकरण संरक्षण प्रणाली",
    p: [
      "यह सुविधा पात्रों के नाम बदल देती है ताकि पोर्ट्रेट अधिकारों की समस्याओं से बचा जा सके, जिससे पाठक अपनी पसंद के नाम चुन सकें।",
      "पाठक कहानी में गहराई से डूबने के लिए पात्रों के नाम स्वतंत्र रूप से बदल सकते हैं।",
    ],
    footer_link: "पूर्ण अस्वीकरण और शर्तें देखें",
  },
  ar: {
    title: "نظام حماية إخفاء الهوية",
    p: [
      "تقوم هذه الميزة بتحويل أسماء الشخصيات لتجنب مشاكل حقr�ق الصور، مما يسمح للقراء باختيار الأسماء التي يفضلونها.",
      "يمكن للقراء تغيير أسماء الشخصيات بحرية للحصول على تجربة أكثر عمقاً وانغماساً في القصة.",
    ],
    footer_link: "عرض إخلاء المسؤولية والشروط بالكامل",
  },
  ru: {
    title: "Система защиты анонимности",
    p: [
      "Эта функция меняет имена персонажей, чтобы предотвратить проблемы с правами на изображение.",
      "Читатели могут свободно менять имена персонажей для более личного и глубокого погружения в историю.",
    ],
    footer_link: "Посмотреть полный отказ от ответственности и условия",
  },
};

export const DISCLAIMER_TERMS: Record<DisclaimerLanguage, DisclaimerContent> = {
  ko: {
    title: "myDelu 면책 조항 및 이용 약관",
    last_updated: "최종 업데이트: 2026년 1월 22일",
    sections: [
      {
        h: "1. 책임의 한계",
        p: [
          '본 서비스는 "있는 그대로" 제공됩니다. 회사의 고의 또는 중대한 과실이 없는 한, 회사는 서비스 이용 중 발생하는 예상치 못한 문제나 간접적 손해에 대해 책임을 지지 않습니다. [cite: 37]',
          "회사가 사용자에게 부담하는 총 배상 책임은 미화 100달러($100) 또는 지난 12개월간 귀하가 회사에 지불한 금액 중 적은 금액을 초과하지 않습니다. [cite: 38]",
        ],
      },
      {
        h: "2. 창작물에 대한 책임",
        p: [
          "사용자 책임: 귀하가 생성한 모든 콘텐츠(텍스트, 이미지 등)에 대한 책임은 전적으로 제작자인 귀하에게 있습니다. 콘텐츠가 제3자의 저작권 등 권리를 침해하지 않는지 직접 확인해야 합니다. [cite: 40, 41]",
          "AI의 특성: AI 결과물의 정확성, 독창성 또는 저작권 적합성을 회사가 보장하지 않습니다. 공개 전 반드시 사용자가 직접 검토하시길 권장합니다. [cite: 42]",
        ],
      },
      {
        h: "3. 지식재산권 및 수익화",
        p: [
          "소유권: 귀하가 본 서비스를 통해 창작한 콘텐츠의 지식재산권은 원칙적으로 귀하에게 귀속 됩니다. [cite: 44]",
          "이용 허락: 귀하는 서비스의 운영, 홍보, 그리고 AI 모델 최적화 및 서비스 개선을 목적으로 회사가 해당 콘텐츠를 사용, 복제, 수정 및 전시할 수 있는 비독점적 무상 라이선스를 회사에 부여합니다. [cite: 45]",
          "수익 창출: 공식 기능(후원 등)을 통한 영리 활동은 적극 권장 됩니다. 다만, 회사의 서면 동의 없는 외부 플랫폼으로의 무단 대량 재판매는 금지됩니다. [cite: 46, 47]",
        ],
      },
      {
        h: "4. 금지 행위 및 무관용 원칙",
        p: [
          "4.1 엄격 금지 사항: 사용자는 myDelu를 이용하여 다음과 같은 내용이 포함된 콘텐츠를 생성, 업로드 또는 공유하는 것이 엄격히 금지됩니다. [cite: 49]",
          "• 아동 및 청소년 보호, 테러 및 폭력, 혐오 표현 및 차별, 괴롭힘 및 개인정보 침해(동의 없는 딥페이크 포함) 등. [cite: 50-53]",
          "4.2 사용자의 전적인 책임: 귀하는 귀하가 생성한 콘텐츠의 유일한 제작자이자 발행인임을 인정합니다. 발생하는 모든 법적 결과에 대한 책임은 전적으로 귀하에게 있습니다. [cite: 54, 55]",
          "4.3 강제 조치: 회사는 위반 확인 시 사전 통지 없이 해당 계정을 영구적으로 정지할 수 있는 권리를 보유합니다. [cite: 57]",
        ],
      },
      {
        h: "5. 데이터 및 개인정보",
        p: [
          "서비스 개선: 회사는 AI 모델 최적화 및 서비스 품질 향상을 위해 사용자의 이용 패턴 및 생성 콘텐츠를 수집하고 분석할 수 있습니다. [cite: 59]",
          "알파 테스트 특성: 본 서비스는 실험적 단계에 있습니다. 시스템 업데이트 과정에서 데이터 보존이 보장되지 않을 수 있음을 이해해 주세요. [cite: 60]",
          "연령 제한: 성인 전용 콘텐츠는 만 18세 이상의 사용자만 이용 가능합니다. [cite: 61]",
        ],
      },
      {
        h: "6. 준거법 및 관할",
        p: [
          "본 약관은 대한민국 법률에 따라 해석됩니다. 서비스 이용과 관련하여 발생한 분쟁의 제1심 관할법원은 대한민국 서울중앙지방법원으로 합니다. [cite: 63]",
        ],
      },
      {
        h: "7. 문의처",
        p: [
          "회사: (주)닫닫닫 (DotDotDot Co. Ltd.) [cite: 65]",
          "이메일: dev@dot3company.com [cite: 66]",
        ],
      },
    ],
  },
  en: {
    title: "DISCLAIMER AND TERMS OF USE: myDelu",
    last_updated: "Last Updated: January 22, 2026",
    sections: [
      {
        h: "1. LIMITATION OF LIABILITY",
        p: [
          'This platform is provided "AS IS." To the fullest extent permitted by law, DotDotDot Co. Ltd. disclaims all warranties. Unless caused by intentional misconduct or gross negligence, our total liability shall not exceed one hundred dollars ($100) or the amount you have paid to us in the past twelve (12) months, whichever is less.',
        ],
      },
      {
        h: "2. USER-GENERATED CONTENT & AI LIMITATIONS",
        p: [
          "<b>User Responsibility:</b> You retain full responsibility for any content you create. You are solely responsible for ensuring that your content does not infringe on third-party rights.",
          "<b>AI Output:</b> We do not guarantee that AI-generated content is original, factually accurate, or free from copyright infringement. You must review and verify all AI output before public use.",
        ],
      },
      {
        h: "3. INTELLECTUAL PROPERTY & MONETIZATION",
        p: [
          "<b>Ownership:</b> As between you and DotDotDot Co. Ltd., **you own the intellectual property rights to the content you create using our services.**",
          "<b>License to Us:</b> By creating content, you grant us a non-exclusive, royalty-free, worldwide license to use, host, reproduce, and modify your content for the purposes of operating, promoting, and improving our services (including AI model optimization).",
          "<b>Monetization:</b> We encourage monetization through official platform features. However, unauthorized mass resale or redistribution on external platforms without our prior written consent is strictly prohibited.",
        ],
      },
      {
        h: "4. PROHIBITED CONDUCT & ZERO TOLERANCE POLICY",
        p: [
          "<b>4.1 Strict Prohibitions:</b> You are strictly prohibited from using myDelu to create, upload, or share any content that involves:",
          "<span style='margin-left: 20px;'><b>Child Safety:</b> Content that depicts, promotes, or facilitates child sexual abuse, exploitation, or any harm to minors.</span>",
          "<span style='margin-left: 20px;'><b>Terrorism & Violence:</b> Content that encourages terrorist activities, violent extremism, or self-harm/suicide.</span>",
          "<span style='margin-left: 20px;'><b>Hate Speech & Discrimination:</b> Content that promotes hatred or discrimination based on race, religion, ethnicity, gender, disability, or sexual orientation.</span>",
          "<span style='margin-left: 20px;'><b>Harassment & Privacy:</b> Content intended to harass, defame, or violate the privacy of others (including non-consensual deepfakes).</span>",
          "<b>4.2 User Sole Responsibility:</b> You acknowledge that you are the sole creator and publisher of your content. Any legal consequences arising from the creation or public sharing of prohibited content are entirely your responsibility. DotDotDot Co. Ltd. does not endorse user-generated content and will cooperate fully with law enforcement agencies if violations are detected.",
          "<b>4.3 Enforcement:</b> We reserve the right to monitor, flag, and permanently ban any account found violating these terms without prior notice.",
        ],
      },
      {
        h: "5. PRIVACY & DATA",
        p: [
          "<b>Service Improvement:</b> We may collect and analyze usage patterns and generated content to optimize our AI models and enhance service quality.",
          "<b>Alpha Test Disclaimer:</b> As this is an Alpha Test phase, data persistence is not guaranteed. We are not liable for any loss of data due to technical resets.",
          "<b>Age Restriction:</b> Users must be at least 18 years of age to access or create adult-oriented content.",
        ],
      },
      {
        h: "6. GOVERNING LAW and Jurisdiction",
        p: [
          "These Terms shall be governed by the laws of the Republic of Korea. Any legal proceedings shall be brought exclusively in the Seoul Central District Court of Korea.",
        ],
      },
      {
        h: "7. CONTACT INFORMATION",
        p: [
          "<span style='margin-left: 20px'><b>Company:</b> DotDotDot Co. Ltd.<br><b>Email:</b> <a href='mailto:dev@dot3company.com' style='color: #60a5fa; text-decoration: underline;'>dev@dot3company.com</a></span>",
        ],
      },
    ],
  },
  ja: {
    title: "myDelu 免責事項および利用規約",
    last_updated: "最終更新日：2026年1月22日",
    sections: [
      {
        h: "1. 責任の制限",
        p: [
          "本サービスは「現状有姿」で提供されます。故意または重過失を除き、弊社は責任を負いません。",
          "賠償責任の上限は100米ドルまたは支払額の低い方とします。",
        ],
      },
      {
        h: "2. コンテンツの責任",
        p: [
          "ユーザー責任：作成した全てのコンテンツの責任は制作者に帰属します。",
          "AIの特性：AI出力の正確性や著作権適合性は保証されません。",
        ],
      },
      {
        h: "3. 知的財産権と収益化",
        p: [
          "所有権：創出したコンテンツの知的財産権はユーザーに帰属します。",
          "利用許諾：運営、宣伝、AI最適化を目的に非独占的ライセンスを付与します。",
        ],
      },
      {
        h: "4. 禁止事項",
        p: [
          "4.1 厳禁事項：児童保護、テロ、ヘ이트スピーチ、嫌がらせは厳禁です。",
          "4.2 全責任：全責任はユーザーにあり、弊社は捜査機関に協力します。",
          "4.3 強制措置：違反時は予告なくアカウントを永久停止します。",
        ],
      },
      {
        h: "5. データとプライバシー",
        p: [
          "サービス改善：AI最適化のため利用パターンを収集・分析します。",
          "アルファテスト：データの永続性は保証されません。18歳以上限定。",
        ],
      },
      {
        h: "6. 準拠法および管轄",
        p: ["韓国法に基づき解釈されます。管轄はソウル中央地方裁判所とします。"],
      },
      {
        h: "7. お問い合わせ",
        p: ["会社：DotDotDot Co. Ltd.", "メール：dev@dot3company.com"],
      },
    ],
  },
  "zh-CN": {
    title: "myDelu 免责声明及使用条款",
    last_updated: "最后更新：2026年1月22日",
    sections: [
      {
        h: "1. 责任限制",
        p: ["本服务按「现状」提供。赔偿限额为100美元或近12个月支付金额。"],
      },
      {
        h: "2. 内容责任",
        p: [
          "用户责任：您对所创内容承担全部责任。",
          "AI特性：不保证AI输出的准确性或版权合规性。",
        ],
      },
      {
        h: "3. 知识产权与收益化",
        p: [
          "所有权：内容知识产权归您所有。您授权公司进行AI模型优化。",
          "收益化：严禁未经书面同意在大规模转售。",
        ],
      },
      {
        h: "4. 禁止行为",
        p: [
          "4.1 严禁：严禁涉及儿童、恐怖主义、仇恨言论的内容。",
          "4.2 用户全责：您是唯一发布者。",
          "4.3 强制措施：保留封禁违规账户的权利。",
        ],
      },
      {
        h: "5. 数据与隐私",
        p: ["分析使用模式以优化模型。Alpha阶段不保证数据持久性。18岁以上。"],
      },
      { h: "6. 准据法与管辖", p: ["受大韩民国法律管辖。首尔中央地方法院。"] },
      {
        h: "7. 联系方式",
        p: ["公司：DotDotDot Co. Ltd.", "邮箱：dev@dot3company.com"],
      },
    ],
  },
  "zh-TW": {
    title: "myDelu 免責聲明及使用條款",
    last_updated: "最後更新：2026년 1월 22일",
    sections: [
      {
        h: "1. 責任限制",
        p: ["本服務按「現狀」提供。賠償限額為100美元或近12個月支付金額。"],
      },
      {
        h: "2. 內容責任",
        p: [
          "用戶責任：您對所創內容承擔全部責任。",
          "AI特性：不保證AI輸出的準確性或版權合規性。",
        ],
      },
      {
        h: "3. 知識產權與收益化",
        p: [
          "所有權：內容知識產權歸您所有。您授權公司進行AI模型優化。",
          "收益化：嚴禁未經書面同意在外部大規模轉售。",
        ],
      },
      {
        h: "4. 禁止行為",
        p: [
          "4.1 嚴禁：嚴禁涉及兒童、恐怖主義、仇恨言論的内容。",
          "4.2 用戶全責：您是唯一發佈者。",
          "4.3 強制措施：保留封禁違規帳戶的權利。",
        ],
      },
      {
        h: "5. 數據與隱私",
        p: ["分析使用模式以優化模型。Alpha階段不保證數據持久性。18歲以上。"],
      },
      { h: "6. 準據法與管轄", p: ["受大韓民國法律管轄。首爾中央地方法院。"] },
      {
        h: "7. 聯繫方式",
        p: ["公司：DotDotDot Co. Ltd.", "郵箱：dev@dot3company.com"],
      },
    ],
  },
  es: {
    title: "Aviso Legal y Términos de Uso de myDelu",
    last_updated: "Última actualización: 22 de enero de 2026",
    sections: [
      {
        h: "1. Limitación de responsabilidad",
        p: [
          "Plataforma proporcionada 'TAL CUAL'. Responsabilidad limitada a $100.",
        ],
      },
      {
        h: "2. Contenido e IA",
        p: [
          "Usted es responsable de su contenido. La IA no garantiza precisión.",
        ],
      },
      {
        h: "3. Propiedad Intelectual",
        p: [
          "Usted es dueño de su contenido. Nos otorga licencia para optimización de IA.",
        ],
      },
      {
        h: "4. Conducta Prohibida",
        p: [
          "4.1 Prohibiciones: Seguridad infantil y odio están estrictamente prohibidos.",
          "4.2 Responsabilidad: Usted es el único creador.",
          "4.3 Aplicación: Cuentas pueden ser baneadas sin aviso.",
        ],
      },
      {
        h: "5. Privacidad y Datos",
        p: [
          "Mejora de IA mediante análisis. Datos no garantizados en fase Alpha. 18+ años.",
        ],
      },
      { h: "6. Ley Aplicable", p: ["Leyes de la República de Corea. Seúl."] },
      { h: "7. Contacto", p: ["DotDotDot Co. Ltd. / dev@dot3company.com"] },
    ],
  },
  "es-ES": {
    title: "Términos de Uso de myDelu (España)",
    last_updated: "Última actualización: 22 de enero de 2026",
    sections: [
      {
        h: "1. Limitación de responsabilidad",
        p: ["Proporcionado 'TAL CUAL'. Responsabilidad máxima de $100."],
      },
      {
        h: "2. Contenido del usuario",
        p: ["Usted es el único responsable del contenido creado."],
      },
      {
        h: "3. Propiedad Intelectual",
        p: [
          "Los derechos le pertenecen. Licencia otorgada para mejorar el servicio.",
        ],
      },
      {
        h: "4. Conducta Prohibida",
        p: [
          "4.1 Prohibiciones: Contenido ilegal y acoso prohibidos.",
          "4.3 Ejecución: Suspensión de cuenta por violaciones.",
        ],
      },
      {
        h: "5. Privacidad",
        p: ["Optimización de IA. Fase Alpha: datos volátiles. 18+ años."],
      },
      { h: "6. Ley Aplicable", p: ["Leyes de Corea. Tribunal de Seúl."] },
      { h: "7. Contacto", p: ["dev@dot3company.com"] },
    ],
  },
  fr: {
    title: "Mentions Légales et Conditions - myDelu",
    last_updated: "Mise à jour : 22 janvier 2026",
    sections: [
      {
        h: "1. Limite de responsabilité",
        p: ["Fourni 'EN L'ÉTAT'. Responsabilité limitée à 100 $."],
      },
      {
        h: "2. Responsabilité et IA",
        p: ["Vous êtes responsable du contenu créé ; respectez les tiers."],
      },
      {
        h: "3. Propriété intellectuelle",
        p: [
          "Vos droits vous appartiennent. Licence accordée pour optimiser l'IA.",
        ],
      },
      {
        h: "4. Conduite interdite",
        p: [
          "4.1 Interdictions : Haine et terrorisme interdits.",
          "4.3 Application : Bannissement sans préavis.",
        ],
      },
      {
        h: "5. Confidentialité",
        p: [
          "Analyse pour amélioration. Phase Alpha : pas de garantie de données. 18+ ans.",
        ],
      },
      { h: "6. Loi et juridiction", p: ["Loi de Corée. Tribunal de Séoul."] },
      { h: "7. Contact", p: ["dev@dot3company.com"] },
    ],
  },
  vi: {
    title: "Điều khoản sử dụng myDelu",
    last_updated: "Cập nhật: 22 tháng 1, 2026",
    sections: [
      {
        h: "1. Giới hạn trách nhiệm",
        p: ["Dịch vụ cung cấp 'nguyên trạng'. Trách nhiệm tối đa 100 USD."],
      },
      {
        h: "2. Trách nhiệm người dùng",
        p: ["Bạn chịu trách nhiệm nội dung; không vi phạm quyền bên thứ ba."],
      },
      {
        h: "3. Sở hữu trí tuệ",
        p: ["Quyền sở hữu thuộc về bạn. Cấp phép cho chúng tôi tối ưu hóa AI."],
      },
      {
        h: "4. Hành vi bị cấm",
        p: [
          "4.1 Cấm: Khủng bố và quấy rối bị nghiêm cấm.",
          "4.3 Thực thi: Cấm tài khoản nếu vi phạm.",
        ],
      },
      {
        h: "5. Quyền riêng tư",
        p: ["Phân tích sử dụng. Dữ liệu Alpha không được đảm bảo. 18+ tuổi."],
      },
      { h: "6. Luật áp dụng", p: ["Luật Hàn Quốc. Tòa án Seoul."] },
      { h: "7. Liên hệ", p: ["dev@dot3company.com"] },
    ],
  },
  th: {
    title: "ข้อสงวนสิทธิ์และเงื่อนไขการใช้งาน",
    last_updated: "อัปเดต: 22 มกราคม 2026",
    sections: [
      {
        h: "1. ข้อจำกัดความรับผิดชอบ",
        p: ["ให้บริการ 'ตามสภาพ' ความรับผิดไม่เกิน 100 ดอลลาร์"],
      },
      {
        h: "2. ความรับผิดชอบต่อเนื้อหา",
        p: ["คุณรับผิดชอบเนื้อหาทั้งหมดที่คุณสร้างขึ้น"],
      },
      {
        h: "3. ทรัพย์สินทางปัญญา",
        p: ["กรรมสิทธิ์เป็นของคุณ คุณมอบสิทธิ์ให้เราปรับปรุง AI"],
      },
      {
        h: "4. ข้อห้าม",
        p: [
          "4.1 ข้อห้าม: ห้ามเนื้อหาที่ละเมิดความปลอดภัยของเด็ก",
          "4.3 การบังคับใช้: แบนบัญชีหากทำผิดกฎ",
        ],
      },
      {
        h: "5. ข้อมูลและความเป็นส่วนตัว",
        p: ["วิเคราะห์เพื่อพัฒนา AI ข้อมูล Alpha ไม่รับประกัน 18+ ปี"],
      },
      { h: "6. กฎหมาย", p: ["กฎหมายเกาหลี ศาลกรุงโซล"] },
      { h: "7. ติดต่อ", p: ["dev@dot3company.com"] },
    ],
  },
  id: {
    title: "Ketentuan Penggunaan myDelu",
    last_updated: "Pembaruan: 22 Januari 2026",
    sections: [
      {
        h: "1. Batasan Tanggung Jawab",
        p: ["Disediakan 'APA ADANYA'. Maksimal tanggung jawab $100."],
      },
      {
        h: "2. Tanggung Jawab Pengguna",
        p: ["Anda bertanggung jawab atas konten yang dibuat."],
      },
      {
        h: "3. Kekayaan Intelektual",
        p: ["Hak milik adalah milik Anda. Lisensi untuk optimasi AI."],
      },
      {
        h: "4. Perilaku Terlarang",
        p: [
          "4.1 Larangan: Terorisme dan kebencian dilarang.",
          "4.3 Penegakan: Larangan akun bagi pelanggar.",
        ],
      },
      {
        h: "5. Privasi",
        p: ["Analisis pola penggunaan. Data Alpha tidak dijamin. 18+ tahun."],
      },
      { h: "6. Hukum", p: ["Hukum Republik Korea. Pengadilan Seoul."] },
      { h: "7. Kontak", p: ["dev@dot3company.com"] },
    ],
  },
  de: {
    title: "Nutzungsbedingungen myDelu",
    last_updated: "Stand: 22. Januar 2026",
    sections: [
      {
        h: "1. Haftung",
        p: ["Bereitstellung 'WIE BESEHEN'. Haftung max. 100 $."],
      },
      {
        h: "2. Nutzerverantwortung",
        p: ["Sie sind für Ihre Inhalte verantwortlich."],
      },
      {
        h: "3. Eigentum",
        p: ["Eigentum verbleibt bei Ihnen. Lizenz zur KI-Verbesserung."],
      },
      {
        h: "4. Verbote",
        p: [
          "4.1 Verbote: Kinderschutz und Hassrede verboten.",
          "4.3 Durchsetzung: Sperrung bei Verstoß.",
        ],
      },
      {
        h: "5. Datenschutz",
        p: [
          "Analyse zur Optimierung. Alpha-Test: keine Datengarantie. 18+ Jahre.",
        ],
      },
      { h: "6. Recht", p: ["Recht der Republik Korea. Gericht Seoul."] },
      { h: "7. Kontakt", p: ["dev@dot3company.com"] },
    ],
  },
  pt: {
    title: "Termos de Uso myDelu (Brasil)",
    last_updated: "22 de janeiro de 2026",
    sections: [
      {
        h: "1. Responsabilidade",
        p: ["Fornecido 'COMO ESTÁ'. Responsabilidade máx. $100."],
      },
      { h: "2. Conteúdo", p: ["Você é responsável pelo que cria."] },
      {
        h: "3. Propriedade",
        p: ["Propriedade intelectual é sua. Licença para otimização de IA."],
      },
      {
        h: "4. Proibições",
        p: [
          "4.1 Proibições: Terrorismo e assédio proibidos.",
          "4.3 Execução: Contas banidas por violação.",
        ],
      },
      {
        h: "5. Privacidade",
        p: ["Análise para melhoria. Fase Alpha: sem garantias. 18+ anos."],
      },
      { h: "6. Lei", p: ["Leis da Coreia. Tribunal de Seul."] },
      { h: "7. Contato", p: ["dev@dot3company.com"] },
    ],
  },
  "pt-PT": {
    title: "Termos de Utilização myDelu (Portugal)",
    last_updated: "22 de janeiro de 2026",
    sections: [
      {
        h: "1. Responsabilidade",
        p: ["Fornecido 'TAL COMO ESTÁ'. Máximo $100."],
      },
      { h: "2. Conteúdo", p: ["É o único responsável pelo conteúdo."] },
      {
        h: "3. Propriedade",
        p: ["Propriedade sua. Licença para melhorar a IA."],
      },
      {
        h: "4. Proibições",
        p: [
          "4.1 Proibições: Conteúdo ilegal proibido.",
          "4.3 Execução: Banimento sem aviso.",
        ],
      },
      {
        h: "5. Privacidade",
        p: ["Análise de uso. Dados Alpha voláteis. 18+ anos."],
      },
      { h: "6. Jurisdição", p: ["Leis da Coreia do Sul. Tribunal de Seul."] },
      { h: "7. Contacto", p: ["dev@dot3company.com"] },
    ],
  },
  fil: {
    title: "Mga Tuntunin sa Paggamit: myDelu",
    last_updated: "Enero 22, 2026",
    sections: [
      {
        h: "1. Pananagutan",
        p: ["Ibinibigay nang 'AS IS'. Limitado sa $100."],
      },
      { h: "2. Nilalaman", p: ["Responsibilidad mo ang nilalaman mo."] },
      {
        h: "3. Pag-aari",
        p: ["Sayo ang intellectual property. Lisensya para sa AI."],
      },
      {
        h: "4. Mga Bawal",
        p: [
          "4.1 Bawal: Pang-aabuso at terorismo.",
          "4.3 Pagpapatupad: Ban sa account kung lalabag.",
        ],
      },
      {
        h: "5. Privacy",
        p: ["Analysis para sa AI. Alpha test: walang garantiya. 18+ taon."],
      },
      { h: "6. Batas", p: ["Batas ng Korea. Seoul Court."] },
      { h: "7. Kontak", p: ["dev@dot3company.com"] },
    ],
  },
  hi: {
    title: "उपयोग की शर्तें: myDelu",
    last_updated: "22 जनवरी, 2026",
    sections: [
      {
        h: "1. दायित्व",
        p: ["यह 'जैसा है' प्रदान किया जाता है। अधिकतम $100।"],
      },
      { h: "2. जिम्मेदारी", p: ["आप अपनी सामग्री के लिए जिम्मेदार हैं।"] },
      { h: "3. स्वामित्व", p: ["स्वामित्व आपका है। AI सुधार हेतु लाइसेंस।"] },
      {
        h: "4. निषेध",
        p: [
          "4.1 निषेध: आतंकवाद और उत्पीड़न वर्जित हैं।",
          "4.3 प्रवर्तन: उल्लंघन पर प्रतिबंध।",
        ],
      },
      {
        h: "5. गोपनीयता",
        p: ["AI विश्लेषण। अल्फा परीक्षण: कोई गारंटी नहीं। 18+ आयु।"],
      },
      { h: "6. कानून", p: ["कोरियाई कानून। सियोल कोर्ट।"] },
      { h: "7. संपर्क", p: ["dev@dot3company.com"] },
    ],
  },
  ar: {
    title: "شروط الاستخدام: myDelu",
    last_updated: "22 يناير 2026",
    sections: [
      { h: "1. المسؤولية", p: ["متوفر 'كما هو'. المسؤولية 100 دولار."] },
      { h: "2. المحتوى", p: ["أنت المسؤول الوحيد عن محتواك."] },
      { h: "3. الملكية", p: ["الملكية لك. ترخيص لتحسين الذكاء الاصطناعي."] },
      {
        h: "4. المحظورات",
        p: [
          "4.1 المحظورات: الإرهاب والكراهية ممنوعان.",
          "4.3 التنفيذ: حظر الحساب عند المخالفة.",
        ],
      },
      {
        h: "5. الخصوصية",
        p: ["تحليل الاستخدام. مرحلة ألفا: لا ضمانات. 18+ سنة."],
      },
      { h: "6. القانون", p: ["قوانين كوريا. محكمة سيول."] },
      { h: "7. التواصل", p: ["dev@dot3company.com"] },
    ],
  },
  ru: {
    title: "Отказ от ответственности и условия использования",
    last_updated: "Последнее обновление: 22 января 2026 г.",
    sections: [
      {
        h: "1. Ограничение ответственности",
        p: [
          "Платформа предоставляется «КАК ЕСТЬ». Ответственность ограничена суммой в 100 долларов.",
        ],
      },
      {
        h: "2. Ответственность пользователя",
        p: ["Вы несете полную ответственность за созданный контент."],
      },
      {
        h: "3. Интеллектуальная собственность",
        p: [
          "Права на контент принадлежат вам. Вы даете нам лицензию на улучшение ИИ.",
        ],
      },
      {
        h: "4. Запрещенное поведение",
        p: [
          "4.1 Запреты: Контент, связанный с насилием или ненавистью, строго запрещен.",
          "4.3 Применение: Блокировка аккаунта без уведомления при нарушении.",
        ],
      },
      {
        h: "5. Конфиденциальность",
        p: [
          "Анализ для улучшения ИИ. Данные в фазе Alpha не гарантированы. 18+ лет.",
        ],
      },
      { h: "6. Применимое право", p: ["Законы Республики Корея. Суд Сеула."] },
      {
        h: "7. Контактная информация",
        p: ["DotDotDot Co. Ltd. / dev@dot3company.com"],
      },
    ],
  },
};

import { CountryCode } from "@/lib/countryConfig";

const COUNTRY_TO_DISCLAIMER_LANG: Partial<
  Record<CountryCode, DisclaimerLanguage>
> = {
  // 동아시아
  kr: "ko",
  jp: "ja", // 일본어 (기본값 ja)
  cn: "zh-CN", // 중국 본토 (간체자)
  tw: "zh-TW", // 대만 (번체자)
  hk: "zh-TW", // 홍콩 (번체자)

  // 영어권 (기본값 en)
  us: "en",
  gb: "en", // 영국은 영어지만, 영국식 영어는 en으로 처리
  ca: "en", // 캐나다
  au: "en", // 호주

  // 스페인어권 (남미 es 기본, 스페인 es-ES)
  es: "es-ES", // 스페인 본토
  mx: "es", // 멕시코 (남미 표준)
  ar: "es", // 아르헨티나
  cl: "es", // 칠레
  co: "es", // 콜롬비아
  pe: "es", // 페루

  // 포르투갈어권 (브라질 pt 기본, 포르투갈 pt-PT)
  br: "pt", // 브라질 (사용자 대다수)
  pt: "pt-PT", // 포르투갈 본토

  // 유럽 및 기타
  fr: "fr", // 프랑스
  de: "de", // 독일
  ru: "ru", // 러시아

  // 동남아시아 및 남아시아
  ph: "fil", // 필리핀 (Tagalog)
  vn: "vi", // 베트남
  th: "th", // 태국
  id: "id", // 인도네시아
  in: "hi", // 인도 (힌디어)

  // 중동 (아랍권)
  sa: "ar", // 사우디아라비아
  ae: "ar", // 아랍เอ미리트
  eg: "ar", // 이집트
  qa: "ar", // 카타르
};

export function getDisclaimerContent(
  countryCode: CountryCode,
): DisclaimerContent {
  const lang = COUNTRY_TO_DISCLAIMER_LANG[countryCode] || "en";
  return DISCLAIMER_TERMS[lang] || DISCLAIMER_TERMS["en"];
}

export function getAnonymizationContent(
  countryCode: CountryCode,
): AnonymizationContent {
  const lang = COUNTRY_TO_DISCLAIMER_LANG[countryCode] || "en";
  return ANONYMIZATION_CONTENT[lang] || ANONYMIZATION_CONTENT["en"];
}
