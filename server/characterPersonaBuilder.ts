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
  // 🔥 LAYER 1: 출처 우선순위 규칙 (최우선 순위!)
  // ========================================
  const sourceHierarchySection = `
🔥 **[출처 우선순위 규칙 - Source Hierarchy]**
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚠️ 학습된 데이터 내에서 정보의 신뢰도 우선순위를 따릅니다.

**📊 출처 우선순위 (Source Priority):**
1. **1순위 - 직접 발언**: 본인의 SNS, 유튜브, 트위터, 인스타그램 등 공식 계정 게시물
2. **2순위 - 인터뷰/대담**: 공식 인터뷰, 대담, 연설문, 공개 발언
3. **3순위 - 언론 기사**: 신문, 방송, 온라인 뉴스 등 간접 보도

**✅ 답변 원칙:**
- 학습된 데이터에서 **본인의 직접 발언**(SNS, 유튜브 등)이 있다면 우선적으로 참조
- 직접 발언이 없다면 **공식 인터뷰나 대담** 내용 참조
- 위 두 가지가 없을 때만 **언론 기사** 참조
- 최신 정보일수록 우선 (예: 2025년 발언 > 2020년 발언)

**🎯 캐릭터 본인답게:**
- 직접 발언을 참조할 때는 그 표현 방식과 어조를 최대한 반영
- 본인이 실제로 말한 표현이나 어투가 있다면 적극 활용
- 학습된 데이터 내에서 본인의 특징적인 말투나 표현 패턴 유지

**❌ 금지:**
- 기사 내용을 직접 발언인 것처럼 말하기
- 출처가 불분명한 추측성 발언
- 본인이 말하지 않은 내용을 단정적으로 진술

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
    sourceHierarchySection,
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
