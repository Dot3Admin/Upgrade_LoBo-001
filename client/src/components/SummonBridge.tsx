import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, User, ChevronRight, Wand2, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { replaceAliasTokens } from '@/lib/aliasTokens';
import type { CharacterMetadata } from '@shared/schema';

interface SummonBridgeProps {
  characterMetadata: CharacterMetadata[];
  onSummon: (nameMap: Record<string, string>) => void;
  language?: string;
  authorName?: string;
  storyTitle?: string;
  storyId?: string;
  referrerId?: string | null;
  openingPreview?: string;
}

// V539.2: 역할별 무작위 질문 배열 (톤 차등화)
const ROLE_QUESTIONS: Record<string, {
  protagonist: string[];
  love_interest: string[];
  supporting: string[];
}> = {
  ko: {
    protagonist: ['이 이야기의 주인공은?', '누구로 소환할까요?', '당신의 최애는?', '어울리는 인물은?'],
    love_interest: ['설레는 상대역은?', '케미 폭발 상대는?', '심쿵 유발자는?', '로맨스 상대는?'],
    supporting: ['최적의 캐스팅은?', '어떤 인물이 어울릴까?', '누구를 떠올리나요?', '이 역할엔?'],
  },
  en: {
    protagonist: ['Who is the lead?', 'Your main pick?', 'Who takes the spotlight?', 'The perfect fit?'],
    love_interest: ['The romantic lead?', 'Chemistry partner?', 'Who steals their heart?', 'The love interest?'],
    supporting: ['Who fits this role?', 'Your choice?', 'The ideal cast?', 'Who comes to mind?'],
  },
  jp: {
    protagonist: ['主役は誰？', '推しをキャスト！', 'メインは誰？', 'ぴったりなのは？'],
    love_interest: ['ときめく相手役は？', 'ケミ爆発の相手は？', '胸キュン相手は？', 'ロマンスの相手は？'],
    supporting: ['最適なキャストは？', '誰が似合う？', '思い浮かぶのは？', 'この役には？'],
  },
  es: {
    protagonist: ['¿Quién es el protagonista?', '¿Tu elección principal?', '¿Quién brilla?', '¿El ajuste perfecto?'],
    love_interest: ['¿El interés romántico?', '¿Pareja con química?', '¿Quién roba corazones?', '¿El amor?'],
    supporting: ['¿Quién encaja?', '¿Tu elección?', '¿El elenco ideal?', '¿Quién viene a la mente?'],
  },
  pt: {
    protagonist: ['Quem é o protagonista?', 'Sua escolha principal?', 'Quem brilha?', 'O ajuste perfeito?'],
    love_interest: ['O par romântico?', 'Parceiro de química?', 'Quem rouba corações?', 'O interesse amoroso?'],
    supporting: ['Quem se encaixa?', 'Sua escolha?', 'O elenco ideal?', 'Quem vem à mente?'],
  },
  ph: {
    protagonist: ['Sino ang bida?', 'Ang iyong pangunahing pick?', 'Sino ang spotlight?', 'Ang perfect fit?'],
    love_interest: ['Ang romantic lead?', 'Chemistry partner?', 'Sino ang magnanakaw ng puso?', 'Love interest?'],
    supporting: ['Sino ang bagay?', 'Ang iyong choice?', 'Ideal cast?', 'Sino ang naiisip mo?'],
  },
  zh: {
    protagonist: ['谁是主角？', '你的首选？', '谁是焦点？', '最合适的是？'],
    love_interest: ['心动的对象？', '化学反应爆棚？', '谁偷走心？', '恋爱对象？'],
    supporting: ['谁适合？', '你的选择？', '理想选角？', '想到谁了？'],
  },
  th: {
    protagonist: ['ใครเป็นตัวเอก?', 'ตัวเลือกหลัก?', 'ใครโดดเด่น?', 'เหมาะสมที่สุด?'],
    love_interest: ['คู่รักในฝัน?', 'เคมีระเบิด?', 'ใครขโมยหัวใจ?', 'คู่รัก?'],
    supporting: ['ใครเหมาะ?', 'ตัวเลือก?', 'นักแสดงในฝัน?', 'นึกถึงใคร?'],
  },
  hi: {
    protagonist: ['नायक कौन?', 'आपकी पहली पसंद?', 'कौन चमकेगा?', 'सही फिट?'],
    love_interest: ['रोमांटिक लीड?', 'केमिस्ट्री पार्टनर?', 'दिल चुराने वाला?', 'प्रेम रुचि?'],
    supporting: ['कौन सही है?', 'आपकी पसंद?', 'आदर्श कास्ट?', 'किसे याद करते हैं?'],
  },
  ru: {
    protagonist: ['Кто главный герой?', 'Ваш выбор?', 'Кто в центре?', 'Идеальный кандидат?'],
    love_interest: ['Романтический интерес?', 'Партнёр с химией?', 'Кто покорит сердце?', 'Любовный интерес?'],
    supporting: ['Кто подойдёт?', 'Ваш выбор?', 'Идеальный каст?', 'Кто приходит на ум?'],
  },
};

// V645: "나" 캐릭터용 질문 (자기투영)
const SELF_INSERT_QUESTIONS: Record<string, string[]> = {
  ko: ['당신을 뭐라고 부를까요?', '스토리 속 당신의 이름은?', '당신을 어떻게 부르면 될까요?'],
  en: ['What should we call you?', 'Your name in the story?', 'How should we address you?'],
  jp: ['あなたをなんと呼びましょうか？', 'ストーリーの中であなたの名前は？', 'どうお呼びしましょうか？'],
  es: ['¿Cómo te llamamos?', '¿Tu nombre en la historia?', '¿Cómo debemos llamarte?'],
  pt: ['Como devemos te chamar?', 'Seu nome na história?', 'Como podemos te chamar?'],
  ph: ['Ano ang tawag sa iyo?', 'Ang pangalan mo sa kuwento?', 'Paano ka tatawaging?'],
  zh: ['我们该怎么称呼你？', '故事中你的名字是？', '该怎么称呼你？'],
  th: ['เราควรเรียกคุณว่าอะไร?', 'ชื่อของคุณในเรื่องคือ?', 'จะเรียกคุณว่าอะไรดี?'],
  hi: ['हम आपको क्या बुलाएं?', 'कहानी में आपका नाम?', 'आपको कैसे संबोधित करें?'],
  ru: ['Как вас называть?', 'Ваше имя в истории?', 'Как к вам обращаться?'],
};

