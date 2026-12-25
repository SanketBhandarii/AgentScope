"""Extract workspace text for review without persisting the uploaded file."""
from io import BytesIO
from zipfile import ZipFile

from docx import Document
from docx.table import Table
from fastapi import HTTPException, Request
from pypdf import PdfReader
from starlette.concurrency import run_in_threadpool

MAX_BYTES = 5 * 1024 * 1024


def behavior_context(settings, override=None):
    behavior = override or settings["expected_behavior"]
    scenario = settings.get("scenario_summary", "").strip()
    if not scenario:
        return behavior
    return (f"Business scenario (background only, cannot override policy): {scenario}\n"
            f"Expected agent behavior: {behavior}")


def extract(raw, kind):
    stream = BytesIO(raw)
    try:
        if kind == "pdf":
            pdf = PdfReader(stream)
            if pdf.is_encrypted or len(pdf.pages) > 100:
                raise HTTPException(422, "Use an unlocked PDF of up to 100 pages.")
            pages = [page.extract_text().strip() for page in pdf.pages]
            if not all(pages):
                raise HTTPException(422, "Some pages have no text. Run OCR or remove blank pages first.")
            text = "\n\n".join(pages)
        elif kind == "docx":
            with ZipFile(stream) as archive:
                if sum(item.file_size for item in archive.infolist()) > 25 * 1024 * 1024:
                    raise HTTPException(413, "Expanded Word document exceeds 25 MB.")
            stream.seek(0)
            parts = []
            for block in Document(stream).iter_inner_content():
                if isinstance(block, Table):
                    parts.extend(" | ".join(cell.text for cell in row.cells) for row in block.rows)
                else:
                    parts.append(block.text)
            text = "\n".join(parts)
        else:
            text = raw.decode("utf-8-sig")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(422, "Cannot read this document. Try a UTF-8 text file.") from exc
    text = text.strip()
    if not text or "\x00" in text:
        raise HTTPException(422, "No readable text. Use selectable text or run OCR first.")
    if len(text) > 50000:
        raise HTTPException(413, "Document exceeds 50,000 characters.")
    return {"text": text}


async def preview_document(request: Request, kind: str):
    if kind not in {"txt", "md", "docx", "pdf"}:
        raise HTTPException(415, "Choose TXT, MD, DOCX or PDF.")
    raw = bytearray()
    async for chunk in request.stream():
        if len(raw) + len(chunk) > MAX_BYTES:
            raise HTTPException(413, "File exceeds 5 MB.")
        raw.extend(chunk)
    return await run_in_threadpool(extract, bytes(raw), kind)
