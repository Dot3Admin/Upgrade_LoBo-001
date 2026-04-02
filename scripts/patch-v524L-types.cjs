/**
 * V524-L Part 3: Update scenarioContext type definition
 * storySoFar, recentContext, currentSceneNumber 추가
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../server/search/searchClient.ts');
let content = fs.readFileSync(filePath, 'utf8');
let modified = false;

// Find scenarioContext type definition and add missing fields
const oldType = `scenarioContext?: { time?: string; location?: string; worldview?: string; plot?: string; characters?: string[]; genre?: string; coreSituation?: string; fanficOptions?: FanficOptions; previousSceneLastContent?: string; currentSceneLabel?: string; userPersonaInfo?: string }`;

const newType = `scenarioContext?: { time?: string; location?: string; worldview?: string; plot?: string; characters?: string[]; genre?: string; coreSituation?: string; fanficOptions?: FanficOptions; previousSceneLastContent?: string; currentSceneLabel?: string; userPersonaInfo?: string; storySoFar?: string; recentContext?: string; currentSceneNumber?: number }`;

if (content.includes(oldType) && !content.includes('currentSceneNumber?: number')) {
  content = content.replace(oldType, newType);
  console.log('[V524-L] Updated scenarioContext type definition - SUCCESS');
  modified = true;
} else if (content.includes('currentSceneNumber?: number')) {
  console.log('[V524-L] Type already updated');
} else {
  console.log('[V524-L] Old type pattern not found');
}

if (modified) {
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('[V524-L] Part 3 types patch applied');
} else {
  console.log('[V524-L] No changes made');
}
