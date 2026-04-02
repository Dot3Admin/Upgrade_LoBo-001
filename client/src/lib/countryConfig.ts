export type CountryCode = 
  | 'kr' | 'us' | 'jp' | 'es' | 'pt' | 'ph' | 'cn' | 'th' | 'in' | 'ru'
  | 'tw' | 'hk' | 'gb' | 'ca' | 'au'
  | 'mx' | 'ar' | 'cl' | 'co' | 'pe'
  | 'br' | 'fr' | 'de' | 'vn' | 'id'
  | 'sa' | 'ae' | 'eg' | 'qa';

export interface CountryConfig {
  code: CountryCode;
  name: string;
  flag: string;
  language: string;
  languageCode: string;
  googleNewsParams: {
    hl: string;
    gl: string;
    ceid: string;
  };
}

export const COUNTRY_CONFIGS: Partial<Record<CountryCode, CountryConfig>> = {
  us: {
    code: 'us',
    name: 'English',
    flag: '🇺🇸',
    language: 'English',
    languageCode: 'en',
    googleNewsParams: {
      hl: 'en-US',
      gl: 'US',
      ceid: 'US:en',
    },
  },
  es: {
    code: 'es',
    name: 'Español',
    flag: '🇪🇸',
    language: 'Español',
    languageCode: 'es',
    googleNewsParams: {
      hl: 'es',
      gl: 'ES',
      ceid: 'ES:es',
    },
  },
  ph: {
    code: 'ph',
    name: 'Tagalog',
    flag: '🇵🇭',
    language: 'Tagalog',
    languageCode: 'ph',
    googleNewsParams: {
      hl: 'tl',
      gl: 'PH',
      ceid: 'PH:tl',
    },
  },
  pt: {
    code: 'pt',
    name: 'Português',
    flag: '🇧🇷',
    language: 'Português',
    languageCode: 'pt',
    googleNewsParams: {
      hl: 'pt-BR',
      gl: 'BR',
      ceid: 'BR:pt-419',
    },
  },
  th: {
    code: 'th',
    name: 'ภาษาไทย',
    flag: '🇹🇭',
    language: 'ภาษาไทย',
    languageCode: 'th',
    googleNewsParams: {
      hl: 'th',
      gl: 'TH',
      ceid: 'TH:th',
    },
  },
  jp: {
    code: 'jp',
    name: '日本語',
    flag: '🇯🇵',
    language: '日本語',
    languageCode: 'jp',
    googleNewsParams: {
      hl: 'ja',
      gl: 'JP',
      ceid: 'JP:ja',
    },
  },
  kr: {
    code: 'kr',
    name: '한국어',
    flag: '🇰🇷',
    language: '한국어',
    languageCode: 'ko',
    googleNewsParams: {
      hl: 'ko',
      gl: 'KR',
      ceid: 'KR:ko',
    },
  },
  cn: {
    code: 'cn',
    name: '简体中文',
    flag: '🇨🇳',
    language: '简体中文',
    languageCode: 'zh',
    googleNewsParams: {
      hl: 'zh-CN',
      gl: 'CN',
      ceid: 'CN:zh-Hans',
    },
  },
  in: {
    code: 'in',
    name: 'हिन्दी',
    flag: '🇮🇳',
    language: 'हिन्दी',
    languageCode: 'hi',
    googleNewsParams: {
      hl: 'hi',
      gl: 'IN',
      ceid: 'IN:hi',
    },
  },
  ru: {
    code: 'ru',
    name: 'Русский',
    flag: '🇷🇺',
    language: 'Русский',
    languageCode: 'ru',
    googleNewsParams: {
      hl: 'ru',
      gl: 'RU',
      ceid: 'RU:ru',
    },
  },
};

// 🌐 Step 89: 번역은 이제 DB 기반으로 관리됩니다
// GET /api/translations/:languageCode 로 번역 로드
// 새 언어 추가 시 DB에 직접 삽입하면 됩니다 (코드 배포 불필요)

// V405: 지역별 성인 라벨 분기 시스템
// KR은 +19, 그 외 지역은 +18
export function getAdultLabel(countryCode: CountryCode): string {
  return countryCode === 'kr' ? '+19' : '+18';
}

// V405: 언어 코드로 성인 라벨 가져오기
export function getAdultLabelByLanguage(languageCode: string): string {
  // 한국어인 경우 +19, 그 외 +18
  return languageCode === 'ko' ? '+19' : '+18';
}
