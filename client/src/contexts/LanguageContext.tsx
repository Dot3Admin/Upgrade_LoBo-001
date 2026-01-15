import { createContext, useContext, useEffect, ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n';

export type Language = 'ko' | 'en' | 'jp' | 'es' | 'pt' | 'ph' | 'zh' | 'th' | 'hi' | 'ru';

interface LanguageContextType {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};

interface LanguageProviderProps {
  children: ReactNode;
}

export const LanguageProvider = ({ children }: LanguageProviderProps) => {
  const { i18n: i18nInstance } = useTranslation();
  const [language, setLanguageState] = useState<Language>(() => {
    const savedLang = localStorage.getItem('i18nextLng');
    const supportedLangs = ['ko', 'en', 'jp', 'es', 'pt', 'ph', 'zh', 'th', 'hi', 'ru'];
    if (savedLang && supportedLangs.includes(savedLang)) {
      return savedLang as Language;
    }
    return (i18nInstance.language || 'en') as Language;
  });

  // 🌐 V1: 초기화 시 localStorage 언어가 있으면 i18n도 동기화
  // 브라우저 언어보다 localStorage가 우선하도록 보장
  useEffect(() => {
    const savedLang = localStorage.getItem('i18nextLng');
    const supportedLangs = ['ko', 'en', 'jp', 'es', 'pt', 'ph', 'zh', 'th', 'hi', 'ru'];
    
    if (savedLang && supportedLangs.includes(savedLang) && i18nInstance.language !== savedLang) {
      console.log(`[🌐 Language] Syncing i18n to localStorage language: ${savedLang} (was: ${i18nInstance.language})`);
      i18nInstance.changeLanguage(savedLang);
    }
  }, []); // 마운트 시 1회만 실행

  const setLanguage = (newLanguage: Language) => {
    i18nInstance.changeLanguage(newLanguage);
    setLanguageState(newLanguage);
  };

  const t = (key: string, params?: Record<string, any>): string => {
    if (key.includes(':')) {
      const [namespace, ...restParts] = key.split(':');
      const actualKey = restParts.join(':');
      return i18nInstance.t(actualKey, { ...params, ns: namespace });
    }
    
    const parts = key.split('.');
    if (parts.length < 2) {
      return i18nInstance.t(key, { ...params, ns: 'common' });
    }
    
    const namespace = parts[0];
    const actualKey = parts.slice(1).join('.');
    
    return i18nInstance.t(actualKey, { ...params, ns: namespace });
  };

  useEffect(() => {
    const handleLanguageChange = (lng: string) => {
      document.documentElement.lang = lng;
      setLanguageState(lng as Language);
    };

    i18nInstance.on('languageChanged', handleLanguageChange);
    
    const currentLang = i18nInstance.language;
    if (currentLang && currentLang !== language) {
      setLanguageState(currentLang as Language);
    }

    return () => {
      i18nInstance.off('languageChanged', handleLanguageChange);
    };
  }, [i18nInstance, language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};
