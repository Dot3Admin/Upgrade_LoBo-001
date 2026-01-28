import { useState, useEffect, useRef, KeyboardEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X, Plus, Users } from 'lucide-react';

const STORAGE_KEY = 'mydelu_character_onboarding_completed';
const ALPHA_STORAGE_KEY = 'mydelu_alpha_onboarding_completed';
const STORY_CREATED_KEY = 'mydelu_story_created';

interface CharacterOnboardingModalProps {
  language: string;
  onComplete: (characters: string[], isFirstVisit: boolean) => void;
}

type SupportedLanguage = 'ko' | 'en' | 'jp' | 'zh' | 'es' | 'pt' | 'th' | 'hi' | 'ru' | 'ph';

interface OnboardingTexts {
  welcome_subtitle: string;
  instruction: string;
  placeholder: string;
  min_characters: string;
  autofill_button: string;
  skip_button: string;
}

const translations: Record<SupportedLanguage, OnboardingTexts> = {
  ko: {
    welcome_subtitle: "당신의 상상을 현실로",
    instruction: "이야기에 등장할 인물 이름을 적어주세요",
    placeholder: "인물 이름 입력 후 Enter",
    min_characters: "2명 이상 입력하면 AI가 도와드려요",
    autofill_button: "AI로 설정 채우기",
    skip_button: "건너뛰기",
  },
  en: {
    welcome_subtitle: "Turn your imagination into reality",
    instruction: "Enter the names of characters for your story",
    placeholder: "Type a name and press Enter",
    min_characters: "Add 2 or more characters for AI assistance",
    autofill_button: "Auto-fill with AI",
    skip_button: "Skip",
  },
  jp: {
    welcome_subtitle: "あなたの想像を現実に",
    instruction: "物語に登場するキャラクターの名前を入力してください",
    placeholder: "名前を入力してEnter",
    min_characters: "2人以上入力するとAIがお手伝いします",
    autofill_button: "AIで設定を埋める",
    skip_button: "スキップ",
  },
  zh: {
    welcome_subtitle: "将你的想象变为现实",
    instruction: "请输入故事中角色的名字",
    placeholder: "输入名字后按回车",
    min_characters: "输入2个以上角色，AI将为您提供帮助",
    autofill_button: "AI自动填充",
    skip_button: "跳过",
  },
  es: {
    welcome_subtitle: "Convierte tu imaginación en realidad",
    instruction: "Escribe los nombres de los personajes de tu historia",
    placeholder: "Escribe un nombre y presiona Enter",
    min_characters: "Agrega 2 o más personajes para asistencia de IA",
    autofill_button: "Autocompletar con IA",
    skip_button: "Omitir",
  },
  pt: {
    welcome_subtitle: "Transforme sua imaginação em realidade",
    instruction: "Digite os nomes dos personagens da sua história",
    placeholder: "Digite um nome e pressione Enter",
    min_characters: "Adicione 2 ou mais personagens para assistência de IA",
    autofill_button: "Preencher com IA",
    skip_button: "Pular",
  },
  th: {
    welcome_subtitle: "เปลี่ยนจินตนาการของคุณให้เป็นจริง",
    instruction: "กรอกชื่อตัวละครสำหรับเรื่องราวของคุณ",
    placeholder: "พิมพ์ชื่อแล้วกด Enter",
    min_characters: "เพิ่ม 2 ตัวละครขึ้นไปเพื่อรับความช่วยเหลือจาก AI",
    autofill_button: "กรอกอัตโนมัติด้วย AI",
    skip_button: "ข้าม",
  },
  hi: {
    welcome_subtitle: "अपनी कल्पना को वास्तविकता में बदलें",
    instruction: "अपनी कहानी के पात्रों के नाम दर्ज करें",
    placeholder: "नाम टाइप करें और Enter दबाएं",
    min_characters: "AI सहायता के लिए 2 या अधिक पात्र जोड़ें",
    autofill_button: "AI से भरें",
    skip_button: "छोड़ें",
  },
  ru: {
    welcome_subtitle: "Превратите воображение в реальность",
    instruction: "Введите имена персонажей для вашей истории",
    placeholder: "Введите имя и нажмите Enter",
    min_characters: "Добавьте 2+ персонажей для помощи ИИ",
    autofill_button: "Заполнить с ИИ",
    skip_button: "Пропустить",
  },
  ph: {
    welcome_subtitle: "Gawing totoo ang iyong imahinasyon",
    instruction: "Ilagay ang mga pangalan ng karakter para sa iyong kwento",
    placeholder: "I-type ang pangalan at pindutin ang Enter",
    min_characters: "Magdagdag ng 2 o higit pang karakter para sa tulong ng AI",
    autofill_button: "Auto-fill gamit ang AI",
    skip_button: "Laktawan",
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

export function CharacterOnboardingModal({ language, onComplete }: CharacterOnboardingModalProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [characters, setCharacters] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  
  const mappedLang = mapLanguageCode(language);
  const t = translations[mappedLang];

  useEffect(() => {
    const alphaCompleted = localStorage.getItem(ALPHA_STORAGE_KEY);
    const characterOnboardingCompleted = localStorage.getItem(STORAGE_KEY);
    
    // V609: Alpha 온보딩 의존성 제거 - 첫 방문자 바로 표시
    if (!characterOnboardingCompleted) {
      const timer = setTimeout(() => {
        setIsVisible(true);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleAddCharacter = () => {
    const trimmed = inputValue.trim();
    if (trimmed && !characters.includes(trimmed)) {
      setCharacters(prev => [...prev, trimmed]);
      setInputValue('');
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddCharacter();
    }
  };

  const handleRemoveCharacter = (name: string) => {
    setCharacters(prev => prev.filter(c => c !== name));
  };

  const handleAutofill = () => {
    const isFirstVisit = !localStorage.getItem(STORY_CREATED_KEY);
    localStorage.setItem(STORAGE_KEY, 'true');
    setIsVisible(false);
    onComplete(characters, isFirstVisit);
  };

  const handleSkip = () => {
    const isFirstVisit = !localStorage.getItem(STORY_CREATED_KEY);
    localStorage.setItem(STORAGE_KEY, 'true');
    setIsVisible(false);
    onComplete([], isFirstVisit);
  };

  const canAutofill = characters.length >= 2;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[9998] flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.85)' }}
        >
          <div 
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage: `
                radial-gradient(circle at 30% 30%, rgba(168, 85, 247, 0.15) 0%, transparent 50%),
                radial-gradient(circle at 70% 70%, rgba(192, 132, 252, 0.15) 0%, transparent 50%)
              `,
            }}
          />

          <motion.div
            initial={{ scale: 0.9, y: 30, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, y: 30, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative w-full max-w-lg rounded-2xl"
            style={{
              background: 'linear-gradient(180deg, rgba(30, 27, 45, 0.98) 0%, rgba(20, 18, 35, 0.99) 100%)',
              backdropFilter: 'blur(24px)',
              border: '1px solid rgba(168, 85, 247, 0.25)',
              boxShadow: '0 0 60px rgba(168, 85, 247, 0.2), 0 0 120px rgba(139, 92, 246, 0.1)',
            }}
          >
            <div className="p-6">
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="text-center mb-6"
              >
                <div className="flex justify-center mb-3">
                  <div className="w-14 h-14 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
                    <Users className="w-7 h-7 text-white" />
                  </div>
                </div>
                
                <p 
                  className="text-lg font-medium mb-2"
                  style={{ 
                    background: 'linear-gradient(135deg, #e9d5ff 0%, #c084fc 50%, #a855f7 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  {t.welcome_subtitle}
                </p>
                
                <p className="text-slate-300 text-sm">
                  {t.instruction}
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="space-y-4"
              >
                <div className="flex gap-2">
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={t.placeholder}
                    className="flex-1 px-4 py-3 rounded-xl bg-slate-800/50 border border-slate-600/50 text-white placeholder-slate-400 focus:outline-none focus:border-purple-500/50 transition-colors"
                    data-testid="input-character-name"
                  />
                  <button
                    type="button"
                    onClick={handleAddCharacter}
                    disabled={!inputValue.trim()}
                    className="px-4 py-3 rounded-xl bg-slate-700/50 border border-slate-600/50 text-slate-300 hover:bg-slate-600/50 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                    data-testid="button-add-character"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>

                {characters.length > 0 && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="flex flex-wrap gap-2"
                  >
                    {characters.map((char, idx) => (
                      <motion.div
                        key={char}
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-500/20 border border-purple-500/30 text-purple-200"
                      >
                        <span className="text-sm">{char}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveCharacter(char)}
                          className="p-0.5 rounded-full hover:bg-purple-500/30 transition-colors"
                          data-testid={`button-remove-character-${idx}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </motion.div>
                    ))}
                  </motion.div>
                )}

                <p className="text-xs text-slate-400 text-center">
                  {t.min_characters}
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="flex gap-3 mt-6"
              >
                <button
                  type="button"
                  onClick={handleSkip}
                  className="px-5 py-3 rounded-xl border border-slate-600/50 text-slate-300 hover:bg-slate-700/50 transition-all text-sm font-medium"
                  data-testid="button-skip-onboarding"
                >
                  {t.skip_button}
                </button>
                
                <motion.button
                  type="button"
                  onClick={handleAutofill}
                  disabled={!canAutofill}
                  whileHover={canAutofill ? { scale: 1.02 } : {}}
                  whileTap={canAutofill ? { scale: 0.98 } : {}}
                  className="flex-1 px-5 py-3 rounded-xl font-medium text-sm transition-all duration-300 flex items-center justify-center gap-2"
                  style={{
                    background: canAutofill 
                      ? 'linear-gradient(135deg, #9333ea 0%, #a855f7 50%, #c026d3 100%)'
                      : 'rgba(100, 100, 120, 0.3)',
                    color: canAutofill ? '#FFFFFF' : 'rgba(200, 200, 210, 0.5)',
                    boxShadow: canAutofill 
                      ? '0 0 25px rgba(168, 85, 247, 0.4)'
                      : 'none',
                    cursor: canAutofill ? 'pointer' : 'not-allowed',
                  }}
                  data-testid="button-autofill-ai"
                >
                  <Sparkles className="w-4 h-4" />
                  {t.autofill_button}
                </motion.button>
              </motion.div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
