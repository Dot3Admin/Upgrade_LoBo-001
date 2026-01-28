import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Home, BookOpen, Loader2 } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';

const STORY_CREATED_KEY = 'mydelu_story_created';

type SupportedLanguage = 'ko' | 'en' | 'jp' | 'zh' | 'es' | 'pt' | 'th' | 'hi' | 'ru' | 'ph';

interface FirstVisitStoryViewProps {
  characters: string[];
  language: string;
  onGoHome: () => void;
}

interface Translations {
  generating: string;
  story_title: string;
  go_home_hint: string;
  go_home_button: string;
  chapter: string;
}

const translations: Record<SupportedLanguage, Translations> = {
  ko: {
    generating: "당신만의 이야기를 만들고 있어요...",
    story_title: "첫 번째 이야기",
    go_home_hint: "직접 설정을 바꾸고 싶다면?",
    go_home_button: "홈페이지로 가기",
    chapter: "제1장",
  },
  en: {
    generating: "Creating your unique story...",
    story_title: "Your First Story",
    go_home_hint: "Want to customize your settings?",
    go_home_button: "Go to Homepage",
    chapter: "Chapter 1",
  },
  jp: {
    generating: "あなただけの物語を作成中...",
    story_title: "最初の物語",
    go_home_hint: "設定を変更したい場合は？",
    go_home_button: "ホームページへ",
    chapter: "第1章",
  },
  zh: {
    generating: "正在为您创作专属故事...",
    story_title: "您的第一个故事",
    go_home_hint: "想要自定义设置？",
    go_home_button: "前往主页",
    chapter: "第一章",
  },
  es: {
    generating: "Creando tu historia única...",
    story_title: "Tu Primera Historia",
    go_home_hint: "¿Quieres personalizar la configuración?",
    go_home_button: "Ir al Inicio",
    chapter: "Capítulo 1",
  },
  pt: {
    generating: "Criando sua história única...",
    story_title: "Sua Primeira História",
    go_home_hint: "Quer personalizar as configurações?",
    go_home_button: "Ir para Início",
    chapter: "Capítulo 1",
  },
  th: {
    generating: "กำลังสร้างเรื่องราวเฉพาะของคุณ...",
    story_title: "เรื่องราวแรกของคุณ",
    go_home_hint: "ต้องการปรับแต่งการตั้งค่า?",
    go_home_button: "ไปหน้าแรก",
    chapter: "บทที่ 1",
  },
  hi: {
    generating: "आपकी अनोखी कहानी बना रहे हैं...",
    story_title: "आपकी पहली कहानी",
    go_home_hint: "सेटिंग्स बदलना चाहते हैं?",
    go_home_button: "होमपेज पर जाएं",
    chapter: "अध्याय 1",
  },
  ru: {
    generating: "Создаём вашу уникальную историю...",
    story_title: "Ваша Первая История",
    go_home_hint: "Хотите изменить настройки?",
    go_home_button: "На главную",
    chapter: "Глава 1",
  },
  ph: {
    generating: "Ginagawa ang iyong natatanging kwento...",
    story_title: "Ang Iyong Unang Kwento",
    go_home_hint: "Gusto mo bang i-customize ang settings?",
    go_home_button: "Pumunta sa Homepage",
    chapter: "Kabanata 1",
  },
};

function mapLanguageCode(lang: string): SupportedLanguage {
  const langMap: Record<string, SupportedLanguage> = {
    ko: 'ko',
    en: 'en',
    jp: 'jp',
    ja: 'jp',
    zh: 'zh',
    'zh-CN': 'zh',
    'zh-TW': 'zh',
    es: 'es',
    'es-ES': 'es',
    pt: 'pt',
    'pt-PT': 'pt',
    th: 'th',
    hi: 'hi',
    ru: 'ru',
    ph: 'ph',
    fil: 'ph',
  };
  return langMap[lang] || 'en';
}

