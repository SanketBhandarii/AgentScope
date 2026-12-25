# AgentScope

**AgentScope catches AI support agents that sound helpful while quietly failing customers.**

A chatbot saying *"Your refund has been processed!"* looks solved in a chat log—until you check the billing API and see it returned a `403 Error`. **AgentScope** records every step behind the reply, checks actual tool results and database records before calling an AI judge, and shows a startup team **exactly what broke, why it happened, and how to stop it from happening again**.

---

## The Problem We Solve (In Plain English)

When a startup launches an AI support chatbot, three silent failures happen in production:

1. **Fake Success (The Politeness Trap):** The backend tool fails (`403 Forbidden` or `504 Gateway Timeout`), but the chatbot still replies *"Done! Everything is updated."* Standard chat monitors mark this green because the reply sounds polite.
2. **Policy & Role Drift:** Under pressure, the chatbot invents discounts, breaks company rules, or slips into unprofessional slang.
3. **Missing Telemetry:** Logging breaks or a tool trace is incomplete. Guessing "Pass" or "Fail" hides bugs and misleads the team.

Instead of hiding everything behind one unexplained score like `7.2 / 10`, **AgentScope shows the full evidence chain** so engineers and non-technical founders can both see the truth in seconds.

---

## How AgentScope Solves Every Requirement

| Challenge | How AgentScope Handles It |
| :--- | :--- |
| **Find out what happened behind a bad reply** | **Master-Detail Trace Table**: open `/studio` to scan interactions cleanly, then click any row to inspect **Workflow & Audit** (`Customer Prompt -> Policy Docs -> Tool Call -> Tool Result -> Agent Reply -> Outcome Check`), **Input & Output**, and **Attributes & DB**. |
| **Separate real success from fake success** | **Stage 1 (Deterministic Evidence Verifier)** reads actual tool exit codes (`200`, `403`, `504`) and the real database state (`ORDERS_DB`) *before* any LLM judge runs. If the reply claims success when records show failure, it is immediately flagged **Fake success**. |
| **Evaluate style & role without a mystery score** | **Stage 2 (Structured LLM Judge)** grades four separate dimensions—**Answer accuracy**, **Task completion**, **Role consistency**, and **Communication**—each stamped **PASS**, **FAIL**, or **NO LOG**, alongside latency (`ms` / `s`), tokens used, and estimated dollar cost. |
| **Handle missing records honestly** | When a required execution log or outcome record is missing, AgentScope **refuses to guess** and marks the trace **Uncertain** (*"Not enough proof"*). |
| **Turn failures into verified fixes automatically** | **⚡ Counterfactual Auto-Fix & Live Replay**: click one button on any broken trace. Gemini writes a concrete guardrail rule, injects it live into the `v2.0` agent, replays the exact same customer prompt through real tools, proves **Before (Fail) → After (Pass)** side-by-side, and locks in a `v1 vs v2` regression test. |
| **Adapt & stress-test fresh organizer scenarios** | Edit Company Name, Policy Docs, and Expected Behavior inside **Policy & SDK** (`POST /api/workspace/config`) and click **Auto Red-Team Policy (Gemini)** (`POST /api/workspace/autoprobe`) to automatically generate and run tricky policy-trap prompts live. |

---

## System Architecture

AgentScope is built as two connected apps talking over REST JSON (proxied cleanly through `/api/backend/*`):

```mermaid
flowchart LR
  Customer["Customer or Judge (/sandbox)"] --> Agent["Gemini Tool-Calling Support Agent"]
  Ext["External Chatbot (SDK / Webhook)"] --> Ingest["FastAPI Backend (/api/ingest or /api/sandbox/chat)"]
  Agent <-->|"lookup, refund, address, replacement"| DB["Stateful Store Database (ORDERS_DB)"]
  Agent --> Ingest
  Ingest --> Stage1["1. Deterministic Evidence Verifier (Truth & Missing Log Check)"]
  Stage1 --> Stage2["2. Gemini 3.5 Flash Lite Structured Judge (Policy, Role, Tone & Fix)"]
  Stage2 --> Studio["AgentScope Studio (/studio)"]
  Studio --> Regression["v1.0 vs v2.0 Regression Suite"]
```

