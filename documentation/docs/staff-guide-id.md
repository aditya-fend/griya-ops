# Panduan Staf Operasional — GriyaOps

Panduan singkat penggunaan harian sistem **GriyaOps** untuk staf Front Office, Housekeeping, dan Manager di **Griya Persada Hotel Bandungan**.

---

## 1. Masuk ke Sistem (Login)
1. Buka aplikasi GriyaOps di browser.
2. Masukkan **Email** dan **Password** sesuai peran Anda (lihat `demo-accounts.md` untuk uji coba).
3. Setelah masuk, periksa **Role Badge** di pojok kanan atas untuk memastikan hak akses sesuai tugas Anda.

---

## 2. Alur Kerja Harian (Staff)

### A. Mengecek, Membuat, & Check-in/Check-out Reservasi
1. Buka menu **Reservasi**.
2. Untuk membuat reservasi baru, klik **+ Reservasi Baru**, isi nama tamu, nomor telepon, pilih kamar, serta tanggal **Check-in** dan **Check-out**.
3. Jika kamar sudah terisi/dikonfirmasi pada tanggal tersebut, sistem akan menolak otomatis (*Anti Double-Booking*).
4. Status `pending` belum mengunci kamar; ubah ke `confirmed` setelah tamu melakukan konfirmasi/DP.
5. Saat tamu tiba, klik **Check-in** (status kamar otomatis menjadi `occupied` dan sistem membuka **Folio** kosong untuk tamu tersebut). Saat tamu pulang, klik **Check-out** (status kamar otomatis menjadi `cleaning`).

### B. Ubah Status Operasional Kamar (Housekeeping / Front Office)
1. Buka menu **Kamar**.
2. Ubah status kamar antara `available` dan `cleaning` setelah kamar selesai dibersihkan.

### C. Menambah Tagihan Tamu (POS / Folio)
1. Buka menu **POS**.
2. Pilih folio tamu yang sedang `checked_in`.
3. Klik **+ Tambah Tagihan**, pilih kategori (`fnb` atau `laundry`), isi deskripsi dan nominal, lalu simpan.
4. Service Charge dan PB1 (10%) dihitung otomatis oleh sistem pada ringkasan Folio.

### D. Clock-in / Clock-out Shift
1. Buka menu **Shift**.
2. Klik **Clock-in** saat mulai bertugas.
3. Klik **Clock-out** saat shift berakhir.
4. Lihat rekap shift hari ini di panel bawah.

---

## 3. Tugas Khusus Manager & Admin
- **Kelola Tarif & Tambah Kamar:** Menu **Kamar** → ubah status operasional (`available`/`cleaning`). Tambah/ubah kamar via API `POST /rooms` atau `PATCH /rooms/{id}`.
- **Ubah / Batalkan Reservasi:** Hanya Manager/Admin yang dapat mengubah detail, membatalkan, atau menghapus (soft-delete) reservasi via API `PATCH /reservations/{id}` / `DELETE /reservations/{id}`.
- **Tutup Folio (`Settle`) & Void Tagihan:** Menu **Folio** → klik **Settle Folio** saat pembayaran lunas, atau klik **Void** pada item tagihan di menu **POS** dengan mengisi `void_reason` (tagihan tidak pernah dihapus permanen).
- **Laporan Night Audit:** Menu **Laporan** → pilih tanggal, lihat rekap folio settled: subtotal, service charge, PB1 10%, dan total per hari.
- **Kelola Pengguna:** Menu **Pengguna** (admin only) → tambah user baru atau nonaktifkan (soft-delete). Ubah role/password via API `PATCH /users/{id}`.
- **Audit Log:** Endpoint `GET /audit-logs` (API) → pantau riwayat perubahan data dan percobaan akses ditolak (`403`).

---

## 4. Status Implementasi

Semua fitur sudah tersedia di UI dan API:

| Bagian panduan | Status |
|---|---|
| Login, Reservasi (buat/check-in/check-out/hapus pending), status kamar | ✅ UI + API |
| Tutup folio (**Settle**), void tagihan POS | ✅ UI + API |
| Tambah tagihan POS (bagian C) | ✅ UI + API |
| Clock-in/Clock-out shift (bagian D) | ✅ UI + API |
| Laporan Night Audit | ✅ UI + API |
| Kelola pengguna (tambah, nonaktifkan) | ✅ UI + API |
| Audit log | ✅ API (`GET /audit-logs`, manager/admin) |

Tombol yang tidak ada di UI (edit/patch reservasi, tambah/ubah kamar, ubah role user, audit log UI) tetap tersedia via API — lihat `http://127.0.0.1:8000/docs`.
