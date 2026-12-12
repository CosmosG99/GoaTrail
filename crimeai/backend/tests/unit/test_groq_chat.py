"""Groq cyber-fraud-only chatbot and 5-Lakh scam prioritization tests."""
import json

import httpx
import pytest

from app.core.config import settings
from app.core.exceptions import ExternalServiceError
from app.nlp import groq_chat


def _groq_reply(payload: dict) -> dict:
    return {"choices": [{"message": {"content": json.dumps(payload)}}]}


@pytest.fixture
def groq_key(monkeypatch):
    monkeypatch.setattr(settings, "GROQ_API_KEY", "gsk_test_key_123")
    monkeypatch.setattr(settings, "GROQ_MODEL", "llama-3.3-70b-versatile")


async def test_cyber_chat_requires_key(monkeypatch):
    monkeypatch.setattr(settings, "GROQ_API_KEY", "")
    with pytest.raises(ExternalServiceError, match="GROQ_API_KEY"):
        await groq_chat.cyber_fraud_chat("How do I freeze a UPI mule account?")


async def test_cyber_chat_answers_cyber_fraud_question(groq_key):
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["auth"] = request.headers.get("authorization")
        seen["body"] = json.loads(request.content)
        return httpx.Response(200, json=_groq_reply({
            "allowed": True,
            "reply": "Call NCRP 1930 immediately and request a debit freeze on the mule UPI account.",
        }))

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        res = await groq_chat.cyber_fraud_chat("Someone scammed me of 6 lakhs on UPI, what should I do?", client=client)

    assert seen["auth"] == "Bearer gsk_test_key_123"
    assert seen["body"]["model"] == "llama-3.3-70b-versatile"
    assert res["refused"] is False
    assert "1930" in res["reply"]


async def test_cyber_chat_refuses_off_topic_question(groq_key):
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=_groq_reply({
            "allowed": False,
            "reply": "Here is a recipe for pasta...",
        }))

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        res = await groq_chat.cyber_fraud_chat("Give me a pasta recipe", client=client)

    assert res["refused"] is True
    assert "only answer questions related to cyber fraud" in res["reply"]


async def test_scam_recommendation_separates_5l_tiers(groq_key):
    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        prompt = body["messages"][1]["content"]
        assert '"at_or_above_5_lakh": 1' in prompt
        assert '"below_5_lakh": 1' in prompt
        return httpx.Response(200, json=_groq_reply({
            "headline": "Prioritize >= 5L freeze immediately",
            "above_5l": {"urgency": "Immediate", "sla": "< 15 min", "summary": "Escalate now", "actions": ["Freeze bank trail"]},
            "below_5l": {"urgency": "Standard", "sla": "4-24 hrs", "summary": "Batch review", "actions": ["Cluster UPI handles"]},
            "immediate_triggers": ["Amount >= 5,00,000"],
            "case_actions": [{"reference": "CASE-1", "tier": ">= 5L", "when_to_act": "Immediate", "recommended_action": "NCRP freeze"}],
        }))

    reports = [
        {"reference": "CASE-1", "amount": 750000, "band": "Above ₹5 lakh", "priority": "High", "age_hours": 3.0, "severity": 5, "reasons": ["Above 5L"]},
        {"reference": "CASE-2", "amount": 45000, "band": "Below ₹5 lakh", "priority": "Routine", "age_hours": 18.0, "severity": 2, "reasons": ["Standard"]},
    ]
    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        plan = await groq_chat.scam_action_recommendation("HDFC Bank", reports, client=client)

    assert plan["provider"] == "groq"
    assert plan["counts"]["at_or_above_5_lakh"] == 1
    assert plan["counts"]["below_5_lakh"] == 1
    assert plan["above_5l"]["sla"] == "< 15 min"
