const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');

let content = fs.readFileSync(filePath, 'utf8');

// Find the V557 removal logic in stripRoleLabelAndMetadata and add title insertion
const oldLogic = `// V557: "X vs Y" 패턴 첫 줄 완전 제거 (캐릭터+장르 레거시 형식)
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
  }`;

// Just keep the removal - title will be added elsewhere
// The title insertion needs to happen in the rendering logic where we have access to scenarioFields.title

if (content.includes(oldLogic)) {
  console.log('[V557] Removal logic already exists in stripRoleLabelAndMetadata');
} else {
  console.log('[V557] Removal logic not found - may have different formatting');
}

// Now patch the watchContent rendering to prepend scenarioFields.title when X vs Y was removed
const watchContentLogic = `if (idx === 0) {
                              const firstLine = watchContent.split("\\n")[0]?.trim() || "";
                              const isVsPatternFirstLine = /^.+ vs .+/.test(firstLine);
                              if (isVsPatternFirstLine) {
                                const lines = watchContent.split("\\n");
                                lines.shift(); // 첫 줄 제거
                                while (lines.length > 0 && lines[0].trim() === "") {
                                  lines.shift();
                                }
                                watchContent = lines.join("\\n");
                                console.log('[V557] Removed X vs Y pattern first line:', firstLine);
                              }
                            }`;

const newWatchContentLogic = `if (idx === 0) {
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

if (content.includes(watchContentLogic)) {
  content = content.replace(watchContentLogic, newWatchContentLogic);
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('[V557] Added title insertion to watchContent logic - SUCCESS');
} else {
  console.log('[V557] watchContent logic not found, trying alternative...');
  
  // Check if we need to look for the logic without the console.log
  const altLogic = `if (idx === 0) {
                              const firstLine = watchContent.split("\\n")[0]?.trim() || "";
                              const isVsPatternFirstLine = /^.+ vs .+/.test(firstLine);
                              if (isVsPatternFirstLine) {
                                const lines = watchContent.split("\\n");
                                lines.shift();
                                while (lines.length > 0 && lines[0].trim() === "") {
                                  lines.shift();
                                }
                                watchContent = lines.join("\\n");
                              }
                            }`;
  
  const altNew = `if (idx === 0) {
                              const firstLine = watchContent.split("\\n")[0]?.trim() || "";
                              const isVsPatternFirstLine = /^.+ vs .+/.test(firstLine);
                              if (isVsPatternFirstLine) {
                                const lines = watchContent.split("\\n");
                                lines.shift();
                                while (lines.length > 0 && lines[0].trim() === "") {
                                  lines.shift();
                                }
                                // V557: 새 제목을 첫 줄에 삽입
                                const newTitle = scenarioFields.title || currentEditingFanfic?.title;
                                if (newTitle && !/^.+ vs .+/.test(newTitle)) {
                                  lines.unshift(newTitle + "\\n");
                                }
                                watchContent = lines.join("\\n");
                              }
                            }`;
  
  if (content.includes(altLogic)) {
    content = content.replace(altLogic, altNew);
    fs.writeFileSync(filePath, content, 'utf8');
    console.log('[V557] Added title insertion (alt) - SUCCESS');
  } else {
    console.log('[V557] ERROR: Could not find watchContent logic to patch');
  }
}
