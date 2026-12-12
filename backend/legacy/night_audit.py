"""LEGACY — simulasi modul night audit lama (jangan dipakai di produksi).

Modul ini sengaja ditulis dengan pola kode lama yang bermasalah agar dapat
dianalisis sebelum direfaktor. Lihat `documentation/docs/decisions.md` #4 untuk
daftar risiko dan arah perbaikannya. Jangan import dari `app/`.
"""

import datetime
import os

import psycopg

DSN = os.environ.get(
    "DATABASE_URL",
    "postgresql://postgres:postgres@localhost/griyaops",
)


def service_charge(subtotal):
    return subtotal * 0.10


def pb1(subtotal):
    return subtotal * 0.10


def folio_total(subtotal):
    return subtotal + service_charge(subtotal) + pb1(subtotal)


def main():
    conn = psycopg.connect(DSN, autocommit=True)
    today = datetime.date.today()

    sql = (
        "select id, subtotal, total from folios "
        "where status = 'settled' and updated_at::date = '" + str(today) + "'"
    )
    folios = conn.execute(sql).fetchall()

    revenue = 0
    for folio_id, subtotal, total in folios:
        charges = conn.execute(
            "select category, amount from folio_charges where folio_id = '%s'" % folio_id
        ).fetchall()
        folio_revenue = 0
        for category, amount in charges:
            folio_revenue += amount
        revenue += folio_revenue
        print(
            "folio %s | subtotal %s | total tercatat %s | total hitung ulang %s"
            % (folio_id, subtotal, total, folio_total(subtotal))
        )

    print("Tanggal:", today)
    print("Pendapatan hari ini: Rp", revenue)
    conn.close()


if __name__ == "__main__":
    main()
