/**
 * V524-L Part 2: Add currentSceneNumber to scenarioContext
 * 서버에서 isSubsequentScene 판별을 위해 필요
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../client/src/pages/CallNAskUnified.tsx');
let content = fs.readFileSync(filePath, 'utf8');
let modified = false;

// Find storySoFar, recentContext, and add currentSceneNumber
const target = `storySoFar,
        recentContext,`;

const replacement = `storySoFar,
        recentContext,
        // 🎬 V524-L: 현재 씬 번호 전달 - 후속 씬 반복 방지용
        currentSceneNumber,`;

if (content.includes(target) && !content.includes('currentSceneNumber,')) {
  content = content.replace(target, replacement);
  console.log('[V524-L] Added currentSceneNumber to scenarioContext - SUCCESS');
  modified = true;
} else if (content.includes('currentSceneNumber,')) {
  console.log('[V524-L] currentSceneNumber already exists in context');
} else {
  console.log('[V524-L] Target pattern not found');
}

if (modified) {
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('[V524-L] Part 2 patch applied');
} else {
  console.log('[V524-L] No changes made');
}
