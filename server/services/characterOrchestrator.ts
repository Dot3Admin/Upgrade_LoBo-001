/**
 * 🎭 Character Orchestrator - LLM-Native VIP Summon System
 * 
 * Zero-Hardcoding: No keyword lists, no config files
 * LLM Native: LLM reads news and decides who should participate
 * Multi-Language: Supports Korean/English news
 */

import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export interface VIPParticipant {
  name: string;
  nameEn: string;
  role: string;
  archetype: 'CEO' | 'TRADER' | 'BEAR' | 'BULL' | 'ANCHOR' | 'GUEST';
  avatar?: string;
  style: string;
  tone: string;
  publicStance?: string;
  isGuest: boolean;
}

export interface ChatLogEntry {
  speaker: string;
  role: string;
  text: string;
  emotion?: 'happy' | 'angry' | 'sad' | 'neutral';
}

export interface VIPDebateResult {
  ticker: string;
  language: 'ko' | 'en';
  participants_detected: string[];
  standard_cast: VIPParticipant[];
  guest_speakers: VIPParticipant[];
  chat_log: ChatLogEntry[];
  news_summary?: string;
}

const STANDARD_CAST: VIPParticipant[] = [
  {
    name: '앵커',
    nameEn: 'Anchor',
    role: 'Moderator',
    archetype: 'ANCHOR',
    style: '중립적, 전문적, 진행자',
    tone: '차분하고 객관적',
    isGuest: false
  },
  {
    name: 'CEO 대변인',
    nameEn: 'CEO Spokesperson',
    role: 'Company Representative',
    archetype: 'CEO',
    style: '철학적, 비전 제시, 방어적',
    tone: '자신감 있고 전략적',
    isGuest: false
  },
  {
    name: '트레이더',
    nameEn: 'Trader',
    role: 'Market Participant',
    archetype: 'TRADER',
    style: '실용적, 단기 관점, 수익 중심',
    tone: '직설적이고 숫자 지향',
    isGuest: false
  },
  {
    name: '강세론자',
    nameEn: 'Bull',
    role: 'Optimist',
    archetype: 'BULL',
    style: '낙관적, 성장 중심, 장기 투자',
    tone: '열정적이고 확신에 찬',
    isGuest: false
  },
  {
    name: '약세론자',
    nameEn: 'Bear',
    role: 'Skeptic',
    archetype: 'BEAR',
    style: '회의적, 위험 경고, 밸류에이션 중심',
    tone: '신중하고 비판적',
    isGuest: false
  }
];

/**
 * 🔧 Safe JSON Parser with Regex Fallback
 * Handles Gemini responses that may include markdown wrappers
 */
