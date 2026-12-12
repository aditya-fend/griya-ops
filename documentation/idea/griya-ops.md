# Ide Project: GriyaOps — Sistem Operasional Hotel Bertahap (Fokus RBAC & Integritas Data)

## 1. Narasi & Tujuan Utama
Satu sistem operasional internal hotel yang dibangun bertahap, dengan **RBAC (hak akses) dan integritas data** sebagai fokus utama — bukan sekadar CRUD semua fitur sekaligus. Dirancang untuk menjawab kebutuhan nyata Griya Persada Hotel:
- **Wajib:** FastAPI (Python), Next.js + TypeScript, PostgreSQL (relasi ketat, transaksi atomik, anti double-booking), Git workflow (conventional commits, branch, PR description).
- **Bukti Non-Kode yang Sering Terlewat:**
  1. **Membaca & melanjutkan kode existing:** Menyertakan 1 modul legacy (`backend/legacy/night_audit.py`) yang ditulis eksplisit sebagai simulasi kode lama di `documentation/docs/decisions.md` + catatan analisis sebelum refactor, **atau** 1 PR nyata ke repo open-source kecil sebagai bukti riil.
  2. **Mau bertanya & berdiskusi:** `documentation/docs/decisions.md` (decision log: pertanyaan, asumsi, alternatif yang ditolak) & `documentation/docs/questions-to-hr.md`.
  3. **Komunikasi & Kemudahan Review:** `CHANGELOG.md`, panduan staf hotel berbahasa Indonesia dengan screenshot, serta **"Cara mencoba dalam 5 menit"** (`docker compose up` + `seed.sql` + akun demo per role + video walkthrough 2–3 menit *(opsional)*).
- **Nilai Plus (Bertahap, Tanpa Mengorbankan MVP):**
  - **Domain Hotel Nyata:** Reservasi/Folio, Room Charge, Service Charge + PB1 10%, Night Audit, No-Show, Shift Staf, POS ringan.
  - **Linux Deploy:** Unit `systemd` + `nginx` reverse proxy di `deploy/` (jujur: diuji di VM lokal, atau VPS jika tersedia — tanpa klaim domain live palsu).
  - **MQTT/IoT (Kecil, Bukan Narasi Utama):** `mqtt_worker.py` + `scripts/iot_simulator.py` untuk status kamar (`occupied | vacant | cleaning_needed`).

---

## 2. Arsitektur & Stack
- **Backend:** Python **FastAPI** + Pydantic + PostgreSQL (`psycopg` / SQLAlchemy) + `pytest` (test RBAC & anti double-booking) + `paho-mqtt` (opsional fase akhir).
- **Frontend:** **Next.js + TypeScript** (App Router, form + validasi, state loading/error/empty).
- **Database:** **PostgreSQL** (`TIMESTAMPTZ` zona `Asia/Jakarta`, `NUMERIC(12,2)` untuk seluruh nominal uang).
- **Keamanan:** Password hashing (`argon2`/`bcrypt`), HTTP-only session cookie (`SameSite=Lax` + CSRF token), secrets via `.env` (`.env.example` di repo), penegakan RBAC di setiap endpoint backend.

---

## 3. Desain Database (PostgreSQL — Ketat & Terrelasi)
Semua tabel sensitif memakai **soft delete (`deleted_at TIMESTAMPTZ`)** dan mencatat perubahan ke `audit_logs`.

1. `users` (`id`, `name`, `email UNIQUE`, `password_hash`, `role`: `'admin' | 'manager' | 'staff'`, `created_at`, `deleted_at`)
2. `rooms` (`id`, `room_number UNIQUE`, `type`, `rate_per_night NUMERIC(12,2)`, `status`: `'available' | 'occupied' | 'cleaning'` — *status operasional kamar, bukan derivasi jadwal reservasi*, `iot_device_id`)
3. `reservations` (`id`, `guest_name`, `guest_phone`, `room_id` FK, `check_in TIMESTAMPTZ`, `check_out TIMESTAMPTZ`, `status`: `'pending' | 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled' | 'no_show'`, `created_by` FK `users.id`, `deleted_at`, `CHECK (check_out > check_in)`)
4. `folios` (`id`, `reservation_id` FK UNIQUE, `subtotal NUMERIC(12,2)`, `service_charge_amount NUMERIC(12,2)`, `pb1_amount NUMERIC(12,2)`, `total NUMERIC(12,2)`, `status`: `'open' | 'settled'`, `updated_at`, `CHECK (total = subtotal + service_charge_amount + pb1_amount)`)
5. `folio_charges` (`id`, `folio_id` FK, `category`: `'room' | 'fnb' | 'laundry'`, `description`, `amount NUMERIC(12,2)`, `created_by` FK `users.id`, `created_at`, `voided_at TIMESTAMPTZ`, `voided_by` FK `users.id`, `void_reason TEXT`) — *hanya berisi item tagihan; perhitungan pajak/service dipisah ke `folios`; pembatalan lewat void (bukan `DELETE`), wajib `void_reason`*
6. `staff_shifts` (`id`, `user_id` FK, `shift_date DATE`, `clock_in TIMESTAMPTZ`, `clock_out TIMESTAMPTZ`, `notes`, `UNIQUE(user_id, shift_date)`, `CHECK (clock_out > clock_in)`)
7. `audit_logs` (`id`, `actor_id` FK `users.id` **nullable**, `actor_label TEXT` untuk IP/identifier saat `actor_id` null, `action`, `table_name`, `record_id`, `status_code`, `old_data JSONB`, `new_data JSONB`, `created_at TIMESTAMPTZ`) — *meredaksi PII (nama/telepon tamu) dan mencatat percobaan akses ditolak (`401`/`403`), termasuk request tanpa sesi valid*

