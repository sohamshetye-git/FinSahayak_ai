# Personal workspace

The main app provides account creation, sign-in, private cases, document uploads and downloads, a case assistant, a loan calculator, activity history, and CSV case summaries.

## Run locally

Use Python 3.11+ and Node.js 22.12+. In one PowerShell terminal at the repository root:

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r backend/requirements.txt
$env:PYTHONPATH = "backend"
.\.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

In a second terminal:

```powershell
cd frontend
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Open the Vite URL, create an account, and start a case. Use one origin for the frontend and API. Vite proxies `/api` to the backend during development. For hosting, configure HTTPS and a reverse proxy for `/api`, and set `COOKIE_SECURE=true`.

## Saved information

The workspace stores account records, hashed passwords, expiring sessions, case definitions, evidence metadata, and activity in `private-data/workspace.sqlite3`. Uploaded originals are stored under private, randomly identified account and case folders. Set `FINSAHAYAK_DATA_DIR` to choose another persistent disk location. Back up the database and files together. They are excluded from Git.

Each request checks the signed-in account’s ownership. Document downloads require the same session. Replacing evidence keeps prior files and an activity entry. The dashboard exports the current account’s case summary to CSV.

## Document checks and AI

Without `GEMINI_API_KEY`, the app explicitly uses a local checklist parser for supported document names and a content-based document checker. It supports readable PDF, TXT, and CSV. Statement text must include a `Statement period:` field with the month and year. The local checker checks document labels and observed fields. It does not establish authenticity.

Set `GEMINI_API_KEY` and `GEMINI_MODEL` in the backend environment to enable AI request extraction, document interpretation, image/scanned-PDF reading, and conversational assistance. Configured AI errors are reported to the user. AI provider operations have not been tested with a real API key.

Submitting records a completed case in FinSahayak. Users must still send documents to their provider. Provider delivery, password recovery, email verification, and deployment are future work.

## Demo and existing screens

Set `VITE_JOURNEY_MODE=mock` for the original practice workspace. Live mode is the default. Existing public demonstration backend routes are enabled only with `DEMO_MODE=true`. Private accounts use the new `/api/workspace` endpoints.

## API

All workspace endpoints use an HttpOnly session cookie. Mutations validate browser origins.

- POST `/workspace/signup` accepts name, email, and password.
- POST `/workspace/login` accepts email and password. GET `/workspace/me` returns the current account. POST `/workspace/logout` revokes the session.
- GET `/workspace/cases` lists owned cases. POST accepts multipart kind, providerRequest, and optional document.
- GET `/workspace/cases/{id}` returns the checklist, matched files, next action, readiness, and activity.
- POST `/workspace/cases/{id}/requirements/{requirementId}/evidence` accepts multipart file. Matching replacements supersede evidence for the same document period.
- GET `/workspace/cases/{id}/documents/{documentId}` downloads an owned original.
- POST `/workspace/cases/{id}/submit` records readiness and refuses unresolved cases.
- POST `/workspace/copilot` accepts message and optional caseId.
- GET `/workspace/export` exports owned case summaries.

The existing backend response schemas remain available for the demonstration routes. The private workspace adapts the existing matcher and preflight services to the frontend journey model.
