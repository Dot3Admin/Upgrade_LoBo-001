# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities. It provides intelligent, multilingual AI assistance to students and faculty, enhancing education through advanced AI interactions, robust content handling, and a sophisticated RAG system. Key capabilities include real-time chat, advanced document analysis, comprehensive agent management with multi-agent debates and character orchestration, and a "Canon Lock" mode, all delivered via a modern, mobile-first React frontend. The project aims to optimize AI responses, improve user experience, and offer powerful administrative tools and analytics, ultimately fostering advanced AI interaction within a university setting.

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
The frontend uses React 18, TypeScript, and Vite, with Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, and a card-based home layout with customizable grids and drag-and-drop editing, optimized for readability and user experience.

### Technical Implementations
The backend is built with Node.js, Express.js (TypeScript), and Replit Auth. Key features include:
-   **Agent System**: Category-based, multilingual agents with customizability, expertise-based routing, advanced character orchestration for multi-agent debates, and "Canon Lock" for persona enforcement.
-   **Chat Interface**: Supports real-time messaging, document integration, reactions, notifications, and streaming responses with dual LLM provider support.
-   **Document Processing**: AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
-   **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
-   **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection and persona localization.
-   **AI Response Enhancement**: Advanced conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
-   **RAG System with Semantic Search**: Employs embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL, and a One-Shot Adaptive RAG architecture with an Entity Profile database.
-   **CallNAsk System**: Enables anonymous guest access for public agent chats with Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture. Features a "SNL 핑퐁 배틀" debate system.
-   **SUMMON Engines**: Node-based search engine simulating a podcast studio with dynamic orchestration, and a Debate Engine for structured, evidence-based arguments with dynamic stakeholder casting. Features Universal Watch Mode with 30-turn 3-act dramatic structure, role-based orchestration, Strong-Claim Filter, human-like typing indicators, intent tags, anti-repetition logic, external input events, and TRACE_ID debugging. Includes Evidence-Grounded Casting Guard, Structured Casting Logs, Guarded Casting Contract for evidence-based persona grounding, and Cache Key Enhancement. **V60.5 Three-Block Architecture**: FactPack builds fact catalog, StanceCast extracts 4-6 personas, Block 3 Dialogue generates 30 turns grounded in FactPack with server-side typing choreography. **V60.8 Session-Based Watch Lease System**: Replaced global SSE client count checks with per-session lease ownership, ensuring proper chat room isolation.
-   **Knowledge Pool System**: Hybrid Knowledge Strategy using pre-chat batch search, Progressive Deep Search, and cross-user search result caching.
-   **Citation System**: Perplexity-style inline `[n]` citations (grounded/inferred) with a non-streaming JSON response architecture and a link quality gate.
-   **Localization System**: DB-based localization with API caching.
-   **Market Watcher System**: Real-time global market monitoring for stock debate context.
-   **Gamified Prediction Market (Ghost Wallet System)**: Anonymous betting on news outcomes using virtual currency with dynamic parimutuel odds.
-   **Dynamic Pixel Avatar System**: Admin-managed 64x64 pixel art character creation.
-   **Analytics System**: Event-based tracking with server-side sessionization, bot detection, traffic quality filtering, and hourly pre-computed aggregations.
-   **User Experience Enhancements**: Smart auto-scroll, session isolation for card clicks, hierarchical question system, duplicate message consolidation, progressive speaker chip activation, and consecutive speaker prevention.
-   **Persona Orchestration**: Dynamic mentioned persona extraction, inline objective summary for new conversations, and "Persona Rampage Direct Injection" for LLM-generated titles and casual speech patterns.
-   **Multi-Language Prompt Template System**: Supports ko/en/ja across all debate prompts with language-neutral output.
-   **Turn Guarantee System**: Smart retry logic with forced alert messages to ensure minimum turn counts.
-   **V64.0 Multi-Persona Story Engine**: Includes dossier caching, speaker rotation enforcement, and enhanced `TypingMetaV64` with varied typing modes and tempo waves.
-   **V64.1 Strong-Claim Guard**: Complete Dossier interface with facts, unknowns, timeline, allowed entities, stakeholders, and claims. `generateDossier()` extracts facts from search results, preventing fiction. `validateWatchTurns()` validates `linkedReceiptIds` against `dossier.facts.catalogId` Set, detects banned patterns, and enforces entity validation.
-   **V66.1 Intervention Engine**: Real-time correction system that inserts FactChecker(C) or Host(F) intervention turns when validation fails, replacing full regeneration. Features 5 refined rules (Speaker Growth, Evidence Injection, Artifact Tagging, Depth Escalation, Length Floor) and recovery templates.
-   **V67.3.3 Watch speakerLabel Broadcast Validation**: Pre-broadcast speakerLabel validation layer in routes.ts to prevent LLM label hallucination. Uses `speakerIdToLabelMap` for known IDs (host_진행자→진행자, factchecker_팩트체커→팩트체커), regex detection for English labels (host/fact/factchecker/moderator), and speakerId split fallback. Logs corrections via `[WATCH_LABEL_FIX_BROADCAST]`. Applied to both VERDICT v2 and non-VERDICT routes.
-   **V68.0 Template Removal & Escalation System**: Complete removal of minimalSupport logic and speaker_a~f role templates. System prompt changed from "entertainment writer" to "expert debate strategist" with 5 ESCALATION principles (surface→root, emotional→structural, criticism→alternatives, past→present, individual→systemic). Strict speaker validation now drops turns with invalid speakerIds (template/third-party speakers like host, fact, s1, s2, speaker_a~f) instead of fallback remapping. Logs: `[V68_DROP_TEMPLATE]`, `[V68_DROP_UNKNOWN]`, `[V68_REMAP_LABEL]`.
-   **V68.1 Minimum Speaker Relaxation**: Reduced minimum speaker requirement from 4 to 2 across all validation points. VERDICT v2 route now prioritizes `debateScenario.cast` for complete casting information (instead of extracting only from initial turns). `generateSpeakerSequence`, `stanceCast`, `validateWatchTurns`, `enforceSpeakerRotation`, and Block3 diversity checks all use dynamic minRequiredSpeakers (min 2) to prevent "minimum 4 speakers needed" errors.
-   **V74.0 Unified Perspective Interface**: Standardized data flow between searchClient.ts, routes.ts, and watchModeGenerator.ts. Key features:
    - **speakerId injection**: Pre-generated speaker IDs (`name.replace(/\s+/g, '_').toLowerCase()`) at extraction time, propagated through all pipeline stages.
    - **basis enrichment**: Real evidence text extracted from search result snippets (via `supportive_indices`) and dossier facts, replacing generic polarity labels.
    - **linkedReceiptIds alignment**: Post-FullCatalog remapping logic that converts raw search indices to final catalog IDs after `filterLowTrustSources` filtering.
    - **Catalog change adaptation (V74.0k)**: Always remaps when `supportive_indices` present, ensuring linkedReceiptIds stay aligned when catalogs evolve.
    - **Persistent hookPerspectives**: DB storage of remapped perspectives with both `linkedReceiptIds` and original `supportive_indices` for future re-alignment.
    - **Dynamic label mapping**: Builds speakerIdToLabelMap from watchPerspectives to display famous speakers correctly (e.g., "Cathy Wood" instead of "참여자").
