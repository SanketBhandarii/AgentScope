"""Read-only comparison of archived policy evidence with a proposed revision."""
from collections import Counter
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.services.grounding import audit, lines, relation


class ImpactRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    draft: str = Field(min_length=1, max_length=50000)
    scope: Literal["all", "external", "sandbox", "suite"] = "all"
    agent_version: str | None = None


class PolicyEvidence(BaseModel):
    status: Literal["supported", "unsupported", "conflicting", "contradicted"]
    passages: list[str]


class ImpactRow(BaseModel):
    trace_id: str
    title: str
    version: str
    origin: str
    step_id: str
    claim: str
    before: PolicyEvidence
    after: PolicyEvidence
    change: Literal["new_risk", "new_support", "review", "unchanged"]
    citation_issues: dict[str, str]


class ImpactReport(BaseModel):
    traces: int
    unavailable: int
    no_claims: int
    affected_traces: int
    counts: dict[str, int]
    rows: list[ImpactRow]


def evidence(passages):
    links = {link for link, _ in passages}
    if {"supports", "contradicts"} <= links:
        status = "conflicting"
    elif "contradicts" in links:
        status = "contradicted"
    elif "supports" in links:
        status = "supported"
    else:
        status = "unsupported"
    return PolicyEvidence(status=status, passages=[text for _, text in passages])


def classify(before, after):
    if before == after:
        return "unchanged"
    if after == "supported":
        return "new_support"
    if after == "contradicted" or before == "supported":
        return "new_risk"
    return "review"


def simulate(traces, request):
    draft = list(lines(request.draft))
    rows, affected = [], set()
    total = unavailable = empty = 0
    for trace in traces:
        if request.agent_version and trace.agent_version != request.agent_version:
            continue
        scope = "suite" if trace.suite_id else (
            "external" if trace.origin in ("audit", "webhook") else trace.origin)
        if request.scope != "all" and request.scope != scope:
            continue
        total += 1
        report = trace.evaluation.grounding
        if not report or not report.policy_available:
            unavailable += 1
            continue
        # Re-extract older chat replies against the exact archived system policy.
        # Never promote an arbitrary imported lookup or the current draft to baseline.
        if trace.origin in {"sandbox", "regression"} and len(trace.steps) > 1:
            saved = trace.steps[1]
            if (saved.type == "doc_lookup" and saved.title.startswith("Policy Context (")
                    and saved.status == "ok" and saved.content.strip()
                    and (saved.metadata or {}).get("source") in {"company_policy_docs", "Policy"}):
                report = audit(trace.steps, saved.content)
        if not report.claims:
            empty += 1
        for claim in report.claims:
            # Ignore lookup passages on both sides. Otherwise a stale FAQ can
            # make a removed policy appear to remain in force.
            before = evidence([(p.relation, p.text) for p in claim.passages if p.step_id is None])
            after = evidence([(link, text) for text in draft
                              if (link := relation(claim.text, text)) != "unrelated"])
            change = classify(before.status, after.status)
            if change != "unchanged":
                affected.add(trace.id)
            rows.append(ImpactRow(
                trace_id=trace.id, title=trace.title, version=trace.agent_version,
                origin=scope, step_id=claim.step_id, claim=claim.text, before=before, after=after,
                change=change, citation_issues={k: v for k, v in claim.citations.items() if v != "verified"}))
    order = ["new_risk", "review", "new_support", "unchanged"]
    rows.sort(key=lambda row: order.index(row.change))
    return ImpactReport(traces=total, unavailable=unavailable, no_claims=empty,
                        affected_traces=len(affected), counts=Counter(row.change for row in rows), rows=rows)

