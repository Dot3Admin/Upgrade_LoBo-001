import Parser from 'rss-parser';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { db } from '../db';
import { verdictConflicts, InsertVerdictConflict, VerdictTitleType, BETTING_TYPES, BettingType } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { logRssUsage, logGeminiUsage } from '../utils/tokenLogger';

const parser = new Parser();

// Use BETTING_TYPES from schema
const VALID_BETTING_TYPES: readonly BettingType[] = BETTING_TYPES;

interface GeminiDynamicResponse {
  title_type: 'conflict' | 'insight';
  title: string;
  side_a?: string;
  side_b?: string;
  briefing_a?: string;
  briefing_b?: string;
  insight_context?: string;
  summary: string;
  // Betting market fields
  controversyScore: number; // 0-10
  bettingType: BettingType;
  voteOptions?: string[]; // 2-6 options
  resolutionCriteria?: string; // How to verify outcome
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
    const systemPrompt = `You are an editor for the Korean debate platform "VERDICT" with a Prediction Market feature.
Classify news type, create engaging Korean title, AND determine betting eligibility.

**STEP 1: Content Classification**
- "conflict": News with clear opposing sides, debates, controversies (정치 대립, 찬반 논쟁, 갈등)
- "insight": Trends, events, analysis, updates without clear binary opposition (트렌드, 분석, 속보, 정책 발표)

**STEP 2: Betting Market Classification**
Assign controversyScore (0-10) and bettingType based on:

controversyScore criteria:
- 0-3: Non-controversial (weather, routine announcements)
- 4-5: Mildly debatable (policy details, predictions)
- 6-7: Moderately controversial (political decisions, market forecasts)
- 8-10: Highly controversial (major conflicts, elections, scandals)

bettingType (ONLY if controversyScore >= 6 AND outcome is objectively verifiable):
- "TRUTH": Fact verification possible (진실 vs 거짓, 사실 vs 루머)
- "MARKET": Price/index predictions (가격 상승 vs 하락, 지수 예측)
- "VERSUS": Head-to-head competition (A승 vs B승, 팀/후보 대결)
- "TIMELINE": Time-based prediction (언제 X가 발생할까?)
- "OVER_UNDER": Numeric threshold (X 이상 vs 이하)
- "OUTCOME": Multiple possible outcomes (A/B/C/D 중 어느 것?)
- "NONE": Not bettable (controversyScore < 6 OR no verifiable outcome)

**Output JSON format:**
{
  "title_type": "conflict" | "insight",
  "title": "한국어 제목",
  "side_a": "측A 이름 (conflict만)",
  "side_b": "측B 이름 (conflict만)",
  "briefing_a": "측A가 이길 수 있는 논리적 근거 1-2문장 (conflict만)",
  "briefing_b": "측B가 이길 수 있는 논리적 근거 1-2문장 (conflict만)",
  "insight_context": "맥락 (insight만)",
  "summary": "요약 2문장",
  "controversyScore": 0-10,
  "bettingType": "TRUTH|MARKET|VERSUS|TIMELINE|OVER_UNDER|OUTCOME|NONE",
  "voteOptions": ["옵션1", "옵션2", ...] (bettingType != NONE인 경우 2-6개),
  "resolutionCriteria": "검증 기준 설명 (bettingType != NONE인 경우)"
}

**IMPORTANT for briefing_a/briefing_b:**
- Do NOT simply repeat the side name (Bad: "China" → Good: "Public outrage is forcing strict government action")
- Generate PERSUASIVE ARGUMENTS explaining WHY that side might win
- Include concrete facts, trends, or logic

**Examples:**

High controversy + Bettable (VERSUS):
{
  "title_type": "conflict",
  "title": "탄핵 표결: 가결될까 부결될까?",
  "side_a": "탄핵 찬성파",
  "side_b": "탄핵 반대파",
  "briefing_a": "여론조사에서 70% 이상이 탄핵을 지지하고 있으며, 야당 의원들의 결집력이 사상 최고 수준이다.",
  "briefing_b": "여당 내부 결속이 굳건하고, 일부 야당 의원들도 탄핵에 소극적인 모습을 보이고 있다.",
  "summary": "야당이 대통령 탄핵안을 발의. 국회 표결이 임박했다.",
  "controversyScore": 9,
  "bettingType": "VERSUS",
  "voteOptions": ["가결", "부결"],
  "resolutionCriteria": "국회 표결 공식 결과 발표 후 검증"
}

Market prediction (MARKET):
{
  "title_type": "insight",
  "title": "비트코인, 연말까지 10만 달러 돌파할까?",
  "insight_context": "암호화폐 시장이 강세를 보이고 있다.",
  "summary": "비트코인이 급등세. 전문가들은 10만 달러 돌파 가능성을 점친다.",
  "controversyScore": 7,
  "bettingType": "OVER_UNDER",
  "voteOptions": ["10만 달러 이상", "10만 달러 미만"],
  "resolutionCriteria": "2024년 12월 31일 UTC 23:59 기준 코인마켓캡 BTC 가격"
}

Low controversy (NONE):
{
  "title_type": "insight",
  "title": "수도권 폭설, 왜 이렇게 많이 내렸나?",
  "insight_context": "기록적 한파와 함께 수도권에 대설 특보가 발효됐다.",
  "summary": "50년 만의 폭설로 교통이 마비됐다.",
  "controversyScore": 2,
  "bettingType": "NONE"
}

**Rules:**
- Write ALL content in Korean
- controversyScore must be honest (don't inflate)
- bettingType MUST be "NONE" if: controversyScore < 6 OR outcome cannot be objectively verified
- voteOptions and resolutionCriteria required ONLY when bettingType != "NONE"
- Output ONLY valid JSON`;

    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        const userPrompt = `뉴스 헤드라인: ${title}\n설명: ${description || '설명 없음'}`;
        const totalPromptLength = systemPrompt.length + userPrompt.length;
        const requestStartTime = Date.now();
        
