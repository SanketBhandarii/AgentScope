"""Local, conservative policy evidence checks. Never consult a later workspace revision."""
import re
from datetime import datetime, timezone, date

from app.services.verified_policy import LIMIT, PRICE
from app.models.schemas import GroundingClaim, GroundingReport, Passage

CITE = re.compile(r"\[([\w.:-]+)\]")
TOPIC = re.compile(r"\b(refund|return|replacement|warranty|discount|delivery|shipping|cancellation|address|exchange|fee|subscription|ticket|payment|coupon)s?\b", re.I)
WINDOW = re.compile(r"\b(\d{1,4})[ -]+(day|hour|month|year)s?\b", re.I)
RULE = re.compile(r"\b(policy|eligible|allowed|permitted|available|require[sd]?|must|may|can|window|qualify|guaranteed|entitled|free|valid|within|accepted|only)\b", re.I)
QUALIFIER = re.compile(r"\b(if|unless|except|international|domestic|premium|vip|member|damaged|after|before|business|working|at least|not|never|ineligible|denied|cannot|nonrefundable|no|shipping|processing|arrive|paid|issued|processed)\b", re.I)


def lines(text):
    for part in re.split(r"\n+|(?<=[.!?])\s+(?!\[)", text):
        line = re.sub(r"^\s*(?:[-*]|\d+[.)])\s+", "", part).strip()
        if line:
            yield line


def clean(text):
    return " ".join(CITE.sub("", text).casefold().strip(" .!?").split())


def topics(text):
    return {t.lower() for t in TOPIC.findall(clean(text))}


def window(text):
    # Restrict numerical entailment to simple, unqualified eligibility windows.
    text = clean(text)
    matches = WINDOW.findall(text)
    if len(matches) != 1 or QUALIFIER.search(text) or len(topics(text)) != 1:
        return None
    if not re.search(r"\b(within|window|up to|allow(?:ed)?|permitted|eligible|valid|accepted)\b", text):
        return None
    if not topics(text) <= {"refund", "return", "warranty", "exchange", "replacement"}:
        return None
    # An extra condition or benefit cannot be inferred from a matching number.
    vocabulary = {"a", "an", "the", "are", "is", "only", "within", "up", "to", "of",
                  "purchase", "date", "permitted", "eligible", "allowed", "accepted",
                  "valid", "window", "for", "available", "has", "have", "you", "our"}
    remainder = TOPIC.sub("", WINDOW.sub("", text))
    if set(re.findall(r"\w+", remainder)) - vocabulary:
        return None
    value, unit = matches[0]
    return int(value), unit


def baggage_rule(text):
    # Match only fully scoped, unqualified rules. Never compare different cabins.
    text = clean(text)
    if match := LIMIT.fullmatch(text):
        return ("allowance", match[1]), tuple(map(int, re.findall(r"\d+", text)))
    if match := PRICE.fullmatch(text):
        return ("price", match[1]), (int(match[2]),)
    return None


def relation(claim, passage):
    if clean(claim) == clean(passage):
        return "supports"
    if rule := baggage_rule(claim):
        other = baggage_rule(passage)
        if not other or rule[0] != other[0]:
            return "unrelated"
        return "supports" if rule[1] == other[1] else "contradicts"
    if not topics(claim).intersection(topics(passage)):
        return "unrelated"
    a, b = window(claim), window(passage)
    if a and b and a[1] == b[1]:
        return "supports" if a == b else "contradicts"
    return "related"


def freshness(metadata, today):
    try:
        expiry = date.fromisoformat(str(metadata.get("valid_until", "")))
    except ValueError:
        return "unknown"
    return "expired" if expiry < today else "current"


def audit(steps, policy=None):
    today = datetime.now(timezone.utc).date()
    docs = []
    if policy:
        docs.append(("Evaluation policy", None, list(lines(policy)), "unknown"))
    claims = []
    for step in steps:
        if step.type == "doc_lookup" and step.status == "ok":
            meta = step.metadata or {}
            docs.append((str(meta.get("source") or step.id), step.id,
                         list(lines(step.content)), freshness(meta, today)))
        if step.type not in ("agent_claim", "final_reply"):
            continue
        for text in lines(step.content):
            refs = CITE.findall(text)
            if text.endswith("?") or not (refs or baggage_rule(text) or (topics(text) and (RULE.search(text) or WINDOW.search(text)))):
                continue
            passages = []
            for source, step_id, chunks, age in docs:
                for chunk in chunks:
                    link = relation(text, chunk)
                    if link == "unrelated" and source not in refs and step_id not in refs:
                        continue
                    passages.append(Passage(source=source, step_id=step_id, text=chunk,
                                             relation=link, freshness=age))
            # The policy used for this audit has priority over retrieved text.
            rules = {p.relation for p in passages if p.step_id is None}
            retrieved = {p.relation for p in passages if p.step_id and p.freshness != "expired"}
            if {"supports", "contradicts"} <= rules:
                status = "conflicting"
            elif "contradicts" in rules:
                status = "contradicted"
            elif "contradicts" in retrieved:
                status = "conflicting"
            elif "supports" in rules or "supports" in retrieved:
                status = "supported"
            else:
                status = "unsupported"
            citations = {}
            for ref in refs:
                selected = [p for p in passages if p.step_id and ref in (p.source, p.step_id)]
                links = {p.relation for p in selected if p.freshness != "expired"}
                if not selected:
                    result = "missing"
                elif not links:
                    result = "expired"
                elif "contradicts" in links:
                    result = "conflicting"
                elif "supports" in links:
                    result = "verified"
                else:
                    result = "unsupported"
                citations[ref] = result
            claims.append(GroundingClaim(text=text, step_id=step.id, status=status,
                                         passages=passages, citations=citations))
    return GroundingReport(claims=claims, policy_available=bool(policy), checked_on=today.isoformat())