function safeParseJSON(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * 🌐 Get Localized Standard Cast
 * Returns standard cast with names appropriate for the language
 */
function getLocalizedStandardCast(language: 'ko' | 'en'): VIPParticipant[] {
  if (language === 'en') {
    return STANDARD_CAST.map(p => ({
      ...p,
      name: p.nameEn,
      style: getEnglishStyle(p.archetype),
      tone: getEnglishTone(p.archetype)
    }));
  }
  return STANDARD_CAST;
}

function getEnglishStyle(archetype: VIPParticipant['archetype']): string {
  const styles: Record<string, string> = {
    'ANCHOR': 'Neutral, professional, moderating',
    'CEO': 'Philosophical, visionary, defensive',
    'TRADER': 'Pragmatic, short-term focused, profit-driven',
    'BULL': 'Optimistic, growth-focused, long-term investor',
    'BEAR': 'Skeptical, risk-warning, valuation-focused',
    'GUEST': 'Professional'
  };
  return styles[archetype] || 'Professional';
}

function getEnglishTone(archetype: VIPParticipant['archetype']): string {
  const tones: Record<string, string> = {
    'ANCHOR': 'Calm and objective',
    'CEO': 'Confident and strategic',
    'TRADER': 'Direct and numbers-oriented',
    'BULL': 'Enthusiastic and convicted',
    'BEAR': 'Cautious and critical',
    'GUEST': 'Neutral'
  };
  return tones[archetype] || 'Neutral';
}

/**
 * 🎯 LLM-Native VIP Detection
 * LLM reads the news and decides which public figures should participate
 */
export async function detectVIPsFromNews(
  newsContent: string,
  ticker: string,
  language: 'ko' | 'en' = 'ko'
): Promise<VIPParticipant[]> {
  try {
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-lite',
      generationConfig: {
        temperature: 0.7,
        responseMimeType: 'application/json'
      }
    });

    const prompt = language === 'ko' 
      ? buildKoreanVIPPrompt(newsContent, ticker)
      : buildEnglishVIPPrompt(newsContent, ticker);

    console.log(`[🎭 VIP Detection] Analyzing news for ${ticker} (${language})...`);
    
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    
    const parsed = safeParseJSON(text);
    
    if (!parsed || !parsed.guests || !Array.isArray(parsed.guests)) {
      console.log('[🎭 VIP Detection] No guests detected in news');
      return [];
    }

    const guests: VIPParticipant[] = parsed.guests.map((g: any) => ({
      name: g.name || 'Unknown',
      nameEn: g.nameEn || g.name || 'Unknown',
      role: g.role || 'Guest',
      archetype: 'GUEST' as const,
      avatar: `https://api.dicebear.com/7.x/personas/svg?seed=${encodeURIComponent(g.nameEn || g.name)}&backgroundColor=6366f1`,
      style: g.style || 'Professional',
      tone: g.tone || 'Neutral',
      publicStance: g.publicStance,
      isGuest: true
    }));

    console.log(`[🎭 VIP Detection] Found ${guests.length} guest(s): ${guests.map(g => g.name).join(', ')}`);
    
    return guests;
  } catch (error) {
    console.error('[🎭 VIP Detection] Error:', error);
    return [];
  }
}

function buildKoreanVIPPrompt(newsContent: string, ticker: string): string {
  return `당신은 금융 뉴스 분석 전문가입니다. 다음 ${ticker} 관련 뉴스에서 토론에 초청할 수 있는 VIP 인물을 찾아주세요.

📰 뉴스 내용:
${newsContent}

🎯 VIP 감지 규칙:
1. 뉴스에서 **직접 언급된** 공인만 추출 (추측하지 마세요)
2. 우선순위:
   - 해당 기업 경영진 (CEO, CTO, CFO 등)
   - 명시적으로 이름이 나온 애널리스트/펀드매니저
   - 해당 종목에 대해 **구체적 발언**이 있는 정치인/공인
   - 관련 기업인 (파트너사, 경쟁사 임원)
3. 정치인은 해당 종목/기업을 **직접 언급**한 경우에만 포함
4. 뉴스에 인물이 없으면 빈 배열 반환

⚠️ 금지:
- 뉴스에 없는 인물 추측하기
- 일반적인 정치인을 무관하게 추가하기
- 가상 인물 생성

📤 JSON 형식으로만 반환:
{
  "guests": [
    {
      "name": "한글 이름",
      "nameEn": "English Name",
      "role": "직함 (예: Ark Invest CEO, 상원의원)",
      "style": "말투 스타일 (예: 데이터 중심, 공격적, 철학적)",
      "tone": "어조 (예: 확신에 찬, 신중한, 도발적)",
      "publicStance": "뉴스에서 발췌한 실제 입장/발언 요약"
    }
  ]
}

인물이 없으면: {"guests": []}`;
}

