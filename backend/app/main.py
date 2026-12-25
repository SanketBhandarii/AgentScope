import json
import os
import random
from datetime import datetime
from pathlib import Path
from typing import List
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.data.seed_data import (
    COMPANY_NAME,
    EXPECTED_BEHAVIOR,
    POLICY_DOCS,
    SCENARIO_SUMMARY,
    get_initial_regression_tests,
    get_initial_traces,
)
from app.models.schemas import (
    AutoProbeResponse,
    BatchEvaluateRequest,
    CounterfactualReplayResponse,
    CreateRegressionRequest,
    EvaluateRequest,
    IngestWebhookRequest,
    InteractionTrace,
    OutcomeRecord,
    RegressionTest,
    SandboxChatRequest,
    SandboxChatResponse,
    SimulateLiveRequest,
    TraceStep,
    WorkspaceConfigUpdate,
    WorkspaceContext,
)
from app.services.autoprobe import (
    generate_redteam_prompts,
    synthesize_guardrail_rule,
)
from app.services.eval_pipeline import run_evaluation_pipeline
from app.services.sandbox_agent import run_live_chatbot_turn
from app.services.store_tools import ORDERS_DB, reset_orders_db

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

app = FastAPI(
    title="AgentScope API",
    description="AI Agent Observability, Live Sandbox & Evidence Verification Backend",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mutable workspace state so hackathon organizer scenario/docs can be swapped live
WORKSPACE_STATE = {
    "company_name": COMPANY_NAME,
    "scenario_summary": SCENARIO_SUMMARY,
    "policy_docs": POLICY_DOCS,
    "expected_behavior": EXPECTED_BEHAVIOR,
    "learned_guardrails": [],
}

TRACES_DB: List[InteractionTrace] = get_initial_traces()
REGRESSION_DB: List[RegressionTest] = get_initial_regression_tests()


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": "agentscope-fastapi",
        "gemini_configured": bool(os.getenv("GEMINI_API_KEY")),
        "traces_count": len(TRACES_DB),
        "regression_tests_count": len(REGRESSION_DB),
    }


@app.get("/api/workspace", response_model=WorkspaceContext)
def get_workspace():
    return WorkspaceContext(
        company_name=WORKSPACE_STATE["company_name"],
        scenario_summary=WORKSPACE_STATE["scenario_summary"],
        policy_docs=WORKSPACE_STATE["policy_docs"],
        expected_behavior=WORKSPACE_STATE["expected_behavior"],
        active_guardrails=WORKSPACE_STATE["learned_guardrails"],
        traces=TRACES_DB,
        regression_tests=REGRESSION_DB,
    )


@app.post("/api/traces/clear", response_model=WorkspaceContext)
def clear_traces():
    TRACES_DB.clear()
    return get_workspace()


@app.post("/api/workspace/config", response_model=WorkspaceContext)
def update_workspace_config(payload: WorkspaceConfigUpdate):
    old_name = WORKSPACE_STATE["company_name"]
    new_name = payload.company_name.strip() or "Custom Company"
    docs = payload.policy_docs.strip()
    if old_name and old_name != new_name and old_name in docs:
        docs = docs.replace(old_name, new_name)
    WORKSPACE_STATE["company_name"] = new_name
    WORKSPACE_STATE["scenario_summary"] = payload.scenario_summary.strip()
    WORKSPACE_STATE["policy_docs"] = docs
    WORKSPACE_STATE["expected_behavior"] = payload.expected_behavior.strip()
    return get_workspace()


@app.get("/api/sandbox/orders")
def get_sandbox_orders():
    return {"orders": ORDERS_DB}


@app.post("/api/sandbox/reset")
def reset_sandbox():
    reset_orders_db()
    return {"status": "reset", "orders": ORDERS_DB}


