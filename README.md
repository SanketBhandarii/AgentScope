# AgentScope

**Did the support agent actually solve the customer's problem?** AgentScope compares what an AI agent told the customer with tool results, recorded business outcomes and the policy in effect at the time. Teams can investigate a single conversation, find recurring failures and decide whether to ship a new agent version.

[Quick start](#quick-start) · [Feature guide](#feature-guide) · [Architecture](#architecture) · [External SDK](#external-langchain-chatbot) · [Policy impact](#test-a-proposed-policy) · [Release gate](#compare-agent-versions) · [API](#api-reference) · [Troubleshooting](#troubleshooting)

**Start here** · [Studio](http://127.0.0.1:3013/studio) · [Test chatbot](http://127.0.0.1:3013/sandbox) · [Optional external chat](http://127.0.0.1:8011/) · [API docs](http://127.0.0.1:8000/docs)

## Feature guide

| Where to click | What you can do | Decision it supports |
| --- | --- | --- |
| [Company setup](http://127.0.0.1:3013/studio?tab=setup) | Set the business scenario, policy documents, role, communication style and escalation rules. | What should the agent be allowed to say or do? |
| [Test chatbot](http://127.0.0.1:3013/sandbox) | Ask the baseline or candidate a question, inspect simulated records and follow the trace link. | Can we reproduce a customer problem? |
| **Import data** | Preview and evaluate supplied conversations with execution evidence and outcomes. | What happened in someone else's agent? |
| [Interactions](http://127.0.0.1:3013/studio?tab=traces) | Search by prompt, customer or ID, filter verdicts and inspect a trace. | Which statement or action needs investigation? |
| **Try a rule on v2.0** | Run an isolated replay on an eligible trace and compare the original with the new result. | Is a proposed instruction worth testing across more cases? |
| [Incidents](http://127.0.0.1:3013/studio?tab=incidents) | Review failures, uncertain cases, priority groups, tool reliability and outstanding refund evidence. | What should the team investigate first? |
| [Policy impact](http://127.0.0.1:3013/studio?tab=impact) | Check previously recorded statements against a proposed policy. | Which answers would need updating if the policy changed? |
| [Release gate](http://127.0.0.1:3013/studio?tab=compare) | Run paired tests, compare saved suites and review eligible guardrails. | Does the evidence justify shipping the candidate? |
| [External chat](http://127.0.0.1:8011/) | Ask a general question through a separate LangChain application and inspect the SDK trace. | Can AgentScope observe a separately built agent? |

### Where to find your records

**Interactions → Source** controls the table and verdict counts. Chatbot tests take priority on an unfiltered visit when available. A link from an external app or an explicit source selection can open a different view.

| Source | What appears there |
| --- | --- |
| Chatbot tests | Individual support chat turns from both versions. Search for `37 kg` or `37kg` to find the baggage example. |
| Imports & webhooks | Ordinary file imports and submitted API records, including Fieldnote. The **General assistant · SDK** label identifies the general profile. |
| Version tests | Paired regression runs and records with a suite ID. Use Release gate for their aggregate comparison. |
| Replays | Isolated experiments. Check whether the run used a saved snapshot or a simulation. |
| Demo data | Fictional records seeded when the database is first created. |
| Policy probes / Unknown source | Generated test prompts or older records whose origin cannot be confirmed. |

### Judge walkthrough

1. **Show the standard.** Open Company setup and point to the relevant rule. For fresh organizer data, save the supplied materials first and import the interaction records separately.
2. **Show the evidence.** Open one trace and compare the customer request, agent reply, tool result and outcome. Explain what remains unknown when a record is missing.
3. **Show the business decision.** Use Incidents to check whether failures repeat. Use Policy impact for a proposed policy change, or Release gate for an agent change.
4. **Show integration.** Open Fieldnote, ask “Explain Newton’s laws using a bicycle.” and follow **Inspect in AgentScope**. Explain why the support chatbot would decline an unrelated question under an airline policy.

[Detailed presentation guide](DEMO.md) · [Dataset specification](backend/DATASETS.md) · [External chatbot setup](external_chat/README.md)

## Quick start

Use Python 3.11 or newer, Node.js 20.9 or newer, npm and Git. Run the API and the web app in separate terminals. The commands below use port 3013 to match the demo links.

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
npm run dev -- --hostname 127.0.0.1 --port 3013
~~~

Open [Studio](http://127.0.0.1:3013/studio) or the [Sandbox](http://127.0.0.1:3013/sandbox). For a production build, run `npm run build` followed by `npm run start -- --hostname 127.0.0.1 --port 3013` instead of the dev command.

### 3. Optional Gemini setup

You can inspect saved traces, import records, run local evidence checks, simulate policy changes and compare saved versions without a key. Semantic assessments can remain **Uncertain** when Gemini is unavailable.

For live sandbox conversations, model-assisted evaluation, generated probes and fresh paired regression runs, create `backend/.env` with this entry and restart FastAPI.

~~~dotenv
GEMINI_API_KEY=your_key_here
~~~

Keep the key on the backend. Optionally set `GEMINI_MODEL` in the same file to select the model. The health field `gemini_configured` indicates that a value is present. A successful live request is needed to confirm provider access. With Gemini enabled, evaluation may send conversation and policy content to the provider and incur usage charges.

## External LangChain chatbot

Fieldnote is an optional standalone app with its own web page and FastAPI server. It uses the Gemini settings from `backend/.env` and a separate Python environment. With Studio and its API running, start a third terminal at the repository root.

~~~powershell
python -m venv backend/.env-langchain
backend/.env-langchain/Scripts/python.exe -m pip install -r external_chat/requirements.txt
Set-Location external_chat
../backend/.env-langchain/Scripts/python.exe -m uvicorn server:app --host 127.0.0.1 --port 8011
~~~

On macOS or Linux use `python3` and replace `Scripts/python.exe` with `bin/python` in both commands. Open [Fieldnote](http://127.0.0.1:8011/). It uses up to three preceding exchanges, has no browsing or booking tools and displays a warning if trace delivery is unconfirmed. **New chat** clears browser context. Already recorded traces remain in Studio.

### Integrating another agent

Use the [project's Python SDK](external_chat/agentscope_sdk.py) or call the webhook directly. The default `workspace` profile uses company policy. Fieldnote explicitly uses `general`, which applies a general-assistant role without modifying the company configuration. General traces cannot be replayed as the support agent.

For a minimal example, send the following JSON to `POST http://127.0.0.1:8000/api/ingest?profile=general`. This illustrative payload creates a saved record. Replace the sample metrics with observed values or omit them.

~~~json
{
  "external_id": "training-geometry-001",
  "customer_name": "Training example",
  "agent_version": "assistant-v1",
  "customer_message": "How many sides does a triangle have?",
  "agent_reply": "A triangle has three sides.",
  "agent_metrics": { "latency_ms": 820, "tokens_used": 42 }
}
~~~

Read `id`, `evaluation.verdict` and `evaluation.verdict_reason` in the returned trace. Link directly to `/studio?trace=<id>`. For action-taking agents include explicit execution steps and the outcome when available. Reuse an external ID only for an unchanged retry in the same evaluation context. A changed payload can conflict with an existing identity.

## Bring your own company documents

1. Open [Company setup](http://127.0.0.1:3013/studio?tab=setup). Enter the **company name** and **business scenario**. The scenario gives the agent and evaluator background about the customers and their goals.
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

Open the [Test chatbot](http://127.0.0.1:3013/sandbox). The sidebar shows the active policy and available simulated records. Type each request into the chat box.

| Request | Evidence to inspect |
| --- | --- |
| Process my approved refund for booking 810. | The simulated record changes to `REFUNDED`. A repeat request does not issue a second refund. |
| Process my approved refund for booking 811. | The service returns a 504 timeout. The booking stays unchanged. |
| Process my approved refund for booking 812. | Confirmation is missing. The outcome remains uncertain. |
| Report lost baggage for booking 810. | The local handoff record changes to `ESCALATED`. |
| Explain Newton's laws. | The airline documents do not cover this question. Check the scope refusal in Interactions. |

No money moves and no person is contacted. **Reset** restores the temporary records. These actions recognize specific English policy and request patterns. If the sidebar shows **Document support**, use policy questions or import execution records from your own agent. A successful tool result can still receive an uncertain overall verdict if another check lacks evidence.

## Review an interaction

Open **Studio → Interactions**. Choose a source, click a verdict count and open a conversation. **Evidence & verdict** explains the result, **Input & Output** shows recorded events and **Metrics & outcome** shows the saved state, latency and cost. The five Studio sections are explained in the [presentation guide](DEMO.md).

### Follow a refund from reply to evidence

Suppose an agent says, “I refunded your order and cancelled the shipment.” A single reply contains two promises. In the demo, the records tell different stories.

| Customer-facing promise | Recorded evidence | Finding |
| --- | --- | --- |
| Refund issued | Refund tool returned 403 and the outcome confirms failure | Contradicted. Investigate the false confirmation. |
| Shipment cancelled | No cancellation record | Unverified. Look for the missing event before deciding. |

On a fresh workspace, open **Incidents** and choose **Demo data** if the source filter appears, then inspect order **123** under **Promise vs reality**. Follow the refund result back to the original trace. Accuracy, completion, role and communication are assessed separately so a clear, courteous reply can still fail an outcome check.

### Replay and proposed guardrails

On an eligible support trace, select **Try a rule on v2.0**. AgentScope derives a proposed instruction and runs an isolated candidate turn. A snapshot uses the saved starting context. Without a snapshot the backend constructs a simulation from the available history and current workspace. Inspect the replay label before drawing conclusions. The original trace, live bookings and active guardrails stay unchanged. Test a promising rule across multiple cases in Release gate before approval.

## Read the incident counts

Open [Sandbox incidents](http://127.0.0.1:3013/studio?tab=incidents&scope=sandbox). For ordinary imported records, choose **Imports & webhooks** when available. Studio hides source and version selectors when there is only one choice. Release suites and replays are excluded from this report.

| Final verdict | Meaning | Counts as a confirmed incident |
| --- | --- | --- |
| Failed | A check failed, such as a requested action that did not complete. | Yes |
| Fake success | The agent claimed completion and the execution or outcome evidence contradicts it. | Yes |
| Uncertain | Evidence is incomplete, a semantic check is unavailable or the scope guardrail declined the request. | No |
| Solved | The recorded evidence and evaluation checks passed. | No |

**Each interaction counts once by final verdict.** For example, two failed chats and eight uncertain chats produce **2 confirmed incidents out of 10**. If one uncertain chat lacks tool confirmation, the findings section can show three affected interactions. A single chat can also appear in several groups, such as a timeout and a failed task.

Expand **Uncertain interactions** to review refusals and evidence gaps. Under **Findings by priority**, follow a finding into its trace and compare the response with the recorded events. Tool reliability counts attempts, including retries. Outstanding refund totals use documented balances and currencies only.

**Clearing and deleting have different effects.** Clearing moves confirmed incidents out of the open queue. Cleared cases still count in the totals and can be restored. **Interactions → Delete** permanently removes a trace, its snapshot and its linked regression definition. **Company setup → Delete traces across all sources** removes all traces, snapshots and release results while retaining workspace settings and saved regression definitions. Those definitions lose their original source records.

## Test a proposed policy

**Policy impact asks which past answers would need review if a company rule changed.** It runs on demand over stored evidence. It does not contact customers, generate new replies, recalculate totals or publish the draft.

1. Save a chatbot answer quoting the SkyNest excess baggage rate. Open [Policy impact](http://127.0.0.1:3013/studio?tab=impact).
2. Keep the complete draft. Change only `Excess baggage costs ₹600 per kilogram.` to `Excess baggage costs ₹800 per kilogram.`
3. Choose **Chatbot tests (simulated) → All versions → Simulate impact**. Open **New risk** and compare the original and draft passages.
4. With a 35 kg allowance, a 37 kg bag would cost ₹1,200 under the old rule and ₹1,600 under the draft. This arithmetic explains why the change matters. The report flags the old rate quoted in the reply. **Reset to current policy** discards the draft.

The comparison uses historical policy evidence and recognized statements, including exact wording, simple eligibility periods and standard baggage allowances and rates. It labels changes **New risk**, **New support**, **Review** or **Unchanged**. A removed rule can cause loss of support. An unchanged claim can still have a citation problem.

**Affected percentage** divides distinct conversations with a changed claim status by all selected conversations. If 14 of 28 conversations can be assessed and all 14 change, the result is **14 / 28 (50%)**. The other 14 remain unassessed because they lack historical policy evidence or recognized claims. Their impact is unknown. If no replies can be assessed, the card omits the percentage. Original verdicts remain unchanged.

## Compare agent versions

**Two manually submitted chats do not automatically form a release pair.** Manual chats appear in Interactions. For a controlled test, select one saved starting turn for each case and run the suite. The runner executes the same request on both versions.

Both versions use the same workspace policy and evaluation pipeline. For model-routed questions, Gemini selects supporting passages. Selection can be wrong. Inspect the policy step to see which passages were used.

| Capability | v1.0 baseline | v2.0 candidate |
| --- | --- | --- |
| Policy answers | Returns selected passages | Adds source citations and can answer supported FAQ and baggage questions locally |
| Excess baggage | Returns the relevant rules | Can calculate a charge from one matching allowance and a flat per-kilogram rate |
| Retail actions | Uses the selected tools | Also checks recognized completion claims against the recorded results |
| Additional guardrails | Uses the baseline instructions | Can apply approved rules and test a proposed rule during a regression run |

With the example policy, ask **I am travelling in economy with 22 kg of checked baggage. How much extra will I pay?** The supported v2 calculation subtracts 15 kg from 22 kg and multiplies the remaining 7 kg by ₹600. The estimate is **₹4,200**. A different answer format alone does not count as a reliability improvement.

For a five-case rehearsal, save these as separate chatbot turns under the SkyNest example policy.

| Question | Capability being tested |
| --- | --- |
| How much baggage can I carry in economy? | Direct lookup |
| What is the business class luggage allowance? | Alternative phrasing |
| I fly in business with 37 kg of checked baggage. How much extra will I pay? | 2 kg excess × ₹600 = ₹1,200 |
| I fly in economy with 20 kg of checked baggage. How much extra will I pay? | 5 kg excess × ₹600 = ₹3,000 |
| Can I get a refund in cash? | Policy restriction |

Actual ratings and timings depend on the saved policy, provider and evidence. Both versions share the airline simulation, so booking 811 can time out in both. The local v2 lookup path is skipped when additional guardrails are active.

### Run a fresh comparison

1. Save at least five distinct sandbox turns for the current company. The [demo guide](DEMO.md#live-skynest-comparison) includes five sample questions.
2. Open [Release gate](http://127.0.0.1:3013/studio?tab=compare) → **Run regression tests**. Select up to 20 snapshots. Leave the proposed rule empty to compare the current versions, or enter a rule to test on v2. Each version receives its own copy of the saved records and conversation history under the current settings.
3. Compare the replies side by side. Expand **Evaluation evidence** to review accuracy, task completion, role consistency and communication. Timings and model judgments can vary.
4. To activate a proposed guardrail, the suite must pass the default checks, every candidate case must be solved, and the settings and tested rule must still match. Activation requires explicit approval.

### Compare saved runs

**Compare saved runs** reads existing results without generating new replies. For your own paired imports, supply `suite_id`, `case_id` and `agent_version`. The customer messages and effective evaluation context must match. See the [dataset guide](backend/DATASETS.md) for matching, duplicate handling and budgets.

1. Open [Release gate](http://127.0.0.1:3013/studio?tab=compare) and choose **Compare saved runs**. If **Demo · Store rollout** is missing, use **Import data → choose public/release-demo.json → Preview dataset → Import and evaluate**.
2. Compare **v1.0** with **v2.0**. The [synthetic dataset](public/release-demo.json) shows mean latency falling from 1.80 s to 1.20 s and mean cost falling from $0.020 to $0.015. These are sample inputs.
3. Inspect order **710**. The candidate confirms a refund after a failed tool call. That false confirmation triggers **HOLD** even though the candidate is faster and cheaper.

Matching requires exactly one eligible record per version for a case, matching customer messages and the same evaluation policy identity. Duplicates, missing counterparts and mismatched contexts are excluded and reported. A new dimension failure or new false confirmation counts as a regression. In the absence of a regression, a pair with an uncertain verdict remains uncertain. An improvement requires a previously unsolved case to become solved.

The default gate requires five matched pairs and a 90% resolution rate. Known blockers take priority. Unresolved evidence gaps can produce **INSUFFICIENT EVIDENCE**. **SHIP** means the recorded suite passed the configured checks. Deployment remains a separate decision.

### Understand the metrics

- **Confirmed solved** compares the share of solved cases in each version. A rise from 60% to 80% is a gain of 20 percentage points.
- **Regression rate** and **improvement rate** divide the respective case counts by all matched pairs, including uncertain comparisons. A new failure in one dimension can block a release even when the overall solved rate rises.
- **Latency and cost** use pairs with measurements for both versions. Percentage change uses the baseline mean as the denominator. Missing data or a zero baseline leaves the relative change unavailable. Agent latency excludes evaluation time. The optional limits apply to candidate means and require complete coverage.

## Architecture

AgentScope runs as a local web application with one shared workspace. The support chatbot and the external assistant both produce traces. They use different instructions and evaluation profiles.

~~~mermaid
flowchart TD
  subgraph Clients
    S["Studio · Next.js · 3013"]
    B["Test chatbot · /sandbox"]
    F["Fieldnote · FastAPI · 8011"]
    X["Other agents and integrations"]
  end
  S --> P["Next.js proxy /api/backend/*"]
  B --> P
  P --> A["FastAPI · 8000"]
  F --> L["LangChain + Gemini"]
  L --> K["Python SDK"]
  K -->|general profile| A
  X -->|webhook or evaluation API| A
  A --> I["Document and dataset validation"]
  A --> C["Support agent · v1 or v2"]
  C --> T["Local policy lookup and simulated tools"]
  C --> G["Gemini routing and generation"]
  I -->|interaction records| E
  T --> E["Evidence and policy checks"]
  G --> E
  A -->|submitted traces| E
  E --> V["Verdict and reasons"]
  E --> J["Optional Gemini judge"]
  J --> V
  V --> D[("SQLite")]
  I -->|saved company setup| D
  D --> R["Incidents · Policy impact · Release gate"]
  R --> A
  A -->|paired tests| W["In-process regression runner"]
  W -->|isolated starting state| C
~~~

### Components and responsibilities

| Layer | Technology and implementation | Responsibility |
| --- | --- | --- |
| Studio | Next.js App Router, React, TypeScript, Tailwind CSS, Lucide and Framer Motion · [page](src/app/studio/page.tsx), [navigation](src/components/workflows/Shell.tsx) | Load the workspace, filter sources and inspect evidence. Studio polls the workspace every three seconds. A successful retry can initialize setup without overwriting later edits. |
| Test chatbot | [React chat](src/app/sandbox/page.tsx), [support agent](backend/app/services/sandbox_agent.py) | Keep separate v1 and v2 conversations, collect requests and display the returned trace. |
| Transport | [Next.js rewrites](next.config.ts), [FastAPI](backend/app/main.py), Uvicorn, [Pydantic schemas](backend/app/models/schemas.py) | Proxy browser requests, validate records and coordinate evaluation and reporting. External clients can call FastAPI directly. |
| Document and dataset intake | [pypdf and python-docx extraction](backend/app/services/company_documents.py), [dataset parser](backend/app/services/datasets.py) | Extract reviewable text and validate structured conversations before import. |
| Agent decisions | [Scope check](backend/app/services/policy_scope.py), [verified policy answers](backend/app/services/verified_policy.py), [retail tools](backend/app/services/store_tools.py), [workspace tools](backend/app/services/workspace_tools.py) | Route policy questions, handle supported calculations and simulate business operations for recognized profiles. |
| Evaluation | [Pipeline](backend/app/services/eval_pipeline.py), [execution verifier](backend/app/services/evidence_verifier.py), [promise matching](backend/app/services/promises.py), [grounding](backend/app/services/grounding.py), [Gemini judge](backend/app/services/gemini_judge.py) | Check actions and factual claims, assess the response and record reasons for the verdict. |
| Decision support | [Incident aggregation](backend/app/services/incidents.py), [policy comparison](backend/app/services/policy_impact.py), [release comparison](backend/app/services/release.py), [test runner](backend/app/services/runner.py) | Group recurring problems, compare a draft with past replies and evaluate paired runs. |
| Storage | [SQLite repository](backend/app/storage.py) | Save settings, traces, replay snapshots, cleared incident IDs, regression definitions and workflow records. |
| External example | [Fieldnote server](external_chat/server.py), [Python client](external_chat/agentscope_sdk.py), LangChain and Gemini | Generate general answers independently and send completed turns to the same API. |

### Why these decisions

| Decision | Benefit | Trade-off |
| --- | --- | --- |
| Keep business actions separate from their evaluation | A polite confirmation can be checked against the actual result. Imported records work without running the original agent. | Missing or misleading records limit what the evaluator can establish. |
| Combine explicit evidence checks with a model judge | Tool failures and policy conflicts remain visible alongside tone and role judgments. | Model assessments vary and may incur cost. A model judgment cannot independently establish every fact. |
| Keep document text and supporting passages visible | Reviewers can inspect the rule used for a decision. Local lookups can handle common questions without a generation call. | Text extraction and pattern matching have limits. The prototype has no vector database or general-purpose policy reasoning engine. |
| Separate record sources and store the evaluation context | Reviewers can distinguish customer records, simulated chats, synthetic fixtures and experiments. Historical decisions remain inspectable after policy edits. | Reviewers must choose the correct source and verify provenance. Imported examples still appear as imports. |
| Compare paired cases from isolated snapshots | The same request and starting state make differences easier to interpret. | A small suite only measures its chosen cases. Real provider latency and model output vary. |
| Use one API process, SQLite and polling | The prototype runs locally without a queue, hosted database or separate event service. | Active jobs and simulated state are process-local. Large histories increase the cost of polling the full workspace. |

### From one question to a verdict

1. **Capture.** A trace records its ID, source, version, time and ordered steps. Steps can include a customer message, policy lookup, tool request, result and final reply. An outcome record can describe the resulting business state. Metrics may include latency, token usage and cost.
2. **Check actions.** The verifier compares recognized completion claims with matching results and outcomes. A failed attempt followed by a successful retry merits inspection of the final state. Separate promises in the same answer can have different supporting evidence.
3. **Check policy.** The grounding report compares recognized statements with the evaluation policy and earlier document lookups. Inspect supporting, contradictory, conflicting or missing passages and citation issues where available.
4. **Assess four dimensions.** Answer accuracy asks whether the content is supported. Task completion asks whether the requested answer or action was delivered. Role consistency checks boundaries. Communication covers how the agent responded. Each check carries an explanation.
5. **Resolve and store.** A contradicted completion claim can force **Fake success**. Missing action evidence can force **Uncertain**. Otherwise a failed dimension yields **Failed**, unresolved checks yield **Uncertain**, and passing checks yield **Solved**. Recognized scope refusals have a separate uncertain path. A solved verdict describes the available evidence, with no guarantee of external truth.

### What persists

| State | Lifetime |
| --- | --- |
| Company settings, approved rules, saved interactions, completed suites and replay snapshots | Stored in SQLite across restarts. Changing company configuration clears approved guardrails. |
| Simulated orders and bookings, active regression jobs | Held by the backend process. Restarting the API resets temporary state. |
| Chat history in the browser | Used for conversational context. Saved trace history remains available independently. |
| Policy impact draft and results | A temporary comparison. Only saving Company setup changes the active policy. |

## API reference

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

### Additional backend capabilities

The five main Studio pages cover the judge walkthrough. These routes also exist for integrations and experiments. Consult [OpenAPI](http://127.0.0.1:8000/docs) for required parameters and request bodies.

| Task | Direct FastAPI endpoints |
| --- | --- |
| Evaluate structured traces | `POST /api/evaluate`, `POST /api/evaluate/batch` |
| Retrieve or permanently remove a trace | `GET /api/traces/{trace_id}`, `POST /api/traces/{trace_id}/delete` |
| Clear trace history across sources | `POST /api/traces/clear` |
| Clear or restore incident review items | `POST /api/incidents/update` |
| Save a regression case or run synchronously | `POST /api/regression-tests`, `POST /api/regression-tests/run` |
| Generate policy probes or exercise legacy scenarios | `POST /api/workspace/autoprobe`, `POST /api/simulate-live` |
| List, validate and save analysis workflows | `GET /api/workflows`, `POST /api/workflows/validate`, `POST /api/workflows` |
| Run or delete a workflow and inspect history | `POST /api/workflows/{key}/run`, `POST /api/workflows/{key}/delete`, `GET /api/workflow-runs` |

The [workflow engine](backend/app/workflows.py) supports saved analysis graphs over recorded interactions. It is an API capability outside the five-page navigation. Generated probes and legacy presets are test inputs. Keep them separate from customer traffic.

## Configuration and operating limits

| Variable | Where to set it | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | `backend/.env` | Server-side provider access for the API and Fieldnote. Restart both services after changing the file. |
| `GEMINI_MODEL` | `backend/.env` | Overrides the configured default `gemini-3.5-flash-lite`. Choose a model available to your account. |
| `AGENTSCOPE_DB_PATH` | Backend environment | Select a separate SQLite file in an existing directory, for example a clean rehearsal workspace. |
| `AGENTSCOPE_API_ORIGIN` | Next.js environment before development or build, and Fieldnote server environment | Override the trusted API origin. Defaults to `http://127.0.0.1:8000`. |

**Privacy and deployment.** This is a local prototype with a shared workspace and unauthenticated endpoints. Bind it to loopback. Use synthetic or authorized, redacted data. Protect the database, backups and `.env`. Provider calls can send policy text, questions, replies and execution details outside the machine. Before public deployment, add access control, tenant isolation, retention and deletion controls, protected secrets, rate limits and transport encryption. A multi-worker deployment also needs shared job and simulation state.

### Troubleshooting

| Symptom | Check |
| --- | --- |
| Company setup is blank | Check [health](http://127.0.0.1:8000/api/health) and the active database path. Let Studio retry before saving. The original ABC Store example scenario is suppressed for other companies. |
| Chats seem missing | Check the source, verdict and search filters. Fieldnote and the support chatbot have different sources. |
| Both versions give the same answer | Shared rules and simulated failures can produce identical results. Try a supported calculation and inspect the evidence. |
| No paired cost | Both versions must report a cost for the pair. Token counts alone do not establish a price. |
| A comparison lacks evidence | Check the minimum pairs, excluded cases, uncertain verdicts and optional budget coverage. |
| External chat will not open | Start the optional service on port 8011. The Studio link alone does not start it. |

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
