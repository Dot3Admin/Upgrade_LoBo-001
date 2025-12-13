import { db } from '../db';
import { predictionRounds, knowledgeItems, predictionVotes, type ChatHistoryEntry } from '@shared/schema';
import { eq, desc, and, sql } from 'drizzle-orm';
import { GoogleGenerativeAI } from '@google/generative-ai';
import cron from 'node-cron';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

// ============================================
// Palantir Weekly Insight Service
// Cost-Effective Watchdog + Persona-Based RAG
// ============================================

interface StockData {
  ticker: string;
  currentPrice: number;
  previousPrice: number;
  changePercent: number;
  volume: number;
  marketCap: number;
  timestamp: Date;
}

interface DialogueMessage {
  name: string;
  role: "BULL" | "BEAR";
  message: string;
  avatar?: string;
}

// Persona Definitions - Enhanced for Alex Karp vs Wall St. Analyst Debate
const PERSONAS = {
  BULL: {
    name: "알렉스 카프",
    nameEn: "Alex Karp",
    role: "BULL" as const,
    avatar: "https://api.dicebear.com/7.x/personas/svg?seed=alexkarp&backgroundColor=4ade80",
    style: "철학적, 괴짜, 비전 제시, 공격적",
    styleEn: "philosophical, eccentric, visionary, aggressive",
    keywords: ["서구 문명", "온톨로지", "소프트웨어", "제로 투 원", "알파", "장기적 지배력"],
    keywordsEn: ["Western civilization", "Ontology", "Software", "Zero to One", "Alpha", "Long-term dominance"],
    tone: "자신감 넘치고, 철학적이며, 도발적",
    toneEn: "confident, cerebral, provocative"
  },
  BEAR: {
    name: "월가 애널리스트",
    nameEn: "Wall St. Analyst", 
    role: "BEAR" as const,
    avatar: "https://api.dicebear.com/7.x/personas/svg?seed=wallstreet&backgroundColor=f87171",
    style: "차가움, 이성적, 숫자 중심, 비꼬는 말투",
    styleEn: "cold, rational, number-focused, sarcastic",
    keywords: ["PER", "주식 희석", "밸류에이션", "SBC", "거품", "위험"],
    keywordsEn: ["P/E Ratio", "Stock Dilution", "Valuation", "SBC", "Bubble", "Risk"],
    tone: "분석적, 회의적, 냉소적",
    toneEn: "analytical, skeptical, cynical"
  }
};

// Market Hours Check (ET timezone)
function isMarketOpen(): boolean {
  const now = new Date();
  const etOffset = -5;
  const utcHour = now.getUTCHours();
  const etHour = (utcHour + etOffset + 24) % 24;
  const etMinute = now.getUTCMinutes();
  const dayOfWeek = now.getUTCDay();
  
  if (dayOfWeek === 0 || dayOfWeek === 6) return false;
  
  const marketOpenMinutes = 9 * 60 + 30;
  const marketCloseMinutes = 16 * 60;
  const currentMinutes = etHour * 60 + etMinute;
  
  return currentMinutes >= marketOpenMinutes && currentMinutes <= marketCloseMinutes;
}

function isMarketOpenOrClose(): boolean {
  const now = new Date();
  const etOffset = -5;
  const utcHour = now.getUTCHours();
  const etHour = (utcHour + etOffset + 24) % 24;
  const etMinute = now.getUTCMinutes();
  
  const isOpen = etHour === 9 && etMinute >= 25 && etMinute <= 35;
  const isClose = etHour === 16 && etMinute >= 0 && etMinute <= 10;
  
  return isOpen || isClose;
}

