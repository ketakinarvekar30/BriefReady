# BriefReady — AI-powered project brief analyzer

BriefReady turns an unstructured client request into an evidence-led project brief using Google Gemini through a FastAPI backend.

## Features
- Turn a client request into a structured, evidence-led project analysis.
- Review confirmed details and unclear statements with their source quotes.
- See confidence scores and explanations for classified requirements, and flag conflicting instructions for client review.
- Surface missing information as decisions to confirm, with deliverables and requested features grouped separately.
- Review a visual breakdown of confirmed, unclear, and missing details, and expand the original request for reference.
- Record client answers, track clarification progress, and preserve unresolved questions in the editable brief.
- Compare new requests with the original scope, record scope changes, and use suggested milestones as planning estimates—not committed deadlines.
- Save multiple projects to a private, cloud-synced workspace and reopen them across devices.
- Share a time-limited client review link for approvals or requested changes.
- Export the reviewed brief as PDF or DOCX.
- Copy the brief or questions with an on-screen confirmation.
- Validate AI output in the backend and keep Gemini credentials out of the frontend.

## Frontend pages
- `/` is the public landing page with a static product preview and product tour.
- The landing page includes an About section; `/login` and `/signup` use Supabase email authentication.
- `/dashboard` is the analysis workspace. It presents findings, confidence explanations, contradictions, suggested milestones, client questions and answers, scope changes, approval, and an editable brief.
- `/dashboard/new`, `/dashboard/templates`, `/dashboard/insights`, `/dashboard/history`, and `/dashboard/settings` provide the workspace navigation.
- The workspace uses a responsive sidebar on larger screens and collapsible navigation on smaller screens.
- Project analyses are stored in Supabase Postgres per signed-in account and sync across devices; requests are analysed by the authenticated FastAPI/Gemini backend.
- Client answers, edited briefs, and scope changes are saved with each project.
- Insights supports 30-day, 90-day, and all-time views, with requirement counts by project, available confidence-score summaries, frequently missing or unclear details, and filters for conflicts, scope changes, and unanswered questions. Older analyses without stored confidence scores are excluded from confidence averages.
- Client review links allow a reviewer to read the shared brief and submit approval or change requests without a BriefReady account. Treat the link as private access and share it only with the intended reviewer.
- Supported analysis languages: English, Hindi, Spanish, French, German, Portuguese, Japanese, and Arabic. Timeline estimates are AI suggestions, not committed deadlines.
- Templates populate editable request starters; Insights summarize saved projects; Settings supports backend health checks and cloud history export/clear.

## Stack
React, TypeScript, Vite, Supabase Auth and Postgres, CSS, Python, FastAPI, PyJWT, Google GenAI SDK, Gemini, python-docx, ReportLab.

## Run locally from a fresh clone

### Prerequisites

- Git
- Python 3.10 or later and `pip`
- Node.js 20.19+ or 22.12+ and npm
- A Supabase project (free tier is sufficient for development)
- A Google Gemini API key

### 1. Clone the repository

Open PowerShell and run:

```powershell
git clone https://github.com/ketakinarvekar30/BriefReady.git
cd BriefReady
```

### 2. Create and configure Supabase

1. Create a project at [supabase.com/dashboard](https://supabase.com/dashboard). Wait for the database to finish provisioning.
2. In **Project Settings → API Keys**, copy the **Project URL** and a **Publishable key** (the `sb_publishable_...` key). The older `anon` key is also supported. Never use the `service_role` or secret key in frontend settings.
3. Open **SQL Editor** in the Supabase dashboard. For a new project, open and run each SQL file under `frontend/supabase/migrations/`, one at a time in filename order:
   - `20261212000000_create_projects.sql`
   - `20261213000000_add_approval_workflow.sql`
   - `20261213000001_add_client_review_links.sql`
   Run the first migration only once: it creates the table and policies and is not intended to be reapplied to a database where those policies already exist.
4. In **Authentication → Providers → Email**, make sure Email sign-in is enabled. For immediate sign-in after signup during local development, turn off **Confirm email**. If you leave confirmation enabled, users must confirm through the email link before signing in.
5. In **Authentication → URL Configuration**, set **Site URL** to `http://localhost:5173` and add `http://localhost:5173/**` and `http://127.0.0.1:5173/**` to the redirect URL allowlist.

No Supabase CLI is required; migrations can be run in the dashboard SQL Editor. If the projects migration has already been applied to this Supabase project, do not run it again; run only any later migrations that have not yet been applied.

### 3. Configure and start the backend

Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/app/apikey). Then, in a new PowerShell terminal from the repository root:

