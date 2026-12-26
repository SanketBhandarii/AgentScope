"""Small, read-only workflow executor for the current local SQLite workspace."""
from collections import Counter, defaultdict, deque
from datetime import datetime, timezone
import json
from time import perf_counter
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from app.models.schemas import InteractionTrace, VerdictStatus
from app.services.promises import inspect_promises


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)


class Node(Strict):
    id: str = Field(pattern=r"^[a-zA-Z0-9_-]{1,64}$")
    kind: Literal["manual", "load", "filter", "tools", "promises", "grounding", "quality", "summary"]
    x: float = Field(ge=-50000, le=50000)
    y: float = Field(ge=-50000, le=50000)
    source: Literal["external", "all", "sandbox", "audit", "webhook", "demo", "probe", "regression", "replay"] = "external"
    agent: str = Field(default="", max_length=80)
    limit: int = Field(default=25, ge=1, le=100)
    verdict: VerdictStatus | None = None
    dimension: Literal["all", "answer_accuracy", "task_completion", "role_consistency", "communication"] = "all"


class Edge(Strict):
    source: str = Field(max_length=64)
    target: str = Field(max_length=64)


class Graph(Strict):
    schema_version: Literal[1] = 1
    name: str = Field(min_length=1, max_length=90)
    description: str = Field(default="", max_length=300)
    archived: bool = False
    nodes: list[Node] = Field(max_length=30)
    edges: list[Edge] = Field(max_length=60)


def plan(graph):
    nodes = {n.id: n for n in graph.nodes}
    errors = {}
    inputs, outputs = defaultdict(list), defaultdict(list)
    if len(nodes) != len(graph.nodes):
        errors["graph"] = "Step IDs must be unique."
    if sum(n.kind == "manual" for n in graph.nodes) != 1:
        errors["graph"] = "Use exactly one manual trigger."
    for edge in graph.edges:
        a, b = nodes.get(edge.source), nodes.get(edge.target)
        if not a or not b:
            errors["graph"] = "Connection references a missing step."
            continue
        if a.id in inputs[b.id]:
            errors[b.id] = "Remove the duplicate connection."
            continue
        if (a.kind == "summary" or b.kind == "manual" or
                (a.kind == "manual") != (b.kind == "load")):
            errors[b.id] = "Connect trigger to load, then records to analysis or summary."
        inputs[b.id].append(a.id)
        outputs[a.id].append(b.id)
    sources = {n.source for n in nodes.values() if n.kind == "load"}
    if "sandbox" in sources and len(sources) > 1:
        errors["graph"] = "Run chatbot simulations separately from imported or webhook records."
    for n in nodes.values():
        if n.kind == "load" and n.source not in {"external", "all", "audit", "webhook", "sandbox"}:
            errors[n.id] = "Select imported records, webhooks or a separate chatbot test."
        if n.kind != "manual" and not inputs[n.id]:
            errors[n.id] = ("Connect an input in the inspector or remove this extra summary."
                            if n.kind == "summary" else "Connect an input in the inspector.")
        if n.kind != "summary" and len(inputs[n.id]) > 1:
            errors[n.id] = "Only summaries accept multiple inputs."
        if n.kind != "summary" and not outputs[n.id]:
            errors[n.id] = "Connect an output or finish with a summary."
        if n.kind == "filter" and not n.verdict:
            errors[n.id] = "Choose a verdict."
    pending = {k: len(inputs[k]) for k in nodes}
    queue = deque(k for k in nodes if not pending[k])
    order = []
    while queue:
        k = queue.popleft()
        order.append(nodes[k])
        for child in outputs[k]:
            pending[child] -= 1
            if not pending[child]:
                queue.append(child)
    for k, degree in pending.items():
        if degree:
            errors[k] = "Remove the cycle in this path."
    return errors, order, inputs


def now():
    return datetime.now(timezone.utc).isoformat()


def load_records(db, node, test):
    where, params = [], []
    # Legacy "all" definitions also exclude internally generated traces.
    external = node.source in {"external", "all"}
    if external:
        where.append("json_extract(data,'$.origin') IN ('audit','webhook')")
    for key, value in (("origin", "" if external else node.source),
                       ("agent_version", node.agent)):
        if value:
            where.append(f"json_extract(data,'$.{key}') = ?")
            params.append(value)
    sql = "SELECT data FROM traces" + (" WHERE " + " AND ".join(where) if where else "")
    rows = db.execute(sql + " ORDER BY rowid DESC LIMIT ?", (*params, 1 if test else node.limit))
    return [InteractionTrace.model_validate_json(row[0]) for row in rows]


def analyze(node, records):
    if node.kind == "load":
        return {"sources": dict(Counter(t.origin for t in records))}
    if node.kind == "tools":
        return {"tool results": dict(Counter(step.status for t in records
                for step in t.steps if step.type == "tool_result"))}
    if node.kind == "promises":
        return {"promise checks": dict(Counter(c.status for t in records
                for c in inspect_promises(t.steps, t.outcome_record).checks))}
    if node.kind == "grounding":
        reports = [t.evaluation.grounding for t in records]
        return {"claim checks": dict(Counter(c.status for r in reports if r for c in r.claims)),
                "missing reports": sum(r is None for r in reports)}
    if node.kind == "quality":
        return {name: dict(Counter(getattr(t.evaluation.dimensions, name).status for t in records))
                for name in ("answer_accuracy", "task_completion", "role_consistency", "communication")
                if node.dimension in ("all", name)}
    return {"verdicts": dict(Counter(t.evaluation.verdict for t in records))}


