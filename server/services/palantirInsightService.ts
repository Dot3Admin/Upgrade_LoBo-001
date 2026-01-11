import { db } from '../db';
import { predictionRounds, knowledgeItems, predictionVotes, priceHistory, type ChatHistoryEntry } from '@shared/schema';
import { eq, desc, and, sql } from 'drizzle-orm';
import { GoogleGenerativeAI } from '@google/generative-ai';
import cron from 'node-cron';
import { detectVIPsFromNews, VIPParticipant } from './characterOrchestrator';
import { logSearchUsage, logGeminiUsage } from '../utils/tokenLogger';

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

// Dynamic Persona interface
interface DynamicPersona {
  name: string;
  nameEn: string;
  role: "BULL" | "BEAR";
  avatar: string;
  style: string;
  keywords: string[];
  tone: string;
  statement?: string;
}

interface DynamicPersonas {
  BULL: DynamicPersona;
  BEAR: DynamicPersona;
}

// Extended Dynamic Persona interface with VIP guests
interface ExtendedDynamicPersonas extends DynamicPersonas {
  guests: VIPParticipant[];
}

// Determine if VIP has bullish stance (explicit keywords required)
function hasBullishStance(vip: VIPParticipant): boolean {
  const stance = (vip.publicStance || '').toLowerCase();
  const style = (vip.style || '').toLowerCase();
  const combined = `${stance} ${style}`;
  
  const bullishKeywords = ['낙관', '성장', '상승', '매수', '강세', '긍정', '상향', '지지',
                           'bullish', 'optimistic', 'growth', 'buy', 'positive', 'upside', 'support'];
  return bullishKeywords.some(kw => combined.includes(kw));
}

// Determine if VIP has bearish stance (explicit keywords required)
function hasBearishStance(vip: VIPParticipant): boolean {
  const stance = (vip.publicStance || '').toLowerCase();
  const style = (vip.style || '').toLowerCase();
  const combined = `${stance} ${style}`;
  
  const bearishKeywords = ['비관', '위험', '하락', '매도', '약세', '부정', '하향', '우려', '회의', '경고',
                           'bearish', 'pessimistic', 'risk', 'sell', 'negative', 'downside', 'warning', 'skeptical'];
  return bearishKeywords.some(kw => combined.includes(kw));
}