```powershell
cd backend
py -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
notepad .env
```

Fill in `backend/.env`:

| Variable | Value |
| --- | --- |
| `GEMINI_API_KEY` | Your Google AI Studio API key; required to analyse requests |
| `GEMINI_MODEL` | Leave the example default unless you want to use another supported Gemini model |
| `APP_ENV` | Keep `development` for local work |
| `FRONTEND_ORIGINS` | Keep the example localhost origins when using Vite's default port |
| `SUPABASE_URL` | The Project URL copied from Supabase |
| `SUPABASE_PUBLISHABLE_KEY` | The Supabase Publishable key copied above |

Do not add quotes around values. Save and close Notepad. Keep this file private. The backend uses `SUPABASE_URL` to verify Supabase sessions and the publishable key for legacy Supabase token verification. Never put a Supabase service-role/secret key in either `.env` file.

Start the API in that terminal:

```powershell
uvicorn main:app --reload
```

Leave it running. Visit `http://127.0.0.1:8000/health`; the response should say `"status":"healthy"` and, after adding the Gemini key, `"ai_configured":true`. Interactive API documentation is at `http://127.0.0.1:8000/docs`.

### 4. Configure and start the frontend

Open a second PowerShell terminal in the repository root:

```powershell
cd frontend
Copy-Item .env.example .env
notepad .env
```

Set the following values in `frontend/.env` (the Supabase values must belong to the same project used by the backend):

| Variable | Value |
| --- | --- |
| `VITE_API_BASE_URL` | Keep `http://127.0.0.1:8000` for local development |
| `VITE_SUPABASE_URL` | The Supabase Project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | The Supabase Publishable key; the older anon key is also supported |
| `VITE_DEMO_EMAIL` and `VITE_DEMO_PASSWORD` | Optional; leave empty to hide the demo sign-in button |

Save and close Notepad, then install the exact locked frontend dependencies and start Vite:

```powershell
npm ci
npm run dev
```

Leave this terminal running and open the local URL printed by Vite (by default, `http://localhost:5173`). Create an account with **Sign up**, then sign in. The backend and frontend must both be running, and both `.env` files must point to the same Supabase project. Restart the backend or Vite after changing its environment file.

### Environment variable reference

Backend `backend/.env`:
- `GEMINI_API_KEY`: secret Google AI Studio key used by the backend only.
- `GEMINI_MODEL`: optional Gemini model name; defaults to `gemini-3.5-flash-lite`.
- `APP_ENV`: environment label; defaults to `development`.
- `FRONTEND_ORIGINS`: comma-separated allowed frontend origins; defaults to localhost ports `5173`.
- `SUPABASE_URL`: Supabase project URL used to verify access tokens.
- `SUPABASE_PUBLISHABLE_KEY`: Supabase publishable key used for legacy HS256 verification; `SUPABASE_ANON_KEY` is accepted as a legacy variable name.

Frontend `frontend/.env`:
- `VITE_API_BASE_URL`: FastAPI base URL.
- `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`: public Supabase project settings used by the browser client. A publishable/anon key is intended for browser use; never use a service-role/secret key here.
- Optional `VITE_DEMO_EMAIL` and `VITE_DEMO_PASSWORD`: enable the competition demo sign-in button. Create a dedicated Supabase Auth account with non-sensitive sample data first. These Vite values are included in the public frontend build; never use a personal or production account.

## Development checks

Run backend tests from the `backend` directory with its virtual environment activated:

```powershell
python -m unittest discover -s tests -v
```

Run frontend checks from the `frontend` directory:

```powershell
npm run lint
npm run build
```

## Troubleshooting

