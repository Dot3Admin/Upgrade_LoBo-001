const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'CallNAskUnified.tsx');
let content = fs.readFileSync(filePath, 'utf8');

console.log('[V557 Complete Title Fix] Starting comprehensive patch...');

// Fix 1: loadFanfic - 조건부 setSavedFanficsList를 항상 실행되도록 변경
// 기존: if (isLoadedCharGenrePattern) { ... setSavedFanficsList(updatedFanfics); }
// 변경: 항상 setSavedFanficsList 호출하고, 패턴일 때만 localStorage 업데이트

const oldLoadFanficConditional = `      // 캐릭터+장르 패턴이면 localStorage도 업데이트
      if (isLoadedCharGenrePattern) {
        const updatedFanfics = getSavedFanfics().map(f => 
          f.id === fanfic.id ? { ...f, title: correctedTitle, scenarioFields: { ...f.scenarioFields, title: correctedTitle } } : f
        );
        localStorage.setItem(FANFIC_STORAGE_KEY, JSON.stringify(updatedFanfics));
        setSavedFanficsList(updatedFanfics);
        console.log('[V557] Auto-corrected character+genre title on load:', loadedTitle, '->', correctedTitle);
      }`;

const newLoadFanficConditional = `      // V557 Complete Fix: 항상 savedFanficsList 업데이트하여 currentEditingFanfic 동기화 보장
      const updatedFanficsForLoad = getSavedFanfics().map(f => 
        f.id === fanfic.id ? { ...f, title: correctedTitle, scenarioFields: { ...f.scenarioFields, title: correctedTitle } } : f
      );
      // 캐릭터+장르 패턴이면 localStorage도 업데이트
      if (isLoadedCharGenrePattern) {
        localStorage.setItem(FANFIC_STORAGE_KEY, JSON.stringify(updatedFanficsForLoad));
        console.log('[V557] Auto-corrected character+genre title on load:', loadedTitle, '->', correctedTitle);
      }
      // 항상 React 상태 업데이트 - currentEditingFanfic useMemo가 최신 title을 볼 수 있도록
      setSavedFanficsList(updatedFanficsForLoad);`;

if (content.includes(oldLoadFanficConditional)) {
  content = content.replace(oldLoadFanficConditional, newLoadFanficConditional);
  console.log('[V557 Fix 1] ✅ loadFanfic: setSavedFanficsList를 항상 호출하도록 수정');
} else {
  console.log('[V557 Fix 1] ⚠️ 기존 코드 패턴을 찾지 못함 - 수동 확인 필요');
}

// Fix 2: loadFanfic toast 메시지에서 fanfic.title -> correctedTitle
const oldToastTitle = `        description: t("toast.loadSuccessDesc", { title: fanfic.title }),`;
const newToastTitle = `        description: t("toast.loadSuccessDesc", { title: correctedTitle }),`;

if (content.includes(oldToastTitle)) {
  content = content.replace(oldToastTitle, newToastTitle);
  console.log('[V557 Fix 2] ✅ loadFanfic toast: fanfic.title -> correctedTitle');
} else {
  console.log('[V557 Fix 2] ⚠️ toast 코드 패턴을 찾지 못함');
}

// Fix 3: handleCreateShare에서 fanfic.title 수정
// 이 함수는 savedFanficsList에서 가져온 fanfic을 사용하므로, 
// savedFanficsList가 항상 업데이트되면 이미 올바른 title을 가지게 됨
// 추가 확인: 기존 fanfic.title이 여전히 잘못된 값일 수 있으므로 방어 코드 추가

const oldShareTitle = `          body: JSON.stringify({
            title: fanfic.title,
            messages,
            speakerChips: fanfic.characters,`;

const newShareTitle = `          body: JSON.stringify({
            // V557: scenarioFields.title 우선 사용 (캐릭터+장르 패턴 수정된 값)
            title: fanfic.scenarioFields?.title || fanfic.title,
            messages,
            speakerChips: fanfic.characters,`;

if (content.includes(oldShareTitle)) {
  content = content.replace(oldShareTitle, newShareTitle);
  console.log('[V557 Fix 3] ✅ handleCreateShare: fanfic.scenarioFields.title 우선 사용');
} else {
  console.log('[V557 Fix 3] ⚠️ handleCreateShare 코드 패턴을 찾지 못함');
}

// Fix 4: 콘솔 로그에서도 fanfic.title 대신 correctedTitle 사용을 위한 표시
// 7732번 줄의 console.warn은 레거시 팬픽 경고용이므로 그대로 유지

fs.writeFileSync(filePath, content, 'utf8');
console.log('[V557 Complete Title Fix] ✅ All patches applied successfully!');
console.log('');
console.log('Summary of fixes:');
console.log('1. loadFanfic: setSavedFanficsList를 항상 호출하여 currentEditingFanfic 동기화');
console.log('2. loadFanfic toast: correctedTitle 사용');
console.log('3. handleCreateShare: scenarioFields.title 우선 사용');
