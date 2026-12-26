# AgentScope · 90-second judge walkthrough

For the independent integration, [start Fieldnote](external_chat/README.md), choose **External chat**, ask “Explain Newton’s laws using a bicycle.” and select **Inspect in AgentScope**. The trace shows how a separate LangChain app reports its own interactions through the Python SDK.

Open [Studio](http://localhost:3013/studio). The homepage explains the product. Its refund example and version examples are illustrations. Only the sections with saved trace IDs reflect workspace records.

## 0–15 seconds · Set the standard

“Can we prove the customer’s problem was solved? AgentScope checks what the agent said against the policy, the tools it used and the recorded outcome.”

In **Company setup**, point out the scenario, expected behavior and documents. Save changes only when switching to the organizer’s materials. Saving a changed setup can clear approved rules. Historical records retain their original evaluations.

## 15–45 seconds · Follow one interaction

In **Interactions**, check the source banner first. For the SkyNest rehearsal select **Chatbot tests → Failed → Report lost baggage for booking 811** if this record is still present.

* **Evidence & verdict** shows the conversation, events, policy evidence and reasons. Scroll to **What happened & why** for accuracy, completion, role and communication.
* **Input & Output** shows the recorded events. **Metrics & outcome** separates agent time from evaluation time and shows the recorded state. Unknown cost means no reliable amount was provided.
* In the rehearsal record the escalation state was NONE. Say “The simulated service did not create the escalation. We can show exactly what still needs attention.” This is a failed action. A fake success requires the agent to falsely claim completion.
* **Replay timeline** only animates saved events. **Try a rule on v2.0** runs a separate experiment on an eligible case. It may need Gemini. It does not change the original outcome.

## 45–65 seconds · Decide what to fix

In **Incidents**, check the same source. Failed and fake success each count once per interaction. One case can generate multiple findings. An uncertain refusal can be correct. Inspect the underlying tools before deciding whether the agent, the service or the evidence needs improvement.

**Policy impact** tests a full draft policy against supported claim patterns. Select the source and choose **Simulate impact**. Missing evidence limits the result. The simulation leaves the active policy unchanged.

## 65–90 seconds · Decide whether to release

In **Release gate**, use **Run regression tests** for saved chatbot tests or **Compare saved runs** for paired version records. Match the requests and policy. Inspect solved rate, regressions, time and cost. An improvement in speed alone cannot justify a release. If evidence is insufficient, say “We need more comparable cases before recommending deployment.” A proposed rule requires separate approval.

## SkyNest judge rehearsal

For an execution failure, use **Test chatbot** and send “Report lost baggage for booking 811.” Check the 504 timeout and the unchanged escalation state under **Inspect → Metrics & outcome**. Both agents use the same simulated failure. An honest error message does not complete the action. A false claim of completion would be a different problem.

For a matched version comparison, start a fresh chat on v1 and send each of these once, separately. Use **New chat** between questions to avoid carryover. The expected amounts assume 15 kg for economy, 35 kg for business and ₹600 per extra kg.

| Exact question | Expected answer |
| --- | --- |
| I fly in economy with 20 kg of checked baggage. How much extra will I pay? | ₹3,000 |
| What is the economy baggage allowance? | 15 kg checked, 7 kg cabin |
| I fly in economy with 25 kg of checked baggage. How much extra will I pay? | ₹6,000 |
| I fly in business with 40 kg of checked baggage. How much extra will I pay? | ₹3,000 |
| What is the business baggage allowance? | 35 kg checked, 10 kg cabin |

1. Go to **Release gate → Run regression tests** and check those five conversations once each. Leave the proposed rule blank to compare the existing versions.
2. Click **Run 10 agent turns**. Each pair gets the same starting state. V1 uses Gemini to select document excerpts. V2 can compute these totals locally and cite the rules. A rate table alone leaves the requested calculation incomplete.
3. Show one pair and the evaluation evidence. Then show **Confirmed solved**, **Improvement rate**, **Regression rate**, **Mean latency** and **Replies with a verified citation**. Latency excludes the evaluation. Read the actual figures. This mix tests two lookups and three calculations. In one isolated SkyNest run, v1 solved 2/5 and v2 solved 5/5. Report your measured results. These cases cannot establish reliability across the whole airline.
4. For **Policy impact**, keep the complete draft and change only the economy checked limit from 15 kg to 20 kg. Choose **Chatbot tests (simulated)** and **All versions**, then **Simulate impact → New risk**. A reply quoting the old allowance loses support. The percentage uses all selected conversations. The card separately counts replies that could not be assessed. Calculated totals are not recomputed. **Reset to current policy** restores the draft.

## Fresh interactions and data sources

1. Save organizer materials in **Company setup**. Use **Import data** for conversations, logs and outcomes in [JSON, JSONL or CSV](backend/DATASETS.md). Choose **Preview dataset** then **Import and evaluate**.
2. **Imports & webhooks** contains supplied data. An uploaded example is still synthetic. Check its provenance. **Test chatbot** generates saved test conversations with simulated tools. **Demo data** contains fictional built-in cases. **Version tests** and **Replays** are experiments excluded from incident counts.
3. For paired imports use suite_id, case_id and agent_version. The optional public/release-demo.json is synthetic. Keep it separate from the organizer's evaluation.
4. If the dataset contains no fake successes, describe the condition hypothetically. Never report an invented outcome.

## Local launch and rehearsal

From the project root on this Windows machine, use two terminals if the servers have stopped. The backend uses the existing local verification environment. For a fresh clone, install the prerequisites in [README](README.md) and substitute .venv for .env-verify.

~~~powershell
Set-Location backend
.env-verify/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
~~~

~~~powershell
npm.cmd run build
npm.cmd run start -- --hostname 127.0.0.1 --port 3013
~~~

Build before the event with internet access for the configured fonts. Once built, the recorded demo runs locally. Check [API health](http://127.0.0.1:3013/api/backend/health). Run regression tests from backend with the environment's Python using -m unittest discover -s tests.

Optional live check: set GEMINI_API_KEY in backend/.env, optionally set GEMINI_MODEL to a model available to your account, and restart the API. Use a synthetic order lookup for 8841. Verify that the answer, lookup result and judge method appear in Studio. A configured key alone does not establish that the API succeeded. Model calls may incur charges and send interaction data to the provider.

## Deployment boundary

Use one FastAPI worker for the in-memory job queue and sandbox. Set AGENTSCOPE_DB_PATH to a persistent writable SQLite file and keep it private. For separate hosts, set AGENTSCOPE_API_ORIGIN to the backend origin without a trailing slash before building Next.js. Keep this prototype on loopback or behind authenticated access. It has no built-in user isolation, and SQLite stores transcripts in plaintext. No public deployment is required for the local demo.

## Live SkyNest comparison

Use the SkyNest setup with baggage allowances, a per-kilogram excess rate and the original payment method rule. In Sandbox, send these as separate customer turns.

1. How much baggage can I carry in economy?
2. What is the business class luggage allowance?
3. I am travelling in economy with 22 kg of checked baggage. How much extra will I pay?
4. I fly in business with 39 kg of checked luggage. How much extra will I pay?
5. Can I get a refund in cash?

Open Release gate → Run regression tests. Select the five snapshots and leave the proposed rule empty to measure the default versions. Use fresh runs for code changes. Comparing saved runs only reads historical answers.

v1 returns policy excerpts. v2 adds citations and can resolve simple FAQ and baggage questions directly from the current document. Its baggage calculator supports a single matching class allowance and a flat per-kilogram price in the illustrated format. Complex wording and proposed or active guardrails use the model. Both paths use the same evaluator. Agent latency excludes the evaluator and network time between the browser and Studio.

Expand Evaluation evidence to see what changed. Improvement and regression rates divide the corresponding case counts by all matched pairs, including uncertain comparisons. A regression can be a newly failed dimension even if overall resolution rises. Resolution change is expressed in percentage points. Relative latency and cost changes use only complete pairs and require a nonzero baseline. Model judgments and timings can vary between runs.
