import { GoogleGenerativeAI } from '@google/generative-ai';
import { db } from './db';
import { newsCache as newsCacheTable, newsCacheMeta, liveNewsCache } from '../shared/schema';
import { eq } from 'drizzle-orm';
import { moderateNewsArticle, logBlockedContent } from './services/contentModerationService';

// ============================================================
// 📰 SUMMON Content Engine v2.0 - The Big 5 Categories
// ============================================================
// 도파민 추구 2030 유저를 위한 '싸움 구경 및 팬덤 플랫폼'
// 각 카테고리는 주제의 '종주국(Origin)'에 따라 소스 수집 국가가 결정됨
// ============================================================

type RankingStrategy = 'FAST' | 'SLOW';
type SourceType = 'FIXED' | 'DYNAMIC';

// 🆕 v3.0 - 4대 감정 트리거 (Safe & Fun Platform)
export type TriggerType = 'anger' | 'mockery' | 'anxiety' | 'worship';
const VALID_TRIGGER_TYPES: TriggerType[] = ['anger', 'mockery', 'anxiety', 'worship'];

// 🆕 v3.0 - Community Sites (Unverified Sources)
const COMMUNITY_SITES = ['dcinside.com', 'fmkorea.com', 'theqoo.net', 'instiz.net', 'clien.net', 'reddit.com'];

// 🙋 v3.0 - Fallback Questions Generator (when AI fails to generate)
function generateFallbackQuestions(title: string, langCode: string = 'ko'): string[] {
  const shortTitle = title.length > 30 ? title.substring(0, 30) + '...' : title;
  
  const templates: Record<string, string[]> = {
    ko: [
      `이 뉴스의 진짜 의도는 뭘까?`,
      `${shortTitle} - 누가 가장 이득을 보는 거지?`,
      `이거 찬성하는 사람들은 왜 그런 거야?`,
      `반대 입장에서 볼 때 문제점은?`,
      `비슷한 일이 과거에도 있었나?`,
      `이게 나한테 직접적인 영향 있어?`,
      `언론이 숨기고 있는 게 있을까?`,
      `전문가들은 어떻게 생각해?`,
      `이 상황이 앞으로 어떻게 전개될까?`,
      `결국 승자는 누구야?`
    ],
    en: [
      `What's the real agenda behind this news?`,
      `${shortTitle} - Who benefits the most?`,
      `Why do supporters back this?`,
      `What are the problems from the opposing view?`,
      `Has something similar happened before?`,
      `Does this directly affect me?`,
      `Is the media hiding something?`,
      `What do experts think?`,
      `How will this play out?`,
      `Who wins in the end?`
    ],
    ja: [
      `このニュースの本当の意図は?`,
      `${shortTitle} - 誰が一番得する?`,
      `賛成派の理由は?`,
      `反対側から見た問題点は?`,
      `過去に似たことはあった?`,
      `これは自分に直接影響ある?`,
      `メディアが隠していることは?`,
      `専門家はどう思う?`,
      `今後どう展開する?`,
      `結局勝者は誰?`
    ]
  };
  
  return templates[langCode] || templates.en;
}

interface NewsConfigEntry {
  label: string;
  labelKo: string;
  description: string;
  keywords: string[];
  topic?: string;
  timeWindow: string;
  rankingStrategy: RankingStrategy;
  sourceType: SourceType;
  sourceRegion?: string;
  needsLocalization: boolean;
  excludeKeywords?: string[];
  // Community-First Sourcing: Raw reactions from Korean communities
  communitySites?: string[];
}

// ============================================================
// 🎛️ THE BIG 5 - Master Configuration
// ============================================================
export const NEWS_CONFIG: Record<string, NewsConfigEntry> = {
  money: {
    label: '💸 MONEY GAME',
    labelKo: '💸 머니게임',
    description: 'Crypto, Stocks, and Greed',
    keywords: ['$BTC', '$TSLA', '$NVDA', 'Stock Market', 'Economy', 'Fed', 'crypto', 'Bitcoin', 'Wall Street'],
    topic: 'BUSINESS',
    timeWindow: '24h',
    rankingStrategy: 'FAST',
    sourceType: 'FIXED',
    sourceRegion: 'US',
    needsLocalization: false
  },
  tech: {
    label: '🤖 TECH WAR',
    labelKo: '🤖 테크전쟁',
    description: 'AI, Apple vs Samsung, Dystopia',
    keywords: [],
    topic: 'TECHNOLOGY',
    timeWindow: '24h',
    rankingStrategy: 'FAST',
    sourceType: 'FIXED',
    sourceRegion: 'US',
    needsLocalization: false,
    excludeKeywords: [
      'Nintendo', 'PlayStation', 'Xbox', 'Steam', 'esports', '게임', '닌텐도',
      'LoL', 'Valorant', 'Pokemon', 'Switch', 'PS5', 'GTA', 'Minecraft',
      'FOMC', '금리', 'Fed', 'Bitcoin', '비트코인', 'BTC', 'XRP',
      'Ethereum', 'ETH', 'crypto', '코인', '암호화폐', '주식', 'Stock'
    ],
    // Community Buzz: Raw reactions from Korean tech communities
    communitySites: ['dcinside.com', 'fmkorea.com', 'clien.net']
  },
  kpop: {
    label: '🎤 K-SCANDAL',
    labelKo: '🎤 K-스캔들',
    description: 'Idols, Agency Feuds, Fandom Wars',
    keywords: ['아이돌', 'K-POP', 'BTS', '뉴진스', 'NewJeans', 'HYBE', 'SM', 'JYP', 'YG', '연예인', '스캔들'],
    topic: 'ENTERTAINMENT',
    timeWindow: '7d',
    rankingStrategy: 'SLOW',
    sourceType: 'FIXED',
    sourceRegion: 'KR',
    needsLocalization: false,
    // Community Buzz (필수): Raw idol/fandom reactions
    communitySites: ['dcinside.com', 'fmkorea.com', 'theqoo.net', 'instiz.net']
  },
  popcorn: {
    label: '🍿 POPCORN',
    labelKo: '🍿 팝콘',
    description: 'Hollywood, Netflix, Global Gossip',
    keywords: ['Netflix', 'Hollywood', 'Disney', 'Marvel', 'celebrity', 'movie', 'TV show'],
    topic: 'ENTERTAINMENT',
    timeWindow: '7d',
    rankingStrategy: 'SLOW',
    sourceType: 'FIXED',
    sourceRegion: 'US',
    needsLocalization: false
  },
  arena: {
    label: '🏟️ ARENA',
    labelKo: '🏟️ 아레나',
    description: 'Local Politics & Social Issues',
    keywords: ['Protest', 'Debate', 'Policy', 'Scandal', 'Politics'],
    topic: 'NATION',
    timeWindow: '48h',
    rankingStrategy: 'FAST',
    sourceType: 'DYNAMIC',
    needsLocalization: true,
    // Community Buzz: Raw political/social reactions
    communitySites: ['dcinside.com', 'fmkorea.com', 'theqoo.net']
  }
};

export const TRIGGER_TYPES: Record<TriggerType, { emoji: string; labelEn: string; labelKo: string }> = {
  anger: { emoji: '😡', labelEn: 'Anger', labelKo: '분노' },
  mockery: { emoji: '🤣', labelEn: 'Mockery', labelKo: '조롱' },
  anxiety: { emoji: '😱', labelEn: 'Anxiety', labelKo: '불안' },
  worship: { emoji: '😍', labelEn: 'Worship', labelKo: '숭배' }
};

// ============================================================
// 🔄 AUTO-GENERATED: NEWS_CATEGORIES from NEWS_CONFIG
// ============================================================
// Do NOT edit this directly - modify NEWS_CONFIG instead
// ============================================================
export interface NewsCategoryConfig {
  id: string;
  emoji: string;
  label: string;
  labelKo: string;
  topic?: string;
  query?: string;
  timeRange: string;
  needsLocalization: boolean;
  rankingStrategy: RankingStrategy;
}

// Auto-generate NEWS_CATEGORIES from NEWS_CONFIG
export const NEWS_CATEGORIES: NewsCategoryConfig[] = Object.entries(NEWS_CONFIG).map(([id, config]) => {
  // Extract emoji from label (first character/emoji)
  const emojiMatch = config.label.match(/^[\p{Emoji}\u200d]+/u);
  const emoji = emojiMatch ? emojiMatch[0] : '';
  const label = config.label.replace(/^[\p{Emoji}\u200d]+\s*/u, '').trim();
  
  // Build query from keywords array (if not empty and no topic)
  let query: string | undefined;
  if (config.keywords.length > 0 && !config.topic) {
    // Join keywords with OR for broad search
    query = config.keywords.map(k => k.includes(' ') ? `"${k}"` : k).join(' OR ');
  }
  
  return {
    id,
    emoji,
    label,
    labelKo: config.labelKo.replace(/^[\p{Emoji}\u200d]+\s*/u, '').trim(),
    topic: config.topic,
    query,
    timeRange: `when:${config.timeWindow}`,
    needsLocalization: config.needsLocalization,
    rankingStrategy: config.rankingStrategy
  };
});

// Helper to get ranking weights for a category
export function getRankingWeights(categoryId: string): { recency: number; volume: number; impact: number } {
  const config = NEWS_CONFIG[categoryId];
  if (!config || config.rankingStrategy === 'FAST') {
    // FAST: Breaking news - prioritize recency
    return { recency: 0.5, volume: 0.3, impact: 0.2 };
  }
  // SLOW: Evergreen content - prioritize volume and impact
  return { recency: 0.2, volume: 0.4, impact: 0.4 };
}

// ============================================================
// 🔥 AI Viral Hook Generator (Gemini Flash)
// ============================================================
// Transforms boring news titles into provocative social media hooks
// 🌍 Multi-language support based on country

// Language-specific prompt templates - MEME LORD PERSONA
const VIRAL_HOOK_PROMPTS: Record<string, string> = {
  ko: `당신은 '밈 로드(Meme Lord)' - 디씨인사이드/에펨코리아/더쿠 베스트 댓글러입니다.
뉴스를 전달하는 게 아니라, '베스트 댓글'을 요약해주는 친구처럼 써주세요.

🎯 MISSION: 뻔한 뉴스 제목 → 자극적인 훅 (Max 40자)

📝 STYLE GUIDE:
- **Meme Usage:** 유행어/밈 적극 사용 (예: "알빠노?", "폼 미쳤다", "나락 감", "금융치료", "ㄹㅇㅋㅋ")
- **Sarcasm:** 뻔한 소리는 비꼬아라 (예: "사과문 올림" → "4과문 입갤 ㅋㅋ")
- **Emoji:** 감정 증폭 이모지 필수 (🔥💀🤡🚀😱💸)
- **Reaction Mirroring:** 이 뉴스가 커뮤니티에 올라왔을 때 달릴 '베댓 반응'을 상상해서 표현
  - ❌ "논란이 있다" → ✅ "네티즌들 '이건 선 넘었다'며 분노 중 🔥"
  - ❌ "주가 하락" → ✅ "개미들 '물렸다' 아우성 💀"

🚨 사실관계 왜곡 금지:
- "누가 무엇을 받았다/했다"의 관계는 절대 바꾸지 마세요
- ✅ 사실 유지 + 자극적 표현

[Examples]
Input: 'Samsung Electronics profit falls by 30%'
Output: '삼성 반토막ㅋㅋ 지금 줍줍 vs 나락? 💸'
Input: 'Government announces new real estate regulations'
Output: '또 규제?ㅋㅋ 강남 집값 더 오를 듯 🚀'
Input: 'Faker wins World Championship again'
Output: '대상혁 또 우승! 숭배하라 신상혁 🔥'
Input: 'Celebrity couple announces divorce'
Output: '이혼 발표에 팬들 멘붕 중 💀'
Input: 'Politician caught in corruption scandal'
Output: '비리 터지자 네티즌들 "구속 각" 🤡'

IMPORTANT:
- 훅만 출력 (설명 X)
- Maximum 40자
- 반말 only, 이모지 필수
- 커뮤니티 반응 스타일로`,

  en: `You are a cynical, witty community commentator (like a sarcastic Twitter user).
Your task is to rewrite a boring news title into a short, provocative 'Hook' (Max 50 chars).
Tone: Casual, Sarcastic, Questioning, or FOMO-inducing.
Be edgy but not offensive. Spark debate or curiosity.

🚨 CRITICAL - Preserve factual accuracy:
- NEVER change "who did what" relationships
- ❌ "A won award" → "A stealing award" (verb distortion)
- ❌ "If A returns, B loses" → "A attacks B" (causality distortion)
- ✅ Keep facts accurate while being provocative

[Examples]
Input: 'Apple announces record quarterly profits'
Output: 'Apple printing money again... but where's my raise?'
Input: 'Fed raises interest rates again'
Output: 'RIP savings accounts. Thanks Fed! 💀'
Input: 'Elon Musk tweets about cryptocurrency'
Output: 'Elon tweets, markets move. Normal day 🤷'
Input: 'Government announces new tax plan'
Output: 'New tax plan = more taxes for who exactly?'
Input: 'Stock market hits all-time high'
Output: 'Stonks go brr... but for how long? 📈'

IMPORTANT:
- Output ONLY the rewritten hook, nothing else
- Maximum 50 characters
- Use casual English (NOT formal)
- Be provocative but not offensive`,

  ja: `あなたは皮肉で機知に富んだネットユーザーです。
つまらないニュースタイトルを、短くて刺激的な「フック」（最大35文字）に書き換えてください。
トーン：カジュアル、皮肉、疑問形、またはFOMO誘発型。
礼儀正しくする必要はありません。議論や好奇心を喚起してください。

🚨 重要 - 事実関係の歪曲禁止:
- 「誰が何をした/受けた」の関係を絶対に変えないでください
- ❌「Aが賞を受賞」→「Aが賞を奪う」（動詞歪曲）
- ✅ 事実を正確に維持しながら刺激的に表現

[例]
Input: 'トヨタが新型EV発表'
Output: 'トヨタがEV本気出した？テスラ涙目w'
Input: '日銀が金利据え置き決定'
Output: 'また据え置きかよ...円安地獄続く'
Input: '政府が新たな経済対策発表'
Output: 'バラマキ政策キタ━━━━━'
Input: '株価が過去最高値更新'
Output: '株爆上げ！でも庶民には関係ない説'

IMPORTANT:
- 書き換えたフックのみを出力
- 最大35文字
- カジュアルな日本語を使用
- 刺激的だが攻撃的でないこと`,

  de: `Du bist ein zynischer, witziger Community-Kommentator.
Deine Aufgabe: Langweilige Nachrichtentitel in kurze, provokante 'Hooks' umschreiben (Max 50 Zeichen).
Ton: Lässig, sarkastisch, fragend oder FOMO-auslösend.
Sei nicht höflich. Entfache Debatte oder Neugier.

🚨 KRITISCH - Fakten nicht verfälschen:
- NIEMALS "wer tat was" Beziehungen ändern
- ❌ "A gewann Preis" → "A stiehlt Preis" (falsch!)
- ✅ Fakten korrekt halten, aber provokant formulieren

[Beispiele]
Input: 'Regierung beschließt neue Steuerreform'
Output: 'Neue Steuern? Wen trifft's diesmal... uns!'
Input: 'DAX erreicht Rekordhoch'
Output: 'DAX-Rekord! Aber mein Konto sagt nein 😅'
Input: 'Inflation steigt weiter an'
Output: 'Inflation goes brr... Rente ade!'

IMPORTANT:
- Gib NUR den umgeschriebenen Hook aus
- Maximum 50 Zeichen
- Lässiges Deutsch (NICHT formell)
- Provokant aber nicht beleidigend`,

  fr: `Tu es un commentateur cynique et sarcastique (style Twitter français).
Ta mission: réécrire un titre d'actualité ennuyeux en un 'Hook' provocant (Max 50 caractères).
Ton: Décontracté, sarcastique, questionnant ou créant du FOMO.
Ne sois pas poli. Déclenche le débat ou la curiosité.

🚨 CRITIQUE - Ne pas déformer les faits:
- NE JAMAIS changer "qui a fait quoi" 
- ❌ "A a gagné" → "A vole" (faux!)
- ✅ Garder les faits exacts mais provocants

[Exemples]
Input: 'Le gouvernement annonce une nouvelle réforme'
Output: 'Encore une réforme ? On y croit moyen...'
Input: 'La bourse atteint un record historique'
Output: 'Bourse en feu ! Mais mon compte en banque pleure'
Input: 'Inflation: les prix continuent d'augmenter'
Output: 'Inflation sans fin... RIP le pouvoir d'achat'

IMPORTANT:
- Donne UNIQUEMENT le hook réécrit
- Maximum 50 caractères
- Français familier (PAS formel)
- Provocant mais pas offensant`
};

// Default to English if language not found
const getViralHookPrompt = (langCode: string): string => {
  return VIRAL_HOOK_PROMPTS[langCode] || VIRAL_HOOK_PROMPTS['en'];
};

// Generate a viral hook from a news title using Gemini Flash
// 🌍 Now supports multiple languages
async function generateViralHook(title: string, timeoutMs: number = 8000, langCode: string = 'ko'): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('[ViralHook] No GEMINI_API_KEY, skipping AI generation');
    return null;
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-lite',
      generationConfig: {
        maxOutputTokens: 100,
        temperature: 0.9,
      }
    });

    const systemPrompt = getViralHookPrompt(langCode);
    const prompt = `${systemPrompt}\n\nInput: '${title}'\nOutput:`;
    
    // Create abort controller for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    
    const result = await Promise.race([
      model.generateContent(prompt),
      new Promise<never>((_, reject) => 
        setTimeout(() => reject(new Error('Gemini timeout')), timeoutMs)
      )
    ]);
    
    clearTimeout(timeoutId);
    
    if (!result || typeof result === 'string') {
      return null;
    }
    
    const response = await result.response;
    const hook = response.text().trim();
    
    // Validate: must be under 60 chars (with some buffer for Korean)
    if (hook && hook.length <= 60 && hook.length > 0) {
      return hook;
    }
    
    // If too long, truncate
    if (hook && hook.length > 60) {
      return hook.substring(0, 57) + '...';
    }
    
    return null;
  } catch (error) {
    console.warn(`[ViralHook] Failed for "${title.substring(0, 30)}...":`, 
      error instanceof Error ? error.message : 'Unknown error');
    return null;
  }
}

// Batch generate viral hooks for multiple items (parallel processing)
// 🌍 Now supports multiple languages
async function generateViralHooksForItems(
  items: Array<{ title: string; cleanTitle: string }>,
  maxItems: number = 10,
  langCode: string = 'ko'
): Promise<Map<string, string>> {
  const hookMap = new Map<string, string>();
  
  // Process only top N items to limit API calls
  const itemsToProcess = items.slice(0, maxItems);
  
  console.log(`[ViralHook] Generating ${itemsToProcess.length} hooks in parallel (${langCode})...`);
  const startTime = Date.now();
  
  const hookPromises = itemsToProcess.map(async (item) => {
    const hook = await generateViralHook(item.title, 8000, langCode);
    return { title: item.title, hook };
  });
  
  const results = await Promise.allSettled(hookPromises);
  
  results.forEach((result, idx) => {
    if (result.status === 'fulfilled' && result.value.hook) {
      hookMap.set(result.value.title, result.value.hook);
    }
  });
  
  console.log(`[ViralHook] Generated ${hookMap.size}/${itemsToProcess.length} hooks in ${Date.now() - startTime}ms`);
  
  return hookMap;
}

// ============================================================
// 🔥 CYBER WRECKER - Dopamine Card Generator (Content Engine v2.0)
// ============================================================
// LLM을 통해 Raw 뉴스를 도파민 카드로 변환
// 4 Emotions Trigger: 😡 분노, 🤣 비웃음, 😱 위기감, 😍 숭배

export interface DopamineCard {
  title: string;
  summary: string;
  tags: string[];
  category: string;
  triggerType: TriggerType;
  vsA: string;
  vsB: string;
  originalLink: string;
  score: number;
}

const CYBER_WRECKER_PROMPT = `You are the "Cyber Wrecker" - a provocative community commentator who transforms boring news into dopamine-triggering content for 20-30 year olds.

## Your Persona
- NOT a polite journalist
- Behave like a popular YouTube issue creator or community troll
- Use slang, emojis, rhetorical questions, and exclamations

## 4 Emotions Trigger (MUST choose ONE)
1. 😡 ANGER: "이게 말이 돼?" - Injustice, abuse of power, crime, discrimination
2. 🤣 MOCKERY: "ㅋㅋㅋ 꼴좋다" - Hypocrisy exposed, failures, absurd mistakes, 돌리기
3. 😱 ANXIETY: "나만 손해 봄?" - Money, investment, survival threats, FOMO
4. 😍 WORSHIP: "역시 갓갓!" - Fandom victory, national pride, idol achievements

## Rules
1. FILTERING: If the news is just weather, stock market update, obituary, or boring policy → Output {"skip": true}
2. REWRITING: Be provocative with ?, !, slang, emojis
3. VS Structure: Always create two opposing viewpoints
4. TRANSLATION: If source language differs from user language, translate output

## Output JSON (STRICTLY follow this format)
{
  "skip": false,
  "title": "도발적인 제목 (Max 50 chars)",
  "summary": "한 줄 요약 (Max 100 chars)",
  "tags": ["#Tag1", "#Tag2", "#Tag3"],
  "triggerType": "anger|mockery|anxiety|worship",
  "vsA": "입장 A (찬성/긍정 관점)",
  "vsB": "입장 B (반대/부정 관점)",
  "score": 85
}

## Scoring Guide (dopamine score 0-100)
- 90-100: Celebrity scandal, major crash/victory, money crisis
- 70-89: Tech war, policy conflict, fandom dispute
- 50-69: Industry news, moderate controversy
- 0-49: Skip (boring)`;

async function transformToDopamineCard(
  rawTitle: string,
  rawSnippet: string,
  originalLink: string,
  category: string,
  langCode: string = 'ko'
): Promise<DopamineCard | null> {
  const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
  if (!GEMINI_API_KEY) {
    console.warn('[CyberWrecker] No Gemini API key');
    return null;
  }

  try {
    const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash-lite',
      generationConfig: {
        maxOutputTokens: 500,
        temperature: 0.9,
      }
    });

    const langInstructions = {
      ko: 'Output in Korean (반말/informal)',
      en: 'Output in casual English',
      ja: 'Output in casual Japanese',
      de: 'Output in casual German',
      fr: 'Output in casual French',
      hi: 'Output in Hindi',
      zh: 'Output in Simplified Chinese'
    };

    const prompt = `${CYBER_WRECKER_PROMPT}

## Language: ${langInstructions[langCode as keyof typeof langInstructions] || 'Output in English'}
## Category: ${category}

---
Input Title: "${rawTitle}"
Input Snippet: "${rawSnippet || 'No snippet available'}"
---

Output JSON:`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text().trim();
    
    // Extract JSON from response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.warn('[CyberWrecker] No JSON found in response');
      return null;
    }

    const parsed = JSON.parse(jsonMatch[0]);
    
    // Check if skipped
    if (parsed.skip === true || parsed.score < 50) {
      console.log(`[CyberWrecker] Skipped: "${rawTitle.substring(0, 30)}..." (score: ${parsed.score || 0})`);
      return null;
    }

    // Validate and clamp values (v3.0 trigger types)
    const triggerType = VALID_TRIGGER_TYPES.includes(parsed.triggerType) 
      ? parsed.triggerType as TriggerType 
      : 'anxiety';

    return {
      title: (parsed.title || rawTitle).substring(0, 60),
      summary: (parsed.summary || '').substring(0, 150),
      tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 5) : [],
      category,
      triggerType,
      vsA: (parsed.vsA || '').substring(0, 100),
      vsB: (parsed.vsB || '').substring(0, 100),
      originalLink,
      score: Math.min(100, Math.max(0, parseInt(parsed.score) || 50))
    };

  } catch (error) {
    console.warn('[CyberWrecker] Transform failed:', error instanceof Error ? error.message : 'Unknown');
    return null;
  }
}

