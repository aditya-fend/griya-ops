-- GriyaOps — PostgreSQL schema
-- Sumber: documentation/docs/architecture-erd.md, decisions.md (#1, #5–#10)
-- Konvensi: uang NUMERIC(12,2), waktu TIMESTAMPTZ (TimeZone=Asia/Jakarta di sesi).

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---------------------------------------------------------------------------
-- users
-- ---------------------------------------------------------------------------
CREATE TABLE users (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name          text NOT NULL CHECK (length(btrim(name)) > 0),
    email         text NOT NULL UNIQUE CHECK (email = lower(btrim(email))),
    password_hash text NOT NULL,
    role          text NOT NULL CHECK (role IN ('admin', 'manager', 'staff')),
    created_at    timestamptz NOT NULL DEFAULT now(),
    deleted_at    timestamptz
);

-- ---------------------------------------------------------------------------
-- rooms
-- ---------------------------------------------------------------------------
CREATE TABLE rooms (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    room_number    text NOT NULL UNIQUE CHECK (length(btrim(room_number)) > 0),
    type           text NOT NULL,
    rate_per_night numeric(12,2) NOT NULL CHECK (rate_per_night >= 0),
    status         text NOT NULL DEFAULT 'available'
                   CHECK (status IN ('available', 'occupied', 'cleaning')),
    iot_device_id  text UNIQUE
);

-- ---------------------------------------------------------------------------
-- reservations
-- ---------------------------------------------------------------------------
CREATE TABLE reservations (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    guest_name  text NOT NULL CHECK (length(btrim(guest_name)) > 0),
    guest_phone text NOT NULL CHECK (length(btrim(guest_phone)) > 0),
    room_id     uuid NOT NULL REFERENCES rooms (id),
    check_in    timestamptz NOT NULL,
    check_out   timestamptz NOT NULL,
    status      text NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'confirmed', 'checked_in',
                                  'checked_out', 'cancelled', 'no_show')),
    created_by  uuid NOT NULL REFERENCES users (id),
    deleted_at  timestamptz,
    CONSTRAINT reservations_check_out_after_check_in
        CHECK (check_out > check_in),
    -- Anti double-booking: hanya reservasi confirmed/checked_in yang mengunci.
    CONSTRAINT reservations_no_overlap
        EXCLUDE USING gist (
            room_id WITH =,
            tstzrange(check_in, check_out) WITH &&
        ) WHERE (status IN ('confirmed', 'checked_in') AND deleted_at IS NULL)
);

-- ---------------------------------------------------------------------------
-- folios
-- ---------------------------------------------------------------------------
CREATE TABLE folios (
    id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id        uuid NOT NULL UNIQUE REFERENCES reservations (id),
    subtotal              numeric(12,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    service_charge_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (service_charge_amount >= 0),
    pb1_amount            numeric(12,2) NOT NULL DEFAULT 0 CHECK (pb1_amount >= 0),
    total                 numeric(12,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
    status                text NOT NULL DEFAULT 'open'
                          CHECK (status IN ('open', 'settled')),
    updated_at            timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT folios_total_invariant
        CHECK (total = subtotal + service_charge_amount + pb1_amount)
);

-- ---------------------------------------------------------------------------
-- folio_charges (void, bukan DELETE — decisions.md #9)
-- ---------------------------------------------------------------------------
CREATE TABLE folio_charges (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    folio_id    uuid NOT NULL REFERENCES folios (id),
    category    text NOT NULL CHECK (category IN ('room', 'fnb', 'laundry')),
    description text NOT NULL CHECK (length(btrim(description)) > 0),
    amount      numeric(12,2) NOT NULL CHECK (amount > 0),
    created_by  uuid NOT NULL REFERENCES users (id),
    created_at  timestamptz NOT NULL DEFAULT now(),
    voided_at   timestamptz,
    voided_by   uuid REFERENCES users (id),
    void_reason text,
    CONSTRAINT folio_charges_void_requires_reason
        CHECK (voided_at IS NULL
               OR (void_reason IS NOT NULL AND length(btrim(void_reason)) > 0)),
    CONSTRAINT folio_charges_void_pair
        CHECK ((voided_at IS NULL) = (voided_by IS NULL))
);

-- ---------------------------------------------------------------------------
-- staff_shifts
-- ---------------------------------------------------------------------------
CREATE TABLE staff_shifts (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    uuid NOT NULL REFERENCES users (id),
    shift_date date NOT NULL,
    clock_in   timestamptz NOT NULL DEFAULT now(),
    clock_out  timestamptz,
    notes      text,
    CONSTRAINT staff_shifts_unique_per_day UNIQUE (user_id, shift_date),
    CONSTRAINT staff_shifts_clock_order
        CHECK (clock_out IS NULL OR clock_out > clock_in)
);

-- ---------------------------------------------------------------------------
-- audit_logs (actor_id nullable untuk request tanpa sesi — decisions.md #6)
-- ---------------------------------------------------------------------------
CREATE TABLE audit_logs (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id    uuid REFERENCES users (id),
    actor_label text,
    action      text NOT NULL,
    table_name  text NOT NULL,
    record_id   uuid,
    status_code integer CHECK (status_code IS NULL OR status_code BETWEEN 100 AND 599),
    old_data    jsonb,
    new_data    jsonb,
    created_at  timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Indexes: seluruh FK + kolom tanggal reservasi
-- ---------------------------------------------------------------------------
CREATE INDEX reservations_room_id_idx    ON reservations (room_id);
CREATE INDEX reservations_created_by_idx ON reservations (created_by);
CREATE INDEX reservations_check_in_idx   ON reservations (check_in);
CREATE INDEX reservations_check_out_idx  ON reservations (check_out);

CREATE INDEX folio_charges_folio_id_idx   ON folio_charges (folio_id);
CREATE INDEX folio_charges_created_by_idx ON folio_charges (created_by);
CREATE INDEX folio_charges_voided_by_idx  ON folio_charges (voided_by);

CREATE INDEX staff_shifts_user_id_idx ON staff_shifts (user_id);
CREATE INDEX audit_logs_actor_id_idx  ON audit_logs (actor_id);
