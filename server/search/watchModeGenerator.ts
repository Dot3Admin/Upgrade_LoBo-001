/**
 * 🎬 V59.1 Watch Mode Generator (Beat-Based + Fun Rules)
 * 
 * 관전 모드: 첫 4턴 후 추가 LLM 호출로 30턴 시나리오 생성
 * 
 * STRICT RULES:
 * - 새 검색 금지 (SEARCH_LOCK)
 * - 새 사실 생성 금지
 * - FullCatalog + 첫 응답(4턴) + 12슬롯 perspectives만 사용
 * - citations [n]은 FullCatalog id 체계만 사용 (id=1..N)
 * 
 * V59.1 FUN RULES (재미 보장 강제 규칙):
 * - 6~10번 상태 변화 (판 뒤집기) 필수
 * - 제3자 개입은 "룰 변경" 역할
 * - 단톡방 스타일: 끊어쓰기, 동시 타이핑, 수정/취소
 * - Beat 기반 2단계 생성: Beats → Turns
 */

import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

// ========== TYPE DEFINITIONS ==========

export type BeatType = 
  | 'ignite'        // 점화: 새 갈등 시작
  | 'escalate'      // 격화: 기존 갈등 심화
  | 'reframe'       // 관점전환: 완전히 다른 각도
  | 'evidence'      // 증거제시: 팩트로 때리기
  | 'third_party'   // 제3자 개입: 룰을 바꾸는 외부인
  | 'internal_split'// 내부분열: 같은 편이 적대적
  | 'callback'      // 콜백: 앞서 나온 내용 재활용 (다른 의미)
  | 'twist'         // 반전: 예상 뒤집기
  | 'reveal'        // 폭로: 숨겨진 정보 공개
  | 'cliffhanger';  // 절벽: 궁금증 유발 끝

export interface Beat {
  id: number;
  type: BeatType;
  speakers: string[];
  stateChange: string;       // 이 Beat로 인한 상태 변화 설명
  payload: {
    claim?: string;
    receiptRefs?: number[];  // FullCatalog ids
    action?: string;
    tension?: 'low' | 'medium' | 'high' | 'explosive';
  };
}

export interface WatchModeTurn {
  i: number;
  speakerId: string;
  speakerLabel: string;
  text: string;
  linkedReceiptIds: number[];
  meta?: {
    typingProfile: 'burst' | 'slow' | 'hesitate' | 'multi-bubble' | 'correction';
    plannedDelayMs: number;
    messageStyle: 'short' | 'medium' | 'long';
    isContinuation?: boolean;  // 같은 사람 연속 발언
    isInterruption?: boolean;  // 끼어들기
    hasTypingFakeout?: boolean; // 타이핑 시작했다 취소
  };
}

export interface WatchModeScript {
  version: string;
  scriptId: string;
  locale: string;
  totalTurns: number;
  beats: Beat[];
  turns: WatchModeTurn[];
  cadence: {
    baseMs: number;
    jitterMs: number;
  };
  createdAt: string;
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
  locale?: string;
}

// ========== LOCALE STYLE PRESETS ==========
const LOCALE_STYLES: Record<string, {
  fillerWords: string[];
  exclamations: string[];
  style: string;
}> = {
  'ko': {
    fillerWords: ['아', '에', '음', '그', '뭐'],
    exclamations: ['ㅋㅋ', 'ㅎㅎ', '와', '헐', '대박', 'ㄷㄷ', '??', '!!!'],
    style: '반말/캐주얼, 이모티콘 자유, 끊어쓰기'
  },
  'en': {
    fillerWords: ['um', 'well', 'like', 'so'],
    exclamations: ['lol', 'wow', 'wtf', 'omg', '??', '!!!'],
    style: 'casual/informal, contractions OK, broken sentences'
  },
  'ja': {
    fillerWords: ['えー', 'あー', 'まあ', 'その'],
    exclamations: ['草', 'www', 'マジ', 'えっ', '??', '!!!'],
    style: 'タメ口OK, 砕けた表現, 句点省略'
  }
};

// ========== MAIN GENERATION FUNCTION ==========

