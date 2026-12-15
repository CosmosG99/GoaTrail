"""Unit tests for AI and heuristic evidence document category verification."""
from __future__ import annotations

import json

import pytest

from app.nlp import evidence_verifier


@pytest.mark.asyncio
async def test_heuristic_accepts_valid_upi_receipt_and_rejects_garbage(monkeypatch):
    monkeypatch.setattr(evidence_verifier.gemini, "enabled", lambda: False)
    monkeypatch.setattr(evidence_verifier.groq_chat, "groq_enabled", lambda: False)

    ok = await evidence_verifier.verify_evidence_document(
        b"PhonePe UPI Transaction Receipt UTR 412398761234 Rs 45000 paid to scammer@okaxis",
        "text/plain",
        "UPI Transaction Receipt",
        "upi.txt",
    )
    assert ok["matches_category"] is True
    assert ok["is_valid_cyber_evidence"] is True

    junk = await evidence_verifier.verify_evidence_document(
        b"Best pizza recipe with mozzarella cheese and weekend football meme",
        "text/plain",
        "UPI Transaction Receipt",
        "meme.txt",
    )
    assert junk["matches_category"] is False
    assert junk["is_valid_cyber_evidence"] is False
    assert junk["detected_category"] == "Unrelated / Invalid"


@pytest.mark.asyncio
async def test_heuristic_flags_bank_statement_uploaded_as_upi_receipt(monkeypatch):
    monkeypatch.setattr(evidence_verifier.gemini, "enabled", lambda: False)
    monkeypatch.setattr(evidence_verifier.groq_chat, "groq_enabled", lambda: False)

    stmt = (
        b"HDFC BANK STATEMENT OF ACCOUNT\n"
        b"IFSC: HDFC0000123\n"
        b"Opening Balance: 150000.00 | Closing Balance: 25000.00\n"
        b"Particulars: Withdrawal Debit Amount 125000.00"
    )
    mismatch = await evidence_verifier.verify_evidence_document(
        stmt,
        "text/plain",
        "UPI Transaction Receipt",
        "statement.txt",
    )
    assert mismatch["is_valid_cyber_evidence"] is True
    assert mismatch["matches_category"] is False
    assert mismatch["detected_category"] == "Bank statement"


@pytest.mark.asyncio
async def test_gemini_multimodal_verifies_image_against_category(monkeypatch):
    monkeypatch.setattr(evidence_verifier.gemini, "enabled", lambda: True)

    async def fake_send(_client, payload, _models=()):
        class _Resp:
            status_code = 200

            def json(self):
                verdict = {
                    "is_valid_cyber_evidence": False,
                    "matches_category": False,
                    "detected_category": "Unrelated / Invalid",
                    "confidence": 0.97,
                    "summary": "Random cat photo with no financial or scam evidence.",
                    "reason": "Image is an unrelated animal photograph.",
                }
                return {"candidates": [{"content": {"parts": [{"text": json.dumps(verdict)}]}}]}

        assert "inlineData" in payload["contents"][0]["parts"][0]
        return _Resp()

    monkeypatch.setattr(evidence_verifier.gemini, "_send", fake_send)
    res = await evidence_verifier.verify_evidence_document(
        b"\x89PNG\r\n\x1a\nfake",
        "image/png",
        "UPI Transaction Receipt",
        "cat.png",
    )
    assert res["verified_by"] == "gemini"
    assert res["matches_category"] is False
    assert res["detected_category"] == "Unrelated / Invalid"
