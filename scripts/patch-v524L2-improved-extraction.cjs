/**
 * V524-L.2 Improved: Better state extraction with actual character names
 * 
 * Fixes:
 * 1. Extract actual character names for eventRegistry keys
 * 2. Derive sceneAnchor from AI output, not just form values
 * 3. Track relationship changes with real character names
 */

const fs = require('fs');
const path = require('path');

const clientPath = path.join(__dirname, '../client/src/pages/CallNAskUnified.tsx');
let content = fs.readFileSync(clientPath, 'utf8');
let modified = false;

// ============================================================
// Replace the old updateNarrativeStateFromScene with improved version
// ============================================================

const oldFunction = `// 🎬 V524-L.2: Narrative State Updater - 씬 생성 후 상태 추출 및 업데이트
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
  }, []);`;

const newFunction = `// 🎬 V524-L.2 Improved: Narrative State Updater - 실제 캐릭터명 기반 상태 추출
  const updateNarrativeStateFromScene = useCallback((sceneContent: string, sceneNumber: number, characterNames?: string[]) => {
    setScenarioFields(prev => {
      const currentState = prev.narrativeState || {
        eventRegistry: {} as Record<string, "COMPLETED" | "ONGOING">,
        sceneAnchor: { location: "", time: "", isLocked: false },
        characterStates: {} as Record<string, string>,
        lastUpdatedScene: 0
      };
      
      // 🏠 장소 추출 (AI 출력에서 직접 추출 또는 폼 값 사용)
      const locationPatterns = [
        /(?:장소|곳)(?:는|은|:)?\s*['\"]?([가-힣A-Za-z0-9 ]+)['\"]?/,
        /(?:버스 ?정류장|별장|카페|사무실|원룸|집|호텔|공원|학교|대학교)/gi,
        /at (?:the )?([A-Za-z ]+)/i
      ];
      
      let extractedLocation = prev.location || "";
      for (const pattern of locationPatterns) {
        const match = sceneContent.match(pattern);
        if (match) {
          extractedLocation = match[1] || match[0];
          break;
        }
      }
      
      // 시간 추출
      const timePatterns = [
        /(?:늦은 ?밤|아침|점심|저녁|밤|새벽|오후|오전)/gi,
        /(?:morning|afternoon|evening|night|midnight|dawn)/gi
      ];
      let extractedTime = prev.time || "";
      for (const pattern of timePatterns) {
        const match = sceneContent.match(pattern);
        if (match) {
          extractedTime = match[0];
          break;
        }
      }
      
      // 씬 1에서 장소/시간 고정
      if (sceneNumber === 1 || !currentState.sceneAnchor.isLocked) {
        currentState.sceneAnchor = {
          location: extractedLocation,
          time: extractedTime,
          isLocked: true // 첫 씬 후 장소 고정
        };
      }
      
      // 📋 캐릭터 등장 감지 - 실제 이름 추출
      // 패턴: "XXX(이/가) 들어왔다/나타났다" 또는 "낯선 XXX"
      const koreanAppearancePatterns = [
        /([가-힣]{2,6})(이|가)\s*(들어왔|나타났|등장했|문을 열)/g,
        /낯선\s*(여자|남자|사람|인물)(?:[가-힣]*\s*([가-힣]{2,6}))?/g,
        /"([가-힣]{2,6})!?\s*여기서\s*뭐\s*해/g, // "XXX! 여기서 뭐 해?"
        /([가-힣]{2,6})(이|가)\s*활짝\s*열/g // XXX가 활짝 열며
      ];
      
      const englishAppearancePatterns = [
        /([A-Z][a-z]+)\s*(entered|appeared|walked in|burst in)/g,
        /a\s*(stranger|woman|man)(?:\s*named\s*([A-Z][a-z]+))?/gi
      ];
      
      const detectedCharacters = new Set<string>();
      
      // 한국어 패턴
      for (const pattern of koreanAppearancePatterns) {
        let match;
        while ((match = pattern.exec(sceneContent)) !== null) {
          const charName = match[1] || match[2];
          if (charName && charName.length >= 2 && charName.length <= 6) {
            // 일반 명사 제외 (여자, 남자, 사람 등)
            if (!['여자', '남자', '사람', '인물', '그녀', '그', '문'].includes(charName)) {
              detectedCharacters.add(charName);
            }
          }
        }
      }
      
      // 영어 패턴
      for (const pattern of englishAppearancePatterns) {
        let match;
        while ((match = pattern.exec(sceneContent)) !== null) {
          const charName = match[1] || match[2];
          if (charName && !['stranger', 'woman', 'man', 'a'].includes(charName.toLowerCase())) {
            detectedCharacters.add(charName);
          }
        }
      }
      
      // 새로 감지된 캐릭터를 이벤트 레지스트리에 추가
      detectedCharacters.forEach(charName => {
        const eventKey = \`\${charName}_등장\`; // 예: "수현_등장"
        if (!currentState.eventRegistry[eventKey]) {
          currentState.eventRegistry[eventKey] = "COMPLETED";
          console.log(\`[🎬 V524-L.2] 새 캐릭터 등장 감지: \${charName}\`);
        }
      });
      
      // 💕 관계 상태 감지 - 실제 캐릭터명 사용
      const relationshipPatterns = [
        /([가-힣]{2,6})(씨|아|야)?,?\s*(저랑|나랑)?\s*(사귈래|좋아해)/g,
        /([가-힣]{2,6})(을|를)\s*(좋아|사랑)/g,
        /I\s*(love|like)\s*([A-Z][a-z]+)/gi
      ];
      
      // 고백/수락 감지
      if (/사귈래|좋아해|연인|커플|dating|love you|together/i.test(sceneContent)) {
        // 등장 인물들의 이름을 사용 (전달된 characterNames 또는 감지된 캐릭터)
        const chars = characterNames && characterNames.length >= 2 
          ? characterNames.slice(0, 2) 
          : Array.from(detectedCharacters).slice(0, 2);
        
        if (chars.length >= 2) {
          const relationKey = \`\${chars[0]}_\${chars[1]}\`;
          currentState.characterStates[relationKey] = "연인 관계 확정";
        } else if (chars.length === 1) {
          // 단일 캐릭터의 경우 - 상대방은 "주인공"으로 가정
          currentState.characterStates[\`\${chars[0]}_주인공\`] = "연인 관계 확정";
        }
      }
      
      currentState.lastUpdatedScene = sceneNumber;
      
      console.log(\`[🎬 V524-L.2] NarrativeState updated for Scene \${sceneNumber}:\`, {
        events: Object.keys(currentState.eventRegistry),
        anchor: currentState.sceneAnchor.location,
        charStates: currentState.characterStates
      });
      
      return {
        ...prev,
        narrativeState: currentState
      };
    });
  }, []);`;

