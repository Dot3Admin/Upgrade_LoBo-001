# LoBo - University AI Chatbot System

## Overview
LoBo is a Korean university AI chatbot system providing intelligent assistance to students and faculty. It features a modern, mobile-first React frontend with real-time chat, document analysis, and comprehensive agent management. Built as a full-stack TypeScript application, LoBo aims to provide seamless multilingual support, advanced document handling, and personalized AI interactions for an enhanced educational experience. Key capabilities include advanced character orchestration for dynamic multi-agent debates, a "Canon Lock" mode for theologically strict responses, and an intuitive card-based home layout for navigation.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

## System Architecture
### Frontend
-   **Framework**: React 18 with TypeScript, Vite.
-   **UI Toolkit**: Radix UI components styled with Tailwind CSS for responsive, mobile-first design.
-   **UI/UX Decisions**: Apple Messages-inspired chat UI, clean flat design for login and admin interfaces, adaptive color scheme, standardized modals, consistent button styling. Card-based home layout with Windows Phone Live Tile aesthetic, 3D flip animations, real-time message previews, customizable grid-based layouts, folder organization, shortcut cards, and drag-and-drop editing with icon and color customization.

### Backend
-   **Runtime**: Node.js with Express.js (TypeScript, ES modules).
-   **Authentication**: Replit Auth with session-based authentication.
-   **File Processing**: Multer for file uploads (TXT, DOC, DOCX, PPT, PPTX, PDF). Tesseract OCR for scanned document text extraction.
-   **Core Features**:
    -   **Agent System**: Category-based agents with custom icons/colors, multilingual support, and expertise-based @mention routing, supporting advanced character orchestration for dynamic multi-agent debates, and a "Canon Lock" mode. Persona system includes knowledge domain enforcement (knowledgeDomain field) to ensure characters refuse out-of-scope questions while maintaining their speech style and perspective. LLM prompt-based approach guides characters to express subjective opinions only within their declared expertise.
    -   **Chat Interface**: Real-time messaging, document integration, message reactions, notifications, and streaming responses. Supports 1:1 and group chats. Dual LLM provider support (OpenAI/Gemini) with per-room configuration.
    -   **Document Processing**: AI summarization, key point extraction, full-text indexing, and agent-linked contextual responses. OCR support for scanned PDFs.
    -   **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
    -   **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection.
    -   **AI Response Enhancement**: Advanced conversational diversity, context-aware personalized interactions, and robust handling of incomplete responses, including a multi-turn conversation system with duplicate response prevention and caching.
    -   **RAG System with Semantic Search**: Embedding-based vector search using OpenAI `text-embedding-3-large` with PostgreSQL `pgvector` extension. Features hybrid search (keyword + semantic similarity), multilingual query support, and token optimization. **Smart TTL (Living Knowledge Base)**: Automatic freshness management for auto-documented Google Search results using LLM-powered content analysis. Gemini 2.5 Flash extracts event dates and categorizes content (static_fact/dynamic_news/opinion/volatile) to assign intelligent expiration dates. Two-tier TTL strategy: date-first (explicit event dates + 1 day) with category-based fallback (365d/14d/30d/1d/7d). Double-layer expiry filtering at both document and chunk levels prevents stale information from surfacing in RAG queries. **One-Shot Adaptive RAG (2024-11-24)**: Production-ready architecture achieving 50%+ cost reduction through single-LLM-call workflow. Executes Cache → Entity DB → Search → Generate → Save pipeline with: (1) Entity Profile database for person/organization data assetization - stores bio summaries, tags, and volatility to eliminate redundant searches; (2) Adaptive TTL system with volatility-based expiration (HIGH: 6h, MEDIUM: 3d, LOW: 14d) for intelligent cache management; (3) Unified `generateUltimateResponse()` function producing all outputs in one shot - main answer (persona-based), perspectives (3-4 dialogue scenarios), entity info (DB storage), and volatility classification using Chain-of-Thought reasoning; (4) Code-level date filtering (2023+ for recent queries) with fallback safety to prevent empty results; (5) Uses stable gemini-1.5-flash-001 model (configurable via `ONE_SHOT_RAG_MODEL` env var, temperature 0.2) with BLOCK_NONE safety settings; (6) **Citation preservation**: searchResults field in UltimateResponse ensures reference panel displays sources; (7) **Graceful degradation**: automatic fallback to legacy parallel processing system on failure with proper error handling; (8) **Empty state handling**: UI guards ensure perspectives fallback to trending topics when none generated. Benefits: 1 search + 1 LLM call (vs. previous 1 search + 2 LLM calls), automatic knowledge base growth through entity accumulation, accurate temporal disambiguation ("3rd election" → "2024"), and maintained citation integrity for trust/compliance. Available via `executeOneShotAdaptiveRAG()` in `server/search/searchClient.ts` for CallNAsk mode only.
    -   **Token Optimization Engine**: Intelligent conversation history compression, dynamic context adjustment, and optimized system prompts to reduce API costs.
    -   **Hybrid Search and Dialog State Management**: A two-tier query strategy for accurate source retrieval for stylized agent responses and centralized management of dialog state for improved real-time source search.
    -   **CallNAsk System**: Anonymous guest access system for public agent chats with Gemini-powered character auto-generation, disambiguation, and duplicate prevention. Features a 3-stage fallback system for answer retrieval (LLM knowledge, DB cache, Google Search with LLM classification and smart caching based on volatility). Template mode creates a new chat room per session with comprehensive guest tracking (IP, device, browser, OS, timezone, screen resolution, referrer, network latency) and analytics event logging (session_created, character_added, character_removed, character_deleted, message_sent, error_occurred). Real-time session metrics automatically track total messages, average message length, activity time, conversation turns, character switches, and error counts. Template cloning system uses `isCallnaskTemplate` boolean flag for reliable template identification, supporting independent room creation for each user/guest with 24-hour clone visibility filtering. **Agentic RAG Architecture (Reasoning → Search → Filter)**: Complete redesign using Chain-of-Thought (CoT) pattern where LLM first outputs `reasoning` field explaining its thought process, then generates queries with absolute terms (e.g., "3rd election" → "2024"). Uses stable gemini-1.5-flash model with BLOCK_NONE safety settings and temperature 0.2 for consistency. Date-aware filtering with fallback safety net: filters 2023+ articles for "recent/current/latest" queries, but reverts to original results if filtered set is empty (prevents returning zero results). **Parallel Execution Pipeline**: Main answer generation and perspective extraction run simultaneously using Promise.allSettled, reducing latency from 40s to ~15-20s with independent error handling (perspective failure doesn't block main answer). Perspective search results cached in first message's sources field for frontend reuse, eliminating duplicate Google Search API calls. **Debate-Style Chat Interface**: Interactive perspective-based debate system where persona buttons trigger 1st-person conversational replies via `/api/generate/perspective-reply` using Gemini 2.5-flash with role-playing prompts (HarmBlockThreshold.BLOCK_NONE for sensitive topics). Replies appear as chat bubbles with color-coded borders and quote indicators (↳), creating a messenger-like debate experience.
    -   **AI Character Recommendation**: Multi-language recommendations with diversity based on Era/Reality × Perspective/Stance × Role/Position, including "Ordinary Person Characters" across a 4-level maturity system.
    -   **Descriptive Persona Architecture**: Preserves character authenticity using a priority hierarchy, prohibited phrases, and tone audit logging.
    -   **Dynamic Dialogue Template v3**: Advanced conversational rhythm and emotional connectivity system for multi-character debates.
    -   **Scenario-Based Turn Management**: Combines static relationship matrices with dynamic scenario summaries to enhance multi-agent conversations, integrating summarized context into AI prompts.

### Database
-   **ORM**: Drizzle ORM.
-   **Database**: PostgreSQL (Neon serverless).
-   **Session Storage**: PostgreSQL-based.
-   **Schema**: Supports users, agents, conversations, messages, documents, card folders, card layouts, guest sessions, and guest analytics, including document embeddings for semantic search.

## External Dependencies
-   **OpenAI API**: For GPT-4o language models, Vision API, and embedding generation (`text-embedding-3-large`).
-   **Google Gemini API**: For Gemini 2.5-pro, 2.5-flash, 2.0-flash, 2.0-flash-lite models.
-   **Neon Database**: Serverless PostgreSQL hosting.
-   **Replit Auth**: Authentication service.
-   **TypeScript**: Primary development language.
-   **Drizzle ORM / Drizzle Kit**: Database interaction and migrations.
-   **Tailwind CSS**: Utility-first CSS framework.
-   **Radix UI**: Accessible UI component library.
-   **Lucide React**: Icon library.
-   **Tesseract OCR**: For scanned document text extraction.
-   **Poppler**: PDF to image conversion for OCR processing.
-   **Sharp**: Image processing library for Vision API cost optimization.
-   **ua-parser-js**: User-Agent parsing for device, browser, and OS detection in guest session tracking.