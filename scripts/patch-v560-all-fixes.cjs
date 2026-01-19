const fs = require('fs');
const path = require('path');

const callnaskPath = path.join(__dirname, '../client/src/pages/CallNAskUnified.tsx');
let content = fs.readFileSync(callnaskPath, 'utf8');

// Fix 1: topic 생성 로직 수정 - 레거시 형식 제거
const oldTopicPattern = `// V558: topic uses characters + genre for AI, but title is auto-generated separately
              const topic = messageInput.trim() || 
                (characterInputChips.length > 0 ? characterInputChips.join(", ") + " " + genreLabel : genreLabel);`;

const newTopicPattern = `// V560: topic에서 레거시 "캐릭터, 캐릭터 장르" 형식 제거
              // scenarioContext에 characters와 genre가 별도로 전달되므로 topic은 사용자 입력만 사용
              const topic = messageInput.trim() || "";`;

if (content.includes(oldTopicPattern)) {
  content = content.replace(oldTopicPattern, newTopicPattern);
  console.log('[V560.1] Topic generation fixed - legacy pattern removed');
} else {
  console.log('[V560.1] Topic pattern not found - manual check needed');
}

fs.writeFileSync(callnaskPath, content, 'utf8');
console.log('[V560] Applied to CallNAskUnified.tsx');
