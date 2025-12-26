/**
 * 🧪 Stream Parser Unit Tests
 * sanitizeStreamPayload와 sanitizeMessageContent 함수에 대한 다양한 케이스 테스트
 */

import { 
  cleanAgentName, 
  isValidAgentName, 
  cleanStreamContent,
  sanitizeStreamPayload, 
  sanitizeMessageContent,
  extractSpeakerFromTag,
  extractObjectiveSummary,
  extractMetadataPersonas,
  isSystemTagMessage,
  isSpeakerTagOnly
} from './streamParser';

interface TestCase<T> {
  name: string;
  input: any;
  expected: T;
}

const runTests = <T>(testCases: TestCase<T>[], testFn: (input: any) => T, testName: string) => {
  console.log(`\n🧪 ${testName}\n${'='.repeat(60)}`);
  let passed = 0;
  let failed = 0;

  for (const tc of testCases) {
    const result = testFn(tc.input);
    const isMatch = JSON.stringify(result) === JSON.stringify(tc.expected);
    
    if (isMatch) {
      console.log(`✅ PASS: ${tc.name}`);
      passed++;
    } else {
      console.log(`❌ FAIL: ${tc.name}`);
      console.log(`   Expected: ${JSON.stringify(tc.expected)}`);
      console.log(`   Got:      ${JSON.stringify(result)}`);
      failed++;
    }
  }

  console.log(`\n📊 ${testName} Results: ${passed}/${testCases.length} passed, ${failed} failed`);
  return { passed, failed };
};

// cleanAgentName 테스트
const cleanAgentNameTests: TestCase<string>[] = [
  { name: '빈 문자열', input: '', expected: '' },
  { name: 'null 입력', input: null, expected: '' },
  { name: '일반 이름', input: 'Dr. Kim', expected: 'Dr. Kim' },
  { name: 'SPEAKER: 접두사 제거', input: 'SPEAKER:John', expected: 'John' },
  { name: '[SPEAKER:Name] 태그에서 이름 추출', input: '[SPEAKER:Alice]', expected: 'Alice' },
  { name: 'END_SPEAKER 태그 제거', input: 'Bob[END_SPEAKER]', expected: 'Bob' },
  { name: 'METADATA_PERSONAS 태그 제거', input: '[METADATA_PERSONAS]Test[/METADATA_PERSONAS]', expected: 'Test' },
  { name: 'OBJECTIVE_SUMMARY 태그 제거', input: '[OBJECTIVE_SUMMARY]Summary[/OBJECTIVE_SUMMARY]', expected: 'Summary' },
  { name: '복합 태그 제거', input: 'SPEAKER:[SPEAKER:Prof. Lee][END_SPEAKER]', expected: 'Prof. Lee' },
  { name: '공백 정리', input: '  Dr. Park  ', expected: 'Dr. Park' },
];

// isValidAgentName 테스트
const isValidAgentNameTests: TestCase<boolean>[] = [
  { name: '유효한 이름', input: 'Dr. Kim', expected: true },
  { name: '유효한 긴 이름', input: 'Professor Jane Smith', expected: true },
  { name: '빈 문자열', input: '', expected: false },
  { name: 'null', input: null, expected: false },
  { name: '너무 짧은 이름', input: 'A', expected: false },
  { name: '대괄호로 시작', input: '[SPEAKER:Name]', expected: false },
  { name: 'METADATA_PERSONAS 포함', input: 'METADATA_PERSONAS_data', expected: false },
  { name: 'OBJECTIVE_SUMMARY 포함', input: 'test_OBJECTIVE_SUMMARY', expected: false },
  { name: 'SPEAKER 접두사', input: 'SPEAKER:John', expected: false },
  { name: 'END_SPEAKER 포함', input: 'Name[END_SPEAKER]', expected: false },
];

// cleanStreamContent 테스트
const cleanStreamContentTests: TestCase<string>[] = [
  { name: '빈 문자열', input: '', expected: '' },
  { name: '일반 텍스트', input: 'Hello world', expected: 'Hello world' },
  { name: 'SPEAKER 태그 제거', input: '[SPEAKER:John]Hello', expected: 'Hello' },
  { name: 'END_SPEAKER 제거', input: 'Hello[END_SPEAKER]', expected: 'Hello' },
  { name: 'Name: 접두사 제거', input: 'John: Hello there', expected: 'Hello there' },
  { name: 'METADATA 블록 전체 제거', input: 'Before[METADATA_PERSONAS]{"data":"test"}[/METADATA_PERSONAS]After', expected: 'BeforeAfter' },
  { name: 'OBJECTIVE 블록 전체 제거', input: 'Start[OBJECTIVE_SUMMARY]Summary text here[/OBJECTIVE_SUMMARY]End', expected: 'StartEnd' },
  { name: '복합 정리', input: '[SPEAKER:Alice]Alice: Hello world[END_SPEAKER]', expected: 'Hello world' },
  { name: '공백 정리', input: '  Hello  ', expected: 'Hello' },
];

