"""Twilio WhatsApp notification client for GoaTrail uploads and bank freezes."""
from __future__ import annotations

import os
import re
from pathlib import Path

import httpx
import structlog

from app.core.config import settings

log = structlog.get_logger(__name__)

_ENV_PATH = Path(__file__).resolve().parents[2] / ".env"
_TWILIO_URL = "https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json"


def _read_dotenv_overrides() -> dict[str, str]:
    """Read Twilio values from backend/.env so edits work without a container restart."""
    if not _ENV_PATH.exists():
        return {}
    out: dict[str, str] = {}
    try:
        for line in _ENV_PATH.read_text(encoding="utf-8").splitlines():
            stripped = line.strip()
            if not stripped or stripped.startswith("#") or "=" not in stripped:
                continue
            key, val = stripped.split("=", 1)
            key = key.strip()
            if key.startswith("TWILIO_"):
                out[key] = val.strip().strip('"').strip("'")
    except OSError:
        return {}
    return out


def _twilio_config() -> dict[str, str]:
    dotenv = _read_dotenv_overrides()

    def pick(name: str, default: str = "") -> str:
        env_val = os.getenv(name, "").strip()
        if env_val:
            return env_val
        file_val = dotenv.get(name, "").strip()
        if file_val:
            return file_val
        cfg_val = str(getattr(settings, name, "") or "").strip()
        return cfg_val or default

    return {
        "sid": pick("TWILIO_ACCOUNT_SID"),
        "token": pick("TWILIO_AUTH_TOKEN"),
        "from_num": pick("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886"),
        "default_to": pick("TWILIO_DEFAULT_WHATSAPP_TO"),
    }


def enabled() -> bool:
    cfg = _twilio_config()
    return bool(cfg["sid"] and cfg["token"] and cfg["from_num"])


def status_summary() -> dict[str, object]:
    cfg = _twilio_config()
    return {
        "enabled": bool(cfg["sid"] and cfg["token"]),
        "whatsapp_from": cfg["from_num"] if cfg["from_num"] else None,
        "has_default_recipient": bool(cfg["default_to"]),
    }


def normalize_whatsapp_number(raw: str | None) -> str | None:
    """Normalize a user phone input into Twilio `whatsapp:+E164` format."""
    text = (raw or "").strip()
    if not text:
        return None
    if text.lower().startswith("whatsapp:"):
        text = text.split(":", 1)[1].strip()
    cleaned = re.sub(r"[\s\-()]+", "", text)
    if not cleaned:
        return None
    if cleaned.startswith("00"):
        cleaned = "+" + cleaned[2:]
    if cleaned.startswith("+"):
        digits = re.sub(r"\D", "", cleaned[1:])
        if len(digits) < 8 or len(digits) > 15:
            return None
        return f"whatsapp:+{digits}"
    digits = re.sub(r"\D", "", cleaned)
    if len(digits) == 10:
        return f"whatsapp:+91{digits}"
    if len(digits) == 11 and digits.startswith("0"):
        return f"whatsapp:+91{digits[1:]}"
    if 8 <= len(digits) <= 15:
        return f"whatsapp:+{digits}"
    return None


def _format_from(raw: str) -> str:
    norm = normalize_whatsapp_number(raw)
    if norm:
        return norm
    return raw if raw.lower().startswith("whatsapp:") else f"whatsapp:{raw}"


async def send_whatsapp(to_number: str | None, body: str) -> dict[str, object]:
    """Send a WhatsApp message via Twilio REST API without failing the caller on network/config gaps."""
    cfg = _twilio_config()
    recipient = normalize_whatsapp_number(to_number) or normalize_whatsapp_number(cfg["default_to"])
    if not recipient:
        return {
            "sent": False,
            "status": "no_recipient",
            "to": None,
            "sid": None,
            "detail": "No victim WhatsApp number supplied and TWILIO_DEFAULT_WHATSAPP_TO is unset.",
        }
    if not (cfg["sid"] and cfg["token"]):
        log.info("twilio.whatsapp_skipped", reason="not_configured", to=recipient)
        return {
            "sent": False,
            "status": "not_configured",
            "to": recipient,
            "sid": None,
            "detail": "Set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in crimeai/backend/.env to deliver WhatsApp messages.",
        }

    sender = _format_from(cfg["from_num"])
    url = _TWILIO_URL.format(sid=cfg["sid"])
    payload = {"From": sender, "To": recipient, "Body": body}
    try:
        async with httpx.AsyncClient(timeout=settings.TWILIO_TIMEOUT_SECONDS) as client:
            resp = await client.post(url, data=payload, auth=(cfg["sid"], cfg["token"]))
        if resp.status_code in (200, 201):
            data = resp.json()
            sid = data.get("sid")
            log.info("twilio.whatsapp_sent", sid=sid, to=recipient)
            return {
                "sent": True,
                "status": data.get("status") or "queued",
                "to": recipient,
                "sid": sid,
                "detail": "WhatsApp message queued via Twilio.",
            }
        err_msg = resp.text[:300]
        try:
            err_msg = resp.json().get("message") or err_msg
        except ValueError:
            pass
        log.warning("twilio.whatsapp_rejected", status_code=resp.status_code, detail=err_msg, to=recipient)
        return {
            "sent": False,
            "status": "failed",
            "to": recipient,
            "sid": None,
            "detail": err_msg,
        }
    except httpx.HTTPError as exc:
        log.warning("twilio.whatsapp_error", error=str(exc), to=recipient)
        return {
            "sent": False,
            "status": "failed",
            "to": recipient,
            "sid": None,
            "detail": str(exc),
        }


async def notify_document_received(
    to_number: str | None,
    *,
    reference: str | None = None,
    filename: str | None = None,
    bank_name: str | None = None,
) -> dict[str, object]:
    """Ping the user on WhatsApp immediately when any document is uploaded."""
    ref_part = f" (Ref: {reference})" if reference else ""
    file_part = f" File: {filename}." if filename else ""
    bank_part = f" Shared with: {bank_name}." if bank_name else ""
    body = (
        f"GoaTrail Cyber Guard: Your request has been received{ref_part}.{file_part}{bank_part} "
        "We have logged your document safely and will get back to you soon."
    )
    return await send_whatsapp(to_number, body)


async def notify_funds_frozen(
    to_number: str | None,
    *,
    bank: str,
    reference: str,
    amount: float | None = None,
) -> dict[str, object]:
    """Notify the victim automatically on WhatsApp when the bank freezes transaction funds."""
    amount_part = f" of Rs. {amount:,.2f}" if amount is not None else ""
    body = (
        f"GoaTrail Cyber Alert: {bank} has FROZEN the disputed transaction funds{amount_part} "
        f"for complaint/reference {reference}. Your money trail is now on hold. "
        "Goa Cyber Crime Police Station will follow up with next recovery steps."
    )
    return await send_whatsapp(to_number, body)
