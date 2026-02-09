import { useState, useEffect, useCallback } from 'react';

export interface UnlockState {
  nextAt: number;
  totalCreated: number;
}

export interface UserPersona {
  alias: string;
  description: string;
  personalityTraits: string[];
  createdAt: number;
  updatedAt: number;
  unlock: UnlockState;
}

const STORAGE_KEY = 'myDeluPrefs';
const OLD_STORAGE_KEY = 'mydelu_user_persona';
const PERSONA_CHANGE_EVENT = 'mydelu_persona_change';

const BASE_TRAITS_ALLOWED = 3;

const UNLOCK_THRESHOLDS = [1, 6, 16, 36, 71];
const UNLOCK_REPEAT_INTERVAL = 50;

const DEFAULT_PERSONA: UserPersona = {
  alias: '',
  description: '',
  personalityTraits: [],
  createdAt: 0,
  updatedAt: 0,
  unlock: { nextAt: 1, totalCreated: 0 },
};

export function getMaxTraitsAllowed(totalCreated: number): number {
  let unlocked = 0;
  for (const threshold of UNLOCK_THRESHOLDS) {
    if (totalCreated >= threshold) {
      unlocked++;
    } else {
      break;
    }
  }

  if (totalCreated > UNLOCK_THRESHOLDS[UNLOCK_THRESHOLDS.length - 1]) {
    const lastThreshold = UNLOCK_THRESHOLDS[UNLOCK_THRESHOLDS.length - 1];
    const extra = Math.floor((totalCreated - lastThreshold) / UNLOCK_REPEAT_INTERVAL);
    unlocked += extra;
  }

  return BASE_TRAITS_ALLOWED + unlocked;
}

export function getNextUnlockThreshold(totalCreated: number): number | null {
  for (const threshold of UNLOCK_THRESHOLDS) {
    if (totalCreated < threshold) return threshold;
  }

  const lastThreshold = UNLOCK_THRESHOLDS[UNLOCK_THRESHOLDS.length - 1];
  if (totalCreated >= lastThreshold) {
    const passed = totalCreated - lastThreshold;
    const nextMultiple = Math.ceil((passed + 1) / UNLOCK_REPEAT_INTERVAL) * UNLOCK_REPEAT_INTERVAL;
    return lastThreshold + nextMultiple;
  }

  return null;
}

export function getRemainingForNextUnlock(totalCreated: number): number {
  const next = getNextUnlockThreshold(totalCreated);
  if (next === null) return 0;
  return next - totalCreated;
}

function migrateOldData(): UserPersona | null {
  try {
    const oldRaw = localStorage.getItem(OLD_STORAGE_KEY);
    if (!oldRaw) return null;
    const old = JSON.parse(oldRaw);
    const migrated: UserPersona = {
      alias: old.alias || '',
      description: old.description || '',
      personalityTraits: Array.isArray(old.personalityTraits) ? old.personalityTraits : [],
      createdAt: old.updatedAt ? new Date(old.updatedAt).getTime() : Date.now(),
      updatedAt: old.updatedAt ? new Date(old.updatedAt).getTime() : Date.now(),
      unlock: { nextAt: 1, totalCreated: 0 },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
    localStorage.removeItem(OLD_STORAGE_KEY);
    console.log('[B2-MIGRATE] Old persona data migrated to myDeluPrefs');
    return migrated;
  } catch {
    return null;
  }
}

function loadFromStorage(): UserPersona {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        alias: parsed.alias || '',
        description: parsed.description || '',
        personalityTraits: Array.isArray(parsed.personalityTraits) ? parsed.personalityTraits : [],
        createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : 0,
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
        unlock: {
          nextAt: parsed.unlock?.nextAt ?? 1,
          totalCreated: parsed.unlock?.totalCreated ?? 0,
        },
      };
    }

    const migrated = migrateOldData();
    if (migrated) return migrated;
  } catch (error) {
    console.error('[UserPersona] Failed to load from localStorage:', error);
  }
  return { ...DEFAULT_PERSONA };
}

export function useUserPersona() {
  const [persona, setPersonaState] = useState<UserPersona>(DEFAULT_PERSONA);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setPersonaState(loadFromStorage());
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
      const now = Date.now();
      const updated: UserPersona = {
        ...prev,
        ...updates,
        updatedAt: now,
        createdAt: prev.createdAt || now,
        unlock: updates.unlock ?? prev.unlock,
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
      const cleared = { ...DEFAULT_PERSONA };
      setPersonaState(cleared);
      window.dispatchEvent(new CustomEvent(PERSONA_CHANGE_EVENT, { detail: cleared }));
    } catch (error) {
      console.error('[UserPersona] Failed to clear localStorage:', error);
    }
  }, []);

  const incrementTotalCreated = useCallback(() => {
    setPersonaState(prev => {
      const newTotal = (prev.unlock?.totalCreated ?? 0) + 1;
      const nextThreshold = getNextUnlockThreshold(newTotal);
      const updated: UserPersona = {
        ...prev,
        updatedAt: Date.now(),
        unlock: {
          totalCreated: newTotal,
          nextAt: nextThreshold ?? prev.unlock.nextAt,
        },
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent(PERSONA_CHANGE_EVENT, { detail: updated }));
        console.log('[B2-UNLOCK] totalCreated incremented:', {
          totalCreated: newTotal,
          maxTraitsAllowed: getMaxTraitsAllowed(newTotal),
          nextUnlockAt: nextThreshold,
        });
      } catch (error) {
        console.error('[UserPersona] Failed to save totalCreated:', error);
      }
      return updated;
    });
  }, []);

  const hasPersona = Boolean(persona.alias.trim());

  const maxTraitsAllowed = getMaxTraitsAllowed(persona.unlock?.totalCreated ?? 0);
  const remainingForNext = getRemainingForNextUnlock(persona.unlock?.totalCreated ?? 0);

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
    incrementTotalCreated,
    maxTraitsAllowed,
    remainingForNext,
  };
}

export function getUserPersonaFromStorage(): UserPersona | null {
  if (typeof window === 'undefined') return null;

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        alias: parsed.alias || '',
        description: parsed.description || '',
        personalityTraits: Array.isArray(parsed.personalityTraits) ? parsed.personalityTraits : [],
        createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : 0,
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
        unlock: {
          nextAt: parsed.unlock?.nextAt ?? 1,
          totalCreated: parsed.unlock?.totalCreated ?? 0,
        },
      };
    }

    const migrated = migrateOldData();
    if (migrated) return migrated;
  } catch (error) {
    console.error('[UserPersona] Failed to read from localStorage:', error);
  }
  return null;
}
