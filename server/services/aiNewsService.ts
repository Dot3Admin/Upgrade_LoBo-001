import Parser from 'rss-parser';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { db } from '../db';
import { verdictConflicts, InsertVerdictConflict, VerdictTitleType } from '@shared/schema';
import { eq } from 'drizzle-orm';

const parser = new Parser();

interface GeminiDynamicResponse {
  title_type: 'conflict' | 'insight';
  title: string;
  side_a?: string;
  side_b?: string;
  insight_context?: string;
  summary: string;
}

const GOOGLE_NEWS_RSS_FEEDS = {
  tech: 'https://news.google.com/rss/search?q=' + encodeURIComponent('기술 OR IT OR AI') + '&hl=ko&gl=KR&ceid=KR:ko',
  business: 'https://news.google.com/rss/search?q=' + encodeURIComponent('경제 OR 금융 OR 주식') + '&hl=ko&gl=KR&ceid=KR:ko',
  society: 'https://news.google.com/rss/search?q=' + encodeURIComponent('사회 OR 정치 OR 이슈') + '&hl=ko&gl=KR&ceid=KR:ko',
};

export class AiNewsService {
  private genAI: GoogleGenerativeAI;
  private model: any;
  private fallbackModel: any;

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is required');
    }
    this.genAI = new GoogleGenerativeAI(apiKey);
    
    // Primary model
    this.model = this.genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-lite',
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 500,
        responseMimeType: 'application/json',
      }
    });
    
    // Fallback model for 429 errors
    this.fallbackModel = this.genAI.getGenerativeModel({ 
      model: 'gemini-1.5-flash',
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

  async transformToConflict(title: string, description: string, retries: number = 3): Promise<GeminiDynamicResponse | null> {
    const systemPrompt = `You are an editor for the Korean debate platform "VERDICT".
First, classify the news type, then create an engaging Korean title.

**Classification Rules:**
- "conflict": News with clear opposing sides, debates, controversies (정치 대립, 찬반 논쟁, 갈등)
- "insight": Trends, events, analysis, updates without clear binary opposition (트렌드, 분석, 속보, 정책 발표)

**Output JSON based on type:**

For "conflict" type:
{
  "title_type": "conflict",
  "title": "주제: A vs B?",
  "side_a": "측A (3단어 이내)",
  "side_b": "측B (3단어 이내)",
  "summary": "논쟁 요약 2문장"
}

For "insight" type:
{
  "title_type": "insight",
  "title": "왜 X가 일어나는가?" or "X의 영향은?" or "X, 어떻게 될까?",
  "insight_context": "배경 맥락 설명 1-2문장",
  "summary": "핵심 포인트 요약 2문장"
}

**Examples:**

Conflict example (정치 대립):
{
  "title_type": "conflict",
  "title": "탄핵 정국: 조기 퇴진 vs 임기 유지?",
  "side_a": "야권",
  "side_b": "여권",
  "summary": "야당이 대통령 탄핵을 추진하며 조기 퇴진을 요구. 여당은 임기 유지를 주장하며 맞서고 있다."
}

Insight example (트렌드):
{
  "title_type": "insight",
  "title": "수도권 폭설, 왜 이렇게 많이 내렸나?",
  "insight_context": "기록적 한파와 함께 수도권에 대설 특보가 발효됐다.",
  "summary": "50년 만의 폭설로 교통이 마비됐다. 기상청은 추가 적설을 예보했다."
}

**Rules:**
- Write ALL content in Korean
- Title must be engaging and concise
- Do not force conflict where none exists
- Output ONLY valid JSON`;

    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        const result = await this.model.generateContent([
          { text: systemPrompt },
          { text: `뉴스 헤드라인: ${title}\n설명: ${description || '설명 없음'}` }
        ]);
        
        let response = result.response.text().trim();
        console.log(`[AiNewsService] Raw Gemini response: ${response.substring(0, 300)}...`);
        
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

        const parsed = JSON.parse(jsonMatch[0]);
        
        if (!parsed.title || !parsed.title_type) {
          console.error('[AiNewsService] Missing required fields:', parsed);
          return null;
        }

        // Validate and normalize response based on title_type
        const titleType = parsed.title_type === 'insight' ? 'insight' : 'conflict';
        
        const result_obj: GeminiDynamicResponse = {
          title_type: titleType,
          title: parsed.title,
          summary: parsed.summary || ''
        };

        if (titleType === 'conflict') {
          result_obj.side_a = parsed.side_a || '찬성측';
          result_obj.side_b = parsed.side_b || '반대측';
        } else {
          result_obj.insight_context = parsed.insight_context || '';
        }

        console.log(`[AiNewsService] Parsed ${titleType} type: ${result_obj.title}`);
        return result_obj;
      } catch (error: any) {
        if (error?.status === 429) {
          // Try fallback model on rate limit
          console.log(`[AiNewsService] Rate limited on primary, trying fallback model...`);
          try {
            const fallbackResult = await this.fallbackModel.generateContent([
              { text: systemPrompt },
              { text: `뉴스 헤드라인: ${title}\n설명: ${description || '설명 없음'}` }
            ]);
            
            let response = fallbackResult.response.text().trim();
            response = response.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            
            if (jsonMatch) {
              const parsed = JSON.parse(jsonMatch[0]);
              if (parsed.title && parsed.title_type) {
                const titleType = parsed.title_type === 'insight' ? 'insight' : 'conflict';
                console.log(`[AiNewsService] Fallback success: ${parsed.title}`);
                return {
                  title_type: titleType,
                  title: parsed.title,
                  side_a: titleType === 'conflict' ? (parsed.side_a || '찬성측') : undefined,
                  side_b: titleType === 'conflict' ? (parsed.side_b || '반대측') : undefined,
                  insight_context: titleType === 'insight' ? (parsed.insight_context || '') : undefined,
                  summary: parsed.summary || ''
                };
              }
            }
          } catch (fallbackError: any) {
            console.error('[AiNewsService] Fallback model also failed:', fallbackError?.message || fallbackError);
          }
          
          if (attempt < retries - 1) {
            const waitTime = Math.pow(2, attempt + 1) * 1000;
            console.log(`[AiNewsService] Retrying in ${waitTime}ms... (attempt ${attempt + 1}/${retries})`);
            await this.delay(waitTime);
            continue;
          }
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
          titleType: conflict.title_type,
          conflictTitle: conflict.title,
          sideA: conflict.title_type === 'conflict' ? conflict.side_a : null,
          sideB: conflict.title_type === 'conflict' ? conflict.side_b : null,
          insightContext: conflict.title_type === 'insight' ? conflict.insight_context : null,
          summary: conflict.summary,
          sourceUrl: item.link,
          category: category,
        };

        await db.insert(verdictConflicts).values(insertData);
        processed++;
        console.log(`[AiNewsService] Inserted [${conflict.title_type}]: ${conflict.title}`);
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
