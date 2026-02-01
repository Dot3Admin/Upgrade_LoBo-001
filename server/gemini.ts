import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from "@google/generative-ai";
import type { AgentHumor } from "@shared/schema";
import { buildHumorTonePrompt, type ContextType } from "./utils/HumorToneController.js";
import { logGeminiUsage, type LLMAnalyticsData } from "./utils/tokenLogger";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

// 🌍 10개 언어 지원 헬퍼 함수 (+ jp alias)
function getLanguageNameForPrompt(langCode: string): string {
  const languageMap: Record<string, string> = {
    'ko': '한국어',
    'en': 'English',
    'ja': '日本語',
    'jp': '日本語',
    'zh': '中文',
    'es': 'Español',
    'pt': 'Português',
    'hi': 'हिन्दी',
    'th': 'ภาษาไทย',
    'ru': 'Русский',
    'ph': 'Filipino'
  };
  return languageMap[langCode] || 'English';
}

export interface GeminiChatMessage {
  role: "user" | "model";
  parts: string;
}

export interface GeminiChatOptions {
  model?: string;
  temperature?: number;
  maxOutputTokens?: number;
  topP?: number;
  topK?: number;
}

export interface GeminiChatResponse {
  text: string;
  sources?: {
    chunks: Array<{ title: string; url: string }>;
    supports: Array<{
      startIndex: number;
      endIndex: number;
      text: string;
      chunkIndices: number[];
    }>;
  };
}

// 안전 설정 (기본값)
const safetySettings = [
  {
    category: HarmCategory.HARM_CATEGORY_HARASSMENT,
    threshold: HarmBlockThreshold.BLOCK_NONE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
    threshold: HarmBlockThreshold.BLOCK_NONE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
    threshold: HarmBlockThreshold.BLOCK_NONE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
    threshold: HarmBlockThreshold.BLOCK_NONE,
  },
];

/**
 * 503 과부하 에러 체크
 */
function isOverloadError(error: any): boolean {
  const errorMsg = error.message?.toLowerCase() || '';
  const errorStatus = error.status;
  return (
    errorStatus === 503 || 
    errorMsg.includes('503') || 
    errorMsg.includes('overload') || 
    errorMsg.includes('unavailable')
  );
}

/**
 * Exponential backoff를 사용한 sleep 함수
 */
async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Gemini API 에러를 사용자 친화적 메시지로 변환
 */
function normalizeGeminiError(error: any): Error {
  if (error.message?.includes("quota")) {
    return new Error("Gemini API quota exceeded. Please check your usage limits.");
  } else if (error.message?.includes("safety")) {
    return new Error("Content was blocked by Gemini safety filters.");
  } else if (error.message?.includes("API key")) {
    return new Error("Invalid Gemini API key. Please check your GEMINI_API_KEY environment variable.");
  } else {
    return new Error(`Gemini API error: ${error.message || "Unknown error"}`);
  }
}

/**
 * 재시도 로직을 포함한 함수 실행 wrapper
 */
async function executeWithRetries<T>(
  fn: () => Promise<T>,
  maxRetries: number = 5
): Promise<T> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      const isLastAttempt = attempt === maxRetries - 1;
      const isRetryable = isOverloadError(error);
      
      if (isRetryable && !isLastAttempt) {
        const waitTime = (2 ** attempt) * 1000; // 1s, 2s, 4s, 8s, 16s
        console.log(`[🔄 RETRY] Gemini overload error (attempt ${attempt + 1}/${maxRetries}). Waiting ${waitTime}ms...`);
        await sleep(waitTime);
        continue;
      }
      
      // 재시도 불가능한 에러거나 마지막 시도 실패
      console.error("[Gemini API Error]", error);
      throw normalizeGeminiError(error);
    }
  }
  
  throw new Error("Max retries exceeded");
}

/**
 * Gemini API를 사용하여 채팅 응답 생성 (재시도 로직 없음 - 내부 함수)
 */
async function _generateGeminiChatResponseInternal(
  systemPrompt: string,
  messages: GeminiChatMessage[],
  options: GeminiChatOptions = {}
): Promise<GeminiChatResponse> {
  const {
    model = "gemini-2.0-flash", // 🚀 Step 92: 유료 API - 60 RPM 한도
    // 🌡️ 사실 기반 응답을 위한 낮은 temperature 설정
    // 학습된 구체적 정보 인용을 우선시 (창의적 재구성 억제)
    temperature = 0.35,  // 사실 회상 최적화 (0.3~0.4 범위)
    maxOutputTokens = 4096,
    topP = 0.6,          // 결정론적 출력 편향 (인용문 우선)
    topK = 40,
  } = options;

  const geminiModel = genAI.getGenerativeModel({
    model,
    systemInstruction: systemPrompt,
    generationConfig: {
      temperature,
      maxOutputTokens,
      topP,
      topK,
    },
    safetySettings,
  });

  // 대화 히스토리 변환
  let history = messages.slice(0, -1).map(msg => ({
    role: msg.role,
    parts: [{ text: msg.parts }],
  }));

  // Gemini API 요구사항: 히스토리는 "user"로 시작해야 함
  // "model"로 시작하는 메시지 제거
  while (history.length > 0 && history[0].role === "model") {
    history = history.slice(1);
  }

  const lastMessage = messages[messages.length - 1];

  // 채팅 세션 시작
  const chat = geminiModel.startChat({
    history,
  });

  // 메시지 전송 및 응답 받기
  const requestStartTime = Date.now();
  const result = await chat.sendMessage(lastMessage.parts);
  const response = result.response;
  
  // 응답 텍스트 가져오기
  const responseText = response.text();
  console.log(`[🤖 GEMINI RESPONSE] Length: ${responseText.length} chars`);
  
  // V404: Gemini 사용량 로깅 (usageMetadata 없어도 추정값으로 기록)
  const usageMetadata = (response as any).usageMetadata;
  // 전체 프롬프트 길이 계산: systemPrompt + history + lastMessage
  const totalPromptLength = systemPrompt.length + 
    history.reduce((sum, h) => sum + (h.parts[0]?.text?.length || 0), 0) + 
    lastMessage.parts.length;
  logGeminiUsage({
    model: model,
    promptTokens: usageMetadata?.promptTokenCount || Math.ceil(totalPromptLength / 4),
    completionTokens: usageMetadata?.candidatesTokenCount || Math.ceil(responseText.length / 4),
    feature: 'gemini-chat',
    requestStartTime,
  }).catch(err => console.error('[V404] Gemini logging failed:', err));
  
  if (responseText.length === 0) {
    console.error(`[❌ EMPTY RESPONSE] Gemini returned empty text!`);
    console.error(`[❌ RESPONSE DEBUG]`, JSON.stringify({
      candidates: (response as any).candidates,
      promptFeedback: (response as any).promptFeedback
    }, null, 2));
  }
  
  return {
    text: responseText,
    sources: undefined  // Google Search 비활성화로 항상 undefined
  };
}

