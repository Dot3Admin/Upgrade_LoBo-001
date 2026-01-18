const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');
let content = fs.readFileSync(filePath, 'utf8');

console.log('[V557 Read-Only Migration] Removing in-place mutation...\n');

// Fix 1: Change the for loop to .some() - remove mutation
const oldForLoop = `      let needsMigration = false;
      if (fanfic.turns && fanfic.turns.length > 0) {
        for (const turn of fanfic.turns) {
          if (!turn.rawContent && turn.content) {
            turn.rawContent = turn.content;
            needsMigration = true;
          }
        }
        if (needsMigration) {`;

const newForLoop = `      // V557: fanfic.turns 직접 수정 금지 - hydratedFanfic 생성 후 수정
      let needsMigration = false;
      if (fanfic.turns && fanfic.turns.length > 0) {
        // V557: 읽기 전용 검사 - 실제 rawContent 수정은 hydratedFanfic.turns에서 수행
        needsMigration = fanfic.turns.some(turn => !turn.rawContent && turn.content);
        if (needsMigration) {`;

if (content.includes(oldForLoop)) {
  content = content.replace(oldForLoop, newForLoop);
  console.log('[Fix 1] ✅ Replaced mutation for-loop with .some() check');
} else {
  console.log('[Fix 1] ⚠️ For-loop pattern not found');
}

// Fix 2: Remove the localStorage.setItem in legacy migration block
// This block re-persists the stale fanfic object with old title
const oldLocalStorage = `          // 마이그레이션된 데이터를 localStorage에 저장
          try {
            const stored = localStorage.getItem(FANFIC_STORAGE_KEY);
            if (stored) {
              const allFanfics: SavedFanfic[] = JSON.parse(stored);
              const idx = allFanfics.findIndex(f => f.id === fanfic.id);
              if (idx >= 0) {
                allFanfics[idx] = { ...fanfic, updatedAt: Date.now() };
                localStorage.setItem(FANFIC_STORAGE_KEY, JSON.stringify(allFanfics));
                console.log("[🛡️ V520.23] Migration persisted to localStorage");
              }
            }
          } catch (e) {
            console.error("[🛡️ V520.23] Failed to persist migration:", e);
          }`;

const newLocalStorage = `          // V557: localStorage 저장은 hydratedFanfic 업데이트에서 통합 처리
          // (stale fanfic 객체 저장 방지)`;

if (content.includes(oldLocalStorage)) {
  content = content.replace(oldLocalStorage, newLocalStorage);
  console.log('[Fix 2] ✅ Removed stale localStorage.setItem in migration block');
} else {
  console.log('[Fix 2] ⚠️ localStorage pattern not found');
}

// Fix 3: Update the migration log message
const oldLogMsg = `console.log("[🛡️ V520.23] Legacy migration: rawContent populated for", fanfic.turns.length, "turns - V520 pattern found");`;
const newLogMsg = `console.log("[🛡️ V520.23] Legacy migration required for", fanfic.turns.length, "turns - V520 pattern found");`;

if (content.includes(oldLogMsg)) {
  content = content.replace(oldLogMsg, newLogMsg);
  console.log('[Fix 3] ✅ Updated log message');
} else {
  console.log('[Fix 3] ⏭️ Log message already updated or not found');
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('\n[V557 Read-Only Migration] ✅ Patch applied!');
