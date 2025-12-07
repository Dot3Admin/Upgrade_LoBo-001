# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities, providing intelligent, multilingual assistance to students and faculty. Its purpose is to offer a seamless, personalized AI experience through a modern, mobile-first React frontend. Key capabilities include real-time chat, advanced document analysis, comprehensive agent management, dynamic multi-agent debates with character orchestration, and a "Canon Lock" mode for stringent responses. LoBo aims to enhance the educational experience through advanced AI interactions and robust content handling, including a sophisticated RAG system and multi-modal expressive avatars.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

## System Architecture
### UI/UX Decisions
The frontend, built with React 18, TypeScript, and Vite, uses Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, and a card-based home layout with 3D flip animations, customizable grids, and drag-and-drop editing.

### Technical Implementations
The backend uses Node.js with Express.js (TypeScript) and Replit Auth for session-based authentication. Core features include:
-   **Agent System**: Category-based, multilingual agents with custom icons/colors, expertise-based routing, advanced character orchestration for multi-agent debates, and a "Canon Lock" mode with persona enforcement.
-   **Chat Interface**: Real-time messaging, document integration, reactions, notifications, streaming responses, and dual LLM provider support (OpenAI/Gemini).
-   **Document Processing**: AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
-   **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
-   **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection.
-   **AI Response Enhancement**: Advanced conversational diversity, context-aware personalization, and robust handling of multi-turn conversations with duplicate response prevention and caching.
-   **RAG System with Semantic Search**: Utilizes embedding-based vector search (OpenAI `text-embedding-3-large` with PostgreSQL `pgvector`), hybrid search, multilingual query support, and token optimization. Features a **Smart TTL (Living Knowledge Base)** for automatic freshness management of Google Search results using Gemini 2.5 Flash, and a **One-Shot Adaptive RAG** architecture for cost reduction, incorporating an Entity Profile database and adaptive TTL. Includes per-turn source filtering with a scoring-based relevance matching system for inline citations.
-   **Token Optimization Engine**: Intelligent conversation history compression, dynamic context adjustment, and optimized system prompts.
-   **Hybrid Search and Dialog State Management**: Two-tier query strategy for accurate source retrieval and centralized dialog state management.
-   **CallNAsk System**: Anonymous guest access for public agent chats with Gemini-powered character auto-generation, 3-stage fallback for answer retrieval (LLM knowledge, DB cache, Google Search), and comprehensive guest tracking. Employs an **Agentic RAG Architecture** (Reasoning → Search → Filter) with Chain-of-Thought for query generation and a **Parallel Execution Pipeline** for latency reduction.
-   **AI Character Recommendation**: Multi-language recommendations based on Era/Reality × Perspective/Stance × Role/Position, including "Ordinary Person Characters" across a 4-level maturity system.
-   **Descriptive Persona Architecture**: Preserves character authenticity using priority hierarchies, prohibited phrases, and tone audit logging.
-   **Dynamic Dialogue Template v3**: Advanced conversational rhythm and emotional connectivity for multi-character debates.
-   **Scenario-Based Turn Management**: Combines static relationship matrices with dynamic scenario summaries to enhance multi-agent conversations.
-   **Multi-modal Expressive Avatar System v2**: Dynamic character emotion avatars displayed with chat messages, supporting 16 distinct emotions. Uses **Google Cloud Vertex AI Imagen 3** (`imagen-3.0-generate-001`) with DALL-E 3 fallback, generating 4x4 grids of emotion avatars in a satirical caricature style.
-   **Instant Insight Architecture v2.0 "Step 21"**: Universal Domain-Agnostic Dynamic Extraction system for key metrics and architects from search results, using frequency-based prioritization and dynamic injection into answers.
-   **SUMMON v6.0 "Podcast Edition"** (formerly VERDICT): Rebranded debate system with tagline "DON'T SEARCH". Upgraded framing for multi-agent debates simulating a podcast studio with first-person "I" perspective. Enforces "Facts are Sacred, Style is Free" and "Podcast-Style Interaction" rules, with dynamic date injection, evidence-based character casting, and a "Key Metric → Architect → Conflict" chain of thought. Minimum 8 turns enforced with structured flow. Features a **Dynamic Anchor Teaser (Step 35)** for sub-8-second initial responses using Gemini 2.0-flash-lite, followed by full SUMMON generation.
-   **Persona Localization (Step 36)**: Ensures cultural and linguistic authenticity for figures (e.g., Korean figures use Korean catchphrases).
-   **Phase 1 Fast Response Fix (Step 38)**: Critical fix for Phase 1 anchor teaser, removing Google Search Grounding to prevent delays and topic drift, focusing on question-based analysis.
-   **UI/UX Polish: Charismatic Host (Step 39)**: Refactored Phase 1 prompt to use a charismatic debate host persona, employing a "Bridge Technique" to frame conflicts and varying opening phrases.
-   **Loading State and Timeout Management**: Frontend waiting timeout extended to 180 seconds with improved loading UX and reliable termination of loading spinners using server-side ID-based comparison.
-   **Real-Time Token Streaming (Step 43)**: SSE-based streaming for live broadcast experience using cumulative text chunks with monotonic update guards and unique negative IDs per debate turn.
-   **Embedded Suggestion Chips (Step 46)**: Context-preserving speaker recommendations generated directly within the VERDICT debate response JSON output, eliminating separate API calls.
-   **Google News Integration (Step 47)**: Real-time news discovery for SUMMON debates with 9 category tabs, fetching from Google News RSS feeds with caching and scheduled updates. Supports "Fast Mode" for initial cache.
-   **SUMMON Context-Aware News Ingestion (Step 52)**: AI-powered news classification integrated into `googleNewsService.ts` using Gemini 2.0-flash-lite (with gemini-1.5-flash fallback). Classifies news as "conflict" (A vs B debates) or "insight" (trend/event questions) via `enrichNewsWithVerdictMetadata()`. Extended `news_cache` table with `titleType`, `sideA`, `sideB`, `insightContext` columns. Conflict items use "주제: A vs B?" format with cyan UI; insight items use question format with amber UI. Legacy data backfill ensures backward compatibility.
-   **Knowledge Pool System (Step 51)**: Hybrid Knowledge Strategy foundation for VERDICT debates, using pre-chat batch search to build a knowledge base, turn-count tracking for Fast/Deep Search Modes, and agent lifecycle management (repetition detection, cooldown, deactivation). Features **Progressive Deep Search v2.0** with:
    - **Exponential Search Intervals**: Triggers at 2, 6, 14, 30 turns (2→+4→+8→+16...)
    - **Horizontal Expansion**: Searches for related organizations, opposing views, and expert opinions
    - **Vertical Expansion**: Searches for root causes, historical background, and statistical data
    - **Scaling Volume**: Increases search results with each iteration (8→12→16→20)
    - **Perspective Mining**: Automatically extracts new debate characters from search results (academics, lawyers, politicians, organizations) and injects them into ongoing debates
    - **Expand-Speaker Deep Search Integration**: Speaker expansion requests now trigger Deep Search, poolId flows from scenario response → frontend state → expand-speaker request for continuous knowledge expansion
