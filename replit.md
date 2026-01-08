# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities, offering intelligent, multilingual AI assistance to students and faculty. It features real-time chat, advanced document analysis, and a sophisticated RAG system. Key capabilities include comprehensive agent management with multi-agent debates, character orchestration, and a "Canon Lock" mode, all delivered via a modern, mobile-first React frontend. The project aims to enhance education, optimize AI responses, improve user experience, and provide powerful administrative tools and analytics.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

### Work Scope Restriction
- **Primary work target**: SUMMON/CallNAsk (`/callnask/` path, `CallNAskUnified.tsx`, etc.)
- **Do not modify without explicit request**:
  - Group chat (`/group-chat/` path, `GroupChat.tsx`, etc.)
  - Embed mode (`/embed/` path, `EmbedChat.tsx`, etc.)
- All work, including improving chatbot response quality and adding features, applies only to SUMMON/CallNAsk.

## System Architecture
### UI/UX Decisions
The frontend uses React 18, TypeScript, and Vite, with Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, and a customizable card-based home layout.

### Technical Implementations
The backend is built with Node.js, Express.js (TypeScript), and Replit Auth.
-   **Agent System**: Category-based, multilingual agents with customizability, expertise-based routing, multi-agent debates, and "Canon Lock" for persona enforcement.
-   **Chat Interface**: Supports real-time messaging, document integration, reactions, notifications, and streaming responses with dual LLM provider support.
-   **Document Processing**: AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
-   **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
-   **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection and persona localization.
-   **AI Response Enhancement**: Advanced conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
-   **RAG System with Semantic Search**: Employs embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL, and a One-Shot Adaptive RAG architecture with an Entity Profile database.
-   **CallNAsk System**: Enables anonymous guest access for public agent chats with Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture. Features a "SNL 핑퐁 배틀" debate system.
-   **SUMMON Engines**: Node-based search engine simulating a podcast studio with dynamic orchestration, and a Debate Engine for structured, evidence-based arguments with dynamic stakeholder casting. Features Universal Watch Mode (30-turn, 3-act structure), role-based orchestration, Strong-Claim Filter, anti-repetition logic, and Evidence-Grounded Casting Guard. Includes a Cast Manifest System with strict shape enforcement, fail-fast validation, and Beat Plan synchronized entrances. Supports Real-Name People Enrichment for famous expert suggestions and a Watch Cancellation System for immediate abort during LLM generation. Incorporates One-Shot Scene Generation with Character Isolation, Dossier Filtering, mandatory Stage Direction, and genre-specific turn configurations. **V131.0 Dynamic Turn Count**: User-specified turn count (4-50 range) now properly propagates from frontend slider through backend to LLM prompts. Updated `stakeholderHeader` templates in all languages (ko/en/ja) to use dynamic `${targetTurnCount}` instead of hardcoded 12-15 values. Data flow: frontend `scenarioTargetTurns` → `scenarioContext.targetTurns` → routes.ts `forceMaxTurns` → searchClient.ts `targetTurnCount` → prompt templates. Includes Math.max bounds for valid dramatic act ranges at all turn counts. Features Continuous Flow Enforcement for consistent turn counts and real-time UI synchronization. Implements Complete Character Lockdown (V120.0), bypassing persona replacement and speaker limits for SUMMON scenarios. Refined Director Mode Save Logic prevents "ghost saves" and ensures atomic JSONB updates. Includes Regeneration Sync Guard to prevent race conditions during scene regeneration. Scenario Layout hides debate elements (V118.0). Non-linear Scene Editor supports independent worldview/coreSituation management, dynamic turn counts, and character lockdown. Director's Note integrates a direction engine, casting management, scene direction, and AI recommendations. Features Label Sync & Situation Priority for accurate speaker identification and priority. Scene-based Editing System allows independent Scene objects, focused scene index, and scene navigation. **V124.0 Separation Guard**: Strict separation between stage directions and dialogue - 3rd-person narrative descriptions as direction blocks, user's "core situation" reflected in tone not quotes. **V125.0 Honorifics Freeze**: Relationship-based speech style lockdown prioritizing user-set relationships over job titles, maintaining honorifics and formal/informal register consistency across extended scenes. **V126.0 Scenario Studio Dashboard**: Always-visible scenario fields (TIME/LOCATION/WORLDVIEW/PLOT) with auto-resize textareas, AI suggestion system via `/api/scenario/suggest` that only fills empty fields (preserves user input), typewriter animation effect (25ms/word), and 10-second cooldown. **V127.0 One-Shot Generation (Watch Mode 제거)**: 모든 턴 수(4턴~50턴)를 한 번에 생성하는 One-Shot 방식으로 통일. Watch Mode 완전 비활성화(`skipWatchModeV109 = true`, `skipWatchModeCallNAsk = true`). 턴 수 슬라이더 범위 4-50으로 확장, `forceMaxTurns`가 항상 사용자 지정 값 적용. 홈/뒤로가기 시 모든 시나리오 설정 리셋. **V128.0 UI Reorganization**: Sequential workflow layout (Genre → Characters → Core Situation → TIME/LOCATION/WORLDVIEW/PLOT → Turn Slider). Mobile uses single-column full-width fields with unified text-sm sizing. "빈 필드 AI 채우기" button enabled without genre/character prerequisites (only cooldown/loading gates). "NEXT" button directly submits to chat room when all fields filled (no confirmation modal). Removed duplicate `showScenarioSettings` accordion. **V128.0 Messenger-Style UI**: Scenario mode features messenger-style bubbles with pastel colors per character (8-color palette via `getScenarioPastelColor`), rounded corners (16px radius), hidden citation chips/heart icons/dividers via `hideReactionsAndCitations` prop, auto-generated job titles removed (user-specified names only), stage directions styled with reduced opacity/smaller font, and increased message spacing (space-y-4) for natural chat flow. **V129.0 Left-Right Alternating Layout**: Mobile-optimized chat layout where first speaker (protagonist) aligns right, others align left. Features 80% max-width on mobile for contrast, bubble tails for direction (rounded-br-[4px] for right, rounded-bl-[4px] for left), hidden avatar for protagonist (right-aligned), and center-aligned scene titles (--- Scene N --- patterns). **V130.0 Multi-Character Support**: Intelligent group chat layout for multi-character scenarios with consecutive same speaker detection (hides avatar/name from 2nd bubble onwards for vertical optimization), stage directions in 3+ character conversations rendered as full-width center-aligned blocks (patterns: `(text)`, `*action*`, `[background]`), role-based alignment (first casting = protagonist/right, others = supporting/left), and persona consistency with index map for color/position preservation when new characters are added. **V131.0 Dynamic Turn Count**: User-specified turn count (4-50 range) now properly propagates from frontend slider through backend to LLM prompts. Fixed hardcoded 12-turn limit in `searchClient.ts` (`isSummonScenario ? 12` → `options?.forceMaxTurns || 12`), updated all prompt templates to use dynamic `targetTurnCount`, and removed `GENRE_TURN_CONFIG.maxTurns=15` constraint in `summonDebateEngine.ts`.
-   **Share Page System (V123.2)**: Playback system with animation flicker prevention using `animatedIndicesRef` + `useLayoutEffect` for immediate post-render marking. Uses `justRenderedIndexRef` to track new message during sync phase, then `useLayoutEffect` adds to Set before browser paint - eliminating the 350ms race condition window. Timing: message render (0ms) → useLayoutEffect marks animated (before paint) → scroll (400ms) → next message (500ms). Includes stale closure fix using `visibleCountRef` and `playbackPausedRef`.
-   **Knowledge Pool System**: Hybrid Knowledge Strategy using pre-chat batch search, Progressive Deep Search, and cross-user search result caching. Features Atomic Session Incineration for cache management. Includes Persona Stance Guard and Institutional Persona Alignment to prevent persona inconsistencies. Language Consistency ensures prompts and outputs align with detected query language.
-   **Citation System**: Perplexity-style inline `[n]` citations with a non-streaming JSON response architecture and a link quality gate.
-   **Intervention Engine**: Real-time correction system for inserting FactChecker or Host intervention turns based on validation failures, applying rules for speaker growth, evidence injection, and depth escalation.
-   **Speaker Label Validation**: Comprehensive system to prevent generic speaker labels from LLM hallucination and ensure accurate speaker identification through pre-broadcast validation, unified perspective interfaces, and a two-tier defense mechanism.
-   **Analytics System**: Event-based tracking with server-side sessionization, bot detection, traffic quality filtering, and hourly pre-computed aggregations.
-   **User Experience Enhancements**: Smart auto-scroll, session isolation for card clicks, hierarchical question system, duplicate message consolidation, progressive speaker chip activation, and consecutive speaker prevention.
-   **Persona Orchestration**: Dynamic mentioned persona extraction, inline objective summary for new conversations, and "Persona Rampage Direct Injection" for LLM-generated titles and casual speech patterns.
-   **Multi-Language Prompt Template System**: Supports ko/en/ja across all debate prompts with language-neutral output.
-   **Turn Guarantee System**: Smart retry logic with forced alert messages to ensure minimum turn counts.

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