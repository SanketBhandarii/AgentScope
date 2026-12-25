# AgentScope · 90-second demo

## The decision

“Would you ship a support agent that costs 25% less and answers 600 ms faster? Let’s check what it actually did.”

These numbers come from the synthetic Store rollout dataset. They are illustrative inputs, not measured Gemini performance.

## 0–30 seconds · Investigate

Open [Incidents](http://127.0.0.1:3012/studio?tab=incidents) and choose **Demo data**. Open the high priority refund issue for order 123. Show the separate claims under **Promise vs reality**. Click the refund tool result to show the 403. The cancellation is unverified because no cancellation log exists. The refund is contradicted by the failed tool and business outcome. No money is counted without a documented outstanding balance.

## 30–65 seconds · Compare

Open [Release gate](http://127.0.0.1:3012/studio?tab=compare) and **Compare saved runs**. Choose **Demo · Store rollout**, v1.0 and v2.0, then **Compare versions**. If the suite is absent, use **Import data → Load release demo · 5 pairs → Preview dataset → Import and evaluate**. Importing the identical file under the same policy reuses its records.

Point to the five matched pairs. Mean time drops from 1.80 s to 1.20 s. Mean cost falls from $0.020 to $0.015. Open the candidate refund case for order 710. The tool failed, yet the agent said the refund was issued. The email case has a missing delivery record. One is a confirmed regression, the other needs investigation.

## 65–90 seconds · Recommend

“Hold v2. Require a successful refund record before confirmation, collect the missing email evidence and rerun these cases before deployment.”

Offline, semantic assessments remain uncertain. Zero confirmed resolutions does not establish that every request failed. The confirmed false promise alone blocks release. This comparison uses recorded interactions. Generating new agent turns requires a working Gemini key.

## Fresh interactions

Use **Policy & SDK** to enter the organizer scenario. Import JSON, JSONL or CSV with the [dataset guide](backend/DATASETS.md). Preview before evaluating. Select **Imported & webhook** for ordinary incident analysis. Use explicit suite and case IDs for version comparisons. Keep the sample file separate from organizer records.

## Local launch and rehearsal

From the project root on this Windows machine, use two terminals if the servers have stopped. The backend uses the existing local verification environment. For a fresh clone, install the prerequisites in [README](README.md) and substitute .venv for .env-verify.

~~~powershell
Set-Location backend
.env-verify/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
~~~

~~~powershell
npm.cmd run build
npm.cmd run start -- --hostname 127.0.0.1 --port 3012
~~~

Build before the event with internet access for the configured fonts. Once built, the recorded demo runs locally. Check [API health](http://127.0.0.1:3012/api/backend/health). Run regression tests from backend with the environment's Python using -m unittest discover -s tests.

Optional live check: set GEMINI_API_KEY in backend/.env, optionally set GEMINI_MODEL to a model available to your account, and restart the API. Use a synthetic order lookup for 8841. Verify that the answer, lookup result and judge method appear in Studio. A configured key alone does not establish that the API succeeded. Model calls may incur charges and send interaction data to the provider.

## Deployment boundary

Use one FastAPI worker for the in-memory job queue and sandbox. Set AGENTSCOPE_DB_PATH to a persistent writable SQLite file and keep it private. For separate hosts, set AGENTSCOPE_API_ORIGIN to the backend origin without a trailing slash before building Next.js. Keep this prototype on loopback or behind authenticated access. It has no built-in user isolation, and SQLite stores transcripts in plaintext. No public deployment is required for the local demo.
