# FinSahayak — AI-Powered Financial Journey Companion

> **"From financial confusion to confident action."**  
> *"Your financial journey. Simplified. Guided. Adaptive."*

FinSahayak is a complete, intelligent financial companion built for the Paytm AI Hackathon 2026. It reimagines customer-facing financial journeys across **Lending, Insurance, and Fintech**.

Unlike basic chatbots that simply answer queries, FinSahayak:
1. **Understands Goals & Context**: Extracts verified financial constraints (Income, EMI caps, savings, UTR numbers, hospital admissions) with zero arithmetic hallucination.
2. **Generates & Compares Pathways**: Compares multiple financial options using deterministic decimal calculations.
3. **Compiles Dynamic Journeys**: Converts goals into personalized, milestone-driven journeys.
4. **Matches Document Evidence**: Extracts data from salary slips, bills, and receipts using PyMuPDF and OCR to satisfy journey milestones.
5. **Detects Proactive Frictions**: Radar catches missing parameters, debt-to-income spikes (>40%), and missing paperwork before you apply.
6. **Adaptive Recovery & Replanning Engine (Core Differentiator)**: When monthly affordability changes, FinSahayak recalculates the financial model, recalibrates remaining steps, and **strictly preserves all completed milestones and verified evidence**.

---

## Requirement–Evidence Intelligence demo

The frontend opens the requirement workspace with lending, insurance, and refund sample cases. Run only the frontend steps below to use mock mode. See the [frontend guide](frontend/README.md) for the demo walkthrough and the proposed backend API contract.

The original goal-based demo is available at /landing and /legacy/dashboard.

## 🚀 Quick Start Guide

### 1. Prerequisites
- Python 3.11+
- Node.js 22.12+ and npm

### 2. Backend Setup
```bash
# From workspace root:
python -m venv venv
.\venv\Scripts\activate

# Install dependencies:
pip install -r backend/requirements.txt

# Run backend (starts at http://localhost:8000)
$env:PYTHONPATH="backend"
uvicorn app.main:app --reload --port 8000
```
API Documentation is available at: [http://localhost:8000/docs](http://localhost:8000/docs)

### 3. Frontend Setup
```bash
# In another terminal:
cd frontend
npm ci
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 🎯 Hackathon Live Demo Flows

You can instantly trigger three preconfigured end-to-end scenarios from the original landing page or legacy dashboard:

### 1. Lending & Financing Demo (With Full Adaptive Replanning)
1. Navigate to **AI Copilot** or click **Lending Scenario** on the Landing/Dashboard.
2. Enter: *"I want to buy a car. I have ₹2 lakh saved, earn ₹45,000 monthly, and can afford ₹12,000 monthly."*
3. FinSahayak extracts:
   - Monthly Income: ₹45,000
   - Available Savings: ₹2,00,000
   - Monthly EMI Cap: ₹12,000
   - Domain: Lending (Vehicle Purchase)
4. View the 3 deterministic pathways (48-month balanced, 36-month low interest, 60-month cushion).
5. Select a pathway and compile the journey.
6. Complete step 1 ("Confirm Financial Context").
7. Click **"Simulate Budget Change (Replan)"** or navigate to the Replanning tab:
   - Adjust monthly affordability from ₹12,000 to **₹8,000**.
   - Watch the Adaptive Engine trigger: **Step 1 remains completed and preserved**, future loan tenures extend to 60 months, and the friction radar flags the lengthened loan tenure.

### 2. Insurance Claim Guidance Demo
1. Click **"Insurance Claim"** demo launcher.
2. Hospitalization claim journey loads with itemized bill upload gates.
3. Upload medical bills or view pre-populated Star Health policy evidence.
4. Generates reimbursement claim submission pack in **Action Studio**.

### 3. Failed UPI & Fintech Dispute Demo
1. Click **"Failed UPI Dispute"** demo launcher.
2. Tracks bank debit with UTR reference #430291847192.
3. Automatically audits the statutory **RBI T+1 SLA Reversal Window**.
4. Action Studio generates a formal **RBI Circular-compliant Grievance Ticket Draft**.

---

## 🛠 Tech Stack
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, React Router.
- **Backend**: Python 3.12, FastAPI, SQLAlchemy, SQLite/PostgreSQL, Pydantic v2.
- **AI & Document Processing**: Google Gemini API, PyMuPDF (fitz), Deterministic Financial Engine.
- **Testing**: Pytest, Vitest.