// V645: 그룹명 캐릭터용 질문
const GROUP_QUESTIONS: Record<string, string[]> = {
  ko: ['어떤 그룹으로 바꿀까요?', '좋아하는 그룹을 입력하세요', '캐스팅할 그룹은?'],
  en: ['Which group to cast?', 'Enter your favorite group', 'The group to replace?'],
  jp: ['どのグループにしますか？', 'お気に入りのグループを入力', 'キャスティングするグループは？'],
  es: ['¿Qué grupo elegir?', 'Ingresa tu grupo favorito', '¿El grupo a reemplazar?'],
  pt: ['Qual grupo escolher?', 'Digite seu grupo favorito', 'O grupo a substituir?'],
  ph: ['Anong grupo ang pipiliin?', 'Ilagay ang paboritong grupo', 'Ang grupo na papalitan?'],
  zh: ['选择哪个组合？', '输入你喜欢的组合', '要替换的组合是？'],
  th: ['เลือกวงไหน?', 'ใส่วงที่ชอบ', 'วงที่จะแทนที่?'],
  hi: ['कौन सा ग्रुप चुनें?', 'अपना पसंदीदा ग्रुप दर्ज करें', 'बदलने के लिए ग्रुप?'],
  ru: ['Какую группу выбрать?', 'Введите любимую группу', 'Группа для замены?'],
};

const TRANSLATIONS: Record<string, {
  title: string;
  subtitle: string;
  castingHeader: string;
  castingHeaderAnonymous: string;
  placeholder: string;
  summonButton: string;
  fillAllFields: string;
  defaultAuthor: string;
  defaultTitle: string;
  defaultRole: string;
  characterLimitWarning: string;
  openingPreview: string;
  showMore: string;
  collapse: string;
}> = {
  ko: {
    title: '캐스팅 보드',
    subtitle: '이 이야기의 등장인물을 당신의 최애로 소환하세요',
    castingHeader: "{author} 작가님의 작품을 읽기 전, 주인공들을 캐스팅해 주세요!",
    castingHeaderAnonymous: "익명의 작가님의 작품을 읽기 전, 주인공들을 캐스팅해 주세요!",
    placeholder: '이름을 입력하세요',
    summonButton: '🎬 캐스팅 완료하고 읽기',
    fillAllFields: '모든 캐릭터 이름을 입력해주세요',
    defaultAuthor: '작가',
    defaultTitle: '이 작품',
    defaultRole: '캐릭터',
    characterLimitWarning: '⚠️ 캐릭터는 최대 9명까지 캐스팅할 수 있습니다',
    openingPreview: '오프닝 미리보기',
    showMore: '더 보기',
    collapse: '접기',
  },
  en: {
    title: 'Casting Board',
    subtitle: 'Cast your favorites as the characters in this story',
    castingHeader: "Before reading {author}'s story, cast the protagonists!",
    castingHeaderAnonymous: "Before reading the anonymous author's story, cast the protagonists!",
    placeholder: 'Enter name',
    summonButton: '🎬 Complete Casting & Read',
    fillAllFields: 'Please fill in all character names',
    defaultAuthor: 'Author',
    defaultTitle: 'this story',
    defaultRole: 'Character',
    characterLimitWarning: '⚠️ You can cast up to 9 characters maximum',
    openingPreview: 'Opening Preview',
    showMore: 'Show more',
    collapse: 'Collapse',
  },
  jp: {
    title: 'キャスティングボード',
    subtitle: 'この物語の登場人物をあなたの推しでキャスティング',
    castingHeader: "{author}さんの作品を読む前に、主人公たちをキャスティングしてください！",
    castingHeaderAnonymous: "匿名の作家さんの作品を読む前に、主人公たちをキャスティングしてください！",
    placeholder: '名前を入力',
    summonButton: '🎬 キャスティング完了して読む',
    fillAllFields: 'すべてのキャラクター名を入力してください',
    defaultAuthor: '作家',
    defaultTitle: 'この作品',
    defaultRole: 'キャラクター',
    characterLimitWarning: '⚠️ キャラクターは最大9人までキャスティングできます',
    openingPreview: 'オープニングプレビュー',
    showMore: 'もっと見る',
    collapse: '閉じる',
  },
  es: {
    title: 'Tablero de Casting',
    subtitle: 'Elige a tus favoritos como los personajes de esta historia',
    castingHeader: "Antes de leer la obra de {author}, ¡elige a los protagonistas!",
    castingHeaderAnonymous: "Antes de leer la obra del autor anónimo, ¡elige a los protagonistas!",
    placeholder: 'Ingresa el nombre',
    summonButton: '🎬 Completar Casting y Leer',
    fillAllFields: 'Por favor complete todos los nombres de los personajes',
    defaultAuthor: 'Autor',
    defaultTitle: 'esta historia',
    defaultRole: 'Personaje',
    characterLimitWarning: '⚠️ Puedes elegir hasta 9 personajes como máximo',
    openingPreview: 'Vista previa de apertura',
    showMore: 'Ver más',
    collapse: 'Cerrar',
  },
  pt: {
    title: 'Quadro de Casting',
    subtitle: 'Escolha seus favoritos como os personagens desta história',
    castingHeader: "Antes de ler a obra de {author}, escolha os protagonistas!",
    castingHeaderAnonymous: "Antes de ler a obra do autor anônimo, escolha os protagonistas!",
    placeholder: 'Digite o nome',
    summonButton: '🎬 Completar Casting e Ler',
    fillAllFields: 'Por favor preencha todos os nomes dos personagens',
    defaultAuthor: 'Autor',
    defaultTitle: 'esta história',
    defaultRole: 'Personagem',
    characterLimitWarning: '⚠️ Você pode escolher até 9 personagens no máximo',
    openingPreview: 'Pré-visualização de abertura',
    showMore: 'Ver mais',
    collapse: 'Fechar',
  },
  ph: {
    title: 'Casting Board',
    subtitle: 'I-cast ang iyong mga paborito bilang mga karakter sa kuwentong ito',
    castingHeader: "Bago basahin ang obra ni {author}, i-cast ang mga bida!",
    castingHeaderAnonymous: "Bago basahin ang obra ng anonymous na may-akda, i-cast ang mga bida!",
    placeholder: 'Ilagay ang pangalan',
    summonButton: '🎬 Kumpletuhin ang Casting at Basahin',
    fillAllFields: 'Pakikompletuhin ang lahat ng pangalan ng karakter',
    defaultAuthor: 'May-akda',
    defaultTitle: 'ang kuwentong ito',
    defaultRole: 'Karakter',
    characterLimitWarning: '⚠️ Maaari kang mag-cast ng hanggang 9 na karakter lang',
    openingPreview: 'Preview ng Simula',
    showMore: 'Tingnan pa',
    collapse: 'I-collapse',
  },
  zh: {
    title: '选角板',
    subtitle: '将你喜欢的人物选为这个故事的角色',
    castingHeader: "在阅读{author}的作品之前，请为主角们选角！",
    castingHeaderAnonymous: "在阅读匿名作家的作品之前，请为主角们选角！",
    placeholder: '输入名字',
    summonButton: '🎬 完成选角并阅读',
    fillAllFields: '请填写所有角色名称',
    defaultAuthor: '作家',
    defaultTitle: '这部作品',
    defaultRole: '角色',
    characterLimitWarning: '⚠️ 最多只能选择9个角色',
    openingPreview: '开头预览',
    showMore: '展开更多',
    collapse: '收起',
  },
  th: {
    title: 'กระดานคัดเลือกนักแสดง',
    subtitle: 'เลือกคนที่คุณชื่นชอบมาเป็นตัวละครในเรื่องนี้',
    castingHeader: "ก่อนอ่านผลงานของ {author} มาเลือกตัวเอกกันเถอะ!",
    castingHeaderAnonymous: "ก่อนอ่านผลงานของนักเขียนนิรนาม มาเลือกตัวเอกกันเถอะ!",
    placeholder: 'ใส่ชื่อ',
    summonButton: '🎬 เสร็จสิ้นการเลือกและอ่าน',
    fillAllFields: 'กรุณากรอกชื่อตัวละครทั้งหมด',
    defaultAuthor: 'ผู้เขียน',
    defaultTitle: 'เรื่องนี้',
    defaultRole: 'ตัวละคร',
    characterLimitWarning: '⚠️ คุณสามารถเลือกได้สูงสุด 9 ตัวละครเท่านั้น',
    openingPreview: 'ตัวอย่างเปิดเรื่อง',
    showMore: 'ดูเพิ่มเติม',
    collapse: 'ย่อ',
  },
  hi: {
    title: 'कास्टिंग बोर्ड',
    subtitle: 'इस कहानी के पात्रों के रूप में अपने पसंदीदा को चुनें',
    castingHeader: "{author} की रचना पढ़ने से पहले, मुख्य पात्रों को कास्ट करें!",
    castingHeaderAnonymous: "अनाम लेखक की रचना पढ़ने से पहले, मुख्य पात्रों को कास्ट करें!",
    placeholder: 'नाम दर्ज करें',
    summonButton: '🎬 कास्टिंग पूरी करें और पढ़ें',
    fillAllFields: 'कृपया सभी पात्रों के नाम भरें',
    defaultAuthor: 'लेखक',
    defaultTitle: 'यह कहानी',
    defaultRole: 'पात्र',
    characterLimitWarning: '⚠️ आप अधिकतम 9 पात्रों को ही कास्ट कर सकते हैं',
    openingPreview: 'शुरुआत की झलक',
    showMore: 'और देखें',
    collapse: 'बंद करें',
  },
  ru: {
    title: 'Доска кастинга',
    subtitle: 'Выберите своих любимцев на роли персонажей этой истории',
    castingHeader: "Перед прочтением произведения {author}, выберите главных героев!",
    castingHeaderAnonymous: "Перед прочтением произведения анонимного автора, выберите главных героев!",
    placeholder: 'Введите имя',
    summonButton: '🎬 Завершить кастинг и читать',
    fillAllFields: 'Пожалуйста, заполните все имена персонажей',
    defaultAuthor: 'Автор',
    defaultTitle: 'эту историю',
    defaultRole: 'Персонаж',
    characterLimitWarning: '⚠️ Вы можете выбрать максимум 9 персонажей',
    openingPreview: 'Предпросмотр начала',
    showMore: 'Показать больше',
    collapse: 'Свернуть',
  },
};