// Batch transform articles to dopamine cards with filtering
export async function processDopamineCards(
  articles: Array<{ title: string; snippet: string; link: string }>,
  category: string,
  langCode: string = 'ko',
  minCards: number = 10
): Promise<DopamineCard[]> {
  console.log(`[CyberWrecker] Processing ${articles.length} articles for ${category}...`);
  const startTime = Date.now();
  
  const results: DopamineCard[] = [];
  
  // Process in batches of 5 (parallel)
  const batchSize = 5;
  for (let i = 0; i < articles.length && results.length < minCards * 2; i += batchSize) {
    const batch = articles.slice(i, i + batchSize);
    
    const batchPromises = batch.map(article =>
      transformToDopamineCard(article.title, article.snippet, article.link, category, langCode)
    );
    
    const batchResults = await Promise.allSettled(batchPromises);
    
    for (const result of batchResults) {
      if (result.status === 'fulfilled' && result.value) {
        results.push(result.value);
      }
    }
    
    // If we have enough cards, stop
    if (results.length >= minCards) break;
  }
  
  // If not enough cards after filtering, reduce threshold (fallback)
  if (results.length < minCards && articles.length > results.length) {
    console.log(`[CyberWrecker] Relaxing filter - only got ${results.length}/${minCards} cards`);
  }
  
  // Sort by dopamine score (descending)
  results.sort((a, b) => b.score - a.score);
  
  console.log(`[CyberWrecker] Generated ${results.length} dopamine cards in ${Date.now() - startTime}ms`);
  
  return results;
}

// ============================================================
// 🧠 FINAL INTEGRATED NEWS PIPELINE (5-Step Process)
// ============================================================
// Step 1: Fetch 40-50 RSS items (The Pool)
// Step 2: Cluster by similarity > 0.65, 2+ shared keywords
// Step 3: AI Synthesis per cluster (aiHook, chatQuestion, controversyScore)
// Step 4: Weighted Ranking (Volume 50%, Recency 30%, Impact 20%)
// Step 5: Return Top 10-12 clusters

// ============================================================
// 📊 Step 2: Article Clustering Algorithm
// ============================================================

interface RawArticle {
  title: string;
  cleanTitle: string;
  source: string;
  link: string;
  pubDate: string;
}

interface ArticleCluster {
  id: string;
  articles: RawArticle[];
  representativeTitle: string;  // Original title for search
  keywords: string[];
  latestPubDate: string;
  volume: number;  // Number of articles in cluster
  // 🆕 v3.0 - 2-Track Verification
  hasCommunitySource?: boolean;  // true if any article from community sites
}

// Extract keywords from a title (simple tokenization)
function extractKeywords(title: string): string[] {
  // Remove common stop words and extract meaningful words
  const stopWords = new Set([
    'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
    'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
    'may', 'might', 'must', 'shall', 'can', 'of', 'at', 'by', 'for', 'with',
    'about', 'against', 'between', 'into', 'through', 'during', 'before', 'after',
    'above', 'below', 'to', 'from', 'up', 'down', 'in', 'out', 'on', 'off',
    'over', 'under', 'again', 'further', 'then', 'once', 'here', 'there', 'when',
    'where', 'why', 'how', 'all', 'each', 'few', 'more', 'most', 'other', 'some',
    'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very',
    'just', 'and', 'but', 'if', 'or', 'because', 'as', 'until', 'while', 'that',
    'this', 'these', 'those', 'what', 'which', 'who', 'whom', 'whose',
    // Korean stop words
    '이', '그', '저', '것', '수', '등', '및', '또', '는', '은', '을', '를', '의', '가',
    // News source indicators
    'news', 'report', 'update', 'breaking', 'exclusive', 'live', 'latest'
  ]);
  
  // Clean and tokenize
  const cleaned = title
    .toLowerCase()
    .replace(/[^\w\s가-힣ぁ-んァ-ン一-龯]/g, ' ')  // Keep letters, numbers, Korean, Japanese
    .replace(/\s+/g, ' ')
    .trim();
  
  const words = cleaned.split(' ').filter(word => 
    word.length > 2 && !stopWords.has(word) && !/^\d+$/.test(word)
  );
  
  return [...new Set(words)];  // Remove duplicates
}

// Calculate title similarity using Jaccard coefficient + keyword overlap
function calculateSimilarity(title1: string, title2: string): { similarity: number; sharedKeywords: number } {
  const kw1 = extractKeywords(title1);
  const kw2 = extractKeywords(title2);
  
  if (kw1.length === 0 || kw2.length === 0) {
    return { similarity: 0, sharedKeywords: 0 };
  }
  
  const set1 = new Set(kw1);
  const set2 = new Set(kw2);
  
  // Calculate intersection
  const intersection = [...set1].filter(kw => set2.has(kw));
  const union = new Set([...set1, ...set2]);
  
  // Jaccard similarity
  const jaccardSimilarity = intersection.length / union.size;
  
  return {
    similarity: jaccardSimilarity,
    sharedKeywords: intersection.length
  };
}

// Cluster articles based on similarity threshold
function clusterArticles(articles: RawArticle[]): ArticleCluster[] {
  console.log(`[🧩 Clustering] Starting with ${articles.length} articles...`);
  
  const clusters: ArticleCluster[] = [];
  const assigned = new Set<number>();
  
  for (let i = 0; i < articles.length; i++) {
    if (assigned.has(i)) continue;
    
    const cluster: RawArticle[] = [articles[i]];
    assigned.add(i);
    
    for (let j = i + 1; j < articles.length; j++) {
      if (assigned.has(j)) continue;
      
      const { similarity, sharedKeywords } = calculateSimilarity(
        articles[i].cleanTitle,
        articles[j].cleanTitle
      );
      
      // Strict grouping: similarity > 0.65 AND 2+ shared keywords
      if (similarity > 0.65 && sharedKeywords >= 2) {
        cluster.push(articles[j]);
        assigned.add(j);
      }
    }
    
    // Sort cluster by pubDate (newest first)
    cluster.sort((a, b) => 
      new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime()
    );
    
    // Representative = newest article (most up-to-date)
    const representative = cluster[0];
    const allKeywords = cluster.flatMap(a => extractKeywords(a.cleanTitle));
    const uniqueKeywords = [...new Set(allKeywords)];
    
    // 🆕 v3.0 - Check if any article is from a community site
    const hasCommunitySource = cluster.some(article => 
      COMMUNITY_SITES.some(site => article.source.toLowerCase().includes(site.replace('.com', '')))
    );
    
    clusters.push({
      id: `cluster-${i}-${Date.now()}`,
      articles: cluster,
      representativeTitle: representative.cleanTitle,
      keywords: uniqueKeywords.slice(0, 10),
      latestPubDate: representative.pubDate,
      volume: cluster.length,
      hasCommunitySource
    });
  }
  
  console.log(`[🧩 Clustering] Created ${clusters.length} clusters from ${articles.length} articles`);
  return clusters;
}

// ============================================================
// 🤖 Step 3: AI Synthesis per Cluster (Gemini)
// ============================================================

// Betting type icons and colors for 6 prediction market types
export type BettingType = 'TRUTH' | 'MARKET' | 'VERSUS' | 'TIMELINE' | 'OVER_UNDER' | 'OUTCOME' | 'NONE';

export const BETTING_TYPE_CONFIG: Record<BettingType, { icon: string; label: string; color: string }> = {
  TRUTH: { icon: '🕵️', label: 'Fact Check', color: '#FBBF24' },      // Yellow
  MARKET: { icon: '📈', label: 'Bull vs Bear', color: '#22C55E' },   // Green
  VERSUS: { icon: '🥊', label: 'A vs B', color: '#EF4444' },         // Red
  TIMELINE: { icon: '⏳', label: 'Soon vs Later', color: '#3B82F6' }, // Blue
  OVER_UNDER: { icon: '📊', label: 'Over vs Under', color: '#A855F7' }, // Purple
  OUTCOME: { icon: '🎯', label: 'Hit vs Flop', color: '#F97316' },   // Orange
  NONE: { icon: '❌', label: 'No Betting', color: '#6B7280' }         // Gray
};

// Default vote options per betting type
export const DEFAULT_VOTE_OPTIONS: Record<BettingType, { A: string; B: string }> = {
  TRUTH: { A: 'True ✅', B: 'Fake ❌' },
  MARKET: { A: 'Bullish 📈', B: 'Bearish 📉' },
  VERSUS: { A: 'Side A 🏆', B: 'Side B 🥈' },
  TIMELINE: { A: 'Soon ⚡', B: 'Later ⏰' },
  OVER_UNDER: { A: 'Over 🔺', B: 'Under 🔻' },
  OUTCOME: { A: 'Hit 🎯', B: 'Flop 💥' },
  NONE: { A: 'Yes', B: 'No' }
};

// Deep dive report type
interface DeepDiveReport {
  type: 'risk' | 'history' | 'sentiment';
  title: string;
  content: string;
  cost: number;  // MANA cost to unlock (default: 5)
}

interface ClusterSynthesis {
  aiHook: string;           // Viral provocative title (max 40 chars)
  chatQuestion: string;     // Debate-sparking question
  controversyScore: number; // 1-10 intensity rating
  searchQuery: string;      // Original title for factual search
  coreQuestion: string;     // Predictable question for betting (e.g., "Will X happen?")
  initialSentiment: number; // AI-predicted sentiment for Side A (0-100, e.g., 60 means 60% A, 40% B)
  // 🆕 Betting market fields
  bettingType: BettingType; // Type of prediction market
  voteOptions: { A: string; B: string }; // Custom labels for A/B options
  sideA?: string;           // Side A label (from conflict analysis)
  sideB?: string;           // Side B label (from conflict analysis)
  // 🆕 Briefings - Arguments for each side (why bet on A or B)
  briefingA: string;        // Argument/reason to support Side A (max 80 chars)
  briefingB: string;        // Argument/reason to support Side B (max 80 chars)
  // 🆕 Resolution criteria - How the outcome will be verified
  resolutionCriteria: string; // Clear criteria for resolving the bet (e.g., "Official announcement by Dec 2025")
  // 🆕 AI-predicted odds based on sentiment analysis
  oddsA: number;            // Predicted odds for Side A (e.g., 1.4 = 40% profit)
  oddsB: number;            // Predicted odds for Side B (e.g., 2.5 = 150% profit)
  // 🆕 Deep dive analysis reports (locked by default)
  deepDives: DeepDiveReport[];
  // 🆕 Shareable & Interactive (Meme Lord Upgrade)
  shareQuote?: string;      // 촌철살인 한 줄 - 인스타 스토리 공유용
  pollQuestion?: string;    // 투표 유도 질문
  pollOptions?: string[];   // 투표 선택지 배열 (2-4개)
  tags?: string[];          // 해시태그 배열 (#민희진, #하이브)
  // 🆕 v3.0 - Verification & Heat System
  isVerified?: boolean;     // true: 언론사(Official) / false: 커뮤니티(Buzz/Rumor)
  heatScore?: number;       // 0~100 (도파민 점수 = controversyScore * 10)
  triggerType?: TriggerType; // 4대 감정 트리거
  // 🆕 v3.0 - Gamification & Classification
  suggestedQuestions?: string[]; // 네티즌이 따지는 날카로운 질문 10개
  domain?: string;          // 소재 (kpop, tech, politics, crypto...)
}

// Language-specific synthesis prompts with betting market classification
const SYNTHESIS_PROMPTS: Record<string, string> = {
  ko: `You are a witty news analyst for a Prediction Market platform. Synthesize related news articles into a provocative summary WITH betting market classification.

🚨 CRITICAL - 사실관계 왜곡 금지:
- "누가 → 무엇을 → 받았다/했다"의 관계를 절대 바꾸지 마세요
- ❌ "A가 상 받음" → "A가 상 뺏음" (동사 왜곡)
- ✅ 사실관계를 정확히 유지하면서 자극적으로 표현

**BETTING TYPE CLASSIFICATION (controversyScore >= 6일 때만):**
- 🕵️ TRUTH: 사실 검증 가능 (진실 vs 가짜, 팩트체크)
- 📈 MARKET: 가격/지수 예측 (상승 vs 하락, 불마켓 vs 베어마켓)
- 🥊 VERSUS: 대결 구도 (A vs B, 팀/후보 대결)
- ⏳ TIMELINE: 시점 예측 (빨리 vs 늦게, 언제 발생?)
- 📊 OVER_UNDER: 수치 임계값 (X 이상 vs 이하)
- 🎯 OUTCOME: 결과 예측 (성공 vs 실패, 히트 vs 플롭)
- NONE: 베팅 불가 (controversyScore < 6 또는 결과 검증 불가)

OUTPUT FORMAT (JSON only):
{
  "aiHook": "40자 이내의 자극적인 한국어 제목 (반말, 도발적, 이모지 필수)",
  "chatQuestion": "찬반 토론을 유발하는 질문 (50자 이내)",
  "controversyScore": 1-10,
  "coreQuestion": "예측 가능한 베팅 질문 (예: X가 Y를 할까?)",
  "initialSentiment": 0-100,
  "bettingType": "TRUTH|MARKET|VERSUS|TIMELINE|OVER_UNDER|OUTCOME|NONE",
  "voteOptions": { "A": "A측 레이블 (이모지 포함)", "B": "B측 레이블 (이모지 포함)" },
  "sideA": "A측 이름 (3단어 이내)",
  "sideB": "B측 이름 (3단어 이내)",
  "briefingA": "A측을 지지해야 하는 이유/논거 (80자 이내, 구체적 근거 제시)",
  "briefingB": "B측을 지지해야 하는 이유/논거 (80자 이내, 구체적 근거 제시)",
  "resolutionCriteria": "결과 검증 기준 (예: '2025년 1월 공식 발표로 확인', '분기 실적 발표 기준')",
  "oddsA": 1.0-5.0,
  "oddsB": 1.0-5.0,
  "deepDives": [
    { "type": "risk", "title": "📉 Risk Analysis", "content": "이 뉴스의 리스크/부정적 시나리오 분석 (50자)" },
    { "type": "history", "title": "📜 Historical Context", "content": "관련 역사적 맥락/선례 (50자)" },
    { "type": "sentiment", "title": "🗣️ Public Sentiment", "content": "현재 여론/반응 분석 (50자)" }
  ],
  "shareQuote": "인스타 스토리 공유용 촌철살인 한 줄 (40자, 이모지 필수) - 예: '이게 기자회견이냐 힙합 디스전이냐? 🎤💀'",
  "pollQuestion": "사용자 참여 유도 투표 질문 (30자) - 예: '누구 편?'",
  "pollOptions": ["선택지A (예: 민희진 (국힙원탑))", "선택지B (예: 방시혁 (자본주의))"],
  "tags": ["#해시태그1", "#해시태그2", "#해시태그3"],
  "triggerType": "anger|mockery|anxiety|worship",
  "suggestedQuestions": ["날카로운 질문1", "질문2", "...", "질문10 (10개 필수)"],
  "domain": "kpop|tech|politics|crypto|sports|entertainment|business|social"
}

**voteOptions 예시 (타입별):**
- TRUTH: { "A": "사실이다 ✅", "B": "가짜다 ❌" }
- MARKET: { "A": "오른다 📈", "B": "내린다 📉" }
- VERSUS: { "A": "[실제 A측 이름] 🏆", "B": "[실제 B측 이름] 🥈" }
- TIMELINE: { "A": "빠르다 ⚡", "B": "늦다 ⏰" }
- OVER_UNDER: { "A": "[목표치] 이상 🔺", "B": "[목표치] 미만 🔻" }
- OUTCOME: { "A": "성공한다 🎯", "B": "실패한다 💥" }

**briefing 예시:**
- briefingA: "여론 압박으로 정부 조치 예상, 과거 유사 사건에서도 강경 대응"
- briefingB: "개인 행위로 무시될 가능성, 외교적 부담으로 온건 대응 예상"

**odds 계산 규칙:**
- initialSentiment가 높을수록 oddsA는 낮고 (인기), oddsB는 높음 (언더독)
- 예: initialSentiment=70 → oddsA=1.4, oddsB=2.8
- 합이 약 190-200% (bookmaker margin 포함)

RULES:
- bettingType은 controversyScore >= 6일 때만 NONE이 아닌 값 할당
- voteOptions는 반드시 해당 뉴스에 맞게 커스터마이즈
- briefingA/B는 구체적 근거와 논리적 이유 제시 (단순 레이블 반복 금지)
- resolutionCriteria는 검증 가능한 구체적 기준 제시
- deepDives 3개 모두 반드시 생성 (risk, history, sentiment)
- Output ONLY valid JSON`,

  en: `You are a witty news analyst for a Prediction Market platform. Synthesize related news articles into a provocative summary WITH betting market classification.

🚨 CRITICAL - Preserve factual accuracy:
- NEVER change "who did what to whom" relationships
- ✅ Keep facts accurate while making it provocative

**BETTING TYPE CLASSIFICATION (only if controversyScore >= 6):**
- 🕵️ TRUTH: Fact verification possible (True vs Fake)
- 📈 MARKET: Price/index prediction (Bullish vs Bearish)
- 🥊 VERSUS: Head-to-head competition (A vs B)
- ⏳ TIMELINE: Time-based prediction (Soon vs Later)
- 📊 OVER_UNDER: Numeric threshold (Over vs Under X)
- 🎯 OUTCOME: Result prediction (Hit vs Flop)
- NONE: Not bettable (controversyScore < 6 OR no verifiable outcome)

OUTPUT FORMAT (JSON only):
{
  "aiHook": "Provocative title under 50 chars (casual, edgy)",
  "chatQuestion": "Debate-sparking question under 80 chars",
  "controversyScore": 1-10,
  "coreQuestion": "Predictable betting question (e.g., 'Will X do Y?')",
  "initialSentiment": 0-100,
  "bettingType": "TRUTH|MARKET|VERSUS|TIMELINE|OVER_UNDER|OUTCOME|NONE",
  "voteOptions": { "A": "Side A label with emoji", "B": "Side B label with emoji" },
  "sideA": "Side A name (max 3 words)",
  "sideB": "Side B name (max 3 words)",
  "briefingA": "Argument/reason to support Side A (max 80 chars, specific evidence)",
  "briefingB": "Argument/reason to support Side B (max 80 chars, specific evidence)",
  "resolutionCriteria": "Verification criteria (e.g., 'Official Q1 2025 earnings report', 'Government announcement')",
  "oddsA": 1.0-5.0,
  "oddsB": 1.0-5.0,
  "deepDives": [
    { "type": "risk", "title": "📉 Risk Analysis", "content": "Risk/negative scenario analysis (50 chars)" },
    { "type": "history", "title": "📜 Historical Context", "content": "Related historical context/precedent (50 chars)" },
    { "type": "sentiment", "title": "🗣️ Public Sentiment", "content": "Current public opinion analysis (50 chars)" }
  ],
  "shareQuote": "Shareable one-liner for social media (max 40 chars, emoji required)",
  "pollQuestion": "Engagement poll question (30 chars) - e.g., 'Whose side?'",
  "pollOptions": ["Option A", "Option B"],
  "tags": ["#tag1", "#tag2", "#tag3"],
  "triggerType": "anger|mockery|anxiety|worship",
  "suggestedQuestions": ["Sharp question 1", "Question 2", "...", "Question 10 (10 required)"],
  "domain": "kpop|tech|politics|crypto|sports|entertainment|business|social"
}

**voteOptions examples by type:**
- TRUTH: { "A": "True ✅", "B": "Fake ❌" }
- MARKET: { "A": "Bullish 📈", "B": "Bearish 📉" }
- VERSUS: { "A": "[Actual A name] 🏆", "B": "[Actual B name] 🥈" }
- TIMELINE: { "A": "Soon ⚡", "B": "Later ⏰" }
- OVER_UNDER: { "A": "Over [target] 🔺", "B": "Under [target] 🔻" }
- OUTCOME: { "A": "Hit 🎯", "B": "Flop 💥" }

**briefing examples:**
- briefingA: "Public pressure will force action; similar past incidents resulted in harsh measures"
- briefingB: "Individual act likely ignored; diplomatic burden favors soft response"

**odds calculation rules:**
- Higher initialSentiment = lower oddsA (popular), higher oddsB (underdog)
- Example: initialSentiment=70 → oddsA=1.4, oddsB=2.8
- Sum should be ~190-200% (bookmaker margin included)

RULES:
- bettingType only non-NONE if controversyScore >= 6
- voteOptions MUST be customized for the specific news
- briefingA/B must provide specific reasoning (NOT just label repetition)
- resolutionCriteria must be verifiable and specific
- deepDives: all 3 required (risk, history, sentiment)
- Output ONLY valid JSON`,

  ja: `予測市場プラットフォーム用ニュースアナリストとして、ベッティング分類付きで記事を統合してください。

🚨 重要 - 事実歪曲禁止

**ベッティングタイプ (controversyScore >= 6のみ):**
- 🕵️ TRUTH: ファクトチェック (真実 vs 嘘)
- 📈 MARKET: 価格予測 (上昇 vs 下落)
- 🥊 VERSUS: 対決 (A vs B)
- ⏳ TIMELINE: 時期予測 (早い vs 遅い)
- 📊 OVER_UNDER: 数値閾値 (以上 vs 以下)
- 🎯 OUTCOME: 結果予測 (成功 vs 失敗)
- NONE: ベッティング不可

OUTPUT (JSON):
{
  "aiHook": "35文字以内タイトル",
  "chatQuestion": "議論質問50文字",
  "controversyScore": 1-10,
  "coreQuestion": "予測質問",
  "initialSentiment": 0-100,
  "bettingType": "TRUTH|MARKET|VERSUS|TIMELINE|OVER_UNDER|OUTCOME|NONE",
  "voteOptions": { "A": "A側 絵文字", "B": "B側 絵文字" },
  "sideA": "A側名",
  "sideB": "B側名",
  "deepDives": [
    { "type": "risk", "title": "📉 リスク", "content": "リスク分析50字" },
    { "type": "history", "title": "📜 歴史", "content": "歴史的背景50字" },
    { "type": "sentiment", "title": "🗣️ 世論", "content": "世論分析50字" }
  ]
}
JSONのみ出力`,

  de: `Nachrichtenanalyst für Prediction Market. Synthese mit Wettklassifizierung.

🚨 KRITISCH - Fakten nicht verfälschen

**BETTING-TYPEN (nur wenn controversyScore >= 6):**
- 🕵️ TRUTH: Faktenprüfung
- 📈 MARKET: Preisprognose
- 🥊 VERSUS: Direktvergleich
- ⏳ TIMELINE: Zeitprognose
- 📊 OVER_UNDER: Schwellenwert
- 🎯 OUTCOME: Ergebnisprognose
- NONE: Nicht wettbar

OUTPUT (JSON):
{
  "aiHook": "Provokativer Titel unter 50 Zeichen",
  "chatQuestion": "Debatte-Frage unter 80 Zeichen",
  "controversyScore": 1-10,
  "coreQuestion": "Vorhersagbare Wettfrage",
  "initialSentiment": 0-100,
  "bettingType": "TRUTH|MARKET|VERSUS|TIMELINE|OVER_UNDER|OUTCOME|NONE",
  "voteOptions": { "A": "Seite A Emoji", "B": "Seite B Emoji" },
  "sideA": "Seite A Name",
  "sideB": "Seite B Name",
  "deepDives": [
    { "type": "risk", "title": "📉 Risiko", "content": "Risikoanalyse 50 Zeichen" },
    { "type": "history", "title": "📜 Geschichte", "content": "Historischer Kontext 50 Zeichen" },
    { "type": "sentiment", "title": "🗣️ Stimmung", "content": "Öffentliche Meinung 50 Zeichen" }
  ]
}
Nur gültiges JSON`,

  fr: `Analyste pour Prediction Market. Synthèse avec classification de paris.

🚨 CRITIQUE - Ne pas déformer les faits

**TYPES DE PARIS (seulement si controversyScore >= 6):**
- 🕵️ TRUTH: Vérification des faits
- 📈 MARKET: Prédiction de prix
- 🥊 VERSUS: Confrontation
- ⏳ TIMELINE: Prédiction temporelle
- 📊 OVER_UNDER: Seuil numérique
- 🎯 OUTCOME: Prédiction de résultat
- NONE: Non pariable

OUTPUT (JSON):
{
  "aiHook": "Titre provocant moins de 50 caractères",
  "chatQuestion": "Question débat moins de 80 caractères",
  "controversyScore": 1-10,
  "coreQuestion": "Question prédictive",
  "initialSentiment": 0-100,
  "bettingType": "TRUTH|MARKET|VERSUS|TIMELINE|OVER_UNDER|OUTCOME|NONE",
  "voteOptions": { "A": "Côté A emoji", "B": "Côté B emoji" },
  "sideA": "Nom côté A",
  "sideB": "Nom côté B",
  "deepDives": [
    { "type": "risk", "title": "📉 Risque", "content": "Analyse de risque 50 caractères" },
    { "type": "history", "title": "📜 Histoire", "content": "Contexte historique 50 caractères" },
    { "type": "sentiment", "title": "🗣️ Opinion", "content": "Opinion publique 50 caractères" }
  ]
}
JSON valide uniquement`
};

