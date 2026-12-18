# Workflow Management System

Next.js 16 (App Router) + TypeScript + Tailwind CSS + Zod + PostgreSQL (`pg`) + Groq structured draft extraction.

## Architecture & Separation of Concerns

- `src/lib/workflow.ts`: Centralized `WorkflowError`, role checks, and status transition rules (`Draft` -> `Submitted` -> `Approved` / `Rejected`, plus `Creator` cancellation before `Approved`).
- `src/lib/requests-service.ts`: Transactional PostgreSQL queries (`SELECT ... FOR UPDATE` on transitions) and row mapping.
- `src/lib/groq-extractor.ts`: Server-side Groq JSON extraction validated with Zod.
- `src/app/api/**`: Thin App Router route handlers enforcing Zod validation and structured error payloads.
- `src/components/WorkflowDashboard.tsx`: Role switcher, status filter KPIs, Groq draft extractor, manual draft composer, and action controls.

## Local Setup

1. Install dependencies:
   ```bash
   npm install