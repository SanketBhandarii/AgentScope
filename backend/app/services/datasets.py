"""Decode organizer datasets to the same representation as /api/evaluate/batch."""
import csv
import io
import json
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.models.schemas import BatchEvaluateRequest, EvaluateRequest


class DatasetRow(EvaluateRequest):
    model_config = ConfigDict(extra="forbid")


class DatasetRequest(BaseModel):
    format: Literal["json", "jsonl", "csv"]
    content: str = Field(min_length=1)
    columns: dict[str, str] = Field(default_factory=dict)


def parse_dataset(request: DatasetRequest) -> BatchEvaluateRequest:
    content = request.content.lstrip("\ufeff")
    items = []
    row = 1
    try:
        if request.format == "json":
            data = json.loads(content)
            if isinstance(data, dict):
                data = data.get("items", [data])
            if not isinstance(data, list):
                raise ValueError("Expected an array of interactions")
            records = enumerate(data, 1)
        elif request.format == "jsonl":
            records = ((i, line) for i, line in enumerate(content.splitlines(), 1) if line.strip())
        else:
            reader = csv.DictReader(io.StringIO(content), strict=True)
            headers = reader.fieldnames or []
            if len(headers) != len(set(headers)):
                raise ValueError("Duplicate CSV headers")
            if not set(request.columns).issubset(headers):
                raise ValueError("Unrecognized CSV header in mapping")
            mapped = [request.columns.get(h, h) for h in headers]
            if len(mapped) != len(set(mapped)) or not set(mapped).issubset(EvaluateRequest.model_fields):
                raise ValueError("Map each CSV column to a distinct request field")
            records = enumerate(reader, 2)
        for row, record in records:
            if request.format == "jsonl":
                record = json.loads(record)
            elif request.format == "csv":
                if None in record or None in record.values():
                    raise ValueError("Inconsistent CSV column count")
                record = {request.columns.get(k, k): v for k, v in record.items() if v.strip()}
                for field in ("steps", "agent_metrics", "outcome_record"):
                    if field in record:
                        record[field] = json.loads(record[field])
            item = DatasetRow.model_validate(record)
            if not item.steps:
                raise ValueError("Missing steps")
            items.append(item)
    except ValidationError as exc:
        raise HTTPException(422, {"row": row, "errors": exc.errors(include_input=False, include_url=False)}) from exc
    except (ValueError, csv.Error) as exc:
        raise HTTPException(422, f"Record {row}: {exc}") from exc
    if not items:
        raise HTTPException(422, "Empty dataset.")
    return BatchEvaluateRequest(items=items)
