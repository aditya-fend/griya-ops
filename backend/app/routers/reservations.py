from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field, model_validator
from psycopg import errors

from ..audit import log_audit
from ..deps import CurrentUser, get_current_user, require_csrf, require_roles

router = APIRouter(prefix="/reservations", tags=["reservations"])

Status = Literal["pending", "confirmed", "checked_in", "checked_out", "cancelled", "no_show"]
EditableStatus = Literal["pending", "confirmed", "cancelled"]

RESERVATION_SELECT = """
    select id::text, guest_name, guest_phone, room_id::text, check_in, check_out,
           status, created_by::text, deleted_at
    from reservations
"""


class ReservationCreate(BaseModel):
    guest_name: str = Field(min_length=1, max_length=200)
    guest_phone: str = Field(min_length=5, max_length=30)
    room_id: str
    check_in: datetime
    check_out: datetime
    status: Literal["pending", "confirmed"] = "pending"

    @model_validator(mode="after")
    def validate_dates(self):
        if self.check_in.tzinfo is None or self.check_out.tzinfo is None:
            raise ValueError("check_in/check_out harus menyertakan zona waktu")
        if self.check_out <= self.check_in:
            raise ValueError("check_out harus setelah check_in")
        return self


class ReservationUpdate(BaseModel):
    check_in: datetime | None = None
    check_out: datetime | None = None
    status: EditableStatus | None = None

    @model_validator(mode="after")
    def validate_dates(self):
        for value in (self.check_in, self.check_out):
            if value is not None and value.tzinfo is None:
                raise ValueError("Tanggal harus menyertakan zona waktu")
        if self.check_in and self.check_out and self.check_out <= self.check_in:
            raise ValueError("check_out harus setelah check_in")
        return self


def _serialize(row: dict) -> dict:
    return {
        "id": row["id"],
        "guest_name": row["guest_name"],
        "guest_phone": row["guest_phone"],
        "room_id": row["room_id"],
        "check_in": row["check_in"].isoformat(),
        "check_out": row["check_out"].isoformat(),
        "status": row["status"],
        "created_by": row["created_by"],
    }


@router.get("")
def list_reservations(
    request: Request,
    _: CurrentUser = Depends(get_current_user),
) -> list[dict]:
    with request.app.state.pool.connection() as conn:
        rows = conn.execute(
            RESERVATION_SELECT + " where deleted_at is null order by check_in desc"
        ).fetchall()
    return [_serialize(row) for row in rows]


@router.post("", status_code=201, dependencies=[Depends(require_csrf)])
def create_reservation(
    payload: ReservationCreate,
    request: Request,
    user: CurrentUser = Depends(get_current_user),
) -> dict:
    pool = request.app.state.pool
    with pool.connection() as conn:
        with conn.transaction():
            room = conn.execute("select id from rooms where id = %s", (payload.room_id,)).fetchone()
            if room is None:
                raise HTTPException(status_code=404, detail="Kamar tidak ditemukan")

            try:
                with conn.transaction():
                    row = conn.execute(
                        """
                        insert into reservations
                            (guest_name, guest_phone, room_id, check_in, check_out, status, created_by)
                        values (%s, %s, %s, %s, %s, %s, %s)
                        returning id::text, guest_name, guest_phone, room_id::text, check_in,
                                  check_out, status, created_by::text, deleted_at
                        """,
                        (
                            payload.guest_name,
                            payload.guest_phone,
                            payload.room_id,
                            payload.check_in,
                            payload.check_out,
                            payload.status,
                            user.id,
                        ),
                    ).fetchone()
            except errors.ExclusionViolation:
                raise HTTPException(
                    status_code=409,
                    detail="Kamar sudah dibooking pada rentang tanggal tersebut",
                )

    log_audit(
        pool,
        action="reservation.created",
        table_name="reservations",
        actor_id=user.id,
        record_id=row["id"],
        new_data={
            "guest_name": row["guest_name"],
            "guest_phone": row["guest_phone"],
            "room_id": row["room_id"],
            "check_in": row["check_in"].isoformat(),
            "check_out": row["check_out"].isoformat(),
            "status": row["status"],
        },
    )
    return _serialize(row)


