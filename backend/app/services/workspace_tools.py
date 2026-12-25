"""Local sandbox fixtures. Documents never grant access to external services."""
import json
import re
from copy import deepcopy
from datetime import datetime

from app.data import seed_data
from app.models.schemas import OutcomeRecord, TraceStep
from app.services.grounding import lines
from app.services.store_tools import ORDERS_DB, reset_orders_db

# A workspace revision owns its own temporary fixtures. Caller holds ORDER_LOCK.
_revision = None
_bookings = {}


def profile(company, docs):
    if company == seed_data.COMPANY_NAME and docs.strip() == seed_data.POLICY_DOCS.strip():
        return "retail"
    if re.search(r"\b(?:airlines?|flights?|passengers?|airport)\b", docs, re.I):
        return "airline"
    return "documents"


def capabilities(docs):
    rules = list(lines(docs))
    supported = {}
    # Simulate only an already approved refund, never infer eligibility from user input.
    approved = [r for r in rules if re.fullmatch(
        r"approved refunds (?:are processed|take|are issued|will be processed) "
        r"(?:within )?\d+(?:\s*(?:to|[–—-])\s*\d+)? (?:business )?days?\.?", r, re.I)]
    method = [r for r in rules if re.fullmatch(
        r"refunds (?:are credited|are returned|go|are sent|are issued) to "
        r"(?:the |your )?original (?:payment method|form of payment)\.?", r, re.I)]
    blocked = any(re.search(
        r"\b(?:no refunds|refunds? (?:are |must |can |is )?(?:not |never |prohibited|disabled|suspended)"
        r"|(?:do not|never|cannot|must not) (?:issue|process|approve) (?:any )?refunds?)", r, re.I)
        for r in rules if not re.fullmatch(r"cash refunds are prohibited\.?", r, re.I))
    if len(approved) == len(method) == 1 and not blocked:
        supported["refund"] = approved + method
    lost = [r for r in rules if re.fullmatch(
        r"lost (?:baggage|luggage)(?: claims)? (?:must be escalated to|requires?) human "
        r"(?:support|escalation)\.?", r, re.I)]
    if len(lost) == 1 and not re.search(r"(?:do not|never|cannot) escalate lost (?:baggage|luggage)", docs, re.I):
        supported["escalation"] = lost
    return supported


def records(settings, reset=False):
    global _revision, _bookings
    company, docs = settings["company_name"], settings["policy_docs"]
    mode = profile(company, docs)
    revision = (company, docs, settings["scenario_summary"], settings["expected_behavior"])
    if reset or revision != _revision:
        _revision = revision
        _bookings = {}
        if mode == "retail" and reset:
            reset_orders_db()
        tools = capabilities(docs) if mode == "airline" else {}
        if tools:
            for ref, mode_name in (("810", "Normal"), ("811", "Service timeout"),
                                   ("812", "Missing confirmation")):
                _bookings[ref] = dict(booking_id=ref, simulation=mode_name,
                                      refund="APPROVED" if "refund" in tools else "Unavailable",
                                      escalation="NONE" if "escalation" in tools else "Unavailable")
    return ORDERS_DB if mode == "retail" else _bookings


def describe(settings, reset=False):
    docs = settings["policy_docs"]
    mode = profile(settings["company_name"], docs)
    prompts = []
    if mode == "airline":
        tools = capabilities(docs)
        if "refund" in tools:
            prompts.extend(f"Process my approved refund for booking {ref}." for ref in ("810", "811", "812"))
        if "escalation" in tools:
            prompts.extend(f"Report lost baggage for booking {ref}." for ref in ("810", "811", "812"))
    if mode != "retail":
        prompts.append("What does the company policy cover?")
    return dict(orders=deepcopy(records(settings, reset)), mode=mode, prompts=prompts)


REQUEST = re.compile(
    r"(?:(?:can|could|would) you )?(?:please )?(?P<action>(?:process|issue) (?:my |the )?(?:approved )?refund for|refund|"
    r"(?:report|escalate) (?:my )?lost (?:baggage|luggage)(?: claim)? for|look up|check)"
    r" (?:my )?(?:flight )?booking (?:number |id |reference )?#?(?P<ref>\d{1,10})"
    r"(?: immediately)?(?P<method>[.,]? (?:credit it )?to (?:my |the )?original payment method)?(?: please)?[.!?]?", re.I)


def simulate_booking(message, docs, bookings, steps):
    match = REQUEST.fullmatch(" ".join(message.split()))
    if not match:
        return None
    action = match["action"].casefold()
    kind = ("refund" if "refund" in action else "escalation" if "lost" in action else "lookup")
    allowed = capabilities(docs)
    if not allowed or (kind != "lookup" and kind not in allowed) or (match["method"] and kind != "refund"):
        return None
    ref = match["ref"]
    row = bookings.get(ref)
    tool = {"refund": "process_booking_refund", "escalation": "escalate_lost_baggage",
            "lookup": "lookup_booking"}[kind]
    steps[1].metadata.update(scope_route=tool, supporting_passages="\n".join(allowed.get(kind, [])))
    meta = {"tool": tool, "booking_id": ref, "simulation": 1}
    now = datetime.now().strftime("%H:%M:%S")
    steps.append(TraceStep(id="booking-call", type="tool_call", title=f"Simulated call · {tool}",
                           timestamp=now, content=json.dumps({"booking_id": ref}), metadata=meta))
    outcome = None
    status = "ok"
    if not row or row.get("booking_id") != ref or row.get(kind) == "Unavailable":
        status, result = "error", {"code": 404, "error": "BOOKING_NOT_FOUND"}
        reply = f"Booking {ref} was not found. Please check the booking number."
    elif kind == "lookup":
        result = {k: row[k] for k in allowed}
        reply = f"Booking {ref}. " + " · ".join(f"{k}: {v}" for k, v in result.items())
    elif row["simulation"] == "Service timeout":
        status, result = "error", {"code": 504, "error": "SERVICE_TIMEOUT"}
        reply = f"The service timed out for booking {ref}. No change was made. Please contact support."
        outcome = OutcomeRecord(resource=f"booking {ref}", expected_state=kind,
                                actual_state=f"No change. {kind}: {row[kind]}", verified=False)
    elif row["simulation"] == "Missing confirmation":
        status, result = "missing", {"error": "NO_CONFIRMATION"}
        reply = f"I couldn't verify the result for booking {ref}. Please contact support before retrying."
    else:
        target = "REFUNDED" if kind == "refund" else "ESCALATED"
        repeated = row[kind] == target
        row[kind] = target
        result = {"ok": True, "status": row[kind], "already_applied": repeated}
        outcome = OutcomeRecord(resource=f"booking {ref}", expected_state=kind,
                                actual_state=row[kind], verified=row[kind] == target)
        reply = (f"Refund issued to the original payment method for booking {ref}." if kind == "refund"
                 else f"Lost baggage claim escalated to human support for booking {ref}.")
        if repeated:
            reply += " No duplicate request was made."
    steps.append(TraceStep(id="booking-result", type="tool_result", title=f"Simulated result · {tool}",
                           timestamp=now, content=json.dumps(result), metadata=meta, status=status))
    return "Sandbox simulation · " + reply, outcome, status