### How a Single Request Flows End-to-End

1. **Live Interaction (`/sandbox`) or Webhook Ingestion (`/api/ingest`):**
   - In the `/sandbox` chatbot, a customer sends a message. Gemini calls real Python store functions (`lookup_order`, `process_refund`, `update_address`, `create_replacement`) against `ORDERS_DB`.
   - You can toggle between **`v1.0` (Legacy / Unguarded)**—which reproduces common real-world chatbot failures like promising refunds after tool errors—and **`v2.0` (Policy Grounded)**—which strictly respects tool statuses and company policy.
2. **Stage 1 — Deterministic Evidence Verifier (`evidence_verifier.py`):**
   - Scans tool output statuses (`ok`, `error`, `missing`), compares claims in the agent's final reply against tool errors and `OutcomeRecord.verified`, and distinguishes an honest policy refusal (`403` explained clearly) from a **Fake success**.
   - If execution records are missing, it short-circuits to **Uncertain** so an LLM never hallucinates a pass.
3. **Stage 2 — Structured Gemini Judge (`gemini_judge.py`):**
   - Uses Google GenAI (`gemini-3.5-flash-lite`) with Pydantic structured output (`GeminiJudgeOutput`) to evaluate policy accuracy, persona consistency, and communication tone, and writes concrete **Root Cause & Recommended Fix** steps.
   - Includes a deterministic offline fallback (`_fallback_judge`) so verification still degrades safely if the LLM API is unavailable.
4. **Live Studio UI (`/studio`):**
   - Polls `/api/backend/workspace` every 3 seconds so messages typed in `/sandbox` appear automatically in Studio with animated step-by-step playback, SVG `PASS` / `FAIL` / `NO LOG` stamps, `Claimed vs Reality` mismatch callouts, and `v1 vs v2` regression tracking.

---

## How AgentScope Compares to Traditional Tools (like LangSmith)

| Feature | Traditional Observability (e.g., LangSmith) | AgentScope |
| :--- | :--- | :--- |
| **Primary Audience** | Backend ML engineers reading nested JSON trees | Founders, PMs, QA, and engineers diagnosing customer outcomes together |
| **Handling Polite Lies** | Shows a green `200 OK` LLM span even when the business action failed | Cross-checks the agent's claim against tool status codes + Outcome DB to catch **Fake success** |
| **Scoring** | Single opaque number (`0.84` / `4/5`) or custom prompt metrics | Four concrete checks (**Accuracy, Completion, Role, Tone**) with evidence + explicit **Uncertain** state |
| **Live Testing** | Passive log viewer; requires writing separate eval scripts | Built-in live Gemini tool-calling `/sandbox` + instant **v1.0 vs v2.0** comparison suite |
| **Scenario Switching** | Hardcoded test datasets | Live **Policy & SDK** editor updates both the chatbot and evaluator in one click |

---

## Tech Stack

| Layer | Technologies Used |
| :--- | :--- |
| **Frontend UI** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 |
| **Motion & Interactive UI** | Framer Motion (step-by-step workflow & stamp animations), Lucide icons, OriginKit WebGL2 interactive components (`tincture-slosh` & `plush-tile` with safe fallback) |
| **Backend API** | Python, FastAPI, Uvicorn, Pydantic v2, `python-dotenv` |
| **AI & Tool Calling** | Google GenAI Python SDK (`google-genai`), `gemini-3.5-flash-lite` (function calling + structured JSON evaluation) |

---

## Project Structure

