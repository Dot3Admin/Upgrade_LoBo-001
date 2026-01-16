# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities. It provides intelligent, multilingual AI assistance to students and faculty through real-time chat, advanced document analysis, and a sophisticated RAG system. The platform offers comprehensive agent management, including multi-agent debates, character orchestration, and a "Canon Lock" mode, all presented via a modern, mobile-first React frontend. The project's vision is to enhance educational experiences, optimize AI responsiveness, improve user satisfaction, and offer powerful administrative tools and analytics.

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
The frontend, built with React 18, TypeScript, and Vite, utilizes Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, and a customizable card-based home layout. Scenario mode employs messenger-style bubbles with pastel colors and specific styling for citations, interactions, and spacing. Mobile-optimized chat layouts include alignment based on speaker and multi-character support with intelligent group chat layouts.

### Technical Implementations
The backend is developed with Node.js, Express.js (TypeScript), and Replit Auth.
-   **Agent System**: Supports category-based, multilingual agents with customizability, expertise-based routing, multi-agent debates, and "Canon Lock" for persona enforcement.
-   **Chat Interface**: Provides real-time messaging, document integration, reactions, notifications, and streaming responses with dual LLM provider support.
-   **Document Processing**: Includes AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
-   **Master Admin System**: Features a dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations. It also incorporates a high-security "Secret Admin Dashboard" with JWT-based authentication for detailed analytics on visitor statistics, API costs, geo-intelligence, device/browser/OS distribution, and growth metrics (DAU/WAU/MAU, stickiness, referrer analysis, creator productivity).
-   **Internationalization**: Offers full multilingual support for both UI and AI responses, including intelligent language detection and persona localization.
-   **AI Response Enhancement**: Focuses on conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
-   **RAG System with Semantic Search**: Utilizes embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL, and a One-Shot Adaptive RAG architecture with an Entity Profile database.
-   **CallNAsk System**: Enables anonymous guest access for public agent chats, featuring Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture, including a debate system. V530.5 rebranded loading screens from "SUMMON" to myDelu logo with multilingual service descriptors (10 languages: Korean, English, Japanese, Spanish, Portuguese, Filipino, Chinese, Thai, Hindi, Russian). Language priority: localStorage selectedCountry > browser language > English default. Character name translation service ensures AI outputs use target-language names. V534 header toolbar improvements: removed language dropdown from CHAT view (kept in HOME), added dedicated like button (Heart icon) for shared works with `handleLikeFanfic` handler calling POST `/api/share/:shareId/like`, changed archive button to FolderOpen icon with purple styling, added clipboard fallback for iOS Safari using `document.execCommand('copy')` when navigator.clipboard fails. V539.1 Character Enrichment: Enhanced characterAnalyzer to return gender (male/female/unknown), ageGroup (10대/20대/30대/40대/50대+), and storyRole (protagonist/love_interest/supporting based on input order). SummonBridge casting board displays `[스토리역할] 연령대 성별 personaLabel` format (e.g., "[주인공] 30대 남성 국가대표 축구 선수"). Gender merge guard preserves existing non-binary values. V539.2 Casting Board UI Refresh: Simplified question format from repetitive long sentences to "[번호]. personaLabel" title with short randomized questions below. Added ROLE_QUESTIONS with role-differentiated tone (protagonist: energetic, love_interest: romantic, supporting: neutral) across 10 languages. Implemented cachedQuestions useMemo to prevent flicker during input. V539.3 Character Limit: Increased MAX_CHARACTERS from 4 to 9 for avatar generation. Added multilingual warning message (10 languages) when casting more than 9 characters. V539.4 Share Title Fix: Changed share title generation from hardcoded "대화" to dynamic "characterInputChips vs... + genreLabel" format (e.g., "홍길동 vs 김철수 로맨스"). Added single quotes around author names in casting header across all 10 languages. V540.0 Archive Load V520 Fix: Fixed Visual Narrative System (V520) not applying when loading fanfics from archive. Root cause was `isScenarioMode = !!selectedGenre` only checking selectedGenre state (async update race condition). Fix: moved effectiveGenre calculation before isScenarioMode, changed to `isScenarioMode = !!(selectedGenre || effectiveGenre)` using 3-tier fallback (turn.sceneGenre > ref > selectedGenre). Now V520 colored dialogue styling works immediately on archive load without waiting for state update.
-   **SUMMON Engines**: A Node-based search engine simulating a podcast studio with dynamic orchestration, and a Debate Engine for structured, evidence-based arguments. Key features include Universal Watch Mode, role-based orchestration, Strong-Claim Filter, anti-repetition logic, Evidence-Grounded Casting Guard, and a Cast Manifest System. It also supports Real-Name People Enrichment, Watch Cancellation, and One-Shot Scene Generation with Character Isolation and Dossier Filtering. The "Me" Character System allows users to participate directly in scenarios with custom personas. Content generation control is token-based with UI adjustments, and character traits are parsed from `이름(설정)` format. Director Mode supports content editing, and Fanfic Options allow customization of Tone, Style, Plot, Trope, and Adult Content (expanded to 10-12 options each in V520). A Scene Continuation Guard and Scene Bridge System prevent repetition and ensure smooth transitions. Genre 2.0 provides fanfic-optimized genres (romance, regression, office, fantasy, comedy, fanfic) with specific prompt guidance and AI auto-fill recommendations. V510.1 fixed routes.ts creative genre check to include all 6 genres. V510.2 implemented Creative Genre Bypass in searchClient.ts (skips turn-based parsing for pure narrative output) and updated CallNAskUnified.tsx to recognize all 6 creative genres for web novel formatting (speaker labels hidden, narration/dialogue separation). V520 added Visual Narrative System with `[이름] "대사"` format for inline dialogue coloring using HSLA hash-based colors, Smart AI Auto-fill button that only fills empty fields with genre-appropriate suggestions (violet highlight for AI-suggested options, clears when user manually selects). V520.17 fixed Scene 2+ genre regression by introducing `activeScenarioGenreRef` for stable genre persistence across scene transitions, supporting both straight and Unicode curly quotes (`"` `"`) in regex patterns, and storing per-turn `sceneGenre` metadata for save/restore resilience. V520.18 added 'school' (학원물/academy) as the 7th creative genre with proper mapping, implemented 3-tier genre fallback (turn.sceneGenre > ref > selectedGenre) for null-genre inheritance, introduced pattern-based rendering that activates V520 styling when `[이름] "대사"` format is detected regardless of genre selection, and installed Universal Sanitizer (SanitizedMarkdown component + stripRoleLabelAndMetadata filter on all ReactMarkdown calls) to eliminate NARRATOR/system tag leakage. V520.22 implemented 3-frame layout for HOME view: fixed header (myDelu logo + user controls), scrollable middle (scenario form), and fixed footer (action bar with 보관함 + AI fill/Next buttons). Created `renderScenarioActionBar()` helper for footer and added `hideActionBar` parameter to `renderSearchInputForm` for flexible rendering.
-   **Share Page System**: Offers a playback system with animation flicker prevention and scroll synchronization.
-   **Knowledge Pool System**: Employs a Hybrid Knowledge Strategy with pre-chat batch search, Progressive Deep Search, and cross-user search result caching. Includes Atomic Session Incineration, Persona Stance Guard, Institutional Persona Alignment, and Language Consistency.
-   **Citation System**: Provides Perplexity-style inline `[n]` citations with non-streaming JSON responses and a link quality gate.
-   **Intervention Engine**: A real-time correction system for inserting FactChecker or Host intervention turns based on validation failures.
-   **Speaker Label Validation**: Prevents generic speaker labels from LLM hallucination.
-   **User Experience Enhancements**: Includes smart auto-scroll, session isolation for card clicks, hierarchical question system, duplicate message consolidation, progressive speaker chip activation, and consecutive speaker prevention.
-   **Persona Orchestration**: Features dynamic mentioned persona extraction, inline objective summary for new conversations, and "Persona Rampage Direct Injection" for LLM-generated titles and casual speech patterns.
-   **Multi-Language Prompt Template System**: Supports ko/en/ja across all debate prompts with language-neutral output.
-   **Turn Guarantee System**: Implements smart retry logic with forced alert messages to ensure minimum turn counts.

### System Design Choices
The project utilizes PostgreSQL (Neon serverless) with Drizzle ORM. The database schema is designed to support users, agents, conversations, messages, documents, card folders, card layouts, guest sessions, and guest analytics, including document embeddings and structured timeline data.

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
-   **Google News RSS Feeds**: For real-time news integration.
-   **Google Custom Search API**: For search functionalities.
-   **yahoo-finance2**: For real-time market data.