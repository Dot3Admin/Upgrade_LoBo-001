# LoBo - University AI Chatbot System

## Overview
LoBo is a Korean university AI chatbot system providing intelligent assistance to students and faculty. It features a modern, mobile-first React frontend with real-time chat, document analysis, and comprehensive agent management. Built as a full-stack TypeScript application, LoBo aims to provide seamless multilingual support, advanced document handling, and personalized AI interactions for an enhanced educational experience. Key capabilities include advanced character orchestration for dynamic multi-agent debates, a "Canon Lock" mode for theologically strict responses, and an intuitive card-based home layout for navigation.

## Recent Changes (November 15, 2025)
-   **3-Stage Fallback System with Smart Caching**: Optimized answer retrieval with LLM knowledge, DB cache, and Google Search
    -   **✅ Stage 1 - LLM Base Knowledge**: Gemini 2.5 Flash checks if question can be answered with training data alone
        - Confidence threshold: 70% minimum for immediate answer
        - Returns answer instantly if available (fastest, cheapest option)
        - Classification: LEVEL_0_IMMUTABLE with 10-year TTL for base knowledge
        - Automatically falls back to Stage 2 if confidence is low or needs search
    -   **✅ Stage 2 - DB Cache Lookup**: Checks cached search results before triggering Google Search
        - Smart TTL validation: Only uses cache if not expired
        - Returns cached {classification, answer, ttl_seconds} if available
        - Skipped if time keywords detected ("최근", "어제", "오늘", "latest", "today")
    -   **✅ Stage 3 - Google Search + LLM Classification**: Fresh search with intelligent caching
        - **LLM as Classifier**: Gemini 2.5 Flash analyzes questions and returns {classification, answer, ttl_seconds} in single API call
        - **5-Level Volatility Classification**:
            - LEVEL_0_IMMUTABLE: Absolute facts (10 years TTL) - history, scientific laws, religious texts
            - LEVEL_1_STATIC: Nearly immutable (6 months) - capitals, population, geography
            - LEVEL_2_EVENT_DRIVEN: Completed events (1 month) - game results, verdicts, elections
            - LEVEL_3_TOPICAL: Periodic changes (24 hours) - news, stocks, weather, policy decisions
            - LEVEL_4_DYNAMIC: Ongoing/future events (6 hours) - live trials, typhoon paths, schedules
        - **Synchronous Processing**: Top 10 search results → immediate answer generation and primary caching
        - **Asynchronous Expansion**: Remaining 40 results → background processing into 4 categories (person/background/regulation/opinion)
        - **Virtual Question Generation**: Extended results converted to answerable questions and cached separately
    -   **Cost Efficiency**: 1 Google Search call serves 3+ questions through intelligent caching, LLM base knowledge skips search entirely
    -   **Implementation**: `server/search/llmClassifier.ts` (checkLLMKnowledge, classifyAndAnswer), `server/search/searchClient.ts` (searchWithSmartCache)
    -   **DB Schema**: Extended `searchCache` table with `classificationType` and `ttlSeconds` fields
-   **CallNAsk Character Disambiguation System**: Intelligent character search with AI-powered disambiguation and duplicate entity prevention
    -   **Backend**: Two-stage API flow for character creation
        - `/api/embed/:embedCode/disambiguate` - Gemini-powered search for famous individuals matching input name
        - Returns ranked list (max 20) by notability/recognition with confidence scores
        - 60-second caching per embedCode+query for performance optimization
        - Auto-detects uniqueness (e.g., "미국 대통령 도널드 트럼프" → direct creation)
        - `/api/embed/:embedCode/confirm-character` - Confirms selected candidate and generates character profile
    -   **Frontend**: User-friendly selection workflow
        - Input name → LLM searches for matching individuals → displays ranked candidates (10 per page)
        - Interactive modal with pagination for candidate selection
        - Shows fullName, primaryDescriptor, notability score (1-10), and confidence percentage
        - Auto-proceeds for unique matches, shows selection UI for multiple candidates
    -   **UX Flow**: Name input → Disambiguation → Selection (if needed) → Character generation
    -   **Edge Cases**: Empty results handling, API error recovery, duplicate click prevention during mutations
    -   **Duplicate Entity Prevention**: Enhanced deduplication system to prevent same person appearing with different job titles
        - **Gemini Prompt Rules**: Explicit instructions to consolidate roles, use most prominent title, include only genuine namesakes
        - **Language Enforcement**: Korean input → Korean-only names, English input → English-only names (eliminates cross-language duplicates)
        - **Backend Safeguard**: Normalization (lowercase, remove punctuation/parentheses/Korean jamo) + descriptor merging
        - **Descriptor Merging**: Aggregates multiple roles into single entry (e.g., "전 성남시장, 전 경기도지사, 대통령 후보")
        - **Known Limitation**: Cross-language romanization variants (e.g., "Lee Jae-myung" vs "Lee Jae Myeong") may remain distinct in edge cases where Gemini doesn't follow language enforcement
