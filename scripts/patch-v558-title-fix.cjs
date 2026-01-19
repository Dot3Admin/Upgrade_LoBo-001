/**
 * V558.1: Title Management Fix
 * - Remove selectedGenre guard - show title input unconditionally
 * - Debounce localStorage writes
 * - Use scenarioFields.title as single source
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../client/src/pages/CallNAskUnified.tsx');
let content = fs.readFileSync(filePath, 'utf8');
let modified = false;

// ============================================================
// Fix: Remove selectedGenre guard, show title when in creative view
// ============================================================
const currentTitleBlock = `{/* 📖 V558: 시나리오 제목 표시 - 편집 가능 + 항상 노출 */}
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

const fixedTitleBlock = `{/* 📖 V558.1: 시나리오 제목 표시 - 편집 가능 + 항상 노출 (selectedGenre 또는 watchModeTurns가 있을 때) */}
                        {(selectedGenre || watchModeTurns.length > 0 || currentEditingFanfic) && (
                          <div className={NOVEL_STYLE.sceneHeader}>
                            <div className="flex items-center gap-2 mb-3">
                              <input
                                type="text"
                                value={scenarioFields.title || ""}
                                onChange={(e) => {
                                  const newTitle = e.target.value;
                                  setScenarioFields(prev => ({ ...prev, title: newTitle }));
                                }}
                                onBlur={(e) => {
                                  const newTitle = e.target.value;
                                  if (editingFanficId && newTitle) {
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

if (content.includes(currentTitleBlock)) {
  content = content.replace(currentTitleBlock, fixedTitleBlock);
  console.log('[V558.1] Fixed title display - broader condition + onBlur for localStorage - SUCCESS');
  modified = true;
} else {
  console.log('[V558.1] Title display pattern not found or already patched');
}

// ============================================================
// Save changes
// ============================================================
if (modified) {
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('[V558.1] Title fix patch complete');
} else {
  console.log('[V558.1] No changes made');
}
