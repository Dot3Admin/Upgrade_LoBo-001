const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');

let content = fs.readFileSync(filePath, 'utf8');

// Add "X vs Y" first line removal directly in stripRoleLabelAndMetadata function
// This is the central sanitization function applied to ALL content

const oldFunction = `const stripRoleLabelAndMetadata = (text: string): string => {
  if (!text) return "";

  let result = text;`;

const newFunction = `const stripRoleLabelAndMetadata = (text: string): string => {
  if (!text) return "";

  let result = text;
  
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
  }`;

if (content.includes(oldFunction)) {
  content = content.replace(oldFunction, newFunction);
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('[V557] Added X vs Y removal to stripRoleLabelAndMetadata - SUCCESS');
} else {
  console.log('[V557] WARNING: Could not find stripRoleLabelAndMetadata function');
  console.log('[V557] Trying alternative approach...');
  
  // Try to find the function with different whitespace
  const altOld = `const stripRoleLabelAndMetadata = (text: string): string => {
  if (!text) return "";
  let result = text;`;

  if (content.includes(altOld)) {
    content = content.replace(altOld, newFunction);
    fs.writeFileSync(filePath, content, 'utf8');
    console.log('[V557] Added X vs Y removal (alt) - SUCCESS');
  } else {
    console.log('[V557] ERROR: Could not patch stripRoleLabelAndMetadata');
  }
}
