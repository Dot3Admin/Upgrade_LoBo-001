# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities. It provides intelligent, multilingual AI assistance to students and faculty, aiming to enhance education through advanced AI interactions, robust content handling, and a sophisticated RAG system. Key capabilities include real-time chat, advanced document analysis, comprehensive agent management with multi-agent debates and character orchestration, and a "Canon Lock" mode, all presented via a modern, mobile-first React frontend. The project focuses on optimizing AI responses, improving user experience, and offering powerful administrative tools and analytics.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

## System Architecture
### UI/UX Decisions
The frontend utilizes React 18, TypeScript, and Vite, with Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, and a card-based home layout with customizable grids and drag-and-drop editing, optimized for readability and user experience.

### Technical Implementations
The backend is built with Node.js, Express.js (TypeScript), and Replit Auth.
Key features include:
-   **Agent System**: Category-based, multilingual agents with customizability, expertise-based routing, advanced character orchestration for multi-agent debates, and "Canon Lock" for persona enforcement.
-   **Chat Interface**: Supports real-time messaging, document integration, reactions, notifications, and streaming responses with dual LLM provider support (OpenAI/Gemini).
-   **Document Processing**: AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
-   **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
-   **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection and persona localization.
-   **AI Response Enhancement**: Advanced conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
-   **RAG System with Semantic Search**: Employs embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL, and a One-Shot Adaptive RAG architecture with Entity Profile database.
-   **CallNAsk System**: Enables anonymous guest access for public agent chats with Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture.
    - **[V12.0] Dynamic 12-Persona Pool**: All 12 personas receive realistic, context-specific titles from Intelligence Brief analysis (e.g., "IEEE 기술역사위원회 학술위원" instead of "전문가"). Enforces 9:3 high-authority/anonymous ratio.
    - **[V12.0] Strict Fact-First Anchoring**: Every statement's first sentence must start with numbers/dates/institutions; abstract openings ("내 생각에는") banned. Minimum 400 characters per response for high density.
    - **[V12.1] First-Person Mandatory**: Characters MUST use first-person (나/저/제가) when discussing their own experiences; third-person self-reference banned.
    - **[V12.1] Context-Driven Emotion**: Characters express scenario-appropriate emotions (anger for injustice, pride for achievements, challenge for debate) - generic, tone-flat responses banned.
    - **[V14.0] Core Entity Priority Casting**: Subject/owner identified first and placed in slots 1-2; tiered allocation (Tier 1: 40%+ direct stakeholders, Tier 2: 30-40% experts, Tier 3: max 2 peripheral); archetype labels banned in favor of realistic titles.
    - **[V14.0] First-Turn Triangle**: Fixed [Stakeholder] vs [Critic] vs [Expert] structure for first response; persona #1 uses fact-anchored first-person speech ("2024년 12월[1], 저는...").
    - **[V16.0] Natural Spoken Language**: Encyclopedia-style banned; Korean uses ~죠/~거든요/~잖아요, English uses contractions/idioms. Facts woven as "weapons" in emotional dialogue, not mere listings.
    - **[V16.0] Character Tone Contrast**: Stakeholder (emotional, pride/frustration), Critic (provocative, questioning), Expert (cool, analytical) - same tone across all three = failure.
    - **[V17.0] Savage Roast Mode**: SNL roast-style debates with memes (억까, 팩폭, "It's giving..."). Facts as attacks ("영수증 번호 174,465번[1] 딱 찍혀있는데!").
    - **[V17.0] Extreme Identity Mapping**: Exaggerated character titles ("실적 압박에 시달리는 마케팅 광인", "팩트에 영혼을 판 프로 불편러") for click appeal.
    - **[V18.0] SUMMON Savage Perspective Engine**: World's most savage debate engine with fact-based roasts and high-density parody. Characters "act out" personalities (CEO: defensive/arrogant, Victim: righteous fury, Expert: cynical objectivity).
    - **[V18.0] Dynamic Identity Mapping**: 9-10 high-authority entities vs 2-3 general observers. NO system terms (Expert, Mediator) - only real titles ("Netflix Marketing VP", "피해자 측 변호사").
    - **[V18.0] Savage Trio Structure**: 1. The Protagonist (subject owner), 2. The Direct Antagonist (the hater), 3. The Cold Expert (roast master).
    - **[V18.0] "Keep Digging" Hook**: End dialogues with provocative teasers about remaining 9 hidden personas to encourage user interaction.
    - **[V12.0] ###PERSONAS### Block Parsing**: LLM generates 9-10 waiting personas in separate block with format `[name::title::icon::role::stance]`; parsed and merged with 2-3 active speakers for complete 12-chip pool.
    - **Primary/Secondary Structure**: First participant per archetype becomes primary chip; additional participants stored in `additionalParticipants` array for UI rendering.
    - **`isParticipant` Flags**: Each chip has `isParticipant: true/false` to distinguish active speakers from waiting personas. Flags preserved through entire pipeline (searchClient → routes → characterOrchestrator).
