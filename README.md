# AgentScope

**Did the support agent actually solve the customer's problem?** AgentScope compares what an AI agent told the customer with tool results, recorded business outcomes and the policy in effect at the time. Teams can investigate a single conversation, find recurring failures and decide whether to ship a new agent version.

[Quick start](#quick-start) · [90-second demo](DEMO.md) · [Import formats and release criteria](backend/DATASETS.md) · [Feature notes](FEATURES.md)

## Follow a refund from reply to evidence

Suppose an agent says, “I refunded your order and cancelled the shipment.” A single reply contains two promises. In the demo, the records tell different stories.

| Customer-facing promise | Recorded evidence | Finding |
| --- | --- | --- |
| Refund issued | Refund tool returned 403 and the outcome confirms failure | Contradicted. Investigate the false confirmation. |
| Shipment cancelled | No cancellation record | Unverified. Look for the missing event before deciding. |

Open **Incidents → Demo data** and inspect order **123** under **Promise vs reality**. Follow the refund result back to the original trace. Accuracy, completion, role and communication are assessed separately so a clear, courteous reply can still fail an outcome check.

## Quick start

Use Python 3.11 or newer, Node.js 20.9 or newer, npm and Git. Run the API and the web app in separate terminals. The commands below use port 3012 to match the demo links.

~~~sh
git clone https://github.com/SanketBhandarii/AgentScope.git
cd AgentScope
~~~

### 1. Start FastAPI

From the repository root in PowerShell, run

~~~powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
~~~

On macOS or Linux, use

~~~sh
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
~~~

Check [API health](http://127.0.0.1:8000/api/health). The first launch creates the SQLite database and seeds demo records.

### 2. Start Next.js

In a second terminal at the repository root, run

~~~sh
npm ci --legacy-peer-deps
npm run dev -- --hostname 127.0.0.1 --port 3012
~~~

Open [Studio](http://127.0.0.1:3012/studio) or the [Sandbox](http://127.0.0.1:3012/sandbox). For a production build, run `npm run build` followed by `npm run start -- --hostname 127.0.0.1 --port 3012` instead of the dev command.

### 3. Optional Gemini setup

You can inspect saved traces, import records, run local evidence checks, simulate policy changes and compare saved versions without a key. Semantic assessments can remain **Uncertain** when Gemini is unavailable.

For live sandbox conversations, model-assisted evaluation, generated probes and fresh paired regression runs, create `backend/.env` with this entry and restart FastAPI.

~~~dotenv
GEMINI_API_KEY=your_key_here
~~~

Keep the key on the backend. The health field `gemini_configured` indicates that a value is present. A successful live request is needed to confirm provider access. With Gemini enabled, evaluation may send conversation and policy content to the provider and incur usage charges.

## Load an organizer scenario

Open [Company setup](http://127.0.0.1:3012/studio?tab=setup). Enter the company name and paste or upload the business scenario, expected agent behavior and company documents in their separate fields. A scenario provides background to the agent and evaluator. The policy field defines document scope.

Use searchable PDF, DOCX, UTF-8 TXT or Markdown files up to 5 MB each. Review extracted text for missing formatting, images or tables. Scanned pages require OCR before upload. Replace the demo content first, then append additional guides as needed. Keep the combined policy within 50,000 characters. Preview reads the file without saving it. **Save company setup** stores the edited text. Changing the setup clears previously approved guardrails.

Use **Import data** separately for interaction records, tool results and outcomes.

## Document scope in sandbox chat

Save the active documents in **Studio → Company setup**. Both agent versions check each new request against those documents before exposing order tools. The check uses Gemini and adds a model call to service requests. Recent history helps resolve follow-ups. It cannot supply missing policy evidence.

- For information requests, the server returns the selected document passages. A question about Newton's laws should be declined under a store refund policy and can be answered under a relevant physics document.
- For supported order requests, the agent can look up the order and use only the selected operation.
- Unrelated or mixed requests receive a scope refusal. Missing documents, invalid passage references or an unavailable model stop the turn before tools run. Studio records these turns as **Uncertain** and explains why.

Passage selection and intent recognition depend on the model and can be wrong. Review the selected passages in the policy step metadata when investigating a decision. Previously saved evaluations retain their original verdicts.

## Try the recorded release demo

1. Open [Release gate](http://127.0.0.1:3012/studio?tab=compare) and choose **Compare saved runs**. If **Demo · Store rollout** is missing, use **Import data → Load release demo · 5 pairs → Preview dataset → Import and evaluate**.
2. Compare **v1.0** with **v2.0**. The [synthetic dataset](public/release-demo.json) shows mean latency falling from 1.80 s to 1.20 s and mean cost falling from $0.020 to $0.015. These are sample inputs.
3. Inspect order **710**. The candidate confirms a refund after a failed tool call. That false confirmation triggers **HOLD** even though the candidate is faster and cheaper.

The default gate requires five matched pairs and a 90% resolution rate. Known blockers take priority. Unresolved evidence gaps can produce **INSUFFICIENT EVIDENCE**. **SHIP** means the recorded suite passed the configured checks. Deployment remains a separate decision.

### Test a proposed policy

Open [Policy impact](http://127.0.0.1:3012/studio?tab=impact), enter the **complete draft policy** and choose **Simulate impact**. For a refund example, try `Refunds are allowed within 30 days.` against a saved claim that promised 30 days under a seven-day policy.

Review the original and proposed passages side by side. A newly supported claim can still carry an expired citation. Omitting an existing rule can remove support. The simulator checks exact wording and simple English eligibility periods, reports traces without historical policy evidence separately and leaves saved evaluations and live policy unchanged.

### Evaluate fresh interactions

1. Set the company, policy and expected behavior in **Company setup**.
2. Preview JSON, JSONL or CSV in **Import data**. Use a stable `external_id` for retries. For comparisons, supply `suite_id`, `case_id` and `agent_version` for each matched case.
3. Choose **Imported & webhook** in [Incidents](http://127.0.0.1:3012/studio?tab=incidents). Inspect recurring failures, open a trace and check its tool events, business outcomes and policy citations.
4. For a live regression, save at least five distinct sandbox turns. In **Release gate → Run regression tests**, select up to 20 snapshots. Both versions run against isolated order state. Activating a tested guardrail on v2.0 requires a qualifying result and explicit approval.

See the [dataset guide](backend/DATASETS.md) for payloads, duplicate handling, matching rules and optional cost and latency budgets.

## Architecture and API

~~~mermaid
flowchart LR
    UI[Next.js Studio and Sandbox] -->|/api/backend/*| API[FastAPI]
    External[External agent] -->|POST /api/ingest| API
    API --> Checks[Tool, outcome and policy checks]
    Checks --> Judge[Optional Gemini evaluation]
    Checks --> Store[(SQLite)]
    Judge --> Store
    Store --> Reports[Incidents, policy impact and release comparisons]
    Reports --> API
~~~

Next.js proxies `/api/backend/*` to `http://127.0.0.1:8000/api/*`. Set `AGENTSCOPE_API_ORIGIN` before starting development or building the frontend to change the backend origin. The [interactive API reference](http://127.0.0.1:8000/docs) includes request and response schemas.

| Task | Direct FastAPI endpoints |
| --- | --- |
| Check service and workspace | `GET /api/health`, `GET /api/workspace` |
| Record an interaction | `POST /api/ingest`, `POST /api/sandbox/chat` |
| Validate and import a dataset | `POST /api/datasets/preview`, `POST /api/datasets/import` |
| Inspect evidence | `GET /api/traces/{trace_id}/promises`, `GET /api/traces/{trace_id}/grounding` |
| Investigate and simulate | `GET /api/incidents`, `POST /api/policy/impact` |
| Compare saved runs or start a new job | `POST /api/releases/compare`, `POST /api/regression-tests/jobs` |

**Local data.** The default database, `backend/agentscope.sqlite3`, stores conversations, settings and replay snapshots in plaintext. Keep it private. Set `AGENTSCOPE_DB_PATH` to use a different file in an existing directory. Live sandbox orders and active job status are process-local. Completed suites persist across restarts.

## Development checks

Run the backend tests from `backend/` with the virtual environment activated.

~~~sh
python -m unittest discover -s tests
~~~

Run frontend checks from the repository root.

~~~sh
npm run lint
npm run build
~~~

### Workspace-specific sandbox actions

The original ABC Store policy and company use the retail simulator. Custom workspaces use the current policy for answers and have no access to the store tools. Recognized airline policies enable local test bookings for approved refunds to the original payment method and lost-baggage escalation. These simulations never move money or contact a person. Support depends on explicit English policy wording. Other workflows receive document guidance only.

Open Sandbox and enter a request using a simulated booking number. For SkyNest, try “Process my approved refund for booking 810.” Repeat with 811 for a simulated timeout and 812 for missing confirmation. Try “Report lost baggage for booking 810.” to simulate a support handoff. Reset restores the temporary records. A new company or policy configuration starts fresh records. Saved traces retain their evidence.

Open Review sandbox incidents to inspect errors and missing confirmations. Expand Uncertain interactions to inspect coverage gaps separately. A valid refusal alone does not imply customer harm.
