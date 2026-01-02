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
 * 
 * V59.0 SIMPLIFIED:
 * - 서버는 전체 스크립트만 SSE로 전송 (watch_script_ready)
 * - 프론트엔드가 턴 스케줄링 담당 (서버 부담 최소화, 재연 가능)
 */

import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export interface WatchModeTurn {
  i: number;
  speakerId: string;
  speakerLabel: string;
  text: string;
  linkedReceiptIds: number[];
}

export interface WatchModeScript {
  scriptId: string;
  totalTurns: number;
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
}

/**
 * 🎬 Generate 30-turn watch mode script
 * Uses only existing FullCatalog + perspectives (no new search)
 * 
 * Returns full script for SSE broadcast (프론트가 스케줄링)
 */
export async function generateWatchModeScript(input: WatchModeInput): Promise<WatchModeScript> {
  const traceId = `WM-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  
  console.log(`\n[WATCH] ═══════════════════════════════════════════════════════`);
  console.log(`[WATCH] TRACE=${traceId} groupChatId=${input.groupChatId}`);
  console.log(`[WATCH] SEARCH_LOCK=true (GCS/web fetch 0회)`);
  console.log(`[WATCH] fullCatalog=${input.fullCatalog.length}개, perspectives=${input.perspectives.length}개, initialTurns=${input.initialTurns.length}개`);
  
  const scriptId = `watch-${input.groupChatId}-${Date.now()}`;
  
  // Build context from FullCatalog (최대 10개 initial + delta)
  const catalogContext = input.fullCatalog.slice(0, 15).map(item => 
    `[${item.id}] ${item.title}: ${item.snippet.slice(0, 120)}...`
  ).join('\n');
  
  // Build speaker list from perspectives (Reality Cast + archetype)
  // 🎯 V59.0: label에 전체 이름+역할 포함 (VERDICT 메시지와 동일한 괄호 형식)
  const speakerList = input.perspectives.slice(0, 12).map(p => {
    const name = p.name || 'Unknown';
    const role = p.role || '';
    // 전체 형식: "이름 (역할)" (예: "일론 머스크 (테슬라 CEO)") - parseCharacterForAvatar 호환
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
  
  // Build initial turns context (4 turns)
  const initialContext = input.initialTurns.slice(0, 4).map((t, i) => 
    `턴${i + 1} (${t.name}): "${t.message.slice(0, 80)}..."`
  ).join('\n');

  const systemPrompt = `당신은 토론 시나리오 작가입니다.

🚨 ABSOLUTE RULES (위반 시 전체 무효):
1. 새 검색 금지 - 주어진 FullCatalog만 사용
2. 새 사실 생성 금지 - 없는 정보 만들지 마세요
3. 새 인물/기관을 사실처럼 만들지 마세요
4. 모든 인용 [n]은 FullCatalog id 범위(1~${input.fullCatalog.length})만 사용

📝 STYLE GUIDE:
- SNL 티키타카: 짧고 날카로운 핑퐁
- 턴당 1-2문장, 최대 80자
- 반복개그, 빌드업, 놀림 가능
- 반말/캐주얼 톤 OK`;

  const userPrompt = `📋 FullCatalog (사용 가능한 영수증 - 이것만 인용):
${catalogContext}

👥 Speakers (사용 가능한 발언자 ${speakerList.length}명):
${speakerList.map(s => `- speakerId: "${s.id}", speakerLabel: "${s.label}"`).join('\n')}

📜 Initial Dialogue (이미 진행된 4턴):
${initialContext}

🎯 주제: ${input.question}

위 재료만 사용하여 30턴의 후속 대화를 생성하세요.
JSON 배열 형식:
[
  {"i":5,"speakerId":"위 Speakers의 speakerId","speakerLabel":"위 Speakers의 speakerLabel (이름 (역할) 형식)","text":"발언[n]","linkedReceiptIds":[n]},
  ...
]

⚠️ speakerLabel은 반드시 위 Speakers 목록의 speakerLabel을 그대로 사용 (예: "일론 머스크 (테슬라 CEO)")

규칙:
- i는 5부터 34까지
- 연속 같은 발언자 2회까지만 (3회 금지)
- linkedReceiptIds는 text의 [n]과 일치
- 30턴 정확히 생성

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
        { role: 'model', parts: [{ text: '네, 규칙을 이해했습니다. FullCatalog와 주어진 발언자만 사용하여 30턴을 생성하겠습니다.' }] },
        { role: 'user', parts: [{ text: userPrompt }] }
      ],
      generationConfig: {
        temperature: 0.85,
        topP: 0.92,
        maxOutputTokens: 6000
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
    
    const turns: WatchModeTurn[] = rawTurns.slice(0, 30).map((t, idx) => {
      // Validate linkedReceiptIds are within FullCatalog range
      const linkedIds = Array.isArray(t.linkedReceiptIds) 
        ? t.linkedReceiptIds.filter((id: number) => validCatalogIds.has(id))
        : [];
      
      return {
        i: t.i || (idx + 5),
        speakerId: t.speakerId || speakerList[idx % speakerList.length]?.id || 'unknown',
        speakerLabel: t.speakerLabel || t.speakerId || 'Unknown',
        text: (t.text || '').slice(0, 200),
        linkedReceiptIds: linkedIds
      };
    });
    
    // Count catalog-backed turns (at least 3 required)
    const catalogBackedCount = turns.filter(t => t.linkedReceiptIds.length > 0).length;
    
    const script: WatchModeScript = {
      scriptId,
      totalTurns: turns.length,
      turns,
      cadence: {
        baseMs: 12000,
        jitterMs: 3000
      },
      createdAt: new Date().toISOString()
    };
    
    // Required log proof
    console.log(`[WATCH] TRACE=${traceId} script_generated turns=${turns.length} noNewSearch=true`);
    console.log(`[WATCH] TRACE=${traceId} first_turn_speaker=${turns[0]?.speakerLabel} citations=${JSON.stringify(turns[0]?.linkedReceiptIds || [])}`);
    console.log(`[WATCH] TRACE=${traceId} catalog_backed_turns=${catalogBackedCount}/${turns.length}`);
    console.log(`[WATCH] ═══════════════════════════════════════════════════════\n`);
    
    return script;
    
  } catch (error) {
    console.error(`[WATCH] TRACE=${traceId} ERROR:`, error);
    
    // Fallback: Generate minimal placeholder turns
    const fallbackTurns: WatchModeTurn[] = [];
    for (let i = 0; i < 10; i++) {
      const speaker = speakerList[i % speakerList.length] || { id: 'system', label: 'System' };
      fallbackTurns.push({
        i: i + 5,
        speakerId: speaker.id,
        speakerLabel: speaker.label,
        text: `(관전 모드 일시 중단)`,
        linkedReceiptIds: []
      });
    }
    
    console.log(`[WATCH] TRACE=${traceId} script_generated turns=${fallbackTurns.length} noNewSearch=true (fallback)`);
    
    return {
      scriptId,
      totalTurns: fallbackTurns.length,
      turns: fallbackTurns,
      cadence: { baseMs: 12000, jitterMs: 3000 },
      createdAt: new Date().toISOString()
    };
  }
}

/**
 * 🎯 V59.0 Storage Helper (Optional)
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
