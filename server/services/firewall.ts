/**
 * Provoker Firewall
 * Shadow Provoker가 기존 뉴스 카드(Daylight)와 겹치는 것을 방지하는 필터링
 */

export interface FirewallStats {
  total: number;
  passed: number;
  droppedAsDuplicate: number;
}

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s가-힣]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(text: string): Set<string> {
  const normalized = normalizeText(text);
  return new Set(normalized.split(' ').filter(t => t.length > 1));
}

function get2Grams(text: string): Set<string> {
  const normalized = normalizeText(text);
  const grams = new Set<string>();
  
  for (let i = 0; i < normalized.length - 1; i++) {
    grams.add(normalized.substring(i, i + 2));
  }
  
  return grams;
}

function jaccardSimilarity(setA: Set<string>, setB: Set<string>): number {
  if (setA.size === 0 && setB.size === 0) return 0;
  
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  
  const union = setA.size + setB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

export function calculateSimilarity(textA: string, textB: string): number {
  const tokensA = tokenize(textA);
  const tokensB = tokenize(textB);
  const tokenSim = jaccardSimilarity(tokensA, tokensB);
  
  const gramsA = get2Grams(textA);
  const gramsB = get2Grams(textB);
  const gramSim = jaccardSimilarity(gramsA, gramsB);
  
  return (tokenSim * 0.6) + (gramSim * 0.4);
}

export interface NewsCard {
  title: string;
  previewText?: string;
  viralHook?: string;
}

export function isDuplicateOfNewsCards(
  candidateText: string,
  newsCards: NewsCard[],
  threshold: number = 0.35
): boolean {
  for (const card of newsCards) {
    const textsToCompare = [
      card.title,
      card.previewText,
      card.viralHook,
    ].filter(Boolean) as string[];

    for (const cardText of textsToCompare) {
      const similarity = calculateSimilarity(candidateText, cardText);
      if (similarity > threshold) {
        return true;
      }
    }
  }
  
  return false;
}

export function filterShadowCandidates(
  candidates: string[],
  newsCards: NewsCard[],
  threshold: number = 0.35
): { passed: string[]; stats: FirewallStats } {
  const passed: string[] = [];
  let droppedAsDuplicate = 0;

  for (const candidate of candidates) {
    if (isDuplicateOfNewsCards(candidate, newsCards, threshold)) {
      droppedAsDuplicate++;
      console.log(`[Firewall] Dropped duplicate: ${candidate.substring(0, 40)}...`);
    } else {
      passed.push(candidate);
    }
  }

  const stats: FirewallStats = {
    total: candidates.length,
    passed: passed.length,
    droppedAsDuplicate,
  };

  console.log(`[Firewall] Stats: ${stats.passed}/${stats.total} passed, ${stats.droppedAsDuplicate} dropped`);
  
  return { passed, stats };
}
