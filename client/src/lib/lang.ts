const SUPPORTED_LANGS = ['ko','en','ja','zh','es','pt','ru','hi','th','ph'] as const;
type SupportedLang = typeof SUPPORTED_LANGS[number];

const LANG_SET = new Set<string>(SUPPORTED_LANGS);

const SPECIAL_MAP: Record<string, SupportedLang> = {
  jp: 'ja',
  fil: 'ph',
  tl: 'ph',
};

function matchCode(raw: string): SupportedLang | null {
  const lower = raw.toLowerCase().trim();
  if (LANG_SET.has(lower)) return lower as SupportedLang;
  if (SPECIAL_MAP[lower]) return SPECIAL_MAP[lower];
  const prefix = lower.split(/[-_]/)[0];
  if (LANG_SET.has(prefix)) return prefix as SupportedLang;
  if (SPECIAL_MAP[prefix]) return SPECIAL_MAP[prefix];
  return null;
}

const LS_KEY = 'myDelu_lang';

export function resolveLang(): string {
  let raw = '';
  let source = '';

  const stored = typeof window !== 'undefined'
    ? localStorage.getItem(LS_KEY)
    : null;

  if (stored) {
    const matched = matchCode(stored);
    if (matched) {
      console.log(`[LANG][RESOLVE] raw=${stored} -> lang=${matched} source=localStorage`);
      return matched;
    }
    raw = stored;
    source = 'localStorage(invalid)';
  }

  if (typeof navigator !== 'undefined') {
    const candidates = navigator.languages?.length
      ? [...navigator.languages]
      : navigator.language ? [navigator.language] : [];

    for (const c of candidates) {
      const matched = matchCode(c);
      if (matched) {
        console.log(`[LANG][RESOLVE] raw=${c} -> lang=${matched} source=navigator`);
        return matched;
      }
    }
    if (candidates.length > 0) {
      raw = candidates[0];
      source = 'navigator(no_match)';
    }
  }

  const fallback: SupportedLang = 'en';
  console.log(`[LANG][RESOLVE] raw=${raw || 'none'} -> lang=${fallback} source=${source || 'default'}`);
  return fallback;
}

export const getActiveLang = resolveLang;
