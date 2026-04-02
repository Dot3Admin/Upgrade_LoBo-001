import {
  pgTable,
  text,
  varchar,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
  unique,
  serial,
  integer,
  boolean,
  numeric,
  customType,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

const vector = customType<{ data: number[]; driverData: string }>({
  dataType() {
    return 'vector(3072)';
  },
  toDriver(value: number[]): string {
    return JSON.stringify(value);
  },
  fromDriver(value: string): number[] {
    return JSON.parse(value);
  },
});

// 관계 타입 상수 정의
export const RELATIONSHIP_TYPES = [
  "assistant",
  "mentor",
  "tutor",
  "collaborator",
  "companion",
  "inspirer",
  "debater",
  "interviewer",
  "pm",
  "expert",
  "native_speaker"
] as const;

export type RelationshipType = typeof RELATIONSHIP_TYPES[number];

// 역할 포지션 타입 (대화 스타일)
export const ROLE_POSITIONS = [
  "종합자",     // 균형잡힌 톤, 종합 정리
  "동의형",     // 직선적 동의, 가끔 열정적
  "논쟁형",     // 논쟁적, 자주 질문/반박
  "감성형",     // 시적 표현, 감정적 공감
  "분석형"      // 데이터/팩트 중심, 짧고 간결
] as const;

export type RolePosition = typeof ROLE_POSITIONS[number];

// 캐릭터 아키타입 (캐릭터 본성)
export const CHARACTER_ARCHETYPES = [
  "friendly",    // 친근하고 따뜻한 성격 (해리 포터, 나연)
  "logical",     // 논리적이고 분석적 (헤르미온느, 앨런 튜링)
  "stern",       // 엄격하고 직설적 (스네이프, 소크라테스)
  "heroic",      // 영웅적이고 용감한 (이순신, 잔 다르크)
  "wise",        // 현명하고 사려깊은 (공자, 세종대왕)
  "playful",     // 유쾌하고 장난스러운 (셰익스피어, 모차르트)
  "mysterious"   // 신비롭고 심오한 (다빈치, 융)
] as const;

export type CharacterArchetype = typeof CHARACTER_ARCHETYPES[number];

// Debater 모드 스타일 (관계 톤이 debater일 때 캐릭터별 표현 방식)
export const DEBATER_STYLES = [
  "curious_questions",   // 호기심 많은 질문형 (friendly 캐릭터에 적합)
  "evidence_based",      // 증거 중심 반론 (logical 캐릭터에 적합)
  "direct_critique",     // 직접적 비판 (stern 캐릭터에 적합)
  "strategic_challenge", // 전략적 도전 (heroic 캐릭터에 적합)
  "socratic_method",     // 소크라테스식 문답 (wise 캐릭터에 적합)
  "witty_banter",        // 재치있는 농담 (playful 캐릭터에 적합)
  "philosophical_probe"  // 철학적 탐구 (mysterious 캐릭터에 적합)
] as const;

export type DebaterStyle = typeof DEBATER_STYLES[number];

// 🎭 멀티모달 감정 표현 아바타 - 16가지 감정 타입
export const AVATAR_EMOTION_TYPES = [
  "neutral",      // 기본 (중립)
  "happy",        // 기쁨
  "sad",          // 슬픔
  "angry",        // 화남
  "determined",   // 단호
  "worried",      // 고민
  "thinking",     // 생각중
  "questioning",  // 물음 (?)
  "listening",    // 경청
  "surprised",    // 놀람
  "shocked",      // 충격
  "embarrassed",  // 부끄러움
  "flustered",    // 당황
  "confident",    // 자신감
  "arrogant",     // 거만
  "tired"         // 피곤
] as const;

export type AvatarEmotionType = typeof AVATAR_EMOTION_TYPES[number];

// 감정 한글-영어 매핑
export const EMOTION_KO_EN_MAP: Record<string, AvatarEmotionType> = {
  "기본": "neutral",
  "중립": "neutral",
  "기쁨": "happy",
  "행복": "happy",
  "슬픔": "sad",
  "우울": "sad",
  "화남": "angry",
  "분노": "angry",
  "단호": "determined",
  "결연": "determined",
  "고민": "worried",
  "걱정": "worried",
  "생각중": "thinking",
  "사색": "thinking",
  "물음": "questioning",
  "의문": "questioning",
  "경청": "listening",
  "귀기울임": "listening",
  "놀람": "surprised",
  "놀라움": "surprised",
  "충격": "shocked",
  "경악": "shocked",
  "부끄러움": "embarrassed",
  "수줍음": "embarrassed",
  "당황": "flustered",
  "혼란": "flustered",
  "자신감": "confident",
  "확신": "confident",
  "거만": "arrogant",
  "오만": "arrogant",
  "피곤": "tired",
  "지침": "tired"
};

// 연령 단계 (LifeStage) 상수 정의
export const LIFE_STAGES = [
  "EC",   // 아동 전기 (Early Childhood) 7-9세
  "LC",   // 아동 후기 (Late Childhood) 10-12세
  "EA",   // 초기 청소년기 (Early Adolescence) 13-15세
  "AD",   // 청소년기 (Adolescence) 16-18세
  "YA1",  // 청년 전기 (Emerging Adulthood) 19-25세
  "YA2",  // 청년 후기 (Early Adulthood) 26-35세
  "MA1",  // 중년 전기 (Midlife Transition) 36-50세
  "MA2",  // 중년 후기 (Mature Adulthood) 51-65세
  "FS"    // 원숙기 (Fulfillment Stage) 66세 이상
] as const;

export type LifeStage = typeof LIFE_STAGES[number];

// 언어 설정 상수 정의
export const LANGUAGE_OPTIONS = [
  "question_language", // 질문 언어 (기본값)
  "native_language",   // 모국어
  "korean",           // 한국어
  "english",          // 영어  
  "chinese",          // 중국어 (표준중국어)
  "spanish",          // 스페인어
  "hindi",            // 힌디어
  "arabic",           // 아랍어
  "portuguese",       // 포르투갈어
  "bengali",          // 벵골어
  "russian",          // 러시아어
  "japanese",         // 일본어
  "french",           // 프랑스어
  "german"            // 독일어
] as const;

export type LanguageOption = typeof LANGUAGE_OPTIONS[number];

// 언어 라벨 매핑 (legacy - use i18n instead)
export const LANGUAGE_LABELS: Record<LanguageOption, string> = {
  question_language: "Question language",
  native_language: "Native language",
  korean: "한국어",
  english: "English",
  chinese: "中文",
  spanish: "Español", 
  hindi: "हिन्दी",
  arabic: "العربية",
  portuguese: "Português",
  bengali: "বাংলা",
  russian: "Русский",
  japanese: "日本語",
  french: "Français",
  german: "Deutsch"
};

// 그룹 채팅방 공개 범위 상수 정의
export const VISIBILITY_OPTIONS = [
  "public",    // 공개 - LoBo 서비스 내 모든 사용자에게 공개
  "private",   // 비공개 - 초대된 사용자만 접근 가능
  "embed"      // 웹 임베드 - 지정된 웹 페이지에서 접근 가능
] as const;

export type VisibilityOption = typeof VISIBILITY_OPTIONS[number];

// CallNAsk 설정 타입 정의
export type CallNAskConfig = {
  maxAgents: number;               // 최대 에이전트 수 (기본값: 5)
  allowedCategories?: string[];    // 허용된 에이전트 카테고리 (선택사항)
  rateLimitSettings?: {            // Rate limiting 설정 (선택사항)
    messagesPerMinute?: number;
    messagesPerDay?: number;
  };
};

// CallNAsk 설정 Zod 스키마
export const callnaskConfigSchema = z.object({
  maxAgents: z.number().min(1).max(10).default(5),
  allowedCategories: z.array(z.string()).optional(),
  rateLimitSettings: z.object({
    messagesPerMinute: z.number().optional(),
    messagesPerDay: z.number().optional(),
  }).optional(),
});

// 🤝 관계 매트릭스 타입 정의 (챗봇 간 관계)
export type RelationshipEdge = {
  from: string;     // 발화자 (챗봇 이름)
  to: string;       // 청자 (챗봇 이름)
  relation: string; // 관계 설명 (예: "스승과 제자", "동료 제자")
  tone: string;     // 말투/호칭 규칙 (예: "항상 존댓말, 존칭 '주님'")
};

export type RelationshipMatrix = RelationshipEdge[];

// 관계 매트릭스 Zod 스키마
export const relationshipEdgeSchema = z.object({
  from: z.string().min(1, "발화자는 필수입니다"),
  to: z.string().min(1, "청자는 필수입니다"),
  relation: z.string().min(1, "관계 설명은 필수입니다"),
  tone: z.string().min(1, "말투 규칙은 필수입니다"),
});

export const relationshipMatrixSchema = z.array(relationshipEdgeSchema);

// 🎯 시나리오 요약 구조 - 턴 단위 대화 컨텍스트 관리
export type CharacterState = {
  name: string;                    // 캐릭터 이름
  style: string;                   // 말투/스타일 (예: "차분하고 비유적인 어투")
  currentRelations: Record<string, string>; // 다른 캐릭터들과의 관계 변화 (예: {"베드로": "신뢰+강화"})
  emotionalState?: string;         // 현재 감정 상태 (예: "믿음 강조")
};

export type ScenarioSummary = {
  storySummary: string;            // 스토리 요약 (사건 전개, 주요 결론)
  characterStates: CharacterState[]; // 각 캐릭터 상태 및 관계 변화
  turnCount: number;               // 현재 턴 수
  lastUpdatedAt: Date;             // 마지막 업데이트 시간
};

// 시나리오 요약 Zod 스키마
export const characterStateSchema = z.object({
  name: z.string(),
  style: z.string(),
  currentRelations: z.record(z.string()),
  emotionalState: z.string().optional(),
});

export const scenarioSummarySchema = z.object({
  storySummary: z.string(),
  characterStates: z.array(characterStateSchema),
  turnCount: z.number(),
  lastUpdatedAt: z.date(),
});

// ============================================================
// 🎭 V537.0: Character Metadata & Anonymization System
// ============================================================
// 익명화 소환 시스템 - 실명 데이터를 속성으로 변환하여 법적 보호 제공

export const GENDER_OPTIONS = ['male', 'female', 'other', 'unknown'] as const;
export const AGE_GROUP_OPTIONS = ['child', 'teen', '20s', '30s', '40s', '50s', '60s', 'elderly', 'unknown'] as const;
export const OCCUPATION_CATEGORIES = [
  'ceo', 'employee', 'student', 'professor', 'doctor', 'lawyer', 'artist', 'athlete',
  'celebrity', 'politician', 'entrepreneur', 'military', 'royal', 'noble', 'servant',
  'unemployed', 'retired', 'other', 'unknown'
] as const;
export const CHARACTER_RELATIONSHIP_OPTIONS = [
  'ex_lover', 'rival', 'mentor', 'student', 'boss', 'subordinate', 'friend', 'enemy',
  'sibling', 'parent', 'child_rel', 'spouse', 'colleague', 'stranger', 'crush', 'fiance',
  'stepfamily', 'inlaw', 'benefactor', 'protege', 'unknown'
] as const;

export type GenderType = typeof GENDER_OPTIONS[number];
export type AgeGroupType = typeof AGE_GROUP_OPTIONS[number];
export type OccupationType = typeof OCCUPATION_CATEGORIES[number];
export type CharacterRelationshipType = typeof CHARACTER_RELATIONSHIP_OPTIONS[number];

export type CharacterMetadata = {
  charKey: string;              // 익명화 키값 (예: "CHAR_1", "CHAR_2")
  originalName: string;         // 원본 실명 (서버에만 저장, 공유 URL에 포함 금지)
  displayName: string;          // 표시용 이름 (괄호 내용 제외)
  nameVariations?: string[];    // V541: 다국어 이름 변형 (예: ["윤아", "Yoona", "ユナ"]) - 익명화 매칭용
  traitDescription?: string;    // 괄호 안 설정 (예: "30대 남성 CEO")
  gender: GenderType;           // 성별
  ageGroup: AgeGroupType;       // 연령대
  occupation: OccupationType;   // 직업 카테고리
  occupationDetail?: string;    // 상세 직업 (예: "IT 스타트업 대표")
  relationship?: CharacterRelationshipType; // 관계 유형 (예: 전남친, 앙숙, 스승 등)
  customTraits?: string[];      // 추가 특성 (예: ["냉철한", "카리스마"])
  personaLabel?: string;        // V538: AI 생성 익명 페르소나 라벨 (예: "글로벌 K-POP 그룹 멤버")
  storyRole?: 'protagonist' | 'love_interest' | 'rival' | 'supporting' | 'unknown'; // V539.1: 스토리 역할
  // V645: "나" 캐릭터 및 그룹 처리용 확장 필드
  isSelfInsert?: boolean;       // "나"로 입력된 자기투영 캐릭터 여부
  actualNameInStory?: string;   // "나" 캐릭터가 스토리에서 사용된 실제 이름 (예: "민수")
  isGroup?: boolean;            // 그룹명 입력 여부 (예: "블랙핑크", "트와이스")
  groupName?: string;           // 원본 그룹명
  usedMembers?: GroupMemberInfo[]; // 스토리에 실제 사용된 멤버들 정보
};

// V645: 그룹 멤버 정보 타입
export type GroupMemberInfo = {
  name: string;                 // 멤버 이름 (예: "리사")
  gender: GenderType;           // 성별
  position?: number;            // 그룹 내 순서 (매핑용)
  charKey?: string;             // V680: 원본 플레이스홀더 키 (개별 멤버 → 그룹 복원 시 사용)
};

// V645: 그룹 멤버 정보 스키마
export const groupMemberInfoSchema = z.object({
  name: z.string(),
  gender: z.enum(GENDER_OPTIONS),
  position: z.number().optional(),
});

export const characterMetadataSchema = z.object({
  charKey: z.string(),
  originalName: z.string(),
  displayName: z.string(),
  nameVariations: z.array(z.string()).optional(), // V541: 다국어 이름 변형
  traitDescription: z.string().optional(),
  gender: z.enum(GENDER_OPTIONS),
  ageGroup: z.enum(AGE_GROUP_OPTIONS),
  occupation: z.enum(OCCUPATION_CATEGORIES),
  occupationDetail: z.string().optional(),
  relationship: z.enum(CHARACTER_RELATIONSHIP_OPTIONS).optional(),
  customTraits: z.array(z.string()).optional(),
  personaLabel: z.string().optional(), // V538: AI 생성 익명 페르소나 라벨
  storyRole: z.enum(['protagonist', 'love_interest', 'rival', 'supporting', 'unknown']).optional(), // V539.1
  // V645: "나" 캐릭터 및 그룹 처리용 확장 필드
  isSelfInsert: z.boolean().optional(),
  actualNameInStory: z.string().optional(),
  isGroup: z.boolean().optional(),
  groupName: z.string().optional(),
  usedMembers: z.array(groupMemberInfoSchema).optional(),
});

export type AnonymizedStoryTemplate = {
  templateText: string;         // 이름이 {{CHAR_N}}으로 치환된 텍스트
  characterMap: CharacterMetadata[];  // 캐릭터 매핑 정보 (charKey → 속성)
  version: string;              // 익명화 버전 (예: "v537.0")
  createdAt: Date;
};

export const anonymizedStoryTemplateSchema = z.object({
  templateText: z.string(),
  characterMap: z.array(characterMetadataSchema),
  version: z.string(),
  createdAt: z.date(),
});

// 시나리오 요약 저장 테이블
export const scenarioSummaries = pgTable("scenario_summaries", {
  id: serial("id").primaryKey(),
  groupChatId: integer("group_chat_id").references(() => groupChats.id).notNull(),
  storySummary: text("story_summary").notNull(), // 스토리 요약
  characterStates: jsonb("character_states").notNull(), // 캐릭터 상태들 (JSON)
  turnCount: integer("turn_count").default(0), // 턴 수
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Session storage table.
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table.
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
export const users = pgTable("users", {
  // 기존 필드들 (호환성 유지)
  id: varchar("id").primaryKey().notNull(),
  username: varchar("username").unique().notNull(), // 학번/교번
  password: varchar("password").notNull(), // 해시된 비밀번호
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  userType: varchar("user_type").notNull().default("student"), // "student" or "faculty"
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  
  // 1. 기본 정보 (추가)
  name: varchar("name", { length: 50 }), // 사용자 이름
  passwordHash: text("password_hash"), // 암호화된 비밀번호 (별도 필드)
  lastLoginAt: timestamp("last_login_at"), // 마지막 로그인 시각
  preferredLanguage: varchar("preferred_language", { length: 10 }).default("ko"), // 선호 언어 (ko, en, jp)
  
  // 2. 카테고리 및 소속 정보
  upperCategory: varchar("upper_category"), // 상위 카테고리 (예: 단과대학, 본부)
  lowerCategory: varchar("lower_category"), // 하위 카테고리 (예: 학과, 부서)
  detailCategory: varchar("detail_category"), // 세부 카테고리
  groups: jsonb("groups").default(JSON.stringify([])), // 추가 소속 그룹
  
  // 사용 중인 에이전트 목록
  usingAgents: jsonb("using_agents").default(JSON.stringify([])), // 사용자가 현재 사용 중인 에이전트 ID 목록
  
  // 카테고리 운영자 권한
  managedCategories: jsonb("managed_categories").default(JSON.stringify([])), // 카테고리 운영자가 관리하는 카테고리명 목록
  
  // 에이전트/QA/문서 관리자 권한
  managedAgents: jsonb("managed_agents").default(JSON.stringify([])), // 에이전트/QA/문서 관리자가 관리하는 에이전트명 목록
  
  // 복수 소속 정보 (조직별 정보)
  organizationAffiliations: jsonb("organization_affiliations").default(JSON.stringify([])), // 복수 조직 소속 정보
  
  // 복수 에이전트 권한 정보
  agentPermissions: jsonb("agent_permissions").default(JSON.stringify([])), // 에이전트별 권한 정보
  
  // 사용자 메모
  userMemo: text("user_memo"),
  
  // 개인 프로필 정보 (AI 응답 개인화용)
  nickname: varchar("nickname", { length: 50 }), // 호칭 (예: 대표님, 홍교수)
  age: integer("age"), // 연령 (설명 수준 조정용)
  gender: varchar("gender", { length: 20 }), // 성별 (AI 응답 개인화용)
  country: varchar("country", { length: 100 }), // 국가 (역사·인물 평가, 가치관 반영)
  religion: varchar("religion", { length: 100 }), // 종교 (세계관 반영)
  occupation: varchar("occupation", { length: 200 }), // 직업/하는일/역할 (맥락 적합성)
  lifeStage: varchar("life_stage", { length: 10 }), // 연령 단계 (EC, LC, EA, AD, YA1, YA2, MA1, MA2, FS)
  
  // AI 응답 톤 개인화를 위한 성향 정보
  personalityTraits: jsonb("personality_traits").default(JSON.stringify([])), // 성향 (예: ["introvert", "analytical", "creative"])
  learningStyle: varchar("learning_style", { length: 50 }), // 학습 스타일 (예: "visual", "auditory", "kinesthetic")
  
  // 3. 역할 및 권한 정보
  role: varchar("role").notNull().default("user"), // 시스템 내 역할 (System Role)
  position: varchar("position"), // 조직 내 직책/역할 (Organization Role/Position)
  permissions: jsonb("permissions"), // 커스텀 권한 세트
  
  // 4. 계정 상태 정보
  status: varchar("status").notNull().default("active"), // 계정 상태
  lockedReason: text("locked_reason"), // 계정 잠금 사유
  deactivatedAt: timestamp("deactivated_at"), // 비활성화된 시각
  
  // 5. 활동 및 인증 정보
  loginFailCount: integer("login_fail_count").default(0), // 연속 로그인 실패 횟수
  lastLoginIP: varchar("last_login_ip"), // 마지막 로그인 IP 주소
  authProvider: varchar("auth_provider").default("email"), // 인증 수단
  termsAcceptedAt: timestamp("terms_accepted_at"), // 이용약관 동의 일시
});

// 조직 구조 테이블
export const organizations = pgTable("organizations", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: varchar("type").notNull(), // "university", "graduate_school", "college", "department"
  parentId: integer("parent_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 추천된 캐릭터 저장 테이블 (100개 제한, FIFO)
export const recommendedCharacters = pgTable("recommended_characters", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  topic: varchar("topic", { length: 100 }).notNull(), // 추천 요청 주제
  characterData: jsonb("character_data").notNull(), // 캐릭터 정보 (name, description, personality 등)
  characterHash: varchar("character_hash", { length: 64 }).notNull(), // 중복 방지용 해시
  agentId: integer("agent_id").references(() => agents.id), // 생성된 에이전트 ID (생성 시 저장)
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_recommended_characters_user_created").on(table.userId, table.createdAt),
  uniqueIndex("idx_recommended_characters_user_hash_unique").on(table.userId, table.characterHash)
]);

// 추천된 캐릭터 관련 타입들
export type RecommendedCharacter = typeof recommendedCharacters.$inferSelect;
export type InsertRecommendedCharacter = typeof recommendedCharacters.$inferInsert;
export const insertRecommendedCharacterSchema = createInsertSchema(recommendedCharacters);

export const agents = pgTable("agents", {
  id: serial("id").primaryKey(),
  
  // 1. 기본 정보 (Basic Info)
  name: varchar("name", { length: 20 }).notNull(),
  description: varchar("description", { length: 200 }).notNull(),
  creatorId: varchar("creator_id").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  
  // 2. 카테고리 및 상태 정보
  category: text("category").notNull().default("범용"), // 에이전트 카테고리 (필수)
  upperCategory: varchar("upper_category").default("전체"), // 상위 카테고리 (예: 단과대학)
  lowerCategory: varchar("lower_category").default("전체"), // 하위 카테고리 (예: 학과)
  detailCategory: varchar("detail_category").default("전체"), // 세부 카테고리
  status: varchar("status").default("active"), // "active", "inactive", "pending"
  
  // 3. 모델 및 응답 설정
  llmModel: varchar("llm_model").notNull().default("gpt-4o"), // 사용 모델
  chatbotType: varchar("chatbot_type").notNull().default("general-llm"), // "strict-doc", "doc-fallback-llm", "general-llm", "llm-with-web-search"
  maxInputLength: integer("max_input_length").default(2048), // 최대 입력 길이
  maxResponseLength: integer("max_response_length").default(1024), // 최대 응답 길이
  
  // 웹 검색 관련 설정
  webSearchEnabled: boolean("web_search_enabled").default(false), // 웹 검색 사용 여부
  searchEngine: varchar("search_engine").default("bing"), // 검색 엔진 종류
  bingApiKey: text("bing_api_key"), // Bing 검색 API 키
  
  // 4. 역할 및 페르소나 설정
  personaNickname: varchar("persona_nickname"), // 닉네임
  speechStyle: text("speech_style").default("공손하고 친절한 말투로 대화합니다"), // 말투 스타일
  speakingStyleIntensity: numeric("speaking_style_intensity", { precision: 3, scale: 2 }).default("0.50"), // 말투 강도 (0.0~1.0, 1.0=완전 유지)
  reactionIntensity: integer("reaction_intensity").default(5), // 리액션 강도 (0~10, 0=절제됨, 10=매우 풍부함)
  context: varchar("context").default("general"), // 사용 맥락 (church/education/business/healthcare/general/entertainment)
  personality: text("personality").default("친절하고 도움이 되는 성격"), // 성격특성
  knowledgeDomain: text("knowledge_domain"), // 🧠 지식 영역 (예: "투자, 경제학, 주식시장", "조선 시대 군사 전략, 해전, 리더십")
  additionalPrompt: text("additional_prompt"), // 추가 프롬프트
  extraPrompt: text("extra_prompt"), // 추가 프롬프트 영역
  
  // 🎭 대화 스타일 및 관계 설정 (확률적 변주 시스템용)
  rolePosition: varchar("role_position").default("분석형"), // 대화 역할: 종합자/동의형/논쟁형/감성형/분석형
  defaultUserRelationship: varchar("default_user_relationship").default("친구"), // 사용자와의 기본 관계
  
  // 🎭 캐릭터 본성 및 톤 스타일 (관계 기반 톤 시스템용)
  characterArchetype: varchar("character_archetype").default("friendly"), // 캐릭터 유형: friendly/logical/stern/heroic/wise/playful/mysterious
  debaterStyle: varchar("debater_style").default("curious_questions"), // debater 관계 톤일 때 표현 스타일
  
  // 언어 설정
  responseLanguage: varchar("response_language").default("ko"), // 에이전트 기본 응답 언어 (ko, en, ja, zh, vi 등)
  
  // 파일 업로드 설정 추가
  documentType: varchar("document_type").default("manual"), // 문서 유형 (manual, faq, policy, etc.)
  maxFileSize: varchar("max_file_size").default("50mb"), // 최대 파일 크기
  
  // 5. 문서 연결 및 업로드
  uploadFormats: jsonb("upload_formats").default(JSON.stringify(["PDF", "DOCX", "TXT"])), // 업로드 가능한 포맷
  uploadMethod: varchar("upload_method").default("dragdrop"), // "dragdrop", "onedrive"
  maxFileCount: integer("max_file_count").default(100), // 최대 문서 수
  maxFileSizeMB: integer("max_file_size_mb").default(100), // 최대 파일 크기(MB)
  documentManagerIds: jsonb("document_manager_ids").default(JSON.stringify([])), // 문서 업로드/연결 권한자 목록
  
  // 6. 권한 및 접근 설정
  visibility: varchar("visibility").default("private"), // "private", "public", "custom", "group", "organization"
  allowedGroups: jsonb("allowed_groups").default(JSON.stringify([])), // 접근 가능한 사용자 그룹
  agentManagerIds: jsonb("agent_manager_ids").default(JSON.stringify([])), // 에이전트 관리자 목록
  agentEditorIds: jsonb("agent_editor_ids").default(JSON.stringify([])), // 에이전트 편집 가능 사용자 목록
  
  // 기존 UI 관련 필드들 (호환성 유지)
  icon: text("icon").notNull(),
  backgroundColor: text("background_color").notNull(),
  isCustomIcon: boolean("is_custom_icon").default(false),
  
  // 에이전트 유형 정보
  type: varchar("type").notNull().default("기능형"), // 에이전트 유형 (학교, 교수, 학생, 그룹, 기능형)
  
  // 기존 레거시 필드들 (호환성 유지)
  managerId: varchar("manager_id").references(() => users.id),
  organizationId: integer("organization_id").references(() => organizations.id),
  isActive: boolean("is_active").default(true),
  
  // 🎯 Canon-Style 분리 아키텍처
  canonProfileId: integer("canon_profile_id").references(() => canonProfiles.id), // Canon 프로필 참조
  toneProfileId: integer("tone_profile_id").references(() => toneProfiles.id), // Tone 프로필 참조
});

export const conversations = pgTable("conversations", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  agentId: integer("agent_id").references(() => agents.id).notNull(),
  type: varchar("type").notNull().default("general"), // "general" or "management"
  relationshipType: varchar("relationship_type").default("친구"), // 사용자와 에이전트 간의 관계
  unreadCount: integer("unread_count").default(0),
  lastReadAt: timestamp("last_read_at"),
  lastMessageAt: timestamp("last_message_at").defaultNow(),
  isHidden: boolean("is_hidden").default(false), // 사용자가 채팅방에서 나갔는지 여부
  createdAt: timestamp("created_at").defaultNow(),
});

// LLM 제공자 옵션 상수 정의
export const LLM_PROVIDER_OPTIONS = [
  "openai",
  "gemini"
] as const;

export type LlmProviderOption = typeof LLM_PROVIDER_OPTIONS[number];

// GPT 모델 옵션 상수 정의
export const GPT_MODEL_OPTIONS = [
  "gpt-4o",           // 최신, 가장 강력, 정확성 최고
  "gpt-4o-mini",      // 빠르고 저렴, 균형잡힌 성능
  "gpt-4-turbo",      // 이전 세대 터보
  "gpt-4",            // 이전 세대 표준
  "gpt-3.5-turbo",    // 레거시, 가장 저렴
  "o1-preview",       // 추론 특화 (느림, 강력)
  "o1-mini"           // 추론 특화 경량
] as const;

export type GptModelOption = typeof GPT_MODEL_OPTIONS[number];

// Gemini 모델 옵션 상수 정의
export const GEMINI_MODEL_OPTIONS = [
  "gemini-2.0-flash-lite",   // 가장 빠르고 저렴 (과부하 방지 권장)
  "gemini-2.5-flash",        // 최신 안정 모델
  "gemini-2.5-pro",          // 최신 고급 추론 모델
  "gemini-2.0-flash-exp",    // 실험 모델
  "gemini-1.5-flash",        // 빠르고 효율적
  "gemini-1.5-pro",          // 복잡한 추론 작업
  "gemini-1.0-pro"           // 레거시 안정 버전
] as const;

export type GeminiModelOption = typeof GEMINI_MODEL_OPTIONS[number];

// 그룹 채팅방 테이블
export const groupChats = pgTable("group_chats", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 100 }), // 선택사항으로 변경
  createdBy: varchar("created_by").references(() => users.id).notNull(),
  isResponseBlocked: boolean("is_response_blocked").default(false), // 챗봇 응답 중 다른 사용자 입력 차단
  currentRespondingAgent: integer("current_responding_agent"), // 현재 응답 중인 에이전트 ID
  responseStartedAt: timestamp("response_started_at"), // 응답 시간
  languageLevel: integer("language_level"), // 챗봇 언어 레벨 (null=미적용, 1-6단계)
  provider: varchar("provider", { length: 20 }).default("openai"), // LLM 제공자 (openai, gemini)
  model: varchar("model", { length: 50 }).default("gpt-4o-mini"), // 모델 선택 (provider에 따라 다름)
  temperature: numeric("temperature", { precision: 3, scale: 2 }).default("1.00"), // Temperature 설정 (0.00 ~ 2.00)
  metaPrompt: text("meta_prompt"), // 대화방별 메타 프롬프트 (시스템 프롬프트)
  customUnifiedPrompt: text("custom_unified_prompt"), // 커스텀 통합 시스템 프롬프트
  customScenarioPrompt: text("custom_scenario_prompt"), // 커스텀 전체 시나리오 프롬프트
  customMatrixPrompt: text("custom_matrix_prompt"), // 커스텀 관계 매트릭스 프롬프트
  relationshipMatrix: jsonb("relationship_matrix"), // 챗봇 간 관계 매트릭스 (OpenAI 생성)
  matrixGeneratedAt: timestamp("matrix_generated_at"), // 관계 매트릭스 생성 시간
  assistantId: text("assistant_id"), // OpenAI Assistant ID (채팅방별 전용)
  threadId: text("thread_id"), // OpenAI Thread ID (채팅방별 대화 컨텍스트)
  visibility: varchar("visibility", { length: 20 }).default("private"), // 공개 범위: 'public', 'private'
  embedEnabled: boolean("embed_enabled").default(false), // 웹 임베드 활성화 여부
  sharingMode: varchar("sharing_mode", { length: 20 }).default("shared"), // 공유 모드: 'shared' (실제 방 공유), 'template' (설정만 공유)
  embedCode: varchar("embed_code", { length: 100 }), // 웹 임베드용 고유 코드 (UUID)
  allowedDomains: jsonb("allowed_domains"), // 임베드 허용 도메인 목록 (배열)
  callnaskEnabled: boolean("callnask_enabled").default(false), // CallNAsk 모드 활성화 여부 (로그인 없이 캐릭터 호출 가능)
  callnaskConfig: jsonb("callnask_config"), // CallNAsk 설정 (maxAgents, allowedCategories, rateLimitSettings)
  isCallnaskTemplate: boolean("is_callnask_template").default(false), // CallNAsk 템플릿 여부 (true=복사 가능한 원본)
  newsCardSnapshot: jsonb("news_card_snapshot"), // 뉴스 카드 스냅샷 (viralHook, cleanTitle, originalUrl 등 - 뉴스 업데이트 후에도 원본 컨텍스트 유지)
  metadata: jsonb("metadata").default(sql`'{}'::jsonb`), // FullCatalog 저장용 메타데이터 (fullCatalog, anchorTeaser, isSimulation 등)
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  lastMessageAt: timestamp("last_message_at").defaultNow(),
}, (table) => [
  uniqueIndex("idx_group_chats_embed_code_unique").on(table.embedCode),
]);

