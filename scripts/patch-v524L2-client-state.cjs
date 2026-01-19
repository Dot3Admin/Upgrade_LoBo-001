/**
 * V524-L.2 Part 3: Client-side NarrativeState handling
 * 
 * 1. Pass narrativeState to server in scenarioContext
 * 2. Update narrativeState after scene generation
 */

const fs = require('fs');
const path = require('path');

const clientPath = path.join(__dirname, '../client/src/pages/CallNAskUnified.tsx');
let content = fs.readFileSync(clientPath, 'utf8');
let modified = false;

// ============================================================
// Part 1: Add narrativeState to scenarioContext being sent to server
// ============================================================

const contextOld = `storySoFar,
        recentContext,
      };`;

const contextNew = `storySoFar,
        recentContext,
        // 🎬 V524-L.2: Narrative State 전달 - 이벤트/장소/관계 제약 조건
        narrativeState: scenarioFields.narrativeState,
      };`;

if (content.includes(contextOld) && !content.includes('narrativeState: scenarioFields.narrativeState')) {
  content = content.replace(contextOld, contextNew);
  console.log('[V524-L.2] Part 1: Added narrativeState to server context - SUCCESS');
  modified = true;
} else if (content.includes('narrativeState: scenarioFields.narrativeState')) {
  console.log('[V524-L.2] Part 1: narrativeState already in context');
} else {
  console.log('[V524-L.2] Part 1: Context pattern not found');
}

// ============================================================
// Part 2: Add narrativeState update after scene generation
// Find the scene history update and add state extraction
// ============================================================

// Look for setSceneHistory update after AI response
const sceneHistoryPattern = /const updatedHistory = \[\.\.\. sceneHistory, newSceneEntry\];/;

// Alternative: Find where scene is added and add state update logic
const stateUpdateMarker = `// 🎬 V524-L.2: Update Narrative State after scene generation`;

if (!content.includes(stateUpdateMarker)) {
  // Find a good place to add the state update function
  // Add it as a helper function near the top of the component or inline
  
  const narrativeStateUpdater = `
  // 🎬 V524-L.2: Narrative State Updater - 씬 생성 후 상태 추출 및 업데이트
  const updateNarrativeStateFromScene = useCallback((sceneContent: string, sceneNumber: number) => {
    setScenarioFields(prev => {
      const currentState = prev.narrativeState || {
        eventRegistry: {},
        sceneAnchor: { location: "", time: "", isLocked: false },
        characterStates: {},
        lastUpdatedScene: 0
      };
      
      // 🏠 씬 1에서 장소/시간 고정
      if (sceneNumber === 1) {
        const locationMatch = prev.location || "";
        const timeMatch = prev.time || "";
        currentState.sceneAnchor = {
          location: locationMatch,
          time: timeMatch,
          isLocked: true // 첫 씬 후 장소 고정
        };
      }
      
      // 📋 간단한 이벤트 감지 (휴리스틱)
      const contentLower = sceneContent.toLowerCase();
      
      // 새 인물 등장 감지
      const characterAppearancePatterns = [
        /([가-힣]+)(이|가) 들어왔다|([가-힣]+)(이|가) 나타났다|낯선 (여자|남자|사람)/gi,
        /([A-Za-z]+) entered|([A-Za-z]+) appeared|a stranger/gi
      ];
      
      for (const pattern of characterAppearancePatterns) {
        const matches = sceneContent.match(pattern);
        if (matches) {
          matches.forEach(match => {
            // 간단한 이벤트 키 생성
            const eventKey = \`character_appearance_scene\${sceneNumber}\`;
            currentState.eventRegistry[eventKey] = "COMPLETED";
          });
        }
      }
      
      // 💕 관계 상태 감지 (고백/수락 등)
      if (/사귈래|좋아해|연인|커플|dating|love you|together/i.test(sceneContent)) {
        // 등장 인물들의 관계를 "연인"으로 업데이트
        // 간단한 방법: selectedAgentIds의 첫 두 캐릭터 사용
        currentState.characterStates["주인공_커플"] = "연인 관계 확정";
      }
      
      currentState.lastUpdatedScene = sceneNumber;
      
      console.log(\`[🎬 V524-L.2] NarrativeState updated for Scene \${sceneNumber}:\`, {
        eventCount: Object.keys(currentState.eventRegistry).length,
        anchor: currentState.sceneAnchor.location,
        charStates: Object.keys(currentState.characterStates).length
      });
      
      return {
        ...prev,
        narrativeState: currentState
      };
    });
  }, []);
`;

  // Find useCallback imports or a good place to add this function
  // Add after the scenarioFields state declaration
  const insertPoint = `const [isScenarioFieldsLoading, setIsScenarioFieldsLoading] = useState(false);`;
  
  if (content.includes(insertPoint)) {
    content = content.replace(
      insertPoint,
      insertPoint + '\n' + narrativeStateUpdater
    );
    console.log('[V524-L.2] Part 2: Added updateNarrativeStateFromScene function - SUCCESS');
    modified = true;
  } else {
    console.log('[V524-L.2] Part 2: Insert point not found');
  }
} else {
  console.log('[V524-L.2] Part 2: Narrative state updater already exists');
}

// ============================================================
// Part 3: Call updateNarrativeStateFromScene after scene completion
// Find where new scene is added to history and call the updater
// ============================================================

const sceneCompletionPattern = `const updatedHistory = [...sceneHistory, newSceneEntry];`;
const sceneCompletionReplacement = `const updatedHistory = [...sceneHistory, newSceneEntry];
      
      // 🎬 V524-L.2: 씬 생성 완료 후 Narrative State 업데이트
      if (newSceneEntry && typeof updateNarrativeStateFromScene === 'function') {
        const sceneContent = displayedMessages
          .slice(newSceneEntry.messageStartIndex, newSceneEntry.messageEndIndex + 1)
          .map(m => m.content)
          .join(' ');
        updateNarrativeStateFromScene(sceneContent, currentSceneNumber);
      }`;

if (content.includes(sceneCompletionPattern) && !content.includes('updateNarrativeStateFromScene(sceneContent, currentSceneNumber)')) {
  content = content.replace(sceneCompletionPattern, sceneCompletionReplacement);
  console.log('[V524-L.2] Part 3: Added updateNarrativeStateFromScene call - SUCCESS');
  modified = true;
} else if (content.includes('updateNarrativeStateFromScene(sceneContent, currentSceneNumber)')) {
  console.log('[V524-L.2] Part 3: State update call already exists');
} else {
  console.log('[V524-L.2] Part 3: Scene completion pattern not found');
}

if (modified) {
  fs.writeFileSync(clientPath, content, 'utf8');
  console.log('[V524-L.2] Client state patches applied');
} else {
  console.log('[V524-L.2] No changes made');
}
