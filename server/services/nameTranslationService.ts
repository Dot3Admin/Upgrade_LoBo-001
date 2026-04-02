import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

type SupportedLang = 'ko' | 'en' | 'ja' | 'zh' | 'es' | 'pt' | 'th' | 'hi' | 'ru' | 'fil';

const LANGUAGE_NAMES: Record<SupportedLang, string> = {
  ko: 'Korean',
  en: 'English',
  ja: 'Japanese',
  zh: 'Chinese (Simplified)',
  es: 'Spanish',
  pt: 'Portuguese',
  th: 'Thai',
  hi: 'Hindi',
  ru: 'Russian',
  fil: 'English'
};

function normalizeLanguageCode(lang: string): SupportedLang {
  if (!lang) return 'en';
  
  const lowered = lang.toLowerCase().trim();
  
  const exactMap: Record<string, SupportedLang> = {
    'ko': 'ko', 'korean': 'ko', 'ko-kr': 'ko',
    'en': 'en', 'english': 'en', 'en-us': 'en', 'en-gb': 'en',
    'ja': 'ja', 'jp': 'ja', 'japanese': 'ja', 'ja-jp': 'ja',
    'zh': 'zh', 'cn': 'zh', 'chinese': 'zh', 'zh-cn': 'zh', 'zh-tw': 'zh',
    'es': 'es', 'spanish': 'es', 'es-es': 'es', 'es-mx': 'es',
    'pt': 'pt', 'portuguese': 'pt', 'pt-br': 'pt', 'pt-pt': 'pt',
    'th': 'th', 'thai': 'th', 'th-th': 'th',
    'hi': 'hi', 'hindi': 'hi', 'hi-in': 'hi',
    'ru': 'ru', 'russian': 'ru', 'ru-ru': 'ru',
    'fil': 'fil', 'ph': 'fil', 'tl': 'fil', 'tagalog': 'fil', 'filipino': 'fil'
  };
  
  if (exactMap[lowered]) {
    return exactMap[lowered];
  }
  
  const prefix = lowered.substring(0, 2);
  const prefixMap: Record<string, SupportedLang> = {
    'ko': 'ko', 'en': 'en', 'ja': 'ja', 'jp': 'ja', 'zh': 'zh', 'cn': 'zh',
    'es': 'es', 'pt': 'pt', 'th': 'th', 'hi': 'hi', 'ru': 'ru', 'fi': 'fil', 'ph': 'fil', 'tl': 'fil'
  };
  
  return prefixMap[prefix] || 'en';
}

const nameTranslationCache = new Map<string, string>();

export async function translateCharacterName(
  name: string,
  targetLangInput: string
): Promise<string> {
  const targetLang = normalizeLanguageCode(targetLangInput);
  
  if (!name || name.trim().length === 0) {
    return name;
  }

  const cacheKey = `${name}:${targetLang}`;
  if (nameTranslationCache.has(cacheKey)) {
    return nameTranslationCache.get(cacheKey)!;
  }

  const targetLangName = LANGUAGE_NAMES[targetLang] || 'English';

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-lite" });

    const prompt = `Translate/transliterate this character or person name to ${targetLangName}.
If it's a famous person (celebrity, politician, athlete, fictional character), use the commonly known name in ${targetLangName}.
If unknown, transliterate phonetically.

Name: "${name}"

Rules:
- Output ONLY the translated name, nothing else
- No quotes, no explanation
- For Japanese: use katakana for foreign names, kanji if commonly used
- For Chinese: use simplified characters
- For Thai/Hindi/Russian: use native script
- Keep the name natural in the target language

Translated name:`;

    const result = await model.generateContent(prompt);
    const translatedName = result.response.text().trim();

    if (translatedName && translatedName.length > 0 && translatedName.length < 100) {
      nameTranslationCache.set(cacheKey, translatedName);
      console.log(`[NameTranslation] "${name}" → "${translatedName}" (${targetLang})`);
      return translatedName;
    }

    return name;
  } catch (error) {
    console.error(`[NameTranslation] Error translating "${name}":`, error);
    return name;
  }
}

export async function translateCharacterNames(
  names: string[],
  targetLangInput: string
): Promise<Map<string, string>> {
  const targetLang = normalizeLanguageCode(targetLangInput);
  const result = new Map<string, string>();
  
  const uncachedNames: string[] = [];
  for (const name of names) {
    const cacheKey = `${name}:${targetLang}`;
    if (nameTranslationCache.has(cacheKey)) {
      result.set(name, nameTranslationCache.get(cacheKey)!);
    } else {
      uncachedNames.push(name);
    }
  }

  if (uncachedNames.length === 0) {
    return result;
  }

  if (uncachedNames.length === 1) {
    const translated = await translateCharacterName(uncachedNames[0], targetLang);
    result.set(uncachedNames[0], translated);
    return result;
  }

  const targetLangName = LANGUAGE_NAMES[targetLang] || 'English';

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-lite" });

    const prompt = `Translate/transliterate these character or person names to ${targetLangName}.
If famous (celebrity, politician, athlete, fictional character), use the commonly known name in ${targetLangName}.
If unknown, transliterate phonetically.

Names:
${uncachedNames.map((n, i) => `${i + 1}. "${n}"`).join('\n')}

Rules:
- Output ONLY the translated names, one per line, numbered
- No quotes, no explanation
- For Japanese: use katakana for foreign names
- For Chinese: use simplified characters
- For Thai/Hindi/Russian: use native script

Translated names:`;

    const response = await model.generateContent(prompt);
    const lines = response.response.text().trim().split('\n');

    for (let i = 0; i < uncachedNames.length; i++) {
      const originalName = uncachedNames[i];
      let translatedName = originalName;

      if (lines[i]) {
        const cleaned = lines[i].replace(/^\d+\.\s*["']?|["']?\s*$/g, '').trim();
        if (cleaned && cleaned.length > 0 && cleaned.length < 100) {
          translatedName = cleaned;
          const cacheKey = `${originalName}:${targetLang}`;
          nameTranslationCache.set(cacheKey, translatedName);
          console.log(`[NameTranslation] "${originalName}" → "${translatedName}" (${targetLang})`);
        }
      }

      result.set(originalName, translatedName);
    }

    return result;
  } catch (error) {
    console.error(`[NameTranslation] Batch error:`, error);
    for (const name of uncachedNames) {
      result.set(name, name);
    }
    return result;
  }
}

export function clearNameTranslationCache(): void {
  nameTranslationCache.clear();
}

export function getNameTranslationCacheSize(): number {
  return nameTranslationCache.size;
}
