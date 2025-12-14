/**
 * 🎯 Stock Debate Orchestrator Service
 * 
 * Orchestrates stock analysis debates by:
 * 1. Parallel fetching of market data and news
 * 2. Mode selection: NEWS_DEBATE vs TECHNICAL_ONLY
 * 3. VIP dynamic participant injection
 * 4. LLM-powered debate script generation
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { getStockData, type StockData } from './marketService.js';
import { getRecentNews, getRecentNewsKorean, formatNewsSummary, type NewsItem } from './newsService.js';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

/**
 * 🎯 Step 113: US 주식 티커 감지
 * US 거래소 티커는 영어로 뉴스 검색해야 정확한 정보를 얻을 수 있음
 * 패턴: 1-5자 영문 대문자 (숫자 포함 가능), 클래스 주식 (.A, -B 등)
 * @param ticker 티커 심볼
 * @returns US 주식 여부
 */
function isUSStockTicker(ticker: string): boolean {
  const normalizedTicker = ticker.toUpperCase().trim();
  
  // 한국 티커 패턴: 6자리 숫자 (예: 005930)
  if (/^\d{6}$/.test(normalizedTicker)) {
    return false;
  }
  
  // 일본 티커 패턴: 4자리 숫자 (예: 7203)
  if (/^\d{4}$/.test(normalizedTicker)) {
    return false;
  }
  
  // 홍콩 티커 패턴: 4-5자리 숫자 (예: 00700, 9988)
  if (/^\d{4,5}$/.test(normalizedTicker)) {
    return false;
  }
  
  // US 티커 패턴: 1-5자 영문 또는 영문+숫자 (예: AAPL, MSFT)
  // 일반적인 US 티커: 대문자 영문 1-5자
  if (/^[A-Z]{1,5}$/.test(normalizedTicker)) {
    return true;
  }
  
  // 클래스 주식 (점 구분): BRK.A, BRK.B, HEI.A 등
  if (/^[A-Z]{1,5}\.[A-Z]$/.test(normalizedTicker)) {
    return true;
  }
  
  // 클래스 주식 (하이픈 구분): BRK-B, BF-B, HEI-A 등
  // 하이픈 뒤에 A, B, 또는 숫자가 올 수 있음
  if (/^[A-Z]{1,5}-[A-Z0-9]{1,2}$/.test(normalizedTicker)) {
    return true;
  }
  
  // ADR 등: BABA, TSM 등 (대부분 US 거래소에 상장)
  // 영문으로만 구성된 경우 US로 간주
  if (/^[A-Z]+$/.test(normalizedTicker) && normalizedTicker.length <= 5) {
    return true;
  }
  
  return false;
}

export type DebateMode = 'NEWS_DEBATE' | 'TECHNICAL_ONLY';

export interface DebateParticipant {
  name: string;
  role: string;
  archetype?: string;
}

export interface ChatLogEntry {
  speaker: string;
  text: string;
}

export interface DebateResponse {
  ticker: string;
  mode: DebateMode;
  participants: DebateParticipant[];
  chat_log: ChatLogEntry[];
  stockData?: StockData | null;
  newsSummary?: string;
}

async function extractVIPsWithLLM(news: NewsItem[], ticker: string): Promise<string[]> {
  if (news.length === 0) return [];
  
  const newsText = news.slice(0, 5).map(n => n.title).join('\n');
  
  const prompt = `Analyze the following news headlines about ${ticker} and extract ALL named public figures (CEOs, investors, politicians, analysts, celebrities, etc.) mentioned.

NEWS:
${newsText}

Return ONLY a JSON array of names. If no public figures are found, return empty array [].
Example: ["Elon Musk", "Warren Buffett", "캐시 우드"]

Important:
- Include both English and Korean names as they appear in the news
- Only include actual people, not company names
- Be precise with names (full names when available)

JSON array:`;

  try {
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-lite',
      generationConfig: { temperature: 0.1, maxOutputTokens: 256 }
    });
    
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    
    const match = text.match(/\[[\s\S]*?\]/);
    if (match) {
      const parsed = JSON.parse(match[0]);
      if (Array.isArray(parsed)) {
        console.log(`[Orchestrator] 🔍 LLM extracted VIPs: ${parsed.join(', ') || 'none'}`);
        return parsed.filter((name: any) => typeof name === 'string' && name.length > 0);
      }
    }
    return [];
  } catch (error: any) {
    console.log(`[Orchestrator] VIP extraction failed, continuing without VIPs: ${error?.message}`);
    return [];
  }
}