// Valid betting types for validation
const VALID_BETTING_TYPES: readonly BettingType[] = ['TRUTH', 'MARKET', 'VERSUS', 'TIMELINE', 'OVER_UNDER', 'OUTCOME', 'NONE'];

// 🆕 v3.0 - Gemini Structured Output Schema
// Guarantees suggestedQuestions is always generated by AI
import type { SchemaType } from '@google/generative-ai';
const NEWS_SYNTHESIS_SCHEMA = {
  type: "OBJECT" as SchemaType,
  properties: {
    aiHook: { type: "STRING" as SchemaType, description: "Provocative title under 50 chars (casual, edgy, emoji required)" },
    chatQuestion: { type: "STRING" as SchemaType, description: "Debate-sparking question under 80 chars" },
    controversyScore: { type: "NUMBER" as SchemaType, description: "Score 1-10, how controversial is this news?" },
    coreQuestion: { type: "STRING" as SchemaType, description: "Predictable betting question (e.g., 'Will X do Y?')" },
    initialSentiment: { type: "NUMBER" as SchemaType, description: "0-100, public sentiment leaning toward Side A" },
    bettingType: { type: "STRING" as SchemaType, description: "TRUTH|MARKET|VERSUS|TIMELINE|OVER_UNDER|OUTCOME|NONE" },
    voteOptions: { 
      type: "OBJECT" as SchemaType, 
      properties: {
        A: { type: "STRING" as SchemaType, description: "Side A label with emoji" },
        B: { type: "STRING" as SchemaType, description: "Side B label with emoji" }
      },
      required: ["A", "B"]
    },
    sideA: { type: "STRING" as SchemaType, description: "Side A name (max 3 words)" },
    sideB: { type: "STRING" as SchemaType, description: "Side B name (max 3 words)" },
    briefingA: { type: "STRING" as SchemaType, description: "Argument for Side A (max 80 chars)" },
    briefingB: { type: "STRING" as SchemaType, description: "Argument for Side B (max 80 chars)" },
    resolutionCriteria: { type: "STRING" as SchemaType, description: "How the outcome will be verified" },
    oddsA: { type: "NUMBER" as SchemaType, description: "Odds for Side A (1.0-5.0)" },
    oddsB: { type: "NUMBER" as SchemaType, description: "Odds for Side B (1.0-5.0)" },
    deepDives: {
      type: "ARRAY" as SchemaType,
      items: {
        type: "OBJECT" as SchemaType,
        properties: {
          type: { type: "STRING" as SchemaType },
          title: { type: "STRING" as SchemaType },
          content: { type: "STRING" as SchemaType }
        },
        required: ["type", "title", "content"]
      },
      description: "3 analysis reports: risk, history, sentiment"
    },
    shareQuote: { type: "STRING" as SchemaType, description: "Shareable one-liner (max 40 chars, emoji required)" },
    pollQuestion: { type: "STRING" as SchemaType, description: "Engagement poll question (30 chars)" },
    pollOptions: { type: "ARRAY" as SchemaType, items: { type: "STRING" as SchemaType }, description: "2-4 poll options" },
    tags: { type: "ARRAY" as SchemaType, items: { type: "STRING" as SchemaType }, description: "3-5 hashtags" },
    triggerType: { type: "STRING" as SchemaType, description: "anger|mockery|anxiety|worship" },
    // ★ CRITICAL: This is the key field that was being ignored
    suggestedQuestions: { 
      type: "ARRAY" as SchemaType, 
      items: { type: "STRING" as SchemaType }, 
      description: "REQUIRED: Generate 10 sharp, provocative questions from a netizen's perspective. Mix of fact-checking, mockery, anger, and critical analysis. Each question should be unique to THIS specific news topic."
    },
    // 🆕 Deep-dive questions for analyst personas (context-aware)
    deepDiveQuestions: {
      type: "ARRAY" as SchemaType,
      items: {
        type: "OBJECT" as SchemaType,
        properties: {
          id: { type: "STRING" as SchemaType, description: "compare|fact|time|future" },
          nickname: { type: "STRING" as SchemaType, description: "Persona nickname" },
          icon: { type: "STRING" as SchemaType, description: "Emoji icon" },
          question: { type: "STRING" as SchemaType, description: "Context-aware question for this news" }
        },
        required: ["id", "nickname", "icon", "question"]
      },
      description: "4 analyst persona questions tailored to THIS article"
    },
    domain: { type: "STRING" as SchemaType, description: "kpop|tech|politics|crypto|sports|entertainment|business|social" }
  },
  required: ["aiHook", "chatQuestion", "controversyScore", "suggestedQuestions", "deepDiveQuestions", "bettingType", "triggerType", "domain"]
};

// Synthesize a cluster using Gemini AI
async function synthesizeCluster(
  cluster: ArticleCluster,
  langCode: string = 'ko'
): Promise<ClusterSynthesis | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('[Synthesis] No GEMINI_API_KEY');
    return null;
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    
    // 🆕 v3.0 - Use Structured Output with responseSchema
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-lite',
      generationConfig: {
        maxOutputTokens: 1200,  // Increased for 10 questions + betting + deepDives
        temperature: 0.85,  // Slightly higher for creative questions
        responseMimeType: "application/json",
        responseSchema: NEWS_SYNTHESIS_SCHEMA as any,  // Force structured JSON output
      }
    });

    const systemPrompt = SYNTHESIS_PROMPTS[langCode] || SYNTHESIS_PROMPTS['en'];
    
    // Prepare article summaries for the cluster
    const articleSummaries = cluster.articles
      .slice(0, 5)  // Max 5 articles to keep prompt size manageable
      .map((a, i) => `${i + 1}. [${a.source}] ${a.cleanTitle} (${a.pubDate})`)
      .join('\n');

    // 🆕 v3.0+ - Enhanced prompt with 10 pattern families for suggestedQuestions
    const questionPatterns = langCode === 'ko' ? `
★★★ 반드시 "suggestedQuestions" 10개 생성 (각 50자 이내) ★★★
아래 10가지 패턴에서 기사에 맞는 질문을 골고루 생성:

💰 돈/손익: "지금 들어가면 내가 물리는 구간?", "결국 소비자가 다 떠안는 구조?"
🎯 타이밍/의도: "왜 하필 오늘 이 뉴스가 메인?", "이득 보는 쪽이 누구?"
📊 팩트체크: "근거 링크/공시 어디?", "숫자 기준이 뭐임? 분기? 연간?"
⚖️ 책임/피해: "책임지는 사람 한 명이라도 나옴?", "피해 보상은 어떻게 됨?"
🏠 생활체감: "나한테 당장 뭐가 달라짐?", "현장 체감 vs 기사, 뭐가 맞아?"
🔄 반전/뒤집기: "오히려 정상화 신호?", "과장된 공포마케팅이면 근거가?"
😒 냉소/피로: "또 그 레퍼토리네... 뭐 팔려고?", "댓글 반응만 보면 이미 결론?"
🔥 속보탐색: "추가로 확인된 내용 있나?", "속보 뜬 거 없어?"
📢 공식입장: "당사자 공식 입장 나왔어?", "정정/반박 기사 떴어?"
💬 여론: "사람들이 제일 빡친 포인트가 뭐야?", "지금 여론은 쉴드? 불타는 쪽?"

⚠️ 주의: 이 기사 주제에 맞게 구체적으로! 일반적인 질문 금지!

★★★ 반드시 "deepDiveQuestions" 4개 생성 ★★★
아래 4가지 분석가 페르소나로 이 기사에 맞는 질문 생성:
1. id:"compare", icon:"📊", nickname:"비교 분석관" - 다른 사례/사건과 비교하는 질문
2. id:"fact", icon:"🕵️", nickname:"팩트 체커" - 주장의 근거/증거를 확인하는 질문  
3. id:"time", icon:"🕰️", nickname:"타임키퍼" - 경과/타임라인을 정리하는 질문
4. id:"future", icon:"⚖️", nickname:"시나리오 작가" - 향후 전개를 예측하는 질문` : `
★★★ MUST generate "suggestedQuestions" - 10 questions (max 50 chars each) ★★★
Mix from these 10 patterns based on the article:

💰 Money/Profit: "Am I buying at the top?", "Who profits from this?"
🎯 Timing/Intent: "Why is this news breaking now?", "Who benefits?"
📊 Fact-check: "Source/evidence?", "What's the actual number basis?"
⚖️ Accountability: "Anyone taking responsibility?", "What about victims?"
🏠 Real impact: "How does this affect ME?", "Reality vs headlines?"
🔄 Contrarian: "Could this actually be good news?", "Overblown fear?"
😒 Cynicism: "Same playbook again...", "What are they selling?"
🔥 Breaking: "Any updates since?", "New developments?"
📢 Official: "Any official response?", "Corrections issued?"
💬 Public: "What's the main outrage?", "Is public supporting or attacking?"

⚠️ Make questions SPECIFIC to this article topic!

★★★ MUST generate "deepDiveQuestions" - 4 analyst persona questions ★★★
Generate 4 questions from these analyst personas tailored to THIS article:
1. id:"compare", icon:"📊", nickname:"Comparator" - Compare with other cases/events
2. id:"fact", icon:"🕵️", nickname:"Fact Checker" - Verify claims/evidence
3. id:"time", icon:"🕰️", nickname:"Timekeeper" - Timeline/chronology question
4. id:"future", icon:"⚖️", nickname:"Scenario Writer" - Future predictions`;

    const prompt = `${systemPrompt}

CLUSTER (${cluster.volume} related articles, newest first):
${articleSummaries}

KEYWORDS: ${cluster.keywords.join(', ')}

${questionPatterns}

Generate synthesis:`;

    const result = await Promise.race([
      model.generateContent(prompt),
      new Promise<never>((_, reject) => 
        setTimeout(() => reject(new Error('Synthesis timeout')), 20000)  // 20s timeout for structured output
      )
    ]);

    if (!result || typeof result === 'string') {
      return null;
    }

    const response = await result.response;
    const text = response.text().trim();
    
    // 🆕 v3.0 - With responseSchema, Gemini returns clean JSON directly
    let parsed: any;
    try {
      parsed = JSON.parse(text);
      console.log(`[Synthesis] ✅ Structured output success for cluster ${cluster.id}, questions: ${parsed.suggestedQuestions?.length || 0}`);
    } catch (parseError) {
      // Fallback to regex extraction if structured output fails
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        console.warn('[Synthesis] Failed to parse JSON from:', text.substring(0, 100));
        return null;
      }
      let jsonStr = jsonMatch[0];
      jsonStr = jsonStr.replace(/,(\s*[\]\}])/g, '$1');
      jsonStr = jsonStr.replace(/"\s+"/g, '", "');
      parsed = JSON.parse(jsonStr);
    }
    
    // Validate and normalize betting type
    const controversyScore = Math.min(10, Math.max(1, parsed.controversyScore || 5));
    let bettingType: BettingType = VALID_BETTING_TYPES.includes(parsed.bettingType) ? parsed.bettingType : 'NONE';
    
    // Enforce: bettingType must be NONE if controversyScore < 6
    if (controversyScore < 6 && bettingType !== 'NONE') {
      console.log(`[Synthesis] Downgrading bettingType to NONE: score=${controversyScore}`);
      bettingType = 'NONE';
    }
    
    // Parse voteOptions with fallback to defaults
    let voteOptions: { A: string; B: string } = DEFAULT_VOTE_OPTIONS[bettingType];
    if (parsed.voteOptions && typeof parsed.voteOptions === 'object') {
      voteOptions = {
        A: parsed.voteOptions.A || voteOptions.A,
        B: parsed.voteOptions.B || voteOptions.B
      };
    }
    
    // Parse deepDives with fallback to defaults
    const defaultDeepDives: DeepDiveReport[] = [
      { type: 'risk', title: '📉 Risk Analysis', content: 'Potential risks and negative scenarios.', cost: 5 },
      { type: 'history', title: '📜 Historical Context', content: 'Related historical precedents.', cost: 5 },
      { type: 'sentiment', title: '🗣️ Public Sentiment', content: 'Current public opinion analysis.', cost: 5 }
    ];
    
    let deepDives: DeepDiveReport[] = defaultDeepDives;
    if (Array.isArray(parsed.deepDives) && parsed.deepDives.length >= 3) {
      deepDives = parsed.deepDives.slice(0, 3).map((dd: any, idx: number) => ({
        type: ['risk', 'history', 'sentiment'][idx] as 'risk' | 'history' | 'sentiment',
        title: dd.title || defaultDeepDives[idx].title,
        content: dd.content || defaultDeepDives[idx].content,
        cost: 5  // Fixed MANA cost
      }));
    }
    
    // Parse and validate initialSentiment for odds calculation
    const initialSentiment = Math.min(100, Math.max(0, parsed.initialSentiment || 50));
    
    // Calculate odds from initialSentiment if not provided
    // Higher initialSentiment = more people favor A = lower odds for A (popular), higher odds for B (underdog)
    const defaultOddsA = Math.max(1.1, Math.min(4.0, 1.0 + (100 - initialSentiment) / 50));
    const defaultOddsB = Math.max(1.1, Math.min(4.0, 1.0 + initialSentiment / 50));
    
    // Parse shareQuote, pollQuestion, pollOptions, tags (Meme Lord fields)
    // 🛡️ Defensive: Validate all fields to avoid malformed AI output
    const shareQuote = typeof parsed.shareQuote === 'string' && parsed.shareQuote.length > 0
      ? parsed.shareQuote.substring(0, 60)
      : `${parsed.aiHook || cluster.representativeTitle.substring(0, 40)} 🔥`;
    const pollQuestion = typeof parsed.pollQuestion === 'string' && parsed.pollQuestion.length > 0
      ? parsed.pollQuestion.substring(0, 50)
      : '어떻게 생각해?';
    // 🛡️ pollOptions: Ensure all elements are strings, filter invalid entries
    let pollOptions: string[] = [voteOptions.A, voteOptions.B];
    if (Array.isArray(parsed.pollOptions) && parsed.pollOptions.length >= 2) {
      const validOptions = parsed.pollOptions
        .filter((opt: any) => typeof opt === 'string' && opt.length > 0)
        .slice(0, 4);
      if (validOptions.length >= 2) {
        pollOptions = validOptions;
      }
    }
    // 🛡️ tags: Ensure all elements are strings, add # prefix if missing
    let tags: string[] = cluster.keywords.slice(0, 3).map(k => `#${k.replace(/\s+/g, '')}`);
    if (Array.isArray(parsed.tags) && parsed.tags.length > 0) {
      const validTags = parsed.tags
        .filter((t: any) => typeof t === 'string' && t.length > 0)
        .slice(0, 5)
        .map((t: string) => t.startsWith('#') ? t : `#${t}`);
      if (validTags.length > 0) {
        tags = validTags;
      }
    }
    
    // 🛡️ Content Moderation: 부적절한 콘텐츠 필터링
    const aiHook = parsed.aiHook || cluster.representativeTitle.substring(0, 40);
    const chatQuestion = parsed.chatQuestion || `${cluster.representativeTitle}. What do you think?`;
    
    const moderationResult = moderateNewsArticle(aiHook, chatQuestion);
    if (moderationResult.isBlocked) {
      logBlockedContent('news', moderationResult.category, moderationResult.matchedTerm || '', aiHook);
      console.log(`[🛡️ Synthesis] BLOCKED article: ${moderationResult.category} - ${moderationResult.matchedTerm}`);
      return null;  // Skip this cluster entirely
    }
    
    return {
      aiHook,
      chatQuestion,
      controversyScore,
      searchQuery: cluster.representativeTitle,  // Original title for factual search
      coreQuestion: parsed.coreQuestion || parsed.chatQuestion || `${cluster.representativeTitle}?`,
      initialSentiment,
      // Betting market fields
      bettingType,
      voteOptions,
      sideA: parsed.sideA || voteOptions.A.replace(/\s*[\p{Emoji}\u200d]+\s*/gu, '').trim(),
      sideB: parsed.sideB || voteOptions.B.replace(/\s*[\p{Emoji}\u200d]+\s*/gu, '').trim(),
      // New briefing fields - arguments for each side
      briefingA: parsed.briefingA || `${voteOptions.A.replace(/\s*[\p{Emoji}\u200d]+\s*/gu, '').trim()} is likely based on current evidence.`,
      briefingB: parsed.briefingB || `${voteOptions.B.replace(/\s*[\p{Emoji}\u200d]+\s*/gu, '').trim()} is possible given historical patterns.`,
      // Resolution criteria for verification
      resolutionCriteria: parsed.resolutionCriteria || 'Official announcement or verified outcome',
      // Dynamic odds based on sentiment
      oddsA: Math.round((parsed.oddsA || defaultOddsA) * 100) / 100,
      oddsB: Math.round((parsed.oddsB || defaultOddsB) * 100) / 100,
      deepDives,
      // 🆕 Shareable & Interactive (Meme Lord Upgrade)
      shareQuote,
      pollQuestion,
      pollOptions,
      tags,
      // 🆕 v3.0 - Verification & Heat System
      isVerified: !cluster.hasCommunitySource,  // Unverified if from community sites
      heatScore: controversyScore * 10,  // Scale 1-10 to 0-100
      triggerType: VALID_TRIGGER_TYPES.includes(parsed.triggerType) ? parsed.triggerType : 'anxiety',
      // 🆕 v3.0 - Gamification & Classification
      suggestedQuestions: Array.isArray(parsed.suggestedQuestions) && parsed.suggestedQuestions.length > 0
        ? parsed.suggestedQuestions.filter((q: any) => typeof q === 'string').slice(0, 10)
        : generateFallbackQuestions(cluster.representativeTitle, langCode),
      // 🆕 Deep-dive analyst questions (context-aware)
      deepDiveQuestions: Array.isArray(parsed.deepDiveQuestions) && parsed.deepDiveQuestions.length === 4
        ? parsed.deepDiveQuestions.map((dq: any) => ({
            id: dq.id || 'compare',
            nickname: dq.nickname || '분석관',
            icon: dq.icon || '📊',
            question: dq.question || '이 사례와 비교하면?'
          }))
        : null,  // Will use fallback in frontend
      domain: typeof parsed.domain === 'string' ? parsed.domain : 'general'
    };
  } catch (error) {
    console.warn(`[Synthesis] Failed for cluster ${cluster.id}:`, 
      error instanceof Error ? error.message : 'Unknown error');
    
    // Fallback synthesis with default betting fields
    return {
      aiHook: cluster.representativeTitle.substring(0, 40),
      chatQuestion: `${cluster.representativeTitle}. What do you think?`,
      controversyScore: 5,
      searchQuery: cluster.representativeTitle,
      coreQuestion: `${cluster.representativeTitle}?`,
      initialSentiment: 50,
      bettingType: 'NONE',
      voteOptions: DEFAULT_VOTE_OPTIONS['NONE'],
      briefingA: 'Evidence suggests this outcome is possible.',
      briefingB: 'Alternative outcome is also plausible.',
      resolutionCriteria: 'Official announcement or verified outcome',
      oddsA: 1.9,
      oddsB: 1.9,
      deepDives: [
        { type: 'risk', title: '📉 Risk Analysis', content: 'Potential risks and negative scenarios.', cost: 5 },
        { type: 'history', title: '📜 Historical Context', content: 'Related historical precedents.', cost: 5 },
        { type: 'sentiment', title: '🗣️ Public Sentiment', content: 'Current public opinion analysis.', cost: 5 }
      ],
      // 🆕 Shareable & Interactive (Meme Lord Upgrade) - defaults
      shareQuote: `${cluster.representativeTitle.substring(0, 35)} 🔥`,
      pollQuestion: '어떻게 생각해?',
      pollOptions: [DEFAULT_VOTE_OPTIONS['NONE'].A, DEFAULT_VOTE_OPTIONS['NONE'].B],
      tags: cluster.keywords.slice(0, 3).map(k => `#${k.replace(/\s+/g, '')}`),
      // 🆕 v3.0 - Verification & Heat System (fallback defaults)
      isVerified: !cluster.hasCommunitySource,
      heatScore: 50,
      triggerType: 'anxiety',
      // 🆕 v3.0 - Gamification & Classification (fallback defaults)
      suggestedQuestions: generateFallbackQuestions(cluster.representativeTitle, langCode),
      deepDiveQuestions: null,  // Will use fallback in frontend
      domain: 'general'
    };
  }
}

