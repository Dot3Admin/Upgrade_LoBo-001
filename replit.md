# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities. Its primary purpose is to provide intelligent, multilingual AI assistance to students and faculty, enhancing education through advanced AI interactions, robust content handling, and a sophisticated RAG system. Key capabilities include real-time chat, advanced document analysis, comprehensive agent management with multi-agent debates and character orchestration, and a "Canon Lock" mode, all delivered via a modern, mobile-first React frontend. The project aims to optimize AI responses, improve user experience, and offer powerful administrative tools and analytics, ultimately fostering advanced AI interaction within a university setting.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

## System Architecture
### UI/UX Decisions
The frontend uses React 18, TypeScript, and Vite, with Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, and a card-based home layout with customizable grids and drag-and-drop editing, optimized for readability and user experience.

### Technical Implementations
The backend is built with Node.js, Express.js (TypeScript), and Replit Auth.
Key features include:
-   **Agent System**: Category-based, multilingual agents with customizability, expertise-based routing, advanced character orchestration for multi-agent debates, and "Canon Lock" for persona enforcement.
-   **Chat Interface**: Supports real-time messaging, document integration, reactions, notifications, and streaming responses with dual LLM provider support (OpenAI/Gemini).
-   **Document Processing**: AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
-   **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
-   **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection and persona localization.
-   **AI Response Enhancement**: Advanced conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
-   **RAG System with Semantic Search**: Employs embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL, and a One-Shot Adaptive RAG architecture with an Entity Profile database.
-   **CallNAsk System**: Enables anonymous guest access for public agent chats with Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture. Features **V49.0 "SNL 핑퐁 배틀"** debate system with dual-core architecture:
    - **[ZONE A: The Librarian]**: `discussion_background` field - polite BBC-style news briefing tone (~입니다/~하였습니다) with `[n]` citations at sentence ends. NO Savage Mode filter applied.
    - **[ZONE B: The Ping-Pong Arena]**: `chat_log` dialogue - SNL-level 1-2 Sentence Tiki-Taka structure:
      - **V49.0 Constraints**: MAX 1-2 sentences per turn, 50자 이내!
      - **Rapid-fire exchanges**: 6-8 turns of A→B→A→B alternating 1-2 sentence attacks
      - **Strong slang openers**: "야 이거 실화냐?", "ㅋㅋㅋ 진심?", "어이가 없네", "Bruh", "Wait is this real?"
      - **Quick stabs**: Citation [n] as brief weapon ("9월에 영수증 [3] 뜬 거 잊었어?")
    - **Fact-to-Blade**: Facts used as sarcastic weapons, NOT reports. BAD: "2025년 9월에..." → GOOD: "9월에 영수증 [3] 뜬 거 잊었어?"
    - **Savage Mode Overdrive**: Delete polite endings (~합니다/~해요) → force colloquial (~야/~거든/~냐?)
    - **V49.0 Removed**: `expandShortMessage()` function deleted - short messages (1-2 sentences) are now NORMAL for ping-pong battles!
    - **VulnerabilityBundle**: IntelligenceBrief extracts `failures`, `contradictions`, `mockableQuotes`, `attackAngles` per persona for fact-based roasts.
    - **Full tri-language support**: ko/en/ja system instructions with V49.0 Ping-Pong Battle across all prompts.
    - **Model Settings**: Gemini 2.0 Flash-Lite with temperature 1.0 and BLOCK_NONE safety thresholds for maximum creative savagery.
    - **Prompt Locations**: characterOrchestrator.ts, searchClient.ts (LANGUAGE_TEMPLATES), summonDebateEngine.ts, trinityEngine.ts