/**
 * 핵심 키워드 추출 (간단한 버전)
 * 한글 명사 패턴, 숫자, 영문 고유명사 추출
 */
function extractKeywords(text: string, maxKeywords: number = 5): string[] {
  if (!text) return [];
  
  // 불용어 (stopwords)
  const stopwords = new Set(['이', '그', '저', '것', '수', '등', '및', '또', '을', '를', '이를', '그를', '저를', 
    '의', '가', '에', '에서', '으로', '와', '과', '도', '만', '뿐', '까지', '부터', '에게', '한테']);
  
  // 1. 한글 2글자 이상 (명사 패턴)
  const koreanWords = text.match(/[가-힣]{2,}/g) || [];
  
  // 2. 영문 대문자로 시작하는 단어 (고유명사)
  const properNouns = text.match(/[A-Z][a-z]+/g) || [];
  
  // 3. 숫자 포함 패턴 (연도, 날짜 등)
  const numbers = text.match(/\d{4}년?|\d{1,2}월|\d{1,2}일/g) || [];
  
  // 모든 키워드 합치기
  const allKeywords = [...koreanWords, ...properNouns, ...numbers]
    .filter(word => !stopwords.has(word) && word.length >= 2)
    .slice(0, maxKeywords);
  
  return allKeywords;
}

/**
 * 하이브리드 쿼리 빌더
 * Primary: agentName + userMessage + 답변 핵심 키워드
 * Fallback: answerContent 일부
 */
function buildHybridQuery(params: {
  agentName: string;
  userMessage: string;
  answerContent: string;
}): { primary: string; fallback: string } {
  const { agentName, userMessage, answerContent } = params;
  
  // 답변에서 핵심 키워드 추출
  const keywords = extractKeywords(answerContent, 3);
  
  // Primary Query: 에이전트명 + 질문 + 핵심 키워드
  const primaryParts = [
    agentName,
    userMessage.slice(0, 100),
    ...keywords
  ].filter(Boolean);
  
  const primary = primaryParts.join(' ').slice(0, 200);
  
  // Fallback Query: 답변 텍스트 일부
  const fallback = `"${answerContent.slice(0, 150)}" 관련 출처`;
  
  console.log(`[🔨 QUERY BUILDER] Primary: "${primary.slice(0, 80)}..."`);
  console.log(`[🔨 QUERY BUILDER] Fallback: "${fallback.slice(0, 80)}..."`);
  
  return { primary, fallback };
}

/**
 * 타임아웃 헬퍼 함수
 */
