#!/usr/bin/env node
/**
 * V557 Content Page Title Patch - Use currentEditingFanfic.title instead of scenarioFields.title
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');

console.log('[V557] Reading CallNAskUnified.tsx...');
let content = fs.readFileSync(filePath, 'utf8');

let patchCount = 0;

// ============================================================================
// PATCH: Content page title - use currentEditingFanfic?.title with fallback
// ============================================================================
const patchOld = `{/* 📖 V520.28: 시나리오 제목 표시 - 제작 페이지 상단 */}
                        {scenarioFields.title && (
                          <div className={NOVEL_STYLE.sceneHeader}>
                            <div className="text-base sm:text-lg font-medium text-slate-300 mb-3" data-testid="scenario-title-creator">
                              {scenarioFields.title}
                            </div>`;

const patchNew = `{/* 📖 V520.28: 시나리오 제목 표시 - 제작 페이지 상단 */}
                        {/* V557: currentEditingFanfic.title 우선, scenarioFields.title 폴백 */}
                        {(currentEditingFanfic?.title || scenarioFields.title) && (
                          <div className={NOVEL_STYLE.sceneHeader}>
                            <div className="text-base sm:text-lg font-medium text-slate-300 mb-3" data-testid="scenario-title-creator">
                              {currentEditingFanfic?.title || scenarioFields.title}
                            </div>`;

if (content.includes(patchOld)) {
  content = content.replace(patchOld, patchNew);
  console.log('[V557] Patch: Fixed content page to use currentEditingFanfic.title');
  patchCount++;
} else if (content.includes('V557: currentEditingFanfic.title 우선')) {
  console.log('[V557] Patch: Already applied');
} else {
  console.log('[V557] Patch: Pattern not found');
}

fs.writeFileSync(filePath, content, 'utf8');
console.log(`[V557] Completed: ${patchCount} patches applied`);
