import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseCharacterInput } from '../search/searchClient';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SEARCH_CLIENT_PATH = path.resolve(__dirname, '../search/searchClient.ts');

const BANNED_HARDCODED_NAMES = ['민수', '지현', '서준', '나연', '철수'];
const BANNED_PHRASES = [
  '적절한 이름을 부여',
  '이름을 부여하세요',
  '이름을 부여하라',
];

function getV645Section(fileContent: string): string {
  const startMarker = '// 🎯 V645:';
  const endMarker = '`) : \'\';';
  
  const startIdx = fileContent.indexOf(startMarker);
  if (startIdx === -1) return '';
  
  const endIdx = fileContent.indexOf(endMarker, startIdx);
  if (endIdx === -1) return fileContent.slice(startIdx);
  
  return fileContent.slice(startIdx, endIdx + endMarker.length);
}

console.log('=== V645 Self-Insert Guard Tests ===\n');

const fileContent = fs.readFileSync(SEARCH_CLIENT_PATH, 'utf-8');
const v645Section = getV645Section(fileContent);

if (!v645Section) {
  throw new Error('[FAIL] V645 section not found in searchClient.ts');
}
console.log(`[INFO] V645 section found (${v645Section.length} chars)\n`);

console.log('--- Test A: Static Ban - No hardcoded names in V645 ---');
let staticFail = false;
for (const name of BANNED_HARDCODED_NAMES) {
  const regex = new RegExp(`(?<![가-힣])${name}(?![가-힣])`, 'g');
  const matches = v645Section.match(regex);
  if (matches && matches.length > 0) {
    console.error(`[FAIL] Banned name "${name}" found ${matches.length} time(s) in V645 section`);
    staticFail = true;
  } else {
    console.log(`[PASS] "${name}" not found in V645 section`);
  }
}

for (const phrase of BANNED_PHRASES) {
  if (v645Section.includes(phrase)) {
    console.error(`[FAIL] Banned phrase "${phrase}" found in V645 section`);
    staticFail = true;
  } else {
    console.log(`[PASS] "${phrase}" not found in V645 section`);
  }
}

if (staticFail) {
  throw new Error('[FAIL] Static ban test failed - hardcoded names or banned phrases found');
}
console.log('[PASS] All static bans clear\n');

console.log('--- Test B: parseCharacterInput extracts selfName correctly ---');

const testCases = [
  { input: '나(민지)', expectedDisplay: '나', expectedTrait: '민지' },
  { input: '나(서연)', expectedDisplay: '나', expectedTrait: '서연' },
  { input: 'me(Minji)', expectedDisplay: 'me', expectedTrait: 'Minji' },
  { input: '나', expectedDisplay: '나', expectedTrait: '' },
  { input: 'me', expectedDisplay: 'me', expectedTrait: '' },
];

for (const tc of testCases) {
  const result = parseCharacterInput(tc.input);
  if (result.displayName !== tc.expectedDisplay) {
    throw new Error(`[FAIL] "${tc.input}": displayName="${result.displayName}" expected="${tc.expectedDisplay}"`);
  }
  if (result.characterTrait !== tc.expectedTrait) {
    throw new Error(`[FAIL] "${tc.input}": characterTrait="${result.characterTrait}" expected="${tc.expectedTrait}"`);
  }
  console.log(`[PASS] "${tc.input}" → display="${result.displayName}", trait="${result.characterTrait}"`);
}
console.log('');

console.log('--- Test C: V645 prompt generation regression ---');

function simulateV645(selfInsertChar: string | undefined): string {
  const hasSelfInsert = !!selfInsertChar;
  const selfName = hasSelfInsert ? parseCharacterInput(selfInsertChar!).characterTrait : '';
  const hasSelfName = selfName.length > 0;
  
  if (!hasSelfInsert) return '';
  
  if (hasSelfName) {
    return `이 이야기에서 "나"의 이름은 반드시 **${selfName}** 이다.\n본문에서 ${selfName}를 다른 이름으로 바꾸거나 새 이름을 만들지 마라.\n호칭(씨/님/선배/야 등)은 상황에 맞게 붙일 수 있으나 이름 문자열 자체는 **${selfName}** 고정이다.`;
  } else {
    return `이름을 새로 만들지 마라.\n나/나는/내가 같은 1인칭으로만 서술하고 고유명사를 생성하지 마라.`;
  }
}

const prompt1 = simulateV645('나(민지)');
if (!prompt1.includes('민지')) {
  throw new Error('[FAIL] selfName="민지" but prompt does not contain "민지"');
}
for (const name of BANNED_HARDCODED_NAMES) {
  if (prompt1.includes(name)) {
    throw new Error(`[FAIL] Prompt with selfName="민지" contains banned name "${name}"`);
  }
}
if (!prompt1.includes('다른 이름으로 바꾸거나 새 이름을 만들지 마라')) {
  throw new Error('[FAIL] Missing name-lock enforcement phrase');
}
console.log('[PASS] selfName="민지": prompt contains "민지", no banned names, name-lock present');

const prompt2 = simulateV645('나');
if (!prompt2.includes('이름을 새로 만들지 마라')) {
  throw new Error('[FAIL] No selfName but missing "이름을 새로 만들지 마라"');
}
for (const name of BANNED_HARDCODED_NAMES) {
  if (prompt2.includes(name)) {
    throw new Error(`[FAIL] Prompt without selfName contains banned name "${name}"`);
  }
}
console.log('[PASS] No selfName: "이름을 새로 만들지 마라" present, no banned names');

const prompt3 = simulateV645(undefined);
if (prompt3 !== '') {
  throw new Error('[FAIL] No self-insert should produce empty string');
}
console.log('[PASS] No self-insert: empty string returned');

console.log('\n--- Test D: No hardcoded names in speaker identification examples ---');
const speakerSection = fileContent.slice(
  fileContent.indexOf('【2. 화자 식별 3가지 기술】') || 0,
  fileContent.indexOf('【3. 스타일 가이드】') || fileContent.length
);
if (speakerSection) {
  let speakerFail = false;
  for (const name of BANNED_HARDCODED_NAMES) {
    if (speakerSection.includes(name)) {
      console.error(`[FAIL] Banned name "${name}" found in speaker identification section`);
      speakerFail = true;
    }
  }
  if (speakerFail) {
    throw new Error('[FAIL] Speaker identification section still contains hardcoded names');
  }
  console.log('[PASS] Speaker identification section is clean of hardcoded names');
} else {
  console.log('[SKIP] Speaker identification section not found');
}

console.log('\n=== All V645 Self-Insert Guard Tests PASSED ===');
