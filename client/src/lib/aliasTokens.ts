console.log("[ALIAS][BOOT] v=20260211-4");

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

function collectTokens(text: string): string[] {
  const tokens = new Set<string>();
  const re = /\{\{(CHAR_\d+(?:_MEMBER_\d+)?)\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    tokens.add(m[1]);
  }
  return Array.from(tokens).sort((a, b) => {
    const parse = (k: string) => {
      const parts = k.match(/CHAR_(\d+)(?:_MEMBER_(\d+))?/);
      return parts
        ? [parseInt(parts[1], 10), parseInt(parts[2] || "0", 10)]
        : [999, 999];
    };
    const [ac, am] = parse(a);
    const [bc, bm] = parse(b);
    return ac !== bc ? ac - bc : am - bm;
  });
}

function buildABMap(text: string): Record<string, string> {
  const sorted = collectTokens(text);
  const abMap: Record<string, string> = {};
  let idx = 0;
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

function fixKoreanParticles(text: string): string {
  let out = text;
  out = out.replace(/([A-Z])은\b/g, "$1는");
  out = out.replace(/([A-Z])이\b/g, "$1가");
  out = out.replace(/([A-Z])을\b/g, "$1를");
  out = out.replace(/([A-Z])과\b/g, "$1와");
  out = out.replace(/([A-Z])으로\b/g, "$1로");
  return out;
}

function fixDuplicatePossessives(text: string): string {
  let out = text;
  out = out.replace(/([가-힣A-Za-z0-9]+)의\s+\1의/g, "$1의");
  out = out.replace(/([가-힣A-Za-z0-9]+)의\s+\1([은는이가을를과와로])/g, "$1$2");
  return out;
}

export function buildCastingNameMapFromInputs(
  text: string,
  inputs: Record<string, string>
): Record<string, string> {
  const nameMap: Record<string, string> = {};
  const sorted = collectTokens(text);

  let memberIdx = 0;

  for (const token of sorted) {
    const parts = token.match(/^CHAR_(\d+)(?:_MEMBER_(\d+))?$/);
    if (!parts) continue;

    const charNum = parseInt(parts[1], 10);
    const isMember = !!parts[2];
    const charKey = `CHAR_${charNum}`;
    const groupName = inputs[charKey]?.trim() || "";

    if (isMember) {
      const letter = AB_LABELS[memberIdx % AB_LABELS.length];
      memberIdx++;
      nameMap[token] = letter;
    } else {
      nameMap[token] = groupName || AB_LABELS[memberIdx % AB_LABELS.length];
      if (!groupName) memberIdx++;
    }
  }

  const mapStr = Object.entries(nameMap).map(([k, v]) => `${k}=${v}`).join(' ');
  console.log(`[ALIAS][MAP] ${mapStr}`);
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

  result = fixDuplicatePossessives(result);
  result = fixKoreanParticles(result);

  const lenOut = result.length;
  console.log(`[ALIAS][APPLY] lenIn=${lenIn} lenOut=${lenOut} hasNameMap=${hasNameMap}`);

  return result;
}
