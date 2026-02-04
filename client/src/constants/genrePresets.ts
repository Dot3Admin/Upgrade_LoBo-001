export interface GenrePreset {
  id: number;
  labelKey: string;
  genre: string | null;
  location: string | null;
  era: string | null;
  trope: string | null;
  relationship?: string;
  trigger?: string;
  mood?: string;
  style?: string;
}

export const GENRE_PRESETS: GenrePreset[] = [
  { id: 1, labelKey: "genrePresets.genrePreset1", genre: "romance", location: null, era: "modern", trope: "school" },
  { id: 2, labelKey: "genrePresets.genrePreset2", genre: "romance", location: "university", era: "modern", trope: "campus" },
  { id: 3, labelKey: "genrePresets.genrePreset3", genre: "romance", location: "office", era: "modern", trope: "rivals" },
  { id: 4, labelKey: "genrePresets.genrePreset4", genre: "romance", location: null, era: "modern", trope: "slice_of_life" },
  { id: 5, labelKey: "genrePresets.genrePreset5", genre: "romance", location: null, era: null, trope: "melodrama" },
  { id: 6, labelKey: "genrePresets.genrePreset6", genre: "romance", location: null, era: "modern", trope: "childhood_friends" },
  { id: 7, labelKey: "genrePresets.genrePreset7", genre: "romance", location: "school", era: "modern", trope: "mentor_student" },
  { id: 8, labelKey: "genrePresets.genrePreset8", genre: "romance", location: "neighborhood", era: "modern", trope: "neighbor" },
  { id: 9, labelKey: "genrePresets.genrePreset9", genre: "romance", location: null, era: null, trope: "hatred" },
  { id: 10, labelKey: "genrePresets.genrePreset10", genre: "romance", location: null, era: "modern", trope: "fate" },
  { id: 11, labelKey: "genrePresets.genrePreset11", genre: "romance", location: "entertainment", era: "modern", trope: "scandal" },
  { id: 12, labelKey: "genrePresets.genrePreset12", genre: "romance", location: "studio", era: "modern", trope: "disguise" },
  { id: 13, labelKey: "genrePresets.genrePreset13", genre: "fantasy", location: null, era: null, trope: "possession" },
  { id: 14, labelKey: "genrePresets.genrePreset14", genre: "fantasy", location: null, era: "past", trope: "isekai" },
  { id: 15, labelKey: "genrePresets.genrePreset15", genre: "fantasy", location: null, era: null, trope: "regression" },
  { id: 16, labelKey: "genrePresets.genrePreset16", genre: "romance", location: "office", era: "modern", trope: "unrequited" },
  { id: 17, labelKey: "genrePresets.genrePreset17", genre: "romance", location: "backstage", era: "modern", trope: "secret_relationship" },
  { id: 18, labelKey: "genrePresets.genrePreset18", genre: "romance", location: null, era: null, trope: "reincarnation" },
  { id: 19, labelKey: "genrePresets.genrePreset19", genre: "romance", location: "broadcast_station", era: "modern", trope: "competition" },
  { id: 20, labelKey: "genrePresets.genrePreset20", genre: "romance", location: "concert_hall", era: "modern", trope: "secret_identity" },
  { id: 21, labelKey: "genrePresets.genrePreset21", genre: "fantasy", location: null, era: "future", trope: "virtual_reality" },
  { id: 22, labelKey: "genrePresets.genrePreset22", genre: "romance", location: null, era: "modern", trope: "love_triangle" },
  { id: 23, labelKey: "genrePresets.genrePreset23", genre: "romance", location: null, era: "modern", trope: "reunion" },
  { id: 24, labelKey: "genrePresets.genrePreset24", genre: "romance", location: null, era: "modern", trope: "fan_and_star" },
  { id: 25, labelKey: "genrePresets.genrePreset25", genre: "thriller", location: null, era: "modern", trope: "mystery" },
  { id: 26, labelKey: "genrePresets.genrePreset26", genre: "romance", location: null, era: "future", trope: "guideverse" },
  { id: 27, labelKey: "genrePresets.genrePreset27", genre: "romance", location: null, era: "modern", trope: "nameverse" },
  { id: 28, labelKey: "genrePresets.genrePreset28", genre: "romance", location: "mansion", era: null, trope: "omegaverse" },
  { id: 29, labelKey: "genrePresets.genrePreset29", genre: "fantasy", location: "palace", era: "past", trope: "possession" },
  { id: 30, labelKey: "genrePresets.genrePreset30", genre: "action", location: null, era: "modern", trope: "superpower" },
  { id: 31, labelKey: "genrePresets.genrePreset31", genre: "thriller", location: null, era: "modern", trope: "undercover" },
  { id: 32, labelKey: "genrePresets.genrePreset32", genre: "thriller", location: null, era: "modern", trope: "chase" },
  { id: 33, labelKey: "genrePresets.genrePreset33", genre: "scifi", location: "cybercity", era: "future", trope: "cyberpunk" },
  { id: 34, labelKey: "genrePresets.genrePreset34", genre: "romance", location: null, era: "past", trope: "fate" },
  { id: 35, labelKey: "genrePresets.genrePreset35", genre: "fantasy", location: "castle", era: "past", trope: "fairytale" },
  { id: 36, labelKey: "genrePresets.genrePreset36", genre: "romance", location: null, era: "modern", trope: "terminal_illness" },
  { id: 37, labelKey: "genrePresets.genrePreset37", genre: "comedy", location: null, era: null, trope: "god_and_human" },
  { id: 38, labelKey: "genrePresets.genrePreset38", genre: "comedy", location: null, era: "modern", trope: "body_swap" },
  { id: 39, labelKey: "genrePresets.genrePreset39", genre: "romance", location: "studio", era: "modern", trope: "streaming" },
  { id: 40, labelKey: "genrePresets.genrePreset40", genre: "fantasy", location: null, era: "modern", trope: "fantasy_to_reality" },
  { id: 41, labelKey: "genrePresets.genrePreset41", genre: "fantasy", location: "joseon", era: "past", trope: "time_slip" },
  { id: 42, labelKey: "genrePresets.genrePreset42", genre: "thriller", location: null, era: "modern", trope: "noir" },
  { id: 43, labelKey: "genrePresets.genrePreset43", genre: "fantasy", location: null, era: "past", trope: "martial_arts" },
  { id: 44, labelKey: "genrePresets.genrePreset44", genre: "romance", location: null, era: null, trope: "arranged_marriage" },
  { id: 45, labelKey: "genrePresets.genrePreset45", genre: "romance", location: "countryside", era: "modern", trope: "healing" },
  { id: 46, labelKey: "genrePresets.genrePreset46", genre: "romance", location: null, era: null, trope: null },
  { id: 47, labelKey: "genrePresets.genrePreset47", genre: "fantasy", location: null, era: null, trope: null },
  { id: 48, labelKey: "genrePresets.genrePreset48", genre: "romance", location: "office", era: "modern", trope: null },
  { id: 49, labelKey: "genrePresets.genrePreset49", genre: "romance", location: "school", era: "modern", trope: null },
  { id: 50, labelKey: "genrePresets.genrePreset50", genre: null, location: null, era: null, trope: null }
];

export function getRandomPreset(): GenrePreset {
  const randomIndex = Math.floor(Math.random() * GENRE_PRESETS.length);
  return GENRE_PRESETS[randomIndex];
}

export function getPresetById(id: number): GenrePreset | undefined {
  return GENRE_PRESETS.find(preset => preset.id === id);
}

const nValueCache: Map<number, number> = new Map();

export function getNValueForPreset(presetId: number): number {
  if (nValueCache.has(presetId)) {
    return nValueCache.get(presetId)!;
  }
  const nValue = Math.floor(Math.random() * 8) + 3;
  nValueCache.set(presetId, nValue);
  return nValue;
}

export function resetNValueCache(): void {
  nValueCache.clear();
}

export function extractDirectInputValue(value: string): { isDirect: boolean; keyword: string } {
  if (value.startsWith("[직접]")) {
    return { isDirect: true, keyword: value.replace("[직접]", "").trim() };
  }
  return { isDirect: false, keyword: value };
}
