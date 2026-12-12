# Arsitektur Sistem & Desain Database — GriyaOps

---

## 1. Stack Teknologi
- **Backend:** Python **FastAPI** + Pydantic + PostgreSQL (`psycopg` / SQLAlchemy) + `pytest` + `paho-mqtt` (Fase 4).
- **Frontend:** **Next.js** (App Router) + **TypeScript**.
- **Database:** **PostgreSQL** (`TIMESTAMPTZ` dengan `TimeZone=Asia/Jakarta` pada koneksi/sesi, `NUMERIC(12,2)` untuk uang).
- **Auth & Security:** Password hashing (`argon2`/`bcrypt`), HTTP-only session cookie (`SameSite=Lax` + CSRF token), RBAC dependency di backend, `.env` untuk secrets.
- **Infra & Deploy:** Docker Compose (dev/demo 5 menit), `nginx` reverse proxy + `systemd` unit di `deploy/` (teruji di VM lokal).

---

## 2. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    users ||--o{ reservations : creates
    users ||--o{ folio_charges : creates
    users ||--o{ staff_shifts : works
    users |o--o{ audit_logs : triggers
    rooms ||--o{ reservations : hosts
    reservations ||--|| folios : has
    folios ||--o{ folio_charges : contains

    users {
        uuid id PK
        string name
        string email UK
        string password_hash
        string role
        timestamptz created_at
        timestamptz deleted_at
    }
    rooms {
        uuid id PK
        string room_number UK
        string type
        numeric rate_per_night
        string status
        string iot_device_id
    }
    reservations {
        uuid id PK
        string guest_name
        string guest_phone
        uuid room_id FK
        timestamptz check_in
        timestamptz check_out
        string status
        uuid created_by FK
        timestamptz deleted_at
    }
    folios {
        uuid id PK
        uuid reservation_id FK,UK
        numeric subtotal
        numeric service_charge_amount
        numeric pb1_amount
        numeric total
        string status
        timestamptz updated_at
    }
    folio_charges {
        uuid id PK
        uuid folio_id FK
        string category
        string description
        numeric amount
        uuid created_by FK
        timestamptz created_at
        timestamptz voided_at
        uuid voided_by FK
        string void_reason
    }
    staff_shifts {
        uuid id PK
        uuid user_id FK
        date shift_date
        timestamptz clock_in
        timestamptz clock_out
        string notes
    }
    audit_logs {
        uuid id PK
        uuid actor_id FK "nullable untuk request anonim/403"
        string actor_label "IP atau identifier jika actor_id null"
        string action
        string table_name
        uuid record_id
        int status_code
        jsonb old_data
        jsonb new_data
        timestamptz created_at
    }
```

> **Catatan Tipe Data:** Seluruh kolom `numeric` pada diagram Mermaid di atas merepresentasikan `NUMERIC(12,2)` di PostgreSQL. Pada `folio_charges`, `void_reason` wajib diisi saat void (`CHECK (voided_at IS NULL OR void_reason IS NOT NULL)`).

---

## 3. Aturan Integritas Data (PostgreSQL)
1. **Anti Double-Booking:**
   - Ekstensi `btree_gist` aktif.
   - Constraint: `EXCLUDE USING gist (room_id WITH =, tstzrange(check_in, check_out) WITH &&) WHERE (status IN ('confirmed', 'checked_in') AND deleted_at IS NULL)`.
2. **Validasi Rentang Waktu & Nominal:**
   - `reservations`: `CHECK (check_out > check_in)`
   - `staff_shifts`: `UNIQUE(user_id, shift_date)` dan `CHECK (clock_out > clock_in)`
   - `folios`: `CHECK (total = subtotal + service_charge_amount + pb1_amount)`
3. **Soft Delete & Audit:**
   - Tabel sensitif (`users`, `reservations`) menggunakan `deleted_at TIMESTAMPTZ`.
   - `audit_logs` mencatat perubahan data dan percobaan akses `401`/`403`, serta meredaksi PII (`guest_name`, `guest_phone`).
4. **Indexing:** Index pada seluruh Foreign Key dan kolom `reservations(check_in, check_out)`.
5. **Transisi Status Kamar:** Check-in mengubah `rooms.status` menjadi `occupied`; check-out mengubahnya menjadi `cleaning`.
