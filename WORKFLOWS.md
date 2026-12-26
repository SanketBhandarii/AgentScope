# Archived workflow builder reference

The builder and run list have been retired from Studio. Their saved definitions and API remain for compatibility. See [the current guide](DEMO.md).

# Studio route map

The Next.js shell at /studio uses the existing /api/backend proxy to FastAPI /api. The database represents one local workspace. There are no accounts, teams, schedules or provider-key administration APIs.

| Studio surface | FastAPI operations under /api | Existing responsibility |
| --- | --- | --- |
| Overview and search | health, workspace | WorkspaceContext, InteractionTrace, EvaluationReport and recent activity |
| Traces and evaluations | traces/{id}, traces/{id}/promises, traces/{id}/grounding | TraceStep, OutcomeRecord, promise checks and source passages |
| Import and connections | datasets/preview, datasets/import, evaluate, evaluate/batch, ingest | Existing validation, atomic imports and retry identities |
| Incidents | incidents | Filtered findings, final verdict counts and tool attempts |
| Replay | traces/{id}/counterfactual-replay, regression-tests | Existing isolated snapshot runner |
| Regression and guardrails | regression-tests/jobs, regression-tests/jobs/{id}, releases/compare, guardrails/approve | Saved suites and explicit approval |
| Knowledge and policy impact | workspace/config, workspace/documents/preview, policy/impact | Editable policy text, scenario, behavior and read-only simulation |
| Live chatbot and simulation | sandbox/chat, sandbox/orders, sandbox/reset, simulate-live, workspace/autoprobe | Existing workspace-scoped simulator |
| Workflows and Runs | workflows, workflows/validate, workflows/{id}/run, workflow-runs | New versioned graph definitions and manual analysis runs |

## Workflow scope

Definitions and run snapshots use separate SQLite tables. Each database is a single workspace. A manual run reads stored interactions in the same workspace, including newly imported and webhook records. It never calls external tools, activates guardrails or changes a trace verdict. Loads default to imported evaluations and webhook records (`external`, including legacy `all`). Built-in demos, probes, replays and regression runs are excluded. A separate chatbot test can use `sandbox` alone. Imported content is user-supplied and may itself contain examples. Empty inputs produce warnings without generating data. Tests process one matching record. Full runs process up to 100. Execution is synchronous with a cooperative time limit between steps. No scheduled or automatic triggers.

| Step | Input and parameters | Output |
| --- | --- | --- |
| Manual trigger | One per graph | Manual start |
| Load interactions | Trigger, source, optional version and limit | Newest matching trace IDs |
| Filter verdict | Records and one verdict | Matching subset |
| Tool evidence | Records | Tool result status counts |
| Verify promises | Records | Promise checks against ordered events and stored outcomes |
| Policy grounding | Records | Archived grounding results, missing evidence reported separately |
| Quality checks | Records | Recorded dimension results, optionally one dimension |
| Summary | One or more records paths | Distinct trace IDs and verdict counts |

Analysis steps forward their input records. The summary joins branches by trace ID. Every path must start at the trigger and end at a summary. One upstream connection is allowed except on summaries. The server validates before running. Drafts can be incomplete. Run snapshots persist IDs and aggregate summaries without conversation text. Clearing traces removes original records, so historical links may become unavailable. Workflow deletion retains run history.

## Workflow API

All paths below use the FastAPI `/api` prefix. See [graph and run types](src/components/workflows/model.ts) and [server validation](backend/app/workflows.py).

| Request | Result |
| --- | --- |
| `GET /workflows` | Saved definitions, including archived workflows |
| `POST /workflows/validate` with a graph | An `errors` map, empty for a valid plan |
| `POST /workflows` with a graph | New definition with ID, revision, graph and update timestamp. Supply `?key=ID&revision=N` to update. |
| `POST /workflows/{key}/run?revision=N&test=false` | Persisted run with graph snapshot, step outputs, timings and verdicts. Use `test=true` for one record per input. |
| `GET /workflow-runs` | Up to 100 most recent runs, newest first |
| `POST /workflows/{key}/delete?revision=N` | Deleted workflow ID in `deleted` |

A missing definition returns HTTP 404. A stale revision returns HTTP 409. Reopen the current definition before editing or running again.
