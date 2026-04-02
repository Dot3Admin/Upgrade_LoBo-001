export const SERVICE_DESCRIPTORS: Record<string, string> = {
  kr: '인터랙티브 AI 팬픽 & 스토리 시뮬레이션',
  ko: '인터랙티브 AI 팬픽 & 스토리 시뮬레이션',
  us: 'Interactive AI Fan-fic & Story Simulation',
  en: 'Interactive AI Fan-fic & Story Simulation',
  jp: 'インタラクティブAIファンフィクション＆ストーリーシミュレーション',
  ja: 'インタラクティブAIファンフィクション＆ストーリーシミュレーション',
  es: 'Simulación interactiva de IA para fan-fiction e historias',
  pt: 'Simulação interativa de IA para fan-fiction e histórias',
  ph: 'Interactive AI Fan-fic at Story Simulation',
  tl: 'Interactive AI Fan-fic at Story Simulation',
  cn: '互动AI同人小说与故事模拟',
  zh: '互动AI同人小说与故事模拟',
  th: 'การจำลองแฟนฟิคและเรื่องราวแบบโต้ตอบด้วย AI',
  in: 'इंटरैक्टिव AI फैन-फिक और स्टोरी सिमुलेशन',
  hi: 'इंटरैक्टिव AI फैन-फिक और स्टोरी सिमुलेशन',
  ru: 'Интерактивная AI-симуляция фанфиков и историй',
};

export const getServiceDescriptor = (): string => {
  const savedCountry = typeof window !== 'undefined' ? localStorage.getItem('selectedCountry') : null;
  if (savedCountry && SERVICE_DESCRIPTORS[savedCountry]) {
    return SERVICE_DESCRIPTORS[savedCountry];
  }
  const browserLang = typeof navigator !== 'undefined' ? navigator.language.split('-')[0].toLowerCase() : 'en';
  return SERVICE_DESCRIPTORS[browserLang] || SERVICE_DESCRIPTORS['en'];
};
