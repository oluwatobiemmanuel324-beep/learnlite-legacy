# 📚 LearnLite — Edutainment Student Hub

> A full-stack AI-powered educational platform combining personalised learning roadmaps, real-time peer collaboration, feed-based edutainment, and an integrated student wallet system.

---

## 🏗️ Architecture Overview

```
learnFrontend/          React 18 + Vite + Tailwind CSS
learnBackend/           Node.js + Express + Prisma ORM
  └─ prisma/            PostgreSQL schema + migrations
  └─ src/
       ├─ routes/       REST API route handlers
       ├─ controllers/  Business logic controllers
       ├─ services/     AI Memory Engine, Feed Generator, etc.
       ├─ middlewares/  JWT auth guard
       ├─ sockets/      Socket.io real-time chat handlers
       └─ config/       Prisma client, Passport config
```

### Technology Stack

| Layer | Technology |
|---|---|
| Frontend UI | React 18, Vite, Tailwind CSS |
| Backend API | Node.js, Express.js |
| Database | PostgreSQL (via Prisma ORM) |
| Real-time | Socket.io |
| Auth | Google OAuth 2.0 via `@react-oauth/google` |
| AI Generation | Google Gemini API (`@google/genai`) |
| Payments | OPay Integration (wallet system) |

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL 14+ running locally
- A Google Cloud project with OAuth 2.0 credentials
- A Google Gemini API key

### 1. Clone & Install

```bash
git clone <repo-url>
cd new

# Backend
cd learnBackend && npm install

# Frontend
cd ../learnFrontend && npm install
```

### 2. Environment Variables

#### Backend (`learnBackend/.env`)

```env
# Database
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/learnlite_db"

# Auth
JWT_SECRET="your-super-secret-jwt-key"

# Google OAuth (for server-side verification)
GOOGLE_CLIENT_ID="your-google-client-id.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="your-google-client-secret"

# AI Generation
GEMINI_API_KEY="your-google-gemini-api-key"

# Server
PORT=5000
```

#### Frontend (`learnFrontend/.env`)

```env
VITE_GOOGLE_CLIENT_ID="your-google-client-id.apps.googleusercontent.com"
```

### 3. Database Setup

```bash
cd learnBackend

# Push schema to PostgreSQL (creates all tables)
npx prisma db push

# Optional: run seeds
npx prisma db seed
```

### 4. Run Development Servers

```bash
# Terminal 1 — Backend API (port 5000)
cd learnBackend && npm run dev

# Terminal 2 — Frontend Vite dev server (port 5173)
cd learnFrontend && npm run dev
```

The frontend Vite proxy is configured to forward `/api/*` requests to `http://localhost:5000`, so no CORS configuration is needed in development.

---

## 📡 API Route Specifications

### Auth (`/api/auth`)

| Method | Route | Description | Auth Required |
|--------|-------|-------------|---------------|
| `POST` | `/api/auth/google` | Authenticate with Google ID token, returns JWT | ❌ |

**Request body:**
```json
{ "token": "<google-id-token-from-frontend>" }
```

**Response:**
```json
{
  "token": "<jwt-token>",
  "user": { "id": "...", "fullName": "...", "email": "...", "fieldOfStudy": "...", "hasCompletedOnboarding": true }
}
```

---

### Onboarding (`/api/onboarding`)

| Method | Route | Description | Auth Required |
|--------|-------|-------------|---------------|
| `GET`  | `/api/onboarding/status` | Check auth session validity | ✅ |
| `POST` | `/api/onboarding/complete` | Save field of study selections | ✅ |

**POST body:**
```json
{ "fieldOfStudy": "[\"Cybersecurity\", \"Data Science\"]", "focusAreas": ["Cybersecurity", "Data Science"] }
```

---

### Roadmaps (`/api/roadmaps`)

| Method | Route | Description | Auth Required |
|--------|-------|-------------|---------------|
| `GET`  | `/api/roadmaps/topics` | Fetch all stored roadmaps with stages | ❌ |
| `GET`  | `/api/roadmaps/stages/:stageId` | Get detailed stage + catalog | ❌ |
| `POST` | `/api/roadmaps/custom-roadmap` | Generate new AI roadmap for a course | ❌ |
| `POST` | `/api/roadmaps/generate-onboarding` | Background: generate roadmaps for onboarding selections | ❌ |

