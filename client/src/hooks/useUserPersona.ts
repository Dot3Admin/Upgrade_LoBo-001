import { useState, useEffect, useCallback, useRef } from 'react';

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

export interface ServerUnlockState {
  keywordSlots: number;
  nextKeywordUnlockAt: number | null;
  remainingToNextKeyword: number | null;
  favSlotsUnlocked: number;
  nextFavUnlockAt: number | null;
  remainingToNextFav: number | null;
}

export interface ServerFanficCountResponse {
  ok: boolean;
  totalFanficCount: number;
  unlock: ServerUnlockState;
}

export interface DeluPrefsData {
  me: UserPersona;
  favorites: FavoriteCharacter[];
  stats: { fanficsCreated: number };
  serverUnlock?: ServerUnlockState;
}

const STORAGE_KEY = 'myDeluPrefs';
const OLD_STORAGE_KEY = 'mydelu_user_persona';
const DEVICE_ID_KEY = 'mydelu_device_id';
const PERSONA_CHANGE_EVENT = 'mydelu_persona_change';

const KEYWORD_THRESHOLDS = [1, 5, 10, 20, 35];
const KEYWORD_REPEAT_INTERVAL = 50;
const KEYWORD_REPEAT_START = 85;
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

export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'unknown';
  let deviceId = localStorage.getItem(DEVICE_ID_KEY);
  if (!deviceId) {
    deviceId = `dev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_ID_KEY, deviceId);
  }
  return deviceId;
}

function calcKeywordSlots(total: number): number {
  let slots = 1;
  for (const t of KEYWORD_THRESHOLDS) {
    if (total >= t) slots++;
  }
  if (total >= KEYWORD_REPEAT_START) {
    slots += 1 + Math.floor((total - KEYWORD_REPEAT_START) / KEYWORD_REPEAT_INTERVAL);
  }
  return slots;
}

function calcNextKeywordUnlockAt(total: number): number | null {
  for (const t of KEYWORD_THRESHOLDS) {
    if (total < t) return t;
  }
  if (total < KEYWORD_REPEAT_START) return KEYWORD_REPEAT_START;
  const passed = Math.floor((total - KEYWORD_REPEAT_START) / KEYWORD_REPEAT_INTERVAL);
  return KEYWORD_REPEAT_START + (passed + 1) * KEYWORD_REPEAT_INTERVAL;
}

function calcFavSlotsUnlocked(total: number): number {
  if (total < FAV_UNLOCK_INTERVAL) return 0;
  return Math.floor(total / FAV_UNLOCK_INTERVAL);
}

function calcNextFavUnlockAt(total: number): number | null {
  return (Math.floor(total / FAV_UNLOCK_INTERVAL) + 1) * FAV_UNLOCK_INTERVAL;
}

function buildLocalUnlockState(total: number): ServerUnlockState {
  const nextKeyword = calcNextKeywordUnlockAt(total);
  const nextFav = calcNextFavUnlockAt(total);
  return {
    keywordSlots: calcKeywordSlots(total),
    nextKeywordUnlockAt: nextKeyword,
    remainingToNextKeyword: nextKeyword !== null ? nextKeyword - total : null,
    favSlotsUnlocked: calcFavSlotsUnlocked(total),
    nextFavUnlockAt: nextFav,
    remainingToNextFav: nextFav !== null ? nextFav - total : null,
  };
}

export function getMaxTraitsAllowed(totalCreated: number): number {
  return calcKeywordSlots(totalCreated);
}

export function getNextUnlockThreshold(totalCreated: number): number | null {
  return calcNextKeywordUnlockAt(totalCreated);
}

export function getRemainingForNextUnlock(totalCreated: number): number {
  const next = calcNextKeywordUnlockAt(totalCreated);
  if (next === null) return 0;
  return next - totalCreated;
}

export function getFavUnlockCount(fanficsCreated: number): number {
  return 1 + calcFavSlotsUnlocked(fanficsCreated);
}

export function canCreateFavorite(fanficsCreated: number, currentFavCount: number): boolean {
  return currentFavCount < getFavUnlockCount(fanficsCreated);
}

export function getFavRemainingForNext(fanficsCreated: number, currentFavCount: number): number {
  const unlockCount = getFavUnlockCount(fanficsCreated);
  if (currentFavCount < unlockCount) return 0;
  const nextUnlockAt = calcNextFavUnlockAt(fanficsCreated);
  return nextUnlockAt !== null ? nextUnlockAt - fanficsCreated : 0;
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
      serverUnlock: parsed.serverUnlock,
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

export async function incrementFanficCountOnServer(fanficId: string): Promise<ServerFanficCountResponse | null> {
  try {
    const deviceId = getOrCreateDeviceId();
    const response = await fetch('/api/device-fanfic-count/increment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId, fanficId }),
    });
    if (!response.ok) {
      console.error('[COUNT][CLIENT] increment API failed:', response.status);
      return null;
    }
    const data: ServerFanficCountResponse = await response.json();
    console.log(`[COUNT][CLIENT] apply_server_count total=${data.totalFanficCount} fanficId=${fanficId} (cache updated)`);
    return data;
  } catch (error) {
    console.error('[COUNT][CLIENT] increment API error:', error);
    return null;
  }
}

export async function fetchUnlockStateFromServer(): Promise<ServerFanficCountResponse | null> {
  try {
    const deviceId = getOrCreateDeviceId();
    const response = await fetch(`/api/device-fanfic-count/${encodeURIComponent(deviceId)}`);
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

export function useUserPersona() {
  const [prefs, setPrefsState] = useState<DeluPrefsData>({ ...DEFAULT_PREFS, me: { ...DEFAULT_PERSONA } });
  const [isLoaded, setIsLoaded] = useState(false);
  const serverSyncDone = useRef(false);

  useEffect(() => {
    const localPrefs = loadPrefsFromStorage();
    setPrefsState(localPrefs);
    setIsLoaded(true);

    if (!serverSyncDone.current) {
      serverSyncDone.current = true;
      fetchUnlockStateFromServer().then(serverData => {
        if (serverData) {
          setPrefsState(prev => {
            const serverTotal = serverData.totalFanficCount;
            const localTotal = prev.stats.fanficsCreated;
            const maxTotal = Math.max(serverTotal, localTotal);

            if (maxTotal !== serverTotal) {
              syncLocalCountToServer(maxTotal);
            }

            const unlock = serverData.unlock;
            const updatedMe: UserPersona = {
              ...prev.me,
              unlock: {
                totalCreated: maxTotal,
                nextAt: unlock.nextKeywordUnlockAt ?? prev.me.unlock.nextAt,
              },
            };
            const updated: DeluPrefsData = {
              ...prev,
              me: updatedMe,
              stats: { fanficsCreated: maxTotal },
              serverUnlock: unlock,
            };
            savePrefs(updated);
            console.log(`[COUNT][CLIENT] server_sync total=${maxTotal} serverTotal=${serverTotal} localTotal=${localTotal}`);
            return updated;
          });
        }
      });
    }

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

  const incrementTotalCreated = useCallback(async (fanficId?: string) => {
    const id = fanficId || `fanfic_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const serverResult = await incrementFanficCountOnServer(id);
    
    setPrefsState(prev => {
      let newTotal: number;
      let serverUnlock: ServerUnlockState | undefined;

      if (serverResult) {
        newTotal = serverResult.totalFanficCount;
        serverUnlock = serverResult.unlock;
      } else {
        newTotal = (prev.me.unlock?.totalCreated ?? 0) + 1;
        serverUnlock = buildLocalUnlockState(newTotal);
      }

      const nextThreshold = calcNextKeywordUnlockAt(newTotal);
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
        stats: { fanficsCreated: newTotal },
        serverUnlock,
      };
      savePrefs(updated);

      const unlockInfo = serverUnlock ?? buildLocalUnlockState(newTotal);
      console.log('[COUNT][CLIENT] fanfic_saved ok=true total=' + newTotal + ' fanficId=' + id + ' source=' + (serverResult ? 'server' : 'local'));
      console.log(`[UI][UNLOCK] total=${newTotal} remainKeyword=${unlockInfo.remainingToNextKeyword} remainFav=${unlockInfo.remainingToNextFav} favPlusEnabled=${(unlockInfo.favSlotsUnlocked ?? 1) > prev.favorites.length}`);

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
  const serverUnlock = prefs.serverUnlock;

  const maxTraitsAllowed = serverUnlock
    ? serverUnlock.keywordSlots
    : getMaxTraitsAllowed(persona.unlock?.totalCreated ?? 0);

  const remainingForNext = serverUnlock
    ? (serverUnlock.remainingToNextKeyword ?? 0)
    : getRemainingForNextUnlock(persona.unlock?.totalCreated ?? 0);

  const favUnlockCount = serverUnlock
    ? (1 + serverUnlock.favSlotsUnlocked)
    : getFavUnlockCount(fanficsCreated);

  const canAddFavorite = prefs.favorites.length < favUnlockCount;

  const favRemaining = serverUnlock
    ? (serverUnlock.remainingToNextFav ?? 0)
    : getFavRemainingForNext(fanficsCreated, prefs.favorites.length);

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
    serverUnlock,
  };
}

async function syncLocalCountToServer(localTotal: number): Promise<void> {
  try {
    const deviceId = getOrCreateDeviceId();
    await fetch('/api/device-fanfic-count/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId, localCount: localTotal }),
    });
    console.log(`[COUNT][CLIENT] synced local count ${localTotal} to server`);
  } catch {
    console.warn('[COUNT][CLIENT] sync to server failed');
  }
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