function buildEnglishVIPPrompt(newsContent: string, ticker: string): string {
  return `You are a financial news analyst. Find VIP figures to invite to a debate from this ${ticker} news.

📰 News Content:
${newsContent}

🎯 VIP Detection Rules:
1. Only extract **explicitly mentioned** public figures (no guessing)
2. Priority:
   - Company executives (CEO, CTO, CFO)
   - Named analysts/fund managers
   - Politicians/public figures with **specific statements** about this stock
   - Related industry executives (partners, competitors)
3. Politicians only if they **directly mentioned** this stock/company
4. Return empty array if no relevant figures found

⚠️ Forbidden:
- Guessing figures not in the news
- Adding unrelated politicians
- Creating fictional people

📤 Return JSON only:
{
  "guests": [
    {
      "name": "Name in original language",
      "nameEn": "English Name",
      "role": "Title (e.g., Ark Invest CEO, Senator)",
      "style": "Speaking style (e.g., data-driven, aggressive, philosophical)",
      "tone": "Tone (e.g., confident, cautious, provocative)",
      "publicStance": "Actual stance/quote from the news"
    }
  ]
}

If no figures found: {"guests": []}`;
}

/**
 * 🎙️ Generate VIP Debate
 * Orchestrates a podcast-style debate with standard cast + detected VIPs
 */
export async function generateVIPDebate(
  newsContent: string,
  ticker: string,
  stockData?: { currentPrice: number; changePercent: number },
  language: 'ko' | 'en' = 'ko'
): Promise<VIPDebateResult> {
  console.log(`\n${'═'.repeat(60)}`);
  console.log(`🎭 [VIP DEBATE] Starting for ${ticker} (${language})`);
  console.log(`${'═'.repeat(60)}\n`);

  const guests = await detectVIPsFromNews(newsContent, ticker, language);
  
  const localizedCast = getLocalizedStandardCast(language);
  const allParticipants = [...localizedCast, ...guests];
  
  const chatLog = await generateDebateDialogue(
    newsContent,
    ticker,
    allParticipants,
    stockData,
    language
  );

  const result: VIPDebateResult = {
    ticker,
    language,
    participants_detected: guests.map(g => g.name),
    standard_cast: localizedCast,
    guest_speakers: guests,
    chat_log: chatLog,
    news_summary: newsContent.substring(0, 200) + '...'
  };

  console.log(`[🎭 VIP DEBATE] Complete: ${chatLog.length} messages, ${guests.length} VIP guest(s)`);
  
  return result;
}

/**
 * 🎙️ Generate Debate Dialogue
 */
async function generateDebateDialogue(
  newsContent: string,
  ticker: string,
  participants: VIPParticipant[],
  stockData?: { currentPrice: number; changePercent: number },
  language: 'ko' | 'en' = 'ko'
): Promise<ChatLogEntry[]> {
  try {
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-lite',
      generationConfig: {
        temperature: 0.9,
        responseMimeType: 'application/json'
      }
    });

    const stockContext = stockData 
      ? `\n💹 현재가: $${stockData.currentPrice.toFixed(2)} (${stockData.changePercent >= 0 ? '+' : ''}${stockData.changePercent.toFixed(2)}%)`
      : '';

    const participantList = participants.map(p => 
      `- ${p.name} (${p.role}): ${p.style} / ${p.tone}${p.publicStance ? ` / 입장: "${p.publicStance}"` : ''}`
    ).join('\n');

    const guestNames = participants.filter(p => p.isGuest).map(p => p.name);
    const hasGuests = guestNames.length > 0;

    const prompt = language === 'ko'
      ? buildKoreanDialoguePrompt(newsContent, ticker, participantList, stockContext, hasGuests, guestNames)
      : buildEnglishDialoguePrompt(newsContent, ticker, participantList, stockContext, hasGuests, guestNames);

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    
    const parsed = safeParseJSON(text);
    
    if (!parsed || !parsed.chat_log || !Array.isArray(parsed.chat_log)) {
      console.error('[🎙️ Dialogue] Invalid response format');
      return getDefaultDialogue(ticker, language);
    }

    return parsed.chat_log.map((entry: any) => ({
      speaker: entry.speaker || 'Unknown',
      role: entry.role || 'Participant',
      text: entry.text || '',
      emotion: validateEmotion(entry.emotion)
    }));
  } catch (error) {
    console.error('[🎙️ Dialogue] Error generating dialogue:', error);
    return getDefaultDialogue(ticker, language);
  }
}