function buildSystemPrompt(
  ticker: string,
  mode: DebateMode,
  stockData: StockData | null,
  news: NewsItem[],
  detectedVIPs: string[],
  language: 'ko' | 'en'
): string {
  const isKorean = language === 'ko';
  
  const contextSection = `
=== CONTEXT ===
Ticker: ${ticker}
Mode: ${mode}
${stockData ? `
Market Data:
- Current Price: $${stockData.currentPrice?.toFixed(2) || 'N/A'}
- Change: ${stockData.changePercent?.toFixed(2) || 'N/A'}%
- Volume: ${stockData.volume ? (stockData.volume / 1_000_000).toFixed(2) + 'M' : 'N/A'}
- Market Cap: $${stockData.marketCap ? (stockData.marketCap / 1_000_000_000).toFixed(2) + 'B' : 'N/A'}
- 50-Day MA: $${stockData.fiftyDayAverage?.toFixed(2) || 'N/A'}
- 200-Day MA: $${stockData.twoHundredDayAverage?.toFixed(2) || 'N/A'}
- P/E Ratio: ${stockData.peRatio?.toFixed(2) || 'N/A'}
` : 'Market Data: Not available'}
`;

  const newsContext = mode === 'NEWS_DEBATE' && news.length > 0
    ? `
=== NEWS_CONTEXT ===
${news.slice(0, 5).map((n, i) => `${i + 1}. ${n.title}`).join('\n')}
`
    : '';

  const vipInstruction = detectedVIPs.length > 0
    ? `
=== VIP INSTRUCTION ===
The following VIPs are mentioned in the news. Include them as guest speakers in the debate:
${detectedVIPs.map(v => `- ${v}`).join('\n')}
Have them share their known public stance on ${ticker} or related topics.
`
    : '';

  const roleDefinition = isKorean
    ? `
=== ROLE DEFINITION ===
You are a financial debate show producer. Generate a lively debate script between these participants:
1. 앵커 (Anchor) - 중립적 진행자
2. CEO 대변인 - 회사 입장 대변
3. 트레이더 - 단기 수익 관점
4. 강세론자 (Bull) - 낙관적 전망
5. 약세론자 (Bear) - 회의적 시각
${detectedVIPs.length > 0 ? `6+ VIP 게스트: ${detectedVIPs.join(', ')}` : ''}

Output in Korean (한국어).
`
    : `
=== ROLE DEFINITION ===
You are a financial debate show producer. Generate a lively debate script between these participants:
1. Anchor - Neutral moderator
2. CEO Spokesperson - Company perspective
3. Trader - Short-term profit focus
4. Bull - Optimistic outlook
5. Bear - Skeptical perspective
${detectedVIPs.length > 0 ? `6+ VIP Guests: ${detectedVIPs.join(', ')}` : ''}

Output in English.
`;

  const safetyRule = mode === 'NEWS_DEBATE'
    ? `
=== SAFETY RULE ===
CRITICAL: Only discuss information that appears in NEWS_CONTEXT above.
Do NOT hallucinate or make up news that isn't provided.
If asked about something not in the news, acknowledge the limitation.
`
    : `
=== SAFETY RULE ===
TECHNICAL_ONLY MODE: No news available.
Only discuss: price action, technical indicators (MA, RSI concept), volume, market cap.
Do NOT mention any news or events. Focus purely on technicals.
`;

  const outputFormat = `
=== OUTPUT FORMAT ===
Return a JSON object with this exact structure:
{
  "participants": [
    { "name": "앵커", "role": "Moderator" },
    { "name": "CEO 대변인", "role": "Company Representative" },
    ...
  ],
  "chat_log": [
    { "speaker": "앵커", "text": "..." },
    { "speaker": "트레이더", "text": "..." },
    ...
  ]
}

Generate 8-12 dialogue exchanges. Make it engaging and natural.
Start with the Anchor introducing the topic.
End with the Anchor summarizing key points.
`;

  return `${contextSection}${newsContext}${vipInstruction}${roleDefinition}${safetyRule}${outputFormat}`;
}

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

