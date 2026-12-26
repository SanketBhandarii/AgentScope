"""Group observed symptoms. A tool error alone does not establish customer harm."""
from collections import Counter, defaultdict
from decimal import Decimal, InvalidOperation
from typing import Iterable, Literal

from pydantic import BaseModel, Field

from app.models.schemas import InteractionTrace
from app.services.promises import as_object, event_for, inspect_promises

Scope = Literal["external", "demo", "sandbox", "probe", "legacy"]
PRIORITY = {
    "contradicted": ("high", "Check the promised action and correct the customer record."),
    "conflicting": ("high", "Reconcile execution logs with the final business outcome."),
    "answer_accuracy": ("high", "Review the answer against the applicable policy."),
    "role_consistency": ("high", "Check the role boundary and authorization rules."),
    "unverified": ("medium", "Collect missing execution or outcome evidence."),
    "task_completion": ("medium", "Review the failed task and its final state."),
    "communication": ("medium", "Review the response and communication guidelines."),
    "missing_confirmation": ("review", "Check for a final result before retrying this request."),
    "tool_error": ("review", "Check error codes and retries before attributing customer impact."),
}


class Finding(BaseModel):
    trace_id: str
    agent_version: str
    step_ids: list[str]
    reason: str


class Incident(BaseModel):
    key: str
    category: str
    subject: str
    priority: str
    next_step: str
    affected_interactions: int
    affected_by_version: dict[str, int]
    findings: list[Finding]


class Exposure(BaseModel):
    outstanding_by_currency: dict[str, str]
    counted_refunds: int
    excluded_refunds: int
    unquantified_trace_ids: list[str]


class ToolStats(BaseModel):
    attempts: int = 0
    failed_attempts: int = 0
    inconclusive_attempts: int = 0
    interactions: int = 0
    interactions_with_errors: int = 0


class IncidentUpdate(BaseModel):
    scope: Scope
    agent_version: str | None = None
    action: Literal["clear", "restore"]
    trace_ids: set[str] = Field(min_length=1)


class IncidentReport(BaseModel):
    confirmed_ids: list[str]
    cleared_ids: list[str]
    scope: Scope
    agent_version: str | None
    interactions: int
    interactions_by_version: dict[str, int]
    verdict_counts: dict[str, int]
    confirmed_incidents: int
    uncertain_ids: list[str]
    affected_interactions: int
    excluded_by_origin: dict[str, int]
    superseded_audits: int
    tools: dict[str, ToolStats]
    incidents: list[Incident]
    refund_exposure: Exposure


def recorded_balance(data):
    # Do not infer financial exposure from customer text, order totals or claimed amounts.
    currency = data.get("currency")
    if not isinstance(currency, str) or currency.upper() not in {"INR", "USD", "EUR"}:
        return None
    try:
        balance = Decimal(str(data.get("outstanding_amount")))
    except InvalidOperation:
        return None
    if not balance.is_finite() or not 0 <= balance < 10**15 or balance.as_tuple().exponent < -2:
        return None
    return currency.upper(), balance


class RefundLedger:
    def __init__(self):
        self.records = defaultdict(set)
        self.traces = defaultdict(set)
        self.missing = set()

    def add(self, trace, check):
        found = False
        for step in trace.steps:
            if step.id not in check.evidence_step_ids or step.type not in ("tool_result", "outcome_record"):
                continue
            data = as_object(step.content)
            ref = data.get("refund_id")
            if not isinstance(ref, str) or not ref.strip():
                continue
            found = True
            ref = ref.strip()
            self.traces[ref].add(trace.id)
            balance = recorded_balance(data)
            if balance is not None:
                self.records[ref].add(balance)
        if not found:
            self.missing.add(trace.id)

    def summary(self):
        totals = Counter()
        excluded = 0
        for ref, ids in self.traces.items():
            values = self.records[ref]
            if len(values) != 1:
                self.missing.update(ids)
                excluded += 1
                continue
            currency, amount = next(iter(values))
            totals[currency] += amount
        return Exposure(outstanding_by_currency={k: format(v, ".2f") for k, v in totals.items()},
                        counted_refunds=len(self.traces) - excluded, excluded_refunds=excluded,
                        unquantified_trace_ids=sorted(self.missing))


