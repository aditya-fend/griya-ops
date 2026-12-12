# GriyaOps

Sistem operasional internal **Griya Persada Hotel Bandungan**: reservasi kamar,
folio tamu (service charge + PB1 10%), RBAC `staff`/`manager`/`admin`, dan jejak
audit. Dokumentasi sumber kebenaran ada di `documentation/` — mulai dari
`documentation/idea/griya-ops.md` dan `documentation/docs/prd.md`.

## Status Fase

| Fase | Isi | Status |
|---|---|---|
| 1–2 | DB schema + seed, auth sesi + RBAC + audit, rooms, reservations, folios, users, audit logs | ✅ API selesai & teruji |
| 3 | POS `folio_charges`, `staff_shifts`, laporan night audit, UI laporan | ⏳ belum |
| 4 | MQTT worker + simulator IoT | ⏳ belum |

## Cara Mencoba dalam 5 Menit

### Opsi A — Docker Compose (paling singkat)

```bash
git clone <repo-url> griya-ops && cd griya-ops
docker compose up --build -d
docker compose ps                 # db healthy, api running
curl -i http://127.0.0.1:8000/healthz
```

Skema dan seed dimuat otomatis saat volume DB pertama kali dibuat.

### Opsi B — Tanpa Docker (PostgreSQL lokal)

```bash
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env              # sesuaikan GRIYA_DATABASE_URL
# muat db/schema.sql lalu db/seed.sql ke database griyaops
.venv/bin/uvicorn app.main:app --port 8000
```

### Masuk dengan akun demo

| Role | Email | Password |
|---|---|---|
| `admin` | `admin@griyapersada.local` | `GriyaAdmin#2026` |
| `manager` | `manager@griyapersada.local` | `GriyaManager#2026` |
| `staff` | `staff@griyapersada.local` | `GriyaStaff#2026` |

```bash
J=/tmp/griya-cookies.txt; rm -f $J
curl -s -c $J -H 'Content-Type: application/json' \
  -d '{"email":"staff@griyapersada.local","password":"GriyaStaff#2026"}' \
  http://127.0.0.1:8000/auth/login
CSRF=$(awk '$6=="griya_csrf"{print $7}' $J)
curl -s -b $J http://127.0.0.1:8000/rooms
```

Semua mutasi butuh header `X-CSRF-Token` yang nilainya sama dengan cookie
`griya_csrf`. Daftar endpoint interaktif: `http://127.0.0.1:8000/docs`.

## Endpoint Utama (Fase 1–2)

- `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
- `GET /rooms`, `POST /rooms`, `PATCH /rooms/{id}`, `PATCH /rooms/{id}/status`
- `GET|POST /reservations`, `PATCH|DELETE /reservations/{id}`,
  `POST /reservations/{id}/check-in`, `POST /reservations/{id}/check-out`
- `GET /folios`, `GET /folios/{id}`, `POST /folios/{id}/settle`
- `GET|POST /users`, `PATCH|DELETE /users/{id}` (admin)
- `GET /audit-logs` (manager/admin), `GET /healthz`

## Uji

```bash
cd backend
.venv/bin/pytest -q      # 87 tes: RBAC 10 baris, double-booking, matematika folio, sesi/CSRF
```

## Struktur

```text
backend/   FastAPI app, RBAC dependencies, legacy/night_audit.py, tests/
db/        schema.sql + seed.sql
deploy/    nginx.conf, griya-api.service, panduan deploy
documentation/  idea + PRD + ERD + decisions + panduan staf + visual identity
frontend/  scaffold Next.js (UI menyusul)
```

Catatan: `docker-compose.yml` dan `deploy/` belum diverifikasi di mesin pengembangan
(Docker daemon tidak aktif, nginx tidak terpasang) — lihat bagian verifikasi di
`deploy/README.md`.