-   **Sponsor Character Injection Removal (Step 51)**: Removed forced injection of irrelevant brand characters, casting based purely on topic relevance.
-   **Two-Phase Loading Fix (Step 51)**: Correctly waits for Phase 2 debate turns, preventing premature loading termination after Phase 1.
-   **Perplexity-Style Inline Citations**: Simplified display below message content with `CitationContent` and `CitationBadge` components, showing source details in popovers.
-   **Dynamic Title Strategy (Step 53)**: AI-powered headline transformation using Gemini 2.0-flash-lite. Converts raw Google News RSS headlines into engaging SUMMON-style titles. Two formats: **Conflict** uses "[Side A] vs [Side B]: [핵심 질문]?" and **Insight** uses "[키워드]: [통찰 질문]?". Features two-phase initialization: fast mode for immediate display, followed by background LLM enrichment for AI-generated titles. Titles are stored in `news_cache.transformed_title` column for persistence across restarts.
-   **UI Improvements (Step 54)**: Search bar repositioned to top of page on both landing and chat views. Chat view removes service title while keeping home button for navigation. Brighter text colors for user questions (cyan-300) and AI responses (slate-200) in dark mode. Citation badges made less prominent with subdued styling.
-   **Intent-Based Casting Guardrails (Step 55)**: Context-aware character casting to prevent "Context Hijacking" where politicians were incorrectly cast for pure science topics. Features:
    - **Intent Classification**: Detects query type (Pure Technical / Science+Policy / Social/Ethics) and routes to appropriate cast
    - **Domain Strictness Rule**: Pure science queries → Scientists only (politicians banned)
    - **Search Noise Filtering**: Ignores political side-effects (e.g., "R&D Budget" articles) in technical queries
    - **Technical Expertise Validation**: Verifies each character can discuss the core question before finalizing
    - **Stakeholder Mandate**: Requires citizen representatives for social impact topics (taxes, housing, education)
-   **Preemptive Background Search (Step 56)**: Zero-wait Deep Search architecture that eliminates 15-second user delays. Features:
    - **Immediate Background Trigger**: Starts 2nd Deep Search immediately after Phase 2 completion (turn 1)
    - **Halfway Trigger Logic**: Preemptively starts next search when current turn reaches halfway to next trigger interval
    - **Trigger Pattern**: Original triggers at 2→6→14→30, preemptive starts at 1→3→9→22 (halfway points)
    - **Promise.allSettled**: Uses partial results approach instead of all-or-nothing timeout, allowing recovery from individual query failures
    - **Failed Search Retry**: Automatically retries failed background searches on next request
    - **Preloaded Results Cache**: Stores completed search results for instant retrieval when user asks follow-up questions
-   **Context-Aware Follow-up UX (Step 57)**: Enhanced chat interface for follow-up questions. Features:
    - **Differentiated Input Placeholders**: Landing page shows "토론 주제를 입력하세요..." while chat view shows "현재 주제를 심화하거나 확장할 추가 질문..."
    - **No Characters Available Messaging**: When AI fails to cast relevant characters, shows toast "이 질문과 관련해 소환할 인물이 없습니다"
    - **Character Declined Messaging**: For character-related errors, shows toast "해당 인물이 소환에 응하지 않았습니다"
    - **Graceful Error Recovery**: Properly resets loading state on failure to allow immediate retry

### System Design Choices
The database uses PostgreSQL (Neon serverless) with Drizzle ORM. The schema supports users, agents, conversations, messages, documents, card folders, card layouts, guest sessions, and guest analytics, including document embeddings. Structured Timeline Data is stored in a `timeline_data` (JSONB) field.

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