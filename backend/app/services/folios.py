"""Perhitungan tagihan folio (decisions.md #2, #7, #10).

Service charge dan PB1 dihitung di service layer dengan `Decimal` + `ROUND_HALF_UP`
ke 2 desimal, lalu disimpan sehingga CHECK (total = subtotal + service + pb1) selalu benar.
"""

from decimal import ROUND_HALF_UP, Decimal

from psycopg import Connection

SERVICE_CHARGE_RATE = Decimal("0.10")
PB1_RATE = Decimal("0.10")
CENT = Decimal("0.01")


def _round(value: Decimal) -> Decimal:
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


def compute_totals(subtotal: Decimal) -> dict[str, Decimal]:
    service_charge = _round(subtotal * SERVICE_CHARGE_RATE)
    pb1 = _round((subtotal + service_charge) * PB1_RATE)
    return {
        "subtotal": _round(subtotal),
        "service_charge_amount": service_charge,
        "pb1_amount": pb1,
        "total": _round(subtotal) + service_charge + pb1,
    }


FOLIO_SELECT = """
    select f.id::text, f.reservation_id::text, f.subtotal::text as subtotal,
           f.service_charge_amount::text as service_charge_amount,
           f.pb1_amount::text as pb1_amount, f.total::text as total,
           f.status, f.updated_at,
           r.guest_name, r.room_id::text as room_id, r.status as reservation_status,
           rm.room_number
    from folios f
    join reservations r on r.id = f.reservation_id
    join rooms rm on rm.id = r.room_id
"""

CHARGE_SELECT = """
    select id::text, category, description, amount::text as amount,
           created_by::text, created_at, voided_at, voided_by::text, void_reason
    from folio_charges
    where folio_id = %s
    order by created_at, id
"""


def lock_folio(conn: Connection, folio_id: str) -> dict:
    row = conn.execute(FOLIO_SELECT + " where f.id = %s for update of f", (folio_id,)).fetchone()
    if row is None:
        raise LookupError(folio_id)
    return row


def recompute_folio(conn: Connection, folio_id: str) -> dict:
    """Hitung ulang subtotal dari charges aktif, lalu pajak, dalam transaksi pemanggil."""
    lock_folio(conn, folio_id)
    subtotal = conn.execute(
        "select coalesce(sum(amount), 0)::text as subtotal "
        "from folio_charges where folio_id = %s and voided_at is null",
        (folio_id,),
    ).fetchone()["subtotal"]
    totals = compute_totals(Decimal(subtotal))

    return conn.execute(
        """
        update folios
        set subtotal = %s, service_charge_amount = %s, pb1_amount = %s,
            total = %s, updated_at = now()
        where id = %s
        returning id::text, reservation_id::text, subtotal::text as subtotal,
                  service_charge_amount::text as service_charge_amount,
                  pb1_amount::text as pb1_amount, total::text as total,
                  status, updated_at
        """,
        (
            totals["subtotal"],
            totals["service_charge_amount"],
            totals["pb1_amount"],
            totals["total"],
            folio_id,
        ),
    ).fetchone()
