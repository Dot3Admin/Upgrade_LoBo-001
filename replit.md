# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system for Korean universities, providing intelligent, multilingual AI assistance to students and faculty. Its core purpose is to enhance education through advanced AI interactions, robust content handling, and a sophisticated RAG system. Key capabilities include real-time chat, advanced document analysis, comprehensive agent management with multi-agent debates and character orchestration, and a "Canon Lock" mode. The project aims to optimize AI responses, improve user experience, and offer powerful administrative tools and analytics, ultimately fostering advanced AI interaction within a university setting.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

Work Scope Restriction (중요)
- 기본 작업 대상: SUMMON/CallNAsk (`/callnask/` 경로, `CallNAskUnified.tsx` 등)
- 별도 요청 없으면 수정 금지:
  - 그룹챗 (`/group-chat/` 경로, `GroupChat.tsx` 등)
  - 임베드 모드 (`/embed/` 경로, `EmbedChat.tsx` 등)
- 챗봇 응답 퀄리티 개선, 기능 추가 등 모든 작업은 SUMMON/CallNAsk에만 적용

## System Architecture
### UI/UX Decisions
The frontend uses React 18, TypeScript, and Vite, with Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, and a card-based home layout with customizable grids and drag-and-drop editing, optimized for readability and user experience.

### Technical Implementations
The backend is built with Node.js, Express.js (TypeScript), and Replit Auth. Key features include:
-   **Agent System**: Category-based, multilingual agents with customizability, expertise-based routing, advanced character orchestration, and "Canon Lock" for persona enforcement.
-   **Chat Interface**: Real-time messaging, document integration, reactions, notifications, and streaming responses with dual LLM provider support.
-   **Document Processing**: AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
-   **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
-   **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection and persona localization.
-   **AI Response Enhancement**: Advanced conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
-   **RAG System with Semantic Search**: Employs embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL, and a One-Shot Adaptive RAG architecture with an Entity Profile database.
-   **CallNAsk System**: Enables anonymous guest access for public agent chats with Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture, featuring a debate system.
-   **SUMMON Engines**: Node-based search engine simulating a podcast studio with dynamic orchestration, and a Debate Engine for structured, evidence-based arguments with dynamic stakeholder casting. Features Universal Watch Mode with 30-turn 3-act dramatic structure, role-based orchestration, Strong-Claim Filter, anti-repetition logic, and TRACE_ID debugging. Includes Evidence-Grounded Casting Guard, Structured Casting Logs, and Guarded Casting Contract for evidence-based persona grounding, and Cache Key Enhancement for preventing cache collisions. The Three-Block Architecture (V60.5) includes FactPack for catalog building, StanceCast for persona extraction, and Dialogue generation grounded in FactPack. The Session-Based Watch Lease System (V60.8) ensures proper chat room isolation by managing session-scoped Watch job control.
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
-   **Multi-Persona Story Engine (V64.0)**: Dossier caching, speaker rotation enforcement, and enhanced `TypingMetaV64` with varied tempo waves.
-   **Strong-Claim Guard (V64.1)**: Complete Dossier interface with `facts`, `unknowns`, `timeline`, `allowedEntities`, `stakeholders`, and `claims`. `generateDossier()` extracts facts only from search results, and `validateWatchTurns()` validates `linkedReceiptIds` against `dossier.facts.catalogId` and enforces entity validation.
-   **Intervention Engine (V66.1)**: Real-time correction system that inserts FactChecker or Host intervention turns instead of full regeneration when validation fails. It applies refined rules for speaker growth, evidence injection, artifact tagging, depth escalation, and length floor, using recovery templates and speaker ID matching.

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