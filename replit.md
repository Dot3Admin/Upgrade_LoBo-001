# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities. Its primary purpose is to provide intelligent, multilingual AI assistance to students and faculty, enhancing education through advanced AI interactions, robust content handling, and a sophisticated RAG system. Key capabilities include real-time chat, advanced document analysis, comprehensive agent management with multi-agent debates and character orchestration, and a "Canon Lock" mode, all delivered via a modern, mobile-first React frontend. The project aims to optimize AI responses, improve user experience, and offer powerful administrative tools and analytics, ultimately fostering advanced AI interaction within a university setting.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

### Work Scope Restriction (중요)
- **기본 작업 대상**: SUMMON/CallNAsk (`/callnask/` 경로, `CallNAskUnified.tsx` 등)
- **별도 요청 없으면 수정 금지**: 
  - 그룹챗 (`/group-chat/` 경로, `GroupChat.tsx` 등)
  - 임베드 모드 (`/embed/` 경로, `EmbedChat.tsx` 등)
- 챗봇 응답 퀄리티 개선, 기능 추가 등 모든 작업은 SUMMON/CallNAsk에만 적용

## System Architecture
### UI/UX Decisions
The frontend uses React 18, TypeScript, and Vite, with Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, and a card-based home layout with customizable grids and drag-and-drop editing, optimized for readability and user experience.

### Technical Implementations
The backend is built with Node.js, Express.js (TypeScript), and Replit Auth. Key features include:
-   **Agent System**: Category-based, multilingual agents with customizability, expertise-based routing, advanced character orchestration for multi-agent debates, and "Canon Lock" for persona enforcement.
-   **Chat Interface**: Supports real-time messaging, document integration, reactions, notifications, and streaming responses with dual LLM provider support.
-   **Document Processing**: AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
-   **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
-   **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection and persona localization.
-   **AI Response Enhancement**: Advanced conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
-   **RAG System with Semantic Search**: Employs embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL, and a One-Shot Adaptive RAG architecture with an Entity Profile database.
-   **CallNAsk System**: Enables anonymous guest access for public agent chats with Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture. Features a "SNL 핑퐁 배틀" debate system.
-   **SUMMON Engines**: Node-based search engine simulating a podcast studio with dynamic orchestration, and a Debate Engine for structured, evidence-based arguments with dynamic stakeholder casting. Features Universal Watch Mode with 30-turn 3-act dramatic structure, role-based orchestration, Strong-Claim Filter, human-like typing indicators, intent tags, anti-repetition logic, external input events, and TRACE_ID debugging. Includes Evidence-Grounded Casting Guard, Structured Casting Logs, and Guarded Casting Contract for evidence-based persona grounding, and Cache Key Enhancement for preventing cache collisions. **V60.5 Three-Block Architecture**: (1) FactPack builds fact catalog from search results, (2) StanceCast extracts 4-6 personas (roles/goals/tones only, no fact invention), (3) Block 3 Dialogue generates 30 turns grounded in FactPack with server-side typing choreography via `generateTypingMeta()` (50ms/char capped at 5s, ±30% jitter, 2-12s range). **V60.8 Session-Based Watch Lease System**: Replaced global SSE client count checks with per-session lease ownership (`guest_${sessionId}` or `user_${userId}` keys). Features include: (1) `activeLeaseBySession` Map with 10-minute TTL auto-cleanup, (2) `issueWatchLease()`/`isLeaseValid()`/`invalidateWatchLease()` helpers for session-scoped Watch job control, (3) lease validation at DB-save and broadcast checkpoints instead of global client count, (4) automatic lease invalidation on reset/new-question via `invalidateWatchLease()`, (5) client cancel via `sendBeacon` (guest) or `fetch keepalive` (authenticated) to ensure reliable cancellation during SPA navigation. This prevents Watch jobs from one session/room affecting another, achieving proper chat room isolation.
-   **Knowledge Pool System**: Hybrid Knowledge Strategy using pre-chat batch search, Progressive Deep Search, and cross-user search result caching.
-   **Citation System**: Perplexity-style inline `[n]` citations (grounded/inferred) with a non-streaming JSON response architecture and a link quality gate.
-   **Localization System**: DB-based localization with API caching.
-   **Market Watcher System**: Real-time global market monitoring for stock debate context.
-   **Gamified Prediction Market (Ghost Wallet System)**: Anonymous betting on news outcomes using virtual currency with dynamic parimutuel odds.
-   **Dynamic Pixel Avatar System**: Admin-managed 64x64 pixel art character creation.
-   **Analytics System**: Event-based tracking with server-side sessionization, bot detection, traffic quality filtering, and hourly pre-computed aggregations.
-   **User Experience Enhancements**: Smart auto-scroll, session isolation for card clicks, hierarchical question system, duplicate message consolidation, progressive speaker chip activation, and consecutive speaker prevention.
-   **Persona Orchestration**: Dynamic mentioned persona extraction, inline objective summary for new conversations, and "Persona Rampage Direct Injection" for LLM-generated titles and casual speech patterns.
-   **Multi-Language Prompt Template System**: Supports ko/en/ja across all debate prompts with language-neutral output.
-   **Turn Guarantee System**: Smart retry logic with forced alert messages to ensure minimum turn counts.
-   **V64.0 Multi-Persona Story Engine**: (1) Dossier caching via `generateDossierId()` using SHA-256 hash of question + top 5 search snippets, with `WATCH_DOSSIER_ID_HOOK` and `WATCH_DOSSIER_ID_WATCH` logging for Hook/Watch phase tracking, (2) Speaker rotation enforcement via `enforceSpeakerRotation()` preventing 2-speaker 3-turn dominance and requiring 5th unique speaker within first 12 turns, (3) Enhanced `TypingMetaV64` with pulse/steady/burst modes, 3-phase tempo waves (Phase 1: quick bursts turns 1-10, Phase 2: longer pauses turns 11-22, Phase 3: jitter peaks turns 23-30), and configurable false-start/overlap-typing probabilities.
-   **V64.1 Strong-Claim Guard**: Complete Dossier interface with `facts` (catalogId mapping), `unknowns`, `timeline`, `allowedEntities` (people/orgs/places/artifacts), `stakeholders`, and `claims` (sideA/sideB). The `generateDossier()` function extracts facts only from searchResults preventing fiction generation. Prompts now use DOSSIER FACTS instead of raw FactPack/fullCatalog. The `validateWatchTurns()` function validates `linkedReceiptIds` against `dossier.facts.catalogId` Set, detects banned patterns (스파이, 비밀, 단짝 etc.), and enforces entity validation against allowedEntities. WATCH_VALIDATE log now includes `invalidCatalogIds` count.
-   **V66.1 Intervention Engine**: Real-time correction system replacing full regeneration. When validation fails, the system inserts FactChecker(C) or Host(F) intervention turns instead of discarding and retrying. **5 Refined Rules**: (1) Speaker Growth: 12턴 내 5인 부족 시 사회자 개입, (2) Evidence Injection: 4턴 주기 팩트 미주입 시 기자 개입, (3) Artifact Tagging: 비트 종료 시 [TIMELINE_UPDATE], [STAKE_MAP] 태그, (4) Depth Escalation: 25턴 이후 법무/PR 비중 증가, (5) Length Floor: 짧은 답변에 근거 문장 추가. **Recovery Templates**: Korean/English templates for fact_correction, unknown_mark, speaker_summon, evidence_inject, depth_escalation scenarios. **Speaker ID Matching**: Role-based keyword matching (C=팩트체커, F=진행자, D=전문가 etc.) against actual speakerList with safe fallback. **Logging**: `[WATCH_RECOVERY]` for intervention generation, `[WATCH_REFINED_RULES]` for rule application, `[WATCH_PIPELINE_APPLIED]` includes intervention count.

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