        const result = await this.model.generateContent([
          { text: systemPrompt },
          { text: userPrompt }
        ]);
        
        let response = result.response.text().trim();
        
        // V404: AI News Conflict 로깅
        await logGeminiUsage({
          model: 'gemini-2.0-flash-lite',
          promptTokens: Math.ceil(totalPromptLength / 4),
          completionTokens: Math.ceil(response.length / 4),
          feature: 'ai-news-conflict',
          requestStartTime,
        }).catch(err => console.error('[V404] AI news conflict logging failed:', err));
        console.log(`[V404] ai-news-conflict 로깅 완료`);
        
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
        
        // Normalize betting fields with defensive validation
        const controversyScore = Math.min(10, Math.max(0, parsed.controversyScore || 0));
        let bettingType: BettingType = VALID_BETTING_TYPES.includes(parsed.bettingType) ? parsed.bettingType : 'NONE';
        
        // Validate voteOptions array (must be 2-6 non-empty trimmed string items)
        const voteOptions = Array.isArray(parsed.voteOptions) 
          ? parsed.voteOptions
              .map((v: any) => typeof v === 'string' ? v.trim() : '')
              .filter((v: string) => v.length > 0)
          : [];
        const hasValidVoteOptions = voteOptions.length >= 2 && voteOptions.length <= 6;
        const resolutionCriteria = typeof parsed.resolutionCriteria === 'string' ? parsed.resolutionCriteria.trim() : '';
        const hasResolutionCriteria = resolutionCriteria.length > 0;
        
        // Enforce betting eligibility rules:
        // 1. controversyScore must be >= 6
        // 2. Must have valid voteOptions (2-6 items)
        // 3. Must have resolutionCriteria
        if (controversyScore < 6 || !hasValidVoteOptions || !hasResolutionCriteria) {
          if (bettingType !== 'NONE') {
            console.log(`[AiNewsService] Downgrading bettingType to NONE: score=${controversyScore}, validOptions=${hasValidVoteOptions}, hasCriteria=${hasResolutionCriteria}`);
          }
          bettingType = 'NONE';
        }
        
        const result_obj: GeminiDynamicResponse = {
          title_type: titleType,
          title: parsed.title,
          summary: parsed.summary || '',
          controversyScore,
          bettingType,
          voteOptions: bettingType !== 'NONE' ? voteOptions : undefined,
          resolutionCriteria: bettingType !== 'NONE' ? resolutionCriteria : undefined,
        };

        if (titleType === 'conflict') {
          result_obj.side_a = parsed.side_a || '찬성측';
          result_obj.side_b = parsed.side_b || '반대측';
        } else {
          result_obj.insight_context = parsed.insight_context || '';
        }

