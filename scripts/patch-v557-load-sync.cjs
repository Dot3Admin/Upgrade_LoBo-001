const fs = require('fs');

const filePath = 'client/src/pages/CallNAskUnified.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// V557: handleLoadFanfic에서 fanfic.title을 scenarioFields.title에 동기화
// fanfic.title이 권위 있는 값이므로, 로드 시 scenarioFields.title에 설정
const oldSetScenarioFields = `setScenarioFields({
        time: fanfic.scenarioFields.time,
        location: fanfic.scenarioFields.location,
        worldview: fanfic.scenarioFields.worldview,
        plot: fanfic.scenarioFields.plot,
        coreSituation: fanfic.scenarioFields.coreSituation,
        title: fanfic.scenarioFields.title,
      });`;

const newSetScenarioFields = `// V557: fanfic.title이 권위 있는 값 - scenarioFields.title에 동기화
      setScenarioFields({
        time: fanfic.scenarioFields.time,
        location: fanfic.scenarioFields.location,
        worldview: fanfic.scenarioFields.worldview,
        plot: fanfic.scenarioFields.plot,
        coreSituation: fanfic.scenarioFields.coreSituation,
        title: fanfic.title || fanfic.scenarioFields.title || "",
      });`;

if (content.includes(oldSetScenarioFields)) {
  content = content.replace(oldSetScenarioFields, newSetScenarioFields);
  console.log('✓ V557: handleLoadFanfic에서 fanfic.title → scenarioFields.title 동기화 추가됨');
} else {
  console.log('✗ V557: setScenarioFields 패턴을 찾을 수 없음');
}

fs.writeFileSync(filePath, content);
console.log('파일 저장 완료');
