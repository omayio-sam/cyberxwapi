# Nutter API - WhatsApp Integration Platform

## Overview

Nutter API is a production-ready full-stack WhatsApp API service that allows users to programmatically send WhatsApp messages through a simple REST API. The application features a modern landing page, user authentication system, WhatsApp account linking via QR code scanning, and permanent API key management. Users can register, link their WhatsApp account by scanning a QR code, receive a permanent API key that never changes, and use that key to send WhatsApp messages via REST endpoints.

## Recent Changes (August 10, 2025)

### WhatsApp Connection Successfully Established
- **Connection confirmed working**: WhatsApp instance now connected (phoneNumber: 254716695593)
- **Message sending operational**: Successfully sent test message "jhuluu" with messageId: 3EB0F1598057F6A4E22C40
- **QR code method used**: More stable than pair codes for initial connection establishment
- **Session persistence active**: Connection maintained across server restarts via MongoDB storage
- **Browser identification**: Updated to display "CYBERX(API)" in WhatsApp Web
- **Message history fixed**: Table responsiveness improved and message IDs now display properly

### Authentic Pair Code Implementation via Baileys Middleman System
- **Pair code generation confirmed working**: Generated multiple authentic codes (D17A7Q53, C2AADTZB, etc.)
- **Authentic WhatsApp server integration**: System properly requests real pair codes via Baileys' requestPairingCode() method
- **Middleman architecture**: Application serves as intermediary between WhatsApp servers and users
- **Connection stability resolved**: QR code method provides more stable initial connections than pair codes

### WhatsApp Session Persistence via MongoDB Storage (August 9, 2025)
- **Complete MongoDB integration**: All WhatsApp session credentials now stored in MongoDB instances collection
- **Server restart resilience**: WhatsApp connections automatically restore without QR code scanning
- **Dual storage system**: Baileys filesystem storage + MongoDB backup for maximum reliability  
- **Auto-credential backup**: Session credentials saved to MongoDB on every update
- **Session restoration priority**: MongoDB credentials checked first, filesystem as fallback

### Authentication-Required Package Selection & Service Countdown System (August 9, 2025)
- **Account conversion successful**: Fixed user trial status from Basic to proper 3-day trial
- **Database cleanup completed**: Removed 6 stuck subscriptions and 4 pending payments
- **Ultra-strict payment flow**: Subscriptions activate only after confirmed payment completion
- **Mandatory authentication for all package selection**: Users must login/register before choosing any package
- **Payment-activated service timers**: Service countdown begins precisely when payment is confirmed

### Previous Updates (August 8, 2025)
- **Updated API key system to be truly permanent**: Each user gets exactly one API key that never changes
- **Enhanced security with retrievable keys**: Users can access their permanent API key anytime from the dashboard
- **Added keyValue field to schema**: API keys are now stored with their actual value for retrieval
- **Updated frontend behavior**: Button text changes to "Copy My API Key" for existing keys
- **Improved user experience**: Keys are automatically copied to clipboard when accessed

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript using Vite as the build tool
- **UI Library**: Radix UI components with shadcn/ui styling system
- **Styling**: Tailwind CSS with CSS variables for theming
- **Routing**: Wouter for client-side routing
- **State Management**: TanStack Query (React Query) for server state management and caching
- **Form Handling**: React Hook Form with Zod validation
- **Authentication**: JWT-based authentication with HTTP-only cookies

The frontend follows a component-based architecture with reusable UI components, custom hooks for authentication and WhatsApp functionality, and a clean separation of concerns between data fetching, state management, and presentation.

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **Authentication**: JWT tokens with bcrypt password hashing
- **Session Management**: HTTP-only cookies for secure token storage
- **Rate Limiting**: Custom in-memory rate limiting middleware with different limits for auth and API endpoints
- **WhatsApp Integration**: Baileys library for WhatsApp Web API communication
- **API Design**: RESTful endpoints with proper error handling and validation

The backend implements a layered architecture with separation of routes, services, middleware, and data access layers. It includes comprehensive error handling, request/response logging, and security middleware.

### Database Schema
The application uses PostgreSQL with four main tables:
- **users**: Stores user credentials and account information
- **api_keys**: Manages API keys with usage tracking and credit limits
- **whatsapp_sessions**: Handles WhatsApp connection state and session data
- **message_history**: Tracks sent messages with status and error information

All tables include proper foreign key relationships, timestamps, and UUID primary keys for security.

### Authentication & Authorization
- **User Authentication**: JWT-based system with access and refresh tokens
- **Password Security**: bcrypt with 12 salt rounds for password hashing
- **API Key Authentication**: Secure API key generation using crypto.randomBytes with hashed storage
- **Rate Limiting**: Tiered rate limiting (general, auth, API endpoints) to prevent abuse
- **Session Management**: HTTP-only cookies prevent XSS attacks

### WhatsApp Integration
- **QR Code Generation**: Baileys library generates QR codes for WhatsApp Web linking
- **Session Persistence**: WhatsApp sessions stored in filesystem with database metadata
- **Real-time Updates**: Connection status polling for live dashboard updates
- **Message Sending**: Direct integration with WhatsApp Web protocol via Baileys
- **Error Handling**: Comprehensive error tracking for failed messages

## External Dependencies

### Core Dependencies
- **@neondatabase/serverless**: PostgreSQL database connection with serverless support
- **drizzle-orm**: Type-safe ORM for database operations with PostgreSQL dialect
- **@whiskeysockets/baileys**: WhatsApp Web API client for QR generation and message sending
- **bcryptjs**: Password hashing and comparison for user authentication
- **jsonwebtoken**: JWT token generation and verification for session management

### Frontend Libraries
- **@tanstack/react-query**: Server state management, caching, and data synchronization
- **@radix-ui/***: Headless UI components (dialogs, forms, navigation, etc.)
- **@hookform/resolvers**: React Hook Form integration with Zod validation
- **wouter**: Lightweight client-side routing for single-page application navigation
- **tailwindcss**: Utility-first CSS framework with custom design system

### Development & Build Tools
- **vite**: Fast build tool and development server with HMR support
- **typescript**: Type safety across the entire application stack
- **zod**: Runtime type validation and schema definition for API contracts
- **esbuild**: Fast JavaScript bundler for production server builds

### Database & Infrastructure
- **connect-pg-simple**: PostgreSQL session store for Express sessions (if needed)
- **cors**: Cross-Origin Resource Sharing middleware for API access
- **express**: Web framework for REST API and static file serving