export interface GenrePreset {
  id: number;
  label: string;
  genre: string | null;
  location: string | null;
  era: string | null;
  trope: string | null;
  // 기존 호환성을 위한 optional 필드 (V640에서는 사용하지 않지만 CallNAskUnified에서 참조)
  relationship?: string;
  trigger?: string;
  mood?: string;
  style?: string;
}

export const GENRE_PRESETS: GenrePreset[] = [
  { id: 1, label: "{{인물1}}과 {{인물2}}의 청량한 학원 로맨스", genre: "romance", location: null, era: "modern", trope: "school" },
  { id: 2, label: "{{인물1}}과 {{인물2}}의 설레는 캠퍼스 로맨틱 코미디", genre: "romance", location: "university", era: "modern", trope: "campus" },
  { id: 3, label: "{{인물1}}과 {{인물2}}의 달콤살벌 오피스 로맨스", genre: "romance", location: "office", era: "modern", trope: "rivals" },
  { id: 4, label: "{{인물1}}과 {{인물2}}의 가벼운 일상 로맨스", genre: "romance", location: null, era: "modern", trope: "slice_of_life" },
  { id: 5, label: "{{인물1}}과 {{인물2}}의 애절한 정통 멜로", genre: "romance", location: null, era: null, trope: "melodrama" },
  { id: 6, label: "{{인물1}}과 {{인물2}}의 {{n}}년 지기 단짝 탈출기", genre: "romance", location: null, era: "modern", trope: "childhood_friends" },
  { id: 7, label: "전교 1등 {{인물1}}과 뒷자리 {{인물2}}의 비밀 과외", genre: "romance", location: "school", era: "modern", trope: "mentor_student" },
  { id: 8, label: "우리 집 옆집으로 이사 온 {{인물1}}과 {{인물2}}", genre: "romance", location: "neighborhood", era: "modern", trope: "neighbor" },
  { id: 9, label: "{{인물1}}과 {{인물2}}의 혐관에서 연인까지", genre: "romance", location: null, era: null, trope: "hatred" },
  { id: 10, label: "비 오는 날, 우산 아래 멈춰 선 {{인물1}}과 {{인물2}}", genre: "romance", location: null, era: "modern", trope: "fate" },
  { id: 11, label: "{{인물1}}과 {{인물2}}의 연예계 스캔들", genre: "romance", location: "entertainment", era: "modern", trope: "scandal" },
  { id: 12, label: "무명 배우 {{인물1}}과 톱스타 {{인물2}}의 비밀 리허설", genre: "romance", location: "studio", era: "modern", trope: "disguise" },
  { id: 13, label: "{{인물1}}이 쓴 소설 속 주인공이 된 {{인물2}}", genre: "fantasy", location: null, era: null, trope: "possession" },
  { id: 14, label: "{{인물1}}과 {{인물2}}의 본격 빙의물/이세계물", genre: "fantasy", location: null, era: "past", trope: "isekai" },
  { id: 15, label: "회귀한 {{인물1}}과 그를 기억 못 하는 {{인물2}}", genre: "fantasy", location: null, era: null, trope: "regression" },
  { id: 16, label: "{{인물1}}과 {{인물2}}의 계약직 짝사랑", genre: "romance", location: "office", era: "modern", trope: "unrequited" },
  { id: 17, label: "톱배우 {{인물1}}과 전담 스태프 {{인물2}}의 밀착 케어", genre: "romance", location: "backstage", era: "modern", trope: "secret_relationship" },
  { id: 18, label: "{{인물1}}과 {{인물2}}의 시대를 초월한 환생 로맨스", genre: "romance", location: null, era: null, trope: "reincarnation" },
  { id: 19, label: "{{인물1}}과 {{인물2}}의 서바이벌 오디션 비밀 연애", genre: "romance", location: "broadcast_station", era: "modern", trope: "competition" },
  { id: 20, label: "나를 알아보는 유일한 아이돌 {{인물1}}, 그리고 {{인물2}}", genre: "romance", location: "concert_hall", era: "modern", trope: "secret_identity" },
  { id: 21, label: "{{인물1}}과 {{인물2}}의 가상 현실(VR) 게임 속 로맨스", genre: "fantasy", location: null, era: "future", trope: "virtual_reality" },
  { id: 22, label: "{{인물1}}과 {{인물2}}의 엇갈린 삼각관계", genre: "romance", location: null, era: "modern", trope: "love_triangle" },
  { id: 23, label: "{{인물1}}과 {{인물2}}의 {{n}}년 만의 우연한 재회", genre: "romance", location: null, era: "modern", trope: "reunion" },
  { id: 24, label: "{{인물1}}의 팬사인회에 당첨된 {{인물2}}", genre: "romance", location: null, era: "modern", trope: "fan_and_star" },
  { id: 25, label: "{{인물1}}과 {{인물2}}의 미스터리 추적 스릴러", genre: "thriller", location: null, era: "modern", trope: "mystery" },
  { id: 26, label: "에스퍼 {{인물1}}을 가이드하는 {{인물2}}의 필연적 각인", genre: "romance", location: null, era: "future", trope: "guideverse" },
  { id: 27, label: "{{인물1}}의 몸에 새겨진 운명의 이름, {{인물2}}", genre: "romance", location: null, era: "modern", trope: "nameverse" },
  { id: 28, label: "비밀스러운 저택, {{인물1}}과 {{인물2}}의 본능적 이끌림", genre: "romance", location: "mansion", era: null, trope: "omegaverse" },
  { id: 29, label: "집착하는 황제 {{인물1}}과 도망치는 성녀 {{인물2}}", genre: "fantasy", location: "palace", era: "past", trope: "possession" },
  { id: 30, label: "{{인물1}}을 지키기 위해 빌런이 된 {{인물2}}", genre: "action", location: null, era: "modern", trope: "superpower" },
  { id: 31, label: "잠입 수사 중 사랑에 빠진 {{인물1}}과 {{인물2}}", genre: "thriller", location: null, era: "modern", trope: "undercover" },
  { id: 32, label: "정체를 숨긴 {{인물1}}과 그를 쫓는 탐정 {{인물2}}", genre: "thriller", location: null, era: "modern", trope: "chase" },
  { id: 33, label: "사이버펑크 도시, {{인물1}}과 {{인물2}}의 위험한 도피", genre: "scifi", location: "cybercity", era: "future", trope: "cyberpunk" },
  { id: 34, label: "{{인물1}}과 {{인물2}}, 전생에서 이루지 못한 약속", genre: "romance", location: null, era: "past", trope: "fate" },
  { id: 35, label: "저주받은 괴물 공작 {{인물1}}과 순진한 하녀 {{인물2}}", genre: "fantasy", location: "castle", era: "past", trope: "fairytale" },
  { id: 36, label: "시한부 {{인물1}}의 마지막 여행 파트너가 된 {{인물2}}", genre: "romance", location: null, era: "modern", trope: "terminal_illness" },
  { id: 37, label: "어리바리한 신 {{인물1}}과 사고뭉치 제자 {{인물2}}", genre: "comedy", location: null, era: null, trope: "god_and_human" },
  { id: 38, label: "{{인물1}}과 {{인물2}}, 영혼이 바뀌어버린 아침", genre: "comedy", location: null, era: "modern", trope: "body_swap" },
  { id: 39, label: "인기 스트리머 {{인물1}}의 방송에 난입한 {{인물2}}", genre: "romance", location: "studio", era: "modern", trope: "streaming" },
  { id: 40, label: "{{인물1}}의 최애 캐릭터가 현실로 튀어나왔다? ({{인물2}})", genre: "fantasy", location: null, era: "modern", trope: "fantasy_to_reality" },
  { id: 41, label: "조선으로 타임슬립한 {{인물1}}과 선비 {{인물2}}", genre: "fantasy", location: "joseon", era: "past", trope: "time_slip" },
  { id: 42, label: "{{인물1}}과 {{인물2}}의 치명적인 누아르 로맨스", genre: "thriller", location: null, era: "modern", trope: "noir" },
  { id: 43, label: "{{인물1}}과 {{인물2}}의 동양풍 무협 로맨스", genre: "fantasy", location: null, era: "past", trope: "martial_arts" },
  { id: 44, label: "비밀스러운 정략결혼, {{인물1}}과 {{인물2}}의 첫날밤", genre: "romance", location: null, era: null, trope: "arranged_marriage" },
  { id: 45, label: "{{인물1}}과 {{인물2}}의 힐링 가득한 시골 로맨스", genre: "romance", location: "countryside", era: "modern", trope: "healing" },
  { id: 46, label: "[장르 선택] {{인물1}}과 {{인물2}}의 정통 로맨스", genre: "romance", location: null, era: null, trope: null },
  { id: 47, label: "[장르 선택] {{인물1}}과 {{인물2}}의 판타지 서사", genre: "fantasy", location: null, era: null, trope: null },
  { id: 48, label: "[장르 선택] {{인물1}}과 {{인물2}}의 오피스물", genre: "romance", location: "office", era: "modern", trope: null },
  { id: 49, label: "[장르 선택] {{인물1}}과 {{인물2}}의 학원물", genre: "romance", location: "school", era: "modern", trope: null },
  { id: 50, label: "[장르 선택] {{인물1}}과 {{인물2}}의 예측 불가 랜덤 망상", genre: null, location: null, era: null, trope: null }
];