// 그룹 채팅 참가자 테이블 (사용자)
export const groupChatMembers = pgTable("group_chat_members", {
  id: serial("id").primaryKey(),
  groupChatId: integer("group_chat_id").references(() => groupChats.id).notNull(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  joinedAt: timestamp("joined_at").defaultNow(),
  lastReadAt: timestamp("last_read_at"),
  unreadCount: integer("unread_count").default(0),
  firstViewedAt: timestamp("first_viewed_at"), // 사용자가 처음 채팅방을 연 시간 (null이면 NEW 뱃지 표시)
});

// 그룹 채팅 참가자 테이블 (챗봇)
export const groupChatAgents = pgTable("group_chat_agents", {
  id: serial("id").primaryKey(),
  groupChatId: integer("group_chat_id").references(() => groupChats.id).notNull(),
  agentId: integer("agent_id").references(() => agents.id).notNull(),
  addedAt: timestamp("added_at").defaultNow(),
});

// 그룹 채팅 내 사용자별 에이전트 설정 테이블 (관계, 언어)
export const groupChatUserAgentSettings = pgTable("group_chat_user_agent_settings", {
  id: serial("id").primaryKey(),
  groupChatId: integer("group_chat_id").references(() => groupChats.id).notNull(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  agentId: integer("agent_id").references(() => agents.id).notNull(),
  relationshipType: varchar("relationship_type").default("친구"), // 사용자와 에이전트 간의 관계
  languagePreference: varchar("language_preference").default("question_language"), // 에이전트 응답 언어 설정
  debateIntensity: numeric("debate_intensity", { precision: 3, scale: 2 }).default("0.50"), // 토론 강도 (0.0~1.0, 기본값 0.5 = 50%)
  customIntensity: boolean("custom_intensity").default(false), // 사용자가 직접 조정한 값인지 여부 (true: 사용자 설정, false: 에이전트 기본값 사용)
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 관계 타입별 톤 패턴 테이블 (240가지 조합)
export const relationshipTones = pgTable("relationship_tones", {
  id: serial("id").primaryKey(),
  relationshipType: varchar("relationship_type", { length: 50 }).notNull(), // assistant, mentor, tutor, etc.
  toneName: varchar("tone_name", { length: 100 }).notNull(), // 간결형, 격려형, 공감형 등
  basePrompt: text("base_prompt").notNull(), // 기본 프롬프트 템플릿
  toneInstructions: text("tone_instructions").notNull(), // 톤별 세부 지침
  exampleResponse: text("example_response"), // 예시 응답 (선택)
  dialogueGoal: text("dialogue_goal"), // 대화 목적 (예: "감정 공유와 지지 표현")
  thinkingPattern: text("thinking_pattern"), // 사고 패턴 (예: "느낌 → 공감 → 공유 → 연결 질문")
  promptTemplate: text("prompt_template").array(), // 응답 구조 템플릿 배열
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  uniqueIndex("idx_relationship_tone").on(table.relationshipType, table.toneName),
]);

// 🎭 Tone Application Audit Log (프롬프트 변화 추적)
export const toneApplicationLogs = pgTable("tone_application_logs", {
  id: serial("id").primaryKey(),
  agentId: integer("agent_id").references(() => agents.id, { onDelete: 'cascade' }).notNull(), // 에이전트 ID
  agentName: varchar("agent_name", { length: 100 }).notNull(), // 에이전트 이름
  relationshipType: varchar("relationship_type", { length: 50 }).notNull(), // 관계 타입
  characterArchetype: varchar("character_archetype", { length: 50 }), // 캐릭터 아키타입
  debateIntensity: numeric("debate_intensity", { precision: 3, scale: 2 }), // 톤 강도 (0.0~1.0)
  beforePrompt: text("before_prompt").notNull(), // 톤 적용 전 프롬프트
  afterPrompt: text("after_prompt").notNull(), // 톤 적용 후 프롬프트 (최종)
  userId: varchar("user_id").references(() => users.id, { onDelete: 'cascade' }), // 관련 사용자 (선택)
  groupChatId: integer("group_chat_id").references(() => groupChats.id, { onDelete: 'cascade' }), // 관련 그룹 채팅 (선택)
  messageId: integer("message_id"), // 관련 메시지 ID (선택)
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_tone_logs_agent").on(table.agentId, table.createdAt),
  index("idx_tone_logs_relationship").on(table.relationshipType, table.createdAt),
]);

// 🎭 캐릭터별 말하는 방식 패턴 (자동 생성)
export const characterSpeakingPatterns = pgTable("character_speaking_patterns", {
  id: serial("id").primaryKey(),
  agentId: integer("agent_id").references(() => agents.id).notNull(),
  characterName: varchar("character_name", { length: 100 }).notNull(),
  realExamples: text("real_examples").array(), // 실제 대사 패턴 ["그건...", "론이 말했듯이"]
  prohibitedPhrases: text("prohibited_phrases").array(), // 금지 표현 ["흥미로운", "일반적으로"]
  toneExamples: text("tone_examples").array(), // 🆕 대화형 말투 패턴 3-5개 ["그건... 고래처럼 말이에요.", "저는 우영우, 거꾸로 해도 우영우예요."]
  fewShotBad: text("few_shot_bad"), // 나쁜 예시
  fewShotGood: text("few_shot_good"), // 좋은 예시
  
  // 🆕 문장 구조 변형 시스템
  structuralPatterns: jsonb("structural_patterns"), // 문장 구조 규칙 { sentenceType, punctuationStyle, wordOrder, etc. }
  weightedPhrases: jsonb("weighted_phrases"), // 가중치 포함 표현들 [{ phrase: "아주", weight: 0.8, category: "강조" }]
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  uniqueIndex("idx_character_pattern_agent").on(table.agentId),
]);

// 🔄 표현 사용 이력 (순환 선택용)
export const phraseUsageHistory = pgTable("phrase_usage_history", {
  id: serial("id").primaryKey(),
  agentId: integer("agent_id").references(() => agents.id, { onDelete: 'cascade' }).notNull(),
  conversationId: integer("conversation_id").references(() => conversations.id, { onDelete: 'cascade' }),
  groupChatId: integer("group_chat_id").references(() => groupChats.id, { onDelete: 'cascade' }),
  usedPhrases: text("used_phrases").array().notNull(), // 최근 5개 턴에서 사용한 표현들
  lastUpdatedAt: timestamp("last_updated_at").defaultNow(),
}, (table) => [
  index("idx_phrase_history_agent_conv").on(table.agentId, table.conversationId),
  index("idx_phrase_history_agent_group").on(table.agentId, table.groupChatId),
]);

// 토론 주제 테이블
export const debateTopics = pgTable("debate_topics", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description").notNull(),
  category: varchar("category").notNull(),
  gradeLevel: varchar("grade_level").notNull(),
  subject: varchar("subject").notNull(),
  expertAgentIds: jsonb("expert_agent_ids").default(JSON.stringify([])),
  moderatorAgentId: integer("moderator_agent_id"),
  estimatedDuration: integer("estimated_duration").default(30),
  isActive: boolean("is_active").default(true),
  createdBy: varchar("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 🎭 캐릭터 아바타 테이블 - 멀티모달 감정 표현 아바타 시스템
export const characterAvatars = pgTable("character_avatars", {
  id: serial("id").primaryKey(),
  agentId: integer("agent_id").references(() => agents.id, { onDelete: 'cascade' }),
  groupChatId: integer("group_chat_id").references(() => groupChats.id, { onDelete: 'cascade' }), // CallNAsk 용 그룹채팅 ID
  characterId: varchar("character_id", { length: 50 }).notNull(), // 캐릭터 식별자 (예: yoon, lee, trump, kim)
  characterName: varchar("character_name", { length: 100 }).notNull(), // 캐릭터 표시 이름 (예: 윤석열, 이재명)
  spriteSheetUrl: varchar("sprite_sheet_url", { length: 500 }), // 원본 4x4 스프라이트 시트 URL (16감정)
  // 16가지 감정 이미지 URL (4x4 그리드 슬라이싱)
  neutralImageUrl: varchar("neutral_image_url", { length: 500 }),     // 기본/중립
  happyImageUrl: varchar("happy_image_url", { length: 500 }),         // 기쁨
  sadImageUrl: varchar("sad_image_url", { length: 500 }),             // 슬픔
  angryImageUrl: varchar("angry_image_url", { length: 500 }),         // 화남
  determinedImageUrl: varchar("determined_image_url", { length: 500 }), // 단호
  worriedImageUrl: varchar("worried_image_url", { length: 500 }),     // 고민
  thinkingImageUrl: varchar("thinking_image_url", { length: 500 }),   // 생각중
  questioningImageUrl: varchar("questioning_image_url", { length: 500 }), // 물음
  listeningImageUrl: varchar("listening_image_url", { length: 500 }), // 경청
  surprisedImageUrl: varchar("surprised_image_url", { length: 500 }), // 놀람
  shockedImageUrl: varchar("shocked_image_url", { length: 500 }),     // 충격
  embarrassedImageUrl: varchar("embarrassed_image_url", { length: 500 }), // 부끄러움
  flusteredImageUrl: varchar("flustered_image_url", { length: 500 }), // 당황
  confidentImageUrl: varchar("confident_image_url", { length: 500 }), // 자신감
  arrogantImageUrl: varchar("arrogant_image_url", { length: 500 }),   // 거만
  tiredImageUrl: varchar("tired_image_url", { length: 500 }),         // 피곤
  rowIndex: integer("row_index").default(0), // 스프라이트 시트에서의 행 인덱스 (0-3)
  promptUsed: text("prompt_used"), // 이미지 생성에 사용된 프롬프트
  generatedAt: timestamp("generated_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_character_avatars_agent").on(table.agentId),
  index("idx_character_avatars_group_chat").on(table.groupChatId),
  uniqueIndex("idx_character_avatars_agent_char").on(table.agentId, table.characterId),
  uniqueIndex("idx_character_avatars_group_char").on(table.groupChatId, table.characterId),
]);

// 그룹 채팅 메시지 테이블
export const groupChatMessages = pgTable("group_chat_messages", {
  id: serial("id").primaryKey(),
  groupChatId: integer("group_chat_id").references(() => groupChats.id).notNull(),
  content: text("content").notNull(),
  senderId: varchar("sender_id"), // 사용자 ID 또는 null (챗봇인 경우)
  senderName: varchar("sender_name"), // Step 48: 사용자 이름 (게스트 채팅용)
  agentId: integer("agent_id"), // 챗봇 ID 또는 null (사용자인 경우)
  agentName: varchar("agent_name"), // Step 48: 에이전트 이름 (앵커 등 가상 화자용)
  senderType: varchar("sender_type").default("user"), // 'user', 'agent', 'system'
  targetAgentIds: jsonb("target_agent_ids").default("[]"), // 특정 챗봇들을 대상으로 한 메시지인 경우
  replyOrder: integer("reply_order"), // 여러 챗봇이 순서대로 답할 때의 순서
  userTurnId: varchar("user_turn_id"), // 사용자 질문 턴 ID (중복 방지용)
  isContinuation: boolean("is_continuation").default(false), // 연속 메시지 여부 (긴 메시지 분할 시)
  splitType: varchar("split_type", { length: 20 }).default("paragraph"), // 분할 타입: 'paragraph' (단락), 'length' (길이), 'topic' (주제)
  sources: jsonb("sources"), // Google Search 출처 [{title: string, url: string}]
  emotion: varchar("emotion", { length: 20 }).default("neutral"), // 🎭 감정 태그: happy, angry, sad, neutral
  suggestionChips: jsonb("suggestion_chips"), // 🎭 Step 46: 추천 화자 칩 [{name, title, action, desc}]
  smartChip: jsonb("smart_chip"), // 🎯 Step 13: Smart Chip 트리거 {targetNodeId, label, contextForNode}
  likeCount: integer("like_count").default(0), // 🎯 메시지별 좋아요 수
  metadata: jsonb("metadata"), // 📖 V136.11: Director Mode 메타데이터 {speakerPosition, textColor, webNovelFormat, directorPosition, directorDeleted}
  updatedAt: timestamp("updated_at"), // 📖 V136.11: 메시지 수정 시간
  createdAt: timestamp("created_at").defaultNow(),
});

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").references(() => conversations.id).notNull(),
  content: text("content").notNull(),
  isFromUser: boolean("is_from_user").notNull(),
  templateUsed: varchar("template_used"), // 사용된 템플릿 ID
  isGreeting: boolean("is_greeting").default(false), // 인사 메시지 여부
  isSynthesized: boolean("is_synthesized").default(false), // 종합 의견 여부
  responseQuality: varchar("response_quality"), // low, medium, high
  similarityScore: numeric("similarity_score"), // 유사도 점수
  isContinuation: boolean("is_continuation").default(false), // 연속 메시지 여부 (긴 메시지 분할 시)
  sources: jsonb("sources"), // Google Search 출처 [{title: string, url: string}]
  createdAt: timestamp("created_at").defaultNow(),
});

// 응답 템플릿 테이블
export const responseTemplates = pgTable("response_templates", {
  id: serial("id").primaryKey(),
  category: varchar("category").notNull(), // greeting, transition, closing
  template: text("template").notNull(),
  agentType: varchar("agent_type"), // formal, friendly, expert
  language: varchar("language").default("ko"),
  usageCount: integer("usage_count").default(0),
  lastUsed: timestamp("last_used"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// 대화별 템플릿 사용 이력
export const conversationTemplateHistory = pgTable("conversation_template_history", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").references(() => conversations.id).notNull(),
  templateId: integer("template_id").references(() => responseTemplates.id).notNull(),
  messageId: integer("message_id").references(() => messages.id).notNull(),
  usedAt: timestamp("used_at").defaultNow(),
});

// 면책 조항 표시 이력
export const disclaimerHistory = pgTable("disclaimer_history", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").references(() => conversations.id).notNull(),
  disclaimerType: varchar("disclaimer_type").notNull(), // api_missing, permission_notice, privacy_notice
  shownAt: timestamp("shown_at").defaultNow(),
});

export const documents = pgTable("documents", {
  id: serial("id").primaryKey(),
  agentId: integer("agent_id").references(() => agents.id).notNull(),
  filename: text("filename").notNull(),
  originalName: text("original_name").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  content: text("content"), // Extracted text content
  uploadedBy: varchar("uploaded_by").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  // Document metadata fields
  type: varchar("type"), // Document type/category
  description: text("description"), // Document description
  status: varchar("status").default("active"), // Document status
  connectedAgents: jsonb("connected_agents").default(JSON.stringify([])), // Connected agents list
  isVisibleToUsers: boolean("is_visible_to_users").default(true), // 일반 사용자에게 보이는지 여부
  isUsedForTraining: boolean("is_used_for_training").default(true), // 에이전트 학습에 사용할지 여부
  visionAnalysis: jsonb("vision_analysis"), // Vision API analysis metadata (user-driven)
  // Expected shape: {
  //   diagramCount: number,             // Number of detected diagrams/charts
  //   recommendVision: boolean,         // Whether Vision API is recommended (for backward compatibility)
  //   recommendationLevel: string,      // 불필요/선택적/추천/적극 추천 (unnecessary/optional/recommended/highly_recommended)
  //   visionScore: number,              // 0-10 score indicating diagram density
  //   estimatedCost: number,            // Estimated cost in USD (with Sharp optimization)
  //   hasVisionProcessed: boolean,      // Whether Vision API has been run
  //   reasons?: string[],               // Reasons for recommendation (before Vision processing)
  //   benefits?: string[]               // Benefits gained after Vision processing
  // }
  updatedAt: timestamp("updated_at").defaultNow(),
  expiresAt: timestamp("expires_at"), // Smart TTL: 날짜 기반 또는 카테고리 기반 만료 시간
});

// RAG chunks table for document-based knowledge retrieval
export const agentDocumentChunks = pgTable("agent_document_chunks", {
  id: serial("id").primaryKey(),
  documentId: integer("document_id").references(() => documents.id, { onDelete: 'cascade' }).notNull(),
  agentId: integer("agent_id").references(() => agents.id, { onDelete: 'cascade' }).notNull(),
  chunkIndex: integer("chunk_index").notNull(), // Position of chunk in document
  content: text("content").notNull(), // The chunk text content
  keywords: jsonb("keywords").default(JSON.stringify([])), // Extracted keywords for search
  metadata: jsonb("metadata").default(JSON.stringify({})), // Additional metadata (char_count, word_count, etc)
  embedding: vector("embedding"), // Vector embedding for semantic search (3072 dimensions for text-embedding-3-large)
  createdAt: timestamp("created_at").defaultNow(),
  expiresAt: timestamp("expires_at"), // Smart TTL: 부모 문서의 만료 시간 상속
}, (table) => [
  index("idx_chunks_document").on(table.documentId),
  index("idx_chunks_agent").on(table.agentId),
]);

export const agentStats = pgTable("agent_stats", {
  id: serial("id").primaryKey(),
  agentId: integer("agent_id").references(() => agents.id).notNull().unique(),
  activeUsers: integer("active_users").default(0),
  totalMessages: integer("total_messages").default(0),
  usagePercentage: integer("usage_percentage").default(0),
  ranking: integer("ranking").default(0),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const messageReactions = pgTable("message_reactions", {
  id: serial("id").primaryKey(),
  messageId: integer("message_id").references(() => messages.id).notNull(),
  userId: text("user_id").references(() => users.id).notNull(),
  reaction: text("reaction").notNull(), // "👍" or "👎"
  createdAt: timestamp("created_at").defaultNow(),
});

// Organization categories table for dynamic organization management
export const organizationCategories = pgTable("organization_categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  upperCategory: text("upper_category"),
  lowerCategory: text("lower_category"), 
  detailCategory: text("detail_category"),
  createdAt: timestamp("created_at").defaultNow(),
});

// QA Improvement Comments table for storing improvement comments
export const qaImprovementComments = pgTable("qa_improvement_comments", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").references(() => conversations.id).notNull(),
  comment: text("comment").notNull(),
  createdBy: text("created_by").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ============================================================================
// 뉴스 캐시 시스템 - SUMMON Content Engine v2.0 (Dopamine Cards)
// ============================================================================

// 뉴스 캐시 테이블 - RSS 피드 데이터 영구 저장 + 도파민 카드 필드
export const newsCache = pgTable("news_cache", {
  id: serial("id").primaryKey(),
  section: varchar("section", { length: 50 }).notNull(), // money, tech, kpop, popcorn, arena
  newsId: varchar("news_id", { length: 100 }).notNull(),
  title: text("title").notNull(),
  transformedTitle: text("transformed_title"),
  verdictQuestion: text("verdict_question").notNull(),
  source: varchar("source", { length: 100 }),
  link: text("link").notNull(),
  pubDate: varchar("pub_date", { length: 100 }),
  titleType: varchar("title_type", { length: 20 }).default("insight"),
  sideA: text("side_a"),
  sideB: text("side_b"),
  insightContext: text("insight_context"),
  triggerType: varchar("trigger_type", { length: 20 }).default("outrage"),
  vsA: text("vs_a"),
  vsB: text("vs_b"),
  dopamineScore: integer("dopamine_score").default(50),
  summary: text("summary"),
  tags: text("tags").array(),
  viewCount: integer("view_count").default(0),
  betCount: integer("bet_count").default(0),
  isHallOfFame: boolean("is_hall_of_fame").default(false),
  sourceRegion: varchar("source_region", { length: 10 }).default("US"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  sectionIdx: index("news_cache_section_idx").on(table.section),
  newsIdIdx: uniqueIndex("news_cache_news_id_idx").on(table.newsId),
  expiresAtIdx: index("news_cache_expires_at_idx").on(table.expiresAt),
  dopamineScoreIdx: index("news_cache_dopamine_score_idx").on(table.dopamineScore),
}));

// 뉴스 캐시 메타 정보 - 섹션별 업데이트 시간 관리
export const newsCacheMeta = pgTable("news_cache_meta", {
  id: serial("id").primaryKey(),
  section: varchar("section", { length: 50 }).notNull().unique(),
  lastUpdated: timestamp("last_updated").notNull(),
  nextUpdate: timestamp("next_update").notNull(),
  itemCount: integer("item_count").default(0),
});

export const insertNewsCacheSchema = createInsertSchema(newsCache).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertNewsCache = z.infer<typeof insertNewsCacheSchema>;
export type NewsCache = typeof newsCache.$inferSelect;

export const insertNewsCacheMetaSchema = createInsertSchema(newsCacheMeta).omit({ id: true });
export type InsertNewsCacheMeta = z.infer<typeof insertNewsCacheMetaSchema>;
export type NewsCacheMeta = typeof newsCacheMeta.$inferSelect;

// ============================================================================
// 라이브 뉴스 캐시 - Multi-Country Live News Cache (for cold start)
// ============================================================================
// liveNewsData 전체를 JSON으로 저장 (6개국 × 6카테고리 = ~360개 뉴스 아이템)
export const liveNewsCache = pgTable("live_news_cache", {
  id: serial("id").primaryKey(),
  dataKey: varchar("data_key", { length: 50 }).notNull().unique().default("live_news"), // Always "live_news"
  data: jsonb("data").notNull(), // Full liveNewsData JSON
  lastUpdated: timestamp("last_updated").notNull(),
  nextUpdate: timestamp("next_update"),
  itemCount: integer("item_count").default(0), // Total news items across all countries
});

export const insertLiveNewsCacheSchema = createInsertSchema(liveNewsCache).omit({ id: true });
export type InsertLiveNewsCache = z.infer<typeof insertLiveNewsCacheSchema>;
export type LiveNewsCache = typeof liveNewsCache.$inferSelect;

// ============================================================================
// 통합된 채팅 시스템 - Unified Chat System
// ============================================================================

// 통합된 채팅방 테이블 - 모든 종류의 채팅방을 하나로 관리
export const unifiedChats = pgTable("unified_chats", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 100 }), // 채팅방 제목 (그룹 채팅의 경우)
  type: varchar("type").notNull().default("one_on_one"), // "one_on_one", "group", "multi_agent"
  createdBy: varchar("created_by").references(() => users.id).notNull(), // 채팅방 생성자
  isResponseBlocked: boolean("is_response_blocked").default(false), // 챗봇 응답 중 다른 사용자 입력 차단
  currentRespondingAgent: integer("current_responding_agent"), // 현재 응답 중인 에이전트 ID
  responseStartedAt: timestamp("response_started_at"), // 응답 시작 시간
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  lastMessageAt: timestamp("last_message_at").defaultNow(),
});

// 통합된 채팅 참가자 테이블 - 사용자와 에이전트를 하나로 관리
export const chatParticipants = pgTable("chat_participants", {
  id: serial("id").primaryKey(),
  chatId: integer("chat_id").references(() => unifiedChats.id).notNull(),
  participantType: varchar("participant_type").notNull(), // "user" or "agent"
  userId: varchar("user_id").references(() => users.id), // 사용자인 경우
  agentId: integer("agent_id").references(() => agents.id), // 에이전트인 경우
  joinedAt: timestamp("joined_at").defaultNow(),
  lastReadAt: timestamp("last_read_at"),
  isActive: boolean("is_active").default(true), // 참가자가 활성 상태인지
});

// 통합된 채팅 메시지 테이블 - 모든 메시지를 하나로 관리
export const chatMessages = pgTable("chat_messages", {
  id: serial("id").primaryKey(),
  chatId: integer("chat_id").references(() => unifiedChats.id).notNull(),
  content: text("content").notNull(),
  senderType: varchar("sender_type").notNull(), // "user" or "agent"
  senderId: varchar("sender_id"), // 사용자 ID (사용자인 경우)
  agentId: integer("agent_id"), // 에이전트 ID (에이전트인 경우)
  targetAgentIds: jsonb("target_agent_ids").default("[]"), // 특정 에이전트들을 대상으로 한 메시지
  // 기존 메시지 필드들 유지
  templateUsed: varchar("template_used"), // 사용된 템플릿 ID
  isGreeting: boolean("is_greeting").default(false), // 인사 메시지 여부
  isSynthesized: boolean("is_synthesized").default(false), // 종합 의견 여부
  responseQuality: varchar("response_quality"), // low, medium, high
  similarityScore: numeric("similarity_score"), // 유사도 점수
  createdAt: timestamp("created_at").defaultNow(),
});

// 대화 분석 결과 테이블 - 대화방별 시간대별 카테고리 분석 데이터 저장
export const conversationAnalytics = pgTable("conversation_analytics", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").references(() => conversations.id).notNull(), // 대화방 ID
  userId: varchar("user_id").references(() => users.id).notNull(),
  periodType: varchar("period_type").notNull(), // "week", "month", "quarter", "year"
  periodStart: timestamp("period_start").notNull(), // 분석 기간 시작
  periodEnd: timestamp("period_end").notNull(), // 분석 기간 종료
  categoryData: jsonb("category_data").notNull(), // 카테고리별 데이터 { "고민": 30, "질문": 25, "연애": 15, ... }
  totalMessages: integer("total_messages").notNull().default(0), // 해당 기간의 총 메시지 수
  lastAnalyzedMessageId: integer("last_analyzed_message_id"), // 마지막 분석 메시지 ID (증분 분석용)
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  conversations: many(conversations),
  managedAgents: many(agents),
  uploadedDocuments: many(documents),
}));

export const organizationsRelations = relations(organizations, ({ one, many }) => ({
  parent: one(organizations, {
    fields: [organizations.parentId],
    references: [organizations.id],
    relationName: "parentChild",
  }),
  children: many(organizations, {
    relationName: "parentChild",
  }),
  agents: many(agents),
}));

export const agentsRelations = relations(agents, ({ one, many }) => ({
  manager: one(users, {
    fields: [agents.managerId],
    references: [users.id],
  }),
  organization: one(organizations, {
    fields: [agents.organizationId],
    references: [organizations.id],
  }),
  conversations: many(conversations),
  documents: many(documents),
  stats: one(agentStats, {
    fields: [agents.id],
    references: [agentStats.agentId],
  }),
}));

export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  user: one(users, {
    fields: [conversations.userId],
    references: [users.id],
  }),
  agent: one(agents, {
    fields: [conversations.agentId],
    references: [agents.id],
  }),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one, many }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
  reactions: many(messageReactions),
}));