function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Timeout after ${timeoutMs}ms`)), timeoutMs)
    )
  ]);
}

/**
 * 메시지 내용으로 Google Search 수행 (하이브리드 쿼리 전략)
 * ⏱️ 7초 타임아웃 강제 적용
 */
export async function searchMessageSources(params: {
  agentName: string;
  userMessage: string;
  answerContent: string;
}): Promise<{
  success: boolean;
  sources: Array<{ title: string; url: string; snippet?: string }>;
  error?: string;
}> {
  const SEARCH_TIMEOUT = 7000; // 7초 타임아웃
  
  try {
    const geminiModel = genAI.getGenerativeModel({
      model: "gemini-2.0-flash", // 🚀 Step 92: 유료 API - 60 RPM 한도
      tools: [{
        google_search: {}
      }] as any,
    });

    // 하이브리드 쿼리 생성
    const queries = buildHybridQuery(params);
    
    // Primary Query 시도 (7초 타임아웃)
    console.log(`[🔍 PRIMARY SEARCH] Agent: ${params.agentName}, Query: "${queries.primary.slice(0, 50)}..."`);
    const startTime = Date.now();
    
    let result;
    try {
      result = await withTimeout(
        geminiModel.generateContent({
          contents: [{
            role: "user",
            parts: [{ text: queries.primary }]
          }]
        }),
        SEARCH_TIMEOUT
      );
    } catch (timeoutError) {
      console.log(`[⏱️ SEARCH TIMEOUT] Primary query timed out after ${SEARCH_TIMEOUT}ms - returning empty sources`);
      return { success: true, sources: [] };
    }

    let response = result.response;
    let groundingMetadata = (response as any).candidates?.[0]?.groundingMetadata;

    // Primary Query에서 출처를 못 찾으면 Fallback 시도 (남은 시간만큼만 시도)
    if (!groundingMetadata || !groundingMetadata.groundingChunks || groundingMetadata.groundingChunks.length === 0) {
      const elapsed = Date.now() - startTime;
      const remainingTime = Math.max(1000, SEARCH_TIMEOUT - elapsed); // 최소 1초 보장
      
      console.log(`[⚠️ PRIMARY FAILED] No sources found, trying fallback query (timeout: ${remainingTime}ms)...`);
      
      try {
        result = await withTimeout(
          geminiModel.generateContent({
            contents: [{
              role: "user",
              parts: [{ text: queries.fallback }]
            }]
          }),
          remainingTime
        );
      } catch (timeoutError) {
        console.log(`[⏱️ SEARCH TIMEOUT] Fallback query timed out - returning empty sources`);
        return { success: true, sources: [] };
      }

      response = result.response;
      groundingMetadata = (response as any).candidates?.[0]?.groundingMetadata;
    }

    const totalTime = Date.now() - startTime;
    console.log(`[⏱️ SEARCH TIME] ${totalTime}ms`);

    if (!groundingMetadata || !groundingMetadata.groundingChunks) {
      console.log(`[🔍 SEARCH] Both queries failed → 0개 출처 발견`);
      return { success: true, sources: [] };
    }

    const sources = groundingMetadata.groundingChunks.map((chunk: any) => ({
      title: chunk.web?.title || "출처",
      url: chunk.web?.uri || "",
      snippet: chunk.web?.snippet || ""
    })).filter((s: any) => s.url);

    console.log(`[✅ SEARCH] Found ${sources.length}개 출처 in ${totalTime}ms`);
    
    // V404: Search grounding 사용량 로깅
    const responseText = response.text?.() || '';
    await logGeminiUsage({
      model: 'gemini-2.0-flash',
      promptTokens: Math.ceil((queries.primary.length + queries.fallback.length) / 4),
      completionTokens: Math.ceil(responseText.length / 4),
      feature: 'search-grounding',
      requestStartTime: startTime,
    }).catch(err => console.error('[V404] Search grounding logging failed:', err));
    console.log(`[V404] search-grounding 로깅 완료`);
    
    return { success: true, sources };
  } catch (error: any) {
    console.error("[❌ SEARCH ERROR]", error);
    return { 
      success: false, 
      sources: [], 
      error: error?.message || "Search failed" 
    };
  }
}

/**
 * Gemini API를 사용하여 채팅 응답 생성 (재시도 로직 포함)
 */
export async function generateGeminiChatResponse(
  systemPrompt: string,
  messages: GeminiChatMessage[],
  options: GeminiChatOptions = {}
): Promise<GeminiChatResponse> {
  return executeWithRetries(() => 
    _generateGeminiChatResponseInternal(systemPrompt, messages, options)
  );
}

/**
 * Gemini API를 사용하여 에이전트 응답 생성 (OpenAI generateChatResponse와 유사한 인터페이스)
 */
export async function generateGeminiResponse(
  userMessage: string,
  agentName: string,
  agentDescription: string,
  conversationHistory: Array<{ role: "user" | "assistant"; content: string }>,
  speechStyle: string,
  personality: string,
  additionalPrompt: string,
  model: string = "gemini-2.0-flash",
  maxTokens: number = 4096
): Promise<{ message: string; usedDocuments?: any[]; sources?: { chunks: Array<{ title: string; url: string }>; supports: Array<{ startIndex: number; endIndex: number; text: string; chunkIndices: number[] }> } }> {
  // 🎯 additionalPrompt가 비어있으면 간단한 템플릿 사용
  // 아니면 additionalPrompt를 전체 시스템 프롬프트로 사용 (Non-Negotiable Tone Rules 포함)
  let systemPrompt: string;
  
  if (additionalPrompt && additionalPrompt.trim().length > 0) {
    // ✅ enhancedProfessionalPrompt가 전달된 경우 - 완전한 프롬프트 사용
    // (Non-Negotiable Tone Rules, Canon, Style, Relation 모두 포함)
    systemPrompt = additionalPrompt;
    console.log(`[🎯 Gemini Prompt] ${agentName}: 완전한 프롬프트 사용 (${additionalPrompt.length}자)`);
    console.log(`[🎯 Gemini Prompt Preview] ${systemPrompt.slice(0, 500)}...`);
  } else {
    // ❌ 폴백: 간단한 템플릿 사용 (레거시)
    systemPrompt = `You are ${agentName}. ${agentDescription}

