/**
 * 📖 V520.0 Fanfic Types - 확장된 창작 옵션 타입 정의
 * Phase 5 & 6: 분위기/서술/플롯/클리셰 각 10개+ 옵션
 */

export type FanficTone = 
  | 'fluff'      // 달달한
  | 'angst'      // 슬픈
  | 'crack'      // 유쾌한
  | 'dark'       // 어두운
  | 'romantic'   // 로맨틱
  | 'dramatic'   // 극적인
  | 'sensual'    // 관능적
  | 'melancholy' // 피폐한 (NEW)
  | 'chaotic'    // 병맛 (NEW)
  | 'tender'     // 애틋한 (NEW)
  | 'bittersweet' // 씁쓸한 (NEW)
  | 'suspenseful' // 긴장감 (NEW)
  | 'whimsical'; // 몽환적 (NEW)

export type FanficStyle = 
  | 'descriptive' // 묘사 중심
  | 'dialogue'    // 대화 중심
  | 'internal'    // 내면 독백
  | 'cinematic'   // 영화적
  | 'poetic'      // 시적
  | 'minimalist'  // 미니멀
  | 'epistolary'  // 서간체 (NEW)
  | 'stream_of_consciousness' // 의식의 흐름 (NEW)
  | 'retrospective' // 회상체 (NEW)
  | 'omniscient'  // 전지적 시점 (NEW)
  | 'first_person'; // 1인칭 밀착 (NEW)

export type FanficPlot = 
  | 'slice_of_life'    // 일상
  | 'conflict'         // 갈등-해결
  | 'revelation'       // 비밀 폭로
  | 'reunion'          // 재회
  | 'farewell'         // 이별
  | 'confession'       // 고백
  | 'misunderstanding' // 오해-화해
  | 'arranged_marriage' // 정략결혼 (NEW)
  | 'revenge'          // 복수 (NEW)
  | 'rescue'           // 구출 (NEW)
  | 'betrayal'         // 배신 (NEW)
  | 'redemption'       // 속죄 (NEW)
  | 'discovery';       // 발견 (NEW)

export type FanficGenre = 
  | 'romance'
  | 'bromance'
  | 'friendship'
  | 'rivalry'
  | 'family'
  | 'enemies'
  | 'forbidden';

export type FanficTrope = 
  | 'hurt_comfort'      // 상처-위로
  | 'fake_dating'       // 가짜 연애
  | 'jealousy'          // 질투
  | 'amnesia'           // 기억상실
  | 'soulmate'          // 운명적 만남
  | 'time_loop'         // 타임 루프
  | 'role_reversal'     // 역할 반전
  | 'secret_identity'   // 비밀 정체
  | 'childhood_friends' // 소꿉친구
  | 'love_triangle'     // 삼각관계
  | 'hate_to_love'      // 혐관 (NEW)
  | 'forbidden_love'    // 금지된 사랑 (NEW)
  | 'second_chance'     // 두 번째 기회 (NEW)
  | 'forced_proximity'  // 강제 동거 (NEW)
  | 'mutual_pining'     // 짝사랑 (NEW)
  | 'enemies_to_lovers' // 원수에서 연인 (NEW)
  | 'contract_relationship'; // 계약 관계 (NEW)

export type AdultIntensity = 
  | 'none'      // 성인향 없음
  | 'soft'      // 암시적/로맨틱
  | 'medium'    // 기존 성인향 (문학적)
  | 'v300';     // V300 고수위 모드

export interface FanficOptions {
  tone?: FanficTone | FanficTone[];
  style?: FanficStyle | FanficStyle[];
  plot?: FanficPlot | FanficPlot[];
  genre?: FanficGenre;
  trope?: FanficTrope | FanficTrope[];
  adultContent?: boolean;
  adultIntensity?: AdultIntensity;
  // V524: Director's Note dropdown grid properties
  relationship?: string;  // 관계설정
  location?: string;      // 장소
  time?: string;          // 시간/시대
  hook?: string;          // 서사 훅
  isLocked?: {
    tone?: boolean;
    style?: boolean;
    plot?: boolean;
    trope?: boolean;
  };
  aiSuggested?: {
    tone?: FanficTone[];
    style?: FanficStyle[];
    plot?: FanficPlot[];
    trope?: FanficTrope[];
  };
}