-   **V75.0c Script Label Back-Synchronization**: Extracts real speaker names from LLM-generated script and prioritizes them over stored perspectives. Features `isGenericLabel()` function with comprehensive regex patterns to filter all generic variants ("참여자12", "패널 10", "Speaker_3", "speaker-c", etc.). Script-first label priority ensures real persona names survive end-to-end across Watch and VERDICT v2 pipelines.
-   **V76.0h Real Name Extraction Disabled**: Generic speaker name replacement feature disabled due to high false-positive risk (Korean person/organization name disambiguation is too difficult without NER models). The `isGenericSpeakerName()` and `extractRealPersonNames()` helper functions remain as dormant reference code. System relies on V74.0/V75.0 label mapping from perspectives and script extraction.
-   **V77.0 Prompt-Based Generic Name Prevention**: Added explicit LLM prompt rules to prevent generic speaker names at source. Both `extractPerspectives` (searchClient.ts) and `extractStanceCast` (watchModeGenerator.ts) now include mandatory rules forbidding "참여자", "패널", "Speaker", "Participant", "Guest", "화자", "발언자" and numbered variants. LLM must use specific role names like "팬클럽 회원", "비평가", "업계 관계자", "미디어 분석가" instead.
-   **V78.6 Two-Tier Generic Label Defense**: Complete elimination of generic speaker labels in Watch mode through two-pronged approach:
    - **Upstream (extractPerspectives)**: `isGenericNameUpstream()` detector with 3-tier fallback: (1) role if non-generic, (2) stance-derived words, (3) curated role labels ('정치 분석가', '경제 전문가', etc.). Re-validates replacement candidates to ensure no generic survives.
    - **Downstream (watchModeGenerator)**: `isGenericLabelInline()` detector with speakerId-hash based consistent labeling. Same speaker always gets same fallback label (not turn-index based). Prevents "참여자", "패널", "Speaker", "Participant" and all variants from reaching UI.
-   **V79.0 VERDICT v2 Speaker Label Priority**: Root cause fix for generic speaker labels in VERDICT v2 path. Changed speaker extraction to prioritize `t.speakerLabel` (LLM-generated good labels like "동물 복지 운동가 (expert)") over `t.name` (often contains "참여자"). Features:
    - **isGenericNameV79()**: Comprehensive generic name detection function for VERDICT v2 route.
    - **speakerLabel priority**: Extracts speakers from `debateScenario.turns` using `t.speakerLabel` first, with fallback to `t.name`, then role-based labels.
    - **watchPerspectives sanitization**: Even cached `hookPerspectives` with generic names are sanitized at mapping time using `roleLabelsV79` fallback array.
    - **initialTurns alignment**: Initial 4 turns also use speakerLabel priority for consistency.
    - Logs: `[V79.0_LABEL_FIX]`, `[V79.0_WATCH_SANITIZE]`.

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