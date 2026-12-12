from tests.conftest import login

STAFF = ("staff@griyapersada.local", "GriyaStaff#2026")
MANAGER = ("manager@griyapersada.local", "GriyaManager#2026")

ROOM_101 = "00000000-0000-4000-8000-000000000101"
ROOM_102 = "00000000-0000-4000-8000-000000000102"


def csrf(client) -> dict[str, str]:
    return {"X-CSRF-Token": client.cookies.get("griya_csrf")}


def audit_actions(app) -> list[str]:
    with app.state.pool.connection() as conn:
        rows = conn.execute("select action from audit_logs order by created_at").fetchall()
    return [row["action"] for row in rows]


def test_list_rooms_requires_session(client):
    assert client.get("/rooms").status_code == 401


def test_staff_lists_seeded_rooms(client):
    login(client, *STAFF)

    response = client.get("/rooms")

    assert response.status_code == 200
    rooms = response.json()
    assert [room["room_number"] for room in rooms] == ["101", "102", "201", "202", "301"]
    assert rooms[0]["rate_per_night"] == "450000.00"
    assert {room["status"] for room in rooms} == {"available", "occupied", "cleaning"}


def test_staff_cannot_create_room_and_denial_is_audited(client, app):
    login(client, *STAFF)

    response = client.post(
        "/rooms",
        json={"room_number": "401", "type": "Superior", "rate_per_night": 600000},
        headers=csrf(client),
    )

    assert response.status_code == 403
    assert "rbac.denied" in audit_actions(app)


def test_create_room_requires_csrf(client):
    login(client, *MANAGER)

    response = client.post(
        "/rooms",
        json={"room_number": "401", "type": "Superior", "rate_per_night": 600000},
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "CSRF token invalid"


def test_manager_creates_room_and_duplicate_number_conflicts(client):
    login(client, *MANAGER)
    body = {"room_number": "401", "type": "Superior", "rate_per_night": 600000}

    created = client.post("/rooms", json=body, headers=csrf(client))
    assert created.status_code == 201
    assert created.json()["status"] == "available"
    assert created.json()["rate_per_night"] == "600000.00"

    duplicate = client.post("/rooms", json=body, headers=csrf(client))
    assert duplicate.status_code == 409


def test_staff_can_change_operational_status(client):
    login(client, *STAFF)

    response = client.patch(
        f"/rooms/{ROOM_101}/status", json={"status": "cleaning"}, headers=csrf(client)
    )

    assert response.status_code == 200
    assert response.json()["status"] == "cleaning"


def test_occupied_room_must_be_checked_out_before_cleaning(client):
    login(client, *STAFF)

    response = client.patch(
        f"/rooms/{ROOM_102}/status", json={"status": "cleaning"}, headers=csrf(client)
    )

    assert response.status_code == 409


def test_staff_cannot_change_rate_and_denial_is_audited(client, app):
    login(client, *STAFF)

    response = client.patch(
        f"/rooms/{ROOM_101}", json={"rate_per_night": 100000}, headers=csrf(client)
    )

    assert response.status_code == 403
    assert "rbac.denied" in audit_actions(app)


def test_manager_updates_rate(client):
    login(client, *MANAGER)

    response = client.patch(
        f"/rooms/{ROOM_101}", json={"rate_per_night": 500000}, headers=csrf(client)
    )

    assert response.status_code == 200
    assert response.json()["rate_per_night"] == "500000.00"


def test_update_unknown_room_is_404(client):
    login(client, *MANAGER)

    response = client.patch(
        "/rooms/00000000-0000-4000-8000-999999999999",
        json={"rate_per_night": 500000},
        headers=csrf(client),
    )

    assert response.status_code == 404
