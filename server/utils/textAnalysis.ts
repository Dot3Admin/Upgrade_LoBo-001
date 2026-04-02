/**
 * Shadow Provoker v2 - Text Analysis Utilities
 * 중복 제거를 위한 텍스트 분석 유틸리티
 * Token Jaccard + Char 2-gram 병행 방식
 */

// ============================================
// 언어별 Stopwords (최소 세트)
// ============================================

const STOPWORDS_KO = new Set([
  "이거", "그거", "저거", "진짜", "대체", "왜", "뭐", "근데", "그리고",
  "vs", "같은", "논란", "의혹", "루머", "카더라", "썰", "얘기", "이야기",
  "지금", "요즘", "사람", "때문", "이번", "그냥", "정말", "너무", "완전",
  "혹시", "아니", "그래", "진심", "대박", "레알", "ㅋㅋ", "ㅎㅎ", "ㅠㅠ"
]);

const STOPWORDS_EN = new Set([
  "the", "a", "an", "is", "are", "was", "were", "be", "been", "being",
  "have", "has", "had", "do", "does", "did", "will", "would", "could",
  "should", "may", "might", "must", "shall", "can", "need", "dare",
  "this", "that", "these", "those", "what", "which", "who", "whom",
  "and", "but", "or", "nor", "so", "yet", "for", "of", "to", "in",
  "on", "at", "by", "with", "about", "against", "between", "into",
  "through", "during", "before", "after", "above", "below", "from",
  "up", "down", "out", "off", "over", "under", "again", "further",
  "then", "once", "here", "there", "when", "where", "why", "how",
  "all", "each", "few", "more", "most", "other", "some", "such",
  "no", "not", "only", "own", "same", "than", "too", "very", "just"
]);

/**
 * 언어에 맞는 stopwords 반환
 */
export function getStopwords(lang: string): Set<string> {
  switch (lang.toLowerCase()) {
    case 'ko':
      return STOPWORDS_KO;
    case 'en':
      return STOPWORDS_EN;
    default:
      return new Set([...STOPWORDS_KO, ...STOPWORDS_EN]);
  }
}

/**
 * 텍스트 정규화
 * - 이모지 제거
 * - 소문자화
 * - 특수문자 제거 (글자와 숫자만 유지)
 * - 공백 정리
 */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, "") // 이모지 제거
    .replace(/[^\p{L}\p{N}\s]/gu, " ")      // 글자와 숫자만 유지
    .replace(/\s+/g, " ")                   // 다중 공백을 단일 공백으로
    .trim();
}

/**
 * 토큰화 (단어 분리 + stopwords 제거)
 */
export function tokenize(text: string, lang: string = 'ko'): string[] {
  const normalized = normalize(text);
  const stopwords = getStopwords(lang);
  
  return normalized
    .split(" ")
    .filter(word => word.length >= 2 && !stopwords.has(word));
}

/**
 * N-gram 생성 (토큰 기반)
 */
export function ngrams(tokens: string[], n: number = 2): string[] {
  if (tokens.length < n) return [];
  return tokens
    .slice(0, tokens.length - n + 1)
    .map((_, i) => tokens.slice(i, i + n).join("_"));
}

/**
 * 문자 기반 2-gram 생성 (한국어/일본어 최적화)
 */
export function charNgrams(text: string, n: number = 2): string[] {
  const normalized = normalize(text).replace(/\s/g, ""); // 공백 제거
  if (normalized.length < n) return [];
  
  const result: string[] = [];
  for (let i = 0; i <= normalized.length - n; i++) {
    result.push(normalized.slice(i, i + n));
  }
  return result;
}

/**
 * Jaccard 유사도 계산
 */
export function jaccard(a: string[], b: string[]): number {
  const setA = new Set(a);
  const setB = new Set(b);
  
  if (setA.size === 0 && setB.size === 0) return 0;
  
  let intersection = 0;
  for (const x of setA) {
    if (setB.has(x)) intersection++;
  }
  
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * 토큰 기반 Jaccard 유사도
 */
export function tokenJaccard(textA: string, textB: string, lang: string = 'ko'): number {
  const tokensA = tokenize(textA, lang);
  const tokensB = tokenize(textB, lang);
  return jaccard(tokensA, tokensB);
}

/**
 * 문자 2-gram 기반 Jaccard 유사도
 */
export function char2gramJaccard(textA: string, textB: string): number {
  const gramsA = charNgrams(textA, 2);
  const gramsB = charNgrams(textB, 2);
  return jaccard(gramsA, gramsB);
}

/**
 * 통합 유사도 점수 (token + char2gram 병행)
 */
export function combinedSimilarity(textA: string, textB: string, lang: string = 'ko'): number {
  const tokenScore = tokenJaccard(textA, textB, lang);
  const charScore = char2gramJaccard(textA, textB);
  
  // 두 점수 중 높은 것 사용 (char2gram에 가중치 1.2 적용)
  return Math.max(tokenScore, charScore * 1.2);
}

/**
 * Fingerprint 생성 (중복 제거용 해시)
 * normalize + char2gram 기반 간단한 해시
 */
export function generateFingerprint(text: string): string {
  const normalized = normalize(text).replace(/\s/g, "");
  const grams = charNgrams(normalized, 3);
  
  // 정렬된 3-gram들을 연결하여 해시 생성
  const sorted = [...new Set(grams)].sort().join("|");
  
  // 간단한 해시 (실제로는 crypto 사용 권장)
  let hash = 0;
  for (let i = 0; i < sorted.length; i++) {
    const char = sorted.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  
  return Math.abs(hash).toString(36).padStart(8, '0');
}

// ============================================
// Dedup Wall - 중복 판정
// ============================================

export interface NewsCard {
  title: string;
  previewText?: string;
  viralHook?: string;
}

/**
 * Provoker가 기존 뉴스 카드와 너무 유사한지 판정
 * @param provokerText - 검사할 provoker 텍스트
 * @param cards - 비교할 뉴스 카드 배열
 * @param threshold - 유사도 임계값 (기본 0.35)
 * @param lang - 언어 코드
 * @returns true = 너무 유사 (폐기), false = 통과
 */
export function isTooSimilar(
  provokerText: string, 
  cards: NewsCard[], 
  threshold: number = 0.35,
  lang: string = 'ko'
): boolean {
  const provokerTokens = tokenize(provokerText, lang);
  
  // 토큰이 없으면 비교 불가 - 통과
  if (provokerTokens.length === 0) return false;
  
  for (const card of cards) {
    const cardContent = [
      card.title || '',
      card.previewText || '',
      card.viralHook || ''
    ].filter(Boolean).join(' ');
    
    const similarity = combinedSimilarity(provokerText, cardContent, lang);
    
    // 임계값 초과 시 너무 유사 → Drop
    if (similarity > threshold) {
      console.log(`[DEDUP] Provoker dropped: similarity=${similarity.toFixed(3)} > ${threshold}`);
      return true;
    }
  }
  
  return false;
}

/**
 * Fingerprint 기반 빠른 중복 체크
 * @param fingerprint - 검사할 fingerprint
 * @param existingFingerprints - 기존 fingerprint 배열
 */
export function isDuplicateFingerprint(
  fingerprint: string,
  existingFingerprints: string[]
): boolean {
  return existingFingerprints.includes(fingerprint);
}
