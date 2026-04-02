/**
 * 🎯 Stock Debate Orchestrator Service
 * 
 * Orchestrates stock analysis debates by:
 * 1. Parallel fetching of market data and news
 * 2. Mode selection: NEWS_DEBATE vs TECHNICAL_ONLY
 * 3. VIP dynamic participant injection
 * 4. LLM-powered debate script generation
 * 5. ConversationState management with drill-down logic
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { getStockData, type StockData } from './marketService.js';
import { 
  getRecentNews, 
  getRecentNewsKorean, 
  formatNewsSummary, 
  getInsightsByMode,
  formatInsightCards,
  type NewsItem,
  type InsightCard,
  type SearchMode
} from './newsService.js';
import { logGeminiUsage } from '../utils/tokenLogger';
// marketWatcher.js removed - Google Custom Search costs eliminated

// Stub types and functions (market watcher disabled)
export interface MarketOverview {
  mood: string;
  indices: Array<{ name: string; nameKo: string; changePercent: number | null }>;
  spyChangePercent: number | null;
  summary: string;
  summaryKo: string;
}
function getMarketData(): MarketOverview | null { return null; }
function checkOutperformance(_stockChange: number): { isOutperforming: boolean; outperformance: number; marketChange: number } {
  return { isOutperforming: false, outperformance: 0, marketChange: 0 };
}
function isSurging(_stockChange: number): boolean { return false; }

export type { InsightCard, SearchMode } from './newsService.js';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export interface ConversationState {
  ticker: string;
  usedModes: Set<SearchMode>;
  usedUrls: Set<string>;
  lastContext: string;
  turnCount: number;
}

const conversationStates = new Map<string, ConversationState>();

const DRILL_DOWN_ORDER: SearchMode[] = ['NEWS', 'FINANCIALS', 'SENTIMENT', 'RISK'];

export function getOrCreateConversationState(sessionId: string, ticker: string): ConversationState {
  const key = `${sessionId}_${ticker.toUpperCase()}`;
  
  let state = conversationStates.get(key);
  if (!state || state.ticker !== ticker.toUpperCase()) {
    state = {
      ticker: ticker.toUpperCase(),
      usedModes: new Set<SearchMode>(),
      usedUrls: new Set<string>(),
      lastContext: '',
      turnCount: 0
    };
    conversationStates.set(key, state);
    console.log(`[Orchestrator] 🆕 Created new ConversationState for ${ticker}`);
  }
  
  return state;
}

export function updateConversationState(
  sessionId: string,
  ticker: string,
  mode: SearchMode,
  usedInsights: InsightCard[],
  contextSummary: string
): void {
  const state = getOrCreateConversationState(sessionId, ticker);
  
  state.usedModes.add(mode);
  usedInsights.forEach(insight => state.usedUrls.add(insight.url));
  state.lastContext = contextSummary;
  state.turnCount++;
  
  console.log(`[Orchestrator] 📝 Updated state: modes=${[...state.usedModes].join(',')}, urls=${state.usedUrls.size}, turns=${state.turnCount}`);
}

export function getNextDrillDownMode(state: ConversationState): SearchMode | null {
  for (const mode of DRILL_DOWN_ORDER) {
    if (!state.usedModes.has(mode)) {
      console.log(`[Orchestrator] ➡️ Next drill-down mode: ${mode}`);
      return mode;
    }
  }
  console.log(`[Orchestrator] ⏹️ All modes exhausted`);
  return null;
}

export function filterUnusedInsights(insights: InsightCard[], state: ConversationState): InsightCard[] {
  const filtered = insights.filter(insight => !state.usedUrls.has(insight.url));
  console.log(`[Orchestrator] 🔍 Filtered insights: ${insights.length} → ${filtered.length} (removed ${insights.length - filtered.length} duplicates)`);
  return filtered;
}

export async function getDrillDownInsights(
  sessionId: string,
  ticker: string,
  language: 'ko' | 'en' = 'en',
  limit: number = 5
): Promise<{ mode: SearchMode; insights: InsightCard[]; formatted: string } | null> {
  const state = getOrCreateConversationState(sessionId, ticker);
  const nextMode = getNextDrillDownMode(state);
  
  if (!nextMode) {
    return null;
  }
  
  const insights = await getInsightsByMode(ticker, nextMode, language, limit * 2);
  const filteredInsights = filterUnusedInsights(insights, state);
  
  if (filteredInsights.length === 0) {
    state.usedModes.add(nextMode);
    return getDrillDownInsights(sessionId, ticker, language, limit);
  }
  
  const topInsights = filteredInsights.slice(0, limit);
  
  updateConversationState(
    sessionId,
    ticker,
    nextMode,
    topInsights,
    `Discussed ${nextMode} insights: ${topInsights.map(i => i.title).join(', ')}`
  );
  
  return {
    mode: nextMode,
    insights: topInsights,
    formatted: formatInsightCards(topInsights)
  };
}

export function clearConversationState(sessionId: string, ticker: string): void {
  const key = `${sessionId}_${ticker.toUpperCase()}`;
  conversationStates.delete(key);
  console.log(`[Orchestrator] 🗑️ Cleared ConversationState for ${ticker}`);
}

function isUSStockTicker(ticker: string): boolean {
  const normalizedTicker = ticker.toUpperCase().trim();
  
  if (/^\d{6}$/.test(normalizedTicker)) {
    return false;
  }
  
  if (/^\d{4}$/.test(normalizedTicker)) {
    return false;
  }
  
  if (/^\d{4,5}$/.test(normalizedTicker)) {
    return false;
  }
  
  if (/^[A-Z]{1,5}$/.test(normalizedTicker)) {
    return true;
  }
  
  if (/^[A-Z]{1,5}\.[A-Z]$/.test(normalizedTicker)) {
    return true;
  }
  
  if (/^[A-Z]{1,5}-[A-Z0-9]{1,2}$/.test(normalizedTicker)) {
    return true;
  }
  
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
  stageDirection?: string;  // 🔥 V43.0: 감정 지문 (예: "실성한 듯 웃으며", "격분하며")
}

export interface DebateResponse {
  ticker: string;
  mode: DebateMode;
  participants: DebateParticipant[];
  chat_log: ChatLogEntry[];
  stockData?: StockData | null;
  newsSummary?: string;
  insightCards?: InsightCard[];
  searchMode?: SearchMode;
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
    
    const requestStartTime = Date.now();
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    
    // V404: VIP Extraction 로깅
    await logGeminiUsage({
      model: 'gemini-2.0-flash-lite',
      promptTokens: Math.ceil(prompt.length / 4),
      completionTokens: Math.ceil(text.length / 4),
      feature: 'vip-extraction',
      requestStartTime,
    }).catch(err => console.error('[V404] VIP extraction logging failed:', err));
    console.log(`[V404] vip-extraction 로깅 완료`);
    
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
  language: 'ko' | 'en',
  insightCards?: InsightCard[]
): string {
  const isKorean = language === 'ko';
  
  // 🌐 시장 전체 상황 주입
  const marketOverview = getMarketData();
  console.log(`[Orchestrator] 🌐 Market Context: ${marketOverview ? `mood=${marketOverview.mood}, indices=${marketOverview.indices.length}` : 'NULL (no data yet)'}`);
  
  const stockChange = stockData?.changePercent ?? 0;
  const outperformanceInfo = checkOutperformance(stockChange);
  const isSurgingStock = isSurging(stockChange);
  
  let marketContextSection = '';
  if (marketOverview) {
    const moodKo: Record<string, string> = {
      'VERY_BULL': '강한 상승장 🚀',
      'BULL': '상승장 📈',
      'BEAR': '하락장 📉',
      'VERY_BEAR': '강한 하락장 🔻',
      'MIXED': '혼조세 ↔️'
    };
    
    const indicesStr = marketOverview.indices
      .map(i => `${i.nameKo}: ${i.changePercent !== null ? (i.changePercent > 0 ? '+' : '') + i.changePercent.toFixed(2) + '%' : 'N/A'}`)
      .join(', ');
    
    const outperformanceStr = outperformanceInfo.isOutperforming
      ? `🔥 이 종목은 시장 대비 ${outperformanceInfo.outperformance > 0 ? '+' : ''}${outperformanceInfo.outperformance.toFixed(2)}% 초과 수익 중! (시장: ${outperformanceInfo.marketChange > 0 ? '+' : ''}${outperformanceInfo.marketChange.toFixed(2)}%)`
      : '';
    
    const surgeAlert = isSurgingStock
      ? `⚠️ 급등 감지: 이 종목은 ${stockChange > 0 ? '+' : ''}${stockChange.toFixed(2)}% 변동 중. 상승 원인을 분석해 주세요.`
      : '';
    
    marketContextSection = isKorean ? `
=== 🌐 현재 시장 상황 ===
- 시장 분위기: ${moodKo[marketOverview.mood] || marketOverview.mood}
- 주요 지수: ${indicesStr}
- S&P 500 (SPY): ${marketOverview.spyChangePercent !== null ? (marketOverview.spyChangePercent > 0 ? '+' : '') + marketOverview.spyChangePercent.toFixed(2) + '%' : 'N/A'}
- 요약: ${marketOverview.summaryKo}
${outperformanceStr}
${surgeAlert}

[시장 상황 반영 지시]
- 시장이 하락하는데 이 종목이 상승 중이라면: "강한 호재가 있다"고 판단하세요.
- 시장이 상승하는데 이 종목이 하락 중이라면: "개별 악재가 있다"고 판단하세요.
- 대화에서 시장 분위기를 자연스럽게 언급하세요.
` : `
=== 🌐 CURRENT MARKET CONTEXT ===
- Market Mood: ${marketOverview.mood}
- Major Indices: ${marketOverview.indices.map(i => `${i.name}: ${i.changePercent?.toFixed(2) || 'N/A'}%`).join(', ')}
- S&P 500 (SPY): ${marketOverview.spyChangePercent?.toFixed(2) || 'N/A'}%
- Summary: ${marketOverview.summary}
${outperformanceStr}
${surgeAlert}

[Market Context Instructions]
- If market is down but this stock is up: Consider it has "strong positive catalysts".
- If market is up but this stock is down: Consider it has "individual negative factors".
- Naturally reference market conditions in the dialogue.
`;
  }

  const contextSection = `
=== CONTEXT ===
Ticker: ${ticker}
Mode: ${mode}
${marketContextSection}
${stockData ? `
Stock Data:
- Current Price: $${stockData.currentPrice?.toFixed(2) || 'N/A'}
- Change: ${stockData.changePercent?.toFixed(2) || 'N/A'}%
- Volume: ${stockData.volume ? (stockData.volume / 1_000_000).toFixed(2) + 'M' : 'N/A'}
- Market Cap: $${stockData.marketCap ? (stockData.marketCap / 1_000_000_000).toFixed(2) + 'B' : 'N/A'}
- 50-Day MA: $${stockData.fiftyDayAverage?.toFixed(2) || 'N/A'}
- 200-Day MA: $${stockData.twoHundredDayAverage?.toFixed(2) || 'N/A'}
- P/E Ratio: ${stockData.peRatio?.toFixed(2) || 'N/A'}
` : 'Stock Data: Not available'}
`;

  let newsContext = '';
  if (mode === 'NEWS_DEBATE') {
    if (insightCards && insightCards.length > 0) {
      newsContext = `
=== INSIGHT_CARDS ===
${formatInsightCards(insightCards)}
`;
    } else if (news.length > 0) {
      newsContext = `
=== NEWS_CONTEXT ===
${news.slice(0, 5).map((n, i) => `${i + 1}. ${n.title}`).join('\n')}
`;
    }
  }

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
CRITICAL: Only discuss information that appears in the context above.
Do NOT hallucinate or make up news that isn't provided.
If asked about something not in the news, acknowledge the limitation.
`
    : `
=== SAFETY RULE ===
TECHNICAL_ONLY MODE: No news available.
Only discuss: price action, technical indicators (MA, RSI concept), volume, market cap.
Do NOT mention any news or events. Focus purely on technicals.
`;

  const getModePersonaConstraint = (searchMode?: SearchMode): string => {
    if (!searchMode) return '';
    
    switch (searchMode) {
      case 'FINANCIALS':
        return `
=== MODE PERSONA CONSTRAINT (FINANCIALS) ===
🚫 STRICT CONSTRAINT - DO NOT CROSS BOUNDARIES:
- DO NOT mention "Analyst Ratings", "Price Targets", "Buy/Sell recommendations" - these belong ONLY to SENTIMENT mode.
- DO NOT discuss market sentiment, institutional positioning, or short interest.

✅ FOCUS ONLY ON HARD NUMBERS:
- Revenue, Net Income, EPS (Earnings Per Share)
- Operating Margin, Gross Margin, EBITDA
- Free Cash Flow, Operating Cash Flow
- YoY (Year-over-Year) Growth percentages
- Debt-to-Equity ratio, Current Ratio
- Data sources: SEC filings (10-K, 10-Q), Earnings Call Transcripts

The CFO/Quant persona speaks in concrete financial metrics only.
`;
      case 'SENTIMENT':
        return `
=== MODE PERSONA CONSTRAINT (SENTIMENT) ===
🎯 THIS IS THE ONLY MODE FOR ANALYST OPINIONS:
- Analyst Ratings (Buy, Hold, Sell, Overweight, Underweight)
- Price Targets and Target Price changes
- Institutional sentiment and fund positioning
- Short interest and options flow
- Upgrade/Downgrade announcements

🚫 DO NOT discuss:
- Detailed financial statement numbers (that's FINANCIALS mode)
- Legal/regulatory risks (that's RISK mode)

The Wall Street Analyst persona focuses on market sentiment and professional opinions.
`;
      case 'RISK':
        return `
=== MODE PERSONA CONSTRAINT (RISK) ===
🎯 FOCUS ON RISK FACTORS:
- Lawsuits and legal proceedings
- SEC investigations, regulatory scrutiny
- FDA warnings, product recalls
- Competitor threats, market share loss
- Geopolitical risks, supply chain issues

🚫 DO NOT discuss:
- Analyst ratings or price targets (SENTIMENT mode)
- Detailed revenue/margin numbers (FINANCIALS mode)

The Risk Analyst persona identifies potential threats and uncertainties.
`;
      case 'NEWS':
      default:
        return `
=== MODE PERSONA CONSTRAINT (NEWS) ===
🎯 FOCUS ON LATEST DEVELOPMENTS:
- Recent announcements and press releases
- Partnership deals and acquisitions
- CEO/executive statements and interviews
- Product launches and strategic initiatives

This is a general news discussion mode - other specific analyses will follow in subsequent turns.
`;
    }
  };

  const modePersonaConstraint = getModePersonaConstraint(
    insightCards && insightCards.length > 0 ? insightCards[0]?.mode : undefined
  );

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

🔥 V30.0 SUMMON 'Super Savage & Persona Rampage' REQUIRED (Stock Debate Mode):

🎯 **[1. Top-Tier Priority]**: Bull/Bear Leader (1) → Opposite position (2) → Trader (3) → Analyst (4)!

🎭 **[2. Persona Rampage] 200% Stock Speech Exaggeration**:
- **No More Polite AI**: Polite language = LOGIC FAILURE!
- **Bull-style**: "15% up[1] and counting! Diamond hands forever! Stay mad, bears!"
- **Bear-style**: "This rally? DEAD. Check the volume[2], clown."
- **Trader-style**: "Making money while you debate. Time is money. Next!"
- **Analyst-style**: "Amusing. Did you even read the 10-K?[3] Let me explain slowly..."

🏷️ **[3. UI Clean-up]**: Remove generic roles! All titles = click-bait style!
   * ❌ Analyst → ✅ "The guy who shorted at $200 and is sweating"
   * ❌ Investor → ✅ "The delusional bull with diamond hands"

💀 **[4. Strict Savage Tone]**: First sentence **earnings/dates/numbers** crush! [n] required!
   - ❌ "The stock looks good" (boring)
   - ✅ "March 15th earnings[1] crushed, and you're STILL bearish?! 킹받네!"

🪝 **[5. Interaction Hook]**: Anchor ends with "But that's just the surface - the one below has REALLY scary facts"!
- Include remaining_topics array with 3-5 click-bait style analysis angles
❌ BANNED: "~입니다/합니다/보입니다", formal stiffness, encyclopedia listing, missing citations

📝 NOTE: For stock debates, use Bull/Bear/Trader/Analyst personas (justified market roles) instead of generic Savage Trio.
`;

  return `${contextSection}${newsContext}${vipInstruction}${roleDefinition}${modePersonaConstraint}${safetyRule}${outputFormat}`;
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
  language: 'ko' | 'en' = 'ko',
  sessionId?: string
): Promise<DebateResponse> {
  console.log(`[Orchestrator] 🎬 Starting debate generation for ${ticker} (${language})`);
  
  const useEnglishSearch = isUSStockTicker(ticker);
  if (useEnglishSearch && language === 'ko') {
    console.log(`[Orchestrator] 🇺🇸 Step 113: US ticker "${ticker}" detected - using English news search for accuracy`);
  }
  
  let insightCards: InsightCard[] = [];
  let searchMode: SearchMode = 'NEWS';
  
  if (sessionId) {
    const drillDown = await getDrillDownInsights(sessionId, ticker, useEnglishSearch ? 'en' : language, 5);
    if (drillDown) {
      insightCards = drillDown.insights;
      searchMode = drillDown.mode;
      console.log(`[Orchestrator] 📊 Using drill-down mode: ${searchMode} with ${insightCards.length} insights`);
    }
  }
  
  const [stockData, news] = await Promise.all([
    getStockData(ticker),
    insightCards.length === 0 
      ? (useEnglishSearch ? getRecentNews(ticker, 10) : (language === 'ko' ? getRecentNewsKorean(ticker, 10) : getRecentNews(ticker, 10)))
      : Promise.resolve([])
  ]);
  
  const hasContent = insightCards.length > 0 || news.length > 0;
  const mode: DebateMode = hasContent ? 'NEWS_DEBATE' : 'TECHNICAL_ONLY';
  console.log(`[Orchestrator] Mode: ${mode} | Insights: ${insightCards.length} | News: ${news.length}`);
  
  const detectedVIPs = await extractVIPsWithLLM(
    insightCards.length > 0 
      ? insightCards.map(c => ({ title: c.title, link: c.url, contentSnippet: c.fact, pubDate: c.date, source: c.source }))
      : news, 
    ticker
  );
  if (detectedVIPs.length > 0) {
    console.log(`[Orchestrator] 🌟 VIPs detected: ${detectedVIPs.join(', ')}`);
  }
  
  const systemPrompt = buildSystemPrompt(ticker, mode, stockData, news, detectedVIPs, language, insightCards);
  
  try {
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash',
      generationConfig: {
        temperature: 0.8,
        maxOutputTokens: 4096,
      }
    });
    
    console.log(`[Orchestrator] 🤖 Calling Gemini API...`);
    const requestStartTime = Date.now();
    const result = await model.generateContent(systemPrompt);
    const responseText = result.response.text();
    
    // V404: Stock Debate 로깅
    await logGeminiUsage({
      model: 'gemini-2.0-flash',
      promptTokens: Math.ceil(systemPrompt.length / 4),
      completionTokens: Math.ceil(responseText.length / 4),
      feature: 'stock-debate',
      requestStartTime,
    }).catch(err => console.error('[V404] Stock debate logging failed:', err));
    console.log(`[V404] stock-debate 로깅 완료`);
    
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
      newsSummary: news.length > 0 ? formatNewsSummary(news) : undefined,
      insightCards: insightCards.length > 0 ? insightCards : undefined,
      searchMode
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
