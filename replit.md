# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities, offering intelligent assistance to students and faculty. Its primary purpose is to provide a seamless, multilingual, and personalized AI experience through a modern, mobile-first React frontend. Key capabilities include real-time chat, advanced document analysis, comprehensive agent management, dynamic multi-agent debates with character orchestration, and a "Canon Lock" mode for stringent theological responses. LoBo aims to enhance the educational experience through advanced AI interactions and robust content handling.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

## System Architecture
### UI/UX Decisions
The frontend, built with React 18, TypeScript, and Vite, uses Radix UI and Tailwind CSS for a responsive, mobile-first design. The chat UI is inspired by Apple Messages, with clean flat designs for login and admin interfaces. It features an adaptive color scheme, standardized modals, and consistent button styling. The home layout is card-based, reminiscent of Windows Phone Live Tiles, incorporating 3D flip animations, real-time message previews, customizable grid layouts, folder organization, shortcut cards, and drag-and-drop editing with icon and color customization.

### Technical Implementations
The backend uses Node.js with Express.js (TypeScript, ES modules) and Replit Auth for session-based authentication. Core features include:
-   **Agent System**: Category-based, multilingual agents with custom icons/colors, expertise-based @mention routing, advanced character orchestration for multi-agent debates, and a "Canon Lock" mode. A persona system enforces knowledge domains and maintains speech styles.
-   **Chat Interface**: Real-time messaging, document integration, message reactions, notifications, streaming responses, and dual LLM provider support (OpenAI/Gemini).
-   **Document Processing**: AI summarization, key point extraction, full-text indexing, and agent-linked contextual responses, with OCR support for scanned documents.
-   **Master Admin System**: A dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
-   **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection.
-   **AI Response Enhancement**: Advanced conversational diversity, context-aware personalization, and robust handling of incomplete responses, including multi-turn conversation systems with duplicate response prevention and caching.
-   **RAG System with Semantic Search**: Utilizes embedding-based vector search (OpenAI `text-embedding-3-large` with PostgreSQL `pgvector`), hybrid search (keyword + semantic similarity), multilingual query support, and token optimization. It incorporates a **Smart TTL (Living Knowledge Base)** for automatic freshness management of Google Search results, using Gemini 2.5 Flash for content classification and intelligent expiration dates. A **One-Shot Adaptive RAG** architecture (production-ready as of 2024-11-24) significantly reduces costs through a single-LLM-call workflow, incorporating an Entity Profile database, adaptive TTL, a unified `generateUltimateResponse()` function for all outputs, code-level date filtering, and citation preservation.
-   **Token Optimization Engine**: Intelligent conversation history compression, dynamic context adjustment, and optimized system prompts.
-   **Hybrid Search and Dialog State Management**: Two-tier query strategy for accurate source retrieval and centralized dialog state management.
-   **CallNAsk System**: Anonymous guest access for public agent chats with Gemini-powered character auto-generation, disambiguation, and duplicate prevention. Features a 3-stage fallback system for answer retrieval (LLM knowledge, DB cache, Google Search) and comprehensive guest tracking and analytics. An **Agentic RAG Architecture** (Reasoning → Search → Filter) uses a Chain-of-Thought pattern for query generation. A **Parallel Execution Pipeline** reduces latency for answer generation and perspective extraction. A **Debate-Style Chat Interface** enables interactive perspective-based debates.
-   **AI Character Recommendation**: Multi-language recommendations based on Era/Reality × Perspective/Stance × Role/Position, including "Ordinary Person Characters" across a 4-level maturity system.
-   **Descriptive Persona Architecture**: Preserves character authenticity using priority hierarchies, prohibited phrases, and tone audit logging.
-   **Dynamic Dialogue Template v3**: Advanced conversational rhythm and emotional connectivity for multi-character debates.
-   **Scenario-Based Turn Management**: Combines static relationship matrices with dynamic scenario summaries to enhance multi-agent conversations.
-   **Multi-modal Expressive Avatar System v2 (2024-12-01)**: Dynamic character emotion avatars displayed alongside chat messages. Uses **Google Cloud Vertex AI Imagen 3** (`imagen-3.0-generate-001`) as the primary image generation model with DALL-E 3 fallback. **16 Emotion System**: Supports 16 distinct emotions (기본/neutral, 기쁨/happy, 슬픔/sad, 화남/angry, 단호/determined, 고민/worried, 생각중/thinking, 물음/questioning, 경청/listening, 놀람/surprised, 충격/shocked, 부끄러움/embarrassed, 당황/flustered, 자신감/confident, 거만/arrogant, 피곤/tired). **4×4 Grid Generation**: Generates one 1024×1024 image with 4×4 grid layout per character containing all 16 emotions in a single API call for cost optimization. Grid is sliced into 16 individual 128×128px emotion images. **Satirical Caricature Style**: "Highly exaggerated satirical caricature art style, reminiscent of traditional boardwalk or editorial cartoons. Extremely distorted and amplified facial features, smooth airbrushed skin texture, plain neutral background." Each character prompt emphasizes instantly recognizable distinctive features and physical traits for accurate celebrity/public figure caricatures. **Per-character Fallback**: Each character tries Imagen 3 first, then DALL-E 3 if failed. Features on-demand character avatar generation via `/api/avatars/generate-single` and batch generation via `/api/avatars/generate-batch`. **Korean-English Emotion Mapping**: Automatic mapping from Korean emotion keywords (기쁨→happy, 분노→angry, etc.) to emotion types. **groupChatId-based Avatar Storage**: 16 emotion URL columns in database with backwards compatibility for legacy 4-emotion records. **Messenger-style UI**: 128×128px square avatars (rounded-lg corners) displayed next to message bubbles with emotion-specific border colors.
-   **VERDICT v3.5 "Showrunner PD" (2024-11-26)**: A context-aware debate simulation engine with an 11-Step CoT architecture (Firewall → Universe → Casting → Style → Timeline → Chaos Rhythm → Sharp Fact → Language → **TimeAnchor** → **Archetype** → **LogicalFlow**). Key v3.5 features: (1) **Global Time Anchor**: Establishes a shared Scenario_Context (e.g., "법안 서명 완료, 현재 소송 진행 중") that all characters must reference, preventing Timeline Paradox where one character says "before signing" while another says "after signing"; (2) **Persona Archetype System (Type A/B/C)**: Replaces hardcoded character names (Trump, Biden) with universal archetypes—Type A: The Showman (Rally Mode, 3-5 sentences, emotional outbursts), Type B: The Official (Statement Mode, 2-4 sentences, formal keywords), Type C: The Observer (Briefing Mode, [속보]/[Analysis] headers); (3) **Logical Flow Enforcement**: Prohibits "hit-and-run" Short Bursts like "Fake News!" without follow-up—requires concrete rebuttals with evidence (e.g., "Fake News! 뭐가 가짜냐고? **270억** 계약금 줬잖아!"). Additional features include automatic topic categorization, 4-role archetypes, Chaos Rhythm, sharp fact injection, theatrical elements, personality-based action systems, dynamic speaker icon mapping, aftermath phase, jargon humanization, unknown verdict handling, Silent Tycoon Rule, sophisticated language, recency-biased search (top 3 results with fallback), fact-embedding, and dynamic style extraction.

### System Design Choices
The database uses PostgreSQL (Neon serverless) with Drizzle ORM. The schema supports users, agents, conversations, messages, documents, card folders, card layouts, guest sessions, and guest analytics, including document embeddings. Structured Timeline Data (as of 2024-11-24) is stored in a `timeline_data` (JSONB) field for deterministic historical query disambiguation, employing a lazy migration strategy and a two-tier year extraction process to prevent historical query hallucinations.

## External Dependencies
-   **OpenAI API**: GPT-4o, Vision API, `text-embedding-3-large`, DALL-E 3 (avatar fallback).
-   **Google Gemini API**: Gemini 2.5-pro, 2.5-flash, 2.0-flash, 2.0-flash-lite.
-   **Google Cloud Vertex AI**: Imagen 3 (`imagen-3.0-generate-001`) for avatar generation.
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
-   **ua-parser-js**: User-Agent parsing for guest session tracking.