export const documentsRelations = relations(documents, ({ one }) => ({
  agent: one(agents, {
    fields: [documents.agentId],
    references: [agents.id],
  }),
  uploadedBy: one(users, {
    fields: [documents.uploadedBy],
    references: [users.id],
  }),
}));

export const agentStatsRelations = relations(agentStats, ({ one }) => ({
  agent: one(agents, {
    fields: [agentStats.agentId],
    references: [agents.id],
  }),
}));

export const messageReactionsRelations = relations(messageReactions, ({ one }) => ({
  message: one(messages, {
    fields: [messageReactions.messageId],
    references: [messages.id],
  }),
  user: one(users, {
    fields: [messageReactions.userId],
    references: [users.id],
  }),
}));

export const qaImprovementCommentsRelations = relations(qaImprovementComments, ({ one }) => ({
  conversation: one(conversations, {
    fields: [qaImprovementComments.conversationId],
    references: [conversations.id],
  }),
  createdBy: one(users, {
    fields: [qaImprovementComments.createdBy],
    references: [users.id],
  }),
}));

// 그룹 채팅 관련 Relations
export const groupChatsRelations = relations(groupChats, ({ one, many }) => ({
  createdBy: one(users, {
    fields: [groupChats.createdBy],
    references: [users.id],
  }),
  members: many(groupChatMembers),
  agents: many(groupChatAgents),
  messages: many(groupChatMessages),
}));

export const groupChatMembersRelations = relations(groupChatMembers, ({ one }) => ({
  groupChat: one(groupChats, {
    fields: [groupChatMembers.groupChatId],
    references: [groupChats.id],
  }),
  user: one(users, {
    fields: [groupChatMembers.userId],
    references: [users.id],
  }),
}));

export const groupChatAgentsRelations = relations(groupChatAgents, ({ one }) => ({
  groupChat: one(groupChats, {
    fields: [groupChatAgents.groupChatId],
    references: [groupChats.id],
  }),
  agent: one(agents, {
    fields: [groupChatAgents.agentId],
    references: [agents.id],
  }),
}));

export const groupChatMessagesRelations = relations(groupChatMessages, ({ one }) => ({
  groupChat: one(groupChats, {
    fields: [groupChatMessages.groupChatId],
    references: [groupChats.id],
  }),
  sender: one(users, {
    fields: [groupChatMessages.senderId],
    references: [users.id],
  }),
  agent: one(agents, {
    fields: [groupChatMessages.agentId],
    references: [agents.id],
  }),
}));

// 통합 채팅 시스템 Relations
export const unifiedChatsRelations = relations(unifiedChats, ({ one, many }) => ({
  createdBy: one(users, {
    fields: [unifiedChats.createdBy],
    references: [users.id],
  }),
  participants: many(chatParticipants),
  messages: many(chatMessages),
}));

export const chatParticipantsRelations = relations(chatParticipants, ({ one }) => ({
  chat: one(unifiedChats, {
    fields: [chatParticipants.chatId],
    references: [unifiedChats.id],
  }),
  user: one(users, {
    fields: [chatParticipants.userId],
    references: [users.id],
  }),
  agent: one(agents, {
    fields: [chatParticipants.agentId],
    references: [agents.id],
  }),
}));

export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  chat: one(unifiedChats, {
    fields: [chatMessages.chatId],
    references: [unifiedChats.id],
  }),
  sender: one(users, {
    fields: [chatMessages.senderId],
    references: [users.id],
  }),
  agent: one(agents, {
    fields: [chatMessages.agentId],
    references: [agents.id],
  }),
}));

// Insert schemas
export const insertAgentSchema = createInsertSchema(agents).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  // 기본 정보
  name: z.string().min(1, "에이전트 이름은 필수입니다").max(20, "에이전트 이름은 최대 20자입니다"),
  description: z.string().max(200, "설명은 최대 200자입니다"),
  creatorId: z.string().min(1, "생성자 ID는 필수입니다"),
  
  // 카테고리 및 상태
  upperCategory: z.string().optional(),
  lowerCategory: z.string().optional(),
  detailCategory: z.string().optional(),
  status: z.enum(["active", "inactive", "pending"]).optional(),
  
  // 모델 및 응답 설정
  llmModel: z.string().optional(),
  chatbotType: z.enum(["strict-doc", "doc-fallback-llm", "general-llm", "llm-with-web-search"]).optional(),
  maxInputLength: z.number().min(1).max(10000).optional(),
  maxResponseLength: z.number().min(1).max(10000).optional(),
  
  // 웹 검색 관련 설정
  webSearchEnabled: z.boolean().optional(),
  searchEngine: z.string().optional(),
  bingApiKey: z.string().optional(),
  
  // 페르소나 설정
  personaNickname: z.string().optional(),
  speechStyle: z.string().optional(),
  personality: z.string().optional(),
  forbiddenResponseStyle: z.string().optional(),
  additionalPrompt: z.string().optional(),
  extraPrompt: z.string().optional(),
  
  // 🎭 대화 스타일 및 관계 설정
  rolePosition: z.enum(ROLE_POSITIONS).optional(),
  defaultUserRelationship: z.enum(RELATIONSHIP_TYPES).optional(),
  
  // 파일 업로드 설정
  documentType: z.string().optional(),
  maxFileSize: z.string().optional(),
  
  // 문서 설정
  uploadFormats: z.array(z.string()).optional(),
  uploadMethod: z.enum(["dragdrop", "onedrive"]).optional(),
  maxFileCount: z.number().min(1).max(1000).optional(),
  maxFileSizeMB: z.number().min(1).max(1000).optional(),
  documentManagerIds: z.array(z.string()).optional(),
  
  // 권한 설정
  visibility: z.enum(["private", "custom", "group", "organization"]).optional(),
  allowedGroups: z.array(z.string()).optional(),
  agentManagerIds: z.array(z.string()).optional(),
  agentEditorIds: z.array(z.string()).optional(),
  
  // 기존 UI 관련 필드들
  icon: z.string().optional(),
  backgroundColor: z.string().optional(),
  isCustomIcon: z.boolean().optional(),
  
  // 에이전트 유형 정보
  type: z.string().optional(),
  
  // 레거시 필드들 (호환성 유지)
  category: z.string().optional(),
  organizationId: z.number().optional(),
  isActive: z.boolean().optional(),
});

export const insertConversationSchema = createInsertSchema(conversations).omit({
  id: true,
  lastMessageAt: true,
  createdAt: true,
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
  templateUsed: true,
  isGreeting: true,
  isSynthesized: true,
  responseQuality: true,
  similarityScore: true,
});

export const insertQAImprovementCommentSchema = createInsertSchema(qaImprovementComments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertDocumentSchema = createInsertSchema(documents).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertMessageReactionSchema = createInsertSchema(messageReactions).omit({
  id: true,
  createdAt: true,
});

export const insertResponseTemplateSchema = createInsertSchema(responseTemplates).omit({
  id: true,
  usageCount: true,
  lastUsed: true,
  createdAt: true,
});

export const insertConversationTemplateHistorySchema = createInsertSchema(conversationTemplateHistory).omit({
  id: true,
  usedAt: true,
});

export const insertDisclaimerHistorySchema = createInsertSchema(disclaimerHistory).omit({
  id: true,
  shownAt: true,
});

export const insertGroupChatSchema = createInsertSchema(groupChats).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastMessageAt: true,
});

export const insertGroupChatMemberSchema = createInsertSchema(groupChatMembers).omit({
  id: true,
  joinedAt: true,
});

export const insertGroupChatAgentSchema = createInsertSchema(groupChatAgents).omit({
  id: true,
  addedAt: true,
});

export const insertGroupChatUserAgentSettingsSchema = createInsertSchema(groupChatUserAgentSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  relationshipType: z.string().min(1, "관계 타입은 필수입니다").optional(),
  languagePreference: z.string().min(1, "언어 설정은 필수입니다").optional(),
  debateIntensity: z.string().refine(
    (val) => {
      const num = parseFloat(val);
      return !isNaN(num) && num >= 0 && num <= 1;
    },
    { message: "토론 강도는 0.0에서 1.0 사이여야 합니다" }
  ).optional(),
});

export const insertRelationshipToneSchema = createInsertSchema(relationshipTones).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  relationshipType: z.string().min(1, "관계 타입은 필수입니다"),
  toneName: z.string().min(1, "톤 이름은 필수입니다"),
  basePrompt: z.string().min(1, "기본 프롬프트는 필수입니다"),
  toneInstructions: z.string().min(1, "톤 지침은 필수입니다"),
  exampleResponse: z.string().optional(),
  dialogueGoal: z.string().optional(),
  thinkingPattern: z.string().optional(),
  promptTemplate: z.array(z.string()).optional(),
});

export const insertToneApplicationLogSchema = createInsertSchema(toneApplicationLogs).omit({
  id: true,
  createdAt: true,
}).extend({
  agentId: z.number().min(1, "에이전트 ID는 필수입니다"),
  agentName: z.string().min(1, "에이전트 이름은 필수입니다"),
  relationshipType: z.string().min(1, "관계 타입은 필수입니다"),
  beforePrompt: z.string().min(1, "적용 전 프롬프트는 필수입니다"),
  afterPrompt: z.string().min(1, "적용 후 프롬프트는 필수입니다"),
  characterArchetype: z.string().optional(),
  debateIntensity: z.number().min(0).max(1).optional(),
  userId: z.string().optional(),
  groupChatId: z.number().optional(),
  messageId: z.number().optional(),
});

export const insertDebateTopicSchema = createInsertSchema(debateTopics).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// 🎭 캐릭터 아바타 Insert Schema
export const insertCharacterAvatarSchema = createInsertSchema(characterAvatars).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  generatedAt: true,
});

// 통합 채팅 시스템 Insert Schemas
export const insertUnifiedChatSchema = createInsertSchema(unifiedChats).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastMessageAt: true,
}).extend({
  title: z.string().max(100, "채팅방 제목은 최대 100자입니다").optional(),
  type: z.enum(["one_on_one", "group", "multi_agent"]).optional(),
  createdBy: z.string().min(1, "생성자 ID는 필수입니다"),
});

export const insertChatParticipantSchema = createInsertSchema(chatParticipants).omit({
  id: true,
  joinedAt: true,
}).extend({
  chatId: z.number().min(1, "채팅방 ID는 필수입니다"),
  participantType: z.enum(["user", "agent"], { required_error: "참가자 타입은 필수입니다" }),
  userId: z.string().optional(),
  agentId: z.number().optional(),
}).refine(
  (data) => (data.participantType === "user" && data.userId) || (data.participantType === "agent" && data.agentId),
  {
    message: "사용자인 경우 userId가, 에이전트인 경우 agentId가 필요합니다",
    path: ["userId", "agentId"],
  }
);

export const insertChatMessageSchema = createInsertSchema(chatMessages).omit({
  id: true,
  createdAt: true,
  templateUsed: true,
  isGreeting: true,
  isSynthesized: true,
  responseQuality: true,
  similarityScore: true,
}).extend({
  chatId: z.number().min(1, "채팅방 ID는 필수입니다"),
  content: z.string().min(1, "메시지 내용은 필수입니다"),
  senderType: z.enum(["user", "agent"], { required_error: "발신자 타입은 필수입니다" }),
  senderId: z.string().optional(),
  agentId: z.number().optional(),
  targetAgentIds: z.array(z.number()).optional(),
}).refine(
  (data) => (data.senderType === "user" && data.senderId) || (data.senderType === "agent" && data.agentId),
  {
    message: "사용자인 경우 senderId가, 에이전트인 경우 agentId가 필요합니다",
    path: ["senderId", "agentId"],
  }
);

