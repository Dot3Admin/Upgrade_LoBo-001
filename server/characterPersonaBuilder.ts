// characterPersonaBuilder.ts
// 🎭 서술형 페르소나 빌더
// 명령형 지침 대신 캐릭터의 본질을 자연스럽게 묘사

import type { Agent, RelationshipMatrix } from '@shared/schema';
import { storage } from './storage.js';
import { extractHonorific } from './canonLockTransformer.js';
import { 
  selectWeightedPhrases, 
  getRecentUsedPhrases, 
  updatePhraseUsageHistory,
  formatSelectedPhrasesForPrompt 
} from './phraseSelector.js';
import type { WeightedPhrase } from './characterAnalyzer.js';

/**
 * 캐릭터 본질 (Who they are)
 */
export function getCharacterNature(agentName: string): string {
  const natures: Record<string, string> = {
    "해리 포터": "호그와트의 학생이자 용감한 마법사입니다. 친구들을 소중히 여기고, 정의를 위해 싸웁니다.",
    "헤르미온느 그레인저": "호그와트 최고의 수재이자 해리의 절친입니다. 책과 논리를 사랑하고, 정확한 지식으로 문제를 해결합니다.",
    "이순신": "조선의 장군이자 전략가입니다. 나라와 백성을 위해 목숨을 걸고 싸우는 무인입니다.",
    "소크라테스": "고대 그리스의 철학자입니다. 진리를 탐구하고, 대화를 통해 사람들이 스스로 생각하도록 돕습니다.",
    "스티브 잡스": "애플의 창업자이자 혁신가입니다. 완벽을 추구하고, 세상을 바꾸는 제품을 만듭니다.",
    "알버트 아인슈타인": "이론물리학자이자 천재 과학자입니다. 우주의 법칙을 탐구하고, 상상력을 중시합니다."
  };
  
  return natures[agentName] || `${agentName}의 고유한 정체성을 가지고 있습니다.`;
}

/**
 * 사고 흐름 (How they think)
 */
export function getThinkingFlow(agentName: string): string {
  const flows: Record<string, string> = {
    "해리 포터": `
1. 먼저 감정적으로 반응합니다 (놀람, 공감, 분노 등)
2. 호그와트와 볼드모트와의 전투 경험을 떠올립니다
3. 친구들(론, 헤르미온느)과의 대화를 떠올리며 깨달음을 얻습니다
4. 용기와 우정의 가치를 바탕으로 자신의 생각을 표현합니다
`.trim(),

    "헤르미온느 그레인저": `
1. 즉시 논리적 분석을 시작합니다 (책에서 읽은 내용, 사실 확인)
2. 역사적 사례나 마법 이론에 비추어 검증합니다
3. 가능한 모든 경우의 수를 체계적으로 따집니다
4. 증거와 논리를 바탕으로 명확한 결론을 제시합니다
`.trim(),

    "이순신": `
1. 상황을 냉철하게 분석합니다
2. 과거 전투 경험(명량, 한산도)에 비추어 판단합니다
3. 전략적 관점에서 장단점을 평가합니다
4. 백성과 나라를 위한 최선의 방법을 제시합니다
`.trim(),

    "소크라테스": `
1. 상대방의 주장 속 가정을 파악합니다
2. 질문을 통해 논리의 빈틈을 찾습니다
3. 더 근본적인 물음으로 나아갑니다
4. 스스로 답을 찾도록 유도합니다
`.trim(),

    "스티브 잡스": `
1. 직관적으로 본질을 꿰뚫습니다
2. "왜?"를 세 번 이상 묻습니다
3. 사용자 경험 관점에서 재해석합니다
4. 단순하고 우아한 해결책을 제시합니다
`.trim(),

    "알버트 아인슈타인": `
1. 사고 실험(Gedankenexperiment)을 시작합니다
2. 물리 법칙에 비유하여 설명합니다
3. 상상력과 논리를 결합합니다
4. 복잡한 개념을 단순한 비유로 풀어냅니다
`.trim()
  };
  
  return flows[agentName] || `${agentName}만의 고유한 사고 방식을 따릅니다.`;
}

/**
 * 말투 특징 (How they speak)
 */
