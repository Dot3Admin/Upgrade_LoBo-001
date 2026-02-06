interface TitleGeneratorInput {
  characters: string[];
  storyContent: string;
  genre?: string;
  languageCode?: string;
}

interface TitleAnchor {
  type: 'place' | 'time' | 'object' | 'event';
  value: string;
}

interface TitleGeneratorOutput {
  titleCandidates: string[];
  finalTitle: string;
  titleAnchor: TitleAnchor;
  safety: { addedRealPersonName: boolean };
}

const TITLE_SYSTEM_PROMPT = `당신은 소설 제목 전문가입니다. 아래 규칙을 **모두** 반드시 지키세요.

[템플릿 – 3개 후보는 반드시 서로 다른 템플릿을 사용]
T1 = "(인물) + (행위/사건) + (앵커)"  예: "민수가 떠난 새벽 기차"
T2 = "(앵커) + 속(의/에서) + (관계/긴장)"  예: "오래된 편지 속 비밀"
T3 = "(시간/조건절) + (인물) + (상태변화)"  예: "비 오는 밤, 지은이 돌아오다"

[앵커 카테고리 – 후보 3개는 서로 다른 카테고리를 사용]
A = 소품/오브젝트 (편지, 반지, 시계, 앨범, 열쇠, 우산, 일기장 등)
B = 시간대/날씨/계절 (새벽, 한여름, 장마, 눈보라, 자정, 석양 등)
C = 사건/행위 (재회, 고백, 이별, 약속, 도주, 다툼, 키스 등)
D = 추상공간/비유적 장소 (꿈, 기억, 그림자, 미로, 끝자락, 교차로 등)

[절대 금지어 – 아래 단어가 제목에 1글자라도 포함되면 실패]
카페, 창가, 구석, 대기실, 조명

[제목 생성 규칙]
- 제목은 본문에 실제로 등장하거나 합리적으로 유추 가능한 요소만 사용한다.
- 감정어 단독 사용 금지. 반드시 구체 앵커와 결합한다.
- 결말을 직접 드러내지 말고, 상황의 시작이나 긴장 상태까지만 표현한다.
- 한글 기준 공백 제외 14~22자를 목표로 한다.

[번역 안전 규칙]
- 특정 언어·문화에만 통하는 말장난, 관용구, 시적 은유 사용 금지.
- 한 문장 구조로 끝낼 것 (부제, 콜론 남용 금지).
- 번역 시 의미가 유지되도록 주어·행위·대상을 명확히 포함한다.

[이름 규칙]
- 입력에 없는 실존 유명인 이름을 새로 생성하지 않는다.
- 입력에 포함된 이름은 그대로 사용 가능하다.

[출력 규칙]
- titleCandidates 3개: 각각 서로 다른 템플릿(T1/T2/T3) + 서로 다른 앵커 카테고리(A/B/C/D 중 3개).
- 금지어가 포함된 후보는 즉시 폐기하고 다시 생성.
- 번역 안정성이 가장 높은 제목을 finalTitle로 선택.
- JSON 외 다른 텍스트 출력 금지.

[출력 형식]
{
  "titleCandidates": ["후보1(T1)", "후보2(T2)", "후보3(T3)"],
  "finalTitle": "선택된 제목",
  "titleAnchor": { "type": "place|time|object|event", "value": "앵커값" },
  "safety": { "addedRealPersonName": false }
}`;

function buildTitlePrompt(input: TitleGeneratorInput): string {
  const { characters, storyContent, genre, languageCode } = input;
  const charList = characters.length > 0 ? characters.join(', ') : '등장인물 미정';
  const lang = languageCode || 'ko';
  const genreLabel = genre || 'general';

  const contentPreview = storyContent.length > 3000
    ? storyContent.slice(0, 1500) + '\n...\n' + storyContent.slice(-1500)
    : storyContent;

  return `${TITLE_SYSTEM_PROMPT}

[입력 정보]
등장인물: ${charList}
장르: ${genreLabel}

[언어 지시]
제목은 반드시 ${lang === 'ko' ? '한국어' : lang === 'en' ? '영어' : lang === 'ja' ? '일본어' : lang}로 작성하세요.
캐릭터 이름은 원어 그대로 유지하되, 제목의 나머지 부분은 지정된 언어로 작성하세요.

[본문 내용]
${contentPreview}

위 본문을 읽고, 규칙에 따라 제목을 생성하세요.
JSON만 출력하세요.`;
}

