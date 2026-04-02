# myDelu V540-Final 아키텍처 종합 문서

> **마스터 가이드**: 서사 엔진 리팩토링 및 기능 확장 참조 문서  
> **최종 업데이트**: 2026-01-19

---

## 목차

1. [서사 제어 엔진 (Director's Note)](#1-서사-제어-엔진-directors-note--이어쓰기)
2. [서사 상태 관리 시스템 (V524-L.3)](#2-서사-상태-관리-시스템-v524-l3)
3. [필력 엔진 (V300 Sensory Logic)](#3-필력-엔진-v300-sensory-logic)
4. [토큰 관리 및 가드레일](#4-토큰-관리-및-가드레일)
5. [데이터 아키텍처](#5-데이터-아키텍처)
6. [향후 과제 (V541)](#6-향후-과제-v541)

---

## 1. 서사 제어 엔진 (Director's Note / 이어쓰기)

### 1.1 8가지 전개 방식 (Development Modes)

| 모드 ID | 한국어 | English | 프롬프트 가이드라인 |
|---------|--------|---------|---------------------|
| `deepen` | 장면 심화 | Deepen Scene | 시간 연속성 유지, 감각/심리 묘사 밀도 극대화 |
| `progress` | 상황 진전 | Progress Action | 현재 텐션 유지, 다음 물리적 행동 유도 |
| `relocate` | 장소 이동 | Change Location | 배경 데이터 초기화, 새로운 공간으로 이동 |
| `timeskip` | 시간 경과 | Time Skip | 동일 장소에서 시간만 워프 (예: 다음 날) |
| `event` | 사건 발생 | Event Occurs | 외부 변수/새 인물/돌발 사고 난입 |
| `perspective` | 시점 변경 | Change POV | 다른 캐릭터 시선과 심리로 재해석 |
| `conclude` | 장면 종결 | Conclude Scene | 현재 씬 갈등 정리, 여운 남기며 마무리 |
| `finale` | 전체 완결 | Complete Story | 모든 복선 정리, 최종 결말 도출 |

### 1.2 다국어(10개 언어) UI 레이블 적용

**지원 언어**: ko (한국어), en (영어), es (스페인어), hi (힌디어), jp (일본어), ph (필리핀어), pt (포르투갈어), ru (러시아어), th (태국어), zh (중국어)

**파일 위치**: `locales/{lang}/callnask.json`

```json
// locales/ko/callnask.json 예시
{
  "developmentModes": {
    "deepen": "장면 심화",
    "deepenDesc": "시간 연속성 유지, 감각/심리 묘사 밀도 극대화",
    "progress": "상황 진전",
    "progressDesc": "현재 텐션 유지, 다음 물리적 행동 유도",
    // ... 8개 모드 전체 정의
  }
}
```

### 1.3 UI 구현 (Write Next / 이어쓰기)

**핵심 파일**: `client/src/pages/CallNAskUnified.tsx`

```typescript
// 전개 모드 타입 정의
type DevelopmentMode = 
  "deepen" | "progress" | "relocate" | "timeskip" | 
  "event" | "perspective" | "conclude" | "finale";

// 상태 관리
const [selectedDevelopmentMode, setSelectedDevelopmentMode] = 
  useState<DevelopmentMode>("deepen");
```

---

## 2. 서사 상태 관리 시스템 (V524-L.3)

### 2.1 핵심 파일

`client/src/lib/narrativeLoopDetector.ts`

### 2.2 작동 원리

#### EventRegistry (사건 기록)
- 형식: `"캐릭터명_행동: COMPLETED"`
- 예시: `"수현_등장: COMPLETED"`, `"민재_고백: COMPLETED"`
- 완료된 사건의 중복 발생 방지

#### SceneAnchor (장소/시간 고정)
- Scene 1 이후 location/time 고정
- 공간적 할루시네이션 방지
- `relocate` 모드에서만 리셋 허용

#### CharacterState (관계 유지)
- 형식: `"캐릭터A_캐릭터B: 관계상태"`
- 예시: `"철수_영희: 연인 관계 확정"`
- 관계 롤백 방지

### 2.3 루프 방지 로직 (Semantic Loop Check)

```typescript
// Jaccard 유사도 기반 루프 감지
export function detectNarrativeLoop(
  previousSceneContent: string,
  newSceneContent: string,
  threshold: number = 0.3  // 30% 임계값
): { isLoop: boolean; similarity: number; details: string }

// 비교 대상:
// - 이전 씬 마지막 5문장
// - 새 씬 첫 3문장
```

### 2.4 부정 제약 (Negative Constraints)

```typescript
// 루프 감지 시 Anti-Loop 힌트 생성
export function generateAntiLoopHint(loopDetails: string): string {
  return `
⚠️ **[V524-L.2 서사적 루프 감지]**
${loopDetails}

📝 **재생성 지시:**
- 완전히 새로운 오프닝 문장을 사용하세요
- 이전 장면과 다른 감각/관점에서 시작하세요
- 동일한 묘사/상황을 반복하지 마세요
`;
}
```

---

## 3. 필력 엔진 (V300 Sensory Logic)

> **상태**: 기본 프레임워크 구현 완료, 상세 감각 로직은 설계 단계

### 3.1 성인향 강도 설정 (구현됨)

현재 `scenarioFields.adultIntensity` 필드를 통해 성인향 모드 상태가 API에 전달됩니다:

```typescript
// client/src/pages/CallNAskUnified.tsx (Line 9680-9682)
// V300: 성인향 모드 상태 전달
adultIntensity: scenarioFields.adultIntensity || undefined,
```

### 3.2 설계 목표 (향후 구현 예정)

**성인향 강도 타입 (설계안)**:
```typescript
type AdultIntensity = 'none' | 'soft' | 'medium' | 'v300';
```

| 강도 | 설명 |
|------|------|
| `none` | 일반 전연령 콘텐츠 |
| `soft` | 가벼운 로맨스/감정 묘사 |
| `medium` | 성인향 암시적 표현 |
| `v300` | 고강도 성인 서사 (300% 감각 강화) |

**씬별 감각 에스컬레이션 (설계안)**:

| 씬 번호 | 감각 묘사 비율 |
|---------|---------------|
| Scene 1 | 40% |
| Scene 2 | 50% |
| Scene 3 | 60% |
| Scene 4 | 70% |
| Scene 5+ | 80% |

**V300 Sensory Overload 시스템 (설계안)**:

핵심 감각 강화 대상:
- 후각 (Smell): 300% 강화
- 촉각 (Touch): 300% 강화  
- 청각 (Sound): 300% 강화

서사 구조:
- 심리적 긴장 (Psychological Tension) 구축
- 물리적 페이오프 (Physical Payoff) 전개
- 성인 웹소설 어휘 + 문학적/직접적 표현 균형

**안전 가드레일**:
- 미성년자 콘텐츠 금지
- 동의 기반 콘텐츠 필수

---

## 4. 토큰 관리 및 가드레일

### 4.1 토큰 예산 아키텍처

**핵심 파일**: `server/tokenOptimizer.ts`, `server/documentProcessor.ts`

```typescript
// 기본 토큰 예산
export const DEFAULT_TOKEN_BUDGET: TokenBudget = {
  system: 8000,  // 시스템 프롬프트 + 대화 예산
};

// 토큰 계산 상수
const TOKEN_BUDGET = 8000;
const SYSTEM_PROMPT_TOKENS = 예약량;
const DIALOGUE_TOKENS = 예약량;
const REMAINING_BUDGET = TOKEN_BUDGET - SYSTEM_PROMPT_TOKENS - DIALOGUE_TOKENS;
```

### 4.2 forceMaxTokens 분량 제어

```typescript
// 토큰 기반 분량 범위: 1000-8000
// 최대 상한선: 12,000 토큰

// 토큰 → 턴 변환 (약 400 토큰/턴)
const targetTurnCount = Math.floor(forceMaxTokens / 400);
```

### 4.3 씬별 가드레일

| 씬 수 | 동작 | 구현 |
|-------|------|------|
| 5씬 완료 | 첫 번째 경고 (1회만) | `sceneLimitWarningShownRef` 체크 |
| 6-7씬 | 매번 메모리 약화 경고 토스트 | 토스트 표시 후 계속 진행 |
| 8씬 이상 | 하드 블록 모달 + 버튼 비활성화 | `conclude`/`finale` 제외 |

```typescript
// 8씬 하드 제한 로직
if (currentSceneCount >= 8 && mode !== 'conclude' && mode !== 'finale') {
  // 모달 표시 + 이어쓰기 버튼 비활성화
  return;
}
```

---

## 5. 데이터 아키텍처

### 5.1 `ai_usage_logs` 테이블 스키마

**파일**: `shared/schema.ts`

```typescript
export const aiUsageLogs = pgTable("ai_usage_logs", {
  id: serial("id").primaryKey(),
  
  // 세션 식별
  sessionId: varchar("session_id", { length: 36 }),  // 팬픽 세션 ID
  sceneNumber: integer("scene_number").notNull(),    // 씬 번호 (1~N)
  
  // 전개 모드
  developmentMode: varchar("development_mode", { length: 30 }),  // deepen, progress 등
  
  // 입출력 측정
  inputCharCount: integer("input_char_count").notNull(),   // 입력 프롬프트 글자 수
  outputTokenCount: integer("output_token_count"),          // 출력 토큰 수
  totalPromptLength: integer("total_prompt_length"),        // 전체 프롬프트 길이
  
  // 토큰 제어
  forceMaxTokens: integer("force_max_tokens"),    // 설정된 forceMaxTokens 값
  actualGenerated: integer("actual_generated"),   // 실제 생성된 토큰 수
  
  // 콘텐츠 메타데이터
  adultContent: boolean("adult_content").default(false),  // 성인향 여부
  genre: varchar("genre", { length: 50 }),                // 장르
  
  // 성능 측정
  model: varchar("model", { length: 50 }),       // gemini-2.5-pro 등
  latencyMs: integer("latency_ms"),              // 응답 시간 (ms)
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
```

### 5.2 인덱스 설계

```typescript
// 조회 최적화 인덱스
sessionIdIdx: index("ai_usage_logs_session_id_idx").on(table.sessionId),
sceneNumberIdx: index("ai_usage_logs_scene_number_idx").on(table.sceneNumber),
createdAtIdx: index("ai_usage_logs_created_at_idx").on(table.createdAt),
```

### 5.3 수집 데이터 활용

| 데이터 | 분석 용도 |
|--------|----------|
| `sessionId` + `sceneNumber` | 세션별 씬 진행 패턴 |
| `developmentMode` | 인기 전개 모드 통계 |
| `forceMaxTokens` vs `actualGenerated` | 토큰 효율성 분석 |
| `latencyMs` | 성능 병목 식별 |
| `adultContent` + `genre` | 콘텐츠 트렌드 분석 |

---

## 6. 향후 과제 (V541)

### 6.1 9씬 이상 직접 입력 우회 문제

**현재 상태**:
- 8씬 하드 제한은 "이어쓰기" 버튼만 차단
- 일반 채팅 입력창을 통한 우회 가능

**해결 방안**:
```typescript
// V541: 범용 입력 차단
if (currentSceneCount >= 8) {
  // 1. 채팅 입력창 비활성화
  // 2. conclude/finale 안내 모달
  // 3. 새 세션 시작 권유
}
```

### 6.2 자동 요약 (Summarization) 엔진 도입

**목표**:
- 긴 세션의 컨텍스트 압축
- 토큰 효율성 극대화
- 12,000 토큰 상한 내 더 긴 서사 지원

**구현 계획**:
```typescript
interface SceneSummary {
  sceneNumber: number;
  coreEvents: string[];        // 핵심 사건
  characterStates: Record<string, string>;  // 캐릭터 상태
  locationAnchor: string;      // 현재 장소
  emotionalTone: string;       // 감정 톤
  compressedTokens: number;    // 압축된 토큰 수
}

// 자동 요약 트리거: 5씬 초과 시
function autoSummarize(scenes: Scene[]): SceneSummary[] {
  // Scene 1-3: 상세 유지
  // Scene 4+: 압축 요약
}
```

### 6.3 EventRegistry/CharacterState 자동 갱신

**목표**: 씬 생성 후 자동 상태 추출

```typescript
// Regex 기반 캐릭터명 감지
const characterPattern = /([가-힣A-Za-z]+)[은는이가]/g;

// 관계 변화 자동 감지
function extractRelationshipChanges(sceneContent: string): CharacterState[];
```

---

## 파일 구조 요약

```
client/src/
├── pages/
│   └── CallNAskUnified.tsx    # 메인 팬픽 에디터
├── lib/
│   └── narrativeLoopDetector.ts  # 루프 감지기
│
server/
├── routes.ts                  # API 엔드포인트
├── tokenOptimizer.ts          # 토큰 최적화
├── documentProcessor.ts       # 문서 처리
│
shared/
└── schema.ts                  # DB 스키마 (ai_usage_logs 포함)

locales/
├── ko/callnask.json          # 한국어
├── en/callnask.json          # 영어
├── es/callnask.json          # 스페인어
├── hi/callnask.json          # 힌디어
├── jp/callnask.json          # 일본어
├── ph/callnask.json          # 필리핀어
├── pt/callnask.json          # 포르투갈어
├── ru/callnask.json          # 러시아어
├── th/callnask.json          # 태국어
└── zh/callnask.json          # 중국어
```

---

## 버전 히스토리

| 버전 | 날짜 | 주요 변경사항 |
|------|------|--------------|
| V524-L.3 | - | 서사 상태 관리 시스템 도입 |
| V300 | - | 성인향 감각 강화 엔진 (기본 프레임워크) |
| V540 | - | 8가지 전개 모드 UI |
| V540-Final | 2026-01-19 | 토큰 가드레일 + ai_usage_logs |
| V541 (예정) | - | 범용 입력 차단 + 자동 요약 |

---

*이 문서는 myDelu 서사 엔진의 마스터 가이드입니다.*
