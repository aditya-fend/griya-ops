import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

DEV_DB = "postgresql://127.0.0.1:55432/griyaops"
TEST_SECRET = "test-secret"


@pytest.fixture()
def app():
    return create_app(Settings(database_url=DEV_DB, session_secret=TEST_SECRET))


@pytest.fixture()
def client(app):
    with TestClient(app) as test_client:
        with app.state.pool.connection() as conn:
            conn.execute("delete from audit_logs")
        yield test_client


def login(client: TestClient, email: str, password: str):
    return client.post("/auth/login", json={"email": email, "password": password})
