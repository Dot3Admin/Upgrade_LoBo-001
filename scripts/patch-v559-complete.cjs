/**
 * V559.2: Complete Session Isolation Fix
 * - Reset all scene-related state in handleGoHome
 * - sceneBreakMarkers, pendingSubsequentScenesRef, etc.
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../client/src/pages/CallNAskUnified.tsx');
let content = fs.readFileSync(filePath, 'utf8');
let modified = false;

// ============================================================
// Fix 1: Add sceneBreakMarkers reset after setCurrentSceneNumber(1)
// ============================================================

const target1 = `// 🎬 V559: 씬 히스토리 및 씬 번호 초기화 - 새 팬픽 시작 시 이전 세션 컨텍스트 완전 제거
    setSceneHistory([]);
    setCurrentSceneNumber(1);
    setFanficOptions({})`;

const fixed1 = `// 🎬 V559.2: 씬 히스토리 및 씬 번호 완전 초기화 - 새 팬픽 시작 시 이전 세션 컨텍스트 완전 제거
    setSceneHistory([]);
    setCurrentSceneNumber(1);
    setSceneBreakMarkers([]); // 🎬 V559.2: 씬 구분 마커도 초기화
    pendingSubsequentScenesRef.current = []; // 🎬 V559.2: 대기 중인 후속 씬 초기화
    setFanficOptions({})`;

if (content.includes(target1)) {
  content = content.replace(target1, fixed1);
  console.log('[V559.2] Added sceneBreakMarkers and pendingSubsequentScenesRef reset - SUCCESS');
  modified = true;
} else if (content.includes('setSceneBreakMarkers([])')) {
  console.log('[V559.2] sceneBreakMarkers reset already exists');
} else {
  console.log('[V559.2] Target pattern not found');
}

// ============================================================
// Save changes
// ============================================================
if (modified) {
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('[V559.2] Complete session isolation fix applied');
} else {
  console.log('[V559.2] No changes made');
}