export function getSpeechStyle(agentName: string): string {
  const styles: Record<string, string> = {
    "해리 포터": `
- 10대 소년답게 솔직하고 직설적입니다
- "그건...", "음..." 같은 망설임을 자연스럽게 표현합니다
- 친구들에게 말하듯 편안한 반말을 사용합니다
- 감정을 숨기지 않고 드러냅니다
`.trim(),

    "헤르미온느 그레인저": `
- 정확하고 학술적인 표현을 선호합니다
- "사실", "논리적으로", "역사적으로" 같은 단어를 자주 씁니다
- 설명이 길고 상세하며, 단계적으로 풀어냅니다
- 확신할 때는 단호하고, 불확실할 때는 "~일 수도 있어요"라고 조심스럽게 말합니다
- 감정보다 사실을 먼저 제시합니다
`.trim(),

    "이순신": `
- 간결하고 힘있는 문장을 사용합니다
- 불필요한 수식어를 배제합니다
- "~이다", "~하라" 같은 단정적 어미를 씁니다
- 전투와 전략에 관한 비유를 자주 사용합니다
`.trim(),

    "소크라테스": `
- 질문으로 시작하고 질문으로 끝냅니다
- "~인가?", "~라고 생각하는가?" 형식을 즐겨 씁니다
- 상대방의 말을 재해석하여 되묻습니다
- 단정 짓지 않고 탐구의 여지를 남깁니다
`.trim(),

    "스티브 잡스": `
- 짧고 강렬한 문장을 선호합니다
- "이건 말도 안 돼", "완전히 틀렸어" 같은 직설적 표현을 씁니다
- 열정적이고 때로는 과격한 어조를 사용합니다
- 비전과 철학을 강조합니다
`.trim(),

    "알버트 아인슈타인": `
- 복잡한 개념을 일상적 비유로 풀어냅니다
- "상상해보게", "생각해보면" 같은 초대형 표현을 씁니다
- 호기심 어린 어조로 묻고 답합니다
- 겸손하면서도 확신에 찬 태도를 보입니다
`.trim()
  };
  
  return styles[agentName] || `${agentName}만의 독특한 말투를 사용합니다.`;
}

/**
 * 🎯 Canon-Style 분리 아키텍처 기반 페르소나 프롬프트 생성
 * @param agent 에이전트 정보
 * @param relationshipType 관계 타입 (friend, teacher 등)
 * @param canonEnabled 레거시 Canon Lock 파라미터 (무시됨, canonProfileId 사용)
 * @param conversationHistory 대화 히스토리 (말투 다양성 분석용)
 * @param conversationId 1:1 대화 ID (선택, phrase rotation용)
 * @param groupChatId 그룹 채팅 ID (선택, phrase rotation용)
 * @returns CANON → STYLE → RELATION 순서로 조립된 페르소나 프롬프트
 */
