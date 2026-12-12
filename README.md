# GriyaOps

Sistem operasional hotel kecil (5 kamar) full-stack: **reservasi**, **folio tamu** (service charge 10% + PB1 10%), **RBAC 3 role**, **audit log**, **IoT room status via MQTT**, dan **UI Next.js**. Deployed secara deklaratif ke NixOS.

## Demo

### Video (~1 menit)

Walkthrough: login → kamar → reservasi → check-in → folio → POS → shift → laporan → user.

<video src="assets/demo.mp4" controls preload="metadata" style="max-width:100%;border-radius:8px;" width="640"></video>

### Screenshot

**Login** — sesi HTTP-only cookie + CSRF double-submit, tanpa JWT.

| Login | Kamar (IoT-ready) |
|---|---|
| <img src="assets/login.png" alt="Halaman login" width="480" /> | <img src="assets/rooms.png" alt="Halaman kamar dengan filter status" width="480" /> |

---

## Nilai Plus

| Aspek | Detail |
|---|---|
| **Data integrity di level DB** | Anti double-booking via `EXCLUDE USING gist (tstzrange &&)` — bukan hanya aplikasi. `NUMERIC(12,2)` + `CHECK` invariant folio total. `btree_gist` extension. |
| **RBAC enforced di backend** | 14 baris `Resource × Action × Role` via FastAPI dependencies. UI hanya mengikuti, bukan sumber keamanan. 104 tes pytest (allowed + denied). |
| **Audit trail + PII redaction** | `audit_logs` mencatat mutasi sensitif (CRUD users, reservations, folios, folio_charges, staff_shifts) dan 401/403, dengan `actor_label` untuk unauthenticated. `guest_name`/`guest_phone` di-redact. Note: `report.night_audit` (GET) log `actor_id=None` + `actor_label=IP` karena tidak set `request.state.user_id`. |
| **Void-not-delete** | `folio_charges` tidak pernah di-`DELETE`; hanya `voided_at` + `void_reason` (Manager/Admin). |
| **IoT via MQTT** | Room status update real-time: `occupied/vacant/cleaning_needed` → `occupied/available/cleaning`. Worker toleran broker mati. |
| **Deploy NixOS deklaratif** | Satu file `deploy/nixos.nix`: PostgreSQL, Mosquitto, nginx, 2 systemd service. Option `repoSrc` untuk path repo. `nixos-rebuild switch` = deploy. |
| **Frontend production** | Next.js App Router + TypeScript, loading/empty/error states semua halaman, Motion animations, responsive mobile. |
| **Domain hotel nyata** | Tax order service charge → PB1, `ROUND_HALF_UP`, status transition `pending→confirmed→checked_in→checked_out`, night audit report. |

---

## Tech Stack

```
Backend    FastAPI + Pydantic + psycopg (pool) + argon2-cffi + paho-mqtt
Database   PostgreSQL 16 (btree_gist, NUMERIC, TIMESTAMPTZ Asia/Jakarta)
Frontend   Next.js 16 + React 19 + TypeScript + Tailwind v4 + Motion
Deploy     NixOS (systemd, nginx, Mosquitto, PostgreSQL) / Docker Compose
Test       pytest (104 tes) · bun lint · bun build
```

> **Catatan NixOS:** Project ini dibangun dan diuji di NixOS 26.05. Konfigurasi
> systemd unit, PostgreSQL `initialScript`, dan Mosquitto listener berbeda dari
> Debian/Ubuntu (pakai `nixos-rebuild switch` bukan `systemctl enable`).
> `deploy/nixos.nix` deklaratif — di distro lain, sesuaikan unit file &
> konfigurasi service. API dan database sama di semua distro.

## Fitur & Halaman UI

| Halaman | Role minimal | Fungsi |
|---|---|---|
| `/login` | — | Auth sesi cookie + CSRF |
| `/rooms` | staff | List kamar, filter status, ubah status (available/cleaning), okupansi & tarif |
| `/reservations` | staff | Buat reservasi (pending), check-in, check-out, hapus pending |
| `/folios` | staff (lihat) / manager (settle) | Folio detail + tagihan, settle (service charge + PB1) |
| `/pos` | staff | Tambah tagihan F&B / laundry, void (manager+) |
| `/shifts` | staff | Clock-in/out, rekap shift (manager+) |
| `/reports` | manager | Rekap folio settled + pajak (subtotal, service charge, PB1, total) |
| `/users` | admin | Tambah user, soft-delete |

> Catatan: CRUD penuh (`POST /rooms`, `PATCH /rooms/{id}`, `PATCH /reservations/{id}`,
> `PATCH /users/{id}`, dsb.) tersedia di API — UI menampilkan subset yang paling
> sering dipakai. Lihat `http://127.0.0.1:8000/docs` untuk semua endpoint.

## Cara Mencoba

### Opsi A — NixOS (production-like)

```bash
# Di VM NixOS, import module ke /etc/nixos/configuration.nix:
#   imports = [ ... /path/to/griya-ops/deploy/nixos.nix ];
#   services.griya-ops = {
#     enable = true;
#     domain = "griya.local";
#     repoSrc = "/path/ke/repo/griya-ops";  # path lokal repo Anda
#     database = { ... };
#     sessionSecretFile = "...";
#   };
# Lihat deploy/README-NIXOS.md untuk detail penuh.
sudo nixos-rebuild switch
systemctl status griya-api griya-web
```

### Opsi B — Docker Compose (API + DB saja)

```bash
git clone <repo-url> griya-ops && cd griya-ops
docker compose up --build -d
curl -i http://127.0.0.1:8000/healthz
```

> Frontend tidak termasuk di compose; jalankan manual setelah `bun install`:
> `GRIYA_API_URL=http://127.0.0.1:8000 bun run build && next start`.

### Opsi C — Manual

```bash
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env              # default port 55432 (dev), ubah ke 5432 untuk prod
# muat db/schema.sql + db/seed.sql
.venv/bin/uvicorn app.main:app --port 8000

cd frontend
bun install
GRIYA_API_URL=http://127.0.0.1:8000 bun run build
node_modules/.bin/next start --port 3000
```

### Akun demo

| Role | Email | Password |
|---|---|---|
| `admin` | `admin@griyapersada.local` | `GriyaAdmin#2026` |
| `manager` | `manager@griyapersada.local` | `GriyaManager#2026` |
| `staff` | `staff@griyapersada.local` | `GriyaStaff#2026` |

Semua mutasi butuh header `X-CSRF-Token` (= cookie `griya_csrf`). API docs: `http://127.0.0.1:8000/docs`.

## Uji

```bash
cd backend && .venv/bin/pytest -q   # 104 tes
cd frontend && bun run lint && bun run build
```

## Struktur

```
backend/         FastAPI app, RBAC deps, MQTT worker, legacy/night_audit.py, tests/
frontend/        Next.js App Router, 8 halaman UI, loading/empty/error states
db/              schema.sql (7 tabel, EXCLUDE gist, CHECK invariant) + seed.sql
deploy/          nixos.nix, nginx.conf, griya-api.service, README.md, README-NIXOS.md
scripts/         iot_simulator.py
documentation/   idea, PRD, ERD, decisions, staff-guide, visual-identity, demo-accounts
assets/          demo.mp4, login.png, rooms.png
```
