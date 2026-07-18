# Job Search Helper

An AI-powered career coaching app. Claude interviews the user about their background, synthesizes a professional profile, then evaluates job descriptions against that profile for fit. Gaps can be addressed conversationally and fed back into the profile.

## What It Does

1. **Background Chat** — Claude interviews the user (12+ dynamic exchanges) covering experience, skills, accomplishments, passions, and goals.
2. **Profile** — Claude synthesizes the conversation into a structured markdown skill file. Editable manually or by plain-language chat with Claude.
3. **Job Match** — Paste any job description; Claude scores the fit (0–100), lists strengths and gaps, and gives a recommendation. Past evaluations are saved and clickable.
4. **Address Gaps** — After an evaluation, chat with Claude about the identified gaps. Claude re-scores the match with the new context and offers to update your profile.
5. **Score Comparison** — After re-evaluation, a side-by-side breakdown shows the before/after scores, why the score changed, and which gaps were resolved vs. remaining.
6. **Admin Panel** — View user stats, deactivate/reactivate accounts.

## How to Run

```bash
# 1. Fill in .env — see Environment Variables below
# 2. Install all dependencies
npm run install:all
# 3. Start everything
npm run dev
```

- Frontend: http://localhost:3000
- API server: http://localhost:5001
- Claude CLI proxy: http://localhost:8080

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, Tailwind CSS, React Router v6, react-markdown |
| Backend | Node.js, Express |
| Database | SQLite via better-sqlite3 (`server/data/jobsearch.db`) |
| Auth | JWT (jsonwebtoken) + bcrypt |
| AI | Anthropic SDK → Claude CLI proxy → `claude` CLI (sonnet-4-6) |
| Dev runner | concurrently (3 services) |

## Folder Structure

```
jobsearchhelper/
├── .env
├── .gitignore
├── package.json             # root: runs all 3 services via concurrently
├── CLAUDE.md
├── docs/
│   ├── 2026-06-16-initial-build.md
│   ├── 2026-06-16-updates.md
│   └── 2026-07-18-updates.md
├── proxy/                   # Claude CLI proxy (port 8080)
│   ├── package.json
│   └── index.js             # POST /v1/messages → spawns claude CLI
├── client/
│   ├── vite.config.js       # proxies /api → :5001
│   └── src/
│       ├── App.jsx
│       ├── contexts/AuthContext.jsx
│       ├── utils/api.js
│       └── pages/
│           ├── Login.jsx
│           ├── Signup.jsx
│           ├── Dashboard.jsx
│           ├── BackgroundChat.jsx   # expanding textarea, Enter to send
│           ├── Profile.jsx          # view / manual edit / chat edit modes
│           ├── JobMatch.jsx         # evaluation + gap chat + comparison view + history
│           └── AdminDashboard.jsx
└── server/
    ├── index.js
    ├── db/
    │   ├── database.js       # init + admin seed
    │   └── schema.sql
    ├── middleware/
    │   ├── auth.js
    │   └── adminOnly.js
    ├── routes/
    │   ├── auth.js
    │   ├── background.js     # AI chat + synthesize
    │   ├── profile.js        # get / update / edit-chat
    │   ├── jobMatch.js       # evaluate / history / gap-chat / gap-complete
    │   └── admin.js
    └── services/
        └── claude.js         # all Claude API calls (8 functions)
```

## Environment Variables

```
# AI — choose one mode:
CLAUDE_API_KEY=           # direct Anthropic API key (leave as placeholder when using proxy)
CLAUDE_PROXY_URL=http://localhost:8080   # comment out to use direct API
CLAUDE_PROXY_PORT=8080
# CLAUDE_BIN=             # full path to claude CLI if not on PATH
# CLAUDE_PROXY_API_KEY=   # optional: lock the proxy with a secret

# Auth
JWT_SECRET=               # any long random string
ADMIN_EMAIL=              # admin account email (seeded on first run)
ADMIN_PASSWORD=           # admin account password

# Server
PORT=5001
```

## API Reference (key endpoints)

| Method | Path | Description |
|--------|------|-------------|
| POST | /api/auth/signup | Create account |
| POST | /api/auth/login | Login → JWT |
| GET | /api/background/conversation | Load chat history |
| POST | /api/background/message | Send chat message |
| POST | /api/background/synthesize | Convert chat → profile |
| GET | /api/profile | Get synthesized profile |
| PUT | /api/profile | Save profile edits |
| POST | /api/profile/edit-chat | Edit profile by plain-language chat |
| POST | /api/job-match | New job evaluation |
| GET | /api/job-match/history | Last 10 evaluations |
| GET | /api/job-match/:id | Full evaluation (incl. job description) |
| POST | /api/job-match/:id/gap-chat | Gap-addressing conversation message |
| POST | /api/job-match/:id/gap-complete | Re-evaluate + optional profile update |
| GET | /api/admin/stats | User/activity stats |
| GET | /api/admin/users | All non-admin users |
| PUT | /api/admin/users/:id/deactivate | Deactivate user |
| PUT | /api/admin/users/:id/activate | Reactivate user |

## What's Coming Next

- Streaming Claude responses (currently awaits full response per turn)
- Talking points / cover letter generator after a strong match
- Password reset flow
- Profile version history / snapshots
- Compare multiple job evaluations against each other
