# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities, aiming to provide intelligent, multilingual AI assistance to students and faculty. Its core purpose is to enhance educational experiences through real-time chat, advanced document analysis, and a sophisticated RAG system. The project focuses on optimizing AI responsiveness, improving user satisfaction, and offering powerful administrative tools and analytics, including agent management features like multi-agent debates and character orchestration, all presented via a modern, mobile-first React frontend.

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
The frontend, built with React 18, TypeScript, and Vite, utilizes Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, a customizable card-based home layout, and mobile-optimized chat layouts supporting multi-character interactions and scenario mode with messenger-style bubbles.

### Technical Implementations
The backend is built with Node.js, Express.js (TypeScript), and Replit Auth.
-   **Agent System**: Supports category-based, multilingual agents with customizability, expertise-based routing, multi-agent debates, and "Canon Lock" for persona enforcement.
-   **Chat Interface**: Provides real-time messaging, document integration, notifications, and streaming responses with dual LLM provider support.
-   **Document Processing**: Includes AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
-   **Master Admin System**: Features a dashboard for system monitoring, user/agent/document/organization management, QA logs, and detailed analytics.
-   **Internationalization**: Offers full multilingual support for UI and AI responses, including intelligent language detection and persona localization.
-   **AI Response Enhancement**: Focuses on conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
-   **RAG System with Semantic Search**: Utilizes embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL, and a One-Shot Adaptive RAG architecture with an Entity Profile database.
-   **CallNAsk System**: Enables anonymous guest access for public agent chats, featuring Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture, including a debate system. It supports multilingual UI and character name translation, a Visual Narrative System, and a Character Anonymization System.
-   **SUMMON Engines**: Node-based search engine simulating a podcast studio with dynamic orchestration, and a Debate Engine for structured arguments, including Universal Watch Mode, role-based orchestration, anti-repetition logic, and Evidence-Grounded Casting Guard. Fanfic options allow customization of tone, style, plot, trope, and adult content.
-   **Knowledge Pool System**: Employs a Hybrid Knowledge Strategy with pre-chat batch search, Progressive Deep Search, and cross-user search result caching.
-   **Citation System**: Provides Perplexity-style inline `[n]` citations with non-streaming JSON responses and a link quality gate.
-   **Intervention Engine**: A real-time correction system for inserting FactChecker or Host intervention turns.
-   **Persona Orchestration**: Features dynamic mentioned persona extraction, inline objective summary, and "Persona Rampage Direct Injection" for LLM-generated titles and casual speech patterns.
-   **Multi-Language Prompt Template System**: Supports ko/en/ja across all debate prompts with language-neutral output.
-   **V620 Long-Form Creative Fiction Engine**: A single-shot generation system for 8000+ character stories, designed for creative genres, bypassing debate rules, and featuring `기승전결` structure guidance. It includes explicit language enforcement and dialogue emphasis, utilizing real-time streaming for text display.
-   **V640 MyDelu Home Redesign**: Introduces a new stacked card interface for story creation with improved UX, including character input, genre selection, and plot preview.
-   **V645 Special Character Handling System**: Enhances character replacement for self-insert ("나") and K-POP group characters, utilizing a K-POP database for member mapping and auto-expansion of group names.
-   **V648 AI-Generated Title System**: Extends character handling to story titles, allowing AI to generate titles with character placeholders that are replaced with actual names for personalization. Includes robust title policy enforcement.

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
-   **ua-parser-js**: For User-Agent parsing.-   **V648.1 BE Title Generation Support**: `/api/scenario/suggest` endpoint enhanced with `isContentCreation` (ensures title generation on content creation paths) and `skipTitleIfProvided` (skips title when FE already has rawTitle, for cost saving). Title generation uses priority: 1) skipTitleIfProvided=true → skip, 2) emptyFields includes 'title' → generate, 3) isContentCreation=true → generate. Title prompt enforces `{{CHAR_N}}` placeholders with explicit prohibition of real character names. Logging: `[SUGGEST] title_generated=bool, reason=contentCreation|skippedByClient|requestedByEmptyFields`.
-   **V651 Character Name Romanization Prevention**: Enforces `{{CHAR_N}}` placeholder usage in AI-generated titles. Backend prompts explicitly forbid romanized/actual names (e.g., "MINSOO", "민수"). CallNAskUnified validates placeholder presence before accepting AI titles. SharePage falls back to `hydrateStoryTemplate` when rawTitle lacks placeholders, allowing nameMap-based substitution for legacy/malformed titles.
-   **V652 Self-Insert Title Formatting**: AI title generation now treats "나" (self-insert) specially. When "나" is a character, it appears directly in titles without placeholder or parentheses (e.g., "나와 장원영의 로맨스" instead of "나(민수)와 장원영의 로맨스").
-   **Genre Presets i18n Support**: All 50 genre presets now use `labelKey` for multi-language support. Translations are stored in `locales/{lang}/callnask.json` under `genrePresets` section. i18next interpolation handles `{{인물1}}`, `{{인물2}}`, `{{n}}` placeholders. Other languages (es/hi/ja/ph/pt/ru/th/zh) automatically fallback to English.
-   **V653 Korean Particle System**: Automatic Korean particle (조사) selection based on character name endings. `shared/koreanParticles.ts` provides `hasFinalConsonant()` to detect 받침, and `getParticle()` to select correct particles (와/과, 이/가, 을/를, 은/는, 아/야, 으로/로). `hydrateStoryTemplate()` and `hydrateStoryWithSpecialHandling()` now use `hydrateWithParticles()` to automatically correct particles when replacing `{{CHAR_N}}+조사` patterns. Example: `{{CHAR_1}}와 {{CHAR_2}}의` → "민지와 정국의" (민지: no 받침→와, 정국: 받침→과).
-   **V654 SharePage Scroll Fix**: Corrects scroll behavior on SharePage by removing conflicting `overflow-y-auto` from wrapper (conflicts with `min-h-screen`), adding explicit `overflow: auto`, `height: auto`, `position: static` to html/body base styles in index.html, and enforcing scroll-enabling styles with `!important` in useEffect. Document-level scroll now handles overflow correctly instead of relying on wrapper internal scroll.
-   **V654.5 SharePage Scroll Refactor**: Changed wrapper from `min-h-screen` to `h-[100dvh] overflow-y-auto overscroll-contain` creating dedicated scroll container. Added iOS touch scroll support with `webkitOverflowScrolling: 'touch'`. Fixed container padding with `pt-20` for fixed header.
-   **V654.6 SSE Staleness Detection**: Added SSE connection staleness detection to handle server restart scenarios. Tracks `_lastServerMessageTime` and considers connections stale after 30 seconds without messages. Exports `isSSEConnectionStale()` and `forceSSEReconnect()` functions. Updates stale timer on `onopen` and `onmessage` events. Stale connections are automatically closed and reconnected before reuse.
-   **V655 SSE Subscription ACK System**: Room-based SSE subscription model with ACK handshake for guaranteed content streaming. Server-side: SSEClient interface extended with `clientId`, `subscribedRooms`, `serverInstanceId`; `/events` endpoint accepts `subscribe` query parameter and sends `sse_subscribed_ack` event; `broadcastToRoom()` function for room-targeted broadcasts; `agent_streaming_chunk` events include `roomKey` field (format: `gc_{groupChatId}`). Client-side: `ensureSSESubscribed()` function with ACK timeout (2s) and retries (max 2); `shouldDropEvent()` validates roomKey+requestId matching; `connected` and `sse_subscribed_ack` event handlers for subscription state management. Solves "connection alive but not subscribed to room" issue after server restarts.
-   **V656 MyDeluHome Responsive Design System**: Comprehensive 4-breakpoint responsive system for Dark Romance theme. Breakpoints: compact(≤390px), phone(391-480px), large(481-720px), wide(≥721px). Features: token-based sizing (--space-*, --radius-*, --text-*, --control-h-*), accordion policy (single-open for compact/phone), bottom-sheet dropdowns for small screens, keyboard-aware CTA with visualViewport API, safe-area-inset-bottom support. Scroll lock uses single ScrollLockManager (`shared/scrollLock.ts`) - direct `document.body.style.overflow` manipulation forbidden. Height rules: no fixed html/body/#root heights, document scroll preserved. Test matrix: iPhone X (375x812), iPhone 15 Pro Max, Android 360x800, Android 412x915.
-   **V657 3-Level Viewport State System**: Evolved from V656 to a simpler 3-level system: Large (width>480), Medium (width 391-480), Small (width≤390 OR height≤649 OR keyboard open). `useViewportState()` hook with CSS-aligned breakpoints (390/480) adds `keyboard-open`, `viewport-small/medium/large` classes to html for CSS reactivity. Small state UX: single active card (accordion lock), CTA fixed with safe-area-inset-bottom, compact mode when keyboard. CSS token system responds to html classes for typography/spacing reduction. Card hierarchy: brightness(0.85/0.95/1.05) + shadows via `card-layer-*` classes. Design principle: NO BORDERS (backgrounds + shadows only). See RESPONSIVE_SPEC.md for test matrix and implementation details.
-   **V658 Apple HIG Responsive Design System**: Redesigned token system based on Apple Human Interface Guidelines. Breakpoints: Large (≥430px, iPhone 15 Pro Max baseline), Medium (375-429px, iPhone X~14), Small (<375px or keyboard). HIG standards: body text 17px, touch targets 44x44px minimum, button height 44px+, 8px grid system. Typography scales: Large 17px body, Medium 15px (0.9x), Small 14px (0.85x). All interactive elements (CTA, chips, delete buttons) maintain 44px minimum touch target across all breakpoints. CSS variables: --input-h, --input-text, --cta-h, --cta-text, --chip-h, --chip-px used throughout MyDeluHome.
-   **V659 Content Disappearance Prevention System**: Fixes "이어쓰기" (Continue Writing) causing blank screen. Three-layer defense: (1) Deferred Library Protection - `loadedDisplayedMessagesLengthRef.current = 0` no longer called immediately on Director's Note submit; cleared only in scenarioMutation onSuccess after server confirms generation. (2) V594 useEffect Recovery - dependency array expanded from `[messages]` to `[messages, viewMode]`; HOME mode early return now allows rendering when messages exist but displayedMessages is empty (HMR/reload recovery). (3) SSE Failure Fallback - when `ensureSSESubscribed()` fails, an 8-second delayed API refetch is triggered; V639 force-clear timeout also triggers refetch. Rule: SSE is optimization only; failure always falls back to API refetch. Logged as `[SSE_FAIL_FALLBACK]` and `[🎬 V659]`.