-   **SUMMON "Podcast Edition"**: A Node-based Search Engine simulating a podcast studio with dynamic NODE orchestration, evidence-based grounding, and analytics tracking.
-   **SUMMON Debate Engine (Phase 3 Complete)**:
    - **[2.1] Dynamic Stakeholder Casting**: Conflict axis identification + optimal A/B persona selection from Intelligence Brief and Persona DB. Excludes generic observers.
    - **[2.3] Strict Turn-Taking**: Engine-level A-B-A-B-C pattern enforcement with `enforceTurnTaking()` and `cleanDialogueOutput()`. Controls speech length (2-5 sentences) and prevents consecutive speeches.
    - **[Clean UI]**: System tag removal via regex patterns (10+ patterns including `[Protagonist]`, `[persona_id:]`, `<archetype>`).
    - **[Logical Flow]**: Intelligence Brief-based argumentation flow with `buildLogicalFlowInstructions()` - A refutes B with anchored facts, B counter-argues with persona stances.
    - Reality anchor: 2025-12-30 (Lee Jae-myung ROK presidency, Trump 15% tariffs). API endpoints: `/api/summon/debate`, `/api/summon/questions`, `/api/summon/archetypes`, `/api/summon/reality-context`.
-   **SUMMON Phase 2 Data Orchestrator (2단계 완료)**: Intelligent data integration with cost-defense strategy and enhanced SWR:
    - **[2.2] Context-Driven SWR**: Dynamic title extraction from search results with async `publicFigureTitles` cache update (Zero-Cost Sync). Tracks `previousTitle` for change history.
    - **[4.2] Search Optimization**: Tiered cache check (news 48h, policy 7d, history permanent) before single mega bundle query execution on cache miss.
    - **[Intelligence Briefing Enhanced]**:
      - **Fact Mapping**: 5 bullet points with key numbers, dates, events + `[n]` source citations
      - **Persona Stance**: Latest stakeholder positions in 1 sentence based on extracted quotes
      - **Source Anchoring**: Pre-tags source IDs (`src_*`) mapped to `summonSources` table with `AnchoredFact` and `PersonaStance` interfaces
    - **Enhanced Output**: `{metadata, intelligenceBrief: {facts, stances, anchoredFacts, personaStances, sourceMapping}, rawContext}` structure.
-   **Knowledge Pool System**: Hybrid Knowledge Strategy for debates, utilizing pre-chat batch search, Progressive Deep Search, and agent lifecycle management, with cross-user search result caching.
-   **Perplexity-Style Inline Citations**: Simplified display of "Grounded" (evidence-based) and "Inferred" (AI reasoning) citations.
-   **V10.0 Citation System**: Non-streaming JSON response architecture with inline `[n]` citations, 8-source limit (`MAX_CITATION_SOURCES`), `TurnMetadata.referenceSources` for badge linkage, and `grounded`/`inferred` classification. Frontend uses ReactMarkdown component overrides with `transformChildrenWithCitations()` for inline clickable citation badges.
-   **Localization System**: DB-based localization with API caching.
-   **Market Watcher System**: Real-time global market monitoring for stock debate context, fetching data and generating market summaries without LLM cost. Includes anomaly cache bypass.
-   **Gamified Prediction Market (Ghost Wallet System)**: Anonymous betting on news outcomes using virtual MANA currency, with dynamic parimutuel odds and tier progression.
-   **Dynamic Pixel Avatar System**: Admin-managed 64x64 pixel art character creation with a pluggable image provider architecture and Sharp-based pixelization.
-   **Analytics System**: Event-based tracking with server-side sessionization, bot detection, traffic quality filtering, hand icon funnel tracking, and hourly pre-computed aggregations.
-   **SUMMON Content Engine**: Restructured news content generation with master `NEWS_CONFIG` and FIXED/DYNAMIC source types, including an AI Viral Hook Generator.
-   **Scheduled News Update System**: Zero-downtime background updates using `node-cron` and persistent `liveNewsData` for cold start support.
-   **Dynamic Casting System**: Category-based NODE auto-selection for provoker debates with keyword-based category inference and NODE-specific sample phrases.
-   **Global-to-Local Sourcing System**: Multi-region news sourcing (Korea/US) with LLM-powered Global Relevance Filter and Global-to-Local Translation.
-   **Smart Auto-Scroll Control**: Intelligent scroll management for chat UX, distinguishing AI responses from user messages.
-   **Session Isolation for Card Clicks**: Prevents conversation mixing by resetting session state for new questions initiated from card clicks.
-   **Hierarchical Question System**: DB-stored sub-questions for specific news cards, displayed as suggested questions.
-   **Duplicate Message Consolidation**: Server-side handling of anchor teasers using DB background summaries to prevent redundant LLM generation and client-side context briefing.
-   **Progressive Speaker Chip Activation**: Click-based activation system for inactive speaker chips, triggering on-demand evidence search and dynamic speaker responses or proxy character inference.
-   **Consecutive Speaker Prevention**: Dual-layer enforcement (prompt-level and server-side post-processing) to ensure diverse speaker participation in multi-agent debates.
-   **Message Metadata Cleanup**: Server-side extraction of clean content from news card metadata for UI display, showing only relevant portions (e.g., Verdict_Question, News_Summary).
-   **Language-Aware Debate Cache**: Debate cache now includes `languageCode` in the cache key hash to prevent cross-language cache contamination.
-   **MessageSummonDial 2D Radial Explosion**: Per-message persona summoning via a 2D radial explosion interface with color-coded capsules and drag-to-rotate orbital interaction.
-   **Inline Objective Summary**: For new conversations, generates two opposing personas with an objective summary displayed inline in the chat timeline before the first AI response.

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