"""Python client for the AgentScope interaction webhook."""
from datetime import datetime, timedelta
from typing import Literal
from uuid import uuid4

import httpx


class AgentScopeClient:
    def __init__(self, base_url="http://127.0.0.1:8000", *, profile: Literal["general", "workspace"] = "workspace"):
        self.url = base_url.rstrip("/") + "/api/ingest"
        self.profile = profile

    def record(self, question, answer, *, version, model, started_at, latency_ms,
               tokens=None, external_id=None, context=""):
        """Use the same external_id and unchanged inputs to retry a delivery."""
        start = datetime.fromisoformat(started_at)
        end = start + timedelta(milliseconds=latency_ms)
        prompt = f"Prior conversation (context only)\n{context}\n\nCurrent question\n{question}" if context else question
        payload = {
            "external_id": external_id or uuid4().hex,
            "title": question[:100],
            "customer_name": "External chat",
            "agent_version": version,
            "agent_metrics": {"latency_ms": latency_ms, "tokens_used": tokens},
            "steps": [
                {"id": "prompt", "type": "user_message", "timestamp": started_at,
                 "title": "Question", "content": prompt},
                {"id": "reply", "type": "final_reply", "timestamp": end.isoformat(),
                 "title": "Agent reply", "content": answer,
                 "duration_ms": latency_ms, "metadata": {"model": model}},
            ],
        }
        response = httpx.post(self.url, params={"profile": self.profile}, json=payload, timeout=45)
        response.raise_for_status()
        return response.json()
