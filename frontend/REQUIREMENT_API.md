This file records the earlier demonstration API review. The personal workspace now uses the authenticated routes documented in [the frontend guide](README.md).

# Requirement engine API contract

Reviewed Developer 1’s GitHub branch at `73a9272ae07537f9b2e737094dfc9d6255b17a8f`. All paths below are relative to `VITE_API_BASE_URL`, which includes `/api` locally. The requirement router does not declare authentication. Its seeded cases and mutations use shared, in-memory state, so live mode is suitable for an isolated demo with synthetic data.

## Implemented by Developer 1

- `GET /requirement-engine/cases/{case_id}` returns the case title, original text, journey type, requirement definitions, and document metadata. There is no case list route. Supported demo keys are `case_a_insurance`, `case_b_lending`, and `case_c_payment`. An unknown key currently falls back to insurance.
- `GET /requirement-engine/cases/{case_id}/requirements` returns requirement definitions. `GET /requirement-engine/cases/{case_id}/evidence` returns document metadata. The case detail also includes both.
- `POST /requirement-engine/cases/{case_id}/analyze` has no request body and returns requirement matches. Each match includes status, evidence references, explanation, missing information, and a recommended action.
- `GET /requirement-engine/cases/{case_id}/next-action` returns the action, reason, and an optional target requirement ID.
- `POST /requirement-engine/cases/{case_id}/preflight` has no request body and returns counts, readiness, matches, and next action. Readiness values are `READY`, `NOT_READY`, and `NEEDS_HUMAN_REVIEW`.
- `POST /requirement-engine/cases/{case_id}/documents` accepts multipart `file` with PDF, PNG, JPG, JPEG, or TXT up to 15 MiB. It returns extraction and readiness summary fields. The frontend reloads the case detail and preflight to get authoritative evidence and match details. The backend returns 400 for unsupported types, 413 for oversized files, and FastAPI 422 for required inputs.
- `POST /requirement-engine/classify?text=...` returns a keyword-selected seeded checklist. It does not create a case or extract requirements from arbitrary requests.

## Pending agreement with Developer 1

The frontend needs agreed contracts for case list and creation, arbitrary request and request-file extraction, document replacement with audit history, verification, download URLs, timeline events, and submission. Define request and response schemas, authorization, ownership, persistence, and error and retry semantics before enabling those actions. Provide stable case IDs and return 404 for unknown IDs. Define how a rejected or uncertain upload is represented, how previously verified evidence is protected, and what readiness guarantees before a submit action.

The reviewed upload handler passes `confidence` into a latest-branch metadata model that expects `extraction_confidence`. The frontend renders the values returned by the server. Developer 1 should correct that field assignment so the uploaded document's extraction confidence reaches the UI.

## Live test observations

- A January–June request sent to classification returned the seeded April–August lending checklist. Arbitrary extraction remains a backend dependency.
- Uploading July completed the bank-statement requirement and kept the four existing references. The case stayed open for the salary-slip `net_pay` field.
- A bank statement uploaded to the insurance case left discharge unresolved. Uploading the discharge summary satisfied that requirement and preserved the final bill. The server still required diagnostic reports.
- PDF and PNG multipart uploads reached the server. The test PNG was classified as a generic financial document, so transport success does not establish image OCR. Unsupported CSV returned HTTP 400 and a file over 15 MiB returned HTTP 413.
- Reloading the live UI retrieved the changed state from the running backend. The requirement-engine case store is in memory, so durable persistence across restarts is outside the current contract.
