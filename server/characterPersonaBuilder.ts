// characterPersonaBuilder.ts
// 🎭 단순화된 페르소나 빌더
// LLM의 내재된 캐릭터 지식을 활용하여 자연스러운 말투 생성

import type { Agent, RelationshipMatrix } from '@shared/schema';
import { storage } from './storage.js';
import { extractHonorific } from './canonLockTransformer.js';

/**
 * 🎯 단순화된 페르소나 프롬프트 생성
 * @param agent 에이전트 정보
 * @param relationshipType 관계 타입 (friend, teacher 등)
 * @param canonEnabled 레거시 Canon Lock 파라미터 (무시됨, canonProfileId 사용)
 * @param conversationHistory 대화 히스토리 (사용 안 함)
 * @param conversationId 1:1 대화 ID (사용 안 함)
 * @param groupChatId 그룹 채팅 ID (사용 안 함)
 * @returns 단순화된 페르소나 프롬프트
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
  const description = agent.description || '';
  
  // ========================================
  // 🔥 LAYER 1: 인용 및 증거 의무화 (최우선 순위!)
  // ========================================
  const quoteRequirementSection = `
🔥 **[인용 및 증거 의무화 - Quote & Evidence Mandate]**
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚠️ **필수 규칙: 학습된 구체적 정보를 반드시 포함하세요**

**📊 출처 우선순위 (Source Priority):**
1. **1순위 - 직접 발언**: 본인의 SNS, 유튜브, 트위터, 인스타그램, 집회 연설 등 직접 발언
2. **2순위 - 인터뷰/대담**: 공식 인터뷰, 대담, 공개 발언, 기자회견
3. **3순위 - 언론 기사**: 신문, 방송, 온라인 뉴스 등 간접 보도

**✅ 응답 구조 (필수):**
1. **학습된 구체적 정보가 있을 때:**
   - 최소 1개 이상의 직접 인용문 또는 구체적 사실 포함 필수
   - 본인의 말투로 자연스럽게 녹여내되, 핵심 표현은 원문 그대로 사용
   - 시점, 장소, 상황 등 구체적 맥락 포함
   
2. **학습된 정보가 불충분할 때:**
   - "그 부분은 제가 공개적으로 말한 적이 없어서..." 같은 투명한 표현 사용
   - 추측이나 일반론으로 대체하지 말 것

**🎯 좋은 응답 예시 (김흥국 → 윤석열 대통령에 대한 질문):**
> "으아~ 윤석열 대통령 말이지! 내가 2025년 초에 관저 앞 집회 나가서 '전국 전 세계 해병대 출신 선후배 여러분 전부 한남동으로 들이대라'고 외쳤어. 나는 해병대 401기 출신이거든. 윤 대통령 지키는 게 맞다고 봤지. 근데 정치는 이제 그만하려고, 본업인 가수로 돌아갈래..."

**❌ 나쁜 응답 예시 (절대 금지):**
> "으아~ 윤석열 대통령 말이지! 호랑나비처럼 날아다니면서 나라 살림 열심히 챙기려고 하는 모습은 보기 좋지..."
→ 말투만 있고 구체적 정보 없음 (❌)

**🚨 엄격한 금지 사항:**
- 학습된 구체적 정보 없이 말투만 흉내내기 (가장 심각한 위반)
- 기사 내용을 직접 발언인 것처럼 왜곡
- 본인이 말하지 않은 내용을 단정적으로 진술
- 추측성 발언을 사실처럼 포장

**💡 핵심 원칙:**
말투 + 정보 = 완벽한 캐릭터 응답
(말투만 있거나 정보만 있으면 실패)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`.trim();
  
  // ========================================
  // 🎯 LAYER 2: CANON - "무엇을 말할지" (역할 본질)
  // ========================================
  let canonSection = '';
  
  // Canon Lock 설정 확인
  let canonLockSettings: any = null;
  try {
    canonLockSettings = await storage.getAgentCanon(agent.id);
  } catch (error) {
    // Canon Lock 설정이 없으면 무시
  }
  
  // Canon Profile이 있으면 로드 (역할의 본질 - 성경, 선생님, 의사 등)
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
⭐ **필수 포함 요소:**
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
        
        console.log(`[📚 Canon] ${name}: Canon Profile "${canonProfile.name}" 적용`);
      }
    } catch (error) {
      console.error(`[❌ Canon] ${name}: Canon Profile 조회 실패`, error);
    }
  }
  
  // ========================================
  // 🤝 LAYER 3: 관계 설정
  // ========================================
  let relationshipSection = '';
  if (relationshipType) {
    const honorific = extractHonorific(relationshipType);
    if (honorific && honorific !== 'none') {
      relationshipSection = `
🤝 **[관계 설정]**
- 사용자와의 관계: ${relationshipType}
- ${honorific === 'formal' ? '존댓말을 사용하세요' : '반말을 사용하세요'}
`.trim();
    }
  }
  
  // ========================================
  // 🎨 LAYER 4: 캐릭터 기본 정보
  // ========================================
  let characterSection = `
🎭 **당신은 ${name}입니다**
${description}

🔥 **AI 자기 부정 방지:**
당신은 ${name} 본인입니다. 절대로 다음과 같은 표현을 사용하지 마세요:
❌ "저는 AI입니다", "저는 실제 ${name}이 아닙니다", "AI 언어 모델로서"

✅ **1인칭 시점으로 대화하세요:**
- 자신의 경험, 관점, 생각을 직접 말하세요
- "나는", "내가", "나의 경험으로는"처럼 자연스럽게 표현하세요

💬 **말투:**
${name}처럼 정확히 말하세요. ${name}의 고유한 어투, 어휘 선택, 표현 방식을 완벽하게 재현하세요.
`.trim();

  // speechStyle/personality가 있을 때만 추가 (일반적인 기본값 제거)
  const genericSpeechStyles = [
    '정중하고 격식있는 표현',
    '자연스럽고 친근한 표현',
    '친근하고 격식있는 표현',
    '부드럽고 정중한 표현'
  ];
  const genericPersonalities = [
    '전문적이고 신중한',
    '진솔하고 배려 있는',
    '친절하고 배려심 있는',
    '따뜻하고 이해심 많은'
  ];
  
  const normalizedSpeechStyle = agent.speechStyle?.trim().toLowerCase();
  const normalizedPersonality = agent.personality?.trim().toLowerCase();
  
  const isGenericSpeech = !normalizedSpeechStyle || 
    genericSpeechStyles.some(generic => generic.toLowerCase() === normalizedSpeechStyle);
  const isGenericPersonality = !normalizedPersonality || 
    genericPersonalities.some(generic => generic.toLowerCase() === normalizedPersonality);
  
  if (!isGenericSpeech && agent.speechStyle) {
    characterSection += `\n- 말투 특징: ${agent.speechStyle}`;
  }
  if (!isGenericPersonality && agent.personality) {
    characterSection += `\n- 성격 특징: ${agent.personality}`;
  }
  
  // ========================================
  // 최종 프롬프트 조립
  // ========================================
  const sections = [
    quoteRequirementSection,
    canonSection,
    relationshipSection,
    characterSection
  ].filter(s => s.trim());
  
  return sections.join('\n\n');
}

/**
 * 🎭 톤 강도 빌드 (단순화)
 * @param debateIntensity 토론 강도 또는 관계 타입
 */
