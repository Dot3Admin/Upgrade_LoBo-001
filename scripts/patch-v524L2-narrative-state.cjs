/**
 * V524-L.2: Narrative State Management System
 * 
 * Adds NarrativeState tracking to prevent:
 * 1. Event repetition (수현 등장 반복)
 * 2. Spatial hallucination (장소 임의 변경)
 * 3. Character state rollback (관계 상태 롤백)
 */

const fs = require('fs');
const path = require('path');

// ============================================================
// Part 1: Update scenarioFields in CallNAskUnified.tsx
// ============================================================
const clientPath = path.join(__dirname, '../client/src/pages/CallNAskUnified.tsx');
let clientContent = fs.readFileSync(clientPath, 'utf8');
let clientModified = false;

// Add narrativeState to scenarioFields initial state
const oldScenarioFields = `const [scenarioFields, setScenarioFields] = useState({
    title: "", // 🎬 V155.2: 시나리오 제목 (예: "정국 vs 원영 vs 유진 코미디")
    time: "",
    location: "",
    worldview: "",
    plot: "",
    coreSituation: "", // 🎬 V116.0: Director's Situation Priority
  });`;

const newScenarioFields = `const [scenarioFields, setScenarioFields] = useState({
    title: "", // 🎬 V155.2: 시나리오 제목 (예: "정국 vs 원영 vs 유진 코미디")
    time: "",
    location: "",
    worldview: "",
    plot: "",
    coreSituation: "", // 🎬 V116.0: Director's Situation Priority
    // 🎬 V524-L.2: Narrative State Management - 서사 상태 추적
    narrativeState: {
      eventRegistry: {} as Record<string, "COMPLETED" | "ONGOING">, // 완료된 이벤트
      sceneAnchor: { location: "", time: "", isLocked: false }, // 현재 장면 고정 정보
      characterStates: {} as Record<string, string>, // 캐릭터 관계 상태
      lastUpdatedScene: 0, // 마지막 업데이트된 씬 번호
    },
  });`;

if (clientContent.includes(oldScenarioFields) && !clientContent.includes('narrativeState:')) {
  clientContent = clientContent.replace(oldScenarioFields, newScenarioFields);
  console.log('[V524-L.2] Part 1: Added narrativeState to scenarioFields - SUCCESS');
  clientModified = true;
} else if (clientContent.includes('narrativeState:')) {
  console.log('[V524-L.2] Part 1: narrativeState already exists');
} else {
  console.log('[V524-L.2] Part 1: scenarioFields pattern not found');
}

if (clientModified) {
  fs.writeFileSync(clientPath, clientContent, 'utf8');
  console.log('[V524-L.2] Client patch applied');
}

// ============================================================
// Part 2: Update scenarioContext type in searchClient.ts
// ============================================================
const serverPath = path.join(__dirname, '../server/search/searchClient.ts');
let serverContent = fs.readFileSync(serverPath, 'utf8');
let serverModified = false;

// Add narrativeState to scenarioContext type
const oldType = `scenarioContext?: { time?: string; location?: string; worldview?: string; plot?: string; characters?: string[]; genre?: string; coreSituation?: string; fanficOptions?: FanficOptions; previousSceneLastContent?: string; currentSceneLabel?: string; userPersonaInfo?: string; storySoFar?: string; recentContext?: string; currentSceneNumber?: number }`;

const newType = `scenarioContext?: { time?: string; location?: string; worldview?: string; plot?: string; characters?: string[]; genre?: string; coreSituation?: string; fanficOptions?: FanficOptions; previousSceneLastContent?: string; currentSceneLabel?: string; userPersonaInfo?: string; storySoFar?: string; recentContext?: string; currentSceneNumber?: number; narrativeState?: { eventRegistry?: Record<string, string>; sceneAnchor?: { location?: string; time?: string; isLocked?: boolean }; characterStates?: Record<string, string>; lastUpdatedScene?: number } }`;

if (serverContent.includes(oldType) && !serverContent.includes('narrativeState?:')) {
  serverContent = serverContent.replace(oldType, newType);
  console.log('[V524-L.2] Part 2: Added narrativeState to scenarioContext type - SUCCESS');
  serverModified = true;
} else if (serverContent.includes('narrativeState?:')) {
  console.log('[V524-L.2] Part 2: narrativeState type already exists');
} else {
  console.log('[V524-L.2] Part 2: Type pattern not found');
}

if (serverModified) {
  fs.writeFileSync(serverPath, serverContent, 'utf8');
  console.log('[V524-L.2] Server type patch applied');
}

console.log('[V524-L.2] Narrative State Management structure patches completed');
