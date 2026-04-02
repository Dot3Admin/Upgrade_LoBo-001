/**
 * V524-L: Multi-language Scene Expansion System
 * 
 * Fixes:
 * 1. Scene repetition in continuation mode (Scene 2+ duplicating content)
 * 2. Progressive length degradation as scenes accumulate
 * 3. i18n-friendly prompts that work across languages
 * 4. Cumulative token budget calculation
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../server/search/searchClient.ts');
let content = fs.readFileSync(filePath, 'utf8');
let modified = false;

// ============================================================
// Fix 1: Add V524-L Multi-language Scene Expansion Block
// Insert after sceneContinuationGuard definition (after line ~9384)
// ============================================================

const sceneGuardEndMarker = `═══════════════════════════════════════════════════════════════════════════════\`)
      : '';`;

const v524LBlock = `═══════════════════════════════════════════════════════════════════════════════\`)
      : '';
      
      // 🎬 V524-L: Multi-language Scene Expansion System - Prevents repetition & length degradation
      const currentSceneNum = options?.scenarioContext?.currentSceneNumber || 1;
      const isSubsequentScene = currentSceneNum > 1;
      
      // 🎬 V524-L: Dynamic token budget - prevent "narrative contraction" as scenes accumulate
      // Base: 2000 tokens for new content, +300 tokens buffer per scene for context overhead
      const contextOverheadTokens = Math.min(currentSceneNum * 100, 500); // Cap at 500 extra tokens
      const minOutputTokens = 2000; // Minimum guaranteed output length
      
      // 🎬 V524-L: Anti-Repetition Directive (Multilingual)
      const antiRepetitionDirective = isSubsequentScene ? (isKoreanLangFallback
        ? \`
🚀 **[V524-L SCENE \${currentSceneNum} 확장 지침 - 반복 방지 및 분량 보존]**
═══════════════════════════════════════════════════════════════════════════════
⚠️ **현재 Scene \${currentSceneNum}을 작성 중입니다. 다음 규칙을 반드시 따르세요:**

📛 **절대 금지 (NEVER DO):**
1. 이전 씬에서 나온 문장, 표현, 묘사를 반복하지 마라
2. 이미 진행된 대화나 사건을 다시 언급하지 마라
3. "그때 그는..." 같은 회상형 도입부 금지
4. 같은 감정 묘사나 상황 설명 반복 금지

✅ **반드시 해야 할 것 (MUST DO):**
1. 새로운 사건, 새로운 대화, 새로운 전개에 집중하라
2. 인물의 심리 변화와 관계 진전을 보여줘라
3. 이전 씬의 마지막 순간에서 바로 이어서 시작하라
4. 최소 \${minOutputTokens}토큰 이상의 풍성한 내용을 작성하라

📊 **분량 보장:**
- 이 씬은 Scene 1과 동일하거나 더 긴 분량이어야 한다
- 짧게 끝내지 마라. 장면을 충분히 발전시켜라
- 서사가 축소되면 안 된다 - 확장하라!

🌍 **언어 일관성:** 소설 전체에서 사용 중인 언어(한국어)를 유지하라
═══════════════════════════════════════════════════════════════════════════════\`
        : \`
🚀 **[V524-L SCENE \${currentSceneNum} EXPANSION DIRECTIVE - Anti-Repetition & Length Preservation]**
═══════════════════════════════════════════════════════════════════════════════
⚠️ **You are writing Scene \${currentSceneNum}. Follow these rules strictly:**

📛 **NEVER DO:**
1. Do NOT repeat sentences, expressions, or descriptions from previous scenes
2. Do NOT re-mention dialogues or events that already happened
3. Avoid flashback-style openings like "Back then, he..."
4. No repeated emotional descriptions or situation explanations

✅ **MUST DO:**
1. Focus on NEW events, NEW dialogues, NEW developments
2. Show character psychological changes and relationship progression
3. Start immediately from the last moment of the previous scene
4. Write at least \${minOutputTokens} tokens of rich content

📊 **LENGTH GUARANTEE:**
- This scene MUST be equal to or longer than Scene 1
- Do NOT end abruptly. Develop the scene fully
- Narrative MUST NOT contract - EXPAND it!

🌍 **Language Consistency:** Maintain the language used throughout the story
═══════════════════════════════════════════════════════════════════════════════\`)
      : '';
      
      if (isSubsequentScene) {
        console.log(\`[🎬 V524-L] Scene \${currentSceneNum} expansion: Anti-repetition directive injected, contextOverhead=\${contextOverheadTokens}tokens, minOutput=\${minOutputTokens}tokens\`);
      }`;

if (content.includes(sceneGuardEndMarker) && !content.includes('V524-L')) {
  content = content.replace(sceneGuardEndMarker, v524LBlock);
  console.log('[V524-L] Step 1: Added multi-language scene expansion block - SUCCESS');
  modified = true;
} else if (content.includes('V524-L')) {
  console.log('[V524-L] Step 1: V524-L block already exists');
} else {
  console.log('[V524-L] Step 1: Target marker not found');
}

// ============================================================
// Fix 2: Inject antiRepetitionDirective into final prompt
// Find where contextReconstructionBlock is used and add antiRepetitionDirective
// ============================================================

const contextUsagePattern = /contextReconstructionBlock\s*\+\s*sceneContinuationGuard/g;
const contextUsageReplacement = 'contextReconstructionBlock + sceneContinuationGuard + antiRepetitionDirective';

if (content.includes('contextReconstructionBlock + sceneContinuationGuard') && !content.includes('+ antiRepetitionDirective')) {
  content = content.replace(contextUsagePattern, contextUsageReplacement);
  console.log('[V524-L] Step 2: Injected antiRepetitionDirective into prompt chain - SUCCESS');
  modified = true;
} else if (content.includes('+ antiRepetitionDirective')) {
  console.log('[V524-L] Step 2: antiRepetitionDirective already injected');
} else {
  console.log('[V524-L] Step 2: contextReconstructionBlock + sceneContinuationGuard pattern not found, searching alternatives...');
  
  // Alternative: find just sceneContinuationGuard usage
  const altPattern = /sceneContinuationGuard\s*\}/;
  if (content.match(altPattern)) {
    console.log('[V524-L] Step 2: Found alternative pattern, manual injection may be needed');
  }
}

// ============================================================
// Save changes
// ============================================================
if (modified) {
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('[V524-L] Multi-language scene expansion patch applied successfully');
} else {
  console.log('[V524-L] No changes made');
}
