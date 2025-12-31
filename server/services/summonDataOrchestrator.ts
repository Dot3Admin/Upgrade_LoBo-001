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
  type SummonSearchCache,
  type SummonPersonaArchetype,
  type SummonRealityContext,
} from '@shared/schema';
import { GoogleGenerativeAI } from '@google/generative-ai';
import crypto from 'crypto';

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

// 새로운 출력 구조 (지시문 4번)
export interface IntelligenceBrief {
  facts: string[];  // 핵심 팩트 5개 내외, 각 팩트에 [n] 소스 ID 포함
  stances: Record<string, string>;  // 당사자별 입장 요약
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
  newTitle: string
): Promise<void> {
  try {
    // publicFigureTitles 테이블 업데이트 (V11.9 호환)
    await db
      .insert(publicFigureTitles)
      .values({
        name: personName,
        title: newTitle,
        verifiedBySearch: 'summon_search',
        lastVerifiedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: publicFigureTitles.name,
        set: {
          title: newTitle,
          verifiedBySearch: 'summon_search',
          lastVerifiedAt: new Date(),
          updatedAt: new Date(),
        }
      });
    
    console.log(`[SUMMON SWR] Updated title: ${personName} → ${newTitle}`);
  } catch (error) {
    console.error('[SUMMON SWR] Update error:', error);
  }
}

// ============================================================
// 🧠 4. 인텔리전스 브리핑 (지시문 3번 - Flash LLM 요약)
// ============================================================

export async function generateIntelligenceBrief(
  searchResults: SearchResult[],
  persons: string[],
  topic: string,
  language: 'ko' | 'en'
): Promise<IntelligenceBrief> {
  if (searchResults.length === 0) {
    return {
      facts: [],
      stances: {}
    };
  }
  
  const snippetsText = searchResults
    .slice(0, 10)
    .map((r, i) => `[${i + 1}] ${r.title}: ${r.snippet}`)
    .join('\n');
  
  const personsText = persons.length > 0 ? persons.join(', ') : '관련 당사자';
  
  const prompt = language === 'ko'
    ? `다음 검색 결과를 분석하여 JSON 형식으로 요약하세요.

검색 결과:
${snippetsText}

주제: ${topic}
관련 인물: ${personsText}

요약 요구사항:
1. "facts": 핵심 팩트 및 수치 5개 내외 (각 팩트 끝에 출처 번호 [n] 포함)
2. "stances": 당사자별 최신 입장을 1문장으로 정리 (인물명을 키로 사용)

JSON 형식으로만 응답:
{
  "facts": ["팩트1 [1]", "팩트2 [3]", ...],
  "stances": {"인물A": "입장", "인물B": "입장"}
}`
    : `Analyze the following search results and summarize in JSON format.

Search Results:
${snippetsText}

Topic: ${topic}
Related Persons: ${personsText}

Summary Requirements:
1. "facts": 5 key facts with source numbers [n] at the end
2. "stances": Latest stance of each stakeholder in 1 sentence

Respond in JSON format only:
{
  "facts": ["Fact1 [1]", "Fact2 [3]", ...],
  "stances": {"PersonA": "stance", "PersonB": "stance"}
}`;

  try {
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash-lite',
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 1024,
        responseMimeType: 'application/json'
      }
    });
    
    const result = await model.generateContent(prompt);
    const responseText = result.response?.text() || '';
    
    try {
      const parsed = JSON.parse(responseText);
      console.log(`[SUMMON Brief] Generated: ${parsed.facts?.length || 0} facts, ${Object.keys(parsed.stances || {}).length} stances`);
      return {
        facts: parsed.facts || [],
        stances: parsed.stances || {}
      };
    } catch {
      console.warn('[SUMMON Brief] Failed to parse LLM response');
      return { facts: [], stances: {} };
    }
  } catch (error) {
    console.error('[SUMMON Brief] LLM error:', error);
    return { facts: [], stances: {} };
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
      intelligenceBrief: { facts: [], stances: {} },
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
    let brief: IntelligenceBrief = { facts: [], stances: {} };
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
  
  if (externalSearchFn) {
    try {
      const rawResults = await externalSearchFn(megaQuery);
      searchResults = filterAndRankSources(rawResults);
      searchApiCalls = 1;
      
      // 캐시 저장 (티어드 TTL 적용)
      const extractedTitle = extractTitleFromResults(searchResults, primaryPerson || '', language);
      saveToCacheWithTTL(primaryPerson, topic, megaQuery, searchResults, extractedTitle, language, domainType)
        .catch(() => {});
    } catch (error) {
      console.error('[SUMMON Orchestrator] Search error:', error);
    }
  }
  
  // 4. 인텔리전스 브리핑 생성
  let brief: IntelligenceBrief = { facts: [], stances: {} };
  if (!skipBriefing && searchResults.length > 0) {
    brief = await generateIntelligenceBrief(searchResults, persons, topic, language);
    llmBriefCalls = 1;
  }
  
  const freshnessLabel = ttlHours <= 48 ? '48h' : '7d';
  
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
      knownTitles,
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
  buildBundledQuery,
  buildMegaBundleQuery,
  getCachedSearch,
  saveToCache,
  saveToCacheWithTTL,
  extractTitleFromResults,
  triggerSWRUpdate,
  filterAndRankSources,
  generateIntelligenceBrief,
  buildContextObject,
  orchestrateDataCollection,
  orchestrateDataCollectionEnhanced,
  classifyDomain,
  getTTLForDomain,
  OFFICIAL_DOMAINS,
  AUTHORITATIVE_MEDIA,
  TIERED_CACHE_TTL,
};
