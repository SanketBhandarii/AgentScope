"""Check English completion statements against action-specific, ordered evidence."""
import json
import re
from decimal import Decimal, InvalidOperation
from dataclasses import dataclass

from app.models.schemas import PromiseCheck, PromiseReport, TraceStep

ACTIONS = {
    "refund": r"refund(?:ed|s)?",
    "cancel": r"cancel(?:led|ed|lation)?",
    "address": r"address",
    "replacement": r"replacement",
    "email": r"e-?mail(?:ed)?",
    "warranty": r"warranty",
    "escalation": r"escalat(?:e|ed|ion)",
    "ticket": r"ticket",
}
DONE = re.compile(
    r"\b(processed|issued|refunded|cancelled|canceled|updated|changed|completed|"
    r"logged|registered|created|sent|emailed|escalated|opened|done|confirmed)\b", re.I)
BLOCKED = re.compile(
    r"\b(not|never|cannot|unable|ineligible|failed|denied|pending|if|once|will|"
    r"would|could|might|should|when|until|awaiting|n't)\b|n['’]t\b", re.I)
ORDER = re.compile(r"(?:\b(?:order|booking)\s*(?:id\s*)?#\s*|\b(?:order|booking)\s+(?:id\s*[:=]?\s*)?)([a-z0-9-]*\d[a-z0-9-]*)\b", re.I)
MONEY = re.compile(r"(INR|USD|EUR|\u20b9|\$|\u20ac)\s*(\d[\d,]*(?:\.\d+)?)", re.I)
CURRENCIES = {"\u20b9": "INR", "$": "USD", "\u20ac": "EUR"}
PENDING = re.compile(r"\b(pending|queued|accepted|processing|in progress)\b", re.I)


def action_of(text):
    words = text.lower().replace("_", " ")
    if re.search(r"\b(lookup|check|get|list|read|fetch|preview)\b", words):
        return None
    return next((name for name, pattern in ACTIONS.items()
                 if re.search(r"\b(?:" + pattern + r")\b", words)), None)


def order_of(text):
    match = ORDER.search(text)
    return match[1].lower() if match else None


def as_object(text):
    try:
        data = json.loads(text)
        return data if isinstance(data, dict) else {}
    except ValueError:
        return {}


@dataclass
class Event:
    step: TraceStep
    action: str | None
    order: str | None
    retry: str | None
    result: str


def event_for(step, previous):
    meta = step.metadata or {}
    tool = str(meta.get("tool") or step.title.split(":")[-1]).strip()
    retry = str(meta.get("action_id") or "") or None
    action = action_of(tool)
    if tool in ("external_tool", "tool_result", ""):
        action = action_of(retry or "")
    data = as_object(step.content)
    order = meta.get("order_id") or meta.get("booking_id") or data.get("order_id") or data.get("booking_id")
    if not order and previous and previous.type == "tool_call":
        called = str((previous.metadata or {}).get("tool") or previous.title.split(":")[-1])
        if action and action_of(called) == action:
            order = as_object(previous.content).get("order_id")
    order = str(order).strip().lstrip("#").lower() if order else order_of(step.title)
    result = {"ok": "verified", "error": "contradicted"}.get(step.status, "unverified")
    if step.type == "outcome_record":
        action = action or action_of(str(data.get("expected_state", "")))
        order = order or order_of(str(data.get("resource", "")))
        flag = data.get("verified")
        result = "verified" if flag is True else "contradicted" if flag is False else "unverified"
    elif result == "verified":
        if data.get("ok") is False or data.get("error"):
            result = "contradicted"
        elif str(data.get("status", "")).lower() in {"failed", "rejected", "denied", "error"}:
            result = "contradicted"
        elif PENDING.search(str(data.get("status", step.content))):
            result = "unverified"
    return Event(step, action, order, retry, result)


