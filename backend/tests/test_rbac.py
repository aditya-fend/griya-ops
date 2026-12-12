from fastapi import Depends
from fastapi.testclient import TestClient

from app.config import Settings
from app.deps import CurrentUser, require_roles
from app.main import create_app
from tests.conftest import TEST_DB_URL, TEST_SECRET, login

STAFF = ("staff@griyapersada.local", "GriyaStaff#2026")
MANAGER = ("manager@griyapersada.local", "GriyaManager#2026")


def test_require_roles_blocks_and_logs():
    app = create_app(Settings(database_url=TEST_DB_URL, session_secret=TEST_SECRET))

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