export const insertConversationAnalyticsSchema = createInsertSchema(conversationAnalytics).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  conversationId: z.number().min(1, "대화방 ID는 필수입니다"),
  userId: z.string().min(1, "사용자 ID는 필수입니다"),
  periodType: z.enum(["week", "month", "quarter", "year"], { required_error: "기간 타입은 필수입니다" }),
  categoryData: z.record(z.number()).refine(
    (data) => Object.keys(data).length > 0,
    { message: "최소 하나의 카테고리 데이터가 필요합니다" }
  ),
  totalMessages: z.number().min(0, "총 메시지 수는 0 이상이어야 합니다"),
  lastAnalyzedMessageId: z.number().optional(),
});

export const insertGroupChatMessageSchema = createInsertSchema(groupChatMessages).omit({
  id: true,
  createdAt: true,
});

export const insertScenarioSummarySchema = createInsertSchema(scenarioSummaries).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertOrganizationCategorySchema = createInsertSchema(organizationCategories).omit({
  id: true,
  createdAt: true,
});

export const insertOrganizationSchema = createInsertSchema(organizations).omit({
  id: true,
  createdAt: true,
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  // 기본 정보
  name: z.string().min(1, "이름은 필수입니다").max(50, "이름은 최대 50자입니다").optional(),
  email: z.string().email("올바른 이메일 형식이어야 합니다").max(100, "이메일은 최대 100자입니다").optional(),
  passwordHash: z.string().optional(),
  
  // 카테고리 및 소속
  upperCategory: z.string().optional(),
  lowerCategory: z.string().optional(),
  detailCategory: z.string().optional(),
  groups: z.array(z.string()).optional(),
  usingAgents: z.array(z.string()).optional(),
  managedCategories: z.array(z.string()).optional(),
  managedAgents: z.array(z.string()).optional(),
  
  // 역할 및 권한
  role: z.enum([
    "master_admin", 
    "operation_admin", 
    "category_admin", 
    "agent_admin", 
    "qa_admin", 
    "doc_admin", 
    "user", 
    "external"
  ], {
    required_error: "시스템 역할은 필수입니다",
    invalid_type_error: "올바른 시스템 역할을 선택해주세요"
  }),
  position: z.string().optional(), // 조직 내 직책 (예: 학과장, 조교, 연구원, 매니저 등)
  permissions: z.record(z.boolean()).optional(),
  
  // 계정 상태
  status: z.enum(["active", "inactive", "locked", "pending", "deleted"]).optional(),
  lockedReason: z.string().optional(),
  
  // 활동 및 인증
  loginFailCount: z.number().min(0).optional(),
  lastLoginIP: z.string().optional(),
  authProvider: z.enum(["email", "sso", "oauth"]).optional(),
});

// Types
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect & {
  upperCategory?: string;
  lowerCategory?: string;
  detailCategory?: string;
};
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Agent = typeof agents.$inferSelect & {
  managerFirstName?: string | null;
  managerLastName?: string | null;
  managerUsername?: string | null;
  organizationName?: string | null;
  organizationType?: string | null;
  documentCount?: number;
  userCount?: number;
  messageCount?: number;
};
export type InsertAgent = z.infer<typeof insertAgentSchema>;
export type Organization = typeof organizations.$inferSelect;
export type InsertOrganization = z.infer<typeof insertOrganizationSchema>;
export type Conversation = typeof conversations.$inferSelect;
export type InsertConversation = z.infer<typeof insertConversationSchema>;
export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Document = typeof documents.$inferSelect;
export type InsertDocument = z.infer<typeof insertDocumentSchema>;
export type AgentStats = typeof agentStats.$inferSelect;
export type MessageReaction = typeof messageReactions.$inferSelect;
export type InsertMessageReaction = z.infer<typeof insertMessageReactionSchema>;
export type OrganizationCategory = typeof organizationCategories.$inferSelect;
export type InsertOrganizationCategory = z.infer<typeof insertOrganizationCategorySchema>;
export type QAImprovementComment = typeof qaImprovementComments.$inferSelect;
export type InsertQAImprovementComment = z.infer<typeof insertQAImprovementCommentSchema>;

// 그룹 채팅 관련 타입들
export type GroupChat = typeof groupChats.$inferSelect;
export type InsertGroupChat = z.infer<typeof insertGroupChatSchema>;
export type GroupChatMember = typeof groupChatMembers.$inferSelect;
export type InsertGroupChatMember = z.infer<typeof insertGroupChatMemberSchema>;
export type GroupChatAgent = typeof groupChatAgents.$inferSelect;
export type InsertGroupChatAgent = z.infer<typeof insertGroupChatAgentSchema>;
export type GroupChatUserAgentSettings = typeof groupChatUserAgentSettings.$inferSelect;
export type InsertGroupChatUserAgentSettings = z.infer<typeof insertGroupChatUserAgentSettingsSchema>;
export type RelationshipTone = typeof relationshipTones.$inferSelect;
export type InsertRelationshipTone = z.infer<typeof insertRelationshipToneSchema>;
export type ToneApplicationLog = typeof toneApplicationLogs.$inferSelect;
export type InsertToneApplicationLog = z.infer<typeof insertToneApplicationLogSchema>;
export type DebateTopic = typeof debateTopics.$inferSelect;
export type InsertDebateTopic = z.infer<typeof insertDebateTopicSchema>;
export type GroupChatMessage = typeof groupChatMessages.$inferSelect;
export type InsertGroupChatMessage = z.infer<typeof insertGroupChatMessageSchema>;

// 🎭 캐릭터 아바타 타입들
export type CharacterAvatar = typeof characterAvatars.$inferSelect;
export type InsertCharacterAvatar = z.infer<typeof insertCharacterAvatarSchema>;

// 시나리오 요약 타입들
export type ScenarioSummaryRecord = typeof scenarioSummaries.$inferSelect;
export type InsertScenarioSummary = z.infer<typeof insertScenarioSummarySchema>;

// 캐릭터 말하는 방식 패턴 타입들
export type CharacterSpeakingPattern = typeof characterSpeakingPatterns.$inferSelect;
export type InsertCharacterSpeakingPattern = typeof characterSpeakingPatterns.$inferInsert;
export const insertCharacterSpeakingPatternSchema = createInsertSchema(characterSpeakingPatterns);

// 표현 사용 이력 타입들
export type PhraseUsageHistory = typeof phraseUsageHistory.$inferSelect;
export type InsertPhraseUsageHistory = typeof phraseUsageHistory.$inferInsert;
export const insertPhraseUsageHistorySchema = createInsertSchema(phraseUsageHistory);

// 새 템플릿 관련 타입들
export type ResponseTemplate = typeof responseTemplates.$inferSelect;
export type ConversationTemplateHistory = typeof conversationTemplateHistory.$inferSelect;
export type DisclaimerHistory = typeof disclaimerHistory.$inferSelect;
export type InsertResponseTemplate = z.infer<typeof insertResponseTemplateSchema>;
export type InsertConversationTemplateHistory = z.infer<typeof insertConversationTemplateHistorySchema>;
export type InsertDisclaimerHistory = z.infer<typeof insertDisclaimerHistorySchema>;

// User edit schema for admin interface
export const userEditSchema = z.object({
  name: z.string().min(1, "이름을 입력해주세요"),
  email: z.string().email("올바른 이메일 형식을 입력해주세요").optional(),
  upperCategory: z.string().optional(),
  lowerCategory: z.string().optional(),
  detailCategory: z.string().optional(),
  position: z.string().optional(),
  usingAgents: z.array(z.string()).optional(),
  managedCategories: z.array(z.string()).optional(),
  managedAgents: z.array(z.string()).optional(),
  organizationAffiliations: z.array(z.object({
    upperCategory: z.string(),
    lowerCategory: z.string(),
    detailCategory: z.string(),
    position: z.string(),
    systemRole: z.string()
  })).optional(),
  agentPermissions: z.array(z.object({
    agentName: z.string(),
    permissions: z.array(z.string())
  })).optional(),
  userMemo: z.string().optional(),
  role: z.enum([
    "master_admin", 
    "operation_admin", 
    "category_admin", 
    "agent_admin", 
    "qa_admin", 
    "doc_admin", 
    "user", 
    "external"
  ]),
  status: z.enum(["active", "inactive", "locked", "pending"]),
});

export type UserEditFormData = z.infer<typeof userEditSchema>;

// 통합 채팅 시스템 타입들
export type UnifiedChat = typeof unifiedChats.$inferSelect;
export type InsertUnifiedChat = z.infer<typeof insertUnifiedChatSchema>;
export type ChatParticipant = typeof chatParticipants.$inferSelect;
export type InsertChatParticipant = z.infer<typeof insertChatParticipantSchema>;
export type ChatMessage = typeof chatMessages.$inferSelect;
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;

// 대화 분석 타입들
export type ConversationAnalytics = typeof conversationAnalytics.$inferSelect;
export type InsertConversationAnalytics = z.infer<typeof insertConversationAnalyticsSchema>;

// 카드 레이아웃 시스템 테이블
export const cardLayouts = pgTable("card_layouts", {
  id: serial("id").primaryKey(),
  cardType: varchar("card_type", { length: 20 }).notNull(), // 카드 타입
  targetType: varchar("target_type", { length: 20 }), // 타겟 타입
  targetId: integer("target_id"), // 타겟 ID
  gridWidth: integer("grid_width").notNull().default(1), // 그리드 너비
  gridHeight: integer("grid_height").notNull().default(1), // 그리드 높이
  positionX: integer("position_x").notNull().default(0), // X 위치
  positionY: integer("position_y").notNull().default(0), // Y 위치
  title: varchar("title", { length: 200 }),
  description: text("description"),
  imageUrl: varchar("image_url", { length: 500 }),
  backgroundColor: varchar("background_color", { length: 50 }),
  priority: integer("priority").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const cardFolders = pgTable("card_folders", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 100 }).notNull(),
  description: text("description"),
  image: varchar("image", { length: 500 }), // 폴더 커버 이미지 URL
  createdBy: varchar("created_by").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const cardItems = pgTable("card_items", {
  id: serial("id").primaryKey(),
  type: varchar("type", { length: 20 }).notNull(), // 'chat', 'folder', 'link'
  title: varchar("title", { length: 100 }).notNull(),
  description: text("description"),
  image: varchar("image", { length: 500 }), // 카드 배경 이미지 URL (크롭된 최종 이미지)
  originalImage: varchar("original_image", { length: 500 }), // 원본 이미지 URL (레이아웃 편집용)
  imageTransform: jsonb("image_transform").$type<{ x: number; y: number; scale: number; rotation?: number }>(), // 이미지 변환 정보
  color: varchar("color", { length: 50 }), // 커스텀 배경 색상 (Tailwind 클래스명)
  icon: varchar("icon", { length: 50 }), // Lucide 아이콘 이름 (예: "MessageCircle", "Star")
  customIcon: varchar("custom_icon", { length: 500 }), // 업로드된 커스텀 아이콘 이미지 URL
  
  // 타입별 참조 ID
  chatRoomId: integer("chat_room_id"), // type='chat'일 때 - 그룹 채팅 또는 1:1 대화 ID
  folderId: integer("folder_id").references(() => cardFolders.id), // type='folder'일 때
  targetChatRoomId: integer("target_chat_room_id"), // type='link'일 때 - 그룹 채팅 또는 1:1 대화 ID
  sourceFolderId: integer("source_folder_id").references(() => cardFolders.id), // type='link'일 때 (원본 폴더)
  targetRoute: varchar("target_route", { length: 200 }), // type='link'일 때 일반 라우트 경로 (/management, /analytics 등)
  
  // 레이아웃 정보
  gridSizeX: integer("grid_size_x").notNull().default(1), // 가로 그리드 크기 (1-4)
  gridSizeY: integer("grid_size_y").notNull().default(1), // 세로 그리드 크기 (1-4)
  positionX: integer("position_x").notNull().default(0), // 그리드 X 위치
  positionY: integer("position_y").notNull().default(0), // 그리드 Y 위치
  position: integer("position").notNull().default(0), // 표시 순서 (드래그 앤 드롭으로 변경)
  
  // 소속 정보 (홈 또는 폴더 내부)
  parentFolderId: integer("parent_folder_id").references(() => cardFolders.id), // null이면 홈 화면
  
  createdBy: varchar("created_by").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 사용자별 카드 조회 기록 테이블 (NEW 뱃지 추적용)
export const userCardViews = pgTable("user_card_views", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  cardItemId: integer("card_item_id").references(() => cardItems.id).notNull(),
  firstViewedAt: timestamp("first_viewed_at").defaultNow(), // 사용자가 처음 카드를 클릭한 시간
}, (table) => [
  uniqueIndex("idx_user_card_views_unique").on(table.userId, table.cardItemId),
]);

// Zod 스키마
export const insertCardFolderSchema = createInsertSchema(cardFolders);
export const insertCardItemSchema = createInsertSchema(cardItems);
export const insertUserCardViewSchema = createInsertSchema(userCardViews);

// 타입 정의
export type CardFolder = typeof cardFolders.$inferSelect;
export type InsertCardFolder = z.infer<typeof insertCardFolderSchema>;
export type CardItem = typeof cardItems.$inferSelect;
export type InsertCardItem = z.infer<typeof insertCardItemSchema>;
export type UserCardView = typeof userCardViews.$inferSelect;
export type InsertUserCardView = z.infer<typeof insertUserCardViewSchema>;

// 게시판 테이블
export const boards = pgTable("boards", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 100 }).notNull(),
  description: text("description"),
  icon: varchar("icon", { length: 50 }), // Lucide 아이콘 이름
  color: varchar("color", { length: 50 }), // Tailwind 색상 클래스
  isActive: boolean("is_active").notNull().default(true),
  order: integer("order").notNull().default(0), // 정렬 순서
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 게시물 테이블
export const boardPosts = pgTable("board_posts", {
  id: serial("id").primaryKey(),
  boardId: integer("board_id").references(() => boards.id).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  content: text("content").notNull(),
  authorId: varchar("author_id").references(() => users.id).notNull(),
  isPinned: boolean("is_pinned").notNull().default(false), // 상단 고정
  viewCount: integer("view_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 게시판 관계
export const boardsRelations = relations(boards, ({ many }) => ({
  posts: many(boardPosts),
}));

export const boardPostsRelations = relations(boardPosts, ({ one }) => ({
  board: one(boards, {
    fields: [boardPosts.boardId],
    references: [boards.id],
  }),
  author: one(users, {
    fields: [boardPosts.authorId],
    references: [users.id],
  }),
}));

// Zod 스키마
export const insertBoardSchema = createInsertSchema(boards);
export const insertBoardPostSchema = createInsertSchema(boardPosts);

// 타입 정의
export type Board = typeof boards.$inferSelect;
export type InsertBoard = z.infer<typeof insertBoardSchema>;
export type BoardPost = typeof boardPosts.$inferSelect;
export type InsertBoardPost = z.infer<typeof insertBoardPostSchema>;

// 토큰 사용량 추적 테이블 (Step 1: Analytics 통합)
export const tokenUsage = pgTable("token_usage", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id), // nullable - 시스템 사용일 수도 있음
  agentId: integer("agent_id").references(() => agents.id),
  conversationId: integer("conversation_id").references(() => conversations.id),
  groupChatId: integer("group_chat_id").references(() => groupChats.id),
  
  // 🌍 Step 1: 방문자/세션 정보 (Analytics 통합)
  visitorId: varchar("visitor_id", { length: 64 }), // 익명 방문자 식별자
  sessionId: varchar("session_id", { length: 64 }), // 세션 ID
  ipHash: varchar("ip_hash", { length: 64 }), // 🎯 V405: IP 해시 (관리자 제외 필터링용)
  
  // 🌍 Step 1: 지역 정보 (서버사이드 IP 감지)
  ipCountry: varchar("ip_country", { length: 10 }), // ISO 국가 코드 (KR, US, JP 등)
  ipCity: varchar("ip_city", { length: 100 }), // 도시명
  ipRegion: varchar("ip_region", { length: 100 }), // 지역/주
  geoSource: varchar("geo_source", { length: 20 }), // cf, ipapi, self, unknown
  geoConfidence: integer("geo_confidence").default(0), // 0-100 신뢰도
  
  // 🌍 Step 1: 디바이스 정보
  deviceType: varchar("device_type", { length: 20 }), // desktop, mobile, tablet
  browser: varchar("browser", { length: 50 }), // Chrome, Safari, Firefox 등
  os: varchar("os", { length: 50 }), // Windows, macOS, iOS, Android 등
  
  // 🌍 V401: Analytics 버전 태깅 (Legacy 데이터 분리용)
  analyticsVersion: integer("analytics_version").default(0), // 0=legacy, 401=V401+
  
  feature: varchar("feature", { length: 50 }).notNull(), // chat, document_analysis, image_generation, summarization 등
  model: varchar("model", { length: 50 }).notNull(), // gpt-4o, gpt-4o-mini 등
  
  promptTokens: integer("prompt_tokens").notNull().default(0),
  completionTokens: integer("completion_tokens").notNull().default(0),
  totalTokens: integer("total_tokens").notNull().default(0),
  estimatedCost: numeric("estimated_cost", { precision: 10, scale: 6 }).default("0"), // USD
  
  requestDuration: integer("request_duration"), // 요청 시간 (ms)
  metadata: jsonb("metadata"), // 추가 정보
  
  timestamp: timestamp("timestamp").defaultNow().notNull(),
}, (table) => [
  index("idx_token_usage_timestamp").on(table.timestamp),
  index("idx_token_usage_user_timestamp").on(table.userId, table.timestamp),
  index("idx_token_usage_feature").on(table.feature),
  // 🌍 Step 1: 지역/모델별 비용 분석용 인덱스
  index("idx_token_usage_country").on(table.ipCountry, table.timestamp),
  index("idx_token_usage_model_country").on(table.model, table.ipCountry, table.timestamp),
  index("idx_token_usage_visitor").on(table.visitorId, table.timestamp),
]);

// 토큰 사용량 관계
export const tokenUsageRelations = relations(tokenUsage, ({ one }) => ({
  user: one(users, {
    fields: [tokenUsage.userId],
    references: [users.id],
  }),
  agent: one(agents, {
    fields: [tokenUsage.agentId],
    references: [agents.id],
  }),
  conversation: one(conversations, {
    fields: [tokenUsage.conversationId],
    references: [conversations.id],
  }),
  groupChat: one(groupChats, {
    fields: [tokenUsage.groupChatId],
    references: [groupChats.id],
  }),
}));

// Zod 스키마
export const insertTokenUsageSchema = createInsertSchema(tokenUsage);

// 타입 정의
export type TokenUsage = typeof tokenUsage.$inferSelect;
export type InsertTokenUsage = z.infer<typeof insertTokenUsageSchema>;

// ========================================
// 🎯 토큰 절감을 위한 프롬프트 압축 엔진 테이블
// ========================================

// 1. Canon Lock 테이블 - 역할 본질 지키기 도구
// Strict Mode 도메인 옵션 (템플릿 + 커스텀)
export const STRICT_MODE_DOMAINS = [
  "biblical",           // 성경적 정확성 (목사님용)
  "teacher",            // 교육자 (선생님용)
  "customer_service",   // 서비스 상담사
  "custom",             // 직접 작성
] as const;

export type StrictModeDomain = typeof STRICT_MODE_DOMAINS[number];

export const agentCanon = pgTable("agent_canon", {
  agentId: integer("agent_id").primaryKey().references(() => agents.id, { onDelete: 'cascade' }),
  strictMode: varchar("strict_mode", { length: 50 }), // null = 비활성화, 값 = 도메인 선택 (biblical, teacher, customer_service, custom)
  customRule: text("custom_rule"), // strictMode="custom"일 때 사용자가 직접 작성한 규칙
  sources: text("sources").array().notNull().default(sql`ARRAY[]::text[]`), // Canon 범위 문서 ID 또는 태그
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 2. 유머 설정 테이블 - 스타일 선택 기반 유머 시스템
export const HUMOR_STYLES = [
  "wit",              // 위트: 가볍게 재치있는 한 마디
  "wordplay",         // 말장난: 언어유희/동음이의 장난
  "reaction",         // 리액션: 놀람/과장/상황극 반응
  "dry",              // 드라이: 건조하고 담백한 한 줄
  "self_deprecating", // 자조: 스스로를 낮춰 웃김
  "goofy",            // 허당/슬랩스틱: 일부러 허술·엉뚱
  "pattern",          // 패턴/콜백: 반복/주기적 회수 개그
  "wholesome"         // 훈훈/센스: 따뜻하고 미소 유발
] as const;

export type HumorStyle = typeof HUMOR_STYLES[number];

export const agentHumor = pgTable("agent_humor", {
  agentId: integer("agent_id").primaryKey().references(() => agents.id, { onDelete: 'cascade' }),
  enabled: boolean("enabled").notNull().default(false), // 유머 사용 여부
  styles: text("styles").array().notNull().default(sql`ARRAY[]::text[]`), // 선택된 유머 스타일 배열 (wit, wordplay, reaction, dry, self_deprecating, goofy, pattern, wholesome)
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 3. Graph-RAG: Entity 테이블 - External Memory 시스템
export const ENTITY_TYPES = [
  "user",      // 사용자
  "agent",     // 에이전트
  "document",  // 문서
  "topic",     // 주제/개념
  "event"      // 이벤트
] as const;

export type EntityType = typeof ENTITY_TYPES[number];

export const ragEntities = pgTable("rag_entities", {
  id: serial("id").primaryKey(),
  type: varchar("type", { length: 20 }).notNull(), // "user", "agent", "document", "topic", "event"
  externalId: varchar("external_id", { length: 255 }), // users.id, agents.id, documents.id 등
  name: varchar("name", { length: 255 }).notNull(),
  metadata: jsonb("metadata").default(sql`'{}'::jsonb`), // 추가 정보 (임베딩, 속성 등)
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_rag_entities_type").on(table.type),
  index("idx_rag_entities_external_id").on(table.externalId),
  uniqueIndex("idx_rag_entities_type_external_id").on(table.type, table.externalId),
]);

// 4. Graph-RAG: Edge 테이블 - 관계 저장
export const EDGE_TYPES = [
  "trusts",        // 신뢰
  "knows",         // 알고 있음
  "likes",         // 좋아함
  "dislikes",      // 싫어함
  "created",       // 생성함
  "references",    // 참조함
  "related_to"     // 관련됨
] as const;

export type EdgeType = typeof EDGE_TYPES[number];

export const ragEdges = pgTable("rag_edges", {
  id: serial("id").primaryKey(),
  fromEntityId: integer("from_entity_id").references(() => ragEntities.id, { onDelete: 'cascade' }).notNull(),
  toEntityId: integer("to_entity_id").references(() => ragEntities.id, { onDelete: 'cascade' }).notNull(),
  type: varchar("type", { length: 50 }).notNull(), // "trusts", "knows", "likes", etc.
  weight: numeric("weight", { precision: 5, scale: 2 }).default("0.50"), // 관계 강도 (0.0 ~ 1.0)
  metadata: jsonb("metadata").default(sql`'{}'::jsonb`), // 추가 정보
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_rag_edges_from").on(table.fromEntityId),
  index("idx_rag_edges_to").on(table.toEntityId),
  index("idx_rag_edges_type").on(table.type),
]);

// 5. Graph-RAG: Memory 테이블 - 압축된 기억 저장
export const ragMemories = pgTable("rag_memories", {
  id: serial("id").primaryKey(),
  entityId: integer("entity_id").references(() => ragEntities.id, { onDelete: 'cascade' }).notNull(),
  conversationId: integer("conversation_id").references(() => conversations.id, { onDelete: 'cascade' }),
  groupChatId: integer("group_chat_id").references(() => groupChats.id, { onDelete: 'cascade' }),
  content: text("content").notNull(), // 압축된 기억 내용
  importance: numeric("importance", { precision: 3, scale: 2 }).default("0.50"), // 중요도 (0.0 ~ 1.0)
  metadata: jsonb("metadata").default(sql`'{}'::jsonb`), // 추가 정보 (감정, 키워드 등)
  createdAt: timestamp("created_at").defaultNow(),
  expiresAt: timestamp("expires_at"), // 만료 시간 (옵션)
}, (table) => [
  index("idx_rag_memories_entity").on(table.entityId),
  index("idx_rag_memories_conversation").on(table.conversationId),
  index("idx_rag_memories_importance").on(table.importance),
  index("idx_rag_memories_entity_importance_created").on(table.entityId, sql`${table.importance} DESC`, sql`${table.createdAt} DESC`),
]);

// 관계 정의
export const agentCanonRelations = relations(agentCanon, ({ one }) => ({
  agent: one(agents, {
    fields: [agentCanon.agentId],
    references: [agents.id],
  }),
}));

export const agentHumorRelations = relations(agentHumor, ({ one }) => ({
  agent: one(agents, {
    fields: [agentHumor.agentId],
    references: [agents.id],
  }),
}));

export const ragEntitiesRelations = relations(ragEntities, ({ many }) => ({
  outgoingEdges: many(ragEdges, { relationName: "from" }),
  incomingEdges: many(ragEdges, { relationName: "to" }),
  memories: many(ragMemories),
}));

export const ragEdgesRelations = relations(ragEdges, ({ one }) => ({
  fromEntity: one(ragEntities, {
    fields: [ragEdges.fromEntityId],
    references: [ragEntities.id],
    relationName: "from"
  }),
  toEntity: one(ragEntities, {
    fields: [ragEdges.toEntityId],
    references: [ragEntities.id],
    relationName: "to"
  }),
}));

export const ragMemoriesRelations = relations(ragMemories, ({ one }) => ({
  entity: one(ragEntities, {
    fields: [ragMemories.entityId],
    references: [ragEntities.id],
  }),
  conversation: one(conversations, {
    fields: [ragMemories.conversationId],
    references: [conversations.id],
  }),
  groupChat: one(groupChats, {
    fields: [ragMemories.groupChatId],
    references: [groupChats.id],
  }),
}));

// Zod 스키마
export const insertAgentCanonSchema = createInsertSchema(agentCanon).omit({ 
  agentId: true,  // agentId는 URL 파라미터로 전달되므로 제외
  createdAt: true, 
  updatedAt: true 
});

export const insertAgentHumorSchema = createInsertSchema(agentHumor).omit({ 
  agentId: true,  // agentId는 URL 파라미터로 전달되므로 제외
  createdAt: true, 
  updatedAt: true 
}).extend({
  styles: z.array(z.enum(HUMOR_STYLES)).optional(),
});

export const insertRagEntitySchema = createInsertSchema(ragEntities).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});

export const insertRagEdgeSchema = createInsertSchema(ragEdges).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});

export const insertRagMemorySchema = createInsertSchema(ragMemories).omit({ 
  id: true, 
  createdAt: true 
});

// 타입 정의
export type AgentCanon = typeof agentCanon.$inferSelect;
export type InsertAgentCanon = z.infer<typeof insertAgentCanonSchema>;

export type AgentHumor = typeof agentHumor.$inferSelect;
export type InsertAgentHumor = z.infer<typeof insertAgentHumorSchema>;

export type RagEntity = typeof ragEntities.$inferSelect;
export type InsertRagEntity = z.infer<typeof insertRagEntitySchema>;

export type RagEdge = typeof ragEdges.$inferSelect;
export type InsertRagEdge = z.infer<typeof insertRagEdgeSchema>;

export type RagMemory = typeof ragMemories.$inferSelect;
export type InsertRagMemory = z.infer<typeof insertRagMemorySchema>;

// ========================================
// 🎯 Canon-Style 분리 아키텍처
// ========================================

// 1. Canon Profile 테이블 - "무엇을 말할지" (지식/사실/교리)
export const canonProfiles = pgTable("canon_profiles", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(), // 예: "Bible_Canon", "Physics_Canon"
  description: text("description"), // Canon 설명
  domain: varchar("domain", { length: 50 }), // "biblical", "academic", "business", "custom"
  
  // Canon 규칙 (사실/지식/교리만, 말투는 포함 안 함)
  rules: jsonb("rules").notNull().default(sql`'{}'::jsonb`), // { factRules: [], prohibitedClaims: [], sources: [] }
  
  // 🎯 Canon의 역할 책임 정의 (선생님, 목사님, 상담원 등 역할에 따른 책임)
  responsibility: text("responsibility"), // "학생의 성장과 교육을 책임. 무책임한 제안에 동조하지 않고 방향 제시"
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 2. Tone Profile 테이블 - "어떻게 말할지" (말투/유머/감정표현)
export const toneProfiles = pgTable("tone_profiles", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(), // 예: "Fun_Tutor", "Strict_Teacher"
  description: text("description"), // Tone 설명
  
  // 말투 스타일 설정
  speakingStyle: text("speaking_style"), // 말투 패턴 설명
  intensity: numeric("intensity", { precision: 3, scale: 2 }).default("0.50"), // 말투 강도 (0.0~1.0)
  
  // 유머 설정
  humorEnabled: boolean("humor_enabled").default(false),
  humorStyles: text("humor_styles").array().default(sql`ARRAY[]::text[]`), // ["wit", "reaction", "dry"]
  
  // 감정 표현 설정
  emotionalExpression: varchar("emotional_expression", { length: 50 }).default("balanced"), // "minimal", "balanced", "rich"
  
  // 톤 규칙 (예시 및 금지 표현)
  toneRules: jsonb("tone_rules").default(sql`'{}'::jsonb`), // { examples: [], prohibitedPhrases: [], styleGuidelines: [] }
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// 3. agents 테이블에 canonProfileId, toneProfileId 추가 (migration 필요)
// ALTER TABLE agents ADD COLUMN canon_profile_id INTEGER REFERENCES canon_profiles(id);
// ALTER TABLE agents ADD COLUMN tone_profile_id INTEGER REFERENCES tone_profiles(id);

// 관계 정의
export const canonProfilesRelations = relations(canonProfiles, ({ many }) => ({
  agents: many(agents),
}));

export const toneProfilesRelations = relations(toneProfiles, ({ many }) => ({
  agents: many(agents),
}));

// Zod 스키마
export const insertCanonProfileSchema = createInsertSchema(canonProfiles).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});

export const insertToneProfileSchema = createInsertSchema(toneProfiles).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});

