const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');

let content = fs.readFileSync(filePath, 'utf8');

// Update the watchContent V557 logic with more robust pattern and always remove + replace
const oldLogic = `if (idx === 0) {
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

const newLogic = `if (idx === 0) {
                              // V557: "X vs Y" 패턴 감지 (대소문자 무시, 공백 허용)
                              const VS_PATTERN = /^.+\\s+vs\\s+.+/i;
                              const rawFirstLine = rawWatchContent.split("\\n")[0]?.trim() || "";
                              const watchFirstLine = watchContent.split("\\n")[0]?.trim() || "";
                              
                              // 원본 또는 처리 후 컨텐츠 중 하나라도 X vs Y 패턴이면 처리
                              const hasVsPatternRaw = VS_PATTERN.test(rawFirstLine);
                              const hasVsPatternWatch = VS_PATTERN.test(watchFirstLine);
                              
                              if (hasVsPatternRaw || hasVsPatternWatch) {
                                const lines = watchContent.split("\\n");
                                // 첫 줄이 X vs Y 패턴이면 제거
                                if (VS_PATTERN.test(lines[0]?.trim() || "")) {
                                  lines.shift();
                                  while (lines.length > 0 && lines[0].trim() === "") {
                                    lines.shift();
                                  }
                                }
                                // V557: 새 제목을 첫 줄에 삽입 (X vs Y 패턴이 아닌 경우만)
                                const newTitle = scenarioFields.title || currentEditingFanfic?.title;
                                if (newTitle && !VS_PATTERN.test(newTitle)) {
                                  lines.unshift(newTitle + "\\n");
                                }
                                watchContent = lines.join("\\n");
                                console.log('[V557] Replaced X vs Y with new title:', newTitle, 'hasVsPatternRaw:', hasVsPatternRaw, 'hasVsPatternWatch:', hasVsPatternWatch);
                              }
                            }`;

if (content.includes(oldLogic)) {
  content = content.replace(oldLogic, newLogic);
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('[V557] Updated with robust VS pattern - SUCCESS');
} else {
  console.log('[V557] Old logic not found, searching for alternative...');
  
  // Try to find the V557 block by a simpler pattern
  const searchPattern = /if \(idx === 0\) \{\s*\/\/ V557:/;
  if (searchPattern.test(content)) {
    console.log('[V557] Found V557 block, but exact match failed. Manual review needed.');
  } else {
    console.log('[V557] ERROR: Could not find V557 block at all');
  }
}