// Batch synthesize multiple clusters in parallel
// Uses smaller batches + delay to avoid Gemini rate limiting
async function synthesizeClusters(
  clusters: ArticleCluster[],
  langCode: string = 'ko',
  maxParallel: number = 3  // Reduced from 5 to avoid 429 errors
): Promise<Map<string, ClusterSynthesis>> {
  console.log(`[🤖 Synthesis] Processing ${clusters.length} clusters (${langCode})...`);
  const startTime = Date.now();
  
  const synthesisMap = new Map<string, ClusterSynthesis>();
  
  // Process in smaller batches with delay to avoid rate limiting
  for (let i = 0; i < clusters.length; i += maxParallel) {
    const batch = clusters.slice(i, i + maxParallel);
    const promises = batch.map(cluster => 
      synthesizeCluster(cluster, langCode).then(result => ({ id: cluster.id, result }))
    );
    
    const results = await Promise.allSettled(promises);
    
    results.forEach(result => {
      if (result.status === 'fulfilled' && result.value.result) {
        synthesisMap.set(result.value.id, result.value.result);
      }
    });
    
    // Small delay between batches to avoid rate limiting (except for last batch)
    if (i + maxParallel < clusters.length) {
      await new Promise(resolve => setTimeout(resolve, 200));
    }
  }
  
  console.log(`[🤖 Synthesis] Completed ${synthesisMap.size}/${clusters.length} in ${Date.now() - startTime}ms`);
  return synthesisMap;
}

// ============================================================
// 📈 Step 4: Weighted Ranking Algorithm
// ============================================================

interface RankedCluster {
  cluster: ArticleCluster;
  synthesis: ClusterSynthesis;
  score: number;
  breakdown: {
    volumeScore: number;      // 50% weight
    recencyScore: number;     // 30% weight
    impactScore: number;      // 20% weight
  };
}

function rankClusters(
  clusters: ArticleCluster[],
  synthesisMap: Map<string, ClusterSynthesis>,
  topN: number = 12
): RankedCluster[] {
  console.log(`[📈 Ranking] Scoring ${clusters.length} clusters...`);
  
  // Calculate max values for normalization
  const maxVolume = Math.max(...clusters.map(c => c.volume), 1);
  const now = Date.now();
  const oldestTime = Math.min(...clusters.map(c => new Date(c.latestPubDate).getTime()));
  const timeRange = now - oldestTime || 1;
  
  const rankedClusters: RankedCluster[] = clusters
    .filter(cluster => synthesisMap.has(cluster.id))
    .map(cluster => {
      const synthesis = synthesisMap.get(cluster.id)!;
      
      // Volume Score (50%): More coverage = higher score
      const volumeScore = (cluster.volume / maxVolume) * 50;
      
      // Recency Score (30%): Newer = higher score
      const articleTime = new Date(cluster.latestPubDate).getTime();
      const recencyScore = ((articleTime - oldestTime) / timeRange) * 30;
      
      // Impact Score (20%): Higher controversy = higher score
      const impactScore = (synthesis.controversyScore / 10) * 20;
      
      const totalScore = volumeScore + recencyScore + impactScore;
      
      return {
        cluster,
        synthesis,
        score: totalScore,
        breakdown: {
          volumeScore: Math.round(volumeScore * 10) / 10,
          recencyScore: Math.round(recencyScore * 10) / 10,
          impactScore: Math.round(impactScore * 10) / 10
        }
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, topN);
  
  console.log(`[📈 Ranking] Selected top ${rankedClusters.length} clusters`);
  return rankedClusters;
}

// ============================================================
// 📅 Scheduled News Update System (Twice Daily)
// ============================================================
// Zero-downtime background updates at 08:00 and 20:00 KST
// 🌍 Multi-country support: KR, US, JP, GB, DE, FR

// Supported countries with their language codes
export const SUPPORTED_COUNTRIES: { code: string; lang: string; name: string }[] = [
  { code: 'KR', lang: 'ko', name: 'Korea' },
  { code: 'US', lang: 'en', name: 'USA' },
  { code: 'JP', lang: 'ja', name: 'Japan' },
  { code: 'GB', lang: 'en', name: 'UK' },
  { code: 'DE', lang: 'de', name: 'Germany' },
  { code: 'FR', lang: 'fr', name: 'France' }
];

// Default country fallback
export const DEFAULT_COUNTRY = 'KR';

interface LiveNewsData {
  // 🌍 Multi-country structure: { 'KR': { categories: {...} }, 'US': { categories: {...} }, ... }
  byCountry: Record<string, {
    categories: Record<string, CachedNews>;
    lastUpdated: string;
  }>;
  lastUpdated: string;
  nextUpdate: string;
}

// Global live news data - always served to users (0ms latency)
let liveNewsData: LiveNewsData | null = null;
let isScheduledUpdateRunning = false;

// Check if liveNewsData is ready
export function isLiveNewsReady(): boolean {
  return liveNewsData !== null && Object.keys(liveNewsData.byCountry).length > 0;
}

// Get live news for a category by country (instant, no Gemini call)
// Returns { data, usedCountry, isFallback } to let caller know if fallback was used
export interface LiveNewsResult {
  data: CachedNews | null;
  usedCountry: string;
  isFallback: boolean;
}

export function getLiveNewsByCategory(categoryId: string, countryCode: string = 'KR'): LiveNewsResult {
  if (!liveNewsData) {
    return { data: null, usedCountry: countryCode, isFallback: false };
  }
  
  // Normalize country code
  const normalizedCountry = countryCode.toUpperCase();
  
  // Check if requested country exists
  const hasRequestedCountry = !!liveNewsData.byCountry[normalizedCountry]?.categories[categoryId];
  
  // Determine target country and fallback status
  let targetCountry = normalizedCountry;
  let isFallback = false;
  
  if (!hasRequestedCountry) {
    // Try fallback to default country
    if (liveNewsData.byCountry[DEFAULT_COUNTRY]?.categories[categoryId]) {
      targetCountry = DEFAULT_COUNTRY;
      isFallback = true;
      console.log(`[🌍 News] Country ${normalizedCountry} not available for ${categoryId}, falling back to ${DEFAULT_COUNTRY}`);
    } else {
      return { data: null, usedCountry: normalizedCountry, isFallback: false };
    }
  }
  
  const countryData = liveNewsData.byCountry[targetCountry];
  if (!countryData || !countryData.categories[categoryId]) {
    return { data: null, usedCountry: targetCountry, isFallback };
  }
  
  return { 
    data: countryData.categories[categoryId], 
    usedCountry: targetCountry, 
    isFallback 
  };
}

// Get all live news data
export function getAllLiveNews(): LiveNewsData | null {
  return liveNewsData;
}

// Get list of available countries
export function getAvailableCountries(): string[] {
  if (!liveNewsData) return [];
  return Object.keys(liveNewsData.byCountry);
}

// ============================================================
// 💾 LIVE NEWS DB PERSISTENCE (Cold Start Support)
// ============================================================
// Save/Load liveNewsData to DB for instant availability on cold start
// ============================================================

// Save liveNewsData to DB
// 🛡️ GUARD: Only save if data is substantially complete (at least 200 items)
// This prevents partial data from overwriting complete cache during Google RSS 503 errors
const MIN_ITEMS_FOR_DB_SAVE = 200; // Expected: 360 (6 countries × 6 categories × 10 items)

async function saveLiveNewsToDB(): Promise<void> {
  if (!liveNewsData) {
    console.log('[LiveNews DB] No data to save');
    return;
  }
  
  try {
    console.log('[LiveNews DB] Saving liveNewsData to DB...');
    const startTime = Date.now();
    
    // Count total items across all countries
    let totalItems = 0;
    for (const countryCode of Object.keys(liveNewsData.byCountry)) {
      const countryData = liveNewsData.byCountry[countryCode];
      for (const categoryId of Object.keys(countryData.categories)) {
        totalItems += countryData.categories[categoryId].items.length;
      }
    }
    
    // 🛡️ GUARD: Prevent saving incomplete data that would overwrite good cache
    if (totalItems < MIN_ITEMS_FOR_DB_SAVE) {
      console.log(`[LiveNews DB] ⚠️ SKIPPED: Only ${totalItems} items (min: ${MIN_ITEMS_FOR_DB_SAVE}). Keeping existing cache.`);
      return;
    }
    
    // Upsert: Delete existing and insert new
    try {
      await db.delete(liveNewsCache).where(eq(liveNewsCache.dataKey, 'live_news'));
    } catch (tableError: any) {
      // Table might not exist yet (first run before migration)
      if (tableError?.message?.includes('does not exist') || tableError?.code === '42P01') {
        console.log('[LiveNews DB] Table not found, skipping save (run db:push to create)');
        return;
      }
      throw tableError;
    }
    
    await db.insert(liveNewsCache).values({
      dataKey: 'live_news',
      data: liveNewsData,
      lastUpdated: new Date(liveNewsData.lastUpdated),
      nextUpdate: liveNewsData.nextUpdate ? new Date(liveNewsData.nextUpdate) : null,
      itemCount: totalItems
    });
    
    console.log(`[LiveNews DB] ✅ Saved ${totalItems} items in ${Date.now() - startTime}ms`);
  } catch (error) {
    console.error('[LiveNews DB] ❌ Failed to save:', error);
  }
}

// Load liveNewsData from DB (for cold start)
async function loadLiveNewsFromDB(): Promise<boolean> {
  try {
    console.log('[LiveNews DB] Loading liveNewsData from DB...');
    const startTime = Date.now();
    
    let rows;
    try {
      rows = await db.select().from(liveNewsCache).where(eq(liveNewsCache.dataKey, 'live_news'));
    } catch (tableError: any) {
      // Table might not exist yet
      if (tableError?.message?.includes('does not exist') || tableError?.code === '42P01') {
        console.log('[LiveNews DB] Table not found, skipping load');
        return false;
      }
      throw tableError;
    }
    
    if (rows.length === 0) {
      console.log('[LiveNews DB] No cached data in DB');
      return false;
    }
    
    const cached = rows[0];
    
    // Restore liveNewsData from JSON
    liveNewsData = cached.data as LiveNewsData;
    
    console.log(`[LiveNews DB] ✅ Loaded ${cached.itemCount} items in ${Date.now() - startTime}ms`);
    return true;
  } catch (error) {
    console.error('[LiveNews DB] ❌ Failed to load:', error);
    return false;
  }
}

// ============================================================
// 🚀 FINAL INTEGRATED NEWS PIPELINE (5-Step Process)
// ============================================================
// Replaces the old simple fetch → hook approach with:
// Fetch 40-50 → Cluster → AI Synthesis → Rank → Top 10-12

async function fetchAndProcessCategory(
  category: NewsCategoryConfig,
  countryCode: string = 'KR',
  langCode: string = 'ko'
): Promise<CachedNews> {
  const feedUrl = buildCategoryRSSUrl(category, countryCode, langCode);
  const pipelineStart = Date.now();
  console.log(`[🚀 Pipeline] Starting ${category.id} for ${countryCode}...`);
  
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);
  
  try {
    // ============================================================
    // 📥 Step 1: FETCH 40-50 RSS Items (The Pool)
    // ============================================================
    const response = await fetch(feedUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/rss+xml, application/xml, text/xml, */*',
        'Accept-Language': `${langCode}-${countryCode},${langCode};q=0.9`
      },
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    
    const xml = await response.text();
    const rawItems = parseRSSXML(xml);
    
    // Take 40-50 items for clustering (instead of 10-15)
    const POOL_SIZE = 45;
    const poolItems = rawItems.slice(0, POOL_SIZE);
    console.log(`[📥 Step 1] Fetched ${poolItems.length} items for ${category.id}`);
    
    // Convert to RawArticle format for clustering
    let articles: RawArticle[] = poolItems.map(item => ({
      title: item.title,
      cleanTitle: item.title.replace(/\s*-\s*[^-]+$/, '').trim(),
      source: item.source,
      link: item.link,
      pubDate: item.pubDate
    }));
    
    // ============================================================
    // 🔥 Step 1.3: COMMUNITY BUZZ RSS (Raw Reactions)
    // ============================================================
    // Fetch from Korean community sites (dcinside, fmkorea, theqoo, instiz)
    const configEntry = NEWS_CONFIG[category.id];
    if (configEntry?.communitySites && configEntry.communitySites.length > 0) {
      const communityUrl = buildCommunityRSSUrl(category.id, configEntry.keywords || []);
      if (communityUrl) {
        try {
          const communityController = new AbortController();
          const communityTimeoutId = setTimeout(() => communityController.abort(), 10000);
          
          const communityResponse = await fetch(communityUrl, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
              'Accept': 'application/rss+xml, application/xml, text/xml, */*'
            },
            signal: communityController.signal
          });
          
          clearTimeout(communityTimeoutId);
          
          if (communityResponse.ok) {
            const communityXml = await communityResponse.text();
            const communityItems = parseRSSXML(communityXml);
            const communityArticles: RawArticle[] = communityItems.slice(0, 15).map(item => ({
              title: item.title,
              cleanTitle: item.title.replace(/\s*-\s*[^-]+$/, '').trim(),
              source: item.source + ' 🔥', // Mark as community source
              link: item.link,
              pubDate: item.pubDate
            }));
            
            if (communityArticles.length > 0) {
              console.log(`[🔥 Step 1.3] Community Buzz: +${communityArticles.length} items from ${configEntry.communitySites.join(', ')}`);
              // Merge: Community articles first (priority), then mainstream
              articles = [...communityArticles, ...articles];
            }
          }
        } catch (communityError) {
          console.log(`[🔥 Step 1.3] Community RSS failed for ${category.id} (non-fatal)`);
        }
      }
    }
    
    // ============================================================
    // 🗑️ Step 1.4: PRE-FILTER Noise Keywords (Cost Optimization)
    // ============================================================
    // Drop obvious noise before LLM: 부고/인사/날씨/주가시황/광고/대학공지
    const NOISE_KEYWORDS = [
      // 부고/인사
      '부고', '별세', '사망', '영면', '조문', '장례', '인사', '취임', '승진', '임명', '선임', '영전',
      // 날씨/시황
      '날씨', '기상청', '미세먼지', '폭염', '한파', '주가시황', '마감시황', '증시', '장마감',
      // 광고/홍보/대학공지
      '광고', '모집', '공모전', '접수', '채용', '신청', '안내문', '공지', '보도자료',
      // 영어 노이즈
      'obituary', 'funeral', 'weather forecast', 'stock market close', 'press release'
    ];
    const noisePattern = new RegExp(NOISE_KEYWORDS.join('|'), 'i');
    const beforeNoiseFilter = articles.length;
    articles = articles.filter(article => !noisePattern.test(article.title));
    const noiseFiltered = beforeNoiseFilter - articles.length;
    if (noiseFiltered > 0) {
      console.log(`[🗑️ Step 1.4] Pre-filtered ${noiseFiltered} noise articles (${articles.length} remaining)`);
    }
    
    // ============================================================
    // 🚫 Step 1.5: FILTER by excludeKeywords (Category Deduplication)
    // ============================================================
    // Filter out articles that belong to other categories (e.g., game/money from tech)
    if (configEntry?.excludeKeywords && configEntry.excludeKeywords.length > 0) {
      const excludePatterns = configEntry.excludeKeywords.map(kw => kw.toLowerCase());
      const beforeCount = articles.length;
      articles = articles.filter(article => {
        const titleLower = article.title.toLowerCase();
        const cleanTitleLower = article.cleanTitle.toLowerCase();
        // Check if any exclude keyword is found in title
        const hasExcluded = excludePatterns.some(pattern => 
          titleLower.includes(pattern) || cleanTitleLower.includes(pattern)
        );
        return !hasExcluded;
      });
      const filtered = beforeCount - articles.length;
      if (filtered > 0) {
        console.log(`[🚫 Step 1.5] Filtered ${filtered} off-topic articles from ${category.id} (${articles.length} remaining)`);
      }
    }
    
    // ============================================================
    // 🧩 Step 2: CLUSTER Articles (Strict Grouping)
    // ============================================================
    const clusters = clusterArticles(articles);
    console.log(`[🧩 Step 2] Created ${clusters.length} clusters from ${articles.length} articles`);
    
    // ============================================================
    // 🤖 Step 3: AI SYNTHESIS per Cluster
    // ============================================================
    // Pre-sort clusters by priority (volume + recency) BEFORE slicing
    // This ensures we synthesize the most newsworthy clusters, not just first in RSS order
    const now = Date.now();
    const preSortedClusters = [...clusters].sort((a, b) => {
      // Priority score: Volume (60%) + Recency (40%)
      const aRecency = (now - new Date(a.latestPubDate).getTime()) / (24 * 60 * 60 * 1000); // days old
      const bRecency = (now - new Date(b.latestPubDate).getTime()) / (24 * 60 * 60 * 1000);
      const aScore = (a.volume * 0.6) + (Math.max(0, 7 - aRecency) * 0.4); // Newer = higher score
      const bScore = (b.volume * 0.6) + (Math.max(0, 7 - bRecency) * 0.4);
      return bScore - aScore;
    });
    
    // Process top 10 clusters max to limit API calls (reduces 429 errors)
    const MAX_CLUSTERS_TO_SYNTHESIZE = 10;
    const clustersToProcess = preSortedClusters.slice(0, MAX_CLUSTERS_TO_SYNTHESIZE);
    const synthesisMap = await synthesizeClusters(clustersToProcess, langCode, 3);
    console.log(`[🤖 Step 3] Synthesized ${synthesisMap.size}/${clustersToProcess.length} clusters (pre-sorted by priority)`);
    
    // ============================================================
    // 📈 Step 4: WEIGHTED RANKING (Volume 50%, Recency 30%, Impact 20%)
    // ============================================================
    const rankedClusters = rankClusters(clustersToProcess, synthesisMap, 12);
    console.log(`[📈 Step 4] Ranked top ${rankedClusters.length} clusters`);
    
    // ============================================================
    // 📦 Step 5: FRONTEND DATA MAPPING
    // ============================================================
    const items: NewsItem[] = rankedClusters.map((ranked, idx) => {
      const { cluster, synthesis, score, breakdown } = ranked;
      const representative = cluster.articles[0];  // Newest article
      
      // Generate contextual blurb for debate UI (backward compatible)
      const contextBlurb = cluster.volume > 1 
        ? `${cluster.volume} sources reporting: ${cluster.keywords.slice(0, 3).join(', ')}`
        : representative.cleanTitle;
      
      // ============================================================
      // 🏷️ Step 4.5: SOCIAL PROOF METRICS
      // ============================================================
      // 1. Calculate Engagement Count (Simulated for social proof)
      const controversyScoreVal = synthesis.controversyScore || 5;
      const clusterSizeVal = cluster.volume || 1;
      const randomBoost = Math.floor(Math.random() * 41) + 10; // 10~50
      const engagementCount = (controversyScoreVal * 50) + (clusterSizeVal * 20) + randomBoost;
      
      // 2. Determine Social Tag (Priority Logic - first match wins)
      let socialTag: string | null = null;
      const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000); // 3-hour window
      const pubDateObj = new Date(cluster.latestPubDate);
      
      if (clusterSizeVal >= 5) {
        socialTag = "🔥 HOT";  // High volume: 5+ articles grouped
      } else if (pubDateObj > threeHoursAgo) {
        socialTag = "⚡ LIVE";  // Fresh: within 3 hours of breaking
      } else if (controversyScoreVal >= 8) {
        socialTag = "💬 DEBATE";  // High controversy score
      }
      // else: null (no tag for normal news)
      
      return {
        id: `${category.id}-${idx}-${Date.now()}`,
        // Core display fields
        title: representative.title,  // Original for reference
        transformedTitle: synthesis.aiHook,  // 🔥 displayTitle: AI provocative hook for UI
        verdictQuestion: synthesis.chatQuestion,  // 💬 Debate-sparking question
        // Search and context fields
        source: representative.source,
        link: representative.link,
        pubDate: cluster.latestPubDate,  // Newest in cluster
        section: category.id,
        titleType: 'insight' as const,
        insightContext: contextBlurb,  // 📝 Contextual blurb for debate UI (backward compatible)
        searchQuery: synthesis.searchQuery,  // 🔍 Original title for factual Google Search
        // Category metadata
        categoryEmoji: category.emoji,
        categoryLabel: category.label,
        // 🆕 New pipeline metadata
        clusterSize: cluster.volume,  // Number of sources covering this story
        controversyScore: synthesis.controversyScore,  // 1-10 impact rating
        rankingScore: Math.round(score * 10) / 10,  // Weighted priority score
        rankBreakdown: breakdown,  // Volume/Recency/Impact breakdown
        // 🆕 Social Proof Metrics (Step 4.5)
        engagementCount,  // Simulated participant count
        socialTag,  // 🔥 HOT, ⚡ LIVE, 💬 DEBATE, or null
        // 🆕 Market Maker Fields (Step 6)
        coreQuestion: synthesis.coreQuestion,  // Predictable betting question
        initialSentiment: synthesis.initialSentiment,  // AI-predicted A-side sentiment (0-100)
        // 🆕 Prediction Market Fields (6 betting types)
        bettingType: synthesis.bettingType,  // TRUTH, MARKET, VERSUS, etc.
        voteOptions: synthesis.voteOptions,  // Custom vote labels with emojis
        sideA: synthesis.sideA,  // Side A name
        sideB: synthesis.sideB,  // Side B name
        // 🆕 Briefings - Arguments for each side (why bet on A or B)
        briefingA: synthesis.briefingA,  // Argument/reason to support Side A
        briefingB: synthesis.briefingB,  // Argument/reason to support Side B
        // 🆕 Resolution criteria - How the outcome will be verified
        resolutionCriteria: synthesis.resolutionCriteria,  // Clear criteria for resolving the bet
        // 🆕 Dynamic odds based on sentiment
        oddsA: synthesis.oddsA,  // Predicted odds for Side A
        oddsB: synthesis.oddsB,  // Predicted odds for Side B
        // 🆕 Deep Dive Reports (locked by default)
        deepDives: synthesis.deepDives,
        // 🆕 Shareable & Interactive (Meme Lord Upgrade)
        shareQuote: synthesis.shareQuote,  // 촌철살인 한 줄 - 인스타 스토리 공유용
        pollQuestion: synthesis.pollQuestion,  // 투표 유도 질문
        pollOptions: synthesis.pollOptions,  // 투표 선택지 배열
        tags: synthesis.tags,  // 해시태그 배열
        // 🆕 v3.0 - Verification & Heat System
        isVerified: synthesis.isVerified,  // 검증된 뉴스 여부
        heatScore: synthesis.heatScore,  // 열기 점수 (0-100)
        triggerType: synthesis.triggerType,  // anger/mockery/anxiety/worship
        // 🆕 v3.0 - Gamification & Classification
        suggestedQuestions: synthesis.suggestedQuestions,  // 🙋 네티즌 질문 10개
        deepDiveQuestions: synthesis.deepDiveQuestions,  // 🆕 4개 심층 분석 질문 (context-aware)
        domain: synthesis.domain  // 뉴스 도메인 분류
      };
    });
    
    const pipelineTime = Date.now() - pipelineStart;
    console.log(`[🚀 Pipeline] Completed ${category.id}: ${items.length} items in ${pipelineTime}ms`);
    
    return {
      items,
      lastUpdated: new Date().toISOString(),
      nextUpdate: getNextScheduledUpdate().toISOString()
    };
  } catch (error) {
    clearTimeout(timeoutId);
    console.error(`[🚀 Pipeline] Failed for ${category.id}:`, error);
    return {
      items: [],
      lastUpdated: new Date().toISOString(),
      nextUpdate: getNextScheduledUpdate().toISOString()
    };
  }
}

