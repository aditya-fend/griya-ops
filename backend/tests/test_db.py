from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from tests.conftest import TEST_DB_URL, TEST_SECRET


def test_connections_use_jakarta_timezone():
    app = create_app(Settings(database_url=TEST_DB_URL, session_secret=TEST_SECRET))
    with TestClient(app):
        with app.state.pool.connection() as conn:
            row = conn.execute("select current_setting('TimeZone') as tz, now() as ts").fetchone()

    assert row["tz"] == "Asia/Jakarta"
    assert row["ts"].utcoffset().total_seconds() == 7 * 3600
