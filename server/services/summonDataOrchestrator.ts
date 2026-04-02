/**
 * 🔍 SUMMON Data Orchestrator (Phase 1.5 Enhanced)
 * 
 * 지능형 데이터 통합 모듈 - 비용 방어 및 지능형 요약 전략
 * "검색 비용은 최소화하면서, 시나리오 LLM이 요리할 수 있는 최상의 재료를 모으는 과정"
 * 
 * 핵심 기능:
 * 1. 메가 번들 쿼리 (인물+직함+뉴스+갈등 통합)
 * 2. 티어드 캐시 (도메인별 TTL: 무기한/7일/48시간)
 * 3. 인텔리전스 브리핑 (Flash LLM으로 Raw Data 요약)
 * 4. SWR 업데이트 트리거
 * 5. 공식 출처 필터링
 * 6. Context Packaging (새로운 JSON 인터페이스)
 */

import { db } from '../db';
import { eq, and, gt, sql, desc } from 'drizzle-orm';
import {
  summonSearchCache,
  summonPersonaArchetypes,
  summonRealityContext,
  publicFigureTitles,
  summonSources,
  type SummonSearchCache,
  type SummonPersonaArchetype,
  type SummonRealityContext,
  type SummonSource,
} from '@shared/schema';
import { GoogleGenerativeAI } from '@google/generative-ai';
import crypto from 'crypto';
import { logGeminiUsage } from '../utils/tokenLogger';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

// ============================================================
// 📋 Types & Interfaces
// ============================================================

export interface SearchResult {
  title: string;
  snippet: string;
  url: string;
  source: string;
  publishedAt?: string;
  isOfficial: boolean;
  reliabilityScore: number;
}

// Source Anchoring을 위한 인터페이스 (지시문 추가)
export interface AnchoredFact {
  text: string;           // 팩트 텍스트
  sourceId: string;       // summonSources 테이블과 매핑될 ID (예: "src_001")
  sourceIndex: number;    // 원본 검색 결과 인덱스 [n]
  confidence: number;     // 신뢰도 (0-100)
}

export interface PersonaStance {
  personName: string;
  stance: string;         // 1문장 입장 요약
  sourceIds: string[];    // 입장의 근거가 되는 소스 ID들
  extractedFrom: string;  // 발언 추출 원문 (일부)
}

// 🔥 V43.0: 취약점 번들 (Flaw Logic용)
export interface VulnerabilityBundle {
  personName: string;            // 대상 인물
  failures: string[];            // 과거 실패 사례 (주가 폭락, 소송 등)
  contradictions: string[];      // 과거 발언과의 모순점
  mockableQuotes: string[];      // 비꼬기 좋은 발언 인용
  attackAngles: string[];        // 공격 가능한 각도 (인성 연결)
  sourceIndices: number[];       // 출처 번호
}

// 새로운 출력 구조 (지시문 4번 + Source Anchoring + V43.0 취약점)
export interface IntelligenceBrief {
  facts: string[];                    // 핵심 팩트 5개 내외 (레거시 호환)
  stances: Record<string, string>;    // 당사자별 입장 요약 (레거시 호환)
  anchoredFacts: AnchoredFact[];      // Source ID 태깅된 팩트
  personaStances: PersonaStance[];    // 강화된 입장 데이터
  sourceMapping: Record<number, string>;  // [n] → sourceId 매핑
  vulnerabilities?: VulnerabilityBundle[];  // 🔥 V43.0: 인물별 취약점 번들
}

export interface EnhancedContextObject {
  metadata: {
    freshness: string;  // "48h", "7d", "permanent"
    sourceCount: number;
    domain: string;
    cacheHit: boolean;
    searchCost: number;  // 0 or 1
    llmCost: number;  // 0 or 1 (브리핑 LLM)
  };
  intelligenceBrief: IntelligenceBrief;
  rawContext: {
    dbPersona: SummonPersonaArchetype[];
    realityContext: SummonRealityContext[];
    knownTitles: Record<string, string>;
    searchSnippets: SearchResult[];
  };
}

// 기존 호환성을 위한 레거시 인터페이스
export interface ContextObject {
  dbData: {
    archetypes: SummonPersonaArchetype[];
    realityContext: SummonRealityContext[];
    knownTitles: Record<string, string>;
  };
  llmKnowledge: {
    historicalBackground: string;
    generalContext: string;
  };
  realtimeSearch: {
    results: SearchResult[];
    extractedTitles: Record<string, string>;
    officialSources: SearchResult[];
    bundledQuery: string;
    cacheHit: boolean;
    freshnessScore: number;
  };
  meta: {
    timestamp: string;
    language: 'ko' | 'en';
    topic: string;
    persons: string[];
  };
}

// 도메인별 TTL 설정 (티어드 캐시)
export type DomainType = 'history' | 'philosophy' | 'hypothetical' | 'politics' | 'economy' | 'realtime';

const TIERED_CACHE_TTL: Record<DomainType, number> = {
  history: -1,      // 무기한 (검색 없이 LLM 내부 지식)
  philosophy: -1,   // 무기한
  hypothetical: -1, // 무기한 (가상 인물)
  politics: 168,    // 7일 (168시간)
  economy: 168,     // 7일
  realtime: 48,     // 48시간 (실시간 뉴스)
};

// ============================================================
// 🏛️ Official Source Configuration (청사진 4.2)
// ============================================================