-   **SUMMON "Podcast Edition"**: A Node-based Search Engine simulating a podcast studio with dynamic NODE orchestration and evidence-based grounding.
-   **SUMMON Debate Engine**: Features dynamic stakeholder casting, strict A-B-A-B-C turn-taking, system tag removal, and Intelligence Brief-based logical argumentation flow.
-   **SUMMON Phase 2 Data Orchestrator**: Intelligent data integration with cost-defense strategy and enhanced SWR, context-driven SWR, tiered search optimization, and enhanced Intelligence Briefing with fact mapping and persona stance anchoring.
-   **Knowledge Pool System**: Hybrid Knowledge Strategy for debates, utilizing pre-chat batch search, Progressive Deep Search, and agent lifecycle management, with cross-user search result caching.
-   **Perplexity-Style Inline Citations**: Simplified display of "Grounded" (evidence-based) and "Inferred" (AI reasoning) citations.
-   **Citation System**: Non-streaming JSON response architecture with inline `[n]` citations, 8-source limit, and `grounded`/`inferred` classification.
-   **Localization System**: DB-based localization with API caching.
-   **Market Watcher System**: Real-time global market monitoring for stock debate context, fetching data and generating market summaries without LLM cost.
-   **Gamified Prediction Market (Ghost Wallet System)**: Anonymous betting on news outcomes using virtual MANA currency, with dynamic parimutuel odds.
-   **Dynamic Pixel Avatar System**: Admin-managed 64x64 pixel art character creation with a pluggable image provider architecture.
-   **Analytics System**: Event-based tracking with server-side sessionization, bot detection, traffic quality filtering, and hourly pre-computed aggregations.
-   **SUMMON Content Engine**: Restructured news content generation with master `NEWS_CONFIG` and AI Viral Hook Generator.
-   **Scheduled News Update System**: Zero-downtime background updates using `node-cron`.
-   **Dynamic Casting System**: Category-based NODE auto-selection for provoker debates.
-   **Global-to-Local Sourcing System**: Multi-region news sourcing with LLM-powered Global Relevance Filter and Global-to-Local Translation.
-   **Smart Auto-Scroll Control**: Intelligent scroll management for chat UX.
-   **Session Isolation for Card Clicks**: Prevents conversation mixing by resetting session state for new questions.
-   **Hierarchical Question System**: DB-stored sub-questions for specific news cards.
-   **Duplicate Message Consolidation**: Server-side handling of anchor teasers to prevent redundant LLM generation.
-   **Progressive Speaker Chip Activation**: Click-based activation system for inactive speaker chips.
-   **Consecutive Speaker Prevention**: Dual-layer enforcement to ensure diverse speaker participation.
-   **Language-Aware Debate Cache**: Debate cache includes `languageCode` to prevent cross-language contamination.
-   **MessageSummonDial 2D Radial Explosion**: Per-message persona summoning via a 2D radial explosion interface with V35.0 mathematical perfect distribution (θ = i/n × 360°, R_min = 300px dynamic radius based on participant count).
-   **Dynamic Mentioned Persona Extraction**: Automatically extracts person names mentioned in dialogue text (e.g., "기안84") and adds them to the persona pool for summoning. Uses regex patterns for Korean (2-4 char + optional numbers) and English names, with context-based stance inference.
-   **Inline Objective Summary**: For new conversations, generates two opposing personas with an objective summary displayed inline before the first AI response.
-   **V32.4 Persona Rampage Direct Injection**: LLM-generated click-bait titles pass through unchanged (no generic role overwriting). Savage Mode transformation converts formal Korean (~습니다/습니까) to casual speech patterns with comprehensive irregular verb mappings (ㅂ/ㄷ/ㅅ/르 불규칙).
-   **V38.0 Multi-Language Prompt Template System**: Language-neutral output with `LANGUAGE_TEMPLATES` object and `getLanguageTemplates(languageCode)` helper for ko/en/ja support across all debate prompts.
-   **V38.2 Character Name/Title Deduplication**: Case-insensitive comparison prevents duplicate display when title is already included in compound character names (e.g., "박나래씨의 전 매니저" + "전 매니저" → title hidden). Null-safe guards on both server and client sides.
-   **V55.0 Manual Summon Override**: Host/anchor role restrictions removed - manually summoned personas (via 인물 소환 feature) can now participate in debates regardless of their role type (진행자, 앵커, MC, 기자, etc.). All speakers are allowed when summoned manually.
-   **V54.0 Turn Guarantee System** (Upgraded from V50.0): 
    - **Smart Retry Logic**: Maximum 3 retries with escalating forced alert messages when turn count < 4
    - **Forced Alert Messages**: Multi-language (ko/en) system alerts prepended to prompt on retry: "🚨 SYSTEM ALERT - CRITICAL FAILURE 🚨"
    - **Unified Enforcement**: Applied to both `searchClient.ts` and `summonDebateEngine.ts` to block all bypass paths
    - **Graceful Degradation**: Returns `createFallbackResult()` after all retries exhausted
    - **Log Tags**: `[🔄 V54.0]`, `[✅ V54.0]`, `[⚠️ V54.0]`, `[❌ V54.0]`
    - **Minimum 5 Perspectives**: Search result-based persona extraction when suggestionChips < 5.
    - **Citation Fallback**: CitationContent uses `conversationSources` (from sourcesCatalog) when `message.sources` is empty, ensuring inline `[n]` citations remain clickable.
    - **Post-Processing Protection (V54.0)**: All filters (V10.7 protagonist filter, V49.0 consecutive speaker guard) now check if result would have < 4 turns. If so, original turns are preserved instead of applying the filter. Affects `searchClient.ts` and `routes.ts`.

