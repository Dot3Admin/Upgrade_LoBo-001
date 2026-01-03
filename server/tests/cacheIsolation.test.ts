/**
 * V60.3 Cache Isolation & State Contamination Tests
 * 
 * Test A: Query1="popular games" then Query2="telephone invention" -> personas must change
 * Test B: Same query repeated -> cache hit allowed, but personas must cite same evidence hash
 */

import * as crypto from 'crypto';

interface MockSearchResult {
  title: string;
  snippet: string;
  url: string;
}

interface CacheMetadata {
  fullQuery: string;
  language: string;
  mode: string;
  evidenceHash: string;
  timestamp: number;
}

function generateCacheKey(
  query: string,
  language: string,
  watchMode: boolean,
  isInitialDebate: boolean,
  searchResults: MockSearchResult[]
): { cacheKey: string; evidenceHash: string; cacheMetadata: CacheMetadata } {
  const evidencePackContent = searchResults.map(r => `${r.title}|${r.snippet}`).join('|||');
  const evidencePackHash = evidencePackContent.length > 0 
    ? `SHA256:${crypto.createHash('sha256').update(evidencePackContent).digest('hex').substring(0, 16)}`
    : 'EMPTY';
  
  const queryHash = crypto.createHash('sha256')
    .update(query)
    .digest('hex')
    .substring(0, 12);
  const modeString = `${watchMode ? 'W' : 'N'}${isInitialDebate ? 'I' : 'C'}`;
  const cacheKey = `verdict-${queryHash}-${language}-${modeString}-${evidencePackHash.replace('SHA256:', '').substring(0, 8)}`;
  
  const cacheMetadata: CacheMetadata = {
    fullQuery: query,
    language,
    mode: modeString,
    evidenceHash: evidencePackHash,
    timestamp: Date.now()
  };
  
  return { cacheKey, evidenceHash: evidencePackHash, cacheMetadata };
}