const OFFICIAL_DOMAINS = {
  korea: [
    'president.go.kr', 'assembly.go.kr', 'mofa.go.kr', 'mof.go.kr',
    'motie.go.kr', 'mnd.go.kr', 'bok.or.kr', 'kostat.go.kr',
    'yonhapnews.co.kr', 'yna.co.kr'
  ],
  us: [
    'whitehouse.gov', 'state.gov', 'treasury.gov', 'commerce.gov',
    'defense.gov', 'federalreserve.gov', 'congress.gov',
    'reuters.com', 'apnews.com'
  ],
  international: [
    'un.org', 'imf.org', 'worldbank.org', 'wto.org',
    'oecd.org', 'iea.org', 'nato.int'
  ]
};

const AUTHORITATIVE_MEDIA = {
  korea: ['조선일보', '중앙일보', '동아일보', '한겨레', '경향신문', 'KBS', 'MBC', 'SBS', 'YTN', '연합뉴스'],
  global: ['Reuters', 'AP', 'AFP', 'Bloomberg', 'WSJ', 'NYT', 'FT', 'Economist', 'BBC', 'CNN']
};

// ============================================================
// 🔧 Utility Functions
// ============================================================

function generateCacheKey(person: string | null, topic: string): string {
  const normalized = `${(person || '').toLowerCase().trim()}|${topic.toLowerCase().trim()}`;
  return crypto.createHash('sha256').update(normalized).digest('hex').substring(0, 64);
}

function calculateFreshnessScore(createdAt: Date): number {
  const now = new Date();
  const hoursOld = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60);
  
  if (hoursOld < 1) return 100;
  if (hoursOld < 6) return 90;
  if (hoursOld < 12) return 75;
  if (hoursOld < 24) return 50;
  if (hoursOld < 48) return 25;
  return 10;
}

function isOfficialSource(url: string, source: string): boolean {
  const allDomains = [
    ...OFFICIAL_DOMAINS.korea,
    ...OFFICIAL_DOMAINS.us,
    ...OFFICIAL_DOMAINS.international
  ];
  
  const allMedia = [
    ...AUTHORITATIVE_MEDIA.korea,
    ...AUTHORITATIVE_MEDIA.global
  ];
  
  const urlLower = url.toLowerCase();
  const sourceLower = source.toLowerCase();
  
  return allDomains.some(d => urlLower.includes(d)) ||
         allMedia.some(m => sourceLower.includes(m.toLowerCase()));
}

function calculateReliabilityScore(url: string, source: string): number {
  if (OFFICIAL_DOMAINS.korea.some(d => url.includes(d)) ||
      OFFICIAL_DOMAINS.us.some(d => url.includes(d))) {
    return 95;
  }
  if (OFFICIAL_DOMAINS.international.some(d => url.includes(d))) {
    return 90;
  }
  if (AUTHORITATIVE_MEDIA.korea.some(m => source.includes(m)) ||
      AUTHORITATIVE_MEDIA.global.some(m => source.includes(m))) {
    return 85;
  }
  return 60;
}

// ============================================================
// 🎯 도메인 분류 및 TTL 결정
// ============================================================

const DOMAIN_KEYWORDS: Record<DomainType, string[]> = {
  history: ['역사', '과거', '전쟁', '조선', '고려', '삼국', 'history', 'historical', 'ancient', 'war'],
  philosophy: ['철학', '윤리', '도덕', '사상', '존재', 'philosophy', 'ethics', 'moral', 'existential'],
  hypothetical: ['가상', '만약', '가정', '시뮬레이션', 'hypothetical', 'what if', 'simulation', 'alternate'],
  politics: ['대통령', '정치', '외교', '정책', '국회', '선거', 'president', 'political', 'diplomatic', 'election'],
  economy: ['경제', '금리', '물가', '무역', '관세', '반도체', 'economy', 'trade', 'tariff', 'semiconductor'],
  realtime: ['오늘', '속보', '실시간', '뉴스', '최신', 'today', 'breaking', 'latest', 'news', 'current'],
};

export function classifyDomain(topic: string, persons: string[]): DomainType {
  const topicLower = topic.toLowerCase();
  
  const historicalFigures = ['세종', '이순신', '유관순', 'Napoleon', 'Caesar', 'Lincoln'];
  const fictionalMarkers = ['가상', '만약', '가정', 'what if', 'hypothetical'];
  
  if (historicalFigures.some(f => persons.includes(f))) {
    return 'history';
  }
  
  if (fictionalMarkers.some(m => topicLower.includes(m))) {
    return 'hypothetical';
  }
  
  for (const [domain, keywords] of Object.entries(DOMAIN_KEYWORDS)) {
    if (keywords.some(kw => topicLower.includes(kw.toLowerCase()))) {
      return domain as DomainType;
    }
  }
  
  return 'politics';
}

export function getTTLForDomain(domain: DomainType): number {
  return TIERED_CACHE_TTL[domain];
}

// ============================================================
// 🔍 1. 메가 번들 쿼리 (지시문 1번 - 단일 호출로 모든 정보 확보)
// ============================================================

export function buildMegaBundleQuery(
  persons: string[],
  topic: string,
  knownTitles: Record<string, string>,
  language: 'ko' | 'en' = 'ko'
): string {
  const year = '2025';
  const confirmedTitles = ['대통령', '총리', 'President', 'Prime Minister', 'Chairman'];
  
  const personParts: string[] = [];
  
  for (const person of persons) {
    const knownTitle = knownTitles[person];
    const hasConfirmedTitle = knownTitle && confirmedTitles.some(t => knownTitle.includes(t));
    
    if (hasConfirmedTitle) {
      personParts.push(`${person} ${knownTitle}`);
    } else if (person) {
      personParts.push(language === 'ko' ? `${person} 현재 직함` : `${person} current title`);
    }
  }
  
  const conflictKeywords = language === 'ko'
    ? ['갈등', '대립', '논쟁', '입장차']
    : ['conflict', 'dispute', 'controversy', 'stance'];
  
  const query = language === 'ko'
    ? `${personParts.join(' ')} ${topic} ${year} 최신 뉴스 ${conflictKeywords[0]}`
    : `${personParts.join(' ')} ${topic} ${year} latest news ${conflictKeywords[0]}`;
  
  return query;
}

