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

## AI review and automatic matching

Open a case and choose **AI review**. With Gemini connected, the app compares the provider request, checklist results and extracted fields across active documents. It generates possible follow-up concerns, an ordered action plan, and an editable provider-message draft in English or Hindi. Every finding, action and draft includes source quotes. The server validates the output schema, source IDs, exact quotes and action targets before saving a report. Source validation does not establish that every model inference is correct; users must review suggestions.

AI review never changes verification, submits documents or predicts loan/claim approval. A completed checklist may still have AI concerns that need a provider's clarification. The readiness preview is explicitly a scenario calculation: each selected requirement is assumed to pass verification in full. It does not estimate approval probability or processing time.

Saved reviews are private to the account and language. They are reused while evidence is unchanged, and become stale after uploads or replacements. A concurrent upload during generation causes a conflict rather than saving advice about an outdated case. User edits to a generated draft are local to that page; download the edited text to keep them.

**Documents → Upload & find a match** reads a file's contents and selects a matching requirement automatically. AI classification is used when configured; the existing local checker is used otherwise. Ambiguous matches ask the user to choose a requirement. A document for the same requirement and period replaces the active version while retaining history.

To connect real AI, put `GEMINI_API_KEY` in the repository root `.env` file or backend environment, set `GEMINI_MODEL` to an available model (the default is `gemini-2.5-flash`), and restart the backend. Never put the key in frontend environment variables or commit it. The AI service sends case request text and extracted document information to Gemini. Scanned-document interpretation also sends the uploaded file. If AI is unconfigured or fails, the UI says so; it does not generate a simulated review.

### A short judge demo

All files under `public/demo-ai/` are synthetic and contain no real customer data.

1. Start an insurance case with `public/demo-ai/provider-request.txt` (paste its text or attach it).
2. Open Documents and use **Upload & find a match** for `final-bill.txt` and `discharge-summary.txt`. Their contents determine their destination.
3. Open AI review and run the review. Inspect whether the model flags the different patient names, cites both documents, and identifies the missing claim form. This is a possible discrepancy to clarify, not proof of fraud. Model wording and findings can vary.
4. Open the source references and try the readiness preview for the missing requirement. Explain that this is conditional completeness, not an approval score.
5. Review and edit the provider-message draft; download it in English or generate a Hindi version.
6. Upload `discharge-summary-corrected.txt` to replace the earlier summary. Upload `claim-form.txt` to fill the missing requirement. Run a fresh review; the previous result is no longer current.

Additional authenticated endpoints (under `/api`):

- GET `/workspace/cases/{id}/intelligence?language=English` returns availability, sources, revision and the current saved report.
- POST `/workspace/cases/{id}/intelligence` accepts `{ "language": "English" }` or `Hindi`, validates and persists an AI report.
- POST `/workspace/cases/{id}/documents` accepts multipart `file` and matches it to a requirement by content.

Validation: the frontend production build and 28 backend tests pass. AI contract tests stub the model transport and exercise real API/storage behavior, including isolation, invalid citations, caching, stale results and concurrent changes. Real Gemini output has not been tested without a configured key.

## Demo and existing screens

The main sidebar's **Evidence Matcher** opens the practice cases directly. Select a case to inspect its checklist, documents, submission check, and activity without signing in. Matching TXT and CSV uploads are checked against the selected requirement; replacing evidence preserves the previous verified result until the replacement passes review. Practice cases are saved in this browser for the selected persona.

Practice mode is the default (`VITE_JOURNEY_MODE=mock`). Set `VITE_JOURNEY_MODE=live` only when using the authenticated `/api/workspace` case endpoints. The separate signed-in workspace and Developer 1's dashboard, Copilot, Simulator, Documents, and Action Studio remain available. Existing public demonstration backend routes are enabled only with `DEMO_MODE=true`.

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