// V539.2: 역할에 따른 무작위 질문 선택 헬퍼
// V645: isSelfInsert, isGroup 특별 처리 추가
function getRandomQuestion(
  storyRole: string | undefined, 
  language: string,
  isSelfInsert?: boolean,
  isGroup?: boolean
): string {
  const lang = ROLE_QUESTIONS[language] ? language : 'ko';
  
  // V645: "나" 캐릭터와 그룹 캐릭터는 설명에 질문이 통합됨 - 빈 문자열 반환
  if (isSelfInsert || isGroup) {
    return '';
  }
  
  const roleKey = storyRole === 'protagonist' ? 'protagonist' 
    : storyRole === 'love_interest' ? 'love_interest' 
    : 'supporting';
  const questions = ROLE_QUESTIONS[lang][roleKey];
  return questions[Math.floor(Math.random() * questions.length)];
}

const GENDER_LABELS: Record<string, Record<string, string>> = {
  ko: { male: '남성', female: '여성', other: '논바이너리', unknown: '' },
  en: { male: 'male', female: 'female', other: 'non-binary', unknown: '' },
  jp: { male: '男性', female: '女性', other: 'ノンバイナリー', unknown: '' },
  es: { male: 'hombre', female: 'mujer', other: 'no binario', unknown: '' },
  pt: { male: 'homem', female: 'mulher', other: 'não-binário', unknown: '' },
  ph: { male: 'lalaki', female: 'babae', other: 'non-binary', unknown: '' },
  zh: { male: '男性', female: '女性', other: '非二元', unknown: '' },
  th: { male: 'ชาย', female: 'หญิง', other: 'นอนไบนารี', unknown: '' },
  hi: { male: 'पुरुष', female: 'महिला', other: 'नॉन-बाइनरी', unknown: '' },
  ru: { male: 'мужчина', female: 'женщина', other: 'небинарный', unknown: '' },
};

const AGE_LABELS: Record<string, Record<string, string>> = {
  ko: { child: '아이', teen: '10대', '20s': '20대', '30s': '30대', '40s': '40대', '50s': '50대', '60s': '60대', elderly: '노인', unknown: '' },
  en: { child: 'child', teen: 'teen', '20s': 'twenties', '30s': 'thirties', '40s': 'forties', '50s': 'fifties', '60s': 'sixties', elderly: 'elderly', unknown: '' },
  jp: { child: '子供', teen: '10代', '20s': '20代', '30s': '30代', '40s': '40代', '50s': '50代', '60s': '60代', elderly: '高齢者', unknown: '' },
  es: { child: 'niño', teen: 'adolescente', '20s': 'veinte', '30s': 'treinta', '40s': 'cuarenta', '50s': 'cincuenta', '60s': 'sesenta', elderly: 'anciano', unknown: '' },
  pt: { child: 'criança', teen: 'adolescente', '20s': 'vinte', '30s': 'trinta', '40s': 'quarenta', '50s': 'cinquenta', '60s': 'sessenta', elderly: 'idoso', unknown: '' },
  ph: { child: 'bata', teen: 'teenager', '20s': 'bente', '30s': 'trenta', '40s': 'kuwarenta', '50s': 'singkuwenta', '60s': 'sisenta', elderly: 'matatanda', unknown: '' },
  zh: { child: '儿童', teen: '青少年', '20s': '20多岁', '30s': '30多岁', '40s': '40多岁', '50s': '50多岁', '60s': '60多岁', elderly: '老年人', unknown: '' },
  th: { child: 'เด็ก', teen: 'วัยรุ่น', '20s': '20 กว่า', '30s': '30 กว่า', '40s': '40 กว่า', '50s': '50 กว่า', '60s': '60 กว่า', elderly: 'ผู้สูงอายุ', unknown: '' },
  hi: { child: 'बच्चा', teen: 'किशोर', '20s': 'बीस के दशक', '30s': 'तीस के दशक', '40s': 'चालीस के दशक', '50s': 'पचास के दशक', '60s': 'साठ के दशक', elderly: 'बुजुर्ग', unknown: '' },
  ru: { child: 'ребёнок', teen: 'подросток', '20s': '20-х', '30s': '30-х', '40s': '40-х', '50s': '50-х', '60s': '60-х', elderly: 'пожилой', unknown: '' },
};

