"""Local OCR, token chunking, and retrieval of private evidence."""
from sqlalchemy import text as sql
from starlette.concurrency import run_in_threadpool

from app.core.exceptions import MLServiceError
from app.core.logging import get_logger
from app.ml.similarity.embeddings import embed_batch, embed_text
from app.nlp.documents import extract_text

logger = get_logger(__name__)


def chunk_evidence(text):
    import tiktoken
    from langchain_text_splitters import RecursiveCharacterTextSplitter

    encoding = tiktoken.get_encoding("cl100k_base")
    splitter = RecursiveCharacterTextSplitter.from_tiktoken_encoder(
        encoding_name="cl100k_base", chunk_size=350, chunk_overlap=50,
        allowed_special=set(), disallowed_special=(),
    )
    return [(chunk, len(encoding.encode(chunk, disallowed_special=()))) for chunk in splitter.split_text(text)]


async def index_evidence(db, evidence_id):
    row = (await db.execute(sql(
        "SELECT data, content_type FROM victim_evidence WHERE id=:id AND ocr_status='pending' FOR UPDATE SKIP LOCKED"
    ), {"id": evidence_id})).mappings().one_or_none()
    if row is None:
        return "skipped"
    method = None
    try:
        extracted = await run_in_threadpool(extract_text, row["data"], row["content_type"])
        method = extracted.method
        chunks = await run_in_threadpool(chunk_evidence, extracted.text[:1_000_000])
        status = "indexed" if chunks else "no_text"
    except Exception as exc:
        logger.warning("evidence_ocr_failed", evidence_id=str(evidence_id), error_type=type(exc).__name__)
        chunks, status = [], "failed"
    if chunks:
        try:
            vectors = await run_in_threadpool(embed_batch, [chunk for chunk, _ in chunks])
        except MLServiceError:
            vectors = [None] * len(chunks)
        await db.execute(sql(
            "INSERT INTO victim_evidence_chunks(evidence_id, position, content, tokens, embedding) "
            "VALUES (:id, :position, :content, :tokens, CAST(:vector AS vector))"
        ), [{"id": evidence_id, "position": index, "content": chunk, "tokens": tokens,
             "vector": str(vector) if vector is not None and len(vector) == 384 else None}
            for index, ((chunk, tokens), vector) in enumerate(zip(chunks, vectors, strict=True), start=1)])
    await db.execute(sql("UPDATE victim_evidence SET ocr_status=:status, ocr_method=:method WHERE id=:id"),
                     {"id": evidence_id, "status": status, "method": method})
    await db.commit()
    return status


async def search_evidence(db, query, bank_id=None):
    bank_scope = "AND e.bank_id = :bank" if bank_id is not None else ""
    params = {"query": query, "bank": bank_id}
    result = await db.execute(sql(f"""
        WITH matches AS (SELECT websearch_to_tsquery('simple', :query) AS terms)
        SELECT e.id, e.filename, e.reference, e.category, c.position, c.content, c.tokens
        FROM victim_evidence_chunks c
        JOIN victim_evidence e ON e.id = c.evidence_id
        CROSS JOIN matches
        WHERE to_tsvector('simple', c.content) @@ matches.terms {bank_scope}
        ORDER BY ts_rank_cd(to_tsvector('simple', c.content), matches.terms) DESC, e.created_at DESC, c.position
        LIMIT 12
    """), params)
    rows = [dict(row) for row in result.mappings()]
    if rows or not (await db.execute(sql(
        f"SELECT EXISTS(SELECT 1 FROM victim_evidence_chunks c JOIN victim_evidence e ON e.id=c.evidence_id "
        f"WHERE c.embedding IS NOT NULL {bank_scope})"
    ), params)).scalar_one():
        return rows
    try:
        vector = await run_in_threadpool(embed_text, query)
    except MLServiceError:
        return []
    if len(vector) != 384:
        return []
    similar = await db.execute(sql(f"""
        SELECT e.id, e.filename, e.reference, e.category, c.position, c.content, c.tokens
        FROM victim_evidence_chunks c JOIN victim_evidence e ON e.id = c.evidence_id
        WHERE c.embedding IS NOT NULL AND c.embedding <=> CAST(:vector AS vector) < 0.22 {bank_scope}
        ORDER BY c.embedding <=> CAST(:vector AS vector), e.created_at DESC, c.position
        LIMIT 12
    """), {**params, "vector": str(vector)})
    return [dict(row) for row in similar.mappings()]
