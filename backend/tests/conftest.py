from pathlib import Path

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

ROOT = Path(__file__).resolve().parents[2]
SCHEMA_SQL = (ROOT / "db" / "schema.sql").read_text()
SEED_SQL = (ROOT / "db" / "seed.sql").read_text()

ADMIN_URL = "postgresql://127.0.0.1:55432/postgres"
TEST_DB_NAME = "griyaops_test"
TEST_DB_URL = f"postgresql://127.0.0.1:55432/{TEST_DB_NAME}"
TEST_SECRET = "test-secret"


def _apply(conn: psycopg.Connection, sql: str) -> None:
    conn.execute(sql)


@pytest.fixture(scope="session", autouse=True)
def test_database():
    with psycopg.connect(ADMIN_URL, autocommit=True) as conn:
        conn.execute(f"drop database if exists {TEST_DB_NAME}")
        conn.execute(f"create database {TEST_DB_NAME}")

    with psycopg.connect(TEST_DB_URL, autocommit=True) as conn:
        _apply(conn, SCHEMA_SQL)

    yield


@pytest.fixture(autouse=True)
def reset_data():
    """Setiap test mulai dari seed yang sama (deterministik)."""
    with psycopg.connect(TEST_DB_URL, autocommit=True) as conn:
        conn.execute(
            "truncate table folio_charges, folios, reservations, staff_shifts, "
            "audit_logs, rooms, users restart identity cascade"
        )
        _apply(conn, SEED_SQL)
    yield


@pytest.fixture()
def app():
    return create_app(Settings(database_url=TEST_DB_URL, session_secret=TEST_SECRET))


@pytest.fixture()
def client(app):
    with TestClient(app) as test_client:
        yield test_client


def login(client: TestClient, email: str, password: str):
    return client.post("/auth/login", json={"email": email, "password": password})
