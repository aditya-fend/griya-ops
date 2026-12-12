from decimal import Decimal
from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends, Query, Request

from ..audit import log_audit
from ..deps import CurrentUser, require_roles

router = APIRouter(prefix="/reports", tags=["reports"])

REPORT_SELECT = """
    select
        f.id::text as folio_id,
        f.reservation_id::text,
        r.guest_name,
        r.room_id::text,
        rm.room_number,
        f.subtotal::text,
        f.service_charge_amount::text,
        f.pb1_amount::text,
        f.total::text,
        f.status,
        f.updated_at
    from folios f
    join reservations r on r.id = f.reservation_id
    join rooms rm on rm.id = r.room_id
"""


@router.get("/night-audit", dependencies=[Depends(require_roles("manager", "admin"))])
def night_audit(
    request: Request,
    target_date: date = Query(default_factory=date.today, description="Tanggal laporan (WIB)"),
) -> dict:
    pool = request.app.state.pool

    # Rentang hari Asia/Jakarta: [target_date 00:00, target_date+1 00:00)
    start = datetime.combine(target_date, datetime.min.time())
    end = start + timedelta(days=1)

    with pool.connection() as conn:
        rows = conn.execute(
            REPORT_SELECT
            + " where f.status = 'settled' and f.updated_at >= %s and f.updated_at < %s "
              "order by f.updated_at",
            (start, end),
        ).fetchall()

    folios = [
        {
            "folio_id": row["folio_id"],
            "guest_name": row["guest_name"],
            "room_number": row["room_number"],
            "subtotal": row["subtotal"],
            "service_charge_amount": row["service_charge_amount"],
            "pb1_amount": row["pb1_amount"],
            "total": row["total"],
            "settled_at": row["updated_at"].isoformat(),
        }
        for row in rows
    ]

    totals = {
        "subtotal": "0.00",
        "service_charge_amount": "0.00",
        "pb1_amount": "0.00",
        "total": "0.00",
    }
    for folio in folios:
        for key in totals:
            totals[key] = str(
                (Decimal(totals[key]) + Decimal(folio[key])).quantize(Decimal("0.01"))
            )

    log_audit(
        pool,
        action="report.night_audit",
        table_name="reports",
        actor_id=request.state.user_id if hasattr(request.state, "user_id") else None,
        actor_label=request.client.host if request.client else "unknown",
        new_data={"target_date": target_date.isoformat(), "folio_count": len(folios)},
    )

    return {
        "target_date": target_date.isoformat(),
        "folios": folios,
        "totals": totals,
    }