// Fetch PLTR stock data using Alpha Vantage free API
async function fetchStockData(ticker: string = "PLTR"): Promise<StockData | null> {
  try {
    const response = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1m&range=1d`
    );
    
    if (!response.ok) {
      console.error(`[Palantir] Failed to fetch stock data: ${response.status}`);
      return null;
    }
    
    const data = await response.json();
    const result = data?.chart?.result?.[0];
    
    if (!result) {
      console.error('[Palantir] No result in stock data response');
      return null;
    }
    
    const quote = result.meta;
    const currentPrice = quote.regularMarketPrice;
    const previousClose = quote.chartPreviousClose || quote.previousClose;
    
    return {
      ticker,
      currentPrice,
      previousPrice: previousClose,
      changePercent: ((currentPrice - previousClose) / previousClose) * 100,
      volume: quote.regularMarketVolume || 0,
      marketCap: quote.marketCap || 0,
      timestamp: new Date()
    };
  } catch (error) {
    console.error('[Palantir] Error fetching stock data:', error);
    return null;
  }
}

// Get current active prediction round
export async function getActivePredictionRound() {
  const [round] = await db.select()
    .from(predictionRounds)
    .where(eq(predictionRounds.status, 'OPEN'))
    .orderBy(desc(predictionRounds.createdAt))
    .limit(1);
  
  return round;
}

// Get latest prediction round (any status)
export async function getLatestPredictionRound() {
  const [round] = await db.select()
    .from(predictionRounds)
    .orderBy(desc(predictionRounds.createdAt))
    .limit(1);
  
  return round;
}

// Get relevant knowledge items
async function getRelevantKnowledge(ticker: string, topic?: string): Promise<string[]> {
  const items = await db.select()
    .from(knowledgeItems)
    .where(eq(knowledgeItems.ticker, ticker))
    .orderBy(desc(knowledgeItems.usageCount))
    .limit(5);
  
  return items.map(item => item.factContent);
}

// Save new knowledge item
async function saveKnowledge(content: string, source: string, ticker: string = "PLTR") {
  await db.insert(knowledgeItems).values({
    ticker,
    factContent: content,
    source
  });
}

// Generate AI dialogue between personas with dynamic speaker order
async function generateDialogue(
  stockData: StockData,
  triggerType: "price_change" | "market_open" | "market_close",
  knowledgeContext: string[]
): Promise<DialogueMessage[]> {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
    
    const knowledgeStr = knowledgeContext.length > 0 
      ? `\n\n관련 사실:\n${knowledgeContext.map((k, i) => `${i+1}. ${k}`).join('\n')}`
      : '';
    
    const isBearish = stockData.changePercent < 0;
    const changeAbs = Math.abs(stockData.changePercent).toFixed(2);
    
    const firstSpeaker = isBearish ? PERSONAS.BEAR : PERSONAS.BULL;
    const secondSpeaker = isBearish ? PERSONAS.BULL : PERSONAS.BEAR;
    const narrativeTone = isBearish 
      ? "공포/경고 뉘앙스로 시작. 하락장에 대한 우려를 먼저 표출하고, 상승론자가 방어하는 구조"
      : "모멘텀/증명 뉘앙스로 시작. 상승세를 강조하고, 회의론자가 반박하는 구조";
    
    const prompt = `당신은 팔란티어(PLTR) 주식에 대한 금융 토론 플랫폼용 대화를 생성합니다. 모든 대화는 한국어로 작성하세요.

현재 주가 정보:
- 가격: $${stockData.currentPrice.toFixed(2)}
- 변동: ${stockData.changePercent >= 0 ? '+' : ''}${stockData.changePercent.toFixed(2)}%
- 트리거: ${triggerType === 'price_change' ? `가격이 ${changeAbs}% ${isBearish ? '하락' : '상승'}` : triggerType === 'market_open' ? '장 시작' : '장 마감'}
${knowledgeStr}

동적 생성 규칙: ${narrativeTone}

참가자:

1. ${firstSpeaker.name} (${firstSpeaker.role === 'BULL' ? '상승론자' : '하락론자'}) - 먼저 발언
   스타일: ${firstSpeaker.style}
   사용할 키워드: ${firstSpeaker.keywords.join(', ')}
   어조: ${firstSpeaker.tone}

2. ${secondSpeaker.name} (${secondSpeaker.role === 'BULL' ? '상승론자' : '하락론자'}) - 반박
   스타일: ${secondSpeaker.style}
   사용할 키워드: ${secondSpeaker.keywords.join(', ')}
   어조: ${secondSpeaker.tone}

규칙:
- 각 메시지는 1-2문장만 작성
- 현재 가격 변동을 언급할 것
- 흥미롭고 도발적으로 작성
- 전문적인 금융 용어 사용
- 도박 용어 금지 (베팅, 승률 등)
- 사용 가능 용어: 심리, 분석, 포지션, 전망

JSON 배열만 반환:
[
  {"speaker": "${firstSpeaker.name}", "role": "${firstSpeaker.role}", "message": "..."},
  {"speaker": "${secondSpeaker.name}", "role": "${secondSpeaker.role}", "message": "..."},
  {"speaker": "${firstSpeaker.name}", "role": "${firstSpeaker.role}", "message": "..."},
  {"speaker": "${secondSpeaker.name}", "role": "${secondSpeaker.role}", "message": "..."}
]`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      console.error('[Palantir] Failed to parse dialogue JSON');
      return getDefaultDialogue(stockData, triggerType);
    }
    
    const messages = JSON.parse(jsonMatch[0]);
    return messages.map((m: any) => ({
      name: m.speaker,
      role: m.role as "BULL" | "BEAR",
      message: m.message,
      avatar: m.role === "BULL" ? PERSONAS.BULL.avatar : PERSONAS.BEAR.avatar
    }));
  } catch (error) {
    console.error('[Palantir] Error generating dialogue:', error);
    return getDefaultDialogue(stockData, triggerType);
  }
}

// Fallback dialogue with dynamic speaker order
function getDefaultDialogue(stockData: StockData, triggerType: string): DialogueMessage[] {
  const change = stockData.changePercent;
  const isBearish = change < 0;
  
  const bullMessage = change >= 0 
    ? `우리 소프트웨어는 이제 필수품이 되었다. 시장이 팔란티어의 온톨로지 가치를 인정하기 시작했다.`
    : `단기 변동성은 아무 의미가 없다. 정부 계약과 AI 플랫폼이 장기적 알파를 만들어낸다.`;
    
  const bearMessage = change >= 0
    ? `PER가 여전히 높다. 밸류에이션이 정당화되려면 더 많은 증거가 필요하다.`
    : `펀더멘털보다 밸류에이션이 앞서갈 때 일어나는 일이다. SBC와 주식 희석 압력이 계속되고 있다.`;

  if (isBearish) {
    return [
      {
        name: PERSONAS.BEAR.name,
        role: "BEAR",
        message: bearMessage,
        avatar: PERSONAS.BEAR.avatar
      },
      {
        name: PERSONAS.BULL.name,
        role: "BULL",
        message: bullMessage,
        avatar: PERSONAS.BULL.avatar
      }
    ];
  }
  
  return [
    {
      name: PERSONAS.BULL.name,
      role: "BULL",
      message: bullMessage,
      avatar: PERSONAS.BULL.avatar
    },
    {
      name: PERSONAS.BEAR.name,
      role: "BEAR",
      message: bearMessage,
      avatar: PERSONAS.BEAR.avatar
    }
  ];
}

// Format time for display
function formatTimeET(): string {
  const now = new Date();
  const etOffset = -5;
  const utcHour = now.getUTCHours();
  const etHour = (utcHour + etOffset + 24) % 24;
  const etMinute = now.getUTCMinutes();
  const ampm = etHour >= 12 ? 'PM' : 'AM';
  const hour12 = etHour % 12 || 12;
  return `${hour12}:${etMinute.toString().padStart(2, '0')} ${ampm} ET`;
}

// Determine badge based on trigger
function getBadge(stockData: StockData, triggerType: string): { text: string; type: "bullish" | "bearish" | "neutral" } {
  if (triggerType === 'market_open') {
    return { text: "🔔 Market Open", type: "neutral" };
  }
  if (triggerType === 'market_close') {
    return { text: "🔔 Market Close", type: "neutral" };
  }
  
  const change = stockData.changePercent;
  if (change >= 2) {
    return { text: `🚀 Strong Rally (+${change.toFixed(1)}%)`, type: "bullish" };
  }
  if (change >= 1) {
    return { text: `📈 Bullish Momentum (+${change.toFixed(1)}%)`, type: "bullish" };
  }
  if (change <= -2) {
    return { text: `💥 Sharp Drop (${change.toFixed(1)}%)`, type: "bearish" };
  }
  if (change <= -1) {
    return { text: `📉 Bearish Signal (${change.toFixed(1)}%)`, type: "bearish" };
  }
  return { text: `⚡ Volatility Alert (${change >= 0 ? '+' : ''}${change.toFixed(1)}%)`, type: "neutral" };
}

// Main watchdog function
export async function runPalantirWatchdog() {
  console.log('[Palantir Watchdog] Running check...');
  
  const stockData = await fetchStockData("PLTR");
  if (!stockData) {
    console.log('[Palantir Watchdog] Failed to fetch stock data, skipping');
    return;
  }
  
  console.log(`[Palantir Watchdog] PLTR: $${stockData.currentPrice.toFixed(2)} (${stockData.changePercent >= 0 ? '+' : ''}${stockData.changePercent.toFixed(2)}%)`);
  
  const changeAbs = Math.abs(stockData.changePercent);
  const isOpenClose = isMarketOpenOrClose();
  
  if (changeAbs < 1.0 && !isOpenClose) {
    console.log('[Palantir Watchdog] Change < 1% and not market open/close, skipping dialogue');
    return;
  }
  
  let triggerType: "price_change" | "market_open" | "market_close" = "price_change";
  if (isOpenClose) {
    const now = new Date();
    const etHour = (now.getUTCHours() - 5 + 24) % 24;
    triggerType = etHour === 9 ? "market_open" : "market_close";
  }
  
  console.log(`[Palantir Watchdog] Triggering dialogue generation (${triggerType})`);
  
  let round = await getActivePredictionRound();
  if (!round) {
    console.log('[Palantir Watchdog] Creating new prediction round');
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + 7);
    targetDate.setHours(16, 0, 0, 0);
    
    const [newRound] = await db.insert(predictionRounds).values({
      ticker: "PLTR",
      status: "OPEN",
      targetPriceCondition: `Close > $${(stockData.currentPrice * 1.05).toFixed(2)}`,
      targetDate,
      startPrice: stockData.currentPrice.toString(),
      currentPrice: stockData.currentPrice.toString()
    }).returning();
    
    round = newRound;
  }
  
  const knowledge = await getRelevantKnowledge("PLTR");
  const dialogue = await generateDialogue(stockData, triggerType, knowledge);
  const badge = getBadge(stockData, triggerType);
  
  const chatEntry: ChatHistoryEntry = {
    time: formatTimeET(),
    badge: badge.text,
    badgeType: badge.type,
    speakers: dialogue
  };
  
  const existingHistory = (round.chatHistory as ChatHistoryEntry[]) || [];
  const updatedHistory = [...existingHistory, chatEntry];
  
  await db.update(predictionRounds)
    .set({
      chatHistory: updatedHistory,
      currentPrice: stockData.currentPrice.toString(),
      priceChangePercent: stockData.changePercent.toString(),
      updatedAt: new Date()
    })
    .where(eq(predictionRounds.id, round.id));
  
  console.log(`[Palantir Watchdog] Dialogue added to round ${round.id}`);
}

// Vote on prediction
export async function voteOnPrediction(
  roundId: number,
  choice: "BULL" | "BEAR",
  ghostUserId?: string,
  userId?: string
) {
  const existingVote = await db.select()
    .from(predictionVotes)
    .where(
      and(
        eq(predictionVotes.roundId, roundId),
        ghostUserId 
          ? eq(predictionVotes.ghostUserId, ghostUserId)
          : userId 
            ? eq(predictionVotes.userId, userId)
            : sql`false`
      )
    )
    .limit(1);
  
  if (existingVote.length > 0) {
    return { success: false, error: "Already voted on this prediction" };
  }
  
  await db.insert(predictionVotes).values({
    roundId,
    ghostUserId: ghostUserId || null,
    userId: userId || null,
    choice
  });
  
  const round = await getActivePredictionRound();
  if (round) {
    const updateField = choice === "BULL" ? { bullVotes: round.bullVotes + 1 } : { bearVotes: round.bearVotes + 1 };
    await db.update(predictionRounds)
      .set(updateField)
      .where(eq(predictionRounds.id, roundId));
  }
  
  return { success: true };
}

// Get sentiment ratio
export async function getSentimentRatio(roundId: number) {
  const round = await db.select()
    .from(predictionRounds)
    .where(eq(predictionRounds.id, roundId))
    .limit(1);
  
  if (!round[0]) return { bull: 50, bear: 50 };
  
  const total = round[0].bullVotes + round[0].bearVotes;
  if (total === 0) return { bull: 50, bear: 50 };
  
  return {
    bull: Math.round((round[0].bullVotes / total) * 100),
    bear: Math.round((round[0].bearVotes / total) * 100)
  };
}

// Initialize cron job (every 30 minutes during market hours)
export function initializePalantirWatchdog() {
  console.log('[Palantir] Initializing watchdog cron job');
  
  cron.schedule('*/30 9-16 * * 1-5', async () => {
    if (isMarketOpen()) {
      await runPalantirWatchdog();
    }
  }, {
    timezone: 'America/New_York'
  });
  
  runPalantirWatchdog();
}
