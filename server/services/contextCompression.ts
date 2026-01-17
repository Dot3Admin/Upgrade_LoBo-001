/**
 * V521.0: Context Compression System
 * 
 * 긴 소설 생성을 위한 문맥 압축 로직
 * - 이전 씬들: 3~5줄로 요약
 * - 직전 씬: 마지막 10~20문장만 보존
 * - 토큰 최적화: 전체 3,000 토큰 미만 유지
 */

const MAX_CONTEXT_TOKENS = 3000;
const CHARS_PER_TOKEN = 4;
const MAX_CONTEXT_CHARS = MAX_CONTEXT_TOKENS * CHARS_PER_TOKEN;
const LAST_SENTENCES_COUNT = 15;

export interface SceneData {
  sceneNumber: number;
  content: string;
  summary?: string;
  timestamp?: number;
}

export interface CompressedContext {
  summaries: string;
  recentContext: string;
  totalChars: number;
  totalEstimatedTokens: number;
}

/**
 * 텍스트에서 마지막 N개 문장 추출
 */
export function extractLastSentences(text: string, count: number = LAST_SENTENCES_COUNT): string {
  if (!text || text.trim().length === 0) return '';
  
  const sentencePattern = /[.!?。！？][\s\n]+/g;
  const sentences: string[] = [];
  let lastIndex = 0;
  let match;
  
  while ((match = sentencePattern.exec(text)) !== null) {
    sentences.push(text.slice(lastIndex, match.index + 1).trim());
    lastIndex = match.index + match[0].length;
  }
  
  const remaining = text.slice(lastIndex).trim();
  if (remaining.length > 0) {
    sentences.push(remaining);
  }
  
  if (sentences.length === 0) {
    return text.slice(-2000);
  }
  
  const lastSentences = sentences.slice(-count);
  return lastSentences.join(' ');
}

/**
 * 빠른 요약 (AI 호출 없이 텍스트 압축)
 */
export function quickSummarize(sceneContent: string, sceneNumber: number, maxChars: number = 400): string {
  if (!sceneContent || sceneContent.trim().length === 0) {
    return `Scene ${sceneNumber}: (내용 없음)`;
  }
  
  const firstPart = sceneContent.slice(0, maxChars / 2);
  const lastPart = sceneContent.slice(-maxChars / 2);
  
  const dialoguePattern = /\[[^\]]+\]\s*[""][^""]+[""]/g;
  const dialogues = sceneContent.match(dialoguePattern) || [];
  const keyDialogues = dialogues.slice(0, 3).join('\n');
  
  return `[Scene ${sceneNumber} 요약]
시작: ${firstPart.slice(0, 200)}...
핵심 대사: ${keyDialogues || '(대화 없음)'}
끝: ...${lastPart.slice(-200)}`;
}

/**
 * 씬 내용을 3~5줄로 요약 (빠른 텍스트 압축)
 */
export function summarizeScene(sceneContent: string, sceneNumber: number): string {
  if (!sceneContent || sceneContent.trim().length === 0) {
    return `Scene ${sceneNumber}: (내용 없음)`;
  }
  
  if (sceneContent.length < 500) {
    return `Scene ${sceneNumber}: ${sceneContent.slice(0, 300)}...`;
  }
  
  return quickSummarize(sceneContent, sceneNumber);
}

/**
 * 메시지 배열에서 씬 데이터 추출
 * V521.1: 더 넓은 조건으로 assistant 메시지 캡처
 */