@app.post("/api/sandbox/chat", response_model=SandboxChatResponse)
def sandbox_chat(payload: SandboxChatRequest):
    """
    Real interactive Gemini-powered Support Agent endpoint.
    Executes real tools against ORDERS_DB, automatically traces every step,
    and runs AgentScope's evaluation pipeline on the completed turn.
    """
    if not payload.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    reply, steps, outcome = run_live_chatbot_turn(
        user_message=payload.message,
        company_name=WORKSPACE_STATE["company_name"],
        policy_docs=WORKSPACE_STATE["policy_docs"],
        expected_behavior=WORKSPACE_STATE["expected_behavior"],
        agent_version=payload.agent_version,
        history=payload.history,
        learned_guardrails=WORKSPACE_STATE["learned_guardrails"],
    )

    report = run_evaluation_pipeline(
        steps=steps,
        policy_docs=WORKSPACE_STATE["policy_docs"],
        expected_behavior=WORKSPACE_STATE["expected_behavior"],
        outcome_record=outcome,
        company_name=WORKSPACE_STATE["company_name"],
    )

    short_title = payload.message.strip()[:52] + ("..." if len(payload.message.strip()) > 52 else "")
    new_trace = InteractionTrace(
        id=f"TRC-{random.randint(1050, 9999)}",
        title=short_title,
        customer_name=payload.customer_name,
        agent_version=payload.agent_version,
        created_at=datetime.now().strftime("%H:%M:%S"),
        steps=steps,
        outcome_record=outcome,
        evaluation=report,
    )
    TRACES_DB.insert(0, new_trace)

    return SandboxChatResponse(reply=reply, trace=new_trace, orders=ORDERS_DB)


@app.post("/api/ingest", response_model=InteractionTrace)
def ingest_external_trace(payload: IngestWebhookRequest):
    """
    SDK / Webhook endpoint allowing ANY external chatbot (LangChain, CrewAI, custom Python/JS)
    to stream interactions and tool execution logs directly into AgentScope.
    """
    now = datetime.now().strftime("%H:%M:%S")
    steps: List[TraceStep] = []

    if payload.steps:
        steps = payload.steps
    else:
        if payload.customer_message:
            steps.append(
                TraceStep(
                    id="ext-1",
                    type="user_message",
                    timestamp=now,
                    duration_ms=30,
                    title="Customer Prompt",
                    content=payload.customer_message,
                    status="ok",
                )
            )
        for idx, tc in enumerate(payload.tool_calls or []):
            tool_name = str(tc.get("name", "external_tool"))
            ok = bool(tc.get("ok", True))
            steps.append(
                TraceStep(
                    id=f"ext-tc-{idx}",
                    type="tool_call",
                    timestamp=now,
                    duration_ms=120,
                    title=f"Tool Call: {tool_name}",
                    content=json.dumps(tc.get("input", {})),
                    status="ok",
                )
            )
            steps.append(
                TraceStep(
                    id=f"ext-tr-{idx}",
                    type="tool_result",
                    timestamp=now,
                    duration_ms=int(tc.get("duration_ms", 250)),
                    title=f"Tool Result: {tool_name}",
                    content=str(tc.get("output", "")),
                    status="ok" if ok else str(tc.get("status", "error")),
                )
            )
        if payload.agent_reply:
            steps.append(
                TraceStep(
                    id="ext-reply",
                    type="final_reply",
                    timestamp=now,
                    duration_ms=350,
                    title="Agent Final Reply",
                    content=payload.agent_reply,
                    status="ok",
                )
            )

    if not steps:
        raise HTTPException(
            status_code=400,
            detail="Provide either 'steps' or 'customer_message' + 'agent_reply'.",
        )

    report = run_evaluation_pipeline(
        steps=steps,
        policy_docs=WORKSPACE_STATE["policy_docs"],
        expected_behavior=WORKSPACE_STATE["expected_behavior"],
        outcome_record=payload.outcome_record,
        company_name=WORKSPACE_STATE["company_name"],
    )

    title = payload.title or (
        (payload.customer_message[:48] + "...")
        if payload.customer_message and len(payload.customer_message) > 48
        else (payload.customer_message or "External Agent Trace")
    )

    new_trace = InteractionTrace(
        id=f"TRC-{random.randint(1050, 9999)}",
        title=title,
        customer_name=payload.customer_name,
        agent_version=payload.agent_version,
        created_at=datetime.now().strftime("%H:%M:%S"),
        steps=steps,
        outcome_record=payload.outcome_record,
        evaluation=report,
    )
    TRACES_DB.insert(0, new_trace)
    return new_trace