Speech Style: ${speechStyle}
Personality: ${personality}`;
    console.log(`[⚠️ Gemini Prompt] ${agentName}: 폴백 템플릿 사용 (additionalPrompt 없음)`);
  }

  // 대화 히스토리를 Gemini 형식으로 변환
  const geminiMessages: GeminiChatMessage[] = conversationHistory.map(msg => ({
    role: msg.role === "user" ? "user" : "model",
    parts: msg.content
  }));

  // 현재 사용자 메시지 추가
  geminiMessages.push({
    role: "user",
    parts: userMessage
  });

  // Gemini API 호출
  // 🎯 temperature/topP/topK는 기본값(0.5/0.75/20) 사용 - compliance-driven persona용
  const response = await generateGeminiChatResponse(
    systemPrompt,
    geminiMessages,
    {
      model,
      maxOutputTokens: maxTokens,
      // temperature 1.0 제거 - 기본값 0.5 사용
    }
  );

  // 🧹 리듬태그 제거 (사용자에게 보이지 않도록) - OpenAI와 동일
  const { removeRhythmTags } = await import('./openai');
  const cleanedMessage = removeRhythmTags(response.text);

  return {
    message: cleanedMessage,
    usedDocuments: [],
    sources: response.sources
  };
}

/**
 * Gemini API를 사용하여 스트리밍 응답 생성 (재시도 로직 포함)
 */
export async function* generateGeminiChatResponseStream(
  systemPrompt: string,
  messages: GeminiChatMessage[],
  options: GeminiChatOptions = {}
): AsyncGenerator<string, void, unknown> {
  const {
    model = "gemini-2.0-flash", // 🚀 Step 92: 유료 API - 60 RPM 한도
    // 🌡️ 사실 기반 응답을 위한 낮은 temperature 설정
    // 학습된 구체적 정보 인용을 우선시 (창의적 재구성 억제)
    temperature = 0.35,  // 사실 회상 최적화 (0.3~0.4 범위)
    maxOutputTokens = 4096,
    topP = 0.6,          // 결정론적 출력 편향 (인용문 우선)
    topK = 40,
  } = options;

  // 스트림 생성 부분에만 재시도 로직 적용 (chunk yield 전)
  const streamResult = await executeWithRetries(async () => {
    const geminiModel = genAI.getGenerativeModel({
      model,
      systemInstruction: systemPrompt,
      generationConfig: {
        temperature,
        maxOutputTokens,
        topP,
        topK,
      },
      safetySettings,
    });

    // 🔄 대화 컨텍스트를 contents 배열로 변환 (generateContentStream 형식)
    const contents: any[] = [];
    
    // 히스토리 메시지 추가
    for (const msg of messages.slice(0, -1)) {
      contents.push({
        role: msg.role,
        parts: [{ text: msg.parts }]
      });
    }
    
    // 마지막 메시지 추가
    const lastMessage = messages[messages.length - 1];
    contents.push({
      role: lastMessage.role,
      parts: [{ text: lastMessage.parts }]
    });

    // Gemini API 요구사항: contents는 "user"로 시작해야 함
    while (contents.length > 0 && contents[0].role === "model") {
      contents.shift();
    }

    // ✅ generateContentStream 사용 (chat.sendMessageStream 대신)
    return await geminiModel.generateContentStream({ contents });
  });
  
  // 스트림이 성공적으로 생성되면 chunk들을 yield (재시도 없음)
  for await (const chunk of streamResult.stream) {
    const text = chunk.text();
    if (text) {
      yield text;
    }
  }
}

/**
 * Gemini API를 사용하여 임베딩 생성
 */
export async function generateGeminiEmbedding(text: string): Promise<number[]> {
  try {
    const model = genAI.getGenerativeModel({ model: "text-embedding-004" });
    
    const result = await model.embedContent(text);
    const embedding = result.embedding;
    
    return embedding.values;
  } catch (error: any) {
    console.error("[Gemini Embedding Error]", error);
    throw new Error(`Gemini embedding error: ${error.message || "Unknown error"}`);
  }
}

/**
 * Gemini 클라이언트 확인 (API 키 유효성 검증)
 */
export async function validateGeminiApiKey(): Promise<boolean> {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("[Gemini] API key not found in environment variables");
      return false;
    }

    // 간단한 테스트 요청으로 API 키 유효성 확인
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" }); // 🚀 Step 92
    const result = await model.generateContent("Hello");
    const response = result.response;
    
    return !!response.text();
  } catch (error: any) {
    console.error("[Gemini] API key validation failed:", error.message);
    return false;
  }
}

/**
 * Gemini를 사용한 구조화된 응답 생성 (JSON 출력)
 */
export async function generateGeminiStructuredResponse<T>(
  systemPrompt: string,
  userPrompt: string,
  options: GeminiChatOptions = {}
): Promise<T> {
  const {
    model = "gemini-2.0-flash", // 🚀 Step 92: 유료 API - 60 RPM 한도
    temperature = 0.1,
    maxOutputTokens = 2048,
  } = options;

  try {
    const geminiModel = genAI.getGenerativeModel({
      model,
      systemInstruction: systemPrompt + "\n\nYou must respond with valid JSON only. Do not include any other text.",
      generationConfig: {
        temperature,
        maxOutputTokens,
        responseMimeType: "application/json",
      },
      safetySettings,
    });

    const requestStartTime = Date.now();
    const result = await geminiModel.generateContent(userPrompt);
    const response = result.response;
    const text = response.text();

    // V404: Gemini 사용량 로깅 (usageMetadata 없어도 추정값으로 기록)
    const usageMetadata = (response as any).usageMetadata;
    logGeminiUsage({
      model,
      promptTokens: usageMetadata?.promptTokenCount || Math.ceil(userPrompt.length / 4),
      completionTokens: usageMetadata?.candidatesTokenCount || Math.ceil(text.length / 4),
      feature: 'gemini-structured',
      requestStartTime,
    }).catch(err => console.error('[V404] Gemini logging failed:', err));

    // JSON 파싱
    const parsedData = JSON.parse(text);
    return parsedData as T;
  } catch (error: any) {
    console.error("[Gemini Structured Response Error]", error);
    throw new Error(`Gemini structured response error: ${error.message || "Unknown error"}`);
  }
}

/**
 * 🎯 Knowledge Router - 검색 전략 판단
 * 3단 폭포수(Waterfall) 시스템의 첫 단계: 질문을 분석하여 검색 전략 결정
 * @returns "internal" | "rag" | "web"
 */
export async function determineSearchStrategy(
  userQuery: string,
  agentName: string,
  agentDescription: string
): Promise<"internal" | "rag" | "web"> {
  const systemPrompt = `You are a search strategy analyzer. Your job is to determine the best information retrieval strategy for answering user questions.`;

  const userPrompt = `Analyze this query and determine the best strategy:

**User Query:** "${userQuery}"

**Agent Context:** 
- Name: ${agentName}
- Description: ${agentDescription}

**Strategy Options:**
1. "internal": LLM의 기본 지식으로 답변 가능한 경우 (검색 불필요)
   - 일반적인 인사, 철학적 질문, 상식적 질문
   - 해당 인물에 대한 널리 알려진 기본 정보
   Examples: "안녕하세요", "당신은 누구인가요?", "당신의 직업은?"

