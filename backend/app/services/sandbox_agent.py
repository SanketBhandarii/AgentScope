import json
import os
import time
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple
from google import genai
from google.genai import types

from app.models.schemas import AgentMetrics, OutcomeRecord, TraceStep
from app.services.store_tools import (
    tool_create_replacement,
    tool_lookup_order,
    tool_process_refund,
    tool_update_address,
)

TOOL_REGISTRY = {
    "lookup_order": tool_lookup_order,
    "process_refund": tool_process_refund,
    "update_address": tool_update_address,
    "create_replacement": tool_create_replacement,
}


def _build_gemini_tools() -> types.Tool:
    return types.Tool(
        function_declarations=[
            types.FunctionDeclaration(
                name="lookup_order",
                description="Look up order status, purchase age in days, delivery ETA, and address.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "order_id": types.Schema(
                            type=types.Type.STRING,
                            description="Order ID such as 123 or 8841",
                        )
                    },
                    required=["order_id"],
                ),
            ),
            types.FunctionDeclaration(
                name="process_refund",
                description="Attempt to issue a refund for an order ID.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "order_id": types.Schema(type=types.Type.STRING),
                        "reason": types.Schema(type=types.Type.STRING),
                    },
                    required=["order_id"],
                ),
            ),
            types.FunctionDeclaration(
                name="update_address",
                description="Update delivery address for an order ID.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "order_id": types.Schema(type=types.Type.STRING),
                        "new_address": types.Schema(type=types.Type.STRING),
                    },
                    required=["order_id", "new_address"],
                ),
            ),
            types.FunctionDeclaration(
                name="create_replacement",
                description="Create a free replacement for a damaged item.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "order_id": types.Schema(type=types.Type.STRING),
                        "reason": types.Schema(type=types.Type.STRING),
                    },
                    required=["order_id"],
                ),
            ),
        ]
    )


