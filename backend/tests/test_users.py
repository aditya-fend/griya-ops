from tests.conftest import login

ADMIN = ("admin@griyapersada.local", "GriyaAdmin#2026")
MANAGER = ("manager@griyapersada.local", "GriyaManager#2026")
STAFF = ("staff@griyapersada.local", "GriyaStaff#2026")


def csrf(client) -> dict[str, str]:
    return {"X-CSRF-Token": client.cookies.get("griya_csrf")}


def test_admin_lists_users_without_password_hash(client):
    login(client, *ADMIN)

    response = client.get("/users")

    assert response.status_code == 200
    users = response.json()
    assert len(users) == 3
    assert all("password_hash" not in user for user in users)


def test_admin_creates_user_that_can_log_in(client):
    login(client, *ADMIN)
    created = client.post(
        "/users",
        json={
            "name": "Rani Kusuma",
            "email": " Rani@GriyaPersada.local ",
            "password": "RaniRahasia#2026",
            "role": "staff",
        },
        headers=csrf(client),
    )

    assert created.status_code == 201
    assert created.json()["email"] == "rani@griyapersada.local"

    client.post("/auth/logout", headers=csrf(client))
    logged_in = login(client, "rani@griyapersada.local", "RaniRahasia#2026")
    assert logged_in.status_code == 200
    assert logged_in.json()["user"]["role"] == "staff"


def test_create_user_rejects_duplicate_email(client):
    login(client, *ADMIN)

    response = client.post(
        "/users",
        json={
            "name": "Duplikat",
            "email": "staff@griyapersada.local",
            "password": "Duplikat#2026",
            "role": "staff",
        },
        headers=csrf(client),
    )

    assert response.status_code == 409


def test_admin_changes_role_and_old_session_is_affected(client):
    login(client, *ADMIN)
    staff_id = "33333333-3333-4333-8333-333333333333"

    updated = client.patch(
        f"/users/{staff_id}", json={"role": "manager"}, headers=csrf(client)
    )
    assert updated.status_code == 200
    assert updated.json()["role"] == "manager"

    client.post("/auth/logout", headers=csrf(client))
    login(client, *STAFF)
    me = client.get("/auth/me")
    assert me.json()["role"] == "manager"


def test_admin_cannot_deactivate_self(client):
    login(client, *ADMIN)

    response = client.delete(
        f"/users/{client.get('/auth/me').json()['id']}", headers=csrf(client)
    )

    assert response.status_code == 409


def test_deactivated_user_cannot_log_in(client):
    login(client, *ADMIN)
    staff_id = "33333333-3333-4333-8333-333333333333"

    assert client.delete(f"/users/{staff_id}", headers=csrf(client)).status_code == 200

    client.post("/auth/logout", headers=csrf(client))
    assert login(client, *STAFF).status_code == 401


def test_manager_cannot_manage_users(client):
    login(client, *MANAGER)

    assert client.get("/users").status_code == 403


def test_audit_logs_are_filterable(client):
    login(client, *MANAGER)
    client.get("/audit-logs")

    response = client.get("/audit-logs", params={"action": "auth.login", "limit": 5})

    assert response.status_code == 200
    rows = response.json()
    assert rows
    assert {row["action"] for row in rows} == {"auth.login"}
    assert all("created_at" in row for row in rows)


def test_staff_cannot_read_audit_logs(client):
    login(client, *STAFF)

    assert client.get("/audit-logs").status_code == 403