-   **CallNAsk Character Auto-Generation Enhanced**: Gemini-based character creation with duplicate prevention and multilingual support
    -   Backend: Duplicate check logic - reuses existing CallNAsk characters by name instead of regenerating
    -   Backend: Character deletion API (`DELETE /api/embed/:embedCode/character/:agentId`) for removing selected characters
    -   Frontend: Character list display with delete buttons (X icon) in creation tab
    -   Frontend: UI improvements - "Call Board" title button, "Ask Room" messaging, white text in user messages
    -   Gemini API: Uses `gemini-2.0-flash-lite` model for fast, cost-effective character profile generation
    -   Language Detection: Automatic language detection - Korean input → Korean profile, English input → English profile
    -   UI: Real-time character count display (e.g., "최대 5명까지 생성 가능 (현재 2명)")

## Recent Changes (November 14, 2025)
-   **CallNAsk Feature Implemented**: Complete anonymous guest chat system with embeddable widget
    -   DB schema extended: `callnaskEnabled` (boolean), `callnaskConfig` (jsonb) in `groupChats` table
    -   Backend APIs: Guest session management, public agent listing, agent selection, message streaming
    -   Frontend: CallNAskEmbed page with agent selection tab and chat interface
    -   Security: Origin validation, rate limiting, 24-hour token expiry
    -   Known limitation: Token refresh with agent selection recovery uses localStorage (future improvement: server-side session migration endpoint)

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
    -   **Agent System**: Category-based agents with custom icons/colors, multilingual support, and expertise-based @mention routing.
    -   **Chat Interface**: Real-time messaging, document integration, message reactions, notifications, and streaming responses. Supports 1:1 and group chats. Dual LLM provider support (OpenAI/Gemini) with per-room configuration.
    -   **Document Processing**: AI summarization, key point extraction, full-text indexing, and agent-linked contextual responses. OCR support for scanned PDFs.
    -   **Authentication & Authorization**: Role-based access control and secure session management.
    -   **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
    -   **Bulletin Board System**: Full bulletin board with role-based permissions, integrated with card layout system.
    -   **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection.
    -   **AI Response Enhancement**: Advanced conversational diversity, context-aware personalized interactions, and robust handling of incomplete responses.
    -   **Multi-Turn Conversation System**: Sequential orchestration with duplicate response prevention, fingerprint-based cache, and fallback mechanisms.
    -   **Advanced Character Orchestration**: Includes interaction probabilities, mandatory cross-character mentions, writing style libraries, strong opposition system, and a two-stage anchor system for dynamic multi-agent debates.
    -   **Canon Lock Mode**: Ensures theologically strict responses rooted in biblical canon through a flexible hybrid system with role-specific templates and custom rules using a passthrough strategy.
    -   **AI Character Recommendation**: Multi-language recommendations with diversity based on Era/Reality × Perspective/Stance × Role/Position, including "Ordinary Person Characters" across a 4-level maturity system.
    -   **Descriptive Persona Architecture**: Preserves character authenticity using a priority hierarchy (character_thinking > tone_relationship > tone_intensity), prohibited phrases, and tone audit logging.
    -   **Dynamic Dialogue Template v3**: Advanced conversational rhythm and emotional connectivity system for multi-character debates.
    -   **Scenario-Based Turn Management**: Combines static relationship matrices with dynamic scenario summaries to enhance multi-agent conversations, integrating summarized context into AI prompts.
    -   **RAG System with Semantic Search**: Embedding-based vector search using OpenAI `text-embedding-3-large` with PostgreSQL `pgvector` extension. Features hybrid search (keyword + semantic similarity), multilingual query support, and token optimization.
    -   **Token Optimization Engine**: Intelligent conversation history compression, dynamic context adjustment, and optimized system prompts to reduce API costs.
    -   **Hybrid Source Search Query System**: Intelligent two-tier query strategy for accurate source retrieval for stylized agent responses.
    -   **Dialog State Centralization Architecture**: Centralized management of Dialog state for improved real-time source search.
    -   **CallNAsk System**: Anonymous guest access system for public agent chats with Gemini-powered character auto-generation. Features:
        - **AI Character Generation**: Uses Google Gemini `gemini-2.0-flash-lite` to automatically create character profiles (name, description, personality, speechStyle, icon) from user input
        - **Duplicate Prevention**: Checks DB for existing characters by name before generating new ones, reuses existing characters to avoid redundant API calls
        - **Character Management**: Full CRUD operations - create, list, and delete characters within guest sessions
        - **Session Management**: UUID-based guest tokens with 24-hour expiry, origin validation, race condition prevention
        - **Configurable Limits**: Max agent selection (1-10), localStorage-based token persistence
        - **Embeddable Widget**: External website integration with automatic token refresh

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