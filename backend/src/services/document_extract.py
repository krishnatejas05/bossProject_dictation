"""Text extraction from uploaded PDF/DOCX/TXT documents."""
import io
from pathlib import Path
from typing import List, Tuple

from pypdf import PdfReader
from docx import Document as DocxDocument


def extract_text(storage_path: str, mime_type: str) -> List[Tuple[int, str]]:
    """Return list of (page_number, text). Page number is 1-based; DOCX/TXT use 1."""
    p = Path(storage_path)
    if not p.exists():
        return []

    mime = (mime_type or "").lower()
    name = p.name.lower()

    if mime == "application/pdf" or name.endswith(".pdf"):
        try:
            reader = PdfReader(str(p))
            out = []
            for i, page in enumerate(reader.pages, start=1):
                try:
                    txt = page.extract_text() or ""
                except Exception:
                    txt = ""
                if txt.strip():
                    out.append((i, txt))
            return out
        except Exception:
            return []

    if "wordprocessingml" in mime or name.endswith(".docx"):
        try:
            doc = DocxDocument(str(p))
            paras = [pp.text for pp in doc.paragraphs if pp.text.strip()]
            return [(1, "\n".join(paras))] if paras else []
        except Exception:
            return []

    if mime.startswith("text/") or name.endswith(".txt"):
        try:
            data = p.read_text(encoding="utf-8", errors="ignore")
            return [(1, data)] if data.strip() else []
        except Exception:
            return []

    return []


def chunk_text(text: str, chunk_size: int = 900, overlap: int = 150) -> List[str]:
    """Simple word-based chunker with overlap."""
    words = text.split()
    if not words:
        return []
    chunks = []
    i = 0
    while i < len(words):
        chunk = " ".join(words[i : i + chunk_size]).strip()
        if chunk:
            chunks.append(chunk)
        if i + chunk_size >= len(words):
            break
        i += chunk_size - overlap
    return chunks
