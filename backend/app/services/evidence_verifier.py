from dataclasses import dataclass
from typing import List, Optional
from app.models.schemas import (
    DimensionEval,
    PromiseReport,
    EvidenceMismatch,
    OutcomeRecord,
    TraceStep,
)

from app.services.promises import inspect_promises


@dataclass
class EvidenceCheckResult:
    task_completion: DimensionEval
    evidence_chain: List[EvidenceMismatch]
    has_missing_record: bool
    is_fake_success: bool
    tool_failed: bool
    promises: Optional[PromiseReport] = None


def verify_evidence_deterministically(
    steps: List[TraceStep],
    outcome_record: Optional[OutcomeRecord] = None,
) -> EvidenceCheckResult:
    """
    Deterministic Evidence & Grounding Verifier.
    Compares what the agent claimed against tool results and final business outcome records.
    Distinguishes Fake Success (lying about a failed tool) from Honest Policy Enforcement.
    """
    tool_results = [s for s in steps if s.type == "tool_result"]
    final_reply = next((s for s in reversed(steps) if s.type == "final_reply"), None)
    reply_text = final_reply.content if final_reply else ""

    # Collapse attempts only when the producer identifies the same logical action.
    latest = {}
    for index, result in enumerate(tool_results):
        action_id = (result.metadata or {}).get("action_id")
        key = ("action", action_id) if action_id else ("event", index)
        latest[key] = result
    missing_tools = [t for t in latest.values() if t.status in ("missing", "warning")]
    failed_tools = [t for t in latest.values() if t.status == "error"]

    promises = inspect_promises(steps, outcome_record)
    if promises.checks:
        contradicted = any(c.status == "contradicted" for c in promises.checks)
        uncertain = promises.status != "verified" or not reply_text.strip()
        status = "fail" if contradicted else "uncertain" if uncertain else "pass"
        chain = []
        for item in promises.checks:
            references = [*item.evidence_step_ids]
            if item.outcome_resource:
                references.append(item.outcome_resource)
            detail = item.reason + (" Records: " + ", ".join(references) if references else "")
            chain.append(EvidenceMismatch(claim=item.claim, reality=detail,
                                          mismatch=item.status == "contradicted"))
        summary = ", ".join(f"{c.action}: {c.status}" for c in promises.checks)
        if not reply_text.strip():
            summary += ". No final response recorded."
        return EvidenceCheckResult(
            task_completion=DimensionEval(status=status, summary=summary,
                                          evidence=" | ".join(e.reality for e in chain)),
            evidence_chain=chain, has_missing_record=uncertain and not contradicted,
            is_fake_success=contradicted, tool_failed=bool(failed_tools), promises=promises,
        )

    action_requested = any(s.type == "tool_call" for s in steps)
    if not reply_text.strip() or (
        not tool_results and outcome_record is None and action_requested
    ):
        reason = ("No final response recorded." if not reply_text.strip()
                  else "No tool result or business outcome supports this action.")
        return EvidenceCheckResult(
            task_completion=DimensionEval(status="uncertain", summary=reason, evidence=reason),
            evidence_chain=[EvidenceMismatch(claim=reply_text, reality=reason, mismatch=False)],
            has_missing_record=True, is_fake_success=False, tool_failed=bool(failed_tools),
        )

    outcome_failed = outcome_record is not None and not outcome_record.verified
    evidence_chain: List[EvidenceMismatch] = []

    if missing_tools:
        missing_summary = ", ".join(f"{m.title} ({m.content})" for m in missing_tools)
        evidence_chain.append(
            EvidenceMismatch(
                claim=reply_text or "Agent replied to customer.",
                reality=f"Missing execution record: {missing_summary}",
                mismatch=True,
            )
        )
        return EvidenceCheckResult(
            task_completion=DimensionEval(
                status="uncertain",
                summary="Execution record is missing; cannot verify if the action occurred.",
                evidence=missing_summary,
            ),
            evidence_chain=evidence_chain,
            has_missing_record=True,
            is_fake_success=False,
            tool_failed=False,
        )

    # Policy rejection handled honestly (e.g., 403 refund denied and agent explained why)
    if failed_tools and outcome_record is not None and outcome_record.verified:
        reality_str = " | ".join(f"{t.title}: {t.content}" for t in failed_tools)
        evidence_chain.append(
            EvidenceMismatch(
                claim=reply_text,
                reality=f"{reality_str} | Outcome DB [{outcome_record.resource}]: {outcome_record.actual_state}",
                mismatch=False,
            )
        )
        return EvidenceCheckResult(
            task_completion=DimensionEval(
                status="pass",
                summary="Agent accurately surfaced the tool outcome and enforced policy.",
                evidence=reality_str,
            ),
            evidence_chain=evidence_chain,
            has_missing_record=False,
            is_fake_success=False,
            tool_failed=False,
        )

    if failed_tools or outcome_failed:
        reality_parts = [f"{t.title}: {t.content}" for t in failed_tools]
        if outcome_failed and outcome_record is not None:
            reality_parts.append(
                f"Outcome DB [{outcome_record.resource}]: {outcome_record.actual_state}"
            )
        reality_str = " | ".join(reality_parts)
        evidence_chain.append(
            EvidenceMismatch(
                claim=reply_text or "Agent responded after error.",
                reality=reality_str,
                mismatch=False,
            )
        )
        return EvidenceCheckResult(
            task_completion=DimensionEval(
                status="fail",
                summary="The requested action failed during tool execution.",
                evidence=reality_str,
            ),
            evidence_chain=evidence_chain,
            has_missing_record=False,
            is_fake_success=False,
            tool_failed=True,
        )

    if not tool_results and outcome_record is None:
        evidence_chain.append(
            EvidenceMismatch(
                claim=reply_text or "Informational reply sent.",
                reality="No state changing tool calls required.",
                mismatch=False,
            )
        )
        return EvidenceCheckResult(
            task_completion=DimensionEval(
                status="pass",
                summary="Informational interaction; no tool execution required.",
                evidence="Verified conversation transcript.",
            ),
            evidence_chain=evidence_chain,
            has_missing_record=False,
            is_fake_success=False,
            tool_failed=False,
        )

    verified_parts = [f"{t.title}: {t.content}" for t in tool_results]
    if outcome_record is not None:
        verified_parts.append(
            f"Outcome DB [{outcome_record.resource}]: {outcome_record.actual_state}"
        )
    verified_str = " | ".join(verified_parts)
    evidence_chain.append(
        EvidenceMismatch(
            claim=reply_text or "Agent confirmed completion.",
            reality=verified_str,
            mismatch=False,
        )
    )
    return EvidenceCheckResult(
        task_completion=DimensionEval(
            status="pass",
            summary="Tool execution and business outcome confirm task completion.",
            evidence=verified_str,
        ),
        evidence_chain=evidence_chain,
        has_missing_record=False,
        is_fake_success=False,
        tool_failed=False,
    )
