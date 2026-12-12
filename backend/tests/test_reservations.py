from datetime import timedelta

from tests.conftest import login

STAFF = ("staff@griyapersada.local", "GriyaStaff#2026")
MANAGER = ("manager@griyapersada.local", "GriyaManager#2026")

ROOM_102 = "00000000-0000-4000-8000-000000000102"
ROOM_201 = "00000000-0000-4000-8000-000000000201"
SEED_RESERVATION = "00000000-0000-4000-8000-000000000201"


def csrf(client) -> dict[str, str]:
    return {"X-CSRF-Token": client.cookies.get("griya_csrf")}


def audit_actions(app) -> list[str]:
    with app.state.pool.connection() as conn:
        rows = conn.execute("select action from audit_logs order by created_at").fetchall()
    return [row["action"] for row in rows]


def seed_window(app) -> tuple[str, str]:
    """Rentang tanggal reservasi seed kamar 102 (checked_in)."""
    with app.state.pool.connection() as conn:
        row = conn.execute(
            "select check_in, check_out from reservations where id = %s",
            (SEED_RESERVATION,),
        ).fetchone()
    return (
        (row["check_in"] + timedelta(hours=1)).isoformat(),
        (row["check_out"] - timedelta(hours=1)).isoformat(),
    )


def body(room_id: str = ROOM_201, status: str = "pending", **overrides) -> dict:
    payload = {
        "guest_name": "Dewi Lestari",
        "guest_phone": "081200011122",
        "room_id": room_id,
        "check_in": "2030-12-20T14:00:00+07:00",
        "check_out": "2030-12-22T12:00:00+07:00",
        "status": status,
    }
    payload.update(overrides)
    return payload


def test_list_reservations_requires_session(client):
    assert client.get("/reservations").status_code == 401


def test_staff_creates_pending_reservation(client):
    login(client, *STAFF)

    response = client.post("/reservations", json=body(), headers=csrf(client))

    assert response.status_code == 201
    created = response.json()
    assert created["status"] == "pending"
    assert created["room_id"] == ROOM_201
    # Sesi DB memakai Asia/Jakarta sehingga offset tersimpan +07:00.
    assert created["check_in"].endswith("+07:00")

    listed = client.get("/reservations").json()
    assert len(listed) == 2
    assert [row["id"] for row in listed if row["id"] == created["id"]] == [created["id"]]


def test_create_reservation_requires_csrf(client):
    login(client, *STAFF)

    assert client.post("/reservations", json=body()).status_code == 403


def test_create_reservation_rejects_naive_datetime(client):
    login(client, *STAFF)

    response = client.post(
        "/reservations",
        json=body(check_in="2030-12-20T14:00:00", check_out="2030-12-22T12:00:00"),
        headers=csrf(client),
    )

    assert response.status_code == 422


def test_create_reservation_rejects_inverted_dates(client):
    login(client, *STAFF)

    response = client.post(
        "/reservations",
        json=body(check_in="2030-12-22T12:00:00+07:00", check_out="2030-12-20T14:00:00+07:00"),
        headers=csrf(client),
    )

    assert response.status_code == 422


def test_confirmed_overlap_is_rejected_with_409(client, app):
    login(client, *STAFF)
    check_in, check_out = seed_window(app)

    response = client.post(
        "/reservations",
        json=body(ROOM_102, "confirmed", check_in=check_in, check_out=check_out),
        headers=csrf(client),
    )

    assert response.status_code == 409


def test_pending_may_overlap_but_confirmation_is_rejected(client, app):
    login(client, *MANAGER)
    check_in, check_out = seed_window(app)
    created = client.post(
        "/reservations",
        json=body(ROOM_102, "pending", check_in=check_in, check_out=check_out),
        headers=csrf(client),
    )
    assert created.status_code == 201

    confirmed = client.patch(
        f"/reservations/{created.json()['id']}",
        json={"status": "confirmed"},
        headers=csrf(client),
    )

    assert confirmed.status_code == 409


def test_create_for_unknown_room_is_404(client):
    login(client, *STAFF)

    response = client.post(
        "/reservations",
        json=body("00000000-0000-4000-8000-999999999999"),
        headers=csrf(client),
    )

    assert response.status_code == 404


def test_staff_cannot_modify_reservation_and_denial_is_audited(client, app):
    login(client, *STAFF)

    response = client.patch(
        f"/reservations/{SEED_RESERVATION}",
        json={"status": "cancelled"},
        headers=csrf(client),
    )

    assert response.status_code == 403
    assert "rbac.denied" in audit_actions(app)


def test_check_in_requires_confirmed_status(client):
    login(client, *STAFF)
    created = client.post("/reservations", json=body(), headers=csrf(client)).json()

    response = client.post(f"/reservations/{created['id']}/check-in", headers=csrf(client))

    assert response.status_code == 409


def test_check_in_and_check_out_update_room_status(client):
    login(client, *MANAGER)
    created = client.post(
        "/reservations", json=body(ROOM_201, "confirmed"), headers=csrf(client)
    ).json()

    checked_in = client.post(f"/reservations/{created['id']}/check-in", headers=csrf(client))
    assert checked_in.status_code == 200
    assert checked_in.json()["status"] == "checked_in"
    rooms = {room["id"]: room for room in client.get("/rooms").json()}
    assert rooms[ROOM_201]["status"] == "occupied"

    checked_out = client.post(f"/reservations/{created['id']}/check-out", headers=csrf(client))
    assert checked_out.status_code == 200
    assert checked_out.json()["status"] == "checked_out"
    rooms = {room["id"]: room for room in client.get("/rooms").json()}
    assert rooms[ROOM_201]["status"] == "cleaning"

    again = client.post(f"/reservations/{created['id']}/check-out", headers=csrf(client))
    assert again.status_code == 409


def test_manager_soft_deletes_and_list_excludes_it(client, app):
    login(client, *MANAGER)
    created = client.post("/reservations", json=body(), headers=csrf(client)).json()

    deleted = client.delete(f"/reservations/{created['id']}", headers=csrf(client))
    assert deleted.status_code == 200

    assert created["id"] not in [row["id"] for row in client.get("/reservations").json()]
    with app.state.pool.connection() as conn:
        row = conn.execute(
            "select deleted_at from reservations where id = %s", (created["id"],)
        ).fetchone()
    assert row["deleted_at"] is not None


def test_staff_cannot_soft_delete(client, app):
    login(client, *STAFF)

    response = client.delete(f"/reservations/{SEED_RESERVATION}", headers=csrf(client))

    assert response.status_code == 403
    assert "rbac.denied" in audit_actions(app)
