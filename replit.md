# LoBo - University AI Chatbot System

## Overview
LoBo is a Korean university AI chatbot system providing intelligent assistance to students and faculty. It features a modern, mobile-first React frontend with real-time chat, document analysis, and comprehensive agent management. Built as a full-stack TypeScript application, LoBo aims to provide seamless multilingual support, advanced document handling, and personalized AI interactions for an enhanced educational experience. Key capabilities include advanced character orchestration for dynamic multi-agent debates, a "Canon Lock" mode for theologically strict responses, and an intuitive card-based home layout for navigation.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

## System Architecture
### Frontend
-   **Framework**: React 18 with TypeScript, Vite.
-   **UI Toolkit**: Radix UI components styled with Tailwind CSS for responsive, mobile-first design.
-   **State Management**: TanStack Query.
-   **Routing**: Wouter.
-   **UI/UX Decisions**: Apple Messages-inspired chat UI, clean flat design for login and admin interfaces, adaptive color scheme, standardized modals, consistent button styling. Card-based home layout with Windows Phone Live Tile aesthetic, 3D flip animations, real-time message previews, customizable grid-based layouts, folder organization, shortcut cards, and drag-and-drop editing with icon and color customization.

### Backend
-   **Runtime**: Node.js with Express.js (TypeScript, ES modules).
-   **Authentication**: Replit Auth with session-based authentication.
-   **File Processing**: Multer for file uploads (TXT, DOC, DOCX, PPT, PPTX, PDF). Tesseract OCR for scanned document text extraction.
-   **API Integration**: OpenAI GPT-4o, Google Gemini 2.0/2.5, OpenAI Vision API (optional).
-   **Core Features**:
    -   **Agent System**: Category-based agents with custom icons/colors, multilingual support, and expertise-based @mention routing.
    -   **Chat Interface**: Real-time messaging, document integration, message reactions, notifications, and streaming responses. Supports 1:1 and group chats. Dual LLM provider support (OpenAI/Gemini) with per-room configuration.
    -   **Document Processing**: AI summarization, key point extraction, full-text indexing, and agent-linked contextual responses. OCR support for scanned PDFs (Tesseract). Optional Vision API for advanced visual content analysis.
    -   **Authentication & Authorization**: Role-based access control and secure session management.
    -   **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
    -   **Bulletin Board System**: Full bulletin board with role-based permissions, integrated with card layout system.
    -   **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection.
    -   **Group Chat Management**: Participant notifications, user removal, and leave functionality.
    -   **AI Response Enhancement**: Advanced conversational diversity, context-aware personalized interactions, and robust handling of incomplete responses.
    -   **Knowledge Boundary System**: Intelligent response routing to assess agent expertise limits.
    -   **Multi-Turn Conversation System**: Sequential orchestration with duplicate response prevention, fingerprint-based cache, and fallback mechanisms.
    -   **User Profile System**: Comprehensive profile management for personalized, culturally-aware AI interactions.
    -   **Advanced Character Orchestration**: Includes interaction probabilities, mandatory cross-character mentions, writing style libraries, strong opposition system, and a two-stage anchor system for dynamic multi-agent debates.
    -   **Canon Lock Mode**: Ensures theologically strict responses rooted in biblical canon through a flexible hybrid system with role-specific templates and custom rules. Custom rules use a **passthrough strategy** where role names (e.g., "약장사 같은 학원 선생") are stored verbatim and injected directly into AI prompts, preserving nuanced modifiers without essence extraction.
    -   **AI Character Recommendation**: Multi-language recommendations with diversity based on Era/Reality × Perspective/Stance × Role/Position, including "Ordinary Person Characters" across a 4-level maturity system.
    -   **Descriptive Persona Architecture**: Preserves character authenticity using a priority hierarchy (character_thinking > tone_relationship > tone_intensity), prohibited phrases, and tone audit logging.
    -   **Dynamic Dialogue Template v3**: Advanced conversational rhythm and emotional connectivity system for multi-character debates.
    -   **Scenario-Based Turn Management**: Combines static relationship matrices with dynamic scenario summaries to enhance multi-agent conversations, integrating summarized context into AI prompts.
    -   **RAG System with Semantic Search**: Embedding-based vector search using OpenAI `text-embedding-3-large` with PostgreSQL `pgvector` extension. Features hybrid search (keyword + semantic similarity), multilingual query support, and token optimization via smart truncation and reduced chunk sizes.
    -   **Token Optimization Engine**: Intelligent conversation history compression, dynamic context adjustment, and optimized system prompts to reduce API costs.

### Database
-   **ORM**: Drizzle ORM.
-   **Database**: PostgreSQL (Neon serverless).
-   **Session Storage**: PostgreSQL-based.
-   **Schema**: Supports users, agents, conversations, messages, documents, card folders, and card layouts, including document embeddings for semantic search.

