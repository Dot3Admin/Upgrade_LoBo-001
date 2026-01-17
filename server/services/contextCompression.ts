/**
 * V521.0: Context Compression System
 * 
 * 긴 소설 생성을 위한 문맥 압축 로직
 * - 이전 씬들: AI가 3~5줄로 요약
 * - 직전 씬: 마지막 10~20문장만 보존
 * - 토큰 최적화: 전체 3,000 토큰 미만 유지
 */


const MAX_CONTEXT_TOKENS = 3000;
const CHARS_PER_TOKEN = 4; // 한글 기준 대략적 추정
const MAX_CONTEXT_CHARS = MAX_CONTEXT_TOKENS * CHARS_PER_TOKEN;
const LAST_SENTENCES_COUNT = 15; // 직전 문맥에서 유지할 문장 수

export interface SceneData {
  sceneNumber: number;
  content: string;
  summary?: string;
  timestamp?: number;
}

export interface CompressedContext {
  summaries: string;           // 이전 씬들의 요약
  recentContext: string;       // 직전 씬의 마지막 10-20문장
  totalChars: number;
  totalEstimatedTokens: number;
}

/**
 * 텍스트에서 마지막 N개 문장 추출
 */
export function extractLastSentences(text: string, count: number = LAST_SENTENCES_COUNT): string {
  if (!text || text.trim().length === 0) return '';
  
  // 문장 구분자: 마침표, 물음표, 느낌표 + 공백 또는 줄바꿈
  const sentencePattern = /[.!?。！？][\s\n]+/g;
  const sentences: string[] = [];
  let lastIndex = 0;
  let match;
  
  while ((match = sentencePattern.exec(text)) !== null) {
    sentences.push(text.slice(lastIndex, match.index + 1).trim());
    lastIndex = match.index + match[0].length;
  }
  
  // 마지막 문장 (구분자 없이 끝나는 경우)
  const remaining = text.slice(lastIndex).trim();
  if (remaining.length > 0) {
    sentences.push(remaining);
  }
  
  // 최소 문장이 없으면 전체 텍스트의 마지막 부분 반환
  if (sentences.length === 0) {
    return text.slice(-2000);
  }
  
  // 마지막 N개 문장 반환
  const lastSentences = sentences.slice(-count);
  return lastSentences.join(' ');
}

/**
 * 씬 내용을 3~5줄로 요약 (빠른 텍스트 압축)
 * AI 호출 없이 핵심 내용 추출
 */
export function summarizeScene(sceneContent: string, sceneNumber: number): string {
  if (!sceneContent || sceneContent.trim().length === 0) {
    return `Scene ${sceneNumber}: (내용 없음)`;
  }
  
  // 이미 짧은 경우 요약 불필요
  if (sceneContent.length < 500) {
    return `Scene ${sceneNumber}: ${sceneContent.slice(0, 300)}...`;
  }
  
  // 빠른 요약 사용
  return quickSummarize(sceneContent, sceneNumber);
}

/**
 * 빠른 요약 (AI 호출 없이 텍스트 압축)
 * AI 요약이 너무 오래 걸리는 경우 사용
 */
export function quickSummarize(sceneContent: string, sceneNumber: number, maxChars: number = 400): string {
  if (!sceneContent || sceneContent.trim().length === 0) {
    return `Scene ${sceneNumber}: (내용 없음)`;
  }
  
  // 첫 부분과 마지막 부분 추출
  const firstPart = sceneContent.slice(0, maxChars / 2);
  const lastPart = sceneContent.slice(-maxChars / 2);
  
  // 대화 라인 추출 (주요 내용 파악에 도움)
  const dialoguePattern = /\[[^\]]+\]\s*[""][^""]+[""]/g;
  const dialogues = sceneContent.match(dialoguePattern) || [];
  const keyDialogues = dialogues.slice(0, 3).join('\n');
  
  return `[Scene ${sceneNumber} 요약]
시작: ${firstPart.slice(0, 200)}...
핵심 대사: ${keyDialogues || '(대화 없음)'}
끝: ...${lastPart.slice(-200)}`;
}

/**
 * 메시지 배열에서 씬 데이터 추출
 */
export function extractScenesFromMessages(messages: Array<{
  content: string;
  senderType?: string;
  agentName?: string;
  createdAt?: number;
}>): SceneData[] {
  const scenes: SceneData[] = [];
  let currentSceneNumber = 1;
  
  for (const msg of messages) {
    // AI 응답만 씬으로 간주 (assistant/agent 메시지)
    const isAIMessage = msg.senderType === 'agent' || 
                        msg.senderType === 'assistant' || 
                        !!msg.agentName;
    
    if (!isAIMessage || !msg.content || msg.content.trim().length === 0) {
      continue;
    }
    
    // Scene 번호 패턴 감지
    const sceneMatch = msg.content.match(/Scene\s*(\d+)/i);
    if (sceneMatch) {
      currentSceneNumber = parseInt(sceneMatch[1], 10);
    }
    
    scenes.push({
      sceneNumber: currentSceneNumber,
      content: msg.content,
      timestamp: msg.createdAt
    });
    
    currentSceneNumber++;
  }
  
  return scenes;
}

