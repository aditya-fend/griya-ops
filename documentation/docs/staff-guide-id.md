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

### C. Menambah Tagihan Tamu (POS / Folio) *(Fase 3)*
1. Buka detail reservasi tamu yang sedang `checked_in`.
2. Klik **+ Tambah Tagihan** pada tab **Folio**.
3. Pilih kategori (`room`, `fnb`, atau `laundry`), isi deskripsi dan nominal, lalu simpan.
4. Service Charge dan PB1 (10%) dihitung otomatis oleh sistem pada ringkasan Folio.

### D. Clock-in / Clock-out Shift *(Fase 3)*
1. Klik tombol **Clock-in** di bar atas saat mulai bertugas.
2. Klik **Clock-out** saat shift berakhir.

---

## 3. Tugas Khusus Manager & Admin
- **Kelola Tarif & Tambah Kamar:** Menu **Kamar** → tambah kamar baru atau ubah tarif per malam.
- **Ubah / Batalkan Reservasi:** Hanya Manager/Admin yang dapat mengubah detail, membatalkan, atau menghapus (soft-delete) reservasi.
- **Tutup Folio (`Settle`) & Void Tagihan:** Menu **Reservasi → Tab Folio** → klik **Settle Folio** saat pembayaran lunas, atau klik **Void** pada item tagihan dengan mengisi `void_reason` (tagihan tidak pernah dihapus permanen).
- **Laporan Night Audit:** Menu **Laporan** → lihat ringkasan pendapatan, Service Charge, PB1 10%, dan rekap shift staf.
- **Audit Log:** Menu **Audit Logs** → pantau riwayat perubahan data dan percobaan akses ditolak (`403`).

---

## 4. Status Implementasi

Panduan ini menjelaskan alur kerja aplikasi lengkap. Status kode saat ini:

| Bagian panduan | Status |
|---|---|
| Login, Reservasi (buat/ubah/check-in/check-out), status kamar, tarif kamar | ✅ tersedia (API Fase 1–2) |
| Tutup folio (**Settle**) | ✅ tersedia (API Fase 1–2) |
| Tambah/Void tagihan POS (bagian C) | ⏳ Fase 3 |
| Clock-in/Clock-out shift (bagian D) | ⏳ Fase 3 |
| Laporan Night Audit | ⏳ Fase 3 |
| UI web (`frontend/`) | ⏳ menyusul; sementara gunakan dokumentasi API di `/docs` |

Selama UI belum ada, langkah menu di atas dijalankan lewat endpoint API
(`/docs` menyediakan daftar interaktif). Jangan menganggap tombol/menu sudah ada
di layar sebelum UI dirilis.
