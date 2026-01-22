export type DisclaimerSection = {
  h: string;
  p: string[];
};

export type DisclaimerContent = {
  title: string;
  last_updated: string;
  sections: DisclaimerSection[];
};

export type DisclaimerLanguage = 'ko' | 'en' | 'ja' | 'zh-CN' | 'zh-TW' | 'es' | 'fr' | 'vi' | 'th' | 'id' | 'de';

export type AnonymizationContent = {
  title: string;
  p: string[];
  footer_link: string;
};

export const ANONYMIZATION_CONTENT: Record<DisclaimerLanguage, AnonymizationContent> = {
  ko: {
    title: "익명화 보호 시스템",
    p: [
      "등장인물의 초상권 문제를 예방하기 위해, 읽는 사람이 원하는 인물로 이름을 변환하여 감상할 수 있는 기능입니다.",
      "독자는 자신이 원하는 이름으로 자유롭게 캐릭터를 바꿔 이야기에 더 깊이 몰입할 수 있습니다."
    ],
    footer_link: "전체 면책 조항 및 이용 약관 보기"
  },
  en: {
    title: "Anonymization Protection System",
    p: [
      "This feature converts characters to prevent portrait rights issues, allowing readers to enjoy the story with any names they choose.",
      "Readers can freely switch character names to their preference for a more personalized and immersive experience."
    ],
    footer_link: "View Full Disclaimer and Terms"
  },
  ja: {
    title: "匿名化保護システム",
    p: [
      "肖像権の問題を回避するため、読者が好きな名前にキャラクターを変換して楽しめる機能です。",
      "読者は自分好みの名前に自由に入れ替えることで、物語にさらに深く没入できます。"
    ],
    footer_link: "免責事項および利用規約の全文を表示"
  },
  "zh-CN": {
    title: "匿名保护系统",
    p: [
      "此功能可以转换角色名称以避免肖像权问题，允许读者将角色更名为自己喜欢的名称进行阅读。",
      "读者可以根据个人喜好自由更改名称，从而获得更具代入感的沉浸式体验。"
    ],
    footer_link: "查看免责声明及使用条款全文"
  },
  "zh-TW": {
    title: "匿名保護系統",
    p: [
      "此功能可以轉換角色名稱以避免肖像權問題，允許讀者將角色更名為自己喜歡的名稱進行閱讀。",
      "讀者可以根據個人喜好自由更改名稱，從而獲得更具代入感的沉浸式體驗。"
    ],
    footer_link: "查看免責聲明及使用條款全文"
  },
  es: {
    title: "Sistema de Protección de Anonimato",
    p: [
      "Esta función convierte los nombres de los personajes para evitar problemas de derechos de imagen, permitiendo que el lector elija los nombres que desee.",
      "Los lectores pueden cambiar libremente los nombres a su gusto para sumergirse mejor en la historia."
    ],
    footer_link: "Ver Aviso Legal y Términos completos"
  },
  fr: {
    title: "Système de Protection d'Anonymat",
    p: [
      "Cette fonction convertit les noms des personnages pour éviter les problèmes de droits à l'image, permettant aux lecteurs de choisir les noms qu'ils préfèrent.",
      "Les lecteurs peuvent changer librement les noms pour une immersion plus profonde et personnalisée dans l'histoire."
    ],
    footer_link: "Voir les Mentions Légales et Conditions"
  },
  vi: {
    title: "Hệ Thống Bảo Vệ Ẩn Danh",
    p: [
      "Tính năng này chuyển đổi tên nhân vật để tránh các vấn đề về bản quyền hình ảnh, cho phép người đọc thay đổi tên theo ý muốn.",
      "Người đọc có thể tự do thay đổi tên nhân vật để tăng cường sự nhập vai và trải nghiệm câu chuyện tốt hơn."
    ],
    footer_link: "Xem toàn bộ Miễn trừ trách nhiệm và Điều khoản"
  },
  th: {
    title: "ระบบปกป้องการนิรนาม",
    p: [
      "ฟีเจอร์นี้จะเปลี่ยนชื่อตัวละครเพื่อป้องกันปัญหาละเมิดสิทธิในภาพลักษณ์ โดยให้ผู้อ่านเลือกชื่อที่ต้องการได้เอง",
      "ผู้อ่านสามารถเปลี่ยนชื่อตัวละครได้อย่างอิสระตามความชอบ เพื่อความเพลิดเพลินและสมจริงยิ่งขึ้นในการอ่าน"
    ],
    footer_link: "ดูข้อสงวนสิทธิ์และเงื่อนไขทั้งหมด"
  },
  id: {
    title: "Sistem Perlindungan Anonimitas",
    p: [
      "Fitur ini mengubah nama karakter untuk menghindari masalah hak citra, memungkinkan pembaca memilih nama sesuai keinginan.",
      "Pembaca dapat mengganti nama karakter dengan bebas untuk pengalaman membaca yang lebih mendalam dan personal."
    ],
    footer_link: "Lihat Penafian dan Ketentuan Lengkap"
  },
  de: {
    title: "Anonymisierungs-Schutzsystem",
    p: [
      "Diese Funktion wandelt Namen um, um Probleme mit Bildrechten zu vermeiden, sodass Leser die Namen nach Belieben anpassen können.",
      "Leser können Charakternamen frei wählen, um noch tiefer in die Geschichte einzutauchen."
    ],
    footer_link: "Vollständigen Haftungsausschluss anzeigen"
  }
};