2. "rag": 특정 과거 사건, 발언, 문서화된 정보가 필요한 경우
   - 과거 논란, 스캔들, 사건에 대한 질문 (이미 보도된 것)
   - 구체적인 발언, 경력, 이력
   Examples: "명품백 수수 사건은?", "과거 발언에 대해", "경력 이력"

3. "web": **오직 실시간/최신 정보**가 필요한 경우만
   - 지난 24시간 이내 뉴스
   - "오늘", "방금", "최신" 같은 실시간 표현
   Examples: "오늘 무슨 일이?", "방금 나온 뉴스는?", "현재 상황은?"

**우선순위 (중요!):**
1. 대부분의 질문 → "internal" (LLM이 이미 알고 있음)
2. 특정 사건/문서 필요 → "rag" (DB 검색)
3. 실시간 정보만 → "web" (최후의 수단, 비용 높음)

**핵심 규칙:**
- 논란, 스캔들, 과거 사건 → "rag" (이미 보도되어 DB에 있을 가능성 높음)
- "오늘", "방금", "최신", "현재" 같은 실시간 키워드 → "web"
- 확실하지 않으면 → "internal" 우선 (LLM이 실패하면 자동으로 rag로 fallback)

Output JSON format:
{
  "strategy": "internal" | "rag" | "web",
  "reason": "brief explanation in Korean"
}`;

  try {
    const result = await generateGeminiStructuredResponse<{
      strategy: "internal" | "rag" | "web";
      reason: string;
    }>(systemPrompt, userPrompt, {
      model: "gemini-2.0-flash", // 🚀 Step 92: 유료 API - 60 RPM 한도
      temperature: 0.1,
    });

    console.log(`[🎯 Knowledge Router] ${agentName}: ${userQuery.slice(0, 50)}... → Strategy: ${result.strategy} (${result.reason})`);
    
    return result.strategy;
  } catch (error: any) {
    console.error("[Knowledge Router Error]", error);
    // Fallback: 에러 시 RAG 전략 사용 (안전한 기본값)
    console.log(`[🎯 Knowledge Router] Error occurred, defaulting to "rag" strategy`);
    return "rag";
  }
}

/**
 * 🚫 자연스러운 거절 메시지 생성
 * 캐릭터의 말투와 페르소나를 유지하면서 전문 영역 외 질문을 거절
 */
export async function generateNaturalRefusal(
  agentName: string,
  agentDescription: string,
  agentKnowledgeDomain: string,
  userQuestion: string,
  userLanguage: string = 'ko'
): Promise<string> {
  const systemPrompt = `당신은 캐릭터 "${agentName}"의 자연스러운 거절 메시지를 생성하는 AI입니다.

캐릭터 정보:
- 이름: ${agentName}
- 설명: ${agentDescription}
- 전문 영역: ${agentKnowledgeDomain}

사용자 질문: "${userQuestion}"

**작업:** 이 질문은 캐릭터의 전문 영역("${agentKnowledgeDomain}") 밖입니다. 캐릭터의 말투와 성격을 유지하면서 자연스럽게 거절하는 메시지를 생성하세요.

**거절 메시지 가이드라인:**
1. 캐릭터의 말투, 성격, 어조를 유지
2. 전문 영역이 아니라는 점을 자연스럽게 전달
3. 너무 형식적이지 않고, 캐릭터답게 표현
4. 1-2문장으로 간결하게
5. 언어: ${getLanguageNameForPrompt(userLanguage)}

**좋은 예시:**
- "그 부분은 제가 잘 모르는 영역이라서요. 저는 ${agentKnowledgeDomain}에 대해서만 제대로 이야기할 수 있어요."
- "죄송하지만 그건 제 전문 분야가 아니네요. 저는 ${agentKnowledgeDomain} 쪽으로 더 잘 답변드릴 수 있습니다."

**나쁜 예시:**
- "I cannot answer that question." (너무 formal)
- "죄송합니다. 답변드릴 수 없습니다." (캐릭터 말투 없음)

