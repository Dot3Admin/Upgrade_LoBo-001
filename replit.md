# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system for Korean universities, providing intelligent, multilingual AI assistance to students and faculty. It features real-time chat, advanced document analysis, and a sophisticated RAG system, alongside comprehensive agent management (multi-agent debates, character orchestration) via a modern, mobile-first React frontend. The project aims to enhance educational experiences, optimize AI responsiveness, improve user satisfaction, and provide powerful administrative tools and analytics.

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
The frontend, built with React 18, TypeScript, and Vite, uses Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It includes an adaptive color scheme, standardized components, a customizable card-based home layout, and mobile-optimized chat layouts with multi-character support. Scenario mode uses messenger-style bubbles with specific styling for citations and interactions.

### Technical Implementations
The backend uses Node.js, Express.js (TypeScript), and Replit Auth.
-   **Agent System**: Supports category-based, multilingual agents with customizability, expertise-based routing, multi-agent debates, and "Canon Lock" for persona enforcement.
-   **Chat Interface**: Provides real-time messaging, document integration, notifications, and streaming responses with dual LLM provider support.
-   **Document Processing**: Includes AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
-   **Master Admin System**: Features a dashboard for system monitoring, user/agent/document/organization management, QA logs, and detailed analytics.
-   **Internationalization**: Offers full multilingual support for UI and AI responses, including intelligent language detection and persona localization.
-   **AI Response Enhancement**: Focuses on conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
-   **RAG System with Semantic Search**: Utilizes embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL, and a One-Shot Adaptive RAG architecture with an Entity Profile database.
-   **CallNAsk System**: Enables anonymous guest access for public agent chats, featuring Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture, including a debate system. It supports multilingual UI and character name translation. The Visual Narrative System (`[이름] "대사"` format) provides inline dialogue coloring and smart AI auto-fill suggestions for creative genres. A Character Anonymization System allows for character name replacement. It includes features for consistent dialogue coloring, cast name color consistency, and automatic name translation. A Story Language Preservation System ensures consistent language use across fanfic generation. It also prevents coreSituation text from being echoed by the AI or displayed as a user message. **Character Isolation V547**: A 4-stage fallback system (characterInputChips → speakerChips → sceneHistory → displayedMessages) ensures user-specified characters are preserved during scene continuations in creative genres, preventing hallucinated character generation.
-   **SUMMON Engines**: Node-based search engine simulating a podcast studio with dynamic orchestration, and a Debate Engine for structured arguments. Features include Universal Watch Mode, role-based orchestration, anti-repetition logic, Evidence-Grounded Casting Guard, Cast Manifest System, Real-Name People Enrichment, and Director Mode. Fanfic Options allow customization of Tone, Style, Plot, Trope, and Adult Content.
-   **Share Page System**: Offers a playback system with animation flicker prevention and scroll synchronization, including an auto-save feature before sharing.
-   **Knowledge Pool System**: Employs a Hybrid Knowledge Strategy with pre-chat batch search, Progressive Deep Search, and cross-user search result caching. Includes Atomic Session Incineration, Persona Stance Guard, Institutional Persona Alignment, and Language Consistency.
-   **Citation System**: Provides Perplexity-style inline `[n]` citations with non-streaming JSON responses and a link quality gate.
-   **Intervention Engine**: A real-time correction system for inserting FactChecker or Host intervention turns.
-   **Speaker Label Validation**: Prevents generic speaker labels from LLM hallucination.
-   **User Experience Enhancements**: Includes smart auto-scroll, session isolation for card clicks, hierarchical question system, duplicate message consolidation, progressive speaker chip activation, and consecutive speaker prevention. Features CustomEvent-based synchronization for UserPersona state.
-   **Persona Orchestration**: Features dynamic mentioned persona extraction, inline objective summary, and "Persona Rampage Direct Injection" for LLM-generated titles and casual speech patterns.
-   **Multi-Language Prompt Template System**: Supports ko/en/ja across all debate prompts with language-neutral output.
-   **Turn Guarantee System**: Implements smart retry logic with forced alert messages to ensure minimum turn counts.
-   **Scene Description Echo Prevention**: Prevents AI from copying Director's Note "coreSituation" text verbatim into responses.
-   **V557 Title System**: Automatic title generation in "무제_YYYYMMDD_N" format with collision detection, copyright/portrait rights warning dialogs, bidirectional title editing (vault list + inline creator page), and real-time synchronization between fanfic.title and scenarioFields.title. i18n support for 10 languages.
-   **V524-L.2 Narrative State Management System**: Prevents narrative loops, spatial hallucination, and character state rollbacks across multi-scene fanfic generation. Features: eventRegistry tracking (e.g., "수현_등장: COMPLETED"), sceneAnchor locking (location/time fixed after Scene 1), characterStates relationship tracking (e.g., "철수_영희: 연인 관계 확정"), bilingual constraint prompts (Korean/English), and post-scene state extraction with regex-based character name detection.
-   **V560.0 Plot Originality System**: Prevents AI from copying hardcoded few-shot example plots. Features: abstract style guidelines instead of concrete narrative examples, parenthesis-aware character extraction from free-text questions (e.g., "수현, 민재(여동생, 19세) 이야기" → ["수현", "민재(여동생, 19세)"]), colon/space prefix descriptor stripping (e.g., "캐릭터: BTS 뷔" → "BTS 뷔"), CAST array auto-population from user input, and explicit originality guards warning AI not to copy format examples.
-   **V300 Adult Narrative System**: High-intensity adult content mode for premium web novel style. Features: `AdultIntensity` type ('none', 'soft', 'medium', 'v300'), Sensory Overload (40-80% sensory descriptions based on scene number), psychological tension + physical payoff structure, adult web novel vocabulary with literary/direct balance, V524-L scene escalation integration (Scene 1: 40%, Scene 2: 50%, Scene 3: 60%, Scene 4: 70%, Scene 5+: 80%), and safety guardrails (no minors, consent-required content).
-   **V577 Disclaimer & Terms Localization**: Centralized multilingual disclaimer/terms system (`client/src/lib/disclaimerTerms.ts`) supporting 11 languages (ko, en, ja, zh-CN, zh-TW, es, fr, vi, th, id, de). Features: CountryCode-based lookup with English fallback, array-based paragraph structure (`p: string[]`) for multi-paragraph content with proper spacing, consistent section structure across CallNAskUnified.tsx and SharePage.tsx modals.
-   **V578 Footer i18n**: Homepage footer text localization via `callnask.json` files. Keys: `footer.platform_description`, `footer.disclaimer_terms`, `footer.report_bugs` for 10 languages (ko, en, jp, zh, es, pt, ph, th, hi, ru).
-   **V579 Info Dropdown Button**: Replaced LegalShieldBadge with InfoDropdownButton (`client/src/components/InfoDropdownButton.tsx`). Features: Info (i) icon button with dropdown menu containing 3 items: 익명화 보호 시스템 (modal with user-benefit focused messaging in 11 languages), 면책 조항 및 이용 약관 (full disclaimer modal), 오류 제보 및 제안하기 (email link to dev@dot3company.com). Anonymization content focuses on portrait rights protection and personalized reading experience. Uses `ANONYMIZATION_CONTENT` in `disclaimerTerms.ts`.
-   **V405 Global Adult Verification System**: Regional adult labeling with one-time persistent consent. Features: language-based label switching (KR: +19, others: +18) via `getAdultLabelByLanguage()` in `countryConfig.ts`, localStorage persistence with `mydelu_adult_consent` key, AlertDialog consent popup on first toggle, i18n support in 10 languages via `adult_mode.label/consent/guide/tip` keys in `callnask.json`, mobile-friendly tooltip for combination tips near toggle switch.
-   **V588 Multilingual Speaker Detection System**: Universal speaker detection for Visual Narrative System across all languages. Features: 1) narration-ending "Speaker:" pattern for Latin, Cyrillic, CJK, Korean scripts, 2) [Speaker] bracket pattern (V520 format), 3) Korean patterns (은/는/이/가 suffixes and verb patterns), 4) Japanese patterns (は/が particles with verbs). Ensures consistent per-character dialogue colors regardless of content language.
-   **V612.1 Response Waiting State Fix**: Prevents timeout/delay popups from appearing when AI content is already displayed. Uses `displayedMessages.length >= 2` condition to immediately clear `isWaitingForResponse` state and all related timers when messages arrive, regardless of message role. Diagnostic logging via `[V612_LOG]` for debugging response state issues.
-   **V587 AI Story Flow Multilingual System**: Full multilingual support for `/api/scenario/ai-recommend` endpoint. Features: English prompt templates for non-Korean users (genreHintsEn, developmentModeInstructionsEn, sceneBridgeInstructionsEn), CRITICAL LANGUAGE REQUIREMENT at prompt start, parity between Korean and English prompts for all genre hints and development mode instructions (deepen, progress, relocate, timeskip, event, perspective, conclude, finale).
-   **V600 Cultural Narrative Style System**: Culturally-adapted AI fanfic generation for 10 languages (ko, en, ja, zh, es, pt, th, vi, id, de, fr). Features: `CULTURAL_STYLE_DIRECTIVES` record in `fanficPromptBuilder.ts` with language-specific narrative styles, tropes, and dialogue patterns (e.g., Korean web novel format, Japanese light novel aesthetics, Spanish telenovela drama). Language normalization (en-US→en) with English fallback for unsupported locales. Session language flows from `options.languageCode` through `searchClient.ts` to `buildFanficPrompt()`. All 30 genre presets use language-independent English keys (hatred, ex, lifesaver, time_slip, disguise, alpha_omega, guideverse, nameverse, overpowered, lighthearted) with UI translation via `t(translationPrefix.value)` pattern.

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
-   **Google News RSS Feeds**: For real-time news integration.
-   **Google Custom Search API**: For search functionalities.
-   **yahoo-finance2**: For real-time market data.
### myDelu Logo Configuration (V522)
- **Text Image**: `client/src/assets/mydelu-text.png` (static, z-index: 10)
- **Stars Image**: `client/src/assets/mydelu-stars.png` (rotating behind text, z-index: 0)
- **Star Settings**:
  - Position: left: 73%, top: -8%
  - Size: width: 32%
  - Rotation: 80 seconds per revolution (very slow)
  - Transform: translateX(0%)
- **Container**: h-[110px] md:h-[130px], overflow-visible
