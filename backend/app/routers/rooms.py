from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from psycopg import errors

from ..audit import log_audit
from ..deps import CurrentUser, get_current_user, require_csrf, require_roles

router = APIRouter(prefix="/rooms", tags=["rooms"])

OperationalStatus = Literal["available", "cleaning"]


class RoomCreate(BaseModel):
    room_number: str = Field(min_length=1, max_length=20)
    type: str = Field(min_length=1, max_length=50)
    rate_per_night: Decimal = Field(ge=0)
    iot_device_id: str | None = Field(default=None, max_length=100)


class RoomUpdate(BaseModel):
    type: str | None = Field(default=None, min_length=1, max_length=50)
    rate_per_night: Decimal | None = Field(default=None, ge=0)
    iot_device_id: str | None = Field(default=None, max_length=100)


class RoomStatusUpdate(BaseModel):
    status: OperationalStatus


def _serialize(row: dict) -> dict:
    return {
        "id": row["id"],
        "room_number": row["room_number"],
        "type": row["type"],
        "rate_per_night": row["rate_per_night"],
        "status": row["status"],
        "iot_device_id": row["iot_device_id"],
    }


ROOM_SELECT = """
    select id::text, room_number, type, rate_per_night::text as rate_per_night,
           status, iot_device_id
    from rooms
"""


@router.get("")
def list_rooms(
    request: Request,
    _: CurrentUser = Depends(get_current_user),
) -> list[dict]:
    with request.app.state.pool.connection() as conn:
        rows = conn.execute(ROOM_SELECT + " order by room_number").fetchall()
    return [_serialize(row) for row in rows]


@router.post("", status_code=201, dependencies=[Depends(require_csrf)])
def create_room(
    payload: RoomCreate,
    request: Request,
    user: CurrentUser = Depends(require_roles("manager", "admin")),
) -> dict:
    with request.app.state.pool.connection() as conn:
        try:
            with conn.transaction():
                row = conn.execute(
                    "insert into rooms (room_number, type, rate_per_night, iot_device_id) "
                    "values (%s, %s, %s, %s) "
                    "returning id::text, room_number, type, "
                    "rate_per_night::text as rate_per_night, status, iot_device_id",
                    (payload.room_number, payload.type, payload.rate_per_night, payload.iot_device_id),
                ).fetchone()
        except errors.UniqueViolation:
            raise HTTPException(status_code=409, detail="Nomor kamar sudah dipakai")

    log_audit(
        request.app.state.pool,
        action="room.created",
        table_name="rooms",
        actor_id=user.id,
        record_id=row["id"],
        new_data={
            "room_number": row["room_number"],
            "type": row["type"],
            "rate_per_night": row["rate_per_night"],
        },
    )
    return _serialize(row)


@router.patch("/{room_id}", dependencies=[Depends(require_csrf)])
def update_room(
    room_id: str,
    payload: RoomUpdate,
    request: Request,
    user: CurrentUser = Depends(require_roles("manager", "admin")),
) -> dict:
    changes = payload.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(status_code=422, detail="Tidak ada perubahan")
    if any(value is None for value in changes.values()):
        raise HTTPException(status_code=422, detail="Field tidak boleh null")

    assignments = ", ".join(f"{field} = %s" for field in changes)
    values = list(changes.values()) + [room_id]

    with request.app.state.pool.connection() as conn:
        with conn.transaction():
            row = conn.execute(
                ROOM_SELECT + f" where id = %s for update", (room_id,)
            ).fetchone()
            if row is None:
                raise HTTPException(status_code=404, detail="Kamar tidak ditemukan")

            updated = conn.execute(
                "update rooms set " + assignments + " where id = %s "
                "returning id::text, room_number, type, rate_per_night::text as rate_per_night, "
                "status, iot_device_id",
                values,
            ).fetchone()

    log_audit(
        request.app.state.pool,
        action="room.updated",
        table_name="rooms",
        actor_id=user.id,
        record_id=room_id,
        old_data={"type": row["type"], "rate_per_night": row["rate_per_night"]},
        new_data={
            "type": updated["type"],
            "rate_per_night": updated["rate_per_night"],
            "iot_device_id": updated["iot_device_id"],
        },
    )
    return _serialize(updated)


@router.patch("/{room_id}/status", dependencies=[Depends(require_csrf)])
def update_room_status(
    room_id: str,
    payload: RoomStatusUpdate,
    request: Request,
    user: CurrentUser = Depends(get_current_user),
) -> dict:
    with request.app.state.pool.connection() as conn:
        with conn.transaction():
            row = conn.execute(
                ROOM_SELECT + " where id = %s for update", (room_id,)
            ).fetchone()
            if row is None:
                raise HTTPException(status_code=404, detail="Kamar tidak ditemukan")
            if row["status"] == "occupied" and payload.status == "cleaning":
                raise HTTPException(
                    status_code=409, detail="Kamar terisi harus check-out sebelum dibersihkan"
                )

            updated = conn.execute(
                "update rooms set status = %s where id = %s "
                "returning id::text, room_number, type, rate_per_night::text as rate_per_night, "
                "status, iot_device_id",
                (payload.status, room_id),
            ).fetchone()

    log_audit(
        request.app.state.pool,
        action="room.status_changed",
        table_name="rooms",
        actor_id=user.id,
        record_id=room_id,
        old_data={"status": row["status"]},
        new_data={"status": updated["status"]},
    )
    return _serialize(updated)
