/**
 * 🧪 Orchestrator Service Test
 * Run with: npx tsx server/services/testOrchestrator.ts
 */

import { generateDebateScript } from './orchestratorService.js';

async function main() {
  console.log('='.repeat(60));
  console.log('🎬 PLTR Debate Script Generation Test');
  console.log('='.repeat(60));
  
  const result = await generateDebateScript('PLTR', 'ko');
  
  console.log('\n📊 Result JSON:');
  console.log(JSON.stringify(result, null, 2));
}

main().catch(console.error);
