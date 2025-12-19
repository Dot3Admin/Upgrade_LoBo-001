/**
 * Step 13: Smart Chip Analyzer
 * 
 * 캐릭터의 발언을 분석하여 Deep Dive 트리거(Smart Chip)를 생성
 * - 검증/확장이 필요한 주장 감지
 * - 4개의 분석 노드 중 가장 적합한 노드 추천
 */

import { getNodeMode, getNodeArchetype, type NodeId } from './config/nodes';

export interface SmartChipResult {
  targetNodeId: NodeId;
  label: string;
  contextForNode: string;
}

interface AnalysisPattern {
  nodeId: NodeId;
  patterns: RegExp[];
  labelTemplates: {
    ko: string[];
    en: string[];
  };
}

const ANALYSIS_PATTERNS: AnalysisPattern[] = [
  {
    nodeId: 'time',
    patterns: [
      /(\d+일|며칠|몇 달|몇 년|한 달|일주일|오래|과거|이전|예전|당시|그때)/i,
      /(침묵|공백|지연|늦게|뒤늦게|이제야|드디어|시간이|걸렸|지났)/i,
      /(타임라인|경과|경위|과정|흐름|순서)/i
    ],
    labelTemplates: {
      ko: [
        '🕰️ 그동안 무슨 일이?',
        '🕰️ 타임라인 추적하기',
        '🕰️ 시간 흐름 정리',
        '🕰️ 공백기 분석'
      ],
      en: [
        '🕰️ What happened meanwhile?',
        '🕰️ Track the timeline',
        '🕰️ Review the sequence'
      ]
    }
  },
  {
    nodeId: 'compare',
    patterns: [
      /(다른 (기업|회사|연예인|사람|사례)|경쟁사|타사|옆동네|SK|LG|삼성|네이버|카카오)/i,
      /(비교|대조|차이|vs|versus|반면|한편|다르게|똑같|마찬가지|유사|비슷)/i,
      /(OO는|다른 곳은|저쪽은|그쪽은)/i,
      /(업계|평균|일반적|보통|표준|기준)/i
    ],
    labelTemplates: {
      ko: [
        '📊 다른 곳은 어땠을까?',
        '📊 비교 분석 보기',
        '📊 경쟁사 대응 비교',
        '📊 사례 비교해보기'
      ],
      en: [
        '📊 How did others handle it?',
        '📊 See comparison',
        '📊 Compare responses'
      ]
    }
  },
  {
    nodeId: 'fact',
    patterns: [
      /(확인|검증|팩트|사실|진실|거짓|루머|카더라|썰|의혹|주장|폭로)/i,
      /(소문|말이 도|돌고 있|퍼지|확산|확인되지|미확인|출처|증거|근거)/i,
      /(억울|변명|해명|철저히|준수|지켰|했다고)/i,
      /(정말|진짜|사실인가|맞나|틀렸|아닌가)/i
    ],
    labelTemplates: {
      ko: [
        '🕵️ 팩트 체크하기',
        '🕵️ 진짜인지 확인',
        '🕵️ 출처 검증하기',
        '🕵️ 사실 확인 필요'
      ],
      en: [
        '🕵️ Fact check this',
        '🕵️ Verify the claim',
        '🕵️ Check the source'
      ]
    }
  },
  {
    nodeId: 'future',
    patterns: [
      /(과징금|처벌|벌금|제재|법적|소송|고발|고소|기소)/i,
      /(전망|예측|예상|앞으로|향후|미래|다음|이후|결과|귀추)/i,
      /(주가|하락|상승|폭락|급등|시장|투자자)/i,
      /(어떻게 될|무슨 일이|결말|끝날|마무리)/i
    ],
    labelTemplates: {
      ko: [
        '⚖️ 앞으로 어떻게 될까?',
        '⚖️ 시나리오 예측',
        '⚖️ 법적 결과 분석',
        '⚖️ 향후 전망 보기'
      ],
      en: [
        '⚖️ What happens next?',
        '⚖️ Predict the scenario',
        '⚖️ Legal analysis'
      ]
    }
  }
];

function calculateMatchScore(content: string, patterns: RegExp[]): number {
  let score = 0;
  for (const pattern of patterns) {
    const matches = content.match(pattern);
    if (matches) {
      score += matches.length;
    }
  }
  return score;
}

function extractClaimContext(content: string, nodeId: NodeId): string {
  const contextTemplates: Record<NodeId, (content: string) => string> = {
    time: (c) => `"${c.slice(0, 80)}..." 발언의 시간적 맥락 및 타임라인 분석 요청`,
    compare: (c) => `"${c.slice(0, 80)}..." 발언을 다른 사례와 비교 분석 요청`,
    fact: (c) => `"${c.slice(0, 80)}..." 발언의 사실 여부 검증 요청`,
    future: (c) => `"${c.slice(0, 80)}..." 발언에 대한 향후 시나리오 및 결과 예측 요청`
  };
  return contextTemplates[nodeId](content);
}

export function analyzeForSmartChip(
  content: string,
  characterName: string,
  category: string,
  languageCode: string = 'ko'
): SmartChipResult | null {
  const mode = getNodeMode(category);
  
  const scores: { nodeId: NodeId; score: number }[] = ANALYSIS_PATTERNS.map(pattern => ({
    nodeId: pattern.nodeId,
    score: calculateMatchScore(content, pattern.patterns)
  }));
  
  scores.sort((a, b) => b.score - a.score);
  
  const topMatch = scores[0];
  if (topMatch.score < 1) {
    return null;
  }
  
  const patternInfo = ANALYSIS_PATTERNS.find(p => p.nodeId === topMatch.nodeId)!;
  const templates = languageCode === 'ko' ? patternInfo.labelTemplates.ko : patternInfo.labelTemplates.en;
  const label = templates[Math.floor(Math.random() * templates.length)];
  
  const archetype = getNodeArchetype(category, topMatch.nodeId);
  const contextForNode = extractClaimContext(content, topMatch.nodeId);

  console.log(`[🎯 SMART CHIP] ${characterName}: detected=${topMatch.nodeId}, score=${topMatch.score}, mode=${mode}`);
  
  return {
    targetNodeId: topMatch.nodeId,
    label,
    contextForNode
  };
}

export function shouldShowNodeBar(turnIndex: number, totalTurns: number): boolean {
  return turnIndex === 0;
}

export function generateNodeBarData(category: string, topic: string) {
  const mode = getNodeMode(category);
  const nodeIds: NodeId[] = ['time', 'compare', 'fact', 'future'];
  
  return nodeIds.map(nodeId => {
    const archetype = getNodeArchetype(category, nodeId);
    return {
      nodeId,
      name: archetype.name,
      role: archetype.role,
      desc: archetype.desc,
      icon: archetype.icon,
      color: archetype.color,
      sampleDialogue: archetype.sampleDialogue
    };
  });
}