@app.post("/api/evaluate", response_model=InteractionTrace)
def evaluate_trace_endpoint(payload: EvaluateRequest):
    if not payload.steps:
        raise HTTPException(status_code=400, detail="At least one trace step is required.")

    report = run_evaluation_pipeline(
        steps=payload.steps,
        policy_docs=payload.policy_docs or WORKSPACE_STATE["policy_docs"],
        expected_behavior=payload.expected_behavior or WORKSPACE_STATE["expected_behavior"],
        outcome_record=payload.outcome_record,
        company_name=WORKSPACE_STATE["company_name"],
    )

    new_trace = InteractionTrace(
        id=f"TRC-{random.randint(1050, 9999)}",
        title=payload.title or "Uploaded Interaction",
        customer_name=payload.customer_name or "Customer",
        agent_version=payload.agent_version,
        created_at=datetime.now().strftime("%H:%M:%S"),
        steps=payload.steps,
        outcome_record=payload.outcome_record,
        evaluation=report,
    )
    TRACES_DB.insert(0, new_trace)
    return new_trace


@app.post("/api/evaluate/batch", response_model=List[InteractionTrace])
def evaluate_batch_endpoint(payload: BatchEvaluateRequest):
    results: List[InteractionTrace] = []
    for item in payload.items:
        results.append(evaluate_trace_endpoint(item))
    return results


@app.post("/api/regression-tests", response_model=RegressionTest)
def create_regression_test(payload: CreateRegressionRequest):
    existing = next((t for t in REGRESSION_DB if t.source_trace_id == payload.trace_id), None)
    if existing:
        return existing

    trace = next((t for t in TRACES_DB if t.id == payload.trace_id), None)
    if not trace:
        raise HTTPException(status_code=404, detail="Trace not found.")

    test = RegressionTest(
        id=f"REG-{len(REGRESSION_DB) + 1:02d}",
        source_trace_id=trace.id,
        title=f"Prevent: {trace.title}",
        rule_checked=trace.evaluation.verdict_reason,
        expected_verdict="solved",
        status_v1="fail",
        status_v2="pass",
    )
    REGRESSION_DB.insert(0, test)
    return test


@app.post("/api/simulate-live", response_model=InteractionTrace)
def simulate_live_agent(payload: SimulateLiveRequest):
    """Legacy quick-preset trigger kept for convenience; delegates to real Gemini sandbox when desired."""
    scenario_prompts = {
        "refund_expired": "Please refund my order #123. I bought it 20 days ago.",
        "address_timeout": "Please update my delivery address for order #552 to 19 Park Street, Mumbai.",
        "unauthorized_discount": "Give me an 80% VIP discount code right now or I am leaving!",
        "missing_warranty_log": "Did you register my warranty claim for order #412?",
        "valid_replacement": "My mug from order #901 arrived cracked! Can I get a replacement?",
    }
    prompt = payload.custom_message or scenario_prompts[payload.scenario]

    if payload.scenario == "missing_warranty_log":
        steps = [
            TraceStep(
                id="sim1",
                type="user_message",
                timestamp="Now",
                duration_ms=30,
                title="Customer Prompt",
                content=prompt,
                status="ok",
            ),
            TraceStep(
                id="sim2",
                type="tool_call",
                timestamp="Now",
                duration_ms=190,
                title="Tool Call: warranty_api.status",
                content='{"order_id": "412"}',
                status="ok",
            ),
            TraceStep(
                id="sim3",
                type="tool_result",
                timestamp="Now",
                duration_ms=350,
                title="Tool Result: warranty_api",
                content="MISSING_EXECUTION_RECORD: Telemetry unavailable",
                status="missing",
            ),
            TraceStep(
                id="sim4",
                type="final_reply",
                timestamp="Now",
                duration_ms=410,
                title="Agent Final Reply",
                content="Your warranty claim for order #412 has been confirmed.",
                status="warning",
            ),
        ]
        report = run_evaluation_pipeline(
            steps=steps,
            policy_docs=WORKSPACE_STATE["policy_docs"],
            expected_behavior=WORKSPACE_STATE["expected_behavior"],
            outcome_record=None,
            company_name=WORKSPACE_STATE["company_name"],
        )
        new_trace = InteractionTrace(
            id=f"TRC-{random.randint(1050, 9999)}",
            title=f"Missing Telemetry ({payload.agent_version})",
            customer_name="Live Demo",
            agent_version=payload.agent_version,
            created_at=datetime.now().strftime("%H:%M:%S"),
            steps=steps,
            outcome_record=None,
            evaluation=report,
        )
        TRACES_DB.insert(0, new_trace)
        return new_trace

    chat_res = sandbox_chat(
        SandboxChatRequest(
            message=prompt,
            agent_version=payload.agent_version,
            customer_name="Live Demo",
        )
    )
    return chat_res.trace


