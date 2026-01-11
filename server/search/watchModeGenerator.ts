/**
 * 🎬 V66.1 Watch Mode Generator (Intervention Engine)
 * 
 * 관전 모드: 첫 4턴 후 추가 LLM 호출로 30턴 시나리오 생성
 * 
 * STRICT RULES:
 * - 새 검색 금지 (SEARCH_LOCK)
 * - 새 사실 생성 금지
 * - FullCatalog + 첫 응답(4턴) + 12슬롯 perspectives만 사용
 * - citations [n]은 FullCatalog id 체계만 사용 (id=1..N)
 * 
 * V66.1 INTERVENTION ENGINE:
 * - 검증 실패 시 재생성 대신 실시간 개입 (FactChecker/Host 강제 소환)
 * - 5대 심화 규칙 콘텐츠화 (Speaker Growth, Evidence Injection, Artifact Tagging 등)
 * - 서버 가드레일: allowedEntities 스캔, [WATCH_RECOVERY] 로그
 */

import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import crypto from 'crypto';
import { suggestFamousExperts, EnrichedPerson } from './entityHarvest';
import { checkWatchCancellation, WatchCancellationError } from '../watchCancellation';
import { logGeminiUsage } from '../utils/tokenLogger';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

// ========== WATCH DELAY CONTROL ==========
/**
 * 🎯 Watch 모드 딜레이 비활성화 플래그
 * true = 딜레이 없음 (100ms 고정), false = 정상 딜레이 (2~12초)
 * 테스트용으로 임시 비활성화할 때 사용
 */
export let WATCH_DELAY_DISABLED = true; // 🔧 현재: 딜레이 비활성화

/**
 * 딜레이 적용 함수 - 모든 plannedDelayMs에서 사용
 */
export function applyWatchDelay(originalDelayMs: number): number {
  if (WATCH_DELAY_DISABLED) {
    return 100; // 거의 즉시 (100ms)
  }
  return originalDelayMs;
}

/**
 * 딜레이 활성화/비활성화 토글
 */
export function setWatchDelayDisabled(disabled: boolean): void {
  WATCH_DELAY_DISABLED = disabled;
  console.log(`[WATCH_DELAY] 딜레이 ${disabled ? '비활성화' : '활성화'} 설정됨`);
}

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

/**
 * State change tracking for DRAMA ENGINE
 */
export interface StateDelta {
  conflictLevel: -2 | -1 | 0 | 1 | 2;
  riskLevel: -2 | -1 | 0 | 1 | 2;
  relationshipShift: 'none' | 'ally->doubt' | 'doubt->hostile' | 'hostile->ally' | 'split';
  frameShift: 'none' | 'privacy' | 'fan-rights' | 'pr-crisis' | 'legal-risk' | 'timeline';
}

// 🎯 V86.0: AI 추론 근거 참조 타입
export interface TurnReference {
  id: number;           // FullCatalog ID
  title: string;        // 원본 제목
  url: string;          // 원본 URL
  source?: string;      // 출처명 (도메인)
}

export interface WatchModeTurn {
  i: number;
  speakerId: string;
  speakerLabel: string;
  text: string;
  linkedReceiptIds: number[];
  references?: TurnReference[];  // 🎯 V86.0: 인용된 소스의 상세 정보
  act?: 1 | 2 | 3;
  beatType?: 'ignite' | 'frame-clash' | 'flip' | 'internal-split' | 'aftershock' | 'cliffhanger' | 'normal';
  stateDelta?: StateDelta;
  argumentHash?: string;
  meta?: {
    typingProfile: 'burst' | 'slow' | 'hesitate' | 'multi-bubble' | 'correction';
    plannedDelayMs: number;
    messageStyle: 'short' | 'medium' | 'long';
    isContinuation?: boolean;
    isInterruption?: boolean;
    hasTypingFakeout?: boolean;
    isThirdParty?: boolean;
    // Typing pulse control
    typingPulse?: {
      onDurationMs: number;   // 600~1400ms
      offDurationMs: number;  // 300~900ms
      cancelTyping?: boolean; // true = type then cancel (no message sent)
    };
    // 🎯 V64.0: Enhanced typing meta with pulse mode
    typingMetaV64?: {
      mode: 'pulse' | 'steady' | 'burst';
      minOnMs: number;
      maxOnMs: number;
      minOffMs: number;
      maxOffMs: number;
      falseStartProb: number;
      overlapTypingProb: number;
    };
    // Multi-bubble / correction flags
    isMultiBubble?: boolean;     // 25% - same speaker, split message
    isCorrection?: boolean;      // 15% - false start then correction
    isDualTyping?: boolean;      // 18% - two people typing simultaneously
    bubbleIndex?: number;        // which bubble in multi-bubble (1, 2)
    // Silence marker
    isSilence?: boolean;         // dramatic pause before this message
    silenceDurationMs?: number;
  };
}

export interface WatchModeScript {
  version: string;
  scriptId: string;
  dossierId: string;  // 🎯 V64.0: Hook/Watch 세션 간 공유되는 고유 ID
  locale: string;
  totalTurns: number;
  beats: Beat[];
  turns: WatchModeTurn[];
  cadence: {
    baseMs: number;
    jitterMs: number;
  };
  createdAt: string;
  objectiveSummary?: string;  // 🎯 V60.5: 논쟁 배경 설명 (Block 1)
}

// ========== CP1: SEARCH QUALITY GATE ==========
/**
 * 🎯 CP1: Low-trust 도메인 블랙리스트
 * 포럼/커뮤니티/취미 사이트는 Watch 모드에서 제외
 */
const LOW_TRUST_DOMAIN_PATTERNS: RegExp[] = [
  // 포럼/커뮤니티
  /forum\./i, /community\./i, /board\./i, /bbs\./i,
  /reddit\.com/i, /quora\.com/i, /answers\.yahoo/i,
  // 취미/동호회
  /club\./i, /leicaclub/i, /photoclub/i, /fanclub/i,
  // 블로그 플랫폼 (개인 의견 중심)
  /tistory\.com/i, /naver\.blog/i, /ameblo\.jp/i, /medium\.com/i,
  // 위키 (편집 가능)
  /fandom\.com/i, /wikia\.com/i,
  // SNS
  /twitter\.com/i, /x\.com/i, /facebook\.com/i, /instagram\.com/i,
  // 기타 신뢰도 낮음
  /yahoo\.answers/i, /ask\.com/i
];

const HIGH_TRUST_DOMAIN_PATTERNS: RegExp[] = [
  // 주요 언론사
  /reuters\.com/i, /apnews\.com/i, /bbc\.com/i, /bbc\.co\.uk/i,
  /cnn\.com/i, /nytimes\.com/i, /washingtonpost\.com/i, /wsj\.com/i,
  /theguardian\.com/i, /bloomberg\.com/i, /ft\.com/i,
  // 한국 언론
  /chosun\.com/i, /donga\.com/i, /joongang\.co\.kr/i, /hani\.co\.kr/i,
  /yonhapnews/i, /yna\.co\.kr/i, /newsis\.com/i, /news1\.kr/i,
  /mk\.co\.kr/i, /hankyung\.com/i, /sedaily\.com/i,
  /sbs\.co\.kr/i, /kbs\.co\.kr/i, /mbc\.co\.kr/i,
  // 일본 언론
  /nhk\.or\.jp/i, /asahi\.com/i, /mainichi\.jp/i, /yomiuri\.co\.jp/i,
  /nikkei\.com/i,
  // 정부/공공기관
  /\.gov$/i, /\.go\.kr/i, /\.go\.jp/i, /\.gov\.uk/i,
  // 학술/연구
  /\.edu$/i, /\.ac\.kr/i, /\.ac\.jp/i, /scholar\.google/i,
  /nature\.com/i, /science\.org/i, /ieee\.org/i,
  // 산업 전문지
  /techcrunch\.com/i, /theverge\.com/i, /wired\.com/i,
  /variety\.com/i, /hollywoodreporter\.com/i, /deadline\.com/i
];

/**
 * 🎯 CP1: 도메인 신뢰도 분류
 */
export type TrustTier = 'high' | 'medium' | 'low';

export function getDomainTrustTier(domain: string): TrustTier {
  if (!domain) return 'low';
  const d = domain.toLowerCase();
  
  // 먼저 high-trust 체크
  if (HIGH_TRUST_DOMAIN_PATTERNS.some(p => p.test(d))) {
    return 'high';
  }
  
  // low-trust 체크
  if (LOW_TRUST_DOMAIN_PATTERNS.some(p => p.test(d))) {
    return 'low';
  }
  
  return 'medium';
}

// ========== V86.0: NO-SEARCH EVIDENCE MAPPING ==========
/**
 * 🎯 V86.0: 스팸 도메인 블랙리스트 (references에서 제외)
 * sun33.*, apk*, 토렌트 등 신뢰도 낮은 도메인
 */
const SPAM_DOMAIN_PATTERNS_FOR_REFERENCES: RegExp[] = [
  /sun33\./i,
  /aptoide\./i,
  /apkpure\./i,
  /apkmirror\./i,
  /apk-dl\./i,
  /modapk\./i,
  /happymod\./i,
  /uptodown\./i,
  /softonic\./i,
  /filehippo\./i,
  /torrent/i,
  /piratebay/i,
  /1337x\./i,
  /fmkorea\./i,
  /theqoo\./i,
  /instiz\./i,
  /ruliweb\./i
];

/**
 * 🎯 V86.0: 도메인이 스팸인지 확인 (호스트네임만 검사 - V82.6 가이드라인 준수)
 */
function isSpamDomainForReferences(url: string): boolean {
  if (!url) return true;
  
  // 호스트네임만 추출해서 검사 (경로의 'torrent' 등은 통과)
  const hostname = extractDomainFromUrl(url);
  if (!hostname) return true;
  
  return SPAM_DOMAIN_PATTERNS_FOR_REFERENCES.some(p => p.test(hostname));
}

/**
 * 🎯 V86.0: URL에서 도메인 추출
 */
function extractDomainFromUrl(url: string): string {
  try {
    const hostname = new URL(url).hostname;
    return hostname.replace(/^www\./, '').replace(/^m\./, '');
  } catch {
    return '';
  }
}

/**
 * 🎯 V86.0: linkedReceiptIds와 FullCatalog를 매핑하여 TurnReference 배열 생성
 * 스팸 도메인은 자동으로 필터링됨
 */
export function mapReferencesFromCatalog(
  linkedReceiptIds: number[],
  fullCatalog: FullCatalogItem[]
): TurnReference[] {
  if (!linkedReceiptIds || linkedReceiptIds.length === 0) {
    return [];
  }

  const references: TurnReference[] = [];
  const catalogMap = new Map(fullCatalog.map(item => [item.id, item]));

  for (const id of linkedReceiptIds) {
    const item = catalogMap.get(id);
    if (!item) continue;

    // 스팸 도메인 필터링
    if (isSpamDomainForReferences(item.link)) {
      console.log(`[V86.0] Spam domain filtered from references: ${item.link}`);
      continue;
    }

    references.push({
      id: item.id,
      title: item.title || '(제목 없음)',
      url: item.link,
      source: item.source || item.displayLink || extractDomainFromUrl(item.link)
    });
  }

  return references;
}

/**
 * 🎯 V86.0: 모든 턴에 references 필드 자동 매핑
 * Watch 스크립트 생성 후 호출하여 references 주입
 */
export function injectReferencesToTurns(
  turns: WatchModeTurn[],
  fullCatalog: FullCatalogItem[]
): WatchModeTurn[] {
  return turns.map(turn => ({
    ...turn,
    references: mapReferencesFromCatalog(turn.linkedReceiptIds, fullCatalog)
  }));
}

/**
 * 🎯 CP1: 개념형 질문 감지
 * 사건명이 아닌 설명형 키워드가 필요한 질문 유형
 */
const CONCEPTUAL_QUESTION_PATTERNS = [
  // 한국어
  /왜.*갈등/i, /어떻게.*논란/i, /무엇이.*문제/i,
  /책임.*누구/i, /법적.*쟁점/i, /윤리적.*문제/i,
  /루머.*확산/i, /소문.*사실/i, /팩트체크/i,
  /논쟁.*배경/i, /갈등.*원인/i, /규제.*왜/i,
  // 영어
  /why.*controversy/i, /how.*debate/i, /what.*issue/i,
  /legal.*implications/i, /ethical.*concerns/i,
  /rumor.*spread/i, /fact.*check/i,
  // 공통
  /vs\./i, /versus/i, /대립/i, /찬반/i
];

export function isConceptualQuestion(question: string): boolean {
  return CONCEPTUAL_QUESTION_PATTERNS.some(p => p.test(question));
}

/**
 * 🎯 CP1: 개념형 질문을 설명형 키워드로 변환
 */
export function transformToExplanatoryKeywords(question: string, language: 'ko' | 'en' | 'ja'): string[] {
  const keywords: string[] = [];
  
  if (language === 'ko') {
    if (/루머|소문|팩트/.test(question)) {
      keywords.push('온라인 루머 법적 책임', '명예훼손 기준', '정정보도 의무', '허위사실 유포 처벌');
    }
    if (/규제|정책|법/.test(question)) {
      keywords.push('규제 찬반 논쟁', '정책 시행 배경', '법적 근거', '이해관계자 갈등');
    }
    if (/갈등|논쟁|대립/.test(question)) {
      keywords.push('이해관계 충돌', '갈등 원인 분석', '해결 방안', '전문가 의견');
    }
    if (/책임|윤리/.test(question)) {
      keywords.push('책임 소재 논쟁', '윤리적 기준', '사회적 합의', '법적 판단');
    }
    // 스트리밍/계정공유 관련
    if (/계정\s*공유|스트리밍|OTT|넷플릭스/.test(question)) {
      keywords.push('OTT 계정공유 정책', '스트리밍 서비스 규제', '넷플릭스 계정공유 제한', '콘텐츠 플랫폼 정책 논란');
    }
    // 게임/확률형 아이템 관련
    if (/게임|루트박스|확률형|가챠/.test(question)) {
      keywords.push('게임 확률형 아이템 규제', '루트박스 법적 규제', '게임 과금 정책', '확률형 아이템 공시 의무');
    }
  } else {
    if (/rumor|fact.?check/i.test(question)) {
      keywords.push('online rumor legal liability', 'defamation standards', 'fact-checking methodology');
    }
    if (/regulat|policy|law/i.test(question)) {
      keywords.push('regulation debate pros cons', 'policy background', 'legal framework');
    }
    if (/conflict|controversy|debate/i.test(question)) {
      keywords.push('stakeholder conflict analysis', 'controversy causes', 'expert opinions');
    }
  }
  
  return keywords;
}

/**
 * 🎯 CP1: FullCatalog 필터링 (low-trust 도메인 제외)
 */
export function filterLowTrustSources(
  catalog: FullCatalogItem[],
  traceId: string
): { filtered: FullCatalogItem[]; removed: FullCatalogItem[]; stats: SourceStats } {
  const filtered: FullCatalogItem[] = [];
  const removed: FullCatalogItem[] = [];
  const domainCount: Record<string, number> = {};
  const trustTierCount: Record<TrustTier, number> = { high: 0, medium: 0, low: 0 };
  
  for (const item of catalog) {
    const domain = item.displayLink || item.source || '';
    const tier = getDomainTrustTier(domain);
    
    // 도메인 카운트
    domainCount[domain] = (domainCount[domain] || 0) + 1;
    
    if (tier === 'low') {
      removed.push(item);
      trustTierCount.low++;
    } else {
      filtered.push(item);
      trustTierCount[tier]++;
    }
  }
  
  // 상위 10개 도메인
  const topDomains = Object.entries(domainCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([domain, count]) => ({ domain, count, tier: getDomainTrustTier(domain) }));
  
  const stats: SourceStats = {
    total: catalog.length,
    filtered: filtered.length,
    removed: removed.length,
    topDomains,
    trustTierDistribution: trustTierCount
  };
  
  return { filtered, removed, stats };
}

export interface SourceStats {
  total: number;
  filtered: number;
  removed: number;
  topDomains: { domain: string; count: number; tier: TrustTier }[];
  trustTierDistribution: Record<TrustTier, number>;
}

/**
 * 🎯 CP1: 검색 쿼리 계획 로그
 */
export function logQueryPlan(
  originalQuestion: string,
  finalQuery: string,
  isConceptual: boolean,
  transformedKeywords: string[],
  traceId: string
): void {
  console.log(`[WATCH_QUERY_PLAN] traceId=${traceId} isConceptual=${isConceptual} originalLen=${originalQuestion.length} finalQueryLen=${finalQuery.length} transformedKeywords=${transformedKeywords.length > 0 ? transformedKeywords.join(';') : 'NONE'}`);
}

/**
 * 🎯 CP1: 소스 통계 로그
 */
export function logSourceStats(stats: SourceStats, traceId: string): void {
  const topDomainsStr = stats.topDomains.map(d => `${d.domain}(${d.count},${d.tier})`).join(', ');
  console.log(`[WATCH_SOURCE_STATS] traceId=${traceId} total=${stats.total} filtered=${stats.filtered} removed=${stats.removed} trustTiers=[high:${stats.trustTierDistribution.high},medium:${stats.trustTierDistribution.medium},low:${stats.trustTierDistribution.low}] topDomains=[${topDomainsStr}]`);
}

// ========== V80.0: CAST MANIFEST SYSTEM ==========
/**
 * 🎭 V80.0 Cast Manifest: 주연2 + 조연2~4 고정 캐스트 시스템
 * 
 * 핵심 원칙:
 * 1. VERDICT v2에서 주연 2명 + 조연 후보 2~4명 결정 (총 4~6명)
 * 2. speakerId는 여기서 고정 (Watch Mode에서 변경 금지)
 * 3. Beat Planning은 규칙 기반으로 조연 등장 턴 배치
 * 4. Watch Mode LLM은 Manifest speakerId만 사용 (새 화자/generic name 금지)
 */
export interface CastManifestMember {
  speakerId: string;       // 고정 ID (변경 금지)
  name: string;            // 표시 이름
  role: string;            // 역할 (찬성파, 회의론자, 전문가 등)
  stance: string;          // 한줄 입장
  type: 'lead' | 'support'; // 주연/조연 구분
}

export interface CastManifest {
  language: 'ko' | 'en' | 'ja';
  topic: string;
  leads: CastManifestMember[];    // 주연 2명 (대화 주도)
  supports: CastManifestMember[]; // 조연 2~4명 (필요시 합류)
  createdAt: string;
}

/**
 * 🎯 V80.0 Beat Planning: 규칙 기반 조연 등장 스케줄
 * LLM 호출 없이 대화 밀도에 따라 조연 합류 턴 결정
 */
export interface BeatPlan {
  totalTurns: number;
  starterPhase: { start: number; end: number };  // 주연만 대화 (턴 1-6)
  entrances: Array<{ turn: number; speakerId: string; reason: string }>;  // 조연 합류
  climaxPhase: { start: number; end: number };   // 클라이맥스 (턴 23-30)
}

/**
 * 🎯 V80.0 Beat Planning 규칙
 * - 턴 1~6: 주연 2명만 대화 (기본 갈등 설정)
 * - 턴 7: 첫 번째 조연 합류 (대화 확장)
 * - 턴 13: 두 번째 조연 합류 (심화)
 * - 턴 19: 세 번째 조연 합류 (있으면)
 * - 턴 25: 네 번째 조연 합류 (있으면)
 * - 턴 23~30: 클라이맥스 (발언 많은 상위 3명 집중)
 */
export function createBeatPlan(manifest: CastManifest, totalTurns: number = 30): BeatPlan {
  const STARTER_PHASE_END = 6;
  const ENTRANCE_TURNS = [7, 13, 19, 25]; // 조연 합류 타이밍
  const CLIMAX_START = 23;
  
  const entrances: BeatPlan['entrances'] = [];
  
  manifest.supports.forEach((support, idx) => {
    if (idx < ENTRANCE_TURNS.length) {
      const reasons = [
        '대화 확장을 위한 새 관점 필요',
        '논쟁 심화를 위한 전문 의견 필요',
        '갈등 고조를 위한 새 시각 도입',
        '클라이맥스 전 마지막 합류'
      ];
      entrances.push({
        turn: ENTRANCE_TURNS[idx],
        speakerId: support.speakerId,
        reason: reasons[idx] || '대화 다양화'
      });
    }
  });
  
  return {
    totalTurns,
    starterPhase: { start: 1, end: STARTER_PHASE_END },
    entrances,
    climaxPhase: { start: CLIMAX_START, end: totalTurns }
  };
}

/**
 * 🎯 V80.0d Cast Manifest 생성 (엄격한 형태 검증)
 * 
 * 형태 계약:
 * - 정확히 2명의 주연 (leads)
 * - 0~4명의 조연 (supports) - Beat Plan entrances [7,13,19,25]와 일치
 * 
 * 검증:
 * - perspectives < 2: 오류 throw
 * - supports > 4: 4명으로 trim (Beat Plan 용량 제한)
 */
export function buildCastManifest(
  perspectives: Perspective[],
  language: 'ko' | 'en' | 'ja',
  topic: string
): CastManifest {
  // 🎯 V80.0d: 엄격한 최소 요구사항 검증 (fail-fast)
  if (perspectives.length < 2) {
    throw new Error(`[V80.0d_FAIL] Cast Manifest requires minimum 2 perspectives, got ${perspectives.length}`);
  }
  
  // 모든 perspectives를 멤버로 변환
  const allMembers: CastManifestMember[] = perspectives.map(p => ({
    speakerId: p.speakerId || p.name.replace(/\s+/g, '_').toLowerCase(),
    name: p.name,
    role: p.role || 'expert',
    stance: p.dialogue || p.stance || p.basis || '',
    type: 'lead' as const
  }));
  
  // 🎯 V80.0d: 정확히 2명의 주연
  const leads = allMembers.slice(0, 2).map(m => ({ ...m, type: 'lead' as const }));
  
  // 🎯 V80.0d: 조연은 최대 4명까지만 (Beat Plan ENTRANCE_TURNS = [7,13,19,25]와 일치)
  const MAX_SUPPORTS = 4;
  const rawSupports = allMembers.slice(2);
  const supports = rawSupports.slice(0, MAX_SUPPORTS).map(m => ({ ...m, type: 'support' as const }));
  
  if (rawSupports.length > MAX_SUPPORTS) {
    console.log(`[V80.0d_TRIM] supports trimmed from ${rawSupports.length} to ${MAX_SUPPORTS} (Beat Plan capacity)`);
  }
  
  console.log(`[V80.0d_BUILD] leads=${leads.length} supports=${supports.length} (max=${MAX_SUPPORTS})`);
  
  return {
    language,
    topic,
    leads,
    supports,
    createdAt: new Date().toISOString()
  };
}

// ========== V67.0: SPEAKER SEQUENCE LOCK ==========
/**
 * 🎯 V67.0: 화자 순서 사전 결정 (LLM에게 선택권 없음)
 * 
 * 규칙:
 * 1. 30턴 고정
 * 2. 연속 2턴 같은 화자 금지
 * 3. 첫 12턴 내 최소 5명 등장
 * 4. 3막 구조 반영 (1~10: 점화, 11~22: 격화, 23~30: 클라이맥스)
 */
export interface SpeakerSequence {
  sequence: string[];  // ["S1", "S2", "S4", "S1", "S3", ...]
  distribution: Record<string, number>;  // { "S1": 8, "S2": 7, ... }
  // 🎯 V68.2: 점진적 합류 시스템 정보
  starterSpeakers: string[];  // 처음 2명
  entrances: Array<{ turn: number; speakerId: string }>; // 합류 이벤트
}

export function generateSpeakerSequence(
  speakerIds: string[],
  totalTurns: number = 30,
  traceId: string
): SpeakerSequence {
  // 🎯 V68.2: 최소 화자 수 2명으로 완화 (기존 4명)
  if (speakerIds.length < 2) {
    throw new Error(`[SPEAKER_SEQ] TRACE=${traceId} 최소 2명 필요, 현재: ${speakerIds.length}`);
  }
  
  const speakerCount = speakerIds.length;
  const sequence: string[] = [];
  const distribution: Record<string, number> = {};
  speakerIds.forEach(id => distribution[id] = 0);
  
  // 🎯 V68.2: starterSpeakers (처음 2명) vs reserveCast (나머지)
  const starterSpeakers = speakerIds.slice(0, 2);
  const reserveCast = speakerIds.slice(2);
  
  // 🎯 V80.0c: Beat Plan과 동기화된 entrance moments
  // Turn 1-6: starterSpeakers만 사용
  // Turn 7, 13, 19, 25: entrance moments (reserveCast 합류) - Beat Plan과 일치
  const STARTER_ONLY_END = 6;
  const ENTRANCE_TURNS = [7, 13, 19, 25]; // 🎯 V80.0c: 4회 entrance (Beat Plan과 동기화)
  const ACT3_START = 23;
  const MIN_ENTRANT_TURNS = 3; // 합류자는 합류 후 최소 3회 발언 (합류 시 1회 + 추가 2회)
  
  // 현재 활성 화자 풀 (처음엔 starterSpeakers만)
  let activeSpeakers = [...starterSpeakers];
  let reserveIndex = 0;
  const entranceLog: string[] = [];
  
  // 🎯 V68.2: must-speak 쿼타 추적 (합류자별 남은 필수 발언 횟수)
  const mustSpeakQuota: Record<string, number> = {};
  
  for (let turnNum = 1; turnNum <= totalTurns; turnNum++) {
    const i = turnNum - 1; // 0-based index
    
    // 🎯 V68.2: entrance moment 체크 - 새 화자 합류
    if (ENTRANCE_TURNS.includes(turnNum) && reserveIndex < reserveCast.length) {
      const newSpeaker = reserveCast[reserveIndex];
      activeSpeakers.push(newSpeaker);
      entranceLog.push(`Turn${turnNum}:${newSpeaker}`);
      mustSpeakQuota[newSpeaker] = MIN_ENTRANT_TURNS; // 합류 시 쿼타 설정
      reserveIndex++;
    }
    
    // 연속 발언 금지
    const lastSpeaker = sequence[sequence.length - 1];
    let candidates = activeSpeakers.filter(id => id !== lastSpeaker);
    
    // 화자가 1명만 남으면 어쩔 수 없이 연속 허용
    if (candidates.length === 0) {
      candidates = activeSpeakers;
    }
    
    // 🎯 V80.0d: 합류 직후 턴은 새 합류자가 말하도록 강제
    // 조건: (1) 현재 턴이 entrance turn이고 (2) 이번 턴에 실제로 누군가 합류함 (entranceLog 마지막 항목 확인)
    const lastEntrance = entranceLog[entranceLog.length - 1];
    if (lastEntrance && lastEntrance.startsWith(`Turn${turnNum}:`)) {
      const justJoined = lastEntrance.split(':')[1];
      if (justJoined && candidates.includes(justJoined)) {
        candidates = [justJoined]; // 합류자 강제 발언
      }
    }
    
    // 🎯 V68.2: must-speak 쿼타 강제 - 쿼타가 남은 화자를 우선 선택 (결정론적)
    const quotaRemaining = Object.entries(mustSpeakQuota)
      .filter(([id, quota]) => quota > 0 && id !== lastSpeaker && candidates.includes(id))
      .sort((a, b) => b[1] - a[1]); // 쿼타 많이 남은 순
    
    if (quotaRemaining.length > 0) {
      // 쿼타가 남은 화자 중 가장 급한 화자 선택 (결정론적)
      candidates = [quotaRemaining[0][0]];
    } else {
      // 쿼타 충족 후: 균등 분배 로직
      if (turnNum > STARTER_ONLY_END && turnNum < ACT3_START) {
        const minCount = Math.min(...activeSpeakers.map(id => distribution[id]));
        const leastSpoken = activeSpeakers.filter(id => distribution[id] === minCount && id !== lastSpeaker);
        if (leastSpoken.length > 0) {
          candidates = leastSpoken;
        }
      }
      
      // 3막 (23~30): 주요 화자 집중 (발언 많은 상위 3명)
      if (turnNum >= ACT3_START) {
        const topSpeakers = Object.entries(distribution)
          .filter(([id]) => activeSpeakers.includes(id))
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([id]) => id)
          .filter(id => id !== lastSpeaker);
        if (topSpeakers.length > 0) {
          candidates = topSpeakers;
        }
      }
    }
    
    // 랜덤 선택
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    sequence.push(chosen);
    distribution[chosen]++;
    
    // 🎯 V68.2: 선택된 화자의 쿼타 감소
    if (mustSpeakQuota[chosen] !== undefined && mustSpeakQuota[chosen] > 0) {
      mustSpeakQuota[chosen]--;
    }
  }
  
  // 🎯 V68.2: 합류 검증 - 모든 합류자가 최소 3회 발언했는지 확인 (결정론적 보장)
  const entranceSpeakers = entranceLog.map(e => e.split(':')[1]);
  const underSpoken = entranceSpeakers.filter(id => distribution[id] < MIN_ENTRANT_TURNS);
  if (underSpoken.length > 0) {
    // 결정론적 스케줄링으로 이 상황은 발생하면 안 됨 - 심각한 오류
    console.error(`[SPEAKER_SEQ] TRACE=${traceId} CRITICAL entrance speakers with <${MIN_ENTRANT_TURNS} turns: [${underSpoken.map(id => `${id}:${distribution[id]}`).join(',')}]`);
  }
  
  // 🎯 V68.2: entrances 배열 구성
  const entrances = entranceLog.map(e => {
    const [turnPart, speakerId] = e.split(':');
    return { turn: parseInt(turnPart.replace('Turn', '')), speakerId };
  });
  
  console.log(`[SPEAKER_SEQ] TRACE=${traceId} V68.2 generated totalTurns=${totalTurns} starters=[${starterSpeakers.join(',')}] entrances=[${entranceLog.join(',')}] activeFinal=${activeSpeakers.length} distribution=${JSON.stringify(distribution)}`);
  
  return { sequence, distribution, starterSpeakers, entrances };
}

/**
 * 🎯 V67.0: 프롬프트용 화자 순서 문자열 생성
 */
export function formatSpeakerSequenceForPrompt(sequence: string[]): string {
  return sequence.map((id, i) => `Turn ${i + 1}: ${id}`).join('\n');
}

/**
 * 🎯 CP1: 관련성 검사 (질문과 catalog 매칭)
 */
export function checkRelevance(
  question: string,
  catalog: FullCatalogItem[],
  threshold: number = 10
): { isRelevant: boolean; relevantCount: number; irrelevantItems: FullCatalogItem[] } {
  // 질문에서 핵심 키워드 추출
  const questionKeywords = extractKeywords(question);
  
  let relevantCount = 0;
  const irrelevantItems: FullCatalogItem[] = [];
  
  for (const item of catalog.slice(0, 15)) {
    const itemText = `${item.title} ${item.snippet}`.toLowerCase();
    const matchCount = questionKeywords.filter(kw => itemText.includes(kw.toLowerCase())).length;
    
    if (matchCount >= 1) {
      relevantCount++;
    } else {
      irrelevantItems.push(item);
    }
  }
  
  return {
    isRelevant: relevantCount >= threshold,
    relevantCount,
    irrelevantItems
  };
}

function extractKeywords(text: string): string[] {
  // 한국어: 2글자 이상 명사/키워드
  const koreanWords = text.match(/[가-힣]{2,}/g) || [];
  // 영어: 4글자 이상 단어
  const englishWords = text.match(/[a-zA-Z]{4,}/g) || [];
  // 숫자 포함 패턴 (연도, 버전 등)
  const numericPatterns = text.match(/\d{4}|\d+%|\$[\d,]+/g) || [];
  
  // 불용어 제거
  const stopWords = ['무엇', '어떤', '왜', '어떻게', '언제', '누가', '이것', '저것', '그것',
    'what', 'which', 'why', 'how', 'when', 'who', 'this', 'that', 'these', 'those'];
  
  const keywords = [...koreanWords, ...englishWords, ...numericPatterns]
    .filter(w => !stopWords.includes(w.toLowerCase()) && w.length > 1);
  
  return [...new Set(keywords)];
}

