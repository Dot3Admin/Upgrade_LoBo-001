const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');
let content = fs.readFileSync(filePath, 'utf8');

console.log('[V557 Fix Mutation] Fixing in-place mutation of fanfic.turns...\n');

// Fix: Replace the entire legacy migration block to be read-only on fanfic
const oldMigration = `      // 🛡️ V520.23: 레거시 데이터 마이그레이션 - rawContent가 없는 turns에 content를 복사
      // V520.22 이전에 저장된 팬픽은 rawContent가 없어 Visual Narrative 스타일링이 적용되지 않음
      let needsMigration = false;
      if (fanfic.turns && fanfic.turns.length > 0) {
        for (const turn of fanfic.turns) {
          if (!turn.rawContent && turn.content) {
            turn.rawContent = turn.content;
            needsMigration = true;
          }
        }
        if (needsMigration) {
          // V520.24: V520 패턴 유무 확인 - 패턴이 없으면 경고 로그
          const v520PatternCheck = /\\[.{1,30}\\]\\s*["""]/.test(fanfic.turns.map(t => t.content).join(' '));
          if (v520PatternCheck) {
            console.log("[🛡️ V520.23] Legacy migration: rawContent populated for", fanfic.turns.length, "turns - V520 pattern found");
          } else {
            console.warn("[⚠️ V520.24] Legacy fanfic lacks V520 pattern - Visual Narrative styling unavailable. Re-save from current session to fix. Title:", fanfic.title);
          }
          // 마이그레이션된 데이터를 localStorage에 저장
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
          }
        }
      }`;

const newMigration = `      // 🛡️ V520.23: 레거시 데이터 마이그레이션 - V557: 읽기 전용 검사만 수행
      // V520.22 이전에 저장된 팬픽은 rawContent가 없어 Visual Narrative 스타일링이 적용되지 않음
      // V557: fanfic.turns 직접 수정 금지 - hydratedFanfic 생성 후 수정
      let needsMigration = false;
      if (fanfic.turns && fanfic.turns.length > 0) {
        needsMigration = fanfic.turns.some(turn => !turn.rawContent && turn.content);
        if (needsMigration) {
          // V520.24: V520 패턴 유무 확인 - 패턴이 없으면 경고 로그
          const v520PatternCheck = /\\[.{1,30}\\]\\s*["""]/.test(fanfic.turns.map(t => t.content).join(' '));
          if (v520PatternCheck) {
            console.log("[🛡️ V520.23] Legacy migration required for", fanfic.turns.length, "turns - V520 pattern found");
          } else {
            console.warn("[⚠️ V520.24] Legacy fanfic lacks V520 pattern - Visual Narrative styling unavailable. Re-save from current session to fix. Title:", fanfic.title);
          }
          // V557: localStorage 저장은 hydratedFanfic 업데이트에서 통합 처리
        }
      }`;

if (content.includes(oldMigration)) {
  content = content.replace(oldMigration, newMigration);
  console.log('[Fix 1] ✅ Fixed legacy migration to be read-only');
} else {
  console.log('[Fix 1] ⚠️ Pattern not found - checking if already fixed');
  if (content.includes('V557: 읽기 전용 검사만 수행')) {
    console.log('[Fix 1] ⏭️ Already fixed');
  }
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('\n[V557 Fix Mutation] ✅ Patch applied!');
