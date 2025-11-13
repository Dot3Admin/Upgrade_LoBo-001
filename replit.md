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
-   **State Management**: TanStack Query.
-   **Routing**: Wouter.
-   **UI/UX Decisions**: Apple Messages-inspired chat UI, clean flat design for login and admin interfaces, adaptive color scheme, standardized modals, consistent button styling. Card-based home layout with Windows Phone Live Tile aesthetic, 3D flip animations, real-time message previews, customizable grid-based layouts, folder organization, shortcut cards, and drag-and-drop editing with icon and color customization.

### Backend
-   **Runtime**: Node.js with Express.js (TypeScript, ES modules).
-   **Authentication**: Replit Auth with session-based authentication.
-   **File Processing**: Multer for file uploads (TXT, DOC, DOCX, PPT, PPTX, PDF). Tesseract OCR for scanned document text extraction.
-   **API Integration**: OpenAI GPT-4o, Google Gemini 2.0/2.5, OpenAI Vision API (optional).
-   **Core Features**:
    -   **Agent System**: Category-based agents with custom icons/colors, multilingual support, and expertise-based @mention routing.
    -   **Chat Interface**: Real-time messaging, document integration, message reactions, notifications, and streaming responses. Supports 1:1 and group chats. Dual LLM provider support (OpenAI/Gemini) with per-room configuration.
    -   **Document Processing**: AI summarization, key point extraction, full-text indexing, and agent-linked contextual responses. OCR support for scanned PDFs (Tesseract). Optional Vision API for advanced visual content analysis.
    -   **Authentication & Authorization**: Role-based access control and secure session management.
    -   **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
    -   **Bulletin Board System**: Full bulletin board with role-based permissions, integrated with card layout system.
    -   **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection.
    -   **Group Chat Management**: Participant notifications, user removal, and leave functionality.
    -   **AI Response Enhancement**: Advanced conversational diversity, context-aware personalized interactions, and robust handling of incomplete responses.
    -   **Knowledge Boundary System**: Intelligent response routing to assess agent expertise limits.
    -   **Multi-Turn Conversation System**: Sequential orchestration with duplicate response prevention, fingerprint-based cache, and fallback mechanisms.
    -   **User Profile System**: Comprehensive profile management for personalized, culturally-aware AI interactions.
    -   **Advanced Character Orchestration**: Includes interaction probabilities, mandatory cross-character mentions, writing style libraries, strong opposition system, and a two-stage anchor system for dynamic multi-agent debates.
    -   **Canon Lock Mode**: Ensures theologically strict responses rooted in biblical canon through a flexible hybrid system with role-specific templates and custom rules. Custom rules use a **passthrough strategy** where role names (e.g., "약장사 같은 학원 선생") are stored verbatim and injected directly into AI prompts, preserving nuanced modifiers without essence extraction.
    -   **AI Character Recommendation**: Multi-language recommendations with diversity based on Era/Reality × Perspective/Stance × Role/Position, including "Ordinary Person Characters" across a 4-level maturity system.
    -   **Descriptive Persona Architecture**: Preserves character authenticity using a priority hierarchy (character_thinking > tone_relationship > tone_intensity), prohibited phrases, and tone audit logging.
    -   **Dynamic Dialogue Template v3**: Advanced conversational rhythm and emotional connectivity system for multi-character debates.
    -   **Scenario-Based Turn Management**: Combines static relationship matrices with dynamic scenario summaries to enhance multi-agent conversations, integrating summarized context into AI prompts.
    -   **RAG System with Semantic Search**: Embedding-based vector search using OpenAI `text-embedding-3-large` with PostgreSQL `pgvector` extension. Features hybrid search (keyword + semantic similarity), multilingual query support, and token optimization via smart truncation and reduced chunk sizes.
    -   **Token Optimization Engine**: Intelligent conversation history compression, dynamic context adjustment, and optimized system prompts to reduce API costs.

### Database
-   **ORM**: Drizzle ORM.
-   **Database**: PostgreSQL (Neon serverless).
-   **Session Storage**: PostgreSQL-based.
-   **Schema**: Supports users, agents, conversations, messages, documents, card folders, and card layouts, including document embeddings for semantic search.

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

## Recent Changes (2025-11-13)
-   **Real-time Source Search API Fix**: Fixed critical bug in `searchMessageSources` function preventing real-time Google Search from working. Updated deprecated `googleSearchRetrieval: {}` to correct `google_search: {}` in `server/gemini.ts` (line 205). Root cause: Gemini API deprecated the old tool name, causing 400 Bad Request errors when users clicked 📰 icon on messages without pre-computed sources. Added `as any` type assertion to bypass TypeScript definition lag.
-   **Dialog State Centralization Architecture**: Refactored real-time source search to fix React.memo blocking state updates. Lifted all Dialog state from ChatMessage component to GroupChat parent component, implementing centralized `sourcesDialogState` management with `handleSourceClick` and `handleDialogClose` callbacks. Replaced per-message Dialog instances with single SourcesDialog component rendering at GroupChat level. Maintains React.memo performance optimization for message list while enabling proper Dialog functionality for both pre-computed sources and real-time Google Search results.

