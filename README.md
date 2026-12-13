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

## Local setup

### 1. Backend (Windows PowerShell)
Open a terminal in the repository root:

```powershell
cd backend
py -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Put your Gemini key, Supabase project URL, and Supabase publishable key in `backend/.env`. Do not add quotes. Save and close Notepad. Never use a service-role key in the frontend or expose it in logs.

Start the API:

```powershell
uvicorn main:app --reload
```

Check `http://127.0.0.1:8000/health` and `http://127.0.0.1:8000/docs`.

### 2. Frontend
Open a second terminal at the repository root. Copy `frontend/.env.example` to `frontend/.env`, then set the same Supabase project URL and publishable key there:

```powershell
cd frontend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm install
npm run dev
```

If `frontend/.env` already exists, add the Supabase variables without replacing its existing values. Open the local Vite URL shown in the terminal, normally `http://localhost:5173`.

## Development checks

Run the backend tests from the `backend` directory with its virtual environment activated:

```powershell
python -m unittest discover -s tests -v
```

Run the frontend checks from the `frontend` directory:

```powershell
npm run lint
npm run build
```

## Supabase setup

Before using the project workspace, run the SQL files in `frontend/supabase/migrations/` in filename order in the Supabase SQL Editor. For an existing installation that already ran the original projects migration, run the newer `20261213000000_add_approval_workflow.sql` and `20261213000001_add_client_review_links.sql` migrations. The client-review migration enables token-protected public review RPCs; anyone with an unexpired project review link can view that brief and submit an approval or change request. Review links expire after 30 days. Analysis history already stored in the browser is imported into the cloud workspace the first time it is opened.

Backend `backend/.env`:
- `SUPABASE_URL`: project URL, also used to fetch signing keys for asymmetric JWTs
- `SUPABASE_PUBLISHABLE_KEY`: publishable key used to verify legacy HS256 tokens through Supabase Auth; `SUPABASE_ANON_KEY` is accepted as a legacy variable name

Frontend `frontend/.env`:
- `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`: public Supabase project settings needed by the Supabase client
- `VITE_API_BASE_URL`: FastAPI base URL
- Optional `VITE_DEMO_EMAIL` and `VITE_DEMO_PASSWORD`: enable the competition demo sign-in button. Create a dedicated Supabase Auth user with sample data first. These Vite values are public in the deployed site; use only a disposable demo account with non-sensitive sample data, never a personal or production account.

Enable public signups and the Email provider in Supabase Auth. To let new users sign in immediately, turn off **Confirm email** in the Email provider settings. Set the local site URL to `http://localhost:5173` and add your local and production app URLs to the Auth redirect URL allowlist. With confirmation disabled, successful signups create a session and BriefReady signs the user in automatically. Restart Vite after changing frontend environment variables.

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