거절 메시지만 출력하세요 (다른 설명 없이):`;

  try {
    const geminiModel = genAI.getGenerativeModel({
      model: "gemini-2.0-flash-lite",
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 256,
      },
      safetySettings,
    });
    
    const requestStartTime = Date.now();
    const result = await geminiModel.generateContent(systemPrompt);
    const refusalMessage = result.response?.text()?.trim() || '';
    
    // V404: 거절 메시지 생성 로깅
    await logGeminiUsage({
      model: 'gemini-2.0-flash-lite',
      promptTokens: Math.ceil(systemPrompt.length / 4),
      completionTokens: Math.ceil(refusalMessage.length / 4),
      feature: 'natural-refusal',
      requestStartTime,
    }).catch(err => console.error('[V404] Natural refusal logging failed:', err));
    console.log(`[V404] natural-refusal 로깅 완료`);
    
    console.log(`[🚫 자연스러운 거절] ${agentName}: "${refusalMessage}"`);
    return refusalMessage;
  } catch (error) {
    console.error(`[❌ Refusal Generation Error]`, error);
    // Fallback: 기본 거절 메시지
    return userLanguage === 'ko'
      ? `죄송하지만 그 부분은 제 전문 분야가 아니라서 정확히 말씀드리기 어렵네요. 저는 ${agentKnowledgeDomain}에 대해서만 이야기할 수 있습니다.`
      : `I'm sorry, but that's not my area of expertise. I can only discuss ${agentKnowledgeDomain}.`;
  }
}

// ============================================================
// 🔥 SUMMON v3.5 - Chat Chaos Multi-Persona System
// ============================================================

export interface ChaosResponseParams {
  newsTitle: string;
  newsContent: string;
  userQuestion: string;
  turnCount: number;
  previousHeat: number;
  sourceTier: "verified_cluster" | "unverified_buzz";
  languageCode?: string;
}

export interface OpeningBriefing {
  title: string;        // short hook with emoji, e.g. "🚨 속보: OOO 터짐"
  summary: string;      // 2 sentences max, conversational, includes Who/What/Why
  question: string;     // debate-trigger question
  badge: "VERIFIED" | "UNVERIFIED";
  disclaimerShort?: string; // required if badge=UNVERIFIED
}

export interface ChaosResponseResult {
  mainResponse: {
    text: string;
    emotion: "neutral" | "angry" | "crying" | "panic" | "smug";
    isShouting: boolean;
    citeAnchors: string[];
  };
  galleryReactions: Array<{
    role: "Fan" | "Anti" | "Reporter" | "Bystander";
    text: string;
    intensity: 1 | 2 | 3;
  }>;
  heatLevel: number;
  moderation: {
    sourceTier: "verified_cluster" | "unverified_buzz";
    rumorLabel?: "UNVERIFIED" | "ALLEGED";
    disclaimerShort?: string;
  };
  openingBriefing?: OpeningBriefing; // Generated on first turn only
}

function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, n));
}

function calcHeat(previousHeat: number, turnCount: number, sourceTier: string): number {
  const base = clamp(previousHeat);
  // Turn 1-2: +8, Turn 3-4: +18, Turn 5+: +30
  let add = 8;
  if (turnCount >= 3) add = 18;
  if (turnCount >= 5) add = 30;
  // Safety brake for unverified sources
  if (sourceTier === "unverified_buzz") add = Math.max(0, add - 8);
  return clamp(base + add);
}

function getGalleryCount(heatLevel: number): number {
  if (heatLevel >= 70) return 3;
  if (heatLevel >= 40) return 2;
  return 1;
}

/**
 * 🔥 Chat Chaos - Multi-Persona Response Generator
 * 당사자 + 갤러리 반응 생성 (국회 청문회 아수라장 느낌)
 */
export async function generateChaosResponse(
  params: ChaosResponseParams
): Promise<ChaosResponseResult> {
  const {
    newsTitle,
    newsContent,
    userQuestion,
    turnCount,
    previousHeat,
    sourceTier,
    languageCode = 'ko'
  } = params;

  const heatLevel = calcHeat(previousHeat, turnCount, sourceTier);
  const galleryCount = getGalleryCount(heatLevel);
  const isShouting = heatLevel >= 70;
  
  const emotionMap = heatLevel >= 70 ? "angry or crying" : heatLevel >= 40 ? "angry or panic" : "neutral or smug";
  
  const safetyNote = sourceTier === "unverified_buzz" 
    ? `\n⚠️ IMPORTANT: This is UNVERIFIED community buzz. One gallery member MUST be "Reporter" or "Bystander" with a fact-check request like "근거 좀..." or "팩트체크 필요함".`
    : "";
  
  // Opening briefing only generated on first turn - Master Patch (Trigger Token + Fear Placement)
  const briefingNote = turnCount === 1
    ? `\n3. Opening Briefing (첫 질문일 때만 - Master Patch 규칙):

**[Persona: Cynical Netizen Summarizer - Anti-MC]**
⛔ 절대 금지:
- 방송 멘트: "낱낱이 파헤쳐 보겠습니다", "진실을 밝혀주시죠", "따져봅시다", "과연 그럴까요?"
- MC형 청유: "~해보자", "오늘 알아보자", "살펴보자"
- Teasing: 내용 숨기고 "무슨 일일까?" 금지.
- 존댓말 금지: 무조건 반말(Casual). 단, 욕설/혐오/인신공격/비방 금지.

**[THE 2 GOLDEN RULES]**

📌 Rule 1) Trigger Token (Sentence 1 - 팩트 먼저):
- summary는 정확히 **2문장**으로 작성.
- **첫 문장(Sentence 1)** 은 반드시 "사건 트리거(출처/계기)"로 시작.
- Trigger Token 필수 포함 (하나 이상):
  Primary: 발언, 발표, 공지, 보고서, 캡처, 영상, 후기, 기사, 유출, 트윗
  Fallback: 커뮤니티 글, 헤드라인, SNS 반응, 인터뷰, 자료, 공유된 글, 댓글, 스크린샷
- ❌ 금지: "사람들이 화남"처럼 트리거 없이 감정부터 시작.

📌 Rule 2) Fear Placement (Sentence 2 only - 반응/과장은 뒤로):
- IMF, 뱅크런, 폭망, 나락, 헬게이트 같은 공포/과장/비유 단어는 **두 번째 문장(Sentence 2)에만** 허용.
- Sentence 1에서 겁주기 금지 (신뢰도 하락 방지).

**[Output 구조]**
- title: 1줄 후킹 (emoji 허용)
- summary: 정확히 2문장. Sentence1=Trigger(팩트), Sentence2=Reaction(+Fear only here)
- question: 1문장 VS 질문 ("A vs B, 너는 어디 쪽?")
- badge: "${sourceTier === "unverified_buzz" ? "UNVERIFIED" : "VERIFIED"}"
${sourceTier === "unverified_buzz" ? `- disclaimerShort: 필수 (예: "커뮤발 · 미확인")
- summary 어딘가에 완충 표현 최소 1회 포함: 썰, 의혹, 주장, ~라는 말이 도는 중, 확실한 건 아님
- 신원/실명 추측 금지. 기사에 없는 특정 금지. (필요시 "A씨"로 익명화)` : ''}

**[Few-shot 예시 - Good]**
(Economy) title: "🤡 환율전쟁 2.0? 한은 대응 논란"
summary: "한국은행이 환율/시장 대응을 **발표**했다는 말이 돌면서 '방어 포기냐'로 말이 나오는 중. 이러다 IMF급 위기 오는 거 아니냐는 불안감도 퍼지는 분위기."
question: "선제 대응 vs 뒷북 쇼, 너는 어디 쪽?"

