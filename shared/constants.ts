// ═══════════════════════════════════════════════════════════════════════════
// 시스템 태그 (System Tags)
// LLM 응답 파싱에 사용되는 마커 태그
// ═══════════════════════════════════════════════════════════════════════════
export const SYSTEM_TAGS = {
  METADATA_PERSONAS_START: '[METADATA_PERSONAS]',
  METADATA_PERSONAS_END: '[/METADATA_PERSONAS]',
  OBJECTIVE_SUMMARY_START: '[OBJECTIVE_SUMMARY]',
  OBJECTIVE_SUMMARY_END: '[/OBJECTIVE_SUMMARY]',
  SPEAKER_PREFIX: '[SPEAKER:',
  SPEAKER_SUFFIX: ']',
  END_SPEAKER: '[END_SPEAKER]',
  SUGGESTED_QUESTIONS: '[SUGGESTED_QUESTIONS]',
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// 스트림 구분자 (Stream Delimiter)
// 스트리밍 응답에서 각 발언을 구분하는 구분자
// ═══════════════════════════════════════════════════════════════════════════
export const STREAM_DELIMITER = '|||';

// ═══════════════════════════════════════════════════════════════════════════
// 페르소나 설정 (Persona Configuration)
// 토론에 참여하는 페르소나 수 관련 설정
// ═══════════════════════════════════════════════════════════════════════════
export const PERSONA_CONFIG = {
  MIN_PERSONAS: 10,
  MAX_PERSONAS: 12,
  INITIAL_SPEAKERS: 2,
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// 타임아웃 설정 (Timeout Configuration)
// 각종 API 호출 및 스트리밍 관련 타임아웃 (밀리초)
// ═══════════════════════════════════════════════════════════════════════════
export const TIMEOUT_CONFIG = {
  STREAM_TIMEOUT_MS: 180000,
  CACHE_STREAM_TIMEOUT_MS: 30000,
  EVIDENCE_TIMEOUT_MS: 3000,
  API_TIMEOUT_MS: 30000,
  SEARCH_TIMEOUT_MS: 8000,
  DEEP_SEARCH_TIMEOUT_MS: 15000,
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// 유틸리티 함수 (Utility Functions)
// ═══════════════════════════════════════════════════════════════════════════
export function createSpeakerTag(name: string): string {
  return `${SYSTEM_TAGS.SPEAKER_PREFIX}${name}${SYSTEM_TAGS.SPEAKER_SUFFIX}`;
}

export function createSpeakerBlockRegex(): RegExp {
  return /\[SPEAKER:([^\]]+)\]([\s\S]*?)\[END_SPEAKER\]/g;
}

export const SYSTEM_TAG_NAMES = [
  'METADATA_PERSONAS',
  'OBJECTIVE_SUMMARY',
  '/METADATA_PERSONAS',
  '/OBJECTIVE_SUMMARY',
] as const;
