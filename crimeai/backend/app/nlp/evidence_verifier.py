"""Verify whether an uploaded cyber-fraud document legitimately matches the chosen evidence category."""
from __future__ import annotations

import base64
import json
import re
from typing import Any

import httpx
import structlog

from app.core.config import settings
from app.nlp import documents, gemini, groq_chat

log = structlog.get_logger(__name__)

VALID_EVIDENCE_CATEGORIES = (
    "UPI Transaction Receipt",
    "Screenshot",
    "Bank statement",
    "Other proof",
)
_DETECTED_CHOICES = [*VALID_EVIDENCE_CATEGORIES, "Unrelated / Invalid"]

_GEMINI_MULTIMODAL_TYPES = {"image/png", "image/jpeg", "image/webp", "application/pdf"}

_VERIFY_SCHEMA: dict[str, Any] = {
    "type": "OBJECT",
    "properties": {
        "is_valid_cyber_evidence": {"type": "BOOLEAN"},
        "matches_category": {"type": "BOOLEAN"},
        "detected_category": {"type": "STRING", "enum": _DETECTED_CHOICES},
        "confidence": {"type": "NUMBER"},
        "summary": {"type": "STRING"},
        "reason": {"type": "STRING"},
    },
    "required": [
        "is_valid_cyber_evidence",
        "matches_category",
        "detected_category",
        "confidence",
        "summary",
        "reason",
    ],
}

_VERIFY_INSTRUCTION = (
    "You are a strict forensic intake verifier for GoaTrail (Goa Cyber Crime Police & Bank Portal). "
    "Inspect the uploaded document (image, PDF, or text) and verify two things:\n"
    "1. is_valid_cyber_evidence: Is this genuine financial/digital/cybercrime evidence "
    "(e.g., UPI payment receipt, GPay/PhonePe/Paytm screen, bank statement, WhatsApp/Telegram scam chat, "
    "phishing SMS/email, fake loan/investment app screenshot, NCRP/cyber complaint, transaction alert)? "
    "Set FALSE for selfies, memes, landscapes, pets, food, random photos, blank pages, homework, gibberish, or unrelated flyers.\n"
    "2. matches_category: Does the content reasonably match the user's selected category among:\n"
    "   - 'UPI Transaction Receipt': UPI payment confirmation, UTR/RRN slip, GPay/PhonePe/Paytm/BHIM transfer receipt.\n"
    "   - 'Screenshot': Phone/web screen capture of scam chat, SMS, phishing site, collect request, fake portal, or UPI app screen.\n"
    "   - 'Bank statement': Account statement / passbook / transaction ledger showing account entries, debit/credit rows, IFSC, or balances.\n"
    "   - 'Other proof': FIR/NCRP acknowledgement, invoice, ID notice, call log, or other valid supporting fraud proof.\n"
    "If is_valid_cyber_evidence is FALSE, set detected_category='Unrelated / Invalid' and matches_category=false.\n"
    "If it IS valid cyber evidence but clearly belongs to a different category (for example, a multi-row Bank statement uploaded as 'UPI Transaction Receipt'), "
    "set matches_category=false and set detected_category to the right category.\n"
    "Keep summary under 20 words describing what is actually visible, and reason concise and factual."
)

_FINANCIAL_RE = re.compile(
    r"\b(upi|utr|rrn|transaction|receipt|payment|paid|credited|debited|bank|statement|ifsc|account|"
    r"neft|imps|rtgs|gpay|phonepe|paytm|bhim|balance|amount|inr|rs\.?|rupees|fraud|scam|cyber|"
    r"ncrp|1930|fir|complaint|otp|phishing|whatsapp|telegram|screenshot|collect|wallet|synthetic|proof)\b|₹|@[a-z]+",
    re.IGNORECASE,
)
_STATEMENT_RE = re.compile(
    r"\b(opening\s+balance|closing\s+balance|account\s+statement|statement\s+of\s+account|"
    r"particulars|withdrawal|deposit|debit\s+amount|credit\s+amount|ifsc)\b",
    re.IGNORECASE,
)
_UPI_RECEIPT_RE = re.compile(
    r"\b(upi|utr|rrn|gpay|google\s*pay|phonepe|paytm|bhim|transaction\s+receipt|paid\s+to|payment\s+successful)\b|@[a-z]{2,}",
    re.IGNORECASE,
)


