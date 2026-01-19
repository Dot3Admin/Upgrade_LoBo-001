/**
 * V524-L.2 Part 2: Narrative State Prompt Injection
 * 
 * Injects narrativeState constraints into AI prompts to prevent:
 * 1. Event repetition
 * 2. Spatial hallucination  
 * 3. Character state rollback
 */

const fs = require('fs');
const path = require('path');

const serverPath = path.join(__dirname, '../server/search/searchClient.ts');
let content = fs.readFileSync(serverPath, 'utf8');
let modified = false;

// ============================================================
// Find antiRepetitionDirective and add NarrativeState constraint block after it
// ============================================================

const antiRepetitionEnd = `if (isSubsequentScene) {
        console.log(\`[🎬 V524-L] Scene \${currentSceneNum} expansion: Anti-repetition directive injected, contextOverhead=\${contextOverheadTokens}tokens, minOutput=\${minOutputTokens}tokens\`);
      }`;

const narrativeStateBlock = `if (isSubsequentScene) {
        console.log(\`[🎬 V524-L] Scene \${currentSceneNum} expansion: Anti-repetition directive injected, contextOverhead=\${contextOverheadTokens}tokens, minOutput=\${minOutputTokens}tokens\`);
      }
      
      // 🎬 V524-L.2: Narrative State Constraint Injection
      const narrativeState = options?.scenarioContext?.narrativeState;
      const hasNarrativeState = narrativeState && (
        Object.keys(narrativeState.eventRegistry || {}).length > 0 ||
        narrativeState.sceneAnchor?.location ||
        Object.keys(narrativeState.characterStates || {}).length > 0
      );
      
      const narrativeStateConstraint = hasNarrativeState ? (isKoreanLangFallback
        ? \`
🔒 **[V524-L.2 서사 상태 제약 - NARRATIVE STATE CONSTRAINTS]**
═══════════════════════════════════════════════════════════════════════════════
⚠️ **아래 제약 조건을 반드시 준수하라. 위반 시 서사 일관성이 깨진다!**

\${narrativeState?.eventRegistry && Object.keys(narrativeState.eventRegistry).length > 0 ? \`📋 **완료된 이벤트 (EVENT REGISTRY):**
\${Object.entries(narrativeState.eventRegistry).map(([event, status]) => \`- \${event}: \${status === 'COMPLETED' ? '✅ 완료됨' : '🔄 진행 중'}\`).join('\\n')}

⛔ **COMPLETED 이벤트 재발생 금지!**
- 위에 COMPLETED로 표시된 이벤트는 이미 발생한 사건이다
- 해당 이벤트를 "처음 일어나는 것처럼" 묘사하지 마라
- 예: "수현_등장: COMPLETED"면 수현이 다시 "어머, 여기서 뭐해?" 처음 등장하는 것처럼 쓰지 마라
- 이미 등장한 인물은 "이미 있는 것으로" 대화를 이어가라
\` : ''}
\${narrativeState?.sceneAnchor?.location ? \`
🏠 **현재 장면 고정 (SCENE ANCHOR):**
- 장소: \${narrativeState.sceneAnchor.location}
- 시간: \${narrativeState.sceneAnchor.time || '미지정'}
- 잠금: \${narrativeState.sceneAnchor.isLocked ? '🔒 잠금됨' : '🔓 변경 가능'}

\${narrativeState.sceneAnchor.isLocked ? \`❌ **장소 임의 변경 금지!**
- 현재 장소는 "\${narrativeState.sceneAnchor.location}"이다
- 디렉터스 노트의 "장면 전환" 명령이 없는 한 다른 장소로 이동하지 마라
- 갑자기 카페, 사무실, 다른 건물로 옮겨가면 안 된다\` : ''}
\` : ''}
\${narrativeState?.characterStates && Object.keys(narrativeState.characterStates).length > 0 ? \`
💕 **캐릭터 관계 상태 (CHARACTER STATES):**
\${Object.entries(narrativeState.characterStates).map(([pair, state]) => \`- \${pair}: \${state}\`).join('\\n')}

🔄 **관계 상태 유지 필수!**
- 위 관계 상태를 기준으로 대화와 행동을 구성하라
- 이전 단계의 고민이나 갈등으로 되돌아가지 마라
- 예: "철수_영희: 연인 관계 확정"이면 "친구로 남자"는 틀린 대사다
\` : ''}
═══════════════════════════════════════════════════════════════════════════════\`
        : \`
🔒 **[V524-L.2 NARRATIVE STATE CONSTRAINTS]**
═══════════════════════════════════════════════════════════════════════════════
⚠️ **You MUST follow these constraints. Violation breaks narrative consistency!**

\${narrativeState?.eventRegistry && Object.keys(narrativeState.eventRegistry).length > 0 ? \`📋 **COMPLETED EVENTS (EVENT REGISTRY):**
\${Object.entries(narrativeState.eventRegistry).map(([event, status]) => \`- \${event}: \${status === 'COMPLETED' ? '✅ COMPLETED' : '🔄 ONGOING'}\`).join('\\n')}

⛔ **DO NOT RE-TRIGGER COMPLETED EVENTS!**
- Events marked COMPLETED have already happened
- Do NOT describe them as if happening for the first time
- Example: If "SuHyun_appearance: COMPLETED", do NOT write SuHyun entering saying "Oh, what are you doing here?" as a first appearance
- Already appeared characters should continue dialogue naturally
\` : ''}
\${narrativeState?.sceneAnchor?.location ? \`
🏠 **CURRENT SCENE ANCHOR:**
- Location: \${narrativeState.sceneAnchor.location}
- Time: \${narrativeState.sceneAnchor.time || 'unspecified'}
- Locked: \${narrativeState.sceneAnchor.isLocked ? '🔒 LOCKED' : '🔓 Changeable'}

\${narrativeState.sceneAnchor.isLocked ? \`❌ **DO NOT CHANGE LOCATION ARBITRARILY!**
- Current location is "\${narrativeState.sceneAnchor.location}"
- Unless Director's Note explicitly requests "scene transition", stay in this location
- Do NOT suddenly move to cafe, office, or other buildings\` : ''}
\` : ''}
\${narrativeState?.characterStates && Object.keys(narrativeState.characterStates).length > 0 ? \`
💕 **CHARACTER RELATIONSHIP STATES:**
\${Object.entries(narrativeState.characterStates).map(([pair, state]) => \`- \${pair}: \${state}\`).join('\\n')}

🔄 **MAINTAIN RELATIONSHIP STATE!**
- Base dialogue and actions on the above relationship states
- Do NOT regress to previous stage concerns or conflicts
- Example: If "CheolSu_YoungHee: confirmed lovers", "let's stay friends" is WRONG
\` : ''}
═══════════════════════════════════════════════════════════════════════════════\`)
      : '';
      
      if (hasNarrativeState) {
        console.log(\`[🎬 V524-L.2] NarrativeState constraints injected: events=\${Object.keys(narrativeState?.eventRegistry || {}).length}, anchor=\${narrativeState?.sceneAnchor?.location || 'none'}, chars=\${Object.keys(narrativeState?.characterStates || {}).length}\`);
      }`;

