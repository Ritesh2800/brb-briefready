# brb-briefready
# BriefReady

A web application that helps freelancers turn unclear or incomplete client project requests into structured project briefs, deliverables checklists, and ready-to-send client clarification messages.

> **Status:** Initial draft / Hackathon starter repository (ready to fork)

---

## Core Features (Planned)

### 1. Login / Signup Page
- Freelancers can create an account or log in.
- During signup, a short onboarding flow asks basic questions about the freelancer's work, services, and typical clients.

### 2. Chat Interface
- Workspace where freelancers can enter or paste client requirements.
- Supports file attachments for documents, images, and project briefs.
- Includes a one-click copy-to-clipboard option for generated messages.

### 3. Chat History (Left Sidebar)
- Displays all previous conversations in a left-side panel.
- Allows freelancers to reopen and continue previous chats.
- Maintains separate history and context for each conversation.

### 4. Guided Question Flow
- Asks relevant pop-up questions when starting a chat to collect essential project details.
- Generates a ready-to-send message for the client once the questions are answered.
- Freelancers can copy and send the generated message directly to the client.

### 5. Client Requirement Form
- Generates a shareable client form link for each chat.
- Allows freelancers to send the link to clients to collect missing project details.
- Tailored specifically to the requirements of that particular project.

### 6. Follow-up & Iteration
- Processes new details whenever the client submits the form or the freelancer enters a follow-up response.
- Updates the existing project context and generates a revised message or response.
- Supports up to **2 follow-up iterations** per project.

---

## Tech Stack
- **Frontend:** Next.js 16 (App Router) + React 19 + TypeScript, Tailwind CSS v4, Motion, Liquid Glass UI components (`src/components/liquid-glass`), Hugeicons
- **Backend / Database:** Next.js Route Handlers, Supabase (Postgres, Auth with Google + GitHub OAuth, Row-Level Security), Zod validation
- **AI / APIs:** OpenRouter with NVIDIA Nemotron 3.5 Super VL (JSON-schema structured output, vision for image attachments)
- **Hosting:** Vercel; files in Supabase Storage

## Setup

```bash
npm install
cp .env.example .env.local   # Supabase URL + publishable key, and OPENROUTER_API_KEY
npx supabase db push --remote   # apply supabase/migrations to the hosted project (once)
npm run dev                  # http://localhost:3000 (Supabase redirect allow-list: ports 3000 and 3002)
```

## How it works

1. **Sign in** with Google or GitHub (Supabase Auth, PKCE, session cookie). New users answer the onboarding
   questions, saved to `profiles.onboarding`.
2. **Paste the client request** (optionally attach PDF / DOCX / TXT / MD / images, up to 10 MB each, uploaded to a
   private Supabase Storage bucket; the server reads their text).
3. **Analysis** (`src/lib/server/analysis/`):
   - `prepass.ts`: rules flag vague wording (modern, ASAP, simple...) and concrete values (dates, money, counts).
   - `checklist.ts`: decisions the freelancer needs settled, based on their services (deliverables, deadline,
     budget, content owner, revisions / sign-off, platform, ...).
   - `openrouter.ts` + `pipeline.ts`: Nemotron (via OpenRouter, JSON-schema output) returns Confirmed / Unclear
     items and resolves every checklist item, each with a verbatim quote. Images are passed to the vision model
     as context only.
   - `quotes.ts`: **every quote is verified against the client's text**. A quote that is not found word-for-word
     is discarded, so nothing unverified is ever shown as Confirmed. Checklist items without a verified quote
     become **Missing / To be confirmed**.
   - If OpenRouter is not configured or fails, the same pipeline runs on rules only (the UI says so).
4. **Review & edit**: highlighted quotes, editable questions and message, verified brief, scope trackers. Edits are
   saved to the database automatically.
5. **Client form**: each brief has a public link `/f/<token>` showing only the open questions. Answers are stored
   through two `SECURITY DEFINER` functions (`get_client_form`, `submit_client_form`), so the public never reads
   the tables directly. The freelancer reviews answers and applies them as a follow-up round.
6. **Follow-ups**: pasted replies or form answers re-run the analysis (max 2 rounds per brief).

## API

| Route | Purpose |
| --- | --- |
| `GET /auth/login?provider=google\|github&next=/path` | Start Google / GitHub sign-in (PKCE) |
| `GET /auth/callback` | OAuth return; new users go to `/onboarding`, errors to `/?auth_error=...` |
| `POST /auth/signout` | Sign out |
| `GET /api/me` / `PATCH /api/profile` | Current user + profile / update profile and onboarding |
| `GET, POST /api/briefs` | List briefs / create a draft (or `{ duplicateOf }`) |
| `GET, PATCH, DELETE /api/briefs/:id` | Read / save edits (title, questions, drafts, to-dos, form open) / delete |
| `POST /api/briefs/:id/analyze` | Analyse or re-analyse the client request |
| `POST /api/briefs/:id/followups` | Apply a reply (`{ replyText }`) or form answers (`{ submissionId }`) as round 1/2 |
| `POST /api/briefs/:id/attachments`, `DELETE .../:attachmentId` | Register an uploaded file (text is extracted) / remove it |
| `DELETE /api/briefs/:id/submissions/:submissionId` | Dismiss a client form submission |
| `GET, POST /api/forms/:token` | Public: load the client form / submit answers |

## Database

`supabase/migrations/`: `profiles` (one per user), `briefs`, `brief_followups`, `brief_attachments`,
`form_submissions`, the private `brief-attachments` storage bucket and the two public form functions.
Every table has RLS: a user can only read and change their own rows. The app never needs the service-role key.

## Deploy on Vercel

1. Import the GitHub repo in Vercel (framework: Next.js, no build settings to change).
2. Add the environment variables from `.env.example` (`NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `OPENROUTER_API_KEY`, optionally `NEXT_PUBLIC_SITE_URL`).
3. In Supabase: **Authentication -> URL Configuration**: set **Site URL** to the Vercel URL and add
   `https://<your-app>.vercel.app/**` (and any custom domain) to **Redirect URLs**. Google / GitHub OAuth apps keep
   the Supabase callback URL, so they need no change.
4. Analysis routes set `maxDuration = 300` s for slow free model endpoints (needs Vercel Fluid Compute, the default
   for new projects).

## Team & Disclosures
- **Team Members:** `[Add names & roles]`
- **External Tools / AI Disclosures:** Project scaffolded with `create-next-app`. Supabase CLI used for project setup and migrations. AI coding assistance used for backend scaffolding, the analysis pipeline and the Next.js integration.