```text
AgentScope/
├── backend/
│   └── app/
│       ├── main.py                      # FastAPI routes (/api/workspace, /api/sandbox/chat, /api/ingest, etc.)
│       ├── data/seed_data.py            # Default startup scenario, policy rules, and initial traces
│       ├── models/schemas.py            # Pydantic models for steps, outcomes, evaluations & config
│       └── services/
│           ├── store_tools.py           # Stateful ORDERS_DB & real store tools (refund, address, lookup, replace)
│           ├── sandbox_agent.py         # Live Gemini function-calling agent (v1.0 buggy vs v2.0 fixed)
│           ├── evidence_verifier.py     # Stage 1: Deterministic claim-vs-evidence & missing-record checker
│           ├── gemini_judge.py          # Stage 2: Gemini 3.5 Flash Lite structured judge + fallback
│           └── eval_pipeline.py         # Combines Stage 1 + Stage 2 into verdict, metrics & fix guidance
└── src/
    ├── app/
    │   ├── page.tsx                     # Overview landing page & interactive preview
    │   ├── studio/page.tsx              # Main observability studio (Traces, v1 vs v2, Policy & SDK)
    │   └── sandbox/page.tsx             # Live customer chatbot tab for testing & judging
    ├── components/
    │   ├── ClayTraceCanvas.tsx          # Animated workflow pipeline with step inspection
    │   ├── RubberStamp.tsx              # SVG PASS / FAIL / NO LOG verification seal
    │   ├── VerdictBadge.tsx             # Clear verdict pills (Solved, Fake success, Failed, Uncertain)
    │   ├── TinctureSloshButton.tsx      # OriginKit WebGL2 liquid pill button (with CSS fallback)
    │   ├── PlushTileCard.tsx            # OriginKit WebGL2 showcase card (with image fallback)
    │   ├── LiveSimulatorModal.tsx       # Quick scenario simulator modal
    │   └── UploadTraceModal.tsx         # Upload/evaluate raw JSON interaction logs
    └── types/agentScope.ts              # Shared TypeScript interfaces matching FastAPI schemas
```

---

## Local Setup & Running

### 1. Start the FastAPI Backend (`port 8000`)

Create `backend/.env`:

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

Install dependencies and launch FastAPI:

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Interactive Swagger API docs run at `http://127.0.0.1:8000/docs`.

### 2. Start the Next.js Frontend (`port 3000`)

From the repository root:

```bash
npm install
npm run build
npm run start
```

*(For local development with hot reload, you can run `npm run dev`.)*

### 3. Open the App

- **Overview:** `http://localhost:3000`
- **AgentScope Studio (Dashboard):** `http://localhost:3000/studio`
- **Live Chatbot Sandbox:** `http://localhost:3000/sandbox`

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Check backend health, Gemini API key status, and trace counts |
| `GET` | `/api/workspace` | Get active company setup, traces, and regression tests |
| `POST` | `/api/workspace/config` | Update company name, scenario summary, policy docs, and expected behavior live |
| `POST` | `/api/sandbox/chat` | Send a live customer chat message, run Gemini tool calls, and auto-evaluate |
| `GET` | `/api/sandbox/orders` | Inspect current in-memory `ORDERS_DB` state |
| `POST` | `/api/sandbox/reset` | Reset `ORDERS_DB` to its clean demo state |
| `POST` | `/api/ingest` | Webhook/SDK endpoint to trace and evaluate external agents |
| `POST` | `/api/evaluate` | Evaluate an uploaded JSON interaction trace |
| `POST` | `/api/evaluate/batch` | Batch evaluate multiple uploaded traces |
| `POST` | `/api/regression-tests` | Promote any failed trace into a `v1.0` vs `v2.0` regression test |
| `POST` | `/api/traces/{trace_id}/counterfactual-replay` | Synthesize a guardrail rule from a broken trace, inject into live `v2.0`, replay exact prompt, and prove Before vs After |
| `POST` | `/api/workspace/autoprobe` | Generate 3 tricky policy-trap prompts using Gemini and test `v1.0` live |
| `POST` | `/api/traces/clear` | Clear trace table for a clean live evaluation run |
| `POST` | `/api/simulate-live` | Trigger one-click demo scenarios (`refund_expired`, `address_timeout`, `missing_warranty_log`, etc.) |
