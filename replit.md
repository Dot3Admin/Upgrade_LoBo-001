# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system for Korean universities, providing intelligent, multilingual assistance to students and faculty. It offers a seamless, personalized AI experience via a modern, mobile-first React frontend. Key features include real-time chat, advanced document analysis, comprehensive agent management, dynamic multi-agent debates with character orchestration, and a "Canon Lock" mode. LoBo aims to enhance education through advanced AI interactions, robust content handling, a sophisticated RAG system, and multi-modal expressive avatars. The project focuses on improving user experience, optimizing AI responses, and providing powerful administrative tools.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

## System Architecture
### UI/UX Decisions
The frontend, built with React 18, TypeScript, and Vite, uses Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, and a card-based home layout with customizable grids and drag-and-drop editing.

### Technical Implementations
The backend uses Node.js with Express.js (TypeScript) and Replit Auth. Core features include:
- **Agent System**: Category-based, multilingual agents with custom icons/colors, expertise-based routing, advanced character orchestration for multi-agent debates, and a "Canon Lock" mode with persona enforcement.
- **Chat Interface**: Real-time messaging, document integration, reactions, notifications, streaming responses, and dual LLM provider support (OpenAI/Gemini).
- **Document Processing**: AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
- **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
- **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection.
- **AI Response Enhancement**: Advanced conversational diversity, context-aware personalization, and robust handling of multi-turn conversations with duplicate response prevention and caching.
- **RAG System with Semantic Search**: Utilizes embedding-based vector search (OpenAI `text-embedding-3-large` with PostgreSQL `pgvector`), hybrid search, and token optimization. Features a **Smart TTL (Living Knowledge Base)** for automatic freshness management of Google Search results and a **One-Shot Adaptive RAG** architecture for cost reduction, incorporating an Entity Profile database and adaptive TTL. Includes per-turn source filtering for inline citations.
- **Token Optimization Engine**: Intelligent conversation history compression, dynamic context adjustment, and optimized system prompts.
- **Hybrid Search and Dialog State Management**: Two-tier query strategy for accurate source retrieval and centralized dialog state management.
- **CallNAsk System**: Anonymous guest access for public agent chats with Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval (LLM knowledge, DB cache, Google Search). Employs an **Agentic RAG Architecture** (Reasoning → Search → Filter) with Chain-of-Thought and a **Parallel Execution Pipeline**.
- **AI Character Recommendation**: Multi-language recommendations based on Era/Reality × Perspective/Stance × Role/Position.
- **Descriptive Persona Architecture**: Preserves character authenticity using priority hierarchies, prohibited phrases, and tone audit logging.
- **Dynamic Dialogue Template v3**: Advanced conversational rhythm and emotional connectivity for multi-character debates.
- **Scenario-Based Turn Management**: Combines static relationship matrices with dynamic scenario summaries to enhance multi-agent conversations.
- **Multi-modal Expressive Avatar System v2**: Dynamic character emotion avatars displayed with chat messages, supporting 16 distinct emotions, generated using **Google Cloud Vertex AI Imagen 3**.
- **Instant Insight Architecture v2.0 "Step 21"**: Universal Domain-Agnostic Dynamic Extraction system for key metrics and architects from search results, using frequency-based prioritization and dynamic injection into answers.
- **SUMMON v6.0 "Podcast Edition"**: Rebranded debate system simulating a podcast studio with first-person perspective. Enforces "Facts are Sacred, Style is Free" and "Podcast-Style Interaction" rules, with dynamic date injection, evidence-based character casting, and a "Key Metric → Architect → Conflict" chain of thought. Features a **Dynamic Anchor Teaser (Step 35)** for sub-8-second initial responses.
- **Persona Localization (Step 36)**: Ensures cultural and linguistic authenticity for figures.
- **Loading State and Timeout Management**: Frontend waiting timeout extended to 180 seconds with improved loading UX and reliable termination of loading spinners.
- **Real-Time Token Streaming (Step 43)**: SSE-based streaming for live broadcast experience using cumulative text chunks.
- **Embedded Suggestion Chips (Step 46)**: Context-preserving speaker recommendations generated directly within debate response JSON output.
- **Google News Integration (Step 47)**: Real-time news discovery for SUMMON debates with 9 category tabs, fetching from Google News RSS feeds with caching and scheduled updates.
- **SUMMON Context-Aware News Ingestion (Step 52)**: AI-powered news classification integrated into `googleNewsService.ts` using Gemini 2.0-flash-lite, classifying news as "conflict" or "insight" via `enrichNewsWithVerdictMetadata()`.
- **Knowledge Pool System (Step 51)**: Hybrid Knowledge Strategy foundation for VERDICT debates, using pre-chat batch search, turn-count tracking for Fast/Deep Search Modes, and agent lifecycle management. Features **Progressive Deep Search v2.0** with exponential search intervals, horizontal/vertical expansion, scaling volume, and perspective mining to extract new debate characters.
- **Perplexity-Style Inline Citations**: Simplified display below message content with `CitationContent` and `CitationBadge` components.
- **Dynamic Title Strategy (Step 53)**: AI-powered headline transformation using Gemini 2.0-flash-lite, converting raw Google News RSS headlines into engaging SUMMON-style titles in Conflict or Insight formats.
- **UI Improvements (Step 54)**: Search bar repositioned, simplified chat view, brighter text colors, and subdued citation badge styling.
- **Intent-Based Casting Guardrails (Step 55)**: Context-aware character casting to prevent "Context Hijacking" by classifying query intent, applying domain strictness rules, filtering search noise, and validating technical expertise.
- **Preemptive Background Search (Step 56)**: Zero-wait Deep Search architecture that eliminates user delays by triggering searches immediately after Phase 2 completion and preemptively at halfway points to next intervals, using `Promise.allSettled` and preloaded results cache.
- **Context-Aware Follow-up UX (Step 57)**: Enhanced chat interface for follow-up questions with differentiated input placeholders, "No Characters Available" messaging, and graceful error recovery.
- **Follow-up Question Context Preservation (Step 58)**: End-to-end context flow for follow-up questions by tracking original topic, synthesizing contextual questions, and using an "AI Anchor Follow-Up Mode" prompt.
- **Evidence-Gated Keyword Extraction (Step 59)**: Token-based Korean keyword extraction that properly handles Hangul particles (의/에/년 등), with Timeline Guard bypass for evidence search to find undated sources.
- **Strict Evidence-Gated Casting (Step 60a)**: Follow-up questions now require verified statement evidence for NEW speakers. Hosts/anchors/reporters are blocked from giving debate opinions. Extended taxonomy filters journalist roles (진행자, 앵커, 기자, 해설위원, etc.).
- **Temporal Context Injection (Step 60b)**: AI responses now include temporal context for past statements. Evidence snippets are fetched for all speakers, with prompts including phrases like "이전에 제가 언급한 적 있는데..." to prevent presenting past statements as current.
- **Evidence-Gated Anchor Teaser (Step 62)**: Initial anchor teaser now uses Knowledge Pool evidence to prevent temporal fact errors (e.g., "BTS scattered" when they reunited). Features hybrid evidence collection (cached pool reuse + 3-second timeout for new pools), evidence injection into prompts, and "neutral expression" fallback when evidence unavailable. Prompt instructs AI to avoid definitive temporal claims (e.g., "disbanded", "retired") without verified evidence.
- **Topical Alignment Verification (Step 63)**: Evidence validation now requires topic keyword alignment - evidence must contain relevant topic keywords (e.g., "BTS 2026") to be considered valid. Prevents hallucinations where characters respond about unrelated past statements. Follow-up questions now filter debate turns to only include the requested speaker, preventing repetition of previous answers. SUMMON_FAILED message format: "[Name] 님이 소환에 응하지 않았습니다. ([Topic]에 대해 공개적으로 언급하신 내용이 없습니다.)"
- **Phase 2 Control Flow Fix (Step 64)**: Added `evidenceVerificationFailed` flag to prevent Phase 2 execution when evidence verification fails. Resolves critical hallucination bug where `setImmediate` queued Phase 2 before Step 59 verification completed. Guard check at Phase 2 entry ensures `generateDebateScenario` is only executed after verification succeeds.
- **Collective Entity Detection (Step 65)**: Differentiates between individual characters (발언/언급/인터뷰) and collective entities like fandoms (아미, 블링크, etc.), netizens, and audiences. Uses entity-specific search patterns (반응/의견/분위기/목소리) and quote indicators for collectives, enabling proper evidence discovery for groups like BTS ARMY.
- **Enhanced Character Name Extraction (Step 66)**: Improved frontend regex patterns to correctly extract character names with spaced titles (e.g., "민희진 대표의 생각은?" → "민희진"). Enables evidence verification for initial questions where a specific character is requested.
- **Collective Entity Topical Alignment Relaxation (Step 67)**: For collective entities (fandoms, netizens, audiences), topical alignment check now uses synonym expansion (e.g., BTS → 방탄소년단, 전망 → 미래/앞으로/예상). This enables ARMY responses about BTS topics even when evidence uses alternative terminology.
- **Collective Entity Name Synonym Matching (Step 68)**: For collective entities like fandoms, name matching now supports synonyms (e.g., 아미 → ARMY/팬/팬덤/fans). Evidence containing "팬 반응" or "fan reactions" will match when searching for "아미" opinions. Generic collective keywords (팬, fan, 팬덤, fandom, 반응, 의견) serve as fallback matchers.
- **Follow-up Question Chip Preservation (Step 69)**: Speaker suggestion chips are now preserved during follow-up questions. When a character fails to respond (SUMMON_FAILED), existing perspective chips remain visible. New chips from successful responses are accumulated with existing ones, preventing chip disappearance. Added groupChatId-dependent useEffect to reset speaker chip state when switching sessions, fixing bug where chips wouldn't appear in new sessions.
- **Mobile-First Chat UI Optimization (Step 72)**: Enhanced responsive design for mobile devices. Chat bubbles now use `max-w-[95%]` on mobile (vs 85% desktop), avatars scale from `w-11 h-11` to `w-14 h-14` on larger screens, text size increased to 15px base for better readability, and padding reduced (`px-2` mobile, `px-4` desktop) to maximize content area. Chat container widened to `max-w-4xl` for better large-screen utilization.
- **Evidence Transparency UI (Step 74)**: Implemented "Grounded vs Inferred" visual distinction for AI responses. Added `TurnMetadata` interface with `type: 'grounded' | 'inferred'` field. Grounded statements (evidence-based) display numbered citation badges `[1]`, `[2]` linking to sources. Inferred statements (AI reasoning) display an "AI 추론" badge with Sparkles icon and tooltip explaining "실제 발언이 아닙니다. 인물의 데이터와 성향을 분석하여 AI가 재구성한 답변입니다." Supports Smart Casting 3-tier priority: (1) Explicit entities, (2) High-relevance figures with logical justification, (3) Archetypes.

### System Design Choices
The database uses PostgreSQL (Neon serverless) with Drizzle ORM. The schema supports users, agents, conversations, messages, documents, card folders, card layouts, guest sessions, and guest analytics, including document embeddings and structured timeline data.

## External Dependencies
- **OpenAI API**: GPT-4o, Vision API, `text-embedding-3-large`, DALL-E 3.
- **Google Gemini API**: Gemini 2.5-pro, 2.5-flash, 2.0-flash, 2.0-flash-lite.
- **Google Cloud Vertex AI**: Imagen 3 (`imagen-3.0-generate-001`).
- **Neon Database**: Serverless PostgreSQL hosting.
- **Replit Auth**: Authentication service.
- **TypeScript**: Primary development language.
- **Drizzle ORM / Drizzle Kit**: Database interaction.
- **Tailwind CSS**: Utility-first CSS framework.
- **Radix UI**: Accessible UI component library.
- **Lucide React**: Icon library.
- **Tesseract OCR**: Scanned document text extraction.
- **Poppler**: PDF to image conversion.
- **Sharp**: Image processing library.
- **ua-parser-js**: User-Agent parsing.