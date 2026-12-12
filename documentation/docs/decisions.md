# Decision Log — GriyaOps

Dokumen ini mencatat keputusan arsitektur, asumsi, dan trade-off yang diambil selama perancangan GriyaOps.

---

## 1. Status `pending` di Luar Constraint Anti Double-Booking
- **Keputusan:** Constraint `EXCLUDE USING gist` hanya berlaku untuk `status IN ('confirmed', 'checked_in') AND deleted_at IS NULL`.
- **Alasan:** Status `pending` berarti tamu baru menanyakan ketersediaan atau belum membayar DP ("pending bukan jaminan kamar"). Jika `pending` ikut mengunci kamar, staf lain tidak bisa mengonfirmasi tamu yang siap membayar.
- **Trade-off:** Saat mengubah status dari `pending` ke `confirmed`, aplikasi harus siap menangani error constraint DB (`409 Conflict`) jika kamar sudah lebih dulu dikonfirmasi oleh reservasi lain.

## 2. Pemisahan `folio_charges` dan Perhitungan Pajak di `folios`
- **Keputusan:** `folio_charges` hanya menyimpan item tagihan mentah (`room`, `fnb`, `laundry`). Perhitungan `service_charge_amount`, `pb1_amount` (10%), dan `total` disimpan di `folios`.
- **Alasan:** Menghindari duplikasi logika pajak per item dan memudahkan audit rekonsiliasi angka (`CHECK (total = subtotal + service_charge_amount + pb1_amount)`).

## 3. Penegakan RBAC di Backend Dependency
- **Keputusan:** Seluruh aturan `Resource × Aksi × Role` ditegakkan di FastAPI dependency, bukan hanya menyembunyikan tombol di Next.js.
- **Alasan:** Mencegah bypass via API langsung dan memungkinkan pencatatan percobaan akses ilegal (`403`) ke `audit_logs`.