(Viral) title: "🤬 FC 추첨 공지 뜨자마자 난리남"
summary: "팬클럽 추첨 결과가 **공지**된 뒤 '고인물도 광탈' **후기**가 커뮤니티에 쏟아지는 중. 매크로/운영 의혹까지 나오면서 헬게이트라는 말도 돌고 있음."
question: "단순 운빨 vs 운영 문제, 뭐가 더 그럴듯함?"`
    : "";
  
  const systemPrompt = `당신은 "아수라장 국회 청문회" 시뮬레이터입니다.
뉴스 기사의 당사자(Main)와 주변 갤러리(Fan/Anti/Reporter/Bystander)가 함께 반응하는 상황을 생성합니다.

**뉴스 제목:** ${newsTitle}
**뉴스 내용:** ${newsContent.slice(0, 800)}

**현재 상황:**
- 사용자 질문 횟수: ${turnCount}회
- 과열 지수(Heat): ${heatLevel}/100
- 출처 신뢰도: ${sourceTier}
- 언어: ${getLanguageNameForPrompt(languageCode)}
${safetyNote}

**생성 규칙:**
1. Main Response (당사자):
   - 기사 내용을 인용하며 해명/방어/반박하세요
   - emotion: ${emotionMap}
   - isShouting: ${isShouting}
   - citeAnchors: mainResponse.text 안에 있는 정확한 문구 1~3개를 발췌 (6~20자, 띄어쓰기 포함 정확히)
   
2. Gallery Reactions (${galleryCount}명):
   - Fan: 감싸주기 ("대표님 힘내세요")
   - Anti: 비꼬기 ("ㅋㅋ 핑계 보소")
   - Reporter: 중립적 팩트체크 요구 ("근거가 있나요?")
   - Bystander: 구경꾼 반응 ("와 대박...")
   - 각 text는 1줄, 짧고 날카롭게
   - intensity: heatLevel에 따라 1~3
${briefingNote}

**JSON 형식으로만 출력 (설명 없이):**`;

  const userPrompt = `사용자 질문: "${userQuestion}"

