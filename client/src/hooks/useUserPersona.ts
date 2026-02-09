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

export interface FavoriteCharacter {
  id: string;
  name: string;
  traits: string[];
}

export interface DeluPrefsData {
  me: UserPersona;
  favorites: FavoriteCharacter[];
  stats: { fanficsCreated: number };
}

const STORAGE_KEY = 'myDeluPrefs';
const OLD_STORAGE_KEY = 'mydelu_user_persona';
const PERSONA_CHANGE_EVENT = 'mydelu_persona_change';

const BASE_TRAITS_ALLOWED = 3;
const UNLOCK_THRESHOLDS = [1, 6, 16, 36, 71];
const UNLOCK_REPEAT_INTERVAL = 50;
const FAV_UNLOCK_INTERVAL = 50;

const DEFAULT_PERSONA: UserPersona = {
  alias: '',
  description: '',
  personalityTraits: [],
  createdAt: 0,
  updatedAt: 0,
  unlock: { nextAt: 1, totalCreated: 0 },
};

const DEFAULT_PREFS: DeluPrefsData = {
  me: { ...DEFAULT_PERSONA },
  favorites: [],
  stats: { fanficsCreated: 0 },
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

export function getFavUnlockCount(fanficsCreated: number): number {
  return 1 + Math.floor(fanficsCreated / FAV_UNLOCK_INTERVAL);
}

export function canCreateFavorite(fanficsCreated: number, currentFavCount: number): boolean {
  return currentFavCount < getFavUnlockCount(fanficsCreated);
}

export function getFavRemainingForNext(fanficsCreated: number, currentFavCount: number): number {
  const unlockCount = getFavUnlockCount(fanficsCreated);
  if (currentFavCount < unlockCount) return 0;
  const nextUnlockAt = (Math.floor(fanficsCreated / FAV_UNLOCK_INTERVAL) + 1) * FAV_UNLOCK_INTERVAL;
  return nextUnlockAt - fanficsCreated;
}

function migrateOldData(): DeluPrefsData | null {
  try {
    const oldRaw = localStorage.getItem(OLD_STORAGE_KEY);
    if (!oldRaw) return null;
    const old = JSON.parse(oldRaw);
    const me: UserPersona = {
      alias: old.alias || '',
      description: old.description || '',
      personalityTraits: Array.isArray(old.personalityTraits) ? old.personalityTraits : [],
      createdAt: old.updatedAt ? new Date(old.updatedAt).getTime() : Date.now(),
      updatedAt: old.updatedAt ? new Date(old.updatedAt).getTime() : Date.now(),
      unlock: { nextAt: 1, totalCreated: 0 },
    };
    const prefs: DeluPrefsData = { me, favorites: [], stats: { fanficsCreated: 0 } };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    localStorage.removeItem(OLD_STORAGE_KEY);
    console.log('[B2-MIGRATE] Old persona data migrated to myDeluPrefs');
    return prefs;
  } catch {
    return null;
  }
}

function parseStoredPrefs(raw: string): DeluPrefsData {
  const parsed = JSON.parse(raw);

  if (parsed.me) {
    const me = parsed.me;
    const totalCreated = me.unlock?.totalCreated ?? 0;
    const storedFanfics = parsed.stats?.fanficsCreated ?? 0;
    const fanficsCreated = Math.max(storedFanfics, totalCreated);
    return {
      me: {
        alias: me.alias || '',
        description: me.description || '',
        personalityTraits: Array.isArray(me.personalityTraits) ? me.personalityTraits : [],
        createdAt: typeof me.createdAt === 'number' ? me.createdAt : 0,
        updatedAt: typeof me.updatedAt === 'number' ? me.updatedAt : 0,
        unlock: {
          nextAt: me.unlock?.nextAt ?? 1,
          totalCreated,
        },
      },
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      stats: {
        fanficsCreated,
      },
    };
  }

  const persona: UserPersona = {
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
  const prefs: DeluPrefsData = {
    me: persona,
    favorites: [],
    stats: { fanficsCreated: parsed.unlock?.totalCreated ?? 0 },
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  console.log('[B3-MIGRATE] Flat persona structure migrated to nested me/favorites/stats');
  return prefs;
}

function loadPrefsFromStorage(): DeluPrefsData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return parseStoredPrefs(raw);
    }
    const migrated = migrateOldData();
    if (migrated) return migrated;
  } catch (error) {
    console.error('[UserPersona] Failed to load from localStorage:', error);
  }
  return { ...DEFAULT_PREFS, me: { ...DEFAULT_PERSONA } };
}

function savePrefs(prefs: DeluPrefsData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    window.dispatchEvent(new CustomEvent(PERSONA_CHANGE_EVENT, { detail: prefs }));
  } catch (error) {
    console.error('[UserPersona] Failed to save to localStorage:', error);
  }
}

