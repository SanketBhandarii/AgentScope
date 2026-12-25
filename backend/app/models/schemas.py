from typing import Dict, List, Literal, Optional, Union
from pydantic import BaseModel, Field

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
    duration_ms: int = 120
    title: str
    content: str
    status: StepHealth = "ok"
    metadata: Optional[Dict[str, Union[str, int, float]]] = None


class OutcomeRecord(BaseModel):
    resource: str
    expected_state: str
    actual_state: str
    verified: bool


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


class EvalMetrics(BaseModel):
    latency_ms: int
    cost_usd: float
    tokens_used: int


class EvalDimensions(BaseModel):
    answer_accuracy: DimensionEval
    task_completion: DimensionEval
    role_consistency: DimensionEval
    communication: DimensionEval


class EvaluationReport(BaseModel):
    verdict: VerdictStatus
    verdict_reason: str
    evaluation_method: str
    dimensions: EvalDimensions
    metrics: EvalMetrics
    evidence_chain: List[EvidenceMismatch]
    root_cause_fix: RootCauseFix


class InteractionTrace(BaseModel):
    id: str
    title: str
    customer_name: str
    agent_version: Literal["v1.0", "v2.0"] = "v1.0"
    created_at: str
    steps: List[TraceStep]
    outcome_record: Optional[OutcomeRecord] = None
    evaluation: EvaluationReport


class RegressionTest(BaseModel):
    id: str
    source_trace_id: str
    title: str
    rule_checked: str
    expected_verdict: VerdictStatus
    status_v1: Literal["fail", "pass"]
    status_v2: Literal["fail", "pass"]


class EvaluateRequest(BaseModel):
    title: Optional[str] = "Fresh Interaction Audit"
    customer_name: Optional[str] = "Customer"
    agent_version: Literal["v1.0", "v2.0"] = "v1.0"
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


class IngestWebhookRequest(BaseModel):
    title: Optional[str] = None
    customer_name: str = "External User"
    agent_version: Literal["v1.0", "v2.0"] = "v1.0"
    customer_message: Optional[str] = None
    agent_reply: Optional[str] = None
    tool_calls: Optional[List[Dict[str, object]]] = None
    steps: Optional[List[TraceStep]] = None
    outcome_record: Optional[OutcomeRecord] = None


class BatchEvaluateRequest(BaseModel):
    items: List[EvaluateRequest]