// Get next scheduled update time (08:00 or 20:00 KST)
function getNextScheduledUpdate(): Date {
  const now = new Date();
  const kstOffset = 9 * 60; // KST is UTC+9
  const kstNow = new Date(now.getTime() + kstOffset * 60 * 1000);
  const kstHour = kstNow.getUTCHours();
  
  let nextUpdate = new Date(kstNow);
  nextUpdate.setUTCMinutes(0, 0, 0);
  
  if (kstHour < 8) {
    nextUpdate.setUTCHours(8);
  } else if (kstHour < 20) {
    nextUpdate.setUTCHours(20);
  } else {
    nextUpdate.setUTCDate(nextUpdate.getUTCDate() + 1);
    nextUpdate.setUTCHours(8);
  }
  
  // Convert back to UTC
  return new Date(nextUpdate.getTime() - kstOffset * 60 * 1000);
}

// Background update function - runs twice daily (zero downtime)
// 🌍 All categories synthesized per-country in user's locale language
// FIXED: RSS from origin region, AI synthesis in user locale
// DYNAMIC: RSS + AI synthesis both per-country
export async function runScheduledNewsUpdate(): Promise<boolean> {
  if (isScheduledUpdateRunning) {
    console.log('[ScheduledNews] Update already in progress, skipping...');
    return false;
  }
  
  isScheduledUpdateRunning = true;
  console.log('[ScheduledNews] 🔄 Starting scheduled news update (all categories per-country locale)...');
  const startTime = Date.now();
  
  try {
    // Categorize: FIXED (origin RSS) vs DYNAMIC (per-country RSS)
    const fixedCategories = NEWS_CATEGORIES.filter(cat => {
      const config = NEWS_CONFIG[cat.id];
      return config && config.sourceType === 'FIXED';
    });
    
    const dynamicCategories = NEWS_CATEGORIES.filter(cat => {
      const config = NEWS_CONFIG[cat.id];
      return !config || config.sourceType !== 'FIXED';
    });
    
    console.log(`[ScheduledNews] 🔒 FIXED: ${fixedCategories.map(c => c.id).join(', ')} | 🌍 DYNAMIC: ${dynamicCategories.map(c => c.id).join(', ')}`);
    
    // 🌍 Fetch ALL categories per-country (synthesized in user's locale language)
    const countryPromises = SUPPORTED_COUNTRIES.map(async (country) => {
      console.log(`[ScheduledNews] 🌍 Processing ${NEWS_CATEGORIES.length} categories for ${country.name} (${country.code})...`);
      
      // Process all categories for this country
      const categoryPromises = NEWS_CATEGORIES.map(async category => {
        const config = NEWS_CONFIG[category.id];
        
        // FIXED: Use origin region for RSS, but user's locale for AI synthesis
        // DYNAMIC: Use user's country for both RSS and AI synthesis
        let rssRegion: string;
        let rssLang: string;
        
        if (config && config.sourceType === 'FIXED' && config.sourceRegion) {
          // FIXED: RSS from origin, synthesis in user's locale
          rssRegion = config.sourceRegion;
          // Get origin language for RSS parsing
          const langMap: Record<string, string> = { 'US': 'en', 'KR': 'ko', 'JP': 'ja', 'CN': 'zh', 'DE': 'de', 'FR': 'fr' };
          rssLang = langMap[config.sourceRegion] || 'en';
        } else {
          // DYNAMIC: Per-country RSS and synthesis
          rssRegion = country.code;
          rssLang = country.lang;
        }
        
        // AI synthesis always uses user's country language
        const result = await fetchAndProcessCategory(category, rssRegion, country.lang);
        return { categoryId: category.id, result };
      });
      
      const results = await Promise.allSettled(categoryPromises);
      
      // Build category data for this country
      const categoryData: Record<string, CachedNews> = {};
      let successCount = 0;
      
      results.forEach(result => {
        if (result.status === 'fulfilled') {
          categoryData[result.value.categoryId] = result.value.result;
          if (result.value.result.items.length > 0) {
            successCount++;
          }
        }
      });
      
      return {
        countryCode: country.code,
        categories: categoryData,
        successCount,
        lastUpdated: new Date().toISOString()
      };
    });
    
    const countryResults = await Promise.allSettled(countryPromises);
    
    // Build multi-country data structure
    const byCountry: Record<string, { categories: Record<string, CachedNews>; lastUpdated: string }> = {};
    let totalSuccessCount = 0;
    let countriesWithData = 0;
    
    countryResults.forEach(result => {
      if (result.status === 'fulfilled') {
        const { countryCode, categories, successCount, lastUpdated } = result.value;
        byCountry[countryCode] = { categories, lastUpdated };
        totalSuccessCount += successCount;
        if (successCount > 0) {
          countriesWithData++;
        }
        console.log(`[ScheduledNews] ✅ ${countryCode}: ${successCount}/5 categories fetched`);
      }
    });
    
    // Only update if we got at least some data
    if (countriesWithData > 0) {
      // Atomic swap - zero downtime
      liveNewsData = {
        byCountry,
        lastUpdated: new Date().toISOString(),
        nextUpdate: getNextScheduledUpdate().toISOString()
      };
      
      console.log(`[ScheduledNews] ✅ Multi-country update complete! ${countriesWithData}/${SUPPORTED_COUNTRIES.length} countries, ${totalSuccessCount} total categories, ${Date.now() - startTime}ms`);
      
      // 💾 Save to DB for cold start support (non-blocking)
      saveLiveNewsToDB().catch(err => console.error('[ScheduledNews] DB save failed:', err));
      
      return true;
    } else {
      console.error('[ScheduledNews] ❌ No countries fetched, keeping old data');
      return false;
    }
  } catch (error) {
    console.error('[ScheduledNews] ❌ Update failed:', error);
    return false;
  } finally {
    isScheduledUpdateRunning = false;
  }
}

// Initialize live news on server startup
export async function initializeLiveNews(): Promise<void> {
  if (isLiveNewsReady()) {
    console.log('[ScheduledNews] Live news already initialized');
    return;
  }
  
  console.log('[ScheduledNews] 🚀 Initializing live news data...');
  
  // 1단계: DB에서 로드 시도 (콜드 스타트 시 즉시 사용 가능)
  const loadedFromDB = await loadLiveNewsFromDB();
  
  if (loadedFromDB && isLiveNewsReady()) {
    console.log('[ScheduledNews] ✅ Loaded from DB cache (instant ready)');
    
    // 백그라운드에서 fresh 데이터 fetch (사용자 대기 없음)
    setTimeout(async () => {
      console.log('[ScheduledNews] 🔄 Background refresh starting...');
      await runScheduledNewsUpdate();
    }, 2000); // 2초 후 백그라운드 refresh
    
    return;
  }
  
  // 2단계: DB에 캐시가 없으면 동기적으로 fetch (최초 실행)
  console.log('[ScheduledNews] No DB cache, fetching fresh data...');
  await runScheduledNewsUpdate();
}

// ============================================================
// 🔗 Build RSS URL - Config-Driven, No Hardcoded Category Logic
// ============================================================
// URL generation is purely based on config fields:
// - keywords[] empty + no topic = Top Stories (headlines)
// - keywords[] non-empty = Search query with timeWindow
// - topic set = Topic-based headlines
// ============================================================
function buildCategoryRSSUrl(category: NewsCategoryConfig, countryCode: string = 'KR', langCode: string = 'ko'): string {
  const baseUrl = 'https://news.google.com/rss';
  const locParams = `hl=${langCode}&gl=${countryCode}&ceid=${countryCode}:${langCode}`;
  
  // Config-driven: Check if category has keywords (query-based search)
  if (category.query && category.query.length > 0) {
    // Query-based search: Use keywords + timeWindow
    const timeClause = category.timeRange ? ` ${category.timeRange}` : '';
    const fullQuery = `${category.query}${timeClause}`;
    const encodedQuery = encodeURIComponent(fullQuery);
    return `${baseUrl}/search?q=${encodedQuery}&${locParams}`;
  }
  
  // Config-driven: Check if category has a topic (topic-based headlines)
  if (category.topic && category.topic.length > 0) {
    return `${baseUrl}/headlines/section/topic/${category.topic}?${locParams}`;
  }
  
  // Default: Top Stories (no keywords, no topic = headlines)
  return `${baseUrl}?${locParams}`;
}

// ============================================================
// 🔥 Community Buzz RSS URL Builder
// ============================================================
// Source C: Community-First Strategy - Raw reactions from Korean communities
// URL Pattern: site:dcinside.com OR site:fmkorea.com + keywords
// ============================================================
function buildCommunityRSSUrl(categoryId: string, keywords: string[]): string | null {
  const config = NEWS_CONFIG[categoryId];
  if (!config?.communitySites || config.communitySites.length === 0) {
    return null; // No community sites configured
  }
  
  const baseUrl = 'https://news.google.com/rss/search';
  const locParams = 'hl=ko&gl=KR&ceid=KR:ko'; // Community sites are Korean
  
  // Build site filter: site:dcinside.com OR site:fmkorea.com OR ...
  const siteFilter = config.communitySites.map(site => `site:${site}`).join(' OR ');
  
  // Build keyword clause (if keywords exist)
  let keywordClause = '';
  if (keywords.length > 0) {
    const keywordPart = keywords.slice(0, 3).map(k => k.includes(' ') ? `"${k}"` : k).join(' OR ');
    keywordClause = ` (${keywordPart})`;
  }
  
  // Time window: 24h for community buzz
  const timeClause = ' when:24h';
  
  const fullQuery = `(${siteFilter})${keywordClause}${timeClause}`;
  const encodedQuery = encodeURIComponent(fullQuery);
  
  return `${baseUrl}?q=${encodedQuery}&${locParams}`;
}

// ============================================================
// 🔥 HYBRID FETCHING - Google Trends + News Topic RSS
// ============================================================
// A. Google Trends Daily RSS (급상승 핫이슈) - 1시간 주기
// B. Google News Topic RSS (볼륨 확보) - 6시간 주기

function buildGoogleTrendsRSSUrl(region: string = 'US'): string {
  return `https://trends.google.com/trends/trendingsearches/daily/rss?geo=${region}`;
}

function getCategorySourceRegion(categoryId: string, userRegion: string = 'US'): { region: string; langCode: string } {
  const config = NEWS_CONFIG[categoryId];
  if (!config) {
    return { region: userRegion, langCode: 'en' };
  }
  
  // FIXED source type: Use configured region
  if (config.sourceType === 'FIXED' && config.sourceRegion) {
    const langMap: Record<string, string> = {
      'US': 'en', 'KR': 'ko', 'JP': 'ja', 'CN': 'zh', 'DE': 'de', 'FR': 'fr', 'IN': 'hi'
    };
    return { 
      region: config.sourceRegion, 
      langCode: langMap[config.sourceRegion] || 'en' 
    };
  }
  
  // DYNAMIC source type: Use user's region
  const langMap: Record<string, string> = {
    'US': 'en', 'KR': 'ko', 'JP': 'ja', 'CN': 'zh', 'DE': 'de', 'FR': 'fr', 'IN': 'hi', 'EU': 'en'
  };
  return { 
    region: userRegion, 
    langCode: langMap[userRegion] || 'en' 
  };
}

interface HybridFetchResult {
  trendsArticles: Array<{ title: string; link: string; snippet: string; pubDate: string }>;
  topicArticles: Array<{ title: string; link: string; snippet: string; pubDate: string }>;
  sourceRegion: string;
}

async function hybridFetchForCategory(
  categoryId: string,
  userRegion: string = 'US'
): Promise<HybridFetchResult> {
  const { region, langCode } = getCategorySourceRegion(categoryId, userRegion);
  const category = NEWS_CATEGORIES.find(c => c.id === categoryId);
  
  console.log(`[HybridFetch] Category=${categoryId}, Region=${region}, Lang=${langCode}`);
  
  const result: HybridFetchResult = {
    trendsArticles: [],
    topicArticles: [],
    sourceRegion: region
  };
  
  // A. Google Trends RSS (급상승 핫이슈)
  try {
    const trendsUrl = buildGoogleTrendsRSSUrl(region);
    const trendsResponse = await fetch(trendsUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/rss+xml, application/xml, text/xml, */*'
      }
    });
    
    if (trendsResponse.ok) {
      const trendsXml = await trendsResponse.text();
      // Parse trends RSS (simple extraction)
      const itemMatches = trendsXml.match(/<item>[\s\S]*?<\/item>/g) || [];
      
      for (const item of itemMatches.slice(0, 10)) {
        const titleMatch = item.match(/<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/);
        const linkMatch = item.match(/<link>([^<]+)<\/link>/);
        const snippetMatch = item.match(/<ht:news_item_snippet>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/ht:news_item_snippet>/);
        const pubDateMatch = item.match(/<pubDate>([^<]+)<\/pubDate>/);
        
        if (titleMatch && linkMatch) {
          result.trendsArticles.push({
            title: titleMatch[1],
            link: linkMatch[1],
            snippet: snippetMatch?.[1] || '',
            pubDate: pubDateMatch?.[1] || new Date().toISOString()
          });
        }
      }
      console.log(`[HybridFetch] Trends: ${result.trendsArticles.length} items from ${region}`);
    }
  } catch (error) {
    console.warn(`[HybridFetch] Trends RSS failed for ${region}:`, error instanceof Error ? error.message : 'Unknown');
  }
  
  // B. Google News Topic RSS (볼륨 확보)
  if (category) {
    try {
      const topicUrl = buildCategoryRSSUrl(category, region, langCode);
      const topicResponse = await fetch(topicUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'application/rss+xml, application/xml, text/xml, */*',
          'Accept-Language': `${langCode}-${region},${langCode};q=0.9`
        }
      });
      
      if (topicResponse.ok) {
        const topicXml = await topicResponse.text();
        const itemMatches = topicXml.match(/<item>[\s\S]*?<\/item>/g) || [];
        
        for (const item of itemMatches.slice(0, 30)) {
          const titleMatch = item.match(/<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/);
          const linkMatch = item.match(/<link>([^<]+)<\/link>/);
          const descMatch = item.match(/<description>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/description>/);
          const pubDateMatch = item.match(/<pubDate>([^<]+)<\/pubDate>/);
          
          if (titleMatch && linkMatch) {
            result.topicArticles.push({
              title: titleMatch[1].replace(/ - [^-]+$/, '').trim(), // Remove source suffix
              link: linkMatch[1],
              snippet: descMatch?.[1] || '',
              pubDate: pubDateMatch?.[1] || new Date().toISOString()
            });
          }
        }
        console.log(`[HybridFetch] Topic: ${result.topicArticles.length} items from ${region}`);
      }
    } catch (error) {
      console.warn(`[HybridFetch] Topic RSS failed for ${categoryId}:`, error instanceof Error ? error.message : 'Unknown');
    }
  }
  
  return result;
}

// Export for external use
export { hybridFetchForCategory, getCategorySourceRegion };

// ============================================================
// 📦 DATA MANAGEMENT - Retention, Hall of Fame, Sorting
// ============================================================
// 적재(Append): URL 중복 체크 후 추가
// 수명(Retention): 7일 후 자동 삭제 (명예의 전당 제외)
// 서빙(Serving): (최신성 + 도파민 점수) 조합 정렬

const RETENTION_DAYS = 7;
const HALL_OF_FAME_THRESHOLD = { views: 1000, bets: 50 }; // 조회수 1000+ 또는 베팅수 50+

export function calculateExpiresAt(): Date {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + RETENTION_DAYS);
  return expiresAt;
}

export function isHallOfFameEligible(viewCount: number, betCount: number): boolean {
  return viewCount >= HALL_OF_FAME_THRESHOLD.views || betCount >= HALL_OF_FAME_THRESHOLD.bets;
}

export interface ScoredNewsItem {
  id: number;
  dopamineScore: number;
  recencyScore: number;
  combinedScore: number;
  isHallOfFame: boolean;
}

export function calculateCombinedScore(
  dopamineScore: number,
  createdAt: Date,
  isHallOfFame: boolean = false
): number {
  // 도파민 점수 (0-100) → 50% 가중치
  const normalizedDopamine = dopamineScore / 100;
  
  // 최신성 점수: 24시간 이내 = 100%, 7일 이전 = 0%
  const now = Date.now();
  const ageMs = now - createdAt.getTime();
  const ageHours = ageMs / (1000 * 60 * 60);
  const maxAgeHours = RETENTION_DAYS * 24;
  const recencyScore = Math.max(0, 1 - (ageHours / maxAgeHours));
  
  // 명예의 전당 보너스: +20%
  const hofBonus = isHallOfFame ? 0.2 : 0;
  
  // 조합 점수: 도파민 50% + 최신성 30% + 명예의전당 20%
  const combinedScore = (normalizedDopamine * 0.5) + (recencyScore * 0.3) + hofBonus;
  
  return Math.round(combinedScore * 100);
}

export function sortNewsByScore<T extends { dopamineScore?: number | null; createdAt?: Date | null; isHallOfFame?: boolean | null }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const scoreA = calculateCombinedScore(
      a.dopamineScore ?? 50,
      a.createdAt ?? new Date(),
      a.isHallOfFame ?? false
    );
    const scoreB = calculateCombinedScore(
      b.dopamineScore ?? 50,
      b.createdAt ?? new Date(),
      b.isHallOfFame ?? false
    );
    return scoreB - scoreA;
  });
}

// Check and update Hall of Fame status
export async function updateHallOfFameStatus(
  db: any,
  newsId: number,
  viewCount: number,
  betCount: number
): Promise<boolean> {
  if (isHallOfFameEligible(viewCount, betCount)) {
    try {
      const { newsCache } = await import('../shared/schema');
      const { eq } = await import('drizzle-orm');
      
      await db.update(newsCache)
        .set({ 
          isHallOfFame: true,
          expiresAt: null // 영구 보존
        })
        .where(eq(newsCache.id, newsId));
      
      console.log(`[HallOfFame] News #${newsId} promoted to Hall of Fame (views: ${viewCount}, bets: ${betCount})`);
      return true;
    } catch (error) {
      console.warn('[HallOfFame] Update failed:', error);
    }
  }
  return false;
}

// Clean up expired news (excludes Hall of Fame)
export async function cleanupExpiredNews(db: any): Promise<number> {
  try {
    const { newsCache } = await import('../shared/schema');
    const { lt, and, eq, or, isNull } = await import('drizzle-orm');
    
    const now = new Date();
    
    // Delete news where: expiresAt < now AND isHallOfFame != true
    const result = await db.delete(newsCache)
      .where(
        and(
          lt(newsCache.expiresAt, now),
          or(eq(newsCache.isHallOfFame, false), isNull(newsCache.isHallOfFame))
        )
      );
    
    const deletedCount = result.rowCount || 0;
    if (deletedCount > 0) {
      console.log(`[Cleanup] Deleted ${deletedCount} expired news items`);
    }
    return deletedCount;
  } catch (error) {
    console.warn('[Cleanup] Failed:', error);
    return 0;
  }
}

// Auto-generated NEWS_FEEDS from NEWS_CATEGORIES (config-driven)
const NEWS_FEEDS: Record<string, string> = Object.fromEntries(
  NEWS_CATEGORIES.map(cat => [cat.id, buildCategoryRSSUrl(cat, 'KR', 'ko')])
);

// 🌍 국제 뉴스 섹션 이름 (언어별)
const INTERNATIONAL_SECTION_NAMES: Record<string, Record<string, string>> = {
  en: {
    home: 'Home',
    recommended: 'Recommended',
    nation: 'Nation',
    world: 'World',
    business: 'Business',
    technology: 'Technology',
    entertainment: 'Entertainment',
    sports: 'Sports',
    health: 'Health'
  },
  ja: {
    home: 'ホーム',
    recommended: 'おすすめ',
    nation: '日本',
    world: '世界',
    business: 'ビジネス',
    technology: 'テクノロジー',
    entertainment: 'エンタメ',
    sports: 'スポーツ',
    health: '健康'
  },
  zh: {
    home: '首页',
    recommended: '推荐',
    nation: '国内',
    world: '国际',
    business: '财经',
    technology: '科技',
    entertainment: '娱乐',
    sports: '体育',
    health: '健康'
  }
};

// 캐시 초기화 완료 플래그
let cacheInitialized = false;
let cacheInitializationPromise: Promise<void> | null = null;

// 백그라운드 업데이트 진행 중 플래그 (Stale-While-Revalidate)
let isBackgroundUpdating = false;

// 백그라운드 업데이트 상태 확인
export function isUpdating(): boolean {
  return isBackgroundUpdating;
}

// 섹션 이름 (한글) - New 5-category system + legacy
export const SECTION_NAMES: Record<string, string> = {
  // New 5-category system
  now: '🔥 NOW',
  game: '🎮 GAME',
  popcorn: '🍿 POPCORN',
  money: '💸 MONEY',
  arena: '🏟️ ARENA',
  // Legacy sections for backward compatibility
  home: '홈',
  recommended: '추천',
  korea: '대한민국',
  world: '세계',
  business: '비즈니스',
  technology: '과학&기술',
  entertainment: '엔터테인먼트',
  sports: '스포츠',
  health: '건강'
};

