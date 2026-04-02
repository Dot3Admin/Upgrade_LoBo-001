import { GoogleGenerativeAI } from '@google/generative-ai';
import { db } from '../db';
import { newsResolutions, newsOdds, bets, ghostUsers } from '@shared/schema';
import { eq, and, lte, isNull, sql, desc } from 'drizzle-orm';
import { logSearchUsage, logGeminiUsage } from '../utils/tokenLogger';

const GOOGLE_CUSTOM_SEARCH_API_KEY = process.env.GOOGLE_CUSTOM_SEARCH_API_KEY;
const GOOGLE_CUSTOM_SEARCH_CX = process.env.GOOGLE_CUSTOM_SEARCH_CX;

interface SearchResult {
  title: string;
  snippet: string;
  link: string;
}

interface ResolutionResult {
  winner: 'A' | 'B' | 'DRAW' | 'VOID';
  confidence: number;
  reasoning: string;
  searchResults: SearchResult[];
}

export class BetResolutionService {
  private genAI: GoogleGenerativeAI;
  private model: any;

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is required for BetResolutionService');
    }
    this.genAI = new GoogleGenerativeAI(apiKey);
    this.model = this.genAI.getGenerativeModel({
      model: 'gemini-2.0-flash-lite',
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 500,
        responseMimeType: 'application/json',
      }
    });
  }

  async searchForEvidence(query: string, maxResults: number = 5): Promise<SearchResult[]> {
    // 🚫 DISABLED: Google Custom Search API calls disabled to eliminate costs
    console.log('[🚫 SEARCH DISABLED] searchForEvidence disabled - returning empty results');
    return [];
    if (!GOOGLE_CUSTOM_SEARCH_API_KEY || !GOOGLE_CUSTOM_SEARCH_CX) {
      console.warn('[BetResolution] No Google Custom Search credentials, skipping search');
      return [];
    }

    try {
      const url = new URL('https://www.googleapis.com/customsearch/v1');
      url.searchParams.set('key', GOOGLE_CUSTOM_SEARCH_API_KEY);
      url.searchParams.set('cx', GOOGLE_CUSTOM_SEARCH_CX);
      url.searchParams.set('q', query);
      url.searchParams.set('num', String(maxResults));
      url.searchParams.set('dateRestrict', 'd7');

      const response = await fetch(url.toString());
      if (!response.ok) {
        console.error('[BetResolution] Search API error:', response.status);
        return [];
      }

      const data = await response.json();
      const items = data.items || [];

      // 비용 로깅
      logSearchUsage({
        feature: 'bet-resolution',
        searchQuery: query,
        resultCount: items.length,
      }).catch(() => {});

      return items.map((item: any) => ({
        title: item.title || '',
        snippet: item.snippet || '',
        link: item.link || ''
      }));
    } catch (error) {
      console.error('[BetResolution] Search error:', error);
      return [];
    }
  }

  async judgeOutcome(
    newsTitle: string,
    bettingType: string,
    voteOptionA: string,
    voteOptionB: string,
    resolutionQuery: string,
    searchResults: SearchResult[]
  ): Promise<ResolutionResult> {
    const searchContext = searchResults.length > 0
      ? searchResults.map((r, i) => `[${i + 1}] ${r.title}\n${r.snippet}`).join('\n\n')
      : 'No search results available. Use your knowledge to make the best judgment.';

    const prompt = `You are a fair and objective judge for a prediction market.
Given the news context and search results, determine the outcome of this bet.

**News Title:** ${newsTitle}
**Betting Type:** ${bettingType}
**Option A:** ${voteOptionA}
**Option B:** ${voteOptionB}
**Resolution Query:** ${resolutionQuery}

**Recent Search Results:**
${searchContext}

**Your Task:**
Analyze the evidence and determine which side won:
- "A": Option A is correct/happened
- "B": Option B is correct/happened
- "DRAW": Both sides are partially correct or outcome is unclear
- "VOID": Cannot be determined / Event was cancelled / Invalid bet

**Output JSON:**
{
  "winner": "A" | "B" | "DRAW" | "VOID",
  "confidence": 0.0-1.0,
  "reasoning": "Brief explanation in Korean (50 chars max)"
}

Be objective. If evidence is insufficient, choose "VOID".`;

    try {
      const requestStartTime = Date.now();
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text().trim();
      
      // V404: Bet Resolution 로깅
      await logGeminiUsage({
        model: 'gemini-2.0-flash-lite',
        promptTokens: Math.ceil(prompt.length / 4),
        completionTokens: Math.ceil(text.length / 4),
        feature: 'bet-resolution',
        requestStartTime,
      }).catch(err => console.error('[V404] Bet resolution logging failed:', err));
      console.log(`[V404] bet-resolution 로깅 완료`);
      
      const parsed = JSON.parse(text);

      const validWinners = ['A', 'B', 'DRAW', 'VOID'];
      const winner = validWinners.includes(parsed.winner) ? parsed.winner : 'VOID';
      const confidence = Math.min(1, Math.max(0, parsed.confidence || 0));
      const reasoning = parsed.reasoning || '판정 근거 없음';

      return {
        winner,
        confidence,
        reasoning,
        searchResults
      };
    } catch (error) {
      console.error('[BetResolution] AI judgment error:', error);
      return {
        winner: 'VOID',
        confidence: 0,
        reasoning: 'AI 판정 오류 발생',
        searchResults
      };
    }
  }

  async settleNews(newsId: string, winner: 'A' | 'B' | 'DRAW' | 'VOID'): Promise<{
    success: boolean;
    totalBets: number;
    winnersCount: number;
    losersCount: number;
    totalPayouts: number;
  }> {
    const existingOdds = await db.select().from(newsOdds).where(eq(newsOdds.newsId, newsId)).limit(1);
    if (existingOdds.length > 0 && existingOdds[0].winner) {
      console.log(`[BetResolution] News ${newsId} already settled with winner: ${existingOdds[0].winner}`);
      return { success: false, totalBets: 0, winnersCount: 0, losersCount: 0, totalPayouts: 0 };
    }

    if (winner === 'VOID') {
      await db.transaction(async (tx) => {
        const pendingBets = await tx.select().from(bets)
          .where(and(eq(bets.newsId, newsId), eq(bets.status, 'PENDING')));

        for (const bet of pendingBets) {
          await tx.update(bets)
            .set({
              status: 'CANCELLED' as any,
              settledAt: new Date(),
              payout: bet.amount
            })
            .where(eq(bets.id, bet.id));

          await tx.update(ghostUsers)
            .set({
              points: sql`${ghostUsers.points} + ${bet.amount}`,
              updatedAt: new Date()
            })
            .where(eq(ghostUsers.id, bet.userId));
        }

        if (existingOdds.length > 0) {
          await tx.update(newsOdds)
            .set({
              winner: 'VOID',
              settledAt: new Date(),
              updatedAt: new Date()
            })
            .where(eq(newsOdds.newsId, newsId));
        }
      });

      console.log(`[BetResolution] News ${newsId} voided and refunded`);
      return { success: true, totalBets: 0, winnersCount: 0, losersCount: 0, totalPayouts: 0 };
    }

    const pendingBets = await db.select()
      .from(bets)
      .where(and(eq(bets.newsId, newsId), eq(bets.status, 'PENDING')));

    if (pendingBets.length === 0) {
      console.log(`[BetResolution] No pending bets for news ${newsId}`);
      return { success: true, totalBets: 0, winnersCount: 0, losersCount: 0, totalPayouts: 0 };
    }

    let totalPayouts = 0;
    let winnersCount = 0;
    let losersCount = 0;

    await db.transaction(async (tx) => {
      for (const bet of pendingBets) {
        const isWinner = winner === 'DRAW' ? true : bet.choice === winner;
        const payout = isWinner ? bet.potentialWin : 0;

        await tx.update(bets)
          .set({
            status: isWinner ? 'WON' : 'LOST',
            settledAt: new Date(),
            payout: isWinner ? payout : 0
          })
          .where(eq(bets.id, bet.id));

        if (isWinner) {
          await tx.update(ghostUsers)
            .set({
              points: sql`${ghostUsers.points} + ${payout}`,
              totalWins: sql`${ghostUsers.totalWins} + 1`,
              highestPoints: sql`GREATEST(${ghostUsers.highestPoints}, ${ghostUsers.points} + ${payout})`,
              updatedAt: new Date()
            })
            .where(eq(ghostUsers.id, bet.userId));

          totalPayouts += payout;
          winnersCount++;
        } else {
          await tx.update(ghostUsers)
            .set({
              totalLosses: sql`${ghostUsers.totalLosses} + 1`,
              updatedAt: new Date()
            })
            .where(eq(ghostUsers.id, bet.userId));

          losersCount++;
        }
      }

      if (existingOdds.length > 0) {
        await tx.update(newsOdds)
          .set({
            winner,
            settledAt: new Date(),
            updatedAt: new Date()
          })
          .where(eq(newsOdds.newsId, newsId));
      }
    });

    console.log(`[BetResolution] News ${newsId} settled: winner=${winner}, winners=${winnersCount}, losers=${losersCount}, payouts=${totalPayouts}`);
    return { success: true, totalBets: pendingBets.length, winnersCount, losersCount, totalPayouts };
  }

  async checkAndResolveExpiredBets(): Promise<{
    processed: number;
    settled: number;
    failed: number;
  }> {
    console.log('[BetResolution] Starting automatic resolution check...');

    const now = new Date();
    const expiredResolutions = await db.select()
      .from(newsResolutions)
      .where(and(
        lte(newsResolutions.resolutionDate, now),
        isNull(newsResolutions.winningChoice)
      ))
      .limit(10);

    console.log(`[BetResolution] Found ${expiredResolutions.length} expired bets to resolve`);

    let processed = 0;
    let settled = 0;
    let failed = 0;

    for (const resolution of expiredResolutions) {
      processed++;
      
      try {
        const searchQuery = resolution.resolutionQuery || resolution.newsTitle || '';
        const searchResults = await this.searchForEvidence(searchQuery);

        const judgment = await this.judgeOutcome(
          resolution.newsTitle || '',
          resolution.bettingType,
          resolution.voteOptionA,
          resolution.voteOptionB,
          searchQuery,
          searchResults
        );

        console.log(`[BetResolution] Judgment for ${resolution.newsId}: ${judgment.winner} (confidence: ${judgment.confidence})`);

        if (judgment.confidence < 0.6 && judgment.winner !== 'VOID') {
          console.log(`[BetResolution] Low confidence, marking as VOID: ${resolution.newsId}`);
          judgment.winner = 'VOID';
        }

        await db.update(newsResolutions)
          .set({
            winningChoice: judgment.winner,
            resolvedAt: new Date(),
            resolvedBy: 'AI'
          })
          .where(eq(newsResolutions.newsId, resolution.newsId));

        const settleResult = await this.settleNews(resolution.newsId, judgment.winner);
        if (settleResult.success) {
          settled++;
          console.log(`[BetResolution] Successfully settled ${resolution.newsId}: ${settleResult.winnersCount} winners, ${settleResult.losersCount} losers`);
        }

      } catch (error) {
        failed++;
        console.error(`[BetResolution] Failed to resolve ${resolution.newsId}:`, error);
      }
    }

    console.log(`[BetResolution] Resolution complete: processed=${processed}, settled=${settled}, failed=${failed}`);
    return { processed, settled, failed };
  }

  async saveNewsResolution(
    newsId: string,
    newsTitle: string,
    bettingType: string,
    voteOptionA: string,
    voteOptionB: string,
    resolutionQuery: string,
    resolutionDate: Date
  ): Promise<boolean> {
    try {
      const existing = await db.select()
        .from(newsResolutions)
        .where(eq(newsResolutions.newsId, newsId))
        .limit(1);

      if (existing.length > 0) {
        console.log(`[BetResolution] Resolution already exists for ${newsId}`);
        return false;
      }

      await db.insert(newsResolutions).values({
        newsId,
        newsTitle,
        bettingType,
        voteOptionA,
        voteOptionB,
        resolutionQuery,
        resolutionDate,
      });

      console.log(`[BetResolution] Saved resolution for ${newsId}, will resolve on ${resolutionDate.toISOString()}`);
      return true;
    } catch (error) {
      console.error(`[BetResolution] Failed to save resolution for ${newsId}:`, error);
      return false;
    }
  }
}

export const betResolutionService = new BetResolutionService();