// sanitizeStreamPayload 테스트
interface PayloadInput { rawAgentName: string; rawContent: string; }
const sanitizeStreamPayloadTests: TestCase<{ agentName: string; content: string; isValid: boolean }>[] = [
  { 
    name: '정상 페이로드', 
    input: { rawAgentName: 'Dr. Kim', rawContent: 'Analysis shows...' },
    expected: { agentName: 'Dr. Kim', content: 'Analysis shows...', isValid: true }
  },
  { 
    name: 'SPEAKER 태그 정리', 
    input: { rawAgentName: '[SPEAKER:Alice]', rawContent: 'Alice: My opinion is...' },
    expected: { agentName: 'Alice', content: 'My opinion is...', isValid: true }
  },
  { 
    name: '빈 이름 - 무효', 
    input: { rawAgentName: '', rawContent: 'Some content' },
    expected: { agentName: '', content: 'Some content', isValid: false }
  },
  { 
    name: '빈 콘텐츠 - 무효', 
    input: { rawAgentName: 'John', rawContent: '' },
    expected: { agentName: 'John', content: '', isValid: false }
  },
  { 
    name: '시스템 태그만 포함 - 무효', 
    input: { rawAgentName: '[METADATA_PERSONAS]', rawContent: '[/METADATA_PERSONAS]' },
    expected: { agentName: '', content: '', isValid: false }
  },
  { 
    name: 'METADATA 블록 제거 후 유효', 
    input: { rawAgentName: 'Prof. Lee', rawContent: '[METADATA_PERSONAS]data[/METADATA_PERSONAS]Real content here' },
    expected: { agentName: 'Prof. Lee', content: 'Real content here', isValid: true }
  },
];

// sanitizeMessageContent 테스트
const sanitizeMessageContentTests: TestCase<string>[] = [
  { name: '빈 문자열', input: '', expected: '' },
  { name: 'null 입력', input: null, expected: '' },
  { name: '일반 텍스트', input: 'This is a normal message', expected: 'This is a normal message' },
  { name: 'SPEAKER 태그 제거', input: '[SPEAKER:John]Hello there', expected: 'Hello there' },
  { name: 'END_SPEAKER 제거', input: 'Hello[END_SPEAKER]', expected: 'Hello' },
  { name: 'Name: 접두사 제거', input: '[SPEAKER:Dr. Smith]Dr. Smith: This is my analysis', expected: 'This is my analysis' },
  { name: 'METADATA 블록 전체 제거', input: 'Text[METADATA_PERSONAS][{"name":"John","role":"pro"}][/METADATA_PERSONAS]More', expected: 'TextMore' },
  { name: 'OBJECTIVE 블록 전체 제거', input: 'Before[OBJECTIVE_SUMMARY]The debate summary[/OBJECTIVE_SUMMARY]After', expected: 'BeforeAfter' },
  { name: '복합 정리', input: '[SPEAKER:Alice]Alice: I believe...[END_SPEAKER]', expected: 'I believe...' },
  { name: '다중 태그 정리', input: '[SPEAKER:Bob]Bob: First[END_SPEAKER][SPEAKER:Alice]Alice: Second[END_SPEAKER]', expected: 'First Second' },
  { name: 'JSON 메타데이터 완전 제거', input: '[METADATA_PERSONAS][{"name":"Pro","role":"pro"},{"name":"Con","role":"con"}][/METADATA_PERSONAS]Debate starts', expected: 'Debate starts' },
  { name: '멀티라인 블록 제거', input: '[OBJECTIVE_SUMMARY]\nThis is a\nmultiline summary\n[/OBJECTIVE_SUMMARY]Content', expected: 'Content' },
  { name: '인라인 AI: 패턴 보존', input: 'The AI: roadmap shows progress', expected: 'The AI: roadmap shows progress' },
  { name: '인라인 시간 패턴 보존', input: 'Meeting at 10:30 AM', expected: 'Meeting at 10:30 AM' },
];

