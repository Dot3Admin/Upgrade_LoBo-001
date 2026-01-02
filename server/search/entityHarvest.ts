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
export const PERSPECTIVE_SLOTS: PerspectiveSlot[] = [
  {
    slotId: 'party1',
    slotName: '당사자',
    priority: 1,
    candidateKeywords: ['본인', '당사자', '피의자', '피해자'],
    archetypeTemplate: {
      name: '당사자 측 대변인',
      role: '직접 관련 당사자',
      dialoguePrefix: '[당사자 입장] '
    }
  },
  {
    slotId: 'party2',
    slotName: '상대 당사자',
    priority: 2,
    candidateKeywords: ['상대방', '피해자', '고소인', '피고소인'],
    archetypeTemplate: {
      name: '상대측 대리인',
      role: '상대 당사자 측',
      dialoguePrefix: '[상대측 입장] '
    }
  },
  {
    slotId: 'agency',
    slotName: '소속사/매니지먼트',
    priority: 3,
    candidateKeywords: ['소속사', '엔터테인먼트', '에이전시', '매니지먼트', '기획사', 'SM', 'JYP', 'YG', 'HYBE'],
    archetypeTemplate: {
      name: '소속사 관계자',
      role: '매니지먼트 / 소속사 직원',
      dialoguePrefix: '[소속사 입장] '
    }
  },
  {
    slotId: 'broadcaster',
    slotName: '방송사/제작진',
    priority: 4,
    candidateKeywords: ['방송', 'KBS', 'MBC', 'SBS', 'JTBC', 'tvN', 'PD', '제작', '연출'],
    archetypeTemplate: {
      name: '방송사 제작팀 PD',
      role: '방송국 제작진',
      dialoguePrefix: '[제작진 시각] '
    }
  },
  {
    slotId: 'association',
    slotName: '업계단체/협회',
    priority: 5,
    candidateKeywords: ['협회', '연합회', '조합', '연맹', '연매협', '노조', '단체'],
    archetypeTemplate: {
      name: '업계 협회 대표',
      role: '연예/방송 업계 단체',
      dialoguePrefix: '[업계 입장] '
    }
  },
  {
    slotId: 'legal',
    slotName: '법률/제도',
    priority: 6,
    candidateKeywords: ['법원', '검찰', '경찰', '변호사', '노동청', '고용노동부', '법률'],
    archetypeTemplate: {
      name: '노동법 전문 변호사',
      role: '법률 전문가',
      dialoguePrefix: '[법적 관점] '
    }
  },
  {
    slotId: 'public',
    slotName: '여론/커뮤니티',
    priority: 7,
    candidateKeywords: ['네티즌', '팬', '커뮤니티', '시청자', '대중', '여론'],
    archetypeTemplate: {
      name: '온라인 커뮤니티 여론',
      role: '네티즌 / 팬덤 대표',
      dialoguePrefix: '[여론 반응] '
    }
  },
  {
    slotId: 'journalist',
    slotName: '기자/팩트체크',
    priority: 8,
    candidateKeywords: ['기자', '언론', '뉴스', '취재', '보도', '팩트체크'],
    archetypeTemplate: {
      name: '연예부 데스크',
      role: '중립 기자 / 팩트체커',
      dialoguePrefix: '[취재 결과] '
    }
  }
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
 * V58.2: 8-Slot 기반 Perspective Casting
 * 결정론적 접근: catalog source + title 엔티티 → linkedReceiptIds 보장
 */
export function slotBasedCasting(
  candidatePool: CandidatePool,
  catalog: FullCatalogEntry[],
  userQuestion: string,
  targetCount: number = 8
): CastedPerspective[] {
  const isKorean = /[\uAC00-\uD7AF]/.test(userQuestion);
  const usedLabels = new Set<string>();
  const perspectives: CastedPerspective[] = [];
  
  // 1. catalog source 추출 + title에서 주요 엔티티 추출
  const catalogEntities: { name: string; receiptId: number; type: 'source' | 'title' }[] = [];
  const seenNames = new Set<string>();
  
  // 1a. source 필드에서 추출 (최우선)
  for (const entry of catalog) {
    if (entry.source && entry.source.trim().length >= 2 && entry.source.length <= 30) {
      const source = entry.source.trim();
      const normalized = source.toLowerCase();
      // 일반적인 aggregator 제외
      if (!seenNames.has(normalized) && 
          !normalized.includes('naver') && 
          !normalized.includes('daum') &&
          !normalized.includes('google') &&
          !normalized.includes('news.')) {
        seenNames.add(normalized);
        catalogEntities.push({ name: source, receiptId: entry.id, type: 'source' });
      }
    }
  }
  
  // 1b. title에서 주요 엔티티 추출 (source가 부족할 때)
  if (catalogEntities.length < 4) {
    for (const entry of catalog) {
      if (catalogEntities.length >= 6) break;
      
      // title에서 따옴표 안 텍스트 추출
      const quotedMatches = entry.title.matchAll(/[「『"']([^「『"'」』"']{2,15})[」』"']/g);
      for (const match of quotedMatches) {
        const term = match[1].trim();
        if (term.length >= 2 && !seenNames.has(term.toLowerCase()) && !GENERIC_ROLE_NAMES.has(term)) {
          seenNames.add(term.toLowerCase());
          catalogEntities.push({ name: term, receiptId: entry.id, type: 'title' });
        }
      }
      
      // title에서 한글 기관명 패턴 추출
      const orgMatches = entry.title.matchAll(/([가-힣]{2,8})(방송|엔터|협회|소속사|경찰|검찰|법원|위원회)/g);
      for (const match of orgMatches) {
        const fullOrg = match[0].trim();
        if (!seenNames.has(fullOrg.toLowerCase())) {
          seenNames.add(fullOrg.toLowerCase());
          catalogEntities.push({ name: fullOrg, receiptId: entry.id, type: 'title' });
        }
      }
      
      // title에서 영문 조직명 추출 (2-20자)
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
  }
  
  // 1c. 최소 3개 보장을 위한 catalog-driven direct extraction
  // displayLink를 org 이름으로 직접 사용 (항상 receiptId 보장)
  if (catalogEntities.length < 3) {
    for (const entry of catalog.slice(0, 6)) {
      if (catalogEntities.length >= 4) break;
      
      // displayLink 또는 source에서 도메인 이름 추출
      let orgName = '';
      if (entry.displayLink) {
        // www. 제거하고 도메인 첫 부분 사용
        orgName = entry.displayLink.replace(/^www\./, '').split('.')[0];
      } else if (entry.source) {
        orgName = entry.source;
      }
      
      // 유효한 이름인지 확인
      if (orgName && orgName.length >= 2 && !seenNames.has(orgName.toLowerCase())) {
        seenNames.add(orgName.toLowerCase());
        catalogEntities.push({ name: orgName, receiptId: entry.id, type: 'source' });
      }
    }
  }
  
  // 1d. 최종 보장: title의 첫 번째 명사구를 사용
  // catalog가 있으면 최소 3개 엔티티 반드시 생성 (실제 의미있는 이름 사용)
  if (catalogEntities.length < 3 && catalog.length >= 3) {
    for (let i = 0; i < catalog.length && catalogEntities.length < 4; i++) {
      const entry = catalog[i];
      
      // title에서 첫 번째 의미있는 명사구 추출 (2-20자)
      // 한글: 첫 공백 전까지 또는 첫 조사 전까지
      // 영문: 첫 3단어
      let nounPhrase = '';
      
      // 한글 명사구 패턴
      const koreanMatch = entry.title.match(/^([가-힣a-zA-Z0-9]{2,20})/);
      if (koreanMatch) {
        nounPhrase = koreanMatch[1];
      } else {
        // 영문: 첫 2-3 단어
        const words = entry.title.split(/\s+/).slice(0, 3);
        nounPhrase = words.join(' ').substring(0, 20);
      }
      
      // 정제 및 중복 확인
      nounPhrase = nounPhrase.trim();
      if (nounPhrase.length >= 2 && !seenNames.has(nounPhrase.toLowerCase()) && 
          !GENERIC_ROLE_NAMES.has(nounPhrase)) {
        seenNames.add(nounPhrase.toLowerCase());
        catalogEntities.push({ name: nounPhrase, receiptId: entry.id, type: 'title' });
      }
    }
  }
  
  // 2. org 슬롯에 catalog entities 먼저 할당 (catalog 보장)
  const orgSlots = ['broadcaster', 'agency', 'association', 'legal'];
  for (let i = 0; i < Math.min(catalogEntities.length, orgSlots.length); i++) {
    const entity = catalogEntities[i];
    const slotId = orgSlots[i];
    const slot = PERSPECTIVE_SLOTS.find(s => s.slotId === slotId);
    if (!slot || usedLabels.has(entity.name.toLowerCase())) continue;
    
    const label = generateLabel(entity.name, 'org', slot, isKorean);
    usedLabels.add(entity.name.toLowerCase());
    usedLabels.add(label.toLowerCase());
    
    perspectives.push({
      name: entity.name,
      role: slot.archetypeTemplate.role,
      dialogue: `${slot.archetypeTemplate.dialoguePrefix}${entity.name}의 입장에서 분석이 필요합니다.`,
      label,
      basis: 'catalog', // catalog에서 왔으므로 항상 catalog
      linkedReceiptIds: [entity.receiptId],
      slotId
    });
  }
  
  // 3. 사용된 슬롯 추적
  const usedSlots = new Set(perspectives.map(p => p.slotId));
  
  // 4. 나머지 슬롯에 CandidatePool 매칭 또는 archetype
  for (const slot of PERSPECTIVE_SLOTS) {
    if (perspectives.length >= targetCount) break;
    if (usedSlots.has(slot.slotId)) continue;
    
    // CandidatePool에서 후보 찾기
    let matched: { name: string; type: 'org' | 'people' | 'show' } | null = null;
    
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
      
      const isOrgSlot = orgSlots.includes(slot.slotId);
      const isPeopleSlot = ['party1', 'party2'].includes(slot.slotId);
      
      if (matchesSlot || (isOrgSlot && candidate.type === 'org') || (isPeopleSlot && candidate.type === 'people')) {
        matched = candidate;
        break;
      }
    }
    
    if (matched) {
      const linkedIds = findLinkedReceiptIds(matched.name, catalog);
      const label = generateLabel(matched.name, matched.type, slot, isKorean);
      
      usedLabels.add(matched.name.toLowerCase());
      usedLabels.add(label.toLowerCase());
      
      perspectives.push({
        name: matched.name,
        role: slot.archetypeTemplate.role,
        dialogue: `${slot.archetypeTemplate.dialoguePrefix}${matched.name}의 입장에서 분석이 필요합니다.`,
        label,
        basis: linkedIds.length > 0 ? 'catalog' : 'archetype',
        linkedReceiptIds: linkedIds,
        slotId: slot.slotId
      });
    } else {
      // Archetype 보충
      const template = slot.archetypeTemplate;
      const label = template.name;
      
      if (!usedLabels.has(label.toLowerCase())) {
        usedLabels.add(label.toLowerCase());
        
        perspectives.push({
          name: template.name,
          role: template.role,
          dialogue: `${template.dialoguePrefix}이 사안에 대한 분석이 필요합니다.`,
          label,
          basis: 'archetype',
          linkedReceiptIds: [],
          slotId: slot.slotId
        });
      }
    }
    
    usedSlots.add(slot.slotId);
  }
  
  return perspectives;
}

/**
 * 후보 이름과 타입에 따라 표시용 라벨 생성
 */
function generateLabel(
  name: string,
  type: 'org' | 'people' | 'show',
  slot: PerspectiveSlot,
  isKorean: boolean
): string {
  if (type === 'org') {
    if (slot.slotId === 'broadcaster') {
      return isKorean ? `${name} 제작팀 PD` : `${name} Production Team`;
    } else if (slot.slotId === 'agency') {
      return isKorean ? `${name} 관계자` : `${name} Representative`;
    } else if (slot.slotId === 'association') {
      return isKorean ? `${name} 대표` : `${name} Representative`;
    } else if (slot.slotId === 'legal') {
      return isKorean ? `${name} 담당자` : `${name} Official`;
    }
  } else if (type === 'people') {
    return name; // 실명은 그대로 사용
  } else if (type === 'show') {
    return isKorean ? `'${name}' 관계자` : `'${name}' Representative`;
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
  const orgBasedCount = perspectives.filter(p => 
    ['agency', 'broadcaster', 'association', 'legal'].includes(p.slotId)
  ).length;
  const peopleBasedCount = perspectives.filter(p => 
    ['party1', 'party2'].includes(p.slotId)
  ).length;
  
  const totalWithLinkedIds = perspectives.filter(p => p.linkedReceiptIds.length > 0).length;
  const mappingFailureRate = totalCount > 0 ? ((totalCount - totalWithLinkedIds) / totalCount) * 100 : 100;
  
  const failureReasons: string[] = [];
  
  if (totalCount < 6) {
    failureReasons.push(`count_insufficient: ${totalCount} < 6`);
  }
  if (catalogCount < 3) {
    failureReasons.push(`catalog_insufficient: ${catalogCount} < 3`);
  }
  if (orgBasedCount < 2) {
    failureReasons.push(`org_insufficient: ${orgBasedCount} < 2`);
  }
  // people >= 1 is soft requirement (가능하면)
  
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
