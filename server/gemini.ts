import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from "@google/generative-ai";
import type { AgentHumor } from "@shared/schema";
import { buildHumorTonePrompt, type ContextType } from "./utils/HumorToneController.js";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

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
    model = "gemini-2.0-flash",
    // 🌡️ Grounding 최적화를 위한 높은 temperature (Google 권장사항)
    // Google Search 결과를 유연하게 통합하고 캐릭터 말투에 맞게 표현
    temperature = 1.0,  // 0.5 → 1.0 (Grounding 최적화)
    maxOutputTokens = 4096,
    topP = 0.95,        // 0.75 → 0.95 (더 creative)
    topK = 40,          // 20 → 40 (more variety)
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
    // 🌐 Google Search Tool 활성화 (최신 정보 접근)
    // @ts-ignore - googleSearch 타입이 SDK 버전에 따라 다를 수 있음
    tools: [{ googleSearch: {} }],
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

  // 채팅 세션 시작 (tools를 startChat에도 전달해야 SDK가 실제로 사용함)
  const chat = geminiModel.startChat({
    history,
    // @ts-ignore - googleSearch 타입이 SDK 버전에 따라 다를 수 있음
    tools: [{ googleSearch: {} }],
  });

  // 메시지 전송 및 응답 받기
  const result = await chat.sendMessage(lastMessage.parts);
  const response = result.response;
  
  // 🔍 DEBUG: 응답 텍스트 확인
  let responseText = response.text();
  console.log(`[🤖 GEMINI RESPONSE] Original Length: ${responseText.length} chars`);
  
  // 🧹 tool_code, thought 블록 제거 (Gemini가 Google Search를 텍스트로 노출할 때)
  const originalText = responseText;
  const originalLength = responseText.length;
  responseText = responseText
    .replace(/^tool_code\s*/m, '')  // tool_code 헤더 제거
    .replace(/^thought\s*/m, '')    // thought 헤더 제거
    .replace(/^print\(google_search\.search\(queries=.*?\)\)\s*/gm, '')  // tool invocation 제거
    .replace(/^Here's a plan:\s*/m, '')  // 계획 헤더 제거
    .replace(/^\d+\.\s+\*\*[^*]+\*\*:.*$/gm, '')  // 계획 항목 제거 (예: "1. **Federal Reserve:**...")
    .replace(/^\d+\.\s+\*\*[^*]+\*\*:.*$/gm, '')  // 계획 항목 제거 (중복 체크)
    .trim();
  
  const removedCharsCount = originalLength - responseText.length;
  if (removedCharsCount > 0) {
    console.log(`[🧹 CLEANED] Removed tool invocation artifacts: ${originalLength} → ${responseText.length} chars (${removedCharsCount} chars removed)`);
  }
  
  if (responseText.length === 0) {
    console.error(`[❌ EMPTY RESPONSE] Gemini returned empty text!`);
    console.error(`[❌ RESPONSE DEBUG]`, JSON.stringify({
      candidates: (response as any).candidates,
      promptFeedback: (response as any).promptFeedback
    }, null, 2));
  }
  
  // 🔍 DEBUG: Google Search 사용 여부 확인 및 출처 추출
  const candidates = (response as any).candidates;
  let sourcesData: { chunks: Array<{ title: string; url: string }>, supports: Array<{ startIndex: number, endIndex: number, text: string, chunkIndices: number[] }> } | undefined;
  
  if (candidates && candidates[0]) {
    const groundingMetadata = candidates[0].groundingMetadata;
    if (groundingMetadata) {
      console.log(`[🌐 GOOGLE SEARCH USED] ${groundingMetadata.webSearchQueries?.length || 0} queries`);
      console.log(`[🌐 SEARCH QUERIES]`, groundingMetadata.webSearchQueries);
      
      // 출처 청크 추출
      const chunks = groundingMetadata.groundingChunks
        ?.filter((chunk: any) => chunk.web && chunk.web.uri)
        .map((chunk: any) => ({
          title: chunk.web.title || chunk.web.uri || 'Source',
          url: chunk.web.uri
        })) || [];
      
      // 텍스트 세그먼트 → 출처 매핑 추출
      let supports = groundingMetadata.groundingSupports
        ?.map((support: any) => ({
          startIndex: support.segment?.startIndex || 0,
          endIndex: support.segment?.endIndex || 0,
          text: support.segment?.text || '',
          chunkIndices: support.groundingChunkIndices || []
        }))
        .filter((s: any) => s.text && s.chunkIndices.length > 0) || [];
      
      // 🔄 supports offset 재조정 및 검증
      if (supports.length > 0) {
        // 1단계: tool_code/thought 제거로 인한 offset 재조정
        if (removedCharsCount > 0) {
          supports = supports.map((support: any) => ({
            ...support,
            startIndex: Math.max(0, support.startIndex - removedCharsCount),
            endIndex: Math.max(0, support.endIndex - removedCharsCount)
          }));
          console.log(`[🔄 OFFSET SHIFT] All ${supports.length} supports shifted by -${removedCharsCount} chars`);
        }
        
        // 2단계: 메시지 길이 기준 검증 및 필터링 (항상 수행)
        const validSupports = supports.filter((s: any) => s.endIndex <= responseText.length);
        const invalidCount = supports.length - validSupports.length;
        
        if (invalidCount > 0) {
          console.log(`[⚠️ SUPPORTS VALIDATION] ${supports.length} → ${validSupports.length} supports (removed ${invalidCount} out-of-range, text length: ${responseText.length})`);
          supports = validSupports;
        }
      }
      
      if (chunks.length > 0) {
        sourcesData = { chunks, supports };
        console.log(`[📰 SOURCES EXTRACTED] ${chunks.length} chunks, ${supports.length} segments`);
        console.log(`[📰 SUPPORTS DETAIL]`, JSON.stringify(supports.map((s: any) => ({
          range: `${s.startIndex}-${s.endIndex}`,
          text: s.text.substring(0, 50) + (s.text.length > 50 ? '...' : ''),
          chunks: s.chunkIndices
        })), null, 2));
      }
    } else {
      console.log(`[⚠️ NO GOOGLE SEARCH] Model did not use Google Search for this query`);
    }
  }
  
  return {
    text: responseText,
    sources: sourcesData
  };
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
    model = "gemini-2.0-flash",
    // 🌡️ Grounding 최적화를 위한 높은 temperature (Google 권장사항)
    // Google Search 결과를 유연하게 통합하고 캐릭터 말투에 맞게 표현
    temperature = 1.0,  // 0.5 → 1.0 (Grounding 최적화)
    maxOutputTokens = 4096,
    topP = 0.95,        // 0.75 → 0.95 (더 creative)
    topK = 40,          // 20 → 40 (more variety)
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
      // 🌐 Google Search Tool 활성화 (최신 정보 접근)
      // @ts-ignore - googleSearch 타입이 SDK 버전에 따라 다를 수 있음
      tools: [{ googleSearch: {} }],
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

    // 채팅 세션 시작 (tools를 startChat에도 전달해야 SDK가 실제로 사용함)
    const chat = geminiModel.startChat({
      history,
      // @ts-ignore - googleSearch 타입이 SDK 버전에 따라 다를 수 있음
      tools: [{ googleSearch: {} }],
    });

    // 스트리밍 응답 (재시도 성공 시 반환)
    return await chat.sendMessageStream(lastMessage.parts);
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
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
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
    model = "gemini-2.0-flash",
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

    const result = await geminiModel.generateContent(userPrompt);
    const response = result.response;
    const text = response.text();

    // JSON 파싱
    const parsedData = JSON.parse(text);
    return parsedData as T;
  } catch (error: any) {
    console.error("[Gemini Structured Response Error]", error);
    throw new Error(`Gemini structured response error: ${error.message || "Unknown error"}`);
  }
}