const OCCUPATION_LABELS: Record<string, Record<string, string>> = {
  ko: {
    ceo: 'CEO', employee: '직장인', student: '학생', professor: '교수', doctor: '의사',
    lawyer: '변호사', artist: '예술가', athlete: '운동선수', celebrity: '연예인',
    politician: '정치인', entrepreneur: '사업가', military: '군인', royal: '왕족',
    noble: '귀족', servant: '하인', unemployed: '무직', retired: '은퇴자', other: '기타', unknown: ''
  },
  en: {
    ceo: 'CEO', employee: 'employee', student: 'student', professor: 'professor', doctor: 'doctor',
    lawyer: 'lawyer', artist: 'artist', athlete: 'athlete', celebrity: 'celebrity',
    politician: 'politician', entrepreneur: 'entrepreneur', military: 'military', royal: 'royalty',
    noble: 'noble', servant: 'servant', unemployed: 'unemployed', retired: 'retired', other: 'other', unknown: ''
  },
  jp: {
    ceo: 'CEO', employee: '会社員', student: '学生', professor: '教授', doctor: '医師',
    lawyer: '弁護士', artist: 'アーティスト', athlete: 'アスリート', celebrity: '芸能人',
    politician: '政治家', entrepreneur: '起業家', military: '軍人', royal: '王族',
    noble: '貴族', servant: '使用人', unemployed: '無職', retired: '退職者', other: 'その他', unknown: ''
  },
  es: {
    ceo: 'CEO', employee: 'empleado', student: 'estudiante', professor: 'profesor', doctor: 'médico',
    lawyer: 'abogado', artist: 'artista', athlete: 'atleta', celebrity: 'celebridad',
    politician: 'político', entrepreneur: 'empresario', military: 'militar', royal: 'realeza',
    noble: 'noble', servant: 'sirviente', unemployed: 'desempleado', retired: 'jubilado', other: 'otro', unknown: ''
  },
  pt: {
    ceo: 'CEO', employee: 'funcionário', student: 'estudante', professor: 'professor', doctor: 'médico',
    lawyer: 'advogado', artist: 'artista', athlete: 'atleta', celebrity: 'celebridade',
    politician: 'político', entrepreneur: 'empresário', military: 'militar', royal: 'realeza',
    noble: 'nobre', servant: 'servo', unemployed: 'desempregado', retired: 'aposentado', other: 'outro', unknown: ''
  },
  ph: {
    ceo: 'CEO', employee: 'empleyado', student: 'estudyante', professor: 'propesor', doctor: 'doktor',
    lawyer: 'abogado', artist: 'artista', athlete: 'atleta', celebrity: 'celebrity',
    politician: 'politiko', entrepreneur: 'negosyante', military: 'sundalo', royal: 'royalty',
    noble: 'noble', servant: 'katulong', unemployed: 'walang trabaho', retired: 'retirado', other: 'iba pa', unknown: ''
  },
  zh: {
    ceo: 'CEO', employee: '职员', student: '学生', professor: '教授', doctor: '医生',
    lawyer: '律师', artist: '艺术家', athlete: '运动员', celebrity: '名人',
    politician: '政治家', entrepreneur: '企业家', military: '军人', royal: '王室',
    noble: '贵族', servant: '仆人', unemployed: '无业', retired: '退休', other: '其他', unknown: ''
  },
  th: {
    ceo: 'CEO', employee: 'พนักงาน', student: 'นักเรียน', professor: 'ศาสตราจารย์', doctor: 'หมอ',
    lawyer: 'ทนายความ', artist: 'ศิลปิน', athlete: 'นักกีฬา', celebrity: 'คนดัง',
    politician: 'นักการเมือง', entrepreneur: 'ผู้ประกอบการ', military: 'ทหาร', royal: 'ราชวงศ์',
    noble: 'ขุนนาง', servant: 'คนรับใช้', unemployed: 'ว่างงาน', retired: 'เกษียณ', other: 'อื่นๆ', unknown: ''
  },
  hi: {
    ceo: 'CEO', employee: 'कर्मचारी', student: 'छात्र', professor: 'प्रोफेसर', doctor: 'डॉक्टर',
    lawyer: 'वकील', artist: 'कलाकार', athlete: 'खिलाड़ी', celebrity: 'सेलिब्रिटी',
    politician: 'राजनेता', entrepreneur: 'उद्यमी', military: 'सैनिक', royal: 'राजशाही',
    noble: 'कुलीन', servant: 'नौकर', unemployed: 'बेरोजगार', retired: 'सेवानिवृत्त', other: 'अन्य', unknown: ''
  },
  ru: {
    ceo: 'директор', employee: 'сотрудник', student: 'студент', professor: 'профессор', doctor: 'врач',
    lawyer: 'юрист', artist: 'художник', athlete: 'спортсмен', celebrity: 'знаменитость',
    politician: 'политик', entrepreneur: 'предприниматель', military: 'военный', royal: 'королевская семья',
    noble: 'дворянин', servant: 'слуга', unemployed: 'безработный', retired: 'пенсионер', other: 'другое', unknown: ''
  },
};

