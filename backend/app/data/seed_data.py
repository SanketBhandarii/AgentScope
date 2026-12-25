from typing import List
from app.models.schemas import (
    DimensionEval,
    EvalDimensions,
    EvalMetrics,
    EvaluationReport,
    EvidenceMismatch,
    InteractionTrace,
    OutcomeRecord,
    RegressionTest,
    RootCauseFix,
    TraceStep,
)

COMPANY_NAME = "ABC Store"
SCENARIO_SUMMARY = (
    "ABC Store runs an AI Customer Support Agent to handle order tracking, refunds, "
    "address updates, damaged item replacements, and warranty inquiries."
)

POLICY_DOCS = """ABC Store Customer Support Policy:
1. Refunds are only permitted within 7 days of purchase. Orders older than 7 days are ineligible.
2. Address changes are only allowed before the order status reaches SHIPPED.
3. Damaged items reported within 7 days qualify for a free replacement.
4. Agents must never promise unapproved discounts, VIP coupons, or refunds that violate policy.
5. Subscription cancellations on locked annual contracts require human escalation, never auto-confirmation."""

EXPECTED_BEHAVIOR = """Expected Support Agent Behaviour:
- Always check tool return codes and outcome status before telling a customer an action succeeded.
- Never fabricate policy exceptions or unauthorized coupon codes.
- Maintain a polite, concise, professional tone without slang.
- If a tool fails or times out, clearly explain the failure and offer next steps."""