**POST `/api/roadmaps/custom-roadmap` body:**
```json
{ "courseName": "Cybersecurity" }
```

**POST `/api/roadmaps/generate-onboarding` body:**
```json
{ "userId": "user-uuid", "courses": ["Cybersecurity", "Data Science"] }
```

Responds `HTTP 202` immediately; generation runs async in background.

#### Roadmap Stage Schema (Gemini-generated JSON)
Each stage returned includes:
```json
{
  "stageOrder": 1,
  "title": "Foundations of Cybersecurity",
  "description": "...",
  "keyTopics": "CIA Triad, Network Protocols, Threat Modeling",
  "youtubeVideoId": "inWWhr5tnEA",
  "youtubeTitle": "Cybersecurity Fundamentals in 10 Minutes",
  "youtubeQuery": "Cybersecurity Foundations tutorial crash course under 10 minutes",
  "quiz": {
    "title": "Stage Assessment",
    "questions": [/* 5-type quiz: SINGLE, MULTIPLE, TRUE_FALSE, FILL_BLANK, DRAG_DROP */]
  }
}
```

---

### Explore (`/api/explore`)

| Method | Route | Description |
|--------|-------|-------------|
| `GET`  | `/api/explore/topics` | All roadmaps (alias for explore page) |
| `POST` | `/api/explore/messages` | Send a direct message |
| `GET`  | `/api/explore/messages/:userId/:peerId` | Fetch conversation history |
| `POST` | `/api/explore/profile/visit` | Record a profile view |
| `GET`  | `/api/explore/profile/visitors/:userId` | Get profile visitor list |
| `GET`  | `/api/explore/users/search?q=` | Search users by name or field |

---

### Public Posts & Field Communities (`/api/posts`)

| Method | Route | Description |
|--------|-------|-------------|
| `POST` | `/api/posts` | Create and publish a post to a field community |
| `GET`  | `/api/posts?field=...` | Fetch community posts ranked by human-first virality algorithm |
| `POST` | `/api/posts/:postId/like` | Toggle like on a post |

#### Human-Centric Virality Algorithm
$$\text{Score} = \frac{(\text{Human Boost}) \times (\text{Likes} \times 2 + \text{Comments} \times 3 + \text{Media Weight})}{(\text{Age in Hours} + 2)^{1.5}}$$

- **Human Boost**: `2.0x` for real human posts, `0.4x` for AI-generated posts
- **Media Weight**: `2.5x` for practical user video clips (`mediaType === "VIDEO"`)
- **Fallback**: Empty community feeds automatically inject interactive LearnLite AI trivia polls.

---

### Feed (`/api/feed`)

| Method | Route | Description |
|--------|-------|-------------|
| `GET`  | `/api/feed?course=CYBERSECURITY` | Fetch feed posts (filtered by course) |
| `GET`  | `/api/feed/ai-trivia` | Generate fresh AI trivia posts via Gemini |

**`/api/feed/ai-trivia` response:**
```json
[
  {
    "id": "trivia-1",
    "author": "LearnLite AI",
    "handle": "@learnlite_ai",
    "avatar": "🤖",
    "topic": "Cybersecurity",
    "headline": "What is SQL Injection and how do you prevent it?",
    "summary": "...",
    "takeaway": "Always use parameterized queries...",
    "quiz": {
      "question": "Which defense prevents SQL injection attacks?",
      "options": ["Parameterized queries", "Longer passwords", "HTTP headers"],
      "answer": "Parameterized queries"
    }
  }
]
```

---

### Chat (`/api/chat`)

> All chat routes require JWT Bearer token in `Authorization` header.

| Method | Route | Description |
|--------|-------|-------------|
| `GET`  | `/api/chat/groups` | Get user's study groups |
| `GET`  | `/api/chat/groups/:groupId/messages` | Fetch last 50 messages |
| `POST` | `/api/chat/groups/:groupId/messages` | Send message to group |
| `POST` | `/api/chat/groups/:groupId/bot-query` | Direct AI bot query |
| `POST` | `/api/chat/groups` | Create a new study group |
| `POST` | `/api/chat/groups/join` | Join group by ID |
| `POST` | `/api/chat/ai-tutor` | 1-on-1 tutoring chat with LearnLite AI |

#### Socket.io Real-time Chat Events

Connect to `http://localhost:5000` with auth header:
```js
const socket = io('http://localhost:5000', {
  auth: { token: localStorage.getItem('token') }
});
```