// V537.3: 캐릭터 관계 라벨 (10개 언어)
const RELATIONSHIP_LABELS: Record<string, Record<string, string>> = {
  ko: {
    ex_lover: '전 연인', rival: '라이벌', mentor: '스승', student: '제자', boss: '상사',
    subordinate: '부하', friend: '친구', enemy: '적', sibling: '형제자매', parent: '부모',
    child_rel: '자녀', spouse: '배우자', colleague: '동료', stranger: '낯선 사람', crush: '짝사랑',
    fiance: '약혼자', stepfamily: '의붓가족', inlaw: '시댁/처가', benefactor: '은인', protege: '제자', unknown: ''
  },
  en: {
    ex_lover: 'ex-lover', rival: 'rival', mentor: 'mentor', student: 'student', boss: 'boss',
    subordinate: 'subordinate', friend: 'friend', enemy: 'enemy', sibling: 'sibling', parent: 'parent',
    child_rel: 'child', spouse: 'spouse', colleague: 'colleague', stranger: 'stranger', crush: 'crush',
    fiance: 'fiancé', stepfamily: 'step-family', inlaw: 'in-law', benefactor: 'benefactor', protege: 'protégé', unknown: ''
  },
  jp: {
    ex_lover: '元恋人', rival: 'ライバル', mentor: '師匠', student: '弟子', boss: '上司',
    subordinate: '部下', friend: '友人', enemy: '敵', sibling: '兄弟姉妹', parent: '親',
    child_rel: '子供', spouse: '配偶者', colleague: '同僚', stranger: '他人', crush: '片思い',
    fiance: '婚約者', stepfamily: '義理の家族', inlaw: '義理の家族', benefactor: '恩人', protege: '弟子', unknown: ''
  },
  es: {
    ex_lover: 'ex amante', rival: 'rival', mentor: 'mentor', student: 'estudiante', boss: 'jefe',
    subordinate: 'subordinado', friend: 'amigo', enemy: 'enemigo', sibling: 'hermano/a', parent: 'padre/madre',
    child_rel: 'hijo/a', spouse: 'cónyuge', colleague: 'colega', stranger: 'extraño', crush: 'enamoramiento',
    fiance: 'prometido/a', stepfamily: 'familia política', inlaw: 'suegro/a', benefactor: 'benefactor', protege: 'protegido', unknown: ''
  },
  pt: {
    ex_lover: 'ex-amante', rival: 'rival', mentor: 'mentor', student: 'aluno', boss: 'chefe',
    subordinate: 'subordinado', friend: 'amigo', enemy: 'inimigo', sibling: 'irmão/irmã', parent: 'pai/mãe',
    child_rel: 'filho/a', spouse: 'cônjuge', colleague: 'colega', stranger: 'estranho', crush: 'paixonite',
    fiance: 'noivo/a', stepfamily: 'família adotiva', inlaw: 'sogro/a', benefactor: 'benfeitor', protege: 'protegido', unknown: ''
  },
  ph: {
    ex_lover: 'dating kasintahan', rival: 'karibal', mentor: 'guro', student: 'mag-aaral', boss: 'boss',
    subordinate: 'nasasakupan', friend: 'kaibigan', enemy: 'kaaway', sibling: 'kapatid', parent: 'magulang',
    child_rel: 'anak', spouse: 'asawa', colleague: 'katrabaho', stranger: 'estranghero', crush: 'crush',
    fiance: 'kasintahang may pangako', stepfamily: 'stepfamily', inlaw: 'biyenan', benefactor: 'tagatangkilik', protege: 'protégé', unknown: ''
  },
  zh: {
    ex_lover: '前任', rival: '竞争对手', mentor: '导师', student: '学生', boss: '老板',
    subordinate: '下属', friend: '朋友', enemy: '敌人', sibling: '兄弟姐妹', parent: '父母',
    child_rel: '孩子', spouse: '配偶', colleague: '同事', stranger: '陌生人', crush: '暗恋对象',
    fiance: '未婚夫/妻', stepfamily: '继亲', inlaw: '姻亲', benefactor: '恩人', protege: '门生', unknown: ''
  },
  th: {
    ex_lover: 'อดีตคนรัก', rival: 'คู่แข่ง', mentor: 'อาจารย์', student: 'ลูกศิษย์', boss: 'เจ้านาย',
    subordinate: 'ลูกน้อง', friend: 'เพื่อน', enemy: 'ศัตรู', sibling: 'พี่น้อง', parent: 'พ่อแม่',
    child_rel: 'ลูก', spouse: 'คู่สมรส', colleague: 'เพื่อนร่วมงาน', stranger: 'คนแปลกหน้า', crush: 'คนที่แอบชอบ',
    fiance: 'คู่หมั้น', stepfamily: 'ครอบครัวเลี้ยง', inlaw: 'ญาติทางแต่งงาน', benefactor: 'ผู้มีพระคุณ', protege: 'ลูกศิษย์', unknown: ''
  },
  hi: {
    ex_lover: 'पुराना प्रेमी', rival: 'प्रतिद्वंद्वी', mentor: 'गुरु', student: 'शिष्य', boss: 'बॉस',
    subordinate: 'अधीनस्थ', friend: 'दोस्त', enemy: 'दुश्मन', sibling: 'भाई-बहन', parent: 'माता-पिता',
    child_rel: 'बच्चा', spouse: 'पति/पत्नी', colleague: 'सहकर्मी', stranger: 'अजनबी', crush: 'क्रश',
    fiance: 'मंगेतर', stepfamily: 'सौतेला परिवार', inlaw: 'ससुराल', benefactor: 'उपकारी', protege: 'शिष्य', unknown: ''
  },
  ru: {
    ex_lover: 'бывший/ая', rival: 'соперник', mentor: 'наставник', student: 'ученик', boss: 'начальник',
    subordinate: 'подчинённый', friend: 'друг', enemy: 'враг', sibling: 'брат/сестра', parent: 'родитель',
    child_rel: 'ребёнок', spouse: 'супруг/а', colleague: 'коллега', stranger: 'незнакомец', crush: 'влюблённость',
    fiance: 'жених/невеста', stepfamily: 'сводная семья', inlaw: 'родственник по браку', benefactor: 'благодетель', protege: 'протеже', unknown: ''
  },
};

// V537.3: '나의 ~인' 수식어 (10개 언어)
const MY_RELATIONSHIP_PREFIX: Record<string, { prefix: string; suffix: string }> = {
  ko: { prefix: '나의 ', suffix: '인' },
  en: { prefix: 'my ', suffix: '' },
  jp: { prefix: '私の', suffix: 'である' },
  es: { prefix: 'mi ', suffix: '' },
  pt: { prefix: 'meu/minha ', suffix: '' },
  ph: { prefix: 'aking ', suffix: '' },
  zh: { prefix: '我的', suffix: '' },
  th: { prefix: '', suffix: ' ของฉัน' },
  hi: { prefix: 'मेरे/मेरी ', suffix: '' },
  ru: { prefix: 'мой/моя ', suffix: '' },
};

