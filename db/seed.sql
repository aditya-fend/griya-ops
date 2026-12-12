-- GriyaOps — seed data demo
-- Sumber: documentation/docs/demo-accounts.md
-- Password demo di-hash argon2id (bukan plaintext); hanya untuk environment lokal/demo.

BEGIN;

-- ---------------------------------------------------------------------------
-- Akun demo per role (password: lihat demo-accounts.md)
-- ---------------------------------------------------------------------------
INSERT INTO users (id, name, email, password_hash, role) VALUES
    ('11111111-1111-4111-8111-111111111111', 'Budi Santoso', 'admin@griyapersada.local',
     '$argon2id$v=19$m=65536,t=3,p=4$/Bu7Bwo3bn4OCqk0ZCN3Sg$YmPnjFyiw/2ZiJtyk0dFLM2AWFaqg/iwgsAAgvBqX/Q', 'admin'),
    ('22222222-2222-4222-8222-222222222222', 'Siti Rahayu', 'manager@griyapersada.local',
     '$argon2id$v=19$m=65536,t=3,p=4$zQioAGNhtm/ZbSnJiiJb5A$h1E/HRPbfL9AYe388jghOm7rUMXfRBxAA4i1DNFv9go', 'manager'),
    ('33333333-3333-4333-8333-333333333333', 'Andi Pratama', 'staff@griyapersada.local',
     '$argon2id$v=19$m=65536,t=3,p=4$hesRK+na9opMP+I41kzCNA$mH//7S6HTNdO5tv2+56ccaa0zQ7zP8K+2AwHasQuo8U', 'staff')
ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Kamar (5 unit, sesuai demo-accounts.md)
-- ---------------------------------------------------------------------------
INSERT INTO rooms (id, room_number, type, rate_per_night, status) VALUES
    ('00000000-0000-4000-8000-000000000101', '101', 'Standard', 450000.00, 'available'),
    ('00000000-0000-4000-8000-000000000102', '102', 'Standard', 450000.00, 'occupied'),
    ('00000000-0000-4000-8000-000000000201', '201', 'Deluxe',   750000.00, 'available'),
    ('00000000-0000-4000-8000-000000000202', '202', 'Deluxe',   750000.00, 'cleaning'),
    ('00000000-0000-4000-8000-000000000301', '301', 'Suite',   1250000.00, 'available')
ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Reservasi checked_in kamar 102 (tamu Rina Wijaya) + folio open
-- ---------------------------------------------------------------------------
INSERT INTO reservations
    (id, guest_name, guest_phone, room_id, check_in, check_out, status, created_by)
VALUES
    ('00000000-0000-4000-8000-000000000201', 'Rina Wijaya', '081234567890',
     '00000000-0000-4000-8000-000000000102',
     date_trunc('day', now()) + interval '14 hours',
     date_trunc('day', now()) + interval '2 days 12 hours',
     'checked_in', '33333333-3333-4333-8333-333333333333')
ON CONFLICT (id) DO NOTHING;

INSERT INTO folios
    (id, reservation_id, subtotal, service_charge_amount, pb1_amount, total, status)
VALUES
    ('00000000-0000-4000-8000-000000000301',
     '00000000-0000-4000-8000-000000000201',
     900000.00, 90000.00, 99000.00, 1089000.00, 'open')
ON CONFLICT (id) DO NOTHING;

-- 2 malam room charge yang menyusun subtotal 900000.00
INSERT INTO folio_charges
    (id, folio_id, category, description, amount, created_by)
VALUES
    ('00000000-0000-4000-8000-000000000302',
     '00000000-0000-4000-8000-000000000301', 'room', 'Kamar 102 - Malam 1',
     450000.00, '33333333-3333-4333-8333-333333333333'),
    ('00000000-0000-4000-8000-000000000303',
     '00000000-0000-4000-8000-000000000301', 'room', 'Kamar 102 - Malam 2',
     450000.00, '33333333-3333-4333-8333-333333333333')
ON CONFLICT (id) DO NOTHING;

COMMIT;
