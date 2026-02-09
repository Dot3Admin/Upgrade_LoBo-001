import { useState, useEffect, useCallback } from 'react';

export interface UserPersona {
  alias: string;
  description: string;
  personalityTraits: string[];
  updatedAt: string;
}

const STORAGE_KEY = 'mydelu_user_persona';
const PERSONA_CHANGE_EVENT = 'mydelu_persona_change';

const DEFAULT_PERSONA: UserPersona = {
  alias: '',
  description: '',
  personalityTraits: [],
  updatedAt: new Date().toISOString(),
};

export function useUserPersona() {
  const [persona, setPersonaState] = useState<UserPersona>(DEFAULT_PERSONA);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        setPersonaState({
          alias: parsed.alias || '',
          description: parsed.description || '',
          personalityTraits: Array.isArray(parsed.personalityTraits) ? parsed.personalityTraits : [],
          updatedAt: parsed.updatedAt || new Date().toISOString(),
        });
      }
    } catch (error) {
      console.error('[UserPersona] Failed to load from localStorage:', error);
    }
    setIsLoaded(true);

    const handlePersonaChange = (event: CustomEvent<UserPersona>) => {
      setPersonaState(event.detail);
    };

    window.addEventListener(PERSONA_CHANGE_EVENT, handlePersonaChange as EventListener);
    
    return () => {
      window.removeEventListener(PERSONA_CHANGE_EVENT, handlePersonaChange as EventListener);
    };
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
        window.dispatchEvent(new CustomEvent(PERSONA_CHANGE_EVENT, { detail: updated }));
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
      window.dispatchEvent(new CustomEvent(PERSONA_CHANGE_EVENT, { detail: DEFAULT_PERSONA }));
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
    if (persona.personalityTraits.length > 0) {
      personaText += `성향: ${persona.personalityTraits.join(', ')}\n`;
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

export function getUserPersonaFromStorage(): UserPersona | null {
  if (typeof window === 'undefined') return null;
  
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return {
        alias: parsed.alias || '',
        description: parsed.description || '',
        personalityTraits: Array.isArray(parsed.personalityTraits) ? parsed.personalityTraits : [],
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
    }
  } catch (error) {
    console.error('[UserPersona] Failed to read from localStorage:', error);
  }
  return null;
}
