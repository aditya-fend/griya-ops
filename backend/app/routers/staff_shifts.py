from datetime import date, datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from ..audit import log_audit
from ..deps import CurrentUser, get_current_user, require_csrf, require_roles

router = APIRouter(prefix="/staff-shifts", tags=["staff_shifts"])

ShiftAction = Literal["in", "out"]


class ShiftClock(BaseModel):
    action: ShiftAction
    notes: str | None = Field(default=None, max_length=500)


SHIFT_SELECT = """
    select id::text, user_id::text, shift_date, clock_in, clock_out, notes
    from staff_shifts
"""


def _serialize(row: dict) -> dict:
    return {
        "id": row["id"],
        "user_id": row["user_id"],
        "shift_date": row["shift_date"].isoformat(),
        "clock_in": row["clock_in"].isoformat() if row["clock_in"] else None,
        "clock_out": row["clock_out"].isoformat() if row["clock_out"] else None,
        "notes": row["notes"],
    }


@router.post("/clock", dependencies=[Depends(require_csrf)])
def clock_shift(
    payload: ShiftClock,
    request: Request,
    user: CurrentUser = Depends(get_current_user),
) -> dict:
    pool = request.app.state.pool
    today = date.today()

    with pool.connection() as conn:
        with conn.transaction():
            shift = conn.execute(
                SHIFT_SELECT + " where user_id = %s and shift_date = %s for update",
                (user.id, today),
            ).fetchone()

            if payload.action == "in":
                if shift is not None:
                    raise HTTPException(status_code=409, detail="Sudah clock-in hari ini")
                row = conn.execute(
                    "insert into staff_shifts (user_id, shift_date, clock_in, notes) "
                    "values (%s, %s, now(), %s) "
                    "returning id::text, user_id::text, shift_date, clock_in, clock_out, notes",
                    (user.id, today, payload.notes),
                ).fetchone()

                log_audit(
                    pool,
                    action="staff_shift.clock_in",
                    table_name="staff_shifts",
                    actor_id=user.id,
                    record_id=row["id"],
                    new_data={"shift_date": today.isoformat(), "notes": payload.notes},
                )
                return JSONResponse(content=_serialize(row), status_code=201)

            else:  # clock_out
                if shift is None:
                    raise HTTPException(status_code=409, detail="Belum clock-in hari ini")
                if shift["clock_out"] is not None:
                    raise HTTPException(status_code=409, detail="Sudah clock-out hari ini")

                row = conn.execute(
                    "update staff_shifts set clock_out = now(), notes = coalesce(%s, notes) "
                    "where id = %s "
                    "returning id::text, user_id::text, shift_date, clock_in, clock_out, notes",
                    (payload.notes, shift["id"]),
                ).fetchone()

                log_audit(
                    pool,
                    action="staff_shift.clock_out",
                    table_name="staff_shifts",
                    actor_id=user.id,
                    record_id=shift["id"],
                    old_data={"clock_out": None},
                    new_data={"clock_out": row["clock_out"].isoformat()},
                )

    return _serialize(row)


@router.get("/my")
def my_shifts(
    request: Request,
    user: CurrentUser = Depends(get_current_user),
) -> list[dict]:
    with request.app.state.pool.connection() as conn:
        rows = conn.execute(
            SHIFT_SELECT + " where user_id = %s order by shift_date desc, clock_in desc",
            (user.id,),
        ).fetchall()
    return [_serialize(row) for row in rows]


@router.get("", dependencies=[Depends(require_roles("manager", "admin"))])
def all_shifts(
    request: Request,
) -> list[dict]:
    with request.app.state.pool.connection() as conn:
        rows = conn.execute(
            SHIFT_SELECT + " order by shift_date desc, clock_in desc"
        ).fetchall()
    return [_serialize(row) for row in rows]
