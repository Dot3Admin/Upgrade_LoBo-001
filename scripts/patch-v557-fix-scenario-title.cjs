#!/usr/bin/env node
/**
 * V557 Additional Fix - Sync scenarioFields.title in newFanfic (line 7625)
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');

console.log('[V557] Reading CallNAskUnified.tsx...');
let content = fs.readFileSync(filePath, 'utf8');

let patchCount = 0;

// ============================================================================
// PATCH: Fix line 7625 - scenarioFields.title should use autoTitle
// ============================================================================
const patchOld = `scenarioFields: {
          title: scenarioFields.title || "",`;

const patchNew = `scenarioFields: {
          title: autoTitle, // V557: autoTitle과 동기화`;

if (content.includes(patchOld)) {
  content = content.replace(patchOld, patchNew);
  console.log('[V557] Patch: Fixed scenarioFields.title in newFanfic object');
  patchCount++;
} else if (content.includes('title: autoTitle, // V557: autoTitle과 동기화')) {
  console.log('[V557] Patch: Already applied');
} else {
  console.log('[V557] Patch: Pattern not found');
}

fs.writeFileSync(filePath, content, 'utf8');
console.log(`[V557] Completed: ${patchCount} patches applied`);
