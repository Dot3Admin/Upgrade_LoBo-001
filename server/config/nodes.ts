/**
 * Step 13: Hybrid Contextual Summoning - Node Archetypes Configuration
 * 
 * 4개의 기능적 노드(Time, Compare, Fact, Future)를 카테고리에 따라 다른 페르소나(스킨)로 정의
 * - HARD_MODE: 정치/경제/테크 → "수사반장/프로파일러" 톤
 * - SOFT_MODE: 연예/라이프/사회 → "덕질메이트/매니저" 톤
 */

export type NodeId = 'time' | 'compare' | 'fact' | 'future';
export type NodeMode = 'HARD' | 'SOFT';

export interface NodeArchetype {
  name: string;
  role: string;
  desc: string;
  icon: string;
  color: string;
  sampleDialogue: string;
}

export interface NodeArchetypes {
  HARD: Record<NodeId, NodeArchetype>;
  SOFT: Record<NodeId, NodeArchetype>;
}

export const NODE_ARCHETYPES: NodeArchetypes = {
  // 🏛️ HARD_MODE (Politics, Economy, Tech) -> "수사반장/프로파일러" 톤
  HARD: {
    time: { 
      name: '🕰️ 타임라인 추적', 
      role: 'Time_Profiler', 
      desc: '사건 일지 및 공백 분석',
      icon: '🕰️',
      color: '#3B82F6', // blue
      sampleDialogue: '잠깐, 3월 5일부터 15일 사이... 열흘간의 기록이 비어있습니다. 이 침묵이 무엇을 의미할까요?'
    },
    compare: { 
      name: '📊 비교 분석관', 
      role: 'Comp_Profiler', 
      desc: '유사 기업/해외 사례 비교',
      icon: '📊',
      color: '#10B981', // green
      sampleDialogue: '흥, 쿠팡만 힘든 척하네요. 옆동네 SK는 3일 만에 사과하고 보상안까지 냈는데 말이죠. 비교표 한번 보시겠습니까?'
    },
    fact: { 
      name: '🕵️ 팩트 체크', 
      role: 'Fact_Profiler', 
      desc: '출처 검증 및 루머 판별',
      icon: '🕵️',
      color: '#F59E0B', // amber
      sampleDialogue: '다들 "카더라"에 속고 계시는군요. 전직 직원의 폭로글, 아직 교차 검증 안 된 거 아시죠? 제가 원본 출처만 발라내 드립니다.'
    },
    future: { 
      name: '⚖️ 시나리오 예측', 
      role: 'Legal_Profiler', 
      desc: '법적 공방 및 과징금 예측',
      icon: '⚖️',
      color: '#8B5CF6', // purple
      sampleDialogue: '사과가 중요한 게 아닙니다. 법적으로 과징금이 최대 500억까지 나올 수 있는 상황이에요. 시나리오대로면 주가 10% 더 빠집니다.'
    }
  },

  // 🎤 SOFT_MODE (Entertainment, Life, Society) -> "덕질메이트/매니저" 톤
  SOFT: {
    time: { 
      name: '🎞️ 타임머신', 
      role: 'Fandom_Historian', 
      desc: '과거 떡밥 및 활동 아카이브',
      icon: '🎞️',
      color: '#EC4899', // pink
      sampleDialogue: '잠깐, 이 논란 처음이 아니에요. 2021년에도 비슷한 일이... 그때 팬들 반응 보여드릴까요?'
    },
    compare: { 
      name: '👀 평행이론', 
      role: 'Trend_Analyst', 
      desc: '다른 연예인 유사 사례 비교',
      icon: '👀',
      color: '#14B8A6', // teal
      sampleDialogue: '이거 OOO 사태랑 똑같은 패턴이에요. 그때도 소속사가 이렇게 버텼다가 결국... 비교해 드릴까요?'
    },
    fact: { 
      name: '📢 공식 vs 찌라시', 
      role: 'Rumor_Cleaner', 
      desc: '소속사 입장과 루머 구분',
      icon: '📢',
      color: '#F97316', // orange
      sampleDialogue: '지금 도는 얘기 중에 공식 발표는 딱 하나예요. 나머지는 다 커뮤니티 썰입니다. 정리해 드릴게요.'
    },
    future: { 
      name: '🔮 궁예질(예측)', 
      role: 'Future_Cast', 
      desc: '향후 활동 및 여론 추이',
      icon: '🔮',
      color: '#A855F7', // violet
      sampleDialogue: '이대로 가면 컴백 일정 연기될 확률 높아요. 과거 사례 보면 보통 2-3개월은 잠수하더라구요.'
    }
  }
};

/**
 * 카테고리에 따른 모드 선택
 * POLITICS, ECONOMY, TECH → HARD 모드
 * 나머지 (ENTERTAINMENT, SOCIETY, LIFE 등) → SOFT 모드
 */
export const getNodeMode = (category: string): NodeMode => {
  const hardCategories = ['POLITICS', 'ECONOMY', 'TECH'];
  return hardCategories.includes(category?.toUpperCase()) ? 'HARD' : 'SOFT';
};

/**
 * 특정 카테고리와 노드 ID에 맞는 아키타입 반환
 */
export const getNodeArchetype = (category: string, nodeId: NodeId): NodeArchetype => {
  const mode = getNodeMode(category);
  return NODE_ARCHETYPES[mode][nodeId];
};

/**
 * 카테고리에 맞는 전체 노드 세트 반환
 */
export const getNodeSet = (category: string): Record<NodeId, NodeArchetype> => {
  const mode = getNodeMode(category);
  return NODE_ARCHETYPES[mode];
};

/**
 * 노드 ID 목록
 */
export const NODE_IDS: NodeId[] = ['time', 'compare', 'fact', 'future'];

/**
 * Smart Chip 인터페이스 - LLM 응답에 포함될 메타데이터
 */
export interface SmartChip {
  targetNodeId: NodeId;
  label: string;
  contextForNode: string;
}

/**
 * 노드별 기본 검색 쿼리 템플릿
 * Multi-hop Reasoning을 위한 카테고리별 검색어 생성
 */
export const getNodeSearchQueries = (topic: string, category: string): Record<NodeId, string> => {
  const mode = getNodeMode(category);
  
  if (mode === 'HARD') {
    return {
      time: `${topic} 사건 타임라인 정리 일지 경과`,
      compare: `${topic} 유사 사례 비교 다른 기업 해외`,
      fact: `${topic} 팩트 체크 확인된 사실 출처`,
      future: `${topic} 법적 처벌 과징금 향후 전망 예측`
    };
  } else {
    return {
      time: `${topic} 과거 활동 히스토리 타임라인`,
      compare: `${topic} 비슷한 사례 다른 연예인 비교`,
      fact: `${topic} 공식 입장 루머 진실 확인`,
      future: `${topic} 향후 활동 전망 컴백 일정`
    };
  }
};