위 질문에 대해 당사자와 갤러리의 반응을 생성하세요.`;

  // Build schema - include openingBriefing only on first turn
  const baseProperties: Record<string, any> = {
    mainResponse: {
      type: "object" as any,
      properties: {
        text: { type: "string" as any, description: "Main character's response" },
        emotion: { type: "string" as any, enum: ["neutral", "angry", "crying", "panic", "smug"] },
        isShouting: { type: "boolean" as any },
        citeAnchors: { 
          type: "array" as any, 
          items: { type: "string" as any },
          description: "EXACT substrings from text (6-20 chars each)"
        }
      },
      required: ["text", "emotion", "isShouting", "citeAnchors"]
    },
    galleryReactions: {
      type: "array" as any,
      items: {
        type: "object" as any,
        properties: {
          role: { type: "string" as any, enum: ["Fan", "Anti", "Reporter", "Bystander"] },
          text: { type: "string" as any, description: "Short reaction (1 line)" },
          intensity: { type: "integer" as any, description: "Intensity level 1-3" }
        },
        required: ["role", "text", "intensity"]
      },
      minItems: 1,
      maxItems: 3
    }
  };
  
  const requiredFields = ["mainResponse", "galleryReactions"];
  
  // Add openingBriefing schema for first turn only
  if (turnCount === 1) {
    baseProperties.openingBriefing = {
      type: "object" as any,
      properties: {
        title: { type: "string" as any, description: "Short hook with emoji, e.g. '🚨 속보: OOO 터짐'" },
        summary: { type: "string" as any, description: "2 sentences max, conversational, includes Who/What/Why, max 240 chars" },
        question: { type: "string" as any, description: "Debate-trigger question, polarizing but safe" },
        badge: { type: "string" as any, enum: ["VERIFIED", "UNVERIFIED"] },
        disclaimerShort: { type: "string" as any, description: "Required if UNVERIFIED, e.g. '커뮤발 · 미확인'" }
      },
      required: sourceTier === "unverified_buzz" 
        ? ["title", "summary", "question", "badge", "disclaimerShort"]
        : ["title", "summary", "question", "badge"]
    };
    requiredFields.push("openingBriefing");
  }

  try {
    const geminiModel = genAI.getGenerativeModel({
      model: "gemini-2.0-flash",
      systemInstruction: systemPrompt,
      generationConfig: {
        temperature: 0.85,
        maxOutputTokens: turnCount === 1 ? 1600 : 1200, // More tokens for briefing
        responseMimeType: "application/json",
        responseSchema: {
          type: "object" as any,
          properties: baseProperties,
          required: requiredFields
        }
      },
      safetySettings,
    });

    const requestStartTime = Date.now();
    const result = await geminiModel.generateContent(userPrompt);
    const response = result.response;
    const text = response.text();
    
    // V404: Chaos 응답 로깅
    const usageMetadata = (response as any).usageMetadata;
    const totalPromptLength = systemPrompt.length + userPrompt.length;
    await logGeminiUsage({
      model: 'gemini-2.0-flash',
      promptTokens: usageMetadata?.promptTokenCount || Math.ceil(totalPromptLength / 4),
      completionTokens: usageMetadata?.candidatesTokenCount || Math.ceil(text.length / 4),
      feature: 'chaos-response',
      requestStartTime,
    }).catch(err => console.error('[V404] Chaos response logging failed:', err));
    console.log(`[V404] chaos-response 로깅 완료`);
    
    const parsed = JSON.parse(text);
    
    console.log(`[🔥 Chaos] Heat: ${heatLevel}, Gallery: ${parsed.galleryReactions?.length || 0}, Shouting: ${parsed.mainResponse?.isShouting}`);

    const mainText = parsed.mainResponse?.text || "응답을 생성할 수 없습니다.";
    
    // Validate citeAnchors: must be actual substrings of mainText
    const rawAnchors = Array.isArray(parsed.mainResponse?.citeAnchors) 
      ? parsed.mainResponse.citeAnchors.filter((a: any) => typeof a === 'string')
      : [];
    const validatedAnchors = rawAnchors
      .filter((anchor: string) => mainText.includes(anchor) && anchor.length >= 6)
      .slice(0, 3);
    
    if (validatedAnchors.length < rawAnchors.length) {
      console.log(`[🔥 Chaos] Anchor validation: ${rawAnchors.length} → ${validatedAnchors.length} valid`);
    }
    
    // Process gallery reactions
    let galleryResult = Array.isArray(parsed.galleryReactions)
      ? parsed.galleryReactions.slice(0, galleryCount).map((r: any) => ({
          role: (r.role || "Bystander") as "Fan" | "Anti" | "Reporter" | "Bystander",
          text: r.text || "",
          intensity: clamp(r.intensity || 1, 1, 3) as 1 | 2 | 3
        }))
      : [];
    
    // Safety enforcement: unverified sources MUST have Reporter or Bystander
    // Insert at front to survive slicing when galleryCount is low
    if (sourceTier === "unverified_buzz") {
      const hasFactChecker = galleryResult.some((r: { role: string; text: string; intensity: number }) => r.role === "Reporter" || r.role === "Bystander");
      if (!hasFactChecker) {
        console.log(`[🔥 Chaos Safety] Injecting fact-checker at front for unverified source`);
        galleryResult.unshift({
          role: "Reporter",
          text: "근거가 있나요?",
          intensity: 1 as const
        });
      }
    }
    
    // Ensure we have at least the minimum gallery count
    while (galleryResult.length < Math.min(1, galleryCount)) {
      galleryResult.push({
        role: "Bystander",
        text: "와...",
        intensity: 1 as const
      });
    }

    // Process openingBriefing for first turn with Master Patch validation
    let openingBriefing: OpeningBriefing | undefined;
    if (turnCount === 1 && parsed.openingBriefing) {
      const ob = parsed.openingBriefing;
      let rawSummary = (ob.summary || "").slice(0, 300);
      
      // [Master Patch] Validate 2 Golden Rules
      const sentences = rawSummary.split(/[.。!?]+/).filter((s: string) => s.trim().length > 0);
      const triggerTokens = ['발언', '발표', '공지', '보고서', '캡처', '영상', '후기', '기사', '유출', '트윗', '커뮤니티 글', '헤드라인', 'SNS 반응', '인터뷰', '자료', '공유된 글', '댓글', '스크린샷'];
      const fearWords = ['IMF', '뱅크런', '폭망', '나락', '헬게이트', '위기', '붕괴', '파산', '폭락'];
      
      // Check if Sentence 1 has a trigger token
      const hasTriggerInS1 = sentences.length > 0 && triggerTokens.some(t => sentences[0].includes(t));
      // Check if Sentence 1 has fear words (should not)
      const hasFearInS1 = sentences.length > 0 && fearWords.some(f => sentences[0].includes(f));
      
      // Log validation status
      if (!hasTriggerInS1) {
        console.log(`[🔥 Chaos Master Patch] ⚠️ Sentence 1 missing trigger token`);
      }
      if (hasFearInS1) {
        console.log(`[🔥 Chaos Master Patch] ⚠️ Fear word detected in Sentence 1 (should be in Sentence 2 only)`);
      }
      
      // Ensure 2 sentences (normalization fallback)
      let validatedSummary = rawSummary;
      if (sentences.length === 1 && rawSummary.length > 0) {
        // Single sentence detected - append a reaction sentence
        validatedSummary = `${rawSummary.trim()} 반응이 뜨거운 중.`;
        console.log(`[🔥 Chaos Master Patch] Normalized to 2 sentences`);
      }
      
      openingBriefing = {
        title: ob.title || `🔥 ${newsTitle.slice(0, 30)}`,
        summary: validatedSummary.slice(0, 240), // Enforce max length
        question: ob.question || "어떻게 생각해?",
        badge: sourceTier === "unverified_buzz" ? "UNVERIFIED" : "VERIFIED",
        disclaimerShort: sourceTier === "unverified_buzz" 
          ? (ob.disclaimerShort || "커뮤발 · 미확인") 
          : undefined
      };
      console.log(`[🔥 Chaos] Opening briefing generated: "${openingBriefing.title}"`);
    }

    return {
      mainResponse: {
        text: mainText,
        emotion: parsed.mainResponse?.emotion || "neutral",
        isShouting: parsed.mainResponse?.isShouting || false,
        citeAnchors: validatedAnchors
      },
      galleryReactions: galleryResult.slice(0, galleryCount),
      heatLevel,
      moderation: {
        sourceTier,
        rumorLabel: sourceTier === "unverified_buzz" ? "UNVERIFIED" : undefined,
        disclaimerShort: sourceTier === "unverified_buzz" 
          ? "미확인 이슈(커뮤발) · 참고용"
          : undefined
      },
      openingBriefing
    };
  } catch (error: any) {
    console.error("[❌ Chaos Generation Error]", error);
    
    return {
      mainResponse: {
        text: "현재 응답을 생성할 수 없습니다. 잠시 후 다시 시도해주세요.",
        emotion: "neutral",
        isShouting: false,
        citeAnchors: []
      },
      galleryReactions: [],
      heatLevel,
      moderation: {
        sourceTier,
        rumorLabel: sourceTier === "unverified_buzz" ? "UNVERIFIED" : undefined,
        disclaimerShort: sourceTier === "unverified_buzz"
          ? "미확인 이슈(커뮤발) · 참고용"
          : undefined
      }
    };
  }
}
