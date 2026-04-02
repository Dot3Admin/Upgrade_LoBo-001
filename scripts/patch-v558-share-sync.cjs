/**
 * V558.3: Share Title Sync Fix
 * - When auto-generating title for share, persist it back to scenarioFields and localStorage
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../client/src/pages/CallNAskUnified.tsx');
let content = fs.readFileSync(filePath, 'utf8');
let modified = false;

// ============================================================
// Fix: Share title sync - persist auto-generated title
// ============================================================
const currentShare = `// V558: Use auto-generated title instead of legacy "X vs Y" pattern
        const existingTitlesForShare = getSavedFanfics().map(f => f.title);
        const shareTitle = scenarioFields.title || generateAutoTitle(existingTitlesForShare);`;

const fixedShare = `// V558.3: Use auto-generated title and persist back to state/localStorage
        const existingTitlesForShare = getSavedFanfics().map(f => f.title);
        let shareTitle = scenarioFields.title;
        if (!shareTitle || /^.+ vs .+/.test(shareTitle)) {
          shareTitle = generateAutoTitle(existingTitlesForShare);
          setScenarioFields(prev => ({ ...prev, title: shareTitle }));
          if (editingFanficId) {
            const updated = getSavedFanfics().map(f => 
              f.id === editingFanficId ? { ...f, title: shareTitle, scenarioFields: { ...f.scenarioFields, title: shareTitle }, updatedAt: Date.now() } : f
            );
            localStorage.setItem('summon_saved_fanfics', JSON.stringify(updated));
            setSavedFanficsList(updated);
          }
        }`;

if (content.includes(currentShare)) {
  content = content.replace(currentShare, fixedShare);
  console.log('[V558.3] Fixed share title sync - SUCCESS');
  modified = true;
} else {
  console.log('[V558.3] Share title pattern not found or already patched');
}

// ============================================================
// Save changes
// ============================================================
if (modified) {
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('[V558.3] Share sync patch complete');
} else {
  console.log('[V558.3] No changes made');
}
