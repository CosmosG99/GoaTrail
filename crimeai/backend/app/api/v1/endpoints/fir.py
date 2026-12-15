"""
FIR intake and analysis.

Investigating officers see the original narrative. Analysts see the PII-redacted
copy: they need the modus operandi, not the complainant's Aadhaar number.
"""

import hashlib
import re
import uuid
from dataclasses import asdict
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, Response, UploadFile, status
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text as sql

from app.api.v1.dependencies.auth import Analyst, CurrentUser, Officer, Viewer
from app.api.v1.uploads import read_capped
from app.core.config import settings
from app.core.exceptions import NotFoundError, ValidationError
from app.core.rate_limit import limiter
from app.core.security import UserRole
from app.db.redis import get_redis
from app.db.session import get_db
from app.models.fir import FIRReport
from app.nlp import evidence_verifier, gemini
from app.nlp.documents import SUPPORTED_TYPES, sniff_content_type
from app.nlp.multilingual import analyse
from app.repositories.fir_repository import FIRRepository
from app.schemas.fir import FIR_NUMBER_PATTERN, FIRCreateRequest, FIRListResponse, FIRResponse, normalise_fir_number
from app.services import twilio_whatsapp
from app.services.audit_service import record_audit
from app.services.nlp_service import NLPService
from app.services.storage import load_document, safe_filename
from app.services.evidence_search import search_evidence
from app.workers.dispatch import enqueue

router = APIRouter()
DbDep = Annotated[AsyncSession, Depends(get_db)]


def _service(db: DbDep, redis: Annotated[Redis, Depends(get_redis)]) -> NLPService:
    return NLPService(db, redis)


ServiceDep = Annotated[NLPService, Depends(_service)]


def to_response(fir: FIRReport, viewer: CurrentUser, with_highlights: bool = False) -> FIRResponse:
    sees_original = viewer.can(UserRole.POLICE)
    text = fir.raw_text if sees_original else (fir.redacted_text or "[narrative withheld until redaction completes]")
    return FIRResponse(
        id=fir.id,
        fir_number=fir.fir_number,
        crime_id=fir.crime_id,
        submitted_by=fir.submitted_by,
        incident_date=fir.incident_date,
        text=text,
        text_redacted=not sees_original,
        file_type=fir.file_type,
        file_sha256=fir.file_sha256,
        extracted_entities=fir.extracted_entities,
        extraction_confidence=fir.extraction_confidence,
        nlp_status=fir.nlp_status,
        nlp_error=fir.nlp_error if sees_original else None,
        language=fir.language,
        highlights=[asdict(h) for h in analyse(text).highlights] if with_highlights and text else None,
        has_document=bool(fir.file_url) and sees_original,
        created_at=fir.created_at,
        updated_at=fir.updated_at,
    )


@router.get("/", response_model=FIRListResponse)
async def list_firs(
    user: Analyst,
    db: DbDep,
    nlp_status: str | None = Query(None),
    my_reports: bool = Query(False),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
) -> FIRListResponse:
    items, total = await FIRRepository(db).list_firs(
        nlp_status=nlp_status, submitted_by=user.user_id if my_reports else None, limit=limit, offset=offset
    )
    return FIRListResponse(items=[to_response(f, user) for f in items], total=total)


@router.post("/", response_model=FIRResponse, status_code=status.HTTP_201_CREATED)
async def submit_fir(body: FIRCreateRequest, user: Officer, service: ServiceDep) -> FIRResponse:
    fir = await service.submit_text(
        body.fir_number, body.raw_text, user.user_id, crime_id=body.crime_id, incident_date=body.incident_date
    )
    return to_response(fir, user)