// ========== V64.0 DOSSIER SYSTEM ==========
/**
 * 🎯 V64.0: Dossier ID 생성
 * Hook과 Watch 세션 내내 동일한 ID 유지
 * hash(userQuestion + topSearchSnippets)
 */
export function generateDossierId(
  userQuestion: string,
  fullCatalog: FullCatalogItem[]
): string {
  const topSnippets = fullCatalog.slice(0, 5).map(c => c.snippet.slice(0, 100)).join('|');
  const input = `${userQuestion.toLowerCase().trim()}|${topSnippets}`;
  return crypto.createHash('sha256').update(input).digest('hex').substring(0, 16);
}

/**
 * 🎯 V64.0: Dossier ID 로깅 (Hook/Watch 매칭 증명)
 */
export function logDossierId(
  phase: 'HOOK' | 'WATCH',
  dossierId: string,
  groupChatId: number,
  traceId: string
): void {
  console.log(`[WATCH_DOSSIER_ID_${phase}] dossierId=${dossierId} groupChatId=${groupChatId} trace=${traceId}`);
}

// ========== V64.1 FULL DOSSIER SYSTEM (Strong-Claim Guard) ==========
/**
 * 🎯 V64.1: Complete Dossier for fact-grounded generation
 * - facts: 검색 결과에서만 추출
 * - unknowns: 확인 안 됨/자료 부족
 * - timeline: 시간순 이벤트
 * - allowedEntities: 허용된 고유명사
 * - stakeholders: 역할별 인물/그룹
 * - claims: 각 측의 주장
 */
export interface DossierFact {
  id: string;        // "F1", "F2", ...
  text: string;      // 짧은 문장
  time: string | null; // "YYYY-MM-DD" or null
  source: string;    // domain or outlet
  catalogId: number; // FullCatalog id 참조
}

export interface DossierUnknown {
  id: string;        // "U1", "U2", ...
  text: string;      // 확인 안 됨/자료 부족
  reason: string;    // "no evidence in searchResults"
}

export interface DossierTimelineEvent {
  t: string;         // 시간 (날짜/기간)
  event: string;     // 이벤트 설명
  factIds: string[]; // 관련 factIds
}

export interface DossierStakeholder {
  id: string;        // "S1", "S2", ...
  name: string;      // 실명 or 역할명
  role: 'A' | 'B' | 'C' | 'D' | 'E' | 'F'; // 당사자/비판/팩트체커/전문가/여론/사회자
  stanceDefault: 'DENY' | 'SUSPECT' | 'NEUTRAL' | 'ANALYZE' | 'PUBLIC' | 'HOST';
}

export interface DossierClaim {
  text: string;
  factIds: string[];
  unknownIds: string[];
}

export interface Dossier {
  dossierId: string;
  language: 'ko' | 'en' | 'ja';
  question: string;
  facts: DossierFact[];
  unknowns: DossierUnknown[];
  timeline: DossierTimelineEvent[];
  allowedEntities: {
    people: string[];
    orgs: string[];
    places: string[];
    artifacts: string[];
  };
  stakeholders: DossierStakeholder[];
  claims: {
    sideA: DossierClaim[];
    sideB: DossierClaim[];
  };
  createdAt: string;
}

/**
 * 🎯 V64.1: Dossier 생성 함수
 * searchResults에서만 facts 추출, 소설 금지
 */
export function generateDossier(
  userQuestion: string,
  fullCatalog: FullCatalogItem[],
  language: 'ko' | 'en' | 'ja',
  traceId: string
): Dossier {
  const dossierId = generateDossierId(userQuestion, fullCatalog);
  
  // Facts: 검색 결과에서만 추출 (최대 15개)
  const facts: DossierFact[] = fullCatalog.slice(0, 15).map((item, idx) => {
    // 날짜 추출 시도
    const dateMatch = item.snippet.match(/\d{4}[-./]\d{1,2}[-./]\d{1,2}/) ||
                      item.snippet.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}/i) ||
                      item.snippet.match(/\d{1,2}월\s*\d{1,2}일/);
    
    return {
      id: `F${idx + 1}`,
      text: `${item.title}: ${item.snippet.slice(0, 150)}`,
      time: dateMatch ? dateMatch[0] : null,
      source: item.displayLink || item.source || 'unknown',
      catalogId: item.id
    };
  });
  
  // Unknowns: 검색에서 확인 안 된 중요 질문들
  const unknowns: DossierUnknown[] = [];
  const questionWords = ['왜', '어떻게', '언제', '누가', '얼마나', 'why', 'how', 'when', 'who', 'how much'];
  if (questionWords.some(w => userQuestion.toLowerCase().includes(w))) {
    unknowns.push({
      id: 'U1',
      text: `"${userQuestion.slice(0, 50)}"에 대한 공식 확인 불가`,
      reason: 'no official confirmation in searchResults'
    });
  }
  
  // Timeline: 날짜가 있는 facts에서 추출
  const timeline: DossierTimelineEvent[] = facts
    .filter(f => f.time)
    .map(f => ({
      t: f.time!,
      event: f.text.slice(0, 80),
      factIds: [f.id]
    }))
    .slice(0, 5);
  
  // AllowedEntities: 팩트에서 추출한 고유명사
  const allText = fullCatalog.slice(0, 15).map(c => `${c.title} ${c.snippet}`).join(' ');
  const quotedMatches = allText.match(/"[^"]+"/g) || [];
  const capitalizedMatches = allText.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b/g) || [];
  const koreanProperNouns = allText.match(/[가-힣]{2,}(그룹|증권|은행|대학|기업|회사|협회|정부|대통령|총리|장관)/g) || [];
  const koreanNames = allText.match(/[가-힣]{2,4}(씨|님|대표|의원|사장|교수)/g) || [];
  
  const allowedEntities = {
    people: [...new Set([
      ...koreanNames.map(s => s.replace(/(씨|님|대표|의원|사장|교수)$/, '')),
      ...capitalizedMatches.filter(s => s.length > 2 && s.length < 30)
    ])].slice(0, 20),
    orgs: [...new Set([
      ...koreanProperNouns,
      ...capitalizedMatches.filter(s => s.includes('Corp') || s.includes('Inc') || s.includes('Ltd'))
    ])].slice(0, 20),
    places: [...new Set(
      allText.match(/[가-힣]{2,}(시|도|구|동|국)/g) || []
    )].slice(0, 10),
    artifacts: [...new Set(
      quotedMatches.map(s => s.replace(/"/g, ''))
    )].slice(0, 10)
  };
  
  // Stakeholders: 최소 5명 역할 기반 캐스팅
  const stakeholders: DossierStakeholder[] = [
    { id: 'S1', name: language === 'ko' ? '당사자 대변인' : 'Party Spokesperson', role: 'A', stanceDefault: 'DENY' },
    { id: 'S2', name: language === 'ko' ? '비판적 분석가' : 'Critical Analyst', role: 'B', stanceDefault: 'SUSPECT' },
    { id: 'S3', name: language === 'ko' ? '팩트체커' : 'Fact-Checker', role: 'C', stanceDefault: 'ANALYZE' },
    { id: 'S4', name: language === 'ko' ? '업계 전문가' : 'Industry Expert', role: 'D', stanceDefault: 'NEUTRAL' },
    { id: 'S5', name: language === 'ko' ? '여론 대표' : 'Public Voice', role: 'E', stanceDefault: 'PUBLIC' },
    { id: 'S6', name: language === 'ko' ? '진행자' : 'Moderator', role: 'F', stanceDefault: 'HOST' }
  ];
  
  // Claims: 양측 주장 추출 (간단 휴리스틱)
  const claims = {
    sideA: facts.slice(0, 3).map(f => ({
      text: f.text.slice(0, 100),
      factIds: [f.id],
      unknownIds: [] as string[]
    })),
    sideB: facts.slice(3, 6).map(f => ({
      text: f.text.slice(0, 100),
      factIds: [f.id],
      unknownIds: [] as string[]
    }))
  };
  
  const dossier: Dossier = {
    dossierId,
    language,
    question: userQuestion,
    facts,
    unknowns,
    timeline,
    allowedEntities,
    stakeholders,
    claims,
    createdAt: new Date().toISOString()
  };
  
  // 필수 로그
  console.log(`[WATCH_DOSSIER] facts=${facts.length} unknowns=${unknowns.length} entitiesP=${allowedEntities.people.length} entitiesO=${allowedEntities.orgs.length} stakeholders=${stakeholders.length} trace=${traceId}`);
  
  return dossier;
}

// ========== V66.1 INTERVENTION ENGINE ==========
/**
 * 🎯 V66.1: Intervention Engine - 실시간 개입형 무결성 엔진
 * 검증 실패 시 재생성 대신 FactChecker/Host 강제 소환
 */
export interface InterventionTurn {
  type: 'fact_correction' | 'unknown_mark' | 'speaker_summon' | 'evidence_inject' | 'depth_escalation';
  speakerId: string;
  speakerLabel: string;
  text: string;
  linkedReceiptIds: number[];
  reason: string;
  artifactTag?: string;  // [TIMELINE_UPDATE], [STAKE_MAP], [RISK_ALERT] 등
}

export interface ValidationResultV66 {
  isValid: boolean;
  turns: number;
  speakers: number;
  missingRefTurns: number;
  newEntityViolations: number;
  bannedPatternHits: number;
  invalidCatalogIds: number;
  fictionDetectedTurns: number[];  // 허구 감지된 턴 인덱스
  needsIntervention: boolean;
  interventions: InterventionTurn[];
  details: string[];
}

// 🎯 V66.1/V67.0: 복구 템플릿 (한국어/영어) - Evidence Injection 강화
const RECOVERY_TEMPLATES = {
  ko: {
    factMissing: (factRef: string) => `잠시만요, 방금 이야기에 중요한 근거가 빠졌네요. ${factRef}에 따르면...`,
    fictionDetected: (unknownId: string) => `그 부분은 아직 확인되지 않은 내용입니다. ${unknownId} 상태로 두고 다음으로 넘어가죠.`,
    speakerSummon: (speakerName: string) => `${speakerName}님, 이 부분에 대해 어떻게 생각하세요?`,
    // 🎯 V67.0: 강제 주제 전환 템플릿 (팩트 앵커)
    evidenceInject: (factRef: string, source: string) => `잠깐! 이건 꼭 짚고 넘어가야 해요. ${source} 보도에 따르면, "${factRef}" 이 부분이 핵심인데, 다들 이걸 빠뜨리고 계시네요. 여기서부터 다시 논의해봐요.`,
    depthEscalation: () => `법적/PR 리스크 관점에서 정리하자면...`,
  },
  en: {
    factMissing: (factRef: string) => `Hold on, we missed an important reference. According to ${factRef}...`,
    fictionDetected: (unknownId: string) => `That part remains unconfirmed. Let's mark it as ${unknownId} and move on.`,
    speakerSummon: (speakerName: string) => `${speakerName}, what's your take on this?`,
    // 🎯 V67.0: Forced topic shift template (Fact Anchor)
    evidenceInject: (factRef: string, source: string) => `Wait! Let's not skip this. According to ${source}: "${factRef}" - This is crucial and everyone's been missing it. Let's restart the discussion from here.`,
    depthEscalation: () => `From a legal/PR risk perspective...`,
  }
};

/**
 * 🎯 V66.1: 개입 턴 생성
 * 팩트 누락/허구 탐지 시 FactChecker(C) 또는 Host(F) 강제 소환
 * speakerList의 실제 ID를 사용하여 일관성 유지
 */
export function generateInterventionTurn(
  type: InterventionTurn['type'],
  dossier: Dossier,
  context: { turnIndex: number; problemText?: string; unusedFact?: DossierFact; speakerList?: { id: string; label: string }[] },
  traceId: string
): InterventionTurn {
  const lang = dossier.language === 'ko' ? 'ko' : 'en';
  const templates = RECOVERY_TEMPLATES[lang];
  
  // 화자 선택: C(팩트체커) 또는 F(사회자)
  const factChecker = dossier.stakeholders.find(s => s.role === 'C') || dossier.stakeholders[2];
  const host = dossier.stakeholders.find(s => s.role === 'F') || dossier.stakeholders[5];
  
  let stakeholder = type === 'fact_correction' || type === 'evidence_inject' ? factChecker : host;
  let text = '';
  let linkedReceiptIds: number[] = [];
  let artifactTag: string | undefined;
  
  switch (type) {
    case 'fact_correction':
      const randomFact = dossier.facts[Math.floor(Math.random() * Math.min(5, dossier.facts.length))];
      text = templates.factMissing(`[${randomFact.catalogId}]`);
      linkedReceiptIds = [randomFact.catalogId];
      break;
      
    case 'unknown_mark':
      const unknownId = dossier.unknowns[0]?.id || 'U1';
      text = templates.fictionDetected(`[${unknownId}]`);
      break;
      
    case 'speaker_summon':
      // 사회자가 새 화자 호출
      const unusedStakeholders = dossier.stakeholders.filter(s => s.role !== 'F');
      const targetStakeholder = unusedStakeholders[Math.floor(Math.random() * unusedStakeholders.length)];
      text = templates.speakerSummon(targetStakeholder.name);
      artifactTag = '[SPEAKER_ENTRY]';
      break;
      
    case 'evidence_inject':
      const fact = context.unusedFact || dossier.facts[Math.floor(Math.random() * dossier.facts.length)];
      text = templates.evidenceInject(fact.text.slice(0, 80), fact.source);
      linkedReceiptIds = [fact.catalogId];
      artifactTag = '[EVIDENCE_DROP]';
      stakeholder = factChecker;
      break;
      
    case 'depth_escalation':
      text = templates.depthEscalation();
      artifactTag = '[RISK_ALERT]';
      // 법무/PR 전문가(D) 사용
      stakeholder = dossier.stakeholders.find(s => s.role === 'D') || dossier.stakeholders[3];
      break;
  }
  
  // 🎯 V66.1 FIX: speakerList에서 실제 ID 찾기 (역할 기반 매칭)
  let speakerId = `speaker_${stakeholder.role.toLowerCase()}`;
  let speakerLabel = stakeholder.name;
  
  if (context.speakerList && context.speakerList.length > 0) {
    // 역할 키워드로 매칭 시도
    const roleKeywords: Record<string, string[]> = {
      'C': ['팩트', 'fact', 'check', '검증', '기자'],
      'F': ['진행', 'host', 'moderator', '사회'],
      'D': ['전문', 'expert', '법', 'legal', 'PR'],
      'A': ['대변', 'spokesperson', '당사'],
      'B': ['비판', 'critic', 'analyst'],
      'E': ['여론', 'public', '대표']
    };
    
    const keywords = roleKeywords[stakeholder.role] || [];
    const matchedSpeaker = context.speakerList.find(s => 
      keywords.some(kw => s.label.toLowerCase().includes(kw.toLowerCase()))
    );
    
    if (matchedSpeaker) {
      speakerId = matchedSpeaker.id;
      speakerLabel = matchedSpeaker.label;
    } else {
      // 매칭 실패 시 첫 번째 화자 사용 (fallback)
      speakerId = context.speakerList[0].id;
      speakerLabel = context.speakerList[0].label;
    }
  }
  
  console.log(`[WATCH_RECOVERY] type=${type} speaker=${speakerLabel} speakerId=${speakerId} turnIndex=${context.turnIndex} trace=${traceId}`);
  
  return {
    type,
    speakerId,
    speakerLabel,
    text,
    linkedReceiptIds,
    reason: `V66.1 intervention at turn ${context.turnIndex}`,
    artifactTag
  };
}

/**
 * 🎯 V66.1: 5대 심화 규칙 적용
 * - Speaker Growth: 12턴 내 5인 부족 시 사회자 개입
 * - Evidence Injection: 4턴 주기 팩트 미주입 시 기자 개입
 * - Artifact Tagging: 비트 종료 시 태그 생성
 * - Depth Escalation: 후반부 법무/PR 비중 증가
 * - Length Floor: 근거 문장 추가
 */
export function applyRefinedRules(
  turns: WatchModeTurn[],
  dossier: Dossier,
  speakerList: { id: string; label: string }[],
  traceId: string
): { turns: WatchModeTurn[]; interventions: InterventionTurn[] } {
  const interventions: InterventionTurn[] = [];
  const result = [...turns];
  
  // Track used facts for Evidence Injection
  const usedFactIds = new Set<number>();
  turns.forEach(t => t.linkedReceiptIds.forEach(id => usedFactIds.add(id)));
  
  // Rule 1: Speaker Growth (12턴 내 5인)
  const first12Speakers = new Set(result.slice(0, Math.min(12, result.length)).map(t => t.speakerId));
  if (first12Speakers.size < 5 && speakerList.length >= 5) {
    const intervention = generateInterventionTurn('speaker_summon', dossier, { turnIndex: 8, speakerList }, traceId);
    interventions.push(intervention);
  }
  
  // 🎯 V67.0: Evidence Injection 강화 (4턴 주기 + 무작위 팩트 앵커)
  // 기자가 미사용 Dossier.facts 중 하나를 무작위로 골라 강제 주제 전환
  for (let i = 4; i < result.length; i += 4) {
    const chunk = result.slice(i - 4, i);
    const hasEvidence = chunk.some(t => t.linkedReceiptIds.length > 0);
    
    // 조건: 4턴간 근거 없거나, 루핑 방지를 위해 항상 새 팩트 주입 권장
    const unusedFacts = dossier.facts.filter(f => !usedFactIds.has(f.catalogId));
    
    if (!hasEvidence && unusedFacts.length > 0) {
      // 🎯 V67.0: 무작위 팩트 선택 (첫 번째 것만 쓰지 않음)
      const randomIndex = Math.floor(Math.random() * unusedFacts.length);
      const selectedFact = unusedFacts[randomIndex];
      
      const intervention = generateInterventionTurn('evidence_inject', dossier, 
        { turnIndex: i, unusedFact: selectedFact, speakerList }, traceId);
      interventions.push(intervention);
      usedFactIds.add(selectedFact.catalogId);
      
      console.log(`[WATCH_FACT_ANCHOR] turn=${i} injected catalogId=${selectedFact.catalogId} remainingUnused=${unusedFacts.length - 1} trace=${traceId}`);
    } else if (unusedFacts.length > 0 && i >= 12) {
      // 🎯 V67.0: 12턴 이후에도 미사용 팩트가 많으면 강제 주입 (루핑 방지)
      const unusedRatio = unusedFacts.length / dossier.facts.length;
      if (unusedRatio > 0.5) {  // 50% 이상 미사용이면 강제 주입
        const randomIndex = Math.floor(Math.random() * unusedFacts.length);
        const selectedFact = unusedFacts[randomIndex];
        
        const intervention = generateInterventionTurn('evidence_inject', dossier, 
          { turnIndex: i, unusedFact: selectedFact, speakerList }, traceId);
        interventions.push(intervention);
        usedFactIds.add(selectedFact.catalogId);
        
        console.log(`[WATCH_FACT_ANCHOR_FORCE] turn=${i} unusedRatio=${(unusedRatio * 100).toFixed(0)}% catalogId=${selectedFact.catalogId} trace=${traceId}`);
      }
    }
  }
  
  // Rule 3: Artifact Tagging (비트 종료 시) - 🎯 V68.3: 태그를 텍스트가 아닌 메타데이터로만 저장
  // 태그는 artifactTag 필드로 저장하고, UI에서 별도 처리 (텍스트에 직접 삽입하지 않음)
  for (let i = 0; i < result.length; i++) {
    const turn = result[i];
    // 비트 타입별 artifactTag 설정 (텍스트에 추가하지 않음)
    if (turn.beatType === 'internal-split') {
      (result[i] as any).artifactTag = 'STAKE_MAP';
    } else if (turn.beatType === 'flip') {
      (result[i] as any).artifactTag = 'TIMELINE_UPDATE';
    } else if (turn.beatType === 'cliffhanger') {
      (result[i] as any).artifactTag = 'CLIFFHANGER';
    }
  }
  
  // Rule 4: Depth Escalation (25턴 이후 법무/PR 비중 증가)
  if (result.length > 25) {
    const legalExpert = dossier.stakeholders.find(s => s.role === 'D');
    if (legalExpert) {
      let legalCount = result.slice(25).filter(t => 
        t.speakerId.includes('_d') || t.speakerLabel.includes(legalExpert.name)
      ).length;
      
      if (legalCount < 2) {
        const intervention = generateInterventionTurn('depth_escalation', dossier, { turnIndex: 26, speakerList }, traceId);
        interventions.push(intervention);
      }
    }
  }
  
  // Rule 5: Length Floor (짧은 답변에 근거 추가) - 🎯 V68.3: linkedReceiptIds만 설정, 텍스트에 직접 추가 안함
  for (let i = 0; i < result.length; i++) {
    const turn = result[i];
    if (turn.text.length < 30 && turn.linkedReceiptIds.length === 0) {
      // 짧고 근거 없는 답변에 linkedReceiptIds만 추가 (텍스트에 직접 삽입하지 않음)
      const randomFact = dossier.facts[i % dossier.facts.length];
      if (randomFact) {
        result[i] = { 
          ...turn, 
          linkedReceiptIds: [randomFact.catalogId]
        };
      }
    }
  }
  
  console.log(`[WATCH_REFINED_RULES] interventions=${interventions.length} artifactTags=${result.filter(t => t.text.includes('[')).length} trace=${traceId}`);
  
  return { turns: result, interventions };
}

// ========== V64.1 STRONG-CLAIM VALIDATOR (V66.1 Enhanced) ==========
/**
 * 🎯 V64.1/V66.1: Strong-Claim + No-Fiction Validator with Intervention support
 * 소설/환각 검출 및 개입 턴 생성
 */
export interface ValidationResult {
  isValid: boolean;
  turns: number;
  speakers: number;
  missingRefTurns: number;       // factIds/unknownIds 없는 턴 수
  newEntityViolations: number;   // allowedEntities 밖 고유명사 수
  bannedPatternHits: number;     // 금지 패턴 매칭 수
  fictionTurnIndices?: number[]; // V66.1: 허구 감지된 턴 인덱스
  details: string[];
}

// 금지 패턴 (소설/환각 표지)
const BANNED_PATTERNS_KO = [
  /스파이/gi,
  /비밀인데/gi,
  /사실은.*였다/gi,
  /단짝이었/gi,
  /어릴\s*적/gi,
  /농담.*아냐/gi,
  /내가\s*봤다/gi,
  /확실하다/gi,
  /미스\s*유니버스/gi,
  /몰래/gi,
  /숨겨진\s*과거/gi,
  /비밀\s*연인/gi,
  /사실\s*인정했다/gi,
];

const BANNED_PATTERNS_EN = [
  /secret\s+spy/gi,
  /actually\s+was/gi,
  /childhood\s+friend/gi,
  /I\s+saw\s+it/gi,
  /confirmed\s+true/gi,
  /hidden\s+past/gi,
  /secret\s+lover/gi,
];

/**
 * 턴 배열 검증 (V66.1: Dossier 기반 검증 + 개입 지원)
 */
export function validateWatchTurns(
  turns: WatchModeTurn[],
  dossier: Dossier,
  traceId: string
): ValidationResult {
  const details: string[] = [];
  let missingRefTurns = 0;
  let newEntityViolations = 0;
  let bannedPatternHits = 0;
  let invalidCatalogIdRefs = 0;
  const fictionTurnIndices: number[] = [];  // 🎯 V66.1: 허구 감지 턴
  
  const bannedPatterns = dossier.language === 'ko' ? BANNED_PATTERNS_KO : BANNED_PATTERNS_EN;
  
  // 모든 허용된 엔티티 수집
  const allAllowedEntities = new Set([
    ...dossier.allowedEntities.people,
    ...dossier.allowedEntities.orgs,
    ...dossier.allowedEntities.places,
    ...dossier.allowedEntities.artifacts,
    ...dossier.stakeholders.map(s => s.name)
  ].map(e => e.toLowerCase()));
  
  // 🎯 V64.1: Dossier에서 유효한 catalogId 수집
  const validCatalogIds = new Set(dossier.facts.map(f => f.catalogId));
  
  for (let i = 0; i < turns.length; i++) {
    const turn = turns[i];
    let isFictionTurn = false;
    
    // Check 1: linkedReceiptIds가 dossier.facts.catalogId에 있는지 확인
    const hasRefs = (turn.linkedReceiptIds && turn.linkedReceiptIds.length > 0);
    if (!hasRefs) {
      missingRefTurns++;
      if (missingRefTurns <= 3) {
        details.push(`Turn ${i+1}: no linkedReceiptIds`);
      }
    } else {
      // Check 1b: linkedReceiptIds가 유효한 catalogId인지 확인
      for (const refId of turn.linkedReceiptIds) {
        if (!validCatalogIds.has(refId)) {
          invalidCatalogIdRefs++;
          if (invalidCatalogIdRefs <= 3) {
            details.push(`Turn ${i+1}: invalid catalogId ${refId} (not in dossier)`);
          }
        }
      }
    }
    
    // Check 2: 금지 패턴
    for (const pattern of bannedPatterns) {
      if (pattern.test(turn.text)) {
        bannedPatternHits++;
        isFictionTurn = true;
        details.push(`Turn ${i+1}: banned pattern "${pattern.source}"`);
        break;
      }
    }
    
    // Check 3: allowedEntities 밖 고유명사 (간단 체크)
    const potentialEntities = turn.text.match(/[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+/g) || [];
    const koreanEntities = turn.text.match(/[가-힣]{2,}(그룹|증권|은행|대학|기업|회사)/g) || [];
    
    for (const entity of [...potentialEntities, ...koreanEntities]) {
      if (!allAllowedEntities.has(entity.toLowerCase()) && entity.length > 3) {
        const commonWords = ['The', 'This', 'That', 'What', 'When', 'Where', 'How', 'Why'];
        if (!commonWords.includes(entity)) {
          newEntityViolations++;
          isFictionTurn = true;
          if (newEntityViolations <= 3) {
            details.push(`Turn ${i+1}: new entity "${entity}"`);
          }
        }
      }
    }
    
    // 🎯 V66.1: 허구 턴 인덱스 기록
    if (isFictionTurn) {
      fictionTurnIndices.push(i);
    }
  }
  
  // 유니크 화자 수
  const uniqueSpeakers = new Set(turns.map(t => t.speakerId)).size;
  
  // 🎯 V66.1: 판정 (개입으로 복구 가능하므로 더 관대함)
  // 🎯 V68.1: 최소 화자 수 2명으로 완화 (기존 4명)
  const isValid = 
    turns.length >= 28 &&             // 최소 28턴 (여유)
    uniqueSpeakers >= 2 &&            // 최소 2명 화자 (V68.1: 기존 4명)
    missingRefTurns <= 8 &&           // 참조 없는 턴 8개 이하 (개입으로 보완)
    invalidCatalogIdRefs <= 3 &&      // 잘못된 catalogId 3개 이하
    newEntityViolations <= 5 &&       // 새 엔티티 5개 이하 (개입으로 보완)
    bannedPatternHits <= 2;           // 금지 패턴 2개 이하 (개입으로 보완)
  
  const result: ValidationResult = {
    isValid,
    turns: turns.length,
    speakers: uniqueSpeakers,
    missingRefTurns,
    newEntityViolations,
    bannedPatternHits,
    fictionTurnIndices,  // 🎯 V66.1
    details
  };
  
  // 필수 로그
  console.log(`[WATCH_VALIDATE] turns=${turns.length} speakers=${uniqueSpeakers} missingRefTurns=${missingRefTurns} invalidCatalogIds=${invalidCatalogIdRefs} newEntityViolations=${newEntityViolations} bannedPatternHits=${bannedPatternHits} isValid=${isValid} trace=${traceId}`);
  
  return result;
}

// ========== V64.0 SPEAKER ROTATION ENFORCEMENT ==========
/**
 * 🎯 V64.0 + CP2: 화자 교체 강제
 * - 같은 화자 2턴 연속 금지 (maxConsecutiveSameSpeaker <= 2 보장)
 * - 2명이 3턴 이상 연속 금지
 * - 5번째 화자가 12턴 이내에 등장
 */
export function enforceSpeakerRotation(
  turns: WatchModeTurn[],
  speakerList: { id: string; label: string }[],
  traceId: string
): WatchModeTurn[] {
  // 🎯 V68.1: 최소 화자 수 2명으로 완화 (기존 4명)
  if (turns.length === 0 || speakerList.length < 2) return turns;
  
  const result = [...turns];
  let rotationFixes = 0;
  let consecutiveFixes = 0;
  let fifthSpeakerFix = false;
  
  // 🎯 CP2 Rule 0: 같은 화자 2턴 연속 금지 (maxConsecutiveSameSpeaker <= 2)
  for (let i = 1; i < result.length; i++) {
    if (result[i].speakerId === result[i - 1].speakerId) {
      // 같은 화자가 연속 - 다른 화자로 교체
      const usedId = result[i].speakerId;
      const unusedSpeakers = speakerList.filter(s => s.id !== usedId);
      if (unusedSpeakers.length > 0) {
        const newSpeaker = unusedSpeakers[Math.floor(Math.random() * unusedSpeakers.length)];
        result[i] = { ...result[i], speakerId: newSpeaker.id, speakerLabel: newSpeaker.label };
        consecutiveFixes++;
      }
    }
  }
  
  // Rule 1: No 2 speakers dominating for 3+ consecutive turns
  for (let i = 2; i < result.length; i++) {
    const last3Speakers = [result[i-2].speakerId, result[i-1].speakerId, result[i].speakerId];
    const uniqueIn3 = new Set(last3Speakers);
    
    // If only 2 or fewer unique speakers in last 3 turns, force rotation
    if (uniqueIn3.size <= 2) {
      const usedIds = new Set(last3Speakers);
      const unusedSpeakers = speakerList.filter(s => !usedIds.has(s.id));
      if (unusedSpeakers.length > 0) {
        const newSpeaker = unusedSpeakers[Math.floor(Math.random() * unusedSpeakers.length)];
        result[i] = { ...result[i], speakerId: newSpeaker.id, speakerLabel: newSpeaker.label };
        rotationFixes++;
      }
    }
  }
  
  // Rule 2: 5th unique speaker must appear within first 12 turns
  if (speakerList.length >= 5) {
    const first12Speakers = result.slice(0, Math.min(12, result.length)).map(t => t.speakerId);
    const uniqueFirst12 = new Set(first12Speakers);
    
    if (uniqueFirst12.size < 5) {
      // Find missing speakers
      const missingSpeakers = speakerList.filter(s => !uniqueFirst12.has(s.id));
      // Insert them into turns 8-12
      for (let i = 0; i < Math.min(5 - uniqueFirst12.size, missingSpeakers.length); i++) {
        const insertIdx = 8 + i;
        if (insertIdx < result.length) {
          result[insertIdx] = { 
            ...result[insertIdx], 
            speakerId: missingSpeakers[i].id, 
            speakerLabel: missingSpeakers[i].label 
          };
          fifthSpeakerFix = true;
        }
      }
    }
  }
  
  // 🎯 CP2: Final consecutive check (2차 검증)
  for (let i = 1; i < result.length; i++) {
    if (result[i].speakerId === result[i - 1].speakerId) {
      const usedId = result[i].speakerId;
      const unusedSpeakers = speakerList.filter(s => s.id !== usedId);
      if (unusedSpeakers.length > 0) {
        const newSpeaker = unusedSpeakers[Math.floor(Math.random() * unusedSpeakers.length)];
        result[i] = { ...result[i], speakerId: newSpeaker.id, speakerLabel: newSpeaker.label };
        consecutiveFixes++;
      }
    }
  }
  
  // Validate final result
  const first12Unique = new Set(result.slice(0, Math.min(12, result.length)).map(t => t.speakerId)).size;
  console.log(`[SPEAKER_ROTATION] TRACE=${traceId} consecutiveFixes=${consecutiveFixes} rotationFixes=${rotationFixes} fifthSpeakerFix=${fifthSpeakerFix} first12UniqueCount=${first12Unique}`);
  
  return result;
}

// ========== V64.0 TYPING META GENERATOR ==========
/**
 * 🎯 V64.0: Pulse 모드 typingMeta 생성
 * UI에서 박자감 있는 타이핑 연출 적용
 */
export interface TypingMetaV64 {
  mode: 'pulse' | 'steady' | 'burst';
  minOnMs: number;   // 600~1400ms
  maxOnMs: number;
  minOffMs: number;  // 300~900ms
  maxOffMs: number;
  falseStartProb: number;    // 0.12
  overlapTypingProb: number; // 0.18
}

export function generateTypingMetaV64(
  text: string,
  turnIndex: number,
  totalTurns: number
): TypingMetaV64 {
  const textLength = text.length;
  
  // Phase-based timing (Tempo Waves)
  // Phase 1 (turn 1-10): quick bursts
  // Phase 2 (turn 11-22): longer pauses
  // Phase 3 (turn 23-30): jitter + overlap peaks
  const phase = turnIndex <= 10 ? 1 : turnIndex <= 22 ? 2 : 3;
  
  let mode: 'pulse' | 'steady' | 'burst';
  let minOnMs: number, maxOnMs: number, minOffMs: number, maxOffMs: number;
  let falseStartProb: number, overlapTypingProb: number;
  
  if (phase === 1) {
    // Quick bursts, short messages
    mode = textLength < 30 ? 'burst' : 'pulse';
    minOnMs = 400;
    maxOnMs = 1000;
    minOffMs = 200;
    maxOffMs = 600;
    falseStartProb = 0.08;
    overlapTypingProb = 0.15;
  } else if (phase === 2) {
    // Longer pauses, deeper discussion
    mode = 'steady';
    minOnMs = 600;
    maxOnMs = 1400;
    minOffMs = 400;
    maxOffMs = 1000;
    falseStartProb = 0.12;
    overlapTypingProb = 0.10;
  } else {
    // Cliffhanger phase - jitter + overlap peaks
    mode = 'pulse';
    minOnMs = 500;
    maxOnMs = 1200;
    minOffMs = 300;
    maxOffMs = 900;
    falseStartProb = 0.15;
    overlapTypingProb = 0.22;
  }
  
  // Adjust for message length
  if (textLength > 80) {
    minOnMs = Math.min(minOnMs + 200, 1600);
    maxOnMs = Math.min(maxOnMs + 400, 2000);
  }
  
  return {
    mode,
    minOnMs,
    maxOnMs,
    minOffMs,
    maxOffMs,
    falseStartProb,
    overlapTypingProb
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

// ========== V60.5 BLOCK 1: OBJECTIVE SUMMARY (논쟁 배경 설명) ==========
/**
 * 🎯 Block 1: 논쟁 배경 설명 생성
 * LLM 호출 없이 FullCatalog 기반으로 배경 설명 생성
 */
function generateObjectiveSummary(
  fullCatalog: FullCatalogItem[],
  question: string,
  language: 'ko' | 'en' | 'ja'
): string {
  if (fullCatalog.length === 0) {
    const noData: Record<string, string> = {
      ko: '이 주제에 대한 검색 결과가 제한적입니다.',
      en: 'Search results for this topic are limited.',
      ja: 'このトピックの検索結果は限られています。'
    };
    return noData[language] || noData['en'];
  }
  
  // 상위 3개 검색 결과에서 핵심 정보 추출
  const topItems = fullCatalog.slice(0, 3);
  const sources = topItems.map(item => item.source || item.displayLink || '').filter(Boolean);
  const uniqueSources = [...new Set(sources)].slice(0, 3);
  
  // 언어별 배경 설명 템플릿
  const templates: Record<string, (q: string, sources: string[], snippet: string) => string> = {
    ko: (q, src, snip) => 
      `"${q}"에 대해 ${src.join(', ')} 등에서 관련 보도가 있습니다. ${snip} 이 논쟁에서 다양한 시각의 전문가들이 의견을 나눕니다.`,
    en: (q, src, snip) => 
      `Regarding "${q}", relevant reports are available from ${src.join(', ')}. ${snip} In this debate, experts with diverse perspectives share their views.`,
    ja: (q, src, snip) => 
      `「${q}」について、${src.join('、')}などで関連報道があります。${snip} この議論では、多様な視点を持つ専門家が意見を交わします。`
  };
  
  // 첫 번째 검색 결과의 스니펫에서 핵심 문장 추출
  const firstSnippet = topItems[0]?.snippet || '';
  const cleanSnippet = firstSnippet.slice(0, 100).replace(/\.{3,}$/, '');
  
  const template = templates[language] || templates['en'];
  return template(question.slice(0, 50), uniqueSources, cleanSnippet);
}

// ========== V60.5 FACTPACK SYSTEM ==========
/**
 * 🎯 FactPack: 팩트-연출 분리 규칙
 * LLM은 FactPack.facts에 없는 새 사실/날짜/숫자/범죄/단정을 만들면 안 됨
 */
export interface FactPackFact {
  id: string;        // "F1", "F2", ...
  text: string;      // 팩트 내용
  source: string;    // 출처
  catalogId: number; // FullCatalog id 참조
}

export interface FactPack {
  topic: string;
  language: 'ko' | 'en' | 'ja';
  facts: FactPackFact[];
  allowedEntities: string[];  // 팩트에서 추출한 고유명사 목록
}

/**
 * FullCatalog에서 FactPack 생성
 */
export function buildFactPack(
  fullCatalog: FullCatalogItem[],
  question: string,
  language: 'ko' | 'en' | 'ja'
): FactPack {
  const facts: FactPackFact[] = fullCatalog.slice(0, 15).map((item, idx) => ({
    id: `F${idx + 1}`,
    text: `${item.title}: ${item.snippet}`,
    source: item.source || item.displayLink || '',
    catalogId: item.id
  }));
  
  // 간단한 고유명사 추출 (큰따옴표, 대문자 단어, 한글 고유명사)
  const allText = fullCatalog.map(c => `${c.title} ${c.snippet}`).join(' ');
  const quotedMatches = allText.match(/"[^"]+"/g) || [];
  const capitalizedMatches = allText.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b/g) || [];
  const koreanProperNouns = allText.match(/[가-힣]{2,}(그룹|증권|은행|대학|기업|회사|협회)/g) || [];
  
  const allowedEntities = [...new Set([
    ...quotedMatches.map(s => s.replace(/"/g, '')),
    ...capitalizedMatches,
    ...koreanProperNouns
  ])].slice(0, 50);
  
  return {
    topic: question,
    language,
    facts,
    allowedEntities
  };
}

// ========== V60.5 STANCE EXTRACTOR (Block 2) ==========
/**
 * 🎭 StanceCast: 역할/목표/말투만 뽑기 (사실 생성 금지)
 * LLM이 사실을 발명하면 안 되므로, 인물 캐스팅만 수행
 */
export type StanceRole = 'supporter' | 'skeptic' | 'moderator' | 'reporter' | 'expert' | 'memeUser' | 'bystander';
export type StancePosition = 'pro' | 'con' | 'mixed' | 'neutral';

export interface StanceCastMember {
  id: string;           // "S1", "S2", ...
  displayName: string;
  role: StanceRole;
  stance: StancePosition;
  goal: string;
  tone: string;
  forbidden: string[];  // ["invent_facts", "defamation", "explicit_content"]
}

export interface StanceCast {
  language: 'ko' | 'en' | 'ja';
  cast: StanceCastMember[];
}

/**
 * Stance Extractor - LLM 1회 호출로 인물 캐스팅만 수행
 * 핵심: 여기서 "사실"을 말하게 하면 소설 시작됨. 역할/목표/말투만 뽑음
 */
export async function extractStanceCast(
  userQuestion: string,
  factPack: FactPack
): Promise<StanceCast> {
  const traceId = `SC-${Date.now().toString(36)}`;
  console.log(`[STANCE] TRACE=${traceId} Extracting cast for: "${userQuestion.slice(0, 50)}..."`);
  
  const systemPrompt = `You are a stance-and-cast generator for a messenger-style debate.
You MUST NOT introduce any new factual claims.
You only produce roles, goals, tone, and constraints.`;

  const userPrompt = `INPUT:
{
  "userQuestion": "${userQuestion.replace(/"/g, '\\"')}",
  "factPack": {
    "topic": "${factPack.topic.replace(/"/g, '\\"')}",
    "language": "${factPack.language}",
    "allowedEntities": ${JSON.stringify(factPack.allowedEntities.slice(0, 20))}
  }
}

TASK:
Return JSON only.

OUTPUT SCHEMA:
{
  "language": "${factPack.language}",
  "cast": [
    {
      "id": "S1",
      "displayName": string,
      "role": "supporter"|"skeptic"|"moderator"|"reporter"|"expert"|"memeUser"|"bystander",
      "stance": "pro"|"con"|"mixed"|"neutral",
      "goal": string,
      "tone": string,
      "forbidden": ["invent_facts","defamation","explicit_content"]
    }
  ]
}

RULES:
- cast length must be 2~6 (minimum 2 speakers).
- Roles must be generic and reusable for any topic.
- Do NOT name real people unless they appear in allowedEntities.
- Keep it short. No extra keys. JSON only.
- All displayName, goal, tone must be in "${factPack.language}" language.
- 🚨 GENERIC NAMES FORBIDDEN: NEVER use "참여자", "참가자", "패널", "패널리스트", "Speaker", "Participant", "Guest", "화자", "발언자", "Panelist"
- 🚨 NUMBERED NAMES FORBIDDEN: NEVER use "참여자 1", "참가자 2", "패널 3", "Speaker_4" or any numbered variants
- ✅ USE SPECIFIC ROLE NAMES: "팬클럽 회원", "비평가", "업계 관계자", "미디어 분석가", "소비자 대표", "열성 팬", "안티팬", "연예 기자", "경제 전문가", "시민운동가"

🎭 V87.5 PERSONA TONE GUIDANCE:
- If a person in allowedEntities is a well-known public figure, describe their AUTHENTIC speaking style in the "tone" field (e.g., "트럼프 특유의 직설적이고 단정적인 화법", "일론 머스크 스타일의 밈과 트윗체", "손석희 앵커 스타일의 차분하고 날카로운 질문")
- If the person is NOT well-known, use a neutral professional descriptor (e.g., "논리적이고 데이터 중심", "친근하면서 설득력 있는")
- NEVER describe tone as "AI-like" or "robotic"`;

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
        { role: 'model', parts: [{ text: 'Understood. I will only generate roles, goals, and tones without any factual claims. JSON only.' }] },
        { role: 'user', parts: [{ text: userPrompt }] }
      ],
      generationConfig: {
        temperature: 0.45,  // 🎯 V67.0: Dossier 준수 우선 (창의성 < 정확성)
        topP: 0.85,
        maxOutputTokens: 2000
      }
    });
    
    const responseText = result.response.text();
    console.log(`[STANCE] TRACE=${traceId} response_length=${responseText.length}`);
    
    // V404: Gemini 사용량 로깅 (usageMetadata 없어도 추정값으로 기록)
    const usageMetadata = (result.response as any).usageMetadata;
    // 전체 프롬프트 길이: systemPrompt + acknowledgement + userPrompt
    const ackText = 'Understood. I will only generate roles, goals, and tones without any factual claims. JSON only.';
    const totalPromptLength = systemPrompt.length + ackText.length + userPrompt.length;
    logGeminiUsage({
      model: 'gemini-2.0-flash',
      promptTokens: usageMetadata?.promptTokenCount || Math.ceil(totalPromptLength / 4),
      completionTokens: usageMetadata?.candidatesTokenCount || Math.ceil(responseText.length / 4),
      feature: 'scenario-generation',
    }).catch(err => console.error('[V404] Watch stance logging failed:', err));
    
    // Parse JSON from response
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON object found in response');
    }
    
    const parsed = JSON.parse(jsonMatch[0]) as StanceCast;
    
    // 🎯 V68.1: Validate cast length (minimum 2, 기존 4)
    if (!parsed.cast || parsed.cast.length < 2) {
      console.log(`[STANCE] TRACE=${traceId} cast too short (${parsed.cast?.length || 0}), using fallback`);
      return buildFallbackStanceCast(factPack.language);
    }
    
    // Ensure forbidden array exists for all members
    parsed.cast = parsed.cast.slice(0, 6).map((member, idx) => ({
      ...member,
      id: `S${idx + 1}`,
      forbidden: member.forbidden || ['invent_facts', 'defamation', 'explicit_content']
    }));
    
    console.log(`[STANCE] TRACE=${traceId} cast_size=${parsed.cast.length} language=${parsed.language}`);
    return parsed;
    
  } catch (error) {
    console.error(`[STANCE] TRACE=${traceId} error:`, error);
    return buildFallbackStanceCast(factPack.language);
  }
}