## External Dependencies
-   **OpenAI API**: For GPT-4o language models, Vision API, and embedding generation (`text-embedding-3-large`).
-   **Google Gemini API**: For Gemini 2.5-pro, 2.5-flash, 2.0-flash, 2.0-flash-lite models.
-   **Neon Database**: Serverless PostgreSQL hosting.
-   **Replit Auth**: Authentication service.
-   **TypeScript**: Primary development language.
-   **Drizzle ORM / Drizzle Kit**: Database interaction and migrations.
-   **Tailwind CSS**: Utility-first CSS framework.
-   **Radix UI**: Accessible UI component library.
-   **Lucide React**: Icon library.
-   **Tesseract OCR**: For scanned document text extraction.
-   **Poppler**: PDF to image conversion for OCR processing.
-   **Sharp**: Image processing library for Vision API cost optimization.

## Recent Changes (2025-11-09)
-   **Gemini 2.0 Model Migration**: Updated all Gemini model references from deprecated 1.x versions (1.5-flash, 1.5-pro, 1.0-pro) to current 2.x models (2.5-pro, 2.5-flash, 2.0-flash, 2.0-flash-lite). Default Gemini model set to `gemini-2.0-flash`.
-   **Multi-Provider LLM Support**: Completed dual LLM provider architecture allowing per-room selection between OpenAI and Gemini APIs with independent model and temperature configuration.
-   **Provider Field Persistence**: Fixed critical bug in storage layer ensuring `provider` field is returned by all group chat selectors (getGroupChat, getGroupChatById, getUserGroupChats, getPublicGroupChats).
-   **Situation-Based Tone Variation System**: Implemented lightweight rule-based situation detection (10 categories) to prevent repetitive character speech patterns. System detects user message context (agreement, disagreement, questions, etc.) via regex patterns and injects concise tone hints (~10-20 tokens) into character prompts. Falls back to 'general' when ambiguous, preserving LLM flexibility. Integrated into agentOrchestrator.ts with situationDetector.ts and characterPersonaBuilder.ts.
-   **Google Search Grounding Disabled**: Completely disabled Google Search Grounding (Gemini's grounding tool) due to reliability issues (outdated information, character identity loss). All `enableGoogleSearch` flags set to `false` across agentOrchestrator.ts (Lines 797, 946) and gemini.ts. System now exclusively uses existing news infrastructure (RSS feeds + web search) for real-time information. Character identity protection prompts and few-shot examples remain in codebase but are now inactive dead code paths.
-   **Canon Lock Immersive Mode Enhancement**: Strengthened Canon Lock transformer to ensure all characters respond as themselves (not advisors). Added explicit "현재 이 역할을 수행 중" (currently performing this role) declaration and prohibited third-person advisory tone ("~해야 합니다"). Applies universally to all custom Canon Lock rules in canonLockTransformer.ts, solving the issue where historical characters (e.g., "미국 제45대 대통령") were answering as observers instead of first-person actors.
-   **Structured Persona Fields**: Added `speechStyleTemplate` (text) and `policyStances` (jsonb) to agents schema for database-level storage of enriched persona data. speechStyleTemplate takes priority over legacy hardcoded speechStyle functions. policyStances formatted as structured bullet lists under "핵심 입장 및 주장" section in prompts. Both fields supported in persona update API endpoint with Zod validation.
-   **Canon Lock News Auto-Injection**: Canon Lock agents now bypass keyword detection and always trigger news retrieval regardless of user message content, ensuring real-time information context. Non-Canon agents retain keyword-based news detection. Implemented via `canonEnabled || isNewsRelatedQuestion` condition in agentOrchestrator.ts.
-   **Canon Lock Persona Integration**: transformPromptForCanonLock extended to accept and inject speechStyleTemplate and policyStances, preventing enriched persona data loss during Canon Lock prompt override. Ensures Canon agents maintain consistent speech patterns and policy positions across all interaction modes.
-   **Canon Lock 'balanced' Mode Bug Fix**: Fixed critical bug where `strictMode='balanced'` with `customRule` was not triggering `expandCanonLockRule`, resulting in empty `canonRule` and bypassing Canon Lock transformation entirely. Broadened condition from `strictMode === 'custom'` to `(strictMode === 'custom' || strictMode === 'balanced')` in canonLockTransformer.ts line 599, ensuring customRule is properly processed for balanced mode agents. This fix enables agents like Donald Trump (agent 595) to maintain authentic persona with custom speech patterns and policy stances.
-   **Canon Lock Long-Form Persona Fix**: Fixed `expandCanonLockRule` to detect long-form custom rules (>100 characters) and return them verbatim instead of injecting into short-keyword templates. Prevents malformed prompts where 1600+ character personas were interpolated into template sentences like "당신은 **지금 현재** [entire persona]입니다", causing grammatically broken instructions.
-   **News Search Keyword Extraction Improvement**: Enhanced `extractNewsKeywords` to remove Korean particles (가/이/은/는/을/를 etc), expanded stopword list, and reduced keyword limit from 5 to 3 words. Adds "트럼프", "셧다운" to category keywords for better matching. This fixes news search failures where queries like "정부 셧다운이 장기화 되고 있습니다" failed to match "美셧다운" in DB.