- **The frontend says Supabase is not configured:** check `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `frontend/.env`, then restart Vite.
- **The API reports Supabase authentication is not configured:** set `SUPABASE_URL` in `backend/.env` (and the publishable key for legacy tokens), then restart Uvicorn.
- **Analysis fails because Gemini is not configured:** set `GEMINI_API_KEY` in `backend/.env`, then restart Uvicorn. Check `/health` for `ai_configured`.
- **Browser reports a CORS error:** ensure `FRONTEND_ORIGINS` includes the exact origin shown in the browser address bar, without a trailing slash, then restart the backend.
- **A migration fails because a policy or column already exists:** do not rerun the original projects migration. Check which migrations have already been applied and run only the missing later migrations.
- **Signup asks for email confirmation:** confirm the address using the email link, or disable **Confirm email** in the Supabase Email provider settings for local development.

## Supabase data and client reviews

Projects are stored in Supabase Postgres with row-level security. Each signed-in user can access only their own projects. Existing browser-local analysis history is imported when the cloud project table is empty for that account.

The client review migration adds restricted RPCs for token-protected public review links. Anyone with an unexpired project review link can view that shared brief and submit an approval or change request; links expire after 30 days. Treat the URL as private access and share it only with the intended reviewer.

## Production deployment (Render + Vercel)

Deploy the FastAPI backend to Render and the Vite frontend to Vercel. Both services use this GitHub repository, but each platform must use its own project root.

### Render: backend API

Create a **Web Service** connected to this repository with these settings:

| Setting | Value |
| --- | --- |
| Root Directory | `backend` |
| Runtime | Python 3 |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn main:app --host 0.0.0.0 --port $PORT` |
| Health Check Path | `/health` |

Add these environment variables in Render:

| Variable | Value |
| --- | --- |
| `GEMINI_API_KEY` | Your Gemini API key |
| `GEMINI_MODEL` | Optional; defaults to `gemini-3.5-flash-lite` |
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Your Supabase publishable key |
| `FRONTEND_ORIGINS` | Your Vercel production origin, such as `https://your-app.vercel.app` |

`FRONTEND_ORIGINS` must contain the full frontend origin(s), without trailing slashes. Separate multiple origins with commas. Add any custom production domain explicitly; do not use `*`.

If the API reports that Supabase authentication is not configured, add `SUPABASE_URL` to the Render backend service's **Environment** settings and redeploy. `VITE_SUPABASE_URL` is only for the frontend and does not configure backend authentication. Also set `SUPABASE_PUBLISHABLE_KEY` when supporting legacy HS256 Supabase tokens.

### Vercel: frontend

Create a Vercel project connected to the same repository:

| Setting | Value |
| --- | --- |
| Root Directory | `frontend` |
| Framework Preset | Vite |
| Build Command | `npm run build` |
| Output Directory | `dist` |

Add these environment variables in Vercel:

| Variable | Value |
| --- | --- |
| `VITE_API_BASE_URL` | Your Render service URL, such as `https://your-api.onrender.com` |
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Your Supabase publishable key |

The `frontend/vercel.json` rewrite serves the React app for client-side routes such as `/dashboard/history`, including direct visits and page refreshes.

### Connect and verify the deployments

1. Create both projects and note their production URLs.
2. Set `VITE_API_BASE_URL` to the Render URL and the frontend Supabase variables in Vercel. Set `FRONTEND_ORIGINS` in Render to the Vercel production origin (and any custom domain), then deploy both services.
3. In Supabase Auth URL configuration, set the Site URL to the Vercel production URL and add `https://your-app.vercel.app/**` to the redirect URL allowlist (replace the example domain with yours). Keep `http://localhost:5173/**` for local development.
4. Verify the Render health endpoint at `https://your-api.onrender.com/health`, then sign in and run an analysis on the Vercel site. Redeploy Vercel after changing any `VITE_` variables because they are applied at build time.

## Important
- Gemini and Supabase verification configuration belongs in backend environment variables; never commit `.env`. Only Supabase publishable keys belong in `VITE_` variables. Do not use a Supabase service-role key in the frontend.
- The model output is AI-generated and must be reviewed with the client.
- Confirmed and unclear evidence is retained only when the returned quote appears verbatim in the source request. This is a basic evidence check, not a guarantee that every AI classification is correct.
- `/dashboard/*` and `/api/analyse` require a valid Supabase access token; the backend verifies asymmetric JWTs against Supabase JWKS and delegates legacy HS256 token verification to Supabase Auth.
- Projects and analysis history are stored in Supabase Postgres and protected by row-level security; legacy local analysis history is migrated when the cloud project table is empty for that account.
- PDF and DOCX exports are generated by authenticated FastAPI endpoints. Install `backend/requirements.txt` to include the document-generation libraries.
- `frontend/vercel.json` configures the SPA rewrite needed for direct visits and refreshes on `/dashboard/*` when deploying to Vercel.
