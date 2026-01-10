# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities, offering intelligent, multilingual AI assistance to students and faculty. It features real-time chat, advanced document analysis, and a sophisticated RAG system. Key capabilities include comprehensive agent management with multi-agent debates, character orchestration, and a "Canon Lock" mode, all delivered via a modern, mobile-first React frontend. The project aims to enhance education, optimize AI responses, improve user experience, and provide powerful administrative tools and analytics.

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
The frontend uses React 18, TypeScript, and Vite, with Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, and a customizable card-based home layout. Scenario mode employs messenger-style bubbles with pastel colors, rounded corners, hidden citation chips/heart icons/dividers, and increased message spacing. A mobile-optimized chat layout aligns the first speaker right and others left, with 80% max-width and bubble tails. Multi-character support includes intelligent group chat layouts with consecutive speaker detection, full-width center-aligned stage directions, and role-based alignment.

### Technical Implementations
The backend is built with Node.js, Express.js (TypeScript), and Replit Auth.
-   **Agent System**: Category-based, multilingual agents with customizability, expertise-based routing, multi-agent debates, and "Canon Lock" for persona enforcement.
-   **Chat Interface**: Supports real-time messaging, document integration, reactions, notifications, and streaming responses with dual LLM provider support.
-   **Document Processing**: AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
-   **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
-   **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection and persona localization.
-   **AI Response Enhancement**: Advanced conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
-   **RAG System with Semantic Search**: Employs embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL, and a One-Shot Adaptive RAG architecture with an Entity Profile database.
-   **CallNAsk System**: Enables anonymous guest access for public agent chats with Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture. Features a debate system.
-   **SUMMON Engines**: Node-based search engine simulating a podcast studio with dynamic orchestration, and a Debate Engine for structured, evidence-based arguments with dynamic stakeholder casting. Features Universal Watch Mode (30-turn, 3-act structure), role-based orchestration, Strong-Claim Filter, anti-repetition logic, and Evidence-Grounded Casting Guard. Includes a Cast Manifest System with strict shape enforcement and Beat Plan synchronized entrances. Supports Real-Name People Enrichment and a Watch Cancellation System. Incorporates One-Shot Scene Generation with Character Isolation, Dossier Filtering, mandatory Stage Direction, and genre-specific turn configurations. **V265.0 Token-based Content Length Control**: Replaced turn-based (4-50) with token-based (1000-8000) content generation. UI slider with user-friendly labels (짧게/보통/길게/최대), maxOutputTokens dynamically set from user selection, ~400 tokens per turn for progress tracking. Legacy saved fanfics with targetTurns auto-convert to tokens (300 tokens/turn fallback). **V310.0 Character Trait Parsing**: Supports "이름(설정)" format for natural trait integration. `parseCharacterInput()` separates displayName and characterTrait using regex `/^(.+?)\s*\((.+)\)$/`. Frontend shows clean displayName with tooltip for original input when different. Backend injects characterTrait into AI system prompt via `buildCharacterTraitInjection()` for natural character expression (e.g., "윤아(소녀시대 멤버)" → AI writes: "윤아라는 인물은 소녀시대 멤버라는 설정을 자연스럽게 반영"). Continuous Flow Enforcement ensures consistent turn counts and real-time UI synchronization. Complete Character Lockdown prevents persona replacement and speaker limits. Director Mode Save Logic prevents "ghost saves" and ensures atomic JSONB updates. Regeneration Sync Guard prevents race conditions. The Non-linear Scene Editor supports independent worldview/coreSituation management, dynamic turn counts, and character lockdown. Director's Note integrates a direction engine, casting management, scene direction, and AI recommendations. Label Sync & Situation Priority ensures accurate speaker identification. Scene-based Editing System allows independent Scene objects. Strict separation between stage directions and dialogue is enforced. Honorifics Freeze maintains relationship-based speech style consistency. Scenario Studio Dashboard provides always-visible scenario fields with AI suggestions for empty fields and a typewriter animation. One-Shot Generation is unified across all turn counts (4-50), with Watch Mode fully disabled. UI Reorganization provides a sequential workflow and messenger-style UI. Scene intro/narrator messages render centered without chat bubbles. V136.0 Web Novel Format Engine outputs fanfic/comedy genres in authentic web novel style with narration-heavy content, speaker identification through context (subject in narration, names in dialogue), and separation layout (dialogue and narration on separate lines) instead of explicit "Name:" labels. **V144.0 5-Tier Fanfic Options System**: Frontend UI for Tone (fluff/angst/crack/romantic/dramatic/sensual), Style (descriptive/dialogue/internal/cinematic/poetic), Plot (slice_of_life/conflict/reunion/confession/misunderstanding), Trope (hurt_comfort/fake_dating/jealousy/childhood_friends/love_triangle), and Adult Content toggle. Options appear only for fanfic/comedy genres. Full frontend-backend integration via scenarioContext.fanficOptions. Removed 50-character limits, replaced with 500-character creative writing directives. **V161.0 Director's Note Full Control**: Expanded Director's Note modal to include all homepage features: genre selection (팬픽/코미디/토론/다큐), 5-tier FanficOptions, and scene settings inheritance. Per-scene persistence of genre and fanficOptions via sceneHistory schema update. Inheritance system: new scenes inherit genre, fanficOptions, time, location, worldview, plot from most recent scene (coreSituation always empty for new direction). handleFocusScene, handleOpenDirectorsNote, and "새 Scene" button updated for genre/fanficOptions inheritance.
-   **Director Mode Edit System**: Scene boxes and chat bubbles support content editing via contentEditable divs (V134.0) when in Director Mode, using the same `prose` styling as ReactMarkdown for identical text rendering and word-wrap behavior. Delete/restore functionality is available for scene boxes. Watch Mode persistence and snapshot systems ensure data integrity during editing. XSS-safe HTML rendering via `textToSafeHtml` function escapes user content before HTML injection.
-   **Share Page System**: Playback system with animation flicker prevention, using `useLayoutEffect` for immediate post-render marking and scroll synchronization.
-   **Knowledge Pool System**: Hybrid Knowledge Strategy using pre-chat batch search, Progressive Deep Search, and cross-user search result caching. Features Atomic Session Incineration, Persona Stance Guard, Institutional Persona Alignment, and Language Consistency.
-   **Citation System**: Perplexity-style inline `[n]` citations with a non-streaming JSON response architecture and a link quality gate.
-   **Intervention Engine**: Real-time correction system for inserting FactChecker or Host intervention turns based on validation failures, applying rules for speaker growth, evidence injection, and depth escalation.
-   **Speaker Label Validation**: Comprehensive system to prevent generic speaker labels from LLM hallucination and ensure accurate speaker identification.
-   **Analytics System**: Event-based tracking with server-side sessionization, bot detection, traffic quality filtering, and hourly pre-computed aggregations.
-   **User Experience Enhancements**: Smart auto-scroll, session isolation for card clicks, hierarchical question system, duplicate message consolidation, progressive speaker chip activation, and consecutive speaker prevention.
-   **Persona Orchestration**: Dynamic mentioned persona extraction, inline objective summary for new conversations, and "Persona Rampage Direct Injection" for LLM-generated titles and casual speech patterns.
-   **Multi-Language Prompt Template System**: Supports ko/en/ja across all debate prompts with language-neutral output.
-   **Turn Guarantee System**: Smart retry logic with forced alert messages to ensure minimum turn counts.
-   **SUMMON v2.0 Anonymous Author System**: Browser localStorage UUID-based anonymous author identity enabling "fandom without registration". Features auto-UUID generation (`ensureAuthorUuid()`), nickname system with 2+ character minimum and uniqueness validation, banned words filter, author-to-content linking via `summonAuthors` table, and automatic author registration on first share. **V260 Content Visibility Control**: Adds `isPublic` field to share_snapshots for public/private content toggle. Library UI shows toggle switch and URL copy button for shared works. Private content blocked on share pages with "비공개 전환" message. Profile pages filter non-public works for non-owners. Note: Security relies on UUID secrecy (localStorage); future enhancement should add HttpOnly cookie verification. **Scene Continuation Guard (Step 1)**: Prevents AI from repeating content when users extend scenes via "진행" button. Frontend extracts last 2-3 sentences from previous scene messages and passes as `previousSceneLastContent` in scenarioContext. Backend injects a `sceneContinuationGuard` prompt instructing AI to continue naturally without repetition, focusing on story progression. Scene numbering uses 1-1, 1-2 format for extensions. Extension detection checks if both coreSituation and plot are empty (null-safe).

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