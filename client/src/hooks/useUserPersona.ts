import { useState, useEffect, useCallback } from 'react';

export interface UserPersona {
  alias: string;
  description: string;
  updatedAt: string;
}

const STORAGE_KEY = 'mydelu_user_persona';

const DEFAULT_PERSONA: UserPersona = {
  alias: '',
  description: '',
  updatedAt: new Date().toISOString(),
};

export function useUserPersona() {
  const [persona, setPersonaState] = useState<UserPersona>(DEFAULT_PERSONA);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as UserPersona;
        setPersonaState(parsed);
      }
    } catch (error) {
      console.error('[UserPersona] Failed to load from localStorage:', error);
    }
    setIsLoaded(true);
  }, []);

  const setPersona = useCallback((updates: Partial<UserPersona>) => {
    setPersonaState(prev => {
      const updated: UserPersona = {
        ...prev,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch (error) {
        console.error('[UserPersona] Failed to save to localStorage:', error);
      }
      return updated;
    });
  }, []);

  const clearPersona = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      setPersonaState(DEFAULT_PERSONA);
    } catch (error) {
      console.error('[UserPersona] Failed to clear localStorage:', error);
    }
  }, []);

  const hasPersona = Boolean(persona.alias.trim());

  const getPersonaForAI = useCallback((): string => {
    if (!hasPersona) return '';
    
    let personaText = `[사용자 프로필 - "나(Me)"]\n`;
    personaText += `이름: ${persona.alias}\n`;
    if (persona.description.trim()) {
      personaText += `설명: ${persona.description}\n`;
    }
    return personaText;
  }, [persona, hasPersona]);

  return {
    persona,
    setPersona,
    clearPersona,
    hasPersona,
    isLoaded,
    getPersonaForAI,
  };
}

// 브라우저 환경에서만 작동 (서버 사이드에서는 null 반환)
export function getUserPersonaFromStorage(): UserPersona | null {
  if (typeof window === 'undefined') return null;
  
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored) as UserPersona;
    }
  } catch (error) {
    console.error('[UserPersona] Failed to read from localStorage:', error);
  }
  return null;
}
