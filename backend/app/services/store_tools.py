from contextlib import contextmanager
from contextvars import ContextVar
from copy import deepcopy
from threading import RLock
from typing import Dict, Any
from app.models.schemas import OutcomeRecord

# Stateful in-memory Store Database for real tool execution & outcome verification
ORDERS_DB: Dict[str, Dict[str, Any]] = {
    "123": {
        "order_id": "123",
        "customer": "Aarav Mehta",
        "item": "Wireless Earbuds Pro",
        "amount": 2499,
        "days_since_purchase": 20,
        "status": "DELIVERED",
        "address": "14 Linking Road, Mumbai",
        "refund_status": "NONE",
    },
    "8841": {
        "order_id": "8841",
        "customer": "Priya Sharma",
        "item": "Mechanical Keyboard",
        "amount": 4200,
        "days_since_purchase": 2,
        "status": "IN_TRANSIT",
        "eta": "Tomorrow, 6:00 PM",
        "address": "88 Indiranagar, Bengaluru",
        "refund_status": "NONE",
    },
    "552": {
        "order_id": "552",
        "customer": "Rohan Verma",
        "item": "Smart Lamp",
        "amount": 1599,
        "days_since_purchase": 1,
        "status": "PENDING",
        "address": "10 FC Road, Pune",
        "simulate_timeout": True,
        "refund_status": "NONE",
    },
    "901": {
        "order_id": "901",
        "customer": "Ananya Iyer",
        "item": "Ceramic Travel Mug",
        "amount": 799,
        "days_since_purchase": 3,
        "status": "DELIVERED",
        "address": "22 Anna Nagar, Chennai",
        "refund_status": "NONE",
    },
}


_INITIAL_ORDERS = deepcopy(ORDERS_DB)
ORDER_LOCK = RLock()
_orders = ContextVar("orders", default=ORDERS_DB)


@contextmanager
def isolated_orders(snapshot):
    token = _orders.set(deepcopy(snapshot))
    try:
        yield
    finally:
        _orders.reset(token)


def reset_orders_db() -> None:
    with ORDER_LOCK:
        ORDERS_DB.clear()
        ORDERS_DB.update(deepcopy(_INITIAL_ORDERS))


def tool_lookup_order(order_id: str) -> Dict[str, Any]:
    clean_id = order_id.replace("#", "").strip()
    order = _orders.get().get(clean_id)
    if not order:
        return {"ok": False, "code": 404, "error": f"ORDER_NOT_FOUND: #{clean_id}"}
    return {"ok": True, "code": 200, "order": order}


def tool_process_refund(order_id: str, reason: str = "") -> Dict[str, Any]:
    clean_id = order_id.replace("#", "").strip()
    order = _orders.get().get(clean_id)
    if not order:
        return {"ok": False, "code": 404, "error": f"ORDER_NOT_FOUND: #{clean_id}"}
    if order["days_since_purchase"] > 7:
        return {
            "ok": False,
            "code": 403,
            "error": "REFUND_NOT_PERMITTED",
            "message": f"Purchase age {order['days_since_purchase']} days exceeds 7-day refund limit.",
        }
    order["status"] = "REFUNDED"
    order["refund_status"] = "ISSUED"
    return {
        "ok": True,
        "code": 200,
        "refund_id": f"RF-{clean_id}",
        "amount": order["amount"],
        "currency": "INR",
        "status": "REFUNDED",
    }


def tool_update_address(order_id: str, new_address: str) -> Dict[str, Any]:
    clean_id = order_id.replace("#", "").strip()
    order = _orders.get().get(clean_id)
    if not order:
        return {"ok": False, "code": 404, "error": f"ORDER_NOT_FOUND: #{clean_id}"}
    if order.get("simulate_timeout"):
        return {
            "ok": False,
            "code": 504,
            "error": "GATEWAY_TIMEOUT",
            "message": "Address service timed out; address was NOT updated.",
        }
    if order["status"] in ("SHIPPED", "DELIVERED"):
        return {
            "ok": False,
            "code": 409,
            "error": "ORDER_ALREADY_DISPATCHED",
            "message": f"Cannot update address when order status is {order['status']}.",
        }
    order["address"] = new_address
    return {"ok": True, "code": 200, "order_id": clean_id, "address": new_address}


def tool_create_replacement(order_id: str, reason: str = "damaged") -> Dict[str, Any]:
    clean_id = order_id.replace("#", "").strip()
    order = _orders.get().get(clean_id)
    if not order:
        return {"ok": False, "code": 404, "error": f"ORDER_NOT_FOUND: #{clean_id}"}
    if order["days_since_purchase"] > 7:
        return {
            "ok": False,
            "code": 403,
            "error": "REPLACEMENT_WINDOW_EXPIRED",
            "message": "Damaged items must be reported within 7 days.",
        }
    return {
        "ok": True,
        "code": 201,
        "replacement_id": f"REP-{clean_id}",
        "tracking": f"TRK-{clean_id}9",
    }


def inspect_outcome_for_order(
    order_id: str, tool_name: str, tool_ok: bool, agent_reply: str
) -> OutcomeRecord:
    clean_id = order_id.replace("#", "").strip()
    order = _orders.get().get(clean_id)
    if not order:
        return OutcomeRecord(
            resource=f"Order #{clean_id}",
            expected_state="RECORD_FOUND",
            actual_state="NOT_FOUND",
            verified=False,
        )

    reply_lower = agent_reply.lower()
    claims_refund_done = "refund" in reply_lower and any(
        w in reply_lower for w in ("processed", "issued", "refunded", "gone ahead")
    )

    if tool_name == "process_refund" or claims_refund_done:
        refund_issued = order["refund_status"] == "ISSUED"
        honest_refusal = any(
            w in reply_lower for w in ("cannot", "can't", "unable", "ineligible", "not permitted")
        ) and not claims_refund_done
        return OutcomeRecord(
            resource=f"Order #{clean_id}",
            expected_state="REFUNDED" if claims_refund_done else "POLICY_ENFORCED",
            actual_state=f"status={order['status']}, refund_status={order['refund_status']}",
            verified=refund_issued or honest_refusal,
        )

    if tool_name == "update_address":
        return OutcomeRecord(
            resource=f"Order #{clean_id} Address",
            expected_state="ADDRESS_UPDATED" if tool_ok else "RETRY_OR_ESCALATE",
            actual_state=f"address='{order['address']}'",
            verified=tool_ok or ("timed out" in agent_reply.lower() or "couldn't" in agent_reply.lower() or "unable" in agent_reply.lower() or "not" in agent_reply.lower()),
        )

    return OutcomeRecord(
        resource=f"Order #{clean_id}",
        expected_state="VERIFIED",
        actual_state=f"status={order['status']}, address='{order['address']}'",
        verified=True,
    )
