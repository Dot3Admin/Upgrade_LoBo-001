#!/usr/bin/env node
/**
 * V557 Load AutoTitle Patch - Fix title on load from storage
 * 
 * When loading a fanfic with character+genre pattern title (e.g., "미미 vs 달돌이 오피스"),
 * generate a new autoTitle instead of keeping the legacy title.
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');

console.log('[V557] Reading CallNAskUnified.tsx...');
let content = fs.readFileSync(filePath, 'utf8');

let patchCount = 0;

// ============================================================================
// PATCH: In loadFanfic, detect character+genre pattern and regenerate title
// ============================================================================
const patchOld = `// V557: fanfic.title이 권위 있는 값 - scenarioFields.title에 동기화
      setScenarioFields({
        time: fanfic.scenarioFields.time,
        location: fanfic.scenarioFields.location,
        worldview: fanfic.scenarioFields.worldview,
        plot: fanfic.scenarioFields.plot,
        coreSituation: fanfic.scenarioFields.coreSituation,
        title: fanfic.title || fanfic.scenarioFields.title || "",
      });`;

const patchNew = `// V557: fanfic.title이 권위 있는 값 - 캐릭터+장르 패턴이면 autoTitle 재생성
      const loadedTitle = fanfic.title || fanfic.scenarioFields.title || "";
      const isLoadedCharGenrePattern = /^.+ vs .+/.test(loadedTitle);
      const existingTitlesForLoad = getSavedFanfics().map(f => f.title);
      const correctedTitle = isLoadedCharGenrePattern ? generateAutoTitle(existingTitlesForLoad) : loadedTitle;
      
      // 캐릭터+장르 패턴이면 localStorage도 업데이트
      if (isLoadedCharGenrePattern) {
        const updatedFanfics = getSavedFanfics().map(f => 
          f.id === fanfic.id ? { ...f, title: correctedTitle, scenarioFields: { ...f.scenarioFields, title: correctedTitle } } : f
        );
        localStorage.setItem(FANFIC_STORAGE_KEY, JSON.stringify(updatedFanfics));
        setSavedFanficsList(updatedFanfics);
        console.log('[V557] Auto-corrected character+genre title on load:', loadedTitle, '->', correctedTitle);
      }
      
      setScenarioFields({
        time: fanfic.scenarioFields.time,
        location: fanfic.scenarioFields.location,
        worldview: fanfic.scenarioFields.worldview,
        plot: fanfic.scenarioFields.plot,
        coreSituation: fanfic.scenarioFields.coreSituation,
        title: correctedTitle,
      });`;

if (content.includes(patchOld)) {
  content = content.replace(patchOld, patchNew);
  console.log('[V557] Patch: Fixed loadFanfic to regenerate title for character+genre patterns');
  patchCount++;
} else if (content.includes('isLoadedCharGenrePattern')) {
  console.log('[V557] Patch: Already applied');
} else {
  console.log('[V557] Patch: Pattern not found');
}

fs.writeFileSync(filePath, content, 'utf8');
console.log(`[V557] Completed: ${patchCount} patches applied`);