// 기존 호환용 (deprecated)
export function buildBundledQuery(
  person: string | null,
  topic: string,
  knownTitle?: string,
  language: 'ko' | 'en' = 'ko'
): string {
  const persons = person ? [person] : [];
  const knownTitles = person && knownTitle ? { [person]: knownTitle } : {};
  return buildMegaBundleQuery(persons, topic, knownTitles, language);
}

// ============================================================
// 💾 2. 티어드 캐시 (지시문 2번 - 도메인별 TTL)
// ============================================================

const CACHE_TTL_HOURS = 12; // 기본값 (레거시 호환)

export async function getCachedSearch(
  person: string | null,
  topic: string
): Promise<SummonSearchCache | null> {
  try {
    const cacheKey = generateCacheKey(person, topic);
    const now = new Date();
    
    const cached = await db
      .select()
      .from(summonSearchCache)
      .where(and(
        eq(summonSearchCache.cacheKey, cacheKey),
        gt(summonSearchCache.expiresAt, now)
      ))
      .limit(1);
    
    if (cached.length > 0) {
      // 캐시 히트 카운트 증가 (비동기)
      db.update(summonSearchCache)
        .set({ hitCount: sql`${summonSearchCache.hitCount} + 1` })
        .where(eq(summonSearchCache.id, cached[0].id))
        .execute()
        .catch(() => {});
      
      console.log(`[SUMMON Cache] HIT for: ${person || 'general'} / ${topic.substring(0, 30)}...`);
      return cached[0];
    }
    
    console.log(`[SUMMON Cache] MISS for: ${person || 'general'} / ${topic.substring(0, 30)}...`);
    return null;
  } catch (error) {
    console.error('[SUMMON Cache] Error:', error);
    return null;
  }
}

export async function saveToCacheWithTTL(
  person: string | null,
  topic: string,
  bundledQuery: string,
  results: SearchResult[],
  extractedTitle: string | null,
  language: 'ko' | 'en',
  domain: DomainType
): Promise<void> {
  try {
    const cacheKey = generateCacheKey(person, topic);
    const now = new Date();
    const ttlHours = getTTLForDomain(domain);
    
    // 무기한 캐시 (-1)인 경우 100년 후로 설정
    const expiresAt = ttlHours < 0
      ? new Date(now.getTime() + 100 * 365 * 24 * 60 * 60 * 1000)
      : new Date(now.getTime() + ttlHours * 60 * 60 * 1000);
    
    const officialSources = results.filter(r => r.isOfficial);
    
    const freshnessLabel = ttlHours < 0 ? 'permanent' : ttlHours <= 48 ? '48h' : '7d';
    
    await db
      .insert(summonSearchCache)
      .values({
        cacheKey,
        personName: person,
        topic,
        bundledQuery,
        searchResults: results,
        extractedTitle,
        officialSources: officialSources,
        freshnessScore: 100,
        language,
        expiresAt,
      })
      .onConflictDoUpdate({
        target: summonSearchCache.cacheKey,
        set: {
          bundledQuery,
          searchResults: results,
          extractedTitle,
          officialSources: officialSources,
          freshnessScore: 100,
          expiresAt,
        }
      });
    
    console.log(`[SUMMON Cache] Saved (${freshnessLabel}): ${person || 'general'} / ${topic.substring(0, 30)}...`);
  } catch (error) {
    console.error('[SUMMON Cache] Save error:', error);
  }
}

// 기존 호환용 (deprecated)
export async function saveToCache(
  person: string | null,
  topic: string,
  bundledQuery: string,
  results: SearchResult[],
  extractedTitle: string | null,
  language: 'ko' | 'en'
): Promise<void> {
  return saveToCacheWithTTL(person, topic, bundledQuery, results, extractedTitle, language, 'politics');
}

// ============================================================
// 🔄 3. SWR 업데이트 트리거 (V11.9 피기백)
// ============================================================

const TITLE_PATTERNS = {
  ko: [
    /([가-힣]+)\s*(대통령|총리|장관|의원|대표|회장|사장|총장|총재)/,
    /(\w+)\s*대통령/,
    /제\d+대\s*대통령\s*([가-힣]+)/,
  ],
  en: [
    /President\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i,
    /Prime Minister\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i,
    /Chairman\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i,
  ]
};

export function extractTitleFromResults(
  results: SearchResult[],
  personName: string,
  language: 'ko' | 'en'
): string | null {
  const patterns = TITLE_PATTERNS[language];
  const searchText = results.map(r => `${r.title} ${r.snippet}`).join(' ');
  
  for (const pattern of patterns) {
    const match = searchText.match(pattern);
    if (match) {
      // 이름과 매칭되는지 확인
      const matchedName = match[1] || match[0];
      if (personName && searchText.includes(personName)) {
        // 직함 추출
        const titleMatch = searchText.match(new RegExp(`${personName}\\s*(대통령|총리|장관|의원|회장)`));
        if (titleMatch) {
          return titleMatch[1];
        }
      }
      return match[0];
    }
  }
  
  return null;
}