@router.get("/evidence")
async def list_evidence(user: Viewer, db: DbDep) -> list[dict]:
    columns = (
        "e.id, e.filename, e.category, e.reference, e.note, e.victim_phone, "
        "e.freeze_status, e.frozen_amount, e.frozen_at, e.ai_summary, e.ai_confidence, "
        "e.created_at, e.sha256, e.ocr_status, b.full_name AS bank_name"
    )
    if user.can(UserRole.POLICE):
        result = await db.execute(
            sql(f"SELECT {columns} FROM victim_evidence e LEFT JOIN users b ON b.id = e.bank_id ORDER BY e.created_at DESC LIMIT 100")
        )
    elif user.can(UserRole.ANALYST):
        result = await db.execute(
            sql(f"SELECT {columns} FROM victim_evidence e LEFT JOIN users b ON b.id = e.bank_id WHERE e.bank_id=:user ORDER BY e.created_at DESC LIMIT 100"),
            {"user": user.user_id},
        )
    else:
        result = await db.execute(
            sql("""SELECT e.id, e.note, e.ocr_status, e.reference, e.freeze_status, e.frozen_amount, e.frozen_at,
                   e.victim_phone, e.ai_summary, e.ai_confidence,
                   b.full_name AS bank_name,
                   CASE WHEN e.ocr_status = 'indexed' THEN
                       (SELECT sum(c.tokens) FROM victim_evidence_chunks c WHERE c.evidence_id=e.id)
                   END AS indexed_tokens
                   FROM victim_evidence e
                   LEFT JOIN users b ON b.id = e.bank_id
                   WHERE e.owner_id=:owner ORDER BY e.created_at DESC LIMIT 100"""),
            {"owner": user.user_id},
        )
    return [dict(row) for row in result.mappings()]


@router.get("/evidence/banks")
async def evidence_banks(user: Viewer, db: DbDep) -> list[dict]:
    rows = await db.execute(sql("SELECT id, full_name AS name FROM users WHERE role='analyst' AND is_active ORDER BY full_name"))
    return [dict(row) for row in rows.mappings()]


@router.get("/evidence/search")
async def evidence_search(request: Request, user: Analyst, db: DbDep, q: str = Query(min_length=2, max_length=160)) -> list[dict]:
    results = await search_evidence(db, q, bank_id=None if user.can(UserRole.POLICE) else user.user_id)
    await record_audit(db, request, user, action="evidence.search", resource_type="evidence",
                       metadata={"match_count": len(results)})
    return results


@router.post("/evidence/verify", summary="Verify that an uploaded document is valid cyber evidence matching the chosen category")
@limiter.limit("30/minute")
async def verify_evidence(
    request: Request,
    user: Viewer,
    file: Annotated[UploadFile, File()],
    category: Annotated[str, Form(max_length=30)],
) -> dict:
    if category not in evidence_verifier.VALID_EVIDENCE_CATEGORIES:
        raise ValidationError("Choose an evidence category.")
    data = await read_capped(file, settings.MAX_UPLOAD_BYTES)
    content_type = sniff_content_type(data)
    if content_type not in SUPPORTED_TYPES:
        raise ValidationError("Upload a PDF, PNG, JPEG, WebP, TIFF or UTF-8 text file.")
    return await evidence_verifier.verify_evidence_document(
        data, content_type, category, safe_filename(file.filename),
    )


