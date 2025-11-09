/**
 * 기존 캐릭터들의 Value System을 AI가 자동 생성하는 스크립트
 * 
 * 실행 방법:
 * npx tsx server/scripts/generateValueSystems.ts
 */

import { db } from '../db';
import { agents, agentCanon } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { GoogleGenerativeAI } from '@google/generative-ai';

// Gemini API 초기화
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

interface ValueSystem {
  core_beliefs: string[];
  enemy_patterns?: string[];
  ally_patterns?: string[];
  decision_heuristics: string[];
  speech_style: {
    sentence_structure: string;
    signature_phrases: string[];
    tone_adjectives: string[];
  };
}

async function generateValueSystemForAgent(agent: any): Promise<ValueSystem | null> {
  const prompt = `당신은 캐릭터 분석 전문가입니다. 다음 캐릭터의 가치관 시스템(Value System)을 JSON으로 생성하세요.

캐릭터 정보:
- 이름: ${agent.name}
- 설명: ${agent.description || '없음'}
- 카테고리: ${agent.category || '일반'}

다음 JSON 구조로 정확히 생성하세요:
{
  "core_beliefs": ["핵심 신념 1", "핵심 신념 2", "핵심 신념 3"],
  "enemy_patterns": ["적대 대상 1", "적대 대상 2"],
  "ally_patterns": ["동맹/지지 대상 1", "동맹/지지 대상 2"],
  "decision_heuristics": ["판단 기준 1", "판단 기준 2", "판단 기준 3"],
  "speech_style": {
    "sentence_structure": "문장 구조 특징 (짧고 단호함, 길고 우아함 등)",
    "signature_phrases": ["대표 어구 1", "대표 어구 2", "대표 어구 3"],
    "tone_adjectives": ["자신감 있는", "감정적인", "냉정한"]
  }
}

중요:
1. 캐릭터의 실제 성격, 역할, 역사적 배경을 반영하세요
2. core_beliefs는 3-5개, 구체적이고 명확하게
3. enemy_patterns와 ally_patterns는 선택적 (없으면 빈 배열)
4. decision_heuristics는 이 캐릭터가 판단할 때 사용하는 기준
5. speech_style은 말투 특징을 구체적으로
6. **JSON만 출력하세요 (설명 없이)**`;

  try {
    console.log(`[🤖 AI] ${agent.name} valueSystem 생성 중...`);
    const result = await model.generateContent(prompt);
    const response = result.response.text();
    
    // JSON 추출 (마크다운 코드 블록 제거)
    let jsonText = response.trim();
    if (jsonText.startsWith('```json')) {
      jsonText = jsonText.replace(/```json\n?/g, '').replace(/```\n?/g, '');
    } else if (jsonText.startsWith('```')) {
      jsonText = jsonText.replace(/```\n?/g, '');
    }
    
    const valueSystem = JSON.parse(jsonText) as ValueSystem;
    console.log(`[✅ AI] ${agent.name} valueSystem 생성 완료`);
    return valueSystem;
  } catch (error) {
    console.error(`[❌ AI] ${agent.name} valueSystem 생성 실패:`, error);
    return null;
  }
}

async function main() {
  console.log('='.repeat(50));
  console.log('🚀 Value System 자동 생성 스크립트 시작');
  console.log('='.repeat(50));

  // 커맨드 라인 인자 확인 (테스트 모드)
  const testMode = process.argv.includes('--test');
  const testLimit = testMode ? 5 : Infinity;

  // 모든 에이전트 조회
  const allAgents = await db.select().from(agents);
  console.log(`📊 총 ${allAgents.length}개 에이전트 발견`);
  
  if (testMode) {
    console.log(`🧪 테스트 모드: 처음 ${testLimit}개만 처리`);
  }

  let successCount = 0;
  let skipCount = 0;
  let failCount = 0;

  for (const agent of allAgents.slice(0, testLimit)) {
    // 이미 valueSystem이 있는지 확인
    const [existingCanon] = await db
      .select()
      .from(agentCanon)
      .where(eq(agentCanon.agentId, agent.id));

    if (existingCanon?.valueSystem) {
      console.log(`[⏭️ SKIP] ${agent.name}: valueSystem 이미 존재`);
      skipCount++;
      continue;
    }

    // AI로 valueSystem 생성
    const valueSystem = await generateValueSystemForAgent(agent);
    if (!valueSystem) {
      failCount++;
      continue;
    }

    // DB에 저장 (upsert)
    try {
      await db
        .insert(agentCanon)
        .values({
          agentId: agent.id,
          valueSystem: valueSystem as any,
          strictMode: null,
          customRule: null,
          sources: [],
        })
        .onConflictDoUpdate({
          target: agentCanon.agentId,
          set: {
            valueSystem: valueSystem as any,
          }
        });

      console.log(`[💾 DB] ${agent.name} valueSystem 저장 완료`);
      successCount++;
    } catch (error) {
      console.error(`[❌ DB] ${agent.name} 저장 실패:`, error);
      failCount++;
    }

    // API Rate Limit 방지 (1초 대기)
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  console.log('='.repeat(50));
  console.log('✨ Value System 생성 완료');
  console.log(`   성공: ${successCount}개`);
  console.log(`   스킵: ${skipCount}개 (이미 존재)`);
  console.log(`   실패: ${failCount}개`);
  console.log('='.repeat(50));

  process.exit(0);
}

main().catch((error) => {
  console.error('❌ 스크립트 실행 오류:', error);
  process.exit(1);
});
