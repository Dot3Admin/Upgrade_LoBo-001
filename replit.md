# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities. Its primary purpose is to provide intelligent, multilingual AI assistance to students and faculty through real-time chat, advanced document analysis, and a sophisticated RAG system. The project aims to enhance educational experiences, optimize AI responsiveness, improve user satisfaction, and offer powerful administrative tools and analytics. It also includes comprehensive agent management features like multi-agent debates and character orchestration, all accessible via a modern, mobile-first React frontend.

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
The frontend, built with React 18, TypeScript, and Vite, leverages Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. Key features include an adaptive color scheme, standardized components, a customizable card-based home layout, and mobile-optimized chat layouts supporting multi-character interactions. Scenario mode uses messenger-style bubbles with specific styling for citations and dialogue.

### Technical Implementations
The backend uses Node.js, Express.js (TypeScript), and Replit Auth.
-   **Agent System**: Supports category-based, multilingual agents with customizability, expertise-based routing, multi-agent debates, and "Canon Lock" for persona enforcement.
-   **Chat Interface**: Provides real-time messaging, document integration, notifications, and streaming responses with dual LLM provider support.
-   **Document Processing**: Includes AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
-   **Master Admin System**: Features a dashboard for system monitoring, user/agent/document/organization management, QA logs, and detailed analytics.
-   **Internationalization**: Offers full multilingual support for UI and AI responses, including intelligent language detection and persona localization.
-   **AI Response Enhancement**: Focuses on conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
-   **RAG System with Semantic Search**: Utilizes embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL, and a One-Shot Adaptive RAG architecture with an Entity Profile database.
-   **CallNAsk System**: Enables anonymous guest access for public agent chats, featuring Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture, including a debate system. It supports multilingual UI and character name translation, a Visual Narrative System for inline dialogue coloring and smart AI auto-fill, and a Character Anonymization System. Includes a 4-stage fallback system for character preservation in creative genres.
-   **SUMMON Engines**: Node-based search engine simulating a podcast studio with dynamic orchestration, and a Debate Engine for structured arguments. Features include Universal Watch Mode, role-based orchestration, anti-repetition logic, Evidence-Grounded Casting Guard, Cast Manifest System, Real-Name People Enrichment, and Director Mode. Fanfic Options allow customization of Tone, Style, Plot, Trope, and Adult Content.
-   **Share Page System**: Offers a playback system with animation flicker prevention and scroll synchronization, including an auto-save feature before sharing.
-   **Knowledge Pool System**: Employs a Hybrid Knowledge Strategy with pre-chat batch search, Progressive Deep Search, and cross-user search result caching. Includes Atomic Session Incineration, Persona Stance Guard, Institutional Persona Alignment, and Language Consistency.
-   **Citation System**: Provides Perplexity-style inline `[n]` citations with non-streaming JSON responses and a link quality gate.
-   **Intervention Engine**: A real-time correction system for inserting FactChecker or Host intervention turns.
-   **Speaker Label Validation**: Prevents generic speaker labels from LLM hallucination.
-   **User Experience Enhancements**: Includes smart auto-scroll, session isolation for card clicks, hierarchical question system, duplicate message consolidation, progressive speaker chip activation, and consecutive speaker prevention.
-   **Persona Orchestration**: Features dynamic mentioned persona extraction, inline objective summary, and "Persona Rampage Direct Injection" for LLM-generated titles and casual speech patterns.
-   **Multi-Language Prompt Template System**: Supports ko/en/ja across all debate prompts with language-neutral output.
-   **Turn Guarantee System**: Implements smart retry logic with forced alert messages to ensure minimum turn counts.
-   **Scene Description Echo Prevention**: Prevents AI from copying Director's Note "coreSituation" text verbatim into responses.
-   **Title System**: Automatic title generation with collision detection, copyright/portrait rights warning dialogs, bidirectional title editing, and real-time synchronization across interfaces with i18n support.
-   **Narrative State Management System**: Prevents narrative loops, spatial hallucination, and character state rollbacks across multi-scene fanfic generation through event tracking, scene anchoring, character relationship tracking, and bilingual constraint prompts.
-   **Plot Originality System**: Prevents AI from copying hardcoded few-shot example plots using abstract style guidelines, dynamic character extraction, and explicit originality guards.
-   **Adult Narrative System**: High-intensity adult content mode with configurable intensity levels, sensory overload integration, psychological tension, and adult web novel vocabulary.
-   **Disclaimer & Terms Localization**: Centralized multilingual disclaimer/terms system supporting 11 languages with country-code based lookup and consistent structure.
-   **Footer i18n**: Homepage footer text localization for 10 languages.
-   **Info Dropdown Button**: Replaces LegalShieldBadge with an info dropdown menu including anonymization protection, disclaimer/terms, and bug reporting.
-   **Global Adult Verification System**: Regional adult labeling with one-time persistent consent, supporting language-based labels (+19/+18) and i18n for consent messages.
-   **Multilingual Speaker Detection System**: Universal speaker detection for the Visual Narrative System across all languages using various linguistic patterns to ensure consistent character dialogue colors.
-   **Response Waiting State Fix**: Prevents timeout popups when AI content is already displayed.
-   **AI Story Flow Multilingual System**: Full multilingual support for `/api/scenario/ai-recommend` endpoint, ensuring parity between Korean and English prompt templates.
-   **Cultural Narrative Style System**: Culturally-adapted AI fanfic generation for 10 languages, utilizing language-specific narrative styles, tropes, and dialogue patterns.
-   **V620 Long-Form Creative Fiction Engine**: Single-shot generation system for 8000+ character complete stories, replacing the previous multi-scene approach. Features: 1) Dedicated `v620CreativePrompt` for creative genres (romance, fantasy, fanfic, etc.) that bypasses all debate-format rules, 2) Complete separation of creative vs debate prompt paths - creative genres use standalone novel-writing prompts without turn limits or "|||" separators, 3) Length validation with bounded retry loop (MAX_LENGTH_RETRIES=2, MIN_CREATIVE_LENGTH=8000, ACCEPTABLE_LENGTH=5000) - retries with progressively stronger enforcement prompts until 8000자 target is met, 4) Conditional disabling of debate rules (Three Golden Rules, stakeholderEnforcementHeader turn limits) when `isCreativeGenreGlobal=true`, 5) `기승전결` structure guidance (도입 2000자 → 전개 3500자 → 위기 3500자 → 결말 3000자 = 12,000자 목표), 6) **V620.1 Language Enforcement**: Explicit `sessionLanguage` injection with multilingual directive ("반드시 ${targetLanguageName}로 전체 스토리를 작성하세요!") supporting 10 languages, 7) **Dialogue emphasis**: "대화가 스토리의 60% 이상을 차지해야 함" requirement, 8) **V620.2 Real-Time Streaming**: Uses `generateContentStream()` instead of `generateContent()` for real-time text display via `onChunk()` callback - users see story as it's written (no more waiting), retry logic disabled in streaming mode for UX consistency. Root cause fix: Previously creative genres inherited debate-format restrictions ("MAX 3 sentences, 100 chars per turn") causing ~2000 char short stories.
-   **V640 MyDelu Home Redesign**: New stacked card interface for story creation with improved UX. Features: 1) `MyDeluHome` component (`client/src/components/MyDeluHome.tsx`) with stacked card layout (character input z-10 → genre selection z-20 → plot preview z-30 → bottom frame z-40), 2) Pink character input card with chip-based name entry and "나 추가" button for self-insertion, 3) Conditional card activation (genre/plot cards enabled only when 2+ characters entered), 4) Feature flag system (`VITE_USE_MYDELU_HOME=true`) via `isMyDeluHomeEnabled()` in `featureFlags.ts`, 5) Replaces both `OnboardingModal` and `CharacterOnboardingModal` when enabled - MyDeluHome serves as the new onboarding experience, 6) 30 genre presets in `genrePresets.ts` for random auto-fill, 7) Integrated persona modal for "나(me)" character setup, 8) Bottom action bar with "보관함" (storage) and "나만의 소설 만들기" (create novel) buttons.
-   **V645 Special Character Handling System**: Enhanced character replacement infrastructure for self-insert ("나") and K-POP group characters. Features: 1) Extended CharacterMetadata schema with `isSelfInsert`, `actualNameInStory`, `isGroup`, `groupName`, and `usedMembers` fields, 2) K-POP database (`shared/kpopGroups.ts`) with 20+ groups (BLACKPINK, BTS, TWICE, NewJeans, etc.) including member info, aliases, and position data, 3) `mapMembersToNewGroup()` function for intelligent member-to-member mapping with gender-matched anonymous fallbacks when target group has fewer members, 4) Special casting prompts in SummonBridge (SELF_INSERT_QUESTIONS, GROUP_QUESTIONS) for multilingual "나"/group character inputs, 5) `hydrateStoryWithSpecialHandling()` function for processing self-insert name replacement and group member mapping, 6) SharePage integration to use special hydration for stories containing "나" or group characters, 7) **K-POP Group Auto-Expansion**: Server-side automatic expansion of group names to individual member names before AI story generation (e.g., "트와이스" → ["나연", "정연", "모모", "사나"]) via `findKpopGroup()` in routes.ts, 8) **MAX_STORY_MEMBERS Constant**: Centralized constant (value=4) in `kpopGroups.ts` used by both server expansion and `extractCharacterMetadata` to ensure consistent member limits across story generation and anonymization/hydration flows, 9) Anonymization correctly replaces only the expanded members with placeholders ({{CHAR_N_MEMBER_X}}), and hydration maps these to reader-specified group's members via `mapMembersToNewGroup()`. Known limitation: `actualNameInStory` for "나" characters requires AI prompt modification to use consistent markers during story generation.
-   **V648 AI-Generated Title System**: Extends V645 to include story titles with character placeholders. Features: 1) AI generates titles during plot preview (`ai-recommend` and `suggest` endpoints) using {{CHAR_N}} placeholders (1-indexed, e.g., {{CHAR_1}} for first character), 2) `generatedTitle` state stores raw title with placeholders while `officialTitle` displays with actual character names via regex replacement, 3) `rawTitle` field added to `SavedFanfic` interface for DB storage, 4) Share API (`/api/share`) stores `rawTitle` in metadata for SharePage compatibility, 5) SharePage applies placeholder replacement to titles when readers provide their own character names, enabling personalized titles per reader.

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