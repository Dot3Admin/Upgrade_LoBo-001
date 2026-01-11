import { storage } from '../storage';
import type { InsertTokenUsage } from '@shared/schema';
import { markSessionAsCreator } from '../analyticsV2Service';

// GPT 모델별 비용 (USD per 1K tokens)
const MODEL_COSTS: Record<string, { prompt: number; completion: number }> = {
  // OpenAI Models
  'gpt-4o': { prompt: 0.0025, completion: 0.01 },
  'gpt-4o-mini': { prompt: 0.00015, completion: 0.0006 },
  'gpt-4-turbo': { prompt: 0.01, completion: 0.03 },
  'gpt-4': { prompt: 0.03, completion: 0.06 },
  'gpt-3.5-turbo': { prompt: 0.0005, completion: 0.0015 },
  'o1-preview': { prompt: 0.015, completion: 0.06 },
  'o1-mini': { prompt: 0.003, completion: 0.012 },
  // Gemini Models (USD per 1M tokens, converted to per 1K)
  'gemini-2.5-pro': { prompt: 0.00125, completion: 0.01 },
  'gemini-2.5-flash': { prompt: 0.000075, completion: 0.0003 },
  'gemini-2.0-flash': { prompt: 0.0001, completion: 0.0004 },
  'gemini-2.0-flash-lite': { prompt: 0.000075, completion: 0.0003 },
  'gemini-1.5-pro': { prompt: 0.00125, completion: 0.005 },
  'gemini-1.5-flash': { prompt: 0.000075, completion: 0.0003 },
  // Google Search API (estimated per request)
  'google-custom-search': { prompt: 0.005, completion: 0 },
  // Vertex AI Imagen 3 (per image generated)
  'imagen-3.0-generate-001': { prompt: 0.04, completion: 0 }, // $0.04 per image
  'imagen-3.0-fast-generate-001': { prompt: 0.02, completion: 0 }, // $0.02 per image
  // OpenAI DALL-E 3 (per image)
  'dall-e-3': { prompt: 0.04, completion: 0 }, // $0.04 per 1024x1024 image
  'dall-e-3-hd': { prompt: 0.08, completion: 0 }, // $0.08 per HD image
  // GPT-image-1 (per image)
  'gpt-image-1': { prompt: 0.02, completion: 0 }, // estimated
  // OpenAI Vision (text-embedding)
  'text-embedding-3-large': { prompt: 0.00013, completion: 0 },
  'text-embedding-3-small': { prompt: 0.00002, completion: 0 },
  // RSS (free but tracked for analytics)
  'rss-feed': { prompt: 0, completion: 0 },
};

// 비용 계산
export function calculateCost(model: string, promptTokens: number, completionTokens: number): number {
  const costs = MODEL_COSTS[model] || MODEL_COSTS['gpt-4o-mini'];
  
  // Google Custom Search는 요청 당 고정 비용 (promptTokens = 요청 수)
  if (model === 'google-custom-search') {
    return promptTokens * costs.prompt; // $0.005 per request
  }
  
  // 다른 모델은 1K 토큰 당 비용
  const promptCost = (promptTokens / 1000) * costs.prompt;
  const completionCost = (completionTokens / 1000) * costs.completion;
  return promptCost + completionCost;
}

// 🌍 Step 1: Analytics 통합 인터페이스
export interface LLMAnalyticsData {
  visitorId?: string | null;
  sessionId?: string | null;
  ipHash?: string | null; // 🎯 V405: IP 해시 (관리자 제외 필터링용)
  ipCountry?: string | null;
  ipCity?: string | null;
  ipRegion?: string | null;
  geoSource?: string | null;
  geoConfidence?: number;
  deviceType?: string | null;
  browser?: string | null;
  os?: string | null;
}

