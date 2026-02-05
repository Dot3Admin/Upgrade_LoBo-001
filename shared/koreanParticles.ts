// ============================================================
// 🇰🇷 한글 조사 유틸리티 (Korean Particle Utilities)
// ============================================================
// 한글 이름 뒤에 오는 조사(와/과, 이/가, 을/를 등)를 
// 받침 유무에 따라 올바르게 선택합니다.

/**
 * 한글 음절의 유니코드 범위: 0xAC00 ~ 0xD7A3
 * 각 음절 = 초성(19) × 중성(21) × 종성(28)
 * 종성 인덱스가 0이면 받침 없음
 */
const HANGUL_START = 0xAC00;
const HANGUL_END = 0xD7A3;
const JONGSUNG_COUNT = 28;

/**
 * 문자열의 마지막 글자에 받침이 있는지 확인
 * @param text 확인할 문자열
 * @returns 받침이 있으면 true, 없거나 한글이 아니면 false
 */
export function hasFinalConsonant(text: string): boolean {
  if (!text || text.length === 0) return false;
  
  const lastChar = text.charAt(text.length - 1);
  const charCode = lastChar.charCodeAt(0);
  
  // 한글 음절 범위 체크
  if (charCode < HANGUL_START || charCode > HANGUL_END) {
    // 한글이 아닌 경우 (영어, 숫자 등)
    // 영어는 일반적으로 받침 없음 처리 (예: BTS와)
    return false;
  }
  
  // 종성 인덱스 계산: (charCode - HANGUL_START) % 28
  const jongsung = (charCode - HANGUL_START) % JONGSUNG_COUNT;
  
  // 종성 인덱스가 0이면 받침 없음
  return jongsung !== 0;
}

/**
 * 조사 타입 정의
 * - wa_gwa: 와/과 (and/with)
 * - i_ga: 이/가 (subject marker)
 * - eul_reul: 을/를 (object marker)
 * - eun_neun: 은/는 (topic marker)
 * - a_ya: 아/야 (vocative - calling someone)
 * - euro_ro: 으로/로 (direction/means)
 */
export type ParticleType = 'wa_gwa' | 'i_ga' | 'eul_reul' | 'eun_neun' | 'a_ya' | 'euro_ro';

/**
 * 받침 유무에 따른 조사 쌍
 * [받침 있을 때, 받침 없을 때]
 */
const PARTICLE_PAIRS: Record<ParticleType, [string, string]> = {
  wa_gwa: ['과', '와'],      // 과(받침O) / 와(받침X)
  i_ga: ['이', '가'],        // 이(받침O) / 가(받침X)
  eul_reul: ['을', '를'],    // 을(받침O) / 를(받침X)
  eun_neun: ['은', '는'],    // 은(받침O) / 는(받침X)
  a_ya: ['아', '야'],        // 아(받침O) / 야(받침X)
  euro_ro: ['으로', '로'],   // 으로(받침O) / 로(받침X, ㄹ받침 포함)
};

/**
 * 조사 선택: 이름에 따라 올바른 조사 반환
 * @param name 이름 (예: "민지", "정국")
 * @param particleType 조사 타입
 * @returns 올바른 조사 (예: "와", "과")
 */
export function getParticle(name: string, particleType: ParticleType): string {
  const pair = PARTICLE_PAIRS[particleType];
  if (!pair) return '';
  
  // 으로/로는 ㄹ 받침일 때 특수 처리
  if (particleType === 'euro_ro' && hasRieulFinal(name)) {
    return '로';
  }
  
  return hasFinalConsonant(name) ? pair[0] : pair[1];
}

/**
 * ㄹ 받침 확인 (으로/로 조사용)
 * @param text 확인할 문자열
 * @returns ㄹ 받침이면 true
 */
function hasRieulFinal(text: string): boolean {
  if (!text || text.length === 0) return false;
  
  const lastChar = text.charAt(text.length - 1);
  const charCode = lastChar.charCodeAt(0);
  
  if (charCode < HANGUL_START || charCode > HANGUL_END) {
    return false;
  }
  
  const jongsung = (charCode - HANGUL_START) % JONGSUNG_COUNT;
  // ㄹ 종성 인덱스는 8
  return jongsung === 8;
}

/**
 * 조사가 포함된 플레이스홀더 패턴 매칭을 위한 정규식
 * 예: {{CHAR_1}}와, {{CHAR_1}}과, {{CHAR_1}}이, {{CHAR_1}}가 등
 */
const PARTICLE_SUFFIX_MAP: Record<string, ParticleType> = {
  '와': 'wa_gwa',
  '과': 'wa_gwa',
  '이': 'i_ga',
  '가': 'i_ga',
  '을': 'eul_reul',
  '를': 'eul_reul',
  '은': 'eun_neun',
  '는': 'eun_neun',
  '아': 'a_ya',
  '야': 'a_ya',
  '으로': 'euro_ro',
  '로': 'euro_ro',
};

/**
 * 모든 조사 패턴 목록 (긴 것부터 매칭)
 */
const ALL_PARTICLES = ['으로', '와', '과', '이', '가', '을', '를', '은', '는', '아', '야', '로'];

/**
 * 텍스트 내 {{CHAR_N}}+조사 패턴을 이름+올바른조사로 치환
 * @param text 원본 텍스트
 * @param nameMap { CHAR_1: "민지", CHAR_2: "정국" } 형식의 매핑
 * @returns 조사가 올바르게 적용된 텍스트
 */
export function hydrateWithParticles(
  text: string,
  nameMap: Record<string, string>
): string {
  let result = text;
  
  for (const [charKey, name] of Object.entries(nameMap)) {
    // 1. 조사가 붙은 패턴 먼저 처리 (긴 조사부터)
    for (const particle of ALL_PARTICLES) {
      const particleType = PARTICLE_SUFFIX_MAP[particle];
      if (!particleType) continue;
      
      const pattern = new RegExp(`\\{\\{${charKey}\\}\\}${particle}`, 'g');
      const correctParticle = getParticle(name, particleType);
      result = result.replace(pattern, `${name}${correctParticle}`);
    }
    
    // 2. 조사 없는 일반 패턴 처리
    const basicPattern = new RegExp(`\\{\\{${charKey}\\}\\}`, 'g');
    result = result.replace(basicPattern, name);
  }
  
  return result;
}

/**
 * 이름과 조사를 올바르게 결합
 * @param name 이름
 * @param particle 조사 (와/과 중 아무거나)
 * @returns 이름 + 올바른 조사
 */
export function combineNameWithParticle(name: string, particle: string): string {
  const particleType = PARTICLE_SUFFIX_MAP[particle];
  if (!particleType) {
    return name + particle; // 알 수 없는 조사는 그대로 붙임
  }
  
  const correctParticle = getParticle(name, particleType);
  return name + correctParticle;
}