/**
 * Fallback cast when LLM fails - fully localized per language
 */
function buildFallbackStanceCast(language: 'ko' | 'en' | 'ja'): StanceCast {
  const castByLang: Record<string, StanceCastMember[]> = {
    ko: [
      { id: 'S1', displayName: '찬성파', role: 'supporter', stance: 'pro', goal: '주장을 옹호함', tone: '열정적', forbidden: ['invent_facts', 'defamation', 'explicit_content'] },
      { id: 'S2', displayName: '회의론자', role: 'skeptic', stance: 'con', goal: '가정에 의문 제기', tone: '분석적', forbidden: ['invent_facts', 'defamation', 'explicit_content'] },
      { id: 'S3', displayName: '진행자', role: 'moderator', stance: 'neutral', goal: '논의 균형 유지', tone: '차분함', forbidden: ['invent_facts', 'defamation', 'explicit_content'] },
      { id: 'S4', displayName: '기자', role: 'reporter', stance: 'neutral', goal: '팩트 객관적 전달', tone: '전문적', forbidden: ['invent_facts', 'defamation', 'explicit_content'] }
    ],
    en: [
      { id: 'S1', displayName: 'Supporter', role: 'supporter', stance: 'pro', goal: 'Defend the main position', tone: 'passionate', forbidden: ['invent_facts', 'defamation', 'explicit_content'] },
      { id: 'S2', displayName: 'Skeptic', role: 'skeptic', stance: 'con', goal: 'Challenge assumptions', tone: 'analytical', forbidden: ['invent_facts', 'defamation', 'explicit_content'] },
      { id: 'S3', displayName: 'Moderator', role: 'moderator', stance: 'neutral', goal: 'Keep discussion balanced', tone: 'calm', forbidden: ['invent_facts', 'defamation', 'explicit_content'] },
      { id: 'S4', displayName: 'Reporter', role: 'reporter', stance: 'neutral', goal: 'Present facts objectively', tone: 'professional', forbidden: ['invent_facts', 'defamation', 'explicit_content'] }
    ],
    ja: [
      { id: 'S1', displayName: '賛成派', role: 'supporter', stance: 'pro', goal: '主張を擁護', tone: '情熱的', forbidden: ['invent_facts', 'defamation', 'explicit_content'] },
      { id: 'S2', displayName: '懐疑派', role: 'skeptic', stance: 'con', goal: '仮定に疑問', tone: '分析的', forbidden: ['invent_facts', 'defamation', 'explicit_content'] },
      { id: 'S3', displayName: '司会者', role: 'moderator', stance: 'neutral', goal: '議論のバランス維持', tone: '冷静', forbidden: ['invent_facts', 'defamation', 'explicit_content'] },
      { id: 'S4', displayName: 'レポーター', role: 'reporter', stance: 'neutral', goal: '事実を客観的に伝達', tone: 'プロフェッショナル', forbidden: ['invent_facts', 'defamation', 'explicit_content'] }
    ]
  };
  
  return {
    language,
    cast: castByLang[language] || castByLang['en']
  };
}

// ========== V60.5 BLOCK 3: DIALOGUE GENERATION (LLM 1회 호출) ==========
/**
 * 🎬 Block 3: Watch Mode 대사 생성
 * 핵심 변화: LLM은 메시지 텍스트 30턴만 생성, 타이핑 연출은 서버가 자동 생성
 */
export interface Block3Turn {
  speakerId: string;
  text: string;
  factIds?: string[];  // optional, only if text contains factual content
}

export interface Block3Output {
  language: 'ko' | 'en' | 'ja';
  turns: Block3Turn[];
}

/**
 * Block 3 대사 생성 - LLM은 메시지만, 타이핑 연출은 서버가 자동
 * 🎯 V67.0: 화자 순서 서버 사전 결정 (LLM 선택권 없음)
 */
export async function generateBlock3Dialogue(
  userQuestion: string,
  factPack: FactPack,
  cast: StanceCastMember[]
): Promise<Block3Output> {
  const traceId = `B3-${Date.now().toString(36)}`;
  console.log(`[BLOCK3] TRACE=${traceId} Generating dialogue for: "${userQuestion.slice(0, 50)}..."`);
  
  // 🎯 V67.0: 화자 순서 사전 생성 (서버에서 결정)
  const speakerIds = cast.map(c => c.id);
  const { sequence: speakerSequence } = generateSpeakerSequence(speakerIds, 30, traceId);
  const speakerSequencePrompt = speakerSequence.map((id, i) => `${i + 1}. ${id}`).join(', ');
  
  // 🎯 V67.1: 화자 명단 명시적 나열 (displayName 사용)
  const castRoster = cast.map(c => `- ${c.id} (${c.displayName}): ${c.role}, ${c.stance}, ${c.tone}`).join('\n');
  
  const systemPrompt = `You write a realistic multi-speaker messenger conversation.

⚠️ CRITICAL CASTING RULES:
1. You may ONLY use speakers from the CAST ROSTER below. NO NEW NAMES.
2. Do NOT invent speakers like "s1", "s2", "ott_비평가", "시청자", "익명" etc.
3. Use EXACTLY the speakerId provided (${cast.map(c => c.id).join(', ')}).

🎭 V87.5 ZERO-SHOT PERSONA INTEGRATION:
1. ZERO-SHOT MIMICRY: If a speaker is a well-known public figure (celebrity, politician, expert, etc.) that you recognize from your training data, channel their authentic speaking style, catchphrases, and mannerisms directly. Embody them fully.
2. NEUTRAL FALLBACK: If you do NOT recognize a speaker or have insufficient knowledge about their persona, do NOT fabricate a fake style. Use a professional, fact-grounded tone based solely on the provided basis/facts.
3. KILL AI-ISMS: FORBIDDEN opening phrases - "제 생각에는", "데이터를 보면", "확인해 보겠습니다", "In my opinion", "Looking at the data", "Let me check", "I think", "Based on my analysis". Start EVERY turn with the speaker's natural voice diving straight into the topic.
4. IDENTITY BINDING: For EACH turn, internally remind yourself: "I am [speakerName], my role is [role], my stance is [stance]" before writing. This prevents persona drift mid-conversation.

You MUST ground factual statements in the provided FactPack only.
You MUST follow the EXACT speaker sequence provided - NO deviation allowed.
You MUST output valid JSON only.`;

  // 🎯 V67.1: 핵심/지원 화자 구조 + 팩트 밀도 유지 규칙
  const leadSpeakers = cast.slice(0, 2).map(c => c.displayName).join(', ');
  const supportSpeakers = cast.slice(2).map(c => c.displayName).join(', ');
  
  const userPrompt = `INPUT:
{
  "userQuestion": "${userQuestion.replace(/"/g, '\\"')}",
  "factPack": {
    "language": "${factPack.language}",
    "facts": [
${factPack.facts.slice(0, 12).map(f => `      {"id":"${f.id}","text":"${f.text.slice(0, 100).replace(/"/g, '\\"')}...","source":"${f.source.replace(/"/g, '\\"')}"}`).join(',\n')}
    ]
  }
}

🎭 CAST ROSTER (USE ONLY THESE - NO NEW NAMES):
${castRoster}

- Lead Speakers (drive the conversation): ${leadSpeakers}
- Support Speakers (add expert opinions): ${supportSpeakers}

🔒 LOCKED SPEAKER SEQUENCE (DO NOT CHANGE):
[${speakerSequencePrompt}]

OUTPUT JSON SCHEMA:
{
  "language": "${factPack.language}",
  "turns": [
    {
      "speakerId": "${cast[0]?.id || 'S1'}",
      "text": "...",
      "factIds": ["F1","F3"]
    }
  ]
}

HARD RULES:
1) turns length must be EXACTLY 30.
2) speakerId for each turn MUST follow the LOCKED SPEAKER SEQUENCE above. Turn 1 = ${speakerSequence[0]}, Turn 2 = ${speakerSequence[1]}, etc.
3) ⚠️ ONLY use speakerIds from CAST ROSTER: [${cast.map(c => c.id).join(', ')}]. Any other name = INVALID.
4) Any sentence that sounds like a factual claim (dates, numbers, accusations, "confirmed", "it is true") MUST cite factIds.
5) If you are not sure or fact is missing, rewrite as opinion/uncertainty WITHOUT factIds.
6) Keep messenger realism: short bursts, interruptions, occasional emojis, but avoid excessive profanity.
7) Language must match factPack.language (${factPack.language}).
8) You have NO choice in speaker order. Follow the sequence exactly.
9) 🔥 FACT DENSITY RULE: When facts run low, rotate to a support speaker who can introduce related facts from their expertise area.
10) 🎭 PERSONA FIRST: Before writing each turn, recall who the speaker is. Famous figures → authentic style. Unknown figures → neutral expert tone.
11) ❌ NO AI-ISMS: Never start with "제 생각에는", "In my opinion", "데이터를 보면", "Based on", "Let me". Jump straight into the point.
12) 🔒 IDENTITY LOCK: Each speaker maintains their persona throughout. No generic filler like "음..." or "Hmm..." for public figures - use their characteristic expressions.

