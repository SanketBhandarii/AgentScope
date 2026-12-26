from typing import Dict, List, Literal, Optional, Union
from pydantic import BaseModel, Field, PrivateAttr, model_validator

VerdictStatus = Literal["solved", "fake_success", "failed", "uncertain"]
DimensionStatus = Literal["pass", "fail", "uncertain"]
StepType = Literal[
    "user_message",
    "doc_lookup",
    "tool_call",
    "tool_result",
    "outcome_record",
    "agent_claim",
    "final_reply",
]
StepHealth = Literal["ok", "error", "warning", "missing"]


class TraceStep(BaseModel):
    id: str
    type: StepType
    timestamp: str
    duration_ms: Optional[int] = Field(None, ge=0)
    title: str
    content: str
    status: StepHealth = "ok"
    metadata: Optional[Dict[str, Union[str, int, float]]] = None


    @model_validator(mode="after")
    def require_result_status(self):
        if self.type == "tool_result" and "status" not in self.model_fields_set:
            self.status = "missing"
        return self


class OutcomeRecord(BaseModel):
    resource: str
    expected_state: str
    actual_state: str
    verified: bool


class PromiseCheck(BaseModel):
    claim: str
    source_step_id: str
    action: str
    order_id: Optional[str] = None
    status: Literal["verified", "contradicted", "unverified", "conflicting"]
    evidence_step_ids: List[str]
    outcome_resource: Optional[str] = None
    reason: str


class PromiseReport(BaseModel):
    status: Literal["no_claims", "verified", "partial", "contradicted", "unverified", "conflicting"]
    checks: List[PromiseCheck]


class DimensionEval(BaseModel):
    status: DimensionStatus
    summary: str
    evidence: str


class EvidenceMismatch(BaseModel):
    claim: str
    reality: str
    mismatch: bool


class RootCauseFix(BaseModel):
    cause: str
    recommended_steps: List[str]
    confidence: Literal["high", "medium", "uncertain"]


class AgentMetrics(BaseModel):
    latency_ms: Optional[int] = Field(None, ge=0)
    cost_usd: Optional[float] = Field(None, ge=0, allow_inf_nan=False)
    tokens_used: Optional[int] = Field(None, ge=0)


class EvalMetrics(AgentMetrics):
    evaluation_latency_ms: Optional[int] = None
    evaluation_tokens_used: Optional[int] = None
    evaluation_cost_usd: Optional[float] = None


class EvalDimensions(BaseModel):
    answer_accuracy: DimensionEval
    task_completion: DimensionEval
    role_consistency: DimensionEval
    communication: DimensionEval


class Passage(BaseModel):
    source: str
    step_id: Optional[str] = None
    text: str
    relation: Literal["supports", "contradicts", "related", "unrelated"]
    freshness: Literal["expired", "current", "unknown"] = "unknown"


class GroundingClaim(BaseModel):
    text: str
    step_id: str
    status: Literal["supported", "contradicted", "unsupported", "conflicting"]
    passages: List[Passage]
    citations: Dict[str, str]


class GroundingReport(BaseModel):
    policy_available: bool
    claims: List[GroundingClaim]
    checked_on: str


class EvaluationReport(BaseModel):
    grounding: Optional[GroundingReport] = None
    promises: Optional[PromiseReport] = None
    verdict: VerdictStatus
    verdict_reason: str
    evaluation_method: str
    dimensions: EvalDimensions
    metrics: EvalMetrics
    evidence_chain: List[EvidenceMismatch]
    root_cause_fix: RootCauseFix


TraceOrigin = Literal["audit", "webhook", "sandbox", "demo", "probe", "replay", "legacy", "regression"]


class ComparisonFields(BaseModel):
    suite_id: Optional[str] = Field(None, pattern=r"\S")
    case_id: Optional[str] = Field(None, pattern=r"\S")

    @model_validator(mode="after")
    def require_pair(self):
        if (self.suite_id is None) != (self.case_id is None):
            raise ValueError("Provide suite_id and case_id together")
        return self


