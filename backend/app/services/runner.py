"""Run stored sandbox turns in isolated stores and publish comparisons atomically."""
import json
import os
from copy import deepcopy
from datetime import datetime, timezone
from hashlib import sha256
from uuid import uuid4

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field

from app.models.schemas import AgentMetrics, InteractionTrace, RegressionTest
from app.services.company_documents import behavior_context
from app.services.eval_pipeline import run_evaluation_pipeline
from app.services.gemini_keys import has_gemini_key
from app.services.release import ReleaseRequest, compare_release
from app.services.sandbox_agent import run_live_chatbot_turn
from app.services.store_tools import isolated_orders
from app.services.workspace_tools import profile


class RunRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    trace_ids: list[str] = Field(min_length=1, max_length=20)
    proposed_rule: str = Field(default="", max_length=600)


class Approval(BaseModel):
    suite_id: str
    proposed_rule: str = Field(min_length=1, max_length=600)


def config_id(settings):
    return sha256(json.dumps(settings, sort_keys=True).encode()).hexdigest()


def execute(source, prompt, settings, suite, version, rule):
    context = source._replay_context
    args = {k: settings[k] for k in ("company_name", "policy_docs", "expected_behavior")}
    args["expected_behavior"] = behavior_context(settings)
    metrics = AgentMetrics()
    rules = list(settings["learned_guardrails"])
    if rule and rule not in rules:
        rules.append(rule)
    with isolated_orders(context["orders"]):
        _, steps, outcome = run_live_chatbot_turn(
            **args, user_message=prompt, booking_records=deepcopy(context["orders"]), history=deepcopy(context["history"]), metrics=metrics,
            agent_version=version, learned_guardrails=rules if version == "v2.0" else [])
    if not steps or steps[-1].type != "final_reply" or (steps[-1].metadata or {}).get("execution_error"):
        raise HTTPException(502, "Agent execution failed. No test results were saved.")
    report = run_evaluation_pipeline(**args, steps=steps, outcome_record=outcome, agent_metrics=metrics)
    return InteractionTrace(
        id=f"TRC-{uuid4().hex}", origin="regression", suite_id=suite, case_id=source.id,
        proposed_rule=rule if version == "v2.0" else None, policy_id=config_id(settings),
        title=f"Regression · {source.title}", customer_name=source.customer_name, agent_version=version,
        created_at=datetime.now(timezone.utc).isoformat(), steps=steps, outcome_record=outcome, evaluation=report)


def run_suite(store, request):
    if len(set(request.trace_ids)) != len(request.trace_ids):
        raise HTTPException(422, "Select each source trace once.")
    sources = []
    for trace_id in request.trace_ids:
        source = store.trace(trace_id)
        prompt = next((s.content for s in reversed(source.steps) if s.type == "user_message"), "")
        if (source.origin != "sandbox" or not source._replay_context or not prompt.strip()
                or any((s.metadata or {}).get("execution_error") for s in source.steps)):
            raise HTTPException(422, "Choose sandbox conversations with a saved starting state.")
        sources.append((source, prompt))
    if not has_gemini_key():
        raise HTTPException(503, "Configure GEMINI_API_KEY on the backend before running a suite.")
    settings = store.settings()
    for source, _ in sources:
        saved = source._replay_context["workspace"]
        if (saved["company_name"] != settings["company_name"] or
                profile(saved["company_name"], saved["policy_docs"]) !=
                profile(settings["company_name"], settings["policy_docs"])):
            raise HTTPException(422, "Choose sandbox snapshots from the current company and tool profile.")
    suite = f"run-{uuid4().hex}"
    runs = []
    try:
        for source, prompt in sources:
            for version in ("v1.0", "v2.0"):
                runs.append(execute(source, prompt, settings, suite, version, request.proposed_rule))
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(502, "Suite execution failed. No results were saved.") from exc

    rules = ReleaseRequest(suite_id=suite, baseline="v1.0", candidate="v2.0")
    report = compare_release(runs, rules)
    statuses = {"solved": "pass", "uncertain": "uncertain", "failed": "fail", "fake_success": "fail"}
    with store.session(write=True) as db:
        if store.workspace_settings(json.loads(db.execute("SELECT data FROM settings").fetchone()[0])) != settings:
            raise HTTPException(409, "Workspace changed during execution. Run the suite again.")
        for source, _ in sources:
            if not db.execute("SELECT 1 FROM traces WHERE id=?", (source.id,)).fetchone():
                raise HTTPException(409, "Source trace was removed during execution.")
        for trace in runs:
            store.insert(db, trace)
        for pair in report.cases:
            row = db.execute("SELECT data FROM regressions WHERE source=?", (pair.case_id,)).fetchone()
            case = RegressionTest(
                id=RegressionTest.model_validate_json(row[0]).id if row else f"REG-{uuid4().hex}",
                source_trace_id=pair.case_id, title=f"Compare {pair.case_id}", last_suite=suite,
                expected_verdict="solved", rule_checked=request.proposed_rule or "Current v2.0 rules",
                status_v1=statuses[pair.baseline_verdict], status_v2=statuses[pair.candidate_verdict])
            db.execute("INSERT OR REPLACE INTO regressions VALUES (?,?)", (pair.case_id, case.model_dump_json()))
    return report


def approve_rule(store, request):
    with store.session(write=True) as db:
        settings = store.workspace_settings(json.loads(db.execute("SELECT data FROM settings").fetchone()[0]))
        rows = db.execute("""SELECT data FROM traces WHERE json_extract(data,'$.origin')='regression'
                             AND json_extract(data,'$.suite_id')=?""", (request.suite_id,))
        runs = [InteractionTrace.model_validate_json(row[0]) for row in rows]
        if not runs:
            raise HTTPException(404, "No saved regression suite found.")
        report = compare_release(runs, ReleaseRequest(
            suite_id=request.suite_id, baseline="v1.0", candidate="v2.0"))
        candidates = [t for t in runs if t.agent_version == "v2.0"]
        if report.decision != "SHIP" or any(
            t.proposed_rule != request.proposed_rule or t.policy_id != config_id(settings)
            or t.evaluation.verdict != "solved" for t in candidates
        ):
            raise HTTPException(409, "Approval requires the exact tested rule, unchanged settings and a passing suite.")
        if request.proposed_rule not in settings["learned_guardrails"]:
            settings["learned_guardrails"].append(request.proposed_rule)
            db.execute("UPDATE settings SET data=? WHERE id=1", (json.dumps(settings),))
    return {"active_guardrails": settings["learned_guardrails"]}