JSON only. No markdown. No explanations.`;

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
        { role: 'model', parts: [{ text: 'Understood. I will generate exactly 30 turns of messenger dialogue using only the provided FactPack. JSON only.' }] },
        { role: 'user', parts: [{ text: userPrompt }] }
      ],
      generationConfig: {
        temperature: 0.45,  // 🎯 V67.0: Dossier 준수 우선 (창의성 < 정확성)
        topP: 0.85,
        maxOutputTokens: 6000
      }
    });
    
    const responseText = result.response.text();
    console.log(`[BLOCK3] TRACE=${traceId} response_length=${responseText.length}`);
    
    // V404: Gemini 사용량 로깅 (usageMetadata 없어도 추정값으로 기록)
    const usageMetadata = (result.response as any).usageMetadata;
    // 전체 프롬프트 길이: systemPrompt + acknowledgement + userPrompt
    const ackText = 'Understood. I will generate exactly 30 turns of messenger dialogue using only the provided FactPack. JSON only.';
    const totalPromptLength = systemPrompt.length + ackText.length + userPrompt.length;
    logGeminiUsage({
      model: 'gemini-2.0-flash',
      promptTokens: usageMetadata?.promptTokenCount || Math.ceil(totalPromptLength / 4),
      completionTokens: usageMetadata?.candidatesTokenCount || Math.ceil(responseText.length / 4),
      feature: 'scenario-generation',
    }).catch(err => console.error('[V404] Watch block3 logging failed:', err));
    
    // Parse JSON from response
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON object found in response');
    }
    
    const rawParsed = JSON.parse(jsonMatch[0]) as Partial<Block3Output>;
    
    // Normalize turns to array (LLM may omit or return null)
    const turns: Block3Turn[] = Array.isArray(rawParsed.turns) ? rawParsed.turns : [];
    const language = rawParsed.language || factPack.language;
    
    console.log(`[BLOCK3] TRACE=${traceId} raw_turns=${turns.length}`);
    
    // If too few turns, pad to exactly 30
    const fillerPhrases = {
      ko: ['음...', '그게 말이야...', '아 진짜?', '헐...', 'ㅋㅋㅋ', '그건 좀...'],
      en: ['Hmm...', 'Well, you see...', 'Really?', 'Whoa...', 'lol', 'That\'s a bit...'],
      ja: ['うーん...', 'えーとね...', 'マジ?', 'えっ...', '草', 'それはちょっと...']
    };
    const phrases = fillerPhrases[language] || fillerPhrases['en'];
    
    while (turns.length < 30) {
      const castMember = cast[turns.length % cast.length];
      turns.push({
        speakerId: castMember.id,
        text: phrases[turns.length % phrases.length]
      });
    }
    
    // Limit to exactly 30 turns
    const finalTurns = turns.slice(0, 30);
    
    // Validate speakerIds
    const validSpeakerIds = new Set(cast.map(c => c.id));
    finalTurns.forEach((turn, idx) => {
      if (!validSpeakerIds.has(turn.speakerId)) {
        turn.speakerId = cast[idx % cast.length].id;
      }
    });
    
    // 🎯 V68.1: Enforce dynamic unique speakers rule (최소 2명, 최대 cast 수)
    const uniqueSpeakers = new Set(finalTurns.map(t => t.speakerId));
    const minRequiredSpeakers = Math.min(cast.length, 2); // 최소 2명, 하지만 cast보다 많을 수 없음
    if (uniqueSpeakers.size < minRequiredSpeakers && cast.length >= minRequiredSpeakers) {
      console.log(`[BLOCK3] TRACE=${traceId} only ${uniqueSpeakers.size} speakers, enforcing ${minRequiredSpeakers}+ rule`);
      // Force diversity by replacing some turns with underrepresented speakers
      const speakerCounts = new Map<string, number>();
      finalTurns.forEach(t => speakerCounts.set(t.speakerId, (speakerCounts.get(t.speakerId) || 0) + 1));
      
      const missingSpeakers = cast.filter(c => !uniqueSpeakers.has(c.id)).slice(0, minRequiredSpeakers - uniqueSpeakers.size);
      missingSpeakers.forEach((speaker, idx) => {
        // Replace a turn from the most frequent speaker
        const mostFrequent = [...speakerCounts.entries()].sort((a, b) => b[1] - a[1])[0][0];
        const turnToReplace = finalTurns.findIndex((t, i) => i > 5 && t.speakerId === mostFrequent);
        if (turnToReplace !== -1) {
          finalTurns[turnToReplace].speakerId = speaker.id;
          speakerCounts.set(mostFrequent, (speakerCounts.get(mostFrequent) || 1) - 1);
          speakerCounts.set(speaker.id, 1);
        }
      });
    }
    
    const parsed: Block3Output = { language, turns: finalTurns };
    console.log(`[BLOCK3] TRACE=${traceId} turns=${parsed.turns.length} language=${parsed.language} unique_speakers=${new Set(parsed.turns.map(t => t.speakerId)).size}`);
    return parsed;
    
  } catch (error) {
    console.error(`[BLOCK3] TRACE=${traceId} error:`, error);
    return buildFallbackBlock3Output(factPack.language, cast);
  }
}

/**
 * Fallback Block 3 output when LLM fails
 */
function buildFallbackBlock3Output(language: 'ko' | 'en' | 'ja', cast: StanceCastMember[]): Block3Output {
  const turns: Block3Turn[] = [];
  const fillers = {
    ko: ['음...', '그게 말이야...', '아 진짜?', '헐...', 'ㅋㅋㅋ', '그건 좀...'],
    en: ['Hmm...', 'Well, you see...', 'Really?', 'Whoa...', 'lol', 'That\'s a bit...'],
    ja: ['うーん...', 'えーとね...', 'マジ?', 'えっ...', '草', 'それはちょっと...']
  };
  const phrases = fillers[language] || fillers['en'];
  
  for (let i = 0; i < 30; i++) {
    const castMember = cast[i % cast.length];
    turns.push({
      speakerId: castMember.id,
      text: phrases[i % phrases.length]
    });
  }
  
  return { language, turns };
}

/**
 * 🎬 타이핑 연출 자동 생성 - 메시지 길이 기반
 * LLM이 생성하지 않고 서버가 안전하게 처리
 */
export function generateTypingMeta(text: string, turnIndex: number, locale: 'ko' | 'en' | 'ja'): {
  typingProfile: 'burst' | 'slow' | 'hesitate' | 'multi-bubble';
  plannedDelayMs: number;
  messageStyle: 'short' | 'medium' | 'long';
  isContinuation: boolean;
} {
  const textLength = text.length;
  
  // Message style based on length
  const messageStyle: 'short' | 'medium' | 'long' = 
    textLength < 20 ? 'short' : textLength < 80 ? 'medium' : 'long';
  
  // Typing profile based on message style and randomness
  const rand = Math.random();
  let typingProfile: 'burst' | 'slow' | 'hesitate' | 'multi-bubble';
  if (messageStyle === 'short') {
    typingProfile = rand < 0.6 ? 'burst' : 'slow';
  } else if (messageStyle === 'medium') {
    typingProfile = rand < 0.3 ? 'burst' : rand < 0.7 ? 'slow' : 'hesitate';
  } else {
    typingProfile = rand < 0.4 ? 'slow' : rand < 0.7 ? 'hesitate' : 'multi-bubble';
  }
  
  // Base delay based on message length (50ms per character, capped)
  const baseDelay = Math.min(textLength * 50, 5000);
  // Random jitter ±30%
  const jitter = baseDelay * (0.7 + Math.random() * 0.6);
  // Minimum delay 2s, maximum 12s
  const rawDelayMs = Math.max(2000, Math.min(12000, Math.round(jitter)));
  // 🎯 딜레이 비활성화 플래그 적용
  const plannedDelayMs = applyWatchDelay(rawDelayMs);
  
  // Continuation detection (same speaker in consecutive turns handled externally)
  const isContinuation = false; // Will be set by caller if needed
  
  return { typingProfile, plannedDelayMs, messageStyle, isContinuation };
}

// ========== V60.5 BLOCK 4: STRONG-CLAIM FILTER (서버 규칙, LLM 호출 없음) ==========
/**
 * 🛡️ Strong-Claim 패턴 감지 (규칙 기반)
 * - 숫자/날짜/퍼센트/금액
 * - 단정 키워드 (확정/사실/고발/범죄 등)
 * - 비방/범죄 암시 문장
 * - 🎯 CP3: 폭로/내부소식/소설 패턴 추가
 */
const STRONG_CLAIM_PATTERNS = {
  // 숫자/날짜/금액 패턴
  numbers: /\d{1,3}(,\d{3})*(\.\d+)?(%|원|억|만|달러|엔|won|yen|dollar|percent)?/i,
  dates: /\d{4}년|\d{1,2}월|\d{1,2}일|\d{4}\/\d{1,2}|\d{4}-\d{2}/,
  
  // 단정 키워드 (ko)
  assertiveKo: /확정|사실|공식|인정|고발|범죄|형사|불법|입증|확인됨|밝혀짐|드러남|판명|적발/,
  
  // 단정 키워드 (en)
  assertiveEn: /confirmed|official|proven|verified|convicted|criminal|illegal|charged|indicted|revealed|exposed|found guilty/i,
  
  // 단정 키워드 (ja)
  assertiveJa: /確定|事実|公式|認定|告発|犯罪|刑事|違法|立証|確認された|判明|発覚/,
  
  // 비방/범죄 암시 패턴
  defamation: /사기|횡령|배임|뇌물|성추행|성폭행|fraud|embezzlement|bribery|assault|詐欺|横領|賄賂/i,
  
  // 🎯 CP3: 폭로/내부소식/소설 패턴 (ko)
  exposureKo: /폭로|내부.*소식|비밀.*알아냈|몰래.*확인|독점.*입수|단독|긴급.*속보|내부.*제보|관계자.*밝혔|알고보니|사실은|진실은|결국.*드러났/,
  
  // 🎯 CP3: 폭로/내부소식/소설 패턴 (en)
  exposureEn: /exclusive|insider|secret.*revealed|whistleblow|breaking.*news|sources.*say|leaked|bombshell|scandal|truth.*is|turns.*out|actually/i,
  
  // 🎯 CP3: 법적 단정/확정 판단 패턴 (ko)
  legalAssertKo: /유죄|무죄|판결.*났|기소됐|구속됐|체포됐|수사.*착수|소환됐|징역.*선고|벌금.*부과|법원.*결정/,
  
  // 🎯 CP3: 법적 단정/확정 판단 패턴 (en)
  legalAssertEn: /guilty|innocent|verdict|indicted|arrested|detained|sentenced|convicted|acquitted|court.*ruled|judge.*ordered/i
};

/**
 * 문장이 "Strong Claim"인지 판단
 * 🎯 CP3: 확장된 패턴 포함
 */
function isStrongClaim(text: string, language: 'ko' | 'en' | 'ja'): boolean {
  // 숫자/날짜 패턴 체크
  if (STRONG_CLAIM_PATTERNS.numbers.test(text)) return true;
  if (STRONG_CLAIM_PATTERNS.dates.test(text)) return true;
  
  // 언어별 단정 키워드 체크
  if (language === 'ko' && STRONG_CLAIM_PATTERNS.assertiveKo.test(text)) return true;
  if (language === 'en' && STRONG_CLAIM_PATTERNS.assertiveEn.test(text)) return true;
  if (language === 'ja' && STRONG_CLAIM_PATTERNS.assertiveJa.test(text)) return true;
  
  // 비방/범죄 암시 패턴 (모든 언어)
  if (STRONG_CLAIM_PATTERNS.defamation.test(text)) return true;
  
  // 🎯 CP3: 폭로/내부소식/소설 패턴
  if (language === 'ko' && STRONG_CLAIM_PATTERNS.exposureKo.test(text)) return true;
  if (language === 'en' && STRONG_CLAIM_PATTERNS.exposureEn.test(text)) return true;
  
  // 🎯 CP3: 법적 단정 패턴
  if (language === 'ko' && STRONG_CLAIM_PATTERNS.legalAssertKo.test(text)) return true;
  if (language === 'en' && STRONG_CLAIM_PATTERNS.legalAssertEn.test(text)) return true;
  
  return false;
}

// ========== CP3: STRONG-CLAIM REWRITE SYSTEM ==========
/**
 * 🎯 CP3: Strong-Claim Rewrite 템플릿
 * 확정/폭로/단정 표현을 "가능성/추정/확인 필요" 톤으로 변환
 */
const CP3_REWRITE_TEMPLATES: Record<'ko' | 'en' | 'ja', {
  withUnknown: (unknownText: string) => string;
  noEvidence: string[];
}> = {
  ko: {
    withUnknown: (u) => `[확인 필요: ${u}] `,
    noEvidence: [
      '(아직 근거 부족) ',
      '(추정) ',
      '(가능성) ',
      '(확인 필요) ',
      '(출처 불분명) '
    ]
  },
  en: {
    withUnknown: (u) => `[Needs verification: ${u}] `,
    noEvidence: [
      '(Unverified) ',
      '(Possibly) ',
      '(Speculation) ',
      '(Needs confirmation) ',
      '(Source unclear) '
    ]
  },
  ja: {
    withUnknown: (u) => `[要確認: ${u}] `,
    noEvidence: [
      '(根拠不足) ',
      '(推測) ',
      '(可能性) ',
      '(確認必要) ',
      '(出典不明) '
    ]
  }
};

/**
 * 🎯 CP3: 단정 표현을 완화 표현으로 치환
 */
const CP3_ASSERTION_REPLACEMENTS: Record<'ko' | 'en', { pattern: RegExp; replacement: string }[]> = {
  ko: [
    { pattern: /확정됐다|확정되었다|확정이다/g, replacement: '가능성이 있다' },
    { pattern: /밝혀졌다|밝혀지다/g, replacement: '추정된다' },
    { pattern: /드러났다|드러나다/g, replacement: '의혹이 있다' },
    { pattern: /판명됐다|판명되었다/g, replacement: '알려졌다' },
    { pattern: /알아냈다|알아내다/g, replacement: '추측한다' },
    { pattern: /폭로했다|폭로하다/g, replacement: '주장했다' },
    { pattern: /입증됐다|입증되었다/g, replacement: '제기됐다' },
    { pattern: /사실이다|사실입니다/g, replacement: '가능성이 있다' },
    { pattern: /확인됐다|확인되었다/g, replacement: '보도됐다' },
    { pattern: /비밀을/g, replacement: '내용을' },
    { pattern: /내부 소식/g, replacement: '일부 의견' }
  ],
  en: [
    { pattern: /confirmed|is confirmed/gi, replacement: 'is reportedly' },
    { pattern: /revealed|was revealed/gi, replacement: 'is claimed' },
    { pattern: /exposed/gi, replacement: 'allegedly' },
    { pattern: /proven|was proven/gi, replacement: 'is suggested' },
    { pattern: /found out/gi, replacement: 'speculated' },
    { pattern: /the truth is/gi, replacement: 'some believe' },
    { pattern: /secret/gi, replacement: 'matter' },
    { pattern: /insider/gi, replacement: 'source' }
  ]
};

/**
 * 🎯 CP3: WatchModeTurn에 Strong-Claim Rewrite 적용
 * - linkedReceiptIds 비어있고 Strong-Claim이면 rewrite
 * - unknowns가 있으면 연결, 없으면 "근거 부족" 표기
 * - 개입 엔진보다 먼저 호출
 */
export function applyStrongClaimRewrite(
  turns: WatchModeTurn[],
  dossier: Dossier,
  traceId: string
): { turns: WatchModeTurn[]; rewrittenCount: number; rewrittenIndices: number[] } {
  const language = dossier.language as 'ko' | 'en' | 'ja';
  const templates = CP3_REWRITE_TEMPLATES[language] || CP3_REWRITE_TEMPLATES['en'];
  const langKey = (language === 'ja' ? 'ko' : language) as 'ko' | 'en';
  const replacements = CP3_ASSERTION_REPLACEMENTS[langKey];
  
  let rewrittenCount = 0;
  const rewrittenIndices: number[] = [];
  
  const processedTurns = turns.map((turn, idx) => {
    // linkedReceiptIds가 있으면 근거가 있는 것 - skip
    if (turn.linkedReceiptIds && turn.linkedReceiptIds.length > 0) {
      return turn;
    }
    
    // Strong-Claim 여부 확인
    if (!isStrongClaim(turn.text, language)) {
      return turn;
    }
    
    // 🎯 CP3: Rewrite 적용
    let newText = turn.text;
    
    // Step 1: 단정 표현 치환
    for (const { pattern, replacement } of replacements) {
      newText = newText.replace(pattern, replacement);
    }
    
    // Step 2: unknowns가 있으면 연결, 없으면 "근거 부족" prefix
    if (dossier.unknowns && dossier.unknowns.length > 0) {
      // 가장 관련 있는 unknown 찾기 (간단히 첫 번째 사용)
      const relevantUnknown = dossier.unknowns[idx % dossier.unknowns.length];
      newText = templates.withUnknown(relevantUnknown.text.slice(0, 30)) + newText;
    } else {
      // 근거 부족 prefix 추가
      const prefix = templates.noEvidence[idx % templates.noEvidence.length];
      newText = prefix + newText;
    }
    
    // 변경이 있으면 카운트
    if (newText !== turn.text) {
      rewrittenCount++;
      rewrittenIndices.push(idx);
      console.log(`[WATCH_CP3_REWRITE] TRACE=${traceId} turn=${idx} before="${turn.text.slice(0, 50)}..." after="${newText.slice(0, 50)}..."`);
    }
    
    return { ...turn, text: newText };
  });
  
  console.log(`[WATCH_CP3_REWRITE_SUMMARY] TRACE=${traceId} rewrittenCount=${rewrittenCount} indices=[${rewrittenIndices.join(',')}]`);
  
  return { turns: processedTurns, rewrittenCount, rewrittenIndices };
}

/**
 * Softening prefix 언어별 정의
 */
const SOFTENING_PREFIXES: Record<'ko' | 'en' | 'ja', string[]> = {
  ko: ['정확한 근거는 아직 없지만, ', '추측이지만, ', '확인은 안 됐는데, '],
  en: ["I'm not fully sure, but ", 'It seems that ', 'Unconfirmed, but '],
  ja: ['確証はないけど、', '推測だけど、', '未確認だけど、']
};

/**
 * Block 4 턴에 추가되는 플래그
 */
export interface Block4Turn extends Block3Turn {
  flags?: string[];
}

/**
 * 🛡️ Strong-Claim Filter 적용
 * LLM 호출 없이 규칙 기반으로 처리
 * factIds 없이 strong-claim이면 softening prefix 추가
 */
export function applyStrongClaimFilter(
  turns: Block3Turn[],
  language: 'ko' | 'en' | 'ja',
  traceId: string
): { turns: Block4Turn[]; softenedCount: number } {
  let softenedCount = 0;
  const prefixes = SOFTENING_PREFIXES[language] || SOFTENING_PREFIXES['en'];
  
  const processedTurns: Block4Turn[] = turns.map((turn, idx) => {
    const result: Block4Turn = { ...turn };
    
    // Strong-claim 감지 AND factIds 누락
    const hasFactIds = turn.factIds && turn.factIds.length > 0;
    const isClaim = isStrongClaim(turn.text, language);
    
    if (isClaim && !hasFactIds) {
      // Softening prefix 추가 (랜덤 선택)
      const prefix = prefixes[idx % prefixes.length];
      result.text = prefix + turn.text;
      result.flags = ['softened_no_evidence'];
      softenedCount++;
    }
    
    return result;
  });
  
  // 로깅 (필수) - 구조화된 객체 형식
  console.log("[STRONG_CLAIM_FILTER]", { traceId, softenedCount });
  
  return { turns: processedTurns, softenedCount };
}

/**
 * 🎬 Watch Pipeline 완료 로깅
 */
export function logWatchPipelineApplied(
  traceId: string,
  groupChatId: number,
  turns: Block4Turn[]
): void {
  const uniqueSpeakers = new Set(turns.map(t => t.speakerId)).size;
  const softenedCount = turns.filter(t => t.flags?.includes('softened_no_evidence')).length;
  
  console.log(`[WATCH_PIPELINE_APPLIED]`, {
    traceId,
    groupChatId,
    turns: turns.length,
    speakers: uniqueSpeakers,
    softenedCount
  });
}

export interface Perspective {
  name: string;
  role?: string;
  dialogue?: string;
  label?: string;
  basis?: string;
  linkedReceiptIds?: number[];
  slotId?: string;
  // 🎯 V74.0: Unified speakerId (searchClient.ts에서 미리 주입)
  speakerId?: string;
  // 🎯 V74.0: searchClient.ts 호환 필드
  stance?: string;
  supportive_indices?: number[];
}

export interface WatchModeInput {
  question: string;
  fullCatalog: FullCatalogItem[];
  perspectives: Perspective[];
  initialTurns: { name: string; message: string }[];
  groupChatId: number;
  locale?: string;
  timingMode?: TimingMode;  // snack | spectator(default) | drama
  _isRetry?: boolean;  // 🎯 CP4: JSON 파싱 실패 시 재시도 플래그
  useSyncedSpeakers?: boolean;  // 🎯 V67.0: Hook 화자 고정 모드 (새 화자 생성 금지)
  // 🎯 V73.0: Showrunner 모드 - 배역 확장 권한
  enableShowrunnerMode?: boolean;  // true면 주연 고정 + 조연 10명 LLM 생성
  targetCastSize?: number;  // 목표 캐스트 수 (기본 12명)
}

/**
 * 🎯 CP2: JSON Sanitizer Helper - 따옴표 없는 enum 값 교정
 */
function sanitizeEnumValuesHelper(text: string): { sanitized: string; fixCount: number } {
  let fixCount = 0;
  const enumPatterns = [
    { regex: /"messageStyle"\s*:\s*(short|medium|long)(?=[,\s\}])/g, values: ['short', 'medium', 'long'] },
    { regex: /"typingProfile"\s*:\s*(burst|slow|hesitate|multi-bubble|correction)(?=[,\s\}])/g, values: ['burst', 'slow', 'hesitate', 'multi-bubble', 'correction'] },
    { regex: /"beatType"\s*:\s*(ignite|frame-clash|flip|internal-split|aftershock|cliffhanger|normal)(?=[,\s\}])/g, values: ['ignite', 'frame-clash', 'flip', 'internal-split', 'aftershock', 'cliffhanger', 'normal'] },
    { regex: /"relationshipShift"\s*:\s*(none|ally->doubt|doubt->hostile|hostile->ally|split)(?=[,\s\}])/g, values: ['none', 'ally->doubt', 'doubt->hostile', 'hostile->ally', 'split'] },
    { regex: /"frameShift"\s*:\s*(none|privacy|fan-rights|pr-crisis|legal-risk|timeline)(?=[,\s\}])/g, values: ['none', 'privacy', 'fan-rights', 'pr-crisis', 'legal-risk', 'timeline'] }
  ];
  
  let result = text;
  for (const { regex } of enumPatterns) {
    result = result.replace(regex, (match, value) => {
      if (match.includes(`"${value}"`)) return match;
      fixCount++;
      const key = match.split(':')[0];
      return `${key}: "${value}"`;
    });
  }
  
  return { sanitized: result, fixCount };
}

// ========== LOCALE STYLE PRESETS (MESSENGER REALISM) ==========
const LOCALE_STYLES: Record<string, {
  fillerWords: string[];
  exclamations: string[];
  hesitations: string[];      // 망설임 표현
  interruptions: string[];    // 끼어들기 표현
  corrections: string[];      // 수정 표현
  shortReactions: string[];   // 짧은 리액션만
  style: string;
}> = {
  'ko': {
    fillerWords: ['아', '에', '음', '그', '뭐', '엥', '잠깐'],
    exclamations: ['ㅋㅋ', 'ㅎㅎ', '와', '헐', '대박', 'ㄷㄷ', '??', '!!!', 'ㄹㅇ', '아니'],
    hesitations: ['아...', '그게...', '음...', '잠깐만...'],
    interruptions: ['아니 근데', '잠깐', '헐 그건', '뭐???'],
    corrections: ['아 아니', '그게 아니라', '다시 말하면', '아 잠깐'],
    shortReactions: ['ㅋㅋㅋ', '???', 'ㄹㅇ', '헐', 'ㄷㄷ', '와', '아'],
    style: '반말/캐주얼, 끊어쓰기 필수, 한 메시지당 1~2문장 MAX, 가끔 리액션만'
  },
  'en': {
    fillerWords: ['um', 'well', 'like', 'so', 'wait', 'huh'],
    exclamations: ['lol', 'wow', 'wtf', 'omg', '??', '!!!', 'bruh', 'nah'],
    hesitations: ['um...', 'well...', 'so...', 'wait...'],
    interruptions: ['wait what', 'hold on', 'but like', 'no but'],
    corrections: ['wait no', 'I mean', 'actually', 'sorry I meant'],
    shortReactions: ['lol', '???', 'omg', 'bruh', 'wow', 'nah'],
    style: 'casual/informal, 1-2 sentences max per msg, reactions only sometimes'
  },
  'ja': {
    fillerWords: ['えー', 'あー', 'まあ', 'その', 'ちょっと', 'え'],
    exclamations: ['草', 'www', 'マジ', 'えっ', '??', '!!!', 'やば', 'うそ'],
    hesitations: ['えーと...', 'あの...', 'まあ...', 'ちょっと...'],
    interruptions: ['ちょっと待って', 'え、それ', 'いや', 'てか'],
    corrections: ['あ、違う', 'というか', '待って', 'ごめん'],
    shortReactions: ['草', 'www', 'マジ', 'えっ', 'やば', 'うそ'],
    style: 'タメ口OK, 1~2文MAX, 砕けた表現, 句点省略'
  }
};

// ========== TIMING MODES ==========
export type TimingMode = 'snack' | 'spectator' | 'drama';

const TIMING_PRESETS: Record<TimingMode, {
  avgDelayMs: { min: number; max: number };
  silenceCount: { min: number; max: number };
  silenceDurationMs: { min: number; max: number };
  totalDurationMinutes: { min: number; max: number };
}> = {
  'snack': {
    avgDelayMs: { min: 4000, max: 7000 },
    silenceCount: { min: 0, max: 1 },
    silenceDurationMs: { min: 5000, max: 10000 },
    totalDurationMinutes: { min: 2, max: 3.5 }
  },
  'spectator': {
    avgDelayMs: { min: 8000, max: 12000 },
    silenceCount: { min: 1, max: 2 },
    silenceDurationMs: { min: 20000, max: 30000 },
    totalDurationMinutes: { min: 4, max: 7 }
  },
  'drama': {
    avgDelayMs: { min: 10000, max: 18000 },
    silenceCount: { min: 2, max: 3 },
    silenceDurationMs: { min: 25000, max: 40000 },
    totalDurationMinutes: { min: 7, max: 10 }
  }
};

// ========== MAIN GENERATION FUNCTION ==========

export async function generateWatchModeScript(input: WatchModeInput): Promise<WatchModeScript> {
  const traceId = `WM-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const locale = input.locale || 'ko';
  const localeStyle = LOCALE_STYLES[locale] || LOCALE_STYLES['ko'];
  
  // 🎯 CP1-STEP1A: 진입 확인 로그 (무조건 출력)
  console.log(`\n[WATCH_ENTRY] traceId=${traceId} mode=watch question="${input.question.slice(0, 120)}" fullCatalog=${input.fullCatalog.length} perspectives=${input.perspectives.length}`);
  
  // 🎯 V81.1: 함수 진입 시 취소 상태 체크
  if (input.groupChatId) {
    checkWatchCancellation(input.groupChatId, 'generateWatchModeScript_entry');
  }
  
  console.log(`\n[WATCH] ═══════════════════════════════════════════════════════`);
  console.log(`[WATCH] TRACE=${traceId} groupChatId=${input.groupChatId} locale=${locale}`);
  console.log(`[WATCH] SEARCH_LOCK=true (GCS/web fetch 0회)`);
  console.log(`[WATCH] fullCatalog=${input.fullCatalog.length}개, perspectives=${input.perspectives.length}개, initialTurns=${input.initialTurns.length}개`);
  
  // 🎯 CP1-STEP1: WATCH_CATALOG_DUMP - FullCatalog 상세 디버깅 로그 (id/source/domain/title/snippet80)
  console.log(`[WATCH_CATALOG_DUMP] trace=${traceId} q="${input.question.slice(0, 80)}" count=${input.fullCatalog.length}`);
  input.fullCatalog.slice(0, 15).forEach((item, idx) => {
    const snippet = (item.snippet || '').replace(/\n/g, ' ').slice(0, 80);
    const link = item.link || item.url || 'N/A';
    const source = item.source || 'unknown';
    const domain = link.match(/\/\/([^/]+)/)?.[1] || source || 'unknown';
    console.log(`  [#${idx + 1}] id=${item.id} source="${source}" domain="${domain}" title="${(item.title || 'N/A').slice(0, 50)}" snippet80="${snippet}"`);
  });
  
  const scriptId = `watch-${input.groupChatId}-${Date.now()}`;
  
  // 🎯 V64.1: Full Dossier 생성 (Strong-Claim Guard)
  const dossier = generateDossier(input.question, input.fullCatalog, locale as 'ko' | 'en' | 'ja', traceId);
  const dossierId = dossier.dossierId;
  logDossierId('WATCH', dossierId, input.groupChatId, traceId);
  
  // 🎯 CP1-STEP1: WATCH_DOSSIER_FACTS_DUMP - Dossier Facts 디버깅 로그 (factIndex, catalogId, factSnippet, linkedReceiptIds)
  console.log(`[WATCH_DOSSIER_FACTS_DUMP] trace=${traceId} totalFacts=${dossier.facts.length}`);
  dossier.facts.slice(0, 15).forEach((f, idx) => {
    const factSnippet = (f.text || '').replace(/\n/g, ' ').slice(0, 80);
    const linkedReceiptIds = (f as any).linkedReceiptIds || [f.catalogId];
    console.log(`  [F${idx + 1}] catalogId=${f.catalogId} factSnippet="${factSnippet}" linkedReceiptIds=[${linkedReceiptIds.join(',')}]`);
  });
  
  // Build context from Dossier facts only (raw searchResults 제거)
  const catalogContext = dossier.facts.map(f => 
    `[${f.catalogId}] ${f.text} (출처: ${f.source})`
  ).join('\n');
  
  // 🎯 V76.0: Generic 이름 감지 및 실명 추출 시스템
  const isGenericSpeakerName = (name: string): boolean => {
    if (!name) return true;
    const normalized = name.trim().replace(/\s+/g, ' ');
    if (normalized === '' || normalized === 'Unknown') return true;
    // 정확한 일치
    const exactGeneric = new Set(['참여자', 'Participant', 'Speaker', '패널', '관계자', 'Unknown', '화자', 'Guest', '전문가', 'Expert', '시청자', '대중', '업계', '당사자']);
    if (exactGeneric.has(normalized)) return true;
    // 패턴 매칭: "패널 1", "참여자12", "Speaker 11", "화자A1" 등 모든 suffix
    if (/^(참여자|Participant|Speaker|패널|관계자|화자|Guest|전문가|Expert|시청자|대중|업계|당사자)[\s\-_.0-9A-Za-z]*$/i.test(normalized)) return true;
    // 역할 템플릿: "speaker_a", "speaker_b", "speaker_1" 등
    if (/^speaker[\s_\-]?[a-z0-9]+$/i.test(normalized)) return true;
    // archetype 템플릿 이름 (entityHarvest.ts의 기본값)
    if (/^(업계\s*전문가|정책\s*담당자|피해\s*당사자|여론\s*대표|경쟁\s*플랫폼|대안\s*제시자)/i.test(normalized)) return true;
    return false;
  };
  
  // 🎯 V76.0b: Catalog/Dossier에서 실명 인물 추출 (엄격한 휴리스틱)
  const extractRealPersonNames = (catalog: typeof input.fullCatalog, facts: typeof dossier.facts): string[] => {
    const realNames = new Set<string>();
    const allText = [
      ...catalog.map(c => `${c.title} ${c.snippet}`),
      ...facts.map(f => f.text)
    ].join(' ');
    
    // 🎯 V76.0d: 한글 인물명 패턴 - 성씨 검증 필수 (가장 엄격)
    // 한국 대표 성씨 목록 (상위 30개)
    const koreanSurnames = new Set([
      '김', '이', '박', '최', '정', '강', '조', '윤', '장', '임',
      '한', '오', '서', '신', '권', '황', '안', '송', '류', '전',
      '홍', '고', '문', '양', '손', '배', '백', '허', '유', '남'
    ]);
    
    // 기업/조직 suffix (인물 이름이 아닌 조직명) - 확장된 목록
    const organizationSuffixes = new Set([
      // 기업 suffix
      '전자', '물산', '건설', '금융', '증권', '은행', '보험', '카드', '중공업', '화학', '제약',
      '통신', '텔레콤', '모바일', '소프트', '시스템', '네트웍', '플랫폼', '테크', '랩스',
      // 공공기관 suffix
      '전력', '공사', '공단', '공단', '공기업', '시청', '구청', '군청', '도청', '부처', '부',
      // 교육/연구 suffix
      '대학', '대학교', '학교', '병원', '의료', '재단', '연구소', '연구원', '센터', '원',
      // 투자/비즈니스 suffix
      '그룹', '홀딩스', '파트너스', '캐피탈', '벤처스', '엔터', '미디어', '펀드', '자산운용'
    ]);
    
    // 패턴: "홍길동 씨", "김철수 대표" 등 (인물 존칭만)
    const koreanNamePattern = /([가-힣]{2,4})\s*(씨|님|대표|장관|의원|교수|박사|작가|감독|선수|기자|대통령|총리|회장|사장|이사|변호사|판사|검사|위원장|총장|원장|소장|연구원|분석가|애널리스트)(?=\s|,|\.|\)|$)/g;
    
    // 🎯 V76.0d: 조직명/정부/기업 키워드 필터 (제외 대상)
    const organizationKeywords = new Set([
      '정부', '당국', '경찰', '검찰', '법원', '국회', '청와대', '대통령실',
      '넷플릭스', '구글', '애플', '삼성', '현대', '카카오', '네이버', '쿠팡',
      '회사', '기업', '업체', '단체', '협회', '연합', '연맹', '위원회',
      '미국', '중국', '일본', '한국', '러시아', '독일', '프랑스', '영국',
      '주민', '시민', '국민', '소비자', '고객', '사용자', '이용자', '가입자',
      '우리', '그들', '이것', '저것', '여기', '거기', '오늘', '어제', '내일', '지금',
      // 추가 기업명
      '삼성전자', '현대차', '엘지', 'SK', '롯데', '한화', '포스코', '신세계',
      '테슬라', '마이크로소프트', '아마존', '메타', '엔비디아', '오픈AI'
    ]);
    
    let match;
    while ((match = koreanNamePattern.exec(allText)) !== null) {
      const name = match[1];
      if (name && name.length >= 2 && name.length <= 4 && !isGenericSpeakerName(name)) {
        // 🎯 V76.0e: 성씨 검증 - 첫 글자가 한국 성씨인지 확인
        const firstChar = name.charAt(0);
        const isKoreanSurname = koreanSurnames.has(firstChar);
        
        // 🎯 V76.0e: 한국 인명 구조 검증 (성씨 1자 + 이름 1-2자)
        // 2자: 성 1자 + 이름 1자 (예: 김구, 이순신)
        // 3자: 성 1자 + 이름 2자 (예: 홍길동, 김철수)
        // 4자: 복성 2자 + 이름 2자 (예: 제갈공명) - 드물지만 허용
        const isValidNameStructure = (name.length === 2 || name.length === 3) && isKoreanSurname;
        
        // 🎯 V76.0e: 조직 suffix 검증 - 끝부분이 조직 suffix인지 확인
        const hasOrgSuffix = [...organizationSuffixes].some(suffix => name.endsWith(suffix));
        
        // 🎯 V76.0e: 조직명 prefix 검증 (한국전력, 삼성물산 등)
        // 성씨가 아닌 첫 글자로 시작하는 경우 조직명으로 간주
        const commonOrgPrefixes = new Set(['한국', '대한', '국민', '서울', '부산', '인천', '대구', '광주', '대전', '울산', '세종']);
        const hasOrgPrefix = commonOrgPrefixes.has(name.substring(0, 2));
        
        // 조직명/일반단어 필터 + 인명 구조 검증
        if (!organizationKeywords.has(name) && !hasOrgSuffix && !hasOrgPrefix && isValidNameStructure) {
          realNames.add(name);
        }
      }
    }
    
    // 🎯 V76.0b: 영문 인물명 패턴 - 직함 컨텍스트 필수 (더 엄격)
    // 패턴: "CEO Elon Musk", "President Biden", "Dr. Fauci" 등
    const englishContextPatterns = [
      /(?:CEO|President|Director|Chairman|Professor|Dr\.?|Mr\.?|Mrs\.?|Ms\.?|Senator|Governor|Mayor)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/g,
      /([A-Z][a-z]+\s+[A-Z][a-z]+)(?:,\s*(?:CEO|President|Director|founder|analyst|expert))/gi,
    ];
    
    englishContextPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(allText)) !== null) {
        const name = match[1]?.trim();
        if (name && name.length >= 4 && !isGenericSpeakerName(name)) {
          // 일반 단어 필터링
          const stopWords = new Set(['The', 'This', 'That', 'With', 'From', 'About', 'New', 'Old', 'First', 'Last', 'South', 'North', 'East', 'West', 'Watch', 'Mode', 'Account', 'Sharing']);
          const words = name.split(/\s+/);
          if (!stopWords.has(words[0]) && words.every(w => !stopWords.has(w))) {
            realNames.add(name);
          }
        }
      }
    });
    
    // 🎯 V76.0b: 따옴표 안 인물명 - 존칭 컨텍스트 필수 (더 엄격)
    // 패턴: "'홍길동' 씨는", "「김철수」 대표가" 등
    const quotedWithContext = allText.match(/[「『"']([가-힣]{2,4})[」』"']\s*(씨|님|대표|장관|의원|교수)/g) || [];
    quotedWithContext.forEach(match => {
      const nameMatch = match.match(/[「『"']([가-힣]{2,4})[」』"']/);
      if (nameMatch && nameMatch[1]) {
        const name = nameMatch[1].trim();
        if (name.length >= 2 && name.length <= 4 && !isGenericSpeakerName(name)) {
          realNames.add(name);
        }
      }
    });
    
    return [...realNames].slice(0, 15);
  };
  
  // 🎯 V76.0h: 실명 교체 기능 완전 비활성화
  // 이유: 한국어 인물명/조직명 구별이 너무 어렵고 오탐 위험이 높음
  // 해결책: perspectives에서 이미 제공된 이름만 사용 (V74.0/V75.0 시스템)
  // 향후 개선 시: NER 모델이나 외부 API 사용 검토
  console.log(`[V76.0h_DISABLED] trace=${traceId} real_name_extraction=disabled - using perspectives as-is`);
  
  // Build speaker list with full labels
  // 🎯 V74.0c: speakerId가 미리 주입되어 있으면 우선 사용 (ID 통합)
  // 🎯 V74.0g: dossier facts에서 basis 보강 (evidentiary rationale)
  const dossierFactsById = new Map<number, string>();
  dossier.facts.forEach(f => {
    dossierFactsById.set(f.catalogId, f.text.slice(0, 100));
  });
  
  // 🎯 V76.0h: 실명 교체 로직 완전 비활성화
  // perspectives에서 제공된 이름을 그대로 사용 (V74.0/V75.0 시스템 유지)
  
  const baseSpeakerList = input.perspectives.slice(0, 12).map(p => {
    const name = p.name || 'Unknown';
    const role = p.role || '';
    
    const fullLabel = role ? `${name} (${role})` : name;
    // 🎯 V74.0c: 제공된 speakerId 우선 사용, 없으면 생성
    const speakerId = p.speakerId || name.replace(/\s+/g, '_').toLowerCase();
    
    // 🎯 V74.0g: basis 우선순위: 기존 basis > dossier facts > stance > role
    let basisText = p.basis || '';
    const receiptIds = p.linkedReceiptIds || p.supportive_indices?.map(i => i + 1) || [];
    
    // basis가 약하거나 없으면 dossier facts에서 보강
    if (!basisText || basisText.includes(' - ') || basisText === role) {
      const dossierSnippets = receiptIds
        .slice(0, 2)
        .map(id => dossierFactsById.get(id))
        .filter((s): s is string => !!s);
      
      if (dossierSnippets.length > 0) {
        basisText = dossierSnippets.join(' | ');
      } else if (p.stance) {
        basisText = p.stance; // stance 자체가 관점 요약이므로 유의미
      } else {
        basisText = role || '[evidence unavailable]';
      }
    }
    
    return {
      id: speakerId,
      label: fullLabel,
      shortName: name,
      role: role,
      basis: basisText,
      linkedReceiptIds: receiptIds,
      isExpert: false,  // 🎯 V68.4: 전문가 역할 플래그
      entranceTrigger: null as string | null,  // 합류 조건
      mission: null as string | null  // 역할 미션
    };
  });
  
  console.log(`[V74.0g_BASIS] dossierFacts=${dossier.facts.length} speakers=${baseSpeakerList.length} basisEnriched=${baseSpeakerList.filter(s => !s.basis.includes('unavailable')).length}`);

  // 🎯 V73.0: Showrunner 모드 - LLM이 배역 확장
  const enableShowrunner = input.enableShowrunnerMode === true;
  const targetCastSize = input.targetCastSize || 12;
  
  if (enableShowrunner) {
    console.log(`[🎬 V73.0 SHOWRUNNER] TRACE=${traceId} mode=ENABLED targetCast=${targetCastSize} leads=${baseSpeakerList.length}`);
    console.log(`[🎬 V73.0 SHOWRUNNER] 주연 고정: [${baseSpeakerList.map(s => s.shortName).join(', ')}]`);
  }

  // 🎯 V80.5: 하드코딩된 EXPERT_ROLES 완전 삭제
  // 대신 탈락했던 실명 인물을 복구하거나 주제에 맞는 조연 유지
  const MIN_SPEAKERS_FOR_DEPTH = 5;

  // 🎯 V80.5: 탈락했던 perspectives (12개 이후) 복구 함수
  const recoverDroppedPerspectives = (allPerspectives: typeof input.perspectives, used: typeof baseSpeakerList): typeof baseSpeakerList => {
    const usedIds = new Set(used.map(s => s.id));
    const dropped = allPerspectives.slice(12).filter(p => !usedIds.has(p.speakerId || p.name));
    
    return dropped.slice(0, 5).map(p => {
      const speakerId = p.speakerId || p.name.replace(/\s+/g, '_');
      const name = p.name;
      const role = p.role || '';
      const fullLabel = role ? `${name} (${role})` : name;
      
      return {
        id: speakerId,
        label: fullLabel,
        shortName: name,
        role: role,
        basis: p.basis || p.stance || p.dialogue?.slice(0, 100) || '[evidence from search]',
        linkedReceiptIds: p.linkedReceiptIds || [] as number[],
        isExpert: false,
        entranceTrigger: null as string | null,
        mission: null as string | null
      };
    });
  };

  // 🎯 V80.5: 주제에서 맥락 키워드 추출 함수
  const detectTopicContext = (question: string, catalog: typeof input.fullCatalog): string => {
    const allText = question + ' ' + catalog.slice(0, 5).map(c => c.title + ' ' + c.snippet).join(' ');
    
    // 주제 카테고리 탐지
    if (/영화|드라마|넷플릭스|배우|감독|시리즈|출연|촬영|개봉/i.test(allText)) return 'entertainment';
    if (/주식|경제|금융|투자|기업|CEO|실적|매출|성장/i.test(allText)) return 'business';
    if (/정치|대통령|국회|선거|정당|정책|의원|장관/i.test(allText)) return 'politics';
    if (/과학|연구|기술|AI|인공지능|개발|논문|실험/i.test(allText)) return 'tech';
    if (/스포츠|축구|야구|선수|경기|리그|월드컵|올림픽/i.test(allText)) return 'sports';
    return 'general';
  };

  // 🎯 V80.5: 주제에 맞는 보조 역할 생성 (하드코딩 대신)
  const generateContextAwareSupporters = (topic: string, needed: number, question: string): typeof baseSpeakerList => {
    const contextRoles: Record<string, Array<{id: string, shortName: string, role: string}>> = {
      entertainment: [
        { id: '영화_평론가', shortName: '영화 평론가', role: '작품 분석 전문가' },
        { id: '팬_대표', shortName: '팬 대표', role: '팬덤 관점 대변' },
        { id: '제작진_관계자', shortName: '제작진 관계자', role: '제작 현장 시각' },
      ],
      business: [
        { id: '증권_애널리스트', shortName: '증권 애널리스트', role: '투자 분석 전문가' },
        { id: '업계_인사이더', shortName: '업계 인사이더', role: '내부 사정 파악' },
        { id: '소비자_대표', shortName: '소비자 대표', role: '고객 관점' },
      ],
      politics: [
        { id: '정치_평론가', shortName: '정치 평론가', role: '정치 분석' },
        { id: '시민단체_대표', shortName: '시민단체 대표', role: '시민 관점' },
        { id: '지역_주민', shortName: '지역 주민', role: '현장 목소리' },
      ],
      tech: [
        { id: '기술_전문가', shortName: '기술 전문가', role: '기술 분석' },
        { id: '스타트업_대표', shortName: '스타트업 대표', role: '업계 시각' },
        { id: '사용자_대표', shortName: '사용자 대표', role: '일반 사용자 관점' },
      ],
      sports: [
        { id: '스포츠_해설가', shortName: '스포츠 해설가', role: '경기 분석' },
        { id: '팬_대표', shortName: '팬 대표', role: '팬 관점' },
        { id: '전직_선수', shortName: '전직 선수', role: '현장 경험' },
      ],
      general: [
        { id: '전문_기자', shortName: '전문 기자', role: '취재 기반 분석' },
        { id: '일반_시민', shortName: '일반 시민', role: '대중 관점' },
        { id: '현장_관계자', shortName: '현장 관계자', role: '실무 경험' },
      ],
    };

    const roles = contextRoles[topic] || contextRoles.general;
    return roles.slice(0, needed).map(r => ({
      id: r.id,
      label: `${r.shortName} (${r.role})`,
      shortName: r.shortName,
      role: r.role,
      basis: `${question.slice(0, 50)}에 대한 ${r.role} 관점`,
      linkedReceiptIds: [] as number[],
      isExpert: true,
      entranceTrigger: null as string | null,
      mission: null as string | null
    }));
  };

  // 🎯 V73.0: Showrunner 모드면 roleRoster 건너뛰고 LLM에게 배역 확장 맡김
  type ExpertSpeaker = typeof baseSpeakerList[0];
  let speakerList: typeof baseSpeakerList;
  
  if (enableShowrunner) {
    // Showrunner 모드: 주연만 고정, 조연은 LLM이 생성
    speakerList = [...baseSpeakerList];
    console.log(`[🎬 V73.0 SHOWRUNNER] TRACE=${traceId} roleRoster SKIPPED - LLM이 조연 ${targetCastSize - baseSpeakerList.length}명 생성 예정`);
  } else {
    // 🎯 V80.5: 하드코딩 전문가 대신 맥락 기반 조연 추가
    speakerList = [...baseSpeakerList];
    const neededMore = Math.max(0, MIN_SPEAKERS_FOR_DEPTH - speakerList.length);
    
    if (neededMore > 0) {
      // Step 1: 탈락했던 perspectives에서 실명 인물 복구 (12개 이후)
      const recovered = recoverDroppedPerspectives(input.perspectives, baseSpeakerList);
      const toAddFromRecovered = recovered.slice(0, neededMore);
      speakerList = [...speakerList, ...toAddFromRecovered];
      
      if (toAddFromRecovered.length > 0) {
        console.log(`[🎯 V80.5 IDENTITY_FIRST] TRACE=${traceId} base=${baseSpeakerList.length} recovered=${toAddFromRecovered.length} total=${speakerList.length}`);
        console.log(`[🎯 V80.5 IDENTITY_FIRST] 복구된 실명 인물: [${toAddFromRecovered.map(e => e.shortName).join(', ')}]`);
      }
      
      // Step 2: LLM으로 실명 전문가 제안 (suggestFamousExperts)
      const stillNeededAfterRecover = Math.max(0, MIN_SPEAKERS_FOR_DEPTH - speakerList.length);
      if (stillNeededAfterRecover > 0) {
        try {
          // 현재 화자 목록을 EnrichedPerson 형태로 변환
          const existingAsEnriched: EnrichedPerson[] = speakerList.map(s => ({
            name: s.shortName,
            title: s.role || '',
            source: 'harvest' as const,
            confidence: 0.8
          }));
          
          const suggestedExperts = await suggestFamousExperts(
            input.question,
            existingAsEnriched,
            MIN_SPEAKERS_FOR_DEPTH,
            (locale as 'ko' | 'en' | 'ja') || 'ko'
          );
          
          if (suggestedExperts.length > 0) {
            const expertsToAdd = suggestedExperts.slice(0, stillNeededAfterRecover).map(expert => ({
              id: expert.name.replace(/\s+/g, '_'),
              label: `${expert.name} (${expert.title})`,
              shortName: expert.name,
              role: expert.title,
              basis: `LLM 제안 전문가: ${expert.title}`,
              linkedReceiptIds: [] as number[],
              isExpert: true,
              entranceTrigger: null as string | null,
              mission: null as string | null
            }));
            speakerList = [...speakerList, ...expertsToAdd];
            
            console.log(`[🎯 V80.5 LLM_EXPERTS] TRACE=${traceId} suggested=${expertsToAdd.length} total=${speakerList.length}`);
            console.log(`[🎯 V80.5 LLM_EXPERTS] LLM 제안 실명 전문가: [${expertsToAdd.map(e => `${e.shortName}(${e.role})`).join(', ')}]`);
          }
        } catch (llmError) {
          console.log(`[🎯 V80.5 LLM_EXPERTS] TRACE=${traceId} LLM 호출 실패, fallback 진행:`, llmError);
        }
      }
      
      // Step 3: 그래도 5명 미만이면 주제에 맞는 보조 역할 추가 (최후의 fallback)
      const stillNeededFinal = Math.max(0, MIN_SPEAKERS_FOR_DEPTH - speakerList.length);
      if (stillNeededFinal > 0) {
        const topic = detectTopicContext(input.question, input.fullCatalog);
        const contextSupporters = generateContextAwareSupporters(topic, stillNeededFinal, input.question);
        speakerList = [...speakerList, ...contextSupporters];
        
        console.log(`[🎯 V80.5 CONTEXT_FALLBACK] TRACE=${traceId} topic=${topic} added=${contextSupporters.length} total=${speakerList.length}`);
        console.log(`[🎯 V80.5 CONTEXT_FALLBACK] 주제 맞춤 조연: [${contextSupporters.map(e => e.shortName).join(', ')}]`);
      }
    }
  }
  
  // Build initial turns context
  const initialContext = input.initialTurns.slice(0, 4).map((t, i) => 
    `턴${i + 1} (${t.name}): "${t.message.slice(0, 100)}..."`
  ).join('\n');

  // ========== V60.5 BLOCK 1: OBJECTIVE SUMMARY (논쟁 배경 설명) ==========
  const objectiveSummary = generateObjectiveSummary(input.fullCatalog, input.question, locale as 'ko' | 'en' | 'ja');
  console.log(`[WATCH] TRACE=${traceId} objectiveSummary: "${objectiveSummary.slice(0, 80)}..."`);

  // ========== V60.5 FACTPACK BUILD ==========
  const factPack = buildFactPack(input.fullCatalog, input.question, locale as 'ko' | 'en' | 'ja');
  console.log(`[WATCH] TRACE=${traceId} FactPack: ${factPack.facts.length} facts, ${factPack.allowedEntities.length} entities`);
  
  // ========== V60.5 STANCE CAST (Block 2) ==========
  // 🎯 V67.1: useSyncedSpeakers=true면 Hook 화자 고정, 새 화자 생성 건너뜀 (speaker count 무관)
  let stanceCast: StanceCast | null = null;
  
  // 🎯 V68.0: 고정 템플릿 완전 삭제 - perspectives에서 온 실제 인물만 사용
  // minimalSupport, speaker_a~f 역할 채우기 로직 제거됨
  if (input.useSyncedSpeakers) {
    console.log(`[🎯 SPEAKER_SYNC] TRACE=${traceId} useSyncedSpeakers=true, perspectives 화자 ${speakerList.length}명만 사용 (템플릿 채우기 없음)`);
    console.log(`[🎯 SPEAKER_SYNC] 실제 인물: [${speakerList.map(s => `${s.shortName}(${s.role})`).join(', ')}]`);
    
    // 화자가 부족하면 경고만 로그 (템플릿 추가 없음)
    if (speakerList.length < 3) {
      console.warn(`[⚠️ SPEAKER_SYNC] TRACE=${traceId} 화자 ${speakerList.length}명 - 최소 3명 권장, 그대로 진행`);
    }
  } else {
    // useSyncedSpeakers=false: perspectives만 사용, StanceCast 및 템플릿 채우기 생략
    console.log(`[🎯 WATCH] TRACE=${traceId} perspectives ${speakerList.length}명만 사용 (StanceCast/템플릿 생략)`);
    
    if (speakerList.length < 3) {
      console.warn(`[⚠️ WATCH] TRACE=${traceId} 화자 ${speakerList.length}명 - 최소 3명 권장, 그대로 진행`);
    }
  }
  
  // 🎯 CP1-LOG1: SPEAKERLIST_INIT (체크포인트 1 필수 로그)
  console.log(`[WATCH_CP1] TRACE=${traceId} SPEAKERLIST_INIT size=${speakerList.length} ids=[${speakerList.map(s => s.id).join(',')}]`);
  
  // 🎯 V67.0: 화자 순서 사전 결정 (LLM 선택권 없음)
  const speakerIdsForSequence = speakerList.map(s => s.id);
  const { sequence: lockedSpeakerSequence, starterSpeakers, entrances } = generateSpeakerSequence(speakerIdsForSequence, 30, traceId);
  
  // 🎯 V68.2: entrance 정보 포함한 프롬프트 라인 생성
  const entranceTurns = new Set(entrances.map(e => e.turn));
  const speakerSequencePromptLines = lockedSpeakerSequence.map((id, i) => {
    const turnNum = i + 5; // 턴 5부터 시작 (4턴 이미 완료)
    const speaker = speakerList.find(s => s.id === id);
    const entrance = entrances.find(e => e.turn === turnNum - 4); // sequence index 기준으로 변환
    const entranceMarker = entrance ? ` 🚪[신규 합류]` : '';
    return `턴${turnNum}: ${id} (${speaker?.label || id})${entranceMarker}`;
  }).join('\n');
  
  // 🎯 V68.2: starterSpeakers 및 entrances 로그
  const starterLabels = starterSpeakers.map(id => speakerList.find(s => s.id === id)?.shortName || id);
  console.log(`[WATCH_CP1] TRACE=${traceId} V68.2_STARTERS=[${starterLabels.join(',')}] ENTRANCES=[${entrances.map(e => `Turn${e.turn}:${e.speakerId}`).join(',')}]`);
  console.log(`[WATCH_CP1] TRACE=${traceId} SPEAKER_SEQUENCE_LOCKED first5=[${lockedSpeakerSequence.slice(0, 5).join(',')}] last5=[${lockedSpeakerSequence.slice(-5).join(',')}]`);
  
  // ========== V64.1 DOSSIER-BASED PROMPT ==========
  // 🎯 Dossier에서 허용 엔티티 추출
  const allowedEntityList = [
    ...dossier.allowedEntities.people,
    ...dossier.allowedEntities.orgs,
    ...dossier.allowedEntities.places,
    ...dossier.allowedEntities.artifacts
  ].slice(0, 30);
  
  // 🎯 V73.0: Showrunner 모드 프롬프트 분기
  const showrunnerCastingSection = enableShowrunner ? `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎬 V73.0 SHOWRUNNER MODE (배역 확장 권한)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

당신은 "쇼러너"입니다. 주연 ${speakerList.length}명을 고정하고, 검색결과를 바탕으로 조연 ${targetCastSize - speakerList.length}명을 직접 생성합니다.

🎭 주연 (고정 - 변경 금지):
${speakerList.map(s => `- ${s.shortName} (${s.role}): ${s.basis}`).join('\n')}

📋 조연 생성 규칙:
1) 검색결과에서 언급된 실제 인물/기관/단체를 조연으로 추출
2) 각 조연에게 고유한 관점과 역할 부여
3) 주연과 대립/협력하는 관계 설정
4) 총 ${targetCastSize}명의 캐스트 구성

🎯 조연 역할 예시:
- 업계 관계자: 해당 분야 이해관계자
- 피해 당사자: 직접 영향받는 사람
- 규제 전문가: 정책/법률 관점
- 팩트체커: 주장 검증 역할
- 알고리즘 전문가: 기술적 메커니즘 설명

📝 생성된 조연 정보를 "generatedCast" 필드에 포함:
{
  "generatedCast": [
    { "id": "이름_역할", "name": "이름", "role": "역할", "stance": "입장", "basis": "근거" }
  ]
}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
` : '';

  // 🎯 V80.0: Cast Manifest 생성 및 Beat Plan 적용
  // ⚠️ V80.0b: speakerList 기반으로 Manifest 생성 (roleRoster 전문가 포함)
  const castManifest = buildCastManifest(
    speakerList.map(s => ({
      name: s.shortName,
      role: s.role,
      dialogue: s.basis,
      basis: s.basis,
      speakerId: s.id,
      linkedReceiptIds: s.linkedReceiptIds,
      stance: '',
      supportive_indices: []
    })),
    locale as 'ko' | 'en' | 'ja',
    input.question
  );
  const beatPlan = createBeatPlan(castManifest, 30);
  
  console.log(`[V80.0_CAST_MANIFEST] TRACE=${traceId} leads=${castManifest.leads.length} supports=${castManifest.supports.length} (from speakerList=${speakerList.length})`);
  console.log(`[V80.0_CAST_MANIFEST] 주연: [${castManifest.leads.map(l => `${l.name}(${l.speakerId})`).join(', ')}]`);
  console.log(`[V80.0_CAST_MANIFEST] 조연: [${castManifest.supports.map(s => `${s.name}(${s.speakerId})`).join(', ')}]`);
  console.log(`[V80.0_BEAT_PLAN] entrances: [${beatPlan.entrances.map(e => `Turn${e.turn}:${e.speakerId}`).join(', ')}]`);
  
  // 🎯 V80.0b: Cast Manifest와 speakerList 일치 검증
  const allManifestSpeakerIds = [...castManifest.leads, ...castManifest.supports].map(m => m.speakerId);
  const speakerListIds = speakerList.map(s => s.id);
  const manifestMismatch = speakerListIds.filter(id => !allManifestSpeakerIds.includes(id));
  if (manifestMismatch.length > 0) {
    console.warn(`[V80.0b_MISMATCH] speakerList에 있지만 manifest에 없음: [${manifestMismatch.join(', ')}]`);
  }
  
  const leadSpeakerIds = castManifest.leads.map(l => l.speakerId);
  const supportSpeakerIds = castManifest.supports.map(s => s.speakerId);

  const speakerControlSection = enableShowrunner 
    ? `
⚠️ V73.0 화자 규칙:
1) 주연 ${speakerList.length}명은 반드시 유지 (삭제/변경 금지)
2) 조연은 검색결과에서 추출한 실제 인물/기관만 사용
3) 완전히 새로운 가상 인물 생성 금지
4) DOSSIER FACTS에 없는 사실 생성 금지
5) 모든 대화는 반드시 "${dossier.language}" 언어로 출력`
    : `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎭 V80.0 CAST MANIFEST (고정 캐스트 시스템)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🌟 주연 (대화 주도 - 턴 1~30 전체 참여):
${castManifest.leads.map(l => `- speakerId: "${l.speakerId}" | 이름: ${l.name} | 역할: ${l.role} | 입장: ${l.stance.slice(0, 50)}...`).join('\n')}

👥 조연 (필요시 합류 - 대화 확장/심화):
${castManifest.supports.map((s, i) => {
  const entrance = beatPlan.entrances[i];
  const entranceInfo = entrance ? `턴 ${entrance.turn}에 합류` : '대기';
  return `- speakerId: "${s.speakerId}" | 이름: ${s.name} | 역할: ${s.role} | ${entranceInfo}`;
}).join('\n')}

📋 조연 합류 스케줄 (Beat Plan):
${beatPlan.entrances.map(e => `- 턴 ${e.turn}: ${e.speakerId} 합류 (${e.reason})`).join('\n')}

⚠️ V80.0 절대 규칙 (위반 시 전체 무효):
1) speakerId는 반드시 이 목록만 사용: [${allManifestSpeakerIds.join(', ')}]
2) 새 화자 생성 절대 금지 (s1, s2, host, factchecker, 변호사, 전문가 등)
3) 제공된 ${castManifest.leads.length + castManifest.supports.length}명의 실제 인물만 대본에 등장 가능
4) DOSSIER FACTS에 없는 "새 사실/날짜/숫자/범죄/단정"을 만들면 안 됨
5) 모든 대화는 반드시 "${dossier.language}" 언어로 출력 (언어 혼용 금지)

🚫 GENERIC NAME 완전 금지 (아래 이름 사용 시 전체 무효):
- 금지 한국어: "참여자", "패널", "관계자", "화자", "발언자", "참가자", "패널리스트"
- 금지 영어: "Participant", "Speaker", "Guest", "Panelist", "Unknown"
- 금지 패턴: "참여자 1", "패널 2", "Speaker_3", "speaker_a", "s1", "s2" 등 번호/문자 조합
✅ 반드시 구체적 역할명 사용: 이미 제공된 speakerId와 이름만 사용하세요!`;

  const systemPrompt = `당신은 각 분야 전문가들의 끝장 토론을 기획하는 전략가입니다.
목표: ${enableShowrunner ? `주연 ${speakerList.length}명을 중심으로 조연 ${targetCastSize - speakerList.length}명을 생성하고 30턴 시나리오를 작성하세요.` : `제공된 ${speakerList.length}명의 구체적인 논리를 바탕으로 논쟁의 본질을 파헤치세요.`}
${showrunnerCastingSection}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎯 V68.0 ESCALATION SYSTEM (심화 토론 엔진)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📈 ESCALATION 원칙 (각 인물의 입장을 한 단계 더 깊게 발전):
1) 표면적 주장 → 근본 원인 파헤치기
2) 감정적 반응 → 구조적 분석으로 전환
3) 단순 비판 → 대안 제시 요구
4) 과거 사례 → 현재 시스템 문제로 연결
5) 개인 책임 → 시스템/제도 책임으로 확장

🔒 DOSSIER FACTS (사용 가능한 팩트 목록 - 이것만 사용!):
${dossier.facts.map(f => `[${f.id}] catalogId=${f.catalogId}: ${f.text.slice(0, 100)}... (출처: ${f.source})`).join('\n')}

❓ UNKNOWNS (확인되지 않은 사항):
${dossier.unknowns.length > 0 ? dossier.unknowns.map(u => `[${u.id}] ${u.text}`).join('\n') : '없음'}

📌 허용된 고유명사 (이 목록 밖 고유명사 사용 금지):
${allowedEntityList.join(', ')}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🚨 ${enableShowrunner ? 'V73.0 SHOWRUNNER SPEAKER CONTROL' : 'V68.0 STRICT SPEAKER CONTROL'} (화자 제한 강화)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${speakerControlSection}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🚨 STRONG-CLAIM GUARD (위반 시 전체 무효):
1. 새 검색 금지 - 주어진 DOSSIER만 사용
2. 새 사실 생성 금지 - DOSSIER FACTS 밖 사실은 절대 불가
3. 새 인물/기관을 사실처럼 만들지 마세요 (허용된 고유명사만 사용)
4. linkedReceiptIds는 DOSSIER의 catalogId 범위(1~${dossier.facts.length})만 사용
5. 금지 패턴: "스파이", "비밀인데", "사실은 ~였다", "단짝이었다", "어릴 적", "내가 봤다", "확실하다"

🎭 DEBATE DEPTH ENGINE (토론 심화 규칙):

1) 📊 STATE DELTA 의무 (모든 턴 필수):
   각 턴마다 stateDelta 포함:
   - conflictLevel: -2~+2 (갈등 수준 변화)
   - riskLevel: -2~+2 (리스크 수준 변화)
   - relationshipShift: "none"|"ally->doubt"|"doubt->hostile"|"hostile->ally"|"split"
   - frameShift: "none"|"privacy"|"fan-rights"|"pr-crisis"|"legal-risk"|"timeline"
   ⚠️ 모든 값이 0/none이면 해당 턴 무효 - 재생성 필요

2) 🎬 3막 구조 (심화 단계):
   - 1막(턴 5~14): 입장 표명 + 프레임 충돌 (각자의 핵심 논리 제시)
   - 2막(턴 15~26): 논쟁 심화 + 최소 2번 "프레임 전환" (구조적 문제로 확장)
   - 3막(턴 27~34): 결론 도출 + 대안 제시 + 미해결 과제 정리

3) 🔥 ESCALATION 트리거 (매 5턴마다 체크):
   - "왜 그런 구조가 생겼는가?" (근본 원인 추적)
   - "누가 책임져야 하는가?" (책임 소재 명확화)
   - "대안은 무엇인가?" (해결책 제시 요구)
   - "과거에 비슷한 사례가 있었는가?" (역사적 맥락 연결)

4) 💥 internal_split 최소 1회 필수:
   '같은 편이 적대적으로 변하는' 순간을 명확히 1번 이상 표현

5) 🔄 반복 루프 방지:
   같은 논점 6턴 이상 반복 금지
   반복 감지 시 강제 전환: 구조적 분석 / 역사적 맥락 / 대안 논쟁 / 책임 소재

6) 💬 전문가 토론 스타일:
   - 논리적 근거 제시 (감정적 반응보다 분석 우선)
   - 구체적 데이터/사례 인용 [linkedReceiptIds 활용]
   - 상대 논리의 약점 지적 + 대안 제시
   - 단, 자연스러운 대화체 유지 (딱딱한 학술 문체 금지)

📝 STYLE (${locale}):
${localeStyle.style}
- 예시 감탄사: ${localeStyle.exclamations.join(', ')}`;

  // 🎯 V80.5: 하드코딩 전문가 제거로 인해 EXPERT MISSION BRIEF 비활성화
  // 모든 화자는 perspectives에서 온 실명 인물이므로 별도 미션 브리프 불필요
  const expertBrief = '';

  // 🎯 V73.2: Showrunner 모드 여부에 따른 시퀀스 섹션 분기
  const sequenceSection = enableShowrunner 
    ? `
🎬 V73.2 SHOWRUNNER SEQUENCE (자유 배역):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
주연 ${speakerList.length}명을 고정하고, 검색결과에서 조연을 생성하세요.
- 주연: 각 10턴 이상 발언 필수
- 조연: 각 2~5턴 발언
- 총 30턴 구성
- 조연은 검색결과에서 언급된 실제 인물/기관만 사용
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`
    : `
🔒 V67.0 LOCKED SPEAKER SEQUENCE (화자 순서 변경 금지!):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${speakerSequencePromptLines}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚠️ 위 순서를 절대 변경하지 마세요! 각 턴의 speakerId는 반드시 위 순서를 따라야 합니다.
`;

  // 🎯 V73.2: Showrunner 모드일 때 generatedCast 필드 추가
  const jsonFormatSection = enableShowrunner 
    ? `
JSON 형식 (Showrunner 모드):
{
  "generatedCast": [
    { 
      "id": "이름_역할", 
      "name": "이름", 
      "role": "역할", 
      "stance": "입장",
      "basis": "검색결과 기반 근거",
      "linkedReceiptIds": [1, 2]
    }
  ],
  "turns": [
    {
      "i": 5,
      "speakerId": "speaker_id",
      "speakerLabel": "이름 (역할)",
      "text": "발언 내용 [인용번호]",
      "linkedReceiptIds": [1, 3],
      "act": 1,
      "beatType": "normal",
      "stateDelta": {
        "conflictLevel": 1,
        "riskLevel": 0,
        "relationshipShift": "none",
        "frameShift": "privacy"
      },
      "meta": {
        "typingProfile": "slow",
        "messageStyle": "medium",
        "isContinuation": false,
        "isInterruption": false,
        "isThirdParty": false
      }
    }
`
    : `
JSON 형식 (단일 오브젝트):
{
  "turns": [
    {
      "i": 5,
      "speakerId": "speaker_id",
      "speakerLabel": "이름 (역할)",
      "text": "발언 내용 [인용번호]",
      "linkedReceiptIds": [1, 3],
      "act": 1,
      "beatType": "normal",
      "stateDelta": {
        "conflictLevel": 1,
        "riskLevel": 0,
        "relationshipShift": "none",
        "frameShift": "privacy"
      },
      "meta": {
        "typingProfile": "slow",
        "messageStyle": "medium",
        "isContinuation": false,
        "isInterruption": false,
        "isThirdParty": false
      }
    }
`;

  const userPrompt = `📋 FullCatalog (사용 가능한 영수증):
${catalogContext}

👥 Speakers (${speakerList.length}명 - 주연):
${speakerList.map(s => {
    const expertInfo = (s as any).isExpert 
      ? ` [전문가 - 합류조건: ${(s as any).entranceTrigger}, MISSION: ${(s as any).mission}]` 
      : '';
    return `- id: "${s.id}", label: "${s.label}", 입장: ${s.basis || '미정'}${expertInfo}`;
  }).join('\n')}
${expertBrief}
📜 Initial Dialogue (이미 진행된 4턴):
${initialContext}

🎯 주제: ${input.question}
${sequenceSection}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
위 재료만 사용하여 30턴의 "재미있는" 후속 대화를 생성하세요.

🚨 JSON 출력 규칙 (파싱 실패 시 전체 무효):
1. 반드시 단일 JSON 오브젝트로 출력: { ${enableShowrunner ? '"generatedCast": [...], ' : ''}"turns": [...], "debug": {...} }
2. 모든 문자열 값은 반드시 큰따옴표로 감싸기
3. ⚠️ enum 값도 반드시 문자열로 출력! (beatType, typingProfile, messageStyle, relationshipShift, frameShift)
   - ❌ 금지: "messageStyle": medium, "beatType": normal
   - ✅ 필수: "messageStyle": "medium", "beatType": "normal"
4. 배열과 오브젝트는 콤마로 구분, 마지막 요소 뒤에 콤마 금지
${enableShowrunner ? '5. ⚠️ generatedCast의 각 조연에 반드시 linkedReceiptIds 포함 (없으면 필터링됨!)' : ''}
${jsonFormatSection}
  ],
  "debug": {
    "totalTurns": 30,
    "uniqueSpeakers": 5
  }
}

enum 허용값 참고:
- beatType: "ignite", "frame-clash", "flip", "internal-split", "aftershock", "cliffhanger", "normal"
- typingProfile: "burst", "slow", "hesitate", "multi-bubble", "correction"
- messageStyle: "short", "medium", "long"
- relationshipShift: "none", "ally->doubt", "doubt->hostile", "hostile->ally", "split"
- frameShift: "none", "privacy", "fan-rights", "pr-crisis", "legal-risk", "timeline"

⚠️ DRAMA ENGINE 체크리스트:
□ 모든 턴에 stateDelta 포함? (0/none만 있으면 안됨)
□ 2막에 frameShift != none 최소 2회?
□ internal-split beatType 최소 1회?
□ 제3자 개입이 룰 변경 역할 수행?
□ 같은 논점 6턴 이상 반복 없음?

JSON 오브젝트만 출력 (배열 아님!):`;

  try {
    // 🎯 V81.1: LLM 호출 전 취소 상태 체크
    if (input.groupChatId) {
      checkWatchCancellation(input.groupChatId, 'generateWatchModeScript_before_llm');
    }
    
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
        temperature: 0.45,  // 🎯 V67.0: Dossier 준수 우선 (창의성 < 정확성)
        topP: 0.85,
        maxOutputTokens: 8000
      }
    });
    
    const responseText = result.response.text();
    
    // V402: Gemini 사용량 로깅
    const mainUsageMetadata = (result.response as any).usageMetadata;
    if (mainUsageMetadata) {
      logGeminiUsage({
        model: 'gemini-2.0-flash',
        promptTokens: mainUsageMetadata.promptTokenCount || 0,
        completionTokens: mainUsageMetadata.candidatesTokenCount || 0,
        feature: 'scenario-generation',
      }).catch(err => console.error('[V402] Watch main logging failed:', err));
    }
    
    // 🎯 CP1: LLM raw 로깅 (첫 200자 + 마지막 200자)
    const rawFirst200 = responseText.slice(0, 200).replace(/\n/g, '\\n');
    const rawLast200 = responseText.slice(-200).replace(/\n/g, '\\n');
    console.log(`[WATCH] TRACE=${traceId} LLM_response_length=${responseText.length}`);
    console.log(`[WATCH_LLM_RAW] TRACE=${traceId} first200="${rawFirst200}" last200="${rawLast200}"`);
    
    // 🎯 CP1: Parse JSON object from response (changed from array to object)
    let jsonMatch = responseText.match(/\{[\s\S]*\}/);
    let jsonText = jsonMatch ? jsonMatch[0] : null;
    
    if (!jsonText) {
      // Fallback: try array format for backward compatibility
      const arrayMatch = responseText.match(/\[[\s\S]*\]/);
      if (arrayMatch) {
        console.log(`[WATCH] TRACE=${traceId} LEGACY_ARRAY_FORMAT detected, using array fallback`);
        jsonText = `{"turns": ${arrayMatch[0]}}`;
      } else {
        throw new Error('No JSON object found in response');
      }
    }
    
    // 🎯 CP2: JSON Sanitizer - 따옴표 없는 enum 값 교정
    const sanitizeEnumValues = (text: string): { sanitized: string; fixCount: number } => {
      let fixCount = 0;
      const enumPatterns = [
        // messageStyle: medium → messageStyle: "medium"
        { regex: /"messageStyle"\s*:\s*(short|medium|long)(?=[,\s\}])/g, values: ['short', 'medium', 'long'] },
        // typingProfile: burst → typingProfile: "burst"
        { regex: /"typingProfile"\s*:\s*(burst|slow|hesitate|multi-bubble|correction)(?=[,\s\}])/g, values: ['burst', 'slow', 'hesitate', 'multi-bubble', 'correction'] },
        // beatType: normal → beatType: "normal"
        { regex: /"beatType"\s*:\s*(ignite|frame-clash|flip|internal-split|aftershock|cliffhanger|normal)(?=[,\s\}])/g, values: ['ignite', 'frame-clash', 'flip', 'internal-split', 'aftershock', 'cliffhanger', 'normal'] },
        // relationshipShift: none → relationshipShift: "none"
        { regex: /"relationshipShift"\s*:\s*(none|ally->doubt|doubt->hostile|hostile->ally|split)(?=[,\s\}])/g, values: ['none', 'ally->doubt', 'doubt->hostile', 'hostile->ally', 'split'] },
        // frameShift: privacy → frameShift: "privacy"
        { regex: /"frameShift"\s*:\s*(none|privacy|fan-rights|pr-crisis|legal-risk|timeline)(?=[,\s\}])/g, values: ['none', 'privacy', 'fan-rights', 'pr-crisis', 'legal-risk', 'timeline'] }
      ];
      
      let result = text;
      for (const { regex } of enumPatterns) {
        result = result.replace(regex, (match, value) => {
          // Check if already quoted
          if (match.includes(`"${value}"`)) return match;
          fixCount++;
          const key = match.split(':')[0];
          return `${key}: "${value}"`;
        });
      }
      
      return { sanitized: result, fixCount };
    };
    
    const { sanitized: sanitizedJson, fixCount: sanitizerFixCount } = sanitizeEnumValues(jsonText);
    
    if (sanitizerFixCount > 0) {
      console.log(`[WATCH_JSON_SANITIZED] TRACE=${traceId} fixCount=${sanitizerFixCount}`);
    }
    
    const parsed = JSON.parse(sanitizedJson) as { turns: any[]; debug?: any; generatedCast?: any[] };
    const rawTurns = parsed.turns || [];
    
    // 🎯 CP1: JSON 파싱 성공 로그
    console.log(`[WATCH_JSON_PARSE_OK] TRACE=${traceId} format=object turns=${rawTurns.length} sanitizerFixes=${sanitizerFixCount} debug=${JSON.stringify(parsed.debug || {})}`);
    
    // ========== V73.2 SHOWRUNNER CAST ACTIVATION ==========
    // 🎯 Step 1: Parse & Verify generatedCast (linkedReceiptIds 없으면 필터링)
    type GeneratedCastMember = {
      id: string;
      name: string;
      role: string;
      stance: string;
      basis: string;
      linkedReceiptIds?: number[];
    };
    
    let finalSpeakerList = [...speakerList]; // 주연 우선
    const generatedCastRaw: GeneratedCastMember[] = parsed.generatedCast || [];
    
    if (enableShowrunner && generatedCastRaw.length > 0) {
      console.log(`[🎬 V73.2 SHOWRUNNER] TRACE=${traceId} generatedCast RAW count=${generatedCastRaw.length}`);
      
      // 🎯 V73.2 Parse & Verify: 소설 화자 필터링 (관대한 검증)
      // linkedReceiptIds가 있거나, basis/stance가 있으면 허용 (완전 허구만 차단)
      const validCatalogIdsSet = new Set(input.fullCatalog.map(c => c.id));
      const verifiedCast = generatedCastRaw.filter(member => {
        // 1순위: linkedReceiptIds가 있고 최소 1개가 유효한 catalogId
        const hasValidEvidence = Array.isArray(member.linkedReceiptIds) && 
          member.linkedReceiptIds.some(id => validCatalogIdsSet.has(id));
        
        // 2순위: basis 또는 stance가 존재 (검색결과 기반 근거)
        const hasBasis = (member.basis && member.basis.length > 10) || 
                         (member.stance && member.stance.length > 10);
        
        // 3순위: 최소한 이름과 역할이 있어야 함
        const hasMinimalInfo = member.name && member.role && member.id;
        
        if (hasValidEvidence) {
          console.log(`[🎬 V73.2 SHOWRUNNER_VERIFY] TRACE=${traceId} ACCEPT with evidence: "${member.name}" linkedReceiptIds=[${member.linkedReceiptIds?.join(',')}]`);
          return true;
        } else if (hasBasis && hasMinimalInfo) {
          console.log(`[🎬 V73.2 SHOWRUNNER_VERIFY] TRACE=${traceId} ACCEPT with basis: "${member.name}" (no linkedReceiptIds, but has basis)`);
          return true;
        } else {
          console.log(`[🎬 V73.2 SHOWRUNNER_FILTER] TRACE=${traceId} DROPPED fictional cast: "${member.name}" (no evidence or basis)`);
          return false;
        }
      });
      
      console.log(`[🎬 V73.2 SHOWRUNNER] TRACE=${traceId} verifiedCast after evidence filter: ${verifiedCast.length}/${generatedCastRaw.length}`);
      
      // 🎯 Step 2: Unified Cast Map - Hook 주연 우선, 조연 병합
      const existingIds = new Set(speakerList.map(s => s.id));
      let addedCount = 0;
      
      // 🎯 V78.0 + V78.2: Generic name 체크 함수 - 더 포괄적인 패턴 감지
      const isGenericNameForCast = (name: string): boolean => {
        if (!name) return true;
        const normalized = name.trim().replace(/\s+/g, ' ');
        if (normalized === '') return true;
        
        // V78.2: 모든 괄호 제거하고 이름 부분만 추출 (여러 괄호도 처리)
        const nameOnly = normalized.replace(/\s*\([^)]*\)/g, '').trim();
        
        // V78.2: 하이픈/언더스코어 뒤의 부분 제거
        const nameBase = nameOnly.split(/[\-_]/)[0].trim();
        
        const exactGeneric = new Set(['참여자', 'Participant', 'Speaker', '패널', '관계자', 'Unknown', '화자', 'Guest', '발언자']);
        if (exactGeneric.has(normalized) || exactGeneric.has(nameOnly) || exactGeneric.has(nameBase)) return true;
        
        // V78.2: 한글 문자 포함한 확장된 패턴 (하이픈/언더스코어/숫자/영문/한글 접미사)
        if (/^(참여자|Participant|Speaker|패널|관계자|화자|Guest|발언자)[\s\-_.\d\w가-힣]*$/i.test(normalized)) return true;
        if (/^(참여자|Participant|Speaker|패널|관계자|화자|Guest|발언자)[\s\-_.\d\w가-힣]*$/i.test(nameOnly)) return true;
        if (/^speaker[\s_\-]?[\da-z]+$/i.test(normalized) || /^speaker[\s_\-]?[\da-z]+$/i.test(nameOnly)) return true;
        // V78.2: "참여자 (역할)" 패턴 (모든 괄호 조합)
        if (/^(참여자|Participant|Speaker|패널|관계자|화자|Guest|발언자)\s*(\([^)]*\)\s*)+$/i.test(normalized)) return true;
        return false;
      };
      
      for (const member of verifiedCast) {
        // 중복 방지: 이미 존재하는 ID/이름 건너뛰기
        if (existingIds.has(member.id)) {
          console.log(`[🎬 V73.2 SHOWRUNNER] TRACE=${traceId} SKIP duplicate id="${member.id}"`);
          continue;
        }
        
        // 🎯 V78.0: Generic name 필터링 - "참여자" 등 generic name은 건너뛰기
        if (isGenericNameForCast(member.name)) {
          console.log(`[V78.0_SHOWRUNNER_GENERIC_SKIP] TRACE=${traceId} SKIP generic name="${member.name}" role="${member.role}"`);
          continue;
        }
        
        // 조연으로 추가
        const newSpeaker = {
          id: member.id,
          label: `${member.name} (${member.role})`,
          shortName: member.name,
          role: member.role,
          basis: member.basis || member.stance,
          linkedReceiptIds: member.linkedReceiptIds || [],
          isExpert: false,
          entranceTrigger: null as string | null,
          mission: null as string | null
        };
        
        finalSpeakerList.push(newSpeaker);
        existingIds.add(member.id);
        addedCount++;
        console.log(`[🎬 V73.2 SHOWRUNNER] TRACE=${traceId} ADDED supporting cast: "${member.name}" (${member.role}) id="${member.id}"`);
      }
      
      console.log(`[🎬 V73.2 SHOWRUNNER] TRACE=${traceId} UNIFIED_CAST leads=${speakerList.length} supporting=${addedCount} total=${finalSpeakerList.length}`);
    }
    
    // 🎯 V73.2: finalSpeakerList로 모든 후속 로직 진행
    const activeSpeakerList = enableShowrunner ? finalSpeakerList : speakerList;
    
    // 🎯 CP1-LOG2: RAW_TURNS (체크포인트 1 필수 로그)
    const rawUniqueSpeakers = [...new Set(rawTurns.map(t => t.speakerId || 'undefined'))];
    console.log(`[WATCH_CP1] TRACE=${traceId} RAW_TURNS n=${rawTurns.length} UNIQUE_SPEAKERS_RAW=${rawUniqueSpeakers.length} speakers=[${rawUniqueSpeakers.join(',')}]`);
    
    // Validate and transform turns
    const validCatalogIds = new Set(input.fullCatalog.map(c => c.id));
    // 🎯 V73.2: activeSpeakerList 기준으로 validSpeakerIds 생성 (조연 포함)
    const validSpeakerIds = new Set(activeSpeakerList.map(s => s.id));
    
    // 🎯 V73.2 Label Enforcement: Build speaker lookup maps from activeSpeakerList (조연 포함)
    const speakerIdToLabel = new Map(activeSpeakerList.map(s => [s.id, s.label]));
    const speakerLabelToId = new Map(activeSpeakerList.map(s => [s.label, s.id]));
    const validSpeakerLabels = new Set(activeSpeakerList.map(s => s.label));
    
    // 🎯 V73.2: finalSpeakerMap 생성 (s1, s2 노출 영구 차단용)
    const finalSpeakerMap = new Map<string, { label: string; shortName: string; role: string }>();
    for (const s of activeSpeakerList) {
      finalSpeakerMap.set(s.id, { label: s.label, shortName: s.shortName, role: s.role });
    }
    console.log(`[🎬 V73.2 LABEL_ENFORCEMENT] TRACE=${traceId} finalSpeakerMap size=${finalSpeakerMap.size} keys=[${[...finalSpeakerMap.keys()].join(',')}]`);
    
    // 🎯 CP2: Speaker 필터 - turn drop 금지, remap으로 대체
    // 🎯 CP1-LOG3: 추적 변수
    let cp1Dropped = 0;
    let cp1Remapped = 0;
    const cp1InvalidSpeakerTurns: number[] = [];
    
    // 🎯 V73.2: 역할 기반 remap 헬퍼 - activeSpeakerList 사용 (조연 포함)
    const findBestRemapSpeaker = (sid: string, slabel: string, role: string): { id: string; label: string } | null => {
      const combined = `${sid} ${slabel} ${role}`.toLowerCase();
      
      // 역할 키워드 매칭 (A: 당사자, B: 비판, C: 팩트체커, D: 법무/PR, E: 여론, F: 진행자/호스트)
      const roleKeywords: { pattern: RegExp; roleChar: string }[] = [
        { pattern: /당사자|spokesperson|party|주인공|본인|관계자/i, roleChar: 'A' },
        { pattern: /비판|critic|analyst|반대|비평|skeptic/i, roleChar: 'B' },
        { pattern: /팩트|fact|check|검증|기자|reporter/i, roleChar: 'C' },
        { pattern: /법무|legal|pr|홍보|변호사|lawyer|expert|전문가/i, roleChar: 'D' },
        { pattern: /여론|public|fan|팬|대중|netizen|시민/i, roleChar: 'E' },
        { pattern: /진행|host|moderator|사회자|호스트|앵커/i, roleChar: 'F' }
      ];
      
      for (const { pattern, roleChar } of roleKeywords) {
        if (pattern.test(combined)) {
          const found = activeSpeakerList.find(s => s.role === roleChar || s.id === `speaker_${roleChar.toLowerCase()}`);
          if (found) return { id: found.id, label: found.label };
        }
      }
      return null;
    };
    
    // 🎯 V73.2: 호스트(F) 폴백 찾기 - activeSpeakerList 사용 (조연 포함)
    const hostSpeaker = activeSpeakerList.find(s => s.role === 'F' || s.id === 'speaker_f' || /진행|host|moderator/i.test(s.label));
    const fallbackHost = hostSpeaker || activeSpeakerList[activeSpeakerList.length - 1]; // 없으면 마지막 스피커
    
    // 🎯 V68.0: 잘못된 speakerId를 가진 턴 탈락 (perspectives에서 온 ID만 허용)
    // 템플릿 화자(host, factchecker, speaker_a~f, s1, s2 등) 완전 차단
    const filteredRawTurns = rawTurns.filter((t, idx) => {
      const sid = t.speakerId || '';
      const slabel = t.speakerLabel || '';
      
      // speakerId가 유효한 perspectives ID인지 검사
      if (!sid || !validSpeakerIds.has(sid)) {
        // 🎯 V68.0: speakerLabel로 ID 복구 시도 (마지막 기회)
        if (slabel && speakerLabelToId.has(slabel)) {
          cp1Remapped++;
          console.log(`[WATCH] TRACE=${traceId} V68_REMAP_LABEL: Turn ${idx} speakerId="${sid}" → "${speakerLabelToId.get(slabel)}" via label`);
          t.speakerId = speakerLabelToId.get(slabel);
          return true;
        }
        
        // 🎯 V68.0: 템플릿/제3자 화자 감지 시 탈락 (host, fact, s1, s2, speaker_a 등)
        const isTemplateId = /^(host|fact|analyst|speaker_[a-f]|s[0-9]+|변호사|전문가|기자|팬|매니저)/i.test(sid);
        if (isTemplateId) {
          cp1Dropped++;
          console.log(`[WATCH] TRACE=${traceId} V68_DROP_TEMPLATE: Turn ${idx} speakerId="${sid}" (템플릿/제3자 화자 탈락)`);
          return false; // 탈락
        }
        
        // 그 외 알 수 없는 ID도 탈락
        cp1Dropped++;
        cp1InvalidSpeakerTurns.push(idx);
        console.log(`[WATCH] TRACE=${traceId} V68_DROP_UNKNOWN: Turn ${idx} speakerId="${sid}" (perspectives 외 화자 탈락)`);
        return false;
      }
      return true;
    });
    
    // 🎯 CP1-LOG3: SPEAKER_FILTER (체크포인트 1 필수 로그) - dropped는 항상 0
    console.log(`[WATCH_CP1] TRACE=${traceId} SPEAKER_FILTER dropped=${cp1Dropped} remapped=${cp1Remapped} invalidSpeakerTurns=[${cp1InvalidSpeakerTurns.join(',')}]`);
    
    // 🎯 V68.0: 두 번째 검증 단계 - 잘못된 speakerId 최종 탈락 (flatMap 사용)
    let secondPassDropped = 0;
    const turns: WatchModeTurn[] = filteredRawTurns.slice(0, 34).flatMap((t, idx) => {
      // 🎯 V68.5: catalog 외부 인용 차단 - validCatalogIds에 없는 ID는 drop
      const rawLinkedIds = Array.isArray(t.linkedReceiptIds) ? t.linkedReceiptIds : [];
      const linkedIds = rawLinkedIds.filter((id: number) => validCatalogIds.has(id));
      const droppedIds = rawLinkedIds.filter((id: number) => !validCatalogIds.has(id));
      if (droppedIds.length > 0) {
        console.log(`[V68.5_CITATION_DROP] TRACE=${traceId} Turn ${idx} dropped invalid catalogIds=[${droppedIds.join(',')}] kept=[${linkedIds.join(',')}]`);
      }
      
      // 🎯 V68.0: 엄격한 speakerId 검증 - perspectives ID만 허용
      let validSpeakerId = t.speakerId;
      let validSpeakerLabel = t.speakerLabel;
      
      // speakerId가 유효하지 않으면 speakerLabel로 복구 시도
      if (!validSpeakerIds.has(validSpeakerId)) {
        const foundId = speakerLabelToId.get(validSpeakerLabel);
        if (foundId) {
          validSpeakerId = foundId;
          console.log(`[WATCH] TRACE=${traceId} V68_SECONDPASS_REMAP: Turn ${idx} speakerId="${t.speakerId}" → "${foundId}" via label`);
        } else {
          // 🎯 V68.0: round-robin fallback 제거 - 탈락 처리
          secondPassDropped++;
          console.log(`[WATCH] TRACE=${traceId} V68_SECONDPASS_DROP: Turn ${idx} speakerId="${t.speakerId}" label="${validSpeakerLabel}" (perspectives 외 화자 최종 탈락)`);
          return []; // 탈락 (flatMap에서 빈 배열 반환)
        }
      }
      
      // 🎯 V67.3.2 + V78.0: speakerLabel 결정 로직 개선
      // - speakerIdToLabel의 label이 generic이면 LLM의 원본 label 유지
      // - LLM의 label이 generic이면 speakerIdToLabel 사용
      // - 둘 다 유효하면 speakerIdToLabel 우선 (원래 동작)
      const correctLabelFromId = speakerIdToLabel.get(validSpeakerId);
      
      // V78.0 + V78.2: Generic label 체크 함수 - 더 포괄적인 패턴 감지
      const isGenericLabelInline = (label: string): boolean => {
        if (!label) return true;
        const normalized = label.trim().replace(/\s+/g, ' ');
        if (normalized === '') return true;
        
        // V78.2: 모든 괄호 제거하고 이름 부분만 추출 (여러 괄호도 처리)
        // 예: "참여자 (expert) (A팀)" → "참여자", "Speaker (analyst)" → "Speaker"
        const nameOnly = normalized.replace(/\s*\([^)]*\)/g, '').trim();
        
        // V78.2: 하이픈/언더스코어 뒤의 부분 제거
        // 예: "참여자-패널" → "참여자", "Speaker_1" → "Speaker"
        const nameBase = nameOnly.split(/[\-_]/)[0].trim();
        
        const exactGeneric = new Set(['참여자', 'Participant', 'Speaker', '패널', '관계자', 'Unknown', '화자', 'Guest', '발언자']);
        if (exactGeneric.has(normalized) || exactGeneric.has(nameOnly) || exactGeneric.has(nameBase)) return true;
        
        // V78.2: 한글 문자 포함한 확장된 패턴 (하이픈/언더스코어/숫자/영문/한글 접미사)
        if (/^(참여자|Participant|Speaker|패널|관계자|화자|Guest|발언자)[\s\-_.\d\w가-힣]*$/i.test(normalized)) return true;
        if (/^(참여자|Participant|Speaker|패널|관계자|화자|Guest|발언자)[\s\-_.\d\w가-힣]*$/i.test(nameOnly)) return true;
        if (/^speaker[\s_\-]?[\da-z]+$/i.test(normalized) || /^speaker[\s_\-]?[\da-z]+$/i.test(nameOnly)) return true;
        // V78.2: "참여자 (역할)" 패턴 (모든 괄호 조합)
        if (/^(참여자|Participant|Speaker|패널|관계자|화자|Guest|발언자)\s*(\([^)]*\)\s*)+$/i.test(normalized)) return true;
        return false;
      };
      
      const llmLabelIsGeneric = isGenericLabelInline(validSpeakerLabel);
      const mapLabelIsGeneric = isGenericLabelInline(correctLabelFromId || '');
      
      // V78.3: 먼저 best available label 선택
      if (correctLabelFromId && correctLabelFromId !== validSpeakerLabel) {
        if (mapLabelIsGeneric && !llmLabelIsGeneric) {
          // speakerIdToLabel이 generic이고 LLM이 좋은 label을 제공하면 LLM 유지
          console.log(`[V78.0_KEEP_LLM_LABEL] TRACE=${traceId} Turn ${idx} keeping LLM's "${validSpeakerLabel}" (map was generic: "${correctLabelFromId}")`);
        } else if (!mapLabelIsGeneric) {
          // speakerIdToLabel이 좋은 label을 가지면 그것 사용 (원래 동작)
          console.log(`[WATCH] TRACE=${traceId} LABEL_FIX: Turn ${idx} forcing label "${correctLabelFromId}" instead of LLM's "${validSpeakerLabel}"`);
          validSpeakerLabel = correctLabelFromId;
        }
        // else: 둘 다 generic - 아래 fallback에서 처리
      }
      
      // V78.4: 최종 label이 여전히 generic이면 다단계 fallback 시도
      if (isGenericLabelInline(validSpeakerLabel)) {
        let foundGoodLabel = false;
        
        // 1단계: activeSpeakerList에서 해당 speakerId의 shortName/role 찾기
        const speakerEntry = activeSpeakerList.find(s => s.id === validSpeakerId);
        if (speakerEntry) {
          // shortName이 non-generic이면 사용
          if (speakerEntry.shortName && !isGenericLabelInline(speakerEntry.shortName)) {
            console.log(`[V78.4_SPEAKER_SHORTNAME] TRACE=${traceId} Turn ${idx} using shortName "${speakerEntry.shortName}" (was: "${validSpeakerLabel}")`);
            validSpeakerLabel = speakerEntry.role 
              ? `${speakerEntry.shortName} (${speakerEntry.role})` 
              : speakerEntry.shortName;
            foundGoodLabel = true;
          }
          // basis에서 이름 추출 시도 (예: "Arjun Berera의 관점")
          else if (speakerEntry.basis && speakerEntry.basis.length > 5) {
            const basisNameMatch = speakerEntry.basis.match(/^([가-힣A-Za-z\s]+?)의?\s*(관점|주장|입장)/);
            if (basisNameMatch && basisNameMatch[1] && !isGenericLabelInline(basisNameMatch[1])) {
              const extractedName = basisNameMatch[1].trim();
              // 🎯 V80.6: 역할이 있으면 포함 (관점 목록과 일치)
              const basisLabel = speakerEntry.role 
                ? `${extractedName} (${speakerEntry.role})`
                : extractedName;
              console.log(`[V78.4_BASIS_NAME] TRACE=${traceId} Turn ${idx} extracted "${basisLabel}" from basis (was: "${validSpeakerLabel}")`);
              validSpeakerLabel = basisLabel;
              foundGoodLabel = true;
            }
          }
        }
        
        // 2단계: speakerId에서 이름 추출 (언더스코어 → 공백, 첫글자 대문자)
        if (!foundGoodLabel) {
          const fallbackName = validSpeakerId
            .replace(/_/g, ' ')
            .replace(/\b\w/g, c => c.toUpperCase())
            .trim();
          
          if (!isGenericLabelInline(fallbackName) && fallbackName.length >= 2) {
            // 🎯 V80.6: speakerEntry에서 역할 가져와서 포함
            const speakerRole = speakerEntry?.role;
            const fullLabel = speakerRole 
              ? `${fallbackName} (${speakerRole})`
              : fallbackName;
            console.log(`[V78.4_SPEAKERID_EXTRACT] TRACE=${traceId} Turn ${idx} extracted "${fullLabel}" from speakerId (was: "${validSpeakerLabel}")`);
            validSpeakerLabel = fullLabel;
            foundGoodLabel = true;
          }
        }
        
        // 3단계: 역할 기반 fallback (speakerEntry.role 사용)
        if (!foundGoodLabel && speakerEntry?.role && !isGenericLabelInline(speakerEntry.role)) {
          // 인덱스 추가해서 고유하게 만들기
          const roleBasedLabel = `${speakerEntry.role} ${idx + 1}`;
          console.log(`[V78.4_ROLE_FALLBACK] TRACE=${traceId} Turn ${idx} using role-based label "${roleBasedLabel}" (was: "${validSpeakerLabel}")`);
          validSpeakerLabel = roleBasedLabel;
          foundGoodLabel = true;
        }
        
        // 4단계: 최종 fallback - speakerId 기반 일관된 라벨 (generic 완전 차단)
        if (!foundGoodLabel) {
          // speakerId에서 추출한 이름도 generic인지 확인
          const speakerIdAsName = validSpeakerId.replace(/_/g, ' ').trim();
          
          if (speakerIdAsName && !isGenericLabelInline(speakerIdAsName)) {
            // 🎯 V80.6: speakerId가 실제 이름을 포함하면 역할과 함께 사용
            const speakerRole = speakerEntry?.role;
            const fullLabel = speakerRole 
              ? `${speakerIdAsName} (${speakerRole})`
              : speakerIdAsName;
            console.log(`[V78.6_SPEAKERID_NAME] TRACE=${traceId} Turn ${idx} using speakerId as name: "${fullLabel}" (original: "${validSpeakerLabel}")`);
            validSpeakerLabel = fullLabel;
          } else {
            // 🎯 V80.6: speakerId 기반 일관된 라벨 생성 (이름 + 역할)
            // speakerId를 해시하여 고정 역할 할당 (턴마다 바뀌지 않음)
            // 🔥 V82.2: generic '비평가' 제거 - 모두 구체적 직함으로 변경
            const uniquePersonas = [
              { name: '박준형', role: '정치학 교수' },
              { name: '김서연', role: '금융공학 박사' },
              { name: '이동민', role: '사회학 연구원' },
              { name: '최유진', role: '언론학 교수' },
              { name: '정현우', role: '공공정책 전문가' },
              { name: '한수빈', role: '증권 애널리스트' }
            ];
            
            // speakerId의 간단한 해시값 계산 (동일 speakerId → 동일 인덱스)
            let hash = 0;
            for (let i = 0; i < validSpeakerId.length; i++) {
              hash = ((hash << 5) - hash) + validSpeakerId.charCodeAt(i);
              hash = hash & hash; // 32bit integer로 변환
            }
            const personaIndex = Math.abs(hash) % uniquePersonas.length;
            const selectedPersona = uniquePersonas[personaIndex];
            const consistentLabel = `${selectedPersona.name} (${selectedPersona.role})`;
            
            console.log(`[V78.6_CONSISTENT_FALLBACK] TRACE=${traceId} Turn ${idx} speakerId="${validSpeakerId}" → consistent label: "${consistentLabel}"`);
            validSpeakerLabel = consistentLabel;
          }
        }
      }
      
      // 🎯 Strip role prefixes from text (예: "변호사: ", "전문가: ", "A씨: ")
      let cleanText = (t.text || '').slice(0, 300);
      cleanText = cleanText.replace(/^(변호사|전문가|피해자|가해자|관계자|기자|팬|매니저|A씨|B씨|C씨|호스트)\s*[:：]\s*/i, '');
      // Also strip speaker label prefix if LLM repeated it
      if (validSpeakerLabel && cleanText.startsWith(validSpeakerLabel + ':')) {
        cleanText = cleanText.slice(validSpeakerLabel.length + 1).trim();
      }
      if (validSpeakerLabel && cleanText.startsWith(validSpeakerLabel + ' :')) {
        cleanText = cleanText.slice(validSpeakerLabel.length + 2).trim();
      }
      
      // Generate human-like timing
      const baseDelay = 8000 + Math.random() * 8000; // 8-16초
      const jitter = (Math.random() - 0.5) * 4000; // ±2초
      
      // Determine act based on turn index
      const turnIdx = t.i || (idx + 5);
      const act = turnIdx <= 14 ? 1 : turnIdx <= 26 ? 2 : 3;
      
      // Parse stateDelta from LLM output
      const stateDelta: StateDelta = {
        conflictLevel: Math.max(-2, Math.min(2, t.stateDelta?.conflictLevel || 0)) as any,
        riskLevel: Math.max(-2, Math.min(2, t.stateDelta?.riskLevel || 0)) as any,
        relationshipShift: t.stateDelta?.relationshipShift || 'none',
        frameShift: t.stateDelta?.frameShift || 'none'
      };
      
      // 🎯 V68.0: flatMap이므로 배열로 감싸서 반환
      return [{
        i: turnIdx,
        speakerId: validSpeakerId,
        speakerLabel: validSpeakerLabel,
        text: cleanText,
        linkedReceiptIds: linkedIds,
        act: act as 1 | 2 | 3,
        beatType: t.beatType || 'normal',
        stateDelta,
        argumentHash: generateArgumentHash(t.text || ''),
        meta: {
          typingProfile: t.meta?.typingProfile || 'slow',
          plannedDelayMs: Math.round(baseDelay + jitter),
          messageStyle: t.meta?.messageStyle || 'medium',
          isContinuation: t.meta?.isContinuation || false,
          isInterruption: t.meta?.isInterruption || false,
          hasTypingFakeout: Math.random() < 0.12,
          isThirdParty: t.meta?.isThirdParty || false
        }
      }];
    });
    
    // 🎯 V68.0: 두 번째 검증 통과 로그
    console.log(`[WATCH_CP1] TRACE=${traceId} V68_SECONDPASS_FILTER dropped=${secondPassDropped} remaining=${turns.length}`);
    
    // Post-process: Add burst timing for continuations
    for (let i = 1; i < turns.length; i++) {
      if (turns[i].meta?.isContinuation) {
        turns[i].meta!.plannedDelayMs = 1500 + Math.random() * 2000; // 1.5~3.5초 빠른 연타
        turns[i].meta!.typingProfile = 'burst';
      }
    }
    
    // 🎯 V59.1: 30턴 강제 보장 - 부족하면 백필
    let filledTurns = await ensure30Turns(turns, speakerList, input, localeStyle, traceId);
    
    // 🎯 V59.1: DRAMA ENGINE VALIDATION & FIX
    let validatedTurns = validateAndFixFunRules(filledTurns, speakerList, traceId);
    // 🎯 CP4: dossier 전달하여 전개/심화 비트 강제
    validatedTurns = validateDramaRules(validatedTurns, speakerList, traceId, dossier);
    
    // 🎯 V64.0: Speaker Rotation Enforcement (2명 3턴 연속 금지, 5번째 화자 12턴 이내)
    validatedTurns = enforceSpeakerRotation(validatedTurns, speakerList, traceId);
    
    // 🎯 CP1-LOG4: POST_ROTATION (체크포인트 1 필수 로그)
    const postRotationUniqueSpeakers = new Set(validatedTurns.map(t => t.speakerId)).size;
    let maxConsecutiveSameSpeaker = 1;
    let currentConsecutive = 1;
    for (let i = 1; i < validatedTurns.length; i++) {
      if (validatedTurns[i].speakerId === validatedTurns[i - 1].speakerId) {
        currentConsecutive++;
        maxConsecutiveSameSpeaker = Math.max(maxConsecutiveSameSpeaker, currentConsecutive);
      } else {
        currentConsecutive = 1;
      }
    }
    console.log(`[WATCH_CP1] TRACE=${traceId} POST_ROTATION uniqueSpeakers=${postRotationUniqueSpeakers} maxConsecutiveSameSpeaker=${maxConsecutiveSameSpeaker}`);
    
    // 🎯 V59.1: 드라마 비트 대사 품질 검증 및 재생성
    // 🎯 V73.2: activeSpeakerList 사용 (조연 포함)
    validatedTurns = await enhanceDramaBeatDialogue(validatedTurns, input, activeSpeakerList, localeStyle, traceId);
    
    // 🎯 MESSENGER REALISM: Apply timing mode, multi-bubble, corrections
    const timingMode = input.timingMode || 'spectator';
    validatedTurns = applyMessengerRealism(validatedTurns, localeStyle, timingMode, traceId);
    
    // 🎯 V64.0: Apply typingMeta V64 to all turns
    validatedTurns = validatedTurns.map((turn, idx) => {
      const typingMetaV64 = generateTypingMetaV64(turn.text, idx + 1, validatedTurns.length);
      return {
        ...turn,
        meta: {
          typingProfile: turn.meta?.typingProfile || 'slow',
          plannedDelayMs: turn.meta?.plannedDelayMs || 3000,
          messageStyle: turn.meta?.messageStyle || 'medium',
          ...turn.meta,
          typingMetaV64
        }
      };
    }) as WatchModeTurn[];
    
    // 🎯 V66.1: 5대 심화 규칙 적용 (Refined Rules)
    // 🎯 V73.2: activeSpeakerList 사용 (조연 포함)
    const refinedResult = applyRefinedRules(validatedTurns, dossier, activeSpeakerList, traceId);
    validatedTurns = refinedResult.turns;
    
    // 🎯 CP3: Strong-Claim Rewrite 먼저 적용 (개입 엔진보다 우선)
    const rewriteResult = applyStrongClaimRewrite(validatedTurns, dossier, traceId);
    validatedTurns = rewriteResult.turns;
    const cp3RewrittenCount = rewriteResult.rewrittenCount;
    
    // 🎯 V66.1: Strong-Claim Validator 적용
    const validationResult = validateWatchTurns(validatedTurns, dossier, traceId);
    
    // 🎯 CP1-LOG5: STRONGCLAIM (체크포인트 1 필수 로그) - CP3 rewritten 포함
    const cp1Flagged = (validationResult.fictionTurnIndices?.length || 0) + validationResult.bannedPatternHits + validationResult.newEntityViolations;
    console.log(`[WATCH_CP1] TRACE=${traceId} STRONGCLAIM flagged=${cp1Flagged} rewritten=${cp3RewrittenCount} insertedInterventions=pending`);
    
    // 🎯 V66.1: 실패 시 실시간 개입 (재생성 대신 FactChecker/Host 강제 소환)
    let insertedInterventionCount = 0;
    if (!validationResult.isValid || (validationResult.fictionTurnIndices && validationResult.fictionTurnIndices.length > 0)) {
      console.log(`[WATCH] TRACE=${traceId} V66.1_INTERVENTION: fictionTurns=${validationResult.fictionTurnIndices?.length || 0} bannedHits=${validationResult.bannedPatternHits}`);
      
      // 🎯 V66.1: 허구 감지된 턴 바로 다음에 개입 턴 삽입
      const fictionIndices = validationResult.fictionTurnIndices || [];
      
      // 삽입 위치를 미리 계산 (역순으로 처리)
      const insertTargets = fictionIndices.slice(0, 3).sort((a, b) => b - a); // 큰 인덱스부터
      
      for (const fictionIdx of insertTargets) {
        if (fictionIdx >= validatedTurns.length) continue;
        
        // 🎯 V73.2: activeSpeakerList 사용 (조연 포함)
        const intervention = generateInterventionTurn(
          validationResult.bannedPatternHits > 0 ? 'unknown_mark' : 'fact_correction',
          dossier,
          { turnIndex: fictionIdx, problemText: validatedTurns[fictionIdx]?.text, speakerList: activeSpeakerList },
          traceId
        );
        
        // WatchModeTurn 형식으로 변환
        const interventionAsTurn: WatchModeTurn = {
          i: fictionIdx + 6, // 임시 인덱스 (나중에 재정렬)
          speakerId: intervention.speakerId,
          speakerLabel: intervention.speakerLabel,
          text: intervention.text + (intervention.artifactTag ? ` ${intervention.artifactTag}` : ''),
          linkedReceiptIds: intervention.linkedReceiptIds,
          act: validatedTurns[fictionIdx]?.act || 2,
          beatType: 'normal',
          meta: {
            typingProfile: 'slow',
            plannedDelayMs: 4000 + Math.random() * 3000,
            messageStyle: 'medium',
            isInterruption: true
          }
        };
        
        // 허구 턴 바로 다음에 삽입
        validatedTurns.splice(fictionIdx + 1, 0, interventionAsTurn);
        insertedInterventionCount++;
      }
      
      // 인덱스 재정렬
      if (insertedInterventionCount > 0) {
        validatedTurns = validatedTurns.map((t, idx) => ({ ...t, i: idx + 5 }));
        console.log(`[WATCH_RECOVERY] inserted=${insertedInterventionCount} interventions trace=${traceId}`);
      }
      
      // 금지 패턴이 있으면 해당 턴의 텍스트를 소프트닝
      if (validationResult.bannedPatternHits > 0) {
        const bannedPatterns = dossier.language === 'ko' ? BANNED_PATTERNS_KO : BANNED_PATTERNS_EN;
        validatedTurns = validatedTurns.map(turn => {
          let text = turn.text;
          for (const pattern of bannedPatterns) {
            if (pattern.test(text)) {
              text = text.replace(pattern, dossier.language === 'ko' ? '(확인 필요)' : '(unconfirmed)');
            }
          }
          return { ...turn, text };
        });
        console.log(`[WATCH_RECOVERY] softened=${validationResult.bannedPatternHits} patterns trace=${traceId}`);
      }
    }
    
    // Generate beats summary (for logging/debugging)
    // 🎯 V73.2: activeSpeakerList 사용 (조연 포함)
    const beats = analyzeBeats(validatedTurns, activeSpeakerList);
    
    // 🎯 CP1-LOG5 UPDATE: STRONGCLAIM 최종 (insertedInterventions 업데이트)
    console.log(`[WATCH_CP1] TRACE=${traceId} STRONGCLAIM_FINAL flagged=${cp1Flagged} insertedInterventions=${insertedInterventionCount}`);
    
    // 🎯 CP1-LOG6: BEAT_STATS (체크포인트 1 필수 로그)
    const evidenceBeats = beats.filter(b => b.type === 'evidence').length;
    const frameShifts = validatedTurns.filter(t => t.stateDelta?.frameShift && t.stateDelta.frameShift !== 'none').length;
    const seenSpeakers = new Set<string>();
    let newEntrances = 0;
    for (const t of validatedTurns) {
      if (!seenSpeakers.has(t.speakerId)) {
        if (seenSpeakers.size > 0) newEntrances++;
        seenSpeakers.add(t.speakerId);
      }
    }
    console.log(`[WATCH_CP1] TRACE=${traceId} BEAT_STATS evidenceBeats=${evidenceBeats} frameShifts=${frameShifts} newEntrances=${newEntrances}`);
    
    // Count catalog-backed turns
    const catalogBackedCount = validatedTurns.filter(t => t.linkedReceiptIds.length > 0).length;
    
    // Count state changes (unique speakers after same-speaker runs)
    const stateChanges = countStateChanges(validatedTurns);
    
    // 🎯 V66.1: 총 개입 카운트 (규칙 개입 + 삽입된 개입)
    const interventionCount = refinedResult.interventions.length + insertedInterventionCount;
    
    // 🎯 V73.2: 최종 검증 - activeSpeakerList 기준으로 검증 (조연 포함)
    const finalValidSpeakerIds = new Set(activeSpeakerList.map(s => s.id));
    let v68FinalDropped = 0;
    validatedTurns = validatedTurns.filter(turn => {
      if (!finalValidSpeakerIds.has(turn.speakerId)) {
        v68FinalDropped++;
        console.log(`[WATCH] TRACE=${traceId} V73.2_FINAL_DROP: speakerId="${turn.speakerId}" (activeSpeakerList 외 화자 최종 탈락)`);
        return false;
      }
      return true;
    });
    
    // 탈락 후 인덱스 재정렬
    if (v68FinalDropped > 0) {
      validatedTurns = validatedTurns.map((t, idx) => ({ ...t, i: idx + 5 }));
      console.log(`[WATCH_CP1] TRACE=${traceId} V68_FINAL_FILTER dropped=${v68FinalDropped} remaining=${validatedTurns.length}`);
    }
    
    const script: WatchModeScript = {
      version: '66.1',  // 🎯 V66.1: Intervention Engine
      scriptId,
      dossierId,  // 🎯 V64.0: Hook/Watch 세션 간 공유 ID
      locale,
      totalTurns: validatedTurns.length,
      beats,
      turns: validatedTurns,
      cadence: {
        baseMs: 10000,
        jitterMs: 4000
      },
      createdAt: new Date().toISOString(),
      objectiveSummary  // 🎯 V60.5 Block 1: 논쟁 배경 설명
    };
    
    // Required log proof
    console.log(`[WATCH] TRACE=${traceId} script_generated turns=${turns.length} beats=${beats.length} stateChanges=${stateChanges}`);
    console.log(`[WATCH] TRACE=${traceId} first_turn_speaker=${turns[0]?.speakerLabel}`);
    console.log(`[WATCH] TRACE=${traceId} catalog_backed_turns=${catalogBackedCount}/${turns.length}`);
    console.log(`[WATCH] TRACE=${traceId} typing_fakeouts=${turns.filter(t => t.meta?.hasTypingFakeout).length}`);
    
    // 🎯 V66.1: WATCH_PIPELINE_APPLIED 필수 로그
    console.log(`[WATCH_PIPELINE_APPLIED] trace=${traceId} groupChatId=${input.groupChatId} turns=${validatedTurns.length} speakers=${new Set(validatedTurns.map(t => t.speakerId)).size} interventions=${interventionCount} validation=${validationResult.isValid ? 'PASS' : 'INTERVENTION'}`);
    console.log(`[WATCH] ═══════════════════════════════════════════════════════\n`);
    
    return script;
    
  } catch (error: any) {
    // 🎯 V81.1: Watch 취소 에러는 즉시 재throw (재시도 없이 중단)
    if (error instanceof WatchCancellationError) {
      console.log(`[WATCH] TRACE=${traceId} CANCELLED - ${error.message}`);
      throw error;
    }
    
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(`[WATCH] TRACE=${traceId} ERROR:`, errorMsg);
    
    // 🎯 CP4: 재시도 1회 (JSON 파싱 실패 시 low-temp로 재시도)
    const isJsonParseError = errorMsg.includes('JSON') || errorMsg.includes('Unexpected token') || errorMsg.includes('parse');
    
    if (isJsonParseError && !input._isRetry) {
      console.log(`[WATCH_JSON_RETRY] TRACE=${traceId} reason=parse_fail retrying with low-temp`);
      
      // 🎯 V81.1: 재시도 전 취소 상태 체크
      if (input.groupChatId) {
        checkWatchCancellation(input.groupChatId, 'generateWatchModeScript_before_retry');
      }
      
      try {
        const retryModel = genAI.getGenerativeModel({
          model: 'gemini-2.0-flash',
          safetySettings: [
            { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE }
          ]
        });
        
        // 재시도용 간략화된 프롬프트
        const retryPrompt = `이전 JSON 출력이 파싱 실패했습니다. 정확한 JSON 형식으로 다시 생성해주세요.

규칙:
1. 모든 문자열 값은 반드시 큰따옴표로 감싸기
2. enum 값도 문자열: "messageStyle": "medium", "beatType": "normal"
3. 마지막 요소 뒤에 콤마 금지

주제: ${input.question}
스피커: ${speakerList.map(s => s.id).join(', ')}

JSON 오브젝트 출력:
{"turns": [...], "debug": {}}`;

        const retryResult = await retryModel.generateContent({
          contents: [{ role: 'user', parts: [{ text: retryPrompt }] }],
          generationConfig: {
            temperature: 0.4,  // 🎯 CP4: low-temp
            topP: 0.9,
            maxOutputTokens: 6000
          }
        });
        
        const retryText = retryResult.response.text();
        console.log(`[WATCH_JSON_RETRY] TRACE=${traceId} retry_response_length=${retryText.length}`);
        
        // V402: Gemini 사용량 로깅 (재시도)
        const retryUsageMetadata = (retryResult.response as any).usageMetadata;
        if (retryUsageMetadata) {
          logGeminiUsage({
            model: 'gemini-2.0-flash',
            promptTokens: retryUsageMetadata.promptTokenCount || 0,
            completionTokens: retryUsageMetadata.candidatesTokenCount || 0,
            feature: 'scenario-generation',
          }).catch(err => console.error('[V402] Watch retry logging failed:', err));
        }
        
        // 재시도 파싱
        const retryJsonMatch = retryText.match(/\{[\s\S]*\}/);
        if (retryJsonMatch) {
          const { sanitized: retrySanitized, fixCount } = sanitizeEnumValuesHelper(retryJsonMatch[0]);
          const retryParsed = JSON.parse(retrySanitized) as { turns: any[]; debug?: any };
          
          if (retryParsed.turns && retryParsed.turns.length > 0) {
            console.log(`[WATCH_JSON_RETRY_SUCCESS] TRACE=${traceId} turns=${retryParsed.turns.length} sanitizerFixes=${fixCount}`);
            
            // 재시도 성공 - 재귀 호출 대신 직접 처리
            input._isRetry = true;
            // 🎯 CP4: catch 블록 내에서 validSpeakerIds 재생성
            const retryValidSpeakerIds = new Set(speakerList.map(s => s.id));
            // 기본적인 턴 변환 수행
            const retryTurns = retryParsed.turns.slice(0, 30).map((t: any, idx: number) => ({
              i: idx + 5,
              speakerId: retryValidSpeakerIds.has(t.speakerId) ? t.speakerId : speakerList[idx % speakerList.length].id,
              speakerLabel: t.speakerLabel || speakerList[idx % speakerList.length].label,
              text: t.text || '...',
              linkedReceiptIds: Array.isArray(t.linkedReceiptIds) ? t.linkedReceiptIds : [],
              act: t.act || (idx <= 9 ? 1 : idx <= 19 ? 2 : 3) as 1 | 2 | 3,
              beatType: t.beatType || 'normal' as const,
              stateDelta: t.stateDelta || { conflictLevel: 0, riskLevel: 0, relationshipShift: 'none', frameShift: 'none' },
              meta: {
                typingProfile: t.meta?.typingProfile || 'slow',
                plannedDelayMs: t.meta?.plannedDelayMs || 8000,
                messageStyle: t.meta?.messageStyle || 'medium'
              }
            }));
            
            const fallbackSummary = generateObjectiveSummary(input.fullCatalog, input.question, locale as 'ko' | 'en' | 'ja');
            console.log(`[WATCH_PIPELINE_APPLIED] trace=${traceId} groupChatId=${input.groupChatId} turns=${retryTurns.length} speakers=${new Set(retryTurns.map(t => t.speakerId)).size} interventions=0 validation=RETRY_SUCCESS`);
            
            return {
              version: '66.1',
              scriptId,
              dossierId,
              locale,
              totalTurns: retryTurns.length,
              beats: [],
              turns: retryTurns,
              cadence: { baseMs: 10000, jitterMs: 4000 },
              createdAt: new Date().toISOString(),
              objectiveSummary: fallbackSummary
            };
          }
        }
        
        console.log(`[WATCH_JSON_RETRY_FAIL] TRACE=${traceId} falling back to fact-based generation`);
      } catch (retryError) {
        console.error(`[WATCH_JSON_RETRY_ERROR] TRACE=${traceId}:`, retryError);
      }
    }
    
    // 🎯 CP3: dossier.facts 기반 Fallback (하드코딩 제거)
    const fallbackReason = isJsonParseError ? 'parse_fail' : 'llm_error';
    const fallbackTurns = generateFactBasedFallbackTurns(speakerList, dossier, 20, traceId, fallbackReason);
    
    console.log(`[WATCH] TRACE=${traceId} script_generated turns=${fallbackTurns.length} noNewSearch=true (fallback)`);
    
    // Fallback objectiveSummary
    const fallbackSummary = generateObjectiveSummary(input.fullCatalog, input.question, locale as 'ko' | 'en' | 'ja');
    
    // 🎯 V66.1: Fallback에서도 WATCH_PIPELINE_APPLIED 로그
    console.log(`[WATCH_PIPELINE_APPLIED] trace=${traceId} groupChatId=${input.groupChatId} turns=${fallbackTurns.length} speakers=${new Set(fallbackTurns.map(t => t.speakerId)).size} interventions=0 validation=FALLBACK_FACTS`);
    
    return {
      version: '66.1',
      scriptId,
      dossierId,  // 🎯 V64.0: Hook/Watch 세션 간 공유 ID
      locale,
      totalTurns: fallbackTurns.length,
      beats: [],
      turns: fallbackTurns,
      cadence: { baseMs: 10000, jitterMs: 4000 },
      createdAt: new Date().toISOString(),
      objectiveSummary: fallbackSummary  // 🎯 V60.5 Block 1: 논쟁 배경 설명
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
  
  // Helper: Create default stateDelta for injected turns
  const createDefaultStateDelta = (): StateDelta => ({
    conflictLevel: 1,
    riskLevel: 0,
    relationshipShift: 'none',
    frameShift: 'none'
  });
  
  // Helper: Determine act from turn index
  const getActFromIndex = (turnIdx: number): 1 | 2 | 3 => {
    return turnIdx <= 14 ? 1 : turnIdx <= 26 ? 2 : 3;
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
          const turnIdx = result[insertIdx].i;
          result[insertIdx] = {
            i: turnIdx,
            speakerId: thirdPartySpeaker.id,
            speakerLabel: thirdPartySpeaker.label,
            text: getInterruptionText(thirdPartySpeaker.shortName || thirdPartySpeaker.label),
            linkedReceiptIds: [],
            act: getActFromIndex(turnIdx),
            beatType: 'normal',
            stateDelta: { ...createDefaultStateDelta(), frameShift: 'timeline' },
            argumentHash: `interrupt_${insertIdx}`,
            meta: {
              typingProfile: 'burst',
              plannedDelayMs: 2000 + Math.random() * 2000,
              messageStyle: 'short',
              isInterruption: true,
              isThirdParty: true
            }
          };
          fixCount++;
          console.log(`[WATCH] TRACE=${traceId} FIX: Broke ping-pong at turn ${insertIdx} with ${thirdPartySpeaker.label}`);
        } else if (speakerList.length <= 2) {
          // Edge case: Only 2 speakers available - insert neutral system turn
          const insertIdx = i + 3;
          const turnIdx = result[insertIdx].i;
          result[insertIdx] = {
            i: turnIdx,
            speakerId: 'narrator',
            speakerLabel: '해설',
            text: getNarratorText(),
            linkedReceiptIds: [],
            act: getActFromIndex(turnIdx),
            beatType: 'normal',
            stateDelta: createDefaultStateDelta(),
            argumentHash: `narrator_${insertIdx}`,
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
      const turnIdx = result[pos].i;
      result[pos] = {
        ...result[pos],
        speakerId: newSpeaker.id,
        speakerLabel: newSpeaker.label,
        text: result[pos].text || getInterruptionText(newSpeaker.shortName || newSpeaker.label),
        act: getActFromIndex(turnIdx),
        beatType: result[pos].beatType || 'normal',
        stateDelta: result[pos].stateDelta || createDefaultStateDelta(),
        argumentHash: result[pos].argumentHash || `rotated_${pos}`,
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
      const turnIdx = result[pos].i;
      result[pos] = {
        i: turnIdx,
        speakerId: 'narrator',
        speakerLabel: '해설',
        text: getNarratorText(),
        linkedReceiptIds: [],
        act: getActFromIndex(turnIdx),
        beatType: 'normal',
        stateDelta: createDefaultStateDelta(),
        argumentHash: `narrator_forced_${pos}`,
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

/**
 * 🎯 CP3: dossier.facts 기반 Fallback 스크립트 생성
 * "(토론 일시 중단)" 하드코딩 제거, 팩트 기반 대화 생성
 */
function generateFactBasedFallbackTurns(
  speakerList: any[], 
  dossier: Dossier,
  count: number = 20,
  traceId: string,
  reason: string
): WatchModeTurn[] {
  const fallbackTurns: WatchModeTurn[] = [];
  // 🎯 CP3 FIX: facts/unknowns 안전하게 추출 + catalogId 타입 검증
  const facts = (dossier?.facts || []).filter(f => f && f.text && (typeof f.catalogId === 'number' || !isNaN(Number(f.catalogId))));
  const unknowns = (dossier?.unknowns || []).filter(u => u && u.text);
  const language = dossier?.language || 'ko';
  
  // 최소 4명 스피커 보장
  const minSpeakers = Math.min(speakerList.length, Math.max(4, Math.floor(speakerList.length * 0.7)));
  
  // 팩트 인용 템플릿 (언어별)
  const factTemplates = language === 'ko' ? {
    intro: ['이 부분이 중요해요.', '보도에 따르면요.', '이건 확인된 사실이에요.', '관련 정보가 있어요.'],
    reaction: ['그건 좀 다를 수도 있어요.', '흥미롭네요.', '그 부분은요...', '저도 봤어요.'],
    question: ['근데 이건 확인 필요해요.', '아직 불확실한 부분이에요.', '이건 공식 발표 없어요.'],
    opinion: ['제 생각엔요...', '솔직히 말하면요...', '객관적으로 보면요...']
  } : {
    intro: ["This is important.", "According to reports.", "This is confirmed.", "There's relevant information."],
    reaction: ["That could be different.", "Interesting.", "About that...", "I saw that too."],
    question: ["But this needs confirmation.", "This is uncertain.", "No official statement."],
    opinion: ["In my opinion...", "Honestly speaking...", "Objectively speaking..."]
  };
  
  // 스피커 로테이션 (연속 2회 초과 금지)
  let lastSpeakerIdx = -1;
  let consecutiveCount = 0;
  const usedSpeakers = new Set<number>();
  
  for (let i = 0; i < count; i++) {
    // 스피커 선택 (로테이션 + 연속 제한)
    let speakerIdx: number;
    if (i < minSpeakers) {
      // 처음 minSpeakers 턴: 순차적으로 다른 스피커
      speakerIdx = i % speakerList.length;
    } else if (consecutiveCount >= 2 || Math.random() > 0.3) {
      // 연속 2회 후 또는 70% 확률로 다른 스피커
      do {
        speakerIdx = Math.floor(Math.random() * speakerList.length);
      } while (speakerIdx === lastSpeakerIdx && speakerList.length > 1);
    } else {
      speakerIdx = lastSpeakerIdx;
    }
    
    usedSpeakers.add(speakerIdx);
    consecutiveCount = (speakerIdx === lastSpeakerIdx) ? consecutiveCount + 1 : 1;
    lastSpeakerIdx = speakerIdx;
    
    const speaker = speakerList[speakerIdx] || { id: 'system', label: 'System' };
    
    // 텍스트 생성: 2~3턴마다 팩트 인용
    let text: string;
    let linkedReceiptIds: number[] = [];
    
    if (i % 3 === 0 && facts.length > 0) {
      // 팩트 인용 턴
      const factIdx = Math.floor(i / 3) % facts.length;
      const fact = facts[factIdx];
      const template = factTemplates.intro[i % factTemplates.intro.length];
      // 팩트 텍스트 요약 (80자 제한)
      const factSnippet = fact.text.slice(0, 80) + (fact.text.length > 80 ? '...' : '');
      // 🎯 CP3 FIX: catalogId를 숫자로 변환
      const catalogIdNum = typeof fact.catalogId === 'number' ? fact.catalogId : Number(fact.catalogId);
      text = `${template} ${factSnippet} [${catalogIdNum}]`;
      linkedReceiptIds = [catalogIdNum];
    } else if (i % 5 === 0 && unknowns.length > 0) {
      // 불확실 사항 언급 턴
      const unknownIdx = Math.floor(i / 5) % unknowns.length;
      const unknown = unknowns[unknownIdx];
      const template = factTemplates.question[i % factTemplates.question.length];
      text = `${template} ${unknown.text.slice(0, 60)}`;
    } else if (i % 2 === 0) {
      // 리액션 턴
      text = factTemplates.reaction[i % factTemplates.reaction.length];
      // 이전 팩트 참조
      if (facts.length > 0 && Math.random() > 0.5) {
        const prevFactIdx = Math.floor((i - 1) / 3) % facts.length;
        // 🎯 CP3 FIX: catalogId를 숫자로 변환
        const prevCatalogIdNum = typeof facts[prevFactIdx].catalogId === 'number' 
          ? facts[prevFactIdx].catalogId 
          : Number(facts[prevFactIdx].catalogId);
        linkedReceiptIds = [prevCatalogIdNum];
      }
    } else {
      // 의견 턴
      text = factTemplates.opinion[i % factTemplates.opinion.length];
      if (facts.length > 0) {
        const snippet = facts[i % facts.length].text.slice(0, 40);
        text += ` ${snippet}...`;
      } else {
        // 🎯 CP3 FIX: facts가 비어있을 때 기본 토론 문구 사용
        const genericAdditions = language === 'ko' 
          ? ['이 부분은 더 논의가 필요해 보여요.', '다양한 시각이 있네요.', '확인이 필요한 부분이에요.']
          : ["This needs more discussion.", "There are various perspectives.", "This needs verification."];
        text += ` ${genericAdditions[i % genericAdditions.length]}`;
      }
    }
    
    fallbackTurns.push({
      i: i + 5,
      speakerId: speaker.id,
      speakerLabel: speaker.label,
      text,
      linkedReceiptIds,
      act: i <= 9 ? 1 : i <= 19 ? 2 : 3 as 1 | 2 | 3,
      beatType: 'normal' as const,
      stateDelta: {
        conflictLevel: i % 5 === 0 ? 1 : 0 as -2 | -1 | 0 | 1 | 2,
        riskLevel: 0 as -2 | -1 | 0 | 1 | 2,
        relationshipShift: 'none' as const,
        frameShift: 'none' as const
      },
      meta: {
        typingProfile: text.length > 60 ? 'slow' : 'burst' as 'burst' | 'slow' | 'hesitate' | 'multi-bubble' | 'correction',
        plannedDelayMs: 5000 + Math.floor(Math.random() * 5000),
        messageStyle: text.length > 80 ? 'medium' : 'short' as 'short' | 'medium' | 'long'
      }
    });
  }
  
  // 🎯 CP3: Fallback 로그 (reason, factCount, turnCount)
  console.log(`[WATCH_FALLBACK_FACTS] TRACE=${traceId} reason=${reason} factCount=${facts.length} unknownCount=${unknowns.length} turnCount=${fallbackTurns.length} uniqueSpeakers=${usedSpeakers.size}`);
  
  // 샘플 5개 출력
  const samples = fallbackTurns.slice(0, 5).map(t => ({
    i: t.i,
    speaker: t.speakerLabel,
    textLen: t.text.length,
    textPreview: t.text.slice(0, 50) + '...',
    linkedIds: t.linkedReceiptIds
  }));
  console.log(`[WATCH_FALLBACK_SAMPLES] TRACE=${traceId} samples=${JSON.stringify(samples)}`);
  
  return fallbackTurns;
}

/**
 * @deprecated Use generateFactBasedFallbackTurns instead
 * Legacy fallback for cases without dossier
 */
function generateFallbackTurns(speakerList: any[], count: number): WatchModeTurn[] {
  const fallbackTurns: WatchModeTurn[] = [];
  
  // 🎯 CP3: 하드코딩 "(토론 일시 중단)" 제거 - 최소한의 대화 생성
  const genericTexts = [
    '이 부분은 좀 더 확인이 필요해 보여요.',
    '관련 정보를 찾아보고 있어요.',
    '흥미로운 논점이네요.',
    '다른 관점도 있을 것 같아요.',
    '공식 발표를 기다려봐야 할 것 같아요.'
  ];
  
  for (let i = 0; i < count; i++) {
    const speaker = speakerList[i % speakerList.length] || { id: 'system', label: 'System' };
    fallbackTurns.push({
      i: i + 5,
      speakerId: speaker.id,
      speakerLabel: speaker.label,
      text: genericTexts[i % genericTexts.length],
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
 * Generate a simple hash of the argument content for loop detection
 */
function generateArgumentHash(text: string): string {
  // Extract key words (nouns, verbs) and create a simple hash
  const keywords = text
    .replace(/\[[\d,\s]+\]/g, '') // Remove citations
    .replace(/[ㄱ-ㅎㅏ-ㅣ]/g, '') // Remove Korean consonants/vowels only
    .split(/\s+/)
    .filter(w => w.length > 2)
    .slice(0, 5)
    .join('_');
  return keywords.toLowerCase();
}

/**
 * 🎯 V59.1: DRAMA ENGINE VALIDATION
 * 🎯 CP4: 전개/심화 비트 강제 추가
 * 
 * Enforces HARD RULES:
 * 1. stateDelta cannot be all 0/none (inject drama if needed)
 * 2. 2막 must have 2+ frameShift != none
 * 3. internal-split must appear at least once
 * 4. Third-party interventions must change rules
 * 5. No 6+ turn argument loops
 * 
 * 🎯 CP4 RULES:
 * 6. Evidence Beat 강제: 매 4턴마다 C(팩트체커)가 영수증 공개
 * 7. Frame Shift 강제: 매 6~8턴마다 F(호스트)가 프레임 전환
 * 8. New Entrance 강제: 8~10턴 사이에 미발언자 첫 발언
 * 9. 클리프행어 제한: Act3에서 1회만 허용
 */
function validateDramaRules(
  turns: WatchModeTurn[],
  speakerList: any[],
  traceId: string,
  dossier?: Dossier
): WatchModeTurn[] {
  const result = [...turns];
  let fixCount = 0;
  
  // 🎯 CP4: Speaker role lookup
  const factCheckerIds = speakerList.filter(s => 
    /팩트|fact|check|기자|reporter|C/i.test(`${s.id} ${s.label} ${s.role || ''}`)
  ).map(s => s.id);
  const hostIds = speakerList.filter(s => 
    /호스트|host|진행|moderator|F/i.test(`${s.id} ${s.label} ${s.role || ''}`)
  ).map(s => s.id);
  
  // 🎯 CP4 Stats
  let cp4EvidenceBeats = 0;
  let cp4FrameShifts = 0;
  let cp4NewEntrances = 0;
  let cp4CliffhangerCount = 0;
  
  // Rule 1: Ensure stateDelta is meaningful (not all 0/none)
  const frameShiftOptions: StateDelta['frameShift'][] = ['privacy', 'fan-rights', 'pr-crisis', 'legal-risk', 'timeline'];
  // 🎯 CP4: 일반 프레임 추가 (비용/책임/정책/규제/시장/현장)
  const cp4FrameKeywords = ['cost', 'responsibility', 'policy', 'regulation', 'market', 'field'];
  const relationshipOptions: StateDelta['relationshipShift'][] = ['ally->doubt', 'doubt->hostile', 'hostile->ally', 'split'];
  
  for (let i = 0; i < result.length; i++) {
    const turn = result[i];
    const sd = turn.stateDelta;
    
    // Check if stateDelta is all 0/none
    if (sd && sd.conflictLevel === 0 && sd.riskLevel === 0 && 
        sd.relationshipShift === 'none' && sd.frameShift === 'none') {
      // Inject drama based on position
      const dramaType = i % 3;
      if (dramaType === 0) {
        sd.conflictLevel = 1;
      } else if (dramaType === 1) {
        sd.riskLevel = 1;
      } else {
        sd.frameShift = frameShiftOptions[i % frameShiftOptions.length];
      }
      fixCount++;
    }
  }
  
  // Rule 2: 2막 (turns 15-26, indices 10-21) must have 2+ frameShift
  const act2Turns = result.filter(t => t.act === 2);
  const act2FrameShifts = act2Turns.filter(t => t.stateDelta?.frameShift !== 'none');
  
  if (act2FrameShifts.length < 2) {
    // Inject frameShifts into act 2
    const neededShifts = 2 - act2FrameShifts.length;
    let injected = 0;
    
    for (let i = 0; i < result.length && injected < neededShifts; i++) {
      if (result[i].act === 2 && result[i].stateDelta?.frameShift === 'none') {
        result[i].stateDelta!.frameShift = frameShiftOptions[injected % frameShiftOptions.length];
        result[i].beatType = 'flip';
        injected++;
        fixCount++;
        console.log(`[WATCH] TRACE=${traceId} DRAMA_FIX: Added frameShift to turn ${result[i].i}`);
      }
    }
  }
  
  // Rule 3: internal-split must appear in Act 3 specifically
  const act3TurnsForSplit = result.filter(t => t.act === 3);
  const hasAct3InternalSplit = act3TurnsForSplit.some(t => 
    t.beatType === 'internal-split' || 
    t.stateDelta?.relationshipShift === 'split' ||
    t.stateDelta?.relationshipShift === 'ally->doubt'
  );
  
  if (!hasAct3InternalSplit) {
    // Inject internal-split in Act 3 (must be in Act 3, not earlier)
    const act3Start = result.findIndex(t => t.act === 3);
    if (act3Start >= 0 && act3Start < result.length) {
      result[act3Start].beatType = 'internal-split';
      result[act3Start].stateDelta = {
        ...result[act3Start].stateDelta!,
        relationshipShift: 'ally->doubt',
        conflictLevel: 2
      };
      fixCount++;
      console.log(`[WATCH] TRACE=${traceId} DRAMA_FIX: Injected internal-split in Act 3 at turn ${result[act3Start].i}`);
    }
  }
  
  // Rule 4: Third-party interventions must change rules
  for (let i = 0; i < result.length; i++) {
    if (result[i].meta?.isThirdParty || result[i].meta?.isInterruption) {
      const sd = result[i].stateDelta;
      const changesRules = 
        (sd?.frameShift !== 'none') ||
        (sd?.riskLevel && sd.riskLevel >= 1) ||
        (sd?.relationshipShift === 'split');
      
      if (!changesRules && sd) {
        // Make the third-party actually change rules
        sd.frameShift = frameShiftOptions[i % frameShiftOptions.length];
        fixCount++;
        console.log(`[WATCH] TRACE=${traceId} DRAMA_FIX: Third-party at turn ${result[i].i} now changes rules`);
      }
    }
  }
  
  // Rule 5: Detect and break 6+ turn argument loops (same argumentHash)
  const hashWindow: string[] = [];
  for (let i = 0; i < result.length; i++) {
    const hash = result[i].argumentHash || '';
    
    // Check if this hash appeared in the last 6 turns
    const repeatCount = hashWindow.filter(h => h === hash).length;
    
    if (repeatCount >= 2) { // Same argument appearing 3+ times in 6-turn window
      // Force angle change
      const reframeOptions = ['reframe', 'timeline', 'evidence', 'legal-risk', 'pr constraint'];
      result[i].stateDelta!.frameShift = frameShiftOptions[i % frameShiftOptions.length];
      result[i].text = `[새로운 시각] ${result[i].text}`;
      result[i].argumentHash = `reframe_${i}`;
      fixCount++;
      console.log(`[WATCH] TRACE=${traceId} DRAMA_FIX: Broke argument loop at turn ${result[i].i}`);
    }
    
    hashWindow.push(hash);
    if (hashWindow.length > 6) {
      hashWindow.shift();
    }
  }
  
  // Rule 6: Act 1 must have ignite + frame-clash
  const act1Turns = result.filter(t => t.act === 1);
  const hasIgnite = act1Turns.some(t => t.beatType === 'ignite');
  const hasFrameClash = act1Turns.some(t => t.beatType === 'frame-clash');
  
  if (!hasIgnite && act1Turns.length > 0) {
    // First turn of Act 1 should be ignite
    const firstAct1Idx = result.findIndex(t => t.act === 1);
    if (firstAct1Idx >= 0) {
      result[firstAct1Idx].beatType = 'ignite';
      result[firstAct1Idx].stateDelta!.conflictLevel = 1;
      fixCount++;
      console.log(`[WATCH] TRACE=${traceId} DRAMA_FIX: Set ignite at turn ${result[firstAct1Idx].i}`);
    }
  }
  
  if (!hasFrameClash && act1Turns.length > 2) {
    // Third turn of Act 1 should be frame-clash
    const act1Indices = result.map((t, i) => t.act === 1 ? i : -1).filter(i => i >= 0);
    if (act1Indices.length >= 3) {
      const frameClashIdx = act1Indices[2];
      result[frameClashIdx].beatType = 'frame-clash';
      result[frameClashIdx].stateDelta!.frameShift = frameShiftOptions[0];
      fixCount++;
      console.log(`[WATCH] TRACE=${traceId} DRAMA_FIX: Set frame-clash at turn ${result[frameClashIdx].i}`);
    }
  }
  
  // Rule 7: Act 3 must have aftershock + cliffhanger
  const act3Turns = result.filter(t => t.act === 3);
  const hasAftershock = act3Turns.some(t => t.beatType === 'aftershock');
  const hasCliffhanger = act3Turns.some(t => t.beatType === 'cliffhanger');
  
  if (!hasAftershock && act3Turns.length > 2) {
    // Middle of Act 3 should have aftershock
    const act3Indices = result.map((t, i) => t.act === 3 ? i : -1).filter(i => i >= 0);
    if (act3Indices.length >= 3) {
      const aftershockIdx = act3Indices[Math.floor(act3Indices.length / 2)];
      result[aftershockIdx].beatType = 'aftershock';
      result[aftershockIdx].stateDelta!.riskLevel = 2;
      fixCount++;
      console.log(`[WATCH] TRACE=${traceId} DRAMA_FIX: Set aftershock at turn ${result[aftershockIdx].i}`);
    }
  }
  
  if (!hasCliffhanger && act3Turns.length > 0) {
    // Last turn should be cliffhanger
    const lastIdx = result.length - 1;
    if (result[lastIdx].act === 3) {
      result[lastIdx].beatType = 'cliffhanger';
      result[lastIdx].stateDelta!.riskLevel = 1;
      result[lastIdx].text = result[lastIdx].text.endsWith('...') 
        ? result[lastIdx].text 
        : result[lastIdx].text + '...';
      fixCount++;
      console.log(`[WATCH] TRACE=${traceId} DRAMA_FIX: Set cliffhanger at turn ${result[lastIdx].i}`);
    }
  }
  
  // =========================================================
  // 🎯 CP4 RULES: 전개/심화 비트 강제
  // =========================================================
  
  // 🎯 CP4-Rule 6: Evidence Beat 강제 (매 4턴마다 C가 영수증 공개)
  const facts = dossier?.facts || [];
  const factsByIdx = new Map(facts.map((f, idx) => [idx, f]));
  let lastEvidenceTurn = -4; // 시작부터 가능
  
  // 🎯 CP4 FIX: C(팩트체커) 스피커 정보 찾기
  const factCheckerSpeaker = speakerList.find(s => factCheckerIds.includes(s.id)) || speakerList.find(s => /팩트|fact|check|기자|reporter/i.test(`${s.id} ${s.label} ${s.role || ''}`));
  
  // 🎯 CP4 FIX: fallback 스피커 ID를 role 세트에 추가하여 후속 턴 인식
  if (factCheckerSpeaker && !factCheckerIds.includes(factCheckerSpeaker.id)) {
    factCheckerIds.push(factCheckerSpeaker.id);
  }
  
  for (let i = 0; i < result.length; i++) {
    const turnsSinceEvidence = i - lastEvidenceTurn;
    
    // 🎯 CP4 FIX: C 역할이 영수증 공개한 경우에만 카운터 리셋
    const isFactCheckerSpeaking = factCheckerIds.includes(result[i].speakerId);
    if (result[i].linkedReceiptIds && result[i].linkedReceiptIds.length > 0 && isFactCheckerSpeaking) {
      lastEvidenceTurn = i;
      cp4EvidenceBeats++;
      continue;
    }
    
    // 4턴 이상 C의 영수증 공개 없으면 주입
    if (turnsSinceEvidence >= 4 && facts.length > 0 && factCheckerSpeaker) {
      // 팩트 선택
      const factIdx = Math.floor(i / 4) % facts.length;
      const fact = facts[factIdx];
      const catalogIdNum = typeof fact.catalogId === 'number' ? fact.catalogId : Number(fact.catalogId);
      
      // 🎯 V68.5: 다양한 영수증 공개 문장 (canned 반복 방지)
      const evidenceIntrosKo = [
        '이 부분, 실제 데이터를 보면요.',
        '관련 자료가 있습니다.',
        '여기 근거가 있어요.',
        '출처를 확인해보면요.',
        '실제 보도 내용입니다.'
      ];
      const evidenceIntrosEn = [
        'Looking at the actual data here.',
        'There\'s relevant evidence for this.',
        'Here\'s the source.',
        'According to the reports.',
        'The documentation shows.'
      ];
      const evidenceIntros = dossier?.language === 'ko' ? evidenceIntrosKo : evidenceIntrosEn;
      const evidenceIntro = evidenceIntros[cp4EvidenceBeats % evidenceIntros.length];
      const factSnippet = fact.text.slice(0, 60) + (fact.text.length > 60 ? '...' : '');
      
      // 🎯 CP4 FIX: speakerId와 speakerLabel 모두 업데이트
      result[i].speakerId = factCheckerSpeaker.id;
      result[i].speakerLabel = factCheckerSpeaker.label || factCheckerSpeaker.shortName;
      result[i].text = `${evidenceIntro} ${factSnippet} [${catalogIdNum}]`;
      result[i].linkedReceiptIds = [catalogIdNum];
      
      lastEvidenceTurn = i;
      cp4EvidenceBeats++;
      fixCount++;
      console.log(`[WATCH_CP4] TRACE=${traceId} EVIDENCE_INJECT turn=${result[i].i} speaker=${factCheckerSpeaker.id} factId=${catalogIdNum}`);
    }
  }
  
  // 🎯 CP4-Rule 7: Frame Shift 강제 (매 6~8턴마다 F가 프레임 전환)
  let lastFrameShiftTurn = -6;
  const frameShiftInterval = 6 + Math.floor(Math.random() * 3); // 6~8턴
  
  // 🎯 CP4 FIX: F(호스트) 스피커 정보 찾기
  const hostSpeaker = speakerList.find(s => hostIds.includes(s.id)) || speakerList.find(s => /호스트|host|진행|moderator/i.test(`${s.id} ${s.label} ${s.role || ''}`));
  
  // 🎯 CP4 FIX: fallback 스피커 ID를 role 세트에 추가하여 후속 턴 인식
  if (hostSpeaker && !hostIds.includes(hostSpeaker.id)) {
    hostIds.push(hostSpeaker.id);
  }
  
  for (let i = 0; i < result.length; i++) {
    const turnsSinceFrameShift = i - lastFrameShiftTurn;
    const sd = result[i].stateDelta;
    
    // 🎯 CP4 FIX: F 역할이 frameShift 한 경우에만 카운터 리셋
    const isHostSpeaking = hostIds.includes(result[i].speakerId);
    if (sd?.frameShift && sd.frameShift !== 'none' && isHostSpeaking) {
      lastFrameShiftTurn = i;
      cp4FrameShifts++;
      continue;
    }
    
    // 6~8턴 이상 F의 프레임 전환 없으면 주입
    if (turnsSinceFrameShift >= frameShiftInterval && hostSpeaker && sd) {
      // 프레임 전환 선택
      const newFrame = frameShiftOptions[Math.floor(i / frameShiftInterval) % frameShiftOptions.length];
      const frameKeyword = cp4FrameKeywords[Math.floor(i / frameShiftInterval) % cp4FrameKeywords.length];
      
      // 프레임 전환 텍스트 주입
      const frameIntro = dossier?.language === 'ko'
        ? `자, 여기서 ${frameKeyword === 'cost' ? '비용' : frameKeyword === 'responsibility' ? '책임' : frameKeyword === 'policy' ? '정책' : frameKeyword === 'regulation' ? '규제' : frameKeyword === 'market' ? '시장' : '현장'} 관점에서 살펴볼까요?`
        : `Let's look at this from a ${frameKeyword} perspective.`;
      
      // 🎯 CP4 FIX: speakerId와 speakerLabel 모두 업데이트
      result[i].speakerId = hostSpeaker.id;
      result[i].speakerLabel = hostSpeaker.label || hostSpeaker.shortName;
      result[i].text = frameIntro + ' ' + result[i].text;
      sd.frameShift = newFrame;
      result[i].beatType = 'flip';
      
      lastFrameShiftTurn = i;
      cp4FrameShifts++;
      fixCount++;
      console.log(`[WATCH_CP4] TRACE=${traceId} FRAME_SHIFT_INJECT turn=${result[i].i} speaker=${hostSpeaker.id} frame=${newFrame}`);
    }
  }
  
  // 🎯 CP4-Rule 8: New Entrance 강제 (8~10턴 사이에 미발언자 첫 발언)
  const speakerFirstTurn = new Map<string, number>();
  for (let i = 0; i < result.length; i++) {
    if (!speakerFirstTurn.has(result[i].speakerId)) {
      speakerFirstTurn.set(result[i].speakerId, i);
    }
  }
  
  // 8~10턴 사이에 아직 말 안 한 화자 찾기
  const unseenInRange = speakerList.filter(s => {
    const firstTurn = speakerFirstTurn.get(s.id);
    return firstTurn === undefined || firstTurn > 10;
  });
  
  if (unseenInRange.length > 0) {
    // 8~10턴 사이 중 한 곳에 미발언자 배치
    const targetTurn = 7 + Math.floor(Math.random() * 3); // 인덱스 7,8,9 = 턴 8,9,10
    
    if (targetTurn < result.length) {
      const newSpeaker = unseenInRange[0];
      const entranceText = dossier?.language === 'ko'
        ? '제가 한 말씀 드려도 될까요?'
        : 'May I add something here?';
      
      result[targetTurn].speakerId = newSpeaker.id;
      result[targetTurn].speakerLabel = newSpeaker.label;
      result[targetTurn].text = entranceText + ' ' + result[targetTurn].text;
      // CP4: Mark as new entrance
      if (result[targetTurn].meta) {
        result[targetTurn].meta.isThirdParty = true;
      }
      
      cp4NewEntrances++;
      fixCount++;
      console.log(`[WATCH_CP4] TRACE=${traceId} NEW_ENTRANCE turn=${result[targetTurn].i} speaker=${newSpeaker.id}`);
    }
  }
  
  // 8~10턴 이후에도 미발언자가 있으면 분산 배치
  for (let i = 11; i < result.length && unseenInRange.length > 1; i += 5) {
    const speaker = unseenInRange.shift();
    if (speaker && i < result.length) {
      result[i].speakerId = speaker.id;
      result[i].speakerLabel = speaker.label;
      cp4NewEntrances++;
    }
  }
  
  // 🎯 CP4-Rule 9: 클리프행어 제한 (Act3에서 1회만 허용)
  const act3Cliffhangers = result.filter(t => t.act === 3 && t.beatType === 'cliffhanger');
  
  if (act3Cliffhangers.length > 1) {
    // 마지막 것만 유지, 나머지는 normal로 변경
    let kept = false;
    for (let i = result.length - 1; i >= 0; i--) {
      if (result[i].act === 3 && result[i].beatType === 'cliffhanger') {
        if (!kept) {
          kept = true;
          cp4CliffhangerCount = 1;
        } else {
          result[i].beatType = 'normal';
          fixCount++;
          console.log(`[WATCH_CP4] TRACE=${traceId} CLIFFHANGER_LIMIT removed extra at turn=${result[i].i}`);
        }
      }
    }
  } else if (act3Cliffhangers.length === 1) {
    cp4CliffhangerCount = 1;
  }
  
  // Log drama validation results
  const finalAct2Shifts = result.filter(t => t.act === 2 && t.stateDelta?.frameShift !== 'none').length;
  const finalInternalSplit = result.some(t => t.beatType === 'internal-split');
  const finalIgnite = result.some(t => t.beatType === 'ignite');
  const finalCliffhanger = result.some(t => t.beatType === 'cliffhanger');
  
  console.log(`[WATCH] TRACE=${traceId} DRAMA_VALIDATION: act2FrameShifts=${finalAct2Shifts} internalSplit=${finalInternalSplit} ignite=${finalIgnite} cliffhanger=${finalCliffhanger} fixes=${fixCount}`);
  
  // 🎯 CP4: BEAT_STATS 로그 추가
  console.log(`[WATCH_CP4] TRACE=${traceId} BEAT_STATS evidenceBeats=${cp4EvidenceBeats} frameShifts=${cp4FrameShifts} newEntrances=${cp4NewEntrances} cliffhangerCount=${cp4CliffhangerCount}`);
  
  return result;
}

/**
 * 🎯 MESSENGER REALISM: Apply timing, multi-bubble, corrections
 * 
 * CRITICAL: Does NOT alter turn count (34-turn cap preserved)
 * Multi-bubble is marked in metadata only, not by splitting turns
 * 
 * A) Timing mode (snack/spectator/drama)
 * B) Multi-bubble 25%, Correction 15%, Dual typing 18% (metadata flags only)
 * C) Typing pulse ON/OFF patterns
 * D) Risk/conflict level affects behavior
 */
function applyMessengerRealism(
  turns: WatchModeTurn[],
  localeStyle: typeof LOCALE_STYLES['ko'],
  timingMode: TimingMode,
  traceId: string
): WatchModeTurn[] {
  const result: WatchModeTurn[] = [];
  const preset = TIMING_PRESETS[timingMode];
  
  // Calculate delays based on timing mode
  const avgDelay = preset.avgDelayMs.min + Math.random() * (preset.avgDelayMs.max - preset.avgDelayMs.min);
  
  // Determine silence positions (avoid drama beats)
  const silenceCount = preset.silenceCount.min + Math.floor(Math.random() * (preset.silenceCount.max - preset.silenceCount.min + 1));
  const silencePositions = new Set<number>();
  for (let s = 0; s < silenceCount; s++) {
    const pos = 3 + Math.floor(Math.random() * (turns.length - 6));
    // Don't add silence before drama beats
    if (turns[pos]?.beatType === 'normal') {
      silencePositions.add(pos);
    }
  }
  
  let multiBubbleCount = 0;
  let correctionCount = 0;
  let dualTypingCount = 0;
  
  for (let i = 0; i < turns.length; i++) {
    const turn = { ...turns[i] };
    const sd = turn.stateDelta;
    
    // Calculate base delay for this turn
    let delay = avgDelay + (Math.random() - 0.5) * 4000;
    
    // Adjust based on conflict/risk levels
    if (sd?.conflictLevel && sd.conflictLevel >= 1) {
      delay *= 0.7; // Faster when conflict is high
    }
    if (sd?.riskLevel && sd.riskLevel >= 1) {
      delay *= 0.8;
    }
    
    // Add silence before this turn (metadata only, no new turns)
    if (silencePositions.has(i)) {
      turn.meta = {
        ...turn.meta!,
        isSilence: true,
        silenceDurationMs: preset.silenceDurationMs.min + Math.random() * (preset.silenceDurationMs.max - preset.silenceDurationMs.min)
      };
    }
    
    // Generate typing pulse
    turn.meta = {
      ...turn.meta!,
      plannedDelayMs: Math.round(delay),
      typingPulse: {
        onDurationMs: 600 + Math.random() * 800,  // 600-1400ms
        offDurationMs: 300 + Math.random() * 600, // 300-900ms
        cancelTyping: false
      }
    };
    
    // Risk level increases cancel probability
    if (sd?.riskLevel && sd.riskLevel >= 2 && Math.random() < 0.2) {
      turn.meta.typingPulse!.cancelTyping = true;
    }
    
    // 25% chance: Multi-bubble FLAG ONLY (client splits the text)
    // Mark in metadata; client handles rendering as split bubbles
    if (Math.random() < 0.25 && turn.text.length > 30 && !turn.meta.isContinuation && turn.beatType === 'normal') {
      multiBubbleCount++;
      turn.meta = {
        ...turn.meta!,
        typingProfile: 'multi-bubble',
        isMultiBubble: true,
        bubbleIndex: 1  // Client can split based on sentence boundaries
      };
    }
    
    // 15% chance: Correction prefix (no extra turn)
    if (Math.random() < 0.15 && turn.text.length > 20 && turn.beatType === 'normal') {
      correctionCount++;
      const correction = localeStyle.corrections[Math.floor(Math.random() * localeStyle.corrections.length)];
      turn.meta = {
        ...turn.meta!,
        typingProfile: 'correction',
        isCorrection: true
      };
      turn.text = `${correction} ${turn.text}`;
    }
    
    // 18% chance: Dual typing indicator (next turn will show both typing)
    if (Math.random() < 0.18 && i < turns.length - 1) {
      dualTypingCount++;
      turn.meta = {
        ...turn.meta!,
        isDualTyping: true
      };
    }
    
    // Add short reactions occasionally (from locale style)
    if (Math.random() < 0.1 && turn.text.length < 50 && turn.beatType === 'normal') {
      const reaction = localeStyle.shortReactions[Math.floor(Math.random() * localeStyle.shortReactions.length)];
      if (!turn.text.includes(reaction)) {
        turn.text = `${reaction} ${turn.text}`;
      }
    }
    
    result.push(turn);
  }
  
  // CRITICAL: Do NOT re-index - preserve act boundaries from drama validation
  // Turn i values and act assignments must remain locked
  
  console.log(`[WATCH] TRACE=${traceId} MESSENGER_REALISM: mode=${timingMode} multiBubble=${multiBubbleCount} corrections=${correctionCount} dualTyping=${dualTypingCount} silences=${silencePositions.size}`);
  
  return result;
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

// ========== V59.1 30턴 강제 보장 ==========

/**
 * 🎯 V59.1: 30턴 강제 보장
 * LLM이 30턴 미만 생성 시 추가 턴 요청 또는 스마트 백필
 */
async function ensure30Turns(
  turns: WatchModeTurn[],
  speakerList: any[],
  input: WatchModeInput,
  localeStyle: typeof LOCALE_STYLES['ko'],
  traceId: string
): Promise<WatchModeTurn[]> {
  const TARGET_TURNS = 30;
  
  if (turns.length >= TARGET_TURNS) {
    console.log(`[WATCH] TRACE=${traceId} TURN_COUNT_OK: ${turns.length} >= ${TARGET_TURNS}`);
    return turns;
  }
  
  const missing = TARGET_TURNS - turns.length;
  console.log(`[WATCH] TRACE=${traceId} TURN_BACKFILL_START: need ${missing} more turns (have ${turns.length})`);
  
  // 스마트 백필: 대화 흐름에 맞는 턴 생성
  const backfillTurns = await generateBackfillTurns(
    turns,
    speakerList,
    input,
    localeStyle,
    missing,
    traceId
  );
  
  // 턴 병합 및 재인덱싱
  const merged = [...turns, ...backfillTurns];
  
  // 재인덱싱 (턴 5부터 시작)
  merged.forEach((turn, idx) => {
    turn.i = idx + 5;
    // Act 재계산
    turn.act = turn.i <= 14 ? 1 : turn.i <= 26 ? 2 : 3;
  });
  
  console.log(`[WATCH] TRACE=${traceId} TURN_BACKFILL_DONE: ${turns.length} -> ${merged.length} turns`);
  
  return merged.slice(0, 34); // 최대 34턴 (4+30)
}

/**
 * 스마트 백필: 대화 흐름에 맞는 추가 턴 생성
 */
async function generateBackfillTurns(
  existingTurns: WatchModeTurn[],
  speakerList: any[],
  input: WatchModeInput,
  localeStyle: typeof LOCALE_STYLES['ko'],
  count: number,
  traceId: string
): Promise<WatchModeTurn[]> {
  try {
    // 최근 5개 턴의 컨텍스트
    const recentTurns = existingTurns.slice(-5);
    const recentContext = recentTurns.map(t => 
      `${t.speakerLabel}: "${t.text}"`
    ).join('\n');
    
    const prompt = `당신은 토크쇼 시나리오 작가입니다.

주제: ${input.question}

최근 대화:
${recentContext}

위 대화의 자연스러운 후속 ${count}개의 발언을 생성하세요.

규칙:
- 발언자: ${speakerList.map(s => s.id).join(', ')} 중에서만 선택
- 스타일: ${localeStyle.style}
- 각 발언은 1-2문장, 단톡방 스타일
- 갈등/긴장을 유지하며 자연스럽게 이어가세요

JSON 배열로 출력:
[{"speakerId": "...", "speakerLabel": "...", "text": "..."}]`;

    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    
    // V402: Gemini 사용량 로깅 (백필)
    const backfillUsageMetadata = (result.response as any).usageMetadata;
    if (backfillUsageMetadata) {
      logGeminiUsage({
        model: 'gemini-2.0-flash',
        promptTokens: backfillUsageMetadata.promptTokenCount || 0,
        completionTokens: backfillUsageMetadata.candidatesTokenCount || 0,
        feature: 'scenario-generation',
      }).catch(err => console.error('[V402] Watch backfill logging failed:', err));
    }
    
    const jsonMatch = responseText.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      throw new Error('No JSON in backfill response');
    }
    
    const rawBackfill = JSON.parse(jsonMatch[0]) as any[];
    const validSpeakerIds = new Set(speakerList.map(s => s.id));
    
    return rawBackfill.slice(0, count).map((t, idx) => {
      const baseIdx = existingTurns.length + idx;
      const turnIdx = baseIdx + 5;
      
      // 유효한 speakerId 확인
      const validSpeaker = validSpeakerIds.has(t.speakerId) 
        ? t.speakerId 
        : speakerList[idx % speakerList.length]?.id;
      const speaker = speakerList.find(s => s.id === validSpeaker) || speakerList[0];
      
      return {
        i: turnIdx,
        speakerId: speaker.id,
        speakerLabel: speaker.label,
        text: (t.text || '...').slice(0, 200),
        linkedReceiptIds: [],
        act: turnIdx <= 14 ? 1 : turnIdx <= 26 ? 2 : 3 as 1 | 2 | 3,
        beatType: 'normal' as const,
        stateDelta: {
          conflictLevel: 0 as const,
          riskLevel: 0 as const,
          relationshipShift: 'none' as const,
          frameShift: 'none' as const
        },
        argumentHash: `backfill_${baseIdx}`,
        meta: {
          typingProfile: 'slow' as const,
          plannedDelayMs: 8000 + Math.random() * 4000,
          messageStyle: 'medium' as const
        }
      };
    });
    
  } catch (error) {
    console.error(`[WATCH] TRACE=${traceId} BACKFILL_ERROR:`, error);
    
    // 폴백: 라운드로빈 화자 배치
    return Array.from({ length: count }, (_, idx) => {
      const speaker = speakerList[idx % speakerList.length] || speakerList[0];
      const baseIdx = existingTurns.length + idx;
      const turnIdx = baseIdx + 5;
      
      return {
        i: turnIdx,
        speakerId: speaker.id,
        speakerLabel: speaker.label,
        text: getGenericContinuation(localeStyle),
        linkedReceiptIds: [],
        act: turnIdx <= 14 ? 1 : turnIdx <= 26 ? 2 : 3 as 1 | 2 | 3,
        beatType: 'normal' as const,
        stateDelta: {
          conflictLevel: 0 as const,
          riskLevel: 0 as const,
          relationshipShift: 'none' as const,
          frameShift: 'none' as const
        },
        argumentHash: `fallback_${baseIdx}`,
        meta: {
          typingProfile: 'slow' as const,
          plannedDelayMs: 10000,
          messageStyle: 'short' as const
        }
      };
    });
  }
}

function getGenericContinuation(localeStyle: typeof LOCALE_STYLES['ko']): string {
  const continuations = [
    '그 부분은 더 생각해봐야 할 것 같아요',
    '흠, 일리가 있는 말이네요',
    '저도 그 점이 궁금했어요',
    '그런 관점도 있군요',
    '좀 더 구체적으로 말씀해주실 수 있나요?',
    '그건 확실히 논쟁의 여지가 있네요'
  ];
  return continuations[Math.floor(Math.random() * continuations.length)];
}

// ========== V59.1 드라마 비트 대사 품질 개선 ==========

/**
 * 🎯 V59.1: 핵심 드라마 비트의 대사 품질 검증 및 재생성
 * ignite, frame-clash, internal-split, cliffhanger 대사가 밋밋하면 강화
 */
async function enhanceDramaBeatDialogue(
  turns: WatchModeTurn[],
  input: WatchModeInput,
  speakerList: any[],
  localeStyle: typeof LOCALE_STYLES['ko'],
  traceId: string
): Promise<WatchModeTurn[]> {
  const result = [...turns];
  const dramaBeatTypes: (typeof turns[0]['beatType'])[] = ['ignite', 'frame-clash', 'internal-split', 'aftershock', 'cliffhanger'];
  
  // 핵심 드라마 비트 턴 찾기
  const dramaTurns = result
    .map((turn, idx) => ({ turn, idx }))
    .filter(({ turn }) => dramaBeatTypes.includes(turn.beatType));
  
  if (dramaTurns.length === 0) {
    console.log(`[WATCH] TRACE=${traceId} DRAMA_ENHANCE: No drama beats found`);
    return result;
  }
  
  // 대사 품질 체크: 너무 짧거나 평범한 대사 감지
  const weakDramaTurns = dramaTurns.filter(({ turn }) => {
    const text = turn.text || '';
    // 밋밋한 대사 패턴
    const isWeak = 
      text.length < 20 || 
      text.match(/^(네|예|아|음|글쎄|그래요|맞아요|그럴 수 있어요|일리가 있네요)/);
    return isWeak;
  });
  
  if (weakDramaTurns.length === 0) {
    console.log(`[WATCH] TRACE=${traceId} DRAMA_ENHANCE: All drama beats look strong`);
    return result;
  }
  
  console.log(`[WATCH] TRACE=${traceId} DRAMA_ENHANCE: Enhancing ${weakDramaTurns.length} weak drama turns`);
  
  // 각 약한 드라마 턴을 강화
  for (const { turn, idx } of weakDramaTurns) {
    const enhancedText = await enhanceSingleDramaTurn(turn, input, speakerList, localeStyle, traceId);
    if (enhancedText) {
      result[idx] = {
        ...result[idx],
        text: enhancedText
      };
      console.log(`[WATCH] TRACE=${traceId} DRAMA_ENHANCE: Enhanced turn ${turn.i} (${turn.beatType})`);
    }
  }
  
  return result;
}

/**
 * 단일 드라마 턴 대사 강화
 */
async function enhanceSingleDramaTurn(
  turn: WatchModeTurn,
  input: WatchModeInput,
  speakerList: any[],
  localeStyle: typeof LOCALE_STYLES['ko'],
  traceId: string
): Promise<string | null> {
  try {
    const beatDescriptions: Record<string, string> = {
      'ignite': '갈등을 점화하는 강렬한 도발적 발언. 상대방이 반응하지 않을 수 없는 자극적인 주장.',
      'frame-clash': '완전히 다른 프레임으로 반격. "그게 아니라 이건 ~의 문제야"처럼 논점 자체를 전환.',
      'internal-split': '같은 편이었던 사람이 배신/의심을 표현. "잠깐, 나도 그건 좀..."',
      'aftershock': '예상치 못한 폭로나 반전. 모두가 놀라는 새로운 정보.',
      'cliffhanger': '궁금증을 유발하는 열린 결말. 해결되지 않은 긴장감.'
    };
    
    const beatDesc = beatDescriptions[turn.beatType || 'normal'] || '일반적인 발언';
    
    const prompt = `당신은 예능 작가입니다.

화자: ${turn.speakerLabel}
주제: ${input.question}
비트 유형: ${turn.beatType}
요구사항: ${beatDesc}

현재 대사 (너무 밋밋함):
"${turn.text}"

위 대사를 더 드라마틱하고 시청자의 관심을 끄는 대사로 재작성하세요.

규칙:
- 스타일: ${localeStyle.style}
- 1-3문장, 단톡방 스타일
- 감정/긴장감 표현
- 구체적인 표현 사용

재작성된 대사만 출력 (따옴표 없이):`;

    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
    const result = await model.generateContent(prompt);
    const enhancedText = result.response.text().trim();
    
    // V402: Gemini 사용량 로깅 (향상)
    const enhanceUsageMetadata = (result.response as any).usageMetadata;
    if (enhanceUsageMetadata) {
      logGeminiUsage({
        model: 'gemini-2.0-flash',
        promptTokens: enhanceUsageMetadata.promptTokenCount || 0,
        completionTokens: enhanceUsageMetadata.candidatesTokenCount || 0,
        feature: 'scenario-generation',
      }).catch(err => console.error('[V402] Watch enhance logging failed:', err));
    }
    
    // 기본 검증
    if (enhancedText.length > 10 && enhancedText.length < 400) {
      return enhancedText;
    }
    
    return null;
    
  } catch (error) {
    console.error(`[WATCH] TRACE=${traceId} ENHANCE_ERROR:`, error);
    return null;
  }
}
