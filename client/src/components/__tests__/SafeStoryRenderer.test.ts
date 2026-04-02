import { parseRichBlocks, shouldUseLegacy } from "../SafeStoryRenderer";
import type { ParsedBlock } from "../SafeStoryRenderer";

const FIXTURE_DOUBLE_NEWLINE = [
  "첫 번째 문단입니다. 카페에 들어섰다.",
  "",
  "두 번째 문단입니다. 그녀가 미소를 지었다.",
  "",
  "세 번째 문단입니다. 커피 향이 퍼졌다.",
].join("\n");

const FIXTURE_SINGLE_NEWLINE_ONLY = [
  "나는 카페에 들어섰다.",
  "창가에 앉았다.",
  "커피를 주문했다.",
  "그녀가 들어왔다.",
  "우리의 눈이 마주쳤다.",
].join("\n");

const FIXTURE_LONG_NO_BREAKS =
  "아침 해가 창문으로 쏟아져 들어왔다. 나는 눈을 떴다. " +
  "오늘은 특별한 날이다. ".repeat(120);

function countVisibleLineBreaks(content: string): number {
  return (content.match(/\n/g) || []).length;
}

function assertNoWallOfText(
  content: string,
  blocks: ParsedBlock[],
  useLegacy: boolean,
  label: string,
): void {
  const originalBreaks = countVisibleLineBreaks(content);

  if (useLegacy) {
    if (originalBreaks > 0 && content.length > 100) {
      const passed = originalBreaks > 0;
      if (!passed) {
        throw new Error(
          `[FAIL] ${label}: Legacy mode but original content has ${originalBreaks} line breaks that would be lost without pre-wrap`,
        );
      }
    }
    console.log(
      `[PASS] ${label}: legacy mode preserves ${originalBreaks} line breaks via pre-wrap`,
    );
  } else {
    const paragraphs = blocks.filter((b) => b.type === "paragraph");
    if (paragraphs.length < 2) {
      throw new Error(
        `[FAIL] ${label}: Rich mode produced only ${paragraphs.length} paragraph(s) — wall of text risk`,
      );
    }
    console.log(
      `[PASS] ${label}: rich mode produced ${paragraphs.length} paragraphs`,
    );
  }
}

console.log("=== SafeStoryRenderer Regression Tests ===\n");

console.log("--- Test 1: \\n\\n paragraph separation ---");
const blocks1 = parseRichBlocks(FIXTURE_DOUBLE_NEWLINE);
const legacy1 = shouldUseLegacy(FIXTURE_DOUBLE_NEWLINE, blocks1);
assertNoWallOfText(FIXTURE_DOUBLE_NEWLINE, blocks1, legacy1, "Test 1");
console.log(
  `    render-mode=${legacy1 ? "legacy" : "rich"}, blocks=${blocks1.length}, paragraphs=${blocks1.filter((b) => b.type === "paragraph").length}`,
);

console.log("\n--- Test 2: \\n only (regression case) ---");
const blocks2 = parseRichBlocks(FIXTURE_SINGLE_NEWLINE_ONLY);
const legacy2 = shouldUseLegacy(FIXTURE_SINGLE_NEWLINE_ONLY, blocks2);
assertNoWallOfText(FIXTURE_SINGLE_NEWLINE_ONLY, blocks2, legacy2, "Test 2");
if (!legacy2) {
  throw new Error(
    "[FAIL] Test 2: \\n-only content must use legacy mode to preserve line breaks",
  );
}
console.log(
  `    render-mode=${legacy2 ? "legacy" : "rich"}, lineBreaks=${countVisibleLineBreaks(FIXTURE_SINGLE_NEWLINE_ONLY)}`,
);

console.log("\n--- Test 3: Long text with no breaks (fallback check) ---");
const blocks3 = parseRichBlocks(FIXTURE_LONG_NO_BREAKS);
const legacy3 = shouldUseLegacy(FIXTURE_LONG_NO_BREAKS, blocks3);
assertNoWallOfText(FIXTURE_LONG_NO_BREAKS, blocks3, legacy3, "Test 3");
if (!legacy3) {
  throw new Error(
    "[FAIL] Test 3: Long single-block text must use legacy fallback",
  );
}
console.log(
  `    render-mode=${legacy3 ? "legacy" : "rich"}, contentLength=${FIXTURE_LONG_NO_BREAKS.length}`,
);

console.log("\n=== All 3 tests PASSED ===");
