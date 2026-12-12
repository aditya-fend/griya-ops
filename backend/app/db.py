from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool


def create_pool(database_url: str, *, min_size: int = 1, max_size: int = 5) -> ConnectionPool:
    return ConnectionPool(
        conninfo=database_url,
        min_size=min_size,
        max_size=max_size,
        open=False,
        timeout=5,
        kwargs={"row_factory": dict_row},
    )
