from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

from ..audit import log_audit
from ..deps import CurrentUser, get_current_user, require_csrf, require_roles
from ..services.folios import CHARGE_SELECT, FOLIO_SELECT, recompute_folio

router = APIRouter(prefix="/folio-charges", tags=["folio_charges"])

Category = Literal["room", "fnb", "laundry"]

CHARGE_SELECT_FULL = """
    select id::text, folio_id::text, category, description, amount::text as amount,
           created_by::text, created_at, voided_at, voided_by::text, void_reason
    from folio_charges
"""

FOLIO_LOCK = """
    select f.id::text from folios f where f.id = %s for update of f
"""


class ChargeCreate(BaseModel):
    folio_id: str
    category: Category
    description: str = Field(min_length=1, max_length=200)
    amount: str = Field(pattern=r"^\d+(\.\d{1,2})?$")  # numeric string


class ChargeVoid(BaseModel):
    void_reason: str = Field(min_length=1, max_length=500)


def _serialize(row: dict) -> dict:
    return {
        "id": row["id"],
        "folio_id": row["folio_id"],
        "category": row["category"],
        "description": row["description"],
        "amount": row["amount"],
        "created_by": row["created_by"],
        "created_at": row["created_at"].isoformat(),
        "voided_at": row["voided_at"].isoformat() if row["voided_at"] else None,
        "voided_by": row["voided_by"],
        "void_reason": row["void_reason"],
    }


@router.post("", status_code=201, dependencies=[Depends(require_csrf)])
def add_charge(
    payload: ChargeCreate,
    request: Request,
    user: CurrentUser = Depends(get_current_user),
) -> dict:
    pool = request.app.state.pool
    with pool.connection() as conn:
        with conn.transaction():
            # Lock folio to recompute atomically
            conn.execute(FOLIO_LOCK, (payload.folio_id,))
            row = conn.execute(
                "insert into folio_charges (folio_id, category, description, amount, created_by) "
                "values (%s, %s, %s, %s, %s) "
                "returning id::text, folio_id::text, category, description, amount::text as amount, "
                "created_by::text, created_at, voided_at, voided_by::text, void_reason",
                (payload.folio_id, payload.category, payload.description, payload.amount, user.id),
            ).fetchone()

            # Recompute folio totals
            recompute_folio(conn, payload.folio_id)

    log_audit(
        pool,
        action="folio_charge.created",
        table_name="folio_charges",
        actor_id=user.id,
        record_id=row["id"],
        new_data={
            "folio_id": row["folio_id"],
            "category": row["category"],
            "description": row["description"],
            "amount": row["amount"],
        },
    )
    return _serialize(row)


@router.post("/{charge_id}/void", dependencies=[Depends(require_csrf)])
def void_charge(
    charge_id: str,
    payload: ChargeVoid,
    request: Request,
    user: CurrentUser = Depends(require_roles("manager", "admin")),
) -> dict:
    pool = request.app.state.pool
    with pool.connection() as conn:
        with conn.transaction():
            # Get charge + lock folio
            charge = conn.execute(
                CHARGE_SELECT_FULL + " where id = %s for update", (charge_id,)
            ).fetchone()
            if charge is None:
                raise HTTPException(status_code=404, detail="Tagihan tidak ditemukan")
            if charge["voided_at"] is not None:
                raise HTTPException(status_code=409, detail="Tagihan sudah di-void")

            folio_id = charge["folio_id"]
            conn.execute(FOLIO_LOCK, (folio_id,))

            row = conn.execute(
                "update folio_charges set voided_at = now(), voided_by = %s, void_reason = %s "
                "where id = %s "
                "returning id::text, folio_id::text, category, description, amount::text as amount, "
                "created_by::text, created_at, voided_at, voided_by::text, void_reason",
                (user.id, payload.void_reason, charge_id),
            ).fetchone()

            recompute_folio(conn, folio_id)

    log_audit(
        pool,
        action="folio_charge.voided",
        table_name="folio_charges",
        actor_id=user.id,
        record_id=charge_id,
        old_data={"voided_at": None, "void_reason": None},
        new_data={"voided_at": row["voided_at"].isoformat(), "void_reason": row["void_reason"]},
    )
    return _serialize(row)
