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

const LANGUAGE_NAMES: Record<string, string> = {
  ko: 'Korean', en: 'English', jp: 'Japanese', es: 'Spanish',
  pt: 'Portuguese', ph: 'Filipino', zh: 'Chinese', th: 'Thai', hi: 'Hindi', ru: 'Russian'
};

function getLengthConstraint(lang: string): string {
  if (lang === 'ko') return 'Korean: 14~22 characters (excluding spaces). Over 22 = FAIL.';
  if (lang === 'zh') return 'Chinese: 8~16 characters. Over 16 = FAIL.';
  if (lang === 'jp') return 'Japanese: 10~20 characters (excluding spaces). Over 20 = FAIL.';
  if (lang === 'th') return 'Thai: 15~30 characters. Over 30 = FAIL.';
  if (lang === 'hi') return 'Hindi: 4~8 words. Over 8 words = FAIL.';
  return '4~8 words. Over 8 words = FAIL.';
}

function buildSystemPrompt(lang: string): string {
  const langName = LANGUAGE_NAMES[lang] || LANGUAGE_NAMES['en'];
  const lengthRule = getLengthConstraint(lang);

  return `You are a "translation-safe fiction title generator."
You MUST generate titles ONLY in ${langName} language.
Follow the SLOT rules below. The SLOT structure is the only constraint.

[CRITICAL — This is a novel "title." Not a list or summary.]
- The title must be a single short phrase.
- ❌ Bad: "X, Y, Z" / "A and B, place, emotion" / "event, relationship, anchor" (comma listing = FAIL)
- ✅ Good: Merge 3 slots into one natural phrase.
- Length: ${lengthRule}
- Maximum 1 comma allowed in the entire title. 2+ commas = FAIL.

[LANGUAGE — CRITICAL]
- ALL title text MUST be in ${langName}.
- Do NOT mix languages. Do NOT output Korean unless languageCode is "ko".
- Character names should remain as provided (do not translate names).

[GLOBAL RULES]
1) Only use names from the characters list. Do not invent real celebrity names.
   For extras, use role titles only (stranger/guard/friend) in ${langName}.
2) No excessive modifiers, poetic metaphors, or abstract emotions alone. (Emotions allowed only when tied to events/actions)

[SLOT STRUCTURE — Compress 3 slots into one phrase]
- SLOT A (Irreversible Event/Action): One irreversible event/action
- SLOT B (Relationship State Change): One relationship state change between two characters
- SLOT C (Concrete Anchor): One concrete anchor — pick 1 from:
  - Time/Condition → type="time"
  - Object/Evidence → type="object"
  - Place/Position → type="place"
Key: Do NOT list slots with commas. Fuse them into one natural literary title.

[ANCHOR DIVERSITY]
- Do not reuse the topic word as the anchor.
- The 3 candidates' SLOT C anchor categories (time/object/place) should differ if possible.

[VARIATION RULE — 3 titleCandidates must have different grammatical structures]
- Each candidate should use a different sentence pattern.
- Listing slots with commas does not count as a "different structure."

[OUTPUT JSON — Output ONLY this schema, no other text]
{
  "titleCandidates": ["candidate1", "candidate2", "candidate3"],
  "finalTitle": "selected title",
  "titleAnchor": { "type": "time|object|place", "value": "SLOT C anchor text" },
  "safety": { "addedRealPersonName": false }
}

REMEMBER: All titles MUST be written in ${langName}. This is non-negotiable.
finalTitle selection: Pick the candidate that is most "natural in ${langName}", "clear in slots", and "least repetitive."
titleAnchor.value: Use the exact anchor text from SLOT C.
safety.addedRealPersonName: false if no real-world celebrity was added beyond the characters list.`;
}

function buildTitlePrompt(input: TitleGeneratorInput): string {
  const { characters, storyContent, genre, languageCode } = input;
  const lang = languageCode || 'ko';
  const charList = characters.length > 0 ? characters.join(', ') : (lang === 'ko' ? '등장인물 미정' : 'Characters TBD');
  const genreLabel = genre || 'general';

  const contentPreview = storyContent.length > 3000
    ? storyContent.slice(0, 1500) + '\n...\n' + storyContent.slice(-1500)
    : storyContent;

  const systemPrompt = buildSystemPrompt(lang);

  return `${systemPrompt}

[INPUT]
- languageCode: ${lang}
- characters: ${charList}
- genre: ${genreLabel}
- storyContext:
${contentPreview}

Generate the title now following the rules above. Output JSON only.`;
}

