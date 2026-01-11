# LoBo - University AI Chatbot System

## Overview
LoBo is a full-stack TypeScript AI chatbot system designed for Korean universities. Its primary purpose is to provide intelligent, multilingual AI assistance to students and faculty, enhancing education and improving user experience. Key capabilities include real-time chat, advanced document analysis, and a sophisticated RAG system with comprehensive agent management, multi-agent debates, and character orchestration. The project aims to deliver optimized AI responses, powerful administrative tools, and in-depth analytics through a modern, mobile-first React frontend.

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
The frontend, built with React 18, TypeScript, and Vite, utilizes Radix UI and Tailwind CSS for a mobile-first design inspired by Apple Messages. It features an adaptive color scheme, standardized components, and a customizable card-based home layout. Scenario mode employs messenger-style bubbles with pastel colors, rounded corners, and increased message spacing. A mobile-optimized chat layout aligns speakers intelligently. Multi-character support includes intelligent group chat layouts, full-width center-aligned stage directions, and role-based alignment.

### Technical Implementations
The backend is built with Node.js, Express.js (TypeScript), and Replit Auth.
-   **Agent System**: Supports category-based, multilingual agents with customizability, expertise-based routing, multi-agent debates, and "Canon Lock" for persona enforcement.
-   **Chat Interface**: Provides real-time messaging, document integration, reactions, notifications, and streaming responses with dual LLM provider support.
-   **Document Processing**: Includes AI summarization, key point extraction, full-text indexing, agent-linked contextual responses, and OCR support.
-   **Master Admin System**: Features a dashboard for system monitoring, user/agent/document/organization management, QA logs, bulk operations, and comprehensive analytics infrastructure for token usage, geo-location, device, and OS tracking. A high-security Secret Admin Dashboard provides detailed summary cards, geographical distribution, cost analysis, and device statistics, with data filterable by country and internal traffic exclusion.
-   **Internationalization**: Offers full multilingual support for UI and AI responses with intelligent language detection and persona localization.
-   **AI Response Enhancement**: Focuses on conversational diversity, context-aware personalization, robust multi-turn conversation handling, caching, and temporal context injection.
-   **RAG System with Semantic Search**: Employs embedding-based vector search (PostgreSQL `pgvector`), hybrid search, token optimization, Smart TTL, and a One-Shot Adaptive RAG architecture with an Entity Profile database.
-   **SUMMON Engines**: Features a Node-based search engine simulating a podcast studio with dynamic orchestration, and a Debate Engine for structured, evidence-based arguments with dynamic stakeholder casting. Includes Universal Watch Mode, role-based orchestration, Strong-Claim Filter, anti-repetition logic, Evidence-Grounded Casting Guard, and a Cast Manifest System. Supports "Me" Character System for user participation, token-based content length control, character trait parsing, Director Mode Edit System, Fanfic Options System, Director's Note Full Control, Anonymous Author System, Scene Continuation Guard, AI Recommend One-Click Flow, and Scene Bridge System. The Genre 2.0 Revamp introduced fanfic-optimized genres with comprehensive prompt snippets and an AI auto-fill API for genre and option recommendations.
-   **Share Page System**: Provides a playback system with animation flicker prevention and scroll synchronization.
-   **Knowledge Pool System**: Uses a Hybrid Knowledge Strategy including pre-chat batch search, Progressive Deep Search, and cross-user search result caching, alongside Atomic Session Incineration, Persona Stance Guard, Institutional Persona Alignment, and Language Consistency.
-   **Citation System**: Implements Perplexity-style inline `[n]` citations with non-streaming JSON responses and a link quality gate.
-   **Intervention Engine**: A real-time correction system for inserting FactChecker or Host intervention turns based on validation failures.
-   **Speaker Label Validation**: Prevents generic speaker labels from LLM hallucination.
-   **User Experience Enhancements**: Includes smart auto-scroll, session isolation, hierarchical question system, duplicate message consolidation, progressive speaker chip activation, and consecutive speaker prevention.
-   **Persona Orchestration**: Dynamic mentioned persona extraction, inline objective summary for new conversations, and "Persona Rampage Direct Injection" for LLM-generated titles and casual speech patterns.
-   **Multi-Language Prompt Template System**: Supports ko/en/ja across all debate prompts with language-neutral output.
-   **Turn Guarantee System**: Smart retry logic with forced alert messages to ensure minimum turn counts.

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
-   **Tesseract OCR**: Scanned document text extraction.
-   **Poppler**: PDF to image conversion.
-   **Sharp**: Image processing library.
-   **ua-parser-js**: User-Agent parsing.
-   **Google News RSS Feeds**: For real-time news integration.
-   **Google Custom Search API**: For search functionalities.
-   **yahoo-finance2**: For real-time market data.