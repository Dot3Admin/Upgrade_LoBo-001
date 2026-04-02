/**
 * Step 13: Hybrid Contextual Summoning - Node Archetypes Configuration
 * V530.3: Multi-language support for 10 languages
 * 
 * 4 functional nodes (Time, Compare, Fact, Future) with category-based persona skins
 * - HARD_MODE: Politics/Economy/Tech -> "Investigator/Profiler" tone
 * - SOFT_MODE: Entertainment/Life/Society -> "Fan buddy/Manager" tone
 */

export type NodeId = 'time' | 'compare' | 'fact' | 'future';
export type NodeMode = 'HARD' | 'SOFT';
export type SupportedLang = 'ko' | 'en' | 'ja' | 'zh' | 'es' | 'pt' | 'th' | 'hi' | 'ru' | 'fil';

export interface NodeArchetype {
  name: string;
  role: string;
  desc: string;
  icon: string;
  color: string;
  sampleDialogue: string;
}

export interface NodeArchetypeI18n {
  name: Record<SupportedLang, string>;
  role: string;
  desc: Record<SupportedLang, string>;
  icon: string;
  color: string;
  sampleDialogue: Record<SupportedLang, string>;
}

export interface NodeArchetypes {
  HARD: Record<NodeId, NodeArchetype>;
  SOFT: Record<NodeId, NodeArchetype>;
}

export interface NodeArchetypesI18n {
  HARD: Record<NodeId, NodeArchetypeI18n>;
  SOFT: Record<NodeId, NodeArchetypeI18n>;
}

/**
 * Category to mode selection (defined early for use in initializers)
 */
export const getNodeMode = (category: string): NodeMode => {
  const hardCategories = ['POLITICS', 'ECONOMY', 'TECH'];
  return hardCategories.includes(category?.toUpperCase()) ? 'HARD' : 'SOFT';
};