// Generate dynamic personas using LLM-Native VIP Detection (characterOrchestrator)
async function getDynamicPersonas(ticker: string = "PLTR"): Promise<ExtendedDynamicPersonas | null> {
  try {
    const knowledge = await getRelevantKnowledge(ticker);
    if (knowledge.length === 0) {
      console.log('[Palantir] No knowledge items found, using default personas');
      return null;
    }
    
    const newsContent = knowledge.join('\n\n');
    
    // Use characterOrchestrator's LLM-Native VIP Detection
    console.log('[Palantir] Using characterOrchestrator for VIP detection...');
    const detectedVIPs = await detectVIPsFromNews(newsContent, ticker, 'ko');
    
    if (detectedVIPs.length === 0) {
      console.log('[Palantir] No VIPs detected in news, using default personas');
      return null;
    }
    
    // Strict role assignment: only assign if stance is explicitly clear
    let bullCandidate: VIPParticipant | null = null;
    let bearCandidate: VIPParticipant | null = null;
    const additionalGuests: VIPParticipant[] = [];
    
    for (const vip of detectedVIPs) {
      const isBullish = hasBullishStance(vip);
      const isBearish = hasBearishStance(vip);
      
      // Only assign if stance is unambiguous (not both bullish and bearish)
      if (isBullish && !isBearish && !bullCandidate) {
        bullCandidate = vip;
        console.log(`[Palantir] Assigned ${vip.name} as BULL (stance: ${vip.publicStance?.substring(0, 50)}...)`);
      } else if (isBearish && !isBullish && !bearCandidate) {
        bearCandidate = vip;
        console.log(`[Palantir] Assigned ${vip.name} as BEAR (stance: ${vip.publicStance?.substring(0, 50)}...)`);
      } else {
        // Ambiguous or already assigned - add to guests for potential use
        additionalGuests.push(vip);
        console.log(`[Palantir] ${vip.name} added as guest (ambiguous or role already filled)`);
      }
    }
    
    // If we don't have BOTH a clear bull AND a clear bear, fall back to defaults
    // This ensures debate always has contrasting viewpoints
    if (!bullCandidate || !bearCandidate) {
      console.log('[Palantir] Could not find clear bull/bear pair, falling back to default personas');
      
      // If we have one VIP with clear stance, use them; otherwise use all defaults
      if (bullCandidate && !bearCandidate) {
        return {
          BULL: {
            name: bullCandidate.name,
            nameEn: bullCandidate.nameEn,
            role: "BULL",
            avatar: bullCandidate.avatar || `https://api.dicebear.com/7.x/personas/svg?seed=${encodeURIComponent(bullCandidate.nameEn)}&backgroundColor=4ade80`,
            style: bullCandidate.style,
            keywords: [],
            tone: bullCandidate.tone,
            statement: bullCandidate.publicStance
          },
          BEAR: {
            name: PERSONAS.BEAR.name,
            nameEn: PERSONAS.BEAR.nameEn,
            role: "BEAR",
            avatar: PERSONAS.BEAR.avatar,
            style: PERSONAS.BEAR.style,
            keywords: PERSONAS.BEAR.keywords,
            tone: PERSONAS.BEAR.tone
          },
          guests: additionalGuests
        };
      }
      
      if (bearCandidate && !bullCandidate) {
        return {
          BULL: {
            name: PERSONAS.BULL.name,
            nameEn: PERSONAS.BULL.nameEn,
            role: "BULL",
            avatar: PERSONAS.BULL.avatar,
            style: PERSONAS.BULL.style,
            keywords: PERSONAS.BULL.keywords,
            tone: PERSONAS.BULL.tone
          },
          BEAR: {
            name: bearCandidate.name,
            nameEn: bearCandidate.nameEn,
            role: "BEAR",
            avatar: bearCandidate.avatar || `https://api.dicebear.com/7.x/personas/svg?seed=${encodeURIComponent(bearCandidate.nameEn)}&backgroundColor=f87171`,
            style: bearCandidate.style,
            keywords: [],
            tone: bearCandidate.tone,
            statement: bearCandidate.publicStance
          },
          guests: additionalGuests
        };
      }
      
      // No clear candidates - return null to use full defaults
      return null;
    }
    
    // Both roles clearly assigned - build full dynamic personas
    const dynamicPersonas: ExtendedDynamicPersonas = {
      BULL: {
        name: bullCandidate.name,
        nameEn: bullCandidate.nameEn,
        role: "BULL",
        avatar: bullCandidate.avatar || `https://api.dicebear.com/7.x/personas/svg?seed=${encodeURIComponent(bullCandidate.nameEn)}&backgroundColor=4ade80`,
        style: bullCandidate.style,
        keywords: [],
        tone: bullCandidate.tone,
        statement: bullCandidate.publicStance
      },
      BEAR: {
        name: bearCandidate.name,
        nameEn: bearCandidate.nameEn,
        role: "BEAR",
        avatar: bearCandidate.avatar || `https://api.dicebear.com/7.x/personas/svg?seed=${encodeURIComponent(bearCandidate.nameEn)}&backgroundColor=f87171`,
        style: bearCandidate.style,
        keywords: [],
        tone: bearCandidate.tone,
        statement: bearCandidate.publicStance
      },
      guests: additionalGuests
    };
    
    console.log(`[Palantir] VIP personas confirmed: ${dynamicPersonas.BULL.name} (BULL) vs ${dynamicPersonas.BEAR.name} (BEAR)`);
    
    return dynamicPersonas;
  } catch (error) {
    console.error('[Palantir] Error getting dynamic personas:', error);
    return null;
  }
}

