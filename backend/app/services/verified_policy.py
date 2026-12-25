"""Conservative fast paths. Decline to optimize if document structure is unclear."""
import re

from app.services.policy_scope import allowance_fallback

# Full questions only. Qualifiers, unrelated clauses and actions go to the scope model.
CLASS = re.compile(
    r"(?:how much (?:luggage|baggage) can i (?:carry|bring|take) in (economy|business)(?: class)?"
    r"|(?:what is (?:the )?)?(economy|business)(?: class)? (?:baggage|luggage) allowance)")
CALC = re.compile(
    r"i (?:am travelling|am traveling|fly) in (economy|business)(?: class)? with (\d{1,3}) kg "
    r"of checked (?:baggage|luggage)[.,]? how much (?:extra )?will i pay")
LIMIT = re.compile(r"(economy|business) passengers receive (\d+) kg checked baggage and \d+ kg cabin baggage\.?", re.I)
PRICE = re.compile(r"excess baggage costs (₹|\$|€|£)(\d+) per (?:kilogram|kg)\.?", re.I)


def local_answer(message, passages):
    q = " ".join(message.casefold().strip(" ?.!\n").split())
    calc = CALC.fullmatch(q)
    cabin = CLASS.fullmatch(q)
    if calc or cabin:
        name = calc[1] if calc else cabin[1] or cabin[2]
        limits = [p for p in passages if name in p.casefold() and re.search(r"baggage|luggage", p, re.I)]
        if len(limits) != 1 or not (limit := LIMIT.fullmatch(limits[0])):
            return None
        if not calc:
            return limits, ""
        prices = [p for p in passages if re.search(r"excess|overweight|additional baggage", p, re.I)]
        if len(prices) != 1 or not (price := PRICE.fullmatch(prices[0])):
            return None
        weight, included, rate = int(calc[2]), int(limit[2]), int(price[2])
        extra = max(0, weight - included)
        return limits + prices, (f"Excess baggage estimate: {price[1]}{extra * rate:,} "
                                 f"({extra} kg over {included} kg × {price[1]}{rate}/kg).")
    allowance = allowance_fallback(q, passages)
    if allowance:
        return allowance, ""

    # Direct FAQ lookup works across companies. Use only a single exact question
    # followed by an explicit answer, never a loose keyword match.
    if q.startswith(("what ", "how ", "when ", "where ", "can ", "do ", "is ")):
        answers = [p for i, p in enumerate(passages) if i and
                   passages[i-1].casefold().removeprefix("q: ").rstrip("?") == q and
                   p.casefold().startswith(("a: ", "answer: "))]
        if len(answers) == 1:
            return answers, ""
    return None


def cited_answer(evidence, calculation=""):
    quotes = [line + " [Policy]" for line in evidence]
    return "\n".join(([calculation] if calculation else []) + quotes)