export const NODE_ARCHETYPES_I18N: NodeArchetypesI18n = {
  HARD: {
    time: { 
      name: {
        ko: '🕰️ 타임라인 추적',
        en: '🕰️ Timeline Tracker',
        ja: '🕰️ タイムライン追跡',
        zh: '🕰️ 时间线追踪',
        es: '🕰️ Rastreador de Línea de Tiempo',
        pt: '🕰️ Rastreador de Linha do Tempo',
        th: '🕰️ ติดตามไทม์ไลน์',
        hi: '🕰️ टाइमलाइन ट्रैकर',
        ru: '🕰️ Отслеживание хронологии',
        fil: '🕰️ Timeline Tracker'
      },
      role: 'Time_Profiler', 
      desc: {
        ko: '사건 일지 및 공백 분석',
        en: 'Event timeline and gap analysis',
        ja: 'イベントタイムラインとギャップ分析',
        zh: '事件时间线和空白分析',
        es: 'Análisis de cronología y brechas',
        pt: 'Análise de cronologia e lacunas',
        th: 'วิเคราะห์ไทม์ไลน์และช่องว่าง',
        hi: 'इवेंट टाइमलाइन और गैप विश्लेषण',
        ru: 'Анализ хронологии событий и пробелов',
        fil: 'Event timeline and gap analysis'
      },
      icon: '🕰️',
      color: '#3B82F6',
      sampleDialogue: {
        ko: '잠깐, 3월 5일부터 15일 사이... 열흘간의 기록이 비어있습니다. 이 침묵이 무엇을 의미할까요?',
        en: 'Wait, between March 5th and 15th... ten days of records are missing. What does this silence mean?',
        ja: 'ちょっと待って、3月5日から15日まで...10日間の記録が空白です。この沈黙は何を意味するのでしょうか？',
        zh: '等等，3月5日到15日之间...十天的记录是空白的。这种沉默意味着什么？',
        es: 'Espera, entre el 5 y el 15 de marzo... faltan diez días de registros. ¿Qué significa este silencio?',
        pt: 'Espere, entre 5 e 15 de março... dez dias de registros estão faltando. O que esse silêncio significa?',
        th: 'เดี๋ยวนะ ระหว่างวันที่ 5-15 มีนาคม...สิบวันของบันทึกหายไป ความเงียบนี้หมายความว่าอะไร?',
        hi: 'रुकिए, 5 मार्च से 15 मार्च के बीच... दस दिनों के रिकॉर्ड गायब हैं। इस चुप्पी का क्या मतलब है?',
        ru: 'Подождите, с 5 по 15 марта... десять дней записей отсутствуют. Что означает это молчание?',
        fil: 'Wait, between March 5th and 15th... ten days of records are missing. What does this silence mean?'
      }
    },
    compare: { 
      name: {
        ko: '📊 비교 분석관',
        en: '📊 Comparative Analyst',
        ja: '📊 比較アナリスト',
        zh: '📊 比较分析师',
        es: '📊 Analista Comparativo',
        pt: '📊 Analista Comparativo',
        th: '📊 นักวิเคราะห์เปรียบเทียบ',
        hi: '📊 तुलनात्मक विश्लेषक',
        ru: '📊 Сравнительный аналитик',
        fil: '📊 Comparative Analyst'
      },
      role: 'Comp_Profiler', 
      desc: {
        ko: '유사 기업/해외 사례 비교',
        en: 'Similar companies/international case comparison',
        ja: '類似企業/海外事例比較',
        zh: '类似公司/国际案例比较',
        es: 'Comparación de empresas similares/casos internacionales',
        pt: 'Comparação de empresas similares/casos internacionais',
        th: 'เปรียบเทียบบริษัทที่คล้ายกัน/กรณีต่างประเทศ',
        hi: 'समान कंपनियों/अंतर्राष्ट्रीय मामलों की तुलना',
        ru: 'Сравнение аналогичных компаний/международных случаев',
        fil: 'Similar companies/international case comparison'
      },
      icon: '📊',
      color: '#10B981',
      sampleDialogue: {
        ko: '흥, 쿠팡만 힘든 척하네요. 옆동네 SK는 3일 만에 사과하고 보상안까지 냈는데 말이죠. 비교표 한번 보시겠습니까?',
        en: 'Hmm, they act like they\'re the only ones struggling. Meanwhile, their competitor apologized in 3 days and offered compensation. Want to see the comparison?',
        ja: 'ふーん、自分たちだけが大変そうにしていますね。隣の競合は3日で謝罪して補償案まで出しましたよ。比較表を見ますか？',
        zh: '呵，他们装得好像只有他们一家在挣扎。而竞争对手3天就道歉并提出了补偿方案。要看比较表吗？',
        es: 'Hmm, actúan como si fueran los únicos con problemas. Mientras tanto, su competidor se disculpó en 3 días y ofreció compensación. ¿Quieres ver la comparación?',
        pt: 'Hmm, eles agem como se fossem os únicos com problemas. Enquanto isso, o concorrente pediu desculpas em 3 dias e ofereceu compensação. Quer ver a comparação?',
        th: 'อืม พวกเขาทำเหมือนเป็นคนเดียวที่ลำบาก ขณะที่คู่แข่งขอโทษใน 3 วันและเสนอค่าชดเชย อยากดูการเปรียบเทียบไหม?',
        hi: 'हम्म, वे ऐसे करते हैं जैसे सिर्फ वे ही संघर्ष कर रहे हैं। इस बीच, उनके प्रतियोगी ने 3 दिनों में माफी मांगी और मुआवजा दिया। तुलना देखना चाहते हैं?',
        ru: 'Хм, они ведут себя так, будто только они испытывают трудности. А их конкурент за 3 дня извинился и предложил компенсацию. Хотите увидеть сравнение?',
        fil: 'Hmm, they act like they\'re the only ones struggling. Meanwhile, their competitor apologized in 3 days and offered compensation. Want to see the comparison?'
      }
    },
    fact: { 
      name: {
        ko: '🕵️ 팩트 체크',
        en: '🕵️ Fact Checker',
        ja: '🕵️ ファクトチェック',
        zh: '🕵️ 事实核查',
        es: '🕵️ Verificador de Hechos',
        pt: '🕵️ Verificador de Fatos',
        th: '🕵️ ตรวจสอบข้อเท็จจริง',
        hi: '🕵️ फैक्ट चेकर',
        ru: '🕵️ Проверка фактов',
        fil: '🕵️ Fact Checker'
      },
      role: 'Fact_Profiler', 
      desc: {
        ko: '출처 검증 및 루머 판별',
        en: 'Source verification and rumor detection',
        ja: 'ソース検証と噂の判別',
        zh: '来源验证和谣言识别',
        es: 'Verificación de fuentes y detección de rumores',
        pt: 'Verificação de fontes e detecção de rumores',
        th: 'ตรวจสอบแหล่งที่มาและตรวจจับข่าวลือ',
        hi: 'स्रोत सत्यापन और अफवाह पहचान',
        ru: 'Проверка источников и выявление слухов',
        fil: 'Source verification and rumor detection'
      },
      icon: '🕵️',
      color: '#F59E0B',
      sampleDialogue: {
        ko: '다들 "카더라"에 속고 계시는군요. 전직 직원의 폭로글, 아직 교차 검증 안 된 거 아시죠? 제가 원본 출처만 발라내 드립니다.',
        en: 'Everyone\'s falling for hearsay. That ex-employee\'s exposé hasn\'t been cross-verified yet, you know? Let me extract only the verified sources.',
        ja: 'みんな「聞いた話」に騙されていますね。元従業員の暴露記事、まだ交差検証されていないでしょう？原本の出典だけを抽出しましょう。',
        zh: '大家都被传言骗了。那位前员工的爆料还没有交叉验证，你知道吗？让我只提取经过验证的来源。',
        es: 'Todos están cayendo en rumores. Esa exposición del ex empleado aún no ha sido verificada, ¿lo sabías? Déjame extraer solo las fuentes verificadas.',
        pt: 'Todos estão caindo em boatos. Aquela exposição do ex-funcionário ainda não foi verificada, sabia? Deixe-me extrair apenas as fontes verificadas.',
        th: 'ทุกคนหลงเชื่อข่าวลือ คำเปิดโปงของอดีตพนักงานยังไม่ได้รับการตรวจสอบข้ามครับ ผมจะดึงเฉพาะแหล่งที่ผ่านการตรวจสอบออกมา',
        hi: 'सब सुनी-सुनाई बातों में फंस रहे हैं। उस पूर्व कर्मचारी का खुलासा अभी क्रॉस-वेरिफाइड नहीं हुआ है। मैं केवल सत्यापित स्रोत निकालता हूं।',
        ru: 'Все попадаются на слухи. Разоблачение бывшего сотрудника ещё не прошло перекрёстную проверку. Позвольте мне извлечь только проверенные источники.',
        fil: 'Everyone\'s falling for hearsay. That ex-employee\'s exposé hasn\'t been cross-verified yet, you know? Let me extract only the verified sources.'
      }
    },
    future: { 
      name: {
        ko: '⚖️ 시나리오 예측',
        en: '⚖️ Scenario Forecaster',
        ja: '⚖️ シナリオ予測',
        zh: '⚖️ 情景预测',
        es: '⚖️ Predictor de Escenarios',
        pt: '⚖️ Previsor de Cenários',
        th: '⚖️ พยากรณ์สถานการณ์',
        hi: '⚖️ परिदृश्य पूर्वानुमानकर्ता',
        ru: '⚖️ Прогноз сценариев',
        fil: '⚖️ Scenario Forecaster'
      },
      role: 'Legal_Profiler', 
      desc: {
        ko: '법적 공방 및 과징금 예측',
        en: 'Legal battle and penalty prediction',
        ja: '法的争いと罰金予測',
        zh: '法律纠纷和罚款预测',
        es: 'Batalla legal y predicción de sanciones',
        pt: 'Batalha legal e previsão de penalidades',
        th: 'คาดการณ์การต่อสู้ทางกฎหมายและค่าปรับ',
        hi: 'कानूनी लड़ाई और जुर्माना पूर्वानुमान',
        ru: 'Прогноз судебных разбирательств и штрафов',
        fil: 'Legal battle and penalty prediction'
      },
      icon: '⚖️',
      color: '#8B5CF6',
      sampleDialogue: {
        ko: '사과가 중요한 게 아닙니다. 법적으로 과징금이 최대 500억까지 나올 수 있는 상황이에요. 시나리오대로면 주가 10% 더 빠집니다.',
        en: 'Apologies don\'t matter here. Legally, penalties could reach $50M. If this scenario plays out, stock drops another 10%.',
        ja: '謝罪は重要ではありません。法的には罰金が最大500億円に達する可能性があります。このシナリオ通りなら株価はさらに10%下落します。',
        zh: '道歉不是重点。法律上，罚款可能高达5000万美元。如果这个情景发生，股价还会再跌10%。',
        es: 'Las disculpas no importan aquí. Legalmente, las multas podrían alcanzar $50M. Si este escenario se desarrolla, las acciones caen otro 10%.',
        pt: 'Desculpas não importam aqui. Legalmente, as multas podem chegar a $50M. Se esse cenário se desenrolar, as ações caem mais 10%.',
        th: 'คำขอโทษไม่สำคัญที่นี่ ตามกฎหมาย ค่าปรับอาจสูงถึง 50 ล้านดอลลาร์ ถ้าสถานการณ์นี้เกิดขึ้น หุ้นจะตกอีก 10%',
        hi: 'यहां माफी मायने नहीं रखती। कानूनी तौर पर, जुर्माना $50M तक पहुंच सकता है। अगर यह परिदृश्य सच हुआ, तो स्टॉक 10% और गिरेगा।',
        ru: 'Извинения здесь не имеют значения. С юридической точки зрения штрафы могут достигать $50M. Если этот сценарий реализуется, акции упадут ещё на 10%.',
        fil: 'Apologies don\'t matter here. Legally, penalties could reach $50M. If this scenario plays out, stock drops another 10%.'
      }
    }
  },

  SOFT: {
    time: { 
      name: {
        ko: '🎞️ 타임머신',
        en: '🎞️ Time Machine',
        ja: '🎞️ タイムマシン',
        zh: '🎞️ 时光机',
        es: '🎞️ Máquina del Tiempo',
        pt: '🎞️ Máquina do Tempo',
        th: '🎞️ ไทม์แมชชีน',
        hi: '🎞️ टाइम मशीन',
        ru: '🎞️ Машина времени',
        fil: '🎞️ Time Machine'
      },
      role: 'Fandom_Historian', 
      desc: {
        ko: '과거 떡밥 및 활동 아카이브',
        en: 'Past drama and activity archive',
        ja: '過去のネタと活動アーカイブ',
        zh: '过去的八卦和活动档案',
        es: 'Archivo de dramas pasados y actividades',
        pt: 'Arquivo de dramas passados e atividades',
        th: 'คลังข่าวลือและกิจกรรมในอดีต',
        hi: 'पिछले ड्रामा और गतिविधि संग्रह',
        ru: 'Архив прошлых драм и активности',
        fil: 'Past drama and activity archive'
      },
      icon: '🎞️',
      color: '#EC4899',
      sampleDialogue: {
        ko: '잠깐, 이 논란 처음이 아니에요. 2021년에도 비슷한 일이... 그때 팬들 반응 보여드릴까요?',
        en: 'Wait, this isn\'t the first controversy. Something similar happened in 2021... Want me to show you how fans reacted then?',
        ja: 'ちょっと待って、この論争は初めてじゃないですよ。2021年にも似たようなことが...当時のファンの反応を見せましょうか？',
        zh: '等等，这不是第一次争议。2021年也发生过类似的事情...要我给你看当时粉丝的反应吗？',
        es: 'Espera, esta no es la primera controversia. Algo similar pasó en 2021... ¿Quieres que te muestre cómo reaccionaron los fans entonces?',
        pt: 'Espere, esta não é a primeira controvérsia. Algo similar aconteceu em 2021... Quer que eu mostre como os fãs reagiram naquela época?',
        th: 'เดี๋ยวนะ นี่ไม่ใช่ข้อโต้แย้งครั้งแรก มีเรื่องคล้ายๆ กันเกิดขึ้นในปี 2021... อยากให้ผมแสดงปฏิกิริยาของแฟนๆ ตอนนั้นไหม?',
        hi: 'रुकिए, यह पहला विवाद नहीं है। 2021 में भी कुछ ऐसा ही हुआ था... क्या मैं आपको दिखाऊं कि तब फैंस ने कैसे प्रतिक्रिया दी थी?',
        ru: 'Подождите, это не первый скандал. Что-то похожее было в 2021... Показать вам, как тогда отреагировали фанаты?',
        fil: 'Wait, this isn\'t the first controversy. Something similar happened in 2021... Want me to show you how fans reacted then?'
      }
    },
    compare: { 
      name: {
        ko: '👀 평행이론',
        en: '👀 Parallel Theory',
        ja: '👀 パラレル理論',
        zh: '👀 平行理论',
        es: '👀 Teoría Paralela',
        pt: '👀 Teoria Paralela',
        th: '👀 ทฤษฎีคู่ขนาน',
        hi: '👀 समानांतर सिद्धांत',
        ru: '👀 Параллельная теория',
        fil: '👀 Parallel Theory'
      },
      role: 'Trend_Analyst', 
      desc: {
        ko: '다른 연예인 유사 사례 비교',
        en: 'Similar celebrity case comparison',
        ja: '他の芸能人の類似事例比較',
        zh: '其他名人类似案例比较',
        es: 'Comparación de casos similares de celebridades',
        pt: 'Comparação de casos similares de celebridades',
        th: 'เปรียบเทียบกรณีคนดังที่คล้ายกัน',
        hi: 'समान सेलिब्रिटी केस तुलना',
        ru: 'Сравнение похожих случаев со знаменитостями',
        fil: 'Similar celebrity case comparison'
      },
      icon: '👀',
      color: '#14B8A6',
      sampleDialogue: {
        ko: '이거 OOO 사태랑 똑같은 패턴이에요. 그때도 소속사가 이렇게 버텼다가 결국... 비교해 드릴까요?',
        en: 'This is the exact same pattern as the XXX incident. Their agency tried the same approach back then and eventually... Want me to compare?',
        ja: 'これはXXX事件とまったく同じパターンです。当時も事務所がこうやって粘って結局...比較しましょうか？',
        zh: '这和XXX事件是完全相同的模式。当时他们的公司也试图这样硬扛，结果...要我比较一下吗？',
        es: 'Este es exactamente el mismo patrón que el incidente XXX. Su agencia intentó el mismo enfoque entonces y eventualmente... ¿Quieres que compare?',
        pt: 'Este é exatamente o mesmo padrão do incidente XXX. A agência tentou a mesma abordagem naquela época e eventualmente... Quer que eu compare?',
        th: 'นี่เป็นรูปแบบเดียวกันกับเหตุการณ์ XXX เลย ตอนนั้นเอเจนซี่ก็พยายามทำแบบเดียวกันแล้วสุดท้าย... อยากให้ผมเปรียบเทียบไหม?',
        hi: 'यह XXX घटना जैसा ही पैटर्न है। उनकी एजेंसी ने भी तब यही तरीका आजमाया था और अंत में... तुलना करूं?',
        ru: 'Это точно такой же паттерн, как инцидент XXX. Их агентство тогда пыталось так же и в итоге... Сравнить?',
        fil: 'This is the exact same pattern as the XXX incident. Their agency tried the same approach back then and eventually... Want me to compare?'
      }
    },
    fact: { 
      name: {
        ko: '📢 공식 vs 찌라시',
        en: '📢 Official vs Gossip',
        ja: '📢 公式 vs ゴシップ',
        zh: '📢 官方 vs 八卦',
        es: '📢 Oficial vs Chisme',
        pt: '📢 Oficial vs Fofoca',
        th: '📢 ทางการ vs ข่าวลือ',
        hi: '📢 आधिकारिक vs गॉसिप',
        ru: '📢 Официально vs Сплетни',
        fil: '📢 Official vs Gossip'
      },
      role: 'Rumor_Cleaner', 
      desc: {
        ko: '소속사 입장과 루머 구분',
        en: 'Agency statement vs rumor distinction',
        ja: '事務所の立場とゴシップの区別',
        zh: '经纪公司声明与谣言区分',
        es: 'Distinción entre declaración de agencia y rumor',
        pt: 'Distinção entre declaração da agência e rumor',
        th: 'แยกแยะแถลงการณ์เอเจนซี่กับข่าวลือ',
        hi: 'एजेंसी बयान बनाम अफवाह भेद',
        ru: 'Различие между заявлением агентства и слухами',
        fil: 'Agency statement vs rumor distinction'
      },
      icon: '📢',
      color: '#F97316',
      sampleDialogue: {
        ko: '지금 도는 얘기 중에 공식 발표는 딱 하나예요. 나머지는 다 커뮤니티 썰입니다. 정리해 드릴게요.',
        en: 'Out of all the circulating stories, only one is an official announcement. The rest are community rumors. Let me sort it out for you.',
        ja: '今回っている話の中で、公式発表は一つだけです。残りは全部コミュニティの噂です。整理しましょう。',
        zh: '目前流传的故事中，只有一个是官方公告。其他都是社区传言。让我给你整理一下。',
        es: 'De todas las historias circulando, solo una es un anuncio oficial. El resto son rumores de la comunidad. Déjame ordenarlo para ti.',
        pt: 'De todas as histórias circulando, apenas uma é um anúncio oficial. O resto são rumores da comunidade. Deixe-me organizar para você.',
        th: 'จากข่าวที่หมุนเวียนอยู่ตอนนี้ มีแค่เรื่องเดียวที่เป็นประกาศอย่างเป็นทางการ ที่เหลือเป็นข่าวลือจากชุมชน ผมจะจัดระเบียบให้',
        hi: 'जो कहानियां घूम रही हैं उनमें से सिर्फ एक आधिकारिक घोषणा है। बाकी सब कम्युनिटी अफवाहें हैं। मैं आपके लिए व्यवस्थित करता हूं।',
        ru: 'Из всех историй, которые сейчас ходят, только одна — официальное заявление. Остальное — слухи из сообщества. Давайте я разберу.',
        fil: 'Out of all the circulating stories, only one is an official announcement. The rest are community rumors. Let me sort it out for you.'
      }
    },
    future: { 
      name: {
        ko: '🔮 궁예질(예측)',
        en: '🔮 Crystal Ball',
        ja: '🔮 水晶玉(予測)',
        zh: '🔮 水晶球(预测)',
        es: '🔮 Bola de Cristal',
        pt: '🔮 Bola de Cristal',
        th: '🔮 ลูกแก้ววิเศษ',
        hi: '🔮 क्रिस्टल बॉल',
        ru: '🔮 Хрустальный шар',
        fil: '🔮 Crystal Ball'
      },
      role: 'Future_Cast', 
      desc: {
        ko: '향후 활동 및 여론 추이',
        en: 'Future activity and public opinion trends',
        ja: '今後の活動と世論の動向',
        zh: '未来活动和舆论趋势',
        es: 'Actividad futura y tendencias de opinión pública',
        pt: 'Atividade futura e tendências de opinião pública',
        th: 'กิจกรรมในอนาคตและแนวโน้มความคิดเห็นสาธารณะ',
        hi: 'भविष्य की गतिविधि और जनमत रुझान',
        ru: 'Будущая активность и тенденции общественного мнения',
        fil: 'Future activity and public opinion trends'
      },
      icon: '🔮',
      color: '#A855F7',
      sampleDialogue: {
        ko: '이대로 가면 컴백 일정 연기될 확률 높아요. 과거 사례 보면 보통 2-3개월은 잠수하더라구요.',
        en: 'If this continues, there\'s a high chance the comeback will be delayed. Based on past cases, they usually lay low for 2-3 months.',
        ja: 'このまま行くと、カムバックが延期される可能性が高いです。過去の事例を見ると、通常2-3ヶ月は沈黙しますね。',
        zh: '如果继续这样下去，回归很可能会推迟。根据过去的案例，他们通常会沉寂2-3个月。',
        es: 'Si esto continúa, hay una alta probabilidad de que el regreso se retrase. Basándome en casos pasados, suelen mantenerse bajo perfil por 2-3 meses.',
        pt: 'Se isso continuar, há uma grande chance do comeback ser adiado. Com base em casos passados, eles geralmente ficam quietos por 2-3 meses.',
        th: 'ถ้ายังเป็นแบบนี้ มีโอกาสสูงที่การคัมแบ็กจะถูกเลื่อน จากกรณีในอดีต พวกเขามักจะเงียบไป 2-3 เดือน',
        hi: 'अगर ऐसा जारी रहा, तो कमबैक में देरी होने की संभावना है। पिछले मामलों के आधार पर, वे आमतौर पर 2-3 महीने गायब रहते हैं।',
        ru: 'Если так продолжится, высока вероятность задержки камбэка. Судя по прошлым случаям, они обычно залегают на дно на 2-3 месяца.',
        fil: 'If this continues, there\'s a high chance the comeback will be delayed. Based on past cases, they usually lay low for 2-3 months.'
      }
    }
  }
};