## V62.1 대화방 격리 회귀 테스트

### 테스트 시나리오 (대화방 섞임 방지)
**시나리오**: A방에서 Watch 진행 중 → Home → 새 질문으로 B방 생성 → B방 메시지 확인 → A방으로 다시 진입

**기대 결과**:
- A에는 A만, B에는 B만 표시
- 409는 정상 (복구 후 200)
- 섞임 0

### 서버 로그 형식 (EMBED_MESSAGES_RESOLVE)
```
[EMBED_MESSAGES_RESOLVE] embedCode=<req> guestToken=<yes/no> guestSessionGc=<id|null> requestedEmbedOwnerGc=<id|null> resolvedGc=<id> mismatch=<true/false> trace=<traceId>
```

### 409 복구 로직
1. 서버가 `EMBED_GROUPCHAT_MISMATCH` 409 반환 시
2. 클라이언트: 세션 갱신 API 1회 호출 → 재시도
3. 재시도도 409면: 홈으로 이동 + 세션 초기화

### DB 정합성 상태 (2026-01-03 확인)
- group_chats: 빈문자열 embed_code 0개 ✅
- guest_sessions: 모두 valid embed_code ✅

## V66.2 SSE forceConnect Fix (2026-01-03)

### 문제
Watch 스크립트가 서버에서 생성되었지만 클라이언트에 전달되지 않는 문제 발생. 원인: CallNAsk 경로에서 SSE 연결이 설정되지 않음.

### 해결책
1. **useSSE.ts**: `forceConnect` 파라미터 추가, `isGuestEmbedPath` 확장 (`/api/embed/`, `/embed/` 포함)
2. **App.tsx**: `isCallNAskOrEmbedPath` 체크 추가, wouter location과 window.location 모두 확인
3. **연결 조건**: `isAuthenticated || isGuestEmbedPath || forceConnect`

### 검증 완료
- 브라우저 로그: `[🎬 WATCH] script received` 확인
- SSE 이벤트 수신 및 chatId 필터링 정상 작동

## V66.3 Watch Broadcast Retry System (2026-01-03)

### 문제
새 대화방 생성 직후 Watch 스크립트 브로드캐스트 시 SSE 클라이언트 연결이 아직 수립되지 않아 스크립트 전달 실패.

### 해결책
**비동기 재시도 로직** (`broadcastWithRetryAsync`):
1. **Fire-and-forget 패턴**: 요청 파이프라인 블로킹 없이 백그라운드에서 재시도
2. **5회 재시도, 1초 간격**: 클라이언트 연결 대기 (총 5초)
3. **successCount 기반 성공 판정**: `broadcastAndGetSuccessCount()` 사용
4. **Stale client 처리**: successCount=0이면 stale로 간주하고 계속 재시도
5. **Auto-cancel 보존**: 재시도 소진 시에만 `broadcastWithEventId()` 호출하여 훅 발동

### 주요 로그
- `[🔄 BROADCAST_RETRY]`: 재시도 시도
- `[✅ BROADCAST_RETRY_SUCCESS]`: 성공적 전달
- `[⚠️ BROADCAST_RETRY_STALE]`: stale client 감지, 재시도 계속
- `[❌ BROADCAST_RETRY_EXHAUSTED]`: 재시도 소진, auto-cancel 발동

### 수정 파일
- `server/broadcast.ts`: `broadcastAndGetSuccessCount()`, `broadcastWithRetryAsync()` 추가
- `server/routes.ts`: 2곳에서 `broadcastWithRetryAsync` 사용 (non-VERDICT v2, VERDICT v2)