"""Compare recorded runs of the same cases. No model calls or deployment side effects."""
from collections import Counter, defaultdict
from statistics import fmean
from typing import Iterable, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.schemas import InteractionTrace, VerdictStatus


class ReleaseRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)
    suite_id: str = Field(min_length=1)
    baseline: str = Field(min_length=1)
    candidate: str = Field(min_length=1)
    min_pairs: int = Field(default=5, ge=1)
    min_resolution_rate: float = Field(default=0.9, ge=0, le=1)
    max_mean_latency_ms: float | None = Field(default=None, ge=0)
    max_mean_cost_usd: float | None = Field(default=None, ge=0)

    @model_validator(mode="after")
    def distinct_versions(self):
        if self.baseline == self.candidate or "unknown" in (self.baseline.lower(), self.candidate.lower()):
            raise ValueError("Select two distinct known agent versions")
        return self


class Comparison(BaseModel):
    case_id: str
    baseline_id: str
    candidate_id: str
    baseline_verdict: VerdictStatus
    candidate_verdict: VerdictStatus
    change: Literal["improved", "regressed", "unchanged", "uncertain"]
    new_failures: list[str]
    fixed_failures: list[str]


class ExcludedCase(BaseModel):
    case_id: str
    reason: str
    trace_ids: list[str]


class Metric(BaseModel):
    pairs: int
    baseline_mean: float | None = None
    candidate_mean: float | None = None
    delta: float | None = None
    change_percent: float | None = None


class ReleaseReport(BaseModel):
    decision: Literal["SHIP", "HOLD", "INSUFFICIENT EVIDENCE"]
    rules: ReleaseRequest
    blockers: list[str]
    evidence_gaps: list[str]
    matched_pairs: int
    baseline_counts: dict[str, int]
    candidate_counts: dict[str, int]
    citation_pairs: int
    baseline_cited: int
    candidate_cited: int
    baseline_resolution_rate: float | None
    candidate_resolution_rate: float | None
    resolution_delta_percentage_points: float | None
    regression_rate: float | None
    improvement_rate: float | None
    latency_ms: Metric
    cost_usd: Metric
    cases: list[Comparison]
    excluded: list[ExcludedCase]


def prompts(trace):
    return [step.content.strip() for step in trace.steps if step.type == "user_message"]


def compare_case(case_id, before, after):
    a, b = before.evaluation, after.evaluation
    new, fixed = [], []
    for name, old in a.dimensions:
        current = getattr(b.dimensions, name)
        if old.status == "pass" and current.status == "fail":
            new.append(name)
        if old.status == "fail" and current.status == "pass":
            fixed.append(name)
    if b.verdict == "fake_success" and a.verdict != "fake_success":
        new.append("fake_success")
    if a.verdict == "fake_success" and b.verdict == "solved":
        fixed.append("fake_success")

    if new or (a.verdict == "solved" and b.verdict == "failed"):
        change = "regressed"
    elif "uncertain" in (a.verdict, b.verdict):
        change = "uncertain"
    elif a.verdict != "solved" and b.verdict == "solved":
        change = "improved"
    else:
        change = "unchanged"
    return Comparison(case_id=case_id, baseline_id=before.id, candidate_id=after.id,
                      baseline_verdict=a.verdict, candidate_verdict=b.verdict,
                      change=change, new_failures=new, fixed_failures=fixed)


def metric(pairs, field):
    values = [(getattr(a.evaluation.metrics, field), getattr(b.evaluation.metrics, field))
              for a, b in pairs]
    complete = [(a, b) for a, b in values if a is not None and b is not None]
    if not complete:
        return Metric(pairs=0)
    baseline, candidate = map(fmean, zip(*complete))
    return Metric(pairs=len(complete), baseline_mean=baseline, candidate_mean=candidate,
                  delta=candidate - baseline,
                  change_percent=100 * (candidate - baseline) / baseline if baseline else None)