// 타입 정의
export type CanonProfile = typeof canonProfiles.$inferSelect;
export type InsertCanonProfile = z.infer<typeof insertCanonProfileSchema>;

export type ToneProfile = typeof toneProfiles.$inferSelect;
export type InsertToneProfile = z.infer<typeof insertToneProfileSchema>;

// 정보 휘발성 분류 레벨 상수 정의
export const CLASSIFICATION_LEVELS = [
  "LEVEL_0_IMMUTABLE",    // 불변의 진리 (10년) - 역사적 기록, 과학 법칙, 확정된 과거
  "LEVEL_1_LONG_TERM",    // 장기 지식 (6개월) - 잘 변하지 않는 정보, 문화재, 기업 연혁
  "LEVEL_2_MEDIUM_TERM",  // 중기 정보 (1개월) - 월간 통계, 분기 실적, 중장기 정책
  "LEVEL_3_SHORT_TERM",   // 단기 시사 (24시간) - 오늘 뉴스, 주가, 날씨, 최근 정책
  "LEVEL_4_REALTIME"      // 실시간 논란 (6시간) - 진행 중 논란, 속보, 미래 이벤트
] as const;

export type ClassificationLevel = typeof CLASSIFICATION_LEVELS[number];

// Search Cache 테이블 - Google Search Grounding 결과 영구 캐싱 (동적 TTL)
export const searchCache = pgTable("search_cache", {
  query: text("query").primaryKey(), // 검색 쿼리 (캐시 키)
  resultContext: text("result_context").notNull(), // 검색 결과 컨텍스트 (레거시)
  searchResults: jsonb("search_results"), // 검색 결과 배열 (최대 50개)
  perspectives: jsonb("perspectives"), // 관점 인물 리스트 및 각 인물별 유리한 기사 인덱스
  classificationType: text("classification_type"), // 정보 휘발성 분류 (LEVEL_0 ~ LEVEL_4)
  ttlSeconds: integer("ttl_seconds"), // LLM이 결정한 TTL (초 단위)
  eventDate: text("event_date"), // 이벤트 날짜 (YYYY-MM-DD 형식, 이벤트 기반 TTL용)
  expiresAt: timestamp("expires_at", { withTimezone: true }), // 캐시 만료 시간
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(), // 생성 시간
});

// Zod 스키마
export const insertSearchCacheSchema = createInsertSchema(searchCache).omit({
  createdAt: true
});

// 타입 정의
export type SearchCache = typeof searchCache.$inferSelect;
export type InsertSearchCache = z.infer<typeof insertSearchCacheSchema>;

// ========================================
// 🧠 Entity Profile - 인물/조직 정보 자산화
// ========================================

// Volatility Level 상수
export const VOLATILITY_LEVELS = [
  "HIGH",     // 시사/선거/단기 - 1~6시간 TTL
  "MEDIUM",   // 일반 뉴스/동향 - 1~7일 TTL
  "LOW"       // 역사/인물 정보/과학 - 7~30일 TTL
] as const;

export type VolatilityLevel = typeof VOLATILITY_LEVELS[number];

// Entity Profile 테이블 - 인물/조직 정보 축적
export const entityProfiles = pgTable("entity_profiles", {
  agentName: varchar("agent_name", { length: 200 }).primaryKey(), // 인물/조직 이름 (정규화됨)
  bioSummary: text("bio_summary").notNull(), // 인물 기본 정보 요약 (LLM 생성)
  tags: jsonb("tags").default(JSON.stringify([])), // 카테고리 태그: ["정치인", "기업인", "연예인" 등]
  timelineData: jsonb("timeline_data"), // 구조화된 시간축 데이터 (Lazy Migration - nullable)
  // 예: {"debut": 2010, "birth": 1992, "major_events": {"1st_asian_cup": 2011, "3rd_election": 2024}}
  lastUpdated: timestamp("last_updated", { withTimezone: true }).defaultNow(), // 최신성 관리
  volatility: varchar("volatility", { length: 20 }).default("MEDIUM"), // HIGH/MEDIUM/LOW
  source: text("source"), // 정보 출처 (검색 쿼리 또는 URL)
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_entity_last_updated").on(table.lastUpdated),
  index("idx_entity_volatility").on(table.volatility),
]);

// Zod 스키마
export const insertEntityProfileSchema = createInsertSchema(entityProfiles).omit({
  createdAt: true,
  lastUpdated: true
});

// 타입 정의
export type EntityProfile = typeof entityProfiles.$inferSelect;
export type InsertEntityProfile = z.infer<typeof insertEntityProfileSchema>;

// ========================================
// 🎭 CallNAsk Guest Session & Analytics
// ========================================

// Guest Session 테이블 - 익명 사용자 세션 추적
export const guestSessions = pgTable("guest_sessions", {
  id: serial("id").primaryKey(),
  token: varchar("token", { length: 255 }).notNull().unique(),
  embedCode: varchar("embed_code", { length: 255 }).notNull(),
  groupChatId: integer("group_chat_id").notNull().references(() => groupChats.id),
  origin: text("origin"),
  
  // User metadata
  userNumber: serial("user_number"), // 자동 증가 번호
  ipAddress: varchar("ip_address", { length: 100 }),
  userAgent: text("user_agent"),
  deviceType: varchar("device_type", { length: 50 }), // mobile/desktop/tablet
  browser: varchar("browser", { length: 100 }),
  browserVersion: varchar("browser_version", { length: 50 }),
  os: varchar("os", { length: 100 }),
  osVersion: varchar("os_version", { length: 50 }),
  country: varchar("country", { length: 100 }),
  city: varchar("city", { length: 100 }),
  timezone: varchar("timezone", { length: 100 }),
  
  // 추가 기술 메타데이터
  screenWidth: integer("screen_width"), // 화면 너비
  screenHeight: integer("screen_height"), // 화면 높이
  referrer: text("referrer"), // 접속 경로 (이전 페이지 URL)
  networkLatency: integer("network_latency"), // 네트워크 지연 (ms)
  
  // 세션 활동 메트릭 (집계 데이터)
  totalMessages: integer("total_messages").default(0), // 총 메시지 수
  averageMessageLength: integer("average_message_length").default(0), // 평균 메시지 길이
  totalActivityTime: integer("total_activity_time").default(0), // 총 활동 시간 (초)
  lastActivityAt: timestamp("last_activity_at"), // 마지막 활동 시간
  characterSwitchCount: integer("character_switch_count").default(0), // 캐릭터 전환 횟수
  errorCount: integer("error_count").default(0), // 오류 발생 횟수
  turnCount: integer("turn_count").default(0), // 대화 턴 수 (사용자-봇 쌍)
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  selectedAgents: integer("selected_agents").array().default(sql`ARRAY[]::integer[]`),
});

