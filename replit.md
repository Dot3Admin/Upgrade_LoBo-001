# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system for Korean universities, providing intelligent, multilingual AI assistance to students and faculty. It enhances education through advanced AI interactions, robust content handling, and a sophisticated Retrieval Augmented Generation (RAG) system. Key capabilities include real-time chat, document analysis, agent management, multi-agent debates with character orchestration, "Canon Lock" mode, and a mobile-first React frontend. The project aims to optimize AI responses, improve user experience, and offer powerful administrative tools and advanced analytics.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

## System Architecture
### UI/UX Decisions
The frontend uses React 18, TypeScript, and Vite, with Radix UI and Tailwind CSS for a responsive, mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, a card-based home layout with customizable grids and drag-and-drop editing, optimized for readability and user experience across devices.

### Technical Implementations
The backend is built with Node.js, Express.js (TypeScript), and Replit Auth.
Key features include:
- **Agent System**: Category-based, multilingual agents with customizability, expertise-based routing, advanced character orchestration for multi-agent debates, and "Canon Lock" for persona enforcement, including multi-language recommendations and a Descriptive Persona Architecture.
- **Chat Interface**: Supports real-time messaging, document integration, reactions, notifications, and streaming responses with dual LLM provider support.
- **Document Processing**: AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
- **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
- **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection and persona localization.
- **AI Response Enhancement**: Advanced conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
- **RAG System with Semantic Search**: Employs embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL for freshness, and a One-Shot Adaptive RAG architecture with Entity Profile database.
- **CallNAsk System**: Enables anonymous guest access for public agent chats with Gemini-powered character auto-generation and a 3-stage fallback for answer retrieval using an Agentic RAG Architecture.
- **SUMMON "Podcast Edition"**: A rebranded debate system simulating a podcast studio with dynamic character orchestration, evidence-based grounding, and analytics tracking, including specific steps for dynamic extraction, speaker filtering, archetype grounding, and real person inference mode.
- **Knowledge Pool System**: Hybrid Knowledge Strategy for debates, utilizing pre-chat batch search, Progressive Deep Search, and agent lifecycle management.
- **Persistent Shared Knowledge Pool**: Cross-user search result caching with PostgreSQL, SHA256 query hashing, TTL-based expiration, and Stale-While-Revalidate pattern, including a URL-Based Cache Strategy.
- **Perplexity-Style Inline Citations**: Simplified display of "Grounded" (evidence-based) and "Inferred" (AI reasoning) citations.
- **Streaming Architecture**: Native streaming using Gemini's `generateContentStream` with `|||` delimiter protocol for raw text streaming, ensuring fast Time To First Token (TTFT).
- **Localization System**: DB-based localization (PostgreSQL `translations` table) with API caching, allowing new languages to be added without code deployment.
- **Performance Optimization**: Replaced Vertex AI Grounding with Google Custom Search API for latency reduction.
- **Topic-Country Auto Detection**: Analyzes query keywords to automatically determine news country context (US/KR/JP/CN/EU), enforcing country-specific personas where relevant.
- **Universal US Stock Search Logic**: Extracts US tickers from topics to generate stock-specific English queries for financial news sources and uses persistent `detectedTicker` and `searchLocale` for deep search reuse.
- **SUMMON Analytics Dashboard**: Comprehensive user engagement tracking with PostgreSQL, including page views, card clicks, search queries, and visitor fingerprinting.
- **Enhanced RSS News Card Quality**: Improved news card generation with RSS descriptions, 10 category-based templates for `transformedTitle`, and `verdictQuestion` generation for chatbots, supporting 6 international countries.
- **6-Category News System (Config-Driven Architecture)**: Restructured with master `NEWS_CONFIG` object for categories like NOW, GAME, TECH, POPCORN, MONEY, and ARENA, featuring config-driven URL generation and ranking strategies (FAST/SLOW).
- **AI Viral Hook Generator**: Uses Gemini 2.0 Flash Lite to transform RSS titles into provocative 40-character Korean hooks, with parallel processing and fallbacks.
- **Scheduled News Update System**: Zero-downtime background updates twice daily using a `liveNewsData` global variable for atomic swaps and `node-cron` scheduling.
- **Live News DB Cache (Cold Start Support)**: Persists `liveNewsData` to PostgreSQL for instant availability on cold starts, employing a Stale-While-Revalidate pattern.
- **Category Content Filtering**: `excludeKeywords` field in `NEWS_CONFIG` filters off-topic articles.
- **News Card Snapshot System**: Preserves original news card context for shared conversation rooms in the `groupChats` table, ensuring immutability after the first message.
- **Market Watcher System**: Real-time global market monitoring for stock debate context, tracking major indices, mood, summary, and top movers using `yahoo-finance2`, injecting market context into AI debate prompts.
- **Market Anomaly Cache Bypass**: Intelligent cache invalidation for critical stock movements (SURGE, INVERSE) based on real-time stock status, injecting "Breaking News" tone into AI prompts.
- **Global Saga Narrative UX**: Story-first experience with direct chat entry from news cards, auto-generated moderator opening messages, and an AI Archivist Panel for historical context queries.
- **Gamified Prediction Market (Ghost Wallet System)**: Anonymous betting on news outcomes using virtual MANA currency, featuring 6 betting types classified by AI, dynamic parimutuel odds, and a tier progression system.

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
- **yahoo-finance2**: For market data.