**Anti Double-Booking & Performa:**
- PostgreSQL `btree_gist` exclusion constraint: `EXCLUDE USING gist (room_id WITH =, tstzrange(check_in, check_out) WITH &&) WHERE (status IN ('confirmed', 'checked_in') AND deleted_at IS NULL)`. Status `pending` sengaja di luar constraint ("pending bukan jaminan kamar") dan alasannya dicatat di `documentation/docs/decisions.md`.
- Index pada seluruh FK dan kolom tanggal reservasi (`check_in`, `check_out`).

---

## 4. Matriks Izin RBAC (`Resource × Aksi × Role`)
Ditegakkan di **backend dependency** (bukan hanya menyembunyikan tombol di frontend):

| Resource | Aksi | Staff | Manager | Admin |
|---|---|---|---|---|
| `rooms` | Lihat daftar & status | ✅ | ✅ | ✅ |
| `rooms` | Ubah status operasional (`available`/`cleaning`) | ✅ | ✅ | ✅ |
| `rooms` | Ubah tarif / tambah kamar | ❌ | ✅ | ✅ |
| `reservations` | Lihat & buat reservasi baru | ✅ | ✅ | ✅ |
| `reservations` | Check-in / check-out | ✅ | ✅ | ✅ |
| `reservations` | Ubah / batalkan / soft-delete | ❌ | ✅ | ✅ |
| `folios` | Settle / tutup folio | ❌ | ✅ | ✅ |
| `folio_charges` | Tambah tagihan POS tamu | ✅ | ✅ | ✅ |
| `folio_charges` | Void tagihan + alasan | ❌ | ✅ | ✅ |
| `reports` | Night audit & laporan pendapatan | ❌ | ✅ | ✅ |
| `staff_shifts` | Clock-in / out shift sendiri | ✅ | ✅ | ✅ |
| `staff_shifts` | Lihat rekap shift seluruh staf | ❌ | ✅ | ✅ |
| `audit_logs` | Lihat jejak perubahan data | ❌ | ✅ | ✅ |
| `users` | Kelola akun & role | ❌ | ❌ | ✅ |

---

## 5. Struktur Repo
```text
griya-ops/
├── frontend/             # Next.js + TypeScript (App Router)
├── backend/              # FastAPI app, RBAC dependencies, schemas, DB, legacy/, tests/
├── db/                   # schema.sql, seed.sql (migrasi)
├── scripts/              # iot_simulator.py (fase opsional)
├── deploy/               # nginx.conf, systemd units (teruji di VM lokal)
├── documentation/
│   ├── idea/griya-ops.md
│   ├── docs/
│   │   ├── prd.md
│   │   ├── architecture-erd.md
│   │   ├── decisions.md
│   │   ├── questions-to-hr.md
│   │   ├── demo-accounts.md
│   │   ├── staff-guide-id.md
│   │   └── visual-identity.md
│   └── system-reminder/job-analysis.md
├── CHANGELOG.md
└── README.md
```

> Catatan: seluruh fase 1–4 sudah diimplementasi. `frontend/` berisi 8 halaman
> produksi, `backend/` mencakup RBAC + MQTT worker, `scripts/iot_simulator.py`
> tersedia, dan `deploy/nixos.nix` untuk deployment deklaratif NixOS.

---

## 6. Scope Bertahap, Estimasi & Definition of Done (DoD)
- **Fase 1–2 — MVP Wajib Sempurna (Minggu 1–2):**
  - *Isi:* DB schema ketat + `seed.sql`, Auth + RBAC matrix, Kamar + Reservasi + `folios`, anti double-booking (`EXCLUDE USING gist`), `audit_logs` (termasuk log 403 & redaksi PII), `backend/legacy/night_audit.py` + catatan, `documentation/docs/decisions.md`, `deploy/` (`systemd` + `nginx` di VM lokal), `docker-compose.yml` + bagian **"Cara mencoba dalam 5 menit"** + video walkthrough 2–3 menit *(opsional)*.
  - *DoD:* `docker compose up` langsung jalan dengan akun demo per role; 10 baris inti matriks RBAC (di luar `folio_charges` & `staff_shifts` Fase 3) diuji untuk role yang diizinkan dan ditolak (±30 assertion `pytest` lulus); test bentrok tanggal (double-booking) ditolak DB & API; `CHANGELOG.md` & panduan staf terisi.
- **Fase 3 — Opsional Nilai Plus Domain (Minggu 3, jika Fase 1–2 lulus DoD):**
  - *Isi:* POS `folio_charges` (F&B/laundry), HR `staff_shifts`, laporan night audit (service charge + PB1 10%).
  - *DoD:* Test perhitungan `folios` + `staff_shifts` + 4 baris RBAC `folio_charges` & `staff_shifts` lulus; UI laporan hanya bisa diakses `manager`/`admin`.
- **Fase 4 — Opsional Ringan IoT (Minggu 4, jika masih ada waktu):**
  - *Isi:* `mqtt_worker.py` + `scripts/iot_simulator.py` untuk update status operasional kamar.
  - *DoD:* Simulator mengirim payload MQTT dan status kamar di UI terupdate tanpa mengganggu alur reservasi.
