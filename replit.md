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
-   **API Integration**: OpenAI GPT-4o, OpenAI Vision API (optional).
-   **Core Features**:
    -   **Agent System**: Category-based agents with custom icons/colors, multilingual support, and expertise-based @mention routing.
    -   **Chat Interface**: Real-time messaging, document integration, message reactions, notifications, and streaming responses. Supports 1:1 and group chats.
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