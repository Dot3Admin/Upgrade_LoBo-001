# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities. Its primary purpose is to provide intelligent, multilingual AI assistance to students and faculty, enhancing education through advanced AI interactions, robust content handling, and a sophisticated RAG system. Key capabilities include real-time chat, advanced document analysis, comprehensive agent management with multi-agent debates and character orchestration, and a "Canon Lock" mode, all delivered via a modern, mobile-first React frontend. The project aims to optimize AI responses, improve user experience, and offer powerful administrative tools and analytics, ultimately fostering advanced AI interaction within a university setting.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

## 🚨 서비스 수정 전 필수 체크리스트 (Entry Path Analysis)

**⚠️ 모든 서비스 수정 전에 반드시 아래 순서를 따를 것!**

### 1단계: Entry Path Matrix 분석 (코드 수정 전 필수)
```
Frontend component → called endpoint → server route handler → final service function
```
- grep으로 실제 endpoint가 어떤 함수를 호출하는지 확인
- "추정" 금지! 실제 코드 흐름을 팩트로 확인

### 2단계: Single Hook Point 확정
- 모든 입력 경로가 수렴하는 공통 함수 1개 확정
- 해당 함수에만 로직 추가 (분산 구현 금지)

### 3단계: TRACE_ID 로깅 추가
- 수정 후 런타임 로그로 실제 호출 여부 확인
- 로그 포맷: `[🎯 TRACE] TRACE_ID=... hook=... APPLIED=true/false`

### 4단계: Proof-of-Effect 검증
- 최종 출력에 변경사항이 반영되었는지 확인
- 호출만 되고 반영 안되면 실패

---

## 📍 Entry Path Map (주요 서비스별 경로)

| 서비스 | 입력 경로 | Endpoint | Hook 함수 | 파일 |
|--------|----------|----------|-----------|------|
| **CallNAsk** | 직접 입력 / 뉴스카드 / 추천질문 | POST /api/embed/:embedCode/messages | `executeOneShotAdaptiveRAG()` | server/search/searchClient.ts |
| **SUMMON 토론** | /api/summon/debate | POST /api/summon/debate | `generateSummonDebate()` | server/services/summonDebateEngine.ts |
| **SUMMON 인물검색** | /api/summon/by-name | GET /api/summon/by-name | `searchByName()` | server/services/summonDebateEngine.ts |
| **일반 채팅** | 로그인 사용자 채팅 | POST /api/group-chats/:id/messages | `generateGroupChatResponse()` | server/routes.ts |

**⚠️ 주의**: CallNAsk의 모든 입력(직접/뉴스카드/추천질문)은 `executeOneShotAdaptiveRAG()`로 수렴함. summonDebateEngine은 별도 endpoint에서만 호출됨.

## 🎬 Watch Mode 경로 매트릭스 (V60.4)

**⚠️ Watch Mode 수정 시 반드시 모든 경로에 적용할 것!**

| 경로 이름 | 트리거 | 파일:라인 | 후처리 함수 | 적용됨 |
|-----------|--------|-----------|-------------|--------|
| **One-Shot RAG** | CallNAsk 직접 입력 | routes.ts:~6423 | `postProcessWatchMode()` | ✅ |
| **VERDICT v2** | CallNAsk 토론 모드 | routes.ts:~8568 | `postProcessWatchMode()` | ✅ |

**통합 후처리 파이프라인** (`postProcessWatchMode`):
```
generateWatchModeScript() → postProcessWatchMode() → SSE broadcast + DB save
```
- `strongClaimFilter` → `ensure30turns` → `ensure4speakers` → `typingPlan`
- 모든 경로에서 `mode:"watch"` + `debug.watchApplied:true` 반환 필수

### 🔐 V60.4 groupChatId 격리 패턴 (필수!)

**⚠️ Watch Mode 비동기 블록에서는 반드시 아래 패턴 사용!**

```typescript
// 비동기 블록 시작 전에 고정 캡처 (필수!)
const fixedGroupChatId = groupChat.id;
const fixedMetadata = (groupChat.metadata as any) || {};

(async () => {
  // 🔐 비동기 블록 내에서 groupChat 객체 참조 금지!
  // 모든 작업에 fixedGroupChatId, fixedMetadata만 사용
  
  await db.update(groupChats)
    .set({ metadata: { ...fixedMetadata, watchScript: {...} } })
    .where(eq(groupChats.id, fixedGroupChatId));
    
  broadcastGroupChatStatus(fixedGroupChatId, 'watch_script_ready', {...});
})();
```

**검증 로그 포맷** (V60.4):
- `[WATCH_START] groupChatId=... traceId=... watchRunId=...` - 시작 시
- `[WATCH_BROADCAST] groupChatId=... watchRunId=...` - 브로드캐스트 시
- `[WATCH_CANCELED] watchRunId=... - skipping broadcast` - 취소 시

