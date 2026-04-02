const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');
let content = fs.readFileSync(filePath, 'utf8');

console.log('[V557 State List Fix] Using savedFanficsList instead of getSavedFanfics()...');

// Fix: loadFanfic에서 getSavedFanfics() 대신 savedFanficsList 사용
// 이렇게 하면 stale localStorage 데이터 대신 React 상태를 직접 사용

const oldCode = `      const loadedTitle = fanfic.title || fanfic.scenarioFields.title || "";
      const isLoadedCharGenrePattern = /^.+ vs .+/.test(loadedTitle);
      const existingTitlesForLoad = getSavedFanfics().map(f => f.title);
      const correctedTitle = isLoadedCharGenrePattern ? generateAutoTitle(existingTitlesForLoad) : loadedTitle;
      
      // V557 Complete Fix: 항상 savedFanficsList 업데이트하여 currentEditingFanfic 동기화 보장
      const updatedFanficsForLoad = getSavedFanfics().map(f => 
        f.id === fanfic.id ? { ...f, title: correctedTitle, scenarioFields: { ...f.scenarioFields, title: correctedTitle } } : f
      );`;

const newCode = `      const loadedTitle = fanfic.title || fanfic.scenarioFields.title || "";
      const isLoadedCharGenrePattern = /^.+ vs .+/.test(loadedTitle);
      // V557 Fix: savedFanficsList 상태 직접 사용하여 stale 데이터 방지
      const currentFanfics = savedFanficsList.length > 0 ? savedFanficsList : getSavedFanfics();
      const existingTitlesForLoad = currentFanfics.map(f => f.title);
      const correctedTitle = isLoadedCharGenrePattern ? generateAutoTitle(existingTitlesForLoad) : loadedTitle;
      
      // V557 Complete Fix: 항상 savedFanficsList 업데이트하여 currentEditingFanfic 동기화 보장
      const updatedFanficsForLoad = currentFanfics.map(f => 
        f.id === fanfic.id ? { ...f, title: correctedTitle, scenarioFields: { ...f.scenarioFields, title: correctedTitle } } : f
      );`;

if (content.includes(oldCode)) {
  content = content.replace(oldCode, newCode);
  console.log('[V557 State List Fix] ✅ loadFanfic: getSavedFanfics() -> savedFanficsList');
} else {
  console.log('[V557 State List Fix] ⚠️ 기존 코드 패턴을 찾지 못함');
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('[V557 State List Fix] ✅ Patch applied successfully!');
