/**
 * V58.2 Entity Harvest Module
 * FullCatalog에서 엔티티(기관/인물/프로그램)를 추출하여 CandidatePool 생성
 */

export interface CandidatePool {
  orgs: string[];              // 기관/단체/회사 (방송사, 소속사, 협회, 법원, 경찰 등)
  people: string[];            // 실명 (공인만, 익명 제외)
  showsOrPlatforms: string[];  // 프로그램/채널/플랫폼
}

export interface FullCatalogEntry {
  id: number;
  title: string;
  snippet: string;
  source?: string;
  link?: string;
  displayLink?: string;
}

// 한국어 기관명 패턴
const ORG_PATTERNS = [
  // 방송사
  /(?:KBS|MBC|SBS|JTBC|tvN|OCN|채널A|TV조선|MBN|YTN|연합뉴스TV)/gi,
  /([\uAC00-\uD7AF]+)\s*(?:방송|방송국|채널|미디어)/g,
  // 소속사/엔터테인먼트
  /([\uAC00-\uD7AF]+)\s*(?:엔터테인먼트|엔터|기획|프로덕션|에이전시)/g,
  /(?:SM|JYP|YG|HYBE|하이브|빅히트|플레디스|스타쉽|안테나|울림|FNC|큐브)/gi,
  // 협회/단체
  /([\uAC00-\uD7AF]+)\s*(?:협회|연합회|조합|연맹|학회|위원회|재단)/g,
  /(?:연예매니지먼트협회|연매협|한국연예인협회|방송작가협회|PD연합회)/g,
  // 법률/제도 기관
  /(?:검찰|경찰|법원|대법원|헌법재판소|고등법원|지방법원)/g,
  /([\uAC00-\uD7AF]+)\s*(?:경찰서|검찰청|지검|고검|지청)/g,
  /(?:노동부|고용노동부|노동청|근로감독관|국세청|공정위|방통위|문체부)/g,
  // 회사/기업
  /([\uAC00-\uD7AF]+)\s*(?:그룹|홀딩스|주식회사|㈜)/g,
];

// 프로그램/플랫폼 패턴
const SHOW_PATTERNS = [
  // 예능/드라마 프로그램명 패턴 (따옴표로 감싸진 경우)
  /[「『"']([^「『"'」』"']+)[」』"']/g,
  // 프로그램명 뒤에 오는 패턴
  /([\uAC00-\uD7AF\w]+)\s*(?:프로그램|시즌\d*|제\d+회|방영|방송)/g,
  // 플랫폼
  /(?:유튜브|YouTube|네이버|카카오|인스타그램|틱톡|페이스북|트위터|X)/gi,
  /(?:넷플릭스|Netflix|왓챠|Watcha|웨이브|Wave|티빙|Tving|쿠팡플레이|디즈니\+?)/gi,
];

// 인물명 패턴 (한국어)
const PERSON_PATTERNS = [
  // 한국 이름 패턴 (2-4글자 한글)
  /(?<![가-힣])([가-힣]{2,4})(?:\s*씨|\s*대표|\s*PD|\s*작가|\s*감독|\s*변호사|\s*검사|\s*판사|\s*기자)/g,
  // 직함 앞에 오는 이름
  /([가-힣]{2,4})\s*(?:전|前|현)\s*(?:대표|이사|사장|회장|원장)/g,
];

// 익명 패턴 (제외 대상)
const ANONYMOUS_PATTERNS = [
  /[A-Z]씨/g,
  /[가-힣]+\s*관계자/g,
  /익명/g,
  /모\s*씨/g,
  /김\s*모\s*씨/g,
  /이\s*모\s*씨/g,
  /박\s*모\s*씨/g,
];

// 일반적인 역할명 (제외 대상)
const GENERIC_ROLE_NAMES = new Set([
  '기자', '연예부', '법조계', '관계자', '전문가', '평론가', '교수', '변호사',
  '검사', '판사', '피해자', '가해자', '대표', '매니저', '스태프', '제작진',
  '시청자', '네티즌', '팬', '안티', '구독자', '이용자', '소비자',
]);

/**
 * FullCatalog에서 엔티티를 추출하여 CandidatePool 생성
 * V58.2 개선: source 필드 우선 사용, sliding window 매칭, 상위 20개
 */
