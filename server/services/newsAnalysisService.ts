import { GoogleGenerativeAI } from '@google/generative-ai';
import { logGeminiUsage } from '../utils/tokenLogger';

type AnalysisType = 'risk' | 'history' | 'sentiment';

interface NewsAnalysisResult {
  type: AnalysisType;
  content: string;
}

export class NewsAnalysisService {
  private genAI: GoogleGenerativeAI | null = null;
  private model: any = null;

  private getModel() {
    if (!this.model) {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return null;
      }
      this.genAI = new GoogleGenerativeAI(apiKey);
      this.model = this.genAI.getGenerativeModel({ 
        model: 'gemini-2.0-flash-lite',
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 300,
          responseMimeType: 'application/json',
        }
      });
    }
    return this.model;
  }

  async analyzeNews(newsTitle: string, cleanTitle: string, analysisType: AnalysisType, languageCode: string = 'ko'): Promise<NewsAnalysisResult> {
    const title = cleanTitle || newsTitle;
    const model = this.getModel();
    
    if (!model) {
      return {
        type: analysisType,
        content: this.getFallbackContent(analysisType, languageCode)
      };
    }
    
    const languageInstruction = languageCode === 'ko' 
      ? '한국어로 답변하세요.'
      : languageCode === 'ja' 
        ? '日本語で回答してください。'
        : languageCode === 'zh'
          ? '请用中文回答。'
          : 'Respond in English.';

    const prompts: Record<AnalysisType, string> = {
      risk: `${languageInstruction}

뉴스: "${title}"

당신은 금융/정치 리스크 애널리스트입니다.
이 뉴스가 시장이나 사회에 미칠 잠재적 충격과 예상치 못한 변수를 분석하세요.

JSON 형식으로 출력:
{
  "content": "2문장으로 리스크 분석 결과 작성. 예: '러시아의 에너지 보복 가능성이 높아지며 유럽 천연가스 가격 급등 우려. 우크라이나 전선 확대 시 글로벌 공급망 추가 혼란 예상.'"
}`,

      history: `${languageInstruction}

뉴스: "${title}"

당신은 역사 전문가입니다.
이 뉴스와 유사한 과거 역사적 사건 1개를 찾아 그 결말을 알려주세요.

JSON 형식으로 출력:
{
  "content": "2문장으로 역사적 맥락 분석. 예: '2012년 이란 핵 협상 동결 자산 사례와 유사한 패턴. 당시 협상 타결까지 3년 소요, 중간에 원유가 40% 급등했던 전례.'"
}`,

      sentiment: `${languageInstruction}

뉴스: "${title}"

당신은 여론 분석 전문가입니다.
이 뉴스에 대한 대중 감정 비율을 예측하세요 (분노, 지지, 우려, 무관심 등).

JSON 형식으로 출력:
{
  "content": "2문장으로 여론 분석 결과 작성. 예: '서방 지지 60%, 확전 우려 25%, 무관심 15% 예상. SNS에서는 경제 제재 강화를 요구하는 목소리가 우세.'"
}`
    };

    const prompt = prompts[analysisType];
    
    try {
      const requestStartTime = Date.now();
      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();
      
      // V404: News Analysis 로깅
      await logGeminiUsage({
        model: 'gemini-2.0-flash-lite',
        promptTokens: Math.ceil(prompt.length / 4),
        completionTokens: Math.ceil(text.length / 4),
        feature: 'news-analysis',
        requestStartTime,
      }).catch(err => console.error('[V404] News analysis logging failed:', err));
      console.log(`[V404] news-analysis 로깅 완료`);
      
      const parsed = JSON.parse(text);
      
      return {
        type: analysisType,
        content: parsed.content || 'Analysis unavailable'
      };
    } catch (error: any) {
      console.error(`[NewsAnalysis] Error analyzing ${analysisType}:`, error.message);
      
      return {
        type: analysisType,
        content: this.getFallbackContent(analysisType, languageCode)
      };
    }
  }
  
  private getFallbackContent(analysisType: AnalysisType, languageCode: string): string {
    const fallbackContent: Record<AnalysisType, Record<string, string>> = {
      risk: {
        ko: '현재 분석을 생성할 수 없습니다. 잠시 후 다시 시도해주세요.',
        en: 'Unable to generate analysis. Please try again later.',
        ja: '現在分析を生成できません。後でもう一度お試しください。',
        zh: '当前无法生成分析。请稍后重试.'
      },
      history: {
        ko: '역사적 맥락 분석을 불러올 수 없습니다.',
        en: 'Unable to load historical context analysis.',
        ja: '歴史的背景分析を読み込めません。',
        zh: '无法加载历史背景分析。'
      },
      sentiment: {
        ko: '여론 분석을 불러올 수 없습니다.',
        en: 'Unable to load sentiment analysis.',
        ja: '感情分析を読み込めません。',
        zh: '无法加载情绪分析。'
      }
    };
    
    return fallbackContent[analysisType][languageCode] || fallbackContent[analysisType]['en'];
  }
}

export const newsAnalysisService = new NewsAnalysisService();
