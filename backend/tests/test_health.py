from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

from tests.conftest import TEST_DB_URL


def test_health_ok() -> None:
    with TestClient(create_app(Settings(database_url=TEST_DB_URL))) as client:
        response = client.get("/healthz")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "db": "ok"}


def test_health_reports_db_unavailable() -> None:
    unreachable = "postgresql://127.0.0.1:59999/griyaops?connect_timeout=2"
    with TestClient(create_app(Settings(database_url=unreachable))) as client:
        response = client.get("/healthz")

    assert response.status_code == 503
    assert response.json() == {"status": "error", "db": "unavailable"}