// Generate AI dialogue between personas with dynamic speaker order
async function generateDialogue(
  stockData: StockData,
  triggerType: "price_change" | "market_open" | "market_close",
  knowledgeContext: string[]
): Promise<DialogueMessage[]> {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
    
    // Get dynamic personas from news, fallback to static PERSONAS
    const dynamicPersonas = await getDynamicPersonas("PLTR");
    const personas = dynamicPersonas || PERSONAS;
    
    const knowledgeStr = knowledgeContext.length > 0 
      ? `\n\n관련 사실:\n${knowledgeContext.map((k, i) => `${i+1}. ${k}`).join('\n')}`
      : '';
    
    const isBearish = stockData.changePercent < 0;
    const changeAbs = Math.abs(stockData.changePercent).toFixed(2);
    
    const firstSpeaker = isBearish ? personas.BEAR : personas.BULL;
    const secondSpeaker = isBearish ? personas.BULL : personas.BEAR;
    const narrativeTone = isBearish 
      ? "공포/경고 뉘앙스로 시작. 하락장에 대한 우려를 먼저 표출하고, 상승론자가 방어하는 구조"
      : "모멘텀/증명 뉘앙스로 시작. 상승세를 강조하고, 회의론자가 반박하는 구조";
    
    // Include persona statement context if available
    const statementContext = (firstSpeaker as DynamicPersona).statement || (secondSpeaker as DynamicPersona).statement
      ? `\n\n참고 발언:\n${(firstSpeaker as DynamicPersona).statement ? `- ${firstSpeaker.name}: "${(firstSpeaker as DynamicPersona).statement}"` : ''}${(secondSpeaker as DynamicPersona).statement ? `\n- ${secondSpeaker.name}: "${(secondSpeaker as DynamicPersona).statement}"` : ''}`
      : '';
    
    const prompt = `당신은 팔란티어(PLTR) 주식에 대한 금융 토론 플랫폼용 대화를 생성합니다. 모든 대화는 한국어로 작성하세요.

현재 주가 정보:
- 가격: $${stockData.currentPrice.toFixed(2)}
- 변동: ${stockData.changePercent >= 0 ? '+' : ''}${stockData.changePercent.toFixed(2)}%
- 트리거: ${triggerType === 'price_change' ? `가격이 ${changeAbs}% ${isBearish ? '하락' : '상승'}` : triggerType === 'market_open' ? '장 시작' : '장 마감'}
${knowledgeStr}${statementContext}

동적 생성 규칙: ${narrativeTone}

참가자:

1. ${firstSpeaker.name} (${firstSpeaker.role === 'BULL' ? '상승론자' : '하락론자'}) - 먼저 발언
   스타일: ${firstSpeaker.style}
   사용할 키워드: ${Array.isArray(firstSpeaker.keywords) ? firstSpeaker.keywords.join(', ') : firstSpeaker.keywords}
   어조: ${firstSpeaker.tone}

2. ${secondSpeaker.name} (${secondSpeaker.role === 'BULL' ? '상승론자' : '하락론자'}) - 반박
   스타일: ${secondSpeaker.style}
   사용할 키워드: ${Array.isArray(secondSpeaker.keywords) ? secondSpeaker.keywords.join(', ') : secondSpeaker.keywords}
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

    const requestStartTime = Date.now();
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    
    // V404: Palantir Dialogue 로깅
    await logGeminiUsage({
      model: 'gemini-2.0-flash-lite',
      promptTokens: Math.ceil(prompt.length / 4),
      completionTokens: Math.ceil(text.length / 4),
      feature: 'palantir-dialogue',
      requestStartTime,
    }).catch(err => console.error('[V404] Palantir dialogue logging failed:', err));
    console.log(`[V404] palantir-dialogue 로깅 완료`);
    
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
      avatar: m.role === "BULL" ? personas.BULL.avatar : personas.BEAR.avatar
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

// ============================================
// 팔란티어 뉴스 업데이트 API
// ============================================

interface NewsSearchResult {
  title: string;
  snippet: string;
  url: string;
  publishedTime?: string;
}

// Google Custom Search API로 팔란티어 최신 뉴스 검색
async function searchPalantirNews(maxResults: number = 10): Promise<NewsSearchResult[]> {
  const apiKey = process.env.GOOGLE_API_KEY;
  const searchEngineId = process.env.GOOGLE_SEARCH_ENGINE_ID;
  
  if (!apiKey || !searchEngineId) {
    console.error('[Palantir News] Missing GOOGLE_API_KEY or GOOGLE_SEARCH_ENGINE_ID');
    return [];
  }
  
  try {
    const query = "Palantir PLTR stock news analysis";
    const url = `https://www.googleapis.com/customsearch/v1?key=${apiKey}&cx=${searchEngineId}&q=${encodeURIComponent(query)}&num=${Math.min(maxResults, 10)}&sort=date`;
    
    const response = await fetch(url);
    if (!response.ok) {
      console.error(`[Palantir News] Search failed: ${response.status}`);
      return [];
    }
    
    const data = await response.json();
    const items = data.items || [];
    
    // 비용 로깅
    logSearchUsage({
      feature: 'palantir-news',
      searchQuery: query,
      resultCount: items.length,
    }).catch(() => {});
    
    return items.map((item: any) => ({
      title: item.title,
      snippet: item.snippet,
      url: item.link,
      publishedTime: item.pagemap?.metatags?.[0]?.['article:published_time']
    }));
  } catch (error) {
    console.error('[Palantir News] Search error:', error);
    return [];
  }
}

