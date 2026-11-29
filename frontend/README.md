# FinSahayak financial workspace

## Run locally

From the repository root, use Node.js 22.12+ and run:

```sh
cd frontend
npm ci
npm run dev
```

Open the local URL printed by Vite. Run `npm run build` for a type-checked production build. A static host must route client-side URLs back to `index.html`.

The app opens the dashboard. The existing landing page and legacy dashboard are still available at `/landing` and `/legacy/dashboard`.

## Demo walkthrough

1. Open **Personal loan verification**. April, May, June, and August are verified. July is the only missing month.
2. Use **Upload evidence** on the next-action card with the synthetic July statement in `demo-documents/`. The requirement moves to **Needs review** and the other four checks stay verified.
3. Open **Evidence**, inspect the attachment, and select **Confirm demo review**. **Submission check** now shows **Ready to submit**. Click **Submit demo** to record the submission in this workspace. **Timeline** records the upload, verification, and submission.
4. Try **Hospital reimbursement claim** to see the missing discharge summary. Try **Refund reconciliation** to see ₹1,800 expected, ₹900 settled, ₹600 pending, and a mismatched ₹300 record.
5. Use **New journey** to select a category, enter a request or attach a file, and run the five-stage demo analysis.

Demo analysis uses a fixed checklist and sample matches for the selected category. It stores case progress and attachment names in browser storage. Uploaded originals are available to download in the current page session. Sample evidence opens a summary of the match. Evidence uploads accept TXT or CSV documents and check sample-specific fields from their contents. A mismatch leaves the existing evidence and its status in place. Use **Replace evidence** to correct a verified attachment. A matching replacement returns that requirement to **Needs review** until confirmed. Attachments uploaded before these checks must be replaced before they count as verified.

Open **Loan calculator** in the sidebar. Enter your loan amount, annual interest rate, and repayment term. The estimated EMI, interest, and repayment update as you type. Enter take-home pay to see the portion of your pay the installment would use.

## API handoff for Developer 1

The feature runs in mock mode with no environment file. Set the following in `frontend/.env.local` once the backend supports the proposed endpoints:

```dotenv
VITE_API_BASE_URL=http://localhost:8000/api
VITE_JOURNEY_MODE=live
```

Set `VITE_JOURNEY_MODE=mock` to keep the new workspace mocked while pointing existing frontend screens at a backend. Restart Vite after changing environment variables.

The new routes below are proposed. The current backend exposes a separate goal and step workflow. The shared Axios default export remains available to existing callers.

| Method and route | Request | Response |
| --- | --- | --- |
| GET `/requirement-journeys` | — | `Journey[]` |
| GET `/requirement-journeys/{id}` | — | `Journey` |
| POST `/requirement-journeys` | Multipart `kind`, `providerRequest`, optional `document` | Analysed `Journey` |
| POST `/requirement-journeys/{id}/requirements/{requirementId}/evidence` | Multipart `file` | Updated `Journey` |
| POST /requirement-journeys/{id}/requirements/{requirementId}/verify | — | Updated Journey |
| POST /requirement-journeys/{id}/submit | — | Updated Journey with submittedAt |

The response shapes live in `src/features/journeys/model.ts` and the adapter lives in `src/services/api.ts`. Use stable IDs across updates, ISO 8601 timeline timestamps, and fractional confidence in `[0, 1]` or `null`. Return downloadable evidence URLs where available. Preserve completed requirements when updating another requirement, and append upload, replacement, and verification events to the timeline. Accept replacements for verified requirements using the same evidence endpoint. Validate the replacement before changing the old record, then return the new review status. Set `canVerify` when the current evidence is eligible for confirmation. The frontend derives submission readiness from the returned requirement statuses. Reject submission while any check is unresolved and make repeat submissions idempotent. Replacing evidence reopens the current submission while preserving its timeline event.

Confirm the endpoint and verification semantics with Developer 1 before enabling live mode. The current live adapter waits for a single analysed response and times out after 60 seconds. Streaming or polling would require a separate progress contract.
