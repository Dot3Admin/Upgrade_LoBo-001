/**
 * V539: Gemini 기반 실시간 인물 분석 서비스
 * 하드코딩된 목록 대신 AI가 직접 인물의 정체를 파악하고 
 * 드라이한 아키타입 라벨을 생성
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { logGeminiUsage } from '../utils/tokenLogger';

// 지원 언어
type SupportedLanguage = 'ko' | 'en' | 'ja' | 'zh' | 'es' | 'pt' | 'fil' | 'th' | 'hi' | 'ru';

// 분석 결과 타입
export interface CharacterAnalysisResult {
  name: string;
  personaLabel: string;
  occupation: string;
  occupationDetail?: string;
  isPublicFigure: boolean;
  confidence: number;
  // V539.1: 추가 필드
  gender?: 'male' | 'female' | 'unknown';
  ageGroup?: string; // 10대, 20대, 30대, 40대, 50대+
  storyRole?: 'protagonist' | 'love_interest' | 'rival' | 'supporting' | 'unknown';
  // V541.11: 스토리 언어로 번역된 이름 (원본 언어와 다른 경우)
  translatedName?: string;
}

// 금지 수식어 (드라이한 아키타입 규칙 위반)
const BANNED_ADJECTIVES = [
  '베일에 싸인', '신비로운', '알 수 없는', '정체불명의', '미지의',
  '수수께끼 같은', '호기심을 자극하는', '어둠 속에서', '매력적인 이방인',
  'mysterious', 'enigmatic', 'unknown', 'shadowy', 'secretive',
];

/**
 * V539: Gemini를 사용한 실시간 인물 분석
 * 입력된 인물 이름들을 분석하여 직업적 위상을 추출
 */
export async function analyzeCharacters(
  characterNames: string[],
  language: SupportedLanguage = 'ko'
): Promise<CharacterAnalysisResult[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('[❌ V539] GEMINI_API_KEY 없음');
    return characterNames.map((name, idx) => createFallbackResult(name, language, idx));
  }

  if (!characterNames || characterNames.length === 0) {
    return [];
  }

  const startTime = Date.now();
  
  // 이름 파싱: "이름(설정)" 형식 분리
  const parsedNames = characterNames.map(input => {
    const match = input.match(/^([^(]+)(?:\(([^)]+)\))?$/);
    return {
      original: input,
      name: match ? match[1].trim() : input.trim(),
      traits: match ? match[2]?.trim() : undefined,
    };
  });

  const prompt = buildAnalysisPrompt(parsedNames, language);

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash-lite',
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 2000,
      }
    });

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    // 사용량 로깅
    const usageMetadata = (result.response as any).usageMetadata;
    logGeminiUsage({
      model: 'gemini-2.0-flash-lite',
      promptTokens: usageMetadata?.promptTokenCount || Math.ceil(prompt.length / 4),
      completionTokens: usageMetadata?.candidatesTokenCount || Math.ceil(responseText.length / 4),
      feature: 'character-analyzer-v539',
    }).catch(err => console.error('[V539] 로깅 실패:', err));

    console.log(`[🎭 V539] 인물 분석 완료: ${characterNames.length}명, ${Date.now() - startTime}ms`);

    // JSON 파싱
    const jsonMatch = responseText.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as CharacterAnalysisResult[];
      
      // 금지 수식어 필터링
      return parsed.map(item => ({
        ...item,
        personaLabel: sanitizeLabel(item.personaLabel),
      }));
    }

    console.warn('[V539] JSON 파싱 실패, 폴백 사용');
    return parsedNames.map((p, idx) => createFallbackResult(p.original, language, idx));

  } catch (error) {
    console.error('[V539] Gemini 호출 실패:', error);
    return parsedNames.map((p, idx) => createFallbackResult(p.original, language, idx));
  }
}

/**
 * 분석 프롬프트 생성
 */
