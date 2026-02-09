const STORAGE_KEY = 'deluCastingPrefs_v1';

export interface DeluCastingPrefs {
  myTitle: string;
  favMale: string;
  favFemale: string;
  favGroupMale: string;
  favGroupFemale: string;
  personalityTraits: string[];
  updatedAt: number;
}

const EMPTY: DeluCastingPrefs = {
  myTitle: '',
  favMale: '',
  favFemale: '',
  favGroupMale: '',
  favGroupFemale: '',
  personalityTraits: [],
  updatedAt: Date.now(),
};

export function loadDeluCastingPrefs(): DeluCastingPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY, updatedAt: Date.now() };
    const parsed = JSON.parse(raw);
    return {
      myTitle: typeof parsed.myTitle === 'string' ? parsed.myTitle : '',
      favMale: typeof parsed.favMale === 'string' ? parsed.favMale : '',
      favFemale: typeof parsed.favFemale === 'string' ? parsed.favFemale : '',
      favGroupMale: typeof parsed.favGroupMale === 'string' ? parsed.favGroupMale : '',
      favGroupFemale: typeof parsed.favGroupFemale === 'string' ? parsed.favGroupFemale : '',
      personalityTraits: Array.isArray(parsed.personalityTraits)
        ? parsed.personalityTraits.filter((t: unknown) => typeof t === 'string' && t.length > 0)
        : [],
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return { ...EMPTY, updatedAt: Date.now() };
  }
}

export function saveDeluCastingPrefs(prefs: DeluCastingPrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...prefs, updatedAt: Date.now() }));
  } catch {
    try {
      document.cookie = `deluCastingPrefs=${encodeURIComponent(JSON.stringify(prefs))};path=/;max-age=31536000;SameSite=Lax`;
    } catch {
      // silent fail
    }
  }
}

export function isValidTraitWord(word: string): boolean {
  const trimmed = word.trim();
  if (!trimmed) return false;
  if (/\s/.test(trimmed)) return false;
  if (trimmed.length > 20) return false;
  return true;
}

export const MAX_TRAITS = 10;