// Gemini로 뉴스에서 핵심 사실 추출
async function extractKeyFactsFromNews(newsItems: NewsSearchResult[]): Promise<string[]> {
  if (newsItems.length === 0) return [];
  
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
  
  const newsText = newsItems.map((n, i) => 
    `[${i + 1}] ${n.title}\n${n.snippet}`
  ).join('\n\n');
  
  const prompt = `다음 팔란티어(PLTR) 관련 뉴스에서 핵심 사실들을 추출하세요.

뉴스 내용:
${newsText}

규칙:
1. 각 사실은 1-2문장으로 요약
2. 주가 관련 숫자, 계약, 파트너십, 실적 등 중요 정보 우선
3. 중복 제거
4. 최대 10개 사실 추출
5. 한국어로 작성

JSON 배열만 반환:
["사실1", "사실2", ...]`;

  try {
    const requestStartTime = Date.now();
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    
    // V404: Palantir Fact Extraction 로깅
    await logGeminiUsage({
      model: 'gemini-2.0-flash-lite',
      promptTokens: Math.ceil(prompt.length / 4),
      completionTokens: Math.ceil(text.length / 4),
      feature: 'palantir-fact-extraction',
      requestStartTime,
    }).catch(err => console.error('[V404] Palantir fact extraction logging failed:', err));
    console.log(`[V404] palantir-fact-extraction 로깅 완료`);
    
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return [];
    
    const facts = JSON.parse(jsonMatch[0]);
    return Array.isArray(facts) ? facts.filter((f: any) => typeof f === 'string') : [];
  } catch (error) {
    console.error('[Palantir News] Fact extraction error:', error);
    return [];
  }
}