function buildKoreanDialoguePrompt(
  newsContent: string,
  ticker: string,
  participantList: string,
  stockContext: string,
  hasGuests: boolean,
  guestNames: string[]
): string {
  const guestInstruction = hasGuests
    ? `\n⭐ VIP 게스트 참여: ${guestNames.join(', ')}
   - VIP 게스트는 반드시 2회 이상 발언해야 합니다
   - 게스트의 실제 공개 발언/입장을 반영하세요
   - 게스트의 알려진 말투와 스타일을 최대한 재현하세요`
    : '';

  return `당신은 금융 팟캐스트 대본 작가입니다. ${ticker}에 대한 토론 대본을 생성하세요.

📰 뉴스:
${newsContent}
${stockContext}

🎤 참가자:
${participantList}
${guestInstruction}

📋 규칙:
1. 앵커가 시작하고 마무리
2. 각 참가자는 최소 1회 발언
3. 자연스러운 대화 흐름 유지
4. 각 발언은 1-3문장
5. 도박 용어 금지 (베팅, 확률 등)
6. 1인칭 사용 (자신을 3인칭으로 언급 금지)

📤 JSON 반환:
{
  "chat_log": [
    {
      "speaker": "발언자 이름",
      "role": "역할 (예: Moderator, Guest)",
      "text": "발언 내용",
      "emotion": "happy | angry | sad | neutral"
    }
  ]
}`;
}

function buildEnglishDialoguePrompt(
  newsContent: string,
  ticker: string,
  participantList: string,
  stockContext: string,
  hasGuests: boolean,
  guestNames: string[]
): string {
  const guestInstruction = hasGuests
    ? `\n⭐ VIP Guests: ${guestNames.join(', ')}
   - VIP guests must speak at least 2 times
   - Reflect their actual public statements/positions
   - Recreate their known speaking style`
    : '';

  return `You are a financial podcast scriptwriter. Generate a ${ticker} debate script.

📰 News:
${newsContent}
${stockContext}

🎤 Participants:
${participantList}
${guestInstruction}

📋 Rules:
1. Anchor opens and closes
2. Each participant speaks at least once
3. Natural conversation flow
4. 1-3 sentences per statement
5. No gambling terms
6. First person only (never refer to self in third person)

📤 Return JSON:
{
  "chat_log": [
    {
      "speaker": "Speaker name",
      "role": "Role (e.g., Moderator, Guest)",
      "text": "Statement content",
      "emotion": "happy | angry | sad | neutral"
    }
  ]
}`;
}

function validateEmotion(emotion: any): 'happy' | 'angry' | 'sad' | 'neutral' {
  const valid = ['happy', 'angry', 'sad', 'neutral'];
  return valid.includes(emotion) ? emotion : 'neutral';
}

function getDefaultDialogue(ticker: string, language: 'ko' | 'en'): ChatLogEntry[] {
  if (language === 'ko') {
    return [
      { speaker: '앵커', role: 'Moderator', text: `오늘의 ${ticker} 분석을 시작하겠습니다.`, emotion: 'neutral' },
      { speaker: '강세론자', role: 'Optimist', text: '장기적 성장 가능성에 주목해야 합니다.', emotion: 'happy' },
      { speaker: '약세론자', role: 'Skeptic', text: '밸류에이션 우려가 있습니다.', emotion: 'neutral' }
    ];
  }
  
  return [
    { speaker: 'Anchor', role: 'Moderator', text: `Let's start today's ${ticker} analysis.`, emotion: 'neutral' },
    { speaker: 'Bull', role: 'Optimist', text: 'Focus on the long-term growth potential.', emotion: 'happy' },
    { speaker: 'Bear', role: 'Skeptic', text: 'There are valuation concerns.', emotion: 'neutral' }
  ];
}

export { STANDARD_CAST };