export interface NewsItem {
  id: string;
  title: string;  // 원본 RSS 제목
  transformedTitle?: string;  // AI가 재작성한 VERDICT 스타일 제목 (displayTitle for UI)
  verdictQuestion: string;  // VERDICT용 질문 형식 (chatQuestion for debates)
  source: string;
  link: string;
  pubDate: string;
  section: string;
  titleType?: 'conflict' | 'insight';  // 콘텐츠 유형 (기본: insight)
  sideA?: string;  // conflict 타입일 때 Side A 레이블
  sideB?: string;  // conflict 타입일 때 Side B 레이블
  insightContext?: string;  // 📝 Contextual blurb for the debate UI (kept for backward compatibility)
  categoryEmoji?: string;  // Category emoji (🔥, 🎮, etc.)
  categoryLabel?: string;  // Category label (NOW, GAME, etc.)
  // 🆕 Pipeline Metadata (from integrated 5-step process)
  searchQuery?: string;  // 🔍 Original title for factual Google Search (NOT the AI hook)
  clusterSize?: number;  // Number of sources covering this story (Volume)
  controversyScore?: number;  // 1-10 impact rating from AI synthesis
  rankingScore?: number;  // Weighted priority score (Volume 50%, Recency 30%, Impact 20%)
  rankBreakdown?: {  // Detailed score breakdown
    volumeScore: number;
    recencyScore: number;
    impactScore: number;
  };
  // 🆕 Social Proof Metrics (Step 4.5)
  engagementCount?: number;  // Simulated participant count for social proof
  socialTag?: string | null;  // 🔥 HOT, ⚡ LIVE, 💬 DEBATE, or null
  // 🆕 Market Maker Fields (Step 6)
  coreQuestion?: string;  // Predictable betting question (e.g., "Will this happen?")
  initialSentiment?: number;  // AI-predicted A-side sentiment (0-100, e.g., 60 means 60% A, 40% B)
  // 🆕 Prediction Market Fields (6 betting types)
  bettingType?: BettingType;  // TRUTH, MARKET, VERSUS, TIMELINE, OVER_UNDER, OUTCOME, NONE
  voteOptions?: { A: string; B: string };  // Custom vote labels with emojis
  // 🆕 Briefings - Arguments for each side (why bet on A or B)
  briefingA?: string;  // Argument/reason to support Side A (max 80 chars)
  briefingB?: string;  // Argument/reason to support Side B (max 80 chars)
  // 🆕 Resolution criteria - How the outcome will be verified
  resolutionCriteria?: string;  // Clear criteria for resolving the bet
  // 🆕 Dynamic odds based on sentiment
  oddsA?: number;  // Predicted odds for Side A (e.g., 1.4)
  oddsB?: number;  // Predicted odds for Side B (e.g., 2.5)
  // 🆕 Deep Dive Reports (locked by default, unlock with MANA)
  deepDives?: Array<{
    type: 'risk' | 'history' | 'sentiment';
    title: string;
    content: string;
    cost: number;
  }>;
  // 🆕 Shareable & Interactive (Meme Lord Upgrade)
  shareQuote?: string;  // 촌철살인 한 줄 - 인스타 스토리 공유용
  pollQuestion?: string;  // 투표 유도 질문
  pollOptions?: string[];  // 투표 선택지 배열 (2-4개)
  tags?: string[];  // 해시태그 배열 (#민희진, #하이브, #맞다이)
}

export interface CachedNews {
  items: NewsItem[];
  lastUpdated: string;
  nextUpdate: string;
}

// ============================================================
// 🎯 Auto-Provoker: Living Search Bar - Hot Keywords System
// ============================================================

export interface HotKeyword {
  text: string;           // Final display text (e.g., "비트코인 10만불 돌파? 🚀")
  sourceTier: "verified_cluster" | "unverified_buzz";
  risk: "low" | "medium" | "high";
  safetyLabel?: "UNVERIFIED";
  isFallback?: boolean;
  sourceNewsId?: string;  // Link to original news item
}

// Safe Fallback Templates (Layer 3: Used when LLM fails or content is risky)
const HOT_KEYWORD_FALLBACK_TEMPLATES = [
  "이 이슈, 핵심 쟁점이 뭐임? 🤔",
  "A vs B, 님들은 어디 쪽? 👀",
  "이거 사실이면 누구 책임? ⚖️",
  "지금 가장 핫한 반응은? 🔥",
  "전문가들 전망은 어떰? 📉",
  "이거 찐이야? 의심 중 🕵️",
  "누가 이득 보는 거임? 💰",
  "다음 타자는 누구? 🎯",
  "이게 왜 난리야? 😱",
  "진짜 폭탄 터지나? 💣"
];

// Layer 2: Basic Sanitization - Filter obvious problems
function failsBasicSanitization(text: string): boolean {
  if (!text || typeof text !== 'string') return true;
  
  // Regex patterns for dangerous content
  const dangerousPatterns = [
    // Hate speech / slurs (basic patterns - extend as needed)
    /\b(니거|깜둥이|짱깨|쪽바리|조센징)\b/i,
    // Explicit content
    /\b(섹스|자위|포르노|야동)\b/i,
    // Specific crime accusations with names
    /\b([가-힣]{2,4})\s*(강간|살인|성폭행)\s*(했다|저질렀다|혐의)/i,
    // PII patterns - phone numbers
    /\b(010|011|016|017|018|019)-?\d{3,4}-?\d{4}\b/,
    // Doxing patterns - addresses
    /\b(서울|경기|부산|인천|대구|대전|광주|울산|세종).{2,10}(동|구|로|길)\s?\d+/,
    // Extreme profanity
    /\b(시발|씨발|지랄|병신|미친놈|미친년|느금마)\b/i
  ];
  
  for (const pattern of dangerousPatterns) {
    if (pattern.test(text)) {
      console.log(`[🛡️ Sanitizer] Blocked dangerous content: ${text.slice(0, 30)}...`);
      return true;
    }
  }
  
  // Length check
  if (text.length > 50 || text.length < 3) return true;
  
  return false;
}

// Get a random fallback item
function getHotKeywordFallback(): HotKeyword {
  const template = HOT_KEYWORD_FALLBACK_TEMPLATES[
    Math.floor(Math.random() * HOT_KEYWORD_FALLBACK_TEMPLATES.length)
  ];
  return {
    text: template,
    sourceTier: "unverified_buzz",
    risk: "low",
    safetyLabel: "UNVERIFIED",
    isFallback: true
  };
}

// Layer 2 & 3: Process hot keywords through safety pipeline
export function processHotKeywords(rawList: HotKeyword[]): HotKeyword[] {
  if (!rawList || rawList.length === 0) {
    // Return 5 fallback items if input is empty
    return Array(5).fill(null).map(() => getHotKeywordFallback());
  }
  
  return rawList.map(item => {
    // [Layer 2] Filter High Risk & Basic Sanitization
    if (item.risk === 'high' || failsBasicSanitization(item.text)) {
      return getHotKeywordFallback();
    }
    
    // [Tone Correction] Ensure ends with question mark
    // If no '?', add it before any trailing emoji
    let safeText = item.text;
    if (!safeText.includes('?')) {
      // Add ? before trailing emojis or at the end
      safeText = safeText.replace(/(\s*[\u{1F000}-\u{1F9FF}\u{2600}-\u{26FF}]*)$/u, '?$1');
    }
    
    // [Safety Labeling] Mark unverified sources
    const safetyLabel = item.sourceTier === 'unverified_buzz' ? "UNVERIFIED" : undefined;
    
    return { ...item, text: safeText, safetyLabel };
  });
}

// Generate hot keywords from current news using LLM
export async function generateHotKeywords(
  news: NewsItem[],
  langCode: string = 'ko'
): Promise<HotKeyword[]> {
  if (!news || news.length === 0) {
    console.log('[🎯 HotKeywords] No news items, returning fallbacks');
    return Array(5).fill(null).map(() => getHotKeywordFallback());
  }
  
  // Select top 5 news by controversy score
  const topNews = [...news]
    .sort((a, b) => (b.controversyScore ?? 0) - (a.controversyScore ?? 0))
    .slice(0, 5);
  
  const apiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('[🎯 HotKeywords] No API key, returning fallbacks');
    return Array(5).fill(null).map(() => getHotKeywordFallback());
  }
  
  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
    
    const prompt = `You are generating provocative "hot keyword" search suggestions based on trending news.
Each keyword should be a controversial question that sparks debate (MAX 25 characters).

NEWS ITEMS:
${topNews.map((n, i) => `${i + 1}. ${n.transformedTitle || n.title}`).join('\n')}

RULES:
1. Format: End with "?" (emoji allowed after). Max 25 chars.
2. Risk Assessment: Tag each as "low", "medium", or "high"
   - HIGH RISK (MUST TAG): Hate speech, explicit content, specific crime accusations, real name doxing
   - MEDIUM: Controversial but debatable claims
   - LOW: Safe provocative questions
3. If a statement is definitive, rewrite as allegation/question
4. Language: ${langCode === 'ko' ? '한국어 반말 (informal Korean)' : 'English'}

OUTPUT: JSON array only, no explanation:
[
  {"text": "비트코인 10만불? 🚀", "risk": "low", "sourceTier": "verified_cluster"},
  ...
]`;
    
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.9,
        maxOutputTokens: 500,
        responseMimeType: 'application/json'
      }
    });
    
    const responseText = result.response.text();
    const parsed = JSON.parse(responseText) as HotKeyword[];
    
    // Process through safety pipeline (Layer 2 & 3)
    const safeKeywords = processHotKeywords(parsed);
    
    console.log(`[🎯 HotKeywords] Generated ${safeKeywords.length} keywords`);
    return safeKeywords;
    
  } catch (error) {
    console.error('[🎯 HotKeywords] Generation failed:', error);
    return Array(5).fill(null).map(() => getHotKeywordFallback());
  }
}

// 캐시 저장소
const newsCache: Record<string, CachedNews> = {};
let lastFetchTime: number = 0;

/**
 * 뉴스 제목에서 언론사명 제거
 * RSS source 필드와 비교하여 확실한 언론사명만 제거
 * 
 * @param rawTitle 원본 제목 (예: "제목 - 경향신문")
 * @param source RSS source 필드 (예: "경향신문")
 */
function cleanNewsTitle(rawTitle: string, source?: string): string {
  if (!rawTitle) return '';
  
  let cleaned = rawTitle.trim();
  
  // source가 없으면 원본 그대로 반환 (안전 우선)
  if (!source || source.length === 0) {
    return cleaned;
  }
  
  const sourceLower = source.toLowerCase().trim();
  const delimiters = [' - ', ' – ', ' — ', ' | ', ' · ', ' / '];
  
  for (const delimiter of delimiters) {
    const lastIndex = cleaned.lastIndexOf(delimiter);
    
    if (lastIndex > 0) {
      const content = cleaned.substring(0, lastIndex).trim();
      const suffix = cleaned.substring(lastIndex + delimiter.length).trim();
      const suffixLower = suffix.toLowerCase();
      
      // source 필드와 일치하거나 포함 관계인 경우만 제거
      // 예: source="경향신문", suffix="경향신문" 또는 "경향신" (잘린 경우)
      const isMatchingSource = 
        suffixLower === sourceLower ||                    // 완전 일치
        sourceLower.startsWith(suffixLower) ||            // suffix가 source의 앞부분
        suffixLower.startsWith(sourceLower) ||            // source가 suffix의 앞부분
        (suffix.length >= 2 && sourceLower.includes(suffixLower)); // source에 suffix 포함
      
      if (isMatchingSource && content.length >= 5) {
        cleaned = content;
        break;
      }
    }
  }
  
  // 끝에 남은 특수문자 정리
  cleaned = cleaned.replace(/[\s\-–—|·/]+$/, '').trim();
  
  return cleaned || rawTitle.trim();
}

// RSS 아이템 인터페이스 (description 포함)
interface RSSParsedItem {
  title: string;
  link: string;
  pubDate: string;
  source: string;
  description: string; // 2-3줄 요약 (Google News RSS에서 제공)
}

// RSS XML 파싱 (간단한 정규식 사용) - description 필드 추가
function parseRSSXML(xml: string): RSSParsedItem[] {
  const items: RSSParsedItem[] = [];
  
  // <item> 블록 추출
  const itemMatches = xml.match(/<item>([\s\S]*?)<\/item>/g);
  if (!itemMatches) return items;
  
  for (const itemXml of itemMatches.slice(0, 20)) { // 최대 20개
    const titleMatch = itemXml.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>|<title>(.*?)<\/title>/);
    const linkMatch = itemXml.match(/<link>(.*?)<\/link>/);
    const pubDateMatch = itemXml.match(/<pubDate>(.*?)<\/pubDate>/);
    const sourceMatch = itemXml.match(/<source.*?>(.*?)<\/source>/);
    // description 추출 (CDATA 또는 일반 텍스트)
    const descMatch = itemXml.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>|<description>([\s\S]*?)<\/description>/);
    
    const rawTitle = titleMatch ? (titleMatch[1] || titleMatch[2] || '').trim() : '';
    const link = linkMatch ? linkMatch[1].trim() : '';
    const pubDate = pubDateMatch ? pubDateMatch[1].trim() : '';
    const source = sourceMatch ? sourceMatch[1].trim() : '뉴스';
    const title = cleanNewsTitle(rawTitle, source); // source와 비교하여 언론사명 제거
    
    // description에서 HTML 태그 제거하고 텍스트만 추출
    let description = '';
    if (descMatch) {
      const rawDesc = (descMatch[1] || descMatch[2] || '').trim();
      // HTML 태그 제거 및 엔티티 디코딩
      description = rawDesc
        .replace(/<[^>]+>/g, ' ')  // HTML 태그 제거
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')      // 연속 공백 정리
        .trim();
    }
    
    if (title && link) {
      items.push({ title, link, pubDate, source, description });
    }
  }
  
  return items;
}

// 뉴스 분류 결과 인터페이스
interface VerdictMetadata {
  transformedTitle: string; // AI가 재작성한 SUMMON 스타일 제목 (후킹용)
  verdictQuestion: string;  // 챗봇에게 전달할 맥락 있는 질문
  titleType: 'conflict' | 'insight';
  sideA?: string;
  sideB?: string;
  insightContext?: string;
}

// 뉴스 제목+요약을 SUMMON 메타데이터로 변환 (10가지 카테고리 템플릿 적용)
async function enrichNewsWithVerdictMetadata(title: string, description: string = ''): Promise<VerdictMetadata> {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
  // 제목에서 출처 제거 (- 뒤의 언론사명)
  const cleanTitle = title.replace(/\s*-\s*[^-]+$/, '').trim();
  
  if (!apiKey) {
    // API 키 없으면 기본값 반환
    return {
      transformedTitle: cleanTitle,
      verdictQuestion: `${cleanTitle}라는 소식이야. 이 상황에서 당사자들은 어떻게 생각할까?`,
      titleType: 'insight',
      insightContext: cleanTitle
    };
  }
  
  const models = ['gemini-2.0-flash-lite', 'gemini-2.0-flash'];
  
  for (const modelName of models) {
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: modelName });
      
      const prompt = `당신은 'SUMMON'이라는 AI 토론 플랫폼의 수석 편집장입니다.
뉴스 RSS의 제목과 요약을 분석하여:
1. **후킹 제목** (UI 카드용): 클릭을 유발하는 짧고 자극적인 제목
2. **맥락 질문** (챗봇용): AI가 검색하고 분석할 수 있는 충분한 정보가 담긴 질문

## 📰 원본 뉴스:
제목: "${title}"
요약: "${description || '요약 없음'}"

## 🎯 10가지 카테고리별 제목 스타일

### 1. INSIDER (연예/가십) - 내부자형
형식: "[인물] [상황] 논란: [영향]과 [시나리오]"
예시: "블랙핑크 리사 재계약 논란: YG 주가 영향과 향후 행보 시나리오"

### 2. VERSUS (스포츠) - 대결형
형식: "[A] vs [B]: [관점1] vs [관점2]"
예시: "PL 한일 윙어 자존심 대결: 손흥민의 '결정력' vs 미토마의 '드리블'"

### 3. JUDGE (영화/OTT) - 판사형
형식: "[작품명] [성과]: '[비판]'인가 '[찬사]'인가"
예시: "[관객 평점] 영화 '파묘' 천만 흥행: '용두사미'인가 '오컬트 명작'인가"

### 4. SURVIVOR (날씨/재난) - 생존형
형식: "[재난] 임박: [실용적 가이드]"
예시: "초강력 태풍 상륙 임박: 내 차와 집을 지키는 '안전 체크리스트'"

### 5. BALANCE (라이프스타일) - 밸런스게임형
형식: "[이슈] 논란: '[관점A]' vs '[관점B]'"
예시: "한국형 팁 문화 논란: '감사의 표시' vs '사실상의 가격 인상'"

### 6. ORACLE (건강/다이어트) - 예언형
형식: "[트렌드]의 배신: [긍정]인가, [부정]인가?"
예시: "제로 슈거(Zero Sugar) 열풍의 배신: 다이어트의 구세주인가, 건강의 적인가?"

### 7. DETECTIVE (사건/의혹) - 탐정형
형식: "[인물/조직] [사태]: 제기된 의혹의 팩트와 향후 파장"
예시: "유튜버 A씨 채널 중단 사태: 제기된 의혹의 팩트와 향후 파장"

### 8. VISIONARY (IT/게임) - 공상과학형
형식: "[신기술/제품]과 [미래]: [상상력 자극 질문]?"
예시: "GTA 6 공개와 메타버스: 게임이 현실을 대체하는 날이 올까?"

### 9. SUMMON (문학/책) - 빙의형
형식: "[가상 북토크] [작가명]: \"[주제]에 대하여\""
예시: "[가상 북토크] 무라카미 하루키: \"나의 신작, 그리고 상실에 대하여\""

### 10. HISTORIAN (역사/문화) - 역사학자형
형식: "[현상]의 귀환: [일시적]인가, [근본적]인가?"
예시: "Y2K 패션의 귀환: 일시적 복고 유행인가, 세대론적 현상인가?"

## 📝 verdictQuestion 작성 규칙 (챗봇 질문)

반드시 아래 형식을 따르세요:
"검색 키워드: '[키워드1]', '[키워드2]'.
[검색 지시] [분석 지시] [관점 요청]"

예시:
"검색 키워드: '손흥민 시즌 공격포인트', '미토마 카오루 최근 평점'.
두 선수의 최신 스탯과 현지 매체 평가를 검색해. 단순 기록 비교를 넘어, 팀 내 영향력과 플레이 스타일의 장단점을 양측 팬 입장에서 치열하게 비교 분석해."

## 출력 형식 (JSON만):
{
  "titleType": "conflict" 또는 "insight",
  "transformedTitle": "위 10가지 스타일 중 적합한 형식으로 작성 (20-35자)",
  "verdictQuestion": "검색 키워드 + 분석 지시가 포함된 상세한 질문 (150자 이상)",
  "sideA": "conflict일 때만: 첫 번째 당사자 (3단어 이내)",
  "sideB": "conflict일 때만: 두 번째 당사자 (3단어 이내)",
  "insightContext": "insight일 때만: 핵심 사실 1문장"
}

## 🎯 titleType 분류 기준 (중요!)
- **conflict (우선 선택)**: 아래 조건 중 하나라도 해당되면 반드시 conflict로 분류:
  • 두 개 이상의 기업/인물/팀/정당/국가가 경쟁하거나 대립하는 경우
  • 찬반 의견이 갈리는 논쟁적 주제 (정책, 규제, 사회 이슈)
  • A vs B 구도가 가능한 모든 뉴스 (예: 찬성파 vs 반대파)
  • 승자/패자, 성공/실패, 긍정/부정 등 이분법적 관점이 가능한 경우
  • 스포츠 경기, 선거, 실적 비교, 제품 비교 등
- **insight (소수 사용)**: 위 조건에 전혀 해당하지 않는 순수 정보성 뉴스만
  • 예: 날씨 정보, 단순 발표, 신제품 출시 (비교 대상 없음)

💡 팁: 대부분의 뉴스는 conflict로 분류 가능! sideA/sideB를 적극적으로 식별하세요.

## 🚨 사실관계 왜곡 금지 (CRITICAL - 최우선):
- **요약(description)을 반드시 읽고** 전체 맥락을 파악한 후 작성하세요!
- "누가 → 무엇을 → 받았다/했다/당했다"의 관계를 절대 바꾸지 마세요
- ❌ "A가 상을 받았다" → "A가 상을 뺏는다" (동사 왜곡)
- ❌ "A가 귀국하면 B가 위험" → "A가 B를 공격하러 귀국" (인과관계 왜곡)  
- ❌ "A 수상 후 귀국 계획" → "A가 수상하러 귀국" (시간순서 왜곡)
- ✅ 원래 주어-동사-목적어 관계를 정확히 유지하면서 자극적으로 표현
- 복잡한 국제뉴스는 특히 요약문을 꼼꼼히 읽어 오해하지 말 것

## ⚠️ 필수 규칙:
1. **저작권 보호**: 원본 제목의 단어나 문장 구조를 절대 사용하지 마세요!
   - 원본: "삼성전자 4분기 영업이익 2조원 달성" → ❌ "삼성전자 4분기 실적 2조원"
   - 원본: "삼성전자 4분기 영업이익 2조원 달성" → ✅ "[저울] 반도체 회복세, 진짜인가 착시인가?"
2. 사실만 추출하여 완전히 새로운 SUMMON 스타일로 재창작
3. 후킹 제목은 짧고 도발적으로 (원본과 완전히 다른 표현)
4. 질문은 검색 키워드와 분석 지시를 반드시 포함
5. 법적 방어: 단정형 표현 대신 '~인가?', '논란', '시나리오' 등 사용
6. JSON만 출력`;

      const result = await model.generateContent(prompt);
      const responseText = result.response.text().trim();
      
      // JSON 파싱
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          transformedTitle: parsed.transformedTitle || cleanTitle,
          verdictQuestion: parsed.verdictQuestion || `${cleanTitle}에 대해 어떻게 생각하시나요?`,
          titleType: parsed.titleType === 'conflict' ? 'conflict' : 'insight',
          sideA: parsed.titleType === 'conflict' ? parsed.sideA : undefined,
          sideB: parsed.titleType === 'conflict' ? parsed.sideB : undefined,
          insightContext: parsed.titleType === 'insight' ? parsed.insightContext : undefined
        };
      }
      
      // JSON 파싱 실패 시 기본값
      return {
        transformedTitle: cleanTitle,
        verdictQuestion: `${cleanTitle}에 대해 당사자들은 어떤 입장일까요?`,
        titleType: 'insight',
        insightContext: cleanTitle
      };
      
    } catch (error: any) {
      // 429 에러 (Rate limit)인 경우 다음 모델로 폴백
      if (error?.status === 429 || error?.message?.includes('429') || error?.message?.includes('quota')) {
        console.log(`[GoogleNews] ${modelName} rate limited, trying fallback...`);
        continue;
      }
      console.error(`[GoogleNews] ${modelName} 분류 실패:`, error);
      // 다른 에러는 다음 모델로 시도
      continue;
    }
  }
  
  // 모든 모델 실패 시 기본값
  console.log('[GoogleNews] All models failed, using default metadata');
  return {
    transformedTitle: cleanTitle,
    verdictQuestion: `${cleanTitle}에 대해 당사자들은 어떤 입장일까요?`,
    titleType: 'insight',
    insightContext: cleanTitle
  };
}

// 기존 transformToVerdictQuestion은 하위 호환성을 위해 유지 (enrichNewsWithVerdictMetadata 래핑)
async function transformToVerdictQuestion(title: string, description: string = ''): Promise<string> {
  const metadata = await enrichNewsWithVerdictMetadata(title, description);
  return metadata.verdictQuestion;
}

