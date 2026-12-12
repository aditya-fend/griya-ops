from fastapi import APIRouter, Depends, Query, Request

from ..deps import CurrentUser, require_roles

router = APIRouter(prefix="/audit-logs", tags=["audit"])

AUDIT_SELECT = """
    select id::text, actor_id::text, actor_label, action, table_name,
           record_id::text, status_code, old_data, new_data, created_at
    from audit_logs
"""


def _serialize(row: dict) -> dict:
    return {
        "id": row["id"],
        "actor_id": row["actor_id"],
        "actor_label": row["actor_label"],
        "action": row["action"],
        "table_name": row["table_name"],
        "record_id": row["record_id"],
        "status_code": row["status_code"],
        "old_data": row["old_data"],
        "new_data": row["new_data"],
        "created_at": row["created_at"].isoformat(),
    }


@router.get("")
def list_audit_logs(
    request: Request,
    limit: int = Query(default=50, ge=1, le=200),
    action: str | None = Query(default=None, max_length=100),
    _: CurrentUser = Depends(require_roles("manager", "admin")),
) -> list[dict]:
    sql = AUDIT_SELECT
    params: list[object] = []
    if action:
        sql += " where action = %s"
        params.append(action)
    sql += " order by created_at desc, id desc limit %s"
    params.append(limit)

    with request.app.state.pool.connection() as conn:
        rows = conn.execute(sql, params).fetchall()
    return [_serialize(row) for row in rows]