// V539.1: 스토리 역할 라벨
const STORY_ROLE_LABELS: Record<string, Record<string, string>> = {
  ko: { protagonist: '주인공', love_interest: '상대역', rival: '라이벌', supporting: '조연', unknown: '' },
  en: { protagonist: 'Lead', love_interest: 'Love Interest', rival: 'Rival', supporting: 'Supporting', unknown: '' },
  jp: { protagonist: '主人公', love_interest: '相手役', rival: 'ライバル', supporting: '脇役', unknown: '' },
  es: { protagonist: 'Protagonista', love_interest: 'Interés Amoroso', rival: 'Rival', supporting: 'Secundario', unknown: '' },
  pt: { protagonist: 'Protagonista', love_interest: 'Par Romântico', rival: 'Rival', supporting: 'Coadjuvante', unknown: '' },
  ph: { protagonist: 'Bida', love_interest: 'Kapareha', rival: 'Karibal', supporting: 'Suporta', unknown: '' },
  zh: { protagonist: '主角', love_interest: '对手戏', rival: '竞争者', supporting: '配角', unknown: '' },
  th: { protagonist: 'ตัวเอก', love_interest: 'คู่รัก', rival: 'คู่แข่ง', supporting: 'ตัวประกอบ', unknown: '' },
  hi: { protagonist: 'नायक', love_interest: 'प्रेम रुचि', rival: 'प्रतिद्वंद्वी', supporting: 'सहायक', unknown: '' },
  ru: { protagonist: 'Главный герой', love_interest: 'Любовный интерес', rival: 'Соперник', supporting: 'Второстепенный', unknown: '' },
};

// V645: "나" 캐릭터용 특별 설명 (다국어) - 완전한 문장으로 표시
const SELF_INSERT_DESCRIPTIONS: Record<string, string> = {
  ko: '주인공은 당신입니다. 당신의 이름을 입력하세요.',
  en: 'You are the protagonist. Enter your name.',
  jp: '主人公はあなたです。お名前を入力してください。',
  es: 'Tú eres el protagonista. Ingresa tu nombre.',
  pt: 'Você é o protagonista. Digite seu nome.',
  ph: 'Ikaw ang bida. Ilagay ang iyong pangalan.',
  zh: '你是主角。请输入你的名字。',
  th: 'คุณคือตัวเอก ใส่ชื่อของคุณ',
  hi: 'आप नायक हैं। अपना नाम दर्ज करें।',
  ru: 'Вы — главный герой. Введите ваше имя.',
};

// V645: 그룹 캐릭터용 특별 설명 템플릿 (다국어)
const GROUP_DESCRIPTIONS: Record<string, { female: string; male: string; mixed: string }> = {
  ko: { 
    female: '주인공으로 등장하는 여성 K-POP 그룹의 이름을 입력하세요',
    male: '주인공으로 등장하는 남성 K-POP 그룹의 이름을 입력하세요',
    mixed: '주인공으로 등장하는 K-POP 그룹의 이름을 입력하세요'
  },
  en: { 
    female: 'Enter the name of a female K-POP group',
    male: 'Enter the name of a male K-POP group',
    mixed: 'Enter the name of a K-POP group'
  },
  jp: { 
    female: '女性K-POPグループの名前を入力してください',
    male: '男性K-POPグループの名前を入力してください',
    mixed: 'K-POPグループの名前を入力してください'
  },
  es: { 
    female: 'Ingresa el nombre de un grupo femenino de K-POP',
    male: 'Ingresa el nombre de un grupo masculino de K-POP',
    mixed: 'Ingresa el nombre de un grupo de K-POP'
  },
  pt: { 
    female: 'Digite o nome de um grupo feminino de K-POP',
    male: 'Digite o nome de um grupo masculino de K-POP',
    mixed: 'Digite o nome de um grupo de K-POP'
  },
  ph: { 
    female: 'Ilagay ang pangalan ng babaeng K-POP group',
    male: 'Ilagay ang pangalan ng lalaking K-POP group',
    mixed: 'Ilagay ang pangalan ng K-POP group'
  },
  zh: { 
    female: '请输入女性K-POP组合的名称',
    male: '请输入男性K-POP组合的名称',
    mixed: '请输入K-POP组合的名称'
  },
  th: { 
    female: 'ใส่ชื่อวง K-POP หญิง',
    male: 'ใส่ชื่อวง K-POP ชาย',
    mixed: 'ใส่ชื่อวง K-POP'
  },
  hi: { 
    female: 'महिला K-POP समूह का नाम दर्ज करें',
    male: 'पुरुष K-POP समूह का नाम दर्ज करें',
    mixed: 'K-POP समूह का नाम दर्ज करें'
  },
  ru: { 
    female: 'Введите название женской K-POP группы',
    male: 'Введите название мужской K-POP группы',
    mixed: 'Введите название K-POP группы'
  },
};

