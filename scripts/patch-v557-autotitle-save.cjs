const fs = require('fs');

const filePath = 'client/src/pages/CallNAskUnified.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// Step 4: doSaveAndGetId 함수에서 autoTitle 정의 수정 (7549번 줄 근처)
const oldAutoTitle1 = `// 제목 자동 생성: scenarioFields.title 또는 첫 번째 턴 내용
      const autoTitle =
        scenarioFields.title ||
        turnsToSave[0]?.content.slice(0, 50) ||
        "제목 없음";`;

const newAutoTitle1 = `// V557: 제목 자동 생성 - scenarioFields.title 우선, 없으면 generateAutoTitle 사용
      const existingTitles = getSavedFanfics().map(f => f.title);
      const autoTitle = scenarioFields.title || generateAutoTitle(existingTitles);`;

if (content.includes(oldAutoTitle1)) {
  content = content.replace(oldAutoTitle1, newAutoTitle1);
  console.log('✓ Step 4a: doSaveAndGetId 함수의 autoTitle 수정됨');
} else {
  console.log('✗ Step 4a: doSaveAndGetId 함수의 autoTitle 패턴을 찾을 수 없음');
}

// Step 4b: 또 다른 autoTitle 정의 수정 (5380번 줄 근처)
const oldAutoTitle2 = `const autoTitle =
      scenarioFields.title ||
      turnsToSave[0]?.content?.slice(0, 50) ||
      "저장된 스토리";`;

const newAutoTitle2 = `// V557: 제목 자동 생성
    const existingTitles = getSavedFanfics().map(f => f.title);
    const autoTitle = scenarioFields.title || generateAutoTitle(existingTitles);`;

if (content.includes(oldAutoTitle2)) {
  content = content.replace(oldAutoTitle2, newAutoTitle2);
  console.log('✓ Step 4b: 두 번째 autoTitle 수정됨');
} else {
  console.log('⚠ Step 4b: 두 번째 autoTitle 패턴을 찾을 수 없음 (이미 수정되었거나 다른 위치)');
}

fs.writeFileSync(filePath, content);
console.log('파일 저장 완료');