@router.patch("/{reservation_id}", dependencies=[Depends(require_csrf)])
def update_reservation(
    reservation_id: str,
    payload: ReservationUpdate,
    request: Request,
    user: CurrentUser = Depends(require_roles("manager", "admin")),
) -> dict:
    changes = payload.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(status_code=422, detail="Tidak ada perubahan")
    if any(value is None for value in changes.values()):
        raise HTTPException(status_code=422, detail="Field tidak boleh null")

    pool = request.app.state.pool
    with pool.connection() as conn:
        with conn.transaction():
            current = conn.execute(
                RESERVATION_SELECT + " where id = %s and deleted_at is null for update",
                (reservation_id,),
            ).fetchone()
            if current is None:
                raise HTTPException(status_code=404, detail="Reservasi tidak ditemukan")

            if current["status"] in ("checked_in", "checked_out") and "status" in changes:
                raise HTTPException(
                    status_code=409,
                    detail="Reservasi yang sudah check-in/out tidak bisa diubah statusnya",
                )

            assignments = ", ".join(f"{field} = %s" for field in changes)
            try:
                with conn.transaction():
                    row = conn.execute(
                        "update reservations set " + assignments + " where id = %s "
                        "returning id::text, guest_name, guest_phone, room_id::text, check_in, "
                        "check_out, status, created_by::text, deleted_at",
                        list(changes.values()) + [reservation_id],
                    ).fetchone()
            except errors.ExclusionViolation:
                raise HTTPException(
                    status_code=409,
                    detail="Kamar sudah dibooking pada rentang tanggal tersebut",
                )
            except errors.CheckViolation:
                raise HTTPException(status_code=422, detail="check_out harus setelah check_in")

    log_audit(
        pool,
        action="reservation.updated",
        table_name="reservations",
        actor_id=user.id,
        record_id=reservation_id,
        old_data={
            "check_in": current["check_in"].isoformat(),
            "check_out": current["check_out"].isoformat(),
            "status": current["status"],
        },
        new_data={
            "guest_name": row["guest_name"],
            "check_in": row["check_in"].isoformat(),
            "check_out": row["check_out"].isoformat(),
            "status": row["status"],
        },
    )
    return _serialize(row)


def _load_for_transition(conn, reservation_id: str) -> dict:
    row = conn.execute(
        RESERVATION_SELECT + " where id = %s and deleted_at is null for update",
        (reservation_id,),
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Reservasi tidak ditemukan")
    return row


@router.post("/{reservation_id}/check-in", dependencies=[Depends(require_csrf)])
def check_in(
    reservation_id: str,
    request: Request,
    user: CurrentUser = Depends(get_current_user),
) -> dict:
    pool = request.app.state.pool
    with pool.connection() as conn:
        with conn.transaction():
            current = _load_for_transition(conn, reservation_id)
            if current["status"] != "confirmed":
                raise HTTPException(
                    status_code=409, detail="Check-in hanya untuk reservasi berstatus confirmed"
                )

            room = conn.execute(
                "select status from rooms where id = %s for update", (current["room_id"],)
            ).fetchone()
            if room["status"] == "occupied":
                raise HTTPException(status_code=409, detail="Kamar sedang terisi")

            row = conn.execute(
                "update reservations set status = 'checked_in' where id = %s "
                "returning id::text, guest_name, guest_phone, room_id::text, check_in, "
                "check_out, status, created_by::text, deleted_at",
                (reservation_id,),
            ).fetchone()
            conn.execute("update rooms set status = 'occupied' where id = %s", (current["room_id"],))
            # Folio dibuka saat check-in (1:1 dengan reservasi); idempoten bila sudah ada.
            conn.execute(
                "insert into folios (reservation_id) values (%s) "
                "on conflict (reservation_id) do nothing",
                (reservation_id,),
            )

    log_audit(
        pool,
        action="reservation.checked_in",
        table_name="reservations",
        actor_id=user.id,
        record_id=reservation_id,
        old_data={"status": current["status"]},
        new_data={"status": row["status"]},
    )
    return _serialize(row)


@router.post("/{reservation_id}/check-out", dependencies=[Depends(require_csrf)])
def check_out(
    reservation_id: str,
    request: Request,
    user: CurrentUser = Depends(get_current_user),
) -> dict:
    pool = request.app.state.pool
    with pool.connection() as conn:
        with conn.transaction():
            current = _load_for_transition(conn, reservation_id)
            if current["status"] != "checked_in":
                raise HTTPException(
                    status_code=409, detail="Check-out hanya untuk reservasi berstatus checked_in"
                )

            row = conn.execute(
                "update reservations set status = 'checked_out' where id = %s "
                "returning id::text, guest_name, guest_phone, room_id::text, check_in, "
                "check_out, status, created_by::text, deleted_at",
                (reservation_id,),
            ).fetchone()
            conn.execute("update rooms set status = 'cleaning' where id = %s", (current["room_id"],))

    log_audit(
        pool,
        action="reservation.checked_out",
        table_name="reservations",
        actor_id=user.id,
        record_id=reservation_id,
        old_data={"status": current["status"]},
        new_data={"status": row["status"]},
    )
    return _serialize(row)


@router.delete("/{reservation_id}", dependencies=[Depends(require_csrf)])
def delete_reservation(
    reservation_id: str,
    request: Request,
    user: CurrentUser = Depends(require_roles("manager", "admin")),
) -> dict[str, bool]:
    pool = request.app.state.pool
    with pool.connection() as conn:
        with conn.transaction():
            current = _load_for_transition(conn, reservation_id)
            if current["status"] == "checked_in":
                raise HTTPException(
                    status_code=409, detail="Reservasi berjalan harus check-out terlebih dahulu"
                )
            conn.execute(
                "update reservations set deleted_at = now() where id = %s", (reservation_id,)
            )

    log_audit(
        pool,
        action="reservation.soft_deleted",
        table_name="reservations",
        actor_id=user.id,
        record_id=reservation_id,
        old_data={"status": current["status"]},
    )
    return {"ok": True}
