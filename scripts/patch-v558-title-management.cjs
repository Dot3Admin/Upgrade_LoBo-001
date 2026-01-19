/**
 * V558: Title Management System Overhaul
 * - Remove legacy "X vs Y" title generation
 * - Add editable title in editor header
 * - Implement SSOT for title data
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../client/src/pages/CallNAskUnified.tsx');
let content = fs.readFileSync(filePath, 'utf8');
let modified = false;

// ============================================================
// 1. LEGACY REMOVAL: Replace "X vs Y" in share title (Line 8365)
// ============================================================
const legacyShare = `const shareTitle =
          messageInput.trim() ||
          (characterInputChips.length > 0
            ? \`\${characterInputChips.join(" vs ")}\${genreLabel ? " " + genreLabel : ""}\`
            : "대화");`;

const fixedShare = `// V558: Use auto-generated title instead of legacy "X vs Y" pattern
        const existingTitlesForShare = getSavedFanfics().map(f => f.title);
        const shareTitle = scenarioFields.title || generateAutoTitle(existingTitlesForShare);`;

if (content.includes(legacyShare)) {
  content = content.replace(legacyShare, fixedShare);
  console.log('[V558] Patched share title generation - SUCCESS');
  modified = true;
} else {
  console.log('[V558] Share title pattern not found or already patched');
}

// ============================================================
// 2. LEGACY REMOVAL: Replace "X vs Y" in NEXT click topic (Line 14359)
// ============================================================
const legacyNext = 'const topic =\n                messageInput.trim() ||\n                `${characterInputChips.join(" vs ")} ${genreLabel}`;';

const fixedNext = `// V558: topic uses characters + genre for AI, but title is auto-generated separately
              const topic = messageInput.trim() || 
                (characterInputChips.length > 0 ? characterInputChips.join(", ") + " " + genreLabel : genreLabel);
              // V558: Auto-generate title immediately when starting scenario
              const existingTitlesForNext = getSavedFanfics().map(f => f.title);
              const autoTitleForNext = generateAutoTitle(existingTitlesForNext);
              setScenarioFields(prev => ({ ...prev, title: autoTitleForNext }));`;

if (content.includes(legacyNext)) {
  content = content.replace(legacyNext, fixedNext);
  console.log('[V558] Patched NEXT click topic - SUCCESS');
  modified = true;
} else {
  console.log('[V558] NEXT click pattern not found or already patched');
}

// ============================================================
// 3. EDITOR UI: Make title editable + always visible
// ============================================================
const legacyTitleDisplay = `{/* 📖 V520.28: 시나리오 제목 표시 - 제작 페이지 상단 */}
                        {/* V557: currentEditingFanfic.title 우선, scenarioFields.title 폴백 - "X vs Y" 패턴 필터링 */}
                        {(() => {
                          const rawTitle = currentEditingFanfic?.title || scenarioFields.title;
                          const isCharGenrePattern = /^.+ vs .+/.test(rawTitle || "");
                          return rawTitle && !isCharGenrePattern;
                        })() && (
                          <div className={NOVEL_STYLE.sceneHeader}>
                            <div className="text-base sm:text-lg font-medium text-slate-300 mb-3" data-testid="scenario-title-creator">
                              {currentEditingFanfic?.title || scenarioFields.title}
                            </div>
                            <div className={NOVEL_STYLE.divider}>
                              <div className={NOVEL_STYLE.dividerLine} />
                              <span className={NOVEL_STYLE.dividerStar}>✦</span>
                              <div className={NOVEL_STYLE.dividerLine} />
                            </div>
                          </div>
                        )}`;

const fixedTitleDisplay = `{/* 📖 V558: 시나리오 제목 표시 - 편집 가능 + 항상 노출 */}
                        {selectedGenre && (
                          <div className={NOVEL_STYLE.sceneHeader}>
                            <div className="flex items-center gap-2 mb-3">
                              <input
                                type="text"
                                value={(() => {
                                  const rawTitle = currentEditingFanfic?.title || scenarioFields.title;
                                  const isCharGenrePattern = /^.+ vs .+/.test(rawTitle || "");
                                  return isCharGenrePattern ? "" : (rawTitle || "");
                                })()}
                                onChange={(e) => {
                                  const newTitle = e.target.value;
                                  setScenarioFields(prev => ({ ...prev, title: newTitle }));
                                  if (editingFanficId) {
                                    const updated = getSavedFanfics().map(f => 
                                      f.id === editingFanficId ? { ...f, title: newTitle, scenarioFields: { ...f.scenarioFields, title: newTitle } } : f
                                    );
                                    localStorage.setItem('summon_saved_fanfics', JSON.stringify(updated));
                                    setSavedFanficsList(updated);
                                  }
                                }}
                                placeholder={t('callnask:title.untitled') || '무제'}
                                className="flex-1 bg-transparent text-base sm:text-lg font-medium text-slate-300 border-b border-slate-600 focus:border-cyan-400 focus:outline-none transition-colors px-1 py-0.5"
                                data-testid="scenario-title-input"
                              />
                              <Edit3 className="w-4 h-4 text-slate-500" />
                            </div>
                            <div className={NOVEL_STYLE.divider}>
                              <div className={NOVEL_STYLE.dividerLine} />
                              <span className={NOVEL_STYLE.dividerStar}>✦</span>
                              <div className={NOVEL_STYLE.dividerLine} />
                            </div>
                          </div>
                        )}`;

if (content.includes(legacyTitleDisplay)) {
  content = content.replace(legacyTitleDisplay, fixedTitleDisplay);
  console.log('[V558] Patched editor title display - SUCCESS');
  modified = true;
} else {
  console.log('[V558] Editor title display pattern not found or already patched');
}

// ============================================================
// Save changes
// ============================================================
if (modified) {
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('[V558] Title management patch complete');
} else {
  console.log('[V558] No changes made - patterns may have already been patched');
}