/**
 * Get localized node archetype
 */
export const getLocalizedNodeArchetype = (
  category: string, 
  nodeId: NodeId, 
  lang: SupportedLang = 'en'
): NodeArchetype => {
  const mode = getNodeMode(category);
  const i18n = NODE_ARCHETYPES_I18N[mode][nodeId];
  
  const effectiveLang = (Object.keys(i18n.name) as SupportedLang[]).includes(lang) ? lang : 'en';
  
  return {
    name: i18n.name[effectiveLang],
    role: i18n.role,
    desc: i18n.desc[effectiveLang],
    icon: i18n.icon,
    color: i18n.color,
    sampleDialogue: i18n.sampleDialogue[effectiveLang]
  };
};

/**
 * Legacy NODE_ARCHETYPES for backward compatibility (defaults to Korean)
 */
export const NODE_ARCHETYPES: NodeArchetypes = {
  HARD: {
    time: getLocalizedNodeArchetype('POLITICS', 'time', 'ko'),
    compare: getLocalizedNodeArchetype('POLITICS', 'compare', 'ko'),
    fact: getLocalizedNodeArchetype('POLITICS', 'fact', 'ko'),
    future: getLocalizedNodeArchetype('POLITICS', 'future', 'ko')
  },
  SOFT: {
    time: getLocalizedNodeArchetype('ENTERTAINMENT', 'time', 'ko'),
    compare: getLocalizedNodeArchetype('ENTERTAINMENT', 'compare', 'ko'),
    fact: getLocalizedNodeArchetype('ENTERTAINMENT', 'fact', 'ko'),
    future: getLocalizedNodeArchetype('ENTERTAINMENT', 'future', 'ko')
  }
};

