# Workflow Command

## Request Lifecycle & RBAC Governance Console

A full-stack **Next.js 16 (App Router) + TypeScript** workflow request management system backed by **PostgreSQL** and **Groq structured LLM extraction**, featuring server-enforced role-based access control (RBAC), atomic state transitions, persistent KPI counts, and a local-first setup with zero Docker overhead.

---

## What Is This Project?

**Workflow Command** governs internal operational requests across a strict 5-state lifecycle (`Draft`, `Submitted`, `Approved`, `Rejected`, `Cancelled`) with role-aware UI controls and backend enforcement.

Users can:

- Switch between **Creator** (`user-creator-1`) and **Reviewer** (`user-reviewer-1`) personas for rapid local testing
- Extract structured `title` and `description` drafts from free-form notes using `POST /api/requests/extract` (Groq + Zod validation)
- Create drafts, submit for review, approve, reject, or cancel requests according to transition rules
- Filter the request queue by status while keeping top KPI cards (`Total`, `Draft`, `Submitted`, `Approved`, `Rejected`, `Cancelled`) anchored to the full database state
- Inspect clear HTTP error states (`400`, `403`, `409`, `422`, `502`/`503`) when a role or state machine rejects an action

---

## Real-World Role of This Project

Engineering, security, and operations teams routinely rely on governed approval queues—such as change-management portals, release sign-off tools, and internal procurement trackers—where UI hiding is never enough. This project demonstrates:

- Server-side RBAC and state-machine enforcement
- Decoupled API routes, domain logic, SQL persistence, and LLM extraction
- Schema-validated AI draft extraction with predictable failure handling
- Persistent dashboard telemetry that stays decoupled from list filters

---

## Tech Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Frontend | Next.js 16 (App Router) + React + TypeScript | Dashboard UI, role switcher, KPI strip, filterable queue |
| API Layer | Next.js Route Handlers | Request parsing, header extraction, status-code mapping |
| Business Logic | `src/lib/workflow.ts`, `src/lib/schemas.ts`, `src/lib/api-helpers.ts` | Transition rules, RBAC guards, Zod schemas, error envelopes |
| AI Extraction | Groq Chat Completions (`openai/gpt-oss-20b` default) | Structured JSON draft extraction validated with Zod |
| Database | PostgreSQL (`pg` / SQL queries in `src/lib/requests-service.ts`) | Persistent `requests` records and timestamps |
| Runtime | Node.js + PowerShell / npm | Local execution without Docker or Redis |

---

## Status State Machine

```text
  [Draft] ──(Creator)──▶ [Submitted] ──(Reviewer)──▶ [Approved]  (terminal)
     │                        │
     │ (Creator)              │ (Reviewer)
     ▼                        ▼
 [Cancelled]             [Rejected]  (terminal)
     ▲                        │
     └────(Creator)───────────┘ (per configured transition rules)
```
## System Architecture

The application follows a layered architecture using Next.js App Router, separating the presentation layer, API handlers, domain validation, LLM extraction, and data persistence.

### Architecture Diagram

```mermaid
flowchart TB
    subgraph Browser
        UI["Workflow Command UI"]
    end

    subgraph NextJS["Next.js App Router (Port 3000)"]
        Routes["API Route Handlers<br/>/api/requests/*<br/>/api/health"]
        Domain["Domain & Validation<br/>workflow.ts<br/>schemas.ts<br/>api-helpers.ts"]
        Extractor["Groq Extractor<br/>groq-extractor.ts"]
        Repo["Persistence Layer<br/>requests-service.ts"]
    end

    subgraph Storage
        PG[("PostgreSQL")]
    end

    subgraph External
        Groq["Groq API<br/>/openai/v1/chat/completions"]
    end

    UI -->|"x-user-id, x-user-role"| Routes
    Routes --> Domain
    Routes --> Extractor
    Routes --> Repo
    Repo --> PG
    Extractor --> Groq
```
## Request & Extraction Flow

The sequence diagram illustrates how users create workflow requests using AI-powered extraction, validate the extracted information, save drafts, and execute workflow lifecycle transitions.

### Sequence Diagram

```mermaid
sequenceDiagram
    autonumber

    participant U as User (Creator / Reviewer)
    participant UI as WorkflowDashboard.tsx
    participant API as /api/requests/extract
    participant LLM as Groq API
    participant DB as PostgreSQL

    U->>UI: Paste notes and click Extract Draft with Groq
    UI->>API: POST with x-user-id and x-user-role
    API->>API: Verify Creator role and Zod prompt schema
    API->>LLM: Chat completions (JSON object)
    LLM-->>API: Structured JSON {title, description}
    API-->>UI: 200 OK {draft}

    U->>UI: Review draft and click Save Draft
    UI->>API: POST /api/requests
    API->>API: Validate request using Zod
    API->>DB: Persist workflow request
    DB-->>API: Saved request
    API-->>UI: Created request response

    U->>UI: Initiate lifecycle status transition
    UI->>API: PATCH transition route
    API->>API: Validate status transition
    API->>DB: Update request status
    DB-->>API: Updated request
    API-->>UI: Updated request response

    UI->>API: GET /api/requests (filtered)
    API-->>UI: Filtered requests

    UI->>API: GET /api/requests (unfiltered)
    API-->>UI: All requests for KPI counts

    UI->>UI: Refresh dashboard and statistics
```
## Project Structure