export function harvestEntities(catalog: FullCatalogEntry[]): CandidatePool {
  const orgsMap = new Map<string, number>(); // name -> frequency
  const peopleMap = new Map<string, number>();
  const showsMap = new Map<string, number>();
  
  // 1. 먼저 source 필드에서 직접 추출 (가장 신뢰성 높음)
  for (const entry of catalog) {
    if (entry.source && entry.source.trim().length >= 2 && entry.source.length <= 30) {
      const source = entry.source.trim();
      // source를 org로 직접 추가 (높은 가중치)
      orgsMap.set(source, (orgsMap.get(source) || 0) + 3);
    }
  }
  
  for (const entry of catalog) {
    const text = `${entry.title} ${entry.snippet} ${entry.source || ''}`;
    
    // 1. 기관명 추출 (regex 패턴)
    for (const pattern of ORG_PATTERNS) {
      const regex = new RegExp(pattern.source, pattern.flags);
      let match;
      while ((match = regex.exec(text)) !== null) {
        const org = (match[1] || match[0]).trim();
        if (org.length >= 2 && org.length <= 25 && !GENERIC_ROLE_NAMES.has(org)) {
          orgsMap.set(org, (orgsMap.get(org) || 0) + 1);
        }
      }
    }
    
    // 2. 프로그램/플랫폼 추출
    for (const pattern of SHOW_PATTERNS) {
      const regex = new RegExp(pattern.source, pattern.flags);
      let match;
      while ((match = regex.exec(text)) !== null) {
        const show = (match[1] || match[0]).trim();
        if (show.length >= 2 && show.length <= 30) {
          showsMap.set(show, (showsMap.get(show) || 0) + 1);
        }
      }
    }
    
    // 3. 인물명 추출 (익명 제외)
    for (const pattern of PERSON_PATTERNS) {
      const regex = new RegExp(pattern.source, pattern.flags);
      let match;
      while ((match = regex.exec(text)) !== null) {
        const person = (match[1] || match[0]).trim();
        let isAnonymous = ANONYMOUS_PATTERNS.some(p => p.test(person));
        if (!isAnonymous && person.length >= 2 && person.length <= 10 && !GENERIC_ROLE_NAMES.has(person)) {
          peopleMap.set(person, (peopleMap.get(person) || 0) + 1);
        }
      }
    }
    
    // 4. 직접 키워드 기반 기관 추출 (fallback)
    const directOrgKeywords = ['소속사', '엔터', '방송', '협회', '경찰', '검찰', '법원', '노동청'];
    for (const kw of directOrgKeywords) {
      if (text.includes(kw)) {
        const contextMatch = text.match(new RegExp(`([가-힣A-Za-z0-9]{2,10})\\s*${kw}`, 'g'));
        if (contextMatch) {
          for (const m of contextMatch) {
            orgsMap.set(m.trim(), (orgsMap.get(m.trim()) || 0) + 1);
          }
        }
        // 키워드 자체도 추가
        orgsMap.set(kw, (orgsMap.get(kw) || 0) + 1);
      }
    }
    
    // 5. source 필드에서 방송사/언론사 추출
    if (entry.source) {
      const source = entry.source.trim();
      if (source.length >= 2 && source.length <= 20) {
        orgsMap.set(source, (orgsMap.get(source) || 0) + 1);
      }
    }
  }
  
  // 고유명사 토큰 기반 보강
  for (const entry of catalog) {
    const text = `${entry.title} ${entry.snippet}`;
    
    // 따옴표로 감싸진 고유명사
    const quotedMatches = text.matchAll(/[「『"']([^「『"'」』"']{2,20})[」』"']/g);
    for (const match of quotedMatches) {
      const term = match[1].trim();
      if (/엔터|방송|협회|사|국|청|원|위/i.test(term)) {
        orgsMap.set(term, (orgsMap.get(term) || 0) + 1);
      } else if (/시즌|회|편|화/i.test(term)) {
        showsMap.set(term, (showsMap.get(term) || 0) + 1);
      }
    }
    
    // 대문자 영문 약어 (기관명)
    const acronyms = text.matchAll(/\b([A-Z]{2,6})\b/g);
    for (const match of acronyms) {
      const acronym = match[1];
      if (!['PD', 'MC', 'VJ', 'DJ', 'CEO', 'CFO', 'CTO', 'AI'].includes(acronym)) {
        orgsMap.set(acronym, (orgsMap.get(acronym) || 0) + 1);
      }
    }
    
    // 한글 2-4글자 이름 패턴 (직함 없이도)
    const koreanNames = text.matchAll(/(?<![가-힣])([가-힣]{2,4})(?![가-힣])/g);
    for (const match of koreanNames) {
      const name = match[1];
      if (!GENERIC_ROLE_NAMES.has(name) && !orgsMap.has(name)) {
        peopleMap.set(name, (peopleMap.get(name) || 0) + 1);
      }
    }
  }
  
  // 빈도순 정렬 후 상위 20개 반환 (no hard cap at 10)
  const sortByFreq = (map: Map<string, number>) => 
    [...map.entries()].sort((a, b) => b[1] - a[1]).map(e => e[0]);
  
  const orgs = sortByFreq(orgsMap).slice(0, 20);
  const people = sortByFreq(peopleMap).slice(0, 20);
  const showsOrPlatforms = sortByFreq(showsMap).slice(0, 20);
  
  return { orgs, people, showsOrPlatforms };
}

/**
 * 텍스트 정규화 (fuzzy matching용) - 공백 유지
 */
function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKC')             // Unicode 정규화
    .replace(/[^\w가-힣\s]/g, ' ') // 특수문자를 공백으로
    .replace(/\s+/g, ' ')          // 연속 공백 정리
    .trim();
}

/**
 * Jaccard 유사도 계산 (토큰 기반)
 */
function jaccardSimilarity(a: string, b: string): number {
  const setA = new Set(a.split(/\s+/).filter(t => t.length > 0));
  const setB = new Set(b.split(/\s+/).filter(t => t.length > 0));
  
  if (setA.size === 0 || setB.size === 0) return 0;
  
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  
  const union = setA.size + setB.size - intersection;
  return intersection / union;
}

/**
 * label 토큰화 후 FullCatalog에서 매칭되는 receipt ID 반환
 * V58.2 개선: fuzzy matching (Jaccard), 부분 매칭, 정규화 (공백 유지)
 */
export function findLinkedReceiptIds(
  label: string,
  catalog: FullCatalogEntry[]
): number[] {
  const linkedIds: number[] = [];
  
  // label에서 키워드 추출 (2글자 이상 한글/영문 토큰)
  const keywords = label.match(/[가-힣A-Za-z]{2,}/g) || [];
  
  // 일반적인 역할명은 매칭에서 제외
  const significantKeywords = keywords.filter(k => !GENERIC_ROLE_NAMES.has(k));
  
  // label 전체 정규화
  const normalizedLabel = normalizeText(label);
  
  for (const entry of catalog) {
    const normalizedTitle = normalizeText(entry.title);
    const normalizedSnippet = normalizeText(entry.snippet);
    const normalizedSource = normalizeText(entry.source || '');
    
    // 1. source 필드 직접 매칭 (가장 신뢰성 높음)
    if (normalizedSource.length >= 2) {
      for (const kw of significantKeywords) {
        const normalizedKw = normalizeText(kw);
        if (normalizedSource.includes(normalizedKw) || normalizedKw.includes(normalizedSource)) {
          linkedIds.push(entry.id);
          break;
        }
      }
    }
    
    // 2. title에서 부분 문자열 매칭
    for (const kw of significantKeywords) {
      const normalizedKw = normalizeText(kw);
      if (normalizedKw.length >= 2 && normalizedTitle.includes(normalizedKw)) {
        linkedIds.push(entry.id);
        break;
      }
    }
    
    // 3. Jaccard 유사도 기반 fuzzy matching (threshold 0.3)
    const titleSim = jaccardSimilarity(normalizedLabel, normalizedTitle);
    const snippetSim = jaccardSimilarity(normalizedLabel, normalizedSnippet);
    if (titleSim >= 0.3 || snippetSim >= 0.3) {
      linkedIds.push(entry.id);
    }
  }
  
  return [...new Set(linkedIds)]; // 중복 제거
}

/**
 * TRACE 로깅용 CandidatePool 요약
 */
export function summarizeCandidatePool(pool: CandidatePool): string {
  return `orgs=[${pool.orgs.slice(0, 5).join(',')}${pool.orgs.length > 5 ? '...' : ''}] ` +
         `people=[${pool.people.slice(0, 5).join(',')}${pool.people.length > 5 ? '...' : ''}] ` +
         `shows=[${pool.showsOrPlatforms.slice(0, 5).join(',')}${pool.showsOrPlatforms.length > 5 ? '...' : ''}]`;
}

// ============================================================
// V58.2: 8-Slot Based Perspective Casting System
// ============================================================

export interface PerspectiveSlot {
  slotId: string;
  slotName: string;
  priority: number;  // 1=highest
  candidateKeywords: string[];  // CandidatePool 매칭용 키워드
  archetypeTemplate: {
    name: string;
    role: string;
    dialoguePrefix: string;
  };
}

// 8개 슬롯 정의
/**
 * V58.2 12-SLOT PERSPECTIVE SYSTEM
 * 핵심 6슬롯 + 확장 6슬롯 = 12개 고정
 * 
 * Reality Cast (A층): FullCatalog에서 실명/실기관 우선
 * Perspective Cast (B층): 부족분은 archetype으로 보충
 */