export function extractScenesFromMessages(messages: Array<{
  content: string;
  senderType?: string;
  agentName?: string;
  createdAt?: number;
}>): SceneData[] {
  const scenes: SceneData[] = [];
  let currentSceneNumber = 1;
  
  // V521.5: 인덱스 기반 + 콘텐츠 길이 기반 하이브리드 감지
  // 대화 패턴: user, AI, user, AI, ... (홀수 인덱스는 AI 응답 가능성 높음)
  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    if (!msg.content || msg.content.trim().length === 0) {
      continue;
    }
    
    // AI 응답 판별 (다중 조건 OR)
    const isExplicitAI = msg.senderType === 'agent' || msg.senderType === 'assistant' || !!msg.agentName;
    const isLongContent = msg.content.length > 200; // 200자 이상이면 AI 가능성
    const isOddIndex = i % 2 === 1; // 홀수 인덱스 = AI 응답 패턴
    const isNotExplicitUser = msg.senderType !== 'user';
    
    // AI 메시지 조건: 명시적 AI OR (긴 콘텐츠 AND 홀수 인덱스) OR (비-명시적-사용자 AND 200자 이상)
    const isAIMessage = isExplicitAI || (isLongContent && isOddIndex) || (isNotExplicitUser && isLongContent);
    
    if (!isAIMessage) {
      continue;
    }
    
    // Scene 마커가 있으면 해당 번호 사용
    const sceneMatch = msg.content.match(/Scene\s*(\d+)/i);
    if (sceneMatch) {
      currentSceneNumber = parseInt(sceneMatch[1], 10);
    }
    
    scenes.push({
      sceneNumber: currentSceneNumber,
      content: msg.content,
      timestamp: msg.createdAt
    });
    
    console.log(`[🗜️ V521.5] Scene ${currentSceneNumber} 캡처: ${msg.content.length} chars (idx:${i})`);
    currentSceneNumber++;
  }
  
  console.log(`[🗜️ V521.1] extractScenesFromMessages: ${messages.length} messages → ${scenes.length} scenes`);
  
  return scenes;
}

/**
 * 전체 문맥 압축 - 핵심 함수
 */
export async function compressContext(
  scenes: SceneData[],
  _useAISummary: boolean = false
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
  
  if (scenes.length === 1) {
    result.recentContext = extractLastSentences(scenes[0].content, LAST_SENTENCES_COUNT);
    result.totalChars = result.recentContext.length;
    result.totalEstimatedTokens = Math.ceil(result.totalChars / CHARS_PER_TOKEN);
    return result;
  }
  
  const lastScene = scenes[scenes.length - 1];
  result.recentContext = extractLastSentences(lastScene.content, LAST_SENTENCES_COUNT);
  
  const previousScenes = scenes.slice(0, -1);
  const summaryParts: string[] = [];
  
  for (const scene of previousScenes) {
    if (scene.summary) {
      summaryParts.push(scene.summary);
    } else {
      const summary = quickSummarize(scene.content, scene.sceneNumber);
      summaryParts.push(summary);
    }
  }
  
  result.summaries = summaryParts.join('\n\n');
  result.totalChars = result.summaries.length + result.recentContext.length;
  result.totalEstimatedTokens = Math.ceil(result.totalChars / CHARS_PER_TOKEN);
  
  if (result.totalChars > MAX_CONTEXT_CHARS) {
    console.log(`[🗜️ V521.0] 토큰 초과 (${result.totalEstimatedTokens}), 추가 압축 진행`);
    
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
 * V521.1: currentUserMessage 파라미터 추가
 */
export function buildCompressedConversationHistory(
  compressed: CompressedContext,
  currentUserMessage?: string
): Array<{ role: 'user' | 'assistant'; content: string; speaker?: string }> {
  const history: Array<{ role: 'user' | 'assistant'; content: string; speaker?: string }> = [];
  
  if (compressed.summaries && compressed.summaries.length > 0) {
    history.push({
      role: 'assistant',
      content: `[📚 이전 스토리 요약]\n${compressed.summaries}`,
      speaker: 'Story Context'
    });
  }
  
  if (compressed.recentContext && compressed.recentContext.length > 0) {
    history.push({
      role: 'assistant', 
      content: `[📖 직전 장면 (문체 참고용)]\n${compressed.recentContext}`,
      speaker: 'Recent Scene'
    });
  }
  
  if (currentUserMessage) {
    history.push({
      role: 'user',
      content: currentUserMessage,
      speaker: '사용자'
    });
  }
  
  return history;
}
