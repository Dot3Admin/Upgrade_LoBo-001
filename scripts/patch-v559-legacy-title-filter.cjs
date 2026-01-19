/**
 * V559: Comprehensive Legacy Title Filter
 * - Filter "X vs Y" AND "X, Y 장르" patterns from first turn rendering
 * - Do NOT modify actual data, only rendering display
 * - Remove new title insertion (causes duplicate)
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../client/src/pages/CallNAskUnified.tsx');
let content = fs.readFileSync(filePath, 'utf8');
let modified = false;

// ============================================================
// Fix 1: Expand legacy pattern detection to include comma format
// ============================================================
const currentPatternBlock = `                            // 📖 V520.11 + V557: 첫 번째 턴에서 제목 줄 제거 (헤더에 이미 표시되므로 중복 방지)
                            // V557: "X vs Y" 패턴 첫 줄도 제거 (캐릭터+장르 형식)
                            if (idx === 0) {
                              const firstLine = watchContent.split("\\n")[0]?.trim() || "";
                              const isVsPatternFirstLine = /^.+ vs .+/.test(firstLine);
                              if (isVsPatternFirstLine) {
                                const lines = watchContent.split("\\n");
                                lines.shift(); // 첫 줄 제거
                                while (lines.length > 0 && lines[0].trim() === "") {
                                  lines.shift();
                                }
                                // V557: 새 제목을 첫 줄에 삽입
                                const newTitle = scenarioFields.title || currentEditingFanfic?.title;
                                if (newTitle && !/^.+ vs .+/.test(newTitle)) {
                                  lines.unshift(newTitle + "\\n");
                                }
                                watchContent = lines.join("\\n");
                                console.log('[V557] Replaced X vs Y with new title:', newTitle);
                              }
                            }`;

const fixedPatternBlock = `                            // 📖 V559: 첫 번째 턴에서 레거시 제목 줄 제거 (렌더링 시점에서만 필터링)
                            // 지원 패턴: "X vs Y", "X, Y 장르" 형태
                            if (idx === 0) {
                              const firstLine = watchContent.split("\\n")[0]?.trim() || "";
                              // V559: 레거시 패턴 확장 - vs 또는 쉼표+장르 형태
                              const genreKeywords = "(로맨스|판타지|코미디|빙의|회귀|학원물|오피스|팬픽|Romance|Fantasy|Comedy|Fanfic)";
                              const isVsPattern = /^.+ vs .+/.test(firstLine);
                              const isCommaGenrePattern = new RegExp("^.+,\\\\s*.+\\\\s+" + genreKeywords + "$", "i").test(firstLine);
                              const isLegacyTitleLine = isVsPattern || isCommaGenrePattern;
                              if (isLegacyTitleLine) {
                                const lines = watchContent.split("\\n");
                                lines.shift(); // 첫 줄 제거
                                while (lines.length > 0 && lines[0].trim() === "") {
                                  lines.shift();
                                }
                                // V559: 새 제목 삽입 제거 - 헤더에 이미 표시되므로 중복 방지
                                watchContent = lines.join("\\n");
                                console.log('[V559] Filtered legacy title line:', firstLine);
                              }
                            }`;

if (content.includes(currentPatternBlock)) {
  content = content.replace(currentPatternBlock, fixedPatternBlock);
  console.log('[V559] Fixed legacy pattern detection - SUCCESS');
  modified = true;
} else {
  console.log('[V559] Pattern block not found - checking alternative...');
  // Try with actual newlines
  const altCurrent = currentPatternBlock.replace(/\\\\n/g, '\\n');
  const altFixed = fixedPatternBlock.replace(/\\\\n/g, '\\n');
  if (content.includes(altCurrent)) {
    content = content.replace(altCurrent, altFixed);
    console.log('[V559] Fixed legacy pattern detection (alt) - SUCCESS');
    modified = true;
  }
}

// ============================================================
// Save changes
// ============================================================
if (modified) {
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('[V559] Legacy title filter patch complete');
} else {
  console.log('[V559] No changes made - pattern not found');
}
