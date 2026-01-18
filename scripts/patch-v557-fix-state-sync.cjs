#!/usr/bin/env node
/**
 * V557 State Sync Patch - Add React state sync after save
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');

console.log('[V557] Reading CallNAskUnified.tsx...');
let content = fs.readFileSync(filePath, 'utf8');

let patchCount = 0;

// ============================================================================
// PATCH: Add React state sync after successful save
// ============================================================================
const patchOld = `const success = saveFanfic(newFanfic);
      if (success) {
        setEditingFanficId(newFanfic.id);`;

const patchNew = `const success = saveFanfic(newFanfic);
      if (success) {
        // V557: React 상태 동기화 - 저장된 제목과 일치
        setScenarioFields(prev => ({ ...prev, title: autoTitle }));
        setEditingFanficId(newFanfic.id);`;

if (content.includes(patchOld)) {
  content = content.replace(patchOld, patchNew);
  console.log('[V557] Patch: Added React state sync after save');
  patchCount++;
} else if (content.includes('V557: React 상태 동기화 - 저장된 제목과 일치')) {
  console.log('[V557] Patch: Already applied');
} else {
  console.log('[V557] Patch: Pattern not found');
}

fs.writeFileSync(filePath, content, 'utf8');
console.log(`[V557] Completed: ${patchCount} patches applied`);