class InteractionTrace(ComparisonFields):
    evaluation_profile: Literal["workspace", "general"] = "workspace"
    policy_id: Optional[str] = None
    proposed_rule: Optional[str] = None
    origin: TraceOrigin = "legacy"
    external_id: Optional[str] = Field(None, min_length=1, pattern=r"\S")
    _replay_context: Optional[dict] = PrivateAttr(default=None)
    replay_mode: Optional[Literal["snapshot", "simulation"]] = None
    id: str
    title: str
    customer_name: str
    agent_version: str = Field("unknown", min_length=1)
    created_at: str
    recorded_at: Optional[str] = None
    steps: List[TraceStep]
    outcome_record: Optional[OutcomeRecord] = None
    evaluation: EvaluationReport


class RegressionTest(BaseModel):
    id: str
    source_trace_id: str
    title: str
    rule_checked: str
    expected_verdict: VerdictStatus
    last_suite: Optional[str] = None
    status_v1: Literal["unrun", "fail", "pass", "uncertain"] = "unrun"
    status_v2: Literal["unrun", "fail", "pass", "uncertain"] = "unrun"


class EvaluateRequest(ComparisonFields):
    external_id: Optional[str] = Field(None, min_length=1, pattern=r"\S")
    agent_metrics: Optional[AgentMetrics] = None
    title: Optional[str] = "Fresh Interaction Audit"
    customer_name: Optional[str] = "Customer"
    agent_version: str = Field("unknown", min_length=1)
    steps: List[TraceStep]
    outcome_record: Optional[OutcomeRecord] = None
    policy_docs: Optional[str] = None
    expected_behavior: Optional[str] = None


class CreateRegressionRequest(BaseModel):
    trace_id: str


class SimulateLiveRequest(BaseModel):
    scenario: Literal[
        "refund_expired",
        "address_timeout",
        "unauthorized_discount",
        "missing_warranty_log",
        "valid_replacement",
    ]
    agent_version: Literal["v1.0", "v2.0"] = "v1.0"
    custom_message: Optional[str] = None


class WorkspaceContext(BaseModel):
    company_name: str
    scenario_summary: str
    policy_docs: str
    expected_behavior: str
    active_guardrails: List[str] = Field(default_factory=list)
    traces: List[InteractionTrace]
    regression_tests: List[RegressionTest]


class CounterfactualReplayResponse(BaseModel):
    before_trace: InteractionTrace
    after_trace: InteractionTrace
    learned_rule: str
    regression_test: RegressionTest
    active_guardrails: List[str]


class AutoProbeResponse(BaseModel):
    generated_prompts: List[str]
    traces: List[InteractionTrace]


class WorkspaceConfigUpdate(BaseModel):
    company_name: str
    scenario_summary: str
    policy_docs: str
    expected_behavior: str


class SandboxChatRequest(BaseModel):
    message: str
    agent_version: Literal["v1.0", "v2.0"] = "v1.0"
    customer_name: str = "Judge (Live)"
    history: Optional[List[Dict[str, str]]] = None


class SandboxChatResponse(BaseModel):
    reply: str
    trace: InteractionTrace
    orders: Dict[str, Dict[str, object]]


class IngestWebhookRequest(ComparisonFields):
    external_id: Optional[str] = Field(None, min_length=1, pattern=r"\S")
    agent_metrics: Optional[AgentMetrics] = None
    title: Optional[str] = None
    customer_name: str = "External User"
    agent_version: str = Field("unknown", min_length=1)
    customer_message: Optional[str] = None
    agent_reply: Optional[str] = None
    tool_calls: Optional[List[Dict[str, object]]] = None
    steps: Optional[List[TraceStep]] = None
    outcome_record: Optional[OutcomeRecord] = None


class BatchEvaluateRequest(BaseModel):
    items: List[EvaluateRequest]
