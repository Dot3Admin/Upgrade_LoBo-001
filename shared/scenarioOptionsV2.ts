export const GENRE_OPTIONS = [
  { value: "romance", labelKey: "callnask:scenarioOptions.genre.romance" },
  {
    value: "possession",
    labelKey: "callnask:scenarioOptions.genre.possession",
  },
  {
    value: "regression",
    labelKey: "callnask:scenarioOptions.genre.regression",
  },
  { value: "office", labelKey: "callnask:scenarioOptions.genre.office" },
  { value: "school", labelKey: "callnask:scenarioOptions.genre.school" },
  { value: "fantasy", labelKey: "callnask:scenarioOptions.genre.fantasy" },
  { value: "comedy", labelKey: "callnask:scenarioOptions.genre.comedy" },
  { value: "other", labelKey: "callnask:scenarioOptions.genre.other" },
] as const;

export const RELATIONSHIP_OPTIONS = [
  { value: "hatred", labelKey: "callnask:scenarioOptions.relationship.hatred" },
  { value: "rivals", labelKey: "callnask:scenarioOptions.relationship.rivals" },
  { value: "ex", labelKey: "callnask:scenarioOptions.relationship.ex" },
  {
    value: "unrequited",
    labelKey: "callnask:scenarioOptions.relationship.unrequited",
  },
  {
    value: "first_love",
    labelKey: "callnask:scenarioOptions.relationship.first_love",
  },
  {
    value: "arranged_marriage",
    labelKey: "callnask:scenarioOptions.relationship.arranged_marriage",
  },
  {
    value: "mentor_student",
    labelKey: "callnask:scenarioOptions.relationship.mentor_student",
  },
  {
    value: "lifesaver",
    labelKey: "callnask:scenarioOptions.relationship.lifesaver",
  },
  { value: "custom", labelKey: "callnask:scenarioOptions.common.custom" },
] as const;

export const LOCATION_OPTIONS = [
  { value: "office", labelKey: "callnask:scenarioOptions.location.office" },
  { value: "school", labelKey: "callnask:scenarioOptions.location.school" },
  { value: "fantasy", labelKey: "callnask:scenarioOptions.location.fantasy" },
  {
    value: "entertainment",
    labelKey: "callnask:scenarioOptions.location.entertainment",
  },
  { value: "custom", labelKey: "callnask:scenarioOptions.common.custom" },
] as const;

export const TIME_OPTIONS = [
  { value: "modern", labelKey: "callnask:scenarioOptions.time.modern" },
  { value: "past", labelKey: "callnask:scenarioOptions.time.past" },
  { value: "future", labelKey: "callnask:scenarioOptions.time.future" },
  { value: "custom", labelKey: "callnask:scenarioOptions.common.custom" },
] as const;

export const HOOK_OPTIONS = [
  { value: "regression", labelKey: "callnask:scenarioOptions.hook.regression" },
  { value: "possession", labelKey: "callnask:scenarioOptions.hook.possession" },
  { value: "amnesia", labelKey: "callnask:scenarioOptions.hook.amnesia" },
  { value: "isekai", labelKey: "callnask:scenarioOptions.hook.isekai" },
  {
    value: "reincarnation",
    labelKey: "callnask:scenarioOptions.hook.reincarnation",
  },
  { value: "time_slip", labelKey: "callnask:scenarioOptions.hook.time_slip" },
  { value: "superpower", labelKey: "callnask:scenarioOptions.hook.superpower" },
  {
    value: "overpowered",
    labelKey: "callnask:scenarioOptions.hook.overpowered",
  },
  { value: "disguise", labelKey: "callnask:scenarioOptions.hook.disguise" },
  { value: "terminal", labelKey: "callnask:scenarioOptions.hook.terminal" },
  { value: "prophecy", labelKey: "callnask:scenarioOptions.hook.prophecy" },
  { value: "custom", labelKey: "callnask:scenarioOptions.common.custom" },
] as const;

export const TROPE_OPTIONS = [
  {
    value: "fake_dating",
    labelKey: "callnask:scenarioOptions.trope.fake_dating",
  },
  {
    value: "love_triangle",
    labelKey: "callnask:scenarioOptions.trope.love_triangle",
  },
  { value: "contract", labelKey: "callnask:scenarioOptions.trope.contract" },
  {
    value: "alpha_omega",
    labelKey: "callnask:scenarioOptions.trope.alpha_omega",
  },
  {
    value: "guideverse",
    labelKey: "callnask:scenarioOptions.trope.guideverse",
  },
  { value: "nameverse", labelKey: "callnask:scenarioOptions.trope.nameverse" },
  { value: "custom", labelKey: "callnask:scenarioOptions.common.custom" },
] as const;

