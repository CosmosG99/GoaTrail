"""Link analysis: identifiers (vehicles, phones, UPI IDs) that connect separate cases."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import text as sql
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.dependencies.auth import Analyst, Officer
from app.core.exceptions import NotFoundError, ValidationError
from app.core.rate_limit import limiter
from app.core.security import UserRole
from app.db.session import get_db
from app.nlp import gemini, groq_chat
from app.services import entity_graph, twilio_whatsapp
from app.services.bank_intelligence import bank_summaries
from app.services.audit_service import record_audit
from app.services.freeze_packet import build_packet

router = APIRouter()
DbDep = Annotated[AsyncSession, Depends(get_db)]


@router.get("/banks")
async def banks(user: Analyst, db: DbDep) -> list[dict]:
    return await bank_summaries(db)


@router.get("/banks/twilio-status", summary="Whether Twilio WhatsApp alerts are configured")
async def banks_twilio_status(user: Analyst) -> dict:
    return twilio_whatsapp.status_summary()


@router.get("/banks/evidence-queue", summary="Victim evidence submissions awaiting or after bank transaction freeze")
async def banks_evidence_queue(user: Analyst, db: DbDep) -> list[dict]:
    base_sql = """
        SELECT e.id, e.filename, e.category, e.reference, e.note, e.victim_phone,
               e.freeze_status, e.frozen_amount, e.frozen_at, e.ai_summary, e.ai_confidence, e.created_at,
               COALESCE(b.full_name, 'Goa Cyber Nodal Desk') AS bank_name
        FROM victim_evidence e
        LEFT JOIN users b ON b.id = e.bank_id
    """
    if user.can(UserRole.POLICE):
        rows = await db.execute(sql(f"{base_sql} ORDER BY e.created_at DESC LIMIT 50"))
    else:
        rows = await db.execute(
            sql(f"{base_sql} WHERE e.bank_id = :bank_id OR e.bank_id IS NULL ORDER BY e.created_at DESC LIMIT 50"),
            {"bank_id": user.user_id},
        )
    out = []
    for row in rows.mappings():
        d = dict(row)
        if d.get("frozen_at"):
            d["frozen_at"] = d["frozen_at"].isoformat()
        if d.get("created_at"):
            d["created_at"] = d["created_at"].isoformat()
        out.append(d)
    return out


class BankFreezeRequest(BaseModel):
    crime_id: uuid.UUID | None = None
    evidence_id: uuid.UUID | None = None
    bank: str = Field(..., min_length=2, max_length=120)
    reference: str = Field(..., min_length=1, max_length=120)
    amount: float | None = Field(default=None, ge=0)
    victim_phone: str | None = Field(default=None, max_length=32)
    note: str | None = Field(default=None, max_length=500)


@router.post("/banks/freeze", summary="Freeze disputed transaction funds and notify the victim automatically via Twilio WhatsApp (audited)")
@limiter.limit("30/minute")
async def freeze_bank_transaction(
    request: Request,
    body: BankFreezeRequest,
    user: Analyst,
    db: DbDep,
) -> dict:
    if body.crime_id is None and body.evidence_id is None:
        raise ValidationError("Provide either crime_id or evidence_id to freeze the transaction.")

    resolved_phone: str | None = None
    if body.victim_phone and body.victim_phone.strip():
        resolved_phone = twilio_whatsapp.normalize_whatsapp_number(body.victim_phone)
        if resolved_phone is None:
            raise ValidationError("Enter a valid WhatsApp phone number (e.g. +919876543210 or 9876543210).")

    if resolved_phone is None and body.evidence_id is not None:
        ev_phone = (await db.execute(
            sql("SELECT victim_phone FROM victim_evidence WHERE id = :id"),
            {"id": body.evidence_id},
        )).scalar_one_or_none()
        resolved_phone = ev_phone

    if resolved_phone is None and body.reference:
        ev_phone = (await db.execute(
            sql(
                "SELECT victim_phone FROM victim_evidence "
                "WHERE lower(reference) = lower(:ref) AND victim_phone IS NOT NULL "
                "ORDER BY created_at DESC LIMIT 1"
            ),
            {"ref": body.reference.strip()},
        )).scalar_one_or_none()
        resolved_phone = ev_phone

    whatsapp = await twilio_whatsapp.notify_funds_frozen(
        resolved_phone,
        bank=body.bank.strip(),
        reference=body.reference.strip(),
        amount=body.amount,
    )

    if body.evidence_id is not None:
        await db.execute(
            sql(
                "UPDATE victim_evidence "
                "SET freeze_status = 'frozen', frozen_amount = COALESCE(:amount, frozen_amount), "
                "frozen_at = now(), frozen_by = :uid, "
                "victim_phone = COALESCE(:phone, victim_phone) "
                "WHERE id = :id"
            ),
            {
                "id": body.evidence_id,
                "amount": body.amount,
                "uid": user.user_id,
                "phone": resolved_phone,
            },
        )

    freeze_id = uuid.uuid4()
    if body.crime_id is not None:
        await db.execute(
            sql(
                "INSERT INTO bank_freezes (id, crime_id, bank_name, reference, victim_phone, frozen_amount, note, status, twilio_sid, twilio_status, frozen_by) "
                "VALUES (:id, :crime_id, :bank, :ref, :phone, :amount, :note, 'frozen', :sid, :tw_status, :uid) "
                "ON CONFLICT (crime_id) DO UPDATE SET "
                "bank_name = EXCLUDED.bank_name, reference = EXCLUDED.reference, "
                "victim_phone = COALESCE(EXCLUDED.victim_phone, bank_freezes.victim_phone), "
                "frozen_amount = COALESCE(EXCLUDED.frozen_amount, bank_freezes.frozen_amount), "
                "note = COALESCE(EXCLUDED.note, bank_freezes.note), "
                "status = 'frozen', twilio_sid = EXCLUDED.twilio_sid, twilio_status = EXCLUDED.twilio_status, "
                "frozen_by = EXCLUDED.frozen_by, frozen_at = now()"
            ),
            {
                "id": freeze_id,
                "crime_id": body.crime_id,
                "bank": body.bank.strip(),
                "ref": body.reference.strip(),
                "phone": whatsapp.get("to") or resolved_phone,
                "amount": body.amount,
                "note": (body.note or "").strip() or None,
                "sid": whatsapp.get("sid"),
                "tw_status": str(whatsapp.get("status") or ""),
                "uid": user.user_id,
            },
        )
    elif body.evidence_id is not None:
        await db.execute(
            sql(
                "INSERT INTO bank_freezes (id, evidence_id, bank_name, reference, victim_phone, frozen_amount, note, status, twilio_sid, twilio_status, frozen_by) "
                "VALUES (:id, :evidence_id, :bank, :ref, :phone, :amount, :note, 'frozen', :sid, :tw_status, :uid) "
                "ON CONFLICT (evidence_id) DO UPDATE SET "
                "bank_name = EXCLUDED.bank_name, reference = EXCLUDED.reference, "
                "victim_phone = COALESCE(EXCLUDED.victim_phone, bank_freezes.victim_phone), "
                "frozen_amount = COALESCE(EXCLUDED.frozen_amount, bank_freezes.frozen_amount), "
                "note = COALESCE(EXCLUDED.note, bank_freezes.note), "
                "status = 'frozen', twilio_sid = EXCLUDED.twilio_sid, twilio_status = EXCLUDED.twilio_status, "
                "frozen_by = EXCLUDED.frozen_by, frozen_at = now()"
            ),
            {
                "id": freeze_id,
                "evidence_id": body.evidence_id,
                "bank": body.bank.strip(),
                "ref": body.reference.strip(),
                "phone": whatsapp.get("to") or resolved_phone,
                "amount": body.amount,
                "note": (body.note or "").strip() or None,
                "sid": whatsapp.get("sid"),
                "tw_status": str(whatsapp.get("status") or ""),
                "uid": user.user_id,
            },
        )

    await record_audit(
        db,
        request,
        user,
        action="bank.freeze_transaction",
        resource_type="bank_freeze",
        resource_id=str(body.crime_id or body.evidence_id),
        metadata={
            "bank": body.bank,
            "reference": body.reference,
            "amount": body.amount,
            "twilio_status": whatsapp.get("status"),
        },
    )
    await db.commit()
    return {
        "status": "frozen",
        "bank": body.bank,
        "reference": body.reference,
        "frozen_amount": body.amount,
        "whatsapp": whatsapp,
    }


class BankRecommendRequest(BaseModel):
    bank: str | None = Field(default=None, max_length=120)


@router.get("/banks/recommendation-status", summary="Whether AI scam-priority recommendations are configured")
async def bank_recommendation_status(user: Analyst) -> dict:
    provider = "groq" if groq_chat.groq_enabled() else ("gemini" if gemini.enabled() else None)
    return {"enabled": groq_chat.ai_recommendation_enabled(), "provider": provider}


@router.post("/banks/recommend", summary="AI prioritization for >= ₹5 Lakh vs < ₹5 Lakh cyber scams (audited)")
@limiter.limit("12/minute")
async def recommend_bank_actions(
    request: Request,
    body: BankRecommendRequest,
    user: Analyst,
    db: DbDep,
) -> dict:
    if not groq_chat.ai_recommendation_enabled():
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "AI recommendation requires GROQ_API_KEY or GEMINI_API_KEY in crimeai/backend/.env",
        )
    summaries = await bank_summaries(db)
    if body.bank:
        target = next((g for g in summaries if g["bank"].lower() == body.bank.strip().lower()), None)
        if target is None:
            raise NotFoundError(f"Bank '{body.bank}' not found")
        scope_label = target["bank"]
        reports = [{**r, "bank": target["bank"]} for r in target["reports"]]
    else:
        scope_label = "All Goa Cyber-Linked Banks"
        reports = [
            {**r, "bank": group["bank"]}
            for group in summaries
            for r in group["reports"]
        ]
    plan = await groq_chat.scam_action_recommendation(scope_label, reports)
    await record_audit(
        db,
        request,
        user,
        action="graph.bank_recommend",
        resource_type="bank_triage",
        metadata={"scope": scope_label, "provider": plan["provider"], "model": plan["model"]},
    )
    return plan


@router.get("/overview", summary="Every identifier linking two or more cases, with those cases and active series")
async def graph_overview(user: Analyst, db: DbDep, min_cases: int = Query(2, ge=2, le=20)) -> dict:
    return await entity_graph.overview(db, min_cases=min_cases)


@router.get("/neighbourhood", summary="Expand around a case, entity or series node")
async def graph_neighbourhood(
    user: Analyst,
    db: DbDep,
    node: str = Query(..., pattern=r"^(crime|entity):[0-9a-f-]{36}$|^series:SER-[0-9A-F]{10}$"),
    depth: int = Query(2, ge=1, le=4),
) -> dict:
    try:
        return await entity_graph.neighbourhood(db, node, depth)
    except ValueError as exc:
        raise ValidationError("Invalid node id") from exc


@router.get("/case-map/{crime_id}", summary="One case and every case it matches, placed for the map")
async def case_map(crime_id: uuid.UUID, user: Analyst, db: DbDep) -> dict:
    result = await entity_graph.case_map(db, crime_id)
    if not result:
        raise NotFoundError("Case not found")
    return result


@router.get("/search", summary="Find a vehicle number, phone number or UPI ID in the link graph")
async def graph_search(user: Analyst, db: DbDep, q: str = Query(..., min_length=2, max_length=64)) -> list[dict]:
    return await entity_graph.search(db, q)


class CheckRequest(BaseModel):
    text: str = Field(..., min_length=10, max_length=10000)


@router.post("/check", summary="Which phones, UPI IDs, accounts or vehicles in this text are already on record (read-only, audited)")
@limiter.limit("30/minute")
async def graph_check(request: Request, body: CheckRequest, user: Officer, db: DbDep) -> dict:
    result = await entity_graph.check_text(db, body.text)
    await record_audit(db, request, user, action="graph.check", resource_type="fir_text",
                       metadata={"identifiers": result["identifiers"], "known": result["known"]})
    return result


@router.get(
    "/entities/{entity_id}/freeze-packet",
    summary="Draft one freeze/lien request citing every complaint linked to a UPI ID, account or phone (audited)",
)
async def freeze_packet(entity_id: uuid.UUID, request: Request, user: Officer, db: DbDep) -> dict:
    packet = await build_packet(db, entity_id)
    # The packet reveals the full identifier recovered from the FIRs, so every read is recorded.
    await record_audit(db, request, user, action="entity.freeze_packet", resource_type="entity", resource_id=str(entity_id))
    return packet
