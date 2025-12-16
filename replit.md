# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities. Its primary purpose is to provide intelligent, multilingual AI assistance to students and faculty, enhancing education through advanced AI interactions, robust content handling, and a sophisticated RAG system. Key capabilities include real-time chat, advanced document analysis, comprehensive agent management, dynamic multi-agent debates with character orchestration, and a "Canon Lock" mode, all delivered via a modern, mobile-first React frontend. The project aims to optimize AI responses, improve user experience, and offer powerful administrative tools, along with advanced analytics for user engagement.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

## System Architecture
### UI/UX Decisions
The frontend utilizes React 18, TypeScript, and Vite, featuring Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It includes an adaptive color scheme, standardized components, a card-based home layout with customizable grids and drag-and-drop editing, and optimization for readability and user experience across devices.

### Technical Implementations
The backend is built with Node.js, Express.js (TypeScript), and Replit Auth.
Key features include:
- **Agent System**: Category-based, multilingual agents with customizability, expertise-based routing, advanced character orchestration for multi-agent debates, and "Canon Lock" for persona enforcement. Includes multi-language recommendations and a Descriptive Persona Architecture.
- **Chat Interface**: Supports real-time messaging, document integration, reactions, notifications, and streaming responses with dual LLM provider support (OpenAI/Gemini).
- **Document Processing**: AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
- **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
- **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection and persona localization.
- **AI Response Enhancement**: Advanced conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
- **RAG System with Semantic Search**: Employs embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL for freshness, and a One-Shot Adaptive RAG architecture with Entity Profile database.
- **CallNAsk System**: Enables anonymous guest access for public agent chats with Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture.
- **SUMMON "Podcast Edition"**: A rebranded debate system simulating a podcast studio with dynamic character orchestration, evidence-based grounding, and analytics tracking. This includes features like "Step 21" for dynamic extraction, "Step 75" for speaker filtering, "Step 76" for archetype grounding, and "Step 77" for real person inference mode.
- **Knowledge Pool System**: Hybrid Knowledge Strategy for debates, utilizing pre-chat batch search, Progressive Deep Search, and agent lifecycle management.
- **Persistent Shared Knowledge Pool**: Cross-user search result caching with PostgreSQL, SHA256 query hashing, TTL-based expiration, and Stale-While-Revalidate pattern. This includes a URL-Based Cache Strategy (Step 82).
- **Perplexity-Style Inline Citations**: Simplified display of "Grounded" (evidence-based) and "Inferred" (AI reasoning) citations.
- **Streaming Architecture**: Native streaming using Gemini's `generateContentStream` with `|||` delimiter protocol for raw text streaming, ensuring fast Time To First Token (TTFT). Both streaming and fallback functions use identical raw text format.
- **Localization System**: DB-based localization (PostgreSQL `translations` table) with API caching, allowing new languages to be added without code deployment.
- **Performance Optimization**: Replaced Vertex AI Grounding with Google Custom Search API for latency reduction.
- **Inference Loop Prevention**: Session-based tracking of inferred speakers to filter from `suggestion_chips`.
- **Country-Based Response Language**: Explicit `languageCode` parameter for localized AI responses.
- **Topic-Country Auto Detection (Step 108)**: `detectTopicCountry()` in `server/search/searchClient.ts` analyzes query keywords to automatically determine news country context (US/KR/JP/CN/EU). When US keywords (Trump, Biden, Epstein, etc.) are detected, the system enforces US-only personas even if search results are Korean. Prevents Korean politicians appearing in US news debates.
- **Universal US Stock Search Logic (Step 120)**: `extractUSTickerFromTopic()` prioritizes parentheses ticker patterns `(META)`, `(AVGO)` before company name mapping. When US tickers are detected:
  - `generateUnifiedQuery()` creates stock-specific English queries: `${ticker} stock latest news`, `${ticker} analyst ratings`
  - `checkAndPerformDeepSearch()` uses ticker-based queries for horizontal/vertical expansion
  - Targets Bloomberg, Reuters, CNBC, Yahoo Finance for higher quality English search results
  - Pool stores `detectedTicker` and `searchLocale` for Deep Search reuse across cache paths
- **SUMMON Analytics Dashboard**: Comprehensive user engagement tracking with PostgreSQL (`summon_analytics`, `summon_sessions` tables), including page views, card clicks, search queries, and visitor fingerprinting. Accessible via obscure URLs for security.
- **Enhanced RSS News Card Quality**: Improved news card generation with RSS descriptions, 10 category-based templates for `transformedTitle`, and `verdictQuestion` generation for chatbots. Supports 6 international countries with multilingual prompts.
- **6-Category News System (Config-Driven Architecture)**: Restructured with master `NEWS_CONFIG` object separating settings from logic. Categories: 🔥 NOW (headlines), 🎮 GAME (keyword search: PlayStation, Nintendo, esports), 💻 TECH (TECHNOLOGY topic), 🍿 POPCORN (ENTERTAINMENT topic), 💸 MONEY (BUSINESS topic), 🏟️ ARENA (NATION topic + IP localization). Features:
  - `NEWS_CONFIG` - Single source of truth with keywords[], timeWindow, rankingStrategy (FAST/SLOW)
  - `NEWS_CATEGORIES` - Auto-generated from config for frontend compatibility
  - `buildCategoryRSSUrl()` - Config-driven URL generation with timeWindow support
  - `getRankingWeights()` - FAST (recency 50%, volume 30%) vs SLOW (volume 40%, impact 40%)
  - API endpoint `/api/news/categories` exposes config for frontend sync
- **AI Viral Hook Generator**: Uses Gemini 2.0 Flash Lite to transform boring RSS titles into provocative 40-character Korean hooks (반말 tone). Features:
  - `generateViralHook()` - Single title transformation with 8-second timeout
  - `generateViralHooksForItems()` - Parallel processing via Promise.allSettled (10 hooks in ~800ms)
  - Fallback to cleanTitle on AI failure
