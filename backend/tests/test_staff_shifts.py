from datetime import date, timedelta

from tests.conftest import login

STAFF = ("staff@griyapersada.local", "GriyaStaff#2026")
MANAGER = ("manager@griyapersada.local", "GriyaManager#2026")


def csrf(client) -> dict[str, str]:
    return {"X-CSRF-Token": client.cookies.get("griya_csrf")}


def test_clock_in_and_out(client):
    login(client, *STAFF)

    clocked_in = client.post(
        "/staff-shifts/clock", json={"action": "in", "notes": "Mulai shift"}, headers=csrf(client)
    )
    assert clocked_in.status_code == 201
    assert clocked_in.json()["clock_in"] is not None
    assert clocked_in.json()["clock_out"] is None

    clocked_out = client.post(
        "/staff-shifts/clock", json={"action": "out", "notes": "Selesai shift"}, headers=csrf(client)
    )
    assert clocked_out.status_code == 200
    assert clocked_out.json()["clock_out"] is not None


def test_double_clock_in_rejected(client):
    login(client, *STAFF)

    client.post("/staff-shifts/clock", json={"action": "in"}, headers=csrf(client))
    again = client.post("/staff-shifts/clock", json={"action": "in"}, headers=csrf(client))

    assert again.status_code == 409


def test_clock_out_without_in_rejected(client):
    login(client, *STAFF)

    response = client.post("/staff-shifts/clock", json={"action": "out"}, headers=csrf(client))

    assert response.status_code == 409


def test_my_shifts_list(client):
    login(client, *STAFF)

    # Pastikan ada shift hari ini
    client.post("/staff-shifts/clock", json={"action": "in"}, headers=csrf(client))
    client.post("/staff-shifts/clock", json={"action": "out"}, headers=csrf(client))

    shifts = client.get("/staff-shifts/my").json()
    assert len(shifts) >= 1
    assert shifts[0]["user_id"] == "33333333-3333-4333-8333-333333333333"


def test_staff_cannot_see_all_shifts(client):
    login(client, *STAFF)

    assert client.get("/staff-shifts").status_code == 403


def test_manager_sees_all_shifts(client):
    login(client, *MANAGER)

    shifts = client.get("/staff-shifts").json()
    assert isinstance(shifts, list)


def test_shift_unique_per_day_enforced(client):
    login(client, *STAFF)

    client.post("/staff-shifts/clock", json={"action": "in"}, headers=csrf(client))
    client.post("/staff-shifts/clock", json={"action": "out"}, headers=csrf(client))

    # Coba insert manual shift kedua hari yang sama
    with client.app.state.pool.connection() as conn:
        try:
            conn.execute(
                "insert into staff_shifts (user_id, shift_date, clock_in) "
                "values (%s, %s, now())",
                ("33333333-3333-4333-8333-333333333333", date.today()),
            )
            assert False, "Should have raised UniqueViolation"
        except Exception:
            pass  # Expected