/**
 * 전체 문맥 압축 - 핵심 함수
 * 
 * @param scenes - 모든 씬 데이터
 * @param useAISummary - AI 요약 사용 여부 (false면 빠른 요약 사용)
 * @returns 압축된 문맥
 */
export async function compressContext(
  scenes: SceneData[],
  useAISummary: boolean = false
): Promise<CompressedContext> {
  if (!scenes || scenes.length === 0) {
    return {
      summaries: '',
      recentContext: '',
      totalChars: 0,
      totalEstimatedTokens: 0
    };
  }
  
  const result: CompressedContext = {
    summaries: '',
    recentContext: '',
    totalChars: 0,
    totalEstimatedTokens: 0
  };
  
  // 씬이 1개만 있으면 압축 불필요
  if (scenes.length === 1) {
    result.recentContext = extractLastSentences(scenes[0].content, LAST_SENTENCES_COUNT);
    result.totalChars = result.recentContext.length;
    result.totalEstimatedTokens = Math.ceil(result.totalChars / CHARS_PER_TOKEN);
    return result;
  }
  
  // 마지막 씬은 직전 문맥으로 사용
  const lastScene = scenes[scenes.length - 1];
  result.recentContext = extractLastSentences(lastScene.content, LAST_SENTENCES_COUNT);
  
  // 이전 씬들은 요약
  const previousScenes = scenes.slice(0, -1);
  const summaryParts: string[] = [];
  
  for (const scene of previousScenes) {
    // 이미 요약이 있으면 사용
    if (scene.summary) {
      summaryParts.push(scene.summary);
    } else if (useAISummary) {
      // AI 요약 (시간이 걸림)
      const summary = await summarizeScene(scene.content, scene.sceneNumber);
      summaryParts.push(summary);
    } else {
      // 빠른 요약 (즉시 처리)
      const summary = quickSummarize(scene.content, scene.sceneNumber);
      summaryParts.push(summary);
    }
  }
  
  result.summaries = summaryParts.join('\n\n');
  result.totalChars = result.summaries.length + result.recentContext.length;
  result.totalEstimatedTokens = Math.ceil(result.totalChars / CHARS_PER_TOKEN);
  
  // 토큰 제한 초과 시 추가 압축
  if (result.totalChars > MAX_CONTEXT_CHARS) {
    console.log(`[🗜️ V521.0] 토큰 초과 (${result.totalEstimatedTokens}), 추가 압축 진행`);
    
    // 요약 부분 압축 (가장 오래된 씬부터 더 짧게)
    const allowedSummaryChars = MAX_CONTEXT_CHARS - result.recentContext.length - 200;
    if (result.summaries.length > allowedSummaryChars) {
      result.summaries = result.summaries.slice(-allowedSummaryChars);
      result.summaries = '[...이전 내용 생략...]\n\n' + result.summaries;
    }
    
    result.totalChars = result.summaries.length + result.recentContext.length;
    result.totalEstimatedTokens = Math.ceil(result.totalChars / CHARS_PER_TOKEN);
  }
  
  console.log(`[🗜️ V521.0] 문맥 압축 완료: ${scenes.length} scenes → ${result.totalEstimatedTokens} tokens`);
  
  return result;
}

/**
 * conversationHistory 형식으로 압축된 문맥 변환
 */
export function buildCompressedConversationHistory(
  compressed: CompressedContext,
  currentUserMessage?: string
): Array<{ role: 'user' | 'assistant'; content: string; speaker?: string }> {
  const history: Array<{ role: 'user' | 'assistant'; content: string; speaker?: string }> = [];
  
  // 이전 씬 요약을 시스템 컨텍스트로 추가
  if (compressed.summaries && compressed.summaries.length > 0) {
    history.push({
      role: 'assistant',
      content: `[📚 이전 스토리 요약]\n${compressed.summaries}`,
      speaker: 'Story Context'
    });
  }
  
  // 직전 씬의 마지막 부분을 최근 문맥으로 추가
  if (compressed.recentContext && compressed.recentContext.length > 0) {
    history.push({
      role: 'assistant', 
      content: `[📖 직전 장면 (문체 참고용)]\n${compressed.recentContext}`,
      speaker: 'Recent Scene'
    });
  }
  
  // 현재 사용자 메시지
  if (currentUserMessage) {
    history.push({
      role: 'user',
      content: currentUserMessage,
      speaker: '사용자'
    });
  }
  
  return history;
}

/**
 * 메시지 배열에서 직접 압축된 문맥 생성 (편의 함수)
 */
export async function compressMessagesForContext(
  messages: Array<{
    content: string;
    senderType?: string;
    agentName?: string;
    createdAt?: number;
  }>,
  currentUserMessage?: string,
  useAISummary: boolean = false
): Promise<Array<{ role: 'user' | 'assistant'; content: string; speaker?: string }>> {
  const scenes = extractScenesFromMessages(messages);
  const compressed = await compressContext(scenes, useAISummary);
  return buildCompressedConversationHistory(compressed, currentUserMessage);
}
