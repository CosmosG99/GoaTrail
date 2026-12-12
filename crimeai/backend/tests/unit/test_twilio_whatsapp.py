"""Unit tests for Twilio WhatsApp notifications (phone normalization + mocked REST delivery)."""
from __future__ import annotations

import pytest

from app.services import twilio_whatsapp


def test_normalize_whatsapp_number():
    assert twilio_whatsapp.normalize_whatsapp_number("9876543210") == "whatsapp:+919876543210"
    assert twilio_whatsapp.normalize_whatsapp_number("09876543210") == "whatsapp:+919876543210"
    assert twilio_whatsapp.normalize_whatsapp_number("+91 98765-43210") == "whatsapp:+919876543210"
    assert twilio_whatsapp.normalize_whatsapp_number("whatsapp:+14155238886") == "whatsapp:+14155238886"
    assert twilio_whatsapp.normalize_whatsapp_number("123") is None
    assert twilio_whatsapp.normalize_whatsapp_number("") is None


@pytest.mark.asyncio
async def test_notify_skips_gracefully_when_unconfigured(monkeypatch):
    monkeypatch.setattr(
        twilio_whatsapp,
        "_twilio_config",
        lambda: {"sid": "", "token": "", "from_num": "whatsapp:+14155238886", "default_to": ""},
    )
    res = await twilio_whatsapp.notify_document_received(
        "9876543210",
        reference="FIR-GOA-101",
        filename="receipt.pdf",
        bank_name="HDFC Bank",
    )
    assert res["sent"] is False
    assert res["status"] == "not_configured"
    assert res["to"] == "whatsapp:+919876543210"


@pytest.mark.asyncio
async def test_notify_sends_whatsapp_via_twilio_rest(monkeypatch):
    captured: dict = {}

    class _FakeResponse:
        status_code = 201
        text = "{}"

        def json(self):
            return {"sid": "SM_TEST_12345", "status": "queued"}

    class _FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, url, *, data, auth):
            captured["url"] = url
            captured["data"] = data
            captured["auth"] = auth
            return _FakeResponse()

    monkeypatch.setattr(
        twilio_whatsapp,
        "_twilio_config",
        lambda: {
            "sid": "AC_TEST_SID",
            "token": "auth_secret",
            "from_num": "whatsapp:+14155238886",
            "default_to": "",
        },
    )
    monkeypatch.setattr(twilio_whatsapp.httpx, "AsyncClient", _FakeClient)

    receipt = await twilio_whatsapp.notify_document_received(
        "9876543210",
        reference="UTR-9912",
        filename="upi.png",
        bank_name="ICICI Bank",
    )
    assert receipt["sent"] is True
    assert receipt["sid"] == "SM_TEST_12345"
    assert captured["data"]["To"] == "whatsapp:+919876543210"
    assert captured["data"]["From"] == "whatsapp:+14155238886"
    assert "Your request has been received" in captured["data"]["Body"]

    freeze = await twilio_whatsapp.notify_funds_frozen(
        "+919876543210",
        bank="HDFC Bank",
        reference="CR-GOA-551",
        amount=650000,
    )
    assert freeze["sent"] is True
    assert "HDFC Bank has FROZEN" in captured["data"]["Body"]
    assert "650,000.00" in captured["data"]["Body"]