function buildAnalysisPrompt(
  parsedNames: Array<{ original: string; name: string; traits?: string }>,
  language: SupportedLanguage
): string {
  const namesForAnalysis = parsedNames
    .map((p, i) => `${i + 1}. "${p.name}"${p.traits ? ` (힌트: ${p.traits})` : ''}`)
    .join('\n');

  const languageInstructions: Record<SupportedLanguage, string> = {
    ko: '한국어로 라벨을 생성하세요.',
    en: 'Generate labels in English.',
    ja: '日本語でラベルを生成してください。',
    zh: '用中文生成标签。',
    es: 'Genera etiquetas en español.',
    pt: 'Gere rótulos em português.',
    fil: 'Bumuo ng mga label sa Filipino.',
    th: 'สร้างป้ายกำกับเป็นภาษาไทย',
    hi: 'हिंदी में लेबल बनाएं।',
    ru: 'Создайте метки на русском языке.',
  };

  return `당신은 인물 분석 전문가입니다. 주어진 인물 이름들을 분석하여 그들의 직업적 위상을 파악하세요.

═══════════════════════════════════════════════════════════════
[드라이한 아키타입 규칙] - 반드시 준수!
═══════════════════════════════════════════════════════════════

1. **실명/조직명 제외**: personaLabel에 실제 이름, 그룹명, 회사명을 절대 포함하지 마세요.
   ❌ "손흥민 선수" → ✅ "국가대표 축구 선수"
   ❌ "BTS 멤버" → ✅ "글로벌 K-POP 그룹 멤버"
   ❌ "삼성 회장" → ✅ "대한민국 재벌 총수"

2. **모호한 수식어 금지**: 다음 표현들은 절대 사용하지 마세요.
   ❌ 베일에 싸인, 신비로운, 알 수 없는, 정체불명의, 미지의
   ❌ mysterious, enigmatic, unknown, shadowy

3. **객관적 위상 명시**: 사회적 지위를 드라이하고 명확하게 표현하세요.
   ✅ "대한민국 재벌 총수", "국가대표 축구 선수", "글로벌 K-POP 그룹 멤버"
   ✅ "톱스타 배우", "대통령", "프로 골퍼"

4. **일반인 처리**: 유명인이 아닌 경우 "민간인" 또는 직업명 사용
   ✅ "회사원", "대학생", "자영업자", "민간인"

═══════════════════════════════════════════════════════════════
분석할 인물:
${namesForAnalysis}

${languageInstructions[language]}

═══════════════════════════════════════════════════════════════
[V539.1 추가 필드]
═══════════════════════════════════════════════════════════════
5. **성별(gender)**: 인물의 성별을 분석하세요. (male/female/unknown)
6. **연령대(ageGroup)**: 대략적인 연령대를 추정하세요. (10대/20대/30대/40대/50대+)
7. **스토리 역할(storyRole)**: 입력 순서를 기반으로 역할을 부여하세요.
   - 첫 번째 인물: "protagonist" (주인공)
   - 두 번째 인물: "love_interest" (로맨스) 또는 "rival" (경쟁)
   - 나머지: "supporting" (조연)

═══════════════════════════════════════════════════════════════
[V541.11 이름 번역 - 스토리 언어 통일]
═══════════════════════════════════════════════════════════════
8. **번역된 이름(translatedName)**: 입력 이름이 스토리 언어(${language})와 다른 언어인 경우, 스토리 언어로 자연스럽게 번역/음역하세요.
   - 한국어 → 영어: "윤아" → "Yoona", "김태희" → "Kim Tae-hee" 또는 "Taehee Kim"
   - 영어 → 한국어: "Trump" → "트럼프", "Taylor" → "테일러"
   - 일본어 → 영어: "田中" → "Tanaka", "さくら" → "Sakura"
   - 입력 이름이 이미 스토리 언어인 경우: translatedName은 원본 이름과 동일하게 설정
   - 가상의 인물이라면 스토리 언어에 맞는 자연스러운 이름으로 번역

JSON 배열로 응답하세요:
[
  {
    "name": "원본 이름",
    "translatedName": "스토리 언어로 번역된 이름",
    "personaLabel": "드라이한 아키타입 라벨 (실명/조직명 없이)",
    "occupation": "직업 카테고리 (ceo|athlete|artist|politician|actor|employee|student|professor|doctor|lawyer|military|royal|noble|other|unknown)",
    "occupationDetail": "상세 직업 설명",
    "isPublicFigure": true/false,
    "confidence": 0.0-1.0,
    "gender": "male|female|unknown",
    "ageGroup": "10대|20대|30대|40대|50대+",
    "storyRole": "protagonist|love_interest|rival|supporting|unknown"
  }
]`;
}

/**
 * 금지 수식어 필터링
 */
function sanitizeLabel(label: string): string {
  if (!label) return label;
  
  let sanitized = label;
  for (const banned of BANNED_ADJECTIVES) {
    sanitized = sanitized.replace(new RegExp(banned, 'gi'), '').trim();
  }
  
  // 빈 라벨 방지
  return sanitized || '민간인';
}

/**
 * 폴백 결과 생성 (API 실패 시)
 */
function createFallbackResult(input: string, language: SupportedLanguage, index: number = 0): CharacterAnalysisResult {
  const match = input.match(/^([^(]+)(?:\(([^)]+)\))?$/);
  const name = match ? match[1].trim() : input.trim();
  const traits = match ? match[2]?.trim() : undefined;
  
  const fallbackLabels: Record<SupportedLanguage, string> = {
    ko: '민간인',
    en: 'civilian',
    ja: '民間人',
    zh: '平民',
    es: 'civil',
    pt: 'civil',
    fil: 'sibilyan',
    th: 'พลเมือง',
    hi: 'नागरिक',
    ru: 'гражданин',
  };
  
  // V539.1: 입력 순서 기반 역할 부여
  const storyRoles: Array<'protagonist' | 'love_interest' | 'supporting'> = ['protagonist', 'love_interest', 'supporting'];
  const storyRole = index === 0 ? 'protagonist' : (index === 1 ? 'love_interest' : 'supporting');
  
  return {
    name,
    translatedName: name, // V541.11: 폴백 시 원본 이름 유지
    personaLabel: traits || fallbackLabels[language],
    occupation: 'unknown',
    isPublicFigure: false,
    confidence: 0.3,
    gender: 'unknown',
    ageGroup: '20대',
    storyRole,
  };
}
