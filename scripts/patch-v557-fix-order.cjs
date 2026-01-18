const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');

let content = fs.readFileSync(filePath, 'utf8');

// Step 1: Remove V557 logic from stripRoleLabelAndMetadata (it runs too early)
const v557InStrip = `
  // V557: "X vs Y" 패턴 첫 줄 완전 제거 (캐릭터+장르 레거시 형식)
  const lines = result.split("\\n");
  if (lines.length > 0) {
    const firstLine = lines[0].trim();
    // "순이 vs 철수 로맨스", "철수 vs 민희 빙의" 등 패턴 감지
    if (/^.+ vs .+/.test(firstLine)) {
      lines.shift(); // 첫 줄 제거
      // 앞부분 빈 줄 제거
      while (lines.length > 0 && lines[0].trim() === "") {
        lines.shift();
      }
      result = lines.join("\\n");
    }
  }

  // 🛡️ V520.21:`;

const v557Removed = `

  // 🛡️ V520.21:`;

if (content.includes(v557InStrip)) {
  content = content.replace(v557InStrip, v557Removed);
  console.log('[V557] Step 1: Removed V557 logic from stripRoleLabelAndMetadata');
} else {
  console.log('[V557] Step 1: V557 logic not found in stripRoleLabelAndMetadata (may already be removed)');
}

// Step 2: Update watchContent logic to check rawWatchContent instead of watchContent
const oldWatchLogic = `if (idx === 0) {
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

const newWatchLogic = `if (idx === 0) {
                              // V557: rawWatchContent에서 "X vs Y" 패턴 확인 (stripRoleLabelAndMetadata 적용 전)
                              const rawFirstLine = rawWatchContent.split("\\n")[0]?.trim() || "";
                              const isVsPatternFirstLine = /^.+ vs .+/.test(rawFirstLine);
                              if (isVsPatternFirstLine) {
                                // watchContent에서도 첫 줄이 "X vs Y" 패턴이면 제거
                                const lines = watchContent.split("\\n");
                                const firstLineAfterStrip = lines[0]?.trim() || "";
                                if (/^.+ vs .+/.test(firstLineAfterStrip)) {
                                  lines.shift();
                                  while (lines.length > 0 && lines[0].trim() === "") {
                                    lines.shift();
                                  }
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

if (content.includes(oldWatchLogic)) {
  content = content.replace(oldWatchLogic, newWatchLogic);
  console.log('[V557] Step 2: Updated watchContent logic to check rawWatchContent');
} else {
  console.log('[V557] Step 2: Old watchContent logic not found, trying alternative...');
  
  // Try to find and update any existing V557 watchContent logic
  const altOld = `if (idx === 0) {
                              const firstLine = watchContent.split("\\n")[0]?.trim() || "";
                              const isVsPatternFirstLine = /^.+ vs .+/.test(firstLine);`;
  
  if (content.includes(altOld)) {
    const altNew = `if (idx === 0) {
                              // V557: rawWatchContent에서 "X vs Y" 패턴 확인 (stripRoleLabelAndMetadata 적용 전)
                              const rawFirstLine = rawWatchContent.split("\\n")[0]?.trim() || "";
                              const isVsPatternFirstLine = /^.+ vs .+/.test(rawFirstLine);`;
    content = content.replace(altOld, altNew);
    console.log('[V557] Step 2: Updated first line check to use rawWatchContent');
  }
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('[V557] Patch complete!');
