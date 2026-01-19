/**
 * V559.3: Fix regex alternation bug
 * - Use proper non-capturing groups for alternation
 */

const fs = require('fs');
const path = require('path');

// ============================================================
// Fix 1: CallNAskUnified.tsx - fix regex
// ============================================================
const callnaskPath = path.join(__dirname, '../client/src/pages/CallNAskUnified.tsx');
let callnaskContent = fs.readFileSync(callnaskPath, 'utf8');

const brokenRegex1 = `/^.+ vs .+|^.+,\\s*.+\\s+(로맨스|판타지|코미디|빙의|회귀|학원물|오피스|팬픽)$/i`;
const fixedRegex1 = `/^(?:.+ vs .+|.+,\\s*.+\\s+(?:로맨스|판타지|코미디|빙의|회귀|학원물|오피스|팬픽))$/i`;

if (callnaskContent.includes(brokenRegex1)) {
  callnaskContent = callnaskContent.replace(brokenRegex1, fixedRegex1);
  fs.writeFileSync(callnaskPath, callnaskContent, 'utf8');
  console.log('[V559.3] CallNAskUnified regex fixed - SUCCESS');
} else {
  console.log('[V559.3] CallNAskUnified regex not found');
}

// ============================================================
// Fix 2: SharePage.tsx - fix regex
// ============================================================
const sharePagePath = path.join(__dirname, '../client/src/pages/SharePage.tsx');
let sharePageContent = fs.readFileSync(sharePagePath, 'utf8');

const brokenRegex2 = `/^.+ vs .+|^.+,\\s*.+\\s+(로맨스|판타지|코미디|빙의|회귀|학원물|오피스|팬픽)$/i`;
const fixedRegex2 = `/^(?:.+ vs .+|.+,\\s*.+\\s+(?:로맨스|판타지|코미디|빙의|회귀|학원물|오피스|팬픽))$/i`;

if (sharePageContent.includes(brokenRegex2)) {
  sharePageContent = sharePageContent.replace(brokenRegex2, fixedRegex2);
  fs.writeFileSync(sharePagePath, sharePageContent, 'utf8');
  console.log('[V559.3] SharePage regex fixed - SUCCESS');
} else {
  console.log('[V559.3] SharePage regex not found');
}

console.log('[V559.3] Regex fix complete');
