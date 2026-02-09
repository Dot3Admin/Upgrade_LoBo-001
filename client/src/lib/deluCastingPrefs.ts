const STORAGE_KEY = 'deluCastingPrefs_v1';

export interface DeluCastingPrefs {
  myTitle: string;
  favMale: string;
  favFemale: string;
  favGroupMale: string;
  favGroupFemale: string;
  updatedAt: number;
}

const EMPTY: DeluCastingPrefs = {
  myTitle: '',
  favMale: '',
  favFemale: '',
  favGroupMale: '',
  favGroupFemale: '',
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
    // silent fail
  }
}