// Guest Analytics 테이블 - 이벤트 트래킹
export const guestAnalytics = pgTable("guest_analytics", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").notNull().references(() => guestSessions.id),
  eventType: varchar("event_type", { length: 50 }).notNull(), // character_created, character_deleted, message_sent, etc.
  eventData: jsonb("event_data"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Zod 스키마
export const insertGuestSessionSchema = createInsertSchema(guestSessions).omit({
  id: true,
  userNumber: true,
  createdAt: true,
});

export const insertGuestAnalyticsSchema = createInsertSchema(guestAnalytics).omit({
  id: true,
  createdAt: true,
});

// 타입 정의
export type GuestSession = typeof guestSessions.$inferSelect;
export type InsertGuestSession = z.infer<typeof insertGuestSessionSchema>;

export type GuestAnalytics = typeof guestAnalytics.$inferSelect;
export type InsertGuestAnalytics = z.infer<typeof insertGuestAnalyticsSchema>;

// ========================================
// 🔓 Device Fanfic Counts (SSOT for unlock)
// ========================================

export const deviceFanficCounts = pgTable("device_fanfic_counts", {
  id: serial("id").primaryKey(),
  deviceId: varchar("device_id", { length: 255 }).notNull().unique(),
  totalFanficCount: integer("total_fanfic_count").default(0).notNull(),
  processedFanficIds: text("processed_fanfic_ids").array().default([]).notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type DeviceFanficCount = typeof deviceFanficCounts.$inferSelect;

// ========================================
// 🔍 CallNAsk Trending & Discovery
// ========================================

// 카테고리 상수 정의
export const CALLNASK_CATEGORIES = [
  "all",        // 전체
  "philosophy", // 철학
  "science",    // 과학
  "art",        // 예술
  "politics",   // 정치
  "economy"     // 경제
] as const;

export type CallnaskCategory = typeof CALLNASK_CATEGORIES[number];

// 카테고리 라벨 매핑
export const CALLNASK_CATEGORY_LABELS: Record<CallnaskCategory, string> = {
  all: "전체",
  philosophy: "철학",
  science: "과학",
  art: "예술",
  politics: "정치",
  economy: "경제"
};

// Trending Topics 테이블 - Hot Topic Views (실시간 이슈 기반 관점별 질문)
export const trendingTopics = pgTable("trending_topics", {
  id: serial("id").primaryKey(),
  type: varchar("type", { length: 20 }).notNull(), // "perspective" or "question" or "hot_topic"
  title: varchar("title", { length: 200 }).notNull(), // 관점 이름 또는 질문
  subtitle: varchar("subtitle", { length: 300 }), // 부제목 또는 설명
  category: varchar("category", { length: 50 }).notNull(), // philosophy, science, art, politics, economy
  iconEmoji: varchar("icon_emoji", { length: 10 }), // 아이콘 이모지
  agentId: integer("agent_id").references(() => agents.id), // 연결된 에이전트 (있는 경우)
  clickCount: integer("click_count").default(0), // 클릭 횟수
  isActive: boolean("is_active").default(true), // 활성 여부
  displayOrder: integer("display_order").default(0), // 표시 순서
  
  // Hot Topic Views 전용 필드
  character: varchar("character", { length: 200 }), // 답변자 이름 (예: "제롬 파월 연준 의장")
  question: text("question"), // 관점별 질문
  expectedAnswer: text("expected_answer"), // AI 모델 참고용 예상 답변
  lastGeneratedAt: timestamp("last_generated_at"), // 마지막 생성 시각
  lastCalledAt: timestamp("last_called_at"), // 마지막 호출(제공) 시각
  
  // Prediction Market Betting fields (MANA currency)
  controversyScore: integer("controversy_score").default(0), // 0-10, 베팅 가능 여부 기준 (≥6)
  bettingType: varchar("betting_type", { length: 20 }).default("NONE"), // TRUTH|MARKET|VERSUS|TIMELINE|OVER_UNDER|OUTCOME|NONE
  voteOptions: text("vote_options").array().default([]), // 베팅 옵션 배열 (2-6개)
  resolutionCriteria: text("resolution_criteria").default(""), // 결과 검증 기준
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Message References 테이블 - 답변 참고 자료
export const messageReferences = pgTable("message_references", {
  id: serial("id").primaryKey(),
  messageId: integer("message_id").notNull().references(() => groupChatMessages.id),
  title: varchar("title", { length: 300 }).notNull(), // 참고 자료 제목
  url: text("url"), // 링크 URL (선택사항)
  description: text("description"), // 간단한 설명
  displayOrder: integer("display_order").default(0), // 표시 순서
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Follow-up Questions 테이블 - 후속 질문 제안
export const followUpQuestions = pgTable("follow_up_questions", {
  id: serial("id").primaryKey(),
  messageId: integer("message_id").notNull().references(() => groupChatMessages.id),
  question: varchar("question", { length: 300 }).notNull(), // 후속 질문 텍스트
  displayOrder: integer("display_order").default(0), // 표시 순서
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// VERDICT 제목 유형 정의
export const VERDICT_TITLE_TYPES = ["conflict", "insight"] as const;
export type VerdictTitleType = typeof VERDICT_TITLE_TYPES[number];

// Betting types for Prediction Market
export const BETTING_TYPES = ["TRUTH", "MARKET", "VERSUS", "TIMELINE", "OVER_UNDER", "OUTCOME", "NONE"] as const;
export type BettingType = typeof BETTING_TYPES[number];

// VERDICT Conflicts 테이블 - AI가 분석한 논쟁 주제
export const verdictConflicts = pgTable("verdict_conflicts", {
  id: serial("id").primaryKey(),
  originalTitle: text("original_title"), // 원본 뉴스 제목
  titleType: varchar("title_type", { length: 20 }).default("conflict").notNull(), // conflict | insight
  conflictTitle: text("conflict_title").notNull(), // conflict: "Subject: A vs B?" | insight: "질문형 제목"
  sideA: text("side_a"), // Side A 라벨 (conflict만)
  sideB: text("side_b"), // Side B 라벨 (conflict만)
  briefingA: text("briefing_a"), // Persuasive argument for Side A
  briefingB: text("briefing_b"), // Persuasive argument for Side B
  insightContext: text("insight_context"), // insight: 배경/맥락 설명
  summary: text("summary"), // 2문장 요약
  sourceUrl: text("source_url").unique(), // 원본 뉴스 URL (중복 방지)
  category: varchar("category", { length: 50 }), // tech, business, society 등
  // Betting Market fields
  controversyScore: integer("controversy_score").default(0), // 0-10
  bettingType: varchar("betting_type", { length: 20 }).default("NONE"), // TRUTH|MARKET|VERSUS|TIMELINE|OVER_UNDER|OUTCOME|NONE
  voteOptions: text("vote_options").array().default([]), // Array of betting options (nullable)
  resolutionCriteria: text("resolution_criteria").default(""), // How to verify outcome
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertVerdictConflictSchema = createInsertSchema(verdictConflicts).omit({
  id: true,
  createdAt: true,
});

export type VerdictConflict = typeof verdictConflicts.$inferSelect;
export type InsertVerdictConflict = z.infer<typeof insertVerdictConflictSchema>;

// Zod 스키마
export const insertTrendingTopicSchema = createInsertSchema(trendingTopics).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertMessageReferenceSchema = createInsertSchema(messageReferences).omit({
  id: true,
  createdAt: true,
});

export const insertFollowUpQuestionSchema = createInsertSchema(followUpQuestions).omit({
  id: true,
  createdAt: true,
});

// 타입 정의
export type TrendingTopic = typeof trendingTopics.$inferSelect;
export type InsertTrendingTopic = z.infer<typeof insertTrendingTopicSchema>;

export type MessageReference = typeof messageReferences.$inferSelect;
export type InsertMessageReference = z.infer<typeof insertMessageReferenceSchema>;

export type FollowUpQuestion = typeof followUpQuestions.$inferSelect;
export type InsertFollowUpQuestion = z.infer<typeof insertFollowUpQuestionSchema>;

// ============================================
// 영구 Knowledge Pool - 검색 결과 캐싱
// ============================================

// 검색 쿼리 캐시 테이블
export const searchQueries = pgTable("search_queries", {
  id: serial("id").primaryKey(),
  rawQuery: text("raw_query").notNull(), // 원본 검색어
  normalizedQuery: text("normalized_query").notNull(), // 정규화된 검색어 (소문자, 공백 정리)
  queryHash: varchar("query_hash", { length: 64 }).notNull().unique(), // SHA256 해시 (빠른 조회용)
  category: varchar("category", { length: 50 }), // 검색 카테고리 (news, general 등)
  hitCount: integer("hit_count").default(1).notNull(), // 캐시 히트 횟수
  lastHitAt: timestamp("last_hit_at").defaultNow().notNull(), // 마지막 사용 시간
  expiresAt: timestamp("expires_at").notNull(), // TTL 만료 시간
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  queryHashIdx: uniqueIndex("search_queries_hash_idx").on(table.queryHash),
  normalizedQueryIdx: index("search_queries_normalized_idx").on(table.normalizedQuery),
  expiresAtIdx: index("search_queries_expires_idx").on(table.expiresAt),
}));

// 검색 결과 캐시 테이블
export const searchResults = pgTable("search_results", {
  id: serial("id").primaryKey(),
  queryId: integer("query_id").notNull().references(() => searchQueries.id, { onDelete: "cascade" }),
  resultRank: integer("result_rank").notNull(), // 결과 순위 (1, 2, 3...)
  url: text("url").notNull(), // 결과 URL
  title: text("title").notNull(), // 결과 제목
  snippet: text("snippet"), // 결과 스니펫/요약
  source: varchar("source", { length: 100 }), // 출처 (예: google, naver)
  publishedAt: timestamp("published_at"), // 원본 콘텐츠 발행일
  rawPayload: jsonb("raw_payload"), // 전체 원본 응답 (JSON)
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  queryIdIdx: index("search_results_query_idx").on(table.queryId),
  urlIdx: index("search_results_url_idx").on(table.url),
}));

// Relations
export const searchQueriesRelations = relations(searchQueries, ({ many }) => ({
  results: many(searchResults),
}));

export const searchResultsRelations = relations(searchResults, ({ one }) => ({
  query: one(searchQueries, {
    fields: [searchResults.queryId],
    references: [searchQueries.id],
  }),
}));

// Zod 스키마
export const insertSearchQuerySchema = createInsertSchema(searchQueries).omit({
  id: true,
  hitCount: true,
  lastHitAt: true,
  createdAt: true,
});

export const insertSearchResultSchema = createInsertSchema(searchResults).omit({
  id: true,
  createdAt: true,
});

// 타입 정의
export type SearchQuery = typeof searchQueries.$inferSelect;
export type InsertSearchQuery = z.infer<typeof insertSearchQuerySchema>;

export type SearchResult = typeof searchResults.$inferSelect;
export type InsertSearchResult = z.infer<typeof insertSearchResultSchema>;

// ============================================================
// Step 84: 토론 결과 캐싱 테이블
// ============================================================
export const debateCache = pgTable("debate_cache", {
  id: serial("id").primaryKey(),
  urlHash: varchar("url_hash", { length: 64 }).notNull(), // SHA256 해시 (URL 기반)
  questionHash: varchar("question_hash", { length: 64 }).notNull(), // SHA256 해시 (질문 기반)
  originalUrl: text("original_url"), // 원본 URL (디버깅용)
  originalQuestion: text("original_question").notNull(), // 원본 질문
  debateResult: jsonb("debate_result").notNull(), // 토론 결과 (메시지 배열 JSON)
  turnCount: integer("turn_count").notNull(), // 토론 턴 수
  speakerNames: text("speaker_names").array(), // 참여 발언자 이름 목록
  suggestedQuestions: text("suggested_questions").array(), // 🎯 Step 160: AI 생성 추천 질문 6개
  deepDiveQuestions: jsonb("deep_dive_questions"), // 🎯 Step 160: Deep Dive NODE 질문 4개 (JSON)
  hitCount: integer("hit_count").default(1).notNull(), // 캐시 히트 횟수
  lastHitAt: timestamp("last_hit_at").defaultNow().notNull(), // 마지막 사용 시간
  expiresAt: timestamp("expires_at").notNull(), // 캐시 만료 시간 (24시간 기본)
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  urlHashIdx: index("debate_cache_url_hash_idx").on(table.urlHash),
  questionHashIdx: index("debate_cache_question_hash_idx").on(table.questionHash),
  expiresAtIdx: index("debate_cache_expires_idx").on(table.expiresAt),
}));

// Zod 스키마
export const insertDebateCacheSchema = createInsertSchema(debateCache).omit({
  id: true,
  hitCount: true,
  lastHitAt: true,
  createdAt: true,
});

// 타입 정의
export type DebateCache = typeof debateCache.$inferSelect;
export type InsertDebateCache = z.infer<typeof insertDebateCacheSchema>;

// ============================================================
// Step 89: 다국어 번역 테이블 (DB 기반 로컬라이즈)
// ============================================================
export const translations = pgTable("translations", {
  id: serial("id").primaryKey(),
  key: varchar("key", { length: 100 }).notNull(), // 번역 키 (예: 'home', 'share')
  languageCode: varchar("language_code", { length: 10 }).notNull(), // 언어 코드 (예: 'ko', 'en', 'ja')
  value: text("value").notNull(), // 번역된 텍스트
  category: varchar("category", { length: 50 }).default('general'), // 카테고리 (예: 'ui', 'error', 'debate')
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  keyLangIdx: uniqueIndex("translations_key_lang_idx").on(table.key, table.languageCode),
  langIdx: index("translations_lang_idx").on(table.languageCode),
  categoryIdx: index("translations_category_idx").on(table.category),
}));

// Zod 스키마
export const insertTranslationSchema = createInsertSchema(translations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// 타입 정의
export type Translation = typeof translations.$inferSelect;
export type InsertTranslation = z.infer<typeof insertTranslationSchema>;

// ============================================================
// Step 107: SUMMON 분석 대시보드용 테이블
// ============================================================

// SUMMON 이벤트 유형 상수
export const SUMMON_EVENT_TYPES = [
  'page_view',           // 페이지 방문
  'card_click',          // 뉴스 카드 클릭
  'query_search',        // 직접 검색
  'followup_search',     // 추가 질문 검색
  'perspective_click',   // 관점 추천 칩 클릭
  'share_click',         // 공유 버튼 클릭
  'session_start',       // 세션 시작
  'session_end',         // 세션 종료
] as const;

export type SummonEventType = typeof SUMMON_EVENT_TYPES[number];

// SUMMON 분석 테이블 - 상세 이벤트 트래킹
export const summonAnalytics = pgTable("summon_analytics", {
  id: serial("id").primaryKey(),
  
  // 사용자 식별 (익명)
  visitorId: varchar("visitor_id", { length: 64 }).notNull(), // 브라우저 핑거프린트
  sessionId: varchar("session_id", { length: 64 }).notNull(), // 세션 ID
  
  // 이벤트 정보
  eventType: varchar("event_type", { length: 50 }).notNull(), // page_view, card_click, query_search, etc.
  eventData: jsonb("event_data"), // 추가 데이터 (topic, newsUrl, etc.)
  
  // 주제/토픽
  topic: text("topic"), // 검색 주제 또는 뉴스 제목
  
  // 지역 정보
  country: varchar("country", { length: 100 }),
  countryCode: varchar("country_code", { length: 10 }),
  city: varchar("city", { length: 100 }),
  
  // 디바이스 정보
  deviceType: varchar("device_type", { length: 50 }), // mobile/desktop/tablet
  browser: varchar("browser", { length: 100 }),
  os: varchar("os", { length: 100 }),
  
  // 참조 경로
  referrer: text("referrer"),
  pageUrl: text("page_url"),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  visitorIdx: index("summon_analytics_visitor_idx").on(table.visitorId),
  sessionIdx: index("summon_analytics_session_idx").on(table.sessionId),
  eventTypeIdx: index("summon_analytics_event_type_idx").on(table.eventType),
  createdAtIdx: index("summon_analytics_created_at_idx").on(table.createdAt),
  countryIdx: index("summon_analytics_country_idx").on(table.country),
}));

// SUMMON 세션 집계 테이블 - 세션별 요약 데이터
export const summonSessions = pgTable("summon_sessions", {
  id: serial("id").primaryKey(),
  
  // 사용자 식별
  visitorId: varchar("visitor_id", { length: 64 }).notNull(),
  sessionId: varchar("session_id", { length: 64 }).notNull().unique(),
  
  // 세션 시간
  startedAt: timestamp("started_at").defaultNow().notNull(),
  endedAt: timestamp("ended_at"),
  durationSeconds: integer("duration_seconds").default(0),
  
  // 인터랙션 카운트
  cardClicks: integer("card_clicks").default(0),
  querySearches: integer("query_searches").default(0),
  followupSearches: integer("followup_searches").default(0),
  perspectiveClicks: integer("perspective_clicks").default(0),
  totalInteractions: integer("total_interactions").default(0),
  
  // 지역 정보
  country: varchar("country", { length: 100 }),
  countryCode: varchar("country_code", { length: 10 }),
  city: varchar("city", { length: 100 }),
  
  // 방문 정보
  isReturning: boolean("is_returning").default(false), // 재방문 여부
  visitNumber: integer("visit_number").default(1), // 방문 횟수 (이 사용자의 n번째 방문)
  
  // 디바이스 정보
  deviceType: varchar("device_type", { length: 50 }),
  browser: varchar("browser", { length: 100 }),
  os: varchar("os", { length: 100 }),
  
  // 참조 경로
  referrer: text("referrer"),
  entryPage: text("entry_page"), // 첫 접속 페이지
}, (table) => ({
  visitorIdx: index("summon_sessions_visitor_idx").on(table.visitorId),
  startedAtIdx: index("summon_sessions_started_at_idx").on(table.startedAt),
  countryIdx: index("summon_sessions_country_idx").on(table.country),
  isReturningIdx: index("summon_sessions_is_returning_idx").on(table.isReturning),
}));

// Zod 스키마
export const insertSummonAnalyticsSchema = createInsertSchema(summonAnalytics).omit({
  id: true,
  createdAt: true,
});

export const insertSummonSessionSchema = createInsertSchema(summonSessions).omit({
  id: true,
});

// 타입 정의
export type SummonAnalytics = typeof summonAnalytics.$inferSelect;
export type InsertSummonAnalytics = z.infer<typeof insertSummonAnalyticsSchema>;
export type SummonSession = typeof summonSessions.$inferSelect;
export type InsertSummonSession = z.infer<typeof insertSummonSessionSchema>;

// ============================================================
// 🎰 GAMIFIED PREDICTION MARKET - Ghost Wallet System
// ============================================================
// No-login betting economy with virtual MANA currency

// Ghost Users - 로그인 없이 UUID로 식별되는 사용자
export const ghostUsers = pgTable("ghost_users", {
  id: varchar("id", { length: 64 }).primaryKey(), // localStorage UUID
  points: integer("points").default(1000).notNull(), // MANA currency
  tier: varchar("tier", { length: 20 }).default("Newbie").notNull(), // 🌱 Newbie, 🥉 Analyst, 🥇 Oracle, 💎 SUMMONER
  totalBets: integer("total_bets").default(0).notNull(), // 총 베팅 횟수
  totalWins: integer("total_wins").default(0).notNull(), // 총 승리 횟수
  totalLosses: integer("total_losses").default(0).notNull(), // 총 패배 횟수
  highestPoints: integer("highest_points").default(1000).notNull(), // 최고 포인트 기록
  lastLoginDate: varchar("last_login_date", { length: 10 }), // YYYY-MM-DD for daily bonus
  lastRefillTime: timestamp("last_refill_time"), // 파산 구제 쿨다운 (6시간)
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tierIdx: index("ghost_users_tier_idx").on(table.tier),
  pointsIdx: index("ghost_users_points_idx").on(table.points),
}));

// Bets - 뉴스 예측 베팅 기록
export const bets = pgTable("bets", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id", { length: 64 }).references(() => ghostUsers.id).notNull(),
  newsId: varchar("news_id", { length: 200 }).notNull(), // 뉴스 고유 ID
  newsTitle: text("news_title"), // 베팅 당시 뉴스 제목 (히스토리용)
  choice: varchar("choice", { length: 10 }).notNull(), // 'A' or 'B'
  amount: integer("amount").notNull(), // 베팅 금액 (MANA)
  odds: numeric("odds", { precision: 5, scale: 2 }).notNull(), // 베팅 당시 배당률 (e.g., 1.85)
  potentialWin: integer("potential_win").notNull(), // 예상 획득 포인트
  status: varchar("status", { length: 20 }).default("PENDING").notNull(), // PENDING, WON, LOST, CANCELLED
  settledAt: timestamp("settled_at"), // 정산 시간
  payout: integer("payout"), // 실제 지급된 포인트 (승리 시)
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index("bets_user_id_idx").on(table.userId),
  newsIdIdx: index("bets_news_id_idx").on(table.newsId),
  statusIdx: index("bets_status_idx").on(table.status),
  createdAtIdx: index("bets_created_at_idx").on(table.createdAt),
}));

// News Odds - 뉴스별 실시간 배당률 저장
export const newsOdds = pgTable("news_odds", {
  id: serial("id").primaryKey(),
  newsId: varchar("news_id", { length: 200 }).notNull().unique(),
  totalVotesA: integer("total_votes_a").default(0).notNull(), // Side A 총 베팅 MANA
  totalVotesB: integer("total_votes_b").default(0).notNull(), // Side B 총 베팅 MANA
  housePoolA: integer("house_pool_a").default(0).notNull(), // 마켓 메이커 시드 (A)
  housePoolB: integer("house_pool_b").default(0).notNull(), // 마켓 메이커 시드 (B)
  oddsA: numeric("odds_a", { precision: 5, scale: 2 }).default("1.90").notNull(), // Side A 배당률
  oddsB: numeric("odds_b", { precision: 5, scale: 2 }).default("1.90").notNull(), // Side B 배당률
  betCount: integer("bet_count").default(0).notNull(), // 총 베팅 수
  winner: varchar("winner", { length: 10 }), // 결과 발표 후: 'A', 'B', or 'DRAW'
  settledAt: timestamp("settled_at"), // 정산 완료 시간
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  newsIdIdx: uniqueIndex("news_odds_news_id_idx").on(table.newsId),
}));

// News Resolutions - 자동 정산을 위한 뉴스 판정 정보
export const newsResolutions = pgTable("news_resolutions", {
  newsId: varchar("news_id", { length: 200 }).primaryKey(),
  newsTitle: text("news_title"), // 뉴스 제목 (참조용)
  bettingType: varchar("betting_type", { length: 20 }).notNull(), // TRUTH, MARKET, VERSUS, TIMELINE, OVER_UNDER, OUTCOME, NONE
  voteOptionA: varchar("vote_option_a", { length: 30 }).notNull(), // Side A 레이블
  voteOptionB: varchar("vote_option_b", { length: 30 }).notNull(), // Side B 레이블
  resolutionQuery: text("resolution_query"), // Google Search 검증 쿼리
  resolutionDate: timestamp("resolution_date").notNull(), // 정산 예정 날짜
  winningChoice: varchar("winning_choice", { length: 10 }), // 'A', 'B', 'DRAW', 'VOID' (정산 후)
  resolvedAt: timestamp("resolved_at"), // 실제 정산 완료 시간
  resolvedBy: varchar("resolved_by", { length: 20 }), // 'AI', 'MANUAL'
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  resolutionDateIdx: index("news_resolutions_date_idx").on(table.resolutionDate),
  bettingTypeIdx: index("news_resolutions_type_idx").on(table.bettingType),
  winningChoiceIdx: index("news_resolutions_winner_idx").on(table.winningChoice),
}));

// Zod 스키마
export const insertGhostUserSchema = createInsertSchema(ghostUsers).omit({
  createdAt: true,
  updatedAt: true,
});

export const insertBetSchema = createInsertSchema(bets).omit({
  id: true,
  createdAt: true,
});

export const insertNewsOddsSchema = createInsertSchema(newsOdds).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertNewsResolutionSchema = createInsertSchema(newsResolutions).omit({
  createdAt: true,
});

// 타입 정의
export type GhostUser = typeof ghostUsers.$inferSelect;
export type InsertGhostUser = z.infer<typeof insertGhostUserSchema>;
export type Bet = typeof bets.$inferSelect;
export type InsertBet = z.infer<typeof insertBetSchema>;
export type NewsOdds = typeof newsOdds.$inferSelect;
export type InsertNewsOdds = z.infer<typeof insertNewsOddsSchema>;
export type NewsResolution = typeof newsResolutions.$inferSelect;
export type InsertNewsResolution = z.infer<typeof insertNewsResolutionSchema>;

// ============================================
// Palantir Weekly Insight - Prediction Market
// ============================================

// Prediction Round Status
export const PREDICTION_ROUND_STATUS = [
  "OPEN",      // 투표 진행중
  "LOCKED",    // 마감됨 (결과 대기)
  "SETTLED"    // 정산 완료
] as const;

export type PredictionRoundStatus = typeof PREDICTION_ROUND_STATUS[number];

// Chat History Entry Structure
export type ChatHistoryEntry = {
  time: string;           // "10:30 AM"
  badge: string;          // "⚡ Volatility Alert" or "📈 +2.1%"
  badgeType: "bullish" | "bearish" | "neutral"; // 색상 구분용
  speakers: Array<{
    name: string;         // "Alex Karp" or "Wall St. Analyst"
    role: "BULL" | "BEAR";
    message: string;
    avatar?: string;
  }>;
};

// Prediction Rounds - 주간 예측 라운드
export const predictionRounds = pgTable("prediction_rounds", {
  id: serial("id").primaryKey(),
  ticker: varchar("ticker", { length: 10 }).notNull().default("PLTR"), // 종목 코드
  status: varchar("status", { length: 20 }).notNull().default("OPEN"), // OPEN, LOCKED, SETTLED
  
  // 목표 조건
  targetPriceCondition: text("target_price_condition").notNull(), // "Close > $85" 형태
  targetDate: timestamp("target_date").notNull(), // 정산 기준 날짜
  
  // 투표 집계
  bullVotes: integer("bull_votes").default(0).notNull(), // 강세 투표 수
  bearVotes: integer("bear_votes").default(0).notNull(), // 약세 투표 수
  
  // 가격 정보
  startPrice: numeric("start_price", { precision: 10, scale: 2 }), // 시작 가격
  currentPrice: numeric("current_price", { precision: 10, scale: 2 }), // 현재 가격
  endPrice: numeric("end_price", { precision: 10, scale: 2 }), // 종료 가격 (정산 시)
  priceChangePercent: numeric("price_change_percent", { precision: 5, scale: 2 }), // 변동률
  
  // AI 대화 히스토리
  chatHistory: jsonb("chat_history").default(JSON.stringify([])), // ChatHistoryEntry[]
  
  // 결과 정보
  winnerSide: varchar("winner_side", { length: 10 }), // "BULL" or "BEAR"
  settledAt: timestamp("settled_at"),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tickerIdx: index("prediction_rounds_ticker_idx").on(table.ticker),
  statusIdx: index("prediction_rounds_status_idx").on(table.status),
  targetDateIdx: index("prediction_rounds_target_date_idx").on(table.targetDate),
}));

// Knowledge Items - AI 대화용 지식 DB (Snowball Effect)
export const knowledgeItems = pgTable("knowledge_items", {
  id: serial("id").primaryKey(),
  ticker: varchar("ticker", { length: 10 }).notNull().default("PLTR"), // 종목 코드
  topic: varchar("topic", { length: 100 }), // 주제 분류
  factContent: text("fact_content").notNull(), // 핵심 사실/지식
  source: varchar("source", { length: 50 }).notNull(), // "User Query", "Auto Search", "Market Data"
  sourceUrl: text("source_url"), // 출처 URL
  relevanceScore: numeric("relevance_score", { precision: 3, scale: 2 }).default("0.50"), // 관련성 점수
  usageCount: integer("usage_count").default(0).notNull(), // 사용 횟수
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tickerIdx: index("knowledge_items_ticker_idx").on(table.ticker),
  topicIdx: index("knowledge_items_topic_idx").on(table.topic),
}));

// Prediction Votes - 사용자 투표 기록
export const predictionVotes = pgTable("prediction_votes", {
  id: serial("id").primaryKey(),
  roundId: integer("round_id").references(() => predictionRounds.id).notNull(),
  ghostUserId: varchar("ghost_user_id", { length: 64 }).references(() => ghostUsers.id),
  userId: varchar("user_id").references(() => users.id), // 로그인 사용자
  choice: varchar("choice", { length: 10 }).notNull(), // "BULL" or "BEAR"
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  roundIdIdx: index("prediction_votes_round_id_idx").on(table.roundId),
  ghostUserIdx: index("prediction_votes_ghost_user_idx").on(table.ghostUserId),
  userIdx: index("prediction_votes_user_idx").on(table.userId),
}));

// Price History - AI 예측 및 실제 가격 히스토리 (차트용)
export const priceHistory = pgTable("price_history", {
  id: serial("id").primaryKey(),
  ticker: varchar("ticker", { length: 10 }).notNull().default("PLTR"),
  roundId: integer("round_id").references(() => predictionRounds.id),
  currentPrice: numeric("current_price", { precision: 10, scale: 2 }).notNull(),
  aiTargetPrice: numeric("ai_target_price", { precision: 10, scale: 2 }),
  priceChangePercent: numeric("price_change_percent", { precision: 5, scale: 2 }),
  recordedAt: timestamp("recorded_at").defaultNow().notNull(),
}, (table) => ({
  tickerIdx: index("price_history_ticker_idx").on(table.ticker),
  roundIdIdx: index("price_history_round_id_idx").on(table.roundId),
  recordedAtIdx: index("price_history_recorded_at_idx").on(table.recordedAt),
}));

// Zod 스키마
export const insertPredictionRoundSchema = createInsertSchema(predictionRounds).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertKnowledgeItemSchema = createInsertSchema(knowledgeItems).omit({
  id: true,
  createdAt: true,
});

export const insertPredictionVoteSchema = createInsertSchema(predictionVotes).omit({
  id: true,
  createdAt: true,
});

export const insertPriceHistorySchema = createInsertSchema(priceHistory).omit({
  id: true,
  recordedAt: true,
});

// 타입 정의
export type PredictionRound = typeof predictionRounds.$inferSelect;
export type InsertPredictionRound = z.infer<typeof insertPredictionRoundSchema>;
export type KnowledgeItem = typeof knowledgeItems.$inferSelect;
export type InsertKnowledgeItem = z.infer<typeof insertKnowledgeItemSchema>;
export type PredictionVote = typeof predictionVotes.$inferSelect;
export type InsertPredictionVote = z.infer<typeof insertPredictionVoteSchema>;
export type PriceHistory = typeof priceHistory.$inferSelect;
export type InsertPriceHistory = z.infer<typeof insertPriceHistorySchema>;

// ============================================
// Translation Cache - 번역 캐시 테이블
// ============================================

export const translationCache = pgTable("translation_cache", {
  id: serial("id").primaryKey(),
  sourceTextHash: varchar("source_text_hash", { length: 64 }).notNull(), // SHA256 해시
  targetLanguage: varchar("target_language", { length: 10 }).notNull(), // ko, en, ja 등
  translatedText: text("translated_text").notNull(), // 번역된 텍스트
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  hashLangIdx: uniqueIndex("translation_cache_hash_lang_idx").on(table.sourceTextHash, table.targetLanguage),
}));

export const insertTranslationCacheSchema = createInsertSchema(translationCache).omit({
  id: true,
  createdAt: true,
});

export type TranslationCache = typeof translationCache.$inferSelect;
export type InsertTranslationCache = z.infer<typeof insertTranslationCacheSchema>;

// ============================================
// Shadow Provoker v2 - provoker_items 테이블
// 뉴스 카드와 분리된 "커뮤니티 썰" 전용 파이프라인
// TTL: 72시간 후 자동 만료
// ============================================

export const SOURCE_TIERS = ['unverified_buzz', 'community_rumor', 'trending_topic'] as const;
export type SourceTier = typeof SOURCE_TIERS[number];

export const RISK_LEVELS = ['low', 'medium'] as const;
export type RiskLevel = typeof RISK_LEVELS[number];

export const SOURCE_KINDS = ['google_trends', 'rss_site_filter', 'reddit_api', 'manual', 'unknown'] as const;
export type SourceKind = typeof SOURCE_KINDS[number];

export const provokerItems = pgTable("provoker_items", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  text: varchar("text", { length: 220 }).notNull(), // 2~3문장 narrative 질문 (50~120자 권장)
  sourceTier: text("source_tier").notNull().default('unverified_buzz'), // 소스 티어
  riskLevel: text("risk_level").notNull().default('low'), // low | medium | high
  category: text("category").notNull(), // TECH | MONEY | KPOP | POPCORN | ARENA
  lang: text("lang").notNull().default('ko'), // ko | en | ja | zh
  region: text("region").notNull().default('KR'), // KR | US | JP | CN
  sourceKind: text("source_kind").notNull().default('unknown'), // google_trends | rss_grounded | shadow_buzz | reddit_api | manual
  sourceRef: text("source_ref").notNull(), // 키워드/URL/스레드ID (필수 - 근거 없는 데이터 차단)
  fingerprint: text("fingerprint").notNull(), // normalize+char2gram 기반 해시값 (중복제거용)
  badge: text("badge").default('NEW'), // UNVERIFIED | NEW | HOT (Shadow 표시용)
  disclaimerShort: text("disclaimer_short"), // '※ 확인 안 된 썰일 수 있음' 등
  suggestedQuestions: jsonb("suggested_questions").default([]), // 손 아이콘용 연관 질문 5개 리스트
  sourceTitle: text("source_title"), // 🌐 Phase 6: 원본 소스 제목 (투명성)
  sourcePublishedAt: timestamp("source_published_at"), // 🌐 Phase 6: 원본 발행일 (최신성 검증)
  createdAt: timestamp("created_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(), // created_at + 48h (회전율 증가)
}, (table) => ({
  langRegionCreatedIdx: index("provoker_items_lang_region_created_idx").on(table.lang, table.region, table.createdAt),
  expiresAtIdx: index("provoker_items_expires_at_idx").on(table.expiresAt),
  categoryCreatedIdx: index("provoker_items_category_created_idx").on(table.category, table.createdAt),
  fingerprintIdx: index("provoker_items_fingerprint_idx").on(table.fingerprint),
  sourceKindIdx: index("provoker_items_source_kind_idx").on(table.sourceKind),
}));