export const TONE_OPTIONS = [
  { value: "sweet", labelKey: "callnask:scenarioOptions.tone.sweet" },
  { value: "angsty", labelKey: "callnask:scenarioOptions.tone.angsty" },
  {
    value: "lighthearted",
    labelKey: "callnask:scenarioOptions.tone.lighthearted",
  },
  { value: "absurd", labelKey: "callnask:scenarioOptions.tone.absurd" },
  { value: "tense", labelKey: "callnask:scenarioOptions.tone.tense" },
  { value: "dreamy", labelKey: "callnask:scenarioOptions.tone.dreamy" },
  { value: "custom", labelKey: "callnask:scenarioOptions.common.custom" },
] as const;

export const STYLE_OPTIONS = [
  {
    value: "descriptive",
    labelKey: "callnask:scenarioOptions.style.descriptive",
  },
  { value: "dialogue", labelKey: "callnask:scenarioOptions.style.dialogue" },
  {
    value: "inner_monologue",
    labelKey: "callnask:scenarioOptions.style.inner_monologue",
  },
  { value: "cinematic", labelKey: "callnask:scenarioOptions.style.cinematic" },
  {
    value: "first_person",
    labelKey: "callnask:scenarioOptions.style.first_person",
  },
  {
    value: "omniscient",
    labelKey: "callnask:scenarioOptions.style.omniscient",
  },
  { value: "custom", labelKey: "callnask:scenarioOptions.common.custom" },
] as const;

export type GenreValue = (typeof GENRE_OPTIONS)[number]["value"];
export type RelationshipValue = (typeof RELATIONSHIP_OPTIONS)[number]["value"];
export type LocationValue = (typeof LOCATION_OPTIONS)[number]["value"];
export type TimeValue = (typeof TIME_OPTIONS)[number]["value"];
export type HookValue = (typeof HOOK_OPTIONS)[number]["value"];
export type TropeValue = (typeof TROPE_OPTIONS)[number]["value"];
export type ToneValue = (typeof TONE_OPTIONS)[number]["value"];
export type StyleValue = (typeof STYLE_OPTIONS)[number]["value"];

export interface ScenarioOptionsV2 {
  genre: GenreValue;
  genreCustom?: string;
  adultContent: boolean;
  characters: string;
  relationship: RelationshipValue;
  relationshipCustom?: string;
  location: LocationValue;
  locationCustom?: string;
  time: TimeValue;
  timeCustom?: string;
  hook: HookValue;
  hookCustom?: string;
  trope: TropeValue;
  tropeCustom?: string;
  tone: ToneValue;
  toneCustom?: string;
  style: StyleValue;
  styleCustom?: string;
}

export const GENRE_AUTO_FILL: Record<GenreValue, Partial<ScenarioOptionsV2>> = {
  romance: {
    relationship: "first_love",
    location: "office",
    time: "modern",
    hook: "amnesia",
    trope: "fake_dating",
    tone: "sweet",
    style: "dialogue",
  },
  possession: {
    relationship: "arranged_marriage",
    location: "fantasy",
    time: "past",
    hook: "possession",
    trope: "contract",
    tone: "dreamy",
    style: "inner_monologue",
  },
  regression: {
    relationship: "rivals",
    location: "fantasy",
    time: "past",
    hook: "regression",
    trope: "nameverse",
    tone: "tense",
    style: "descriptive",
  },
  office: {
    relationship: "hatred",
    location: "office",
    time: "modern",
    hook: "disguise",
    trope: "contract",
    tone: "tense",
    style: "cinematic",
  },
  school: {
    relationship: "unrequited",
    location: "school",
    time: "modern",
    hook: "time_slip",
    trope: "love_triangle",
    tone: "lighthearted",
    style: "dialogue",
  },
  fantasy: {
    relationship: "lifesaver",
    location: "fantasy",
    time: "past",
    hook: "isekai",
    trope: "overpowered",
    tone: "dreamy",
    style: "cinematic",
  },
  comedy: {
    relationship: "mentor_student",
    location: "school",
    time: "modern",
    hook: "superpower",
    trope: "guideverse",
    tone: "absurd",
    style: "dialogue",
  },
  other: {
    relationship: "custom",
    location: "custom",
    time: "custom",
    hook: "custom",
    trope: "custom",
    tone: "custom",
    style: "custom",
  },
};

export function getGenreFromOptions(
  options: Partial<ScenarioOptionsV2>,
): GenreValue {
  if (options.hook === "possession") return "possession";
  if (options.hook === "regression") return "regression";
  if (options.location === "office" && options.time === "modern")
    return "office";
  if (options.location === "school") return "school";
  if (options.location === "fantasy") return "fantasy";
  if (options.tone === "lighthearted" || options.tone === "absurd")
    return "comedy";
  if (options.tone === "sweet" || options.relationship) return "romance";
  return "other";
}
