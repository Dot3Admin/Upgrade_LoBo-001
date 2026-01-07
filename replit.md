# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities. It provides intelligent, multilingual AI assistance to students and faculty through real-time chat, advanced document analysis, and a sophisticated RAG system. Key capabilities include comprehensive agent management with multi-agent debates and character orchestration, and a "Canon Lock" mode, all delivered via a modern, mobile-first React frontend. The project aims to enhance education, optimize AI responses, improve user experience, and offer powerful administrative tools and analytics.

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
-   **SUMMON Engines**: Node-based search engine simulating a podcast studio with dynamic orchestration, and a Debate Engine for structured, evidence-based arguments with dynamic stakeholder casting. Features Universal Watch Mode with a 30-turn 3-act dramatic structure, role-based orchestration, Strong-Claim Filter, and anti-repetition logic. Includes Evidence-Grounded Casting Guard and **Cast Manifest System (V80.0d)** with strict shape enforcement (exactly 2 leads + 0-4 supports), fail-fast validation, Beat Plan synchronized entrances [7,13,19,25], and strong generic name prevention. **V80.3 Real-Name People Enrichment**: DB-backed publicFigureTitles matching + LLM internal knowledge expansion for famous expert suggestion when <5 real-name people detected. **V81.1 Watch Cancellation System**: Shared `watchCancellation.ts` module enabling immediate Watch mode abort during LLM generation via `checkWatchCancellation()` throws, cache cleanup callbacks, and `WatchCancellationError` propagation. **V109.0 One-Shot Scene Generation**: Unified 12-15 turn continuous generation replacing previous 4-turn + Watch Mode split. Features Character Isolation for fanfic/comedy (cast-only, no auto-expert injection), Dossier Filtering for creative genres (citations [n] removed, news as setting material only), mandatory Stage Direction at output start, and GENRE_TURN_CONFIG with per-genre settings (skipWatchMode, skipCitations flags). **V109.2 Continuous Flow Enforcement**: Forces MIN_TURNS=12 in single generateChat call (no 4-turn split), complete Watch Mode skip for SUMMON scenarios, sourcesCatalog/fullCatalog filtering for creative genres (no news sources displayed), and real-time UI progress bar synchronization (0/12 turns) with actual message bubble generation. **V110.2 SUMMON 12-Turn Root Cause Fix**: Identified actual execution path (routes.ts → searchClient.ts:generateDebateScenario), added `forceMaxTurns: 12` option for SUMMON scenarios, implemented `isSummonScenario` flag for dynamic turn count logic, dynamic `MIN_TURNS` (SUMMON=12, regular=4), all prompts updated with conditional turn requirements using template literals `${isSummonScenario ? 12 : 4}`, retry warning prompts use dynamic `${MIN_TURNS}` instead of hardcoded values. **V113.0 Character Lockdown**: Strict character restriction preventing auto-injection of non-cast characters. scenarioContext now includes `characters[]` and `genre` fields. Prompt-level enforcement with explicit allowed character list. "다른 관점" UI section hidden in scenario mode (`!selectedGenre`). Dossier persona purge prevents drama/movie characters from being injected. User-driven summoning only. **V115.2 Director's Note**: Integrated direction engine replacing "Ask" button in scenario mode. Features Casting section (character management with add/remove), Scene Direction section (core situation, TIME, LOCATION, PLOT fields), AI recommendation for auto-generating settings from core situation, and Update vs Continue logic (scene change detection creates "--- Scene N ---" dividers, otherwise appends to current scene). Dynamic character summoning without SUMMON button re-click. **V116.0 Label Sync & Situation Priority**: Enforces exact cast name matching in speaker labels (no generic job titles like "대학교수"), role sync (use "아이돌"/"가수" instead of search-based roles), natural entry stage directions for new characters joining conversations, and Director's Situation Priority (coreSituation takes precedence over PLOT for immediate dialogue direction). **V117.0 Scene-based Editing System**: Independent Scene objects with unique IDs, focusedSceneIndex state for scene selection, Director's Note mode switching (new/edit), scene regeneration on settings update, and Scene Navigation UI with clickable scene markers. **V118.0 Scenario Layout & Persona Lockdown**: Debate background box hidden in scenario mode, first user question bubble removed, citation filtering (`[1]`, `[2]` etc.) via regex, WORLDVIEW field restored in Director's Note, Persona Identity Lockdown forcing casting names over system labels, and Professional Stage Direction blocks at scene starts with TIME/LOCATION display. **V119.0 Backend Character Protection**: Guards added at lines 10196 (fallback replacement), 10282 (3-person limit), and 10600 (2-person filtering) to skip these operations when `isSummonScenario && hasExplicitScenarioCharacters`, ensuring user-specified casting names are never overwritten with generic fallback personas like "주제 전문 교수".
-   **Knowledge Pool System**: Hybrid Knowledge Strategy using pre-chat batch search, Progressive Deep Search, and cross-user search result caching. **V89.5 Atomic Session Incineration**: Complete cache read/write disable (getCachedResults, getOriginalQueryCache, cacheSearchResults, saveOriginalQueryCache all return null), clearAllBackgroundSearchStates purges orphaned search states at session start, poolId format `SESSION_{groupChatId}_{timestamp}_{hash}` with validatePoolIdFormat enforcement. **V90.0 Persona Stance Guard**: Prevents "persona suicide" where LLM makes persona argue against their own interests (e.g., Maduro advocating regime collapse) via Rule 7 prompt injection + post-generation Persona Suicide Detector with reframe patterns. **V90.1 Institutional Persona Alignment**: Rule 7.5 forces organization members to defend their leader's stance, Friendly Fire Guard auto-corrects internal criticism. **V91.0 Language Consistency**: Auto-detects query language (ko/en/ja/zh) via `detectLanguage()` function, fully language-branched prompts (Task/Output Format/Examples) ensuring English queries produce English persona names/dialogues and Korean queries produce Korean outputs.
-   **Citation System**: Perplexity-style inline `[n]` citations (grounded/inferred) with a non-streaming JSON response architecture and a link quality gate.
-   **Intervention Engine (V66.1)**: Real-time correction system that inserts FactChecker or Host intervention turns when validation fails, applying refined rules for speaker growth, evidence injection, artifact tagging, depth escalation, and length floor.
-   **Speaker Label Validation (V67.3.3, V74.0, V75.0c, V77.0, V78.6, V79.0)**: Comprehensive system to prevent generic speaker labels from LLM hallucination and ensure accurate speaker identification throughout the Watch and VERDICT v2 pipelines through pre-broadcast validation, unified perspective interfaces, prompt-based generic name prevention, and a two-tier defense mechanism.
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