// 토큰 사용량 로깅 (Step 1: Analytics 통합)
export async function logTokenUsage(params: {
  userId?: string;
  agentId?: number;
  conversationId?: number;
  groupChatId?: number;
  feature: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  requestDuration?: number;
  metadata?: any;
  analytics?: LLMAnalyticsData;
}): Promise<void> {
  try {
    const totalTokens = params.promptTokens + params.completionTokens;
    const estimatedCost = calculateCost(params.model, params.promptTokens, params.completionTokens);
    const analytics = params.analytics || {};

    // V401: Analytics 버전 태깅 - deviceType이 있으면 V401+로 표시
    const hasValidAnalytics = !!(analytics.deviceType || analytics.browser || analytics.os);
    const analyticsVersion = hasValidAnalytics ? 401 : 0;

    const tokenUsageData: InsertTokenUsage = {
      userId: params.userId || null,
      agentId: params.agentId || null,
      conversationId: params.conversationId || null,
      groupChatId: params.groupChatId || null,
      visitorId: analytics.visitorId || null,
      sessionId: analytics.sessionId || null,
      ipHash: analytics.ipHash || null, // 🎯 V405: IP 해시 추가
      ipCountry: analytics.ipCountry || null,
      ipCity: analytics.ipCity || null,
      ipRegion: analytics.ipRegion || null,
      geoSource: analytics.geoSource || null,
      geoConfidence: analytics.geoConfidence || 0,
      deviceType: analytics.deviceType || null,
      browser: analytics.browser || null,
      os: analytics.os || null,
      analyticsVersion,
      feature: params.feature,
      model: params.model,
      promptTokens: params.promptTokens,
      completionTokens: params.completionTokens,
      totalTokens,
      estimatedCost: estimatedCost.toString(),
      requestDuration: params.requestDuration || null,
      metadata: params.metadata ? JSON.stringify(params.metadata) : null,
    };

    await storage.logTokenUsage(tokenUsageData);
    
    // 🎯 V410: 토큰 사용 발생 시 세션을 Creator로 마킹
    // visitorId 또는 sessionId 중 하나만 있어도 작동
    if (analytics.visitorId || analytics.sessionId) {
      markSessionAsCreator(analytics.visitorId || null, analytics.sessionId).catch(err => {
        console.error('[V410] Failed to mark creator:', err);
      });
    }
  } catch (error) {
    console.error('[🔥 토큰 로깅 실패]:', error);
  }
}

// OpenAI API 응답에서 토큰 정보 추출 및 로깅 (Step 1: Analytics 통합)
export async function logOpenAIUsage(
  response: any,
  params: {
    userId?: string;
    agentId?: number;
    conversationId?: number;
    groupChatId?: number;
    feature: string;
    requestStartTime?: number;
    metadata?: any;
    analytics?: LLMAnalyticsData;
  }
): Promise<void> {
  try {
    if (!response?.usage) {
      console.warn('[⚠️ 토큰 정보 없음] OpenAI 응답에 usage 정보가 없습니다');
      return;
    }

    const { prompt_tokens, completion_tokens } = response.usage;
    const model = response.model || 'gpt-4o-mini';
    const requestDuration = params.requestStartTime ? Date.now() - params.requestStartTime : undefined;

    await logTokenUsage({
      ...params,
      model,
      promptTokens: prompt_tokens,
      completionTokens: completion_tokens,
      requestDuration,
      analytics: params.analytics,
    });
  } catch (error) {
    console.error('[🔥 OpenAI 토큰 로깅 실패]:', error);
  }
}

// Gemini API 사용량 로깅 (Step 1: Analytics 통합)
export async function logGeminiUsage(params: {
  model: string;
  promptTokens: number;
  completionTokens: number;
  feature: string;
  userId?: string;
  groupChatId?: number;
  requestStartTime?: number;
  metadata?: any;
  analytics?: LLMAnalyticsData;
}): Promise<void> {
  try {
    const requestDuration = params.requestStartTime ? Date.now() - params.requestStartTime : undefined;
    
    await logTokenUsage({
      userId: params.userId,
      groupChatId: params.groupChatId,
      feature: params.feature,
      model: params.model,
      promptTokens: params.promptTokens,
      completionTokens: params.completionTokens,
      requestDuration,
      metadata: params.metadata,
      analytics: params.analytics,
    });
  } catch (error) {
    console.error('[🔥 Gemini 토큰 로깅 실패]:', error);
  }
}

// Google Custom Search API 사용량 로깅 (Step 1: Analytics 통합)
export async function logSearchUsage(params: {
  feature: string;
  searchQuery: string;
  resultCount: number;
  userId?: string;
  groupChatId?: number;
  requestStartTime?: number;
  analytics?: LLMAnalyticsData;
}): Promise<void> {
  try {
    const requestDuration = params.requestStartTime ? Date.now() - params.requestStartTime : undefined;
    
    await logTokenUsage({
      userId: params.userId,
      groupChatId: params.groupChatId,
      feature: params.feature,
      model: 'google-custom-search',
      promptTokens: 1, // 1 request = 1 unit
      completionTokens: 0,
      requestDuration,
      metadata: {
        query: params.searchQuery,
        resultCount: params.resultCount,
      },
      analytics: params.analytics,
    });
  } catch (error) {
    console.error('[🔥 Search 로깅 실패]:', error);
  }
}

