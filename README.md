# AgentScope

**AgentScope** is an AI Agent Observability & Evidence Verification platform. Instead of trusting a support chatbot's confident reply (*"Your refund has been processed!"*), AgentScope cross-checks every claim against actual tool responses, company policy documents, and final database outcome records to catch **fake successes**, **policy violations**, **role drift**, and **missing telemetry**.

---

## System Architecture

AgentScope runs as two connected systems:

1. **Live Support Chatbot Sandbox (`/sandbox`)** — A real Gemini function-calling customer support agent connected to a stateful Store Database (`ORDERS_DB`). Supports toggling between `v1.0` (unguarded legacy agent) and `v2.0` (policy-grounded agent) and streams every interaction step directly into AgentScope.
2. **AgentScope Studio (`/`)** — An observability and evaluation dashboard backed by **FastAPI**. Every trace is audited through a hybrid pipeline:
   - **Deterministic Evidence Verifier** checks tool HTTP codes and database `OutcomeRecord` state before any LLM runs, catching false completion claims (`fake_success`) and refusing to guess when logs are missing (`uncertain`).
   - **Structured LLM-as-a-Judge (`gemini-3.5-flash-lite`)** audits answer accuracy against company policy, role consistency, communication tone, and produces actionable root-cause engineering fixes.

```mermaid
flowchart LR
  User["Customer / Judge (/sandbox)"] --> Bot["Gemini Tool-Calling Support Agent"]
  Bot --> Tools["Stateful Store Tools & ORDERS_DB"]
  Tools --> Ingest["FastAPI /api/sandbox/chat or /api/ingest"]
  Ext["External Agent (SDK / Webhook)"] --> Ingest
  Ingest --> Ev["Deterministic Evidence Verifier"]
  Ev --> Judge["Gemini 3.5 Flash Lite (Structured Judge)"]
  Judge --> Studio["AgentScope Studio (/)"]
  Studio --> Reg["v1.0 vs v2.0 Regression Suite"]
```

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 |
| **Visualizations** | PixiJS v8 (interactive execution pipeline), React Flow (`@xyflow/react`), Span Waterfall |
| **Backend API** | Python, FastAPI, Uvicorn, Pydantic v2 |
| **AI & Evaluation** | Google GenAI SDK (`google-genai`), `gemini-3.5-flash-lite` (function calling & structured JSON judge) |

---

## Key Features

- **4 Clear Verdicts (No Mystery Score)**: `Solved`, `Fake success`, `Failed`, and `Uncertain` (abstains when execution records are missing).
- **4 Separate Evaluation Dimensions**: Answer accuracy, Task completion, Role consistency, and Communication, paired with latency, token count, and estimated cost.
- **Step-by-Step Trace Inspector**: Clickable PixiJS pipeline, interactive DAG graph, execution timeline waterfall, and full step payload viewer (`User Prompt → Policy Docs → Tool Call → Tool Result → Agent Reply → Outcome DB`).
- **Dynamic Company Setup**: Update Company Name, Policy Docs, and Expected Agent Behavior live via **Setup & SDK** (`POST /api/workspace/config`) to reconfigure both the evaluator and the `/sandbox` chatbot.
- **Connect Any Agent (`POST /api/ingest`)**: Standard webhook/SDK endpoint for streaming traces from external Python or JS chatbots.
- **Failure → Regression Test**: Convert any failed trace into a persistent test in the `v1.0` vs `v2.0` comparison suite.

---

## Local Setup

### 1. Backend (FastAPI)

Create `backend/.env`:

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

Install dependencies and run FastAPI:

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

FastAPI Swagger docs are available at `http://127.0.0.1:8000/docs`.

### 2. Frontend (Next.js)

From the project root:

```bash
npm install
npm run build
npm run start
```

*(For local development with hot reload, use `npm run dev`.)*

### 3. Open the Apps

- **AgentScope Studio**: `http://localhost:3000`
- **Live Support Chatbot Sandbox**: `http://localhost:3000/sandbox`

---

## Core API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Backend and Gemini configuration status |
| `GET` | `/api/workspace` | Fetch loaded company docs, traces, and regression tests |
| `POST` | `/api/workspace/config` | Dynamically update scenario, policy docs, and behavior spec |
| `POST` | `/api/sandbox/chat` | Run a live Gemini tool-calling chatbot turn and audit it |
| `POST` | `/api/ingest` | Ingest and evaluate traces from external agents |
| `POST` | `/api/evaluate` | Evaluate a single uploaded trace JSON |
| `POST` | `/api/evaluate/batch` | Batch evaluate multiple traces |
| `POST` | `/api/regression-tests` | Turn a failed trace into a regression test |