- **Scheduled News Update System**: Zero-downtime background updates twice daily:
  - `liveNewsData` global variable - Atomic swap for instant API responses (0ms latency)
  - `runScheduledNewsUpdate()` - Fetches all 6 categories in parallel with AI hook generation
  - `initializeLiveNews()` - Initializes data on server startup with DB cache fallback
  - node-cron schedules at 08:00 & 20:00 KST (23:00 & 11:00 UTC)
  - `/api/news/category/:categoryId` serves pre-computed data instantly (no Gemini call)
- **Live News DB Cache (Cold Start Support)**: Persists `liveNewsData` to PostgreSQL for instant availability on production cold starts:
  - `live_news_cache` table stores full multi-country news data as JSONB (~360 items)
  - `saveLiveNewsToDB()` - Auto-saves after each scheduled update (non-blocking)
  - `loadLiveNewsFromDB()` - Loads cached data on server startup (~0.8s vs 17s fresh fetch)
  - Stale-While-Revalidate pattern: Serves DB cache immediately, refreshes in background
  - Solves "No news found" issue on production deployments after cold starts
- **Category Content Filtering**: `excludeKeywords` field in `NEWS_CONFIG` filters off-topic articles:
  - TECH category excludes game keywords (Nintendo, PlayStation, 마비노기) and finance keywords (FOMC, 금리, Bitcoin, XRP)
  - Step 1.5 filter runs after RSS fetch, before clustering
  - Logs filtered count: `[🚫 Step 1.5] Filtered N off-topic articles from {category}`
- **News Card Snapshot System**: Preserves original news card context for shared conversation rooms:
  - `newsCardSnapshot` JSONB column in `groupChats` table stores full news card data (viralHook, cleanTitle, originalUrl, pubDate, etc.)
  - Double-guarded persistence: Frontend only sends snapshot on first question (`displayedMessages.length === 0`), backend only saves if snapshot is null
  - Ensures shared links display original news context even after twice-daily cache updates
  - Snapshot lifecycle: Saved on first news-triggered message, immutable thereafter
- **Market Watcher System**: Real-time global market monitoring for stock debate context:
  - `MarketOverview` interface tracks 4 major indices (DJI, NASDAQ, S&P500, SOX), mood, summary, and topMovers
  - `updateMarketData()` fetches data every 10 minutes using `yahoo-finance2` (free, $0 cost)
  - `isUSMarketOpen()` checks US market hours (ET 09:30-16:00) to skip updates during off-hours
  - `determineMood()` analyzes 4 indices: VERY_BULL (4 up), BULL (3+ up), BEAR (3+ down), VERY_BEAR (4 down), MIXED
  - `generateSummary()` creates template-based market summary without LLM (cost $0)
  - `checkOutperformance()` compares individual stock vs SPY (S&P 500 ETF) benchmark
  - `isSurging()` detects significant moves: 5%+ daily change OR 3%+ market outperformance
  - `getMarketContextForAI()` generates market context string for AI debate prompts
  - API endpoints: `/api/market` (full data), `/api/market/card` (dashboard format), `/api/market/refresh` (manual trigger)
  - Context injection in `orchestratorService.ts` adds market mood and surge alerts to debate scenarios
- **Market Anomaly Cache Bypass (Step 121)**: Intelligent cache invalidation for critical stock movements:
  - `getStockStatus(ticker)` classifies stock: SURGE (≥5% change OR ≥3% market outperformance), INVERSE (≥3% market divergence), NORMAL
  - `extractTickerFromQuestion()` detects US tickers from Korean/English questions (e.g., "테슬라 주가" → "TSLA")
  - Cache bypass triggers **before** cache lookup when SURGE/INVERSE detected
  - `isUrgent` and `anomalyInfo` flags propagate through streaming and fallback paths
  - `urgentMarketHeader` injects "속보 (Breaking News)" tone into AI prompts with ticker/status/reason context
  - Cost strategy: $0 during normal markets, tokens spent only when anomalies force fresh generation
- **Gamified Prediction Market (Ghost Wallet System)**: Anonymous betting on news outcomes using virtual MANA currency:
  - **Ghost Wallet**: UUID-based no-login economy. New users get 1000 MANA. Stored in localStorage + PostgreSQL (`ghost_users` table).
  - **6 Betting Types**: TRUTH (factual claims), MARKET (stock/price predictions), VERSUS (competition outcomes), TIMELINE (event timing), OVER_UNDER (numeric thresholds), OUTCOME (event results). AI-classified by Gemini.
  - **Betting Eligibility**: Only news with `controversyScore >= 6` AND valid `bettingType !== 'NONE'` AND `voteOptions.length 2-6` AND `resolutionCriteria` exists can be bet on.
  - **Dynamic Odds**: Parimutuel-style odds calculated from total MANA pool ratios (`newsOdds` table). Odds update in real-time.
  - **Tier Progression**: 🌱 Newbie (0) → 🥉 Analyst (5000) → 🥇 Oracle (20000) → 💎 SUMMONER (100000). Tiers based on cumulative points.
  - **Defensive Validation**: AI service clamps invalid controversyScore (0-10), validates voteOptions length (2-6), ensures resolutionCriteria exists, auto-downgrades malformed output to bettingType='NONE'.
  - **DB Tables**: `ghost_users` (wallets), `bets` (bet records), `newsOdds` (odds pools), `news_resolutions` (auto-resolution data).
  - **Frontend**: ConflictCard displays betting badge, BettingModal for placing bets, GhostWalletHeader for MANA display.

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
- **Google Custom Search API**: For search functionalities.