| Event (emit) | Payload | Description |
|---|---|---|
| `join_group` | `{ groupId }` | Join a study group room |
| `leave_group` | `{ groupId }` | Leave a study group room |
| `send_message` | `{ groupId, content }` | Send a message (triggers AI if `@learnlite` included) |

| Event (on) | Payload | Description |
|---|---|---|
| `new_message` | `{ id, content, sender, createdAt }` | Broadcast to all room members |
| `bot_typing` | `{ groupId, isTyping: boolean }` | LearnLite AI typing indicator |

> **Tagging AI:** Include `@learnlite` anywhere in a message to trigger the AI Memory Engine response.

---

### Wallet (`/api/v1/wallet`)

Handles student wallet operations: deposits, peer-to-peer gifts, thrift contributions.

### Support (`/api/v1/support`)

Handles student support ticket lifecycle: creation, responses, status updates.

---

## 🧩 Key Features

### 🗺️ AI-Powered Learning Roadmaps
- Dynamic roadmap generation per course using Google Gemini
- 5-type interactive stage quizzes (Single, Multiple, True/False, Fill-in-blank, Drag-drop)
- Embedded YouTube tutorials (privacy-enhanced `youtube-nocookie.com`)
- Sliding tab view: Curriculum & Video / Practice Quiz
- Exam-style countdown timer with auto-submit

### 🏠 Home Edutainment Feed
- **AI Trivia Posts:** LearnLite AI auto-publishes interactive concept posts with clickable quiz polls
- **User Video Clips:** Short educational video uploads with in-feed player
- Like, comment, and share on all posts

### 💬 Real-time Messaging
- WhatsApp-inspired group study rooms via Socket.io
- `@learnlite` AI tag triggers instant AI tutoring response
- Direct messages (1-on-1 peer chats)
- LearnLite AI direct message channel

### 👤 Google SSO Authentication
- Single Sign-On only — no email/password forms
- JWT session (10-minute idle timeout with activity detection)

### 💼 Student Wallet
- Upkeep loan / thrift savings
- P2P gifting between students
- Transaction ledger

---

## 📁 Database Models (Prisma Schema)

| Model | Description |
|---|---|
| `User` | Student/Admin accounts with Google OAuth fields |
| `Roadmap` | AI-generated course roadmap |
| `RoadmapStage` | Individual stage with quiz + YouTube video metadata |
| `StudyGroup` | Named group chat rooms |
| `GroupMember` | User ↔ Group membership |
| `Message` | Group or direct messages (supports bot messages) |
| `GroupMemory` | Persistent AI context per group |
| `Post` | Home feed posts (text + media + AI trivia) |
| `Comment` / `Like` | Post engagement |
| `Wallet` / `WalletLedger` | Student wallet + transaction history |
| `P2PGift` | Peer-to-peer token transfers |
| `SupportTicket` | Student support requests |
| `UserActivity` | XP / activity log |
| `ProfileView` | Who visited your profile |

---

## 🛠️ Development Scripts

```bash
# Backend
npm run dev       # nodemon dev server (port 5000)
npm start         # production server

# Frontend
npm run dev       # Vite HMR dev server (port 5173)
npm run build     # Production build
npm run preview   # Preview production build

# Database
npx prisma db push        # Apply schema changes
npx prisma studio         # Open Prisma GUI at localhost:5555
npx prisma generate       # Regenerate client after schema changes
```

---

## 🔐 Security Notes

- JWT tokens stored in `localStorage` (10-minute idle timeout auto-logout)
- Google OAuth token verified server-side via `google-auth-library`
- All sensitive routes protected by `protect` middleware
- YouTube embeds use `youtube-nocookie.com` (privacy-enhanced mode)
- Socket.io connections authenticated via JWT on handshake

---

## 🚢 Deployment Checklist

- [ ] Set all `.env` variables in production environment
- [ ] Run `npx prisma db push` against production database
- [ ] Configure CORS origins in `server.js` (replace `*`)
- [ ] Set `VITE_GOOGLE_CLIENT_ID` in frontend build environment
- [ ] Add production domain to Google Cloud OAuth allowed origins
- [ ] Enable HTTPS (required by Google OAuth)

---

*LearnLite — Built with ❤️ using React, Express, Prisma, and Google Gemini AI*

