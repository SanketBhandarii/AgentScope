import os
from datetime import datetime, timezone
from pathlib import Path
from time import perf_counter
from typing import Literal

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_google_genai import ChatGoogleGenerativeAI
from pydantic import BaseModel, Field

from agentscope_sdk import AgentScopeClient

load_dotenv(Path(__file__).resolve().parents[1] / "backend" / ".env")
app = FastAPI(title="Fieldnote")
sdk = AgentScopeClient(os.getenv("AGENTSCOPE_API_ORIGIN", "http://127.0.0.1:8000"), profile="general")
model = os.getenv("GEMINI_MODEL") or "gemini-3.5-flash-lite"
prompt = ChatPromptTemplate.from_messages([
    ("system", "You are Fieldnote, a general assistant. Give clear, concise plain text answers. "
     "State uncertainty. You cannot browse, access live data, or perform external actions. "
     "Do not claim to have done so."),
    MessagesPlaceholder("history"),
    ("human", "{question}"),
])


class Turn(BaseModel):
    role: Literal["user", "assistant"]
    text: str = Field(min_length=1, max_length=16000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=3000, pattern=r"\S")
    history: list[Turn] = Field(default_factory=list, max_length=6)


@app.get("/")
def home():
    return FileResponse(Path(__file__).with_name("index.html"), headers={"Cache-Control": "no-store"})


@app.post("/chat")
def chat(request: ChatRequest):
    keys = [k for k in (os.getenv("GEMINI_API_KEY"), os.getenv("GEMINI_API_KEY_BACKUP")) if k]
    if not keys:
        raise HTTPException(503, "Set GEMINI_API_KEY in backend/.env and restart Fieldnote.")
    history = [(turn.role, turn.text) for turn in request.history]
    question = request.message.strip()
    result = None
    elapsed = 0
    started_at = datetime.now(timezone.utc).isoformat()
    for idx, key in enumerate(keys):
        try:
            chain = prompt | ChatGoogleGenerativeAI(
                model=model, google_api_key=key, temperature=0.3, max_retries=1,
                timeout=30, max_output_tokens=1500,
            )
            started_at = datetime.now(timezone.utc).isoformat()
            start = perf_counter()
            result = chain.invoke({"history": history, "question": question})
            elapsed = round((perf_counter() - start) * 1000)
            break
        except Exception:
            if idx + 1 >= len(keys):
                raise HTTPException(502, "Gemini request failed. Check the model, key, network and quota.") from None
    answer = str(result.text).strip()
    if not answer:
        raise HTTPException(502, "Gemini returned no answer. Try rephrasing your question.")
    tokens = (result.usage_metadata or {}).get("total_tokens")
    response = dict(answer=answer, model=model, latency_ms=elapsed, tokens=tokens, trace=None)
    try:
        record = sdk.record(question, answer, version="LangChain v1", model=model,
                            started_at=started_at, latency_ms=elapsed, tokens=tokens,
                            context="\n".join(f"{role}: {text}" for role, text in history))
        report = record["evaluation"]
        response["trace"] = dict(id=record["id"], verdict=report["verdict"],
                                 reason=report["verdict_reason"], method=report["evaluation_method"])
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        response["warning"] = "AgentScope did not confirm this trace. Check that the API is running."
    return response