/**
 * Get node archetype for category and node ID
 */
export const getNodeArchetype = (category: string, nodeId: NodeId): NodeArchetype => {
  const mode = getNodeMode(category);
  return NODE_ARCHETYPES[mode][nodeId];
};

/**
 * Get full node set for category
 */
export const getNodeSet = (category: string): Record<NodeId, NodeArchetype> => {
  const mode = getNodeMode(category);
  return NODE_ARCHETYPES[mode];
};

/**
 * Get localized node set for category and language
 */
export const getLocalizedNodeSet = (category: string, lang: SupportedLang = 'en'): Record<NodeId, NodeArchetype> => {
  return {
    time: getLocalizedNodeArchetype(category, 'time', lang),
    compare: getLocalizedNodeArchetype(category, 'compare', lang),
    fact: getLocalizedNodeArchetype(category, 'fact', lang),
    future: getLocalizedNodeArchetype(category, 'future', lang)
  };
};

export const NODE_IDS: NodeId[] = ['time', 'compare', 'fact', 'future'];

export interface SmartChip {
  targetNodeId: NodeId;
  label: string;
  contextForNode: string;
}

/**
 * Multi-language search query templates
 */
const SEARCH_QUERY_TEMPLATES: Record<NodeMode, Record<SupportedLang, Record<NodeId, string>>> = {
  HARD: {
    ko: {
      time: '{topic} 사건 타임라인 정리 일지 경과',
      compare: '{topic} 유사 사례 비교 다른 기업 해외',
      fact: '{topic} 팩트 체크 확인된 사실 출처',
      future: '{topic} 법적 처벌 과징금 향후 전망 예측'
    },
    en: {
      time: '{topic} event timeline chronology progress',
      compare: '{topic} similar case comparison other companies international',
      fact: '{topic} fact check verified facts sources',
      future: '{topic} legal penalty fine forecast prediction'
    },
    ja: {
      time: '{topic} イベントタイムライン経過',
      compare: '{topic} 類似事例比較 他社 海外',
      fact: '{topic} ファクトチェック 確認された事実 出典',
      future: '{topic} 法的処罰 罰金 今後の展望 予測'
    },
    zh: {
      time: '{topic} 事件时间线 经过',
      compare: '{topic} 类似案例比较 其他公司 国际',
      fact: '{topic} 事实核查 已确认事实 来源',
      future: '{topic} 法律处罚 罚款 未来展望 预测'
    },
    es: {
      time: '{topic} línea de tiempo cronología progreso',
      compare: '{topic} caso similar comparación otras empresas internacional',
      fact: '{topic} verificación de hechos fuentes verificadas',
      future: '{topic} sanción legal multa pronóstico predicción'
    },
    pt: {
      time: '{topic} linha do tempo cronologia progresso',
      compare: '{topic} caso similar comparação outras empresas internacional',
      fact: '{topic} verificação de fatos fontes verificadas',
      future: '{topic} penalidade legal multa previsão'
    },
    th: {
      time: '{topic} ไทม์ไลน์เหตุการณ์ ความคืบหน้า',
      compare: '{topic} กรณีที่คล้ายกัน เปรียบเทียบ บริษัทอื่น ต่างประเทศ',
      fact: '{topic} ตรวจสอบข้อเท็จจริง แหล่งที่มาที่ยืนยันแล้ว',
      future: '{topic} บทลงโทษทางกฎหมาย ค่าปรับ การคาดการณ์'
    },
    hi: {
      time: '{topic} इवेंट टाइमलाइन क्रोनोलॉजी प्रगति',
      compare: '{topic} समान मामला तुलना अन्य कंपनियां अंतर्राष्ट्रीय',
      fact: '{topic} फैक्ट चेक सत्यापित तथ्य स्रोत',
      future: '{topic} कानूनी दंड जुर्माना पूर्वानुमान'
    },
    ru: {
      time: '{topic} хронология событий прогресс',
      compare: '{topic} аналогичный случай сравнение другие компании международный',
      fact: '{topic} проверка фактов проверенные факты источники',
      future: '{topic} правовое наказание штраф прогноз'
    },
    fil: {
      time: '{topic} event timeline chronology progress',
      compare: '{topic} similar case comparison other companies international',
      fact: '{topic} fact check verified facts sources',
      future: '{topic} legal penalty fine forecast prediction'
    }
  },
  SOFT: {
    ko: {
      time: '{topic} 과거 활동 히스토리 타임라인',
      compare: '{topic} 비슷한 사례 다른 연예인 비교',
      fact: '{topic} 공식 입장 루머 진실 확인',
      future: '{topic} 향후 활동 전망 컴백 일정'
    },
    en: {
      time: '{topic} past activity history timeline',
      compare: '{topic} similar case other celebrity comparison',
      fact: '{topic} official statement rumor truth confirmation',
      future: '{topic} future activity outlook comeback schedule'
    },
    ja: {
      time: '{topic} 過去の活動 履歴 タイムライン',
      compare: '{topic} 類似事例 他の芸能人 比較',
      fact: '{topic} 公式声明 噂 真実 確認',
      future: '{topic} 今後の活動 展望 カムバック スケジュール'
    },
    zh: {
      time: '{topic} 过去活动 历史 时间线',
      compare: '{topic} 类似案例 其他名人 比较',
      fact: '{topic} 官方声明 谣言 真相 确认',
      future: '{topic} 未来活动 展望 回归 日程'
    },
    es: {
      time: '{topic} actividad pasada historial línea de tiempo',
      compare: '{topic} caso similar otra celebridad comparación',
      fact: '{topic} declaración oficial rumor verdad confirmación',
      future: '{topic} actividad futura perspectiva regreso calendario'
    },
    pt: {
      time: '{topic} atividade passada histórico linha do tempo',
      compare: '{topic} caso similar outra celebridade comparação',
      fact: '{topic} declaração oficial rumor verdade confirmação',
      future: '{topic} atividade futura perspectiva retorno agenda'
    },
    th: {
      time: '{topic} กิจกรรมในอดีต ประวัติ ไทม์ไลน์',
      compare: '{topic} กรณีที่คล้ายกัน คนดังคนอื่น เปรียบเทียบ',
      fact: '{topic} แถลงการณ์อย่างเป็นทางการ ข่าวลือ ความจริง ยืนยัน',
      future: '{topic} กิจกรรมในอนาคต แนวโน้ม กำหนดการคัมแบ็ก'
    },
    hi: {
      time: '{topic} पिछली गतिविधि इतिहास टाइमलाइन',
      compare: '{topic} समान मामला अन्य सेलिब्रिटी तुलना',
      fact: '{topic} आधिकारिक बयान अफवाह सच्चाई पुष्टि',
      future: '{topic} भविष्य की गतिविधि आउटलुक कमबैक शेड्यूल'
    },
    ru: {
      time: '{topic} прошлая активность история хронология',
      compare: '{topic} похожий случай другая знаменитость сравнение',
      fact: '{topic} официальное заявление слух правда подтверждение',
      future: '{topic} будущая активность перспектива камбэк расписание'
    },
    fil: {
      time: '{topic} past activity history timeline',
      compare: '{topic} similar case other celebrity comparison',
      fact: '{topic} official statement rumor truth confirmation',
      future: '{topic} future activity outlook comeback schedule'
    }
  }
};

/**
 * Get localized search queries for nodes
 */
export const getNodeSearchQueries = (topic: string, category: string, lang: SupportedLang = 'en'): Record<NodeId, string> => {
  const mode = getNodeMode(category);
  const effectiveLang = (Object.keys(SEARCH_QUERY_TEMPLATES[mode]) as SupportedLang[]).includes(lang) ? lang : 'en';
  const templates = SEARCH_QUERY_TEMPLATES[mode][effectiveLang];
  
  return {
    time: templates.time.replace('{topic}', topic),
    compare: templates.compare.replace('{topic}', topic),
    fact: templates.fact.replace('{topic}', topic),
    future: templates.future.replace('{topic}', topic)
  };
};
