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

export const GENRE_PRESETS: GenrePreset[] = [
  { id: 1, label: "혐관 오피스", genre: "office", relationship: "혐오하는 관계", location: "사무실", era: "현대", trigger: "[직접] 사내 협업 프로젝트", trope: "가짜 연애", mood: "달달한", style: "대화 중심" },
  { id: 2, label: "회귀 복수극", genre: "regression", relationship: "경쟁 상대", location: "[직접] 대기업 본사", era: "현대", trigger: "회귀", trope: "먼치킨", mood: "긴장감", style: "영화적" },
  { id: 3, label: "청량 학원물", genre: "school", relationship: "첫사랑", location: "학교", era: "현대", trigger: "[직접] 여름 방학 축제", trope: "[직접] 소꿉친구", mood: "달달한", style: "대화 중심" },
  { id: 4, label: "오메가버스 저택", genre: "romance", relationship: "정략 결혼", location: "[직접] 비밀스러운 저택", era: "현대", trigger: "[직접] 히트사이클 발현", trope: "알파오메가", mood: "피폐한", style: "내면 독백" },
  { id: 5, label: "가이드버스 기지", genre: "fantasy", relationship: "경쟁 상대", location: "[직접] 특수 수용소", era: "미래", trigger: "초능력", trope: "가이드버스", mood: "긴장감", style: "영화적" },
  { id: 6, label: "악역 영애 빙의", genre: "possession", relationship: "혐오하는 관계", location: "판타지 공간", era: "과거", trigger: "빙의", trope: "[직접] 악역 영애 (Villainess)", mood: "유쾌한", style: "묘사 중심" },
  { id: 7, label: "재회 로맨스", genre: "romance", relationship: "전 애인", location: "[직접] 빗속의 동창회", era: "현대", trigger: "[직접] 5년 만의 우연한 재회", trope: "삼각관계", mood: "피폐한", style: "내면 독백" },
  { id: 8, label: "연예계 스캔들", genre: "romance", relationship: "경쟁 상대", location: "연예계", era: "현대", trigger: "신분 위장", trope: "[직접] 가짜 열애설", mood: "유쾌한", style: "대화 중심" },
  { id: 9, label: "계약직 짝사랑", genre: "office", relationship: "짝사랑", location: "사무실", era: "현대", trigger: "[직접] 거액의 채무 관계", trope: "계약 관계", mood: "달달한", style: "대화 중심" },
  { id: 10, label: "사극 시한부", genre: "romance", relationship: "생명의 은인", location: "[직접] 몰락한 황궁", era: "과거", trigger: "시한부", trope: "[직접] 신분 차이 로맨스", mood: "피폐한", style: "묘사 중심" },
  { id: 11, label: "이세계 용사", genre: "fantasy", relationship: "생명의 은인", location: "판타지 공간", era: "[직접] 중세 판타지", trigger: "이세계 소환", trope: "먼치킨", mood: "유쾌한", style: "영화적" },
  { id: 12, label: "기억상실 추적", genre: "romance", relationship: "전 애인", location: "[직접] 미스터리한 사고 현장", era: "현대", trigger: "기억상실", trope: "[직접] 진실 추적자", mood: "긴장감", style: "내면 독백" },
  { id: 13, label: "성녀와 구원", genre: "fantasy", relationship: "짝사랑", location: "판타지 공간", era: "과거", trigger: "예언", trope: "[직접] 구원자 (Saintess)", mood: "몽환적", style: "묘사 중심" },
  { id: 14, label: "사이버펑크 해킹", genre: "fantasy", relationship: "경쟁 상대", location: "[직접] 네온사인 지하 도시", era: "미래", trigger: "신분 위장", trope: "[직접] 블랙 해커", mood: "긴장감", style: "영화적" },
  { id: 15, label: "서브남 구원물", genre: "possession", relationship: "짝사랑", location: "판타지 공간", era: "과거", trigger: "빙의", trope: "[직접] 소설 속 조연 구원", mood: "피폐한", style: "내면 독백" },
  { id: 16, label: "황실 정략혼", genre: "fantasy", relationship: "정략 결혼", location: "판타지 공간", era: "과거", trigger: "[직접] 황권 찬탈 음모", trope: "계약 관계", mood: "달달한", style: "묘사 중심" },
  { id: 17, label: "비밀 연예계", genre: "romance", relationship: "멘토/제자", location: "연예계", era: "현대", trigger: "[직접] 서바이벌 오디션", trope: "[직접] 비밀 연애", mood: "달달한", style: "대화 중심" },
  { id: 18, label: "네임버스 각인", genre: "romance", relationship: "첫사랑", location: "[직접] 안개 낀 바닷가", era: "현대", trigger: "[직접] 심장 부위의 각인", trope: "네임버스", mood: "몽환적", style: "내면 독백" },
  { id: 19, label: "학원 환생물", genre: "school", relationship: "첫사랑", location: "학교", era: "현대", trigger: "환생", trope: "[직접] 전생의 약속", mood: "유쾌한", style: "대화 중심" },
  { id: 20, label: "초능력 아카데미", genre: "school", relationship: "경쟁 상대", location: "학교", era: "현대", trigger: "초능력", trope: "먼치킨", mood: "긴장감", style: "영화적" },
  { id: 21, label: "저주받은 동화", genre: "fantasy", relationship: "생명의 은인", location: "판타지 공간", era: "과거", trigger: "환생", trope: "[직접] 잠든 숲의 저주 해제", mood: "몽환적", style: "묘사 중심" },
  { id: 22, label: "타임슬립 조선", genre: "romance", relationship: "첫사랑", location: "[직접] 달빛 아래 한옥", era: "과거", trigger: "타임슬립", trope: "[직접] 21세기 문명의 충격", mood: "긴장감", style: "영화적" },
  { id: 23, label: "병맛 신과 제자", genre: "comedy", relationship: "멘토/제자", location: "[직접] 구름 위 신전", era: "[직접] 신화 시대", trigger: "[직접] 황당무계한 신의 미션", trope: "[직접] 개그 콤비", mood: "병맛", style: "대화 중심" },
  { id: 24, label: "톱스타 스폰서", genre: "romance", relationship: "짝사랑", location: "연예계", era: "현대", trigger: "[직접] 위험한 스폰서 제안", trope: "계약 관계", mood: "달달한", style: "대화 중심" },
  { id: 25, label: "학원 삼각관계", genre: "school", relationship: "삼각관계", location: "학교", era: "현대", trigger: "[직접] 러브레터 배달 사고", trope: "삼각관계", mood: "피폐한", style: "1인칭 시점" },
  { id: 26, label: "마법 서바이벌", genre: "fantasy", relationship: "경쟁 상대", location: "학교", era: "[직접] 대마법 시대", trigger: "초능력", trope: "[직접] 꼴찌의 반란", mood: "긴장감", style: "전지적 시점" },
  { id: 27, label: "히어로와 빌런", genre: "fantasy", relationship: "혐오하는 관계", location: "[직접] 붕괴된 마천루", era: "현대", trigger: "초능력", trope: "[직접] 정체를 숨긴 적수", mood: "긴장감", style: "영화적" },
  { id: 28, label: "마지막 시한부", genre: "romance", relationship: "생명의 은인", location: "[직접] 하얀 병실", era: "현대", trigger: "시한부", trope: "[직접] 죽기 전 마지막 여행", mood: "피폐한", style: "내면 독백" },
  { id: 29, label: "누아르 잠입", genre: "romance", relationship: "혐오하는 관계", location: "[직접] 비 내리는 항구", era: "현대", trigger: "신분 위장", trope: "[직접] 홍콩 누아르 감성", mood: "긴장감", style: "영화적" },
  { id: 30, label: "오피스 심리전", genre: "office", relationship: "경쟁 상대", location: "사무실", era: "현대", trigger: "[직접] 산업 기밀 유출 사건", trope: "[직접] 보이지 않는 적", mood: "긴장감", style: "전지적 시점" }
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