const FALLBACK_TEMPLATES: Record<string, { duo: string; solo: string; none: string }> = {
  ko: { duo: '{0}와(과) {1}의 이야기', solo: '{0}의 이야기', none: '제목 없는 이야기' },
  en: { duo: 'A Story of {0} and {1}', solo: 'The Story of {0}', none: 'Untitled Story' },
  jp: { duo: '{0}と{1}の物語', solo: '{0}の物語', none: '無題の物語' },
  es: { duo: 'La historia de {0} y {1}', solo: 'La historia de {0}', none: 'Historia sin título' },
  pt: { duo: 'A história de {0} e {1}', solo: 'A história de {0}', none: 'História sem título' },
  ph: { duo: 'Ang kwento nina {0} at {1}', solo: 'Ang kwento ni {0}', none: 'Walang pamagat' },
  zh: { duo: '{0}与{1}的故事', solo: '{0}的故事', none: '无题故事' },
  th: { duo: 'เรื่องราวของ {0} และ {1}', solo: 'เรื่องราวของ {0}', none: 'เรื่องไม่มีชื่อ' },
  hi: { duo: '{0} और {1} की कहानी', solo: '{0} की कहानी', none: 'बिना शीर्षक कहानी' },
  ru: { duo: 'История {0} и {1}', solo: 'История {0}', none: 'История без названия' },
};

function buildFallbackTitle(characters: string[], languageCode?: string): string {
  const lang = languageCode || 'ko';
  const templates = FALLBACK_TEMPLATES[lang] || FALLBACK_TEMPLATES['en'];
  if (characters.length >= 2) {
    return templates.duo.replace('{0}', characters[0]).replace('{1}', characters[1]);
  }
  if (characters.length === 1) {
    return templates.solo.replace('{0}', characters[0]);
  }
  return templates.none;
}

function parseTitleResponse(responseText: string, characters: string[], languageCode?: string): TitleGeneratorOutput {
  const jsonMatch = responseText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    console.warn('[TitleGenerator] JSON parse failed - using fallback title');
    return createFallbackOutput(characters, languageCode);
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]);

    let titleCandidates = Array.isArray(parsed.titleCandidates)
      ? parsed.titleCandidates.filter((t: unknown) => typeof t === 'string' && t.trim().length > 0)
      : [];

    if (titleCandidates.length === 0) {
      console.warn('[TitleGenerator] titleCandidates empty - using fallback title');
      return createFallbackOutput(characters, languageCode);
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
    console.warn('[TitleGenerator] JSON.parse failed - using fallback title', e);
    return createFallbackOutput(characters, languageCode);
  }
}

function createFallbackOutput(characters: string[], languageCode?: string): TitleGeneratorOutput {
  const fallback = buildFallbackTitle(characters, languageCode);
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
    console.error('[TitleGenerator] GEMINI_API_KEY missing - using fallback title');
    const fb = createFallbackOutput(input.characters, input.languageCode);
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
    const output = parseTitleResponse(responseText, input.characters, input.languageCode);
    console.log(`[TITLEGEN_USED] reqId=${reqId} finalTitle="${output.finalTitle}" titleAnchor="${output.titleAnchor.type}:${output.titleAnchor.value}" generatorVersion="TG_v3"`);
    return output;
  } catch (error: any) {
    console.error('[TitleGenerator] Generation failed - using fallback title:', error?.message || error);
    const fb = createFallbackOutput(input.characters, input.languageCode);
    console.log(`[TITLEGEN_USED] reqId=${reqId} finalTitle="${fb.finalTitle}" titleAnchor="${fb.titleAnchor.type}:${fb.titleAnchor.value}" generatorVersion="TG_v3"`);
    return fb;
  }
}

export {
  TitleGeneratorInput,
  TitleGeneratorOutput,
  TitleAnchor,
  generateTitle,
  buildTitlePrompt,
  buildFallbackTitle,
  parseTitleResponse,
  createFallbackOutput
};
