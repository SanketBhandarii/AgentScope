# AgentScope dataset imports

The backend stores traces, replay snapshots, regression cases and workspace settings in `backend/agentscope.sqlite3`. Set `AGENTSCOPE_DB_PATH` before starting the server to choose a different file in an existing directory. Keep this file private. It includes conversation and order data in plaintext. Live sandbox orders reset on process restart.

The first startup seeds demo records. Clearing traces removes traces, private snapshots and import keys while preserving workspace settings and saved regression definitions. Cases whose source was cleared cannot replay that source.

## Preview and import

Send the same JSON body to `POST /api/datasets/preview` and then `POST /api/datasets/import`. Preview validates the format and returns a count and up to three records. Import checks duplicate IDs, evaluates new interactions and saves the batch in one transaction. Evaluation may call the configured model before the database transaction.

```json
{
  "format": "jsonl",
  "content": "{\"external_id\":\"ticket-82\",\"agent_version\":\"support-4\",\"steps\":[{\"id\":\"reply-1\",\"type\":\"final_reply\",\"timestamp\":\"12:45:00\",\"title\":\"Agent reply\",\"content\":\"Your refund has been processed.\"}]}"
}
```

- `jsonl` accepts one interaction per nonblank line.
- `json` accepts an interaction, an array of interactions or an object with an `items` array. Use `POST /api/evaluate/batch` with an `items` object to skip string encoding.
- `csv` uses one interaction per row. Encode `steps`, `outcome_record` and `agent_metrics` cells as JSON. Use the optional `columns` object to rename headers, for example `{"ticket":"external_id","events":"steps"}`.
- The API schema at `/docs` lists the supported fields. A missing version is stored as `unknown`. The UTC `recorded_at` time identifies when AgentScope stored the trace.

## Duplicate handling

Within the same workspace configuration, repeated audits with the same external ID and input return the stored trace. Reusing that ID with different input returns HTTP 409. Without IDs, identical normalized audits share one trace. Supply distinct IDs for separate interactions with identical content. Batch responses preserve input order, including repeated IDs.

The live webhook at `POST /api/ingest` has a separate ID namespace. Supply `external_id` for retry protection. Without an ID every webhook creates a trace. Changing workspace configuration starts a new import namespace.

Run backend tests from the backend directory with `python -m unittest discover -s tests` using the dependencies in `requirements.txt`.

## Checking completion claims

New evaluations include `evaluation.promises`. For older records use `GET /api/traces/{trace_id}/promises` to recompute the report locally without changing the saved evaluation. A report can be partial even when one contradiction makes the overall verdict `fake_success`.

Send steps in execution order with unique IDs. Use `agent_claim` and `final_reply` for agent statements. Provide `tool_result` steps with explicit `status`, a descriptive tool name in `metadata.tool`, an optional `metadata.order_id` and a stable `metadata.action_id` shared only by retries of the same action. Include a JSON object in the content for structured results. For example, a refund result can contain `{"amount":5000,"currency":"INR","status":"REFUNDED"}`. Values are in major currency units.

The checker uses English completion phrases for refunds, cancellations, address updates, replacements, emails, warranties, escalations and tickets. It checks actions and order references, plus explicit INR, USD and EUR refund amounts. It does not verify arbitrary attributes such as the exact destination address. The sandbox uses INR. A new customer turn starts a new evidence window. A final business outcome applies only to the last agent statement. A verified action means the matching record supports it, not that every customer need was met.

## Incident reports

Use `GET /api/incidents` for imported audits and webhooks. The optional `agent_version` filter selects one exact version. The `scope` parameter accepts `external` (default), `demo`, `probe`, `sandbox`, or `legacy`. Replays never count. Older traces without a reliable source are isolated under `legacy`. To try the sample data use `GET /api/incidents?scope=demo`.

- Open `GET /api/traces/{trace_id}` from a finding and match its step IDs to the recorded events. Older traces without saved promise reports use the current local checker for grouping.
- High priority covers contradictions, conflicting evidence, accuracy failures and role failures. Medium covers missing promise evidence, failed tasks and communication failures. Failed tool attempts get a separate review group because they can include policy denials and successful retries. Within a priority the largest groups come first. These categories identify symptoms and do not establish root cause.
- Counts describe interactions, not unique people. Each interaction counts once overall and once per applicable group. Groups overlap. The report uses the newest record per origin, external ID and version. Without external IDs, separate stored traces count separately. Version totals are denominators for the same scope. Tool attempts count recorded result events, including inconclusive results.
- Refund exposure is a historical sum of recorded outstanding balances linked to contradicted refund promises. It is neither a loss estimate nor a live account balance. To quantify an incident, supply structured tool output such as `{"refund_id":"RF-17","currency":"INR","outstanding_amount":"125.50"}`. Use globally unique refund IDs, major units and up to two decimals. INR, USD and EUR stay separate. Identical balances for a refund count once. Conflicting balances for one refund are omitted. Missing identifiers or unsupported balances are reported through `unquantified_trace_ids`. An empty total does not imply zero exposure.

## Release decisions

Add the same `suite_id` and `case_id` to the two runs of a test case in an audit dataset or webhook. Set different `agent_version` values. Use one suite per experiment and one case per distinct scenario. Both versions may reuse an external ID within the suite because imports are scoped by suite, case and version. Suite records stay out of incident reports.

Send this JSON to `POST /api/releases/compare` after importing the results.

```json
{
  "suite_id": "support-december",
  "baseline": "v1.0",
  "candidate": "v2.0",
  "min_pairs": 5,
  "min_resolution_rate": 0.9
}
```

Only one audit or webhook per case and version qualifies. Customer messages must match in order after trimming whitespace. The effective company name, policy documents and expected behavior must agree. Replays and sandbox traces are excluded. The caller must ensure equivalent starting conditions and complete suite coverage. Cases missing from both versions cannot be detected.

The default minimum is five matched pairs and a 90% solved rate. These are configurable prototype defaults, not statistical guarantees. A new dimension failure, a solved case becoming failed, or any candidate false confirmation blocks shipment. The rate blocks shipment if there are enough pairs and even resolving all uncertain candidate cases would miss the threshold. A known blocker takes precedence over gaps.

Unmatched, duplicate or incompatible cases, uncertain verdicts and insufficient samples otherwise return INSUFFICIENT EVIDENCE. Optional `max_mean_latency_ms` and `max_mean_cost_usd` apply to candidate agent metrics. Each configured budget requires full paired coverage. Exceeding the budget returns HOLD. Without a budget, each metric reports its own available pair count and candidate-minus-baseline delta.

SHIP means the recorded suite met these rules. The endpoint does not run an agent or deploy changes. Use the trace IDs in each comparison with `GET /api/traces/{trace_id}` to investigate.