        console.log(`[AiNewsService] Parsed ${titleType} | Betting: ${bettingType} (score: ${controversyScore}): ${result_obj.title}`);
        return result_obj;
      } catch (error: any) {
        if (error?.status === 429) {
          // Try fallback model on rate limit
          console.log(`[AiNewsService] Rate limited on primary, trying fallback model...`);
          try {
            const fallbackUserPrompt = `뉴스 헤드라인: ${title}\n설명: ${description || '설명 없음'}`;
            const fallbackTotalPromptLength = systemPrompt.length + fallbackUserPrompt.length;
            const fallbackStartTime = Date.now();
            
            const fallbackResult = await this.fallbackModel.generateContent([
              { text: systemPrompt },
              { text: fallbackUserPrompt }
            ]);
            
            let response = fallbackResult.response.text().trim();
            
            // V404: AI News Conflict Fallback 로깅
            await logGeminiUsage({
              model: 'gemini-1.5-flash',
              promptTokens: Math.ceil(fallbackTotalPromptLength / 4),
              completionTokens: Math.ceil(response.length / 4),
              feature: 'ai-news-conflict-fallback',
              requestStartTime: fallbackStartTime,
            }).catch(err => console.error('[V404] AI news conflict fallback logging failed:', err));
            console.log(`[V404] ai-news-conflict-fallback 로깅 완료`);
            response = response.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            
            if (jsonMatch) {
              const parsed = JSON.parse(jsonMatch[0]);
              if (parsed.title && parsed.title_type) {
                const titleType = parsed.title_type === 'insight' ? 'insight' : 'conflict';
                const fallbackScore = Math.min(10, Math.max(0, parsed.controversyScore || 0));
                let fallbackBettingType: BettingType = VALID_BETTING_TYPES.includes(parsed.bettingType) ? parsed.bettingType : 'NONE';
                
                // Validate voteOptions and resolutionCriteria for fallback (with trimming)
                const fbVoteOptions = Array.isArray(parsed.voteOptions)
                  ? parsed.voteOptions
                      .map((v: any) => typeof v === 'string' ? v.trim() : '')
                      .filter((v: string) => v.length > 0)
                  : [];
                const fbHasValidOptions = fbVoteOptions.length >= 2 && fbVoteOptions.length <= 6;
                const fbResolutionCriteria = typeof parsed.resolutionCriteria === 'string' ? parsed.resolutionCriteria.trim() : '';
                const fbHasCriteria = fbResolutionCriteria.length > 0;
                
                if (fallbackScore < 6 || !fbHasValidOptions || !fbHasCriteria) {
                  fallbackBettingType = 'NONE';
                }
                
                console.log(`[AiNewsService] Fallback success: ${parsed.title} | Betting: ${fallbackBettingType}`);
                return {
                  title_type: titleType,
                  title: parsed.title,
                  side_a: titleType === 'conflict' ? (parsed.side_a || '찬성측') : undefined,
                  side_b: titleType === 'conflict' ? (parsed.side_b || '반대측') : undefined,
                  insight_context: titleType === 'insight' ? (parsed.insight_context || '') : undefined,
                  summary: parsed.summary || '',
                  controversyScore: fallbackScore,
                  bettingType: fallbackBettingType,
                  voteOptions: fallbackBettingType !== 'NONE' ? fbVoteOptions : undefined,
                  resolutionCriteria: fallbackBettingType !== 'NONE' ? fbResolutionCriteria : undefined,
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
      
      // RSS 사용량 로깅 (무료지만 분석용)
      logRssUsage({
        feature: 'ai-news-ingestion',
        feedUrl: feedUrl,
        articleCount: feed.items?.length || 0,
      }).catch(() => {});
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
          briefingA: conflict.title_type === 'conflict' ? conflict.briefing_a : null,
          briefingB: conflict.title_type === 'conflict' ? conflict.briefing_b : null,
          insightContext: conflict.title_type === 'insight' ? conflict.insight_context : null,
          summary: conflict.summary,
          sourceUrl: item.link,
          category: category,
          // Betting market fields
          controversyScore: conflict.controversyScore,
          bettingType: conflict.bettingType,
          voteOptions: conflict.voteOptions || null,
          resolutionCriteria: conflict.resolutionCriteria || null,
        };

        await db.insert(verdictConflicts).values(insertData);
        processed++;
        console.log(`[AiNewsService] Inserted [${conflict.title_type}] Betting: ${conflict.bettingType}: ${conflict.title}`);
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
