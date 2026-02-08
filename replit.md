# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities. It aims to provide intelligent, multilingual AI assistance to students and faculty, enhancing educational experiences through real-time chat, advanced document analysis, and a sophisticated RAG system. The project focuses on optimizing AI responsiveness, improving user satisfaction, and offering powerful administrative tools and analytics, including agent management features like multi-agent debates and character orchestration, all presented via a modern, mobile-first React frontend.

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
The frontend, built with React, TypeScript, and Vite, uses Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, a customizable card-based home layout, and mobile-optimized chat layouts supporting multi-character interactions and scenario mode with messenger-style bubbles. The responsive design system utilizes token-based sizing, accordion policies for small screens, and bottom-sheet dropdowns, adhering to Apple Human Interface Guidelines for touch targets and typography.

### Technical Implementations
The backend uses Node.js, Express.js (TypeScript), and Replit Auth.
-   **Agent System**: Supports category-based, multilingual agents with customizability, expertise-based routing, multi-agent debates, and persona enforcement.
-   **Chat Interface**: Provides real-time messaging, document integration, notifications, and streaming responses with dual LLM provider support.
-   **Document Processing**: Includes AI summarization, key point extraction, full-text indexing, and OCR support.
-   **Master Admin System**: Features a dashboard for system monitoring, user/agent/document/organization management, QA logs, and detailed analytics.
-   **Internationalization**: Offers full multilingual support for UI and AI responses, including intelligent language detection and persona localization.
-   **AI Response Enhancement**: Focuses on conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
-   **RAG System with Semantic Search**: Utilizes embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL, and a One-Shot Adaptive RAG architecture with an Entity Profile database.
-   **CallNAsk System**: Enables anonymous guest access, featuring Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture, including a debate system. It supports multilingual UI, character name translation, a Visual Narrative System, and a Character Anonymization System.
-   **SUMMON Engines**: Node-based search engine simulating a podcast studio with dynamic orchestration, and a Debate Engine for structured arguments, including Universal Watch Mode, role-based orchestration, anti-repetition logic, and Evidence-Grounded Casting Guard. It also includes options for fanfic customization.
-   **Knowledge Pool System**: Employs a Hybrid Knowledge Strategy with pre-chat batch search, Progressive Deep Search, and cross-user search result caching.
-   **Citation System**: Provides Perplexity-style inline citations with non-streaming JSON responses and a link quality gate.
-   **Intervention Engine**: A real-time correction system for inserting FactChecker or Host intervention turns.
-   **Persona Orchestration**: Features dynamic mentioned persona extraction, inline objective summary, and "Persona Rampage Direct Injection" for LLM-generated titles and casual speech patterns.
-   **Multi-Language Prompt Template System**: Supports ko/en/ja across all debate prompts with language-neutral output.
-   **V682 Example Injection Elimination**: Complete removal of hardcoded few-shot example sentences across all prompt builders (literaryFewShots.ts, searchClient.ts, fanficPromptBuilder.ts, genreRegistry.ts) to prevent weather/setting/prop bias contamination. Rules-only directives replace all concrete sample text. Sensory constraint normalized to "max 1 sensory description per scene, 1 sentence limit" across all files. Brand references (Nike/Starbucks/Amazon/Coupang) removed from translationService.ts. Empty few-shot constants maintained for backward compatibility. **V682.LOC Location Diversity System**: Mandatory anti-café directive injected into both `generateV680Preview` and auto-recommend prompts when no location is specified. Pool of 22 diverse locations (apartment, rooftop, bar, hospital, library, etc.) seeds each generation. Verified: 0/10 café default after fix (was 19/20 before). Bug fixes: `adultContent` destructuring added to auto-recommend route, `source` undefined error fixed, phase2 diagnostic wrapped in try-catch for missing `lockedConstraints`.
-   **V681 Multilingual Directive System**: All 5 directive systems (TONE/STYLE/PLOT/GENRE/TROPE) plus the V642 autonomous engine header, V646.10 output contract, V646.11 anti-cliché rules, V520.7/V520.8 format rules, V646.9 readability rules, V643 user directives, and V521 scenario settings are now language-aware via `getLocalizedDirective()` function and `isKo` conditional branching. Korean for `ko`, English for all other languages. Combined with V600 Cultural Styles for per-language narrative flavor.
-   **Long-Form Creative Fiction Engine**: A single-shot generation system for 8000+ character stories, designed for creative genres, bypassing debate rules, and featuring `기승전결` structure guidance. It includes explicit language enforcement and dialogue emphasis, utilizing real-time streaming for text display.
-   **MyDelu Home Redesign**: Introduces a new stacked card interface for story creation with improved UX, including character input, genre selection, and plot preview.
-   **Library Card Redesign (보관함)**: No-border card design using backgrounds + shadows + brightness for visual hierarchy. Role-based character chips (main=pink, partner=purple, supporting=slate). Complex genre string combining genre + relationship + location + tropes. `coreSituation` field used as "보고싶은 장면" preview with italic styling. Metadata shows date (Calendar icon), views, likes. Original character names displayed without anonymization.
-   **Special Character Handling System**: Enhances character replacement for self-insert ("나") and K-POP group characters, utilizing a K-POP database for member mapping and auto-expansion of group names.
-   **AI-Generated Title System (TG_v3)**: Standalone `titleGenerator.ts` module with `generateTitle()` function. Uses slot-based internationalization: SLOT A (Irreversible Event), SLOT B (Relationship State Change), SLOT C (Concrete Anchor: time/object/place). Enforces max 1 comma per title, Korean 14-22 chars, other languages 4-8 words. Anti-enumeration constraints prevent "X, Y, Z" listing patterns. Anchor diversity rule avoids reusing topic keywords as anchors. Logging tracks `reqId`, `TITLEGEN_PROMPT_HASH`, `TITLEGEN_USED`, `SUGGEST_TITLE_SET` for full traceability. Includes Korean particle system for grammatical correctness and character placeholder replacement.
-   **SSE Subscription ACK System (V661)**: Room-based SSE subscription using HTTP POST `/events/subscribe` endpoint (no EventSource replacement). Includes `waitForClientId()` and `waitForSSEReady()` guards to ensure connected state before subscribing. ACK flows through existing `onmessage` pipeline.
-   **Content Disappearance Prevention System**: Three-layer defense including deferred library protection, useEffect recovery, and SSE failure fallback to prevent blank screens after content generation.
-   **Streaming Mutation Guard (V673)**: Prevents data loss during active streaming by disabling 6 action buttons (save, share, edit, continue writing/directors note, home, library) using `isStreamingActive` computed guard. Guard condition: `hasFirstStreamChunk || isWaitingForResponse || latestStreamingKey`. Also blocks `handleManualSave` and `handleGoHomeWithCheck` at function level for defense-in-depth.
-   **Streaming-to-DB Content Consistency (V670)**: Render-time `stripWebNovelHeader()` utility removes speaker headers (`**icon name**\n\n`) prepended during DB save at server/routes.ts line 11575. Applied only to non-streaming WebNovelContent renders, preserving streaming content as-is. Safety: only strips leading `**...**\n\n` patterns (max 60 chars in header), requires remaining content >= 10 chars. Watch Mode also applies the same strip.
-   **First Chunk Fallback Timer (V661)**: 8-second safety timeout that forces `isStartingNewSession=false` and triggers refetch if no streaming chunk arrives, preventing permanent blank screens when SSE fails.
-   **Essential Cleanup Before Guards (V661)**: `scenarioMutation.onSuccess` always executes critical state cleanup (isStartingNewSession, pendingSessionType, isWaitingForResponse) before `isResettingRef` guard, preventing UI lockups.
-   **Streaming State Full Reset (V662)**: On Home navigation and new session start, all streaming state is fully reset: `streamingByKey`, `latestStreamingKey`, `initialStreamingKeyRef`, `completedKeysRef`, `streamingKeyForCompletionRef`, `hasFirstStreamChunk`, and `_streamStateMap` (useSSE module-level). Prevents stale keys from prior sessions blocking new streaming render. Server sends cumulative snapshots; `normalizeStreamingContent` extracts deltas; FE_STREAM logs now track delta-based totals.
-   **Immediate FIRST_CHUNK Indicator OFF (V662)**: `setIsStartingNewSession(false)` and `setIsWaitingForResponse(false)` execute immediately in the `handleAgentStreaming` handler at first chunk reception, bypassing the previous `useEffect` one-render-cycle delay.
-   **Session Isolation & SSE Reliability (V664)**: Fixed `setIsStreaming` ReferenceError in resetChatMutation. `isResettingRef` guaranteed to reset in both onSuccess/onError. V659 recovery now blocks during `isResettingRef=true` or `pendingSessionType="new"`. V592.10 filters messages by current `groupChatId` during NEW sessions to prevent cross-session leakage. Pre-generated clientId passed in EventSource URL eliminates 5s `waitForClientId` timeout. 3-second refetch fallback on SSE subscription failure complements the 8-second general fallback timer.
-   **Streaming Key Transition Flicker Fix (V667)**: When server changes streaming key mid-stream (e.g., anchor_teaser `469:-1` → `469:423`), `initialStreamingKeyRef` and `latestStreamingKey` stay on old key. New key content silently accumulates in `streamingByKey[newKey]` without rendering. V646.6 FINAL CLEANUP clears ALL `streamingByKey` entries atomically (including orphaned keys) when DB message arrives. Eliminates key-transition flicker (3814→12 char drop).
-   **Render-Phase Duplicate Suppression (V668)**: Eliminates completion-phase flicker caused by 1-render-cycle gap between `displayedMessages` receiving DB message and V646.6 useEffect clearing streaming state. In the render logic, checks `pendingStreamCleanupRef.messageId` against `displayedMessages` to suppress `streamingMessage` immediately when DB message is already present, achieving 0-frame transition without relying on useEffect timing.
-   **Immediate Refetch on FinalMessage & HARD TIMEOUT UI Preservation (V669) ✅ RESOLVED**: Root cause fix for 3.3-second blank screen after streaming completion. When `hasFirstStreamChunk=true`, `refetchInterval=false` disabled polling, preventing DB messages from reaching `displayedMessages`. V646.6 could never fire before HARD TIMEOUT. Fix: (1) `finalMessageReceived` handler triggers immediate `queryClient.refetchQueries()` to force DB message into `displayedMessages` within ~500ms, enabling V646.6 atomic cleanup before HARD TIMEOUT; (2) HARD TIMEOUT no longer clears `streamingByKey`/`latestStreamingKey` when `finalMessageReceived` was received—only resets `hasFirstStreamChunk` to re-enable polling as safety net; (3) Diagnostic timestamps at finalMessageReceived, HARD TIMEOUT, and displayedMessages arrival for zero-gap verification. **⚠️ CRITICAL: finalMessageReceived에서 즉시 refetch를 제거하면 HARD TIMEOUT flicker가 재발함. 이 refetch 호출은 절대 제거하지 말 것.**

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