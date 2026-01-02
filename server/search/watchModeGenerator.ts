/**
 * 🎬 V59.0 Watch Mode Generator
 * 
 * 관전 모드: 첫 4턴 후 추가 LLM 호출 1회로 30턴 시나리오 생성
 * 
 * STRICT RULES:
 * - 새 검색 금지 (SEARCH_LOCK)
 * - 새 사실 생성 금지
 * - FullCatalog + 첫 응답(4턴) + 12슬롯 perspectives만 사용
 * - citations [n]은 FullCatalog id 체계만 사용 (id=1..N)
 */

import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export interface WatchModeTurn {
  i: number;
  speakerId: string;
  speakerLabel: string;
  text: string;
  linkedReceiptIds: number[];
  typingHint: {
    showMs: number;
    dualTypingChance: number;
  };
}

export interface WatchModeScript {
  scriptId: string;
  turns: WatchModeTurn[];
  cadence: {
    baseMs: number;
    jitterMs: number;
  };
  rules: {
    noNewSearch: boolean;
    noNewFacts: boolean;
    citationsMustUseFullCatalog: boolean;
  };
}

export interface FullCatalogItem {
  id: number;
  title: string;
  snippet: string;
  source: string;
  link: string;
  displayLink?: string;
}

export interface Perspective {
  name: string;
  role?: string;
  dialogue?: string;
  label?: string;
  basis?: string;
  linkedReceiptIds?: number[];
  slotId?: string;
}

export interface WatchModeInput {
  question: string;
  fullCatalog: FullCatalogItem[];
  perspectives: Perspective[];
  initialTurns: { name: string; message: string }[];
  groupChatId: number;
}

/**
 * 🎬 Generate 30-turn watch mode script
 * Uses only existing FullCatalog + perspectives (no new search)
 */
export async function generateWatchModeScript(input: WatchModeInput): Promise<WatchModeScript> {
  const traceId = `WM-${Date.now().toString(36)}`;
  console.log(`\n[🎬 V59.0 WATCH MODE] ═══════════════════════════════════════`);
  console.log(`[🎬 V59.0] TRACE_ID=${traceId} groupChatId=${input.groupChatId}`);
  console.log(`[🎬 V59.0] SEARCH_LOCK=true (추가 검색 절대 금지)`);
  console.log(`[🎬 V59.0] fullCatalog=${input.fullCatalog.length}개, perspectives=${input.perspectives.length}개, initialTurns=${input.initialTurns.length}개`);
  
  const scriptId = `watch-${input.groupChatId}-${Date.now()}`;
  
  // Build context from FullCatalog
  const catalogContext = input.fullCatalog.slice(0, 10).map(item => 
    `[${item.id}] ${item.title}: ${item.snippet.slice(0, 150)}...`
  ).join('\n');
  
  // Build speaker list from perspectives
  const speakerList = input.perspectives.slice(0, 8).map(p => ({
    id: p.name.replace(/\s+/g, '_').toLowerCase(),
    label: p.label || p.name,
    role: p.role || 'commentator'
  }));
  
  // Build initial turns context
  const initialContext = input.initialTurns.map((t, i) => 
    `턴${i + 1} (${t.name}): "${t.message.slice(0, 100)}..."`
  ).join('\n');
  
  const prompt = `[V59.0 Watch Mode Script Generator]

당신은 토론 시나리오 작가입니다. 아래 재료만 사용하여 30턴의 후속 대화를 생성하세요.

🚨 STRICT RULES (절대 준수):
1. 새로운 사실 생성 금지 - FullCatalog에 없는 정보 사용 불가
2. 모든 인용은 [n] 형식으로 FullCatalog id만 사용
3. 각 턴은 1-2문장, 최대 80자
4. SNL 핑퐁 스타일: 짧고 날카롭게, 반말 사용

📋 FullCatalog (사용 가능한 영수증):
${catalogContext}

👥 Speakers (사용 가능한 발언자):
${speakerList.map(s => `- ${s.id}: ${s.label} (${s.role})`).join('\n')}

📜 Initial Turns (이미 진행된 대화):
${initialContext}

🎯 질문: ${input.question}

위 재료만 사용하여 30턴의 후속 대화를 JSON 배열로 생성하세요.
각 턴은 다음 형식입니다:
{
  "i": 턴번호(5부터 시작),
  "speakerId": "발언자_id",
  "speakerLabel": "화면표시명",
  "text": "1-2문장 발언 [n]",
  "linkedReceiptIds": [사용한 영수증 id들]
}

중요: 
- 연속으로 같은 발언자 3번 이상 금지
- 다양한 발언자 순환
- [n] 인용은 linkedReceiptIds에 반드시 포함

JSON 배열만 출력하세요:`;

  try {
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash',
      safetySettings: [
        { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
        { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
        { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
        { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE }
      ]
    });
    
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.9,
        topP: 0.95,
        maxOutputTokens: 4096
      }
    });
    
    const responseText = result.response.text();
    console.log(`[🎬 V59.0] LLM response length: ${responseText.length}`);
    
    // Parse JSON from response
    const jsonMatch = responseText.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      throw new Error('No JSON array found in response');
    }
    
    const rawTurns = JSON.parse(jsonMatch[0]) as any[];
    console.log(`[🎬 V59.0] Parsed ${rawTurns.length} turns`);
    
    // Transform to WatchModeTurn format with typing hints
    const turns: WatchModeTurn[] = rawTurns.slice(0, 30).map((t, idx) => ({
      i: t.i || (idx + 5),
      speakerId: t.speakerId || speakerList[idx % speakerList.length]?.id || 'unknown',
      speakerLabel: t.speakerLabel || t.speakerId || 'Unknown',
      text: (t.text || '').slice(0, 200),
      linkedReceiptIds: Array.isArray(t.linkedReceiptIds) ? t.linkedReceiptIds : [],
      typingHint: {
        showMs: 1200 + Math.random() * 1000,
        dualTypingChance: Math.random() < 0.18 ? 0.18 : 0
      }
    }));
    
    const script: WatchModeScript = {
      scriptId,
      turns,
      cadence: {
        baseMs: 12000,
        jitterMs: 3000
      },
      rules: {
        noNewSearch: true,
        noNewFacts: true,
        citationsMustUseFullCatalog: true
      }
    };
    
    console.log(`[🎬 V59.0] watch_script_ready: ${turns.length} turns generated`);
    console.log(`[🎬 V59.0] ═══════════════════════════════════════\n`);
    
    return script;
    
  } catch (error) {
    console.error(`[❌ V59.0 WATCH MODE ERROR] TRACE_ID=${traceId}`, error);
    
    // Fallback: Generate simple placeholder turns
    const fallbackTurns: WatchModeTurn[] = [];
    for (let i = 0; i < 10; i++) {
      const speaker = speakerList[i % speakerList.length] || { id: 'system', label: 'System' };
      fallbackTurns.push({
        i: i + 5,
        speakerId: speaker.id,
        speakerLabel: speaker.label,
        text: `(관전 모드 생성 실패 - 턴 ${i + 5})`,
        linkedReceiptIds: [],
        typingHint: {
          showMs: 1500,
          dualTypingChance: 0
        }
      });
    }
    
    return {
      scriptId,
      turns: fallbackTurns,
      cadence: { baseMs: 12000, jitterMs: 3000 },
      rules: { noNewSearch: true, noNewFacts: true, citationsMustUseFullCatalog: true }
    };
  }
}

