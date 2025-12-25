# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system for Korean universities, providing intelligent, multilingual AI assistance to students and faculty. It aims to enhance education through advanced AI interactions, robust content handling, and a sophisticated RAG system. Key capabilities include real-time chat, advanced document analysis, comprehensive agent management, dynamic multi-agent debates with character orchestration, and a "Canon Lock" mode, all delivered via a modern, mobile-first React frontend. The project focuses on optimizing AI responses, improving user experience, and offering powerful administrative tools and analytics.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

## System Architecture
### UI/UX Decisions
The frontend uses React 18, TypeScript, and Vite, with Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, a card-based home layout with customizable grids and drag-and-drop editing, optimized for readability and user experience.

### Technical Implementations
The backend is built with Node.js, Express.js (TypeScript), and Replit Auth.
Key features include:
-   **Agent System**: Category-based, multilingual agents with customizability, expertise-based routing, advanced character orchestration for multi-agent debates, and "Canon Lock" for persona enforcement. Includes a Descriptive Persona Architecture.
-   **Chat Interface**: Supports real-time messaging, document integration, reactions, notifications, and streaming responses with dual LLM provider support (OpenAI/Gemini).
-   **Document Processing**: AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
-   **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
-   **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection and persona localization.
-   **AI Response Enhancement**: Advanced conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
-   **RAG System with Semantic Search**: Employs embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL, and a One-Shot Adaptive RAG architecture with Entity Profile database.
-   **CallNAsk System**: Enables anonymous guest access for public agent chats with Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture.
-   **SUMMON "Podcast Edition"**: A Node-based Search Engine simulating a podcast studio with dynamic NODE orchestration, evidence-based grounding, and analytics tracking. Uses NODE/ASPECT terminology where NODE is a data connection point (not a character) and ASPECT is the interpretive lens.
-   **Knowledge Pool System**: Hybrid Knowledge Strategy for debates, utilizing pre-chat batch search, Progressive Deep Search, and agent lifecycle management.
-   **Persistent Shared Knowledge Pool**: Cross-user search result caching with PostgreSQL, SHA256 query hashing, TTL-based expiration, and Stale-While-Revalidate pattern.
-   **Perplexity-Style Inline Citations**: Simplified display of "Grounded" (evidence-based) and "Inferred" (AI reasoning) citations.
-   **Streaming Architecture**: Native streaming using Gemini's `generateContentStream` with `|||` delimiter protocol for fast Time To First Token (TTFT).
-   **Localization System**: DB-based localization (PostgreSQL `translations` table) with API caching.
-   **Performance Optimization**: Replaced Vertex AI Grounding with Google Custom Search API for latency reduction.
-   **Market Watcher System**: Real-time global market monitoring for stock debate context, fetching data every 10 minutes using `yahoo-finance2`. Generates market summaries without LLM cost.
-   **Market Anomaly Cache Bypass**: Intelligent cache invalidation for critical stock movements, detecting surges or inverse market behavior.
-   **Gamified Prediction Market (Ghost Wallet System)**: Anonymous betting on news outcomes using virtual MANA currency, with 6 betting types, dynamic parimutuel odds, and tier progression.
-   **Dynamic Pixel Avatar System**: Admin-managed 64x64 pixel art character creation with a pluggable image provider architecture (DALL-E 3, GPT-image-1, MockProvider) and Sharp-based pixelization.
-   **SUMMON Analytics Dashboard**: Comprehensive user engagement tracking with PostgreSQL (`summon_analytics`, `summon_sessions` tables).
-   **Analytics v2 System**: Event-based tracking with server-side sessionization (30min inactivity timeout), bot detection via evidence-based risk flags (bot_ua, too_fast, datacenter_city), traffic quality filtering (engaged_human/human/all_traffic/bot_suspicious), hand icon funnel tracking (hand_shown → hand_click → suggested_submit with SHA-256 question hashing), and hourly pre-computed aggregations.
-   **Enhanced RSS News Card Quality**: Improved news card generation with RSS descriptions, category-based templates, and `verdictQuestion` generation for chatbots.
-   **SUMMON Content Engine v2.0 "The Big 5"**: Restructured with master `NEWS_CONFIG` object and FIXED/DYNAMIC source types for various news categories.
-   **AI Viral Hook Generator**: Uses Gemini 2.0 Flash Lite to transform RSS titles into provocative Korean hooks.
-   **Scheduled News Update System**: Zero-downtime background updates twice daily, using a `liveNewsData` global variable for atomic swaps and `node-cron`.
-   **Live News DB Cache (Cold Start Support)**: Persists `liveNewsData` to PostgreSQL for instant availability on production cold starts, using a Stale-While-Revalidate pattern.
-   **Category Content Filtering**: `excludeKeywords` in `NEWS_CONFIG` filters off-topic articles.
-   **News Card Snapshot System**: Preserves original news card context for shared conversation rooms, storing full news card data in `groupChats` table.
-   **Dynamic Casting System (Step 8)**: Category-based NODE auto-selection for provoker debates. Five NODE pools (POLITICS, ECONOMY, ENTERTAINMENT, SOCIETY, TECH) with distinct data profiles. SOCIETY fallback prevents political NODEs from appearing in entertainment topics. Features keyword-based category inference, wildcard observer injection, and NODE-specific sample phrases for authentic dialogue.
-   **Global-to-Local Sourcing System (Step 9)**: Multi-region news sourcing from both Korea (KR) and US, with 60:40 domestic/global ratio. Features LLM-powered Global Relevance Filter that rejects US-local content (NFL, local politics) while accepting globally relevant topics (Nvidia, Tesla, Trump). Includes Global-to-Local Translation that reframes English topics from Korean perspective (e.g., "서학개미 비상!" for stock drops). Visual badges (🇺🇸, 🌎) mark global content.
-   **Smart Auto-Scroll Control (Step 204)**: Intelligent scroll management for chat UX. Auto-scrolls during question submission and until first AI response arrives, then stops to let users read. Uses ID-based latch detection distinguishing AI responses from user echo messages. Features RAF-based programmatic scroll guard with proper cleanup in both success and error paths. Resets on new question submission.
-   **Session Isolation for Card Clicks (Step 205)**: Prevents conversation mixing when users click different news cards consecutively. Features `resetSessionForNewQuestion()` helper that clears session state (chatSessionId, sessionStartTime, displayedMessages) before starting a new conversation. Applied to StockArenaCarousel card clicks and stock search result clicks. Ensures each news topic gets a clean conversation thread.
-   **Hierarchical Question System**: DB-stored sub-questions (`sub_questions` column in `news_cards` table) for QUESTIONS category cards. When a news card with DB subQuestions is clicked, they're stored in sessionStorage and displayed as suggested questions instead of AI-generated ones. Falls back to AI suggestions for cards without DB questions. Supports all news categories with consistent snake_case → camelCase transformation in API.
-   **Duplicate Message Consolidation (Step 209)**: Unified server-side anchor teaser handling to prevent duplicate background summary display. Server routes.ts uses DB background summary (insightContext/summary/briefingA/briefingB) directly from newsCardSnapshot for anchor teaser, skipping LLM generation when available. If news card first turn has no DB summary, anchor teaser is completely skipped to prevent LLM from repeating user question. Client-side context briefing removed to eliminate redundancy.
-   **Progressive Speaker Chip Activation (Step 210)**: Click-based activation system for inactive speaker chips. First click attempts response with existing data, second click triggers Google Custom Search for speaker-related evidence. If data found, speaker activates and responds; if not, proxy character ("AI 분석가 (name 관점)") provides AI inference response with badge. Features `/api/speaker-search` endpoint for on-demand evidence retrieval, `searchedEvidence`/`useProxyCharacter` parameters for expand-speaker API, per-speaker click count tracking, and dynamically activated speaker state with green checkmark badges.
-   **Consecutive Speaker Prevention (Step 211)**: Dual-layer enforcement to prevent same character from speaking multiple times consecutively in multi-agent debates. Prompt-level rules instruct LLM to alternate speakers and ensure diverse participation. Server-side post-processing in `generateDebateScenarioStream` filters out any consecutive turns by the same speaker, ensuring rotation even if LLM ignores prompt instructions. Features logging for monitoring filtered turns.
-   **Message Metadata Cleanup (Step 212)**: Server-side extraction of clean content from news card metadata. When insightContext contains structured metadata (Target_Entity, News_Summary, Verdict_Question), the server extracts only the relevant portions for display. User messages show only Verdict_Question (the core debate question), while anchor teasers display only News_Summary (the background context). Falls back to title extraction when specific sections are not found. Prevents raw metadata from appearing in chat UI.
-   **Language-Aware Debate Cache (Step 214)**: Fixed critical bug where cached debates were returned regardless of language. Debate cache now includes `languageCode` in the cache key hash (SHA-256), ensuring Korean debates are not returned for English requests and vice versa. Updated `debateCacheService.get()` and `debateCacheService.save()` methods to accept `languageCode` parameter. Cache key format: `questionHash + ':' + languageCode.toLowerCase()`. Prevents cross-language cache contamination.
-   **MessageSummonDial 2D Radial Explosion (Step 221)**: Per-message persona summoning via 2D radial explosion interface. Features circular radial layout (ORBIT_RADIUS=110px) with personas exploding outward from center using spring animations (stiffness:300, damping:25). Color-coded capsules by stance: Hostile (orange #FF6B35), Friendly (green #22C55E), Neutral (gray #4B5563), User (black bg + white border). Center button: "Write opinion on this". Includes drag-to-rotate orbital interaction, viewport boundary auto-correction via menuOffset state, X close button with 180° rotation morph. Inline loading indicator (InlineSummoningIndicator) shows "[PersonaName] 소환 중..." with pulsing orb and "※ AI Simulated Perspective" legal disclaimer at fixed bottom position. No full-screen overlay - menu floats inline near target message using absolute positioning. SummonFAB component provides MessageCircleQuestion ↔ X icon morphing via AnimatePresence.
-   **Inline Objective Summary (Step 225)**: For new conversations (no AI responses yet), generates exactly 2 opposing personas (protagonist + antagonist) with objective summary (150 chars max) displayed inline in chat timeline. Summary card renders within message list at `firstAiMessageIndex` position (before first AI response, after user question), not fixed at top. Uses `[OBJECTIVE_SUMMARY]...[/OBJECTIVE_SUMMARY]` tag extraction from LLM output. Server broadcasts summary as 'objective_summary' SSE event. `isInitialDebateEarly` flag bypasses cache for initial debates. Full 10-12 persona generation happens in speakers API, but only 2 initial speakers respond with `targetTurnCount=2`.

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