export async function generateDebateScript(
  ticker: string,
  language: 'ko' | 'en' = 'ko'
): Promise<DebateResponse> {
  console.log(`[Orchestrator] 🎬 Starting debate generation for ${ticker} (${language})`);
  
  // 🎯 Step 113: US 주식은 항상 영어로 뉴스 검색 (더 정확한 정보)
  const useEnglishSearch = isUSStockTicker(ticker);
  if (useEnglishSearch && language === 'ko') {
    console.log(`[Orchestrator] 🇺🇸 Step 113: US ticker "${ticker}" detected - using English news search for accuracy`);
  }
  
  const [stockData, news] = await Promise.all([
    getStockData(ticker),
    useEnglishSearch ? getRecentNews(ticker, 10) : (language === 'ko' ? getRecentNewsKorean(ticker, 10) : getRecentNews(ticker, 10))
  ]);
  
  const mode: DebateMode = news.length > 0 ? 'NEWS_DEBATE' : 'TECHNICAL_ONLY';
  console.log(`[Orchestrator] Mode: ${mode} | News count: ${news.length}`);
  
  const detectedVIPs = await extractVIPsWithLLM(news, ticker);
  if (detectedVIPs.length > 0) {
    console.log(`[Orchestrator] 🌟 VIPs detected: ${detectedVIPs.join(', ')}`);
  }
  
  const systemPrompt = buildSystemPrompt(ticker, mode, stockData, news, detectedVIPs, language);
  
  try {
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash',
      generationConfig: {
        temperature: 0.8,
        maxOutputTokens: 4096,
      }
    });
    
    console.log(`[Orchestrator] 🤖 Calling Gemini API...`);
    const result = await model.generateContent(systemPrompt);
    const responseText = result.response.text();
    
    const parsed = safeParseJSON(responseText);
    
    if (!parsed || !parsed.participants || !parsed.chat_log) {
      console.error('[Orchestrator] ❌ Failed to parse LLM response');
      return createFallbackResponse(ticker, mode, stockData, language);
    }
    
    console.log(`[Orchestrator] ✅ Debate generated with ${parsed.chat_log.length} exchanges`);
    
    return {
      ticker: ticker.toUpperCase(),
      mode,
      participants: parsed.participants,
      chat_log: parsed.chat_log,
      stockData,
      newsSummary: news.length > 0 ? formatNewsSummary(news) : undefined
    };
    
  } catch (error: any) {
    console.error('[Orchestrator] ❌ Gemini API error:', error?.message || error);
    return createFallbackResponse(ticker, mode, stockData, language);
  }
}

function createFallbackResponse(
  ticker: string,
  mode: DebateMode,
  stockData: StockData | null,
  language: 'ko' | 'en'
): DebateResponse {
  const isKorean = language === 'ko';
  
  const priceInfo = stockData?.currentPrice 
    ? `$${stockData.currentPrice.toFixed(2)} (${stockData.changePercent?.toFixed(2)}%)`
    : isKorean ? '데이터 없음' : 'No data';
  
  return {
    ticker: ticker.toUpperCase(),
    mode,
    participants: [
      { name: isKorean ? '앵커' : 'Anchor', role: 'Moderator' },
      { name: isKorean ? '트레이더' : 'Trader', role: 'Analyst' }
    ],
    chat_log: [
      { 
        speaker: isKorean ? '앵커' : 'Anchor', 
        text: isKorean 
          ? `${ticker} 주식에 대해 알아보겠습니다. 현재 가격은 ${priceInfo}입니다.`
          : `Let's discuss ${ticker}. Current price is ${priceInfo}.`
      },
      { 
        speaker: isKorean ? '트레이더' : 'Trader', 
        text: isKorean
          ? `현재 시장 상황을 고려할 때 신중한 접근이 필요합니다.`
          : `Given current market conditions, a cautious approach is recommended.`
      }
    ],
    stockData
  };
}
