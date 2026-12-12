import pytest
from fastapi import Depends

from app.deps import CurrentUser, require_roles
from tests.conftest import login

STAFF = ("staff@griyapersada.local", "GriyaStaff#2026")
MANAGER = ("manager@griyapersada.local", "GriyaManager#2026")


def audit_actions(app) -> list[str]:
    with app.state.pool.connection() as conn:
        rows = conn.execute("select action from audit_logs order by created_at").fetchall()
    return [row["action"] for row in rows]


def test_login_ok_and_me(client, app):
    response = login(client, *STAFF)

    assert response.status_code == 200
    assert response.json()["user"]["role"] == "staff"
    assert "griya_session" in client.cookies
    assert "griya_csrf" in client.cookies

    me = client.get("/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == STAFF[0]
    assert "password_hash" not in me.json()
    assert audit_actions(app)[-1] == "auth.login"


def test_login_wrong_password_logs_denial(client, app):
    response = login(client, STAFF[0], "salah")

    assert response.status_code == 401
    assert "griya_session" not in client.cookies
    assert "auth.login_failed" in audit_actions(app)


def test_me_without_session_is_401_and_logged(client, app):
    response = client.get("/auth/me")

    assert response.status_code == 401
    assert "auth.unauthenticated" in audit_actions(app)


def test_tampered_session_is_401(client, app):
    login(client, *STAFF)
    client.cookies.set("griya_session", "abc.def")

    response = client.get("/auth/me")

    assert response.status_code == 401
    assert "auth.invalid_session" in audit_actions(app)


def test_logout_requires_csrf(client, app):
    login(client, *STAFF)

    rejected = client.post("/auth/logout")
    assert rejected.status_code == 403
    assert "csrf.rejected" in audit_actions(app)

    csrf = client.cookies.get("griya_csrf")
    accepted = client.post("/auth/logout", headers={"X-CSRF-Token": csrf})
    assert accepted.status_code == 200
    assert client.get("/auth/me").status_code == 401


def test_require_roles_blocks_and_logs(app_route=None):
    pytest.importorskip("app")
    from fastapi.testclient import TestClient

    from app.main import create_app
    from app.config import Settings

    app = create_app(Settings(database_url="postgresql://127.0.0.1:55432/griyaops", session_secret="test-secret"))

    @app.get("/_test/manager-only")
    def manager_only(user: CurrentUser = Depends(require_roles("manager", "admin"))):
        return {"ok": True, "role": user.role}

    with TestClient(app) as client:
        with app.state.pool.connection() as conn:
            conn.execute("delete from audit_logs")

        login(client, *STAFF)
        denied = client.get("/_test/manager-only")
        assert denied.status_code == 403

        with app.state.pool.connection() as conn:
            actions = [row["action"] for row in conn.execute("select action from audit_logs")]

        assert "rbac.denied" in actions

        client.post("/auth/logout", headers={"X-CSRF-Token": client.cookies.get("griya_csrf")})
        login(client, *MANAGER)
        allowed = client.get("/_test/manager-only")
        assert allowed.status_code == 200
        assert allowed.json()["role"] == "manager"