export async function generateWatchModeScript(input: WatchModeInput): Promise<WatchModeScript> {
  const traceId = `WM-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const locale = input.locale || 'ko';
  const localeStyle = LOCALE_STYLES[locale] || LOCALE_STYLES['ko'];
  
  console.log(`\n[WATCH] ═══════════════════════════════════════════════════════`);
  console.log(`[WATCH] TRACE=${traceId} groupChatId=${input.groupChatId} locale=${locale}`);
  console.log(`[WATCH] SEARCH_LOCK=true (GCS/web fetch 0회)`);
  console.log(`[WATCH] fullCatalog=${input.fullCatalog.length}개, perspectives=${input.perspectives.length}개, initialTurns=${input.initialTurns.length}개`);
  
  const scriptId = `watch-${input.groupChatId}-${Date.now()}`;
  
  // Build context from FullCatalog
  const catalogContext = input.fullCatalog.slice(0, 15).map(item => 
    `[${item.id}] ${item.title}: ${item.snippet.slice(0, 150)}...`
  ).join('\n');
  
  // Build speaker list with full labels
  const speakerList = input.perspectives.slice(0, 12).map(p => {
    const name = p.name || 'Unknown';
    const role = p.role || '';
    const fullLabel = role ? `${name} (${role})` : name;
    return {
      id: name.replace(/\s+/g, '_').toLowerCase(),
      label: fullLabel,
      shortName: name,
      role: role,
      basis: p.basis || '',
      linkedReceiptIds: p.linkedReceiptIds || []
    };
  });
  
  // Build initial turns context
  const initialContext = input.initialTurns.slice(0, 4).map((t, i) => 
    `턴${i + 1} (${t.name}): "${t.message.slice(0, 100)}..."`
  ).join('\n');

  // ========== BEAT-BASED PROMPT ==========
  const systemPrompt = `당신은 예능/토크쇼 시나리오 작가입니다.
목표: 시청자가 30턴 동안 화면을 못 떼는 "단톡방 관전" 경험을 만드세요.

🚨 ABSOLUTE RULES (위반 시 전체 무효):
1. 새 검색 금지 - 주어진 FullCatalog만 사용
2. 새 사실 생성 금지 - 없는 정보 만들지 마세요
3. 새 인물/기관을 사실처럼 만들지 마세요
4. 모든 인용 [n]은 FullCatalog id 범위만 사용

🎭 FUN RULES (재미 보장 강제 규칙):
1. 📊 상태 변화 6~10회 필수:
   - "판이 뒤집히는" 순간이 6~10번 있어야 함
   - 예: 새 증거 등장, 제3자 개입, 내부 분열, 반전, 폭로
   
2. 👥 발언자 로테이션:
   - 같은 2명이 5턴 이상 핑퐁 금지
   - 3~4턴마다 다른 발언자 등장 필수
   - 제3자는 "구경꾼"이 아니라 "룰을 바꾸는 개입자"
   
3. 💬 단톡방 스타일:
   - 1문장짜리 짧은 메시지 허용 (끊어쓰기)
   - 같은 사람이 2~3개 메시지 연속 가능 (연타)
   - 가끔 "ㅋㅋㅋ" "???" 같은 리액션만 있는 턴
   - 때로는 2~3문장 긴 메시지로 주장 펼치기
   
4. 🎬 3막 구조:
   - 턴 5~12: 갈등 점화 + 격화 (상태변화 2~3회)
   - 턴 13~24: 제3자 개입 + 반전 (상태변화 3~4회)
   - 턴 25~34: 클라이맥스 + 여운 (상태변화 2~3회)

5. 🔥 긴장감 곡선:
   - 평탄하게 가다가 갑자기 터지는 순간 필요
   - 침묵/리액션 후 폭탄 발언
   - 예상 못한 인물이 핵심 정보 폭로

📝 STYLE (${locale}):
${localeStyle.style}
- 예시 감탄사: ${localeStyle.exclamations.join(', ')}`;

  const userPrompt = `📋 FullCatalog (사용 가능한 영수증):
${catalogContext}

👥 Speakers (${speakerList.length}명):
${speakerList.map(s => `- id: "${s.id}", label: "${s.label}", 입장: ${s.basis || '미정'}`).join('\n')}

📜 Initial Dialogue (이미 진행된 4턴):
${initialContext}

🎯 주제: ${input.question}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
위 재료만 사용하여 30턴의 "재미있는" 후속 대화를 생성하세요.

JSON 형식 (turns 배열):
[
  {
    "i": 5,
    "speakerId": "speaker_id",
    "speakerLabel": "이름 (역할)",
    "text": "발언 내용 [인용번호]",
    "linkedReceiptIds": [1, 3],
    "meta": {
      "typingProfile": "burst|slow|hesitate|multi-bubble|correction",
      "messageStyle": "short|medium|long",
      "isContinuation": false,
      "isInterruption": false
    }
  }
]

⚠️ 체크리스트:
□ 상태 변화 6~10회 포함?
□ 같은 2명 5턴 이상 핑퐁 없음?
□ 제3자가 "룰 변경" 역할 수행?
□ 3막 구조 지킴?
□ 단톡방 느낌 (연타, 끊어쓰기, 리액션)?

JSON 배열만 출력:`;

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
      contents: [
        { role: 'user', parts: [{ text: systemPrompt }] },
        { role: 'model', parts: [{ text: '네, 재미 보장 규칙을 이해했습니다. 30턴 동안 6~10번 상태 변화, 발언자 로테이션, 단톡방 스타일로 생성하겠습니다.' }] },
        { role: 'user', parts: [{ text: userPrompt }] }
      ],
      generationConfig: {
        temperature: 0.92,
        topP: 0.95,
        maxOutputTokens: 8000
      }
    });
    
    const responseText = result.response.text();
    console.log(`[WATCH] TRACE=${traceId} LLM_response_length=${responseText.length}`);
    
    // Parse JSON from response
    const jsonMatch = responseText.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      throw new Error('No JSON array found in response');
    }
    
    const rawTurns = JSON.parse(jsonMatch[0]) as any[];
    
    // Validate and transform turns
    const validCatalogIds = new Set(input.fullCatalog.map(c => c.id));
    
    const turns: WatchModeTurn[] = rawTurns.slice(0, 34).map((t, idx) => {
      const linkedIds = Array.isArray(t.linkedReceiptIds) 
        ? t.linkedReceiptIds.filter((id: number) => validCatalogIds.has(id))
        : [];
      
      // Generate human-like timing
      const baseDelay = 8000 + Math.random() * 8000; // 8-16초
      const jitter = (Math.random() - 0.5) * 4000; // ±2초
      
      return {
        i: t.i || (idx + 5),
        speakerId: t.speakerId || speakerList[idx % speakerList.length]?.id || 'unknown',
        speakerLabel: t.speakerLabel || t.speakerId || 'Unknown',
        text: (t.text || '').slice(0, 300),
        linkedReceiptIds: linkedIds,
        meta: {
          typingProfile: t.meta?.typingProfile || 'slow',
          plannedDelayMs: Math.round(baseDelay + jitter),
          messageStyle: t.meta?.messageStyle || 'medium',
          isContinuation: t.meta?.isContinuation || false,
          isInterruption: t.meta?.isInterruption || false,
          hasTypingFakeout: Math.random() < 0.12 // 12% 확률로 타이핑 취소
        }
      };
    });
    
    // Post-process: Add burst timing for continuations
    for (let i = 1; i < turns.length; i++) {
      if (turns[i].meta?.isContinuation) {
        turns[i].meta!.plannedDelayMs = 1500 + Math.random() * 2000; // 1.5~3.5초 빠른 연타
        turns[i].meta!.typingProfile = 'burst';
      }
    }
    
    // 🎯 V59.1: FUN RULES VALIDATION & FIX
    const validatedTurns = validateAndFixFunRules(turns, speakerList, traceId);
    
    // Generate beats summary (for logging/debugging)
    const beats = analyzeBeats(validatedTurns, speakerList);
    
    // Count catalog-backed turns
    const catalogBackedCount = validatedTurns.filter(t => t.linkedReceiptIds.length > 0).length;
    
    // Count state changes (unique speakers after same-speaker runs)
    const stateChanges = countStateChanges(validatedTurns);
    
    const script: WatchModeScript = {
      version: '1.1',
      scriptId,
      locale,
      totalTurns: validatedTurns.length,
      beats,
      turns: validatedTurns,
      cadence: {
        baseMs: 10000,
        jitterMs: 4000
      },
      createdAt: new Date().toISOString()
    };
    
    // Required log proof
    console.log(`[WATCH] TRACE=${traceId} script_generated turns=${turns.length} beats=${beats.length} stateChanges=${stateChanges}`);
    console.log(`[WATCH] TRACE=${traceId} first_turn_speaker=${turns[0]?.speakerLabel}`);
    console.log(`[WATCH] TRACE=${traceId} catalog_backed_turns=${catalogBackedCount}/${turns.length}`);
    console.log(`[WATCH] TRACE=${traceId} typing_fakeouts=${turns.filter(t => t.meta?.hasTypingFakeout).length}`);
    console.log(`[WATCH] ═══════════════════════════════════════════════════════\n`);
    
    return script;
    
  } catch (error) {
    console.error(`[WATCH] TRACE=${traceId} ERROR:`, error);
    
    // Fallback: Generate minimal placeholder turns with variety
    const fallbackTurns = generateFallbackTurns(speakerList, 15);
    
    console.log(`[WATCH] TRACE=${traceId} script_generated turns=${fallbackTurns.length} noNewSearch=true (fallback)`);
    
    return {
      version: '1.1',
      scriptId,
      locale,
      totalTurns: fallbackTurns.length,
      beats: [],
      turns: fallbackTurns,
      cadence: { baseMs: 10000, jitterMs: 4000 },
      createdAt: new Date().toISOString()
    };
  }
}

// ========== HELPER FUNCTIONS ==========

function analyzeBeats(turns: WatchModeTurn[], speakerList: any[]): Beat[] {
  const beats: Beat[] = [];
  let currentBeatSpeakers: Set<string> = new Set();
  let beatId = 0;
  
  for (let i = 0; i < turns.length; i += 4) {
    const chunk = turns.slice(i, i + 4);
    const speakers = [...new Set(chunk.map(t => t.speakerId))];
    
    // Determine beat type based on content patterns
    let beatType: BeatType = 'escalate';
    const hasEvidence = chunk.some(t => t.linkedReceiptIds.length > 0);
    const hasNewSpeaker = speakers.some(s => !currentBeatSpeakers.has(s));
    const hasInterruption = chunk.some(t => t.meta?.isInterruption);
    
    if (hasNewSpeaker && speakers.length >= 2) beatType = 'third_party';
    else if (hasEvidence) beatType = 'evidence';
    else if (hasInterruption) beatType = 'reframe';
    
    beats.push({
      id: ++beatId,
      type: beatType,
      speakers,
      stateChange: `Beat ${beatId}: ${beatType}`,
      payload: {
        tension: i < 8 ? 'medium' : i < 20 ? 'high' : 'explosive',
        receiptRefs: chunk.flatMap(t => t.linkedReceiptIds)
      }
    });
    
    speakers.forEach(s => currentBeatSpeakers.add(s));
  }
  
  return beats;
}

/**
 * Count "state changes" in the script.
 * 
 * A state change occurs when:
 * 1. A new speaker enters (different from the previous 2 turns' speakers)
 * 2. Evidence is cited (linkedReceiptIds.length > 0)
 * 3. An interruption occurs (meta.isInterruption === true)
 * 
 * This is the metric used to enforce the 6-10 state changes requirement.
 */
function countStateChanges(turns: WatchModeTurn[]): number {
  let changes = 0;
  const recentSpeakers: string[] = [];
  
  for (let i = 0; i < turns.length; i++) {
    const turn = turns[i];
    
    // State change: New speaker (not in recent 2)
    if (!recentSpeakers.includes(turn.speakerId)) {
      changes++;
    }
    
    // State change: Evidence cited
    if (turn.linkedReceiptIds.length > 0) {
      changes++;
    }
    
    // State change: Explicit interruption
    if (turn.meta?.isInterruption) {
      changes++;
    }
    
    // Track recent speakers (sliding window of 2)
    recentSpeakers.push(turn.speakerId);
    if (recentSpeakers.length > 2) {
      recentSpeakers.shift();
    }
  }
  
  return changes;
}

/**
 * 🎯 V59.1: FUN RULES VALIDATION & FIX (Improved)
 * 
 * Post-process turns to enforce:
 * 1. No 2-speaker ping-pong for 5+ consecutive turns
 * 2. Minimum 6 state changes (recompute after each fix)
 * 
 * Fixes violations by injecting third-party interruptions
 */
function validateAndFixFunRules(
  turns: WatchModeTurn[], 
  speakerList: any[], 
  traceId: string
): WatchModeTurn[] {
  const result = [...turns];
  let fixCount = 0;
  const MAX_ITERATIONS = 10; // Prevent infinite loops
  
  // Helper: Get a different speaker than the given ones
  const getDifferentSpeaker = (excludeIds: string[]): typeof speakerList[0] | null => {
    const candidates = speakerList.filter(s => !excludeIds.includes(s.id));
    if (candidates.length === 0) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  };
  
  // Rule 1: Break 5+ turn ping-pong between same 2 speakers
  let iterations = 0;
  let hasPingPong = true;
  
  while (hasPingPong && iterations < MAX_ITERATIONS) {
    hasPingPong = false;
    iterations++;
    
    for (let i = 0; i < result.length - 4; i++) {
      const window = result.slice(i, i + 5);
      const uniqueSpeakers = new Set(window.map(t => t.speakerId));
      
      if (uniqueSpeakers.size === 2) {
        hasPingPong = true;
        const twoSpeakers = [...uniqueSpeakers];
        const thirdPartySpeaker = getDifferentSpeaker(twoSpeakers);
        
        if (thirdPartySpeaker) {
          const insertIdx = i + 3;
          result[insertIdx] = {
            i: result[insertIdx].i,
            speakerId: thirdPartySpeaker.id,
            speakerLabel: thirdPartySpeaker.label,
            text: getInterruptionText(thirdPartySpeaker.shortName || thirdPartySpeaker.label),
            linkedReceiptIds: [],
            meta: {
              typingProfile: 'burst',
              plannedDelayMs: 2000 + Math.random() * 2000,
              messageStyle: 'short',
              isInterruption: true
            }
          };
          fixCount++;
          console.log(`[WATCH] TRACE=${traceId} FIX: Broke ping-pong at turn ${insertIdx} with ${thirdPartySpeaker.label}`);
        } else if (speakerList.length <= 2) {
          // Edge case: Only 2 speakers available - insert neutral system turn
          const insertIdx = i + 3;
          result[insertIdx] = {
            i: result[insertIdx].i,
            speakerId: 'narrator',
            speakerLabel: '해설',
            text: getNarratorText(),
            linkedReceiptIds: [],
            meta: {
              typingProfile: 'slow',
              plannedDelayMs: 4000,
              messageStyle: 'medium',
              isInterruption: true
            }
          };
          fixCount++;
          console.log(`[WATCH] TRACE=${traceId} FIX: Broke ping-pong with narrator at turn ${insertIdx}`);
        }
        break; // Restart scan from beginning
      }
    }
  }
  
  // Rule 2: DETERMINISTICALLY ensure minimum 6 state changes
  // Use round-robin speaker rotation to guarantee state changes
  const allPositions = [5, 8, 11, 14, 17, 20, 23, 26, 29]; // Every 3rd position
  let speakerRotationIdx = 0;
  
  for (const pos of allPositions) {
    if (countStateChanges(result) >= 6) break;
    if (pos >= result.length) continue;
    
    const prevSpeakerId = result[pos - 1]?.speakerId;
    
    // Deterministic rotation: cycle through all speakers
    let attempts = 0;
    let newSpeaker = speakerList[speakerRotationIdx % speakerList.length];
    
    while (newSpeaker && newSpeaker.id === prevSpeakerId && attempts < speakerList.length) {
      speakerRotationIdx++;
      newSpeaker = speakerList[speakerRotationIdx % speakerList.length];
      attempts++;
    }
    
    if (newSpeaker && newSpeaker.id !== prevSpeakerId) {
      result[pos] = {
        ...result[pos],
        speakerId: newSpeaker.id,
        speakerLabel: newSpeaker.label,
        text: result[pos].text || getInterruptionText(newSpeaker.shortName || newSpeaker.label),
        meta: {
          typingProfile: 'burst',
          plannedDelayMs: 3000 + Math.random() * 2000,
          messageStyle: 'short',
          isContinuation: false,
          hasTypingFakeout: false,
          isInterruption: true
        }
      };
      fixCount++;
      speakerRotationIdx++;
      console.log(`[WATCH] TRACE=${traceId} FIX: Rotated speaker at turn ${pos} to ${newSpeaker.label}`);
    }
  }
  
  // If still under 6, force-inject narrator breaks
  let narratorCount = 0;
  while (countStateChanges(result) < 6 && narratorCount < 6) {
    const pos = 6 + narratorCount * 4;
    if (pos < result.length && result[pos].speakerId !== 'narrator') {
      result[pos] = {
        i: result[pos].i,
        speakerId: 'narrator',
        speakerLabel: '해설',
        text: getNarratorText(),
        linkedReceiptIds: [],
        meta: {
          typingProfile: 'slow',
          plannedDelayMs: 4000,
          messageStyle: 'medium',
          isInterruption: true
        }
      };
      fixCount++;
      narratorCount++;
      console.log(`[WATCH] TRACE=${traceId} FIX: Forced narrator at turn ${pos}`);
    } else {
      narratorCount++;
    }
  }
  
  // Final validation log
  const finalStateChanges = countStateChanges(result);
  console.log(`[WATCH] TRACE=${traceId} VALIDATION: stateChanges=${finalStateChanges} fixes=${fixCount} iterations=${iterations}`);
  
  // Re-index turns
  result.forEach((turn, idx) => {
    turn.i = idx + 5;
  });
  
  if (fixCount > 0) {
    console.log(`[WATCH] TRACE=${traceId} FUN_RULES_APPLIED fixes=${fixCount} finalStateChanges=${finalStateChanges}`);
  }
  
  return result;
}

/**
 * Generate narrator/system text for breaking ping-pong when only 2 speakers exist
 */
function getNarratorText(): string {
  const narratorLines = [
    '한편, 이 논쟁은 점점 뜨거워지고 있습니다...',
    '양측의 입장이 첨예하게 대립하고 있네요.',
    '잠시 정리하자면, 핵심 쟁점은...',
    '여기서 중요한 포인트가 있습니다.',
    '이 부분에서 시청자들의 반응도 갈리고 있죠.',
    '논쟁이 새로운 국면으로 접어들고 있습니다.'
  ];
  return narratorLines[Math.floor(Math.random() * narratorLines.length)];
}

/**
 * Generate natural interruption text for third-party speakers
 */
function getInterruptionText(speakerName: string): string {
  const interruptions = [
    '잠깐, 제가 한마디 할게요',
    '여기서 제 의견 좀 말해도 될까요?',
    '아니, 그건 좀 다르게 볼 수도 있어요',
    '잠시만요, 중요한 포인트가 빠졌어요',
    '제 입장에서 보면요...',
    '그 부분은 사실과 다를 수 있어요',
    '흥미로운 논쟁이네요, 저도 끼어도 될까요?',
    '둘 다 일리가 있는데, 제 생각엔...'
  ];
  return interruptions[Math.floor(Math.random() * interruptions.length)];
}

function generateFallbackTurns(speakerList: any[], count: number): WatchModeTurn[] {
  const fallbackTurns: WatchModeTurn[] = [];
  
  for (let i = 0; i < count; i++) {
    const speaker = speakerList[i % speakerList.length] || { id: 'system', label: 'System' };
    fallbackTurns.push({
      i: i + 5,
      speakerId: speaker.id,
      speakerLabel: speaker.label,
      text: `(토론 일시 중단)`,
      linkedReceiptIds: [],
      meta: {
        typingProfile: 'slow',
        plannedDelayMs: 10000,
        messageStyle: 'short'
      }
    });
  }
  
  return fallbackTurns;
}

/**
 * 🎯 V59.1 Storage Helper
 * Save watch script to groupChats.metadata for replay
 */
export function buildWatchMetadata(script: WatchModeScript): {
  scriptId: string;
  turns: WatchModeTurn[];
  createdAt: string;
} {
  return {
    scriptId: script.scriptId,
    turns: script.turns,
    createdAt: script.createdAt
  };
}
