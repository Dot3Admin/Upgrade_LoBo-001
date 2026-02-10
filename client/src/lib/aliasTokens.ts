console.log("[ALIAS][BOOT] v=20260211-5");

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

function collectTokensByAppearance(text: string): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  const re = /\{\{(CHAR_\d+(?:_MEMBER_\d+)?)\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (!seen.has(m[1])) {
      seen.add(m[1]);
      ordered.push(m[1]);
    }
  }
  return ordered;
}

function buildABMap(text: string): Record<string, string> {
  const ordered = collectTokensByAppearance(text);
  const abMap: Record<string, string> = {};
  for (let i = 0; i < ordered.length; i++) {
    abMap[ordered[i]] = AB_LABELS[i % AB_LABELS.length];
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
  out = out.replace(/(?<![a-zA-Z])([A-Z])은(?=[^a-zA-Z]|$)/g, "$1는");
  out = out.replace(/(?<![a-zA-Z])([A-Z])이(?=[^a-zA-Z]|$)/g, "$1가");
  out = out.replace(/(?<![a-zA-Z])([A-Z])을(?=[^a-zA-Z]|$)/g, "$1를");
  out = out.replace(/(?<![a-zA-Z])([A-Z])과(?=[^a-zA-Z]|$)/g, "$1와");
  out = out.replace(/(?<![a-zA-Z])([A-Z])으로(?=[^a-zA-Z]|$)/g, "$1로");
  return out;
}

export function fixFirstPersonLead(text: string): string {
  if (!text) return text;

  const boundary = String.raw`(^|[\n\r]|[.!?]\s+)`;
  const name = String.raw`([가-힣A-Za-z0-9][가-힣A-Za-z0-9 _-]{0,20})`;
  const pronoun = String.raw`(나는|내가|나를|나의|나에겐|나에게|나랑|나와|저는|제가|저를|저의|저에겐|저에게|저랑|저와)`;

  const re = new RegExp(`${boundary}${name}\\s+(?!,)${pronoun}`, "g");

  return text.replace(re, (_m, b, _n, p) => `${b}${p}`);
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
  const ordered = collectTokensByAppearance(text);

  for (let i = 0; i < ordered.length; i++) {
    const token = ordered[i];
    const parts = token.match(/^CHAR_(\d+)(?:_MEMBER_(\d+))?$/);
    if (!parts) continue;

    const charNum = parseInt(parts[1], 10);
    const charKey = `CHAR_${charNum}`;
    const userInput = inputs[charKey]?.trim() || "";

    const isMember = !!parts[2];
    if (!isMember && userInput) {
      nameMap[token] = userInput;
    } else {
      nameMap[token] = AB_LABELS[i % AB_LABELS.length];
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
  result = fixFirstPersonLead(result);

  const lenOut = result.length;
  console.log(`[ALIAS][APPLY] lenIn=${lenIn} lenOut=${lenOut} hasNameMap=${hasNameMap}`);

  return result;
}