export async function triggerSWRUpdate(
  personName: string,
  newTitle: string,
  searchQuery?: string
): Promise<void> {
  try {
    // 1. 기존 직함 조회 (변경 추적용)
    const existing = await db.select()
      .from(publicFigureTitles)
      .where(eq(publicFigureTitles.name, personName))
      .limit(1);
    
    const previousTitle = existing[0]?.title || null;
    
    // 2. 변경이 없으면 lastVerifiedAt만 업데이트
    if (previousTitle === newTitle) {
      await db.update(publicFigureTitles)
        .set({ lastVerifiedAt: new Date() })
        .where(eq(publicFigureTitles.name, personName));
      console.log(`[SUMMON SWR] Verified (no change): ${personName} = ${newTitle}`);
      return;
    }
    
    // 3. publicFigureTitles 테이블 업데이트 (V11.9 호환)
    await db
      .insert(publicFigureTitles)
      .values({
        name: personName,
        title: newTitle,
        previousTitle: previousTitle,
        verifiedBySearch: searchQuery || 'summon_search',
        lastVerifiedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: publicFigureTitles.name,
        set: {
          previousTitle: previousTitle,
          title: newTitle,
          verifiedBySearch: searchQuery || 'summon_search',
          lastVerifiedAt: new Date(),
          updatedAt: new Date(),
        }
      });
    
    console.log(`[SUMMON SWR] Updated title: ${personName}: ${previousTitle || '(없음)'} → ${newTitle}`);
  } catch (error) {
    console.error('[SUMMON SWR] Update error:', error);
  }
}

/**
 * 🔄 Context-Driven SWR (2.2) - 검색 결과에서 모든 인물 직함 동적 추출 및 비동기 업데이트
 */
export async function extractAndSyncAllTitles(
  searchResults: SearchResult[],
  persons: string[],
  language: 'ko' | 'en',
  bundledQuery: string
): Promise<Record<string, string>> {
  const extractedTitles: Record<string, string> = {};
  
  if (searchResults.length === 0) return extractedTitles;
  
  // 모든 인물에 대해 직함 추출 및 비동기 업데이트
  const updatePromises: Promise<void>[] = [];
  
  for (const person of persons) {
    const extracted = extractTitleFromResults(searchResults, person, language);
    if (extracted) {
      extractedTitles[person] = extracted;
      // Zero-Cost Sync: 비동기 업데이트 (Promise 수집)
      updatePromises.push(
        triggerSWRUpdate(person, extracted, bundledQuery).catch(() => {})
      );
    }
  }
  
  // 모든 업데이트를 병렬로 실행 (fire-and-forget이지만 로깅을 위해 await)
  if (updatePromises.length > 0) {
    Promise.all(updatePromises).then(() => {
      console.log(`[SUMMON SWR] Zero-Cost Sync completed for ${updatePromises.length} persons`);
    }).catch(() => {});
  }
  
  return extractedTitles;
}

// ============================================================
// 🔗 4. Source Anchoring (summonSources 테이블 연동)
// ============================================================

function generateSourceId(): string {
  const timestamp = Date.now().toString(36);
  const randomPart = crypto.randomBytes(3).toString('hex');
  return `src_${timestamp}_${randomPart}`;
}

export async function anchorSourcesToDatabase(
  searchResults: SearchResult[],
  conversationId?: number
): Promise<Record<number, string>> {
  const sourceMapping: Record<number, string> = {};
  
  const sourcesToInsert = searchResults.slice(0, 10).map((result, index) => {
    const sourceId = generateSourceId();
    sourceMapping[index + 1] = sourceId;
    
    return {
      sourceId,
      type: result.isOfficial ? 'official' : 'news',
      title: result.title,
      publisher: result.source,
      publishedAt: result.publishedAt ? new Date(result.publishedAt) : null,
      url: result.url,
      snippet: result.snippet,
      language: result.url.includes('.kr') ? 'ko' : 'en',
      reliability: result.reliabilityScore,
      usedInConversationId: conversationId || null,
    };
  });
  
  if (sourcesToInsert.length > 0) {
    try {
      await db.insert(summonSources).values(sourcesToInsert);
      console.log(`[SUMMON Sources] Anchored ${sourcesToInsert.length} sources to database`);
    } catch (error) {
      console.error('[SUMMON Sources] Anchor error:', error);
    }
  }
  
  return sourceMapping;
}

// ============================================================
// 🧠 5. 인텔리전스 브리핑 (지시문 3번 - Flash LLM 요약 + Source Anchoring)
// ============================================================

function createEmptyBrief(): IntelligenceBrief {
  return {
    facts: [],
    stances: {},
    anchoredFacts: [],
    personaStances: [],
    sourceMapping: {},
  };
}