@router.post("/evidence", status_code=status.HTTP_201_CREATED)
@limiter.limit("30/minute")
async def upload_evidence(
    request: Request, user: Viewer, db: DbDep,
    file: Annotated[UploadFile, File()],
    category: Annotated[str, Form(max_length=30)],
    reference: Annotated[str | None, Form(max_length=120)] = None,
    bank_id: Annotated[uuid.UUID | None, Form()] = None,
    note: Annotated[str | None, Form(max_length=500)] = None,
    victim_phone: Annotated[str | None, Form(max_length=32)] = None,
) -> dict:
    if category not in {"UPI Transaction Receipt", "Screenshot", "Bank statement", "Other proof"}:
        raise ValidationError("Choose an evidence category.")
    bank_name: str | None = None
    if bank_id is not None:
        recipient = await db.execute(sql("SELECT full_name FROM users WHERE id=:id AND role='analyst' AND is_active"), {"id": bank_id})
        bank_name = recipient.scalar_one_or_none()
        if bank_name is None:
            raise ValidationError("Choose an active Bank Profile.")
    elif (await db.execute(sql("SELECT EXISTS(SELECT 1 FROM users WHERE role='analyst' AND is_active)"))).scalar_one():
        raise ValidationError("Select the Bank Profile that should receive this evidence.")
    normalized_phone: str | None = None
    if victim_phone and victim_phone.strip():
        normalized_phone = twilio_whatsapp.normalize_whatsapp_number(victim_phone)
        if normalized_phone is None:
            raise ValidationError("Enter a valid WhatsApp phone number (e.g. +919876543210 or 9876543210).")
    data = await read_capped(file, settings.MAX_UPLOAD_BYTES)
    content_type = sniff_content_type(data)
    if content_type not in SUPPORTED_TYPES:
        raise ValidationError("Upload a PDF, PNG, JPEG, WebP, TIFF or UTF-8 text file.")
    safe_name = safe_filename(file.filename)
    verification = await evidence_verifier.verify_evidence_document(data, content_type, category, safe_name)
    if not verification["matches_category"]:
        detected = verification["detected_category"]
        if verification["is_valid_cyber_evidence"] and detected != category:
            raise ValidationError(
                f"{verification['reason']} Detected category: '{detected}'. Please switch the category to '{detected}' or upload the matching file."
            )
        raise ValidationError(
            f"Upload rejected: {verification['reason']}"
        )
    item = {"id": uuid.uuid4(), "owner": user.user_id, "bank_id": bank_id, "filename": safe_name,
            "category": category, "reference": (reference or "").strip() or None,
            "note": (note or "").strip() or None, "victim_phone": normalized_phone,
            "ai_summary": verification["summary"][:300],
            "ai_confidence": verification["confidence"],
            "content_type": content_type, "sha256": hashlib.sha256(data).hexdigest(), "data": data}
    await db.execute(sql(
        "INSERT INTO victim_evidence (id, owner_id, bank_id, filename, category, reference, note, victim_phone, ai_summary, ai_confidence, content_type, sha256, data) "
        "VALUES (:id, :owner, :bank_id, :filename, :category, :reference, :note, :victim_phone, :ai_summary, :ai_confidence, :content_type, :sha256, :data)"
    ), item)
    await db.commit()
    enqueue("app.workers.tasks.nlp_tasks.process_evidence", str(item["id"]))
    whatsapp = await twilio_whatsapp.notify_document_received(
        normalized_phone,
        reference=item["reference"],
        filename=item["filename"],
        bank_name=bank_name,
    )
    return {"id": item["id"], "ocr_status": "pending", "whatsapp": whatsapp, "verification": verification}


@router.get("/evidence/{evidence_id}/document")
async def evidence_document(
    evidence_id: uuid.UUID,
    request: Request,
    user: Analyst,
    db: DbDep,
    inline: bool = Query(False),
) -> Response:
    query = "SELECT filename, content_type, data FROM victim_evidence WHERE id = :id"
    params = {"id": evidence_id}
    if not user.can(UserRole.POLICE):
        query += " AND bank_id = :owner"
        params["owner"] = user.user_id
    row = (await db.execute(sql(query), params)).mappings().one_or_none()
    if row is None:
        raise NotFoundError("Evidence not found")
    await record_audit(db, request, user, action="evidence.read_document", resource_type="evidence", resource_id=str(evidence_id))
    disp = "inline" if inline else "attachment"
    return Response(row["data"], media_type=row["content_type"], headers={
        "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
        "Content-Disposition": f'{disp}; filename="{row["filename"]}"',
    })


