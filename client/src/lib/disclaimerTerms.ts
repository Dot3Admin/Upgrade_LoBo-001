export type DisclaimerSection = {
  h: string;
  p: string;
};

export type DisclaimerContent = {
  title: string;
  last_updated: string;
  sections: DisclaimerSection[];
};

export type DisclaimerLanguage = 'ko' | 'en' | 'ja' | 'zh-CN' | 'zh-TW' | 'es' | 'fr' | 'vi' | 'th' | 'id';

export const DISCLAIMER_TERMS: Record<DisclaimerLanguage, DisclaimerContent> = {
  ko: {
    title: "myDelu 면책 조항 및 이용 약관",
    last_updated: "최종 업데이트: 2026년 1월 22일",
    sections: [
      { h: "1. 책임의 한계", p: "본 서비스는 '있는 그대로' 제공됩니다. (주)닷닷닷은 서비스 이용 중 발생하는 예상치 못한 문제에 대해 책임을 지지 않으며, 총 배상 책임은 미화 100달러($100) 또는 지난 12개월간 귀하가 지불한 금액을 초과하지 않습니다." },
      { h: "2. 창작물에 대한 책임", p: "귀하가 생성한 모든 콘텐츠에 대한 책임은 전적으로 귀하에게 있습니다. 콘텐츠가 제3자의 권리를 침해하지 않는지 확인해 주세요. AI 결과물의 정확성이나 독창성을 당사가 보장하지 않으므로 공개 전 직접 검토가 필요합니다." },
      { h: "3. 지식재산권 및 수익화", p: "콘텐츠의 주인은 원칙적으로 귀하입니다. myDelu가 제공하는 공식 기능(후원, 유료 연재 등)을 통한 영리 활동은 언제든 환영합니다. 단, 당사의 사전 동의 없이 콘텐츠를 외부 플랫폼에 무단 전제하거나 상업적으로 재판매하는 행위는 금지됩니다." },
      { h: "4. 금지 행위 및 위반 조치", p: "아동 보호 위반, 폭력/테러 조장, 혐오 표현, 괴롭힘 및 딥페이크 악용은 엄격히 금지됩니다. 위반 시 사전 통지 없이 계정이 정지될 수 있으며, 당사는 수사 기관에 적극 협조할 것입니다." },
      { h: "5. 기타", p: "알파 테스트 특성상 데이터 보존은 보장되지 않습니다. 성인 콘텐츠(19+)는 만 18세 이상만 이용 가능합니다. 본 약관은 대한민국 법률에 따릅니다." }
    ]
  },
  en: {
    title: "myDelu Disclaimer and Terms of Use",
    last_updated: "Last Updated: January 22, 2026",
    sections: [
      { h: "1. Limitation of Liability", p: "This platform is provided 'AS IS'. DotDotDot Co. Ltd. disclaims all warranties. Total liability shall not exceed $100 or the amount paid to us in the past 12 months." },
      { h: "2. User Responsibility", p: "You retain full responsibility for any content you create. You warrant that your content does not infringe on third-party rights. Review all AI output before use." },
      { h: "3. Intellectual Property & Monetization", p: "You own the content you create. Monetization through official myDelu features (donations, paid series) is welcomed and encouraged. However, unauthorized external resale or distribution without our consent is prohibited." },
      { h: "4. Prohibited Conduct", p: "Zero tolerance for content involving child safety violations, terrorism, hate speech, or harassment (including deepfakes). Violators may be banned without notice and reported to law enforcement." },
      { h: "5. Privacy & Law", p: "Data persistence is not guaranteed during Alpha Test. Users must be 18+ for adult content. Governing law: Republic of Korea." }
    ]
  },
  ja: {
    title: "myDelu 免責事項および利用規約",
    last_updated: "最終更新日：2026年1月22日",
    sections: [
      { h: "1. 免責事項", p: "本サービスは「現状有姿」で提供されます。弊社は予期せぬ問題について責任を負わず、賠償責任の総額は100米ドルまたは過去12ヶ月間の支払額を超えないものとします。" },
      { h: "2. コンテンツの責任", p: "作成したコンテンツの責任は全てユーザーに帰属します。第三者の権利を侵害していないか確認してください。AI出力の正確性や独創性は保証されません。" },
      { h: "3. 知的財産権と収益化", p: "作成したコンテンツの所有権は原則としてユーザーにあります。myDelu公式機能（投げ銭、有料連載など）を通じた営利活動は歓迎します。ただし、弊社の承諾なく外部で再販売する行為は禁止します。" },
      { h: "4. 禁止事項と措置", p: "児童ポルノ、暴力、ヘイトスピーチ、ディープフェイクの悪用は厳禁です。違反時は予告なくアカウントを停止し、捜査機関に協力する場合があります。" },
      { h: "5. その他", p: "アルファテスト中につきデータの保存は保証されません。19+コンテンツは18歳以上のみ利用可能です。準拠法は韓国法とします。" }
    ]
  },
  "zh-CN": {
    title: "myDelu 免责声明及使用条款",
    last_updated: "最后更新：2026年1月22日",
    sections: [
      { h: "1. 责任限制", p: "本服务按'现状'提供。对于意外问题，本公司不承担法律允许范围外的责任，总赔偿额不超过100美元或过去12个月内您支付的金额。" },
      { h: "2. 用户内容责任", p: "您对所创内容承担全部责任。请确保不侵犯第三方权利。本公司不保证AI生成内容的准确性，公开前请务必自行审核。" },
      { h: "3. 知识产权与收益化", p: "内容所有权原则上归您所有。欢迎通过myDelu官方功能（赞赏、付费连载等）获取收益。但未经许可，严禁在外部平台擅自转载或商业转售。" },
      { h: "4. 禁止行为及处理", p: "严禁涉及儿童保护、恐怖暴力、仇恨言论及恶意伪造（Deepfake）。违者将被封号，本公司将配合执法部门调查。" },
      { h: "5. 其他事项", p: "Alpha测试期间不保证数据永久保存。19+内容仅限18岁以上用户。本条款受大韩民国法律管辖。" }
    ]
  },
  "zh-TW": {
    title: "myDelu 免責聲明及使用條款",
    last_updated: "最後更新：2026年1月22日",
    sections: [
      { h: "1. 責任限制", p: "本服務按'現狀'提供。對於意外問題，本公司不承擔法律允許範圍外的責任，總賠償額不超過100美元或過去12個月內您支付的金額。" },
      { h: "2. 用戶內容責任", p: "您對所創內容承擔全部責任。請確保不侵犯第三方權利。本公司不保證AI生成內容的正確性，公開前請務必自行審核。" },
      { h: "3. 知識產權與收益化", p: "內容所有權原則上歸您所有。歡迎透過myDelu官方功能（贊助、付費連載等）獲取收益。但未經許可，嚴禁在外部平台擅自轉載或商業轉售。" },
      { h: "4. 禁止行為及處理", p: "嚴禁涉及兒童保護、恐怖暴力、仇恨言論及惡意偽造（Deepfake）。違者將被封號，本公司將配合執法部門調查。" },
      { h: "5. 其他事項", p: "Alpha測試期間不保證數據永久保存。19+內容僅限18歲以上用戶。本條款受大韓民國法律管轄。" }
    ]
  },
  es: {
    title: "Aviso legal y Términos de uso de myDelu",
    last_updated: "Última actualización: 22 de enero de 2026",
    sections: [
      { h: "1. Limitación de responsabilidad", p: "Este servicio se proporciona 'TAL CUAL'. DotDotDot Co. Ltd. no se hace responsable de problemas inesperados. La responsabilidad total no superará los $100 o el monto pagado en los últimos 12 meses." },
      { h: "2. Responsabilidad del usuario", p: "Usted es el único responsable del contenido que cree. Asegúrese de no infringir derechos de terceros. Revise el contenido de la IA antes de publicarlo." },
      { h: "3. Propiedad intelectual y monetización", p: "Usted es el dueño de su contenido. La monetización a través de funciones oficiales de myDelu es bienvenida. Se prohíbe la reventa o distribución externa sin nuestro consentimiento." },
      { h: "4. Conducta prohibida", p: "Prohibido contenido que viole la seguridad infantil, promueva violencia, odio o acoso. Los infractores serán bloqueados y reportados a las autoridades." },
      { h: "5. Otros", p: "No se garantiza la persistencia de datos en la fase Alpha. Contenido 19+ solo para mayores de 18 años. Sujeto a las leyes de la República de Corea." }
    ]
  },
  fr: {
    title: "Avis de non-responsabilité et Conditions d'utilisation myDelu",
    last_updated: "Dernière mise à jour : 22 janvier 2026",
    sections: [
      { h: "1. Limite de responsabilité", p: "Ce service est fourni 'EN L'ÉTAT'. DotDotDot Co. Ltd. décline toute responsabilité en cas de problème imprévu. La responsabilité totale est limitée à 100 $ ou au montant payé l'année passée." },
      { h: "2. Responsabilité de l'utilisateur", p: "Vous êtes responsable du contenu créé. Veillez à respecter les droits des tiers. Vérifiez les résultats de l'IA avant toute publication." },
      { h: "3. Propriété intellectuelle et monétisation", p: "Vous êtes propriétaire de votre contenu. La monétisation via les outils officiels myDelu est encouragée. La revente externe non autorisée est interdite." },
      { h: "4. Comportements interdits", p: "Tolérance zéro pour les contenus haineux, violents ou nuisibles aux mineurs. En cas de violation, le compte sera suspendu et signalé aux autorités." },
      { h: "5. Divers", p: "Persistance des données non garantie en phase Alpha. Contenu 19+ réservé aux 18 ans et plus. Loi applicable : République de Corée." }
    ]
  },
  vi: {
    title: "Miễn trừ trách nhiệm và Điều khoản sử dụng myDelu",
    last_updated: "Cập nhật lần cuối: 22 tháng 1, 2026",
    sections: [
      { h: "1. Giới hạn trách nhiệm", p: "Dịch vụ được cung cấp 'nguyên trạng'. Chúng tôi không chịu trách nhiệm cho các vấn đề phát sinh ngoài ý muốn. Trách nhiệm tối đa không quá 100 USD hoặc số tiền bạn đã thanh toán trong 12 tháng qua." },
      { h: "2. Trách nhiệm người dùng", p: "Bạn chịu hoàn toàn trách nhiệm về nội dung mình tạo ra. Hãy đảm bảo không vi phạm quyền của bên thứ ba. Kiểm tra kỹ kết quả từ AI trước khi công khai." },
      { h: "3. Sở hữu trí tuệ và Kiếm tiền", p: "Bạn là chủ sở hữu nội dung. Chúng tôi khuyến khích kiếm tiền qua các tính năng chính thức của myDelu. Nghiêm cấm bán lại hoặc đăng tải trái phép trên các nền tảng khác." },
      { h: "4. Hành vi bị cấm", p: "Nghiêm cấm nội dung bạo lực, thù ghét, xâm hại trẻ em hoặc Deepfake. Vi phạm sẽ bị khóa tài khoản và báo cáo với cơ quan chức năng." },
      { h: "5. Khác", p: "Không bảo đảm lưu trữ dữ liệu trong giai đoạn Alpha. Nội dung 19+ chỉ dành cho người trên 18 tuổi. Áp dụng luật pháp Hàn Quốc." }
    ]
  },
  th: {
    title: "ข้อสงวนสิทธิ์และเงื่อนไขการใช้งาน myDelu",
    last_updated: "อัปเดตล่าสุด: 22 มกราคม 2026",
    sections: [
      { h: "1. การจำกัดความรับผิดชอบ", p: "บริการนี้จัดหาให้ 'ตามสภาพที่เป็นอยู่' บริษัทจะไม่รับผิดชอบต่อปัญหาที่ไม่ได้คาดการณ์ไว้ ความรับผิดชอบสูงสุดไม่เกิน 100 ดอลลาร์สหรัฐ หรือตามจำนวนเงินที่คุณชำระในช่วง 12 เดือนที่ผ่านมา" },
      { h: "2. ความรับผิดชอบของผู้ใช้", p: "คุณเป็นผู้รับผิดชอบต่อเนื้อหาที่สร้างขึ้นทั้งหมด โปรดตรวจสอบว่าไม่ละเมิดสิทธิของบุคคลที่สาม และควรตรวจสอบเนื้อหาจาก AI ก่อนเผยแพร่ทุกครั้ง" },
      { h: "3. ทรัพย์สินทางปัญญาและการสร้างรายได้", p: "คุณเป็นเจ้าของเนื้อหาที่สร้างขึ้น เราสนับสนุนการสร้างรายได้ผ่านฟีเจอร์ทางการของ myDelu แต่ห้ามนำไปขายต่อหรือเผยแพร่ภายนอกโดยไม่ได้รับอนุญาต" },
      { h: "4. พฤติกรรมที่ต้องห้าม", p: "ห้ามเนื้อหาที่เกี่ยวข้องกับการคุกคามเด็ก ความรุนแรง หรือการใช้ Deepfake ในทางที่ผิด หากฝ่าฝืนจะถูกระงับบัญชีและแจ้งเจ้าหน้าที่ที่เกี่ยวข้อง" },
      { h: "5. อื่นๆ", p: "ในช่วงการทดสอบ Alpha ไม่รับประกันการคงอยู่ของข้อมูล เนื้อหาสำหรับผู้ใหญ่ (19+) สำหรับผู้ที่มีอายุ 18 ปีขึ้นไปเท่านั้น ภายใต้กฎหมายของสาธารณรัฐเกาหลี" }
    ]
  },
  id: {
    title: "Penafian dan Ketentuan Penggunaan myDelu",
    last_updated: "Pembaruan Terakhir: 22 Januari 2026",
    sections: [
      { h: "1. Batasan Tanggung Jawab", p: "Layanan ini disediakan 'APA ADANYA'. Kami tidak bertanggung jawab atas masalah yang tidak terduga. Tanggung jawab total tidak akan melebihi $100 atau jumlah yang Anda bayarkan dalam 12 bulan terakhir." },
      { h: "2. Tanggung Jawab Pengguna", p: "Anda bertanggung jawab penuh atas konten yang Anda buat. Pastikan tidak melanggar hak pihak ketiga. Tinjau hasil AI sebelum dipublikasikan." },
      { h: "3. Hak Kekayaan Intelektual & Monetisasi", p: "Anda adalah pemilik konten Anda. Monetisasi melalui fitur resmi myDelu sangat disambut. Penjualan kembali di platform eksternal tanpa izin dilarang." },
      { h: "4. Larangan dan Tindakan", p: "Dilarang keras konten kekerasan, kebencian, eksploitasi anak, atau penyalahgunaan Deepfake. Pelanggar akan diblokir dan dilaporkan ke pihak berwajib." },
      { h: "5. Lain-lain", p: "Data tidak dijamin tersimpan selama fase Alpha Test. Konten 19+ hanya untuk usia 18 ke atas. Tunduk pada hukum Republik Korea." }
    ]
  }
};

export function getDisclaimerLanguage(countryCode: string): DisclaimerLanguage {
  const languageMap: Record<string, DisclaimerLanguage> = {
    'kr': 'ko',
    'ko': 'ko',
    'us': 'en',
    'en': 'en',
    'gb': 'en',
    'jp': 'ja',
    'ja': 'ja',
    'cn': 'zh-CN',
    'zh': 'zh-CN',
    'tw': 'zh-TW',
    'hk': 'zh-TW',
    'es': 'es',
    'mx': 'es',
    'ar': 'es',
    'fr': 'fr',
    'ca': 'fr',
    'vn': 'vi',
    'vi': 'vi',
    'th': 'th',
    'id': 'id',
    'ph': 'en',
    'pt': 'en',
    'br': 'en',
    'ru': 'en',
    'in': 'en',
    'hi': 'en',
  };
  return languageMap[countryCode.toLowerCase()] || 'en';
}

export function getDisclaimerContent(countryCode: string): DisclaimerContent {
  const lang = getDisclaimerLanguage(countryCode);
  return DISCLAIMER_TERMS[lang];
}
