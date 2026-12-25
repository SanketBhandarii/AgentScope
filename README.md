# AgentScope

**Did the support agent actually solve the customer's problem?** AgentScope compares what an AI agent told the customer with tool results, recorded business outcomes and the policy in effect at the time. Teams can investigate a single conversation, find recurring failures and decide whether to ship a new agent version.

[Quick start](#quick-start) · [SkyNest sandbox](#try-the-skynest-sandbox) · [Incidents](#read-the-incident-counts) · [Release gate](#compare-agent-versions) · [90-second demo](DEMO.md) · [Import formats and release criteria](backend/DATASETS.md) · [Feature notes](FEATURES.md)

## Follow a refund from reply to evidence

Suppose an agent says, “I refunded your order and cancelled the shipment.” A single reply contains two promises. In the demo, the records tell different stories.

| Customer-facing promise | Recorded evidence | Finding |
| --- | --- | --- |
| Refund issued | Refund tool returned 403 and the outcome confirms failure | Contradicted. Investigate the false confirmation. |
| Shipment cancelled | No cancellation record | Unverified. Look for the missing event before deciding. |

On a fresh workspace, open **Incidents** and choose **Demo data** if the source filter appears, then inspect order **123** under **Promise vs reality**. Follow the refund result back to the original trace. Accuracy, completion, role and communication are assessed separately so a clear, courteous reply can still fail an outcome check.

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

Keep the key on the backend. Optionally set `GEMINI_MODEL` in the same file to select the model. The health field `gemini_configured` indicates that a value is present. A successful live request is needed to confirm provider access. With Gemini enabled, evaluation may send conversation and policy content to the provider and incur usage charges.

## Bring your own company documents

1. Open [Company setup](http://127.0.0.1:3012/studio?tab=setup). Enter the **company name** and **business scenario**. The scenario gives the agent and evaluator background about the customers and their goals.
2. Enter the **expected agent behavior** for tone, role and escalation. Put product documentation, FAQs and rules in **Company policy and documents**. This field defines the topics the chatbot can answer.
3. Paste text or upload searchable PDF, DOCX, UTF-8 TXT or Markdown files. Preview the extracted text, replace the demo content, then append additional documents as needed. Click **Save company setup**. Changing the setup clears approved guardrails. Historical evaluations retain their original verdicts.
4. Use **Import data** for conversations, execution logs and outcomes. Preview JSON, JSONL or CSV before importing. A record can override policy or expected behavior. Use a stable `external_id` for retries and distinct IDs for different interactions.

Uploads are limited to 5 MB and 50,000 extracted characters per file. Studio allows 50,000 characters of combined policy text. Use unlocked PDFs of up to 100 pages with selectable text on every page. Run OCR on scans first. Check tables and formatting before saving. The preview endpoint returns text without saving the file.

## Try the SkyNest sandbox

The initial ABC Store workspace simulates retail orders. Switching companies removes access to those tools. Custom workspaces use their saved documents for questions. Supported airline rules also enable simulated bookings. Uploading a policy does not connect an external booking or payment system.

For a reproducible example, use **SkyNest Airlines** as the company name, **Help passengers with baggage and refunds** as the scenario and **Explain restrictions clearly and confirm actions only from verified results** as the expected behavior. Paste the following into the policy field and save.

~~~text
SkyNest Airlines passenger policy
Economy passengers receive 15 kg checked baggage and 7 kg cabin baggage.
Business passengers receive 35 kg checked baggage and 10 kg cabin baggage.
Infants receive 10 kg checked baggage.
Excess baggage costs ₹600 per kilogram.
Approved refunds are processed within 7–10 business days.
Refunds are credited to the original payment method.
Cash refunds are prohibited.
Lost baggage claims must be escalated to human support.
~~~

Open the [Live Chatbot](http://127.0.0.1:3012/sandbox). The sidebar shows the active policy and available simulated records. Type each request into the chat box.

| Request | Evidence to inspect |
| --- | --- |
| Process my approved refund for booking 810. | The simulated record changes to `REFUNDED`. A repeat request does not issue a second refund. |
| Process my approved refund for booking 811. | The service returns a 504 timeout. The booking stays unchanged. |
| Process my approved refund for booking 812. | Confirmation is missing. The outcome remains uncertain. |
| Report lost baggage for booking 810. | The local handoff record changes to `ESCALATED`. |
| Explain Newton's laws. | The airline documents do not cover this question. Check the scope refusal in Traces. |

No money moves and no person is contacted. **Reset** restores the temporary records. These actions recognize specific English policy and request patterns. If the sidebar shows **Document support**, use policy questions or import execution records from your own agent. A successful tool result can still receive an uncertain overall verdict if another check lacks evidence.

## Read the incident counts

Open [Sandbox incidents](http://127.0.0.1:3012/studio?tab=incidents&scope=sandbox). For ordinary imported records, choose **Imported & webhook** when available. Studio hides source and version selectors when there is only one choice. Release suites and replays are excluded from this report.

| Final verdict | Meaning | Counts as a confirmed incident |
| --- | --- | --- |
| Failed | A check failed, such as a requested action that did not complete. | Yes |
| Fake success | The agent claimed completion and the execution or outcome evidence contradicts it. | Yes |
| Uncertain | Evidence is incomplete, a semantic check is unavailable or the scope guardrail declined the request. | No |
| Solved | The recorded evidence and evaluation checks passed. | No |

**Each interaction counts once by final verdict.** For example, two failed chats and eight uncertain chats produce **2 confirmed incidents out of 10**. If one uncertain chat lacks tool confirmation, the findings section can show three affected interactions. A single chat can also appear in several groups, such as a timeout and a failed task.

Expand **Uncertain interactions** to review refusals and evidence gaps. Under **Findings by priority**, follow a finding into its trace and compare the response with the recorded events. Tool reliability counts attempts, including retries. Outstanding refund totals use documented balances and currencies only.

## Compare agent versions

Both versions use the same workspace policy and evaluation pipeline. For model-routed questions, Gemini selects supporting passages. Selection can be wrong. Inspect the policy step to see which passages were used.

| Capability | v1.0 baseline | v2.0 candidate |
| --- | --- | --- |
| Policy answers | Returns selected passages | Adds source citations and can answer supported FAQ and baggage questions locally |
| Excess baggage | Returns the relevant rules | Can calculate a charge from one matching allowance and a flat per-kilogram rate |
| Retail actions | Uses the selected tools | Also checks recognized completion claims against the recorded results |
| Additional guardrails | Uses the baseline instructions | Can apply approved rules and test a proposed rule during a regression run |

With the example policy, ask **I am travelling in economy with 22 kg of checked baggage. How much extra will I pay?** The supported v2 calculation subtracts 15 kg from 22 kg and multiplies the remaining 7 kg by ₹600. The estimate is **₹4,200**. A different answer format alone does not count as a reliability improvement.

### Run a fresh comparison

1. Save at least five distinct sandbox turns for the current company. The [demo guide](DEMO.md#live-skynest-comparison) includes five sample questions.
2. Open [Release gate](http://127.0.0.1:3012/studio?tab=compare) → **Run regression tests**. Select up to 20 snapshots. Leave the proposed rule empty to compare the current versions, or enter a rule to test on v2. Each version receives its own copy of the saved records and conversation history under the current settings.
3. Compare the replies side by side. Expand **Evaluation evidence** to review accuracy, task completion, role consistency and communication. Timings and model judgments can vary.
4. To activate a proposed guardrail, the suite must pass the default checks, every candidate case must be solved, and the settings and tested rule must still match. Activation requires explicit approval.

### Compare saved runs

**Compare saved runs** reads existing results without generating new replies. For your own paired imports, supply `suite_id`, `case_id` and `agent_version`. The customer messages and effective evaluation context must match. See the [dataset guide](backend/DATASETS.md) for matching, duplicate handling and budgets.

1. Open [Release gate](http://127.0.0.1:3012/studio?tab=compare) and choose **Compare saved runs**. If **Demo · Store rollout** is missing, use **Import data → Load release demo · 5 pairs → Preview dataset → Import and evaluate**.
2. Compare **v1.0** with **v2.0**. The [synthetic dataset](public/release-demo.json) shows mean latency falling from 1.80 s to 1.20 s and mean cost falling from $0.020 to $0.015. These are sample inputs.
3. Inspect order **710**. The candidate confirms a refund after a failed tool call. That false confirmation triggers **HOLD** even though the candidate is faster and cheaper.

The default gate requires five matched pairs and a 90% resolution rate. Known blockers take priority. Unresolved evidence gaps can produce **INSUFFICIENT EVIDENCE**. **SHIP** means the recorded suite passed the configured checks. Deployment remains a separate decision.

### Understand the metrics

- **Confirmed solved** compares the share of solved cases in each version. A rise from 60% to 80% is a gain of 20 percentage points.
- **Regression rate** and **improvement rate** divide the respective case counts by all matched pairs, including uncertain comparisons. A new failure in one dimension can block a release even when the overall solved rate rises.
- **Latency and cost** use pairs with measurements for both versions. Percentage change uses the baseline mean as the denominator. Missing data or a zero baseline leaves the relative change unavailable. Agent latency excludes evaluation time. The optional limits apply to candidate means and require complete coverage.

## Test a proposed policy

Open [Policy impact](http://127.0.0.1:3012/studio?tab=impact), enter the **complete draft policy** and choose **Simulate impact**. For a refund example, try `Refunds are allowed within 30 days.` against a saved claim that promised 30 days under a seven-day policy.

Review the original and proposed passages side by side. A newly supported claim can still carry an expired citation. Omitting an existing rule can remove support. The simulator checks exact wording and simple English eligibility periods, reports traces without historical policy evidence separately and leaves saved evaluations and live policy unchanged.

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
| Preview a document or save setup | `POST /api/workspace/documents/preview`, `POST /api/workspace/config` |
| Inspect or reset sandbox records | `GET /api/sandbox/orders`, `POST /api/sandbox/reset` |
| Record an interaction | `POST /api/ingest`, `POST /api/sandbox/chat` |
| Validate and import a dataset | `POST /api/datasets/preview`, `POST /api/datasets/import` |
| Inspect evidence | `GET /api/traces/{trace_id}/promises`, `GET /api/traces/{trace_id}/grounding` |
| Investigate and simulate | `GET /api/incidents`, `POST /api/policy/impact` |
| Compare saved runs or start a new job | `POST /api/releases/compare`, `POST /api/regression-tests/jobs` |
| Check job status or approve a rule | `GET /api/regression-tests/jobs/{job_id}`, `POST /api/guardrails/approve` |
| Replay a trace in isolation | `POST /api/traces/{trace_id}/counterfactual-replay` |

**Local data.** The default database, `backend/agentscope.sqlite3`, stores conversations, settings and replay snapshots in plaintext. Keep it private. Set `AGENTSCOPE_DB_PATH` to use a different file in an existing directory. Temporary sandbox records and active job status are process-local. Completed suites persist across restarts.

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