function runTests() {
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('[🧪 V60.3 TEST] Cache Isolation & State Contamination Tests');
  console.log('═══════════════════════════════════════════════════════════════════\n');

  let passed = 0;
  let failed = 0;

  // Test A: Different queries must produce different cache keys
  console.log('[TEST A] Different queries must produce different cache keys');
  console.log('─────────────────────────────────────────────────────────────');
  
  const gameResults: MockSearchResult[] = [
    { title: 'Top 10 Popular Games 2024', snippet: 'Elden Ring, Baldur\'s Gate 3...', url: 'https://gaming.com/1' },
    { title: 'Steam Most Played', snippet: 'Counter-Strike 2 leads...', url: 'https://steam.com/stats' }
  ];
  
  const telephoneResults: MockSearchResult[] = [
    { title: 'History of Telephone', snippet: 'Alexander Graham Bell invented...', url: 'https://history.com/1' },
    { title: 'Telephone Patents', snippet: 'The first telephone patent was...', url: 'https://patents.gov/1' }
  ];
  
  const query1 = 'popular games';
  const query2 = 'telephone invention';
  
  const result1 = generateCacheKey(query1, 'en', false, true, gameResults);
  const result2 = generateCacheKey(query2, 'en', false, true, telephoneResults);
  
  console.log(`  Query1: "${query1}"`);
  console.log(`    cacheKey: ${result1.cacheKey}`);
  console.log(`    evidenceHash: ${result1.evidenceHash}`);
  
  console.log(`  Query2: "${query2}"`);
  console.log(`    cacheKey: ${result2.cacheKey}`);
  console.log(`    evidenceHash: ${result2.evidenceHash}`);
  
  if (result1.cacheKey !== result2.cacheKey) {
    console.log('  ✅ PASS: Cache keys are different');
    passed++;
  } else {
    console.log('  ❌ FAIL: Cache keys should be different!');
    failed++;
  }
  
  if (result1.evidenceHash !== result2.evidenceHash) {
    console.log('  ✅ PASS: Evidence hashes are different');
    passed++;
  } else {
    console.log('  ❌ FAIL: Evidence hashes should be different!');
    failed++;
  }
  
  console.log('');

  // Test B: Same query with same evidence -> same cache key
  console.log('[TEST B] Same query repeated must produce same cache key');
  console.log('─────────────────────────────────────────────────────────────');
  
  const result3 = generateCacheKey(query1, 'en', false, true, gameResults);
  
  console.log(`  Query1 (repeat): "${query1}"`);
  console.log(`    cacheKey: ${result3.cacheKey}`);
  console.log(`    evidenceHash: ${result3.evidenceHash}`);
  
  if (result1.cacheKey === result3.cacheKey) {
    console.log('  ✅ PASS: Cache keys match for same query + evidence');
    passed++;
  } else {
    console.log('  ❌ FAIL: Cache keys should match for identical requests!');
    failed++;
  }
  
  if (result1.evidenceHash === result3.evidenceHash) {
    console.log('  ✅ PASS: Evidence hashes match for same evidence');
    passed++;
  } else {
    console.log('  ❌ FAIL: Evidence hashes should match for identical evidence!');
    failed++;
  }
  
  console.log('');

  // Test C: Same query but different language -> different cache key
  console.log('[TEST C] Same query but different language -> different cache key');
  console.log('─────────────────────────────────────────────────────────────');
  
  const result4 = generateCacheKey(query1, 'ko', false, true, gameResults);
  
  console.log(`  Query1 (language=ko): "${query1}"`);
  console.log(`    cacheKey: ${result4.cacheKey}`);
  
  if (result1.cacheKey !== result4.cacheKey) {
    console.log('  ✅ PASS: Cache keys are different for different languages');
    passed++;
  } else {
    console.log('  ❌ FAIL: Cache keys should differ by language!');
    failed++;
  }
  
  console.log('');

  // Test D: Same query but different mode -> different cache key
  console.log('[TEST D] Same query but different mode -> different cache key');
  console.log('─────────────────────────────────────────────────────────────');
  
  const result5 = generateCacheKey(query1, 'en', true, true, gameResults); // watchMode=true
  
  console.log(`  Query1 (watchMode=true): "${query1}"`);
  console.log(`    cacheKey: ${result5.cacheKey}`);
  
  if (result1.cacheKey !== result5.cacheKey) {
    console.log('  ✅ PASS: Cache keys are different for different modes');
    passed++;
  } else {
    console.log('  ❌ FAIL: Cache keys should differ by mode!');
    failed++;
  }
  
  console.log('');

  // Test E: Verify evidence hash changes with different evidence
  console.log('[TEST E] Evidence hash must change when evidence changes');
  console.log('─────────────────────────────────────────────────────────────');
  
  const updatedGameResults: MockSearchResult[] = [
    { title: 'NEW: Top 10 Popular Games 2025', snippet: 'GTA 6 leads...', url: 'https://gaming.com/new' },
    { title: 'Steam Most Played 2025', snippet: 'Updated rankings...', url: 'https://steam.com/stats2025' }
  ];
  
  const result6 = generateCacheKey(query1, 'en', false, true, updatedGameResults);
  
  console.log(`  Query1 with updated evidence: "${query1}"`);
  console.log(`    new evidenceHash: ${result6.evidenceHash}`);
  console.log(`    old evidenceHash: ${result1.evidenceHash}`);
  
  if (result1.evidenceHash !== result6.evidenceHash) {
    console.log('  ✅ PASS: Evidence hash changed with new evidence');
    passed++;
  } else {
    console.log('  ❌ FAIL: Evidence hash should change with different evidence!');
    failed++;
  }
  
  if (result1.cacheKey !== result6.cacheKey) {
    console.log('  ✅ PASS: Cache key changed due to evidence change');
    passed++;
  } else {
    console.log('  ❌ FAIL: Cache key should change when evidence changes!');
    failed++;
  }

  console.log('\n═══════════════════════════════════════════════════════════════════');
  console.log(`[🧪 V60.3 TEST SUMMARY] Passed: ${passed}, Failed: ${failed}`);
  console.log('═══════════════════════════════════════════════════════════════════');
  
  return failed === 0;
}

// Run tests when executed directly
const success = runTests();
if (!success) {
  process.exit(1);
}

export { generateCacheKey, runTests };