export function FirstVisitStoryView({ characters, language, onGoHome }: FirstVisitStoryViewProps) {
  const [isGenerating, setIsGenerating] = useState(true);
  const [storyContent, setStoryContent] = useState('');
  const [storyTitle, setStoryTitle] = useState('');
  const storyContainerRef = useRef<HTMLDivElement>(null);
  
  const mappedLang = mapLanguageCode(language);
  const t = translations[mappedLang];

  useEffect(() => {
    generateExtendedStory();
  }, []);

  const generateExtendedStory = async () => {
    setIsGenerating(true);
    
    try {
      const genrePresets = {
        romance: { tone: 'romantic', style: 'descriptive', plot: 'confession', trope: 'childhood_friends' },
        fanfic: { tone: 'fluff', style: 'dialogue', plot: 'slice_of_life', trope: 'hurt_comfort' },
      };
      
      const preset = genrePresets.romance;
      
      const response = await apiRequest('POST', '/api/scenario/ai-recommend', {
        characters: characters,
        genre: 'romance',
        languageCode: mappedLang === 'jp' ? 'ja' : mappedLang,
        tone: preset.tone,
        style: preset.style,
        plot: preset.plot,
        trope: preset.trope,
        extendedLength: true,
        sceneCount: 3,
      });

      const data = await response.json();

      if (data && data.content) {
        setStoryContent(data.content);
        setStoryTitle(data.title || t.story_title);
        localStorage.setItem(STORY_CREATED_KEY, 'true');
      } else {
        const fallbackStory = generateFallbackStory(characters, mappedLang);
        setStoryContent(fallbackStory);
        setStoryTitle(t.story_title);
        localStorage.setItem(STORY_CREATED_KEY, 'true');
      }
    } catch (error) {
      console.error('[V609] Story generation error:', error);
      const fallbackStory = generateFallbackStory(characters, mappedLang);
      setStoryContent(fallbackStory);
      setStoryTitle(t.story_title);
      localStorage.setItem(STORY_CREATED_KEY, 'true');
    } finally {
      setIsGenerating(false);
    }
  };

  const generateFallbackStory = (chars: string[], lang: SupportedLanguage): string => {
    const char1 = chars[0] || 'Character 1';
    const char2 = chars[1] || 'Character 2';
    
    const templates: Record<SupportedLanguage, string> = {
      ko: `${char1}과(와) ${char2}의 이야기가 시작됩니다.\n\n어느 화창한 봄날, ${char1}은(는) 평소와 다름없이 카페에 앉아 있었습니다. 창밖으로 벚꽃이 흩날리는 것을 바라보며, 문득 ${char2}을(를) 떠올렸습니다.\n\n"오늘도 만날 수 있을까..."\n\n그 순간, 카페 문이 열리며 ${char2}이(가) 들어왔습니다.`,
      en: `The story of ${char1} and ${char2} begins.\n\nOn a beautiful spring day, ${char1} sat in a café as usual. Watching cherry blossoms drift outside the window, they suddenly thought of ${char2}.\n\n"I wonder if we'll meet today..."\n\nJust then, the café door opened and ${char2} walked in.`,
      jp: `${char1}と${char2}の物語が始まります。\n\nある晴れた春の日、${char1}はいつものようにカフェに座っていました。窓の外で桜が舞うのを眺めながら、ふと${char2}のことを思い出しました。\n\n「今日も会えるかな...」\n\nその瞬間、カフェのドアが開き、${char2}が入ってきました。`,
      zh: `${char1}和${char2}的故事开始了。\n\n在一个美丽的春日，${char1}像往常一样坐在咖啡馆里。望着窗外飘落的樱花，突然想起了${char2}。\n\n"今天能见到吗..."\n\n就在这时，咖啡馆的门打开了，${char2}走了进来。`,
      es: `La historia de ${char1} y ${char2} comienza.\n\nEn un hermoso día de primavera, ${char1} estaba sentado en una cafetería como de costumbre. Mirando los pétalos de cerezo que caían fuera de la ventana, de repente pensó en ${char2}.\n\n"Me pregunto si nos encontraremos hoy..."\n\nJusto entonces, la puerta de la cafetería se abrió y ${char2} entró.`,
      pt: `A história de ${char1} e ${char2} começa.\n\nEm um lindo dia de primavera, ${char1} estava sentado em um café como de costume. Observando as flores de cerejeira caindo pela janela, de repente pensou em ${char2}.\n\n"Será que vamos nos encontrar hoje..."\n\nNesse momento, a porta do café se abriu e ${char2} entrou.`,
      th: `เรื่องราวของ ${char1} และ ${char2} เริ่มต้นขึ้น\n\nในวันฤดูใบไม้ผลิที่สวยงาม ${char1} นั่งอยู่ในคาเฟ่ตามปกติ มองดูกลีบซากุระที่ปลิวอยู่นอกหน้าต่าง ทันใดนั้นก็นึกถึง ${char2}\n\n"วันนี้จะได้เจอกันไหมนะ..."\n\nในขณะนั้นเอง ประตูคาเฟ่ก็เปิดออก และ ${char2} ก็เดินเข้ามา`,
      hi: `${char1} और ${char2} की कहानी शुरू होती है।\n\nएक सुंदर वसंत के दिन, ${char1} हमेशा की तरह एक कैफे में बैठा था। खिड़की के बाहर गिरते चेरी ब्लॉसम को देखते हुए, अचानक ${char2} की याद आ गई।\n\n"क्या आज मिलेंगे..."\n\nउसी समय, कैफे का दरवाजा खुला और ${char2} अंदर आया।`,
      ru: `История ${char1} и ${char2} начинается.\n\nВ прекрасный весенний день ${char1} сидел в кафе, как обычно. Наблюдая за падающими лепестками сакуры за окном, вдруг подумал о ${char2}.\n\n"Интересно, встретимся ли мы сегодня..."\n\nВ этот момент дверь кафе открылась, и вошёл ${char2}.`,
      ph: `Nagsisimula ang kwento nina ${char1} at ${char2}.\n\nSa isang magandang araw ng tagsibol, nakaupo si ${char1} sa isang cafe tulad ng dati. Habang pinapanood ang mga talulot ng cherry blossom na nahuhulog sa labas ng bintana, bigla niyang naisip si ${char2}.\n\n"Kaya ba natin magkita ngayon..."\n\nSa sandaling iyon, bumukas ang pinto ng cafe at pumasok si ${char2}.`,
    };
    
    return templates[lang] || templates.en;
  };

  const handleGoHome = () => {
    localStorage.setItem(STORY_CREATED_KEY, 'true');
    onGoHome();
  };

  return (
    <div className="fixed inset-0 z-[9997] flex flex-col bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 overflow-hidden">
      <div 
        className="absolute inset-0 opacity-10"
        style={{
          backgroundImage: `
            radial-gradient(circle at 20% 20%, rgba(168, 85, 247, 0.2) 0%, transparent 40%),
            radial-gradient(circle at 80% 80%, rgba(236, 72, 153, 0.2) 0%, transparent 40%)
          `,
        }}
      />

      <AnimatePresence mode="wait">
        {isGenerating ? (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col items-center justify-center p-6"
          >
            <motion.div
              animate={{ 
                scale: [1, 1.1, 1],
                rotate: [0, 180, 360],
              }}
              transition={{ 
                duration: 2,
                repeat: Infinity,
                ease: "easeInOut"
              }}
              className="w-20 h-20 mb-6"
            >
              <div className="w-full h-full rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
                <Sparkles className="w-10 h-10 text-white" />
              </div>
            </motion.div>
            
            <motion.p
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 2, repeat: Infinity }}
              className="text-lg text-purple-200 text-center"
            >
              {t.generating}
            </motion.p>
          </motion.div>
        ) : (
          <motion.div
            key="story"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex-1 flex flex-col overflow-hidden"
          >
            <div className="flex-shrink-0 p-6 pb-4 text-center border-b border-slate-700/50">
              <div className="flex items-center justify-center gap-2 mb-2">
                <BookOpen className="w-5 h-5 text-purple-400" />
                <span className="text-sm text-purple-300">{t.chapter}</span>
              </div>
              <h1 
                className="text-2xl font-bold"
                style={{
                  background: 'linear-gradient(135deg, #e9d5ff 0%, #c084fc 50%, #a855f7 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                {storyTitle}
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                {characters.join(' & ')}
              </p>
            </div>

            <div 
              ref={storyContainerRef}
              className="flex-1 overflow-y-auto px-6 py-8"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3, duration: 0.5 }}
                className="max-w-2xl mx-auto"
              >
                <div className="prose prose-invert prose-lg max-w-none">
                  {storyContent.split('\n').map((paragraph, idx) => (
                    <motion.p
                      key={idx}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3 + idx * 0.1, duration: 0.3 }}
                      className="text-slate-200 leading-relaxed mb-4 text-base"
                    >
                      {paragraph}
                    </motion.p>
                  ))}
                </div>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1, duration: 0.5 }}
              className="flex-shrink-0 p-6 border-t border-slate-700/50 bg-slate-900/80 backdrop-blur-sm"
            >
              <div className="max-w-2xl mx-auto text-center">
                <p className="text-sm text-slate-400 mb-3">{t.go_home_hint}</p>
                <button
                  onClick={handleGoHome}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-medium text-white transition-all duration-300 hover:scale-105"
                  style={{
                    background: 'linear-gradient(135deg, #9333ea 0%, #a855f7 50%, #c026d3 100%)',
                    boxShadow: '0 0 25px rgba(168, 85, 247, 0.4)',
                  }}
                  data-testid="button-go-home"
                >
                  <Home className="w-4 h-4" />
                  {t.go_home_button}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
