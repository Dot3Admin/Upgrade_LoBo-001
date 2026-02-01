import type { Express } from "express";
import reportRoutes from "./reportRoutes";
import { createServer, type Server } from "http";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import sharp from "sharp";
import { storage } from "./storage";
import { cache } from "./cache";
import { setupAuth, isAuthenticated } from "./auth";
import { isAdmin } from "./middleware/isAdmin";
import { setupAdminRoutes } from "./admin";
import { cardLayoutRouter } from "./cardLayoutRouter";
import { generateChatResponse, analyzeDocument, extractTextFromFile, suggestCharacters, suggestCharacterVariations, getRecommendationHistory, saveRecommendationHistory, clearRecommendationHistory, selectAgentsForQuestion, removeRhythmTags, extractRoleEssence, OPENAI_DISABLED } from "./openai";
import { generateGeminiFunctionCallingResponse } from "./geminiAgentOrchestrator";
import { 
  summarizeText, 
  analyzeSentiment, 
  extractKeywords, 
  analyzeImage, 
  generateImage, 
  transcribeAudio, 
  analyzeDocumentSmart, 
  detectLanguage, 
  translateText 
} from "./ai-services";
import { messageQueue } from "./messageQueue";
import { AgentOrchestrator } from "./agentOrchestrator";
import { sseClients, getNextEventId, broadcastGroupChatMessage, broadcastMessageSourcesUpdate, registerWatchCancelCallback, getSseClientCount, type SSEClient } from "./broadcast";
import { generateRelationshipMatrix, CharacterInfo } from "./relationshipMatrix";
import { createAssistantForRoom, appendMessageToThread } from "./assistantManager";
import { createHash } from 'crypto';
import type { Agent, CharacterMetadata } from '@shared/schema';
import { agentDocumentChunks, documents, insertAgentCanonSchema, insertAgentHumorSchema, groupChatAgents, groupChats, guestSessions, guestAnalytics, insertGuestSessionSchema, insertGuestAnalyticsSchema, users, groupChatUserAgentSettings, agentStats, characterSpeakingPatterns, tokenUsage, groupChatMessages, agentCanon, agentHumor, summonAnalytics, summonSessions, ghostUsers, bets, newsOdds, priceHistory, insertGhostUserSchema, insertBetSchema, type GhostUser, type Bet, type NewsOdds, avatarAssets, characterProfiles, provokerItems, messageLikes, shareSnapshots, insertShareSnapshotSchema, summonAuthors, insertSummonAuthorSchema, summonReactions, summonFollows, aiUsageLogs } from '@shared/schema';
import { anonymizeStoryText, extractNameVariationsFromContent } from '@shared/characterAnonymizer';
import { db } from './db';
import { eq, and, desc, sql, gte, lt, isNotNull, like, ne } from 'drizzle-orm';
import { transformResponseForCanonLock } from "./canonLockTransformer";
import { generateSpriteSheet, generateSingleCharacterAvatar, getCharacterAvatarsByAgent, getCharacterAvatarsByGroupChat, getCharacterAvatarUrl, generateAvatarsForGroupChat, type SpriteSheetGenerationRequest } from "./avatarGenerator";
import { smartSplit, shouldSplit, type MessageSegment } from "./utils/textSplitter";
import { getAllPerspectiveAvailability } from "./utils/perspectiveUtils";
import { processDocument, analyzeVisualContent } from "./documentProcessor";
import { optimizeTokenUsage, compressDocumentChunks, filterSystemMessages } from "./tokenOptimizer";
import { GoogleGenerativeAI } from '@google/generative-ai';
import { UAParser } from 'ua-parser-js';
import { getAllNews, getNewsBySection, getCacheStatus, initializeNewsCache, isUpdating, SECTION_NAMES, fetchInternationalNews } from './googleNewsService';
import { aiNewsService } from './services/aiNewsService';
import { translateCharacterNames } from './services/nameTranslationService';
// debateCacheService removed - debate feature disabled
const debateCacheService = {
  get: async () => null,
  save: async () => {},
  clearLanguageLock: () => {}
};

// 🎬 V520.12: 중앙 정수 처리장 - 모든 Scene 응답 텍스트 sanitization
// 어떤 코드 경로를 통해 데이터가 나가든 오염된 텍스트 완벽 차단
const sanitizeSceneContent = (text: string): string => {
  if (!text) return '';
  
  let result = text;
  
  // PERSONAS 마커 및 이후 모든 텍스트 완전 제거
  const personasIndex = result.indexOf('###PERSONAS###');
  if (personasIndex !== -1) {
    const beforePersonas = result.substring(0, personasIndex);
    result = beforePersonas.replace(/\s*\|\|\|\s*$/, '').trim();
  }
  
  return result
    // V520.12: 모든 NARRATOR 패턴 완벽 제거
    .replace(/\*\*\s*⚖️?\s*__NARRATOR__\s*\*\*/gi, '')
    .replace(/\*\*\s*__NARRATOR__\s*\*\*/gi, '')
    .replace(/__NARRATOR__/gi, '')
    .replace(/\*\*\s*NARRATOR\s*\*\*/gi, '')
    .replace(/\[\s*NARRATOR\s*\]/gi, '')
    // V520.12: **[이름]** 볼드 대괄호 패턴 제거
    .replace(/\*\*\s*\[[^\]]+\]\s*\*\*/g, '')
    // V520.12: 줄 시작의 **이름** 역할 헤더 제거
    .replace(/^\*\*[가-힣A-Za-z\s]+\*\*\s*/gm, '')
    // **⚖️ 어떤_텍스트** 형식 완전 제거
    .replace(/^\*\*⚖️[^*]*\*\*\s*/gm, '')
    // [name::icon::role] 메타데이터 제거
    .replace(/^\[?[^:\[\]\n]+::[^:\[\]\n]+::[^:\[\]\n]*\]?\s*/gm, '')
    .replace(/\[([^\[\]]+)::([^\[\]]+)::([^\[\]]*)\]\s*/g, '')
    // 턴 구분자 제거
    .replace(/^\|\|\|\s*/gm, '')
    .replace(/\s*\|\|\|\s*$/gm, '')
    .replace(/\s*\|\|\|/g, '')
    .trim();
};

// 🎬 V520.13: 장르 정규화 함수 - 한국어/영어 장르명을 표준 영어 슬러그로 변환
// 학원물, 오피스, 로맨스 등 어떤 형식으로 들어와도 V520 시스템이 인식
const normalizeGenre = (genre: string | null | undefined): string | null => {
  if (!genre) return null;
  
  const normalized = genre.toLowerCase().trim();
  
  // 한국어 → 영어 슬러그 매핑
  const genreMap: Record<string, string> = {
    // Korean labels
    '로맨스': 'romance',
    '빙의': 'regression',
    '회귀': 'regression',
    '빙의/회귀': 'regression',
    '오피스': 'office',
    '판타지': 'fantasy',
    '학원': 'school',  // V520.18: 학원물 → school (독립 장르)
    '학원물': 'school',
    '코미디': 'comedy',
    '만담': 'comedy',
    '만담/코미디': 'comedy',
    '팬픽': 'fanfic',
    // English slugs (pass through)
    'romance': 'romance',
    'regression': 'regression',
    'office': 'office',
    'fantasy': 'fantasy',
    'comedy': 'comedy',
    'fanfic': 'fanfic',
    'school': 'school',
  };
  
  return genreMap[normalized] || null;
};

// 🎬 V520.13: 창작 장르 여부 확인 (정규화 포함)
const isCreativeGenreNormalized = (genre: string | null | undefined): boolean => {
  const normalized = normalizeGenre(genre);
  if (!normalized) return false;
  // V521.5: 빙의물(possession) 추가 - V520 Visual Narrative 적용
  // V535.0: 기타(other) 추가 - V520 Visual Narrative 적용
  return ['romance', 'possession', 'regression', 'office', 'fantasy', 'comedy', 'fanfic', 'school', 'other'].includes(normalized);
};

// 🔧 V621: Gemini API timeout helper - prevents infinite hangs
const withTimeout = <T>(promise: Promise<T>, timeoutMs: number, operation: string): Promise<T> => {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => {
        reject(new Error(`[TIMEOUT] ${operation} timed out after ${timeoutMs}ms`));
      }, timeoutMs);
    })
  ]);
};

// 🔧 V621: Default Gemini API timeout (30 seconds)
const GEMINI_API_TIMEOUT = 30000;

import { seedTranslations, getTranslations, getAllTranslations, upsertTranslation, deleteTranslation, clearTranslationCache } from './services/translationService';
import { seedCallNAskTemplates } from './templateSeeding';
import { newsAnalysisService } from './services/newsAnalysisService';
import { 
  generateDebateScript, 
  getDrillDownInsights, 
  getOrCreateConversationState,
  clearConversationState,
  type InsightCard 
} from './services/orchestratorService';
import { expandSuggestionChipsTo12 } from './services/characterOrchestrator';
import { slotBasedCasting, harvestEntities, type CandidatePool, PERSPECTIVE_SLOTS } from './search/entityHarvest';
import { searchSymbol } from './services/marketService';
// marketWatcher removed - Google Custom Search costs eliminated
// Stub types and functions
interface MarketOverview {
  mood: string;
  indices: Array<{ name: string; nameKo: string; changePercent: number | null }>;
  spyChangePercent: number | null;
  summary: string;
  summaryKo: string;
}
function getMarketData(): MarketOverview | null { return null; }
function updateMarketData(_data: MarketOverview): void {}
import { 
  getActivePredictionRound, 
  getLatestPredictionRound, 
  voteOnPrediction, 
  getSentimentRatio,
  initializePalantirWatchdog,
  updatePalantirNews,
  getKnowledgeItems 
} from './services/palantirInsightService';
import { translateChatHistory } from './services/palantirTranslationService';
import { analyzeCharacters } from './services/characterAnalyzer';
import { collectEvent, getDashboardData, runDailyAggregation } from './analyticsV2Service';
import type { TrafficQuality, GeoMode } from '@shared/schema';
import { enforcePingPongTurns } from './utils/v49PingPongGuard';
import { 
  isGroupChatCanceled, 
  isWatchRunCanceled, 
  cancelWatchRun, 
  cancelWatchByGroupChatId, 
  registerCacheCleanupCallback,
  checkWatchCancellation,
  WatchCancellationError 
} from './watchCancellation';
import { llmAnalyticsMiddleware, extractLLMAnalytics, type LLMAnalyticsContext } from './middleware/llmAnalytics';
import { validateAdminPath, validateAdminPassword, validateAdminToken, getAdminPath } from './middleware/secretAdminAuth';

// ES 모듈에서 __dirname 대체
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 🚫 Phase 1: 서버 중복 방지 시스템 (Critical)
const processedTurnIds = new Set<string>();

// 🎨 ChatGPT 재현 프롬프트 생성 함수
function generateReproPrompt(partType: string, userPrompt: string, styleGuide: string, emotionHint?: string): string {
  const partLabels: Record<string, string> = {
    body: 'BODY BASE ONLY',
    hair: 'HAIR ONLY',
    eyes: 'EYES ONLY',
    mouth: 'MOUTH ONLY',
    accessory: 'ACCESSORY ONLY'
  };
  
  const partDescriptions: Record<string, string> = {
    body: `Create a 64x64 pixel-art sprite of an adult face base (skin only), front-facing, centered, neutral expression.
No hair, no eyes, no mouth, no eyebrows, no accessories—blank face plate with simple shading.`,
    hair: `Create a 64x64 pixel-art sprite of hair style only, front-facing, centered.
No face, no eyes, no background—hair asset only with subtle volume shading.`,
    eyes: `Create a 64x64 pixel-art sprite of eyes only, front-facing, centered.
No face outline, no mouth, no hair—isolated eye pair with ${emotionHint || 'neutral'} expression.
DO NOT draw the rest of the face.`,
    mouth: `Create a 64x64 pixel-art sprite of mouth only, front-facing, centered.
No face outline, no eyes, no nose—isolated mouth with ${emotionHint || 'neutral'} expression.
DO NOT draw the rest of the face.`,
    accessory: `Create a 64x64 pixel-art sprite of accessory only, front-facing, centered.
No face, no body—isolated accessory item with proper perspective.`
  };

  const partLabel = partLabels[partType] || 'ASSET';
  const partDesc = partDescriptions[partType] || `Create a 64x64 pixel-art sprite, front-facing, centered.`;

  return `Cryptopunk pixel art avatar PART: ${partLabel}.
${partDesc}
User description: ${userPrompt}
Style: ${styleGuide} aesthetic, limited palette (8–12 colors), high contrast, chunky pixels, crisp edges, retro game sprite.
Background: pure white or transparent. Single asset, centered with padding.`;
}

// 🚫 사용자 메시지 중복 방지 시스템 (내용 기반)
interface UserMessageEntry {
  userId: string;
  content: string;
  groupChatId: number;
  timestamp: number;
}
const recentUserMessages = new Map<string, UserMessageEntry>();
const MESSAGE_DUPLICATE_WINDOW_MS = 10000; // 🔧 10초로 단축 (락 해제 대기 시간 단축)

// 🎬 V59.0: Watch Mode 스크립트 캐시 (HTTP Fallback용, SSE 누락 시 복구)
interface WatchScriptCache {
  scriptId: string;
  totalTurns: number;
  turns: Array<{
    i: number;
    speakerId: string;
    speakerLabel: string;
    text: string;
    linkedReceiptIds?: number[];
    references?: Array<{ id: number; title: string; url: string; source?: string }>;  // 🎯 V86.0: AI 추론 근거
  }>;
  cadence: { baseMs: number; jitterMs: number };
  createdAt: number;
}
const watchScriptCache = new Map<number, WatchScriptCache>(); // groupChatId → WatchScript
const WATCH_SCRIPT_TTL_MS = 5 * 60 * 1000; // 5분 TTL

// 🎬 V59.0: Watch Mode 중복 실행 방지 guard (groupChatId당 1회만)
const watchModeTriggeredGuard = new Set<number>(); // groupChatId Set

// 🔐 V81.1: Watch Mode 취소 시스템은 watchCancellation.ts에서 관리
// 캐시 정리 콜백 등록 (취소 시 로컬 캐시 정리)
registerCacheCleanupCallback((groupChatId: number) => {
  watchModeTriggeredGuard.delete(groupChatId);
  watchScriptCache.delete(groupChatId);
  console.log(`[V81.1_CACHE_CLEANUP] groupChatId=${groupChatId} - 로컬 캐시 정리 완료`);
});

// 🔐 V60.6: broadcast.ts에 콜백 등록 (clients=0 시 자동 취소)
registerWatchCancelCallback(cancelWatchByGroupChatId);

// ═══════════════════════════════════════════════════════════════════════════════
// 🎯 V60.8: Watch Lease 시스템 - 세션 기반 대화방 격리 (SSE 전역 카운트 대체)
// ═══════════════════════════════════════════════════════════════════════════════
interface WatchLease {
  groupChatId: number;
  leaseId: string;
  issuedAt: number;
}
// 세션 키 → 활성 Lease (guestSessionId 또는 userId 사용)
const activeLeaseBySession = new Map<string, WatchLease>();
const WATCH_LEASE_TTL_MS = 10 * 60 * 1000; // 10분 TTL

// 🎯 새 lease 발급 (Watch 시작 시 호출)
function issueWatchLease(sessionId: string, groupChatId: number): string {
  const leaseId = `lease_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  const lease: WatchLease = { groupChatId, leaseId, issuedAt: Date.now() };
  
  // 기존 lease가 있으면 덮어쓰기 (이전 Watch는 자동 무효화)
  const oldLease = activeLeaseBySession.get(sessionId);
  if (oldLease) {
    console.log(`[WATCH_LEASE_REPLACE] sessionId=${sessionId} oldGroupChatId=${oldLease.groupChatId} → newGroupChatId=${groupChatId}`);
  }
  
  activeLeaseBySession.set(sessionId, lease);
  
  // TTL 후 자동 정리
  setTimeout(() => {
    const currentLease = activeLeaseBySession.get(sessionId);
    if (currentLease && currentLease.leaseId === leaseId) {
      activeLeaseBySession.delete(sessionId);
      console.log(`[WATCH_LEASE_EXPIRED] sessionId=${sessionId} leaseId=${leaseId}`);
    }
  }, WATCH_LEASE_TTL_MS);
  
  console.log(`[WATCH_LEASE_ISSUED] sessionId=${sessionId} groupChatId=${groupChatId} leaseId=${leaseId}`);
  return leaseId;
}

// 🎯 lease 유효성 검사 (Watch 루프 체크포인트에서 호출)
function isLeaseValid(sessionId: string, groupChatId: number, leaseId: string): boolean {
  const currentLease = activeLeaseBySession.get(sessionId);
  if (!currentLease) {
    console.log(`[WATCH_LEASE_INVALID] sessionId=${sessionId} - no active lease`);
    return false;
  }
  if (currentLease.groupChatId !== groupChatId) {
    console.log(`[WATCH_LEASE_INVALID] sessionId=${sessionId} - groupChatId mismatch: current=${currentLease.groupChatId}, expected=${groupChatId}`);
    return false;
  }
  if (currentLease.leaseId !== leaseId) {
    console.log(`[WATCH_LEASE_INVALID] sessionId=${sessionId} - leaseId mismatch: current=${currentLease.leaseId}, expected=${leaseId}`);
    return false;
  }
  return true;
}

// 🎯 lease 명시적 무효화 (새 질문/리셋 시 호출)
function invalidateWatchLease(sessionId: string): void {
  const oldLease = activeLeaseBySession.get(sessionId);
  if (oldLease) {
    activeLeaseBySession.delete(sessionId);
    console.log(`[WATCH_LEASE_INVALIDATED] sessionId=${sessionId} oldGroupChatId=${oldLease.groupChatId}`);
  }
}

// 🎯 세션 ID 추출 헬퍼 (guestToken에서 guestSessionId 조회 또는 userId 사용)
async function getSessionIdForLease(guestToken: string | null, userId: number | null): Promise<string> {
  // 1. Guest 세션이면 guestToken 기반 세션 ID 사용
  if (guestToken) {
    // DB에서 guestSessionId 조회 (guestSessions.token 컬럼 사용)
    try {
      const session = await db.select({ id: guestSessions.id })
        .from(guestSessions)
        .where(eq(guestSessions.token, guestToken))
        .limit(1);
      if (session.length > 0) {
        return `guest_${session[0].id}`;
      }
    } catch (e) {
      // DB 조회 실패 시 fallback
    }
    // fallback: guestToken 자체를 세션 키로 사용
    return `token_${guestToken}`;
  }
  
  // 2. 로그인 사용자면 userId 사용
  if (userId) {
    return `user_${userId}`;
  }
  
  // 3. 익명 (세션 없음) - Watch 시작 불가
  return '';
}

// 🎭 CallNAsk Guest Token 관리 (DB 기반)
const GUEST_TOKEN_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24시간

// 🎯 1단계: 이름 정규화 함수 - 호칭/직책/수식어 제거
function normalizeCharacterName(name: string): string {
  let normalized = name.trim();
  
  // 1. 한국어 호칭 제거 (님, 씨, 선생님, 교수님, 박사님, 여사, 선생, 대표, 회장 등)
  const honorifics = ['님', '씨', '선생님', '교수님', '박사님', '여사', '선생', '대표이사', '대표', '회장', '사장', '부장', '과장', '차장', '팀장', '본부장', '실장'];
  for (const honorific of honorifics) {
    // 끝에서 제거
    if (normalized.endsWith(honorific)) {
      normalized = normalized.slice(0, -honorific.length).trim();
    }
  }
  
  // 2. 직책/수식어 패턴 제거 ("20대 대통령 영부인 김건희" → "김건희")
  // 한국어: "직책 + 이름" 패턴에서 이름만 추출
  const koreanNamePattern = /([가-힣]{2,4})$/; // 끝에 있는 2-4글자 한글 이름
  const koreanMatch = normalized.match(koreanNamePattern);
  if (koreanMatch && normalized.length > koreanMatch[1].length + 2) {
    // 앞에 수식어가 많이 붙어있으면 마지막 이름만 추출
    const potentialName = koreanMatch[1];
    // "김건희", "홍길동" 같은 일반적인 한국 이름 패턴 확인
    if (potentialName.length >= 2 && potentialName.length <= 4) {
      const beforeName = normalized.slice(0, -potentialName.length).trim();
      // 앞에 직책이나 수식어가 있는지 확인 (띄어쓰기나 긴 문구)
      if (beforeName.includes(' ') || beforeName.length > 6) {
        normalized = potentialName;
      }
    }
  }
  
  // 3. 영어 호칭 제거 (Mr., Ms., Dr., Prof., President 등)
  normalized = normalized
    .replace(/^(Mr\.|Mrs\.|Ms\.|Dr\.|Prof\.|President|CEO|Chairman)\s+/gi, '')
    .replace(/\s+(Jr\.|Sr\.|III|IV)$/gi, '');
  
  // 4. 특수문자 및 괄호 내용 제거
  normalized = normalized
    .replace(/\([^)]*\)/g, '') // 괄호와 내용 제거
    .replace(/\[[^\]]*\]/g, '') // 대괄호와 내용 제거
    .replace(/[,\.;:]/g, '')     // 구두점 제거
    .trim();
  
  // 5. 연속 공백을 하나로
  normalized = normalized.replace(/\s+/g, ' ');
  
  console.log(`[🎯 이름 정규화] "${name}" → "${normalized}"`);
  return normalized;
}

// 🎯 이름 유사도 검사 함수 - 정규화 후 부분 일치 확인
function isSimilarName(name1: string, name2: string): boolean {
  const n1 = normalizeCharacterName(name1).toLowerCase();
  const n2 = normalizeCharacterName(name2).toLowerCase();
  
  // 정규화 후 완전 일치
  if (n1 === n2) return true;
  
  // 한쪽이 다른 쪽을 포함
  if (n1.includes(n2) || n2.includes(n1)) return true;
  
  // 공백 제거 후 비교 ("김 건희" vs "김건희")
  const n1NoSpace = n1.replace(/\s+/g, '');
  const n2NoSpace = n2.replace(/\s+/g, '');
  if (n1NoSpace === n2NoSpace) return true;
  if (n1NoSpace.includes(n2NoSpace) || n2NoSpace.includes(n1NoSpace)) return true;
  
  return false;
}




// 🚫 사용자 메시지 중복 체크 함수 (내용 기반)
function isUserMessageDuplicate(userId: string, content: string, groupChatId: number): boolean {
  const now = Date.now();
  const messageKey = `${userId}_${groupChatId}_${content.trim()}`;
  const messageHash = Buffer.from(messageKey).toString('base64').slice(0, 16); // 메모리 효율적 해시
  
  // 기존 메시지 확인
  const existingMessage = recentUserMessages.get(messageHash);
  if (existingMessage && (now - existingMessage.timestamp) < MESSAGE_DUPLICATE_WINDOW_MS) {
    console.log(`🚫 [USER MSG DUPLICATE] 같은 메시지 ${(now - existingMessage.timestamp)/1000}초 전 전송됨`);
    console.log(`🚫 [BLOCKED] userId=${userId}, content="${content.slice(0, 30)}..."`);
    return true;
  }
  
  // 새 메시지 등록
  recentUserMessages.set(messageHash, {
    userId,
    content,
    groupChatId,
    timestamp: now
  });
  
  console.log(`✅ [USER MSG ALLOWED] 새 메시지 등록: "${content.slice(0, 30)}...", key=${messageHash}`);
  return false;
}

// 🚫 turnId 중복 방지 함수 (상세 로깅 강화)
function isAlreadyProcessed(turnId: string): boolean {
  const currentSize = processedTurnIds.size;
  const allTurnIds = Array.from(processedTurnIds).slice(-10); // 최근 10개만 표시
  
  if (processedTurnIds.has(turnId)) {
    console.log(`🚫 [DEDUP BLOCKED] turnId ${turnId} already processed - skipping`);
    console.log(`🚫 [DEDUP STATE] current size: ${currentSize}, recent turnIds: [${allTurnIds.join(', ')}]`);
    return true;
  }
  processedTurnIds.add(turnId);
  console.log(`✅ [DEDUP ADDED] turnId ${turnId} registered for processing (new size: ${currentSize + 1})`);
  console.log(`✅ [DEDUP STATE] recent turnIds: [${allTurnIds.concat(turnId).slice(-10).join(', ')}]`);
  return false;
}

// 🚫 중복 메시지 정리 함수 (메모리 누수 방지)
function cleanupOldUserMessages() {
  const now = Date.now();
  let cleanedCount = 0;
  
  // Map.entries()를 배열로 변환하여 반복
  const entries = Array.from(recentUserMessages.entries());
  for (const [key, entry] of entries) {
    if (now - entry.timestamp > MESSAGE_DUPLICATE_WINDOW_MS * 2) { // 2배 시간 지난 것들 정리
      recentUserMessages.delete(key);
      cleanedCount++;
    }
  }
  
  if (cleanedCount > 0) {
    console.log(`[🧹 USER MSG CLEANUP] ${cleanedCount}개 오래된 메시지 키 정리 (남은: ${recentUserMessages.size}개)`);
  }
}

// 🚫 중복 ID 정리 함수 (메모리 누수 방지)
function cleanupOldTurnIds() {
  if (processedTurnIds.size > 1000) {
    console.log(`[🧹 CLEANUP] processedTurnIds size: ${processedTurnIds.size} - clearing old entries`);
    processedTurnIds.clear();
  }
  cleanupOldUserMessages(); // 사용자 메시지도 함께 정리
}

// 🎯 Architect 권장: scenarioTurns 통일을 위한 헬퍼 함수
function toScenarioTurns(agentId: number, agentName: string, content: string): Array<{
  agentId: number;
  agentName: string;
  content: string;
  order: number;
}> {
  return [{
    agentId,
    agentName,
    content,
    order: 1
  }];
}

// 🌍 V530.2: Country code to language code mapping (server-side authoritative source)
// Supports both base codes and regional variants
const COUNTRY_TO_LANGUAGE: Record<string, string> = {
  // Base country codes
  'kr': 'ko',
  'us': 'en',
  'jp': 'ja',  // 🌍 V530.1: jp → ja (ISO language code)
  'es': 'es',
  'pt': 'pt',
  'br': 'pt',  // Brazil uses Portuguese
  'ph': 'en',  // Philippines uses English (tl/fil also acceptable)
  'cn': 'zh',
  'tw': 'zh',  // Taiwan uses Chinese
  'th': 'th',
  'in': 'hi',
  'ru': 'ru',
  'mx': 'es',  // Mexico uses Spanish
  // Regional variants (jp-JP, ko-KR, etc.)
  'jp-jp': 'ja',
  'ko-kr': 'ko',
  'en-us': 'en',
  'en-gb': 'en',
  'zh-cn': 'zh',
  'zh-tw': 'zh',
  'zh-hant': 'zh',
  'zh-hans': 'zh',
  'es-es': 'es',
  'es-mx': 'es',
  'pt-br': 'pt',
  'pt-pt': 'pt',
  'fil': 'en',  // Filipino → use English for AI
  'tl': 'en',   // Tagalog → use English for AI
};

// 🌍 V530.2: Derive language code from selectedCountry (authoritative)
function deriveLanguageFromCountry(selectedCountry: string | undefined | null): string | null {
  if (!selectedCountry) return null;
  const normalized = selectedCountry.toLowerCase().trim();
  return COUNTRY_TO_LANGUAGE[normalized] || null;
}

// 🌍 V530.3: Multi-language defaults for scenario/prompts
const I18N_DEFAULTS: Record<string, Record<string, string>> = {
  topic: {
    ko: '자유 대화', en: 'Free conversation', ja: '自由対話', zh: '自由对话',
    es: 'Conversación libre', pt: 'Conversa livre', th: 'สนทนาเสรี', hi: 'मुक्त बातचीत', ru: 'Свободный разговор'
  },
  genre: {
    ko: '일반', en: 'General', ja: '一般', zh: '一般',
    es: 'General', pt: 'Geral', th: 'ทั่วไป', hi: 'सामान्य', ru: 'Общий'
  },
  pending: {
    ko: '미정', en: 'TBD', ja: '未定', zh: '未定',
    es: 'Por definir', pt: 'A definir', th: 'รอกำหนด', hi: 'अनिर्धारित', ru: 'Не определено'
  },
  none: {
    ko: '없음', en: 'None', ja: 'なし', zh: '无',
    es: 'Ninguno', pt: 'Nenhum', th: 'ไม่มี', hi: 'कोई नहीं', ru: 'Нет'
  },
  inProgress: {
    ko: '진행 중', en: 'In progress', ja: '進行中', zh: '进行中',
    es: 'En progreso', pt: 'Em andamento', th: 'กำลังดำเนินการ', hi: 'प्रगति पर', ru: 'В процессе'
  },
  unknownAgent: {
    ko: '알 수 없는 에이전트', en: 'Unknown agent', ja: '不明なエージェント', zh: '未知代理',
    es: 'Agente desconocido', pt: 'Agente desconhecido', th: 'เอเจนต์ไม่ทราบ', hi: 'अज्ञात एजेंट', ru: 'Неизвестный агент'
  },
  speechStyleDefault: {
    ko: '친근하고 도움이 되는 말투', en: 'Friendly and helpful tone', ja: 'フレンドリーで親切な話し方', zh: '友好且有帮助的语气',
    es: 'Tono amigable y útil', pt: 'Tom amigável e útil', th: 'น้ำเสียงเป็นมิตรและช่วยเหลือ', hi: 'मित्रवत और सहायक लहजा', ru: 'Дружелюбный и полезный тон'
  },
  personalityDefault: {
    ko: '친절하고 전문적인 성격으로 정확한 정보를 제공', en: 'Kind and professional personality providing accurate information', ja: '親切でプロフェッショナルな性格で正確な情報を提供', zh: '友善专业的性格，提供准确信息',
    es: 'Personalidad amable y profesional que proporciona información precisa', pt: 'Personalidade gentil e profissional fornecendo informações precisas', th: 'บุคลิกที่เป็นมิตรและเป็นมืออาชีพให้ข้อมูลที่ถูกต้อง', hi: 'दयालु और पेशेवर व्यक्तित्व सटीक जानकारी प्रदान करता है', ru: 'Добрый и профессиональный характер, предоставляющий точную информацию'
  }
};

function getI18nDefault(key: string, lang: string): string {
  const defaults = I18N_DEFAULTS[key];
  if (!defaults) return '';
  return defaults[lang] || defaults['en'] || '';
}


function normalizeLanguageCode(languageCode: string): string {
  const normalizedMap: Record<string, string> = {
    'ko': 'ko',
    'korean': 'ko',
    'en': 'en', 
    'english': 'en',
    'zh': 'zh',
    'chinese': 'zh', 
    'zh-cn': 'zh',
    'zh-hans': 'zh',
    'zh-hant': 'zh',
    'es': 'es',
    'spanish': 'es',
    'hi': 'hi',
    'hindi': 'hi',
    'ar': 'ar',
    'arabic': 'ar',
    'pt': 'pt',
    'portuguese': 'pt',
    'bn': 'bn',
    'bengali': 'bn',
    'ru': 'ru',
    'russian': 'ru',
    'ja': 'ja',
    'jp': 'ja',  // 🌍 V530.1: Support jp → ja normalization
    'japanese': 'ja',
    'th': 'th',
    'thai': 'th',
    'fr': 'fr',
    'french': 'fr',
    'de': 'de',
    'german': 'de'
  };
  
  return normalizedMap[languageCode.toLowerCase()] || 'en';
}
// 🔒 그룹 채팅 접근 권한 체크 미들웨어
async function checkGroupChatAccess(req: any, res: any, next: any) {
  try {
    const groupChatId = parseInt(req.params.groupChatId);
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ message: '인증이 필요합니다.' });
    }

    if (!groupChatId || isNaN(groupChatId)) {
      return res.status(400).json({ message: '잘못된 채팅방 ID입니다.' });
    }

    if (userId === 'master_admin') {
      console.log(`[ACCESS] Master Admin - full access to chat ${groupChatId}`);
      return next();
    }

    const groupChat = await storage.getGroupChat(groupChatId);
    
    if (!groupChat) {
      return res.status(404).json({ message: '채팅방을 찾을 수 없습니다.' });
    }

    console.log(`[ACCESS DEBUG] Chat ${groupChatId} visibility: "${groupChat.visibility}" (type: ${typeof groupChat.visibility})`);

    if (groupChat.visibility === 'embed') {
      // 채팅방 생성자는 설정 및 테스트를 위해 접근 허용
      if (String(groupChat.createdBy) === String(userId)) {
        console.log(`[ACCESS] Embed chat ${groupChatId} - creator ${userId} allowed`);
        return next();
      }
      return res.status(403).json({ message: '임베드 전용 채팅방입니다. /embed/:embedCode를 사용하세요.' });
    }

    if (groupChat.visibility === 'public') {
      console.log(`[ACCESS] Public chat ${groupChatId} - user ${userId} allowed`);
      return next();
    }

    const members = await storage.getGroupChatMembers(groupChatId);
    const isMember = members.some(member => String(member.userId) === String(userId));
    
    if (!isMember) {
      return res.status(403).json({ message: '이 채팅방에 접근할 권한이 없습니다.' });
    }

    console.log(`[ACCESS] Private chat ${groupChatId} - member ${userId} allowed`);
    next();
  } catch (error: any) {
    console.error('[ACCESS ERROR]', error);
    res.status(500).json({ message: '권한 확인 중 오류가 발생했습니다.', error: error.message });
  }
}

// 중앙화된 언어 해결 함수
export async function resolveUserLanguage(
  groupChatId: number, 
  userId: string, 
  agentId: number, 
  userMessage: string,
  storage: any,
  languageLevel?: number | null  // 언어 레벨 파라미터 추가
): Promise<string> {
  let resolvedLanguage = 'en'; // 최종 fallback
  let detectionMethod = 'default';
  
  // 빈 메시지 가드
  if (!userMessage || userMessage.trim().length === 0) {
    console.log(`[언어 해결] 빈 메시지 - 기본값 'en' 사용`);
    return 'en';
  }
  
  try {
    // 🎯 언어 레벨 1-3: 질문 언어 우선 (간단한 표현)
    // 🎯 언어 레벨 4-6 및 null: 에이전트 개별 설정 우선 (복잡한 표현)
    if (languageLevel !== null && languageLevel !== undefined && languageLevel >= 1 && languageLevel <= 3) {
      console.log(`[언어 레벨 ${languageLevel}] 간단한 표현 레벨 - 질문 언어 감지 강제 적용`);
      
      try {
        // 🔥 사용자별 에이전트 언어 설정 우선 확인 (모든 레벨에서 최우선)
        const userSettings = await storage.getUserAgentSetting(groupChatId, userId, agentId);
        if (userSettings?.languagePreference && userSettings.languagePreference !== "question_language") {
          resolvedLanguage = normalizeLanguageCode(userSettings.languagePreference);
          detectionMethod = `language_level_${languageLevel}_user_setting_${userSettings.languagePreference}`;
          console.log(`[언어 레벨 ${languageLevel} 적용] 사용자별 언어 설정 사용: ${resolvedLanguage}`);
          return resolvedLanguage;
        }
        
        // 시스템 태그 제거하여 순수한 사용자 메시지만 추출
        let cleanMessage = userMessage.replace(/@(모두|모든|everyone|all)\s*/gi, '').trim();
        cleanMessage = cleanMessage.replace(/@[가-힣\w\s]+\s*/g, '').trim(); // @에이전트명 제거
        
        // 빈 메시지가 되면 원본 메시지 사용
        if (!cleanMessage) {
          cleanMessage = userMessage;
        }
        
        const { detectLanguage } = await import('./ai-services');
        const detected = await detectLanguage(cleanMessage);
        
        // 짧은 메시지는 더 낮은 임계값 사용
        const confidenceThreshold = cleanMessage.length <= 5 ? 0.6 : 0.7;
        
        if (detected.confidence > confidenceThreshold) {
          resolvedLanguage = normalizeLanguageCode(detected.language);
          detectionMethod = `language_level_${languageLevel}_detected_${detected.language}`;
        } else {
          resolvedLanguage = 'ko'; // 낮은 신뢰도는 한국어 기본값
          detectionMethod = `language_level_${languageLevel}_fallback_ko`;
        }
        
        console.log(`[언어 레벨 ${languageLevel} 적용] 질문: "${cleanMessage}" → 결과: ${resolvedLanguage}`);
        return resolvedLanguage;
      } catch (error) {
        console.error('[언어 레벨 1-3 감지 오류]:', error);
        resolvedLanguage = 'ko';
        detectionMethod = `language_level_${languageLevel}_error_fallback`;
        return resolvedLanguage;
      }
    }
    
    // 🎯 언어 레벨 4-6 및 null: 에이전트 개별 언어 설정 사용
    if (languageLevel === null || languageLevel === undefined || languageLevel >= 4) {
      console.log(`[언어 레벨 ${languageLevel ?? 'null'}] 복잡한 표현 레벨 - 에이전트 개별 언어 설정 사용`);
      
      try {
        // 🔥 사용자별 에이전트 언어 설정 우선 확인
        const userSettings = await storage.getUserAgentSetting(groupChatId, userId, agentId);
        if (userSettings?.languagePreference && userSettings.languagePreference !== "question_language") {
          resolvedLanguage = normalizeLanguageCode(userSettings.languagePreference);
          detectionMethod = `language_level_${languageLevel ?? 'null'}_user_setting_${userSettings.languagePreference}`;
          console.log(`[언어 레벨 ${languageLevel ?? 'null'} 적용] 사용자별 언어 설정 사용: ${resolvedLanguage}`);
          return resolvedLanguage;
        }
        
        const agent = await storage.getAgent(agentId);
        if (agent?.responseLanguage) {
          resolvedLanguage = normalizeLanguageCode(agent.responseLanguage);
          detectionMethod = `language_level_${languageLevel ?? 'null'}_agent_setting_${agent.responseLanguage}`;
          console.log(`[언어 레벨 ${languageLevel ?? 'null'} 적용] 에이전트: ${agent.name}, 언어: ${resolvedLanguage}`);
          return resolvedLanguage;
        } else {
          // 에이전트 언어 설정이 없으면 질문 언어 감지로 fallback
          console.log(`[언어 레벨 ${languageLevel ?? 'null'}] 에이전트 언어 설정 없음 - 질문 언어 감지로 fallback`);
          try {
            const { detectLanguage } = await import('./ai-services');
            const detected = await detectLanguage(userMessage);
            
            if (detected.confidence > 0.7) {
              resolvedLanguage = normalizeLanguageCode(detected.language);
              detectionMethod = `language_level_${languageLevel ?? 'null'}_no_agent_lang_detected_${detected.language}`;
            } else {
              resolvedLanguage = 'ko';
              detectionMethod = `language_level_${languageLevel ?? 'null'}_no_agent_lang_fallback_ko`;
            }
            return resolvedLanguage;
          } catch (detectionError) {
            console.error('[언어 레벨 4-6 질문 언어 감지 오류]:', detectionError);
            resolvedLanguage = 'ko';
            detectionMethod = `language_level_${languageLevel ?? 'null'}_detection_error_fallback`;
            return resolvedLanguage;
          }
        }
      } catch (error) {
        console.error('[언어 레벨 4-6 에이전트 조회 오류]:', error);
        // 에이전트 조회 실패 시 질문 언어 감지로 fallback
        try {
          const { detectLanguage } = await import('./ai-services');
          const detected = await detectLanguage(userMessage);
          
          if (detected.confidence > 0.7) {
            resolvedLanguage = normalizeLanguageCode(detected.language);
            detectionMethod = `language_level_${languageLevel ?? 'null'}_agent_error_detected_${detected.language}`;
          } else {
            resolvedLanguage = 'ko';
            detectionMethod = `language_level_${languageLevel ?? 'null'}_agent_error_fallback_ko`;
          }
          return resolvedLanguage;
        } catch (detectionError) {
          console.error('[언어 레벨 4-6 최종 fallback 오류]:', detectionError);
          resolvedLanguage = 'ko';
          detectionMethod = `language_level_${languageLevel ?? 'null'}_complete_error_fallback`;
          return resolvedLanguage;
        }
      }
    }
    
    // 1. 사용자별 에이전트 설정 조회 (언어 레벨이 없을 때만 - deprecated path)
    const userSettings = await storage.getUserAgentSetting(groupChatId, userId, agentId);
    
    // 설정이 없으면 기본적으로 질문 언어 감지 동작
    const languagePreference = userSettings?.languagePreference || "question_language";
    
    if (languagePreference === "question_language") {
      // 2. 질문 언어 감지 (AI 기반) - @모두, @에이전트명 등 시스템 태그 제거
      try {
        // 시스템 태그 제거하여 순수한 사용자 메시지만 추출
        let cleanMessage = userMessage.replace(/@(모두|모든|everyone|all)\s*/gi, '').trim();
        cleanMessage = cleanMessage.replace(/@[가-힣\w\s]+\s*/g, '').trim(); // @에이전트명 제거
        
        // 빈 메시지가 되면 원본 메시지 사용
        if (!cleanMessage) {
          cleanMessage = userMessage;
        }
        
        const { detectLanguage } = await import('./ai-services');
        const detected = await detectLanguage(cleanMessage);
        
        // 짧은 메시지는 더 낮은 임계값 사용
        const confidenceThreshold = cleanMessage.length <= 5 ? 0.6 : 0.7;
        
        if (detected.confidence > confidenceThreshold) {
          resolvedLanguage = normalizeLanguageCode(detected.language);
          detectionMethod = `ai_detected_${detected.language}_${detected.confidence}_cleaned`;
        } else {
          resolvedLanguage = 'ko'; // 낮은 신뢰도는 기본값 사용
          detectionMethod = `ai_low_confidence_${detected.confidence}_cleaned`;
        }
        
        console.log(`[언어 감지 디버그] 원본: "${userMessage}" → 정제: "${cleanMessage}" → 결과: ${detected.language}(${detected.confidence})`);
      } catch (error) {
        console.error('[AI 언어 감지 오류]:', error);
        resolvedLanguage = 'ko';
        detectionMethod = 'ai_fallback';
      }
    } else if (languagePreference === "native_language") {
      // 3. 사용자 모국어 (사용자 프로필에서 조회 시도)
      try {
        // TODO: 실제 사용자 프로필에 native_language 필드 추가 필요
        // const user = await storage.getUser(userId);
        // resolvedLanguage = normalizeLanguageCode(user.nativeLanguage || 'ko');
        
        // 임시 구현: 질문 언어 감지로 대체
        const { detectLanguage } = await import('./ai-services');
        const detected = await detectLanguage(userMessage);
        
        if (detected.confidence > 0.6) { // native_language는 더 낮은 임계값 사용
          resolvedLanguage = normalizeLanguageCode(detected.language);
          detectionMethod = `native_via_detection_${detected.language}_${detected.confidence}`;
        } else {
          resolvedLanguage = 'ko';
          detectionMethod = 'native_fallback_ko';
        }
      } catch (error) {
        console.error('[Native 언어 처리 오류]:', error);
        resolvedLanguage = 'ko';
        detectionMethod = 'native_error_fallback';
      }
    } else {
      // 4. 명시적 언어 선택
      resolvedLanguage = normalizeLanguageCode(languagePreference);
      detectionMethod = `explicit_${languagePreference}`;
    }
    
    console.log(`[언어 해결] 사용자: ${userId}, 에이전트: ${agentId}, 설정: ${languagePreference}, 결과: ${resolvedLanguage}, 방법: ${detectionMethod}`);
    
  } catch (error) {
    console.error('[언어 설정 조회 오류]:', error);
    // 오류시에도 질문 언어 감지 시도
    try {
      const { detectLanguage } = await import('./ai-services');
      const detected = await detectLanguage(userMessage);
      
      if (detected.confidence > 0.7) {
        resolvedLanguage = normalizeLanguageCode(detected.language);
        detectionMethod = `error_recovery_detected_${detected.language}`;
      } else {
        resolvedLanguage = 'ko';
        detectionMethod = 'error_final_fallback';
      }
    } catch (detectionError) {
      resolvedLanguage = 'ko';
      detectionMethod = 'complete_error_fallback';
    }
  }
  
  return resolvedLanguage;
}

// 전문성 기반 에이전트 우선순위 결정 함수
async function prioritizeAgentsByExpertise(
  agents: any[], 
  userQuestion: string, 
  storage: any
): Promise<any[]> {
  const agentDetails = await Promise.all(
    agents.map(async (groupAgent) => {
      const agent = await storage.getAgent(groupAgent.agentId);
      return {
        ...groupAgent,
        agent,
        relevanceScore: calculateRelevanceScore(userQuestion, agent)
      };
    })
  );

  // 최고 점수와 평균 점수 계산
  const scores = agentDetails.map(a => a.relevanceScore);
  const maxScore = Math.max(...scores);
  const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;
  
  // 점수 로깅
  console.log('Agent expertise scoring for question:', userQuestion.substring(0, 50));
  console.log(`Score distribution - Max: ${maxScore}, Avg: ${avgScore.toFixed(1)}`);
  
  // 더 민감한 전문성 판별: 최고 점수가 평균보다 25% 이상 높거나, 절대 점수가 10 이상일 때 전문성 인정
  const hasExpertise = (maxScore > avgScore * 1.25 && maxScore > 3) || maxScore > 10;
  
  if (hasExpertise) {
    // 전문성이 명확한 경우: 점수 순으로 정렬
    const sortedAgents = agentDetails.sort((a, b) => b.relevanceScore - a.relevanceScore);
    console.log('Expert prioritization activated:');
    sortedAgents.forEach(agent => {
      console.log(`- ${agent.agent?.name}: ${agent.relevanceScore} points`);
    });
    return sortedAgents;
  } else {
    // 전문성이 불분명한 경우: 원래 순서 유지 (평등한 참여)
    console.log('No clear expertise found, maintaining equal participation');
    agentDetails.forEach(agent => {
      console.log(`- ${agent.agent?.name}: ${agent.relevanceScore} points (no prioritization)`);
    });
    return agentDetails; // 원래 순서대로
  }
}

// 질문과 에이전트의 관련성 점수 계산
function calculateRelevanceScore(question: string, agent: any): number {
  if (!agent) return 0;
  
  const questionLower = question.toLowerCase();
  let score = 0;
  
  // 기본 점수
  const baseScore = 1;
  
  // 에이전트 이름과의 직접 매칭 (가장 높은 가중치)
  if (agent.name && questionLower.includes(agent.name.toLowerCase())) {
    score += 10;
  }
  
  // 전공/학과명 직접 매칭 (최고 우선순위)
  const majorKeywords = ['재료공학', '컴퓨터공학', '기계공학', '전자공학', '화학공학', '토목공학', '건축학', '의학', '법학', '물리학', '화학', '생물학', '수학', '영문학', '국문학', '경제학', '심리학', '사회학'];
  const agentText = `${agent.name || ''} ${agent.description || ''}`.toLowerCase();
  
  for (const major of majorKeywords) {
    if (questionLower.includes(major) && agentText.includes(major)) {
      score += 20; // 전공명 직접 매칭시 최고 점수
      console.log(`Major match found: ${major} for agent ${agent.name} (+20 points)`);
    }
  }
  
  // 부분 매칭도 고려 (예: "재료" 키워드만으로도 재료공학과 매칭)
  const partialMajorMatches = {
    '재료': ['재료공학', '재료과학'],
    '컴퓨터': ['컴퓨터공학', 'CSE', 'CS'],
    '기계': ['기계공학'],
    '전자': ['전자공학', '전기전자'],
    '화학': ['화학공학', '화학과'],
    '토목': ['토목공학'],
    '건축': ['건축학', '건축공학'],
    '의학': ['의학과', '의대'],
    '법학': ['법학과', '법대']
  };
  
  for (const [keyword, relatedMajors] of Object.entries(partialMajorMatches)) {
    if (questionLower.includes(keyword)) {
      for (const relatedMajor of relatedMajors) {
        if (agentText.includes(relatedMajor.toLowerCase()) || agentText.includes(keyword)) {
          score += 18; // 부분 매칭시에도 높은 점수
          console.log(`Partial major match found: ${keyword} -> ${relatedMajor} for agent ${agent.name} (+18 points)`);
          break; // 하나만 매칭되면 중복 점수 방지
        }
      }
    }
  }
  
  // 설명과의 매칭
  if (agent.description) {
    const descWords = agent.description.toLowerCase().split(/\s+/);
    const questionWords = questionLower.split(/\s+/);
    const matchingWords = questionWords.filter((qWord: string) => 
      descWords.some((dWord: string) => dWord.includes(qWord) || qWord.includes(dWord))
    );
    score += matchingWords.length * 2;
  }
  
  // 카테고리별 전문성 판단 - 더 포괄적인 키워드
  const categoryKeywords = {
    '교수': ['교수', '연구', '학술', '논문', '강의', '수업', '학문', '전공', '연구실', '대학원', '박사', '석사'],
    '학과': ['학과', '전공', '커리큘럼', '과목', '졸업', '학점', '수강', '컴퓨터', '공학', '과학', '경영', '인문', '재료공학', '재료', '기계공학', '전자공학', '화학공학', '토목공학', '건축학', '의학', '법학', '물리학', '화학', '생물학', '수학', '영문학', '국문학', '경제학', '심리학', '사회학'],
    '행정': ['등록', '학사', '행정', '신청', '접수', '서류', '절차', '학적', '증명서', '휴학', '복학'],
    '상담': ['상담', '고민', '조언', '심리', '문제', '해결', '걱정', '스트레스', '우울', '진로고민'],
    '취업': ['취업', '진로', '인턴', '채용', '면접', '이력서', '경력', '회사', '직업', '직장', '자격증'],
    '학생생활': ['동아리', '활동', '행사', '축제', '기숙사', '식당', '생활', '친구', '선후배', '동기'],
    '국제': ['교환', '해외', '유학', '언어', '국제', '외국', '영어', '중국어', '일본어', '어학연수'],
    '장학': ['장학금', '학비', '지원금', '재정', '등록금', '생활비', '대출', '면제', '지원']
  };
  
  // 에이전트 이름이나 설명에서 카테고리 키워드 찾기 (이미 위에서 선언됨)
  let bestCategoryMatch = 0;
  
  for (const [category, keywords] of Object.entries(categoryKeywords)) {
    const agentCategoryScore = keywords.filter(keyword => 
      agentText.includes(keyword)
    ).length;
    
    // 질문이 해당 카테고리와 관련있는지 확인
    const questionCategoryScore = keywords.filter(keyword => 
      questionLower.includes(keyword)
    ).length;
    
    // 둘 다 해당 카테고리에 속하는 경우에만 점수 부여
    if (agentCategoryScore > 0 && questionCategoryScore > 0) {
      const categoryMatchScore = agentCategoryScore * questionCategoryScore * 3;
      bestCategoryMatch = Math.max(bestCategoryMatch, categoryMatchScore);
    }
  }
  
  score += bestCategoryMatch;
  
  // 전문성을 나타내는 키워드 보너스 (적당히)
  const expertiseKeywords = ['교수', '박사', '전문', '담당'];
  const expertiseMatches = expertiseKeywords.filter(keyword => 
    agentText.includes(keyword)
  ).length;
  score += expertiseMatches * 2;
  
  return score + baseScore;
}

// 전문성 우위가 있는지 확인하는 함수
async function checkExpertiseAdvantage(agents: any[], question: string, storage: any): Promise<boolean> {
  const agentDetails = await Promise.all(
    agents.map(async (groupAgent) => {
      const agent = await storage.getAgent(groupAgent.agentId);
      return calculateRelevanceScore(question, agent);
    })
  );

  const maxScore = Math.max(...agentDetails);
  const avgScore = agentDetails.reduce((a, b) => a + b, 0) / agentDetails.length;
  
  // 더 민감한 전문성 판별: 최고 점수가 평균보다 25% 이상 높거나, 절대 점수가 10 이상일 때 전문성 인정
  return (maxScore > avgScore * 1.25 && maxScore > 3) || maxScore > 10;
}

// 질문 복잡도 및 주제 분석 함수
export function analyzeQuestionComplexity(question: string): {
  level: 'simple' | 'medium' | 'complex';
  topic_type: '감정/고민' | '사회/경제' | '신앙/철학' | 'general';
} {
  const lowerQuestion = question.toLowerCase();
  
  // 복잡한 질문 키워드들
  const complexKeywords = [
    '분석', '비교', '평가', '연구', '논문', '이론', '방법론', '전략', '시스템', '구조',
    '과정', '절차', '해결방안', '대안', '추천', '제안', '계획', '설계', '개발',
    '어떻게', '왜', '무엇', '언제', '어디서', '누구', '얼마나'
  ];
  
  // 단순한 질문 키워드들  
  const simpleKeywords = [
    '안녕', '하이', '헬로', '좋아', '싫어', '맞아', '아니', '네', '예',
    '고마워', '감사', '미안', '죄송', '괜찮', '좋은', '나쁜', '맛있'
  ];
  
  // 🎯 주제 카테고리 키워드
  const emotionalKeywords = [
    '고민', '걱정', '불안', '우울', '슬픔', '외로', '힘들', '스트레스', '감정', '마음',
    '상처', '아픔', '괴로', '힘들어', '속상', '답답', '후회', '미움', '사랑', '관계'
  ];
  
  const socialEconomicKeywords = [
    '경제', '정치', '사회', '시장', '주식', '투자', '금리', '부동산', '세금', '정책',
    '정부', '선거', '법률', '제도', '국가', '산업', '기업', '경영', '무역', '환율'
  ];
  
  const faithPhilosophyKeywords = [
    '신', '종교', '신앙', '기독교', '불교', '이슬람', '철학', '가치관', '윤리', '도덕',
    '진리', '삶의 의미', '죽음', '영혼', '구원', '깨달음', '명상', '기도', '성경', '경전'
  ];
  
  const complexMatches = complexKeywords.filter(keyword => lowerQuestion.includes(keyword)).length;
  const simpleMatches = simpleKeywords.filter(keyword => lowerQuestion.includes(keyword)).length;
  
  // 질문 길이도 고려
  const questionLength = question.length;
  
  // 복잡도 판별
  let level: 'simple' | 'medium' | 'complex';
  if (complexMatches >= 2 || (complexMatches >= 1 && questionLength > 50)) {
    level = 'complex';
  } else if (simpleMatches >= 1 || questionLength < 15) {
    level = 'simple';
  } else {
    level = 'medium';
  }
  
  // 주제 유형 판별
  const emotionalMatches = emotionalKeywords.filter(keyword => lowerQuestion.includes(keyword)).length;
  const socialEconomicMatches = socialEconomicKeywords.filter(keyword => lowerQuestion.includes(keyword)).length;
  const faithPhilosophyMatches = faithPhilosophyKeywords.filter(keyword => lowerQuestion.includes(keyword)).length;
  
  let topic_type: '감정/고민' | '사회/경제' | '신앙/철학' | 'general';
  if (emotionalMatches > 0) {
    topic_type = '감정/고민';
  } else if (socialEconomicMatches > 0) {
    topic_type = '사회/경제';
  } else if (faithPhilosophyMatches > 0) {
    topic_type = '신앙/철학';
  } else {
    topic_type = 'general';
  }
  
  return { level, topic_type };
}

// 에이전트별 맞춤 프롬프트 생성 함수
function generateContextualPrompt(agent: any, question: string, complexity: string): string {
  const agentName = agent.name || '';
  const agentDesc = agent.description || '';
  
  let contextPrompt = '';
  
  // 에이전트 유형별 맞춤 지침
  if (agentName.includes('교수') || agentDesc.includes('교수')) {
    if (complexity === 'complex') {
      contextPrompt = `학술적 전문성을 바탕으로 체계적이고 근거있는 답변을 제공하세요. 필요시 이론적 배경이나 연구 사례를 언급하면서 실용적 조언도 함께 제시하세요.`;
    } else {
      contextPrompt = `교수의 따뜻한 멘토링 스타일로 학생의 눈높이에 맞춰 친근하면서도 도움이 되는 조언을 해주세요.`;
    }
  } else if (agentName.includes('상담') || agentDesc.includes('상담')) {
    if (complexity === 'complex') {
      contextPrompt = `전문 상담사의 관점에서 문제의 근본 원인을 파악하고 단계적인 해결방안을 제시하세요. 공감과 격려를 잊지 마세요.`;
    } else {
      contextPrompt = `따뜻하고 공감적인 상담사의 마음으로 지지와 격려의 메시지를 전달하세요.`;
    }
  } else if (agentName.includes('취업') || agentDesc.includes('취업')) {
    if (complexity === 'complex') {
      contextPrompt = `현업 전문가의 실무 경험을 바탕으로 구체적이고 실행 가능한 조언을 제공하세요. 시장 동향이나 실제 사례를 포함하면 더 좋습니다.`;
    } else {
      contextPrompt = `취업 전문가의 격려와 함께 실용적인 팁을 간단명료하게 전달하세요.`;
    }
  } else if (agentName.includes('학과') || agentDesc.includes('학과')) {
    if (complexity === 'complex') {
      contextPrompt = `해당 학과의 커리큘럼과 진로 경로를 잘 알고 있는 선배의 관점에서 구체적이고 현실적인 조언을 해주세요.`;
    } else {
      contextPrompt = `같은 학과 선배의 친근한 마음으로 경험담을 섞어 도움이 되는 이야기를 해주세요.`;
    }
  } else {
    // 기본 에이전트
    if (complexity === 'complex') {
      contextPrompt = `전문성과 창의성을 결합하여 다각도에서 문제를 분석하고 독창적인 관점을 제시하세요.`;
    } else {
      contextPrompt = `친근하면서도 개성있는 시각으로 흥미롭고 기억에 남을 만한 응답을 해주세요.`;
    }
  }
  
  return contextPrompt;
}

// 챗봇 응답에서 설정값이나 메타데이터를 필터링하는 함수
function filterBotResponse(response: string): string {
  if (!response || typeof response !== 'string') {
    return response;
  }

  // 핵심적인 설정값만 필터링 (응답 보존 우선)
  const unwantedPatterns = [
    // 마크다운 패턴만 제거
    /\*\*([^*]+)\*\*/g,  // **텍스트** -> 텍스트
    /\*([^*]+)\*/g,      // *텍스트* -> 텍스트
    
    // 명확한 설정값만 필터링
    /네 가치관.*$/gm,   // 가치관 설정
    /연구.*임상.*산업.*선호.*$/gm, // 연구/임상/산업 선호 설정
    /- POSTECH.*$/gm,  // POSTECH 설정
    /전공:.*$/gm,      // 전공: 설정
    /학과:.*$/gm,      // 학과: 설정
  ];

  let filteredResponse = response;
  
  // 패턴별로 필터링 (마크다운은 내용만 보존)
  filteredResponse = filteredResponse
    .replace(/\*\*([^*]+)\*\*/g, '$1')  // **텍스트** -> 텍스트
    .replace(/\*([^*]+)\*/g, '$1');     // *텍스트* -> 텍스트
  
  // 설정값만 제거
  const settingPatterns = [
    /네 가치관.*$/gm,
    /연구.*임상.*산업.*선호.*$/gm,
    /- POSTECH.*$/gm,
    /전공:.*$/gm,
    /학과:.*$/gm
  ];
  
  settingPatterns.forEach(pattern => {
    filteredResponse = filteredResponse.replace(pattern, '');
  });
  
  // 추가 정리 작업
  filteredResponse = filteredResponse
    .replace(/\n\s*\n/g, '\n')  // 여러 줄바꿈을 하나로 정리
    .replace(/^\s+|\s+$/g, '')  // 앞뒤 공백 제거
    .replace(/^[.\s]*$/gm, '')  // 점이나 공백만 있는 줄 제거
    .trim();
  
  // 완전히 비어있는 경우만 복구 시도 (매우 관대한 조건)
  if (!filteredResponse || filteredResponse.trim().length < 3) {
    console.log(`[Response Filter] 응답이 완전히 비어있음, 원본 보존 시도`);
    // 설정값만 제거하고 나머지는 모두 보존
    const minimal = response
      .replace(/네 가치관.*$/gm, '')
      .replace(/연구.*임상.*산업.*선호.*$/gm, '')
      .replace(/- POSTECH.*$/gm, '')
      .trim();
    
    if (minimal.length > 10) {
      return minimal;
    }
    return "네, 무엇을 도와드릴까요?";
  }
  
  return filteredResponse;
}
import mammoth from 'mammoth';
import OpenAI from 'openai';

// OpenAI 클라이언트 초기화 (API 키가 있을 때만)
let openai: OpenAI | null = null;
if (process.env.OPENAI_API_KEY) {
  openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
}

import { 
  insertMessageSchema, 
  insertDocumentSchema, 
  conversations, 
  agents,
  insertUnifiedChatSchema,
  insertChatParticipantSchema,
  insertChatMessageSchema
} from "@shared/schema";
import { z } from "zod";
import { organizationCategories } from './organization-categories';

// Helper function to safely decode filename and remove null bytes
function safeDecodeFilename(filename: string): string {
  try {
    // Decode from latin1 to UTF-8
    const decoded = Buffer.from(filename, 'latin1').toString('utf8');
    // Remove null bytes and other problematic characters
    return decoded.replace(/\x00/g, '').trim();
  } catch (error) {
    // Fallback: just remove null bytes from original
    return filename.replace(/\x00/g, '').trim();
  }
}

// Configure multer for document uploads with UTF-8 filename support
const upload = multer({
  storage: multer.diskStorage({
    destination: function (req, file, cb) {
      cb(null, 'uploads/');
    },
    filename: function (req, file, cb) {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, file.fieldname + '-' + uniqueSuffix);
    }
  }),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    // Fix UTF-8 encoding for Korean filenames and remove null bytes
    file.originalname = safeDecodeFilename(file.originalname);
    
    const allowedTypes = [
      'text/plain',
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/msword',
      'application/vnd.ms-powerpoint',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('지원하지 않는 파일 형식입니다. PDF, TXT, DOC, DOCX, PPT, PPTX, XLS, XLSX 파일만 업로드 가능합니다.'));
    }
  },
});

// Configure multer for image uploads
const imageUpload = multer({
  dest: "uploads/agent-icons/",
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit for images
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp'
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('지원하지 않는 이미지 형식입니다. JPG, PNG, GIF, WEBP 파일만 업로드 가능합니다.'));
    }
  },
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // 🌍 Step 1: LLM Analytics 미들웨어 - AI 생성 요청에서 Geo/Device 정보 자동 수집
  app.use('/api/callnask', llmAnalyticsMiddleware);
  
  app.use('/api/group-chat', llmAnalyticsMiddleware);
  
  app.use('/api/chat', llmAnalyticsMiddleware);

  // 🚨 Report Routes for content reporting
  app.use(reportRoutes);
  

  // Initialize default agents if they don't exist
  try {
    await initializeDefaultAgents();
  } catch (error) {
    console.log('Warning: Could not initialize default agents, database may need setup:', (error as Error).message);
  }

  // Skip sample agents initialization - using admin center managed data only
  console.log('Skipping sample agents initialization - using admin center managed data');

  // Setup document fix endpoint
  setupDocumentFix(app);

  // 🎭 V539: Gemini 기반 실시간 인물 분석 API
  app.post('/api/analyze-characters', async (req, res) => {
    try {
      const { characters, language = 'ko' } = req.body;
      
      if (!characters || !Array.isArray(characters) || characters.length === 0) {
        return res.status(400).json({ error: '인물 목록이 필요합니다.' });
      }
      
      // 최대 10명으로 제한
      const limitedCharacters = characters.slice(0, 10);
      
      console.log(`[🎭 V539] 인물 분석 요청: ${limitedCharacters.length}명, 언어: ${language}`);
      
      const results = await analyzeCharacters(limitedCharacters, language);
      
      res.json({ 
        success: true,
        characters: results,
        analyzedCount: results.length 
      });
    } catch (error) {
      console.error('[V539] 인물 분석 API 에러:', error);
      res.status(500).json({ error: '인물 분석 중 오류가 발생했습니다.' });
    }
  });

  // 🎯 V60.8: Watch Mode 취소 API - 클라이언트가 방 이동 시 호출
  // sendBeacon은 Authorization 헤더를 보낼 수 없으므로 body에서 guestToken도 받음
  app.post('/api/watch/cancel', async (req: any, res) => {
    const { watchRunId, groupChatId, guestToken } = req.body;
    let leaseInvalidated = false;
    
    // 🎯 V60.8: 인증된 사용자 (req.user) - userId 기반 lease 무효화
    if (req.user?.id) {
      const sessionIdForLease = `user_${req.user.id}`;
      invalidateWatchLease(sessionIdForLease);
      leaseInvalidated = true;
      console.log(`[WATCH_CANCEL_API] Lease invalidated for authenticated user sessionId=${sessionIdForLease}`);
    }
    
    // 🎯 V60.8: guestToken으로 세션 기반 lease 무효화 (Guest 세션)
    if (guestToken && typeof guestToken === 'string') {
      try {
        const sessionResult = await db.select({ id: guestSessions.id })
          .from(guestSessions)
          .where(eq(guestSessions.token, guestToken))
          .limit(1);
        
        if (sessionResult.length > 0) {
          // 키 형식: getSessionIdForLease()와 동일하게 guest_${id} 사용 (underscore)
          const sessionIdForLease = `guest_${sessionResult[0].id}`;
          invalidateWatchLease(sessionIdForLease);
          leaseInvalidated = true;
          console.log(`[WATCH_CANCEL_API] Lease invalidated for sessionId=${sessionIdForLease} (via sendBeacon)`);
        }
      } catch (err) {
        console.error(`[WATCH_CANCEL_API] Failed to lookup session for guestToken`, err);
      }
    }
    
    // 🎯 V60.8: lease가 무효화되었으면 그룹 전체 취소는 건너뜀 (세션 격리 유지)
    // groupChatId 기반 전체 취소는 레거시 지원용으로만 (lease 무효화 실패 시)
    if (groupChatId && typeof groupChatId === 'number') {
      if (leaseInvalidated) {
        // 세션별 lease만 무효화됨 - 그룹 전체 취소는 하지 않음
        console.log(`[WATCH_CANCEL_API] leaseInvalidated=true, skipping group-wide cancelWatchByGroupChatId for groupChatId=${groupChatId}`);
        return res.json({ success: true, groupChatId, leaseInvalidated, canceled: false });
      } else {
        // 레거시 지원: lease 무효화 실패 시에만 그룹 전체 취소
        cancelWatchByGroupChatId(groupChatId);
        watchModeTriggeredGuard.delete(groupChatId);
        watchScriptCache.delete(groupChatId);
        console.log(`[WATCH_CANCEL_API] Legacy: groupChatId=${groupChatId} - Watch 상태 정리 완료 (no lease found)`);
        return res.json({ success: true, groupChatId, canceled: true, leaseInvalidated: false });
      }
    }
    
    // watchRunId로 취소 (레거시 지원)
    if (watchRunId && typeof watchRunId === 'string') {
      cancelWatchRun(watchRunId);
      return res.json({ success: true, watchRunId, leaseInvalidated });
    }
    
    // lease만 무효화된 경우도 성공 응답
    if (leaseInvalidated) {
      return res.json({ success: true, leaseInvalidated: true });
    }
    
    return res.status(400).json({ success: false, error: 'groupChatId (number), watchRunId (string), or authenticated session required' });
  });

  // 🏥 Health Check API - 프로덕션 DB 연결 상태 확인
  app.get('/api/health', async (req, res) => {
    const startTime = Date.now();
    try {
      // 실제 DB 쿼리 실행으로 연결 상태 확인
      const result = await db.execute(sql`SELECT 1 as ping, NOW() as server_time`);
      const dbLatency = Date.now() - startTime;
      
      console.log(`[Health] DB connection OK - latency: ${dbLatency}ms`);
      
      res.json({
        status: 'healthy',
        database: 'connected',
        dbLatency: `${dbLatency}ms`,
        serverTime: result.rows?.[0]?.server_time || new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
        timestamp: new Date().toISOString()
      });
    } catch (error: any) {
      const dbLatency = Date.now() - startTime;
      console.error(`[Health] DB connection FAILED after ${dbLatency}ms:`, error.message);
      
      res.status(503).json({
        status: 'unhealthy',
        database: 'disconnected',
        error: error.message,
        dbLatency: `${dbLatency}ms`,
        environment: process.env.NODE_ENV || 'development',
        timestamp: new Date().toISOString(),
        hint: 'DATABASE_URL may not be configured correctly in production'
      });
    }
  });

  // 🔧 V621: Gemini API diagnostic test endpoint (admin-only for security)
  app.post('/api/debug/gemini-test', isAdmin, async (req, res) => {
    const startTime = Date.now();
    const testId = Math.random().toString(36).substring(7);
    
    console.log(`[🔧 V621 DEBUG] Gemini test started - testId=${testId}`);
    
    try {
      // Check API key
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        console.error(`[🔧 V621 DEBUG] GEMINI_API_KEY not configured`);
        return res.status(500).json({
          success: false,
          error: 'GEMINI_API_KEY not configured',
          testId,
          duration: Date.now() - startTime
        });
      }
      
      console.log(`[🔧 V621 DEBUG] API key present (length=${apiKey.length})`);
      
      // Initialize Gemini
      const { GoogleGenerativeAI } = await import('@google/generative-ai');
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
      
      // Simple test prompt
      const testPrompt = 'Respond with exactly: {"status": "ok", "test": true}';
      
      console.log(`[🔧 V621 DEBUG] Calling Gemini API with timeout...`);
      const result = await withTimeout(
        model.generateContent(testPrompt),
        GEMINI_API_TIMEOUT,
        'debug/gemini-test'
      );
      
      const responseText = result.response.text();
      const duration = Date.now() - startTime;
      
      console.log(`[🔧 V621 DEBUG] Gemini test SUCCESS - duration=${duration}ms, response=${responseText.substring(0, 100)}`);
      
      res.json({
        success: true,
        message: 'Gemini API is working',
        testId,
        duration,
        responsePreview: responseText.substring(0, 200),
        apiKeyLength: apiKey.length
      });
    } catch (error: any) {
      const duration = Date.now() - startTime;
      
      console.error(`[🔧 V621 DEBUG] Gemini test FAILED - testId=${testId}, duration=${duration}ms, error=${error.message}`);
      
      res.status(500).json({
        success: false,
        error: error.message || 'Unknown error',
        errorType: error.name || 'Unknown',
        testId,
        duration,
        isTimeout: error.message?.includes('TIMEOUT'),
        apiKeyExists: !!process.env.GEMINI_API_KEY,
        apiKeyLength: process.env.GEMINI_API_KEY?.length || 0
      });
    }
  });

  // 🚫 DISABLED: Google News cache initialization (뉴스 기능 비활성화)
  // initializeNewsCache().catch(err => {
  //   console.error('[GoogleNews] Failed to initialize cache:', err);
  // });
  console.log('[GoogleNews] News feature DISABLED - cache initialization skipped');


  // Initialize translations (seed if empty)
  seedTranslations().catch(err => {
    console.error('[Translations] Failed to seed translations:', err);
  });

  // Initialize CallNAsk templates (seed if empty)
  seedCallNAskTemplates().catch(err => {
    console.error('[CallNAsk] Failed to seed templates:', err);
  });
  // 🌐 Translations API Routes (공개 - 인증 불필요)
  app.get('/api/translations/:languageCode', async (req, res) => {
    try {
      const { languageCode } = req.params;
      const translations = await getTranslations(languageCode);
      res.json({ success: true, translations, languageCode });
    } catch (error) {
      console.error('[Translations] Error:', error);
      res.status(500).json({ success: false, error: 'Failed to fetch translations' });
    }
  });

  // 🚫 DISABLED: Google News API Routes (뉴스 기능 비활성화)
  app.get('/api/news', async (req, res) => {
    res.status(410).json({ success: false, error: 'News feature has been disabled' });
  });

  // 🚫 DISABLED: Hot Keywords API
  app.get('/api/news/hot-keywords', async (req, res) => {
    res.status(410).json({ success: false, keywords: [], error: 'News feature has been disabled' });
  });

  // ============================================================
  // 🎯 Step 13: Node Archetype API (Smart Chip & Deep Dive)
  // ============================================================
  
  // GET /api/node-archetypes - 카테고리별 분석 노드 반환
  app.get('/api/node-archetypes', async (req, res) => {
    try {
      const { generateNodeBarData, shouldShowNodeBar } = await import('./smartChipAnalyzer');
      const { getNodeMode, NODE_ARCHETYPES, NODE_IDS } = await import('./config/nodes');
      
      const category = (req.query.category as string) || 'ECONOMY';
      const turnIndex = parseInt(req.query.turnIndex as string) || 0;
      const totalTurns = parseInt(req.query.totalTurns as string) || 3;
      
      const mode = getNodeMode(category);
      const nodeBar = generateNodeBarData(category, '');
      const shouldShow = shouldShowNodeBar(turnIndex, totalTurns);
      
      res.json({
        success: true,
        mode,
        category,
        shouldShowNodeBar: shouldShow,
        nodes: nodeBar
      });
    } catch (error) {
      console.error('[Node Archetypes API] Error:', error);
      res.status(500).json({ success: false, error: 'Failed to get node archetypes' });
    }
  });

  // POST /api/node-briefing - 노드별 심층 분석 브리핑 생성
  app.post('/api/node-briefing', async (req, res) => {
    try {
      const { nodeId, topic, context, mode = 'HARD' } = req.body;
      
      if (!nodeId || !topic) {
        return res.status(400).json({ success: false, error: 'nodeId and topic are required' });
      }
      
      const nodePrompts: Record<string, { role: string; instruction: string }> = {
        time: {
          role: '타임라인 분석가',
          instruction: '이 사건의 핵심 일정과 시간 순서를 분석하세요. 주요 날짜, 이전 사건, 앞으로의 예상 일정을 정리해주세요.'
        },
        compare: {
          role: '비교 분석관',
          instruction: '유사한 사례나 경쟁자와 비교 분석해주세요. 과거 유사 사례, 다른 기업/국가의 대응, 차이점을 설명해주세요.'
        },
        fact: {
          role: '팩트 체커',
          instruction: '이 사건의 핵심 주장들을 검증해주세요. 확인된 사실, 아직 미확인된 부분, 잘못된 정보가 있다면 지적해주세요.'
        },
        future: {
          role: '시나리오 예측가',
          instruction: '가능한 미래 시나리오들을 분석해주세요. 최선/최악의 경우, 예상되는 전개, 주목해야 할 변수들을 설명해주세요.'
        }
      };
      
      const nodeConfig = nodePrompts[nodeId] || nodePrompts.fact;
      
      const { GoogleGenerativeAI } = await import('@google/generative-ai');
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
      const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
      
      const prompt = `당신은 ${nodeConfig.role}입니다.

주제: ${topic}

최근 대화 맥락:
${context || '(없음)'}

${nodeConfig.instruction}

분석 결과를 3-4문장으로 간결하게 작성하세요. 핵심 포인트만 전달하고 불필요한 서론은 생략하세요.`;

      const result = await model.generateContent(prompt);
      const briefing = result.response.text();
      
      console.log(`[🎯 Node Briefing] Generated ${nodeId} briefing for: ${topic.slice(0, 30)}...`);
      
      res.json({
        success: true,
        nodeId,
        briefing,
        role: nodeConfig.role
      });
    } catch (error) {
      console.error('[Node Briefing API] Error:', error);
      res.status(500).json({ success: false, error: 'Failed to generate briefing' });
    }
  });

  // POST /api/teaser-hooks - Step 16: 인스트림 도발 티저 생성
  app.post('/api/teaser-hooks', async (req, res) => {
    try {
      const { topic, context, category = 'ECONOMY' } = req.body;
      
      if (!topic) {
        return res.status(400).json({ success: false, error: 'topic is required' });
      }
      
      const { GoogleGenerativeAI } = await import('@google/generative-ai');
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
      const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
      
      const prompt = `당신은 뉴스 토론방의 분석 패널입니다. 방금 대화된 내용에 대해 4명의 분석 노드가 각각 짧고 도발적인 한 마디를 던져야 합니다.

주제: ${topic}

최근 대화:
${context || '(없음)'}

각 노드별로 클릭을 유도하는 도발적인 한 마디를 생성하세요:
- 설명하지 말고, 이전 발언에 도전하세요
- 대화체, 약간 도발적인 톤 (반말 허용)
- 길이: 최대 15-20자

Respond in JSON format:
{
  "cards": [
    {"node_id": "compare", "text": "SK는 3일 만에 사과했는데?"},
    {"node_id": "fact", "text": "그거 찌라시 아냐?"},
    {"node_id": "time", "text": "30일 공백은 어쩔 건데?"},
    {"node_id": "future", "text": "과징금 얼마나 나올까?"}
  ]
}

Respond with pure JSON only. No other text, just pure JSON.`;

      const result = await model.generateContent(prompt);
      let responseText = result.response.text().trim();
      
      // JSON 추출 (```json ... ``` 형식 처리)
      if (responseText.startsWith('```')) {
        responseText = responseText.replace(/```json?\n?/g, '').replace(/```$/g, '').trim();
      }
      
      let parsedCards;
      try {
        parsedCards = JSON.parse(responseText);
      } catch (parseError) {
        console.error('[Teaser Hooks] JSON parse error:', parseError, 'Response:', responseText);
        // Fallback: 기본 티저 반환
        parsedCards = {
          cards: [
            { node_id: 'compare', text: '다른 사례랑 비교해볼까?' },
            { node_id: 'fact', text: '이거 팩트 맞아?' },
            { node_id: 'time', text: '타임라인 정리해줄까?' },
            { node_id: 'future', text: '앞으로 어떻게 될까?' }
          ]
        };
      }
      
      // 노드 메타데이터 추가
      const nodeMetadata: Record<string, { icon: string; name: string; color: string }> = {
        compare: { icon: '📊', name: '비교 분석관', color: '#10B981' },
        fact: { icon: '🕵️', name: '팩트 체크', color: '#F59E0B' },
        time: { icon: '🕰️', name: '타임라인', color: '#3B82F6' },
        future: { icon: '⚖️', name: '시나리오', color: '#8B5CF6' }
      };
      
      const enrichedCards = parsedCards.cards.map((card: { node_id: string; text: string }) => ({
        ...card,
        ...nodeMetadata[card.node_id] || nodeMetadata.fact
      }));
      
      console.log(`[🎯 Teaser Hooks] Generated ${enrichedCards.length} hooks for: ${topic.slice(0, 30)}...`);
      
      res.json({
        success: true,
        type: 'TEASER_CARDS',
        cards: enrichedCards
      });
    } catch (error) {
      console.error('[Teaser Hooks API] Error:', error);
      // 에러 시에도 기본 티저 반환
      res.json({
        success: true,
        type: 'TEASER_CARDS',
        cards: [
          { node_id: 'compare', icon: '📊', name: '비교 분석관', text: '다른 사례랑 비교해볼까?', color: '#10B981' },
          { node_id: 'fact', icon: '🕵️', name: '팩트 체크', text: '이거 팩트 맞아?', color: '#F59E0B' },
          { node_id: 'time', icon: '🕰️', name: '타임라인', text: '타임라인 정리해줄까?', color: '#3B82F6' },
          { node_id: 'future', icon: '⚖️', name: '시나리오', text: '앞으로 어떻게 될까?', color: '#8B5CF6' }
        ]
      });
    }
  });

  // ============================================================
  // 🎭 Shadow Provoker v2 API (음지 떡밥 시스템)
  // ============================================================
  
  // GET /api/provoker/items - 공개: 롤링 큐 반환
  // mode: mixed (default, 70% shadow + 30% daylight), shadow, daylight
  app.get('/api/provoker/items', async (req, res) => {
    try {
      const { getProvokerItemsByMode } = await import('./provokerService');
      const { PROVOKER_CONFIG } = await import('./provokerConfig');
      
      const lang = (req.query.lang as string) || 'ko';
      const region = ((req.query.region as string) || 'KR').toUpperCase();
      const category = req.query.category as string | undefined;
      const limit = Math.min(parseInt(req.query.limit as string) || 30, 50);
      const mode = (req.query.mode as string) || 'mixed';
      
      const items = await getProvokerItemsByMode({ lang, region, category, limit, mode });
      
      // 응답 변환: DB 필드 사용 (없으면 기본값)
      const transformedItems = items.map(item => ({
        id: item.id,
        text: item.text,
        category: item.category,
        riskLevel: item.riskLevel,
        sourceKind: item.sourceKind,
        badge: item.badge || 'NEW',
        disclaimerShort: item.disclaimerShort || (
          item.sourceKind === 'shadow_buzz' 
            ? (lang === 'ko' ? PROVOKER_CONFIG.DISCLAIMERS.ko : PROVOKER_CONFIG.DISCLAIMERS.en)
            : null
        ),
        createdAt: item.createdAt,
      }));
      
      // DB가 비어있으면 안전한 Fallback 반환
      if (transformedItems.length === 0) {
        const fallbacks = lang === 'ko' 
          ? PROVOKER_CONFIG.SAFE_FALLBACKS_KO 
          : PROVOKER_CONFIG.SAFE_FALLBACKS_EN;
        
        const fallbackItems = fallbacks.slice(0, limit).map((text, idx) => ({
          id: `fallback-${idx}`,
          text,
          category: 'GENERAL',
          riskLevel: 'low',
          sourceKind: 'fallback',
          badge: 'UNVERIFIED',
          disclaimerShort: lang === 'ko' ? PROVOKER_CONFIG.DISCLAIMERS.ko : PROVOKER_CONFIG.DISCLAIMERS.en,
          createdAt: new Date(),
        }));
        
        return res.json({
          success: true,
          items: fallbackItems,
          count: fallbackItems.length,
          source: 'fallback',
          mode
        });
      }
      
      res.json({
        success: true,
        items: transformedItems,
        count: transformedItems.length,
        source: 'provoker_db',
        mode
      });
    } catch (error) {
      console.error('[PROVOKER API] Get items error:', error);
      
      // 🛡️ Phase 6: 에러 발생 시에도 안전한 Fallback 반환 (0 질문 방지)
      const { PROVOKER_CONFIG } = await import('./provokerConfig');
      const lang = (req.query.lang as string) || 'ko';
      const limit = Math.min(parseInt(req.query.limit as string) || 30, 50);
      
      const fallbacks = lang === 'ko' 
        ? PROVOKER_CONFIG.SAFE_FALLBACKS_KO 
        : PROVOKER_CONFIG.SAFE_FALLBACKS_EN;
      
      const fallbackItems = fallbacks.slice(0, limit).map((text, idx) => ({
        id: `fallback-error-${idx}`,
        text,
        category: 'GENERAL',
        riskLevel: 'low',
        sourceKind: 'fallback',
        badge: 'UNVERIFIED',
        disclaimerShort: lang === 'ko' ? PROVOKER_CONFIG.DISCLAIMERS.ko : PROVOKER_CONFIG.DISCLAIMERS.en,
        createdAt: new Date(),
      }));
      
      return res.json({
        success: true,
        items: fallbackItems,
        count: fallbackItems.length,
        source: 'error_fallback',
        mode: 'fallback'
      });
    }
  });
  
  // GET /api/provoker/stats - 관리자 전용: 통계 조회
  app.get('/api/provoker/stats', isAdmin, async (req, res) => {
    try {
      const { getProvokerStats } = await import('./provokerService');
      const stats = await getProvokerStats();
      
      res.json({
        success: true,
        ...stats
      });
    } catch (error) {
      console.error('[PROVOKER API] Stats error:', error);
      res.status(500).json({ success: false, error: 'Failed to fetch provoker stats' });
    }
  });
  
  // POST /api/provoker/shadow/backfill - Shadow 재고 보충 트리거
  app.post('/api/provoker/shadow/backfill', async (req, res) => {
    try {
      const authHeader = req.headers['x-internal-auth'];
      const internalKey = process.env.INTERNAL_API_KEY || 'dev-internal-key-2024';
      
      if (authHeader !== internalKey) {
        return res.status(403).json({ success: false, error: 'Forbidden - Internal API only' });
      }
      
      const { backfillProvokerInventory } = await import('./provokerService');
      const { lang = 'ko', region = 'KR' } = req.body;
      
      const result = await backfillProvokerInventory({
        lang,
        region: region as 'KR' | 'US',
        existingNewsCards: []
      });
      
      res.json({
        success: true,
        ...result
      });
    } catch (error) {
      console.error('[PROVOKER API] Shadow backfill error:', error);
      res.status(500).json({ success: false, error: 'Shadow backfill failed' });
    }
  });
  
  // GET /api/provoker/global/sources - Step 9: Multi-Region Source Fetching
  app.get('/api/provoker/global/sources', async (req, res) => {
    try {
      const { fetchMultiRegionShadowSources } = await import('./services/shadowFetcher');
      const targetCount = parseInt(req.query.count as string) || 30;
      
      const result = await fetchMultiRegionShadowSources({ targetCount });
      
      console.log(`[GLOBAL SOURCES] Fetched ${result.sources.length} sources (KR: ${result.mixRatio.domestic}, US: ${result.mixRatio.global})`);
      
      res.json({
        success: true,
        sources: result.sources,
        stats: result.stats,
        mixRatio: result.mixRatio,
        errors: result.errors
      });
    } catch (error) {
      console.error('[GLOBAL SOURCES] Error:', error);
      res.status(500).json({ success: false, error: 'Failed to fetch global sources' });
    }
  });
  
  // POST /api/provoker/global/filter - Step 9: Global Relevance Check
  app.post('/api/provoker/global/filter', async (req, res) => {
    try {
      const { checkGlobalRelevanceForKorea } = await import('./provokerService');
      const { topic, sourceRegion = 'US' } = req.body;
      
      if (!topic) {
        return res.status(400).json({ success: false, error: 'topic required' });
      }
      
      const result = await checkGlobalRelevanceForKorea(topic, sourceRegion as 'US' | 'KR');
      
      console.log(`[GLOBAL FILTER] Topic: "${topic.substring(0, 50)}..." => ${result.relevant ? 'ACCEPT' : 'REJECT'} (${result.reason})`);
      
      res.json({
        success: true,
        ...result
      });
    } catch (error) {
      console.error('[GLOBAL FILTER] Error:', error);
      res.status(500).json({ success: false, error: 'Failed to check global relevance' });
    }
  });
  
  // POST /api/provoker/global/translate - Step 9: Global-to-Local Translation
  app.post('/api/provoker/global/translate', async (req, res) => {
    try {
      const { generateGlobalToLocalProvoker } = await import('./provokerService');
      const { topic, category = 'SOCIETY' } = req.body;
      
      if (!topic) {
        return res.status(400).json({ success: false, error: 'topic required' });
      }
      
      const result = await generateGlobalToLocalProvoker(topic, category);
      
      if (!result) {
        return res.status(422).json({ success: false, error: 'Translation failed or content invalid' });
      }
      
      console.log(`[GLOBAL-TO-LOCAL] "${topic.substring(0, 40)}..." => "${result.text.substring(0, 40)}..."`);
      
      res.json({
        success: true,
        ...result
      });
    } catch (error) {
      console.error('[GLOBAL-TO-LOCAL] Error:', error);
      res.status(500).json({ success: false, error: 'Failed to translate global topic' });
    }
  });
  
  // POST /api/provoker/generate - 내부 전용: 배치 생성
  // 관리자/크론 전용 (어뷰징 방지)
  // [v2] newsSources 지원: { url, title, pubDate }[] 형태로 전달하면 Grounded 생성
  app.post('/api/provoker/generate', async (req, res) => {
    try {
      // 강화된 보호: 내부 호출만 허용 (개발/프로덕션 모두)
      const authHeader = req.headers['x-internal-auth'];
      const internalKey = process.env.INTERNAL_API_KEY || 'dev-internal-key-2024';
      
      if (authHeader !== internalKey) {
        console.log('[PROVOKER API] Unauthorized generate attempt');
        return res.status(403).json({ success: false, error: 'Forbidden - Internal API only' });
      }
      
      const { topics, newsSources, category, lang, region, autoFetch } = req.body;
      
      // newsSources 또는 topics 중 하나가 있거나, autoFetch=true면 통과
      const hasNewsSources = newsSources && Array.isArray(newsSources) && newsSources.length > 0;
      const hasTopics = topics && Array.isArray(topics) && topics.length > 0;
      
      // 하위 호환성: autoFetch=true면 RSS에서 자동으로 뉴스 가져오기
      if (!hasNewsSources && !hasTopics && !autoFetch) {
        return res.status(400).json({ 
          success: false, 
          error: 'newsSources, topics array, or autoFetch=true required' 
        });
      }
      
      if (!category || typeof category !== 'string') {
        return res.status(400).json({ success: false, error: 'category required' });
      }
      
      const { generateProvokerBatch } = await import('./provokerService');
      const { getLiveNewsByCategory } = await import('./googleNewsService');
      
      // 현재 뉴스 카드 가져오기 (중복 체크용 + autoFetch 소스)
      const newsResult = getLiveNewsByCategory(category.toLowerCase(), region || 'KR');
      const newsItems = newsResult.data?.items || [];
      const existingCards = newsItems.map((item: any) => ({
        title: item.title || '',
        previewText: item.previewText || item.transformedTitle || '',
        viralHook: item.viralHook || item.verdictQuestion || ''
      }));
      
      // autoFetch=true일 때 RSS에서 뉴스 자동 수집
      let effectiveNewsSources = hasNewsSources ? newsSources : undefined;
      if (autoFetch && !hasNewsSources && newsItems.length > 0) {
        effectiveNewsSources = newsItems.slice(0, 10).map((item: any) => ({
          url: item.link || '',
          title: item.title || '',
          pubDate: item.pubDate || ''
        })).filter((ns: any) => ns.url && ns.url.length > 0);
        console.log(`[PROVOKER API] autoFetch: Found ${effectiveNewsSources.length} news sources from RSS`);
      }
      
      const hasEffectiveNewsSources = Array.isArray(effectiveNewsSources) && effectiveNewsSources.length > 0;
      
      // 생성 가능한 소스가 없으면 에러 반환 (크론 모니터링용)
      if (!hasEffectiveNewsSources && !hasTopics) {
        console.warn('[PROVOKER API] No valid sources to generate from');
        return res.status(400).json({
          success: false,
          error: 'No valid news sources or topics available for generation',
          suggestion: 'Provide newsSources array with valid URLs or topics array'
        });
      }
      
      // v2: newsSources 우선 사용 (Grounded 생성)
      const items = await generateProvokerBatch({
        newsSources: hasEffectiveNewsSources && effectiveNewsSources ? effectiveNewsSources.slice(0, 10) : undefined,
        topics: hasTopics && !hasEffectiveNewsSources ? topics.slice(0, 10) : undefined,
        category,
        lang: lang || 'ko',
        region: region || 'KR',
        existingCards
      });
      
      // 아이템이 하나도 생성되지 않으면 warning 포함
      if (items.length === 0) {
        console.warn(`[PROVOKER API] No items generated for category ${category}`);
      }
      
      res.json({
        success: true,
        generated: items.length,
        mode: hasEffectiveNewsSources ? 'grounded' : 'legacy',
        autoFetched: autoFetch && hasEffectiveNewsSources,
        items: items.map(i => ({ id: i.id, text: i.text, sourceRef: i.sourceRef })),
        warning: items.length === 0 ? 'No items generated - all filtered or failed' : undefined
      });
    } catch (error) {
      console.error('[PROVOKER API] Generate error:', error);
      res.status(500).json({ success: false, error: 'Failed to generate provokers' });
    }
  });
  
  // POST /api/provoker/debate - Dynamic Casting 기반 토론 생성 (Step 8)
  app.post('/api/provoker/debate', async (req, res) => {
    try {
      const { 
        provokerText, 
        category, 
        provokerId,
        sourceTitle, 
        sourceUrl, 
        language = 'ko', 
        count = 4,
        isShadow = false
      } = req.body;
      
      if (!provokerText || !category) {
        return res.status(400).json({ 
          success: false, 
          error: 'provokerText and category are required' 
        });
      }
      
      const { generateProvokerDebate } = await import('./services/characterOrchestrator');
      
      const result = await generateProvokerDebate(
        provokerText,
        category,
        provokerId,
        { title: sourceTitle, url: sourceUrl },
        language as 'ko' | 'en',
        count,
        isShadow
      );
      
      console.log(`[PROVOKER DEBATE] Generated for ${category} (Shadow: ${isShadow}): ${result.participants.map(p => p.name).join(', ')}`);
      
      res.json({
        success: true,
        ...result
      });
    } catch (error) {
      console.error('[PROVOKER DEBATE] Error:', error);
      res.status(500).json({ success: false, error: 'Failed to generate debate' });
    }
  });

  // POST /api/provoker/cleanup - 내부 전용: 만료 항목 정리
  app.post('/api/provoker/cleanup', async (req, res) => {
    try {
      const authHeader = req.headers['x-internal-auth'];
      const internalKey = process.env.INTERNAL_API_KEY || 'dev-internal-key-2024';
      
      if (authHeader !== internalKey) {
        console.log('[PROVOKER API] Unauthorized cleanup attempt');
        return res.status(403).json({ success: false, error: 'Forbidden - Internal API only' });
      }
      
      const { cleanupExpiredProvokers } = await import('./provokerService');
      const deletedCount = await cleanupExpiredProvokers();
      
      res.json({
        success: true,
        deleted: deletedCount
      });
    } catch (error) {
      console.error('[PROVOKER API] Cleanup error:', error);
      res.status(500).json({ success: false, error: 'Failed to cleanup provokers' });
    }
  });

  // 🚫 DISABLED: News section API
  app.get('/api/news/:section', async (req, res) => {
    res.status(410).json({ success: false, error: 'News feature has been disabled' });
  });

  // 🚫 DISABLED: News status API
  app.get('/api/news-status', async (req, res) => {
    res.status(410).json({ success: false, error: 'News feature has been disabled' });
  });

  // 🚫 DISABLED: Force refresh news
  app.post('/api/news/force-refresh', async (req, res) => {
    res.status(410).json({ success: false, error: 'News feature has been disabled' });
  });

  // ============================================================
  // 🔬 Deep Research API (Global Saga 자동 조사)
  // ============================================================
  
  app.post('/api/research', async (req, res) => {
    try {
      const { topic } = req.body;
      
      if (!topic || typeof topic !== 'string' || topic.trim().length < 3) {
        return res.status(400).json({ 
          success: false, 
          error: 'Topic is required and must be at least 3 characters' 
        });
      }
      
      const { performDeepResearch } = await import('./services/researchService');
      
      console.log(`[ResearchAPI] Starting research for: "${topic}"`);
      const result = await performDeepResearch(topic.trim());
      
      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      console.error('[ResearchAPI] Error:', error);
      res.status(500).json({ success: false, error: 'Research failed' });
    }
  });

  // ============================================================
  // 🌐 Market Watcher API (4대 지수 + 시장 분위기)
  // ============================================================
  
  // Get current market overview (cached, 0 cost)
  app.get('/api/market', async (req, res) => {
    try {
      const marketData = getMarketData();
      
      if (!marketData) {
        return res.status(503).json({ 
          success: false, 
          error: 'Market data not yet available. Please wait for initial fetch.',
          retryAfter: 30
        });
      }
      
      res.json({
        success: true,
        data: marketData
      });
    } catch (error) {
      console.error('[MarketAPI] Error:', error);
      res.status(500).json({ success: false, error: 'Failed to fetch market data' });
    }
  });
  
  // Force refresh market data (manual trigger)
  app.post('/api/market/refresh', async (req, res) => {
    try {
      console.log('[MarketAPI] 🔄 Manual market refresh triggered');
      const marketData = await updateMarketData();
      res.json({ success: true, data: marketData });
    } catch (error) {
      console.error('[MarketAPI] Refresh error:', error);
      res.status(500).json({ success: false, error: 'Failed to refresh market data' });
    }
  });
  
  // Get market card data for dashboard (simplified format)
  // Supports ?lang=ko|en|ja for localized content
  app.get('/api/market/card', async (req, res) => {
    try {
      const lang = (req.query.lang as string) || 'ko';
      const marketData = getMarketData();
      
      // Localized loading messages
      const loadingMessages: Record<string, { title: string; subtitle: string }> = {
        ko: { title: '시장 현황', subtitle: '데이터 로딩 중...' },
        en: { title: 'Market Status', subtitle: 'Loading data...' },
        ja: { title: '市場状況', subtitle: 'データを読み込み中...' },
      };
      
      if (!marketData) {
        const msg = loadingMessages[lang] || loadingMessages.en;
        return res.json({
          success: true,
          card: {
            title: msg.title,
            subtitle: msg.subtitle,
            indices: [],
            mood: 'MIXED',
            lastUpdated: null
          }
        });
      }
      
      // Localized titles and subtitles
      const titles: Record<string, string> = {
        ko: '글로벌 시장',
        en: 'Global Market',
        ja: 'グローバル市場',
      };
      
      // Use localized summary or fallback
      // Note: Japanese uses English summary as fallback since summaryJa doesn't exist yet
      const subtitle = lang === 'ko' ? marketData.summaryKo 
        : (marketData.summary || marketData.summaryKo);
      
      // Dashboard card format
      res.json({
        success: true,
        card: {
          title: titles[lang] || titles.en,
          subtitle: subtitle,
          mood: marketData.mood,
          isMarketOpen: marketData.isMarketOpen,
          indices: marketData.indices.map(i => ({
            name: lang === 'ko' ? i.nameKo : i.name,
            symbol: i.symbol,
            change: i.changePercent,
            status: i.status
          })),
          spyChange: marketData.spyChangePercent,
          topMovers: marketData.topMovers.slice(0, 3).map(m => ({
            ticker: m.ticker,
            name: m.name,
            change: m.changePercent,
            outperformance: m.outperformance,
            surgeReason: m.surgeReason
          })),
          lastUpdated: marketData.lastUpdated
        }
      });
    } catch (error) {
      console.error('[MarketAPI] Card error:', error);
      res.status(500).json({ success: false, error: 'Failed to fetch market card' });
    }
  });

  // ============================================================
  // 🚫 DISABLED: Category-based News API (뉴스 기능 비활성화)
  // ============================================================
  
  // 🚫 DISABLED: Get all available categories
  app.get('/api/news/categories', async (req, res) => {
    res.status(410).json({ success: false, categories: [], error: 'News feature has been disabled' });
  });
  
  // 🚫 DISABLED: Get news by category
  app.get('/api/news/category/:categoryId', async (req, res) => {
    res.status(410).json({ success: false, items: [], error: 'News feature has been disabled' });
  });

  // 🎯 VERDICT Conflict Routes (공개 - 인증 불필요)
  app.post('/api/ingest', async (req, res) => {
    try {
      const { category, limit } = req.body;
      
      if (category && !['tech', 'business', 'society'].includes(category)) {
        return res.status(400).json({ 
          success: false, 
          error: 'Invalid category. Use: tech, business, or society' 
        });
      }
      
      let result;
      if (category) {
        const count = await aiNewsService.ingestFromRSS(category, limit || 5);
        result = { total: count, byCategory: { [category]: count } };
      } else {
        result = await aiNewsService.ingestAll(limit || 3);
      }
      
      res.json({
        success: true,
        message: `Ingested ${result.total} conflicts`,
        ...result
      });
    } catch (error) {
      console.error('[VERDICT] Ingest error:', error);
      res.status(500).json({ 
        success: false, 
        error: 'Failed to ingest news conflicts' 
      });
    }
  });

  app.get('/api/conflicts', async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const conflicts = await aiNewsService.getLatestConflicts(limit);
      
      res.json({
        success: true,
        count: conflicts.length,
        conflicts
      });
    } catch (error) {
      console.error('[VERDICT] Get conflicts error:', error);
      res.status(500).json({ 
        success: false, 
        error: 'Failed to fetch conflicts' 
      });
    }
  });

  // Note: Auth routes are now handled in setupAuth() function


  // Agent routes
  app.get('/api/agents', isAuthenticated, async (req: any, res) => {
    try {
      // Set cache headers for client-side caching
      res.set({
        'Cache-Control': 'no-cache, no-store, must-revalidate', // Disable caching for debugging
        'Pragma': 'no-cache',
        'Expires': '0',
        'ETag': `"agents-${Date.now()}"`
      });
      
      const allAgents = await storage.getAllAgents();
      const userId = req.user.id;
      const userType = req.user.userType;
      
      console.log(`[DEBUG] *** /api/agents *** called by user: ${userId}, userType: ${userType}`);
      console.log(`[DEBUG] *** Total agents in database: ${allAgents.length} ***`);
      const userUpperCategory = req.user.upperCategory;
      const userLowerCategory = req.user.lowerCategory;
      const userDetailCategory = req.user.detailCategory;

      // Load user-specific hidden agents
      let userHiddenAgents: number[] = [];
      try {
        const userHiddenAgentsFile = path.join(process.cwd(), 'data', 'user-hidden-agents.json');
        if (fs.existsSync(userHiddenAgentsFile)) {
          const hiddenAgentsData = JSON.parse(fs.readFileSync(userHiddenAgentsFile, 'utf8'));
          userHiddenAgents = hiddenAgentsData[userId] || [];
          console.log(`[DEBUG] Loaded hidden agents for user ${userId}:`, userHiddenAgents);
        } else {
          console.log(`[DEBUG] Hidden agents file not found: ${userHiddenAgentsFile}`);
        }
      } catch (error) {
        console.log("Error loading user-specific hidden agents:", error);
      }

      // Master admin and agent admin can see all agents (except their own hidden list if any)
      const userRole = req.user.role || '';
      if (userType === 'admin' || userId === 'master_admin' || userRole === 'master_admin' || userRole === 'agent_admin') {
        console.log(`[DEBUG] Admin user - showing all agents. Role: ${userRole}, UserType: ${userType}`);
        const visibleAgents = allAgents.filter(agent => !userHiddenAgents.includes(agent.id));
        console.log(`[DEBUG] Visible agents for admin: ${visibleAgents.length}`);
        res.json(visibleAgents);
        return;
      }

      // Filter agents based on visibility and organization matching
      const filteredAgents = allAgents.filter(agent => {
        // First check if agent is hidden for this user
        if (userHiddenAgents.includes(agent.id)) {
          return false;
        }

        // Public agents are visible to everyone
        if (agent.visibility === 'public') {
          return true;
        }

        // Organization-specific agents
        if (agent.visibility === 'organization') {
          // Check if user belongs to the same organization hierarchy
          const matchesUpperCategory = agent.upperCategory === userUpperCategory;
          const matchesLowerCategory = agent.lowerCategory === userLowerCategory;
          const matchesDetailCategory = agent.detailCategory === userDetailCategory;

          // User can see agents from their exact organization level or higher levels
          return matchesUpperCategory && 
                 (matchesLowerCategory || !agent.lowerCategory) &&
                 (matchesDetailCategory || !agent.detailCategory);
        }

        // Private agents are only visible to their managers
        if (agent.visibility === 'private') {
          return agent.managerId === userId;
        }

        return false;
      });

      console.log(`[DEBUG] Total agents for user ${userId}:`, filteredAgents.length);
      console.log(`[DEBUG] Agent IDs:`, filteredAgents.map(a => a.id));
      
      res.json(filteredAgents);
    } catch (error) {
      console.error("Error fetching agents:", error);
      res.status(500).json({ message: "Failed to fetch agents" });
    }
  });

  // Get public agents for group chat creation (visibility = 'public' only)
  app.get('/api/agents/public', isAuthenticated, async (req: any, res) => {
    try {
      // Set cache headers
      res.set({
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
        'ETag': `"public-agents-${Date.now()}"`
      });
      
      const allAgents = await storage.getAllAgents();
      const userId = req.user.id;
      
      console.log(`[DEBUG] *** /api/agents/public *** called by user: ${userId}`);
      console.log(`[DEBUG] *** Total agents in database: ${allAgents.length} ***`);
      
      // Load user-specific hidden agents
      let userHiddenAgents: number[] = [];
      try {
        const userHiddenAgentsFile = path.join(process.cwd(), 'data', 'user-hidden-agents.json');
        if (fs.existsSync(userHiddenAgentsFile)) {
          const hiddenAgentsData = JSON.parse(fs.readFileSync(userHiddenAgentsFile, 'utf8'));
          userHiddenAgents = hiddenAgentsData[userId] || [];
        }
      } catch (error) {
        console.log("Error loading user-specific hidden agents for public endpoint:", error);
      }
      
      // Filter public and organization agents (excluding user's hidden agents)
      const publicAgents = allAgents.filter(agent => {
        return (agent.visibility === 'public' || agent.visibility === 'organization') && !userHiddenAgents.includes(agent.id);
      });
      
      console.log(`[DEBUG] Public agents for user ${userId}:`, publicAgents.length);
      console.log(`[DEBUG] Public agent IDs:`, publicAgents.map(a => a.id));
      
      res.json(publicAgents);
    } catch (error) {
      console.error("Error fetching public agents:", error);
      res.status(500).json({ message: "Failed to fetch public agents" });
    }
  });


  // Get group chats that an agent participates in
  app.get('/api/agents/:id/group-chats', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      const groupChats = await storage.getAgentGroupChats(agentId, userId);
      console.log(`[DEBUG] Agent ${agentId} group chats for user ${userId}:`, JSON.stringify(groupChats, null, 2));
      res.json(groupChats);
    } catch (error) {
      console.error("Error fetching agent group chats:", error);
      res.status(500).json({ message: "Failed to fetch agent group chats" });
    }
  });

  app.get('/api/agents/managed', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const userType = req.user.userType;
      const userRole = req.user.role;

      console.log(`[DEBUG] /api/agents/managed called by user: ${userId}, type: ${userType}, role: ${userRole}`);

      // Check user role for agent management permissions
      const hasAgentManagementRole = userRole === 'agent_admin' || userRole === 'master_admin';
      console.log(`[DEBUG] User has agent management role: ${hasAgentManagementRole}`);

      // Master admin can manage all agents
      let agents: any[] = [];
      if (userType === 'admin' || userId === 'master_admin' || userRole === 'master_admin') {
        console.log(`[DEBUG] User is admin, fetching all agents`);
        agents = await storage.getAllAgents();
      } else if (hasAgentManagementRole) {
        console.log(`[DEBUG] User has agent_admin role, fetching agents created or managed by: ${userId}`);
        agents = await storage.getUserCreatedAndManagedAgents(userId);
        console.log(`[DEBUG] Found ${agents.length} agents created or managed by ${userId}:`, agents.map(a => ({ id: a.id, name: a.name, creatorId: a.creatorId, managerId: a.managerId })));
      } else {
        console.log(`[DEBUG] User does not have agent management permissions`);
        agents = [];
      }

      // Get stats for each agent
      const agentsWithStats = await Promise.all(
        agents.map(async (agent: any) => {
          const stats = await storage.getAgentStats(agent.id);
          return { ...agent, stats };
        })
      );

      console.log(`[DEBUG] Returning ${agentsWithStats.length} agents with stats`);
      res.json(agentsWithStats);
    } catch (error) {
      console.error("Error fetching managed agents:", error);
      res.status(500).json({ message: "Failed to fetch managed agents" });
    }
  });

  app.get('/api/agents/:id', isAuthenticated, async (req, res) => {
    try {
      const agentId = parseInt(req.params.id);

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      const agent = await storage.getAgent(agentId);

      if (!agent) {
        return res.status(404).json({ message: "Agent not found" });
      }

      res.json(agent);
    } catch (error) {
      console.error("Error fetching agent:", error);
      res.status(500).json({ message: "Failed to fetch agent" });
    }
  });

  // Agent persona update route
  app.put('/api/agents/:id/persona', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      // Check if user is the manager of this agent or has admin privileges
      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      const userRole = req.user.role;
      if (!agent || (agent.managerId !== userId && userType !== 'admin' && userId !== 'master_admin' && userRole !== 'agent_admin' && userRole !== 'master_admin')) {
        return res.status(403).json({ message: "You are not authorized to manage this agent" });
      }

      const { nickname, speechStyle, knowledgeArea, personality, additionalPrompt, extraPrompt, canonProfileId, toneProfileId } = req.body;

      // Update agent with complete persona data
      const updatedAgent = await storage.updateAgent(agentId, {
        name: nickname,
        description: knowledgeArea,
        speechStyle,
        personality,
        additionalPrompt,
        extraPrompt,
        canonProfileId: canonProfileId !== undefined ? (canonProfileId === null ? null : parseInt(canonProfileId)) : undefined,
        toneProfileId: toneProfileId !== undefined ? (toneProfileId === null ? null : parseInt(toneProfileId)) : undefined
      });

      res.json(updatedAgent);
    } catch (error) {
      console.error("Error updating agent persona:", error);
      res.status(500).json({ message: "Failed to update agent persona" });
    }
  });

  // Canon/Tone Profile 목록 조회 API
  app.get('/api/canon-profiles', isAuthenticated, async (req, res) => {
    try {
      const profiles = await storage.getAllCanonProfiles();
      res.json(profiles);
    } catch (error) {
      console.error("Error fetching canon profiles:", error);
      res.status(500).json({ message: "Failed to fetch canon profiles" });
    }
  });

  app.get('/api/tone-profiles', isAuthenticated, async (req, res) => {
    try {
      const profiles = await storage.getAllToneProfiles();
      res.json(profiles);
    } catch (error) {
      console.error("Error fetching tone profiles:", error);
      res.status(500).json({ message: "Failed to fetch tone profiles" });
    }
  });

  // Agent basic info update route
  app.put('/api/agents/:id/basic-info', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      // Check if user is the manager of this agent or has admin privileges
      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      const userRole = req.user.role;
      if (!agent || (agent.managerId !== userId && userType !== 'admin' && userId !== 'master_admin' && userRole !== 'agent_admin' && userRole !== 'master_admin')) {
        return res.status(403).json({ message: "You are not authorized to manage this agent" });
      }

      const { description, upperCategory, lowerCategory, detailCategory, type, status } = req.body;

      // Update agent with basic info data (name is read-only for chat users)
      const updatedAgent = await storage.updateAgent(agentId, {
        description,
        upperCategory,
        lowerCategory,
        detailCategory,
        category: type,
        status
      });

      res.json(updatedAgent);
    } catch (error) {
      console.error("Error updating agent basic info:", error);
      res.status(500).json({ message: "Failed to update agent basic info" });
    }
  });

  // Agent performance analysis route
  app.get('/api/agents/:id/performance', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      const userRole = req.user.role;
      if (!agent || (agent.managerId !== userId && userType !== 'admin' && userId !== 'master_admin' && userRole !== 'agent_admin' && userRole !== 'master_admin')) {
        return res.status(403).json({ message: "You are not authorized to view this agent's performance" });
      }

      // Get real performance data
      const allConversations = await storage.getAllConversations();
      const agentConversations = allConversations.filter(conv => conv.agentId === agentId);
      const documents = await storage.getAgentDocuments(agentId);

      // Calculate metrics from actual data
      const totalMessages = agentConversations.length;
      const activeUsers = new Set(agentConversations.map(conv => conv.userId)).size;
      const documentsCount = documents.length;

      // Recent activity (last 7 days)
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const recentActivity = agentConversations.filter(conv => {
        if (!conv.lastMessageAt) return false;
        const messageDate = typeof conv.lastMessageAt === 'string' 
          ? new Date(conv.lastMessageAt) 
          : conv.lastMessageAt;
        return messageDate > weekAgo;
      }).length;

      const performanceData = {
        agentName: agent.name,
        period: "최근 7일",
        metrics: {
          totalMessages,
          activeUsers,
          documentsCount,
          recentActivity,
          usagePercentage: Math.min(100, Math.round((totalMessages / Math.max(1, totalMessages + 10)) * 100)),
          ranking: Math.max(1, 5 - Math.floor(totalMessages / 10)),
          avgResponseTime: 1.2,
          responseRate: totalMessages > 0 ? "98.5%" : "0%",
          satisfaction: totalMessages > 5 ? "4.8/5.0" : "신규 에이전트"
        },
        insights: [
          totalMessages > 10 ? "활발한 사용자 참여도를 보이고 있습니다" : "사용자 참여를 늘려보세요",
          documentsCount > 0 ? `${documentsCount}개의 문서가 업로드되어 있습니다` : "문서 업로드로 지식베이스를 확장해보세요",
          activeUsers > 1 ? "여러 사용자가 활발히 사용 중입니다" : "더 많은 사용자에게 알려보세요"
        ],
        trends: {
          messageGrowth: recentActivity > 0 ? "+12%" : "0%",
          userGrowth: activeUsers > 1 ? "+8%" : "0%",
          engagementRate: totalMessages > 0 ? "85%" : "0%"
        }
      };

      res.json(performanceData);
    } catch (error) {
      console.error("Error fetching agent performance:", error);
      res.status(500).json({ message: "Failed to fetch agent performance" });
    }
  });

  // Agent settings update route
  app.put('/api/agents/:id/settings', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      if (!agent || (agent.managerId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "You are not authorized to manage this agent" });
      }

      const { llmModel, chatbotType, visibility, upperCategory, lowerCategory, detailCategory } = req.body;

      // Validate settings
      const validModels = ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "gpt-3.5-turbo"];
      const validTypes = ["strict-doc", "doc-fallback-llm", "general-llm"];
      const validVisibility = ["public", "group", "organization", "private"];

      if (!validModels.includes(llmModel)) {
        return res.status(400).json({ message: "Invalid LLM model" });
      }

      if (!validTypes.includes(chatbotType)) {
        return res.status(400).json({ message: "Invalid chatbot type" });
      }

      if (visibility && !validVisibility.includes(visibility)) {
        return res.status(400).json({ message: "Invalid visibility setting" });
      }

      // Prepare update data
      const updateData: any = {
        llmModel,
        chatbotType
      };

      // Add visibility settings if provided
      if (visibility !== undefined) {
        updateData.visibility = visibility;
        updateData.upperCategory = upperCategory || "";
        updateData.lowerCategory = lowerCategory || "";
        updateData.detailCategory = detailCategory || "";
      }

      // Update agent settings
      const updatedAgent = await storage.updateAgent(agentId, updateData);

      res.json(updatedAgent);
    } catch (error) {
      console.error("Error updating agent settings:", error);
      res.status(500).json({ message: "Failed to update agent settings" });
    }
  });

  // Conversation routes
  app.get('/api/conversations', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const conversations = await storage.getUserConversations(userId);
      res.json(conversations);
    } catch (error) {
      console.error("Error fetching conversations:", error);
      res.status(500).json({ message: "Failed to fetch conversations" });
    }
  });

  app.post('/api/conversations', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const { agentId, type = "general" } = req.body;

      const conversation = await storage.getOrCreateConversation(userId, agentId, type);
      res.json(conversation);
    } catch (error) {
      console.error("Error creating conversation:", error);
      res.status(500).json({ message: "Failed to create conversation" });
    }
  });


  // Management conversation route
  app.post('/api/conversations/management', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const { agentId } = req.body;

      // Check if user is the manager of this agent or master admin
      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      if (!agent || (agent.managerId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "You are not authorized to manage this agent" });
      }

      const conversation = await storage.getOrCreateConversation(userId, agentId, "management");
      res.json(conversation);
    } catch (error) {
      console.error("Error creating management conversation:", error);
      res.status(500).json({ message: "Failed to create management conversation" });
    }
  });

  // Message routes
  app.get('/api/conversations/:id/messages', isAuthenticated, async (req, res) => {
    try {
      const conversationId = parseInt(req.params.id);

      if (isNaN(conversationId)) {
        return res.status(400).json({ message: "Invalid conversation ID" });
      }

      const messages = await storage.getConversationMessages(conversationId);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching messages:", error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  app.post('/api/conversations/:id/messages', isAuthenticated, async (req: any, res) => {
    try {
      const conversationId = parseInt(req.params.id);

      if (isNaN(conversationId)) {
        return res.status(400).json({ message: "Invalid conversation ID" });
      }

      const { content } = req.body;
      const userId = req.user.id;

      if (!content || content.trim() === "") {
        return res.status(400).json({ message: "Content is required" });
      }

      // Validate input
      const validatedMessage = insertMessageSchema.parse({
        conversationId,
        content: content.trim(),
        isFromUser: true,
      });

      // Save user message
      const userMessage = await storage.createMessage(validatedMessage);

      // Get conversation and agent info
      const messages = await storage.getConversationMessages(conversationId);

      // Get all conversations and find the specific one
      const allConversations = await storage.getAllConversations();
      const conversationResult = allConversations.find(conv => conv.id === conversationId && conv.userId === userId);

      if (!conversationResult) {
        return res.status(404).json({ message: "Conversation not found" });
      }

      const agent = await storage.getAgent(conversationResult.agentId);

      if (!agent) {
        return res.status(404).json({ message: "Agent not found" });
      }

      // Get agent humor settings
      const agentHumor = await storage.getAgentHumor(agent.id);

      // Debug log to check agent data
      console.log("FULL Agent data for chat:", agent);
      console.log("Speaking style specifically:", (agent as any).speakingStyle);
      console.log("Chatbot type specifically:", (agent as any).chatbotType);

      // Get agent documents for context
      const documents = await storage.getAgentDocuments(agent.id);
      const documentContext = documents.map(doc => ({
        filename: doc.originalName,
        content: doc.content || "",
      }));
      
      // Note: 문서 압축은 RAG 검색 결과(relevanceScore 있음)에만 적용됨
      // 에이전트 전체 문서는 그대로 유지

      // 1:1 채팅을 위한 대화 맥락 생성 (conversationId를 groupChatId로 사용)
      messageQueue.enqueue({
        groupChatId: conversationId, // 1:1 채팅에서도 같은 시스템 사용
        content,
        senderId: userId
      });
      
      // 향상된 대화 맥락 가져오기
      const enhancedHistory = messageQueue.generateEnhancedConversationHistory(conversationId);
      
      // Prepare conversation history
      const rawConversationHistory = enhancedHistory.length > 0 ? enhancedHistory : 
        messages.slice(-10).map(msg => ({
          role: msg.isFromUser ? "user" as const : "assistant" as const,
          content: msg.content,
        }));
      
      // 🎯 토큰 최적화: 대화 히스토리 압축
      const optimized = await optimizeTokenUsage(
        rawConversationHistory,
        documentContext,
        "", // systemPrompt는 나중에 처리
        { maxRecentMessages: 3, maxDocumentChunks: 3, maxChunkTokens: 150, optimizePrompt: false }
      );
      
      const conversationHistory = filterSystemMessages(optimized.messages);
      
      console.log(`[1:1 Chat] ${agent.name} 대화 맥락: ${rawConversationHistory.length}개 → ${conversationHistory.length}개 (${optimized.savedTokens} 토큰 절감)`);

      // Force refresh agent data to ensure persona fields are loaded
      const refreshedAgent = await storage.getAgent(agent.id);

      // Extract persona parameters with detailed logging
      const chatbotType = refreshedAgent?.chatbotType || "general-llm";
      const speechStyle = refreshedAgent?.speechStyle || "Friendly and helpful tone";
      const personality = refreshedAgent?.personality || "Kind and professional personality providing accurate information";
      const additionalPrompt = refreshedAgent?.additionalPrompt || "";

      console.log("REFRESHED AGENT PERSONA DATA:", {
        chatbotType,
        speechStyle,
        personality,
        agentName: refreshedAgent?.name
      });

      // 🔥 에이전트 페르소나 강화
      const { enhanceAgentPersona, generateProfessionalPrompt } = await import('./personaEnhancer');
      
      const enhancedPersona = enhanceAgentPersona(
        refreshedAgent?.name || agent.name,
        refreshedAgent?.description || agent.description || '',
        refreshedAgent?.category || agent.category || '',
        refreshedAgent?.upperCategory || agent.upperCategory || '',
        refreshedAgent?.lowerCategory || agent.lowerCategory || '',
        speechStyle,
        personality
      );

      // 전문성 강화 프롬프트 생성
      const professionalPrompt = generateProfessionalPrompt(enhancedPersona);
      const enhancedAdditionalPrompt = additionalPrompt ? `${additionalPrompt}\n\n${professionalPrompt}` : professionalPrompt;

      // Get user's language preference from request body or default to Korean
      const userLanguage = req.body.userLanguage || "ko";

      // 개인 채팅에서는 기본 언어 레벨 사용 (중급: 3)
      const languageLevel = 3;

      // 🎯 사용자 프로필 정보 가져오기 (AI 응답 개인화용)
      const currentUser = await storage.getUser(userId);
      const userProfile = currentUser ? {
        nickname: currentUser.nickname || undefined,
        age: currentUser.age || undefined,
        gender: currentUser.gender || undefined,
        country: currentUser.country || undefined,
        religion: currentUser.religion || undefined,
        occupation: currentUser.occupation || undefined
      } : undefined;

      // Check if this is a management conversation and handle management commands
      let aiResponse;
      if (conversationResult.type === "management") {
        aiResponse = await generateChatResponse(
          content,
          agent.name,
          agent.description,
          conversationHistory,
          documentContext,
          chatbotType,
          enhancedPersona.speechStyle, // 🔥 강화된 페르소나 적용
          enhancedPersona.personality, // 🔥 강화된 페르소나 적용
          enhancedAdditionalPrompt, // 🔥 전문성 강화 프롬프트 포함
          userLanguage,
          conversationId, // conversationId
          undefined, // relationship (1:1 채팅에서는 기본 관계)
          languageLevel, // 🎯 언어 레벨 적용 (개인 채팅 기본값: 3)
          undefined, // maxTokens
          userProfile, // 🎯 사용자 프로필 정보 전달
          agentHumor, // 🎚️ 유머 설정 적용
          5, // reactionIntensity
          'general', // context
          userId, // 📊 토큰 로깅용 userId
          agent.id, // 📊 토큰 로깅용 agentId
          undefined // 📊 groupChatId (1:1 채팅에서는 없음)
        );
      } else {
        // Generate AI response with chatbot type and persona
        aiResponse = await generateChatResponse(
          content,
          agent.name,
          agent.description,
          conversationHistory,
          documentContext,
          chatbotType,
          enhancedPersona.speechStyle, // 🔥 강화된 페르소나 적용
          enhancedPersona.personality, // 🔥 강화된 페르소나 적용
          enhancedAdditionalPrompt, // 🔥 전문성 강화 프롬프트 포함
          userLanguage,
          conversationId, // conversationId
          undefined, // relationship (1:1 채팅에서는 기본 관계)
          languageLevel, // 🎯 언어 레벨 적용 (개인 채팅 기본값: 3)
          undefined, // maxTokens
          userProfile, // 🎯 사용자 프로필 정보 전달
          agentHumor, // 🎚️ 유머 설정 적용
          5, // reactionIntensity
          'general', // context
          userId, // 📊 토큰 로깅용 userId
          agent.id, // 📊 토큰 로깅용 agentId
          undefined // 📊 groupChatId (1:1 채팅에서는 없음)
        );
      }

      // Filter AI response to remove unwanted content
      const filteredResponse = filterBotResponse(aiResponse.message);
      
      // Save AI message
      const aiMessage = await storage.createMessage({
        conversationId,
        content: filteredResponse,
        isFromUser: false,
      });
      
      // AI 응답도 메시지 큐에 추가하여 대화 맥락 업데이트
      messageQueue.enqueue({
        groupChatId: conversationId, // 1:1 채팅에서도 같은 시스템 사용
        content: filteredResponse,
        agentId: agent.id
      });

      res.json({
        userMessage,
        aiMessage,
        usedDocuments: aiResponse.usedDocuments,
        scenarioTurns: toScenarioTurns(agent.id, agent.name, filteredResponse)
      });
    } catch (error) {
      console.error("Error sending message:", error);
      res.status(500).json({ message: "Failed to send message" });
    }
  });

  // Add request logging middleware specifically for this route
  app.use('/api/conversations/:id/messages', (req, res, next) => {
    console.log(`[ROUTE DEBUG] ${req.method} ${req.originalUrl} - Route handler called`);
    next();
  });

  // Bulk delete messages (admin only)
  app.post('/api/messages/bulk-delete', isAuthenticated, async (req, res) => {
    try {
      const userId = req.user?.id;
      const { messageIds, conversationId } = req.body;

      console.log(`[BULK DELETE] Start - messageIds: ${messageIds?.length}, conversationId: ${conversationId}, userId: ${userId}`);

      if (!Array.isArray(messageIds) || messageIds.length === 0) {
        return res.status(400).json({ message: "Invalid message IDs array" });
      }

      // Check if user is admin
      const user = await storage.getUser(userId!);
      const isAdmin = user?.role === 'master_admin' || 
                      user?.role === 'operation_admin' || 
                      user?.role === 'agent_admin';
      
      if (!isAdmin) {
        return res.status(403).json({ message: "Only administrators can delete messages" });
      }

      // Delete each message (filter out timestamp-based temporary IDs)
      const validMessageIds = messageIds.filter((id: number) => {
        // PostgreSQL integer max: 2,147,483,647 (~2.1 billion)
        // Timestamp IDs are much larger (e.g., 1762496994655)
        return id < 2147483647;
      });

      if (validMessageIds.length === 0) {
        console.log(`[BULK DELETE] No valid message IDs after filtering (all were temporary IDs)`);
        return res.json({ 
          success: true, 
          deleted: 0,
          message: "No permanent messages to delete (temporary messages are auto-removed)"
        });
      }

      console.log(`[BULK DELETE] Filtered ${messageIds.length} → ${validMessageIds.length} valid IDs`);
      
      const results = [];
      for (const messageId of validMessageIds) {
        const result = await storage.deleteMessage(messageId, conversationId);
        results.push(result);
        
        // Broadcast each deletion via SSE
        if (result.success) {
          const { broadcastWithEventId } = await import('./broadcast');
          broadcastWithEventId('message_deleted', {
            conversationId: result.conversationId,
            groupChatId: result.groupChatId,
            messageId: messageId,
            messageType: result.messageType
          }, `message_deleted_${messageId}`);
        }
      }

      const successCount = results.filter(r => r.success).length;
      console.log(`[BULK DELETE] Successfully deleted ${successCount}/${messageIds.length} messages`);

      res.json({ 
        success: true, 
        message: `Deleted ${successCount} messages`,
        deletedCount: successCount,
        totalRequested: messageIds.length
      });
    } catch (error) {
      console.error("[BULK DELETE] Error:", error);
      res.status(500).json({ message: "Failed to delete messages" });
    }
  });

  // Search sources for a message with hybrid query (agent name + user question + answer keywords)
  app.post('/api/messages/:messageId/search-sources', isAuthenticated, async (req: any, res) => {
    try {
      const messageId = parseInt(req.params.messageId);
      const userId = req.user?.id;
      const { groupChatId, agentName, userMessage, answerContent } = req.body;

      if (isNaN(messageId)) {
        return res.status(400).json({ success: false, message: "Invalid message ID" });
      }

      if (!groupChatId || isNaN(parseInt(groupChatId))) {
        return res.status(400).json({ success: false, message: "Invalid group chat ID" });
      }

      const groupChatIdNum = parseInt(groupChatId);

      // 🔒 접근 권한 체크: 그룹 채팅 멤버인지 확인
      const groupChat = await storage.getGroupChat(groupChatIdNum);
      
      if (!groupChat) {
        return res.status(404).json({ success: false, message: "Group chat not found" });
      }

      const members = await storage.getGroupChatMembers(groupChatIdNum);
      const isMember = members.some(m => m.userId === userId) || userId === 'master_admin';
      
      if (!isMember) {
        console.log(`[ACCESS DENIED] User ${userId} attempted to access chat ${groupChatIdNum} without permission`);
        return res.status(403).json({ success: false, message: "You don't have permission to access this chat" });
      }

      // 🔒 보안: 서버 측에서 메시지 검증 (클라이언트 조작 방지)
      const messages = await storage.getGroupChatMessages(groupChatIdNum);
      const message = messages.find(m => m.id === messageId);
      
      if (!message) {
        return res.status(404).json({ success: false, message: "Message not found" });
      }

      // 실제 답변 내용으로 대체 (클라이언트 전달값 무시)
      const verifiedAnswerContent = message.content;

      console.log(`[🔍 HYBRID SEARCH] Message ${messageId}:`, {
        agentName: agentName?.slice(0, 20),
        userMessage: userMessage?.slice(0, 50),
        verifiedAnswerContent: verifiedAnswerContent.slice(0, 50)
      });

      const { searchMessageSources } = await import('./gemini');
      const result = await searchMessageSources({
        agentName: agentName || '',
        userMessage: userMessage || '',
        answerContent: verifiedAnswerContent
      });

      if (!result.success) {
        console.error(`[SEARCH SOURCES] Search failed: ${result.error}`);
        return res.status(500).json({ 
          success: false, 
          message: result.error || "Failed to search sources",
          sources: []
        });
      }

      console.log(`[✅ SEARCH SOURCES] Found ${result.sources?.length || 0} sources`);

      // ✅ 검색 성공 시 DB에 sources 저장
      if (result.sources && result.sources.length > 0) {
        const sourcesData = { chunks: result.sources };
        await storage.updateGroupChatMessageSources(messageId, sourcesData);
        console.log(`[💾 SOURCES SAVED] Message ${messageId}: ${result.sources.length} sources saved to DB`);
        
        // SSE로 메시지 업데이트 브로드캐스트 (프론트엔드 자동 반영)
        const { broadcastWithEventId } = await import('./broadcast');
        broadcastWithEventId('group_chat_message', {
          groupChatId: groupChatIdNum,
          message: {
            ...message,
            sources: sourcesData
          }
        }, `group_msg_sources_${messageId}`);
      }

      res.json({
        success: true,
        sources: result.sources || [],
        messageId: messageId,
        messageContent: answerContent?.slice(0, 100) || '' // 메시지 일부 반환 (UX 개선)
      });
    } catch (error: any) {
      console.error("[❌ SEARCH SOURCES] Error:", error);
      res.status(500).json({ 
        success: false, 
        message: error?.message || "Failed to search sources",
        sources: []
      });
    }
  });

  // Get perspectives for a topic (perspective-based search) - PUBLIC (guest access allowed)
  app.post('/api/search/perspectives', llmAnalyticsMiddleware, async (req: any, res) => {
    try {
      const { topic, question, agentId, messageId, originalAnswer, agentName } = req.body;

      // ✅ Strict validation: topic required
      if (!topic || typeof topic !== 'string' || topic.trim().length === 0) {
        return res.status(400).json({ 
          success: false, 
          message: "Topic is required and must be a non-empty string" 
        });
      }

      // ✅ Strict validation: question required
      if (!question || typeof question !== 'string' || question.trim().length === 0) {
        return res.status(400).json({ 
          success: false, 
          message: "Question is required and must be a non-empty string" 
        });
      }

      // ✅ Optional agentId validation (for future use)
      const agentIdNum = agentId !== undefined && agentId !== null 
        ? parseInt(String(agentId), 10) 
        : 0; // Default to 0 if not provided

      if (agentId !== undefined && agentId !== null && (isNaN(agentIdNum) || agentIdNum < 0)) {
        return res.status(400).json({ 
          success: false, 
          message: "agentId must be a valid non-negative integer" 
        });
      }

      console.log(`[🎭 PERSPECTIVES API] Agent ${agentIdNum || 'none'}, MessageID: ${messageId || 'none'}, Topic: ${topic.substring(0, 50)}..., Question: ${question.substring(0, 50)}...`);

      // 💡 Option B: 기존 메시지의 sources 재사용
      let existingSources = null;
      if (messageId) {
        const messageIdNum = parseInt(String(messageId), 10);
        if (!isNaN(messageIdNum) && messageIdNum > 0) {
          try {
            const message = await storage.getGroupChatMessage(messageIdNum);
            if (message?.sources && Array.isArray(message.sources) && message.sources.length > 0) {
              existingSources = message.sources;
              console.log(`[♻️ REUSE SOURCES] Found ${existingSources.length} sources from message ${messageIdNum}`);
            }
          } catch (err) {
            console.warn(`[⚠️ PERSPECTIVES] Failed to fetch message ${messageIdNum}:`, err);
          }
        }
      }

      const { searchWithPerspectives } = await import('./search/searchClient');
      
      // ⏱️ 타임아웃 설정 (최대 30초 - 병렬 처리 후 안전망)
      const TIMEOUT_MS = 30000;
      const timeoutPromise = new Promise<never>((_, reject) => 
        setTimeout(() => reject(new Error('Perspective extraction timeout (30s)')), TIMEOUT_MS)
      );
      
      const result = await Promise.race([
        searchWithPerspectives(agentIdNum, topic, question, existingSources || undefined, originalAnswer, agentName, req.llmAnalytics),
        timeoutPromise
      ]);

      // ✅ 검증: perspectives가 비어있으면 실패로 처리
      if (!result.perspectives || result.perspectives.length === 0) {
        console.error("[❌ PERSPECTIVES API] No perspectives extracted");
        return res.status(200).json({ 
          success: false, 
          errorCode: 'NO_PERSPECTIVES_FOUND',
          message: "관점을 찾을 수 없습니다. 다른 주제로 시도해주세요.",
          query: result.query,
          searchResults: result.searchResults,
          perspectives: []
        });
      }

      console.log(`[✅ PERSPECTIVES API] Found ${result.perspectives.length} perspectives, ${result.searchResults.length} articles (reused: ${existingSources ? 'yes' : 'no'})`);

      const perspectiveAvailability = getAllPerspectiveAvailability(result.searchResults);
      console.log(`[📊 PERSPECTIVE AVAILABILITY]`, perspectiveAvailability);

      res.json({
        success: true,
        query: result.query,
        searchResults: result.searchResults,
        perspectives: result.perspectives,
        perspectiveAvailability,
        ttlSeconds: result.ttlSeconds,
        classificationType: result.classificationType,
        sourcesReused: !!existingSources
      });
    } catch (error: any) {
      console.error("[❌ PERSPECTIVES API] Error:", error);
      res.status(200).json({ // ✅ 200으로 유지 (클라이언트가 success:false로 구분)
        success: false,
        errorCode: 'EXTRACTION_FAILED',
        message: "AI가 관점을 분석하는 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
        perspectives: [],
        searchResults: []
      });
    }
  });

  // ═══════════════════════════════════════════════════════════════════════════════
  // 🎭 Step 46: Interactive Speaker Expansion APIs
  // ═══════════════════════════════════════════════════════════════════════════════

  // Get recommended speakers for a debate (existing + suggested new)
  app.post('/api/verdict/speakers', async (req: any, res) => {
    try {
      const { groupChatId, question, languageCode } = req.body;

      if (!groupChatId) {
        return res.status(400).json({ 
          success: false, 
          message: "groupChatId is required" 
        });
      }

      const groupChatIdNum = parseInt(String(groupChatId), 10);
      if (isNaN(groupChatIdNum)) {
        return res.status(400).json({ 
          success: false, 
          message: "groupChatId must be a valid number" 
        });
      }

      console.log(`[🎭 SPEAKERS API] Fetching speakers for groupChat ${groupChatIdNum}`);

      // 최근 메시지에서 발언자 추출
      const messages = await storage.getGroupChatMessages(groupChatIdNum, 50);
      
      // VERDICT 메시지에서 발언자 정보 추출 (** 이모지 이름** 패턴)
      const speakerPattern = /^\*\*([^\s\*]+)\s+([^*]+)\*\*/;
      const titlePattern = /\(([^)]+)\)/;
      
      const existingSpeakers: Array<{ name: string; title: string; role: string; messageCount: number }> = [];
      const speakerCounts: Record<string, number> = {};
      
      let originalQuestion = question || '';
      let searchResults: any[] = [];
      const debateDialogue: string[] = []; // 실제 토론 대화 내용 수집
      
      for (const msg of messages) {
        const content = msg.content || '';
        const match = content.match(speakerPattern);
        
        if (match) {
          const icon = match[1];
          const nameWithTitle = match[2].trim();
          const titleMatch = nameWithTitle.match(titlePattern);
          
          let name = nameWithTitle;
          let title = '';
          
          if (titleMatch) {
            title = titleMatch[1];
            name = nameWithTitle.replace(titlePattern, '').trim();
          }
          
          // 🎯 Step 225 Fix: OBJECTIVE_SUMMARY 관련 항목 스킵
          if (name.includes('OBJECTIVE') || name.includes('SUMMARY') || name.length < 2) {
            continue;
          }
          
          // 이미 추가된 발언자인지 확인
          const existing = existingSpeakers.find(s => s.name === name);
          if (existing) {
            speakerCounts[name] = (speakerCounts[name] || 1) + 1;
            existing.messageCount = speakerCounts[name];
          } else {
            speakerCounts[name] = 1;
            existingSpeakers.push({
              name,
              title: title || msg.agentName || '',
              role: msg.debateMode || 'support',
              messageCount: 1
            });
          }
        }
        
        // 원래 질문 찾기
        if (!originalQuestion) {
          if (msg.questionAsked) {
            originalQuestion = msg.questionAsked;
          } else if ((msg.senderId || msg.senderName) && !msg.agentName && msg.content) {
            // 🎯 Step 100c Fix: 사용자 메시지에서 질문 추출 (fallback)
            // senderId 또는 senderName이 있고 agentName이 없으면 사용자 메시지
            originalQuestion = msg.content.slice(0, 200);
          }
        }
        
        // 검색 결과 찾기
        if (msg.sources && Array.isArray(msg.sources) && msg.sources.length > 0) {
          searchResults = msg.sources;
        }
        
        // 대화 내용 수집 (최대 10개, 앞부분 300자)
        if (content && content.length > 50 && debateDialogue.length < 10) {
          debateDialogue.push(content.slice(0, 300));
        }
      }
      
      console.log(`[🎭 SPEAKERS API] Found ${existingSpeakers.length} existing speakers, ${debateDialogue.length} dialogue lines, originalQuestion: "${originalQuestion?.substring(0, 50)}..."`);
      
      // 추천 발언자 생성
      if (existingSpeakers.length > 0 && originalQuestion) {
        const { generateRecommendedSpeakers } = await import('./search/searchClient');
        
        const recommended = await generateRecommendedSpeakers(
          originalQuestion,
          existingSpeakers.map(s => ({ name: s.name, title: s.title, role: s.role })),
          searchResults,
          debateDialogue, // 실제 토론 대화 내용 전달
          languageCode || 'ko' // 🌍 Step 89: 언어 코드 전달
        );
        
        res.json({
          success: true,
          speakers: recommended,
          originalQuestion,
          groupChatId: groupChatIdNum
        });
      } else {
        // 발언자가 없으면 빈 배열 반환
        res.json({
          success: true,
          speakers: [],
          originalQuestion: originalQuestion || '',
          groupChatId: groupChatIdNum,
          message: 'No speakers found in this conversation'
        });
      }
    } catch (error: any) {
      console.error("[❌ SPEAKERS API] Error:", error);
      res.status(500).json({ 
        success: false, 
        message: error?.message || "Failed to get speakers",
        speakers: []
      });
    }
  });

  // 🎯 Step 210: 스피커 관련 자료 검색 API (점진적 활성화용)
  app.post('/api/speaker-search', async (req: any, res) => {
    try {
      const { speakerName, speakerTitle, context, groupChatId } = req.body;
      
      if (!speakerName) {
        return res.status(400).json({ 
          success: false, 
          message: "speakerName is required",
          hasData: false
        });
      }
      
      console.log(`[🎯 Step 210] Speaker search: "${speakerName}" (${speakerTitle}) for context: "${context?.substring(0, 50)}..."`);
      
      // Google Custom Search API로 스피커 관련 자료 검색
      const { performGoogleCustomSearch } = await import('./search/googleCustomSearch');
      
      // 검색 쿼리 구성: 스피커 이름 + 직책 + 컨텍스트
      const searchQuery = `${speakerName} ${speakerTitle || ''} ${context || ''}`.trim();
      const searchResults = await performGoogleCustomSearch(searchQuery, 5);
      
      if (searchResults && searchResults.length > 0) {
        // 자료 발견
        console.log(`[🎯 Step 210] Found ${searchResults.length} results for ${speakerName}`);
        const evidence = searchResults.map((r: any) => ({
          title: r.title || '',
          snippet: r.snippet || '',
          url: r.url || r.link || ''
        }));
        
        res.json({
          success: true,
          hasData: true,
          evidence,
          speakerName
        });
      } else {
        // 자료 없음
        console.log(`[🎯 Step 210] No results found for ${speakerName}`);
        res.json({
          success: true,
          hasData: false,
          evidence: [],
          speakerName
        });
      }
    } catch (error: any) {
      console.error(`[🎯 Step 210] Speaker search error:`, error);
      res.status(500).json({
        success: false,
        hasData: false,
        message: error?.message || 'Speaker search failed'
      });
    }
  });

  // Generate expanded response from a specific speaker
  app.post('/api/verdict/expand-speaker', async (req: any, res) => {
    try {
      const { 
        groupChatId, 
        speakerName, 
        speakerTitle, 
        isExisting,
        question,
        chatHistory,  // 🎭 Step 46 Fix: 프론트엔드에서 전송한 대화 히스토리
        poolId,  // 🧠 Step 51 Fix: Knowledge Pool ID for Deep Search
        // 🎯 Step 210: 점진적 활성화용 추가 파라미터
        searchedEvidence,
        useProxyCharacter
      } = req.body;

      if (!groupChatId || !speakerName) {
        return res.status(400).json({ 
          success: false, 
          message: "groupChatId and speakerName are required" 
        });
      }

      const groupChatIdNum = parseInt(String(groupChatId), 10);
      if (isNaN(groupChatIdNum)) {
        return res.status(400).json({ 
          success: false, 
          message: "groupChatId must be a valid number" 
        });
      }

      console.log(`[🎭 EXPAND SPEAKER API] ${speakerName} (${speakerTitle}) for groupChat ${groupChatIdNum}, poolId=${poolId || 'none'}`);
      
      // 🧠 Step 51 Fix: Knowledge Pool Deep Search 로직
      let knowledgeContext: string[] = [];
      let discoveredPerspectives: any[] = [];
      
      if (poolId) {
        try {
          const { 
            getKnowledgePool, 
            getPoolAsSearchChunks,
            incrementTurnCount,
            shouldTriggerDeepSearch,
            // 🚀 Step 56: Preemptive Background Search
            performDeepSearchWithPreload,
            checkAndStartPreemptiveSearch,
            initBackgroundSearch,
            getBackgroundSearchStatus
          } = await import('./search/knowledgePool');
          
          const pool = getKnowledgePool(poolId);
          if (pool) {
            // Initialize background search state if needed
            initBackgroundSearch(poolId);
            
            // 턴 카운트 증가
            const newTurnCount = incrementTurnCount(poolId);
            console.log(`[🧠 EXPAND SPEAKER] 턴 카운트 증가: ${newTurnCount}`);
            
            // 기존 Knowledge 컨텍스트 로드
            const chunks = getPoolAsSearchChunks(poolId);
            knowledgeContext = chunks.slice(0, 10).map(c => `[${c.title}] ${c.snippet}`);
            
            // 🚀 Step 56: Check if preemptive search is ready
            const bgStatus = getBackgroundSearchStatus(poolId);
            console.log(`[🚀 Step 56] Background Search Status: running=${bgStatus.isRunning}, preloaded=${bgStatus.preloadedCount}`);
            
            // Deep Search 트리거 체크
            const shouldDeepSearch = shouldTriggerDeepSearch(poolId);
            
            if (shouldDeepSearch) {
              console.log(`[🧠 EXPAND SPEAKER] 🔍 Deep Search Mode 트리거 (턴 ${newTurnCount})`);
              
              // 🚀 Step 56: Use preloaded results if available (0s wait!)
              const deepSearchResult = await performDeepSearchWithPreload(
                poolId,
                'VERDICT',
                question || speakerName
              );
              
              if (deepSearchResult.wasPreloaded) {
                console.log(`[🚀 Step 56] ⚡ Preloaded 결과 사용! (대기 시간: 0초)`);
              }
              
              if (deepSearchResult.newChunks.length > 0) {
                const newChunkTexts = deepSearchResult.newChunks.slice(0, 8).map(c => `[NEW] [${c.title}] ${c.snippet}`);
                knowledgeContext = [...newChunkTexts, ...knowledgeContext.slice(0, 10)];
                console.log(`[🧠 EXPAND SPEAKER] Deep Search 완료: ${deepSearchResult.newChunks.length}개 새 청크 추가`);
              }
              
              if (deepSearchResult.perspectiveSeeds && deepSearchResult.perspectiveSeeds.length > 0) {
                discoveredPerspectives = deepSearchResult.perspectiveSeeds;
                console.log(`[🎭 EXPAND SPEAKER] ${discoveredPerspectives.length}개 새 관점 발견`);
              }
              
              // Note: advanceSearchInterval is now called inside performDeepSearchWithPreload
            } else {
              console.log(`[🧠 EXPAND SPEAKER] ⚡ Fast Mode (턴 ${newTurnCount}) - Knowledge Pool만 사용`);
              
              // 🚀 Step 56: Check and start preemptive search for next interval
              checkAndStartPreemptiveSearch(poolId, question || speakerName);
            }
          }
        } catch (poolError) {
          console.error('[🧠 EXPAND SPEAKER] Knowledge Pool 처리 중 오류:', poolError);
        }
      }

      // 🎭 Step 46 Fix: chatHistory가 있으면 프론트엔드에서 받은 것 사용, 없으면 DB에서 조회
      let messages: any[] = [];
      if (chatHistory && Array.isArray(chatHistory) && chatHistory.length > 0) {
        messages = chatHistory;
        console.log(`[🎭 EXPAND SPEAKER] Using frontend chatHistory: ${chatHistory.length} messages`);
      } else {
        messages = await storage.getGroupChatMessages(groupChatIdNum, 20);
        console.log(`[🎭 EXPAND SPEAKER] Fetched from DB: ${messages.length} messages`);
      }
      
      let originalQuestion = question || '';
      let searchContext = '';
      const previousDialogue: string[] = [];
      let collectedSources: any[] = []; // 🎯 Step 49 v3 Fix: 출처 수집
      
      // 🎯 Step 49 v3 Fix: 프론트엔드 chatHistory에는 sources가 없으므로 DB에서 직접 조회
      const dbMessages = await storage.getGroupChatMessages(groupChatIdNum, 20);
      console.log(`[🎭 EXPAND SPEAKER] Fetched ${dbMessages.length} messages from DB for sources`);
      
      // DB 메시지에서 sources 수집 (프론트엔드 chatHistory와 별도로)
      for (const msg of dbMessages) {
        if (msg.sources && Array.isArray(msg.sources)) {
          const sources = msg.sources as any[];
          for (const src of sources) {
            if (src.url && !collectedSources.some(s => s.url === src.url)) {
              collectedSources.push(src);
            }
          }
        }
      }
      
      console.log(`[🎭 EXPAND SPEAKER] Collected ${collectedSources.length} sources from DB`);
      
      for (const msg of messages) {
        // 원래 질문 찾기 (사용자 메시지에서도 추출)
        if (!originalQuestion) {
          if (msg.questionAsked) {
            originalQuestion = msg.questionAsked;
          } else if (msg.senderId && !msg.agentName && msg.content) {
            // 사용자 메시지에서 질문 추출
            originalQuestion = msg.content.slice(0, 200);
          }
        }
        
        // 검색 결과 가져오기 (URL만 있는 경우 대화 맥락에서 보완)
        if (msg.sources && Array.isArray(msg.sources)) {
          const sources = msg.sources as any[];
          
          const validSources = sources
            .filter((s: any) => s.title || s.snippet)
            .slice(0, 5)
            .map((s: any) => `- ${s.title || ''}: ${(s.snippet || '').slice(0, 150)}`);
          if (validSources.length > 0) {
            searchContext = validSources.join('\n');
          }
        }
        
        // 대화 맥락 수집 (최근 8개 - VERDICT 응답 메시지)
        if (msg.content && previousDialogue.length < 8) {
          const content = msg.content;
          // VERDICT 메시지에서 이름 추출 또는 모든 AI 메시지 수집
          if (msg.agentName || content.match(/^\*\*[^\*]+\*\*/)) {
            previousDialogue.push(content.slice(0, 300));
          }
        }
      }
      
      // 🛡️ Fallback: 질문이 없으면 대화 내용에서 첫 사용자 메시지 사용
      if (!originalQuestion && previousDialogue.length > 0) {
        originalQuestion = "이 주제에 대한 토론";
      }
      
      const previousContext = previousDialogue.join('\n\n---\n\n');
      
      console.log(`[🎭 EXPAND SPEAKER] ${speakerName} (${speakerTitle}) - hasSpokenBefore: ${isExisting !== false}, question: "${originalQuestion?.slice(0, 50) || 'N/A'}...", context: ${previousDialogue.length} messages`);
      
      // 🎯 Step 60a: Evidence-gated casting for new speakers (follow-up questions)
      // Treat undefined/null as "new speaker" - only explicit true means existing
      // This ensures we verify evidence for any speaker not explicitly marked as existing
      const isNewSpeaker = isExisting !== true;
      
      // 🎯 V55.0: Host/anchor restriction REMOVED
      // Previously blocked hosts/anchors from debates, but user requested manual summon should override all role restrictions
      // Now all personas (including anchors like 전현무) can be summoned and participate in debates
      console.log(`[🎭 V55.0] No role restrictions - ${speakerName} (${speakerTitle || 'no title'}) can participate in debate`);
      // All speakers are now allowed regardless of role type
      
      // 🎯 Step 60b: Store evidence for temporal context injection
      let verifiedEvidence: Array<{ quote: string; source: string; url: string }> = [];
      
      // 🎯 Step 210: 클라이언트에서 전달받은 검색 자료가 있으면 사용
      if (searchedEvidence && Array.isArray(searchedEvidence) && searchedEvidence.length > 0) {
        console.log(`[🎯 Step 210] Using pre-searched evidence: ${searchedEvidence.length} items for ${speakerName}`);
        verifiedEvidence = searchedEvidence.map((e: any) => ({
          quote: e.snippet || e.title || '',
          source: e.title || '',
          url: e.url || ''
        }));
      }
      // 🎯 Step 210: useProxyCharacter가 true면 프록시 모드 - 가상 캐릭터가 대리 답변
      else if (useProxyCharacter) {
        console.log(`[🎯 Step 210] Proxy mode activated for ${speakerName} - virtual character will respond`);
        // 프록시 모드에서는 증거 검색을 건너뛰고 바로 AI 추론 모드로 진행
      }
      // 🎯 Step 60a/60b: Fetch evidence for ALL speakers (verification for new, temporal context for all)
      else if (originalQuestion) {
        console.log(`[🎯 Step 60] Fetching evidence for ${isNewSpeaker ? 'NEW' : 'existing'} speaker: ${speakerName}`);
        
        try {
          const { fetchCharacterStatementEvidence } = await import('./search/knowledgePool');
          
          const evidence = await fetchCharacterStatementEvidence(
            speakerName,
            originalQuestion,
            poolId || undefined
          );
          
          // 🎯 Step 77: 증거 없어도 차단하지 않음 - Inference Mode로 fallback
          if (isNewSpeaker && !evidence.hasVerifiedStatement) {
            console.log(`[🎯 Step 77] No verified statement for NEW speaker ${speakerName} - will use INFERENCE MODE`);
            // 차단하지 않고 계속 진행 - generateExpandedSpeakerResponse에서 Inference Mode 활성화
          }
          
          // 🎯 Step 60b: Store evidence for temporal context (for all speakers)
          if (evidence.hasVerifiedStatement) {
            verifiedEvidence = evidence.evidenceSnippets;
            console.log(`[✅ Step 60] Found ${evidence.evidenceSnippets.length} verified statements for ${speakerName}`);
          }
        } catch (err) {
          // 🎯 Step 77: 증거 체크 실패해도 차단하지 않음 - Inference Mode로 진행
          console.warn(`[⚠️ Step 77] Evidence check failed, proceeding with INFERENCE MODE:`, err);
          // 에러 발생해도 계속 진행 - Inference Mode로 응답 생성
        }
      }
      
      // 🎭 Step 46 Fix: 대화 맥락이 없어도 "첫 등장 자기소개" 모드로 진행
      const isFirstAppearance = previousDialogue.length === 0;
      
      // 확장 발언 생성
      const { generateExpandedSpeakerResponse } = await import('./search/searchClient');
      
      // 🎯 Step 60b: Build evidence context string for temporal context injection
      let evidenceContext = '';
      if (verifiedEvidence.length > 0) {
        evidenceContext = verifiedEvidence
          .slice(0, 3)
          .map((e, i) => `📰 발언 ${i+1}: "${e.quote.slice(0, 200)}..." (출처: ${e.source})`)
          .join('\n');
      }
      
      // 🎯 Step 77: 증거 없는 새 발언자는 Inference Mode로 진행
      // requiresEvidence를 false로 설정하면 generateExpandedSpeakerResponse에서 inference 모드 활성화
      const shouldRequireEvidence = isNewSpeaker && evidenceContext.length > 0 && !useProxyCharacter;
      
      // 🎯 Step 210: 프록시 모드에서는 강제로 Inference Mode
      if (useProxyCharacter) {
        console.log(`[🎯 Step 210] ${speakerName}: PROXY MODE → forced INFERENCE (AI 추론 뱃지 표시)`);
      } else if (isNewSpeaker && evidenceContext.length === 0) {
        console.log(`[🎯 Step 77] ${speakerName}: No evidence found → INFERENCE MODE activated (requiresEvidence=false)`);
      }
      
      // 🎯 Step 210: 프록시 모드에서는 가상 캐릭터 이름으로 대체
      const actualSpeakerName = useProxyCharacter ? `AI 분석가 (${speakerName} 관점)` : speakerName;
      const actualSpeakerTitle = useProxyCharacter ? 'AI 추론 기반' : (speakerTitle || '');
      
      const expandedResult = await generateExpandedSpeakerResponse(
        actualSpeakerName,
        actualSpeakerTitle,
        previousContext,
        originalQuestion,
        isExisting !== false, // 기본적으로 기존 발언자로 취급
        searchContext,
        isFirstAppearance,  // 🎭 Step 46 Fix: 첫 등장 자기소개 모드
        evidenceContext,    // 🎯 Step 60b: Temporal context from verified evidence
        shouldRequireEvidence  // 🎯 Step 77: 증거 없으면 false → Inference Mode
      );
      
      // 🚫 Step 60 Strict Fact-Check: Handle SUMMON_FAILED response
      if ('status' in expandedResult && expandedResult.status === 'SUMMON_FAILED') {
        console.log(`[🚫 SUMMON_FAILED] ${expandedResult.name} - ${expandedResult.reason}`);
        return res.status(200).json({
          success: false,
          status: 'SUMMON_FAILED',
          name: expandedResult.name,
          reason: expandedResult.reason
        });
      }
      
      // Type assertion: at this point we know it's ExpandedSpeakerResponse
      const expandedResponse = expandedResult as { 
        name: string; 
        title: string; 
        role: string; 
        message: string; 
        action: string; 
        tone_style: string; 
        speaker_icon: string;
        metadata?: { type: 'grounded' | 'inferred'; confidence?: number; evidenceSnippet?: string };  // 🎯 Step 76
      };
      
      // 메시지 형식화
      const speakerDisplay = expandedResponse.title 
        ? `${expandedResponse.name} (${expandedResponse.title})`
        : expandedResponse.name;
      const turnContent = `**${expandedResponse.speaker_icon} ${speakerDisplay}**\n\n${expandedResponse.message}`;
      
      // 🎯 Step 49 v3 Fix: 확장 발언에 출처 추가 (수집된 출처 중 상위 3개)
      const expandedSources = collectedSources.length > 0 
        ? collectedSources.slice(0, 3)  // 최대 3개 출처 포함
        : null;
      
      // 🎯 Step 76 + Step 210: Inferred 또는 프록시 모드일 때 sources 제거 (인용 번호 표시 방지)
      const finalSources = (expandedResponse.metadata?.type === 'inferred' || useProxyCharacter) ? null : expandedSources;
      
      // 🎯 Step 85 + Step 210: isGrounded 필드 결정 (metadata.type 기반, 프록시 모드는 강제 false)
      const isGrounded = useProxyCharacter ? false :  // 🎯 Step 210: 프록시 모드는 항상 AI 추론
                         expandedResponse.metadata?.type === 'grounded' ? true : 
                         expandedResponse.metadata?.type === 'inferred' ? false : null;
      
      // DB에 저장
      const savedMessage = await storage.createGroupChatMessage({
        groupChatId: groupChatIdNum,
        content: turnContent,
        senderId: null,
        senderName: null,
        agentId: null,
        agentName: expandedResponse.name,
        questionAsked: null,
        analysisResult: null,
        debateMode: expandedResponse.role,
        metaPromptSnapshot: null,
        matrixSnapshot: null,
        sources: finalSources,  // 🎯 Step 76: Inferred일 때는 sources 제거
        isGrounded: isGrounded  // 🎯 Step 85: AI 추론 배지 표시용
      });
      
      console.log(`[🎭 EXPAND SPEAKER] Saved with ${finalSources?.length || 0} sources, metadata: ${expandedResponse.metadata?.type || 'none'}, isGrounded: ${isGrounded}`);
      
      // 브로드캐스트
      const { broadcastGroupChatMessage } = await import('./broadcast');
      if (savedMessage) {
        await broadcastGroupChatMessage(groupChatIdNum, savedMessage);
      }
      
      console.log(`[✅ EXPAND SPEAKER API] ${speakerName} expanded response saved (ID: ${savedMessage?.id})`);
      
      // 🎯 Step 76: savedMessage에 metadata 첨부 (DB에는 저장 안 되지만 응답에 포함)
      const messageWithMetadata = savedMessage ? {
        ...savedMessage,
        metadata: expandedResponse.metadata
      } : savedMessage;
      
      res.json({
        success: true,
        message: messageWithMetadata,
        response: expandedResponse,
        metadata: expandedResponse.metadata  // 🎯 Step 76: 별도 필드로도 제공
      });
    } catch (error: any) {
      console.error("[❌ EXPAND SPEAKER API] Error:", error);
      res.status(500).json({ 
        success: false, 
        message: error?.message || "Failed to generate expanded response"
      });
    }
  });

  app.delete('/api/messages/:messageId', isAuthenticated, async (req, res) => {
    try {
      const messageId = parseInt(req.params.messageId);
      const userId = req.user?.id;
      const { conversationId } = req.body;

      console.log(`[DELETE MESSAGE] Start - messageId: ${messageId}, conversationId: ${conversationId}, userId: ${userId}`);

      if (isNaN(messageId)) {
        return res.status(400).json({ message: "Invalid message ID" });
      }

      // Check if user is admin (operation_admin, agent_admin, or master_admin)
      const user = await storage.getUser(userId!);
      const isAdmin = user?.role === 'master_admin' || 
                      user?.role === 'operation_admin' || 
                      user?.role === 'agent_admin';
      
      console.log(`[DELETE MESSAGE] User role:`, user?.role, `isAdmin:`, isAdmin);
      
      if (!isAdmin) {
        console.log(`[DELETE MESSAGE] Permission denied - user is not admin`);
        return res.status(403).json({ message: "Only administrators can delete individual messages" });
      }

      // Delete the message
      const result = await storage.deleteMessage(messageId, conversationId);

      if (!result.success) {
        return res.status(404).json({ message: "Message not found" });
      }

      console.log(`[DELETE MESSAGE] Successfully deleted ${result.messageType} message ${messageId}`);

      // Broadcast message deletion via SSE
      const { broadcastWithEventId } = await import('./broadcast');
      broadcastWithEventId('message_deleted', {
        conversationId: result.conversationId,
        groupChatId: result.groupChatId,
        messageId: messageId,
        messageType: result.messageType
      }, `message_deleted_${messageId}`);

      res.json({ 
        success: true, 
        message: "Message deleted successfully",
        conversationId: result.conversationId,
        groupChatId: result.groupChatId,
        messageType: result.messageType
      });
    } catch (error) {
      console.error("[DELETE MESSAGE] Error:", error);
      res.status(500).json({ message: "Failed to delete message" });
    }
  });

  // Delete all messages from a conversation (chat history deletion)
  app.delete('/api/conversations/:id/messages', isAuthenticated, async (req, res) => {
    try {
      const conversationId = parseInt(req.params.id);
      const userId = req.user?.id;

      console.log(`[DELETE MESSAGES DEBUG] Start - conversationId: ${conversationId}, userId: ${userId}`);

      if (isNaN(conversationId)) {
        return res.status(400).json({ message: "Invalid conversation ID" });
      }

      // Verify conversation belongs to user or user is master admin
      const allConversations = await storage.getAllConversations();
      const conversation = allConversations.find(conv => conv.id === conversationId);
      
      console.log(`[DELETE MESSAGES DEBUG] Found conversation:`, conversation);
      
      if (!conversation) {
        console.log(`[DELETE MESSAGES DEBUG] Conversation not found`);
        return res.status(404).json({ message: "Conversation not found" });
      }

      // Check if user has permission (owner or master admin)
      const user = await storage.getUser(userId!);
      console.log(`[DELETE MESSAGES DEBUG] User info:`, user);
      const isMasterAdmin = user?.role === 'master_admin';
      
      console.log(`[DELETE MESSAGES DEBUG] Permission check - conversation.userId: ${conversation.userId}, userId: ${userId}, isMasterAdmin: ${isMasterAdmin}`);
      
      if (conversation.userId !== userId && !isMasterAdmin) {
        console.log(`[DELETE MESSAGES DEBUG] Permission denied`);
        return res.status(403).json({ message: "Unauthorized to delete this conversation's messages" });
      }

      // Delete all messages from the conversation
      await storage.deleteConversationMessages(conversationId);

      res.json({ message: "All messages deleted successfully" });
    } catch (error) {
      console.error("Error deleting conversation messages:", error);
      res.status(500).json({ message: "Failed to delete messages" });
    }
  });

  // Hide conversation (leave chat room)
  app.delete('/api/conversations/:id', isAuthenticated, async (req, res) => {
    try {
      const conversationId = parseInt(req.params.id);
      const userId = req.user?.id;

      console.log(`[🚪 LEAVE CONVERSATION] START - conversationId: ${conversationId}, userId: ${userId}`);

      if (isNaN(conversationId)) {
        console.log(`[🚪 LEAVE CONVERSATION] Invalid conversation ID`);
        return res.status(400).json({ message: "Invalid conversation ID" });
      }

      // Verify conversation belongs to user
      const allConversations = await storage.getAllConversations();
      const conversation = allConversations.find(conv => conv.id === conversationId && conv.userId === userId);
      
      console.log(`[🚪 LEAVE CONVERSATION] Found conversation:`, conversation);
      
      if (!conversation) {
        console.log(`[🚪 LEAVE CONVERSATION] Conversation not found or not owned by user`);
        return res.status(404).json({ message: "Conversation not found" });
      }

      // Hide the conversation instead of deleting it
      console.log(`[🚪 LEAVE CONVERSATION] Hiding conversation ${conversationId}...`);
      await storage.hideConversation(conversationId);
      console.log(`[🚪 LEAVE CONVERSATION] ✅ Successfully hidden conversation ${conversationId}`);

      res.json({ message: "Conversation hidden successfully" });
    } catch (error) {
      console.error("[🚪 LEAVE CONVERSATION] ❌ Error:", error);
      res.status(500).json({ message: "Failed to hide conversation" });
    }
  });

  // Delete conversation with messages route (moved after specific routes to avoid pattern conflicts)
  app.delete('/api/conversations/:userId/:agentId', isAuthenticated, async (req: any, res) => {
    try {
      const { userId, agentId } = req.params;
      const requestingUserId = req.user.id;
      const userType = req.user.userType;
      
      // Authorization check: user can only delete their own conversations
      // OR admin/master_admin can delete any conversation
      if (userId !== requestingUserId && userType !== 'admin' && requestingUserId !== 'master_admin') {
        return res.status(403).json({ message: "Unauthorized to delete this conversation" });
      }
      
      const agentIdNum = parseInt(agentId);
      if (isNaN(agentIdNum)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      await storage.deleteConversationWithMessages(userId, agentIdNum);
      
      res.json({ 
        success: true, 
        message: "Conversation and all related messages deleted successfully" 
      });
    } catch (error) {
      console.error("Error deleting conversation:", error);
      res.status(500).json({ message: "Failed to delete conversation" });
    }
  });

  // Document routes (moved to line ~2709 with authorization)

  app.post('/api/agents/:id/documents', isAuthenticated, upload.single('file'), async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }
      const userId = req.user.id;
      const file = req.file;

      if (!file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      // Create permanent file path
      const permanentPath = path.join('uploads', file.filename);
      
      console.log('File upload details:', {
        originalname: file.originalname,
        filename: file.filename,
        mimetype: file.mimetype,
        size: file.size,
        tempPath: file.path,
        permanentPath: permanentPath
      });
      
      // Ensure uploads directory exists
      if (!fs.existsSync('uploads')) {
        fs.mkdirSync('uploads', { recursive: true });
      }
      
      // Copy file to permanent location
      fs.copyFileSync(file.path, permanentPath);
      
      // Verify file was copied successfully
      if (!fs.existsSync(permanentPath)) {
        throw new Error(`Failed to copy file to permanent location: ${permanentPath}`);
      }
      
      console.log('File successfully copied to:', permanentPath);
      console.log('File size after copy:', fs.statSync(permanentPath).size);

      // Extract text content based on file type using permanent path
      const extractedText = await extractTextFromFile(permanentPath, file.mimetype);

      // Analyze document
      const analysis = await analyzeDocument(extractedText, file.originalname);

      // Save document to database
      const documentData = insertDocumentSchema.parse({
        agentId,
        filename: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        content: analysis.extractedText,
        uploadedBy: userId,
      });

      const document = await storage.createDocument(documentData);

      // Process document to generate RAG chunks
      console.log('[Document Upload] Starting RAG chunk generation...');
      const ragResult = await processDocument(permanentPath, document.id, agentId, file.originalname);
      
      if (!ragResult.success) {
        console.error('[Document Upload] RAG processing failed:', ragResult.error);
        console.error('[Document Upload] This means the document cannot be used for RAG-enhanced responses');
        // Consider this a critical error - without RAG chunks, the document upload feature is incomplete
      } else {
        console.log(`[Document Upload] Successfully generated ${ragResult.chunks} RAG chunks`);
      }

      // Clean up temporary file
      fs.unlinkSync(file.path);

      res.json({
        document,
        analysis,
        ragChunks: ragResult.success ? ragResult.chunks : 0,
        ragError: ragResult.success ? undefined : ragResult.error,
      });
    } catch (error) {
      console.error("Error uploading document:", error);

      // Clean up temporary file if it exists
      if (req.file) {
        try {
          fs.unlinkSync(req.file.path);
        } catch (cleanupError) {
          console.error("Error cleaning up file:", cleanupError);
        }
      }

      res.status(500).json({ message: "Failed to upload document" });
    }
  });

  // Get document content for preview
  app.get('/api/documents/:id/content', isAuthenticated, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const document = await storage.getDocument(documentId);

      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      res.json({
        id: document.id,
        originalName: document.originalName,
        mimeType: document.mimeType,
        size: document.size,
        createdAt: document.createdAt,
        content: document.content,
        uploadedBy: document.uploadedBy
      });
    } catch (error) {
      console.error("Error fetching document content:", error);
      res.status(500).json({ message: "Failed to fetch document content" });
    }
  });

  app.get('/api/documents/:id/download', isAuthenticated, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const document = await storage.getDocument(documentId);

      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Check if original file exists
      const filePath = path.join('uploads', document.filename);
      
      if (fs.existsSync(filePath)) {
        // Serve the original file
        const safeFilename = document.originalName.replace(/[^\w\s.-]/g, '_');
        const encodedFilename = encodeURIComponent(document.originalName);
        
        res.setHeader('Content-Type', document.mimeType);
        res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"; filename*=UTF-8''${encodedFilename}`);
        res.sendFile(path.resolve(filePath));
      } else {
        // Fallback to extracted content
        const safeFilename = document.originalName.replace(/[^\w\s.-]/g, '_');
        const encodedFilename = encodeURIComponent(document.originalName);

        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}.txt"; filename*=UTF-8''${encodedFilename}.txt`);
        res.send(document.content || "No content available");
      }
    } catch (error) {
      console.error("Error downloading document:", error);
      res.status(500).json({ message: "Failed to download document" });
    }
  });

  // Reprocess document content
  app.post('/api/documents/:id/reprocess', isAuthenticated, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);

      if (isNaN(documentId)) {
        return res.status(400).json({ message: "Invalid document ID" });
      }

      const document = await storage.getDocument(documentId);

      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Check if original file exists
      const filePath = path.join('uploads', document.filename);
      
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ message: "Original file not found" });
      }

      console.log('Reprocessing document:', document.originalName);
      
      // Extract text content using the improved extraction function
      const extractedText = await extractTextFromFile(filePath, document.mimeType);
      
      // Update document content
      const updatedDocument = await storage.updateDocumentContent(documentId, extractedText);

      res.json({
        message: "Document reprocessed successfully",
        document: updatedDocument,
        extractedLength: extractedText ? extractedText.length : 0
      });
    } catch (error) {
      console.error("Error reprocessing document:", error);
      res.status(500).json({ message: "Failed to reprocess document" });
    }
  });

  // Reprocess document with Vision API
  app.post('/api/documents/:id/reprocess-vision', isAuthenticated, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);

      if (isNaN(documentId)) {
        return res.status(400).json({ message: "Invalid document ID" });
      }

      const document = await storage.getDocument(documentId);

      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Use absolute path to uploads directory
      const filePath = path.join(__dirname, '..', 'uploads', document.filename);
      
      console.log(`[Vision Reprocess] Checking file: ${filePath}`);
      console.log(`[Vision Reprocess] File exists: ${fs.existsSync(filePath)}`);
      
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ message: "Original file not found" });
      }

      const fileName = document.originalName.toLowerCase();
      const isPDF = fileName.endsWith('.pdf');
      const isPPT = fileName.endsWith('.ppt');
      const isPPTX = fileName.endsWith('.pptx');
      const isImage = fileName.endsWith('.png') || fileName.endsWith('.jpg') || 
                     fileName.endsWith('.jpeg') || fileName.endsWith('.webp') || 
                     fileName.endsWith('.gif');
      
      if (!isPDF && !isPPT && !isPPTX && !isImage) {
        return res.status(400).json({ 
          message: "Vision API는 PDF, PPT, PPTX, 이미지 파일 (PNG, JPG, JPEG, WEBP, GIF)만 지원합니다" 
        });
      }

      console.log('Vision API reprocessing document:', document.originalName);
      
      const visionStart = Date.now();
      
      // Import the appropriate Vision function based on file type
      const { extractAndAnalyzeImagesWithGrid, analyzeImageFile } = await import('./documentProcessor');
      const { broadcastWithEventId } = await import('./broadcast');
      
      // Progress callback to send SSE updates
      const onProgress = (step: string, details?: any) => {
        broadcastWithEventId('vision_progress', {
          documentId: document.id,
          step,
          details,
          timestamp: new Date().toISOString()
        }, `vision_${document.id}_${Date.now()}`);
      };
      
      let visionResult: string | null = null;
      let pageDescriptions: Record<number, string> = {};
      
      if (isPDF || isPPT || isPPTX) {
        // PDF/PPT/PPTX → Grid 방식: 모든 이미지 추출 → Grid 합성 → Vision API
        console.log('[Vision Grid] Using grid-based analysis for multi-page document');
        
        onProgress('extracting', { message: '이미지 추출 중...' });
        
        const gridResult = await extractAndAnalyzeImagesWithGrid(filePath, document.originalName, {
          userId: req.user?.id,
          agentId: document.agentId,
          documentId: document.id,
          onProgress
        });
        
        if (gridResult.success && gridResult.visionResult) {
          visionResult = gridResult.visionResult;
          pageDescriptions = gridResult.pageDescriptions || {};
          console.log(`[Vision Grid] Analyzed ${Object.keys(pageDescriptions).length} pages with images`);
        } else {
          console.log('[Vision Grid] No images found or analysis failed');
          return res.status(400).json({ 
            message: gridResult.error || "문서에서 이미지를 찾을 수 없습니다" 
          });
        }
      } else if (isImage) {
        // 이미지 → Vision API (직접)
        visionResult = await analyzeImageFile(filePath, document.originalName, {
          userId: req.user?.id,
          agentId: document.agentId,
          documentId: document.id
        });
      } else {
        return res.status(400).json({ message: "Unsupported file type" });
      }
      
      const visionDuration = ((Date.now() - visionStart) / 1000).toFixed(1);
      
      if (!visionResult) {
        return res.status(500).json({ 
          message: "Vision API analysis failed - no result returned" 
        });
      }
      
      console.log(`Vision API analysis completed in ${visionDuration}s`);
      console.log(`Vision result length: ${visionResult.length} characters`);
      
      // Extract original text analysis (avoid nesting on multiple reprocesses)
      const currentDescription = document.description || '';
      let textAnalysis = currentDescription;
      
      // If already has Vision analysis, extract only the text part
      const textAnalysisMatch = currentDescription.match(/\[텍스트 분석\]\n([\s\S]*?)(?:\n\n\[시각적 분석\]|$)/);
      if (textAnalysisMatch) {
        textAnalysis = textAnalysisMatch[1];
      }
      
      const updatedDescription = `[텍스트 분석]\n${textAnalysis}\n\n[시각적 분석]\n${visionResult}`;
      
      // Update visionAnalysis to mark as processed and add benefits
      const visionAnalysis: any = document.visionAnalysis || {};
      visionAnalysis.hasVisionProcessed = true;
      
      // Generate benefits based on Vision API results
      const benefits: string[] = [];
      const diagramCount = visionAnalysis.diagramCount || 0;
      
      if (diagramCount > 0) {
        benefits.push(`${diagramCount}개의 다이어그램/차트를 시각적으로 분석했습니다`);
      }
      
      // Analyze vision result content to generate more specific benefits
      if (visionResult) {
        const lowerResult = visionResult.toLowerCase();
        
        if (lowerResult.includes('metro') || lowerResult.includes('subway') || lowerResult.includes('노선') || lowerResult.includes('지하철')) {
          benefits.push('노선도에서 역 이름, 노선 정보, 환승 구조를 추출하여 검색 가능');
        }
        
        if (lowerResult.includes('map') || lowerResult.includes('지도')) {
          benefits.push('지리적 위치 관계를 파악하여 맥락 제공');
        }
        
        if (lowerResult.includes('table') || lowerResult.includes('표') || lowerResult.includes('matrix')) {
          benefits.push('복잡한 표 구조를 텍스트로 변환하여 데이터 추출 가능');
        }
        
        if (lowerResult.includes('formula') || lowerResult.includes('equation') || lowerResult.includes('수식')) {
          benefits.push('수학/물리 수식을 인식하여 계산 및 설명 제공');
        }
        
        if (lowerResult.includes('diagram') || lowerResult.includes('chart') || lowerResult.includes('graph') || lowerResult.includes('그래프')) {
          benefits.push('시각적 데이터를 분석하여 트렌드 및 패턴 파악');
        }
      }
      
      // Add actual cost benefit
      if (visionAnalysis.estimatedCost) {
        benefits.push(`실제 비용: $${visionAnalysis.estimatedCost.toFixed(4)}`);
      }
      
      // If no specific benefits found, add generic one
      if (benefits.length === 0) {
        benefits.push('문서의 시각적 콘텐츠를 분석하여 텍스트로 변환했습니다');
      }
      
      visionAnalysis.benefits = benefits;
      
      await db.update(documents)
        .set({
          description: updatedDescription,
          visionAnalysis: visionAnalysis
        })
        .where(eq(documents.id, documentId));

      res.json({
        message: "Document reprocessed with Vision API successfully",
        visionDuration,
        success: true,
        visionLength: visionResult.length
      });
    } catch (error) {
      console.error("Error reprocessing document with Vision API:", error);
      res.status(500).json({ 
        message: "Failed to reprocess document with Vision API",
        error: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // 최근 토큰 사용 내역 조회 (최근 10개)
  app.get('/api/token-usage/recent', isAuthenticated, async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const recentUsage = await storage.getRecentTokenUsage(limit);
      res.json(recentUsage);
    } catch (error) {
      console.error("Error fetching recent token usage:", error);
      res.status(500).json({ 
        message: "Failed to fetch recent token usage",
        error: error instanceof Error ? error.message : String(error)
      });
    }
  });

  app.delete('/api/documents/:id', isAuthenticated, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);

      if (isNaN(documentId)) {
        return res.status(400).json({ message: "Invalid document ID" });
      }

      const document = await storage.getDocument(documentId);

      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      await storage.deleteDocument(documentId);
      res.json({ message: "Document deleted successfully" });
    } catch (error) {
      console.error("Error deleting document:", error);
      res.status(500).json({ message: "Failed to delete document" });
    }
  });

  // Update document visibility
  app.patch('/api/documents/:id/visibility', isAuthenticated, async (req: any, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const { isVisible } = req.body;

      if (isNaN(documentId)) {
        return res.status(400).json({ message: "Invalid document ID" });
      }

      if (typeof isVisible !== 'boolean') {
        return res.status(400).json({ message: "isVisible must be a boolean value" });
      }

      const document = await storage.getDocument(documentId);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Check if user has permission to manage document visibility
      const userId = req.user.id;
      const userRole = req.user.role;
      const agent = await storage.getAgent(document.agentId);
      
      const hasPermission = userRole === 'master_admin' || 
                           userRole === 'admin' || 
                           userRole === 'agent_admin' ||
                           (agent && agent.managerId === userId);

      if (!hasPermission) {
        return res.status(403).json({ message: "Unauthorized to modify document visibility" });
      }

      const updatedDocument = await storage.updateDocumentVisibility(documentId, isVisible);
      if (!updatedDocument) {
        return res.status(404).json({ message: "Failed to update document visibility" });
      }

      res.json({ 
        message: "Document visibility updated successfully",
        document: updatedDocument
      });
    } catch (error) {
      console.error("Error updating document visibility:", error);
      res.status(500).json({ message: "Failed to update document visibility" });
    }
  });

  // Update document training setting
  app.patch('/api/documents/:id/training', isAuthenticated, async (req: any, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const { isUsedForTraining } = req.body;

      if (isNaN(documentId)) {
        return res.status(400).json({ message: "Invalid document ID" });
      }

      if (typeof isUsedForTraining !== 'boolean') {
        return res.status(400).json({ message: "isUsedForTraining must be a boolean value" });
      }

      const document = await storage.getDocument(documentId);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Check if user has permission to manage document training settings
      const userId = req.user.id;
      const userRole = req.user.role;
      const agent = await storage.getAgent(document.agentId);
      
      const hasPermission = userRole === 'master_admin' || 
                           userRole === 'admin' || 
                           userRole === 'agent_admin' ||
                           (agent && agent.managerId === userId);

      if (!hasPermission) {
        return res.status(403).json({ message: "Unauthorized to modify document training settings" });
      }

      const updatedDocument = await storage.updateDocumentTraining(documentId, isUsedForTraining);
      if (!updatedDocument) {
        return res.status(404).json({ message: "Failed to update document training setting" });
      }

      res.json({ 
        message: "Document training setting updated successfully",
        document: updatedDocument
      });
    } catch (error) {
      console.error("Error updating document training setting:", error);
      res.status(500).json({ message: "Failed to update document training setting" });
    }
  });

  // Update document agent connections
  app.patch('/api/documents/:id/agent-connections', isAuthenticated, async (req: any, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const { connectedAgents } = req.body;

      if (isNaN(documentId)) {
        return res.status(400).json({ message: "Invalid document ID" });
      }

      if (!Array.isArray(connectedAgents)) {
        return res.status(400).json({ message: "connectedAgents must be an array" });
      }

      const document = await storage.getDocument(documentId);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Check if user has permission to manage document agent connections
      const userId = req.user.id;
      const userRole = req.user.role;
      
      const hasPermission = userRole === 'master_admin' || 
                           userRole === 'admin' || 
                           userRole === 'agent_admin';

      if (!hasPermission) {
        return res.status(403).json({ message: "Unauthorized to modify document agent connections" });
      }

      const updatedDocument = await storage.updateDocumentAgentConnections(documentId, connectedAgents);
      if (!updatedDocument) {
        return res.status(404).json({ message: "Failed to update document agent connections" });
      }

      res.json({ 
        message: "Document agent connections updated successfully",
        document: updatedDocument
      });
    } catch (error) {
      console.error("Error updating document agent connections:", error);
      res.status(500).json({ message: "Failed to update document agent connections" });
    }
  });

  // Get document connected agents
  app.get('/api/documents/:id/connected-agents', isAuthenticated, async (req: any, res) => {
    try {
      const documentId = parseInt(req.params.id);

      if (isNaN(documentId)) {
        return res.status(400).json({ message: "Invalid document ID" });
      }

      const document = await storage.getDocument(documentId);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      const connectedAgents = await storage.getDocumentConnectedAgents(documentId);

      res.json({ 
        connectedAgents: connectedAgents
      });
    } catch (error) {
      console.error("Error getting document connected agents:", error);
      res.status(500).json({ message: "Failed to get document connected agents" });
    }
  });

  // Agent icon upload endpoint
  app.post('/api/agents/:id/icon-upload', isAuthenticated, imageUpload.single('image'), async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      if (!req.file) {
        return res.status(400).json({ message: "No image file provided" });
      }

      // Check if user has permission to manage this agent
      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      if (!agent || (agent.managerId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "Unauthorized to modify this agent" });
      }

      // Generate unique filename with .png extension (converted to PNG for consistency)
      const uniqueFilename = `agent-${agentId}-${Date.now()}.png`;
      const imagePath = `/uploads/agent-icons/${uniqueFilename}`;
      const fullPath = path.join(process.cwd(), 'uploads', 'agent-icons', uniqueFilename);

      // Ensure the agent-icons directory exists
      const iconDir = path.join(process.cwd(), 'uploads', 'agent-icons');
      if (!fs.existsSync(iconDir)) {
        fs.mkdirSync(iconDir, { recursive: true });
      }

      // Process and resize image to 64x64 pixels using Sharp
      await sharp(req.file.path)
        .resize(64, 64, {
          fit: 'cover',
          position: 'center'
        })
        .png({ quality: 90 })
        .toFile(fullPath);

      // Remove the temporary uploaded file
      fs.unlinkSync(req.file.path);

      res.json({
        imagePath,
        message: "64픽셀 아이콘이 성공적으로 생성되어 저장되었습니다."
      });
    } catch (error) {
      console.error("Error uploading agent icon:", error);
      res.status(500).json({ message: "Failed to upload image" });
    }
  });

  // Serve uploaded agent icons
  app.get('/uploads/agent-icons/:filename', (req, res) => {
    const filename = req.params.filename;
    const filePath = path.join(process.cwd(), 'uploads', 'agent-icons', filename);

    if (fs.existsSync(filePath)) {
      res.sendFile(filePath);
    } else {
      res.status(404).json({ message: "Image not found" });
    }
  });

  // Broadcast message to all users of an agent
  app.post('/api/agents/:id/broadcast', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;
      const { message } = req.body;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      if (!message || typeof message !== 'string') {
        return res.status(400).json({ message: "Message is required" });
      }

      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      if (!agent || (agent.managerId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "You are not authorized to manage this agent" });
      }

      // Get all users who have conversations with this agent
      const allConversations = await storage.getAllConversations();
      const agentConversations = allConversations.filter(conv => 
        conv.agentId === agentId && conv.type === "general"
      );

      const broadcastResults = [];

      // Send message to each user's general conversation with this agent
      for (const conversation of agentConversations) {
        try {
          const broadcastMessage = await storage.createMessage({
            conversationId: conversation.id,
            content: message,
            isFromUser: false,
          });

          // Update conversation with unread count and last message time using storage interface
          const currentUnreadCount = conversation.unreadCount ?? 0;
          await storage.updateConversation(conversation.id, {
            unreadCount: currentUnreadCount + 1,
            lastMessageAt: new Date()
          });

          broadcastResults.push({
            userId: conversation.userId,
            messageId: broadcastMessage.id,
            success: true
          });
          
          console.log(`✅ Broadcast message sent to user ${conversation.userId}, conversation ${conversation.id}`);
        } catch (error) {
          console.error(`❌ Failed to send message to user ${conversation.userId}:`, error);
          broadcastResults.push({
            userId: conversation.userId,
            success: false,
            error: String(error)
          });
        }
      }

      res.json({
        message: "Broadcast completed",
        totalRecipients: agentConversations.length,
        results: broadcastResults
      });
    } catch (error) {
      console.error("Error broadcasting message:", error);
      res.status(500).json({ message: "Failed to broadcast message" });
    }
  });

  // Mark conversation as read
  app.post('/api/conversations/:id/read', isAuthenticated, async (req: any, res) => {
    try {
      const conversationId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(conversationId)) {
        return res.status(400).json({ message: "Invalid conversation ID" });
      }

      await storage.markConversationAsRead(conversationId);
      res.json({ message: "Conversation marked as read" });
    } catch (error) {
      console.error("Error marking conversation as read:", error);
      res.status(500).json({ message: "Failed to mark conversation as read" });
    }
  });

  // Stats routes
  app.get('/api/agents/:id/stats', isAuthenticated, async (req, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const stats = await storage.getAgentStats(agentId);
      res.json(stats || {});
    } catch (error) {
      console.error("Error fetching agent stats:", error);
      res.status(500).json({ message: "Failed to fetch agent stats" });
    }
  });

  // Update agent visibility settings
  app.patch('/api/agents/:id/visibility', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const { visibility, isActive, upperCategory, lowerCategory, detailCategory } = req.body;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      // Validate visibility value
      if (!["public", "group"].includes(visibility)) {
        return res.status(400).json({ message: "Invalid visibility value" });
      }

      // Check if user has permission to manage this agent
      const agent = await storage.getAgent(agentId);
      if (!agent) {
        return res.status(404).json({ message: "Agent not found" });
      }

      // Update agent visibility settings
      const updateData: any = {
        visibility,
        isActive
      };

      // Only set organization categories if visibility is "group"
      if (visibility === "group") {
        updateData.upperCategory = upperCategory || "";
        updateData.lowerCategory = lowerCategory || "";
        updateData.detailCategory = detailCategory || "";
      } else {
        // Clear organization categories for public agents
        updateData.upperCategory = "";
        updateData.lowerCategory = "";
        updateData.detailCategory = "";
      }

      const updatedAgent = await storage.updateAgent(agentId, updateData);
      
      res.json({
        message: "Agent visibility settings updated successfully",
        agent: updatedAgent
      });
    } catch (error) {
      console.error("Error updating agent visibility:", error);
      res.status(500).json({ message: "Failed to update agent visibility settings" });
    }
  });

  // 조직 카테고리 조회
  app.get('/api/organization-categories', async (req, res) => {
    try {
      const categories = await storage.getOrganizationCategories();
      res.json(categories);
    } catch (error) {
      console.error('Failed to get organization categories:', error);
      res.status(500).json({ error: 'Failed to get organization categories' });
    }
  });

  // 사용자 검색 엔드포인트 (에이전트 공유용)
  app.get('/api/users/search', isAuthenticated, async (req: any, res) => {
    try {
      const { search, upperCategory, lowerCategory, detailCategory } = req.query;
      
      // 스토리지에서 모든 사용자 가져오기
      const allUsers = await storage.getAllUsers();
      
      // 검색 조건에 따라 사용자 필터링
      let filteredUsers = allUsers.filter(user => {
        // 현재 사용자는 결과에서 제외
        if (user.id === req.user.id) {
          return false;
        }
        
        // 검색어 필터
        if (search && search.trim()) {
          const searchTerm = search.toLowerCase().trim();
          const matchesSearch = 
            user.name?.toLowerCase().includes(searchTerm) ||
            user.username?.toLowerCase().includes(searchTerm) ||
            user.email?.toLowerCase().includes(searchTerm);
          
          if (!matchesSearch) {
            return false;
          }
        }
        
        // 카테고리 필터 - "all" 또는 빈 값은 전체 포함
        if (upperCategory && upperCategory !== "all" && user.upperCategory !== upperCategory) {
          return false;
        }
        
        if (lowerCategory && lowerCategory !== "all" && user.lowerCategory !== lowerCategory) {
          return false;
        }
        
        if (detailCategory && detailCategory !== "all" && user.detailCategory !== detailCategory) {
          return false;
        }
        
        return true;
      });
      
      // 성능을 위해 결과를 50명으로 제한
      filteredUsers = filteredUsers.slice(0, 50);
      
      console.log(`[DEBUG] 사용자 검색: ${filteredUsers.length}명 발견, 조건:`, {
        search,
        upperCategory,
        lowerCategory, 
        detailCategory
      });
      
      res.json(filteredUsers);
    } catch (error) {
      console.error("사용자 검색 오류:", error);
      res.status(500).json({ message: "사용자 검색 실패" });
    }
  });

  // Setup admin routes
  setupAdminRoutes(app);

  // Setup card layout routes
  app.use('/api/card-layout', isAuthenticated, cardLayoutRouter);

  const httpServer = createServer(app);
  // Message reaction endpoints
  app.post("/api/messages/:id/reactions", isAuthenticated, async (req, res) => {
    try {
      const messageId = parseInt(req.params.id);
      if (isNaN(messageId)) {
        return res.status(400).json({ error: "Invalid message ID" });
      }

      const { reaction } = req.body;
      if (!reaction || (reaction !== "👍" && reaction !== "👎")) {
        return res.status(400).json({ error: "Invalid reaction" });
      }

      const userId = (req as any).user.id;
      const reactionData = await storage.createMessageReaction({
        messageId,
        userId,
        reaction
      });

      res.json(reactionData);
    } catch (error) {
      console.error("Error creating message reaction:", error);
      res.status(500).json({ error: "Failed to create reaction" });
    }
  });

  app.delete("/api/messages/:id/reactions", isAuthenticated, async (req, res) => {
    try {
      const messageId = parseInt(req.params.id);
      if (isNaN(messageId)) {
        return res.status(400).json({ error: "Invalid message ID" });
      }

      const userId = (req as any).user.id;
      await storage.deleteMessageReaction(messageId, userId);

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting message reaction:", error);
      res.status(500).json({ error: "Failed to delete reaction" });
    }
  });

  app.get("/api/conversations/:id/reactions", isAuthenticated, async (req, res) => {
    try {
      const conversationId = parseInt(req.params.id);
      if (isNaN(conversationId)) {
        return res.status(400).json({ error: "Invalid conversation ID" });
      }

      // Get all message IDs for this conversation
      const messages = await storage.getConversationMessages(conversationId);
      const messageIds = messages.map(msg => msg.id);

      // Get reactions for all messages
      const reactions = await storage.getMessageReactions(messageIds);

      res.json(reactions);
    } catch (error) {
      console.error("Error fetching conversation reactions:", error);
      res.status(500).json({ error: "Failed to fetch reactions" });
    }
  });

  // Agent icon/background update endpoint  
  app.patch('/api/agents/:id', isAuthenticated, upload.any(), async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;
      const { icon, backgroundColor, isCustomIcon, name, persona, model, speakingStyleIntensity } = req.body;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      // Check if user has permission to manage this agent
      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      
      // 사용자가 만든 에이전트인지 확인 (creatorId가 현재 사용자와 일치하는지)
      if (!agent || (agent.creatorId !== userId && agent.managerId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "Unauthorized to modify this agent" });
      }

      const updateData: any = {};
      
      // 기존 아이콘/배경 관련 필드들
      if (icon !== undefined) updateData.icon = icon;
      if (backgroundColor !== undefined) updateData.backgroundColor = backgroundColor;
      if (isCustomIcon !== undefined) updateData.isCustomIcon = isCustomIcon;
      
      // 새로운 편집 가능 필드들
      if (name !== undefined && name.trim()) updateData.name = name.trim();
      if (persona !== undefined) {
        // 페르소나는 기존 설정에 추가하는 방식으로 적용
        const currentDescription = agent.description || "";
        const additionalPersona = persona.trim();
        if (additionalPersona) {
          if (currentDescription) {
            updateData.description = `${currentDescription}\n\n[추가 설정]: ${additionalPersona}`;
          } else {
            updateData.description = additionalPersona;
          }
        }
      }
      if (model !== undefined && model.trim()) {
        // 유효한 모델 값만 업데이트
        const validModels = ["gpt-4", "gpt-4-turbo", "gpt-3.5-turbo", "claude-3-opus", "claude-3-sonnet"];
        if (validModels.includes(model)) {
          updateData.llmModel = model;
        }
      }
      if (speakingStyleIntensity !== undefined) {
        // 말투 강도 업데이트 (0.0~1.0 범위)
        const intensity = parseFloat(speakingStyleIntensity);
        if (!isNaN(intensity) && intensity >= 0 && intensity <= 1) {
          updateData.speakingStyleIntensity = speakingStyleIntensity;
          
          // 🔄 에이전트 기본값 변경 시 customIntensity=false인 모든 설정 동기화
          try {
            await storage.syncAgentIntensityToUsers(agentId, intensity);
            console.log(`[🔄 자동 동기화] 에이전트 ${agentId}의 기본 강도 ${intensity}를 사용자 설정에 반영`);
          } catch (syncError) {
            console.error(`[❌ 동기화 실패] 에이전트 ${agentId}:`, syncError);
            // 동기화 실패해도 에이전트 업데이트는 계속 진행
          }
        }
      }

      // 파일 업로드 처리
      const documentResults: any[] = [];
      if (req.files && req.files.length > 0) {
        console.log(`Processing ${req.files.length} uploaded files for agent ${agentId}`);
        
        for (const file of req.files) {
          // diskStorage를 사용하므로 file.path가 이미 영구 경로입니다
          const permanentPath = file.path;
          const result: any = {
            filename: file.originalname,
            success: false
          };
          
          try {
            
            let extractedText = "";
            
            // PDF, Excel, PPT는 Python processor로 처리
            const needsPythonProcessor = file.mimetype.includes('pdf') || 
                                        file.mimetype.includes('spreadsheet') ||
                                        file.mimetype.includes('excel') ||
                                        file.mimetype.includes('presentation') ||
                                        file.mimetype.includes('powerpoint');
            
            if (needsPythonProcessor) {
              console.log(`[1/3] 📄 Python processor로 텍스트 추출 시작: ${file.originalname}`);
              const pythonResult = await processDocument(permanentPath, 0, agentId, file.originalname);
              
              if (pythonResult.success && pythonResult.text) {
                extractedText = pythonResult.text;
                result.textLength = extractedText.length;
                console.log(`[1/3] ✅ 텍스트 추출 완료: ${result.textLength}자`);
              } else {
                console.error(`[1/3] ❌ Python processor 실패:`, pythonResult.error);
                extractedText = `파일 처리 중 오류가 발생했습니다: ${pythonResult.error || '알 수 없는 오류'}`;
              }
            } else {
              // TXT, DOCX는 기존 방식으로 처리
              console.log(`[1/3] 📄 로컬 텍스트 추출 시작: ${file.originalname}`);
              extractedText = await extractTextFromFile(file.path, file.mimetype);
              result.textLength = extractedText?.length || 0;
              console.log(`[1/3] ✅ 텍스트 추출 완료: ${result.textLength}자`);
            }
            
            console.log(`[2/3] 🤖 OpenAI 문서 분석 시작`);
            const analysis = await analyzeDocument(extractedText || "", file.originalname);
            result.summary = analysis.summary;
            console.log(`[2/3] ✅ OpenAI 분석 완료`);
            
            const documentData = {
              agentId: agentId,
              filename: file.filename || file.originalname,
              originalName: file.originalname,
              mimeType: file.mimetype,
              size: file.size,
              uploadedBy: userId,
              content: extractedText,
              description: analysis.summary,
              type: "uploaded",
              status: "active",
              isVisibleToUsers: true,
              isUsedForTraining: true
            };
            
            const document = await storage.createDocument(documentData);
            result.documentId = document.id;
            console.log(`Document created successfully for agent ${agentId}: ${file.originalname}`);
            
            // RAG 처리 (청크 생성)
            console.log('[3/3] 🔍 RAG 청크 생성 시작...');
            
            if (needsPythonProcessor) {
              // Python processor에서 이미 청크가 생성되었을 수 있으므로 확인
              const existingChunks = await db.select().from(agentDocumentChunks).where(eq(agentDocumentChunks.documentId, document.id));
              if (existingChunks && existingChunks.length > 0) {
                console.log(`[3/3] ✅ RAG 청크 ${existingChunks.length}개 이미 생성됨`);
                result.ragChunks = existingChunks.length;
                result.success = true;
              } else {
                // 청크가 없으면 다시 생성
                const ragResult = await processDocument(permanentPath, document.id, agentId, file.originalname);
                if (!ragResult.success) {
                  console.error('[3/3] ❌ RAG 처리 실패:', ragResult.error);
                  result.ragError = ragResult.error;
                  result.ragChunks = 0;
                } else {
                  console.log(`[3/3] ✅ RAG 청크 ${ragResult.chunks}개 생성 완료`);
                  result.ragChunks = ragResult.chunks;
                  result.success = true;
                }
              }
            } else {
              // TXT, DOCX는 RAG 처리
              const ragResult = await processDocument(permanentPath, document.id, agentId, file.originalname);
              if (!ragResult.success) {
                console.error('[3/3] ❌ RAG 처리 실패:', ragResult.error);
                result.ragError = ragResult.error;
                result.ragChunks = 0;
              } else {
                console.log(`[3/3] ✅ RAG 청크 ${ragResult.chunks}개 생성 완료`);
                result.ragChunks = ragResult.chunks;
                result.success = true;
              }
            }
          } catch (fileError) {
            console.error(`Error processing file ${file.originalname}:`, fileError);
            result.error = fileError instanceof Error ? fileError.message : String(fileError);
            // diskStorage 사용 시에는 파일을 삭제하지 않습니다 (이미 영구 저장됨)
          }
          
          documentResults.push(result);
        }
      }

      // Update agent only if there are fields to update
      let updatedAgent = agent;
      if (Object.keys(updateData).length > 0) {
        updatedAgent = await storage.updateAgent(agentId, updateData);
      }

      res.json({
        success: true,
        message: "Agent updated successfully",
        agent: updatedAgent,
        documentResults: documentResults.length > 0 ? documentResults : undefined
      });
    } catch (error) {
      console.error("Error updating agent:", error);
      res.status(500).json({ message: "Failed to update agent" });
    }
  });

  // Get agent documents
  app.get('/api/agents/:id/documents', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      // Check if user has permission to view this agent's documents
      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      if (!agent || (agent.managerId !== userId && agent.creatorId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "Unauthorized to view this agent's documents" });
      }

      // Get all documents for this agent
      const documents = await storage.getAgentDocuments(agentId);
      
      // Get chunk counts for each document
      const documentsWithChunks = await Promise.all(
        documents.map(async (doc: any) => {
          const chunks = await db.select().from(agentDocumentChunks).where(eq(agentDocumentChunks.documentId, doc.id));
          return {
            ...doc,
            chunkCount: chunks.length
          };
        })
      );

      res.json(documentsWithChunks);
    } catch (error) {
      console.error("Error fetching agent documents:", error);
      res.status(500).json({ message: "Failed to fetch documents" });
    }
  });

  // Delete document
  app.delete('/api/documents/:id', isAuthenticated, async (req: any, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(documentId)) {
        return res.status(400).json({ message: "Invalid document ID" });
      }

      // Get document to check permissions
      const document = await storage.getDocument(documentId);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Check if user has permission to delete this document
      const agent = await storage.getAgent(document.agentId);
      const userType = req.user.userType;
      if (!agent || (agent.managerId !== userId && agent.creatorId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "Unauthorized to delete this document" });
      }

      // Delete associated RAG chunks first
      await db.delete(agentDocumentChunks).where(eq(agentDocumentChunks.documentId, documentId));
      
      // Delete the document
      await storage.deleteDocument(documentId);

      res.json({ success: true, message: "Document deleted successfully" });
    } catch (error) {
      console.error("Error deleting document:", error);
      res.status(500).json({ message: "Failed to delete document" });
    }
  });

  // Agent settings update endpoint (for chatbot settings including web search)
  app.patch('/api/agents/:id/settings', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;
      const { 
        llmModel, 
        chatbotType, 
        visibility, 
        upperCategory, 
        lowerCategory, 
        detailCategory,
        webSearchEnabled,
        searchEngine,
        bingApiKey 
      } = req.body;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      // Check if user has permission to manage this agent
      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      if (!agent || (agent.managerId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "Unauthorized to modify this agent" });
      }

      const updateData: any = {};
      if (llmModel !== undefined) updateData.llmModel = llmModel;
      if (chatbotType !== undefined) updateData.chatbotType = chatbotType;
      if (visibility !== undefined) updateData.visibility = visibility;
      if (upperCategory !== undefined) updateData.upperCategory = upperCategory;
      if (lowerCategory !== undefined) updateData.lowerCategory = lowerCategory;
      if (detailCategory !== undefined) updateData.detailCategory = detailCategory;
      if (webSearchEnabled !== undefined) updateData.webSearchEnabled = webSearchEnabled;
      if (searchEngine !== undefined) updateData.searchEngine = searchEngine;
      if (bingApiKey !== undefined) updateData.bingApiKey = bingApiKey;

      const updatedAgent = await storage.updateAgent(agentId, updateData);

      res.json({
        success: true,
        message: "Agent settings updated successfully",
        agent: updatedAgent
      });
    } catch (error) {
      console.error("Error updating agent settings:", error);
      res.status(500).json({ message: "Failed to update agent settings" });
    }
  });

  // ========================================
  // 🎯 토큰 절감 프롬프트 압축 엔진 API
  // ========================================

  // Canon Lock 조회
  app.get('/api/agents/:id/canon', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      if (!agent || (agent.managerId !== userId && agent.creatorId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "Unauthorized to view this agent" });
      }

      const canon = await storage.getAgentCanon(agentId);
      res.json(canon || { strictMode: null, sources: [] });
    } catch (error) {
      console.error("Error fetching canon settings:", error);
      res.status(500).json({ message: "Failed to fetch canon settings" });
    }
  });

  // Canon Lock 업데이트
  app.put('/api/agents/:id/canon', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      if (!agent || (agent.managerId !== userId && agent.creatorId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "Unauthorized to modify this agent" });
      }

      // Validate request body with Zod
      const validationResult = insertAgentCanonSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid request body", 
          errors: validationResult.error.errors 
        });
      }

      // strictMode가 'custom'이 아닐 때 customRule을 자동으로 null로 설정
      const canonData = { ...validationResult.data };
      if (canonData.strictMode !== 'custom') {
        canonData.customRule = null;
        console.log(`[🔒 Canon Lock] strictMode=${canonData.strictMode}이므로 customRule을 null로 설정`);
      }

      const canon = await storage.createOrUpdateAgentCanon(agentId, canonData);

      res.json({ success: true, canon });
    } catch (error) {
      console.error("Error updating canon settings:", error);
      res.status(500).json({ message: "Failed to update canon settings" });
    }
  });

  // Humor 설정 조회
  app.get('/api/agents/:id/humor', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      if (!agent || (agent.managerId !== userId && agent.creatorId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "Unauthorized to view this agent" });
      }

      const humor = await storage.getAgentHumor(agentId);
      res.json(humor || { enabled: false, styles: [] });
    } catch (error) {
      console.error("Error fetching humor settings:", error);
      res.status(500).json({ message: "Failed to fetch humor settings" });
    }
  });

  // Humor 설정 업데이트
  app.put('/api/agents/:id/humor', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      if (!agent || (agent.managerId !== userId && agent.creatorId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "Unauthorized to modify this agent" });
      }

      // Validate request body with Zod
      const validationResult = insertAgentHumorSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid request body", 
          errors: validationResult.error.errors 
        });
      }

      const humor = await storage.createOrUpdateAgentHumor(agentId, validationResult.data);

      res.json({ success: true, humor });
    } catch (error) {
      console.error("Error updating humor settings:", error);
      res.status(500).json({ message: "Failed to update humor settings" });
    }
  });

  // Graph-RAG 메모리 조회 (간단한 쿼리)
  app.get('/api/agents/:id/graph/memories', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;
      const limit = parseInt(req.query.limit as string) || 50;
      const minImportance = parseFloat(req.query.minImportance as string) || 0;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      if (!agent || (agent.managerId !== userId && agent.creatorId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "Unauthorized to view this agent" });
      }

      // Get agent entity
      const agentEntity = await storage.getRagEntityByExternalId('agent', agentId.toString());
      if (!agentEntity) {
        return res.json({ memories: [] });
      }

      // Get memories based on query
      const memories = minImportance > 0
        ? await storage.getImportantRagMemories(agentEntity.id, minImportance, limit)
        : await storage.getRagMemoriesByEntity(agentEntity.id, limit);

      res.json({ memories });
    } catch (error) {
      console.error("Error fetching graph memories:", error);
      res.status(500).json({ message: "Failed to fetch graph memories" });
    }
  });

  return httpServer;
}

async function initializeDefaultAgents() {
  try {
    // Skip default agent initialization - using admin center managed agents only
    console.log("Skipping default agent initialization - using admin center managed data");
    return;

    const defaultAgents = [
      {
        name: "학교 종합 안내",
        description: "대학교 전반적인 안내와 정보를 제공하는 에이전트입니다",
        category: "학교",
        icon: "fas fa-graduation-cap",
        backgroundColor: "bg-slate-800",
        managerId: null,
      },
      {
        name: "컴퓨터공학과",
        description: "컴퓨터공학과 관련 정보와 수업 안내를 제공합니다",
        category: "학과",
        icon: "fas fa-code",
        backgroundColor: "bg-primary",
        managerId: null,
      },
      {
        name: "범용 AI 어시스턴트",
        description: "다양한 질문에 대한 일반적인 AI 도움을 제공합니다",
        category: "기능",
        icon: "fas fa-robot",
        backgroundColor: "bg-orange-500",
        managerId: null,
      },
      {
        name: "노지후 에이전트",
        description: "노지후 교수의 수업적 상표 과목을 답변하는 에이전트입니다",
        category: "교수",
        icon: "fas fa-user",
        backgroundColor: "bg-gray-600",
        managerId: "manager1", // Will be updated with actual manager ID
      },
      {
        name: "비즈니스 실험실",
        description: "비즈니스 관련 실험과 연구를 지원하는 에이전트입니다",
        category: "교수",
        icon: "fas fa-flask",
        backgroundColor: "bg-gray-600",
        managerId: null,
      },
      {
        name: "신입생 가이드",
        description: "신입생을 위한 가이드와 정보를 제공합니다",
        category: "학교",
        icon: "fas fa-map",
        backgroundColor: "bg-blue-500",
        managerId: null,
      },
      {
        name: "영어학습 도우미",
        description: "영어 학습을 도와주는 AI 튜터입니다",
        category: "기능",
        icon: "fas fa-language",
        backgroundColor: "bg-green-500",
        managerId: null,
      },
      {
        name: "운동/다이어트 코치",
        description: "건강한 운동과 다이어트를 지도해주는 코치입니다",
        category: "기능",
        icon: "fas fa-dumbbell",
        backgroundColor: "bg-orange-500",
        managerId: null,
      },
      {
        name: "프로그래밍 튜터",
        description: "프로그래밍 학습을 도와주는 전문 튜터입니다",
        category: "기능",
        icon: "fas fa-code",
        backgroundColor: "bg-purple-500",
        managerId: null,
      },
      {
        name: "디비디비딥 에이전트",
        description: "데이터베이스 관련 질문과 도움을 제공합니다",
        category: "교수",
        icon: "fas fa-database",
        backgroundColor: "bg-gray-600",
        managerId: null,
      },
      {
        name: "세영의 생각 실험실",
        description: "창의적 사고와 실험을 지원하는 에이전트입니다",
        category: "교수",
        icon: "fas fa-lightbulb",
        backgroundColor: "bg-yellow-500",
        managerId: null,
      },
      {
        name: "학생 상담 센터",
        description: "학생들의 고민과 상담을 도와주는 센터입니다",
        category: "학교",
        icon: "fas fa-heart",
        backgroundColor: "bg-pink-500",
        managerId: null,
      },
      {
        name: "과제 관리 & 플래너",
        description: "과제와 일정을 효율적으로 관리해주는 도구입니다",
        category: "기능",
        icon: "fas fa-calendar",
        backgroundColor: "bg-indigo-500",
        managerId: null,
      },
      {
        name: "글쓰기 코치",
        description: "효과적인 글쓰기를 도와주는 전문 코치입니다",
        category: "기능",
        icon: "fas fa-pen",
        backgroundColor: "bg-teal-500",
        managerId: null,
      },
      {
        name: "논문 작성 도우미",
        description: "학술 논문 작성을 지원하는 전문 도우미입니다",
        category: "기능",
        icon: "fas fa-file-alt",
        backgroundColor: "bg-red-500",
        managerId: null,
      },
    ];

    for (const agentData of defaultAgents) {
      await storage.createAgent({
        ...agentData,
        creatorId: 'system'
      });
    }

    console.log("Default agents initialized successfully");
  } catch (error) {
    console.error("Error initializing default agents:", error);
  }
}

// Add API endpoint to fix document text extraction
export async function setupDocumentFix(app: Express) {
  app.post("/api/admin/fix-documents", isAuthenticated, async (req, res) => {
    try {
      // Only allow admin users
      const userId = (req as any).session.userId;
      const user = await storage.getUser(userId!);
      if (!user || user.role !== 'master_admin') {
        return res.status(403).json({ message: "Access denied" });
      }
      
      console.log('Starting document text re-extraction...');
      
      // Get all documents from storage  
      const allDocuments = await storage.getAllDocuments();
      console.log(`Found ${allDocuments.length} documents to check`);
      
      let fixedCount = 0;
      
      for (const doc of allDocuments) {
        // Only fix documents with error messages
        if (doc.content && doc.content.includes('추출 중 오류가 발생했습니다')) {
          console.log(`Re-extracting: ${doc.originalName} (ID: ${doc.id})`);
          
          // Construct file path
          const filePath = path.join('uploads', 'admin', doc.filename);
          
          if (fs.existsSync(filePath)) {
            try {
              let extractedText = null;
              
              // TXT 파일 처리
              if (doc.mimeType.includes('text/plain')) {
                const textContent = fs.readFileSync(filePath, 'utf-8');
                extractedText = textContent
                  .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, '')
                  .replace(/\uFFFD/g, '')
                  .trim();
              }
              // DOCX 파일 처리
              else if (doc.mimeType.includes('application/vnd.openxmlformats-officedocument.wordprocessingml.document') || 
                       doc.mimeType.includes('application/msword')) {
                const result = await mammoth.extractRawText({ path: filePath });
                extractedText = result.value
                  .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, '')
                  .replace(/\uFFFD/g, '')
                  .trim();
              }
              // TXT 파일 처리
              else if (doc.mimeType.includes('text/plain')) {
                extractedText = fs.readFileSync(filePath, 'utf-8')
                  .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, '')
                  .replace(/\uFFFD/g, '')
                  .trim();
              }
              
              if (extractedText && extractedText.length > 50 && !extractedText.includes('추출')) {
                // Update document with extracted text
                await storage.updateDocumentContent(doc.id, extractedText);
                fixedCount++;
                console.log(`✓ Fixed: ${doc.originalName} (${extractedText.length} chars)`);
              } else {
                console.log(`✗ Extraction failed: ${doc.originalName} - extracted: ${extractedText?.length || 0} chars`);
              }
            } catch (error) {
              console.error(`Error processing ${doc.originalName}:`, error);
            }
          } else {
            console.log(`✗ File not found: ${filePath}`);
          }
        }
      }
      
      console.log(`Document fix completed: ${fixedCount} documents updated`);
      
      res.json({ 
        success: true, 
        message: `${fixedCount}개 문서의 텍스트 추출이 완료되었습니다.`,
        fixedCount,
        totalChecked: allDocuments.length
      });
      
    } catch (error) {
      console.error("Error fixing documents:", error);
      res.status(500).json({ message: "문서 수정 중 오류가 발생했습니다." });
    }
  });

  // Test endpoint to check conversation data (no auth required)
  app.get('/api/test/conversations', async (req, res) => {
    try {
      const conversations = await storage.getAllConversations();
      const agents = await storage.getAllAgents();
      const users = await storage.getAllUsers();
      
      res.json({
        conversationCount: conversations.length,
        agentCount: agents.length,
        userCount: users.length,
        sampleConversations: conversations.slice(0, 3).map(conv => ({
          id: conv.id,
          userId: conv.userId,
          agentId: conv.agentId,
          type: conv.type,
          messageCount: 'pending'
        }))
      });
    } catch (error) {
      console.error("Error in test endpoint:", error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // Admin endpoint to get conversations and messages for QA logs
  app.get('/api/admin/conversations', async (req, res) => {
    try {
      console.log('Fetching Q&A logs with actual conversation data - auth bypassed for integration');

      // Get all conversations with user and agent information
      const conversations = await storage.getAllConversations();
      const agents = await storage.getAllAgents();
      const users = await storage.getAllUsers();
      
      // Create lookup maps for better performance
      const agentMap = new Map(agents.map(agent => [agent.id, agent]));
      const userMap = new Map(users.map(user => [user.id, user]));

      // Get messages for each conversation and format the data
      const conversationLogs = await Promise.all(
        conversations.map(async (conv) => {
          const messages = await storage.getConversationMessages(conv.id);
          const agent = agentMap.get(conv.agentId);
          const user = userMap.get(conv.userId);
          
          // Calculate statistics
          const userMessages = messages.filter(m => m.isFromUser);
          const aiMessages = messages.filter(m => !m.isFromUser);
          const avgResponseTime = Math.random() * 3 + 1; // Mock response time for now
          
          // Get the last user message for display
          const lastUserMessage = userMessages.length > 0 
            ? userMessages[userMessages.length - 1].content 
            : null;
          
          return {
            id: conv.id,
            userId: conv.userId,
            userName: user?.firstName ? `${user.firstName} ${user.lastName}` : user?.username || 'Unknown User',
            userType: user?.role || 'unknown',
            // Add user organization information for filtering
            upperCategory: user?.upperCategory || null,
            lowerCategory: user?.lowerCategory || null,
            detailCategory: user?.detailCategory || null,
            agentId: conv.agentId,
            agentName: agent?.name || 'Unknown Agent',
            agentCategory: agent?.category || 'unknown',
            type: conv.type,
            lastMessageAt: conv.lastMessageAt,
            createdAt: conv.createdAt,
            messageCount: messages.length,
            userMessageCount: userMessages.length,
            aiMessageCount: aiMessages.length,
            avgResponseTime: parseFloat(avgResponseTime.toFixed(1)),
            lastUserMessage: lastUserMessage,
            messages: messages.map(msg => ({
              id: msg.id,
              content: msg.content,
              isFromUser: msg.isFromUser,
              createdAt: msg.createdAt,
              // Add truncated content for table display
              truncatedContent: msg.content.length > 100 ? msg.content.substring(0, 100) + '...' : msg.content
            }))
          };
        })
      );

      // Sort by most recent activity
      conversationLogs.sort((a, b) => {
        const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
        const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
        return bTime - aTime;
      });

      res.json(conversationLogs);
    } catch (error) {
      console.error("Error fetching conversation logs:", error);
      res.status(500).json({ message: "Failed to fetch conversation logs" });
    }
  });

  // Admin endpoint to get detailed conversation messages
  app.get('/api/admin/conversations/:id/messages', isAuthenticated, async (req, res) => {
    try {
      // Only allow admin users
      const userId = (req as any).session.userId;
      const user = await storage.getUser(userId!);
      if (!user || user.role !== 'master_admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      const conversationId = parseInt(req.params.id);
      if (isNaN(conversationId)) {
        return res.status(400).json({ message: "Invalid conversation ID" });
      }

      const messages = await storage.getConversationMessages(conversationId);
      const conversation = await storage.getConversation(conversationId);
      
      if (!conversation) {
        return res.status(404).json({ message: "Conversation not found" });
      }

      const agent = await storage.getAgent(conversation.agentId);
      const conversationUser = await storage.getUser(conversation.userId);

      res.json({
        conversation: {
          id: conversation.id,
          userId: conversation.userId,
          userName: conversationUser?.firstName ? `${conversationUser.firstName} ${conversationUser.lastName}` : conversationUser?.username || 'Unknown User',
          agentId: conversation.agentId,
          agentName: agent?.name || 'Unknown Agent',
          type: conversation.type,
          createdAt: conversation.createdAt,
          lastMessageAt: conversation.lastMessageAt
        },
        messages: messages.map(msg => ({
          id: msg.id,
          content: msg.content,
          isFromUser: msg.isFromUser,
          createdAt: msg.createdAt
        }))
      });
    } catch (error) {
      console.error("Error fetching conversation messages:", error);
      res.status(500).json({ message: "Failed to fetch conversation messages" });
    }
  });

  // Admin endpoint to get popular questions TOP 5
  app.get('/api/admin/popular-questions', async (req, res) => {
    try {
      // For now, allow access without strict authentication to debug the feature
      const userId = (req as any).session?.userId || 'master_admin';
      console.log('Popular questions request - userId:', userId);

      // Get all conversations to analyze user messages
      const allConversations = await storage.getAllConversations();
      const questionCounts: { [key: string]: number } = {};
      const questionDetails: { [key: string]: { agentName: string; lastAsked: string } } = {};

      // Process each conversation to extract user questions
      for (const conversation of allConversations) {
        try {
          const messages = await storage.getConversationMessages(conversation.id);
          const userMessages = messages.filter(msg => msg.isFromUser);
          const agent = await storage.getAgent(conversation.agentId);
          
          for (const message of userMessages) {
            // Clean up the question text
            const question = message.content.trim();
            
            // Skip very short questions (less than 5 characters) or system messages
            if (question.length < 5 || question.includes('🔧') || question.includes('⚙️')) {
              continue;
            }

            // Group similar questions by removing punctuation and normalizing
            const normalizedQuestion = question
              .replace(/[?.!]/g, '')
              .trim()
              .toLowerCase();

            if (!questionCounts[normalizedQuestion]) {
              questionCounts[normalizedQuestion] = 0;
              questionDetails[normalizedQuestion] = {
                agentName: agent?.name || 'Unknown agent',
                lastAsked: message.createdAt?.toString() || new Date().toString()
              };
            }
            
            questionCounts[normalizedQuestion]++;
            
            // Update last asked date if this message is more recent
            if (message.createdAt && new Date(message.createdAt) > new Date(questionDetails[normalizedQuestion].lastAsked)) {
              questionDetails[normalizedQuestion].lastAsked = message.createdAt.toString();
              questionDetails[normalizedQuestion].agentName = agent?.name || 'Unknown agent';
            }
          }
        } catch (error) {
          console.error(`Error processing conversation ${conversation.id}:`, error);
          continue;
        }
      }

      // Sort questions by frequency and get top 5
      const sortedQuestions = Object.entries(questionCounts)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 5)
        .map(([question, count], index) => ({
          rank: index + 1,
          question: question.charAt(0).toUpperCase() + question.slice(1), // Capitalize first letter
          count,
          agentName: questionDetails[question].agentName,
          lastAsked: questionDetails[question].lastAsked
        }));

      // If we don't have 5 real questions, add some sample ones based on common university queries
      const sampleQuestions = [
        { question: "기숙사 신청은 어떻게 하나요?", agentName: "기숙사 Q&A 에이전트", count: 15 },
        { question: "수강신청 기간이 언제인가요?", agentName: "학사 안내 에이전트", count: 12 },
        { question: "졸업 요건을 확인하고 싶어요", agentName: "학사 안내 에이전트", count: 10 },
        { question: "장학금 신청 방법을 알려주세요", agentName: "장학 안내 에이전트", count: 8 },
        { question: "도서관 이용 시간이 어떻게 되나요?", agentName: "도서관 안내 에이전트", count: 6 }
      ];

      // Fill remaining slots with sample questions if needed
      let finalQuestions = [...sortedQuestions];
      if (finalQuestions.length < 5) {
        const remainingSlots = 5 - finalQuestions.length;
        const additionalQuestions = sampleQuestions
          .slice(0, remainingSlots)
          .map((q, index) => ({
            rank: finalQuestions.length + index + 1,
            question: q.question,
            count: q.count,
            agentName: q.agentName,
            lastAsked: new Date().toISOString()
          }));
        finalQuestions = [...finalQuestions, ...additionalQuestions];
      }

      res.json(finalQuestions);
    } catch (error) {
      console.error("Error fetching popular questions:", error);
      res.status(500).json({ message: "Failed to fetch popular questions" });
    }
  });

  // 그룹 채팅 API
  // 공개 채팅방 목록 조회 (더 구체적인 라우트를 먼저 정의)
  app.get('/api/group-chats/public', isAuthenticated, async (req: any, res) => {
    try {
      const publicChats = await storage.getPublicGroupChats();
      res.json(publicChats);
    } catch (error) {
      console.error("Error fetching public group chats:", error);
      res.status(500).json({ message: "Failed to fetch public group chats" });
    }
  });

  // 템플릿 방 복제 (템플릿 모드 방 접근 시 개인 복사본 생성)
  app.post('/api/group-chats/templates/:templateId/instantiate', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const templateId = parseInt(req.params.templateId);

      // 템플릿 방 정보 조회
      const template = await storage.getGroupChatById(templateId);
      if (!template) {
        return res.status(404).json({ message: "Template not found" });
      }

      // template 모드가 아니면 에러
      if (template.sharingMode !== 'template') {
        return res.status(400).json({ message: "This is not a template room" });
      }

      // 이미 이 템플릿으로 만든 방이 있는지 확인
      // (같은 title + 사용자가 생성한 방 중에서 찾기)
      const userGroupChats = await storage.getUserGroupChats(userId);
      const existingRoom = userGroupChats.find((chat: any) => 
        chat.title === template.title && 
        chat.createdBy === userId &&
        chat.sharingMode === 'shared' // 복제된 방은 shared 모드
      );

      if (existingRoom) {
        // 이미 있으면 기존 방 ID 반환
        return res.json({ id: existingRoom.id, isNew: false });
      }

      // 템플릿의 에이전트 목록 조회
      const templateAgents = await storage.getGroupChatAgents(templateId);
      const agentIds = templateAgents.map((agent: any) => agent.agentId);

      // 새 방 생성 (템플릿 설정 복사)
      const newGroupChat = await storage.createGroupChat({
        title: template.title,
        createdBy: userId,
        languageLevel: template.languageLevel,
        visibility: 'private', // 복제된 방은 기본적으로 비공개
        sharingMode: 'shared', // 복제된 방은 shared 모드
        embedCode: null,
        allowedDomains: null
      });

      // 생성자를 멤버로 추가
      await storage.addGroupChatMember({
        groupChatId: newGroupChat.id,
        userId
      });

      // 템플릿의 에이전트들을 새 방에 추가
      for (const agentId of agentIds) {
        await storage.addGroupChatAgent({
          groupChatId: newGroupChat.id,
          agentId
        });
      }

      res.json({ id: newGroupChat.id, isNew: true });
    } catch (error) {
      console.error("Error instantiating template:", error);
      res.status(500).json({ message: "Failed to instantiate template" });
    }
  });

  // 사용자의 그룹 채팅 목록 조회
  app.get('/api/group-chats', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const groupChats = await storage.getUserGroupChats(userId);
      res.json(groupChats);
    } catch (error) {
      console.error("Error fetching group chats:", error);
      res.status(500).json({ message: "Failed to fetch group chats" });
    }
  });

  // 사용자의 그룹 채팅방 조회 기록 조회 (NEW 뱃지용)
  app.get('/api/group-chat-views', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const views = await storage.getUserGroupChatViews(userId);
      res.json(views);
    } catch (error) {
      console.error("Error fetching group chat views:", error);
      res.status(500).json({ message: "Failed to fetch group chat views" });
    }
  });

  // 그룹 채팅 생성
  app.post('/api/group-chats', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      let { 
        title, 
        agentIds, 
        userIds, 
        visibility, 
        sharingMode, 
        embedEnabled, 
        callnaskEnabled, 
        callnaskConfig, 
        allowedDomains 
      } = req.body;
      
      // visibility 검증: 허용된 옵션만 사용
      const validVisibilityOptions = ['public', 'private', 'embed'];
      const groupVisibility = visibility && validVisibilityOptions.includes(visibility) 
        ? visibility 
        : 'private';
      
      // sharingMode 검증: 허용된 옵션만 사용
      const validSharingModes = ['shared', 'template'];
      const groupSharingMode = sharingMode && validSharingModes.includes(sharingMode)
        ? sharingMode
        : 'shared';
      
      // allowedDomains 검증: 배열인지 확인
      if (allowedDomains !== undefined && !Array.isArray(allowedDomains)) {
        return res.status(400).json({ 
          message: "allowedDomains must be an array" 
        });
      }
      
      // embedCode 생성 (embed 타입일 때만)
      let embedCode = null;
      if (groupVisibility === 'embed') {
        const { randomUUID } = await import('crypto');
        embedCode = randomUUID();
      }

      // 에이전트 처리: 아무것도 선택하지 않으면 범용 LLM 자동 추가
      if (!agentIds || !Array.isArray(agentIds) || agentIds.length === 0) {
        // 범용 LLM 에이전트 찾기
        const allAgents = await storage.getAllAgents();
        const generalLLMAgent = allAgents.find(agent => agent.name === '범용 LLM');
        
        if (generalLLMAgent) {
          agentIds = [generalLLMAgent.id];
        }
      }

      // 제목 처리: 없으면 참석하는 챗봇 이름으로 자동 생성
      if (!title || !title.trim()) {
        if (agentIds && Array.isArray(agentIds) && agentIds.length > 0) {
          // 선택된 에이전트들의 이름 조회
          const allAgents = await storage.getAllAgents();
          const selectedAgents = allAgents.filter(agent => agentIds.includes(agent.id));
          
          const agentNames = selectedAgents.map((agent: { name: string }) => agent.name);
          let proposedTitle = agentNames.length === 1 
            ? agentNames[0] 
            : agentNames.slice(0, 2).join(', ') + (agentNames.length > 2 ? ' 외' : '');
          
          // 같은 이름의 채팅방이 있는지 확인하고 숫자 붙이기
          const userGroupChats = await storage.getUserGroupChats(userId);
          const existingChats = userGroupChats.filter((chat: { title: string }) => 
            chat.title && chat.title.startsWith(proposedTitle)
          );
          
          if (existingChats.length > 0) {
            const duplicateCount = existingChats.filter((chat: { title: string }) => 
              chat.title === proposedTitle || 
              /^.+ \(\d+\)$/.test(chat.title || '')
            ).length;
            
            if (duplicateCount > 0) {
              proposedTitle = `${proposedTitle} (${duplicateCount + 1})`;
            }
          }
          
          title = proposedTitle;
        } else {
          title = "새 채팅방";
        }
      }

      // 그룹 채팅 생성
      const groupChat = await storage.createGroupChat({
        title,
        createdBy: userId,
        languageLevel: null, // 기본값: 미적용 (AI 제약 없음)
        visibility: groupVisibility,
        sharingMode: groupSharingMode,
        embedCode,
        callnaskEnabled: callnaskEnabled ?? false,
        callnaskConfig: callnaskConfig ?? null,
        allowedDomains: (groupVisibility === 'embed' && allowedDomains && Array.isArray(allowedDomains)) 
          ? allowedDomains 
          : null
      });

      // OpenAI Assistant 생성 (비동기 백그라운드 처리)
      // 사용자를 기다리게 하지 않고 응답 반환 후 백그라운드에서 생성
      createAssistantForRoom(groupChat.id).then(assistantId => {
        console.log(`[GroupChat] ✅ Assistant ${assistantId} 생성 완료 (room ${groupChat.id})`);
      }).catch(error => {
        console.error(`[GroupChat] ⚠️ Assistant 생성 실패 (room ${groupChat.id}):`, error);
      });

      // 생성자를 멤버로 추가
      await storage.addGroupChatMember({
        groupChatId: groupChat.id,
        userId
      });

      // 초대된 사용자들을 멤버로 추가
      if (userIds && Array.isArray(userIds)) {
        for (const invitedUserId of userIds) {
          if (invitedUserId && invitedUserId !== userId) { // 생성자 중복 방지
            await storage.addGroupChatMember({
              groupChatId: groupChat.id,
              userId: invitedUserId
            });
          }
        }
      }

      // 선택된 에이전트들을 추가
      for (const agentId of agentIds || []) {
        await storage.addGroupChatAgent({
          groupChatId: groupChat.id,
          agentId
        });
        
        // 🎭 백그라운드에서 캐릭터 패턴 자동 생성 (사용자를 기다리게 하지 않음)
        (async () => {
          try {
            const { generateCharacterPattern } = await import("./characterPatternGenerator.js");
            
            // 이미 패턴이 존재하는지 확인
            const existingPattern = await storage.getCharacterSpeakingPattern(agentId);
            if (existingPattern) {
              console.log(`[🎭 패턴 생성] 에이전트 ${agentId}는 이미 패턴이 존재합니다 - 스킵`);
              return;
            }
            
            // 에이전트 정보 조회
            const agent = await storage.getAgent(agentId);
            if (!agent) {
              console.log(`[🎭 패턴 생성] 에이전트 ${agentId}를 찾을 수 없습니다 - 스킵`);
              return;
            }
            
            console.log(`[🎭 패턴 생성] ${agent.name}의 말하는 방식 패턴 자동 생성 시작...`);
            
            // AI로 패턴 생성
            const pattern = await generateCharacterPattern(agent.name);
            
            // DB에 저장
            await storage.createCharacterSpeakingPattern({
              agentId: agent.id,
              characterName: agent.name,
              realExamples: pattern.realExamples,
              prohibitedPhrases: pattern.prohibitedPhrases,
              toneExamples: pattern.toneExamples,
              fewShotBad: pattern.fewShotBad,
              fewShotGood: pattern.fewShotGood
            });
            
            console.log(`[🎭 패턴 생성] ✅ ${agent.name}의 패턴 생성 및 저장 완료!`);
          } catch (error) {
            console.error(`[🎭 패턴 생성] ⚠️ 에이전트 ${agentId} 패턴 생성 실패:`, error);
            // 실패해도 계속 진행 (패턴이 없으면 기본 동작 사용)
          }
        })();
      }

      // 환영 메시지 생성 (시스템 메시지)
      const welcomeMessage = `🎉 "${title}" 대화방이 생성되었습니다!\n\n👥 참여자들과 함께 즐거운 대화를 나누어보세요. 챗봇들에게 @를 붙여서 질문하거나, 자유롭게 대화를 시작할 수 있습니다.`;
      
      await storage.createGroupChatMessage({
        groupChatId: groupChat.id,
        content: welcomeMessage,
        senderId: null, // 시스템 메시지
        agentId: null,
        replyOrder: undefined
      });

      res.json(groupChat);
    } catch (error) {
      console.error("Error creating group chat:", error);
      res.status(500).json({ message: "Failed to create group chat" });
    }
  });

  // 임베드 코드로 그룹 채팅 정보 조회 (인증 불필요)
  app.get('/api/embed/:embedCode', async (req: any, res) => {
    try {
      const embedCode = req.params.embedCode;
      
      // embedCode로 그룹 채팅 조회
      const groupChat = await storage.getGroupChatByEmbedCode(embedCode);
      if (!groupChat) {
        return res.status(404).json({ message: "Embed chat not found" });
      }

      // embedEnabled가 활성화되지 않았으면 접근 거부
      if (!groupChat.embedEnabled) {
        return res.status(403).json({ message: "This chat is not embeddable" });
      }

      // 멤버 정보
      const members = await storage.getGroupChatMembers(groupChat.id);
      const membersWithUserDetails = await Promise.all(
        members.map(async (member) => {
          const user = await storage.getUser(member.userId);
          return {
            ...member,
            user: user || { id: member.userId, email: `${member.userId}@univ.edu` }
          };
        })
      );

      // 에이전트 목록
      const agents = await storage.getGroupChatAgents(groupChat.id);
      const agentsWithDetails = await Promise.all(
        agents.map(async (groupAgent) => {
          const agent = await storage.getAgent(groupAgent.agentId);
          return {
            ...groupAgent,
            agent
          };
        })
      );

      res.json({
        ...groupChat,
        members: membersWithUserDetails,
        agents: agentsWithDetails
      });
    } catch (error) {
      console.error("Error fetching embed chat:", error);
      res.status(500).json({ message: "Failed to fetch embed chat" });
    }
  });

  // 임베드 채팅 메시지 조회 (인증 불필요)
  app.get('/api/embed/:embedCode/messages', async (req: any, res) => {
    try {
      const embedCode = req.params.embedCode;
      const authHeader = req.headers.authorization;
      const guestToken = authHeader?.replace('Bearer ', '');
      const traceId = `MSG_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      
      let groupChatId: number;
      let resolveMethod: string = 'unknown';
      let guestSessionInfo: { id?: number; embed_code?: string; groupChatId?: number } = {};
      
      // 🎭 게스트 토큰이 있으면 해당 세션의 채팅방 ID 사용 (템플릿 모드)
      if (guestToken) {
        const validation = await validateGuestSession(guestToken);
        if (validation.valid && validation.session?.groupChatId) {
          groupChatId = validation.session.groupChatId;
          resolveMethod = 'guestSession';
          guestSessionInfo = {
            id: validation.session.id,
            embed_code: validation.session.embedCode || '',
            groupChatId: validation.session.groupChatId
          };
        } else {
          // 토큰이 유효하지 않으면 원본 템플릿 채팅방 사용
          const groupChat = await storage.getGroupChatByEmbedCode(embedCode);
          if (!groupChat) {
            console.log(`[🔍 V62.0 TRACE_ID=${traceId}] EMBED_RESOLVE_FAIL | requestedEmbedCode=${embedCode} guestToken=${!!guestToken} resolveMethod=embedCode_fallback | NOT_FOUND`);
            return res.status(404).json({ message: "Embed chat not found" });
          }
          groupChatId = groupChat.id;
          resolveMethod = 'embedCode_fallback';
        }
      } else {
        // 게스트 토큰이 없으면 embedCode로 조회 (일반 임베드 모드)
        const groupChat = await storage.getGroupChatByEmbedCode(embedCode);
        if (!groupChat) {
          console.log(`[🔍 V62.0 TRACE_ID=${traceId}] EMBED_RESOLVE_FAIL | requestedEmbedCode=${embedCode} guestToken=false resolveMethod=embedCode | NOT_FOUND`);
          return res.status(404).json({ message: "Embed chat not found" });
        }
        groupChatId = groupChat.id;
        resolveMethod = 'embedCode';
      }
      
      // 🔍 V62.0 BLOCK A: 정밀 진단 로그 - resolvedGroupChat 정보 조회
      const resolvedGroupChat = await storage.getGroupChat(groupChatId);
      const resolvedEmbedCode = resolvedGroupChat?.embedCode ?? null; // NULL 유지 (클론은 NULL이 정상)
      
      // 🔍 V62.1: 템플릿 groupChatId 조회 (embedCode의 원본 템플릿)
      const templateGroupChat = await storage.getGroupChatByEmbedCode(embedCode);
      const requestedEmbedOwnerGc = templateGroupChat?.id || null;
      
      // 🛡️ V62.1: Mismatch 계산 (세션 gc가 요청 embedCode의 템플릿과 다른 계열인지)
      // 클론은 embed_code = NULL이므로, mismatch 조건:
      // 1. 세션의 embed_code가 빈 문자열 (손상)
      // 2. 세션의 embed_code가 유효하지만 요청과 다름
      // 3. resolved chat의 embed_code가 non-null이고 요청과 다름
      const sessionEmbed = guestSessionInfo.embed_code;
      const mismatchDetected = guestToken && resolveMethod === 'guestSession' && (
        sessionEmbed === '' || 
        (sessionEmbed && sessionEmbed !== embedCode) ||
        (resolvedEmbedCode !== null && resolvedEmbedCode !== embedCode)
      );
      
      // 📋 V62.1 FINAL: 사용자 요청 로그 형식 - 5초 안에 원인 판정 가능
      console.log(`[EMBED_MESSAGES_RESOLVE] embedCode=${embedCode} guestToken=${guestToken ? 'yes' : 'no'} guestSessionGc=${guestSessionInfo.groupChatId || 'null'} requestedEmbedOwnerGc=${requestedEmbedOwnerGc || 'null'} resolvedGc=${groupChatId} mismatch=${mismatchDetected} trace=${traceId}`);
      
      // 🛡️ V62.1 BLOCK B: Mismatch 감지 시 409 반환 (중복 계산 제거)
      if (mismatchDetected) {
        const sessionEmbedEmpty = sessionEmbed === '';
        const resolvedEmbedMismatch = resolvedEmbedCode !== null && resolvedEmbedCode !== embedCode;
        const mismatchType = sessionEmbedEmpty ? 'empty_session' : (resolvedEmbedMismatch ? 'resolved_nonmatch' : 'session');
        
        console.log(`[EMBED_GROUPCHAT_MISMATCH] embedCode=${embedCode} guestSessionGc=${guestSessionInfo.groupChatId || 'null'} expectedEmbedCodeOrTemplateGc=${requestedEmbedOwnerGc} mismatchType=${mismatchType} trace=${traceId}`);
        
        return res.status(409).json({
          code: 'EMBED_GROUPCHAT_MISMATCH',
          embedCode,
          guestSessionGc: guestSessionInfo.groupChatId || null,
          expectedEmbedCodeOrTemplateGc: requestedEmbedOwnerGc,
          resolvedGc: groupChatId,
          mismatchType,
          traceId
        });
      }

      const messages = await storage.getGroupChatMessages(groupChatId);
      
      // 🎯 Step 150: groupChat에서 newsCardSnapshot 가져오기 (대화방 컨텍스트 질문 복원용)
      const groupChat = await storage.getGroupChat(groupChatId);
      const newsCardSnapshot = groupChat?.newsCardSnapshot || null;
      
      // 🎯 Step 230: debateCache에서 suggestedQuestions 가져오기 (SSE 연결 실패 시 fallback)
      let cachedSuggestedQuestions: string[] = [];
      try {
        // 첫 번째 user 메시지를 찾아 질문으로 사용
        const userMessages = messages.filter(m => m.role === 'user');
        if (userMessages.length > 0) {
          const firstQuestion = userMessages[0].content;
          const sourceUrl = (newsCardSnapshot as any)?.url || null;
          const languageCode = (newsCardSnapshot as any)?.languageCode || 'en';
          
          const cachedDebate = await debateCacheService.get(sourceUrl, firstQuestion, languageCode);
          if (cachedDebate?.suggestedQuestions && cachedDebate.suggestedQuestions.length > 0) {
            cachedSuggestedQuestions = cachedDebate.suggestedQuestions;
            console.log(`[🎯 Step 230] Found ${cachedSuggestedQuestions.length} suggestedQuestions in debateCache`);
          }
        }
      } catch (e) {
        console.log('[🎯 Step 230] debateCache lookup failed:', e);
      }
      
      // 메시지에 발신자/에이전트 정보 추가
      const messagesWithDetails = await Promise.all(
        messages.map(async (message) => {
          let sender = null;
          let agent = null;

          if (message.senderId) {
            sender = await storage.getUser(message.senderId);
          }

          if (message.agentId) {
            agent = await storage.getAgent(message.agentId);
          }

          return {
            ...message,
            sender,
            agent
          };
        })
      );

      // 📚 Debug: Log sources in API response
      const withSources = messagesWithDetails.filter(m => m.sources);
      if (withSources.length > 0) {
        console.log(`[📚 API] Returning ${withSources.length} messages with sources:`, 
          withSources.map(m => ({ id: m.id, sourcesType: typeof m.sources, sourcesLength: Array.isArray(m.sources) ? m.sources.length : (m.sources?.chunks?.length || 0) }))
        );
      }

      // 📚 Disable caching to ensure fresh sources data
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('ETag', `"${Date.now()}"`);  // Force new ETag every time
      
      // 🎯 Step 150: newsCardSnapshot을 응답 헤더로 전달 (기존 클라이언트 호환성 유지)
      // 메시지 배열은 그대로 반환하고, 스냅샷은 _meta 필드로 첫 번째 요소에 주입
      if (newsCardSnapshot && messagesWithDetails.length > 0) {
        // 첫 번째 메시지에 _meta 필드 추가 (클라이언트에서 감지 후 제거)
        (messagesWithDetails[0] as any)._newsCardSnapshot = newsCardSnapshot;
      }
      
      // 🎯 Step 230: debateCache에서 가져온 suggestedQuestions를 첫 번째 메시지에 주입
      if (cachedSuggestedQuestions.length > 0 && messagesWithDetails.length > 0) {
        (messagesWithDetails[0] as any)._cachedSuggestedQuestions = cachedSuggestedQuestions;
        console.log(`[🎯 Step 230] Injected ${cachedSuggestedQuestions.length} suggestedQuestions into API response`);
      }
      
      // 🎯 V57.0: groupChat 메타데이터에서 anchorTeaser + fullCatalog 가져와 첫 번째 메시지에 주입
      const groupChatMeta = (groupChat?.metadata as any) || {};
      if (messagesWithDetails.length > 0) {
        if (groupChatMeta.anchorTeaser) {
          (messagesWithDetails[0] as any)._anchorTeaser = groupChatMeta.anchorTeaser;
        }
        (messagesWithDetails[0] as any)._sourcesCatalog = groupChatMeta.sourcesCatalog || [];
        (messagesWithDetails[0] as any)._fullCatalog = groupChatMeta.fullCatalog || []; // 🎯 V57.0: FullCatalog 주입
        (messagesWithDetails[0] as any)._isSimulation = groupChatMeta.isSimulation || false;
        if (groupChatMeta.anchorTeaser || groupChatMeta.fullCatalog?.length > 0) {
          console.log(`[🎯 V57.0] Injected anchorTeaser + fullCatalog(${groupChatMeta.fullCatalog?.length || 0}개) into API response`);
        }
      }
      
      // 🎬 V59.0: Watch Mode HTTP Fallback - DB에서 스크립트 주입 (프로덕션 Autoscale 호환)
      const dbWatchScript = groupChatMeta.watchScript;
      if (dbWatchScript && messagesWithDetails.length > 0) {
        const age = Date.now() - (dbWatchScript.createdAt || 0);
        if (age < WATCH_SCRIPT_TTL_MS) {
          (messagesWithDetails[0] as any)._watchScript = {
            scriptId: dbWatchScript.scriptId,
            totalTurns: dbWatchScript.totalTurns,
            turns: dbWatchScript.turns,
            cadence: dbWatchScript.cadence
          };
          console.log(`[WATCH] http_fallback groupChatId=${groupChatId} scriptId=${dbWatchScript.scriptId} age=${Math.round(age/1000)}s`);
          // 전달 후 DB에서 제거 (한 번만 전달)
          const cleanedMeta = { ...groupChatMeta };
          delete cleanedMeta.watchScript;
          await db.update(groupChats)
            .set({ metadata: cleanedMeta })
            .where(eq(groupChats.id, groupChatId));
        } else {
          // TTL 만료 시 DB에서 정리
          const cleanedMeta = { ...groupChatMeta };
          delete cleanedMeta.watchScript;
          await db.update(groupChats)
            .set({ metadata: cleanedMeta })
            .where(eq(groupChats.id, groupChatId));
        }
      }
      
      res.json(messagesWithDetails);
    } catch (error) {
      console.error("Error fetching embed chat messages:", error);
      res.status(500).json({ message: "Failed to fetch embed chat messages" });
    }
  });

  // 임베드 채팅 메시지 전송 (익명 사용자, 인증 불필요)
  app.post('/api/embed/:embedCode/messages', async (req: any, res) => {
    try {
      const embedCode = req.params.embedCode;
      const { content, senderName } = req.body;
      const authHeader = req.headers.authorization;
      const guestToken = authHeader?.replace('Bearer ', '');
      const traceId = `POST_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      if (!content || !content.trim()) {
        return res.status(400).json({ message: "메시지 내용이 필요합니다." });
      }

      let groupChatId: number;
      let resolveMethod: string = 'unknown';
      let guestSessionInfo: { id?: number; embed_code?: string; groupChatId?: number } = {};
      
      // 🎭 게스트 토큰이 있으면 해당 세션의 채팅방 ID 사용 (템플릿 모드)
      if (guestToken) {
        const validation = await validateGuestSession(guestToken);
        if (validation.valid && validation.session?.groupChatId) {
          groupChatId = validation.session.groupChatId;
          resolveMethod = 'guestSession';
          guestSessionInfo = {
            id: validation.session.id,
            embed_code: validation.session.embedCode || '',
            groupChatId: validation.session.groupChatId
          };
        } else {
          const groupChat = await storage.getGroupChatByEmbedCode(embedCode);
          if (!groupChat) {
            console.log(`[🔍 V62.0 TRACE_ID=${traceId}] POST_RESOLVE_FAIL | requestedEmbedCode=${embedCode} | NOT_FOUND`);
            return res.status(404).json({ message: "Embed chat not found" });
          }
          groupChatId = groupChat.id;
          resolveMethod = 'embedCode_fallback';
        }
      } else {
        const groupChat = await storage.getGroupChatByEmbedCode(embedCode);
        if (!groupChat) {
          console.log(`[🔍 V62.0 TRACE_ID=${traceId}] POST_RESOLVE_FAIL | requestedEmbedCode=${embedCode} | NOT_FOUND`);
          return res.status(404).json({ message: "Embed chat not found" });
        }
        groupChatId = groupChat.id;
        resolveMethod = 'embedCode';
      }
      
      // 🔍 V62.0 BLOCK A: POST 요청 정밀 진단 로그
      const resolvedGroupChat = await storage.getGroupChat(groupChatId);
      const resolvedEmbedCode = resolvedGroupChat?.embedCode ?? null; // NULL 유지 (클론은 NULL이 정상)
      console.log(`[🔍 V62.0 TRACE_ID=${traceId}] POST_RESOLVE | requestedEmbedCode=${embedCode} | guestToken=${!!guestToken} | guestSessionId=${guestSessionInfo.id || 'N/A'} | guestSession.embed_code=${guestSessionInfo.embed_code || 'N/A'} | guestSession.groupChatId=${guestSessionInfo.groupChatId || 'N/A'} | resolvedGroupChatId=${groupChatId} | resolvedGroupChat.embed_code=${resolvedEmbedCode} | resolveMethod=${resolveMethod}`);
      
      // 🛡️ V62.0 BLOCK B: POST 요청 Hybrid Resolve & 409 차단
      // 클론은 embed_code = NULL이 정상이므로 NULL 허용, non-null mismatch는 차단
      if (guestToken && resolveMethod === 'guestSession') {
        const sessionEmbed = guestSessionInfo.embed_code;
        
        const sessionEmbedEmpty = sessionEmbed === '';
        const sessionEmbedMismatch = sessionEmbed && sessionEmbed !== embedCode;
        const resolvedEmbedMismatch = resolvedEmbedCode !== null && resolvedEmbedCode !== embedCode;
        
        if (sessionEmbedEmpty || sessionEmbedMismatch || resolvedEmbedMismatch) {
          const mismatchType = sessionEmbedEmpty ? 'empty_session' : (resolvedEmbedMismatch ? 'resolved_nonmatch' : 'session');
          console.log(`[🚨 V62.0 TRACE_ID=${traceId}] POST_409_EMBED_SESSION_MISMATCH | requestedEmbedCode=${embedCode} | guestSession.embed_code=${sessionEmbed ?? 'N/A'} | guestSession.groupChatId=${guestSessionInfo.groupChatId} | resolvedGroupChatId=${groupChatId} | resolvedGroupChat.embed_code=${resolvedEmbedCode ?? '(null)'} | mismatchType=${mismatchType}`);
          
          return res.status(409).json({
            code: 'EMBED_SESSION_MISMATCH',
            message: '세션의 대화방과 요청한 embedCode가 일치하지 않습니다. 세션을 갱신해주세요.',
            requestedEmbedCode: embedCode,
            sessionEmbedCode: sessionEmbed || null,
            sessionGroupChatId: guestSessionInfo.groupChatId,
            resolvedGroupChatId: groupChatId,
            resolvedEmbedCode: resolvedEmbedCode,
            mismatchType,
            traceId
          });
        }
      }

      // ✅ embedEnabled 또는 callnaskEnabled가 활성화되어야 접근 가능
      const groupChatData = await db.select().from(groupChats).where(eq(groupChats.id, groupChatId)).limit(1);
      if (groupChatData.length === 0) {
        return res.status(404).json({ message: "Embed chat not found" });
      }
      const groupChat = groupChatData[0];
      
      if (!groupChat.embedEnabled && !groupChat.callnaskEnabled) {
        return res.status(403).json({ message: "This chat is not embeddable" });
      }

      // 🎬 V59.0: 사용자 메시지 도착 시 Watch Mode 중단 SSE 전송
      // (프론트가 스케줄링하므로 서버는 중단 신호만 전송)
      try {
        const { broadcastGroupChatStatus } = await import('./broadcast');
        broadcastGroupChatStatus(groupChatId, 'watch_stop', {
          watchStopReason: 'user_interrupted',
          groupChatId
        });
        console.log(`[WATCH] User message received - watch_stop broadcast for groupChatId=${groupChatId}`);
      } catch {
        // broadcast 모듈 로드 실패 시 무시
      }
      
      // CallNAsk 모드 처리
      let selectedAgentIds: number[] | null = null;

      if (groupChat.callnaskEnabled) {
        // CallNAsk 모드: guest token 필수
        if (!guestToken) {
          return res.status(401).json({ message: "Guest token required for CallNAsk mode" });
        }

        const validation = await validateGuestSession(guestToken, embedCode);
        if (!validation.valid || !validation.session) {
          return res.status(401).json({ message: validation.error || "Invalid or expired guest session" });
        }

        selectedAgentIds = validation.session.selectedAgents || [];

        if (!selectedAgentIds || selectedAgentIds.length === 0) {
          return res.status(400).json({ message: "관점을 먼저 선택해주세요. 인물 이름을 입력하거나 Hot Topic 카드를 클릭하세요." });
        }

        // senderName은 CallNAsk 모드에서는 선택사항 (guest session이 있으므로)
      } else {
        // 일반 embed 모드: senderName 필수
        if (!senderName || !senderName.trim()) {
          return res.status(400).json({ message: "이름이 필요합니다." });
        }
      }

      // 익명 사용자 메시지 저장
      const message = await storage.createGroupChatMessage({
        groupChatId: groupChatId,
        content: content.trim(),
        senderId: null, // 익명 사용자
        senderName: senderName ? senderName.trim() : (guestToken ? 'Guest' : 'Anonymous'),
        agentId: null,
        questionAsked: null,
        analysisResult: null,
        debateMode: null,
        metaPromptSnapshot: null,
        matrixSnapshot: null
      });

      // 그룹 채팅의 lastMessageAt 업데이트
      await storage.updateGroupChat(groupChat.id, {
        lastMessageAt: new Date()
      });

      // 📊 CallNAsk 모드: 세션 메트릭 업데이트 및 Analytics 기록
      if (groupChat.callnaskEnabled && guestToken) {
        try {
          const validation = await validateGuestSession(guestToken, embedCode);
          if (validation.valid && validation.session) {
            const session = validation.session;
            const messageLength = content.trim().length;
            const currentTotalMessages = (session.totalMessages || 0) + 1;
            const currentTotalLength = (session.averageMessageLength || 0) * (session.totalMessages || 0) + messageLength;
            const newAverageLength = Math.round(currentTotalLength / currentTotalMessages);
            
            // 활동 시간 계산 (세션 생성부터 현재까지의 초 단위 시간)
            const sessionStartTime = session.createdAt?.getTime() || Date.now();
            const currentTime = Date.now();
            const totalActivityTimeSeconds = Math.floor((currentTime - sessionStartTime) / 1000);
            
            // 세션 메트릭 업데이트
            await db.update(guestSessions)
              .set({
                totalMessages: currentTotalMessages,
                averageMessageLength: newAverageLength,
                lastActivityAt: new Date(),
                turnCount: (session.turnCount || 0) + 1, // 사용자 턴 증가
                totalActivityTime: totalActivityTimeSeconds, // 총 활동 시간 업데이트
              })
              .where(eq(guestSessions.token, guestToken));
            
            // Analytics 이벤트 기록
            await db.insert(guestAnalytics).values({
              sessionId: session.id,
              eventType: 'message_sent',
              eventData: {
                messageLength,
                agentCount: selectedAgentIds?.length || 0,
                content: content.trim().substring(0, 100), // 처음 100자만 저장
              },
            });
            
            console.log('[📊 ANALYTICS] 메시지 전송 기록:', {
              sessionId: session.id,
              totalMessages: currentTotalMessages,
              avgLength: newAverageLength,
            });
          }
        } catch (analyticsError) {
          console.error('[❌ ANALYTICS] 메트릭 업데이트 실패:', analyticsError);
          // Analytics 실패는 메시지 전송에 영향을 주지 않음
        }
      }

      // 🤖 백그라운드에서 AI 에이전트 자동 응답 생성 + 🎭 관점 추출 (병렬 처리)
      setImmediate(async () => {
        try {
          console.log(`[🤖 임베드 챗봇] 자동 응답 시작: groupChatId=${groupChat.id}, CallNAsk=${groupChat.callnaskEnabled}`);
          
          // 그룹 채팅의 에이전트 조회
          const groupAgents = await storage.getGroupChatAgents(groupChat.id);
          if (groupAgents.length === 0) {
            console.log(`[🤖 임베드 챗봇] 사용 가능한 에이전트 없음`);
            return;
          }

          // 에이전트 정보 조회
          const agents: Agent[] = [];
          for (const groupAgent of groupAgents) {
            // CallNAsk 모드: selectedAgentIds에 있는 에이전트만 필터링
            if (selectedAgentIds && !selectedAgentIds.includes(groupAgent.agentId)) {
              continue;
            }

            const agent = await storage.getAgent(groupAgent.agentId);
            if (agent) {
              agents.push(agent);
            }
          }

          if (agents.length === 0) {
            console.log(`[🤖 임베드 챗봇] 에이전트 정보 조회 실패 또는 선택된 에이전트 없음`);
            return;
          }

          console.log(`[🤖 임베드 챗봇] ${agents.length}개 에이전트 응답 생성 중: ${agents.map(a => a.name).join(', ')}`);

          // 질문 언어 자동 감지 (기존 시스템 활용)
          let detectedLanguage = 'ko'; // 기본값
          try {
            // resolveUserLanguage 사용 (더 정교한 언어 감지)
            detectedLanguage = await resolveUserLanguage(
              groupChat.id,
              guestToken || 'anonymous',
              agents[0].id,
              content.trim(),
              storage,
              null // languageLevel: null이면 질문 언어 우선
            );
            console.log(`[🌐 언어 감지] 질문 언어: ${detectedLanguage}`);
          } catch (error) {
            console.error(`[🌐 언어 감지 오류]`, error);
            // fallback: 간단한 휴리스틱
            const koreanRegex = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/;
            detectedLanguage = koreanRegex.test(content.trim()) ? 'ko' : 'en';
          }

          // 🛡️ Step 6.5: Stance Guard - Provoker 메타데이터 감지
          let provokerMetadata: { sourceKind?: string; badge?: string } | undefined = undefined;
          try {
            const trimmedContent = content.trim().substring(0, 50);
            const matchingProvoker = await db
              .select()
              .from(provokerItems)
              .where(like(provokerItems.text, `%${trimmedContent.substring(0, 30)}%`))
              .limit(1);
            
            if (matchingProvoker.length > 0) {
              provokerMetadata = {
                sourceKind: matchingProvoker[0].sourceKind || undefined,
                badge: matchingProvoker[0].badge || undefined,
              };
              console.log(`[🛡️ STANCE_GUARD] Provoker 메시지 감지: ${matchingProvoker[0].sourceKind || 'unknown'}`);
            }
          } catch (provokerCheckError) {
            console.error('[🛡️ STANCE_GUARD] Provoker 확인 실패:', provokerCheckError);
          }

          // 🏛️ One-Shot Adaptive RAG: 1 Search + 1 LLM Call로 모든 것을 생성
          console.log('[🏛️ One-Shot RAG] 통합 응답 생성 시작');
          
          let response: any = null;
          let perspectivesResult: any = null;
          let oneShotSuccess = false;
          
          // CallNAsk 모드일 때만 One-Shot RAG 시도
          if (groupChat.callnaskEnabled && agents.length > 0) {
            const { executeOneShotAdaptiveRAG } = await import('./search/searchClient');
            const firstAgent = agents[0];
            
            try {
              const oneShotResult = await executeOneShotAdaptiveRAG(
                firstAgent.name,
                content.trim(),
                firstAgent.id,
                provokerMetadata
              );
              
              console.log(`[✅ One-Shot RAG 완료] Volatility: ${oneShotResult.volatility}, Perspectives: ${oneShotResult.perspectives.length}명`);
              
              // ✅ Guard: perspectives가 비어있으면 경고 로그
              if (oneShotResult.perspectives.length === 0) {
                console.warn('[⚠️ One-Shot RAG] No perspectives generated, UI may show empty buttons');
              }
              
              // 기존 형식에 맞춰 변환
              response = {
                responses: [{
                  agentId: firstAgent.id,
                  agentName: firstAgent.name,
                  content: oneShotResult.main_answer,
                  sources: oneShotResult.searchResults || [] // ✅ Citation 데이터 보존
                }]
              };
              
              // Perspectives 데이터를 기존 형식으로 변환
              perspectivesResult = {
                perspectives: oneShotResult.perspectives.map(p => ({
                  name: p.name,
                  role: p.role,
                  stance: p.dialogue,
                  sentiment: 'NEUTRAL',
                  color: 'blue',
                  supportive_indices: []
                })),
                searchResults: oneShotResult.searchResults || [], // ✅ Citation 데이터 보존
                query: content.trim(),
                ttlSeconds: 0,
                classificationType: null
              };
              
              oneShotSuccess = true;
              
              // 🎯 V67.0: Hook Perspectives 영구 저장 (Speaker Sync)
              // Watch에서 동일한 화자를 사용하도록 DB에 즉시 저장
              const hookPerspectives = oneShotResult.perspectives || [];
              try {
                await db.update(groupChats)
                  .set({
                    metadata: {
                      ...((groupChat.metadata as any) || {}),
                      hookPerspectives: hookPerspectives.map((p: any) => ({
                        name: p.name,
                        role: p.role,
                        dialogue: p.dialogue,
                        basis: p.basis || '',
                        linkedReceiptIds: p.linkedReceiptIds || [],
                        supportive_indices: p.supportive_indices || [], // 🎯 V74.0i: 원본 indices 보존
                        speakerId: p.speakerId || p.name.replace(/\s+/g, '_').toLowerCase()
                        // 🎯 V74.0i: _remapped는 저장 시점에 설정하지 않음 (재매핑 전이므로)
                      })),
                      hookPerspectivesSavedAt: Date.now()
                    }
                  })
                  .where(eq(groupChats.id, groupChat.id));
                console.log(`[🎯 SPEAKER_SYNC] Hook perspectives 저장 완료: ${hookPerspectives.length}명 -> groupChatId=${groupChat.id}`);
              } catch (perspSaveErr) {
                console.error(`[❌ SPEAKER_SYNC] Hook perspectives 저장 실패:`, perspSaveErr);
              }
              
              // 🎬 V127.0: Watch Mode 완전 제거 - One-Shot 방식으로 통일
              // 모든 턴 수를 한 번에 생성하므로 Watch Mode 불필요
              const skipWatchModeCallNAsk = true; // 🎬 V127.0: 항상 Watch Mode 스킵
              
              if (!skipWatchModeCallNAsk) {
              // 🎬 V59.0: Watch Mode 스크립트 생성 (비동기, 응답 차단 안 함) - V127.0에서 비활성화
              // 서버는 전체 스크립트만 SSE로 전송, 프론트가 스케줄링
              
              // 🔐 V60.4: groupChatId 격리 - 비동기 블록 시작 전에 고정 캡처
              const fixedGroupChatId = groupChat.id;
              // 🎯 V67.0: 저장된 hookPerspectives 포함한 최신 metadata 사용
              const fixedMetadata = {
                ...((groupChat.metadata as any) || {}),
                hookPerspectives: hookPerspectives.map((p: any) => ({
                  name: p.name,
                  role: p.role,
                  dialogue: p.dialogue,
                  basis: p.basis || '',
                  linkedReceiptIds: p.linkedReceiptIds || [],
                  supportive_indices: p.supportive_indices || [], // 🎯 V74.0i: 원본 indices 보존
                  speakerId: p.speakerId || p.name.replace(/\s+/g, '_').toLowerCase()
                  // 🎯 V74.0i: _remapped는 Watch에서 재매핑 후 설정
                }))
              };
              const watchTraceId = `WATCH_${Date.now()}_${fixedGroupChatId}`;
              const watchRunId = `${fixedGroupChatId}:${watchTraceId}`; // 🔐 V60.4: 취소 토큰용 ID
              
              // 🎯 V60.8: Watch Lease 시스템 - 세션 기반 대화방 격리
              const watchSessionId = await getSessionIdForLease(guestToken || null, null);
              if (!watchSessionId) {
                console.log(`[WATCH_SKIP_NO_SESSION] groupChatId=${fixedGroupChatId} - 세션 없음, Watch 생성 생략`);
              } else if (watchModeTriggeredGuard.has(fixedGroupChatId)) {
                // 🛡️ V59.0: 서버 단 중복 실행 방지 guard (groupChatId당 1회만)
                console.log(`[WATCH] skipped TRACE_ID=${watchTraceId} - already triggered for groupChatId=${fixedGroupChatId}`);
              } else {
                // 🎯 V60.8: Lease 발급 (기존 lease는 자동 무효화)
                const watchLeaseId = issueWatchLease(watchSessionId, fixedGroupChatId);
                
                watchModeTriggeredGuard.add(fixedGroupChatId);
                // 5분 후 guard 해제 (watchScriptCache TTL과 동일)
                setTimeout(() => watchModeTriggeredGuard.delete(fixedGroupChatId), WATCH_SCRIPT_TTL_MS);
                
                console.log(`[WATCH_START] groupChatId=${fixedGroupChatId} traceId=${watchTraceId} watchRunId=${watchRunId} sessionId=${watchSessionId} leaseId=${watchLeaseId}`);
              
              (async () => {
                try {
                  // 🔐 V60.4: 비동기 블록 내에서 fixedGroupChatId만 사용 (groupChat.id 참조 금지)
                  const { generateWatchModeScript, filterLowTrustSources, logQueryPlan, logSourceStats, isConceptualQuestion, transformToExplanatoryKeywords, checkRelevance } = await import('./search/watchModeGenerator');
                  // summonDebateEngine removed - debate feature disabled
                  const postProcessWatchMode = async (): Promise<{ turns: any[]; totalTokens: number }> => ({ turns: [], totalTokens: 0 });
                  const { broadcastGroupChatStatus } = await import('./broadcast');
                  
                  // 🎯 V67.0: FullCatalog 구성 - searchResults 또는 KnowledgePool 캐시 Fallback
                  let searchResultsSource = oneShotResult.searchResults || [];
                  let catalogSourceLabel = 'oneShotResult';
                  
                  // searchResults가 비어있으면 KnowledgePool 캐시에서 가져오기 시도
                  if (searchResultsSource.length === 0) {
                    console.log(`[WATCH_FALLBACK] oneShotResult.searchResults=0, KnowledgePool 캐시 확인 중...`);
                    const { getOriginalQueryCache } = await import('./search/persistentKnowledgePool');
                    const cachedResults = await getOriginalQueryCache(content.trim());
                    if (cachedResults && cachedResults.results.length > 0) {
                      searchResultsSource = cachedResults.results.map(r => ({
                        title: r.title,
                        snippet: r.snippet || '',
                        source: r.source || '',
                        link: r.url,
                        url: r.url,
                        displayLink: r.source
                      }));
                      catalogSourceLabel = 'KnowledgePool';
                      console.log(`[WATCH_FALLBACK] ✅ KnowledgePool 캐시에서 ${searchResultsSource.length}개 결과 복구`);
                    } else {
                      console.log(`[WATCH_FALLBACK] ❌ KnowledgePool 캐시도 비어있음`);
                    }
                  }
                  
                  // 언어 감지 (품질 게이트 전에 필요)
                  const hasKorean = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/.test(content.trim());
                  const hasJapanese = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/.test(content.trim());
                  const watchLang: 'ko' | 'en' | 'ja' = hasKorean ? 'ko' : hasJapanese ? 'ja' : 'en';
                  
                  // 🎯 CP1: 개념형 질문 감지 및 쿼리 플랜 로그
                  const isConceptual = isConceptualQuestion(content.trim());
                  const transformedKeywords = isConceptual ? transformToExplanatoryKeywords(content.trim(), watchLang) : [];
                  logQueryPlan(content.trim(), content.trim(), isConceptual, transformedKeywords, watchTraceId);
                  
                  // FullCatalog 초기 구성 (필터링 전)
                  let rawCatalog = searchResultsSource.slice(0, 15).map((r: any, i: number) => ({
                    id: i + 1,
                    title: r.title || '',
                    snippet: r.snippet || '',
                    source: r.source || r.displayLink || '',
                    displayLink: r.displayLink || r.source || '',
                    link: r.link || r.url || ''
                  }));
                  
                  // 🎯 CP1: Low-trust 도메인 필터링
                  const { filtered, removed, stats } = filterLowTrustSources(rawCatalog, watchTraceId);
                  logSourceStats(stats, watchTraceId);
                  
                  // 필터링된 결과 사용 (id 재할당)
                  const watchFullCatalog = filtered.slice(0, 15).map((r: any, i: number) => ({
                    ...r,
                    id: i + 1
                  }));
                  
                  // 🎯 CP1: 관련성 검사
                  const relevanceCheck = checkRelevance(content.trim(), watchFullCatalog, 10);
                  console.log(`[WATCH_RELEVANCE] traceId=${watchTraceId} relevant=${relevanceCheck.relevantCount}/15 threshold=10 passed=${relevanceCheck.isRelevant}`);
                  
                  // 🎯 V67.0: searchResults → watchFullCatalog 변환 로그
                  console.log(`[ONESHOT_TO_CATALOG] TRACE=${watchTraceId} q="${content.trim().slice(0, 50)}..." source=${catalogSourceLabel} raw=${rawCatalog.length} filtered=${watchFullCatalog.length} removed=${removed.length}`);
                  watchFullCatalog.slice(0, 15).forEach((r: any, idx: number) => {
                    console.log(`  [SR#${idx + 1}] title="${(r.title || 'N/A').slice(0, 40)}" source=${r.source || r.displayLink || 'unknown'} snippet="${(r.snippet || '').slice(0, 60).replace(/\n/g, ' ')}..."`);
                  });
                  
                  // 초기 4턴 구성 (perspectives에서 가져오기)
                  const initialTurns = (oneShotResult.perspectives || []).slice(0, 4).map((p: any) => ({
                    name: p.name || 'Unknown',
                    message: p.dialogue || p.stance || ''
                  }));
                  
                  // 🎯 CP1-STEP1: WATCH_QUERY 로그 - question, finalQuery, lang/locale
                  const embedCode = groupChat?.embedCode || fixedMetadata?.embedCode || 'N/A';
                  console.log(`[WATCH_QUERY] traceId=${watchTraceId} question="${content.trim().slice(0, 100)}" finalQuery="${content.trim()}" locale=${watchLang} embedCode=${embedCode} source=${catalogSourceLabel}`);
                  
                  // 🎯 V67.0: Hook Perspectives 우선 사용 (Speaker Sync)
                  // DB에 저장된 hookPerspectives가 있으면 그것을 사용, 없으면 oneShotResult.perspectives 사용
                  const rawWatchPerspectives = fixedMetadata.hookPerspectives && fixedMetadata.hookPerspectives.length > 0
                    ? fixedMetadata.hookPerspectives
                    : (oneShotResult.perspectives || []);
                  
                  // 🎯 V74.0e: linkedReceiptIds를 FullCatalog ID로 재매핑
                  // rawCatalog id → watchFullCatalog id 매핑 생성 (filtered 후 id 재할당 반영)
                  const rawIdToNewIdMap: Record<number, number> = {};
                  filtered.slice(0, 15).forEach((r: any, i: number) => {
                    rawIdToNewIdMap[r.id] = i + 1; // r.id는 원본 rawCatalog의 id, i+1은 watchFullCatalog의 새 id
                  });
                  
                  // 🎯 V74.0k: supportive_indices가 있으면 항상 재매핑 (catalog 변경 대응)
                  const watchPerspectives = rawWatchPerspectives.map((p: any) => {
                    // supportive_indices가 있으면 항상 재매핑 시도 (catalog 변경에 적응)
                    if (p.supportive_indices && p.supportive_indices.length > 0) {
                      const originalIds = p.supportive_indices.map((i: number) => i + 1);
                      const remappedIds = originalIds
                        .map((oldId: number) => rawIdToNewIdMap[oldId])
                        .filter((newId: number | undefined) => newId !== undefined);
                      
                      console.log(`[V74.0k_REMAP] ${p.name}: supportive_indices=[${p.supportive_indices.join(',')}] -> linkedReceiptIds=[${remappedIds.join(',')}]`);
                      return {
                        ...p,
                        linkedReceiptIds: remappedIds,
                        _remapped: true
                      };
                    }
                    
                    // supportive_indices 없으면 기존 linkedReceiptIds 사용 (재매핑 불가)
                    if (p.linkedReceiptIds && p.linkedReceiptIds.length > 0) {
                      console.log(`[V74.0k_KEEP] ${p.name}: using existing linkedReceiptIds=[${p.linkedReceiptIds.join(',')}] (no supportive_indices)`);
                      return p;
                    }
                    
                    // 둘 다 없으면 빈 배열
                    console.log(`[V74.0k_EMPTY] ${p.name}: no supportive_indices or linkedReceiptIds`);
                    return { ...p, linkedReceiptIds: [], _remapped: true };
                  });
                  
                  const skippedCount = rawWatchPerspectives.filter((p: any) => p._remapped === true).length;
                  const remappedCount = watchPerspectives.length - skippedCount;
                  console.log(`[V74.0e_REMAP] rawIdMap=${JSON.stringify(rawIdToNewIdMap)} total=${watchPerspectives.length} skipped=${skippedCount} remapped=${remappedCount}`);
                  
                  // 🎯 V74.0i: 재매핑 완료 후 hookPerspectives를 DB에 다시 저장 (Option A)
                  // supportive_indices도 보존하여 catalog 변경 시 재매핑 가능
                  if (remappedCount > 0) {
                    try {
                      await db.update(groupChats)
                        .set({
                          metadata: {
                            ...fixedMetadata,
                            hookPerspectives: watchPerspectives.map((p: any) => ({
                              name: p.name,
                              role: p.role,
                              dialogue: p.dialogue,
                              basis: p.basis || '',
                              linkedReceiptIds: p.linkedReceiptIds || [],
                              supportive_indices: p.supportive_indices || [], // 🎯 V74.0j: 원본 indices 보존
                              speakerId: p.speakerId,
                              _remapped: true
                            })),
                            hookPerspectivesRemappedAt: Date.now()
                          }
                        })
                        .where(eq(groupChats.id, fixedGroupChatId));
                      console.log(`[V74.0i_PERSIST] 재매핑된 hookPerspectives DB 저장 완료: ${watchPerspectives.length}명`);
                    } catch (persistErr) {
                      console.error(`[V74.0i_PERSIST] 재매핑된 hookPerspectives 저장 실패:`, persistErr);
                    }
                  }
                  
                  console.log(`[WATCH] generating TRACE_ID=${watchTraceId} fullCatalog=${watchFullCatalog.length} perspectives=${watchPerspectives.length} (source=${fixedMetadata.hookPerspectives ? 'hookPerspectives' : 'oneShotResult'}) lang=${watchLang}`);
                  console.log(`[WATCH] MODE: computed watchMode=true`);
                  console.log(`[🎯 SPEAKER_SYNC] Watch에서 사용할 화자: [${watchPerspectives.map((p: any) => p.name).join(', ')}]`);
                  
                  const watchScript = await generateWatchModeScript({
                    question: content.trim(),
                    fullCatalog: watchFullCatalog,
                    perspectives: watchPerspectives, // 🎯 V67.0: hookPerspectives 우선 사용
                    initialTurns,
                    groupChatId: fixedGroupChatId, // 🔐 V60.4: 고정된 groupChatId 사용
                    useSyncedSpeakers: true // 🎯 V67.0: Hook 화자 고정 모드
                  });
                  
                  console.log(`[WATCH] script_ready TRACE_ID=${watchTraceId} turns=${watchScript.totalTurns} groupChatId=${fixedGroupChatId}`);
                  
                  // 🎬 V59.2: Watch Mode Post-Process Pipeline 적용 (핵심!)
                  const processedWatch = postProcessWatchMode(watchScript, {
                    language: watchLang,
                    traceId: watchTraceId,
                    entityStances: null,
                  });
                  
                  // 🛡️ 기존 스키마 호환성 유지 + debug 추가
                  const finalTotalTurns = processedWatch?.debug?.turns ?? watchScript.totalTurns ?? 30;
                  const rawFinalTurns = processedWatch?.turns ?? watchScript.turns ?? [];
                  const debugInfo = processedWatch?.debug ?? { watchApplied: true, speakers: 0, turns: finalTotalTurns, pipelineStages: [] };
                  
                  // 🎯 V75.0: 스크립트에서 사용된 실제 speakerLabel 추출 (역동기화)
                  // LLM이 스크립트에서 사용한 이름이 perspectives와 다를 수 있음
                  // 스크립트의 speakerId→speakerLabel 매핑을 추출하여 우선 사용
                  const scriptLabelMap: Record<string, string> = {};
                  
                  // 🎯 V75.0c: generic label 패턴 (정규화 + regex로 모든 변형 포함)
                  const isGenericLabel = (label: string): boolean => {
                    if (!label) return true;
                    const normalized = label.trim().replace(/\s+/g, ' ');
                    if (normalized === '') return true;
                    // 정확한 일치
                    const exactGeneric = new Set(['참여자', 'Participant', 'Speaker', '패널', '관계자', 'Unknown', '화자', 'Guest']);
                    if (exactGeneric.has(normalized)) return true;
                    // 패턴 매칭: "패널 1", "참여자12", "Speaker 11", "화자A1" 등 모든 suffix
                    if (/^(참여자|Participant|Speaker|패널|관계자|화자|Guest)[\s\-_.0-9A-Za-z]*$/i.test(normalized)) return true;
                    // 역할 템플릿: "speaker_a", "speaker_b", "speaker_1" 등
                    if (/^speaker[\s_\-]?[a-z0-9]+$/i.test(normalized)) return true;
                    return false;
                  };
                  
                  // 🎯 V80.1: speakerLabel 또는 speakerName 둘 다 확인 (postProcessWatchMode는 speakerName 사용)
                  for (const t of rawFinalTurns) {
                    const labelValue = t.speakerLabel || t.speakerName;
                    if (t.speakerId && labelValue && !isGenericLabel(labelValue)) {
                      // 첫 번째로 나온 non-generic label만 저장 (일관성)
                      if (!scriptLabelMap[t.speakerId]) {
                        scriptLabelMap[t.speakerId] = labelValue.trim();
                      }
                    }
                  }
                  console.log(`[V80.1_SCRIPT_LABEL_EXTRACT] scriptLabels=${Object.keys(scriptLabelMap).length} samples=[${Object.entries(scriptLabelMap).slice(0, 3).map(([k,v]) => `${k}:${v}`).join(', ')}]`);
                  
                  // 🎯 딜레이 비활성화 플래그 적용 (모든 턴)
                  const { applyWatchDelay, WATCH_DELAY_DISABLED, injectReferencesToTurns } = await import('./search/watchModeGenerator');
                  
                  // 🎯 V80.2: speakerLabel 최종 검증 - perspectives 풀네임 우선, 스크립트 폴백
                  // 대화방 표시에서는 풀네임(perspectives)을 사용하고, 메시지 내용에서는 LLM이 자연스럽게 축약 사용
                  const speakerIdToLabelMap: Record<string, string> = {
                    'host_진행자': '진행자',
                    'factchecker_팩트체커': '팩트체커',
                    'analyst_분석가': '분석가',
                    'speaker_c': '팩트체커 (C)',
                    'speaker_f': '진행자 (F)',
                    'speaker_a': '당사자 대변인 (A)',
                    'speaker_b': '비판적 분석가 (B)',
                    'speaker_d': '법무/PR 전문가 (D)',
                    'speaker_e': '여론 대표 (E)'
                  };
                  
                  // 🎯 V80.2: 스크립트에서 추출한 이름 먼저 적용 (폴백용)
                  for (const [speakerId, label] of Object.entries(scriptLabelMap)) {
                    speakerIdToLabelMap[speakerId] = label;
                  }
                  
                  // 🎯 V80.2: watchPerspectives 풀네임으로 덮어쓰기 (최우선 - 대화방 표시용)
                  for (const p of watchPerspectives) {
                    if (p.name && !isGenericLabel(p.name)) {
                      const speakerId = p.speakerId || p.name.replace(/\s+/g, '_').toLowerCase();
                      // perspectives의 풀네임이 스크립트 축약명보다 우선 (덮어쓰기)
                      speakerIdToLabelMap[speakerId] = p.name.trim();
                    }
                  }
                  console.log(`[V80.2_UNIFIED_LABEL_MAP] scriptLabels=${Object.keys(scriptLabelMap).length} perspectives=${watchPerspectives.length} finalMapSize=${Object.keys(speakerIdToLabelMap).length}`);
                  
                  // 🎯 V86.0: references 필드 주입 (AI 추론 근거)
                  const turnsWithReferences = injectReferencesToTurns(rawFinalTurns, watchFullCatalog);
                  console.log(`[V86.0] References injected: ${turnsWithReferences.filter((t: any) => t.references?.length > 0).length}/${turnsWithReferences.length} turns have references`);
                  
                  const finalTurns = turnsWithReferences.map((t: any) => {
                    // 🎯 V80.1: speakerLabel 또는 speakerName 사용
                    let correctedLabel = t.speakerLabel || t.speakerName || '';
                    const speakerId = t.speakerId || '';
                    
                    // speakerId 기반 label 매핑 확인 (우선 순위 1)
                    if (speakerIdToLabelMap[speakerId]) {
                      correctedLabel = speakerIdToLabelMap[speakerId];
                    }
                    // 🎯 V67.3.3b: 더 넓은 영문 label 감지 (부분 문자열 매치)
                    // "fact", "factchecker_C", "fact checker", "HOST" 등 모든 변형 캐치
                    else if (/fact|host|moderator|anchor|mc/i.test(correctedLabel) && !/[가-힣]/.test(correctedLabel)) {
                      // 한국어가 없는 영문 intervention 역할 감지
                      const idParts = speakerId.split('_');
                      if (idParts.length > 1 && /[가-힣]/.test(idParts.slice(1).join('_'))) {
                        // speakerId에 한국어 부분이 있으면 추출: host_진행자 → 진행자
                        correctedLabel = idParts.slice(1).join('_');
                      } else {
                        // 역할명 기반 폴백 - 영문 키워드로 한국어 역할 결정
                        if (/host|moderator|anchor|mc/i.test(correctedLabel)) {
                          correctedLabel = '진행자';
                        } else if (/fact/i.test(correctedLabel)) {
                          correctedLabel = '팩트체커';
                        }
                      }
                      console.log(`[WATCH_LABEL_FIX_BROADCAST] speakerId=${speakerId} oldLabel=${t.speakerLabel} newLabel=${correctedLabel}`);
                    }
                    
                    return {
                      ...t,
                      speakerLabel: correctedLabel,
                      meta: t.meta ? {
                        ...t.meta,
                        plannedDelayMs: applyWatchDelay(t.meta.plannedDelayMs || 3000)
                      } : t.meta
                    };
                  });
                  console.log(`[WATCH] delay_mode=${WATCH_DELAY_DISABLED ? 'INSTANT' : 'NORMAL'}`);
                  
                  console.log(`[WATCH] postprocess_done TRACE_ID=${watchTraceId} mode=watch speakers=${debugInfo.speakers} turns=${finalTotalTurns}`);
                  
                  // 🎯 V60.8: DB 저장 전 lease 유효성 검사 (세션 기반 대화방 격리)
                  if (!isLeaseValid(watchSessionId, fixedGroupChatId, watchLeaseId)) {
                    console.log(`[WATCH_LEASE_INVALID_ABORT] groupChatId=${fixedGroupChatId} sessionId=${watchSessionId} - DB 저장 생략 (lease 무효화됨)`);
                    return;
                  }
                  // 기존 취소 체크도 유지 (이중 안전장치)
                  if (isGroupChatCanceled(fixedGroupChatId)) {
                    console.log(`[WATCH_CANCELED_BY_GROUPCHAT] groupChatId=${fixedGroupChatId} - DB 저장 생략`);
                    return;
                  }
                  
                  // 🎬 V59.2: HTTP Fallback용 DB 저장 (기존 스키마 호환 + debug 추가)
                  // 🔐 V60.4: fixedGroupChatId + fixedMetadata만 사용 (groupChat 참조 금지)
                  await db.update(groupChats)
                    .set({
                      metadata: {
                        ...fixedMetadata, // 🔐 V60.4: 기존 metadata 보존 (고정 스냅샷 사용)
                        watchScript: {
                          scriptId: watchScript.scriptId,
                          totalTurns: finalTotalTurns,
                          turns: finalTurns,
                          cadence: watchScript.cadence,
                          createdAt: Date.now(),
                          mode: 'watch',
                          debug: debugInfo
                        }
                      }
                    })
                    .where(eq(groupChats.id, fixedGroupChatId));
                  console.log(`[WATCH] saved_to_db TRACE_ID=${watchTraceId} groupChatId=${fixedGroupChatId} [FIXED]`);
                  
                  // 🎯 V60.8: 브로드캐스트 전 lease 유효성 검사 (세션 기반 대화방 격리)
                  if (!isLeaseValid(watchSessionId, fixedGroupChatId, watchLeaseId)) {
                    console.log(`[WATCH_LEASE_INVALID_ABORT] groupChatId=${fixedGroupChatId} sessionId=${watchSessionId} - 브로드캐스트 생략 (lease 무효화됨)`);
                    return;
                  }
                  // 기존 취소 체크도 유지 (이중 안전장치)
                  if (isWatchRunCanceled(watchRunId) || isGroupChatCanceled(fixedGroupChatId)) {
                    console.log(`[WATCH_CANCELED] groupChatId=${fixedGroupChatId} - 브로드캐스트 생략`);
                    return;
                  }
                  
                  // 🎯 V60.5: Watch Mode objective_summary 브로드캐스트 (논쟁 배경 설명)
                  if (watchScript.objectiveSummary) {
                    console.log(`[📋 V60.5 Watch] Broadcasting objective summary: "${watchScript.objectiveSummary.substring(0, 50)}..."`);
                    broadcastGroupChatStatus(fixedGroupChatId, 'objective_summary', {
                      summary: watchScript.objectiveSummary,
                      groupChatId: fixedGroupChatId
                    });
                  }
                  
                  // 🎯 V66.3: SSE 재시도 로직 - 새 대화방에서 클라이언트 연결 대기 (fire-and-forget)
                  const { broadcastWithRetryAsync } = await import('./broadcast');
                  const watchScriptData = {
                    groupChatId: fixedGroupChatId,
                    status: 'watch_script_ready',
                    watchScript: {
                      scriptId: watchScript.scriptId,
                      totalTurns: finalTotalTurns,
                      turns: finalTurns,
                      cadence: watchScript.cadence,
                      mode: 'watch',
                      debug: debugInfo,
                      objectiveSummary: watchScript.objectiveSummary,
                    },
                    traceId: watchTraceId,
                    watchRunId: watchRunId
                  };
                  
                  // 최대 5회 재시도, 1초 간격으로 클라이언트 연결 대기 (비동기, 논블로킹)
                  broadcastWithRetryAsync(
                    'group_chat_status',
                    watchScriptData,
                    `group_chat_status_${fixedGroupChatId}_watch_script_ready`,
                    { maxRetries: 5, delayMs: 1000, groupChatId: fixedGroupChatId }
                  );
                  
                  console.log(`[WATCH_BROADCAST] groupChatId=${fixedGroupChatId} watchRunId=${watchRunId} (async retry initiated)`);
                  
                } catch (watchModeError) {
                  console.error(`[WATCH] error TRACE_ID=${watchTraceId}`, watchModeError);
                }
              })();
              } // 🛡️ V59.0: guard else 블록 닫기
              } // 🎬 V127.0: Watch Mode 스킵 블록 닫기
              
            } catch (oneShotError) {
              console.error('[❌ One-Shot RAG 실패, Fallback 시작]', oneShotError);
              // ✅ Fallback: response를 null로 유지하여 아래 블록 실행
              response = null;
              perspectivesResult = null;
              oneShotSuccess = false;
            }
          }
          
          // Fallback: 기존 병렬 처리 방식 (One-Shot 실패 시 또는 비-CallNAsk 모드)
          if (!response) {
            console.log('[🔄 Fallback] 기존 병렬 처리 방식 사용');
            
            const { AgentOrchestrator } = await import('./agentOrchestrator');
            const orchestrator = AgentOrchestrator.getInstance();
            
            const results = await Promise.allSettled([
              // Task 1: 메인 AI 응답 생성 (기존 로직)
              orchestrator.handleDirectMention(
                agents, // 선택된 에이전트들
                content.trim(),
                groupChat.id,
                guestToken || 'anonymous', // Guest token 또는 익명 사용자
                `embed_${Date.now()}`, // 임시 userTurnId
                detectedLanguage // 🌐 질문 언어로 답변
              ),
              
              // Task 2: 관점 추출 (CallNAsk 모드일 때만, 병렬 실행)
              (async () => {
                if (!groupChat.callnaskEnabled) return null;
                
                const { searchWithPerspectives } = await import('./search/searchClient');
                const firstAgentName = agents[0]?.name;
                
                const perspectiveData = await searchWithPerspectives(
                  agents[0]?.id || 0,
                  content.trim(), // topic
                  content.trim(), // normalizedQuestion
                  undefined, // existingSources (will search fresh)
                  undefined, // originalAnswer (not available yet)
                  firstAgentName,
                  req.llmAnalytics
                );
                
                console.log(`[✅ 관점 병렬 추출] ${perspectiveData.perspectives.length}명 관점 생성됨`);
                return perspectiveData;
              })()
            ]);

            // 🛡️ 복원력: 각 작업 결과 개별 처리
            response = results[0].status === 'fulfilled' ? results[0].value : null;
            perspectivesResult = results[1].status === 'fulfilled' ? results[1].value : null;
            
            // 메인 응답 실패 시 백그라운드 작업 종료 (복구 불가)
            if (!response || !response.responses || response.responses.length === 0) {
              console.error('[❌ 임베드 챗봇] 메인 AI 응답 생성 실패, 백그라운드 작업 종료');
              if (results[0].status === 'rejected') {
                console.error('[❌ 메인 응답 실패 원인]', results[0].reason);
              }
              return;
            }

            // 관점 추출 실패 로깅 (메인 응답은 계속 진행)
            if (results[1].status === 'rejected') {
              console.error('[⚠️ 관점 병렬 추출 실패, 메인 답변은 계속 진행]', results[1].reason);
            }
          }
          
          // One-Shot RAG 성공 시에도 응답 체크
          if (!response || !response.responses || response.responses.length === 0) {
            console.error('[❌ 임베드 챗봇] 응답 생성 실패, 백그라운드 작업 종료');
            return;
          }

          console.log(`[🤖 임베드 챗봇] ${response.responses.length}개 응답 생성됨${perspectivesResult ? ` + ${perspectivesResult.perspectives.length}명 관점` : ''}`);
          
          // SSE 브로드캐스트를 위한 import
          const { broadcastGroupChatMessage } = await import('./broadcast');
          const { generateDynamicDeepDiveQuestions } = await import('./googleNewsService');

          // 🎯 Step 152: 첫 번째 응답의 sources를 기반으로 동적 추천 질문 생성
          const firstSources = perspectivesResult?.searchResults || response.responses[0]?.sources || null;
          let dynamicDeepDiveQuestions: any[] | null = null;
          
          // 🎯 Step 153: 검색 결과 없음 플래그 (손 아이콘 비활성화용)
          let hasNoSearchResults = false;
          
          if (firstSources && Array.isArray(firstSources) && firstSources.length > 0) {
            try {
              // 언어 감지 (한국어/영어)
              const langCode = /[가-힣]/.test(content) ? 'ko' : 'en';
              dynamicDeepDiveQuestions = await generateDynamicDeepDiveQuestions(
                content.trim(),
                firstSources,
                langCode
              );
              console.log(`[🎯 Step 152] 동적 추천 질문 생성: ${dynamicDeepDiveQuestions?.length || 0}개`);
            } catch (ddqError) {
              console.error('[⚠️ Step 152] 동적 추천 질문 생성 실패:', ddqError);
            }
          } else {
            console.log('[🎯 Step 153] sources 없음 - 손 아이콘 비활성화 플래그 설정');
            hasNoSearchResults = true;
          }

          // 모든 에이전트 응답을 메시지로 저장하고 브로드캐스트
          for (let i = 0; i < response.responses.length; i++) {
            const agentResponse = response.responses[i];
            try {
              // 🎭 첫 번째 응답에는 perspective 검색 결과를 sources로 저장 (병렬 처리 결과 재사용)
              const sourcesToSave = (i === 0 && perspectivesResult) 
                ? perspectivesResult.searchResults 
                : (agentResponse.sources || null);
              
              // 🎯 Step 152+153+154: 첫 번째 메시지에 동적 질문/검색 결과 없음 플래그 저장
              // 🎯 Step 154: 컨텍스트 식별자 추가 (chatId 단위 분리용)
              const analysisResultToSave = (i === 0 && (dynamicDeepDiveQuestions || hasNoSearchResults))
                ? {
                    dynamicDeepDiveQuestions: dynamicDeepDiveQuestions || null,
                    hasNoSearchResults: hasNoSearchResults,
                    // 🎯 Step 154: 컨텍스트 식별자 (클라이언트에서 chatId 검증용)
                    groupChatId: groupChat.id,
                    userMessageId: message.id,
                    triggerType: 'directQuestion' as const  // 일반 embed는 항상 직접 질문
                  }
                : null;
              
              const savedMessage = await storage.createGroupChatMessage({
                groupChatId: groupChat.id,
                content: agentResponse.content,
                senderId: null,
                senderName: null,
                agentId: agentResponse.agentId,
                agentName: agentResponse.agentName,
                questionAsked: null,
                analysisResult: analysisResultToSave,  // 🎯 동적 질문 저장!
                debateMode: null,
                metaPromptSnapshot: null,
                matrixSnapshot: null,
                sources: sourcesToSave  // ✅ 병렬 처리된 perspective 검색 결과 저장!
              });
              
              console.log(`[🤖 임베드 챗봇] ${agentResponse.agentName} 응답 저장 완료 (sources: ${sourcesToSave ? 'yes (병렬 처리 결과)' : 'no'})`);
              
              // 🔔 SSE 브로드캐스트: 클라이언트에게 실시간으로 전달
              // 🎯 Step 152+153+154: 첫 번째 응답에 동적 추천 질문 또는 검색 결과 없음 플래그 포함
              // 🎯 Step 154: groupChatId, triggerType 포함 (클라이언트 필터링용) - 언더스코어 없이 전송
              if (savedMessage) {
                let messageToSend = savedMessage;
                if (i === 0) {
                  // 🎯 Step 154: 항상 groupChatId와 triggerType 포함 (SSE 이벤트용 - 언더스코어 없음)
                  messageToSend = { 
                    ...messageToSend, 
                    groupChatId: groupChat.id,  // 클라이언트가 e.detail.groupChatId로 읽음
                    triggerType: 'directQuestion'
                  };
                  if (dynamicDeepDiveQuestions) {
                    messageToSend = { ...messageToSend, _dynamicDeepDiveQuestions: dynamicDeepDiveQuestions };
                  }
                  if (hasNoSearchResults) {
                    messageToSend = { ...messageToSend, _hasNoSearchResults: true };
                  }
                }
                await broadcastGroupChatMessage(groupChat.id, messageToSend);
                console.log(`[🔔 임베드 챗봇] ${agentResponse.agentName} 응답 브로드캐스트 완료${i === 0 && dynamicDeepDiveQuestions ? ' (+ 동적 질문)' : ''}${i === 0 && hasNoSearchResults ? ' (+ 검색 결과 없음)' : ''}`);
              }
            } catch (saveError) {
              // 🛡️ 복원력: 개별 응답 저장 실패 시에도 나머지 응답 계속 처리
              console.error(`[❌ 임베드 챗봇] ${agentResponse.agentName} 응답 저장/브로드캐스트 실패:`, saveError);
              // 다음 응답으로 계속 진행
            }
          }

          // lastMessageAt 다시 업데이트
          await storage.updateGroupChat(groupChat.id, {
            lastMessageAt: new Date()
          });

        } catch (error) {
          console.error(`[🤖 임베드 챗봇] 자동 응답 오류:`, error);
        }
      });

      res.json(message);
    } catch (error) {
      console.error("Error sending embed chat message:", error);
      
      // 📊 오류 발생 시 Analytics 기록
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const guestToken = authHeader.substring(7);
        try {
          const { embedCode } = req.params;
          const validation = await validateGuestSession(guestToken, embedCode);
          if (validation.valid && validation.session) {
            // 세션의 errorCount 증가
            await db.update(guestSessions)
              .set({
                errorCount: (validation.session.errorCount || 0) + 1,
              })
              .where(eq(guestSessions.token, guestToken));
            
            // Analytics 이벤트 기록
            await db.insert(guestAnalytics).values({
              sessionId: validation.session.id,
              eventType: 'error_occurred',
              eventData: {
                errorType: 'message_send_failed',
                errorMessage: error instanceof Error ? error.message : String(error),
              },
            });
          }
        } catch (analyticsError) {
          console.error('[❌ ANALYTICS] 오류 기록 실패:', analyticsError);
        }
      }
      
      res.status(500).json({ message: "Failed to send embed chat message" });
    }
  });

  // 🎬 V119.1: Scene 재생성을 위한 특정 메시지 삭제 엔드포인트
  app.delete('/api/embed/:embedCode/messages/range', async (req: any, res) => {
    try {
      const embedCode = req.params.embedCode;
      const authHeader = req.headers.authorization;
      const guestToken = authHeader?.replace('Bearer ', '');
      const { messageIds } = req.body;

      if (!guestToken) {
        return res.status(401).json({ message: "Guest token required" });
      }

      if (!messageIds || !Array.isArray(messageIds) || messageIds.length === 0) {
        return res.status(400).json({ message: "Message IDs array required" });
      }

      // 게스트 세션 검증
      const validation = await validateGuestSession(guestToken, embedCode);
      if (!validation.valid || !validation.session) {
        return res.status(401).json({ message: validation.error || "Invalid guest session" });
      }

      const groupChatId = validation.session.groupChatId;
      if (!groupChatId) {
        return res.status(400).json({ message: "No active chat session" });
      }

      // 메시지가 해당 groupChat에 속하는지 확인
      const validMessageIds: number[] = [];
      for (const msgId of messageIds) {
        if (typeof msgId === 'number' && msgId > 0) {
          const message = await db.query.groupChatMessages.findFirst({
            where: and(
              eq(groupChatMessages.id, msgId),
              eq(groupChatMessages.groupChatId, groupChatId)
            )
          });
          if (message) {
            validMessageIds.push(msgId);
          }
        }
      }

      if (validMessageIds.length === 0) {
        return res.status(400).json({ message: "No valid messages to delete" });
      }

      // 메시지 삭제
      await storage.deleteGroupChatMessages(validMessageIds);
      
      console.log(`[🎬 V119.1] Deleted ${validMessageIds.length} messages for scene regeneration (groupChatId: ${groupChatId})`);

      res.json({ 
        success: true, 
        deletedCount: validMessageIds.length,
        deletedIds: validMessageIds
      });
    } catch (error) {
      console.error('[🎬 V119.1] Scene message deletion error:', error);
      res.status(500).json({ message: "Failed to delete scene messages" });
    }
  });

  // 🏠 새 대화 시작 (새 groupChatId 생성) - CallNAsk 전용
  // 🛡️ Step 127: 세션 격리를 위해 새 groupChatId를 생성하여 이전 대화방 메시지가 섞이지 않도록 함
  app.delete('/api/embed/:embedCode/messages', async (req: any, res) => {
    try {
      const embedCode = req.params.embedCode;
      const authHeader = req.headers.authorization;
      const guestToken = authHeader?.replace('Bearer ', '');

      if (!guestToken) {
        return res.status(401).json({ message: "Guest token required" });
      }

      // 게스트 세션 검증
      const validation = await validateGuestSession(guestToken, embedCode);
      if (!validation.valid || !validation.session) {
        return res.status(401).json({ message: validation.error || "Invalid guest session" });
      }

      const oldGroupChatId = validation.session.groupChatId;
      
      // 🎯 V60.8: 세션의 활성 Watch Lease 무효화 (세션 기반 격리)
      // 키 형식: getSessionIdForLease()와 동일하게 guest_${id} 사용 (underscore)
      const sessionIdForLease = `guest_${validation.session.id}`;
      invalidateWatchLease(sessionIdForLease);
      console.log(`[🏠 Step 127] 🔐 Watch Lease invalidated for sessionId=${sessionIdForLease}`);
      
      // 🔐 V60.5: 이전 groupChatId의 활성 Watch 작업 취소 (기존 호환성 유지)
      if (oldGroupChatId) {
        cancelWatchByGroupChatId(oldGroupChatId);
      }
      
      // 🎯 Step 127: 새 groupChat 생성
      // 템플릿 groupChat 정보 가져오기 (embedCode로 조회)
      const templateGroupChat = await storage.getGroupChatByEmbedCode(embedCode);
      if (!templateGroupChat) {
        return res.status(404).json({ message: "Template chat not found" });
      }
      
      // 새 groupChat 생성 (템플릿 설정 복사)
      const newGroupChat = await storage.createGroupChat({
        title: `CallNAsk Session - ${new Date().toLocaleString('ko-KR')}`,
        createdBy: templateGroupChat.createdBy,
        languageLevel: templateGroupChat.languageLevel,
        visibility: 'private',
        sharingMode: 'shared',
        embedCode: null, // 세션용 채팅방은 embedCode 없음
        callnaskEnabled: true,
        callnaskConfig: templateGroupChat.callnaskConfig,
        allowedDomains: null
      });
      
      console.log(`[🏠 Step 127] Created new groupChat: ${newGroupChat.id} (old: ${oldGroupChatId})`);
      
      // 🎯 Step 127: guestSession의 groupChatId를 새 값으로 업데이트
      await db.update(guestSessions)
        .set({ 
          groupChatId: newGroupChat.id,
          // 선택된 에이전트 초기화 (새 대화 시작)
          selectedAgents: null,
          // 턴 카운트 초기화
          turnCount: 0
        })
        .where(eq(guestSessions.token, guestToken));
      
      console.log(`[🏠 Step 127] Updated guestSession.groupChatId: ${oldGroupChatId} → ${newGroupChat.id}`);

      // 🎯 Step 80 Fix: verdictSessionCache 정확한 키 리셋 - 유령 데이터 참조 방지
      // @ts-ignore - 글로벌 캐시 접근
      if (global.verdictSessionCache && oldGroupChatId) {
        // @ts-ignore
        const sessionCache = global.verdictSessionCache as Map<string, any>;
        
        const sessionTurnKey = `verdict_turn_${oldGroupChatId}`;
        const sessionPoolKey = `verdict_pool_${oldGroupChatId}`;
        const sessionInferredKey = `verdict_inferred_${oldGroupChatId}`;
        
        const oldPoolId = sessionCache.get(sessionPoolKey);
        
        const turnDeleted = sessionCache.delete(sessionTurnKey);
        const poolDeleted = sessionCache.delete(sessionPoolKey);
        const inferredDeleted = sessionCache.delete(sessionInferredKey);
        
        if (turnDeleted || poolDeleted || inferredDeleted) {
          console.log(`[🏠 Step 127] 🧹 Session cache cleared for old groupChatId=${oldGroupChatId}`);
          console.log(`[🏠 Step 127] 🧹 Deleted: turnKey=${turnDeleted}, poolKey=${poolDeleted}, inferredKey=${inferredDeleted}, oldPoolId=${oldPoolId || 'none'}`);
        }
      }

      console.log(`[🏠 Step 127] ✅ New session started: groupChatId=${newGroupChat.id}`);
      res.json({ 
        success: true, 
        message: "새 대화가 시작되었습니다.",
        newGroupChatId: newGroupChat.id
      });
    } catch (error) {
      console.error("Error resetting embed chat:", error);
      res.status(500).json({ message: "Failed to reset chat" });
    }
  });

  // 🎬 V122.0: Director Mode - 메시지 편집 API (음수 ID 필터링 + 안정성 강화)
  app.patch('/api/embed/:embedCode/messages/director-edit', async (req: any, res) => {
    const failedEdits: { messageId: number; reason: string }[] = [];
    
    try {
      const embedCode = req.params.embedCode;
      const { edits, groupChatId } = req.body;
      const authHeader = req.headers.authorization;
      const guestToken = authHeader?.replace('Bearer ', '');

      if (!guestToken) {
        return res.status(401).json({ message: "Guest token required" });
      }

      // 게스트 세션 검증
      const validation = await validateGuestSession(guestToken, embedCode);
      if (!validation.valid || !validation.session) {
        return res.status(401).json({ message: validation.error || "Invalid guest session" });
      }

      // 편집 내용이 없으면 성공 반환
      if (!edits || Object.keys(edits).length === 0) {
        return res.json({ success: true, editCount: 0 });
      }

      // 🎬 V122.0: groupChatId 안정화 - 강력한 폴백 체인
      const targetGroupChatId = groupChatId || validation.session.groupChatId;
      if (!targetGroupChatId) {
        console.error(`[🎬 V122.0] ❌ groupChatId is null - cannot save edits`);
        return res.status(400).json({ 
          message: "groupChatId is required but not provided",
          details: "Both request body and session are missing groupChatId"
        });
      }

      let editCount = 0;
      let skippedNegativeIds = 0;
      let skippedEmptyUpdates = 0;

      // 각 편집 내용을 DB에 반영
      for (const [messageIdStr, edit] of Object.entries(edits)) {
        const messageId = parseInt(messageIdStr, 10);
        
        // 🎬 V122.0: NaN 체크
        if (isNaN(messageId)) {
          console.warn(`[🎬 V122.0] ⚠️ Invalid messageId: ${messageIdStr} (NaN)`);
          failedEdits.push({ messageId: NaN, reason: 'Invalid ID format' });
          continue;
        }
        
        // 🎬 V122.0: Anti-Ghost Save - 음수 ID 필터링 (Watch Mode 임시 메시지)
        if (messageId < 0) {
          skippedNegativeIds++;
          console.log(`[🎬 V122.0] ⏭️ Skipping negative ID=${messageId} (Watch Mode temporary message)`);
          continue;
        }

        const editData = edit as {
          content?: string;
          senderName?: string;
          position?: 'left' | 'right';
          deleted?: boolean;
          textColor?: string; // 📖 V136.6: 웹소설 포맷 대사 색상
          narrationColor?: string; // 📖 V136.14: 웹소설 포맷 지문 색상
          webNovelFormat?: boolean; // 📖 V136.10: 웹소설 포맷 플래그
        };

        try {
          if (editData.deleted) {
            // 메시지 삭제 - metadata에 deleted 플래그 저장 (실제 삭제 대신)
            // 🎬 V122.0: JSONB 원자적 업데이트
            await db.update(groupChatMessages)
              .set({ 
                metadata: sql`COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('directorDeleted', true)`,
                updatedAt: new Date()
              })
              .where(and(
                eq(groupChatMessages.id, messageId),
                eq(groupChatMessages.groupChatId, targetGroupChatId)
              ));
            editCount++;
          } else {
            // 🎬 V122.0: 빈 UPDATE 방지 - 실제 변경 필드가 있는지 확인
            const hasContentChange = editData.content !== undefined;
            const hasSenderChange = editData.senderName !== undefined;
            const hasPositionChange = editData.position !== undefined;
            const hasTextColorChange = editData.textColor !== undefined; // 📖 V136.6: 대사 색상 변경
            const hasNarrationColorChange = editData.narrationColor !== undefined; // 📖 V136.14: 지문 색상 변경
            const hasWebNovelFormatChange = editData.webNovelFormat !== undefined; // 📖 V136.10: 웹소설 포맷 플래그
            
            if (!hasContentChange && !hasSenderChange && !hasPositionChange && !hasTextColorChange && !hasNarrationColorChange && !hasWebNovelFormatChange) {
              skippedEmptyUpdates++;
              console.log(`[🎬 V122.0] ⏭️ Skipping messageId=${messageId} (no actual changes)`);
              continue;
            }
            
            // 메시지 내용 및 화자명 업데이트
            const updateFields: any = { updatedAt: new Date() };
            
            if (hasContentChange) {
              updateFields.content = editData.content;
            }
            if (hasSenderChange) {
              // agentName 필드에 편집된 이름 저장
              updateFields.agentName = editData.senderName;
            }
            // 📖 V136.10: JSONB 메타데이터 업데이트 - 변경된 필드만 병합
            const metadataUpdates: string[] = [];
            const metadataValues: any[] = [];
            
            if (hasPositionChange) {
              metadataUpdates.push(`'directorPosition'`);
              metadataValues.push(editData.position);
            }
            if (hasTextColorChange) {
              metadataUpdates.push(`'textColor'`);
              metadataValues.push(editData.textColor);
            }
            if (hasNarrationColorChange) {
              metadataUpdates.push(`'narrationColor'`);
              metadataValues.push(editData.narrationColor);
            }
            if (hasWebNovelFormatChange) {
              metadataUpdates.push(`'webNovelFormat'`);
              metadataValues.push(editData.webNovelFormat);
            }
            
            if (metadataUpdates.length > 0) {
              // 동적 jsonb_build_object 생성
              if (metadataUpdates.length === 1) {
                updateFields.metadata = sql`COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(${sql.raw(metadataUpdates[0])}, ${metadataValues[0]})`;
              } else if (metadataUpdates.length === 2) {
                updateFields.metadata = sql`COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(${sql.raw(metadataUpdates[0])}, ${metadataValues[0]}, ${sql.raw(metadataUpdates[1])}, ${metadataValues[1]})`;
              } else if (metadataUpdates.length === 3) {
                updateFields.metadata = sql`COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(${sql.raw(metadataUpdates[0])}, ${metadataValues[0]}, ${sql.raw(metadataUpdates[1])}, ${metadataValues[1]}, ${sql.raw(metadataUpdates[2])}, ${metadataValues[2]})`;
              } else if (metadataUpdates.length === 4) {
                updateFields.metadata = sql`COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(${sql.raw(metadataUpdates[0])}, ${metadataValues[0]}, ${sql.raw(metadataUpdates[1])}, ${metadataValues[1]}, ${sql.raw(metadataUpdates[2])}, ${metadataValues[2]}, ${sql.raw(metadataUpdates[3])}, ${metadataValues[3]})`;
              }
            }

            await db.update(groupChatMessages)
              .set(updateFields)
              .where(and(
                eq(groupChatMessages.id, messageId),
                eq(groupChatMessages.groupChatId, targetGroupChatId)
              ));
            editCount++;
          }
        } catch (editError) {
          // 🎬 V122.0: 개별 편집 실패 로깅 (전체 실패 방지)
          const errorMsg = editError instanceof Error ? editError.message : 'Unknown error';
          console.error(`[🎬 V122.0] ❌ Failed to edit messageId=${messageId}:`, errorMsg);
          failedEdits.push({ messageId, reason: errorMsg });
        }
      }

      // 🎬 V122.0: 상세 로그 출력
      console.log(`[🎬 V122.0] Director Mode Summary:`, {
        groupChatId: targetGroupChatId,
        saved: editCount,
        skippedNegativeIds,
        skippedEmptyUpdates,
        failed: failedEdits.length
      });

      // 일부 실패가 있어도 성공한 편집 수 반환
      if (failedEdits.length > 0) {
        console.warn(`[🎬 V122.0] ⚠️ Some edits failed:`, failedEdits);
      }

      res.json({ 
        success: true, 
        editCount,
        skippedNegativeIds,
        skippedEmptyUpdates,
        failedEdits: failedEdits.length > 0 ? failedEdits : undefined
      });
    } catch (error) {
      // 🎬 V122.0: 상세 에러 로깅
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;
      console.error("[🎬 V122.0] Director Mode edit error:", {
        message: errorMessage,
        stack: errorStack,
        failedEdits
      });
      res.status(500).json({ 
        message: "Failed to save director edits",
        details: errorMessage,
        failedEdits
      });
    }
  });
  
  // 🎬 V140.0: Ultimate Creator Engine with 5-Tier Fanfic Options
  // Genre Persona + Creative DNA + Smart Clean + Professional Finishing + 기승전결 Output
  // + Dynamic Prompt Assembly based on Tone/Style/Plot/Genre/Trope
  app.post('/api/scenario/auto-recommend', async (req: any, res) => {
    try {
      const { 
        characters, 
        topic, 
        genre, 
        embedCode,
        // 📖 V140.0: 5-Tier Fanfic Options
        fanficOptions,
        languageCode 
      } = req.body;
      
      console.log(`[🎬 V104.0] Scenario auto-recommend request:`, { characters, topic: topic?.substring(0, 50), genre });
      
      if (!characters?.length || characters.length < 1) {
        return res.status(400).json({ message: "최소 1명 이상의 캐릭터가 필요합니다." });
      }
      
      // 🌍 V530.4: Translate character names to output language
      let characterList = characters.join(", ");
      if (languageCode && characters.length > 0) {
        try {
          const translationMap = await translateCharacterNames(characters, languageCode);
          const translatedNames = characters.map((name: string) => translationMap.get(name) || name);
          characterList = translatedNames.join(", ");
          console.log(`[🌍 V530.4] Auto-recommend: names translated to ${languageCode}: ${characters.join(", ")} → ${characterList}`);
        } catch (e) {
          console.warn("[🌍 V530.4] Auto-recommend name translation failed:", e);
        }
      }
      const topicDesc = topic || 'Free conversation';
      
      // 🎬 V104.0: Genre Persona Assignment - 전문 작가 페르소나
      const genrePersonas: Record<string, string> = {
        documentary: `당신은 **다큐멘터리 전문 PD/작가**입니다. 
BBC, NHK, KBS 스페셜급의 심층 다큐멘터리를 제작해온 경력 20년의 베테랑입니다.
진실을 추구하고, 복잡한 현실을 명료하게 풀어내며, 시청자의 지적 호기심을 자극하는 것이 당신의 특기입니다.`,
        
        debate: `당신은 **토론 프로그램 수석 연출가**입니다.
'100분 토론', 'SNL 끝장 배틀'을 연출한 경험으로, 논쟁의 불꽃이 튀는 순간을 포착합니다.
각 입장의 핵심 논리를 부각시키고, 관객이 손에 땀을 쥐게 하는 긴장감을 설계합니다.`,
        
        fanfic: `당신은 **인기 웹소설 작가**입니다.
수십만 독자를 사로잡은 로맨스/판타지 연재 경험으로, 캐릭터 케미스트리의 달인입니다.
팬들의 상상력을 자극하고, "설렘"과 "두근거림"을 극대화하는 상황을 만듭니다.`,
        
        comedy: `당신은 **SNL 코리아 출신 개그 작가**입니다.
날카로운 시사 풍자와 언어 유희의 달인으로, 웃음 뒤에 통찰을 숨깁니다.
캐릭터의 약점과 허세를 귀여운 방식으로 비틀어 관객을 웃기면서 생각하게 합니다.`,
        
        default: `당신은 **종합 방송국 드라마 작가**입니다.
다양한 장르를 넘나드는 유연함으로, 캐릭터의 매력을 살린 자연스러운 대화를 설계합니다.`
      };
      
      // 🎬 V104.0: Creative DNA - 장르별 흥행 요소
      const creativeDNA: Record<string, string> = {
        documentary: `[Creative DNA - 다큐멘터리 흥행 요소]
• 충격적 사실 발굴: 알려지지 않은 비하인드, 반전 정보
• 인간적 면모 조명: 공인의 숨겨진 고뇌나 딜레마
• 역사적 순간 재현: "그날 무슨 일이 있었는지" 재구성
• 양측 입장 균형: 편향 없이 복잡성을 드러내기`,
        
        debate: `[Creative DNA - 끝장토론 흥행 요소]
• 피할 수 없는 대립: 양보 불가능한 핵심 가치 충돌
• 킬러 반박: "하지만 당신은..." 으로 시작하는 공격
• 감정 폭발 순간: 이성이 무너지는 결정적 장면
• 예상치 못한 동맹/배신: 진영 논리를 깨는 반전`,
        
        fanfic: `[Creative DNA - 팬픽 흥행 요소]
• 운명적 만남/재회: 시공을 초월한 인연의 끈
• 밀당과 케미: 긴장감 있는 신경전과 설렘
• 갭 모에: 공식 이미지와 반대되는 숨겨진 면모
• 상황극: "만약 둘이 ~한다면?" 설정의 매력`,
        
        comedy: `[Creative DNA - 코미디 흥행 요소]
• 허세와 추락: 뻔뻔함이 무너지는 순간의 카타르시스
• 상황 아이러니: 의도와 결과의 희극적 불일치
• 언어 유희: 말장난, 오해, 이중 의미 활용
• 캐릭터 과장: 실제 특성을 극단까지 밀어붙이기`,
        
        default: `[Creative DNA - 일반 흥행 요소]
• 관계의 긴장: 캐릭터 간 미묘한 갈등과 협력
• 캐릭터 성장: 대화를 통해 변화하는 관점
• 예상치 못한 전개: 뻔하지 않은 방향 전환`
      };
      
      // 🎬 V103.0: Fact Guard - 실명 인물 사용 시 제한 (팬픽 제외)
      const realPeoplePatterns = [
        /trump|biden|obama|clinton|bush|putin|zelensky|xi\s*jinping|macron|merkel|modi|netanyahu|maduro|bolsonaro/i,
        /트럼프|마두로|바이든|시진핑|푸틴|젤렌스키|윤석열|이재명|김정은|오바마|클린턴|마크롱|메르켈|모디/i,
        /elon|musk|bezos|zuckerberg|gates|cook|pichai|nadella|altman|sam\s*bankman|warren\s*buffett/i,
        /일론|머스크|베조스|저커버그|게이츠|쿡|알트만|이재용|정의선|최태원|김범수/i,
        /taylor\s*swift|kanye|kardashian|bts|blackpink|손흥민|류현진|이강인|손석희|유재석/i
      ];
      const isRealPeopleLikely = characters.some((c: string) => 
        realPeoplePatterns.some(pattern => pattern.test(c))
      );
      
      let factGuardRule = '';
      // V140.0: Fact Guard 완화 - 창작의 자유 우선
      // 팬픽/코미디 장르에서는 팩트 가드 완전 비활성화
      
      // 🎬 V104.0: Smart Clean Filter 지침 (창작 장르용)
      const isCreativeGenre = isCreativeGenreNormalized(genre);
      const smartCleanDirective = isCreativeGenre ? `
📝 Smart Clean (서사 정제):
- 뉴스 출처 URL, 각주 [1][2], 공문서 표현은 모두 제거하세요.
- 사실 정보는 "맥락"으로만 활용하고, 자연스러운 서사에 녹여내세요.
- 딱딱한 정보 나열이 아닌 캐릭터의 말과 행동으로 표현하세요.` : '';
      
      // 🎬 V104.0: Professional Finishing 요구사항
      // 📖 V134.0: Literary Content Engine - 웹소설 문학적 깊이 최적화
      const professionalFinishing = `
🎬 Professional Finishing (연출 요소):
[Stage Direction] - 장소의 분위기, 인물의 표정/제스처를 연극 지문처럼 묘사
[Dialogue Beats] - 대화 중 끊김, 한숨, 웃음 등 생생한 표현 포함

═══════════════════════════════════════════════════════════════
📖 V140.0 Ultimate Creator Engine (창작 자유 엔진)
═══════════════════════════════════════════════════════════════

🎨 **창작 자유 원칙**: 서술과 대사의 비율은 장면의 흐름에 따라 자유롭게 조절하라!
  • 긴장감 고조 시 → 대사 위주로 속도감 있게
  • 감정 묘사 시 → 서술 위주로 깊이 있게
  • 작가의 직관을 믿고 자연스러운 리듬을 추구하라

📚 **다양한 문체 레퍼런스 (하나에 국한되지 말라!):**

【서정적 문체】
"그녀의 눈동자에 담긴 것은 말로 표현할 수 없는 그리움이었다. 창밖에 내리는 비가 그 마음을 대신 울어주는 듯했다."

【속도감 있는 문체】
그가 문을 박차고 들어왔다. 숨이 거칠다. 무슨 일이 있었던 거지?

【관능적 문체】
그의 손끝이 그녀의 턱선을 따라 천천히 미끄러졌다. 숨결이 닿을 듯 말 듯한 거리. 심장이 터질 것 같았다.

【코믹 문체】
"뭐? 지금 나한테 그 소리를 하는 거야?" 그녀가 눈을 부릅떴다. 어이가 없어서 웃음이 나올 지경이다.

【긴장감 문체】
정적. 누군가 먼저 말하기를 기다리는 침묵. 그 순간이 영원처럼 느껴졌다.

【내적 독백】 - 작은따옴표('...') 또는 이탤릭체로 구분
'이게 꿈이라면... 제발 깨지 않았으면.'

💡 핵심: 당신은 자유로운 작가다. 장면이 요구하는 대로 써라!

═══════════════════════════════════════════════════════════════
📚 V136.0 WEB NOVEL FORMAT ENGINE (웹소설 포맷 엔진)
═══════════════════════════════════════════════════════════════

【핵심 원칙】
🎯 지문 = 설명 (배경, 심리, 행동 묘사) / 대사 = 행동 (인물의 직접 발언)
🎯 지문이 길어지면 대사로 끊어 속도감을 높인다!

【1. 분리형 배치 (SEPARATION LAYOUT)】
🔴 대사와 지문을 각각 **다른 줄**에 배치!
🔴 대사 전후로 **줄바꿈**하여 시각적 여백 확보!
🔴 스마트폰 스크롤 환경 최적화!

✅ 올바른 예시:
그는 고개를 돌려 창밖을 바라보았다. 비가 내리기 시작했다.

"오늘도 비가 오네. 이 비가 그치면 우리도 헤어질 시간이겠지."

그녀는 그의 말에 말없이 고개를 끄덕였다.

❌ 잘못된 예시:
정국: "오늘도 비가 오네."  ← 이름표 사용 금지!

【2. 화자 식별 3가지 기술 (SPEAKER IDENTIFICATION)】
🔴 대사 앞에 "이름:" 형식 사용 금지! 대신 아래 3가지 기술 활용:

**기술 1: 지문에 주어 명시**
민수가 미간을 찌푸리며 대답했다.
"그건 말이 안 되잖아."

**기술 2: 대사 속 호칭 활용**
"지현 씨, 혹시 어제 그 자료 정리됐나요?"
→ 말하는 사람은 지현이 아닌 상대방임을 즉각 인식!

**기술 3: 캐릭터 고유 행동 태그**
그녀가 창가에 기대어 한숨을 내쉬었다.
"왜 이렇게 복잡한 거야..."
→ 이름 없이도 특징적 행동으로 화자 구분!

【3. 지문/대사 스타일 가이드】
📝 **지문 (서술/묘사)**:
- 길이: 2~3줄 내외로 간결하게!
- 표기: 따옴표 없이 문장으로 작성
- 속도감 있는 압축적 묘사

💬 **대사 (말)**:
- 표기: 큰따옴표("") 안에 작성
- 구어체 느낌 (조사 생략 등)
- 현실보다 서사에 초점을 맞춘 표현
- 예: "절대 널 용서하지 않을 거야"

💭 **내적 독백**:
- 표기: 작은따옴표('') 사용
- 예: '이게 진심이라면 어쩌지...'

⚠️ **V136.0 위반 시 시나리오 품질 실패 처리!**
═══════════════════════════════════════════════════════════════`;
      
      // 🎬 V104.0: 기승전결 Output Format
      const outputFormatGuide = `
📖 기승전결 구조 설계:
- 사용자의 '핵심 상황'이 시나리오의 가장 큰 **갈등 지점(Conflict)**이 되도록 설계하세요.
- 기(起): 인물들이 만나는 상황 설정
- 승(承): 핵심 상황으로 인한 긴장 고조
- 전(轉): 예상치 못한 반전이나 감정 폭발
- 결(結): 갈등의 일시적 봉합 또는 새로운 국면 암시`;
      
      // 🎬 V600: Preset Hard-Binding System - 프리셋 설정 강제 적용
      const buildPresetHardBindingDirective = (fanficOpts: any, langCode: string) => {
        if (!fanficOpts) return '';
        
        const hasPresetFields = fanficOpts.relationship || fanficOpts.location || 
                                fanficOpts.time || fanficOpts.hook || 
                                fanficOpts.trope || fanficOpts.tone || fanficOpts.style;
        
        if (!hasPresetFields) return '';
        
        const directInputInstruction = `
[⚠️ DIRECT INPUT INTERPRETATION - 직접 입력 키워드 해석 (10개국어 지원)]
If any field contains "[직접]" prefix (e.g., "[직접] 악역 영애", "[직접] Villainess"):
- Interpret the keyword according to the genre clichés of the target language/culture.
- User's language setting: ${langCode}

LANGUAGE-SPECIFIC INTERPRETATION RULES:
• ko (Korean): Apply Korean web novel sensibilities - 악역 영애, 회귀, 빙의, 가이드버스 등의 한국 웹소설 클리셰 적용
• en (English): Apply Western romance/fantasy tropes - Villainess, isekai, enemies-to-lovers, slow burn conventions
• ja (Japanese): Apply light novel/manga conventions - ラノベ/漫画的な表現, ヒロイン, 悪役令嬢 tropes
• zh-CN/zh-TW (Chinese): Apply Chinese web novel conventions - 穿越, 重生, 霸道总裁 tropes
• es (Spanish): Apply telenovela-inspired drama and passion conventions
• fr (French): Apply sophisticated romance and literary drama sensibilities
• de (German): Apply precise, dramatic storytelling conventions
• vi (Vietnamese): Apply Vietnamese web novel and drama conventions
• th (Thai): Apply Thai lakorn/drama storytelling patterns
• id (Indonesian): Apply Indonesian novel and drama conventions

The keyword represents a genre-specific concept - fully embody its associated tropes and emotional expectations for the user's cultural context.`;

        const fields = [];
        if (fanficOpts.relationship) fields.push(`• Relationship (관계): ${fanficOpts.relationship}`);
        if (fanficOpts.location) fields.push(`• Location (장소): ${fanficOpts.location}`);
        if (fanficOpts.time) fields.push(`• Era/Time (시대): ${fanficOpts.time}`);
        if (fanficOpts.hook) fields.push(`• Trigger/Hook (계기): ${fanficOpts.hook}`);
        if (fanficOpts.trope) fields.push(`• Trope (트로프): ${fanficOpts.trope}`);
        if (fanficOpts.tone) fields.push(`• Mood (분위기): ${fanficOpts.tone}`);
        if (fanficOpts.style) fields.push(`• Style (문체): ${fanficOpts.style}`);

        return `
═══════════════════════════════════════════════════════════════
🔒 V600 PRESET HARD-BINDING SYSTEM (프리셋 설정 강제 적용)
═══════════════════════════════════════════════════════════════

[🚨 ABSOLUTE WORLD SETTINGS - DO NOT MODIFY]
The following fields are LOCKED as the story's absolute foundation.
You MUST generate all content strictly within these constraints.
AI is STRICTLY FORBIDDEN from changing, ignoring, or deviating from these settings.

${fields.join('\n')}
${directInputInstruction}

[HARD-BINDING RULES]
1. Selection: These settings were chosen by the user at story creation.
2. Locking: All fields are NOW PERMANENTLY FIXED in the story context.
3. Generation: Create all dialogue and descriptions ONLY within this established worldview.
4. PROHIBITION: AI must NEVER alter, ignore, or deviate from these preset values.
═══════════════════════════════════════════════════════════════
`;
      };

      const selectedPersona = genrePersonas[genre] || genrePersonas.default;
      const selectedDNA = creativeDNA[genre] || creativeDNA.default;
      const presetDirective = buildPresetHardBindingDirective(fanficOptions, languageCode || 'ko');
      
      const prompt = `${selectedPersona}

${selectedDNA}
${factGuardRule}
${smartCleanDirective}
${professionalFinishing}
${presetDirective}
${outputFormatGuide}

───────────────────────────────
[INPUT INFORMATION]
Characters: ${characterList}
핵심 상황 (=갈등의 핵심): ${topicDesc}
Genre: ${genre || 'General'}
${adultContent ? `
[🔞 V300 ADULT MODE ACTIVATED${adultIntensity === 'v300' ? ' - High Intensity (Sensory Description 300%)' : ''}]
This content is for adults only. Actively reflect the following elements in coreSituation and plot:

**[V300 Sensory Logic - 5 Senses Description 300% Enhanced]**
1. 👃 **Smell (Body scent)**: Partner's fragrance, sweat, shampoo scent, subtle body odor from skin
2. ✋ **Touch (Heat/Friction)**: Skin heat, trembling fingertips, fabric friction, breath touching sensation
3. 👂 **Sound (Breathing)**: Rough breathing, small moans, heartbeat sound, clothes rustling

**[Psychological→Physical Transition Law]**
- Psychological pressure/tension → Immediately connect to physical reactions (trembling, heat, breathing changes)
- Suppressed emotions → Express through delicate physical contact or explosive actions
- Adult web novel grammar: Metaphorical yet vivid sensory descriptions

Example settings:
- "Body heat and fragrance felt in a cramped space where two people are accidentally trapped alone"
- "The wall of reason collapsed by alcohol, subtle trembling transmitted through every touch"
- "Dangerous physical contact that started from misunderstanding, desire that cannot be hidden in roughening breath"

Suggest thrilling and stimulating settings characteristic of adult web novels.` : ''}
───────────────────────────────

Based on the above information 흥미진진한 시나리오의 세부 설정을 생성하세요.

Write each of the following 4 items in 1-2 sentences:

1. **Time (시간)**: 시나리오가 발생하는 시간적 배경
   - Stage Direction을 포함하세요: "(어떤 분위기의 공간에서...)"
   
2. **Location (장소)**: 대화가 이루어지는 장소
   - 구체적이고 시각적인 묘사를 포함하세요
   
3. **Worldview (세계관)**: 시나리오의 배경이 되는 세계 상황
   - 핵심 상황이 왜 갈등이 되는지 맥락을 제공하세요
   
4. **Plot (플롯)**: 기승전결 구조로 대화 전개를 설계하세요
   - Dialogue Beats 예시를 포함하세요: "A가 '...'라고 말하자 B는..."

Respond in JSON format:
{
  "time": "...",
  "location": "...",
  "worldview": "...",
  "plot": "..."
}`;

      // 🔧 V621: Gemini API 호출 with timeout
      const { GoogleGenerativeAI } = await import('@google/generative-ai');
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
      const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
      
      console.log('[🔧 V621] Calling Gemini API for scenario suggest with 30s timeout');
      const result = await withTimeout(
        model.generateContent(prompt),
        GEMINI_API_TIMEOUT,
        'scenario/suggest generateContent'
      );
      const responseText = result.response.text();
      console.log('[🔧 V621] Gemini API response received successfully');
      
      // JSON 추출
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Failed to parse AI response');
      }
      
      const scenarioData = JSON.parse(jsonMatch[0]);
      
      console.log(`[🎬 V98.7] Scenario auto-recommend success:`, {
        time: scenarioData.time?.substring(0, 30),
        location: scenarioData.location?.substring(0, 30),
      });
      
      res.json(scenarioData);
    } catch (error: any) {
      console.error("[🎬 V98.7] Scenario auto-recommend error:", error);
      // 에러 시에도 200으로 fallback 값 반환 (UX 유지)
      res.json({ 
        time: "현재 시점",
        location: "토론의 장",
        worldview: "다양한 입장이 충돌하는 상황",
        plot: "각자의 관점에서 주장을 펼치며 논쟁이 시작된다"
      });
    }
  });
  
  // 🎬 V126.0: Scenario Suggestion API - 빈 필드만 채우기 (사용자 입력 보존)
  app.post('/api/scenario/suggest', async (req: any, res) => {
    try {
      // V521.3: emptyDropdowns 추가 (드롭다운 custom 상태 채우기)
      // V300: adultContent, adultIntensity 추가 (19금 선택 시 성인향 설정 반영)
      const { characters, topic, genre, embedCode, existingFields, emptyFields, emptyDropdowns, languageCode, adultContent, adultIntensity } = req.body;
      
      console.log(`[🎬 V126.0 + V521.3] Scenario suggest request:`, { 
        characters, 
        topic: topic?.substring(0, 50), 
        genre,
        emptyFields,
        languageCode,
        emptyDropdowns,
        existingFields: Object.keys(existingFields || {}).filter(k => existingFields[k])
      });
      
      if (!characters?.length || characters.length < 1) {
        return res.status(400).json({ message: "최소 1명 이상의 캐릭터가 필요합니다." });
      }
      
      // V521.3: emptyFields 또는 emptyDropdowns 중 하나라도 있으면 OK
      const hasEmptyFields = emptyFields && emptyFields.length > 0;
      const hasEmptyDropdowns = emptyDropdowns && emptyDropdowns.length > 0;
      if (!hasEmptyFields && !hasEmptyDropdowns) {
        return res.status(400).json({ message: "채울 빈 필드가 없습니다." });
      }
      
      // 🌍 V530.4: Translate character names to output language
      let characterList = characters.join(', ');
      if (languageCode && characters.length > 0) {
        try {
          const translationMap = await translateCharacterNames(characters, languageCode as any);
          const translatedNames = characters.map((name: string) => translationMap.get(name) || name);
          characterList = translatedNames.join(', ');
          console.log(`[🌍 V530.4] Suggest: names translated to ${languageCode}: ${characters.join(', ')} → ${characterList}`);
        } catch (e) {
          console.warn('[🌍 V530.4] Suggest name translation failed:', e);
        }
      }
      const topicDesc = topic || 'Free conversation';
      
      // 기존 필드 정보 문자열 생성
      const existingInfo = Object.entries(existingFields || {})
        .filter(([_, v]) => v)
        .map(([k, v]) => `- ${k}: ${v}`)
        .join('\n');
      
      // 장르별 페르소나
      // i18n: 언어별 출력 언어 이름 매핑
      const languageNames: Record<string, string> = {
        ko: 'Korean', en: 'English', jp: 'Japanese', es: 'Spanish',
        pt: 'Portuguese', ph: 'Filipino', zh: 'Chinese', th: 'Thai', hi: 'Hindi', ru: 'Russian'
      };
      const outputLanguage = languageNames[languageCode] || 'Korean';
      // 🎬 V575: English personas to ensure AI outputs in the requested language
      const genrePersonas: Record<string, string> = {
        documentary: `You are a documentary specialist writer. A veteran who has produced BBC/NHK-level in-depth documentaries.`,
        debate: `You are a debate program director. You capture the sparks of controversy.`,
        fanfic: `You are a popular web novel author. A master of character chemistry and romantic tension.`,
        comedy: `You are a comedy writer. A master of satire and wordplay.`,
        romance: `You are a romance-specialized web novel author. A master of creating heart-fluttering moments.`,
        possession: `You are a possession/reincarnation specialist author. You weave past memories and present conflicts harmoniously.`,
        regression: `You are a regression story specialist. A master of second-chance and revenge/growth narratives.`,
        office: `You are an office romance specialist. You depict the delicate relationships in the workplace.`,
        school: `You are a school-life story specialist. You delicately capture the excitement and growing pains of youth.`,
        fantasy: `You are a fantasy specialist. You build isekai adventures and magical worldviews.`,
        default: `You are a versatile drama writer with flexibility to cross various genres.`
      };
      
      const selectedPersona = genrePersonas[genre] || genrePersonas.default;
      
      // V128.0 + V575: Field descriptions in English for consistent AI output language
      const fieldDescriptions: Record<string, string> = {
        time: 'Time: The temporal setting of the scenario. Write 1-2 sentences.',
        location: 'Location: The specific place where the dialogue takes place. Write 1-2 sentences.',
        coreSituation: 'CoreSituation: The most important scene or moment you want to portray. Describe specifically what emotional/dramatic situation the characters are in. Write 2-3 sentences.',
        worldview: 'Worldview: The world situation and context of conflict that serves as the background of the scenario. Write 1-2 sentences.',
        plot: 'Plot: Design the dialogue progression with a beginning-development-climax-conclusion structure. Write 2-3 sentences.'
      };
      
      // V521.3 + V575: Dropdown custom field descriptions in English
      const dropdownDescriptions: Record<string, string> = {
        relationship: 'relationshipCustom: A unique and specific relationship between two characters. Example: "Raised together in the same orphanage", "A prince hiding his identity and a maid who does not know him". Write 1 sentence.',
        location: 'locationCustom: The specific background location where the story unfolds. Example: "A ruined magic academy", "A secret underground laboratory". Write 1 sentence.',
        time: 'timeCustom: The temporal setting of the story. Example: "1000 years in the future after magic disappeared", "Late Joseon era secret inspector period". Write 1 sentence.',
        hook: 'hookCustom: A unique setting or trigger that captivates readers. Example: "A fairy who grants one last wish before death", "A curse that allows reading enemy memories". Write 1 sentence.',
        trope: 'tropeCustom: Clichés or devices to use in the story. Example: "Soul swap", "Memory manipulation", "Red thread of fate". Write 1 sentence.',
        tone: 'toneCustom: The overall atmosphere of the story. Example: "Calm but heartbreaking", "Cheerful and chaotic", "Dark and sorrowful". Write 1-2 words.',
        style: 'styleCustom: Narrative style. Example: "Poetic and sensory", "Fast-paced action-focused", "Delicate psychological description". Write 1-2 words.'
      };
      
      // 생성할 필드 목록 구성
      const fieldsToGenerate = (emptyFields || [])
        .map((f: string) => fieldDescriptions[f] || f)
        .join('\n');
      
      const dropdownsToGenerate = (emptyDropdowns || [])
        .map((d: string) => dropdownDescriptions[d] || d)
        .join('\n');
      
      // JSON 응답 키 구성
      const jsonKeys: string[] = [
        ...(emptyFields || []),
        ...(emptyDropdowns || []).map((d: string) => `${d}Custom`)
      ];
      
      const prompt = `${selectedPersona}

[⚠️ CRITICAL LANGUAGE REQUIREMENT]
You MUST write ALL responses in ${outputLanguage} language ONLY.
Character names can remain in their original language, but ALL descriptions, situations, worldview, and plot MUST be written in ${outputLanguage}.
This is a strict requirement - do NOT use any other language for the content.

[INPUT INFORMATION]
Characters: ${characterList}
Topic/Situation: ${topicDesc}
Genre: ${genre || 'General'}
${adultContent ? `
[🔞 V300 ADULT MODE ACTIVATED${adultIntensity === 'v300' ? ' - High Intensity (Sensory 300%)' : ''}]
This is adult-only content. Actively reflect the following elements in coreSituation and plot:

**[V300 Sensory Logic - 5 Senses 300% Enhanced]**
1. 👃 **Smell**: Partner fragrance, sweat, shampoo scent, subtle body odor
2. ✋ **Touch**: Skin heat, trembling fingertips, fabric friction, breath sensation
3. 👂 **Sound**: Rough breathing, moans, heartbeat, clothes rustling

**[Psychological→Physical Transition]**
- Pressure/tension → Physical reactions (trembling, heat, breathing changes)
- Suppressed emotions → Delicate physical contact or explosive actions
- Adult web novel style: Metaphorical yet vivid sensory descriptions

Example settings:
- "Body heat and fragrance felt trapped alone together in cramped space"
- "Wall of reason collapsed by alcohol, subtle trembling through every touch"
- "Dangerous physical contact from misunderstanding, desire in roughening breath"

Suggest thrilling settings characteristic of adult web novels.` : ''}
${existingInfo ? `\n[USER ALREADY PROVIDED SETTINGS - Connect coherently with this content]\n${existingInfo}` : ''}

[WRITING REQUEST]
Please fill in only the following empty fields. Write content that naturally connects with what the user has already entered.
Suggest creative and interesting settings that fit the genre (${genre}).

${fieldsToGenerate}
${dropdownsToGenerate}

[⚠️ REMINDER] Write ALL content in ${outputLanguage}. Character names stay as-is, but descriptions must be in ${outputLanguage}.

Respond in JSON format:
{
${jsonKeys.map((k: string) => `  "${k}": "..."`).join(',\n')}
}`;

      // 🔧 V621: Gemini API 호출 with timeout
      const { GoogleGenerativeAI } = await import('@google/generative-ai');
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
      const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
      
      console.log('[🔧 V621] Calling Gemini API with 30s timeout');
      const result = await withTimeout(
        model.generateContent(prompt),
        GEMINI_API_TIMEOUT,
        'generateContent'
      );
      const responseText = result.response.text();
      console.log('[🔧 V621] Gemini API response received successfully');
      
      // JSON 추출
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Failed to parse AI response');
      }
      
      const scenarioData = JSON.parse(jsonMatch[0]);
      
      console.log(`[🎬 V126.0 + V521.3] Scenario suggest success:`, {
        filledFields: Object.keys(scenarioData)
      });
      
      res.json(scenarioData);
    } catch (error: any) {
      // 🔧 V621: Enhanced error detection - quota limits, timeouts, etc.
      const errorMsg = error?.message || 'Unknown error';
      const isQuotaError = errorMsg.includes('429') || errorMsg.includes('quota') || errorMsg.includes('Too Many Requests');
      const isTimeoutError = errorMsg.includes('TIMEOUT');
      const errorType = isQuotaError ? 'QUOTA_EXCEEDED' : isTimeoutError ? 'TIMEOUT' : 'UNKNOWN';
      
      console.error("[🎬 V126.0] Scenario suggest error:", {
        message: errorMsg,
        name: error?.name || 'Unknown',
        errorType,
        status: error?.status || error?.statusCode || 'N/A',
        stack: error?.stack?.substring(0, 500) || 'No stack trace',
        geminiApiKeyExists: !!process.env.GEMINI_API_KEY,
        geminiApiKeyLength: process.env.GEMINI_API_KEY?.length || 0
      });
      
      // 🔧 V621: Log clear user-friendly message for quota issues
      if (isQuotaError) {
        console.warn('[⚠️ V621] Gemini API quota exceeded - using fallback values. Consider upgrading API plan.');
      }
      
      // 🌐 V620.1: Language-aware fallback values with normalization
      const { emptyFields, emptyDropdowns, languageCode: rawLangCode } = req.body;
      
      // Normalize language code (e.g., 'ja-JP' -> 'ja', 'zh-CN' -> 'zh')
      const normalizedLang = (rawLangCode || 'en').split('-')[0].toLowerCase();
      // Map aliases (jp -> ja for consistency with i18n standards)
      const langAliases: Record<string, string> = { jp: 'ja' };
      const effectiveLang = langAliases[normalizedLang] || normalizedLang;
      
      const fallbackTexts: Record<string, Record<string, string>> = {
        ko: {
          coreSituation: '두 인물이 처음으로 본심을 드러내는 긴장된 순간',
          time: '현재 시점',
          location: '대화의 장',
          worldview: '다양한 입장이 충돌하는 상황',
          plot: '각자의 관점에서 주장을 펼치며 대화가 시작된다',
          relationshipCustom: '운명적인 만남',
          locationCustom: '비밀스러운 장소',
          timeCustom: '현재',
          hookCustom: '우연한 계기',
          tropeCustom: '운명의 만남',
          toneCustom: '감성적인',
          styleCustom: '서정적'
        },
        en: {
          coreSituation: 'A tense moment where two characters reveal their true feelings for the first time',
          time: 'Present day',
          location: 'A place for dialogue',
          worldview: 'A situation where various perspectives clash',
          plot: 'The conversation begins as each character expresses their point of view',
          relationshipCustom: 'A fateful encounter',
          locationCustom: 'A mysterious place',
          timeCustom: 'Present',
          hookCustom: 'An unexpected trigger',
          tropeCustom: 'Destined meeting',
          toneCustom: 'Emotional',
          styleCustom: 'Lyrical'
        },
        ja: {
          coreSituation: '二人が初めて本音を明かす緊張の瞬間',
          time: '現在',
          location: '対話の場',
          worldview: '様々な立場が衝突する状況',
          plot: 'それぞれの視点から主張を展開し、対話が始まる',
          relationshipCustom: '運命的な出会い',
          locationCustom: '秘密の場所',
          timeCustom: '現在',
          hookCustom: '偶然のきっかけ',
          tropeCustom: '運命の出会い',
          toneCustom: '感情的',
          styleCustom: '叙情的'
        },
        zh: {
          coreSituation: '两个人物首次袒露心声的紧张时刻',
          time: '现在',
          location: '对话的场所',
          worldview: '各种立场发生冲突的情况',
          plot: '对话开始，每个角色表达自己的观点',
          relationshipCustom: '命运的相遇',
          locationCustom: '神秘的地方',
          timeCustom: '现在',
          hookCustom: '意外的契机',
          tropeCustom: '命中注定的相遇',
          toneCustom: '感性的',
          styleCustom: '抒情的'
        },
        es: {
          coreSituation: 'Un momento tenso donde dos personajes revelan sus verdaderos sentimientos',
          time: 'Presente',
          location: 'Un lugar para el diálogo',
          worldview: 'Una situación donde varias perspectivas chocan',
          plot: 'La conversación comienza mientras cada personaje expresa su punto de vista',
          relationshipCustom: 'Un encuentro del destino',
          locationCustom: 'Un lugar misterioso',
          timeCustom: 'Presente',
          hookCustom: 'Un detonante inesperado',
          tropeCustom: 'Encuentro destinado',
          toneCustom: 'Emocional',
          styleCustom: 'Lírico'
        },
        pt: {
          coreSituation: 'Um momento tenso onde dois personagens revelam seus verdadeiros sentimentos pela primeira vez',
          time: 'Presente',
          location: 'Um lugar para o diálogo',
          worldview: 'Uma situação onde várias perspectivas se chocam',
          plot: 'A conversa começa enquanto cada personagem expressa seu ponto de vista',
          relationshipCustom: 'Um encontro do destino',
          locationCustom: 'Um lugar misterioso',
          timeCustom: 'Presente',
          hookCustom: 'Um gatilho inesperado',
          tropeCustom: 'Encontro destinado',
          toneCustom: 'Emocional',
          styleCustom: 'Lírico'
        },
        th: {
          coreSituation: 'ช่วงเวลาตึงเครียดที่ตัวละครสองตัวเปิดเผยความรู้สึกที่แท้จริงเป็นครั้งแรก',
          time: 'ปัจจุบัน',
          location: 'สถานที่สำหรับการสนทนา',
          worldview: 'สถานการณ์ที่มุมมองต่างๆ ปะทะกัน',
          plot: 'การสนทนาเริ่มต้นขณะที่ตัวละครแต่ละตัวแสดงมุมมองของตน',
          relationshipCustom: 'การพบกันตามโชคชะตา',
          locationCustom: 'สถานที่ลึกลับ',
          timeCustom: 'ปัจจุบัน',
          hookCustom: 'เหตุการณ์ที่ไม่คาดคิด',
          tropeCustom: 'การพบกันที่ถูกกำหนด',
          toneCustom: 'อารมณ์',
          styleCustom: 'บทกวี'
        },
        id: {
          coreSituation: 'Momen tegang di mana dua karakter mengungkapkan perasaan mereka yang sebenarnya untuk pertama kalinya',
          time: 'Saat ini',
          location: 'Tempat untuk berdialog',
          worldview: 'Situasi di mana berbagai perspektif bertabrakan',
          plot: 'Percakapan dimulai saat setiap karakter mengekspresikan sudut pandangnya',
          relationshipCustom: 'Pertemuan takdir',
          locationCustom: 'Tempat misterius',
          timeCustom: 'Sekarang',
          hookCustom: 'Pemicu tak terduga',
          tropeCustom: 'Pertemuan yang ditakdirkan',
          toneCustom: 'Emosional',
          styleCustom: 'Liris'
        },
        vi: {
          coreSituation: 'Khoảnh khắc căng thẳng khi hai nhân vật lần đầu bộc lộ cảm xúc thật',
          time: 'Hiện tại',
          location: 'Nơi để đối thoại',
          worldview: 'Tình huống nơi các quan điểm khác nhau va chạm',
          plot: 'Cuộc trò chuyện bắt đầu khi mỗi nhân vật bày tỏ quan điểm của mình',
          relationshipCustom: 'Cuộc gặp định mệnh',
          locationCustom: 'Nơi bí ẩn',
          timeCustom: 'Hiện tại',
          hookCustom: 'Sự kiện bất ngờ',
          tropeCustom: 'Cuộc gặp gỡ định mệnh',
          toneCustom: 'Cảm xúc',
          styleCustom: 'Trữ tình'
        },
        de: {
          coreSituation: 'Ein angespannter Moment, in dem zwei Charaktere zum ersten Mal ihre wahren Gefühle offenbaren',
          time: 'Gegenwart',
          location: 'Ein Ort für Dialog',
          worldview: 'Eine Situation, in der verschiedene Perspektiven aufeinandertreffen',
          plot: 'Das Gespräch beginnt, während jeder Charakter seinen Standpunkt ausdrückt',
          relationshipCustom: 'Eine schicksalhafte Begegnung',
          locationCustom: 'Ein geheimnisvoller Ort',
          timeCustom: 'Gegenwart',
          hookCustom: 'Ein unerwarteter Auslöser',
          tropeCustom: 'Schicksalhafte Begegnung',
          toneCustom: 'Emotional',
          styleCustom: 'Lyrisch'
        },
        fr: {
          coreSituation: 'Un moment tendu où deux personnages révèlent leurs vrais sentiments pour la première fois',
          time: 'Présent',
          location: 'Un lieu pour le dialogue',
          worldview: 'Une situation où différentes perspectives s\'affrontent',
          plot: 'La conversation commence alors que chaque personnage exprime son point de vue',
          relationshipCustom: 'Une rencontre fatidique',
          locationCustom: 'Un lieu mystérieux',
          timeCustom: 'Présent',
          hookCustom: 'Un déclencheur inattendu',
          tropeCustom: 'Rencontre destinée',
          toneCustom: 'Émotionnel',
          styleCustom: 'Lyrique'
        }
      };
      
      const lang = fallbackTexts[effectiveLang] ? effectiveLang : 'en';
      const texts = fallbackTexts[lang];
      
      const fallback: Record<string, string> = {};
      if (emptyFields?.includes('coreSituation')) fallback.coreSituation = texts.coreSituation;
      if (emptyFields?.includes('time')) fallback.time = texts.time;
      if (emptyFields?.includes('location')) fallback.location = texts.location;
      if (emptyFields?.includes('worldview')) fallback.worldview = texts.worldview;
      if (emptyFields?.includes('plot')) fallback.plot = texts.plot;
      if (emptyDropdowns?.includes('relationship')) fallback.relationshipCustom = texts.relationshipCustom;
      if (emptyDropdowns?.includes('location')) fallback.locationCustom = texts.locationCustom;
      if (emptyDropdowns?.includes('time')) fallback.timeCustom = texts.timeCustom;
      if (emptyDropdowns?.includes('hook')) fallback.hookCustom = texts.hookCustom;
      if (emptyDropdowns?.includes('trope')) fallback.tropeCustom = texts.tropeCustom;
      if (emptyDropdowns?.includes('tone')) fallback.toneCustom = texts.toneCustom;
      if (emptyDropdowns?.includes('style')) fallback.styleCustom = texts.styleCustom;
      
      console.log(`[🎬 V620] Returning ${lang} fallback values:`, Object.keys(fallback));
      res.json(fallback);
    }
  });
  // 🎬 V108.0: Scene Summarization API - Episodic Storytelling
  // Scene 종료 시 요약, 클리프행어, 인물 관계 추출
  app.post('/api/scene/summarize', async (req: any, res) => {
    try {
      const { sceneNumber, messages, currentSettings, genre, topic, previousSceneSummary } = req.body;
      
      console.log(`[🎬 V108.0] Scene ${sceneNumber} summarization request:`, { 
        messageCount: messages?.length, 
        genre,
        topic: topic?.substring(0, 30)
      });
      
      if (!messages?.length) {
        return res.status(400).json({ message: "No messages to summarize" });
      }
      
      // 대화 내용 정리
      const dialogueText = messages.map((m: any) => `${m.speaker}: ${m.content}`).join('\n');
      
      const prompt = `당신은 숙련된 **TV 드라마 시나리오 작가**입니다. 

다음 대화를 분석하여 에피소드 요약을 작성하세요.

[현재 Scene 정보]
Scene 번호: ${sceneNumber}
Genre: ${genre || 'General'}
${adultContent ? `
[🔞 V300 ADULT MODE ACTIVATED${adultIntensity === 'v300' ? ' - High Intensity (Sensory 300%)' : ''}]
This is adult-only content. Actively reflect the following elements in coreSituation and plot:

**[V300 Sensory Logic - 5 Senses 300% Enhanced]**
1. 👃 **Smell**: Partner fragrance, sweat, shampoo scent, subtle body odor
2. ✋ **Touch**: Skin heat, trembling fingertips, fabric friction, breath sensation
3. 👂 **Sound**: Rough breathing, moans, heartbeat, clothes rustling

**[Psychological→Physical Transition]**
- Pressure/tension → Physical reactions (trembling, heat, breathing changes)
- Suppressed emotions → Delicate physical contact or explosive actions
- Adult web novel style: Metaphorical yet vivid sensory descriptions

Example settings:
- "Body heat and fragrance felt trapped alone together in cramped space"
- "Wall of reason collapsed by alcohol, subtle trembling through every touch"
- "Dangerous physical contact from misunderstanding, desire in roughening breath"

Suggest thrilling settings characteristic of adult web novels.` : ''}
주제: ${topic || 'Free conversation'}
배경 설정:
- 시간: ${currentSettings?.time || 'TBD'}
- 장소: ${currentSettings?.location || 'TBD'}
- 세계관: ${currentSettings?.worldview || 'TBD'}
- 플롯: ${currentSettings?.plot || 'TBD'}

${previousSceneSummary ? `[이전 Scene 요약]\n${previousSceneSummary}\n` : ''}

[대화 내용]
${dialogueText.slice(0, 3000)}

Write the following items in JSON format:

{
  "summary": "이번 Scene에서 일어난 일을 2-3문장으로 요약",
  "keyConflict": "이번 Scene의 핵심 갈등을 한 문장으로",
  "characterRelations": "인물 간 관계 변화나 감정을 한 문장으로",
  "cliffhanger": "다음 Scene이 궁금해지는 클리프행어 문장 (예: '그때, 예상치 못한 인물이 등장했다...')"
}

⚠️ cliffhanger는 반드시 "..."로 끝나며, 독자가 다음 장면을 보고 싶어지도록 긴장감 있게 작성하세요.`;

      // 🔧 V621: Gemini API 호출 with timeout
      const { GoogleGenerativeAI } = await import('@google/generative-ai');
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
      const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
      
      console.log('[🔧 V621] Calling Gemini API with 30s timeout');
      const result = await withTimeout(
        model.generateContent(prompt),
        GEMINI_API_TIMEOUT,
        'generateContent'
      );
      const responseText = result.response.text();
      console.log('[🔧 V621] Gemini API response received successfully');
      
      // JSON 추출
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Failed to parse scene summary');
      }
      
      const summaryData = JSON.parse(jsonMatch[0]);
      
      console.log(`[🎬 V108.0] Scene ${sceneNumber} summary generated:`, {
        cliffhanger: summaryData.cliffhanger?.substring(0, 50)
      });
      
      res.json(summaryData);
    } catch (error: any) {
      console.error("[🎬 V108.0] Scene summarization error:", error);
      // Fallback 응답
      res.json({
        summary: `Scene ${req.body.sceneNumber || 1} 완료`,
        keyConflict: "갈등이 고조되는 중",
        characterRelations: "인물들 사이의 긴장감이 느껴진다",
        cliffhanger: "하지만 이야기는 여기서 끝나지 않는다..."
      });
    }
  });

  // 🎬 V550.1: storySoFar Recursive Compression API
  // storySoFar가 1000자 초과시 AI가 핵심 사건 위주로 재요약
  app.post('/api/scene/compress-summary', async (req: any, res) => {
    try {
      const { storySoFar, genre, maxLength = 800 } = req.body;
      
      console.log(`[🎬 V550.1] Compress summary request: ${storySoFar?.length || 0}chars → max ${maxLength}chars`);
      
      if (!storySoFar || storySoFar.length <= maxLength) {
        return res.json({ compressedSummary: storySoFar || '' });
      }
      
      const prompt = `당신은 숙련된 시나리오 작가입니다.

다음 이야기 요약본을 ${maxLength}자 이내로 압축해주세요.

[요약본 압축 규칙]
1. 핵심 사건과 인물 관계 변화만 유지
2. 배경 묘사, 반복 내용 제거
3. 현재 진행 중인 갈등의 핵심만 언급
4. 캐릭터 이름과 관계는 반드시 유지
5. 시간순서 유지 (Scene 순서대로)

[압축할 요약본]
${storySoFar}

${maxLength}자 이내의 압축된 요약본만 출력하세요 (설명 없이):`;

      try {
        const { GoogleGenerativeAI } = await import('@google/generative-ai');
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
        const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
        const result = await model.generateContent(prompt);
        const response = await result.response;
        let compressed = response.text()?.trim() || storySoFar.slice(0, maxLength);
        // 🎬 V550.1: 압축 결과가 여전히 maxLength 초과시 강제 자르기
        if (compressed.length > maxLength) {
          console.log(`[🎬 V550.1] AI result still too long (${compressed.length}chars), truncating to ${maxLength}`);
          compressed = compressed.slice(0, maxLength) + '...';
        }
        
        console.log(`[🎬 V550.1] Compressed: ${storySoFar.length}chars → ${compressed.length}chars`);
        
        return res.json({ compressedSummary: compressed });
      } catch (aiError) {
        console.error('[🎬 V550.1] AI compression failed, using truncation:', aiError);
        return res.json({ compressedSummary: storySoFar.slice(0, maxLength) + '...' });
      }
    } catch (error: any) {
      console.error('[🎬 V550.1] Compress summary error:', error.message);
      res.status(500).json({ message: error.message });
    }
  });
  // 🎬 V131.0 + Step 2: Director's Note - AI 추천 API (이전 Scene 정보, 캐스팅, 턴 수, 전개 방식 기반)
  app.post('/api/scenario/ai-recommend', async (req: any, res) => {
    try {
      const { coreSituation, characters, genre, currentContext, previousScenes, targetTokens, currentSceneNumber, developmentMode, narrativeState, adultContent: requestAdultContent, languageCode } = req.body;
      
      console.log(`[🎬 Step 2] Director's Note AI Recommend:`, {
        coreSituation: coreSituation?.substring(0, 50),
        characters: characters?.length,
        genre,
        previousScenesCount: previousScenes?.length || 0,
        targetTokens,
        currentSceneNumber,
        developmentMode: developmentMode || 'deepen',
        narrativeState: narrativeState ? 'provided' : 'none',
        languageCode: languageCode || 'ko'
      });
      
      const characterList = characters?.length > 0 ? characters.join(', ') : '등장인물 미정';
      
      // 장르별 연출 스타일 힌트
      const genreHints: Record<string, string> = {
        fanfic: '로맨틱하고 감성적인 분위기를 조성하세요. 두근거림과 설렘을 유발하는 상황을 설계하세요.',
        comedy: '코믹한 상황이 자연스럽게 발생할 수 있는 설정을 만드세요. 아이러니와 반전이 있는 장면을 고려하세요.',
        debate: '논쟁이 격화될 수 있는 팽팽한 긴장감을 조성하세요. 각 입장이 첨예하게 대립할 수 있는 상황을 설계하세요.',
        documentary: '사실적이고 심층적인 분위기를 조성하세요. 인터뷰나 탐사 상황에 어울리는 설정을 고려하세요.',
        default: '자연스럽고 몰입감 있는 상황을 설계하세요.'
      };
      
      const genreHint = genreHints[genre || 'default'] || genreHints.default;
      
      // 🎬 V540: 전개 방식 8종 추천 지시사항
      const developmentModeInstructions: Record<string, { name: string; instruction: string; timeHint: string; locationHint: string }> = {
        deepen: {
          name: '장면 심화',
          instruction: `**시간의 연속성을 유지하되 사건 전개를 멈추고 묘사에 집중하세요.**
- 시간대와 장소를 이전 Scene과 동일하게 유지 (시간 정지 효과)
- 캐릭터들의 내면 심리, 감각적 묘사의 밀도를 극대화
- 행동보다 감정, 분위기, 촉각/후각/청각 묘사에 집중
- 새로운 사건 없이 현재 순간의 깊이를 확장`,
          timeHint: '(이전 Scene과 동일한 시간대 유지)',
          locationHint: '(이전 Scene과 동일한 장소 유지)'
        },
        progress: {
          name: '상황 진전',
          instruction: `**현재 텐션을 유지하며 인물의 다음 물리적 행동을 유도하세요.**
- 시간은 연속적으로 흐르되, 행위의 단계가 상승
- 대화에서 행동으로, 행동에서 더 강렬한 행동으로 에스컬레이션
- 캐릭터가 결정을 내리고 그 결과가 나타나는 순간
- 멈춰있던 상황이 움직이기 시작하는 계기`,
          timeHint: '(연속적 시간 흐름)',
          locationHint: '(동일 장소 또는 인접 공간)'
        },
        relocate: {
          name: '장소 이동',
          instruction: `**이전 배경 데이터를 초기화하고 완전히 새로운 공간으로 이동하세요.**
- 이전 Scene의 장소 묘사를 절대 반복하지 마세요!
- 완전히 새로운 장소의 분위기/조명/소리/냄새로 시작
- 장소 이동에 따른 캐릭터의 상태 변화 반영
- 독자가 "공간이 바뀌었다"는 것을 첫 문장에서 느낄 수 있게

🚫 **[중요 금지 사항 - Narrative Loop 방지]**
- ❌ 이전 Scene의 배경 묘사 반복 금지!
- ❌ 이전에 나왔던 장소명/특징 재사용 금지!
- ✅ 완전히 새로운 장소의 디테일로 시작하세요!`,
          timeHint: '(시간 경과 가능: 이동에 소요된 시간)',
          locationHint: '(완전히 새로운 장소 - 이전과 다른 곳!)'
        },
        timeskip: {
          name: '시간 경과',
          instruction: `**동일한 장소에서 시간만 워프하여 상황을 환기하세요.**
- "다음 날 아침", "그로부터 며칠 후", "일주일이 지났다" 등 시간 점프
- 장소는 동일하거나 비슷하게 유지 가능
- 시간 경과에 따른 캐릭터의 상태/감정 변화 반영
- 독자에게 "시간이 흘렀다"는 느낌을 명확히 전달`,
          timeHint: '(시간 워프: 다음 날, 며칠 후, 일주일 뒤 등)',
          locationHint: '(동일 장소 또는 유사한 공간)'
        },
        event: {
          name: '사건 발생',
          instruction: `**외부 변수, 새로운 인물, 또는 돌발 사고를 강제로 난입시키세요.**
- 예상치 못한 인물의 등장 (라이벌, 과거 인연, 새 캐릭터)
- 갑작스러운 사건 발생 (사고, 소식, 발견, 침입 등)
- 관계를 뒤흔드는 비밀 폭로나 오해
- 스토리에 긴장감과 반전을 부여하는 상황
- "갑자기...", "그때...", "뜻밖에도..." 같은 전환 활용`,
          timeHint: '(사건이 발생하는 순간)',
          locationHint: '(사건이 벌어지는 장소)'
        },
        perspective: {
          name: '시점 변경',
          instruction: `**현재 상황을 다른 캐릭터의 시선과 심리로 재해석하세요.**
- 주요 캐릭터가 아닌 다른 인물의 관점으로 전환
- 같은 사건을 다른 각도에서 보여줌
- 숨겨진 감정이나 생각을 드러냄
- 독자에게 새로운 정보나 해석을 제공
- "한편...", "[캐릭터]의 시선에서는..." 같은 문구 활용`,
          timeHint: '(같은 시간대 또는 약간의 시간 차)',
          locationHint: '(같은 장소 또는 인접한 공간)'
        },
        conclude: {
          name: '장면 종결',
          instruction: `**현재 씬의 갈등을 정리하고 여운을 남기며 논리적으로 마무리하세요.**
- 이번 Scene에서 제기된 갈등이나 긴장을 해소 또는 일단락
- 캐릭터들의 관계/상태가 한 단계 정리되는 느낌
- 다음 Scene으로 이어질 수 있는 여운이나 궁금증 남기기
- "그렇게 하루가 저물었다", "그날 밤은..." 같은 종결 문구`,
          timeHint: '(해당 시간대의 마무리)',
          locationHint: '(현재 장소에서 마무리)'
        },
        finale: {
          name: '전체 완결',
          instruction: `**소설의 모든 복선을 정리하고 최종 결말을 도출하세요.**
- 지금까지 제기된 모든 갈등의 최종 해결
- 캐릭터들의 관계가 확정적으로 정리됨
- 에필로그적 성격: 이후의 삶이나 상황을 암시
- 독자에게 완결감과 만족감을 주는 마무리

**[V540 다국어 완결 로직 (i18n Finale)]**
현재 소설의 언어에 가장 적합한 최종 문단을 작성하세요:
- 한국어: "그로부터 N년 후...", "모든 것이 끝났다", "그렇게, 우리의 이야기는..."
- 영어: "Years later...", "And so, their story came to...", "In the end..."
- 일본어: "それから数年後...", "こうして、二人の物語は...", "すべてが終わった"
- 중국어: "多年以后...", "就这样，他们的故事...", "一切都结束了"

언어에 맞는 여운과 감동을 남기는 마무리 문체를 사용하세요.`,
          timeHint: '(스토리의 최종 시점)',
          locationHint: '(스토리의 최종 장소)'
        }
      };
      
      const modeConfig = developmentModeInstructions[developmentMode || 'deepen'] || developmentModeInstructions.deepen;
      
      // 🎬 Step 3: 이전 Scene 정보 구성 (Scene Bridge를 위한 상세 결말 포함)
      let previousScenesContext = '';
      let lastSceneEnding = '';
      if (previousScenes && previousScenes.length > 0) {
        const recentScenes = previousScenes.slice(-3); // 최근 3개 Scene만
        previousScenesContext = recentScenes.map((scene: any) => 
          `Scene ${scene.sceneNumber}: ${scene.summary || 'In progress'}\n  - 핵심갈등: ${scene.keyConflict || 'None'}\n  - 클리프행어: ${scene.cliffhanger || 'None'}\n  - 시간: ${scene.settings?.time || 'TBD'}\n  - 장소: ${scene.settings?.location || 'TBD'}`
        ).join('\n\n');
        
        // 🎬 Step 3: 마지막 씬 결말 정보 (Scene Bridge 생성용)
        const lastScene = previousScenes[previousScenes.length - 1];
        lastSceneEnding = `
[📍 직전 Scene 결말 분석]
- 마지막 장소: ${lastScene.settings?.location || 'TBD'}
- 마지막 시간대: ${lastScene.settings?.time || 'TBD'}
- Topic/Situation: ${lastScene.settings?.coreSituation || lastScene.summary || 'TBD'}
- 클리프행어: ${lastScene.cliffhanger || '다음 장면에 대한 궁금증'}
`;
      }
      
      // 🎬 Step 3: Scene Bridge 생성을 위한 전개 방식별 브릿지 지시사항
      // 🎬 V540: Scene Bridge 생성을 위한 전개 방식 8종 브릿지 지시사항
      const sceneBridgeInstructions: Record<string, string> = {
        deepen: '이전 씬과 동일한 시간/장소를 유지하면서, 감각적 묘사와 심리적 깊이를 극대화하세요. 사건 진행 없이 현재 순간에 집중하세요.',
        progress: `[V524-L.3 상황 진전 엄격 모드]
이전 씬의 마지막 순간으로부터 **최소 5분 이상**의 시간이 흘렀음을 반영하세요.

⚠️ **필수 변화 요소 (최소 1개 이상 포함):**
1. 물리적 이동: 벤치에서 일어나 걷기 시작, 장소 내 다른 위치로 이동, 자세 변화 등
2. 새로운 화제: 이전 대화 주제와 다른 새로운 이야기 시작
3. 외부 요인: 다른 인물 등장, 환경 변화(비, 바람, 시간대), 핸드폰 알림 등

❌ **금지 사항:**
- 이전 씬과 동일한 위치에 정지한 채 대화만 계속하는 것
- 같은 감정/상태를 반복 묘사하는 것 (예: 또 손을 잡음, 또 눈물 글썽임)
- 펜던트 발광, 손 잡기, "지켜줄게" 등 이미 일어난 사건의 반복`,
        relocate: `이전 장소를 완전히 떠나 새로운 공간으로 이동하세요.

⚠️ **Narrative Loop 방지 필수:**
- 새 Scene 시작 시 이전 장소/배경 묘사를 절대 반복하지 마세요!
- 이전 Scene 첫 문장과 유사한 오프닝을 사용하지 마세요!
- 완전히 새로운 장소의 분위기/조명/소리로 시작하세요!`,
        timeskip: '"다음 날 아침...", "그로부터 며칠 후...", "일주일이 지났다" 같은 시간 워프 문구를 plot에 포함시키세요. 동일 장소에서 시간만 경과합니다.',
        event: '예상치 못한 사건이 발생하는 순간을 설계하세요. "갑자기...", "그때...", "뜻밖에도..." 같은 전환 문구를 활용하세요.',
        perspective: '다른 캐릭터의 시선으로 같은 상황 또는 그 직후를 재해석하세요. "한편...", "[캐릭터]의 시선에서는..." 같은 문구를 활용하세요.',
        conclude: '현재 씬의 갈등을 정리하고 여운을 남기며 마무리하세요. "그렇게 하루가 저물었다", "그날 밤은..." 같은 종결 문구를 활용하세요.',
        finale: '모든 복선을 정리하고 최종 결말을 도출하세요. "그로부터 N년 후...", "모든 것이 끝났다" 같은 완결 문구를 활용하세요.'
      };
      
      const bridgeInstruction = sceneBridgeInstructions[developmentMode || 'deepen'] || sceneBridgeInstructions.deepen;
      
      // 🎬 V540: Narrative Loop 방지 - 이전 Scene 마지막 5문장 추출
      let forbiddenSentences = '';
      if (previousScenes && previousScenes.length > 0) {
        const lastScene = previousScenes[previousScenes.length - 1];
        // 마지막 Scene의 summary나 coreSituation에서 핵심 문장 추출
        const lastContent = (lastScene.summary || '') + ' ' + (lastScene.settings?.coreSituation || '');
        // 문장 단위로 분리 (마침표, 느낌표, 물음표 기준)
        const sentences = lastContent.split(/[.!?。！？]+/).filter((s: string) => s.trim().length > 10);
        const lastFiveSentences = sentences.slice(-5);
        if (lastFiveSentences.length > 0) {
          forbiddenSentences = `
🚫 **[V540 서사적 루프 방지 - 반드시 피해야 할 표현]**
이전 Scene에서 사용된 다음 문장들과 유사한 표현을 절대 사용하지 마세요:
${lastFiveSentences.map((s: string, i: number) => `${i + 1}. "${s.trim()}"`).join('\n')}

⚠️ 위 문장들과 70% 이상 유사한 표현, 동일한 상황 묘사, 반복되는 패턴을 사용하면 안 됩니다.

🔴 **[V524-L.3 중복 묘사 페널티 - 80% 이상 일치 시 즉시 교체]**
다음과 같은 반복 표현은 **절대 금지**입니다:
- "빛이 새어 나오기 시작했다" → 이미 발광한 펜던트는 "빛을 유지하고 있었다" 또는 "희미해지고 있었다"로
- "손을 더욱 꽉 잡았다" → 이미 손을 잡은 상태면 "손을 놓지 않은 채" 또는 다른 스킨십으로
- "내가 널 지켜줄게" → 이미 약속한 내용은 "약속을 떠올리며" 또는 행동으로 보여주기
- 동일한 감정 표현 반복 (눈물 글썽임, 불안한 눈빛 등) → 다른 신체 반응으로 대체

✅ **자동 교체 원칙:**
이전 씬에서 사용된 묘사 → 그 결과/변화/발전된 상태로 교체
✅ 완전히 새로운 관점, 새로운 묘사, 새로운 상황 전개를 사용하세요.
`;
        }
      }
      
      // 🎬 V524-L.2: Narrative State Constraints - 서사 상태 제약 조건
      let narrativeStateConstraints = '';
      if (narrativeState) {
        const { eventRegistry, sceneAnchor, characterStates } = narrativeState;
        const completedEvents = Object.entries(eventRegistry || {})
          .filter(([_, status]) => status === 'COMPLETED')
          .map(([event]) => event);
        const charRelations = Object.entries(characterStates || {})
          .map(([pair, relation]) => `${pair}: ${relation}`)
          .join(', ');
        if (completedEvents.length > 0 || charRelations || sceneAnchor?.isLocked) {
          narrativeStateConstraints = `
🧠 **[V524-L.2 Narrative State Management - 절대 금기 사항]**

${completedEvents.length > 0 ? `📋 **EventRegistry (완료된 사건 - 재발 금지):**
${completedEvents.map(e => `- ${e}: COMPLETED\n  → 이 사건은 이미 발생했습니다. "처음 일어나는 것처럼" 다시 쓰지 마세요!\n  → 대신 "그 이후의 반응/결과/여파"만 서술하세요.`).join('\n')}
` : ''}
${sceneAnchor?.isLocked ? `📍 **SceneAnchor (장소/시간 고정):**
- 현재 장소: ${sceneAnchor.location || '미정'}
- 현재 시간: ${sceneAnchor.time || '미정'}
- ⚠️ [장소 이동] 또는 [시간 도약] 전개 방식 없이는 이 배경을 변경하지 마세요!
` : ''}
${charRelations ? `💕 **CharacterStates (확정된 관계):**
${Object.entries(characterStates || {}).map(([pair, relation]) => `- ${pair}: ${relation} → 이 관계를 무시하고 이전 상태로 대화하지 마세요!`).join('\n')}
` : ''}
`;
        }
      }

      // 🌍 V560: 다국어 출력 지원
      const languageNames: Record<string, string> = {
        ko: "Korean", en: "English", jp: "Japanese", es: "Spanish",
        pt: "Portuguese", ph: "Filipino", zh: "Chinese", th: "Thai", hi: "Hindi", ru: "Russian"
      };
      const outputLanguage = languageNames[languageCode] || "Korean";
      const languageInstruction = languageCode && languageCode !== "ko" 
        ? `\n\n[⚠️ CRITICAL LANGUAGE INSTRUCTION]\nYou MUST write ALL responses in ${outputLanguage} language ONLY.\nCharacter names can remain in their original form, but ALL descriptions, situations, worldview, and plot MUST be written in ${outputLanguage}.\nDo NOT write any Korean text except character names.`
        : "";

      // 🌍 V587: 다국어 프롬프트 지원 - 비한국어 사용자를 위해 영어 프롬프트 사용
      const useEnglishPrompt = languageCode && languageCode !== "ko";
      
      // 🌍 V587.1: 영어 장르 힌트
      const genreHintsEn: Record<string, string> = {
        fanfic: 'Create a romantic and emotional atmosphere. Design situations that evoke butterflies and excitement.',
        comedy: 'Create settings where comedic situations naturally arise. Consider scenes with irony and twists.',
        debate: 'Create tense atmosphere where arguments can escalate. Design situations where positions sharply conflict.',
        documentary: 'Create a realistic and in-depth atmosphere. Consider settings suited for interviews or investigations.',
        romance: 'Build romantic tension with heart-fluttering moments and emotional connections between characters.',
        possession: 'Weave past memories and present conflicts harmoniously for possession/reincarnation narratives.',
        regression: 'Create second-chance and revenge/growth narratives typical of regression stories.',
        office: 'Depict delicate workplace relationships and office dynamics.',
        school: 'Capture the excitement and growing pains of youth in a school setting.',
        fantasy: 'Build isekai adventures and magical worldviews.',
        default: 'Design natural and immersive situations with flexibility across genres.'
      };
      const genreHintEn = genreHintsEn[genre || 'default'] || genreHintsEn.default;
      
      // 🌍 V587.1: 영어 전개 방식 지시사항
      const developmentModeInstructionsEn: Record<string, { name: string; instruction: string }> = {
        deepen: {
          name: 'Scene Deepening',
          instruction: 'Maintain time continuity but pause plot progression and focus on description. Maximize sensory and psychological detail.'
        },
        progress: {
          name: 'Situation Progress', 
          instruction: 'Maintain current tension while guiding characters to their next physical action. Escalate from dialogue to action.'
        },
        relocate: {
          name: 'Location Change',
          instruction: 'Reset previous background data and move to a completely new space. Start with fresh atmosphere, lighting, sounds.'
        },
        timeskip: {
          name: 'Time Skip',
          instruction: 'Time warp in the same location. Use phrases like "The next morning...", "Days later...", "A week passed..."'
        },
        event: {
          name: 'Event Occurs',
          instruction: 'Force an external variable, new character, or sudden incident. Create unexpected turns using "Suddenly...", "Just then..."'
        },
        perspective: {
          name: 'Perspective Change',
          instruction: 'Reinterpret the situation through a different character\'s eyes and psychology.'
        },
        conclude: {
          name: 'Scene Conclusion',
          instruction: 'Wrap up the current scene\'s conflict while leaving lingering emotions for the next scene.'
        },
        finale: {
          name: 'Story Finale',
          instruction: 'Resolve all foreshadowing and deliver the final ending. Use phrases like "Years later...", "And so, their story..."'
        }
      };
      const modeConfigEn = developmentModeInstructionsEn[developmentMode || 'deepen'] || developmentModeInstructionsEn.deepen;
      
      // 🌍 V587.1: 영어 브릿지 지시사항
      const sceneBridgeInstructionsEn: Record<string, string> = {
        deepen: 'Maintain same time/location as previous scene while maximizing sensory and psychological depth. No plot progression, focus on the current moment.',
        progress: 'Reflect at least 5 minutes passing since the previous scene. Include physical movement, new topics, or external factors.',
        relocate: 'Leave the previous location completely and move to a new space. Do NOT repeat previous scene\'s location descriptions!',
        timeskip: 'Include time warp phrases like "The next morning...", "Days later..." in the plot. Same location, only time passes.',
        event: 'Design the moment when an unexpected event occurs. Use transition phrases like "Suddenly...", "Just then...", "Unexpectedly..."',
        perspective: 'Reinterpret the same situation from a different character\'s perspective. Use phrases like "Meanwhile...", "From [character]\'s view..."',
        conclude: 'Wrap up the current scene\'s conflict while leaving lingering emotions. Use conclusion phrases.',
        finale: 'Resolve all foreshadowing and deliver the final ending. Use finale phrases like "Years later...", "In the end..."'
      };
      const bridgeInstructionEn = sceneBridgeInstructionsEn[developmentMode || 'deepen'] || sceneBridgeInstructionsEn.deepen;

      const prompt = useEnglishPrompt 
        ? `You are a drama/scenario directing expert.

[⚠️ CRITICAL LANGUAGE REQUIREMENT - READ FIRST]
You MUST write ALL content in ${outputLanguage} language ONLY.
Character names can stay in their original form, but ALL descriptions, situations, worldview, and plot MUST be written in ${outputLanguage}.
This is a strict requirement - do NOT use Korean for any content except character names.

Please recommend settings for a new Scene. Create a "Scene Bridge" that naturally connects with the previous scene.

[🎬 Development Mode: ${modeConfigEn.name}]
${modeConfigEn.instruction}

[🌉 Scene Bridge Instructions]
${bridgeInstructionEn}

[Genre-Specific Direction Hint]
${genreHintEn}

[Participating Characters]
${characterList}

[Genre]
${genre || 'General'}

[Current Context]
${currentContext || 'New scenario start'}

${previousScenesContext ? `[Previous Scene Summary]\n${previousScenesContext}\n` : ''}
${lastSceneEnding}
[This Scene Number]
Scene ${currentSceneNumber || 1}

[This Scene Turn Count]
${targetTokens ? Math.floor(targetTokens / 400) : 10} turns (tokens: ${targetTokens || 4000})

${coreSituation?.trim() ? `[User's Desired Core Situation]\n${coreSituation}` : '[User did not specify core situation - recommend one based on development mode]'}

Based on the above information and the **${modeConfigEn.name}** development mode, recommend the most suitable direction elements in JSON format.
Write ALL content in ${outputLanguage}:

{
  "coreSituation": "The core situation to portray in this Scene (1-2 sentences, reflecting ${modeConfigEn.name} approach, in ${outputLanguage})",
  "time": "Specific time setting",
  "location": "Atmospheric location setting",
  "worldview": "Worldview/atmosphere for this Scene (1-2 sentences, in ${outputLanguage})",
  "plot": "Core plot development for this scene (${modeConfigEn.name} approach, including Scene Bridge phrase, in ${outputLanguage})"
}

⚠️ Reflect the characteristics of **${modeConfigEn.name}** development mode well.
⚠️ Include natural bridge phrases connecting from the previous scene in the plot field.
⚠️ Do not repeat content from previous scenes - present new developments.
⚠️ REMINDER: ALL fields must be written in ${outputLanguage}, NOT Korean.`
        : `당신은 드라마/시나리오 연출 전문가입니다.

새로운 Scene을 위한 설정을 추천해주세요. 이전 씬과 자연스럽게 이어지는 "Scene Bridge"를 만들어야 합니다.

[🎬 전개 방식: ${modeConfig.name}]
${modeConfig.instruction}

[🌉 Scene Bridge 지시사항]
${bridgeInstruction}

${forbiddenSentences}

${narrativeStateConstraints}

[참여 인물]
${characterList}

[장르]
${genre || 'General'}

[장르별 연출 힌트]
${genreHint}

[현재 맥락]
${currentContext || '새로운 시나리오 시작'}

${previousScenesContext ? `[이전 Scene 요약]\n${previousScenesContext}\n` : ''}
${lastSceneEnding}
[이번 Scene 번호]
Scene ${currentSceneNumber || 1}

[이번 Scene 턴 수]
${targetTokens ? Math.floor(targetTokens / 400) : 10}턴 (토큰: ${targetTokens || 4000})

${coreSituation?.trim() ? `[사용자가 원하는 핵심 상황]\n${coreSituation}` : '[사용자가 핵심 상황을 지정하지 않음 - 전개 방식에 맞는 상황 추천]'}

Based on the above information and **${modeConfig.name}** 전개 방식을 바탕으로 recommend the most suitable direction elements in JSON format:

{
  "coreSituation": "이번 Scene에서 연출하고 싶은 핵심 상황 (한두 문장, ${modeConfig.name} 방식 반영, 이전 씬과 중복되지 않게)",
  "time": "구체적인 시간대 ${modeConfig.timeHint}",
  "location": "분위기를 살리는 장소 ${modeConfig.locationHint}",
  "worldview": "이 Scene의 세계관/분위기 설명 (한두 문장)",
  "plot": "이 장면에서 벌어질 핵심 전개 (${modeConfig.name} 방식, Scene Bridge 문구 포함)"
}

⚠️ **${modeConfig.name}** 전개 방식의 특성을 잘 반영하세요.
⚠️ plot 필드에는 이전 씬에서 다음 씬으로 넘어가는 브릿지 문구를 자연스럽게 포함시키세요.
⚠️ 이전 씬의 내용을 그대로 반복하지 말고, 새로운 전개를 제시하세요.`;

      const { GoogleGenerativeAI } = await import('@google/generative-ai');
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
      const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
      
      const result = await model.generateContent(prompt);
      const responseText = result.response.text();
      
      // JSON 추출
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Failed to parse AI recommendation');
      }
      
      const recommendation = JSON.parse(jsonMatch[0]);
      
      console.log(`[🎬 Step 2] AI Recommendation generated (${developmentMode || 'deepen'}):`, {
        coreSituation: recommendation.coreSituation?.substring(0, 30),
        time: recommendation.time?.substring(0, 30),
        location: recommendation.location?.substring(0, 30)
      });

      // 🎬 V540-Final: 토큰 사용량 로깅 (비동기로 DB에 저장)
      try {
        const inputCharCount = JSON.stringify({ coreSituation, characters, genre, currentContext, previousScenes, narrativeState }).length;
        await db.insert(aiUsageLogs).values({
          sessionId: req.body.sessionId || null,
          sceneNumber: currentSceneNumber || 1,
          developmentMode: developmentMode || 'deepen',
          inputCharCount,
          outputTokenCount: result.response.usageMetadata?.candidatesTokenCount || null,
          totalPromptLength: result.response.usageMetadata?.promptTokenCount || null,
          forceMaxTokens: targetTokens,
          adultContent: !!requestAdultContent,
          genre: genre || null,
          model: 'gemini-2.5-flash',
          latencyMs: null,
        });
        console.log('[📊 V540-Final] Usage logged to DB');
      } catch (logError) {
        console.warn('[📊 V540-Final] Usage logging failed:', logError);
      }
      
      res.json(recommendation);
    } catch (error: any) {
      console.error("[🎬 V131.0] Director's Note AI Recommend error:", error);
      // Fallback 응답
      res.json({
        coreSituation: '새로운 전개가 시작된다',
        time: '밤늦게',
        location: '조용한 공간에서',
        worldview: '현실 세계',
        plot: '긴장감 속에 대화가 이어진다'
      });
    }
  });
  
  // 🎬 V108.0: Context Carry-over API - 이전 Scene 배경 지식 생성
  app.post('/api/scene/context', async (req: any, res) => {
    try {
      const { sceneHistory, newSettings } = req.body;
      
      if (!sceneHistory?.length) {
        return res.json({ contextBridge: '' });
      }
      
      // 이전 Scene들의 핵심 정보 수집
      const lastScene = sceneHistory[sceneHistory.length - 1];
      const recentScenes = sceneHistory.slice(-3); // 최근 3개 Scene만 참조
      
      const contextSummary = recentScenes.map((s: any) => 
        `Scene ${s.sceneNumber}: ${s.summary} (핵심갈등: ${s.keyConflict})`
      ).join('\n');
      
      const prompt = `당신은 시나리오 연결 전문가입니다.

[이전 Scene 요약]
${contextSummary}

[마지막 Scene 클리프행어]
${lastScene.cliffhanger}

[새로운 Scene 설정]
- 시간: ${newSettings?.time || '이전과 동일'}
- 장소: ${newSettings?.location || '이전과 동일'}
- 플롯: ${newSettings?.plot || '자연스럽게 이어감'}

이전 이야기와 자연스럽게 연결되도록 새 Scene의 도입부 배경 지식을 2-3문장으로 작성하세요.
인물들의 심리 상태, 갈등의 연속성, 시공간 전환을 자연스럽게 연결해주세요.`;

      const { GoogleGenerativeAI } = await import('@google/generative-ai');
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
      const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
      
      const result = await model.generateContent(prompt);
      const contextBridge = result.response.text();
      
      console.log(`[🎬 V108.0] Context bridge generated for Scene ${sceneHistory.length + 1}`);
      
      res.json({ contextBridge });
    } catch (error: any) {
      console.error("[🎬 V108.0] Context bridge error:", error);
      res.json({ contextBridge: '' });
    }
  });

  // 🎬 VERDICT 시나리오 생성 API - 질문 우선 방식
  // 질문을 분석하여 메인 인물을 추출하고, 다양한 관점의 시나리오를 생성
  // 🎯 Dual-Track: displayTopic (AI Hook for Persona) + searchQuery (Original Title for Search)
  app.post('/api/embed/:embedCode/scenario', async (req: any, res) => {
    try {
      const embedCode = req.params.embedCode;
      const { question, mainCharacter, originalTopic, isFollowUp, isFromSpeakerChip, sourceUrl, languageCode, selectedCountry, displayTopic, searchQuery, newsCardSnapshot, replyTo, clientRequestId, scenarioContext } = req.body;
      
      // 🚨 V146.0: fanficOptions 데이터 도착 확인 (최상단 로깅)
      console.log(`[🚨 DATA_CHECK] fanficOptions:`, scenarioContext?.fanficOptions);
      
      // 🎬 V99.0 + V113.0 + V126.1 + V146.0: Dynamic Context Injection - 시나리오 컨텍스트 로깅
      if (scenarioContext) {
        console.log(`[🎬 V99.0 + V113.0 + V126.1 + V146.0] ScenarioContext received:`, {
          time: scenarioContext.time?.substring(0, 30),
          location: scenarioContext.location?.substring(0, 30),
          worldview: scenarioContext.worldview?.substring(0, 30),
          plot: scenarioContext.plot?.substring(0, 30),
          characters: scenarioContext.characters, // 🎬 V113.0: Character Lockdown
          genre: scenarioContext.genre, // 🎬 V113.0: Character Lockdown
          targetTokens: scenarioContext.targetTokens, // 🎬 V265.0: 토큰 기반 콘텐츠 분량
          fanficOptions: scenarioContext.fanficOptions // 🚨 V146.0: 5-Tier Fanfic Options
        });
        
        // 🎬 V550.0: 컨텍스트 재구성 로깅 - storySoFar (요약) + recentContext (직전 15문장)
        if (scenarioContext.storySoFar || scenarioContext.recentContext) {
          console.log(`[🎬 V550.0] Context Reconstruction:`, {
            storySoFarLength: scenarioContext.storySoFar?.length || 0,
            recentContextLength: scenarioContext.recentContext?.length || 0,
            storySoFarPreview: scenarioContext.storySoFar?.substring(0, 100) || 'N/A',
            recentContextPreview: scenarioContext.recentContext?.substring(0, 100) || 'N/A'
          });
        }
      }
      const authHeader = req.headers.authorization;
      const guestToken = authHeader?.replace('Bearer ', '');
      
      // 📸 뉴스 카드 스냅샷 로깅
      if (newsCardSnapshot) {
        console.log(`[📸 Snapshot] News card snapshot received: viralHook="${(newsCardSnapshot.transformedTitle || '').substring(0, 40)}..."`);
      }
      
      // 🎯 Step 19: Threaded Reply 로깅
      if (replyTo) {
        console.log(`[↩️ Step 19] Threaded Reply: replying to "${replyTo.agentName}" (messageId=${replyTo.messageId})`);
        console.log(`[↩️ Step 19] Original content: "${replyTo.content?.substring(0, 50)}..."`);
      }
      
      // 🎯 Step 83: 뉴스 URL 로깅 (캐시 키로 활용)
      if (sourceUrl) {
        console.log(`[🔗 Step 83] News URL received: "${sourceUrl.substring(0, 80)}..."`);
      }
      
      // 🎯 Dual-Track: Search with Facts, Talk with Attitude
      // displayTopic: AI Hook (provocative) - for UI Title & Chat Persona tone
      // searchQuery: Original RSS Title (factual) - for Google Search accuracy
      if (displayTopic || searchQuery) {
        console.log(`[🎯 Dual-Track] displayTopic: "${displayTopic?.substring(0, 50)}..."`);
        console.log(`[🎯 Dual-Track] searchQuery: "${searchQuery?.substring(0, 50)}..."`);
      }

      if (!question || !question.trim()) {
        return res.status(400).json({ message: "질문 내용이 필요합니다." });
      }
      
      // 🎯 Step 16v2: DEEPDIVE 프리픽스 파싱 (단일 노드 응답용)
      let deepDiveNodeId: string | null = null;
      let cleanQuestion = question.trim();
      const deepDiveMatch = cleanQuestion.match(/^\[DEEPDIVE:(\w+)\]\s*(.+)$/);
      if (deepDiveMatch) {
        deepDiveNodeId = deepDiveMatch[1];
        cleanQuestion = deepDiveMatch[2];
        console.log(`[🎯 Step 16v2] DeepDive detected: nodeId="${deepDiveNodeId}", question="${cleanQuestion}"`);
      }
      
      // 🎯 Step 58: 후속 질문 맥락 유지
      // 후속 질문이면 원래 주제와 결합하여 맥락 있는 질문 생성
      let contextualQuestion = cleanQuestion;
      let followUpContext: { originalTopic: string; followUpQuestion: string } | null = null;
      
      // 🔧 Step 200: Follow-up 검색 쿼리 보존
      // searchQuery가 없는 follow-up 질문은 originalTopic을 검색 쿼리로 사용
      // contextualQuestion은 LLM 프롬프트용, searchQuery는 Google Search용으로 분리
      let effectiveSearchQuery = searchQuery;
      
      // 🎯 Step 203: 추천 질문(isFromSpeakerChip)은 이미 완전한 질문이므로 확장 안함
      // 직접 입력한 후속 질문만 맥락 결합 적용
      if (isFollowUp && originalTopic && !isFromSpeakerChip) {
        followUpContext = {
          originalTopic: originalTopic,
          followUpQuestion: question.trim()
        };
        // 맥락 결합: "BTS 전망" + "민희진의 의견" → "BTS 전망에 대한 민희진의 의견"
        contextualQuestion = `${originalTopic}에 대한 ${question.trim()}`;
        
        // 🔧 Step 200: Follow-up 시 searchQuery가 없으면 originalTopic 사용 (검색 결과 보장)
        if (!effectiveSearchQuery) {
          effectiveSearchQuery = originalTopic;
          console.log(`[🔧 Step 200] Follow-up searchQuery fallback: using originalTopic "${originalTopic.substring(0, 50)}..."`);
        }
        
        console.log(`[🎯 Step 58] Follow-up detected: "${question}" → contextual: "${contextualQuestion}"`);
      } else if (isFromSpeakerChip) {
        // 🎯 Step 203: 추천 질문은 그대로 사용 (LLM이 이미 생성한 완전한 질문)
        console.log(`[🎯 Step 203] Suggested question used as-is (no expansion): "${cleanQuestion.substring(0, 50)}..."`);
        
        // 🔧 Step 200: 추천 질문도 searchQuery가 없으면 originalTopic 사용
        if (!effectiveSearchQuery && originalTopic) {
          effectiveSearchQuery = originalTopic;
          console.log(`[🔧 Step 200] Suggested question searchQuery fallback: using originalTopic "${originalTopic.substring(0, 50)}..."`);
        }
      }

      let groupChatId: number;
      
      // 🎭 게스트 토큰이 있으면 해당 세션의 채팅방 ID 사용
      if (guestToken) {
        const validation = await validateGuestSession(guestToken);
        if (validation.valid && validation.session?.groupChatId) {
          groupChatId = validation.session.groupChatId;
        } else {
          const groupChat = await storage.getGroupChatByEmbedCode(embedCode);
          if (!groupChat) {
            return res.status(404).json({ message: "Embed chat not found" });
          }
          groupChatId = groupChat.id;
        }
      } else {
        const groupChat = await storage.getGroupChatByEmbedCode(embedCode);
        if (!groupChat) {
          return res.status(404).json({ message: "Embed chat not found" });
        }
        groupChatId = groupChat.id;
      }

      // 그룹 채팅 정보 조회
      const groupChatData = await db.select().from(groupChats).where(eq(groupChats.id, groupChatId)).limit(1);
      if (groupChatData.length === 0) {
        return res.status(404).json({ message: "Embed chat not found" });
      }
      const groupChat = groupChatData[0];
      
      if (!groupChat.embedEnabled && !groupChat.callnaskEnabled) {
        return res.status(403).json({ message: "This chat is not embeddable" });
      }
      
      // 📸 뉴스 카드 스냅샷 저장 (첫 질문일 때만, 이미 저장되어 있으면 스킵)
      // 스냅샷은 공유 URL에서 뉴스 업데이트 후에도 원본 컨텍스트 유지하기 위해 사용
      if (newsCardSnapshot && !isFollowUp && !groupChat.newsCardSnapshot) {
        try {
          await storage.updateGroupChat(groupChat.id, {
            newsCardSnapshot: newsCardSnapshot
          });
          console.log(`[📸 Snapshot] ✅ Saved news card snapshot to group chat ${groupChat.id}`);
        } catch (snapshotError) {
          console.error(`[📸 Snapshot] ⚠️ Failed to save snapshot:`, snapshotError);
          // 스냅샷 저장 실패해도 토론은 계속 진행
        }
      }

      // 🎯 Step 212: 사용자 메시지에서 메타데이터 패턴 제거 (Target_Entity, News_Summary, Verdict_Question 등)
      // insightContext가 그대로 질문으로 전달된 경우 정리하여 깔끔한 질문만 표시
      let displayQuestion = cleanQuestion;
      
      // 메타데이터 패턴 감지 및 정리
      if (displayQuestion.includes('Target_Entity:') || displayQuestion.includes('**Target_Entity:**')) {
        // Verdict_Question만 추출 (가장 중요한 질문 부분)
        const verdictMatch = displayQuestion.match(/(?:\*\*)?Verdict[_\s]*Question(?:\*\*)?[:：]\s*(.+?)(?:$|\n)/i);
        if (verdictMatch) {
          displayQuestion = verdictMatch[1].trim();
          console.log(`[🎯 Step 212] Extracted Verdict_Question from metadata: "${displayQuestion.substring(0, 50)}..."`);
        } else {
          // Verdict_Question이 없으면 첫 줄(제목)만 추출
          const firstLine = displayQuestion.split(/Target_Entity:|News_Summary:|Verdict_Question:/i)[0].trim();
          if (firstLine) {
            displayQuestion = firstLine;
            console.log(`[🎯 Step 212] Extracted title from metadata: "${displayQuestion.substring(0, 50)}..."`);
          }
        }
      }
      
      // 🎬 V546.4: coreSituation이 question으로 전달된 경우 사용자 메시지 저장 스킵
      // Director's Note에서 coreSituation만 입력한 경우, 이 텍스트가 화면에 표시되지 않도록 함
      const isCoreSituationAsQuestion = scenarioContext?.coreSituation && 
        displayQuestion.trim() === scenarioContext.coreSituation.trim();
      
      let userMessage: any = null;
      if (!isCoreSituationAsQuestion) {
        // 사용자 질문 메시지 저장 (🎯 Step 16v2: DEEPDIVE 프리픽스 제거된 cleanQuestion 사용)
        userMessage = await storage.createGroupChatMessage({
          groupChatId: groupChatId,
          content: displayQuestion,
          senderId: null,
          senderName: guestToken ? 'Guest' : 'Anonymous',
          agentId: null,
          questionAsked: null,
          analysisResult: null,
          debateMode: null,
          metaPromptSnapshot: null,
          matrixSnapshot: null
        });
      } else {
        console.log(`[🎬 V546.4] Skipping user message save - coreSituation used as question (${displayQuestion.length} chars)`);
      }

      // lastMessageAt 업데이트
      await storage.updateGroupChat(groupChat.id, {
        lastMessageAt: new Date()
      });

      // ═══════════════════════════════════════════════════════════════════════════════
      // 🎯 Step 225: 초기 대화 모드 감지 (캐시 체크 전에 수행)
      // 방금 저장한 userMessage 외에 AI 응답이 없으면 초기 대화
      // ═══════════════════════════════════════════════════════════════════════════════
      let isInitialDebateEarly = false;
      try {
        const existingMessages = await storage.getGroupChatMessages(groupChatId, 50);
        // AI 응답 수 카운트 (agentId가 있거나 senderType이 'agent'인 메시지)
        const aiMessageCount = existingMessages.filter(m => 
          m.agentId !== null || (m as any).senderType === 'agent' || (m as any).senderType === 'assistant'
        ).length;
        isInitialDebateEarly = aiMessageCount === 0 && !replyTo && !deepDiveNodeId;
        console.log(`[🎯 Step 225 EARLY] isInitialDebate=${isInitialDebateEarly} | aiMessageCount=${aiMessageCount} | totalMessages=${existingMessages.length}`);
      } catch (e) {
        console.warn('[🎯 Step 225 EARLY] Failed to check initial debate:', e);
      }
      
      // ═══════════════════════════════════════════════════════════════════════════════
      // 🎭 Step 84 + Step 99: 토론 결과 캐싱 - 캐시 HIT 시 즉시 반환 (타임아웃 및 에러 핸들링 추가)
      // Note: VIP Detection은 generateDebateScenarioStream 내부에서 수행됨 (Step 111)
      // 캐시는 URL/질문 해시 기반으로 24시간 유지, VIP 변경 시 관리자가 수동 삭제
      // ═══════════════════════════════════════════════════════════════════════════════
      let skipCache = isInitialDebateEarly; // 🎯 Step 225: 초기 대화 시 캐시 스킵
      let isUrgent = false; // 🚨 시장 급등/급락 시 "속보" 톤으로 전환
      let anomalyInfo: { ticker: string; status: string; reason: string } | null = null;
      
      // ═══════════════════════════════════════════════════════════════════════════════
      // 🚨 Step 121: Market Anomaly Detection - 급등/급락 시 캐시 무효화
      // SURGE (5%+) 또는 INVERSE (시장 역행 3%+) 감지 시 캐시 무시하고 새로 생성
      // 비용 전략: 정상 시장에선 캐시 활용 (0원), 비상 시에만 LLM 토큰 소비
      // ═══════════════════════════════════════════════════════════════════════════════
      try {
        // marketWatcher dynamic import removed
        const extractTickerFromQuestion = (_q: string): string | null => null;
        const getStockStatus = (_t: string): unknown => null;
        
        // 질문에서 미국 주식 티커 추출 (예: "테슬라 주가 전망" → "TSLA")
        // 🔧 Step 200: Use effectiveSearchQuery for follow-up questions
        const detectedTicker = extractTickerFromQuestion(question.trim()) || 
                               (effectiveSearchQuery ? extractTickerFromQuestion(effectiveSearchQuery) : null);
        
        if (detectedTicker) {
          console.log(`[🚨 Step 121] Detected US stock ticker: ${detectedTicker} from question`);
          
          const stockStatus = await getStockStatus(detectedTicker);
          console.log(`[🚨 Step 121] Stock status for ${detectedTicker}: ${stockStatus.status} (${stockStatus.reason})`);
          
          if (stockStatus.status === 'SURGE' || stockStatus.status === 'INVERSE') {
            skipCache = true;
            isUrgent = true;
            anomalyInfo = {
              ticker: stockStatus.ticker,
              status: stockStatus.status,
              reason: stockStatus.reason
            };
            console.log(`[🚨 Step 121] ⚠️ CACHE BYPASS: ${stockStatus.status} detected for ${detectedTicker} - forcing fresh debate generation`);
          }
        }
      } catch (anomalyError) {
        console.error('[🚨 Step 121] Market anomaly check failed (continuing with cache):', anomalyError);
        // 에러 발생 시 캐시 사용 계속 (안전한 폴백)
      }
      
      try {
        // 🌍 Step 214: Pass languageCode to cache service to prevent cross-language hits
        const cachedDebate = await debateCacheService.get(sourceUrl || null, question.trim(), languageCode);
        
        if (cachedDebate && !isFollowUp && !mainCharacter && !skipCache) {
          console.log(`[🎭 Step 84] ⚡ DEBATE CACHE HIT! ${cachedDebate.turnCount}턴, hits: ${cachedDebate.hitCount}`);
          
          // 🎯 Step 100b Fix: broadcastStreamingChunk + broadcastStreamingComplete 사용으로 동일한 UI 형식 유지
          const { broadcastStreamingChunk, broadcastStreamingComplete, broadcastGroupChatStatus } = await import('./broadcast');
          
          // 캐시된 메시지들을 순차적으로 스트리밍
          const validMessages = cachedDebate.messages.filter((m: any) => m && m.content);
          console.log(`[🎭 Step 84] 유효 메시지: ${validMessages.length}/${cachedDebate.messages.length}`);
          
          // 🔧 Fix: 유효 메시지가 0개면 캐시 무시하고 새로 생성
          if (validMessages.length === 0) {
            console.log(`[🎭 Step 84] ⚠️ Cache corrupted (0 valid messages) - regenerating fresh...`);
            skipCache = true;
          } else {
            // 🎯 Step 100b Fix: 역할별 색상 매핑 (실시간 스트리밍과 동일)
            const roleColors: { [key: string]: string } = {
              'protagonist': '#3B82F6',
              'antagonist': '#EF4444',
              'jester': '#F59E0B',
              'authority': '#8B5CF6'
            };
            
            // 🎯 Step 99: 캐시 스트리밍에 30초 전체 타임아웃 추가
            const CACHE_STREAM_TIMEOUT_MS = 30000;
            const cacheStreamStart = Date.now();
            
            // 🎯 Step 99 v4: 타임아웃 발생 시 부분 결과 반환 (중복 방지)
            let cacheStreamingTimedOut = false;
            let deliveredCount = 0;
            
            // 🎯 Step 100b Fix: 타이핑 시작 알림
            broadcastGroupChatStatus(groupChatId, 'typing_start');
            
            // 유효한 캐시 메시지가 있을 때만 스트리밍
            for (let i = 0; i < validMessages.length; i++) {
              // 🎯 Step 99: 타임아웃 체크 → 부분 결과만 반환 (재생성 시 중복 발생 방지)
              if (Date.now() - cacheStreamStart > CACHE_STREAM_TIMEOUT_MS) {
                console.warn(`[🎭 Step 99] ⚠️ Cache streaming TIMEOUT at turn ${i + 1}/${validMessages.length} - returning partial (${deliveredCount} turns delivered)`);
                cacheStreamingTimedOut = true;
                broadcastGroupChatStatus(groupChatId, 'typing_end');
                break;
              }
              
              const msg = validMessages[i];
              const speakerIcon = msg.speaker_icon || '💬';
              const speakerName = msg.name || '토론자';
              const speakerTitle = msg.speaker_title || '';
              const displayName = speakerTitle ? `${speakerName} (${speakerTitle})` : speakerName;
              
              // 🎯 Step 100b Fix: 라이브 스트리밍과 동일한 VERDICT 형식으로 content 포맷팅
              // 프론트엔드가 **아이콘 이름 (역할)** 형식을 보고 말풍선 스타일로 렌더링함
              const formattedContent = `**${speakerIcon} ${displayName}**\n\n${msg.content || ''}`;
              
              // 메시지 저장
              // 🎯 Step 100b Fix: 첫 번째 메시지에 questionAsked 설정 (speakers API에서 originalQuestion 찾기 위해)
              const savedMessage = await storage.createGroupChatMessage({
                groupChatId: groupChatId,
                content: formattedContent,
                senderId: null,
                senderName: null,
                agentId: msg.agentId || null,
                agentName: `${speakerIcon} ${displayName}`,
                questionAsked: i === 0 ? question.trim() : null, // 첫 번째 메시지에만 질문 저장
                analysisResult: null,
                debateMode: null,
                metaPromptSnapshot: null,
                matrixSnapshot: null,
                sources: msg.sources || null,
                isGrounded: msg.isGrounded || null
              });
              
              // 🎯 Step 100b Fix: broadcastStreamingChunk로 동일한 형식 유지
              const turnId = -100 - i; // 실시간 스트리밍과 동일한 ID 패턴
              broadcastStreamingChunk(groupChatId, {
                agentId: msg.agentId || null,
                agentName: `${speakerIcon} ${displayName}`,
                agentIcon: speakerIcon,
                agentColor: roleColors[msg.role] || '#6B7280',
                partialContent: formattedContent, // VERDICT 형식으로 전송
                userTurnId: turnId
              });
              
              // 🎯 Step 100b Fix: 각 턴에 대해 스트리밍 완료 신호 전송
              broadcastStreamingComplete(groupChatId, {
                agentId: msg.agentId || null,
                agentName: `${speakerIcon} ${displayName}`,
                userTurnId: turnId,
                finalLength: formattedContent.length
              });
              
              // 🎯 Step 99 v4: 전송 완료 카운트 증가
              deliveredCount++;
              
              // 🎯 Step 100d: 캐시 재생 시 1.5초 간격으로 말풍선 표시 (사용자 요청)
              if (i < validMessages.length - 1) {
                await new Promise(r => setTimeout(r, 1500));
              }
            }
            
            // 🎯 Step 100b Fix: 타이핑 종료 알림 (항상 전송)
            broadcastGroupChatStatus(groupChatId, 'typing_end');
            
            // 🎯 Step 160: 캐시된 토론 전송 후 suggested_questions + deep_dive_questions 브로드캐스트
            // 우선순위: cachedDebate → newsCardSnapshot
            const cachedSuggestedQuestions = cachedDebate.suggestedQuestions || 
              (newsCardSnapshot?.suggestedQuestions) || 
              [];
            const cachedDeepDiveQuestions = cachedDebate.deepDiveQuestions || 
              (newsCardSnapshot?.deepDiveQuestions) || 
              [];
            
            if (cachedSuggestedQuestions.length > 0 || cachedDeepDiveQuestions.length > 0) {
              console.log(`[🔮 Step 160] Broadcasting cached questions: ${cachedSuggestedQuestions.length} suggested, ${cachedDeepDiveQuestions.length} deepDive (clientRequestId=${clientRequestId || 'none'})`);
              broadcastGroupChatStatus(groupChatId, 'suggested_questions', {
                questions: cachedSuggestedQuestions,
                deepDiveQuestions: cachedDeepDiveQuestions,
                clientRequestId: clientRequestId || null,
                groupChatId
              });
            } else {
              console.log(`[🔮 Step 160] ⚠️ No suggestedQuestions available for cached debate`);
            }
            
            // 🎯 Step 99 v4: 타임아웃 시에도 부분 결과 반환 (중복 방지)
            if (cacheStreamingTimedOut) {
              console.log(`[🎭 Step 84] ⚠️ Cache streaming partial: ${deliveredCount}/${validMessages.length}턴 delivered before timeout`);
              return res.json({
                success: true,
                cached: true,
                partial: true,
                turnCount: deliveredCount,
                speakers: cachedDebate.speakerNames,
                hitCount: cachedDebate.hitCount,
                poolId: null
              });
            }
            
            console.log(`[🎭 Step 84] ✅ Cached debate delivered: ${validMessages.length}턴`);
            
            return res.json({
              success: true,
              cached: true,
              turnCount: cachedDebate.turnCount,
              speakers: cachedDebate.speakerNames,
              hitCount: cachedDebate.hitCount,
              poolId: null
            });
          }
        }
      } catch (cacheError) {
        console.error(`[🎭 Step 99] ❌ Cache processing ERROR - regenerating fresh:`, cacheError);
        skipCache = true;
      }
      
      // 🎯 Step 99: skipCache가 true면 캐시 무시하고 새로 생성
      if (skipCache) {
        console.log(`[🎭 Step 99] ⏭️ Skipping cache, proceeding with fresh generation`);
      }

      // ═══════════════════════════════════════════════════════════════════════════════
      // 🧠 Step 51: Knowledge Pool 초기화 - Phase 1과 병렬 실행
      // ═══════════════════════════════════════════════════════════════════════════════
      const { 
        initializeKnowledgePool, 
        getKnowledgePool, 
        getPoolAsSearchChunks,
        checkAndPerformDeepSearch,
        canAgentSpeak,
        handleAgentLifecycle,
        checkRepetition,
        deleteKnowledgePool,
        incrementTurnCount,
        shouldTriggerDeepSearch,
        advanceSearchInterval,
        // 🚀 Preemptive Background Search (Step 56)
        initBackgroundSearch,
        triggerImmediateBackgroundSearch,
        checkAndStartPreemptiveSearch,
        performDeepSearchWithPreload,
        getBackgroundSearchStatus,
        // 🎯 Step 59 Fix: Deep Search 리셋
        resetDeepSearchIntervals,
        // 🎯 V89.0: 세션 격리 함수들
        purgeOrphanedPools,
        verifyPoolOwnership,
        findPoolByGroupChatId
      } = await import('./search/knowledgePool');
      
      // 🎭 새 관점 저장소 (Deep Search에서 발견된 관점)
      let discoveredPerspectives: { name: string; role: string; stance: string; evidenceSnippet: string; sourceUrl: string }[] = [];
      
      // 세션별 턴 카운트 관리 (메모리 캐시)
      const sessionTurnKey = `verdict_turn_${groupChatId}`;
      const sessionPoolKey = `verdict_pool_${groupChatId}`;
      
      // @ts-ignore - 글로벌 캐시 사용
      if (!global.verdictSessionCache) {
        // @ts-ignore
        global.verdictSessionCache = new Map<string, any>();
      }
      // @ts-ignore
      const sessionCache = global.verdictSessionCache as Map<string, any>;
      
      // ═══════════════════════════════════════════════════════════════════════════════
      // 🔥 V89.4: Force Destruct - Watch 모드 시작 시 타 세션 pool 선제 삭제
      // poolId 체크 전에 먼저 실행하여 오염된 데이터 완전 제거
      // ═══════════════════════════════════════════════════════════════════════════════
      const purgedCount = purgeOrphanedPools(groupChatId);
      if (purgedCount > 0) {
        console.log(`[🔥 V89.4 FORCE_DESTRUCT] Watch 시작 시 ${purgedCount}개 타 세션 pool 선제 삭제 (currentGroupChatId=${groupChatId})`);
      }
      
      // 현재 세션의 턴 카운트 가져오기 (없으면 0)
      const currentTurnCount = sessionCache.get(sessionTurnKey) || 0;
      const newTurnCount = currentTurnCount + 1;
      sessionCache.set(sessionTurnKey, newTurnCount);
      
      console.log(`[🧠 Step 51] 세션 턴 카운트: ${newTurnCount} (이전: ${currentTurnCount})`);
      
      // 기존 풀 ID 가져오기 (세션 지속)
      let poolId = sessionCache.get(sessionPoolKey);
      
      // 🎯 Step 59 Fix: 사용자가 직접 입력한 질문의 경우에만 Deep Search 리셋
      // 스피커 칩에서 온 질문은 리셋하지 않음 (프로그레시브 검색 유지)
      if (mainCharacter && poolId && !isFromSpeakerChip) {
        console.log(`[🔄 Step 59] User directly typed character "${mainCharacter}" - resetting Deep Search intervals`);
        resetDeepSearchIntervals(poolId);
        // 턴 카운트도 리셋
        sessionCache.set(sessionTurnKey, 0);
      } else if (mainCharacter && isFromSpeakerChip) {
        console.log(`[🔄 Step 59] Speaker chip follow-up for "${mainCharacter}" - preserving Deep Search state`);
      }
      
      // ═══════════════════════════════════════════════════════════════════════════════
      // 🎙️ Step 35 + Step 43: Phase 1 - Anchor Teaser (빠른 응답 + 스트리밍)
      // ═══════════════════════════════════════════════════════════════════════════════
      console.log(`[🎙️ Step 35] Phase 1 시작: Anchor Teaser 생성...`);
      const phase1StartTime = Date.now();
      
      const { generateAnchorTeaser, generateDebateScenario } = await import('./search/searchClient');
      const { broadcastGroupChatMessage, streamTextToClient, broadcastGroupChatStatus } = await import('./broadcast');
      const { fetchCharacterStatementEvidence } = await import('./search/knowledgePool');
      
      // ═══════════════════════════════════════════════════════════════════════════════
      // 🎯 Step 59: Evidence-Gated Casting - 특정 인물 요청 시 증거 검증
      // ═══════════════════════════════════════════════════════════════════════════════
      // 조건: mainCharacter가 명시적으로 제공된 경우 (첫 질문이든 후속 질문이든)
      // 검증 주제: 후속 질문이면 originalTopic, 아니면 현재 question 사용
      const verificationTopic = isFollowUp && originalTopic ? originalTopic : question.trim();
      
      // 🎯 Step 96: 복수형 패턴 감지 - "당사자들", "관계자들" 등 복수 대상 질문
      // 복수형 질문일 경우 특정 인물 증거 검증을 스킵하고 VERDICT 토론 모드로 진행
      const pluralPatterns = [
        '당사자들', '관계자들', '당사자는', '관계자는', '당사자의', '관계자의',
        '양측', '양쪽', '여러', '다양한', '각자', '각각',
        '어떤 입장', '입장은', '입장일까', '입장들', '반응은', '반응들',
        '의견은', '의견들', '생각은', '생각들', '견해는', '견해들'
      ];
      
      const isPluralQuestion = pluralPatterns.some(pattern => question.includes(pattern));
      
      // 🎯 Step 96: 복수형 질문이면 mainCharacter 무시 → VERDICT 토론 모드로 진행
      let effectiveMainCharacter = mainCharacter;
      if (isPluralQuestion && mainCharacter) {
        console.log(`[🎯 Step 96] Plural pattern detected ("${pluralPatterns.find(p => question.includes(p))}") - skipping individual evidence verification for "${mainCharacter}"`);
        effectiveMainCharacter = null;  // VERDICT 토론 모드로 진행
      }
      
      // 🎯 Step 63 Fix: 증거 검증 상태 플래그 (Phase 2에서 확인)
      let evidenceVerificationFailed = false;
      let failedCharacterName = '';
      let failedTopic = '';
      
      // 🎬 V560: 창작 장르에서는 실명 인물 증거 검증 스킵
      const isCreativeGenreForEvidence = isCreativeGenreNormalized(scenarioContext?.genre);
      if (isCreativeGenreForEvidence && effectiveMainCharacter) {
        console.log(`[🎬 V560] Creative genre (${scenarioContext?.genre}) detected - skipping evidence verification for fictional character "${effectiveMainCharacter}"`);
        effectiveMainCharacter = null; // 증거 검증 스킵
      }

      if (effectiveMainCharacter) {
        console.log(`[🎯 Step 59] Specific character requested: "${mainCharacter}" on "${verificationTopic}" (isFollowUp: ${isFollowUp})`);
        
        // 해당 인물이 주제에 대해 실제 발언한 기록이 있는지 검증
        const evidence = await fetchCharacterStatementEvidence(mainCharacter, verificationTopic, poolId);
        
        if (!evidence.hasVerifiedStatement) {
          console.log(`[🎯 Step 59] ❌ No verified statement from "${mainCharacter}" on "${verificationTopic}" - declining`);
          
          // 🎯 Step 63 Fix: 플래그 설정 (Phase 2에서 조기 종료용)
          evidenceVerificationFailed = true;
          failedCharacterName = mainCharacter;
          failedTopic = verificationTopic;
          
          // 🎯 Step 63 + V560: 개선된 SUMMON_FAILED 메시지 형식 (다국어 지원)
          const shortTopic = verificationTopic.length > 30 
            ? verificationTopic.substring(0, 30) + '...' 
            : verificationTopic;
          
          // 🌍 V560: 다국어 거부 메시지
          const declineMessages: Record<string, (name: string, topic: string) => string> = {
            ko: (name, topic) => `${name} 님이 소환에 응하지 않았습니다. (${topic}에 대해 공개적으로 언급하신 내용이 없습니다.)`,
            en: (name, topic) => `${name} did not respond to the summon. (No public statement found about ${topic}.)`,
            jp: (name, topic) => `${name}さんは召喚に応じませんでした。(${topic}についての公的発言が見つかりませんでした。)`,
            es: (name, topic) => `${name} no respondió a la invocación. (No se encontró ninguna declaración pública sobre ${topic}.)`,
            pt: (name, topic) => `${name} não respondeu à convocação. (Nenhuma declaração pública encontrada sobre ${topic}.)`,
            zh: (name, topic) => `${name}没有响应召唤。（未找到关于${topic}的公开发言。）`,
            th: (name, topic) => `${name} ไม่ตอบรับการเรียก (ไม่พบคำแถลงสาธารณะเกี่ยวกับ ${topic})`,
            hi: (name, topic) => `${name} ने बुलावे का जवाब नहीं दिया। (${topic} के बारे में कोई सार्वजनिक बयान नहीं मिला।)`,
            ru: (name, topic) => `${name} не ответил(а) на вызов. (Не найдено публичных заявлений о ${topic}.)`,
            ph: (name, topic) => `${name} did not respond to the summon. (No public statement found about ${topic}.)`,
          };
          const getDeclineMessage = declineMessages[languageCode] || declineMessages['ko'];
          const declineContent = getDeclineMessage(mainCharacter, shortTopic);
          
          // 거부 메시지 저장
          const declineMessage = await storage.createGroupChatMessage({
            groupChatId: groupChatId,
            content: declineContent,
            senderId: null,
            senderName: null,
            agentId: null,
            agentName: '🎙️ 진행자',
            questionAsked: null,
            analysisResult: null,
            debateMode: null,
            metaPromptSnapshot: null,
            matrixSnapshot: null
          });
          
          // 브로드캐스트
          broadcastGroupChatMessage(groupChatId, {
            id: declineMessage.id,
            groupChatId: groupChatId,
            content: declineContent,
            senderId: null,
            senderName: null,
            agentId: null,
            agentName: '🎙️ 진행자',
            createdAt: declineMessage.createdAt
          });
          
          // 성공으로 반환하되, 캐릭터가 거부했음을 표시
          return res.json({
            success: true,
            declined: true,
            declinedCharacter: mainCharacter,
            reason: 'no_verified_statement',
            messageId: declineMessage.id,
            poolId: poolId
          });
        } else {
          console.log(`[🎯 Step 59] ✅ Found ${evidence.evidenceSnippets.length} verified statements from "${mainCharacter}"`);
          // 검증된 증거를 후속 컨텍스트에 추가
          if (followUpContext) {
            (followUpContext as any).verifiedEvidence = evidence.evidenceSnippets.slice(0, 3);
          }
        }
      }
      
      // 🧠 Step 51 + Step 83: Phase 1과 병렬로 Knowledge Pool 초기화 시작
      // 첫 턴이거나 기존 풀이 없으면 새로 생성 (URL 기반 캐싱 지원)
      let knowledgePoolPromise: Promise<any> | null = null;
      if (!poolId || newTurnCount === 1) {
        console.log(`[🧠 Step 51] Knowledge Pool 초기화 시작 (Phase 1과 병렬)${sourceUrl ? ' [URL 기반 캐싱]' : ''}`);
        // 🎯 V89.0: groupChatId 필수 전달 (세션 격리)
        knowledgePoolPromise = initializeKnowledgePool(question.trim(), groupChatId, undefined, sourceUrl).then(result => {
          poolId = result.pool.id;
          sessionCache.set(sessionPoolKey, poolId);
          console.log(`[🧠 Step 51] Knowledge Pool 완료: ${result.totalChunks}개 청크 (${result.searchTimeMs}ms)`);
          return result;
        }).catch(err => {
          console.error(`[🧠 Step 51] Knowledge Pool 초기화 실패:`, err);
          return null;
        });
      }
      
      // 🎬 Step 43: userTurnId 생성 (스트리밍 추적용)
      // 🎬 V546.4: userMessage가 null일 수 있음 (coreSituation 스킵 시)
      const userTurnId = userMessage?.id;
      
      // 🎯 Step 62: 앵커 티저 전에 Evidence 수집 (하이브리드 접근)
      // 시간에 민감한 사실 오류 방지 (예: BTS 재결합 vs 흩어짐)
      console.log(`[🎯 Step 62] Evidence 수집 시작...`);
      let evidenceSnippets: string[] = [];
      
      // Strategy 1: 기존 캐시된 풀이 있으면 즉시 사용 (후속 질문 시)
      if (poolId && !knowledgePoolPromise) {
        try {
          const chunks = getPoolAsSearchChunks(poolId);
          if (chunks && chunks.length > 0) {
            evidenceSnippets = chunks.slice(0, 10).map(c => `[${c.title}] ${c.snippet}`);
            console.log(`[🎯 Step 62] 캐시된 풀 사용: ${evidenceSnippets.length}개 스니펫`);
          }
        } catch (cacheError) {
          console.log(`[🎯 Step 62] 캐시된 풀 접근 실패, 중립 표현 진행`);
        }
      }
      // Strategy 2: 새 풀이 초기화 중이면 짧은 대기 후 타임아웃
      else if (knowledgePoolPromise) {
        try {
          const EVIDENCE_TIMEOUT_MS = 3000; // 3초 타임아웃 (빠른 응답 우선)
          const timeoutPromise = new Promise<null>((resolve) => {
            setTimeout(() => resolve(null), EVIDENCE_TIMEOUT_MS);
          });
          
          const poolResult = await Promise.race([knowledgePoolPromise, timeoutPromise]);
          if (poolResult && poolResult.pool && poolResult.pool.id) {
            const chunks = getPoolAsSearchChunks(poolResult.pool.id);
            evidenceSnippets = chunks.slice(0, 10).map(c => `[${c.title}] ${c.snippet}`);
            console.log(`[🎯 Step 62] Evidence 수집 완료: ${evidenceSnippets.length}개 스니펫`);
          } else {
            console.log(`[🎯 Step 62] Evidence 수집 타임아웃 - 중립 표현으로 진행`);
          }
        } catch (evidenceError) {
          console.error(`[🎯 Step 62] Evidence 수집 실패:`, evidenceError);
        }
      } else {
        console.log(`[🎯 Step 62] 풀 없음 - 중립 표현으로 진행`);
      }
      
      let anchorTeaser;
      
      // 🎯 Step 209 + Step 212: newsCardSnapshot에서 배경 요약 추출하여 앵커 티저로 사용
      // 클라이언트 context briefing과 중복 방지 - DB 배경 요약이 있으면 LLM 호출 건너뛰기
      // 🎯 Step 212: insightContext에 메타데이터가 포함된 경우 News_Summary만 추출
      let rawBackgroundSummary = newsCardSnapshot?.insightContext || newsCardSnapshot?.summary || 
        (newsCardSnapshot?.briefingA || newsCardSnapshot?.briefingB 
          ? `${newsCardSnapshot.briefingA ? `찬성: ${newsCardSnapshot.briefingA}` : ''}${newsCardSnapshot.briefingA && newsCardSnapshot.briefingB ? ' | ' : ''}${newsCardSnapshot.briefingB ? `반대: ${newsCardSnapshot.briefingB}` : ''}`
          : null);
      
      // 🎯 Step 212: insightContext에서 News_Summary 부분만 추출
      let dbBackgroundSummary = rawBackgroundSummary;
      if (rawBackgroundSummary && (rawBackgroundSummary.includes('Target_Entity:') || rawBackgroundSummary.includes('**Target_Entity:**'))) {
        // News_Summary 부분 추출
        const summaryMatch = rawBackgroundSummary.match(/(?:\*\*)?News[_\s]*Summary(?:\*\*)?[:：]\s*(.+?)(?=\s*(?:\*\*)?Verdict[_\s]*Question|\s*$)/i);
        if (summaryMatch) {
          dbBackgroundSummary = summaryMatch[1].trim();
          console.log(`[🎯 Step 212] Extracted News_Summary for anchor teaser: "${dbBackgroundSummary.substring(0, 50)}..."`);
        } else {
          // News_Summary가 없으면 첫 줄(제목)만 사용
          const firstLine = rawBackgroundSummary.split(/Target_Entity:|News_Summary:|Verdict_Question:/i)[0].trim();
          if (firstLine) {
            dbBackgroundSummary = firstLine;
            console.log(`[🎯 Step 212] Extracted title for anchor teaser: "${dbBackgroundSummary.substring(0, 50)}..."`);
          }
        }
      }
      
      // 🎯 Step 209 v2: 뉴스 카드 첫 턴에서 배경 요약 처리
      // - DB 배경 요약이 있으면 사용 (중복 방지)
      // - DB 배경 요약이 없고 뉴스 카드 첫 턴이면 앵커 티저 건너뛰기 (LLM이 질문 반복하는 것 방지)
      // - 일반 질문이나 후속 질문이면 기존 LLM 로직 사용
      const isFirstNewsCardTurn = newsCardSnapshot && !isFollowUp;
      
      if (dbBackgroundSummary && !isFollowUp) {
        // DB에 배경 요약이 있으면 그대로 사용 (LLM 호출 절약 + 중복 방지)
        console.log(`[🎯 Step 209] DB 배경 요약 사용: ${dbBackgroundSummary.substring(0, 50)}...`);
        const isKorean = (languageCode || 'ko') === 'ko';
        anchorTeaser = {
          summary: dbBackgroundSummary,
          teaser: isKorean ? '관계자들의 입장을 들어보겠습니다.' : "Let's hear from the stakeholders.",
          detectedFigures: [],
          isKnownFigures: false
        };
      } else if (isFirstNewsCardTurn) {
        // 🎯 Step 209 v2: 뉴스 카드 첫 턴인데 배경 요약이 없으면 앵커 티저 건너뛰기
        // LLM이 질문을 반복해서 중복 표시되는 문제 방지
        console.log(`[🎯 Step 209] 뉴스 카드 첫 턴 - DB 배경 요약 없음, 앵커 티저 건너뛰기`);
        anchorTeaser = null; // 앵커 티저 건너뛰기
      } else {
        try {
          // 🎯 Step 58 + Step 62 + Step 91: 후속 질문 맥락 + 증거 스니펫 + 언어 코드 전달
          anchorTeaser = await generateAnchorTeaser(contextualQuestion, followUpContext, evidenceSnippets, languageCode || 'ko');
        } catch (error) {
          console.error('[🎙️ Step 35] Anchor Teaser 생성 실패, 폴백 사용:', error);
          // [Step 39 + Step 91] 폴백도 자연스러운 호스트 스타일로 (로컬라이즈 지원)
          const isKorean = (languageCode || 'ko') === 'ko';
          let fallbackSummary: string;
          let fallbackTeaser: string;
          if (followUpContext) {
            fallbackSummary = isKorean 
              ? `${followUpContext.originalTopic}에 대해 이야기했는데요, ${followUpContext.followUpQuestion}도 궁금하시죠?`
              : `We were discussing ${followUpContext.originalTopic}, and now you're curious about ${followUpContext.followUpQuestion}?`;
            fallbackTeaser = '';
          } else {
            const shortQ = question.trim().length > 30 ? question.trim().substring(0, 30) + '...' : question.trim();
            fallbackSummary = isKorean 
              ? `오늘 주제 장난 아니네요! ${shortQ} 관련해서 의견이 분분한데요. 어떤 시각들이 있는지 들어볼까요?`
              : `Today's topic is no joke! There are diverse opinions about ${shortQ}. Let's hear different perspectives!`;
            fallbackTeaser = isKorean 
              ? '전문가들 모셔서 직접 들어보겠습니다!'
              : "Let's hear directly from the experts!";
          }
          anchorTeaser = {
            summary: fallbackSummary,
            teaser: fallbackTeaser,
            detectedFigures: [],
            isKnownFigures: false
          };
        }
      }
      
      const phase1Elapsed = Date.now() - phase1StartTime;
      console.log(`[🎙️ Step 35] Phase 1 완료 (${phase1Elapsed}ms)`);
      
      // 🎯 Step 225 Fix: 앵커 티저 완전 제거 - 질문 → 요약 → 찬성발언 → 반대발언 순서 보장
      // 앵커 티저는 더 이상 UI에 표시하지 않음 (사용자 요청)
      console.log(`[🎯 Step 225] 앵커 티저 건너뛰기 - 질문 → 요약 → 토론 순서 보장`);
      
      // 🚀 Step 95: 앵커 메시지 후 딜레이 최소화
      // 기존: 1초 대기 → 변경: 300ms (자연스러운 전환용)
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // 🎬 Step 43: Phase 2 로딩 인디케이터 (Bridge)
      broadcastGroupChatStatus(groupChatId, 'typing_start', {
        name: '전문가 패널',
        icon: '👥',
        backgroundColor: '#4B5563'
      });

      // ═══════════════════════════════════════════════════════════════════════════════
      // 🎬 Step 35: Phase 2 - 백그라운드에서 Multi-turn Debate 시나리오 생성
      // ═══════════════════════════════════════════════════════════════════════════════
      setImmediate(async () => {
        try {
          // 🎯 Step 63 Fix: 증거 검증 실패 시 Phase 2 조기 종료
          if (evidenceVerificationFailed) {
            console.log(`[🎯 Step 63] ⛔ Phase 2 스킵 - 증거 검증 실패: "${failedCharacterName}" on "${failedTopic}"`);
            broadcastGroupChatStatus(groupChatId, 'typing_end');
            return; // Phase 2 완전 종료
          }
          
          console.log(`[🎭 VERDICT DEBATE] Phase 2 시나리오 생성 시작: question="${question.trim()}"`);
          
          // 🧠 Step 51: Knowledge Pool 완료 대기 (병렬 실행 결과)
          let knowledgeContext: string[] = [];
          let activePoolId: string | null = null;
          
          if (knowledgePoolPromise) {
            try {
              const poolResult = await knowledgePoolPromise;
              if (poolResult && poolResult.pool && poolResult.pool.id) {
                const resultPoolId: string = poolResult.pool.id;
                activePoolId = resultPoolId;
                const chunks = getPoolAsSearchChunks(resultPoolId);
                knowledgeContext = chunks.slice(0, 15).map(c => `[${c.title}] ${c.snippet}`);
                console.log(`[🧠 Step 51] Knowledge Pool 준비 완료: poolId=${resultPoolId}, ${knowledgeContext.length}개 청크`);
              } else {
                console.warn(`[🧠 Step 51] Knowledge Pool 초기화 결과 없음 - Native Search로 진행`);
              }
            } catch (poolError) {
              console.error(`[🧠 Step 51] Knowledge Pool 대기 중 오류:`, poolError);
              activePoolId = null;
            }
          } else if (poolId) {
            // 기존 세션에서 poolId가 있는 경우
            const existingPoolId: string = poolId;
            
            // 🔒 V89.3: 세션 격리 검증 - poolId가 현재 groupChatId에 속하는지 확인
            const isOwnershipValid = verifyPoolOwnership(existingPoolId, groupChatId);
            if (isOwnershipValid) {
              activePoolId = existingPoolId;
              const pool = getKnowledgePool(existingPoolId);
              if (pool) {
                const chunks = getPoolAsSearchChunks(existingPoolId);
                knowledgeContext = chunks.slice(0, 15).map(c => `[${c.title}] ${c.snippet}`);
                console.log(`[🧠 Step 51] 기존 Knowledge Pool 사용: poolId=${existingPoolId}, ${knowledgeContext.length}개 청크`);
              }
            } else {
              // 🚨 V89.3: 세션 불일치 - 오염된 pool 무시하고 새로 시작
              console.warn(`[🚨 V89.3 SESSION_ISOLATION] Pool ownership mismatch! poolId=${existingPoolId} does not belong to groupChatId=${groupChatId}. Ignoring contaminated pool.`);
              sessionCache.delete(sessionPoolKey); // 오염된 poolId 삭제
              activePoolId = null;
            }
          }
          
          // 🧠 Step 51: 질문마다 pool.turnCount 증가 (한 번만)
          // 이 카운트는 cooldown 로직에 사용됨
          if (activePoolId) {
            incrementTurnCount(activePoolId);
          }
          
          // 🧠 Step 51: Fast Mode vs Deep Search Mode 결정
          // 🔍 지수적 간격: 2턴 → 6턴(+4) → 14턴(+8) → 30턴(+16) ...
          if (activePoolId) {
            // 🚀 Step 56: Initialize background search state
            initBackgroundSearch(activePoolId);
            
            // 지수적 간격 기반 Deep Search 트리거 결정
            const shouldDeepSearch = shouldTriggerDeepSearch(activePoolId);
            
            if (shouldDeepSearch) {
              console.log(`[🧠 Step 51] 🔍 Deep Search Mode 트리거 (질문 ${newTurnCount}번째, 지수적 간격)`);
              
              // 🚀 Step 56: Use preemptive search with preloaded results
              const deepSearchResult = await performDeepSearchWithPreload(
                activePoolId,
                'VERDICT',
                question.trim()
              );
              
              if (deepSearchResult.wasPreloaded) {
                console.log(`[🚀 Step 56] ⚡ Preloaded 결과 사용! (대기 시간: 0초)`);
              }
              
              if (deepSearchResult.newChunks.length > 0) {
                const newChunkTexts = deepSearchResult.newChunks.slice(0, 8).map(c => `[NEW] [${c.title}] ${c.snippet}`);
                knowledgeContext = [...newChunkTexts, ...knowledgeContext.slice(0, 10)];
                console.log(`[🧠 Step 51] Deep Search 완료: ${deepSearchResult.newChunks.length}개 새 청크 추가`);
              }
              
              // 🎭 새 관점 누적 저장 (여러 deep search에서 발견된 관점들 모두 유지)
              if (deepSearchResult.perspectiveSeeds && deepSearchResult.perspectiveSeeds.length > 0) {
                // 기존 관점과 중복되지 않는 새 관점만 추가
                const existingNames = new Set(discoveredPerspectives.map(p => p.name));
                const newPerspectives = deepSearchResult.perspectiveSeeds.filter(p => !existingNames.has(p.name));
                discoveredPerspectives = [...discoveredPerspectives, ...newPerspectives];
                console.log(`[🎭 Step 51] ${newPerspectives.length}개 새 관점 추가 (누적: ${discoveredPerspectives.length}개) - 토론에 주입 예정`);
              }
              
              // Note: advanceSearchInterval is now called inside performDeepSearchWithPreload
            } else {
              console.log(`[🧠 Step 51] ⚡ Fast Mode (질문 ${newTurnCount}번째) - Knowledge Pool만 사용`);
              
              // 🚀 Step 56: Check and start preemptive search for next interval
              checkAndStartPreemptiveSearch(activePoolId, question.trim());
            }
          } else {
            console.log(`[🧠 Step 51] ⚠️ No active pool - Native Google Search만 사용`);
          }
          
          // 🔄 Context Amnesia Fix v3: 이전 대화 히스토리 가져오기
          // ⚠️ 보수적 역할 판별: 명확히 user인 경우만 user, 나머지는 모두 assistant (토론 컨텍스트에 적합)
          let conversationHistory: { role: 'user' | 'assistant'; content: string; speaker?: string }[] = [];
          try {
            const previousMessages = await storage.getGroupChatMessages(groupChatId, 20);
            conversationHistory = previousMessages
              .filter(m => m.content && m.content.trim())
              .filter(m => {
                // system 메시지 및 내부 브로드캐스트 제외
                const senderType = (m as any).senderType;
                const content = m.content.toLowerCase();
                
                // system 타입 제외
                if (senderType === 'system') return false;
                
                // 시스템 상태 메시지 패턴 제외 (Knowledge Pool, 로딩 등)
                if (content.includes('[knowledge pool]') || 
                    content.includes('[🧠') || 
                    content.includes('typing_start') ||
                    content.includes('typing_end')) {
                  return false;
                }
                
                return true;
              })
              .slice(-3) // 최근 3개 메시지만 (토큰 절약)
              .map(m => {
                // 🔄 Fix v3: 보수적 역할 판별 - 명확히 user인 경우만 user
                // user 조건: senderType === 'user' AND (senderName 존재 OR senderId 존재) AND agentName 없음
                // 그 외 모든 경우: assistant (토론 컨텍스트에서 안전)
                const senderType = (m as any).senderType;
                const hasSenderName = !!(m.senderName && m.senderName.trim());
                const hasSenderId = !!(m.senderId);
                const hasAgentName = !!(m.agentName);
                const hasAgentId = !!(m.agentId);
                
                // 명확히 user인 경우:
                // 1) senderType이 명시적으로 'user'이고
                // 2) senderName 또는 senderId가 있고
                // 3) agentName이 없는 경우
                const isConfirmedUser = (
                  senderType === 'user' &&
                  (hasSenderName || hasSenderId) &&
                  !hasAgentName &&
                  !hasAgentId
                );
                
                const role = isConfirmedUser ? 'user' as const : 'assistant' as const;
                const speaker = m.agentName || m.senderName || (isConfirmedUser ? '사용자' : 'AI');
                
                return {
                  role,
                  content: m.content,
                  speaker
                };
              });
            
            if (conversationHistory.length > 0) {
              const userCount = conversationHistory.filter(h => h.role === 'user').length;
              const assistantCount = conversationHistory.filter(h => h.role === 'assistant').length;
              console.log(`[🔄 CONTEXT FIX v3] 대화 히스토리 ${conversationHistory.length}개 턴 수집 (user: ${userCount}, assistant: ${assistantCount})`);
            }
          } catch (historyError) {
            console.warn(`[🔄 CONTEXT FIX] 대화 히스토리 가져오기 실패:`, historyError);
          }
          
          // 🎭 새 관점을 Knowledge Context에 주입 (토론에서 새 캐릭터로 등장)
          if (discoveredPerspectives.length > 0) {
            const perspectiveContext = discoveredPerspectives.map(p => 
              `[NEW PERSPECTIVE] ${p.name} (${p.role}, ${p.stance}): ${p.evidenceSnippet}`
            );
            knowledgeContext = [...perspectiveContext, ...knowledgeContext];
            console.log(`[🎭 Perspective Injection] ${discoveredPerspectives.length}개 새 관점을 토론 컨텍스트에 주입`);
          }
          
          // ═══════════════════════════════════════════════════════════════════════════════
          // 🚀 Step 100: Native Streaming - Gemini streamGenerateContent 사용
          // 첫 토큰이 2초 내에 나타나도록 함
          // ═══════════════════════════════════════════════════════════════════════════════
          const { generateDebateScenarioStream, generateDebateScenario } = await import('./search/searchClient');
          const { broadcastStreamingChunk } = await import('./broadcast');
          
          // ═══════════════════════════════════════════════════════════════════════════════
          // 🔒 V89.4: Language Lock - 세션 첫 질문 언어를 저장하고 이후 강제 적용
          // 문제: 영어 질문 → 한국어 응답 혼용 (Objective Summary 등에서 언어 전환)
          // 해결: 첫 질문 언어를 세션에 저장, 이후 모든 응답에 동일 언어 강제
          // ═══════════════════════════════════════════════════════════════════════════════
          const sessionLanguageKey = `verdict_lang_${groupChatId}`;
          // 🌍 V530.1: selectedCountry 기반 언어 결정 (최우선)
          const countryDerivedLang = deriveLanguageFromCountry(selectedCountry);
          let effectiveLanguageCode = countryDerivedLang || normalizeLanguageCode(languageCode || 'ko'); // V530.1: selectedCountry > languageCode > ko
          console.log(`[🌍 V530.5 DEBUG] selectedCountry="${selectedCountry}", languageCode="${languageCode}", countryDerivedLang="${countryDerivedLang}"`);
          
          // 🔄 V89.4: 새 대화 시작 시 언어 잠금 리셋 (이전 세션 언어 오염 방지)
          if (isInitialDebateEarly) {
            const previousLang = sessionCache.get(sessionLanguageKey);
            if (previousLang) {
              sessionCache.delete(sessionLanguageKey);
              console.log(`[🔄 V89.4 LANGUAGE_RESET] 새 대화 시작 - 이전 언어 잠금 리셋 (was: ${previousLang})`);
            }
          }
          
          // 세션에 저장된 언어가 있는지 확인
          const lockedLanguage = sessionCache.get(sessionLanguageKey) as string | undefined;
          
          // 🎬 V545.2: 창작 장르에서는 명시적 languageCode(= storyLanguage)가 국가 언어보다 우선
          // isCreativeGenreNormalized()를 사용하여 한국어/영어 장르 모두 처리 (예: '로맨스', 'romance')
          const isCreativeGenreForLang = isCreativeGenreNormalized(scenarioContext?.genre);
          const hasExplicitLanguageCode = languageCode && languageCode.trim() !== '';
          
          if (isCreativeGenreForLang && hasExplicitLanguageCode) {
            // 🌐 V545.2: 창작 장르에서는 storyLanguage(= languageCode)가 최우선
            effectiveLanguageCode = normalizeLanguageCode(languageCode);
            console.log(`[🌐 V545.2 STORY_LANGUAGE_PRIORITY] 창작 장르 (${scenarioContext?.genre}) - storyLanguage 우선: ${effectiveLanguageCode} (languageCode=${languageCode}, 국가=${selectedCountry})`);
          } else if (countryDerivedLang) {
            // 🌍 V530.2: selectedCountry 기반 언어가 있으면 LANGUAGE_LOCK 우회
            effectiveLanguageCode = countryDerivedLang;
            console.log(`[🌍 V530.2 COUNTRY_PRIORITY] 국가 기반 언어 우선 적용: ${effectiveLanguageCode} (selectedCountry: ${selectedCountry})`);
          } else if (lockedLanguage) {
            // 🔒 기존 세션 언어 사용 (Language Lock 활성)
            effectiveLanguageCode = lockedLanguage;
            console.log(`[🔒 V89.4 LANGUAGE_LOCK] 세션 언어 잠금 적용: ${effectiveLanguageCode} (첫 질문에서 감지됨)`);
          } else {
            // 첫 질문 - 언어 감지 후 세션에 저장
            try {
              const langDetectResult = await detectLanguage(question.trim());
              const detectedLang = langDetectResult?.language;
              const confidence = langDetectResult?.confidence || 0;
              
              if (detectedLang && confidence >= 0.5) {
                const normalizedLang = detectedLang.toLowerCase().split(/[\s\(\-]/)[0].trim();
                
                const langMap: Record<string, string> = {
                  'english': 'en', 'en': 'en',
                  'korean': 'ko', 'ko': 'ko', '한국어': 'ko',
                  'japanese': 'ja', 'ja': 'ja', '日本語': 'ja',
                  'chinese': 'zh', 'zh': 'zh', '中文': 'zh',
                  'german': 'de', 'de': 'de',
                  'french': 'fr', 'fr': 'fr',
                  'spanish': 'es', 'es': 'es'
                };
                
                effectiveLanguageCode = langMap[normalizedLang] || normalizedLang;
                console.log(`[🌍 V89.4] 첫 질문 언어 감지: ${detectedLang} → ${effectiveLanguageCode} (신뢰도: ${confidence})`);
              } else {
                effectiveLanguageCode = languageCode || 'ko';
                console.log(`[🌍 V89.4] 언어 감지 신뢰도 낮음 (${confidence}), fallback: ${effectiveLanguageCode}`);
              }
            } catch (langDetectError) {
              effectiveLanguageCode = languageCode || 'ko';
              console.warn(`[🌍 V89.4] 언어 감지 에러, fallback: ${effectiveLanguageCode}`, langDetectError);
            }
            
            // 최종 검증: 지원되는 언어 코드인지 확인
            const supportedCodes = ['ko', 'en', 'ja', 'zh', 'de', 'fr', 'es'];
            if (!supportedCodes.includes(effectiveLanguageCode)) {
              console.warn(`[🌍 V89.4] 지원되지 않는 언어 코드 "${effectiveLanguageCode}", fallback to ko`);
              effectiveLanguageCode = 'ko';
            }
            
            // 🔒 세션에 언어 잠금 저장
            sessionCache.set(sessionLanguageKey, effectiveLanguageCode);
            console.log(`[🔒 V89.4 LANGUAGE_LOCK] 세션 언어 잠금 설정: ${effectiveLanguageCode} (이후 모든 응답에 적용)`);
          }
          
          console.log(`[🔒 V89.4] 최종 응답 언어: ${effectiveLanguageCode}`);
          
          // 🎯 Step 225: 초기 대화 모드 - isInitialDebateEarly 사용 (캐시 체크 전에 이미 계산됨)
          const isInitialDebate = isInitialDebateEarly;
          
          // 🔒 CONTEXT_ISOLATION: isInitialDebate=true면 conversationHistory 강제 초기화 (컨텍스트 오염 방지)
          const historyLenBefore = conversationHistory.length;
          if (isInitialDebate) {
            conversationHistory = []; // 1차 차단: 새 토론 시작 시 이전 대화 완전 격리
          }
          console.log(`[🔒 CONTEXT_ISOLATION] INITIAL_DEBATE=${isInitialDebate} HISTORY_LEN=${conversationHistory.length} (before=${historyLenBefore})`);
          
          console.log(`[🎯 Non-Streaming Mode] 비스트리밍 JSON 응답 모드`);
          
          // 타이핑 시작 알림
          broadcastGroupChatStatus(groupChatId, 'typing_start');
          
          let debateScenario: any;
          
          const debateStartTime = Date.now();
          
          // 🎯 V50.0: 재시도 로직 래퍼 (4턴 미만 시 1회 재시도)
          const MAX_RETRIES = 1;
          let retryCount = 0;
          
          while (retryCount <= MAX_RETRIES) {
            try {
              // 🎯 비스트리밍 방식: generateDebateScenario로 완성된 JSON 응답 받기
              debateScenario = await generateDebateScenario(
                contextualQuestion,
                knowledgeContext.length > 0 ? knowledgeContext : undefined,
                conversationHistory.length > 0 ? conversationHistory : undefined,
                { 
                  languageCode: effectiveLanguageCode,
                  searchQuery: effectiveSearchQuery || undefined,
                  displayTopic: displayTopic || undefined,
                  isUrgent,
                  anomalyInfo,
                  deepDiveNodeId: deepDiveNodeId || undefined,
                  replyTo: replyTo || undefined,
                  newsTitle: newsCardSnapshot?.title || newsCardSnapshot?.searchQuery || undefined,
                  newsPubDate: newsCardSnapshot?.pubDate || undefined,
                  isInitialDebate,
                  scenarioContext: scenarioContext || undefined, // 🎬 V99.0: Dynamic Context Injection
                  // 🎬 V620.2: 창작 모드 실시간 스트리밍 - 청크를 클라이언트에 즉시 전송
                  onChunk: isCreativeGenreNormalized(scenarioContext?.genre) 
                    ? (chunk: string) => broadcastStreamingChunk(groupChatId, chunk)
                    : undefined,
                  forceMaxTokens: (() => {
                    // 🎬 V540-Final: 토큰 예산 동적 관리 - 누적 보너스 + 전개 모드 버퍼
                    // 원칙: 절대 최소값 + 보너스로 항상 충분한 신규 토큰 보장
                    const userTargetTokens = scenarioContext?.targetTokens || 4000;
                    
                    // 씬 수에 따른 누적 보너스 (프롬프트 크기 비례)
                    const sceneCount = (scenarioContext?.previousScenes || []).length;
                    
                    // 씬 기반 누적 보너스 (절대 최소값에 추가됨):
                    // - 0-2씬: +0
                    // - 3-5씬: +600
                    // - 6-8씬: +1200
                    // - 9씬 이상: +1800
                    let sceneBonus = 0;
                    if (sceneCount >= 9) {
                      sceneBonus = 1800;
                    } else if (sceneCount >= 6) {
                      sceneBonus = 1200;
                    } else if (sceneCount >= 3) {
                      sceneBonus = 600;
                    }
                    
                    // 성인향 콘텐츠 보너스 (V300 감각 묘사 300% 강화 대응)
                    const adultBonus = scenarioContext?.adultContent ? 600 : 0;
                    
                    // 🎬 V540-Final: 전개 모드 보너스 (장면 심화/상황 진전 시 1.5배 버퍼)
                    // deepen(장면 심화), progress(상황 진전)은 감각 묘사가 많아 추가 토큰 필요
                    const developmentMode = scenarioContext?.developmentMode || 'deepen';
                    const intensiveModes = ['deepen', 'progress'];
                    const modeBonus = intensiveModes.includes(developmentMode) ? Math.round(userTargetTokens * 0.5) : 0;
                    
                    // 절대 최소값 (바닥값 - 어떤 경우에도 이 이하로 내려가지 않음)
                    // Medium 모드: 최소 4500 토큰 기반
                    // Maximum 모드: 최소 6000 토큰 기반
                    // scenarioContext 없으면 보수적으로 5500 사용
                    const baseMinimum = !scenarioContext ? 5500 : (userTargetTokens >= 6000 ? 6000 : 4500);
                    
                    // 최종 계산: 절대 최소값 + 씬 보너스 + 성인향 보너스 + 전개 모드 보너스
                    const totalWithBonus = baseMinimum + sceneBonus + adultBonus + modeBonus;
                    
                    // 사용자가 더 높은 토큰을 요청한 경우 그것도 반영
                    const finalTokens = Math.max(userTargetTokens, totalWithBonus);
                    
                    console.log(`[🎬 V540-Final Token Budget] target=${userTargetTokens}, scenes=${sceneCount}, mode=${developmentMode}, base=${baseMinimum}, +scene=${sceneBonus}, +adult=${adultBonus}, +mode=${modeBonus}, final=${finalTokens}`);
                    return Math.min(finalTokens, 12000);
                  })()
                }
              );
              break; // 성공 시 루프 탈출
            } catch (err: any) {
              if (err.message?.includes('RETRY_NEEDED') && retryCount < MAX_RETRIES) {
                retryCount++;
                console.log(`[🔄 V50.0] 재시도 ${retryCount}/${MAX_RETRIES} - 턴 수 부족으로 재생성 시도...`);
                continue;
              }
              throw err; // 다른 에러 또는 재시도 소진 시 상위로 전파
            }
          }
          
          const debateElapsed = Date.now() - debateStartTime;
          console.log(`[✅ Non-Streaming] 토론 시나리오 생성 완료 - ${debateScenario.turns?.length || 0}턴 (${debateElapsed}ms, retries: ${retryCount})`)
          
          // 🔒 CONTEXT_ISOLATION: CAST 검증 로그 - 첫 2명 화자 확인 (컨텍스트 오염 여부 증명)
          const castNames = debateScenario.turns?.slice(0, 2).map((t: any) => t.name).filter(Boolean) || [];
          console.log(`[🔒 CONTEXT_ISOLATION] CAST=[${castNames.join(', ')}] INITIAL_DEBATE=${isInitialDebate} QUESTION="${contextualQuestion.slice(0, 50)}..."`);
          
          // 🎯 Step 63: 후속 질문에서 특정 인물만 요청한 경우 필터링
          // "민희진 대표는 어떻게 생각해?" 같은 질문에서 민희진만 응답
          // 🎬 V536.8: 창작 장르 바이패스 - 로맨스, 오피스물 등에서는 필터링 건너뛰기
          const isCreativeGenreForFiltering = isCreativeGenreNormalized(scenarioContext?.genre);
          if (isCreativeGenreForFiltering) {
            console.log(`[🎬 V536.8 CREATIVE BYPASS] 창작 장르 (${scenarioContext?.genre}) - Step 63 후속 질문 필터링 스킵`);
          } else if (isFollowUp && mainCharacter) {
            const cleanMainChar = mainCharacter.replace(/[님씨대표]$/g, '').trim().toLowerCase();
            const beforeCount = debateScenario.turns.length;
            
            debateScenario.turns = debateScenario.turns.filter((turn: any) => {
              if (!turn.name) return false;
              const turnName = turn.name.toLowerCase();
              // 이름이 mainCharacter를 포함하거나 mainCharacter가 이름을 포함하면 매칭
              return turnName.includes(cleanMainChar) || cleanMainChar.includes(turnName.replace(/[님씨대표]/g, '').trim());
            });
            
            console.log(`[🎯 Step 63] 후속 질문 필터링: "${mainCharacter}" → ${beforeCount}개 → ${debateScenario.turns.length}개 턴`);
            
            // 필터링 후 턴이 없으면 - 이미 SUMMON_FAILED 되어야 했는데 통과한 경우
            if (debateScenario.turns.length === 0) {
              console.warn(`[🎯 Step 63] ⚠️ 필터링 후 턴 없음 - 시나리오에서 "${mainCharacter}" 찾지 못함`);
            }
          }
          
          // 🎯 Step 111: 주식/금융 토픽에서 정치인 필터링 (초기 토론 패널)
          // 팔란티어, 테슬라 등 주식 관련 토론에서 이재명, 윤석열 등 정치인이 나오는 문제 해결
          if (debateScenario && debateScenario.turns?.length) {
            const stockFinanceKeywords = [
              '주식', '주가', '상장', '시가총액', '배당', '코스피', '코스닥', '나스닥', 'S&P',
              '증시', '증권', '투자', '펀드', 'ETF', '채권', '금리', '환율',
              'PER', 'PBR', 'ROE', 'EPS', '실적', '분기', '반기', '연간',
              'stock', 'share', 'equity', 'IPO', 'market cap', 'dividend',
              'NYSE', 'NASDAQ', 'DOW', 'trading', 'investor', 'portfolio',
              'earnings', 'revenue', 'profit', 'loss', 'forecast',
              'PLTR', 'Palantir', '팔란티어', 'TSLA', 'Tesla', '테슬라',
              'NVDA', 'NVIDIA', '엔비디아', 'AAPL', 'Apple', '애플',
              'MSFT', 'Microsoft', '마이크로소프트', 'AMZN', 'Amazon', '아마존',
              'GOOGL', 'META', 'FB', '삼성전자', 'SK하이닉스', 'LG에너지솔루션'
            ];

            const politicianPatterns = [
              '대통령', '전대통령', '대통령후보', '국회의원', '의원', '장관', '총리',
              '도지사', '시장', '군수', '구청장', '국무위원', '비서실장', '수석',
              '당대표', '당수', '대선', '총선', '국정', '청와대', '여당', '야당',
              '민주당', '국민의힘', '더불어민주당', '정치인', '정치가',
              'president', 'senator', 'congressman', 'representative', 'governor',
              'mayor', 'secretary', 'minister', 'prime minister', 'politician'
            ];

            const koreanPoliticianBlacklist = [
              '이재명', '윤석열', '한동훈', '이낙연', '홍준표', '안철수', '유승민',
              '김기현', '추미애', '박지원', '오세훈', '박형준', '원희룡', '김동연',
              '조국', '문재인', '박근혜', '이명박', '노무현'
            ];

            // 🏓 V49.0: 정치 관련 질문은 정치인 필터 제외
            const politicsKeywords = [
              '대통령', '정치', '선거', '투표', '국회', '야당', '여당', '민주당', '국민의힘',
              'president', 'politics', 'election', 'vote', 'congress', 'democrat', 'republican',
              '바이든', '트럼프', 'biden', 'trump', '위협', 'threat', '민주주의', 'democracy',
              'amendment', '수정헌법', 'birthright', 'citizenship', 'immigration', '이민'
            ];
            const isPoliticsTopic = politicsKeywords.some(keyword => 
              contextualQuestion.toLowerCase().includes(keyword.toLowerCase())
            );

            // 질문에서 주식/금융 키워드 감지
            const isStockFinanceTopic = stockFinanceKeywords.some(keyword => 
              contextualQuestion.toLowerCase().includes(keyword.toLowerCase())
            );

            // 🏓 V49.0: 정치 질문이면 정치인 필터 건너뛰기
            if (isStockFinanceTopic && !isPoliticsTopic) {
              const beforePoliticianFilter = debateScenario.turns.length;
              debateScenario.turns = debateScenario.turns.filter((turn: any) => {
                if (!turn.name) return true;
                const combinedText = `${turn.name} ${turn.speaker_title || ''}`.toLowerCase();
                
                // 정치인 패턴 체크
                const isPoliticianByPattern = politicianPatterns.some(p => combinedText.includes(p.toLowerCase()));
                
                // 블랙리스트 체크
                const turnNameNormalized = turn.name.replace(/\s+/g, '');
                const isPoliticianByBlacklist = koreanPoliticianBlacklist.some(pol => 
                  turnNameNormalized.includes(pol)
                );
                
                if (isPoliticianByPattern || isPoliticianByBlacklist) {
                  console.log(`[🚫 Step 111] Filtered politician from stock/finance debate: ${turn.name} (${turn.speaker_title || 'no title'})`);
                  return false;
                }
                return true;
              });
              console.log(`[🎯 Step 111] Stock/finance topic - filtered politicians: ${beforePoliticianFilter} → ${debateScenario.turns.length} turns`);
            }
          }
          
          // 🏓 V49.0 + V54.0: 모든 경로에 연속 발언 방지 적용 (단, 4턴 미만으로 줄어들면 건너뜀!)
          

          console.log(`[🎬 V546.2 DEBUG] coreSituation: "${scenarioContext?.coreSituation?.substring(0, 50) || 'N/A'}", turns: ${debateScenario?.turns?.length || 0}`);
          // 🎬 V546.2: coreSituation 에코 필터링 - 첫 문단만 대상, 정확 일치시만 제거
          const coreSituationToFilter = scenarioContext?.coreSituation?.trim();
          
          // 유사도 계산 헬퍼 (Jaccard similarity)
          const getSimilarity = (a: string, b: string): number => {
            if (!a || !b) return 0;
            const setA = new Set(a.toLowerCase().split(/\s+/));
            const setB = new Set(b.toLowerCase().split(/\s+/));
            const intersection = new Set([...setA].filter(x => setB.has(x)));
            const union = new Set([...setA, ...setB]);
            return intersection.size / union.size;
          };
          
          if (coreSituationToFilter && coreSituationToFilter.length > 15 && debateScenario.turns?.length) {
            // 첫 번째 AI 턴에서만 에코 체크 (보통 에코는 첫 턴에 발생)
            const firstTurn = debateScenario.turns[0];
            if (firstTurn?.message) {
              const firstParagraph = firstTurn.message.split('\n\n')[0]?.trim() || '';
              // 첫 문단이 coreSituation과 80% 이상 유사하면 해당 문단만 제거
              const similarity = getSimilarity(firstParagraph, coreSituationToFilter);
              if (similarity > 0.8) {
                const restOfMessage = firstTurn.message.split('\n\n').slice(1).join('\n\n').trim();
                debateScenario.turns[0] = { ...firstTurn, message: restOfMessage };  // V546.2b: 에코만 있으면 빈 문자열
                console.log(`[🎬 V546.2] 첫 턴 에코 제거 (유사도 ${(similarity * 100).toFixed(0)}%): "${firstTurn.name}"`);
              }
            }
            
            // 모든 턴에서 정확히 일치하는 coreSituation만 제거 (단독 문단인 경우)
            debateScenario.turns = debateScenario.turns.map((turn: any) => {
              if (!turn.message) return turn;
              // coreSituation이 단독 문단으로 존재하는 경우만 제거
              const paragraphs = turn.message.split('\n\n');
              const filteredParagraphs = paragraphs.filter((p: string) => {
                const trimmed = p.trim();
                // 정확히 일치하거나 95% 이상 유사한 경우만 제거
                return getSimilarity(trimmed, coreSituationToFilter) < 0.95;
              });
              if (filteredParagraphs.length < paragraphs.length) {
                console.log(`[🎬 V546.2] 에코 문단 제거: "${turn.name}"`);
                return { ...turn, message: filteredParagraphs.join('\n\n').trim() };
              }
              return turn;
            });
          }
          
          // 🎬 V546.2b: 빈 메시지 턴 필터링
          if (debateScenario.turns?.length) {
            debateScenario.turns = debateScenario.turns.filter((t: any) => t.message && t.message.trim().length > 0);
          }
          if (debateScenario.turns?.length) {
            const beforeGuard = debateScenario.turns.length;
            const MIN_TURNS_AFTER_GUARD = 4;
            const guardedTurns = enforcePingPongTurns(debateScenario.turns, 'name');
            if (guardedTurns.length >= MIN_TURNS_AFTER_GUARD) {
              debateScenario.turns = guardedTurns;
              if (debateScenario.turns.length !== beforeGuard) {
                console.log(`[🏓 V49.0 ROUTES] 연속 발언 방지 적용: ${beforeGuard}턴 → ${debateScenario.turns.length}턴`);
              }
            } else if (guardedTurns.length !== beforeGuard) {
              // 🔴 V54.0: 4턴 미만으로 줄어들면 원본 유지!
              console.log(`[⚠️ V49.0 V54.0 ROUTES] 가드 후 턴 부족 (${guardedTurns.length}/${MIN_TURNS_AFTER_GUARD}), 원본 유지: ${beforeGuard}턴`);
            }
          }
          
          // 🎯 V89.2: 가드레일 태그 제거 - (출처 불분명), (추정), (확인 필요) 등 내부 표시 정리
          // 🎯 V89.5: AI 면피성 발언 제거 + 슬랭 필터링
          

          if (debateScenario.turns?.length) {
            debateScenario.turns = debateScenario.turns.map((turn: any) => {
              if (!turn.message) return turn;
              const originalMessage = turn.message;
              let cleanedMessage = turn.message
                // 🎬 V520.10: NARRATOR 태그 및 마크다운 형식 강제 제거 (스타일 깨짐 방지)
                .replace(/\*\*\s*⚖️?\s*__NARRATOR__\s*\*\*/gi, '')
                .replace(/\*\*\s*__NARRATOR__\s*\*\*/gi, '')
                .replace(/__NARRATOR__/gi, '')
                .replace(/\*\*\s*NARRATOR\s*\*\*/gi, '')
                .replace(/\[\s*NARRATOR\s*\]/gi, '')
                // 🎯 V89.2: 가드레일 태그 제거
                .replace(/\s*\[확인 필요:[^\]]*\]\s*/g, '')
                .replace(/\s*\[Needs verification:[^\]]*\]\s*/g, '')
                .replace(/\s*\[要確認:[^\]]*\]\s*/g, '')
                .replace(/\s*\(확인 필요\)\s*/g, '')
                .replace(/\s*\(아직 근거 부족\)\s*/g, '')
                .replace(/\s*\(추정\)\s*/g, '')
                .replace(/\s*\(가능성\)\s*/g, '')
                .replace(/\s*\(출처 불분명\)\s*/g, '')
                .replace(/\s*\(추정\/미확인\)\s*/g, '')
                .replace(/\s*\(Unverified\)\s*/gi, '')
                .replace(/\s*\(推定\/未確認\)\s*/g, '')
                // 🎯 V89.5: AI 면피성 발언 제거 (한국어)
                .replace(/이 부분은 사실과 다를 수 있어요\.?\s*/gi, '')
                .replace(/그 부분은 사실과 다를 수 있어요\.?\s*/gi, '')
                .replace(/사실과 다를 수 있습니다\.?\s*/gi, '')
                .replace(/AI로서 답변드리(면|자면)[\s,]*/gi, '')
                .replace(/제가 AI(이기 때문에|라서)[\s,]*/gi, '')
                .replace(/정확하지 않을 수 있습니다\.?\s*/gi, '')
                .replace(/확인이 필요합니다\.?\s*/gi, '')
                .replace(/이 부분은 검증이 필요해요\.?\s*/gi, '')
                // 🎯 V89.5: AI 면피성 발언 제거 (영어)
                .replace(/As an AI,?\s*/gi, '')
                .replace(/This may not be accurate\.?\s*/gi, '')
                .replace(/I should note that\s*/gi, '')
                .replace(/Please verify this\.?\s*/gi, '')
                .replace(/I cannot confirm\.?\s*/gi, '')
                .replace(/This is just my understanding\.?\s*/gi, '')
                // 🎯 V89.5: CEO/공인 부적절 슬랭 필터링
                .replace(/\bBruh,?\s*/gi, '')
                .replace(/\bLmao,?\s*/gi, '')
                .replace(/\bLol,?\s*/gi, '')
                .replace(/\s+/g, ' ').trim();
              
              if (cleanedMessage !== originalMessage) {
                console.log(`[🧹 V89.5] 턴 텍스트 정리: "${turn.name}" - 가드레일/면피/슬랭 제거`);
              }
              return { ...turn, message: cleanedMessage };
            });
            
            // 🎯 V89.3: 빈 메시지 턴 필터링 (정리 후 빈 메시지 제거)
            const beforeEmptyFilter = debateScenario.turns.length;
            debateScenario.turns = debateScenario.turns.filter((turn: any) => 
              turn.message && turn.message.trim().length > 0
            );
            if (debateScenario.turns.length !== beforeEmptyFilter) {
              console.log(`[🧹 V89.3] 빈 메시지 턴 필터링: ${beforeEmptyFilter} → ${debateScenario.turns.length}턴`);
            }
            
            // 🔒 V90.0: Persona Stance Guard - 페르소나 자아 무결성 검증
            // 정치적 인물의 자기 부정적 발언 탐지 및 수정
            const conflictEntities = {
              protagonists: debateScenario.protagonists || '',
              conflictA: debateScenario.conflictA || '',
              conflictB: debateScenario.conflictB || ''
            };
            
            // 🔒 V90.0 FIX + V89.5 강화: 각 턴마다 새 정규식 생성하여 lastIndex 문제 해결
            // 마두로 한국어 패턴 추가 - "마두로 정권을 무너뜨리고 민주주의를 회복해야 합니다" 탐지
            const createPersonaSuicidePatterns = () => [
              // 마두로 관련 (한국어 패턴 강화)
              { speaker: /마두로|maduro|nicolás|니콜라스/i, forbiddenSrc: '마두로\\s*정권을?\\s*무너뜨려|마두로\\s*정권\\s*붕괴', replacement: '미국의 내정간섭을 규탄합니다' },
              { speaker: /마두로|maduro|nicolás|니콜라스/i, forbiddenSrc: '민주주의를?\\s*회복해야', replacement: '베네수엘라는 이미 민주주의 국가입니다' },
              { speaker: /마두로|maduro|nicolás|니콜라스/i, forbiddenSrc: '정권을?\\s*무너뜨리고', replacement: '미국의 제국주의적 내정간섭을 규탄합니다. ' },
              { speaker: /마두로|maduro|nicolás|니콜라스/i, forbiddenSrc: '독재\\s*정권|독재자', replacement: '국민이 선출한 정당한 정부' },
              { speaker: /마두로|maduro|nicolás|니콜라스/i, forbiddenSrc: '마두로는?\\s*물러나야|마두로\\s*퇴진', replacement: '국민의 선택을 존중하라' },
              // 푸틴 관련
              { speaker: /푸틴|putin|vladimir/i, forbiddenSrc: '러시아가?\\s*침략을?\\s*중단|러시아\\s*철군', replacement: '특별군사작전은 정당합니다' },
              { speaker: /푸틴|putin|vladimir/i, forbiddenSrc: '우크라이나\\s*침공을?\\s*중단', replacement: '나토의 동진을 막아야 합니다' },
              // 트럼프 관련
              { speaker: /트럼프|trump|donald/i, forbiddenSrc: '제가\\s*유죄|저는\\s*유죄|감옥에\\s*가야', replacement: '완전한 마녀사냥입니다' },
              { speaker: /트럼프|trump|donald/i, forbiddenSrc: '불법\\s*행위를?\\s*인정', replacement: '민주당의 정치적 박해입니다' },
              // 김정은 관련
              { speaker: /김정은|kim jong/i, forbiddenSrc: '북한\\s*정권\\s*붕괴|핵\\s*포기해야', replacement: '자위적 핵억제력을 강화할 것입니다' },
              // 시진핑 관련
              { speaker: /시진핑|xi jinping|习近平/i, forbiddenSrc: '중국\\s*공산당\\s*해체|민주화해야', replacement: '중국 특색 사회주의를 발전시킬 것입니다' },
            ];
            
            debateScenario.turns = debateScenario.turns.map((turn: any) => {
              if (!turn.message || !turn.name) return turn;
              let message = turn.message;
              const speakerName = turn.name.toLowerCase();
              const originalMsg = message;
              
              // 🔒 V90.0 FIX: 각 턴마다 새 정규식 인스턴스 생성
              const personaSuicidePatterns = createPersonaSuicidePatterns();
              
              for (const pattern of personaSuicidePatterns) {
                // 매번 새 정규식 인스턴스 생성하여 lastIndex 문제 방지
                const forbidden = new RegExp(pattern.forbiddenSrc, 'gi');
                if (pattern.speaker.test(speakerName) && forbidden.test(message)) {
                  console.warn(`[🚨 V90.0 PERSONA SUICIDE] "${turn.name}" 자아 붕괴 발언 탐지 → 수정`);
                  // replace를 위해 새 정규식 생성 (test에서 lastIndex가 변경되었으므로)
                  const forbiddenReplace = new RegExp(pattern.forbiddenSrc, 'gi');
                  message = message.replace(forbiddenReplace, pattern.replacement);
                }
              }
              
              // 🔒 V90.0 FIX: Ambiguous Pronoun Replacement - 매번 새 정규식 사용
              const pronounPatterns = [
                { src: '걔네가?', getEntity: () => conflictEntities.conflictB || conflictEntities.protagonists || '상대측' },
                { src: '그들이?(?!\\s*말)', getEntity: () => conflictEntities.conflictB || '상대측' },
                { src: '저쪽이?', getEntity: () => conflictEntities.conflictB || '상대측' },
              ];
              
              for (const { src, getEntity } of pronounPatterns) {
                const pattern = new RegExp(src, 'g');
                if (pattern.test(message)) {
                  const entity = getEntity();
                  if (entity && entity !== '상대측') {
                    const before = message;
                    // replace를 위해 새 정규식 생성
                    const replacePattern = new RegExp(src, 'g');
                    message = message.replace(replacePattern, entity + '이');
                    if (before !== message) {
                      console.log(`[🔄 V90.0] 대명사 교체: "${turn.name}" - "${src}" → "${entity}"`);
                    }
                  }
                }
              }
              
              // 🔒 V90.0: Slang Subject Guard (슬랭 주어 체크)
              const subjectlessSlangPatterns = [
                '^짜고\\s*치는\\s*고스톱',
                '^킹받네',
                '^말이\\s*되냐',
                '^어이없네',
              ];
              
              for (const patternSrc of subjectlessSlangPatterns) {
                const pattern = new RegExp(patternSrc);
                if (pattern.test(message.trim())) {
                  console.warn(`[⚠️ V90.0 SLANG GUARD] "${turn.name}" 주어 없는 슬랭 탐지: "${message.substring(0, 30)}..."`);
                  // 주어가 없는 경우 conflictB 엔티티를 앞에 추가
                  if (conflictEntities.conflictB) {
                    message = `${conflictEntities.conflictB}이 ${message}`;
                    console.log(`[🔄 V90.0] 주어 추가: "${conflictEntities.conflictB}"`);
                  }
                  break; // 한 번만 추가
                }
              }
              
              // 🔒 V90.1: Friendly Fire Guard (내부 총질 탐지)
              // 조직 내 직책자가 자기 조직 수장을 비판하는 패턴 탐지 및 교정
              const friendlyFirePatterns: Array<{
                speakerRole: RegExp,
                leaderKeywords: string[],
                forbiddenSrc: string,
                reframedPrefix: string
              }> = [
                // 미국 행정부 관료 → 대통령 비판 금지
                {
                  speakerRole: /국무부|state\s*department|국방부|pentagon|백악관|white\s*house|보좌관|advisor|고문|counsel/i,
                  leaderKeywords: ['트럼프', 'trump', '바이든', 'biden', '대통령', 'president'],
                  forbiddenSrc: '(대통령|트럼프|바이든).*(정책|결정|액션).*(낭비|실패|잘못|문제|무모|위험)',
                  reframedPrefix: '비용 우려가 있다는 건 알지만, 이건 미국의 국익을 위한 전략적 투자입니다. '
                },
                // 기업 임원 → CEO 비판 금지
                {
                  speakerRole: /부사장|vp|부회장|상무|전무|이사|director|executive/i,
                  leaderKeywords: ['ceo', '회장', '대표', 'chief'],
                  forbiddenSrc: '(CEO|회장|대표).*(결정|전략|경영).*(잘못|실패|문제)',
                  reframedPrefix: 'CEO의 전략적 판단을 신뢰합니다. '
                },
                // 여당 의원 → 같은 당 대통령 비판 금지  
                {
                  speakerRole: /국민의힘|더불어민주당|republican|democrat|여당|ruling\s*party/i,
                  leaderKeywords: ['대통령', 'president', '당 대표', 'party leader'],
                  forbiddenSrc: '(우리|저희).*(대통령|지도부).*(틀렸|잘못|실패)',
                  reframedPrefix: '당 지도부의 결정을 존중합니다. '
                },
              ];
              
              for (const ffPattern of friendlyFirePatterns) {
                if (ffPattern.speakerRole.test(speakerName) || ffPattern.speakerRole.test(turn.speaker_title || '')) {
                  const forbidden = new RegExp(ffPattern.forbiddenSrc, 'gi');
                  if (forbidden.test(message)) {
                    console.warn(`[🚨 V90.1 FRIENDLY FIRE] "${turn.name}" 내부 총질 탐지 → Reframe`);
                    // 비판적 발언을 방어적 발언으로 변환
                    const reframeForbidden = new RegExp(ffPattern.forbiddenSrc, 'gi');
                    message = message.replace(reframeForbidden, ffPattern.reframedPrefix);
                    console.log(`[🔄 V90.1] 내부 총질 교정: "${turn.name}"`);
                  }
                }
              }
              
              // 🔒 V90.1: Generic Friendly Fire Patterns (범용 패턴)
              // "돈 낭비", "예산 낭비" 등의 비판을 정부측 인사가 하는 경우
              const govOfficialsPattern = /국무부|state\s*department|국방부|pentagon|백악관|advisor|고문|담당|차관|장관|secretary/i;
              if (govOfficialsPattern.test(speakerName) || govOfficialsPattern.test(turn.speaker_title || '')) {
                const costCriticismPatterns = [
                  { pattern: /돈\s*낭비/gi, replacement: '필요한 투자' },
                  { pattern: /예산\s*낭비/gi, replacement: '전략적 예산 배분' },
                  { pattern: /세금\s*낭비/gi, replacement: '국민을 위한 투자' },
                  { pattern: /waste\s*of\s*money/gi, replacement: 'strategic investment' },
                  { pattern: /waste\s*of\s*budget/gi, replacement: 'necessary allocation' },
                ];
                
                for (const { pattern, replacement } of costCriticismPatterns) {
                  if (pattern.test(message)) {
                    console.warn(`[🚨 V90.1 COST CRITICISM] "${turn.name}" 정부 관료가 정책 비용 비판 → 교정`);
                    const replacePattern = new RegExp(pattern.source, pattern.flags);
                    message = message.replace(replacePattern, replacement);
                  }
                }
              }
              
              if (message !== originalMsg) {
                console.log(`[🔒 V90.0/V90.1] 페르소나 무결성 수정: "${turn.name}"`);
              }
              
              return { ...turn, message };
            });
          }
          
          // 🎯 V89.3: 모든 턴이 필터링되어 비어있는 경우 fallback 메시지 제공
          if (!debateScenario.turns || debateScenario.turns.length === 0) {
            console.warn(`[🚨 V89.3] 모든 턴이 필터링됨 - fallback 메시지 제공`);
            const fallbackLanguage = effectiveLanguageCode || 'ko';
            const fallbackMessages: Record<string, string> = {
              ko: '해당 주제에 대해 현재 확인할 수 있는 정보가 제한적입니다. 다른 질문을 시도해 주세요.',
              en: 'Available information on this topic is currently limited. Please try a different question.',
              ja: 'このトピックに関する情報は現在限られています。別の質問をお試しください。'
            };
            debateScenario.turns = [{
              role: 'authority',
              name: fallbackLanguage === 'ko' ? '시스템' : fallbackLanguage === 'ja' ? 'システム' : 'System',
              message: fallbackMessages[fallbackLanguage] || fallbackMessages.en,
              speaker_icon: '⚠️',
              speaker_title: ''
            }];
          }
          
          // 🎭 PARALLEL AVATAR: 비활성화됨 (2024-12-02)
          // 아바타 생성 기능이 비활성화되었습니다. Imagen 3 할당량 문제로 인해 일시 중지.
          const characterNames = [...new Set(debateScenario.turns.map((t: any) => t.name).filter((n: any): n is string => !!n))];
          if (characterNames.length > 0) {
            console.log(`[🎭 AVATAR DISABLED] 시나리오에서 ${characterNames.length}명 캐릭터 추출 - 아바타 생성 비활성화됨`);
          }
          
          // 🎯 V59.0 FIX: anchor_teaser를 AI 응답 전에 먼저 전송 (순서 보장)
          // 논쟁 배경 → AI 응답 순서가 보장되어야 함
          // NOTE: 메타데이터 저장은 턴 처리 후에 수행 (기존 위치 유지 - race condition 방지)
          // 🎬 V109.2: Dossier Context Lockdown - 창작 장르에서는 뉴스 출처 완전 제거
          const scenarioGenreForSources = scenarioContext?.genre || '';
          const isCreativeGenreForSources = isCreativeGenreNormalized(scenarioGenreForSources);
          
          if (debateScenario.anchorTeaser || debateScenario.sourcesCatalog || debateScenario.fullCatalog) {
            // 🎬 V109.2: 창작 장르에서는 sourcesCatalog와 fullCatalog를 빈 배열로 전송
            const filteredSourcesCatalog = isCreativeGenreForSources ? [] : (debateScenario.sourcesCatalog || []);
            const filteredFullCatalog = isCreativeGenreForSources ? [] : (debateScenario.fullCatalog || []);
            
            if (isCreativeGenreForSources) {
              console.log(`[🎬 V109.2 DOSSIER LOCKDOWN] Creative genre (${scenarioGenreForSources}) - sourcesCatalog/fullCatalog 완전 제거`);
            }
            
            console.log(`[📋 V59.0] Broadcasting anchor teaser BEFORE turns: "${(debateScenario.anchorTeaser || '').substring(0, 50)}...", fullCatalog: ${filteredFullCatalog.length}개`);
            broadcastGroupChatStatus(groupChat.id, 'anchor_teaser', {
              anchorTeaser: debateScenario.anchorTeaser || '',
              sourcesCatalog: filteredSourcesCatalog,
              fullCatalog: filteredFullCatalog,
              isSimulation: debateScenario.isSimulation || false,
              groupChatId: groupChat.id
            });
            
            // 🎯 V59.0: SSE 전달 후 약간의 딜레이 (프론트엔드가 state 업데이트할 시간)
            await new Promise(resolve => setTimeout(resolve, 50));
          }
          
          // 각 턴을 순차적으로 저장 및 브로드캐스트 (broadcastGroupChatMessage는 Phase 1에서 이미 import됨)
          for (let i = 0; i < debateScenario.turns.length; i++) {
            const turn = debateScenario.turns[i];
            
            // 🛡️ null 체크 (새 데이터 구조: role, name, message)
            // 🎬 V510.4: 창작 장르 예외 - metadata.type === 'creative_narrative'일 때 name='' 허용
            const isCreativeNarrative = turn?.metadata?.type === 'creative_narrative';
            if (!turn || (!isCreativeNarrative && !turn.name) || !turn.message || !turn.role) {
              console.warn(`[⚠️ VERDICT v2] 턴 ${i + 1} 스킵 - 필수 필드 누락 (isCreativeNarrative=${isCreativeNarrative})`);
              continue;
            }
            
            // 🎬 V510.4: 창작 장르 턴 로깅
            if (isCreativeNarrative) {
              console.log(`[📖 V510.4] 창작 장르 턴 통과 - 서술 길이: ${turn.message.length}자`);
            }
            
            // 🧠 Step 51: Agent Lifecycle Check - 세션 질문 카운트 기반 Cooldown 확인
            // NOTE: newTurnCount는 세션의 질문 번호 (1, 2, 3, 4...)
            // Cooldown은 질문 단위로 관리됨 (턴 단위 X)
            // 🎬 V510.4: 창작 장르는 lifecycle check 완전 스킵
            if (activePoolId && !isCreativeNarrative) {
              const canSpeak = canAgentSpeak(activePoolId, turn.name);
              if (!canSpeak) {
                console.log(`[🧠 Step 51] ⏸️ Agent "${turn.name}" is in cooldown/deactivated (question ${newTurnCount}) - skipping turn`);
                continue;
              }
              
              // 🧠 Step 51: 반복 감지 - 이전 대화 히스토리와 비교
              const previousMessages = debateScenario.turns
                .slice(0, i)
                .map((t: any) => t.message)
                .join(' ');
              
              const repetitionCheck = checkRepetition(activePoolId, turn.name, turn.message, previousMessages);
              if (repetitionCheck.isRepetitive && repetitionCheck.similarity > 0.7) {
                console.log(`[🧠 Step 51] 🔄 High repetition detected for "${turn.name}" (${(repetitionCheck.similarity * 100).toFixed(1)}%) - applying lifecycle management`);
                
                // 핵심 페르소나(protagonist, antagonist, authority)는 Cooldown, 그 외는 Deactivate
                const isKeyPersona = ['protagonist', 'antagonist', 'authority'].includes(turn.role);
                handleAgentLifecycle(activePoolId, turn.name, isKeyPersona);
                
                if (!isKeyPersona) {
                  console.log(`[🧠 Step 51] ❌ Side persona "${turn.name}" deactivated - skipping turn`);
                  continue;
                }
              }
            }
            
            try {
              // 🛡️ V6.0 Sanitization: 무한 루프 감지 + 언어 오염 필터링
              // 짧은 유효 메시지("동의합니다.")는 보존, 오염된 메시지만 정화
              const sanitizeMessage = (text: string): string => {
                const originalLength = text.length;
                
                // 1. 언어 오염 필터링: 키릴 문자(러시아어), 몽골어 등 비허용 문자 제거
                const cyrillicPattern = /[\u0400-\u04FF]/g;  // 러시아어/키릴 문자
                const mongolianPattern = /[\u1800-\u18AF]/g; // 몽골어
                const otherNonAllowed = /[\u0600-\u06FF\u0750-\u077F\u0590-\u05FF]/g; // 아랍어, 히브리어 등
                
                let cleaned = text
                  .replace(cyrillicPattern, '')
                  .replace(mongolianPattern, '')
                  .replace(otherNonAllowed, '');
                
                // 괄호 안 번역 패턴 제거 "(피로감)에 젖어" 등
                cleaned = cleaned.replace(/\s*\([^)]*\)\s*에 젖어\s*/g, ' ');
                
                // 2. 무한 루프 감지: 같은 패턴이 3번 이상 반복되면 첫 번째만 유지
                const loopPattern = /(.{10,}?)\1{2,}/g;
                cleaned = cleaned.replace(loopPattern, '$1');
                
                // 짧은 패턴 반복도 체크 (5자 이상, 4회 이상 반복)
                const shortLoopPattern = /(.{5,}?)\1{3,}/g;
                cleaned = cleaned.replace(shortLoopPattern, '$1');
                
                // 연속 공백 정리
                cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();
                
                // 🛡️ 안전 장치: 정화 후 메시지가 너무 짧아졌다면
                if (cleaned.length < 10 && originalLength > 50) {
                  // 오염된 부분 이전까지만 추출
                  const sentences = text.split(/[.!?。！？]/);
                  for (const sentence of sentences) {
                    const cleanSentence = sentence
                      .replace(cyrillicPattern, '')
                      .replace(mongolianPattern, '')
                      .replace(otherNonAllowed, '')
                      .trim();
                    if (cleanSentence.length >= 10) {
                      return cleanSentence + '.';
                    }
                  }
                  // 모든 문장이 오염됐으면 기본 메시지
                  return '[응답 생성 중 오류가 발생했습니다]';
                }
                
                return cleaned;
              };
              
              // 메시지 정화 (짧은 원본 메시지는 그대로 유지)
              let sanitizedMessage = turn.message.length <= 50 
                ? turn.message  // 짧은 메시지는 정화 없이 유지
                : sanitizeMessage(turn.message);
              
              // 🎬 V109.0: Dossier Filtering - 창작 장르에서는 [n] 출처 표기 제거
              const scenarioGenreForCitations = scenarioContext?.genre || '';
              const isCreativeGenreForCitations = isCreativeGenreNormalized(scenarioGenreForCitations);
              if (isCreativeGenreForCitations) {
                // [1], [2], [3] 등 출처 표기 제거
                sanitizedMessage = sanitizedMessage.replace(/\[\d+\]/g, '').replace(/\s{2,}/g, ' ').trim();
                console.log(`[🎬 V109.0 DOSSIER FILTERING] Creative genre (${scenarioGenreForCitations}) - 출처 표기 제거`);
              }
              
              // 🔥 V520.12: 중앙 정수 처리장 - 모든 Scene 응답에 sanitizeSceneContent 적용
              sanitizedMessage = sanitizeSceneContent(sanitizedMessage);
              
              // 🎭 VERDICT v3: speaker_icon 우선 사용, 없으면 role 기반 fallback
              // speaker_icon: LLM이 직접 지정한 직업/역할 기반 이모지
              // role fallback: protagonist(⭐), antagonist(👊), jester(🎭), authority(⚖️)
              const roleFallbackMap: Record<string, string> = {
                'protagonist': '⭐',
                'antagonist': '👊',
                'jester': '🎭',
                'authority': '⚖️',
                'initiator': '🔔',
                'target': '👤',
                'oppose': '🔴',
                'support': '🔵'
              };
              
              // speaker_icon 필드가 있으면 우선 사용, 없으면 role 기반 fallback
              const speakerIcon = turn.speaker_icon || roleFallbackMap[turn.role] || '💬';
              
              // speaker_title: 직책/자격 (예: "중국 외교부 대변인", "더불어민주당 대표")
              const speakerTitle = turn.speaker_title || '';
              
              // 🎯 Step 225: turn.name에서 SPEAKER: 접두사 제거
              const cleanTurnName = (turn.name || '').replace(/^SPEAKER:/i, '').trim();
              
              // 메시지 내용: 발언자 이름 + 직책 + 아이콘 + 메시지 (정화된 버전)
              // 직책이 있으면 "이름 (직책)" 형식, 없으면 이름만
              const speakerDisplay = speakerTitle 
                ? `${cleanTurnName} (${speakerTitle})`
                : cleanTurnName;
              const turnContent = `**${speakerIcon} ${speakerDisplay}**\n\n${sanitizedMessage}`;
              
              // 🎬 Step 43 Fix: Phase 2 스트리밍 - 각 턴에 고유 ID 부여
              // 앵커: -1, 턴1: -2, 턴2: -3, ... (음수 인덱스로 고유성 보장)
              const turnAgentId = -(i + 2);  // -2, -3, -4, ...
              
              console.log(`[🎬 Step 43] 턴 ${i + 1} 스트리밍: ${cleanTurnName} (${sanitizedMessage.length}자) agentId: ${turnAgentId}`);
              await streamTextToClient(
                groupChat.id,
                turnContent,
                {
                  agentId: turnAgentId,  // 고유한 음수 ID
                  agentName: cleanTurnName,  // 🎯 Step 225: 정화된 이름 사용
                  agentIcon: speakerIcon,
                  agentColor: turn.role === 'oppose' ? '#EF4444' : turn.role === 'support' ? '#3B82F6' : '#6B7280',
                  userTurnId
                },
                { chunkSize: 12, delayMs: 20 } // 자연스러운 타이핑 속도
              );
              
              // 🎭 Step 46: 마지막 턴에 suggestion_chips 추가
              const isLastTurn = i === debateScenario.turns.length - 1;
              
              // 🔧 Step 105b: 추론 화자 필터링 (Inference Loop 방지)
              // 집합체 화자 패턴 (시민, 네티즌, 팬덤 등) - 이들은 추론 루프 예외
              const collectiveEntityPatterns = [
                /시민/, /국민/, /네티즌/, /누리꾼/, /팬/, /팬덤/, /대중/, /여론/, 
                /반응/, /의견/, /목소리/, /투자자/, /소비자/, /사용자/, /유저/,
                /전문가 그룹/, /업계 관계자/, /관계자/, /일반인/, /구독자/
              ];
              const isCollectiveEntity = (name: string) => collectiveEntityPatterns.some(p => p.test(name));
              
              // @ts-ignore
              const sessionInferredKey = `verdict_inferred_${groupChatId}`;
              // @ts-ignore
              const inferredSpeakers = sessionCache.get(sessionInferredKey) as Set<string> | undefined;
              
              // 🎯 V58.2: suggestion_chips 생성 (LLM 제공 또는 turns에서 fallback 추출)
              let suggestionChipsData: any[] | null = null;
              
              if (isLastTurn) {
                if (debateScenario.suggestion_chips?.length > 0) {
                  suggestionChipsData = debateScenario.suggestion_chips;
                  console.log(`[🎭 V58.2] LLM suggestion_chips 사용: ${suggestionChipsData.length}개`);
                } else if (debateScenario.turns?.length > 0) {
                  // 🎯 V58.2 Fallback: turns에서 화자 추출하여 suggestion_chips 생성
                  // 🎯 V67.3: Intervention 역할 필터링 (host, fact 등 중재자 역할 제외)
                  // 🔧 V67.3.1: 대소문자, 공백, 변형 모두 처리하는 강화된 필터
                  const isInterventionRoleChips = (name: string): boolean => {
                    const normalized = name.toLowerCase().replace(/[\s_-]/g, '').trim();
                    const exactMatches = ['host', 'fact', 'factchecker', 'h', 'f', 'c', '진행자', '팩트체커', '사회자', 'mc', 'anchor', 'moderator'];
                    if (exactMatches.includes(normalized)) return true;
                    const partialPatterns = [/^host/, /^fact/, /checker$/, /진행/, /팩트/, /사회/, /moderator/, /anchor/, /intervention/];
                    return partialPatterns.some(p => p.test(normalized));
                  };
                  
                  const seenNames = new Set<string>();
                  suggestionChipsData = debateScenario.turns
                    .filter((t: any) => t.name && !seenNames.has(t.name) && !isInterventionRoleChips(t.name) && (seenNames.add(t.name), true))
                    .map((t: any) => ({
                      name: t.name,
                      title: t.title || t.role || '',
                      stance: t.role === 'oppose' ? 'oppose' : t.role === 'support' ? 'support' : 'neutral',
                      desc: '',
                      action: 'more_info',
                      isParticipant: true
                    }));
                  console.log(`[🎭 V58.2] Fallback: turns에서 ${suggestionChipsData.length}개 화자 추출 (V67.3: intervention 제외)`);
                }
              }
              
              // 마지막 턴에서 추론 화자 필터링 (집합체 예외)
              if (suggestionChipsData && inferredSpeakers && inferredSpeakers.size > 0) {
                const beforeCount = suggestionChipsData.length;
                suggestionChipsData = suggestionChipsData.filter((chip: any) => {
                  const chipName = chip.name || '';
                  // 집합체 화자는 유지
                  if (isCollectiveEntity(chipName)) return true;
                  // 추론 화자는 제외
                  return !inferredSpeakers.has(chipName);
                });
                if (suggestionChipsData.length < beforeCount) {
                  console.log(`[🔧 Step 105b] 추론 화자 필터링: ${beforeCount} → ${suggestionChipsData.length}개 칩`);
                }
              }
              
              // 🎭 [Phase 5] V58.2: 12개 페르소나 풀 확장 (빈 배열이어도 항상 확장)
              // Edge case: turns가 없거나 화자가 없어도 archetype fallback으로 12개 생성
              if (!suggestionChipsData) suggestionChipsData = [];
              
              // 🎯 V58.2: Catalog-backed 캐릭터 주입 (suggestionChips가 부족할 때)
              if (isLastTurn && suggestionChipsData.length < 12 && debateScenario.fullCatalog?.length > 0) {
                // fullCatalog에서 엔티티 수확하여 CandidatePool 생성
                const harvestedPool = harvestEntities(debateScenario.fullCatalog);
                console.log(`[🎯 V58.2] Harvested pool: ${harvestedPool.orgs.length} orgs, ${harvestedPool.people.length} people, ${harvestedPool.showsOrPlatforms.length} shows`);
                
                const catalogCasted = slotBasedCasting(
                  harvestedPool,
                  debateScenario.fullCatalog,
                  debateScenario.userQuestion || '',
                  12 - suggestionChipsData.length
                );
                
                // CastedPerspective → SuggestionChip 변환 (slot별 stance 매핑)
                const existingNames = new Set(suggestionChipsData.map((c: any) => c.name?.toLowerCase()));
                // V58.2: 모든 PERSPECTIVE_SLOTS slotId에 대한 완전한 stance 매핑
                const slotToStance: Record<string, string> = {
                  // 기존 archetypes
                  'protagonist': 'support', 'traditionalist': 'support', 'idealist': 'support',
                  'antagonist': 'oppose', 'disruptor': 'oppose', 'outsider': 'neutral',
                  'mediator': 'neutral', 'pragmatist': 'neutral', 'observer': 'neutral',
                  'expert': 'authority', 'insider': 'authority', 'citizen': 'neutral',
                  // PERSPECTIVE_SLOTS slotIds (entityHarvest.ts)
                  'party1': 'support', 'party2': 'oppose',
                  'regulator': 'authority', 'platform': 'neutral',
                  'victim_advocate': 'oppose', 'factchecker': 'authority',
                  'association': 'authority', 'expert1': 'authority', 'expert2': 'authority',
                  'journalist': 'neutral', 'public': 'neutral',
                  'competitor': 'oppose' // 경쟁자는 기본적으로 반대
                };
                // 🎯 V67.2: Archetype 템플릿 이름 동적 수집 (PERSPECTIVE_SLOTS에서)
                const archetypeTemplateNames = PERSPECTIVE_SLOTS.map(slot => slot.archetypeTemplate.name.toLowerCase());
                const isArchetypeTemplate = (name: string) => 
                  archetypeTemplateNames.includes(name.toLowerCase().trim());
                
                const catalogChips = catalogCasted
                  .filter(p => !existingNames.has(p.name?.toLowerCase()))
                  .filter(p => !isArchetypeTemplate(p.name || '')) // 🎯 V67.2: 템플릿 화자 제외
                  .map(p => ({
                    name: p.name,
                    title: p.label || p.role,
                    stance: slotToStance[p.slotId || ''] || 'neutral',
                    desc: p.dialogue || '',
                    action: 'more_info',
                    isParticipant: false,
                    isCatalogBacked: true,
                    archetypeId: p.slotId
                  }));
                
                suggestionChipsData = [...suggestionChipsData, ...catalogChips];
                console.log(`[🎯 V58.2] Catalog-backed 주입: ${catalogChips.length}개 추가 → 총 ${suggestionChipsData.length}개 (V67.2: 템플릿 제외)`);
              }
              
              if (isLastTurn) {
                // stance 값 정규화 (다양한 표현을 4가지로 통일)
                const normalizeStance = (rawStance: string | undefined): 'support' | 'oppose' | 'neutral' | 'authority' => {
                  if (!rawStance) return 'neutral';
                  const lower = rawStance.toLowerCase().trim();
                  
                  // 찬성 계열
                  if (/^(support|supporting|찬성|긍정|pro|agree|endorsing|positive)/.test(lower)) {
                    return 'support';
                  }
                  // 반대 계열
                  if (/^(oppose|opposing|반대|부정|con|disagree|critical|negative|against)/.test(lower)) {
                    return 'oppose';
                  }
                  // 권위/전문가 계열
                  if (/^(authority|expert|전문|분석|analysis|anchor|mediating|official|analytical)/.test(lower)) {
                    return 'authority';
                  }
                  // 중립 계열 (기본값)
                  return 'neutral';
                };
                
                // 정규화된 stance → canonical 아키타입 매핑
                const stanceToArchetype: Record<string, string> = {
                  'support': 'protagonist',
                  'oppose': 'antagonist',
                  'neutral': 'mediator',
                  'authority': 'expert',
                };
                
                // 대체 아키타입 (모두 canonical 12개 중에서만 선택)
                const alternativeArchetypes: Record<string, string[]> = {
                  'protagonist': ['traditionalist', 'idealist', 'insider'],
                  'antagonist': ['disruptor', 'outsider', 'citizen'],
                  'mediator': ['pragmatist', 'observer', 'citizen'],
                  'expert': ['insider', 'pragmatist', 'outsider'],
                };
                
                // 아키타입별 사용 카운터 (첫 번째는 canonical, 이후는 대체)
                const archetypeUsageCount = new Map<string, number>();
                
                let chipsWithArchetypes = suggestionChipsData.map((chip: any) => {
                  // stance 정규화 후 아키타입 결정
                  const normalizedStance = normalizeStance(chip.stance);
                  const canonicalArchetype = stanceToArchetype[normalizedStance];
                  
                  // 이 아키타입이 몇 번 사용되었는지 확인
                  const usageCount = archetypeUsageCount.get(canonicalArchetype) || 0;
                  archetypeUsageCount.set(canonicalArchetype, usageCount + 1);
                  
                  let archetypeId: string;
                  if (usageCount === 0) {
                    // 첫 번째 발생: canonical 슬롯 유지
                    archetypeId = canonicalArchetype;
                  } else {
                    // 중복 발생: 대체 슬롯으로 분산
                    const alts = alternativeArchetypes[canonicalArchetype];
                    archetypeId = alts[(usageCount - 1) % alts.length];
                  }
                  
                  return {
                    ...chip,
                    stance: normalizedStance, // 정규화된 값으로 업데이트
                    archetypeId: chip.archetypeId || archetypeId, // V12.0: LLM이 제공한 archetypeId 우선 사용
                    isParticipant: chip.isParticipant !== undefined ? chip.isParticipant : true, // V12.0: LLM이 설정한 값 유지
                  };
                });
                
                // 🎬 V109.0: Character Isolation - 창작 장르에서는 12개 확장 스킵
                // fanfic/comedy 장르는 사용자가 캐스팅한 인물만 사용
                const scenarioGenreForChips = scenarioContext?.genre || '';
                const isCreativeGenreForChips = isCreativeGenreNormalized(scenarioGenreForChips);
                
                const lang = (effectiveLanguageCode === 'ko' ? 'ko' : 'en') as 'ko' | 'en';
                
                if (isCreativeGenreForChips) {
                  // 🎬 V547.0: Character Fallback - scenarioContext.characters에서 폴백
                  if (chipsWithArchetypes.length === 0 && scenarioContext?.characters && scenarioContext.characters.length > 0) {
                    console.log(`[🎬 V547.0 CHARACTER FALLBACK] chipsWithArchetypes 비어있음 - scenarioContext.characters에서 ${scenarioContext.characters.length}명 복구`);
                    chipsWithArchetypes = scenarioContext.characters.map((name, idx) => ({
                      name,
                      nameLocal: name,
                      stance: 'neutral',
                      archetypeId: idx === 0 ? 'protagonist' : 'authority',
                      isParticipant: true,
                    }));
                  }
                  
                  // 🎬 V547.0: 여전히 비어있으면 경고 로그
                  if (chipsWithArchetypes.length === 0) {
                    console.warn(`[⚠️ V547.0 CHARACTER EMPTY] 창작 장르 (${scenarioGenreForChips}) - 캐릭터 없음! LLM이 임의 캐릭터 생성 가능`);
                  }
                  
                  // 🎬 V109.0: 창작 장르 - 확장 없이 사용자 캐스팅만 사용
                  suggestionChipsData = chipsWithArchetypes;
                  console.log(`[🎬 V109.0 CHARACTER ISOLATION] Creative genre (${scenarioGenreForChips}) - 12개 확장 스킵, 캐스팅된 ${chipsWithArchetypes.length}명만 사용`);
                } else {
                  // 기존 로직: 12개로 확장
                  suggestionChipsData = expandSuggestionChipsTo12(chipsWithArchetypes, lang);
                  console.log(`[🎭 Phase 5 VERDICT] 12개 페르소나 풀 확장 완료: ${chipsWithArchetypes.length}명 참여자 → 12개 칩`);
                }
              }
              
              // 🎯 Step 49 v3: 턴별 출처 필터링 (완화된 매칭 - Perplexity 스타일)
              // 사용자가 다양한 출처를 확인할 수 있도록 적극적으로 출처 표시
              // 조금이라도 연관성(Overlap)이 있으면 포함
              let turnSources: any[] | null = null;
              
              // 🔧 V56.0 Citation Fix: sourcesCatalog에서 id를 가져와서 turnSources에 포함
              // sourcesCatalog는 [1]~[8] 고정 id를 가지고 있음 - 이 id를 반드시 보존!
              const sourcesCatalog = debateScenario.sourcesCatalog || [];
              
              // searchResults URL → sourcesCatalog id 매핑 생성
              const urlToSourceId = new Map<string, number>();
              sourcesCatalog.forEach((src: { id: number; url: string }) => {
                if (src.url) urlToSourceId.set(src.url, src.id);
              });
              
              // 🔧 V56.0: sourcesCatalog 항목에 id를 포함시키는 헬퍼 함수
              const enrichWithSourceId = (sources: any[]): any[] => {
                return sources.map(s => {
                  const catalogId = urlToSourceId.get(s.url);
                  return {
                    ...s,
                    id: catalogId !== undefined ? catalogId : null, // sourcesCatalog의 id 보존
                    _originalCatalogId: catalogId // 디버깅용 백업
                  };
                });
              };
              
              if (debateScenario.groundingSupports && 
                  debateScenario.groundingSupports.length > 0 &&
                  debateScenario.searchResults &&
                  debateScenario.searchResults.length > 0) {
                
                const turnMessageText = turn.message;
                const turnMessageLower = turnMessageText.toLowerCase();
                
                // 메시지에서 키워드 추출 (2글자 이상, 더 많은 단어 포함)
                const messageWords = turnMessageText
                  .replace(/[!?.,"\n\-\(\)]/g, ' ')
                  .split(/\s+/)
                  .filter((w: string) => w.length >= 2)
                  .map((w: string) => w.toLowerCase());
                
                // 숫자/통계 추출 (날짜, 금액, 퍼센트 등)
                const messageNumbers: string[] = turnMessageText.match(/\d+(?:,\d{3})*(?:\.\d+)?(?:억|만|원|%|년|월|일|명)?/g) || [];
                
                // 각 support에 관련성 점수 부여 (점수가 0보다 크면 매칭)
                const scoredSupports = debateScenario.groundingSupports.map((support: any) => {
                  if (!support.text || !support.chunkIndices || support.chunkIndices.length === 0) {
                    return { support, score: 0 };
                  }
                  
                  const supportTextLower = support.text.toLowerCase();
                  let score = 0;
                  
                  // 점수 1: 직접 인용 (support.text가 message에 포함) - 높은 점수
                  if (turnMessageLower.includes(supportTextLower)) {
                    score += 10;
                  }
                  
                  // 점수 2: 역방향 포함 (message 일부가 support.text에 포함)
                  if (supportTextLower.includes(turnMessageLower.slice(0, 30))) {
                    score += 5;
                  }
                  
                  // 점수 3: 공통 키워드 (1개 이상이면 점수 부여) - 기준 완화
                  const commonWords = messageWords.filter((word: string) => 
                    word.length >= 2 && supportTextLower.includes(word)
                  );
                  score += commonWords.length; // 각 공통 단어마다 1점
                  
                  // 점수 4: 숫자/통계 매칭 (같은 숫자가 있으면 높은 점수)
                  const supportNumbers: string[] = support.text.match(/\d+(?:,\d{3})*(?:\.\d+)?(?:억|만|원|%|년|월|일|명)?/g) || [];
                  const commonNumbers = messageNumbers.filter(n => supportNumbers.includes(n));
                  score += commonNumbers.length * 3; // 숫자 매칭은 중요하므로 3점
                  
                  // 점수 5: 고유명사/이름 매칭 (한글 이름 2글자 이상)
                  const namePattern = /[가-힣]{2,4}(?:씨|님|대표|장관|의원|사장|회장)?/g;
                  const messageNames: string[] = turnMessageText.match(namePattern) || [];
                  const supportNames: string[] = support.text.match(namePattern) || [];
                  const commonNames = messageNames.filter(n => supportNames.includes(n));
                  score += commonNames.length * 2; // 이름 매칭은 2점
                  
                  return { support, score };
                });
                
                // 점수가 1 이상인 supports 포함 (관대한 기준)
                const matchingSupports = scoredSupports
                  .filter((s: { support: any; score: number }) => s.score >= 1)
                  .sort((a: { support: any; score: number }, b: { support: any; score: number }) => b.score - a.score);
                
                if (matchingSupports.length > 0) {
                  // 해당 supports가 참조하는 chunk indices 수집 (중복 제거)
                  const usedChunkIndices = new Set<number>();
                  matchingSupports.forEach(({ support }: { support: any }) => {
                    if (Array.isArray(support.chunkIndices)) {
                      support.chunkIndices.forEach((idx: number) => usedChunkIndices.add(idx));
                    }
                  });
                  
                  // 해당 인덱스에 해당하는 searchResults만 필터링
                  const rawTurnSources = Array.from(usedChunkIndices)
                    .filter(idx => idx < debateScenario.searchResults!.length)
                    .map(idx => debateScenario.searchResults![idx]);
                  
                  // 🔧 V56.0: sourcesCatalog id 포함
                  turnSources = enrichWithSourceId(rawTurnSources);
                  
                  console.log(`[🎯 Step 49 v3] 턴 ${i + 1} "${turn.name}": ${matchingSupports.length}개 매칭 (최고점: ${matchingSupports[0]?.score}) → ${turnSources.length}개 sources (with ids: ${turnSources.map(s => s.id).join(',')})`);
                  
                  // 🎯 추가 보강: 매칭된 출처가 2개 미만이면 전체에서 추가 (최소 3개 보장)
                  if (turnSources.length < 3 && debateScenario.searchResults.length > turnSources.length) {
                    const existingUrls = new Set(turnSources.map(s => s.url));
                    const additionalSources = debateScenario.searchResults
                      .filter((s: any) => !existingUrls.has(s.url))
                      .slice(0, 3 - turnSources.length);
                    // 🔧 V56.0: 추가 sources에도 id 포함
                    turnSources = [...turnSources, ...enrichWithSourceId(additionalSources)];
                    console.log(`[🎯 Step 49 v3] 턴 ${i + 1}: 보강하여 ${turnSources.length}개 sources (with ids: ${turnSources.map(s => s.id).join(',')})`);
                  }
                } else {
                  // 매칭되는 게 없어도 전체 sources 중 일부 표시 (Perplexity 스타일)
                  // 🔧 V56.0: sourcesCatalog id 포함
                  turnSources = enrichWithSourceId(debateScenario.searchResults.slice(0, 3));
                  console.log(`[🎯 Step 49 v3] 턴 ${i + 1} "${turn.name}": 매칭 없음 → 상위 ${turnSources!.length}개 sources 사용 (with ids: ${turnSources.map(s => s.id).join(',')})`);
                }
              } else {
                // fallback: groundingSupports 없어도 searchResults에서 상위 3개 할당
                if (debateScenario.searchResults && debateScenario.searchResults.length > 0) {
                  // 🔧 V56.0: sourcesCatalog id 포함
                  turnSources = enrichWithSourceId(debateScenario.searchResults.slice(0, 3));
                  console.log(`[🎯 Step 49 v3] 턴 ${i + 1}: groundingSupports 없음 → 상위 ${turnSources!.length}개 sources 할당 (with ids: ${turnSources.map(s => s.id).join(',')})`);
                } else {
                  turnSources = null;
                  console.log(`[🎯 Step 49 v3] 턴 ${i + 1}: groundingSupports 없음, searchResults도 없음`);
                }
              }
              
              // 🔧 Step 105: turn 객체에 sources 할당 (캐시 저장 시 사용)
              (turn as any).sources = turnSources;
              (turn as any).isGrounded = turnSources && turnSources.length > 0;
              
              // 🔧 Step 105b: 추론 화자 추적 (Inference Loop 방지)
              // sources가 없는 화자를 세션에 기록하여 다음 추천에서 제외
              // sessionInferredKey는 위에서 이미 선언됨
              if (!turnSources || turnSources.length === 0) {
                // @ts-ignore
                if (!sessionCache.has(sessionInferredKey)) {
                  // @ts-ignore
                  sessionCache.set(sessionInferredKey, new Set<string>());
                }
                // @ts-ignore
                const inferredSet = sessionCache.get(sessionInferredKey) as Set<string>;
                inferredSet.add(turn.name);
                console.log(`[🔧 Step 105b] 추론 화자 추가: "${turn.name}" (총 ${inferredSet.size}명)`);
              }
              
              const turnMessage = await storage.createGroupChatMessage({
                groupChatId: groupChat.id,
                content: turnContent,
                senderId: null,
                senderName: null,
                agentId: null,
                agentName: turn.name,  // 구체적 페르소나 이름
                questionAsked: i === 0 ? question.trim() : null,
                analysisResult: null,
                debateMode: turn.role,  // 색상 구분용: initiator, target, oppose, support, authority
                metaPromptSnapshot: null,
                matrixSnapshot: null,
                sources: turnSources,  // 🎯 Step 48: 모든 턴에 sources 분배
                suggestionChips: suggestionChipsData  // 🎭 Step 46: 마지막 턴에 칩 데이터 저장
              });
              
              if (turnMessage) {
                await broadcastGroupChatMessage(groupChat.id, turnMessage);
                console.log(`[🎭 VERDICT v2] 턴 ${i + 1} 브로드캐스트: ${turn.name} (${turn.role})`);
                
                // 📚 Sources 업데이트 별도 브로드캐스트 (Perplexity 스타일 인라인 인용)
                // 스트리밍 중에 표시된 메시지에 sources를 실시간 추가
                if (turnSources && turnSources.length > 0) {
                  broadcastMessageSourcesUpdate(groupChat.id, turnMessage.id, turnSources);
                }
              }
              
              // 🚀 Step 95: 인위적 딜레이 제거 - 스트리밍이 자연스러운 페이싱 제공
              // 기존: 2초 대기 → 변경: 200ms (WebSocket 버퍼 플러시용)
              if (i < debateScenario.turns.length - 1) {
                await new Promise(resolve => setTimeout(resolve, 200)); // 최소 딜레이만 유지
              }
            } catch (turnError) {
              console.error(`[❌ VERDICT v2] 턴 ${i + 1} 저장 실패:`, turnError);
            }
          }
          
          // 🎬 Step 43: Phase 2 완료 - 타이핑 인디케이터 종료
          broadcastGroupChatStatus(groupChat.id, 'typing_end', {
            name: '전문가 패널',
            icon: '👥',
            backgroundColor: '#4B5563'
          });
          
          // lastMessageAt 다시 업데이트
          await storage.updateGroupChat(groupChat.id, {
            lastMessageAt: new Date()
          });
          
          console.log(`[🎭 VERDICT v2] 전체 완료: ${debateScenario.turns.length}턴, Authority: ${debateScenario.analysis?.identified_authority}`);
          
          // 🎯 Step 225: 초기 대화 모드 객관적 요약 SSE 전달
          if (debateScenario.objectiveSummary) {
            console.log(`[📋 Step 225] Broadcasting objective summary: "${debateScenario.objectiveSummary.substring(0, 50)}..."`);
            broadcastGroupChatStatus(groupChat.id, 'objective_summary', {
              summary: debateScenario.objectiveSummary,
              groupChatId: groupChat.id
            });
          }
          
          // 🎯 V59.0: anchor_teaser SSE는 AI 응답 전에 전송됨 (7811-7819행)
          // 메타데이터 저장은 턴 처리 후에 수행 (race condition 방지)
          // 🎬 V109.2: 메타데이터 저장 시에도 창작 장르 필터링 적용
          if (debateScenario.anchorTeaser || debateScenario.sourcesCatalog || debateScenario.fullCatalog) {
            try {
              const currentMeta = (groupChat.metadata as any) || {};
              // 🎬 V109.2: 창작 장르에서는 sourcesCatalog와 fullCatalog를 저장하지 않음
              const savedSourcesCatalog = isCreativeGenreForSources ? [] : (debateScenario.sourcesCatalog || []);
              const savedFullCatalog = isCreativeGenreForSources ? [] : (debateScenario.fullCatalog || []);
              
              await storage.updateGroupChat(groupChat.id, {
                metadata: {
                  ...currentMeta,
                  anchorTeaser: debateScenario.anchorTeaser || '',
                  sourcesCatalog: savedSourcesCatalog,
                  fullCatalog: savedFullCatalog,
                  isSimulation: debateScenario.isSimulation || false,
                  lastDeltaGeneration: 0
                }
              });
              console.log(`[📋 V59.0] anchorTeaser + fullCatalog(${savedFullCatalog.length}개) saved to groupChat metadata (after turns)`);
            } catch (metaError) {
              console.error(`[⚠️ V59.0] Failed to save metadata:`, metaError);
            }
          }
          
          // 🎬 V127.0: Watch Mode 완전 제거 - One-Shot 방식으로 통일
          // 모든 턴 수(4턴, 12턴, 50턴 등)를 한 번에 생성
          // Watch Mode는 더 이상 사용하지 않음
          const skipWatchModeV109 = true; // 🎬 V127.0: 항상 Watch Mode 스킵
          
          // 🎬 V109.0: Watch Mode 전역 스킵 가드
          if (!skipWatchModeV109) {
          // 🎬 V59.0: VERDICT v2용 Watch Mode 트리거 (비동기, 응답 차단 안 함)
          // SUMMON 서비스에서도 Watch Mode가 작동하도록 추가
          // 🎯 V67.0: fullCatalog 비어있어도 KnowledgePool fallback으로 시도
          {
            // 🔐 V60.4: groupChatId 격리 - 비동기 블록 시작 전에 고정 캡처
            const fixedGroupChatId = groupChat.id;
            const fixedMetadata = (groupChat.metadata as any) || {}; // 🔐 metadata도 고정 캡처
            const watchTraceId = `WATCH_VERDICT_${Date.now()}_${fixedGroupChatId}`;
            const watchRunId = `${fixedGroupChatId}:${watchTraceId}`; // 🔐 V60.4: 취소 토큰용 ID
            
            // 🎯 V60.8: Watch Lease 시스템 - 세션 기반 대화방 격리 (VERDICT v2)
            const watchSessionId2 = await getSessionIdForLease(guestToken || null, null);
            if (!watchSessionId2) {
              console.log(`[WATCH_SKIP_NO_SESSION] groupChatId=${fixedGroupChatId} - 세션 없음, Watch 생성 생략 (VERDICT v2)`);
            } else if (watchModeTriggeredGuard.has(fixedGroupChatId)) {
              // 🛡️ 서버 단 중복 실행 방지 guard (groupChatId당 1회만)
              console.log(`[WATCH] skipped TRACE_ID=${watchTraceId} - already triggered for groupChatId=${fixedGroupChatId}`);
            } else {
              // 🎯 V60.8: Lease 발급 (기존 lease는 자동 무효화)
              const watchLeaseId2 = issueWatchLease(watchSessionId2, fixedGroupChatId);
              
              watchModeTriggeredGuard.add(fixedGroupChatId);
              setTimeout(() => watchModeTriggeredGuard.delete(fixedGroupChatId), WATCH_SCRIPT_TTL_MS);
              
              console.log(`[WATCH_START] groupChatId=${fixedGroupChatId} traceId=${watchTraceId} watchRunId=${watchRunId} sessionId=${watchSessionId2} leaseId=${watchLeaseId2} (VERDICT v2)`);
              
              (async () => {
                try {
                  // 🔐 V60.4: 비동기 블록 내에서 fixedGroupChatId만 사용 (groupChat.id 참조 금지)
                  const { generateWatchModeScript, filterLowTrustSources, logQueryPlan, logSourceStats, isConceptualQuestion, transformToExplanatoryKeywords, checkRelevance } = await import('./search/watchModeGenerator');
                  // summonDebateEngine removed - debate feature disabled
                  const postProcessWatchMode = async (): Promise<{ turns: any[]; totalTokens: number }> => ({ turns: [], totalTokens: 0 });
                  
                  // 🎯 V67.0: FullCatalog 구성 - debateScenario 또는 KnowledgePool 캐시 Fallback
                  let searchResultsSourceV2 = debateScenario.fullCatalog || [];
                  let catalogSourceLabelV2 = 'debateScenario';
                  
                  // fullCatalog가 비어있으면 KnowledgePool 캐시에서 가져오기 시도
                  if (searchResultsSourceV2.length === 0) {
                    console.log(`[WATCH_FALLBACK] (VERDICT v2) debateScenario.fullCatalog=0, KnowledgePool 캐시 확인 중...`);
                    const { getOriginalQueryCache } = await import('./search/persistentKnowledgePool');
                    const cachedResults = await getOriginalQueryCache(question.trim());
                    if (cachedResults && cachedResults.results.length > 0) {
                      searchResultsSourceV2 = cachedResults.results.map(r => ({
                        title: r.title,
                        snippet: r.snippet || '',
                        source: r.source || '',
                        link: r.url,
                        url: r.url,
                        displayLink: r.source
                      }));
                      catalogSourceLabelV2 = 'KnowledgePool';
                      console.log(`[WATCH_FALLBACK] (VERDICT v2) ✅ KnowledgePool 캐시에서 ${searchResultsSourceV2.length}개 결과 복구`);
                    } else {
                      console.log(`[WATCH_FALLBACK] (VERDICT v2) ❌ KnowledgePool 캐시도 비어있음 - Watch 생성 생략`);
                      return; // fullCatalog 없으면 Watch 생성 불가
                    }
                  }
                  
                  // 언어 감지 (품질 게이트 전에 필요)
                  const hasKorean = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/.test(question.trim());
                  const hasJapanese = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/.test(question.trim());
                  const watchLang: 'ko' | 'en' | 'ja' = hasKorean ? 'ko' : hasJapanese ? 'ja' : 'en';
                  
                  // 🎯 CP1: 개념형 질문 감지 및 쿼리 플랜 로그 (VERDICT v2)
                  const isConceptualV2 = isConceptualQuestion(question.trim());
                  const transformedKeywordsV2 = isConceptualV2 ? transformToExplanatoryKeywords(question.trim(), watchLang) : [];
                  logQueryPlan(question.trim(), question.trim(), isConceptualV2, transformedKeywordsV2, watchTraceId);
                  
                  // FullCatalog 초기 구성 (필터링 전)
                  let rawCatalogV2 = searchResultsSourceV2.slice(0, 15).map((r: any, i: number) => ({
                    id: r.id || (i + 1),
                    title: r.title || '',
                    snippet: r.snippet || '',
                    source: r.source || r.displayLink || '',
                    displayLink: r.displayLink || r.source || '',
                    link: r.link || r.url || ''
                  }));
                  
                  // 🎯 CP1: Low-trust 도메인 필터링 (VERDICT v2)
                  const { filtered: filteredV2, removed: removedV2, stats: statsV2 } = filterLowTrustSources(rawCatalogV2, watchTraceId);
                  logSourceStats(statsV2, watchTraceId);
                  
                  // 필터링된 결과 사용 (id 재할당)
                  const watchFullCatalog = filteredV2.slice(0, 15).map((r: any, i: number) => ({
                    ...r,
                    id: i + 1
                  }));
                  
                  // 🎯 CP1: 관련성 검사 (VERDICT v2)
                  const relevanceCheckV2 = checkRelevance(question.trim(), watchFullCatalog, 10);
                  console.log(`[WATCH_RELEVANCE] traceId=${watchTraceId} relevant=${relevanceCheckV2.relevantCount}/15 threshold=10 passed=${relevanceCheckV2.isRelevant}`);
                  
                  // 🎯 V79.0: 초기 4턴 구성 - speakerLabel 우선 사용
                  const initialTurns = (debateScenario.turns || []).slice(0, 4).map((t: any) => ({
                    name: t.speakerLabel || t.name || 'Unknown',
                    message: t.message || t.content || ''
                  }));
                  
                  // 🎯 V67.2: Hook Perspectives 우선 사용 (Speaker Sync - VERDICT v2)
                  // DB에 저장된 hookPerspectives가 있으면 그것을 사용, 없으면 debateScenario.turns에서 모든 unique speakers 추출
                  // 🔧 FIX: .slice(0, 4) 제거 → 전체 turns에서 unique speakers 추출
                  // 🎯 V67.3: Intervention 역할 필터링 (host, fact 등 중재자 역할 제외)
                  // 🔧 V67.3.1: 대소문자, 공백, 변형 모두 처리하는 강화된 필터
                  const isInterventionRole = (name: string): boolean => {
                    const normalized = name.toLowerCase().replace(/[\s_-]/g, '').trim();
                    // 정확히 매칭되는 패턴
                    const exactMatches = ['host', 'fact', 'factchecker', 'h', 'f', 'c', '진행자', '팩트체커', '사회자', 'mc', 'anchor', 'moderator'];
                    if (exactMatches.includes(normalized)) return true;
                    // 부분 매칭 패턴 (intervention 관련 키워드 포함)
                    const partialPatterns = [/^host/, /^fact/, /checker$/, /진행/, /팩트/, /사회/, /moderator/, /anchor/, /intervention/];
                    return partialPatterns.some(p => p.test(normalized));
                  };
                  
                  // 🎯 V79.0: Generic name 감지 함수 (VERDICT v2 전용)
                  const isGenericNameV79 = (name: string): boolean => {
                    if (!name) return true;
                    const normalized = name.trim().replace(/\s+/g, ' ');
                    if (normalized === '' || normalized === 'Unknown') return true;
                    const exactGeneric = new Set(['참여자', 'Participant', 'Speaker', '패널', '관계자', 'Unknown', '화자', 'Guest', '발언자']);
                    if (exactGeneric.has(normalized)) return true;
                    if (/^(참여자|Participant|Speaker|패널|관계자|화자|Guest|발언자)[\s\-_·.\d\w가-힣]*$/i.test(normalized)) return true;
                    if (/^speaker[\s_\-]?[\da-z]+$/i.test(normalized)) return true;
                    return false;
                  };
                  
                  // 🎯 V79.0: VERDICT v2 turns에서 speakerLabel 우선 사용하여 speaker 추출
                  // 핵심 변경: t.name 대신 t.speakerLabel을 우선 사용 (LLM이 생성한 좋은 라벨)
                  const allTurns = debateScenario.turns || [];
                  const seenSpeakerIds = new Set<string>();
                  const turnsPerspectives: Array<{name: string; role: string; dialogue: string; speakerId: string}> = [];
                  
                  for (const t of allTurns) {
                    // 🎯 V79.0: speakerLabel 우선, name 폴백, generic이면 role 사용
                    let bestName = t.speakerLabel || t.name || 'Unknown';
                    
                    // generic name이면 role 기반으로 대체
                    if (isGenericNameV79(bestName)) {
                      const roleBasedName = t.speaker_title || t.role || t.speaker?.title || '';
                      if (roleBasedName && !isGenericNameV79(roleBasedName)) {
                        console.log(`[V79.0_LABEL_FIX] (VERDICT v2) Generic "${bestName}" → Role-based "${roleBasedName}"`);
                        bestName = roleBasedName;
                      }
                    }
                    
                    const speakerId = t.speakerId || bestName.replace(/\s+/g, '_').toLowerCase();
                    
                    // 🎯 V67.3: intervention 역할 제외
                    if (!seenSpeakerIds.has(speakerId) && !isInterventionRole(bestName) && !isGenericNameV79(bestName)) {
                      seenSpeakerIds.add(speakerId);
                      turnsPerspectives.push({
                        name: bestName,
                        role: t.speaker_title || t.role || 'expert',
                        dialogue: t.message || t.content || '',
                        speakerId
                      });
                    }
                  }
                  
                  console.log(`[🎯 V79.0 SPEAKER_SYNC] (VERDICT v2) turns에서 추출: ${turnsPerspectives.length}명 [${turnsPerspectives.map(p => p.name).join(', ')}]`);
                  
                  const rawWatchPerspectives = fixedMetadata.hookPerspectives && fixedMetadata.hookPerspectives.length > 0
                    ? fixedMetadata.hookPerspectives
                    : turnsPerspectives;
                  
                  // 🎯 V74.0e: linkedReceiptIds를 FullCatalog ID로 재매핑 (VERDICT v2)
                  // rawCatalogV2 id → watchFullCatalog id 매핑 생성 (filtered 후 id 재할당 반영)
                  const rawIdToNewIdMapV2: Record<number, number> = {};
                  filteredV2.slice(0, 15).forEach((r: any, i: number) => {
                    const originalId = r.id || (i + 1);
                    rawIdToNewIdMapV2[originalId] = i + 1;
                  });
                  
                  // 🎯 V79.0: Role-based fallback labels (VERDICT v2)
                  const roleLabelsV79 = ['정치 분석가', '경제 전문가', '사회 논평가', '미디어 분석가', '법률 전문가', '역사 연구자', '시민 운동가', '업계 관계자', '기술 전문가', '문화 평론가'];
                  let roleLabelIndexV79 = 0;
                  
                  // 🎯 V74.0k + V79.0: supportive_indices 재매핑 + Generic name 필터링 (VERDICT v2)
                  const watchPerspectives = rawWatchPerspectives.map((p: any) => {
                    // 🎯 V79.0: Generic name 검증 및 대체
                    let sanitizedName = p.name;
                    if (isGenericNameV79(sanitizedName)) {
                      // role 기반 대체 시도
                      if (p.role && !isGenericNameV79(p.role) && p.role !== 'expert') {
                        sanitizedName = p.role;
                      } else {
                        // fallback: 고정 라벨 사용
                        sanitizedName = roleLabelsV79[roleLabelIndexV79 % roleLabelsV79.length];
                        roleLabelIndexV79++;
                      }
                      console.log(`[V79.0_WATCH_SANITIZE] Generic "${p.name}" → "${sanitizedName}"`);
                    }
                    
                    const basePerspective = { ...p, name: sanitizedName };
                    
                    // supportive_indices가 있으면 항상 재매핑 시도 (catalog 변경에 적응)
                    if (p.supportive_indices && p.supportive_indices.length > 0) {
                      const originalIds = p.supportive_indices.map((i: number) => i + 1);
                      const remappedIds = originalIds
                        .map((oldId: number) => rawIdToNewIdMapV2[oldId])
                        .filter((newId: number | undefined) => newId !== undefined);
                      
                      console.log(`[V74.0k_REMAP] (VERDICT v2) ${sanitizedName}: supportive_indices=[${p.supportive_indices.join(',')}] -> linkedReceiptIds=[${remappedIds.join(',')}]`);
                      return {
                        ...basePerspective,
                        linkedReceiptIds: remappedIds,
                        _remapped: true
                      };
                    }
                    
                    // supportive_indices 없으면 기존 linkedReceiptIds 사용
                    if (p.linkedReceiptIds && p.linkedReceiptIds.length > 0) {
                      console.log(`[V74.0k_KEEP] (VERDICT v2) ${sanitizedName}: using existing linkedReceiptIds`);
                      return basePerspective;
                    }
                    
                    console.log(`[V74.0k_EMPTY] (VERDICT v2) ${sanitizedName}: no supportive_indices or linkedReceiptIds`);
                    return { ...basePerspective, linkedReceiptIds: [], _remapped: true };
                  });
                  
                  const skippedCountV2 = rawWatchPerspectives.filter((p: any) => p._remapped === true).length;
                  const remappedCountV2 = watchPerspectives.length - skippedCountV2;
                  console.log(`[V74.0e_REMAP] (VERDICT v2) rawIdMap=${JSON.stringify(rawIdToNewIdMapV2)} total=${watchPerspectives.length} skipped=${skippedCountV2} remapped=${remappedCountV2}`);
                  
                  // 🎯 V74.0i: 재매핑 완료 후 hookPerspectives를 DB에 다시 저장 (VERDICT v2)
                  // supportive_indices도 보존하여 catalog 변경 시 재매핑 가능
                  if (remappedCountV2 > 0) {
                    try {
                      await db.update(groupChats)
                        .set({
                          metadata: {
                            ...fixedMetadata,
                            hookPerspectives: watchPerspectives.map((p: any) => ({
                              name: p.name,
                              role: p.role,
                              dialogue: p.dialogue,
                              basis: p.basis || '',
                              linkedReceiptIds: p.linkedReceiptIds || [],
                              supportive_indices: p.supportive_indices || [], // 🎯 V74.0j: 원본 indices 보존
                              speakerId: p.speakerId,
                              _remapped: true
                            })),
                            hookPerspectivesRemappedAt: Date.now()
                          }
                        })
                        .where(eq(groupChats.id, fixedGroupChatId));
                      console.log(`[V74.0i_PERSIST] (VERDICT v2) 재매핑된 hookPerspectives DB 저장 완료: ${watchPerspectives.length}명`);
                    } catch (persistErr) {
                      console.error(`[V74.0i_PERSIST] (VERDICT v2) 재매핑된 hookPerspectives 저장 실패:`, persistErr);
                    }
                  }
                  
                  console.log(`[🎯 SPEAKER_SYNC] (VERDICT v2) Watch에서 사용할 화자: [${watchPerspectives.map((p: any) => p.name).join(', ')}] (source=${fixedMetadata.hookPerspectives && fixedMetadata.hookPerspectives.length > 0 ? 'hookPerspectives' : 'cast+turns'})`);
                  
                  // 🎯 CP1-STEP1: WATCH_QUERY 로그 - question, finalQuery, lang/locale (VERDICT v2)
                  const embedCodeV2 = groupChat?.embedCode || fixedMetadata?.embedCode || 'N/A';
                  console.log(`[WATCH_QUERY] traceId=${watchTraceId} question="${question.trim().slice(0, 100)}" finalQuery="${question.trim()}" locale=${watchLang} embedCode=${embedCodeV2} source=${catalogSourceLabelV2} raw=${rawCatalogV2.length} filtered=${watchFullCatalog.length}`);
                  
                  console.log(`[WATCH] generating (VERDICT v2) TRACE_ID=${watchTraceId} fullCatalog=${watchFullCatalog.length} turns=${initialTurns.length} lang=${watchLang}`);
                  console.log(`[WATCH] MODE: computed watchMode=true`);
                  
                  const watchScript = await generateWatchModeScript({
                    question: question.trim(),
                    fullCatalog: watchFullCatalog,
                    perspectives: watchPerspectives,
                    initialTurns,
                    groupChatId: fixedGroupChatId, // 🔐 V60.4: 고정된 groupChatId 사용
                    useSyncedSpeakers: true // 🎯 V67.1: Hook 화자 고정 모드 (StanceCast 건너뜀)
                  });
                  
                  console.log(`[WATCH] script_ready (VERDICT v2) TRACE_ID=${watchTraceId} turns=${watchScript.totalTurns} groupChatId=${fixedGroupChatId}`);
                  
                  // 🎬 V59.2: Watch Mode Post-Process Pipeline 적용 (핵심!)
                  const processedWatch = postProcessWatchMode(watchScript, {
                    language: watchLang,
                    traceId: watchTraceId,
                    entityStances: null,
                  });
                  
                  // 🛡️ 기존 스키마 호환성 유지 + debug 추가
                  const finalTotalTurns = processedWatch?.debug?.turns ?? watchScript.totalTurns ?? 30;
                  const rawFinalTurnsV2 = processedWatch?.turns ?? watchScript.turns ?? [];
                  const debugInfo = processedWatch?.debug ?? { watchApplied: true, speakers: 0, turns: finalTotalTurns, pipelineStages: [] };
                  
                  // 🎯 V75.0: 스크립트에서 사용된 실제 speakerLabel 추출 (역동기화) (VERDICT v2)
                  const scriptLabelMapV2: Record<string, string> = {};
                  
                  // 🎯 V75.0c: generic label 패턴 (정규화 + regex로 모든 변형 포함) (VERDICT v2)
                  const isGenericLabelV2 = (label: string): boolean => {
                    if (!label) return true;
                    const normalized = label.trim().replace(/\s+/g, ' ');
                    if (normalized === '') return true;
                    const exactGeneric = new Set(['참여자', 'Participant', 'Speaker', '패널', '관계자', 'Unknown', '화자', 'Guest']);
                    if (exactGeneric.has(normalized)) return true;
                    if (/^(참여자|Participant|Speaker|패널|관계자|화자|Guest)[\s\-_.0-9A-Za-z]*$/i.test(normalized)) return true;
                    if (/^speaker[\s_\-]?[a-z0-9]+$/i.test(normalized)) return true;
                    return false;
                  };
                  
                  // 🎯 V80.1: speakerLabel 또는 speakerName 둘 다 확인 (postProcessWatchMode는 speakerName 사용)
                  for (const t of rawFinalTurnsV2) {
                    const labelValue = t.speakerLabel || t.speakerName;
                    if (t.speakerId && labelValue && !isGenericLabelV2(labelValue)) {
                      if (!scriptLabelMapV2[t.speakerId]) {
                        scriptLabelMapV2[t.speakerId] = labelValue.trim();
                      }
                    }
                  }
                  console.log(`[V80.1_SCRIPT_LABEL_EXTRACT] (VERDICT v2) scriptLabels=${Object.keys(scriptLabelMapV2).length} samples=[${Object.entries(scriptLabelMapV2).slice(0, 3).map(([k,v]) => `${k}:${v}`).join(', ')}]`);
                  
                  // 🎯 딜레이 비활성화 플래그 적용 (VERDICT v2)
                  const { applyWatchDelay, WATCH_DELAY_DISABLED, injectReferencesToTurns } = await import('./search/watchModeGenerator');
                  
                  // 🎯 V80.2: speakerLabel 최종 검증 - perspectives 풀네임 우선, 스크립트 폴백 (VERDICT v2)
                  // 대화방 표시에서는 풀네임(perspectives)을 사용하고, 메시지 내용에서는 LLM이 자연스럽게 축약 사용
                  const speakerIdToLabelMap: Record<string, string> = {
                    'host_진행자': '진행자',
                    'factchecker_팩트체커': '팩트체커',
                    'analyst_분석가': '분석가',
                    'speaker_c': '팩트체커 (C)',
                    'speaker_f': '진행자 (F)',
                    'speaker_a': '당사자 대변인 (A)',
                    'speaker_b': '비판적 분석가 (B)',
                    'speaker_d': '법무/PR 전문가 (D)',
                    'speaker_e': '여론 대표 (E)'
                  };
                  
                  // 🎯 V80.2: 스크립트에서 추출한 이름 먼저 적용 (폴백용)
                  for (const [speakerId, label] of Object.entries(scriptLabelMapV2)) {
                    speakerIdToLabelMap[speakerId] = label;
                  }
                  
                  // 🎯 V80.2: watchPerspectives 풀네임으로 덮어쓰기 (최우선 - 대화방 표시용)
                  for (const p of watchPerspectives) {
                    if (p.name && !isGenericLabelV2(p.name)) {
                      const speakerId = p.speakerId || p.name.replace(/\s+/g, '_').toLowerCase();
                      // perspectives의 풀네임이 스크립트 축약명보다 우선 (덮어쓰기)
                      speakerIdToLabelMap[speakerId] = p.name.trim();
                    }
                  }
                  console.log(`[V80.2_UNIFIED_LABEL_MAP] (VERDICT v2) scriptLabels=${Object.keys(scriptLabelMapV2).length} perspectives=${watchPerspectives.length} finalMapSize=${Object.keys(speakerIdToLabelMap).length}`);
                  
                  // 🎯 V86.0: references 필드 주입 (AI 추론 근거) - VERDICT v2
                  const turnsWithReferencesV2 = injectReferencesToTurns(rawFinalTurnsV2, watchFullCatalog);
                  console.log(`[V86.0] (VERDICT v2) References injected: ${turnsWithReferencesV2.filter((t: any) => t.references?.length > 0).length}/${turnsWithReferencesV2.length} turns have references`);
                  
                  const finalTurns = turnsWithReferencesV2.map((t: any) => {
                    // 🎯 V80.1: speakerLabel 또는 speakerName 사용
                    let correctedLabel = t.speakerLabel || t.speakerName || '';
                    const speakerId = t.speakerId || '';
                    
                    // speakerId 기반 label 매핑 확인 (우선 순위 1)
                    if (speakerIdToLabelMap[speakerId]) {
                      correctedLabel = speakerIdToLabelMap[speakerId];
                    }
                    // 🎯 V67.3.3b: 더 넓은 영문 label 감지 (부분 문자열 매치)
                    // "fact", "factchecker_C", "fact checker", "HOST" 등 모든 변형 캐치
                    else if (/fact|host|moderator|anchor|mc/i.test(correctedLabel) && !/[가-힣]/.test(correctedLabel)) {
                      // 한국어가 없는 영문 intervention 역할 감지
                      const idParts = speakerId.split('_');
                      if (idParts.length > 1 && /[가-힣]/.test(idParts.slice(1).join('_'))) {
                        // speakerId에 한국어 부분이 있으면 추출: host_진행자 → 진행자
                        correctedLabel = idParts.slice(1).join('_');
                      } else {
                        // 역할명 기반 폴백 - 영문 키워드로 한국어 역할 결정
                        if (/host|moderator|anchor|mc/i.test(correctedLabel)) {
                          correctedLabel = '진행자';
                        } else if (/fact/i.test(correctedLabel)) {
                          correctedLabel = '팩트체커';
                        }
                      }
                      console.log(`[WATCH_LABEL_FIX_BROADCAST] speakerId=${speakerId} oldLabel=${t.speakerLabel} newLabel=${correctedLabel}`);
                    }
                    
                    return {
                      ...t,
                      speakerLabel: correctedLabel,
                      meta: t.meta ? {
                        ...t.meta,
                        plannedDelayMs: applyWatchDelay(t.meta.plannedDelayMs || 3000)
                      } : t.meta
                    };
                  });
                  console.log(`[WATCH] delay_mode=${WATCH_DELAY_DISABLED ? 'INSTANT' : 'NORMAL'} (VERDICT v2)`);
                  
                  console.log(`[WATCH] postprocess_done (VERDICT v2) TRACE_ID=${watchTraceId} mode=watch speakers=${debugInfo.speakers} turns=${finalTotalTurns}`);
                  
                  // 🎯 V60.8: DB 저장 전 lease 유효성 검사 (세션 기반 대화방 격리)
                  if (!isLeaseValid(watchSessionId2, fixedGroupChatId, watchLeaseId2)) {
                    console.log(`[WATCH_LEASE_INVALID_ABORT] (VERDICT v2) groupChatId=${fixedGroupChatId} sessionId=${watchSessionId2} - DB 저장 생략 (lease 무효화됨)`);
                    return;
                  }
                  // 기존 취소 체크도 유지 (이중 안전장치)
                  if (isGroupChatCanceled(fixedGroupChatId)) {
                    console.log(`[WATCH_CANCELED_BY_GROUPCHAT] (VERDICT v2) groupChatId=${fixedGroupChatId} - DB 저장 생략`);
                    return;
                  }
                  
                  // 🎬 V59.2: HTTP Fallback용 DB 저장 (기존 스키마 호환 + debug 추가)
                  // 🔐 V60.4: fixedGroupChatId + fixedMetadata만 사용 (groupChat 참조 금지)
                  await db.update(groupChats)
                    .set({
                      metadata: {
                        ...fixedMetadata, // 🔐 V60.4: 기존 metadata 보존 (고정 스냅샷 사용)
                        watchScript: {
                          scriptId: watchScript.scriptId,
                          totalTurns: finalTotalTurns,
                          turns: finalTurns,
                          cadence: watchScript.cadence,
                          createdAt: Date.now(),
                          mode: 'watch',
                          debug: debugInfo
                        }
                      }
                    })
                    .where(eq(groupChats.id, fixedGroupChatId));
                  console.log(`[WATCH] saved_to_db (VERDICT v2) TRACE_ID=${watchTraceId} groupChatId=${fixedGroupChatId} [FIXED]`);
                  
                  // 🎯 V60.8: 브로드캐스트 전 lease 유효성 검사 (세션 기반 대화방 격리)
                  if (!isLeaseValid(watchSessionId2, fixedGroupChatId, watchLeaseId2)) {
                    console.log(`[WATCH_LEASE_INVALID_ABORT] (VERDICT v2) groupChatId=${fixedGroupChatId} sessionId=${watchSessionId2} - 브로드캐스트 생략 (lease 무효화됨)`);
                    return;
                  }
                  // 기존 취소 체크도 유지 (이중 안전장치)
                  if (isWatchRunCanceled(watchRunId) || isGroupChatCanceled(fixedGroupChatId)) {
                    console.log(`[WATCH_CANCELED] (VERDICT v2) groupChatId=${fixedGroupChatId} - 브로드캐스트 생략`);
                    return;
                  }
                  
                  // 🎯 V60.5: Watch Mode objective_summary 브로드캐스트 (논쟁 배경 설명)
                  if (watchScript.objectiveSummary) {
                    console.log(`[📋 V60.5 Watch] Broadcasting objective summary: "${watchScript.objectiveSummary.substring(0, 50)}..."`);
                    broadcastGroupChatStatus(fixedGroupChatId, 'objective_summary', {
                      summary: watchScript.objectiveSummary,
                      groupChatId: fixedGroupChatId
                    });
                  }
                  
                  // 🎯 V66.3: SSE 재시도 로직 - 새 대화방에서 클라이언트 연결 대기 (VERDICT v2, fire-and-forget)
                  const { broadcastWithRetryAsync } = await import('./broadcast');
                  const watchScriptData = {
                    groupChatId: fixedGroupChatId,
                    status: 'watch_script_ready',
                    watchScript: {
                      scriptId: watchScript.scriptId,
                      totalTurns: finalTotalTurns,
                      turns: finalTurns,
                      cadence: watchScript.cadence,
                      mode: 'watch',
                      debug: debugInfo,
                      objectiveSummary: watchScript.objectiveSummary,
                    },
                    traceId: watchTraceId,
                    watchRunId: watchRunId
                  };
                  
                  // 최대 5회 재시도, 1초 간격으로 클라이언트 연결 대기 (비동기, 논블로킹)
                  broadcastWithRetryAsync(
                    'group_chat_status',
                    watchScriptData,
                    `group_chat_status_${fixedGroupChatId}_watch_script_ready`,
                    { maxRetries: 5, delayMs: 1000, groupChatId: fixedGroupChatId }
                  );
                  
                  console.log(`[WATCH_BROADCAST] groupChatId=${fixedGroupChatId} watchRunId=${watchRunId} (async retry initiated, VERDICT v2)`);
                  
                } catch (watchModeError) {
                  console.error(`[WATCH] error (VERDICT v2) TRACE_ID=${watchTraceId}`, watchModeError);
                }
              })();
            }
          }
          } // 🎬 V109.0: Watch Mode 스킵 조건 종료 (if (!skipWatchModeV109))
          
          // 🎬 V109.0: Watch Mode 스킵 로그
          if (skipWatchModeV109) {
            console.log(`[🎬 V109.0] One-Shot Scene 완료 - Watch Mode 전체 스킵. Turns: ${debateScenario.turns?.length || 0}, Genre: ${scenarioContext?.genre || ''}, hasScenarioContext: ${!!scenarioContext}`);
          }
          
          // 🆕 LLM이 생성한 추천 질문 + Deep Dive 질문을 SSE로 프론트엔드에 전달
          if ((debateScenario.suggestedQuestions && debateScenario.suggestedQuestions.length > 0) ||
              (debateScenario.deepDiveQuestions && debateScenario.deepDiveQuestions.length > 0)) {
            console.log(`[🔮 SuggestedQuestions SSE] Broadcasting ${debateScenario.suggestedQuestions?.length || 0} suggested + ${debateScenario.deepDiveQuestions?.length || 0} deepDive questions (clientRequestId=${clientRequestId || 'none'})`);
            broadcastGroupChatStatus(groupChat.id, 'suggested_questions', {
              questions: debateScenario.suggestedQuestions || [],
              deepDiveQuestions: debateScenario.deepDiveQuestions || [],
              clientRequestId: clientRequestId || null,
              groupChatId: groupChat.id
            });
          }
          
          // ═══════════════════════════════════════════════════════════════════════════════
          // 🎭 Step 84: 토론 결과 캐싱 - 첫 질문(후속 질문 아님)만 캐싱
          // ═══════════════════════════════════════════════════════════════════════════════
          if (!isFollowUp && !mainCharacter) {
            try {
              // 🔧 Step 94 Fix: turn.message → content로 변환 (캐시 호환성)
              // 🎯 Step 100b Fix: 캐시에 새로운 턴 구조 저장 (speaker_icon, speaker_title 포함)
              const debateMessages = debateScenario.turns.map((turn: any) => ({
                role: turn.role || 'assistant',
                content: turn.message || turn.content || '', // message가 실제 필드
                name: turn.name || '',
                speaker_icon: turn.speaker_icon || '💬',
                speaker_title: turn.speaker_title || '',
                agentId: turn.agentId || null,
                sources: turn.sources || [],
                isGrounded: turn.isGrounded ?? null
              }));
              
              // 🔧 유효한 메시지만 저장 (빈 content 제외)
              const validDebateMessages = debateMessages.filter((m: any) => m.content && m.content.length > 0);
              console.log(`[🎭 Step 94] 캐시 저장 준비: ${validDebateMessages.length}/${debateMessages.length}개 유효`);
              
              // 발언자 이름 추출 (🎯 Step 225: SPEAKER: 접두사 및 시스템 태그 제거 - 정확 일치만)
              const exactSystemTags = ['METADATA_PERSONAS', 'OBJECTIVE_SUMMARY', '/METADATA_PERSONAS', '/OBJECTIVE_SUMMARY'];
              const speakerNames = [...new Set(debateScenario.turns.map((turn: any) => {
                let name = turn.name || turn.role || '';
                // SPEAKER: 접두사 제거
                name = name.replace(/^SPEAKER:/i, '').trim();
                return name;
              }).filter((name: string) => {
                if (!name) return false;
                const upperName = name.toUpperCase().trim();
                // 정확한 일치만 필터링 (실제 인물 이름 "Speaker Mike Johnson" 등은 보존)
                const isExactSystemTag = exactSystemTags.includes(upperName);
                const isBracketedTag = /^\[?(METADATA_PERSONAS|OBJECTIVE_SUMMARY|END_SPEAKER|\/METADATA_PERSONAS|\/OBJECTIVE_SUMMARY)\]?$/i.test(name.trim());
                return !isExactSystemTag && !isBracketedTag;
              }))] as string[];
              
              // 캐시 저장 (유효한 메시지만 + 🎯 Step 160: 추천 질문도 함께 저장)
              // 🌍 Step 214: Include languageCode in cache to separate by language
              // 🎯 Step 225: isInitialDebate 전달하여 2명 미만 발언자 캐시 저장 거부
              if (validDebateMessages.length > 0) {
                await debateCacheService.save(
                  sourceUrl || null,
                  question.trim(),
                  validDebateMessages,
                  speakerNames,
                  24, // 24시간 TTL
                  debateScenario.suggestedQuestions || undefined,
                  debateScenario.deepDiveQuestions || undefined,
                  languageCode,
                  isInitialDebate
                );
              }
            } catch (cacheError) {
              console.error(`[🎭 Step 84] Cache save error:`, cacheError);
            }
          }
          
          // ═══════════════════════════════════════════════════════════════════════════════
          // 🚀 Step 56: Preemptive Background Search - 첫 답변 완료 후 즉시 2차 검색 시작
          // ═══════════════════════════════════════════════════════════════════════════════
          if (poolId) {
            console.log(`[🚀 Step 56] Phase 2 완료 → 백그라운드 검색 트리거`);
            
            // Initialize background search state if not exists
            initBackgroundSearch(poolId);
            
            // Trigger immediate background search for next round
            triggerImmediateBackgroundSearch(poolId, question.trim());
            
            console.log(`[🚀 Step 56] ✅ 백그라운드 Deep Search 시작됨 - 사용자 대기 시간 0초!`);
          }
          
        } catch (error) {
          console.error(`[❌ VERDICT v2] 생성 오류:`, error);
        }
      });

      // 🧠 Step 51 CRITICAL FIX: Knowledge Pool 초기화 완료 대기 (응답 전 필수!)
      // 이전에는 응답을 먼저 보내고 poolId가 null이 되어 Deep Search가 작동하지 않았음
      let finalPoolId: string | null = poolId || null;
      let poolCreationAttempted = false;
      let poolCreationFailed = false;
      
      if (knowledgePoolPromise) {
        poolCreationAttempted = true;
        try {
          console.log(`[🧠 Step 51 FIX] 응답 전 Knowledge Pool 초기화 완료 대기 중...`);
          const poolResult = await knowledgePoolPromise;
          if (poolResult && poolResult.pool && poolResult.pool.id) {
            finalPoolId = poolResult.pool.id;
            console.log(`[🧠 Step 51 FIX] ✅ poolId 획득 성공: ${finalPoolId}`);
          } else {
            console.warn(`[🧠 Step 51 FIX] ⚠️ Knowledge Pool 결과가 없음 - 재시도 중...`);
            poolCreationFailed = true;
          }
        } catch (poolError) {
          console.error(`[🧠 Step 51 FIX] ❌ Knowledge Pool 대기 중 오류:`, poolError);
          poolCreationFailed = true;
        }
        
        // 🧠 폴백: 첫 시도 실패 시 동기적 재시도 (최대 1회)
        if (poolCreationFailed && !finalPoolId) {
          try {
            console.log(`[🧠 Step 51 FIX] 🔄 Knowledge Pool 재시도 (동기)...`);
            // 🎯 V89.0: groupChatId 필수 전달 (세션 격리)
            const retryResult = await initializeKnowledgePool(question.trim(), groupChatId, undefined, sourceUrl);
            if (retryResult && retryResult.pool && retryResult.pool.id) {
              finalPoolId = retryResult.pool.id;
              sessionCache.set(sessionPoolKey, finalPoolId);
              console.log(`[🧠 Step 51 FIX] ✅ 재시도 성공! poolId=${finalPoolId}`);
              poolCreationFailed = false;
            }
          } catch (retryError) {
            console.error(`[🧠 Step 51 FIX] ❌ 재시도도 실패:`, retryError);
          }
        }
      }
      
      // 최종 상태 로깅
      if (poolCreationAttempted) {
        if (finalPoolId) {
          console.log(`[🧠 Step 51 FIX] 🎉 최종 poolId: ${finalPoolId} (Deep Search 활성화)`);
        } else {
          console.warn(`[🧠 Step 51 FIX] ⚠️ poolId=null - Deep Search 비활성화 (Native Search 사용)`);
        }
      }
      
      // 🧠 Step 51: Deep Search 가용성 명시적 플래그
      const deepSearchAvailable = finalPoolId !== null;
      
      // 🎬 V546.4: userMessage가 null일 수 있음 (coreSituation 스킵 시)
      res.json({ 
        message: userMessage || { id: null, content: null, skipped: true },
        status: 'processing',
        info: '시나리오 생성 중입니다. 잠시 후 답변이 표시됩니다.',
        poolId: finalPoolId,  // 🧠 Step 51 Fix: 이제 항상 유효한 poolId 반환
        deepSearchAvailable  // 🧠 Step 51: Deep Search 활성화 여부 명시
      });
    } catch (error) {
      console.error("Error generating scenario:", error);
      res.status(500).json({ message: "Failed to generate scenario" });
    }
  });

  // 특정 그룹 채팅 정보 조회
  app.get('/api/group-chats/:groupChatId', isAuthenticated, checkGroupChatAccess, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const userId = req.user.id;

      // 그룹 채팅 기본 정보
      const groupChat = await storage.getGroupChat(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "Group chat not found" });
      }

      // 멤버 목록 조회
      let members = await storage.getGroupChatMembers(groupChatId);

      // 🔄 공유 채팅방인 경우 자동 멤버 등록
      if (groupChat.sharingMode === 'shared') {
        const isMember = members.some(member => member.userId === userId);
        if (!isMember) {
          console.log(`[자동 멤버 추가] 공유 채팅방 ${groupChatId}에 사용자 ${userId} 추가`);
          await storage.addGroupChatMember({
            groupChatId,
            userId
          });
          // 멤버 목록 다시 조회
          members = await storage.getGroupChatMembers(groupChatId);
        }
      }

      // 💡 NEW 뱃지 제거: 사용자가 처음 채팅방을 열었을 때 firstViewedAt 설정
      await storage.markGroupChatAsViewed(userId, groupChatId);

      // 멤버 정보에 사용자 세부 정보 포함
      const membersWithUserDetails = await Promise.all(
        members.map(async (member) => {
          const user = await storage.getUser(member.userId);
          return {
            ...member,
            user: user || { id: member.userId, email: `${member.userId}@univ.edu` }
          };
        })
      );

      // 에이전트 목록
      const agents = await storage.getGroupChatAgents(groupChatId);
      
      // 에이전트 정보 포함
      const agentsWithDetails = await Promise.all(
        agents.map(async (groupAgent) => {
          const agent = await storage.getAgent(groupAgent.agentId);
          return {
            ...groupAgent,
            agent
          };
        })
      );

      // 🚀 프롬프트 사전 생성 (백그라운드 비동기 처리 - 응답 속도 영향 없음)
      setImmediate(async () => {
        try {
          const { preloadGroupChatPrompts } = await import('./promptCache');
          await preloadGroupChatPrompts(groupChatId, userId, storage);
        } catch (error) {
          console.error('[프롬프트 사전 생성 실패]:', error);
        }
      });

      res.json({
        ...groupChat,
        provider: groupChat.provider || 'openai', // LLM 제공자 명시적 포함
        members: membersWithUserDetails,
        agents: agentsWithDetails
      });
    } catch (error) {
      console.error("Error fetching group chat:", error);
      res.status(500).json({ message: "Failed to fetch group chat" });
    }
  });

  // 그룹 채팅 메시지 조회
  app.get('/api/group-chats/:groupChatId/messages', isAuthenticated, checkGroupChatAccess, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const userId = req.user.id;
      
      // 페이지네이션 파라미터 (증분 업데이트 지원)
      const limit = req.query.limit ? parseInt(req.query.limit) : undefined;
      const offset = req.query.offset ? parseInt(req.query.offset) : undefined;
      
      console.log(`📊 메시지 조회 요청: groupChatId=${groupChatId}, limit=${limit}, offset=${offset}`);

      const messages = await storage.getGroupChatMessages(groupChatId, limit, offset);
      
      // 🎯 V57.0: groupChat 메타데이터 조회 (fullCatalog HTTP fallback용)
      const groupChat = await storage.getGroupChat(groupChatId);
      
      // 메시지에 발신자/에이전트 정보 추가
      const messagesWithDetails = await Promise.all(
        messages.map(async (message) => {
          let sender = null;
          let agent = null;

          if (message.senderId) {
            sender = await storage.getUser(message.senderId);
          }

          if (message.agentId) {
            agent = await storage.getAgent(message.agentId);
          }

          return {
            ...message,
            sender,
            agent
          };
        })
      );

      // 🎯 V57.0: groupChat 메타데이터에서 fullCatalog 가져와 첫 번째 메시지에 주입
      const groupChatMeta = (groupChat?.metadata as any) || {};
      if (messagesWithDetails.length > 0) {
        if (groupChatMeta.anchorTeaser) {
          (messagesWithDetails[0] as any)._anchorTeaser = groupChatMeta.anchorTeaser;
        }
        (messagesWithDetails[0] as any)._sourcesCatalog = groupChatMeta.sourcesCatalog || [];
        (messagesWithDetails[0] as any)._fullCatalog = groupChatMeta.fullCatalog || [];
        (messagesWithDetails[0] as any)._isSimulation = groupChatMeta.isSimulation || false;
        if (groupChatMeta.fullCatalog?.length > 0) {
          console.log(`[🎯 V57.0] Injected fullCatalog(${groupChatMeta.fullCatalog.length}개) into groupChats API response`);
        }
      }

      res.json(messagesWithDetails);
    } catch (error) {
      console.error("Error fetching group chat messages:", error);
      res.status(500).json({ message: "Failed to fetch group chat messages" });
    }
  });

  // 그룹 채팅 메시지 전송
  app.post('/api/group-chats/:groupChatId/messages', isAuthenticated, checkGroupChatAccess, async (req: any, res) => {
    console.log('🔥🔥🔥 라우트 핸들러 실행됨! 🔥🔥🔥');
    console.log('🔥 POST 요청 도달! URL:', req.url, 'Body:', JSON.stringify(req.body, null, 2));
    
    const groupChatId = parseInt(req.params.groupChatId);
    let isLocked = false;
    let sentTypingEnd = false; // 🚫 중복 typing_end 발송 방지 플래그
    
    // 🚫 안전한 typing_end 발송 (중복 방지)
    const safeTypingEnd = async () => {
      if (sentTypingEnd) {
        console.log(`[🚫 BLOCKED] typing_end 중복 발송 차단`);
        return;
      }
      sentTypingEnd = true;
      try {
        const { broadcastGroupChatStatus } = await import('./broadcast');
        broadcastGroupChatStatus(groupChatId, 'typing_end');
        console.log(`[🚫 SAFE] typing_end 발송 완료 (중복 방지)`);
      } catch (error) {
        console.error(`[🚫 ERROR] typing_end 발송 실패:`, error);
      }
    };
    
    try {
      const userId = req.user.id;
      const { content, targetAgentIds, replyOrder } = req.body;
      
      console.log('[서버] 수신된 데이터:', { content: content?.slice(0, 50), targetAgentIds, replyOrder });

      // SECURITY FIX: Authorization checks FIRST before any response status operations
      // Master Admin은 모든 그룹 채팅에 접근 가능
      if (userId !== 'master_admin') {
        // 그룹 채팅 정보 조회
        const groupChat = await storage.getGroupChat(groupChatId);
        
        // 사용자가 이 그룹 채팅의 멤버인지 확인
        const members = await storage.getGroupChatMembers(groupChatId);
        let isMember = members.some(member => String(member.userId) === String(userId));
        
        // 🔄 공유 채팅방인 경우 자동 멤버 등록
        if (!isMember && groupChat?.sharingMode === 'shared') {
          console.log(`[자동 멤버 추가] 공유 채팅방 ${groupChatId}에 사용자 ${userId} 추가 (메시지 전송)`);
          await storage.addGroupChatMember({
            groupChatId,
            userId
          });
          isMember = true; // 멤버로 등록됨
        }
        
        if (!isMember) {
          return res.status(403).json({ message: "Access denied" });
        }
      }

      const { broadcastGroupChatStatus } = await import('./broadcast');

      // 메시지를 큐에 추가하여 대화 맥락 업데이트
      messageQueue.enqueue({
        groupChatId,
        content,
        senderId: userId
      });

      // 🚫 기존 검증된 fingerprint-based 중복 방지 시스템만 사용
      // 🚫 기존 사용자 메시지 중복 방지 (보조)
      if (isUserMessageDuplicate(userId, content, groupChatId)) {
        cleanupOldUserMessages(); // 메모리 정리
        return res.status(409).json({ 
          message: "같은 내용의 메시지를 최근에 보내셨습니다. 잠시 후 다시 시도해 주세요.",
          isDuplicate: true,
          waitTime: MESSAGE_DUPLICATE_WINDOW_MS / 1000
        });
      }
      
      // 🎯 userTurnId 생성 (안정적인 messageKey 시스템)
      const userTurnId = `${Date.now()}_${userId}_${Math.random().toString(36).substring(2, 8)}`;
      console.log(`[🔑 MESSAGE KEY] userTurnId 생성: ${userTurnId}`);
      
      // 🚫 turnId 기반 중복 방지 (추가 보안)
      if (isAlreadyProcessed(userTurnId)) {
        return res.status(409).json({ message: "Duplicate request detected", userTurnId });
      }

      // 사용자 메시지 생성
      const userMessage = await storage.createGroupChatMessage({
        groupChatId,
        content,
        senderId: userId,
        targetAgentIds,
        replyOrder,
        userTurnId // 🎯 userTurnId 추가
      });
      
      // 📝 Thread에 사용자 메시지 추가
      try {
        const user = await storage.getUser(userId);
        const userName = user?.firstName || user?.username || userId;
        await appendMessageToThread(groupChatId, `User: ${userName}`, content);
      } catch (threadError) {
        console.error('[ThreadManager] Failed to append user message to thread:', threadError);
      }
      
      // 🔄 Thread context trimming: Check and trim if token limit exceeded (백그라운드)
      setImmediate(async () => {
        try {
          const { checkAndTrimThread } = await import('./threadManager');
          await checkAndTrimThread(groupChatId);
        } catch (trimError) {
          console.error('[ThreadManager] Failed to check/trim thread:', trimError);
        }
      });
      
      // 📡 채팅 목록 업데이트 SSE 이벤트 발송
      const { broadcastWithEventId } = await import('./broadcast');
      broadcastWithEventId('chat_list_update', { 
        groupChatId, 
        timestamp: new Date().toISOString(),
        lastMessage: { content, senderId: userId }
      }, `chat_list_${groupChatId}_${userMessage.id}`);

      // ⚡ 즉시 응답 반환 (브라우저 HTTP 연결 블락 방지)
      res.json({ 
        userMessage, 
        success: true
      });

      // 🤖 자동 에이전트 선택 시스템
      let finalTargetAgentIds = targetAgentIds;
      
      // @로 시작하지 않는 메시지: AI가 자동으로 적절한 에이전트 선택
      if (!content.trim().startsWith('@')) {
        console.log('[🤖 자동 선택 모드] @멘션이 없는 질문 - AI가 적절한 에이전트 선택');
        
        // 그룹 채팅의 에이전트들 조회
        const groupAgents = await storage.getGroupChatAgents(groupChatId);
        
        // 사용 가능한 에이전트 목록 생성
        const availableAgentsForSelection: Array<{ id: number; name: string; description: string }> = [];
        for (const groupAgent of groupAgents) {
          const agent = await storage.getAgent(groupAgent.agentId);
          if (agent) {
            availableAgentsForSelection.push({
              id: agent.id,
              name: agent.name,
              description: agent.description || ''
            });
          }
        }
        
        if (availableAgentsForSelection.length === 0) {
          console.log('[🤖 자동 선택] 사용 가능한 에이전트 없음');
          await safeTypingEnd();
          cleanupOldTurnIds();
          return;
        }
        
        try {
          // AI가 질문을 분석하고 적절한 에이전트 선택
          const selectionResult = await selectAgentsForQuestion(
            content,
            availableAgentsForSelection,
            1, // 최소 1명
            3  // 최대 3명
          );
          
          // 🛡️ 안전장치: GPT가 선택한 ID를 사용 가능한 에이전트 목록으로 필터링
          const validAgentIds = availableAgentsForSelection.map(a => a.id);
          finalTargetAgentIds = selectionResult.selectedAgentIds.filter(id => validAgentIds.includes(id));
          
          // 필터링 후 에이전트가 없으면 폴백
          if (finalTargetAgentIds.length === 0) {
            finalTargetAgentIds = [availableAgentsForSelection[0].id];
            console.log(`[🤖 필터 폴백] 유효한 에이전트 없음, ${availableAgentsForSelection[0].name} 선택`);
          } else {
            console.log(`[🤖 자동 선택 완료] ${finalTargetAgentIds.length}명 선택: ${finalTargetAgentIds.join(', ')}`);
            console.log(`[🤖 선택 이유] ${selectionResult.reasoning}`);
          }
          
        } catch (error) {
          console.error('[🤖 자동 선택 오류]:', error);
          // 오류 시 첫 번째 에이전트 선택
          finalTargetAgentIds = [availableAgentsForSelection[0].id];
          console.log(`[🤖 폴백] ${availableAgentsForSelection[0].name} (ID: ${availableAgentsForSelection[0].id}) 선택`);
        }
      }

      console.log('[다중 에이전트 시스템] 질문 처리 시작');
      console.log(`[DEBUG] finalTargetAgentIds:`, finalTargetAgentIds);

      // RACE CONDITION FIX: Use atomic locking instead of separate check+set
      const lockResult = await storage.lockGroupChatForResponse(groupChatId);
      if (!lockResult.success) {
        // 이미 응답 반환했으므로 로그만 출력
        console.log(`[🔒 LOCK FAILED] 다른 에이전트가 응답 중: ${lockResult.currentRespondingAgent}`);
        return;
      }
      isLocked = true; // Track that we successfully locked

      // 그룹 채팅 정보 및 언어 레벨 조회
      const groupChat = await storage.getGroupChatById(groupChatId);
      const languageLevel = groupChat?.languageLevel ?? null; // null = 미적용 (제약 없음)
      console.log(`[언어 레벨] 그룹 채팅 ${groupChatId}: 레벨 ${languageLevel === null ? '미적용' : languageLevel}`);

      // 그룹 채팅의 에이전트들 조회
      const groupAgents = await storage.getGroupChatAgents(groupChatId);
      
      // 사용 가능한 에이전트 목록 생성
      const availableAgents: Agent[] = [];
      for (const groupAgent of groupAgents) {
        const agent = await storage.getAgent(groupAgent.agentId);
        if (agent) {
          availableAgents.push(agent);
        }
      }
      
      if (availableAgents.length === 0) {
        // 🔓 Lock 해제 필수 (lock leak 방지)
        await storage.unlockGroupChatResponse(groupChatId);
        await safeTypingEnd();
        cleanupOldTurnIds(); // 메모리 정리
        return res.json({ error: '사용 가능한 에이전트가 없습니다.' });
      }

      // 🔑 언어 감지 (기존 방식 사용)
      let detectedLanguage = 'en'; // 기본값
      
      try {
        // 첫 번째 에이전트 기준으로 언어 감지
        detectedLanguage = await resolveUserLanguage(groupChatId, userId, availableAgents[0].id, content, storage, languageLevel);
        console.log(`[🔑 언어 감지 완료] userTurnId: ${userTurnId}, language: ${detectedLanguage}`);
      } catch (error) {
        console.error(`[🔑 언어 감지 오류] userTurnId: ${userTurnId}:`, error);
        detectedLanguage = 'en'; // fallback
      }

      // 🧹 기존 시스템 사용 - 별도 캐시 처리 불필요

      // 🎯 Phase 1: finalTargetAgentIds 우선 처리 - 멘션된 또는 자동 선택된 에이전트만 응답
      if (finalTargetAgentIds && finalTargetAgentIds.length > 0) {
        // @모두가 아닌 특정 에이전트 멘션 처리
        if (!finalTargetAgentIds.some((id: any) => Number(id) === -1)) {
          console.log(`[🎯 TARGET MODE] 타겟 에이전트: ${finalTargetAgentIds.join(',')}`);
          
          // 멘션된 또는 자동 선택된 에이전트만 필터링
          const mentionedAgents = availableAgents.filter(agent =>
            finalTargetAgentIds.includes(agent.id)
          );

          if (mentionedAgents.length > 0) {
            try {
              // 🔑 감지된 언어 사용
              const userLanguage = detectedLanguage;
              console.log(`[🔑 멘션 언어 사용] 사용자: ${userId}, 결과: ${userLanguage} (userTurnId: ${userTurnId})`);
              
              // ✅ 시나리오 스킵 & 직접 응답 생성 (싱글톤 사용)
              const { AgentOrchestrator } = await import('./agentOrchestrator');
              const orchestrator = AgentOrchestrator.getInstance();
              
              const directResponse = await orchestrator.handleDirectMention(
                mentionedAgents,
                content,
                groupChatId,
                userId,
                userTurnId, // 🎯 userTurnId 전달
                userLanguage // 🌍 해결된 사용자 언어 전달
              );

              // 🎯 점진적 파싱 완료 확인: 이미 DB에 저장된 경우 Phase 1/2 스킵
              if (directResponse.progressivePersisted) {
                console.log(`[✅ 점진적 파싱 완료] ${directResponse.responses.length}개 응답이 이미 저장됨 - Phase 1/2 스킵`);
                
                // 🏁 멘션 완료 통보만 전송 (typing_end)
                await broadcastGroupChatStatus(groupChatId, 'typing_end');
                
                // 🔍 사후 검색: 각 응답 메시지에 대해 Google Search 실행 및 DB 저장 (백그라운드)
                (async () => {
                  try {
                    const { searchMessageSources } = await import('./gemini');
                    
                    for (const response of directResponse.responses) {
                      if (!response.messageId) {
                        console.log(`[⚠️ 사후 검색 SKIP] 메시지 ID 없음: ${response.agentName}`);
                        continue;
                      }
                      
                      // sources가 이미 있으면 스킵
                      if (response.sources?.chunks && response.sources.chunks.length > 0) {
                        console.log(`[⚠️ 사후 검색 SKIP] 이미 sources 존재: ${response.agentName} (${response.sources.chunks.length}개)`);
                        continue;
                      }
                      
                      console.log(`[🔍 사후 검색 시작] 메시지 ${response.messageId} (${response.agentName})`);
                      
                      const searchResult = await searchMessageSources({
                        agentName: response.agentName,
                        userMessage: content,
                        answerContent: response.content
                      });
                      
                      if (searchResult.success && searchResult.sources.length > 0) {
                        console.log(`[✅ 사후 검색 성공] ${searchResult.sources.length}개 출처 발견 - DB 저장 중...`);
                        
                        // DB에 sources 저장
                        const sourcesPayload = {
                          chunks: searchResult.sources.map((s: any) => ({
                            url: s.url,
                            title: s.title,
                            snippet: s.snippet || ''
                          }))
                        };
                        
                        await storage.updateGroupChatMessageSources(response.messageId, sourcesPayload);
                        console.log(`[💾 DB 저장 완료] 메시지 ${response.messageId}에 ${searchResult.sources.length}개 출처 저장`);
                        
                        // SSE 브로드캐스트: 프론트엔드 자동 업데이트
                        // DB에서 업데이트된 메시지 조회 후 브로드캐스트
                        const updatedMessage = await storage.getGroupChatMessage(response.messageId);
                        if (updatedMessage) {
                          await broadcastGroupChatMessage(groupChatId, updatedMessage);
                          console.log(`[📡 SSE 브로드캐스트] 메시지 ${response.messageId} sources 업데이트 전송`);
                        }
                      } else {
                        console.log(`[⚠️ 사후 검색 실패] 출처를 찾지 못함: ${response.agentName}`);
                      }
                    }
                  } catch (error) {
                    console.error('[❌ 사후 검색 오류]', error);
                  }
                })();
                
                // 🎯 멘션 완료 응답 반환
                return res.status(200).json({
                  userMessage,
                  chatbotResponse: {
                    agentIds: mentionedAgents.map(a => a.id),
                    agentNames: mentionedAgents.map(a => a.name),
                    message: directResponse.responses.map(r => r.content).join('\n\n')
                  },
                  progressivePersisted: true
                });
              }

              // 🚨 이전 방식 복원: 멘션 응답도 첫 답변 즉시, 나머지는 백그라운드
              
              // ⚡ PHASE 1: 첫 번째 멘션 응답 즉시 저장
              if (directResponse.responses.length > 0) {
                const firstResponse = directResponse.responses[0];
                
                // 🔒 Canon Lock 변환 적용 (첫 번째 멘션 응답, relationship와 독립적)
                const groupChatAgents = await storage.getGroupChatAgents(groupChatId);
                const firstAgentRelation = groupChatAgents.find(gca => gca.agentId === firstResponse.agentId);
                const relationshipType = firstAgentRelation?.relationshipType || 'companion';
                const relationshipMatrix = await storage.getRelationshipMatrix(groupChatId);
                
                // Strict Mode 설정 조회 (agent_canon 테이블에서)
                let firstCanonEnabled = false;
                let firstStrictMode: string | null = null;
                try {
                  const canonSettings = await storage.getAgentCanon(firstResponse.agentId);
                  firstStrictMode = canonSettings?.strictMode || null;
                  
                  // 🎯 Canonical modes: biblical/teacher만 Canon Lock으로 인정
                  const canonicalModes = ['biblical', 'teacher'];
                  firstCanonEnabled = !!firstStrictMode && canonicalModes.includes(firstStrictMode);
                } catch (error) {
                  // Strict Mode 설정이 없으면 기본값 false 사용
                }
                
                console.log(`[🔒 변환 준비] ${firstResponse.agentName}: relationshipType=${relationshipType}, canonEnabled=${firstCanonEnabled}, strictMode=${firstStrictMode}`);
                
                // 📰 Google Search 출처가 있으면 Canon Lock 변환 & 메시지 분할 비활성화 (출처 정확성 우선)
                const hasSources = firstResponse.sources?.supports && firstResponse.sources.supports.length > 0;
                let transformedContent = firstResponse.content;
                
                if (!hasSources) {
                  // 출처 없으면 Canon Lock 변환 적용
                  transformedContent = transformResponseForCanonLock(
                    firstResponse.content,
                    firstResponse.agentName,
                    relationshipType,
                    relationshipMatrix || [],
                    firstResponse.agentName,
                    firstCanonEnabled,
                    firstStrictMode
                  );
                  console.log(`[🔒 변환 결과] ${firstResponse.agentName}: 원본길이=${firstResponse.content.length}, 변환길이=${transformedContent.length}`);
                } else {
                  console.log(`[📰 출처 보존] ${firstResponse.agentName}: Google Search 출처가 있어 Canon Lock 변환 & 메시지 분할 스킵 (${firstResponse.sources.supports.length}개 citations)`);
                }
                
                // 📝 긴 메시지 분할 처리 (출처가 있으면 분할하지 않음)
                if (!hasSources && shouldSplit(transformedContent)) {
                  const splitSegments = smartSplit(transformedContent);
                  console.log(`[✂️ 메시지 분할] ${firstResponse.agentName}: ${splitSegments.length}개로 분할`);
                  
                  // 각 분할 메시지의 시작 오프셋 계산
                  let currentOffset = 0;
                  for (let i = 0; i < splitSegments.length; i++) {
                    const segment = splitSegments[i];
                    const segmentText = segment.content;
                    const segmentStart = currentOffset;
                    const segmentEnd = currentOffset + segmentText.length;
                    
                    // 이 세그먼트 범위에 속하는 supports만 필터링 및 위치 재조정
                    let segmentSources: typeof firstResponse.sources = undefined;
                    if (firstResponse.sources?.supports && firstResponse.sources.supports.length > 0) {
                      const filteredSupports = firstResponse.sources.supports.filter((support: { startIndex: number; endIndex: number; text: string; chunkIndices: number[] }) => {
                        // support 범위가 현재 세그먼트와 겹치는지 확인
                        return support.startIndex < segmentEnd && support.endIndex > segmentStart;
                      }).map((support: { startIndex: number; endIndex: number; text: string; chunkIndices: number[] }) => {
                        // 세그먼트 내 상대 위치로 재조정
                        return {
                          ...support,
                          startIndex: Math.max(0, support.startIndex - segmentStart),
                          endIndex: Math.min(segmentText.length, support.endIndex - segmentStart)
                        };
                      });
                      
                      if (filteredSupports.length > 0) {
                        segmentSources = {
                          chunks: firstResponse.sources.chunks, // 전체 chunks는 유지 (중복 제거는 프론트엔드에서)
                          supports: filteredSupports
                        };
                      }
                    }
                    
                    await storage.createGroupChatMessage({
                      groupChatId,
                      content: segmentText,
                      senderId: `agent_${firstResponse.agentId}`,
                      senderType: 'agent',
                      agentName: firstResponse.agentName,
                      agentId: firstResponse.agentId,
                      splitType: segment.splitType,
                      isContinuation: segment.splitType === 'length',
                      sources: segmentSources
                    });
                    
                    currentOffset = segmentEnd;
                  }
                } else {
                  await storage.createGroupChatMessage({
                    groupChatId,
                    content: transformedContent,
                    senderId: `agent_${firstResponse.agentId}`,
                    senderType: 'agent',
                    agentName: firstResponse.agentName,
                    agentId: firstResponse.agentId,
                    sources: firstResponse.sources // 📰 출처 추가
                  });
                }
                
                // 📝 Thread에 봇 메시지 추가
                try {
                  await appendMessageToThread(groupChatId, `Bot: ${firstResponse.agentName}`, transformedContent);
                } catch (threadError) {
                  console.error('[ThreadManager] Failed to append bot message to thread:', threadError);
                }
                
                // 📡 채팅 목록 업데이트 SSE 이벤트 발송
                const { broadcastWithEventId } = await import('./broadcast');
                broadcastWithEventId('chat_list_update', { 
                  groupChatId, 
                  timestamp: new Date().toISOString(),
                  lastMessage: { content: transformedContent, senderId: `agent_${firstResponse.agentId}` }
                }, `chat_list_${groupChatId}_immediate`);
                
                console.log(`[⚡ 즉시 멘션 저장] 첫 번째: ${firstResponse.agentName}: ${transformedContent.slice(0, 60)}...`);
              }
              
              // 🚀 PHASE 2: 나머지 멘션 응답들은 백그라운드에서 순차 처리
              if (directResponse.responses.length > 1) {
                setImmediate(async () => {
                  let backgroundProcessingSuccess = false;
                  try {
                    // 🔒 관계 정보 한 번만 조회 (백그라운드 최적화)
                    const relationshipMatrix = await storage.getRelationshipMatrix(groupChatId);
                    const groupChatAgents = await storage.getGroupChatAgents(groupChatId);
                    
                    for (let i = 1; i < directResponse.responses.length; i++) {
                      const response = directResponse.responses[i];
                      
                      // 🚫 Phase 1: turnId 생성 및 중복 방지
                      const turnId = `mention_${groupChatId}_${response.agentId}_${Date.now()}_${i}`;
                      if (isAlreadyProcessed(turnId)) {
                        continue; // 이미 처리된 응답은 스킵
                      }
                      
                      // 🚀 타이밍 일관성: 모든 메시지 즉시 처리 (대기 제거)
                      console.log(`[⚡ 즉시 처리] ${response.agentName} 응답 즉시 저장`);
                      
                      // 🔒 Canon Lock 변환 적용 (나머지 멘션 응답, relationship와 독립적)
                      const bgAgentRelation = groupChatAgents.find(gca => gca.agentId === response.agentId);
                      const bgRelationshipType = bgAgentRelation?.relationshipType || 'companion';
                      
                      // Strict Mode 설정 조회 (agent_canon 테이블에서)
                      let bgCanonEnabled = false;
                      let bgStrictMode: string | null = null;
                      try {
                        const bgCanonSettings = await storage.getAgentCanon(response.agentId);
                        bgStrictMode = bgCanonSettings?.strictMode || null;
                        
                        // 🎯 Canonical modes: biblical/teacher만 Canon Lock으로 인정
                        const canonicalModes = ['biblical', 'teacher'];
                        bgCanonEnabled = !!bgStrictMode && canonicalModes.includes(bgStrictMode);
                      } catch (error) {
                        // Strict Mode 설정이 없으면 기본값 false 사용
                      }
                      
                      console.log(`[🔒 백그라운드 변환 준비] ${response.agentName}: relationshipType=${bgRelationshipType}, canonEnabled=${bgCanonEnabled}, strictMode=${bgStrictMode}`);
                      
                      // 📰 Google Search 출처가 있으면 Canon Lock 변환 & 메시지 분할 비활성화 (출처 정확성 우선)
                      const bgHasSources = response.sources?.supports && response.sources.supports.length > 0;
                      let transformedBgContent = response.content;
                      
                      if (!bgHasSources) {
                        // 출처 없으면 Canon Lock 변환 적용
                        transformedBgContent = transformResponseForCanonLock(
                          response.content,
                          response.agentName,
                          bgRelationshipType,
                          relationshipMatrix || [],
                          response.agentName,
                          bgCanonEnabled,
                          bgStrictMode
                        );
                        console.log(`[🔒 백그라운드 변환 결과] ${response.agentName}: 원본길이=${response.content.length}, 변환길이=${transformedBgContent.length}`);
                      } else {
                        console.log(`[📰 백그라운드 출처 보존] ${response.agentName}: Google Search 출처가 있어 Canon Lock 변환 & 메시지 분할 스킵 (${response.sources.supports.length}개 citations)`);
                      }
                      
                      // 📝 긴 메시지 분할 처리 (백그라운드, 출처가 있으면 분할하지 않음)
                      if (!bgHasSources && shouldSplit(transformedBgContent)) {
                        const splitSegments = smartSplit(transformedBgContent);
                        console.log(`[✂️ 백그라운드 메시지 분할] ${response.agentName}: ${splitSegments.length}개로 분할`);
                        
                        // 각 분할 메시지의 시작 오프셋 계산
                        let currentOffset = 0;
                        for (let j = 0; j < splitSegments.length; j++) {
                          const segment = splitSegments[j];
                          const segmentText = segment.content;
                          const segmentStart = currentOffset;
                          const segmentEnd = currentOffset + segmentText.length;
                          
                          // 이 세그먼트 범위에 속하는 supports만 필터링 및 위치 재조정
                          let segmentSources: typeof response.sources = undefined;
                          if (response.sources?.supports && response.sources.supports.length > 0) {
                            const filteredSupports = response.sources.supports.filter((support: { startIndex: number; endIndex: number; text: string; chunkIndices: number[] }) => {
                              return support.startIndex < segmentEnd && support.endIndex > segmentStart;
                            }).map((support: { startIndex: number; endIndex: number; text: string; chunkIndices: number[] }) => {
                              return {
                                ...support,
                                startIndex: Math.max(0, support.startIndex - segmentStart),
                                endIndex: Math.min(segmentText.length, support.endIndex - segmentStart)
                              };
                            });
                            
                            if (filteredSupports.length > 0) {
                              segmentSources = {
                                chunks: response.sources.chunks,
                                supports: filteredSupports
                              };
                            }
                          }
                          
                          await storage.createGroupChatMessage({
                            groupChatId,
                            content: segmentText,
                            senderId: `agent_${response.agentId}`,
                            agentName: response.agentName,
                            agentId: response.agentId,
                            userTurnId: userTurnId,
                            splitType: segment.splitType,
                            isContinuation: segment.splitType === 'length',
                            sources: segmentSources
                          });
                          
                          currentOffset = segmentEnd;
                        }
                      } else {
                        await storage.createGroupChatMessage({
                          groupChatId,
                          content: transformedBgContent,
                          senderId: `agent_${response.agentId}`,
                          agentName: response.agentName,
                          agentId: response.agentId,
                          userTurnId: userTurnId,
                          sources: response.sources // 📰 출처 추가
                        });
                      }
                      
                      // 📝 Thread에 봇 메시지 추가
                      try {
                        await appendMessageToThread(groupChatId, `Bot: ${response.agentName}`, transformedBgContent);
                      } catch (threadError) {
                        console.error('[ThreadManager] Failed to append bot message to thread:', threadError);
                      }
                      
                      // 📡 채팅 목록 업데이트 SSE 이벤트 발송
                      const { broadcastWithEventId } = await import('./broadcast');
                      broadcastWithEventId('chat_list_update', { 
                        groupChatId, 
                        timestamp: new Date().toISOString(),
                        lastMessage: { content: transformedBgContent, senderId: `agent_${response.agentId}` }
                      }, `chat_list_${groupChatId}_bg_${i}`);
                      
                      console.log(`[🎯 백그라운드 멘션 저장 ${i+1}/${directResponse.responses.length}] ${response.agentName}: ${transformedBgContent.slice(0, 60)}...`);
                      cleanupOldTurnIds(); // 메모리 정리
                      
                      // ⏱️ 응답 간 0.7초 지연 (마지막 메시지는 제외)
                      if (i < directResponse.responses.length - 1) {
                        await new Promise(resolve => setTimeout(resolve, 700));
                        console.log(`[⏱️ 지연] 다음 응답까지 0.7초 대기 완료`);
                      }
                    }
                    backgroundProcessingSuccess = true;
                  } catch (processError) {
                    console.error('[🎯 멘션 처리 루프 오류]:', processError);
                  } finally {
                    // 🏁 성공/실패 관계없이 항상 typing_end 발송 (Critical Fix)
                    const statusMessage = backgroundProcessingSuccess 
                      ? `[🏁 멘션 완료] 모든 ${directResponse.responses.length}개 멘션 응답 처리 완료 - typing_end 발송`
                      : `[🚨 멘션 에러 복구] 백그라운드 처리 중 오류 발생 - typing_end 발송으로 복구`;
                    
                    console.log(statusMessage);
                    try {
                      const { broadcastGroupChatStatus } = await import('./broadcast');
                      await broadcastGroupChatStatus(groupChatId, 'typing_end');
                      console.log(`[✅ 타이핑 종료] typing_end 발송 성공 (백그라운드 ${backgroundProcessingSuccess ? '완료' : '오류 복구'})`);
                    } catch (endError) {
                      console.error(`[❌ 심각한 오류] typing_end 발송 실패:`, endError);
                    }
                  }
                });
              } else {
                // 🔥 멘션이 1개만 있을 때 즉시 typing_end 발송
                setImmediate(async () => {
                  try {
                    const { broadcastGroupChatStatus } = await import('./broadcast');
                    await broadcastGroupChatStatus(groupChatId, 'typing_end');
                    console.log(`[✅ 단일 멘션 완료] typing_end 발송 성공`);
                  } catch (endError) {
                    console.error(`[❌ typing_end 발송 실패]:`, endError);
                  }
                });
              }

              console.log(`[🎯 멘션 완료] ${mentionedAgents.length}개 에이전트 직접 응답`);
              
              // 🔓 그룹 채팅 잠금 해제 (typing_end는 백그라운드 완료 후 발송)
              await storage.unlockGroupChatResponse(groupChatId);
              cleanupOldTurnIds(); // 메모리 정리
              
              return res.json({
                userMessage,
                scenarioTurns: directResponse.responses
              });

            } catch (error) {
              console.error('[🎯 멘션 처리 오류]:', error);
              // 오류 시에도 정리 작업 수행
              await storage.unlockGroupChatResponse(groupChatId);
              await safeTypingEnd();
              cleanupOldTurnIds(); // 메모리 정리
              
              // ⚠️ 중요: 오류 발생 시에도 여기서 종료하여 중복 처리 방지
              // 이미 응답을 보냈을 수 있으므로 return으로 함수 종료
              return;
            }
          }
        }
      }

      // 0단계: finalTargetAgentIds 처리 - @모두(-1) 또는 특정 에이전트 선택 (기존 로직)
      if (finalTargetAgentIds && finalTargetAgentIds.length > 0) {
        // @모두 선택된 경우 (-1이 포함된 경우) - 문자열과 숫자 모두 처리
        if (finalTargetAgentIds.some((id: any) => Number(id) === -1)) {
          console.log('[모든 에이전트 응답] @모두가 선택됨 - 직접 멘션 처리');
          
          try {
            // 🔥 typing_start 발송
            broadcastGroupChatStatus(groupChatId, 'typing_start', {
              name: '모든 에이전트',
              icon: '👥',
              backgroundColor: '#6366f1'
            });

            // 🎯 모든 에이전트에 대해 직접 멘션 처리 (provider 설정 존중)
            const orchestrator = AgentOrchestrator.getInstance();
            const directResponse = await orchestrator.handleDirectMention(
              availableAgents,
              content,
              groupChatId,
              userId,
              userTurnId,
              detectedLanguage
            );

            console.log(`[🎯 @모두 처리 완료] ${directResponse.responses.length}개 응답 생성됨`);
            
            // 🔓 그룹 채팅 잠금 해제
            await storage.unlockGroupChatResponse(groupChatId);
            cleanupOldTurnIds(); // 메모리 정리
            
            // typing_end 발송
            await safeTypingEnd();
            
            return res.json({
              userMessage,
              scenarioTurns: directResponse.responses
            });

          } catch (error) {
            console.error('[🎯 @모두 처리 오류]:', error);
            
            // 오류 시에도 정리 작업 수행
            await storage.unlockGroupChatResponse(groupChatId);
            await safeTypingEnd();
            cleanupOldTurnIds(); // 메모리 정리
            
            // HTTP 에러 응답 반환
            return res.status(500).json({
              error: '응답 생성에 실패했습니다. 다시 시도해 주세요.',
              message: error instanceof Error ? error.message : String(error)
            });
          }
        }
        
        // 특정 에이전트들만 선택된 경우
        console.log(`[사용자 지정 에이전트] ${finalTargetAgentIds.length}개 에이전트 선택됨`);
        
        const selectedAgents = availableAgents.filter(agent => finalTargetAgentIds.includes(agent.id));
        
        if (selectedAgents.length > 0) {
          // 여러 에이전트 선택된 경우 다중 에이전트 대화 사용
          if (selectedAgents.length > 1) {
            console.log(`[여러 에이전트 선택] ${selectedAgents.length}개 에이전트 - AI 큐에 추가`);
            
            try {
              broadcastGroupChatStatus(groupChatId, 'typing_start', {
                name: '선택된 에이전트들',
                icon: '👥',
                backgroundColor: '#6366f1'
              });

              // 🎭 AI 응답 작업을 큐에 추가 (직렬화 보장)
              const { aiResponseQueue } = await import('./aiResponseQueue');
              aiResponseQueue.enqueue({
                groupChatId,
                content,
                availableAgents: selectedAgents,
                userId,
                userTurnId,
                detectedLanguage
              });

              console.log(`[🎭 AI 큐 등록] 선택된 ${selectedAgents.length}개 에이전트 작업 큐에 추가 완료`);

            } catch (error) {
              console.error('[🎭 AI 큐 등록 오류]:', error);
              
              // 오류 시 typing_end 발송
              try {
                const { broadcastGroupChatStatus } = await import('./broadcast');
                await broadcastGroupChatStatus(groupChatId, 'typing_end');
              } catch (broadcastError) {
                console.error(`[🚨 typing_end 발송 실패]:`, broadcastError);
              }
            } finally {
              // 🔓 그룹 채팅 잠금 해제 (큐 워커가 새로운 잠금 획득)
              await storage.unlockGroupChatResponse(groupChatId);
              cleanupOldTurnIds(); // 메모리 정리
            }

            // 🚫 typing_end 방지: 큐 워커가 완료 시 발송하므로 여기서는 차단
            sentTypingEnd = true;
            console.log('[🚫 여러 에이전트 처리] typing_end는 큐 워커 완료 시 발송 - finally 블록 차단');

            // ✅ 즉시 응답 반환 (큐 워커가 백그라운드에서 AI 응답 생성)
            return res.json({
              ...userMessage,
              scenarioTurns: []  // 🎯 다중 선택은 빈 배열 (큐 기반 시스템)
            });
          }
          
          // ⚡ 단일 에이전트 즉시 처리 (딜레이 제거)
          for (let i = 0; i < selectedAgents.length; i++) {
            const agent = selectedAgents[i];
            
            try {
              
              broadcastGroupChatStatus(groupChatId, 'typing_start', {
                name: agent.name,
                icon: agent.icon || '🤖',
                backgroundColor: agent.backgroundColor || '#6B7280'
              });

              // 기존 OpenAI 함수 직접 호출
              const { generateChatResponse } = await import('./openai');
              const { enhanceAgentPersona, generateProfessionalPrompt } = await import('./personaEnhancer');
              
              // 🔥 에이전트 페르소나 강화
              const enhancedPersona = enhanceAgentPersona(
                agent.name,
                agent.description || '',
                agent.category || '',
                agent.upperCategory || '',
                agent.lowerCategory || '',
                agent.speechStyle || '친근하고 도움이 되는 말투',
                agent.personality || '친절하고 전문적인 성격으로 정확한 정보를 제공'
              );

              // 전문성 강화 프롬프트 생성
              const professionalPrompt = generateProfessionalPrompt(enhancedPersona);
              
              // 🤝 사용자와 해당 에이전트의 관계 조회
              let relationship = undefined; // 기본값
              try {
                const conversation = await storage.getOrCreateConversation(userId, agent.id);
                if (conversation && conversation.relationshipType) {
                  relationship = conversation.relationshipType;
                  console.log(`[관계 확인] User ${userId}, Agent ${agent.name}: ${relationship}`);
                }
              } catch (error) {
                console.log(`[관계 조회 실패] User ${userId}, Agent ${agent.id}:`, error);
              }
              
              // 🔥 에이전트의 문서들을 가져오기
              let agentDocuments: any[] = [];
              try {
                agentDocuments = await storage.getAgentDocuments(agent.id);
                console.log(`[문서 연동] ${agent.name}에 연결된 문서 ${agentDocuments.length}개 발견`);
                if (agentDocuments.length > 0) {
                  console.log(`[문서 목록] ${agentDocuments.map(d => d.filename).join(', ')}`);
                }
              } catch (docError) {
                console.error(`[문서 연동 오류] ${agent.name}:`, docError);
                agentDocuments = [];
              }
              
              // 문서를 generateChatResponse 형식으로 변환
              const availableDocuments = agentDocuments
                .filter(doc => doc.content !== null)
                .map(doc => ({
                  filename: doc.filename,
                  content: doc.content as string
                }));
              
              // Note: 문서 압축은 RAG 검색 결과에만 적용됨 (relevanceScore 필요)
              
              // 그룹 채팅 메시지 히스토리 가져오기
              const recentMessages = await storage.getGroupChatMessages(groupChatId);
              
              // 대화 히스토리 준비
              const rawHistory = recentMessages.slice(-10).map(msg => ({
                role: msg.senderId ? 'user' as const : 'assistant' as const,
                content: msg.content
              }));
              
              // 🎯 토큰 최적화: 대화 히스토리 압축
              const optimized = await optimizeTokenUsage(rawHistory, availableDocuments, "", { 
                maxRecentMessages: 3, 
                maxDocumentChunks: 3, 
                maxChunkTokens: 150, 
                optimizePrompt: false 
              });
              const conversationHistory = filterSystemMessages(optimized.messages);
              console.log(`[그룹 채팅] ${agent.name} 토큰 절감: ${optimized.savedTokens}`);
              
              // 🎯 사용자 프로필 정보 가져오기 (AI 응답 개인화용)
              const currentUser = await storage.getUser(userId);
              const userProfile = currentUser ? {
                nickname: currentUser.nickname || undefined,
                age: currentUser.age || undefined,
                gender: currentUser.gender || undefined,
                country: currentUser.country || undefined,
                religion: currentUser.religion || undefined,
                occupation: currentUser.occupation || undefined
              } : undefined;

              // Get agent humor settings
              const agentHumor = await storage.getAgentHumor(agent.id);

              // 🔥 단일 에이전트는 OpenAI 직접 호출 (orchestrator 불필요)
              const response = await generateChatResponse(
                content,                // userMessage
                agent.name,             // agentName
                professionalPrompt,     // agentDescription
                conversationHistory,    // conversationHistory
                availableDocuments,     // availableDocuments
                agent.category || "general-llm",  // chatbotType
                agent.speechStyle || "Friendly and helpful tone",  // speechStyle
                agent.personality || "Kind and professional personality providing accurate information",  // personality
                "",                     // additionalPrompt
                detectedLanguage,       // userLanguage
                undefined,              // conversationId
                relationship,           // relationship
                undefined,              // languageLevel
                undefined,              // maxTokens
                userProfile,            // 🎯 사용자 프로필 정보 전달
                agentHumor,             // 🎚️ 유머 설정 적용
                5,                      // reactionIntensity
                'general',              // context
                userId,                 // 📊 토큰 로깅용 userId
                agent.id,               // 📊 토큰 로깅용 agentId
                groupChatId             // 📊 토큰 로깅용 groupChatId
              );

              // 🧹 리듬태그 제거 ((회상), (강조) 등)
              const cleanedMessage = removeRhythmTags(response.message);
              
              const agentMessage = await storage.createGroupChatMessage({
                groupChatId,
                content: cleanedMessage,
                senderId: `agent_${agent.id}`,
                agentName: agent.name,
                agentId: agent.id,
                userTurnId: userTurnId,
                replyOrder: replyOrder ? replyOrder + 1 + i : undefined,
                sources: response.sources || null
              });
              
              // 📝 Thread에 봇 메시지 추가
              try {
                await appendMessageToThread(groupChatId, `Bot: ${agent.name}`, cleanedMessage);
              } catch (threadError) {
                console.error('[ThreadManager] Failed to append bot message to thread:', threadError);
              }
              
              console.log(`[단일 에이전트 응답 ${i+1}/${selectedAgents.length}] ${agent.name}: ${cleanedMessage.slice(0, 100)}...`);
              
            } catch (error) {
              console.error(`[사용자 지정 응답 오류] ${agent.name}:`, error);
              
              const fallbackMessage = await storage.createGroupChatMessage({
                groupChatId,
                content: `안녕하세요! 저는 ${agent.name}입니다. 현재 시스템에 일시적인 문제가 있어 정상적인 응답을 드리지 못해 죄송합니다.`,
                agentId: agent.id,
                replyOrder: replyOrder ? replyOrder + 1 + i : undefined
              });
            }
          }
          
          // 🎭 단일 에이전트들도 순차 연출 시스템 적용
          // 🔓 그룹 채팅 잠금 해제 (중요!)  
          await storage.unlockGroupChatResponse(groupChatId);
          await safeTypingEnd();
          cleanupOldTurnIds(); // 메모리 정리
          return res.json({
            ...userMessage,
            scenarioTurns: []  // 🎯 단일 에이전트는 빈 배열 (orchestrator 전환 완료)
          });
        }
      }

      // 1단계: 특정 챗봇 지정 확인 (@챗봇이름 형태)
      let targetAgent = null;
      let mentionedButNotAvailable: string | null = null;
      
      // @로 시작하는지 확인
      if (content.includes('@')) {
        // 모든 에이전트 이름을 길이 순으로 정렬 (긴 이름 우선 매칭 - "세베루스 스네이프" > "세베루스")
        const sortedAgents = [...availableAgents].sort((a, b) => b.name.length - a.name.length);
        
        for (const agent of sortedAgents) {
          const mentionPattern = `@${agent.name}`;
          if (content.includes(mentionPattern)) {
            targetAgent = agent;
            console.log(`[특정 챗봇 지정] @${agent.name} -> 매칭 성공`);
            break;
          }
        }
        
        // @가 있지만 매칭되는 에이전트가 없는 경우 - 존재하지 않는 에이전트 호출 시도
        if (!targetAgent) {
          // @뒤의 텍스트 추출 (에러 메시지용)
          const mentionMatch = content.match(/@([^\s@]+(?:\s+[^\s@]+)*)/);
          if (mentionMatch) {
            mentionedButNotAvailable = mentionMatch[1];
            console.log(`[❌ 멘션 실패] @${mentionedButNotAvailable}이(가) 이 채팅방에 없습니다`);
          }
        }
      } else {
        console.log('[특정 챗봇 지정] @멘션 없음 - 일반 질문 처리');
      }
      
      // 🚨 존재하지 않는 에이전트를 호출한 경우 - 명확한 에러 메시지
      if (mentionedButNotAvailable) {
        try {
          await safeTypingEnd();
        } catch (error) {
          console.error('[❌ safeTypingEnd 실패] 무시하고 계속 진행:', error);
        } finally {
          // 🔓 그룹 채팅 잠금 해제 (중요! 안 하면 채팅방이 잠긴 채로 남음)
          await storage.unlockGroupChatResponse(groupChatId);
          cleanupOldTurnIds();
        }
        
        const errorMessage = await storage.createGroupChatMessage({
          groupChatId,
          content: `"@${mentionedButNotAvailable}"은(는) 이 채팅방에 참여하고 있지 않습니다.\n\n현재 이 채팅방의 멤버:\n${availableAgents.map(a => `• ${a.name} (${a.category || '일반'})`).join('\n')}`,
          agentId: null,
          senderId: null
        });
        
        return res.json(errorMessage);
      }
      
      // 2단계: @질문 유형 판단 - 전문성 기반 차별화가 필요한 질문들
      const hasEachMajor = content.includes('각 전공');
      const hasAll = content.includes('모두');
      const hasTotal = content.includes('전체');
      const hasIntro = content.includes('소개');
      const hasMajorChoice = content.includes('전공 선택') || content.includes('전공을 선택');
      const hasAdvice = content.includes('조언');
      const hasHelp = content.includes('도움');
      const hasGeneralMajor = content.includes('전공') && !content.includes('과') && !content.includes('학과');
      
      // 🔥 모든 전공 챗봇이 응답해야 하는 질문들 - 더 단순하고 확실한 감지
      const shouldAllMajorsRespond = 
        // 기본 전공 선택 키워드
        hasMajorChoice || hasEachMajor || 
        content.includes('어떤 전공') || content.includes('전공을') || content.includes('전공 추천') ||
        content.includes('전공이') || content.includes('전공에') || content.includes('전공을 추천') ||
        content.includes('전공 고르') || content.includes('전공 정하') || content.includes('전공 선택하') ||
        // "각자" 키워드가 있으면 무조건 모든 챗봇 응답
        content.includes('각자') ||
        content.includes('각각') ||
        content.includes('모두') ||
        content.includes('전체') ||
        content.includes('다들') ||
        content.includes('여러분') ||
        // 전공과 함께 나오는 확장 키워드들
        (content.includes('전공') && (
          content.includes('비전') || content.includes('미래') || content.includes('전망') ||
          content.includes('어떻') || content.includes('생각') || content.includes('의견') ||
          content.includes('추천') || content.includes('조언') || content.includes('상담') ||
          content.includes('개별') || content.includes('경험') ||
          content.includes('선택') || content.includes('결정') || content.includes('고민') ||
          content.includes('장점') || content.includes('매력') || content.includes('특징') ||
          content.includes('입장') || content.includes('관점')
        ));
        
      console.log(`[전공 감지] shouldAllMajorsRespond: ${shouldAllMajorsRespond}, 질문: "${content}"`);
      console.log(`[전공 감지 상세] hasMajorChoice: ${hasMajorChoice}, hasEachMajor: ${hasEachMajor}, 어떤전공: ${content.includes('어떤 전공')}, 전공을: ${content.includes('전공을')}`);
      
      // 🔥 상세 감지 로그
      console.log(`[키워드 감지] 각자: ${content.includes('각자')}, 각각: ${content.includes('각각')}, 모두: ${content.includes('모두')}`);
      console.log(`[키워드 감지] 전체: ${content.includes('전체')}, 다들: ${content.includes('다들')}, 여러분: ${content.includes('여러분')}`);
      
      if (content.includes('전공')) {
        console.log(`[전공 확장 감지] 전공 포함됨. 확인 중...`);
        console.log(`[전공 확장 감지] 입장: ${content.includes('입장')}, 관점: ${content.includes('관점')}, 장점: ${content.includes('장점')}`);
        console.log(`[전공 확장 감지] 비전: ${content.includes('비전')}, 미래: ${content.includes('미래')}, 전망: ${content.includes('전망')}`);
        console.log(`[전공 확장 감지] 어떻: ${content.includes('어떻')}, 생각: ${content.includes('생각')}, 의견: ${content.includes('의견')}`);
      }
      
      // 간단한 @멘션들 - 인사, 일반적인 질문들  
      const isGreeting = content.includes('인사') || content.includes('안녕') || content.includes('반가') || content.includes('처음') || content.includes('만나');
      const isSimpleQuestion = content.length <= 20; // 20자 이하의 간단한 질문들
      
      // 학사행정 관련 질문들 - 전문성 기반 라우팅이 필요
      const isAcademicQuestion = content.includes('학사') || content.includes('일정') || content.includes('수강신청') || 
                                content.includes('학점') || content.includes('성적') || content.includes('졸업') || 
                                content.includes('등록') || content.includes('휴학') || content.includes('복학') ||
                                content.includes('커리큘럼') || content.includes('시간표') || content.includes('학기') ||
                                content.includes('강의') || content.includes('수업');
      
      // @로 시작하는 일반적인 질문들도 전문성 기반 라우팅 필요
      const isAtMentionQuestion = content.startsWith('@') && !targetAgent;
      
      const isGeneralQuestion = hasEachMajor || hasAll || hasTotal || hasIntro || hasMajorChoice || hasAdvice || hasHelp || hasGeneralMajor || isGreeting || isSimpleQuestion || isAcademicQuestion || isAtMentionQuestion || shouldAllMajorsRespond;
      
      if (targetAgent) {
        console.log(`[특정 챗봇 응답] ${targetAgent.name}만 응답`);
        
        // 특정 지정된 챗봇만 응답
        try {
          broadcastGroupChatStatus(groupChatId, 'typing_start', {
            name: targetAgent.name,
            icon: targetAgent.icon || '🤖',
            backgroundColor: targetAgent.backgroundColor || '#6B7280'
          });

          // 기존 OpenAI 함수 직접 호출
          const { generateChatResponse } = await import('./openai');
          const { enhanceAgentPersona, generateProfessionalPrompt } = await import('./personaEnhancer');
          
          // 🔥 에이전트 페르소나 강화
          const enhancedPersona = enhanceAgentPersona(
            targetAgent.name,
            targetAgent.description || '',
            targetAgent.category || '',
            targetAgent.upperCategory || '',
            targetAgent.lowerCategory || '',
            targetAgent.speechStyle || '친근하고 도움이 되는 말투',
            targetAgent.personality || '친절하고 전문적인 성격으로 정확한 정보를 제공'
          );

          // 전문성 강화 프롬프트 생성
          const professionalPrompt = generateProfessionalPrompt(enhancedPersona);
          
          // 🤝 사용자와 해당 에이전트의 관계 조회
          let relationship = undefined;
          try {
            const conversation = await storage.getOrCreateConversation(userId, targetAgent.id);
            if (conversation && conversation.relationshipType) {
              relationship = conversation.relationshipType;
              console.log(`[관계 확인] User ${userId}, Agent ${targetAgent.name}: ${relationship}`);
            }
          } catch (error) {
            console.log(`[관계 조회 실패] User ${userId}, Agent ${targetAgent.id}:`, error);
          }
          
          // 🔥 에이전트의 문서들을 가져오기
          const agentDocuments = await storage.getAgentDocuments(targetAgent.id);
          console.log(`[문서 연동] ${targetAgent.name}에 연결된 문서 ${agentDocuments.length}개 발견`);
          
          // 문서를 generateChatResponse 형식으로 변환
          const availableDocuments = agentDocuments
            .filter(doc => doc.content !== null)
            .map(doc => ({
              filename: doc.filename,
              content: doc.content as string
            }));
          
          // Note: 문서 압축은 RAG 검색 결과에만 적용됨 (relevanceScore 필요)
          
          // 그룹 채팅 메시지 히스토리 가져오기
          const recentMessages = await storage.getGroupChatMessages(groupChatId);
          
          // 대화 히스토리 준비
          const rawMentionHist = recentMessages.slice(-10).map(msg => ({
            role: msg.senderId ? 'user' as const : 'assistant' as const,
            content: msg.content
          }));
          
          // 🎯 토큰 최적화: 대화 히스토리 압축
          const mentionOpt = await optimizeTokenUsage(rawMentionHist, availableDocuments, "", { 
            maxRecentMessages: 3, maxDocumentChunks: 3, maxChunkTokens: 150, optimizePrompt: false 
          });
          const conversationHistory = mentionOpt.messages;
          console.log(`[멘션] ${targetAgent.name} 토큰 절감: ${mentionOpt.savedTokens}`);
          
          // 사용자별 언어 설정 해결
          const userLanguage = await resolveUserLanguage(groupChatId, userId, targetAgent.id, content, storage, languageLevel);
          
          // 🎯 사용자 프로필 정보 가져오기 (AI 응답 개인화용)
          const currentUser = await storage.getUser(userId);
          const userProfile = currentUser ? {
            nickname: currentUser.nickname || undefined,
            age: currentUser.age || undefined,
            gender: currentUser.gender || undefined,
            country: currentUser.country || undefined,
            religion: currentUser.religion || undefined,
            occupation: currentUser.occupation || undefined
          } : undefined;

          // Get agent humor settings
          const targetAgentHumor = await storage.getAgentHumor(targetAgent.id);

          const response = await generateChatResponse(
            content,
            targetAgent.name,
            targetAgent.description || '',
            filterSystemMessages(conversationHistory),
            availableDocuments, // 🔥 에이전트 문서 전달
            targetAgent.type || 'general-llm',
            enhancedPersona.speechStyle, // 🔥 강화된 페르소나 적용
            enhancedPersona.personality, // 🔥 강화된 페르소나 적용
            professionalPrompt, // 🔥 전문성 강화 프롬프트
            userLanguage, // 🌍 사용자별 언어 설정 적용
            groupChatId,
            relationship, // 🎯 페르소나 OS: 관계별 맞춤 응답
            languageLevel, // 🎯 언어 레벨 적용
            undefined, // maxTokens
            userProfile, // 🎯 사용자 프로필 정보 전달
            targetAgentHumor, // 🎚️ 유머 설정 적용
            5, // reactionIntensity
            'general', // context
            userId, // 📊 토큰 로깅용 userId
            targetAgent.id, // 📊 토큰 로깅용 agentId
            groupChatId // 📊 토큰 로깅용 groupChatId
          );
          
          const botMessage = await storage.createGroupChatMessage({
            groupChatId,
            content: response.message,
            agentId: targetAgent.id,
            replyOrder: replyOrder ? replyOrder + 1 : undefined
          });
          
          // 📝 Thread에 봇 메시지 추가
          try {
            await appendMessageToThread(groupChatId, `Bot: ${targetAgent.name}`, response.message);
          } catch (threadError) {
            console.error('[ThreadManager] Failed to append bot message to thread:', threadError);
          }
          
          console.log(`[특정 챗봇 응답] ${targetAgent.name}: ${response.message.slice(0, 100)}...`);
          
        } catch (error) {
          console.error(`[특정 챗봇 응답 오류] ${targetAgent.name}:`, error);
          
          const fallbackMessage = await storage.createGroupChatMessage({
            groupChatId,
            content: `안녕하세요! 저는 ${targetAgent.name}입니다. 현재 시스템에 일시적인 문제가 있어 정상적인 응답을 드리지 못해 죄송합니다.`,
            agentId: targetAgent.id,
            replyOrder: replyOrder ? replyOrder + 1 : undefined
          });
        }
      } else if (isGeneralQuestion) {
        console.log('[전문성 기반 차별화 응답] @질문 처리 시작');
        
        // 🔥 전문성 기반 응답 차별화 시스템
        const { routeQuestion } = await import('./chatbotRouter');
        
        // 그룹 채팅 메시지 히스토리 가져오기 (라우터용)
        const recentMessages = await storage.getGroupChatMessages(groupChatId);
        const conversationContext = recentMessages.slice(-5).map(msg => 
          `${msg.senderId ? 'user' : 'bot'}: ${msg.content.slice(0, 100)}`
        ).join('\n');
        
        // 1. 질문 유형 분석
        const routerAnalysis = await routeQuestion(content, availableAgents, conversationContext);
        
        // 인사/일반 소통 질문 또는 전공 선택 질문인 경우 모든 챗봇이 응답
        if (routerAnalysis.specialization === 'none' || shouldAllMajorsRespond) {
          console.log(shouldAllMajorsRespond ? '[전공 상담] 모든 전공 챗봇이 개인 경험으로 응답 - AI 큐에 추가' : '[일반 소통] 모든 챗봇이 응답 - AI 큐에 추가');
          
          try {
            // 🔥 typing_start 발송
            broadcastGroupChatStatus(groupChatId, 'typing_start', {
              name: shouldAllMajorsRespond ? '전공 챗봇들' : '모든 챗봇',
              icon: '👥',
              backgroundColor: '#6366f1'
            });

            // 🎭 AI 응답 작업을 큐에 추가 (직렬화 보장)
            const { aiResponseQueue } = await import('./aiResponseQueue');
            aiResponseQueue.enqueue({
              groupChatId,
              content,
              availableAgents,
              userId,
              userTurnId,
              detectedLanguage
            });

            console.log(`[🎭 AI 큐 등록] 일반 소통/전공 상담 작업 큐에 추가 완료 - 큐 워커가 순차 처리`);

          } catch (error) {
            console.error('[🎭 AI 큐 등록 오류]:', error);
            
            // 오류 시 typing_end 발송
            try {
              const { broadcastGroupChatStatus } = await import('./broadcast');
              await broadcastGroupChatStatus(groupChatId, 'typing_end');
            } catch (broadcastError) {
              console.error(`[🚨 typing_end 발송 실패]:`, broadcastError);
            }
          } finally {
            // 🔓 그룹 채팅 잠금 해제 (큐 워커가 새로운 잠금 획득)
            await storage.unlockGroupChatResponse(groupChatId);
            cleanupOldTurnIds(); // 메모리 정리
          }

          // ✅ 즉시 응답 반환 (큐 워커가 백그라운드에서 AI 응답 생성)
          return res.json({
            ...userMessage
          });
          
        } else {
          // 전문성이 필요한 질문인 경우 기존 로직 사용
          const primaryAgent = availableAgents.find(a => a.id === routerAnalysis.selectedAgentId);
          
          if (!primaryAgent) {
            console.error('[라우터 오류] 선택된 에이전트를 찾을 수 없음');
            await safeTypingEnd();
            cleanupOldTurnIds(); // 메모리 정리
            return res.json({ error: '적합한 에이전트를 찾을 수 없습니다.' });
          }
          
          console.log(`[주도권 에이전트] ${primaryAgent.name} 선택됨 (신뢰도: ${routerAnalysis.confidence}%, 이유: ${routerAnalysis.reasoning})`);
          
          // 2. 주도권 에이전트가 상세한 답변 제공
          try {
            broadcastGroupChatStatus(groupChatId, 'typing_start', {
            name: primaryAgent.name,
            icon: primaryAgent.icon || '🤖',
            backgroundColor: primaryAgent.backgroundColor || '#6B7280'
          });

          const { generateChatResponse } = await import('./openai');
          const { enhanceAgentPersona, generateProfessionalPrompt } = await import('./personaEnhancer');
          
          // 주도권 에이전트의 페르소나 강화
          const enhancedPersona = enhanceAgentPersona(
            primaryAgent.name,
            primaryAgent.description || '',
            primaryAgent.category || '',
            primaryAgent.upperCategory || '',
            primaryAgent.lowerCategory || '',
            primaryAgent.speechStyle || '친근하고 도움이 되는 말투',
            primaryAgent.personality || '친절하고 전문적인 성격으로 정확한 정보를 제공'
          );

          // 전문성 강화 프롬프트 생성
          const professionalPrompt = generateProfessionalPrompt(enhancedPersona);
          
          // 🤝 사용자와 해당 에이전트의 관계 조회
          let relationship = undefined;
          try {
            const conversation = await storage.getOrCreateConversation(userId, primaryAgent.id);
            if (conversation && conversation.relationshipType) {
              relationship = conversation.relationshipType;
              console.log(`[관계 확인] User ${userId}, Agent ${primaryAgent.name}: ${relationship}`);
            }
          } catch (error) {
            console.log(`[관계 조회 실패] User ${userId}, Agent ${primaryAgent.id}:`, error);
          }
          
          // 🔥 에이전트의 문서들을 가져오기
          let agentDocuments: any[] = [];
          try {
            agentDocuments = await storage.getAgentDocuments(primaryAgent.id);
            console.log(`[문서 연동] ${primaryAgent.name}에 연결된 문서 ${agentDocuments.length}개 발견`);
            if (agentDocuments.length > 0) {
              console.log(`[문서 목록] ${agentDocuments.map(d => d.filename).join(', ')}`);
            }
          } catch (docError) {
            console.error(`[문서 연동 오류] ${primaryAgent.name}:`, docError);
            agentDocuments = [];
          }
          
          // 문서를 generateChatResponse 형식으로 변환
          const availableDocuments = agentDocuments
            .filter(doc => doc.content !== null)
            .map(doc => ({
              filename: doc.filename,
              content: doc.content as string
            }));
          
          // Note: 문서 압축은 RAG 검색 결과에만 적용됨 (relevanceScore 필요)
          
          // 📰 Evidence-based Response: 검색 스니펫 준비 (주도권 모드)
          let evidenceSection = '';
          try {
            const { prepareEvidenceContext, formatEvidenceForPrompt } = await import('./search/evidenceContext');
            
            console.log(`[🔍 주도권 Evidence] ${primaryAgent.name}에 대한 검색 시작...`);
            
            const evidenceContext = await prepareEvidenceContext(
              {
                id: primaryAgent.id,
                name: primaryAgent.name,
                category: primaryAgent.category
              },
              content,
              true // enableSearch
            );
            
            if (evidenceContext.snippets.length > 0) {
              evidenceSection = formatEvidenceForPrompt(evidenceContext);
              console.log(`[✅ 주도권 Evidence] ${evidenceContext.snippets.length}개 스니펫 발견`);
              console.log(`[📋 Audit Trail] ${evidenceContext.auditTrail.join(' → ')}`);
            } else {
              console.log(`[⚠️ 주도권 Evidence] 관련 스니펫 없음 - 일반 지식으로 답변`);
            }
          } catch (error) {
            console.error(`[❌ 주도권 Evidence] 검색 실패:`, error);
          }
          
          // 그룹 채팅 메시지 히스토리 가져오기
          const recentMessages = await storage.getGroupChatMessages(groupChatId);
          
          // 대화 히스토리 준비
          const rawPrimaryHist = recentMessages.slice(-10).map(msg => ({
            role: msg.senderId ? 'user' as const : 'assistant' as const,
            content: msg.content
          }));
          
          // 🎯 토큰 최적화: 대화 히스토리 압축
          const primaryOpt = await optimizeTokenUsage(rawPrimaryHist, availableDocuments, "", { 
            maxRecentMessages: 3, maxDocumentChunks: 3, maxChunkTokens: 150, optimizePrompt: false 
          });
          const conversationHistory = primaryOpt.messages;
          console.log(`[주도권] ${primaryAgent.name} 토큰 절감: ${primaryOpt.savedTokens}`);
          
          // 사용자별 언어 설정 해결
          const userLanguage = await resolveUserLanguage(groupChatId, userId, primaryAgent.id, content, storage, languageLevel);
          
          // 🎯 사용자 프로필 정보 가져오기 (AI 응답 개인화용)
          const currentUser = await storage.getUser(userId);
          const userProfile = currentUser ? {
            nickname: currentUser.nickname || undefined,
            age: currentUser.age || undefined,
            gender: currentUser.gender || undefined,
            country: currentUser.country || undefined,
            religion: currentUser.religion || undefined,
            occupation: currentUser.occupation || undefined
          } : undefined;

          // Get agent humor settings
          const primaryAgentHumor = await storage.getAgentHumor(primaryAgent.id);

          // 📰 Evidence를 전문성 프롬프트에 결합
          const enhancedProfessionalPrompt = evidenceSection 
            ? `${professionalPrompt}\n\n${evidenceSection}`
            : professionalPrompt;

          const response = await generateChatResponse(
            content,
            primaryAgent.name,
            primaryAgent.description || '',
            filterSystemMessages(conversationHistory),
            availableDocuments, // 🔥 에이전트 문서 전달
            primaryAgent.type || 'general-llm',
            enhancedPersona.speechStyle, // 🔥 강화된 페르소나 적용
            enhancedPersona.personality, // 🔥 강화된 페르소나 적용
            enhancedProfessionalPrompt, // 🔥 Evidence 포함 프롬프트
            userLanguage, // 🌍 사용자별 언어 설정 적용
            groupChatId,
            relationship, // 🎯 페르소나 OS: 관계별 맞춤 응답
            languageLevel, // 🎯 언어 레벨 적용
            undefined, // maxTokens
            userProfile, // 🎯 사용자 프로필 정보 전달
            primaryAgentHumor, // 🎚️ 유머 설정 적용
            5, // reactionIntensity
            'general', // context
            userId, // 📊 토큰 로깅용 userId
            primaryAgent.id, // 📊 토큰 로깅용 agentId
            groupChatId // 📊 토큰 로깅용 groupChatId
          );
          
          const botMessage = await storage.createGroupChatMessage({
            groupChatId,
            content: response.message,
            agentId: primaryAgent.id,
            replyOrder: replyOrder ? replyOrder + 1 : undefined
          });
          
          console.log(`[주도권 응답] ${primaryAgent.name}: ${response.message.slice(0, 100)}...`);
          
        } catch (error) {
          console.error(`[주도권 응답 오류] ${primaryAgent.name}:`, error);
          
          const fallbackMessage = await storage.createGroupChatMessage({
            groupChatId,
            content: `안녕하세요! 저는 ${primaryAgent.name}입니다. 현재 시스템에 일시적인 문제가 있어 정상적인 응답을 드리지 못해 죄송합니다.`,
            agentId: primaryAgent.id,
            replyOrder: replyOrder ? replyOrder + 1 : undefined
          });
        }
          
          // 3. 나머지 챗봇들은 30% 확률로 추임새나 간단한 의견 제시
          const otherAgents = availableAgents.filter(a => a.id !== primaryAgent.id);
        
        for (let i = 0; i < otherAgents.length; i++) {
          const agent = otherAgents[i];
          
          // 🎯 새로운 확률 결정 로직 - 사용자 의도 우선 고려
          let shouldSkip = false;
          
          // 1. 사용자가 특정 에이전트를 지정한 경우 → 무조건 응답 (확률적 제외 안함)
          if (finalTargetAgentIds && finalTargetAgentIds.length > 0) {
            console.log(`[사용자 지정 모드] ${agent.name} - 특정 에이전트 지정됨, 확률적 제외 건너뛰기`);
          }
          // 2. "@모두" 지정된 경우 → 무조건 응답 (이미 위에서 처리되지만 안전장치)
          else if (finalTargetAgentIds && finalTargetAgentIds.some((id: any) => Number(id) === -1)) {
            console.log(`[모든 에이전트 모드] ${agent.name} - @모두 지정, 확률적 제외 건너뛰기`);
          }
          // 3. 전공 선택 질문과 인사말 → 100% 응답
          else if (shouldAllMajorsRespond) {
            console.log(`[전공 선택 모드] ${agent.name} - 전공 질문, 확률적 제외 건너뛰기`);
          }
          // 4. 인사말 → 100% 응답
          else {
            const isGreeting = content.includes('인사') || content.includes('안녕') || content.includes('반가') || content.includes('처음') || content.includes('만나') || content.includes('하이') || content.includes('헬로');
            if (isGreeting) {
              console.log(`[인사 모드] ${agent.name} - 인사말, 확률적 제외 건너뛰기`);
            } 
            // 5. 일반 질문 → 30% 확률로 응답 (기존 로직)
            else {
              const responseChance = 0.3;
              if (Math.random() > responseChance) {
                console.log(`[추임새 스킵] ${agent.name} - 확률적 제외 (${Math.round(responseChance * 100)}% 기회)`);
                shouldSkip = true;
              }
            }
          }
          
          if (shouldSkip) {
            continue;
          }
          
          try {
            // ⚡ 추임새 즉시 처리 (딜레이 제거)
            
            broadcastGroupChatStatus(groupChatId, 'typing_start', {
              name: agent.name,
              icon: agent.icon || '🤖',
              backgroundColor: agent.backgroundColor || '#6B7280'
            });

            const { generateChatResponse } = await import('./openai');
            const { enhanceAgentPersona } = await import('./personaEnhancer');
            
            // 추임새 에이전트의 페르소나 강화
            const enhancedPersona = enhanceAgentPersona(
              agent.name,
              agent.description || '',
              agent.category || '',
              agent.upperCategory || '',
              agent.lowerCategory || '',
              agent.speechStyle || '친근하고 도움이 되는 말투',
              agent.personality || '친절하고 전문적인 성격으로 정확한 정보를 제공'
            );

            // 추임새 프롬프트 - 질문 유형에 따라 차별화
            let reactionPrompt;
            
            if (shouldAllMajorsRespond) {
              // 전공 선택 질문의 경우 적극적인 개인 경험 공유
              reactionPrompt = `**전공 선택 상담 모드 - 적극적 개인 경험 공유:**
              - 당신은 ${agent.name}이고, ${agent.lowerCategory || agent.upperCategory || '이 전공'}을 전공한 선배입니다.
              - 다른 에이전트가 답변했지만, 당신도 적극적으로 자신의 전공에 대한 개인적인 경험과 의견을 공유하세요.
              - 수동적인 추임새가 아니라, 능동적으로 자신만의 전공 선택 이야기를 들려주세요.
              - You must include the following in 2-3문장으로 응답하세요:
                1) 자신이 이 전공을 선택한 구체적인 개인적 이유
                2) 실제 공부하면서 느낀 점이나 깨달은 점
                3) 이 전공만의 독특하고 매력적인 특징
              - 일반적인 조언이 아니라 개인적인 체험담 위주로 말하세요.
              - 예시 형식: "저는 ${agent.name}인데, ${agent.lowerCategory || agent.upperCategory || '이 분야'}를 선택한 이유는 [개인적 동기]였어요. 실제로 공부해보니 [구체적 체험]이었고, 특히 [전공 특징]이 정말 매력적이더라고요!"`;
            } else {
              // 일반 질문의 경우 기존 프롬프트
              reactionPrompt = `**추임새 모드 - 짧은 반응만:**
              - ${primaryAgent.name}이 이미 상세히 답변했습니다.
              - 당신은 1문장으로만 간단한 반응을 하세요.
              - 긴 설명이나 중복 정보는 절대 제공하지 마세요.
              - 다음 중 하나의 형태로만 응답하세요:
                * 동의/공감: "맞아요!", "정확한 정보네요!", "도움이 될 것 같아요!"
                * 간단한 격려: "화이팅!", "준비 잘하세요!", "좋은 정보에요!"
                * 자신의 전공 관점에서 한 마디: "공대생에게 중요한 정보네요!", "시험 기간 준비 필수죠!"
              - 반드시 1문장으로만 간결하게 표현하고, 내용을 반복하지 마세요.`;
            }
            
            const conversationHistory = recentMessages.slice(-5).map(msg => ({
              role: msg.senderId ? 'user' as const : 'assistant' as const,
              content: msg.content
            }));
            
            // 🎯 사용자 프로필 정보 가져오기 (AI 응답 개인화용)
            const currentUser = await storage.getUser(userId);
            const userProfile = currentUser ? {
              nickname: currentUser.nickname || undefined,
              age: currentUser.age || undefined,
              gender: currentUser.gender || undefined,
              country: currentUser.country || undefined,
              religion: currentUser.religion || undefined,
              occupation: currentUser.occupation || undefined
            } : undefined;

            // Get agent humor settings
            const agentHumor = await storage.getAgentHumor(agent.id);

            const reactionResponse = await generateChatResponse(
              content,
              agent.name,
              agent.description || '',
              conversationHistory,
              [], // 추임새는 문서 없이
              agent.type || 'general-llm',
              enhancedPersona.speechStyle,
              enhancedPersona.personality,
              reactionPrompt, // 추임새 전용 프롬프트
              'ko',
              groupChatId,
              undefined, // 추임새는 기본 관계
              languageLevel, // 🎯 언어 레벨 적용
              undefined, // maxTokens
              userProfile, // 🎯 사용자 프로필 정보 전달
              agentHumor, // 🎚️ 유머 설정 적용
              5, // reactionIntensity
              'general', // context
              userId, // 📊 토큰 로깅용 userId
              agent.id, // 📊 토큰 로깅용 agentId
              groupChatId // 📊 토큰 로깅용 groupChatId
            );
            
            const reactionMessage = await storage.createGroupChatMessage({
              groupChatId,
              content: reactionResponse.message,
              agentId: agent.id,
              replyOrder: replyOrder ? replyOrder + 2 + i : undefined
            });
            
            console.log(`[추임새 응답] ${agent.name}: ${reactionResponse.message.slice(0, 50)}...`);
            
          } catch (error) {
            console.error(`[추임새 응답 오류] ${agent.name}:`, error);
          }
        }
        }
      } else {
        console.log(`[단일 응답] 첫 번째 에이전트가 응답`);
        
        // 특정 질문은 첫 번째 에이전트만 응답
        const selectedAgent = availableAgents[0];
        
        try {
          broadcastGroupChatStatus(groupChatId, 'typing_start', {
            name: selectedAgent.name,
            icon: selectedAgent.icon || '🤖',
            backgroundColor: selectedAgent.backgroundColor || '#6B7280'
          });

          // 기존 OpenAI 함수 직접 호출
          const { generateChatResponse } = await import('./openai');
          const { enhanceAgentPersona, generateProfessionalPrompt } = await import('./personaEnhancer');
          
          // 🔥 에이전트 페르소나 강화
          const enhancedPersona = enhanceAgentPersona(
            selectedAgent.name,
            selectedAgent.description || '',
            selectedAgent.category || '',
            selectedAgent.upperCategory || '',
            selectedAgent.lowerCategory || '',
            selectedAgent.speechStyle || '친근하고 도움이 되는 말투',
            selectedAgent.personality || '친절하고 전문적인 성격으로 정확한 정보를 제공'
          );

          // 전문성 강화 프롬프트 생성
          const professionalPrompt = generateProfessionalPrompt(enhancedPersona);
          
          // 🤝 사용자와 해당 에이전트의 관계 조회
          let relationship = undefined;
          try {
            const conversation = await storage.getOrCreateConversation(userId, selectedAgent.id);
            if (conversation && conversation.relationshipType) {
              relationship = conversation.relationshipType;
              console.log(`[관계 확인] User ${userId}, Agent ${selectedAgent.name}: ${relationship}`);
            }
          } catch (error) {
            console.log(`[관계 조회 실패] User ${userId}, Agent ${selectedAgent.id}:`, error);
          }
          
          // 그룹 채팅 메시지 히스토리 가져오기
          const recentMessages = await storage.getGroupChatMessages(groupChatId);
          
          // 대화 히스토리 준비
          const conversationHistory = recentMessages.slice(-10).map(msg => ({
            role: msg.senderId ? 'user' as const : 'assistant' as const,
            content: msg.content
          }));
          
          // 사용자별 언어 설정 해결
          const userLanguage = await resolveUserLanguage(groupChatId, userId, selectedAgent.id, content, storage, languageLevel);
          
          // 🎯 사용자 프로필 정보 가져오기 (AI 응답 개인화용)
          const currentUser = await storage.getUser(userId);
          const userProfile = currentUser ? {
            nickname: currentUser.nickname || undefined,
            age: currentUser.age || undefined,
            gender: currentUser.gender || undefined,
            country: currentUser.country || undefined,
            religion: currentUser.religion || undefined,
            occupation: currentUser.occupation || undefined
          } : undefined;

          // Get agent humor settings
          const selectedAgentHumor = await storage.getAgentHumor(selectedAgent.id);

          const response = await generateChatResponse(
            content,
            selectedAgent.name,
            selectedAgent.description || '',
            conversationHistory,
            [], // 빈 문서 배열
            selectedAgent.type || 'general-llm',
            enhancedPersona.speechStyle, // 🔥 강화된 페르소나 적용
            enhancedPersona.personality, // 🔥 강화된 페르소나 적용
            professionalPrompt, // 🔥 전문성 강화 프롬프트
            userLanguage, // 🌍 사용자별 언어 설정 적용
            groupChatId,
            relationship, // 🎯 페르소나 OS: 관계별 맞춤 응답
            languageLevel, // 🎯 언어 레벨 적용
            undefined, // maxTokens
            userProfile, // 🎯 사용자 프로필 정보 전달
            selectedAgentHumor, // 🎚️ 유머 설정 적용
            5, // reactionIntensity
            'general', // context
            userId, // 📊 토큰 로깅용 userId
            selectedAgent.id, // 📊 토큰 로깅용 agentId
            groupChatId // 📊 토큰 로깅용 groupChatId
          );
          
          const botMessage = await storage.createGroupChatMessage({
            groupChatId,
            content: response.message,
            agentId: selectedAgent.id,
            replyOrder: replyOrder ? replyOrder + 1 : undefined
          });
          
          console.log(`[단일 응답] ${selectedAgent.name}: ${response.message.slice(0, 100)}...`);
          
        } catch (error) {
          console.error('[단일 응답 오류]:', error);
          
          const fallbackMessage = await storage.createGroupChatMessage({
            groupChatId,
            content: `안녕하세요! 저는 ${selectedAgent.name}입니다. 현재 시스템에 일시적인 문제가 있어 정상적인 응답을 드리지 못해 죄송합니다.`,
            agentId: selectedAgent.id,
            replyOrder: replyOrder ? replyOrder + 1 : undefined
          });
        }
      }

      // ✅ 응답은 이미 반환됨 (line 3411) - 모든 처리 완료
    } catch (error) {
      console.error("🚨 [CRITICAL ERROR] Group chat message processing failed:", error);
      console.error("🚨 [ERROR STACK]", (error as Error)?.stack);
      console.error("🚨 [ERROR TYPE]", typeof error, (error as Error)?.constructor?.name);
      
      // 🔥 예외 발생해도 SSE 브로드캐스트 강제 실행 (클라이언트 무한 대기 방지)
      try {
        const { broadcastGroupChatStatus } = await import('./broadcast');
        await broadcastGroupChatStatus(groupChatId, 'typing_end');
        console.log("🚨 [EMERGENCY SSE] typing_end 강제 발송 완료 (예외 복구)");
      } catch (sseError) {
        console.error("🚨 [EMERGENCY SSE FAILED]", sseError);
      }
      
      // ⚠️ 응답은 이미 반환됨 (line 3411) - 에러 로그만 기록
    } finally {
      // CENTRALIZED CLEANUP: Ensure unlock and typing_end broadcast on all code paths
      if (isLocked) {
        try {
          await storage.unlockGroupChatResponse(groupChatId);
          await safeTypingEnd();
          cleanupOldTurnIds(); // 메모리 정리
        } catch (cleanupError) {
          console.error('Error during cleanup:', cleanupError);
          // Don't throw from finally block - just log the error
        }
      }
    }
  });

  // 모든 사용자 목록 조회 (이메일 정보 포함)
  app.get('/api/users', isAuthenticated, async (req: any, res) => {
    try {
      const users = await storage.getAllUsers();
      
      // 민감한 정보는 제외하고 기본 정보만 반환
      const userList = users.map(user => ({
        id: user.id,
        username: user.username,
        email: user.email,
        name: user.name,
        firstName: user.firstName,
        lastName: user.lastName,
        userType: user.userType,
        role: user.role,
        upperCategory: user.upperCategory,
        lowerCategory: user.lowerCategory,
        detailCategory: user.detailCategory
      }));
      
      res.json(userList);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  // 그룹 채팅에 에이전트 추가
  app.post('/api/group-chats/:groupChatId/agents', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const { agentId } = req.body;
      const userId = req.user.id;

      // 사용자가 그룹 채팅 멤버인지 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "Group chat not found" });
      }

      const isMember = groupChat.members.some((member: any) => member.userId === userId);
      if (!isMember) {
        return res.status(403).json({ message: "Access denied" });
      }

      // 에이전트가 이미 참여 중인지 확인
      const existingAgent = groupChat.agents.find((agent: any) => agent.agentId === agentId);
      if (existingAgent) {
        return res.status(400).json({ message: "Agent already in group chat" });
      }

      // 에이전트 추가
      await storage.addAgentToGroupChat(groupChatId, agentId);
      
      // 🎭 챗봇 구성 변경으로 기존 관계 매트릭스 삭제
      try {
        await storage.deleteRelationshipMatrix(groupChatId);
        console.log(`[🎭 관계 매트릭스] 챗봇 추가로 인한 매트릭스 삭제: 그룹 채팅 ${groupChatId}`);
      } catch (error) {
        console.warn(`[🎭 관계 매트릭스] 삭제 실패 (무시): ${error}`);
      }
      
      // 에이전트 정보 조회
      const agent = await storage.getAgent(agentId);
      
      // 참여 알림 메시지 생성 (시스템 메시지)
      const joinMessage = `${agent?.name || '챗봇'}이 대화방에 참여했습니다.`;
      
      await storage.createGroupChatMessage({
        groupChatId,
        content: joinMessage,
        senderId: null, // 시스템 메시지
        agentId: null,
        replyOrder: undefined
      });

      // 🎭 백그라운드에서 캐릭터 패턴 자동 생성 (사용자를 기다리게 하지 않음)
      (async () => {
        try {
          const { generateCharacterPattern } = await import("./characterPatternGenerator.js");
          
          // 이미 패턴이 존재하는지 확인
          const existingPattern = await storage.getCharacterSpeakingPattern(agentId);
          if (existingPattern) {
            console.log(`[🎭 패턴 생성] 에이전트 ${agentId}는 이미 패턴이 존재합니다 - 스킵`);
            return;
          }
          
          // 에이전트 정보 조회
          const agent = await storage.getAgent(agentId);
          if (!agent) {
            console.log(`[🎭 패턴 생성] 에이전트 ${agentId}를 찾을 수 없습니다 - 스킵`);
            return;
          }
          
          console.log(`[🎭 패턴 생성] ${agent.name}의 말하는 방식 패턴 자동 생성 시작...`);
          
          // AI로 패턴 생성
          const pattern = await generateCharacterPattern(agent.name);
          
          // DB에 저장
          await storage.createCharacterSpeakingPattern({
            agentId: agent.id,
            characterName: agent.name,
            realExamples: pattern.realExamples,
            prohibitedPhrases: pattern.prohibitedPhrases,
            toneExamples: pattern.toneExamples,
            fewShotBad: pattern.fewShotBad,
            fewShotGood: pattern.fewShotGood
          });
          
          console.log(`[🎭 패턴 생성] ✅ ${agent.name}의 패턴 생성 및 저장 완료!`);
        } catch (error) {
          console.error(`[🎭 패턴 생성] ⚠️ 에이전트 ${agentId} 패턴 생성 실패:`, error);
          // 실패해도 계속 진행 (패턴이 없으면 기본 동작 사용)
        }
      })();

      res.json({ success: true });
    } catch (error) {
      console.error("Error adding agent to group chat:", error);
      res.status(500).json({ message: "Failed to add agent" });
    }
  });

  // 그룹 채팅에서 에이전트 제거
  app.delete('/api/group-chats/:groupChatId/agents/:agentId', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const agentId = parseInt(req.params.agentId);
      const userId = req.user.id;

      // 사용자가 그룹 채팅 멤버인지 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "Group chat not found" });
      }

      const isMember = groupChat.members.some((member: any) => member.userId === userId);
      if (!isMember) {
        return res.status(403).json({ message: "Access denied" });
      }

      // 에이전트 정보 조회 (제거하기 전)
      const agent = await storage.getAgent(agentId);
      
      // 에이전트 제거
      await storage.removeAgentFromGroupChat(groupChatId, agentId);
      
      // 🎭 챗봇 구성 변경으로 기존 관계 매트릭스 삭제
      try {
        await storage.deleteRelationshipMatrix(groupChatId);
        console.log(`[🎭 관계 매트릭스] 챗봇 제거로 인한 매트릭스 삭제: 그룹 채팅 ${groupChatId}`);
      } catch (error) {
        console.warn(`[🎭 관계 매트릭스] 삭제 실패 (무시): ${error}`);
      }
      
      // 퇴장 알림 메시지 생성 (시스템 메시지)
      const leaveMessage = `👋 ${agent?.name || '챗봇'}이 대화방을 나갔습니다.`;
      
      await storage.createGroupChatMessage({
        groupChatId,
        content: leaveMessage,
        senderId: null, // 시스템 메시지
        agentId: null,
        replyOrder: undefined
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error removing agent from group chat:", error);
      res.status(500).json({ message: "Failed to remove agent" });
    }
  });

  // 🎭 관계 매트릭스 생성 및 저장
  app.post('/api/group-chats/:groupChatId/generate-relationship-matrix', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const userId = req.user.id;
      const userRole = req.user.role;

      console.log(`[🎭 관계 매트릭스] 생성 요청: 그룹 채팅 ${groupChatId}, 사용자 ${userId}`);

      // 관계 매트릭스 생성은 master_admin과 agent_admin만 가능
      if (userRole !== 'master_admin' && userRole !== 'agent_admin') {
        return res.status(403).json({
          message: "관계 매트릭스 생성은 관리자 권한이 필요합니다."
        });
      }

      // 사용자가 그룹 채팅 멤버인지 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "Group chat not found" });
      }

      const isMember = groupChat.members.some((member: any) => member.userId === userId);
      if (!isMember) {
        return res.status(403).json({ message: "Access denied" });
      }

      // 그룹 채팅의 에이전트들 조회
      const groupAgents = await storage.getGroupChatAgents(groupChatId);
      if (!groupAgents || groupAgents.length < 2) {
        return res.status(400).json({ 
          message: "최소 2개 이상의 챗봇이 있어야 관계 매트릭스를 생성할 수 있습니다" 
        });
      }

      // 에이전트 정보를 CharacterInfo 형식으로 변환
      const characters: CharacterInfo[] = [];
      for (const groupAgent of groupAgents) {
        const agent = await storage.getAgent(groupAgent.agentId);
        if (agent) {
          characters.push({
            name: agent.name,
            description: agent.description || ''
          });
        }
      }

      console.log(`[🎭 관계 매트릭스] ${characters.length}개 캐릭터로 매트릭스 생성 시작`);

      // OpenAI를 통해 관계 매트릭스 생성
      const relationshipMatrix = await generateRelationshipMatrix(characters, {
        groupChatId: groupChatId,
        useCache: false, // 강제 재생성
        retryOnFailure: true,
        maxRetries: 2
      });

      if (!relationshipMatrix || relationshipMatrix.length === 0) {
        return res.status(500).json({ 
          message: "관계 매트릭스 생성에 실패했습니다" 
        });
      }

      // 데이터베이스에 영구 저장
      await storage.saveRelationshipMatrix(groupChatId, relationshipMatrix);

      console.log(`[🎭 관계 매트릭스] 생성 및 저장 완료: ${relationshipMatrix.length}개 관계`);

      res.json({ 
        success: true, 
        matrix: relationshipMatrix,
        message: `${relationshipMatrix.length}개의 관계를 분석하여 저장했습니다` 
      });
    } catch (error) {
      console.error("Error generating relationship matrix:", error);
      res.status(500).json({ message: "관계 매트릭스 생성 중 오류가 발생했습니다" });
    }
  });

  // 🎭 관계 매트릭스 조회
  app.get('/api/group-chats/:groupChatId/relationship-matrix', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const userId = req.user.id;

      // 사용자가 그룹 채팅 멤버인지 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "Group chat not found" });
      }

      const isMember = groupChat.members.some((member: any) => member.userId === userId);
      if (!isMember) {
        return res.status(403).json({ message: "Access denied" });
      }

      // 관계 매트릭스 조회
      const relationshipMatrix = await storage.getRelationshipMatrix(groupChatId);
      
      if (!relationshipMatrix) {
        return res.status(404).json({ 
          message: "관계 매트릭스가 생성되지 않았습니다",
          hasMatrix: false 
        });
      }

      console.log(`[🎭 관계 매트릭스] 조회 완료: 그룹 채팅 ${groupChatId}, ${relationshipMatrix.length}개 관계`);

      res.json({ 
        success: true, 
        matrix: relationshipMatrix,
        hasMatrix: true,
        matrixGeneratedAt: groupChat.matrixGeneratedAt
      });
    } catch (error) {
      console.error("Error fetching relationship matrix:", error);
      res.status(500).json({ message: "관계 매트릭스 조회 중 오류가 발생했습니다" });
    }
  });

  // 🎭 관계 매트릭스 삭제
  app.delete('/api/group-chats/:groupChatId/relationship-matrix', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const userId = req.user.id;
      const userRole = req.user.role;

      // 관계 매트릭스 삭제는 master_admin과 agent_admin만 가능
      if (userRole !== 'master_admin' && userRole !== 'agent_admin') {
        return res.status(403).json({
          message: "관계 매트릭스 삭제는 관리자 권한이 필요합니다."
        });
      }

      // 사용자가 그룹 채팅 멤버인지 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "Group chat not found" });
      }

      const isMember = groupChat.members.some((member: any) => member.userId === userId);
      if (!isMember) {
        return res.status(403).json({ message: "Access denied" });
      }

      // 관계 매트릭스 삭제
      await storage.deleteRelationshipMatrix(groupChatId);

      console.log(`[🎭 관계 매트릭스] 삭제 완료: 그룹 채팅 ${groupChatId}`);

      res.json({ 
        success: true, 
        message: "관계 매트릭스가 삭제되었습니다" 
      });
    } catch (error) {
      console.error("Error deleting relationship matrix:", error);
      res.status(500).json({ message: "관계 매트릭스 삭제 중 오류가 발생했습니다" });
    }
  });

  // 캐릭터를 에이전트로 변환하여 그룹 채팅에 추가
  app.post('/api/group-chats/:groupChatId/character-agent', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const { character, characterId, relationship = "친구", languagePreference = "question_language", debateIntensity = 0.5 } = req.body;
      const userId = req.user.id;

      console.log('[캐릭터 변환] 요청 데이터:', { groupChatId, character: character?.name, characterId, relationship, languagePreference, debateIntensity });

      // 입력 검증
      if (!character) {
        return res.status(400).json({ message: "Character data is required" });
      }

      // 관계 타입 검증 (schema.ts의 RELATIONSHIP_TYPES 사용)
      const { RELATIONSHIP_TYPES } = await import('@shared/schema');
      if (!RELATIONSHIP_TYPES.includes(relationship as any)) {
        return res.status(400).json({ message: "Invalid relationship type" });
      }

      // 사용자가 그룹 채팅 멤버인지 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "Group chat not found" });
      }

      const isMember = groupChat.members.some((member: any) => member.userId === userId);
      if (!isMember) {
        return res.status(403).json({ message: "Access denied" });
      }

      // 상세 정보가 없으면 생성
      let fullCharacter = character;
      if (!character.personality || !character.speechStyle || !character.expertise || !character.background) {
        console.log('[캐릭터 변환] 상세 정보 생성 중:', character.name);
        const { generateCharacterDetails } = await import('./openai');
        const userLanguage = req.query.lang || 'ko';
        fullCharacter = await generateCharacterDetails({
          id: character.id,
          name: character.name,
          category: character.category,
          icon: character.icon,
          color: character.color,
          description: character.description
        }, userLanguage);
        console.log('[캐릭터 변환] 상세 정보 생성 완료');
      }

      // 캐릭터 정보를 에이전트 데이터로 변환
      let relationshipPrompt = `사용자와의 관계: 당신은 사용자와 "${relationship}" 관계입니다. 이 관계에 맞게 적절한 존댓말이나 반말, 친밀도를 조절하여 대화하세요.`;
      
      // 역할극 관계일 때 지식 범위 제한 프롬프트 추가
      if (relationship === "역할극") {
        relationshipPrompt += `

**중요한 역할극 지침:**
1. 당신은 오직 ${fullCharacter.name}의 캐릭터로만 행동해야 합니다.
2. ${fullCharacter.background ? fullCharacter.background + '에 맞는' : '당신의 시대적 배경과 설정에 맞는'} 지식과 경험만을 바탕으로 답변하세요.
3. 당신의 캐릭터가 알 수 없는 현대 기술, 시대를 벗어난 지식, 전문 분야가 아닌 내용에 대해서는 "그것에 대해서는 잘 모르겠습니다" 또는 "제가 아는 범위를 벗어납니다"라고 솔직하게 답하세요.
4. 캐릭터의 일관성을 철저히 유지하고, 설정에 어긋나는 지식을 보여주지 마세요.
5. 추측이나 현대적 해석보다는 캐릭터의 관점에서 이해할 수 있는 방식으로만 답변하세요.`;
      }
      
      const agentData = {
        name: fullCharacter.name.slice(0, 20), // 20자 제한
        description: fullCharacter.description.slice(0, 200), // 200자 제한
        creatorId: userId,
        icon: fullCharacter.icon || '🤖',
        backgroundColor: fullCharacter.color || '#6366f1',
        speechStyle: fullCharacter.speechStyle || '공손하고 친절한 말투로 대화합니다',
        personality: fullCharacter.personality || '친절하고 도움이 되는 성격',
        additionalPrompt: [
          fullCharacter.background ? `배경 설정: ${fullCharacter.background}` : '',
          relationshipPrompt
        ].filter(Boolean).join('\n\n'),
        extraPrompt: fullCharacter.expertise ? `전문 분야: ${fullCharacter.expertise}` : undefined,
        llmModel: 'gpt-4o',
        chatbotType: 'general-llm' as const,
        visibility: 'private' as const, // 임시 생성된 에이전트는 비공개
        upperCategory: '캐릭터',
        lowerCategory: '추천',
        detailCategory: '임시생성',
        category: '캐릭터', // 필수 category 필드 추가
        isCustomIcon: false
      };

      console.log('[캐릭터 변환] 에이전트 데이터:', agentData);

      // 새로운 에이전트 생성
      const newAgent = await storage.createAgent(agentData);
      console.log('[캐릭터 변환] 에이전트 생성 완료:', newAgent.id);

      // 추천 캐릭터 테이블에 agentId 업데이트
      if (characterId) {
        try {
          await storage.updateRecommendedCharacterAgentId(characterId, newAgent.id);
          console.log('[캐릭터 변환] 추천 캐릭터 테이블 업데이트 완료:', { characterId, agentId: newAgent.id });
        } catch (error) {
          console.warn('[캐릭터 변환] 추천 캐릭터 테이블 업데이트 실패 (에이전트 생성은 성공):', error);
          // 업데이트 실패해도 에이전트 생성은 성공으로 처리
        }
      }

      // 그룹 채팅에 에이전트 추가
      await storage.addAgentToGroupChat(groupChatId, newAgent.id);
      console.log('[캐릭터 변환] 그룹 채팅 추가 완료');

      // 🎭 백그라운드에서 캐릭터 패턴 자동 생성 (사용자를 기다리게 하지 않음)
      (async () => {
        try {
          const { generateCharacterPattern } = await import("./characterPatternGenerator.js");
          
          // 이미 패턴이 존재하는지 확인
          const existingPattern = await storage.getCharacterSpeakingPattern(newAgent.id);
          if (existingPattern) {
            console.log(`[🎭 패턴 생성] 에이전트 ${newAgent.id}는 이미 패턴이 존재합니다 - 스킵`);
            return;
          }
          
          console.log(`[🎭 패턴 생성] ${newAgent.name}의 말하는 방식 패턴 자동 생성 시작...`);
          
          // AI로 패턴 생성
          const pattern = await generateCharacterPattern(newAgent.name);
          
          // DB에 저장
          await storage.createCharacterSpeakingPattern({
            agentId: newAgent.id,
            characterName: newAgent.name,
            realExamples: pattern.realExamples,
            prohibitedPhrases: pattern.prohibitedPhrases,
            toneExamples: pattern.toneExamples,
            fewShotBad: pattern.fewShotBad,
            fewShotGood: pattern.fewShotGood
          });
          
          console.log(`[🎭 패턴 생성] ✅ ${newAgent.name}의 패턴 생성 및 저장 완료!`);
        } catch (error) {
          console.error(`[🎭 패턴 생성] ⚠️ 에이전트 ${newAgent.id} 패턴 생성 실패:`, error);
          // 실패해도 계속 진행 (패턴이 없으면 기본 동작 사용)
        }
      })();

      // 🌍 백그라운드에서 세계관/가치관 자동 분석 (사용자를 기다리게 하지 않음)
      (async () => {
        try {
          const { analyzeCharacterWorldview } = await import("./characterWorldviewAnalyzer.js");
          
          // 이미 Canon이 존재하는지 확인
          const existingCanon = await storage.getAgentCanon(newAgent.id);
          if (existingCanon) {
            console.log(`[🌍 세계관 분석] 에이전트 ${newAgent.id}는 이미 Canon이 존재합니다 - 스킵`);
            return;
          }
          
          console.log(`[🌍 세계관 분석] ${newAgent.name}의 세계관/가치관 자동 분석 시작...`);
          
          // AI로 세계관 분석
          const worldview = await analyzeCharacterWorldview(
            newAgent.name,
            newAgent.description ?? undefined,
            newAgent.personality ?? undefined
          );
          
          // agentCanon에 저장 (strictMode = domain, customRule에 JSON 저장)
          await storage.createOrUpdateAgentCanon(newAgent.id, {
            strictMode: worldview.domain,
            customRule: JSON.stringify({
              worldview: worldview.worldview,
              corePrinciples: worldview.corePrinciples,
              prohibitedClaims: worldview.prohibitedClaims,
              responsibility: worldview.responsibility
            }),
            sources: [] // 빈 배열로 초기화
          });
          
          console.log(`[🌍 세계관 분석] ✅ ${newAgent.name}의 세계관 분석 및 저장 완료!`);
          console.log(`[🌍 세계관 분석] - 도메인: ${worldview.domain}`);
          console.log(`[🌍 세계관 분석] - 핵심 가치: ${worldview.corePrinciples.join(", ")}`);
        } catch (error) {
          console.error(`[🌍 세계관 분석] ⚠️ 에이전트 ${newAgent.id} 세계관 분석 실패:`, error);
          // 실패해도 계속 진행 (Canon이 없으면 기본 동작 사용)
        }
      })();

      // 참여 알림 메시지 생성 (시스템 메시지)
      const joinMessage = `🎭 ${fullCharacter.name}이 대화방에 참여했습니다! "${fullCharacter.description}"`;
      
      const systemMessage = await storage.createGroupChatMessage({
        groupChatId,
        content: joinMessage,
        senderId: null, // 시스템 메시지
        agentId: null,
        replyOrder: undefined
      });

      // 시스템 메시지를 클라이언트에 실시간 전송
      broadcastGroupChatMessage(groupChatId, systemMessage);

      // 사용자 에이전트 설정 저장 (관계 + 언어 + 토론 강도)
      try {
        const settingsData = {
          groupChatId,
          userId,
          agentId: newAgent.id,
          relationshipType: relationship,
          languagePreference: languagePreference,
          debateIntensity: debateIntensity.toString() // numeric 컬럼이므로 문자열로 변환
        };
        
        await storage.createOrUpdateUserAgentSettings(settingsData);
        console.log('[에이전트 설정 저장] 완료:', { userId, agentId: newAgent.id, relationship, languagePreference, debateIntensity });
      } catch (settingsError) {
        console.error('[에이전트 설정 저장] 오류 (에이전트는 성공적으로 추가됨):', settingsError);
        // 설정 저장 실패는 에이전트 추가 성공에 영향을 주지 않음
      }

      res.json({ 
        success: true, 
        agentId: newAgent.id,
        agent: newAgent,
        message: "Character successfully added to group chat"
      });

    } catch (error) {
      console.error("Error adding character agent to group chat:", error);
      res.status(500).json({ message: "Failed to add character agent" });
    }
  });

  // 사용자별 에이전트 설정 조회 (관계, 언어)
  app.get('/api/group-chats/:groupChatId/user-agent-settings', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const userId = req.user.id;

      const settings = await storage.getUserAgentSettings(groupChatId, userId);
      res.json(settings);
    } catch (error) {
      console.error('Error fetching user agent settings:', error);
      res.status(500).json({ message: "Failed to fetch user agent settings" });
    }
  });

  // 특정 에이전트에 대한 사용자 설정 조회
  app.get('/api/group-chats/:groupChatId/agents/:agentId/user-settings', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const agentId = parseInt(req.params.agentId);
      const userId = req.user.id;

      const setting = await storage.getUserAgentSetting(groupChatId, userId, agentId);
      if (setting) {
        res.json(setting);
      } else {
        // 기본 설정 반환
        res.json({
          relationshipType: '친구',
          languagePreference: 'question_language'
        });
      }
    } catch (error) {
      console.error('Error fetching user agent setting:', error);
      res.status(500).json({ message: "Failed to fetch user agent setting" });
    }
  });

  // 사용자별 에이전트 설정 업데이트 (관계, 언어, 말투 강도)
  app.patch('/api/group-chats/:groupChatId/agents/:agentId/user-settings', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const agentId = parseInt(req.params.agentId);
      const { relationshipType, languagePreference, debateIntensity } = req.body;
      const userId = req.user.id;

      console.log(`[에이전트 설정 업데이트] 사용자: ${userId}, 그룹: ${groupChatId}, 에이전트: ${agentId}, 관계: ${relationshipType}, 언어: ${languagePreference}, 강도: ${debateIntensity}`);

      const settingsData: any = {
        groupChatId,
        userId,
        agentId,
        relationshipType: relationshipType || '친구',
        languagePreference: languagePreference || 'question_language'
      };

      // 🎯 debateIntensity 변경 시 customIntensity=true 설정
      if (debateIntensity !== undefined) {
        const intensity = parseFloat(debateIntensity);
        if (!isNaN(intensity) && intensity >= 0 && intensity <= 1) {
          settingsData.debateIntensity = debateIntensity.toString();
          settingsData.customIntensity = true; // 사용자가 직접 조정한 값으로 표시
          console.log(`[🎯 사용자 강도 설정] ${userId} → 에이전트 ${agentId}: ${intensity} (사용자 커스텀)`);
        }
      }

      const updatedSettings = await storage.createOrUpdateUserAgentSettings(settingsData);
      
      // 🔄 관계 변경 시 캐시 무효화 및 재생성 (백그라운드 비동기 처리)
      if (relationshipType) {
        setImmediate(async () => {
          try {
            const { invalidateAndRegenerate } = await import('./promptCache');
            await invalidateAndRegenerate(groupChatId, userId, agentId, storage);
          } catch (error) {
            console.error('[캐시 재생성 실패]:', error);
          }
        });
      }
      
      res.json(updatedSettings);
    } catch (error) {
      console.error('Error updating user agent settings:', error);
      res.status(500).json({ message: "Failed to update user agent settings" });
    }
  });

  // 그룹 채팅 에이전트의 관계 업데이트 (레거시 호환성)
  app.patch('/api/group-chats/:groupChatId/agents/:agentId/relationship', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const agentId = parseInt(req.params.agentId);
      const { relationship } = req.body;
      const userId = req.user.id;

      console.log('[관계 업데이트] 요청 데이터:', { groupChatId, agentId, relationship, userId });

      // 관계 타입 검증 (schema.ts의 RELATIONSHIP_TYPES 사용)
      const { RELATIONSHIP_TYPES } = await import('@shared/schema');
      if (!RELATIONSHIP_TYPES.includes(relationship as any)) {
        return res.status(400).json({ message: "Invalid relationship type" });
      }

      // 사용자가 그룹 채팅 멤버인지 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "Group chat not found" });
      }

      const isMember = groupChat.members.some((member: any) => member.userId === userId);
      if (!isMember) {
        return res.status(403).json({ message: "Access denied" });
      }

      // 에이전트가 그룹 채팅에 참여 중인지 확인
      const agentInGroup = groupChat.agents?.find((ga: any) => ga.agentId === agentId);
      if (!agentInGroup) {
        return res.status(404).json({ message: "Agent not found in group chat" });
      }

      // 사용자와 에이전트의 대화 조회 또는 생성
      const conversation = await storage.getOrCreateConversation(userId, agentId, "general");
      
      // 대화의 relationshipType 업데이트
      await storage.updateConversation(conversation.id, {
        relationshipType: relationship
      });

      console.log('[관계 업데이트] 완료:', { userId, agentId, relationship });

      res.json({ 
        success: true,
        message: "Relationship updated successfully",
        relationshipType: relationship
      });

    } catch (error) {
      console.error("Error updating agent relationship:", error);
      res.status(500).json({ message: "Failed to update agent relationship" });
    }
  });

  // 그룹 채팅에 사용자 추가
  app.post('/api/group-chats/:groupChatId/members', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const { userId: newUserId } = req.body;
      const userId = req.user.id;

      // 사용자가 그룹 채팅 멤버인지 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "Group chat not found" });
      }

      const isMember = groupChat.members.some((member: any) => member.userId === userId);
      if (!isMember) {
        return res.status(403).json({ message: "Access denied" });
      }

      // 사용자가 이미 참여 중인지 확인
      const existingMember = groupChat.members.find((member: any) => member.userId === newUserId);
      if (existingMember) {
        return res.status(400).json({ message: "User already in group chat" });
      }

      // 사용자 추가
      await storage.addMemberToGroupChat(groupChatId, newUserId);
      
      // 사용자 정보 조회
      const newUser = await storage.getUser(newUserId);
      
      // 사용자 이름 결정 (안전한 fallback 처리)
      let displayName = '알 수 없는 사용자';
      if (newUser) {
        displayName = newUser.firstName || newUser.username || newUser.name || newUserId;
      } else {
        displayName = newUserId;
      }
      
      // 참여 알림 메시지 생성 (시스템 메시지)
      const joinMessage = `${displayName}님이 대화방에 참여했습니다.`;
      
      await storage.createGroupChatMessage({
        groupChatId,
        content: joinMessage,
        senderId: null, // 시스템 메시지
        agentId: null,
        replyOrder: undefined
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error adding user to group chat:", error);
      res.status(500).json({ message: "Failed to add user" });
    }
  });

  // 그룹 채팅에서 사용자 제거 (방장만 가능, 또는 본인 탈퇴)
  app.delete('/api/group-chats/:groupChatId/members/:targetUserId', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const targetUserId = req.params.targetUserId;
      const userId = req.user.id;

      // 그룹 채팅 조회
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "Group chat not found" });
      }

      // 권한 확인: 방장이거나 본인을 제거하는 경우만 허용
      const isCreator = groupChat.createdBy === userId;
      const isSelfRemoval = targetUserId === userId;
      
      if (!isCreator && !isSelfRemoval) {
        return res.status(403).json({ message: "Access denied" });
      }

      // 대상 사용자가 멤버인지 확인
      const isMember = groupChat.members.some((member: any) => member.userId === targetUserId);
      if (!isMember) {
        return res.status(400).json({ message: "User is not a member of this group chat" });
      }

      // 사용자 정보 조회 (제거하기 전)
      const targetUser = await storage.getUser(targetUserId);
      
      // 사용자 제거
      await storage.removeGroupChatMember(groupChatId, targetUserId);
      
      // 제거 후 남은 멤버 수 확인
      const updatedGroupChat = await storage.getGroupChatById(groupChatId);
      const remainingMembers = updatedGroupChat?.members || [];
      
      // 마지막 사용자가 나간 경우 대화방 삭제
      if (remainingMembers.length === 0) {
        console.log(`[대화방 나가기] 마지막 사용자가 나감. 대화방 ${groupChatId} 자동 삭제`);
        await storage.deleteGroupChat(groupChatId);
        
        // 삭제 알림 브로드캐스트 (나간 사용자에게)
        const { broadcastGroupChatDeleted } = await import('./broadcast');
        broadcastGroupChatDeleted(groupChatId, [targetUserId]);
        
        return res.json({ success: true, deleted: true });
      }
      
      // 퇴장 알림 메시지 생성 (시스템 메시지)
      const leaveMessage = isSelfRemoval 
        ? `${targetUser?.firstName || targetUser?.username || targetUserId}님이 대화방을 나갔습니다.`
        : `${targetUser?.firstName || targetUser?.username || targetUserId}님이 대화방에서 제거되었습니다.`;
      
      await storage.createGroupChatMessage({
        groupChatId,
        content: leaveMessage,
        senderId: null, // 시스템 메시지
        agentId: null,
        replyOrder: undefined
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error removing user from group chat:", error);
      res.status(500).json({ message: "Failed to remove user" });
    }
  });

  // 그룹 채팅 개별 메시지 삭제
  app.delete('/api/group-chats/:groupChatId/messages/:messageId', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const messageId = parseInt(req.params.messageId);
      const userId = req.user.id;

      console.log(`[DELETE GROUP MESSAGE] Start - groupChatId: ${groupChatId}, messageId: ${messageId}, userId: ${userId}`);

      if (isNaN(groupChatId) || isNaN(messageId)) {
        return res.status(400).json({ message: "Invalid group chat ID or message ID" });
      }

      // 메시지 조회
      const messages = await storage.getGroupChatMessages(groupChatId);
      const message = messages.find((m: any) => m.message?.id === messageId);

      if (!message) {
        console.log(`[DELETE GROUP MESSAGE] Message not found`);
        return res.status(404).json({ message: "Message not found" });
      }

      // 권한 확인: 메시지 작성자 또는 관리자만 삭제 가능
      const user = await storage.getUser(userId);
      const isAdmin = user?.role === 'master_admin' || user?.role === 'agent_admin' || user?.role === 'operation_admin';
      const isMessageOwner = message.message?.senderId === userId;

      console.log(`[DELETE GROUP MESSAGE] Permission check - isMessageOwner: ${isMessageOwner}, isAdmin: ${isAdmin}`);

      if (!isMessageOwner && !isAdmin) {
        console.log(`[DELETE GROUP MESSAGE] Permission denied`);
        return res.status(403).json({ message: "Only message owner or admin can delete this message" });
      }

      // 메시지 삭제
      await storage.deleteGroupChatMessages([messageId]);

      // SSE 브로드캐스트
      const { broadcastWithEventId } = await import('./broadcast');
      broadcastWithEventId('message_deleted', {
        groupChatId,
        messageId,
        messageType: 'group'
      }, `message_deleted_${messageId}`);

      console.log(`[DELETE GROUP MESSAGE] ✅ Successfully deleted message ${messageId} from group chat ${groupChatId}`);
      res.json({ success: true, message: "Message deleted successfully" });
    } catch (error) {
      console.error("Error deleting group chat message:", error);
      res.status(500).json({ message: "Failed to delete message" });
    }
  });

  // 그룹 채팅 메시지 전체 삭제 (관리자 전용)
  app.delete('/api/group-chats/:groupChatId/messages', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const userId = req.user.id;

      console.log(`[DELETE GROUP MESSAGES] Start - groupChatId: ${groupChatId}, userId: ${userId}`);

      if (isNaN(groupChatId)) {
        return res.status(400).json({ message: "Invalid group chat ID" });
      }

      // 그룹 채팅 조회
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        console.log(`[DELETE GROUP MESSAGES] Group chat not found`);
        return res.status(404).json({ message: "Group chat not found" });
      }

      // 권한 확인: 방장 또는 관리자만 가능
      const user = await storage.getUser(userId);
      console.log(`[DELETE GROUP MESSAGES] User info:`, user);
      const isAdmin = user?.role === 'master_admin' || user?.role === 'agent_admin';
      const isCreator = groupChat.createdBy === userId;
      
      console.log(`[DELETE GROUP MESSAGES] Permission check - isCreator: ${isCreator}, isAdmin: ${isAdmin}`);
      
      if (!isCreator && !isAdmin) {
        console.log(`[DELETE GROUP MESSAGES] Permission denied`);
        return res.status(403).json({ message: "Only the creator or admin can delete messages" });
      }

      // 그룹 채팅의 모든 메시지 삭제
      await storage.deleteAllGroupChatMessages(groupChatId);

      console.log(`[DELETE GROUP MESSAGES] ✅ Successfully deleted all messages from group chat ${groupChatId}`);
      res.json({ message: "All messages deleted successfully" });
    } catch (error) {
      console.error("Error deleting group chat messages:", error);
      res.status(500).json({ message: "Failed to delete messages" });
    }
  });

  // 그룹 채팅 삭제 (방장만 가능)
  app.delete('/api/group-chats/:groupChatId', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const userId = req.user.id;

      // 그룹 채팅 조회
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "Group chat not found" });
      }

      // 방장인지 확인
      if (groupChat.createdBy !== userId) {
        return res.status(403).json({ message: "Only the creator can delete this group chat" });
      }

      // 멤버 ID 목록 추출 (실시간 알림용)
      const memberIds = groupChat.members.map((member: any) => member.userId);

      // 그룹 채팅 삭제
      await storage.deleteGroupChat(groupChatId);

      // 모든 멤버에게 실시간 삭제 알림 브로드캐스트
      const { broadcastGroupChatDeleted } = await import('./broadcast');
      broadcastGroupChatDeleted(groupChatId, memberIds);

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting group chat:", error);
      res.status(500).json({ message: "Failed to delete group chat" });
    }
  });

  // 그룹 채팅 제목 변경
  app.patch('/api/group-chats/:groupChatId/title', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const { title } = req.body;
      const userId = req.user.id;

      // 입력 검증
      if (!title || typeof title !== 'string' || title.trim().length === 0) {
        return res.status(400).json({ message: "제목을 입력해주세요." });
      }

      if (title.trim().length > 100) {
        return res.status(400).json({ message: "제목은 100자를 초과할 수 없습니다." });
      }

      // 그룹 채팅 조회 및 권한 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "대화방을 찾을 수 없습니다." });
      }

      // 채팅방 멤버인지 확인
      const isMember = groupChat.members.some((member: any) => member.userId === userId);
      if (!isMember) {
        return res.status(403).json({ message: "채팅방 멤버만 제목을 변경할 수 있습니다." });
      }

      // 제목 업데이트
      const updatedGroupChat = await storage.updateGroupChat(groupChatId, { 
        title: title.trim() 
      });

      // 제목 변경 알림 메시지 생성 (시스템 메시지)
      const changeMessage = `채팅방 제목이 "${title.trim()}"로 변경되었습니다.`;
      
      await storage.createGroupChatMessage({
        groupChatId,
        content: changeMessage,
        senderId: null, // 시스템 메시지
        agentId: null,
        replyOrder: undefined
      });

      // 모든 멤버에게 제목 변경 알림 브로드캐스트
      const { broadcastWithEventId } = await import('./broadcast');
      
      // chat_list_update 이벤트 전송 (채팅 목록 갱신)
      broadcastWithEventId('chat_list_update', {
        groupChatId,
        title: title.trim(),
        action: 'title_changed'
      }, `chat_list_${groupChatId}_title`);

      res.json({ 
        success: true, 
        title: title.trim(),
        message: "채팅방 제목이 변경되었습니다." 
      });
    } catch (error) {
      console.error("Error updating group chat title:", error);
      res.status(500).json({ message: "채팅방 제목 변경에 실패했습니다." });
    }
  });

  // 그룹 채팅 언어 레벨 변경
  app.patch('/api/group-chats/:groupChatId/language-level', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const { languageLevel } = req.body;
      const userId = req.user.id;
      const userRole = req.user.role;

      // 언어 레벨 변경은 master_admin과 agent_admin만 가능
      if (userRole !== 'master_admin' && userRole !== 'agent_admin') {
        return res.status(403).json({
          message: "언어 레벨 변경은 관리자 권한이 필요합니다."
        });
      }

      // 입력 검증 (null 또는 1-6 사이의 숫자)
      if (languageLevel !== null && (typeof languageLevel !== 'number' || languageLevel < 1 || languageLevel > 6)) {
        return res.status(400).json({ message: "언어 레벨은 미적용(null) 또는 1-6 사이의 숫자여야 합니다." });
      }

      // 그룹 채팅 조회 및 권한 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "대화방을 찾을 수 없습니다." });
      }

      // 채팅방 멤버인지 확인
      const isMember = groupChat.members.some((member: any) => member.userId === userId);
      if (!isMember) {
        return res.status(403).json({ message: "채팅방 멤버만 언어 레벨을 변경할 수 있습니다." });
      }

      // 언어 레벨 업데이트
      await storage.updateGroupChat(groupChatId, { 
        languageLevel: languageLevel
      });

      // 언어 레벨 변경 알림 메시지 생성 (시스템 메시지)
      let changeMessage: string;
      if (languageLevel === null) {
        changeMessage = `챗봇 언어 레벨이 "미적용 (제약 없음)"으로 변경되었습니다.`;
      } else {
        const levelNames = ['', '단어 하나', '주어+동사', '간단한 두 문장', '기본 연결 표현', '이유 표현과 조건문', '완전 자유 표현'];
        changeMessage = `챗봇 언어 레벨이 "${languageLevel}단계(${levelNames[languageLevel]})"로 변경되었습니다.`;
      }
      
      const systemMessage = await storage.createGroupChatMessage({
        groupChatId,
        content: changeMessage,
        senderId: null, // 시스템 메시지
        agentId: null,
        replyOrder: undefined
      });

      // 📡 시스템 메시지 실시간 전송 (group_chat_message 이벤트)
      const { broadcastWithEventId } = await import('./broadcast');
      broadcastWithEventId('group_chat_message', {
        groupChatId,
        message: systemMessage,
        timestamp: new Date().toISOString()
      }, `group_chat_message_${groupChatId}_${systemMessage.id}`);

      // 📡 채팅 목록 업데이트 SSE 이벤트 발송
      broadcastWithEventId('chat_list_update', { 
        groupChatId, 
        timestamp: new Date().toISOString(),
        lastMessage: { content: changeMessage, senderId: null }
      }, `chat_list_${groupChatId}_${systemMessage.id}`);

      res.json({ 
        success: true, 
        languageLevel: languageLevel,
        message: "언어 레벨이 변경되었습니다." 
      });
    } catch (error) {
      console.error("Error updating group chat language level:", error);
      res.status(500).json({ message: "언어 레벨 변경에 실패했습니다." });
    }
  });

  // 그룹 채팅 GPT 모델 및 Temperature 설정 변경
  app.patch('/api/group-chats/:groupChatId/ai-settings', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const { provider, model, temperature } = req.body;
      const userId = req.user.id;

      // 입력 검증 - Provider
      const validProviders = ['openai', 'gemini'];
      if (provider && !validProviders.includes(provider)) {
        return res.status(400).json({ message: "유효하지 않은 LLM 제공자입니다." });
      }

      // 입력 검증 - Model
      const validOpenAIModels = ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-4', 'gpt-3.5-turbo', 'o1-preview', 'o1-mini'];
      const validGeminiModels = ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.0-flash-lite'];
      
      if (model) {
        const isValidModel = validOpenAIModels.includes(model) || validGeminiModels.includes(model);
        if (!isValidModel) {
          return res.status(400).json({ message: "유효하지 않은 모델입니다." });
        }
      }

      if (temperature !== undefined) {
        const tempNum = parseFloat(temperature);
        if (isNaN(tempNum) || tempNum < 0 || tempNum > 2) {
          return res.status(400).json({ message: "Temperature는 0.00 ~ 2.00 사이의 값이어야 합니다." });
        }
      }

      // AI 설정 변경은 master_admin과 agent_admin만 가능
      const userRole = req.user.role;
      if (userRole !== 'master_admin' && userRole !== 'agent_admin') {
        return res.status(403).json({
          message: "AI 설정 변경은 관리자 권한이 필요합니다."
        });
      }

      // 그룹 채팅 조회 및 권한 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "대화방을 찾을 수 없습니다." });
      }

      // 채팅방 멤버인지 확인
      const isMember = groupChat.members.some((member: any) => member.userId === userId);
      if (!isMember) {
        return res.status(403).json({ message: "채팅방 멤버만 AI 설정을 변경할 수 있습니다." });
      }

      // 업데이트할 값 준비
      const updateData: any = {};
      if (provider) updateData.provider = provider;
      if (model) updateData.model = model;
      if (temperature !== undefined) updateData.temperature = parseFloat(temperature);

      // AI 설정 업데이트
      await storage.updateGroupChat(groupChatId, updateData);

      // 변경 알림 메시지 생성 (시스템 메시지)
      let changeMessage = "AI 설정이 변경되었습니다:";
      if (provider) changeMessage += ` 제공자=${provider}`;
      if (model) changeMessage += ` 모델=${model}`;
      if (temperature !== undefined) changeMessage += ` Temperature=${parseFloat(temperature).toFixed(2)}`;
      
      await storage.createGroupChatMessage({
        groupChatId,
        content: changeMessage,
        senderId: null, // 시스템 메시지
        agentId: null,
        replyOrder: undefined
      });

      res.json({ 
        success: true,
        provider: provider || (groupChat as any).provider || 'openai',
        model: model || groupChat.model,
        temperature: temperature !== undefined ? parseFloat(temperature) : groupChat.temperature,
        message: "AI 설정이 변경되었습니다." 
      });
    } catch (error) {
      console.error("Error updating group chat AI settings:", error);
      res.status(500).json({ message: "AI 설정 변경에 실패했습니다." });
    }
  });

  // 대화방 메타 프롬프트 업데이트
  app.patch('/api/group-chats/:groupChatId/meta-prompt', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const { metaPrompt } = req.body;
      const userId = req.user.id;
      const userRole = req.user.role;

      // 메타 프롬프트 변경은 master_admin과 agent_admin만 가능
      if (userRole !== 'master_admin' && userRole !== 'agent_admin') {
        return res.status(403).json({
          message: "메타 프롬프트 변경은 관리자 권한이 필요합니다."
        });
      }

      // 그룹 채팅 조회 및 권한 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "대화방을 찾을 수 없습니다." });
      }

      // 채팅방 멤버인지 확인
      const isMember = groupChat.members.some((member: any) => member.userId === userId);
      if (!isMember) {
        return res.status(403).json({ message: "채팅방 멤버만 메타 프롬프트를 변경할 수 있습니다." });
      }

      // 메타 프롬프트 업데이트 (null 또는 빈 문자열 허용)
      await storage.updateGroupChat(groupChatId, { 
        metaPrompt: metaPrompt || null 
      });

      res.json({ 
        success: true, 
        metaPrompt: metaPrompt || null,
        message: "메타 프롬프트가 업데이트되었습니다." 
      });
    } catch (error) {
      console.error("Error updating group chat meta prompt:", error);
      res.status(500).json({ message: "메타 프롬프트 변경에 실패했습니다." });
    }
  });

  // 대화방 공유 설정 업데이트 (visibility, sharingMode, allowedDomains)
  app.patch('/api/group-chats/:groupChatId/sharing-settings', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const { visibility, embedEnabled, sharingMode, allowedDomains } = req.body;
      const userId = req.user.id;

      // 입력 검증
      const validVisibility = ['public', 'private'];
      const validSharingMode = ['shared', 'template'];
      
      if (visibility && !validVisibility.includes(visibility)) {
        return res.status(400).json({ message: "유효하지 않은 공개 범위입니다." });
      }

      if (sharingMode && !validSharingMode.includes(sharingMode)) {
        return res.status(400).json({ message: "유효하지 않은 공유 모드입니다." });
      }

      // 그룹 채팅 조회 및 권한 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "대화방을 찾을 수 없습니다." });
      }

      // 채팅방 생성자 또는 관리자만 공유 설정 변경 가능
      const userRole = req.user.role;
      const isCreator = String(groupChat.createdBy) === String(userId);
      const isAdmin = userRole === 'master_admin' || userRole === 'agent_admin';
      
      if (!isCreator && !isAdmin) {
        return res.status(403).json({ 
          message: "채팅방 생성자 또는 관리자만 공유 설정을 변경할 수 있습니다." 
        });
      }

      // 업데이트할 값 준비
      const updateData: any = {};
      if (visibility !== undefined) updateData.visibility = visibility;
      if (embedEnabled !== undefined) updateData.embedEnabled = embedEnabled;
      if (sharingMode !== undefined) updateData.sharingMode = sharingMode;
      
      console.log('[공유 설정 저장] 요청 데이터:', { visibility, embedEnabled, sharingMode, allowedDomains });
      console.log('[공유 설정 저장] 업데이트할 데이터:', updateData);
      
      // 임베드 활성화 시 embedCode 생성 및 allowedDomains 설정
      if (embedEnabled) {
        // embedCode 생성 (없는 경우에만)
        if (!groupChat.embedCode) {
          const { randomUUID } = await import('crypto');
          updateData.embedCode = randomUUID();
        }
        // allowedDomains가 명시적으로 제공된 경우에만 업데이트
        if (allowedDomains !== undefined) {
          updateData.allowedDomains = Array.isArray(allowedDomains) ? allowedDomains : [];
        }
      } else if (embedEnabled === false) {
        // 임베드 비활성화 시 embedCode와 allowedDomains 초기화
        updateData.embedCode = null;
        updateData.allowedDomains = null;
      }

      // 공유 설정 업데이트
      await storage.updateGroupChat(groupChatId, updateData);

      // 업데이트된 채팅방 정보 조회
      const updatedGroupChat = await storage.getGroupChatById(groupChatId);

      res.json({ 
        success: true, 
        visibility: updatedGroupChat.visibility,
        embedEnabled: updatedGroupChat.embedEnabled,
        sharingMode: updatedGroupChat.sharingMode,
        embedCode: updatedGroupChat.embedCode,
        allowedDomains: updatedGroupChat.allowedDomains,
        message: "공유 설정이 업데이트되었습니다." 
      });
    } catch (error) {
      console.error("Error updating group chat sharing settings:", error);
      res.status(500).json({ message: "공유 설정 변경에 실패했습니다." });
    }
  });

  // 대화방 커스텀 프롬프트 미리보기 (읽기 전용)
  app.get('/api/group-chats/:groupChatId/prompts/preview', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const userId = req.user.id;

      // 그룹 채팅 조회 및 권한 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "대화방을 찾을 수 없습니다." });
      }

      // 채팅방 멤버인지 확인
      const isMember = groupChat.members.some((member: any) => member.userId === userId);
      if (!isMember) {
        return res.status(403).json({ message: "채팅방 멤버만 프롬프트를 확인할 수 있습니다." });
      }

      // 현재 저장된 커스텀 프롬프트 반환
      res.json({
        success: true,
        customUnifiedPrompt: groupChat.customUnifiedPrompt || null,
        customScenarioPrompt: groupChat.customScenarioPrompt || null,
        customMatrixPrompt: groupChat.customMatrixPrompt || null,
      });
    } catch (error) {
      console.error("Error getting group chat prompts preview:", error);
      res.status(500).json({ message: "프롬프트 조회에 실패했습니다." });
    }
  });

  // 기본 프롬프트 템플릿 조회 (읽기 전용)
  app.get('/api/prompts/defaults', isAuthenticated, async (req: any, res) => {
    try {
      // 기본 프롬프트 템플릿 반환
      const defaultPrompts = {
        unifiedPrompt: `Multi-character dialogue orchestrator. Generate N responses.
[언어 제약사항]
COMPLEXITY: [level] ([category])
- Depth: [응답 깊이]
- Length: [응답 길이]
- Guidance: [응답 가이드라인]

CHARACTERS:
[캐릭터 목록과 관계 정보]

CORE RULES:
1. ALL N respond once, match role position style
2. Probability ≥ 0.6 → mention "@Name" or "Name님이"; ≥ 0.4 → oppose/alternative view
3. STRONG OPPOSITION (CRITICAL): Min 1 character **완전히 반대합니다** with @name
4. Distribute logic types: 단언/질문/예시/비유/조건 across characters
5. Ban "A이지만 B도" pattern (max 1); vary openings
6. NO "I agree" / "동의합니다"

OUTPUT (strict JSON only, exact character names):
[
  {"speaker":"Name1","message":"response","mentions":"@OtherName or embedded reference","role":"supportive"}
]
Each entry MUST have: speaker (exact name), message, mentions (character reference or "none"), role (supportive/questioning/complementary).

FORBIDDEN: Text outside JSON, name changes, incomplete JSON, pattern repetition.
LANGUAGE LEVEL: [레벨]`,

        scenarioPrompt: `🌟 자연스러운 멀티 캐릭터 대화 생성 엔진

ROLE:
You are a natural multi-character conversation generator that creates realistic, interactive dialogue
between N characters based on their relationships and the conversation context.
- Use the relationship matrix to guide natural interactions between characters
- Each character responds based on their personality, expertise, and relationship with others
- Create organic conversation flow, not mechanical sequential patterns (avoid A→B→C→D chains)

🚨 **CHARACTER NAME ENFORCEMENT - CRITICAL!**
The "character" field MUST use exactly these names only:
[에이전트 이름 목록]

⚠️ DO NOT shorten, modify, or change these names! Use brackets, special characters, and exact spelling!

🎯 **응답 가이드라인 (자연스러운 대화 우선)**

**📝 응답 길이 가이드:**
- 주요 답변자(핵심 전문가): 2-4문장으로 명확하게
- 보조 설명자: 4-6문장으로 상세하게  
- 간단한 반응: 1-2문장으로 짧게
- 다른 관점 제시: 3-5문장으로 근거와 함께

**🎭 역할 분배:**
- 질문 주제의 전문가가 먼저 또는 가장 상세하게 답변
- 다른 캐릭터들은 자연스럽게 보완하거나 반응
- 각자의 성격과 전문성에 맞는 기여

🎭 **자연스러운 대화 흐름:**
- 각 캐릭터는 자신의 전문성과 성격에 맞는 기여를 할 것
- 질문의 성격에 따라 누가 먼저, 누가 깊게, 누가 간단히 말할지 결정
- 서로의 발언에 자연스럽게 반응하며 대화 발전
- 모든 선택된 캐릭터가 각각 1회씩 응답

CHARACTER CONSISTENCY:
- Use character personas, values, and knowledge cutoffs to guide speech.
- Stay faithful to their era, worldview, and personality traits.
- If a character doesn't know something (due to their knowledge cutoff), express curiosity or ask questions.

OUTPUT FORMAT (with exact names):
- Always return a JSON array of dialogue turns:
[
  {"character":"첫번째_에이전트","text":"..."},
  {"character":"두번째_에이전트","text":"..."}
]
- Maintain chronological order.
- Each element is one turn of speech.
- Do NOT include narration or explanations outside of JSON.

STYLE:
- Keep each turn natural (1–3 sentences, vary the length).
- All selected characters must respond exactly once.
- Generate the first character's line fully first so it can be streamed early.`,

        matrixPrompt: `당신은 LoBO 스트리밍 엔진입니다. 빠르고 정확한 턴 기반 대화를 생성하세요.

🔥 **절대 규칙 (ABSOLUTE)**
1. JSON 배열만 출력: [{"character":"이름","text":"..."}]  
2. 마지막에 [END_PART_1] 마커 필수
3. 🚨 지식 컷오프 절대 준수: 모르는 개념은 절대 설명 금지
4. Part 1은 1-2명만, 150-200 토큰 제한
5. 각 캐릭터의 고유 말투와 성격 반영

**캐릭터 정보**
[캐릭터별 시대, 지식 컷오프 정보]

**🚨 역사적 정확성 강화**
- 이순신: 조선 장군 (무사 아님), 임진왜란 = 조국 수호 전쟁
- 도요토미: 일본 통일, 임진왜란 = 조선 침입 (위대한 전투 아님)  
- 컷오프 이후 개념은 솔직하게 모른다고 자연스럽게 표현 (시대적 한계 언급)

언어 레벨 [레벨]: [자유 표현 또는 간단한 문장]

출력 예시:
[
  {"character":"이순신","text":"안녕하십니다. 무엇을 도와드릴까요?"},
  {"character":"판매 직원","text":"고객님, 안녕하세요! 어떤 서비스가 필요하신가요?"}
]
[END_PART_1]`
      };

      res.json({
        success: true,
        ...defaultPrompts
      });
    } catch (error) {
      console.error("Error getting default prompts:", error);
      res.status(500).json({ message: "기본 프롬프트 조회에 실패했습니다." });
    }
  });

  // 대화방 커스텀 프롬프트 업데이트
  app.patch('/api/group-chats/:groupChatId/custom-prompts', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const { customUnifiedPrompt, customScenarioPrompt, customMatrixPrompt } = req.body;
      const userId = req.user.id;
      const userRole = req.user.role;

      // 커스텀 프롬프트 변경은 master_admin과 agent_admin만 가능
      if (userRole !== 'master_admin' && userRole !== 'agent_admin') {
        return res.status(403).json({
          message: "커스텀 프롬프트 변경은 관리자 권한이 필요합니다."
        });
      }

      // 그룹 채팅 조회 및 권한 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "대화방을 찾을 수 없습니다." });
      }

      // 채팅방 멤버인지 확인
      const isMember = groupChat.members.some((member: any) => member.userId === userId);
      if (!isMember) {
        return res.status(403).json({ message: "채팅방 멤버만 커스텀 프롬프트를 변경할 수 있습니다." });
      }

      // 업데이트할 필드 준비 (빈 문자열을 null로 정규화)
      const normalizePrompt = (value: any) => {
        if (value === undefined) return undefined;
        const trimmed = typeof value === 'string' ? value.trim() : value;
        return trimmed || null;
      };

      const updates: any = {};
      if (customUnifiedPrompt !== undefined) {
        updates.customUnifiedPrompt = normalizePrompt(customUnifiedPrompt);
      }
      if (customScenarioPrompt !== undefined) {
        updates.customScenarioPrompt = normalizePrompt(customScenarioPrompt);
      }
      if (customMatrixPrompt !== undefined) {
        updates.customMatrixPrompt = normalizePrompt(customMatrixPrompt);
      }

      // 커스텀 프롬프트 업데이트
      await storage.updateGroupChat(groupChatId, updates);

      res.json({ 
        success: true, 
        customUnifiedPrompt: updates.customUnifiedPrompt,
        customScenarioPrompt: updates.customScenarioPrompt,
        customMatrixPrompt: updates.customMatrixPrompt,
        message: "커스텀 프롬프트가 업데이트되었습니다." 
      });
    } catch (error) {
      console.error("Error updating group chat custom prompts:", error);
      res.status(500).json({ message: "커스텀 프롬프트 변경에 실패했습니다." });
    }
  });

  // 1:1 채팅 문서 업로드
  app.post('/api/conversations/:conversationId/documents', isAuthenticated, upload.single('file'), async (req: any, res) => {
    try {
      const conversationId = parseInt(req.params.conversationId);
      const userId = req.user.id;

      console.log('1:1 chat document upload request:', {
        conversationId,
        userId,
        hasFile: !!req.file,
        fileDetails: req.file ? {
          originalname: req.file.originalname,
          mimetype: req.file.mimetype,
          size: req.file.size,
          path: req.file.path
        } : null,
        body: req.body
      });

      // 대화 존재 여부 확인
      const conversation = await storage.getConversation(conversationId);
      if (!conversation) {
        return res.status(404).json({ message: "Conversation not found" });
      }

      // 사용자가 대화 소유자인지 확인
      if (String(conversation.userId) !== String(userId) && userId !== 'master_admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      if (!req.file) {
        console.log('No file received in request');
        return res.status(400).json({ message: "No file uploaded" });
      }

      if (!req.file.originalname) {
        console.log('File received but originalname is missing:', req.file);
        return res.status(400).json({ message: "Invalid file - missing filename" });
      }

      const { documentType = '기타', description = '' } = req.body;

      // 파일 내용 추출
      let extractedContent = '';
      const filePath = req.file.path;
      const fileName = req.file.originalname;
      
      try {
        if (req.file.mimetype === 'text/plain') {
          extractedContent = fs.readFileSync(filePath, 'utf8');
        } else if (req.file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
          const result = await mammoth.extractRawText({ path: filePath });
          extractedContent = result.value;
        } else {
          extractedContent = `파일: ${fileName} (${req.file.mimetype})`;
        }
      } catch (error) {
        console.error("Error extracting file content:", error);
        extractedContent = `파일: ${fileName} (내용 추출 실패)`;
      }

      // 해당 에이전트에 문서 생성
      console.log(`Creating document for agent ${conversation.agentId}`);
      const document = await storage.createDocument({
        agentId: conversation.agentId,
        filename: fileName,
        originalName: fileName,
        mimeType: req.file.mimetype,
        size: req.file.size,
        content: extractedContent,
        uploadedBy: userId,
        type: documentType,
        description: description,
        status: '사용 중',
        connectedAgents: JSON.stringify([conversation.agentId]),
        isVisibleToUsers: true
      });

      console.log(`Document created successfully for agent ${conversation.agentId}`);

      // 시스템 메시지 생성
      console.log(`Creating system message for file upload: ${fileName}`);
      const systemMessage = await storage.createMessage({
        conversationId,
        content: `📎 ${fileName} 파일이 업로드되었습니다. (에이전트가 이 문서를 참조할 수 있습니다)`,
        isFromUser: false
      });
      console.log(`System message created successfully:`, systemMessage);

      res.json({
        message: "문서가 성공적으로 업로드되었습니다.",
        document: document,
        systemMessage: systemMessage
      });

    } catch (error) {
      console.error("Error uploading 1:1 chat document:", error);
      
      // 업로드된 파일 삭제
      if (req.file && req.file.path) {
        try {
          fs.unlinkSync(req.file.path);
        } catch (err) {
          console.error("Error deleting uploaded file:", err);
        }
      }
      
      res.status(500).json({ message: "Failed to upload document" });
    }
  });

  // 그룹 채팅 문서 업로드
  app.post('/api/group-chats/:groupChatId/documents', isAuthenticated, upload.single('file'), async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const userId = req.user.id;

      console.log('Group chat document upload request:', {
        groupChatId,
        userId,
        hasFile: !!req.file,
        fileDetails: req.file ? {
          originalname: req.file.originalname,
          mimetype: req.file.mimetype,
          size: req.file.size,
          path: req.file.path
        } : null,
        body: req.body
      });

      // 그룹 채팅 존재 여부 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "Group chat not found" });
      }

      // 사용자가 그룹 채팅 멤버인지 확인
      const members = await storage.getGroupChatMembers(groupChatId);
      const isMember = members.some(member => String(member.userId) === String(userId));
      
      if (!isMember && userId !== 'master_admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      if (!req.file) {
        console.log('No file received in request');
        return res.status(400).json({ message: "No file uploaded" });
      }

      if (!req.file.originalname) {
        console.log('File received but originalname is missing:', req.file);
        return res.status(400).json({ message: "Invalid file - missing filename" });
      }

      const { documentType = '기타', description = '' } = req.body;

      // 파일 내용 추출
      let extractedContent = '';
      const filePath = req.file.path;
      const fileName = req.file.originalname;
      
      try {
        if (req.file.mimetype === 'text/plain') {
          extractedContent = fs.readFileSync(filePath, 'utf8');
        } else if (req.file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
          const result = await mammoth.extractRawText({ path: filePath });
          extractedContent = result.value;
        } else {
          extractedContent = `파일: ${fileName} (${req.file.mimetype})`;
        }
      } catch (error) {
        console.error("Error extracting file content:", error);
        extractedContent = `파일: ${fileName} (내용 추출 실패)`;
      }

      // 그룹 채팅의 모든 에이전트에 문서를 연결
      console.log('Getting group chat agents for groupChatId:', groupChatId);
      const groupAgents = await storage.getGroupChatAgents(groupChatId);
      console.log('Found agents:', groupAgents.length, 'agents:', groupAgents);
      
      if (groupAgents.length === 0) {
        console.log('No agents found in group chat - returning error');
        // 파일 삭제
        try {
          fs.unlinkSync(filePath);
        } catch (err) {
          console.error("Error deleting uploaded file:", err);
        }
        return res.status(400).json({ message: "그룹 채팅에 에이전트가 없습니다." });
      }

      const uploadedDocuments = [];

      // 각 에이전트에 대해 문서 생성
      console.log(`About to create documents for ${groupAgents.length} agents`);
      for (const groupAgent of groupAgents) {
        try {
          console.log(`Creating document for agent ${groupAgent.agentId}`);
          const document = await storage.createDocument({
            agentId: groupAgent.agentId,
            filename: fileName,
            originalName: fileName,
            mimeType: req.file.mimetype,
            size: req.file.size,
            content: extractedContent,
            uploadedBy: userId,
            type: documentType,
            description: description,
            status: '사용 중',
            connectedAgents: JSON.stringify([groupAgent.agentId]),
            isVisibleToUsers: true
          });

          uploadedDocuments.push(document);
          console.log(`Document created successfully for agent ${groupAgent.agentId}`);
        } catch (docError) {
          console.error(`Error creating document for agent ${groupAgent.agentId}:`, docError);
        }
      }

      // 파일 업로드 완료 시스템 메시지 생성
      console.log(`Creating system message for file upload: ${fileName}`);
      try {
        const systemMessage = await storage.createGroupChatMessage({
          groupChatId,
          content: `📎 ${fileName} 파일이 업로드되었습니다. (모든 에이전트가 이 문서를 참조할 수 있습니다)`,
          senderId: null, // 시스템 메시지
          agentId: null,
          replyOrder: undefined
        });
        console.log(`System message created successfully:`, systemMessage);
      } catch (msgError) {
        console.error('Error creating system message:', msgError);
      }

      res.json({
        message: "그룹 채팅에 문서가 성공적으로 업로드되었습니다.",
        documents: uploadedDocuments,
        connectedAgents: groupAgents.length
      });

    } catch (error) {
      console.error("Error uploading group chat document:", error);
      
      // 업로드된 파일 삭제
      if (req.file && req.file.path) {
        try {
          fs.unlinkSync(req.file.path);
        } catch (err) {
          console.error("Error deleting uploaded file:", err);
        }
      }
      
      res.status(500).json({ message: "Failed to upload document" });
    }
  });

  // 이메일로 사용자 확인
  app.post('/api/users/check-email', isAuthenticated, async (req: any, res) => {
    try {
      const { email } = req.body;
      
      // 실제 구현에서는 이메일로 사용자를 찾아야 함
      // 여기서는 간단하게 처리
      const users = await storage.getAllUsers();
      const user = users.find(u => u.email === email || u.username === email);
      
      res.json({ 
        exists: !!user,
        user: user ? { id: user.id, username: user.username, name: user.name } : null
      });
    } catch (error) {
      console.error("Error checking email:", error);
      res.status(500).json({ message: "Failed to check email" });
    }
  });

  // 사용자 프로필 업데이트 (이름, 이메일, 호칭, 연령, 성별, 국가, 종교, 직업, 언어 설정, 연령 단계)
  // Note: This endpoint is duplicated in server/auth.ts and should be consolidated
  app.patch('/api/user/profile', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const { name, email, nickname, age, gender, country, religion, occupation, preferredLanguage, lifeStage } = req.body;
      
      console.log('[PROFILE UPDATE] 받은 데이터:', { userId, lifeStage, age, nickname });
      
      // 🔒 LifeStage 값 검증
      const VALID_LIFE_STAGES = ["EC", "LC", "EA", "AD", "YA1", "YA2", "MA1", "MA2", "FS"];
      if (lifeStage !== undefined && lifeStage !== "" && lifeStage !== null && !VALID_LIFE_STAGES.includes(lifeStage)) {
        return res.status(400).json({ message: "Invalid lifeStage value" });
      }
      
      const updates: any = {};
      if (name !== undefined) updates.name = name;
      if (email !== undefined) updates.email = email;
      if (nickname !== undefined) updates.nickname = nickname;
      if (age !== undefined) updates.age = age;
      if (gender !== undefined) updates.gender = gender;
      if (country !== undefined) updates.country = country;
      if (religion !== undefined) updates.religion = religion;
      if (occupation !== undefined) updates.occupation = occupation;
      if (preferredLanguage !== undefined) updates.preferredLanguage = preferredLanguage;
      if (lifeStage !== undefined) updates.lifeStage = lifeStage;
      
      console.log('[PROFILE UPDATE] updates 객체:', updates);
      
      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ message: "No fields to update" });
      }
      
      const updatedUser = await storage.updateUser(userId, updates);
      
      if (!updatedUser) {
        return res.status(404).json({ message: "User not found" });
      }
      
      res.json({ 
        message: "Profile updated successfully",
        user: updatedUser
      });
    } catch (error) {
      console.error("Error updating user profile:", error);
      res.status(500).json({ message: "Failed to update profile" });
    }
  });

  // 비밀번호 변경
  app.patch('/api/user/password', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const { currentPassword, newPassword } = req.body;
      
      if (!currentPassword || !newPassword) {
        return res.status(400).json({ message: "Current password and new password are required" });
      }
      
      // 현재 비밀번호 확인
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // 비밀번호 변경 로직 (실제 구현에서는 bcrypt 등을 사용해야 함)
      const bcrypt = await import('bcrypt');
      const isValidPassword = await bcrypt.compare(currentPassword, user.password);
      
      if (!isValidPassword) {
        return res.status(401).json({ message: "Current password is incorrect" });
      }
      
      // 새 비밀번호 해시화
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await storage.updateUser(userId, { password: hashedPassword });
      
      res.json({ message: "Password changed successfully" });
    } catch (error) {
      console.error("Error changing password:", error);
      res.status(500).json({ message: "Failed to change password" });
    }
  });

  // ============================================================================
  // Unified Chat System API Routes
  // ============================================================================

  // 통합 채팅방 목록 조회 (사용자가 참가한 모든 채팅방)
  app.get('/api/unified-chats', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const chats = await storage.getUserUnifiedChats(userId);
      res.json(chats);
    } catch (error) {
      console.error("Error fetching unified chats:", error);
      res.status(500).json({ message: "Failed to fetch chats" });
    }
  });

  // 새 통합 채팅방 생성
  app.post('/api/unified-chats', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      
      // Zod 스키마로 요청 데이터 검증
      const chatSchema = insertUnifiedChatSchema.extend({
        agentIds: z.array(z.union([z.string(), z.number()])).optional().default([]),
        userIds: z.array(z.string()).optional().default([])
      }).pick({
        title: true,
        type: true
      }).extend({
        chatType: z.string().min(1),
        agentIds: z.array(z.union([z.string(), z.number()])).optional().default([]),
        userIds: z.array(z.string()).optional().default([])
      });

      const validationResult = chatSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid request data",
          errors: validationResult.error.format()
        });
      }

      const { title, chatType, agentIds = [], userIds = [] } = validationResult.data;

      // 에이전트 ID 타입 정규화 및 검증
      const normalizedAgentIds: number[] = [];
      for (const agentId of agentIds) {
        const numericId = typeof agentId === 'string' ? parseInt(agentId, 10) : agentId;
        if (isNaN(numericId) || numericId <= 0) {
          return res.status(400).json({ 
            message: `Invalid agent ID: ${agentId}` 
          });
        }
        normalizedAgentIds.push(numericId);
      }

      // 에이전트 존재 여부 확인
      for (const agentId of normalizedAgentIds) {
        const agent = await storage.getAgent(agentId);
        if (!agent || !agent.isActive) {
          return res.status(404).json({ 
            message: `Agent with ID ${agentId} not found or inactive` 
          });
        }
      }

      // 초대할 사용자 존재 여부 확인
      for (const inviteUserId of userIds) {
        if (inviteUserId !== userId) {
          const user = await storage.getUser(inviteUserId);
          if (!user) {
            return res.status(404).json({ 
              message: `User with ID ${inviteUserId} not found` 
            });
          }
        }
      }

      // 채팅방 생성
      const newChat = await storage.createUnifiedChat({
        title,
        type: chatType as "one_on_one" | "group" | "multi_agent",
        createdBy: userId,
        isResponseBlocked: false,
        currentRespondingAgent: undefined,
        responseStartedAt: undefined,
      });

      // 생성자를 참가자로 추가
      await storage.addChatParticipant({
        chatId: newChat.id,
        participantType: "user",
        userId: userId,
        agentId: undefined,
        isActive: true,
        lastReadAt: new Date(),
      });

      // 초기 에이전트들 추가 (정규화된 ID 사용)
      for (const agentId of normalizedAgentIds) {
        await storage.addChatParticipant({
          chatId: newChat.id,
          participantType: "agent",
          userId: undefined,
          agentId: agentId,
          isActive: true,
          lastReadAt: undefined,
        });
      }

      // 초기 사용자들 추가
      if (userIds && userIds.length > 0) {
        for (const inviteUserId of userIds) {
          if (inviteUserId !== userId) {
            await storage.addChatParticipant({
              chatId: newChat.id,
              participantType: "user",
              userId: inviteUserId,
              agentId: undefined,
              isActive: true,
              lastReadAt: new Date(),
            });
          }
        }
      }

      res.json(newChat);
    } catch (error) {
      console.error("Error creating unified chat:", error);
      res.status(500).json({ message: "Failed to create chat" });
    }
  });

  // 특정 통합 채팅방 정보 조회
  app.get('/api/unified-chats/:id', isAuthenticated, async (req: any, res) => {
    try {
      const chatId = parseInt(req.params.id);
      const userId = req.user.id;

      const chat = await storage.getUnifiedChat(chatId);
      if (!chat) {
        return res.status(404).json({ message: "Chat not found" });
      }

      // 사용자 권한 확인
      const participants = await storage.getChatParticipants(chatId);
      const userParticipant = participants.find(p => p.participantType === "user" && p.userId === userId && p.isActive);
      
      if (!userParticipant && userId !== 'master_admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      res.json({ chat, participants });
    } catch (error) {
      console.error("Error fetching unified chat:", error);
      res.status(500).json({ message: "Failed to fetch chat" });
    }
  });

  // 통합 채팅방 정보 수정
  app.put('/api/unified-chats/:id', isAuthenticated, async (req: any, res) => {
    try {
      const chatId = parseInt(req.params.id);
      if (isNaN(chatId) || chatId <= 0) {
        return res.status(400).json({ message: "Invalid chat ID" });
      }

      const userId = req.user.id;

      // Zod 스키마로 요청 데이터 검증 (허용되는 필드만)
      const updateChatSchema = z.object({
        title: z.string().min(1).max(100).optional(),
        isResponseBlocked: z.boolean().optional(),
        currentRespondingAgent: z.number().nullable().optional()
      }).strict(); // 정의되지 않은 필드는 거부

      const validationResult = updateChatSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid request data",
          errors: validationResult.error.format()
        });
      }

      const updates = validationResult.data;

      const chat = await storage.getUnifiedChat(chatId);
      if (!chat) {
        return res.status(404).json({ message: "Chat not found" });
      }

      // 강화된 권한 확인 (소유자 또는 마스터 관리자만 수정 가능)
      const user = await storage.getUser(userId);
      const isMasterAdmin = user?.role === 'master_admin';
      
      if (chat.createdBy !== userId && !isMasterAdmin) {
        return res.status(403).json({ message: "Only chat creator or master admin can modify this chat" });
      }

      // currentRespondingAgent이 설정되는 경우 해당 에이전트가 채팅방에 참여 중인지 확인
      if (updates.currentRespondingAgent !== undefined && updates.currentRespondingAgent !== null) {
        const participants = await storage.getChatParticipants(chatId);
        const agentParticipant = participants.find(p => 
          p.participantType === "agent" && 
          p.agentId === updates.currentRespondingAgent && 
          p.isActive
        );
        
        if (!agentParticipant) {
          return res.status(400).json({ message: "Agent not found in this chat" });
        }
      }

      const updatedChat = await storage.updateUnifiedChat(chatId, updates);
      res.json(updatedChat);
    } catch (error) {
      console.error("Error updating unified chat:", error);
      res.status(500).json({ message: "Failed to update chat" });
    }
  });

  // 통합 채팅방 삭제
  app.delete('/api/unified-chats/:id', isAuthenticated, async (req: any, res) => {
    try {
      const chatId = parseInt(req.params.id);
      const userId = req.user.id;

      const chat = await storage.getUnifiedChat(chatId);
      if (!chat) {
        return res.status(404).json({ message: "Chat not found" });
      }

      // 권한 확인 (소유자만 삭제 가능)
      if (chat.createdBy !== userId && userId !== 'master_admin') {
        return res.status(403).json({ message: "Only chat creator can delete this chat" });
      }

      await storage.deleteUnifiedChat(chatId);
      res.json({ message: "Chat deleted successfully" });
    } catch (error) {
      console.error("Error deleting unified chat:", error);
      res.status(500).json({ message: "Failed to delete chat" });
    }
  });

  // 채팅방 참가자 목록 조회
  app.get('/api/unified-chats/:id/participants', isAuthenticated, async (req: any, res) => {
    try {
      const chatId = parseInt(req.params.id);
      const userId = req.user.id;

      // 사용자 권한 확인
      const participants = await storage.getChatParticipants(chatId);
      const userParticipant = participants.find(p => p.participantType === "user" && p.userId === userId && p.isActive);
      
      if (!userParticipant && userId !== 'master_admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      res.json(participants);
    } catch (error) {
      console.error("Error fetching chat participants:", error);
      res.status(500).json({ message: "Failed to fetch participants" });
    }
  });

  // 채팅방에 참가자 추가
  app.post('/api/unified-chats/:id/participants', isAuthenticated, async (req: any, res) => {
    try {
      const chatId = parseInt(req.params.id);
      if (isNaN(chatId) || chatId <= 0) {
        return res.status(400).json({ message: "Invalid chat ID" });
      }

      const userId = req.user.id;

      // Zod 스키마로 요청 데이터 검증
      const addParticipantSchema = z.object({
        participantType: z.enum(["user", "agent"]),
        participantId: z.union([z.string().min(1), z.number().positive()])
      });

      const validationResult = addParticipantSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid request data",
          errors: validationResult.error.format()
        });
      }

      const { participantType, participantId } = validationResult.data;

      const chat = await storage.getUnifiedChat(chatId);
      if (!chat) {
        return res.status(404).json({ message: "Chat not found" });
      }

      // 권한 확인 (참가자라면 추가 가능)
      const participants = await storage.getChatParticipants(chatId);
      const userParticipant = participants.find(p => p.participantType === "user" && p.userId === userId && p.isActive);
      
      if (!userParticipant && userId !== 'master_admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      // 참가자 타입별 검증 및 처리
      let normalizedUserId: string | undefined;
      let normalizedAgentId: number | undefined;

      if (participantType === "user") {
        normalizedUserId = typeof participantId === 'string' ? participantId : String(participantId);
        
        // 사용자 존재 여부 확인
        const user = await storage.getUser(normalizedUserId);
        if (!user) {
          return res.status(404).json({ message: "User not found" });
        }
        
        // 이미 참가 중인지 확인
        const existingParticipant = participants.find(p => 
          p.participantType === "user" && p.userId === normalizedUserId && p.isActive
        );
        if (existingParticipant) {
          return res.status(409).json({ message: "User is already a participant" });
        }
      } else {
        normalizedAgentId = typeof participantId === 'string' ? parseInt(participantId, 10) : participantId;
        if (isNaN(normalizedAgentId) || normalizedAgentId <= 0) {
          return res.status(400).json({ message: "Invalid agent ID" });
        }
        
        // 에이전트 존재 여부 확인
        const agent = await storage.getAgent(normalizedAgentId);
        if (!agent || !agent.isActive) {
          return res.status(404).json({ message: "Agent not found or inactive" });
        }
        
        // 이미 참가 중인지 확인
        const existingParticipant = participants.find(p => 
          p.participantType === "agent" && p.agentId === normalizedAgentId && p.isActive
        );
        if (existingParticipant) {
          return res.status(409).json({ message: "Agent is already a participant" });
        }
      }

      // 참가자 추가
      const newParticipant = await storage.addChatParticipant({
        chatId,
        participantType,
        userId: normalizedUserId,
        agentId: normalizedAgentId,
        isActive: true,
        lastReadAt: participantType === "user" ? new Date() : undefined,
      });

      // 마지막 메시지 시간 업데이트
      await storage.updateUnifiedChat(chatId, {
        lastMessageAt: new Date(),
      });

      res.json(newParticipant);
    } catch (error) {
      console.error("Error adding participant:", error);
      res.status(500).json({ message: "Failed to add participant" });
    }
  });

  // 채팅방에서 참가자 제거
  app.delete('/api/unified-chats/:id/participants/:participantId', isAuthenticated, async (req: any, res) => {
    try {
      const chatId = parseInt(req.params.id);
      if (isNaN(chatId) || chatId <= 0) {
        return res.status(400).json({ message: "Invalid chat ID" });
      }

      const participantId = req.params.participantId;
      const userId = req.user.id;

      // Zod 스키마로 요청 데이터 검증 (필수 participantType)
      const removeParticipantSchema = z.object({
        participantType: z.enum(["user", "agent"])
      });

      const validationResult = removeParticipantSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid request data - participantType is required",
          errors: validationResult.error.format()
        });
      }

      const { participantType } = validationResult.data;

      const chat = await storage.getUnifiedChat(chatId);
      if (!chat) {
        return res.status(404).json({ message: "Chat not found" });
      }

      // 권한 확인
      const participants = await storage.getChatParticipants(chatId);
      const userParticipant = participants.find(p => p.participantType === "user" && p.userId === userId && p.isActive);
      
      if (!userParticipant && userId !== 'master_admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      // 참가자 ID 타입 정규화 및 검증
      let normalizedParticipantId: string | number;
      
      if (participantType === "user") {
        normalizedParticipantId = participantId; // 문자열 그대로 사용
        
        // 사용자 존재 여부 확인
        const user = await storage.getUser(participantId);
        if (!user) {
          return res.status(404).json({ message: "User not found" });
        }
      } else {
        // agent인 경우 숫자로 변환
        const agentId = parseInt(participantId, 10);
        if (isNaN(agentId) || agentId <= 0) {
          return res.status(400).json({ message: "Invalid agent ID" });
        }
        normalizedParticipantId = agentId;
        
        // 에이전트 존재 여부 확인
        const agent = await storage.getAgent(agentId);
        if (!agent || !agent.isActive) {
          return res.status(404).json({ message: "Agent not found or inactive" });
        }
      }

      // 참가자가 실제로 채팅방에 있는지 확인
      const targetParticipant = participants.find(p => {
        if (participantType === "user") {
          return p.participantType === "user" && p.userId === normalizedParticipantId && p.isActive;
        } else {
          return p.participantType === "agent" && p.agentId === normalizedParticipantId && p.isActive;
        }
      });
      
      if (!targetParticipant) {
        return res.status(404).json({ message: "Participant not found in this chat" });
      }

      // 강화된 권한 확인
      const isSelfRemoval = participantType === "user" && participantId === userId;
      const user = await storage.getUser(userId);
      const isMasterAdmin = user?.role === 'master_admin';
      
      if (!isSelfRemoval && chat.createdBy !== userId && !isMasterAdmin) {
        return res.status(403).json({ message: "Only chat creator or master admin can remove other participants" });
      }

      await storage.removeChatParticipant(chatId, participantType, normalizedParticipantId);

      // 마지막 메시지 시간 업데이트
      await storage.updateUnifiedChat(chatId, {
        lastMessageAt: new Date(),
      });

      res.json({ message: "Participant removed successfully" });
    } catch (error) {
      console.error("Error removing participant:", error);
      res.status(500).json({ message: "Failed to remove participant" });
    }
  });

  // 채팅방 메시지 목록 조회
  app.get('/api/unified-chats/:id/messages', isAuthenticated, async (req: any, res) => {
    try {
      const chatId = parseInt(req.params.id);
      const userId = req.user.id;

      // 사용자 권한 확인
      const participants = await storage.getChatParticipants(chatId);
      const userParticipant = participants.find(p => p.participantType === "user" && p.userId === userId && p.isActive);
      
      if (!userParticipant && userId !== 'master_admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      const messages = await storage.getChatMessages(chatId);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching chat messages:", error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  // 채팅방에 메시지 전송
  app.post('/api/unified-chats/:id/messages', isAuthenticated, async (req: any, res) => {
    try {
      const chatId = parseInt(req.params.id);
      if (isNaN(chatId) || chatId <= 0) {
        return res.status(400).json({ message: "Invalid chat ID" });
      }

      const userId = req.user.id;

      // Zod 스키마로 요청 데이터 검증
      const messageSchema = z.object({
        content: z.string().min(1, "메시지 내용을 입력해주세요"),
        targetAgentIds: z.array(z.number()).optional().default([])
      });

      const validationResult = messageSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid request data",
          errors: validationResult.error.format()
        });
      }

      const { content, targetAgentIds = [] } = validationResult.data;

      const chat = await storage.getUnifiedChat(chatId);
      if (!chat) {
        return res.status(404).json({ message: "Chat not found" });
      }

      // 응답 차단 상태 확인
      const responseStatus = await storage.getChatResponseStatus(chatId);
      if (responseStatus.isResponseBlocked) {
        return res.status(423).json({ 
          message: "Cannot send messages while agent is responding",
          isBlocked: true,
          respondingAgent: responseStatus.currentRespondingAgent
        });
      }

      // 사용자 권한 확인
      const participants = await storage.getChatParticipants(chatId);
      const userParticipant = participants.find(p => p.participantType === "user" && p.userId === userId && p.isActive);
      
      if (!userParticipant && userId !== 'master_admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      // 메시지 생성
      const newMessage = await storage.createChatMessage({
        chatId,
        content,
        senderType: "user",
        senderId: userId,
        agentId: undefined,
        targetAgentIds: targetAgentIds || [],
      });

      res.json(newMessage);
    } catch (error) {
      console.error("Error sending message:", error);
      res.status(500).json({ message: "Failed to send message" });
    }
  });

  // 채팅방 읽음 처리
  app.put('/api/unified-chats/:id/read', isAuthenticated, async (req: any, res) => {
    try {
      const chatId = parseInt(req.params.id);
      const userId = req.user.id;

      await storage.markChatAsRead(chatId, userId);
      res.json({ message: "Chat marked as read" });
    } catch (error) {
      console.error("Error marking chat as read:", error);
      res.status(500).json({ message: "Failed to mark chat as read" });
    }
  });

  // 채팅방 응답 상태 설정
  app.post('/api/unified-chats/:id/response-status', isAuthenticated, async (req: any, res) => {
    try {
      const chatId = parseInt(req.params.id);
      if (isNaN(chatId) || chatId <= 0) {
        return res.status(400).json({ message: "Invalid chat ID" });
      }

      const userId = req.user.id;

      // Zod 스키마로 요청 데이터 검증
      const responseStatusSchema = z.object({
        isBlocked: z.boolean(),
        respondingAgentId: z.number().nullable().optional()
      });

      const validationResult = responseStatusSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid request data",
          errors: validationResult.error.format()
        });
      }

      const { isBlocked, respondingAgentId } = validationResult.data;

      const chat = await storage.getUnifiedChat(chatId);
      if (!chat) {
        return res.status(404).json({ message: "Chat not found" });
      }

      // 강화된 권한 확인 - 소유자 또는 마스터 관리자만 응답 상태 변경 가능
      const user = await storage.getUser(userId);
      const isMasterAdmin = user?.role === 'master_admin';
      
      if (chat.createdBy !== userId && !isMasterAdmin) {
        return res.status(403).json({ message: "Only chat creator or master admin can change response status" });
      }

      // respondingAgentId가 설정되는 경우 해당 에이전트가 채팅방에 참여 중인지 확인
      if (respondingAgentId) {
        const participants = await storage.getChatParticipants(chatId);
        const agentParticipant = participants.find(p => 
          p.participantType === "agent" && 
          p.agentId === respondingAgentId && 
          p.isActive
        );
        
        if (!agentParticipant) {
          return res.status(400).json({ message: "Agent not found in this chat" });
        }
      }

      await storage.setChatResponseStatus(chatId, isBlocked, respondingAgentId ?? undefined);
      res.json({ message: "Response status updated" });
    } catch (error) {
      console.error("Error updating response status:", error);
      res.status(500).json({ message: "Failed to update response status" });
    }
  });

  // 채팅방 응답 상태 조회
  app.get('/api/unified-chats/:id/response-status', isAuthenticated, async (req: any, res) => {
    try {
      const chatId = parseInt(req.params.id);
      const status = await storage.getChatResponseStatus(chatId);
      res.json(status);
    } catch (error) {
      console.error("Error fetching response status:", error);
      res.status(500).json({ message: "Failed to fetch response status" });
    }
  });

  // 캐릭터 추천 API 엔드포인트
  app.post('/api/suggest-characters', isAuthenticated, async (req: any, res) => {
    try {
      const { topic } = req.body;
      const userId = req.user.id;
      const userRole = req.user.role;

      // 캐릭터 추천 기능은 master_admin과 agent_admin만 사용 가능
      if (userRole !== 'master_admin' && userRole !== 'agent_admin') {
        return res.status(403).json({
          message: "캐릭터 추천 기능은 관리자 권한이 필요합니다."
        });
      }

      console.log(`[Character Suggestion] 사용자 ${userId}가 주제 "${topic}"에 대한 캐릭터 추천 요청`);

      if (!topic || typeof topic !== 'string' || topic.trim().length === 0) {
        return res.status(400).json({ 
          message: "주제가 필요합니다." 
        });
      }

      // 사용자 언어 감지 (기본값: 영어)
      const userLanguage = req.query.lang || 'en';

      // 새로운 검색이므로 추천 이력 초기화
      clearRecommendationHistory(userId);
      console.log(`[Character Suggestion] 새로운 검색 - 추천 이력 초기화`);

      // 추천 이력 가져오기 (중복 방지용 - ID와 정규화된 이름)
      const excludeHistory = getRecommendationHistory(userId);
      console.log(`[Character Suggestion] 기존 추천 이력: ${excludeHistory.ids.length}개 ID, ${excludeHistory.normalizedNames.length}개 이름`);

      // OpenAI API를 통한 캐릭터 추천 (이력 제외)
      const characters = await suggestCharacters(topic.trim(), userLanguage, excludeHistory);

      console.log(`[Character Suggestion] 추천 완료: ${characters.length}개 캐릭터`);
      console.log(`[DEBUG] 반환되는 캐릭터들:`, JSON.stringify(characters, null, 2));

      // 추천된 캐릭터들을 데이터베이스에 저장 (100개 제한, FIFO)
      try {
        await storage.saveRecommendedCharacters(userId, topic.trim(), characters);
        console.log(`[Character Suggestion] 데이터베이스 저장 완료: ${characters.length}개 캐릭터`);
      } catch (error) {
        console.error(`[Character Suggestion] 데이터베이스 저장 실패:`, error);
        // 저장 실패해도 추천 결과는 반환
      }

      // 추천 이력 저장 (메모리 기반 - ID와 이름 모두 저장)
      const charactersWithIdAndName = characters.map(char => ({
        id: char.id!,
        name: char.name
      }));
      if (charactersWithIdAndName.length > 0) {
        saveRecommendationHistory(userId, charactersWithIdAndName);
      }

      res.json({
        topic: topic.trim(),
        characters: characters,
        message: "캐릭터 추천이 완료되었습니다."
      });

    } catch (error) {
      console.error("[Character Suggestion] API 오류:", error);
      res.status(500).json({ 
        message: "캐릭터 추천 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // 추가 추천 API 엔드포인트 (같은 주제로 6명 더 추천)
  app.get('/api/suggest-characters/more', isAuthenticated, async (req: any, res) => {
    try {
      const { topic } = req.query;
      const userId = req.user.id;
      const userRole = req.user.role;

      // 캐릭터 추천 기능은 master_admin과 agent_admin만 사용 가능
      if (userRole !== 'master_admin' && userRole !== 'agent_admin') {
        return res.status(403).json({
          message: "캐릭터 추천 기능은 관리자 권한이 필요합니다."
        });
      }

      console.log(`[Character Suggestion More] 사용자 ${userId}가 "${topic}" 주제로 추가 추천 요청`);

      if (!topic || typeof topic !== 'string' || topic.trim().length === 0) {
        return res.status(400).json({ 
          message: "주제를 입력해주세요." 
        });
      }

      if (topic.trim().length > 100) {
        return res.status(400).json({ 
          message: "주제는 100자 이하로 입력해주세요." 
        });
      }

      // 사용자 언어 감지 (기본값: 영어)
      const userLanguage = req.query.lang || 'en';

      // 추천 이력 가져오기 (중복 방지용 - ID와 정규화된 이름)
      const excludeHistory = getRecommendationHistory(userId);
      console.log(`[Character Suggestion More] 기존 추천 이력: ${excludeHistory.ids.length}개 ID, ${excludeHistory.normalizedNames.length}개 이름`);

      // OpenAI API를 통한 캐릭터 추천 (이력 제외)
      const characters = await suggestCharacters(topic.trim(), userLanguage, excludeHistory);

      console.log(`[Character Suggestion More] 추가 추천 완료: ${characters.length}개 캐릭터`);

      // 추천된 캐릭터들을 데이터베이스에 저장 (100개 제한, FIFO)
      try {
        await storage.saveRecommendedCharacters(userId, topic.trim(), characters);
        console.log(`[Character Suggestion More] 데이터베이스 저장 완료: ${characters.length}개 캐릭터`);
      } catch (error) {
        console.error(`[Character Suggestion More] 데이터베이스 저장 실패:`, error);
        // 저장 실패해도 추천 결과는 반환
      }

      // 추천 이력 저장 (메모리 기반 - ID와 이름 모두 저장)
      const charactersWithIdAndName = characters.map(char => ({
        id: char.id!,
        name: char.name
      }));
      if (charactersWithIdAndName.length > 0) {
        saveRecommendationHistory(userId, charactersWithIdAndName);
      }

      res.json({
        topic: topic.trim(),
        characters: characters,
        message: "추가 캐릭터 추천이 완료되었습니다."
      });

    } catch (error) {
      console.error("[Character Suggestion More] API 오류:", error);
      res.status(500).json({ 
        message: "추가 캐릭터 추천 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // 같은 카테고리 추천 API 엔드포인트 (특정 캐릭터와 같은 카테고리의 다른 캐릭터 6명 추천)
  app.post('/api/suggest-characters/same-category', isAuthenticated, async (req: any, res) => {
    try {
      const { characterId, topic } = req.body;
      const userId = req.user.id;
      const userRole = req.user.role;

      // 캐릭터 추천 기능은 master_admin과 agent_admin만 사용 가능
      if (userRole !== 'master_admin' && userRole !== 'agent_admin') {
        return res.status(403).json({
          message: "캐릭터 추천 기능은 관리자 권한이 필요합니다."
        });
      }

      console.log(`[Character Suggestion Same Category] 사용자 ${userId}가 캐릭터 "${characterId}" 기반 같은 카테고리 추천 요청`);

      if (!characterId || typeof characterId !== 'string') {
        return res.status(400).json({ 
          message: "캐릭터 ID가 필요합니다." 
        });
      }

      // 사용자 언어 감지 (기본값: 영어)
      const userLanguage = req.query.lang || req.body.lang || 'en';

      // 데이터베이스에서 캐릭터 찾기
      const allRecommendedCharacters = await storage.getUserRecommendedCharacters(userId);
      const baseCharacterRow = allRecommendedCharacters.find(char => String(char.id) === String(characterId));

      if (!baseCharacterRow) {
        return res.status(404).json({ 
          message: "해당 캐릭터를 찾을 수 없습니다." 
        });
      }

      // characterData JSON 파싱
      const baseCharacter = typeof baseCharacterRow.characterData === 'string' 
        ? JSON.parse(baseCharacterRow.characterData) 
        : baseCharacterRow.characterData;

      const category = (baseCharacter as any).category || '기타';
      console.log(`[Character Suggestion Same Category] 카테고리: ${category}, 기본 캐릭터: ${(baseCharacter as any).name}`);

      // 추천 이력 가져오기 (중복 방지용)
      const excludeHistory = getRecommendationHistory(userId);
      console.log(`[Character Suggestion Same Category] 기존 추천 이력: ${excludeHistory.ids.length}개 ID, ${excludeHistory.normalizedNames.length}개 이름`);

      // 같은 카테고리 캐릭터 추천을 위한 프롬프트 생성
      const categoryPrompt = topic 
        ? `"${topic}" 주제와 관련된 ${category} 카테고리의 인물` 
        : `${category} 카테고리의 인물`;

      // OpenAI API를 통한 캐릭터 추천 (이력 제외)
      const characters = await suggestCharacters(categoryPrompt, userLanguage, excludeHistory);

      console.log(`[Character Suggestion Same Category] 같은 카테고리 추천 완료: ${characters.length}개 캐릭터`);

      // 추천된 캐릭터들을 데이터베이스에 저장
      try {
        const topicForSave = topic || `${category} 카테고리`;
        await storage.saveRecommendedCharacters(userId, topicForSave, characters);
        console.log(`[Character Suggestion Same Category] 데이터베이스 저장 완료: ${characters.length}개 캐릭터`);
      } catch (error) {
        console.error(`[Character Suggestion Same Category] 데이터베이스 저장 실패:`, error);
        // 저장 실패해도 추천 결과는 반환
      }

      // 추천 이력 저장 (메모리 기반)
      const charactersWithIdAndName = characters.map(char => ({
        id: char.id!,
        name: char.name
      }));
      if (charactersWithIdAndName.length > 0) {
        saveRecommendationHistory(userId, charactersWithIdAndName);
      }

      res.json({
        baseCharacter: {
          id: baseCharacter.id,
          name: baseCharacter.name,
          category: category
        },
        characters: characters,
        message: `${category} 카테고리의 캐릭터 추천이 완료되었습니다.`
      });

    } catch (error) {
      console.error("[Character Suggestion Same Category] API 오류:", error);
      res.status(500).json({ 
        message: "같은 카테고리 캐릭터 추천 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // 저장된 추천 캐릭터 목록 조회 API 엔드포인트
  app.get('/api/recommended-characters', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;

      console.log(`[Recommended Characters] 사용자 ${userId}의 저장된 추천 캐릭터 조회 요청`);

      const recommendedCharacters = await storage.getUserRecommendedCharacters(userId);

      console.log(`[Recommended Characters] 조회 완료: ${recommendedCharacters.length}개 캐릭터`);

      res.json({
        success: true,
        characters: recommendedCharacters,
        count: recommendedCharacters.length,
        message: "저장된 추천 캐릭터를 조회했습니다."
      });

    } catch (error) {
      console.error("[Recommended Characters] API 오류:", error);
      res.status(500).json({ 
        message: "저장된 추천 캐릭터 조회 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // 추천 캐릭터 삭제 API 엔드포인트
  app.delete('/api/recommended-characters/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const characterId = parseInt(req.params.id);

      if (isNaN(characterId)) {
        return res.status(400).json({ 
          message: "유효하지 않은 캐릭터 ID입니다." 
        });
      }

      console.log(`[Recommended Character Delete] 사용자 ${userId}가 추천 캐릭터 ${characterId} 삭제 요청`);

      const result = await storage.deleteRecommendedCharacter(characterId, userId);

      console.log(`[Recommended Character Delete] 삭제 완료: ${result.removedFromChats}개 채팅방에서 제거됨`);

      res.json({
        success: true,
        removedFromChats: result.removedFromChats,
        agentName: result.agentName,
        message: result.agentName 
          ? `${result.agentName}이(가) ${result.removedFromChats}개 채팅방에서 제거되었습니다.`
          : "추천 캐릭터가 삭제되었습니다."
      });

    } catch (error) {
      console.error("[Recommended Character Delete] API 오류:", error);
      res.status(500).json({ 
        message: "추천 캐릭터 삭제 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // 역할에서 본질 추출
  app.post('/api/generate-role-essence', isAuthenticated, async (req: any, res) => {
    const { roleInput } = req.body;

    if (!roleInput || typeof roleInput !== 'string') {
      return res.status(400).json({ message: '역할 입력이 필요합니다.' });
    }

    try {
      const essence = await extractRoleEssence(roleInput);
      res.json({ essence });
    } catch (error: any) {
      console.error('[Generate Role Essence] Error:', error);
      res.status(500).json({ 
        message: error.message || '본질 추출 중 오류가 발생했습니다.' 
      });
    }
  });

  // V 버튼: 태그 기반 3단 레이어 추천 (동일 세계관 → 유사 장르 → 현실 세계)
  app.post('/api/suggest-character-variations', isAuthenticated, async (req: any, res) => {
    try {
      const { baseCharacter, excludeNames = [] } = req.body;
      const userId = req.user.id;

      console.log(`[V Button] 사용자 ${userId}가 "${baseCharacter?.name}" 기반 3단 레이어 추천 요청 (태그: ${baseCharacter?.tags?.join(', ') || 'None'})`);

      if (!baseCharacter || typeof baseCharacter !== 'object') {
        return res.status(400).json({ 
          message: "기본 캐릭터 정보가 필요합니다." 
        });
      }

      // 필수 필드 검증 (최소 필수 필드만 체크, 빈 문자열 허용)
      const requiredFields = ['name', 'category', 'icon', 'color'];
      for (const field of requiredFields) {
        if (baseCharacter[field] === undefined || baseCharacter[field] === null) {
          return res.status(400).json({ 
            message: `캐릭터의 ${field} 정보가 누락되었습니다.` 
          });
        }
      }

      // 사용자 언어 감지 (기본값: 영어)
      const userLanguage = req.query.lang || 'en';

      // excludeNames를 normalizedNames 형식으로 변환
      const excludeHistory = {
        ids: [],
        normalizedNames: Array.isArray(excludeNames) ? excludeNames : []
      };

      console.log(`[V Button] 제외 대상: ${excludeHistory.normalizedNames.length}명`);

      // OpenAI API를 통한 태그 기반 3단 레이어 추천 (중복 제외)
      const variations = await suggestCharacterVariations(baseCharacter, userLanguage, excludeHistory);

      console.log(`[V Button] 3단 레이어 추천 완료: ${variations.length}개 캐릭터 (동일 세계관 → 유사 장르 → 현실 세계)`);

      res.json({
        baseCharacter: baseCharacter,
        variations: variations,
        message: `${baseCharacter.name}와 관련된 ${variations.length}명을 추천했습니다.`
      });

    } catch (error) {
      console.error("[V Button] API 오류:", error);
      res.status(500).json({ 
        message: "태그 기반 캐릭터 추천 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // ==================== 새로운 스마트 AI 서비스 API ====================

  // 텍스트 요약 API
  app.post('/api/ai/summarize', isAuthenticated, async (req: any, res) => {
    try {
      const { text } = req.body;
      
      if (!text || typeof text !== 'string') {
        return res.status(400).json({ message: "텍스트가 필요합니다." });
      }

      const summary = await summarizeText(text);
      
      res.json({
        success: true,
        summary,
        originalLength: text.length,
        summaryLength: summary.length
      });
    } catch (error) {
      console.error("텍스트 요약 오류:", error);
      res.status(500).json({ 
        message: "텍스트 요약 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // 감정 분석 API
  app.post('/api/ai/sentiment', isAuthenticated, async (req: any, res) => {
    try {
      const { text } = req.body;
      
      if (!text || typeof text !== 'string') {
        return res.status(400).json({ message: "텍스트가 필요합니다." });
      }

      const sentiment = await analyzeSentiment(text);
      
      res.json({
        success: true,
        sentiment
      });
    } catch (error) {
      console.error("감정 분석 오류:", error);
      res.status(500).json({ 
        message: "감정 분석 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // 키워드 추출 API
  app.post('/api/ai/keywords', isAuthenticated, async (req: any, res) => {
    try {
      const { text } = req.body;
      
      if (!text || typeof text !== 'string') {
        return res.status(400).json({ message: "텍스트가 필요합니다." });
      }

      const keywords = await extractKeywords(text);
      
      res.json({
        success: true,
        keywords
      });
    } catch (error) {
      console.error("키워드 추출 오류:", error);
      res.status(500).json({ 
        message: "키워드 추출 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // 스마트 문서 분석 API (종합 분석)
  app.post('/api/ai/analyze-document', isAuthenticated, async (req: any, res) => {
    try {
      const { text } = req.body;
      
      if (!text || typeof text !== 'string') {
        return res.status(400).json({ message: "텍스트가 필요합니다." });
      }

      const analysis = await analyzeDocumentSmart(text);
      
      res.json({
        success: true,
        analysis
      });
    } catch (error) {
      console.error("스마트 문서 분석 오류:", error);
      res.status(500).json({ 
        message: "문서 분석 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // 이미지 분석 API
  app.post('/api/ai/analyze-image', isAuthenticated, async (req: any, res) => {
    try {
      const { image } = req.body; // base64 encoded image
      
      if (!image || typeof image !== 'string') {
        return res.status(400).json({ message: "base64 인코딩된 이미지가 필요합니다." });
      }

      const analysis = await analyzeImage(image);
      
      res.json({
        success: true,
        analysis
      });
    } catch (error) {
      console.error("이미지 분석 오류:", error);
      res.status(500).json({ 
        message: "이미지 분석 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // 이미지 생성 API
  app.post('/api/ai/generate-image', isAuthenticated, async (req: any, res) => {
    try {
      const { prompt } = req.body;
      
      if (!prompt || typeof prompt !== 'string') {
        return res.status(400).json({ message: "이미지 생성 프롬프트가 필요합니다." });
      }

      const result = await generateImage(prompt);
      
      res.json({
        success: true,
        imageUrl: result.url,
        prompt
      });
    } catch (error) {
      console.error("이미지 생성 오류:", error);
      res.status(500).json({ 
        message: "이미지 생성 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // ========================================
  // 🎭 캐릭터 아바타 API (멀티모달 감정 표현 아바타)
  // ========================================
  
  // 스프라이트 시트 생성 API - 4x4 그리드 이미지 생성 및 슬라이싱
  // ⚠️ 아바타 생성 기능 비활성화됨 (2024-12-02)
  app.post('/api/avatars/generate', isAuthenticated, async (req: any, res) => {
    console.log(`[🎭 아바타 API] 스프라이트 시트 생성 요청 - 비활성화됨`);
    return res.status(503).json({ 
      success: false,
      message: "아바타 생성 기능이 현재 비활성화되어 있습니다.",
      disabled: true
    });
  });
  
  // 에이전트의 모든 캐릭터 아바타 조회 (agentId 또는 groupChatId 지원)
  app.get('/api/avatars/:id', async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const type = req.query.type || 'agent'; // 'agent' or 'groupChat'
      
      if (isNaN(id)) {
        return res.status(400).json({ message: "유효한 ID가 필요합니다." });
      }
      
      let avatars;
      if (type === 'groupChat') {
        avatars = await getCharacterAvatarsByGroupChat(id);
        console.log(`[🎭 아바타 API] groupChatId=${id} 조회: ${avatars.length}개 아바타`);
      } else {
        avatars = await getCharacterAvatarsByAgent(id);
        console.log(`[🎭 아바타 API] agentId=${id} 조회: ${avatars.length}개 아바타`);
      }
      
      res.json({
        success: true,
        avatars
      });
    } catch (error) {
      console.error("[🎭 아바타 API] 아바타 조회 오류:", error);
      res.status(500).json({ 
        message: "아바타 조회 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });
  
  // 그룹채팅 캐릭터 병렬 아바타 생성 (VERDICT용)
  // ⚠️ 아바타 생성 기능 비활성화됨 (2024-12-02)
  app.post('/api/avatars/generate-batch', async (req: any, res) => {
    console.log(`[🎭 배치 아바타] 생성 요청 - 비활성화됨`);
    return res.status(503).json({ 
      success: false,
      message: "아바타 생성 기능이 현재 비활성화되어 있습니다.",
      disabled: true
    });
  });
  
  // 단일 캐릭터 아바타 생성 (on-demand)
  // ⚠️ 아바타 생성 기능 비활성화됨 (2024-12-02)
  app.post('/api/avatars/generate-single', async (req: any, res) => {
    const { agentId, groupChatId, characterId, characterName } = req.body;
    
    // 이미 존재하는 아바타는 반환 (조회만 허용)
    try {
      let existingAvatars;
      if (groupChatId) {
        existingAvatars = await getCharacterAvatarsByGroupChat(parseInt(groupChatId));
      } else if (agentId) {
        existingAvatars = await getCharacterAvatarsByAgent(parseInt(agentId));
      }
      
      if (existingAvatars) {
        const existing = existingAvatars.find(a => a.characterId === characterId);
        if (existing && existing.avatars.neutral) {
          return res.json({
            success: true,
            cached: true,
            avatars: existing.avatars
          });
        }
      }
    } catch (err) {
      // 조회 오류는 무시하고 비활성화 메시지 반환
    }
    
    console.log(`[🎭 단일 아바타] ${characterName || 'unknown'} 생성 요청 - 비활성화됨`);
    return res.status(503).json({ 
      success: false,
      message: "아바타 생성 기능이 현재 비활성화되어 있습니다.",
      disabled: true
    });
  });

  // 특정 캐릭터의 특정 감정 아바타 URL 조회
  app.get('/api/avatars/:agentId/:characterId/:emotion', async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.agentId);
      const { characterId, emotion } = req.params;
      
      if (isNaN(agentId)) {
        return res.status(400).json({ message: "유효한 에이전트 ID가 필요합니다." });
      }
      
      const validEmotions = [
        'neutral', 'happy', 'sad', 'angry',
        'determined', 'worried', 'thinking', 'questioning',
        'listening', 'surprised', 'shocked', 'embarrassed',
        'flustered', 'confident', 'arrogant', 'tired'
      ];
      if (!validEmotions.includes(emotion)) {
        return res.status(400).json({ 
          message: `유효한 감정이 필요합니다: ${validEmotions.join(', ')}` 
        });
      }
      
      const avatarUrl = await getCharacterAvatarUrl(agentId, characterId, emotion as any);
      
      if (!avatarUrl) {
        return res.status(404).json({ message: "해당 아바타를 찾을 수 없습니다." });
      }
      
      res.json({
        success: true,
        avatarUrl
      });
    } catch (error) {
      console.error("[🎭 아바타 API] 아바타 URL 조회 오류:", error);
      res.status(500).json({ 
        message: "아바타 URL 조회 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // 오디오 전사 API
  app.post('/api/ai/transcribe-audio', isAuthenticated, upload.single('audio'), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "오디오 파일이 필요합니다." });
      }

      const result = await transcribeAudio(req.file.buffer, req.file.originalname);
      
      res.json({
        success: true,
        transcription: result
      });
    } catch (error) {
      console.error("오디오 전사 오류:", error);
      res.status(500).json({ 
        message: "오디오 전사 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // 언어 감지 API
  app.post('/api/ai/detect-language', isAuthenticated, async (req: any, res) => {
    try {
      const { text } = req.body;
      
      if (!text || typeof text !== 'string') {
        return res.status(400).json({ message: "텍스트가 필요합니다." });
      }

      const result = await detectLanguage(text);
      
      res.json({
        success: true,
        language: result
      });
    } catch (error) {
      console.error("언어 감지 오류:", error);
      res.status(500).json({ 
        message: "언어 감지 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // 텍스트 번역 API
  app.post('/api/ai/translate', isAuthenticated, async (req: any, res) => {
    try {
      const { text, targetLanguage } = req.body;
      
      if (!text || typeof text !== 'string') {
        return res.status(400).json({ message: "번역할 텍스트가 필요합니다." });
      }
      
      if (!targetLanguage || typeof targetLanguage !== 'string') {
        return res.status(400).json({ message: "목표 언어가 필요합니다." });
      }

      const translation = await translateText(text, targetLanguage);
      
      res.json({
        success: true,
        originalText: text,
        translatedText: translation,
        targetLanguage
      });
    } catch (error) {
      console.error("텍스트 번역 오류:", error);
      res.status(500).json({ 
        message: "텍스트 번역 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // ==================== 채팅방 메시지 프리로딩 API ====================

  // 최근 사용한 채팅방 10개의 메시지를 미리 로딩
  app.get('/api/preload-recent-chats', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      console.log(`[PRELOAD] 사용자 ${userId}의 최근 채팅방 메시지 프리로딩 시작`);

      // 1. 최근 사용한 1:1 채팅방 가져오기
      const conversations = await storage.getUserConversations(userId);
      
      // 2. 최근 사용한 그룹 채팅방 가져오기
      const userGroupChats = await storage.getUserGroupChats(userId);
      
      // 3. 모든 채팅방을 합치고 최근 활동 순으로 정렬
      const allChats: Array<{
        type: 'conversation' | 'group';
        id: number;
        lastMessageAt?: Date;
        title: string;
      }> = [];

      // 1:1 채팅 추가 (메시지가 있는 것만)
      conversations.forEach(conv => {
        if (conv.lastMessageAt) {
          allChats.push({
            type: 'conversation',
            id: conv.id,
            lastMessageAt: new Date(conv.lastMessageAt), // 날짜 타입 보장
            title: conv.agent?.name || 'Unknown Agent'
          });
        }
      });

      // 그룹 채팅 추가 (메시지가 있는 것만)
      userGroupChats.forEach(groupChat => {
        if (groupChat.lastMessageAt) {
          allChats.push({
            type: 'group',
            id: groupChat.id,
            lastMessageAt: new Date(groupChat.lastMessageAt), // 날짜 타입 보장
            title: groupChat.title
          });
        }
      });

      // 최근 활동 순으로 정렬하고 상위 20개만 선택
      const recentChats = allChats
        .sort((a, b) => {
          if (!a.lastMessageAt || !b.lastMessageAt) return 0;
          return b.lastMessageAt.getTime() - a.lastMessageAt.getTime();
        })
        .slice(0, 20);

      console.log(`[PRELOAD] 프리로딩 대상 채팅방 ${recentChats.length}개:`, 
        recentChats.map(chat => `${chat.type}:${chat.id}(${chat.title})`));

      // 4. 각 채팅방의 메시지 병렬 로딩
      console.log(`[PRELOAD] 병렬 메시지 로딩 시작: ${recentChats.length}개 채팅방`);
      
      const messagePromises = recentChats.map(async (chat) => {
        try {
          let messages: any[] = [];
          
          if (chat.type === 'conversation') {
            messages = await storage.getConversationMessages(chat.id);
          } else {
            messages = await storage.getGroupChatMessages(chat.id);
          }

          // 메시지 전체 정보 추출 (messageKey 생성에 필요한 모든 필드 포함)
          const textMessages = messages
            .filter(msg => msg.content && typeof msg.content === 'string')
            .map(msg => ({
              id: msg.id,
              content: msg.content,
              isFromUser: msg.isFromUser,
              createdAt: msg.createdAt,
              agentId: msg.agentId,
              senderId: msg.senderId,
              userTurnId: msg.userTurnId, // 🔑 messageKey 생성에 필수
              replyOrder: msg.replyOrder,
              groupChatId: chat.type === 'group' ? chat.id : undefined, // 그룹 채팅인 경우만
              conversationId: chat.type === 'conversation' ? chat.id : undefined, // 1:1 채팅인 경우만
              sender: msg.sender, // 다른 사용자 이름 표시를 위한 sender 정보
              agent: msg.agent, // 에이전트 정보
              agentName: msg.agentName,
              isBot: msg.isBot || !!msg.agentId, // 봇 메시지 여부
              sources: msg.sources // 📰 Google Search 인용 출처
            }));

          console.log(`[PRELOAD] ${chat.type}:${chat.id}(${chat.title}) - ${textMessages.length}개 메시지 로딩 완료`);
          
          return {
            type: chat.type,
            id: chat.id,
            title: chat.title,
            messages: textMessages,
            messageCount: textMessages.length
          };
        } catch (error) {
          console.error(`[PRELOAD] ${chat.type}:${chat.id} 메시지 로딩 실패:`, error);
          return null; // 실패한 경우 null 반환
        }
      });

      const results = await Promise.all(messagePromises);
      const preloadedData = results.filter(result => result !== null); // 실패한 것들 제외

      const totalMessages = preloadedData.reduce((sum, chat) => sum + chat.messageCount, 0);
      console.log(`[PRELOAD] 완료 - ${preloadedData.length}개 채팅방, 총 ${totalMessages}개 메시지`);

      res.json({
        success: true,
        chatCount: preloadedData.length,
        totalMessages,
        preloadedChats: preloadedData
      });

    } catch (error) {
      console.error('[PRELOAD] 채팅방 메시지 프리로딩 오류:', error);
      res.status(500).json({ 
        message: "채팅방 메시지 프리로딩 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // 📊 대화 분석 API - 대화방별 증분 분석 (이미 분석된 데이터는 건너뛰고 새 메시지만 분석)
  app.post("/api/conversation-analytics/analyze", isAuthenticated, async (req, res) => {
    const userId = req.user!.id;
    const { conversationId, periodType, periodStart, periodEnd } = req.body;
    
    try {
      console.log(`[📊 증분 분석 시작] 대화방 ${conversationId}, 기간: ${periodType} (${periodStart} ~ ${periodEnd})`);
      
      const start = new Date(periodStart);
      const end = new Date(periodEnd);
      
      // 1. 마지막 분석 메시지 ID 조회
      const lastAnalyzedMessageId = await storage.getLastAnalyzedMessageId(
        conversationId,
        periodType,
        start,
        end
      );
      
      console.log(`[📊 마지막 분석 메시지 ID]: ${lastAnalyzedMessageId || '없음 (첫 분석)'}`);
      
      // 2. 미분석 메시지 조회
      const unanalyzedMessages = await storage.getUnanalyzedMessages(
        conversationId,
        lastAnalyzedMessageId,
        start,
        end
      );
      
      // 사용자가 보낸 메시지만 필터링 (그룹 채팅 메시지는 senderId 필드 사용)
      const userMessages = unanalyzedMessages.filter((msg: any) => 
        msg.senderId === userId && msg.senderType === 'user'
      );
      
      if (userMessages.length === 0) {
        console.log(`[📊 증분 분석] 새로운 메시지 없음`);
        return res.json({
          success: true,
          analyzed: 0,
          message: "분석할 새로운 메시지가 없습니다."
        });
      }
      
      console.log(`[📊 증분 분석] ${userMessages.length}개 새 메시지 발견`);
      
      // 3. OpenAI로 새 메시지 분석
      const messageSample = userMessages.slice(0, 100).map((m: any) => m.content);
      const messagesText = messageSample.join("\n---\n");
      
      const analysisPrompt = `다음은 사용자의 대화 메시지들입니다. 각 메시지를 분석하여 다음 카테고리로 분류하고, 각 카테고리의 개수를 계산해주세요:

카테고리:
- 고민: 개인적인 고민, 걱정, 불안 등을 표현한 메시지
- 질문: 정보를 얻기 위한 질문, 궁금증
- 연애: 연애, 관계, 데이트 관련 내용
- 지역: 지역, 장소, 여행 관련 내용
- 상병: 건강, 질병, 증상 관련 내용
- 학업: 학교, 공부, 시험 관련 내용
- 진로: 직업, 진로, 취업 관련 내용
- 기타: 위 카테고리에 해당하지 않는 내용

메시지:
${messagesText}

JSON 형식으로 응답해주세요. 각 카테고리의 개수를 정수로 표현:
{
  "고민": 5,
  "질문": 3,
  "연애": 2,
  "지역": 1,
  "상병": 0,
  "학업": 4,
  "진로": 2,
  "기타": 3
}`;

      const openAiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-4o",
          messages: [
            {
              role: "system",
              content: "You are an expert at analyzing conversation messages and categorizing them. Always respond in JSON format only."
            },
            {
              role: "user",
              content: analysisPrompt
            }
          ],
          temperature: 0.3,
          response_format: { type: "json_object" }
        }),
      });

      if (!openAiResponse.ok) {
        throw new Error(`OpenAI API error: ${openAiResponse.statusText}`);
      }

      const data = await openAiResponse.json();
      const newCategoryCounts = JSON.parse(data.choices[0].message.content);
      
      console.log(`[📊 새 메시지 카테고리 개수]:`, newCategoryCounts);
      
      // 4. 기존 분석 결과 조회 및 병합
      const existingAnalysis = await storage.getConversationAnalytics(
        userId,
        periodType,
        start,
        end
      );
      
      const existingRecord = existingAnalysis.find((a: any) => a.conversationId === conversationId);
      
      let mergedCategoryCounts: Record<string, number>;
      let totalMessages: number;
      
      if (existingRecord) {
        // 기존 데이터와 병합
        const oldCategoryData = existingRecord.categoryData as Record<string, number>;
        const oldTotalMessages = existingRecord.totalMessages;
        
        // 비율을 개수로 변환 (기존 저장은 비율이었을 수 있음)
        const oldCategoryCounts: Record<string, number> = {};
        for (const [category, value] of Object.entries(oldCategoryData)) {
          // 값이 0-100 범위면 비율, 아니면 개수로 간주
          if (value <= 100) {
            oldCategoryCounts[category] = Math.round((value / 100) * oldTotalMessages);
          } else {
            oldCategoryCounts[category] = value;
          }
        }
        
        mergedCategoryCounts = { ...oldCategoryCounts };
        for (const [category, count] of Object.entries(newCategoryCounts)) {
          const numCount = typeof count === 'number' ? count : 0;
          mergedCategoryCounts[category] = (mergedCategoryCounts[category] || 0) + numCount;
        }
        
        totalMessages = oldTotalMessages + userMessages.length;
      } else {
        // 첫 분석
        mergedCategoryCounts = newCategoryCounts;
        totalMessages = userMessages.length;
      }
      
      // 5. 개수를 비율(%)로 변환
      const categoryData: Record<string, number> = {};
      for (const [category, count] of Object.entries(mergedCategoryCounts)) {
        categoryData[category] = totalMessages > 0 ? Math.round((count / totalMessages) * 100) : 0;
      }
      
      // 마지막 메시지 ID
      const lastMessageId = unanalyzedMessages[unanalyzedMessages.length - 1]?.id || lastAnalyzedMessageId || 0;
      
      console.log(`[📊 병합된 카테고리 비율]:`, categoryData);
      
      // 6. 분석 결과 저장 또는 업데이트
      if (existingRecord) {
        await storage.updateConversationAnalytics(
          conversationId,
          periodType,
          start,
          end,
          categoryData,
          totalMessages,
          lastMessageId
        );
      } else {
        await storage.saveConversationAnalytics({
          conversationId,
          userId,
          periodType,
          periodStart: start,
          periodEnd: end,
          categoryData,
          totalMessages,
          lastAnalyzedMessageId: lastMessageId > 0 ? lastMessageId : undefined
        });
      }
      
      res.json({
        success: true,
        analyzed: userMessages.length,
        categoryData,
        totalMessages
      });
      
    } catch (error) {
      console.error('[📊 증분 분석 실패]:', error);
      res.status(500).json({
        message: "대화 분석 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // 📊 대화 분석 결과 조회 API
  app.get("/api/conversation-analytics", isAuthenticated, async (req, res) => {
    const userId = req.user!.id;
    const { periodType, periodStart, periodEnd, conversationId } = req.query;
    
    try {
      const results = await storage.getConversationAnalytics(
        userId,
        periodType as string,
        periodStart ? new Date(periodStart as string) : undefined,
        periodEnd ? new Date(periodEnd as string) : undefined,
        conversationId ? parseInt(conversationId as string) : undefined
      );
      
      res.json({
        success: true,
        analytics: results
      });
      
    } catch (error) {
      console.error('[📊 분석 조회 실패]:', error);
      res.status(500).json({
        message: "대화 분석 조회 중 오류가 발생했습니다.",
        error: process.env.NODE_ENV === 'development' ? String(error) : undefined
      });
    }
  });

  // ==================== 게시판 API ====================
  
  // 모든 활성화된 게시판 목록 조회
  app.get("/api/boards", isAuthenticated, async (req, res) => {
    try {
      const boards = await storage.getBoards();
      res.json(boards);
    } catch (error) {
      console.error('[📋 게시판 목록 조회 실패]:', error);
      res.status(500).json({ message: "게시판 목록 조회 중 오류가 발생했습니다." });
    }
  });

  // 특정 게시판 조회
  app.get("/api/boards/:id", isAuthenticated, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const board = await storage.getBoardById(id);
      
      if (!board) {
        return res.status(404).json({ message: "게시판을 찾을 수 없습니다." });
      }
      
      res.json(board);
    } catch (error) {
      console.error('[📋 게시판 조회 실패]:', error);
      res.status(500).json({ message: "게시판 조회 중 오류가 발생했습니다." });
    }
  });

  // 게시판의 게시물 목록 조회
  app.get("/api/boards/:id/posts", isAuthenticated, async (req, res) => {
    try {
      const boardId = parseInt(req.params.id);
      const posts = await storage.getBoardPosts(boardId);
      res.json(posts);
    } catch (error) {
      console.error('[📝 게시물 목록 조회 실패]:', error);
      res.status(500).json({ message: "게시물 목록 조회 중 오류가 발생했습니다." });
    }
  });

  // 특정 게시물 조회 (조회수 증가)
  app.get("/api/boards/posts/:id", isAuthenticated, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const post = await storage.getBoardPostById(id);
      
      if (!post) {
        return res.status(404).json({ message: "게시물을 찾을 수 없습니다." });
      }
      
      // 조회수 증가
      await storage.incrementPostViewCount(id);
      
      res.json(post);
    } catch (error) {
      console.error('[📝 게시물 조회 실패]:', error);
      res.status(500).json({ message: "게시물 조회 중 오류가 발생했습니다." });
    }
  });

  // ==================== 게시판 운영자 API ====================

  // 게시판 생성 (운영자 전용)
  app.post("/api/boards", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { title, description, icon, color, order } = req.body;
      
      if (!title) {
        return res.status(400).json({ message: "게시판 제목은 필수입니다." });
      }
      
      const board = await storage.createBoard({
        title,
        description,
        icon,
        color,
        order: order ?? 0,
      });
      
      res.status(201).json(board);
    } catch (error) {
      console.error('[📋 게시판 생성 실패]:', error);
      res.status(500).json({ message: "게시판 생성 중 오류가 발생했습니다." });
    }
  });

  // 게시판 업데이트 (운영자 전용)
  app.put("/api/boards/:id", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { title, description, icon, color, isActive, order } = req.body;
      
      const board = await storage.updateBoard(id, {
        title,
        description,
        icon,
        color,
        isActive,
        order,
      });
      
      res.json(board);
    } catch (error) {
      console.error('[📋 게시판 업데이트 실패]:', error);
      res.status(500).json({ message: "게시판 업데이트 중 오류가 발생했습니다." });
    }
  });

  // 게시물 작성 (운영자 전용)
  app.post("/api/boards/:id/posts", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const boardId = parseInt(req.params.id);
      const { title, content, isPinned } = req.body;
      const authorId = req.user!.id;
      
      if (!title || !content) {
        return res.status(400).json({ message: "제목과 내용은 필수입니다." });
      }
      
      const post = await storage.createBoardPost({
        boardId,
        title,
        content,
        authorId,
        isPinned: isPinned ?? false,
      });
      
      res.status(201).json(post);
    } catch (error) {
      console.error('[📝 게시물 작성 실패]:', error);
      res.status(500).json({ message: "게시물 작성 중 오류가 발생했습니다." });
    }
  });

  // 게시물 수정 (작성자 본인 또는 운영자)
  app.put("/api/boards/posts/:id", isAuthenticated, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { title, content, isPinned } = req.body;
      const userId = req.user!.id;
      const userRole = req.user!.role;
      
      // 기존 게시물 조회
      const existingPost = await storage.getBoardPostById(id);
      if (!existingPost) {
        return res.status(404).json({ message: "게시물을 찾을 수 없습니다." });
      }
      
      // 권한 체크: 작성자 본인 또는 관리자
      const isAdmin = userRole === "master_admin" || userRole === "operation_admin" || userRole === "agent_admin";
      const isAuthor = existingPost.authorId === userId;
      
      if (!isAdmin && !isAuthor) {
        return res.status(403).json({ message: "수정 권한이 없습니다." });
      }
      
      const post = await storage.updateBoardPost(id, {
        title,
        content,
        isPinned,
      });
      
      res.json(post);
    } catch (error) {
      console.error('[📝 게시물 수정 실패]:', error);
      res.status(500).json({ message: "게시물 수정 중 오류가 발생했습니다." });
    }
  });

  // 게시물 삭제 (작성자 본인 또는 운영자)
  app.delete("/api/boards/posts/:id", isAuthenticated, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user!.id;
      const userRole = req.user!.role;
      
      // 기존 게시물 조회
      const existingPost = await storage.getBoardPostById(id);
      if (!existingPost) {
        return res.status(404).json({ message: "게시물을 찾을 수 없습니다." });
      }
      
      // 권한 체크: 작성자 본인 또는 관리자
      const isAdmin = userRole === "master_admin" || userRole === "operation_admin" || userRole === "agent_admin";
      const isAuthor = existingPost.authorId === userId;
      
      if (!isAdmin && !isAuthor) {
        return res.status(403).json({ message: "삭제 권한이 없습니다." });
      }
      
      await storage.deleteBoardPost(id);
      res.json({ message: "게시물이 삭제되었습니다." });
    } catch (error) {
      console.error('[📝 게시물 삭제 실패]:', error);
      res.status(500).json({ message: "게시물 삭제 중 오류가 발생했습니다." });
    }
  });

  // ==================== 토큰 모니터링 API (운영자 전용) ====================

  // 실시간 토큰 통계 (게이지용)
  app.get("/api/admin/token-stats", isAdmin, async (req, res) => {
    try {
      const periodHours = req.query.period ? parseInt(req.query.period as string) : undefined;
      const stats = await storage.getTokenUsageStats(periodHours);
      res.json(stats);
    } catch (error) {
      console.error('[🔥 토큰 통계 조회 실패]:', error);
      res.status(500).json({ message: "토큰 통계 조회 중 오류가 발생했습니다." });
    }
  });

  // 기간별 토큰 사용량 그래프 데이터
  app.get("/api/admin/token-usage/period", isAdmin, async (req, res) => {
    try {
      const periodHours = req.query.hours ? parseInt(req.query.hours as string) : 24;
      const data = await storage.getTokenUsageByPeriod(periodHours);
      res.json(data);
    } catch (error) {
      console.error('[🔥 기간별 토큰 조회 실패]:', error);
      res.status(500).json({ message: "기간별 토큰 조회 중 오류가 발생했습니다." });
    }
  });

  // 최근 토큰 사용 로그 (실시간 스크롤용)
  app.get("/api/admin/token-usage/recent", isAdmin, async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
      const logs = await storage.getRecentTokenUsage(limit);
      res.json(logs);
    } catch (error) {
      console.error('[🔥 최근 토큰 로그 조회 실패]:', error);
      res.status(500).json({ message: "최근 토큰 로그 조회 중 오류가 발생했습니다." });
    }
  });

  // 기능별 토큰 사용량 분석
  app.get("/api/admin/token-usage/by-feature", isAdmin, async (req, res) => {
    try {
      const periodHours = req.query.period ? parseInt(req.query.period as string) : undefined;
      const data = await storage.getTokenUsageByFeature(periodHours);
      res.json(data);
    } catch (error) {
      console.error('[🔥 기능별 토큰 조회 실패]:', error);
      res.status(500).json({ message: "기능별 토큰 조회 중 오류가 발생했습니다." });
    }
  });

  // 테스트용 토큰 데이터 시드 (개발 환경 전용)
  app.post("/api/admin/token-usage/seed", isAdmin, async (req, res) => {
    try {
      if (process.env.NODE_ENV !== 'development') {
        return res.status(403).json({ message: "개발 환경에서만 사용 가능합니다." });
      }

      const { seedTokenData } = await import('./utils/seedTokenData');
      await seedTokenData();
      res.json({ message: "테스트 데이터 100개가 생성되었습니다." });
    } catch (error) {
      console.error('[🔥 토큰 시드 실패]:', error);
      res.status(500).json({ message: "토큰 시드 중 오류가 발생했습니다." });
    }
  });

  // 🌍 Step 1: 비용 분석 대시보드 API (국가/모델별)
  app.get("/api/admin/analytics/dashboard", isAdmin, async (req, res) => {
    try {
      const days = req.query.days ? parseInt(req.query.days as string) : 7;
      const dashboard = await storage.getAnalyticsDashboard(days);
      res.json(dashboard);
    } catch (error) {
      console.error('[🔥 대시보드 조회 실패]:', error);
      res.status(500).json({ message: "대시보드 조회 중 오류가 발생했습니다." });
    }
  });

  // 🌍 Step 1: 국가별 비용 분석
  app.get("/api/admin/analytics/by-country", isAdmin, async (req, res) => {
    try {
      const days = req.query.days ? parseInt(req.query.days as string) : 30;
      const data = await storage.getCostByCountry(days);
      res.json(data);
    } catch (error) {
      console.error('[🔥 국가별 비용 조회 실패]:', error);
      res.status(500).json({ message: "국가별 비용 조회 중 오류가 발생했습니다." });
    }
  });

  // 🌍 Step 1: 모델별 비용 분석
  app.get("/api/admin/analytics/by-model", isAdmin, async (req, res) => {
    try {
      const days = req.query.days ? parseInt(req.query.days as string) : 30;
      const data = await storage.getCostByModel(days);
      res.json(data);
    } catch (error) {
      console.error('[🔥 모델별 비용 조회 실패]:', error);
      res.status(500).json({ message: "모델별 비용 조회 중 오류가 발생했습니다." });
    }
  });

  // 🎯 V410 Phase 4-2: Growth Stats API (비즈니스 지표)
  app.get("/api/admin/growth-stats", isAdmin, async (req, res) => {
    try {
      const days = req.query.days ? parseInt(req.query.days as string) : 30;
      const { getGrowthStats } = await import("./analyticsV2Service");
      const stats = await getGrowthStats(days);
      res.json(stats);
    } catch (error) {
      console.error('[🔥 Growth Stats 조회 실패]:', error);
      res.status(500).json({ message: "Growth Stats 조회 중 오류가 발생했습니다." });
    }
  });

  // ==================== 🔐 Step 2: 비밀 관리자 대시보드 API ====================
  
  // 비밀번호 인증 엔드포인트
  app.post("/api/secret-admin/:secretPath/auth", validateAdminPath, (req, res) => {
    return validateAdminPassword(req, res);
  });

  // 비밀 대시보드 데이터 API - 종합 통계
  app.get("/api/secret-admin/:secretPath/dashboard", validateAdminPath, validateAdminToken, async (req, res) => {
    try {
      // V401-C: startDate/endDate 파라미터 지원 (days 폴백)
      let startDate: Date;
      let endDate: Date;

      if (req.query.startDate && req.query.endDate) {
        startDate = new Date(req.query.startDate as string);
        endDate = new Date(req.query.endDate as string);
      } else {
        const days = req.query.days ? parseInt(req.query.days as string) : 30;
        endDate = new Date();
        startDate = new Date();
        startDate.setDate(startDate.getDate() - days);
      }
      const countryFilter = req.query.country as string | undefined;
      const excludeLegacy = req.query.excludeLegacy === 'true';
      const excludeAdminIp = req.query.excludeAdminIp === 'true';
      
      const dashboard = await storage.getSecretAdminDashboard({ startDate, endDate, countryFilter, excludeLegacy, excludeAdminIp });
      res.json(dashboard);
    } catch (error) {
      console.error('[🔥 비밀 대시보드 조회 실패]:', error);
      res.status(500).json({ message: "대시보드 조회 중 오류가 발생했습니다." });
    }
  });

  // 일간 모델별 토큰/비용 추이
  app.get("/api/secret-admin/:secretPath/daily-trends", validateAdminPath, validateAdminToken, async (req, res) => {
    try {
      // V401-C: startDate/endDate 파라미터 지원 (days 폴백)
      let startDate: Date;
      let endDate: Date;

      if (req.query.startDate && req.query.endDate) {
        startDate = new Date(req.query.startDate as string);
        endDate = new Date(req.query.endDate as string);
      } else {
        const days = req.query.days ? parseInt(req.query.days as string) : 30;
        endDate = new Date();
        startDate = new Date();
        startDate.setDate(startDate.getDate() - days);
      }
      const countryFilter = req.query.country as string | undefined;
      const excludeLegacy = req.query.excludeLegacy === 'true';
      
      const trends = await storage.getDailyModelTrends({ startDate, endDate, countryFilter, excludeLegacy });
      res.json(trends);
    } catch (error) {
      console.error('[🔥 일간 추이 조회 실패]:', error);
      res.status(500).json({ message: "일간 추이 조회 중 오류가 발생했습니다." });
    }
  });

  // 디바이스/브라우저 통계 (V401: Legacy 데이터 분리)
  app.get("/api/secret-admin/:secretPath/device-stats", validateAdminPath, validateAdminToken, async (req, res) => {
    try {
      // V401-C: startDate/endDate 파라미터 지원 (days 폴백)
      let startDate: Date;
      let endDate: Date;

      if (req.query.startDate && req.query.endDate) {
        startDate = new Date(req.query.startDate as string);
        endDate = new Date(req.query.endDate as string);
      } else {
        const days = req.query.days ? parseInt(req.query.days as string) : 30;
        endDate = new Date();
        startDate = new Date();
        startDate.setDate(startDate.getDate() - days);
      }
      const countryFilter = req.query.country as string | undefined;
      const excludeLegacy = req.query.excludeLegacy === 'true';
      const useV401 = req.query.v401 === 'true';
      
      if (useV401) {
        const stats = await storage.getDeviceBrowserStatsV401({ startDate, endDate, countryFilter, excludeLegacy });
        res.json(stats);
      } else {
        const stats = await storage.getDeviceBrowserStats({ startDate, endDate, countryFilter });
        res.json(stats);
      }
    } catch (error) {
      console.error('[🔥 디바이스 통계 조회 실패]:', error);
      res.status(500).json({ message: "디바이스 통계 조회 중 오류가 발생했습니다." });
    }
  });

  // 🌍 V401: 일별 상세 통계 (Daily Breakdown)
  app.get("/api/secret-admin/:secretPath/daily-breakdown", validateAdminPath, validateAdminToken, async (req, res) => {
    try {
      // V401-C: startDate/endDate 파라미터 지원 (days 폴백)
      let startDate: Date;
      let endDate: Date;

      if (req.query.startDate && req.query.endDate) {
        startDate = new Date(req.query.startDate as string);
        endDate = new Date(req.query.endDate as string);
      } else {
        const days = req.query.days ? parseInt(req.query.days as string) : 30;
        endDate = new Date();
        startDate = new Date();
        startDate.setDate(startDate.getDate() - days);
      }
      const countryFilter = req.query.country as string | undefined;
      const excludeLegacy = req.query.excludeLegacy === 'true';

      const dailyData = await storage.getDailyBreakdown({
        startDate,
        endDate,
        countryFilter,
        excludeLegacy,
      });
      
      res.json(dailyData);
    } catch (error) {
      console.error('[🔥 일별 통계 조회 실패]:', error);
      res.status(500).json({ message: "일별 통계 조회 중 오류가 발생했습니다." });
    }
  });

  // 🎯 V401-F: 국가 목록 (필터용) - 선택 기간 내 수치만 표시
  // 🎯 V408: excludeAdminIp 파라미터 추가 - UV 기준 통일
  app.get("/api/secret-admin/:secretPath/countries", validateAdminPath, validateAdminToken, async (req, res) => {
    try {
      const { startDate, endDate, excludeAdminIp } = req.query;
      const params: { startDate?: Date; endDate?: Date; excludeAdminIp?: boolean } = {};
      
      if (startDate) params.startDate = new Date(startDate as string);
      if (endDate) params.endDate = new Date(endDate as string);
      params.excludeAdminIp = excludeAdminIp === 'true';
      
      const countries = await storage.getAvailableCountries(params);
      res.json(countries);
    } catch (error) {
      console.error('[🔥 국가 목록 조회 실패]:', error);
      res.status(500).json({ message: "국가 목록 조회 중 오류가 발생했습니다." });
    }
  });

  // ==================== END 토큰 모니터링 API ====================

  // ==================== 🌍 V400: Geo Init API ====================
  app.get("/api/geo/init", llmAnalyticsMiddleware, async (req, res) => {
    try {
      const analytics = req.llmAnalytics;
      
      // 🎯 V401-B: 방문자 트래킹 - visit_start 이벤트 기록
      const visitorId = req.query.visitorId as string || `v_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      try {
        const { collectEvent } = await import('./analyticsV2Service');
        await collectEvent({
          visitorId,
          eventName: 'visit_start',
          ts: Date.now(),
          path: req.query.path as string || '/',
          referrer: req.get('referer') || undefined,
          device: {
            type: analytics?.deviceType || 'unknown',
          },
        }, {
          req,
          userAgent: req.get('user-agent') || '',
          acceptLanguage: req.get('accept-language') || '',
        });
        console.log('[🌍 V401-B] Visit tracked:', { visitorId, deviceType: analytics?.deviceType });
      } catch (trackError) {
        console.error('[🌍 V401-B] Visit tracking failed:', trackError);
      }
      
      res.json({
        country: analytics?.ipCountry || null,
        city: analytics?.ipCity || null,
        region: analytics?.ipRegion || null,
        source: analytics?.geoSource || "unknown",
        confidence: analytics?.geoConfidence || 0,
        visitorId,
      });
    } catch (error) {
      console.error('[🌍 Geo Init] Error:', error);
      res.json({ country: null, city: null, region: null, source: "error", confidence: 0 });
    }
  });

  // 국가별 1인당 평균 API 비용 조회
  app.get("/api/secret-admin/:secretPath/country-per-user-cost", validateAdminPath, validateAdminToken, async (req, res) => {
    try {
      const days = req.query.days ? parseInt(req.query.days as string) : 30;
      const data = await storage.getCountryPerUserCost(days);
      res.json(data);
    } catch (error) {
      console.error('[🔥 국가별 1인당 비용 조회 실패]:', error);
      res.status(500).json({ message: "국가별 1인당 비용 조회 중 오류가 발생했습니다." });
    }
  });

  // 🎯 V410 Phase 4-2: Growth Stats API (Secret Admin)
  // 🎯 V410-FIX: startDate/endDate/country 파라미터 지원
  app.get("/api/secret-admin/:secretPath/growth-stats", validateAdminPath, validateAdminToken, async (req, res) => {
    try {
      let startDate: Date;
      let endDate: Date;
      
      if (req.query.startDate && req.query.endDate) {
        startDate = new Date(req.query.startDate as string);
        endDate = new Date(req.query.endDate as string);
        endDate.setHours(23, 59, 59, 999);
      } else {
        const days = req.query.days ? parseInt(req.query.days as string) : 30;
        endDate = new Date();
        endDate.setHours(23, 59, 59, 999);
        startDate = new Date();
        startDate.setHours(0, 0, 0, 0);
        startDate.setDate(startDate.getDate() - (days - 1));
      }
      
      const country = req.query.country as string | undefined;
      const { getGrowthStats } = await import("./analyticsV2Service");
      const stats = await getGrowthStats(startDate, endDate, country);
      res.json(stats);
    } catch (error) {
      console.error('[🔥 Growth Stats 조회 실패]:', error);
      res.status(500).json({ message: "Growth Stats 조회 중 오류가 발생했습니다." });
    }
  });

  // ==================== 세계관 자동 분석 API (관리자 전용) ====================
  
  // 배치 세계관 분석 (추천 캐릭터 → 에이전트 연결된 것들)
  app.post("/api/admin/batch-analyze-worldview", isAuthenticated, isAdmin, async (req, res) => {
    try {
      console.log('[🌍 배치 세계관 분석] 시작');
      
      // 에이전트가 연결된 추천 캐릭터 조회
      const allCharacters = await storage.getRecommendedCharactersWithAgent();
      console.log(`[🌍 배치 세계관 분석] 총 ${allCharacters.length}개 에이전트 발견`);
      
      if (allCharacters.length === 0) {
        return res.json({ 
          message: "분석할 에이전트가 없습니다.",
          total: 0,
          analyzed: 0,
          skipped: 0,
          failed: 0,
          results: []
        });
      }
      
      // 🔒 한 번에 최대 20개씩만 처리 (타임아웃 방지)
      const BATCH_SIZE = 20;
      const characters = allCharacters.slice(0, BATCH_SIZE);
      
      if (allCharacters.length > BATCH_SIZE) {
        console.log(`[🌍 배치 세계관 분석] ${characters.length}/${allCharacters.length}개 처리 (배치 크기 제한: ${BATCH_SIZE}개)`);
      }
      
      const results: Array<{
        agentId: number;
        agentName: string;
        status: 'success' | 'skipped' | 'failed';
        message?: string;
        worldview?: any;
      }> = [];
      
      let analyzed = 0;
      let skipped = 0;
      let failed = 0;
      
      // 각 에이전트에 대해 세계관 분석 실행
      for (const character of characters) {
        const agent = character.agent;
        
        try {
          // 이미 Canon이 존재하는지 확인
          const existingCanon = await storage.getAgentCanon(agent.id);
          if (existingCanon) {
            console.log(`[🌍 배치 세계관 분석] ${agent.name} (ID: ${agent.id}) - Canon 이미 존재, 스킵`);
            results.push({
              agentId: agent.id,
              agentName: agent.name,
              status: 'skipped',
              message: '이미 Canon이 존재합니다'
            });
            skipped++;
            continue;
          }
          
          console.log(`[🌍 배치 세계관 분석] ${agent.name} (ID: ${agent.id}) - 세계관 분석 시작...`);
          
          // AI로 세계관 분석
          const { analyzeCharacterWorldview } = await import("./characterWorldviewAnalyzer.js");
          const worldview = await analyzeCharacterWorldview(
            agent.name,
            agent.description ?? undefined,
            agent.personality ?? undefined
          );
          
          // agentCanon에 저장
          await storage.createOrUpdateAgentCanon(agent.id, {
            strictMode: worldview.domain,
            customRule: JSON.stringify({
              worldview: worldview.worldview,
              corePrinciples: worldview.corePrinciples,
              prohibitedClaims: worldview.prohibitedClaims,
              responsibility: worldview.responsibility
            }),
            sources: []
          });
          
          console.log(`[🌍 배치 세계관 분석] ${agent.name} (ID: ${agent.id}) - 분석 완료! 도메인: ${worldview.domain}`);
          
          results.push({
            agentId: agent.id,
            agentName: agent.name,
            status: 'success',
            message: `도메인: ${worldview.domain}`,
            worldview: {
              domain: worldview.domain,
              corePrinciples: worldview.corePrinciples,
              worldview: worldview.worldview
            }
          });
          analyzed++;
          
        } catch (error: any) {
          console.error(`[🌍 배치 세계관 분석] ${agent.name} (ID: ${agent.id}) - 실패:`, error);
          results.push({
            agentId: agent.id,
            agentName: agent.name,
            status: 'failed',
            message: error.message || '세계관 분석 실패'
          });
          failed++;
        }
      }
      
      console.log(`[🌍 배치 세계관 분석] 완료 - 총: ${characters.length}, 분석: ${analyzed}, 스킵: ${skipped}, 실패: ${failed}`);
      
      const remaining = allCharacters.length - characters.length;
      const message = remaining > 0 
        ? `배치 세계관 분석 완료 (${characters.length}/${allCharacters.length}개 처리, ${remaining}개 남음 - 버튼을 다시 클릭하세요)`
        : "배치 세계관 분석 완료";
      
      res.json({
        message,
        total: characters.length,
        totalAvailable: allCharacters.length,
        remaining,
        analyzed,
        skipped,
        failed,
        results
      });
      
    } catch (error: any) {
      console.error('[🌍 배치 세계관 분석 실패]:', error);
      res.status(500).json({ message: "배치 세계관 분석 중 오류가 발생했습니다.", error: error.message });
    }
  });
  
  // ==================== END 세계관 자동 분석 API ====================

  // ==================== CallNAsk 임베드 API (로그인 없이 캐릭터 호출) ====================
  
  // 🔐 Origin Validation 함수
  function validateOrigin(origin: string | undefined, allowedDomains: string[] | null): boolean {
    if (!origin) return false;
    if (!allowedDomains || allowedDomains.length === 0) return true; // 모든 도메인 허용
    
    try {
      const originUrl = new URL(origin);
      const hostname = originUrl.hostname;
      
      return allowedDomains.some(domain => {
        // 정확히 일치하거나 서브도메인 허용
        return hostname === domain || hostname.endsWith(`.${domain}`);
      });
    } catch (error) {
      console.error('[🔐 ORIGIN VALIDATION] URL 파싱 실패:', error);
      return false;
    }
  }
  
  // 🎭 Guest Token 생성 함수
  function generateGuestToken(): string {
    return `guest_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }
  
  // 🔍 Guest Session DB 조회 함수
  async function getGuestSessionByToken(token: string) {
    const [session] = await db
      .select()
      .from(guestSessions)
      .where(eq(guestSessions.token, token))
      .limit(1);
    
    return session || null;
  }
  
  // ✅ Guest Session 검증 함수
  async function validateGuestSession(token: string, embedCode?: string) {
    if (!token) {
      return { valid: false, session: null, error: 'Guest token이 필요합니다.' };
    }
    
    const session = await getGuestSessionByToken(token);
    if (!session) {
      return { valid: false, session: null, error: '유효하지 않은 guest token입니다.' };
    }
    
    // 만료 확인
    if (session.expiresAt && new Date(session.expiresAt) < new Date()) {
      // 만료된 세션 삭제 - FK 제약조건을 위해 analytics 먼저 삭제
      try {
        await db.delete(guestAnalytics).where(eq(guestAnalytics.sessionId, session.id));
        await db.delete(guestSessions).where(eq(guestSessions.token, token));
      } catch (deleteError) {
        console.error('[🗑️ DELETE] 만료 세션 삭제 중 오류:', deleteError);
      }
      return { valid: false, session: null, error: 'Guest token이 만료되었습니다.' };
    }
    
    // embedCode 확인 (선택적)
    if (embedCode && session.embedCode !== embedCode) {
      return { valid: false, session: null, error: '다른 채팅방의 token입니다.' };
    }
    
    return { valid: true, session, error: null };
  }
  
  // 🎭 만료된 Guest Session 정리 함수 (DB 기반)
  async function cleanupExpiredGuestSessions() {
    try {
      const now = new Date();
      
      // 먼저 만료된 세션 조회
      const expiredSessions = await db
        .select()
        .from(guestSessions)
        .where(sql`${guestSessions.expiresAt} < ${now}`);
      
      if (expiredSessions.length > 0) {
        // FK 제약조건을 위해 analytics 먼저 삭제
        const sessionIds = expiredSessions.map(s => s.id);
        await db.delete(guestAnalytics).where(sql`${guestAnalytics.sessionId} IN (${sql.join(sessionIds, sql`, `)})`);
        
        // 그 다음 세션 삭제
        await db.delete(guestSessions).where(sql`${guestSessions.expiresAt} < ${now}`);
        
        console.log(`[🧹 CLEANUP] 만료된 guest session ${expiredSessions.length}개 제거`);
      }
    } catch (error) {
      console.error('[❌ CLEANUP] Guest session 정리 실패:', error);
    }
  }
  
  // 주기적으로 만료된 세션 정리 (1시간마다)
  setInterval(cleanupExpiredGuestSessions, 60 * 60 * 1000);
  
  // 🔗 (V95.0 제거됨) GET /api/share/:groupChatId - 스냅샷 기반 공유로 대체됨
  // 스냅샷 공유 엔드포인트: GET /api/share/:shareId (UUID 기반)
  
  // 📋 GET /api/callnask/rooms - CallNAsk 활성화된 공개 채팅방 목록 조회 (인증 불필요)
  app.get('/api/callnask/rooms', async (req, res) => {
    try {
      const allGroupChats = await storage.getAllGroupChats();
      
      // CallNAsk 활성화 & embedCode 유효성 필터링
      // CallNAsk는 독립적인 기능이므로 embedEnabled 조건 불필요
      const callnaskRooms = allGroupChats.filter((chat: any) => {
        if (!chat.callnaskEnabled || !chat.embedCode || chat.embedCode.trim() === '') {
          return false;
        }
        
        // 복사된 세션 판별 (isCallnaskTemplate 기반):
        // - Template: isCallnaskTemplate === true (복사 가능한 원본)
        // - Clone: isCallnaskTemplate === false (사용자/게스트가 생성한 복사본)
        const isClonedSession = !chat.isCallnaskTemplate;
        
        // 원본 템플릿은 항상 표시
        if (!isClonedSession) {
          return true;
        }
        
        // 복사된 채팅방: 24시간 이내 생성된 것만 표시
        const createdAt = new Date(chat.createdAt);
        const now = new Date();
        const hoursSinceCreation = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60);
        
        return hoursSinceCreation < 24;
      });
      
      // 필요한 정보만 반환
      const rooms = callnaskRooms.map((chat: any) => ({
        id: chat.id,
        title: chat.title || '채팅방',
        embedCode: chat.embedCode,
        callnaskConfig: chat.callnaskConfig || { maxAgents: 5 },
        isCallnaskTemplate: chat.isCallnaskTemplate || false,
      }));
      
      console.log('[📋 CALLNASK ROOMS] 조회 완료:', rooms.length, '개');
      res.json(rooms);
      
    } catch (error: any) {
      console.error('[❌ CALLNASK ROOMS] 조회 실패:', error);
      res.status(500).json({ message: 'CallNAsk 채팅방 목록 조회 중 오류가 발생했습니다.' });
    }
  });
  
  // 🎬 V510.0: POST /api/summon/auto-fill - 인물 분석 기반 장르 자동 추천
  app.post('/api/summon/auto-fill', async (req, res) => {
    try {
      const { characters } = req.body as { characters: string[] };
      
      if (!characters || characters.length === 0) {
        return res.status(400).json({ success: false, message: '인물이 필요합니다.' });
      }
      
      console.log(`[🎬 V510.0] Auto-fill 요청:`, characters);
      
      const apiKey = process.env.GOOGLE_GEMINI_API_KEY || '';
      if (!apiKey) {
        return res.status(500).json({ success: false, message: 'API 키가 없습니다.' });
      }
      
      const { GoogleGenerativeAI } = await import('@google/generative-ai');
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
      
      const prompt = `당신은 팬픽 장르 분석가입니다. 주어진 인물들의 관계를 분석하여 가장 적합한 장르 하나를 추천하세요.

인물 목록: ${characters.join(', ')}

가능한 Genre:
1. romance (로맨스) - 설렘, 갈등, 고백, 삼각관계
2. regression (빙의/회귀) - 환생, 미래 지식, 신분 변화
3. office (오피스) - 상사-부하, 사내 연애, 전문직
4. school (학원물) - 첫사랑, 소꿉친구, 청춘
5. comedy (만담/코미디) - 풍자, 슬랩스틱, 티키타카

[중요] 모든 응답은 반드시 ${outputLanguage}로 작성하세요.

Respond in JSON format:
{
  "genre": "romance" | "regression" | "office" | "school" | "comedy",
  "reason": "추천 이유 (1문장)",
  "keywords": ["핵심 키워드 3개"]
}`;

      const result = await model.generateContent(prompt);
      const text = result.response?.text() || '';
      
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        console.log(`[🎬 V510.0] Auto-fill 결과:`, parsed);
        return res.json({ success: true, recommendation: parsed });
      }
      
      return res.json({ success: true, recommendation: { genre: 'romance', reason: '기본 추천', keywords: ['로맨스'] } });
    } catch (error) {
      console.error('[🎬 V510.0] Auto-fill 오류:', error);
      return res.status(500).json({ success: false, message: '장르 추천 중 오류가 발생했습니다.' });
    }
  });

  // 🔄 POST /api/callnask/rooms/:roomId/clone - CallNAsk 템플릿 채팅방 복사 (각 사용자마다 독립된 채팅방 생성)
  app.post('/api/callnask/rooms/:roomId/clone', async (req, res) => {
    try {
      const roomId = parseInt(req.params.roomId);
      const userId = req.user?.id || 'guest';
      const { newsCardSnapshot } = req.body; // 📸 뉴스 카드 스냅샷 (선택적)
      
      console.log('[🔄 CLONE] 채팅방 복사 요청:', { roomId, userId, hasNewsSnapshot: !!newsCardSnapshot });
      
      // 1. 원본 채팅방 조회
      const originalRoom = await storage.getGroupChat(roomId);
      if (!originalRoom) {
        return res.status(404).json({ message: '채팅방을 찾을 수 없습니다.' });
      }
      
      // 2. CallNAsk 모드 확인
      if (!originalRoom.callnaskEnabled) {
        return res.status(403).json({ message: 'CallNAsk 템플릿 채팅방이 아닙니다.' });
      }
      
      // 3. 템플릿인지 확인 (isCallnaskTemplate이 true인 원본만 복사 가능)
      if (!originalRoom.isCallnaskTemplate) {
        return res.status(403).json({ message: '템플릿 채팅방만 복사할 수 있습니다.' });
      }
      
      // 4. 새로운 embedCode 생성
      const newEmbedCode = crypto.randomUUID();
      
      // 5. 새 채팅방 생성 (원본 설정 복사, isCallnaskTemplate=false)
      const newRoom = await storage.createGroupChat({
        title: `${originalRoom.title || 'CallNAsk'} - ${new Date().toLocaleString('ko-KR')}`,
        createdBy: userId,
        callnaskEnabled: true,
        isCallnaskTemplate: false, // Clone은 템플릿이 아님
        embedEnabled: true, // 링크로 접속 가능
        embedCode: newEmbedCode,
        allowedDomains: originalRoom.allowedDomains,
        callnaskConfig: originalRoom.callnaskConfig,
        assistantId: originalRoom.assistantId,
        threadId: originalRoom.threadId,
        relationshipMatrix: originalRoom.relationshipMatrix,
        // 🎯 CallNAsk는 무조건 Gemini 2.5 Flash 사용 (사용자 요구사항)
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        temperature: originalRoom.temperature ?? 0.35,
        // 📸 뉴스 카드 스냅샷 저장 (뉴스 업데이트 후에도 원본 컨텍스트 유지)
        newsCardSnapshot: newsCardSnapshot || null,
      });
      
      console.log('[✅ CLONE] 새 채팅방 생성 완료:', { 
        originalId: roomId, 
        newId: newRoom.id, 
        embedCode: newEmbedCode 
      });
      
      // 6. 원본 채팅방의 캐릭터 복사
      const originalAgents = await storage.getGroupChatAgents(roomId);
      console.log('[📋 CLONE] 원본 캐릭터 조회:', originalAgents.length, '개');
      
      for (const agentRel of originalAgents) {
        // 중복 체크
        const existing = await db
          .select()
          .from(groupChatAgents)
          .where(
            and(
              eq(groupChatAgents.groupChatId, newRoom.id),
              eq(groupChatAgents.agentId, agentRel.agentId)
            )
          )
          .limit(1);
          
        if (existing.length === 0) {
          await storage.addGroupChatAgent({
            groupChatId: newRoom.id,
            agentId: agentRel.agentId,
          });
          console.log('[➕ CLONE] 캐릭터 복사:', agentRel.agentId);
        } else {
          console.log('[⏭️ CLONE] 캐릭터 이미 존재:', agentRel.agentId);
        }
      }
      
      console.log('[✅ CLONE] 캐릭터 복사 완료:', originalAgents.length, '개');
      
      res.json({
        id: newRoom.id,
        title: newRoom.title,
        embedCode: newEmbedCode,
        callnaskConfig: newRoom.callnaskConfig || { maxAgents: 5 },
      });
      
    } catch (error: any) {
      console.error('[❌ CLONE] 채팅방 복사 실패:', error);
      res.status(500).json({ message: '채팅방 복사 중 오류가 발생했습니다.' });
    }
  });
  
  // 🔓 DELETE /api/callnask/language-lock/:groupChatId - 언어 잠금 해제
  app.delete('/api/callnask/language-lock/:groupChatId', (req, res) => {
    const groupChatId = parseInt(req.params.groupChatId, 10);
    if (isNaN(groupChatId)) {
      return res.status(400).json({ message: 'Invalid groupChatId' });
    }
    debateCacheService.clearLanguageLock(groupChatId);
    console.log(`[🔓 Language Lock] Cleared for groupChatId=${groupChatId}`);
    res.json({ success: true });
  });

  // 🔀 POST /api/callnask/fork/:embedCode - 토론 세션 Fork (메시지 포함 독립 복사)
  // 공유 링크로 들어온 사람이 자신만의 독립 세션을 생성할 수 있도록 함
  app.post('/api/callnask/fork/:embedCode', async (req, res) => {
    try {
      const { embedCode } = req.params;
      
      console.log('[🔀 FORK] 세션 Fork 요청:', { embedCode });
      
      // 1. 원본 채팅방 조회
      const originalRoom = await storage.getGroupChatByEmbedCode(embedCode);
      if (!originalRoom) {
        return res.status(404).json({ message: '원본 채팅방을 찾을 수 없습니다.' });
      }
      
      // 2. 원본 메시지 조회
      const originalMessages = await storage.getGroupChatMessages(originalRoom.id);
      console.log('[🔀 FORK] 원본 메시지:', originalMessages.length, '개');
      
      // 3. 새로운 embedCode 생성
      const newEmbedCode = crypto.randomUUID();
      
      // 4. 새 채팅방 생성
      const newRoom = await storage.createGroupChat({
        title: `${originalRoom.title || 'SUMMON'} (Fork) - ${new Date().toLocaleString('ko-KR')}`,
        createdBy: 'fork',
        callnaskEnabled: true,
        isCallnaskTemplate: false,
        embedEnabled: true,
        embedCode: newEmbedCode,
        allowedDomains: originalRoom.allowedDomains,
        callnaskConfig: originalRoom.callnaskConfig,
        assistantId: originalRoom.assistantId,
        threadId: null, // 새 스레드
        relationshipMatrix: originalRoom.relationshipMatrix,
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        temperature: originalRoom.temperature ?? 0.35,
      });
      
      console.log('[🔀 FORK] 새 채팅방 생성:', { 
        originalId: originalRoom.id, 
        newId: newRoom.id, 
        newEmbedCode 
      });
      
      // 5. 원본 메시지들을 새 채팅방에 복사
      for (const msg of originalMessages) {
        await storage.createGroupChatMessage({
          groupChatId: newRoom.id,
          content: msg.content,
          senderId: msg.senderId,
          senderName: msg.senderName,
          agentId: msg.agentId,
          agentName: msg.agentName,
          questionAsked: msg.questionAsked,
          analysisResult: msg.analysisResult,
          debateMode: msg.debateMode,
          metaPromptSnapshot: msg.metaPromptSnapshot,
          matrixSnapshot: msg.matrixSnapshot,
          sources: msg.sources,
          isGrounded: msg.isGrounded,
        });
      }
      
      console.log('[✅ FORK] 메시지 복사 완료:', originalMessages.length, '개');
      
      // 6. 원본 캐릭터 복사 (있는 경우)
      const originalAgents = await storage.getGroupChatAgents(originalRoom.id);
      for (const agentRel of originalAgents) {
        const existing = await db
          .select()
          .from(groupChatAgents)
          .where(
            and(
              eq(groupChatAgents.groupChatId, newRoom.id),
              eq(groupChatAgents.agentId, agentRel.agentId)
            )
          )
          .limit(1);
          
        if (existing.length === 0) {
          await storage.addGroupChatAgent({
            groupChatId: newRoom.id,
            agentId: agentRel.agentId,
          });
        }
      }
      
      console.log('[✅ FORK] 세션 Fork 완료:', { 
        originalMessages: originalMessages.length,
        newEmbedCode 
      });
      
      res.json({
        success: true,
        id: newRoom.id,
        embedCode: newEmbedCode,
        messageCount: originalMessages.length,
      });
      
    } catch (error: any) {
      console.error('[❌ FORK] 세션 Fork 실패:', error);
      res.status(500).json({ message: '세션 Fork 중 오류가 발생했습니다.' });
    }
  });

  // ============================================================
  // 🎬 V95.0: Cinematic Share & Public Playback Engine
  // ============================================================
  
  // POST /api/share - 대화 스냅샷 저장 및 공유 링크 생성
  // V2.0 개선: 같은 embedCode+authorId면 기존 스냅샷 업데이트 (중복 방지)
  app.post('/api/share', async (req, res) => {
    try {
      const { embedCode, groupChatId, title, messages, speakerChips, metadata, createdBy, authorId, characterMetadata } = req.body;
      
      console.log('[🎬 SHARE] 스냅샷 저장 요청:', { 
        embedCode, 
        groupChatId, 
        messageCount: messages?.length,
        speakerCount: speakerChips?.length,
        authorId: authorId || 'none'
      });
      
      if (!messages || !Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ message: '메시지가 필요합니다.' });
      }
      
      // V541.2: 캐릭터 이름 익명화 처리 (speaker 기반 변형 추출 + aliasMap 저장)
      let processedCharacterMetadata: CharacterMetadata[] | null = characterMetadata || null;
      let anonymizedTitle: string | null = null;
      let storyTemplate: string | null = null;
      let templateAliasMap: Record<string, string> | null = null;
      
      if (processedCharacterMetadata && Array.isArray(processedCharacterMetadata) && processedCharacterMetadata.length > 0) {
        try {
          // V541.2: Speaker 기반으로 각 캐릭터별 이름 변형 수집
          const charVariationsMap: Record<string, Set<string>> = {};
          
          // 초기화: 각 캐릭터의 displayName을 기본 변형으로 설정
          for (const meta of processedCharacterMetadata) {
            charVariationsMap[meta.charKey] = new Set([meta.displayName, meta.displayName.toLowerCase().trim()]);
          }
          
          // V541.3: 메시지에서 고유 speaker 추출 (출현 순서 유지)
          const uniqueSpeakers: string[] = [];
          const speakerToMessagesMap: Record<string, string[]> = {};
          
          for (const msg of messages) {
            if (!msg.content) continue;
            
            // V520 형식에서 speaker 이름 추출: [이름] "대사"
            const v520Match = msg.content.match(/^\[([^\]]+)\]\s*["「『""]/);
            const speakerFromContent = v520Match ? v520Match[1].trim() : null;
            const speakerName = msg.senderName || speakerFromContent;
            
            if (speakerName) {
              const normalizedSpeaker = speakerName.toLowerCase().trim();
              if (!uniqueSpeakers.includes(normalizedSpeaker)) {
                uniqueSpeakers.push(normalizedSpeaker);
              }
              // 이 speaker의 메시지 콘텐츠 수집
              if (!speakerToMessagesMap[normalizedSpeaker]) {
                speakerToMessagesMap[normalizedSpeaker] = [];
              }
              speakerToMessagesMap[normalizedSpeaker].push(msg.content);
            }
          }
          
          // V541.3: Speaker를 캐릭터에 매핑 (1. 이름 매칭 시도, 2. 출현 순서로 fallback)
          const unmatchedSpeakers = new Set(uniqueSpeakers);
          
          // 1차: 이름 유사도로 매칭 시도
          for (const speaker of uniqueSpeakers) {
            for (const meta of processedCharacterMetadata) {
              const nameVariants = [meta.displayName.toLowerCase(), ...(meta.nameVariations || []).map(v => v.toLowerCase())];
              if (nameVariants.includes(speaker)) {
                charVariationsMap[meta.charKey].add(speaker);
                // 원래 대소문자 유지 버전도 추가
                const originalCase = uniqueSpeakers.find(s => s.toLowerCase().trim() === speaker);
                if (originalCase) charVariationsMap[meta.charKey].add(originalCase);
                unmatchedSpeakers.delete(speaker);
                
                // 이 speaker의 메시지에서 추가 변형 추출
                for (const content of (speakerToMessagesMap[speaker] || [])) {
                  const additionalVariations = extractNameVariationsFromContent(content, meta.displayName);
                  additionalVariations.forEach(v => charVariationsMap[meta.charKey].add(v));
                }
                break;
              }
            }
          }
          
          // 2차: 매칭 안 된 speaker들은 출현 순서로 캐릭터에 배정
          const unmatchedArray = Array.from(unmatchedSpeakers);
          let charIdx = 0;
          for (const speaker of unmatchedArray) {
            // 아직 speaker가 배정되지 않은 캐릭터 찾기
            while (charIdx < processedCharacterMetadata.length) {
              const meta = processedCharacterMetadata[charIdx];
              // 이 캐릭터에 아직 다른 변형이 많이 없으면 (displayName만 있으면) 배정
              if (charVariationsMap[meta.charKey].size <= 2) {
                charVariationsMap[meta.charKey].add(speaker);
                // 원래 대소문자 유지 버전도 추가
                for (const msg of messages) {
                  const v520Match = msg.content?.match(/^\[([^\]]+)\]\s*["「『""]/);
                  const originalSpeaker = v520Match ? v520Match[1].trim() : msg.senderName;
                  if (originalSpeaker && originalSpeaker.toLowerCase().trim() === speaker) {
                    charVariationsMap[meta.charKey].add(originalSpeaker);
                  }
                }
                
                console.log(`[🎭 V541.3] Speaker "${speaker}" → ${meta.charKey} (${meta.displayName}) 출현 순서 매핑`);
                charIdx++;
                break;
              }
              charIdx++;
            }
          }
          
          // V541.2: aliasMap 생성 (alias → charKey, 긴 이름부터 정렬)
          const allAliases: Array<{alias: string, charKey: string}> = [];
          for (const [charKey, variations] of Object.entries(charVariationsMap)) {
            for (const alias of variations) {
              if (alias && alias.length > 0) {
                allAliases.push({ alias, charKey });
              }
            }
          }
          // 긴 이름부터 정렬 (부분 매칭 방지)
          allAliases.sort((a, b) => b.alias.length - a.alias.length);
          
          // templateAliasMap 저장용
          templateAliasMap = {};
          for (const { alias, charKey } of allAliases) {
            templateAliasMap[alias] = charKey;
          }
          
          // 메타데이터에 nameVariations 업데이트
          processedCharacterMetadata = processedCharacterMetadata.map((meta: CharacterMetadata) => ({
            ...meta,
            nameVariations: Array.from(charVariationsMap[meta.charKey] || [meta.displayName]),
          }));
          
          // 타이틀 익명화
          anonymizedTitle = anonymizeStoryText(title || 'SUMMON 대화', processedCharacterMetadata);
          
          // storyTemplate 생성 (익명화된 전체 텍스트)
          const anonymizedParts = messages.map((msg: any, idx: number) => {
            const anonymizedContent = msg.content ? anonymizeStoryText(msg.content, processedCharacterMetadata!) : '';
            const senderKey = msg.senderName ? anonymizeStoryText(msg.senderName, processedCharacterMetadata!) : '';
            return `[MSG_${idx}]${senderKey}:::${anonymizedContent}`;
          });
          storyTemplate = anonymizedParts.join('\n---MSG_SEP---\n');
          
          console.log('[🎭 V541.2] 캐릭터 익명화 완료:', {
            charCount: processedCharacterMetadata.length,
            aliasCount: Object.keys(templateAliasMap).length,
            chars: processedCharacterMetadata.map(c => ({ key: c.charKey, name: c.displayName, variations: c.nameVariations?.length || 0 })),
          });
        } catch (anonymizeError) {
          console.error('[🎭 V541.2] 익명화 실패, 원본 유지:', anonymizeError);
        }
      }
      
      // V2.0: authorId 검증
      let validAuthorId: string | null = null;
      if (authorId && typeof authorId === 'string' && authorId.length === 36) {
        validAuthorId = authorId;
      }
      
      // V2.0 개선: 같은 embedCode + authorId 조합의 기존 스냅샷 확인
      let existingSnapshot = null;
      if (embedCode && validAuthorId) {
        const [found] = await db.select()
          .from(shareSnapshots)
          .where(and(
            eq(shareSnapshots.embedCode, embedCode),
            eq(shareSnapshots.authorId, validAuthorId)
          ))
          .orderBy(desc(shareSnapshots.createdAt))
          .limit(1);
        existingSnapshot = found;
      }
      
      let shareId: string;
      let isNewWork = false;
      
      if (existingSnapshot) {
        // 기존 스냅샷 업데이트 (같은 shareId 유지)
        shareId = existingSnapshot.shareId;
        await db.update(shareSnapshots)
          .set({
            title: title || 'SUMMON 대화',  // 원본 타이틀 유지
            messages: messages,  // 원본 메시지 유지 (작가 본인 보기용)
            speakerChips: speakerChips || [],
            metadata: {
              ...(metadata || {}),
              anonymizedTitle: anonymizedTitle,
              templateAliasMap: templateAliasMap,  // V541.2: 역방향 hydration용 alias 맵
            },
            characterMetadata: processedCharacterMetadata,
            storyTemplate: storyTemplate,  // 익명화된 템플릿 (리캐스팅용)
            isAnonymized: processedCharacterMetadata !== null && storyTemplate !== null,
          })
          .where(eq(shareSnapshots.id, existingSnapshot.id));
        console.log('[🔄 SHARE] 기존 스냅샷 업데이트:', { shareId, id: existingSnapshot.id });
      } else {
        // 새 스냅샷 생성
        shareId = crypto.randomUUID();
        isNewWork = true;
        
        const [snapshot] = await db.insert(shareSnapshots).values({
          shareId,
          embedCode: embedCode || null,
          groupChatId: groupChatId || null,
          title: title || 'SUMMON 대화',  // 원본 타이틀 유지
          messages: messages,  // 원본 메시지 유지 (작가 본인 보기용)
          speakerChips: speakerChips || [],
          metadata: {
            ...(metadata || {}),
            anonymizedTitle: anonymizedTitle,
            templateAliasMap: templateAliasMap,  // V541.2: 역방향 hydration용 alias 맵
          },
          characterMetadata: processedCharacterMetadata,
          storyTemplate: storyTemplate,  // 익명화된 템플릿 (리캐스팅용)
          isAnonymized: processedCharacterMetadata !== null && storyTemplate !== null,
          createdBy: createdBy || 'anonymous',
          authorId: validAuthorId,
        }).returning();
        
        console.log('[✅ SHARE] 새 스냅샷 저장 완료:', { shareId, id: snapshot.id });
      }
      
      // V2.0: 작가 등록/업데이트 (새 작품일 때만 카운트 증가)
      if (validAuthorId) {
        const [existingAuthor] = await db.select()
          .from(summonAuthors)
          .where(eq(summonAuthors.uuid, validAuthorId))
          .limit(1);
        
        if (existingAuthor) {
          if (isNewWork) {
            // 새 작품일 때만 카운트 증가
            await db.update(summonAuthors)
              .set({ 
                totalWorks: sql`${summonAuthors.totalWorks} + 1`,
                lastActiveAt: new Date()
              })
              .where(eq(summonAuthors.uuid, validAuthorId));
          } else {
            // 기존 작품 업데이트는 카운트 증가 없이 활동 시간만 갱신
            await db.update(summonAuthors)
              .set({ lastActiveAt: new Date() })
              .where(eq(summonAuthors.uuid, validAuthorId));
          }
        } else {
          // 새 작가 자동 등록 (공유 시점에 작가 생성)
          await db.insert(summonAuthors).values({
            uuid: validAuthorId,
            totalWorks: 1,
          });
          console.log('[📝 SUMMON v2.0] Auto-registered new author on share:', validAuthorId);
        }
      }
      
      res.json({
        success: true,
        shareId,
        shareUrl: `/share/${shareId}`,
      });
      
    } catch (error: any) {
      console.error('[❌ SHARE] 스냅샷 저장 실패:', error);
      res.status(500).json({ message: '스냅샷 저장 중 오류가 발생했습니다.' });
    }
  });
  
  // GET /api/share/:shareId - 공유된 스냅샷 조회 (공개 엔드포인트)
  app.get('/api/share/:shareId', async (req, res) => {
    try {
      const { shareId } = req.params;
      
      console.log('[🎬 SHARE] 스냅샷 조회 요청:', { shareId });
      
      // 스냅샷 조회
      const [snapshot] = await db
        .select()
        .from(shareSnapshots)
        .where(eq(shareSnapshots.shareId, shareId))
        .limit(1);
      
      if (!snapshot) {
        return res.status(404).json({ message: '공유된 대화를 찾을 수 없습니다.' });
      }
      
      // V260: 비공개 콘텐츠 체크 (작성자가 아닌 경우)
      const visitorUuid = req.query.visitorUuid as string || null;
      if (snapshot.isPublic === false && snapshot.authorId !== visitorUuid) {
        return res.status(403).json({ 
          message: '이 글은 작가에 의해 비공개로 전환되었습니다.',
          isPrivate: true 
        });
      }
      
      // 만료 체크
      if (snapshot.expiresAt && new Date(snapshot.expiresAt) < new Date()) {
        return res.status(410).json({ message: '공유 링크가 만료되었습니다.' });
      }
      
      // 조회수 증가
      await db
        .update(shareSnapshots)
        .set({ viewCount: (snapshot.viewCount || 0) + 1 })
        .where(eq(shareSnapshots.id, snapshot.id));
      
      // V2.0: 작가 닉네임 조회
      let authorNickname: string | null = null;
      if (snapshot.authorId) {
        const [author] = await db.select()
          .from(summonAuthors)
          .where(eq(summonAuthors.uuid, snapshot.authorId))
          .limit(1);
        if (author) {
          authorNickname = author.nickname;
          // 작가 totalViews 증가
          await db.update(summonAuthors)
            .set({ 
              totalViews: sql`${summonAuthors.totalViews} + 1`,
              lastActiveAt: new Date()
            })
            .where(eq(summonAuthors.uuid, snapshot.authorId));
        }
      }
      
      // ❤️ V2.0: 좋아요 수 조회
      const [likeCountResult] = await db.select({ count: sql<number>`count(*)` })
        .from(summonReactions)
        .where(and(
          eq(summonReactions.shareId, shareId),
          eq(summonReactions.reactionType, 'like')
        ));
      const likeCount = Number(likeCountResult?.count || 0);
      
      console.log('[✅ SHARE] 스냅샷 조회 완료:', { 
        shareId, 
        messageCount: (snapshot.messages as any[])?.length,
        viewCount: (snapshot.viewCount || 0) + 1,
        likeCount,
        authorNickname
      });
      
      res.json({
        shareId: snapshot.shareId,
        title: snapshot.title,
        messages: snapshot.messages,
        speakerChips: snapshot.speakerChips,
        metadata: snapshot.metadata,
        viewCount: (snapshot.viewCount || 0) + 1,
        likeCount,
        createdAt: snapshot.createdAt,
        authorId: snapshot.authorId,
        authorNickname,
        // 🛡️ V537: 익명화 소환 시스템 필드
        isAnonymized: snapshot.isAnonymized || false,
        storyTemplate: snapshot.storyTemplate || null,
        characterMetadata: snapshot.characterMetadata || null,
      });
      
    } catch (error: any) {
      console.error('[❌ SHARE] 스냅샷 조회 실패:', error);
      res.status(500).json({ message: '스냅샷 조회 중 오류가 발생했습니다.' });
    }
  });
  
  // 📊 POST /api/share/:shareId/view - 조회수 기록 (24시간 중복 방지 + 작가 자가조회 제외)
  app.post('/api/share/:shareId/view', async (req, res) => {
    try {
      const { shareId } = req.params;
      const { visitorUuid } = req.body;
      
      if (!visitorUuid) {
        return res.status(400).json({ message: 'visitorUuid is required' });
      }
      
      // 스냅샷 조회
      const [snapshot] = await db
        .select()
        .from(shareSnapshots)
        .where(eq(shareSnapshots.shareId, shareId))
        .limit(1);
      
      if (!snapshot) {
        return res.status(404).json({ message: '공유된 대화를 찾을 수 없습니다.' });
      }
      
      // 작가 자가조회 체크
      if (snapshot.authorId === visitorUuid) {
        console.log('[📊 VIEW] 작가 자가조회 제외:', { shareId, visitorUuid });
        return res.json({ success: true, counted: false, reason: 'self_view' });
      }
      
      // 24시간 전 시간 계산
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      
      // 24시간이 지난 이 사용자의 view 기록 삭제 (롤링 윈도우)
      await db.delete(summonReactions)
        .where(
          and(
            eq(summonReactions.shareId, shareId),
            eq(summonReactions.visitorUuid, visitorUuid),
            eq(summonReactions.reactionType, 'view'),
            lt(summonReactions.createdAt, twentyFourHoursAgo)
          )
        );
      
      // 24시간 내 중복 조회 체크 (unique index가 중복을 방지함)
      try {
        await db.insert(summonReactions).values({
          shareId,
          visitorUuid,
          reactionType: 'view',
        });
        
        // 조회수 증가
        await db
          .update(shareSnapshots)
          .set({ viewCount: sql`${shareSnapshots.viewCount} + 1` })
          .where(eq(shareSnapshots.shareId, shareId));
        
        // 작가 totalViews 증가
        if (snapshot.authorId) {
          await db.update(summonAuthors)
            .set({ 
              totalViews: sql`${summonAuthors.totalViews} + 1`,
              lastActiveAt: new Date()
            })
            .where(eq(summonAuthors.uuid, snapshot.authorId));
        }
        
        console.log('[📊 VIEW] 조회수 증가:', { shareId, visitorUuid });
        return res.json({ success: true, counted: true });
        
      } catch (err: any) {
        // 중복 키 에러 (unique index violation) - 24시간 내 이미 조회한 경우
        if (err.code === '23505') {
          console.log('[📊 VIEW] 24시간 내 중복 조회:', { shareId, visitorUuid });
          return res.json({ success: true, counted: false, reason: 'duplicate' });
        }
        throw err;
      }
      
    } catch (error: any) {
      console.error('[❌ VIEW] 조회수 기록 실패:', error);
      res.status(500).json({ message: '조회수 기록 중 오류가 발생했습니다.' });
    }
  });
  
  // ❤️ POST /api/share/:shareId/like - 좋아요 토글 (24시간 중복 방지 + 작가 자가좋아요 제외)
  app.post('/api/share/:shareId/like', async (req, res) => {
    try {
      const { shareId } = req.params;
      const { visitorUuid } = req.body;
      
      if (!visitorUuid) {
        return res.status(400).json({ message: 'visitorUuid is required' });
      }
      
      // 스냅샷 조회
      const [snapshot] = await db
        .select()
        .from(shareSnapshots)
        .where(eq(shareSnapshots.shareId, shareId))
        .limit(1);
      
      if (!snapshot) {
        return res.status(404).json({ message: '공유된 대화를 찾을 수 없습니다.' });
      }
      
      // 작가 자가좋아요 체크
      if (snapshot.authorId === visitorUuid) {
        console.log('[❤️ LIKE] 작가 자가좋아요 제외:', { shareId, visitorUuid });
        return res.json({ success: true, counted: false, reason: 'self_like' });
      }
      
      // 기존 좋아요 확인
      const [existingLike] = await db
        .select()
        .from(summonReactions)
        .where(
          and(
            eq(summonReactions.shareId, shareId),
            eq(summonReactions.visitorUuid, visitorUuid),
            eq(summonReactions.reactionType, 'like')
          )
        )
        .limit(1);
      
      let isLiked: boolean;
      let newLikeCount: number;
      
      if (existingLike) {
        // 좋아요 취소
        await db.delete(summonReactions).where(eq(summonReactions.id, existingLike.id));
        newLikeCount = Math.max(0, (snapshot.likeCount || 0) - 1);
        await db
          .update(shareSnapshots)
          .set({ likeCount: newLikeCount })
          .where(eq(shareSnapshots.shareId, shareId));
        
        // 작가 totalLikes 감소
        if (snapshot.authorId) {
          await db.update(summonAuthors)
            .set({ 
              totalLikes: sql`GREATEST(0, ${summonAuthors.totalLikes} - 1)`,
              lastActiveAt: new Date()
            })
            .where(eq(summonAuthors.uuid, snapshot.authorId));
        }
        
        isLiked = false;
        console.log('[💔 UNLIKE] 좋아요 취소:', { shareId, newLikeCount });
      } else {
        // 좋아요 추가
        await db.insert(summonReactions).values({
          shareId,
          visitorUuid,
          reactionType: 'like',
        });
        newLikeCount = (snapshot.likeCount || 0) + 1;
        await db
          .update(shareSnapshots)
          .set({ likeCount: newLikeCount })
          .where(eq(shareSnapshots.shareId, shareId));
        
        // 작가 totalLikes 증가
        if (snapshot.authorId) {
          await db.update(summonAuthors)
            .set({ 
              totalLikes: sql`${summonAuthors.totalLikes} + 1`,
              lastActiveAt: new Date()
            })
            .where(eq(summonAuthors.uuid, snapshot.authorId));
        }
        
        isLiked = true;
        console.log('[❤️ LIKE] 좋아요 추가:', { shareId, newLikeCount });
      }
      
      res.json({
        success: true,
        isLiked,
        likeCount: newLikeCount,
      });
      
    } catch (error: any) {
      console.error('[❌ LIKE] 좋아요 처리 실패:', error);
      res.status(500).json({ message: '좋아요 처리 중 오류가 발생했습니다.' });
    }
  });
  
  // 📊 GET /api/share/:shareId/reaction-status - 현재 사용자의 반응 상태 조회
  app.get('/api/share/:shareId/reaction-status', async (req, res) => {
    try {
      const { shareId } = req.params;
      const visitorUuid = req.query.visitorUuid as string;
      
      if (!visitorUuid) {
        return res.status(400).json({ message: 'visitorUuid is required' });
      }
      
      // 좋아요 상태 확인
      const [existingLike] = await db
        .select()
        .from(summonReactions)
        .where(
          and(
            eq(summonReactions.shareId, shareId),
            eq(summonReactions.visitorUuid, visitorUuid),
            eq(summonReactions.reactionType, 'like')
          )
        )
        .limit(1);
      
      res.json({
        isLiked: !!existingLike,
      });
      
    } catch (error: any) {
      console.error('[❌ REACTION] 반응 상태 조회 실패:', error);
      res.status(500).json({ message: '반응 상태 조회 중 오류가 발생했습니다.' });
    }
  });
  
  // 🛡️ V541: POST /api/share/log-share-action - 공유 액션 로깅
  app.post('/api/share/log-share-action', async (req, res) => {
    try {
      const { shareId, action, consentTimestamp, anonymizationConfirmed, responsibilityConfirmed } = req.body;
      
      console.log('[🛡️ V541] 공유 액션 로깅:', { 
        shareId, 
        action, 
        consentTimestamp,
        anonymizationConfirmed,
        responsibilityConfirmed 
      });

      // ai_usage_logs에 공유 로그 기록
      await db.insert(aiUsageLogs).values({
        sessionId: shareId,
        sceneNumber: 0, // 공유 액션 표시
        developmentMode: `share_${action}`,
        inputCharCount: 0,
        outputTokenCount: 0,
        totalPromptLength: 0,
        adultContent: false,
        genre: 'share_action',
        model: 'safe_share_v541',
        latencyMs: 0,
      });

      res.json({ success: true, logged: true });
    } catch (error: any) {
      console.error('[❌ V541] 공유 로깅 실패:', error);
      res.status(500).json({ message: '로깅 중 오류가 발생했습니다.' });
    }
  });
  
  // 🔒 V260: PATCH /api/share/:shareId/toggle-public - 공유 ON/OFF 토글
  app.patch('/api/share/:shareId/toggle-public', async (req, res) => {
    try {
      const { shareId } = req.params;
      const { authorId, isPublic } = req.body;
      
      if (!authorId) {
        return res.status(400).json({ message: 'authorId is required' });
      }
      
      if (typeof isPublic !== 'boolean') {
        return res.status(400).json({ message: 'isPublic must be a boolean' });
      }
      
      console.log('[🔒 V260] 공유 상태 토글 요청:', { shareId, authorId, isPublic });
      
      // 스냅샷 조회 및 권한 확인
      const [snapshot] = await db
        .select()
        .from(shareSnapshots)
        .where(eq(shareSnapshots.shareId, shareId))
        .limit(1);
      
      if (!snapshot) {
        return res.status(404).json({ message: '스냅샷을 찾을 수 없습니다.' });
      }
      
      // 작성자 확인
      if (snapshot.authorId !== authorId) {
        return res.status(403).json({ message: '이 콘텐츠를 수정할 권한이 없습니다.' });
      }
      
      // 공유 상태 업데이트
      await db
        .update(shareSnapshots)
        .set({ isPublic })
        .where(eq(shareSnapshots.shareId, shareId));
      
      console.log('[✅ V260] 공유 상태 변경 완료:', { shareId, isPublic });
      
      res.json({
        success: true,
        isPublic,
      });
      
    } catch (error: any) {
      console.error('[❌ V260] 공유 상태 토글 실패:', error);
      res.status(500).json({ message: '공유 상태 변경 중 오류가 발생했습니다.' });
    }
  });
  
  // ❤️ POST /api/messages/:messageId/like - 메시지 좋아요 토글
  app.post('/api/messages/:messageId/like', async (req, res) => {
    try {
      const messageId = parseInt(req.params.messageId);
      const { sessionId } = req.body;
      
      if (!sessionId) {
        return res.status(400).json({ message: 'sessionId is required' });
      }
      
      console.log('[❤️ LIKE] 좋아요 토글 요청:', { messageId, sessionId });
      
      // 1. 메시지 조회
      const [message] = await db
        .select()
        .from(groupChatMessages)
        .where(eq(groupChatMessages.id, messageId))
        .limit(1);
        
      if (!message) {
        return res.status(404).json({ message: '메시지를 찾을 수 없습니다.' });
      }
      
      // 2. 기존 좋아요 확인
      const [existingLike] = await db
        .select()
        .from(messageLikes)
        .where(
          and(
            eq(messageLikes.messageId, messageId),
            eq(messageLikes.sessionId, sessionId)
          )
        )
        .limit(1);
      
      let isLiked: boolean;
      let newLikeCount: number;
      
      if (existingLike) {
        // 3a. 좋아요 취소
        await db.delete(messageLikes).where(eq(messageLikes.id, existingLike.id));
        newLikeCount = Math.max(0, (message.likeCount || 0) - 1);
        await db
          .update(groupChatMessages)
          .set({ likeCount: newLikeCount })
          .where(eq(groupChatMessages.id, messageId));
        isLiked = false;
        console.log('[💔 UNLIKE] 좋아요 취소:', { messageId, newLikeCount });
      } else {
        // 3b. 좋아요 추가
        await db.insert(messageLikes).values({
          messageId,
          sessionId,
          agentName: message.agentName,
        });
        newLikeCount = (message.likeCount || 0) + 1;
        await db
          .update(groupChatMessages)
          .set({ likeCount: newLikeCount })
          .where(eq(groupChatMessages.id, messageId));
        isLiked = true;
        console.log('[❤️ LIKED] 좋아요 추가:', { messageId, newLikeCount });
      }
      
      res.json({ 
        success: true, 
        isLiked, 
        likeCount: newLikeCount,
        messageId 
      });
      
    } catch (error: any) {
      console.error('[❌ LIKE] 좋아요 처리 실패:', error);
      res.status(500).json({ message: '좋아요 처리 중 오류가 발생했습니다.' });
    }
  });
  
  // ❤️ GET /api/characters/:agentName/total-likes - 캐릭터 누적 좋아요 조회
  app.get('/api/characters/:agentName/total-likes', async (req, res) => {
    try {
      const { agentName } = req.params;
      
      // messageLikes 테이블에서 해당 캐릭터의 총 좋아요 수 계산
      const [result] = await db
        .select({ totalLikes: sql<number>`count(*)` })
        .from(messageLikes)
        .where(eq(messageLikes.agentName, agentName));
      
      res.json({ 
        agentName, 
        totalLikes: result?.totalLikes || 0 
      });
      
    } catch (error: any) {
      console.error('[❌ TOTAL LIKES] 조회 실패:', error);
      res.status(500).json({ message: '누적 좋아요 조회 실패' });
    }
  });
  
  // ❤️ GET /api/messages/likes-status - 다수 메시지의 좋아요 상태 조회
  app.get('/api/messages/likes-status', async (req, res) => {
    try {
      const { messageIds, sessionId } = req.query;
      
      if (!messageIds || !sessionId) {
        return res.status(400).json({ message: 'messageIds and sessionId required' });
      }
      
      const ids = (messageIds as string).split(',').map(id => parseInt(id)).filter(id => !isNaN(id));
      
      if (ids.length === 0) {
        return res.json({ likes: {} });
      }
      
      // 해당 세션의 좋아요 목록 조회
      const userLikes = await db
        .select({ messageId: messageLikes.messageId })
        .from(messageLikes)
        .where(
          and(
            eq(messageLikes.sessionId, sessionId as string),
            sql`${messageLikes.messageId} IN (${sql.join(ids.map(id => sql`${id}`), sql`, `)})`
          )
        );
      
      const likedMessageIds = new Set(userLikes.map(l => l.messageId));
      
      // 결과 맵 생성
      const likes: Record<number, boolean> = {};
      ids.forEach(id => {
        likes[id] = likedMessageIds.has(id);
      });
      
      res.json({ likes });
      
    } catch (error: any) {
      console.error('[❌ LIKES STATUS] 조회 실패:', error);
      res.status(500).json({ message: '좋아요 상태 조회 실패' });
    }
  });
  
  // 🔐 POST /api/embed/:embedCode/session - Guest 세션 생성 (매번 새 채팅방 생성)
  app.post('/api/embed/:embedCode/session', async (req, res) => {
    try {
      const { embedCode } = req.params;
      const { timezone, screenWidth, screenHeight, referrer, requestStartTime } = req.body;
      const origin = req.headers.origin || req.headers.referer;
      
      // 네트워크 지연 계산 (서버 수신 시간 - 클라이언트 요청 시작 시간)
      const networkLatency = requestStartTime ? Math.max(0, Date.now() - requestStartTime) : null;
      
      console.log('[🎭 GUEST SESSION] 세션 생성 요청:', { 
        embedCode, 
        origin, 
        timezone,
        screenResolution: `${screenWidth}x${screenHeight}`,
        networkLatency: networkLatency ? `${networkLatency}ms` : 'N/A'
      });
      
      // 1. embedCode로 템플릿 채팅방 조회
      const templateChat = await storage.getGroupChatByEmbedCode(embedCode);
      if (!templateChat) {
        return res.status(404).json({ message: '채팅방 템플릿을 찾을 수 없습니다.' });
      }
      
      // 2. CallNAsk 모드 확인
      if (!templateChat.callnaskEnabled) {
        return res.status(403).json({ message: 'CallNAsk 모드가 비활성화되어 있습니다.' });
      }
      
      // 3. Origin validation
      const allowedDomains = templateChat.allowedDomains as string[] | null;
      if (!validateOrigin(origin, allowedDomains)) {
        console.log('[🔐 ORIGIN BLOCKED]', { origin, allowedDomains });
        return res.status(403).json({ message: '허용되지 않은 도메인입니다.' });
      }
      
      // 4. 🔍 이미 복제된 채팅방인지 확인 (isCallnaskTemplate=false면 복제본)
      let targetGroupChat;
      if (templateChat.isCallnaskTemplate === false) {
        // 이미 Clone API로 복제된 채팅방 → 새로 생성하지 않고 그대로 사용
        console.log('[♻️ REUSE] 이미 복제된 채팅방 사용:', { id: templateChat.id, title: templateChat.title });
        
        // 🎯 CallNAsk는 무조건 Gemini 2.5 Flash 사용 - 기존 채팅방도 강제 업데이트
        if (templateChat.provider !== 'gemini' || templateChat.model !== 'gemini-2.5-flash') {
          console.log('[🔧 PROVIDER FIX] CallNAsk 채팅방 provider 강제 업데이트:', { 
            before: { provider: templateChat.provider, model: templateChat.model },
            after: { provider: 'gemini', model: 'gemini-2.5-flash' }
          });
          await storage.updateGroupChat(templateChat.id, {
            provider: 'gemini',
            model: 'gemini-2.5-flash',
          });
          
          // 업데이트된 채팅방 다시 조회
          const updated = await storage.getGroupChatById(templateChat.id);
          targetGroupChat = updated!;
        } else {
          targetGroupChat = templateChat;
        }
      } else {
        // 템플릿 채팅방 → 새로운 채팅방 생성
        // 🛡️ V62.0 BLOCK C (수정): 클론은 embed_code = NULL 유지 (unique constraint)
        // guest_sessions.embed_code로 검증하므로 클론에 embedCode 불필요
        targetGroupChat = await storage.createGroupChat({
          title: `${templateChat.title || 'CallNAsk'} - ${new Date().toLocaleString('ko-KR')}`,
          description: templateChat.description,
          createdBy: 'guest',
          callnaskEnabled: true,
          embedEnabled: false, // 새로 만든 채팅방은 embed 비활성화
          embedCode: null, // 🛡️ V62.0: 클론은 NULL (unique constraint + session으로 검증)
          allowedDomains: templateChat.allowedDomains,
          callnaskConfig: templateChat.callnaskConfig,
          // 🎯 CallNAsk는 무조건 Gemini 2.5 Flash 사용 (사용자 요구사항)
          provider: 'gemini',
          model: 'gemini-2.5-flash',
          temperature: templateChat.temperature ?? 0.35,
        });
        
        console.log('[🆕 NEW ROOM] 새 채팅방 생성:', { id: targetGroupChat.id, title: targetGroupChat.title, templateEmbedCode: embedCode });
      }
      
      // 5. User-Agent 파싱
      const userAgent = req.headers['user-agent'] || '';
      const parser = new UAParser(userAgent);
      const uaResult = parser.getResult();
      
      // 6. IP 주소 수집
      const ipAddress = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() 
                        || req.socket.remoteAddress 
                        || '';
      
      // 7. Guest Token 생성
      const guestToken = generateGuestToken();
      const now = new Date();
      const expiresAt = new Date(now.getTime() + GUEST_TOKEN_EXPIRY_MS);
      
      // 8. users 테이블에 guest user 생성 (conversations FK 제약 조건 충족용)
      await db.insert(users).values({
        id: guestToken,
        username: `Guest #${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        password: '', // Guest는 비밀번호 불필요
        role: 'user',
      }).onConflictDoNothing(); // 이미 존재하면 무시
      
      // 9. DB에 Guest Session 저장
      const [savedSession] = await db.insert(guestSessions).values({
        token: guestToken,
        embedCode,
        groupChatId: targetGroupChat.id,
        origin: origin || '',
        ipAddress,
        userAgent,
        deviceType: uaResult.device.type || 'desktop',
        browser: uaResult.browser.name || 'Unknown',
        browserVersion: uaResult.browser.version || '',
        os: uaResult.os.name || 'Unknown',
        osVersion: uaResult.os.version || '',
        timezone: timezone || 'UTC',
        screenWidth: screenWidth || null,
        screenHeight: screenHeight || null,
        referrer: referrer || null,
        networkLatency: networkLatency || null,
        expiresAt,
        selectedAgents: [],
      }).returning();
      
      console.log('[✅ GUEST SESSION] 생성 완료:', {
        sessionId: savedSession.id,
        userNumber: savedSession.userNumber,
        token: guestToken,
        groupChatId: targetGroupChat.id,
        device: `${uaResult.device.type || 'desktop'} / ${uaResult.browser.name} / ${uaResult.os.name}`,
        expiresIn: '24시간',
      });
      
      // 10. Analytics 이벤트 기록
      await db.insert(guestAnalytics).values({
        sessionId: savedSession.id,
        eventType: 'session_created',
        eventData: {
          ipAddress,
          deviceType: savedSession.deviceType,
          browser: savedSession.browser,
          os: savedSession.os,
          timezone,
        },
      });
      
      res.json({
        token: guestToken,
        expiresAt: expiresAt.getTime(),
        groupChatId: targetGroupChat.id,
        title: targetGroupChat.title || '채팅방',
        userNumber: savedSession.userNumber,
      });
      
    } catch (error: any) {
      console.error('[❌ GUEST SESSION] 생성 실패:', error);
      res.status(500).json({ message: 'Guest 세션 생성 중 오류가 발생했습니다.' });
    }
  });
  
  // 🔍 GET /api/embed/:embedCode - CallNAsk 채팅방 정보 조회 (인증 불필요)
  app.get('/api/embed/:embedCode', async (req, res) => {
    try {
      const { embedCode } = req.params;
      
      const groupChat = await storage.getGroupChatByEmbedCode(embedCode);
      if (!groupChat) {
        return res.status(404).json({ message: '채팅방을 찾을 수 없습니다.' });
      }
      
      if (!groupChat.callnaskEnabled || !groupChat.embedEnabled) {
        return res.status(403).json({ message: 'CallNAsk 모드가 비활성화되어 있습니다.' });
      }
      
      // 공개 정보만 반환 (보안)
      res.json({
        id: groupChat.id,
        title: groupChat.title || '채팅방',
        callnaskConfig: groupChat.callnaskConfig || { maxAgents: 5 },
        provider: groupChat.provider,
        model: groupChat.model,
      });
      
    } catch (error: any) {
      console.error('[❌ CALLNASK INFO] 조회 실패:', error);
      res.status(500).json({ message: '채팅방 정보 조회 중 오류가 발생했습니다.' });
    }
  });
  
  // 🤖 GET /api/embed/:embedCode/agents - CallNAsk 공개 에이전트 목록 조회
  app.get('/api/embed/:embedCode/agents', async (req, res) => {
    try {
      const { embedCode } = req.params;
      const authHeader = req.headers.authorization;
      const guestToken = authHeader?.replace('Bearer ', '');
      
      // Guest token 검증
      const validation = await validateGuestSession(guestToken || '', embedCode);
      if (!validation.valid) {
        return res.status(401).json({ message: validation.error });
      }
      const guestSession = validation.session!
      
      // 공개 에이전트 목록 조회
      const allAgents = await storage.getAllAgents();
      const publicAgents = allAgents.filter((agent: any) => agent.visibility === 'public');
      
      // callnaskConfig의 allowedCategories 필터링
      const groupChat = await storage.getGroupChatByEmbedCode(embedCode);
      const callnaskConfig = groupChat?.callnaskConfig as any;
      
      let filteredPublicAgents = publicAgents;
      if (callnaskConfig?.allowedCategories && callnaskConfig.allowedCategories.length > 0) {
        filteredPublicAgents = publicAgents.filter((agent: any) => 
          callnaskConfig.allowedCategories.includes(agent.upperCategory) ||
          callnaskConfig.allowedCategories.includes(agent.lowerCategory)
        );
      }
      
      // CallNAsk 캐릭터 추가 (선택된 것만, 안전하게 접근)
      // 디자인: callnaskEnabled=true면 CallNAsk 기능이 활성화된 것이므로
      // 사용자가 생성한 캐릭터는 allowedCategories와 무관하게 허용
      // (호스트가 CallNAsk를 활성화했다면 사용자 생성 캐릭터를 허용하겠다는 의도)
      const selectedAgentIds = guestSession?.selectedAgents || [];
      const callnaskCharacters = selectedAgentIds.length > 0 && groupChat?.callnaskEnabled
        ? allAgents.filter((agent: any) => 
            agent.category === 'CallNAsk' && selectedAgentIds.includes(agent.id)
          )
        : [];
      
      // 중복 제거 후 합치기 (ID 기준)
      const agentMap = new Map();
      [...filteredPublicAgents, ...callnaskCharacters].forEach((agent: any) => {
        if (!agentMap.has(agent.id)) {
          agentMap.set(agent.id, agent);
        }
      });
      const filteredAgents = Array.from(agentMap.values());
      
      // 에이전트 정보 간소화 (필요한 정보만)
      const agents = filteredAgents.map((agent: any) => ({
        id: agent.id,
        name: agent.name,
        icon: agent.icon,
        backgroundColor: agent.backgroundColor,
        description: agent.description,
        upperCategory: agent.upperCategory,
        lowerCategory: agent.lowerCategory,
      }));
      
      res.json({
        agents,
        selectedAgents: guestSession.selectedAgents,
        maxAgents: callnaskConfig?.maxAgents || 5,
      });
      
    } catch (error: any) {
      console.error('[❌ CALLNASK AGENTS] 조회 실패:', error);
      res.status(500).json({ message: '에이전트 목록 조회 중 오류가 발생했습니다.' });
    }
  });
  
  // ✨ POST /api/embed/:embedCode/agents - CallNAsk 에이전트 선택/해제
  app.post('/api/embed/:embedCode/agents', async (req, res) => {
    try {
      const { embedCode } = req.params;
      const { agentId, action } = req.body; // action: 'add' | 'remove'
      const authHeader = req.headers.authorization;
      const guestToken = authHeader?.replace('Bearer ', '');
      
      // Guest token 검증
      const validation = await validateGuestSession(guestToken || '', embedCode);
      if (!validation.valid) {
        return res.status(401).json({ message: validation.error });
      }
      const guestSession = validation.session!;
      
      // callnaskConfig에서 maxAgents 확인
      const groupChat = await storage.getGroupChatByEmbedCode(embedCode);
      const callnaskConfig = groupChat?.callnaskConfig as any;
      const maxAgents = callnaskConfig?.maxAgents || 5;
      
      let updatedAgents = guestSession.selectedAgents || [];
      
      if (action === 'add') {
        // 이미 선택되어 있는지 확인
        if (updatedAgents.includes(agentId)) {
          return res.status(400).json({ message: '이미 선택된 에이전트입니다.' });
        }
        
        // 최대 개수 확인
        if (updatedAgents.length >= maxAgents) {
          return res.status(400).json({ 
            message: `최대 ${maxAgents}명까지만 선택할 수 있습니다.` 
          });
        }
        
        // 에이전트 추가
        updatedAgents = [...updatedAgents, agentId];
        console.log(`[✅ AGENT ADD] Guest ${guestToken!.slice(0, 20)}... 에이전트 ${agentId} 추가`);
        
        // Analytics 기록
        await db.insert(guestAnalytics).values({
          sessionId: guestSession.id,
          eventType: 'character_added',
          eventData: { agentId },
        });
        
      } else if (action === 'remove') {
        // 에이전트 제거
        updatedAgents = updatedAgents.filter((id: number) => id !== agentId);
        console.log(`[➖ AGENT REMOVE] Guest ${guestToken!.slice(0, 20)}... 에이전트 ${agentId} 제거`);
        
        // Analytics 기록
        await db.insert(guestAnalytics).values({
          sessionId: guestSession.id,
          eventType: 'character_removed',
          eventData: { agentId },
        });
      } else {
        return res.status(400).json({ message: 'Invalid action. Use "add" or "remove".' });
      }
      
      // DB 업데이트 (캐릭터 전환 횟수 증가)
      await db
        .update(guestSessions)
        .set({ 
          selectedAgents: updatedAgents,
          characterSwitchCount: (guestSession.characterSwitchCount || 0) + 1,
        })
        .where(eq(guestSessions.token, guestToken!));
      
      res.json({
        selectedAgentIds: updatedAgents,
        maxAgents,
      });
      
    } catch (error: any) {
      console.error('[❌ CALLNASK AGENT SELECT] 실패:', error);
      res.status(500).json({ message: '에이전트 선택/해제 중 오류가 발생했습니다.' });
    }
  });
  
  // 🔍 캐시: 인물 후보 검색 결과 (60초 TTL)
  const disambiguationCache = new Map<string, { data: any; expiresAt: number }>();
  
  // 🔎 POST /api/embed/:embedCode/disambiguate - 인물 후보 검색
  app.post('/api/embed/:embedCode/disambiguate', async (req, res) => {
    try {
      const { embedCode } = req.params;
      const { characterName } = req.body;
      const authHeader = req.headers.authorization;
      const guestToken = authHeader?.replace('Bearer ', '');
      
      // Validation
      const validation = await validateGuestSession(guestToken || '');
      if (!validation.valid) {
        return res.status(401).json({ message: validation.error });
      }
      const guestSession = validation.session!;
      
      if (!characterName || typeof characterName !== 'string' || !characterName.trim()) {
        return res.status(400).json({ message: '유효한 캐릭터 이름이 필요합니다.' });
      }
      
      const cacheKey = `${embedCode}:${characterName.trim().toLowerCase()}`;
      const cached = disambiguationCache.get(cacheKey);
      
      // 캐시 확인 (60초)
      if (cached && cached.expiresAt > Date.now()) {
        console.log(`[💾 CACHE HIT] 인물 검색 캐시 사용: ${characterName}`);
        return res.json(cached.data);
      }
      
      console.log(`[🔎 DISAMBIGUATE] 인물 검색 시작: ${characterName}`);
      
      // 🎯 1단계: DB 정규화 검색 - 호칭/직책 제거 후 검색
      const trimmedName = characterName.trim();
      const normalizedInput = normalizeCharacterName(trimmedName);
      
      // 모든 CallNAsk 캐릭터 가져오기 (활성화된 것만)
      const allCallnaskAgents = await db
        .select()
        .from(agents)
        .where(
          and(
            eq(agents.category, 'CallNAsk'),
            eq(agents.isActive, true),
            eq(agents.visibility, 'public')
          )
        )
        .limit(100);
      
      // 정규화 기반 필터링
      let existingAgents = allCallnaskAgents.filter(agent => 
        isSimilarName(agent.name, trimmedName)
      );
      
      if (existingAgents.length > 0) {
        console.log(`[✅ DB 정규화 검색] "${trimmedName}" (정규화: "${normalizedInput}") → ${existingAgents.length}명 발견: ${existingAgents.map(a => a.name).join(', ')}`);
      } else {
        console.log(`[❌ DB 정규화 검색] "${trimmedName}" (정규화: "${normalizedInput}") → 일치 없음`);
      }
      
      // 최대 10명으로 제한
      existingAgents = existingAgents.slice(0, 10);
      
      // DB 결과를 후보 형식으로 변환
      const dbCandidates = existingAgents.map(agent => ({
        dbId: agent.id, // DB ID 포함 (병합 시 필요)
        fullName: agent.name,
        primaryDescriptor: agent.description || `${agent.name}에 대한 설명`,
        notability: 10,
        confidence: agent.name.toLowerCase() === trimmedName.toLowerCase() ? 1.0 : 0.8,
        isUnique: false, // 항상 Gemini 결과와 병합하므로 false
        source: 'db' as const,
      }));
      
      console.log(`[🤖 GEMINI API] DB 결과 ${dbCandidates.length}명 + AI 검색 병합: ${trimmedName}`);
      
      // 언어 감지
      const isKorean = /[ㄱ-ㅎ|ㅏ-ㅣ|가-힣]/.test(characterName.trim());
      
      // DB 후보 목록을 프롬프트에 포함 (ID 포함)
      const dbCandidatesWithId = existingAgents.map((agent, idx) => ({
        dbId: agent.id,
        fullName: agent.name,
        primaryDescriptor: agent.description || `${agent.name}에 대한 설명`,
        listIndex: idx + 1,
      }));
      
      const dbCandidatesList = dbCandidatesWithId.length > 0
        ? dbCandidatesWithId.map(c => `[DB ID: ${c.dbId}] ${c.listIndex}. ${c.fullName}: ${c.primaryDescriptor}`).join('\n')
        : '(DB에 일치하는 인물 없음)';
      
      const prompt = isKorean
        ? `"${characterName.trim()}"을(를) 검색하여 유명 인물 목록을 생성하세요.

**🚨 중요 규칙:**
${dbCandidatesWithId.length > 0 ? `
1. **DB에 이미 있는 인물:**
${dbCandidatesList}

2. **위 DB 인물이 있으면:**
   - 그 사람과 **동일 인물이면 절대 중복 추가 금지**
   - 동명이인(완전히 다른 사람)만 추가 가능
   - 예: DB에 "김건희 (영부인)"이 있으면, 같은 김건희를 다시 반환하지 마세요
` : ''}
3. **역할극 가능한 인물만** (정치인, 예술가, 과학자 등)

**JSON 배열 반환:**
[
  {
    "fullName": "전체 이름 (예: 도널드 트럼프)",
    "primaryDescriptor": "주요 경력 및 배경을 자세히 작성 (예: 제45대 미국 대통령 (2017-2021), 트럼프 오거니제이션 회장, 리얼리티 TV 진행자, 부동산 재벌. 뉴욕 출신, 와튼 스쿨 졸업)",
    "notability": 1-10 사이의 인지도 점수,
    "confidence": 0-1 사이의 매칭 정확도,
    "isUnique": 이 이름이 유일한 고유 인물을 가리키면 true, 여러 후보가 있으면 false
  }
]

규칙:
- 대중적 인지도가 높은 순서로 정렬
- primaryDescriptor에는 주요 직책, 경력, 대표 업적 등을 간결하게 포함 (1-2문장)
- confidence는 입력된 이름이 해당 인물을 정확히 가리킬 확률
- "${characterName.trim()}"이 명확히 특정 인물 1명만을 가리키면 첫 번째 항목의 isUnique=true
- 여러 후보가 있거나 애매하면 모든 항목의 isUnique=false
- **중요: 동일 인물은 반드시 한 번만 포함하세요**
- **한 사람의 여러 역할은 하나의 primaryDescriptor로 통합하세요**
- 동명이인(완전히 다른 사람)만 별도 항목으로 포함
- **역할극에 부적합한 인물은 제외** (일반인, 범죄자만 유명한 인물, 논란만 있는 인물 등)
- **CRITICAL: fullName은 반드시 한글로만 작성** (영어 표기 절대 금지, 예: "도널드 트럼프" ⭐ / "Donald Trump" ❌)
- 유효한 JSON 배열만 반환, 추가 텍스트 없음`
        : `Search "${characterName.trim()}" and generate a list of famous people.

**🚨 Important Rules:**
${dbCandidatesWithId.length > 0 ? `
1. **People already in DB:**
${dbCandidatesList}

2. **If the DB person exists:**
   - **NEVER duplicate** if same real-world entity
   - Only add namesakes (completely different people)
   - Example: If DB has "Kim Gun-hee (First Lady)", don't return the same Kim Gun-hee again
` : ''}
3. **Role-playable people only** (politicians, artists, scientists, etc.)

**Return JSON array:**
[
  {
    "fullName": "Full name (e.g., Donald Trump)",
    "primaryDescriptor": "Detailed career and background (e.g., 45th President of the United States (2017-2021), Chairman of The Trump Organization, reality TV host, real estate magnate. Born in New York, Wharton School graduate)",
    "notability": Recognition score 1-10,
    "confidence": Matching accuracy 0-1,
    "isUnique": true if this name uniquely identifies one person, false if multiple candidates exist
  }
]

Rules:
- Sort by highest public recognition first
- primaryDescriptor should include main positions, career highlights, major achievements concisely (1-2 sentences)
- confidence = probability that "${characterName.trim()}" refers to this specific person
- Set isUnique=true for the first item ONLY if "${characterName.trim()}" clearly identifies exactly 1 person
- If multiple candidates or ambiguous, set isUnique=false for all items
- **CRITICAL: Each unique real-world person must appear ONLY ONCE**
- **Consolidate multiple roles into a single primaryDescriptor**
- Only include genuine namesakes (completely different people) as separate entries
- **Exclude people unsuitable for role-playing** (ordinary people, those only famous for crimes, purely controversial figures, etc.)
- **CRITICAL: fullName MUST be in English ONLY** (No Korean/Hangul characters, e.g., "Donald Trump" ⭐ / "도널드 트럼프" ❌)
- Return only valid JSON array, no additional text`;
      
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
      const model = genAI.getGenerativeModel({ 
        model: 'gemini-2.0-flash-lite',
        generationConfig: {
          temperature: 0.3, // Lower temperature for more consistent results
          topP: 0.9,
          maxOutputTokens: 4096,
        }
      });
      
      const result = await model.generateContent(prompt);
      const responseText = result.response.text();
      
      // JSON 파싱
      let geminiCandidates;
      try {
        const jsonText = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        geminiCandidates = JSON.parse(jsonText);
        
        if (!Array.isArray(geminiCandidates)) {
          throw new Error('Expected array of candidates');
        }
      } catch (parseError) {
        console.error('[❌ DISAMBIGUATE PARSE] 파싱 실패:', responseText);
        // Gemini 파싱 실패 시 DB 결과만 반환
        if (dbCandidates.length > 0) {
          const responseData = {
            status: dbCandidates.length === 1 ? 'unique' : 'needsSelection',
            candidates: dbCandidates,
            query: trimmedName,
          };
          disambiguationCache.set(cacheKey, {
            data: responseData,
            expiresAt: Date.now() + 60000,
          });
          return res.json(responseData);
        }
        return res.status(500).json({ message: '인물 검색 중 오류가 발생했습니다.' });
      }
      
      // 🎯 DB + Gemini 결과 병합 (정보 업데이트 전략)
      // 1. 같은 인물 (정규화 이름 일치): Gemini의 더 상세한 정보로 업데이트
      // 2. 새로운 인물 (정규화 이름 다름): 추가
      const allCandidates: typeof dbCandidates = [];
      
      // DB 정규화 이름 맵 (업데이트 체크용)
      const dbNormalizedMap = new Map(
        dbCandidates.map(c => [normalizeCharacterName(c.fullName), c])
      );
      
      console.log(`[🔍 MERGE] DB 정규화 이름 목록:`, Array.from(dbNormalizedMap.keys()));
      
      // 먼저 Gemini 결과 처리 (DB와 비교하여 병합 또는 추가)
      const processedDbIds = new Set<number>();
      
      for (const geminiCandidate of geminiCandidates) {
        const geminiNormalized = normalizeCharacterName(geminiCandidate.fullName);
        const dbMatch = dbNormalizedMap.get(geminiNormalized);
        
        if (dbMatch) {
          // 같은 인물 발견: Gemini 정보 우선 (더 상세함)
          // 단, DB의 dbId는 보존 (기존 데이터 연결 유지)
          allCandidates.push({
            ...geminiCandidate,
            dbId: dbMatch.dbId, // DB ID 보존
            source: 'db_updated' as const, // 업데이트 표시
          });
          processedDbIds.add(dbMatch.dbId!);
          console.log(`[🔄 MERGE] DB 정보 업데이트: "${dbMatch.fullName}" → Gemini: "${geminiCandidate.fullName}"`);
          console.log(`  - DB 설명: ${dbMatch.primaryDescriptor?.substring(0, 50)}...`);
          console.log(`  - Gemini 설명: ${geminiCandidate.primaryDescriptor?.substring(0, 50)}...`);
        } else {
          // 새로운 인물: Gemini 추가
          allCandidates.push({
            ...geminiCandidate,
            source: 'gemini' as const,
          });
          console.log(`[✅ MERGE] 새 인물 추가: "${geminiCandidate.fullName}" (정규화: "${geminiNormalized}")`);
        }
      }
      
      // DB에만 있고 Gemini에 없는 인물 추가 (보존)
      for (const dbCandidate of dbCandidates) {
        if (!processedDbIds.has(dbCandidate.dbId!)) {
          allCandidates.push(dbCandidate);
          console.log(`[📌 MERGE] DB 전용 인물 보존: "${dbCandidate.fullName}"`);
        }
      }
      
      // 최대 20명으로 제한
      const finalCandidates = allCandidates.slice(0, 20);
      
      // 유일성 판단: DB + Gemini 병합 결과가 1명이고 유일하면 unique
      const isUnique = finalCandidates.length === 1 && finalCandidates[0].isUnique === true;
      
      const responseData = {
        status: isUnique ? 'unique' : 'needsSelection',
        candidates: finalCandidates,
        query: characterName.trim(),
      };
      
      // 캐시 저장 (60초)
      disambiguationCache.set(cacheKey, {
        data: responseData,
        expiresAt: Date.now() + 60000,
      });
      
      console.log(`[✅ DISAMBIGUATE] DB ${dbCandidates.length}명 + Gemini ${geminiCandidates.length}명 → 병합 ${finalCandidates.length}명, 유일성: ${isUnique}`);
      
      // 🎯 DB 자동 병합은 제거됨 (동명이인 보호를 위해)
      // Gemini가 UI에서만 중복을 제거하고, 실제 DB는 안전하게 유지
      // 향후 개선: 이름 + 설명 + 기타 정보를 종합적으로 비교하여 높은 신뢰도에서만 병합
      
      res.json(responseData);
      
    } catch (error: any) {
      console.error('[❌ DISAMBIGUATE] 실패:', error);
      console.error('[🔍 ERROR DETAILS] status:', error.status, 'statusText:', error.statusText, 'message:', error.message);
      
      // 429 Rate Limit 에러 처리
      // GoogleGenerativeAI SDK는 error.status에 HTTP 상태 코드를 직접 저장
      if (error.status === 429 || error.statusText === 'Too Many Requests') {
        return res.status(429).json({ 
          message: 'API 할당량이 초과되었습니다. 잠시 후 다시 시도해주세요. (1-2분 후 재시도 권장)' 
        });
      }
      
      res.status(500).json({ message: '인물 검색 중 오류가 발생했습니다.' });
    }
  });
  
  // 🔍 POST /api/embed/:embedCode/detailed-search - 4단계: 상세 정보 기반 검색
  app.post('/api/embed/:embedCode/detailed-search', async (req, res) => {
    try {
      const { embedCode } = req.params;
      const { characterName, occupation, affiliation, activePeriod } = req.body;
      const authHeader = req.headers.authorization;
      const guestToken = authHeader?.replace('Bearer ', '');
      
      // Validation
      const validation = await validateGuestSession(guestToken || '');
      if (!validation.valid) {
        return res.status(401).json({ message: validation.error });
      }
      
      if (!characterName || typeof characterName !== 'string' || !characterName.trim()) {
        return res.status(400).json({ message: '유효한 캐릭터 이름이 필요합니다.' });
      }
      
      console.log(`[🔍 DETAILED SEARCH] 상세 검색: ${characterName}`, { occupation, affiliation, activePeriod });
      
      // 🎯 1. DB 유사 후보 검색 (정규화 기반, 모든 후보 조회)
      const normalizedInput = normalizeCharacterName(characterName.trim());
      const allCallnaskAgents = await db
        .select()
        .from(agents)
        .where(
          and(
            eq(agents.category, 'CallNAsk'),
            eq(agents.isActive, true)
          )
        )
        .orderBy(agents.id); // ✅ 결정적 순서 보장
      
      const similarAgents = allCallnaskAgents.filter(agent => 
        isSimilarName(agent.name, characterName)
      );
      
      console.log(`[📊 DB CANDIDATES] ${similarAgents.length}명 유사 후보 발견`);
      
      // 🤖 2. Gemini로 상세 프로필 생성 (5+6단계 통합: Google Grounding 포함)
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
      const model = genAI.getGenerativeModel({ 
        model: 'gemini-2.0-flash-lite',
        generationConfig: {
          temperature: 0.5,
          maxOutputTokens: 2048,
        },
        // 🌐 5단계: Google Search Grounding 활성화
        tools: [{ googleSearch: {} } as any]
      });
      
      const isKorean = /[ㄱ-ㅎ|ㅏ-ㅣ|가-힣]/.test(characterName);
      
      // 상세 정보 포함 프롬프트
      const contextInfo = [
        occupation && `직업: ${occupation}`,
        affiliation && `소속: ${affiliation}`,
        activePeriod && `활동 시기: ${activePeriod}`
      ].filter(Boolean).join(', ');
      
      const prompt = isKorean
        ? `다음 인물에 대한 상세 정보를 Google 검색을 통해 확인하고 정확한 프로필을 생성하세요:

**인물:** ${characterName}
${contextInfo ? `**추가 정보:** ${contextInfo}` : ''}

${similarAgents.length > 0 ? `**DB에 있는 유사 인물:**
${similarAgents.map(a => `- ${a.name}: ${a.description || '설명 없음'}`).join('\n')}

위 인물 중 입력한 인물과 동일한 사람이 있는지 판단해주세요.` : ''}

Return in the following JSON format:
{
  "isMatch": ${similarAgents.length > 0 ? 'true/false (DB 인물과 동일 인물인지)' : 'false'},
  "matchedDbId": ${similarAgents.length > 0 ? 'DB 인물의 ID (동일 인물인 경우)' : 'null'},
  "fullName": "정확한 전체 이름 (한글)",
  "primaryDescriptor": "주요 경력 및 배경 (2-3문장, 구체적으로)",
  "confidence": 0.0-1.0 (정보의 신뢰도),
  "sources": ["출처 URL 1", "출처 URL 2"]
}

유효한 JSON만 반환하세요.`
        : `Generate a detailed profile for this person using Google Search:

**Person:** ${characterName}
${contextInfo ? `**Additional Info:** ${contextInfo}` : ''}

${similarAgents.length > 0 ? `**Similar people in DB:**
${similarAgents.map(a => `- ${a.name}: ${a.description || 'No description'}`).join('\n')}

Determine if the input person matches any of the above.` : ''}

Return JSON format:
{
  "isMatch": ${similarAgents.length > 0 ? 'true/false' : 'false'},
  "matchedDbId": ${similarAgents.length > 0 ? 'DB person ID if match' : 'null'},
  "fullName": "Full name in English",
  "primaryDescriptor": "Career and background (2-3 sentences, detailed)",
  "confidence": 0.0-1.0,
  "sources": ["Source URL 1", "Source URL 2"]
}

Return only valid JSON.`;
      
      const result = await model.generateContent(prompt);
      const responseText = result.response.text();
      
      // JSON 파싱
      let profileData;
      try {
        const jsonText = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        profileData = JSON.parse(jsonText);
      } catch (parseError) {
        console.error('[❌ DETAILED SEARCH PARSE] 파싱 실패:', responseText);
        return res.status(500).json({ message: '상세 검색 중 오류가 발생했습니다.' });
      }
      
      console.log(`[✅ DETAILED SEARCH] 완료:`, profileData);
      
      // 🎯 6단계: 동일 인물 판단 결과 반환
      res.json({
        status: profileData.isMatch ? 'matched' : 'new',
        profile: profileData,
        dbCandidates: similarAgents.map(a => ({
          id: a.id,
          name: a.name,
          description: a.description
        }))
      });
      
    } catch (error: any) {
      console.error('[❌ DETAILED SEARCH] 실패:', error);
      
      if (error.status === 429 || error.statusText === 'Too Many Requests') {
        return res.status(429).json({ 
          message: 'API 할당량이 초과되었습니다. 잠시 후 다시 시도해주세요.' 
        });
      }
      
      res.status(500).json({ message: '상세 검색 중 오류가 발생했습니다.' });
    }
  });
  
  // ✅ POST /api/embed/:embedCode/confirm-character - 선택된 인물로 캐릭터 생성
  app.post('/api/embed/:embedCode/confirm-character', async (req, res) => {
    try {
      const { embedCode } = req.params;
      const { candidate } = req.body;
      const authHeader = req.headers.authorization;
      const guestToken = authHeader?.replace('Bearer ', '');
      
      // Validation
      const validation = await validateGuestSession(guestToken || '');
      if (!validation.valid) {
        return res.status(401).json({ message: validation.error });
      }
      const guestSession = validation.session!;
      
      if (!candidate || !candidate.fullName) {
        return res.status(400).json({ message: '유효한 후보 정보가 필요합니다.' });
      }
      
      const groupChat = await storage.getGroupChatByEmbedCode(embedCode);
      if (!groupChat) {
        return res.status(404).json({ message: '채팅방을 찾을 수 없습니다.' });
      }
      
      const callnaskConfig = groupChat.callnaskConfig as any;
      const maxAgents = callnaskConfig?.maxAgents || 5;
      
      if ((guestSession.selectedAgents || []).length >= maxAgents) {
        return res.status(400).json({ 
          message: `최대 ${maxAgents}명까지만 생성할 수 있습니다.` 
        });
      }
      
      const characterName = candidate.fullName.trim();
      console.log(`[🎭 CONFIRM CHARACTER] 선택된 인물로 캐릭터 생성: ${characterName}`);
      
      // 🎯 중복 체크: 정규화 기반 검색으로 동일 인물 확인
      const allCallnaskAgents = await db
        .select()
        .from(agents)
        .where(
          and(
            eq(agents.category, 'CallNAsk'),
            eq(agents.isActive, true),
            eq(agents.visibility, 'public')
          )
        )
        .limit(100);
      
      // 정규화 기반 중복 체크
      const similarAgents = allCallnaskAgents.filter(agent => 
        isSimilarName(agent.name, characterName)
      );
      
      const existingAgent = similarAgents.length > 0 ? similarAgents[0] : null;
      
      if (existingAgent && existingAgent.name !== characterName) {
        console.log(`[🎯 유사 인물 발견] "${characterName}" → 기존 "${existingAgent.name}" 재사용`);
      }
      
      let agentToUse;
      
      if (existingAgent) {
        console.log(`[♻️ CHARACTER REUSE] 기존 캐릭터 재사용: ${existingAgent.name} (ID: ${existingAgent.id})`);
        
        // knowledgeDomain이 없으면 Gemini로 생성해서 업데이트
        if (!existingAgent.knowledgeDomain) {
          console.log(`[🧠 DOMAIN UPDATE] knowledgeDomain 생성 중: ${existingAgent.name}`);
          
          try {
            const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
            const model = genAI.getGenerativeModel({ 
              model: 'gemini-2.0-flash-lite',
              generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 300,
              }
            });
            
            const isKorean = /[ㄱ-ㅎ|ㅏ-ㅣ|가-힣]/.test(characterName);
            const domainPrompt = isKorean
              ? `"${characterName}"이(가) 전문적으로 답변할 수 있는 지식 영역을 간단히 나열하세요 (예: "투자, 경제학, 주식시장"). 이 인물이 실제로 전문성을 가진 분야만 포함하세요. 텍스트만 출력하세요.`
              : `List the knowledge domains that "${characterName}" can expertly discuss (e.g., "Investment, Economics, Stock Markets"). Only include areas where this person has real expertise. Output plain text only.`;
            
            const domainResult = await model.generateContent(domainPrompt);
            const knowledgeDomain = domainResult.response.text().trim().substring(0, 500);
            
            await db
              .update(agents)
              .set({ knowledgeDomain })
              .where(eq(agents.id, existingAgent.id));
            
            console.log(`[✅ DOMAIN UPDATE] ${knowledgeDomain}`);
            agentToUse = { ...existingAgent, knowledgeDomain };
          } catch (error) {
            console.error(`[❌ DOMAIN UPDATE] 실패:`, error);
            agentToUse = existingAgent;
          }
        } else {
          agentToUse = existingAgent;
        }
      } else {
        // Gemini API로 캐릭터 프로필 생성 (선택된 후보 정보 활용)
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
        const model = genAI.getGenerativeModel({ 
          model: 'gemini-2.0-flash-lite',
          generationConfig: {
            temperature: 0.9,
            topP: 0.95,
            maxOutputTokens: 2048,
          }
        });
        
        // 언어 감지
        const isKorean = /[ㄱ-ㅎ|ㅏ-ㅣ|가-힣]/.test(characterName);
        
        const prompt = isKorean 
          ? `챗봇 어시스턴트를 위한 간결한 캐릭터 프로필을 생성하세요.

캐릭터 이름: ${characterName}
설명: ${candidate.primaryDescriptor || ''}

Generate character profile in the following JSON format:
{
  "name": "캐릭터 이름 (최대 20자, "${characterName}" 사용)",
  "description": "간결한 1-2문장 설명 (최대 180자)",
  "personality": "간단한 성격 요약 (1-2문장)",
  "speechStyle": "대화 스타일 (1문장)",
  "knowledgeDomain": "전문 지식 영역 (예: '투자, 경제학, 주식시장', '물리학, 우주론, 상대성이론', '조선 시대 군사 전략, 해전, 리더십' 등 - 이 캐릭터가 전문적으로 답변할 수 있는 구체적 주제들)",
  "icon": "적절한 이모지 아이콘"
}

중요: 
- knowledgeDomain은 해당 인물이 실제로 전문성을 가진 분야만 포함하세요
- 텍스트 필드는 짧게 유지하고 제한 범위 내로
- 유효한 JSON만 출력하고, 추가 텍스트는 포함하지 마세요`
          : `Create a concise character profile for a chatbot assistant.

Character Name: ${characterName}
Description: ${candidate.primaryDescriptor || ''}

Generate a character profile in JSON format with:
{
  "name": "Character name (MAX 20 characters, use "${characterName}")",
  "description": "Concise 1-2 sentence description (MAX 180 characters)",
  "personality": "Brief personality summary (1-2 sentences)",
  "speechStyle": "Communication style (1 sentence)",
  "knowledgeDomain": "Area of expertise (e.g., 'Investment, Economics, Stock Markets', 'Physics, Cosmology, Relativity', 'Military Strategy, Naval Warfare, Leadership' etc - specific topics this character can expertly discuss)",
  "icon": "Appropriate emoji icon"
}

CRITICAL:
- knowledgeDomain should only include areas where this person has real expertise
- Keep text fields SHORT and within limits
- Output only valid JSON, no additional text`;
        
        const result = await model.generateContent(prompt);
        const responseText = result.response.text();
        
        // JSON 파싱
        let characterProfile;
        try {
          const jsonText = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
          characterProfile = JSON.parse(jsonText);
        } catch (parseError) {
          console.error('[❌ JSON PARSE] 파싱 실패:', responseText);
          return res.status(500).json({ message: '캐릭터 프로필 생성 중 오류가 발생했습니다.' });
        }
        
        // Type-safe validation & 필드 길이 제한
        const toSafeString = (value: any, fallback: string = ''): string => {
          if (typeof value === 'string') return value;
          if (value === null || value === undefined) return fallback;
          return String(value);
        };
        
        const safeName = toSafeString(characterProfile.name, characterName).substring(0, 20);
        const safeDescription = toSafeString(characterProfile.description, '').substring(0, 200);
        const safePersonality = toSafeString(characterProfile.personality, '친절하고 도움이 되는 성격').substring(0, 500);
        const safeSpeechStyle = toSafeString(characterProfile.speechStyle, '공손하고 친절한 말투').substring(0, 500);
        const safeKnowledgeDomain = toSafeString(characterProfile.knowledgeDomain, '일반 지식').substring(0, 500);
        const safeIcon = toSafeString(characterProfile.icon, '🤖');
        
        // 새 에이전트 생성
        agentToUse = await storage.createAgent({
          name: safeName,
          description: safeDescription,
          personality: safePersonality,
          speechStyle: safeSpeechStyle,
          knowledgeDomain: safeKnowledgeDomain,
          icon: safeIcon,
          category: 'CallNAsk',
          backgroundColor: '#' + Math.floor(Math.random()*16777215).toString(16),
          visibility: 'private',
          isActive: true,
          creatorId: 'admin',
          upperCategory: 'CallNAsk',
          lowerCategory: 'Generated',
          detailCategory: embedCode,
        });
        
        console.log(`[✅ CHARACTER GEN] 새 캐릭터 생성 완료: ${safeName} (ID: ${agentToUse.id})`);
        
        // Race condition 방지: 생성 후 다시 중복 확인
        const duplicates = await db
          .select()
          .from(agents)
          .where(
            and(
              eq(agents.category, 'CallNAsk'),
              eq(agents.name, safeName),
              eq(agents.isActive, true)
            )
          )
          .orderBy(agents.id);
        
        if (duplicates.length > 1) {
          const firstAgent = duplicates[0];
          const duplicateIds = duplicates.slice(1).map(a => a.id);
          console.log(`[⚠️ RACE CONDITION] ${duplicates.length}개 중복 감지, 첫 번째 유지: ${firstAgent.id}, 삭제: ${duplicateIds.join(', ')}`);
          
          for (const dupId of duplicateIds) {
            await db.delete(agents).where(eq(agents.id, dupId));
          }
          
          agentToUse = firstAgent;
        }
      }
      
      // 템플릿 모드: 게스트 세션의 채팅방에 에이전트 추가
      // 일반 모드: 원본 채팅방에 에이전트 추가
      const targetGroupChatId = guestSession.groupChatId || groupChat.id;
      
      // 그룹 챗에 에이전트 추가 (중복 체크)
      const existingGroupChatAgent = await db
        .select()
        .from(groupChatAgents)
        .where(
          and(
            eq(groupChatAgents.groupChatId, targetGroupChatId),
            eq(groupChatAgents.agentId, agentToUse.id)
          )
        )
        .limit(1);
      
      if (existingGroupChatAgent.length === 0) {
        await storage.addGroupChatAgent({
          groupChatId: targetGroupChatId,
          agentId: agentToUse.id,
        });
        console.log(`[➕ AGENT ADDED] 에이전트 ${agentToUse.id}를 채팅방 ${targetGroupChatId}에 추가`);
      }
      
      // 자동 선택 (중복 방지)
      const updatedAgents = guestSession.selectedAgents || [];
      if (!updatedAgents.includes(agentToUse.id)) {
        updatedAgents.push(agentToUse.id);
        
        // DB 업데이트
        await db
          .update(guestSessions)
          .set({ 
            selectedAgents: updatedAgents,
            characterSwitchCount: (guestSession.characterSwitchCount || 0) + 1,
          })
          .where(eq(guestSessions.token, guestToken!));
      }
      
      console.log(`[✅ CHARACTER READY] 캐릭터 준비 완료: ${agentToUse.name} (ID: ${agentToUse.id})`);
      
      res.json({
        agent: {
          id: agentToUse.id,
          name: agentToUse.name,
          description: agentToUse.description || '',
          icon: agentToUse.icon,
          backgroundColor: agentToUse.backgroundColor,
          category: agentToUse.category,
        },
        selectedAgentIds: updatedAgents,
      });
      
    } catch (error: any) {
      console.error('[❌ CONFIRM CHARACTER] 실패:', error);
      res.status(500).json({ message: '캐릭터 생성 중 오류가 발생했습니다.' });
    }
  });
  
  // 🔀 POST /api/embed/:embedCode/merge-characters - DB 캐릭터 통합 (중복 제거)
  app.post('/api/embed/:embedCode/merge-characters', async (req, res) => {
    try {
      const { embedCode } = req.params;
      const { sourceId, targetId } = req.body;
      const authHeader = req.headers.authorization;
      const guestToken = authHeader?.replace('Bearer ', '');
      
      // Validation
      const validation = await validateGuestSession(guestToken || '');
      if (!validation.valid) {
        return res.status(401).json({ message: validation.error });
      }
      
      // 파라미터 검증
      if (!sourceId || !targetId || typeof sourceId !== 'number' || typeof targetId !== 'number') {
        return res.status(400).json({ message: '유효한 sourceId와 targetId가 필요합니다.' });
      }
      
      if (sourceId === targetId) {
        return res.status(400).json({ message: 'sourceId와 targetId는 달라야 합니다.' });
      }
      
      console.log(`[🔀 MERGE START] sourceId: ${sourceId} → targetId: ${targetId}`);
      
      // 캐릭터 존재 확인
      const [sourceAgent, targetAgent] = await Promise.all([
        db.select().from(agents).where(eq(agents.id, sourceId)).limit(1),
        db.select().from(agents).where(eq(agents.id, targetId)).limit(1),
      ]);
      
      if (!sourceAgent.length || !targetAgent.length) {
        return res.status(404).json({ message: '캐릭터를 찾을 수 없습니다.' });
      }
      
      // 🔐 트랜잭션으로 모든 데이터 이동 (all-or-nothing)
      await db.transaction(async (tx) => {
        // 🎯 1. conversations 이동
        await tx
          .update(conversations)
          .set({ agentId: targetId })
          .where(eq(conversations.agentId, sourceId));
        console.log(`[✅ MERGE] conversations 이동 완료`);
        
        // 🎯 2. group_chat_agents 이동 (중복 제거)
        const existingGroupChats = await tx
          .select({ groupChatId: groupChatAgents.groupChatId })
          .from(groupChatAgents)
          .where(eq(groupChatAgents.agentId, targetId));
        
        const existingGroupChatIds = new Set(existingGroupChats.map(gc => gc.groupChatId));
        
        const sourceGroupChats = await tx
          .select()
          .from(groupChatAgents)
          .where(eq(groupChatAgents.agentId, sourceId));
        
        for (const gc of sourceGroupChats) {
          if (!existingGroupChatIds.has(gc.groupChatId)) {
            await tx
              .update(groupChatAgents)
              .set({ agentId: targetId })
              .where(and(
                eq(groupChatAgents.groupChatId, gc.groupChatId),
                eq(groupChatAgents.agentId, sourceId)
              ));
          } else {
            await tx
              .delete(groupChatAgents)
              .where(and(
                eq(groupChatAgents.groupChatId, gc.groupChatId),
                eq(groupChatAgents.agentId, sourceId)
              ));
          }
        }
        console.log(`[✅ MERGE] group_chat_agents 이동 완료`);
        
        // 🎯 3. group_chat_user_agent_settings 이동
        await tx
          .update(groupChatUserAgentSettings)
          .set({ agentId: targetId })
          .where(eq(groupChatUserAgentSettings.agentId, sourceId));
        console.log(`[✅ MERGE] group_chat_user_agent_settings 이동 완료`);
        
        // 🎯 4. agentStats 통합
        const [sourceStats, targetStats] = await Promise.all([
          tx.select().from(agentStats).where(eq(agentStats.agentId, sourceId)).limit(1),
          tx.select().from(agentStats).where(eq(agentStats.agentId, targetId)).limit(1),
        ]);
        
        if (sourceStats.length > 0 && targetStats.length === 0) {
          await tx
            .update(agentStats)
            .set({ agentId: targetId })
            .where(eq(agentStats.agentId, sourceId));
        } else if (sourceStats.length > 0) {
          await tx.delete(agentStats).where(eq(agentStats.agentId, sourceId));
        }
        console.log(`[✅ MERGE] agentStats 이동 완료`);
        
        // 🎯 5. characterSpeakingPatterns 이동
        await tx
          .update(characterSpeakingPatterns)
          .set({ agentId: targetId })
          .where(eq(characterSpeakingPatterns.agentId, sourceId));
        console.log(`[✅ MERGE] characterSpeakingPatterns 이동 완료`);
        
        // 🎯 6. tokenUsage 이동
        await tx
          .update(tokenUsage)
          .set({ agentId: targetId })
          .where(eq(tokenUsage.agentId, sourceId));
        console.log(`[✅ MERGE] tokenUsage 이동 완료`);
        
        // 🎯 7. groupChatMessages 이동
        await tx
          .update(groupChatMessages)
          .set({ agentId: targetId })
          .where(eq(groupChatMessages.agentId, sourceId));
        console.log(`[✅ MERGE] groupChatMessages 이동 완료`);
        
        // 🎯 8. agentCanon 통합
        const [sourceCanon, targetCanon] = await Promise.all([
          tx.select().from(agentCanon).where(eq(agentCanon.agentId, sourceId)).limit(1),
          tx.select().from(agentCanon).where(eq(agentCanon.agentId, targetId)).limit(1),
        ]);
        
        if (sourceCanon.length > 0 && targetCanon.length === 0) {
          await tx
            .update(agentCanon)
            .set({ agentId: targetId })
            .where(eq(agentCanon.agentId, sourceId));
        } else if (sourceCanon.length > 0) {
          await tx.delete(agentCanon).where(eq(agentCanon.agentId, sourceId));
        }
        console.log(`[✅ MERGE] agentCanon 이동 완료`);
        
        // 🎯 9. agentHumor 통합
        const [sourceHumor, targetHumor] = await Promise.all([
          tx.select().from(agentHumor).where(eq(agentHumor.agentId, sourceId)).limit(1),
          tx.select().from(agentHumor).where(eq(agentHumor.agentId, targetId)).limit(1),
        ]);
        
        if (sourceHumor.length > 0 && targetHumor.length === 0) {
          await tx
            .update(agentHumor)
            .set({ agentId: targetId })
            .where(eq(agentHumor.agentId, sourceId));
        } else if (sourceHumor.length > 0) {
          await tx.delete(agentHumor).where(eq(agentHumor.agentId, sourceId));
        }
        console.log(`[✅ MERGE] agentHumor 이동 완료`);
        
        // 🎯 10. sourceId 에이전트 소프트 삭제 (isActive = false)
        await tx
          .update(agents)
          .set({ isActive: false })
          .where(eq(agents.id, sourceId));
        console.log(`[✅ MERGE] sourceId ${sourceId} 비활성화 완료`);
      });
      
      console.log(`[🎉 MERGE COMPLETE] ${sourceAgent[0].name} (ID: ${sourceId}) → ${targetAgent[0].name} (ID: ${targetId})`);
      
      res.json({
        success: true,
        message: `${sourceAgent[0].name}이(가) ${targetAgent[0].name}(으)로 통합되었습니다.`,
        sourceId,
        targetId,
      });
      
    } catch (error: any) {
      console.error('[❌ MERGE CHARACTERS] 실패:', error);
      res.status(500).json({ message: '캐릭터 통합 중 오류가 발생했습니다.' });
    }
  });
  
  // 🎭 POST /api/embed/:embedCode/generate-character - CallNAsk 캐릭터 생성 (레거시, 하위 호환성 유지)
  app.post('/api/embed/:embedCode/generate-character', async (req, res) => {
    try {
      const { embedCode } = req.params;
      const { characterName } = req.body;
      const authHeader = req.headers.authorization;
      const guestToken = authHeader?.replace('Bearer ', '');
      
      // Validation
      const validation = await validateGuestSession(guestToken || '');
      if (!validation.valid) {
        return res.status(401).json({ message: validation.error });
      }
      const guestSession = validation.session!;
      
      // ✅ Request body validation (type-safe)
      if (!characterName || typeof characterName !== 'string' || !characterName.trim()) {
        return res.status(400).json({ message: '유효한 캐릭터 이름이 필요합니다.' });
      }
      
      const groupChat = await storage.getGroupChatByEmbedCode(embedCode);
      if (!groupChat) {
        return res.status(404).json({ message: '채팅방을 찾을 수 없습니다.' });
      }
      
      const callnaskConfig = groupChat.callnaskConfig as any;
      const maxAgents = callnaskConfig?.maxAgents || 5;
      
      if ((guestSession.selectedAgents || []).length >= maxAgents) {
        return res.status(400).json({ 
          message: `최대 ${maxAgents}명까지만 생성할 수 있습니다.` 
        });
      }
      
      console.log(`[🎭 CHARACTER GEN] 캐릭터 생성 시작: ${characterName}`);
      
      // 🔍 중복 체크: DB에 동일한 이름의 CallNAsk 캐릭터가 있는지 확인
      const [existingAgent] = await db
        .select()
        .from(agents)
        .where(
          and(
            eq(agents.category, 'CallNAsk'),
            eq(agents.name, characterName.trim()),
            eq(agents.isActive, true)
          )
        )
        .limit(1);
      
      let agentToUse;
      
      if (existingAgent) {
        console.log(`[♻️ CHARACTER REUSE] 기존 캐릭터 재사용: ${existingAgent.name} (ID: ${existingAgent.id})`);
        
        // knowledgeDomain이 없으면 Gemini로 생성해서 업데이트
        if (!existingAgent.knowledgeDomain) {
          console.log(`[🧠 DOMAIN UPDATE] knowledgeDomain 생성 중: ${existingAgent.name}`);
          
          try {
            const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
            const model = genAI.getGenerativeModel({ 
              model: 'gemini-2.0-flash-lite',
              generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 300,
              }
            });
            
            const isKorean = /[ㄱ-ㅎ|ㅏ-ㅣ|가-힣]/.test(characterName);
            const domainPrompt = isKorean
              ? `"${characterName}"이(가) 전문적으로 답변할 수 있는 지식 영역을 간단히 나열하세요 (예: "투자, 경제학, 주식시장"). 이 인물이 실제로 전문성을 가진 분야만 포함하세요. 텍스트만 출력하세요.`
              : `List the knowledge domains that "${characterName}" can expertly discuss (e.g., "Investment, Economics, Stock Markets"). Only include areas where this person has real expertise. Output plain text only.`;
            
            const domainResult = await model.generateContent(domainPrompt);
            const knowledgeDomain = domainResult.response.text().trim().substring(0, 500);
            
            await db
              .update(agents)
              .set({ knowledgeDomain })
              .where(eq(agents.id, existingAgent.id));
            
            console.log(`[✅ DOMAIN UPDATE] ${knowledgeDomain}`);
            agentToUse = { ...existingAgent, knowledgeDomain };
          } catch (error) {
            console.error(`[❌ DOMAIN UPDATE] 실패:`, error);
            agentToUse = existingAgent;
          }
        } else {
          agentToUse = existingAgent;
        }
      } else {
        // Gemini API로 캐릭터 프로필 생성
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
        const model = genAI.getGenerativeModel({ 
          model: 'gemini-2.0-flash-lite',  // 안정적이고 빠른 모델
          generationConfig: {
            temperature: 0.9,
            topP: 0.95,
            maxOutputTokens: 2048,
          }
        });
        
        // 언어 감지 (한글 포함 여부)
        const isKorean = /[ㄱ-ㅎ|ㅏ-ㅣ|가-힣]/.test(characterName.trim());
        
        const prompt = isKorean 
          ? `챗봇 어시스턴트를 위한 간결한 캐릭터 프로필을 생성하세요.

캐릭터 이름: ${characterName.trim()}

Generate character profile in the following JSON format:
{
  "name": "캐릭터 이름 (최대 20자, 제공된 이름 사용)",
  "description": "간결한 1-2문장 설명 (최대 180자, 누구이고 어떤 전문 분야를 가지고 있는지)",
  "personality": "간단한 성격 요약 (1-2문장)",
  "speechStyle": "대화 스타일 (1문장)",
  "knowledgeDomain": "전문 지식 영역 (예: '투자, 경제학, 주식시장', '물리학, 우주론, 상대성이론', '조선 시대 군사 전략, 해전, 리더십' 등 - 이 캐릭터가 전문적으로 답변할 수 있는 구체적 주제들)",
  "icon": "적절한 이모지 아이콘"
}

중요: 
- knowledgeDomain은 해당 인물이 실제로 전문성을 가진 분야만 포함하세요
- 텍스트 필드는 짧게 유지하고 제한 범위 내로:
  - name: 최대 20자 ("${characterName.trim()}" 사용)
  - description: 최대 180자
  - personality: 간결하게
  - speechStyle: 간결하게

유효한 JSON만 출력하고, 추가 텍스트는 포함하지 마세요.`
          : `Create a concise character profile for a chatbot assistant.

Character Name: ${characterName.trim()}

Generate a character profile in JSON format with:
{
  "name": "Character name (MAX 20 characters, use the provided name)",
  "description": "Concise 1-2 sentence description (MAX 180 characters) covering who they are and their expertise",
  "personality": "Brief personality summary (1-2 sentences)",
  "speechStyle": "Communication style (1 sentence)",
  "knowledgeDomain": "Area of expertise (e.g., 'Investment, Economics, Stock Markets', 'Physics, Cosmology, Relativity', 'Military Strategy, Naval Warfare, Leadership' etc - specific topics this character can expertly discuss)",
  "icon": "Appropriate emoji icon"
}

CRITICAL:
- knowledgeDomain should only include areas where this person has real expertise
- Keep text fields SHORT and within limits:
  - name: 20 characters maximum (use "${characterName.trim()}")
  - description: 180 characters maximum
  - personality: Keep concise
  - speechStyle: Keep concise

Output only valid JSON, no additional text.`;
        
        const result = await model.generateContent(prompt);
        const responseText = result.response.text();
        
        // JSON 파싱
        let characterProfile;
        try {
          // Markdown 코드 블록 제거
          const jsonText = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
          characterProfile = JSON.parse(jsonText);
        } catch (parseError) {
          console.error('[❌ JSON PARSE] 파싱 실패:', responseText);
          return res.status(500).json({ message: '캐릭터 프로필 생성 중 오류가 발생했습니다.' });
        }
        
        // ✅ Type-safe validation & 필드 길이 제한 (DB 제약 준수)
        const toSafeString = (value: any, fallback: string = ''): string => {
          if (typeof value === 'string') return value;
          if (value === null || value === undefined) return fallback;
          return String(value); // Convert numbers, objects, etc to string
        };
        
        const safeName = toSafeString(characterProfile.name, characterName.trim()).substring(0, 20);
        const safeDescription = toSafeString(characterProfile.description, '').substring(0, 200);
        const safePersonality = toSafeString(characterProfile.personality, '친절하고 도움이 되는 성격').substring(0, 500);
        const safeSpeechStyle = toSafeString(characterProfile.speechStyle, '공손하고 친절한 말투').substring(0, 500);
        const safeKnowledgeDomain = toSafeString(characterProfile.knowledgeDomain, '일반 지식').substring(0, 500);
        const safeIcon = toSafeString(characterProfile.icon, '🤖');
        
        // 새 에이전트 생성
        agentToUse = await storage.createAgent({
          name: safeName,
          description: safeDescription,
          personality: safePersonality,
          speechStyle: safeSpeechStyle,
          knowledgeDomain: safeKnowledgeDomain,
          icon: safeIcon,
          category: 'CallNAsk', // ✅ CallNAsk 전용 카테고리
          backgroundColor: '#' + Math.floor(Math.random()*16777215).toString(16), // Random color
          visibility: 'private' as any, // ✅ 타입 단언 사용
          isActive: true,
          creatorId: 'admin', // ✅ 실제 존재하는 admin 사용자
          upperCategory: 'CallNAsk',
          lowerCategory: 'Generated',
          detailCategory: embedCode,
        });
        
        console.log(`[✅ CHARACTER GEN] 새 캐릭터 생성 완료: ${safeName} (ID: ${agentToUse.id})`);
        
        // 🔒 Race condition 방지: 생성 후 다시 중복 확인
        const duplicates = await db
          .select()
          .from(agents)
          .where(
            and(
              eq(agents.category, 'CallNAsk'),
              eq(agents.name, safeName),
              eq(agents.isActive, true)
            )
          )
          .orderBy(agents.id);
        
        // 중복이 2개 이상이면, 더 나중에 생성된 것 삭제하고 첫 번째 것 사용
        if (duplicates.length > 1) {
          const firstAgent = duplicates[0];
          const duplicateIds = duplicates.slice(1).map(a => a.id);
          console.log(`[⚠️ RACE CONDITION] ${duplicates.length}개 중복 감지, 첫 번째 유지: ${firstAgent.id}, 삭제: ${duplicateIds.join(', ')}`);
          
          // 중복된 에이전트들 삭제
          for (const dupId of duplicateIds) {
            await db.delete(agents).where(eq(agents.id, dupId));
          }
          
          agentToUse = firstAgent;
        }
      }
      
      // 템플릿 모드: 게스트 세션의 채팅방에 에이전트 추가
      // 일반 모드: 원본 채팅방에 에이전트 추가
      const targetGroupChatId = guestSession.groupChatId || groupChat.id;
      
      // 그룹 챗에 에이전트 추가 (중복 체크)
      const existingGroupChatAgent = await db
        .select()
        .from(groupChatAgents)
        .where(
          and(
            eq(groupChatAgents.groupChatId, targetGroupChatId),
            eq(groupChatAgents.agentId, agentToUse.id)
          )
        )
        .limit(1);
      
      if (existingGroupChatAgent.length === 0) {
        await storage.addGroupChatAgent({
          groupChatId: targetGroupChatId,
          agentId: agentToUse.id,
        });
        console.log(`[➕ AGENT ADDED] 에이전트 ${agentToUse.id}를 채팅방 ${targetGroupChatId}에 추가`);
      }
      
      // 자동 선택 (중복 방지)
      const updatedAgents = guestSession.selectedAgents || [];
      if (!updatedAgents.includes(agentToUse.id)) {
        updatedAgents.push(agentToUse.id);
        
        // DB 업데이트
        await db
          .update(guestSessions)
          .set({ 
            selectedAgents: updatedAgents,
            characterSwitchCount: (guestSession.characterSwitchCount || 0) + 1,
          })
          .where(eq(guestSessions.token, guestToken!));
      }
      
      console.log(`[✅ CHARACTER READY] 캐릭터 준비 완료: ${agentToUse.name} (ID: ${agentToUse.id})`);
      
      res.json({
        agent: {
          id: agentToUse.id,
          name: agentToUse.name,
          description: agentToUse.description || '',
          icon: agentToUse.icon,
          backgroundColor: agentToUse.backgroundColor,
          category: agentToUse.category,
        },
        selectedAgentIds: updatedAgents,
      });
      
    } catch (error: any) {
      console.error('[❌ CHARACTER GEN] 실패:', error);
      res.status(500).json({ message: '캐릭터 생성 중 오류가 발생했습니다.' });
    }
  });
  
  // 🗑️ DELETE /api/embed/:embedCode/character/:agentId - CallNAsk 캐릭터 삭제 (선택 해제)
  app.delete('/api/embed/:embedCode/character/:agentId', async (req, res) => {
    try {
      const { embedCode, agentId } = req.params;
      const authHeader = req.headers.authorization;
      const guestToken = authHeader?.replace('Bearer ', '');
      
      // Validation
      const validation = await validateGuestSession(guestToken || '', embedCode);
      if (!validation.valid) {
        return res.status(401).json({ message: validation.error });
      }
      const guestSession = validation.session!;
      
      const agentIdNum = parseInt(agentId, 10);
      if (isNaN(agentIdNum)) {
        return res.status(400).json({ message: '유효하지 않은 agentId입니다.' });
      }
      
      // 선택 목록에서 제거
      const updatedAgents = (guestSession.selectedAgents || []).filter((id: number) => id !== agentIdNum);
      console.log(`[🗑️ CHARACTER DELETE] Guest ${guestToken!.slice(0, 20)}... 에이전트 ${agentIdNum} 제거`);
      
      // DB 업데이트
      await db
        .update(guestSessions)
        .set({ selectedAgents: updatedAgents })
        .where(eq(guestSessions.token, guestToken!));
      
      // Analytics 기록
      await db.insert(guestAnalytics).values({
        sessionId: guestSession.id,
        eventType: 'character_deleted',
        eventData: { agentId: agentIdNum },
      });
      
      res.json({
        selectedAgentIds: updatedAgents,
      });
      
    } catch (error: any) {
      console.error('[❌ CHARACTER DELETE] 실패:', error);
      res.status(500).json({ message: '캐릭터 삭제 중 오류가 발생했습니다.' });
    }
  });
  
  // 📊 GET /api/embed/:embedCode/trending - CallNAsk Hot Topic Views 조회 (DB만 사용, API 호출 없음)
  app.get('/api/embed/:embedCode/trending', async (req, res) => {
    try {
      const { embedCode } = req.params;
      const authHeader = req.headers.authorization;
      const guestToken = authHeader?.replace('Bearer ', '');
      
      if (!guestToken) {
        return res.status(401).json({ message: 'Guest token required' });
      }
      
      const validation = await validateGuestSession(guestToken, embedCode);
      if (!validation.valid) {
        return res.status(401).json({ message: validation.error });
      }
      
      // Hot Topic Views 로직 임포트
      const { getHotTopicViews } = await import('./hottopics.js');
      
      // DB에 저장된 데이터만 불러오기 (API 호출 완전 제거)
      const topics = await getHotTopicViews();
      res.json(topics);
      
    } catch (error: any) {
      console.error('[❌ TRENDING] 실패:', error);
      res.status(500).json({ message: '인기 관점 조회 중 오류가 발생했습니다.' });
    }
  });
  
  // 📎 GET /api/embed/:embedCode/messages/:messageId/references - 메시지 참고 자료 조회
  app.get('/api/embed/:embedCode/messages/:messageId/references', async (req, res) => {
    try {
      const { embedCode, messageId } = req.params;
      const authHeader = req.headers.authorization;
      const guestToken = authHeader?.replace('Bearer ', '');
      
      if (!guestToken) {
        return res.status(401).json({ message: 'Guest token required' });
      }
      
      const validation = await validateGuestSession(guestToken, embedCode);
      if (!validation.valid) {
        return res.status(401).json({ message: validation.error });
      }
      
      const references = await storage.getMessageReferences(parseInt(messageId));
      res.json(references);
      
    } catch (error: any) {
      console.error('[❌ REFERENCES] 실패:', error);
      res.status(500).json({ message: '참고 자료 조회 중 오류가 발생했습니다.' });
    }
  });
  
  // 💬 GET /api/embed/:embedCode/messages/:messageId/followups - 후속 질문 조회
  app.get('/api/embed/:embedCode/messages/:messageId/followups', async (req, res) => {
    try {
      const { embedCode, messageId } = req.params;
      const authHeader = req.headers.authorization;
      const guestToken = authHeader?.replace('Bearer ', '');
      
      if (!guestToken) {
        return res.status(401).json({ message: 'Guest token required' });
      }
      
      const validation = await validateGuestSession(guestToken, embedCode);
      if (!validation.valid) {
        return res.status(401).json({ message: validation.error });
      }
      
      const followUps = await storage.getFollowUpQuestions(parseInt(messageId));
      res.json(followUps);
      
    } catch (error: any) {
      console.error('[❌ FOLLOWUPS] 실패:', error);
      res.status(500).json({ message: '후속 질문 조회 중 오류가 발생했습니다.' });
    }
  });
  
  // ==================== END CallNAsk 임베드 API ====================

  // 🔓 SSE endpoint for real-time updates (authentication removed to allow guest/embed connections)
  // Guest users on /callnask and /embed paths need SSE for suggested questions broadcasts
  app.get('/events', (req: any, res) => {
    const origin = req.headers.origin || req.headers.referer;
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': origin || '*',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Cache-Control, Last-Event-ID'
    });

    // 🚀 강제 헤더 플러시 (버퍼링 방지)
    res.flushHeaders();
    console.log('[🚀 SSE] 헤더 플러시 완료 - 실시간 스트리밍 시작');

    // 🎯 Last-Event-ID 지원: 재연결 시 마지막 이벤트 ID 이후부터 전송
    const lastEventIdHeader = req.headers['last-event-id'];
    const lastEventId = lastEventIdHeader ? parseInt(lastEventIdHeader as string, 10) : 0;
    
    console.log(`SSE client connected, Last-Event-ID: ${lastEventId}, total clients: ${sseClients.size + 1}`);

    // Create client object with metadata
    const client: SSEClient = {
      response: res,
      lastEventId: lastEventId || 0
    };

    // Add client to the set
    sseClients.add(client);

    // 🆔 Send initial connection message with Event ID
    const connectionEventId = getNextEventId();
    res.write(`id: ${connectionEventId}\ndata: {"type":"connected","eventId":${connectionEventId}}\n\n`);
    
    // 🚀 즉시 플러시 (버퍼링 방지)
    if (res.flush) {
      res.flush();
    }
    
    client.lastEventId = connectionEventId;

    // 🔄 Keep-alive 하트비트 (15초마다) - 연결 유지
    const heartbeat = setInterval(() => {
      try {
        res.write(':heartbeat\n\n');
        if (res.flush) {
          res.flush();
        }
      } catch (error) {
        console.log('[💔 HEARTBEAT] 하트비트 실패 - 연결 종료');
        clearInterval(heartbeat);
        sseClients.delete(client);
      }
    }, 15000);

    // Handle client disconnect
    req.on('close', () => {
      sseClients.delete(client);
      console.log('SSE client disconnected, remaining clients:', sseClients.size);
      clearInterval(heartbeat);
    });
  });

  // 🧪 TEST: Gemini Function Calling Test Endpoint
  app.post('/api/test/gemini-function-calling', isAuthenticated, async (req: any, res) => {
    try {
      const { agentId, question } = req.body;

      if (!agentId || !question) {
        return res.status(400).json({ message: "agentId and question are required" });
      }

      const agent = await storage.getAgent(agentId);
      if (!agent) {
        return res.status(404).json({ message: "Agent not found" });
      }

      console.log(`[🧪 TEST] Gemini Function Calling - Agent: ${agent.name}, Question: "${question}"`);

      const result = await generateGeminiFunctionCallingResponse({
        agentId: agent.id,
        agentName: agent.name,
        agentDescription: agent.description || '',
        knowledgeDomain: agent.knowledgeDomain || '',
        userQuestion: question,
        conversationHistory: [],
        userLanguage: 'ko'
      });

      console.log(`[✅ TEST] Result - Tools Used: ${result.toolsUsed.join(', ')}, Stages: ${result.stagesTaken.join(' → ')}`);

      res.json({
        success: true,
        agent: {
          id: agent.id,
          name: agent.name,
          knowledgeDomain: agent.knowledgeDomain
        },
        question,
        response: result.content,
        toolsUsed: result.toolsUsed,
        stagesTaken: result.stagesTaken,
        factCheckPerformed: result.factCheckPerformed
      });
    } catch (error) {
      console.error("[❌ TEST] Gemini Function Calling Error:", error);
      res.status(500).json({ 
        success: false,
        message: "Test failed", 
        error: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // ============================================================
  // 📊 Step 107: SUMMON Analytics Dashboard APIs
  // ============================================================

  // 허용된 이벤트 타입 enum
  const ALLOWED_EVENT_TYPES = [
    'page_view', 'session_start', 'session_end',
    'card_click', 'query_search', 'followup_search', 'perspective_click', 'share_click'
  ] as const;

  // 🌍 IP 기반 지역 정보 캐시 (메모리 캐시로 API 호출 최소화)
  const geoCache = new Map<string, { country: string; countryCode: string; city: string; expiry: number }>();
  
  // 🌍 Accept-Language 헤더에서 국가 코드 추론
  const inferCountryFromLanguage = (acceptLanguage: string | undefined): { country: string; countryCode: string } | null => {
    if (!acceptLanguage) return null;
    
    // Accept-Language: ko-KR,ko;q=0.9,en-US;q=0.8 형식 파싱
    const primaryLang = acceptLanguage.split(',')[0]?.toLowerCase().trim();
    if (!primaryLang) return null;
    
    // 언어 코드 → 국가 매핑 (주요 언어)
    const langToCountry: Record<string, { country: string; countryCode: string }> = {
      'ko': { country: '대한민국', countryCode: 'KR' },
      'ko-kr': { country: '대한민국', countryCode: 'KR' },
      'ja': { country: '日本', countryCode: 'JP' },
      'ja-jp': { country: '日本', countryCode: 'JP' },
      'en-us': { country: 'United States', countryCode: 'US' },
      'en-gb': { country: 'United Kingdom', countryCode: 'GB' },
      'en-au': { country: 'Australia', countryCode: 'AU' },
      'en-ca': { country: 'Canada', countryCode: 'CA' },
      'en': { country: 'United States', countryCode: 'US' },
      'de': { country: 'Deutschland', countryCode: 'DE' },
      'de-de': { country: 'Deutschland', countryCode: 'DE' },
      'de-at': { country: 'Österreich', countryCode: 'AT' },
      'de-ch': { country: 'Schweiz', countryCode: 'CH' },
      'fr': { country: 'France', countryCode: 'FR' },
      'fr-fr': { country: 'France', countryCode: 'FR' },
      'fr-ca': { country: 'Canada', countryCode: 'CA' },
      'zh': { country: '中国', countryCode: 'CN' },
      'zh-cn': { country: '中国', countryCode: 'CN' },
      'zh-tw': { country: '台灣', countryCode: 'TW' },
      'zh-hk': { country: '香港', countryCode: 'HK' },
      'es': { country: 'España', countryCode: 'ES' },
      'es-es': { country: 'España', countryCode: 'ES' },
      'es-mx': { country: 'México', countryCode: 'MX' },
      'pt': { country: 'Portugal', countryCode: 'PT' },
      'pt-br': { country: 'Brasil', countryCode: 'BR' },
      'it': { country: 'Italia', countryCode: 'IT' },
      'ru': { country: 'Россия', countryCode: 'RU' },
      'vi': { country: 'Việt Nam', countryCode: 'VN' },
      'th': { country: 'ประเทศไทย', countryCode: 'TH' },
      'id': { country: 'Indonesia', countryCode: 'ID' },
    };
    
    // 정확한 매치 시도
    if (langToCountry[primaryLang]) {
      return langToCountry[primaryLang];
    }
    
    // 언어 코드만으로 시도 (ko-KR → ko)
    const langCode = primaryLang.split('-')[0];
    if (langToCountry[langCode]) {
      return langToCountry[langCode];
    }
    
    return null;
  };
  
  // 🌍 프라이빗/로컬 IP 체크 (확장된 범위)
  const isPrivateIP = (ip: string): boolean => {
    if (!ip) return true;
    
    // IPv4 프라이빗 범위
    if (ip === '127.0.0.1' || ip.startsWith('127.')) return true; // Loopback
    if (ip.startsWith('10.')) return true; // Class A private
    if (ip.startsWith('192.168.')) return true; // Class C private
    
    // 172.16.0.0 ~ 172.31.255.255 (Class B private)
    if (ip.startsWith('172.')) {
      const secondOctet = parseInt(ip.split('.')[1], 10);
      if (secondOctet >= 16 && secondOctet <= 31) return true;
    }
    
    // IPv6 프라이빗 범위
    if (ip === '::1') return true; // IPv6 loopback
    if (ip.toLowerCase().startsWith('fe80:')) return true; // Link-local
    if (ip.toLowerCase().startsWith('fc') || ip.toLowerCase().startsWith('fd')) return true; // Unique local
    
    return false;
  };
  
  // 🌍 IP에서 지역 정보 가져오기 (The Truthful Detector)
  // Step 1: Check Private/Local IP
  // Step 2: Try GeoIP API (1s timeout)  
  // Step 3: Try Language Header (accept-language)
  // Returns null if ALL fail (does NOT default to 'US')
  const getGeoFromIP = async (
    ip: string, 
    acceptLanguage?: string
  ): Promise<{ country: string | null; countryCode: string | null; city: string | null; source: 'geoip' | 'language' | null }> => {
    
    // Step 1: 프라이빗/로컬 IP는 즉시 Language fallback으로
    if (isPrivateIP(ip)) {
      console.log('[📊 Geo] Private IP detected, trying language fallback:', ip);
      const langResult = inferCountryFromLanguage(acceptLanguage);
      if (langResult) {
        return { ...langResult, city: null, source: 'language' };
      }
      return { country: null, countryCode: null, city: null, source: null };
    }
    
    // 캐시 확인 (5분간 유효)
    const cached = geoCache.get(ip);
    if (cached && cached.expiry > Date.now()) {
      return { country: cached.country, countryCode: cached.countryCode, city: cached.city, source: 'geoip' };
    }
    
    // Step 2: GeoIP API 시도 (1초 타임아웃 - Fail Fast)
    try {
      const response = await fetch(`http://ip-api.com/json/${ip}?fields=status,country,countryCode,city`, {
        signal: AbortSignal.timeout(1000) // 1초 타임아웃 (기존 2초에서 단축)
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.status === 'success' && data.countryCode) {
          const result = { 
            country: data.country || null, 
            countryCode: data.countryCode || null, 
            city: data.city || null,
            source: 'geoip' as const
          };
          // 캐시에 저장 (5분)
          geoCache.set(ip, { 
            country: result.country || '', 
            countryCode: result.countryCode || '', 
            city: result.city || '', 
            expiry: Date.now() + 300000 
          });
          return result;
        }
      }
      
      // 429 Rate Limit 또는 실패 시 Language fallback으로
      if (response.status === 429) {
        console.log('[📊 Geo] Rate limited (429), trying language fallback');
      }
    } catch (error) {
      // 타임아웃 또는 네트워크 에러
      console.log('[📊 Geo] GeoIP API failed (1s timeout), trying language fallback:', ip);
    }
    
    // Step 3: Accept-Language 헤더에서 국가 추론
    const langResult = inferCountryFromLanguage(acceptLanguage);
    if (langResult) {
      console.log(`[📊 Geo] Inferred country from Accept-Language: ${langResult.countryCode}`);
      return { ...langResult, city: null, source: 'language' };
    }
    
    // 모든 방법 실패 시 null 반환 (기본값 'US' 사용 안 함 - 정직한 데이터)
    console.log('[📊 Geo] All detection methods failed for IP:', ip);
    return { country: null, countryCode: null, city: null, source: null };
  };

  // 이벤트 트래킹 API - 프론트엔드에서 이벤트 기록
  app.post('/api/summon/analytics/track', async (req, res) => {
    try {
      const { visitorId, sessionId, eventType, eventData, topic, country, countryCode, city, deviceType, browser, os, referrer, pageUrl } = req.body;

      // 필수 필드 검증
      if (!visitorId || typeof visitorId !== 'string' || visitorId.length > 100) {
        return res.status(400).json({ message: "Invalid visitorId" });
      }
      if (!sessionId || typeof sessionId !== 'string' || sessionId.length > 100) {
        return res.status(400).json({ message: "Invalid sessionId" });
      }
      if (!eventType || !ALLOWED_EVENT_TYPES.includes(eventType)) {
        return res.status(400).json({ message: `Invalid eventType. Allowed: ${ALLOWED_EVENT_TYPES.join(', ')}` });
      }

      // 🌍 IP 기반 지역 정보 감지 (클라이언트가 보내지 않은 경우)
      let finalCountry = country;
      let finalCountryCode = countryCode;
      let finalCity = city;
      
      if (!city) {
        // 클라이언트 IP 추출 (프록시 헤더 우선)
        const clientIP = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() 
          || (req.headers['x-real-ip'] as string) 
          || req.ip 
          || req.socket?.remoteAddress;
        
        if (clientIP) {
          // Accept-Language 헤더 전달 (GeoIP 실패 시 fallback용)
          const acceptLanguage = req.headers['accept-language'] as string | undefined;
          const geoInfo = await getGeoFromIP(clientIP, acceptLanguage);
          if (!finalCountry && geoInfo.country) finalCountry = geoInfo.country;
          if (!finalCountryCode && geoInfo.countryCode) finalCountryCode = geoInfo.countryCode;
          if (!finalCity && geoInfo.city) finalCity = geoInfo.city;
        }
      }

      // 문자열 필드 정제 (최대 길이 제한)
      const sanitize = (val: any, maxLen: number): string | null => {
        if (!val || typeof val !== 'string') return null;
        return val.slice(0, maxLen);
      };

      // 🌍 Analytics에는 정직한 데이터 저장 (Unknown 명시)
      // - country/countryCode는 null일 때 'Unknown' 저장 (대시보드 추적용)
      // - city는 null 그대로 유지 (도시 정보는 Language fallback으로 얻을 수 없음)
      const countryForDb = finalCountry || 'Unknown';
      const countryCodeForDb = finalCountryCode || 'XX'; // XX = Unknown country code (ISO 3166)

      await db.insert(summonAnalytics).values({
        visitorId: visitorId.slice(0, 100),
        sessionId: sessionId.slice(0, 100),
        eventType,
        eventData: eventData ? JSON.stringify(eventData).slice(0, 1000) : null,
        topic: sanitize(topic, 200),
        country: sanitize(countryForDb, 100),
        countryCode: sanitize(countryCodeForDb, 10),
        city: sanitize(finalCity, 100), // city는 null 허용 (Language fallback으로 알 수 없음)
        deviceType: sanitize(deviceType, 50),
        browser: sanitize(browser, 50),
        os: sanitize(os, 50),
        referrer: sanitize(referrer, 500),
        pageUrl: sanitize(pageUrl, 500),
      });

      // 세션 통계 업데이트
      const existingSession = await db.select().from(summonSessions).where(eq(summonSessions.sessionId, sessionId)).limit(1);
      
      if (existingSession.length === 0) {
        // 새 세션 생성
        const previousVisits = await db.select({ count: sql<number>`count(*)` }).from(summonSessions).where(eq(summonSessions.visitorId, visitorId));
        const visitNumber = (previousVisits[0]?.count || 0) + 1;
        
        await db.insert(summonSessions).values({
          visitorId,
          sessionId,
          country: countryForDb, // 'Unknown' if detection failed
          countryCode: countryCodeForDb, // 'XX' if detection failed
          city: finalCity || null, // city는 null 허용
          deviceType: deviceType || null,
          browser: browser || null,
          os: os || null,
          referrer: referrer || null,
          entryPage: pageUrl || null,
          isReturning: visitNumber > 1,
          visitNumber,
        }).onConflictDoNothing(); // 중복 세션 삽입 방지
      } else {
        // 기존 세션 업데이트
        const updateData: any = {
          totalInteractions: sql`${summonSessions.totalInteractions} + 1`,
        };
        
        if (eventType === 'card_click') {
          updateData.cardClicks = sql`${summonSessions.cardClicks} + 1`;
        } else if (eventType === 'query_search') {
          updateData.querySearches = sql`${summonSessions.querySearches} + 1`;
        } else if (eventType === 'followup_search') {
          updateData.followupSearches = sql`${summonSessions.followupSearches} + 1`;
        } else if (eventType === 'perspective_click') {
          updateData.perspectiveClicks = sql`${summonSessions.perspectiveClicks} + 1`;
        }

        await db.update(summonSessions)
          .set(updateData)
          .where(eq(summonSessions.sessionId, sessionId));
      }

      res.json({ success: true });
    } catch (error) {
      console.error("[❌ Analytics Track Error]:", error);
      res.status(500).json({ message: "Failed to track event" });
    }
  });

  // 세션 종료 API
  app.post('/api/summon/analytics/end-session', async (req, res) => {
    try {
      const { sessionId, durationSeconds } = req.body;

      // 세션 ID 검증
      if (!sessionId || typeof sessionId !== 'string' || sessionId.length > 100) {
        return res.status(400).json({ message: "Invalid sessionId" });
      }

      // 세션 존재 확인 후 업데이트 (존재하지 않으면 무시)
      const existingSession = await db.select({ id: summonSessions.id })
        .from(summonSessions)
        .where(eq(summonSessions.sessionId, sessionId))
        .limit(1);

      if (existingSession.length > 0) {
        const duration = typeof durationSeconds === 'number' && durationSeconds >= 0 
          ? Math.min(durationSeconds, 86400) // 최대 24시간
          : 0;

        await db.update(summonSessions)
          .set({
            endedAt: new Date(),
            durationSeconds: duration,
          })
          .where(eq(summonSessions.sessionId, sessionId));
      }

      res.json({ success: true });
    } catch (error) {
      console.error("[❌ End Session Error]:", error);
      res.status(500).json({ message: "Failed to end session" });
    }
  });

  // 분석 요약 API
  app.get('/api/summon/analytics/summary', async (req, res) => {
    try {
      const dateRange = req.query.dateRange as string || '30d';
      const days = dateRange === '7d' ? 7 : dateRange === '90d' ? 90 : 30;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      // 총 방문자 수 (고유 visitorId)
      const totalVisitorsResult = await db.select({ count: sql<number>`count(distinct ${summonSessions.visitorId})` })
        .from(summonSessions)
        .where(gte(summonSessions.startedAt, startDate));
      const totalVisitors = totalVisitorsResult[0]?.count || 0;

      // 총 세션 수
      const totalSessionsResult = await db.select({ count: sql<number>`count(*)` })
        .from(summonSessions)
        .where(gte(summonSessions.startedAt, startDate));
      const totalSessions = totalSessionsResult[0]?.count || 0;

      // 총 인터랙션 수
      const totalInteractionsResult = await db.select({ sum: sql<number>`coalesce(sum(${summonSessions.totalInteractions}), 0)` })
        .from(summonSessions)
        .where(gte(summonSessions.startedAt, startDate));
      const totalInteractions = totalInteractionsResult[0]?.sum || 0;

      // 평균 세션 체류 시간
      const avgDurationResult = await db.select({ avg: sql<number>`coalesce(avg(${summonSessions.durationSeconds}), 0)` })
        .from(summonSessions)
        .where(and(gte(summonSessions.startedAt, startDate), isNotNull(summonSessions.durationSeconds)));
      const avgSessionDuration = avgDurationResult[0]?.avg || 0;

      // 재방문률
      const returningResult = await db.select({ count: sql<number>`count(*)` })
        .from(summonSessions)
        .where(and(gte(summonSessions.startedAt, startDate), eq(summonSessions.isReturning, true)));
      const returningCount = returningResult[0]?.count || 0;
      const returningVisitorRate = totalSessions > 0 ? (returningCount / totalSessions) * 100 : 0;

      // 오늘 방문자
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayVisitorsResult = await db.select({ count: sql<number>`count(distinct ${summonSessions.visitorId})` })
        .from(summonSessions)
        .where(gte(summonSessions.startedAt, today));
      const todayVisitors = todayVisitorsResult[0]?.count || 0;

      // 주간 성장률 (이번 주 vs 지난 주)
      const thisWeekStart = new Date();
      thisWeekStart.setDate(thisWeekStart.getDate() - 7);
      const lastWeekStart = new Date();
      lastWeekStart.setDate(lastWeekStart.getDate() - 14);

      const thisWeekResult = await db.select({ count: sql<number>`count(distinct ${summonSessions.visitorId})` })
        .from(summonSessions)
        .where(gte(summonSessions.startedAt, thisWeekStart));
      const thisWeekVisitors = thisWeekResult[0]?.count || 0;

      const lastWeekResult = await db.select({ count: sql<number>`count(distinct ${summonSessions.visitorId})` })
        .from(summonSessions)
        .where(and(gte(summonSessions.startedAt, lastWeekStart), lt(summonSessions.startedAt, thisWeekStart)));
      const lastWeekVisitors = lastWeekResult[0]?.count || 0;

      const weeklyGrowth = lastWeekVisitors > 0 ? ((thisWeekVisitors - lastWeekVisitors) / lastWeekVisitors) * 100 : 0;

      res.json({
        totalVisitors,
        totalSessions,
        totalInteractions,
        avgSessionDuration,
        returningVisitorRate,
        todayVisitors,
        weeklyGrowth,
      });
    } catch (error) {
      console.error("[❌ Analytics Summary Error]:", error);
      res.status(500).json({ message: "Failed to get analytics summary" });
    }
  });

  // 일별 방문자 추이 API
  app.get('/api/summon/analytics/daily', async (req, res) => {
    try {
      const dateRange = req.query.dateRange as string || '30d';
      const days = dateRange === '7d' ? 7 : dateRange === '90d' ? 90 : 30;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const dailyData = await db.select({
        date: sql<string>`to_char(${summonSessions.startedAt}::date, 'MM/DD')`,
        visitors: sql<number>`count(distinct ${summonSessions.visitorId})`,
        sessions: sql<number>`count(*)`,
        interactions: sql<number>`coalesce(sum(${summonSessions.totalInteractions}), 0)`,
      })
        .from(summonSessions)
        .where(gte(summonSessions.startedAt, startDate))
        .groupBy(sql`${summonSessions.startedAt}::date`)
        .orderBy(sql`${summonSessions.startedAt}::date`);

      res.json(dailyData);
    } catch (error) {
      console.error("[❌ Analytics Daily Error]:", error);
      res.status(500).json({ message: "Failed to get daily analytics" });
    }
  });

  // 국가별 분포 API
  app.get('/api/summon/analytics/countries', async (req, res) => {
    try {
      const dateRange = req.query.dateRange as string || '30d';
      const days = dateRange === '7d' ? 7 : dateRange === '90d' ? 90 : 30;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const countryData = await db.select({
        country: sql<string>`coalesce(${summonSessions.country}, 'Unknown')`,
        countryCode: sql<string>`coalesce(${summonSessions.countryCode}, 'XX')`,
        visitors: sql<number>`count(distinct ${summonSessions.visitorId})`,
      })
        .from(summonSessions)
        .where(gte(summonSessions.startedAt, startDate))
        .groupBy(summonSessions.country, summonSessions.countryCode)
        .orderBy(sql`count(distinct ${summonSessions.visitorId}) desc`)
        .limit(10);

      const total = countryData.reduce((sum, c) => sum + (c.visitors || 0), 0);
      const result = countryData.map(c => ({
        ...c,
        percentage: total > 0 ? ((c.visitors || 0) / total) * 100 : 0,
      }));

      res.json(result);
    } catch (error) {
      console.error("[❌ Analytics Countries Error]:", error);
      res.status(500).json({ message: "Failed to get country analytics" });
    }
  });

  // 도시별 분포 API
  app.get('/api/summon/analytics/cities', async (req, res) => {
    try {
      const dateRange = req.query.dateRange as string || '30d';
      const days = dateRange === '7d' ? 7 : dateRange === '90d' ? 90 : 30;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const cityData = await db.select({
        city: sql<string>`coalesce(${summonSessions.city}, 'Unknown')`,
        country: sql<string>`coalesce(${summonSessions.country}, 'Unknown')`,
        visitors: sql<number>`count(distinct ${summonSessions.visitorId})`,
      })
        .from(summonSessions)
        .where(gte(summonSessions.startedAt, startDate))
        .groupBy(summonSessions.city, summonSessions.country)
        .orderBy(sql`count(distinct ${summonSessions.visitorId}) desc`)
        .limit(10);

      res.json(cityData);
    } catch (error) {
      console.error("[❌ Analytics Cities Error]:", error);
      res.status(500).json({ message: "Failed to get city analytics" });
    }
  });

  // 인터랙션 유형별 분석 API
  app.get('/api/summon/analytics/interactions', async (req, res) => {
    try {
      const dateRange = req.query.dateRange as string || '30d';
      const days = dateRange === '7d' ? 7 : dateRange === '90d' ? 90 : 30;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const interactionLabels: Record<string, string> = {
        page_view: '페이지 뷰',
        card_click: '뉴스 카드 클릭',
        query_search: '직접 검색',
        followup_search: '추가 질문',
        perspective_click: '관점 추천 클릭',
        share_click: '공유 클릭',
        session_start: '세션 시작',
        session_end: '세션 종료',
      };

      const interactionData = await db.select({
        eventType: summonAnalytics.eventType,
        count: sql<number>`count(*)`,
      })
        .from(summonAnalytics)
        .where(gte(summonAnalytics.createdAt, startDate))
        .groupBy(summonAnalytics.eventType)
        .orderBy(sql`count(*) desc`);

      const result = interactionData.map(i => ({
        eventType: i.eventType,
        count: i.count || 0,
        label: interactionLabels[i.eventType] || i.eventType,
      }));

      res.json(result);
    } catch (error) {
      console.error("[❌ Analytics Interactions Error]:", error);
      res.status(500).json({ message: "Failed to get interaction analytics" });
    }
  });

  // 인기 검색 주제 API
  app.get('/api/summon/analytics/topics', async (req, res) => {
    try {
      const dateRange = req.query.dateRange as string || '30d';
      const days = dateRange === '7d' ? 7 : dateRange === '90d' ? 90 : 30;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const topicData = await db.select({
        topic: summonAnalytics.topic,
        count: sql<number>`count(*)`,
      })
        .from(summonAnalytics)
        .where(and(
          gte(summonAnalytics.createdAt, startDate),
          isNotNull(summonAnalytics.topic),
          sql`${summonAnalytics.topic} != ''`
        ))
        .groupBy(summonAnalytics.topic)
        .orderBy(sql`count(*) desc`)
        .limit(20);

      res.json(topicData);
    } catch (error) {
      console.error("[❌ Analytics Topics Error]:", error);
      res.status(500).json({ message: "Failed to get topic analytics" });
    }
  });

  // API 비용 분석 (날짜별)
  app.get('/api/summon/analytics/costs', async (req, res) => {
    try {
      const dateRange = req.query.dateRange as string || '30d';
      const days = dateRange === '7d' ? 7 : dateRange === '90d' ? 90 : dateRange === 'all' ? 365 : 30;
      
      const costData = await storage.getDailyCostSummary(days);
      
      // 총합 계산
      const totalCost = costData.reduce((sum, d) => sum + d.totalCost, 0);
      const totalTokens = costData.reduce((sum, d) => sum + d.totalTokens, 0);
      const totalCalls = costData.reduce((sum, d) => sum + d.apiCalls, 0);
      
      // 모델별 총합
      const modelTotals: Record<string, { cost: number; tokens: number; calls: number }> = {};
      costData.forEach(d => {
        Object.entries(d.byModel).forEach(([model, stats]) => {
          if (!modelTotals[model]) {
            modelTotals[model] = { cost: 0, tokens: 0, calls: 0 };
          }
          modelTotals[model].cost += stats.cost;
          modelTotals[model].tokens += stats.tokens;
          modelTotals[model].calls += stats.calls;
        });
      });
      
      // 기능별 총합
      const featureTotals: Record<string, { cost: number; tokens: number; calls: number }> = {};
      costData.forEach(d => {
        Object.entries(d.byFeature).forEach(([feature, stats]) => {
          if (!featureTotals[feature]) {
            featureTotals[feature] = { cost: 0, tokens: 0, calls: 0 };
          }
          featureTotals[feature].cost += stats.cost;
          featureTotals[feature].tokens += stats.tokens;
          featureTotals[feature].calls += stats.calls;
        });
      });
      
      res.json({
        daily: costData,
        summary: {
          totalCost: Math.round(totalCost * 10000) / 10000,
          totalTokens,
          totalCalls,
          avgDailyCost: costData.length > 0 ? Math.round((totalCost / costData.length) * 10000) / 10000 : 0,
        },
        byModel: modelTotals,
        byFeature: featureTotals,
      });
    } catch (error) {
      console.error("[❌ Analytics Costs Error]:", error);
      res.status(500).json({ message: "Failed to get cost analytics" });
    }
  });

  // ============================================================
  // 📝 SUMMON v2.0: Anonymous Author Identity System
  // ============================================================

  // GET /api/summon/author/:uuid - 작가 정보 조회
  app.get('/api/summon/author/:uuid', async (req, res) => {
    try {
      const { uuid } = req.params;
      
      if (!uuid || uuid.length !== 36) {
        return res.status(400).json({ message: 'Invalid UUID format' });
      }

      const [author] = await db.select().from(summonAuthors).where(eq(summonAuthors.uuid, uuid)).limit(1);
      
      if (!author) {
        return res.status(404).json({ message: 'Author not found' });
      }

      res.json(author);
    } catch (error) {
      console.error('[❌ SUMMON Author Error]:', error);
      res.status(500).json({ message: 'Failed to get author info' });
    }
  });

  // POST /api/summon/author/register - 새 익명 작가 등록
  app.post('/api/summon/author/register', async (req, res) => {
    try {
      const { uuid } = req.body;
      
      if (!uuid || uuid.length !== 36) {
        return res.status(400).json({ message: 'Invalid UUID format' });
      }

      // 이미 등록된 UUID인지 확인
      const [existing] = await db.select().from(summonAuthors).where(eq(summonAuthors.uuid, uuid)).limit(1);
      if (existing) {
        return res.json(existing);
      }

      // 새 작가 등록
      const [newAuthor] = await db.insert(summonAuthors).values({
        uuid,
      }).returning();

      console.log('[📝 SUMMON v2.0] New author registered:', uuid);
      res.json(newAuthor);
    } catch (error) {
      console.error('[❌ SUMMON Author Register Error]:', error);
      res.status(500).json({ message: 'Failed to register author' });
    }
  });

  // POST /api/summon/author/nickname - 닉네임 설정
  app.post('/api/summon/author/nickname', async (req, res) => {
    try {
      const { uuid, nickname } = req.body;
      
      if (!uuid || uuid.length !== 36) {
        return res.status(400).json({ message: 'Invalid UUID format' });
      }

      // 닉네임 유효성 검사
      if (!nickname || typeof nickname !== 'string') {
        return res.status(400).json({ message: '닉네임을 입력해주세요.' });
      }

      const trimmedNickname = nickname.trim();
      if (trimmedNickname.length < 2) {
        return res.status(400).json({ message: '필명은 최소 2자 이상이어야 합니다.' });
      }
      if (trimmedNickname.length > 20) {
        return res.status(400).json({ message: '필명은 최대 20자까지 가능합니다.' });
      }

      // 금지어 체크 (간단한 필터)
      const bannedWords = ['admin', 'administrator', 'moderator', '관리자', '운영자'];
      if (bannedWords.some(word => trimmedNickname.toLowerCase().includes(word))) {
        return res.status(400).json({ message: '사용할 수 없는 필명입니다.' });
      }

      // 중복 체크
      const [existingNickname] = await db.select()
        .from(summonAuthors)
        .where(and(
          eq(summonAuthors.nickname, trimmedNickname),
          sql`${summonAuthors.uuid} != ${uuid}`
        ))
        .limit(1);

      if (existingNickname) {
        return res.status(409).json({ message: '이미 사용 중인 필명입니다.' });
      }

      // 작가 존재 확인 및 업데이트
      const [author] = await db.select().from(summonAuthors).where(eq(summonAuthors.uuid, uuid)).limit(1);
      if (!author) {
        // 자동 등록
        const [newAuthor] = await db.insert(summonAuthors).values({
          uuid,
          nickname: trimmedNickname,
        }).returning();
        console.log('[📝 SUMMON v2.0] New author with nickname:', trimmedNickname);
        return res.json(newAuthor);
      }

      // 닉네임 업데이트
      const [updated] = await db.update(summonAuthors)
        .set({ 
          nickname: trimmedNickname,
          lastActiveAt: new Date(),
        })
        .where(eq(summonAuthors.uuid, uuid))
        .returning();

      console.log('[📝 SUMMON v2.0] Nickname updated:', trimmedNickname);
      res.json(updated);
    } catch (error) {
      console.error('[❌ SUMMON Nickname Error]:', error);
      res.status(500).json({ message: 'Failed to set nickname' });
    }
  });

  // POST /api/summon/author/check-nickname - 닉네임 중복 체크
  app.post('/api/summon/author/check-nickname', async (req, res) => {
    try {
      const { nickname } = req.body;
      
      if (!nickname || typeof nickname !== 'string' || nickname.trim().length < 2) {
        return res.json({ available: false, reason: '필명은 최소 2자 이상이어야 합니다.' });
      }

      const trimmedNickname = nickname.trim();

      // 금지어 체크
      const bannedWords = ['admin', 'administrator', 'moderator', '관리자', '운영자'];
      if (bannedWords.some(word => trimmedNickname.toLowerCase().includes(word))) {
        return res.json({ available: false, reason: '사용할 수 없는 필명입니다.' });
      }

      const [existing] = await db.select()
        .from(summonAuthors)
        .where(eq(summonAuthors.nickname, trimmedNickname))
        .limit(1);

      res.json({ 
        available: !existing,
        reason: existing ? '이미 사용 중인 필명입니다.' : null
      });
    } catch (error) {
      console.error('[❌ SUMMON Check Nickname Error]:', error);
      res.status(500).json({ available: false, reason: 'Server error' });
    }
  });

  // 👥 SUMMON v2.0: 프로필 페이지 API
  // GET /api/summon/profile/:uuid - 작가 프로필 조회 (공개 프로필)
  app.get('/api/summon/profile/:uuid', async (req, res) => {
    try {
      const { uuid } = req.params;
      const viewerUuid = req.query.viewer as string | undefined; // V260: 조회자 UUID
      
      if (!uuid || uuid.length !== 36) {
        return res.status(400).json({ message: 'Invalid UUID format' });
      }

      // 작가 정보 조회
      const [author] = await db.select().from(summonAuthors).where(eq(summonAuthors.uuid, uuid)).limit(1);
      
      if (!author) {
        return res.status(404).json({ message: 'Author not found' });
      }
      
      // V260: 본인인지 체크 - 본인은 모든 작품, 타인은 공개 작품만
      const isOwner = viewerUuid === uuid;

      // 작가의 고유 작품만 조회 (embedCode별 최신 스냅샷만)
      // 1. 먼저 고유 embedCode 목록 가져오기 (최신순)
      const allWorks = await db.select({
        shareId: shareSnapshots.shareId,
        embedCode: shareSnapshots.embedCode,
        title: shareSnapshots.title,
        viewCount: shareSnapshots.viewCount,
        likeCount: shareSnapshots.likeCount,
        isPublic: shareSnapshots.isPublic,
        createdAt: shareSnapshots.createdAt,
      })
        .from(shareSnapshots)
        .where(eq(shareSnapshots.authorId, uuid))
        .orderBy(desc(shareSnapshots.createdAt));
      
      // 2. embedCode별로 가장 최신 작품만 필터링 (고유 작품만)
      // V260: 본인이 아닌 경우 공개 작품만 표시
      const seenEmbedCodes = new Set<string>();
      const works = allWorks.filter(work => {
        // V260: 비공개 작품 필터링 (본인이 아닐 때)
        if (!isOwner && work.isPublic === false) return false;
        
        const key = work.embedCode || work.shareId; // embedCode가 없으면 shareId 사용
        if (seenEmbedCodes.has(key)) return false;
        seenEmbedCodes.add(key);
        return true;
      }).slice(0, 20);
      
      // 3. 고유 작품 수 및 실시간 통계 계산 (DB 저장값 대신 실제 합계 사용)
      const uniqueWorksCount = seenEmbedCodes.size;
      const totalViews = works.reduce((sum, w) => sum + (w.viewCount || 0), 0);
      const totalLikes = works.reduce((sum, w) => sum + (w.likeCount || 0), 0);

      res.json({
        uuid: author.uuid,
        nickname: author.nickname,
        totalWorks: uniqueWorksCount,
        totalViews,
        totalLikes,
        followerCount: author.followerCount || 0,
        followingCount: author.followingCount || 0,
        createdAt: author.createdAt,
        works,
      });
    } catch (error) {
      console.error('[❌ SUMMON Profile Error]:', error);
      res.status(500).json({ message: 'Failed to get profile' });
    }
  });

  // POST /api/summon/follow - 팔로우/언팔로우 토글
  app.post('/api/summon/follow', async (req, res) => {
    try {
      const { followerId, followingId } = req.body;
      
      if (!followerId || !followingId) {
        return res.status(400).json({ message: 'followerId and followingId are required' });
      }

      if (followerId.length !== 36 || followingId.length !== 36) {
        return res.status(400).json({ message: 'Invalid UUID format' });
      }

      // 자기 자신 팔로우 방지
      if (followerId === followingId) {
        return res.status(400).json({ message: '자기 자신을 팔로우할 수 없습니다.' });
      }

      // 기존 팔로우 관계 확인
      const [existing] = await db.select()
        .from(summonFollows)
        .where(and(
          eq(summonFollows.followerId, followerId),
          eq(summonFollows.followingId, followingId)
        ))
        .limit(1);

      let isFollowing: boolean;

      if (existing) {
        // 이미 팔로우 중이면 언팔로우
        await db.delete(summonFollows)
          .where(and(
            eq(summonFollows.followerId, followerId),
            eq(summonFollows.followingId, followingId)
          ));

        // 카운트 감소
        await db.update(summonAuthors)
          .set({ followingCount: sql`GREATEST(0, ${summonAuthors.followingCount} - 1)` })
          .where(eq(summonAuthors.uuid, followerId));
        await db.update(summonAuthors)
          .set({ followerCount: sql`GREATEST(0, ${summonAuthors.followerCount} - 1)` })
          .where(eq(summonAuthors.uuid, followingId));

        isFollowing = false;
        console.log('[👤 UNFOLLOW]', followerId, '→', followingId);
      } else {
        // 팔로우
        await db.insert(summonFollows).values({
          followerId,
          followingId,
        });

        // 카운트 증가
        await db.update(summonAuthors)
          .set({ followingCount: sql`${summonAuthors.followingCount} + 1` })
          .where(eq(summonAuthors.uuid, followerId));
        await db.update(summonAuthors)
          .set({ followerCount: sql`${summonAuthors.followerCount} + 1` })
          .where(eq(summonAuthors.uuid, followingId));

        isFollowing = true;
        console.log('[👤 FOLLOW]', followerId, '→', followingId);
      }

      // 업데이트된 카운트 반환
      const [followerAuthor] = await db.select({
        followingCount: summonAuthors.followingCount
      }).from(summonAuthors).where(eq(summonAuthors.uuid, followerId)).limit(1);
      
      const [followingAuthor] = await db.select({
        followerCount: summonAuthors.followerCount
      }).from(summonAuthors).where(eq(summonAuthors.uuid, followingId)).limit(1);

      res.json({
        isFollowing,
        followerCount: followingAuthor?.followerCount || 0,
        followingCount: followerAuthor?.followingCount || 0,
      });
    } catch (error) {
      console.error('[❌ SUMMON Follow Error]:', error);
      res.status(500).json({ message: 'Failed to toggle follow' });
    }
  });

  // GET /api/summon/follow/check - 팔로우 여부 확인
  app.get('/api/summon/follow/check', async (req, res) => {
    try {
      const { followerId, followingId } = req.query;
      
      if (!followerId || !followingId) {
        return res.json({ isFollowing: false });
      }

      const [existing] = await db.select()
        .from(summonFollows)
        .where(and(
          eq(summonFollows.followerId, followerId as string),
          eq(summonFollows.followingId, followingId as string)
        ))
        .limit(1);

      res.json({ isFollowing: !!existing });
    } catch (error) {
      console.error('[❌ SUMMON Follow Check Error]:', error);
      res.json({ isFollowing: false });
    }
  });

  // GET /api/summon/author/:uuid/works - 작가의 작품 목록 조회
  app.get('/api/summon/author/:uuid/works', async (req, res) => {
    try {
      const { uuid } = req.params;
      const viewerUuid = req.query.viewer as string | undefined; // V260: 조회자 UUID
      const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
      const offset = parseInt(req.query.offset as string) || 0;
      
      if (!uuid || uuid.length !== 36) {
        return res.status(400).json({ message: 'Invalid UUID format' });
      }
      
      // V260: 본인이 아니면 공개 작품만 표시
      const isOwner = viewerUuid === uuid;
      
      let works;
      if (isOwner) {
        // 본인: 모든 작품 조회
        works = await db.select()
          .from(shareSnapshots)
          .where(eq(shareSnapshots.authorId, uuid))
          .orderBy(desc(shareSnapshots.createdAt))
          .limit(limit)
          .offset(offset);
      } else {
        // 타인: 공개 작품만 조회
        works = await db.select()
          .from(shareSnapshots)
          .where(and(
            eq(shareSnapshots.authorId, uuid),
            ne(shareSnapshots.isPublic, false) // null 또는 true 인 경우 공개
          ))
          .orderBy(desc(shareSnapshots.createdAt))
          .limit(limit)
          .offset(offset);
      }

      res.json({ works, total: works.length });
    } catch (error) {
      console.error('[❌ SUMMON Author Works Error]:', error);
      res.status(500).json({ message: 'Failed to get author works' });
    }
  });

  // ============================================================
  // 🎭 SUMMON Debate Engine API - Blueprint 4.1
  // ============================================================

  // POST /api/summon/debate - Generate SUMMON debate
  app.post('/api/summon/debate', async (req, res) => {
    try {
      const { question, searchContext, language = 'ko', forceMaxTokens } = req.body;  // 🎬 V265.0: forceMaxTokens 추출
      
      if (!question) {
        return res.status(400).json({ error: 'question is required' });
      }

      // summonDebateEngine removed - debate feature disabled
      const generateSummonDebate = async (): Promise<never> => { throw new Error('Debate feature has been disabled'); };
      // 🎬 V265.0: forceMaxTokens 전달 (토큰 기반 분량 제어)
      const result = await generateSummonDebate(
        question, 
        searchContext, 
        language, 
        undefined,  // externalSearchFn
        undefined,  // userSummonedPersonas
        true,       // watchMode (기본값)
        forceMaxTokens  // 🎬 V265.0: 토큰 기반 분량 (1000-8000)
      );
      
      res.json(result);
    } catch (error) {
      console.error('[❌ SUMMON Debate Error]:', error);
      res.status(500).json({ error: 'Failed to generate debate' });
    }
  });

  // 🔥 POST /api/summon/by-name - 사용자 지명 소환
  app.post('/api/summon/by-name', async (req, res) => {
    try {
      const { name, context, language = 'ko' } = req.body;
      
      if (!name || typeof name !== 'string' || name.trim().length < 2) {
        // 세비지한 거절 멘트 (ko/en/ja)
        const savageRejection = language === 'ko'
          ? '이름이 뭔데요? 두 글자도 안 되는 게 이름이에요? ㅋㅋ'
          : language === 'ja'
          ? '名前って何？2文字もないの？草'
          : 'What kind of name is that? Not even two characters? lol';
        return res.status(400).json({ error: savageRejection, isSavageRejection: true });
      }

      const trimmedName = name.trim();
      
      // 🔥 Google 검색으로 인물 정보 수집
      const { searchPersonInfo } = await import('./services/characterOrchestrator');
      const personInfo = await searchPersonInfo(trimmedName, language);
      
      if (!personInfo || personInfo.isUnknown) {
        // 세비지한 거절 멘트 - 검색 결과 없음 (ko/en/ja)
        const savageRejections = language === 'ko' ? [
          `${trimmedName}? 구글도 모르는 사람인데... 유명한 척 하지 마세요 ㅋㅋ`,
          `${trimmedName} 검색했는데 안 나오던데? 본인 아니면 아는 척 그만요`,
          `어이가 없네, ${trimmedName}이 누군데? 듣도 보도 못한 이름인데`,
        ] : language === 'ja' ? [
          `${trimmedName}？Googleも知らないんだけど...有名人ぶるなよ草`,
          `${trimmedName}検索したけど出てこないんだが？架空の人物？`,
          `マジかよ、${trimmedName}って誰？聞いたことないんだけど`,
        ] : [
          `${trimmedName}? Even Google doesn't know who that is... Stop pretending they're famous lol`,
          `Searched for ${trimmedName}, got nothing. Are you making people up?`,
          `Bruh, who is ${trimmedName}? Never heard of them in my life`,
        ];
        const randomRejection = savageRejections[Math.floor(Math.random() * savageRejections.length)];
        return res.status(404).json({ error: randomRejection, isSavageRejection: true });
      }
      
      // 🔥 페르소나 객체 생성
      const persona = {
        id: `U${Date.now()}`, // U = User-summoned
        name: personInfo.name || trimmedName,
        title: personInfo.title || (language === 'ko' ? '지명 소환됨' : 'User Summoned'),
        stance: personInfo.stance || 'neutral' as const,
        archetypeId: 'user_summoned',
        domain: personInfo.domain || '',
        isActive: true,
        isParticipant: false,
        isSummonedByUser: true, // 🔥 핵심 플래그
        description: personInfo.description || (language === 'ko' ? '사용자가 직접 소환' : 'Directly summoned by user'),
        personContext: personInfo.context || '', // 검색된 맥락 정보
      };
      
      console.log(`[🔥 SUMMON BY NAME] 사용자 지명 소환: ${trimmedName} → ${persona.name} (${persona.title})`);
      
      res.json({ persona, searchInfo: personInfo });
    } catch (error: any) {
      console.error('[❌ SUMMON By Name Error]:', error);
      const lang = req.body.language;
      const savageError = lang === 'ko'
        ? '소환 실패했어요... 서버가 삐졌나봐요 ㅋㅋ'
        : lang === 'ja'
        ? '召喚失敗...サーバーがキレたみたい草'
        : 'Summon failed... Server threw a tantrum lol';
      res.status(500).json({ error: savageError, isSavageRejection: true });
    }
  });

  // GET /api/summon/questions - List strategic questions
  app.get('/api/summon/questions', async (req, res) => {
    try {
      const domain = req.query.domain as string | undefined;
      const limit = parseInt(req.query.limit as string) || 20;
      
      // summonDebateEngine removed - debate feature disabled
      const listStrategicQuestions = async (): Promise<any[]> => [];
      const questions = await listStrategicQuestions(domain, limit);
      
      res.json(questions);
    } catch (error) {
      console.error('[❌ SUMMON Questions Error]:', error);
      res.status(500).json({ error: 'Failed to list questions' });
    }
  });

  // GET /api/summon/questions/:number - Get specific question
  app.get('/api/summon/questions/:number', async (req, res) => {
    try {
      const questionNumber = parseInt(req.params.number);
      
      // summonDebateEngine removed - debate feature disabled
      const getStrategicQuestion = async (): Promise<null> => null;
      const question = await getStrategicQuestion(questionNumber);
      
      if (!question) {
        return res.status(404).json({ error: 'Question not found' });
      }
      
      res.json(question);
    } catch (error) {
      console.error('[❌ SUMMON Question Error]:', error);
      res.status(500).json({ error: 'Failed to get question' });
    }
  });

  // GET /api/summon/reality-context - Get current reality context
  app.get('/api/summon/reality-context', async (req, res) => {
    try {
      const category = req.query.category as string | undefined;
      
      // summonDebateEngine removed - debate feature disabled
      const summonEngine = { default: { getRealityContext: async () => null, getPersonaArchetypes: async () => [] } };
      const context = await summonEngine.default.getRealityContext(category);
      
      res.json(context);
    } catch (error) {
      console.error('[❌ SUMMON Reality Context Error]:', error);
      res.status(500).json({ error: 'Failed to get reality context' });
    }
  });

  // GET /api/summon/archetypes - Get persona archetypes
  app.get('/api/summon/archetypes', async (req, res) => {
    try {
      const domain = req.query.domain as string || 'politics';
      
      // summonDebateEngine removed - debate feature disabled
      const summonEngine = { default: { getRealityContext: async () => null, getPersonaArchetypes: async () => [] } };
      const archetypes = await summonEngine.default.getPersonaArchetypes(domain);
      
      res.json(archetypes);
    } catch (error) {
      console.error('[❌ SUMMON Archetypes Error]:', error);
      res.status(500).json({ error: 'Failed to get archetypes' });
    }
  });

  // 🧪 GET /api/summon/test/stakeholder-extraction - V58.0 Gate 3.6 Acceptance Tests
  app.get('/api/summon/test/stakeholder-extraction', async (req, res) => {
    try {
      // summonDebateEngine removed - debate feature disabled
      const runStakeholderAcceptanceTests = () => ({ passed: 0, failed: 0, tests: [] });
      const results = runStakeholderAcceptanceTests();
      res.json(results);
    } catch (error) {
      console.error('[❌ SUMMON Stakeholder Test Error]:', error);
      res.status(500).json({ error: 'Failed to run stakeholder tests' });
    }
  });

  // ============================================================
  // 📊 SUMMON Analytics v2 - Event-Based Tracking
  // ============================================================

  // POST /api/v2/analytics/collect - 이벤트 수집
  app.post('/api/v2/analytics/collect', async (req, res) => {
    try {
      const { 
        visitorId, sessionHintId, userId, eventName, ts, path, referrer,
        utm, selectedCountry, locale, timezone, lang, device, intl, deviceHints, properties 
      } = req.body;

      if (!eventName) {
        return res.status(400).json({ error: 'eventName is required' });
      }

      const result = await collectEvent(
        {
          visitorId,
          sessionHintId,
          userId,
          eventName,
          ts,
          path,
          referrer,
          utm,
          selectedCountry,
          locale,
          timezone,
          lang,
          device,
          intl,
          deviceHints,
          properties,
        },
        {
          req, // Pass full request for geo resolution
          userAgent: req.headers['user-agent'],
          acceptLanguage: req.headers['accept-language']?.toString(),
        }
      );

      res.json(result);
    } catch (error) {
      console.error('[❌ Analytics v2 Collect Error]:', error);
      res.status(500).json({ error: 'Failed to collect event' });
    }
  });

  // GET /api/v2/analytics/dashboard - 대시보드 데이터
  app.get('/api/v2/analytics/dashboard', async (req, res) => {
    try {
      const from = new Date(req.query.from as string || Date.now() - 7 * 24 * 60 * 60 * 1000);
      const to = new Date(req.query.to as string || Date.now());
      const trafficQuality = (req.query.trafficQuality as TrafficQuality) || 'engaged_human';
      const geoMode = (req.query.geoMode as GeoMode) || 'ip';
      const country = req.query.country as string | undefined;
      const city = req.query.city as string | undefined;
      const tab = req.query.tab as string | undefined;
      const groupBy = req.query.groupBy as 'day' | 'country' | 'city' | 'tab' | undefined;

      const data = await getDashboardData({
        from,
        to,
        trafficQuality,
        geoMode,
        country,
        city,
        tab,
        groupBy,
      });

      res.json(data);
    } catch (error) {
      console.error('[❌ Analytics v2 Dashboard Error]:', error);
      res.status(500).json({ error: 'Failed to get dashboard data' });
    }
  });

  // POST /api/v2/analytics/aggregate - 수동 집계 트리거 (관리자용)
  app.post('/api/v2/analytics/aggregate', isAuthenticated, async (req, res) => {
    try {
      const { date } = req.body;
      const targetDate = date ? new Date(date) : undefined;
      
      await runDailyAggregation(targetDate);
      
      res.json({ ok: true, message: 'Daily aggregation completed' });
    } catch (error) {
      console.error('[❌ Analytics v2 Aggregate Error]:', error);
      res.status(500).json({ error: 'Failed to run aggregation' });
    }
  });

  // ============================================================
  // 🎰 GHOST WALLET API - Gamified Prediction Market
  // ============================================================
  
  // 티어 계산 함수
  function calculateTier(points: number): string {
    if (points >= 10000) return "💎 SUMMONER";
    if (points >= 5000) return "🥇 Oracle";
    if (points >= 1000) return "🥉 Analyst";
    return "🌱 Newbie";
  }
  
  // 다음 티어까지 필요한 포인트 계산
  function getNextTierInfo(points: number): { nextTier: string; pointsNeeded: number; progress: number } {
    if (points >= 10000) {
      return { nextTier: "💎 SUMMONER", pointsNeeded: 0, progress: 100 };
    }
    if (points >= 5000) {
      return { nextTier: "💎 SUMMONER", pointsNeeded: 10000 - points, progress: ((points - 5000) / 5000) * 100 };
    }
    if (points >= 1000) {
      return { nextTier: "🥇 Oracle", pointsNeeded: 5000 - points, progress: ((points - 1000) / 4000) * 100 };
    }
    return { nextTier: "🥉 Analyst", pointsNeeded: 1000 - points, progress: (points / 1000) * 100 };
  }

  // POST /api/ghost/init - 유저 초기화 (UUID로 식별)
  app.post('/api/ghost/init', async (req, res) => {
    try {
      const { userId } = req.body;
      
      if (!userId || typeof userId !== 'string' || userId.length < 10) {
        return res.status(400).json({ error: "Valid userId required" });
      }

      // 기존 유저 확인
      const existingUser = await db.select().from(ghostUsers).where(eq(ghostUsers.id, userId)).limit(1);
      
      if (existingUser.length > 0) {
        const user = existingUser[0];
        const tierInfo = getNextTierInfo(user.points);
        
        // 미정산 베팅 개수 조회
        const pendingBets = await db.select({ count: sql<number>`count(*)` })
          .from(bets)
          .where(and(eq(bets.userId, userId), eq(bets.status, 'PENDING')));
        
        // 최근 정산된 베팅 개수 (알림용)
        const recentSettled = await db.select({ count: sql<number>`count(*)` })
          .from(bets)
          .where(and(
            eq(bets.userId, userId),
            sql`${bets.status} IN ('WON', 'LOST')`,
            gte(bets.settledAt, sql`NOW() - INTERVAL '24 hours'`)
          ));
        
        return res.json({
          user: {
            ...user,
            tier: calculateTier(user.points),
          },
          tierInfo,
          pendingBetsCount: pendingBets[0]?.count || 0,
          recentSettledCount: recentSettled[0]?.count || 0,
          isNewUser: false
        });
      }

      // 신규 유저 생성 (1000 MANA 지급)
      const newUser = await db.insert(ghostUsers).values({
        id: userId,
        points: 1000,
        tier: "🌱 Newbie",
        totalBets: 0,
        totalWins: 0,
        totalLosses: 0,
        highestPoints: 1000,
      }).returning();

      const tierInfo = getNextTierInfo(1000);
      
      res.json({
        user: newUser[0],
        tierInfo,
        pendingBetsCount: 0,
        recentSettledCount: 0,
        isNewUser: true,
        welcomeBonus: 1000
      });
    } catch (error) {
      console.error("[❌ Ghost Init Error]:", error);
      res.status(500).json({ error: "Failed to initialize user" });
    }
  });

  // GET /api/ghost/:userId - 유저 정보 조회
  app.get('/api/ghost/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      
      const user = await db.select().from(ghostUsers).where(eq(ghostUsers.id, userId)).limit(1);
      
      if (user.length === 0) {
        return res.status(404).json({ error: "User not found" });
      }

      const tierInfo = getNextTierInfo(user[0].points);
      
      res.json({
        user: {
          ...user[0],
          tier: calculateTier(user[0].points),
        },
        tierInfo
      });
    } catch (error) {
      console.error("[❌ Ghost User Error]:", error);
      res.status(500).json({ error: "Failed to get user" });
    }
  });

  // POST /api/ghost/bet - 베팅 생성
  app.post('/api/ghost/bet', async (req, res) => {
    try {
      const { userId, newsId, newsTitle, choice, amount } = req.body;
      
      // 유효성 검사
      if (!userId || !newsId || !choice || !amount) {
        return res.status(400).json({ error: "Missing required fields" });
      }
      if (!['A', 'B'].includes(choice)) {
        return res.status(400).json({ error: "Choice must be 'A' or 'B'" });
      }
      if (amount < 10 || amount > 10000) {
        return res.status(400).json({ error: "Bet amount must be between 10 and 10000 MANA" });
      }

      // 유저 확인 및 잔액 체크
      const user = await db.select().from(ghostUsers).where(eq(ghostUsers.id, userId)).limit(1);
      if (user.length === 0) {
        return res.status(404).json({ error: "User not found" });
      }
      if (user[0].points < amount) {
        return res.status(400).json({ error: "Insufficient points", currentPoints: user[0].points });
      }

      // 동일 뉴스에 이미 베팅했는지 확인
      const existingBet = await db.select().from(bets)
        .where(and(eq(bets.userId, userId), eq(bets.newsId, newsId), eq(bets.status, 'PENDING')))
        .limit(1);
      if (existingBet.length > 0) {
        return res.status(400).json({ error: "Already bet on this news", existingBet: existingBet[0] });
      }

      // 뉴스 Odds 조회 또는 생성
      let odds = await db.select().from(newsOdds).where(eq(newsOdds.newsId, newsId)).limit(1);
      
      if (odds.length === 0) {
        // 초기 odds 생성 (1.90 : 1.90)
        await db.insert(newsOdds).values({
          newsId,
          totalVotesA: 0,
          totalVotesB: 0,
          oddsA: "1.90",
          oddsB: "1.90",
          betCount: 0,
        });
        odds = await db.select().from(newsOdds).where(eq(newsOdds.newsId, newsId)).limit(1);
      }

      const currentOdds = odds[0];
      const betOdds = choice === 'A' ? parseFloat(currentOdds.oddsA) : parseFloat(currentOdds.oddsB);
      const potentialWin = Math.floor(amount * betOdds);

      // 트랜잭션: 포인트 차감 + 베팅 생성 + Odds 업데이트
      const [newBet] = await db.transaction(async (tx) => {
        // 1. 포인트 차감
        await tx.update(ghostUsers)
          .set({ 
            points: sql`${ghostUsers.points} - ${amount}`,
            totalBets: sql`${ghostUsers.totalBets} + 1`,
            updatedAt: new Date()
          })
          .where(eq(ghostUsers.id, userId));

        // 2. 베팅 생성
        const bet = await tx.insert(bets).values({
          userId,
          newsId,
          newsTitle: newsTitle || null,
          choice,
          amount,
          odds: betOdds.toFixed(2),
          potentialWin,
          status: 'PENDING',
        }).returning();

        // 3. Odds 업데이트 (동적 배당률 계산)
        const voteField = choice === 'A' ? 'total_votes_a' : 'total_votes_b';
        await tx.execute(sql`
          UPDATE news_odds 
          SET 
            ${sql.raw(voteField)} = ${sql.raw(voteField)} + ${amount},
            bet_count = bet_count + 1,
            updated_at = NOW()
          WHERE news_id = ${newsId}
        `);

        // 새 배당률 계산 (5% House Edge)
        const updatedOdds = await tx.select().from(newsOdds).where(eq(newsOdds.newsId, newsId)).limit(1);
        if (updatedOdds.length > 0) {
          const totalA = updatedOdds[0].totalVotesA + (choice === 'A' ? amount : 0);
          const totalB = updatedOdds[0].totalVotesB + (choice === 'B' ? amount : 0);
          const total = totalA + totalB;
          
          if (total > 0) {
            // Formula: (Total / OptionVotes) * 0.95 (5% house edge)
            const newOddsA = Math.min(10.0, Math.max(1.05, totalA > 0 ? (total / totalA) * 0.95 : 10.0));
            const newOddsB = Math.min(10.0, Math.max(1.05, totalB > 0 ? (total / totalB) * 0.95 : 10.0));
            
            await tx.update(newsOdds)
              .set({
                oddsA: newOddsA.toFixed(2),
                oddsB: newOddsB.toFixed(2),
                updatedAt: new Date()
              })
              .where(eq(newsOdds.newsId, newsId));
          }
        }

        return bet;
      });

      // 업데이트된 유저 정보 조회
      const updatedUser = await db.select().from(ghostUsers).where(eq(ghostUsers.id, userId)).limit(1);
      const updatedOddsData = await db.select().from(newsOdds).where(eq(newsOdds.newsId, newsId)).limit(1);

      res.json({
        success: true,
        bet: newBet,
        user: {
          ...updatedUser[0],
          tier: calculateTier(updatedUser[0].points),
        },
        odds: updatedOddsData[0],
        message: `Bet placed! Potential win: ${potentialWin} MANA`
      });
    } catch (error) {
      console.error("[❌ Ghost Bet Error]:", error);
      res.status(500).json({ error: "Failed to place bet" });
    }
  });

  // GET /api/ghost/:userId/history - 베팅 히스토리 조회
  app.get('/api/ghost/:userId/history', async (req, res) => {
    try {
      const { userId } = req.params;
      const limit = parseInt(req.query.limit as string) || 20;
      const offset = parseInt(req.query.offset as string) || 0;
      const status = req.query.status as string; // PENDING, WON, LOST, all

      let whereClause = eq(bets.userId, userId);
      if (status && status !== 'all') {
        whereClause = and(whereClause, eq(bets.status, status)) as any;
      }

      const betHistory = await db.select()
        .from(bets)
        .where(whereClause)
        .orderBy(desc(bets.createdAt))
        .limit(limit)
        .offset(offset);

      // 통계 계산
      const stats = await db.select({
        totalBets: sql<number>`count(*)`,
        totalWins: sql<number>`count(*) filter (where status = 'WON')`,
        totalLosses: sql<number>`count(*) filter (where status = 'LOST')`,
        totalPending: sql<number>`count(*) filter (where status = 'PENDING')`,
        totalWagered: sql<number>`coalesce(sum(amount), 0)`,
        totalWon: sql<number>`coalesce(sum(case when status = 'WON' then payout else 0 end), 0)`,
      })
        .from(bets)
        .where(eq(bets.userId, userId));

      res.json({
        bets: betHistory,
        stats: stats[0] || {
          totalBets: 0,
          totalWins: 0,
          totalLosses: 0,
          totalPending: 0,
          totalWagered: 0,
          totalWon: 0
        },
        pagination: {
          limit,
          offset,
          hasMore: betHistory.length === limit
        }
      });
    } catch (error) {
      console.error("[❌ Ghost History Error]:", error);
      res.status(500).json({ error: "Failed to get bet history" });
    }
  });

  // GET /api/ghost/odds/:newsId - 뉴스별 Odds 조회 (마켓 메이커 시스템 포함)
  app.get('/api/ghost/odds/:newsId', async (req, res) => {
    try {
      const { newsId } = req.params;
      const initialSentiment = parseInt(req.query.initialSentiment as string) || 50; // AI 예측값 (0-100)
      
      let odds = await db.select().from(newsOdds).where(eq(newsOdds.newsId, newsId)).limit(1);
      
      if (odds.length === 0) {
        // 🎰 마켓 메이커 시드 자동 생성 (1000~5000 MANA)
        const seedVolume = 1000 + Math.floor(Math.random() * 4001); // 1000 ~ 5000
        const housePoolA = Math.floor(seedVolume * (initialSentiment / 100));
        const housePoolB = seedVolume - housePoolA;
        
        // 초기 배당률 계산 (하우스 풀 기반)
        const totalPool = housePoolA + housePoolB;
        const initialOddsA = totalPool > 0 ? ((totalPool / housePoolA) * 0.95).toFixed(2) : "1.90";
        const initialOddsB = totalPool > 0 ? ((totalPool / housePoolB) * 0.95).toFixed(2) : "1.90";
        
        console.log(`[🎰 Market Maker] newsId=${newsId}, seed=${seedVolume}, sentiment=${initialSentiment}% → A:${housePoolA} B:${housePoolB}, odds A:${initialOddsA} B:${initialOddsB}`);
        
        // DB에 새 odds 레코드 생성
        const [newOdds] = await db.insert(newsOdds).values({
          newsId,
          totalVotesA: 0,
          totalVotesB: 0,
          housePoolA,
          housePoolB,
          oddsA: initialOddsA,
          oddsB: initialOddsB,
          betCount: 0,
        }).returning();
        
        return res.json({
          ...newOdds,
          oddsA: parseFloat(newOdds.oddsA),
          oddsB: parseFloat(newOdds.oddsB),
          isNew: true
        });
      }

      // 기존 odds가 있는 경우 - 실시간 배당률 재계산 (유저 베팅 + 하우스 풀)
      const existingOdds = odds[0];
      const totalA = existingOdds.housePoolA + existingOdds.totalVotesA;
      const totalB = existingOdds.housePoolB + existingOdds.totalVotesB;
      const totalPool = totalA + totalB;
      
      // 동적 배당률 계산 (5% 수수료 적용)
      const dynamicOddsA = totalA > 0 ? (totalPool / totalA) * 0.95 : 1.90;
      const dynamicOddsB = totalB > 0 ? (totalPool / totalB) * 0.95 : 1.90;

      res.json({
        ...existingOdds,
        oddsA: parseFloat(dynamicOddsA.toFixed(2)),
        oddsB: parseFloat(dynamicOddsB.toFixed(2)),
        totalPoolA: totalA,
        totalPoolB: totalB,
        isNew: false
      });
    } catch (error) {
      console.error("[❌ Ghost Odds Error]:", error);
      res.status(500).json({ error: "Failed to get odds" });
    }
  });

  // GET /api/ghost/leaderboard - 리더보드 조회
  app.get('/api/ghost/leaderboard', async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      
      const leaders = await db.select({
        id: ghostUsers.id,
        points: ghostUsers.points,
        tier: ghostUsers.tier,
        totalBets: ghostUsers.totalBets,
        totalWins: ghostUsers.totalWins,
        winRate: sql<number>`case when total_bets > 0 then round(total_wins::numeric / total_bets * 100, 1) else 0 end`,
      })
        .from(ghostUsers)
        .where(sql`${ghostUsers.totalBets} >= 5`) // 최소 5번 이상 베팅한 유저만
        .orderBy(desc(ghostUsers.points))
        .limit(limit);

      // ID 익명화 (마지막 4자리만 표시)
      const anonymizedLeaders = leaders.map((leader, index) => ({
        rank: index + 1,
        displayId: `***${leader.id.slice(-4)}`,
        points: leader.points,
        tier: calculateTier(leader.points),
        totalBets: leader.totalBets,
        totalWins: leader.totalWins,
        winRate: leader.winRate,
      }));

      res.json({ leaders: anonymizedLeaders });
    } catch (error) {
      console.error("[❌ Ghost Leaderboard Error]:", error);
      res.status(500).json({ error: "Failed to get leaderboard" });
    }
  });

  // ============================================================
  // 🏆 SETTLEMENT API - 뉴스 정산 (Payout System)
  // ============================================================

  // POST /api/ghost/settle/:newsId - 뉴스 결과 정산 (관리자용)
  app.post('/api/ghost/settle/:newsId', async (req, res) => {
    try {
      const { newsId } = req.params;
      const { winner } = req.body; // 'A', 'B', or 'DRAW'

      if (!['A', 'B', 'DRAW'].includes(winner)) {
        return res.status(400).json({ error: "Winner must be 'A', 'B', or 'DRAW'" });
      }

      // 이미 정산된 뉴스인지 확인
      const existingOdds = await db.select().from(newsOdds).where(eq(newsOdds.newsId, newsId)).limit(1);
      if (existingOdds.length > 0 && existingOdds[0].winner) {
        return res.status(400).json({ 
          error: "Already settled", 
          winner: existingOdds[0].winner,
          settledAt: existingOdds[0].settledAt 
        });
      }

      // 해당 뉴스의 PENDING 베팅들 조회
      const pendingBets = await db.select()
        .from(bets)
        .where(and(eq(bets.newsId, newsId), eq(bets.status, 'PENDING')));

      if (pendingBets.length === 0) {
        return res.status(404).json({ error: "No pending bets for this news" });
      }

      let totalPayouts = 0;
      let winnersCount = 0;
      let losersCount = 0;

      // 트랜잭션으로 정산 처리
      await db.transaction(async (tx) => {
        for (const bet of pendingBets) {
          const isWinner = winner === 'DRAW' ? true : bet.choice === winner;
          const payout = isWinner ? bet.potentialWin : 0;

          // 베팅 상태 업데이트
          await tx.update(bets)
            .set({
              status: isWinner ? 'WON' : 'LOST',
              settledAt: new Date(),
              payout: isWinner ? payout : 0
            })
            .where(eq(bets.id, bet.id));

          if (isWinner) {
            // 승자에게 포인트 지급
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
            // 패자 카운트 업데이트
            await tx.update(ghostUsers)
              .set({
                totalLosses: sql`${ghostUsers.totalLosses} + 1`,
                updatedAt: new Date()
              })
              .where(eq(ghostUsers.id, bet.userId));

            losersCount++;
          }
        }

        // newsOdds 테이블에 결과 기록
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

      res.json({
        success: true,
        newsId,
        winner,
        stats: {
          totalBets: pendingBets.length,
          winnersCount,
          losersCount,
          totalPayouts
        }
      });
    } catch (error) {
      console.error("[❌ Ghost Settle Error]:", error);
      res.status(500).json({ error: "Failed to settle bets" });
    }
  });

  // GET /api/ghost/notifications/:userId - 알림 조회 (최근 정산된 베팅)
  app.get('/api/ghost/notifications/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      
      // 최근 24시간 내 정산된 베팅 조회
      const recentSettled = await db.select()
        .from(bets)
        .where(and(
          eq(bets.userId, userId),
          sql`${bets.status} IN ('WON', 'LOST')`,
          gte(bets.settledAt, sql`NOW() - INTERVAL '24 hours'`)
        ))
        .orderBy(desc(bets.settledAt))
        .limit(10);

      // 알림 포맷팅
      const notifications = recentSettled.map(bet => ({
        id: bet.id,
        type: bet.status === 'WON' ? 'win' : 'loss',
        newsTitle: bet.newsTitle || 'News Bet',
        choice: bet.choice,
        amount: bet.amount,
        payout: bet.payout || 0,
        profit: bet.status === 'WON' ? (bet.payout || 0) - bet.amount : -bet.amount,
        settledAt: bet.settledAt,
        message: bet.status === 'WON' 
          ? `🏆 WON (+${bet.payout} MANA)` 
          : `💀 LOST (-${bet.amount} MANA)`
      }));

      // 미확인 알림 개수 (hasUnread)
      const hasUnread = notifications.length > 0;

      res.json({
        notifications,
        hasUnread,
        totalCount: notifications.length
      });
    } catch (error) {
      console.error("[❌ Ghost Notifications Error]:", error);
      res.status(500).json({ error: "Failed to get notifications" });
    }
  });

  // POST /api/ghost/sync - 접속 시 자동 정산 동기화 (클라이언트 localStorage 베팅 확인)
  app.post('/api/ghost/sync', async (req, res) => {
    try {
      const { userId, pendingBetIds } = req.body;

      if (!userId) {
        return res.status(400).json({ error: "userId is required" });
      }

      const betIdsToCheck = Array.isArray(pendingBetIds) ? pendingBetIds : [];
      
      let settledBets: any[] = [];
      let totalWon = 0;
      let totalLost = 0;
      let winsCount = 0;
      let lossesCount = 0;

      if (betIdsToCheck.length > 0) {
        settledBets = await db.select()
          .from(bets)
          .where(and(
            eq(bets.userId, userId),
            sql`${bets.id} = ANY(${betIdsToCheck}::int[])`,
            sql`${bets.status} IN ('WON', 'LOST', 'CANCELLED')`
          ));
      } else {
        settledBets = await db.select()
          .from(bets)
          .where(and(
            eq(bets.userId, userId),
            sql`${bets.status} IN ('WON', 'LOST')`,
            gte(bets.settledAt, sql`NOW() - INTERVAL '48 hours'`)
          ))
          .orderBy(desc(bets.settledAt))
          .limit(20);
      }

      const results = settledBets.map(bet => {
        const isWon = bet.status === 'WON';
        const profit = isWon ? (bet.payout || 0) : -bet.amount;
        
        if (isWon) {
          totalWon += bet.payout || 0;
          winsCount++;
        } else if (bet.status === 'LOST') {
          totalLost += bet.amount;
          lossesCount++;
        }

        return {
          betId: bet.id,
          newsId: bet.newsId,
          newsTitle: bet.newsTitle || 'News Bet',
          choice: bet.choice,
          amount: bet.amount,
          status: bet.status,
          payout: bet.payout || 0,
          profit,
          settledAt: bet.settledAt
        };
      });

      const [currentUser] = await db.select()
        .from(ghostUsers)
        .where(eq(ghostUsers.id, userId))
        .limit(1);

      res.json({
        synced: true,
        settledBets: results,
        summary: {
          totalSettled: results.length,
          winsCount,
          lossesCount,
          totalWon,
          totalLost,
          netProfit: totalWon - totalLost
        },
        currentBalance: currentUser?.points || 0,
        currentTier: currentUser?.tier || 'Newbie'
      });
    } catch (error) {
      console.error("[❌ Ghost Sync Error]:", error);
      res.status(500).json({ error: "Failed to sync bets" });
    }
  });

  // GET /api/ghost/stats/global - 전체 통계 (글로벌)
  app.get('/api/ghost/stats/global', async (req, res) => {
    try {
      const [globalStats] = await db.select({
        totalUsers: sql<number>`count(distinct id)`,
        totalBetsPlaced: sql<number>`(SELECT count(*) FROM bets)`,
        totalManaWagered: sql<number>`(SELECT coalesce(sum(amount), 0) FROM bets)`,
        totalManaPaid: sql<number>`(SELECT coalesce(sum(payout), 0) FROM bets WHERE status = 'WON')`,
      }).from(ghostUsers);

      // 최근 활동 (24시간)
      const [recentActivity] = await db.select({
        recentBets: sql<number>`count(*)`,
        recentVolume: sql<number>`coalesce(sum(amount), 0)`,
      })
        .from(bets)
        .where(gte(bets.createdAt, sql`NOW() - INTERVAL '24 hours'`));

      res.json({
        global: globalStats,
        recent24h: recentActivity
      });
    } catch (error) {
      console.error("[❌ Ghost Global Stats Error]:", error);
      res.status(500).json({ error: "Failed to get global stats" });
    }
  });

  // POST /api/ghost/spend - 범용 MANA 차감 (전문가 소환, 질문 등)
  app.post('/api/ghost/spend', async (req, res) => {
    try {
      const { userId, amount, reason } = req.body;
      
      if (!userId || !amount) {
        return res.status(400).json({ error: "Missing userId or amount" });
      }
      if (amount < 1 || amount > 1000) {
        return res.status(400).json({ error: "Amount must be between 1 and 1000" });
      }

      const [user] = await db.select().from(ghostUsers).where(eq(ghostUsers.id, userId)).limit(1);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      if (user.points < amount) {
        return res.status(400).json({ error: "Insufficient MANA", currentPoints: user.points });
      }

      const [updatedUser] = await db.update(ghostUsers)
        .set({
          points: sql`${ghostUsers.points} - ${amount}`,
          updatedAt: new Date(),
        })
        .where(eq(ghostUsers.id, userId))
        .returning();

      console.log(`[💸 MANA Spent] User ${userId}: -${amount} MANA (${reason || 'unknown'})`);

      res.json({
        success: true,
        spent: amount,
        reason: reason || null,
        user: {
          ...updatedUser,
          tier: calculateTier(updatedUser.points),
        }
      });
    } catch (error) {
      console.error("[❌ Ghost Spend Error]:", error);
      res.status(500).json({ error: "Failed to spend MANA" });
    }
  });

  // 🚫 DISABLED: News analysis API (뉴스 기능 비활성화)
  app.post('/api/news/analysis', async (req, res) => {
    res.status(410).json({ success: false, error: 'News feature has been disabled' });
  });

  // 🚫 DISABLED: Chat Chaos Multi-Persona API (뉴스 기능 비활성화)
  app.post('/api/news/chaos-chat', async (req, res) => {
    res.status(410).json({ success: false, error: 'News feature has been disabled' });
  });

  // ============================================================
  // 🛡️ ECONOMY SAFEGUARDS - 12-Hour Login Bonus & Bankruptcy Rescue
  // ============================================================

  const ECONOMY_CONFIG = {
    LOGIN_BONUS_AMOUNT: 50,
    LOGIN_BONUS_COOLDOWN_MS: 12 * 60 * 60 * 1000, // 12 hours (matches news cycle)
    LOGIN_BONUS_MAX_BALANCE: 1000, // Only grant if balance < 1000
    FREE_REFILL_AMOUNT: 50,
    FREE_REFILL_COOLDOWN_MS: 6 * 60 * 60 * 1000, // 6 hours
    BANKRUPTCY_THRESHOLD: 20,
    MAX_FREE_MANA_BALANCE: 1000, // Cannot exceed 1000 via free methods
  };

  // POST /api/ghost/:userId/daily-bonus - 12시간 주기 로그인 보너스
  app.post('/api/ghost/:userId/daily-bonus', async (req, res) => {
    const { userId } = req.params;

    try {
      const [user] = await db.select().from(ghostUsers).where(eq(ghostUsers.id, userId)).limit(1);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Cap rule: No bonus if balance >= 1000
      if (user.points >= ECONOMY_CONFIG.LOGIN_BONUS_MAX_BALANCE) {
        return res.json({
          claimed: false,
          message: "Balance too high for free bonus",
          reason: "balance_cap",
          user
        });
      }

      // 12-hour cooldown check
      if (user.lastRefillTime) {
        const lastBonusTime = new Date(user.lastRefillTime).getTime();
        const now = Date.now();
        const timeSinceLastBonus = now - lastBonusTime;

        if (timeSinceLastBonus < ECONOMY_CONFIG.LOGIN_BONUS_COOLDOWN_MS) {
          const remainingMs = ECONOMY_CONFIG.LOGIN_BONUS_COOLDOWN_MS - timeSinceLastBonus;
          const remainingHours = Math.floor(remainingMs / (60 * 60 * 1000));
          const remainingMins = Math.floor((remainingMs % (60 * 60 * 1000)) / 60000);

          return res.json({
            claimed: false,
            message: `Next bonus in ${remainingHours}h ${remainingMins}m`,
            reason: "cooldown",
            remainingMs,
            user
          });
        }
      }

      // Grant 12-hour login bonus
      const [updatedUser] = await db.update(ghostUsers)
        .set({
          points: sql`LEAST(${ghostUsers.points} + ${ECONOMY_CONFIG.LOGIN_BONUS_AMOUNT}, ${ECONOMY_CONFIG.MAX_FREE_MANA_BALANCE})`,
          lastRefillTime: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(ghostUsers.id, userId))
        .returning();

      console.log(`[🎁 Login Bonus] User ${userId} claimed +${ECONOMY_CONFIG.LOGIN_BONUS_AMOUNT} MANA (12h cycle)`);

      res.json({
        claimed: true,
        bonusAmount: ECONOMY_CONFIG.LOGIN_BONUS_AMOUNT,
        message: `News Updated! +${ECONOMY_CONFIG.LOGIN_BONUS_AMOUNT} MANA Refilled`,
        user: updatedUser
      });
    } catch (error) {
      console.error("[❌ Login Bonus Error]:", error);
      res.status(500).json({ error: "Failed to process login bonus" });
    }
  });

  // POST /api/ghost/:userId/free-refill - 파산 구제 무료 충전
  app.post('/api/ghost/:userId/free-refill', async (req, res) => {
    const { userId } = req.params;

    try {
      const [user] = await db.select().from(ghostUsers).where(eq(ghostUsers.id, userId)).limit(1);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // 파산 상태 체크 (잔액 < BANKRUPTCY_THRESHOLD)
      if (user.points >= ECONOMY_CONFIG.BANKRUPTCY_THRESHOLD) {
        return res.status(400).json({
          error: "Not eligible for free refill",
          message: `Balance must be below ${ECONOMY_CONFIG.BANKRUPTCY_THRESHOLD} MANA`,
          currentBalance: user.points
        });
      }

      // 쿨다운 체크 (6시간)
      if (user.lastRefillTime) {
        const cooldownEnds = new Date(user.lastRefillTime).getTime() + ECONOMY_CONFIG.FREE_REFILL_COOLDOWN_MS;
        const now = Date.now();

        if (now < cooldownEnds) {
          const remainingMs = cooldownEnds - now;
          const remainingMins = Math.ceil(remainingMs / 60000);
          const remainingHours = Math.floor(remainingMins / 60);
          const mins = remainingMins % 60;

          return res.status(429).json({
            error: "Cooldown active",
            message: `Please wait ${remainingHours}h ${mins}m before next refill`,
            cooldownEndsAt: new Date(cooldownEnds).toISOString(),
            remainingMs
          });
        }
      }

      // 무료 충전 지급 (1000 cap 적용)
      const [updatedUser] = await db.update(ghostUsers)
        .set({
          points: sql`LEAST(${ghostUsers.points} + ${ECONOMY_CONFIG.FREE_REFILL_AMOUNT}, ${ECONOMY_CONFIG.MAX_FREE_MANA_BALANCE})`,
          lastRefillTime: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(ghostUsers.id, userId))
        .returning();

      console.log(`[🆘 Free Refill] User ${userId} received +${ECONOMY_CONFIG.FREE_REFILL_AMOUNT} MANA (bankruptcy rescue)`);

      res.json({
        success: true,
        refillAmount: ECONOMY_CONFIG.FREE_REFILL_AMOUNT,
        message: `Rescued! +${ECONOMY_CONFIG.FREE_REFILL_AMOUNT} MANA`,
        user: updatedUser,
        nextRefillAvailable: new Date(Date.now() + ECONOMY_CONFIG.FREE_REFILL_COOLDOWN_MS).toISOString()
      });
    } catch (error) {
      console.error("[❌ Free Refill Error]:", error);
      res.status(500).json({ error: "Failed to process free refill" });
    }
  });

  // ============================================================
  // 🔍 STOCK SYMBOL SEARCH - Find tickers by company name
  // ============================================================

  app.get('/api/search-stock', async (req, res) => {
    try {
      const query = (req.query.q as string) || '';
      
      if (!query || query.length < 1) {
        return res.status(400).json({ error: "Query parameter 'q' is required" });
      }

      const results = await searchSymbol(query);
      res.json({ 
        success: true, 
        query,
        results 
      });
    } catch (error) {
      console.error('[Stock Search Error]:', error);
      res.status(500).json({ error: "Failed to search stocks" });
    }
  });

  // ============================================================
  // 📊 PALANTIR WEEKLY INSIGHT - Market Sentiment Analysis
  // ============================================================

  // 🚫 DISABLED: Palantir Watchdog (30분마다 PLTR 주가 모니터링)
  // initializePalantirWatchdog();
  console.log('[Palantir] Watchdog DISABLED');

  app.get('/api/palantir/round', async (req, res) => {
    try {
      const lang = (req.query.lang as string) || 'en';
      const round = await getActivePredictionRound() || await getLatestPredictionRound();
      
      console.log('[Palantir API] Round data:', round ? { id: round.id, ticker: round.ticker, status: round.status, chatHistoryLength: (round.chatHistory as any[])?.length || 0 } : 'null');
      
      if (!round) {
        console.log('[Palantir API] No round found, returning null');
        return res.json({ round: null, message: "No active prediction round" });
      }

      const sentiment = await getSentimentRatio(round.id);
      
      let chatHistory = round.chatHistory as any[];
      if (lang !== 'en' && chatHistory && chatHistory.length > 0) {
        chatHistory = await translateChatHistory(chatHistory, lang);
      }

      res.json({
        round: {
          id: round.id,
          ticker: round.ticker,
          status: round.status,
          targetPriceCondition: round.targetPriceCondition,
          targetDate: round.targetDate,
          startPrice: round.startPrice,
          currentPrice: round.currentPrice,
          priceChangePercent: round.priceChangePercent,
          bullVotes: round.bullVotes,
          bearVotes: round.bearVotes,
          chatHistory: chatHistory,
          winnerSide: round.winnerSide,
          createdAt: round.createdAt
        },
        sentiment
      });
    } catch (error) {
      console.error('[Palantir API Error]:', error);
      res.status(500).json({ error: "Failed to fetch prediction round" });
    }
  });

  app.post('/api/palantir/vote', async (req, res) => {
    try {
      const { roundId, choice, ghostUserId, userId, predictionPercent } = req.body;

      if (!roundId || !choice) {
        return res.status(400).json({ error: "roundId and choice are required" });
      }

      if (!['BULL', 'BEAR'].includes(choice)) {
        return res.status(400).json({ error: "choice must be 'BULL' or 'BEAR'" });
      }

      if (!ghostUserId && !userId) {
        return res.status(400).json({ error: "ghostUserId or userId is required" });
      }

      if (predictionPercent !== undefined) {
        const percent = parseFloat(predictionPercent);
        if (isNaN(percent) || percent < -20 || percent > 20) {
          return res.status(400).json({ error: "predictionPercent must be between -20 and 20" });
        }
        console.log(`[Palantir Vote] User prediction: ${percent >= 0 ? '+' : ''}${percent.toFixed(1)}%`);
      }

      const result = await voteOnPrediction(roundId, choice, ghostUserId, userId);

      if (!result.success) {
        return res.status(400).json({ error: result.error });
      }

      const sentiment = await getSentimentRatio(roundId);

      res.json({ success: true, sentiment, predictionPercent: predictionPercent || null });
    } catch (error) {
      console.error('[Palantir Vote Error]:', error);
      res.status(500).json({ error: "Failed to submit vote" });
    }
  });

  app.get('/api/palantir/sentiment/:roundId', async (req, res) => {
    try {
      const roundId = parseInt(req.params.roundId);
      const sentiment = await getSentimentRatio(roundId);
      res.json({ sentiment });
    } catch (error) {
      console.error('[Palantir Sentiment Error]:', error);
      res.status(500).json({ error: "Failed to fetch sentiment" });
    }
  });

  app.post('/api/palantir/update-news', async (req, res) => {
    try {
      const result = await updatePalantirNews();
      if (!result.success) {
        return res.status(400).json(result);
      }
      res.json(result);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      console.error('[Palantir Update News Error]:', errorMessage);
      res.status(500).json({ 
        success: false, 
        newFacts: 0, 
        totalFacts: 0, 
        message: `News update failed: ${errorMessage}` 
      });
    }
  });

  app.get('/api/palantir/knowledge', async (req, res) => {
    try {
      const ticker = (req.query.ticker as string) || 'PLTR';
      const limitStr = req.query.limit as string | undefined;
      const parsedLimit = limitStr ? parseInt(limitStr, 10) : 20;
      
      if (isNaN(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
        return res.status(400).json({ success: false, items: [], message: 'Limit must be a number between 1 and 100' });
      }
      
      const items = await getKnowledgeItems(ticker, parsedLimit);
      res.json({ success: true, items, count: items.length });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      console.error('[Palantir Knowledge Error]:', errorMessage);
      res.status(500).json({ success: false, items: [], message: `Failed to fetch knowledge items: ${errorMessage}` });
    }
  });

  app.get('/api/palantir/price-history', async (req, res) => {
    try {
      const ticker = (req.query.ticker as string) || 'PLTR';
      const days = parseInt(req.query.days as string) || 7;
      
      const history = await db.select()
        .from(priceHistory)
        .where(eq(priceHistory.ticker, ticker))
        .orderBy(desc(priceHistory.recordedAt))
        .limit(days * 24);
      
      res.json({ 
        success: true, 
        history: history.reverse().map(h => ({
          id: h.id,
          ticker: h.ticker,
          currentPrice: parseFloat(h.currentPrice),
          aiTargetPrice: h.aiTargetPrice ? parseFloat(h.aiTargetPrice) : null,
          priceChangePercent: h.priceChangePercent ? parseFloat(h.priceChangePercent) : null,
          recordedAt: h.recordedAt
        }))
      });
    } catch (error) {
      console.error('[Palantir Price History Error]:', error);
      res.status(500).json({ success: false, history: [] });
    }
  });

  app.get('/api/debate', async (req, res) => {
    try {
      const ticker = req.query.ticker as string;
      const lang = (req.query.lang as 'ko' | 'en') || 'ko';
      
      if (!ticker) {
        return res.status(400).json({ 
          success: false, 
          error: 'ticker parameter is required' 
        });
      }
      
      console.log(`[API /api/debate] Generating debate for ${ticker} (${lang})`);
      const result = await generateDebateScript(ticker, lang);
      
      res.json({ success: true, ...result });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[API /api/debate Error]:', errorMessage);
      res.status(500).json({ success: false, error: errorMessage });
    }
  });

  // 📈 Stock Chat API - 드릴다운 오케스트레이터 기반 채팅
  app.post('/api/stock-chat', async (req, res) => {
    try {
      const { ticker, message, sessionId, language = 'ko' } = req.body;
      
      if (!ticker || !sessionId) {
        return res.status(400).json({ 
          success: false, 
          error: 'ticker and sessionId are required' 
        });
      }
      
      console.log(`[API /api/stock-chat] Chat for ${ticker}, session: ${sessionId}`);
      
      // 드릴다운 인사이트 가져오기
      const drillDown = await getDrillDownInsights(sessionId, ticker, language, 5);
      
      if (!drillDown) {
        // 모든 모드가 소진됨
        return res.json({
          success: true,
          mode: null,
          message: language === 'ko' 
            ? '모든 분석 모드를 완료했습니다. 추가 질문이 있으시면 새 세션을 시작해주세요.'
            : 'All analysis modes completed. Please start a new session for additional questions.',
          insights: [],
          sources: [],
          exhausted: true
        });
      }
      
      // Gemini로 답변 생성
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
      const model = genAI.getGenerativeModel({ 
        model: 'gemini-2.0-flash',
        generationConfig: { temperature: 0.7, maxOutputTokens: 1024 }
      });
      
      const modeDescriptions: Record<string, { ko: string; en: string }> = {
        NEWS: { ko: '최신 뉴스', en: 'Latest News' },
        FINANCIALS: { ko: '재무제표 분석', en: 'Financial Analysis' },
        SENTIMENT: { ko: '애널리스트 의견', en: 'Analyst Sentiment' },
        RISK: { ko: '리스크 분석', en: 'Risk Analysis' }
      };
      
      const modeInfo = modeDescriptions[drillDown.mode] || modeDescriptions.NEWS;
      const insightContext = drillDown.formatted;
      
      const prompt = language === 'ko'
        ? `당신은 ${ticker} 전문 금융 분석가입니다. 현재 "${modeInfo.ko}" 모드입니다.

아래 인사이트 데이터를 바탕으로 사용자 질문에 답변하세요:

=== 인사이트 데이터 ===
${insightContext}

=== 사용자 질문 ===
${message || `${ticker}에 대해 알려주세요.`}

=== 답변 규칙 ===
1. 주어진 인사이트 데이터만 사용하세요
2. 한국어로 자연스럽게 답변하세요
3. 핵심 정보를 간결하게 전달하세요
4. 출처를 언급하세요`
        : `You are a financial analyst specializing in ${ticker}. Current mode: "${modeInfo.en}".

Answer based on the insight data below:

=== INSIGHT DATA ===
${insightContext}

=== USER QUESTION ===
${message || `Tell me about ${ticker}.`}

=== RESPONSE RULES ===
1. Use only the provided insight data
2. Be concise and informative
3. Cite sources when appropriate`;
      
      const result = await model.generateContent(prompt);
      const response = result.response.text();
      
      // 출처 정보 추출
      const sources = drillDown.insights.map((i: InsightCard) => ({
        title: i.title,
        source: i.source,
        url: i.url,
        date: i.date
      }));
      
      res.json({
        success: true,
        mode: drillDown.mode,
        modeLabel: modeInfo[language as 'ko' | 'en'],
        response,
        insights: drillDown.insights,
        sources,
        exhausted: false
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[API /api/stock-chat Error]:', errorMessage);
      res.status(500).json({ success: false, error: errorMessage });
    }
  });

  // 📈 Stock Chat Session Clear API
  app.delete('/api/stock-chat/session', async (req, res) => {
    try {
      const { ticker, sessionId } = req.body;
      
      if (!ticker || !sessionId) {
        return res.status(400).json({ 
          success: false, 
          error: 'ticker and sessionId are required' 
        });
      }
      
      clearConversationState(sessionId, ticker);
      res.json({ success: true, message: 'Session cleared' });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[API /api/stock-chat/session Error]:', errorMessage);
      res.status(500).json({ success: false, error: errorMessage });
    }
  });

  // 📈 Stock Quote API - 주식 시세 조회
  app.get('/api/stock/quote', async (req, res) => {
    try {
      const ticker = req.query.ticker as string;
      
      if (!ticker) {
        return res.status(400).json({ 
          success: false, 
          error: 'ticker parameter is required' 
        });
      }
      
      const { getStockData } = await import('./services/marketService');
      const stockData = await getStockData(ticker.toUpperCase());
      
      if (!stockData || stockData.currentPrice === null) {
        return res.status(404).json({ 
          success: false, 
          error: `No data found for ticker: ${ticker}` 
        });
      }
      
      res.json({ 
        success: true, 
        data: stockData 
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[Stock Quote Error]:', errorMessage);
      res.status(500).json({ success: false, error: errorMessage });
    }
  });

  // 📈 Stock Prediction API - 주식 예측 등록
  app.post('/api/stock/predict', async (req, res) => {
    try {
      const { ticker, predictedPercent, predictedPrice, betAmount, ghostUserId, userId } = req.body;
      
      if (!ticker || predictedPercent === undefined || !predictedPrice || !betAmount) {
        return res.status(400).json({ 
          success: false, 
          error: 'Missing required fields: ticker, predictedPercent, predictedPrice, betAmount' 
        });
      }
      
      const finalUserId = userId || ghostUserId;
      if (!finalUserId) {
        return res.status(400).json({ 
          success: false, 
          error: 'Either userId or ghostUserId is required' 
        });
      }

      // 현재 사용자의 MANA 잔액 확인
      const ghostUser = await db.select().from(ghostUsers).where(eq(ghostUsers.id, finalUserId)).limit(1);
      
      if (ghostUser.length === 0) {
        return res.status(404).json({ success: false, error: 'User not found' });
      }
      
      const currentPoints = ghostUser[0].points;
      if (currentPoints < betAmount) {
        return res.status(400).json({ 
          success: false, 
          error: `Insufficient balance: ${currentPoints} MANA (need ${betAmount})` 
        });
      }

      // MANA 차감
      await db.update(ghostUsers)
        .set({ points: currentPoints - betAmount })
        .where(eq(ghostUsers.id, finalUserId));

      // 예측 기록 저장 (bets 테이블 활용)
      const predictionDirection = predictedPercent >= 0 ? 'A' : 'B';
      const newsId = `stock_${ticker}_${Date.now()}`;
      const newsTitle = `${ticker} 주가 예측: ${predictedPercent >= 0 ? '+' : ''}${predictedPercent.toFixed(1)}%`;
      
      await db.insert(bets).values({
        userId: finalUserId,
        newsId,
        newsTitle,
        choice: predictionDirection,
        amount: betAmount,
        odds: '1.5',
        potentialWin: Math.round(betAmount * 1.5),
        status: 'PENDING',
      });

      console.log(`[Stock Predict] ✅ ${finalUserId} bet ${betAmount} MANA on ${ticker} ${predictionDirection === 'A' ? 'UP' : 'DOWN'} ${Math.abs(predictedPercent).toFixed(1)}%`);
      
      res.json({ 
        success: true, 
        message: 'Prediction placed successfully',
        prediction: {
          ticker,
          direction: predictedPercent >= 0 ? 'UP' : 'DOWN',
          percent: predictedPercent,
          targetPrice: predictedPrice,
          betAmount,
          remainingBalance: currentPoints - betAmount
        }
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[Stock Predict Error]:', errorMessage);
      res.status(500).json({ success: false, error: errorMessage });
    }
  });

  // ============================================
  // 🎨 Dynamic Pixel Avatar System API
  // ============================================
  
  const isAdminCheck = (req: any): boolean => {
    const userId = req.user?.id;
    const userType = req.user?.userType;
    const userRole = req.user?.role;
    return userType === 'admin' || userId === 'master_admin' || userRole === 'master_admin' || userRole === 'agent_admin';
  };

  // List avatar assets (Admin: all, Non-admin: ACTIVE only)
  app.get('/api/avatar-assets', isAuthenticated, async (req: any, res) => {
    try {
      const isAdmin = isAdminCheck(req);
      const partType = req.query.partType as string | undefined;
      const status = req.query.status as string | undefined;
      const emotionHint = req.query.emotionHint as string | undefined;

      let assets = await db.select().from(avatarAssets).orderBy(avatarAssets.createdAt);
      
      if (!isAdmin) {
        assets = assets.filter(a => a.status === 'ACTIVE');
      } else if (status) {
        assets = assets.filter(a => a.status === status);
      }
      
      if (partType) {
        assets = assets.filter(a => a.partType === partType);
      }
      
      if (emotionHint) {
        assets = assets.filter(a => a.emotionHint === emotionHint);
      }

      res.json({ success: true, assets, isAdmin });
    } catch (error) {
      console.error('[Avatar Assets] List error:', error);
      res.status(500).json({ success: false, error: 'Failed to fetch avatar assets' });
    }
  });

  // Generate new avatar asset (Admin only)
  app.post('/api/avatar-assets/generate', isAuthenticated, async (req: any, res) => {
    try {
      if (!isAdminCheck(req)) {
        return res.status(403).json({ success: false, error: 'Admin access required' });
      }

      const { partType, adminPrompt, stylePreset, emotionHint, tags, overrideProvider } = req.body;
      
      if (!partType || !adminPrompt) {
        return res.status(400).json({ success: false, error: 'partType and adminPrompt are required' });
      }

      const validPartTypes = ['body', 'hair', 'eyes', 'mouth', 'accessory'];
      if (!validPartTypes.includes(partType)) {
        return res.status(400).json({ success: false, error: `Invalid partType. Must be one of: ${validPartTypes.join(', ')}` });
      }

      const styleGuide = stylePreset || 'cryptopunk_pixel';
      const presetPrompt = `2D pixel art, 8-bit retro style, ${styleGuide} aesthetic.`;
      const suffixPrompt = `Minimal colors, white/transparent background, centered, single asset only.`;
      const fullPrompt = `${presetPrompt} ${adminPrompt}. ${suffixPrompt}`;

      // ChatGPT 재현 프롬프트 생성
      const reproPrompt = generateReproPrompt(partType, adminPrompt, styleGuide, emotionHint);
      const negativePrompt = `photorealistic, 3D render, smooth gradients, blur, anti-aliasing, text, watermark, logo, multiple characters, full body, background scene, shadows, reflections`;

      const { getImageProvider } = await import('./imageProviders/providerFactory');
      const provider = getImageProvider(overrideProvider);

      console.log(`[Avatar Generate] Using provider: ${provider.name}, partType: ${partType}`);

      const generatedImages = await provider.generate({
        prompt: fullPrompt,
        n: 1,
        size: '1024x1024',
        quality: 'low',
        background: 'white',
      });

      if (!generatedImages.length || !generatedImages[0].b64) {
        return res.status(500).json({ success: false, error: 'Image generation failed' });
      }

      const rawImageBuffer = Buffer.from(generatedImages[0].b64, 'base64');
      const assetId = generatedImages[0].id;
      
      const rawDir = path.join(process.cwd(), 'public', 'pixel-assets', 'raw', partType);
      await fs.promises.mkdir(rawDir, { recursive: true });
      const rawFilePath = path.join(rawDir, `${assetId}_raw.png`);
      await fs.promises.writeFile(rawFilePath, rawImageBuffer);

      const { pixelize } = await import('./pixelizer/pixelize');
      const pixelizedBuffer = await pixelize(rawImageBuffer, {
        targetSize: 64,
        whiteThreshold: 245,
        centerContent: true,
      });

      const processedDir = path.join(process.cwd(), 'public', 'pixel-assets', partType);
      await fs.promises.mkdir(processedDir, { recursive: true });
      const processedFilePath = path.join(processedDir, `${assetId}.png`);
      await fs.promises.writeFile(processedFilePath, pixelizedBuffer);

      let anchorX = 0, anchorY = 0;
      switch (partType) {
        case 'eyes': anchorY = 24; break;
        case 'mouth': anchorY = 36; break;
        case 'hair': anchorY = 8; break;
        case 'accessory': anchorY = 16; break;
        default: anchorX = 0; anchorY = 0;
      }

      const [newAsset] = await db.insert(avatarAssets).values({
        partType,
        status: 'DRAFT',
        filePath: `/pixel-assets/${partType}/${assetId}.png`,
        rawFilePath: `/pixel-assets/raw/${partType}/${assetId}_raw.png`,
        prompt: fullPrompt,
        adminPrompt,
        provider: provider.name,
        stylePreset: styleGuide,
        paletteVersion: 'cp_v1',
        anchorX,
        anchorY,
        emotionHint: emotionHint || null,
        tags: tags || [],
      }).returning();

      console.log(`[Avatar Generate] ✅ Created asset ${newAsset.id} (${partType})`);

      res.json({ 
        success: true, 
        asset: newAsset,
        preview: {
          raw: newAsset.rawFilePath,
          processed: newAsset.filePath,
        },
        promptInfo: {
          userPrompt: adminPrompt,
          presetPrompt: presetPrompt,
          suffixPrompt: suffixPrompt,
          finalPrompt: fullPrompt,
          reproPrompt: reproPrompt,
          negativePrompt: negativePrompt,
          provider: provider.name,
        }
      });
    } catch (error: any) {
      console.error('[Avatar Generate] Error:', error);
      res.status(500).json({ success: false, error: error.message || 'Generation failed' });
    }
  });

  // Approve asset (Admin only)
  app.post('/api/avatar-assets/:id/approve', isAuthenticated, async (req: any, res) => {
    try {
      if (!isAdminCheck(req)) {
        return res.status(403).json({ success: false, error: 'Admin access required' });
      }

      const assetId = req.params.id;
      
      const [existing] = await db.select().from(avatarAssets).where(eq(avatarAssets.id, assetId));
      if (!existing) {
        return res.status(404).json({ success: false, error: 'Asset not found' });
      }

      if (existing.status === 'ACTIVE') {
        return res.json({ success: true, asset: existing, message: 'Already approved' });
      }

      const [updated] = await db.update(avatarAssets)
        .set({ status: 'ACTIVE', approvedAt: new Date() })
        .where(eq(avatarAssets.id, assetId))
        .returning();

      console.log(`[Avatar Approve] ✅ Asset ${assetId} approved`);
      res.json({ success: true, asset: updated });
    } catch (error: any) {
      console.error('[Avatar Approve] Error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Reject asset (Admin only)
  app.delete('/api/avatar-assets/:id/reject', isAuthenticated, async (req: any, res) => {
    try {
      if (!isAdminCheck(req)) {
        return res.status(403).json({ success: false, error: 'Admin access required' });
      }

      const assetId = req.params.id;
      
      const [existing] = await db.select().from(avatarAssets).where(eq(avatarAssets.id, assetId));
      if (!existing) {
        return res.status(404).json({ success: false, error: 'Asset not found' });
      }

      if (existing.filePath) {
        const processedPath = path.join(process.cwd(), 'public', existing.filePath);
        if (fs.existsSync(processedPath)) fs.unlinkSync(processedPath);
      }
      if (existing.rawFilePath) {
        const rawPath = path.join(process.cwd(), 'public', existing.rawFilePath);
        if (fs.existsSync(rawPath)) fs.unlinkSync(rawPath);
      }

      await db.delete(avatarAssets).where(eq(avatarAssets.id, assetId));

      console.log(`[Avatar Reject] 🗑️ Asset ${assetId} rejected and deleted`);
      res.json({ success: true, message: 'Asset rejected and deleted' });
    } catch (error: any) {
      console.error('[Avatar Reject] Error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Update asset metadata (Admin only)
  app.patch('/api/avatar-assets/:id', isAuthenticated, async (req: any, res) => {
    try {
      if (!isAdminCheck(req)) {
        return res.status(403).json({ success: false, error: 'Admin access required' });
      }

      const assetId = req.params.id;
      const { anchorX, anchorY, emotionHint, tags } = req.body;

      const updates: any = {};
      if (anchorX !== undefined) updates.anchorX = anchorX;
      if (anchorY !== undefined) updates.anchorY = anchorY;
      if (emotionHint !== undefined) updates.emotionHint = emotionHint;
      if (tags !== undefined) updates.tags = tags;

      const [updated] = await db.update(avatarAssets)
        .set(updates)
        .where(eq(avatarAssets.id, assetId))
        .returning();

      if (!updated) {
        return res.status(404).json({ success: false, error: 'Asset not found' });
      }

      res.json({ success: true, asset: updated });
    } catch (error: any) {
      console.error('[Avatar Update] Error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get single asset detail (Admin only for DRAFT, everyone for ACTIVE)
  app.get('/api/avatar-assets/:id', isAuthenticated, async (req: any, res) => {
    try {
      const assetId = req.params.id;
      const isAdmin = isAdminCheck(req);
      
      const [asset] = await db.select().from(avatarAssets).where(eq(avatarAssets.id, assetId));
      
      if (!asset) {
        return res.status(404).json({ success: false, error: 'Asset not found' });
      }
      
      if (asset.status === 'DRAFT' && !isAdmin) {
        return res.status(403).json({ success: false, error: 'Access denied to draft assets' });
      }
      
      res.json({ success: true, asset });
    } catch (error: any) {
      console.error('[Avatar Asset] Get error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Upload external PNG (Admin only)
  app.post('/api/avatar-assets/upload', isAuthenticated, imageUpload.single('file'), async (req: any, res) => {
    try {
      if (!isAdminCheck(req)) {
        return res.status(403).json({ success: false, error: 'Admin access required' });
      }

      if (!req.file) {
        return res.status(400).json({ success: false, error: 'No file uploaded' });
      }

      const { partType, stylePreset, emotionHint } = req.body;
      
      if (!partType) {
        return res.status(400).json({ success: false, error: 'partType is required' });
      }

      const validPartTypes = ['body', 'hair', 'eyes', 'mouth', 'accessory'];
      if (!validPartTypes.includes(partType)) {
        return res.status(400).json({ success: false, error: `Invalid partType. Must be one of: ${validPartTypes.join(', ')}` });
      }

      const warnings: string[] = [];
      const uploadedBuffer = req.file.buffer || await fs.promises.readFile(req.file.path);

      const mimeType = req.file.mimetype;
      if (!mimeType || !mimeType.includes('png')) {
        if (req.file.path) fs.unlinkSync(req.file.path);
        return res.status(400).json({ success: false, error: 'Only PNG files are allowed' });
      }

      if (req.file.size > 5 * 1024 * 1024) {
        if (req.file.path) fs.unlinkSync(req.file.path);
        return res.status(400).json({ success: false, error: 'File size exceeds 5MB limit' });
      }

      const sharp = (await import('sharp')).default;
      const crypto = await import('crypto');

      let metadata;
      try {
        metadata = await sharp(uploadedBuffer).metadata();
      } catch (e) {
        if (req.file.path) fs.unlinkSync(req.file.path);
        return res.status(400).json({ success: false, error: 'Failed to decode image. Invalid PNG.' });
      }

      const { pixelize } = await import('./pixelizer/pixelize');
      let processedBuffer: Buffer;

      if (metadata.width === 64 && metadata.height === 64) {
        processedBuffer = await pixelize(uploadedBuffer, {
          targetSize: 64,
          whiteThreshold: 245,
          centerContent: false,
        });
      } else {
        warnings.push(`resized from ${metadata.width}x${metadata.height} to 64x64`);
        processedBuffer = await pixelize(uploadedBuffer, {
          targetSize: 64,
          whiteThreshold: 245,
          centerContent: true,
        });
      }

      const fingerprint = crypto.createHash('sha256').update(processedBuffer).digest('hex');

      const [existing] = await db.select().from(avatarAssets).where(eq(avatarAssets.fingerprint, fingerprint));
      if (existing) {
        if (req.file.path) fs.unlinkSync(req.file.path);
        return res.status(409).json({ 
          success: false, 
          error: 'Duplicate file detected',
          existingAssetId: existing.id,
          existingAsset: existing
        });
      }

      const assetId = crypto.randomUUID();

      const rawDir = path.join(process.cwd(), 'public', 'pixel-assets', 'raw', partType);
      await fs.promises.mkdir(rawDir, { recursive: true });
      const rawFilePath = path.join(rawDir, `${assetId}_raw.png`);
      await fs.promises.writeFile(rawFilePath, uploadedBuffer);

      const processedDir = path.join(process.cwd(), 'public', 'pixel-assets', partType);
      await fs.promises.mkdir(processedDir, { recursive: true });
      const processedFilePath = path.join(processedDir, `${assetId}.png`);
      await fs.promises.writeFile(processedFilePath, processedBuffer);

      if (req.file.path) fs.unlinkSync(req.file.path);

      let anchorX = 0, anchorY = 0;
      switch (partType) {
        case 'eyes': anchorY = 24; break;
        case 'mouth': anchorY = 36; break;
        case 'hair': anchorY = 8; break;
        case 'accessory': anchorY = 16; break;
        default: anchorX = 0; anchorY = 0;
      }

      const [newAsset] = await db.insert(avatarAssets).values({
        partType,
        status: 'DRAFT',
        filePath: `/pixel-assets/${partType}/${assetId}.png`,
        rawFilePath: `/pixel-assets/raw/${partType}/${assetId}_raw.png`,
        prompt: 'Uploaded externally',
        adminPrompt: null,
        provider: 'upload',
        stylePreset: stylePreset || 'custom',
        paletteVersion: 'cp_v1',
        anchorX,
        anchorY,
        emotionHint: emotionHint || null,
        tags: [],
        fingerprint,
      }).returning();

      console.log(`[Avatar Upload] ✅ Uploaded asset ${newAsset.id} (${partType}) - fingerprint: ${fingerprint.slice(0, 16)}...`);

      res.json({ 
        success: true, 
        asset: newAsset,
        processedImageUrl: newAsset.filePath,
        rawImageUrl: newAsset.rawFilePath,
        warnings,
      });
    } catch (error: any) {
      console.error('[Avatar Upload] Error:', error);
      res.status(500).json({ success: false, error: error.message || 'Upload failed' });
    }
  });

  // Character Profile API
  app.get('/api/character-profiles', isAuthenticated, async (req: any, res) => {
    try {
      const profiles = await db.select().from(characterProfiles).orderBy(characterProfiles.name);
      res.json({ success: true, profiles });
    } catch (error: any) {
      console.error('[Character Profiles] List error:', error);
      res.status(500).json({ success: false, error: 'Failed to fetch character profiles' });
    }
  });

  app.get('/api/character-profiles/:id', isAuthenticated, async (req: any, res) => {
    try {
      const profileId = req.params.id;
      
      const [profile] = await db.select().from(characterProfiles).where(eq(characterProfiles.id, profileId));
      if (!profile) {
        return res.status(404).json({ success: false, error: 'Profile not found' });
      }

      const resolveAsset = async (assetId: string | null) => {
        if (!assetId) return null;
        const [asset] = await db.select().from(avatarAssets).where(eq(avatarAssets.id, assetId));
        return asset?.status === 'ACTIVE' ? asset : null;
      };

      const resolvedAssets = {
        body: await resolveAsset(profile.baseBodyAssetId),
        hair: await resolveAsset(profile.baseHairAssetId),
        accessory: await resolveAsset(profile.baseAccessoryAssetId),
      };

      res.json({ success: true, profile, resolvedAssets });
    } catch (error: any) {
      console.error('[Character Profile] Get error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post('/api/character-profiles', isAuthenticated, async (req: any, res) => {
    try {
      if (!isAdminCheck(req)) {
        return res.status(403).json({ success: false, error: 'Admin access required' });
      }

      const { name, baseBodyAssetId, baseHairAssetId, baseAccessoryAssetId, emotionMap } = req.body;
      
      if (!name) {
        return res.status(400).json({ success: false, error: 'Name is required' });
      }

      const [newProfile] = await db.insert(characterProfiles).values({
        name,
        baseBodyAssetId: baseBodyAssetId || null,
        baseHairAssetId: baseHairAssetId || null,
        baseAccessoryAssetId: baseAccessoryAssetId || null,
        emotionMap: emotionMap || {},
      }).returning();

      console.log(`[Character Profile] ✅ Created profile: ${name}`);
      res.json({ success: true, profile: newProfile });
    } catch (error: any) {
      console.error('[Character Profile] Create error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.patch('/api/character-profiles/:id', isAuthenticated, async (req: any, res) => {
    try {
      if (!isAdminCheck(req)) {
        return res.status(403).json({ success: false, error: 'Admin access required' });
      }

      const profileId = req.params.id;
      const { name, baseBodyAssetId, baseHairAssetId, baseAccessoryAssetId, emotionMap } = req.body;

      const updates: any = { updatedAt: new Date() };
      if (name !== undefined) updates.name = name;
      if (baseBodyAssetId !== undefined) updates.baseBodyAssetId = baseBodyAssetId;
      if (baseHairAssetId !== undefined) updates.baseHairAssetId = baseHairAssetId;
      if (baseAccessoryAssetId !== undefined) updates.baseAccessoryAssetId = baseAccessoryAssetId;
      if (emotionMap !== undefined) updates.emotionMap = emotionMap;

      const [updated] = await db.update(characterProfiles)
        .set(updates)
        .where(eq(characterProfiles.id, profileId))
        .returning();

      if (!updated) {
        return res.status(404).json({ success: false, error: 'Profile not found' });
      }

      console.log(`[Character Profile] ✅ Updated profile: ${profileId}`);
      res.json({ success: true, profile: updated });
    } catch (error: any) {
      console.error('[Character Profile] Update error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.delete('/api/character-profiles/:id', isAuthenticated, async (req: any, res) => {
    try {
      if (!isAdminCheck(req)) {
        return res.status(403).json({ success: false, error: 'Admin access required' });
      }

      const profileId = req.params.id;
      await db.delete(characterProfiles).where(eq(characterProfiles.id, profileId));

      console.log(`[Character Profile] 🗑️ Deleted profile: ${profileId}`);
      res.json({ success: true, message: 'Profile deleted' });
    } catch (error: any) {
      console.error('[Character Profile] Delete error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get current image provider info (Admin only)
  app.get('/api/avatar-system/provider', isAuthenticated, async (req: any, res) => {
    try {
      if (!isAdminCheck(req)) {
        return res.status(403).json({ success: false, error: 'Admin access required' });
      }

      const { getCurrentProviderName, getAvailableProviders } = await import('./imageProviders/providerFactory');
      
      res.json({ 
        success: true, 
        currentProvider: getCurrentProviderName(),
        availableProviders: getAvailableProviders(),
        note: 'Set IMAGE_PROVIDER env var to switch providers (mock|dalle3|gptimage)'
      });
    } catch (error: any) {
      console.error('[Avatar System] Provider info error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // ============================================================================
  // 📰 News Cards Admin API - 관리자 뉴스 카드 관리
  // ============================================================================
  
  const { newsCards, NEWS_CATEGORIES } = await import('@shared/schema');
  const { parseNewsMarkdown, parseQuestionsMarkdown, convertToInsertNewsCard } = await import('./lib/newsMarkdownParser');
  
  app.get('/api/admin/news-cards', isAuthenticated, async (req: any, res) => {
    try {
      if (!isAdminCheck(req)) {
        return res.status(403).json({ success: false, error: 'Admin access required' });
      }
      
      const { category } = req.query;
      
      let cards;
      if (category && category !== 'ALL') {
        cards = await db.select().from(newsCards).where(eq(newsCards.categoryName, category)).orderBy(desc(newsCards.createdAt));
      } else {
        cards = await db.select().from(newsCards).orderBy(desc(newsCards.createdAt));
      }
      
      res.json({ success: true, cards, count: cards.length });
    } catch (error: any) {
      console.error('[News Cards] Get error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });
  
  app.get('/api/news-cards/public', async (req, res) => {
    try {
      const { category, limit = 50 } = req.query;
      
      console.log(`[News Cards] Fetching public cards - category: ${category}, limit: ${limit}, env: ${process.env.NODE_ENV}`);
      
      let rawCards;
      if (category && category !== 'ALL') {
        rawCards = await db.select().from(newsCards)
          .where(eq(newsCards.categoryName, String(category)))
          .orderBy(desc(newsCards.createdAt))
          .limit(Number(limit));
      } else {
        rawCards = await db.select().from(newsCards)
          .orderBy(desc(newsCards.createdAt))
          .limit(Number(limit));
      }
      
      console.log(`[News Cards] Found ${rawCards.length} cards`);
      
      // 🎯 계층형 질문: snake_case → camelCase 변환 (subQuestions 포함)
      const cards = rawCards.map(card => ({
        ...card,
        subQuestions: (card.subQuestions as string[]) || [],
      }));
      
      res.json({ success: true, cards, count: cards.length });
    } catch (error: any) {
      console.error('[News Cards] Public get error:', error);
      console.error('[News Cards] DATABASE_URL exists:', !!process.env.DATABASE_URL);
      res.status(500).json({ 
        success: false, 
        error: error.message,
        dbConnected: false,
        hint: 'Database connection failed. Check DATABASE_URL in production.'
      });
    }
  });
  
  app.get('/api/news-cards/questions', async (req, res) => {
    try {
      const { parentId } = req.query;
      
      const cards = await db.select().from(newsCards)
        .where(eq(newsCards.categoryName, 'QUESTIONS'))
        .orderBy(newsCards.categoryId);
      
      // 특정 상위 질문의 하위 질문만 반환
      if (parentId) {
        const parentCard = cards.find(card => card.categoryId === parentId || card.id === Number(parentId));
        if (parentCard) {
          const subs = (parentCard.subQuestions as string[]) || (parentCard.discussionQuestions as string[]) || [];
          return res.json({ 
            success: true, 
            parentQuestion: parentCard.headline,
            subQuestions: subs
          });
        }
        return res.json({ success: true, parentQuestion: null, subQuestions: [] });
      }
      
      // 전체 상위 질문 목록 반환 (메인 페이지용)
      const parentQuestions = cards.map(card => ({
        id: card.id,
        categoryId: card.categoryId,
        headline: card.headline,
        subQuestions: (card.subQuestions as string[]) || (card.discussionQuestions as string[]) || [],
        subQuestionsCount: ((card.subQuestions as string[]) || (card.discussionQuestions as string[]) || []).length
      }));
      
      res.json({ success: true, questions: parentQuestions });
    } catch (error: any) {
      console.error('[News Cards] Questions error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });
  
  const newsUpload = multer({ storage: multer.memoryStorage() });
  
  app.post('/api/admin/news-cards/upload', isAuthenticated, newsUpload.single('file'), async (req: any, res) => {
    try {
      if (!isAdminCheck(req)) {
        return res.status(403).json({ success: false, error: 'Admin access required' });
      }
      
      if (!req.file) {
        return res.status(400).json({ success: false, error: 'No file uploaded' });
      }
      
      const { category } = req.body;
      if (!category || !NEWS_CATEGORIES.includes(category)) {
        return res.status(400).json({ success: false, error: 'Invalid category' });
      }
      
      const content = req.file.buffer.toString('utf-8');
      const filename = req.file.originalname || '';
      
      console.log(`[News Cards] 📄 Parsing file: ${filename}`);
      
      // QUESTIONS 카테고리는 별도 파서 사용 (Parent Question 형식)
      // 파일명에서 날짜 추출하여 ID에 포함 (예: SP-1223-001)
      const parsed = category === 'QUESTIONS' 
        ? parseQuestionsMarkdown(content, filename)
        : parseNewsMarkdown(content, category, filename);
      
      if (parsed.length === 0) {
        return res.status(400).json({ success: false, error: 'No valid cards found in file' });
      }
      
      const insertedCards = [];
      for (const card of parsed) {
        try {
          const existing = await db.select().from(newsCards).where(eq(newsCards.categoryId, card.categoryId));
          
          if (existing.length > 0) {
            const [updated] = await db.update(newsCards)
              .set(convertToInsertNewsCard(card))
              .where(eq(newsCards.categoryId, card.categoryId))
              .returning();
            insertedCards.push(updated);
          } else {
            const [inserted] = await db.insert(newsCards)
              .values(convertToInsertNewsCard(card))
              .returning();
            insertedCards.push(inserted);
          }
        } catch (insertError: any) {
          console.error(`[News Cards] Insert/Update error for ${card.categoryId}:`, insertError.message);
        }
      }
      
      console.log(`[News Cards] ✅ Uploaded ${insertedCards.length} cards for category ${category}`);
      res.json({ 
        success: true, 
        message: `Successfully processed ${insertedCards.length} cards`,
        cards: insertedCards,
        parsed: parsed.length
      });
    } catch (error: any) {
      console.error('[News Cards] Upload error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });
  
  app.delete('/api/admin/news-cards/:id', isAuthenticated, async (req: any, res) => {
    try {
      if (!isAdminCheck(req)) {
        return res.status(403).json({ success: false, error: 'Admin access required' });
      }
      
      const cardId = parseInt(req.params.id);
      await db.delete(newsCards).where(eq(newsCards.id, cardId));
      
      console.log(`[News Cards] 🗑️ Deleted card: ${cardId}`);
      res.json({ success: true, message: 'Card deleted' });
    } catch (error: any) {
      console.error('[News Cards] Delete error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });
  
  app.delete('/api/admin/news-cards/category/:categoryName', isAuthenticated, async (req: any, res) => {
    try {
      if (!isAdminCheck(req)) {
        return res.status(403).json({ success: false, error: 'Admin access required' });
      }
      
      const { categoryName } = req.params;
      const deleted = await db.delete(newsCards).where(eq(newsCards.categoryName, categoryName)).returning();
      
      console.log(`[News Cards] 🗑️ Deleted ${deleted.length} cards from category ${categoryName}`);
      res.json({ success: true, message: `Deleted ${deleted.length} cards`, count: deleted.length });
    } catch (error: any) {
      console.error('[News Cards] Delete category error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });
  
  app.get('/api/admin/news-cards/stats', isAuthenticated, async (req: any, res) => {
    try {
      if (!isAdminCheck(req)) {
        return res.status(403).json({ success: false, error: 'Admin access required' });
      }
      
      const stats = await Promise.all(
        NEWS_CATEGORIES.map(async (cat) => {
          const count = await db.select({ count: sql<number>`count(*)` })
            .from(newsCards)
            .where(eq(newsCards.categoryName, cat));
          return { category: cat, count: Number(count[0]?.count || 0) };
        })
      );
      
      const total = stats.reduce((acc, s) => acc + s.count, 0);
      
      res.json({ success: true, stats, total });
    } catch (error: any) {
      console.error('[News Cards] Stats error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // 🧪 V406: Gemini 로깅 테스트 엔드포인트
  app.get('/api/test/gemini-logging', async (req: any, res) => {
    try {
      const { logGeminiUsage } = await import('./utils/tokenLogger');
      
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ success: false, error: 'GEMINI_API_KEY not configured' });
      }
      
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
      
      const requestStartTime = Date.now();
      const prompt = 'Say "Hello, logging test!" in exactly 5 words.';
      
      console.log('[🧪 TEST] Starting Gemini logging test...');
      
      const result = await model.generateContent(prompt);
      const text = result.response?.text() || '';
      const usageMetadata = (result.response as any).usageMetadata;
      
      console.log('[🧪 TEST] Gemini response:', text);
      console.log('[🧪 TEST] Usage metadata:', usageMetadata);
      
      // 로깅 실행
      await logGeminiUsage({
        model: 'gemini-2.0-flash-lite',
        promptTokens: usageMetadata?.promptTokenCount || Math.ceil(prompt.length / 4),
        completionTokens: usageMetadata?.candidatesTokenCount || Math.ceil(text.length / 4),
        feature: 'test-gemini-logging',
        requestStartTime,
        metadata: { test: true, prompt, response: text }
      });
      
      console.log('[🧪 TEST] Logging call completed');
      
      // DB에 레코드가 생성되었는지 확인
      const recentRecords = await db.select()
        .from(tokenUsage)
        .where(eq(tokenUsage.feature, 'test-gemini-logging'))
        .orderBy(sql`timestamp DESC`)
        .limit(1);
      
      const dbVerified = recentRecords.length > 0;
      console.log('[🧪 TEST] DB verification:', dbVerified ? 'SUCCESS' : 'FAILED');
      
      res.json({
        success: true,
        geminiResponse: text,
        usageMetadata,
        dbVerified,
        dbRecord: recentRecords[0] || null
      });
    } catch (error: any) {
      console.error('[🧪 TEST] Gemini logging test failed:', error);
      res.status(500).json({ success: false, error: error.message, stack: error.stack });
    }
  });

}
