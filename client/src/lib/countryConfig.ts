export type CountryCode = 'kr' | 'us' | 'jp' | 'in' | 'cn' | 'eu';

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

export const COUNTRY_CONFIGS: Record<CountryCode, CountryConfig> = {
  kr: {
    code: 'kr',
    name: '대한민국',
    flag: '🇰🇷',
    language: '한국어',
    languageCode: 'ko',
    googleNewsParams: {
      hl: 'ko',
      gl: 'KR',
      ceid: 'KR:ko',
    },
  },
  us: {
    code: 'us',
    name: 'United States',
    flag: '🇺🇸',
    language: 'English',
    languageCode: 'en',
    googleNewsParams: {
      hl: 'en-US',
      gl: 'US',
      ceid: 'US:en',
    },
  },
  jp: {
    code: 'jp',
    name: '日本',
    flag: '🇯🇵',
    language: '日本語',
    languageCode: 'ja',
    googleNewsParams: {
      hl: 'ja',
      gl: 'JP',
      ceid: 'JP:ja',
    },
  },
  in: {
    code: 'in',
    name: 'India',
    flag: '🇮🇳',
    language: 'English',
    languageCode: 'en',
    googleNewsParams: {
      hl: 'en-IN',
      gl: 'IN',
      ceid: 'IN:en',
    },
  },
  cn: {
    code: 'cn',
    name: '中国',
    flag: '🇨🇳',
    language: '中文',
    languageCode: 'zh',
    googleNewsParams: {
      hl: 'zh-CN',
      gl: 'CN',
      ceid: 'CN:zh-Hans',
    },
  },
  eu: {
    code: 'eu',
    name: 'Europe',
    flag: '🇪🇺',
    language: 'English',
    languageCode: 'en',
    googleNewsParams: {
      hl: 'en-GB',
      gl: 'GB',
      ceid: 'GB:en',
    },
  },
};

// 🌐 Step 89: 번역은 이제 DB 기반으로 관리됩니다
// GET /api/translations/:languageCode 로 번역 로드
// 새 언어 추가 시 DB에 직접 삽입하면 됩니다 (코드 배포 불필요)