export function useUserPersona() {
  const [prefs, setPrefsState] = useState<DeluPrefsData>({ ...DEFAULT_PREFS, me: { ...DEFAULT_PERSONA } });
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setPrefsState(loadPrefsFromStorage());
    setIsLoaded(true);

    const handleChange = (event: CustomEvent<DeluPrefsData>) => {
      setPrefsState(event.detail);
    };

    window.addEventListener(PERSONA_CHANGE_EVENT, handleChange as EventListener);
    return () => {
      window.removeEventListener(PERSONA_CHANGE_EVENT, handleChange as EventListener);
    };
  }, []);

  const persona = prefs.me;

  const setPersona = useCallback((updates: Partial<UserPersona>) => {
    setPrefsState(prev => {
      const now = Date.now();
      const updatedMe: UserPersona = {
        ...prev.me,
        ...updates,
        updatedAt: now,
        createdAt: prev.me.createdAt || now,
        unlock: updates.unlock ?? prev.me.unlock,
      };
      const updated: DeluPrefsData = { ...prev, me: updatedMe };
      savePrefs(updated);
      return updated;
    });
  }, []);

  const clearPersona = useCallback(() => {
    setPrefsState(prev => {
      const updated: DeluPrefsData = { ...prev, me: { ...DEFAULT_PERSONA } };
      savePrefs(updated);
      return updated;
    });
  }, []);

  const incrementTotalCreated = useCallback(() => {
    setPrefsState(prev => {
      const newTotal = (prev.me.unlock?.totalCreated ?? 0) + 1;
      const newFanfics = prev.stats.fanficsCreated + 1;
      const nextThreshold = getNextUnlockThreshold(newTotal);
      const updatedMe: UserPersona = {
        ...prev.me,
        updatedAt: Date.now(),
        unlock: {
          totalCreated: newTotal,
          nextAt: nextThreshold ?? prev.me.unlock.nextAt,
        },
      };
      const updated: DeluPrefsData = {
        ...prev,
        me: updatedMe,
        stats: { fanficsCreated: newFanfics },
      };
      savePrefs(updated);
      console.log('[B2-UNLOCK] totalCreated incremented:', {
        totalCreated: newTotal,
        fanficsCreated: newFanfics,
        maxTraitsAllowed: getMaxTraitsAllowed(newTotal),
        nextUnlockAt: nextThreshold,
        favUnlockCount: getFavUnlockCount(newFanfics),
      });
      return updated;
    });
  }, []);

  const addFavorite = useCallback((fav: Omit<FavoriteCharacter, 'id'>): FavoriteCharacter | null => {
    let created: FavoriteCharacter | null = null;
    setPrefsState(prev => {
      if (!canCreateFavorite(prev.stats.fanficsCreated, prev.favorites.length)) {
        console.warn('[FAV] Cannot create favorite - unlock limit reached');
        return prev;
      }
      const newFav: FavoriteCharacter = {
        id: `fav_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: fav.name,
        traits: fav.traits,
      };
      created = newFav;
      const updated: DeluPrefsData = {
        ...prev,
        favorites: [...prev.favorites, newFav],
      };
      savePrefs(updated);
      console.log('[FAV] Added favorite:', newFav);
      return updated;
    });
    return created;
  }, []);

  const updateFavorite = useCallback((id: string, updates: Partial<Omit<FavoriteCharacter, 'id'>>) => {
    setPrefsState(prev => {
      const updated: DeluPrefsData = {
        ...prev,
        favorites: prev.favorites.map(f =>
          f.id === id ? { ...f, ...updates } : f
        ),
      };
      savePrefs(updated);
      return updated;
    });
  }, []);

  const removeFavorite = useCallback((id: string) => {
    setPrefsState(prev => {
      const updated: DeluPrefsData = {
        ...prev,
        favorites: prev.favorites.filter(f => f.id !== id),
      };
      savePrefs(updated);
      return updated;
    });
  }, []);

  const hasPersona = Boolean(persona.alias.trim());
  const fanficsCreated = prefs.stats.fanficsCreated;
  const maxTraitsAllowed = getMaxTraitsAllowed(persona.unlock?.totalCreated ?? 0);
  const remainingForNext = getRemainingForNextUnlock(persona.unlock?.totalCreated ?? 0);
  const favUnlockCount = getFavUnlockCount(fanficsCreated);
  const canAddFavorite = canCreateFavorite(fanficsCreated, prefs.favorites.length);
  const favRemaining = getFavRemainingForNext(fanficsCreated, prefs.favorites.length);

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
    favorites: prefs.favorites,
    fanficsCreated,
    addFavorite,
    updateFavorite,
    removeFavorite,
    canAddFavorite,
    favUnlockCount,
    favRemaining,
  };
}

export function getUserPersonaFromStorage(): UserPersona | null {
  if (typeof window === 'undefined') return null;

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const prefs = parseStoredPrefs(raw);
      return prefs.me;
    }

    const migrated = migrateOldData();
    if (migrated) return migrated.me;
  } catch (error) {
    console.error('[UserPersona] Failed to read from localStorage:', error);
  }
  return null;
}
