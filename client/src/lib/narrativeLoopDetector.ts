/**
 * 🔄 V524-L.2 Narrative Loop Detector
 * 서사적 루프 감지 및 자동 재생성 트리거
 */

/**
 * 간단한 Jaccard 유사도 계산
 * @param textA 첫 번째 텍스트
 * @param textB 두 번째 텍스트
 * @returns 0-1 사이의 유사도
 */
export function calculateSimilarity(textA: string, textB: string): number {
  if (!textA || !textB) return 0;
  
  const normalize = (text: string) => 
    text.toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  
  const tokenize = (text: string) =>
    normalize(text).split(' ').filter(w => w.length >= 2);
  
  const tokensA = new Set(tokenize(textA));
  const tokensB = new Set(tokenize(textB));
  
  if (tokensA.size === 0 && tokensB.size === 0) return 0;
  
  let intersection = 0;
  for (const x of tokensA) {
    if (tokensB.has(x)) intersection++;
  }
  
  const union = tokensA.size + tokensB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * 문장 단위로 분리
 */
export function splitIntoSentences(text: string): string[] {
  return text
    .split(/[.!?。！？]+/)
    .map(s => s.trim())
    .filter(s => s.length > 10);
}

/**
 * 서사적 루프 감지
 * @param previousSceneContent 이전 씬 내용
 * @param newSceneContent 새 씬 내용
 * @param threshold 유사도 임계값 (기본 0.3 = 30%)
 * @returns { isLoop: boolean, similarity: number }
 */
export function detectNarrativeLoop(
  previousSceneContent: string,
  newSceneContent: string,
  threshold: number = 0.3
): { isLoop: boolean; similarity: number; details: string } {
  const previousSentences = splitIntoSentences(previousSceneContent);
  const newSentences = splitIntoSentences(newSceneContent);
  
  const lastFivePrev = previousSentences.slice(-5).join(' ');
  const firstThreeNew = newSentences.slice(0, 3).join(' ');
  
  const similarity = calculateSimilarity(lastFivePrev, firstThreeNew);
  
  const pct = (similarity * 100).toFixed(1);
  const thresholdPct = threshold * 100;
  console.log("[🔄 V524-L.2 Loop Detection] Similarity: " + pct + "% (threshold: " + thresholdPct + "%)");
  
  return {
    isLoop: similarity >= threshold,
    similarity,
    details: "이전 씬 마지막 5문장 vs 새 씬 첫 3문장: " + pct + "%"
  };
}

/**
 * 루프 방지를 위한 재생성 프롬프트 힌트 생성
 */
export function generateAntiLoopHint(loopDetails: string): string {
  return "\n⚠️ **[V524-L.2 서사적 루프 감지]**\n" + loopDetails + "\n\n📝 **재생성 지시:**\n- 완전히 새로운 오프닝 문장을 사용하세요\n- 이전 장면과 다른 감각/관점에서 시작하세요\n- 동일한 묘사/상황을 반복하지 마세요\n";
}