## Previous Changes (2025-11-12)
-   **Temperature Optimization for Fact-Based Responses**: Fixed Gemini API using creative temperature (1.0) instead of fact-recall temperature (0.35), causing character personas to prioritize role-playing over citing learned information. Root cause: `agentOrchestrator.ts` hard-coded `temperature: groupChat?.temperature || 1.0` fallback, overriding `gemini.ts` default of 0.35. Solution: Implemented provider-aware temperature fallback (Gemini: undefined → 0.35 in module, OpenAI: undefined → 1.0), applied to 3 locations (handleDirectMention, generateTurnBasedResponses, generateScenarioBasedResponse). Temperature=0.35 prioritizes factual recall of specific quotes/dates/events from training data (e.g., "2025년 초 집회", exact SNS posts) over creative paraphrasing. Preserves explicit 0 values for deterministic behavior.
-   **Google Search Tool Syntax Fix**: Fixed critical bug preventing Google Search grounding from working. Changed Gemini API tool configuration from incorrect camelCase `googleSearch: {}` to correct snake_case `google_search: {}` in both `_generateGeminiChatResponseInternal` and `generateGeminiChatResponseStream` functions. Root cause: Gemini API requires snake_case for tool names, but code was using camelCase, causing API to ignore the search tool entirely.
-   **Enhanced Grounding Metadata Enforcement**: Added explicit "출처 표기 의무" (source citation requirement) directive to GROUNDING FIRST section in `characterPersonaBuilder.ts`. Instructs Gemini to ensure grounding metadata is included in all responses using search results, enabling frontend to display source citations via 📰 icon and popup dialog.

## Previous Changes (2025-11-10)
-   **Gemini API Retry Logic**: Implemented exponential backoff retry system to handle Gemini 2.5 Flash/Pro infrastructure overload (503 errors). Added `executeWithRetries()` wrapper in `gemini.ts` with 5-attempt retry (1s→2s→4s→8s→16s delays) triggered only on 503/overload/unavailable errors. Non-retryable errors (quota, safety, API key) fail immediately with normalized user-friendly messages. Applied to both `generateGeminiChatResponse()` and `generateGeminiChatResponseStream()` functions. Streaming retries occur only before chunk yielding to prevent partial responses.
-   **Source Citation System**: Added non-intrusive source citation for Google Search grounding results. Messages with grounding metadata now store source URLs in `sources` JSON field (database schema updated). Frontend displays 📰 icon next to messages with sources; clicking opens Radix UI Dialog popup showing clickable source list. Addresses Gemini 2.5 requirement for factual transparency without breaking conversational flow.
-   **Gemini Response Truncation Fix**: Increased maxOutputTokens from 2048 to 4096 in `gemini.ts` and raised complexity-based token limits in `agentOrchestrator.ts` (simple: 800→2048, normal: 1200→3072, deep: 1800→3584, expert: 2400→4096). Prevents premature response cutoff when Google Search grounding adds context. Root cause: system prompt + conversation history + grounding metadata consumed most of 2048 token budget, leaving insufficient space for complete responses.
-   **Topic Change Detection System**: Implemented layered topic-shift detector to prevent irrelevant context bleeding across unrelated questions. Uses cheap heuristic filter (keyword overlap via Jaccard similarity) followed by Gemini API validation only when similarity < 30%. Reduces conversation history from 5 turns to 2 (user/assistant pair) when topic changes detected, maintaining minimal tone context while eliminating outdated references. Integrated via `prepareConversationHistory()` helper in `agentOrchestrator.ts` (lines 617, 743) to serve both character persona and general response flows.
-   **Google Search Grounding Optimization**: Restructured prompt hierarchy to prioritize factual accuracy over character personality ("Facts > Tone"). Implemented "Grounding First" rule in `characterPersonaBuilder.ts` ensuring search results take precedence over learned knowledge.
-   **Temporal Context Auto-Detection**: Enhanced search query generation to automatically include "2025년/최신" keywords for present-tense questions, preventing outdated information (e.g., Trump 2025 shutdown now returns Oct 1, 2025 facts instead of 2018-2019 data).
-   **Gemini Temperature Tuning**: Adjusted temperature from 0.5 to 1.0 for Google Search-enabled calls, following Google's grounding best practices for improved search result integration. Updated topP (0.75 → 0.95) and topK (20 → 40) for more creative response synthesis.
-   **Search Query Enhancement**: Gemini now generates 6+ specific, temporally-aware search queries per request, enabling comprehensive fact-gathering while maintaining character authenticity.

## Previous Changes (2025-11-09)
-   **Gemini 2.0 Model Migration**: Updated all Gemini model references from deprecated 1.x versions (1.5-flash, 1.5-pro, 1.0-pro) to current 2.x models (2.5-pro, 2.5-flash, 2.0-flash, 2.0-flash-lite). Default Gemini model set to `gemini-2.0-flash`.
-   **Multi-Provider LLM Support**: Completed dual LLM provider architecture allowing per-room selection between OpenAI and Gemini APIs with independent model and temperature configuration.
-   **Provider Field Persistence**: Fixed critical bug in storage layer ensuring `provider` field is returned by all group chat selectors (getGroupChat, getGroupChatById, getUserGroupChats, getPublicGroupChats).