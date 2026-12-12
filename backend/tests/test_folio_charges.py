from tests.conftest import login

STAFF = ("staff@griyapersada.local", "GriyaStaff#2026")
MANAGER = ("manager@griyapersada.local", "GriyaManager#2026")
ADMIN = ("admin@griyapersada.local", "GriyaAdmin#2026")

SEED_FOLIO = "00000000-0000-4000-8000-000000000301"


def csrf(client) -> dict[str, str]:
    return {"X-CSRF-Token": client.cookies.get("griya_csrf")}


def audit_actions(app) -> list[str]:
    with app.state.pool.connection() as conn:
        rows = conn.execute("select action from audit_logs order by created_at").fetchall()
    return [row["action"] for row in rows]


def test_staff_can_add_charge_to_open_folio(client):
    login(client, *STAFF)

    response = client.post(
        "/folio-charges",
        json={
            "folio_id": SEED_FOLIO,
            "category": "fnb",
            "description": "Makan malam",
            "amount": "150000.00",
        },
        headers=csrf(client),
    )

    assert response.status_code == 201
    charge = response.json()
    assert charge["category"] == "fnb"
    assert charge["amount"] == "150000.00"
    assert charge["voided_at"] is None


def test_add_charge_recomputes_folio_totals(client, app):
    login(client, *STAFF)

    before = client.get(f"/folios/{SEED_FOLIO}").json()
    assert before["subtotal"] == "900000.00"

    client.post(
        "/folio-charges",
        json={"folio_id": SEED_FOLIO, "category": "fnb", "description": "Minum", "amount": "50000.00"},
        headers=csrf(client),
    )

    after = client.get(f"/folios/{SEED_FOLIO}").json()
    assert after["subtotal"] == "950000.00"
    assert after["service_charge_amount"] == "95000.00"
    assert after["pb1_amount"] == "104500.00"
    assert after["total"] == "1149500.00"

    with app.state.pool.connection() as conn:
        row = conn.execute(
            "select total = subtotal + service_charge_amount + pb1_amount as valid "
            "from folios where id = %s",
            (SEED_FOLIO,),
        ).fetchone()
    assert row["valid"] is True


def test_staff_cannot_void_charge(client, app):
    login(client, *STAFF)

    created = client.post(
        "/folio-charges",
        json={"folio_id": SEED_FOLIO, "category": "fnb", "description": "Test", "amount": "10000.00"},
        headers=csrf(client),
    ).json()

    response = client.post(
        f"/folio-charges/{created['id']}/void",
        json={"void_reason": "Salah input"},
        headers=csrf(client),
    )

    assert response.status_code == 403
    assert "rbac.denied" in audit_actions(app)


def test_manager_can_void_charge(client, app):
    login(client, *MANAGER)

    created = client.post(
        "/folio-charges",
        json={"folio_id": SEED_FOLIO, "category": "fnb", "description": "Test", "amount": "10000.00"},
        headers=csrf(client),
    ).json()

    voided = client.post(
        f"/folio-charges/{created['id']}/void",
        json={"void_reason": "Salah input"},
        headers=csrf(client),
    )

    assert voided.status_code == 200
    assert voided.json()["voided_at"] is not None
    assert voided.json()["void_reason"] == "Salah input"
    assert "folio_charge.voided" in audit_actions(app)

    # Folio totals recomputed
    folio = client.get(f"/folios/{SEED_FOLIO}").json()
    assert folio["subtotal"] == "900000.00"


def test_void_requires_reason(client):
    login(client, *MANAGER)

    created = client.post(
        "/folio-charges",
        json={"folio_id": SEED_FOLIO, "category": "fnb", "description": "Test", "amount": "10000.00"},
        headers=csrf(client),
    ).json()

    response = client.post(
        f"/folio-charges/{created['id']}/void",
        json={"void_reason": ""},
        headers=csrf(client),
    )

    assert response.status_code == 422


def test_double_void_rejected(client):
    login(client, *MANAGER)

    created = client.post(
        "/folio-charges",
        json={"folio_id": SEED_FOLIO, "category": "fnb", "description": "Test", "amount": "10000.00"},
        headers=csrf(client),
    ).json()

    client.post(
        f"/folio-charges/{created['id']}/void",
        json={"void_reason": "Alasan 1"},
        headers=csrf(client),
    )

    again = client.post(
        f"/folio-charges/{created['id']}/void",
        json={"void_reason": "Alasan 2"},
        headers=csrf(client),
    )

    assert again.status_code == 409
