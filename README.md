# Cortex AI — Multi-Agent AI Workspace

> **One workspace. Multiple specialist agents.**

Cortex AI is a full-stack, multi-agent AI productivity platform built with a microservices backend (Express API Gateway, Auth, Chat, and LangGraph Agent services) and a responsive React + Redux Toolkit frontend. Users authenticate with Google (Firebase Auth + HTTP-only Redis sessions) and collaborate with specialized AI agents from a unified chat workspace.

---

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Specialist Agents & Rate Limits](#specialist-agents--rate-limits)
- [Prerequisites](#prerequisites)
- [Environment Configuration](#environment-configuration)
- [Installation & Running Locally](#installation--running-locally)
- [Deploying to Render](#deploying-to-render)
- [API Reference](#api-reference)
- [Frontend Routes](#frontend-routes)

---

## Features

- **Google Authentication & 7-Day Redis Sessions**: Firebase Google Sign-In on the frontend verified via `firebase-admin` in the Auth service, backed by an HTTP-only `session` cookie stored in Redis (`EX` 7 days) and validated through `GET /api/me`.
- **LangGraph Multi-Agent Orchestration**:
  - **Auto Mode**: Automatically routes prompts (and uploaded images/PDFs) to the best specialist agent.
  - **Manual Mode**: Select **Chat**, **Coding**, **PDF**, **PPT**, **Image**, or **Search** directly from the sticky composer bar.
- **Code Generation & Live Artifact Panel**: Generates multi-file code artifacts rendered in a split `ArtifactPanel` with a file explorer and live sandboxed preview for web projects (HTML/CSS/JS/React/Vue/Next.js).
- **Document & Presentation Workflows**:
  - **PDF Generation**: Creates formatted PDFs via Gemini + `pdfkit` and uploads them to AWS S3 with 24-hour presigned download URLs.
  - **PDF RAG (Chat with PDFs)**: Uploads PDFs, extracts and splits text, embeds chunks with Gemini embeddings, stores vectors in Zilliz Cloud (Milvus) scoped per `conversationId`, and answers follow-up questions with per-conversation RAG context toggles.
  - **PPT Generation**: Generates styled slide decks (`1–6` slides, customizable visual style) using Gemini + `pptxgenjs` and serves them via S3 presigned URLs.
- **Vision & Web Search**:
  - **Image Generation**: Prompt enhancement + Pollinations generation stored on S3.
  - **Image Analyzer**: Multimodal image inspection via Gemini when attaching images in `Auto` or `Image` mode.
  - **Web Search**: Real-time Tavily search with Markdown-formatted responses and visual search image cards.
- **Thread & Message Management**:
  - Conversations grouped by date (`Today`, `Yesterday`, `Previous 7 days`, `Older`).
  - Inline thread renaming, plus deletion of **entire conversation threads** and **individual messages** (from MongoDB, Redis agent memory, and Redux/localStorage state) with confirmation dialogs.
- **Per-Agent Rate Limiting with Live Countdown**:
  - Redis-backed per-user, per-agent 60-second rate limits (`429 Retry-After`) with a live countdown banner, agent pill cooldown badges, send guard, and prompt text preservation in the frontend.

---

## Architecture

```text
┌───────────────────────────┐
│   Frontend (Vite + React) │  http://localhost:5173
└─────────────┬─────────────┘
              │ (cookies / credentials: true)
              ▼
┌───────────────────────────┐
│  API Gateway (:8000)      │  Express + express-http-proxy
│  - /api/me                │  Redis session middleware (`protect`)
│  - injects x-user-id      │
└──┬──────────┬──────────┬──┘
   │          │          │
   ▼          ▼          ▼
┌──────┐  ┌───────┐  ┌──────────────┐
│ Auth │  │ Chat  │  │ Agent (:8003)│
│:8001 │  │ :8002 │  │ LangGraph    │
└──┬───┘  └───┬───┘  └──┬──┬──┬──┬──┘
   │          │         │  │  │  │
   ▼          ▼         ▼  │  │  ▼
Redis     MongoDB    Redis │  │ Zilliz Cloud (PDF RAG)
MongoDB              S3 ───┘  └─▶ Groq / Gemini / OpenRouter / Tavily
```

---

## Tech Stack

### Frontend (`Frontend/`)
- **Core**: React 19, Vite 8, React Router v7
- **State Management**: Redux Toolkit (`@reduxjs/toolkit`, `react-redux`)
- **Styling & Icons**: Tailwind CSS v4, `lucide-react`
- **Content Rendering**: `react-markdown`, `remark-gfm`
- **Auth & HTTP**: Firebase JS SDK v13, Axios (`withCredentials: true`)

### Backend (`Backend/`)
- **Runtime & Framework**: Node.js (ESM), Express 5, `express-http-proxy`
- **Databases & Cache**: MongoDB (Mongoose), Redis (`ioredis`)
- **AI & Orchestration**: `@langchain/langgraph`, `@langchain/core`, `@langchain/groq`, `@langchain/google-genai`, `@langchain/openrouter`, `@langchain/tavily`, `@langchain/textsplitters`
- **Vector Store**: Zilliz Cloud (`@zilliz/milvus2-sdk-node`)
- **Files & Cloud Storage**: `multer`, `pdf-parse`, `pdfkit`, `pptxgenjs`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`
- **Auth Verification**: `firebase-admin`

---

## Project Structure

```text
.
├── Backend/
│   ├── docker-compose.yml            # Redis container (port 6379)
│   ├── gateway/                      # API Gateway (:8000)
│   │   ├── controller/
│   │   ├── middleware/               # Redis session protection (7-day cookie)
│   │   └── utils/                    # Proxy forwarding with x-user-id header
│   ├── services/
│   │   ├── Auth/                     # Auth service (:8001) - Firebase & sessions
│   │   ├── chat/                     # Chat service (:8002) - MongoDB conversations & messages
│   │   └── agent/                    # Agent service (:8003) - LangGraph router & agents
│   │       ├── agents/               # chat, coding, pdf, pdfRag, ppt, search, vision, ImageAnalyzer
│   │       ├── config/               # llmModel, agentLimit, memory, vectorDb, s3, tavily, multer, db
│   │       ├── controllers/
│   │       ├── graph/                # LangGraph state, router, graph wiring
│   │       ├── routes/
│   │       └── utils/
│   └── shared/
│       └── redis/                    # Shared ioredis client
└── Frontend/
    ├── src/
    │   ├── app/                      # Router configuration
    │   ├── components/
    │   │   ├── chat/                 # MarkdownRenderer, ArtifactPanel, helpers
    │   │   ├── common/               # Toast, ConfirmDialog, LoadingState
    │   │   └── layout/               # AppShell, Sidebar, MobileSidebar, ConversationList
    │   ├── features/
    │   │   ├── auth/                 # LoginPage (Google Sign-In)
    │   │   ├── chat/                 # ChatWorkspace
    │   │   └── settings/             # SettingsPage
    │   ├── services/                 # authService, chatService, agentService
    │   └── store/                    # Redux store, useAppStore, auth/chat/ui slices
    └── utils/                        # Axios instance & Firebase initialization
```

---

## Specialist Agents & Rate Limits

Rate limits are enforced per `(userId, agent)` in `Backend/services/agent/config/agentLimit.js` using a **60-second** Redis window:

| Agent Key | UI Mode | Model / Tooling | Limit (per 60s) |
|---|---|---|---|
| `chat` | Chat / Auto | `ChatGroq` (`openai/gpt-oss-120b`) | 5 |
| `coding` | Coding / Auto | `ChatOpenRouter` (`deepseek/deepseek-chat`, Groq fallback) | 3 |
| `search` | Search / Auto | `ChatGroq` + Tavily Search | 5 |
| `pdf` | PDF (Generate) | `ChatGoogleGenerativeAI` (`gemini-3.5-flash-lite`) + `pdfkit` + S3 | 3 |
| `pdfrag` | PDF / Auto (PDF upload/RAG) | `pdf-parse` + Zilliz Cloud + `ChatGroq` | 4 |
| `ppt` | PPT / Auto | `ChatGoogleGenerativeAI` (`gemini-3.5-flash-lite`) + `pptxgenjs` + S3 | 3 |
| `vision` | Image (Generate) | `ChatGroq` + Pollinations + S3 | 3 |
| `imageanalyzer` | Image / Auto (Image upload) | `ChatGoogleGenerativeAI` (`gemini-3.5-flash-lite`) | 3 |

---

## Prerequisites

Make sure the following are available before starting:

- **Node.js** (v18+ or v20+ recommended) and **npm**
- **Docker** (for running Redis locally via `Backend/docker-compose.yml`) or a hosted Redis instance
- **MongoDB** database (Atlas or local)
- **Firebase Project** with Google Sign-In enabled + Firebase Admin credentials at `Backend/services/Auth/serviceAccountKey.json`
- **AWS S3 Bucket** (for generated PDFs, PPTX decks, and images)
- **Zilliz Cloud Cluster** (for PDF RAG vector indexing/search)
- **API Keys**: Groq, Google Gemini, Tavily Search, and optionally OpenRouter (for Coding Agent)

---

## Environment Configuration

Create or verify `.env` files in each service directory (never commit real credentials):

### 1. `Backend/gateway/.env`
```env
PORT=8000
AUTH_SERVICE_URL=http://localhost:8001
CHAT_SERVICE_URL=http://localhost:8002
AGENT_SERVICE_URL=http://localhost:8003
FRONTEND_URL=http://localhost:5173
REDIS_URL=redis://localhost:6379
```

### 2. `Backend/services/Auth/.env`
```env
PORT=8001
MONGO_URI=<your-mongodb-connection-string>
REDIS_URL=redis://localhost:6379
# Local dev can use serviceAccountKey.json; production uses FIREBASE_SERVICE_ACCOUNT_JSON
FIREBASE_SERVICE_ACCOUNT_JSON=
```
> Place your Firebase Admin service account JSON at `Backend/services/Auth/serviceAccountKey.json` for local dev, or pass its JSON (or base64-encoded JSON) via `FIREBASE_SERVICE_ACCOUNT_JSON` in production.

### 3. `Backend/services/chat/.env`
```env
PORT=8002
MONGO_URI=<your-mongodb-connection-string>
```

### 4. `Backend/services/agent/.env`
```env
PORT=8003
MONGO_URI=<your-mongodb-connection-string>
CHAT_SERVICE=http://localhost:8002
REDIS_URL=redis://localhost:6379

GROQ_API_KEY=<your-groq-api-key>
GOOGLE_API_KEY=<your-google-gemini-api-key>
OPENROUTER_API_KEY=<your-openrouter-api-key>
TAVILY_API_KEY=<your-tavily-api-key>

AWS_REGION=<your-aws-region>
AWS_ACCESS_KEY_ID=<your-aws-access-key>
AWS_SECRET_KEY=<your-aws-secret-key>
AWS_BUCKET_NAME=<your-s3-bucket-name>

ZILLIZ_URI=<your-zilliz-public-endpoint>
ZILLIZ_USER=<your-zilliz-username>
ZILLIZ_PASSWORD=<your-zilliz-password>
ZILLIZ_TOKEN=<your-zilliz-token>
```

### 5. `Frontend/.env`
```env
VITE_FIREBASE_API_KEY=<your-firebase-web-api-key>
VITE_SERVER_URL=http://localhost:8000
```

---

## Installation & Running Locally

### 1. Install Dependencies
Run `npm install` in the root backend workspace, each backend microservice, and the frontend:

```bash
npm install --prefix Backend
npm install --prefix Backend/gateway
npm install --prefix Backend/services/Auth
npm install --prefix Backend/services/chat
npm install --prefix Backend/services/agent
npm install --prefix Frontend
```

### 2. Start Redis
```bash
docker compose -f Backend/docker-compose.yml up -d
```

### 3. Start Backend Services
Open separate terminals for each service:

```bash
# Terminal 1 — API Gateway (:8000)
npm run dev --prefix Backend/gateway

# Terminal 2 — Auth Service (:8001)
npm run dev --prefix Backend/services/Auth

# Terminal 3 — Chat Service (:8002)
npm run dev --prefix Backend/services/chat

# Terminal 4 — Agent Service (:8003)
npm run dev --prefix Backend/services/agent
```

### 4. Start Frontend
```bash
# Terminal 5 — Vite Dev Server (:5173)
npm run dev --prefix Frontend
```

Open **http://localhost:5173** in your browser.

### Frontend Build & Lint
```bash
npm run build --prefix Frontend
npm run lint --prefix Frontend
```

---

## Deploying to Render

This repository includes a complete [`render.yaml`](./render.yaml) Blueprint that provisions:
- `cortex-redis` (Render Key Value)
- `cortex-auth`, `cortex-chat`, `cortex-agent`, `cortex-gateway` (Node Web Services with `/health` checks and shared auto-generated `INTERNAL_API_KEY`)
- `cortex-frontend` (Vite Static Site with SPA `/* -> /index.html` rewrite and [`Frontend/public/_redirects`](./Frontend/public/_redirects))

### Step-by-Step Render Deployment

1. **Push your repository to GitHub** (`.env` and `serviceAccountKey.json` are gitignored).
2. **Deploy Blueprint**:
   - In the Render Dashboard, click **New + → Blueprint**, connect your repository, and Render will automatically detect `render.yaml`.
   - Ensure all services are created in the **same Render region** so internal `hostport` networking and `cortex-redis` work properly.
3. **Fill Required Environment Variables (`sync: false`)** when prompted:
   - **Database**: `MONGO_URI` (allow Render outbound IPs or `0.0.0.0/0` in MongoDB Atlas Network Access).
   - **Firebase Auth**:
     - `cortex-auth` → `FIREBASE_SERVICE_ACCOUNT_JSON`: paste the full contents of your `serviceAccountKey.json` as a single-line JSON string (or base64-encoded JSON).
     - `cortex-frontend` → `VITE_FIREBASE_API_KEY`: your Firebase Web API key.
   - **Agent Keys (`cortex-agent`)**: `GROQ_API_KEY`, `GOOGLE_API_KEY`, `OPENROUTER_API_KEY`, `TAVILY_API_KEY`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_KEY`, `AWS_BUCKET_NAME`, `ZILLIZ_URI`, `ZILLIZ_USER`, `ZILLIZ_PASSWORD`, `ZILLIZ_TOKEN`.
4. **Set Gateway CORS Origin (`FRONTEND_URL`)**:
   - After `cortex-frontend` is created, copy its URL (e.g. `https://cortex-frontend-xxxx.onrender.com`).
   - Open `cortex-gateway` → **Environment** → set `FRONTEND_URL` to that exact URL (no trailing slash needed) and save/redeploy.
5. **Authorize Domain in Firebase**:
   - Go to **Firebase Console → Authentication → Settings → Authorized domains** and add your `cortex-frontend-*.onrender.com` hostname so Google Sign-In works in production.

> **Production Cookie & Security Notes:**
> - `NODE_ENV=production` / `COOKIE_SECURE=true` sets `httpOnly: true`, `secure: true`, and `sameSite: "none"` on the 7-day `session` cookie so cross-origin requests from `cortex-frontend` to `cortex-gateway` work over HTTPS.
> - `cortex-internal` auto-generates `INTERNAL_API_KEY`; Gateway and Agent attach `x-internal-key`, preventing direct external calls to `cortex-auth`, `cortex-chat`, and `cortex-agent`.
> - On paid Render plans, you can switch `cortex-auth`, `cortex-chat`, and `cortex-agent` to `type: pserv` (Private Services) and upgrade `cortex-redis` from `free` for persistent Redis storage and zero cold-start spin-downs.

---

## API Reference

All endpoints are accessed through the API Gateway (`http://localhost:8000`). Routes under `/api/me`, `/api/chat/*`, and `/api/agent/*` require a valid `session` cookie.

### Auth & Session
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/auth/login` | Verifies Firebase ID token, creates/loads user, sets 7-day HTTP-only `session` cookie |
| `GET` | `/api/auth/logout` | Deletes Redis session and clears `session` cookie |
| `GET` | `/api/me` | Returns authenticated user payload from Redis session |

### Chat & Thread Management (`/api/chat/*`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/chat/create-conversation` | Creates a new conversation for the signed-in user |
| `GET` | `/api/chat/get-conversation` | Lists user conversations sorted by `updatedAt` |
| `POST` | `/api/chat/update-conversation` | Updates conversation title (`{ id, title }`) |
| `POST` | `/api/chat/save-message` | Saves a message to MongoDB |
| `GET` | `/api/chat/get-messages/:conversationId` | Fetches messages in chronological order |
| `DELETE` | `/api/chat/delete-conversation/:conversationId` | Deletes a conversation thread and all of its messages from MongoDB |
| `DELETE` | `/api/chat/delete-message/:messageId` | Deletes an individual message from MongoDB |

### Agents (`/api/agent/*`)
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/agent/chat` | Sends prompt (+ optional `file` upload, `agent`, `slideCount`, `pptStyle`) to the LangGraph router; returns `{ answer, images, artifacts, userMessageId, assistantMessageId }` or `429` with `Retry-After` |
| `DELETE` | `/api/agent/memory/:conversationId` | Clears Redis cached chat memory for the specified conversation |

---

## Frontend Routes

| Route | Component | Description |
|---|---|---|
| `/login` | `LoginPage` | Google Sign-In screen |
| `/` | Redirect | Redirects to `/agent/chat` |
| `/agent/chat` | `ChatWorkspace` | Main multi-agent workspace, composer, & split ArtifactPanel |
| `/settings` | `SettingsPage` | User profile & workspace preferences |
