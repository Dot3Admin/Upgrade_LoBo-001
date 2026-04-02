export const FEATURE_FLAGS = {
  // V536.32: 기본값 true로 변경 - 배포 환경에서 환경 변수가 전달되지 않아도 V2 UI 표시
  USE_HOME_V2: import.meta.env.VITE_USE_HOME_V2 !== 'false',
  // V640.0: myDelu 홈 리뉴얼 - 스택 카드 UI
  USE_MYDELU_HOME: import.meta.env.VITE_USE_MYDELU_HOME === 'true',
} as const;

export function isHomeV2Enabled(): boolean {
  return FEATURE_FLAGS.USE_HOME_V2;
}

export function isMyDeluHomeEnabled(): boolean {
  return FEATURE_FLAGS.USE_MYDELU_HOME;
}