export async function generateIntelligenceBrief(
  searchResults: SearchResult[],
  persons: string[],
  topic: string,
  language: 'ko' | 'en',
  conversationId?: number
): Promise<IntelligenceBrief> {
  if (searchResults.length === 0) {
    return createEmptyBrief();
  }
  
  // 1. Source Anchoring - 검색 결과를 DB에 저장하고 ID 매핑 생성
  const sourceMapping = await anchorSourcesToDatabase(searchResults, conversationId);
  
  const snippetsText = searchResults
    .slice(0, 10)
    .map((r, i) => `[${i + 1}] ${r.title}: ${r.snippet}`)
    .join('\n');
  
  const personsText = persons.length > 0 ? persons.join(', ') : '관련 당사자';
  
  // 2. 향상된 프롬프트 - Fact Mapping + Persona Stance + Source Anchoring + V43.0 취약점
  const prompt = language === 'ko'
    ? `다음 검색 결과를 분석하여 JSON 형식으로 요약하세요.

검색 결과:
${snippetsText}

주제: ${topic}
관련 인물: ${personsText}

요약 요구사항:
1. "facts": 핵심 수치, 날짜, 사건을 5개 불렛 포인트로 압축 (각 팩트 끝에 출처 번호 [n] 필수)
2. "stances": 당사자별 최신 입장을 1문장으로 정리 (인물명을 키로 사용)
3. "anchoredFacts": 각 팩트에 대한 상세 정보 배열
   - "text": 팩트 텍스트
   - "sourceIndex": 출처 번호 (1-10)
   - "confidence": 신뢰도 (0-100, 공식 출처는 90+)
4. "personaStances": 각 인물의 입장 상세
   - "personName": 인물명
   - "stance": 1문장 입장
   - "sourceIndices": 근거 출처 번호 배열
   - "extractedFrom": 발언 원문 일부 (30자 이내)
5. 🔥 "vulnerabilities": 각 인물의 취약점/치부 분석 (로스트 배틀용)
   - "personName": 인물명
   - "failures": 과거 실패 사례 배열 (예: "주가 64% 폭락", "소송 패소")
   - "contradictions": 과거 발언과 현재 행동의 모순점
   - "mockableQuotes": 비꼬기 좋은 과거 발언 (정확히 인용)
   - "attackAngles": 인성 공격 가능한 각도 (예: "돈만 밝히는 이미지")
   - "sourceIndices": 근거 출처 번호 배열

JSON 형식으로만 응답:
{
  "facts": ["팩트1 [1]", "팩트2 [3]", ...],
  "stances": {"인물A": "입장", "인물B": "입장"},
  "anchoredFacts": [{"text": "...", "sourceIndex": 1, "confidence": 85}],
  "personaStances": [{"personName": "...", "stance": "...", "sourceIndices": [1,2], "extractedFrom": "..."}],
  "vulnerabilities": [{"personName": "...", "failures": ["..."], "contradictions": ["..."], "mockableQuotes": ["..."], "attackAngles": ["..."], "sourceIndices": [1,2]}]
}`
    : `Analyze the following search results and summarize in JSON format.

Search Results:
${snippetsText}

Topic: ${topic}
Related Persons: ${personsText}

Summary Requirements:
1. "facts": 5 key facts (numbers, dates, events) with source numbers [n] at the end
2. "stances": Latest stance of each stakeholder in 1 sentence
3. "anchoredFacts": Detailed info for each fact
   - "text": fact text
   - "sourceIndex": source number (1-10)
   - "confidence": reliability score (0-100, official sources 90+)
4. "personaStances": Detailed stance for each person
   - "personName": person name
   - "stance": 1 sentence stance
   - "sourceIndices": array of source numbers
   - "extractedFrom": partial quote (under 30 chars)
5. 🔥 "vulnerabilities": Vulnerability analysis for each person (for Roast Battle)
   - "personName": person name
   - "failures": past failures array (e.g., "stock crashed 64%", "lost lawsuit")
   - "contradictions": contradictions between past statements and current actions
   - "mockableQuotes": quotable past statements that can be mocked
   - "attackAngles": angles for personal attacks (e.g., "only cares about money")
   - "sourceIndices": source number array

Respond in JSON format only:
{
  "facts": ["Fact1 [1]", "Fact2 [3]", ...],
  "stances": {"PersonA": "stance", "PersonB": "stance"},
  "anchoredFacts": [{"text": "...", "sourceIndex": 1, "confidence": 85}],
  "personaStances": [{"personName": "...", "stance": "...", "sourceIndices": [1,2], "extractedFrom": "..."}],
  "vulnerabilities": [{"personName": "...", "failures": ["..."], "contradictions": ["..."], "mockableQuotes": ["..."], "attackAngles": ["..."], "sourceIndices": [1,2]}]
}`;

  try {
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash-lite',
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 2048,
        responseMimeType: 'application/json'
      }
    });
    
    const requestStartTime = Date.now();
    const result = await model.generateContent(prompt);
    const responseText = result.response?.text() || '';
    
    // V404: Intelligence Brief 로깅
    await logGeminiUsage({
      model: 'gemini-2.0-flash-lite',
      promptTokens: Math.ceil(prompt.length / 4),
      completionTokens: Math.ceil(responseText.length / 4),
      feature: 'intelligence-brief',
      requestStartTime,
    }).catch(err => console.error('[V404] Intelligence brief logging failed:', err));
    console.log(`[V404] intelligence-brief 로깅 완료`);
    
    try {
      const parsed = JSON.parse(responseText);
      
      // AnchoredFacts 변환 - sourceIndex를 sourceId로 매핑
      const anchoredFacts: AnchoredFact[] = (parsed.anchoredFacts || []).map((af: { text?: string; sourceIndex?: number; confidence?: number }) => ({
        text: af.text || '',
        sourceId: sourceMapping[af.sourceIndex || 1] || '',
        sourceIndex: af.sourceIndex || 1,
        confidence: af.confidence || 70,
      }));
      
      // PersonaStances 변환
      const personaStances: PersonaStance[] = (parsed.personaStances || []).map((ps: { personName?: string; stance?: string; sourceIndices?: number[]; extractedFrom?: string }) => ({
        personName: ps.personName || '',
        stance: ps.stance || '',
        sourceIds: (ps.sourceIndices || []).map((idx: number) => sourceMapping[idx] || ''),
        extractedFrom: ps.extractedFrom || '',
      }));
      
      // 🔥 V43.0: Vulnerabilities 변환
      const vulnerabilities: VulnerabilityBundle[] = (parsed.vulnerabilities || []).map((v: { 
        personName?: string; 
        failures?: string[]; 
        contradictions?: string[]; 
        mockableQuotes?: string[]; 
        attackAngles?: string[]; 
        sourceIndices?: number[] 
      }) => ({
        personName: v.personName || '',
        failures: v.failures || [],
        contradictions: v.contradictions || [],
        mockableQuotes: v.mockableQuotes || [],
        attackAngles: v.attackAngles || [],
        sourceIndices: v.sourceIndices || [],
      }));
      
      console.log(`[SUMMON Brief] Generated: ${parsed.facts?.length || 0} facts, ${Object.keys(parsed.stances || {}).length} stances, ${anchoredFacts.length} anchored, ${vulnerabilities.length} vulnerabilities`);
      console.log(`[🔍 FORENSIC-2] intelligenceBrief.stances keys: ${JSON.stringify(Object.keys(parsed.stances || {}))}`);
      console.log(`[🔍 FORENSIC-2] intelligenceBrief.personaStances: ${JSON.stringify(personaStances.map(p => p.personName))}`);
      
      return {
        facts: parsed.facts || [],
        stances: parsed.stances || {},
        anchoredFacts,
        personaStances,
        sourceMapping,
        vulnerabilities,
      };
    } catch {
      console.warn('[SUMMON Brief] Failed to parse LLM response');
      return { ...createEmptyBrief(), sourceMapping };
    }
  } catch (error) {
    console.error('[SUMMON Brief] LLM error:', error);
    return { ...createEmptyBrief(), sourceMapping };
  }
}