### 🔐 V60.4 취소 토큰 시스템

**방 이동 시 이전 방의 Watch Mode 브로드캐스트 중단**:
- `watchRunId = ${fixedGroupChatId}:${watchTraceId}` 형식으로 생성
- `canceledWatchRuns` Set에서 취소된 watchRunId 추적 (10분 TTL)
- 브로드캐스트 전 `isWatchRunCanceled(watchRunId)` 체크

**취소 API**: `POST /api/watch/cancel`
```json
{ "watchRunId": "2653:WATCH_1736123456789_2653" }
```

**새 Watch Mode 경로 추가 시**:
1. `grep "generateWatchModeScript" server/`로 모든 호출 위치 확인
2. 각 위치에 `postProcessWatchMode()` 호출 추가
3. **반드시 fixedGroupChatId/fixedMetadata 캡처 패턴 적용**
4. **watchRunId 생성 및 isWatchRunCanceled 체크 추가**
5. 이 테이블 업데이트

### 🎯 V60.5 FactPack 팩트-연출 분리 규칙

**핵심**: LLM이 사실을 '발명'하면 망가져. 서버가 FactPack을 주고, LLM은 그 밖 사실을 말하면 안 됨.

**FactPack 스키마** (server/search/watchModeGenerator.ts):
```typescript
interface FactPack {
  topic: string;
  language: 'ko' | 'en' | 'ja';
  facts: Array<{ id: string; text: string; source: string; catalogId: number }>;
  allowedEntities: string[];  // 팩트에서 추출한 고유명사 목록
}
```

**절대 규칙**:
1. FactPack.facts에 없는 "새 사실/날짜/숫자/범죄/단정"을 만들면 안 됨
2. 사실처럼 보이는 문장은 반드시 `[Fn]` factId 필수
3. "의견/감정/추측/비유/농담"은 허용 (factId 불필요)
4. 스피커는 사건 고정 금지 - 질문이 뭐든 적용 가능한 역할(roles) 기반
5. 모든 대화는 `FactPack.language`로 통일 (언어 혼용 금지)

**검증 로그**:
- `[WATCH] TRACE=... FactPack: N facts, M entities`

### 🎭 V60.5 StanceCast (Block 2) - 인물 캐스팅

**핵심**: 여기서 "사실"을 말하게 하면 소설 시작됨. 역할/목표/말투만 뽑음.

**StanceCast 스키마**:
```typescript
interface StanceCastMember {
  id: string;           // "S1", "S2", ...
  displayName: string;
  role: 'supporter' | 'skeptic' | 'moderator' | 'reporter' | 'expert' | 'memeUser' | 'bystander';
  stance: 'pro' | 'con' | 'mixed' | 'neutral';
  goal: string;
  tone: string;
  forbidden: string[];  // ["invent_facts", "defamation", "explicit_content"]
}
```

**트리거 조건**: perspectives < 4명일 때 자동 호출
**검증 로그**: `[STANCE] TRACE=... cast_size=N language=...`

## System Architecture
### UI/UX Decisions
The frontend uses React 18, TypeScript, and Vite, with Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, and a card-based home layout with customizable grids and drag-and-drop editing, optimized for readability and user experience.