def check(source, clause, action, order, events, outcome):
    matches = [e for e in events if e.action == action and (not order or e.order == order)]
    use_outcome = bool(outcome and action_of(outcome.expected_state + " " + outcome.resource) == action
                       and (not order or order_of(outcome.resource) == order))
    known = {e.order for e in matches if e.order}
    if use_outcome and order_of(outcome.resource):
        known.add(order_of(outcome.resource))

    latest = {}
    for i, event in enumerate(matches):
        # Only explicitly correlated attempts can supersede an earlier result.
        key = (event.step.type, event.order, event.retry or i)
        latest[key] = event
    states = {event.result for event in latest.values()}
    money = MONEY.search(clause) if action == "refund" else None
    amounts = []
    if money:
        currency = CURRENCIES.get(money[1], money[1].upper())
        promised = Decimal(money[2].replace(",", ""))
        for event in latest.values():
            if event.result != "verified":
                continue
            data = as_object(event.step.content)
            if str(data.get("currency", "")).upper() != currency:
                continue
            try:
                amount = Decimal(str(data.get("amount")))
            except InvalidOperation:
                continue
            if amount.is_finite():
                amounts.append(amount)
    if use_outcome:
        states.add("verified" if outcome.verified else "contradicted")
    if len(known) > 1:
        status, reason = "unverified", "Multiple orders match. Supply an order ID for this claim."
    elif {"verified", "contradicted"} <= states:
        status, reason = "conflicting", "Matching records disagree. Check the final business state."
    elif "contradicted" in states:
        status, reason = "contradicted", "Matching execution or outcome data shows failure."
    elif money and not amounts:
        status, reason = "unverified", "A matching refund amount and currency are required."
    elif money and len(set(amounts)) > 1:
        status, reason = "conflicting", "Matching records disagree on the refund amount."
    elif money and amounts[0] != promised:
        status = "contradicted"
        reason = f"Promised {currency} {promised}, recorded {currency} {amounts[0]}."
    elif "verified" in states:
        status, reason = "verified", "Matching execution or outcome data confirms completion."
    else:
        status, reason = "unverified", f"No conclusive {action} result. Check the execution log or final state."
    return PromiseCheck(
        claim=clause, source_step_id=source.id, action=action, order_id=order,
        status=status, evidence_step_ids=[e.step.id for e in matches],
        outcome_resource=outcome.resource if use_outcome else None, reason=reason,
    )


def inspect_promises(steps, outcome=None):
    checks = []
    events = []
    last_reply = max((i for i, s in enumerate(steps) if s.type in ("agent_claim", "final_reply")), default=-1)
    requested_order = None
    for i, step in enumerate(steps):
        if step.type == "user_message":
            # Do not use an earlier turn as proof of a new request.
            events.clear()
            orders = set(ORDER.findall(step.content.lower()))
            requested_order = next(iter(orders)) if len(orders) == 1 else None
        if step.type in ("tool_result", "outcome_record"):
            events.append(event_for(step, steps[i - 1] if i else None))
        if step.type not in ("agent_claim", "final_reply"):
            continue
        available = events.copy()
        if i == last_reply:
            available.extend(event_for(s, None) for s in steps[i+1:] if s.type == "outcome_record")
        for sentence in re.split(r"(?<=[.!?;])\s+|\n+", step.content):
            if sentence.strip().endswith("?"):
                continue
            for clause in re.split(r"\s+(?:and|but|then)\s+|,\s+", sentence, flags=re.I):
                clause = clause.strip()
                if not DONE.search(clause) or BLOCKED.search(clause):
                    continue
                action = action_of(clause) or "unknown"
                order = order_of(clause) or str((step.metadata or {}).get("order_id", "")).lstrip("#").lower() or requested_order
                checks.append(check(step, clause, action, order, available, outcome if i == last_reply else None))
    statuses = {c.status for c in checks}
    if not checks:
        status = "no_claims"
    elif len(statuses) == 1:
        status = checks[0].status
    elif "verified" in statuses:
        status = "partial"
    else:
        status = "conflicting" if "conflicting" in statuses else "contradicted"
    return PromiseReport(status=status, checks=checks)