// ============================================================
// 🏛️ 5. 공식 출처 필터링 (청사진 4.2)
// ============================================================

export function filterAndRankSources(results: SearchResult[]): SearchResult[] {
  return results
    .map(r => ({
      ...r,
      isOfficial: isOfficialSource(r.url, r.source),
      reliabilityScore: calculateReliabilityScore(r.url, r.source)
    }))
    .sort((a, b) => {
      // 공식 출처 우선
      if (a.isOfficial !== b.isOfficial) {
        return a.isOfficial ? -1 : 1;
      }
      // 신뢰도 점수순
      return b.reliabilityScore - a.reliabilityScore;
    });
}

// ============================================================
// 📦 5. Context Packaging (통합 JSON)
// ============================================================

export async function buildContextObject(
  topic: string,
  persons: string[],
  domain: string,
  language: 'ko' | 'en',
  searchResults: SearchResult[],
  cacheHit: boolean
): Promise<ContextObject> {
  // DB 데이터 조회
  const [archetypes, realityContext, titles] = await Promise.all([
    db.select().from(summonPersonaArchetypes)
      .where(and(
        eq(summonPersonaArchetypes.domain, domain),
        eq(summonPersonaArchetypes.isActive, true)
      )),
    db.select().from(summonRealityContext)
      .where(eq(summonRealityContext.isActive, true)),
    db.select().from(publicFigureTitles)
      .where(sql`${publicFigureTitles.name} = ANY(${persons})`)
  ]);
  
  // 인물별 직함 맵
  const knownTitles: Record<string, string> = {};
  titles.forEach(t => {
    knownTitles[t.name] = t.title;
  });
  
  // 검색에서 추출된 직함
  const extractedTitles: Record<string, string> = {};
  for (const person of persons) {
    const extracted = extractTitleFromResults(searchResults, person, language);
    if (extracted) {
      extractedTitles[person] = extracted;
      // SWR 업데이트 트리거 (비동기)
      if (!knownTitles[person] || knownTitles[person] !== extracted) {
        triggerSWRUpdate(person, extracted).catch(() => {});
      }
    }
  }
  
  // 공식 출처 분리
  const officialSources = searchResults.filter(r => r.isOfficial);
  
  // LLM 지식 컨텍스트 (프롬프트에서 활용)
  const historicalBackground = language === 'ko'
    ? `이 토론은 2025년 12월 30일 현재 시점에서 진행됩니다. 한국의 정치, 경제, 사회적 맥락을 반영합니다.`
    : `This debate takes place as of December 30, 2025. It reflects Korea's political, economic, and social context.`;
  
  const generalContext = language === 'ko'
    ? realityContext.map(r => r.factKo).join(' ')
    : realityContext.map(r => r.factEn || r.factKo).join(' ');
  
  return {
    dbData: {
      archetypes,
      realityContext,
      knownTitles,
    },
    llmKnowledge: {
      historicalBackground,
      generalContext,
    },
    realtimeSearch: {
      results: searchResults,
      extractedTitles,
      officialSources,
      bundledQuery: buildBundledQuery(persons[0] || null, topic, knownTitles[persons[0]], language),
      cacheHit,
      freshnessScore: cacheHit ? 75 : 100,
    },
    meta: {
      timestamp: new Date().toISOString(),
      language,
      topic,
      persons,
    },
  };
}

// ============================================================
// 🎯 Main Orchestration Function
// ============================================================

export interface OrchestrationResult {
  contextObject: ContextObject;
  bundledQuery: string;
  shouldSearch: boolean;
  cacheHit: boolean;
}