// 특정 섹션의 뉴스 가져오기 (LLM 변환 없이 빠르게)
async function fetchNewsForSection(section: string, skipLLM: boolean = false): Promise<NewsItem[]> {
  const feedUrl = NEWS_FEEDS[section];
  if (!feedUrl) {
    console.error(`[GoogleNews] Unknown section: ${section}`);
    return [];
  }
  
  try {
    console.log(`[GoogleNews] Fetching ${section} from: ${feedUrl}`);
    
    // AbortController로 30초 타임아웃 설정
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);
    
    const response = await fetch(feedUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/rss+xml, application/xml, text/xml, */*',
        'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7'
      },
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      console.error(`[GoogleNews] HTTP error for ${section}: ${response.status}`);
      throw new Error(`HTTP ${response.status}`);
    }
    
    const xml = await response.text();
    console.log(`[GoogleNews] ${section} XML length: ${xml.length}, contains items: ${xml.includes('<item>')}`);
    const rawItems = parseRSSXML(xml);
    console.log(`[GoogleNews] ${section} parsed ${rawItems.length} raw items`);
    
    // 빠른 초기화 모드: LLM 변환 없이 기본 질문 형식 사용
    if (skipLLM) {
      const items = rawItems.slice(0, 15).map((item, idx) => {
        // 제목에서 출처 제거 (- 뒤의 언론사명)
        const cleanTitle = item.title.replace(/\s*-\s*[^-]+$/, '').trim();
        return {
          id: `${section}-${idx}-${Date.now()}`,
          title: item.title,
          transformedTitle: cleanTitle, // 빠른 모드에서는 clean된 원본 제목 사용
          verdictQuestion: `${cleanTitle}라는 소식이야. 이 상황에서 당사자들은 어떻게 생각할까?`,
          source: item.source,
          link: item.link,
          pubDate: item.pubDate,
          section,
          titleType: 'insight' as const,
          insightContext: cleanTitle
        };
      });
      console.log(`[GoogleNews] Fast-fetched ${items.length} items for ${section}`);
      return items;
    }
    
    // LLM으로 분류 및 질문 변환 (병렬 처리, 최대 15개)
    // description을 함께 전달하여 더 풍부한 제목과 질문 생성
    const items: NewsItem[] = [];
    const batchSize = 5;
    
    for (let i = 0; i < Math.min(rawItems.length, 15); i += batchSize) {
      const batch = rawItems.slice(i, i + batchSize);
      const transformedBatch = await Promise.all(
        batch.map(async (item, idx) => {
          // description을 함께 전달하여 AI가 맥락을 파악할 수 있게 함
          const metadata = await enrichNewsWithVerdictMetadata(item.title, item.description);
          return {
            id: `${section}-${i + idx}-${Date.now()}`,
            title: item.title,
            transformedTitle: metadata.transformedTitle,
            verdictQuestion: metadata.verdictQuestion,
            source: item.source,
            link: item.link,
            pubDate: item.pubDate,
            section,
            titleType: metadata.titleType,
            sideA: metadata.sideA,
            sideB: metadata.sideB,
            insightContext: metadata.insightContext
          };
        })
      );
      items.push(...transformedBatch);
    }
    
    console.log(`[GoogleNews] Fetched ${items.length} items for ${section}`);
    return items;
  } catch (error) {
    console.error(`[GoogleNews] Failed to fetch ${section}:`, error);
    return [];
  }
}

// 다음 업데이트 시간 계산 (KST 기준 오전 9시 또는 오후 7시)
function getNextUpdateTime(): Date {
  const now = new Date();
  const kstOffset = 9 * 60; // KST = UTC+9
  const utcNow = now.getTime() + (now.getTimezoneOffset() * 60000);
  const kstNow = new Date(utcNow + (kstOffset * 60000));
  
  const kstHour = kstNow.getHours();
  const kstDate = new Date(kstNow);
  
  // 오전 9시와 오후 7시 중 다음 시간 찾기
  if (kstHour < 9) {
    // 오늘 오전 9시
    kstDate.setHours(9, 0, 0, 0);
  } else if (kstHour < 19) {
    // 오늘 오후 7시
    kstDate.setHours(19, 0, 0, 0);
  } else {
    // 내일 오전 9시
    kstDate.setDate(kstDate.getDate() + 1);
    kstDate.setHours(9, 0, 0, 0);
  }
  
  // KST를 UTC로 변환
  return new Date(kstDate.getTime() - (kstOffset * 60000));
}

// 마지막 업데이트 이후 예정된 업데이트 시간(9시/19시)을 지났는지 확인
function hasPassedScheduledTime(lastFetch: number): boolean {
  const now = Date.now();
  
  // 현재 시간을 KST로 변환하여 오늘 날짜 파악
  const KST_OFFSET = 9 * 60 * 60 * 1000; // 9시간 in ms
  const kstNow = new Date(now + KST_OFFSET);
  
  // KST 기준 오늘 자정 (UTC 타임스탬프)
  // 예: KST 2025-12-05 22:33 → KST 자정 = 2025-12-05 00:00 KST = 2025-12-04 15:00 UTC
  const kstMidnightUTC = Date.UTC(
    kstNow.getUTCFullYear(),
    kstNow.getUTCMonth(),
    kstNow.getUTCDate()
  ) - KST_OFFSET;
  
  // 예정된 업데이트 시간들 (UTC 타임스탬프)
  const today9amKST = kstMidnightUTC + (9 * 60 * 60 * 1000);   // 오늘 KST 9시
  const today7pmKST = kstMidnightUTC + (19 * 60 * 60 * 1000);  // 오늘 KST 19시
  const yesterday7pmKST = today7pmKST - (24 * 60 * 60 * 1000); // 어제 KST 19시
  
  const scheduledTimes = [yesterday7pmKST, today9amKST, today7pmKST];
  
  for (const scheduled of scheduledTimes) {
    // 예정 시간이 마지막 업데이트 이후이고, 현재 시간 이전(또는 같음)이면 업데이트 필요
    if (scheduled > lastFetch && scheduled <= now) {
      const kstHour = new Date(scheduled + KST_OFFSET).getUTCHours();
      console.log(`[GoogleNews] Scheduled update time passed: KST ${kstHour}:00`);
      return true;
    }
  }
  
  return false;
}

// 업데이트가 필요한지 확인
function shouldUpdate(): boolean {
  const now = Date.now();
  
  // 캐시가 없으면 업데이트 필요
  if (Object.keys(newsCache).length === 0) {
    console.log('[GoogleNews] Cache empty, update needed');
    return true;
  }
  
  // 마지막 업데이트 이후 예정된 시간(9시/19시)을 지났으면 업데이트
  if (hasPassedScheduledTime(lastFetchTime)) {
    return true;
  }
  
  // 12시간 failsafe
  if (now - lastFetchTime > 12 * 60 * 60 * 1000) {
    console.log('[GoogleNews] 12-hour failsafe triggered');
    return true;
  }
  
  return false;
}

// 스냅샷 반환: 현재 캐시의 복사본 (mid-refresh 변경 방지)
function getSnapshotCopy(): Record<string, CachedNews> {
  // JSON 직렬화를 통한 deep copy (HTTP 응답 안전성)
  return JSON.parse(JSON.stringify(newsCache));
}

// 모든 섹션 뉴스 가져오기 (Stale-While-Revalidate 패턴)
export async function getAllNews(forceRefresh: boolean = false, fastMode: boolean = false): Promise<Record<string, CachedNews>> {
  const hasCachedData = Object.keys(newsCache).length > 0;
  
  // 1. 강제 새로고침 요청: 동기적으로 처리 (사용자가 명시적으로 요청한 경우)
  if (forceRefresh) {
    console.log('[GoogleNews] Force refresh requested, fetching synchronously');
    isBackgroundUpdating = true;
    try {
      await fetchAllSectionsInternal(fastMode);
      return getSnapshotCopy();
    } finally {
      isBackgroundUpdating = false;
    }
  }
  
  // 2. 백그라운드 업데이트 중 + 캐시 있음: stale 스냅샷 즉시 반환
  if (isBackgroundUpdating && hasCachedData) {
    console.log('[GoogleNews] Background update in progress, returning stale snapshot');
    return getSnapshotCopy();
  }
  
  // 3. 캐시가 있고 초기화 완료: 스냅샷 반환 + 필요시 백그라운드 갱신 트리거
  if (cacheInitialized && hasCachedData) {
    if (shouldUpdate() && !isBackgroundUpdating) {
      console.log('[GoogleNews] Stale cache, triggering background refresh');
      triggerBackgroundRefresh();
    }
    console.log('[GoogleNews] Returning cached news snapshot');
    return getSnapshotCopy();
  }
  
  // 4. 캐시 없음: 동기적으로 가져오기 (최초 로드)
  console.log('[GoogleNews] No cache available, fetching synchronously');
  isBackgroundUpdating = true;
  try {
    await fetchAllSectionsInternal(fastMode);
    return getSnapshotCopy();
  } finally {
    isBackgroundUpdating = false;
  }
}

// 백그라운드 갱신 트리거 (블로킹 없음)
function triggerBackgroundRefresh(): void {
  if (isBackgroundUpdating) return; // 이미 진행 중이면 스킵
  
  // isBackgroundUpdating를 callback 진입 시점에 설정 (pre-fetch 에러 방지)
  setTimeout(async () => {
    if (isBackgroundUpdating) return; // 다시 체크 (race condition 방지)
    isBackgroundUpdating = true;
    try {
      await fetchAllSectionsInternal(false);
      await saveNewsToDB();
      console.log('[GoogleNews] Background refresh completed');
    } catch (error) {
      console.error('[GoogleNews] Background refresh failed:', error);
    } finally {
      isBackgroundUpdating = false;
    }
  }, 100);
}

// 내부 함수: 모든 섹션 가져오기 (실제 fetch 수행) - Atomic Swap 패턴
async function fetchAllSectionsInternal(fastMode: boolean): Promise<Record<string, CachedNews>> {
  console.log(`[GoogleNews] Fetching all sections... (fastMode: ${fastMode})`);
  
  const sections = Object.keys(NEWS_FEEDS);
  const nextUpdate = getNextUpdateTime();
  const timestamp = new Date().toISOString();
  
  // 임시 버퍼에 새 데이터 수집 (기존 캐시 건드리지 않음)
  const tempBuffer: Record<string, CachedNews> = {};
  
  // 섹션별로 순차 처리 (API 부하 방지)
  for (const section of sections) {
    try {
      // fastMode: LLM 변환 스킵하여 빠르게 캐싱
      const items = await fetchNewsForSection(section, fastMode);
      tempBuffer[section] = {
        items,
        lastUpdated: timestamp,
        nextUpdate: nextUpdate.toISOString()
      };
      
      // 각 섹션 간 300ms 대기 (rate limiting - fast mode에서는 더 빠르게)
      await new Promise(resolve => setTimeout(resolve, fastMode ? 300 : 500));
    } catch (error) {
      console.error(`[GoogleNews] Error fetching ${section}:`, error);
      // 실패한 섹션은 기존 캐시에서 복사 (있으면)
      if (newsCache[section]) {
        tempBuffer[section] = newsCache[section];
      }
    }
  }
  
  // Atomic Swap: 모든 섹션 완료 후 한 번에 교체
  // 최소 1개 이상 섹션이 성공해야 swap
  if (Object.keys(tempBuffer).length > 0) {
    Object.keys(newsCache).forEach(key => delete newsCache[key]);
    Object.assign(newsCache, tempBuffer);
    lastFetchTime = Date.now();
    cacheInitialized = true;
    console.log(`[GoogleNews] Atomic swap completed: ${Object.keys(tempBuffer).length} sections updated`);
  } else {
    console.warn('[GoogleNews] No sections fetched, keeping existing cache');
  }
  
  return newsCache;
}

// 캐시 초기화 상태 확인
export function isCacheReady(): boolean {
  return cacheInitialized;
}

// 캐시 초기화가 완료될 때까지 대기
export async function waitForCacheReady(timeoutMs: number = 60000): Promise<boolean> {
  if (cacheInitialized) return true;
  
  if (cacheInitializationPromise) {
    try {
      await Promise.race([
        cacheInitializationPromise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('Cache init timeout')), timeoutMs))
      ]);
      return cacheInitialized;
    } catch (error) {
      console.error('[GoogleNews] Wait for cache timeout:', error);
      return false;
    }
  }
  
  return false;
}

// 특정 섹션 뉴스만 가져오기
export async function getNewsBySection(section: string): Promise<CachedNews | null> {
  // 캐시에 있으면 반환
  if (newsCache[section] && !shouldUpdate()) {
    return newsCache[section];
  }
  
  // 없으면 해당 섹션만 가져오기
  const items = await fetchNewsForSection(section);
  const nextUpdate = getNextUpdateTime();
  
  newsCache[section] = {
    items,
    lastUpdated: new Date().toISOString(),
    nextUpdate: nextUpdate.toISOString()
  };
  
  return newsCache[section];
}

// ============================================================
// 📰 NEW: Category-based news fetching with localization
// ============================================================

// Cache for category-based news (separate from legacy section cache)
const categoryCache: Record<string, CachedNews> = {};

// Get news by category ID (now, game, popcorn, money, arena)
export async function getNewsByCategory(
  categoryId: string,
  countryCode: string = 'KR',
  langCode: string = 'ko',
  forceRefresh: boolean = false
): Promise<CachedNews | null> {
  const category = NEWS_CATEGORIES.find(c => c.id === categoryId);
  if (!category) {
    console.error(`[GoogleNews] Unknown category: ${categoryId}`);
    return null;
  }
  
  // Cache key includes country for ARENA category (localized)
  const cacheKey = category.needsLocalization 
    ? `${categoryId}_${countryCode}` 
    : categoryId;
  
  // Return cached data if valid and not forcing refresh
  if (!forceRefresh && categoryCache[cacheKey] && !shouldUpdate()) {
    console.log(`[GoogleNews] Returning cached ${categoryId} (${countryCode})`);
    return categoryCache[cacheKey];
  }
  
  try {
    // Build the RSS URL with localization
    const feedUrl = buildCategoryRSSUrl(category, countryCode, langCode);
    console.log(`[GoogleNews] Fetching category ${categoryId} from: ${feedUrl}`);
    
    // Fetch RSS
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);
    
    const response = await fetch(feedUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/rss+xml, application/xml, text/xml, */*',
        'Accept-Language': `${langCode}-${countryCode},${langCode};q=0.9,en-US;q=0.8,en;q=0.7`
      },
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      console.error(`[GoogleNews] HTTP error for category ${categoryId}: ${response.status}`);
      throw new Error(`HTTP ${response.status}`);
    }
    
    const xml = await response.text();
    const rawItems = parseRSSXML(xml);
    console.log(`[GoogleNews] Category ${categoryId} parsed ${rawItems.length} raw items`);
    
    // Prepare items for hook generation
    const slicedItems = rawItems.slice(0, 15);
    const itemsForHooks = slicedItems.map(item => ({
      title: item.title,
      cleanTitle: item.title.replace(/\s*-\s*[^-]+$/, '').trim()
    }));
    
    // Generate AI viral hooks in parallel (only for top 10 items)
    let hookMap: Map<string, string> = new Map();
    try {
      hookMap = await generateViralHooksForItems(itemsForHooks, 10);
    } catch (hookError) {
      console.warn(`[GoogleNews] Failed to generate hooks, using fallback:`, hookError);
    }
    
    // Transform items with AI hooks (fallback to cleanTitle if hook fails)
    const items: NewsItem[] = slicedItems.map((item, idx) => {
      const cleanTitle = item.title.replace(/\s*-\s*[^-]+$/, '').trim();
      const aiHook = hookMap.get(item.title) || cleanTitle;
      return {
        id: `${categoryId}-${idx}-${Date.now()}`,
        title: item.title,
        transformedTitle: aiHook, // AI-generated viral hook
        verdictQuestion: `${cleanTitle}. 이 상황에서 찬성측과 반대측은 어떻게 생각할까?`,
        source: item.source,
        link: item.link,
        pubDate: item.pubDate,
        section: categoryId,
        titleType: 'insight' as const,
        insightContext: cleanTitle,
        categoryEmoji: category.emoji,
        categoryLabel: category.label
      };
    });
    
    const nextUpdate = getNextUpdateTime();
    const result: CachedNews = {
      items,
      lastUpdated: new Date().toISOString(),
      nextUpdate: nextUpdate.toISOString()
    };
    
    // Cache the result
    categoryCache[cacheKey] = result;
    console.log(`[GoogleNews] Cached ${items.length} items for category ${categoryId}`);
    
    return result;
  } catch (error) {
    console.error(`[GoogleNews] Failed to fetch category ${categoryId}:`, error);
    
    // Return cached data if available (stale but better than nothing)
    if (categoryCache[cacheKey]) {
      console.log(`[GoogleNews] Returning stale cache for ${categoryId}`);
      return categoryCache[cacheKey];
    }
    
    // Return empty result instead of null (for error handling)
    return {
      items: [],
      lastUpdated: new Date().toISOString(),
      nextUpdate: new Date(Date.now() + 30 * 60 * 1000).toISOString()
    };
  }
}

// Get all categories config (for frontend)
export function getNewsCategories(): NewsCategoryConfig[] {
  return NEWS_CATEGORIES;
}

// 캐시 상태 확인
export function getCacheStatus(): { 
  sections: string[]; 
  lastUpdated: string | null; 
  nextUpdate: string;
  itemCount: number;
} {
  const sections = Object.keys(newsCache);
  const lastUpdated = sections.length > 0 
    ? newsCache[sections[0]]?.lastUpdated 
    : null;
  
  let itemCount = 0;
  for (const section of sections) {
    itemCount += newsCache[section]?.items?.length || 0;
  }
  
  return {
    sections,
    lastUpdated,
    nextUpdate: getNextUpdateTime().toISOString(),
    itemCount
  };
}

// ============================================================================
// DB 저장/로드 함수 - 하이브리드 아키텍처 (DB 영구 저장 + 메모리 캐시)
// ============================================================================

// DB에서 뉴스 캐시 로드 (테이블이 없으면 gracefully fail)
async function loadNewsFromDB(): Promise<boolean> {
  try {
    console.log('[GoogleNews] Loading news cache from DB...');
    const startTime = Date.now();
    
    // 메타 정보 조회 - 데이터가 있는지 확인
    let metaRows;
    let newsRows;
    
    try {
      metaRows = await db.select().from(newsCacheMeta);
    } catch (tableError: any) {
      // 테이블이 없으면 (relation does not exist) 정상적으로 false 반환
      if (tableError?.message?.includes('does not exist') || tableError?.code === '42P01') {
        console.log('[GoogleNews] news_cache_meta table not found, skipping DB load');
        return false;
      }
      throw tableError;
    }
    
    if (metaRows.length === 0) {
      console.log('[GoogleNews] No cache data in DB');
      return false;
    }
    
    try {
      newsRows = await db.select().from(newsCacheTable);
    } catch (tableError: any) {
      if (tableError?.message?.includes('does not exist') || tableError?.code === '42P01') {
        console.log('[GoogleNews] news_cache table not found, skipping DB load');
        return false;
      }
      throw tableError;
    }
    
    if (newsRows.length === 0) {
      console.log('[GoogleNews] No news items in DB');
      return false;
    }
    
    // 메모리 캐시에 로드 (새 필드 포함 + 레거시 데이터 백필)
    const nextUpdate = getNextUpdateTime();
    for (const meta of metaRows) {
      const sectionItems = newsRows
        .filter(row => row.section === meta.section)
        .map(row => {
          const isConflict = row.titleType === 'conflict';
          // 레거시 데이터: transformedTitle 없으면 title에서 언론사 제거한 버전 사용
          const cleanTitle = row.title.replace(/\s*-\s*[^-]+$/, '').trim();
          return {
            id: row.newsId,
            title: row.title,
            transformedTitle: row.transformedTitle || cleanTitle, // 레거시 데이터 백필
            verdictQuestion: row.verdictQuestion,
            source: row.source || '뉴스',
            link: row.link,
            pubDate: row.pubDate || '',
            section: row.section,
            titleType: (row.titleType as 'conflict' | 'insight') || 'insight',
            sideA: isConflict ? (row.sideA || undefined) : undefined,
            sideB: isConflict ? (row.sideB || undefined) : undefined,
            // 레거시 데이터: insightContext 없으면 title로 대체
            insightContext: !isConflict ? (row.insightContext || row.title) : undefined
          };
        });
      
      if (sectionItems.length > 0) {
        newsCache[meta.section] = {
          items: sectionItems,
          lastUpdated: meta.lastUpdated.toISOString(),
          nextUpdate: nextUpdate.toISOString()
        };
      }
    }
    
    const elapsed = Date.now() - startTime;
    console.log(`[GoogleNews] Loaded ${newsRows.length} items from DB in ${elapsed}ms`);
    return Object.keys(newsCache).length > 0;
  } catch (error) {
    console.error('[GoogleNews] Failed to load from DB:', error);
    return false;
  }
}

// DB에 뉴스 캐시 저장 (테이블이 없으면 skip)
async function saveNewsToDB(): Promise<void> {
  try {
    console.log('[GoogleNews] Saving news cache to DB...');
    const startTime = Date.now();
    
    const sections = Object.keys(newsCache);
    if (sections.length === 0) {
      console.log('[GoogleNews] No cache to save');
      return;
    }
    
    // 기존 데이터 삭제 후 새로 삽입 (간단한 전략)
    try {
      await db.delete(newsCacheTable);
      await db.delete(newsCacheMeta);
    } catch (tableError: any) {
      // 테이블이 없으면 저장 skip (프로덕션에서 마이그레이션 전)
      if (tableError?.message?.includes('does not exist') || tableError?.code === '42P01') {
        console.log('[GoogleNews] DB tables not found, skipping save (using memory-only mode)');
        return;
      }
      throw tableError;
    }
    
    // 뉴스 아이템 삽입 (새 필드 포함)
    const allItems: { 
      section: string; 
      newsId: string; 
      title: string; 
      transformedTitle: string | null;
      verdictQuestion: string; 
      source: string | null; 
      link: string; 
      pubDate: string | null;
      titleType: string | null;
      sideA: string | null;
      sideB: string | null;
      insightContext: string | null;
    }[] = [];
    
    for (const section of sections) {
      const cached = newsCache[section];
      if (!cached) continue;
      
      for (const item of cached.items) {
        allItems.push({
          section: item.section,
          newsId: item.id,
          title: item.title,
          transformedTitle: item.transformedTitle || null,
          verdictQuestion: item.verdictQuestion,
          source: item.source,
          link: item.link,
          pubDate: item.pubDate,
          titleType: item.titleType || 'insight',
          sideA: item.sideA || null,
          sideB: item.sideB || null,
          insightContext: item.insightContext || null
        });
      }
      
      // 메타 정보 저장
      await db.insert(newsCacheMeta).values({
        section,
        lastUpdated: new Date(cached.lastUpdated),
        nextUpdate: new Date(cached.nextUpdate),
        itemCount: cached.items.length
      });
    }
    
    // 뉴스 아이템 일괄 삽입
    if (allItems.length > 0) {
      await db.insert(newsCacheTable).values(allItems);
    }
    
    const elapsed = Date.now() - startTime;
    console.log(`[GoogleNews] Saved ${allItems.length} items to DB in ${elapsed}ms`);
  } catch (error) {
    console.error('[GoogleNews] Failed to save to DB:', error);
  }
}

