# AgentScope expansion review

## Existing system

All 61 pre-expansion backend tests passed. The observations below are from the local source and tests. Live Gemini execution is unverified.

| Existing feature | Implementation and boundary |
|---|---|
| 1. Promise verification | promises.py matches English completions to action, order and selected amounts. It does not audit policy statements. |
| 2. False success | evidence_verifier.py checks recorded outcomes and handles missing evidence. Scope depends on correctly identified actions. |
| 3. Timeline | ClayTraceCanvas shows recorded steps. There is no evidence of hidden model reasoning. |
| 4. Four evaluations | eval_pipeline.py combines task evidence and gemini_judge.py. Offline semantic verdicts can remain unknown. |
| 5. Replay | main.py uses isolated sandbox copies. Without a snapshot it labels a simulation. |
| 6. Incident grouping | incidents.py aggregates by symptom and version, with separate tool errors. It does not establish causation. |
| 7. Release gate | release.py pairs explicit suite cases, policies and prompts. It cannot verify unrecorded starting conditions. |
| 8. Regression runner | runner.py executes saved sandbox turns. In-flight jobs are process-local. |
| 9. Guardrails | Approval checks the saved candidate rule and workspace. There is no actor history. |
| 10. Efficiency metrics | Paired agent costs and latency are available when recorded. Pricing and model attribution are incomplete. |
| 11. Uncertainty | Missing and conflicting evidence are surfaced. Natural language coverage is limited. |
| 12. Imports | datasets.py accepts JSON, JSONL and mapped CSV. Inputs need the supported trace schema. |
| 13. Sandbox | store_tools.py maintains mutable orders in memory. Private snapshots persist in SQLite. |
| 14. Policy probes | autoprobe.py generates policy scenarios. No dedicated attack taxonomy or isolated campaign reports. |
| 15. Storage | storage.py persists JSON models and private snapshots. Historical policies are not universally recoverable. |
| 16. External integration | Webhook accepts explicit steps or simplified tool logs. Session and document identities are optional. |

## Product research

