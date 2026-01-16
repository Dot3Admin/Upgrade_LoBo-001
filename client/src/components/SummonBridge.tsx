import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, User, ChevronRight, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { CharacterMetadata } from '@shared/schema';

interface SummonBridgeProps {
  characterMetadata: CharacterMetadata[];
  onSummon: (nameMap: Record<string, string>) => void;
  language?: string;
  authorName?: string;
  storyTitle?: string;
}

const TRANSLATIONS: Record<string, {
  title: string;
  subtitle: string;
  castingHeader: string;
  castingQuestion: string;
  placeholder: string;
  summonButton: string;
  fillAllFields: string;
  defaultAuthor: string;
  defaultTitle: string;
  defaultRole: string;
}> = {
  ko: {
    title: '캐스팅 보드',
    subtitle: '이 이야기의 등장인물을 당신의 최애로 소환하세요',
    castingHeader: '작가 {author}님의 "{title}"을 읽기 전, 주인공들을 캐스팅해 주세요!',
    castingQuestion: '[{role}] 역할에는 어떤 최애를 캐스팅할까요?',
    placeholder: '이름을 입력하세요',
    summonButton: '🎬 캐스팅 완료하고 읽기',
    fillAllFields: '모든 캐릭터 이름을 입력해주세요',
    defaultAuthor: '작가',
    defaultTitle: '이 작품',
    defaultRole: '캐릭터',
  },
  en: {
    title: 'Casting Board',
    subtitle: 'Cast your favorites as the characters in this story',
    castingHeader: 'Before reading "{title}" by {author}, cast the protagonists!',
    castingQuestion: 'Who will you cast for the [{role}] role?',
    placeholder: 'Enter name',
    summonButton: '🎬 Complete Casting & Read',
    fillAllFields: 'Please fill in all character names',
    defaultAuthor: 'Author',
    defaultTitle: 'this story',
    defaultRole: 'Character',
  },
  jp: {
    title: 'キャスティングボード',
    subtitle: 'この物語の登場人物をあなたの推しでキャスティング',
    castingHeader: '作家{author}さんの「{title}」を読む前に、主人公たちをキャスティングしてください！',
    castingQuestion: '【{role}】の役には誰を推しでキャスティングしますか？',
    placeholder: '名前を入力',
    summonButton: '🎬 キャスティング完了して読む',
    fillAllFields: 'すべてのキャラクター名を入力してください',
    defaultAuthor: '作家',
    defaultTitle: 'この作品',
    defaultRole: 'キャラクター',
  },
  es: {
    title: 'Tablero de Casting',
    subtitle: 'Elige a tus favoritos como los personajes de esta historia',
    castingHeader: 'Antes de leer "{title}" de {author}, ¡elige a los protagonistas!',
    castingQuestion: '¿A quién elegirás para el rol de [{role}]?',
    placeholder: 'Ingresa el nombre',
    summonButton: '🎬 Completar Casting y Leer',
    fillAllFields: 'Por favor complete todos los nombres de los personajes',
    defaultAuthor: 'Autor',
    defaultTitle: 'esta historia',
    defaultRole: 'Personaje',
  },
  pt: {
    title: 'Quadro de Casting',
    subtitle: 'Escolha seus favoritos como os personagens desta história',
    castingHeader: 'Antes de ler "{title}" de {author}, escolha os protagonistas!',
    castingQuestion: 'Quem você vai escalar para o papel de [{role}]?',
    placeholder: 'Digite o nome',
    summonButton: '🎬 Completar Casting e Ler',
    fillAllFields: 'Por favor preencha todos os nomes dos personagens',
    defaultAuthor: 'Autor',
    defaultTitle: 'esta história',
    defaultRole: 'Personagem',
  },
  ph: {
    title: 'Casting Board',
    subtitle: 'I-cast ang iyong mga paborito bilang mga karakter sa kuwentong ito',
    castingHeader: 'Bago basahin ang "{title}" ni {author}, i-cast ang mga bida!',
    castingQuestion: 'Sino ang i-ca-cast mo para sa [{role}] role?',
    placeholder: 'Ilagay ang pangalan',
    summonButton: '🎬 Kumpletuhin ang Casting at Basahin',
    fillAllFields: 'Pakikompletuhin ang lahat ng pangalan ng karakter',
    defaultAuthor: 'May-akda',
    defaultTitle: 'ang kuwentong ito',
    defaultRole: 'Karakter',
  },
  zh: {
    title: '选角板',
    subtitle: '将你喜欢的人物选为这个故事的角色',
    castingHeader: '在阅读{author}的《{title}》之前，请为主角们选角！',
    castingQuestion: '【{role}】角色由谁来出演呢？',
    placeholder: '输入名字',
    summonButton: '🎬 完成选角并阅读',
    fillAllFields: '请填写所有角色名称',
    defaultAuthor: '作家',
    defaultTitle: '这部作品',
    defaultRole: '角色',
  },
  th: {
    title: 'กระดานคัดเลือกนักแสดง',
    subtitle: 'เลือกคนที่คุณชื่นชอบมาเป็นตัวละครในเรื่องนี้',
    castingHeader: 'ก่อนอ่าน "{title}" โดย {author} มาเลือกตัวเอกกันเถอะ!',
    castingQuestion: 'คุณจะเลือกใครมารับบท [{role}]?',
    placeholder: 'ใส่ชื่อ',
    summonButton: '🎬 เสร็จสิ้นการเลือกและอ่าน',
    fillAllFields: 'กรุณากรอกชื่อตัวละครทั้งหมด',
    defaultAuthor: 'ผู้เขียน',
    defaultTitle: 'เรื่องนี้',
    defaultRole: 'ตัวละคร',
  },
  hi: {
    title: 'कास्टिंग बोर्ड',
    subtitle: 'इस कहानी के पात्रों के रूप में अपने पसंदीदा को चुनें',
    castingHeader: '{author} की "{title}" पढ़ने से पहले, मुख्य पात्रों को कास्ट करें!',
    castingQuestion: '[{role}] भूमिका के लिए आप किसे कास्ट करेंगे?',
    placeholder: 'नाम दर्ज करें',
    summonButton: '🎬 कास्टिंग पूरी करें और पढ़ें',
    fillAllFields: 'कृपया सभी पात्रों के नाम भरें',
    defaultAuthor: 'लेखक',
    defaultTitle: 'यह कहानी',
    defaultRole: 'पात्र',
  },
  ru: {
    title: 'Доска кастинга',
    subtitle: 'Выберите своих любимцев на роли персонажей этой истории',
    castingHeader: 'Перед прочтением "{title}" от {author}, выберите главных героев!',
    castingQuestion: 'Кого вы выберете на роль [{role}]?',
    placeholder: 'Введите имя',
    summonButton: '🎬 Завершить кастинг и читать',
    fillAllFields: 'Пожалуйста, заполните все имена персонажей',
    defaultAuthor: 'Автор',
    defaultTitle: 'эту историю',
    defaultRole: 'Персонаж',
  },
};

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
    noble: '귀족', servant: '하인', unemployed: '무직', retired: '은퇴자', unknown: ''
  },
  en: {
    ceo: 'CEO', employee: 'employee', student: 'student', professor: 'professor', doctor: 'doctor',
    lawyer: 'lawyer', artist: 'artist', athlete: 'athlete', celebrity: 'celebrity',
    politician: 'politician', entrepreneur: 'entrepreneur', military: 'military', royal: 'royalty',
    noble: 'noble', servant: 'servant', unemployed: 'unemployed', retired: 'retired', unknown: ''
  },
  jp: {
    ceo: 'CEO', employee: '会社員', student: '学生', professor: '教授', doctor: '医師',
    lawyer: '弁護士', artist: 'アーティスト', athlete: 'アスリート', celebrity: '芸能人',
    politician: '政治家', entrepreneur: '起業家', military: '軍人', royal: '王族',
    noble: '貴族', servant: '使用人', unemployed: '無職', retired: '退職者', unknown: ''
  },
  es: {
    ceo: 'CEO', employee: 'empleado', student: 'estudiante', professor: 'profesor', doctor: 'médico',
    lawyer: 'abogado', artist: 'artista', athlete: 'atleta', celebrity: 'celebridad',
    politician: 'político', entrepreneur: 'empresario', military: 'militar', royal: 'realeza',
    noble: 'noble', servant: 'sirviente', unemployed: 'desempleado', retired: 'jubilado', unknown: ''
  },
  pt: {
    ceo: 'CEO', employee: 'funcionário', student: 'estudante', professor: 'professor', doctor: 'médico',
    lawyer: 'advogado', artist: 'artista', athlete: 'atleta', celebrity: 'celebridade',
    politician: 'político', entrepreneur: 'empresário', military: 'militar', royal: 'realeza',
    noble: 'nobre', servant: 'servo', unemployed: 'desempregado', retired: 'aposentado', unknown: ''
  },
  ph: {
    ceo: 'CEO', employee: 'empleyado', student: 'estudyante', professor: 'propesor', doctor: 'doktor',
    lawyer: 'abogado', artist: 'artista', athlete: 'atleta', celebrity: 'celebrity',
    politician: 'politiko', entrepreneur: 'negosyante', military: 'sundalo', royal: 'royalty',
    noble: 'noble', servant: 'katulong', unemployed: 'walang trabaho', retired: 'retirado', unknown: ''
  },
  zh: {
    ceo: 'CEO', employee: '职员', student: '学生', professor: '教授', doctor: '医生',
    lawyer: '律师', artist: '艺术家', athlete: '运动员', celebrity: '名人',
    politician: '政治家', entrepreneur: '企业家', military: '军人', royal: '王室',
    noble: '贵族', servant: '仆人', unemployed: '无业', retired: '退休', unknown: ''
  },
  th: {
    ceo: 'CEO', employee: 'พนักงาน', student: 'นักเรียน', professor: 'ศาสตราจารย์', doctor: 'หมอ',
    lawyer: 'ทนายความ', artist: 'ศิลปิน', athlete: 'นักกีฬา', celebrity: 'คนดัง',
    politician: 'นักการเมือง', entrepreneur: 'ผู้ประกอบการ', military: 'ทหาร', royal: 'ราชวงศ์',
    noble: 'ขุนนาง', servant: 'คนรับใช้', unemployed: 'ว่างงาน', retired: 'เกษียณ', unknown: ''
  },
  hi: {
    ceo: 'CEO', employee: 'कर्मचारी', student: 'छात्र', professor: 'प्रोफेसर', doctor: 'डॉक्टर',
    lawyer: 'वकील', artist: 'कलाकार', athlete: 'खिलाड़ी', celebrity: 'सेलिब्रिटी',
    politician: 'राजनेता', entrepreneur: 'उद्यमी', military: 'सैनिक', royal: 'राजशाही',
    noble: 'कुलीन', servant: 'नौकर', unemployed: 'बेरोजगार', retired: 'सेवानिवृत्त', unknown: ''
  },
  ru: {
    ceo: 'директор', employee: 'сотрудник', student: 'студент', professor: 'профессор', doctor: 'врач',
    lawyer: 'юрист', artist: 'художник', athlete: 'спортсмен', celebrity: 'знаменитость',
    politician: 'политик', entrepreneur: 'предприниматель', military: 'военный', royal: 'королевская семья',
    noble: 'дворянин', servant: 'слуга', unemployed: 'безработный', retired: 'пенсионер', unknown: ''
  },
};

