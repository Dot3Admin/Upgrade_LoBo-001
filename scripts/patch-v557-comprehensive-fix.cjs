const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');
let content = fs.readFileSync(filePath, 'utf8');

console.log('[V557 Comprehensive Fix] Starting comprehensive title sync fix...\n');

let fixCount = 0;

// Fix 1: handleLoadFanfic dependency array - add savedFanficsList
console.log('[Fix 1] handleLoadFanfic dependency array...');
const oldDeps1 = `      }, 100);
    },
    [toast],
  );

  // 🎬 V160.0: 팬픽 삭제 핸들러`;

const newDeps1 = `      }, 100);
    },
    [toast, savedFanficsList],
  );

  // 🎬 V160.0: 팬픽 삭제 핸들러`;

if (content.includes(oldDeps1)) {
  content = content.replace(oldDeps1, newDeps1);
  console.log('  ✅ Added savedFanficsList to handleLoadFanfic deps');
  fixCount++;
} else if (content.includes('[toast, savedFanficsList],')) {
  console.log('  ⏭️ Already fixed');
} else {
  console.log('  ⚠️ Pattern not found');
}

// Fix 2: Create hydratedFanfic at the start of loadFanfic and use it everywhere
console.log('\n[Fix 2] Create hydratedFanfic object...');
const oldLoadTitle = `      // V557: fanfic.title이 권위 있는 값 - 캐릭터+장르 패턴이면 autoTitle 재생성
      const loadedTitle = fanfic.title || fanfic.scenarioFields.title || "";
      const isLoadedCharGenrePattern = /^.+ vs .+/.test(loadedTitle);
      // V557 Fix: savedFanficsList 상태 직접 사용하여 stale 데이터 방지
      const currentFanfics = savedFanficsList.length > 0 ? savedFanficsList : getSavedFanfics();
      const existingTitlesForLoad = currentFanfics.map(f => f.title);
      const correctedTitle = isLoadedCharGenrePattern ? generateAutoTitle(existingTitlesForLoad) : loadedTitle;
      
      // V557 Complete Fix: 항상 savedFanficsList 업데이트하여 currentEditingFanfic 동기화 보장
      const updatedFanficsForLoad = currentFanfics.map(f => 
        f.id === fanfic.id ? { ...f, title: correctedTitle, scenarioFields: { ...f.scenarioFields, title: correctedTitle } } : f
      );
      // 캐릭터+장르 패턴이면 localStorage도 업데이트
      if (isLoadedCharGenrePattern) {
        localStorage.setItem(FANFIC_STORAGE_KEY, JSON.stringify(updatedFanficsForLoad));
        console.log('[V557] Auto-corrected character+genre title on load:', loadedTitle, '->', correctedTitle);
      }
      // 항상 React 상태 업데이트 - currentEditingFanfic useMemo가 최신 title을 볼 수 있도록
      setSavedFanficsList(updatedFanficsForLoad);
      
      setScenarioFields({
        time: fanfic.scenarioFields.time,
        location: fanfic.scenarioFields.location,
        worldview: fanfic.scenarioFields.worldview,
        plot: fanfic.scenarioFields.plot,
        coreSituation: fanfic.scenarioFields.coreSituation,
        title: correctedTitle,
      });`;

const newLoadTitle = `      // V557 Comprehensive Fix: hydratedFanfic 생성 및 모든 참조에서 사용
      const loadedTitle = fanfic.title || fanfic.scenarioFields?.title || "";
      const isLoadedCharGenrePattern = /^.+ vs .+/.test(loadedTitle);
      const currentFanfics = savedFanficsList.length > 0 ? savedFanficsList : getSavedFanfics();
      const existingTitlesForLoad = currentFanfics.map(f => f.title);
      const correctedTitle = isLoadedCharGenrePattern ? generateAutoTitle(existingTitlesForLoad) : loadedTitle;
      
      // V557: hydratedFanfic - 수정된 제목이 적용된 팬픽 객체 (이후 모든 참조에서 사용)
      const hydratedFanfic = {
        ...fanfic,
        title: correctedTitle,
        scenarioFields: { ...fanfic.scenarioFields, title: correctedTitle }
      };
      
      // V557: 항상 savedFanficsList와 localStorage 업데이트
      const updatedFanficsForLoad = currentFanfics.map(f => 
        f.id === hydratedFanfic.id ? hydratedFanfic : f
      );
      localStorage.setItem(FANFIC_STORAGE_KEY, JSON.stringify(updatedFanficsForLoad));
      setSavedFanficsList(updatedFanficsForLoad);
      if (isLoadedCharGenrePattern) {
        console.log('[V557] Auto-corrected character+genre title on load:', loadedTitle, '->', correctedTitle);
      }
      
      setScenarioFields({
        time: hydratedFanfic.scenarioFields.time,
        location: hydratedFanfic.scenarioFields.location,
        worldview: hydratedFanfic.scenarioFields.worldview,
        plot: hydratedFanfic.scenarioFields.plot,
        coreSituation: hydratedFanfic.scenarioFields.coreSituation,
        title: correctedTitle,
      });`;