if (content.includes(oldFunction)) {
  content = content.replace(oldFunction, newFunction);
  console.log('[V524-L.2] Improved state extraction function - SUCCESS');
  modified = true;
} else if (content.includes('V524-L.2 Improved')) {
  console.log('[V524-L.2] Improved version already exists');
} else {
  console.log('[V524-L.2] Old function pattern not found');
}

// ============================================================
// Update the call site to pass character names
// ============================================================

const oldCall = `// 🎬 V524-L.2: 씬 생성 완료 후 Narrative State 업데이트
      if (newSceneEntry && typeof updateNarrativeStateFromScene === 'function') {
        const sceneContent = displayedMessages
          .slice(newSceneEntry.messageStartIndex, newSceneEntry.messageEndIndex + 1)
          .map(m => m.content)
          .join(' ');
        updateNarrativeStateFromScene(sceneContent, currentSceneNumber);
      }`;

const newCall = `// 🎬 V524-L.2 Improved: 씬 생성 완료 후 Narrative State 업데이트 (실제 캐릭터명 전달)
      if (newSceneEntry && typeof updateNarrativeStateFromScene === 'function') {
        const sceneContent = displayedMessages
          .slice(newSceneEntry.messageStartIndex, newSceneEntry.messageEndIndex + 1)
          .map(m => m.content)
          .join(' ');
        // 선택된 에이전트들의 이름을 전달
        const selectedCharNames = selectedAgents?.map(a => a.name || a.characterName).filter(Boolean) || [];
        updateNarrativeStateFromScene(sceneContent, currentSceneNumber, selectedCharNames);
      }`;

if (content.includes(oldCall)) {
  content = content.replace(oldCall, newCall);
  console.log('[V524-L.2] Updated call with character names - SUCCESS');
  modified = true;
} else if (content.includes('V524-L.2 Improved')) {
  console.log('[V524-L.2] Improved call already exists');
} else {
  console.log('[V524-L.2] Old call pattern not found');
}

if (modified) {
  fs.writeFileSync(clientPath, content, 'utf8');
  console.log('[V524-L.2] Improved extraction patches applied');
} else {
  console.log('[V524-L.2] No changes made');
}
