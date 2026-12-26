"""Read-only diagnosis from one saved trace. Never consult the current workspace."""
from pydantic import BaseModel

from app.models.schemas import InteractionTrace
from app.services.grounding import lines, clean
from app.services.verified_policy import local_answer


class Diagnosis(BaseModel):
    title: str
    explanation: str
    basis: str
    evidence: str
    action: str
    step_ids: list[str]


def diagnose(trace: InteractionTrace) -> Diagnosis:
    report = trace.evaluation
    steps = trace.steps
    user = next((s for s in reversed(steps) if s.type == "user_message"), None)
    reply = next((s for s in reversed(steps) if s.type == "final_reply"), None)
    task = report.dimensions.task_completion

    def finding(title, explanation, basis, evidence, action, *ids):
        refs = {i for i in ids if i}
        return Diagnosis(title=title, explanation=explanation, basis=basis,
                         evidence=evidence, action=action,
                         step_ids=[s.id for s in steps if s.id in refs])

    conversation = [s.id for s in (user, reply) if s]
    if report.verdict == "solved":
        return finding("No failure recorded", report.verdict_reason, "Saved evaluation",
                       task.evidence, "", *conversation)

    checks = report.promises.checks if report.promises else []
    for status in ("contradicted", "conflicting", "unverified"):
        items = [c for c in checks if c.status == status]
        if items:
            c = items[0]
            outcome = trace.outcome_record
            detail = c.reason
            if outcome and outcome.resource == c.outcome_resource:
                detail += f" Expected {outcome.expected_state}. Recorded {outcome.actual_state}."
            return finding(
                f"The records contradict the {c.action} claim" if status == "contradicted"
                else f"The records cannot confirm the {c.action} claim",
                detail, "Claim matched to execution and outcome records",
                c.claim, "Check the final state before confirming the action to the customer.",
                c.source_step_id, *c.evidence_step_ids)

    if report.evaluation_method == "Policy scope guardrail":
        return finding("The policy check stopped the reply", report.verdict_reason,
                       "Saved scope decision", reply.content if reply else "",
                       "Check document coverage and whether the scope check was available.",
                       *conversation)

    if task.status != "pass" and (trace.outcome_record or any(s.type.startswith("tool_") for s in steps)):
        # Link only results cited by the verifier. A failed attempt may have recovered.
        refs = [s.id for s in steps if s.type == "tool_result" and s.content
                and s.content in task.evidence]
        return finding("The action failed" if task.status == "fail" else "Completion is unverified",
                       task.summary, "Execution and outcome check", task.evidence,
                       "Verify the final state and review any retries before repeating the action.",
                       *refs, *conversation)

    for claim in report.grounding.claims if report.grounding else []:
        if claim.status == "contradicted":
            sources = [p for p in claim.passages if p.relation == "contradicts"]
            return finding("The reply conflicts with the recorded policy", claim.text,
                           "Policy comparison", " ".join(p.text for p in sources),
                           "Correct the quoted rule and test this question again.",
                           claim.step_id, *(p.step_id for p in sources))

    if (trace.origin in {"sandbox", "regression", "replay"} and user and reply
            and len(steps) == 3 and steps[0] == user and steps[-1] == reply):
        policy = steps[1]
        if (policy.type == "doc_lookup" and policy.status == "ok"
                and policy.title.startswith("Policy Context (")):
            expected = local_answer(user.content, list(lines(policy.content)))
            quotes = {clean(line) for line in lines(reply.content) if clean(line)}
            if expected and expected[1] and quotes == {clean(p) for p in expected[0]}:
                route = ("The agent used a policy lookup and returned the two rules unchanged. "
                         if reply.title in {"Cited policy lookup", "Answer from policy documents"}
                         else "The reply only quoted the allowance and rate. ")
                return finding("The reply gave the rules but left out the fee",
                               route + "The customer asked for a total. The reply never subtracted "
                               "the allowance or multiplied the excess weight by the rate.",
                               "Recalculated from the saved question and policy",
                               expected[1], "Give the estimated total and show the calculation. "
                               "Clarify the baggage type if needed.", user.id, policy.id, reply.id)

    if task.status == "fail":
        return finding("The requested task was incomplete", task.summary,
                       "Task completion check", task.evidence,
                       "Check the requested result against the final answer.", *conversation)

    fix = report.root_cause_fix
    failed = [d for d in (report.dimensions.answer_accuracy, report.dimensions.role_consistency,
                          report.dimensions.communication) if d.status == "fail"]
    if failed and report.evaluation_method.startswith("Hybrid"):
        return finding("Possible cause from the AI review", fix.cause,
                       "Model assessment · verify against the transcript",
                       failed[0].evidence or failed[0].summary,
                       next(iter(fix.recommended_steps), "Review the marked checks."), *conversation)
    return finding("Root cause unconfirmed", report.verdict_reason,
                   "Saved evaluation", failed[0].summary if failed else task.summary,
                   "Review the original conversation and collect missing evidence.", *conversation)