if (content.includes(oldLoadTitle)) {
  content = content.replace(oldLoadTitle, newLoadTitle);
  console.log('  ✅ Created hydratedFanfic object');
  fixCount++;
} else {
  console.log('  ⚠️ Pattern not found - checking alternative...');
}

// Fix 3: Replace all remaining fanfic references with hydratedFanfic in loadFanfic
console.log('\n[Fix 3] Replace fanfic references with hydratedFanfic...');

// Find and replace fanfic.speakerColors
const patterns = [
  { old: 'fanfic.speakerColors', new: 'hydratedFanfic.speakerColors', desc: 'speakerColors' },
  { old: 'fanfic.turns', new: 'hydratedFanfic.turns', desc: 'turns' },
  { old: 'fanfic.characters', new: 'hydratedFanfic.characters', desc: 'characters' },
  { old: 'fanfic.genre', new: 'hydratedFanfic.genre', desc: 'genre' },
  { old: 'fanfic.fanficOptions', new: 'hydratedFanfic.fanficOptions', desc: 'fanficOptions' },
  { old: 'fanfic.targetTokens', new: 'hydratedFanfic.targetTokens', desc: 'targetTokens' },
  { old: 'fanfic.targetTurns', new: 'hydratedFanfic.targetTurns', desc: 'targetTurns' },
  { old: 'fanfic.storyLanguage', new: 'hydratedFanfic.storyLanguage', desc: 'storyLanguage' },
];

// We need to be careful - only replace within handleLoadFanfic function
// Find the function boundaries
const handleLoadFanficStart = content.indexOf('const handleLoadFanfic = useCallback(');
const handleLoadFanficEnd = content.indexOf('[toast, savedFanficsList],', handleLoadFanficStart);

if (handleLoadFanficStart > 0 && handleLoadFanficEnd > handleLoadFanficStart) {
  let funcContent = content.substring(handleLoadFanficStart, handleLoadFanficEnd + 30);
  
  // Find where hydratedFanfic is defined
  const hydratedStart = funcContent.indexOf('const hydratedFanfic = {');
  
  if (hydratedStart > 0) {
    // Only replace after hydratedFanfic is defined
    const beforeHydrated = funcContent.substring(0, hydratedStart);
    let afterHydrated = funcContent.substring(hydratedStart);
    
    for (const p of patterns) {
      const regex = new RegExp(p.old.replace(/\./g, '\\.'), 'g');
      const beforeCount = (afterHydrated.match(regex) || []).length;
      afterHydrated = afterHydrated.replace(regex, p.new);
      const afterCount = (afterHydrated.match(new RegExp(p.new.replace(/\./g, '\\.'), 'g')) || []).length;
      if (beforeCount > 0) {
        console.log(`  ✅ ${p.desc}: ${beforeCount} replacements`);
        fixCount++;
      }
    }
    
    // Also replace fanfic.id with hydratedFanfic.id after hydratedFanfic definition
    afterHydrated = afterHydrated.replace(/fanfic\.id/g, 'hydratedFanfic.id');
    console.log('  ✅ Replaced fanfic.id references');
    
    funcContent = beforeHydrated + afterHydrated;
    content = content.substring(0, handleLoadFanficStart) + funcContent + content.substring(handleLoadFanficEnd + 30);
  } else {
    console.log('  ⚠️ hydratedFanfic definition not found in function');
  }
} else {
  console.log('  ⚠️ handleLoadFanfic function boundaries not found');
}

// Fix 4: Update setEditingFanficId to use hydratedFanfic.id
console.log('\n[Fix 4] Verify setEditingFanficId uses hydratedFanfic.id...');
if (content.includes('setEditingFanficId(hydratedFanfic.id)')) {
  console.log('  ✅ Already using hydratedFanfic.id');
} else {
  console.log('  ⏭️ Will be handled by Fix 3');
}

// Fix 5: Update toast to use correctedTitle (already done but verify)
console.log('\n[Fix 5] Verify toast uses correctedTitle...');
if (content.includes('description: t("toast.loadSuccessDesc", { title: correctedTitle })')) {
  console.log('  ✅ Toast already uses correctedTitle');
} else {
  console.log('  ⚠️ Toast may need update');
}

fs.writeFileSync(filePath, content, 'utf8');
console.log(`\n[V557 Comprehensive Fix] ✅ Applied ${fixCount} fixes successfully!`);