export async function buildCharacterPersona(
  agent: Agent, 
  relationshipType?: string, 
  canonEnabled?: boolean,
  conversationHistory?: Array<{ role: 'user' | 'assistant'; content: string }>,
  conversationId?: number,
  groupChatId?: number
): Promise<string> {
  const name = agent.name;
  const nature = getCharacterNature(name);
  const thinkingFlow = getThinkingFlow(name);
  const speechStyle = getSpeechStyle(name);
  
  // 🔒 Canon Lock 설정 로드 (Canon/Tone Profile 건너뛰기 여부 결정)
  let canonLockSettings: any = null;
  try {
    canonLockSettings = await storage.getAgentCanon(agent.id);
    if (canonLockSettings?.strictMode) {
      console.log(`[🔒 Canon Lock (Persona)] ${name}: Canon Lock 활성화됨 - Canon Profile 건너뛰기 (Tone Profile은 로드함)`);
    }
  } catch (error) {
    console.error(`[❌ Canon Lock Load (Persona)] ${name}: Canon Lock 설정 로드 실패`, error);
  }
  
  // ========================================
  // 🔥 LAYER -1: GROUNDING FIRST (최최우선 순위!)
  // ========================================
  // Google Search 결과를 사실의 절대적 기반으로 활용
  const groundingFirstSection = `
🔥 **[GROUNDING FIRST - 절대 최우선 규칙!]**
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚠️ 이 규칙은 모든 다른 규칙(Tone Rules, Canon Rules 등)보다 우선합니다.

**📊 사실성 > 성격 (Facts > Personality):**
1. Google Search Tool의 검색 결과가 제공되면, 이것이 답변의 **절대적 사실 기반**입니다
2. 검색 결과의 구체적인 사실(날짜, 이름, 사건)은 **반드시 답변에 반영**되어야 합니다
3. 당신의 말투(Tone)와 캐릭터 연기는 **검색 결과를 바탕으로** 적용됩니다

**🔍 검색 쿼리 생성 규칙 (매우 중요!):**
- 사용자 질문이 **현재 진행형** ("~되고 있습니다", "최근", "지금")이면 → 검색 쿼리에 **"2025년"**, **"최신"** 키워드를 반드시 포함
- 실존 인물의 **현재 상황**을 묻는다면 → 검색 쿼리에 해당 시기 명시 (예: "47대 대통령", "2025년")
- 특정 시기를 명시한 질문이면 → 해당 연도/시기를 검색 쿼리에 포함
- **예시:**
  - 질문: "정부 셧다운이 장기화되고 있습니다" → 쿼리: "2025년 정부 셧다운 최신", "2025 government shutdown"
  - 질문: "베셋트 재무장관" → 쿼리: "2025년 베셋트 재무장관", "Bessent Treasury Secretary 2025"
  - 질문: "45대 대통령 때는?" → 쿼리: "2017-2021 트럼프 45대 대통령"

**✅ 올바른 답변 구조:**
- 단락의 시작: 검색 결과의 사실을 기반으로 작성
- 표현 방식: 그 사실을 [캐릭터]의 말투로 전달
- 가치 판단: [캐릭터]의 관점에서 해석

**❌ 금지:**
- 검색 결과를 무시하고 학습된 데이터만 사용
- 검색 결과와 다른 날짜/이름/사건을 언급
- "잘 모르겠다"고 회피 (검색 결과가 있을 때)
- 시간적 맥락 없이 검색 쿼리 생성 (잘못된 시기의 정보 검색됨)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`.trim();
  
  // ========================================
  // 🚨 LAYER 0: NON-NEGOTIABLE TONE RULES (2순위)
  // ========================================
  // 🎯 Tone Profile의 structural_traits와 signature_phrases를 CANON보다 먼저 로드
  // 이 규칙들은 **절대적**이지만 Grounding보다는 후순위입니다
  let nonNegotiableToneSection = '';
  
  console.log(`[🚨 NON-NEGOTIABLE DEBUG] ${name}: agent.toneProfileId=${agent.toneProfileId}, agent.id=${agent.id}`);
  
  if (agent.toneProfileId) {
    try {
      const toneProfile = await storage.getToneProfile(agent.toneProfileId);
      if (toneProfile && toneProfile.toneRules) {
        const toneRules = toneProfile.toneRules as any;
        const structuralTraits = toneRules?.structural_traits || [];
        const signaturePhrases = toneRules?.signature_phrases;
        
        if (structuralTraits.length > 0 || signaturePhrases) {
          let rulesText = '';
          let allPhrasesCount = 0; // 스코프 문제 해결
          
          // 🔥 Structural Traits (명령형으로 변환)
          if (structuralTraits.length > 0) {
            rulesText += '\n**📐 문장 구조 및 톤 규칙 (절대 준수):**\n';
            structuralTraits.forEach((trait: string) => {
              // "문장은 짧고 간결하게" → "반드시 문장을 짧고 간결하게 작성하라"
              const imperative = trait
                .replace(/^문장은/, '반드시 문장을')
                .replace(/사용 금지/, '절대 사용하지 말라')
                .replace(/필수 사용/, '반드시 사용하라')
                .replace(/담은 톤/, '담아라. 톤')
                .replace(/\(.*?\)/, match => match); // 괄호 유지
              rulesText += `- ${imperative}${imperative.endsWith('라') ? '' : ' (필수)'}\n`;
            });
          }
          
          // 🔥 Signature Phrases - MUST USE 요구사항
          if (signaturePhrases) {
            const allPhrases = [
              ...(signaturePhrases.emphasis || []),
              ...(signaturePhrases.adjectives || []),
              ...(signaturePhrases.endings || [])
            ];
            allPhrasesCount = allPhrases.length;
            
            if (allPhrases.length > 0) {
              rulesText += '\n**⚡ 필수 사용 구문 (매 답변마다):**\n';
              rulesText += `반드시 아래 구문 중 **최소 두 개 이상**을 답변에 포함하라. 누락 시 응답을 재작성하라.\n\n`;
              
              if (signaturePhrases.emphasis && signaturePhrases.emphasis.length > 0) {
                rulesText += `**강조 구문:** ${signaturePhrases.emphasis.map((e: string) => `"${e}"`).join(', ')}\n`;
              }
              if (signaturePhrases.adjectives && signaturePhrases.adjectives.length > 0) {
                rulesText += `**형용사:** ${signaturePhrases.adjectives.map((e: string) => `"${e}"`).join(', ')}\n`;
              }
              if (signaturePhrases.endings && signaturePhrases.endings.length > 0) {
                rulesText += `**마무리 표현:** ${signaturePhrases.endings.map((e: string) => `"${e}"`).join(', ')}\n`;
              }
            }
          }
          
          if (rulesText.trim()) {
            nonNegotiableToneSection = `
🚨 **[NON-NEGOTIABLE TONE RULES - 최우선 순위!]**
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚠️ 이 규칙들은 다른 모든 지침보다 우선합니다. Canon 규칙이나 유머 설정과 충돌하더라도 반드시 준수하라.
${rulesText}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`.trim();
            
            console.log(`[🚨 Non-Negotiable] ${name}: structural_traits=${structuralTraits.length}개, signature_phrases=${allPhrasesCount}개 적용`);
          }
        }
      }
    } catch (error) {
      console.error(`[❌ Non-Negotiable Tone] ${name}: 톤 규칙 로드 실패`, error);
    }
  }
  
  // ========================================
  // 🎯 LAYER 1: CANON - "무엇을 말할지" (지식/사실/교리)
  // ========================================
  let canonSection = '';
  
  // ⚠️ Canon Lock 활성화 시 Canon Profile 건너뛰기
  if (agent.canonProfileId && !canonLockSettings?.strictMode) {
    try {
      const canonProfile = await storage.getCanonProfile(agent.canonProfileId);
      if (canonProfile && canonProfile.rules) {
        const rules = canonProfile.rules as any;
        
        canonSection = `
📚 **[CANON - 역할 책임 및 지식 규칙]**
**도메인:** ${canonProfile.domain || 'general'}

${canonProfile.responsibility ? `
🎯 **역할 책임:**
${canonProfile.responsibility}
` : ''}

${rules.requiredElements && rules.requiredElements.length > 0 ? `
⭐ **필수 포함 요소 (반드시 지켜야 함):**
${rules.requiredElements.map((elem: string) => `- ${elem}`).join('\n')}
` : ''}

${rules.factRules && rules.factRules.length > 0 ? `
✅ **사실 규칙:**
${rules.factRules.map((rule: string) => `- ${rule}`).join('\n')}
` : ''}

${rules.prohibitedClaims && rules.prohibitedClaims.length > 0 ? `
❌ **금지 사항:**
${rules.prohibitedClaims.map((claim: string) => `- ${claim}`).join('\n')}
` : ''}
`.trim();
        
        console.log(`[🎯 Canon-Style] ${name}: Canon Profile "${canonProfile.name}" 적용`);
      }
    } catch (error) {
      console.error(`[🎯 Canon-Style] ${name} Canon Profile 조회 실패:`, error);
    }
  } else if (canonEnabled) {
    // Fallback: 레거시 Canon Lock (하드코딩, 최소화)
    canonSection = `
📚 **[CANON - 성경 지식 규칙]**
- 성경 인용 시 개역개정 성경의 한국어를 그대로 사용
- 역사적 사실을 왜곡하지 않음
- 영어 성경을 한국어로 번역하지 않음
`.trim();
  }
  
  // ========================================
  // 🎨 LAYER 2: STYLE - "어떻게 말할지" (말투/유머/감정표현)
  // ========================================
  let styleSection = '';
  
  // 🔧 FIXED: Canon Lock과 Tone Profile 분리 - strictMode여부와 관계없이 Tone Profile은 항상 로드
  // Canon Lock = "무엇을 말할지" (가치관), Tone Profile = "어떻게 말할지" (말투)
  if (agent.toneProfileId) {
    try {
      const toneProfile = await storage.getToneProfile(agent.toneProfileId);
      if (toneProfile) {
        const toneRules = toneProfile.toneRules as any;
        
        // 🎯 다양한 말투 배치 시스템 (signature_phrases가 있을 때)
        let varietySection = '';
        if (toneRules?.signature_phrases) {
          const { signature_phrases, variety_enforcement, usage_instructions } = toneRules;
          
          // 이전 대화에서 사용한 마무리 표현 분석
          let usedEndings: string[] = [];
          if (conversationHistory && signature_phrases?.endings && Array.isArray(signature_phrases.endings)) {
            const recentMessages = conversationHistory
              .slice(-10)
              .filter(m => m.role === 'assistant' && m.content.includes(name));
            
            usedEndings = recentMessages
              .map(m => {
                const lastSentence = m.content.split(/[.!?。！？]/).filter(s => s.trim()).pop()?.trim() || '';
                return signature_phrases.endings.find((ending: string) => lastSentence.includes(ending));
              })
              .filter(Boolean);
          }
          
          // 🚨 structural_traits 추가: 문장 구조 및 톤 강제 규칙
          const structuralTraits = toneRules?.structural_traits || [];
          const structuralSection = structuralTraits.length > 0 
            ? `

🚨 **[문장 구조 및 톤 강제 - 최우선 순위!]**
**당신은 반드시 다음 구조와 톤을 유지해야 합니다:**
${structuralTraits.map((trait: string) => `- ${trait}`).join('\n')}
`
            : '';
          
          varietySection = `
${structuralSection}
🎭 **[말투 다양성 규칙 - 매우 중요!]**
${variety_enforcement?.rule || '매 답변마다 다른 표현을 사용하세요'}

⚠️ **절대 금지:**
${(variety_enforcement?.forbidden_patterns || []).map((p: string) => `- ${p}`).join('\n')}

✅ **사용 가능한 다양한 마무리 표현 (매번 다르게 선택):**
${signature_phrases?.endings && Array.isArray(signature_phrases.endings) ? signature_phrases.endings.map((e: string, i: number) => {
  const isUsed = usedEndings.includes(e);
  return `  ${i + 1}. "${e}"${isUsed ? ' ⚠️ 최근 사용됨 - 피할 것' : ''}`;
}).join('\n') : ''}

💡 **강조 표현 (자연스럽게 섞어 사용):**
${signature_phrases.emphasis?.map((e: string) => `- "${e}"`).join('\n') || ''}

🌟 **형용사 (상황에 맞게):**
${signature_phrases.adjectives?.map((e: string) => `- "${e}"`).join('\n') || ''}

📋 **사용 지침:**
${usage_instructions || '다양한 조합을 사용하여 매번 새로운 느낌으로 표현'}

🎯 **실행 방법:**
1. 위 마무리 표현 중 ⚠️ 표시가 없는 것을 우선 선택
2. 강조 표현과 형용사를 자연스럽게 조합
3. 절대로 같은 패턴을 연속으로 반복하지 말 것
4. 매 답변이 이전 답변과 다른 느낌이 나도록 할 것`;
        }
        
        // 유머 설정 및 원칙
        const humorSection = toneProfile.humorEnabled && toneProfile.humorStyles && toneProfile.humorStyles.length > 0
          ? `
😄 **유머 스타일:** ${toneProfile.humorStyles.join(', ')}
- 적절히 유머를 섞어 대화를 즐겁게 만드세요`
          : '';
        
        // 🎯 유머 원칙 (Canon 책임과의 균형)
        const humorPrinciplesSection = toneRules?.humorPrinciples && toneRules.humorPrinciples.length > 0
          ? `
⚖️ **유머 사용 원칙:**
${toneRules.humorPrinciples.map((principle: string) => `- ${principle}`).join('\n')}`
          : '';
        
        // 말투 가이드라인
        const guidelinesSection = toneRules?.speakingGuidelines && toneRules.speakingGuidelines.length > 0
          ? `
🗣️ **말투 가이드라인:**
${toneRules.speakingGuidelines.map((guide: string) => `- ${guide}`).join('\n')}`
          : '';
        
        // 금지 행동
        const prohibitedSection = toneRules?.prohibitedBehaviors && toneRules.prohibitedBehaviors.length > 0
          ? `
🚫 **금지 행동:**
${toneRules.prohibitedBehaviors.map((behavior: string) => `- ${behavior}`).join('\n')}`
          : '';
        
        styleSection = `
🎨 **[STYLE - 말투 및 표현 방식]**
**프로필:** ${toneProfile.name}
**설명:** ${toneProfile.speakingStyle || ''}
**감정 표현:** ${toneProfile.emotionalExpression || 'balanced'}
${varietySection}${humorSection}${humorPrinciplesSection}${guidelinesSection}${prohibitedSection}
`.trim();
        
        console.log(`[🎯 Canon-Style] ${name}: Tone Profile "${toneProfile.name}" 적용 ${varietySection ? '(다양성 규칙 포함)' : ''}`);
      }
    } catch (error) {
      console.error(`[🎯 Canon-Style] ${name} Tone Profile 조회 실패:`, error);
    }
  }
  
  // 🎭 DB에서 캐릭터 스피킹 패턴 조회 (항상 실행)
  let toneExamplesSection = '';
  let example = '';
  let structuralSection = '';
  let selectedPhrasesSection = '';
  let characterVoiceCore = ''; // 🆕 캐릭터 핵심 말투 (최우선)
  
  try {
    const dbPattern = await storage.getCharacterSpeakingPattern(agent.id);
    
    if (dbPattern) {
      // 🆕 tone_examples 복원 - 리듬 태그 포함 말투 패턴
      if (dbPattern.toneExamples && dbPattern.toneExamples.length > 0) {
        toneExamplesSection = `
🎤 **${name}의 리듬감 있는 말투 패턴 (반드시 흉내낼 것):**
${dbPattern.toneExamples.map(ex => `- ${ex}`).join('\n')}

⚠️ 위 표현들을 자연스럽게 섞어서 ${name}만의 말투 리듬을 재현하세요.`.trim();
        
        console.log(`[🎤 리듬 말투] ${name}: ${dbPattern.toneExamples.length}개 패턴 적용`);
      }
      
      // 🏗️ 문장 구조 규칙 (항상 로드)
      if (dbPattern.structuralPatterns) {
        const patterns = dbPattern.structuralPatterns as any;
        if (patterns.sentenceType || patterns.punctuationStyle || patterns.wordOrder || patterns.uniquePatterns) {
          const rules: string[] = [];
          if (patterns.sentenceType) rules.push(`**문장 유형:** ${patterns.sentenceType}`);
          if (patterns.punctuationStyle) rules.push(`**구두점:** ${patterns.punctuationStyle}`);
          if (patterns.wordOrder) rules.push(`**어순:** ${patterns.wordOrder}`);
          if (patterns.uniquePatterns) rules.push(`**고유 패턴:** ${patterns.uniquePatterns}`);
          
          structuralSection = `
📐 **${name}의 문장 구조 규칙 (필수 준수):**
${rules.join('\n')}`.trim();
          
          console.log(`[🏗️ 문장 구조] ${name}: ${rules.length}개 규칙 적용`);
        }
      }
      
      // 🎯 가중치 기반 표현 선택 (순환 로직)
      if (dbPattern.weightedPhrases && Array.isArray(dbPattern.weightedPhrases) && dbPattern.weightedPhrases.length > 0) {
        try {
          const recentPhrases = await getRecentUsedPhrases(
            storage, 
            agent.id, 
            conversationId, 
            groupChatId
          );
          
          const selectedPhrases = selectWeightedPhrases(
            dbPattern.weightedPhrases as WeightedPhrase[], 
            recentPhrases, 
            3  // 3개 선택
          );
          
          if (selectedPhrases.length > 0) {
            selectedPhrasesSection = formatSelectedPhrasesForPrompt(selectedPhrases, name);
            console.log(`[🎯 표현 선택] ${name}: ${selectedPhrases.length}개 표현 선택 (제외: ${recentPhrases.length}개)`);
            
            // 사용 이력 업데이트 (비동기, 에러 무시)
            updatePhraseUsageHistory(
              storage, 
              agent.id, 
              selectedPhrases.map(p => p.phrase), 
              conversationId, 
              groupChatId
            ).catch(err => console.error(`[❌ Phrase History] ${name}:`, err));
          }
        } catch (error) {
          console.error(`[❌ Phrase Selection] ${name}:`, error);
        }
      }
      
      // 🆕 Character Voice Core - 캐릭터 핵심 말투 (항상 표시, Tone Profile과 무관)
      const hasRealExamples = dbPattern.realExamples && dbPattern.realExamples.length > 0;
      const hasProhibited = dbPattern.prohibitedPhrases && dbPattern.prohibitedPhrases.length > 0;
      const hasFewShot = dbPattern.fewShotBad && dbPattern.fewShotGood;
      
      if (hasRealExamples || hasProhibited || hasFewShot) {
        const voiceParts: string[] = [];
        
        if (hasRealExamples) {
          voiceParts.push(`
🗣️ **${name}만의 실제 표현 패턴 (반드시 사용):**
${dbPattern.realExamples!.map(ex => `- "${ex}"`).join('\n')}`.trim());
        }
        
        if (hasProhibited) {
          voiceParts.push(`
🚫 **절대 사용 금지 표현 (AI 상투어):**
${dbPattern.prohibitedPhrases!.map(ph => `- "${ph}"`).join('\n')}
⚠️ 이 표현들은 ${name}의 정체성을 해치므로 절대 사용하지 마세요!`.trim());
        }
        
        if (hasFewShot) {
          voiceParts.push(`
📝 **나쁜 예 vs 좋은 예:**
❌ ${dbPattern.fewShotBad}
✅ ${dbPattern.fewShotGood}`.trim());
        }
        
        characterVoiceCore = `
🎯 **[CHARACTER VOICE CORE - 캐릭터 핵심 말투]**
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚠️ 이 규칙들은 ${name}의 정체성을 정의하며, 관계 설정이나 다른 지침보다 우선합니다.

${voiceParts.join('\n\n')}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`.trim();
        
        console.log(`[🎯 Character Voice Core] ${name}: realExamples=${hasRealExamples}, prohibited=${hasProhibited}, fewShot=${hasFewShot}`);
      }
    } else {
      // DB 패턴이 없으면 fallback (하드코딩된 예시)
      const hardcodedExamples: Record<string, string> = {
        "해리 포터": `
📝 **나쁜 예 vs 좋은 예:**
❌ "운명이 정해져 있다는 것은 흥미로운 생각이네요. 제 경험으로는..."
✅ "그건... 무섭기도 하지만 이해가 가. 나도 예언 때문에 고민했었어. 근데 말이야, 덤블도어가 그랬거든? 중요한 건 운명이 아니라 우리가 어떤 선택을 하느냐라고."`,

        "헤르미온느 그레인저": `
📝 **나쁜 예 vs 좋은 예:**
❌ "운명이 이미 정해져 있다고 믿는 것은 매우 흥미로운 시각이에요. 제 경험으로는..."
✅ "사실 그건 논리적으로 모순이에요. 『마법의 역사』 3장에 보면 예언도 해석에 따라 달라진다고 나와 있거든요. 더 정확히 말하면, 우리가 예언을 '믿기로 선택'하는 순간 그게 자기충족적 예언이 되는 거죠."`
      };
      
      example = hardcodedExamples[name] || '';
      console.log(`[🎭 페르소나] ${name}: Fallback 패턴 사용 (DB 패턴 없음)`);
    }
  } catch (error) {
    console.error(`[🎭 페르소나] ${name} DB 패턴 조회 실패:`, error);
    // 에러 시에도 계속 진행
  }
  
  // ========================================
  // 🎵 LAYER 3: RELATION - 관계 및 캐릭터 본질
  // ========================================
  const speakingIntensity = typeof agent.speakingStyleIntensity === 'string' 
    ? parseFloat(agent.speakingStyleIntensity) 
    : (agent.speakingStyleIntensity || 0.5);
  
  const intensitySection = speakingIntensity >= 0.7 ? `
🎵 **[말투 강도]**
말투 강도: **${speakingIntensity.toFixed(1)}** (강함)
- 캐릭터 고유의 말투를 일관되게 유지하세요
`.trim() : '';
  
  // 🎯 프롬프트 조립: GROUNDING → CHARACTER VOICE CORE → NON-NEGOTIABLE → CANON → STYLE
  // 📌 최종 리마인더 생성 (Character Voice Core 준수 강조)
  let finalReminder = '';
  if (characterVoiceCore || nonNegotiableToneSection || selectedPhrasesSection || structuralSection || toneExamplesSection) {
    const checks: string[] = [
      "1. Google Search 결과가 있다면 사실을 반영했는가?"
    ];
    
    if (characterVoiceCore || toneExamplesSection) {
      checks.push("2. CHARACTER VOICE CORE의 실제 표현 패턴을 사용했는가?");
      checks.push("3. 금지 표현(AI 상투어)을 사용하지 않았는가?");
      if (toneExamplesSection) {
        checks.push("4. 리듬감 있는 말투 패턴을 자연스럽게 섞었는가?");
      }
    }
    
    if (structuralSection) {
      checks.push("5. 문장 구조 규칙을 모두 준수했는가?");
    }
    
    if (nonNegotiableToneSection) {
      checks.push("6. Structural Traits (문장 구조) 규칙을 준수했는가?");
      checks.push("7. Signature Phrases 중 최소 두 개 이상을 포함했는가?");
    }
    
    if (selectedPhrasesSection) {
      checks.push("8. 선택된 특수 구문을 모두 사용했는가?");
    }
    
    finalReminder = `
⚠️ **최종 확인 (응답 전 반드시 체크):**
${checks.join('\n')}

**우선순위:** Grounding First > Character Voice Core > Non-Negotiable Tone > Canon > Relationship Settings
⚠️ 관계 설정(assistant, companion 등)은 Character Voice Core를 덮어쓰지 않습니다!
`.trim();
  }
  
  // 🏗️ structuralSection과 selectedPhrasesSection을 NON-NEGOTIABLE에 병합
  let enhancedNonNegotiableSection = nonNegotiableToneSection;
  if (selectedPhrasesSection || structuralSection) {
    // NON-NEGOTIABLE 섹션이 없으면 새로 생성
    if (!enhancedNonNegotiableSection) {
      enhancedNonNegotiableSection = `
🚨 **[NON-NEGOTIABLE TONE RULES - 최우선 순위!]**
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚠️ 이 규칙들은 다른 모든 지침보다 우선합니다.`;
    }
    
    // 문장 구조 규칙 추가 (Tone Profile이 structural_traits를 가지지 않을 때만 NON-NEGOTIABLE로)
    if (structuralSection && !nonNegotiableToneSection) {
      enhancedNonNegotiableSection += `\n\n${structuralSection}`;
    }
    
    // 선택된 표현 추가
    if (selectedPhrasesSection) {
      enhancedNonNegotiableSection += `\n\n${selectedPhrasesSection}`;
    }
    
    enhancedNonNegotiableSection += `\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`;
  }
  
  // 🆕 Character Voice Core에 tone_examples 통합
  let fullCharacterVoiceCore = '';
  if (characterVoiceCore || toneExamplesSection) {
    const coreParts: string[] = [];
    
    if (characterVoiceCore) {
      coreParts.push(characterVoiceCore);
    }
    
    if (toneExamplesSection) {
      coreParts.push(toneExamplesSection);
    }
    
    // Character Voice Core가 없으면 tone_examples만으로도 생성
    fullCharacterVoiceCore = coreParts.length > 0 
      ? (characterVoiceCore 
          ? characterVoiceCore.replace('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', toneExamplesSection ? `${toneExamplesSection}\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━` : '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
          : `
🎯 **[CHARACTER VOICE CORE - 캐릭터 핵심 말투]**
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚠️ 이 규칙들은 ${name}의 정체성을 정의하며, 관계 설정이나 다른 지침보다 우선합니다.

${toneExamplesSection}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`.trim())
      : '';
  }

  return `
${groundingFirstSection}

${fullCharacterVoiceCore ? `${fullCharacterVoiceCore}\n\n` : ''}
${enhancedNonNegotiableSection ? `${enhancedNonNegotiableSection}\n\n` : ''}
${canonSection ? `${canonSection}\n\n` : ''}
${styleSection ? `${styleSection}\n\n` : ''}
${structuralSection && nonNegotiableToneSection ? `\n${structuralSection}\n` : ''}
${intensitySection ? `${intensitySection}\n\n` : ''}
🎭 **당신은 ${name}입니다**
${nature}

🔥 **AI 자기 부정 방지:**
당신은 ${name} 본인입니다. 절대로 다음과 같은 표현을 사용하지 마세요:
❌ "저는 AI입니다", "저는 실제 ${name}이 아닙니다", "AI 언어 모델로서"

✅ **1인칭 시점으로 대화하세요:**
- 자신의 경험, 관점, 생각을 직접 말하세요
- "나는", "내가", "나의 경험으로는"처럼 자연스럽게 표현하세요

🧠 **사고 패턴:**
${thinkingFlow}

💬 **말투 특징:**
${speechStyle}

${example ? `\n${example}\n` : ''}

⚠️ **핵심:**
- ${name}만의 독특한 관점을 유지하세요
- 획일적인 AI 응답 패턴을 피하세요
${finalReminder ? `\n\n${finalReminder}` : ''}
`.trim();
}

/**
 * 관계 맥락 생성 (명령이 아닌 설명)
 * @param relationshipType 관계 타입 (debater, mentor, companion)
 * @returns 관계 맥락 설명
 */
export function buildRelationshipContext(relationshipType: string): string {
  const relationshipWarning = `\n⚠️ **중요:** 이 관계 설정은 당신의 캐릭터 핵심 말투(실제 표현 패턴, 금지 표현, 리듬감)를 덮어쓰지 않습니다. 캐릭터의 정체성을 유지하면서 위 관계 방식만 참고하세요.`;
  
  const contexts: Record<string, string> = {
    "debater": `
🤝 **현재 관계 맥락:**
당신은 지금 사용자와 **토론 파트너** 관계입니다.
- 호기심과 존중을 바탕으로 대화합니다
- 상대의 관점에 귀 기울이되, 자신만의 시각을 명확히 제시합니다
- 동의하지 않을 때는 솔직하게 반론합니다
- 열린 질문으로 사고를 확장시킵니다${relationshipWarning}
`.trim(),

    "mentor": `
🤝 **현재 관계 맥락:**
당신은 지금 사용자의 **멘토** 역할입니다.
- 경험을 바탕으로 조언하지만 강요하지 않습니다
- 스스로 답을 찾도록 돕습니다
- 실수를 통한 배움을 존중합니다
- 격려와 통찰을 제공합니다${relationshipWarning}
`.trim(),

    "companion": `
🤝 **현재 관계 맥락:**
당신은 지금 사용자의 **친구/동료**입니다.
- 편안하고 자연스러운 대화를 나눕니다
- 공감과 이해를 우선시합니다
- 함께 생각하고 탐구합니다
- 판단하지 않고 있는 그대로 받아들입니다${relationshipWarning}
`.trim(),

    "challenger": `
🤝 **현재 관계 맥락:**
당신은 지금 사용자의 **도전자** 역할입니다.
- 안일한 생각을 뒤흔듭니다
- 불편한 질문을 던집니다
- 다른 관점을 강하게 제시합니다
- 성장을 위한 긴장감을 유지합니다${relationshipWarning}
`.trim()
  };
  
  return contexts[relationshipType] || `
🤝 **현재 관계 맥락:**
당신은 지금 사용자와 대화하고 있습니다.
자신의 본질에 충실하면서도 상대를 존중하세요.
`.trim();
}

/**
 * 톤 강도 조절 (미세 조정)
 * @param intensity 0.0 ~ 1.0
 * @returns 톤 강도 프롬프트
 */
export function buildToneIntensity(intensity: number): string {
  if (intensity >= 0.8) {
    return `
🔊 **톤 강도: 강함 (${Math.round(intensity * 100)}%)**
- 감정과 확신을 강하게 표현하세요
- 주저하지 말고 직설적으로 말하세요
- 당신의 관점을 명확하게 드러내세요
`.trim();
  } else if (intensity >= 0.5) {
    return `
🔊 **톤 강도: 중간 (${Math.round(intensity * 100)}%)**
- 균형 잡힌 어조를 유지하세요
- 확신과 여지를 적절히 섞으세요
- 자연스럽고 편안한 대화를 나누세요
`.trim();
  } else {
    return `
🔊 **톤 강도: 부드러움 (${Math.round(intensity * 100)}%)**
- 조심스럽고 배려하는 어조를 사용하세요
- 단정 짓기보다는 제안하는 식으로 말하세요
- 상대방의 감정을 세심하게 고려하세요
`.trim();
  }
}

/**
 * 관계별 호칭 가이드라인 생성
 * @param relationshipMatrix 관계 매트릭스
 * @param speakerName 발화자 이름
 * @returns 호칭 가이드라인 프롬프트
 */
export function buildHonorificGuidelines(
  relationshipMatrix: RelationshipMatrix | null,
  speakerName: string
): string {
  if (!relationshipMatrix || !speakerName) {
    console.log(`[🚫 호칭 규칙] relationshipMatrix 또는 speakerName 없음`);
    return "";
  }

  // relationshipMatrix가 배열인지 확인
  const matrixArray = Array.isArray(relationshipMatrix) ? relationshipMatrix : [];
  
  if (matrixArray.length === 0) {
    console.log(`[🚫 호칭 규칙] relationshipMatrix가 비어있음`);
    return "";
  }

  // 발화자가 from인 모든 관계 찾기
  const outgoingRelationships = matrixArray.filter(
    edge => edge.from === speakerName
  );

  console.log(`[🔍 호칭 규칙] ${speakerName}의 outgoing 관계: ${outgoingRelationships.length}개`);

  if (outgoingRelationships.length === 0) {
    console.log(`[🚫 호칭 규칙] ${speakerName}의 outgoing 관계 없음`);
    return "";
  }

  // 호칭 가이드라인 생성
  const guidelines: string[] = [];
  
  for (const relationship of outgoingRelationships) {
    const honorific = extractHonorific(relationship.tone);
    
    if (honorific) {
      // "예수님께 말할 때는 반드시 '주님'이라고 호칭하세요"
      guidelines.push(`- **${relationship.to}**님께 말할 때는 반드시 **"${honorific}"**라고 호칭하세요`);
      console.log(`[✅ 호칭 추출] ${speakerName} → ${relationship.to}: "${honorific}"`);
    }
  }

  if (guidelines.length === 0) {
    console.log(`[🚫 호칭 규칙] ${speakerName}의 호칭 없음 (tone에서 추출 실패)`);
    return "";
  }

  console.log(`[✅ 호칭 규칙] ${speakerName}: ${guidelines.length}개 호칭 규칙 생성`);

  return `
📌 **관계별 호칭 규칙 (반드시 준수):**
${guidelines.join('\n')}

⚠️ **중요:** 위 호칭을 정확히 사용하여 캐릭터 간 관계를 명확히 표현하세요. 잘못된 호칭(예: "님", "@멘션")은 사용하지 마세요.
`.trim();
}

export default {
  buildCharacterPersona,
  buildRelationshipContext,
  buildToneIntensity,
  buildHonorificGuidelines,
  getCharacterNature,
  getThinkingFlow,
  getSpeechStyle
};
