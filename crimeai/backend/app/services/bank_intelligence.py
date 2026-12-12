"""Bank attribution and explainable triage for linked cyber-fraud reports."""
from collections import defaultdict
from datetime import UTC, datetime

from sqlalchemy import select, text as sql

from app.models.crime import Crime
from app.models.entity import Entity, EntityMention
from app.nlp.multilingual import analyse

BANKS = {
    "okaxis": "Axis Bank", "axisbank": "Axis Bank", "axl": "Axis Bank",
    "oksbi": "State Bank of India", "sbi": "State Bank of India",
    "okhdfcbank": "HDFC Bank", "hdfcbank": "HDFC Bank",
    "okicici": "ICICI Bank", "icici": "ICICI Bank", "ibl": "ICICI Bank",
    "ybl": "YES BANK", "yesbank": "YES BANK",
    "pnb": "Punjab National Bank", "barodampay": "Bank of Baroda",
}
LIMIT = 500_000


def bank_name(kind: str, label: str) -> str | None:
    if kind != "upi" or "@" not in label:
        return None
    return BANKS.get(label.rsplit("@", 1)[1].lower())


async def bank_summaries(db):
    rows = (await db.execute(
        select(Crime.id, Crime.case_number, Crime.description, Crime.occurred_at, Crime.severity,
               Entity.kind, Entity.label)
        .join(EntityMention, EntityMention.crime_id == Crime.id)
        .join(Entity, Entity.id == EntityMention.entity_id)
        .where(Entity.kind.in_(("upi", "account")))
    )).all()
    by_case = defaultdict(set)
    cases = {}
    for row in rows:
        name = bank_name(row.kind, row.label)
        if name:
            by_case[row.id].add(name)
        cases[row.id] = row
    freeze_rows = (await db.execute(
        sql("SELECT crime_id, bank_name, status, frozen_amount, victim_phone, frozen_at, twilio_status FROM bank_freezes WHERE crime_id IS NOT NULL")
    )).mappings().all()
    freezes_by_crime = {str(r["crime_id"]): r for r in freeze_rows}

    groups = defaultdict(list)
    now = datetime.now(UTC)
    for case_id, row in cases.items():
        amounts = analyse(row.description or "").amounts
        # Case narratives can repeat a figure. The largest mention is an estimate, counted once.
        amount = max(amounts, default=None)
        band = ("Unknown" if amount is None else "Above ₹5 lakh" if amount > LIMIT
                else "Exactly ₹5 lakh" if amount == LIMIT else "Below ₹5 lakh")
        age_hours = max(0, (now - row.occurred_at).total_seconds() / 3600)
        freeze = freezes_by_crime.get(str(case_id))
        for name in by_case[case_id] or {"Unknown bank"}:
            groups[name].append({"id": str(case_id), "reference": row.case_number or str(case_id)[:8],
                                 "amount": amount, "band": band, "age_hours": age_hours,
                                 "severity": row.severity, "at": row.occurred_at.isoformat(),
                                 "frozen": bool(freeze and freeze["status"] == "frozen"),
                                 "frozen_at": freeze["frozen_at"].isoformat() if freeze and freeze["frozen_at"] else None,
                                 "frozen_amount": freeze["frozen_amount"] if freeze else None,
                                 "victim_phone": freeze["victim_phone"] if freeze else None,
                                 "twilio_status": freeze["twilio_status"] if freeze else None})
    results = []
    for name, reports in groups.items():
        recent = sum(report["age_hours"] <= 168 for report in reports)
        for report in reports:
            reasons = []
            if report["band"] in ("Above ₹5 lakh", "Exactly ₹5 lakh"):
                reasons.append("Reported amount is at or above ₹5 lakh")
            if report["age_hours"] <= 48:
                reasons.append("Reported incident within 48 hours")
            if report["severity"] >= 4:
                reasons.append("High recorded severity")
            if name != "Unknown bank" and recent >= 3 and report["age_hours"] <= 168:
                reasons.append("At least three linked reports in seven days")
            report["priority"] = "High" if len(reasons) >= 2 or report["band"] == "Above ₹5 lakh" else "Medium" if reasons else "Routine"
            report["reasons"] = reasons or ["No elevated triage signal in the available case data"]
        rank = {"High": 0, "Medium": 1, "Routine": 2}
        reports.sort(key=lambda r: (rank[r["priority"]], r["age_hours"], r["reference"]))
        results.append({"bank": name, "reports": reports, "total_reported": sum(r["amount"] or 0 for r in reports)})
    return sorted(results, key=lambda group: (-sum(r["priority"] == "High" for r in group["reports"]), group["bank"]))