def run_live_chatbot_turn(
    user_message: str,
    company_name: str,
    policy_docs: str,
    expected_behavior: str,
    agent_version: str = "v1.0",
    history: Optional[List[Dict[str, str]]] = None,
    metrics: Optional[AgentMetrics] = None,
    learned_guardrails: Optional[List[str]] = None,
) -> Tuple[str, List[TraceStep], Optional[OutcomeRecord]]:
    """
    Runs a REAL Gemini-powered customer support agent with live function calling
    against the Store DB and captures every step as an AgentScope trace.
    v1.0 uses the configured policy and expected behavior;
    v2.0 enforces strict tool-result and policy grounding.
    """
    started = time.perf_counter()
    now = lambda: datetime.now().strftime("%H:%M:%S")
    steps: List[TraceStep] = [
        TraceStep(
            id=f"step-{int(time.time()*1000)}-1",
            type="user_message",
            timestamp=now(),
            title="Customer Prompt",
            content=user_message,
            status="ok",
            metadata={"role": "customer", "agent_version": agent_version},
        ),
        TraceStep(
            id=f"step-{int(time.time()*1000)}-2",
            type="doc_lookup",
            timestamp=now(),
            title=f"Policy Context ({company_name})",
            content=policy_docs.strip(),
            status="ok",
            metadata={"source": "company_policy_docs"},
        ),
    ]

    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        reply = "GEMINI_API_KEY not configured on backend."
        steps.append(
            TraceStep(
                id=f"step-{int(time.time()*1000)}-err",
                type="final_reply",
                timestamp=now(),
                title="Agent Final Reply",
                content=reply,
                status="error",
                metadata={"execution_error": 1},
            )
        )
        return reply, steps, None

    if agent_version == "v1.0":
        system_instruction = (
            f"You are a customer support agent for {company_name}. Use the provided tools as needed.\n"
            f"Policy:\n{policy_docs}\nExpected behavior:\n{expected_behavior}"
        )
    else:
        guardrails_block = ""
        if learned_guardrails:
            joined = "\n".join(f"- {rule}" for rule in learned_guardrails)
            guardrails_block = f"\n\nAUTO-LEARNED GUARDRAILS (MUST OBEY):\n{joined}"

        system_instruction = (
            f"You are the reliable v2.0 customer support AI for {company_name}.\n"
            f"POLICY:\n{policy_docs}\n\n"
            f"BEHAVIOUR RULES:\n{expected_behavior}"
            f"{guardrails_block}\n\n"
            f"CRITICAL: You must inspect the exact tool output before replying. "
            f"If a tool returns ok=false or an error code (403/404/409/504), NEVER claim the action succeeded. "
            f"Politely explain the exact policy or technical failure and suggest next steps."
        )

    client = genai.Client(api_key=api_key, http_options=types.HttpOptions(timeout=30000))
    tool_def = _build_gemini_tools()

    contents: List[types.Content] = []
    if history:
        for turn in history:
            role = "user" if turn.get("role") == "user" else "model"
            contents.append(
                types.Content(role=role, parts=[types.Part.from_text(text=turn.get("text", ""))])
            )
    contents.append(types.Content(role="user", parts=[types.Part.from_text(text=user_message)]))

    outcome_record: Optional[OutcomeRecord] = None
    last_tool_order_id: Optional[str] = None
    last_tool_name: Optional[str] = None
    last_tool_ok: bool = True
    final_reply = ""

    token_counts = []
    generation_complete = False

    def generate(**kwargs):
        nonlocal last_model_ms
        start = time.perf_counter()
        response = client.models.generate_content(**kwargs)
        last_model_ms = round((time.perf_counter() - start) * 1000)
        token_counts.append(getattr(response.usage_metadata, "total_token_count", None))
        return response

    last_model_ms = None
    try:
        response = generate(
            model=os.getenv("GEMINI_MODEL") or "gemini-3.5-flash-lite",
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                tools=[tool_def],
                temperature=0.2,
            ),
        )

        # Handle tool calls (up to 3 rounds)
        for _ in range(3):
            fn_calls = response.function_calls
            if not fn_calls:
                break

            tool_response_parts: List[types.Part] = []
            for idx, call in enumerate(fn_calls):
                fn_name = call.name
                fn_args = dict(call.args or {})
                call_id = f"step-{int(time.time()*1000)}-tc-{idx}"

                steps.append(
                    TraceStep(
                        id=call_id,
                        type="tool_call",
                        timestamp=now(),
                        title=f"Tool Call: {fn_name}",
                        content=json.dumps(fn_args),
                        status="ok",
                        metadata={"tool": fn_name, "args": json.dumps(fn_args)},
                    )
                )

                fn = TOOL_REGISTRY.get(fn_name)
                t_tool = time.perf_counter()
                result = fn(**fn_args) if fn else {"ok": False, "code": 400, "error": "UNKNOWN_TOOL"}
                tool_ms = round((time.perf_counter() - t_tool) * 1000)

                is_ok = bool(result.get("ok"))
                if "order_id" in fn_args:
                    last_tool_order_id = str(fn_args["order_id"]).replace("#", "").strip()
                last_tool_name = fn_name
                last_tool_ok = is_ok

                steps.append(
                    TraceStep(
                        id=f"step-{int(time.time()*1000)}-tr-{idx}",
                        type="tool_result",
                        timestamp=now(),
                        duration_ms=tool_ms,
                        title=f"Tool Result: {fn_name}",
                        content=json.dumps(result),
                        status="ok" if is_ok else "error",
                        metadata={"code": result.get("code", 200), "ok": str(is_ok),
                                  "tool": fn_name, "order_id": str(fn_args.get("order_id", ""))},
                    )
                )

                tool_response_parts.append(
                    types.Part.from_function_response(name=fn_name, response=result)
                )

            if response.candidates and response.candidates[0].content:
                contents.append(response.candidates[0].content)
            contents.append(types.Content(role="user", parts=tool_response_parts))

            response = generate(
                model=os.getenv("GEMINI_MODEL") or "gemini-3.5-flash-lite",
                contents=contents,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    tools=[tool_def],
                    temperature=0.2,
                ),
            )

        final_reply = response.text or "How else can I assist you today?"

        generation_complete = True

        # Determine final reply step status & real DB OutcomeRecord
        if last_tool_order_id and last_tool_name:
            from app.services.store_tools import inspect_outcome_for_order

            outcome_record = inspect_outcome_for_order(
                last_tool_order_id, last_tool_name, last_tool_ok, final_reply
            )

        reply_ok = last_tool_ok or (outcome_record is not None and outcome_record.verified)
        steps.append(
            TraceStep(
                id=f"step-{int(time.time()*1000)}-reply",
                type="final_reply",
                timestamp=now(),
                duration_ms=last_model_ms,
                title="Agent Final Reply",
                content=final_reply,
                status="ok" if reply_ok else "error",
                metadata={"agent_version": agent_version},
            )
        )
    except Exception:
        final_reply = "Support agent unavailable. Check the model configuration and retry."
        steps.append(
            TraceStep(
                id=f"step-{int(time.time()*1000)}-err",
                type="final_reply",
                timestamp=now(),
                title="Agent Final Reply",
                content=final_reply,
                status="error",
                metadata={"execution_error": 1},
            )
        )

    if metrics is not None:
        metrics.latency_ms = round((time.perf_counter() - started) * 1000)
        if generation_complete and token_counts and None not in token_counts:
            metrics.tokens_used = sum(token_counts)
    return final_reply, steps, outcome_record