function getCharacterDescription(char: CharacterMetadata, lang: string): string {
  const parts: string[] = [];
  
  if (char.ageGroup && char.ageGroup !== 'unknown') {
    parts.push(AGE_LABELS[lang]?.[char.ageGroup] || AGE_LABELS['en'][char.ageGroup] || '');
  }
  if (char.gender && char.gender !== 'unknown') {
    parts.push(GENDER_LABELS[lang]?.[char.gender] || GENDER_LABELS['en'][char.gender] || '');
  }
  if (char.occupation && char.occupation !== 'unknown') {
    parts.push(OCCUPATION_LABELS[lang]?.[char.occupation] || OCCUPATION_LABELS['en'][char.occupation] || '');
  }
  
  return parts.filter(Boolean).join(' ');
}

export function SummonBridge({ characterMetadata, onSummon, language = 'ko', authorName, storyTitle }: SummonBridgeProps) {
  const [nameInputs, setNameInputs] = useState<Record<string, string>>({});
  const [showError, setShowError] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  
  const t = useMemo(() => TRANSLATIONS[language] || TRANSLATIONS['ko'], [language]);
  
  // V537.2: 동적 헤더 문구 생성 (언어별 폴백 사용)
  const castingHeaderText = useMemo(() => {
    const author = authorName || t.defaultAuthor;
    const title = storyTitle || t.defaultTitle;
    return t.castingHeader
      .replace('{author}', author)
      .replace('{title}', title);
  }, [t.castingHeader, t.defaultAuthor, t.defaultTitle, authorName, storyTitle]);
  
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
    onSummon(nameInputs);
  };
  
  const allFieldsFilled = characterMetadata.every(char => nameInputs[char.charKey]?.trim());
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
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
        </div>
        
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
                  <div className="mb-2 flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-fuchsia-500 flex items-center justify-center text-white text-sm font-bold shadow-lg shadow-purple-500/30">
                      {index + 1}
                    </div>
                    <span className="text-purple-200 text-sm">
                      {t.castingQuestion.replace('{role}', description || `${t.defaultRole} ${index + 1}`)}
                    </span>
                  </div>
                  
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-purple-400/60" />
                    <Input
                      value={nameInputs[char.charKey] || ''}
                      onChange={(e) => handleInputChange(char.charKey, e.target.value)}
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
        
        <div className="mt-6 flex items-center justify-center gap-2">
          <img src="/mydelu-logo.png" alt="myDelu" className="h-6 opacity-50" />
        </div>
      </motion.div>
    </div>
  );
}