def _normalize_result(raw: dict[str, Any], selected_category: str, verified_by: str) -> dict[str, Any]:
    is_valid = bool(raw.get("is_valid_cyber_evidence", False))
    detected = str(raw.get("detected_category") or "").strip()
    if detected not in _DETECTED_CHOICES:
        detected = selected_category if is_valid else "Unrelated / Invalid"
    matches = bool(raw.get("matches_category", False)) and is_valid
    # A UPI payment screenshot is acceptable under either UPI Transaction Receipt or Screenshot.
    if (
        not matches
        and is_valid
        and selected_category == "Screenshot"
        and detected == "UPI Transaction Receipt"
    ):
        matches = True
    try:
        conf = max(0.0, min(1.0, float(raw.get("confidence", 0.75))))
    except (TypeError, ValueError):
        conf = 0.75
    summary = str(raw.get("summary") or "").strip()[:280]
    reason = str(raw.get("reason") or "").strip()[:280]
    return {
        "verified_by": verified_by,
        "is_valid_cyber_evidence": is_valid,
        "matches_category": matches,
        "detected_category": detected,
        "confidence": round(conf, 2),
        "summary": summary or f"Detected document class: {detected}",
        "reason": reason or (
            f"Matches {selected_category}."
            if matches
            else f"Document does not appear to match '{selected_category}'."
        ),
    }


async def _verify_with_gemini(
    data: bytes,
    content_type: str,
    category: str,
    extracted_text: str,
    filename: str | None,
) -> dict[str, Any] | None:
    if not gemini.enabled():
        return None
    parts: list[dict[str, Any]] = []
    if content_type in _GEMINI_MULTIMODAL_TYPES:
        parts.append({"inlineData": {"mimeType": content_type, "data": base64.b64encode(data).decode()}})
    elif extracted_text:
        parts.append({"text": f"Document text excerpt:\n{extracted_text[:6000]}"})
    else:
        return None

    parts.append({
        "text": (
            f"Selected Evidence Category: {category}\n"
            f"Filename: {filename or 'upload'}\n"
            "Inspect the file and return the JSON verification verdict."
        )
    })

    payload = {
        "systemInstruction": {"parts": [{"text": _VERIFY_INSTRUCTION}]},
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": {
            "temperature": 0.1,
            "maxOutputTokens": 1024,
            "responseMimeType": "application/json",
            "responseSchema": _VERIFY_SCHEMA,
        },
    }
    try:
        async with httpx.AsyncClient(timeout=max(settings.GEMINI_TIMEOUT_SECONDS, 35.0)) as client:
            resp = await gemini._send(client, payload, (settings.GEMINI_MODEL, settings.GEMINI_OCR_MODEL))
        if resp.status_code != 200:
            log.warning("evidence_verify.gemini_http_error", status=resp.status_code)
            return None
        candidates = resp.json().get("candidates") or []
        if not candidates:
            return None
        reply_parts = (candidates[0].get("content") or {}).get("parts") or []
        raw_text = "".join(p.get("text", "") for p in reply_parts if not p.get("thought")).strip()
        parsed = gemini._parse(raw_text)
        return _normalize_result(parsed, category, "gemini")
    except Exception as exc:
        log.warning("evidence_verify.gemini_failed", error=str(exc))
        return None


async def _verify_with_groq(
    category: str,
    extracted_text: str,
    filename: str | None,
) -> dict[str, Any] | None:
    if not groq_chat.groq_enabled() or len(extracted_text.strip()) < 10:
        return None
    cfg = groq_chat._groq_config()
    payload = {
        "model": cfg["model"],
        "messages": [
            {
                "role": "system",
                "content": (
                    _VERIFY_INSTRUCTION
                    + "\nReply ONLY with valid JSON containing keys: is_valid_cyber_evidence, matches_category, "
                    "detected_category, confidence, summary, reason."
                ),
            },
            {
                "role": "user",
                "content": (
                    f"Selected Evidence Category: {category}\n"
                    f"Filename: {filename or 'upload'}\n"
                    f"Extracted document text:\n{extracted_text[:6000]}"
                ),
            },
        ],
        "temperature": 0.1,
        "max_tokens": 500,
        "response_format": {"type": "json_object"},
    }
    try:
        async with httpx.AsyncClient(timeout=settings.GROQ_TIMEOUT_SECONDS) as client:
            resp = await client.post(
                groq_chat._GROQ_URL,
                json=payload,
                headers={"Authorization": f"Bearer {cfg['api_key']}"},
            )
        if resp.status_code != 200:
            return None
        content = (((resp.json().get("choices") or [{}])[0]).get("message") or {}).get("content") or ""
        parsed = json.loads(content)
        if not isinstance(parsed, dict):
            return None
        return _normalize_result(parsed, category, "groq")
    except Exception as exc:
        log.warning("evidence_verify.groq_failed", error=str(exc))
        return None


