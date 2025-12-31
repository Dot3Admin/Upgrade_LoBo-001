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
-   **CallNAsk System**: Enables anonymous guest access for public agent chats with Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture. Features V30.0 "Super Savage & Persona Rampage" debate system:
    - **[1. Top-Tier Priority]**: Speaker 1 = Main character (controversy's subject), Speaker 2 = Challenger (strongest opponent), Speaker 3 = Affected (core stakeholder)
    - **[2. Persona Rampage] 200% Speech Exaggeration**: No polite AI! Character-specific speech patterns:
      * Trump-style: "가짜 뉴스들아, 잘 들어!", "내가 최고잖아!", "바이든이 망친 거 내가 다 고친다!"
      * CNBC-style: "트럼프 씨, 꿈 깨세요.", "팩트는 10% 관세가 물가 폭탄이라는 거죠."
      * Expert-style: "데이터도 못 읽는 정치인들이 나라를 망치네.", "한심하네."
    - **[3. UI Clean-up]**: Remove generic roles ('재계 CEO', '전문가', '혁신가') immediately! Force "The guy who..." / "~한 녀석" click-bait style
      * ❌ 재무부 장관 → ✅ "트럼프 때문에 금리 올릴까 고민 중인 재무부 장관"
      * ❌ Tesla CEO → ✅ "트럼프 당선에 풀매수 박은 일론 머스크"
    - **[4. Strict Savage Tone]**: First sentence MUST crush with **numbers + dates** + [n] citations
    - **[5. Interaction Hook]**: End with "내 밑에 있는 파월 의장이 진짜 무서운 팩트를 들고 있다" to provoke user digging
    - **BANNED**: "~입니다/합니다/보입니다", formal robot-speak, encyclopedia listing
    - **11 Prompt Locations across 6 files**: searchClient.ts (3), characterOrchestrator.ts (2), summonDebateEngine.ts (2), trinityEngine.ts (2), orchestratorService.ts (1), turnBasedScenario.ts (1)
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
-   **MessageSummonDial 2D Radial Explosion**: Per-message persona summoning via a 2D radial explosion interface with V32.4 fixed 12-slot geometry (protagonist angles [225°, 315°] always maintained with transparent placeholders).
-   **Inline Objective Summary**: For new conversations, generates two opposing personas with an objective summary displayed inline before the first AI response.
-   **V32.4 Persona Rampage Direct Injection**: LLM-generated click-bait titles pass through unchanged (no generic role overwriting). Savage Mode transformation converts formal Korean (~습니다/습니까) to casual speech patterns with comprehensive irregular verb mappings (ㅂ/ㄷ/ㅅ/르 불규칙).
-   **V38.0 Multi-Language Prompt Template System**: Language-neutral output with `LANGUAGE_TEMPLATES` object and `getLanguageTemplates(languageCode)` helper for ko/en/ja support across all debate prompts.
-   **V38.2 Character Name/Title Deduplication**: Case-insensitive comparison prevents duplicate display when title is already included in compound character names (e.g., "박나래씨의 전 매니저" + "전 매니저" → title hidden). Null-safe guards on both server and client sides.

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