// 팔란티어 뉴스 업데이트 메인 함수
export async function updatePalantirNews(): Promise<{
  success: boolean;
  newFacts: number;
  totalFacts: number;
  message: string;
}> {
  console.log('[Palantir News] Starting news update...');
  
  try {
    // 1. 뉴스 검색
    const newsItems = await searchPalantirNews(10);
    console.log(`[Palantir News] Found ${newsItems.length} news items`);
    
    if (newsItems.length === 0) {
      return {
        success: false,
        newFacts: 0,
        totalFacts: 0,
        message: '뉴스를 찾을 수 없습니다. API 키를 확인하세요.'
      };
    }
    
    // 2. 핵심 사실 추출
    const facts = await extractKeyFactsFromNews(newsItems);
    console.log(`[Palantir News] Extracted ${facts.length} facts`);
    
    if (facts.length === 0) {
      return {
        success: false,
        newFacts: 0,
        totalFacts: 0,
        message: '뉴스에서 사실을 추출할 수 없습니다.'
      };
    }
    
    // 3. 기존 knowledge items 조회 (중복 방지)
    const existingItems = await db.select({ factContent: knowledgeItems.factContent })
      .from(knowledgeItems)
      .where(eq(knowledgeItems.ticker, "PLTR"));
    
    const existingFacts = new Set(existingItems.map(item => item.factContent.toLowerCase().trim()));
    
    // 4. 새로운 사실만 DB에 저장
    let newFactsCount = 0;
    for (const fact of facts) {
      const normalizedFact = fact.toLowerCase().trim();
      if (!existingFacts.has(normalizedFact)) {
        await db.insert(knowledgeItems).values({
          ticker: "PLTR",
          topic: "news",
          factContent: fact,
          source: "Auto Search",
          sourceUrl: newsItems[0]?.url
        });
        newFactsCount++;
        existingFacts.add(normalizedFact);
      }
    }
    
    // 5. 총 knowledge items 수 조회
    const [countResult] = await db.select({ count: sql<number>`count(*)` })
      .from(knowledgeItems)
      .where(eq(knowledgeItems.ticker, "PLTR"));
    
    console.log(`[Palantir News] Added ${newFactsCount} new facts, total: ${countResult.count}`);
    
    return {
      success: true,
      newFacts: newFactsCount,
      totalFacts: Number(countResult.count),
      message: `${newFactsCount}개의 새로운 사실이 추가되었습니다. (총 ${countResult.count}개)`
    };
  } catch (error) {
    console.error('[Palantir News] Update error:', error);
    return {
      success: false,
      newFacts: 0,
      totalFacts: 0,
      message: `업데이트 오류: ${error instanceof Error ? error.message : String(error)}`
    };
  }
}

// Knowledge items 조회
export async function getKnowledgeItems(ticker: string = "PLTR", limit: number = 20) {
  const items = await db.select()
    .from(knowledgeItems)
    .where(eq(knowledgeItems.ticker, ticker))
    .orderBy(desc(knowledgeItems.createdAt))
    .limit(limit);
  
  return items;
}

// ============================================
// Price History - 가격 히스토리 저장
// ============================================

function parseTargetPriceFromCondition(condition: string | null): number | null {
  if (!condition) return null;
  const match = condition.match(/\$?([\d.]+)/);
  return match ? parseFloat(match[1]) : null;
}

export async function savePriceHistory(ticker: string = "PLTR") {
  try {
    const stockData = await fetchStockData(ticker);
    if (!stockData) {
      console.log('[Palantir Price History] No stock data available');
      return { success: false };
    }
    
    const [currentRound] = await db.select()
      .from(predictionRounds)
      .where(eq(predictionRounds.ticker, ticker))
      .orderBy(desc(predictionRounds.createdAt))
      .limit(1);
    
    const aiTargetPrice = currentRound ? parseTargetPriceFromCondition(currentRound.targetPriceCondition) : null;
    
    await db.insert(priceHistory).values({
      ticker,
      roundId: currentRound?.id,
      currentPrice: stockData.currentPrice.toFixed(2),
      aiTargetPrice: aiTargetPrice?.toFixed(2) || null,
      priceChangePercent: stockData.changePercent.toFixed(2),
    });
    
    console.log(`[Palantir Price History] Saved: $${stockData.currentPrice.toFixed(2)}, AI Target: ${aiTargetPrice ? '$' + aiTargetPrice.toFixed(2) : 'N/A'}`);
    return { success: true };
  } catch (error) {
    console.error('[Palantir Price History] Error saving:', error);
    return { success: false };
  }
}

// 1시간마다 가격 히스토리 저장 (시장 운영 시간에만)
cron.schedule('0 * * * *', async () => {
  if (isMarketOpen()) {
    console.log('[Cron] Saving price history...');
    await savePriceHistory();
  }
});
