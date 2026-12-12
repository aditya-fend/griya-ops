# Product Requirements Document (PRD) — GriyaOps

**Versi:** 1.0  
**Target:** Sistem Operasional Internal Griya Persada Hotel Bandungan  
**Fokus Utama:** RBAC (hak akses ketat) & Integritas Data (anti double-booking, transaksi atomik, audit trail)

---

## 1. Latar Belakang & Tujuan
Griya Persada Hotel membutuhkan sistem operasional internal yang menggantikan pencatatan manual/terpisah dengan satu platform yang aman, terstruktur, dan dapat diaudit. Proyek dibangun bertahap dengan memprioritaskan **integritas data** dan **penegakan RBAC di backend** sebelum ekspansi fitur.

### Tujuan Utama
1. Mencegah *double-booking* secara struktural di level database (`PostgreSQL btree_gist`).
2. Menegakkan hak akses berbasis peran (`staff`, `manager`, `admin`) di setiap endpoint API.
3. Mencatat seluruh perubahan data sensitif dan percobaan akses ditolak (`403`) ke `audit_logs` dengan redaksi PII.
4. Menyediakan alur operasional hotel nyata: Kamar, Reservasi, Folio (Service Charge + PB1 10%), POS ringan, Shift Staf, dan Night Audit.

---

## 2. Peran Pengguna (Roles)
- **Staff (Front Office / Housekeeping):** Mengelola operasional harian (lihat kamar, ubah status `available`/`cleaning`, buat & check-in/out reservasi, tambah tagihan POS, clock-in/out shift sendiri).
- **Manager:** Mengawasi operasional & keuangan (kelola kamar/tarif, ubah/batalkan reservasi, settle folio & void tagihan, laporan night audit, rekap shift seluruh staf, lihat `audit_logs`).
- **Admin:** Akses penuh sistem, termasuk manajemen user & konfigurasi.

---

## 3. Matriks Izin RBAC (`Resource × Aksi × Role`)
Ditegakkan di **backend dependency** (bukan hanya menyembunyikan tombol di UI):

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

## 4. Scope Bertahap & Definition of Done (DoD)

### Fase 1–2: MVP Wajib (Minggu 1–2)
- **Fitur:**
  - Auth (HTTP-only session cookie, hashing `argon2`/`bcrypt`) + penegakan RBAC.
  - Manajemen Kamar (`available | occupied | cleaning`) & Reservasi (`pending | confirmed | checked_in | checked_out | cancelled | no_show`).
  - Anti double-booking dengan `EXCLUDE USING gist` pada status `confirmed` dan `checked_in`.
  - `folios` & perhitungan dasar tagihan.
  - `audit_logs` (termasuk log `403` & redaksi PII).
  - Analisis modul legacy `backend/legacy/night_audit.py` + `documentation/docs/decisions.md`.
  - Setup `docker-compose.yml` + `seed.sql` ("Cara mencoba dalam 5 menit") + konfigurasi `deploy/` (`nginx` + `systemd`).
- **DoD:**
  - `docker compose up` berjalan langsung dengan akun demo per role.
  - 10 baris inti matriks RBAC (di luar `folio_charges` & `staff_shifts` Fase 3) teruji via `pytest` (role diizinkan & ditolak, ±30 assertion lulus).
  - Test bentrok tanggal ditolak oleh DB & API.
  - `CHANGELOG.md` & `documentation/docs/staff-guide-id.md` tersedia.

### Fase 3: Nilai Plus Domain Hotel (Minggu 3)
- **Fitur:** POS `folio_charges` (room, F&B, laundry), HR `staff_shifts`, laporan Night Audit (Service Charge + PB1 10%).
- **DoD:** Test perhitungan `folios`, `staff_shifts`, serta 4 baris RBAC `folio_charges` & `staff_shifts` lulus; UI laporan hanya dapat diakses `manager` & `admin`.

### Fase 4: Opsional Ringan IoT (Minggu 4)
- **Fitur:** `mqtt_worker.py` + `scripts/iot_simulator.py` untuk update status operasional kamar (`occupied | vacant | cleaning_needed`).
- **DoD:** Simulator mengirim payload MQTT dan status kamar di UI terupdate tanpa mengganggu alur reservasi.

---

## 5. Kebutuhan Non-Fungsional
- **Zona Waktu:** Seluruh timestamp menggunakan `TIMESTAMPTZ` dengan zona `Asia/Jakarta`.
- **Presisi Uang:** Seluruh nominal menggunakan `NUMERIC(12,2)` (IDR), dilarang menggunakan `float`.
- **Keamanan:** Secrets di `.env` (`.env.example` di repo), soft delete (`deleted_at`) pada tabel sensitif.
- **UX Frontend:** Next.js App Router + TypeScript dengan state loading, error, dan empty yang jelas.