export const DISCLAIMER_TERMS: Record<DisclaimerLanguage, DisclaimerContent> = {
  ko: {
      title: "myDelu 면책 조항 및 이용 약관",
      last_updated: "최종 업데이트: 2026년 1월 22일",
      sections: [
        {
          h: "1. 책임의 한계",
          p: [
            "본 서비스는 \"있는 그대로\" 제공됩니다. [cite: 37] 회사의 고의 또는 중대한 과실이 없는 한, 회사는 서비스 이용 중 발생하는 예상치 못한 문제나 간접적 손해에 대해 책임을 지지 않습니다. [cite: 37]",
            "회사가 사용자에게 부담하는 총 배상 책임은 미화 100달러($100) 또는 지난 12개월간 귀하가 회사에 지불한 금액 중 적은 금액을 초과하지 않습니다. [cite: 38]"
          ]
        },
        {
          h: "2. 창작물에 대한 책임",
          p: [
            "사용자 책임: 귀하가 생성한 모든 콘텐츠(텍스트, 이미지 등)에 대한 책임은 전적으로 제작자인 귀하에게 있습니다. [cite: 40] 콘텐츠가 제3자의 저작권 등 권리를 침해하지 않는지 직접 확인해야 합니다. [cite: 41]",
            "AI의 특성: AI 결과물의 정확성, 독창성 또는 저작권 적합성을 회사가 보장하지 않습니다. [cite: 42] 공개 전 반드시 사용자가 직접 검토하시길 권장합니다. [cite: 42]"
          ]
        },
        {
          h: "3. 지식재산권 및 수익화",
          p: [
            "소유권: 귀하가 본 서비스를 통해 창작한 콘텐츠의 지식재산권은 원칙적으로 귀하에게 귀속 됩니다. [cite: 44]",
            "이용 허락: 귀하는 서비스의 운영, 홍보, 그리고 AI 모델 최적화 및 서비스 개선을 목적으로 회사가 해당 콘텐츠를 사용, 복제, 수정 및 전시할 수 있는 비독점적 무상 라이선스를 회사에 부여합니다. [cite: 45]",
            "수익 창출: 공식 기능(후원 등)을 통한 영리 활동은 적극 권장 됩니다. [cite: 46] 다만, 회사의 서면 동의 없는 외부 플랫폼으로의 무단 대량 재판매는 금지됩니다. [cite: 47]"
          ]
        },
        {
          h: "4. 금지 행위 및 무관용 원칙",
          p: [
            "4.1 엄격 금지 사항: 사용자는 myDelu를 이용하여 다음과 같은 내용이 포함된 콘텐츠를 생성, 업로드 또는 공유하는 것이 엄격히 금지됩니다. [cite: 49]",
            "• 아동 및 청소년 보호: 미성년자에 대한 성적 학대, 착취 또는 기타 위해를 묘사, 조장 혹은 용인하는 내용 [cite: 50]",
            "• 테러 및 폭력: 테러 활동, 폭력적 극단주의, 자해 또는 자살을 조장하는 내용 [cite: 51]",
            "• 혐오 표현 및 차별: 인종, 종교, 민족, 성별, 장애, 성적 지향 등을 이유로 증오나 차별을 조장하는 내용 [cite: 52]",
            "• 괴롭힘 및 개인정보 침해: 타인을 괴롭히거나 명예를 훼손하고, 사생활을 침해하는 내용 (동의 없는 딥페이크 포함) [cite: 53]",
            "4.2 사용자의 전적인 책임: 귀하는 귀하가 생성한 콘텐츠의 유일한 제작자이자 발행인임을 인정합니다. [cite: 54] 금지된 콘텐츠의 생성 또는 공개 공유로 인해 발생하는 모든 법적 결과에 대한 책임은 전적으로 귀하에게 있습니다. [cite: 55] (주)닫닫닫은 사용자가 생성한 콘텐츠를 보증하지 않으며, 위반 사항이 발견될 경우 수사 기관에 적극 협조할 것입니다. [cite: 56]",
            "4.3 강제 조치: 회사는 본 약관을 위반한 계정을 모니터링하고 표시(Flagging)할 수 있으며, 위반이 확인될 경우 사전 통지 없이 해당 계정을 영구적으로 정지할 수 있는 권리를 보유합니다. [cite: 57]"
          ]
        },
        {
          h: "5. 데이터 및 개인정보",
          p: [
            "서비스 개선: 회사는 AI 모델 최적화 및 서비스 품질 향상을 위해 사용자의 이용 패턴 및 생성 콘텐츠를 수집하고 분석할 수 있습니다. [cite: 59]",
            "알파 테스트 특성: 본 서비스는 실험적 단계에 있습니다. [cite: 60] 시스템 업데이트 과정에서 데이터 보존이 보장되지 않을 수 있음을 이해해 주세요. [cite: 60]",
            "연령 제한: 성인 전용 콘텐츠는 만 18세 이상의 사용자만 이용 가능합니다. [cite: 61]"
          ]
        },
        {
          h: "6. 준거법 및 관할",
          p: [
            "본 약관은 대한민국 법률에 따라 해석됩니다. [cite: 63] 서비스 이용과 관련하여 발생한 분쟁의 제1심 관할법원은 대한민국 서울중앙지방법원으로 합니다. [cite: 63]"
          ]
        },
        {
          h: "7. 문의처",
          p: [
            "회사: (주)닫닫닫 (DotDotDot Co. Ltd.) [cite: 65]",
            "이메일: dev@dot3company.com [cite: 66]"
          ]
        }
      ]
    }
  },
  en: {
    title: "DISCLAIMER AND TERMS OF USE: myDelu",
    last_updated: "Last Updated: January 22, 2026",
    sections: [
      {
        h: "1. LIMITATION OF LIABILITY",
        p: [
          "This platform is provided \"AS IS.\" To the fullest extent permitted by law, DotDotDot Co. Ltd. disclaims all warranties. [cite: 3]",
          "Unless caused by intentional misconduct or gross negligence, our total liability shall not exceed one hundred dollars ($100) or the amount you have paid to us in the past twelve (12) months, whichever is less. [cite: 4]"
        ]
      },
      {
        h: "2. USER-GENERATED CONTENT & AI LIMITATIONS",
        p: [
          "User Responsibility: You retain full responsibility for any content you create. [cite: 6] You are solely responsible for ensuring that your content does not infringe on third-party rights. [cite: 7]",
          "AI Output: We do not guarantee that AI-generated content is original, factually accurate, or free from copyright infringement. [cite: 8] You must review and verify all AI output before public use. [cite: 9]"
        ]
      },
      {
        h: "3. INTELLECTUAL PROPERTY & MONETIZATION",
        p: [
          "Ownership: As between you and DotDotDot Co. Ltd., you own the intellectual property rights to the content you create using our services. [cite: 11]",
          "License to Us: By creating content, you grant us a non-exclusive, royalty-free, worldwide license to use, host, reproduce, and modify your content for the purposes of operating, promoting, and improving our services (including AI model optimization). [cite: 12]",
          "Monetization: We encourage monetization through official platform features. [cite: 13] However, unauthorized mass resale or redistribution on external platforms without our prior written consent is strictly prohibited. [cite: 14]"
        ]
      },
      {
        h: "4. PROHIBITED CONDUCT & ZERO TOLERANCE POLICY",
        p: [
          "4.1 Strict Prohibitions: You are strictly prohibited from using myDelu to create, upload, or share any content that involves: [cite: 16]",
          "• Child Safety: Content that depicts, promotes, or facilitates child sexual abuse, exploitation, or any harm to minors. [cite: 17]",
          "• Terrorism & Violence: Content that encourages terrorist activities, violent extremism, or self-harm/suicide. [cite: 18]",
          "• Hate Speech & Discrimination: Content that promotes hatred or discrimination based on race, religion, ethnicity, gender, disability, or sexual orientation. [cite: 19]",
          "• Harassment & Privacy: Content intended to harass, defame, or violate the privacy of others (including non-consensual deepfakes). [cite: 20]",
          "4.2 User Sole Responsibility: You acknowledge that you are the sole creator and publisher of your content. [cite: 21] Any legal consequences arising from the creation or public sharing of prohibited content are entirely your responsibility. [cite: 22] DotDotDot Co. Ltd. does not endorse user-generated content and will cooperate fully with law enforcement agencies if violations are detected. [cite: 23]",
          "4.3 Enforcement: We reserve the right to monitor, flag, and permanently ban any account found violating these terms without prior notice. [cite: 24]"
        ]
      },
      {
        h: "5. PRIVACY & DATA",
        p: [
          "Service Improvement: We may collect and analyze usage patterns and generated content to optimize our AI models and enhance service quality. [cite: 26]",
          "Alpha Test Disclaimer: As this is an Alpha Test phase, data persistence is not guaranteed. [cite: 27] We are not liable for any loss of data due to technical resets. [cite: 28]",
          "Age Restriction: Users must be at least 18 years of age to access or create adult-oriented content. [cite: 29]"
        ]
      },
      {
        h: "6. GOVERNING LAW and Jurisdiction",
        p: [
          "These Terms shall be governed by the laws of the Republic of Korea. [cite: 31] Any legal proceedings shall be brought exclusively in the Seoul Central District Court of Korea. [cite: 32]"
        ]
      },
      {
        h: "7. CONTACT INFORMATION",
        p: [
          "Company: DotDotDot Co. Ltd. [cite: 34]",
          "Email: dev@dot3company.com [cite: 34]"
        ]
      }
    ]
  },
  ja: {
    title: "myDelu 免責事項および利用規約",
    last_updated: "最終更新日：2026年1月22日",
    sections: [
      { h: "1. 責任の制限", p: [ "本サービスは「現状有姿」で提供されます。故意または重過失を除き、弊社はサービス利用中に発生する予期せぬ問題や間接的損害について責任を負いません。", "賠償責任の上限は100米ドルまたは過去12ヶ月間の支払額のいずれか低い方とします。" ] },
      { h: "2. コンテンツの責任", p: [ "ユーザー責任：作成した全てのコンテンツ(テキスト、画像等)の責任は制作者本人に帰属します。第三者の権利を侵害していないか直接確認してください。", "AIの特性：AI出力の正確性、独創性、著作権適合性は保証されません。公開前にユーザー自身で必ず検閲してください。" ] },
      { h: "3. 知的財産権と収益化", p: [ "所有権：本サービスを通じて創出したコンテンツの知的財産権は原則としてユーザーに帰属します。", "利用許諾：運営、宣伝、AIモデル最適化を目的に、弊社がコンテンツを使用・複製・修正・展示できる非独占的無償ライセンスを付与するものとします。", "収益化：公式機能による営利活動は推奨されます。ただし、弊社の同意なき外部での大量再販売は禁止します。" ] },
      { h: "4. 禁止事項", p: [ "4.1 厳禁事項：児童保護、テロ、ヘイトスピーチ、ディープフェイクの悪用を含むコンテンツの作成は厳禁です。", "4.2 ユーザーの全責任：全責任はユーザーにあり、弊社は捜査機関に協力します。", "4.3 強制措置：違反時は予告なくアカウントを永久停止する権利を保有します。" ] },
      { h: "5. データとプライバシー", p: [ "サービス改善：AIモデル最適化のため、利用パターンおよび生成コンテンツを収集・分析することがあります。", "アルファテスト特性：本段階ではデータの永続性は保証されません。", "年齢制限：成人向けコンテンツは18歳以上のユーザーのみ利用可能です。" ] },
      { h: "6. 準拠法および管轄", p: [ "韓国法に基づき解釈されます。", "第一審管轄裁判所は大韓民国のソウル中央地方裁判所とします。" ] },
      { h: "7. お問い合わせ", p: [ "会社：(株)ドットドットドット (DotDotDot Co. Ltd.)", "メール：dev@dot3company.com" ] }
    ]
  },
  "zh-CN": {
    title: "myDelu 免责声明及使用条款",
    last_updated: "最后更新：2026年1月22日",
    sections: [
      { h: "1. 责任限制", p: [ "本服务按「现状」提供。除非存在故意或重大过失，否则公司不对意外问题或间接损害负责。", "赔偿限额为100美元或过去12个月内您支付的金额中的较低者。" ] },
      { h: "2. 内容责任", p: [ "用户责任：您对所创内容(文本、图像等)承担全部责任。请确保不侵犯第三方权利。", "AI特性：公司不保证AI输出的准确性、原创性或版权合规性；发布前请务必自行审核。" ] },
      { h: "3. 知识产权与收益化", p: [ "所有权：内容知识产权原则上归您所有。", "利用许可：您授予公司非独家无偿许可，用于运营、宣传及AI模型优化与改进。", "收益化：鼓励通过官方功能获取收益，但严禁未经书面同意在外部平台进行大规模转售。" ] },
      { h: "4. 禁止行为", p: [ "4.1 严禁事项：严禁创建涉及儿童保护、恐怖主义、仇恨言论或骚扰（包括未经同意的深度伪造）的内容。", "4.2 用户全责：您是唯一的创作者和发布者，所有法律后果由您承担。我们将积极配合执法机关。", "4.3 强制措施：我们保留监控并永久封禁违规账户的权利，恕不另行通知。" ] },
      { h: "5. 数据与隐私", p: [ "服务改进：我们可能收集和分析使用模式及生成内容以优化AI模型。", "Alpha测试特性：此阶段不保证数据持久性。", "年龄限制：成人内容仅限18岁以上用户访问。" ] },
      { h: "6. 准据法与管辖", p: [ "受大韩民国法律管辖。", "第一审管辖法院为韩国首尔中央地方法院。" ] },
      { h: "7. 联系方式", p: [ "公司：DotDotDot Co. Ltd.", "邮箱：dev@dot3company.com" ] }
    ]
  },
  "zh-TW": {
    title: "myDelu 免責聲明及使用條款",
    last_updated: "最後更新：2026年1月22日",
    sections: [
      { h: "1. 責任限制", p: [ "本服務按「現狀」提供。除非存在故意或重大過失，否則公司不對意外問題或間接損害負責。", "賠償限額為100美元或過去12個月內您支付的金額中的較低者。" ] },
      { h: "2. 內容責任", p: [ "用戶責任：您對所創內容(文本、圖像等)承擔全部責任。請確保不侵犯第三方權利。", "AI特性：公司不保證AI輸出的準確性、原創性或版權合規性；發布前請務必自行審核。" ] },
      { h: "3. 知識產權與收益化", p: [ "所有權：內容知識產權原則上歸您所有。", "利用許可：您授予公司非獨家無償許可，用於運營、宣傳及AI模型優化與改進。", "收益化：鼓勵通過官方功能獲取收益，但嚴禁未經書面同意在外部平台進行大規模轉售。" ] },
      { h: "4. 禁止行為", p: [ "4.1 嚴禁事項：嚴禁創建涉及兒童保護、恐怖主義、仇恨言論或騷擾（包括未經同意的深度偽造）的內容。", "4.2 用戶全責：您是唯一的創作者和發布者，所有法律後果由您承擔。我們將積極配合執法機關。", "4.3 強制措施：我們保留監控並永久封禁違規帳戶的權利，恕不另行通知。" ] },
      { h: "5. 數據與隱私", p: [ "服務改進：我們可能收集和分析使用模式及生成內容以優化AI模型。", "Alpha測試特性：此階段不保證數據持久性。", "年齡限制：成人內容僅限18歲以上用戶訪問。" ] },
      { h: "6. 準據法與管轄", p: [ "受大韓民國法律管轄。", "第一審管轄法院為韓國首爾中央地方法院。" ] },
      { h: "7. 聯繫方式", p: [ "公司：DotDotDot Co. Ltd.", "郵箱：dev@dot3company.com" ] }
    ]
  },
  es: {
    title: "Aviso legal y Términos de uso de myDelu",
    last_updated: "Última actualización: 22 de enero de 2026",
    sections: [
      { h: "1. Limitación de responsabilidad", p: [ "Proporcionado 'TAL CUAL'. Salvo dolo o negligencia grave, la responsabilidad total no superará los $100 o el monto pagado en los últimos 12 meses.", "No nos hacemos responsables de daños indirectos o inesperados." ] },
      { h: "2. Responsabilidad y IA", p: [ "Responsabilidad: Usted es responsable de todo el contenido (texto, imágenes); asegúrese de no infringir derechos de terceros.", "IA: No garantizamos exactitud o legalidad de derechos de autor; verifique todo antes de publicar." ] },
      { h: "3. Propiedad intelectual", p: [ "Propiedad: Los derechos le pertenecen.", "Licencia: Nos otorga una licencia gratuita para operar, promocionar y optimizar modelos de IA.", "Monetización: Se fomenta el uso oficial; prohibida la reventa masiva externa sin permiso." ] },
      { h: "4. Conducta prohibida", p: [ "4.1 Prohibiciones estrictas: Está estrictamente prohibido el contenido que involucre violaciones de seguridad infantil, terrorismo, discurso de odio o acoso.", "4.2 Responsabilidad exclusiva: Usted es el único creador y editor. Cualquier consecuencia legal es enteramente su responsabilidad.", "4.3 Aplicación: Nos reservamos el derecho de monitorear y prohibir permanentemente cuentas sin previo aviso." ] },
      { h: "5. Privacidad y datos", p: [ "Mejora del servicio: Podemos recopilar y analizar patrones de uso y contenido generado para optimizar nuestros modelos de IA.", "Descargo de responsabilidad de prueba alfa: La persistencia de datos no está garantizada durante esta fase.", "Restricción de edad: Los usuarios deben tener al menos 18 años para acceder a contenido para adultos." ] },
      { h: "6. Ley aplicable y jurisdicción", p: [ "Regido por las leyes de la República de Corea.", "Jurisdicción exclusiva en el Tribunal del Distrito Central de Seúl." ] },
      { h: "7. Información de contacto", p: [ "Empresa: DotDotDot Co. Ltd.", "Correo electrónico: dev@dot3company.com" ] }
    ]
  },
  fr: {
    title: "Avis de non-responsabilité et Conditions d'utilisation",
    last_updated: "Dernière mise à jour : 22 janvier 2026",
    sections: [
      { h: "1. Limite de responsabilité", p: [ "Fourni 'EN L'ÉTAT'. Sauf faute intentionnelle, la responsabilité est limitée à 100 $ ou au montant payé l'an dernier.", "Nous déclinons toute responsabilité pour les dommages indirects." ] },
      { h: "2. Responsabilité et IA", p: [ "Responsabilité : Vous êtes seul responsable du contenu créé (texte, images) ; respectez les droits des tiers.", "IA : L'exactitude et la légalité ne sont pas garanties ; vérifiez tout avant publication." ] },
      { h: "3. Propriété intellectuelle", p: [ "Propriété : Les droits vous appartiennent.", "Licence : Vous nous accordez une licence gratuite pour opérer, promouvoir et optimiser les modèles d'IA.", "Monétisation : L'utilisation officielle est encouragée ; la revente massive externe sans permission est interdite." ] },
      { h: "4. Conduite interdite", p: [ "4.1 Interdictions strictes : Le contenu impliquant des violations de la sécurité des enfants, le terrorisme, les discours de haine ou le harcèlement est strictement interdit.", "4.2 Responsabilité exclusive : Vous êtes le seul créateur et éditeur. Toutes les conséquences juridiques sont entièrement votre responsabilité.", "4.3 Application : Nous nous réservons le droit de surveiller et de bannir définitivement les comptes sans préavis." ] },
      { h: "5. Confidentialité et données", p: [ "Amélioration du service : Nous pouvons collecter et analyser les modèles d'utilisation et le contenu généré pour optimiser nos modèles d'IA.", "Avertissement de test alpha : La persistance des données n'est pas garantie pendant cette phase.", "Restriction d'âge : Les utilisateurs doivent avoir au moins 18 ans pour accéder au contenu pour adultes." ] },
      { h: "6. Loi et juridiction", p: [ "Loi de la République de Corée.", "Litiges portés exclusivement devant le tribunal de district central de Séoul." ] },
      { h: "7. Coordonnées", p: [ "Société : DotDotDot Co. Ltd.", "Email : dev@dot3company.com" ] }
    ]
  },
  vi: {
    title: "Miễn trừ trách nhiệm và Điều khoản sử dụng",
    last_updated: "Cập nhật lần cuối: 22 tháng 1, 2026",
    sections: [
      { h: "1. Giới hạn trách nhiệm", p: [ "Dịch vụ cung cấp 'nguyên trạng'. Trừ khi do lỗi cố ý, trách nhiệm không quá 100 USD hoặc số tiền đã thanh toán trong 12 tháng qua.", "Chúng tôi không chịu trách nhiệm cho thiệt hại gián tiếp." ] },
      { h: "2. Trách nhiệm người dùng & IA", p: [ "Bạn chịu trách nhiệm về nội dung (văn bản, hình ảnh); không vi phạm quyền bên thứ ba.", "IA không bảo đảm chính xác; hãy tự kiểm tra trước khi đăng." ] },
      { h: "3. Sở hữu trí tuệ", p: [ "Quyền sở hữu: Quyền sở hữu trí tuệ thuộc về bạn.", "Giấy phép: Bạn cấp cho chúng tôi giấy phép miễn phí để vận hành, quảng bá và tối ưu hóa mô hình AI.", "Kiếm tiền: Khuyến khích sử dụng tính năng chính thức; cấm bán lại hàng loạt bên ngoài mà không có sự cho phép." ] },
      { h: "4. Hành vi bị cấm", p: [ "4.1 Cấm nghiêm ngặt: Nội dung liên quan đến vi phạm an toàn trẻ em, khủng bố, phát ngôn thù địch hoặc quấy rối bị nghiêm cấm.", "4.2 Trách nhiệm duy nhất: Bạn là người sáng tạo và xuất bản duy nhất. Mọi hậu quả pháp lý hoàn toàn thuộc trách nhiệm của bạn.", "4.3 Thực thi: Chúng tôi có quyền giám sát và cấm vĩnh viễn tài khoản mà không cần thông báo trước." ] },
      { h: "5. Quyền riêng tư và dữ liệu", p: [ "Cải thiện dịch vụ: Chúng tôi có thể thu thập và phân tích các mẫu sử dụng và nội dung được tạo để tối ưu hóa mô hình AI.", "Tuyên bố từ chối trách nhiệm kiểm tra Alpha: Tính bền vững của dữ liệu không được đảm bảo trong giai đoạn này.", "Hạn chế độ tuổi: Người dùng phải từ 18 tuổi trở lên để truy cập nội dung dành cho người lớn." ] },
      { h: "6. Luật áp dụng", p: [ "Luật Hàn Quốc.", "Tranh chấp giải quyết tại Tòa án Trung tâm Seoul." ] },
      { h: "7. Thông tin liên hệ", p: [ "Công ty: DotDotDot Co. Ltd.", "Email: dev@dot3company.com" ] }
    ]
  },
  th: {
    title: "ข้อสงวนสิทธิ์และเงื่อนไขการใช้งาน",
    last_updated: "อัปเดตล่าสุด: 22 มกราคม 2026",
    sections: [
      { h: "1. การจำกัดความรับผิดชอบ", p: [ "ให้บริการ 'ตามสภาพที่เป็นอยู่' ความรับผิดสูงสุดไม่เกิน 100 ดอลลาร์สหรัฐ ยกเว้นกรณีประมาทเลินเล่ออย่างร้ายแรง", "บริษัทจะไม่รับผิดชอบต่อความเสียหายทางอ้อม" ] },
      { h: "2. ความรับผิดชอบต่อเนื้อหาและ AI", p: [ "คุณรับผิดชอบเนื้อหาทั้งหมด (ข้อความ, ภาพ); อย่าละเมิดสิทธิผู้อื่น", "AI ไม่รับประกันความถูกต้อง; โปรดตรวจสอบก่อนเผยแพร่" ] },
      { h: "3. ทรัพย์สินทางปัญญา", p: [ "กรรมสิทธิ์: สิทธิ์ในทรัพย์สินทางปัญญาเป็นของคุณ", "ใบอนุญาต: คุณมอบใบอนุญาตฟรีให้เราดำเนินการ ส่งเสริม และเพิ่มประสิทธิภาพโมเดล AI", "การสร้างรายได้: สนับสนุนการใช้คุณสมบัติอย่างเป็นทางการ; ห้ามขายต่อจำนวนมากภายนอกโดยไม่ได้รับอนุญาต" ] },
      { h: "4. พฤติกรรมต้องห้าม", p: [ "4.1 ข้อห้ามเคร่งครัด: เนื้อหาที่เกี่ยวข้องกับการละเมิดความปลอดภัยของเด็ก การก่อการร้าย คำพูดแสดงความเกลียดชัง หรือการล่วงละเมิดเป็นสิ่งต้องห้ามอย่างเคร่งครัด", "4.2 ความรับผิดชอบแต่เพียงผู้เดียว: คุณเป็นผู้สร้างและผู้จัดพิมพ์แต่เพียงผู้เดียว ผลทางกฎหมายทั้งหมดเป็นความรับผิดชอบของคุณทั้งหมด", "4.3 การบังคับใช้: เราขอสงวนสิทธิ์ในการตรวจสอบและแบนบัญชีอย่างถาวรโดยไม่ต้องแจ้งให้ทราบล่วงหน้า" ] },
      { h: "5. ความเป็นส่วนตัวและข้อมูล", p: [ "การปรับปรุงบริการ: เราอาจรวบรวมและวิเคราะห์รูปแบบการใช้งานและเนื้อหาที่สร้างขึ้นเพื่อเพิ่มประสิทธิภาพโมเดล AI ของเรา", "ข้อจำกัดความรับผิดชอบในการทดสอบอัลฟ่า: ความคงอยู่ของข้อมูลไม่ได้รับประกันในระยะนี้", "การจำกัดอายุ: ผู้ใช้ต้องมีอายุอย่างน้อย 18 ปีเพื่อเข้าถึงเนื้อหาสำหรับผู้ใหญ่" ] },
      { h: "6. กฎหมายและเขตอำนาจศาล", p: [ "ภายใต้กฎหมายเกาหลีใต้", "ข้อพิพาทจะถูกตัดสินที่ศาลแขวงกลางกรุงโซล" ] },
      { h: "7. ข้อมูลติดต่อ", p: [ "บริษัท: DotDotDot Co. Ltd.", "อีเมล: dev@dot3company.com" ] }
    ]
  },
  id: {
    title: "Penafian dan Ketentuan Penggunaan",
    last_updated: "Pembaruan Terakhir: 22 Januari 2026",
    sections: [
      { h: "1. Batasan Tanggung Jawab", p: [ "Disediakan 'APA ADANYA'. Kecuali dolo, tanggung jawab total maksimal $100.", "Kami tidak bertanggung jawab atas kerugian tidak langsung." ] },
      { h: "2. Tanggung Jawab Pengguna & AI", p: [ "Anda bertanggung jawab atas konten (teks, gambar); jangan langgar hak orang lain.", "AI tidak dijamin akurat; periksa sebelum publikasi." ] },
      { h: "3. Kekayaan Intelektual", p: [ "Kepemilikan: Hak kekayaan intelektual adalah milik Anda.", "Lisensi: Anda memberikan lisensi gratis kepada kami untuk mengoperasikan, mempromosikan, dan mengoptimalkan model AI.", "Monetisasi: Penggunaan fitur resmi didorong; dilarang menjual kembali secara massal di luar tanpa izin." ] },
      { h: "4. Perilaku Terlarang", p: [ "4.1 Larangan Ketat: Konten yang melibatkan pelanggaran keselamatan anak, terorisme, ujaran kebencian, atau pelecehan dilarang keras.", "4.2 Tanggung Jawab Tunggal: Anda adalah satu-satunya pencipta dan penerbit. Semua konsekuensi hukum sepenuhnya menjadi tanggung jawab Anda.", "4.3 Penegakan: Kami berhak memantau dan melarang akun secara permanen tanpa pemberitahuan." ] },
      { h: "5. Privasi dan Data", p: [ "Peningkatan Layanan: Kami dapat mengumpulkan dan menganalisis pola penggunaan dan konten yang dihasilkan untuk mengoptimalkan model AI kami.", "Penafian Uji Alfa: Persistensi data tidak dijamin selama fase ini.", "Pembatasan Usia: Pengguna harus berusia minimal 18 tahun untuk mengakses konten dewasa." ] },
      { h: "6. Hukum dan Yurisdiksi", p: [ "Tunduk pada hukum Republik Korea.", "Sengketa diselesaikan di Pengadilan Distrik Pusat Seoul." ] },
      { h: "7. Informasi Kontak", p: [ "Perusahaan: DotDotDot Co. Ltd.", "Email: dev@dot3company.com" ] }
    ]
  },
  de: {
    title: "myDelu Haftungsausschluss und Bedingungen",
    last_updated: "Zuletzt aktualisiert: 22. Januar 2026",
    sections: [
      { h: "1. Haftungsbeschränkung", p: [ "Bereitstellung 'WIE BESEHEN'. Sofern nicht vorsätzlich, ist die Haftung auf 100 $ begrenzt.", "Keine Haftung für unvorhergesehene indirekte Schäden." ] },
      { h: "2. Nutzerverantwortung & KI", p: [ "Sie tragen die Verantwortung für alle Inhalte (Text, Bild); keine Rechte Dritter verletzen.", "KI-Ergebnisse sind nicht garantiert; Prüfung vor Veröffentlichung erforderlich." ] },
      { h: "3. Geistiges Eigentum", p: [ "Eigentum: Geistige Eigentumsrechte gehören Ihnen.", "Lizenz: Sie gewähren uns eine kostenlose Lizenz zur Nutzung, Förderung und Optimierung von KI-Modellen.", "Monetarisierung: Offizielle Funktionen werden gefördert; Massenweiterverkauf ohne Genehmigung ist verboten." ] },
      { h: "4. Verbotenes Verhalten", p: [ "4.1 Strenge Verbote: Inhalte, die Verletzungen der Kindersicherheit, Terrorismus, Hassrede oder Belästigung beinhalten, sind strengstens verboten.", "4.2 Alleinige Verantwortung: Sie sind der alleinige Schöpfer und Herausgeber. Alle rechtlichen Konsequenzen liegen vollständig in Ihrer Verantwortung.", "4.3 Durchsetzung: Wir behalten uns das Recht vor, Konten ohne Vorankündigung zu überwachen und dauerhaft zu sperren." ] },
      { h: "5. Datenschutz und Daten", p: [ "Serviceverbesserung: Wir können Nutzungsmuster und generierte Inhalte sammeln und analysieren, um unsere KI-Modelle zu optimieren.", "Alpha-Test-Haftungsausschluss: Datenpersistenz ist in dieser Phase nicht garantiert.", "Altersbeschränkung: Benutzer müssen mindestens 18 Jahre alt sein, um auf Inhalte für Erwachsene zuzugreifen." ] },
      { h: "6. Recht & Gerichtsstand", p: [ "Es gilt das Recht der Republik Korea.", "Gerichtsstand ist das Zentrale Bezirksgericht Seoul." ] },
      { h: "7. Kontaktinformationen", p: [ "Unternehmen: DotDotDot Co. Ltd.", "E-Mail: dev@dot3company.com" ] }
    ]
  }
};

import { CountryCode } from '@/lib/countryConfig';

const COUNTRY_TO_DISCLAIMER_LANG: Partial<Record<CountryCode, DisclaimerLanguage>> = {
  'kr': 'ko',
  'us': 'en',
  'jp': 'ja',
  'cn': 'zh-CN',
  'es': 'es',
  'ph': 'en',
  'th': 'th',
  'in': 'en',
  'ru': 'en',
  'pt': 'en'
};

export function getDisclaimerContent(countryCode: CountryCode): DisclaimerContent {
  const lang = COUNTRY_TO_DISCLAIMER_LANG[countryCode] || 'en';
  return DISCLAIMER_TERMS[lang] || DISCLAIMER_TERMS['en'];
}

export function getAnonymizationContent(countryCode: CountryCode): AnonymizationContent {
  const lang = COUNTRY_TO_DISCLAIMER_LANG[countryCode] || 'en';
  return ANONYMIZATION_CONTENT[lang] || ANONYMIZATION_CONTENT['en'];
}