def findings(trace, ledger, tools):
    report = trace.evaluation.promises or inspect_promises(trace.steps, trace.outcome_record)
    issues = [c for c in report.checks if c.status != "verified"]
    for claim in issues:
        if claim.status == "contradicted" and claim.action == "refund":
            ledger.add(trace, claim)
        yield claim.status, claim.action, [claim.source_step_id, *claim.evidence_step_ids], claim.reason
    for name, dimension in trace.evaluation.dimensions:
        if dimension.status != "fail":
            continue
        if name == "task_completion" and issues:
            continue
        if name == "answer_accuracy" and any(c.status == "contradicted" for c in issues):
            continue
        yield name, "assessment", [], dimension.summary
    seen_tools, failed_tools = set(), set()
    for i, step in enumerate(trace.steps):
        if step.type != "tool_result":
            continue
        event = event_for(step, trace.steps[i - 1] if i else None)
        name = (step.metadata or {}).get("tool") or step.title.split(":")[-1]
        tool = str(name).strip().lower().removesuffix("()") or "unknown"
        stats = tools[tool]
        stats.attempts += 1
        if tool not in seen_tools:
            stats.interactions += 1
            seen_tools.add(tool)
        if event.result == "unverified":
            stats.inconclusive_attempts += 1
            if step.status == "missing":
                yield "missing_confirmation", tool, [step.id], "Tool confirmation is missing. The outcome is unknown."
        elif event.result == "contradicted":
            stats.failed_attempts += 1
            if tool not in failed_tools:
                stats.interactions_with_errors += 1
                failed_tools.add(tool)
            yield "tool_error", tool, [step.id], "Failed attempt recorded."


def build_report(traces: Iterable[InteractionTrace], scope: Scope, agent_version=None, cleared=frozenset()):
    groups = defaultdict(dict)
    versions, excluded = Counter(), Counter()
    affected, seen = set(), set()
    verdicts = Counter()
    uncertain_ids, confirmed_ids, cleared_ids = [], [], []
    superseded = 0
    ledger = RefundLedger()
    tools = defaultdict(ToolStats)
    for trace in traces:  # newest first, so re-evaluations do not inflate the counts
        origin = "replay" if trace.replay_mode else trace.origin
        if trace.suite_id:
            excluded["release_suite"] += 1
            continue
        if ("external" if origin in ("webhook", "audit") else origin) != scope:
            excluded[origin] += 1
            continue
        if trace.external_id:
            identity = (origin, trace.external_id, trace.agent_version)
            if identity in seen:
                superseded += 1
                continue
            seen.add(identity)
        if agent_version is not None and trace.agent_version != agent_version:
            continue
        # Clearing a review item leaves the recorded verdict and denominator intact.
        versions[trace.agent_version] += 1
        verdicts[trace.evaluation.verdict] += 1
        if trace.evaluation.verdict in ("failed", "fake_success"):
            if trace.id in cleared:
                cleared_ids.append(trace.id)
                continue
            confirmed_ids.append(trace.id)
        if trace.evaluation.verdict == "uncertain":
            uncertain_ids.append(trace.id)
        for category, subject, ids, reason in findings(trace, ledger, tools):
            affected.add(trace.id)
            members = groups[category, subject]
            if trace.id not in members:
                members[trace.id] = Finding(trace_id=trace.id, agent_version=trace.agent_version,
                                            step_ids=[], reason=reason)
            finding = members[trace.id]
            finding.step_ids = list(dict.fromkeys(finding.step_ids + ids))

    incidents = []
    for (category, subject), members in groups.items():
        priority, action = PRIORITY[category]
        incidents.append(Incident(
            key=f"{category}:{subject}", category=category, subject=subject,
            priority=priority, next_step=action, affected_interactions=len(members),
            affected_by_version=Counter(f.agent_version for f in members.values()),
            findings=list(members.values()),
        ))
    ranks = {"high": 0, "medium": 1, "review": 2}
    incidents.sort(key=lambda group: (ranks[group.priority], -group.affected_interactions, group.key))
    return IncidentReport(
        confirmed_ids=confirmed_ids, cleared_ids=cleared_ids,
        scope=scope, agent_version=agent_version, interactions=sum(versions.values()),
        interactions_by_version=versions, affected_interactions=len(affected),
        verdict_counts=verdicts, confirmed_incidents=verdicts["failed"] + verdicts["fake_success"],
        uncertain_ids=uncertain_ids,
        excluded_by_origin=excluded, superseded_audits=superseded, incidents=incidents,
        tools=dict(tools), refund_exposure=ledger.summary(),
    )