## 4. Simulasi Modul Legacy (`backend/legacy/night_audit.py`)
- **Keputusan:** Menyertakan 1 modul legacy yang ditulis eksplisit sebagai simulasi kode lama beserta catatan analisis sebelum refactor.
- **Alasan:** Membuktikan kemampuan membaca, menganalisis risiko (misalnya penggunaan `float` untuk uang atau query tanpa transaksi atomik), dan merefactor kode existing secara aman.
- **Risiko yang ditemukan di modul legacy:**
  1. **Uang memakai `float`** (`service_charge`, `pb1`, akumulasi `revenue`) → galat pembulatan dan potensi selisih dengan `NUMERIC(12,2)` di DB.
  2. **Urutan pajak salah:** PB1 dihitung dari `subtotal` saja, bukan dari `subtotal + service_charge_amount` (bertentangan dengan #7).
  3. **Total dihitung ulang sendiri** alih-alih membaca `folios.total`, lalu dicetak sebagai pembanding tanpa penjelasan selisih.
  4. **SQL dirangkai dengan string interpolation** (filter tanggal dan `folio_id`), sehingga rentan injeksi dan gagal bila nilai berasal dari input.
  5. **Tanpa transaksi/snapshot:** `autocommit=True` dan query per folio (N+1), sehingga laporan bisa membaca data setengah jadi saat ada POS menulis bersamaan.
  6. **Zona waktu implisit:** `datetime.date.today()` mengikuti zona waktu server, bukan `Asia/Jakarta`, sehingga batas hari laporan bisa meleset.
  7. **Tanpa RBAC/audit:** siapa pun yang dapat menjalankan modul melihat pendapatan; tidak ada jejak akses.
- **Arah refactor:** pindahkan perhitungan ke `app/services/folios.py` (`Decimal` + `ROUND_HALF_UP` + urutan service lalu PB1), baca angka final dari `folios`, satu query agregat `SUM(amount) WHERE voided_at IS NULL` per rentang tanggal dengan parameter terikat, jalankan dalam satu transaksi, pakai rentang `timestamptz` `Asia/Jakarta` (`[awal_hari, awal_hari_berikut)`), dan lindungi endpoint laporan dengan `require_roles("manager", "admin")`.

## 5. Pemetaan Status IoT ke `rooms.status`
- **Keputusan:** Payload MQTT IoT (`occupied | vacant | cleaning_needed`) dipetakan di worker menjadi `rooms.status` (`occupied | available | cleaning`): `vacant → available`, `cleaning_needed → cleaning`, `occupied → occupied`.
- **Alasan:** Menjaga satu sumber kosakata di database tanpa memaksa sensor IoT mengikuti skema internal.

## 6. `audit_logs.actor_id` Nullable
- **Keputusan:** `actor_id` dibuat nullable dengan kolom pendamping `actor_label` (mis. IP/email percobaan).
- **Alasan:** Percobaan akses `401`/`403` dari request tanpa sesi valid tetap harus tercatat di `audit_logs`.

## 7. Urutan & Pembulatan Pajak (`folios`)
- **Keputusan:** Service charge dihitung atas `subtotal`, PB1 (10%) dihitung atas `subtotal + service_charge_amount`, menggunakan pembulatan `ROUND_HALF_UP` ke 2 desimal sebelum disimpan agar `CHECK (total = subtotal + service_charge_amount + pb1_amount)` selalu terpenuhi.

## 8. Alternatif yang Ditolak
- **UUID vs `bigint`:** Memilih UUID untuk primary key agar aman dari enumerasi ID di URL/API.
- **JWT stateless vs Session Cookie:** Memilih **HTTP-only session cookie** (dengan `SameSite=Lax` + CSRF token) agar sesi dapat langsung dicabut saat role/user dinonaktifkan.

## 9. Void Tagihan (`folio_charges`) Tanpa Hapus
- **Keputusan:** Item di `folio_charges` tidak pernah dihapus (`DELETE`). Pembatalan hanya melalui `voided_at`, `voided_by`, dan `void_reason` (wajib diisi) oleh Manager/Admin, serta tercatat di `audit_logs`.
- **Alasan:** Menjaga jejak audit finansial dan mencegah manipulasi tagihan tanpa alasan.

## 10. Konsistensi `folios.subtotal` dari `folio_charges`
- **Keputusan:** `folios.subtotal` dihitung ulang di **service layer** (dalam satu transaksi DB atomik dengan `SELECT ... FOR UPDATE` pada baris `folios`) setiap kali ada penambahan atau void pada `folio_charges` (`SUM(amount) WHERE voided_at IS NULL`), bukan melalui DB trigger. Dalam transaksi yang sama, `service_charge_amount`, `pb1_amount`, dan `total` wajib dihitung ulang sesuai urutan pembulatan pada Keputusan #7 agar `CHECK (total = subtotal + service_charge_amount + pb1_amount)` selalu terpenuhi.
- **Alasan:** Menjaga logika perhitungan pajak & subtotal tetap eksplisit, mudah diuji di `pytest`, dan bebas dari side-effect tersembunyi di trigger.

## 11. Mekanisme Sesi: Cookie Tertandatangani + Reload User per Request
- **Keputusan:** Session cookie (`HttpOnly`, `SameSite=Lax`) berisi `uid`, `iat`, `exp` yang ditandatangani HMAC-SHA256 dengan `session_secret`. Tidak ada tabel `sessions`; setiap request memuat ulang user dari DB (`role`, `deleted_at`) sebelum otorisasi. CSRF memakai pola double-submit: cookie `griya_csrf` (dapat dibaca JS) harus sama dengan header `X-CSRF-Token` untuk semua method non-GET/HEAD/OPTIONS; endpoint login dikecualikan karena belum punya sesi.
- **Alasan:** Skema 7 tabel tidak perlu ditambah, sementara perubahan role atau penonaktifan user langsung berlaku pada request berikutnya (sesi efektif dapat dicabut). Token kedaluwarsa diverifikasi dari `exp`.
- **Trade-off:** Tidak ada pencabutan sesi individual di server (logout hanya menghapus cookie). Bila nanti dibutuhkan "logout semua perangkat", perlu tabel `sessions` dan perubahan skema.