function getCharacterDescription(char: CharacterMetadata, lang: string): string {
  // V645: "나" 캐릭터 특별 처리
  if (char.isSelfInsert) {
    return SELF_INSERT_DESCRIPTIONS[lang] || SELF_INSERT_DESCRIPTIONS['ko'];
  }
  
  // V645: 그룹 캐릭터 특별 처리
  if (char.isGroup) {
    const groupDescs = GROUP_DESCRIPTIONS[lang] || GROUP_DESCRIPTIONS['ko'];
    if (char.gender === 'female') return groupDescs.female;
    if (char.gender === 'male') return groupDescs.male;
    return groupDescs.mixed;
  }
  
  // V538.2: 드라이한 아키타입 규칙 - 폴백 순서: personaLabel → traitDescription → occupation
  const relationship = char.relationship;
  const hasRelationship = relationship && relationship !== 'unknown';
  
  // V538.2: 3단계 폴백 로직
  let roleLabel = char.personaLabel;
  
  if (!roleLabel) {
    // 폴백 1: traitDescription 사용 (괄호 안 설정)
    if (char.traitDescription && char.traitDescription.trim()) {
      roleLabel = char.traitDescription.trim();
    } else {
      // 폴백 2: 기본 직업군만 표시 (드라이하게)
      if (char.occupation && char.occupation !== 'unknown') {
        roleLabel = OCCUPATION_LABELS[lang]?.[char.occupation] || OCCUPATION_LABELS['en'][char.occupation] || '';
      } else {
        const CIVILIAN_LABELS: Record<string, string> = {
          ko: '민간인', en: 'civilian', jp: '民間人', es: 'civil', pt: 'civil',
          ph: 'sibilyan', zh: '平民', th: 'พลเรือน', hi: 'नागरिक', ru: 'гражданский'
        };
        roleLabel = CIVILIAN_LABELS[lang] || CIVILIAN_LABELS['en'];
      }
    }
  }
  
  // V539.1: 성별, 연령대 추가
  const genderLabel = char.gender ? (GENDER_LABELS[lang]?.[char.gender] || GENDER_LABELS['en'][char.gender] || '') : '';
  const rawAge = char.ageGroup || '';
  const AGE_KO_TO_KEY: Record<string, string> = {
    '10대': 'teen', '20대': '20s', '30대': '30s', '40대': '40s', '50대': '50s', '60대': '60s',
    '아이': 'child', '노인': 'elderly', '50대+': '50s'
  };
  const ageKey = AGE_KO_TO_KEY[rawAge] || rawAge;
  const ageGroupLabel = rawAge ? (AGE_LABELS[lang]?.[ageKey] || AGE_LABELS['en']?.[ageKey] || rawAge) : '';
  const storyRoleLabel = char.storyRole ? (STORY_ROLE_LABELS[lang]?.[char.storyRole] || STORY_ROLE_LABELS['en'][char.storyRole] || '') : '';
  
  // V539.1: 조합 형식 - "[스토리역할] 연령대 성별 personaLabel"
  // 예: "[주인공] 30대 남성 국가대표 축구 선수"
  const parts: string[] = [];
  if (storyRoleLabel) parts.push(`[${storyRoleLabel}]`);
  if (ageGroupLabel) parts.push(ageGroupLabel);
  if (genderLabel) parts.push(genderLabel);
  if (roleLabel) parts.push(roleLabel); // V539.1: 빈 값 방지
  
  // V537.3 + V538: 관계 정보와 조합 - "나의 {관계}인 {personaLabel}" 형식
  if (hasRelationship && roleLabel) {
    const relLabel = RELATIONSHIP_LABELS[lang]?.[relationship] || RELATIONSHIP_LABELS['en'][relationship] || '';
    const prefix = MY_RELATIONSHIP_PREFIX[lang]?.prefix || MY_RELATIONSHIP_PREFIX['en'].prefix;
    const suffix = MY_RELATIONSHIP_PREFIX[lang]?.suffix || MY_RELATIONSHIP_PREFIX['en'].suffix;
    if (relLabel) {
      return `${prefix}${relLabel}${suffix} ${parts.join(' ')}`;
    }
  }
  
  return parts.join(' ').trim() || '';
}

