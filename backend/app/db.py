from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

# decisions.md #11 & AGENTS §3.1: setiap koneksi memakai zona waktu Asia/Jakarta.
SESSION_OPTIONS = "-c timezone=Asia/Jakarta"


def create_pool(database_url: str, *, min_size: int = 1, max_size: int = 5) -> ConnectionPool:
    return ConnectionPool(
        conninfo=database_url,
        min_size=min_size,
        max_size=max_size,
        open=False,
        timeout=5,
        kwargs={"row_factory": dict_row, "options": SESSION_OPTIONS},
    )