def execute(store, definition, test):
    graph = Graph.model_validate(definition["graph"])
    errors, order, inputs = plan(graph)
    if errors or graph.archived:
        raise HTTPException(422, "Restore and validate this workflow before running.")
    started = perf_counter()
    run = dict(id=uuid4().hex, workflow_id=definition["id"], revision=definition["revision"],
               graph=graph.model_dump(), started=now(), mode="test" if test else "manual",
               steps=[], status="completed")
    values, processed, results = {}, set(), {}
    with store.session() as db:
        for node in order:
            tic = perf_counter()
            step = dict(id=node.id, started=now(), inputs=inputs[node.id], output={}, trace_ids=[])
            run["steps"].append(step)
            if any(k not in values for k in inputs[node.id]):
                step.update(status="skipped", error="Upstream step failed.")
                continue
            try:
                if tic - started > 15:
                    raise TimeoutError
                records = list({t.id: t for k in inputs[node.id] for t in values[k]}.values())
                if node.kind == "load":
                    records = load_records(db, node, test)
                    processed.update(t.id for t in records)
                elif node.kind == "filter":
                    records = [t for t in records if t.evaluation.verdict == node.verdict]
                if node.kind == "summary":
                    results.update({t.id: t.evaluation.verdict for t in records})
                output = analyze(node, records) if node.kind != "manual" else {"trigger": run["mode"]}
                warn = node.kind != "manual" and not records
                if node.kind == "load" and not records:
                    step["message"] = ("No matching chatbot tests. Send a message in Live Chatbot or check the version filter."
                                       if node.source == "sandbox" else
                                       "No matching records. Import interactions, send a webhook or check the source and version.")
                if node.kind == "grounding" and output["missing reports"]:
                    warn = True
                step.update(output=output, trace_ids=[t.id for t in records],
                            status="warning" if warn else "completed")
                if warn and run["status"] != "failed":
                    run["status"] = "warning"
                values[node.id] = records
            except Exception as exc:
                run["status"] = "failed"
                step.update(status="failed", error="Time limit reached. Reduce the record limit."
                            if isinstance(exc, TimeoutError) else "Could not process records. Check source data and retry.")
            finally:
                step.update(ended=now(), ms=round((perf_counter()-tic)*1000, 2))
    run.update(ended=now(), ms=round((perf_counter()-started)*1000, 2),
               processed=len(processed), verdicts=dict(Counter(results.values())))
    with store.session(write=True) as db:
        db.execute("INSERT INTO workflow_runs VALUES (?,?)", (run["id"], json.dumps(run)))
    return run


def router(get_store):
    routes = APIRouter(prefix="/api", tags=["Workflows"])

    def read(db, key):
        row = db.execute("SELECT data FROM workflows WHERE id=?", (key,)).fetchone()
        if not row:
            raise HTTPException(404, "Workflow no longer exists.")
        return json.loads(row[0])

    @routes.get("/workflows")
    def library():
        with get_store().session() as db:
            return [json.loads(row[0]) for row in db.execute("SELECT data FROM workflows ORDER BY rowid DESC")]

    @routes.post("/workflows/validate")
    def validate(graph: Graph):
        return {"errors": plan(graph)[0]}

    @routes.post("/workflows")
    def save(graph: Graph, key: str = "", revision: int = 0):
        with get_store().session(write=True) as db:
            if key:
                if read(db, key)["revision"] != revision:
                    raise HTTPException(409, "A newer revision exists. Reopen the workflow.")
            elif revision:
                raise HTTPException(422, "New workflows start at revision zero.")
            key = key or uuid4().hex
            data = dict(id=key, revision=revision+1, graph=graph.model_dump(), updated=now())
            db.execute("INSERT OR REPLACE INTO workflows VALUES (?,?)", (key, json.dumps(data)))
            return data

    @routes.post("/workflows/{key}/delete")
    def delete(key: str, revision: int):
        with get_store().session(write=True) as db:
            if read(db, key)["revision"] != revision:
                raise HTTPException(409, "Workflow changed. Refresh first.")
            db.execute("DELETE FROM workflows WHERE id=?", (key,))
        return {"deleted": key}

    @routes.post("/workflows/{key}/run")
    def run(key: str, revision: int, test: bool = False):
        store = get_store()
        with store.session() as db:
            definition = read(db, key)
        if definition["revision"] != revision:
            raise HTTPException(409, "Workflow changed. Reopen it before running.")
        return execute(store, definition, test)

    @routes.get("/workflow-runs")
    def history():
        with get_store().session() as db:
            return [json.loads(row[0]) for row in db.execute(
                "SELECT data FROM workflow_runs ORDER BY rowid DESC LIMIT 100")]

    return routes
