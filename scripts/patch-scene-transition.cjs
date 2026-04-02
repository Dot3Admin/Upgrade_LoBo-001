const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'server', 'routes.ts');

let content = fs.readFileSync(filePath, 'utf8');

// Patch 1: Update transition mode instruction
const oldTransition = `        transition: {
          name: '장면 전환',
          instruction: \`**시간이 흐르거나 장소가 바뀌는 전환 장면을 설계하세요.**
- "며칠 후", "다음 날 아침", "일주일 뒤" 등 시간 경과 반영
- 새로운 장소로 이동하거나 다른 공간에서 시작
- 이전 Scene의 여운이 남아있되, 상황이 변화됨
- 캐릭터들의 관계나 상황이 시간에 따라 발전/변화\`,
          timeHint: '(시간 경과 반영: 다음 날, 며칠 후 등)',
          locationHint: '(새로운 장소로 이동)'
        },`;

const newTransition = `        transition: {
          name: '장면 전환',
          instruction: \`**시간이 흐르거나 장소가 바뀌는 전환 장면을 설계하세요.**
- "며칠 후", "다음 날 아침", "일주일 뒤" 등 시간 경과 반영
- 완전히 새로운 장소로 이동하여 시작
- 캐릭터들의 관계나 상황이 시간에 따라 발전/변화

🚫 **[중요 금지 사항 - Narrative Loop 방지]**
- ❌ 이전 Scene의 배경/장소 묘사를 절대 반복하지 마세요!
- ❌ 이전 Scene의 첫 문장과 비슷한 문장으로 시작하지 마세요!
- ❌ 이전에 나왔던 "폐공장", "강당", "카페" 등 장소를 다시 묘사하지 마세요!
- ✅ 완전히 새로운 장소에서 새로운 분위기/조명/소리 묘사로 시작하세요!
- ✅ 독자가 "장면이 바뀌었다"는 것을 첫 문장에서 느낄 수 있게 하세요!\`,
          timeHint: '(시간 경과 반영: 다음 날, 며칠 후 등)',
          locationHint: '(새로운 장소로 이동 - 이전 장소와 완전히 다른 곳!)'
        },`;

if (content.includes(oldTransition)) {
  content = content.replace(oldTransition, newTransition);
  console.log('[Scene Transition] Patched transition mode instruction - SUCCESS');
} else {
  console.log('[Scene Transition] WARNING: Could not find transition instruction to patch');
  console.log('[Scene Transition] Trying to find partial match...');
  
  // Try partial match
  if (content.includes('- 이전 Scene의 여운이 남아있되, 상황이 변화됨')) {
    content = content.replace(
      '- 이전 Scene의 여운이 남아있되, 상황이 변화됨',
      `- 완전히 새로운 장소에서 새로운 분위기로 시작

🚫 **[중요 금지 사항 - Narrative Loop 방지]**
- ❌ 이전 Scene의 배경/장소 묘사를 절대 반복하지 마세요!
- ❌ 이전 Scene의 첫 문장과 비슷한 문장으로 시작하지 마세요!
- ✅ 완전히 새로운 장소에서 시작하세요!`
    );
    console.log('[Scene Transition] Patched partial match - SUCCESS');
  }
}

// Patch 2: Update Scene Bridge instruction for transition mode
const oldBridge = `        transition: \`직전 씬의 결말을 바탕으로 "그로부터 몇 시간 뒤...", "다음 날 아침...", "장소를 [새로운 곳]으로 옮겨서..." 같은 시간/장소 전환 문구를 plot에 자연스럽게 포함시키세요.\`,`;

const newBridge = `        transition: \`직전 씬의 결말을 바탕으로 "그로부터 몇 시간 뒤...", "다음 날 아침...", "장소를 [새로운 곳]으로 옮겨서..." 같은 시간/장소 전환 문구를 plot에 포함시키세요.

⚠️ **Narrative Loop 방지 필수:**
- 새 Scene 시작 시 이전 장소/배경 묘사를 절대 반복하지 마세요!
- 이전 Scene 첫 문장과 유사한 오프닝을 사용하지 마세요!
- 완전히 새로운 장소의 분위기/조명/소리로 시작하세요!\`,`;

if (content.includes(oldBridge)) {
  content = content.replace(oldBridge, newBridge);
  console.log('[Scene Transition] Patched Scene Bridge instruction - SUCCESS');
} else {
  console.log('[Scene Transition] WARNING: Could not find Scene Bridge to patch');
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('[Scene Transition] Patch complete');
