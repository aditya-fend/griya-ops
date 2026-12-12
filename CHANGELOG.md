# Changelog

Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/) dan
[Semantic Versioning](https://semver.org/lang/id/).

## [Unreleased]

### Added
- **Database (Fase 1):** `db/schema.sql` dengan 7 tabel, `btree_gist`, exclusion
  constraint anti double-booking, CHECK invarian folio, soft delete, dan indeks
  FK/tanggal; `db/seed.sql` berisi akun demo (argon2id), 5 kamar, reservasi
  `checked_in` kamar 102 beserta folio terbuka.
- **Backend auth (Fase 1):** `POST /auth/login`, `POST /auth/logout` (wajib CSRF),
  `GET /auth/me`; cookie sesi `HttpOnly` + `SameSite=Lax` bertanda tangan HMAC,
  hash password argon2id, muat ulang user dari DB setiap request.
- **RBAC & audit (Fase 1–2):** dependency `require_roles` dan `require_csrf`;
  penolakan `401`/`403` dicatat ke `audit_logs` (dengan `actor_label`), redaksi
  PII untuk `guest_name`, `guest_phone`, `email`, `name`, `password_hash`.
- **Rooms (Fase 2):** `GET /rooms`, `POST /rooms`, `PATCH /rooms/{id}`,
  `PATCH /rooms/{id}/status` (hanya `available`/`cleaning`).
- **Reservations (Fase 2):** lihat/buat, ubah/batalkan/soft-delete,
  `check-in`/`check-out`; bentrok `confirmed`/`checked_in` ditolak DB dan
  dipetakan ke `409`; check-in otomatis membuka folio.
- **Folios (Fase 2):** `GET /folios`, `GET /folios/{id}`, `POST /folios/{id}/settle`;
  service charge 10% atas subtotal, PB1 10% atas subtotal + service charge,
  `Decimal` + `ROUND_HALF_UP`, invarian `total` dijaga DB.
- **Users & audit logs (Fase 2):** `GET/POST/PATCH/DELETE /users` (admin) dan
  `GET /audit-logs` (manager/admin).
- **Uji:** `pytest` di `backend/tests/` mencakup matriks RBAC 10 baris inti
  (27 kasus role × baris + baris `reports`), anti double-booking (DB & API),
  matematika folio, sesi/CSRF, dan constraint seed.
- **Dokumentasi:** `documentation/docs/decisions.md` #11 (mekanisme sesi) dan
  simulasi modul legacy `backend/legacy/night_audit.py` beserta analisisnya.
- **Infra:** `docker-compose.yml` (PostgreSQL 16 + API, schema/seed dimuat otomatis),
  `backend/Dockerfile`, `deploy/nginx.conf`, `deploy/griya-api.service`,
  `deploy/README.md`, dan `README.md` dengan panduan "Cara mencoba dalam 5 menit".
- **Fase 3 — POS, Shift, Laporan:** `folio_charges` (F&B/laundry, void-not-delete),
  `staff_shifts` (clock-in/out, rekap), `GET /reports/night-audit` (rekap folio
  settled + pajak). UI halaman `/pos`, `/shifts`, `/reports`.
- **Fase 4 — IoT:** `backend/app/mqtt_worker.py` (FastAPI lifespan, toleran broker
  mati), `scripts/iot_simulator.py` (publish random room status via MQTT).
- **Frontend produksi:** 8 halaman Next.js App Router (`/rooms`, `/reservations`,
  `/folios`, `/pos`, `/shifts`, `/reports`, `/users`, `/login`), loading/empty/error
  states, Motion animations, Gunungan 3D header, responsive mobile.
- **Deploy NixOS:** `deploy/nixos.nix` (PostgreSQL, Mosquitto, nginx, 2 systemd
  service) + `deploy/README-NIXOS.md`. Option `repoSrc` untuk path lokal repo.
  `nixos-rebuild switch` = deploy.
- **Asset demo:** `assets/demo.mp4` (video walkthrough), `assets/login.png`,
  `assets/rooms.png` (screenshot).

### Belum tersedia
- Backup otomatis (pg_dump cron/timer).
- Monitoring (Prometheus/Grafana).
- Secrets management (sops/agenix) — saat ini plain file di `/run/secrets/`.
