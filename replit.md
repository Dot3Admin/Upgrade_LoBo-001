# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities. Its primary purpose is to provide intelligent, multilingual AI assistance to students and faculty, enhancing educational experiences through real-time chat, advanced document analysis, and a sophisticated RAG system. The project aims to optimize AI responsiveness, improve user satisfaction, and offer powerful administrative tools and analytics, including advanced agent management features like multi-agent debates and character orchestration, all presented via a modern, mobile-first React frontend.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

### Work Scope Restriction
-   **Primary work target**: SUMMON/CallNAsk (`/callnask/` path, `CallNAskUnified.tsx`, etc.)
-   **Do not modify without explicit request**:
    -   Group chat (`/group-chat/` path, `GroupChat.tsx`, etc.)
    -   Embed mode (`/embed/` path, `EmbedChat.tsx`, etc.)
-   All work, including improving chatbot response quality and adding features, applies only to SUMMON/CallNAsk.

## System Architecture
### UI/UX Decisions
The frontend, built with React, TypeScript, and Vite, uses Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, a customizable card-based home layout, and mobile-optimized chat layouts supporting multi-character interactions and scenario mode with messenger-style bubbles, adhering to Apple Human Interface Guidelines.

### Technical Implementations
The backend uses Node.js, Express.js (TypeScript), and Replit Auth.
-   **Agent System**: Supports category-based, multilingual agents with customizability, expertise-based routing, multi-agent debates, and persona enforcement.
-   **Chat Interface**: Provides real-time messaging, document integration, notifications, and streaming responses with dual LLM provider support.
-   **Document Processing**: Includes AI summarization, key point extraction, full-text indexing, and OCR support.
-   **Master Admin System**: Features a dashboard for system monitoring, user/agent/document/organization management, QA logs, and detailed analytics.
-   **Internationalization**: Offers full multilingual support for UI and AI responses, including intelligent language detection and persona localization.
-   **AI Response Enhancement**: Focuses on conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
-   **RAG System with Semantic Search**: Utilizes embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL, and a One-Shot Adaptive RAG architecture with an Entity Profile database.
-   **CallNAsk System**: Enables anonymous guest access, featuring Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture, including a debate system, multilingual UI, character name translation, a Visual Narrative System, and a Character Anonymization System.
-   **SUMMON Engines**: Node-based search engine simulating a podcast studio with dynamic orchestration, and a Debate Engine for structured arguments, including Universal Watch Mode, role-based orchestration, anti-repetition logic, and Evidence-Grounded Casting Guard, with options for fanfic customization.
-   **Knowledge Pool System**: Employs a Hybrid Knowledge Strategy with pre-chat batch search, Progressive Deep Search, and cross-user search result caching.
-   **Citation System**: Provides Perplexity-style inline citations with non-streaming JSON responses and a link quality gate.
-   **Intervention Engine**: A real-time correction system for inserting FactChecker or Host intervention turns.
-   **Persona Orchestration**: Features dynamic mentioned persona extraction, inline objective summary, and "Persona Rampage Direct Injection" for LLM-generated titles and casual speech patterns.
-   **Multi-Language Prompt Template System**: Supports ko/en/ja across all debate prompts with language-neutral output.
-   **Long-Form Creative Fiction Engine**: A single-shot generation system for 8000+ character stories, designed for creative genres, bypassing debate rules, and featuring `기승전결` structure guidance. It includes explicit language enforcement and dialogue emphasis, utilizing real-time streaming for text display.
-   **MyDelu Home Redesign**: Introduces a new stacked card interface for story creation with improved UX, including character input, genre selection, and plot preview.
-   **AddCharacterDropdown System**: Replaces "나 추가" button with "인물 추가" dropdown supporting "나" (self), existing favorites list, and "+ 최애 추가" (create favorite character). Features progressive unlock gating (1 + floor(fanficsCreated/50)), unified localStorage structure (me/favorites/stats in myDeluPrefs), and reusable CharacterSettingsModal with mode='me'|'favorite'. Includes name validation (no parentheses), dynamic modal title, and 10-language i18n. `incrementTotalCreated()` is called on scenarioMutation.onSuccess.
-   **Library Card Redesign (보관함)**: Features a no-border card design with role-based character chips, a complex genre string, and metadata display.
-   **Special Character Handling System**: Enhances character replacement for self-insert ("나") and K-POP group characters, utilizing a K-POP database for member mapping and auto-expansion.
-   **AI-Generated Title System (TG_v3)**: Standalone module with `generateTitle()` function, slot-based internationalization, length constraints, anti-enumeration, and anchor diversity rules. Includes Korean particle system and character placeholder replacement.
-   **SSE Subscription ACK System (V661)**: Room-based SSE subscription using HTTP POST `/events/subscribe` with guards (`waitForClientId()`, `waitForSSEReady()`) to ensure connected state.
-   **Content Disappearance Prevention System**: Three-layer defense including deferred library protection, useEffect recovery, and SSE failure fallback.
-   **Streaming Mutation Guard (V673)**: Prevents data loss during active streaming by disabling 6 action buttons and blocking `handleManualSave`/`handleGoHomeWithCheck` functions using an `isStreamingActive` computed guard.
-   **Streaming-to-DB Content Consistency (V670)**: Render-time `stripWebNovelHeader()` utility removes speaker headers prepended during DB save, applied only to non-streaming WebNovelContent renders.
-   **First Chunk Fallback Timer (V661)**: 8-second safety timeout that forces `isStartingNewSession=false` and triggers refetch if no streaming chunk arrives.
-   **Essential Cleanup Before Guards (V661)**: `scenarioMutation.onSuccess` always executes critical state cleanup before `isResettingRef` guard.
-   **Streaming State Full Reset (V662)**: On Home navigation and new session start, all streaming state is fully reset to prevent stale keys from prior sessions.
-   **Immediate FIRST_CHUNK Indicator OFF (V662)**: `setIsStartingNewSession(false)` and `setIsWaitingForResponse(false)` execute immediately at first chunk reception.
-   **Session Isolation & SSE Reliability (V664)**: Fixes `setIsStreaming` ReferenceError, ensures `isResettingRef` reset, blocks V659 recovery during reset/new sessions, filters messages by `groupChatId` for new sessions, and pre-generates clientId for EventSource. Includes a 3-second refetch fallback on SSE subscription failure.
-   **Streaming Key Transition Flicker Fix (V667)**: `V646.6 FINAL CLEANUP` clears ALL `streamingByKey` entries atomically when a DB message arrives, eliminating key-transition flicker.
-   **Render-Phase Duplicate Suppression (V668)**: Suppresses `streamingMessage` immediately when DB message is already present in `displayedMessages` to achieve 0-frame transition.
-   **Immediate Refetch on FinalMessage & HARD TIMEOUT UI Preservation (V669)**: `finalMessageReceived` handler triggers immediate `queryClient.refetchQueries()` to force DB message into `displayedMessages`, preventing a 3.3-second blank screen after streaming completion.
-   **Featured Content Management System**: Admin-authenticated system for curating and showcasing fanfic examples. Features: DB schema extensions on `share_snapshots` (isFeatured, featuredOrder, featuredAt, featuredNote), session-based admin auth with bcrypt/plaintext fallback, public `/api/featured` endpoint, admin CRUD endpoints (`/api/admin/login`, `/api/admin/logout`, `/api/admin/featured/list`, `/api/admin/featured/set`), and `FeaturedBottomSheet` component in MyDeluHome with swipe-to-dismiss, localStorage "다시 안 보기" persistence, genre emoji mapping, and preview text sanitization. Uses `ADMIN_USERNAME` and `ADMIN_PASSWORD_HASH` secrets.
-   **Web Novel Paragraph Formatting System (V684)**: Post-generation auto-validation and paragraph splitting for creative fiction. Features marker-aware splitting (respects `<<DIALOGUE>>`/`<<NARRATION>>` markers), Korean-aware sentence detection (handles 다/요/죠 endings), max 3 sentences or 380 chars per paragraph, mandatory dialogue/narration separation, and rhythm breaks. Includes prompt-side rules in fanficPromptBuilder.ts and v620CreativePrompt, plus post-processing auto-fix in searchClient.ts.
-   **Alias Token System (v5)**: Appearance-order sequential A/B/C/D labeling for anonymous character display (no A3/A4 group notation). Korean particle auto-correction with lookbehind/lookahead (은→는, 이→가, 을→를, 과→와, 으로→로). Duplicate possessive pattern fix ("A의 A은" → "A는"). `collectTokensByAppearance()` preserves first-occurrence order from text.
-   **Instant Share Preview (Pending Mode)**: SafeShareModal preview button navigates immediately via SPA (wouter `navigate`), storing fanfic data in sessionStorage. SharePage pending mode builds local casting board preview client-side while background-creating the share snapshot. On completion, `navigate(replace: true)` updates the URL to the real shareId. Error handling redirects to home on failure. Timing diagnostics: `[SHARE_PREVIEW][CLICK]`, `[SHARE_PREVIEW][PENDING_MODE]`, `[SHARE_PREVIEW][CREATE_START/OK/ERR]`, `[SHARE_PREVIEW][CLICK_TO_ENTRY]`.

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
-   **Tesseract OCR**: For scanned document text extraction.
-   **Poppler**: For PDF to image conversion.
-   **Sharp**: For image processing.
-   **ua-parser-js**: For User-Agent parsing.