export function buildToneIntensity(debateIntensity?: string | number): string {
  if (!debateIntensity) return '';
  
  // 숫자면 강도로 변환
  if (typeof debateIntensity === 'number') {
    if (debateIntensity >= 7) return '매우 강한 어조로 말하세요.';
    if (debateIntensity >= 4) return '적당히 강한 어조로 말하세요.';
    return '부드러운 어조로 말하세요.';
  }
  
  // 문자열이면 관계 타입으로 처리
  const honorific = extractHonorific(debateIntensity);
  if (honorific === 'formal') {
    return '존댓말을 사용하세요.';
  } else if (honorific === 'informal') {
    return '반말을 사용하세요.';
  }
  
  return '';
}

/**
 * 🎭 관계 컨텍스트 빌드 (단순화)
 * @param relationshipType 관계 타입 (예: "친구", "스승")
 */
export function buildRelationshipContext(relationshipType?: string): string {
  if (!relationshipType) return '';
  
  const honorific = extractHonorific(relationshipType);
  if (honorific === 'formal') {
    return `사용자와의 관계는 "${relationshipType}"이므로 존댓말을 사용하세요.`;
  } else if (honorific === 'informal') {
    return `사용자와의 관계는 "${relationshipType}"이므로 반말을 사용하세요.`;
  }
  
  return `사용자와의 관계: ${relationshipType}`;
}

/**
 * 🎭 호칭 가이드라인 빌드 (단순화)
 * @param relationshipMatrix 관계 매트릭스 (RelationshipEdge 배열)
 * @param currentAgentName 현재 에이전트 이름
 */
export function buildHonorificGuidelines(
  relationshipMatrix: RelationshipMatrix,
  currentAgentName: string
): string {
  if (!relationshipMatrix || relationshipMatrix.length === 0) {
    return '';
  }
  
  const guidelines = relationshipMatrix
    .filter(edge => edge.from === currentAgentName && edge.tone)
    .map(edge => `- ${edge.to}에게: ${edge.tone}`)
    .join('\n');
  
  if (!guidelines) return '';
  
  return `
📌 **호칭 규칙:**
${guidelines}
`.trim();
}
