from typing import Any

from psycopg_pool import ConnectionPool

# Kolom yang tidak boleh muncul di audit_logs (AGENTS §3.6).
PII_FIELDS = {"guest_name", "guest_phone", "password_hash", "email", "name"}
REDACTED = "[redacted]"


def redact(data: dict[str, Any] | None) -> dict[str, Any] | None:
    if data is None:
        return None
    return {key: (REDACTED if key in PII_FIELDS else value) for key, value in data.items()}


def log_audit(
    pool: ConnectionPool,
    *,
    action: str,
    table_name: str,
    actor_id: str | None = None,
    actor_label: str | None = None,
    record_id: str | None = None,
    status_code: int | None = None,
    old_data: dict[str, Any] | None = None,
    new_data: dict[str, Any] | None = None,
) -> None:
    """Menulis audit log; kegagalan audit tidak boleh menggagalkan request."""
    try:
        with pool.connection(timeout=2) as conn:
            conn.execute(
                """
                insert into audit_logs
                    (actor_id, actor_label, action, table_name, record_id,
                     status_code, old_data, new_data)
                values (%s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    actor_id,
                    actor_label,
                    action,
                    table_name,
                    record_id,
                    status_code,
                    _json(old_data),
                    _json(new_data),
                ),
            )
    except Exception:
        pass


def _json(data: dict[str, Any] | None) -> str | None:
    import json

    return None if data is None else json.dumps(redact(data))