/**
 * 🎯 Watch Mode Turn Dripper
 * Manages the async dripping of turns with random intervals
 */
export class WatchModeDripper {
  private script: WatchModeScript;
  private currentIndex: number = 0;
  private isRunning: boolean = false;
  private timer: NodeJS.Timeout | null = null;
  private onTurn: (turn: WatchModeTurn, nextSpeakers?: string[]) => void;
  private onTyping: (speakerIds: string[], durationMs: number) => void;
  private onStop: (reason: 'user_interrupted' | 'ended') => void;
  
  constructor(
    script: WatchModeScript,
    callbacks: {
      onTurn: (turn: WatchModeTurn, nextSpeakers?: string[]) => void;
      onTyping: (speakerIds: string[], durationMs: number) => void;
      onStop: (reason: 'user_interrupted' | 'ended') => void;
    }
  ) {
    this.script = script;
    this.onTurn = callbacks.onTurn;
    this.onTyping = callbacks.onTyping;
    this.onStop = callbacks.onStop;
  }
  
  start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.scheduleNextTurn();
  }
  
  stop(reason: 'user_interrupted' | 'ended' = 'user_interrupted'): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.isRunning = false;
    this.onStop(reason);
  }
  
  private scheduleNextTurn(): void {
    if (!this.isRunning || this.currentIndex >= this.script.turns.length) {
      if (this.isRunning) {
        this.stop('ended');
      }
      return;
    }
    
    const turn = this.script.turns[this.currentIndex];
    const nextTurn = this.script.turns[this.currentIndex + 1];
    
    // Calculate random interval
    const jitter = (Math.random() - 0.5) * 2 * this.script.cadence.jitterMs;
    const intervalMs = this.script.cadence.baseMs + jitter;
    
    // Schedule typing indicator first
    const typingDuration = turn.typingHint.showMs;
    
    this.timer = setTimeout(() => {
      if (!this.isRunning) return;
      
      // Show typing indicator
      const speakerIds = [turn.speakerId];
      
      // Dual typing chance
      if (turn.typingHint.dualTypingChance > 0 && nextTurn && Math.random() < 0.18) {
        speakerIds.push(nextTurn.speakerId);
      }
      
      this.onTyping(speakerIds, typingDuration);
      
      // After typing duration, show the actual turn
      setTimeout(() => {
        if (!this.isRunning) return;
        
        const nextSpeakers = nextTurn ? [nextTurn.speakerId] : undefined;
        this.onTurn(turn, nextSpeakers);
        
        this.currentIndex++;
        this.scheduleNextTurn();
        
      }, typingDuration);
      
    }, intervalMs - typingDuration);
  }
  
  getCurrentIndex(): number {
    return this.currentIndex;
  }
  
  getTotalTurns(): number {
    return this.script.turns.length;
  }
}

// Active drippers map (groupChatId -> dripper)
const activeDrippers = new Map<number, WatchModeDripper>();

export function getActiveDripper(groupChatId: number): WatchModeDripper | undefined {
  return activeDrippers.get(groupChatId);
}

export function setActiveDripper(groupChatId: number, dripper: WatchModeDripper): void {
  activeDrippers.set(groupChatId, dripper);
}

export function removeActiveDripper(groupChatId: number): void {
  const dripper = activeDrippers.get(groupChatId);
  if (dripper) {
    // 🎯 FIX: 먼저 맵에서 제거한 후 stop 호출 (재귀 방지)
    activeDrippers.delete(groupChatId);
    dripper.stop('user_interrupted');
  }
}

// 🎯 내부 전용: onStop 콜백에서 호출 (stop 호출 없이 맵에서만 제거)
export function unregisterDripper(groupChatId: number): void {
  activeDrippers.delete(groupChatId);
}
