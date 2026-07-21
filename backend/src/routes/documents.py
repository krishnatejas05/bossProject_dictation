"""Document upload + management + auto RAG ingest."""
import os
import uuid
from pathlib import Path
from typing import List

from fastapi import APIRouter, HTTPException, Depends, Request, UploadFile, File, status
from fastapi.responses import FileResponse

from ..db import get_db, COL_CASES, COL_DOCUMENTS, COL_CHUNKS
from ..deps import get_current_user, request_id_from
from ..models import Document, DocumentChunk, User
from ..services.document_extract import extract_text, chunk_text
from ..services.usage_service import audit, bump_usage


router = APIRouter(prefix="/cases/{case_id}/documents", tags=["documents"])

ALLOWED_MIME = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain",
}
ALLOWED_EXT = {".pdf", ".docx", ".txt"}


def _upload_dir(user_id: str, case_id: str) -> Path:
    base = os.environ.get("UPLOAD_DIR", "/app/backend/uploads")
    d = Path(base) / user_id / case_id
    d.mkdir(parents=True, exist_ok=True)
    return d


@router.get("", response_model=List[Document])
async def list_documents(case_id: str, user: User = Depends(get_current_user)):
    db = get_db()
    case = await db[COL_CASES].find_one({"_id": case_id, "owner_id": user.id})
    if not case:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Case not found")
    docs = await db[COL_DOCUMENTS].find({"case_id": case_id, "owner_id": user.id}).sort("created_at", -1).to_list(500)
    return [Document.from_mongo(d) for d in docs]


@router.post("/upload", response_model=Document, status_code=201)
async def upload_document(
    case_id: str,
    request: Request,
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
):
    db = get_db()
    case = await db[COL_CASES].find_one({"_id": case_id, "owner_id": user.id})
    if not case:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Case not found")

    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXT and (file.content_type or "") not in ALLOWED_MIME:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only PDF, DOCX or TXT allowed")

    max_mb = int(os.environ.get("MAX_UPLOAD_MB", "25"))
    contents = await file.read()
    if len(contents) > max_mb * 1024 * 1024:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                            f"File exceeds {max_mb}MB limit")

    storage_name = f"{uuid.uuid4().hex}{ext or ''}"
    dest = _upload_dir(user.id, case_id) / storage_name
    dest.write_bytes(contents)

    doc = Document(
        case_id=case_id,
        owner_id=user.id,
        filename=storage_name,
        original_name=file.filename or storage_name,
        mime_type=file.content_type or "application/octet-stream",
        size_bytes=len(contents),
        storage_path=str(dest),
    )
    await db[COL_DOCUMENTS].insert_one(doc.to_mongo())

    # Ingest into case knowledge base (RAG)
    pages = extract_text(str(dest), doc.mime_type)
    chunks_created = 0
    for page_no, page_text in pages:
        for i, ct in enumerate(chunk_text(page_text)):
            ch = DocumentChunk(
                case_id=case_id,
                document_id=doc.id,
                owner_id=user.id,
                chunk_index=chunks_created,
                chunk_text=ct,
                page_number=page_no,
                metadata={"original_name": doc.original_name},
                embedding_vector=[],
            )
            await db[COL_CHUNKS].insert_one(ch.to_mongo())
            chunks_created += 1
    await db[COL_DOCUMENTS].update_one(
        {"_id": doc.id},
        {"$set": {"text_extracted": bool(pages), "chunks_count": chunks_created}},
    )

    await bump_usage(user.id, documents_uploaded=1,
                     storage_consumed_bytes=len(contents),
                     embeddings_generated=chunks_created)
    await audit(user.id, "document.upload", "document", doc.id,
                request_id=request_id_from(request),
                metadata={"case_id": case_id, "size_bytes": len(contents), "chunks": chunks_created})

    new = await db[COL_DOCUMENTS].find_one({"_id": doc.id})
    return Document.from_mongo(new)


@router.get("/{document_id}/download")
async def download_document(case_id: str, document_id: str, user: User = Depends(get_current_user)):
    db = get_db()
    doc = await db[COL_DOCUMENTS].find_one({"_id": document_id, "case_id": case_id, "owner_id": user.id})
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found")
    p = Path(doc["storage_path"])
    if not p.exists():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "File missing")
    return FileResponse(str(p), media_type=doc.get("mime_type", "application/octet-stream"),
                        filename=doc.get("original_name", p.name))


@router.delete("/{document_id}")
async def delete_document(case_id: str, document_id: str, request: Request, user: User = Depends(get_current_user)):
    db = get_db()
    doc = await db[COL_DOCUMENTS].find_one({"_id": document_id, "case_id": case_id, "owner_id": user.id})
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found")
    try:
        Path(doc["storage_path"]).unlink(missing_ok=True)
    except Exception:
        pass
    await db[COL_CHUNKS].delete_many({"document_id": document_id})
    await db[COL_DOCUMENTS].delete_one({"_id": document_id})
    await audit(user.id, "document.delete", "document", document_id, request_id=request_id_from(request))
    return {"ok": True}
