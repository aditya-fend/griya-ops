from fastapi import APIRouter, Depends, HTTPException, Request

from ..audit import log_audit
from ..deps import CurrentUser, get_current_user, require_csrf, require_roles
from ..services.folios import CHARGE_SELECT, FOLIO_SELECT, recompute_folio

router = APIRouter(prefix="/folios", tags=["folios"])


def _serialize(row: dict) -> dict:
    return {
        "id": row["id"],
        "reservation_id": row["reservation_id"],
        "guest_name": row["guest_name"],
        "room_id": row["room_id"],
        "room_number": row["room_number"],
        "reservation_status": row["reservation_status"],
        "subtotal": row["subtotal"],
        "service_charge_amount": row["service_charge_amount"],
        "pb1_amount": row["pb1_amount"],
        "total": row["total"],
        "status": row["status"],
        "updated_at": row["updated_at"].isoformat(),
    }


def _serialize_charge(row: dict) -> dict:
    return {
        "id": row["id"],
        "category": row["category"],
        "description": row["description"],
        "amount": row["amount"],
        "created_by": row["created_by"],
        "created_at": row["created_at"].isoformat(),
        "voided_at": row["voided_at"].isoformat() if row["voided_at"] else None,
        "voided_by": row["voided_by"],
        "void_reason": row["void_reason"],
    }


@router.get("")
def list_folios(
    request: Request,
    _: CurrentUser = Depends(get_current_user),
) -> list[dict]:
    with request.app.state.pool.connection() as conn:
        rows = conn.execute(FOLIO_SELECT + " order by f.updated_at desc").fetchall()
    return [_serialize(row) for row in rows]


@router.get("/{folio_id}")
def get_folio(
    folio_id: str,
    request: Request,
    _: CurrentUser = Depends(get_current_user),
) -> dict:
    with request.app.state.pool.connection() as conn:
        row = conn.execute(FOLIO_SELECT + " where f.id = %s", (folio_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Folio tidak ditemukan")
        charges = conn.execute(CHARGE_SELECT, (folio_id,)).fetchall()

    return {**_serialize(row), "charges": [_serialize_charge(charge) for charge in charges]}


@router.post("/{folio_id}/settle", dependencies=[Depends(require_csrf)])
def settle_folio(
    folio_id: str,
    request: Request,
    user: CurrentUser = Depends(require_roles("manager", "admin")),
) -> dict:
    pool = request.app.state.pool
    with pool.connection() as conn:
        with conn.transaction():
            current = conn.execute(
                FOLIO_SELECT + " where f.id = %s for update of f", (folio_id,)
            ).fetchone()
            if current is None:
                raise HTTPException(status_code=404, detail="Folio tidak ditemukan")
            if current["status"] == "settled":
                raise HTTPException(status_code=409, detail="Folio sudah di-settle")

            totals = recompute_folio(conn, folio_id)
            row = conn.execute(
                "update folios set status = 'settled', updated_at = now() where id = %s "
                "returning id::text, updated_at",
                (folio_id,),
            ).fetchone()

    log_audit(
        pool,
        action="folio.settled",
        table_name="folios",
        actor_id=user.id,
        record_id=folio_id,
        old_data={
            "status": current["status"],
            "subtotal": current["subtotal"],
            "total": current["total"],
        },
        new_data={
            "status": "settled",
            "subtotal": totals["subtotal"],
            "service_charge_amount": totals["service_charge_amount"],
            "pb1_amount": totals["pb1_amount"],
            "total": totals["total"],
            "updated_at": row["updated_at"].isoformat(),
        },
    )

    return {
        **_serialize(
            {**current, **totals, "status": "settled", "updated_at": row["updated_at"]}
        ),
    }
