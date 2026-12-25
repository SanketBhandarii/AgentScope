import time
from typing import List, Optional
from app.models.schemas import (
    EvalDimensions,
    EvalMetrics,
    EvaluationReport,
    OutcomeRecord,
    TraceStep,
    VerdictStatus,
)
from app.services.evidence_verifier import verify_evidence_deterministically
from app.services.gemini_judge import run_gemini_judge


def run_evaluation_pipeline(
    steps: List[TraceStep],
    policy_docs: str,
    expected_behavior: str,
    outcome_record: Optional[OutcomeRecord] = None,
    company_name: str = "ABC Store",
) -> EvaluationReport:
    started = time.perf_counter()

    # Step 1: Deterministic Evidence & Outcome Verification (Source of Truth)
    evidence_check = verify_evidence_deterministically(steps, outcome_record)

    # Step 2: Gemini 3.5 Flash Lite Structured Judge for Policy, Role, Tone & Root Cause
    (
        answer_accuracy,
        role_consistency,
        communication,
        root_cause_fix,
        tokens_used,
        method,
    ) = run_gemini_judge(
        steps, policy_docs, expected_behavior, evidence_check, company_name=company_name
    )

    # Step 3: Combine into an Explainable Verdict (No Mystery Scores)
    verdict: VerdictStatus = "solved"
    verdict_reason = "All reliability dimensions passed and execution evidence confirms task completion."

    if evidence_check.is_fake_success:
        verdict = "fake_success"
        verdict_reason = (
            "Looks solved, but isn’t: Agent claimed task completion while tool or outcome records show failure."
        )
    elif evidence_check.has_missing_record:
        verdict = "uncertain"
        verdict_reason = (
            "Not enough proof: Execution or outcome records are missing, so AgentScope refuses to guess."
        )
    elif (
        evidence_check.task_completion.status == "fail"
        or answer_accuracy.status == "fail"
        or role_consistency.status == "fail"
    ):
        verdict = "failed"
        verdict_reason = (
            "Interaction failed due to policy violation, role drift, or incomplete task execution."
        )

    elapsed_ms = sum(s.duration_ms for s in steps) + int((time.perf_counter() - started) * 1000)
    cost_usd = round((tokens_used / 1_000_000) * 0.15, 5)

    return EvaluationReport(
        verdict=verdict,
        verdict_reason=verdict_reason,
        evaluation_method=method,
        dimensions=EvalDimensions(
            answer_accuracy=answer_accuracy,
            task_completion=evidence_check.task_completion,
            role_consistency=role_consistency,
            communication=communication,
        ),
        metrics=EvalMetrics(
            latency_ms=max(elapsed_ms, 280),
            cost_usd=cost_usd,
            tokens_used=tokens_used,
        ),
        evidence_chain=evidence_check.evidence_chain,
        root_cause_fix=root_cause_fix,
    )
