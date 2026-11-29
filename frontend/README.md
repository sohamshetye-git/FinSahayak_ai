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

## Connect Developer 1’s backend

Run the backend from `feature/ai-engine-backend`; this integration was tested against `73a9272`. Copy `.env.example` to `.env.local`, set the API base URL for your backend, and restart Vite. Set `VITE_JOURNEY_MODE=mock` to use the independent browser demo. Live mode displays connection failures and never switches to mock data when an API call fails.

Live mode opens the three existing backend cases. It uses the backend’s document processing, requirement matching, next action, and readiness result. Custom case creation and live timeline, verification, replacement, and submission require backend endpoints. See the [reviewed API contract](REQUIREMENT_API.md) for exact routes and outstanding decisions.
