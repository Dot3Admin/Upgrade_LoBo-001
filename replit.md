# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system for Korean universities, offering intelligent, multilingual AI assistance to students and faculty. It features real-time chat, advanced document analysis, and a sophisticated RAG system. Key capabilities include comprehensive agent management with multi-agent debates, character orchestration, and a "Canon Lock" mode, all delivered via a modern, mobile-first React frontend. The project aims to enhance education, optimize AI responses, improve user experience, and provide powerful administrative tools and analytics.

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
The frontend uses React 18, TypeScript, and Vite, with Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, and a customizable card-based home layout. Scenario mode employs messenger-style bubbles with pastel colors, rounded corners, hidden citation chips/heart icons/dividers, and increased message spacing. A mobile-optimized chat layout aligns the first speaker right and others left, with 80% max-width and bubble tails. Multi-character support includes intelligent group chat layouts with consecutive speaker detection, full-width center-aligned stage directions, and role-based alignment.

### Technical Implementations
The backend is built with Node.js, Express.js (TypeScript), and Replit Auth.
-   **Agent System**: Category-based, multilingual agents with customizability, expertise-based routing, multi-agent debates, and "Canon Lock" for persona enforcement.
-   **Chat Interface**: Supports real-time messaging, document integration, reactions, notifications, and streaming responses with dual LLM provider support.
-   **Document Processing**: AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
-   **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations. Includes analytics infrastructure for tracking token usage, geo-location, device type, and browser/OS. **Step 2 Secret Admin Dashboard (V350.0)**: High-security admin dashboard accessible via ADMIN_PATH environment variable. Features JWT-based authentication with HS256 signing and 24h expiry, timing-safe password comparison. Dashboard includes: Summary Cards (today/total visitors and API costs), Country/City Pie Chart, Daily Model Cost Line Chart, Device/Browser/OS statistics tables. All data filterable by country with refresh capability. Route: `/secret-admin/:secretPath`.
-   **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection and persona localization.
-   **AI Response Enhancement**: Advanced conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
-   **RAG System with Semantic Search**: Employs embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL, and a One-Shot Adaptive RAG architecture with an Entity Profile database.
-   **V400-V408 Analytics Infrastructure**: 
    -   **V400 Precision Location Tracking**: Zero-cost geo resolution with multi-tier fallback: Cloudflare/Vercel headers → ipapi.co → ip-api.com (free) → timezone mapping. Features browser localStorage caching (24h TTL), session deduplication, and priority country logging for CL/PH/BR/KR/JP/US. Includes per-user API cost analytics by country.
    -   **V402 XX Country Normalization**: Maps "XX" timezone fallback codes to "Unknown" across all SQL CASE statements (analyticsSessions: 4 locations, tokenUsage: 8 locations) and WHERE filters (7 locations) for consistent reporting.
    -   **V403 Geo-Intelligence Enhancement**: Smart fallback mapping using Timezone + Locale + Language combinations with confidence scores (0-100). Implements `isGeoEstimated` boolean field in analytics_sessions to track fallback-derived country data. Client-side collects `Intl.DateTimeFormat` data (locale, calendar, timeZone, numberingSystem) and `DeviceHints` (maxTouchPoints, platform, deviceMemory). Server-side `estimateCountryFromHints()` function provides locale-based country estimation with timezone cross-validation for higher confidence.
    -   **V404 Gemini Token Logging Enhancement**: Comprehensive token usage tracking for all 15 Gemini API call locations even when `usageMetadata` is unavailable. Uses optional chaining with fallback estimation (`Math.ceil(promptLength / 4)`) to always log non-zero token counts. Modified files: `server/gemini.ts`, `server/search/searchClient.ts`, `server/search/watchModeGenerator.ts`. Historical data fix: Backfilled 71 Unknown sessions with locale=en-US to US country.
    -   **V408 Analytics Consistency & Internal Traffic Filtering**: Country filter dropdown now uses UV counts (`COUNT(DISTINCT COALESCE(ip_hash, visitor_id))`) instead of session counts. Added `internal_dev` traffic quality classification for Replit development environment detection via x-replit headers, User-Agent patterns (replit/pyodide), and datacenter IP ranges. Internal traffic is automatically excluded from all dashboard metrics. Session updates preserve `internal_dev` classification to prevent downgrade on subsequent events.
    -   **V409 Cost Precision Fix**: All 28 SUM(estimatedCost) queries use `ROUND(COALESCE(SUM(...), 0)::numeric, 6)` for 6-decimal precision. Frontend `formatCurrency()` enforces minimum value $0.000001 to display sub-cent costs (e.g., test-gemini-logging shows $0.000006 instead of $0). Fixes table/card total mismatches caused by floating-point errors.
    -   **V410 Business Analytics Phase 4**: Extended data collection layer with `is_new_user` (boolean) for first-time visitor detection and `is_creator` (boolean) for content creator tracking. New user detection checks if visitorId has any prior sessions. Creator tracking via `markSessionAsCreator()` function called from token logger when token usage occurs. Supports both visitorId and sessionId for creator attribution. `referrer` field already exists in schema and is stored on session creation. **Phase 4-2**: Growth Stats API (`/api/secret-admin/:path/growth-stats`) providing DAU/WAU/MAU, stickiness (DAU/MAU), session metrics (duration, bounce rate), user segmentation, referrer analysis, and creator productivity. Uses consistent `COALESCE(ip_hash, visitor_id)` UV pattern and `internal_dev` exclusion. **Phase 4-3**: Growth Dashboard UI with 6 summary cards, Stickiness trend line chart (SQL DATE arithmetic for accurate rolling WAU/MAU), Creator conversion pie chart, Referrer bar chart, and daily production chart. Tabbed Analytics/Growth layout in Secret Admin Dashboard.
