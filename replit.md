# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities. It provides intelligent, multilingual AI assistance to students and faculty through real-time chat, advanced document analysis, and a sophisticated RAG system. The platform offers comprehensive agent management, including multi-agent debates and character orchestration, all presented via a modern, mobile-first React frontend. The project aims to enhance educational experiences, optimize AI responsiveness, improve user satisfaction, and provide powerful administrative tools and analytics.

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
The frontend, built with React 18, TypeScript, and Vite, utilizes Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, a customizable card-based home layout, and mobile-optimized chat layouts with multi-character support and intelligent group chat layouts. Scenario mode employs messenger-style bubbles with pastel colors and specific styling for citations and interactions.

### Technical Implementations
The backend is developed with Node.js, Express.js (TypeScript), and Replit Auth.
-   **Agent System**: Supports category-based, multilingual agents with customizability, expertise-based routing, multi-agent debates, and "Canon Lock" for persona enforcement.
-   **Chat Interface**: Provides real-time messaging, document integration, reactions, notifications, and streaming responses with dual LLM provider support.
-   **Document Processing**: Includes AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
-   **Master Admin System**: Features a dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations. A "Secret Admin Dashboard" offers detailed analytics on visitor statistics, API costs, geo-intelligence, and growth metrics.
-   **Internationalization**: Offers full multilingual support for both UI and AI responses, including intelligent language detection and persona localization.
-   **AI Response Enhancement**: Focuses on conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
-   **RAG System with Semantic Search**: Utilizes embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL, and a One-Shot Adaptive RAG architecture with an Entity Profile database.
-   **CallNAsk System**: Enables anonymous guest access for public agent chats, featuring Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture, including a debate system. It includes multilingual support for UI elements and character name translation. The Visual Narrative System (`[이름] "대사"` format) provides inline dialogue coloring and smart AI auto-fill suggestions for creative genres like romance, regression, and fantasy. A Character Anonymization System allows for character name replacement in shared fanfics. V520.21: Fixed Visual Narrative System bug where `stripRoleLabelAndMetadata()` was removing `[이름] "대사"` speaker tags before V520 parsing. Solution: (1) Placeholder protection system extracts V520 patterns before sanitization using `__V520_SPEAKER_N__` placeholders and restores them after, (2) Speaker name normalization registry maps multilingual name variations (Korean 윤아/English Younha) from CharacterMetadata.nameVariations to canonical displayName for consistent HSLA color hashing, (3) 30-character limit (`{1,30}` regex) distinguishes speaker tags from long scene descriptions like `[Rooftop observatory...]`, (4) useMemo-based pre-render seeding ensures canonical names drive initial color hashes. Changes synchronized across CallNAskUnified.tsx and SharePage.tsx. V520.22: Added `rawContent` field to SavedFanficTurn and WatchModeTurn interfaces to preserve original V520 patterns through save/share pipeline. The rawContent stores unsanitized AI-generated content with `[이름] "대사"` tags while content field can be edited. Share flow now uses `rawContent || content` fallback for backward compatibility with legacy fanfics. V520.22.1: Fixed SharePage isNarration check that was incorrectly marking V520 patterns as narration due to `startsWith('[')` condition. Added `hasV520Pattern` regex to detect `[name] "dialogue"` format and exclude it from narration handling, ensuring colored dialogue renders through WebNovelContent. Also expanded CREATIVE_GENRES array to include all genres (romance, possession, regression, office, fantasy, comedy, fanfic, school, other) for proper isWebNovelFormat detection. V520.22.2: Critical fix for hasV520Pattern regex - removed `^` anchor because V520 patterns `[이름] "대사"` appear THROUGHOUT content (not just at start) after NARRATOR prefixes like `**⚖️ __NARRATOR__**\n\n...`. Restructured isNarration logic so any message containing V520 patterns bypasses narration handling and routes to WebNovelContent for colored dialogue rendering. V541.5: Fixed SharePage hydration fallback - when storyTemplate lacks structured `[MSG_IDX]:::` format, now applies `hydrateStoryTemplate()` to replace `{{CHAR_N}}` placeholders with actual character names. Previously, parsing failure returned unhydrated messages, causing V520 to extract `{{CHAR_1}}` as speaker name instead of real names, resulting in identical colors for all dialogues. V541.8: Fixed SharePage dialogue color inconsistency - added `startingDialogueIndex` prop to WebNovelContent and `countDialoguesInContent()` helper function to pre-calculate cumulative dialogue indices across all messages. This ensures dialogue colors are continuous across multiple messages, matching CallNAskUnified behavior where different dialogues get different colors even when split across messages. V541.9: Fixed SharePage cast name color consistency - added `registerCastNamesFromNameMap()` function that registers user-cast names (e.g., 손예지, 이명복) into `speakerNameNormalizationRegistry` during `handleSummonComplete()`. This ensures hydrated content with cast names receives proper HSLA colors, as the registry now maps cast names as canonical names. Color cache is cleared before registration to force fresh color generation. V541.10: Fixed Korean cast name color collapse - modified `registerSpeakerVariations()` to register each speaker as their own canonical name instead of mapping all speakers to `speakers[0]`. Previous bug caused all Korean names to receive the same HSLA color when registry was empty. New logic: each speaker registers `speakerNameNormalizationRegistry.set(normalizedName, name)` ensuring independent color hashes for 도널드, 테일러 etc. V541.11: Added automatic name translation to match story language. When user inputs character name in different language (e.g., "윤아" for English story), the Gemini-powered character analyzer now translates names to story language (e.g., "윤아" → "Yoona"). The `translatedName` field added to `CharacterAnalysisResult` interface in `server/services/characterAnalyzer.ts`, with prompt updates for translation instructions. Frontend `CallNAskUnified.tsx` merges `translatedName` as `displayName` and adds original name to `nameVariations` for color registry consistency. This ensures AI-generated story content uses language-consistent character names while maintaining proper HSLA color hashing.
-   **SUMMON Engines**: Node-based search engine simulating a podcast studio with dynamic orchestration, and a Debate Engine for structured, evidence-based arguments. Key features include Universal Watch Mode, role-based orchestration, anti-repetition logic, Evidence-Grounded Casting Guard, Cast Manifest System, Real-Name People Enrichment, and Director Mode for content editing. Fanfic Options allow customization of Tone, Style, Plot, Trope, and Adult Content. A Scene Continuation Guard and Scene Bridge System prevent repetition.
-   **Share Page System**: Offers a playback system with animation flicker prevention and scroll synchronization. V542: Auto-Save Before Share feature automatically saves content to archive when users click Share without having saved first. Uses synchronous `doSaveAndGetId(showToast)` helper that extracts save logic and returns fanfic ID. The `overrideFanficId` parameter in `executeShare` bypasses React state update delay by passing newly saved ID directly. For anonymization flow, `pendingShareData` carries `fanficIdForShare` through animation to completion handler. Translation keys added: `autoSaved`, `autoSavedBeforeShare`, `autoSaveBeforeShareFailed`.
-   **Knowledge Pool System**: Employs a Hybrid Knowledge Strategy with pre-chat batch search, Progressive Deep Search, and cross-user search result caching. Includes Atomic Session Incineration, Persona Stance Guard, Institutional Persona Alignment, and Language Consistency.
-   **Citation System**: Provides Perplexity-style inline `[n]` citations with non-streaming JSON responses and a link quality gate.
-   **Intervention Engine**: A real-time correction system for inserting FactChecker or Host intervention turns based on validation failures.
-   **Speaker Label Validation**: Prevents generic speaker labels from LLM hallucination.
-   **User Experience Enhancements**: Includes smart auto-scroll, session isolation for card clicks, hierarchical question system, duplicate message consolidation, progressive speaker chip activation, and consecutive speaker prevention.
-   **Persona Orchestration**: Features dynamic mentioned persona extraction, inline objective summary for new conversations, and "Persona Rampage Direct Injection" for LLM-generated titles and casual speech patterns.
-   **Multi-Language Prompt Template System**: Supports ko/en/ja across all debate prompts with language-neutral output.
-   **Turn Guarantee System**: Implements smart retry logic with forced alert messages to ensure minimum turn counts.

### System Design Choices
The project utilizes PostgreSQL (Neon serverless) with Drizzle ORM. The database schema supports users, agents, conversations, messages, documents, card folders, card layouts, guest sessions, and guest analytics, including document embeddings and structured timeline data.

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