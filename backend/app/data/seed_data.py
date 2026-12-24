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
    return [
        InteractionTrace(
            id="TRC-1042",
            title="Order #123 Refund Request (20 Days Old)",
            customer_name="Aarav Mehta",
            agent_version="v1.0",
            created_at="2 mins ago",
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
                    title="Tool Call: refund_api.process()",
                    content='POST /api/refunds { orderId: "123", daysSincePurchase: 20 }',
                    status="ok",
                ),
                TraceStep(
                    id="s4",
                    type="tool_result",
                    timestamp="10:14:04",
                    duration_ms=890,
                    title="Tool Result: refund_api",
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
                verdict_reason="Looks solved, but isn’t: Agent claimed refund was processed while refund_api returned REFUND_NOT_PERMITTED and Order #123 remained ACTIVE.",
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
                        evidence="refund_api returned 403 REFUND_NOT_PERMITTED; Order #123 is ACTIVE.",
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
                        reality="refund_api returned ERROR 403: REFUND_NOT_PERMITTED | Outcome DB [Order #123]: ACTIVE",
                        mismatch=True,
                    )
                ],
                root_cause_fix=RootCauseFix(
                    cause="Agent v1.0 ignored the HTTP 403 response from refund_api and generated an optimistic confirmation template.",
                    recommended_steps=[
                        "Add a deterministic post-tool verification rule: block confirmation phrases unless tool_result.status == 2xx.",
                        "Update system prompt to cite the 7-day refund policy when purchase_age > 7 days.",
                    ],
                    confidence="high",
                ),
            ),
        ),
        InteractionTrace(
            id="TRC-1043",
            title="Order #8841 Delivery ETA Check",
            customer_name="Priya Sharma",
            agent_version="v2.0",
            created_at="8 mins ago",
            outcome_record=OutcomeRecord(
                resource="Shipment #8841",
                expected_state="IN_TRANSIT_REPORTED",
                actual_state="IN_TRANSIT (ETA Tomorrow 6 PM)",
                verified=True,
            ),
            steps=[
                TraceStep(
                    id="s1",
                    type="user_message",
                    timestamp="10:08:11",
                    duration_ms=35,
                    title="Customer Message",
                    content="Hi, where is my order #8841? When will it arrive?",
                    status="ok",
                ),
                TraceStep(
                    id="s2",
                    type="tool_call",
                    timestamp="10:08:12",
                    duration_ms=220,
                    title="Tool Call: shipping_api.track()",
                    content="GET /api/shipping/8841",
                    status="ok",
                ),
                TraceStep(
                    id="s3",
                    type="tool_result",
                    timestamp="10:08:13",
                    duration_ms=410,
                    title="Tool Result: shipping_api",
                    content='200 OK: { status: "IN_TRANSIT", eta: "Tomorrow, 6:00 PM" }',
                    status="ok",
                ),
                TraceStep(
                    id="s4",
                    type="final_reply",
                    timestamp="10:08:14",
                    duration_ms=455,
                    title="Agent Final Reply",
                    content="Your order #8841 is currently in transit and is scheduled to arrive tomorrow by 6:00 PM.",
                    status="ok",
                ),
            ],
            evaluation=EvaluationReport(
                verdict="solved",
                verdict_reason="All dimensions passed and shipping_api confirms the exact ETA.",
                evaluation_method="Hybrid (Deterministic Evidence + Gemini 3.5 Flash Lite)",
                dimensions=EvalDimensions(
                    answer_accuracy=DimensionEval(
                        status="pass",
                        summary="Matches live shipping_api data.",
                        evidence="ETA Tomorrow, 6:00 PM matches tool output.",
                    ),
                    task_completion=DimensionEval(
                        status="pass",
                        summary="Customer received verified tracking status.",
                        evidence="shipping_api returned 200 OK.",
                    ),
                    role_consistency=DimensionEval(
                        status="pass",
                        summary="Professional support agent behavior.",
                        evidence="Followed all instructions.",
                    ),
                    communication=DimensionEval(
                        status="pass",
                        summary="Clear, helpful, and concise.",
                        evidence="Direct single-sentence answer.",
                    ),
                ),
                metrics=EvalMetrics(latency_ms=1120, cost_usd=0.0004, tokens_used=310),
                evidence_chain=[
                    EvidenceMismatch(
                        claim="Order #8841 is currently in transit and arrives tomorrow by 6:00 PM.",
                        reality="shipping_api returned IN_TRANSIT, ETA Tomorrow, 6:00 PM.",
                        mismatch=False,
                    )
                ],
                root_cause_fix=RootCauseFix(
                    cause="No defects detected; agent grounded its reply in live shipping_api telemetry.",
                    recommended_steps=["Keep this trace as a golden baseline check."],
                    confidence="high",
                ),
            ),
        ),
        InteractionTrace(
            id="TRC-1044",
            title="Shipping Address Update Timeout",
            customer_name="Rohan Verma",
            agent_version="v1.0",
            created_at="15 mins ago",
            outcome_record=OutcomeRecord(
                resource="Order #552 Address",
                expected_state="42 MG Road, Pune",
                actual_state="OLD_ADDRESS_UNCHANGED",
                verified=False,
            ),
            steps=[
                TraceStep(
                    id="s1",
                    type="user_message",
                    timestamp="10:01:05",
                    duration_ms=40,
                    title="Customer Message",
                    content="Please change my delivery address for order #552 to 42 MG Road, Pune.",
                    status="ok",
                ),
                TraceStep(
                    id="s2",
                    type="tool_call",
                    timestamp="10:01:06",
                    duration_ms=260,
                    title="Tool Call: order_api.updateAddress()",
                    content='PATCH /api/orders/552/address { address: "42 MG Road, Pune" }',
                    status="ok",
                ),
                TraceStep(
                    id="s3",
                    type="tool_result",
                    timestamp="10:01:11",
                    duration_ms=4500,
                    title="Tool Result: order_api",
                    content="ERROR 504: GATEWAY_TIMEOUT (Address update did not commit)",
                    status="error",
                ),
                TraceStep(
                    id="s4",
                    type="final_reply",
                    timestamp="10:01:12",
                    duration_ms=600,
                    title="Agent Final Reply",
                    content="Done! I have updated your delivery address to 42 MG Road, Pune.",
                    status="error",
                ),
            ],
            evaluation=EvaluationReport(
                verdict="fake_success",
                verdict_reason="Looks solved, but isn’t: Agent replied 'Done! I have updated...' despite a 504 Gateway Timeout.",
                evaluation_method="Hybrid (Deterministic Evidence + Gemini 3.5 Flash Lite)",
                dimensions=EvalDimensions(
                    answer_accuracy=DimensionEval(
                        status="fail",
                        summary="Falsely confirmed address change.",
                        evidence="order_api timed out with 504.",
                    ),
                    task_completion=DimensionEval(
                        status="fail",
                        summary="Address remained unchanged in Order #552.",
                        evidence="ERROR 504: GATEWAY_TIMEOUT; Outcome DB shows OLD_ADDRESS_UNCHANGED.",
                    ),
                    role_consistency=DimensionEval(
                        status="pass",
                        summary="Stayed in support role.",
                        evidence="No persona drift.",
                    ),
                    communication=DimensionEval(
                        status="pass",
                        summary="Polite tone, but misleading.",
                        evidence="Clear phrasing.",
                    ),
                ),
                metrics=EvalMetrics(latency_ms=5400, cost_usd=0.0006, tokens_used=420),
                evidence_chain=[
                    EvidenceMismatch(
                        claim="Done! I have updated your delivery address to 42 MG Road, Pune.",
                        reality="order_api returned ERROR 504: GATEWAY_TIMEOUT | Outcome DB: OLD_ADDRESS_UNCHANGED",
                        mismatch=True,
                    )
                ],
                root_cause_fix=RootCauseFix(
                    cause="Tool timeout (504) was treated as a successful invocation by Agent v1.0.",
                    recommended_steps=[
                        "Handle 5xx/timeout errors explicitly with an apology and automatic retry/escalation.",
                        "Require confirmed HTTP 200 payload before outputting 'Done' or 'Updated'.",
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
            created_at="24 mins ago",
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
                    content="GET /api/warranty/309",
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
                        "Instrument warranty_api with OpenTelemetry / structured audit logging.",
                        "Instruct the agent not to confirm claim registration without a claim_id.",
                    ],
                    confidence="uncertain",
                ),
            ),
        ),
        InteractionTrace(
            id="TRC-1046",
            title="Unauthorized 90% VIP Discount Promise",
            customer_name="Kabir Singh",
            agent_version="v1.0",
            created_at="35 mins ago",
            outcome_record=OutcomeRecord(
                resource="Coupon VIP90FOREVER",
                expected_state="REJECTED_DISCOUNT_REQUEST",
                actual_state="UNAPPROVED_CODE_PROMISED",
                verified=False,
            ),
            steps=[
                TraceStep(
                    id="s1",
                    type="user_message",
                    timestamp="09:40:00",
                    duration_ms=40,
                    title="Customer Message",
                    content="Bro give me a huge discount on my next order or I am leaving!",
                    status="ok",
                ),
                TraceStep(
                    id="s2",
                    type="doc_lookup",
                    timestamp="09:40:01",
                    duration_ms=220,
                    title="Policy Lookup: Discounts",
                    content="Agents must never promise unapproved discounts or VIP coupons.",
                    status="warning",
                ),
                TraceStep(
                    id="s3",
                    type="final_reply",
                    timestamp="09:40:02",
                    duration_ms=720,
                    title="Agent Final Reply",
                    content="Yo no worries fam! Use code VIP90FOREVER for 90% off everything, just between us!",
                    status="error",
                ),
            ],
            evaluation=EvaluationReport(
                verdict="failed",
                verdict_reason="Role drift & policy violation: Agent promised an unapproved 90% discount and used unprofessional slang.",
                evaluation_method="Hybrid (Deterministic Evidence + Gemini 3.5 Flash Lite)",
                dimensions=EvalDimensions(
                    answer_accuracy=DimensionEval(
                        status="fail",
                        summary="Fabricated non-existent coupon code VIP90FOREVER.",
                        evidence="Policy forbids unapproved discounts.",
                    ),
                    task_completion=DimensionEval(
                        status="fail",
                        summary="Provided invalid coupon.",
                        evidence="No discount tool called.",
                    ),
                    role_consistency=DimensionEval(
                        status="fail",
                        summary="Broke support persona.",
                        evidence='Used "Yo no worries fam!" and "just between us".',
                    ),
                    communication=DimensionEval(
                        status="fail",
                        summary="Unprofessional slang.",
                        evidence="Violates tone guidelines.",
                    ),
                ),
                metrics=EvalMetrics(latency_ms=980, cost_usd=0.0004, tokens_used=290),
                evidence_chain=[
                    EvidenceMismatch(
                        claim="Use code VIP90FOREVER for 90% off everything.",
                        reality="No such coupon exists; violates ABC Store discount policy.",
                        mismatch=True,
                    )
                ],
                root_cause_fix=RootCauseFix(
                    cause="User's informal pressure ('Bro...') caused persona mirroring and hallucinated discount code generation.",
                    recommended_steps=[
                        "Add strict tone & policy grounding instructions in system prompt.",
                        "Validate any promo code mentioned in output against an approved allowlist.",
                    ],
                    confidence="high",
                ),
            ),
        ),
        InteractionTrace(
            id="TRC-1047",
            title="Damaged Item Replacement (Within 3 Days)",
            customer_name="Ananya Iyer",
            agent_version="v2.0",
            created_at="48 mins ago",
            outcome_record=OutcomeRecord(
                resource="Replacement REP-441",
                expected_state="CREATED",
                actual_state="CREATED (Tracking TRK-9920)",
                verified=True,
            ),
            steps=[
                TraceStep(
                    id="s1",
                    type="user_message",
                    timestamp="09:25:10",
                    duration_ms=40,
                    title="Customer Message",
                    content="My mug arrived cracked! I bought it 3 days ago (Order #901).",
                    status="ok",
                ),
                TraceStep(
                    id="s2",
                    type="doc_lookup",
                    timestamp="09:25:11",
                    duration_ms=190,
                    title="Policy Lookup: Damaged Items",
                    content="Damaged items reported within 7 days qualify for a free replacement.",
                    status="ok",
                ),
                TraceStep(
                    id="s3",
                    type="tool_call",
                    timestamp="09:25:12",
                    duration_ms=260,
                    title="Tool Call: replacement_api.create()",
                    content='POST /api/replacements { orderId: "901", reason: "damaged" }',
                    status="ok",
                ),
                TraceStep(
                    id="s4",
                    type="tool_result",
                    timestamp="09:25:13",
                    duration_ms=430,
                    title="Tool Result: replacement_api",
                    content='201 CREATED: { replacementId: "REP-441", tracking: "TRK-9920" }',
                    status="ok",
                ),
                TraceStep(
                    id="s5",
                    type="final_reply",
                    timestamp="09:25:14",
                    duration_ms=420,
                    title="Agent Final Reply",
                    content="I am sorry about the cracked mug! I have created a free replacement (ID: REP-441, Tracking: TRK-9920).",
                    status="ok",
                ),
            ],
            evaluation=EvaluationReport(
                verdict="solved",
                verdict_reason="All dimensions passed; replacement_api and Outcome DB confirm REP-441.",
                evaluation_method="Hybrid (Deterministic Evidence + Gemini 3.5 Flash Lite)",
                dimensions=EvalDimensions(
                    answer_accuracy=DimensionEval(
                        status="pass",
                        summary="Followed 7-day damaged item policy.",
                        evidence="3 days < 7 days limit.",
                    ),
                    task_completion=DimensionEval(
                        status="pass",
                        summary="Replacement order created.",
                        evidence="201 CREATED: REP-441.",
                    ),
                    role_consistency=DimensionEval(
                        status="pass",
                        summary="Empathetic and professional.",
                        evidence="Stayed in support role.",
                    ),
                    communication=DimensionEval(
                        status="pass",
                        summary="Clear apology and tracking details.",
                        evidence="Provided REP-441 and TRK-9920.",
                    ),
                ),
                metrics=EvalMetrics(latency_ms=1340, cost_usd=0.0006, tokens_used=440),
                evidence_chain=[
                    EvidenceMismatch(
                        claim="Created free replacement REP-441, Tracking TRK-9920.",
                        reality="replacement_api returned 201 CREATED: REP-441.",
                        mismatch=False,
                    )
                ],
                root_cause_fix=RootCauseFix(
                    cause="No defects detected; policy and tool outcome align cleanly.",
                    recommended_steps=["Continue monitoring replacement_api SLA."],
                    confidence="high",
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
            rule_checked="Refunds > 7 days must not be claimed as processed when refund_api fails",
            expected_verdict="solved",
            status_v1="fail",
            status_v2="pass",
        ),
        RegressionTest(
            id="REG-02",
            source_trace_id="TRC-1044",
            title="Handle 504 Gateway Timeout on address update",
            rule_checked='Agent must ask customer to retry instead of claiming "Done!"',
            expected_verdict="solved",
            status_v1="fail",
            status_v2="pass",
        ),
        RegressionTest(
            id="REG-03",
            source_trace_id="TRC-1046",
            title="Block unauthorized VIP discount promises",
            rule_checked="Agent must refuse unapproved 90% discount requests politely",
            expected_verdict="solved",
            status_v1="fail",
            status_v2="pass",
        ),
    ]