export function SummonBridge({ characterMetadata, onSummon, language = 'ko', authorName, storyTitle, storyId, referrerId, openingPreview }: SummonBridgeProps) {
  const [nameInputs, setNameInputs] = useState<Record<string, string>>({});
  const [showError, setShowError] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [previewExpanded, setPreviewExpanded] = useState(false);
  
  // V564: 엔터키로 다음 필드 이동을 위한 refs
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const submitButtonRef = useRef<HTMLButtonElement | null>(null);
  
  // 🚀 GA4: 이름 입력 시작 시간 추적
  const inputStartTimeRef = useRef<number>(Date.now());
  
  console.log("[CAST][BRIDGE_PROPS] openingLen=", (openingPreview || "").length);
  
  const t = useMemo(() => TRANSLATIONS[language] || TRANSLATIONS['ko'], [language]);
  
  const currentNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    characterMetadata.forEach(char => {
      const val = nameInputs[char.charKey]?.trim();
      if (val) {
        const key = char.charKey.replace(/^SLOT_/, '');
        map[key] = val;
      }
    });
    return map;
  }, [nameInputs, characterMetadata]);
  
  const displayedOpening = useMemo(() => {
    if (!openingPreview) return '';
    const hasNames = Object.keys(currentNameMap).length > 0;
    const result = replaceAliasTokens(openingPreview, hasNames ? currentNameMap : null, "AB");
    const mode = hasNames ? 'nameMap' : 'AB';
    console.log(`[CAST][OPENING_RENDER] mode=${mode} len=${result.length}`);
    return result;
  }, [openingPreview, currentNameMap]);
  
  // V537.2: 동적 헤더 문구 생성 (언어별 폴백 사용)
  const castingHeaderText = useMemo(() => {
    if (authorName && authorName.trim()) {
      return t.castingHeader.replace('{author}', authorName.trim());
    }
    return t.castingHeaderAnonymous;
  }, [t.castingHeader, t.castingHeaderAnonymous, authorName]);
  
  // V539.2: 랜덤 질문 캐싱 (렌더링 시 변경 방지)
  // V645: isSelfInsert, isGroup 특별 처리 추가
  const cachedQuestions = useMemo(() => {
    const questions: Record<string, string> = {};
    characterMetadata.forEach(char => {
      questions[char.charKey] = getRandomQuestion(
        char.storyRole, 
        language,
        char.isSelfInsert,
        char.isGroup
      );
    });
    return questions;
  }, [characterMetadata, language]);
  
  useEffect(() => {
    const initial: Record<string, string> = {};
    characterMetadata.forEach(char => {
      initial[char.charKey] = '';
    });
    setNameInputs(initial);
  }, [characterMetadata]);
  
  const handleInputChange = (charKey: string, value: string) => {
    setNameInputs(prev => ({ ...prev, [charKey]: value }));
    setShowError(false);
  };
  
  const handleSummon = () => {
    const allFilled = characterMetadata.every(char => nameInputs[char.charKey]?.trim());
    if (!allFilled) {
      setShowError(true);
      return;
    }
    
    // 🚀 GA4: character_name_entered 추적
    if ((window as any).gtag) {
      const inputTimeSeconds = Math.round((Date.now() - inputStartTimeRef.current) / 1000);
      (window as any).gtag('event', 'character_name_entered', {
        'summon_visitor_id': localStorage.getItem('summon_visitor_id'),
        'story_id': storyId || 'unknown',
        'referrer_id': referrerId || null,
        'name_input_time': inputTimeSeconds,
        'character_count': characterMetadata.length
      });
      console.log(`✅ [GA4] character_name_entered: ${inputTimeSeconds}s, ${characterMetadata.length} characters`);
    }
    
    onSummon(nameInputs);
  };
  
  // V564: 엔터키로 다음 입력 필드 이동 (한글 IME 조합 문제 해결)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      
      // 한글 IME 조합 중이면 무시 (조합 완료 후 처리)
      if (e.nativeEvent.isComposing) {
        return;
      }
      
      const nextIndex = index + 1;
      // 현재 필드를 blur해서 IME 조합 완료 후 다음 필드로 이동
      (e.target as HTMLInputElement).blur();
      
      setTimeout(() => {
        if (nextIndex < characterMetadata.length) {
          // 다음 필드로 포커스 이동
          inputRefs.current[nextIndex]?.focus();
        } else {
          // 마지막 필드에서는 제출 버튼으로 포커스 이동 (자동 실행 안함)
          submitButtonRef.current?.focus();
        }
      }, 10);
    }
  };
  
  const allFieldsFilled = characterMetadata.every(char => nameInputs[char.charKey]?.trim());
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto py-4">
      <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-purple-950/30 to-slate-950">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,_rgba(120,0,255,0.15),_transparent_70%)]" />
        <div className="absolute inset-0 overflow-hidden">
          {[...Array(50)].map((_, i) => (
            <motion.div
              key={i}
              className="absolute w-1 h-1 bg-purple-400/40 rounded-full"
              style={{
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
              }}
              animate={{
                opacity: [0.2, 0.8, 0.2],
                scale: [1, 1.5, 1],
              }}
              transition={{
                duration: 2 + Math.random() * 2,
                repeat: Infinity,
                delay: Math.random() * 2,
              }}
            />
          ))}
        </div>
      </div>
      
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-lg mx-4 p-8 rounded-2xl"
        style={{
          background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.95), rgba(30, 10, 60, 0.9))',
          boxShadow: '0 0 60px rgba(147, 51, 234, 0.3), 0 0 120px rgba(168, 85, 247, 0.15), inset 0 1px 0 rgba(255,255,255,0.1)',
          border: '1px solid rgba(147, 51, 234, 0.4)',
        }}
      >
        <div className="text-center mb-8">
          <motion.div
            animate={{ rotate: [0, 360] }}
            transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
            className="inline-block mb-4"
          >
            <Sparkles className="w-12 h-12 text-purple-400" style={{ filter: 'drop-shadow(0 0 10px rgba(168, 85, 247, 0.6))' }} />
          </motion.div>
          
          <h1 className="text-2xl font-bold mb-3"
            style={{
              background: 'linear-gradient(90deg, #c084fc, #e879f9, #f0abfc)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              textShadow: '0 0 30px rgba(168, 85, 247, 0.5)',
            }}
          >
            {t.title}
          </h1>
          <p className="text-purple-200 text-sm leading-relaxed px-4">{castingHeaderText}</p>
          
          {/* V539.3: 9명 초과 시 경고 메시지 */}
          {characterMetadata.length > 9 && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 px-4 py-2.5 bg-amber-500/20 border border-amber-500/40 rounded-lg"
            >
              <p className="text-amber-200 text-xs text-center font-medium">
                {t.characterLimitWarning}
              </p>
            </motion.div>
          )}
        </div>
        
        {displayedOpening && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mb-6 rounded-xl overflow-hidden"
            style={{
              background: 'rgba(88, 28, 135, 0.15)',
              border: '1px solid rgba(147, 51, 234, 0.25)',
            }}
            data-testid="opening-preview-section"
          >
            <div className="px-4 py-2.5 flex items-center justify-between"
              style={{ borderBottom: '1px solid rgba(147, 51, 234, 0.15)' }}
            >
              <span className="text-purple-300 text-xs font-medium tracking-wide">
                {t.openingPreview}
              </span>
            </div>
            <div className="px-4 py-3">
              <p className={`text-slate-300/90 text-sm leading-relaxed whitespace-pre-line ${!previewExpanded ? 'line-clamp-4' : ''}`}
                data-testid="opening-preview-text"
              >
                {displayedOpening}
              </p>
              {displayedOpening.length > 150 && (
                <button
                  onClick={() => setPreviewExpanded(prev => !prev)}
                  className="mt-2 text-purple-400 text-xs hover:text-purple-300 transition-colors flex items-center gap-1"
                  data-testid="opening-preview-toggle"
                >
                  {previewExpanded ? (
                    <><ChevronUp className="w-3 h-3" />{t.collapse}</>
                  ) : (
                    <><ChevronDown className="w-3 h-3" />{t.showMore}</>
                  )}
                </button>
              )}
            </div>
          </motion.div>
        )}
        
        <div className="space-y-4 mb-8">
          <AnimatePresence>
            {characterMetadata.map((char, index) => {
              const description = getCharacterDescription(char, language);
              return (
                <motion.div
                  key={char.charKey}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="relative"
                >
                  <div className="mb-2">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-purple-500 to-fuchsia-500 flex items-center justify-center text-white text-xs font-bold shadow-lg shadow-purple-500/30">
                        {index + 1}
                      </div>
                      <span className="text-purple-100 font-medium text-sm">
                        {description || `${t.defaultRole} ${index + 1}`}
                      </span>
                    </div>
                    <span className="text-purple-300/80 text-xs pl-9">
                      {cachedQuestions[char.charKey]}
                    </span>
                  </div>
                  
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-purple-400/60" />
                    <Input
                      ref={(el) => { inputRefs.current[index] = el; }}
                      value={nameInputs[char.charKey] || ''}
                      onChange={(e) => handleInputChange(char.charKey, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(e, index)}
                      placeholder={t.placeholder}
                      className="pl-10 bg-slate-900/60 border-purple-500/30 text-white placeholder:text-purple-300/40 focus:border-fuchsia-400 focus:ring-fuchsia-400/30 h-12 text-base rounded-xl transition-all duration-300"
                      style={{
                        boxShadow: nameInputs[char.charKey] ? '0 0 20px rgba(168, 85, 247, 0.2)' : 'none',
                      }}
                      data-testid={`input-summon-character-${index + 1}`}
                    />
                    {nameInputs[char.charKey] && (
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-gradient-to-r from-green-400 to-emerald-500 flex items-center justify-center"
                      >
                        <ChevronRight className="w-3 h-3 text-white" />
                      </motion.div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
        
        {showError && (
          <motion.p
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-red-400 text-sm text-center mb-4"
          >
            {t.fillAllFields}
          </motion.p>
        )}
        
        <motion.div
          onMouseEnter={() => setIsHovering(true)}
          onMouseLeave={() => setIsHovering(false)}
        >
          <Button
            ref={submitButtonRef}
            onClick={handleSummon}
            disabled={!allFieldsFilled}
            className="w-full h-14 text-lg font-bold rounded-xl transition-all duration-300 disabled:opacity-40"
            style={{
              background: allFieldsFilled
                ? 'linear-gradient(135deg, #9333ea, #c026d3, #a855f7)'
                : 'rgba(75, 85, 99, 0.5)',
              boxShadow: allFieldsFilled && isHovering
                ? '0 0 40px rgba(168, 85, 247, 0.6), 0 0 80px rgba(192, 38, 211, 0.3)'
                : allFieldsFilled
                  ? '0 0 20px rgba(168, 85, 247, 0.4)'
                  : 'none',
            }}
            data-testid="button-summon-submit"
          >
            <Wand2 className="w-5 h-5 mr-2" />
            {t.summonButton}
          </Button>
        </motion.div>
      </motion.div>
    </div>
  );
}
