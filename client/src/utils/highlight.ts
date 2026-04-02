type Chunk = { type: "text" | "mark"; value: string };

/**
 * 텍스트 하이라이팅 유틸리티 (SUMMON v3.5 Chat Chaos)
 * - XSS 안전 (HTML 문자열 미사용)
 * - 이미 하이라이트된 구간 중복 처리 방지
 * - 최대 3개 제한
 */
export function highlightAnchorsSafe(text: string, anchors: string[]): Chunk[] {
  // 1. 유효한 앵커 3개만 추출 (공백 제거)
  const targets = anchors
    .map(a => a?.trim())
    .filter(a => a && a.length > 0)
    .slice(0, 3);

  if (targets.length === 0) return [{ type: "text", value: text }];

  // 2. 초기 상태: 전체 텍스트 1개 청크
  let chunks: Chunk[] = [{ type: "text", value: text }];
  let matchCount = 0;

  // 3. 각 앵커별로 순회하며 청크 쪼개기
  for (const anchor of targets) {
    if (matchCount >= 3) break;

    const nextChunks: Chunk[] = [];
    let matchedThisAnchor = false;

    for (const chunk of chunks) {
      // 이미 마킹된 청크는 건너뜀
      if (chunk.type === "mark") {
        nextChunks.push(chunk);
        continue;
      }

      // 텍스트 청크에서 앵커 검색
      const idx = chunk.value.indexOf(anchor);
      if (idx === -1) {
        nextChunks.push(chunk);
        continue;
      }

      // [텍스트 앞부분] - [마킹] - [텍스트 뒷부분]으로 분할
      if (idx > 0) {
        nextChunks.push({ type: "text", value: chunk.value.slice(0, idx) });
      }
      nextChunks.push({ type: "mark", value: anchor });
      const remainder = chunk.value.slice(idx + anchor.length);
      if (remainder.length > 0) {
        nextChunks.push({ type: "text", value: remainder });
      }

      matchedThisAnchor = true;
    }

    chunks = nextChunks;
    if (matchedThisAnchor) matchCount++;
  }

  return chunks;
}

export type { Chunk };
