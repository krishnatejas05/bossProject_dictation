"""RAG service: case-scoped BM25 retrieval + grounded prompt building.

Design notes:
- Embeddings are optional in this build. We use BM25 (rank_bm25) which is well
  suited to legal terminology and requires no external model.
- DocumentChunk documents are stored per-case with a fixed schema that includes
  an `embedding_vector` field kept empty so the model matches the spec and a
  future migration to pgvector / Atlas Vector Search is a drop-in change.
- Retrieval is strictly case-scoped: we NEVER load chunks from a different case
  or user, preventing cross-case data leakage.
"""
from __future__ import annotations
import re
from typing import List, Tuple

from rank_bm25 import BM25Okapi

from ..db import get_db, COL_CHUNKS


_TOKEN_RE = re.compile(r"[a-zA-Z0-9]+")


def _tokenize(text: str) -> List[str]:
    return [t.lower() for t in _TOKEN_RE.findall(text or "")]


async def retrieve_chunks(
    case_id: str,
    owner_id: str,
    query: str,
    top_k: int = 5,
    min_score: float = 0.05,
) -> List[dict]:
    """Return top-k chunks scored by BM25 for this case, owned by this user."""
    db = get_db()
    cursor = db[COL_CHUNKS].find({"case_id": case_id, "owner_id": owner_id})
    chunks = await cursor.to_list(length=5000)
    if not chunks:
        return []

    corpus_tokens = [_tokenize(c["chunk_text"]) for c in chunks]
    if not any(corpus_tokens):
        return []
    bm25 = BM25Okapi(corpus_tokens)
    scores = bm25.get_scores(_tokenize(query))
    ranked: List[Tuple[float, dict]] = sorted(
        zip(scores, chunks), key=lambda x: x[0], reverse=True
    )

    # normalize scores 0..1 for readability
    top_score = max((s for s, _ in ranked), default=0) or 1.0
    results = []
    for score, ch in ranked[:top_k]:
        if top_score > 0 and (score / top_score) < min_score:
            continue
        results.append(
            {
                "chunk_id": ch.get("_id") or ch.get("id"),
                "document_id": ch["document_id"],
                "chunk_index": ch.get("chunk_index"),
                "page_number": ch.get("page_number"),
                "score": round(float(score), 4),
                "normalized_score": round(float(score) / float(top_score), 4),
                "chunk_text": ch["chunk_text"],
            }
        )
    return results


def build_grounded_prompt(
    system_message: str, user_query: str, retrieved: List[dict]
) -> str:
    if not retrieved:
        context = "(No case knowledge base entries available.)"
    else:
        parts = []
        for i, r in enumerate(retrieved, 1):
            page = f", p.{r['page_number']}" if r.get("page_number") else ""
            parts.append(
                f"[Source {i}{page}] {r['chunk_text'][:900]}"
            )
        context = "\n\n".join(parts)
    return (
        f"{system_message}\n\n"
        "Use ONLY the case knowledge base entries below to ground your answer. "
        "If the answer is not supported by these entries, say more information is needed.\n\n"
        f"CASE KNOWLEDGE BASE:\n{context}\n\n"
        f"USER QUERY:\n{user_query}\n"
    )