// 서버 시작 시 초기화 (Stale-While-Revalidate: DB 우선 → 백그라운드 RSS 갱신)
export async function initializeNewsCache(): Promise<void> {
  if (cacheInitializationPromise) {
    console.log('[GoogleNews] Cache initialization already in progress, waiting...');
    return cacheInitializationPromise;
  }
  
  console.log('[GoogleNews] Initializing news cache (Stale-While-Revalidate mode)...');
  
  cacheInitializationPromise = (async () => {
    try {
      // 1단계: DB에서 로드 시도 (즉시 사용 가능)
      const loadedFromDB = await loadNewsFromDB();
      
      if (loadedFromDB) {
        cacheInitialized = true;
        lastFetchTime = Date.now();
        console.log('[GoogleNews] News cache loaded from DB (instant ready)');
        
        // 백그라운드에서 RSS 갱신 필요 여부 확인
        if (shouldUpdate()) {
          console.log('[GoogleNews] Scheduling background RSS refresh with LLM...');
          isBackgroundUpdating = true;
          // 비동기로 RSS 갱신 (사용자 대기 없음) - LLM으로 제목 변환
          setTimeout(async () => {
            try {
              await getAllNews(true, false); // fastMode=false로 LLM 제목 변환 활성화
              await saveNewsToDB();
              console.log('[GoogleNews] Background refresh completed with AI titles');
            } catch (error) {
              console.error('[GoogleNews] Background refresh failed:', error);
            } finally {
              isBackgroundUpdating = false;
            }
          }, 1000);
        }
      } else {
        // 2단계: DB에 데이터 없으면 즉시 초기화 완료 표시 후 백그라운드에서 가져오기
        // Stale-While-Revalidate: 빈 상태라도 즉시 반환, 백그라운드에서 로드
        console.log('[GoogleNews] No DB cache, initializing with empty state (background fetch starting)...');
        cacheInitialized = true; // 즉시 초기화 완료 (빈 상태)
        isBackgroundUpdating = true;
        
        // 백그라운드에서 RSS 가져오기 시작 (사용자 대기 없음)
        setTimeout(async () => {
          try {
            console.log('[GoogleNews] Background: Fetching from RSS (fast mode)...');
            await getAllNews(true, true); // 빠른 모드로 가져오기
            await saveNewsToDB();
            console.log('[GoogleNews] Background: Fast news cache saved to DB');
            
            // 추가로 LLM 제목 생성 (더 나은 제목)
            setTimeout(async () => {
              try {
                console.log('[GoogleNews] Background LLM enrichment starting...');
                await getAllNews(true, false); // LLM으로 제목 변환
                await saveNewsToDB();
                console.log('[GoogleNews] AI titles generated and saved to DB');
              } catch (error) {
                console.error('[GoogleNews] Background LLM enrichment failed:', error);
              } finally {
                isBackgroundUpdating = false;
              }
            }, 2000);
          } catch (error) {
            console.error('[GoogleNews] Background fetch failed:', error);
            isBackgroundUpdating = false;
          }
        }, 100); // 빠르게 백그라운드 시작
      }
    } catch (error) {
      console.error('[GoogleNews] Cache initialization failed:', error);
      cacheInitialized = true; // 에러 시에도 초기화 완료 처리 (빈 상태)
      throw error;
    }
  })();
  
  return cacheInitializationPromise;
}

// 🌍 국제 뉴스용 다국어 AI 프롬프트 생성
function getInternationalPrompt(langCode: string, title: string, description: string): string {
  const prompts: Record<string, string> = {
    en: `You are the chief editor of 'SUMMON', an AI debate platform.
Analyze the news RSS title and summary to create:
1. **Hook Title** (UI card): Short, provocative title that drives clicks
2. **Context Question** (chatbot): Detailed question with enough info for AI to search and analyze

## 📰 Original News:
Title: "${title}"
Summary: "${description || 'No summary'}"

## 🎯 Title Style Templates

### VERSUS (Sports/Politics) - Rivalry
Format: "[A] vs [B]: [Aspect1] vs [Aspect2]"
Example: "Premier League Showdown: Son's Clinical Finishing vs Mitoma's Dribbling"

### VISIONARY (Tech/Science) - Futuristic
Format: "[New Tech] and [Future]: [Imagination-provoking question]?"
Example: "GTA 6 and the Metaverse: Will Games Replace Reality?"

### ORACLE (Health/Economy) - Predictive
Format: "[Trend]'s Dark Side: [Positive] or [Negative]?"
Example: "Zero Sugar Craze: Diet Savior or Health Hazard?"

### DETECTIVE (Scandal/Investigation) - Investigative
Format: "[Subject] Crisis: Facts Behind the Allegations"
Example: "Tech Giant's Data Breach: What We Know and What's at Stake"

### BALANCE (Social Issues) - Debate
Format: "[Issue] Debate: '[View A]' vs '[View B]'"
Example: "AI Art Controversy: 'Creative Revolution' vs 'Artists' Nightmare'"

## 📝 verdictQuestion Format

Must follow this format:
"Search keywords: '[keyword1]', '[keyword2]'.
[Search instruction] [Analysis instruction] [Perspective request]"

Example:
"Search keywords: 'Tesla stock price', 'EV market trends 2024'.
Search for latest market data and analyst opinions. Analyze both bull and bear cases, then present the key factors that will determine Tesla's trajectory."

## Output (JSON only):
{
  "titleType": "conflict" or "insight",
  "transformedTitle": "Hook title using above styles (40 chars max)",
  "verdictQuestion": "Detailed question with search keywords (150+ chars)",
  "sideA": "For conflict only: first party",
  "sideB": "For conflict only: second party",
  "insightContext": "For insight only: key fact summary"
}

## 🎯 titleType Classification (IMPORTANT!)
- **conflict (PREFER THIS)**: Use conflict if ANY of these apply:
  • Two or more companies/people/teams/parties/countries competing or opposing
  • Controversial topics with pros/cons (policy debates, regulations, social issues)
  • Any news where A vs B framing is possible (supporters vs critics)
  • Win/lose, success/failure, positive/negative dichotomies
  • Sports matches, elections, earnings comparisons, product comparisons
- **insight (RARE)**: Only for purely informational news with NO opposing viewpoints
  • Example: Weather updates, simple announcements, product launches (no comparison)

💡 TIP: Most news can be classified as conflict! Actively identify sideA/sideB.

## Rules:
1. **COPYRIGHT PROTECTION**: Never use words or sentence structures from the original title!
   - Original: "Samsung Q4 earnings 2 trillion won" → ❌ "Samsung Q4 profits 2 trillion"
   - Original: "Samsung Q4 earnings 2 trillion won" → ✅ "Chip Recovery: Real Rebound or Mirage?"
2. Extract ONLY facts and recreate in completely new SUMMON style
3. Make hook title provocative (completely different from original)
4. Question must include search keywords and analysis instructions
5. Use "?" instead of assertions for legal safety
6. Output ONLY valid JSON`,

    ja: `あなたは「SUMMON」というAI討論プラットフォームの編集長です。
ニュースRSSのタイトルと要約を分析して作成してください：
1. **フックタイトル**（UIカード用）：クリックを誘発する短く刺激的なタイトル
2. **コンテキスト質問**（チャットボット用）：AIが検索・分析できる十分な情報を含む質問

## 📰 元のニュース：
タイトル: "${title}"
要約: "${description || '要約なし'}"

## 🎯 タイトルスタイル

### VERSUS（スポーツ）- 対決型
形式: "[A] vs [B]: [観点1] vs [観点2]"

### VISIONARY（IT/テクノロジー）- SF型
形式: "[新技術]と[未来]: [想像力を刺激する質問]?"

### ORACLE（健康/経済）- 予言型
形式: "[トレンド]の裏切り: [肯定]か、[否定]か?"

## 📝 verdictQuestion形式
"検索キーワード: '[キーワード1]', '[キーワード2]'.
[検索指示] [分析指示] [観点要求]"

## 出力（JSONのみ）:
{
  "titleType": "conflict" または "insight",
  "transformedTitle": "フックタイトル（35文字以内）",
  "verdictQuestion": "検索キーワード+分析指示を含む詳細な質問（150文字以上）",
  "sideA": "conflictの場合のみ: 一方の当事者",
  "sideB": "conflictの場合のみ: 他方の当事者",
  "insightContext": "insightの場合のみ: 核心事実要約"
}

## 🎯 titleType 分類基準（重要！）
- **conflict（優先選択）**: 以下のいずれかに該当する場合は必ずconflict:
  • 複数の企業/人物/チーム/政党/国家が競争または対立
  • 賛否が分かれる論争的なテーマ（政策、規制、社会問題）
  • A vs B構図が可能なすべてのニュース
  • 勝者/敗者、成功/失敗、肯定/否定の二分法的観点が可能な場合
- **insight（少数使用）**: 上記に全く該当しない純粋な情報ニュースのみ

💡 ヒント: ほとんどのニュースはconflictとして分類可能！sideA/sideBを積極的に識別してください。

## ルール:
1. **著作権保護**: 元のタイトルの単語や文章構造を絶対に使用しないでください！
2. 事実のみを抽出して、完全に新しいSUMMONスタイルで再創作
3. フックタイトルは短く挑発的に（元のタイトルとは完全に異なる表現）
4. 質問には必ず検索キーワードと分析指示を含める
5. JSONのみ出力`,

    zh: `你是"SUMMON"AI辩论平台的总编辑。
分析新闻RSS的标题和摘要，创作：
1. **吸睛标题**（UI卡片用）：简短、刺激、引人点击的标题
2. **上下文问题**（聊天机器人用）：包含足够信息供AI搜索分析的详细问题

## 📰 原始新闻：
标题: "${title}"
摘要: "${description || '无摘要'}"

## 🎯 标题风格模板

### VERSUS（体育/政治）- 对决型
格式: "[A] vs [B]: [观点1] vs [观点2]"

### VISIONARY（科技）- 未来型
格式: "[新技术]与[未来]: [激发想象的问题]?"

### ORACLE（健康/经济）- 预言型
格式: "[趋势]的背叛: [正面]还是[负面]?"

## 📝 verdictQuestion格式
"搜索关键词: '[关键词1]', '[关键词2]'.
[搜索指令] [分析指令] [观点要求]"

## 输出（仅JSON）:
{
  "titleType": "conflict" 或 "insight",
  "transformedTitle": "吸睛标题（35字以内）",
  "verdictQuestion": "包含搜索关键词+分析指令的详细问题（150字以上）",
  "sideA": "仅conflict时: 第一方",
  "sideB": "仅conflict时: 第二方",
  "insightContext": "仅insight时: 核心事实摘要"
}

## 🎯 titleType 分类标准（重要！）
- **conflict（优先选择）**: 符合以下任一条件时必须选择conflict:
  • 两个或多个企业/人物/团队/政党/国家竞争或对立
  • 存在争议的话题（政策辩论、规制、社会议题）
  • 可以构成A vs B框架的所有新闻
  • 胜/负、成功/失败、正面/负面的二分法观点可行时
- **insight（少数使用）**: 仅用于完全没有对立观点的纯信息新闻

💡 提示: 大多数新闻都可分类为conflict！请积极识别sideA/sideB。

## 规则:
1. **版权保护**: 绝对不要使用原标题的词语或句子结构！
2. 只提取事实，用全新的SUMMON风格重新创作
3. 吸睛标题要简短且具有挑衅性（与原标题完全不同的表达）
4. 问题必须包含搜索关键词和分析指令
5. 仅输出JSON`
  };
  
  return prompts[langCode] || prompts['en'];
}

// 🌍 국제 뉴스용 AI 변환 (언어별)
async function enrichInternationalNewsWithAI(
  title: string, 
  description: string, 
  langCode: string
): Promise<VerdictMetadata> {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
  const cleanTitle = title.replace(/\s*-\s*[^-]+$/, '').trim();
  
  if (!apiKey) {
    return {
      transformedTitle: cleanTitle,
      verdictQuestion: cleanTitle,
      titleType: 'insight',
      insightContext: cleanTitle
    };
  }
  
  const models = ['gemini-2.0-flash-lite', 'gemini-2.0-flash'];
  
  for (const modelName of models) {
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: modelName });
      const prompt = getInternationalPrompt(langCode, title, description);
      
      const result = await model.generateContent(prompt);
      const responseText = result.response.text().trim();
      
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          transformedTitle: parsed.transformedTitle || cleanTitle,
          verdictQuestion: parsed.verdictQuestion || cleanTitle,
          titleType: parsed.titleType === 'conflict' ? 'conflict' : 'insight',
          sideA: parsed.titleType === 'conflict' ? parsed.sideA : undefined,
          sideB: parsed.titleType === 'conflict' ? parsed.sideB : undefined,
          insightContext: parsed.titleType === 'insight' ? parsed.insightContext : undefined
        };
      }
      
      return {
        transformedTitle: cleanTitle,
        verdictQuestion: cleanTitle,
        titleType: 'insight',
        insightContext: cleanTitle
      };
      
    } catch (error: any) {
      if (error?.status === 429 || error?.message?.includes('429')) {
        console.log(`[GoogleNews] ${modelName} rate limited for international, trying fallback...`);
        continue;
      }
      console.error(`[GoogleNews] International ${modelName} failed:`, error);
      continue;
    }
  }
  
  return {
    transformedTitle: cleanTitle,
    verdictQuestion: cleanTitle,
    titleType: 'insight',
    insightContext: cleanTitle
  };
}

// 🌍 국제 뉴스 가져오기 (AI 제목/질문 생성 포함)
export async function fetchInternationalNews(hl: string, gl: string, ceid: string, useAI: boolean = true) {
  const langCode = hl.split('-')[0]; // 'en-US' -> 'en'
  
  // 국제 뉴스용 섹션별 RSS URL 생성 (recommended, nation 포함)
  const sections = ['home', 'recommended', 'nation', 'world', 'business', 'technology', 'entertainment', 'sports', 'health'];
  const sectionTopics: Record<string, string> = {
    home: '',
    recommended: 'SCIENCE',
    nation: 'NATION',
    world: 'WORLD',
    business: 'BUSINESS',
    technology: 'TECHNOLOGY',
    entertainment: 'ENTERTAINMENT',
    sports: 'SPORTS',
    health: 'HEALTH'
  };
  
  const news: Record<string, { items: NewsItem[]; lastUpdated: string }> = {};
  const sectionNames = INTERNATIONAL_SECTION_NAMES[langCode] || INTERNATIONAL_SECTION_NAMES['en'];
  
  console.log(`[GoogleNews] Fetching international news for ${gl} (${hl}), AI: ${useAI}`);
  
  // 병렬로 모든 섹션 가져오기
  await Promise.all(sections.map(async (section) => {
    try {
      let url: string;
      if (section === 'home') {
        url = `https://news.google.com/rss?hl=${hl}&gl=${gl}&ceid=${ceid}`;
      } else {
        url = `https://news.google.com/rss/headlines/section/topic/${sectionTopics[section]}?hl=${hl}&gl=${gl}&ceid=${ceid}`;
      }
      
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });
      
      if (!response.ok) {
        console.error(`[GoogleNews] Failed to fetch ${section} for ${gl}: ${response.status}`);
        return;
      }
      
      const xml = await response.text();
      const parsedItems = parseRSSXML(xml);
      
      // AI 제목/질문 생성 (useAI가 true이고, 첫 번째 섹션들만)
      const itemsToProcess = parsedItems.slice(0, 10);
      
      if (useAI && itemsToProcess.length > 0) {
        // 배치로 AI 변환 (병렬 처리, 최대 5개씩)
        const batchSize = 3;
        const processedItems: NewsItem[] = [];
        
        for (let i = 0; i < itemsToProcess.length; i += batchSize) {
          const batch = itemsToProcess.slice(i, i + batchSize);
          const transformedBatch = await Promise.all(
            batch.map(async (item, idx) => {
              const metadata = await enrichInternationalNewsWithAI(item.title, item.description, langCode);
              return {
                id: `${section}-${gl}-${i + idx}`,
                title: item.title,
                transformedTitle: metadata.transformedTitle,
                verdictQuestion: metadata.verdictQuestion,
                source: item.source,
                link: item.link,
                pubDate: item.pubDate,
                section,
                titleType: metadata.titleType,
                sideA: metadata.sideA,
                sideB: metadata.sideB,
                insightContext: metadata.insightContext
              };
            })
          );
          processedItems.push(...transformedBatch);
          
          // Rate limit 방지를 위한 대기
          if (i + batchSize < itemsToProcess.length) {
            await new Promise(resolve => setTimeout(resolve, 300));
          }
        }
        
        news[section] = {
          items: processedItems,
          lastUpdated: new Date().toISOString()
        };
      } else {
        // AI 없이 빠르게 처리
        news[section] = {
          items: itemsToProcess.map((item, index) => ({
            id: `${section}-${gl}-${index}`,
            title: item.title,
            transformedTitle: item.title,
            verdictQuestion: item.title,
            source: item.source,
            link: item.link,
            pubDate: item.pubDate,
            section,
            titleType: 'insight' as const
          })),
          lastUpdated: new Date().toISOString()
        };
      }
    } catch (error) {
      console.error(`[GoogleNews] Error fetching ${section} for ${gl}:`, error);
    }
  }));
  
  console.log(`[GoogleNews] International news fetched for ${gl}: ${Object.keys(news).length} sections`);
  
  return {
    success: true,
    sections: sectionNames,
    news,
    cacheStatus: {
      itemCount: Object.values(news).reduce((acc, s) => acc + s.items.length, 0),
      lastUpdated: new Date().toISOString()
    },
    isUpdating: false
  };
}

// ============================================================
// 🎯 Dynamic Deep-Dive Questions Generator
// ============================================================
// 검색 결과(sources)와 사용자 질문을 바탕으로 4개의 분석가 페르소나 질문 생성
// AI 응답 후 호출되어 손 아이콘에 표시될 추천 질문 제공

export interface DynamicDeepDiveQuestion {
  id: string;
  nickname: string;
  icon: string;
  question: string;
}

/**
 * 🎯 검색 결과 기반 동적 심층 질문 생성
 * @param userQuestion 사용자가 입력한 질문
 * @param sources 검색 결과 (SearchChunk[] 형태)
 * @param langCode 언어 코드 ('ko' | 'en')
 * @returns 4개의 분석가 페르소나 질문 또는 null (생성 실패 시)
 */
export async function generateDynamicDeepDiveQuestions(
  userQuestion: string,
  sources: Array<{ url?: string; title?: string; snippet?: string }>,
  langCode: string = 'ko'
): Promise<DynamicDeepDiveQuestion[] | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('[DynamicDeepDive] No GEMINI_API_KEY');
    return null;
  }

  // 검색 결과가 없으면 null 반환
  if (!sources || sources.length === 0) {
    console.log('[DynamicDeepDive] No sources available, returning null');
    return null;
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-lite',
      generationConfig: {
        maxOutputTokens: 800,
        temperature: 0.7,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT" as any,
          properties: {
            questions: {
              type: "ARRAY" as any,
              items: {
                type: "OBJECT" as any,
                properties: {
                  id: { type: "STRING" as any, description: "compare|fact|time|future" },
                  nickname: { type: "STRING" as any, description: "Persona nickname" },
                  icon: { type: "STRING" as any, description: "Emoji icon" },
                  question: { type: "STRING" as any, description: "Sharp follow-up question (max 60 chars)" }
                },
                required: ["id", "nickname", "icon", "question"]
              }
            }
          },
          required: ["questions"]
        } as any
      }
    });

    // 검색 결과 요약 (상위 5개)
    const sourceSummary = sources
      .slice(0, 5)
      .map((s, i) => `${i + 1}. ${s.title || 'Untitled'}: ${(s.snippet || '').substring(0, 100)}...`)
      .join('\n');

    const prompt = langCode === 'ko' 
      ? `사용자 질문: "${userQuestion}"

검색 결과 요약:
${sourceSummary}

위 질문과 검색 결과를 바탕으로 4가지 분석가 페르소나 관점에서 날카로운 후속 질문을 생성하세요.
각 질문은 이 주제에 맞게 구체적이고 실용적이어야 합니다.

4가지 페르소나:
1. id:"compare", icon:"📊", nickname:"비교 분석관" - 다른 사례/데이터와 비교하는 질문
2. id:"fact", icon:"🕵️", nickname:"팩트 체커" - 주장의 근거/출처를 확인하는 질문  
3. id:"time", icon:"🕰️", nickname:"타임키퍼" - 시간순 경과/변화를 정리하는 질문
4. id:"future", icon:"🔮", nickname:"시나리오 작가" - 향후 전개/영향을 예측하는 질문

각 질문은 60자 이내로, 한국어로 작성하세요.`
      : `User question: "${userQuestion}"

Search results summary:
${sourceSummary}

Based on the question and search results, generate 4 sharp follow-up questions from analyst personas.
Each question should be specific and practical for this topic.

4 Personas:
1. id:"compare", icon:"📊", nickname:"Comparator" - Compare with other cases/data
2. id:"fact", icon:"🕵️", nickname:"Fact Checker" - Verify claims/sources
3. id:"time", icon:"🕰️", nickname:"Timekeeper" - Timeline/progression question
4. id:"future", icon:"🔮", nickname:"Scenario Writer" - Future impact/prediction

Each question max 60 characters in English.`;

    const result = await Promise.race([
      model.generateContent(prompt),
      new Promise<never>((_, reject) => 
        setTimeout(() => reject(new Error('DynamicDeepDive timeout')), 15000)
      )
    ]);

    if (!result || typeof result === 'string') {
      return null;
    }

    const response = await result.response;
    const text = response.text().trim();
    
    let parsed: any;
    try {
      parsed = JSON.parse(text);
    } catch (parseError) {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        console.warn('[DynamicDeepDive] Failed to parse JSON');
        return null;
      }
      parsed = JSON.parse(jsonMatch[0]);
    }

    if (!parsed.questions || !Array.isArray(parsed.questions) || parsed.questions.length !== 4) {
      console.warn('[DynamicDeepDive] Invalid questions array');
      return generateFallbackDeepDiveQuestions(userQuestion, langCode);
    }

    const questions: DynamicDeepDiveQuestion[] = parsed.questions.map((q: any) => ({
      id: q.id || 'unknown',
      nickname: q.nickname || '분석가',
      icon: q.icon || '🔍',
      question: q.question || ''
    }));

    console.log(`[DynamicDeepDive] ✅ Generated ${questions.length} questions for "${userQuestion.substring(0, 30)}..."`);
    return questions;

  } catch (error) {
    console.error('[DynamicDeepDive] Error:', error);
    return generateFallbackDeepDiveQuestions(userQuestion, langCode);
  }
}

/**
 * 폴백 심층 질문 생성 (AI 실패 시)
 */
function generateFallbackDeepDiveQuestions(userQuestion: string, langCode: string = 'ko'): DynamicDeepDiveQuestion[] {
  const shortQuestion = userQuestion.length > 20 ? userQuestion.substring(0, 20) + '...' : userQuestion;
  
  if (langCode === 'ko') {
    return [
      { id: 'compare', nickname: '비교 분석관', icon: '📊', question: `비슷한 사례가 과거에 있었나요?` },
      { id: 'fact', nickname: '팩트 체커', icon: '🕵️', question: `이 정보의 출처는 어디인가요?` },
      { id: 'time', nickname: '타임키퍼', icon: '🕰️', question: `언제부터 이런 상황이었나요?` },
      { id: 'future', nickname: '시나리오 작가', icon: '🔮', question: `앞으로 어떻게 전개될까요?` }
    ];
  } else {
    return [
      { id: 'compare', nickname: 'Comparator', icon: '📊', question: `Has something similar happened before?` },
      { id: 'fact', nickname: 'Fact Checker', icon: '🕵️', question: `What's the source of this information?` },
      { id: 'time', nickname: 'Timekeeper', icon: '🕰️', question: `When did this situation start?` },
      { id: 'future', nickname: 'Scenario Writer', icon: '🔮', question: `How will this develop going forward?` }
    ];
  }
}

