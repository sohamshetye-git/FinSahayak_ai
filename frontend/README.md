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
2. Use **Upload evidence** on the next-action card with a synthetic July statement. The requirement moves to **Needs review** and the other four checks stay verified.
3. Open **Evidence**, inspect the attachment, and select **Confirm demo review**. **Preflight** now shows **Ready to respond**. **Timeline** records both the upload and verification.
4. Try **Hospital reimbursement claim** to see the missing discharge summary. Try **Refund reconciliation** to see ₹1,800 expected, ₹900 settled, ₹600 pending, and a mismatched ₹300 record.
5. Use **New journey** to select a category, enter a request or attach a file, and run the five-stage demo analysis.

Demo analysis uses a fixed checklist and sample matches for the selected category. It stores case progress and attachment names in browser storage. Uploaded originals are available to download in the current page session. Sample evidence opens a summary of the match. The demo review is a manual confirmation.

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
| POST `/requirement-journeys/{id}/requirements/{requirementId}/verify` | — | Updated `Journey` |

The response shapes live in `src/features/journeys/model.ts` and the adapter lives in `src/services/api.ts`. Use stable IDs across updates, ISO 8601 timeline timestamps, and fractional confidence in `[0, 1]` or `null`. Return downloadable evidence URLs where available. Preserve completed requirements when updating another requirement, and append upload and verification events to the timeline. The frontend derives preflight from the returned requirement statuses.

Confirm the endpoint and verification semantics with Developer 1 before enabling live mode. The current live adapter waits for a single analysed response and times out after 60 seconds. Streaming or polling would require a separate progress contract.
