# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities. Its primary purpose is to provide intelligent, multilingual AI assistance to students and faculty, enhancing education through advanced AI interactions, robust content handling, and a sophisticated RAG system. Key capabilities include real-time chat, advanced document analysis, comprehensive agent management, dynamic multi-agent debates with character orchestration, and a "Canon Lock" mode, all delivered via a modern, mobile-first React frontend. The project aims to optimize AI responses, improve user experience, and offer powerful administrative tools.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

## System Architecture
### UI/UX Decisions
The frontend utilizes React 18, TypeScript, and Vite, featuring Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It includes an adaptive color scheme, standardized components, and a card-based home layout with customizable grids and drag-and-drop editing. UI elements are optimized for readability and user experience across devices, with specific considerations for mobile viewing such as adaptive chat bubble sizes and avatar scaling.

### Technical Implementations
The backend is built with Node.js, Express.js (TypeScript), and Replit Auth.
Key features and system designs include:
- **Agent System**: Category-based, multilingual agents with customizability, expertise-based routing, advanced character orchestration for multi-agent debates, and "Canon Lock" for persona enforcement.
- **Chat Interface**: Supports real-time messaging, document integration, reactions, notifications, streaming responses, and dual LLM provider support (OpenAI/Gemini). Includes embedded suggestion chips for context-preserving recommendations.
- **Document Processing**: AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
- **Master Admin System**: Provides a dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
- **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection and persona localization for cultural authenticity.
- **AI Response Enhancement**: Advanced conversational diversity, context-aware personalization, robust multi-turn conversation handling with duplicate response prevention, caching, and temporal context injection.
- **RAG System with Semantic Search**: Employs embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, and a Smart TTL (Living Knowledge Base) for freshness management. Features a One-Shot Adaptive RAG architecture with an Entity Profile database and per-turn source filtering for inline citations.
- **Token Optimization Engine**: Manages intelligent conversation history compression, dynamic context adjustment, and optimized system prompts.
- **CallNAsk System**: Enables anonymous guest access for public agent chats with Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval, utilizing an Agentic RAG Architecture (Reasoning → Search → Filter) with Chain-of-Thought and a Parallel Execution Pipeline.
- **AI Character Recommendation**: Multi-language recommendations based on specific criteria (Era/Reality × Perspective/Stance × Role/Position).
- **Descriptive Persona Architecture**: Ensures character authenticity via priority hierarchies, prohibited phrases, and tone audit logging.
- **Dynamic Dialogue Template & Scenario-Based Turn Management**: Enhances conversational rhythm and emotional connectivity for multi-character debates by combining static relationship matrices with dynamic scenario summaries.
- **Multi-modal Expressive Avatar System**: Dynamic character emotion avatars (16 distinct emotions) displayed with chat messages, generated using Google Cloud Vertex AI Imagen 3.
- **Instant Insight Architecture "Step 21"**: Universal Domain-Agnostic Dynamic Extraction system for key metrics and architects from search results.
- **SUMMON "Podcast Edition"**: A rebranded debate system simulating a podcast studio, enforcing "Facts are Sacred, Style is Free" rules, with dynamic date injection, evidence-based character casting, and a "Key Metric → Architect → Conflict" chain of thought. Features a Dynamic Anchor Teaser for quick initial responses.
- **Knowledge Pool System**: Hybrid Knowledge Strategy for VERDICT debates, using pre-chat batch search, turn-count tracking, Progressive Deep Search (with exponential intervals and perspective mining), and agent lifecycle management.
- **Persistent Shared Knowledge Pool**: Cross-user search result caching with PostgreSQL storage (`search_queries`, `search_results` tables). Features SHA256 query hashing for fast lookup, hit count tracking, TTL-based expiration (6h news, 24h general, 7d historical), and Stale-While-Revalidate pattern for background refresh. Reduces API costs and improves response times for frequently asked questions.
- **URL-Based Cache Strategy (Step 82)**: Hybrid caching using normalized news URLs as primary cache keys with question text fallback for non-news queries. URL normalization removes tracking parameters (utm_, fbclid, etc.) for consistent cache hits. Frontend passes `news.link` through the scenario API, enabling instant responses (milliseconds) for repeated clicks on the same news article regardless of question phrasing.
- **Perplexity-Style Inline Citations**: Simplified display of citations below message content, with a visual distinction between "Grounded" (evidence-based) and "Inferred" (AI reasoning) statements.
- **Dynamic Title Strategy**: AI-powered headline transformation for engaging SUMMON-style titles.
- **Intent-Based Casting Guardrails**: Context-aware character casting to prevent "Context Hijacking" by classifying query intent and validating expertise.
- **Preemptive Background Search**: Zero-wait Deep Search architecture that triggers searches immediately to eliminate user delays.
- **Evidence-Gated Keyword Extraction & Casting**: Token-based Korean keyword extraction, with strict evidence requirements for new speakers in follow-up questions, preventing hosts/anchors from providing debate opinions.
- **Collective Entity Detection**: Differentiates between individual characters and collective entities (e.g., fandoms), using entity-specific search patterns and synonym matching for evidence discovery and topical alignment.
- **Synchronized Host/Anchor Filter (Step 75)**: Added host/anchor/reporter filtering to `generateRecommendedSpeakers` to prevent blocked figures from appearing in recommendation chips. Uses same `hostPatterns` array as expand-speaker API.
- **Archetype Evidence-Based Grounding (Step 76)**: Implemented conditional grounded/inferred detection for archetype characters (일반 시민, 네티즌, 투자자 등). Uses `CITIZEN_EVIDENCE_PATTERNS` to detect interviews, comments, surveys in search context. If evidence found, response is marked `grounded` with citations. If no evidence, marked `inferred` with "AI 추론" badge and sources removed.
- **Real Person Inference Mode (Step 77)**: Extended inference capability to real people without evidence. When no direct quotes found, activates Inference Mode instead of SUMMON_FAILED error. Uses subjunctive mood (가정법) with phrases like "저라면...", "만약 제가...". Response marked as `inferred` with "AI 추론" badge. Enables ALL recommended speakers to respond either grounded (citation) or inferred (badge). Fixed API route blocking (removed Step 60a 400 error) and added "Real Names Only" rule to prevent anonymization (e.g., "이봉원" not "박미선 남편").
- **DB-Based Localization System (Step 89)**: PostgreSQL `translations` table with `key`, `language_code`, `value`, `category` fields for scalable multilingual support. Auto-seeds 80 translations (4 languages × 20 keys) on server start. `GET /api/translations/:languageCode` API with 5-minute server memory caching for 0.1-1ms latency. Frontend loads translations via React Query with full English fallback. Enables adding new languages/countries without code deployment—simply insert rows into the database.
- **SUMMON Performance Optimization (Step 95)**: Replaced Vertex AI Grounding ($35/1K, 10-12s) with Google Custom Search API ($5/1K, 1-2s) for ~8s latency reduction. Removed artificial inter-turn delays (2s→200ms, 1s→300ms) as WebSocket streaming provides natural pacing. Target: first response time from ~45s to ~5s.
- **Native Streaming Architecture (Step 100)**: Implemented Gemini's `generateContentStream` for real-time token delivery. Uses `responseMimeType: 'application/json'` with streaming for structured output. Each chunk is immediately broadcast via WebSocket (`broadcastStreamingChunk`) enabling ~2s TTFT (Time To First Token). Includes fallback to legacy `generateDebateScenario` on streaming failure. JSON parsing performed after full stream completion with robust error handling.
- **Raw Text Streaming (Step 100b)**: Upgraded to pure text streaming with `|||` delimiter protocol for maximum throughput. Removed JSON schema/responseMimeType to eliminate token generation delays. Format: `[이름::직책::아이콘::역할] 발언내용 |||`. Features flexible parser supporting 6 pattern variations (4-field, 3-field, 2-field, name-only, simple `Name: message`, and raw fallback). Guarantees zero turn loss—all non-empty segments broadcast to UI even if parsing fails. Achieves <2s TTFT with Gemini Flash's 150 tokens/second capability. **Both streaming (`generateDebateScenarioStream`) and fallback (`generateDebateScenario`) functions now use identical raw text format for consistency and reliability.**
- **Frontend Grounded/Inferred Auto-Detection (Step 104)**: CitationContent component automatically derives grounded/inferred status from sources field without requiring database schema changes. If sources exist → show citation badges. If sources empty → show "AI 추론" badge.
- **Sources Cache Persistence (Step 105)**: Fixed sources not being saved in debate cache. Turn objects now receive `sources` and `isGrounded` fields after calculation, ensuring cached debates display correct citation/inference badges on replay.
- **Inference Loop Prevention (Step 105b)**: Session-based tracking of speakers who answered without sources (inferred). These speakers are filtered from `suggestion_chips` in subsequent turns to prevent infinite inference conversations. Collective entities (시민, 네티즌, 팬덤, etc.) are exempt from filtering as they represent aggregated opinions.
- **Country-Based Response Language (Step 106)**: Explicit `languageCode` parameter added to `generateDebateScenarioStream` and `generateDebateScenario` functions. When viewing news from country pages (US, Japan, etc.), the response language matches the country's language instead of auto-detecting from the question. Priority: explicit languageCode > detected language from question. Supports ko, en, ja, zh, de, fr, es codes.
- **Secret Admin URLs (Step 108)**: Hidden login and analytics pages with obscure URLs for summonchat.com domain security. On summonchat.com, `/auth` and `/summon-analytics` return 404 while secret paths remain accessible. Replit domain retains full access to all paths.
- **Domain Redirect (Step 109)**: All .replit.app domain access is automatically redirected to summonchat.com, preserving full URL path including query strings and hash fragments. This prevents external users from accessing the app via the Replit URL.
- **SUMMON Analytics Dashboard (Step 107)**: Comprehensive user engagement tracking system with PostgreSQL storage (`summon_analytics`, `summon_sessions` tables). Tracks page views, card clicks, search queries, follow-up questions, and perspective clicks. Features visitor fingerprinting for return visitor detection, session duration tracking, and geographic distribution. Dashboard accessible via `/summon-analytics` with Recharts visualizations for daily trends, country/city distribution, interaction breakdown, and popular topics. API endpoints include validation for event types and input sanitization.

### System Design Choices
The project uses PostgreSQL (Neon serverless) with Drizzle ORM. The database schema supports users, agents, conversations, messages, documents, card folders, card layouts, guest sessions, and guest analytics, including document embeddings and structured timeline data.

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
- **Google News RSS Feeds**: For real-time news integration.