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

// Persona Definitions
const PERSONAS = {
  BULL: {
    name: "Alex Karp",
    role: "BULL" as const,
    avatar: "https://api.dicebear.com/7.x/personas/svg?seed=alexkarp&backgroundColor=4ade80",
    style: "philosophical, visionary, passionate about software",
    keywords: ["Software", "Ontology", "Western World", "Data Integration", "Government Contracts", "AI Platform"],
    tone: "confident, cerebral, occasionally provocative"
  },
  BEAR: {
    name: "Wall St. Analyst",
    role: "BEAR" as const,
    avatar: "https://api.dicebear.com/7.x/personas/svg?seed=wallstreet&backgroundColor=f87171",
    style: "critical, data-driven, skeptical",
    keywords: ["P/E Ratio", "Dilution", "Insider Selling", "Valuation", "Competition", "Margin Pressure"],
    tone: "analytical, cautious, challenging"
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

// Generate AI dialogue between personas
async function generateDialogue(
  stockData: StockData,
  triggerType: "price_change" | "market_open" | "market_close",
  knowledgeContext: string[]
): Promise<DialogueMessage[]> {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
    
    const knowledgeStr = knowledgeContext.length > 0 
      ? `\n\nRelevant Facts:\n${knowledgeContext.map((k, i) => `${i+1}. ${k}`).join('\n')}`
      : '';
    
    const changeDirection = stockData.changePercent >= 0 ? "up" : "down";
    const changeAbs = Math.abs(stockData.changePercent).toFixed(2);
    
    const prompt = `You are generating a brief debate dialogue for a financial sentiment platform about Palantir (PLTR).

Current Stock Data:
- Price: $${stockData.currentPrice.toFixed(2)}
- Change: ${stockData.changePercent >= 0 ? '+' : ''}${stockData.changePercent.toFixed(2)}%
- Trigger: ${triggerType === 'price_change' ? `Price moved ${changeDirection} ${changeAbs}%` : triggerType === 'market_open' ? 'Market Opening' : 'Market Closing'}
${knowledgeStr}

Generate a SHORT debate (2-3 exchanges each) between:

1. Alex Karp (BULL) - Palantir CEO persona
   Style: ${PERSONAS.BULL.style}
   Keywords to use: ${PERSONAS.BULL.keywords.join(', ')}
   Tone: ${PERSONAS.BULL.tone}

2. Wall St. Analyst (BEAR) - Skeptical analyst
   Style: ${PERSONAS.BEAR.style}
   Keywords to use: ${PERSONAS.BEAR.keywords.join(', ')}
   Tone: ${PERSONAS.BEAR.tone}

Rules:
- Each message should be 1-2 sentences MAX
- Reference the current price movement
- Be engaging and slightly provocative
- Use professional financial terminology
- NO gambling terms (bet, odds, winner)
- Use terms like: Sentiment, Vote, Analysis, Position

Return ONLY a JSON array of messages:
[
  {"speaker": "Alex Karp", "role": "BULL", "message": "..."},
  {"speaker": "Wall St. Analyst", "role": "BEAR", "message": "..."},
  ...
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

// Fallback dialogue
function getDefaultDialogue(stockData: StockData, triggerType: string): DialogueMessage[] {
  const change = stockData.changePercent;
  const direction = change >= 0 ? "up" : "down";
  
  return [
    {
      name: "Alex Karp",
      role: "BULL",
      message: change >= 0 
        ? `Our software is becoming indispensable. The market is finally recognizing Palantir's ontological value.`
        : `Short-term volatility means nothing. Our government contracts and AI platform position us for the long term.`,
      avatar: PERSONAS.BULL.avatar
    },
    {
      name: "Wall St. Analyst",
      role: "BEAR",
      message: change >= 0
        ? `The P/E ratio remains elevated. I'd wait for a pullback before taking a position.`
        : `This is what happens when valuation gets ahead of fundamentals. Insider selling pressure continues.`,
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
