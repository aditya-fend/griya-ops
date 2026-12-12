# Spesifikasi Akun Demo & Seed Data — GriyaOps

Dokumen ini menjadi sumber kebenaran untuk `db/seed.sql` dan panduan **"Cara mencoba dalam 5 menit"**.

---

## 1. Akun Demo per Role

| Role | Nama | Email | Password (Demo) | Tujuan Uji |
|---|---|---|---|---|
| `admin` | Budi Santoso | `admin@griyapersada.local` | `GriyaAdmin#2026` | Akses penuh + kelola `users` |
| `manager` | Siti Rahayu | `manager@griyapersada.local` | `GriyaManager#2026` | Kelola kamar, batal reservasi, laporan, `audit_logs` |
| `staff` | Andi Pratama | `staff@griyapersada.local` | `GriyaStaff#2026` | Buat reservasi, tambah `folio_charges`, shift sendiri |

> **Catatan:** Password di atas hanya untuk environment demo/lokal (`seed.sql`) dan wajib di-hash dengan `argon2`/`bcrypt` saat seeding.

---

## 2. Data Kamar Awal (Seed `rooms`)

| Nomor | Tipe | Tarif / Malam (IDR) | Status Awal |
|---|---|---|---|
| `101` | Standard | `450000.00` | `available` |
| `102` | Standard | `450000.00` | `occupied` |
| `201` | Deluxe | `750000.00` | `available` |
| `202` | Deluxe | `750000.00` | `cleaning` |
| `301` | Suite | `1250000.00` | `available` |

---

## 2B. Reservasi & Folio Awal (Untuk Kamar `102`)
- **Reservasi:** Tamu `Rina Wijaya` (`081234567890`), kamar `102`, status `checked_in`, check-in hari ini, check-out +2 malam.
- **Folio Charges (Seed `folio_charges`):** 2 baris kategori `room` (`Kamar 102 - Malam 1` `450000.00` dan `Kamar 102 - Malam 2` `450000.00`) yang menyusun `subtotal = 900000.00`.
- **Folio:** `status = 'open'`, `subtotal = 900000.00` (2 malam `room`), `service_charge_amount = 90000.00` (10%), `pb1_amount = 99000.00` (10% dari `990000.00`), `total = 1089000.00` — memenuhi `CHECK (total = subtotal + service_charge_amount + pb1_amount)` sehingga skenario tambah tagihan POS di `staff-guide-id.md` (Fase 3) langsung bisa diuji.

---

## 3. Skenario Uji Cepat (5 Menit)
1. **Uji RBAC (`staff`):** Login sebagai `staff@griyapersada.local` → coba akses endpoint/halaman laporan atau ubah tarif kamar → harus ditolak (`403`) dan tercatat di `audit_logs`.
2. **Uji Anti Double-Booking:** Buat reservasi `confirmed` untuk kamar `101` pada tanggal yang sama dua kali → percobaan kedua harus ditolak (`409 Conflict`).
3. **Uji Manager:** Login sebagai `manager@griyapersada.local` → lihat `audit_logs` untuk memastikan percobaan `403` sebelumnya tercatat.
