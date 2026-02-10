console.log("[ALIAS][BOOT] v=20260211-3");

const RENDER_MARKERS = [
  /<<DIALOGUE>>/g,
  /<<NARRATION>>/g,
  /\*?\*?⚖️?\s*_?_?NARRATOR_?_?\s*\*?\*?\s*/gi,
  /^\s*NARRATOR\s*$/gm,
  /^\s*\[?NARRATOR\]?\s*$/gm,
  /^NARRATOR\s+/gm,
  /\bNARRATOR\b\s*/g,
  /^\*\*⚖️\s*__NARRATOR__\s*\*\*\s*/gm,
];

const AB_LABELS = [
  "A", "B", "C", "D", "E", "F", "G", "H",
  "I", "J", "K", "L", "M", "N", "O", "P",
];

function buildABMap(text: string): Record<string, string> {
  const abMap: Record<string, string> = {};
  let idx = 0;

  const charSlots = new Set<string>();
  const re = /\{\{(CHAR_\d+(?:_MEMBER_\d+)?)\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    charSlots.add(m[1]);
  }

  const sorted = Array.from(charSlots).sort((a, b) => {
    const parseKey = (k: string) => {
      const parts = k.match(/CHAR_(\d+)(?:_MEMBER_(\d+))?/);
      return parts
        ? [parseInt(parts[1], 10), parseInt(parts[2] || "0", 10)]
        : [999, 999];
    };
    const [ac, am] = parseKey(a);
    const [bc, bm] = parseKey(b);
    return ac !== bc ? ac - bc : am - bm;
  });

  for (const key of sorted) {
    abMap[key] = AB_LABELS[idx % AB_LABELS.length];
    idx++;
  }

  return abMap;
}

function stripMarkers(text: string): string {
  let out = text;
  for (const re of RENDER_MARKERS) {
    out = out.replace(re, "");
  }
  return out;
}

export function buildCastingNameMapFromInputs(
  text: string,
  inputs: Record<string, string>
): Record<string, string> {
  const nameMap: Record<string, string> = {};

  const tokens = new Set<string>();
  const re = /\{\{(CHAR_\d+(?:_MEMBER_\d+)?)\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    tokens.add(m[1]);
  }

  const charIndices = new Set<number>();
  for (const token of tokens) {
    const parts = token.match(/^CHAR_(\d+)(?:_MEMBER_(\d+))?$/);
    if (parts) charIndices.add(parseInt(parts[1], 10));
  }

  const sortedCharIndices = Array.from(charIndices).sort((a, b) => a - b);

  for (const token of tokens) {
    const parts = token.match(/^CHAR_(\d+)(?:_MEMBER_(\d+))?$/);
    if (!parts) continue;

    const charIdx = parseInt(parts[1], 10);
    const memberIdx = parts[2] ? parseInt(parts[2], 10) : null;

    const charKey = `CHAR_${charIdx}`;
    const groupName = inputs[charKey]?.trim() || "";

    const baseLetter = AB_LABELS[sortedCharIndices.indexOf(charIdx) % AB_LABELS.length];

    if (memberIdx === null) {
      nameMap[token] = groupName || baseLetter;
    } else {
      const memberSuffix = memberIdx === 1 ? baseLetter : `${baseLetter}${memberIdx}`;
      if (groupName) {
        nameMap[token] = `${groupName}의 ${memberSuffix}`;
      } else {
        nameMap[token] = memberSuffix;
      }
    }
  }

  return nameMap;
}

export function replaceAliasTokens(
  text: string,
  nameMap?: Record<string, string> | null,
  fallbackMode: "AB" | "TOKENS" = "AB"
): string {
  if (!text) return text;

  const lenIn = text.length;
  let result = stripMarkers(text);

  const hasNameMap = !!nameMap && Object.keys(nameMap).length > 0;

  if (hasNameMap && nameMap) {
    const abFallback = buildABMap(result);
    result = result.replace(
      /\{\{(CHAR_\d+(?:_MEMBER_\d+)?)\}\}/g,
      (_match, key: string) => {
        if (nameMap[key] !== undefined) return nameMap[key];
        if (abFallback[key] !== undefined) return abFallback[key];
        return _match;
      }
    );
  } else if (fallbackMode === "AB") {
    const abMap = buildABMap(result);
    result = result.replace(
      /\{\{(CHAR_\d+(?:_MEMBER_\d+)?)\}\}/g,
      (_match, key: string) => {
        if (abMap[key] !== undefined) return abMap[key];
        return _match;
      }
    );
  }

  const lenOut = result.length;
  console.log(`[ALIAS][APPLY] lenIn=${lenIn} lenOut=${lenOut} hasNameMap=${hasNameMap}`);

  return result;
}