export const PERSPECTIVE_SLOTS: PerspectiveSlot[] = [
  // ===== 핵심 6슬롯 (거의 매번 필요) =====
  {
    slotId: 'party1',
    slotName: '당사자 A',
    priority: 1,
    candidateKeywords: ['본인', '당사자', '피의자', '가해자', '피고', '피소인'],
    archetypeTemplate: {
      name: '당사자 A 대변인',
      role: '직접 관련 당사자',
      dialoguePrefix: '[당사자A 입장] '
    }
  },
  {
    slotId: 'party2',
    slotName: '당사자 B',
    priority: 2,
    candidateKeywords: ['상대방', '피해자', '고소인', '원고', '피고소인'],
    archetypeTemplate: {
      name: '당사자 B 대변인',
      role: '상대 당사자 측',
      dialoguePrefix: '[당사자B 입장] '
    }
  },
  {
    slotId: 'regulator',
    slotName: '규제자/정부/수사기관',
    priority: 3,
    candidateKeywords: ['FTC', 'DOJ', 'FCC', 'SEC', '경찰', '검찰', '법원', '공정위', '방통위', '노동부', '고용노동부', '국세청', '금감원'],
    archetypeTemplate: {
      name: '정부 규제기관 대변인',
      role: '규제/수사 기관',
      dialoguePrefix: '[규제기관 입장] '
    }
  },
  {
    slotId: 'platform',
    slotName: '플랫폼/유통자',
    priority: 4,
    candidateKeywords: ['YouTube', 'Meta', 'TikTok', 'X', 'Instagram', 'Facebook', '유튜브', '넷플릭스', '네이버', '카카오', 'KBS', 'MBC', 'SBS', 'JTBC', 'tvN'],
    archetypeTemplate: {
      name: '플랫폼 정책 담당자',
      role: '플랫폼/방송사 대표',
      dialoguePrefix: '[플랫폼 입장] '
    }
  },
  {
    slotId: 'victim_advocate',
    slotName: '피해자/당사자 영향권',
    priority: 5,
    candidateKeywords: ['피해자', '피해자 측', '대리인', '유족', '피해자 단체', '소비자', '이용자'],
    archetypeTemplate: {
      name: '피해자 측 대리인',
      role: '피해자 권익 대변',
      dialoguePrefix: '[피해자측 입장] '
    }
  },
  {
    slotId: 'factchecker',
    slotName: '팩트체커/검증자',
    priority: 6,
    candidateKeywords: ['FactCheck', 'PolitiFact', 'Snopes', 'AP', '팩트체크', '검증', 'SNU팩트체크', '뉴스톱'],
    archetypeTemplate: {
      name: '팩트체크 전문가',
      role: '사실 검증 기관',
      dialoguePrefix: '[팩트체크] '
    }
  },
  // ===== 확장 6슬롯 (사건 성격 따라 채움) =====
  {
    slotId: 'association',
    slotName: '업계 단체/협회',
    priority: 7,
    candidateKeywords: ['협회', '연합회', '조합', '연맹', '연매협', '노조', '단체', '학회', '위원회'],
    archetypeTemplate: {
      name: '업계 협회 대표',
      role: '업계 단체 대변인',
      dialoguePrefix: '[업계 입장] '
    }
  },
  {
    slotId: 'expert1',
    slotName: '전문가 1 (법률/기술/경제)',
    priority: 8,
    candidateKeywords: ['변호사', '법률', '교수', '박사', '연구원', '애널리스트'],
    archetypeTemplate: {
      name: '법률/기술 전문가',
      role: '분야별 전문가',
      dialoguePrefix: '[전문가 의견] '
    }
  },
  {
    slotId: 'expert2',
    slotName: '전문가 2 (반대 성향/다른 분야)',
    priority: 9,
    candidateKeywords: ['평론가', '칼럼니스트', '전문위원', '자문', '컨설턴트'],
    archetypeTemplate: {
      name: '반대 측 전문가',
      role: '대안적 시각 제공',
      dialoguePrefix: '[다른 시각] '
    }
  },
  {
    slotId: 'journalist',
    slotName: '언론 대표',
    priority: 10,
    candidateKeywords: ['기자', '뉴스', '매체', '언론', '조선일보', '중앙일보', '동아일보', '한겨레', '경향신문'],
    archetypeTemplate: {
      name: '탐사보도 기자',
      role: '언론/미디어 대표',
      dialoguePrefix: '[언론 보도] '
    }
  },
  {
    slotId: 'public',
    slotName: '대중 여론 대표',
    priority: 11,
    candidateKeywords: ['네티즌', '팬', '커뮤니티', '시청자', '대중', '여론', '댓글', 'SNS'],
    archetypeTemplate: {
      name: '온라인 여론 대변인',
      role: '대중/커뮤니티 반응',
      dialoguePrefix: '[여론 반응] '
    }
  },
  {
    slotId: 'competitor',
    slotName: '경쟁자/반사이익 플레이어',
    priority: 12,
    candidateKeywords: ['경쟁', '라이벌', '대안', '경쟁사', '경쟁 플랫폼', '경쟁 후보'],
    archetypeTemplate: {
      name: '경쟁자 측 대변인',
      role: '경쟁/대안 세력',
      dialoguePrefix: '[경쟁자 시각] '
    }
  },
];

export interface CastedPerspective {
  name: string;
  role: string;
  dialogue: string;
  label: string;
  basis: 'catalog' | 'archetype';
  linkedReceiptIds: number[];
  slotId: string;
}

/**
 * 도메인별 경쟁자 결정형 룰 테이블
 * catalog에서 경쟁자를 찾지 못했을 때 도메인에 따라 archetype 제공
 */
const DOMAIN_COMPETITOR_TABLE: Record<string, { name: string; role: string }> = {
  entertainment: { name: '경쟁 기획사', role: '경쟁 연예 기획사' },
  tech: { name: '경쟁 플랫폼', role: '대안 플랫폼 대표' },
  politics: { name: '야당/경쟁 정치세력', role: '정치적 반대 세력' },
  economy: { name: '경쟁 기업', role: '경쟁 업체 대표' },
  sports: { name: '라이벌 팀/선수', role: '스포츠 경쟁 관계' },
  default: { name: '대안 제시자', role: '경쟁/대안 세력' }
};

/**
 * 질문에서 도메인 감지 (경쟁자 슬롯용)
 */
function detectDomain(question: string, catalog: FullCatalogEntry[]): string {
  const text = `${question} ${catalog.map(c => c.title).join(' ')}`.toLowerCase();
  
  if (/연예|엔터|아이돌|가수|배우|드라마|예능/.test(text)) return 'entertainment';
  if (/플랫폼|앱|it|테크|기술|ai|소프트웨어|유튜브|넷플릭스/.test(text)) return 'tech';
  if (/정치|선거|대통령|국회|여당|야당|정권/.test(text)) return 'politics';
  if (/경제|주식|금융|투자|기업|회사/.test(text)) return 'economy';
  if (/스포츠|축구|야구|농구|올림픽|선수|팀/.test(text)) return 'sports';
  
  return 'default';
}

