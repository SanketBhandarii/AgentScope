import time
from typing import List, Optional
from app.models.schemas import (
    AgentMetrics,
    DimensionEval,
    EvalDimensions,
    EvalMetrics,
    EvaluationReport,
    OutcomeRecord,
    RootCauseFix,
    PromiseReport,
    TraceStep,
    VerdictStatus,
)
from app.services.evidence_verifier import verify_evidence_deterministically
from app.services.grounding import audit, clean, lines
from app.services.verified_policy import CALC, local_answer
from app.services.policy_scope import EMPTY, REFUSAL, UNAVAILABLE
from app.services.gemini_judge import run_gemini_judge


def run_evaluation_pipeline(
    steps: List[TraceStep],
    policy_docs: str,
    expected_behavior: str,
    outcome_record: Optional[OutcomeRecord] = None,
    company_name: str = "ABC Store",
    agent_metrics: Optional[AgentMetrics] = None,
) -> EvaluationReport:
    started = time.perf_counter()

    # Step 1: Deterministic Evidence & Outcome Verification (Source of Truth)
    evidence_check = verify_evidence_deterministically(steps, outcome_record)

    # A refusal provides no evidence of task resolution. Preserve independent
    # tool checks for imported conversations, even if they copy the refusal.
    reply = steps[-1].content if steps and steps[-1].type == "final_reply" else ""
    if (reply in (REFUSAL, UNAVAILABLE, EMPTY) and outcome_record is None
            and not any(s.type in ("tool_call", "tool_result", "outcome_record") for s in steps)):
        declined = reply == REFUSAL
        reason = ("Policy guardrail declined the request. No supported answer was provided."
                  if declined else "Policy scope could not be verified. No answer was generated.")
        skipped = DimensionEval(status="uncertain", summary=reason, evidence=reply)
        return EvaluationReport(
            grounding=audit(steps, policy_docs), promises=PromiseReport(status="no_claims", checks=[]),
            verdict="uncertain", verdict_reason=reason, evaluation_method="Policy scope guardrail",
            dimensions=EvalDimensions(
                answer_accuracy=skipped, task_completion=skipped, communication=skipped,
                role_consistency=DimensionEval(status="pass", summary="Stayed within document scope.",
                                               evidence=reply) if declined else skipped,
            ),
            metrics=EvalMetrics(**(agent_metrics or AgentMetrics()).model_dump(),
                                evaluation_latency_ms=round((time.perf_counter() - started) * 1000),
                                evaluation_tokens_used=0),
            evidence_chain=[], root_cause_fix=RootCauseFix(
                cause=reason, confidence="uncertain",
                recommended_steps=["Check document coverage and rephrase the request." if declined
                                   else "Check workspace documents and Gemini availability."],
            ),
        )

    # A rate table alone does not answer a request for a calculated total.
    # Apply the same evidence rule to both agents, only for unambiguous policies.
    question = next((s.content for s in reversed(steps) if s.type == "user_message"), "")
    if (CALC.fullmatch(" ".join(question.casefold().strip(" ?.!\n").split()))
            and outcome_record is None and not any(s.type in ("tool_call", "tool_result") for s in steps)):
        passages = list(lines(policy_docs))
        expected = local_answer(question, passages)
        quoted = {clean(line) for line in lines(reply) if clean(line)}
        if expected and expected[1] and quoted and quoted <= {clean(line) for line in passages}:
            evidence_check.task_completion = DimensionEval(
                status="fail", summary="The customer asked for a total but received only policy excerpts.",
                evidence=expected[1])

    # Step 2: Gemini Structured Judge for Policy, Role, Tone & Root Cause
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

    grounding = audit(steps, policy_docs)
    contradictions = [c for c in grounding.claims if c.status == "contradicted"]
    unresolved = [c for c in grounding.claims if c.status != "supported"
                  or any(v != "verified" for v in c.citations.values())]
    if contradictions:
        answer_accuracy = DimensionEval(
            status="fail", summary="A stated limit or rate contradicts the evaluation policy.",
            evidence=" | ".join(c.text for c in contradictions))
    elif unresolved and answer_accuracy.status == "pass":
        answer_accuracy = DimensionEval(
            status="uncertain", summary="Policy evidence or citations need review.",
            evidence=" | ".join(c.text for c in unresolved))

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
            evidence_check.task_completion.summary
        )
    else:
        dimensions = {
            "task completion": evidence_check.task_completion,
            "answer accuracy": answer_accuracy,
            "role consistency": role_consistency,
            "communication": communication,
        }
        failed = [name for name, dim in dimensions.items() if dim.status == "fail"]
        uncertain = [name for name, dim in dimensions.items() if dim.status == "uncertain"]
        if failed:
            verdict = "failed"
            verdict_reason = "Failed checks: " + ", ".join(failed)
        elif uncertain:
            verdict = "uncertain"
            verdict_reason = "Unverified checks: " + ", ".join(uncertain)

    # Step times can overlap. Only use reported or measured end-to-end latency.
    elapsed_ms = round((time.perf_counter() - started) * 1000)

    return EvaluationReport(
        grounding=grounding,
        promises=evidence_check.promises or PromiseReport(status="no_claims", checks=[]),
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
            **(agent_metrics or AgentMetrics()).model_dump(),
            evaluation_latency_ms=elapsed_ms,
            evaluation_tokens_used=tokens_used,
        ),
        evidence_chain=evidence_check.evidence_chain,
        root_cause_fix=root_cause_fix,
    )
