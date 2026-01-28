export interface GenrePreset {
  id: number;
  label: string;
  genre: string;
  relationship: string;
  location: string;
  era: string;
  trigger: string;
  trope: string;
  mood: string;
  style: string;
}

// V600.4: 프리셋 값을 드롭다운 option value에 맞는 영어 키로 저장
// [직접] 접두사가 있는 값은 드롭다운에 없는 커스텀 값임
export const GENRE_PRESETS: GenrePreset[] = [
  { id: 1, label: "혐관 오피스", genre: "office", relationship: "enemies", location: "office", era: "modern", trigger: "[직접] 사내 협업 프로젝트", trope: "fake_dating", mood: "fluff", style: "dialogue" },
  { id: 2, label: "회귀 복수극", genre: "regression", relationship: "enemies", location: "[직접] 대기업 본사", era: "modern", trigger: "revenge", trope: "hurt_comfort", mood: "dramatic", style: "cinematic" },
  { id: 3, label: "청량 학원물", genre: "school", relationship: "first_love", location: "school", era: "modern", trigger: "[직접] 여름 방학 축제", trope: "childhood_friends", mood: "fluff", style: "dialogue" },
  { id: 4, label: "오메가버스 저택", genre: "romance", relationship: "strangers", location: "[직접] 비밀스러운 저택", era: "modern", trigger: "[직접] 히트사이클 발현", trope: "[직접] 알파오메가", mood: "angst", style: "internal" },
  { id: 5, label: "가이드버스 기지", genre: "fantasy", relationship: "enemies", location: "[직접] 특수 수용소", era: "future", trigger: "secret_identity", trope: "[직접] 가이드버스", mood: "dramatic", style: "cinematic" },
  { id: 6, label: "악역 영애 빙의", genre: "possession", relationship: "enemies", location: "fantasy", era: "historical", trigger: "bodyswap", trope: "[직접] 악역 영애", mood: "crack", style: "descriptive" },
  { id: 7, label: "재회 로맨스", genre: "romance", relationship: "ex_lovers", location: "[직접] 빗속의 동창회", era: "modern", trigger: "[직접] 5년 만의 우연한 재회", trope: "love_triangle", mood: "angst", style: "internal" },
  { id: 8, label: "연예계 스캔들", genre: "romance", relationship: "enemies", location: "[직접] 연예계", era: "modern", trigger: "secret_identity", trope: "fake_dating", mood: "crack", style: "dialogue" },
  { id: 9, label: "계약직 짝사랑", genre: "office", relationship: "first_love", location: "office", era: "modern", trigger: "contract", trope: "contract", mood: "fluff", style: "dialogue" },
  { id: 10, label: "사극 시한부", genre: "romance", relationship: "strangers", location: "[직접] 몰락한 황궁", era: "historical", trigger: "redemption", trope: "[직접] 신분 차이 로맨스", mood: "angst", style: "descriptive" },
  { id: 11, label: "이세계 용사", genre: "fantasy", relationship: "strangers", location: "fantasy", era: "[직접] 중세 판타지", trigger: "secret_identity", trope: "hurt_comfort", mood: "crack", style: "cinematic" },
  { id: 12, label: "기억상실 추적", genre: "romance", relationship: "ex_lovers", location: "[직접] 미스터리한 사고 현장", era: "modern", trigger: "amnesia", trope: "[직접] 진실 추적자", mood: "dramatic", style: "internal" },
  { id: 13, label: "성녀와 구원", genre: "fantasy", relationship: "first_love", location: "fantasy", era: "historical", trigger: "[직접] 예언", trope: "redemption", mood: "romantic", style: "descriptive" },
  { id: 14, label: "사이버펑크 해킹", genre: "fantasy", relationship: "enemies", location: "[직접] 네온사인 지하 도시", era: "future", trigger: "secret_identity", trope: "[직접] 블랙 해커", mood: "dramatic", style: "cinematic" },
  { id: 15, label: "서브남 구원물", genre: "possession", relationship: "first_love", location: "fantasy", era: "historical", trigger: "bodyswap", trope: "redemption", mood: "angst", style: "internal" },
  { id: 16, label: "황실 정략혼", genre: "fantasy", relationship: "strangers", location: "fantasy", era: "historical", trigger: "[직접] 황권 찬탈 음모", trope: "contract", mood: "fluff", style: "descriptive" },
  { id: 17, label: "비밀 연예계", genre: "romance", relationship: "mentor_student", location: "[직접] 연예계", era: "modern", trigger: "[직접] 서바이벌 오디션", trope: "forbidden", mood: "fluff", style: "dialogue" },
  { id: 18, label: "네임버스 각인", genre: "romance", relationship: "first_love", location: "[직접] 안개 낀 바닷가", era: "modern", trigger: "[직접] 심장 부위의 각인", trope: "[직접] 네임버스", mood: "romantic", style: "internal" },
  { id: 19, label: "학원 환생물", genre: "school", relationship: "first_love", location: "school", era: "modern", trigger: "bodyswap", trope: "childhood_friends", mood: "crack", style: "dialogue" },
  { id: 20, label: "초능력 아카데미", genre: "school", relationship: "enemies", location: "school", era: "modern", trigger: "secret_identity", trope: "hurt_comfort", mood: "dramatic", style: "cinematic" },
  { id: 21, label: "저주받은 동화", genre: "fantasy", relationship: "strangers", location: "fantasy", era: "historical", trigger: "bodyswap", trope: "redemption", mood: "romantic", style: "descriptive" },
  { id: 22, label: "타임슬립 조선", genre: "romance", relationship: "first_love", location: "[직접] 달빛 아래 한옥", era: "historical", trigger: "time_loop", trope: "[직접] 21세기 문명의 충격", mood: "dramatic", style: "cinematic" },
  { id: 23, label: "병맛 신과 제자", genre: "comedy", relationship: "mentor_student", location: "[직접] 구름 위 신전", era: "[직접] 신화 시대", trigger: "[직접] 황당무계한 신의 미션", trope: "[직접] 개그 콤비", mood: "crack", style: "dialogue" },
  { id: 24, label: "톱스타 스폰서", genre: "romance", relationship: "first_love", location: "[직접] 연예계", era: "modern", trigger: "contract", trope: "contract", mood: "fluff", style: "dialogue" },
  { id: 25, label: "학원 삼각관계", genre: "school", relationship: "love_triangle", location: "school", era: "modern", trigger: "[직접] 러브레터 배달 사고", trope: "love_triangle", mood: "angst", style: "internal" },
  { id: 26, label: "마법 서바이벌", genre: "fantasy", relationship: "enemies", location: "school", era: "[직접] 대마법 시대", trigger: "secret_identity", trope: "hurt_comfort", mood: "dramatic", style: "descriptive" },
  { id: 27, label: "히어로와 빌런", genre: "fantasy", relationship: "enemies", location: "[직접] 붕괴된 마천루", era: "modern", trigger: "secret_identity", trope: "[직접] 정체를 숨긴 적수", mood: "dramatic", style: "cinematic" },
  { id: 28, label: "마지막 시한부", genre: "romance", relationship: "strangers", location: "hospital", era: "modern", trigger: "redemption", trope: "hurt_comfort", mood: "angst", style: "internal" },
  { id: 29, label: "누아르 잠입", genre: "romance", relationship: "enemies", location: "[직접] 비 내리는 항구", era: "modern", trigger: "secret_identity", trope: "[직접] 홍콩 누아르 감성", mood: "dramatic", style: "cinematic" },
  { id: 30, label: "오피스 심리전", genre: "office", relationship: "enemies", location: "office", era: "modern", trigger: "[직접] 산업 기밀 유출 사건", trope: "[직접] 보이지 않는 적", mood: "dramatic", style: "descriptive" }
];