/**
 * V58.2: 12-Slot Perspective Casting (결정론적)
 * 
 * A층 Reality Cast: FullCatalog에서 실명/실기관 우선
 * B층 Perspective Cast: 부족분은 archetype으로 보충
 * 
 * 규칙:
 * 1. catalog entities → slot 우선 할당
 * 2. CandidatePool 매칭 → slot 할당
 * 3. archetype fallback → 12개 완성
 * 4. 경쟁자 슬롯은 도메인별 테이블 사용
 * 5. 추가 검색 절대 금지 (SEARCH_LOCK)
 */
export function slotBasedCasting(
  candidatePool: CandidatePool,
  catalog: FullCatalogEntry[],
  userQuestion: string,
  targetCount: number = 12
): CastedPerspective[] {
  const isKorean = /[\uAC00-\uD7AF]/.test(userQuestion);
  const usedLabels = new Set<string>();
  const perspectives: CastedPerspective[] = [];
  const usedSlots = new Set<string>();
  
  // === Phase 1: Catalog Entity 추출 ===
  const catalogEntities: { name: string; receiptId: number; type: 'source' | 'title' }[] = [];
  const seenNames = new Set<string>();
  
  // 1a. source 필드에서 추출 (최우선)
  for (const entry of catalog) {
    if (entry.source && entry.source.trim().length >= 2 && entry.source.length <= 30) {
      const source = entry.source.trim();
      const normalized = source.toLowerCase();
      if (!seenNames.has(normalized) && 
          !normalized.includes('naver') && !normalized.includes('daum') &&
          !normalized.includes('google') && !normalized.includes('news.')) {
        seenNames.add(normalized);
        catalogEntities.push({ name: source, receiptId: entry.id, type: 'source' });
      }
    }
  }
  
  // 1b. title에서 엔티티 추출
  for (const entry of catalog) {
    if (catalogEntities.length >= 8) break;
    
    // 따옴표 안 텍스트
    const quotedMatches = entry.title.matchAll(/[「『"']([^「『"'」』"']{2,15})[」』"']/g);
    for (const match of quotedMatches) {
      const term = match[1].trim();
      if (term.length >= 2 && !seenNames.has(term.toLowerCase()) && !GENERIC_ROLE_NAMES.has(term)) {
        seenNames.add(term.toLowerCase());
        catalogEntities.push({ name: term, receiptId: entry.id, type: 'title' });
      }
    }
    
    // 한글 기관명 패턴
    const orgMatches = entry.title.matchAll(/([가-힣]{2,8})(방송|엔터|협회|소속사|경찰|검찰|법원|위원회)/g);
    for (const match of orgMatches) {
      const fullOrg = match[0].trim();
      if (!seenNames.has(fullOrg.toLowerCase())) {
        seenNames.add(fullOrg.toLowerCase());
        catalogEntities.push({ name: fullOrg, receiptId: entry.id, type: 'title' });
      }
    }
    
    // 영문 조직명
    const englishOrgs = entry.title.matchAll(/\b([A-Z][A-Za-z]{1,19}(?:\s+[A-Z][a-z]+)*)\b/g);
    for (const match of englishOrgs) {
      const org = match[1].trim();
      if (org.length >= 2 && !seenNames.has(org.toLowerCase()) && 
          !['The', 'This', 'That', 'With', 'From', 'About'].includes(org)) {
        seenNames.add(org.toLowerCase());
        catalogEntities.push({ name: org, receiptId: entry.id, type: 'title' });
      }
    }
  }
  
  // === Phase 2: 슬롯별 할당 (catalog 우선) ===
  for (const slot of PERSPECTIVE_SLOTS) {
    if (perspectives.length >= targetCount) break;
    
    let assigned = false;
    
    // 2a. catalogEntities에서 슬롯 키워드 매칭
    for (const entity of catalogEntities) {
      if (usedLabels.has(entity.name.toLowerCase())) continue;
      
      const matchesSlot = slot.candidateKeywords.some(kw => 
        entity.name.toLowerCase().includes(kw.toLowerCase())
      );
      
      if (matchesSlot) {
        const label = generateLabel(entity.name, 'org', slot, isKorean);
        usedLabels.add(entity.name.toLowerCase());
        usedLabels.add(label.toLowerCase());
        
        perspectives.push({
          name: entity.name,
          role: slot.archetypeTemplate.role,
          dialogue: `${slot.archetypeTemplate.dialoguePrefix}${entity.name}의 입장에서 분석이 필요합니다.`,
          label,
          basis: 'catalog',
          linkedReceiptIds: [entity.receiptId],
          slotId: slot.slotId
        });
        usedSlots.add(slot.slotId);
        assigned = true;
        break;
      }
    }
    
    if (assigned) continue;
    
    // 2b. CandidatePool에서 매칭
    const allCandidates = [
      ...candidatePool.orgs.map(c => ({ name: c, type: 'org' as const })),
      ...candidatePool.people.map(c => ({ name: c, type: 'people' as const })),
      ...candidatePool.showsOrPlatforms.map(c => ({ name: c, type: 'show' as const })),
    ];
    
    for (const candidate of allCandidates) {
      if (usedLabels.has(candidate.name.toLowerCase())) continue;
      
      const matchesSlot = slot.candidateKeywords.some(kw => 
        candidate.name.toLowerCase().includes(kw.toLowerCase())
      );
      
      if (matchesSlot) {
        const linkedIds = findLinkedReceiptIds(candidate.name, catalog);
        const label = generateLabel(candidate.name, candidate.type, slot, isKorean);
        
        usedLabels.add(candidate.name.toLowerCase());
        usedLabels.add(label.toLowerCase());
        
        perspectives.push({
          name: candidate.name,
          role: slot.archetypeTemplate.role,
          dialogue: `${slot.archetypeTemplate.dialoguePrefix}${candidate.name}의 입장에서 분석이 필요합니다.`,
          label,
          basis: linkedIds.length > 0 ? 'catalog' : 'archetype',
          linkedReceiptIds: linkedIds,
          slotId: slot.slotId
        });
        usedSlots.add(slot.slotId);
        assigned = true;
        break;
      }
    }
    
    if (assigned) continue;
    
    // 2c. 경쟁자 슬롯 특별 처리 (도메인 기반)
    if (slot.slotId === 'competitor') {
      const domain = detectDomain(userQuestion, catalog);
      const competitorTemplate = DOMAIN_COMPETITOR_TABLE[domain] || DOMAIN_COMPETITOR_TABLE.default;
      
      perspectives.push({
        name: competitorTemplate.name,
        role: competitorTemplate.role,
        dialogue: `${slot.archetypeTemplate.dialoguePrefix}${competitorTemplate.name}의 시각에서 분석합니다.`,
        label: competitorTemplate.name,
        basis: 'archetype',
        linkedReceiptIds: [],
        slotId: slot.slotId
      });
      usedSlots.add(slot.slotId);
      continue;
    }
    
    // 2d. Archetype fallback
    const template = slot.archetypeTemplate;
    if (!usedLabels.has(template.name.toLowerCase())) {
      usedLabels.add(template.name.toLowerCase());
      
      perspectives.push({
        name: template.name,
        role: template.role,
        dialogue: `${template.dialoguePrefix}이 사안에 대한 분석이 필요합니다.`,
        label: template.name,
        basis: 'archetype',
        linkedReceiptIds: [],
        slotId: slot.slotId
      });
      usedSlots.add(slot.slotId);
    }
  }
  
  return perspectives;
}

/**
 * V58.2 ensure12Slots: 12개 perspectives 보장
 * slotBasedCasting 결과가 12개 미만이면 archetype으로 채움
 */
export function ensure12Slots(
  perspectives: CastedPerspective[],
  isKorean: boolean = true
): CastedPerspective[] {
  const result = [...perspectives];
  const usedSlots = new Set(result.map(p => p.slotId));
  const usedLabels = new Set(result.map(p => p.label.toLowerCase()));
  
  for (const slot of PERSPECTIVE_SLOTS) {
    if (result.length >= 12) break;
    if (usedSlots.has(slot.slotId)) continue;
    
    const template = slot.archetypeTemplate;
    if (!usedLabels.has(template.name.toLowerCase())) {
      usedLabels.add(template.name.toLowerCase());
      
      result.push({
        name: template.name,
        role: template.role,
        dialogue: `${template.dialoguePrefix}이 사안에 대한 분석이 필요합니다.`,
        label: template.name,
        basis: 'archetype',
        linkedReceiptIds: [],
        slotId: slot.slotId
      });
      usedSlots.add(slot.slotId);
    }
  }
  
  return result;
}

/**
 * 후보 이름과 타입에 따라 표시용 라벨 생성 (12슬롯 지원)
 */
function generateLabel(
  name: string,
  type: 'org' | 'people' | 'show',
  slot: PerspectiveSlot,
  isKorean: boolean
): string {
  if (type === 'people') {
    return name; // 실명은 그대로 사용
  }
  
  if (type === 'show') {
    return isKorean ? `'${name}' 관계자` : `'${name}' Representative`;
  }
  
  // type === 'org'
  const slotLabelMap: Record<string, { ko: string; en: string }> = {
    party1: { ko: `${name} 측`, en: `${name} Side` },
    party2: { ko: `${name} 측`, en: `${name} Side` },
    regulator: { ko: `${name} 관계자`, en: `${name} Official` },
    platform: { ko: `${name} 정책팀`, en: `${name} Policy Team` },
    victim_advocate: { ko: `${name} 대리인`, en: `${name} Advocate` },
    factchecker: { ko: `${name} 검증팀`, en: `${name} Verification Team` },
    association: { ko: `${name} 대표`, en: `${name} Representative` },
    expert1: { ko: `${name} 전문가`, en: `${name} Expert` },
    expert2: { ko: `${name} 전문가`, en: `${name} Expert` },
    journalist: { ko: `${name} 기자`, en: `${name} Reporter` },
    public: { ko: `${name} 여론`, en: `${name} Public Opinion` },
    competitor: { ko: `${name} 측`, en: `${name} Side` },
  };
  
  const labels = slotLabelMap[slot.slotId];
  if (labels) {
    return isKorean ? labels.ko : labels.en;
  }
  
  return name;
}

/**
 * V58.2 Validator: Enhanced validation with catalog/org/people requirements
 */
export interface V58_2_ValidationResult {
  isValid: boolean;
  totalCount: number;
  catalogCount: number;
  archetypeCount: number;
  orgBasedCount: number;
  peopleBasedCount: number;
  mappingFailureRate: number;
  failureReasons: string[];
}

export function validateV58_2(perspectives: CastedPerspective[]): V58_2_ValidationResult {
  const totalCount = perspectives.length;
  const catalogCount = perspectives.filter(p => p.basis === 'catalog').length;
  const archetypeCount = perspectives.filter(p => p.basis === 'archetype').length;
  
  // 12슬롯 기준 org 슬롯: regulator, platform, association, expert1, expert2, journalist
  const orgBasedCount = perspectives.filter(p => 
    ['regulator', 'platform', 'association', 'factchecker', 'expert1', 'expert2', 'journalist'].includes(p.slotId)
  ).length;
  const peopleBasedCount = perspectives.filter(p => 
    ['party1', 'party2', 'victim_advocate'].includes(p.slotId)
  ).length;
  
  // competitor 슬롯 존재 여부
  const hasCompetitor = perspectives.some(p => p.slotId === 'competitor');
  
  const totalWithLinkedIds = perspectives.filter(p => p.linkedReceiptIds.length > 0).length;
  const mappingFailureRate = totalCount > 0 ? ((totalCount - totalWithLinkedIds) / totalCount) * 100 : 100;
  
  const failureReasons: string[] = [];
  
  // 12슬롯 기준으로 변경
  if (totalCount < 12) {
    failureReasons.push(`count_insufficient: ${totalCount} < 12`);
  }
  if (catalogCount < 3) {
    failureReasons.push(`catalog_insufficient: ${catalogCount} < 3`);
  }
  if (orgBasedCount < 2) {
    failureReasons.push(`org_insufficient: ${orgBasedCount} < 2`);
  }
  if (!hasCompetitor) {
    failureReasons.push(`competitor_missing`);
  }
  
  return {
    isValid: failureReasons.length === 0,
    totalCount,
    catalogCount,
    archetypeCount,
    orgBasedCount,
    peopleBasedCount,
    mappingFailureRate,
    failureReasons
  };
}

/**
 * V80.3 Enhancement: Real-Name People Enrichment Interface
 * publicFigureTitles DB 매칭 결과 및 LLM 제안 전문가를 담는 인터페이스
 */
export interface EnrichedPerson {
  name: string;              // 인물명
  title: string;             // 직함 (DB에서 가져온 값 또는 LLM 제안)
  source: 'db' | 'llm' | 'harvest';  // 출처: DB 매칭 / LLM 제안 / 원본 추출
  confidence: number;        // 신뢰도 (0-1)
}

export interface EnrichedCandidatePool extends CandidatePool {
  enrichedPeople: EnrichedPerson[];  // 실명 인물 + 직함 정보
}

/**
 * V80.3: Enrich harvested people with publicFigureTitles DB matching
 * FullCatalog에서 추출된 인물명을 DB와 매칭하여 직함 정보 추가
 * 
 * @param harvestedPeople - entityHarvest에서 추출된 인물 목록
 * @param getPublicFigureTitlesFn - storage.getPublicFigureTitles 함수
 * @returns EnrichedPerson[] - DB 매칭된 실명 인물 목록
 */
export async function enrichWithPublicFigureTitles(
  harvestedPeople: string[],
  getPublicFigureTitlesFn: (names: string[]) => Promise<Array<{ name: string; title: string; nameVariants?: any }>>
): Promise<EnrichedPerson[]> {
  if (harvestedPeople.length === 0) {
    console.log('[🎯 V80.3] No harvested people to enrich');
    return [];
  }
  
  console.log(`[🎯 V80.3] Enriching ${harvestedPeople.length} harvested people with DB...`);
  
  try {
    // DB에서 인물 직함 조회
    const dbMatches = await getPublicFigureTitlesFn(harvestedPeople);
    
    // DB 매칭 결과를 Map으로 변환
    const titleMap = new Map<string, string>();
    for (const match of dbMatches) {
      titleMap.set(match.name.toLowerCase(), match.title);
      // nameVariants도 체크
      if (match.nameVariants && Array.isArray(match.nameVariants)) {
        for (const variant of match.nameVariants) {
          titleMap.set(String(variant).toLowerCase(), match.title);
        }
      }
    }
    
    // 결과 생성
    const enrichedPeople: EnrichedPerson[] = [];
    for (const person of harvestedPeople) {
      const normalizedName = person.toLowerCase();
      const dbTitle = titleMap.get(normalizedName);
      
      if (dbTitle) {
        enrichedPeople.push({
          name: person,
          title: dbTitle,
          source: 'db',
          confidence: 1.0  // DB 매칭은 높은 신뢰도
        });
        console.log(`[🎯 V80.3] ✅ DB match: "${person}" → "${dbTitle}"`);
      } else {
        enrichedPeople.push({
          name: person,
          title: '',  // 직함 없음
          source: 'harvest',
          confidence: 0.5  // 추출만 된 경우 중간 신뢰도
        });
      }
    }
    
    const dbMatchCount = enrichedPeople.filter(p => p.source === 'db').length;
    console.log(`[🎯 V80.3] DB enrichment result: ${dbMatchCount}/${harvestedPeople.length} matched`);
    
    return enrichedPeople;
  } catch (error) {
    console.error('[🎯 V80.3] DB enrichment error:', error);
    // 에러 시 원본 반환
    return harvestedPeople.map(name => ({
      name,
      title: '',
      source: 'harvest' as const,
      confidence: 0.3
    }));
  }
}

/**
 * V80.3: Suggest famous experts using LLM internal knowledge
 * 실명 인물이 5명 미만일 때 LLM을 사용해 해당 주제의 유명 전문가 제안
 * 
 * @param topic - 토론 주제
 * @param existingPeople - 이미 추출된 실명 인물 목록
 * @param targetCount - 목표 실명 인물 수 (기본 5명)
 * @param language - 언어 (ko/en/ja)
 * @returns EnrichedPerson[] - LLM이 제안한 전문가 목록
 */
export async function suggestFamousExperts(
  topic: string,
  existingPeople: EnrichedPerson[],
  targetCount: number = 5,
  language: 'ko' | 'en' | 'ja' = 'ko'
): Promise<EnrichedPerson[]> {
  // 🎯 V80.3 Fix: GEMINI_API_KEY 체크 - 없으면 graceful fallback
  const geminiApiKey = process.env.GEMINI_API_KEY;
  if (!geminiApiKey || geminiApiKey.trim() === '') {
    console.log(`[🎯 V80.3] ⚠️ GEMINI_API_KEY not set, skipping LLM expert suggestion`);
    return [];
  }
  
  // 이미 충분한 실명 인물이 있으면 패스
  const realNameCount = existingPeople.filter(p => p.source === 'db' || p.confidence >= 0.7).length;
  if (realNameCount >= targetCount) {
    console.log(`[🎯 V80.3] Already have ${realNameCount} real-name people (target: ${targetCount}), skipping LLM suggestion`);
    return [];
  }
  
  const neededCount = targetCount - realNameCount;
  console.log(`[🎯 V80.3] Need ${neededCount} more real-name experts, calling LLM...`);
  
  try {
    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(geminiApiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
    
    const existingNames = existingPeople.map(p => p.name).join(', ');
    
    const prompts: Record<string, string> = {
      ko: `다음 주제에 대해 토론할 수 있는 세계적으로 유명한 실제 인물 ${neededCount}명을 추천해주세요.
주제: "${topic}"

제외할 인물 (이미 포함됨): ${existingNames || '없음'}

조건:
1. 실제로 존재하는 유명인 (정치인, CEO, 학자, 전문가, 유명인사 등)
2. 해당 주제에 대해 발언하거나 관련 있는 인물
3. 일반인, 가상 인물, 역할명(팩트체커, 전문가 등) 제외
4. 반드시 실명(full name) 사용
5. ⚠️ 반드시 한국어로 응답: 이름과 직함 모두 한글로 작성 (예: "이수만", "SM엔터테인먼트 전 회장")
6. ⚠️ 외국인 이름도 한글 표기 사용 (예: "Simon Cowell" → "사이먼 코웰", "Elon Musk" → "일론 머스크")

JSON 형식으로만 응답:
[{"name": "한글 실명", "title": "한글 직함"}]`,
      en: `Recommend ${neededCount} globally famous real people who can discuss this topic.
Topic: "${topic}"

Exclude (already included): ${existingNames || 'none'}

Requirements:
1. Real, famous people (politicians, CEOs, scholars, experts, celebrities)
2. People who have spoken about or are relevant to this topic
3. No fictional characters, generic roles (fact-checker, expert, etc.)
4. Must use full real names

Respond in JSON only:
[{"name": "Full Name", "title": "Current Title"}]`,
      ja: `このトピックについて議論できる世界的に有名な実在の人物${neededCount}名を推薦してください。
トピック: "${topic}"

除外する人物 (既に含まれている): ${existingNames || 'なし'}

条件:
1. 実在する有名人 (政治家、CEO、学者、専門家、著名人など)
2. このトピックについて発言したか関連がある人物
3. 架空の人物、一般的な役割名 (ファクトチェッカー、専門家など) は除外
4. 必ずフルネームを使用

JSON形式のみで回答:
[{"name": "フルネーム", "title": "現在の肩書"}]`
    };
    
    const result = await model.generateContent(prompts[language] || prompts.ko);
    const responseText = result.response.text().trim();
    
    // JSON 파싱
    const jsonMatch = responseText.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      console.error('[🎯 V80.3] LLM response not valid JSON:', responseText.substring(0, 100));
      return [];
    }
    
    const parsed = JSON.parse(jsonMatch[0]) as Array<{ name: string; title: string }>;
    
    // Generic name 필터링 (V78.6 방식 적용)
    // 🔥 V82.2c: 수식어 붙은 generic 이름도 차단하되, 실명+직함은 허용
    // 예: "기술 비평가" (X) vs "김철수 비평가" (O - 3자 실명 포함)
    const GENERIC_PATTERNS = [
      /^(participant|참여자|참가자|패널|panelist|host|사회자|진행자)$/i,
      /^(expert|전문가|analyst|분석가|critic|비평가|observer|관찰자)$/i,
      /^(speaker|발언자|guest|게스트|commentator|해설자)$/i,
      /^(팩트체커|fact.?checker|moderator|중재자|리포터|reporter)$/i,
    ];
    
    // 🔥 V82.2c: 별도 함수로 수식어+generic 조합 체크 (실명 3자 이상은 허용)
    const isModifierPlusGeneric = (name: string): boolean => {
      const genericSuffixes = ['비평가', '평론가', '전문가', '분석가', '관찰자', '진행자', 'critic', 'expert', 'analyst', 'observer'];
      const lower = name.toLowerCase();
      
      for (const suffix of genericSuffixes) {
        if (lower.endsWith(suffix)) {
          const prefix = name.slice(0, -suffix.length).trim();
          // 3자 이상 한글 (실명 가능성) 또는 영문 이름 형태 (Capitalized) → 허용
          if (/^[가-힣]{3,}$/.test(prefix) || /^[A-Z][a-z]+(\s+[A-Z][a-z]+)*$/.test(prefix)) {
            return false; // 실명 + 역할 → generic 아님
          }
          return true; // 수식어 + 역할 → generic
        }
      }
      return false;
    };
    
    const suggestedExperts: EnrichedPerson[] = [];
    for (const item of parsed) {
      if (!item.name || !item.title) continue;
      
      // Generic name 체크 (기본 패턴 + 수식어+역할 조합)
      const isGeneric = GENERIC_PATTERNS.some(p => p.test(item.name)) || isModifierPlusGeneric(item.name);
      if (isGeneric) {
        console.log(`[🎯 V82.2c] ⚠️ Skipping generic name from LLM: "${item.name}"`);
        continue;
      }
      
      // 이미 존재하는 이름 체크
      const exists = existingPeople.some(p => 
        p.name.toLowerCase() === item.name.toLowerCase()
      );
      if (exists) continue;
      
      suggestedExperts.push({
        name: item.name,
        title: item.title,
        source: 'llm',
        confidence: 0.8  // LLM 제안은 높은 신뢰도
      });
      
      console.log(`[🎯 V80.3] 💡 LLM suggested: "${item.name}" (${item.title})`);
      
      if (suggestedExperts.length >= neededCount) break;
    }
    
    console.log(`[🎯 V80.3] LLM suggested ${suggestedExperts.length} experts`);
    return suggestedExperts;
    
  } catch (error) {
    console.error('[🎯 V80.3] LLM expert suggestion error:', error);
    return [];
  }
}

/**
 * V80.3: Complete enrichment pipeline
 * DB 매칭 + LLM 제안을 통합한 실명 인물 확보 파이프라인
 * 
 * @param candidatePool - 원본 CandidatePool
 * @param topic - 토론 주제
 * @param getPublicFigureTitlesFn - DB 조회 함수
 * @param language - 언어
 * @returns EnrichedCandidatePool - 강화된 후보 풀
 */
export async function enrichCandidatePool(
  candidatePool: CandidatePool,
  topic: string,
  getPublicFigureTitlesFn: (names: string[]) => Promise<Array<{ name: string; title: string; nameVariants?: any }>>,
  language: 'ko' | 'en' | 'ja' = 'ko'
): Promise<EnrichedCandidatePool> {
  console.log(`[🎯 V80.3] Starting candidate pool enrichment...`);
  console.log(`[🎯 V80.3] Input: ${candidatePool.people.length} people, ${candidatePool.orgs.length} orgs`);
  
  // Step 1: DB 매칭
  const enrichedFromDB = await enrichWithPublicFigureTitles(
    candidatePool.people,
    getPublicFigureTitlesFn
  );
  
  // Step 2: LLM 제안 (실명 인물 5명 미만일 때)
  const llmSuggestions = await suggestFamousExperts(
    topic,
    enrichedFromDB,
    5,  // 목표 5명
    language
  );
  
  // Step 3: 결과 통합
  const allEnriched = [...enrichedFromDB, ...llmSuggestions];
  
  // 실명 인물 통계
  const dbCount = allEnriched.filter(p => p.source === 'db').length;
  const llmCount = allEnriched.filter(p => p.source === 'llm').length;
  const harvestCount = allEnriched.filter(p => p.source === 'harvest').length;
  
  console.log(`[🎯 V80.3] Enrichment complete: DB=${dbCount}, LLM=${llmCount}, harvest=${harvestCount}, total=${allEnriched.length}`);
  
  return {
    ...candidatePool,
    enrichedPeople: allEnriched
  };
}

// ════════════════════════════════════════════════════════════════════════════
// 🎯 V81.0: Public Figure vs Role-Based Speaker Scoring
// 실명 인물(Public Figures) 80% 이상 쿼터 보장
// ════════════════════════════════════════════════════════════════════════════

/**
 * V81.0: 실명 인물인지 역할 기반 화자인지 분류
 * @returns true if public figure (실명), false if role-based (역할)
 */
export function isPublicFigure(name: string): boolean {
  const normalized = name.trim().toLowerCase();
  
  // 역할 기반 패턴 (Public Figure가 아님)
  const ROLE_PATTERNS = [
    // 일반 역할명
    /^(참여자|패널|화자|speaker|participant|guest|게스트)/i,
    /^(전문가|expert|analyst|분석가|평론가|critic)/i,
    /^(관계자|대표|측|side|representative|official)/i,
    /^(기자|reporter|journalist|언론인|취재원)/i,
    /^(팩트체커|fact.?checker|검증자|verifier)/i,
    /^(피해자|가해자|victim|perpetrator)/i,
    /^(증인|목격자|witness|observer|관찰자)/i,
    /^(변호사|검사|판사|attorney|prosecutor|judge)/i,
    /^(교수|professor|학자|scholar|연구원|researcher)/i,
    // 한국어 역할 + 숫자 패턴 (예: "전문가 1", "패널 2")
    /(전문가|분석가|패널|참여자|화자)\s*\d+/i,
    // 영문 역할 + 숫자 패턴 (예: "Expert 1", "Panelist 2")
    /(expert|analyst|panelist|participant|speaker)\s*\d+/i,
    // 대변인 패턴 (예: "당사자 A 대변인")
    /.*(대변인|spokesperson|representative)$/i,
    // 익명 패턴
    /^[A-Z]\s*씨$/i,
    /[가-힣]\s*모\s*씨/,
  ];
  
  // 역할 기반 패턴 매칭
  for (const pattern of ROLE_PATTERNS) {
    if (pattern.test(normalized)) {
      return false;
    }
  }
  
  // GENERIC_ROLE_NAMES 체크
  if (GENERIC_ROLE_NAMES.has(name.trim())) {
    return false;
  }
  
  // 최소 이름 길이 체크 (한글 2글자, 영문 3글자 이상)
  const koreanCharCount = (name.match(/[가-힣]/g) || []).length;
  const englishCharCount = (name.match(/[a-zA-Z]/g) || []).length;
  
  if (koreanCharCount >= 2 || englishCharCount >= 3) {
    return true;  // 실명으로 간주
  }
  
  return false;
}

/**
 * V81.0: CastedPerspective 배열에서 실명 인물 비율 계산
 */
export function calculatePublicFigureRatio(perspectives: CastedPerspective[]): {
  total: number;
  publicFigures: number;
  roleBased: number;
  ratio: number;  // 0-1 사이 값
  meetsQuota: boolean;  // 80% 이상인지
} {
  const publicFigures = perspectives.filter(p => isPublicFigure(p.name));
  const roleBased = perspectives.filter(p => !isPublicFigure(p.name));
  
  const ratio = perspectives.length > 0 
    ? publicFigures.length / perspectives.length 
    : 0;
  
  return {
    total: perspectives.length,
    publicFigures: publicFigures.length,
    roleBased: roleBased.length,
    ratio,
    meetsQuota: ratio >= 0.8
  };
}

/**
 * V81.0: 80% 실명 쿼터 달성을 위한 perspectives 정렬 및 보완
 * 카디널리티(개수)를 유지하면서 실명 인물 우선순위 적용
 * 
 * 핵심 변경사항 (V81.0 Fix):
 * - 원본 개수를 절대 줄이지 않음 (카디널리티 보장)
 * - 역할 기반 화자를 삭제하지 않고, 우선순위만 재정렬
 * - 실명 80% 미달 시 경고 로그만 출력 (후속 LLM enrichment에서 보완)
 */
export function enforcePublicFigureQuota(
  perspectives: CastedPerspective[],
  minCount: number = 5,
  targetRatio: number = 0.8
): CastedPerspective[] {
  const stats = calculatePublicFigureRatio(perspectives);
  
  console.log(`[V81.0_QUOTA] Input: ${stats.total} perspectives, ${stats.publicFigures} public figures (${(stats.ratio * 100).toFixed(1)}%)`);
  
  // 이미 쿼터 충족 시 그대로 반환
  if (stats.meetsQuota) {
    console.log(`[V81.0_QUOTA] ✅ Quota met: ${(stats.ratio * 100).toFixed(1)}% >= 80%`);
    return perspectives;
  }
  
  // 쿼터 미달 시 경고 (카디널리티는 유지)
  console.log(`[V81.0_QUOTA] ⚠️ Quota not met: ${(stats.ratio * 100).toFixed(1)}% < 80% - consider LLM enrichment`);
  
  // 실명 인물 우선 정렬 (catalog 기반 > archetype 기반, 실명 > 역할)
  // 개수는 유지하되 순서만 변경
  const sorted = [...perspectives].sort((a, b) => {
    const aIsPublic = isPublicFigure(a.name) ? 1 : 0;
    const bIsPublic = isPublicFigure(b.name) ? 1 : 0;
    const aCatalog = a.basis === 'catalog' ? 1 : 0;
    const bCatalog = b.basis === 'catalog' ? 1 : 0;
    
    // 1. 실명 우선
    if (aIsPublic !== bIsPublic) return bIsPublic - aIsPublic;
    // 2. catalog 기반 우선
    return bCatalog - aCatalog;
  });
  
  const finalStats = calculatePublicFigureRatio(sorted);
  console.log(`[V81.0_QUOTA] Output: ${finalStats.total} perspectives (sorted by priority), ${finalStats.publicFigures} public figures (${(finalStats.ratio * 100).toFixed(1)}%)`);
  
  return sorted;
}

/**
 * V58.2 Fixup: Add perspectives to meet requirements (NO LLM recall)
 * 개선: catalog-backed perspectives 우선 추가, 그 다음 archetype
 */
export function fixupPerspectives(
  perspectives: CastedPerspective[],
  targetCount: number = 8,
  candidatePool?: CandidatePool,
  catalog?: FullCatalogEntry[]
): CastedPerspective[] {
  const result = [...perspectives];
  const usedSlots = new Set(result.map(p => p.slotId));
  const usedLabels = new Set(result.map(p => p.label.toLowerCase()));
  
  // 1. catalog-backed perspectives 먼저 추가 (org 슬롯 우선)
  const orgSlots = ['agency', 'broadcaster', 'association', 'legal'];
  const catalogCount = result.filter(p => p.basis === 'catalog').length;
  
  if (candidatePool && catalog && catalogCount < 3) {
    // 사용 가능한 org 후보로 catalog-backed 추가
    for (const org of candidatePool.orgs) {
      if (result.length >= targetCount) break;
      if (usedLabels.has(org.toLowerCase())) continue;
      
      const linkedIds = findLinkedReceiptIds(org, catalog);
      if (linkedIds.length === 0) continue;
      
      // 사용되지 않은 org 슬롯 찾기
      const availableSlot = orgSlots.find(s => !usedSlots.has(s));
      if (!availableSlot) continue;
      
      const slotDef = PERSPECTIVE_SLOTS.find(s => s.slotId === availableSlot);
      if (!slotDef) continue;
      
      result.push({
        name: org,
        role: slotDef.archetypeTemplate.role,
        dialogue: `${slotDef.archetypeTemplate.dialoguePrefix}${org}의 입장에서 분석이 필요합니다.`,
        label: `${org} 관계자`,
        basis: 'catalog',
        linkedReceiptIds: linkedIds,
        slotId: availableSlot
      });
      
      usedSlots.add(availableSlot);
      usedLabels.add(org.toLowerCase());
      usedLabels.add(`${org} 관계자`.toLowerCase());
    }
  }
  
  // 2. 나머지는 archetype으로 채우기
  for (const slot of PERSPECTIVE_SLOTS) {
    if (result.length >= targetCount) break;
    if (usedSlots.has(slot.slotId)) continue;
    
    const template = slot.archetypeTemplate;
    if (usedLabels.has(template.name.toLowerCase())) continue;
    
    result.push({
      name: template.name,
      role: template.role,
      dialogue: `${template.dialoguePrefix}이 사안에 대한 분석이 필요합니다.`,
      label: template.name,
      basis: 'archetype',
      linkedReceiptIds: [],
      slotId: slot.slotId
    });
    
    usedSlots.add(slot.slotId);
    usedLabels.add(template.name.toLowerCase());
  }
  
  return result;
}