// 이미지 생성 API 사용량 로깅 (Step 1: Analytics 통합)
export async function logImageGenUsage(params: {
  feature: string;
  model: string;
  imageCount: number;
  prompt?: string;
  userId?: string;
  requestStartTime?: number;
  analytics?: LLMAnalyticsData;
}): Promise<void> {
  try {
    const requestDuration = params.requestStartTime ? Date.now() - params.requestStartTime : undefined;
    
    await logTokenUsage({
      userId: params.userId,
      feature: params.feature,
      model: params.model,
      promptTokens: params.imageCount, // 이미지 수 = 요청 단위
      completionTokens: 0,
      requestDuration,
      metadata: {
        prompt: params.prompt,
        imageCount: params.imageCount,
      },
      analytics: params.analytics,
    });
  } catch (error) {
    console.error('[🔥 이미지 생성 로깅 실패]:', error);
  }
}

// RSS Feed 사용량 로깅 (Step 1: Analytics 통합)
export async function logRssUsage(params: {
  feature: string;
  feedUrl: string;
  articleCount: number;
  requestStartTime?: number;
  analytics?: LLMAnalyticsData;
}): Promise<void> {
  try {
    const requestDuration = params.requestStartTime ? Date.now() - params.requestStartTime : undefined;
    
    await logTokenUsage({
      feature: params.feature,
      model: 'rss-feed',
      promptTokens: 1,
      completionTokens: 0,
      requestDuration,
      metadata: {
        feedUrl: params.feedUrl,
        articleCount: params.articleCount,
      },
      analytics: params.analytics,
    });
  } catch (error) {
    console.error('[🔥 RSS 로깅 실패]:', error);
  }
}

// Embedding API 사용량 로깅 (Step 1: Analytics 통합)
export async function logEmbeddingUsage(params: {
  feature: string;
  model: string;
  tokenCount: number;
  userId?: string;
  requestStartTime?: number;
  analytics?: LLMAnalyticsData;
}): Promise<void> {
  try {
    const requestDuration = params.requestStartTime ? Date.now() - params.requestStartTime : undefined;
    
    await logTokenUsage({
      userId: params.userId,
      feature: params.feature,
      model: params.model,
      promptTokens: params.tokenCount,
      completionTokens: 0,
      requestDuration,
      analytics: params.analytics,
    });
  } catch (error) {
    console.error('[🔥 Embedding 로깅 실패]:', error);
  }
}

// 비용 요약 조회 (날짜별)
export async function getDailyCostSummary(days: number = 30): Promise<Array<{
  date: string;
  totalCost: number;
  totalTokens: number;
  apiCalls: number;
  byModel: Record<string, { cost: number; tokens: number; calls: number }>;
  byFeature: Record<string, { cost: number; tokens: number; calls: number }>;
}>> {
  try {
    return await storage.getDailyCostSummary(days);
  } catch (error) {
    console.error('[🔥 비용 요약 조회 실패]:', error);
    return [];
  }
}

// 🌍 Step 1: 국가별 비용 분석 (Admin Dashboard용)
export async function getCostByCountry(days: number = 30): Promise<Array<{
  country: string;
  totalCost: number;
  totalTokens: number;
  apiCalls: number;
  topModels: Array<{ model: string; cost: number; calls: number }>;
}>> {
  try {
    return await storage.getCostByCountry(days);
  } catch (error) {
    console.error('[🔥 국가별 비용 조회 실패]:', error);
    return [];
  }
}

// 🌍 Step 1: 모델별 비용 분석 (Admin Dashboard용)
export async function getCostByModel(days: number = 30): Promise<Array<{
  model: string;
  totalCost: number;
  totalTokens: number;
  apiCalls: number;
  avgCostPerCall: number;
  topCountries: Array<{ country: string; cost: number; calls: number }>;
}>> {
  try {
    return await storage.getCostByModel(days);
  } catch (error) {
    console.error('[🔥 모델별 비용 조회 실패]:', error);
    return [];
  }
}

// 🌍 Step 1: 실시간 비용 대시보드 데이터
export async function getAnalyticsDashboard(days: number = 7): Promise<{
  summary: {
    totalCost: number;
    totalTokens: number;
    totalCalls: number;
    avgCostPerDay: number;
  };
  byCountry: Array<{ country: string; cost: number; calls: number }>;
  byModel: Array<{ model: string; cost: number; calls: number }>;
  dailyTrend: Array<{ date: string; cost: number; calls: number }>;
}> {
  try {
    return await storage.getAnalyticsDashboard(days);
  } catch (error) {
    console.error('[🔥 대시보드 데이터 조회 실패]:', error);
    return {
      summary: { totalCost: 0, totalTokens: 0, totalCalls: 0, avgCostPerDay: 0 },
      byCountry: [],
      byModel: [],
      dailyTrend: [],
    };
  }
}