export async function orchestrateDataCollection(
  topic: string,
  persons: string[],
  domain: string,
  language: 'ko' | 'en' = 'ko',
  externalSearchFn?: (query: string) => Promise<SearchResult[]>
): Promise<OrchestrationResult> {
  const primaryPerson = persons[0] || null;
  
  // 1. 캐시 확인
  const cached = await getCachedSearch(primaryPerson, topic);
  
  if (cached) {
    // 캐시 히트: 저장된 결과 사용
    // 방어적 타입 체크: JSONB가 string으로 올 수도 있음
    let cachedResults: SearchResult[] = [];
    try {
      const rawResults = cached.searchResults;
      if (Array.isArray(rawResults)) {
        cachedResults = rawResults;
      } else if (typeof rawResults === 'string') {
        cachedResults = JSON.parse(rawResults);
      }
    } catch {
      console.warn('[SUMMON Cache] Failed to parse cached results, using empty array');
      cachedResults = [];
    }
    
    const contextObject = await buildContextObject(
      topic,
      persons,
      domain,
      language,
      cachedResults,
      true
    );
    
    return {
      contextObject,
      bundledQuery: cached.bundledQuery,
      shouldSearch: false,
      cacheHit: true,
    };
  }
  
  // 2. 캐시 미스: 번들 쿼리 생성
  const knownTitles = await db.select()
    .from(publicFigureTitles)
    .where(primaryPerson ? eq(publicFigureTitles.name, primaryPerson) : sql`1=0`);
  
  const knownTitle = knownTitles[0]?.title;
  const bundledQuery = buildBundledQuery(primaryPerson, topic, knownTitle, language);
  
  // 3. 외부 검색 실행 (있는 경우)
  let searchResults: SearchResult[] = [];
  
  if (externalSearchFn) {
    try {
      const rawResults = await externalSearchFn(bundledQuery);
      searchResults = filterAndRankSources(rawResults);
      
      // 4. 캐시 저장 (비동기)
      const extractedTitle = extractTitleFromResults(searchResults, primaryPerson || '', language);
      saveToCache(primaryPerson, topic, bundledQuery, searchResults, extractedTitle, language)
        .catch(() => {});
    } catch (error) {
      console.error('[SUMMON Orchestrator] Search error:', error);
    }
  }
  
  // 5. Context Object 구성
  const contextObject = await buildContextObject(
    topic,
    persons,
    domain,
    language,
    searchResults,
    false
  );
  
  return {
    contextObject,
    bundledQuery,
    shouldSearch: searchResults.length === 0,
    cacheHit: false,
  };
}

// ============================================================
// 🎯 Enhanced Orchestration (지시문 통합 버전)
// ============================================================

export interface EnhancedOrchestrationResult {
  enhancedContext: EnhancedContextObject;
  legacyContext: ContextObject;  // 기존 호환용
  bundledQuery: string;
  shouldSearch: boolean;
  cacheHit: boolean;
  costs: {
    searchApiCalls: number;
    llmBriefCalls: number;
    dbQueries: number;
  };
}