export function getRandomPreset(): GenrePreset {
  const randomIndex = Math.floor(Math.random() * GENRE_PRESETS.length);
  return GENRE_PRESETS[randomIndex];
}

export function getPresetById(id: number): GenrePreset | undefined {
  return GENRE_PRESETS.find(preset => preset.id === id);
}

export function extractDirectInputValue(value: string): { isDirect: boolean; keyword: string } {
  if (value.startsWith("[직접]")) {
    return { isDirect: true, keyword: value.replace("[직접]", "").trim() };
  }
  return { isDirect: false, keyword: value };
}

// V600.4: 드롭다운 option value를 직접 사용 - [직접] 값만 undefined 처리
export function mapPresetToDropdownValues(preset: GenrePreset): {
  relationship: string | undefined;
  location: string | undefined;
  time: string | undefined;
  hook: string | undefined;
  trope: string | undefined;
  tone: string | undefined;
  style: string | undefined;
} {
  const { isDirect: isRelDirect } = extractDirectInputValue(preset.relationship);
  const { isDirect: isLocDirect } = extractDirectInputValue(preset.location);
  const { isDirect: isEraDirect } = extractDirectInputValue(preset.era);
  const { isDirect: isTrigDirect } = extractDirectInputValue(preset.trigger);
  const { isDirect: isTropeDirect } = extractDirectInputValue(preset.trope);
  const { isDirect: isMoodDirect } = extractDirectInputValue(preset.mood);
  const { isDirect: isStyleDirect } = extractDirectInputValue(preset.style);

  return {
    relationship: isRelDirect ? undefined : preset.relationship,
    location: isLocDirect ? undefined : preset.location,
    time: isEraDirect ? undefined : preset.era,
    hook: isTrigDirect ? undefined : preset.trigger,
    trope: isTropeDirect ? undefined : preset.trope,
    tone: isMoodDirect ? undefined : preset.mood,
    style: isStyleDirect ? undefined : preset.style,
  };
}
