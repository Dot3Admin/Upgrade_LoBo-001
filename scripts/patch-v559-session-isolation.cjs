/**
 * V559: Session Isolation Fix
 * - Reset sceneHistory and currentSceneNumber in handleGoHome
 * - Prevents context leakage between fanfic sessions
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../client/src/pages/CallNAskUnified.tsx');
let content = fs.readFileSync(filePath, 'utf8');
let modified = false;

// ============================================================
// Fix 1: Add sceneHistory and currentSceneNumber reset to handleGoHome
// ============================================================

// Find the line after "setScenarioTargetTurns(12);" and add scene reset
const targetLine = `setScenarioTargetTurns(12);
    setFanficOptions({}); // V144.0: fanfic 옵션은 항상 리셋`;

const fixedLine = `setScenarioTargetTurns(12);
    // 🎬 V559: 씬 히스토리 및 씬 번호 초기화 - 새 팬픽 시작 시 이전 세션 컨텍스트 완전 제거
    setSceneHistory([]);
    setCurrentSceneNumber(1);
    setFanficOptions({}); // V144.0: fanfic 옵션은 항상 리셋`;

if (content.includes(targetLine)) {
  content = content.replace(targetLine, fixedLine);
  console.log('[V559] Added sceneHistory and currentSceneNumber reset to handleGoHome - SUCCESS');
  modified = true;
} else if (content.includes('setSceneHistory([]);') && content.includes('setCurrentSceneNumber(1);')) {
  console.log('[V559] sceneHistory/currentSceneNumber reset already exists');
} else {
  console.log('[V559] Target pattern not found - manual check needed');
}

// ============================================================
// Fix 2: Also clear sceneBreakMarkers in handleGoHome
// ============================================================
const markersTarget = `setCurrentSceneNumber(1);
    setFanficOptions({})`;

const markersFixed = `setCurrentSceneNumber(1);
    setSceneBreakMarkers([]); // 🎬 V559: 씬 구분 마커도 초기화
    setFanficOptions({})`;

if (content.includes(markersTarget) && !content.includes('setSceneBreakMarkers([]);')) {
  content = content.replace(markersTarget, markersFixed);
  console.log('[V559] Added sceneBreakMarkers reset - SUCCESS');
  modified = true;
}

// ============================================================
// Save changes
// ============================================================
if (modified) {
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('[V559] Session isolation fix complete');
} else {
  console.log('[V559] No changes made');
}
