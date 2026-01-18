const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');

let content = fs.readFileSync(filePath, 'utf8');

// Fix 1: Content page title display - filter out "X vs Y" pattern
const oldTitleDisplay = `{/* V557: currentEditingFanfic.title 우선, scenarioFields.title 폴백 */}
                        {(currentEditingFanfic?.title || scenarioFields.title) && (
                          <div className={NOVEL_STYLE.sceneHeader}>
                            <div className="text-base sm:text-lg font-medium text-slate-300 mb-3" data-testid="scenario-title-creator">
                              {currentEditingFanfic?.title || scenarioFields.title}
                            </div>`;

const newTitleDisplay = `{/* V557: currentEditingFanfic.title 우선, scenarioFields.title 폴백 - "X vs Y" 패턴 필터링 */}
                        {(() => {
                          const rawTitle = currentEditingFanfic?.title || scenarioFields.title;
                          const isCharGenrePattern = /^.+ vs .+/.test(rawTitle || "");
                          return rawTitle && !isCharGenrePattern;
                        })() && (
                          <div className={NOVEL_STYLE.sceneHeader}>
                            <div className="text-base sm:text-lg font-medium text-slate-300 mb-3" data-testid="scenario-title-creator">
                              {currentEditingFanfic?.title || scenarioFields.title}
                            </div>`;

if (content.includes(oldTitleDisplay)) {
  content = content.replace(oldTitleDisplay, newTitleDisplay);
  console.log('[V557] Patched content page title display - filter X vs Y pattern');
} else {
  console.log('[V557] Content title display pattern not found, trying alternate approach...');
  
  // Alternate: find the specific line and replace
  const altOld = `{(currentEditingFanfic?.title || scenarioFields.title) && (`;
  const altNew = `{(() => {
                          const rawTitle = currentEditingFanfic?.title || scenarioFields.title;
                          const isCharGenrePattern = /^.+ vs .+/.test(rawTitle || "");
                          return rawTitle && !isCharGenrePattern;
                        })() && (`;
  
  if (content.includes(altOld)) {
    content = content.replace(altOld, altNew);
    console.log('[V557] Applied alternate patch for content title display');
  } else {
    console.log('[V557] WARNING: Could not find content title display to patch');
  }
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('[V557] Content title fix patch complete');
