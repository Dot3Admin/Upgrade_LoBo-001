import { CountryCode } from "@/lib/countryConfig";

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
      "تقوم هذه الميزة بتحويل أسماء الشخصيات لتجنب مشاكل حقوق الصور، مما يسمح للقراء باختيار الأسماء التي يفضلونها.",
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
    last_updated: "최종 업데이트: 2026년 1월 23일",
    sections: [
      {
        h: "1. 책임의 한계",
        p: [
          '본 서비스는 "있는 그대로" 제공됩니다. 회사의 고의 또는 중대한 과실이 없는 한, 회사는 서비스 이용으로 인해 발생하는 직접적·간접적·부수적 손해(예: 이익 상실, 데이터 손실 등)에 대해 책임을 지지 않습니다. 회사가 사용자에게 부담하는 총 배상 책임은 미화 100달러($100, 일백 달러) 또는 지난 12개월간 귀하가 회사에 지불한 금액 중 적은 금액을 초과하지 않습니다.'
        ],
      },
      {
        h: "2. 창작물에 대한 책임",
        p: [
          "<b>사용자 책임:</b> 귀하가 생성한 모든 콘텐츠(텍스트, 이미지 등)에 대한 책임은 전적으로 제작자인 귀하에게 있습니다. 콘텐츠가 제3자의 저작권 등 권리를 침해하지 않는지 직접 확인해야 합니다.",
          "<b>AI의 특성:</b> AI 결과물의 정확성, 독창성 또는 저작권 적합성을 회사가 보장하지 않습니다. 귀하는 공개 전 반드시 해당 콘텐츠를 직접 검토하고 법적 리스크를 확인해야 합니다."
        ],
      },
      {
        h: "3. 지식재산권 및 수익화",
        p: [
          "<b>소유권:</b> 귀하가 본 서비스를 통해 창작한 콘텐츠의 지식재산권은 원칙적으로 귀하에게 귀속됩니다.",
          "<b>이용 허락:</b> 귀하는 서비스의 운영, 홍보, 그리고 AI 모델 최적화 및 서비스 개선을 목적으로 회사가 해당 콘텐츠를 사용, 복제, 수정 및 전시할 수 있는 비독점적 무상 라이선스를 회사에 부여합니다.",
          "<b>수익 창출:</b> 귀하는 myDelu를 통해 생성한 콘텐츠를 자유롭게 상업적으로 활용하거나 외부 플랫폼에서 판매할 수 있습니다. 다만, 해당 콘텐츠로 인해 발생하는 모든 법적 책임(저작권 침해, 명예훼손 등)은 전적으로 귀하에게 있으며, 회사는 이에 대해 어떠한 책임도 지지 않습니다."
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
          "<b>4.2 사용자의 전적인 책임:</b> 귀하는 귀하가 생성한 콘텐츠의 유일한 제작자이자 발행인임을 인정합니다. 금지된 콘텐츠의 생성 또는 공개 공유로 인해 발생하는 모든 법적 결과에 대한 책임은 전적으로 귀하에게 있습니다. 회사는 사용자가 생성한 콘텐츠를 사전 검토하지 않으며, 위반 사항이 발견될 경우 수사 기관에 적극 협조할 것입니다.",
          "<b>4.3 강제 조치:</b> 회사는 기술적·운영적 한계 내에서 위반 콘텐츠를 식별하고 조치할 수 있으며, 위반이 확인될 경우 사전 통지 없이 해당 계정을 영구적으로 정지할 수 있는 권리를 보유합니다."
        ],
      },
      {
        h: "5. 데이터 및 개인정보",
        p: [
          "<b>서비스 개선:</b> 회사는 AI 모델 최적화 및 서비스 품질 향상을 위해 사용자의 이용 패턴 및 생성 콘텐츠를 수집하고 분석할 수 있습니다.",
          "<b>알파 테스트 특성:</b> 본 서비스는 알파 테스트 단계에 있습니다. 테스트 목적의 시스템 변경, 초기화 또는 오류로 인해 데이터가 보존되지 않거나 삭제될 수 있음을 이해해 주세요.",
          "<b>연령 제한:</b> 성인 전용 콘텐츠는 만 18세 이상의 사용자만 이용 가능합니다."
        ],
      },
      {
        h: "6. 준거법 및 관할",
        p: [
          "본 약관은 대한민국 법률에 따라 해석되고 적용됩니다. 서비스 이용과 관련하여 발생한 분쟁의 제1심 관할법원은 대한민국 서울중앙지방법원으로 합니다."
        ],
      },
      {
        h: "7. 연락처",
        p: [
          "<span style='margin-left: 20px'><b>회사:</b> (주)닫닫닫 (DotDotDot Co. Ltd.)</span>",
          "<span style='margin-left: 20px'><b>이메일:</b> <a href='mailto:dev@dot3company.com' style='color: #3b82f6;'>dev@dot3company.com</a></span>"
        ],
      },
    ],
  },
  
  en: {
    title: "DISCLAIMER AND TERMS OF USE: myDelu",
    last_updated: "Last Updated: January 23, 2026",
    sections: [
      {
        h: "1. LIMITATION OF LIABILITY",
        p: [
          'This platform is provided "as is and as available" without any warranties, express or implied. To the fullest extent permitted by law, DotDotDot Co. Ltd. disclaims all liability for direct, indirect, incidental, or consequential damages arising from your use of the service. Unless caused by our intentional misconduct or gross negligence, our total liability shall not exceed one hundred US dollars ($100, one hundred US dollars) or the amount you have paid to us in the past twelve (12) months, whichever is less.'
        ],
      },
      {
        h: "2. USER-GENERATED CONTENT & AI LIMITATIONS",
        p: [
          "<b>User Responsibility:</b> You retain full responsibility for any content you create, upload, or share. You are solely responsible for ensuring that your content does not infringe on third-party rights, including copyright, privacy, or personality rights.",
          "<b>AI Output:</b> We do not guarantee that AI-generated content is original, factually accurate, or free from legal risk. You must review, verify, and assume all responsibility for any content before public use or distribution."
        ],
      },
      {
        h: "3. INTELLECTUAL PROPERTY & MONETIZATION",
        p: [
          "<b>Ownership:</b> You own the intellectual property rights in the content you create using our services, to the extent such rights are recognized under applicable copyright law.",
          "<b>License to Us:</b> By creating content, you grant us a non-exclusive, royalty-free, worldwide license to use, host, reproduce, and modify your content solely for the purposes of operating, promoting, and improving our services (including AI model optimization).",
          "<b>Monetization:</b> You may freely use content generated through myDelu for commercial purposes, including sale or distribution on external platforms. However, you assume full legal responsibility for any consequences arising from such use, and DotDotDot Co. Ltd. disclaims all liability related to your commercial activities."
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
          "<b>4.2 User Sole Responsibility:</b> You acknowledge that you are the sole creator and publisher of your content. Any legal consequences arising from the creation or public sharing of prohibited content are entirely your responsibility. DotDotDot Co. Ltd. does not pre-screen user content and will cooperate with law enforcement agencies if violations are detected.",
          "<b>4.3 Enforcement:</b> Within technical and operational constraints, we may identify and act on violations. We reserve the right to permanently suspend any account found in breach of these terms without prior notice."
        ],
      },
      {
        h: "5. PRIVACY & DATA",
        p: [
          "<b>Service Improvement:</b> We may collect and analyze usage patterns and generated content to optimize our AI models and enhance service quality.",
          "<b>Alpha Test Disclaimer:</b> This service is in an Alpha Test phase. Due to system resets, updates, or experimental changes, your data may be lost or deleted without notice. We are not liable for any such data loss.",
          "<b>Age Restriction:</b> Users must be at least 18 years of age to access or create adult-oriented content."
        ],
      },
      {
        h: "6. GOVERNING LAW AND JURISDICTION",
        p: [
          "These Terms shall be governed by the laws of the Republic of Korea. Any legal proceedings shall be brought exclusively in the Seoul Central District Court of Korea. Notwithstanding the foregoing, if mandatory provisions of the laws of your country of residence apply to these Terms, such provisions shall prevail to the extent required by law."
        ],
      },
      {
        h: "7. CONTACT INFORMATION",
        p: [
          "<span style='margin-left: 20px'><b>Company:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>Email:</b> <a href='mailto:dev@dot3company.com' style='color: #3b82f6;'>dev@dot3company.com</a></span>"
        ],
      },
    ],
  },

    ja: {
      title: "myDelu 免責事項および利用規約",
      last_updated: "最終更新日：2026年1月23日",
      sections: [
        {
          h: "1. 責任の制限",
          p: [
            "本サービスは「現状のまま」で提供されます。会社の故意または重大な過失がない限り、会社はサービス利用に起因する直接的・間接的損害（逸失利益、データ損失などを含む）について責任を負いません。会社がユーザーに対して負う賠償責任の総額は、100米ドル（$100、百米ドル）または過去12ヶ月間にユーザーが会社に支払った金額のいずれか低い方を超えないものとします。"
          ],
        },
        {
          h: "2. 創作物に対する責任",
          p: [
            "<b>ユーザーの責任：</b>ユーザーが生成したすべてのコンテンツ（テキスト、画像など）に対する責任は、制作者であるユーザー自身にあります。コンテンツが第三者の著作権などの権利を侵害していないか、自ら確認する必要があります。",
            "<b>AIの特性：</b>AIによる出力結果の正確性、独創性、または著作権適合性を会社は保証しません。公開前に必ずご自身で内容を確認し、法的リスクを評価する必要があります。"
          ],
        },
        {
          h: "3. 知的財産権および収益化",
          p: [
            "<b>所有権：</b>ユーザーが本サービスを通じて創作したコンテンツの知的財産権は、原則としてユーザーに帰属します。",
            "<b>利用許諾：</b>ユーザーは、サービスの運営、宣伝、およびAIモデルの最適化やサービス改善を目的として、会社が該当コンテンツを使用、複製、修正、および展示できる非独占的な無償ライセンスを会社に付与します。",
            "<b>収益化：</b>ユーザーはmyDeluを通じて生成したコンテンツを自由に商業利用したり、外部プラットフォームで販売することができます。ただし、当該コンテンツに起因するすべての法的責任（著作権侵害、名誉毀損など）はユーザーが単独で負うものとし、会社は一切の責任を負いません。"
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
            "<b>4.2 ユーザーの全責任：</b>ユーザーは、自身が生成したコンテンツの唯一の制作者であり発行人であることを認めます。発生するすべての法的結果に対する責任は、全面的にユーザーにあります。会社はユーザーが生成したコンテンツを事前に審査せず、違反が発覚した場合には捜査機関に協力するものとします。",
            "<b>4.3 強制措置：</b>会社は、技術的・運用上の制約の範囲内で違反コンテンツを識別し、対応することができるものとします。違反が確認された場合、事前の通知なく該当アカウントを永久的に停止する権利を保有します。"
          ],
        },
        {
          h: "5. データおよび個人情報",
          p: [
            "<b>サービス改善：</b>会社はAIモデルの最適化およびサービス品質向上のため、ユーザーの利用パターンおよび生成コンテンツを収集し、分析することができます。",
            "<b>アルファテストの特性：</b>本サービスはアルファテスト段階です。システムの初期化や仕様変更により、データが保存されない、または削除される場合があることをご理解ください。",
            "<b>年齢制限：</b>成人向けコンテンツは、18歳以上のユーザーのみ利用可能です。"
          ],
        },
        {
          h: "6. 準拠法および管轄",
          p: [
            "本規約は大韓民国の法律に従って解釈され、適用されます。サービスの利用に関連して発生した紛争の第一審管轄裁判所は、大韓民国のソウル中央地方裁判所とします。ただし、日本の消費者契約法その他の強行法規がユーザーに適用される場合は、その規定に従います。"
          ],
        },
        {
          h: "7. お問い合わせ",
          p: [
            "<span style='margin-left: 20px'><b>会社名：</b> (株)ドットドットドット (DotDotDot Co. Ltd.)</span>",
            "<span style='margin-left: 20px'><b>メールアドレス：</b> <a href='mailto:dev@dot3company.com' style='color: #3b82f6;'>dev@dot3company.com</a></span>"
          ],
        },
      ],
    },

  "zh-CN": {
    title: "myDelu 免责声明及使用条款",
    last_updated: "最后更新：2026年1月23日",
    sections: [
      {
        h: "1. 责任限制",
        p: [
          "本服务按其现状提供。除非公司存在故意或重大过失，否则公司不对因使用服务所导致的直接或间接损害（包括利润损失、数据丢失等）承担责任。公司对用户承担的总赔偿责任不超过100美元（$100，一百美元）或您在过去12个月内向公司支付的金额，以较低者为准。"
        ],
      },
      {
        h: "2. 创作成品责任",
        p: [
          "<b>用户责任：</b>您对所创作的所有内容（文本、图像等）承担全部责任。您必须亲自确认内容是否侵犯了第三方的版权等权利。",
          "<b>AI 特性：</b>公司不保证 AI 输出结果的准确性、原创性或版权合规性。您必须在公开前自行审核内容，并评估相关法律风险。"
        ],
      },
      {
        h: "3. 知识产权与收益化",
        p: [
          "<b>所有权：</b>原则上，您通过本服务创作的内容的知识产权归您所有。",
          "<b>使用许可：</b>为了运营、推广服务以及优化 AI 模型和改进服务，您授予公司一项非独占、免费的许可，允许公司使用、复制、修改及展示相关内容。",
          "<b>收益：</b>您可自由将通过 myDelu 生成的内容用于商业用途，包括在外部平台销售。但因此产生的一切法律责任（如著作权侵权、名誉损害等）均由您自行承担，本公司不承担任何责任。"
        ],
      },
      {
        h: "4. 禁止行为及零容忍原则",
        p: [
          "<b>4.1 严禁事项：</b>严禁用户利用 myDelu 生成、上传或分享包含以下内容的内容：",
          "<span style='margin-left: 10px;'><b>儿童及青少年保护：</b>描写、煽动或容忍对未成年人的性虐待、剥削或其他伤害的内容</span>",
          "<span style='margin-left: 10px;'><b>恐怖主义与暴力：</b>煽动恐怖活动、暴力极端主义、自残或自杀的内容</span>",
          "<span style='margin-left: 10px;'><b>仇恨言论与歧视：</b>基于种族、宗教、民族、性别、残疾、性取向等理由煽动仇恨或歧视的内容</span>",
          "<span style='margin-left: 10px;'><b>骚扰与侵犯隐私：</b>骚扰他人、毁坏名誉、侵犯隐私的内容（包括未经同意的深度伪造（Deepfake））</span>",
          "<b>4.2 用户的全部责任：</b>您承认您是所创作内容的唯一制作者和发布者。对由此产生的所有法律后果承担全部责任。公司不会对用户生成的内容进行事前审查，若发现违规事项，将依法配合执法机关。",
          "<b>4.3 强制措施：</b>公司在技术及运营条件允许的范围内，有权识别并处理违规内容。一经确认违规，公司保留在不事先通知的情况下永久停用相关账号的权利。"
        ],
      },
      {
        h: "5. 数据与个人信息",
        p: [
          "<b>改进服务：</b>为了优化 AI 模型和提高服务质量，公司可以收集并分析用户的使用模式及生成的内容。",
          "<b>早期测试阶段：</b>本服务处于早期测试阶段。因系统初始化、功能调整或技术更新，您的数据可能无法保存或被删除，敬请理解。",
          "<b>年龄限制：</b>成人内容仅限 18 岁及以上的用户使用。"
        ],
      },
      {
        h: "6. 准据法与管辖权",
        p: [
          "本条款受大韩民国法律管辖并按其解释。与使用服务相关的争议，其第一审管辖法院为大韩民国首尔中央地方法院。但若中华人民共和国法律对消费者设有强制性保护规定，则以该等规定为准。"
        ],
      },
      {
        h: "7. 联系方式",
        p: [
          "<span style='margin-left: 20px'><b>公司：</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>电子邮件：</b> <a href='mailto:dev@dot3company.com' style='color: #3b82f6;'>dev@dot3company.com</a></span>"
        ],
      },
    ],
  },

  "zh-TW": {
    title: "myDelu 免責聲明及使用條款",
    last_updated: "最後更新：2026年1월23日",
    sections: [
      {
        h: "1. 責任限制",
        p: [
          "本服務依現狀提供。除非公司存在故意或重大過失，否則公司不對因使用本服務所導致之直接或間接損害（包括利潤損失、資料遺失等）承擔責任。公司對用戶承擔之總賠償責任不超過100美元（$100，一百美元）或您於過去12個月內向公司支付之金額，以較低者為準。"
        ],
      },
      {
        h: "2. 創作成品責任",
        p: [
          "<b>用戶責任：</b>您對所創作之所有內容（文字、圖像等）承擔全部責任。您必須親自確認內容是否侵害第三人之著作權等權利。",
          "<b>AI 特性：</b>公司不保證 AI 輸出結果之準確性、原創性或著作權合規性。您必須於公開前自行審核內容，並評估相關法律風險。"
        ],
      },
      {
        h: "3. 知識產權與收益化",
        p: [
          "<b>所有權：</b>原則上，您透過本服務創作之內容之知識產權歸您所有。",
          "<b>使用許可：</b>為營運、推廣本服務及優化 AI 模型與改善服務，您授予公司一項非獨占、免費之許可，允許公司使用、複製、修改及展示相關內容。",
          "<b>收益：</b>您可自由將透過 myDelu 生成之內容用於商業用途，包括於外部平台銷售。但因此產生之一切法律責任（如著作權侵權、名譽損害等）均由您自行承擔，本公司不負任何責任。"
        ],
      },
      {
        h: "4. 禁止行為及零容忍原則",
        p: [
          "<b>4.1 嚴禁事項：</b>嚴禁用戶利用 myDelu 生成、上傳或分享包含以下內容之內容：",
          "<span style='margin-left: 10px;'><b>兒童及青少年保護：</b>描寫、煽動或容認對未成年人之性虐待、剝削或其他傷害之內容</span>",
          "<span style='margin-left: 10px;'><b>恐怖主義與暴力：</b>煽動恐怖活動、暴力極端主義、自殘或自殺之內容</span>",
          "<span style='margin-left: 10px;'><b>仇恨言論與歧視：</b>基於種族、宗教、民族、性別、身心障礙、性取向等理由煽動仇恨或歧視之內容</span>",
          "<span style='margin-left: 10px;'><b>騷擾與侵犯隱私：</b>騷擾他人、毀損名譽、侵犯隱私之內容（包括未經同意之深度偽造（Deepfake））</span>",
          "<b>4.2 用戶之全部責任：</b>您承認您係所創作內容之唯一製作者及發布者。對因此產生之所有法律後果承擔全部責任。公司不會對用戶生成之內容進行事前審查，若發現違規事項，將依法配合司法或執法機關。",
          "<b>4.3 強制措施：</b>公司在技術及營運條件允許之範圍內，有權識別並處理違規內容。一經確認違規，公司保留無需事先通知而永久停用相關帳號之權利。"
        ],
      },
      {
        h: "5. 資料與個人資料",
        p: [
          "<b>改進服務：</b>為優化 AI 模型及提升服務品質，公司得蒐集並分析用戶之使用模式及生成之內容。",
          "<b>測試階段：</b>本服務處於測試階段。因系統初始化、功能調整或技術更新，您的資料可能無法保存或遭刪除，敬請見諒。",
          "<b>年齡限制：</b>成人內容僅限 18 歲及以上之用戶使用。"
        ],
      },
      {
        h: "6. 準據法與管轄權",
        p: [
          "本條款受大韓民國法律管轄並依其解釋。與本服務使用相關之爭議，其第一審管轄法院為大韓民國首爾中央地方法院。惟若中華民國法律對消費者設有強制性保護規定，則以該等規定為準。"
        ],
      },
      {
        h: "7. 聯絡方式",
        p: [
          "<span style='margin-left: 20px'><b>公司：</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>電子郵件：</b> <a href='mailto:dev@dot3company.com' style='color: #3b82f6;'>dev@dot3company.com</a></span>"
        ],
      },
    ],
  },

  es: {
    title: "AVISO LEGAL Y TÉRMINOS DE USO: myDelu",
    last_updated: "Última actualización: 23 de enero de 2026",
    sections: [
      {
        h: "1. LIMITACIÓN DE RESPONSABILIDAD",
        p: [
          'Esta plataforma se proporciona "tal cual y según esté disponible", sin garantías de ningún tipo, expresas o implícitas. En la medida permitida por la ley, DotDotDot Co. Ltd. renuncia a toda responsabilidad por daños directos, indirectos, incidentales o consecuentes derivados del uso del servicio. Salvo que se deba a conducta dolosa o negligencia grave por nuestra parte, nuestra responsabilidad total no excederá los cien dólares estadounidenses ($100, cien dólares) o el monto que nos haya pagado en los últimos doce (12) meses, lo que sea menor.'
        ],
      },
      {
        h: "2. CONTENIDO GENERADO POR EL USUARIO Y LIMITACIONES DE IA",
        p: [
          "<b>Responsabilidad del usuario:</b> Usted es el único responsable de todo el contenido que cree, cargue o comparta. Debe asegurarse de que dicho contenido no infrinja derechos de terceros, incluyendo derechos de autor, privacidad o imagen.",
          "<b>Salida de IA:</b> No garantizamos que el contenido generado por inteligencia artificial sea original, fácticamente preciso o libre de riesgos legales. Usted debe revisar, verificar y asumir toda la responsabilidad antes de usar o distribuir públicamente cualquier resultado de IA."
        ],
      },
      {
        h: "3. PROPIEDAD INTELECTUAL Y MONETIZACIÓN",
        p: [
          "<b>Propiedad:</b> Usted posee los derechos de propiedad intelectual sobre el contenido que crea mediante nuestros servicios, en la medida en que dichos derechos sean reconocidos por la legislación aplicable.",
          "<b>Licencia para nosotros:</b> Al crear contenido, nos otorga una licencia no exclusiva, libre de regalías y mundial para usar, alojar, reproducir y modificar su contenido con fines exclusivos de operación, promoción y mejora de nuestros servicios (incluida la optimización de modelos de IA).",
          "<b>Monetización:</b> Puede utilizar libremente el contenido generado en myDelu con fines comerciales, incluida su venta o distribución en plataformas externas. Sin embargo, usted asume toda la responsabilidad legal derivada de dichas actividades, y DotDotDot Co. Ltd. declina cualquier responsabilidad al respecto."
        ],
      },
      {
        h: "4. CONDUCTA PROHIBIDA Y POLÍTICA DE TOLERANCIA CERO",
        p: [
          "<b>4.1 Prohibiciones estrictas:</b> Queda estrictamente prohibido usar myDelu para crear, cargar o compartir contenido que involucre:",
          "<span style='margin-left: 10px;'><b>Seguridad infantil:</b> Contenido que represente, promueva o facilite el abuso sexual infantil, la explotación o cualquier daño a menores.</span>",
          "<span style='margin-left: 10px;'><b>Terrorismo y violencia:</b> Contenido que fomente actividades terroristas, extremismo violento, autolesiones o suicidio.</span>",
          "<span style='margin-left: 10px;'><b>Discurso de odio y discriminación:</b> Contenido que promueva el odio o la discriminación por motivos de raza, religión, etnia, género, discapacidad u orientación sexual.</span>",
          "<span style='margin-left: 10px;'><b>Acoso y privacidad:</b> Contenido destinado a acosar, difamar o violar la privacidad de terceros (incluidas deepfakes o falsificaciones digitales sin consentimiento).</span>",
          "<b>4.2 Responsabilidad exclusiva del usuario:</b> Usted reconoce que es el único creador y editor de su contenido. Cualquier consecuencia legal derivada de su publicación es enteramente su responsabilidad. DotDotDot Co. Ltd. no realiza revisiones previas del contenido generado por usuarios y cooperará con las autoridades competentes si se detectan infracciones.",
          "<b>4.3 Aplicación:</b> Dentro de nuestras limitaciones técnicas y operativas, podremos identificar y actuar ante violaciones. Nos reservamos el derecho de suspender permanentemente cualquier cuenta que incumpla estos términos, sin previo aviso."
        ],
      },
      {
        h: "5. PRIVACIDAD Y DATOS",
        p: [
          "<b>Mejora del servicio:</b> Podemos recopilar y analizar patrones de uso y contenido generado para optimizar nuestros modelos de IA y mejorar la calidad del servicio.",
          "<b>Fase Alfa:</b> Este servicio se encuentra en fase Alfa. Debido a reinicios del sistema, actualizaciones o cambios experimentales, sus datos podrían perderse o eliminarse sin previo aviso. No asumimos responsabilidad por dicha pérdida.",
          "<b>Restricción de edad:</b> Los usuarios deben tener al menos 18 años para acceder o crear contenido para adultos."
        ],
      },
      {
        h: "6. LEY APLICABLE Y JURISDICCIÓN",
        p: [
          "Estos Términos se regirán por las leyes de la República de Corea. Cualquier disputa relacionada con el uso del servicio será sometida exclusivamente ante los tribunales del Distrito Central de Seúl, República de Corea. Sin perjuicio de lo anterior, si disposiciones obligatorias de la legislación de su país de residencia resultan aplicables a estos Términos, dichas disposiciones prevalecerán en la medida exigida por la ley."
        ],
      },
      {
        h: "7. INFORMACIÓN DE CONTACTO",
        p: [
          "<span style='margin-left: 20px'><b>Empresa:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>Correo electrónico:</b> <a href='mailto:dev@dot3company.com' style='color: #3b82f6;'>dev@dot3company.com</a></span>"
        ],
      },
    ],
  },

  "es-ES": {
    title: "AVISO LEGAL Y CONDICIONES DE USO: myDelu",
    last_updated: "Última actualización: 23 de enero de 2026",
    sections: [
      {
        h: "1. LIMITACIÓN DE RESPONSABILIDAD",
        p: [
          'Esta plataforma se proporciona "tal cual y según disponibilidad", sin garantías de ningún tipo, expresas o implícitas. En la medida permitida por la ley, DotDotDot Co. Ltd. excluye toda responsabilidad por daños directos, indirectos, incidentales o consecuentes derivados del uso del servicio. Salvo conducta dolosa o negligencia grave, la responsabilidad total de la empresa no excederá los cien dólares estadounidenses ($100, cien dólares) o el importe abonado por usted en los últimos doce (12) meses, lo que resulte menor.'
        ],
      },
      {
        h: "2. CONTENIDO DEL USUARIO Y LIMITACIONES DE LA IA",
        p: [
          "<b>Responsabilidad del usuario:</b> Usted es plenamente responsable del contenido que genere, cargue o comparta, y debe asegurarse de que no infrinja derechos de terceros, incluidos derechos de autor, imagen o privacidad.",
          "<b>Resultados de IA:</b> No garantizamos que el contenido generado por inteligencia artificial sea original, veraz o libre de riesgos legales. Debe revisar, verificar y asumir toda la responsabilidad antes de su difusión pública."
        ],
      },
      {
        h: "3. PROPIEDAD INTELECTUAL Y MONETIZACIÓN",
        p: [
          "<b>Titularidad:</b> Usted ostenta los derechos de propiedad intelectual sobre el contenido que cree mediante nuestros servicios, en la medida en que dichos derechos sean reconocidos por la legislación aplicable.",
          "<b>Licencia de uso:</b> Al crear contenido, otorga a DotDotDot Co. Ltd. una licencia no exclusiva, gratuita y mundial para usar, alojar, reproducir y modificar dicho contenido con fines exclusivos de operación, promoción y mejora de los servicios (incluida la optimización de modelos de IA).",
          "<b>Monetización:</b> Puede utilizar libremente el contenido generado en myDelu con fines comerciales, incluida su venta o distribución en plataformas externas. No obstante, asume toda la responsabilidad legal derivada de dichas actividades, y DotDotDot Co. Ltd. declina cualquier responsabilidad al respecto."
        ],
      },
      {
        h: "4. CONDUCTA PROHIBIDA Y TOLERANCIA CERO",
        p: [
          "<b>4.1 Prohibiciones estrictas:</b> Queda estrictamente prohibido utilizar myDelu para crear, cargar o compartir contenido que incluya:",
          "<span style='margin-left: 10px;'><b>Protección de menores:</b> Contenido que represente, promueva o facilite el abuso sexual, la explotación o cualquier daño a menores.</span>",
          "<span style='margin-left: 10px;'><b>Terrorismo y violencia:</b> Contenido que incite a actividades terroristas, extremismo violento, autolesiones o suicidio.</span>",
          "<span style='margin-left: 10px;'><b>Odio y discriminación:</b> Contenido que promueva el odio o la discriminación por motivos de raza, religión, etnia, género, discapacidad u orientación sexual.</span>",
          "<span style='margin-left: 10px;'><b>Acoso y privacidad:</b> Contenido destinado a acosar, difamar o vulnerar la privacidad de terceros (incluidas deepfakes o falsificaciones digitales sin consentimiento).</span>",
          "<b>4.2 Responsabilidad única:</b> Reconoce que es el único creador y editor de su contenido. Cualquier consecuencia legal derivada de su publicación es enteramente su responsabilidad. DotDotDot Co. Ltd. no realiza revisiones previas del contenido generado por usuarios y cooperará con las autoridades competentes ante cualquier infracción detectada.",
          "<b>4.3 Cumplimiento:</b> Dentro de nuestras limitaciones técnicas y operativas, podremos identificar y actuar ante violaciones. Nos reservamos el derecho a suspender permanentemente cualquier cuenta infractora sin previo aviso."
        ],
      },
      {
        h: "5. PRIVACIDAD Y DATOS",
        p: [
          "<b>Optimización del servicio:</b> Podemos tratar sus datos y analizar patrones de uso y contenido generado para mejorar nuestros modelos de IA y la calidad del servicio.",
          "<b>Fase Alfa:</b> Este servicio se encuentra en fase Alfa. Debido a reinicios del sistema, actualizaciones o cambios experimentales, sus datos podrían perderse o eliminarse sin previo aviso. No asumimos responsabilidad por dicha pérdida.",
          "<b>Edad mínima:</b> El acceso o creación de contenidos para adultos requiere ser mayor de 18 años."
        ],
      },
      {
        h: "6. LEY APLICABLE Y JURISDICCIÓN",
        p: [
          "Estas Condiciones se regirán por la legislación de la República de Corea. Cualquier disputa relacionada con el uso del servicio será sometida exclusivamente ante los tribunales del Distrito Central de Seúl, República de Corea. Sin perjuicio de lo anterior, si disposiciones imperativas de la legislación de su país de residencia resultan aplicables, dichas disposiciones prevalecerán en la medida exigida por la ley."
        ],
      },
      {
        h: "7. CONTACTO",
        p: [
          "<span style='margin-left: 20px'><b>Empresa:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>Email:</b> <a href='mailto:dev@dot3company.com' style='color: #3b82f6;'>dev@dot3company.com</a></span>"
        ],
      },
    ],
  },

  fr: {
    title: "CLAUSE DE NON-RESPONSABILITÉ ET CONDITIONS D'UTILISATION : myDelu",
    last_updated: "Dernière mise à jour : 23 janvier 2026",
    sections: [
      {
        h: "1. LIMITATION DE RESPONSABILITÉ",
        p: [
          'Cette plateforme est fournie "en l’état et selon la disponibilité", sans aucune garantie, expresse ou implicite. Dans la limite autorisée par la loi, DotDotDot Co. Ltd. décline toute responsabilité pour les dommages directs, indirects, accessoires ou consécutifs découlant de l’utilisation du service. Sauf en cas de faute intentionnelle ou de négligence grave, notre responsabilité totale ne dépassera pas cent dollars américains (100 $, cent dollars) ou le montant que vous nous avez versé au cours des douze (12) derniers mois, selon le montant le plus faible.'
        ],
      },
      {
        h: "2. CONTENU UTILISATEUR ET LIMITES DE L’IA",
        p: [
          "<b>Responsabilité :</b> Vous assumez l’entière responsabilité de tout contenu que vous créez, téléchargez ou partagez. Il vous incombe de vous assurer que ce contenu ne porte pas atteinte aux droits de tiers, notamment en matière de droit d’auteur, de vie privée ou d’image.",
          "<b>Sortie IA :</b> Nous ne garantissons pas que les contenus générés par l’intelligence artificielle soient originaux, factuellement exacts ou exempts de risques juridiques. Vous devez vérifier, valider et assumer toute responsabilité avant toute utilisation ou diffusion publique."
        ],
      },
      {
        h: "3. PROPRIÉTÉ INTELLECTUELLE ET MONÉTISATION",
        p: [
          "<b>Propriété :</b> Vous détenez les droits de propriété intellectuelle sur les contenus que vous créez via nos services, dans la mesure où ces droits sont reconnus par la loi applicable.",
          "<b>Licence :</b> En créant du contenu, vous nous accordez une licence mondiale, non exclusive et gratuite pour utiliser, héberger, reproduire et modifier vos contenus, uniquement aux fins d’exploitation, de promotion et d’amélioration de nos services (y compris l’optimisation de nos modèles d’IA).",
          "<b>Monétisation :</b> Vous pouvez librement utiliser le contenu généré via myDelu à des fins commerciales, y compris sa vente ou sa distribution sur des plateformes externes. Toutefois, vous assumez l’entière responsabilité légale liée à ces activités, et DotDotDot Co. Ltd. décline toute responsabilité à cet égard."
        ],
      },
      {
        h: "4. CONDUITE INTERDITE ET POLITIQUE DE TOLÉRANCE ZÉRO",
        p: [
          "<b>4.1 Interdictions strictes :</b> Il est strictement interdit d’utiliser myDelu pour créer, télécharger ou partager tout contenu impliquant :",
          "<span style='margin-left: 10px;'><b>Protection des mineurs :</b> Contenus décrivant, promouvant ou facilitant des abus sexuels, l’exploitation ou tout préjudice envers des mineurs.</span>",
          "<span style='margin-left: 10px;'><b>Terrorisme et violence :</b> Contenus incitant au terrorisme, à l’extrémisme violent, à l’automutilation ou au suicide.</span>",
          "<span style='margin-left: 10px;'><b>Discours de haine et discrimination :</b> Contenus promouvant la haine ou la discrimination fondée sur la race, la religion, l’origine ethnique, le sexe, le handicap ou l’orientation sexuelle.</span>",
          "<span style='margin-left: 10px;'><b>Harcèlement et vie privée :</b> Contenus destinés à harceler, diffamer ou violer la vie privée d’autrui (y compris les deepfakes ou faux contenus numériques sans consentement).</span>",
          "<b>4.2 Responsabilité exclusive :</b> Vous reconnaissez être le seul créateur et éditeur de votre contenu. Toute conséquence juridique découlant de sa publication relève entièrement de votre responsabilité. DotDotDot Co. Ltd. ne procède à aucune vérification préalable du contenu utilisateur et coopérera avec les autorités compétentes en cas d’infraction constatée.",
          "<b>4.3 Mesures d’application :</b> Dans la limite de nos capacités techniques et opérationnelles, nous pouvons identifier et agir face aux violations. Nous nous réservons le droit de suspendre définitivement tout compte en infraction, sans préavis."
        ],
      },
      {
        h: "5. DONNÉES ET CONFIDENTIALITÉ",
        p: [
          "<b>Amélioration du service :</b> Nous pouvons collecter et analyser vos données d’utilisation et contenus générés afin d’optimiser nos modèles d’IA et améliorer la qualité du service.",
          "<b>Phase alpha :</b> Ce service est actuellement en phase alpha (test préliminaire). En raison de réinitialisations système, mises à jour ou modifications expérimentales, vos données pourraient être perdues ou supprimées sans préavis. Nous ne saurions être tenus responsables de cette perte.",
          "<b>Limite d’âge :</b> L’accès ou la création de contenus pour adultes est réservé aux personnes âgées de 18 ans ou plus."
        ],
      },
      {
        h: "6. LOI APPLICABLE ET JURIDICTION",
        p: [
          "Les présentes conditions sont régies par les lois de la République de Corée. Tout litige relatif à l’utilisation du service relèvera exclusivement de la compétence du Tribunal de district central de Séoul, République de Corée. Toutefois, si des dispositions impératives du droit de votre pays de résidence s’appliquent, celles-ci prévaudront dans la mesure requise par la loi."
        ],
      },
      {
        h: "7. CONTACT",
        p: [
          "<span style='margin-left: 20px'><b>Société :</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>Email :</b> <a href='mailto:dev@dot3company.com' style='color: #3b82f6;'>dev@dot3company.com</a></span>"
        ],
      },
    ],
  },

  vi: {
    title: "TUYÊN BỐ MIỄN TRỪ TRÁCH NHIỆM VÀ ĐIỀU KHOẢN SỬ DỤNG: myDelu",
    last_updated: "Cập nhật lần cuối: 23 tháng 1, 2026",
    sections: [
      {
        h: "1. GIỚI HẠN TRÁCH NHIỆM",
        p: [
          'Dịch vụ được cung cấp "nguyên trạng và theo mức độ sẵn có", không kèm bất kỳ bảo đảm nào, dù là minh thị hay ngụ ý. Trừ trường hợp phát sinh từ hành vi cố ý hoặc sơ suất nghiêm trọng của công ty, tổng trách nhiệm bồi thường của chúng tôi sẽ không vượt quá 100 đô la Mỹ (100 USD, một trăm đô la Mỹ) hoặc số tiền bạn đã thanh toán cho chúng tôi trong 12 tháng gần nhất, tùy theo mức thấp hơn.'
        ],
      },
      {
        h: "2. TRÁCH NHIỆM NỘI DUNG VÀ HẠN CHẾ CỦA AI",
        p: [
          "<b>Trách nhiệm người dùng:</b> Bạn chịu toàn bộ trách nhiệm đối với mọi nội dung bạn tạo, tải lên hoặc chia sẻ. Bạn phải tự kiểm tra để đảm bảo nội dung không vi phạm quyền sở hữu trí tuệ, quyền riêng tư hoặc các quyền hợp pháp khác của bên thứ ba.",
          "<b>Đặc điểm của AI:</b> Chúng tôi không đảm bảo rằng nội dung do AI tạo ra là chính xác, nguyên gốc hoặc không vi phạm pháp luật. Bạn phải tự rà soát, xác minh và chịu mọi rủi ro pháp lý trước khi công bố hoặc sử dụng công khai."
        ],
      },
      {
        h: "3. QUYỀN SỞ HỮU TRÍ TUỆ VÀ THƯƠNG MẠI HÓA",
        p: [
          "<b>Quyền sở hữu:</b> Bạn sở hữu quyền sở hữu trí tuệ đối với nội dung bạn tạo ra thông qua dịch vụ này, trong phạm vi được pháp luật hiện hành công nhận.",
          "<b>Cấp phép cho chúng tôi:</b> Bằng việc tạo nội dung, bạn cấp cho chúng tôi giấy phép phi độc quyền, miễn phí trên toàn cầu để sử dụng, lưu trữ, sao chép và chỉnh sửa nội dung nhằm mục đích vận hành, quảng bá và cải thiện dịch vụ (bao gồm tối ưu hóa mô hình AI).",
          "<b>Thương mại hóa:</b> Bạn có thể tự do sử dụng nội dung do myDelu tạo ra cho mục đích thương mại, bao gồm bán hoặc phân phối trên các nền tảng bên ngoài. Tuy nhiên, mọi trách nhiệm pháp lý phát sinh từ hoạt động này đều thuộc về bạn, và công ty chúng tôi không chịu bất kỳ trách nhiệm nào liên quan."
        ],
      },
      {
        h: "4. HÀNH VI BỊ CẤM VÀ NGUYÊN TẮC KHÔNG KHOAN NHƯỢNG",
        p: [
          "<b>4.1 Các hành vi nghiêm cấm:</b> Nghiêm cấm sử dụng myDelu để tạo, tải lên hoặc chia sẻ nội dung có liên quan đến:",
          "<span style='margin-left: 10px;'><b>Bảo vệ trẻ em:</b> Nội dung mô tả, cổ xúy hoặc tạo điều kiện cho hành vi lạm dụng tình dục, bóc lột hoặc gây tổn hại đến trẻ vị thành niên.</span>",
          "<span style='margin-left: 10px;'><b>Khủng bố và bạo lực:</b> Nội dung kích động khủng bố, chủ nghĩa cực đoan bạo lực, tự làm hại bản thân hoặc tự tử.</span>",
          "<span style='margin-left: 10px;'><b>Ngôn từ thù ghét và phân biệt đối xử:</b> Nội dung cổ xúy sự thù ghét hoặc phân biệt đối xử dựa trên chủng tộc, tôn giáo, dân tộc, giới tính, khuyết tật hoặc xu hướng tính dục.</span>",
          "<span style='margin-left: 10px;'><b>Quấy rối và xâm phạm quyền riêng tư:</b> Nội dung nhằm quấy rối, phỉ báng hoặc xâm phạm quyền riêng tư của người khác (bao gồm deepfake hoặc nội dung giả mạo bằng AI mà không có sự đồng ý).</span>",
          "<b>4.2 Trách nhiệm hoàn toàn thuộc về người dùng:</b> Bạn thừa nhận rằng bạn là người sáng tạo và người xuất bản duy nhất của nội dung. Mọi hậu quả pháp lý phát sinh từ việc tạo hoặc chia sẻ nội dung đều thuộc về bạn. Công ty không kiểm duyệt nội dung trước khi đăng và sẽ hợp tác đầy đủ với cơ quan chức năng nếu phát hiện vi phạm.",
          "<b>4.3 Biện pháp xử lý:</b> Trong phạm vi khả năng kỹ thuật và vận hành, chúng tôi có thể phát hiện và xử lý vi phạm. Chúng tôi bảo lưu quyền đình chỉ vĩnh viễn bất kỳ tài khoản nào vi phạm mà không cần báo trước."
        ],
      },
      {
        h: "5. DỮ LIỆU VÀ QUYỀN RIÊNG TƯ",
        p: [
          "<b>Cải thiện dịch vụ:</b> Chúng tôi có thể thu thập và phân tích dữ liệu sử dụng cũng như nội dung được tạo ra để tối ưu hóa mô hình AI và nâng cao chất lượng dịch vụ.",
          "<b>Giai đoạn thử nghiệm Alpha:</b> Dịch vụ hiện đang trong giai đoạn thử nghiệm Alpha. Do các lần khởi động lại hệ thống, cập nhật hoặc thay đổi thử nghiệm, dữ liệu của bạn có thể bị mất hoặc xóa mà không báo trước. Chúng tôi không chịu trách nhiệm về việc mất mát này.",
          "<b>Giới hạn độ tuổi:</b> Người dùng phải từ đủ 18 tuổi trở lên mới được truy cập hoặc tạo nội dung dành cho người lớn."
        ],
      },
      {
        h: "6. LUẬT ÁP DỤNG VÀ THẨM QUYỀN",
        p: [
          "Các điều khoản này được điều chỉnh bởi luật pháp của Đại Hàn Dân Quốc. Mọi tranh chấp phát sinh liên quan đến việc sử dụng dịch vụ sẽ thuộc thẩm quyền giải quyết của Tòa án Quận Trung tâm Seoul, Hàn Quốc. Tuy nhiên, nếu các quy định bắt buộc của pháp luật Việt Nam áp dụng đối với người dùng tại Việt Nam, các quy định đó sẽ được ưu tiên áp dụng theo đúng yêu cầu của pháp luật."
        ],
      },
      {
        h: "7. THÔNG TIN LIÊN HỆ",
        p: [
          "<span style='margin-left: 20px'><b>Công ty:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>Email:</b> <a href='mailto:dev@dot3company.com' style='color: #3b82f6;'>dev@dot3company.com</a></span>"
        ],
      },
    ],
  },

  th: {
    title: "ข้อสงวนสิทธิ์และเงื่อนไขการใช้งาน: myDelu",
    last_updated: "อัปเดตล่าสุด: 23 มกราคม 2026",
    sections: [
      {
        h: "1. การจำกัดความรับผิดชอบ",
        p: [
          'แพลตฟอร์มนี้ให้บริการ "ตามสภาพจริงและตามที่มีอยู่" โดยไม่มีการรับประกันใดๆ ทั้งสิ้น บริษัทจะไม่รับผิดต่อความเสียหายทางตรง ทางอ้อม พิเศษ หรือผลสืบเนื่องใดๆ ที่เกิดจากการใช้บริการนี้ เว้นแต่ความเสียหายนั้นเกิดจากความประมาทเลินเล่ออย่างร้ายแรงหรือการกระทำโดยเจตนาของบริษัท',
          'ในกรณีที่บริษัทมีความรับผิดตามกฎหมาย ความรับผิดรวมทั้งหมดจะถูกจำกัดไว้ไม่เกินจำนวนเงินที่คุณชำระให้กับบริษัทในช่วง 12 เดือนที่ผ่านมา หรือ 100 ดอลลาร์สหรัฐ (หนึ่งร้อยดอลลาร์สหรัฐ) แล้วแต่ว่าจำนวนใดจะน้อยกว่า อย่างไรก็ตาม ข้อจำกัดนี้จะไม่ใช้บังคับในกรณีที่กฎหมายห้ามจำกัดความรับผิด เช่น ความเสียหายจากความประมาทเลินเล่ออย่างร้ายแรงต่อชีวิตหรือร่างกาย'
        ],
      },
      {
        h: "2. ความรับผิดชอบต่อเนื้อหาและข้อจำกัดของ AI",
        p: [
          "<b>ความรับผิดชอบของผู้ใช้:</b> คุณรับผิดชอบแต่เพียงผู้เดียวต่อเนื้อหาที่คุณสร้าง แชร์ หรือเผยแพร่ผ่านบริการนี้ และต้องตรวจสอบให้แน่ใจว่าไม่ละเมิดสิทธิ์ของบุคคลที่สาม รวมถึงลิขสิทธิ์ ความเป็นส่วนตัว หรือกฎหมายที่เกี่ยวข้อง",
          "<b>ข้อจำกัดของ AI:</b> ผลลัพธ์ที่ได้จากระบบ AI อาจมีข้อผิดพลาด ความไม่ถูกต้อง หรือเนื้อหาที่ไม่เหมาะสม บริษัทไม่รับประกันความถูกต้อง ความสมบูรณ์ หรือความปลอดภัยทางกฎหมายของเนื้อหาที่สร้างโดย AI ผู้ใช้ควรใช้วิจารณญาณ และตรวจสอบหรือแก้ไขเนื้อหาก่อนนำไปใช้หรือเผยแพร่สู่สาธารณะ"
        ],
      },
      {
        h: "3. ทรัพย์สินทางปัญญาและการสร้างรายได้",
        p: [
          "<b>สิทธิ์ในการใช้เนื้อหา:</b> หากเนื้อหาที่คุณสร้างผ่านบริการนี้มีคุณสมบัติตามกฎหมายว่าด้วยลิขสิทธิ์ของเขตอำนาจศาลที่เกี่ยวข้อง คุณจะได้รับสิทธิ์ในการใช้ ทำซ้ำ แจกจ่าย หรือสร้างรายได้จากเนื้อหานั้นได้อย่างเต็มที่",
          "<b>การอนุญาตให้บริษัทใช้:</b> คุณอนุญาตให้บริษัทใช้ จัดเก็บ วิเคราะห์ และแก้ไขเนื้อหาที่คุณสร้าง เพื่อวัตถุประสงค์ในการให้บริการ ปรับปรุงระบบ และพัฒนาโมเดล AI เท่านั้น",
          "<b>การสร้างรายได้:</b> คุณสามารถใช้เนื้อหาที่สร้างผ่าน myDelu เพื่อวัตถุประสงค์เชิงพาณิชย์ได้อย่างอิสระ รวมถึงการขายหรือเผยแพร่ในเชิงพาณิชย์บนแพลตฟอร์มภายนอก อย่างไรก็ตาม คุณรับรองว่าคุณจะรับผิดชอบแต่เพียงผู้เดียวต่อความเสี่ยงทางกฎหมายใดๆ ที่อาจเกิดขึ้นจากการใช้หรือการจำหน่ายเนื้อหานั้น บริษัทไม่รับประกันและไม่รับผิดต่อความเสียหาย ข้อเรียกร้อง หรือการละเมิดสิทธิ์ใดๆ ที่เกิดจากเนื้อหาที่คุณสร้างหรือเผยแพร่"
        ],
      },
      {
        h: "4. พฤติกรรมต้องห้ามและนโยบายไม่ยอมรับการละเมิด",
        p: [
          "<b>4.1 ข้อห้ามเคร่งครัด:</b> ห้ามใช้ myDelu เพื่อสร้าง แชร์ หรือส่งเสริมเนื้อหาที่เกี่ยวข้องกับ:",
          "<span style='margin-left: 10px;'><b>ความปลอดภัยของเด็ก:</b> เนื้อหาที่แสวงหาประโยชน์ ล่วงละเมิด หรือทำร้ายผู้เยาว์</span>",
          "<span style='margin-left: 10px;'><b>การก่อการร้ายและความรุนแรง:</b> เนื้อหาที่ส่งเสริมการก่อการร้าย ความรุนแรง หรือการทำร้ายตนเอง</span>",
          "<span style='margin-left: 10px;'><b>การเลือกปฏิบัติ:</b> เนื้อหาที่ส่งเสริมความเกลียดชัง แบ่งแยก หรือดูหมิ่นบุคคลบนพื้นฐานเชื้อชาติ ศาสนา เพศ หรืออัตลักษณ์ทางเพศ</span>",
          "<span style='margin-left: 10px;'><b>การละเมิดความเป็นส่วนตัว:</b> เนื้อหาที่เปิดเผยข้อมูลส่วนบุคคลโดยไม่ได้รับความยินยอม หรือสร้าง Deepfake/ภาพปลอมที่ไม่ได้รับอนุญาต</span>",
          "<b>4.2 ความร่วมมือกับหน่วยงานบังคับใช้กฎหมาย:</b> หากพบการละเมิดที่เกี่ยวข้องกับกิจกรรมผิดกฎหมาย บริษัทจะให้ความร่วมมือกับหน่วยงานที่เกี่ยวข้องตามกฎหมาย",
          "<b>4.3 มาตรการบังคับใช้:</b> บริษัทสงวนสิทธิ์ในการระงับหรือยกเลิกบัญชีของคุณทันทีโดยไม่ต้องแจ้งล่วงหน้า หากพบการละเมิดข้อกำหนดเหล่านี้"
        ],
      },
      {
        h: "5. ข้อมูลและความเป็นส่วนตัว",
        p: [
          "<b>การใช้ข้อมูลเพื่อปรับปรุงบริการ:</b> เราอาจวิเคราะห์รูปแบบการใช้งานของคุณเพื่อพัฒนาคุณภาพของบริการและโมเดล AI โดยจะดำเนินการภายใต้แนวทางความเป็นส่วนตัวของเรา",
          "<b>การทดสอบอัลฟ่า:</b> ในช่วงการทดสอบอัลฟ่า ข้อมูลบางส่วนอาจไม่ถูกจัดเก็บถาวรหรืออาจถูกลบโดยอัตโนมัติ",
          "<b>ข้อจำกัดอายุ:</b> หากคุณเข้าถึงเนื้อหาสำหรับผู้ใหญ่ คุณยืนยันว่าคุณมีอายุ 18 ปีขึ้นไป ในช่วงการทดสอบอัลฟ่า บริษัทไม่มีระบบตรวจสอบอายุแบบอัตโนมัติ ดังนั้นคุณต้องรับผิดชอบในการให้ข้อมูลที่ถูกต้องเกี่ยวกับอายุของคุณเอง"
        ],
      },
      {
        h: "6. กฎหมายที่ใช้บังคับ",
        p: [
          "ข้อกำหนดและเงื่อนไขนี้อยู่ภายใต้กฎหมายของสาธารณรัฐเกาหลี ข้อพิพาทใดๆ ที่เกิดขึ้นจะอยู่ภายใต้เขตอำนาจของศาลกลางกรุงโซล เว้นแต่คู่กรณีจะตกลงใช้การไกล่เกลี่ยหรืออนุญาโตตุลาการแทน อย่างไรก็ตาม หากในอนาคตมีการบังคับใช้กฎหมายคุ้มครองผู้บริโภคหรือกฎหมายคุ้มครองข้อมูลส่วนบุคคลของประเทศไทยกับผู้ใช้ในไทย บริษัทจะปฏิบัติตามเท่าที่กฎหมายนั้นกำหนด"
        ],
      },
      {
        h: "7. ข้อมูลติดต่อ",
        p: [
          "<span style='margin-left: 20px'><b>บริษัท:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>อีเมล:</b> <a href='mailto:dev@dot3company.com' style='color: #3b82f6;'>dev@dot3company.com</a></span>"
        ],
      },
    ],
  },
    
  id: {
    title: "PENAFIAN DAN KETENTUAN PENGGUNAAN: myDelu",
    last_updated: "Terakhir Diperbarui: 23 Januari 2026",
    sections: [
      {
        h: "1. BATASAN TANGGUNG JAWAB",
        p: [
          'Platform ini disediakan "sebagaimana adanya dan sesuai ketersediaan", tanpa jaminan apa pun, baik tersurat maupun tersirat. Sejauh diizinkan oleh hukum, DotDotDot Co. Ltd. melepaskan seluruh tanggung jawab atas kerugian langsung, tidak langsung, insidental, atau konsekuensial yang timbul dari penggunaan layanan. Kecuali disebabkan oleh kesengajaan atau kelalaian berat, tanggung jawab total kami tidak akan melebihi 100 dolar AS (USD 100, seratus dolar AS) atau jumlah yang telah Anda bayarkan kepada kami dalam 12 bulan terakhir, mana yang lebih rendah.'
        ],
      },
      {
        h: "2. TANGGUNG JAWAB PENGGUNA DAN BATASAN AI",
        p: [
          "<b>Tanggung Jawab Pengguna:</b> Anda bertanggung jawab penuh atas semua konten yang Anda buat, unggah, atau bagikan. Anda wajib memastikan bahwa konten tersebut tidak melanggar hak pihak ketiga, termasuk hak cipta, privasi, atau hak kepribadian.",
          "<b>Output AI:</b> Kami tidak menjamin bahwa konten yang dihasilkan oleh AI bersifat akurat, orisinal, atau bebas dari risiko hukum. Anda wajib memverifikasi, meninjau, dan menanggung seluruh risiko sebelum menggunakan atau mempublikasikan konten tersebut."
        ],
      },
      {
        h: "3. KEKAYAAN INTELEKTUAL DAN MONETISASI",
        p: [
          "<b>Kepemilikan:</b> Anda memiliki hak kekayaan intelektual atas konten yang Anda buat melalui layanan ini, sepanjang hak tersebut diakui oleh hukum yang berlaku.",
          "<b>Lisensi kepada Kami:</b> Dengan membuat konten, Anda memberikan kepada kami lisensi non-eksklusif, bebas royalti, dan berlaku global untuk menggunakan, menyimpan, mereproduksi, dan memodifikasi konten tersebut semata-mata guna mengoperasikan, mempromosikan, dan meningkatkan layanan kami (termasuk optimalisasi model AI).",
          "<b>Monetisasi:</b> Anda bebas menggunakan konten yang dihasilkan melalui myDelu untuk tujuan komersial, termasuk menjual atau mendistribusikannya di platform eksternal. Namun, segala risiko dan tanggung jawab hukum yang timbul dari kegiatan tersebut sepenuhnya menjadi tanggung jawab Anda, dan DotDotDot Co. Ltd. tidak bertanggung jawab atas hal tersebut."
        ],
      },
      {
        h: "4. TINDAKAN TERLARANG DAN KEBIJAKAN TOLERANSI NOL",
        p: [
          "<b>4.1 Larangan Ketat:</b> Dilarang keras menggunakan myDelu untuk membuat, mengunggah, atau membagikan konten yang melibatkan:",
          "<span style='margin-left: 10px;'><b>Perlindungan Anak:</b> Konten yang menggambarkan, mendorong, atau memfasilitasi pelecehan seksual, eksploitasi, atau bahaya lain terhadap anak di bawah umur.</span>",
          "<span style='margin-left: 10px;'><b>Terorisme dan Kekerasan:</b> Konten yang mendorong aktivitas teroris, ekstremisme kekerasan, atau tindakan bunuh diri/cedera diri sendiri.</span>",
          "<span style='margin-left: 10px;'><b>Ujaran Kebencian dan Diskriminasi:</b> Konten yang mendorong kebencian atau diskriminasi berdasarkan ras, agama, etnis, gender, disabilitas, atau orientasi seksual.</span>",
          "<span style='margin-left: 10px;'><b>Pelecehan dan Privasi:</b> Konten yang bertujuan melecehkan, mencemarkan nama baik, atau melanggar privasi pihak lain (termasuk deepfake atau konten sintetis tanpa izin).</span>",
          "<b>4.2 Tanggung Jawab Penuh Pengguna:</b> Anda mengakui bahwa Anda adalah satu-satunya pencipta dan penerbit konten Anda. Segala konsekuensi hukum yang timbul dari pembuatan atau publikasi konten tersebut sepenuhnya menjadi tanggung jawab Anda. DotDotDot Co. Ltd. tidak melakukan peninjauan sebelumnya terhadap konten pengguna dan akan bekerja sama dengan otoritas berwenang jika ditemukan pelanggaran.",
          "<b>4.3 Penegakan:</b> Dalam batas kemampuan teknis dan operasional kami, kami dapat mengidentifikasi dan menangani pelanggaran. Kami berhak menonaktifkan secara permanen akun yang melanggar tanpa pemberitahuan sebelumnya."
        ],
      },
      {
        h: "5. DATA DAN PRIVASI",
        p: [
          "<b>Peningkatan Layanan:</b> Kami dapat mengumpulkan dan menganalisis pola penggunaan serta konten yang dihasilkan untuk mengoptimalkan model AI dan meningkatkan kualitas layanan.",
          "<b>Tahap Alpha:</b> Layanan ini sedang dalam tahap Alpha (uji coba awal). Karena pembaruan sistem, reset, atau perubahan eksperimental, data Anda dapat hilang atau dihapus tanpa pemberitahuan. Kami tidak bertanggung jawab atas kehilangan data tersebut.",
          "<b>Batas Usia:</b> Pengguna harus berusia minimal 18 tahun untuk mengakses atau membuat konten dewasa."
        ],
      },
      {
        h: "6. HUKUM YANG BERLAKU DAN YURISDIKSI",
        p: [
          "Ketentuan ini diatur oleh hukum Republik Korea. Setiap perselisihan yang timbul terkait penggunaan layanan akan diselesaikan secara eksklusif di Pengadilan Distrik Pusat Seoul, Republik Korea. Namun, jika ketentuan wajib dari hukum Indonesia berlaku bagi pengguna di Indonesia, ketentuan tersebut akan mengikat sepanjang diwajibkan oleh hukum."
        ],
      },
      {
        h: "7. INFORMASI KONTAK",
        p: [
          "<span style='margin-left: 20px'><b>Perusahaan:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>Email:</b> <a href='mailto:dev@dot3company.com' style='color: #3b82f6;'>dev@dot3company.com</a></span>"
        ],
      },
    ],
  },

  de: {
    title: "HAFTUNGSAUSSCHLUSS UND NUTZUNGSBEDINGUNGEN: myDelu",
    last_updated: "Zuletzt aktualisiert: 23. Januar 2026",
    sections: [
      {
        h: "1. HAFTUNGSBESCHRÄNKUNG",
        p: [
          'Diese Plattform wird „im Ist-Zustand und nach Verfügbarkeit“ bereitgestellt, ohne jegliche Gewährleistung, ausdrücklich oder stillschweigend. Soweit gesetzlich zulässig, schließt DotDotDot Co. Ltd. jede Haftung für direkte, indirekte, zufällige oder Folgeschäden aus der Nutzung des Dienstes aus. Sofern nicht auf Vorsatz oder grobe Fahrlässigkeit unsererseits zurückzuführen, ist unsere Gesamthaftung auf einhundert US-Dollar (100 USD, einhundert US-Dollar) oder den Betrag beschränkt, den Sie uns in den letzten zwölf (12) Monaten gezahlt haben, je nachdem, welcher Betrag niedriger ist.'
        ],
      },
      {
        h: "2. NUTZERINHALTE UND KI-EINSCHRÄNKUNGEN",
        p: [
          "<b>Nutzerverantwortung:</b> Sie tragen die volle Verantwortung für sämtliche Inhalte, die Sie erstellen, hochladen oder teilen. Sie sind verpflichtet, sicherzustellen, dass diese Inhalte keine Rechte Dritter (einschließlich Urheberrecht, Persönlichkeitsrecht oder Datenschutz) verletzen.",
          "<b>KI-generierte Inhalte:</b> Wir garantieren nicht, dass von der KI generierte Inhalte sachlich korrekt, originell oder frei von rechtlichen Risiken sind. Sie sind verpflichtet, alle Inhalte vor der Veröffentlichung oder weiteren Nutzung zu prüfen und tragen die volle rechtliche Verantwortung dafür."
        ],
      },
      {
        h: "3. GEISTIGES EIGENTUM UND MONETARISIERUNG",
        p: [
          "<b>Eigentum:</b> Ihnen stehen die urheberrechtlichen Nutzungsrechte an den Inhalten zu, die Sie über unseren Dienst erstellen, soweit diese nach geltendem Recht anerkannt werden.",
          "<b>Lizenz an uns:</b> Durch die Erstellung von Inhalten erteilen Sie uns eine weltweite, nicht-exklusive, gebührenfreie Lizenz zur Nutzung, Speicherung, Vervielfältigung und Bearbeitung Ihrer Inhalte ausschließlich zum Zweck des Betriebs, der Werbung und der Verbesserung unserer Dienste (einschließlich der Optimierung unserer KI-Modelle).",
          "<b>Monetarisierung:</b> Sie dürfen Inhalte, die Sie über myDelu erstellen, frei für kommerzielle Zwecke nutzen, einschließlich des Verkaufs oder der Verbreitung auf externen Plattformen. Alle damit verbundenen rechtlichen Risiken und Verpflichtungen tragen Sie allein; DotDotDot Co. Ltd. übernimmt keinerlei Haftung hierfür."
        ],
      },
      {
        h: "4. VERBOTENES VERHALTEN UND NULL-TOLERANZ-POLITIK",
        p: [
          "<b>4.1 Strenge Verbote:</b> Es ist strengstens untersagt, myDelu zur Erstellung, zum Hochladen oder zur Verbreitung von Inhalten zu nutzen, die Folgendes beinhalten:",
          "<span style='margin-left: 10px;'><b>Kinderschutz:</b> Inhalte, die sexuellen Missbrauch, Ausbeutung oder sonstige Schädigung Minderjähriger darstellen, fördern oder erleichtern.</span>",
          "<span style='margin-left: 10px;'><b>Terrorismus und Gewalt:</b> Inhalte, die terroristische Aktivitäten, gewalttätigen Extremismus, Selbstverletzung oder Suizid fördern.</span>",
          "<span style='margin-left: 10px;'><b>Hassrede und Diskriminierung:</b> Inhalte, die Hass oder Diskriminierung aufgrund von Rasse, Religion, ethnischer Herkunft, Geschlecht, Behinderung oder sexueller Orientierung fördern.</span>",
          "<span style='margin-left: 10px;'><b>Belästigung und Datenschutz:</b> Inhalte, die zur Belästigung, Diffamierung oder Verletzung der Privatsphäre anderer bestimmt sind (einschließlich Deepfakes oder synthetischer Medien ohne Einwilligung).</span>",
          "<b>4.2 Alleinige Verantwortung:</b> Sie erkennen an, dass Sie der alleinige Urheber und Veröffentlicher Ihrer Inhalte sind. Sämtliche rechtlichen Konsequenzen aus der Erstellung oder Verbreitung solcher Inhalte tragen Sie allein. DotDotDot Co. Ltd. führt keine vorgängige Prüfung von Nutzerinhalten durch und wird im Falle von Verstößen mit den zuständigen Behörden kooperieren.",
          "<b>4.3 Durchsetzung:</b> Innerhalb unserer technischen und betrieblichen Möglichkeiten können wir Verstöße erkennen und Maßnahmen ergreifen. Wir behalten uns das Recht vor, Konten, die gegen diese Bedingungen verstoßen, ohne vorherige Ankündigung dauerhaft zu sperren."
        ],
      },
      {
        h: "5. DATENSCHUTZ UND DATEN",
        p: [
          "<b>Dienstoptimierung:</b> Wir können Ihre Nutzungsmuster und generierten Inhalte erheben und analysieren, um unsere KI-Modelle und die Dienstqualität zu verbessern.",
          "<b>Alpha-Phase:</b> Dieser Dienst befindet sich in einer Alpha-Testphase. Aufgrund von Systemresets, Updates oder experimentellen Änderungen können Ihre Daten verloren gehen oder gelöscht werden, ohne dass wir hierfür haften.",
          "<b>Altersbeschränkung:</b> Für den Zugriff auf oder die Erstellung von Inhalten für Erwachsene müssen Sie mindestens 18 Jahre alt sein."
        ],
      },
      {
        h: "6. ANWENDBARES RECHT UND GERICHTSSTAND",
        p: [
          "Diese Bedingungen unterliegen dem Recht der Republik Korea. Ausschließlicher Gerichtsstand für alle Streitigkeiten im Zusammenhang mit diesen Bedingungen ist das Seoul Central District Court, Republik Korea. Soweit zwingende Verbraucherschutzvorschriften des Landes, in dem Sie Ihren gewöhnlichen Aufenthalt haben, anwendbar sind, bleiben diese unberührt."
        ],
      },
      {
        h: "7. KONTAKT",
        p: [
          "<span style='margin-left: 20px'><b>Unternehmen:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>E-Mail:</b> <a href='mailto:dev@dot3company.com' style='color: #3b82f6;'>dev@dot3company.com</a></span>"
        ],
      },
    ],
  },

  pt: {
    title: "AVISO LEGAL E TERMOS DE USO: myDelu",
    last_updated: "Última atualização: 23 de janeiro de 2026",
    sections: [
      {
        h: "1. LIMITAÇÃO DE RESPONSABILIDADE",
        p: [
          'Esta plataforma é fornecida "no estado em que se encontra e conforme disponibilidade", sem quaisquer garantias, expressas ou implícitas. Na medida permitida por lei, a DotDotDot Co. Ltd. exclui toda responsabilidade por danos diretos, indiretos, incidentais ou consequenciais decorrentes do uso do serviço. Exceto em caso de dolo ou culpa grave, nossa responsabilidade total não excederá cem dólares americanos (US$ 100, cem dólares) ou o valor pago por você nos últimos doze (12) meses, o que for menor.'
        ],
      },
      {
        h: "2. CONTEÚDO DO USUÁRIO E LIMITAÇÕES DE IA",
        p: [
          "<b>Responsabilidade:</b> Você é o único responsável por todo o conteúdo que criar, enviar ou compartilhar. Deve garantir que não viole direitos de terceiros, incluindo direitos autorais, privacidade ou imagem.",
          "<b>Saída de IA:</b> Não garantimos que os conteúdos gerados por IA sejam precisos, originais ou isentos de riscos legais. Você deve verificar, revisar e assumir toda a responsabilidade antes de qualquer uso ou divulgação pública."
        ],
      },
      {
        h: "3. PROPRIEDADE INTELECTUAL E MONETIZAÇÃO",
        p: [
          "<b>Propriedade:</b> Você detém os direitos de propriedade intelectual sobre os conteúdos criados por meio de nossos serviços, na medida em que esses direitos sejam reconhecidos pela legislação aplicável.",
          "<b>Licença:</b> Ao criar conteúdo, você concede à DotDotDot Co. Ltd. uma licença global, não exclusiva e gratuita para usar, armazenar, reproduzir e modificar seus conteúdos, exclusivamente para operação, promoção e melhoria dos serviços (incluindo otimização de modelos de IA).",
          "<b>Monetização:</b> Você pode utilizar livremente o conteúdo gerado pelo myDelu para fins comerciais, incluindo venda ou distribuição em plataformas externas. No entanto, todos os riscos e responsabilidades legais decorrentes dessas atividades são de sua inteira responsabilidade, e a DotDotDot Co. Ltd. isenta-se de qualquer responsabilidade relacionada."
        ],
      },
      {
        h: "4. CONDUTA PROIBIDA E TOLERÂNCIA ZERO",
        p: [
          "<b>4.1 Proibições estritas:</b> É estritamente proibido usar o myDelu para criar, enviar ou compartilhar conteúdos que envolvam:",
          "<span style='margin-left: 10px;'><b>Proteção infantil:</b> Conteúdos que descrevam, promovam ou facilitem abuso sexual, exploração ou qualquer dano a menores de idade.</span>",
          "<span style='margin-left: 10px;'><b>Terrorismo e violência:</b> Conteúdos que incentivem atividades terroristas, extremismo violento, automutilação ou suicídio.</span>",
          "<span style='margin-left: 10px;'><b>Discurso de ódio e discriminação:</b> Conteúdos que promovam ódio ou discriminação com base em raça, religião, etnia, gênero, deficiência ou orientação sexual.</span>",
          "<span style='margin-left: 10px;'><b>Assédio e privacidade:</b> Conteúdos destinados a assediar, difamar ou violar a privacidade de terceiros (incluindo deepfakes ou conteúdos sintéticos sem consentimento).</span>",
          "<b>4.2 Responsabilidade exclusiva:</b> Você reconhece ser o único criador e publicador do seu conteúdo. Quaisquer consequências legais decorrentes da criação ou divulgação de conteúdo proibido são de sua inteira responsabilidade. A DotDotDot Co. Ltd. não realiza moderação prévia e cooperará com as autoridades competentes em caso de infrações.",
          "<b>4.3 Aplicação:</b> Dentro de nossas limitações técnicas e operacionais, poderemos identificar e agir contra violações. Reservamo-nos o direito de suspender permanentemente qualquer conta infratora sem aviso prévio."
        ],
      },
      {
        h: "5. PRIVACIDADE E DADOS",
        p: [
          "<b>Melhoria do serviço:</b> Podemos coletar e analisar padrões de uso e conteúdos gerados para otimizar nossos modelos de IA e aprimorar a qualidade do serviço.",
          "<b>Fase Alpha:</b> Este serviço está em fase Alpha (teste preliminar). Devido a atualizações, reinicializações ou alterações experimentais, seus dados podem ser perdidos ou excluídos sem aviso prévio. Não nos responsabilizamos por tais perdas.",
          "<b>Idade mínima:</b> O acesso ou criação de conteúdos para adultos é restrito a usuários com 18 anos ou mais."
        ],
      },
      {
        h: "6. LEI APLICÁVEL E JURISDIÇÃO",
        p: [
          "Estes Termos são regidos pelas leis da República da Coreia. Qualquer disputa relacionada ao uso do serviço será submetida exclusivamente ao Tribunal Distrital Central de Seul, República da Coreia. No entanto, se disposições imperativas da legislação do seu país de residência forem aplicáveis, prevalecerão na medida exigida por lei."
        ],
      },
      {
        h: "7. CONTATO",
        p: [
          "<span style='margin-left: 20px'><b>Empresa:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>E-mail:</b> <a href='mailto:dev@dot3company.com' style='color: #3b82f6;'>dev@dot3company.com</a></span>"
        ],
      },
    ],
  },

  "pt-PT": {
    title: "AVISO LEGAL E TERMOS DE UTILIZAÇÃO: myDelu",
    last_updated: "Última atualização: 23 de janeiro de 2026",
    sections: [
      {
        h: "1. LIMITAÇÃO DE RESPONSABILIDADE",
        p: [
          'A plataforma é fornecida "no estado em que se encontra e segundo a disponibilidade", sem quaisquer garantias, expressas ou implícitas. Na medida permitida por lei, a DotDotDot Co. Ltd. exclui toda a responsabilidade por danos diretos, indiretos, acidentais ou consequenciais decorrentes da utilização do serviço. Salvo em caso de dolo ou negligência grave, a responsabilidade total da empresa não excederá cem dólares norte-americanos (100 USD, cem dólares) ou o montante pago pelo utilizador nos últimos doze (12) meses, consoante o valor mais baixo.'
        ],
      },
      {
        h: "2. CONTEÚDO DO UTILIZADOR E LIMITAÇÕES DA IA",
        p: [
          "<b>Responsabilidade:</b> O utilizador é inteiramente responsável por todos os conteúdos que criar, carregar ou partilhar, devendo assegurar que não violam direitos de terceiros, designadamente direitos de autor, privacidade ou imagem.",
          "<b>Resultados da IA:</b> Não garantimos que os conteúdos gerados por inteligência artificial sejam factuais, originais ou isentos de riscos jurídicos. O utilizador deve verificar, rever e assumir toda a responsabilidade antes de qualquer utilização ou divulgação pública."
        ],
      },
      {
        h: "3. PROPRIEDADE INTELECTUAL E MONETIZAÇÃO",
        p: [
          "<b>Propriedade:</b> O utilizador detém os direitos de propriedade intelectual sobre os conteúdos criados através dos nossos serviços, na medida em que esses direitos sejam reconhecidos pela legislação aplicável.",
          "<b>Licença:</b> Ao criar conteúdo, o utilizador concede à DotDotDot Co. Ltd. uma licença global, não exclusiva e gratuita para utilizar, armazenar, reproduzir e modificar os referidos conteúdos, exclusivamente para fins de operação, promoção e melhoria dos serviços (incluindo otimização de modelos de IA).",
          "<b>Monetização:</b> O utilizador pode utilizar livremente os conteúdos gerados pelo myDelu para fins comerciais, incluindo venda ou distribuição em plataformas externas. Contudo, todos os riscos e responsabilidades jurídicas decorrentes dessas atividades são da sua inteira responsabilidade, e a DotDotDot Co. Ltd. declina qualquer responsabilidade a esse respeito."
        ],
      },
      {
        h: "4. CONDUTA PROIBIDA E POLÍTICA DE TOLERÂNCIA ZERO",
        p: [
          "<b>4.1 Proibições estritas:</b> É estritamente proibido utilizar o myDelu para criar, carregar ou partilhar conteúdos que envolvam:",
          "<span style='margin-left: 10px;'><b>Proteção de menores:</b> Conteúdos que descrevam, promovam ou facilitem abuso sexual, exploração ou qualquer dano a menores.</span>",
          "<span style='margin-left: 10px;'><b>Terrorismo e violência:</b> Conteúdos que incitem a atividades terroristas, extremismo violento, automutilação ou suicídio.</span>",
          "<span style='margin-left: 10px;'><b>Discurso de ódio e discriminação:</b> Conteúdos que promovam ódio ou discriminação com base em raça, religião, etnia, género, deficiência ou orientação sexual.</span>",
          "<span style='margin-left: 10px;'><b>Assédio e privacidade:</b> Conteúdos destinados a assediar, difamar ou violar a privacidade de terceiros (incluindo deepfakes ou conteúdos sintéticos sem consentimento).</span>",
          "<b>4.2 Responsabilidade exclusiva:</b> O utilizador reconhece ser o único criador e editor dos seus conteúdos. Quaisquer consequências jurídicas decorrentes da sua criação ou divulgação são da sua inteira responsabilidade. A DotDotDot Co. Ltd. não realiza moderação prévia e cooperará com as autoridades competentes em caso de infrações.",
          "<b>4.3 Aplicação:</b> Dentro das nossas limitações técnicas e operacionais, poderemos identificar e atuar perante violações. Reservamo-nos o direito de suspender permanentemente qualquer conta infratora sem aviso prévio."
        ],
      },
      {
        h: "5. PRIVACIDADE E DADOS",
        p: [
          "<b>Melhoria do serviço:</b> Poderemos recolher e analisar padrões de utilização e conteúdos gerados para otimizar os nossos modelos de IA e melhorar a qualidade do serviço.",
          "<b>Fase Alpha:</b> Este serviço encontra-se em fase Alpha (teste preliminar). Devido a atualizações, reinicializações ou alterações experimentais, os seus dados poderão ser perdidos ou eliminados sem aviso prévio. Não assumimos responsabilidade por tais perdas.",
          "<b>Limite etário:</b> O acesso ou criação de conteúdos para adultos é reservado a utilizadores com idade igual ou superior a 18 anos."
        ],
      },
      {
        h: "6. LEI APLICÁVEL E FORO",
        p: [
          "Os presentes Termos regem-se pela lei da República da Coreia. Qualquer litígio relacionado com a utilização do serviço será submetido em exclusivo ao Tribunal Distrital Central de Seul, República da Coreia. Contudo, se disposições imperativas da lei do país de residência do utilizador forem aplicáveis, prevalecerão na medida exigida por lei."
        ],
      },
      {
        h: "7. CONTACTO",
        p: [
          "<span style='margin-left: 20px'><b>Empresa:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>Email:</b> <a href='mailto:dev@dot3company.com' style='color: #3b82f6;'>dev@dot3company.com</a></span>"
        ],
      },
    ],
  },

  fil: {
    title: "DISCLAIMER AT MGA TUNTUNIN NG PAGGAMIT: myDelu",
    last_updated: "Huling Na-update: Enero 23, 2026",
    sections: [
      {
        h: "1. LIMITASYON NG PANANAGUTAN",
        p: [
          'Ang platform na ito ay ibinibigay nang "as is at as available", nang walang anumang warranty, maging ipinahayag man o ipinapahiwatig. Sa pinakamalawak na saklaw na pinapayagan ng batas, ang DotDotDot Co. Ltd. ay nagtatanggal ng lahat ng pananagutan para sa direktang, indirektang, insidental, o consequential damages na dulot ng paggamit ng serbisyo. Maliban kung dulot ng sinadyang pagkakamali o malubhang kapabayaan, ang kabuuang pananagutan ng kumpanya ay hindi lalampas sa isang daang dolyar ng US (USD 100, isang daang dolyar) o sa halagang ibinayad mo sa amin sa nakaraang labindalawang (12) buwan, alinman ang mas mababa.'
        ],
      },
      {
        h: "2. RESPONSIBILIDAD SA NILALAMAN AT LIMITASYON NG AI",
        p: [
          "<b>Responsibilidad ng User:</b> Ikaw ang lubos na responsable sa lahat ng nilalaman na iyong ginawa, i-upload, o ibahagi. Dapat mong tiyaking hindi ito lumalabag sa karapatan ng ikatlo, kabilang ang copyright, privacy, o personalidad.",
          "<b>Output ng AI:</b> Hindi namin ginagarantiya na tumpak, orihinal, o libre sa legal na panganib ang mga nilalaman na ginagawa ng AI. Dapat mong suriin, patunayan, at tanggapin ang lahat ng responsibilidad bago gamitin o ilathala ang anumang output."
        ],
      },
      {
        h: "3. INTELLECTUAL PROPERTY AT MONETISASYON",
        p: [
          "<b>Pagmamay-ari:</b> Ikaw ang may-ari ng intellectual property rights sa mga nilalang ginawa mo gamit ang aming serbisyo, sa saklaw na kinikilala ng umiiral na batas.",
          "<b>Lisensya sa Amin:</b> Sa pamamagitan ng paggawa ng nilalaman, binibigyan mo kami ng isang non-exclusive, royalty-free, at global na lisensya upang gamitin, iimbak, kopyahin, at baguhin ang iyong nilalaman para lamang sa operasyon, promosyon, at pagpapabuti ng aming serbisyo (kasama ang optimisasyon ng AI models).",
          "<b>Monetisasyon:</b> Malayang magamit ang nilalaman mula sa myDelu para sa komersyal na layunin, kabilang ang pagbebenta o distribusyon sa mga external platform. Gayunpaman, ikaw ang lubos na responsable sa anumang legal na epekto ng mga gawaing ito, at ang DotDotDot Co. Ltd. ay hindi mananagot sa anumang kaugnay na pananagutan."
        ],
      },
      {
        h: "4. MGA IPINAGBABAWAL NA GAWAIN AT ZERO-TOLERANCE POLICY",
        p: [
          "<b>4.1 Mahigpit na Pagbabawal:</b> Mahigpit na ipinagbabawal ang paggamit ng myDelu para sa paggawa, pag-upload, o pagbahagi ng nilalamang may kaugnayan sa:",
          "<span style='margin-left: 10px;'><b>Proteksyon sa Bata:</b> Nilalaman na naglalarawan, naghihikayat, o nagpapadali ng sexual abuse, exploitation, o anumang pinsala sa menor de edad.</span>",
          "<span style='margin-left: 10px;'><b>Terrorismo at Karahasan:</b> Nilalaman na naghihikayat sa terorismo, violent extremism, self-harm, o pagpakamatay.</span>",
          "<span style='margin-left: 10px;'><b>Hate Speech at Diskriminasyon:</b> Nilalaman na nagtataguyod ng galit o diskriminasyon batay sa lahi, relihiyon, etnisidad, kasarian, kapansanan, o sexual orientation.</span>",
          "<span style='margin-left: 10px;'><b>Pang-aapi at Privacy:</b> Nilalaman na naglalayong mang-api, manglibak, o labagin ang privacy ng iba (kasama ang deepfakes o AI-generated na pekeng larawan/video nang walang pahintulot).</span>",
          "<b>4.2 Lubos na Responsibilidad:</b> Tinatanggap mong ikaw lamang ang may-akda at tagapaglathala ng iyong nilalaman. Ang lahat ng legal na resulta ng paglikha o paglathala ng ganitong nilalaman ay nasa iyo lamang. Ang DotDotDot Co. Ltd. ay hindi nagre-review ng user content bago ilathala at makikipagtulungan sa mga awtoridad kung may paglabag na matutuklasan.",
          "<b>4.3 Pagpapatupad:</b> Sa loob ng aming teknikal at operasyonal na kakayahan, maaari naming matukoy at kumilos laban sa mga paglabag. Nakalaan naming tanggalin nang permanente ang anumang account na lumalabag nang walang paunang abiso."
        ],
      },
      {
        h: "5. DATA AT PRIVACY",
        p: [
          "<b>Pagpapabuti ng Serbisyo:</b> Maaari naming kolektahin at suriin ang iyong usage patterns at generated content para sa pag-optimize ng AI models at pagpapabuti ng kalidad ng serbisyo.",
          "<b>Fase ng Alpha Test:</b> Ang serbisyong ito ay nasa yugto ng Alpha Test (paunang pagsubok). Dahil sa mga system reset, update, o experimental na pagbabago, maaaring mawala o ma-delete ang iyong data nang walang abiso. Hindi kami mananagot sa anumang pagkawala ng data.",
          "<b>Limitasyon sa Edad:</b> Ang adult content ay para lamang sa mga user na may edad na 18 taon pataas."
        ],
      },
      {
        h: "6. BATAS NA NAGPAPATUPAD AT HURISDIKSYON",
        p: [
          "Ang mga tuntuning ito ay sumusunod sa batas ng Republika ng Korea. Ang lahat ng legal na usaping nauugnay sa paggamit ng serbisyo ay ilulutas sa Seoul Central District Court, Korea. Gayunpaman, kung may mandatory provisions ang batas ng bansang iyong tirahan (tulad ng Data Privacy Act ng Pilipinas), ang mga ito ay magiging prayoridad sa saklaw na itinakda ng batas."
        ],
      },
      {
        h: "7. IMPORMASYON SA PAKIKIPAG-UGNAYAN",
        p: [
          "<span style='margin-left: 20px'><b>Kumpanya:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>Email:</b> <a href='mailto:dev@dot3company.com' style='color: #3b82f6;'>dev@dot3company.com</a></span>"
        ],
      },
    ],
  },

  hi: {
    title: "अस्वीकरण और उपयोग की शर्तें: myDelu",
    last_updated: "अंतिम अपडेट: 23 जनवरी, 2026",
    sections: [
      {
        h: "1. दायित्व की सीमा",
        p: [
          'यह प्लेटफ़ॉर्म "जैसा है और जैसा उपलब्ध है" के आधार पर प्रदान किया जाता है, बिना किसी प्रकार की वारंटी के, चाहे वह व्यक्त या निहित हो। कानून द्वारा अनुमत सीमा तक, DotDotDot Co. Ltd. सेवा के उपयोग से उत्पन्न प्रत्यक्ष, अप्रत्यक्ष, आकस्मिक या परिणामी क्षति के लिए कोई दायित्व नहीं लेती है। जब तक कि क्षति हमारी जानबूझकर लापरवाही या गंभीर लापरवाही के कारण न हो, हमारा कुल दायित्व एक सौ अमेरिकी डॉलर (USD 100, एक सौ डॉलर) या पिछले बारह (12) महीनों में आपके द्वारा हमें भुगतान की गई राशि से अधिक नहीं होगा, जो भी कम हो।'
        ],
      },
      {
        h: "2. सामग्री और AI की सीमाएँ",
        p: [
          "<b>उपयोगकर्ता की जिम्मेदारी:</b> आप उस सभी सामग्री के लिए पूर्ण रूप से जिम्मेदार हैं जिसे आप बनाते, अपलोड करते या साझा करते हैं। आपको यह सुनिश्चित करना होगा कि यह सामग्री तीसरे पक्ष के अधिकारों — जैसे कॉपीराइट, गोपनीयता या व्यक्तित्व अधिकार — का उल्लंघन न करे।",
          "<b>AI आउटपुट:</b> हम यह गारंटी नहीं देते कि AI द्वारा उत्पन्न सामग्री तथ्यात्मक रूप से सटीक, मौलिक या कानूनी जोखिम से मुक्त है। आपको सार्वजनिक उपयोग या प्रकाशन से पहले सामग्री की जाँच करना आवश्यक है, और आप इसके लिए पूर्ण रूप से जिम्मेदार होंगे।"
        ],
      },
      {
        h: "3. बौद्धिक संपदा और वाणिज्यिक उपयोग",
        p: [
          "<b>स्वामित्व:</b> आपके द्वारा हमारी सेवाओं के माध्यम से बनाई गई सामग्री पर बौद्धिक संपदा अधिकार आपके पास हैं, जहाँ तक कि लागू कानून द्वारा ऐसे अधिकार मान्यता प्राप्त हैं।",
          "<b>हमें लाइसेंस:</b> सामग्री बनाकर, आप हमें एक गैर-अनन्य, रॉयल्टी-मुक्त, वैश्विक लाइसेंस प्रदान करते हैं ताकि हम आपकी सामग्री का उपयोग, भंडारण, प्रतिलिपि और संशोधन कर सकें, केवल हमारी सेवाओं के संचालन, प्रचार और सुधार (AI मॉडल के अनुकूलन सहित) के उद्देश्य से।",
          "<b>वाणिज्यिक उपयोग:</b> आप myDelu द्वारा उत्पन्न सामग्री का वाणिज्यिक उद्देश्यों के लिए स्वतंत्र रूप से उपयोग कर सकते हैं, जिसमें बाहरी प्लेटफॉर्म पर बिक्री या वितरण शामिल है। हालाँकि, इस तरह के उपयोग से उत्पन्न सभी कानूनी जोखिम और दायित्व आपकी पूर्ण जिम्मेदारी हैं, और DotDotDot Co. Ltd. इस संबंध में किसी भी दायित्व से मुक्त है।"
        ],
      },
      {
        h: "4. निषिद्ध आचरण और शून्य-सहिष्णुता नीति",
        p: [
          "<b>4.1 सख्त प्रतिबंध:</b> myDelu का उपयोग निम्नलिखित से संबंधित सामग्री बनाने, अपलोड करने या साझा करने के लिए सख्त वर्जित है:",
          "<span style='margin-left: 10px;'><b>बाल सुरक्षा:</b> ऐसी सामग्री जो नाबालिगों के साथ यौन शोषण, शोषण या किसी भी प्रकार की हानि का वर्णन करती है, बढ़ावा देती है या सुविधा प्रदान करती है।</span>",
          "<span style='margin-left: 10px;'><b>आतंकवाद और हिंसा:</b> ऐसी सामग्री जो आतंकवादी गतिविधियों, हिंसक उग्रवाद, आत्म-चोट या आत्महत्या को प्रोत्साहित करती है।</span>",
          "<span style='margin-left: 10px;'><b>घृणा भाषण और भेदभाव:</b> ऐसी सामग्री जो नस्ल, धर्म, जातीयता, लिंग, विकलांगता या यौन अभिविन्यास के आधार पर घृणा या भेदभाव को बढ़ावा देती है।</span>",
          "<span style='margin-left: 10px;'><b>उत्पीड़न और गोपनीयता:</b> ऐसी सामग्री जो दूसरों को परेशान करने, बदनाम करने या उनकी गोपनीयता का उल्लंघन करने के लिए बनाई गई हो (बिना सहमति के डीपफेक या AI द्वारा निर्मित नकली छवि/वीडियो सहित)।</span>",
          "<b>4.2 उपयोगकर्ता की एकमात्र जिम्मेदारी:</b> आप स्वीकार करते हैं कि आप अपनी सामग्री के एकमात्र निर्माता और प्रकाशक हैं। ऐसी सामग्री के निर्माण या प्रकाशन से उत्पन्न कोई भी कानूनी परिणाम पूर्ण रूप से आपकी जिम्मेदारी है। DotDotDot Co. Ltd. उपयोगकर्ता द्वारा बनाई गई सामग्री की पूर्व समीक्षा नहीं करती है और उल्लंघन की स्थिति में कानून प्रवर्तन एजेंसियों के साथ पूर्ण सहयोग करेगी।",
          "<b>4.3 प्रवर्तन:</b> हमारी तकनीकी और संचालन सीमाओं के भीतर, हम उल्लंघन की पहचान कर सकते हैं और कार्रवाई कर सकते हैं। हम इन शर्तों का उल्लंघन करने वाले किसी भी खाते को पूर्व सूचना के बिना स्थायी रूप से निलंबित करने का अधिकार सुरक्षित रखते हैं।"
        ],
      },
      {
        h: "5. डेटा और गोपनीयता",
        p: [
          "<b>सेवा में सुधार:</b> हम अपने AI मॉडल और सेवा गुणवत्ता को बेहतर बनाने के लिए आपके उपयोग पैटर्न और उत्पन्न सामग्री को एकत्र और विश्लेषित कर सकते हैं।",
          "<b>अल्फा टेस्ट चरण:</b> यह सेवा अल्फा टेस्ट (प्रारंभिक परीक्षण) चरण में है। सिस्टम रीसेट, अपडेट या प्रयोगात्मक परिवर्तनों के कारण आपका डेटा बिना किसी सूचना के खो या हटा दिया जा सकता है। हम इस तरह के डेटा नुकसान के लिए उत्तरदायी नहीं हैं।",
          "<b>आयु सीमा:</b> वयस्क सामग्री तक पहुँच या उसे बनाने के लिए उपयोगकर्ता की आयु कम से कम 18 वर्ष होनी चाहिए।"
        ],
      },
      {
        h: "6. शासी कानून और अधिकार क्षेत्र",
        p: [
          "ये शर्तें कोरिया गणराज्य के कानूनों द्वारा शासित और व्याख्यात की जाएंगी। सेवा के उपयोग से संबंधित कोई भी विवाद कोरिया गणराज्य के सियोल केंद्रीय जिला न्यायालय में विशेष रूप से निपटाया जाएगा। हालाँकि, यदि भारत के कानूनों के अनिवार्य प्रावधान आप पर लागू होते हैं, तो वे कानून द्वारा आवश्यक सीमा तक प्राथमिकता रखेंगे।"
        ],
      },
      {
        h: "7. संपर्क जानकारी",
        p: [
          "<span style='margin-left: 20px'><b>कंपनी:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>ईमेल:</b> <a href='mailto:dev@dot3company.com' style='color: #3b82f6;'>dev@dot3company.com</a></span>"
        ],
      },
    ],
  },

  ar: {
    title: "إخلاء المسؤولية وشروط الاستخدام: myDelu",
    last_updated: "آخر تحديث: 23 يناير 2026",
    sections: [
      {
        h: "1. تحديد المسؤولية",
        p: [
          'يتم توفير هذه المنصة "كما هي وحسب توفرها"، دون أي ضمانات صريحة أو ضمنية. وضمن الحدود التي يسمح بها القانون، تستبعد شركة DotDotDot Co. Ltd. أي مسؤولية عن الأضرار المباشرة أو غير المباشرة أو العرضية أو التبعية الناتجة عن استخدام الخدمة. ما لم يكن الضرر ناتجًا عن سوء نية أو إهمال جسيم من جانبنا، فإن مسؤوليتنا الإجمالية لن تتجاوز مائة دولار أمريكي (100 دولار أمريكي، مائة دولار) أو المبلغ الذي دفعته لنا خلال الأشهر الاثني عشر (12) الماضية، أيهما أقل.'
        ],
      },
      {
        h: "2. مسؤولية المحتوى وقيود الذكاء الاصطناعي",
        p: [
          "<b>مسؤولية المستخدم:</b> أنت المسؤول الوحيد عن جميع المحتويات التي تنشئها أو ترفعها أو تشاركها. ويجب عليك التأكد من أن هذه المحتويات لا تنتهك حقوق الآخرين، بما في ذلك حقوق الملكية الفكرية، والخصوصية، أو الحقوق الشخصية.",
          "<b>مخرجات الذكاء الاصطناعي:</b> لا نضمن أن تكون المحتويات التي يولدها الذكاء الاصطناعي دقيقة أو أصلية أو خالية من المخاطر القانونية. أنت ملزم بمراجعة وفحص كل محتوى قبل استخدامه أو نشره علنًا، وتتحمل المسؤولية القانونية الكاملة عنه."
        ],
      },
      {
        h: "3. الملكية الفكرية والاستخدام التجاري",
        p: [
          "<b>الملكية:</b> تمتلك أنت حقوق الملكية الفكرية على المحتويات التي تنشئها عبر خدماتنا، وذلك في الحدود التي يعترف بها القانون المعمول به.",
          "<b>الترخيص الممنوح لنا:</b> بمجرد إنشائك لمحتوى، تمنحنا ترخيصًا عالميًا غير حصري وخاليًا من الرسوم لاستخدام وتخزين ونسخ وتعديل محتواك، وذلك حصريًا لأغراض تشغيل الخدمة، والترويج لها، وتحسينها (بما في ذلك تحسين نماذج الذكاء الاصطناعي).",
          "<b>الاستخدام التجاري:</b> يجوز لك استخدام المحتوى الذي يولده myDelu بحرية لأغراض تجارية، بما في ذلك بيعه أو توزيعه على منصات خارجية. ومع ذلك، فإن جميع المخاطر والمسؤوليات القانونية الناتجة عن هذه الأنشطة تقع عليك وحدك، وتنصل شركة DotDotDot Co. Ltd. من أي مسؤولية مرتبطة بها."
        ],
      },
      {
        h: "4. السلوك المحظور وسياسة عدم التسامح مطلقًا",
        p: [
          "<b>4.1 المحظورات الصارمة:</b> يُمنع منعًا باتًا استخدام myDelu لإنشاء أو رفع أو مشاركة أي محتوى يتضمن:",
          "<span style='margin-left: 10px;'><b>حماية الأطفال:</b> محتوى يصف أو يروج أو يسهل الاعتداء الجنسي على القُصّر، أو استغلالهم، أو إيذائهم بأي شكل.</span>",
          "<span style='margin-left: 10px;'><b>الإرهاب والعنف:</b> محتوى يشجع على الأنشطة الإرهابية، أو التطرف العنيف، أو إيذاء النفس، أو الانتحار.</span>",
          "<span style='margin-left: 10px;'><b>خطاب الكراهية والتمييز:</b> محتوى يروج للكراهية أو التمييز على أساس العرق، أو الدين، أو الأصل العرقي، أو الجنس، أو الإعاقة، أو التوجه الجنسي.</span>",
          "<span style='margin-left: 10px;'><b>التحرش وانتهاك الخصوصية:</b> محتوى يهدف إلى التحرش أو التشهير أو انتهاك خصوصية الآخرين (بما في ذلك التزييف العميق Deepfake أو المحتوى المزيف بالذكاء الاصطناعي دون موافقة).</span>",
          "<b>4.2 المسؤولية الكاملة للمستخدم:</b> أنت تقر بأنك المنشئ والناشر الوحيد لمحتواك. وأي عواقب قانونية ناتجة عن إنشاء أو نشر محتوى محظور تقع عليك وحدك. ولا تقوم شركة DotDotDot Co. Ltd. بمراجعة المحتوى قبل نشره، وسوف تتعاون مع السلطات المختصة في حال اكتشاف أي مخالفات.",
          "<b>4.3 الإجراءات التأديبية:</b> وفقًا لإمكانياتنا التقنية والتشغيلية، يحق لنا اكتشاف المخالفات واتخاذ الإجراءات المناسبة. ونحتفظ بحق تعطيل أي حساب مخالف بشكل دائم دون إشعار مسبق."
        ],
      },
      {
        h: "5. البيانات والخصوصية",
        p: [
          "<b>تحسين الخدمة:</b> قد نقوم بجمع وتحليل أنماط استخدامك والمحتوى الذي تولده لتحسين نماذج الذكاء الاصطناعي وجودة الخدمة.",
          "<b>مرحلة الاختبار الأولي (ألفا):</b> الخدمة حاليًا في مرحلة اختبار أولي (ألفا). ونظرًا لتحديثات النظام أو إعادة التشغيل أو التعديلات التجريبية، فقد تُفقد بياناتك أو تُحذف دون إشعار مسبق. ولا تتحمل الشركة أي مسؤولية عن مثل هذه الفقدان.",
          "<b>الحد العمري:</b> يقتصر الوصول إلى المحتوى المخصص للبالغين أو إنشاؤه على المستخدمين الذين تبلغ أعمارهم 18 عامًا فأكثر."
        ],
      },
      {
        h: "6. القانون الواجب التطبيق والاختصاص القضائي",
        p: [
          "تخضع هذه الشروط وتُفسَّر وفقًا لقوانين جمهورية كوريا. واختصاص النظر في أي نزاع متعلق باستخدام الخدمة يعود حصريًا لمحكمة سيول المركزية في جمهورية كوريا. ومع ذلك، إذا كانت هناك أحكام إلزامية في قوانين بلد إقامتك تنطبق عليك كمستخدم، فستُطبَّق تلك الأحكام وفقًا لما يقتضيه القانون."
        ],
      },
      {
        h: "7. معلومات الاتصال",
        p: [
          "<span style='margin-left: 20px'><b>الشركة:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>البريد الإلكتروني:</b> <a href='mailto:dev@dot3company.com' style='color: #3b82f6;'>dev@dot3company.com</a></span>"
        ],
      },
    ],
  },

  ru: {
    title: "ОТКАЗ ОТ ОТВЕТСТВЕННОСТИ И УСЛОВИЯ ИСПОЛЬЗОВАНИЯ: myDelu",
    last_updated: "Последнее обновление: 23 января 2026 г.",
    sections: [
      {
        h: "1. ОГРАНИЧЕНИЕ ОТВЕТСТВЕННОСТИ",
        p: [
          "Платформа предоставляется «в том виде, в каком есть, и в зависимости от доступности», без каких-либо гарантий, явных или подразумеваемых. В максимальной степени, разрешённой законом, компания DotDotDot Co. Ltd. отказывается от ответственности за прямые, косвенные, случайные или последующие убытки, возникшие в связи с использованием Сервиса. За исключением случаев умышленного причинения вреда или грубой небрежности с нашей стороны, наша общая ответственность не превысит ста долларов США (100 USD, сто долларов США) или сумму, уплаченную вами за последние двенадцать (12) месяцев, в зависимости от того, что меньше."
        ],
      },
      {
        h: "2. ОТВЕТСТВЕННОСТЬ ПОЛЬЗОВАТЕЛЯ И ОГРАНИЧЕНИЯ ИИ",
        p: [
          "<b>Ваша ответственность:</b> Вы несёте полную ответственность за любой контент, который вы создаёте, загружаете или распространяете. Вы обязаны убедиться, что такой контент не нарушает права третьих лиц, включая авторские права, право на частную жизнь или право на изображение.",
          "<b>Результаты ИИ:</b> Мы не гарантируем, что контент, созданный с помощью ИИ, является точным, оригинальным или свободным от юридических рисков. Вы обязаны проверить, проанализировать и нести полную ответственность за любой контент до его публичного использования или распространения."
        ],
      },
      {
        h: "3. ИНТЕЛЛЕКТУАЛЬНАЯ СОБСТВЕННОСТЬ И КОММЕРЧЕСКОЕ ИСПОЛЬЗОВАНИЕ",
        p: [
          "<b>Право собственности:</b> Вы обладаете правами интеллектуальной собственности на контент, созданный вами с помощью наших услуг, в той мере, в какой такие права признаются применимым законодательством.",
          "<b>Лицензия для нас:</b> Создавая контент, вы предоставляете компании DotDotDot Co. Ltd. неисключительную, безвозмездную, всемирную лицензию на использование, хранение, воспроизведение и модификацию вашего контента исключительно в целях функционирования, продвижения и улучшения Сервиса (включая оптимизацию ИИ-моделей).",
          "<b>Коммерческое использование:</b> Вы можете свободно использовать контент, созданный в myDelu, в коммерческих целях, включая продажу или распространение на внешних платформах. Однако вся юридическая ответственность, связанная с такой деятельностью, лежит исключительно на вас, и компания DotDotDot Co. Ltd. не несёт никакой ответственности в этом отношении."
        ],
      },
      {
        h: "4. ЗАПРЕЩЁННЫЕ ДЕЙСТВИЯ И ПОЛИТИКА НУЛЕВОЙ ТОЛЕРАНТНОСТИ",
        p: [
          "<b>4.1 Строгие запреты:</b> Запрещается использовать myDelu для создания, загрузки или распространения контента, связанного с:",
          "<span style='margin-left: 10px;'><b>Защитой детей:</b> Контент, описывающий, поощряющий или способствующий сексуальному насилию, эксплуатации или любому вреду в отношении несовершеннолетних.</span>",
          "<span style='margin-left: 10px;'><b>Терроризмом и насилием:</b> Контент, призывающий к террористической деятельности, насильственному экстремизму, самоповреждению или суициду.</span>",
          "<span style='margin-left: 10px;'><b>Ненавистью и дискриминацией:</b> Контент, поощряющий ненависть или дискриминацию по признакам расы, религии, этнической принадлежности, пола, инвалидности или сексуальной ориентации.</span>",
          "<span style='margin-left: 10px;'><b>Преследованием и приватностью:</b> Контент, направленный на преследование, клевету или нарушение частной жизни других лиц (включая дипфейки или ИИ-сгенерированный контент без согласия).</span>",
          "<b>4.2 Полная ответственность пользователя:</b> Вы признаёте, что являетесь единственным автором и издателем своего контента. Любые юридические последствия, связанные с созданием или публикацией такого контента, полностью лежат на вас. Компания DotDotDot Co. Ltd. не осуществляет предварительную модерацию пользовательского контента и будет в полной мере сотрудничать с правоохранительными органами в случае выявления нарушений.",
          "<b>4.3 Принудительные меры:</b> В пределах наших технических и операционных возможностей мы можем выявлять и реагировать на нарушения. Мы оставляем за собой право навсегда заблокировать любой аккаунт, нарушающий данные условия, без предварительного уведомления."
        ],
      },
      {
        h: "5. ДАННЫЕ И КОНФИДЕНЦИАЛЬНОСТЬ",
        p: [
          "<b>Улучшение сервиса:</b> Мы можем собирать и анализировать данные о вашем использовании и созданный вами контент для оптимизации ИИ-моделей и повышения качества сервиса.",
          "<b>Альфа-тестирование:</b> Сервис находится на стадии альфа-тестирования (предварительного тестирования). Из-за обновлений системы, сбросов или экспериментальных изменений ваши данные могут быть утеряны или удалены без предварительного уведомления. Мы не несём ответственности за такую потерю данных.",
          "<b>Возрастное ограничение:</b> Доступ к контенту для взрослых или его создание разрешены только пользователям старше 18 лет."
        ],
      },
      {
        h: "6. ПРИМЕНИМОЕ ПРАВО И ПОДСУДНОСТЬ",
        p: [
          "Настоящие Условия регулируются законами Республики Корея. Исключительная подсудность по всем спорам, связанным с использованием Сервиса, передаётся Центральному районному суду Сеула, Республика Корея. Однако если на вас распространяются обязательные нормы законодательства страны вашего проживания, они имеют приоритет в пределах, требуемых законом."
        ],
      },
      {
        h: "7. КОНТАКТНАЯ ИНФОРМАЦИЯ",
        p: [
          "<span style='margin-left: 20px'><b>Компания:</b> DotDotDot Co. Ltd.</span>",
          "<span style='margin-left: 20px'><b>Email:</b> <a href='mailto:dev@dot3company.com' style='color: #3b82f6;'>dev@dot3company.com</a></span>"
        ],
      },
    ],
  },
};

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