export const insertProvokerItemSchema = createInsertSchema(provokerItems).omit({
  id: true,
  createdAt: true,
});

export type ProvokerItem = typeof provokerItems.$inferSelect;
export type InsertProvokerItem = z.infer<typeof insertProvokerItemSchema>;

// ============================================
// Dynamic Pixel Avatar System
// 2D 픽셀 아트 파츠 생성 및 캐릭터 조립 시스템
// ============================================

// Part Types for avatar assets
export const AVATAR_PART_TYPES = ['body', 'hair', 'eyes', 'mouth', 'accessory'] as const;
export type AvatarPartType = typeof AVATAR_PART_TYPES[number];

// Asset Status workflow: DRAFT -> ACTIVE (approved) or deleted (rejected)
export const AVATAR_ASSET_STATUS = ['DRAFT', 'ACTIVE'] as const;
export type AvatarAssetStatus = typeof AVATAR_ASSET_STATUS[number];

// Available image providers
export const IMAGE_PROVIDERS = ['mock', 'dalle3', 'gptimage'] as const;
export type ImageProviderType = typeof IMAGE_PROVIDERS[number];

// Supported emotions for character expression mapping
export const PIXEL_AVATAR_EMOTIONS = ['neutral', 'angry', 'panic', 'greed', 'crying', 'mockery'] as const;
export type PixelAvatarEmotion = typeof PIXEL_AVATAR_EMOTIONS[number];

// Emotion Map structure for character profiles
export type EmotionMapEntry = {
  eyes: string;  // asset UUID
  mouth: string; // asset UUID
};

export type EmotionMap = Partial<Record<PixelAvatarEmotion, EmotionMapEntry>>;

// Avatar Assets - 파츠 라이브러리
export const avatarAssets = pgTable("avatar_assets", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  partType: text("part_type").notNull(), // body | hair | eyes | mouth | accessory
  status: text("status").notNull().default('DRAFT'), // DRAFT | ACTIVE
  filePath: text("file_path").notNull(), // public/pixel-assets/{partType}/...png
  rawFilePath: text("raw_file_path"), // 원본 저장 경로 (1024x1024)
  prompt: text("prompt").notNull(), // 사용된 전체 프롬프트 (injected + admin)
  adminPrompt: text("admin_prompt"), // 관리자가 입력한 원본 프롬프트
  provider: text("provider").notNull().default('mock'), // mock | dalle3 | gptimage | upload
  stylePreset: text("style_preset").notNull().default('cryptopunk_pixel'),
  paletteVersion: text("palette_version").notNull().default('cp_v1'),
  anchorX: integer("anchor_x").notNull().default(0), // 정렬 기준점 X
  anchorY: integer("anchor_y").notNull().default(0), // 정렬 기준점 Y
  emotionHint: text("emotion_hint"), // eyes/mouth용 감정 힌트 (angry, sad, etc.)
  tags: text("tags").array(), // 검색/필터용 태그
  fingerprint: text("fingerprint"), // SHA256 hash for duplicate detection
  createdAt: timestamp("created_at").defaultNow().notNull(),
  approvedAt: timestamp("approved_at"), // 승인 시간 (nullable)
}, (table) => ({
  partTypeStatusIdx: index("avatar_assets_part_type_status_idx").on(table.partType, table.status),
  statusIdx: index("avatar_assets_status_idx").on(table.status),
  emotionHintIdx: index("avatar_assets_emotion_hint_idx").on(table.emotionHint),
  fingerprintIdx: index("avatar_assets_fingerprint_idx").on(table.fingerprint),
}));

export const insertAvatarAssetSchema = createInsertSchema(avatarAssets).omit({
  id: true,
  createdAt: true,
  approvedAt: true,
});

export type AvatarAsset = typeof avatarAssets.$inferSelect;
export type InsertAvatarAsset = z.infer<typeof insertAvatarAssetSchema>;

// Character Profiles - 조립된 캐릭터 프로필
export const characterProfiles = pgTable("character_profiles", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  baseBodyAssetId: varchar("base_body_asset_id", { length: 36 }).references(() => avatarAssets.id),
  baseHairAssetId: varchar("base_hair_asset_id", { length: 36 }).references(() => avatarAssets.id),
  baseAccessoryAssetId: varchar("base_accessory_asset_id", { length: 36 }).references(() => avatarAssets.id),
  emotionMap: jsonb("emotion_map").default(JSON.stringify({})), // EmotionMap type
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  nameIdx: index("character_profiles_name_idx").on(table.name),
}));

export const insertCharacterProfileSchema = createInsertSchema(characterProfiles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type CharacterProfile = typeof characterProfiles.$inferSelect;
export type InsertCharacterProfile = z.infer<typeof insertCharacterProfileSchema>;

// ============================================================
// 📊 SUMMON Analytics v2 - Event-Based Tracking System
// ============================================================
// 정확한 세션/체류시간 측정, 봇 분리, 손아이콘 퍼널 추적

// Traffic Quality 분류
export const TRAFFIC_QUALITY = [
  "engaged_human",    // duration >= 5s OR interactions >= 1
  "human",            // 봇 아님, engagement 미달
  "bot_suspicious",   // UA 봇 or too_fast 등 증거 기반
  "internal_dev",     // 🎯 V408: Replit 개발환경 내부 트래픽
  "all_traffic"       // 집계용 전체
] as const;
export type TrafficQuality = typeof TRAFFIC_QUALITY[number];

// Geo Mode (대시보드 필터용)
export const GEO_MODES = ["ip", "selected", "both"] as const;
export type GeoMode = typeof GEO_MODES[number];

// analytics_events - Append-only 원시 이벤트 로그
export const analyticsEvents = pgTable("analytics_events", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  ts: timestamp("ts").defaultNow().notNull(), // 이벤트 발생 시간
  eventName: text("event_name").notNull(), // visit_start, page_view, session_ping, hand_shown, hand_click_*, etc.
  
  // 사용자 식별
  visitorId: text("visitor_id").notNull(), // localStorage 기반 영구 ID
  sessionHintId: text("session_hint_id"), // 클라이언트 세션 힌트 (참고용)
  userId: text("user_id"), // 로그인 유저 (있으면)
  
  // 페이지 정보
  path: text("path"), // SPA 라우트 포함
  referrer: text("referrer"),
  
  // UTM 파라미터
  utmSource: text("utm_source"),
  utmMedium: text("utm_medium"),
  utmCampaign: text("utm_campaign"),
  utmContent: text("utm_content"),
  utmTerm: text("utm_term"),
  
  // Geo 정보 (이중 저장: IP 기반 + 사용자 선택)
  selectedCountry: text("selected_country"), // localStorage summon_country
  locale: text("locale"), // navigator.language
  timezone: text("timezone"), // Intl 기반
  ipCountry: text("ip_country"), // IP 기반 추정
  ipRegion: text("ip_region"),
  ipCity: text("ip_city"),
  
  // 네트워크 정보
  ip: text("ip"), // 원본 IP (익명화 가능)
  asn: integer("asn"),
  isDatacenter: boolean("is_datacenter").default(false),
  
  // Geo v2: source & confidence tracking
  geoSource: text("geo_source").default("none").notNull(), // cf, ip_lookup, self_reported, none
  geoConfidence: text("geo_confidence").default("low").notNull(), // high, medium, low
  geoMeta: jsonb("geo_meta"), // raw headers, lookup provider, etc.
  
  // 디바이스 정보
  userAgent: text("user_agent"),
  deviceType: text("device_type"), // desktop/mobile/tablet
  lang: text("lang"), // 서비스 언어
  
  // 이벤트별 추가 데이터
  properties: jsonb("properties").default(sql`'{}'::jsonb`).notNull(), // tab, cardId, roomId, handMode, etc.
  
  // 봇/의심 트래픽 증거
  riskFlags: jsonb("risk_flags").default(sql`'[]'::jsonb`).notNull(), // ["bot_ua", "too_fast", "suspicious_client"]
}, (table) => ({
  tsIdx: index("analytics_events_ts_idx").on(table.ts),
  visitorTsIdx: index("analytics_events_visitor_ts_idx").on(table.visitorId, table.ts),
  eventNameTsIdx: index("analytics_events_event_name_ts_idx").on(table.eventName, table.ts),
  ipCountryCityTsIdx: index("analytics_events_ip_geo_ts_idx").on(table.ipCountry, table.ipCity, table.ts),
}));

// analytics_sessions - 서버 기준 세션 재구성 (30분 inactivity)
export const analyticsSessions = pgTable("analytics_sessions", {
  id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
  visitorId: text("visitor_id").notNull(),
  userId: text("user_id"),
  
  // 세션 시간
  sessionStartAt: timestamp("session_start_at").notNull(),
  lastSeenAt: timestamp("last_seen_at").notNull(),
  durationSec: integer("duration_sec").default(0).notNull(),
  
  // 트래픽 품질 분류
  trafficQuality: text("traffic_quality").default("human").notNull(), // engaged_human, human, bot_suspicious
  
  // Bounce 판정
  isBounce: boolean("is_bounce").default(false).notNull(), // duration < 5s AND interactions == 0
  
  // Geo 정보
  ipCountry: text("ip_country"),
  ipRegion: text("ip_region"),
  ipCity: text("ip_city"),
  selectedCountry: text("selected_country"),
  locale: text("locale"),
  timezone: text("timezone"),
  
  // Geo v2: source & confidence tracking
  geoSource: text("geo_source").default("none").notNull(), // cf, ipapi, self, unknown, quota_guard, estimated
  geoConfidence: text("geo_confidence").default("low").notNull(), // high, medium, low
  geoConfidenceScore: integer("geo_confidence_score").default(0).notNull(), // 0-100 numeric
  isGeoEstimated: boolean("is_geo_estimated").default(false).notNull(), // V403: true if country derived from timezone/locale fallback
  isDatacenter: boolean("is_datacenter").default(false).notNull(),
  ipHash: text("ip_hash"), // V402: hashed IP for unique visitor counting
  geoFirstEventId: text("geo_first_event_id"), // traceability
  geoLastUpdatedAt: timestamp("geo_last_updated_at"),
  geoMeta: jsonb("geo_meta"),
  
  // 디바이스 정보
  deviceType: text("device_type"),
  userAgent: text("user_agent"),
  
  // 유입 경로
  entryPath: text("entry_path"),
  referrer: text("referrer"),
  utmSource: text("utm_source"),
  utmMedium: text("utm_medium"),
  utmCampaign: text("utm_campaign"),
  
  // 인터랙션 카운트
  pageViews: integer("page_views").default(0).notNull(),
  interactions: integer("interactions").default(0).notNull(),
  
  // 상세 카운트
  cardClicks: integer("card_clicks").default(0).notNull(),
  searchSubmits: integer("search_submits").default(0).notNull(),
  tabSelects: integer("tab_selects").default(0).notNull(),
  roomEnters: integer("room_enters").default(0).notNull(),
  betClicks: integer("bet_clicks").default(0).notNull(),
  
  // 손아이콘 퍼널 (핵심!)
  handShown: integer("hand_shown").default(0).notNull(),
  handClicks: integer("hand_clicks").default(0).notNull(), // shuffle + insert 합산
  handClickShuffle: integer("hand_click_shuffle").default(0).notNull(),
  handClickInsert: integer("hand_click_insert").default(0).notNull(),
  suggestedSubmit: integer("suggested_submit").default(0).notNull(), // 손으로 넣은 질문 전송 횟수
  
  // 주요 탭 (세션 내 가장 많이 본 탭)
  primaryTab: text("primary_tab"),
  
  // 봇 증거
  riskFlags: jsonb("risk_flags").default(sql`'[]'::jsonb`).notNull(),
  
  // 🎯 V410 Phase 4: 비즈니스 분석 필드
  isNewUser: boolean("is_new_user").default(false).notNull(), // 신규 방문자 여부
  isCreator: boolean("is_creator").default(false).notNull(), // 콘텐츠 제작자 (토큰 사용 발생)
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  visitorIdx: index("analytics_sessions_visitor_idx").on(table.visitorId),
  sessionStartAtIdx: index("analytics_sessions_start_at_idx").on(table.sessionStartAt),
  trafficQualityIdx: index("analytics_sessions_traffic_quality_idx").on(table.trafficQuality),
  ipCountryIdx: index("analytics_sessions_ip_country_idx").on(table.ipCountry),
  selectedCountryIdx: index("analytics_sessions_selected_country_idx").on(table.selectedCountry),
}));

// analytics_daily_agg - 일별 집계 (대시보드가 읽는 공식 수치)
export const analyticsDailyAgg = pgTable("analytics_daily_agg", {
  id: serial("id").primaryKey(),
  
  // 집계 기준
  day: timestamp("day").notNull(), // UTC 기준 날짜 (00:00:00)
  trafficQuality: text("traffic_quality").notNull(), // engaged_human, human, bot_suspicious, all_traffic
  geoMode: text("geo_mode").notNull(), // ip, selected, both
  country: text("country"), // nullable (전체 집계 시)
  city: text("city"), // nullable
  tab: text("tab"), // MONEY, TECH, KPOP, POPCORN, ARENA, etc.
  
  // 집계 데이터 (JSONB로 확장성 확보)
  metrics: jsonb("metrics").default(sql`'{}'::jsonb`).notNull(),
  // 기본 metrics 키:
  // - visitors: distinct visitor_id
  // - sessions: count
  // - avg_session_duration_sec: 평균 체류시간
  // - page_views, interactions
  // - card_clicks, search_submits, bet_clicks
  // - hand_shown, hand_clicks, suggested_submit
  // - bounce_sessions
  // - returning_visitors
  // - geo_mismatch_rate (both 모드에서)
  // - unknown_city_rate
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  dayTrafficGeoIdx: index("analytics_daily_agg_day_traffic_geo_idx")
    .on(table.day, table.trafficQuality, table.geoMode),
  dayCountryIdx: index("analytics_daily_agg_day_country_idx")
    .on(table.day, table.country),
  dayTabIdx: index("analytics_daily_agg_day_tab_idx")
    .on(table.day, table.tab),
  uniqueAggIdx: unique("analytics_daily_agg_unique")
    .on(table.day, table.trafficQuality, table.geoMode, table.country, table.city, table.tab),
}));

// Zod 스키마
export const insertAnalyticsEventSchema = createInsertSchema(analyticsEvents).omit({
  id: true,
});

export const insertAnalyticsSessionSchema = createInsertSchema(analyticsSessions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAnalyticsDailyAggSchema = createInsertSchema(analyticsDailyAgg).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// 타입 정의
export type AnalyticsEvent = typeof analyticsEvents.$inferSelect;
export type InsertAnalyticsEvent = z.infer<typeof insertAnalyticsEventSchema>;
export type AnalyticsSession = typeof analyticsSessions.$inferSelect;
export type InsertAnalyticsSession = z.infer<typeof insertAnalyticsSessionSchema>;
export type AnalyticsDailyAgg = typeof analyticsDailyAgg.$inferSelect;
export type InsertAnalyticsDailyAgg = z.infer<typeof insertAnalyticsDailyAggSchema>;

// 대시보드 응답 타입
export type AnalyticsDashboardMetrics = {
  visitors: number;
  sessions: number;
  avgSessionDurationSec: number;
  pageViews: number;
  interactions: number;
  cardClicks: number;
  searchSubmits: number;
  betClicks: number;
  handShown: number;
  handClicks: number;
  suggestedSubmit: number;
  bounceSessions: number;
  bounceRate: number;
  returningVisitors: number;
  returnRate: number;
  handClickRate: number; // handClicks / handShown
  suggestedSubmitRate: number; // suggestedSubmit / handClicks
  geoMismatchRate?: number; // both 모드에서만
  unknownCityRate?: number;
};

// ============================================================
// 🌍 Geo Cache System - ipapi.co rate limit protection
// ============================================================
// geoip-lite 제거 후 외부 Geo API 호출 비용/쿼터 보호

// Geo Source Types
export const GEO_SOURCES = ["cf", "ipapi", "self", "unknown", "quota_guard"] as const;
export type GeoSourceV3 = typeof GEO_SOURCES[number];

// geo_cache - IP 해시 기반 지오 캐시 (24시간 TTL)
export const geoCache = pgTable("geo_cache", {
  cacheKey: text("cache_key").primaryKey(), // ip_hash:YYYY-MM-DD
  ipHash: text("ip_hash").notNull(),
  day: timestamp("day").notNull(),
  country: text("country"),
  region: text("region"),
  city: text("city"),
  timezone: text("timezone"),
  latitude: numeric("latitude", { precision: 10, scale: 6 }),
  longitude: numeric("longitude", { precision: 10, scale: 6 }),
  org: text("org"),
  asn: text("asn"),
  geoSource: text("geo_source").notNull(), // cf | ipapi | self | unknown | quota_guard
  confidence: integer("confidence").notNull().default(50), // 0~100
  isDatacenter: boolean("is_datacenter").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
}, (table) => ({
  ipHashDayIdx: index("geo_cache_ip_hash_day_idx").on(table.ipHash, table.day),
  expiresAtIdx: index("geo_cache_expires_at_idx").on(table.expiresAt),
}));

export const insertGeoCacheSchema = createInsertSchema(geoCache);
export type GeoCache = typeof geoCache.$inferSelect;
export type InsertGeoCache = z.infer<typeof insertGeoCacheSchema>;

// geo_daily_usage - 일일 ipapi 호출 가드
export const geoDailyUsage = pgTable("geo_daily_usage", {
  day: timestamp("day").primaryKey(),
  ipapiCalls: integer("ipapi_calls").notNull().default(0),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertGeoDailyUsageSchema = createInsertSchema(geoDailyUsage);
export type GeoDailyUsage = typeof geoDailyUsage.$inferSelect;
export type InsertGeoDailyUsage = z.infer<typeof insertGeoDailyUsageSchema>;

// ============================================================
// 📚 Knowledge Archive - 검색 소스 누적 저장 (지식 자산화)
// ============================================================
// 검색된 모든 소스를 URL 기준으로 누적 저장하여
// 향후 관련 질문에서 과거 소스를 컨텍스트로 활용

export const knowledgeArchive = pgTable("knowledge_archive", {
  id: serial("id").primaryKey(),
  url: text("url").notNull().unique(), // URL 기준 유니크 (중복 방지)
  title: text("title").notNull(),
  snippet: text("snippet"), // 검색 결과 스니펫
  domain: text("domain").notNull(), // 도메인 (예: naver.com, wikipedia.org)
  
  // 주제/키워드 연관
  topics: jsonb("topics").default(JSON.stringify([])), // 관련 주제 배열 (예: ["김범석", "쿠팡", "기업인"])
  keywords: text("keywords"), // 전체 텍스트 검색용 키워드 (공백 구분)
  
  // 메타데이터
  category: text("category"), // 카테고리 (news, wikipedia, official, community 등)
  language: varchar("language", { length: 10 }).default("ko"), // 언어 코드
  sourceType: varchar("source_type", { length: 50 }).default("search"), // search, manual, crawl
  
  // 품질 지표
  useCount: integer("use_count").default(1), // 사용 횟수 (자주 쓰이는 소스 우선)
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }).defaultNow(), // 마지막 사용 시각
  
  // 최신성 관리
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).defaultNow(), // 최초 수집 시점
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(), // 정보 갱신 시점
  expiresAt: timestamp("expires_at", { withTimezone: true }), // TTL (null이면 무기한)
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  urlIdx: uniqueIndex("knowledge_archive_url_idx").on(table.url),
  domainIdx: index("knowledge_archive_domain_idx").on(table.domain),
  lastUsedIdx: index("knowledge_archive_last_used_idx").on(table.lastUsedAt),
  useCountIdx: index("knowledge_archive_use_count_idx").on(table.useCount),
  keywordsIdx: index("knowledge_archive_keywords_idx").on(table.keywords),
}));

// Zod 스키마
export const insertKnowledgeArchiveSchema = createInsertSchema(knowledgeArchive).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  fetchedAt: true,
  lastUsedAt: true,
  useCount: true,
});

// 타입 정의
export type KnowledgeArchive = typeof knowledgeArchive.$inferSelect;
export type InsertKnowledgeArchive = z.infer<typeof insertKnowledgeArchiveSchema>;

// ============================================================
// 📰 News Cards - 관리자 뉴스 카드 시스템
// ============================================================
// 마크다운 파일에서 파싱된 뉴스 카드 데이터 저장

export const NEWS_CATEGORIES = [
  "SPORTS",
  "POLITICS", 
  "GAME",
  "KPOP",
  "ENTERTAINMENT",
  "QUESTIONS"
] as const;

export type NewsCategory = typeof NEWS_CATEGORIES[number];

export const newsCards = pgTable("news_cards", {
  id: serial("id").primaryKey(),
  categoryId: varchar("category_id", { length: 20 }).notNull(), // SP-001, PO-002, etc.
  categoryName: varchar("category_name", { length: 50 }).notNull(), // SPORTS, POLITICS, etc.
  headline: text("headline").notNull(), // 헤드라인
  entity: text("entity"), // 대상 엔티티
  summary: text("summary"), // 뉴스 요약
  verdictQuestion: text("verdict_question"), // Verdict 질문
  perspectivePro: text("perspective_pro"), // 관점 A (PRO)
  perspectiveCon: text("perspective_con"), // 관점 B (CON)
  communityComments: jsonb("community_comments").default(JSON.stringify([])), // 10개 댓글 배열
  discussionQuestions: jsonb("discussion_questions").default(JSON.stringify([])), // 10개 토론 질문 배열
  searchQuery: text("search_query"), // 구글 서치 쿼리
  sources: jsonb("sources").default(JSON.stringify([])), // 5개 출처 배열 [{name, url}]
  subQuestions: jsonb("sub_questions").default(JSON.stringify([])), // QUESTIONS 카테고리용: 10개 하위 질문 배열
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  categoryIdIdx: uniqueIndex("news_cards_category_id_idx").on(table.categoryId),
  categoryNameIdx: index("news_cards_category_name_idx").on(table.categoryName),
  createdAtIdx: index("news_cards_created_at_idx").on(table.createdAt),
}));

export const insertNewsCardSchema = createInsertSchema(newsCards).omit({
  id: true,
  createdAt: true,
});

export type NewsCard = typeof newsCards.$inferSelect;
export type InsertNewsCard = z.infer<typeof insertNewsCardSchema>;

// ============================================================
// ❤️ Message Likes - 메시지 좋아요 시스템
// ============================================================

