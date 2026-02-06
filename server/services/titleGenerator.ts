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

const TITLE_SYSTEM_PROMPT = `당신은 "번역 안전한 소설 제목 생성기"입니다.
반드시 아래 SLOT 규칙으로만 제목을 만드세요. 금지어 목록은 없으며, SLOT 구조가 유일한 제약입니다.

[CRITICAL — 이것은 소설 "제목"입니다. 나열/요약이 아닙니다]
- 제목은 하나의 짧은 구(phrase)여야 합니다.
- ❌ 나쁜 예: "X, Y, Z" / "A와 B, 장소, 감정" / "사건, 관계, 앵커" (쉼표 나열 = 실패)
- ✅ 좋은 방향: 슬롯 3개를 하나의 자연스러운 문장/구로 녹여 넣으세요.
- 한국어: 공백 제외 14~22자. 22자 초과 = 실패.
- 그 외 언어: 4~8 words. 8 words 초과 = 실패.
- 쉼표(,)는 제목 전체에서 최대 1개까지만 허용. 쉼표 2개 이상 = 실패.

[GLOBAL RULES]
1) characters에 포함된 이름만 사용 가능. 실존 유명인 이름을 새로 만들지 마세요.
   조연이 필요하면 역할명(낯선 사람/경비원/친구)만 사용.
2) 과도한 수식/시적 은유/추상 감정 단독 사용 금지. (감정은 사건/행동에 결합될 때만 허용)

[SLOT STRUCTURE — 3개 슬롯을 하나의 구(phrase)로 압축]
- SLOT A (Irreversible Event/Action): 되돌릴 수 없는 사건/행동 1개
- SLOT B (Relationship State Change): 두 인물 관계의 상태 변화 1개
- SLOT C (Concrete Anchor): 구체 앵커 1개 — 아래 3가지 중 1개만 선택:
  - Time/Condition (시간/상황) → type="time"
  - Object/Evidence (사물/증거) → type="object"
  - Place/Position (공간/위치) → type="place"
핵심: 슬롯을 쉼표로 나열하지 마세요. 하나의 자연스러운 문학적 제목으로 융합하세요.

[ANCHOR DIVERSITY — 토픽 단어를 그대로 앵커로 쓰지 마세요]
- 토픽이 "카페에서 재회"라면, SLOT C 앵커로 "카페"를 쓰지 말고 본문에서 다른 구체적 앵커를 찾으세요.
- 3개 후보의 SLOT C 앵커 카테고리(time/object/place)는 가능하면 서로 다르게 하세요.

[VARIATION RULE — titleCandidates 3개는 서로 다른 문법 구조]
- 3개 후보는 각각 다른 문법 구조를 사용하세요:
  - 서술형("~하다/~했다"), 명사 종결형("~의 ~"), 연체형("~하는 ~") 등
- 슬롯 순서를 쉼표로 나열하는 것은 "다른 구조"로 인정하지 않습니다.

[LANGUAGE ADAPTATION]
languageCode에 맞게 자연스러운 문장으로 작성하되,
슬롯 구조(A/B/C)와 규칙은 모든 언어에서 동일하게 유지하세요.
특정 언어 관용구/말장난/운율/라임은 금지(번역 깨짐).

[OUTPUT JSON — 반드시 아래 스키마로만 출력, JSON 외 텍스트 금지]
{
  "titleCandidates": ["후보1", "후보2", "후보3"],
  "finalTitle": "선택된 제목",
  "titleAnchor": { "type": "time|object|place", "value": "SLOT C 앵커 텍스트" },
  "safety": { "addedRealPersonName": false }
}

finalTitle 선택 규칙:
- 3개 중 가장 "직역이 쉽고(명사/동사 중심)", "슬롯이 명확"하고, "중복 패턴이 덜한" 후보를 선택.
titleAnchor.value는 SLOT C에서 사용한 앵커 텍스트를 그대로 넣으세요.
safety.addedRealPersonName은 characters 밖의 유명 인물을 새로 넣지 않았으면 false.`;

function buildTitlePrompt(input: TitleGeneratorInput): string {
  const { characters, storyContent, genre, languageCode } = input;
  const charList = characters.length > 0 ? characters.join(', ') : '등장인물 미정';
  const lang = languageCode || 'ko';
  const genreLabel = genre || 'general';

  const contentPreview = storyContent.length > 3000
    ? storyContent.slice(0, 1500) + '\n...\n' + storyContent.slice(-1500)
    : storyContent;

  return `${TITLE_SYSTEM_PROMPT}

[INPUT]
- languageCode: ${lang}
- characters: ${charList}
- genre: ${genreLabel}
- storyContext:
${contentPreview}

이제 위 규칙만으로 제목을 생성하세요. JSON만 출력하세요.`;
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

  console.log(`[TITLEGEN_PROMPT_HASH] ${prompt.length}:${prompt.slice(0, 40)} ver=TG_v3`);

  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('[TitleGenerator] GEMINI_API_KEY 없음 - 폴백 제목 사용');
    const fb = createFallbackOutput(input.characters);
    console.log(`[TITLEGEN_USED] reqId=${reqId} finalTitle="${fb.finalTitle}" titleAnchor="${fb.titleAnchor.type}:${fb.titleAnchor.value}" generatorVersion="TG_v3"`);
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
    console.log(`[TITLEGEN_USED] reqId=${reqId} finalTitle="${output.finalTitle}" titleAnchor="${output.titleAnchor.type}:${output.titleAnchor.value}" generatorVersion="TG_v3"`);
    return output;
  } catch (error: any) {
    console.error('[TitleGenerator] 생성 실패 - 폴백 제목 사용:', error?.message || error);
    const fb = createFallbackOutput(input.characters);
    console.log(`[TITLEGEN_USED] reqId=${reqId} finalTitle="${fb.finalTitle}" titleAnchor="${fb.titleAnchor.type}:${fb.titleAnchor.value}" generatorVersion="TG_v3"`);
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