[LangSmith](https://docs.langchain.com/langsmith/compare-experiment-results) compares experiments. [Langfuse](https://langfuse.com/resources/engineering/rag-evaluation) and [Braintrust](https://www.braintrust.dev/learn/rag-evaluation/v0) separate retrieval from answer quality. [Phoenix](https://arize.com/docs/phoenix/evaluation/pre-built-metrics/retrieval-relevance) measures retrieval relevance. [Promptfoo](https://www.promptfoo.dev/docs/guides/llm-redteaming/) supports adversarial test scenarios. These are design references. The opportunities below are hypotheses about gaps in our workflow, not market exclusivity claims.

## Ranking

Each rating runs from 1 to 5. The three columns estimate originality, feasibility and demo value. Order also reflects data availability on fresh interactions.

| Rank | Proposal | O | F | D | Decision |
|---|---|---|---|---|---|
| 1 | B. Knowledge grounding | 4 | 5 | 5 | First increment. Use the same trace to distinguish a wrong policy from a missing source. |
| 2 | Evidence removal test | 5 | 4 | 5 | Show which record actually changes a verdict. |
| 3 | Policy change impact | 5 | 4 | 5 | Needs a saved policy baseline. |
| 4 | E. Dependency graph | 3 | 5 | 5 | Tool edges available. Require provenance for upstream links. |
| 5 | Duplicate side effect detector | 5 | 4 | 5 | Needs stable transaction IDs. |
| 6 | G. Session journeys | 4 | 4 | 5 | Require session IDs and terminal events. |
| 7 | C. Drift detection | 3 | 4 | 4 | Need comparable windows and adequate samples. |
| 8 | Reviewer disagreement queue | 4 | 4 | 4 | Needs independent human labels. |
| 9 | H. Governance history | 3 | 4 | 4 | Add append-only actions and authenticated identities. |
| 10 | A. Red-team arena | 3 | 3 | 5 | Existing probes overlap. Limit to isolated, authorized safety evaluation. |
| 11 | Delayed outcome reconciliation | 5 | 3 | 4 | Requires linked late events. |
| 12 | D. Memory inspection | 4 | 2 | 4 | Only explicit context records can support attribution. |
| 13 | F. Model advisor | 3 | 3 | 4 | Need model configuration and pricing per run. |
| 14 | I. Risk prediction | 4 | 2 | 3 | Wait for timestamped outcome history and backtesting. |

## Five additional experiments

| Idea and problem | Why a dashboard misses it | Mechanism and data | Judge test | Complexity and measurable impact |
|---|---|---|---|---|
| Evidence removal test detects brittle decisions | A verdict hides dependence on a single log | Omit one recorded event at a time in an offline copy and recompute deterministic checks | Remove the sole refund confirmation | Medium. Count verdicts sensitive to one event. |
| Policy change impact finds migration risks | Version averages conflate agent and policy changes | Compare archived claims with old and draft rules on the same traces | Change a seven-day limit to fourteen | Medium. Count newly affected replies. |
| Duplicate side effects catch double execution | Two successful retries may both charge or refund | Group final transaction IDs by order and idempotency key | Compare a repeated receipt with two unique receipts | Medium. Count distinct duplicate effects. |
| Reviewer disagreement finds evaluation blind spots | Aggregate pass rates conceal disputed labels | Blind-review the same trace twice and compare dimension labels | Have reviewers disagree on tone | Medium. Measure agreement and unresolved disputes. |
| Delayed outcome reconciliation resolves pending records | Static traces freeze intermediate results | Append timestamped settlement events by operation ID and retain before and after verdicts | Add a late failed payment settlement | High. Measure time to confirmation and revised verdicts. |

## First increment · Knowledge grounding

Open Studio, choose **Import data → Load policy example → Preview dataset → Import and evaluate**. The example uses a fictional archived FAQ. Follow the lookup link to see where the agent found the old window. The example is tagged as a suite to exclude it from customer incident totals. Use **Demo · Store rollout** for paired release comparisons.

For fresh records, supply the authoritative policy in an audit's policy_docs or configure the workspace before evaluating. Use doc_lookup steps with status ok and metadata.source such as faq, plus an optional ISO date in metadata.valid_until. Reference sources in agent_claim or final_reply text as [faq]. Use stable, distinct source and step IDs. A date is checked against the UTC audit day. Missing expiry means unknown. Only prior successful lookups can verify citations.

The local checker compares exact wording and simple English eligibility periods. It excludes complex conditions from numeric inference. Missing support does not prove falsehood. Policy contradictions fail the accuracy dimension. Unresolved support or citations prevent a semantic pass. Existing incident and release logic consumes the updated assessments. Offline semantic dimensions remain uncertain.

The API stores the result and matched passages in evaluation.grounding in the existing SQLite trace JSON. GET /api/traces/{trace_id}/grounding returns that snapshot. For older traces without a snapshot it uses only recorded lookups and labels the policy unavailable. Re-importing a duplicate returns its original assessment. Use a fresh external ID to request a new assessment.

This first increment cannot evaluate arbitrary paraphrases, infer document effective dates or determine that a retrieved passage caused a reply. Relevance labels describe topic overlap or a rule match, not an embedding score. No additional credentials or dependencies are required.
## 19. Policy change impact simulator

Open Studio > Policy impact (/studio?tab=impact). Enter the full proposed policy, optionally filter by source and agent version, and run the simulation. Try "Refunds are allowed within 30 days." against the expired refund FAQ example. Omitting a rule can remove support for a claim.

POST /api/policy/impact accepts draft, optional scope (all, external, sandbox, suite) and optional agent_version. The report compares each claim's archived policy evidence with the draft. It counts new risks, newly supported claims, changes requiring review and unchanged verdicts separately from unique affected traces. Citation warnings remain visible even when the draft supports a claim.

The simulation uses local wording and simple eligibility period checks. It skips traces without historical evidence and reports coverage separately. It does not predict future replies, rerun tools, update the live policy or rewrite stored evaluations. No Gemini key is required.