```text
Workflow-Management-System/
│
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── health/
│   │   │   │   └── route.ts
│   │   │   │
│   │   │   └── requests/
│   │   │       ├── route.ts
│   │   │       ├── extract/
│   │   │       │   └── route.ts
│   │   │       └── [id]/
│   │   │           └── transition/
│   │   │               └── route.ts
│   │   │
│   │   ├── layout.tsx
│   │   └── page.tsx
│   │
│   ├── components/
│   │   └── WorkflowDashboard.tsx
│   │
│   └── lib/
│       ├── api-helpers.ts
│       ├── groq-extractor.ts
│       ├── requests-service.ts
│       ├── schemas.ts
│       ├── types.ts
│       └── workflow.ts
│
├── .env.example
├── .env.local
├── next.config.*
├── package.json
└── README.md
```

## Local Setup (No Extra Infrastructure)

### Prerequisites

- Node.js 20+ and npm
- Local PostgreSQL instance running and reachable via `DATABASE_URL`
- A Groq API key

### 1. Configure Environment

Create a `.env.local` file in the project root. Do not commit this file to GitHub.

```env
DATABASE_URL=postgresql://<user>:<password>@localhost:5432/workflow_management
GROQ_API_KEY=gsk_your_key_here
GROQ_MODEL=openai/gpt-oss-20b
```

Replace the placeholder values with your actual PostgreSQL credentials and Groq API key.

### 2. Install Dependencies

```bash
npm ci
```

### 3. Type-Check the Application

```bash
npx tsc --noEmit
```

### 4. Build the Application

```bash
npm run build
```

### 5. Start the Production Server

```bash
npx next start -p 3000
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## API Endpoints & HTTP Status Codes

The application exposes the following REST API endpoints:

| Method & Endpoint | Purpose | Typical Status Codes |
|---|---|---|
| `GET /api/health` | Verifies API and PostgreSQL connectivity. | `200`, `503` |
| `GET /api/requests` | Lists workflow requests; supports `?status=` filtering. | `200`, `400` |
| `POST /api/requests` | Creates a new Draft request. | `201`, `400`, `403` |
| `POST /api/requests/extract` | Extracts structured `{ title, description }` using Groq. | `200`, `400`, `403`, `422`, `502`, `503` |
| `POST /api/requests/:id/transition` | Executes an RBAC- and state-validated transition. | `200`, `400`, `403`, `404`, `409` |

## Key Engineering & Design Decisions

### 1. Separation of Concerns

The application follows a modular architecture in which API route handlers delegate responsibilities to dedicated modules:

- `schemas.ts` – Request payload validation using Zod.
- `workflow.ts` – Centralized business rules, role-based access control (RBAC), and status transition validation.
- `requests-service.ts` – PostgreSQL queries and persistence operations.
- `groq-extractor.ts` – Groq API integration and structured LLM extraction.
- `api-helpers.ts` – Shared API utilities and standardized responses.

### 2. Persistent KPI Counts

`WorkflowDashboard.tsx` maintains a separate, unfiltered `allRequests` dataset for dashboard KPI calculations, while the visible request queue uses the currently selected status filter.

This ensures that KPI totals remain accurate regardless of the active filter.

## Assumptions & Design Decisions

### Architectural & Modularity Decisions
- **Thin API routes, isolated domain logic:** Route handlers under `src/app/api/**` only parse inputs, resolve actor headers, invoke services, and map errors via `src/lib/api-helpers.ts`. State-transition and RBAC rules live in `src/lib/workflow.ts`, Zod validation in `src/lib/schemas.ts`, SQL queries in `src/lib/requests-service.ts`, and LLM extraction in `src/lib/groq-extractor.ts`.
- **Decoupled KPI state (`allRequests`):** `WorkflowDashboard.tsx` keeps an unfiltered `allRequests` dataset for the KPI strip (`Total`, `Draft`, `Submitted`, `Approved`, `Rejected`, `Cancelled`) and derives only the rendered queue from `statusFilter`, preventing tab clicks from zeroing out counts.
- **Server-enforced HTTP semantics:** Errors return consistent envelopes with domain-accurate status codes (`400` malformed/invalid input, `403` role or permission violation, `404` missing record, `409` invalid state transition, `422` schema failure on extracted drafts, `502`/`503` upstream Groq/config errors).
- **Local-first execution without Docker:** The app runs directly against a local PostgreSQL instance with `next start`?skipping Docker, Redis, and message queues keeps setup fast and avoids container overhead during evaluation.

### Assumptions
- **Simulated persona headers:** The Creator/Reviewer switcher sends `x-user-id` and `x-user-role` for local evaluation and demoing. Backend guards still enforce permissions; in production, identity would come from verified session tokens or JWTs.
- **Configurable Groq model availability:** Model IDs are account- and deprecation-scoped on Groq, so `GROQ_MODEL` is read from `.env.local` with `openai/gpt-oss-20b` as the fallback.
- **Single-node PostgreSQL database:** Schema and queries assume one local PostgreSQL instance (`workflow_management`) with no multi-region replication or background workers.