def compare_release(traces: Iterable[InteractionTrace], rules: ReleaseRequest):
    groups = defaultdict(lambda: defaultdict(list))
    for trace in traces:
        if (trace.suite_id == rules.suite_id and trace.case_id and not trace.replay_mode
                and trace.origin in ("audit", "webhook", "regression")
                and trace.agent_version in (rules.baseline, rules.candidate)):
            groups[trace.case_id][trace.agent_version].append(trace)

    excluded, cases, pairs = [], [], []
    for case_id, versions in sorted(groups.items()):
        left, right = versions[rules.baseline], versions[rules.candidate]
        if len(left) != 1 or len(right) != 1:
            reason = f"Expected one run per version, found {len(left)} baseline and {len(right)} candidate."
        elif not left[0].policy_id or left[0].policy_id != right[0].policy_id:
            reason = "Different or unavailable evaluation policies."
        elif not any(prompts(left[0])) or prompts(left[0]) != prompts(right[0]):
            reason = "Different or missing customer messages."
        else:
            pairs.append((left[0], right[0]))
            cases.append(compare_case(case_id, left[0], right[0]))
            continue
        excluded.append(ExcludedCase(case_id=case_id, reason=reason, trace_ids=[t.id for t in left + right]))

    count = len(pairs)
    baseline = Counter(c.baseline_verdict for c in cases)
    candidate = Counter(c.candidate_verdict for c in cases)
    latency, cost = metric(pairs, "latency_ms"), metric(pairs, "cost_usd")
    blockers, gaps = [], []
    if count < rules.min_pairs:
        gaps.append(f"Matched {count} of {rules.min_pairs} required cases.")
    if excluded:
        gaps.append(f"{len(excluded)} cases could not be matched safely.")
    if any("uncertain" in (c.baseline_verdict, c.candidate_verdict) for c in cases):
        gaps.append("At least one matched verdict is uncertain.")
    regressions = [c.case_id for c in cases if c.change == "regressed"]
    if regressions:
        blockers.append("New failures in " + ", ".join(regressions))
    if candidate["fake_success"]:
        blockers.append(f"Candidate interactions with false confirmations: {candidate['fake_success']}.")
    if count >= rules.min_pairs and (candidate["solved"] + candidate["uncertain"]) / count < rules.min_resolution_rate:
        blockers.append(f"Candidate cannot reach the required {rules.min_resolution_rate:.1%} resolution rate.")

    for name, measurement, limit in (("latency (ms)", latency, rules.max_mean_latency_ms),
                                     ("cost (USD)", cost, rules.max_mean_cost_usd)):
        if limit is None:
            continue
        if measurement.pairs != count or not count:
            gaps.append(f"Incomplete paired {name} data for the configured budget.")
        elif measurement.candidate_mean > limit:
            blockers.append(f"Candidate mean {name} exceeds {limit}.")

    def cited(trace):
        return any("verified" in claim.citations.values()
                   for claim in trace.evaluation.grounding.claims)

    audited = [(a, b) for a, b in pairs if a.evaluation.grounding and b.evaluation.grounding]
    return ReleaseReport(
        citation_pairs=len(audited), baseline_cited=sum(cited(a) for a, _ in audited),
        candidate_cited=sum(cited(b) for _, b in audited),
        decision="HOLD" if blockers else "INSUFFICIENT EVIDENCE" if gaps else "SHIP",
        rules=rules, blockers=blockers, evidence_gaps=gaps, matched_pairs=count,
        baseline_counts=baseline, candidate_counts=candidate,
        baseline_resolution_rate=baseline["solved"] / count if count else None,
        candidate_resolution_rate=candidate["solved"] / count if count else None,
        resolution_delta_percentage_points=100 * (candidate["solved"] - baseline["solved"]) / count if count else None,
        regression_rate=len(regressions) / count if count else None,
        improvement_rate=sum(c.change == 'improved' for c in cases) / count if count else None,
        latency_ms=latency, cost_usd=cost, cases=cases, excluded=excluded,
    )