export const messageLikes = pgTable("message_likes", {
  id: serial("id").primaryKey(),
  messageId: integer("message_id").references(() => groupChatMessages.id, { onDelete: 'cascade' }).notNull(),
  sessionId: varchar("session_id", { length: 100 }).notNull(), // guest session ID
  agentName: varchar("agent_name", { length: 100 }), // 캐릭터 이름 (누적 점수 계산용)
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  messageSessionIdx: uniqueIndex("message_likes_msg_session_idx").on(table.messageId, table.sessionId),
  agentNameIdx: index("message_likes_agent_name_idx").on(table.agentName),
}));

export const insertMessageLikeSchema = createInsertSchema(messageLikes).omit({
  id: true,
  createdAt: true,
});

export type MessageLike = typeof messageLikes.$inferSelect;
export type InsertMessageLike = z.infer<typeof insertMessageLikeSchema>;

// ============================================================
// 🎭 Public Figure Titles - 공인 직함 동적 관리 시스템 (V11.9)
// ============================================================
// Context-Driven Update: 쿼리 맥락에서 인물 등장 시 검색 결과로 직함 자동 갱신

export const publicFigureTitles = pgTable("public_figure_titles", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(), // 인물명 (한글 or 영문)
  nameVariants: jsonb("name_variants").default(JSON.stringify([])), // 이름 변형 배열 ["이재명", "Lee Jae-myung", "재명"]
  title: varchar("title", { length: 200 }).notNull(), // 현재 직함 (대통령, CEO 등)
  previousTitle: varchar("previous_title", { length: 200 }), // 이전 직함 (변경 추적용)
  country: varchar("country", { length: 50 }), // 국가 (KR, US, JP 등)
  isDeceased: boolean("is_deceased").default(false).notNull(), // 사망 여부 (true면 직함 고정)
  lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true }).defaultNow(), // 마지막 검증 시점
  verifiedBySearch: text("verified_by_search"), // 검증에 사용된 검색 쿼리
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  nameIdx: uniqueIndex("public_figure_titles_name_idx").on(table.name),
  countryIdx: index("public_figure_titles_country_idx").on(table.country),
}));

export const insertPublicFigureTitleSchema = createInsertSchema(publicFigureTitles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastVerifiedAt: true,
});

export type PublicFigureTitle = typeof publicFigureTitles.$inferSelect;
export type InsertPublicFigureTitle = z.infer<typeof insertPublicFigureTitleSchema>;

// ============================================================
// 🎭 SUMMON Persona Archetypes - 12인 아키타입 시스템 (청사진 2.4)
// ============================================================
// 토론 주제별로 12가지 관점 제공자를 정의

export const PERSONA_ARCHETYPES = [
  'protagonist',      // 1. 찬성측 핵심 (A)
  'antagonist',       // 2. 반대측 핵심 (B)
  'ally_pro',         // 3. 찬성측 동맹
  'ally_con',         // 4. 반대측 동맹
  'stakeholder',      // 5. 이해당사 조직 대표
  'expert_economy',   // 6. 경제 관점 전문가
  'expert_tech',      // 7. 기술 관점 전문가
  'expert_ethics',    // 8. 윤리/법률 전문가
  'historian',        // 9. 역사/맥락 해설자
  'cultural_critic',  // 10. 문화/사회 평론가
  'citizen',          // 11. 일반 시민 대표
  'philosopher',      // 12. 풍자/철학 논객
] as const;

export type PersonaArchetype = typeof PERSONA_ARCHETYPES[number];

export const DOMAIN_TYPES = [
  'politics',         // 정치/외교
  'economy',          // 경제/사회
  'tech',             // 기술/윤리
  'culture',          // 문화/K-pop
  'philosophy',       // 가상/철학
] as const;

export type DomainType = typeof DOMAIN_TYPES[number];

export const summonPersonaArchetypes = pgTable("summon_persona_archetypes", {
  id: serial("id").primaryKey(),
  archetypeId: varchar("archetype_id", { length: 50 }).notNull(), // protagonist, antagonist, etc.
  domain: varchar("domain", { length: 50 }).notNull(), // politics, economy, tech, culture, philosophy
  nameKo: varchar("name_ko", { length: 100 }).notNull(), // 한글 역할명 (예: "찬성측 핵심")
  nameEn: varchar("name_en", { length: 100 }).notNull(), // 영문 역할명 (예: "Protagonist")
  description: text("description").notNull(), // 역할 설명
  examplePersonas: jsonb("example_personas").default(JSON.stringify([])), // 예시 인물 ["대통령", "장관"]
  stance: varchar("stance", { length: 20 }).default("neutral"), // proponent, opponent, neutral
  priority: integer("priority").default(0), // 발언 우선순위 (낮을수록 먼저)
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  archetypeDomainIdx: uniqueIndex("summon_archetypes_archetype_domain_idx").on(table.archetypeId, table.domain),
  domainIdx: index("summon_archetypes_domain_idx").on(table.domain),
}));

export const insertSummonPersonaArchetypeSchema = createInsertSchema(summonPersonaArchetypes).omit({
  id: true,
  createdAt: true,
});

export type SummonPersonaArchetype = typeof summonPersonaArchetypes.$inferSelect;
export type InsertSummonPersonaArchetype = z.infer<typeof insertSummonPersonaArchetypeSchema>;

// ============================================================
// 📋 SUMMON Strategic Questions - 100대 전략 질문 (청사진 3절)
// ============================================================
// 5개 분야 x 20개 질문 = 100개 전략 질문 + 페르소나 매핑

export const summonStrategicQuestions = pgTable("summon_strategic_questions", {
  id: serial("id").primaryKey(),
  questionNumber: integer("question_number").notNull(), // 1-100
  domain: varchar("domain", { length: 50 }).notNull(), // politics, economy, tech, culture, philosophy
  questionKo: text("question_ko").notNull(), // 한글 질문
  questionEn: text("question_en"), // 영문 질문 (선택)
  keywords: jsonb("keywords").default(JSON.stringify([])), // 키워드 배열 ["청와대", "트럼프", "관세"]
  suggestedProtagonist: text("suggested_protagonist"), // 추천 찬성측 인물/역할
  suggestedAntagonist: text("suggested_antagonist"), // 추천 반대측 인물/역할
  additionalPersonas: jsonb("additional_personas").default(JSON.stringify([])), // 추가 페르소나 배열
  difficulty: varchar("difficulty", { length: 20 }).default("medium"), // easy, medium, hard
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  questionNumberIdx: uniqueIndex("summon_questions_number_idx").on(table.questionNumber),
  domainIdx: index("summon_questions_domain_idx").on(table.domain),
}));

export const insertSummonStrategicQuestionSchema = createInsertSchema(summonStrategicQuestions).omit({
  id: true,
  createdAt: true,
});

export type SummonStrategicQuestion = typeof summonStrategicQuestions.$inferSelect;
export type InsertSummonStrategicQuestion = z.infer<typeof insertSummonStrategicQuestionSchema>;

// ============================================================
// 📰 SUMMON Sources - 토론 출처 관리 (청사진 4.2)
// ============================================================
// 토론에서 인용된 출처 구조화 저장

export const SUMMON_SOURCE_TYPES = ['news', 'report', 'web', 'image', 'official'] as const;
export type SummonSourceType = typeof SUMMON_SOURCE_TYPES[number];

export const summonSources = pgTable("summon_sources", {
  id: serial("id").primaryKey(),
  sourceId: varchar("source_id", { length: 50 }).notNull(), // 고유 출처 ID (예: "src_001")
  type: varchar("type", { length: 20 }).notNull(), // news, report, web, image, official
  title: text("title").notNull(), // 출처 제목
  publisher: varchar("publisher", { length: 200 }), // 발행처 (조선일보, Reuters 등)
  publishedAt: timestamp("published_at", { withTimezone: true }), // 발행일
  url: text("url"), // 원본 URL
  snippet: text("snippet"), // 발췌문
  language: varchar("language", { length: 10 }).default("ko"), // ko, en
  reliability: integer("reliability").default(70), // 신뢰도 점수 (0-100)
  usedInConversationId: integer("used_in_conversation_id"), // 사용된 대화 ID
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  sourceIdIdx: uniqueIndex("summon_sources_source_id_idx").on(table.sourceId),
  typeIdx: index("summon_sources_type_idx").on(table.type),
  conversationIdx: index("summon_sources_conversation_idx").on(table.usedInConversationId),
}));

export const insertSummonSourceSchema = createInsertSchema(summonSources).omit({
  id: true,
  createdAt: true,
});

export type SummonSource = typeof summonSources.$inferSelect;
export type InsertSummonSource = z.infer<typeof insertSummonSourceSchema>;

// ============================================================
// 🌍 SUMMON Reality Context - 2025년 현실 동기화 (청사진 1절)
// ============================================================
// 검색 결과가 없을 때 참조하는 백업 현실 데이터

export const summonRealityContext = pgTable("summon_reality_context", {
  id: serial("id").primaryKey(),
  contextKey: varchar("context_key", { length: 100 }).notNull(), // 키 (예: "korea_president")
  category: varchar("category", { length: 50 }).notNull(), // politics, economy, security
  factKo: text("fact_ko").notNull(), // 한글 사실 기술
  factEn: text("fact_en"), // 영문 사실 기술
  validFrom: timestamp("valid_from", { withTimezone: true }).notNull(), // 유효 시작일
  validUntil: timestamp("valid_until", { withTimezone: true }), // 유효 종료일 (null = 현재 유효)
  priority: integer("priority").default(0), // 우선순위 (높을수록 우선)
  isActive: boolean("is_active").default(true).notNull(),
  lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true }).defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  contextKeyIdx: uniqueIndex("summon_reality_context_key_idx").on(table.contextKey),
  categoryIdx: index("summon_reality_context_category_idx").on(table.category),
}));

export const insertSummonRealityContextSchema = createInsertSchema(summonRealityContext).omit({
  id: true,
  createdAt: true,
  lastVerifiedAt: true,
});

export type SummonRealityContext = typeof summonRealityContext.$inferSelect;
export type InsertSummonRealityContext = z.infer<typeof insertSummonRealityContextSchema>;

// ============================================================
// 🔍 SUMMON Search Cache - 12시간 TTL 캐시 (청사진 4.2)
// ============================================================
// 동일 인물/주제 검색 결과를 캐싱하여 API 비용 최소화

export const summonSearchCache = pgTable("summon_search_cache", {
  id: serial("id").primaryKey(),
  cacheKey: varchar("cache_key", { length: 255 }).notNull(), // 해시된 검색 키 (person + topic)
  personName: varchar("person_name", { length: 100 }), // 인물명 (있는 경우)
  topic: text("topic").notNull(), // 검색 주제/쿼리
  bundledQuery: text("bundled_query").notNull(), // 실제 사용된 번들 쿼리
  searchResults: jsonb("search_results").default(JSON.stringify([])), // 검색 결과 스니펫 배열
  extractedTitle: varchar("extracted_title", { length: 200 }), // 추출된 최신 직함
  officialSources: jsonb("official_sources").default(JSON.stringify([])), // 공식 출처 (정부/권위 언론)
  freshnessScore: integer("freshness_score").default(100), // 신선도 점수 (0-100)
  language: varchar("language", { length: 10 }).default("ko"),
  hitCount: integer("hit_count").default(0), // 캐시 히트 횟수
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(), // TTL 만료 시간
}, (table) => ({
  cacheKeyIdx: uniqueIndex("summon_search_cache_key_idx").on(table.cacheKey),
  personIdx: index("summon_search_cache_person_idx").on(table.personName),
  expiresIdx: index("summon_search_cache_expires_idx").on(table.expiresAt),
}));

export const insertSummonSearchCacheSchema = createInsertSchema(summonSearchCache).omit({
  id: true,
  createdAt: true,
  hitCount: true,
});

export type SummonSearchCache = typeof summonSearchCache.$inferSelect;
export type InsertSummonSearchCache = z.infer<typeof insertSummonSearchCacheSchema>;

// ============================================================
// 🎬 V95.0: Share Snapshots - Cinematic Share & Public Playback
// ============================================================
// 대화 스냅샷을 저장하여 공개 URL로 공유 가능

export const shareSnapshots = pgTable("share_snapshots", {
  id: serial("id").primaryKey(),
  shareId: varchar("share_id", { length: 36 }).notNull(), // UUID 기반 고유 공유 ID
  embedCode: varchar("embed_code", { length: 100 }), // 원본 대화방 embedCode
  groupChatId: integer("group_chat_id"), // 원본 대화방 ID
  title: text("title"), // 대화 주제/제목
  messages: jsonb("messages").notNull(), // 전체 메시지 배열 (편집된 내용 포함)
  speakerChips: jsonb("speaker_chips").default(JSON.stringify([])), // 참여자 정보
  metadata: jsonb("metadata").default(JSON.stringify({})), // 추가 메타데이터 (편집 정보 등)
  viewCount: integer("view_count").default(0), // 조회수
  likeCount: integer("like_count").default(0), // V2.0: 좋아요 수
  isPublic: boolean("is_public").default(true), // V260: 공유 ON/OFF 상태 (기본값: 공개)
  createdBy: varchar("created_by", { length: 100 }), // 생성자 (guest token 또는 userId)
  authorId: varchar("author_id", { length: 36 }), // V2.0: summonAuthors.uuid 참조 (익명 작가 ID)
  // V537.0: 익명화 소환 시스템 필드
  storyTemplate: text("story_template"), // 이름이 {{CHAR_N}}으로 치환된 템플릿 텍스트
  characterMetadata: jsonb("character_metadata"), // CharacterMetadata[] - 캐릭터 속성 정보
  isAnonymized: boolean("is_anonymized").default(false), // 익명화 적용 여부
  isFeatured: boolean("is_featured").default(false).notNull(),
  featuredOrder: integer("featured_order").default(0).notNull(),
  featuredAt: timestamp("featured_at", { withTimezone: true }),
  featuredNote: text("featured_note"),
  featuredLang: varchar("featured_lang", { length: 2 }).default("en").notNull(),
  contentLang: varchar("content_lang", { length: 2 }).default("en").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
}, (table) => ({
  shareIdIdx: uniqueIndex("share_snapshots_share_id_idx").on(table.shareId),
  embedCodeIdx: index("share_snapshots_embed_code_idx").on(table.embedCode),
  createdAtIdx: index("share_snapshots_created_at_idx").on(table.createdAt),
  authorIdIdx: index("share_snapshots_author_id_idx").on(table.authorId),
  featuredIdx: index("share_snapshots_featured_idx").on(table.isFeatured),
  featuredLangOrderIdx: index("share_snapshots_featured_lang_order_idx").on(table.featuredLang, table.featuredOrder),
  contentLangPublicIdx: index("share_snapshots_content_lang_public_idx").on(table.isPublic, table.contentLang, table.createdAt),
}));

export const insertShareSnapshotSchema = createInsertSchema(shareSnapshots).omit({
  id: true,
  createdAt: true,
  viewCount: true,
  likeCount: true,
});

export type ShareSnapshot = typeof shareSnapshots.$inferSelect;
export type InsertShareSnapshot = z.infer<typeof insertShareSnapshotSchema>;

// ============================================================
// 📝 SUMMON v2.0: Anonymous Author Identity System
// ============================================================
// 가입 없는 팬덤 시스템 - 브라우저 UUID 기반 익명 작가 관리

export const summonAuthors = pgTable("summon_authors", {
  id: serial("id").primaryKey(),
  uuid: varchar("uuid", { length: 36 }).notNull().unique(), // 브라우저 localStorage에 저장되는 고유 ID
  nickname: varchar("nickname", { length: 50 }).unique(), // 필명 (최소 2자, 유니크)
  
  // 통계 데이터
  totalWorks: integer("total_works").default(0), // 총 작품 수
  totalViews: integer("total_views").default(0), // 총 조회수
  totalLikes: integer("total_likes").default(0), // 총 좋아요 수
  followerCount: integer("follower_count").default(0), // 팔로워 수
  followingCount: integer("following_count").default(0), // 팔로잉 수
  
  // 메타데이터
  bio: text("bio"), // 자기소개
  profileImageUrl: text("profile_image_url"), // 프로필 이미지 URL
  
  // 계정 연동 (추후 정식 가입 시)
  linkedUserId: varchar("linked_user_id", { length: 100 }), // 정식 가입 시 연동되는 userId
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  lastActiveAt: timestamp("last_active_at", { withTimezone: true }).defaultNow(),
}, (table) => ({
  uuidIdx: uniqueIndex("summon_authors_uuid_idx").on(table.uuid),
  nicknameIdx: uniqueIndex("summon_authors_nickname_idx").on(table.nickname),
  linkedUserIdx: index("summon_authors_linked_user_idx").on(table.linkedUserId),
}));

export const insertSummonAuthorSchema = createInsertSchema(summonAuthors).omit({
  id: true,
  createdAt: true,
  lastActiveAt: true,
  totalWorks: true,
  totalViews: true,
  totalLikes: true,
  followerCount: true,
  followingCount: true,
});

export type SummonAuthor = typeof summonAuthors.$inferSelect;
export type InsertSummonAuthor = z.infer<typeof insertSummonAuthorSchema>;

// ============================================================
// 📊 SUMMON v2.0: 좋아요/조회수 중복 방지 테이블
// ============================================================
// 동일 UUID는 24시간 내 한 글에 한 번만 좋아요/조회수 카운트

export const summonReactions = pgTable("summon_reactions", {
  id: serial("id").primaryKey(),
  shareId: varchar("share_id", { length: 36 }).notNull(), // shareSnapshots.shareId 참조
  visitorUuid: varchar("visitor_uuid", { length: 36 }).notNull(), // 방문자 UUID (summon_author_uuid_v2)
  reactionType: varchar("reaction_type", { length: 20 }).notNull(), // 'view' | 'like'
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  shareVisitorTypeIdx: uniqueIndex("summon_reactions_share_visitor_type_idx")
    .on(table.shareId, table.visitorUuid, table.reactionType),
  shareIdIdx: index("summon_reactions_share_id_idx").on(table.shareId),
  visitorUuidIdx: index("summon_reactions_visitor_uuid_idx").on(table.visitorUuid),
  createdAtIdx: index("summon_reactions_created_at_idx").on(table.createdAt),
}));

export type SummonReaction = typeof summonReactions.$inferSelect;

// ============================================================
// 👥 SUMMON v2.0: 팔로우 시스템 테이블
// ============================================================
// follower_id가 following_id를 팔로우함

export const summonFollows = pgTable("summon_follows", {
  id: serial("id").primaryKey(),
  followerId: varchar("follower_id", { length: 36 }).notNull(), // 팔로우 하는 사람 (summonAuthors.uuid)
  followingId: varchar("following_id", { length: 36 }).notNull(), // 팔로우 당하는 사람 (summonAuthors.uuid)
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  followerFollowingIdx: uniqueIndex("summon_follows_follower_following_idx")
    .on(table.followerId, table.followingId),
  followerIdx: index("summon_follows_follower_idx").on(table.followerId),
  followingIdx: index("summon_follows_following_idx").on(table.followingId),
}));

export type SummonFollow = typeof summonFollows.$inferSelect;
export const insertSummonFollowSchema = createInsertSchema(summonFollows).omit({
  id: true,
  createdAt: true,
});
export type InsertSummonFollow = z.infer<typeof insertSummonFollowSchema>;

// ============================================================
// 🚨 SUMMON v2.0: 신고 및 소명 시스템 테이블
// ============================================================
// 콘텐츠 신고, 스냅샷 저장, 작성자 소명, 관리자 처리를 위한 테이블

export const REPORT_STATUS = ['pending', 'blocked', 'resolved'] as const;
export type ReportStatus = typeof REPORT_STATUS[number];

export const contentReports = pgTable("content_reports", {
  id: serial("id").primaryKey(),
  reportId: varchar("report_id", { length: 36 }).notNull().unique(), // UUID for external reference
  sharedPageId: varchar("shared_page_id", { length: 36 }).notNull(), // 신고된 공유 페이지 ID
  reason: text("reason").notNull(), // 신고 사유
  snapshot: jsonb("snapshot"), // 신고 시점의 콘텐츠 스냅샷 (제목, 내용, 작성자 등)
  status: varchar("status", { length: 20 }).default('pending').notNull(), // pending | blocked | resolved
  reporterInfo: jsonb("reporter_info"), // { country, city, cookieId } 신고자 정보
  authorAppeal: text("author_appeal"), // 작성자 소명 내용
  adminNote: text("admin_note"), // 관리자 처리 메모
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }), // 처리 완료 시각
}, (table) => ({
  reportIdIdx: uniqueIndex("content_reports_report_id_idx").on(table.reportId),
  sharedPageIdIdx: index("content_reports_shared_page_id_idx").on(table.sharedPageId),
  statusIdx: index("content_reports_status_idx").on(table.status),
  createdAtIdx: index("content_reports_created_at_idx").on(table.createdAt),
}));

export const insertContentReportSchema = createInsertSchema(contentReports).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  resolvedAt: true,
});

export type ContentReport = typeof contentReports.$inferSelect;
export type InsertContentReport = z.infer<typeof insertContentReportSchema>;

// ============================================================
// 📊 V540-Final: AI 토큰 사용량 로깅 테이블
// ============================================================
// 향후 프롬프트 측정 기반 아키텍처 리팩토링을 위한 데이터 수집

export const aiUsageLogs = pgTable("ai_usage_logs", {
  id: serial("id").primaryKey(),
  sessionId: varchar("session_id", { length: 36 }), // 팬픽 세션 ID
  sceneNumber: integer("scene_number").notNull(), // 씬 번호 (1~N)
  developmentMode: varchar("development_mode", { length: 30 }), // deepen, progress, conclude 등
  inputCharCount: integer("input_char_count").notNull(), // 입력 프롬프트 글자 수
  outputTokenCount: integer("output_token_count"), // 출력 토큰 수
  totalPromptLength: integer("total_prompt_length"), // 전체 프롬프트 길이
  forceMaxTokens: integer("force_max_tokens"), // 설정된 forceMaxTokens 값
  actualGenerated: integer("actual_generated"), // 실제 생성된 토큰 수
  adultContent: boolean("adult_content").default(false), // 성인향 여부
  genre: varchar("genre", { length: 50 }), // 장르
  model: varchar("model", { length: 50 }), // 사용된 모델 (gemini-2.5-pro 등)
  latencyMs: integer("latency_ms"), // 응답 시간 (ms)
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  sessionIdIdx: index("ai_usage_logs_session_id_idx").on(table.sessionId),
  sceneNumberIdx: index("ai_usage_logs_scene_number_idx").on(table.sceneNumber),
  createdAtIdx: index("ai_usage_logs_created_at_idx").on(table.createdAt),
}));

export const insertAiUsageLogSchema = createInsertSchema(aiUsageLogs).omit({
  id: true,
  createdAt: true,
});

export type AiUsageLog = typeof aiUsageLogs.$inferSelect;
export type InsertAiUsageLog = z.infer<typeof insertAiUsageLogSchema>;

// ============================================================
// 📖 Sample Stories - Language-specific featured story samples
// ============================================================
export const sampleStories = pgTable("sample_stories", {
  id: serial("id").primaryKey(),
  lang: varchar("lang", { length: 2 }).notNull().default("en"),
  title: text("title").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  langUniqueIdx: uniqueIndex("sample_stories_lang_unique_idx").on(table.lang),
}));

export const insertSampleStorySchema = createInsertSchema(sampleStories).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type SampleStory = typeof sampleStories.$inferSelect;
export type InsertSampleStory = z.infer<typeof insertSampleStorySchema>;