-   **CallNAsk System**: Enables anonymous guest access for public agent chats with Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture. Features a debate system.
-   **SUMMON Engines**: Node-based search engine simulating a podcast studio with dynamic orchestration, and a Debate Engine for structured, evidence-based arguments with dynamic stakeholder casting. Features Universal Watch Mode, role-based orchestration, Strong-Claim Filter, anti-repetition logic, and Evidence-Grounded Casting Guard. Includes a Cast Manifest System with strict shape enforcement and Beat Plan synchronized entrances. Supports Real-Name People Enrichment and a Watch Cancellation System. Incorporates One-Shot Scene Generation with Character Isolation, Dossier Filtering, mandatory Stage Direction, and genre-specific turn configurations.
    -   **V500.0 Phase 5 "Me" Character System**: Enables users to participate directly in scenarios with custom persona profiles. Features localStorage-based UserPersona storage (alias + description), profile settings modal via `UserPersonaModal.tsx`, "나 추가" button integration in character input UI, and AI prompt injection via `userPersonaInjection` block when "나" character is detected. User persona info flows: localStorage → `getPersonaForAI()` → `scenarioContext.userPersonaInfo` → server-side prompt injection.
    -   **Content Generation Control**: Token-based content length control (1000-8000 tokens) replaces turn-based limits, with UI slider (짧게/보통/길게/최대) mapping to `maxOutputTokens`. Legacy fanfics auto-convert turn limits to tokens.
    -   **Character Trait Parsing**: Supports "이름(설정)" format for natural trait integration into AI system prompts.
    -   **Director Mode Edit System**: Scene boxes and chat bubbles support content editing via `contentEditable` divs in Director Mode, with XSS-safe HTML rendering, delete/restore functionality, and Watch Mode persistence.
    -   **Fanfic Options System**: Frontend UI for Tone, Style, Plot, Trope, and Adult Content toggle, integrated with backend via `scenarioContext.fanficOptions`.
    -   **Director's Note Full Control**: Expanded Director's Note modal includes all homepage features: genre selection, 5-tier FanficOptions, and scene settings inheritance.
    -   **Anonymous Author System (SUMMON v2.0)**: Browser localStorage UUID-based anonymous author identity with nickname system, banned words filter, author-to-content linking, and automatic registration. Includes `isPublic` field for content visibility control.
    -   **Scene Continuation Guard**: Prevents AI repetition when extending scenes by injecting `previousSceneLastContent` into the prompt.
    -   **AI Recommend One-Click Flow**: Integrated scene development mode options (장면 연장/장면 전환/사건 발생/시점 변경) into AI recommendation button with mode-specific prompt guidance.
    -   **Scene Bridge System**: Intelligent scene transition generation based on development mode, `lastSceneEnding` context injection, and `checkWordOverlap()` to prevent repetitive `coreSituation`.
    -   **V510.0 Genre 2.0 Revamp**: Replaced debate/documentary genres with fanfic-optimized lineup: romance (💕), regression (🔄), office (🏢), school (🏫), comedy (😂). Each genre has comprehensive prompt snippets with core keywords, required grammar rules, atmosphere guidelines, and forbidden patterns injected into directorModeHeader. Features AI auto-fill API (`POST /api/summon/auto-fill`) using Gemini to analyze character relationships and recommend optimal genre with reasoning. All new genres use web novel format engine via `isCreativeGenre()` function.
-   **Share Page System**: Playback system with animation flicker prevention and scroll synchronization.
-   **Knowledge Pool System**: Hybrid Knowledge Strategy using pre-chat batch search, Progressive Deep Search, and cross-user search result caching. Features Atomic Session Incineration, Persona Stance Guard, Institutional Persona Alignment, and Language Consistency.
-   **Citation System**: Perplexity-style inline `[n]` citations with non-streaming JSON responses and a link quality gate.
-   **Intervention Engine**: Real-time correction system for inserting FactChecker or Host intervention turns based on validation failures.
-   **Speaker Label Validation**: Prevents generic speaker labels from LLM hallucination.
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