export const FEATURE_FLAGS = {
  USE_HOME_V2: import.meta.env.VITE_USE_HOME_V2 === 'true',
} as const;

export function isHomeV2Enabled(): boolean {
  return FEATURE_FLAGS.USE_HOME_V2;
}
