/**
 * V559.2: Extend share title sanitization to include comma pattern
 */

const fs = require('fs');
const path = require('path');

// ============================================================
// Fix 1: CallNAskUnified.tsx - extend shareTitle pattern check
// ============================================================
const callnaskPath = path.join(__dirname, '../client/src/pages/CallNAskUnified.tsx');
let callnaskContent = fs.readFileSync(callnaskPath, 'utf8');

const currentSharePattern = `        let shareTitle = scenarioFields.title;
        if (!shareTitle || /^.+ vs .+/.test(shareTitle)) {`;

const fixedSharePattern = `        let shareTitle = scenarioFields.title;
        // V559.2: 레거시 패턴 확장 - vs 또는 쉼표+장르 형태
        const legacyTitlePattern = /^.+ vs .+|^.+,\\s*.+\\s+(로맨스|판타지|코미디|빙의|회귀|학원물|오피스|팬픽)$/i;
        if (!shareTitle || legacyTitlePattern.test(shareTitle)) {`;

if (callnaskContent.includes(currentSharePattern)) {
  callnaskContent = callnaskContent.replace(currentSharePattern, fixedSharePattern);
  fs.writeFileSync(callnaskPath, callnaskContent, 'utf8');
  console.log('[V559.2] CallNAskUnified share pattern extended - SUCCESS');
} else {
  console.log('[V559.2] CallNAskUnified share pattern not found');
}

// ============================================================
// Fix 2: SharePage.tsx - extend title sanitization
// ============================================================
const sharePagePath = path.join(__dirname, '../client/src/pages/SharePage.tsx');
let sharePageContent = fs.readFileSync(sharePagePath, 'utf8');

const currentSanitize = `  if (title && /^.+ vs .+/.test(title)) {
    title = t('sharePage.untitled') || '무제';
  }`;

const fixedSanitize = `  // V559.2: 레거시 패턴 확장 - vs 또는 쉼표+장르 형태
  const legacyTitlePattern = /^.+ vs .+|^.+,\\s*.+\\s+(로맨스|판타지|코미디|빙의|회귀|학원물|오피스|팬픽)$/i;
  if (title && legacyTitlePattern.test(title)) {
    title = t('sharePage.untitled') || '무제';
  }`;

if (sharePageContent.includes(currentSanitize)) {
  sharePageContent = sharePageContent.replace(currentSanitize, fixedSanitize);
  fs.writeFileSync(sharePagePath, sharePageContent, 'utf8');
  console.log('[V559.2] SharePage title sanitization extended - SUCCESS');
} else {
  console.log('[V559.2] SharePage pattern not found - checking...');
  // Check if rawTitle is used
  if (sharePageContent.includes('rawTitle') && sharePageContent.includes('vs')) {
    console.log('[V559.2] SharePage uses rawTitle pattern - needs different approach');
  }
}

console.log('[V559.2] Share comma pattern patch complete');
