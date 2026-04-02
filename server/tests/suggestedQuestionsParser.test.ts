/**
 * 🧪 Suggested Questions Parser Test Cases
 * 다양한 LLM 출력 형식에 대한 파서 테스트
 */

// 파서 로직 (searchClient.ts에서 추출)
const parseQuestions = (text: string): string[] => {
  const suggestedQuestionsMarker = '[SUGGESTED_QUESTIONS]';
  const suggestedQuestionsIndex = text.indexOf(suggestedQuestionsMarker);
  
  if (suggestedQuestionsIndex === -1) {
    return [];
  }
  
  const questionsSection = text.substring(suggestedQuestionsIndex + suggestedQuestionsMarker.length);
  
  // 앞의 마크다운 리스트 문법 제거: -, *, 1., 2., 등
  const questionLines = questionsSection.split('\n')
    .map(line => {
      const cleaned = line.trim().replace(/^[-*]\s*/, '').replace(/^\d+\.\s*/, '').trim();
      return cleaned;
    })
    .filter(line => line.length > 0 && /^[📊🕵️🕰️⚖️]/.test(line));
  
  return questionLines.map(line => {
    const colonIndex = line.indexOf(':');
    if (colonIndex !== -1 && colonIndex < 20) {
      return line.substring(colonIndex + 1).trim();
    }
    const spaceAfterEmoji = line.indexOf(' ', 2);
    if (spaceAfterEmoji !== -1 && spaceAfterEmoji < 15) {
      return line.substring(spaceAfterEmoji + 1).trim();
    }
    return line;
  }).filter(q => q.length > 5);
};

// 테스트 케이스
const testCases = [
  {
    name: "표준 형식 - 숫자+이모지",
    input: `[SUGGESTED_QUESTIONS]
1. 📊 비교분석: 내일 날씨 어때?
2. 🕵️ 팩트체크: 맛집 추천해줘`,
    expected: ["내일 날씨 어때?", "맛집 추천해줘"]
  },
  {
    name: "마크다운 불릿 형식 - 하이픈",
    input: `[SUGGESTED_QUESTIONS]
- 📊 비교분석: 오늘 주가 알려줘
- 🕵️ 팩트체크: 삼성전자 실적은?`,
    expected: ["오늘 주가 알려줘", "삼성전자 실적은?"]
  },
  {
    name: "마크다운 불릿 형식 - 별표",
    input: `[SUGGESTED_QUESTIONS]
* 📊 비교분석: 테슬라 주가 전망
* 🕵️ 팩트체크: 엔비디아 실적 분석`,
    expected: ["테슬라 주가 전망", "엔비디아 실적 분석"]
  },
  {
    name: "혼합 형식",
    input: `[SUGGESTED_QUESTIONS]
1. 📊 비교분석: 다음 단계는 무엇인가요?
- 🕵️ 팩트체크: 비용은 얼마죠?
* 🕰️ 타임키퍼: 일정이 어떻게 되나요?
⚖️ 시나리오: 앞으로 어떻게 될까요?`,
    expected: ["다음 단계는 무엇인가요?", "비용은 얼마죠?", "일정이 어떻게 되나요?", "앞으로 어떻게 될까요?"]
  },
  {
    name: "콜론 없는 형식",
    input: `[SUGGESTED_QUESTIONS]
📊 주가 비교 분석해줘
🕵️ 팩트 체크 해줘`,
    expected: ["주가 비교 분석해줘", "팩트 체크 해줘"]
  },
  {
    name: "마커 없음 - 빈 배열 반환",
    input: `토론이 끝났습니다.
다음 질문을 해보세요.`,
    expected: []
  },
  {
    name: "빈 질문 섹션",
    input: `[SUGGESTED_QUESTIONS]


`,
    expected: []
  }
];

// 테스트 실행
console.log("🧪 Suggested Questions Parser Test\n");
console.log("=".repeat(60));

let passed = 0;
let failed = 0;

for (const testCase of testCases) {
  const result = parseQuestions(testCase.input);
  const isMatch = JSON.stringify(result) === JSON.stringify(testCase.expected);
  
  if (isMatch) {
    console.log(`✅ PASS: ${testCase.name}`);
    passed++;
  } else {
    console.log(`❌ FAIL: ${testCase.name}`);
    console.log(`   Expected: ${JSON.stringify(testCase.expected)}`);
    console.log(`   Got:      ${JSON.stringify(result)}`);
    failed++;
  }
}

console.log("\n" + "=".repeat(60));
console.log(`📊 Results: ${passed}/${testCases.length} passed, ${failed} failed`);

// 테이블 형식 출력
console.log("\n📋 Test Case Summary Table:\n");
console.log("| 입력 형식 | 기대 결과 | 통과 |");
console.log("|---|---|---|");
for (const testCase of testCases) {
  const result = parseQuestions(testCase.input);
  const isMatch = JSON.stringify(result) === JSON.stringify(testCase.expected);
  const expectedStr = testCase.expected.length > 0 
    ? `[${testCase.expected.map(e => `"${e.substring(0, 15)}..."`).join(", ")}]`
    : "[]";
  console.log(`| ${testCase.name} | ${expectedStr} | ${isMatch ? "✅" : "❌"} |`);
}

export { parseQuestions };