@router.post("/upload", response_model=FIRResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("30/minute")
async def upload_fir(
    request: Request,
    user: Officer,
    service: ServiceDep,
    fir_number: Annotated[str, Form(max_length=200)],
    file: Annotated[UploadFile, File()],
    crime_id: Annotated[uuid.UUID | None, Form()] = None,
    incident_date: Annotated[datetime | None, Form()] = None,
    victim_phone: Annotated[str | None, Form(max_length=32)] = None,
) -> FIRResponse:
    fir_number = normalise_fir_number(fir_number)
    if not re.fullmatch(FIR_NUMBER_PATTERN, fir_number):
        raise ValidationError("FIR number needs at least 3 letters or digits, e.g. 14/2018 or PS-0014-2018")
    normalized_phone: str | None = None
    if victim_phone and victim_phone.strip():
        normalized_phone = twilio_whatsapp.normalize_whatsapp_number(victim_phone)
        if normalized_phone is None:
            raise ValidationError("Enter a valid WhatsApp phone number (e.g. +919876543210 or 9876543210).")
    data = await read_capped(file, settings.MAX_UPLOAD_BYTES)
    fir = await service.submit_document(
        fir_number, file.filename, data, user.user_id, crime_id=crime_id, incident_date=incident_date,
    )
    await twilio_whatsapp.notify_document_received(
        normalized_phone,
        reference=fir.fir_number,
        filename=safe_filename(file.filename),
    )
    return to_response(fir, user)


@router.get("/{fir_id}", response_model=FIRResponse)
async def get_fir(fir_id: uuid.UUID, request: Request, user: Analyst, db: DbDep) -> FIRResponse:
    fir = await FIRRepository(db).get_by_id(fir_id)
    if fir is None:
        raise NotFoundError("FIR not found")
    if user.can(UserRole.POLICE):
        await record_audit(db, request, user, action="fir.read_original", resource_type="fir", resource_id=str(fir_id))
    return to_response(fir, user, with_highlights=True)


@router.get("/{fir_id}/document", summary="Original uploaded document (police and above, audited)")
async def get_fir_document(fir_id: uuid.UUID, request: Request, user: Officer, db: DbDep) -> Response:
    fir = await FIRRepository(db).get_by_id(fir_id)
    if fir is None or not fir.file_url:
        raise NotFoundError("No document attached to this FIR")
    data = await load_document(fir.file_url)
    await record_audit(db, request, user, action="fir.read_document", resource_type="fir", resource_id=str(fir_id))
    return Response(
        data,
        media_type=fir.file_type or "application/octet-stream",
        headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
                 "Content-Disposition": f'inline; filename="{fir.fir_number.replace("/", "-")}"'},
    )


@router.post(
    "/{fir_id}/gemini-brief",
    summary="English translation and brief of this FIR by Gemini (PII redacted before sending, audited, cached)",
)
@limiter.limit("10/minute")
async def gemini_brief(
    fir_id: uuid.UUID, request: Request, user: Analyst, db: DbDep, refresh: bool = Query(False),
) -> dict:
    fir = await FIRRepository(db).get_by_id(fir_id)
    if fir is None:
        raise NotFoundError("FIR not found")
    cached = (fir.extracted_entities or {}).get("gemini")
    if cached and not refresh:
        return cached
    if not gemini.enabled():
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Gemini is not configured on this server")
    if not (fir.raw_text or "").strip():
        raise ValidationError("This FIR has no text yet; wait for OCR to finish")
    brief = await gemini.case_brief(fir.raw_text, fir.incident_date)
    # Reassign rather than mutate: the JSON column only notices a new value.
    fir.extracted_entities = {**(fir.extracted_entities or {}), "gemini": brief}
    await record_audit(db, request, user, action="fir.gemini_brief", resource_type="fir", resource_id=str(fir_id),
                       metadata={"model": brief["model"], "chars_sent": brief["chars_sent"],
                                 "redactions": brief["redactions"]})
    return brief


@router.post("/{fir_id}/reprocess", status_code=status.HTTP_202_ACCEPTED)
async def reprocess_fir(fir_id: uuid.UUID, user: Analyst, service: ServiceDep) -> dict:
    fir = await service.firs.get_by_id(fir_id)
    if fir is None:
        raise NotFoundError("FIR not found")
    if fir.nlp_status == "submitted_for_review" and not user.can(UserRole.POLICE):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Officer review required")
    task_id = await service.reprocess(fir_id)
    return {"message": "Reprocessing queued", "task_id": task_id}