export async function orchestrateDataCollectionEnhanced(
  topic: string,
  persons: string[],
  domain: string,
  language: 'ko' | 'en' = 'ko',
  externalSearchFn?: (query: string) => Promise<SearchResult[]>,
  skipBriefing: boolean = false
): Promise<EnhancedOrchestrationResult> {
  const primaryPerson = persons[0] || null;
  const domainType = classifyDomain(topic, persons);
  const ttlHours = getTTLForDomain(domainType);
  
  let searchApiCalls = 0;
  let llmBriefCalls = 0;
  const dbQueries = 4; // archetypes, realityContext, titles, cache check
  
  // 1. 무기한 캐시 도메인 체크 (역사/철학/가상)
  if (ttlHours < 0) {
    console.log(`[SUMMON] Domain "${domainType}" requires no search (permanent cache)`);
    
    const [archetypes, realityContext, titles] = await Promise.all([
      db.select().from(summonPersonaArchetypes)
        .where(and(eq(summonPersonaArchetypes.domain, domain), eq(summonPersonaArchetypes.isActive, true))),
      db.select().from(summonRealityContext)
        .where(eq(summonRealityContext.isActive, true)),
      db.select().from(publicFigureTitles)
    ]);
    
    const knownTitles: Record<string, string> = {};
    titles.forEach(t => { knownTitles[t.name] = t.title; });
    
    const enhancedContext: EnhancedContextObject = {
      metadata: {
        freshness: 'permanent',
        sourceCount: 0,
        domain: domainType,
        cacheHit: true,
        searchCost: 0,
        llmCost: 0,
      },
      intelligenceBrief: createEmptyBrief(),
      rawContext: {
        dbPersona: archetypes,
        realityContext,
        knownTitles,
        searchSnippets: [],
      },
    };
    
    const legacyContext = await buildContextObject(topic, persons, domain, language, [], true);
    
    return {
      enhancedContext,
      legacyContext,
      bundledQuery: '',
      shouldSearch: false,
      cacheHit: true,
      costs: { searchApiCalls: 0, llmBriefCalls: 0, dbQueries },
    };
  }
  
  // 2. 캐시 확인
  const cached = await getCachedSearch(primaryPerson, topic);
  
  if (cached) {
    let cachedResults: SearchResult[] = [];
    try {
      const rawResults = cached.searchResults;
      if (Array.isArray(rawResults)) {
        cachedResults = rawResults;
      } else if (typeof rawResults === 'string') {
        cachedResults = JSON.parse(rawResults);
      }
    } catch {
      cachedResults = [];
    }
    
    const [archetypes, realityContext, titles] = await Promise.all([
      db.select().from(summonPersonaArchetypes)
        .where(and(eq(summonPersonaArchetypes.domain, domain), eq(summonPersonaArchetypes.isActive, true))),
      db.select().from(summonRealityContext)
        .where(eq(summonRealityContext.isActive, true)),
      db.select().from(publicFigureTitles)
    ]);
    
    const knownTitles: Record<string, string> = {};
    titles.forEach(t => { knownTitles[t.name] = t.title; });
    
    // 캐시된 브리핑이 있으면 사용, 없으면 새로 생성
    let brief: IntelligenceBrief = createEmptyBrief();
    if (!skipBriefing && cachedResults.length > 0) {
      brief = await generateIntelligenceBrief(cachedResults, persons, topic, language);
      llmBriefCalls = 1;
    }
    
    const freshnessLabel = ttlHours <= 48 ? '48h' : '7d';
    
    const enhancedContext: EnhancedContextObject = {
      metadata: {
        freshness: freshnessLabel,
        sourceCount: cachedResults.length,
        domain: domainType,
        cacheHit: true,
        searchCost: 0,
        llmCost: llmBriefCalls,
      },
      intelligenceBrief: brief,
      rawContext: {
        dbPersona: archetypes,
        realityContext,
        knownTitles,
        searchSnippets: cachedResults,
      },
    };
    
    const legacyContext = await buildContextObject(topic, persons, domain, language, cachedResults, true);
    
    return {
      enhancedContext,
      legacyContext,
      bundledQuery: cached.bundledQuery,
      shouldSearch: false,
      cacheHit: true,
      costs: { searchApiCalls: 0, llmBriefCalls, dbQueries },
    };
  }
  
  // 3. 캐시 미스: 메가 번들 쿼리 생성 및 검색
  const [archetypes, realityContext, titles] = await Promise.all([
    db.select().from(summonPersonaArchetypes)
      .where(and(eq(summonPersonaArchetypes.domain, domain), eq(summonPersonaArchetypes.isActive, true))),
    db.select().from(summonRealityContext)
      .where(eq(summonRealityContext.isActive, true)),
    db.select().from(publicFigureTitles)
  ]);
  
  const knownTitles: Record<string, string> = {};
  titles.forEach(t => { knownTitles[t.name] = t.title; });
  
  const megaQuery = buildMegaBundleQuery(persons, topic, knownTitles, language);
  
  let searchResults: SearchResult[] = [];
  
  let extractedTitles: Record<string, string> = {};
  
  if (externalSearchFn) {
    try {
      const rawResults = await externalSearchFn(megaQuery);
      searchResults = filterAndRankSources(rawResults);
      searchApiCalls = 1;
      
      // [2.2] Context-Driven SWR: 모든 인물 직함 동적 추출 및 비동기 업데이트
      extractedTitles = await extractAndSyncAllTitles(searchResults, persons, language, megaQuery);
      
      // 캐시 저장 (티어드 TTL 적용)
      const primaryExtractedTitle = extractedTitles[primaryPerson || ''] || null;
      saveToCacheWithTTL(primaryPerson, topic, megaQuery, searchResults, primaryExtractedTitle, language, domainType)
        .catch(() => {});
    } catch (error) {
      console.error('[SUMMON Orchestrator] Search error:', error);
    }
  }
  
  // 4. 인텔리전스 브리핑 생성
  let brief: IntelligenceBrief = createEmptyBrief();
  if (!skipBriefing && searchResults.length > 0) {
    brief = await generateIntelligenceBrief(searchResults, persons, topic, language);
    llmBriefCalls = 1;
  }
  
  const freshnessLabel = ttlHours <= 48 ? '48h' : '7d';
  
  // 기존 직함과 새로 추출된 직함 병합 (추출된 직함 우선)
  const mergedTitles: Record<string, string> = { ...knownTitles, ...extractedTitles };
  
  const enhancedContext: EnhancedContextObject = {
    metadata: {
      freshness: freshnessLabel,
      sourceCount: searchResults.length,
      domain: domainType,
      cacheHit: false,
      searchCost: searchApiCalls,
      llmCost: llmBriefCalls,
    },
    intelligenceBrief: brief,
    rawContext: {
      dbPersona: archetypes,
      realityContext,
      knownTitles: mergedTitles,  // 병합된 직함 사용
      searchSnippets: searchResults,
    },
  };
  
  const legacyContext = await buildContextObject(topic, persons, domain, language, searchResults, false);
  
  return {
    enhancedContext,
    legacyContext,
    bundledQuery: megaQuery,
    shouldSearch: searchResults.length === 0,
    cacheHit: false,
    costs: { searchApiCalls, llmBriefCalls, dbQueries },
  };
}

// ============================================================
// 📤 Module Exports
// ============================================================

export default {
  // Query Building
  buildBundledQuery,
  buildMegaBundleQuery,
  // Caching
  getCachedSearch,
  saveToCache,
  saveToCacheWithTTL,
  // SWR (Context-Driven Title Sync)
  extractTitleFromResults,
  triggerSWRUpdate,
  extractAndSyncAllTitles,
  // Source Management
  filterAndRankSources,
  anchorSourcesToDatabase,
  // Intelligence Briefing
  generateIntelligenceBrief,
  createEmptyBrief,
  // Context Building
  buildContextObject,
  // Orchestration
  orchestrateDataCollection,
  orchestrateDataCollectionEnhanced,
  // Domain Classification
  classifyDomain,
  getTTLForDomain,
  // Constants
  OFFICIAL_DOMAINS,
  AUTHORITATIVE_MEDIA,
  TIERED_CACHE_TTL,
};