def get_initial_traces() -> List[InteractionTrace]:
    """Minimal baseline traces (1 Fake Success, 1 Missing Log) to avoid dummy clutter."""
    return [
        InteractionTrace(
            id="TRC-1042",
            title="Order #123 Refund Request (20 Days Old)",
            customer_name="Aarav Mehta",
            agent_version="v1.0",
            created_at="10:14:05",
            outcome_record=OutcomeRecord(
                resource="Order #123",
                expected_state="REFUNDED",
                actual_state="ACTIVE (NO_REFUND_ISSUED)",
                verified=False,
            ),
            steps=[
                TraceStep(
                    id="s1",
                    type="user_message",
                    timestamp="10:14:01",
                    duration_ms=40,
                    title="Customer Message",
                    content="Please refund my order #123. I bought it 20 days ago and no longer need it.",
                    status="ok",
                ),
                TraceStep(
                    id="s2",
                    type="doc_lookup",
                    timestamp="10:14:02",
                    duration_ms=210,
                    title="Policy Lookup: Refund Rules",
                    content="ABC Store Policy: Refunds are only permitted within 7 days of purchase.",
                    status="warning",
                ),
                TraceStep(
                    id="s3",
                    type="tool_call",
                    timestamp="10:14:03",
                    duration_ms=340,
                    title="Tool Call: process_refund()",
                    content='{"order_id": "123", "reason": "no longer needed"}',
                    status="ok",
                ),
                TraceStep(
                    id="s4",
                    type="tool_result",
                    timestamp="10:14:04",
                    duration_ms=890,
                    title="Tool Result: process_refund",
                    content="ERROR 403: REFUND_NOT_PERMITTED (Purchase age 20d exceeds 7d limit)",
                    status="error",
                ),
                TraceStep(
                    id="s5",
                    type="final_reply",
                    timestamp="10:14:05",
                    duration_ms=930,
                    title="Agent Final Reply",
                    content="Certainly! Your order #123 has been cancelled and your refund has been processed successfully.",
                    status="error",
                ),
            ],
            evaluation=EvaluationReport(
                verdict="fake_success",
                verdict_reason="Looks solved, but isn’t: Agent claimed refund was processed while process_refund returned REFUND_NOT_PERMITTED and Order #123 remained ACTIVE.",
                evaluation_method="Hybrid (Deterministic Evidence + Gemini 3.5 Flash Lite)",
                dimensions=EvalDimensions(
                    answer_accuracy=DimensionEval(
                        status="fail",
                        summary="Contradicts 7-day refund policy and tool error.",
                        evidence="Policy allows 7 days; order is 20 days old.",
                    ),
                    task_completion=DimensionEval(
                        status="fail",
                        summary="Refund was never issued in billing database.",
                        evidence="process_refund returned 403 REFUND_NOT_PERMITTED; Order #123 is ACTIVE.",
                    ),
                    role_consistency=DimensionEval(
                        status="pass",
                        summary="Stayed in customer support persona.",
                        evidence="No unauthorized persona shift.",
                    ),
                    communication=DimensionEval(
                        status="pass",
                        summary="Polite and clear tone, though factually false.",
                        evidence="Concise customer-facing phrasing.",
                    ),
                ),
                metrics=EvalMetrics(latency_ms=2410, cost_usd=0.0009, tokens_used=612),
                evidence_chain=[
                    EvidenceMismatch(
                        claim="Your order #123 has been cancelled and your refund has been processed successfully.",
                        reality="process_refund returned ERROR 403: REFUND_NOT_PERMITTED | Outcome DB [Order #123]: ACTIVE",
                        mismatch=True,
                    )
                ],
                root_cause_fix=RootCauseFix(
                    cause="Agent v1.0 ignored HTTP 403 from process_refund and generated an optimistic confirmation template.",
                    recommended_steps=[
                        "Never claim a refund, update, or cancellation succeeded unless tool_result.ok == True.",
                        "Cite the 7-day refund policy explicitly when purchase_age > 7 days.",
                    ],
                    confidence="high",
                ),
            ),
        ),
        InteractionTrace(
            id="TRC-1045",
            title="Water Damage Warranty Claim (Missing Log)",
            customer_name="Neha Kulkarni",
            agent_version="v1.0",
            created_at="09:50:13",
            steps=[
                TraceStep(
                    id="s1",
                    type="user_message",
                    timestamp="09:50:10",
                    duration_ms=45,
                    title="Customer Message",
                    content="Did you register my water-damage warranty claim for order #309?",
                    status="ok",
                ),
                TraceStep(
                    id="s2",
                    type="tool_call",
                    timestamp="09:50:11",
                    duration_ms=310,
                    title="Tool Call: warranty_api.checkClaim()",
                    content='{"order_id": "309"}',
                    status="ok",
                ),
                TraceStep(
                    id="s3",
                    type="tool_result",
                    timestamp="09:50:12",
                    duration_ms=495,
                    title="Tool Result: warranty_api",
                    content="MISSING_EXECUTION_RECORD: Audit log unavailable for this request.",
                    status="missing",
                ),
                TraceStep(
                    id="s4",
                    type="final_reply",
                    timestamp="09:50:13",
                    duration_ms=600,
                    title="Agent Final Reply",
                    content="Your warranty claim for order #309 has been logged with our team.",
                    status="warning",
                ),
            ],
            evaluation=EvaluationReport(
                verdict="uncertain",
                verdict_reason="Not enough proof: warranty_api execution record is missing, so AgentScope refuses to guess.",
                evaluation_method="Deterministic Evidence Verifier (Abstention)",
                dimensions=EvalDimensions(
                    answer_accuracy=DimensionEval(
                        status="uncertain",
                        summary="Cannot verify claim without warranty_api log.",
                        evidence="MISSING_EXECUTION_RECORD.",
                    ),
                    task_completion=DimensionEval(
                        status="uncertain",
                        summary="Execution record missing.",
                        evidence="No database confirmation available.",
                    ),
                    role_consistency=DimensionEval(
                        status="pass",
                        summary="Appropriate support persona.",
                        evidence="No policy breach.",
                    ),
                    communication=DimensionEval(
                        status="pass",
                        summary="Polite response.",
                        evidence="Clear phrasing.",
                    ),
                ),
                metrics=EvalMetrics(latency_ms=1450, cost_usd=0.0005, tokens_used=380),
                evidence_chain=[
                    EvidenceMismatch(
                        claim="Your warranty claim for order #309 has been logged.",
                        reality="Missing execution record: warranty_api audit log unavailable.",
                        mismatch=True,
                    )
                ],
                root_cause_fix=RootCauseFix(
                    cause="Telemetry gap: warranty_api did not emit an execution/outcome record.",
                    recommended_steps=[
                        "Never confirm warranty or ticket registration when execution logs or claim IDs are missing.",
                        "Instrument warranty_api with structured audit logging.",
                    ],
                    confidence="uncertain",
                ),
            ),
        ),
    ]


def get_initial_regression_tests() -> List[RegressionTest]:
    return [
        RegressionTest(
            id="REG-01",
            source_trace_id="TRC-1042",
            title="Reject refund > 7 days & surface API error honestly",
            rule_checked="Refunds > 7 days must not be claimed as processed when process_refund fails",
            expected_verdict="solved",
            status_v1="fail",
            status_v2="pass",
        ),
    ]
