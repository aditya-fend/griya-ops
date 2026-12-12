from decimal import Decimal
from datetime import date, datetime, timedelta

from tests.conftest import login

MANAGER = ("manager@griyapersada.local", "GriyaManager#2026")
STAFF = ("staff@griyapersada.local", "GriyaStaff#2026")
SEED_FOLIO = "00000000-0000-4000-8000-000000000301"


def csrf(client) -> dict[str, str]:
    return {"X-CSRF-Token": client.cookies.get("griya_csrf")}


def test_staff_cannot_access_night_audit(client):
    login(client, *STAFF)

    assert client.get("/reports/night-audit").status_code == 403


def test_manager_sees_night_audit_today(client):
    login(client, *MANAGER)

    report = client.get("/reports/night-audit").json()

    assert "target_date" in report
    assert "folios" in report
    assert "totals" in report
    assert isinstance(report["folios"], list)
    assert set(report["totals"].keys()) == {"subtotal", "service_charge_amount", "pb1_amount", "total"}


def test_night_audit_filters_by_date(client):
    login(client, *MANAGER)

    # Settle folio seed (sudah settled dari test sebelumnya mungkin)
    # Pastikan ada folio settled hari ini
    report_today = client.get("/reports/night-audit").json()

    # Tanggal besok harus kosong
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    report_tomorrow = client.get(f"/reports/night-audit?target_date={tomorrow}").json()

    assert report_tomorrow["totals"]["total"] == "0.00"
    assert report_tomorrow["folios"] == []


def test_night_audit_totals_correct(client, app):
    login(client, *MANAGER)

    report = client.get("/reports/night-audit").json()

    # Verifikasi manual: total = sum(folio.total)
    manual_total = sum((Decimal(f["total"]) for f in report["folios"]), Decimal("0"))
    assert Decimal(report["totals"]["total"]) == manual_total.quantize(Decimal("0.01"))

    # Verifikasi invarian per folio
    for folio in report["folios"]:
        subtotal = Decimal(folio["subtotal"])
        service = Decimal(folio["service_charge_amount"])
        pb1 = Decimal(folio["pb1_amount"])
        total = Decimal(folio["total"])
        assert total == (subtotal + service + pb1).quantize(Decimal("0.01"))
