# FinSahayak frontend

The main app opens on the financial companion dashboard shown in the project screenshot. Its sidebar keeps Dashboard, AI Copilot, Evidence Matcher, Simulator, Documents, and Action Studio. Evidence Matcher contains the requirement–evidence workflow: monthly coverage, precise gaps, validated demo uploads, replaceable documents, submission check, and activity. The separate account workspace is no longer part of the navigation.

## Run locally

Use Python 3.11+ and Node.js 22.12+. From the repository root, start the companion backend in one PowerShell terminal:

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r backend/requirements.txt
$env:PYTHONPATH = "backend"
$env:DEMO_MODE = "true"
.\.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Start the frontend in another terminal:

```powershell
cd frontend
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Open the Vite URL. The frontend proxies `/api` to port 8000. The main dashboard and companion sidebar use the backend's demo endpoints. `DEMO_MODE=true` is required for these endpoints. The sidebar's profile switcher is a demo persona selector, not secure authentication; do not use it to protect real customer data.

## Evidence Matcher demo

1. Open **Evidence Matcher**, then **Personal loan verification → Open evidence checks**.
2. April, May, June, and August are verified. July is the exact gap.
3. Upload [the July statement](demo-documents/july-2026-bank-statement.txt). The content checker rejects a wrong document type or month.
4. Confirm the demo review. Open **Submission check** to record the completed demo and **Activity** to show the timeline.

Insurance and payment examples are available on the same Evidence Matcher page. The other files in [demo-documents](demo-documents) cover the discharge summary and refund examples. Replacing a verified document returns that requirement to review while keeping other progress. Evidence demo progress is saved in browser storage for the selected persona.

This evidence flow uses sample requirements and local TXT/CSV content checks. It does not authenticate documents, extract arbitrary provider requirements, or submit to a financial provider. The backend's private workspace and AI review code remain in the repository for future integration, but they are not exposed in the current companion navigation.
