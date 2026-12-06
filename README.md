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
- **AI / APIs:** OpenRouter (structured extraction), planned
- **Hosting:** Vercel (planned)

## Setup

```bash
npm install
cp .env.example .env.local   # fill NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
npm run dev                  # http://localhost:3000 (Supabase redirect allow-list: ports 3000 and 3002)
```

## How the frontend uses auth

- The UI (`src/App.tsx`) is a client-only app mounted by `src/app/page.tsx` and `src/app/onboarding/page.tsx`.
- On load it calls `GET /api/me` (`src/lib/authApi.ts`):
  - **401** → sign-in screen with **Google** / **GitHub** buttons linking to `/auth/login?provider=...`.
  - **Signed in, `onboarding_completed = false`** → onboarding questions (name, studio, discipline, services,
    typical clients, tone), saved with `PATCH /api/profile` into `profiles.full_name` + `profiles.onboarding`.
  - **Signed in and onboarded** → workspace. The Profile page also saves through `PATCH /api/profile`.
- Sign out (menu → Sign out) calls `POST /auth/signout`.
- OAuth errors come back as `/?auth_error=...` and are shown as a toast.
- Projects / brief history are still stored in the browser (`localStorage`, one key per user) until a projects API exists.

## Auth routes

| Route | Purpose |
| --- | --- |
| `GET /auth/login?provider=google\|github&next=/path` | Start Google / GitHub sign-in (PKCE) |
| `GET /auth/callback` | OAuth return; new users go to `/onboarding`, errors to `/?auth_error=...` |
| `POST /auth/signout` | Sign out |
| `GET /api/me` | Current user + profile (401 if signed out) |
| `PATCH /api/profile` | Update `full_name`, `avatar_url`, `onboarding`, `onboarding_completed` |

Database schema lives in `supabase/migrations/` (apply with `npx supabase db push --remote`).
`public.profiles` gets one row per signed-up user via a trigger; RLS limits each user to their own row.



## Team & Disclosures
- **Team Members:** `[Add names & roles]`
- **External Tools / AI Disclosures:** Project scaffolded with `create-next-app`. Supabase CLI used for project setup and migrations. AI coding assistance used for backend auth scaffolding.
