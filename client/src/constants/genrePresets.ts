export interface GenrePreset {
  id: number;
  label: string;
  genre: string; // V600.1: 프리셋별 장르 다양화
  relationship: string;
  location: string;
  era: string;
  trigger: string;
  trope: string;
  mood: string;
  style: string;
}

export const GENRE_PRESETS: GenrePreset[] = [
  { id: 1, label: "혐관 오피스", genre: "romance", relationship: "hatred", location: "office", era: "modern", trigger: "[직접] 사내 협업 프로젝트", trope: "fake_dating", mood: "sweet", style: "dialogue" },
  { id: 2, label: "회귀 복수극", genre: "thriller", relationship: "rivals", location: "[직접] 대기업 본사", era: "modern", trigger: "regression", trope: "overpowered", mood: "tense", style: "cinematic" },
  { id: 3, label: "청량 학원물", genre: "romance", relationship: "first_love", location: "school", era: "modern", trigger: "[직접] 여름 방학 축제", trope: "[직접] 소꿉친구", mood: "sweet", style: "dialogue" },
  { id: 4, label: "오메가버스 저택", genre: "romance", relationship: "arranged_marriage", location: "[직접] 비밀스러운 저택", era: "modern", trigger: "[직접] 히트사이클 발현", trope: "alpha_omega", mood: "angsty", style: "inner_monologue" },
  { id: 5, label: "가이드버스 기지", genre: "scifi", relationship: "rivals", location: "[직접] 특수 수용소", era: "future", trigger: "superpower", trope: "guideverse", mood: "tense", style: "cinematic" },
  { id: 6, label: "악역 영애 빙의", genre: "fantasy", relationship: "hatred", location: "fantasy", era: "past", trigger: "possession", trope: "[직접] 악역 영애 (Villainess)", mood: "lighthearted", style: "descriptive" },
  { id: 7, label: "재회 로맨스", genre: "romance", relationship: "ex", location: "[직접] 빗속의 동창회", era: "modern", trigger: "[직접] 5년 만의 우연한 재회", trope: "love_triangle", mood: "angsty", style: "inner_monologue" },
  { id: 8, label: "연예계 스캔들", genre: "romance", relationship: "rivals", location: "entertainment", era: "modern", trigger: "disguise", trope: "[직접] 가짜 열애설", mood: "lighthearted", style: "dialogue" },
  { id: 9, label: "계약직 짝사랑", genre: "romance", relationship: "unrequited", location: "office", era: "modern", trigger: "[직접] 거액의 채무 관계", trope: "contract", mood: "sweet", style: "dialogue" },
  { id: 10, label: "사극 시한부", genre: "romance", relationship: "lifesaver", location: "[직접] 몰락한 황궁", era: "past", trigger: "terminal", trope: "[직접] 신분 차이 로맨스", mood: "angsty", style: "descriptive" },
  { id: 11, label: "이세계 용사", genre: "fantasy", relationship: "lifesaver", location: "fantasy", era: "[직접] 중세 판타지", trigger: "isekai", trope: "overpowered", mood: "lighthearted", style: "cinematic" },
  { id: 12, label: "기억상실 추적", genre: "thriller", relationship: "ex", location: "[직접] 미스터리한 사고 현장", era: "modern", trigger: "amnesia", trope: "[직접] 진실 추적자", mood: "tense", style: "inner_monologue" },
  { id: 13, label: "성녀와 구원", genre: "fantasy", relationship: "unrequited", location: "fantasy", era: "past", trigger: "prophecy", trope: "[직접] 구원자 (Saintess)", mood: "dreamy", style: "descriptive" },
  { id: 14, label: "사이버펑크 해킹", genre: "scifi", relationship: "rivals", location: "[직접] 네온사인 지하 도시", era: "future", trigger: "disguise", trope: "[직접] 블랙 해커", mood: "tense", style: "cinematic" },
  { id: 15, label: "서브남 구원물", genre: "fantasy", relationship: "unrequited", location: "fantasy", era: "past", trigger: "possession", trope: "[직접] 소설 속 조연 구원", mood: "angsty", style: "inner_monologue" },
  { id: 16, label: "황실 정략혼", genre: "fantasy", relationship: "arranged_marriage", location: "fantasy", era: "past", trigger: "[직접] 황권 찬탈 음모", trope: "contract", mood: "sweet", style: "descriptive" },
  { id: 17, label: "비밀 연예계", genre: "romance", relationship: "mentor_student", location: "entertainment", era: "modern", trigger: "[직접] 서바이벌 오디션", trope: "[직접] 비밀 연애", mood: "sweet", style: "dialogue" },
  { id: 18, label: "네임버스 각인", genre: "romance", relationship: "first_love", location: "[직접] 안개 낀 바닷가", era: "modern", trigger: "[직접] 심장 부위의 각인", trope: "nameverse", mood: "dreamy", style: "inner_monologue" },
  { id: 19, label: "학원 환생물", genre: "fantasy", relationship: "first_love", location: "school", era: "modern", trigger: "reincarnation", trope: "[직접] 전생의 약속", mood: "lighthearted", style: "dialogue" },
  { id: 20, label: "초능력 아카데미", genre: "scifi", relationship: "rivals", location: "school", era: "modern", trigger: "superpower", trope: "overpowered", mood: "tense", style: "cinematic" },
  { id: 21, label: "저주받은 동화", genre: "fantasy", relationship: "lifesaver", location: "fantasy", era: "past", trigger: "reincarnation", trope: "[직접] 잠든 숲의 저주 해제", mood: "dreamy", style: "descriptive" },
  { id: 22, label: "타임슬립 조선", genre: "fantasy", relationship: "first_love", location: "[직접] 달빛 아래 한옥", era: "past", trigger: "time_slip", trope: "[직접] 21세기 문명의 충격", mood: "tense", style: "cinematic" },
  { id: 23, label: "병맛 신과 제자", genre: "comedy", relationship: "mentor_student", location: "[직접] 구름 위 신전", era: "[직접] 신화 시대", trigger: "[직접] 황당무계한 신의 미션", trope: "[직접] 개그 콤비", mood: "absurd", style: "dialogue" },
  { id: 24, label: "톱스타 스폰서", genre: "romance", relationship: "unrequited", location: "entertainment", era: "modern", trigger: "[직접] 위험한 스폰서 제안", trope: "contract", mood: "sweet", style: "dialogue" },
  { id: 25, label: "학원 삼각관계", genre: "romance", relationship: "rivals", location: "school", era: "modern", trigger: "[직접] 러브레터 배달 사고", trope: "love_triangle", mood: "angsty", style: "first_person" },
  { id: 26, label: "마법 서바이벌", genre: "fantasy", relationship: "rivals", location: "school", era: "[직접] 대마법 시대", trigger: "superpower", trope: "[직접] 꼴찌의 반란", mood: "tense", style: "omniscient" },
  { id: 27, label: "히어로와 빌런", genre: "action", relationship: "hatred", location: "[직접] 붕괴된 마천루", era: "modern", trigger: "superpower", trope: "[직접] 정체를 숨긴 적수", mood: "tense", style: "cinematic" },
  { id: 28, label: "마지막 시한부", genre: "romance", relationship: "lifesaver", location: "[직접] 하얀 병실", era: "modern", trigger: "terminal", trope: "[직접] 죽기 전 마지막 여행", mood: "angsty", style: "inner_monologue" },
  { id: 29, label: "누아르 잠입", genre: "thriller", relationship: "hatred", location: "[직접] 비 내리는 항구", era: "modern", trigger: "disguise", trope: "[직접] 홍콩 누아르 감성", mood: "tense", style: "cinematic" },
  { id: 30, label: "오피스 심리전", genre: "thriller", relationship: "rivals", location: "office", era: "modern", trigger: "[직접] 산업 기밀 유출 사건", trope: "[직접] 보이지 않는 적", mood: "tense", style: "omniscient" }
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