### 🗺️ Engine Routing Map (재발 방지용)
**코드 수정 전 반드시 확인!** 어떤 기능이 어떤 엔진을 사용하는지:

| 기능 | 실제 사용 파일 | 설명 |
|------|---------------|------|
| **CallNAsk 직접 질문** | `server/routes.ts` → `server/search/searchClient.ts` | 사용자 자유 질문 처리 |
| **CallNAsk 뉴스카드/추천질문** | `server/routes.ts` → `server/search/searchClient.ts` | 카드 클릭 시 토론 생성 |
| **CallNAsk 턴 기반 시나리오** | `server/turnBasedScenario.ts` | 멀티 에이전트 턴 기반 대화 |
| **SUMMON 토론 (뉴스 카드)** | `server/services/summonDebateEngine.ts` | 검색 기반 토론 생성 |
| **Trinity 시나리오** | `server/trinityEngine.ts` | 완전 대본 생성 |
| **캐릭터 오케스트레이션** | `server/services/characterOrchestrator.ts` | 주식 토론 대본 |
| **검색 클라이언트** | `server/search/searchClient.ts` | 검색 + 응답 생성 |
| **정치인 필터 (Step 111)** | `server/routes.ts:7968` | 주식/금융 토픽에서 정치인 필터링 (정치 질문은 필터 스킵) |

### 🏓 V49.0 연속 발언 방지 가드 적용 현황
**공유 유틸리티**: `server/utils/v49PingPongGuard.ts` - `enforcePingPongTurns()` 함수

| 파일 | 적용 위치 | 로그 태그 |
|------|----------|----------|
| `server/routes.ts` | Step 111 필터 후 | `[🏓 V49.0 ROUTES]` |
| `server/search/searchClient.ts` | VERDICT v4.0 검증 후 | `[🏓 V49.0 SEARCH]` |
| `server/services/summonDebateEngine.ts` | V46 검증 후 | `[🏓 V49.0 SUMMON]` |
| `server/services/characterOrchestrator.ts` | dialogue 변환 후 (2곳) | `[🏓 V49.0 ORCH]`, `[🏓 V49.0 CAT]` |
| `server/turnBasedScenario.ts` | 자체 구현 | `enforceV49CharLimit()` |

⚠️ **주의**: 화면에서 보이는 대화가 어디서 생성되는지 **로그로 확인 후** 수정할 것!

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