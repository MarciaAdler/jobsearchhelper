# Initial Build — 2026-06-16

## What Was Built

Full-stack job search assistant app from scratch, including:

- User authentication (signup, login, JWT, bcrypt)
- Admin account with user management panel
- AI-driven background interview (Claude asks dynamic follow-up questions)
- Profile synthesis (Claude converts the conversation into a structured skill file)
- Job match evaluator (Claude scores a job description against the profile, 0–100 with strengths/gaps)
- Recent evaluations history
- Profile view/edit page with markdown rendering and copy-to-clipboard

## Technical Choices & Rationale

### SQLite via `better-sqlite3`
Chosen for zero-setup local persistence. No Postgres or Redis server to configure. `better-sqlite3` is synchronous (unlike `sqlite3`), which integrates cleanly with Express without async DB boilerplate. The database file lives at `server/data/jobsearch.db` (gitignored).

### Vite over Create React App
CRA is deprecated. Vite is the current standard for React projects — faster dev server, native ESM, and smaller builds.

### JWT in localStorage
Simple for a local/single-user app. For a production multi-tenant app, `httpOnly` cookies would be preferred to prevent XSS token theft. Acknowledged tradeoff.

### AI-driven questionnaire (not fixed questions)
User requested a conversational approach. Claude is instructed via system prompt to ask one question at a time and follow up naturally. This produces a richer profile than a fixed form. The conversation is stored verbatim in the DB so it can be extended at any time.

### Profile as synthesized text (not structured JSON)
The "profile" is a markdown document produced by Claude summarizing the entire conversation. This format is optimal for passing back to Claude during job match evaluation — it reads like a human document rather than a schema, which gives Claude better context for nuanced assessment.

### Two-step background flow (chat → synthesize)
The chat and synthesis are separate API calls. This lets users keep chatting without triggering synthesis, and allows re-synthesis after additional context is added. The `synthesize` endpoint has a guard requiring at least 6 user messages before it runs.

### Admin seeded from .env
Admin credentials are specified in `.env` and seeded on server start if not present. No separate setup command or migration needed. The admin cannot be deactivated through the UI (enforced in the deactivate route).

### Vite proxy for `/api`
The Vite dev server proxies `/api/*` to `localhost:5001`, so the frontend only ever talks to one origin. This avoids CORS in dev and mirrors a production reverse-proxy setup.

### `concurrently` at root
Single `npm run dev` starts both frontend and backend. No separate terminals needed.

## What Was Left Out (Intentionally)

- Streaming Claude responses — adds complexity; current UX (typing indicator) is acceptable for v1
- PDF export — out of scope for initial build
- Password reset — no email service configured
- Refresh token rotation — JWT expiry is 24h; acceptable for a personal tool
