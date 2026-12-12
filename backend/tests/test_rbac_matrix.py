"""Matriks RBAC 10 baris inti Fase 1–2 (PRD §3).

Setiap baris diuji untuk ketiga role: role yang diizinkan mendapat respons
non-403, role yang ditolak mendapat 403 + catatan `rbac.denied` di audit_logs.
Baris `reports` belum punya endpoint (fitur Fase 3), sehingga dependency-nya
diuji lewat route sintetis dengan guard yang sama.
"""

import pytest
from fastapi import Depends
from fastapi.testclient import TestClient

from app.config import Settings
from app.deps import CurrentUser, require_roles
from app.main import create_app
from tests.conftest import TEST_DB_URL, TEST_SECRET, login

ALL = frozenset({"staff", "manager", "admin"})
MANAGER_ADMIN = frozenset({"manager", "admin"})
ADMIN_ONLY = frozenset({"admin"})

ACCOUNTS = {
    "staff": ("staff@griyapersada.local", "GriyaStaff#2026"),
    "manager": ("manager@griyapersada.local", "GriyaManager#2026"),
    "admin": ("admin@griyapersada.local", "GriyaAdmin#2026"),
}

ROOM_101 = "00000000-0000-4000-8000-000000000101"
ROOM_201 = "00000000-0000-4000-8000-000000000201"
SEED_RESERVATION = "00000000-0000-4000-8000-000000000201"
SEED_FOLIO = "00000000-0000-4000-8000-000000000301"
PENDING_RESERVATION = "00000000-0000-4000-8000-0000000009f1"


def csrf(client) -> dict[str, str]:
    return {"X-CSRF-Token": client.cookies.get("griya_csrf")}


def _create_pending_reservation(app) -> None:
    with app.state.pool.connection() as conn:
        conn.execute(
            "insert into reservations "
            "(id, guest_name, guest_phone, room_id, check_in, check_out, status, created_by) "
            "values (%s, 'Tamu Pending', '081200099911', %s, "
            "now() + interval '300 days', now() + interval '302 days', 'pending', %s)",
            (
                PENDING_RESERVATION,
                "00000000-0000-4000-8000-000000000301",
                "33333333-3333-4333-8333-333333333333",
            ),
        )


def room_view(client, app):
    return client.get("/rooms")


def room_status(client, app):
    return client.patch(
        f"/rooms/{ROOM_101}/status", json={"status": "cleaning"}, headers=csrf(client)
    )


def room_rate(client, app):
    return client.patch(f"/rooms/{ROOM_101}", json={"rate_per_night": 500000}, headers=csrf(client))


def reservation_create(client, app):
    return client.post(
        "/reservations",
        json={
            "guest_name": "Dewi Lestari",
            "guest_phone": "081200011122",
            "room_id": ROOM_201,
            "check_in": "2031-01-10T14:00:00+07:00",
            "check_out": "2031-01-11T12:00:00+07:00",
            "status": "pending",
        },
        headers=csrf(client),
    )


def reservation_check_out(client, app):
    return client.post(f"/reservations/{SEED_RESERVATION}/check-out", headers=csrf(client))


def reservation_modify(client, app):
    _create_pending_reservation(app)
    return client.patch(
        f"/reservations/{PENDING_RESERVATION}",
        json={"status": "cancelled"},
        headers=csrf(client),
    )


def folio_settle(client, app):
    return client.post(f"/folios/{SEED_FOLIO}/settle", headers=csrf(client))


def audit_log_view(client, app):
    return client.get("/audit-logs")


def user_manage(client, app):
    return client.get("/users")


# (nama baris PRD, role yang diizinkan, request representatif)
ROWS = [
    ("rooms.lihat", ALL, room_view),
    ("rooms.status_operasional", ALL, room_status),
    ("rooms.ubah_tarif_tambah", MANAGER_ADMIN, room_rate),
    ("reservations.lihat_buat", ALL, reservation_create),
    ("reservations.check_in_out", ALL, reservation_check_out),
    ("reservations.ubah_batal_hapus", MANAGER_ADMIN, reservation_modify),
    ("folios.settle", MANAGER_ADMIN, folio_settle),
    ("audit_logs.lihat", MANAGER_ADMIN, audit_log_view),
    ("users.kelola_akun", ADMIN_ONLY, user_manage),
]
ROW_IDS = [row[0] for row in ROWS]


@pytest.mark.parametrize("row, allowed, call", ROWS, ids=ROW_IDS)
@pytest.mark.parametrize("role", ["staff", "manager", "admin"])
def test_matrix(row, allowed, call, role, client, app):
    login(client, *ACCOUNTS[role])

    response = call(client, app)

    if role in allowed:
        assert response.status_code < 400, f"{row}: {role} seharusnya diizinkan"
        assert response.status_code != 403
    else:
        assert response.status_code == 403, f"{row}: {role} seharusnya ditolak"
        with app.state.pool.connection() as conn:
            row_audit = conn.execute(
                "select action, status_code, new_data from audit_logs "
                "where action = 'rbac.denied' order by created_at desc limit 1"
            ).fetchone()
        assert row_audit is not None
        assert row_audit["status_code"] == 403
        assert row_audit["new_data"]["role"] == role


def test_reports_row_dependency():
    """`reports` (Fase 3) belum punya endpoint; guard-nya sama dengan rute sintetis ini."""
    app = create_app(Settings(database_url=TEST_DB_URL, session_secret=TEST_SECRET))

    @app.get("/_test/reports")
    def reports(user: CurrentUser = Depends(require_roles("manager", "admin"))):
        return {"role": user.role}

    with TestClient(app) as client:
        login(client, *ACCOUNTS["staff"])
        assert client.get("/_test/reports").status_code == 403

        client.post("/auth/logout", headers=csrf(client))
        login(client, *ACCOUNTS["manager"])
        assert client.get("/_test/reports").json() == {"role": "manager"}

        client.post("/auth/logout", headers=csrf(client))
        login(client, *ACCOUNTS["admin"])
        assert client.get("/_test/reports").json() == {"role": "admin"}
