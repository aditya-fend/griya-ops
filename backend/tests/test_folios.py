from decimal import Decimal

from app.services.folios import compute_totals
from tests.conftest import login

STAFF = ("staff@griyapersada.local", "GriyaStaff#2026")
MANAGER = ("manager@griyapersada.local", "GriyaManager#2026")

SEED_FOLIO = "00000000-0000-4000-8000-000000000301"
ROOM_201 = "00000000-0000-4000-8000-000000000201"


def csrf(client) -> dict[str, str]:
    return {"X-CSRF-Token": client.cookies.get("griya_csrf")}


def audit_actions(app) -> list[str]:
    with app.state.pool.connection() as conn:
        rows = conn.execute("select action from audit_logs order by created_at").fetchall()
    return [row["action"] for row in rows]


def test_totals_zero():
    assert compute_totals(Decimal("0")) == {
        "subtotal": Decimal("0.00"),
        "service_charge_amount": Decimal("0.00"),
        "pb1_amount": Decimal("0.00"),
        "total": Decimal("0.00"),
    }


def test_totals_service_then_pb1():
    # 333.33 -> service 33.33 (10%) -> PB1 36.67 (10% dari 366.66) -> total 403.33
    assert compute_totals(Decimal("333.33")) == {
        "subtotal": Decimal("333.33"),
        "service_charge_amount": Decimal("33.33"),
        "pb1_amount": Decimal("36.67"),
        "total": Decimal("403.33"),
    }


def test_totals_round_half_up():
    # 100000.05 -> service 10000.005 -> HALF_UP 10000.01
    #            -> PB1 (110000.06 * 10%) 11000.006 -> HALF_UP 11000.01
    assert compute_totals(Decimal("100000.05")) == {
        "subtotal": Decimal("100000.05"),
        "service_charge_amount": Decimal("10000.01"),
        "pb1_amount": Decimal("11000.01"),
        "total": Decimal("121000.07"),
    }


def test_list_folios_requires_session(client):
    assert client.get("/folios").status_code == 401


def test_seed_folio_detail(client):
    login(client, *STAFF)

    response = client.get(f"/folios/{SEED_FOLIO}")

    assert response.status_code == 200
    folio = response.json()
    assert folio["guest_name"] == "Rina Wijaya"
    assert folio["room_number"] == "102"
    assert folio["subtotal"] == "900000.00"
    assert folio["service_charge_amount"] == "90000.00"
    assert folio["pb1_amount"] == "99000.00"
    assert folio["total"] == "1089000.00"
    assert folio["status"] == "open"
    assert [charge["amount"] for charge in folio["charges"]] == ["450000.00", "450000.00"]
    assert all(charge["voided_at"] is None for charge in folio["charges"])


def test_unknown_folio_is_404(client):
    login(client, *STAFF)

    response = client.get("/folios/00000000-0000-4000-8000-999999999999")

    assert response.status_code == 404


def test_staff_cannot_settle_and_denial_is_audited(client, app):
    login(client, *STAFF)

    response = client.post(f"/folios/{SEED_FOLIO}/settle", headers=csrf(client))

    assert response.status_code == 403
    assert "rbac.denied" in audit_actions(app)


def test_settle_requires_csrf(client):
    login(client, *MANAGER)

    assert client.post(f"/folios/{SEED_FOLIO}/settle").status_code == 403


def test_manager_settles_seed_folio(client, app):
    login(client, *MANAGER)

    response = client.post(f"/folios/{SEED_FOLIO}/settle", headers=csrf(client))

    assert response.status_code == 200
    settled = response.json()
    assert settled["status"] == "settled"
    assert settled["total"] == "1089000.00"
    assert "folio.settled" in audit_actions(app)

    again = client.post(f"/folios/{SEED_FOLIO}/settle", headers=csrf(client))
    assert again.status_code == 409


def test_settle_recomputes_from_charges_with_rounding(client, app):
    login(client, *MANAGER)
    with app.state.pool.connection() as conn:
        conn.execute(
            "insert into folio_charges (folio_id, category, description, amount, created_by) "
            "values (%s, 'fnb', 'Makan malam', 100000.05, %s)",
            (SEED_FOLIO, "33333333-3333-4333-8333-333333333333"),
        )

    response = client.post(f"/folios/{SEED_FOLIO}/settle", headers=csrf(client))

    assert response.status_code == 200
    settled = response.json()
    assert settled["subtotal"] == "1000000.05"
    assert settled["service_charge_amount"] == "100000.01"
    assert settled["pb1_amount"] == "110000.01"
    assert settled["total"] == "1210000.07"

    with app.state.pool.connection() as conn:
        row = conn.execute(
            "select total = subtotal + service_charge_amount + pb1_amount as valid "
            "from folios where id = %s",
            (SEED_FOLIO,),
        ).fetchone()
    assert row["valid"] is True


def test_check_in_opens_empty_folio(client):
    login(client, *MANAGER)
    reservation = client.post(
        "/reservations",
        json={
            "guest_name": "Dewi Lestari",
            "guest_phone": "081200011122",
            "room_id": ROOM_201,
            "check_in": "2030-12-20T14:00:00+07:00",
            "check_out": "2030-12-22T12:00:00+07:00",
            "status": "confirmed",
        },
        headers=csrf(client),
    ).json()

    checked_in = client.post(f"/reservations/{reservation['id']}/check-in", headers=csrf(client))
    assert checked_in.status_code == 200

    folios = client.get("/folios").json()
    folio = next(row for row in folios if row["reservation_id"] == reservation["id"])
    assert folio["status"] == "open"
    assert folio["subtotal"] == "0.00"
    assert folio["total"] == "0.00"