### Technical Implementations
The backend is built with Node.js, Express.js (TypeScript), and Replit Auth. Key features include:
-   **Agent System**: Category-based, multilingual agents with customizability, expertise-based routing, advanced character orchestration for multi-agent debates, and "Canon Lock" for persona enforcement.
-   **Chat Interface**: Supports real-time messaging, document integration, reactions, notifications, and streaming responses with dual LLM provider support (OpenAI/Gemini).
-   **Document Processing**: AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
-   **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
-   **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection and persona localization.
-   **AI Response Enhancement**: Advanced conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
-   **RAG System with Semantic Search**: Employs embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL, and a One-Shot Adaptive RAG architecture with an Entity Profile database.
-   **CallNAsk System**: Enables anonymous guest access for public agent chats with Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture. Features a "SNL 핑퐁 배틀" debate system with dual-core architecture for contrasting conversational styles (polite vs. savage).
-   **SUMMON Engines**: Node-based search engine simulating a podcast studio with dynamic orchestration, and a Debate Engine for structured, evidence-based arguments with dynamic stakeholder casting. Features **V59.2 Universal Watch Mode** with: 30-turn 3-act dramatic structure, role-based orchestration (PROTAGONIST/ANTAGONIST/FACT_CHECKER/STRATEGIST), Strong-Claim Filter for FACT vs DRAMA separation (evidence-based attribution), human-like typing indicators (pulse timing 600-1400ms ON/300-900ms OFF, 18% simultaneous typing, 12% false starts), intent tags, anti-repetition logic (no same pair for 4+ consecutive turns), external input events at act boundaries, and TRACE_ID debugging. CallNAsk integration via `postProcessWatchMode()` ensures all pipeline stages apply: strongClaimFilter → ensure30turns → ensure4speakers → typingPlan. **V60.0 Evidence-Grounded Casting Guard** prevents topic drift by: 1) `extractSearchDomain()` detecting query domain (gaming/tech/politics/finance/etc), 2) `groundingHeader` prompt injection enforcing search-result-only persona casting, 3) post-processing validation logging domain match rate and warning on mismatches. **V60.1 Structured Casting Logs** provide trace_id-linked diagnostics: PRE-CASTING logs (normalized_query, mode_flags, evidencePack_hash, first3_evidence_titles, prompt_payload_size, searchContext/groundingHeader injection positions) and POST-CASTING logs (personas with supportingEvidenceIds, topicRelevanceScore per persona, validation_outcome pass/fail with reason, pipeline_branch used). **V60.2 Guarded Casting Contract** enforces evidence grounding: EvidencePack structure (evidenceItems with id/title/snippet/source), strict validation requiring ≥1 valid evidenceId per persona, domain-specific fallback personas (gaming/tech/finance/politics/general) with multi-language support (ko/en/ja), automatic replacement of ungrounded personas with evidence-backed fallbacks. **V60.3 Cache Key Enhancement** prevents cache collisions via: SHA256 hash of full query + language + mode + evidencePackHash, ensuring distinct cache keys for different queries/languages/modes, with automated tests verifying cache isolation (8/8 tests passing in server/tests/cacheIsolation.test.ts).
-   **Knowledge Pool System**: Hybrid Knowledge Strategy using pre-chat batch search, Progressive Deep Search, and cross-user search result caching.
-   **Citation System**: Perplexity-style inline `[n]` citations (grounded/inferred) with a non-streaming JSON response architecture and a link quality gate.
-   **Localization System**: DB-based localization with API caching.
-   **Market Watcher System**: Real-time global market monitoring for stock debate context.
-   **Gamified Prediction Market (Ghost Wallet System)**: Anonymous betting on news outcomes using virtual currency with dynamic parimutuel odds.
-   **Dynamic Pixel Avatar System**: Admin-managed 64x64 pixel art character creation.
-   **Analytics System**: Event-based tracking with server-side sessionization, bot detection, traffic quality filtering, and hourly pre-computed aggregations.
-   **SUMMON Content Engine**: Restructured news content generation with AI Viral Hook Generator.
-   **Scheduled News Update System**: Zero-downtime background updates.
-   **Dynamic Casting System**: Category-based NODE auto-selection for debates.
-   **Global-to-Local Sourcing System**: Multi-region news sourcing with LLM-powered Global Relevance Filter.
-   **User Experience Enhancements**: Smart auto-scroll, session isolation for card clicks, hierarchical question system, duplicate message consolidation, progressive speaker chip activation, and consecutive speaker prevention.
-   **Persona Orchestration**: Dynamic mentioned persona extraction, inline objective summary for new conversations, and "Persona Rampage Direct Injection" for LLM-generated titles and casual speech patterns.
-   **Multi-Language Prompt Template System**: Supports ko/en/ja across all debate prompts with language-neutral output.
-   **Character Name/Title Deduplication**: Prevents redundant display of titles in character names.
-   **Manual Summon Override**: Allows manually summoned personas to participate in debates regardless of their role.
-   **Turn Guarantee System**: Smart retry logic with forced alert messages to ensure minimum turn counts, applied across key debate and search components, including post-processing protection against filters.

### System Design Choices
The project uses PostgreSQL (Neon serverless) with Drizzle ORM. The database schema supports users, agents, conversations, messages, documents, card folders, card layouts, guest sessions, and guest analytics, including document embeddings and structured timeline data.

## External Dependencies
-   **OpenAI API**: GPT-4o, Vision API, `text-embedding-3-large`, DALL-E 3.
-   **Google Gemini API**: Gemini 2.5-pro, 2.5-flash, 2.0-flash, 2.0-flash-lite.
-   **Google Cloud Vertex AI**: Imagen 3 (`imagen-3.0-generate-001`).
-   **Neon Database**: Serverless PostgreSQL hosting.
-   **Replit Auth**: Authentication service.
-   **TypeScript**: Primary development language.
-   **Drizzle ORM / Drizzle Kit**: Database interaction.
-   **Tailwind CSS**: Utility-first CSS framework.
-   **Radix UI**: Accessible UI component library.
-   **Lucide React**: Icon library.
-   **Tesseract OCR**: Scanned document text extraction.
-   **Poppler**: PDF to image conversion.
-   **Sharp**: Image processing library.
-   **ua-parser-js**: User-Agent parsing.
-   **Google News RSS Feeds**: For real-time news integration.
-   **Google Custom Search API**: For search functionalities.
-   **yahoo-finance2**: For real-time market data.