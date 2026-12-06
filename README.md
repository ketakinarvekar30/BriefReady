# BriefReady — AI-powered project brief analyzer

BriefReady turns an unstructured client request into an evidence-led project brief using Google Gemini through a FastAPI backend.

## Features
- Turn a client request into a structured, evidence-led project analysis.
- Review confirmed details and unclear statements with their source quotes.
- Surface missing information as decisions to confirm, with deliverables and requested features grouped separately.
- See a visual breakdown of confirmed, unclear, and missing items, and expand the original request for reference.
- Review follow-up questions by priority, edit the generated project brief, and track checklist progress.
- Copy the brief or questions with an on-screen confirmation.
- Validate AI output in the backend and keep Gemini credentials out of the frontend.

## Frontend pages
- `/` is the public landing page with a static product preview and product tour.
- The landing page includes an About section; `/login` and `/signup` use Supabase email authentication.
- `/dashboard` is the separate analysis workspace.
- `/dashboard/new`, `/dashboard/templates`, `/dashboard/insights`, `/dashboard/history`, and `/dashboard/settings` provide the workspace navigation.
- Recent analyses are stored locally per signed-in account; requests are analysed by the authenticated FastAPI/Gemini backend.
- Templates populate editable request starters; Insights summarize saved local analyses; Settings supports backend health checks and local history export/clear.

## Stack
React, TypeScript, Vite, Supabase Auth, CSS, Python, FastAPI, PyJWT, Google GenAI SDK, Gemini.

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

Backend `backend/.env`:
- `SUPABASE_URL`: project URL, also used to fetch signing keys for asymmetric JWTs
- `SUPABASE_PUBLISHABLE_KEY`: publishable key used to verify legacy HS256 tokens through Supabase Auth; `SUPABASE_ANON_KEY` is accepted as a legacy variable name

Frontend `frontend/.env`:
- `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`: public Supabase project settings needed by the Supabase client
- `VITE_API_BASE_URL`: FastAPI base URL

Enable public signups and the Email provider in Supabase Auth. To let new users sign in immediately, turn off **Confirm email** in the Email provider settings. Set the local site URL to `http://localhost:5173` and add your local and production app URLs to the Auth redirect URL allowlist. With confirmation disabled, successful signups create a session and BriefReady signs the user in automatically. Restart Vite after changing frontend environment variables.

## Important
- Gemini and Supabase verification configuration belongs in backend environment variables; never commit `.env`. Only Supabase publishable keys belong in `VITE_` variables. Do not use a Supabase service-role key in the frontend.
- The model output is AI-generated and must be reviewed with the client.
- Confirmed and unclear evidence is retained only when the returned quote appears verbatim in the source request. This is a basic evidence check, not a guarantee that every AI classification is correct.
- `/dashboard/*` and `/api/analyse` require a valid Supabase access token; the backend verifies asymmetric JWTs against Supabase JWKS and delegates legacy HS256 token verification to Supabase Auth.
- Analysis history remains in browser local storage, separated by Supabase user ID; it is not synchronized or backed up to Supabase.
- Configure the production web host to serve `frontend/dist/index.html` for unknown paths so direct visits and refreshes on `/dashboard/*` resolve to the React app.
