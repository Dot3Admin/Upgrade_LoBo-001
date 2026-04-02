const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');

let content = fs.readFileSync(filePath, 'utf8');

// Find and patch the first-line title removal logic to also remove "X vs Y" pattern
const oldLogic = `// 📖 V520.11: 첫 번째 턴에서 제목 줄 제거 (헤더에 이미 표시되므로 중복 방지)
                            // 안전한 방식: 정확히 일치하는 줄만 제거 (구두점/공백 차이 허용)
                            if (idx === 0 && scenarioFields.title) {`;

const newLogic = `// 📖 V520.11 + V557: 첫 번째 턴에서 제목 줄 제거 (헤더에 이미 표시되므로 중복 방지)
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
                                watchContent = lines.join("\\n");
                                console.log('[V557] Removed X vs Y pattern first line:', firstLine);
                              }
                            }
                            // 📖 V520.11: scenarioFields.title과 일치하는 줄도 제거
                            if (idx === 0 && scenarioFields.title) {`;

if (content.includes(oldLogic)) {
  content = content.replace(oldLogic, newLogic);
  console.log('[V557] Patched first-line removal logic to also handle X vs Y pattern');
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('[V557] First-line patch complete');
} else {
  console.log('[V557] WARNING: Could not find first-line removal logic to patch');
  console.log('[V557] Searching for alternative pattern...');
  
  // Try alternate pattern
  const altOld = `if (idx === 0 && scenarioFields.title) {
                              // 제목에서 알파벳/한글/숫자만 추출하여 정규화`;
  
  const altNew = `if (idx === 0) {
                              // V557: "X vs Y" 패턴 첫 줄 제거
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
                            }
                            if (idx === 0 && scenarioFields.title) {
                              // 제목에서 알파벳/한글/숫자만 추출하여 정규화`;
  
  if (content.includes(altOld)) {
    content = content.replace(altOld, altNew);
    console.log('[V557] Applied alternate patch for first-line removal');
    fs.writeFileSync(filePath, content, 'utf8');
    console.log('[V557] First-line patch complete (alternate)');
  } else {
    console.log('[V557] ERROR: Could not find any pattern to patch');
  }
}