if (content.includes(antiRepetitionEnd) && !content.includes('V524-L.2: Narrative State Constraint Injection')) {
  content = content.replace(antiRepetitionEnd, narrativeStateBlock);
  console.log('[V524-L.2] Part 1: Added narrativeStateConstraint block - SUCCESS');
  modified = true;
} else if (content.includes('V524-L.2: Narrative State Constraint Injection')) {
  console.log('[V524-L.2] Part 1: narrativeStateConstraint already exists');
} else {
  console.log('[V524-L.2] Part 1: antiRepetitionEnd pattern not found');
}

// ============================================================
// Inject narrativeStateConstraint into prompt (after antiRepetitionDirective)
// ============================================================

const promptInjectionPattern = /\$\{antiRepetitionDirective\}\n\$\{literaryContentEngine\}/g;
const promptInjectionReplacement = '${antiRepetitionDirective}\n${narrativeStateConstraint}\n${literaryContentEngine}';

if (content.includes('${antiRepetitionDirective}\n${literaryContentEngine}') && !content.includes('${narrativeStateConstraint}')) {
  content = content.replace(promptInjectionPattern, promptInjectionReplacement);
  console.log('[V524-L.2] Part 2: Injected narrativeStateConstraint into prompts - SUCCESS');
  modified = true;
} else if (content.includes('${narrativeStateConstraint}')) {
  console.log('[V524-L.2] Part 2: narrativeStateConstraint already injected');
} else {
  console.log('[V524-L.2] Part 2: Prompt injection pattern not found');
}

if (modified) {
  fs.writeFileSync(serverPath, content, 'utf8');
  console.log('[V524-L.2] Prompt injection patches applied');
} else {
  console.log('[V524-L.2] No changes made');
}