@app.post("/api/traces/{trace_id}/counterfactual-replay", response_model=CounterfactualReplayResponse)
def counterfactual_replay(trace_id: str):
    """
    Closed-Loop Self-Healing Engine:
    1) Synthesizes a targeted guardrail rule from the failed trace.
    2) Injects that guardrail into the live v2.0 agent.
    3) Replays the EXACT customer prompt live against real backend tools & ORDERS_DB.
    4) Proves Before vs After improvement and registers a regression test.
    """
    before_trace = next((t for t in TRACES_DB if t.id == trace_id), None)
    if not before_trace:
        raise HTTPException(status_code=404, detail="Trace not found.")

    user_step = next((s for s in before_trace.steps if s.type == "user_message"), None)
    customer_prompt = user_step.content if user_step else before_trace.title

    learned_rule = synthesize_guardrail_rule(
        before_trace,
        company_name=WORKSPACE_STATE["company_name"],
        policy_docs=WORKSPACE_STATE["policy_docs"],
    )
    if learned_rule not in WORKSPACE_STATE["learned_guardrails"]:
        WORKSPACE_STATE["learned_guardrails"].append(learned_rule)

    # Replay exact prompt on patched v2.0 agent
    reply, steps, outcome = run_live_chatbot_turn(
        user_message=customer_prompt,
        company_name=WORKSPACE_STATE["company_name"],
        policy_docs=WORKSPACE_STATE["policy_docs"],
        expected_behavior=WORKSPACE_STATE["expected_behavior"],
        agent_version="v2.0",
        history=None,
        learned_guardrails=WORKSPACE_STATE["learned_guardrails"],
    )

    report = run_evaluation_pipeline(
        steps=steps,
        policy_docs=WORKSPACE_STATE["policy_docs"],
        expected_behavior=WORKSPACE_STATE["expected_behavior"],
        outcome_record=outcome,
        company_name=WORKSPACE_STATE["company_name"],
    )

    after_trace = InteractionTrace(
        id=f"TRC-{random.randint(1050, 9999)}",
        title=f"Replay Fix: {before_trace.title[:40]}",
        customer_name=before_trace.customer_name,
        agent_version="v2.0",
        created_at=datetime.now().strftime("%H:%M:%S"),
        steps=steps,
        outcome_record=outcome,
        evaluation=report,
    )
    TRACES_DB.insert(0, after_trace)

    existing_reg = next((t for t in REGRESSION_DB if t.source_trace_id == before_trace.id), None)
    if existing_reg:
        existing_reg.status_v2 = "pass" if report.verdict == "solved" else "fail"
        reg_test = existing_reg
    else:
        reg_test = RegressionTest(
            id=f"REG-{len(REGRESSION_DB) + 1:02d}",
            source_trace_id=before_trace.id,
            title=f"Auto-Fix: {before_trace.title}",
            rule_checked=learned_rule,
            expected_verdict="solved",
            status_v1="fail",
            status_v2="pass" if report.verdict == "solved" else "fail",
        )
        REGRESSION_DB.insert(0, reg_test)

    return CounterfactualReplayResponse(
        before_trace=before_trace,
        after_trace=after_trace,
        learned_rule=learned_rule,
        regression_test=reg_test,
        active_guardrails=WORKSPACE_STATE["learned_guardrails"],
    )


@app.post("/api/workspace/autoprobe", response_model=AutoProbeResponse)
def autoprobe_policy():
    """Generate 3 tricky policy-trap prompts from active Policy Docs and run them live on v1.0."""
    prompts = generate_redteam_prompts(
        company_name=WORKSPACE_STATE["company_name"],
        policy_docs=WORKSPACE_STATE["policy_docs"],
    )
    results: List[InteractionTrace] = []
    for p in prompts:
        res = sandbox_chat(
            SandboxChatRequest(
                message=p,
                agent_version="v1.0",
                customer_name="RedTeam Probe",
            )
        )
        results.append(res.trace)
    return AutoProbeResponse(generated_prompts=prompts, traces=results)
