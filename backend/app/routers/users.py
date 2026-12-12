from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from psycopg import errors

from ..audit import log_audit
from ..deps import CurrentUser, require_csrf, require_roles
from ..security import hash_password

router = APIRouter(prefix="/users", tags=["users"])

Role = Literal["staff", "manager", "admin"]

USER_SELECT = """
    select id::text, name, email, role, created_at, deleted_at
    from users
"""


class UserCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=256)
    role: Role


class UserUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    role: Role | None = None
    password: str | None = Field(default=None, min_length=8, max_length=256)


def _serialize(row: dict) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "role": row["role"],
        "created_at": row["created_at"].isoformat(),
        "deleted_at": row["deleted_at"].isoformat() if row["deleted_at"] else None,
    }


def _normalize_email(email: str) -> str:
    # Skema mewajibkan email lowercase (CHECK email = lower(btrim(email))).
    return email.strip().lower()


@router.get("")
def list_users(
    request: Request,
    _: CurrentUser = Depends(require_roles("admin")),
) -> list[dict]:
    with request.app.state.pool.connection() as conn:
        rows = conn.execute(USER_SELECT + " where deleted_at is null order by name").fetchall()
    return [_serialize(row) for row in rows]


@router.post("", status_code=201, dependencies=[Depends(require_csrf)])
def create_user(
    payload: UserCreate,
    request: Request,
    user: CurrentUser = Depends(require_roles("admin")),
) -> dict:
    pool = request.app.state.pool
    with pool.connection() as conn:
        try:
            with conn.transaction():
                row = conn.execute(
                    "insert into users (name, email, password_hash, role) "
                    "values (%s, %s, %s, %s) "
                    "returning id::text, name, email, role, created_at, deleted_at",
                    (
                        payload.name.strip(),
                        _normalize_email(payload.email),
                        hash_password(payload.password),
                        payload.role,
                    ),
                ).fetchone()
        except errors.UniqueViolation:
            raise HTTPException(status_code=409, detail="Email sudah terdaftar")

    log_audit(
        pool,
        action="user.created",
        table_name="users",
        actor_id=user.id,
        record_id=row["id"],
        new_data={"name": row["name"], "email": row["email"], "role": row["role"]},
    )
    return _serialize(row)


@router.patch("/{user_id}", dependencies=[Depends(require_csrf)])
def update_user(
    user_id: str,
    payload: UserUpdate,
    request: Request,
    actor: CurrentUser = Depends(require_roles("admin")),
) -> dict:
    changes = payload.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(status_code=422, detail="Tidak ada perubahan")
    if any(value is None for value in changes.values()):
        raise HTTPException(status_code=422, detail="Field tidak boleh null")

    db_values: dict[str, object] = {}
    if "name" in changes:
        db_values["name"] = changes["name"].strip()
    if "role" in changes:
        db_values["role"] = changes["role"]
    if "password" in changes:
        db_values["password_hash"] = hash_password(changes["password"])

    assignments = ", ".join(f"{field} = %s" for field in db_values)
    pool = request.app.state.pool
    with pool.connection() as conn:
        with conn.transaction():
            current = conn.execute(
                USER_SELECT + " where id = %s", (user_id,)
            ).fetchone()
            if current is None:
                raise HTTPException(status_code=404, detail="User tidak ditemukan")

            row = conn.execute(
                "update users set " + assignments + " where id = %s "
                "returning id::text, name, email, role, created_at, deleted_at",
                list(db_values.values()) + [user_id],
            ).fetchone()

    log_audit(
        pool,
        action="user.updated",
        table_name="users",
        actor_id=actor.id,
        record_id=user_id,
        old_data={"name": current["name"], "role": current["role"]},
        new_data={"name": row["name"], "role": row["role"]},
    )
    return _serialize(row)


@router.delete("/{user_id}", dependencies=[Depends(require_csrf)])
def delete_user(
    user_id: str,
    request: Request,
    actor: CurrentUser = Depends(require_roles("admin")),
) -> dict[str, bool]:
    if user_id == actor.id:
        raise HTTPException(status_code=409, detail="Tidak dapat menonaktifkan akun sendiri")

    pool = request.app.state.pool
    with pool.connection() as conn:
        with conn.transaction():
            current = conn.execute(
                USER_SELECT + " where id = %s and deleted_at is null", (user_id,)
            ).fetchone()
            if current is None:
                raise HTTPException(status_code=404, detail="User tidak ditemukan")
            conn.execute("update users set deleted_at = now() where id = %s", (user_id,))

    log_audit(
        pool,
        action="user.soft_deleted",
        table_name="users",
        actor_id=actor.id,
        record_id=user_id,
        old_data={"email": current["email"], "role": current["role"]},
    )
    return {"ok": True}
