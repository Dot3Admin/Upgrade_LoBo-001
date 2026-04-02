#!/usr/bin/env node
/**
 * V557 Title Sync Fix - Comprehensive title state synchronization patch
 * 
 * Fixes:
 * 1. Line 14326: Remove topic assignment to scenarioFields.title (NEXT button)
 * 2. Line 23078: Fix condition logic for setScenarioFields call
 * 3. Lines 5389, 7556: Force generateAutoTitle for character+genre patterns
 * 4. Lines 5458, 7621: Sync scenarioFields.title with autoTitle on save
 * 5. Add React state sync after save
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');

console.log('[V557] Reading CallNAskUnified.tsx...');
let content = fs.readFileSync(filePath, 'utf8');

let patchCount = 0;

// ============================================================================
// PATCH 1: Remove topic assignment to title on NEXT button click (line 14326)
// ============================================================================
const patch1Old = `setScenarioFields((prev) => ({ ...prev, title: topic }));`;
const patch1New = `// V557: title은 저장 시 자동 생성 - NEXT 클릭 시 설정하지 않음`;

if (content.includes(patch1Old)) {
  content = content.replace(patch1Old, patch1New);
  console.log('[V557] Patch 1: Removed topic->title assignment on NEXT click');
  patchCount++;
} else if (content.includes(patch1New)) {
  console.log('[V557] Patch 1: Already applied');
} else {
  console.log('[V557] Patch 1: Pattern not found');
}

// ============================================================================
// PATCH 2: Fix condition logic in copyright confirm handler (line 23078)
// Change: Always update scenarioFields when editing current fanfic
// ============================================================================
const patch2Old = `if (!targetFanficId || targetFanficId === '' || targetFanficId === editingFanficId) {
                      setScenarioFields(prev => ({ ...prev, title: newTitle }));
                    }`;
const patch2New = `// V557: 현재 편집 중인 팬픽이면 React 상태도 업데이트
                    if (targetFanficId === editingFanficId) {
                      setScenarioFields(prev => ({ ...prev, title: newTitle }));
                    }`;

if (content.includes(patch2Old)) {
  content = content.replace(patch2Old, patch2New);
  console.log('[V557] Patch 2: Fixed condition logic in copyright confirm handler');
  patchCount++;
} else if (content.includes(patch2New)) {
  console.log('[V557] Patch 2: Already applied');
} else {
  console.log('[V557] Patch 2: Pattern not found');
}

// ============================================================================
// PATCH 3: Force generateAutoTitle for character+genre patterns (lines 5389, 7556)
// Pattern: "캐릭터1 vs 캐릭터2 장르" should trigger auto-title
// ============================================================================
const patch3aOld = `const autoTitle = scenarioFields.title || generateAutoTitle(existingTitles);`;

// Helper function to detect character+genre pattern
const patch3aNew = `// V557: 캐릭터+장르 패턴 감지 - "X vs Y 장르" 형태면 자동 제목 생성
      const isCharGenrePattern = scenarioFields.title && /^.+ vs .+/.test(scenarioFields.title);
      const autoTitle = (!scenarioFields.title || isCharGenrePattern) ? generateAutoTitle(existingTitles) : scenarioFields.title;`;

// Count occurrences
const patch3Count = (content.match(new RegExp(patch3aOld.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;

if (patch3Count > 0) {
  content = content.replace(new RegExp(patch3aOld.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), patch3aNew);
  console.log(`[V557] Patch 3: Fixed ${patch3Count} occurrences of autoTitle generation`);
  patchCount += patch3Count;
} else if (content.includes('isCharGenrePattern')) {
  console.log('[V557] Patch 3: Already applied');
} else {
  console.log('[V557] Patch 3: Pattern not found');
}

// ============================================================================
// PATCH 4: Sync scenarioFields.title with autoTitle in newFanfic object (buildFanficData)
// Lines 5458, 7621: Change scenarioFields.title to autoTitle
// ============================================================================
const patch4Old = `scenarioFields: {
        title: scenarioFields.title || "",`;
const patch4New = `scenarioFields: {
        title: autoTitle, // V557: autoTitle과 동기화`;

const patch4Count = (content.match(new RegExp(patch4Old.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;

if (patch4Count > 0) {
  content = content.replace(new RegExp(patch4Old.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), patch4New);
  console.log(`[V557] Patch 4: Fixed ${patch4Count} occurrences of scenarioFields.title sync`);
  patchCount += patch4Count;
} else if (content.includes('title: autoTitle, // V557: autoTitle과 동기화')) {
  console.log('[V557] Patch 4: Already applied');
} else {
  console.log('[V557] Patch 4: Pattern not found');
}

// ============================================================================
// PATCH 5: Add React state sync after save in doSaveAndGetId
// After saveFanfic(newFanfic), add setScenarioFields title sync
// ============================================================================
const patch5Old = `saveFanfic(newFanfic);
      // 🛡️ V520.25: 저장 후 ID 설정`;
const patch5New = `saveFanfic(newFanfic);
      // V557: React 상태 동기화 - 저장된 제목과 일치
      setScenarioFields(prev => ({ ...prev, title: autoTitle }));
      // 🛡️ V520.25: 저장 후 ID 설정`;

if (content.includes(patch5Old)) {
  content = content.replace(patch5Old, patch5New);
  console.log('[V557] Patch 5: Added React state sync after save');
  patchCount++;
} else if (content.includes('V557: React 상태 동기화 - 저장된 제목과 일치')) {
  console.log('[V557] Patch 5: Already applied');
} else {
  console.log('[V557] Patch 5: Pattern not found');
}

// Write the patched file
fs.writeFileSync(filePath, content, 'utf8');
console.log(`[V557] Completed: ${patchCount} patches applied successfully`);
