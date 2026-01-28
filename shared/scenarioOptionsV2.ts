export const GENRE_OPTIONS = [
  { value: 'romance', label: '로맨스' },
  { value: 'possession', label: '빙의물' },
  { value: 'regression', label: '회귀물' },
  { value: 'office', label: '오피스물' },
  { value: 'school', label: '학원물' },
  { value: 'fantasy', label: '판타지' },
  { value: 'comedy', label: '코미디' },
  { value: 'other', label: '기타' },
] as const;

export const RELATIONSHIP_OPTIONS = [
  { value: 'hatred', label: '혐오하는 관계' },
  { value: 'first_love', label: '첫사랑' },
  { value: 'ex', label: '전 애인' },
  { value: 'unrequited', label: '짝사랑' },
  { value: 'arranged_marriage', label: '정략 결혼' },
  { value: 'mentor_student', label: '스승과 제자' },
  { value: 'rivals', label: '경쟁 상대' },
  { value: 'lifesaver', label: '생명의 은인' },
  { value: 'custom', label: '직접 입력' },
] as const;

export const LOCATION_OPTIONS = [
  { value: 'office', label: '오피스' },
  { value: 'school', label: '학원' },
  { value: 'fantasy', label: '판타지' },
  { value: 'entertainment', label: '연예계' },
  { value: 'custom', label: '직접 입력' },
] as const;

export const TIME_OPTIONS = [
  { value: 'modern', label: '현대' },
  { value: 'past', label: '과거' },
  { value: 'future', label: '미래' },
  { value: 'custom', label: '직접 입력' },
] as const;

export const HOOK_OPTIONS = [
  { value: 'regression', label: '회귀' },
  { value: 'possession', label: '빙의' },
  { value: 'reincarnation', label: '환생' },
  { value: 'time_slip', label: '타임슬립' },
  { value: 'isekai', label: '이세계 소환' },
  { value: 'superpower', label: '초능력' },
  { value: 'overpowered', label: '먼치킨' },
  { value: 'disguise', label: '신분 위장' },
  { value: 'terminal', label: '시한부' },
  { value: 'amnesia', label: '기억상실' },
  { value: 'prophecy', label: '예언' },
  { value: 'custom', label: '직접 입력' },
] as const;

export const TROPE_OPTIONS = [
  { value: 'love_triangle', label: '삼각관계' },
  { value: 'fake_dating', label: '가짜 연애' },
  { value: 'contract', label: '계약 관계' },
  { value: 'alpha_omega', label: '알파오메가' },
  { value: 'guideverse', label: '가이드버스' },
  { value: 'nameverse', label: '네임버스' },
  { value: 'overpowered', label: '먼치킨' },
  { value: 'custom', label: '직접 입력' },
] as const;

export const TONE_OPTIONS = [
  { value: 'sweet', label: '달달한' },
  { value: 'angsty', label: '피폐한' },
  { value: 'lighthearted', label: '유쾌한' },
  { value: 'absurd', label: '병맛' },
  { value: 'tense', label: '긴장감' },
  { value: 'dreamy', label: '몽환적' },
  { value: 'custom', label: '직접 입력' },
] as const;

export const STYLE_OPTIONS = [
  { value: 'descriptive', label: '묘사 중심' },
  { value: 'dialogue', label: '대화 중심' },
  { value: 'inner_monologue', label: '내면 독백' },
  { value: 'cinematic', label: '영화적' },
  { value: 'first_person', label: '1인칭 시점' },
  { value: 'omniscient', label: '전지적 시점' },
  { value: 'custom', label: '직접 입력' },
] as const;

export type GenreValue = typeof GENRE_OPTIONS[number]['value'];
export type RelationshipValue = typeof RELATIONSHIP_OPTIONS[number]['value'];
export type LocationValue = typeof LOCATION_OPTIONS[number]['value'];
export type TimeValue = typeof TIME_OPTIONS[number]['value'];
export type HookValue = typeof HOOK_OPTIONS[number]['value'];
export type TropeValue = typeof TROPE_OPTIONS[number]['value'];
export type ToneValue = typeof TONE_OPTIONS[number]['value'];
export type StyleValue = typeof STYLE_OPTIONS[number]['value'];

export interface ScenarioOptionsV2 {
  genre: GenreValue;
  genreCustom?: string; // V600.2: 기타 장르 커스텀 이름 (예: 스릴러, SF, 액션)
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
    relationship: 'first_love', 
    location: 'office', 
    time: 'modern', 
    hook: 'amnesia', 
    trope: 'fake_dating', 
    tone: 'sweet', 
    style: 'dialogue' 
  },
  possession: { 
    relationship: 'arranged_marriage', 
    location: 'fantasy', 
    time: 'past', 
    hook: 'possession', 
    trope: 'contract', 
    tone: 'dreamy', 
    style: 'inner_monologue' 
  },
  regression: { 
    relationship: 'rivals', 
    location: 'fantasy', 
    time: 'past', 
    hook: 'regression', 
    trope: 'nameverse', 
    tone: 'tense', 
    style: 'descriptive' 
  },
  office: { 
    relationship: 'hatred', 
    location: 'office', 
    time: 'modern', 
    hook: 'disguise', 
    trope: 'contract', 
    tone: 'tense', 
    style: 'cinematic' 
  },
  school: { 
    relationship: 'unrequited', 
    location: 'school', 
    time: 'modern', 
    hook: 'time_slip', 
    trope: 'love_triangle', 
    tone: 'lighthearted', 
    style: 'dialogue' 
  },
  fantasy: { 
    relationship: 'lifesaver', 
    location: 'fantasy', 
    time: 'past', 
    hook: 'isekai', 
    trope: 'overpowered', 
    tone: 'dreamy', 
    style: 'cinematic' 
  },
  comedy: { 
    relationship: 'mentor_student', 
    location: 'school', 
    time: 'modern', 
    hook: 'superpower', 
    trope: 'guideverse', 
    tone: 'absurd', 
    style: 'dialogue' 
  },
  other: { 
    relationship: 'custom', 
    location: 'custom', 
    time: 'custom', 
    hook: 'custom', 
    trope: 'custom', 
    tone: 'custom', 
    style: 'custom' 
  },
};

export function getGenreFromOptions(options: Partial<ScenarioOptionsV2>): GenreValue {
  if (options.hook === 'possession') return 'possession';
  if (options.hook === 'regression') return 'regression';
  if (options.location === 'office' && options.time === 'modern') return 'office';
  if (options.location === 'school') return 'school';
  if (options.location === 'fantasy') return 'fantasy';
  if (options.tone === 'lighthearted' || options.tone === 'absurd') return 'comedy';
  if (options.tone === 'sweet' || options.relationship) return 'romance';
  return 'other';
}