export function getRandomPreset(): GenrePreset {
  const randomIndex = Math.floor(Math.random() * GENRE_PRESETS.length);
  return GENRE_PRESETS[randomIndex];
}

export function getPresetById(id: number): GenrePreset | undefined {
  return GENRE_PRESETS.find(preset => preset.id === id);
}

// {{n}} 값을 프리셋 ID별로 캐시하여 리렌더링 시 안정적으로 유지
const nValueCache: Map<number, number> = new Map();

/**
 * 프리셋 라벨의 플레이스홀더를 실제 캐릭터 이름으로 치환
 * {{인물1}} → characters[0], {{인물2}} → characters[1]
 * {{n}} → 고정된 랜덤 숫자 (3~10, 프리셋별 캐시)
 */
export function renderPresetLabel(label: string, characters: string[], presetId?: number): string {
  let result = label;
  
  // {{인물1}}, {{인물2}} 치환 (빈 문자열이면 플레이스홀더 그대로 유지)
  const char1 = characters[0]?.trim();
  const char2 = characters[1]?.trim();
  
  if (char1) {
    result = result.replace(/\{\{인물1\}\}/g, char1);
  }
  if (char2) {
    result = result.replace(/\{\{인물2\}\}/g, char2);
  }
  
  // {{n}} → 고정된 랜덤 숫자 (3~10년) - 프리셋별로 캐시하여 리렌더링 안정화
  if (result.includes('{{n}}')) {
    let nValue: number;
    if (presetId !== undefined && nValueCache.has(presetId)) {
      nValue = nValueCache.get(presetId)!;
    } else {
      nValue = Math.floor(Math.random() * 8) + 3;
      if (presetId !== undefined) {
        nValueCache.set(presetId, nValue);
      }
    }
    result = result.replace(/\{\{n\}\}/g, String(nValue));
  }
  
  return result;
}

/**
 * {{n}} 캐시 초기화 (새 세션 시작 시 호출)
 */
export function resetNValueCache(): void {
  nValueCache.clear();
}

/**
 * [직접] 접두사가 있는 값에서 실제 키워드 추출
 * "[직접] 악역 영애" → { isDirect: true, keyword: "악역 영애" }
 */
export function extractDirectInputValue(value: string): { isDirect: boolean; keyword: string } {
  if (value.startsWith("[직접]")) {
    return { isDirect: true, keyword: value.replace("[직접]", "").trim() };
  }
  return { isDirect: false, keyword: value };
}