// extractSpeakerFromTag 테스트
const extractSpeakerFromTagTests: TestCase<string>[] = [
  { name: '정상 태그', input: '[SPEAKER:Dr. Kim]', expected: 'Dr. Kim' },
  { name: '공백 포함', input: '[SPEAKER:  Alice  ]', expected: 'Alice' },
  { name: '태그 없음', input: 'Just text', expected: '' },
  { name: '빈 이름', input: '[SPEAKER:]', expected: '' },
];

// extractObjectiveSummary 테스트
const extractObjectiveSummaryTests: TestCase<string | null>[] = [
  { name: '정상 추출', input: '[OBJECTIVE_SUMMARY]The summary content[/OBJECTIVE_SUMMARY]', expected: 'The summary content' },
  { name: '공백 정리', input: '[OBJECTIVE_SUMMARY]  Trimmed  [/OBJECTIVE_SUMMARY]', expected: 'Trimmed' },
  { name: '태그 없음', input: 'No summary here', expected: null },
  { name: '시작만 있음', input: '[OBJECTIVE_SUMMARY]Incomplete', expected: null },
];

// isSystemTagMessage 테스트
interface SystemTagInput { agentName: string; content: string; }
const isSystemTagMessageTests: TestCase<boolean>[] = [
  { name: 'METADATA_PERSONAS 이름', input: { agentName: 'METADATA_PERSONAS', content: 'data' }, expected: true },
  { name: 'OBJECTIVE_SUMMARY 이름', input: { agentName: 'OBJECTIVE_SUMMARY', content: 'data' }, expected: true },
  { name: '콘텐츠에 METADATA 태그', input: { agentName: 'John', content: '[METADATA_PERSONAS]data' }, expected: true },
  { name: '정상 메시지', input: { agentName: 'Dr. Kim', content: 'Normal analysis' }, expected: false },
];

// isSpeakerTagOnly 테스트
const isSpeakerTagOnlyTests: TestCase<boolean>[] = [
  { name: 'SPEAKER: 접두사', input: 'SPEAKER:John', expected: true },
  { name: '[SPEAKER 포함', input: '[SPEAKER:Alice]', expected: true },
  { name: 'END_SPEAKER 포함', input: 'Name[END_SPEAKER]', expected: true },
  { name: '정상 이름', input: 'Dr. Kim', expected: false },
];

// 테스트 실행
console.log('\n🔬 Stream Parser Unit Tests\n');
console.log('='.repeat(70));

let totalPassed = 0;
let totalFailed = 0;

const r1 = runTests(cleanAgentNameTests, cleanAgentName, 'cleanAgentName');
totalPassed += r1.passed; totalFailed += r1.failed;

const r2 = runTests(isValidAgentNameTests, isValidAgentName, 'isValidAgentName');
totalPassed += r2.passed; totalFailed += r2.failed;

const r3 = runTests(cleanStreamContentTests, cleanStreamContent, 'cleanStreamContent');
totalPassed += r3.passed; totalFailed += r3.failed;

const r4 = runTests(
  sanitizeStreamPayloadTests, 
  (input: PayloadInput) => sanitizeStreamPayload(input.rawAgentName, input.rawContent),
  'sanitizeStreamPayload'
);
totalPassed += r4.passed; totalFailed += r4.failed;

const r5 = runTests(sanitizeMessageContentTests, sanitizeMessageContent, 'sanitizeMessageContent');
totalPassed += r5.passed; totalFailed += r5.failed;

const r6 = runTests(extractSpeakerFromTagTests, extractSpeakerFromTag, 'extractSpeakerFromTag');
totalPassed += r6.passed; totalFailed += r6.failed;

const r7 = runTests(extractObjectiveSummaryTests, extractObjectiveSummary, 'extractObjectiveSummary');
totalPassed += r7.passed; totalFailed += r7.failed;

const r8 = runTests(
  isSystemTagMessageTests,
  (input: SystemTagInput) => isSystemTagMessage(input.agentName, input.content),
  'isSystemTagMessage'
);
totalPassed += r8.passed; totalFailed += r8.failed;

const r9 = runTests(isSpeakerTagOnlyTests, isSpeakerTagOnly, 'isSpeakerTagOnly');
totalPassed += r9.passed; totalFailed += r9.failed;

console.log('\n' + '='.repeat(70));
console.log(`\n🏆 TOTAL: ${totalPassed}/${totalPassed + totalFailed} passed, ${totalFailed} failed\n`);

if (totalFailed === 0) {
  console.log('✅ All tests passed!\n');
} else {
  console.log('❌ Some tests failed. Please review the output above.\n');
  process.exit(1);
}

export {};
