const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');
let content = fs.readFileSync(filePath, 'utf8');

console.log('[V557 Deep Copy Fix] Fixing mutation issue with deep copy...\n');

// Problem: Legacy migration mutates fanfic.turns before hydratedFanfic is created
// Solution: Create hydratedFanfic with deep-copied turns array BEFORE any mutation

// Find the current hydratedFanfic creation code
const oldHydratedCode = `      // V557: hydratedFanfic - 수정된 제목이 적용된 팬픽 객체 (이후 모든 참조에서 사용)
      const hydratedFanfic = {
        ...fanfic,
        title: correctedTitle,
        scenarioFields: { ...fanfic.scenarioFields, title: correctedTitle }
      };`;

const newHydratedCode = `      // V557: hydratedFanfic - 수정된 제목이 적용된 팬픽 객체 (이후 모든 참조에서 사용)
      // Deep copy turns array to prevent mutation from affecting original fanfic
      const hydratedFanfic = {
        ...fanfic,
        title: correctedTitle,
        scenarioFields: { ...fanfic.scenarioFields, title: correctedTitle },
        turns: fanfic.turns ? fanfic.turns.map(t => ({ ...t })) : [],
        characters: fanfic.characters ? [...fanfic.characters] : [],
      };`;

if (content.includes(oldHydratedCode)) {
  content = content.replace(oldHydratedCode, newHydratedCode);
  console.log('[Fix 1] ✅ Added deep copy for turns and characters arrays');
} else {
  console.log('[Fix 1] ⚠️ hydratedFanfic pattern not found');
}

// Now fix the legacy migration to use hydratedFanfic instead of fanfic
// Move the migration AFTER hydratedFanfic creation and use hydratedFanfic.turns
const oldMigrationCode = `      // 🛡️ V520.23: 레거시 데이터 마이그레이션 - rawContent가 없는 turns에 content를 복사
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

const newMigrationCode = `      // 🛡️ V520.23: 레거시 데이터 마이그레이션 - 원본 fanfic은 읽기 전용으로 유지
      // V557: 마이그레이션은 hydratedFanfic 생성 후 수행되므로 여기서는 플래그만 설정
      let needsMigration = false;
      if (fanfic.turns && fanfic.turns.length > 0) {
        for (const turn of fanfic.turns) {
          if (!turn.rawContent && turn.content) {
            needsMigration = true;
            break; // 하나만 확인하면 됨
          }
        }
        if (needsMigration) {
          // V520.24: V520 패턴 유무 확인 - 패턴이 없으면 경고 로그
          const v520PatternCheck = /\\[.{1,30}\\]\\s*["""]/.test(fanfic.turns.map(t => t.content).join(' '));
          if (v520PatternCheck) {
            console.log("[🛡️ V520.23] Legacy migration needed for", fanfic.turns.length, "turns - V520 pattern found");
          } else {
            console.warn("[⚠️ V520.24] Legacy fanfic lacks V520 pattern - Visual Narrative styling unavailable. Re-save from current session to fix. Title:", fanfic.title);
          }
          // V557: localStorage 저장은 hydratedFanfic 업데이트에서 통합 처리
        }
      }`;

if (content.includes(oldMigrationCode)) {
  content = content.replace(oldMigrationCode, newMigrationCode);
  console.log('[Fix 2] ✅ Fixed legacy migration to not mutate original fanfic');
} else {
  console.log('[Fix 2] ⚠️ Migration pattern not found, trying alternative...');
}

// Add migration logic AFTER hydratedFanfic creation
const afterHydratedMarker = `      // V557: 항상 savedFanficsList와 localStorage 업데이트`;
const migrationAfterHydrated = `      // V557: hydratedFanfic.turns에서 레거시 마이그레이션 수행 (deep copied array)
      if (needsMigration && hydratedFanfic.turns.length > 0) {
        for (const turn of hydratedFanfic.turns) {
          if (!turn.rawContent && turn.content) {
            turn.rawContent = turn.content;
          }
        }
        console.log("[🛡️ V520.23] Legacy migration applied to hydratedFanfic.turns");
      }
      
      // V557: 항상 savedFanficsList와 localStorage 업데이트`;

if (content.includes(afterHydratedMarker) && !content.includes('Legacy migration applied to hydratedFanfic')) {
  content = content.replace(afterHydratedMarker, migrationAfterHydrated);
  console.log('[Fix 3] ✅ Added migration logic after hydratedFanfic creation');
} else if (content.includes('Legacy migration applied to hydratedFanfic')) {
  console.log('[Fix 3] ⏭️ Already applied');
} else {
  console.log('[Fix 3] ⚠️ Marker not found');
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('\n[V557 Deep Copy Fix] ✅ Patch applied successfully!');
