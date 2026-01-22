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
          '본 서비스는 "있는 그대로" 제공됩니다. 회사의 고의 또는 중대한 과실이 없는 한, 회사는 서비스 이용 중 발생하는 예상치 못한 문제나 간접적 손해에 대해 책임을 지지 않습니다. 회사가 사용자에게 부담하는 총 배상 책임은 미화 100달러($100) 또는 지난 12개월간 귀하가 회사에 지불한 금액 중 적은 금액을 초과하지 않습니다.',
        ],
      },
      {
        h: "2. 창작물에 대한 책임",
        p: [
          "<b>사용자 책임:</b> 귀하가 생성한 모든 콘텐츠(텍스트, 이미지 등)에 대한 책임은 전적으로 제작자인 귀하에게 있습니다. 콘텐츠가 제3자의 저작권 등 권리를 침해하지 않는지 직접 확인해야 합니다.",
          "<b>AI의 특성:</b> AI 결과물의 정확성, 독창성 또는 저작권 적합성을 회사가 보장하지 않습니다. 공개 전 반드시 사용자가 직접 검토하시길 권장합니다.",
        ],
      },
      {
        h: "3. 지식재산권 및 수익화",
        p: [
          "<b>소유권:</b> 귀하가 본 서비스를 통해 창작한 콘텐츠의 지식재산권은 원칙적으로 귀하에게 귀속됩니다.",
          "<b>이용 허락:</b> 귀하는 서비스의 운영, 홍보, 그리고 AI 모델 최적화 및 서비스 개선을 목적으로 회사가 해당 콘텐츠를 사용, 복제, 수정 및 전시할 수 있는 비독점적 무상 라이선스를 회사에 부여합니다.",
          "<b>수익 창출:</b> 공식 기능(후원 등)을 통한 영리 활동은 적극 권장됩니다. 다만, 회사의 서면 동의 없는 외부 플랫폼으로의 무단 대량 재판매는 금지됩니다.",
        ],
      },
      {
        h: "4. 금지 행위 및 무관용 원칙",
        p: [
          "<b>4.1 엄격 금지 사항:</b> 사용자는 myDelu를 이용하여 다음과 같은 내용이 포함된 콘텐츠를 생성, 업로드 또는 공유하는 것이 엄격히 금지됩니다.",
          "<span style='margin-left: 10px;'><b>아동 및 청소년 보호:</b> 미성년자에 대한 성적 학대, 착취 또는 기타 위해를 묘사, 조장 혹은 용인하는 내용</span>",
          "<span style='margin-left: 10px;'><b>테러 및 폭력:</b> 테러 활동, 폭력적 극단주의, 자해 또는 자살을 조장하는 내용</span>",
          "<span style='margin-left: 10px;'><b>혐오 표현 및 차별:</b> 인종, 종교, 민족, 성별, 장애, 성적 지향 등을 이유로 증오나 차별을 조장하는 내용</span>",
          "<span style='margin-left: 10px;'><b>괴롭힘 및 개인정보 침해:</b> 타인을 괴롭히거나 명예를 훼손하고, 사생활을 침해하는 내용 (동의 없는 딥페이크 포함)</span>",
          "<b>4.2 사용자의 전적인 책임:</b> 귀하는 귀하가 생성한 콘텐츠의 유일한 제작자이자 발행인임을 인정합니다. 금지된 콘텐츠의 생성 또는 공개 공유로 인해 발생하는 모든 법적 결과에 대한 책임은 전적으로 귀하에게 있습니다. (주)닫닫닫은 사용자가 생성한 콘텐츠를 보증하지 않으며, 위반 사항이 발견될 경우 수사 기관에 적극 협조할 것입니다.",
          "<b>4.3 강제 조치:</b> 회사는 본 약관을 위반한 계정을 모니터링하고 표시(Flagging)할 수 있으며, 위반이 확인될 경우 사전 통지 없이 해당 계정을 영구적으로 정지할 수 있는 권리를 보유합니다.",
        ],
      },
      {
        h: "5. 데이터 및 개인정보",
        p: [
          "<b>서비스 개선:</b> 회사는 AI 모델 최적화 및 서비스 품질 향상을 위해 사용자의 이용 패턴 및 생성 콘텐츠를 수집하고 분석할 수 있습니다.",
          "<b>알파 테스트 특성:</b> 본 서비스는 실험적 단계에 있습니다. 시스템 업데이트 과정에서 데이터 보존이 보장되지 않을 수 있음을 이해해 주세요.",
          "<b>연령 제한:</b> 성인 전용 콘텐츠는 만 18세 이상의 사용자만 이용 가능합니다.",
        ],
      },
      {
        h: "6. 준거법 및 관할",
        p: [
          "본 약관은 대한민국 법률에 따라 해석되고 적용됩니다. 서비스 이용과 관련하여 발생한 분쟁의 제1심 관할법원은 대한민국 서울중앙지방법원으로 합니다.",
        ],
      },
      {
        h: "7. 문의처",
        p: [
          "<span style='margin-left: 20px'><b>회사:</b> (주)닫닫닫 (DotDotDot Co. Ltd.)</span>",
          "<span style='margin-left: 20px'><b>이메일:</b> dev@dot3company.com</span>",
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
          "<span style='margin-left: 10px;'><b>Child Safety:</b> Content that depicts, promotes, or facilitates child sexual abuse, exploitation, or any harm to minors.</span>",
          "<span style='margin-left: 10px;'><b>Terrorism & Violence:</b> Content that encourages terrorist activities, violent extremism, or self-harm/suicide.</span>",
          "<span style='margin-left: 10px;'><b>Hate Speech & Discrimination:</b> Content that promotes hatred or discrimination based on race, religion, ethnicity, gender, disability, or sexual orientation.</span>",
          "<span style='margin-left: 10px;'><b>Harassment & Privacy:</b> Content intended to harass, defame, or violate the privacy of others (including non-consensual deepfakes).</span>",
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
          "本サービスは「現状有姿」で提供されます。会社の故意または重大な過失がない限り、会社はサービスの利用中に発生する予期せぬ問題や間接的損害について責任を負いません。会社がユーザーに対して負う賠償責任の総額は、100米ドル（$100）または過去12ヶ月間にユーザーが会社に支払った金額のいずれか低い方を超えないものとします。",
        ],
      },
      {
        h: "2. 創作物に対する責任",
        p: [
          "<b>ユーザーの責任：</b>ユーザーが生成したすべてのコンテンツ（テキスト、画像など）に対する責任は、制作者であるユーザー自身にあります。コンテンツが第三者の著作権などの権利を侵害していないか、自ら確認する必要があります。",
          "<b>AIの特性：</b>AIによる出力結果の正確性、独創性、または著作権適合性を会社は保証しません。公開前に必ずユーザー自身で検討することをお勧めします。",
        ],
      },
      {
        h: "3. 知的財産権および収益化",
        p: [
          "<b>所有権：</b>ユーザーが本サービスを通じて創作したコンテンツの知的財産権は、原則としてユーザーに帰属します。",
          "<b>利用許諾：</b>ユーザーは、サービスの運営、宣伝、およびAIモデルの最適化やサービス改善を目的として、会社が該当コンテンツを使用、複製、修正、および展示できる非独占的な無償ライセンスを会社に付与します。",
          "<b>収益化：</b>公式機能（スポンサーシップなど）を通じた営利活動は積極的に推奨されます。ただし、会社の書面による同意のない外部プラットフォームへの無断大量転売は禁止されています。",
        ],
      },
      {
        h: "4. 禁止行為および無寛容原則",
        p: [
          "<b>4.1 厳禁事項：</b>ユーザーはmyDeluを利用して、以下のような内容を含むコンテンツを生成、アップロード、または共有することを厳格に禁止します。",
          "<span style='margin-left: 10px;'><b>児童および青少年の保護：</b>未成年者に対する性的虐待、搾取、またはその他の危害を描写、助長、あるいは容認する内容</span>",
          "<span style='margin-left: 10px;'><b>テロおよび暴力：</b>テロ活動、暴力的過激主義、自傷行為または自殺を助長する内容</span>",
          "<span style='margin-left: 10px;'><b>ヘイトスピーチおよび差別：</b>人種、宗教、民族、性別、障害、性的指向などを理由に憎悪や差別を助長する内容</span>",
          "<span style='margin-left: 10px;'><b>嫌がらせおよび個人情報の侵害：</b>他人を困らせたり名誉を毀損したり、プライバシーを侵害する内容（同意のないディープフェイクを含む）</span>",
          "<b>4.2 ユーザーの全責任：</b>ユーザーは、自身が生成したコンテンツの唯一の制作者であり発行人であることを認めます。発生するすべての法的結果に対する責任は、全面的にユーザーにあります。(株)ドットドットドットはユーザーが生成したコンテンツを保証せず、違反事項が発見された場合、捜査機関に全面的に協力します。",
          "<b>4.3 強制措置：</b>会社は本規約に違反したアカウントを監視およびフラグ立て（Flagging）することができ、違反が確認された場合、事前の通知なく該当アカウントを永久的に停止する権利を保有します。",
        ],
      },
      {
        h: "5. データおよび個人情報",
        p: [
          "<b>サービス改善：</b>会社はAIモデルの最適化およびサービス品質向上のため、ユーザーの利用パターンおよび生成コンテンツを収集し、分析することができます。",
          "<b>アルファテストの特性：</b>本サービスは実験的な段階にあります。システムアップデートの過程でデータの保存が保証されない場合があることをご理解ください。",
          "<b>年齢制限：</b>成人向けコンテンツは、18歳以上のユーザーのみ利用可能です。",
        ],
      },
      {
        h: "6. 準拠法および管轄",
        p: [
          "本規約は大韓民国の法律に従って解釈され、適用されます。サービスの利用に関連して発生した紛争の第一審管轄裁判所は、大韓民国のソウル中央地方裁判所とします。",
        ],
      },
      {
        h: "7. お問い合わせ",
        p: [
          "<span style='margin-left: 20px'><b>会社名：</b> (株)ドットドットドット (DotDotDot Co. Ltd.)</span>",
          "<span style='margin-left: 20px'><b>メールアドレス：</b> dev@dot3company.com</span>",
        ],
      },
    ],
  },

  "zh-CN": {
    title: "myDelu 免责声明及使用条款",
    last_updated: "最后更新：2026年1月22日",
    sections: [
      {
        h: "1. 责任限制",
        p: [
          "本服务按“现状”提供。除非公司存在故意或重大过失，否则公司不对使用服务期间发生的意外问题或间接损害承担责任。公司对用户承担的总赔偿责任不超过100美元（$100）或您在过去12个月内向公司支付的金额（以较低者为准）。",
        ],
      },
      {
        h: "2. 创作成品责任",
        p: [
          "<b>用户责任：</b>您对所创作的所有内容（文本、图像等）承担全部责任。您必须亲自确认内容是否侵犯了第三方的版权等权利。",
          "<b>AI 特性：</b>公司不保证 AI 输出结果的准确性、原创性或版权合规性。建议在公开前由用户亲自进行审核。",
        ],
      },
      {
        h: "3. 知识产权与收益化",
        p: [
          "<b>所有权：</b>原则上，您通过本服务创作的内容的知识产权归您所有。",
          "<b>使用许可：</b>为了运营、推广服务以及优化 AI 模型和改进服务，您授予公司一项非独占、免费的许可，允许公司使用、复制、修改及展示相关内容。",
          "<b>收益：</b>鼓励通过官方功能（如赞助等）进行盈利活动。但严禁未经公司书面同意在外部平台进行擅自大批量转售。",
        ],
      },
      {
        h: "4. 禁止行为及零容忍原则",
        p: [
          "<b>4.1 严禁事项：</b>严禁用户利用 myDelu 生成、上传或分享包含以下内容的内容：",
          "<span style='margin-left: 10px;'><b>儿童及青少年保护：</b>描写、煽动或容忍对未成年人的性虐待、剥削或其他伤害的内容</span>",
          "<span style='margin-left: 10px;'><b>恐怖主义与暴力：</b>煽动恐怖活动、暴力极端主义、自残或自杀的内容</span>",
          "<span style='margin-left: 10px;'><b>仇恨言论与歧视：</b>基于种族、宗教、民族、性别、残疾、性取向等理由煽动仇恨或歧视的内容</span>",
          "<span style='margin-left: 10px;'><b>骚扰与侵犯隐私：</b>骚扰他人、毁坏名誉、侵犯隐私的内容（包括未经同意的深度伪造 Deepfake）</span>",
          "<b>4.2 用户的全部责任：</b>您承认您是所创作内容的唯一制作者和发布者。对由此产生的所有法律后果承担全部责任。DotDotDot Co. Ltd. 不为用户生成的内容提供保证，若发现违规事项，将积极配合执法机关。",
          "<b>4.3 强制措施：</b>公司有权监控并标记违规账号，一经确认违规，公司保留在不事先通知的情况下永久停用相关账号的权利。",
        ],
      },
      {
        h: "5. 数据与个人信息",
        p: [
          "<b>改进服务：</b>为了优化 AI 模型和提高服务质量，公司可以收集并分析用户的使用模式及生成的内容。",
          "<b>Alpha 测试特性：</b>本服务处于实验阶段。请理解在系统更新过程中可能无法保证数据保存。",
          "<b>年龄限制：</b>成人内容仅限 18 岁及以上的用户使用。",
        ],
      },
      {
        h: "6. 准据法与管辖权",
        p: [
          "本条款受大韩民国法律管辖并按其解释。与使用服务相关的争议，其第一审管辖法院为大韩民国首尔中央地方法院。",
        ],
      },
      {
        h: "7. 联系方式",
        p: [
          "<span style='margin-left: 20px'><b>公司：</b> (株)DotDotDot (DotDotDot Co. Ltd.)</span>",
          "<span style='margin-left: 20px'><b>电子邮件：</b> dev@dot3company.com</span>",
        ],
      },
    ],
  },

  "zh-TW": {
    title: "myDelu 免責聲明及使用條款",
    last_updated: "最後更新：2026年1月22日",
    sections: [
      {
        h: "1. 責任限制",
        p: [
          "本服務按「現狀」提供。除非公司存在故意或重大過失，否則公司不對使用服務期間發生的意外問題或間接損害承擔責任。公司對用戶承擔的總賠償責任不超過100美元（$100）或您在過去12個月內向公司支付的金額（以較低者為准）。",
        ],
      },
      {
        h: "2. 創作成品責任",
        p: [
          "<b>用戶責任：</b>您對所創作的所有內容（文本、圖像等）承擔全部責任。您必須親自確認內容是否侵犯了第三方的版權等權利。",
          "<b>AI 特性：</b>公司不保證 AI 輸出結果的準確性、原創性或版權合規性。建議在公開前由用戶親自進行審核。",
        ],
      },
      {
        h: "3. 知識產權與收益化",
        p: [
          "<b>所有權：</b>原則上，您通過本服務創作的內容的知識產權歸您所有。",
          "<b>使用許可：</b>為了運營、推廣服務以及優化 AI 模型和改進服務，您授予公司一項非獨占、免費的許可，允許公司使用、複製、修改及展示相關內容。",
          "<b>收益：</b>鼓勵通過官方功能（如贊助等）進行盈利活動。但嚴禁未經公司書面同意在外部平台進行擅自大批量轉售。",
        ],
      },
      {
        h: "4. 禁止行為及零容忍原則",
        p: [
          "<b>4.1 嚴禁事項：</b>嚴禁用戶利用 myDelu 生成、上傳或分享包含以下內容的內容：",
          "<span style='margin-left: 10px;'><b>兒童及青少年保護：</b>描寫、煽動或容認對未成年人的性虐待、剝削或其他傷害的內容</span>",
          "<span style='margin-left: 10px;'><b>恐怖主義與暴力：</b>煽動恐怖活動、暴力極端主義、自殘或自殺的内容</span>",
          "<span style='margin-left: 10px;'><b>仇恨言論與歧視：</b>基於種族、宗教、民族、性別、殘疾、性取向等理由煽動仇恨或歧視的内容</span>",
          "<span style='margin-left: 10px;'><b>騷擾與侵犯隱私：</b>騷擾他人、毀壞名譽、侵犯隱私的内容（包括未經同意的深度偽造 Deepfake）</span>",
          "<b>4.2 用戶的全部責任：</b>您承認您是所創作內容的唯一製作者和發佈者。對由此產生的所有法律後果承擔全部責任。DotDotDot Co. Ltd. 不為用戶生成的內容提供保證，若發現違規事項，將積極配合執法機關。",
          "<b>4.3 強制措施：</b>公司有權監控並標記違規帳號，一經確認違規，公司保留在不事先通知的情況下永久停用相關帳號的權利。",
        ],
      },
      {
        h: "5. 數據與個人信息",
        p: [
          "<b>改進服務：</b>為了優化 AI 模型和提高服務質量，公司可以收集並分析用戶的使用模式及生成的內容。",
          "<b>Alpha 測試特性：</b>本服務處於實驗階段。請理解在系統更新過程中可能無法保證數據保存。",
          "<b>年齡限制：</b>成人內容僅限 18 歲及以上的用戶使用。",
        ],
      },
      {
        h: "6. 准據法與管轄權",
        p: [
          "本條款受大韓民國法律管轄並按其解釋。與使用服務相關的爭議，其第一審管轄法院為大韓民國首爾中央地方法院。",
        ],
      },
      {
        h: "7. 聯繫方式",
        p: [
          "<span style='margin-left: 20px'><b>公司：</b> (株)DotDotDot (DotDotDot Co. Ltd.)</span>",
          "<span style='margin-left: 20px'><b>電子郵件：</b> dev@dot3company.com</span>",
        ],
      },
    ],
  },

  es: {
    title: "AVISO LEGAL Y TÉRMINOS DE USO: myDelu",
    last_updated: "Última actualización: 22 de enero de 2026",
    sections: [
      {
        h: "1. LIMITACIÓN DE RESPONSABILIDAD",
        p: [
          'Esta plataforma se proporciona "TAL CUAL". En la medida permitida por la ley, DotDotDot Co. Ltd. renuncia a todas las garantías. A menos que sea causado por mala conducta intencional o negligencia grave, nuestra responsabilidad total no excederá los cien dólares ($100) o el monto que nos haya pagado en los últimos doce (12) meses, lo que sea menor.',
        ],
      },
      {
        h: "2. CONTENIDO GENERADO POR EL USUARIO Y LIMITACIONES DE IA",
        p: [
          "<b>Responsabilidad del usuario:</b> Usted conserva la responsabilidad total por cualquier contenido que cree. Es el único responsable de garantizar que su contenido no infrinja los derechos de terceros.",
          "<b>Salida de IA:</b> No garantizamos que el contenido generado por IA sea original, tácticamente preciso o libre de infracción de derechos de autor. Debe revisar y verificar todos los resultados de la IA antes de su uso público.",
        ],
      },
      {
        h: "3. PROPIEDAD INTELECTUAL Y MONETIZACIÓN",
        p: [
          "<b>Propiedad:</b> Entre usted y DotDotDot Co. Ltd., usted posee los derechos de propiedad intelectual del contenido que crea utilizando nuestros servicios.",
          "<b>Licencia para nosotros:</b> Al crear contenido, nos otorga una licencia no exclusiva, libre de regalías y mundial para usar, alojar, reproducir y modificar su contenido con el fin de operar, promover y mejorar nuestros servicios.",
          "<b>Monetización:</b> Fomentamos la monetización a través de las funciones oficiales de la plataforma. Sin embargo, la reventa masiva no autorizada en plataformas externas sin nuestro consentimiento previo por escrito está estrictamente prohibida.",
        ],
      },
      {
        h: "4. CONDUCTA PROHIBIDA Y POLÍTICA DE TOLERANCIA CERO",
        p: [
          "<b>4.1 Prohibiciones estrictas:</b> Se le prohíbe estrictamente utilizar myDelu para crear, cargar o compartir cualquier contenido que involucre:",
          "<span style='margin-left: 10px;'><b>Seguridad infantil:</b> Contenido que represente, promueva o facilite el abuso sexual infantil o cualquier daño a menores.</span>",
          "<span style='margin-left: 10px;'><b>Terrorismo y violencia:</b> Contenido que fomente actividades terroristas, extremismo violento o autolesiones.</span>",
          "<span style='margin-left: 10px;'><b>Discurso de odio y discriminación:</b> Contenido que promueva el odio por motivos de raza, religión, género u orientación sexual.</span>",
          "<span style='margin-left: 10px;'><b>Acoso y privacidad:</b> Contenido destinado a acosar, difamar o violar la privacidad (incluyendo deepfakes no consensuados).</span>",
          "<b>4.2 Responsabilidad exclusiva del usuario:</b> Usted reconoce que es el único creador y editor de su contenido. Cualquier consecuencia legal es enteramente su responsabilidad. DotDotDot Co. Ltd. cooperará plenamente con las agencias de la ley si se detectan violaciones.",
          "<b>4.3 Aplicación:</b> Nos reservamos el derecho de monitorear y prohibir permanentemente cualquier cuenta que viole estos términos sin previo aviso.",
        ],
      },
      {
        h: "5. PRIVACIDAD Y DATOS",
        p: [
          "<b>Mejora del servicio:</b> Podemos recopilar patrones de uso para optimizar nuestros modelos de IA.",
          "<b>Descargo de responsabilidad de la prueba alfa:</b> Como se trata de una fase alfa, no se garantiza la persistencia de los datos.",
          "<b>Restricción de edad:</b> Los usuarios deben tener al menos 18 años para acceder a contenido para adultos.",
        ],
      },
      {
        h: "6. LEY APLICABLE y Jurisdicción",
        p: [
          "Estos Términos se regirán por las leyes de la República de Corea. Cualquier procedimiento legal se llevará a cabo exclusivamente en el Tribunal del Distrito Central de Seúl.",
        ],
      },
      {
        h: "7. INFORMACIÓN DE CONTACTO",
        p: [
          "<span style='margin-left: 20px'><b>Empresa:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>Correo electrónico:</b> dev@dot3company.com</span>",
        ],
      },
    ],
  },

  "es-ES": {
    title: "AVISO LEGAL Y CONDICIONES DE USO: myDelu",
    last_updated: "Última actualización: 22 de enero de 2026",
    sections: [
      {
        h: "1. LIMITACIÓN DE RESPONSABILIDAD",
        p: [
          'Esta plataforma se proporciona "TAL CUAL". DotDotDot Co. Ltd. declina toda garantía dentro de lo permitido por la ley. Salvo conducta dolosa o negligencia grave, nuestra responsabilidad total no excederá los cien dólares ($100) o el importe abonado en los últimos doce (12) meses, lo que sea menor.',
        ],
      },
      {
        h: "2. CONTENIDO DEL USUARIO Y LIMITACIONES DE IA",
        p: [
          "<b>Responsabilidad del usuario:</b> El usuario es plenamente responsable del contenido que cree y de asegurar que no infrinja derechos de terceros.",
          "<b>Resultados de IA:</b> No garantizamos que el contenido de la IA sea original o veraz. El usuario debe verificar los resultados antes de su difusión pública.",
        ],
      },
      {
        h: "3. PROPIEDAD INTELECTUAL Y MONETIZACIÓN",
        p: [
          "<b>Titularidad:</b> El usuario ostenta los derechos de propiedad intelectual sobre el contenido que cree en nuestra plataforma.",
          "<b>Licencia de uso:</b> Al crear contenido, otorga a la empresa una licencia mundial para usar y reproducir dicho contenido con el fin de mejorar nuestros servicios de IA.",
          "<b>Monetización:</b> Se fomenta el uso de funciones oficiales; queda prohibida la reventa masiva en plataformas externas sin consentimiento previo.",
        ],
      },
      {
        h: "4. CONDUCTA PROHIBIDA Y TOLERANCIA CERO",
        p: [
          "<b>4.1 Prohibiciones estrictas:</b> Queda prohibido el uso de myDelu para crear contenido que incluya:",
          "<span style='margin-left: 10px;'><b>Protección de menores:</b> Contenido que facilite el abuso o la explotación de menores.</span>",
          "<span style='margin-left: 10px;'><b>Terrorismo y violencia:</b> Contenido que incite al odio violento o al extremismo.</span>",
          "<span style='margin-left: 10px;'><b>Odio y discriminación:</b> Contenido que promueva la discriminación por raza, religión o género.</span>",
          "<span style='margin-left: 10px;'><b>Acoso y privacidad:</b> Contenido que vulnere la privacidad ajena o incluya deepfakes sin consentimiento.</span>",
          "<b>4.2 Responsabilidad única:</b> El usuario es el único editor de su contenido. DotDotDot Co. Ltd. colaborará con las autoridades ante cualquier infracción detectada.",
          "<b>4.3 Cumplimiento:</b> Nos reservamos el derecho a banear permanentemente cuentas infractoras sin previo aviso.",
        ],
      },
      {
        h: "5. PRIVACIDAD Y DATOS",
        p: [
          "<b>Optimización:</b> Análisis de patrones de uso para la mejora del servicio.",
          "<b>Fase Alfa:</b> Al ser una fase experimental, no se garantiza la conservación permanente de los datos.",
          "<b>Edad mínima:</b> El acceso a contenidos para adultos requiere ser mayor de 18 años.",
        ],
      },
      {
        h: "6. LEY APLICABLE y Jurisdicción",
        p: [
          "Estas Condiciones se rigen por la legislación de la República de Corea, siendo competentes los tribunales de Seúl.",
        ],
      },
      {
        h: "7. CONTACTO",
        p: [
          "<span style='margin-left: 20px'><b>Empresa:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>Email:</b> dev@dot3company.com</span>",
        ],
      },
    ],
  },

  fr: {
    title: "CLAUSE DE NON-RESPONSABILITÉ ET CONDITIONS : myDelu",
    last_updated: "Dernière mise à jour : 22 janvier 2026",
    sections: [
      {
        h: "1. LIMITATION DE RESPONSABILITÉ",
        p: [
          'Cette plateforme est fournie "EN L\'ÉTAT". DotDotDot Co. Ltd. décline toute garantie. Sauf en cas de faute intentionnelle, notre responsabilité totale ne dépassera pas cent dollars (100 $) ou le montant payé au cours des douze (12) derniers mois.',
        ],
      },
      {
        h: "2. CONTENU UTILISATEUR ET LIMITES DE L'IA",
        p: [
          "<b>Responsabilité :</b> Vous assumez l'entière responsabilité de tout contenu créé. Il vous incombe de veiller à ne pas enfreindre les droits de tiers.",
          "<b>Sortie IA :</b> L'exactitude et l'originalité des contenus générés par l'IA ne sont pas garanties. Vérifiez tout contenu avant usage public.",
        ],
      },
      {
        h: "3. PROPRIÉTÉ INTELLECTUELLE ET MONÉTISATION",
        p: [
          "<b>Propriété :</b> Vous détenez les droits de propriété intellectuelle sur les contenus créés via nos services.",
          "<b>Licence :</b> Vous nous accordez une licence mondiale pour utiliser et modifier vos contenus afin d'améliorer nos services et modèles d'IA.",
          "<b>Monétisation :</b> La revente massive non autorisée sur des plateformes externes sans notre accord écrit est strictement interdite.",
        ],
      },
      {
        h: "4. CONDUITE PROHIBÉE ET TOLÉRANCE ZÉRO",
        p: [
          "<b>4.1 Prohibitions :</b> Il est interdit d'utiliser myDelu pour créer des contenus impliquant :",
          "<span style='margin-left: 10px;'><b>Protection des mineurs :</b> Contenus incitant à l'abus ou à l'exploitation de mineurs.</span>",
          "<span style='margin-left: 10px;'><b>Terrorisme :</b> Contenus encourageant l'extrémisme violent ou le terrorisme.</span>",
          "<span style='margin-left: 10px;'><b>Haine :</b> Contenus promouvant la discrimination ou la haine raciale/religieuse.</span>",
          "<span style='margin-left: 10px;'><b>Harcèlement :</b> Contenus diffamatoires ou deepfakes non consentis.</span>",
          "<b>4.2 Responsabilité unique :</b> Vous êtes le seul créateur et éditeur de votre contenu. Nous coopérerons avec les autorités en cas d'infraction.",
          "<b>4.3 Sanctions :</b> Nous nous réservons le droit de bannir tout compte contrevenant sans préavis.",
        ],
      },
      {
        h: "5. DONNÉES ET CONFIDENTIALITÉ",
        p: [
          "<b>Optimisation :</b> Analyse de l'utilisation pour améliorer nos modèles d'IA.",
          "<b>Phase Alpha :</b> Phase expérimentale, la pérennité des données n'est pas garantie.",
          "<b>Âge :</b> Minimum 18 ans pour les contenus pour adultes.",
        ],
      },
      {
        h: "6. LOI APPLICABLE et Juridiction",
        p: [
          "Régies par les lois de la République de Corée. Juridiction exclusive : Tribunal de Séoul.",
        ],
      },
      {
        h: "7. CONTACT",
        p: [
          "<span style='margin-left: 20px'><b>Société :</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>Email :</b> dev@dot3company.com</span>",
        ],
      },
    ],
  },

  vi: {
    title: "TUYÊN BỐ MIỄN TRỪ TRÁCH NHIỆM VÀ ĐIỀU KHOẢN: myDelu",
    last_updated: "Cập nhật lần cuối: 22 tháng 1, 2026",
    sections: [
      {
        h: "1. GIỚI HẠN TRÁCH NHIỆM",
        p: [
          'Dịch vụ được cung cấp "NHƯ HIỆN CÓ". Trừ trường hợp do lỗi cố ý hoặc sơ suất nghiêm trọng, tổng trách nhiệm của công ty sẽ không vượt quá 100 USD hoặc số tiền bạn đã thanh toán trong 12 tháng qua.',
        ],
      },
      {
        h: "2. TRÁCH NHIỆM NỘI DUNG VÀ HẠN CHẾ CỦA AI",
        p: [
          "<b>Trách nhiệm người dùng:</b> Bạn chịu toàn bộ trách nhiệm về nội dung mình tạo ra. Bạn phải tự kiểm tra để đảm bảo nội dung không vi phạm bản quyền của bên thứ ba.",
          "<b>Đặc điểm của AI:</b> Công ty không đảm bảo tính chính xác hoặc bản quyền của kết quả AI. Khuyến khích người dùng tự kiểm tra trước khi công bố.",
        ],
      },
      {
        h: "3. QUYỀN SỞ HỮU TRÍ TUỆ VÀ KIẾM TIỀN",
        p: [
          "<b>Quyền sở hữu:</b> Về nguyên tắc, bản quyền nội dung sáng tạo thông qua dịch vụ này thuộc về bạn.",
          "<b>Cấp phép sử dụng:</b> Bạn cấp cho công ty quyền sử dụng, sao chép và sửa đổi nội dung nhằm mục đích vận hành dịch vụ và tối ưu hóa mô hình AI.",
          "<b>Kiếm tiền:</b> Khuyến khích kiếm tiền qua các tính năng chính thức. Tuy nhiên, nghiêm cấm bán lại hàng loạt trên các nền tảng bên ngoài khi chưa có sự đồng ý.",
        ],
      },
      {
        h: "4. HÀNH VI BỊ CẤM VÀ NGUYÊN TẮC KHÔNG KHOAN NHƯỢNG",
        p: [
          "<b>4.1 Các điều cấm:</b> Nghiêm cấm sử dụng myDelu để tạo hoặc chia sẻ nội dung bao gồm:",
          "<span style='margin-left: 10px;'><b>Bảo vệ trẻ em:</b> Nội dung mô tả hoặc cổ xúy xâm hại trẻ em.</span>",
          "<span style='margin-left: 10px;'><b>Khủng bố và bạo lực:</b> Nội dung cổ xúy khủng bố hoặc hành vi tự hại.</span>",
          "<span style='margin-left: 10px;'><b>Ngôn từ thù ghét:</b> Nội dung cổ xúy phân biệt đối xử về chủng tộc, tôn giáo, giới tính.</span>",
          "<span style='margin-left: 10px;'><b>Xâm phạm quyền riêng tư:</b> Nội dung quấy rối hoặc deepfake không có sự đồng ý.</span>",
          "<b>4.2 Trách nhiệm duy nhất:</b> Bạn là người sáng tạo và xuất bản duy nhất nội dung của mình. Công ty sẽ hợp tác với cơ quan điều tra nếu có vi phạm.",
          "<b>4.3 Biện pháp cưỡng chế:</b> Công ty có quyền khóa tài khoản vĩnh viễn mà không cần thông báo nếu phát hiện vi phạm.",
        ],
      },
      {
        h: "5. DỮ LIỆU VÀ QUYỀN RIÊNG TƯ",
        p: [
          "<b>Cải thiện dịch vụ:</b> Thu thập mẫu sử dụng để tối ưu hóa chất lượng AI.",
          "<b>Thử nghiệm Alpha:</b> Vì đang trong giai đoạn thử nghiệm, việc lưu trữ dữ liệu có thể không được đảm bảo.",
          "<b>Giới hạn độ tuổi:</b> Nội dung người lớn chỉ dành cho người dùng trên 18 tuổi.",
        ],
      },
      {
        h: "6. LUẬT ÁP DỤNG VÀ THẨM QUYỀN",
        p: [
          "Điều khoản tuân theo luật pháp Hàn Quốc. Thẩm quyền xét xử thuộc về Tòa án Trung tâm Seoul.",
        ],
      },
      {
        h: "7. THÔNG TIN LIÊN HỆ",
        p: [
          "<span style='margin-left: 20px'><b>Công ty:</b> (주)닫닫닫 (DotDotDot Co. Ltd.)</span>",
          "<span style='margin-left: 20px'><b>Email:</b> dev@dot3company.com</span>",
        ],
      },
    ],
  },

  th: {
    title: "ข้อสงวนสิทธิ์และเงื่อนไขการใช้งาน: myDelu",
    last_updated: "อัปเดตล่าสุด: 22 มกราคม 2569",
    sections: [
      {
        h: "1. การจำกัดความรับผิดชอบ",
        p: [
          'แพลตฟอร์มนี้ให้บริการ "ตามสภาพที่เป็นอยู่" บริษัทจะไม่รับผิดชอบต่อความเสียหายใดๆ เว้นแต่จะเกิดจากความประมาทเลินเล่ออย่างร้ายแรง โดยความรับผิดรวมจะไม่เกิน 100 ดอลลาร์สหรัฐ หรือตามจำนวนที่ชำระจริงใน 12 เดือนที่ผ่านมา',
        ],
      },
      {
        h: "2. ความรับผิดชอบต่อเนื้อหาและข้อจำกัดของ AI",
        p: [
          "<b>ความรับผิดชอบของผู้ใช้:</b> คุณรับผิดชอบเนื้อหาที่สร้างขึ้นทั้งหมดแต่เพียงผู้เดียว และต้องตรวจสอบว่าไม่ละเมิดสิทธิ์ของบุคคลที่สาม",
          "<b>คุณลักษณะของ AI:</b> บริษัทไม่รับประกันความถูกต้องหรือลิขสิทธิ์ของผลลัพธ์จาก AI โปรดตรวจสอบก่อนเผยแพร่สู่สาธารณะ",
        ],
      },
      {
        h: "3. ทรัพย์สินทางปัญญาและการสร้างรายได้",
        p: [
          "<b>ความเป็นเจ้าของ:</b> n��ุณเป็นเจ้าของลิขสิทธิ์ในเนื้อหาที่สร้างขึ้นผ่านบริการของเรา",
          "<b>การอนุญาต:</b> คุณอนุญาตให้บริษัทใช้และแก้ไขเนื้อหาเพื่อวัตถุประสงค์ในการปรับปรุงบริการและโมเดล AI",
          "<b>การสร้างรายได้:</b> สนับสนุนให้สร้างรายได้ผ่านฟีเจอร์ทางการ แต่ห้ามขายต่อจำนวนมากบนแพลตฟอร์มภายนอกโดยไม่ได้รับอนุญาต",
        ],
      },
      {
        h: "4. พฤติกรรมต้องห้ามและนโยบายไม่ยอมรับการละเมิด",
        p: [
          "<b>4.1 ข้อห้ามเคร่งครัด:</b> ห้ามใช้ myDelu เพื่อสร้างหรือแชร์เนื้อหาที่เกี่ยวข้องกับ:",
          "<span style='margin-left: 10px;'><b>ความปลอดภัยของเด็ก:</b> เนื้อหาที่แสวงหาประโยชน์หรือทำร้ายผู้เยาว์</span>",
          "<span style='margin-left: 10px;'><b>การก่อการร้ายและความรุนแรง:</b> เนื้อหาที่ส่งเสริมการก่อการร้ายหรือการทำร้ายตัวเอง</span>",
          "<span style='margin-left: 10px;'><b>การเลือกปฏิบัติ:</b> เนื้อหาที่ส่งเสริมความเกลียดชังด้านเชื้อชาติ ศาสนา หรือเพศ</span>",
          "<span style='margin-left: 10px;'><b>การละเมิดความเป็นส่วนตัว:</b> เนื้อหาที่คุกคามผู้อื่นหรือ Deepfake ที่ไม่ได้รับความยินยอม</span>",
          "<b>4.2 ความรับผิดชอบแต่เพียงผู้เดียว:</b> คุณเป็นผู้สร้างและเผยแพร่เพียงผู้เดียว บริษัทจะให้ความร่วมมือกับหน่วยงานบังคับใช้กฎหมายหากมีการละเมิด",
          "<b>4.3 มาตรการบังคับใช้:</b> บริษัทสงวนสิทธิ์ในการระงับบัญชีถาวรทันทีหากพบการละเมิดโดยไม่ต้องแจ้งให้ทราบ",
        ],
      },
      {
        h: "5. ข้อมูลและความเป็นส่วนตัว",
        p: [
          "<b>การปรับปรุงบริการ:</b> เราวิเคราะห์รูปแบบการใช้งานเพื่อพัฒนาคุณภาพ AI",
          "<b>การทดสอบอัลฟ่า:</b> ข้อมูลอาจไม่ได้รับการจัดเก็บถาวรเนื่องจากอยู่ในช่วงทดลอง",
          "<b>ข้อจำกัดอายุ:</b> เนื้อหาสำหรับผู้ใหญ่จำกัดเฉพาะผู้ที่มีอายุ 18 ปีขึ้นไป",
        ],
      },
      {
        h: "6. กฎหมายที่ใช้บังคับ",
        p: [
          "ข้อกำหนดนี้อยู่ภายใต้กฎหมายของสาธารณรัฐเกาหลี โดยมีศาลกลางกรุงโซลเป็นศาลที่มีอำนาจ",
        ],
      },
      {
        h: "7. ข้อมูลติดต่อ",
        p: [
          "<span style='margin-left: 20px'><b>บริษัท:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>อีเมล:</b> dev@dot3company.com</span>",
        ],
      },
    ],
  },

  id: {
    title: "PENAFIAN DAN KETENTUAN PENGGUNAAN: myDelu",
    last_updated: "Terakhir Diperbarui: 22 Januari 2026",
    sections: [
      {
        h: "1. BATASAN TANGGUNG JAWAB",
        p: [
          'Platform ini disediakan "APA ADANYA". Tanggung jawab total kami tidak akan melebihi $100 atau jumlah yang telah Anda bayarkan kepada kami dalam 12 bulan terakhir.',
        ],
      },
      {
        h: "2. TANGGUNG JAWAB PENGGUNA DAN BATASAN AI",
        p: [
          "<b>Tanggung Jawab Pengguna:</b> Anda bertanggung jawab penuh atas konten yang Anda buat dan memastikan tidak melanggar hak pihak ketiga.",
          "<b>Output AI:</b> Kami tidak menjamin akurasi atau hak cipta dari hasil AI. Verifikasi sebelum penggunaan publik sangat disarankan.",
        ],
      },
      {
        h: "3. KEKAYAAN INTELEKTUAL DAN MONETISASI",
        p: [
          "<b>Kepemilikan:</b> Hak kekayaan intelektual atas konten yang Anda buat adalah milik Anda.",
          "<b>Lisensi:</b> Anda memberi kami lisensi gratis untuk menggunakan dan memodifikasi konten demi pengoperasian dan peningkatan model AI kami.",
          "<b>Monetisasi:</b> Penggunaan fitur resmi didorong; namun, penjualan kembali massal di platform eksternal tanpa izin adalah dilarang.",
        ],
      },
      {
        h: "4. TINDAKAN TERLARANG DAN KEBIJAKAN TOLERANSI NOL",
        p: [
          "<b>4.1 Larangan Ketat:</b> Dilarang keras menggunakan myDelu untuk konten yang melibatkan:",
          "<span style='margin-left: 10px;'><b>Keamanan Anak:</b> Konten yang mengeksploitasi atau merugikan anak di bawah umur.</span>",
          "<span style='margin-left: 10px;'><b>Terorisme:</b> Konten yang mendorong kekerasan ekstrem atau terorisme.</span>",
          "<span style='margin-left: 10px;'><b>Ujaran Kebencian:</b> Konten yang mendorong diskriminasi ras, agama, atau gender.</span>",
          "<span style='margin-left: 10px;'><b>Privasi:</b> Konten pelecehan atau deepfake tanpa persetujuan.</span>",
          "<b>4.2 Tanggung Jawab Tunggal:</b> Anda adalah satu-satunya pencipta konten Anda. Kami akan bekerja sama dengan pihak berwajib jika terjadi pelanggaran.",
          "<b>4.3 Penegakan:</b> Kami berhak memblokir akun yang melanggar secara permanen tanpa pemberitahuan.",
        ],
      },
      {
        h: "5. DATA DAN PRIVASI",
        p: [
          "<b>Peningkatan:</b> Kami menganalisis pola penggunaan untuk mengoptimalkan model AI.",
          "<b>Fase Alpha:</b> Karena tahap eksperimental, persistensi data tidak dijamin.",
          "<b>Usia:</b> Minimal 18 tahun untuk konten dewasa.",
        ],
      },
      {
        h: "6. HUKUM YANG BERLAKU",
        p: [
          "Ketentuan ini diatur oleh hukum Republik Korea. Yurisdiksi: Pengadilan Distrik Pusat Seoul.",
        ],
      },
      {
        h: "7. INFORMASI KONTAK",
        p: [
          "<span style='margin-left: 20px'><b>Perusahaan:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>Email:</b> dev@dot3company.com</span>",
        ],
      },
    ],
  },

  de: {
    title: "HAFTUNGSAUSSCHLUSS UND NUTZUNGSBEDINGUNGEN: myDelu",
    last_updated: "Zuletzt aktualisiert: 22. Januar 2026",
    sections: [
      {
        h: "1. HAFTUNGSBESCHRÄNKUNG",
        p: [
          'Diese Plattform wird "WIE BESEHEN" bereitgestellt. DotDotDot Co. Ltd. lehnt alle Gewährleistungen ab. Unsere Gesamthaftung übersteigt nicht einhundert Dollar ($100) oder den Betrag, den Sie uns in den letzten zwölf Monaten gezahlt haben.',
        ],
      },
      {
        h: "2. NUTZERINHALTE UND KI-EINSCHRÄNKUNGEN",
        p: [
          "<b>Nutzerverantwortung:</b> Sie tragen die volle Verantwortung für Ihre Inhalte und müssen sicherstellen, dass keine Rechte Dritter verletzt werden.",
          "<b>KI-Ausgabe:</b> Wir garantieren nicht für die Richtigkeit oder Urheberrechtskonformität von KI-Ergebnissen. Prüfung vor Veröffentlichung erforderlich.",
        ],
      },
      {
        h: "3. GEISTIGES EIGENTUM UND MONETARISIERUNG",
        p: [
          "<b>Eigentum:</b> Die geistigen Eigentumsrechte an Ihren Inhalten verbleiben bei Ihnen.",
          "<b>Lizenz:</b> Sie gewähren uns eine weltweite Lizenz zur Nutzung Ihrer Inhalte für die Optimierung unserer KI-Modelle.",
          "<b>Monetarisierung:</b> Offizielle Funktionen werden gefördert; unerlaubter Massenwiederverkauf auf externen Plattformen ist untersagt.",
        ],
      },
      {
        h: "4. VERBOTENES VERHALTEN UND NULL-TOLERANZ-POLITIK",
        p: [
          "<b>4.1 Verbote:</b> Es ist strengstens untersagt, myDelu für folgende Inhalte zu nutzen:",
          "<span style='margin-left: 10px;'><b>Kinderschutz:</b> Inhalte, die Missbrauch oder Schaden an Minderjährigen fördern.</span>",
          "<span style='margin-left: 10px;'><b>Terrorismus:</b> Inhalte, die Gewalt oder Extremismus fördern.</span>",
          "<span style='margin-left: 10px;'><b>Hassrede:</b> Diskriminierung aufgrund von Rasse, Religion oder Geschlecht.</span>",
          "<span style='margin-left: 10px;'><b>Privatsphäre:</b> Belästigung oder Deepfakes ohne Zustimmung.</span>",
          "<b>4.2 Alleinige Verantwortung:</b> Sie sind der alleinige Schöpfer Ihrer Inhalte. Wir arbeiten bei Verstößen mit den Strafverfolgungsbehörden zusammen.",
          "<b>4.3 Durchsetzung:</b> Wir behalten uns das Recht vor, Konten bei Verstößen ohne Vorankündigung permanent zu sperren.",
        ],
      },
      {
        h: "5. DATENSCHUTZ UND DATEN",
        p: [
          "<b>Optimierung:</b> Analyse von Nutzungsmustern zur Verbesserung der KI.",
          "<b>Alpha-Phase:</b> Da dies eine experimentelle Phase ist, wird keine Datengarantie übernommen.",
          "<b>Alter:</b> Mindestalter 18 Jahre für an Erwachsene gerichtete Inhalte.",
        ],
      },
      {
        h: "6. ANWENDBARES RECHT",
        p: [
          "Diese Bedingungen unterliegen dem Recht der Republik Korea. Gerichtsstand ist Seoul.",
        ],
      },
      {
        h: "7. KONTAKT",
        p: [
          "<span style='margin-left: 20px'><b>Unternehmen:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>E-Mail:</b> dev@dot3company.com</span>",
        ],
      },
    ],
  },

  pt: {
    title: "AVISO LEGAL E TERMOS DE USO: myDelu",
    last_updated: "Última atualização: 22 de janeiro de 2026",
    sections: [
      {
        h: "1. LIMITAÇÃO DE RESPONSABILIDADE",
        p: [
          'Esta plataforma é fornecida "COMO ESTÁ". A DotDotDot Co. Ltd. isenta-se de todas as garantias. Nossa responsabilidade total não excederá cem dólares ($100) ou o valor pago nos últimos doze meses.',
        ],
      },
      {
        h: "2. CONTEÚDO DO USUÁRIO E LIMITAÇÕES DE IA",
        p: [
          "<b>Responsabilidade:</b> Você é o único responsável por qualquer conteúdo que criar e por garantir que não infrinja direitos de terceiros.",
          "<b>Saída de IA:</b> Não garantimos a precisão ou conformidade autoral dos resultados da IA. Verifique antes do uso público.",
        ],
      },
      {
        h: "3. PROPRIEDADE INTELECTUAL E MONETIZAÇÃO",
        p: [
          "<b>Propriedade:</b> Você detém os direitos de propriedade intelectual sobre o conteúdo que criar usando nossos serviços.",
          "<b>Licença:</b> Você nos concede uma licença mundial para usar e modificar seu conteúdo para fins de melhoria dos modelos de IA.",
          "<b>Monetização:</b> O uso de recursos oficiais é incentivado; revenda massiva externa sem consentimento é proibida.",
        ],
      },
      {
        h: "4. CONDUTA PROIBIDA E TOLERÂNCIA ZERO",
        p: [
          "<b>4.1 Proibições:</b> É proibido usar o myDelu para criar conteúdos que envolvam:",
          "<span style='margin-left: 10px;'><b>Segurança Infantil:</b> Conteúdos que explorem ou prejudiquem menores de idade.</span>",
          "<span style='margin-left: 10px;'><b>Terrorismo:</b> Conteúdos que incentivem violência extrema ou terrorismo.</span>",
          "<span style='margin-left: 10px;'><b>Discurso de Ódio:</b> Discriminação por raça, religião ou gênero.</span>",
          "<span style='margin-left: 10px;'><b>Privacidade:</b> Assédio ou deepfakes sem consentimento.</span>",
          "<b>4.2 Responsabilidade Única:</b> Você é o único criador do seu conteúdo. Cooperaremos com as autoridades em caso de violação.",
          "<b>4.3 Execução:</b> Reservamo-nos o direito de banir contas infratoras permanentemente sem aviso prévio.",
        ],
      },
      {
        h: "5. PRIVACIDADE E DADOS",
        p: [
          "<b>Melhoria:</b> Análise de padrões de uso para otimizar a IA.",
          "<b>Fase Alpha:</b> Por ser uma fase experimental, a persistência dos dados não é garantida.",
          "<b>Idade:</b> Mínimo de 18 anos para conteúdo adulto.",
        ],
      },
      {
        h: "6. LEI APLICÁVEL",
        p: [
          "Estes Termos são regidos pelas leis da República da Coreia. Jurisdição: Tribunal de Seul.",
        ],
      },
      {
        h: "7. CONTATO",
        p: [
          "<span style='margin-left: 20px'><b>Empresa:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>E-mail:</b> dev@dot3company.com</span>",
        ],
      },
    ],
  },

  "pt-PT": {
    title: "AVISO LEGAL E TERMOS DE UTILIZAÇÃO: myDelu",
    last_updated: "Última atualização: 22 de janeiro de 2026",
    sections: [
      {
        h: "1. LIMITAÇÃO DE RESPONSABILIDADE",
        p: [
          'Plataforma fornecida "TAL COMO ESTÁ". Responsabilidade total limitada a 100 $ ou ao valor pago nos últimos 12 meses.',
        ],
      },
      {
        h: "2. CONTEÚDO E LIMITES DE IA",
        p: [
          "<b>Responsabilidade:</b> O utilizador é responsável pelo seu conteúdo e pelo respeito aos direitos de terceiros.",
          "<b>IA:</b> Não garantimos a exatidão legal dos resultados da IA. Verificação necessária antes da publicação.",
        ],
      },
      {
        h: "3. PROPRIEDADE INTELECTUAL E MONETIZAÇÃO",
        p: [
          "<b>Propriedade:</b> O utilizador detém os direitos intelectuais sobre as suas criações.",
          "<b>Licença:</b> Concessão de licença mundial à empresa para melhoria do serviço de IA.",
          "<b>Monetização:</b> Proibida a redistribuição massiva em plataformas externas sem consentimento.",
        ],
      },
      {
        h: "4. CONDUTA PROIBIDA E TOLERÂNCIA ZERO",
        p: [
          "<b>4.1 Proibições:</b> É proibida a criação de conteúdos que envolvam:",
          "<span style='margin-left: 10px;'><b>Menores:</b> Conteúdos que prejudiquem ou explorem menores.</span>",
          "<span style='margin-left: 10px;'><b>Violência:</b> Promoção de terrorismo ou auto-flagelação.</span>",
          "<span style='margin-left: 10px;'><b>Ódio:</b> Discriminação racial, religiosa ou de género.</span>",
          "<span style='margin-left: 10px;'><b>Privacidade:</b> Deepfakes não consentidos.</span>",
          "<b>4.2 Responsabilidade Única:</b> O utilizador é o único editor. Colaboraremos com as autoridades em caso de infração.",
          "<b>4.3 Execução:</b> Reserva-se o direito de banir contas sem aviso prévio.",
        ],
      },
      {
        h: "5. PRIVACIDADE E DADOS",
        p: [
          "<b>Otimização:</b> Análise de utilização para melhoria da IA.",
          "<b>Fase Alpha:</b> Sem garantia de manutenção de dados nesta fase.",
          "<b>Idade:</b> Mínimo 18 anos para conteúdos de adultos.",
        ],
      },
      {
        h: "6. LEI APLICÁVEL",
        p: ["Sujeito às leis da República da Coreia. Foro exclusivo: Seul."],
      },
      {
        h: "7. CONTACTO",
        p: [
          "<span style='margin-left: 20px'><b>Empresa:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>Email:</b> dev@dot3company.com</span>",
        ],
      },
    ],
  },

  fil: {
    title: "DISCLAIMER AT MGA TUNTUNIN NG PAGGAMIT: myDelu",
    last_updated: "Huling Na-update: Enero 22, 2026",
    sections: [
      {
        h: "1. LIMITASYON NG PANANAGUTAN",
        p: [
          'Ang platform na ito ay ibinibigay nang "AS IS". Ang kabuuang pananagutan ng kumpanya ay hindi lalampas sa 100 USD ($100) o sa halagang ibinayad mo sa nakaraang 12 buwan.',
        ],
      },
      {
        h: "2. RESPONSIBILIDAD SA NILALAMAN AT LIMITASYON NG AI",
        p: [
          "<b>Responsibilidad ng User:</b> Ikaw ang may buong responsibilidad sa anumang nilalaman na iyong gagawin. Siguraduhin na hindi ito lumalabag sa karapatan ng iba.",
          "<b>AI Output:</b> Hindi namin tinitiyak ang katumpakan o copyright ng AI results. Mainam na suriin muna bago ilathala.",
        ],
      },
      {
        h: "3. INTELLECTUAL PROPERTY AT MONETISASYON",
        p: [
          "<b>Pagmamay-ari:</b> Sa iyo ang intelektwal na ari-arian ng mga nilalamang ginawa mo gamit ang aming serbisyo.",
          "<b>Lisensya:</b> Binibigyan mo kami ng pahintulot na gamitin at baguhin ang iyong gawa para sa pagpapaayos ng aming AI models.",
          "<b>Kita:</b> Hinihikayat ang pagkita gamit ang official features; bawal ang maramihang pagbebenta sa labas nang walang permiso.",
        ],
      },
      {
        h: "4. MGA IPINAGBABAWAL NA GAWAIN",
        p: [
          "<b>4.1 Mahigpit na Pagbabawal:</b> Bawal gamitin ang myDelu para sa nilalamang may kaugnayan sa:",
          "<span style='margin-left: 10px;'><b>Kaligtasan ng Bata:</b> Pang-aabuso o pananakit sa mga bata.</span>",
          "<span style='margin-left: 10px;'><b>Terorismo at Karahasan:</b> Paghikayat sa karahasan o terorismo.</span>",
          "<span style='margin-left: 10px;'><b>Diskriminasyon:</b> Pagpapakalat ng poot base sa lahi, relihiyon, o kasarian.</span>",
          "<span style='margin-left: 10px;'><b>Privacy:</b> Pang-aabala o deepfakes nang walang pahintulot.</span>",
          "<b>4.2 Solong Responsibilidad:</b> Ikaw lamang ang may pananagutan sa anumang legal na bunga ng iyong gawa. Makikipagtulungan ang kumpanya sa mga awtoridad kung may paglabag.",
          "<b>4.3 Pagpapatupad:</b> Maaaring i-ban ang account nang walang paunawa kung mapatunayang lumabag.",
        ],
      },
      {
        h: "5. DATA AT PRIVACY",
        p: [
          "<b>Pagpapabuti:</b> Sinusuri namin ang usage patterns para sa AI optimization.",
          "<b>Alpha Test:</b> Dahil experimental phase ito, hindi garantisado ang pagtatagal ng data.",
          "<b>Limitasyon sa Edad:</b> Para lamang sa mga 18 taong gulang pataas ang adult content.",
        ],
      },
      {
        h: "6. BATAS NA IPINATUTUPAD",
        p: [
          "Ang mga tuntuning ito ay base sa batas ng Republika ng Korea. Seoul Central District Court ang may hurisdiksyon.",
        ],
      },
      {
        h: "7. KONTAK",
        p: [
          "<span style='margin-left: 20px'><b>Kumpanya:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>Email:</b> dev@dot3company.com</span>",
        ],
      },
    ],
  },

  hi: {
    title: "अस्वीकरण और उपयोग की शर्तें: myDelu",
    last_updated: "अंतिम अपडेट: 22 जनवरी, 2026",
    sections: [
      {
        h: "1. दायित्व की सीमा",
        p: [
          'यह प्लेटफ़ॉर्म "जैसा है" वैसा ही प्रदान किया जाता है। कंपनी किसी भी अप्रत्यक्ष क्षति के लिए उत्तरदायी नहीं है। कुल दायित्व 100 USD ($100) या पिछले 12 महीनों में आपके द्वारा भुगतान की गई राशि से अधिक नहीं होगा।',
        ],
      },
      {
        h: "2. सामग्री और AI की सीमाएं",
        p: [
          "<b>उपयोगकर्ता की जिम्मेदारी:</b> आप अपनी बनाई सामग्री के लिए पूरी तरह जिम्मेदार हैं। यह सुनिश्चित करना आपकी जिम्मेदारी है कि सामग्री किसी तीसरे पक्ष के अधिकारों का उल्लंघन न करे।",
          "<b>AI आउटपुट:</b> हम AI सामग्री की सटीकता या कॉपीराइट की गारंटी नहीं देते हैं। प्रकाशन से पहले स्वयं जांच करें।",
        ],
      },
      {
        h: "3. बौद्धिक संपदा और मुद्रीकरण",
        p: [
          "<b>स्वामित्व:</b> आपके द्वारा बनाई गई सामग्री का बौद्धिक संपदा अधिकार आपके पास है।",
          "<b>लाइसेंस:</b> आप हमें अपनी सामग्री का उपयोग और संशोधन करने का वैश्विक लाइसेंस प्रदान करते हैं ताकि हम AI मॉडल को बेहतर बना सकें।",
          "<b>मुद्रीकरण:</b> आधिकारिक सुविधाओं के माध्यम से कमाई को बढ़ावा दिया जाता है; बाहरी प्लेटफार्मों पर अनधिकृत पुनर्विक्रय वर्जित है।",
        ],
      },
      {
        h: "4. निषिद्ध आचरण",
        p: [
          "<b>4.1 सख्त निषेध:</b> myDelu का उपयोग निम्न के लिए करना सख्त वर्जित है:",
          "<span style='margin-left: 10px;'><b>बाल सुरक्षा:</b> बच्चों के शोषण या नुकसान से संबंधित सामग्री।</span>",
          "<span style='margin-left: 10px;'><b>आतंकवाद और हिंसा:</b> हिंसक उग्रवाद या आतंकवाद को बढ़ावा देने वाली सामग्री।</span>",
          "<span style='margin-left: 10px;'><b>नफरत फैलाने वाले भाषण:</b> जाति, धर्म या लिंग के आधार पर भेदभाव।</span>",
          "<span style='margin-left: 10px;'><b>गोपनीयता:</b> उत्पीड़न या बिना सहमति के डीपफेक।</span>",
          "<b>4.2 एकमात्र जिम्मेदारी:</b> आप अपनी सामग्री के एकमात्र निर्माता हैं। उल्लंघन होने पर कंपनी कानून प्रवर्तन एजेंसियों का पूरा सहयोग करेगी।",
          "<b>4.3 प्रवर्तन:</b> हम उल्लंघन करने वाले खातों को बिना सूचना के स्थायी रूप से प्रतिबंधित करने का अधिकार सुरक्षित रखते हैं।",
        ],
      },
      {
        h: "5. डेटा और गोपनीयता",
        p: [
          "<b>सुधार:</b> हम AI मॉडल के अनुकूलन के लिए उपयोग पैटर्न का विश्लेषण कर सकते हैं।",
          "<b>अल्फा टेस्ट:</b> यह प्रायोगिक चरण है, डेटा सुरक्षा की गारंटी नहीं दी जा सकती।",
          "<b>आयु सीमा:</b> वयस्क सामग्री केवल 18 वर्ष से अधिक आयु के उपयोगकर्ताओं के लिए है।",
        ],
      },
      {
        h: "6. शासी कानून",
        p: [
          "ये शर्तें कोरिया गणराज्य के कानूनों द्वारा शासित होंगी। क्षेत्राधिकार सियोल सेंट्रल डिस्ट्रिक्ट कोर्ट होगा।",
        ],
      },
      {
        h: "7. संपर्क जानकारी",
        p: [
          "<span style='margin-left: 20px'><b>कंपनी:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>ईमेल:</b> dev@dot3company.com</span>",
        ],
      },
    ],
  },

  ar: {
    title: "إخلاء المسؤولية وشروط الاستخدام: myDelu",
    last_updated: "آخر تحديث: 22 يناير 2026",
    sections: [
      {
        h: "1. تحديد المسؤولية",
        p: [
          'يتم توفير هذه المنصة "كما هي". لا تتحمل الشركة مسؤولية أي أضرار غير مباشرة. لن تتجاوز مسؤوليتنا الإجمالية 100 دولار أمريكي أو المبلغ الذي دفعته في آخر 12 شهرًا.',
        ],
      },
      {
        h: "2. مسؤولية المحتوى وقيود الذكاء الاصطناعي",
        p: [
          "<b>مسؤولية المستخدم:</b> أنت المسؤول الوحيد عن أي محتوى تنشئه وتتحمل مسؤولية ضمان عدم انتهاكه لحقوق الآخرين.",
          "<b>مخرجات الذكاء الاصطناعي:</b> لا نضمن دقة أو قانونية النتائج. يرجى المراجعة والتدقيق قبل النشر العام.",
        ],
      },
      {
        h: "3. الملكية الفكرية والربح",
        p: [
          "<b>الملكية:</b> حقوق الملكية الفكرية للمحتوى الذي تنشئه عبر خدماتنا ملك لك.",
          "<b>الترخيص:</b> أنت تمنحنا ترخيصًا عالميًا لاستخدام محتواك وتعديله بهدف تحسين الخدمة ونماذج الذكاء الاصطناعي الخاصة بنا.",
          "<b>الربح:</b> نشجع الربح عبر الميزات الرسمية؛ ويُمنع منعًا باتًا إعادة البيع غير المصرح بها على منصات خارجية.",
        ],
      },
      {
        h: "4. السلوك المحظور وسياسة عدم التسامح",
        p: [
          "<b>4.1 المحظورات:</b> يُمنع منعًا باتًا استخدام myDelu لإنشاء محتوى يتضمن:",
          "<span style='margin-left: 10px;'><b>سلامة الأطفال:</b> المحتوى الذي يصور استغلال الأطفال أو إيذائهم.</span>",
          "<span style='margin-left: 10px;'><b>الإرهاب والعنف:</b> المحتوى الذي يشجع على التطرف العنيف أو الإرهاب.</span>",
          "<span style='margin-left: 10px;'><b>خطاب الكراهية:</b> التمييز على أساس العرق أو الدين أو الجنس.</span>",
          "<span style='margin-left: 10px;'><b>الخصوصية:</b> التحرش أو التزييف العميق بدون موافقة.</span>",
          "<b>4.2 المسؤولية الوحيدة:</b> أنت الناشر الوحيد لمحتواك. سنقوم بالتعاون الكامل مع السلطات القانونية في حال تم اكتشاف مخالفات.",
          "<b>4.3 التنفيذ:</b> نحتفظ بالحق في حظر الحسابات المخالفة نهائيًا دون سابق إنذار.",
        ],
      },
      {
        h: "5. البيانات والخصوصية",
        p: [
          "<b>التحسين:</b> نقوم بتحليل أنماط الاستخدام لتحسين جودة الذكاء الاصطناعي.",
          "<b>اختبار ألفا:</b> هذه مرحلة تجريبية، ولا نضمن الحفاظ على البيانات.",
          "<b>العمر:</b> المحتوى المخصص للبالغين متاح لمن هم فوق 18 عامًا فقط.",
        ],
      },
      {
        h: "6. القانون المعمول به",
        p: [
          "تخضع هذه الشروط لقوانين جمهورية كوريا. والاختصاص القضائي لمحكمة سيول المركزية.",
        ],
      },
      {
        h: "7. معلومات الاتصال",
        p: [
          "<span style='margin-left: 20px'><b>الشركة:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>البريد الإلكتروني:</b> dev@dot3company.com</span>",
        ],
      },
    ],
  },

  ru: {
    title: "ОТКАЗ ОТ ОТВЕТСТВЕННОСТИ И УСЛОВИЯ: myDelu",
    last_updated: "Последнее обновление: 22 января 2026 г.",
    sections: [
      {
        h: "1. ОГРАНИЧЕНИЕ ОТВЕТСТВЕННОСТИ",
        p: [
          "Данная платформа предоставляется «КАК ЕСТЬ». Компания не несет ответственности за косвенный ущерб. Наша общая ответственность не превысит 100 долларов США или сумму, уплаченную вами за последние 12 месяцев.",
        ],
      },
      {
        h: "2. ОТВЕТСТВЕННОСТЬ ПОЛЬЗОВАТЕЛЯ И ОГРАНИЧЕНИЯ ИИ",
        p: [
          "<b>Ваша ответственность:</b> Вы несете полную ответственность за создаваемый контент и за отсутствие нарушений прав третьих лиц.",
          "<b>Результаты ИИ:</b> Мы не гарантируем точность или авторскую чистоту результатов ИИ. Проверяйте контент перед публичным использованием.",
        ],
      },
      {
        h: "3. ИНТЕЛЛЕКТУАЛЬНАЯ СОБСТВЕННОСТЬ И МОНЕТИЗАЦИЯ",
        p: [
          "<b>Собственность:</b> Права на созданный вами контент принадлежат вам.",
          "<b>Лицензия:</b> Вы предоставляете нам лицензию на использование и изменение вашего контента для улучшения наших ИИ-моделей.",
          "<b>Монетизация:</b> Официальные функции приветствуются; массовая перепродажа на внешних ресурсах запрещена.",
        ],
      },
      {
        h: "4. ЗАПРЕЩЕННОЕ ПОВЕДЕНИЕ",
        p: [
          "<b>4.1 Строгие запреты:</b> Запрещено использовать myDelu для создания контента, связанного с:",
          "<span style='margin-left: 10px;'><b>Безопасностью детей:</b> Контент, вредящий несовершеннолетним.</span>",
          "<span style='margin-left: 10px;'><b>Терроризмом:</b> Пропаганда насильственного экстремизма.</span>",
          "<span style='margin-left: 10px;'><b>Дискриминацией:</b> Разжигание ненависти по расовому или религиозному признаку.</span>",
          "<span style='margin-left: 10px;'><b>Приватностью:</b> Домогательства или дипфейки без согласия.</span>",
          "<b>4.2 Личная ответственность:</b> Вы единственный создатель контента. Мы будем полностью сотрудничать с властями в случае нарушений.",
          "<b>4.3 Меры:</b> Мы оставляем за собой право на вечную блокировку аккаунтов нарушителей без уведомления.",
        ],
      },
      {
        h: "5. ДАННЫЕ И КОНФИДЕНЦИАЛЬНОСТЬ",
        p: [
          "<b>Улучшение:</b> Мы анализируем паттерны использования для оптимизации ИИ.",
          "<b>Альфа-тест:</b> Экспериментальная стадия, сохранение данных не гарантируется.",
          "<b>Возраст:</b> Контент для взрослых доступен только пользователям старше 18 лет.",
        ],
      },
      {
        h: "6. ПРИМЕНИМОЕ ПРАВО",
        p: [
          "Эти Условия регулируются законами Республики Корея. Юрисдикция — Суд Сеула.",
        ],
      },
      {
        h: "7. КОНТАКТНАЯ ИНФОРМАЦИЯ",
        p: [
          "<span style='margin-left: 20px'><b>Компания:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>Email:</b> dev@dot3company.com</span>",
        ],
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
