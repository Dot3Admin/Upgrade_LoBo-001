/**
 * 🔍 SUMMON Data Orchestrator (Phase 1.5)
 * 
 * 지능형 데이터 통합 모듈 - Deep Research 보고서 기반
 * "검색 비용은 최소화하면서, 시나리오 LLM이 요리할 수 있는 최상의 재료를 모으는 과정"
 * 
 * 핵심 기능:
 * 1. 멀티 키워드 번들링 (4.2 전략)
 * 2. SWR 업데이트 트리거
 * 3. 공식 출처 필터링
 * 4. Context Packaging
 * 5. 12시간 캐시
 */

import { db } from '../db';
import { eq, and, gt, sql } from 'drizzle-orm';
import {
  summonSearchCache,
  summonPersonaArchetypes,
  summonRealityContext,
  publicFigureTitles,
  type SummonSearchCache,
  type SummonPersonaArchetype,
  type SummonRealityContext,
} from '@shared/schema';
import crypto from 'crypto';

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

export interface ContextObject {
  dbData: {
    archetypes: SummonPersonaArchetype[];
    realityContext: SummonRealityContext[];
    knownTitles: Record<string, string>; // 인물명 → 직함
  };
  llmKnowledge: {
    historicalBackground: string;
    generalContext: string;
  };
  realtimeSearch: {
    results: SearchResult[];
    extractedTitles: Record<string, string>; // 검색에서 추출된 최신 직함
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
// 🔍 1. 멀티 키워드 번들링 (청사진 4.2)
// ============================================================

export function buildBundledQuery(
  person: string | null,
  topic: string,
  knownTitle?: string,
  language: 'ko' | 'en' = 'ko'
): string {
  const year = '2025';
  
  // DB에 이미 확정된 직함(대통령, 총리 등)이 있으면 직함 검색 제외
  const confirmedTitles = ['대통령', '총리', 'President', 'Prime Minister', 'Chairman'];
  const hasConfirmedTitle = knownTitle && confirmedTitles.some(t => knownTitle.includes(t));
  
  if (!person) {
    return topic;
  }
  
  if (hasConfirmedTitle) {
    // 직함이 확정된 경우: 직함 검색 생략
    return language === 'ko'
      ? `${person} ${topic} ${year}`
      : `${person} ${topic} ${year}`;
  }
  
  // 직함이 미확정인 경우: 직함 확인 + 주제 결합
  return language === 'ko'
    ? `${person} 현재 직함 ${year} ${topic}`
    : `${person} current title ${year} ${topic}`;
}

// ============================================================
// 💾 2. 캐시 조회/저장 (12시간 TTL)
// ============================================================

const CACHE_TTL_HOURS = 12;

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

export async function saveToCache(
  person: string | null,
  topic: string,
  bundledQuery: string,
  results: SearchResult[],
  extractedTitle: string | null,
  language: 'ko' | 'en'
): Promise<void> {
  try {
    const cacheKey = generateCacheKey(person, topic);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + CACHE_TTL_HOURS * 60 * 60 * 1000);
    
    const officialSources = results.filter(r => r.isOfficial);
    
    // JSONB columns accept objects directly - no JSON.stringify needed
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
    
    console.log(`[SUMMON Cache] Saved: ${person || 'general'} / ${topic.substring(0, 30)}...`);
  } catch (error) {
    console.error('[SUMMON Cache] Save error:', error);
  }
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
// 🏛️ 4. 공식 출처 필터링 (청사진 4.2)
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
// 📤 Module Exports
// ============================================================

export default {
  buildBundledQuery,
  getCachedSearch,
  saveToCache,
  extractTitleFromResults,
  triggerSWRUpdate,
  filterAndRankSources,
  buildContextObject,
  orchestrateDataCollection,
  OFFICIAL_DOMAINS,
  AUTHORITATIVE_MEDIA,
};
