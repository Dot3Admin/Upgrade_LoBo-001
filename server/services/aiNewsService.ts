import Parser from 'rss-parser';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { db } from '../db';
import { verdictConflicts, InsertVerdictConflict } from '@shared/schema';
import { eq } from 'drizzle-orm';

const parser = new Parser();

interface GeminiConflictResponse {
  conflict_title: string;
  side_a: string;
  side_b: string;
  summary: string;
}

const GOOGLE_NEWS_RSS_FEEDS = {
  tech: 'https://news.google.com/rss/topics/CAAqJggKIiBDQkFTRWdvSUwyMHZNRGRqTVhZU0FtdHZHZ0pMVWlnQVAB?hl=ko&gl=KR&ceid=KR:ko',
  business: 'https://news.google.com/rss/topics/CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx6TVdZU0FtdHZHZ0pMVWlnQVAB?hl=ko&gl=KR&ceid=KR:ko',
  society: 'https://news.google.com/rss/topics/CAAqIQgKIhtDQkFTRGdvSUwyMHZNRFZ4WldjU0FtdHZLQUFQAQ?hl=ko&gl=KR&ceid=KR:ko',
};

export class AiNewsService {
  private genAI: GoogleGenerativeAI;
  private model: any;

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is required');
    }
    this.genAI = new GoogleGenerativeAI(apiKey);
    this.model = this.genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-lite',
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 500,
        responseMimeType: 'application/json',
      }
    });
  }

  async checkDuplicate(sourceUrl: string): Promise<boolean> {
    const existing = await db
      .select()
      .from(verdictConflicts)
      .where(eq(verdictConflicts.sourceUrl, sourceUrl))
      .limit(1);
    return existing.length > 0;
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async transformToConflict(title: string, description: string, retries: number = 3): Promise<GeminiConflictResponse | null> {
    const systemPrompt = `You are an editor for a Cyberpunk debate platform called "VERDICT".
Analyze the news headline and create a compelling debate topic.

Output JSON only with this exact structure:
{
  "conflict_title": "Subject: Side A vs Side B?",
  "side_a": "Label A (max 3 words)",
  "side_b": "Label B (max 3 words)",
  "summary": "2 sentence summary of the debate topic"
}

Example output:
{
  "conflict_title": "EV Subsidy Cut: Fiscal Responsibility vs Green Retreat?",
  "side_a": "Fiscal Hawks",
  "side_b": "Green Advocates",
  "summary": "Government considers cutting EV subsidies to balance budget. Environmental groups warn this could slow the green transition."
}

Rules:
- conflict_title must be provocative and engaging
- Both sides should be framed neutrally (no bias)
- Summary must be factual and concise
- Output ONLY valid JSON, no markdown or explanation`;

    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        const result = await this.model.generateContent([
          { text: systemPrompt },
          { text: `News headline: ${title}\nDescription: ${description || 'No description available'}` }
        ]);
        
        let response = result.response.text().trim();
        console.log(`[AiNewsService] Raw Gemini response: ${response.substring(0, 200)}...`);
        
        // Remove markdown fencing if present
        response = response.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
        
        // Try to extract JSON object
        const jsonMatch = response.match(/\{[\s\S]*\}/);
        
        if (!jsonMatch) {
          console.error('[AiNewsService] No JSON found in response:', response);
          if (attempt < retries - 1) {
            await this.delay(1000);
            continue;
          }
          return null;
        }

        const parsed = JSON.parse(jsonMatch[0]) as GeminiConflictResponse;
        
        if (!parsed.conflict_title) {
          console.error('[AiNewsService] Missing conflict_title:', parsed);
          return null;
        }

        // Set defaults for optional fields
        return {
          conflict_title: parsed.conflict_title,
          side_a: parsed.side_a || 'Side A',
          side_b: parsed.side_b || 'Side B',
          summary: parsed.summary || ''
        };
      } catch (error: any) {
        if (error?.status === 429 && attempt < retries - 1) {
          const waitTime = Math.pow(2, attempt + 1) * 1000;
          console.log(`[AiNewsService] Rate limited, retrying in ${waitTime}ms... (attempt ${attempt + 1}/${retries})`);
          await this.delay(waitTime);
          continue;
        }
        console.error('[AiNewsService] Gemini processing error:', error);
        if (attempt < retries - 1) {
          await this.delay(2000);
          continue;
        }
        return null;
      }
    }
    return null;
  }

  async ingestFromRSS(category: keyof typeof GOOGLE_NEWS_RSS_FEEDS = 'tech', limit: number = 5): Promise<number> {
    console.log(`[AiNewsService] Starting ingestion for category: ${category}`);
    
    const feedUrl = GOOGLE_NEWS_RSS_FEEDS[category];
    let feed;
    
    try {
      feed = await parser.parseURL(feedUrl);
    } catch (error) {
      console.error('[AiNewsService] RSS fetch error:', error);
      return 0;
    }

    let processed = 0;
    const items = feed.items.slice(0, limit);

    for (const item of items) {
      if (!item.link) continue;

      const isDuplicate = await this.checkDuplicate(item.link);
      if (isDuplicate) {
        console.log(`[AiNewsService] Skipping duplicate: ${item.title?.substring(0, 50)}...`);
        continue;
      }

      // Add delay between items to prevent rate limiting
      await this.delay(1500);
      
      const conflict = await this.transformToConflict(
        item.title || 'Unknown Title',
        item.contentSnippet || item.content || ''
      );

      if (!conflict) {
        console.log(`[AiNewsService] Failed to transform: ${item.title?.substring(0, 50)}...`);
        continue;
      }

      try {
        const insertData: InsertVerdictConflict = {
          originalTitle: item.title || null,
          conflictTitle: conflict.conflict_title,
          sideA: conflict.side_a,
          sideB: conflict.side_b,
          summary: conflict.summary,
          sourceUrl: item.link,
          category: category,
        };

        await db.insert(verdictConflicts).values(insertData);
        processed++;
        console.log(`[AiNewsService] Inserted: ${conflict.conflict_title}`);
      } catch (dbError) {
        console.error('[AiNewsService] DB insert error:', dbError);
      }
    }

    console.log(`[AiNewsService] Ingestion complete. Processed ${processed} items.`);
    return processed;
  }

  async ingestAll(limitPerCategory: number = 3): Promise<{ total: number; byCategory: Record<string, number> }> {
    const results: Record<string, number> = {};
    let total = 0;

    for (const category of Object.keys(GOOGLE_NEWS_RSS_FEEDS) as (keyof typeof GOOGLE_NEWS_RSS_FEEDS)[]) {
      const count = await this.ingestFromRSS(category, limitPerCategory);
      results[category] = count;
      total += count;
    }

    return { total, byCategory: results };
  }

  async getLatestConflicts(limit: number = 10): Promise<typeof verdictConflicts.$inferSelect[]> {
    const conflicts = await db
      .select()
      .from(verdictConflicts)
      .orderBy(verdictConflicts.createdAt)
      .limit(limit);
    
    return conflicts.reverse();
  }
}

export const aiNewsService = new AiNewsService();
