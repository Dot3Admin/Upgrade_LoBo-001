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

export const SUMMON_TRANSLATIONS: Record<string, Record<string, string>> = {
  ko: {
    tagline: '이슈를 소환해 플레이하라. 팩트 서바이벌 SUMMON',
    placeholder: '토론 주제를 입력하세요...',
    followUpPlaceholder: '현재 주제를 심화하거나 확장할 추가 질문...',
    send: '전송',
    home: '홈으로',
    share: '공유',
    liveTopics: 'Live Topics',
    insight: 'INSIGHT',
    recommended: '추천',
    disclaimer: 'SUMMON은 공개된 뉴스를 기반으로 인물의 관점을 시뮬레이션하는 AI 도구입니다. 생성된 대화는 실제 사실과 다를 수 있으며, 법적 효력이 없습니다.',
    aiInference: 'AI 추론',
    sources: '출처',
    loading: '로딩 중...',
    selectCountry: '국가 선택',
  },
  en: {
    tagline: 'Summon the issue and play. Fact Survival SUMMON',
    placeholder: 'Enter a debate topic...',
    followUpPlaceholder: 'Ask a follow-up question to deepen the discussion...',
    send: 'Send',
    home: 'Home',
    share: 'Share',
    liveTopics: 'Live Topics',
    insight: 'INSIGHT',
    recommended: 'Recommended',
    disclaimer: 'SUMMON is an AI tool that simulates perspectives based on public news. Generated conversations may differ from actual facts and have no legal effect.',
    aiInference: 'AI Inference',
    sources: 'Sources',
    loading: 'Loading...',
    selectCountry: 'Select Country',
  },
  ja: {
    tagline: 'イシューを召喚してプレイせよ。ファクトサバイバル SUMMON',
    placeholder: '議論のテーマを入力してください...',
    followUpPlaceholder: 'フォローアップの質問を入力...',
    send: '送信',
    home: 'ホーム',
    share: '共有',
    liveTopics: 'ライブトピック',
    insight: 'インサイト',
    recommended: 'おすすめ',
    disclaimer: 'SUMMONは公開ニュースに基づいて人物の視点をシミュレートするAIツールです。生成された会話は実際の事実と異なる場合があり、法的効力はありません。',
    aiInference: 'AI推論',
    sources: '出典',
    loading: '読み込み中...',
    selectCountry: '国を選択',
  },
  zh: {
    tagline: '召唤议题，开始对战。事实生存战 SUMMON',
    placeholder: '输入辩论主题...',
    followUpPlaceholder: '输入后续问题以深化讨论...',
    send: '发送',
    home: '首页',
    share: '分享',
    liveTopics: '实时话题',
    insight: '洞察',
    recommended: '推荐',
    disclaimer: 'SUMMON是一款基于公开新闻模拟人物观点的AI工具。生成的对话可能与实际情况有所不同，不具有法律效力。',
    aiInference: 'AI推理',
    sources: '来源',
    loading: '加载中...',
    selectCountry: '选择国家',
  },
};

export function getSummonText(languageCode: string, key: string): string {
  const lang = SUMMON_TRANSLATIONS[languageCode] || SUMMON_TRANSLATIONS['en'];
  return lang[key] || SUMMON_TRANSLATIONS['en'][key] || key;
}