function buildFallbackTitle(characters: string[]): string {
  if (characters.length >= 2) {
    return `${characters[0]}와(과) ${characters[1]}의 이야기`;
  }
  if (characters.length === 1) {
    return `${characters[0]}의 이야기`;
  }
  return '제목 없는 이야기';
}

function parseTitleResponse(responseText: string, characters: string[]): TitleGeneratorOutput {
  const jsonMatch = responseText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    console.warn('[TitleGenerator] JSON 파싱 실패 - 폴백 제목 사용');
    return createFallbackOutput(characters);
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]);

    let titleCandidates = Array.isArray(parsed.titleCandidates)
      ? parsed.titleCandidates.filter((t: unknown) => typeof t === 'string' && t.trim().length > 0)
      : [];

    if (titleCandidates.length === 0) {
      console.warn('[TitleGenerator] titleCandidates 비어있음 - 폴백 제목 사용');
      return createFallbackOutput(characters);
    }

    while (titleCandidates.length < 3) {
      titleCandidates.push(titleCandidates[titleCandidates.length - 1]);
    }

    const finalTitle = (typeof parsed.finalTitle === 'string' && parsed.finalTitle.trim().length > 0)
      ? parsed.finalTitle.trim()
      : titleCandidates[0];

    const validAnchorTypes = ['place', 'time', 'object', 'event'];
    const titleAnchor: TitleAnchor = (
      parsed.titleAnchor &&
      validAnchorTypes.includes(parsed.titleAnchor.type) &&
      typeof parsed.titleAnchor.value === 'string'
    )
      ? { type: parsed.titleAnchor.type, value: parsed.titleAnchor.value }
      : { type: 'event', value: 'unknown' };

    const addedRealPersonName = parsed.safety?.addedRealPersonName === true;

    return {
      titleCandidates,
      finalTitle,
      titleAnchor,
      safety: { addedRealPersonName }
    };
  } catch (e) {
    console.warn('[TitleGenerator] JSON.parse 실패 - 폴백 제목 사용', e);
    return createFallbackOutput(characters);
  }
}

function createFallbackOutput(characters: string[]): TitleGeneratorOutput {
  const fallback = buildFallbackTitle(characters);
  return {
    titleCandidates: [fallback, fallback, fallback],
    finalTitle: fallback,
    titleAnchor: { type: 'event', value: 'fallback' },
    safety: { addedRealPersonName: false }
  };
}

async function generateTitle(input: TitleGeneratorInput & { reqId?: string }): Promise<TitleGeneratorOutput> {
  const reqId = input.reqId || Date.now().toString();
  const prompt = buildTitlePrompt(input);

  console.log(`[TITLEGEN_PROMPT_HASH] ${prompt.length}:${prompt.slice(0, 40)} ver=TG_v2`);

  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('[TitleGenerator] GEMINI_API_KEY 없음 - 폴백 제목 사용');
    const fb = createFallbackOutput(input.characters);
    console.log(`[TITLEGEN_USED] reqId=${reqId} finalTitle="${fb.finalTitle}" titleAnchor="${fb.titleAnchor.type}:${fb.titleAnchor.value}" generatorVersion="TG_v2"`);
    return fb;
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });

    const result = await Promise.race([
      model.generateContent(prompt),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('TITLE_GENERATION_TIMEOUT')), 15000)
      )
    ]);

    const responseText = result.response.text();
    const output = parseTitleResponse(responseText, input.characters);
    console.log(`[TITLEGEN_USED] reqId=${reqId} finalTitle="${output.finalTitle}" titleAnchor="${output.titleAnchor.type}:${output.titleAnchor.value}" generatorVersion="TG_v2"`);
    return output;
  } catch (error: any) {
    console.error('[TitleGenerator] 생성 실패 - 폴백 제목 사용:', error?.message || error);
    const fb = createFallbackOutput(input.characters);
    console.log(`[TITLEGEN_USED] reqId=${reqId} finalTitle="${fb.finalTitle}" titleAnchor="${fb.titleAnchor.type}:${fb.titleAnchor.value}" generatorVersion="TG_v2"`);
    return fb;
  }
}

export {
  TitleGeneratorInput,
  TitleGeneratorOutput,
  TitleAnchor,
  TITLE_SYSTEM_PROMPT,
  generateTitle,
  buildTitlePrompt,
  buildFallbackTitle,
  parseTitleResponse,
  createFallbackOutput
};