def _verify_heuristic(
    content_type: str,
    category: str,
    extracted_text: str,
    filename: str | None,
) -> dict[str, Any]:
    text = (extracted_text or "").strip()
    if not text:
        # Image or scanned PDF when Gemini & local OCR produced no readable text: allow manual review.
        return {
            "verified_by": "unverified",
            "is_valid_cyber_evidence": True,
            "matches_category": True,
            "detected_category": category,
            "confidence": 0.5,
            "summary": f"{content_type} uploaded (AI vision unavailable; queued for officer/bank visual review).",
            "reason": "Visual content could not be read automatically; officer and bank can inspect the preview directly.",
        }

    fin_hits = _FINANCIAL_RE.findall(text)
    if not fin_hits:
        return {
            "verified_by": "heuristic",
            "is_valid_cyber_evidence": False,
            "matches_category": False,
            "detected_category": "Unrelated / Invalid",
            "confidence": 0.85,
            "summary": f"Text in '{filename or 'document'}' lacks payment, bank, UPI, or cyber-complaint details.",
            "reason": "Uploaded document does not appear to contain cybercrime, banking, or transaction evidence.",
        }

    stmt_hits = len(_STATEMENT_RE.findall(text))
    upi_hits = len(_UPI_RECEIPT_RE.findall(text))

    if category == "UPI Transaction Receipt" and stmt_hits >= 2 and upi_hits == 0:
        return {
            "verified_by": "heuristic",
            "is_valid_cyber_evidence": True,
            "matches_category": False,
            "detected_category": "Bank statement",
            "confidence": 0.82,
            "summary": "Document reads like a multi-entry bank account statement rather than a UPI receipt.",
            "reason": "Uploaded document matches 'Bank statement' instead of 'UPI Transaction Receipt'.",
        }
    if category == "Bank statement" and upi_hits >= 1 and stmt_hits == 0 and len(text) < 400:
        return {
            "verified_by": "heuristic",
            "is_valid_cyber_evidence": True,
            "matches_category": False,
            "detected_category": "UPI Transaction Receipt",
            "confidence": 0.78,
            "summary": "Short UPI transfer receipt rather than a bank statement.",
            "reason": "Uploaded document matches 'UPI Transaction Receipt' instead of 'Bank statement'.",
        }

    return {
        "verified_by": "heuristic",
        "is_valid_cyber_evidence": True,
        "matches_category": True,
        "detected_category": category,
        "confidence": 0.78,
        "summary": f"Contains {len(fin_hits)} cyber/financial indicator(s) matching {category}.",
        "reason": f"Document content aligns with {category}.",
    }


async def verify_evidence_document(
    data: bytes,
    content_type: str,
    category: str,
    filename: str | None = None,
) -> dict[str, Any]:
    """Inspect document contents using Gemini multimodal, Groq text analysis, or local heuristics."""
    extracted_text = ""
    if content_type in {"text/plain", "application/pdf"}:
        try:
            extracted_text = documents.extract_text(data, content_type).text
        except Exception as exc:
            log.info("evidence_verify.extract_failed", error=str(exc))

    result = await _verify_with_gemini(data, content_type, category, extracted_text, filename)
    if result is not None:
        return result

    if not extracted_text and content_type not in {"text/plain", "application/pdf"}:
        try:
            extracted_text = documents.extract_text(data, content_type).text
        except Exception as exc:
            log.info("evidence_verify.ocr_failed", error=str(exc))

    result = await _verify_with_groq(category, extracted_text, filename)
    if result is not None:
        return result

    return _verify_heuristic(content_type, category, extracted_text, filename)
