# Analisis Job Description — Junior Software Developer
### Griya Persada Hotel — Bandungan, Kabupaten Semarang
**Sumber:** LinkedIn Jobs ID `4500536769` (teks lowongan diambil dari endpoint publik LinkedIn, diakses 12 Des 2026)
**Status dokumen:** analisis berbasis teks JD asli. Hal yang tidak tertulis di JD (gaji, jam kerja, ukuran tim, detail on-site) ditandai eksplisit sebagai **inferensi**.

---

## 1. Ringkasan Posisi

| Item | Isi (sesuai JD) |
|---|---|
| Judul | Junior Software Developer |
| Perusahaan | Griya Persada Hotel (grup hotel & resort, ada unit Kaliurang & Bandungan) |
| Lokasi | Bandungan, Kabupaten Semarang |
| Produk | Aplikasi web **internal** hotel yang **dibangun sendiri** (in-house) |
| Level | Junior — "pengalaman kerja tidak wajib" |
| Bentuk peran | Satu developer yang ikut mengembangkan, "dari kode sampai dipakai langsung oleh tim di lapangan" |
| Metode seleksi | CV + **link GitHub untuk direview** |

**Sinyal terkuat dari JD:** ini bukan posisi "coding task terisolasi". Ini posisi **solo/generalist developer pertama** untuk produk internal hotel, dengan pengguna nyata (staf hotel non-teknis) dan kode yang sudah ada. Bobot penilaian ada pada **hasil karya + cara kerja**, bukan pada pengalaman formal.

---

## 2. Konteks Bisnis yang Mengubah Cara Menilai Kandidat

JD menulis tiga hal kecil yang berdampak besar:

1. **"Kami sedang membangun sendiri sistem digital hotel kami"** → sistem dibangun in-house, bukan membeli SaaS. Artinya kandidat akan menghadapi keputusan produk, bukan sekadar tiket.
2. **"dari kode sampai dipakai langsung oleh tim di lapangan"** → kandidat ikut bertanggung jawab pada *deployment* dan *adopsi* oleh staf (front office, HR, F&B, sales).
3. **"Membaca dan melanjutkan kode yang sudah ada"** → ada codebase existing. Kandidat harus nyaman dengan kode orang lain, sering tanpa dokumentasi lengkap.

**Inferensi yang wajar (tidak tertulis di JD):** tim teknis sangat kecil (kemungkinan 1–2 orang), tidak ada senior untuk setiap keputusan, dan kandidat akan sering berinteraksi langsung dengan pemilik/staf non-teknis. Ini menaikkan bobot **kemandirian, kehati-hatian, dan komunikasi** di atas kecepatan coding mentah.

---

## 3. Bedah Requirement Satu per Satu

Kolom "Bukti yang dicari" adalah yang seharusnya muncul di GitHub/CV/portofolio — bukan sekadar klaim.

### 3.1 Syarat wajib

| # | Requirement (JD) | Yang sebenarnya diuji | Bukti yang dicari | Red flag |
|---|---|---|---|---|
| 1 | S1 Teknik Informatika / Sistem Informasi / setara | Fondasi konsep (basis data, jaringan, siklus hidup software) | Transkrip relevan, atau portofolio yang jelas menutup gap | Klaim "setara" tanpa proyek apa pun |
| 2 | "Sudah pernah membangun dan menjalankan aplikasi web sendiri" (kuliah/pribadi/magang boleh) | **Aplikasi yang benar-benar jalan**, bukan tutorial | Repo dengan commit nyata, README, URL demo/DB, screenshot alur | Repo berisi hasil `create-next-app` tanpa perubahan berarti; repo clone |
| 3 | Dasar **Python** | Kemampuan backend: routing/API, struktur proyek, error handling | Endpoint Python (FastAPI/Flask/Django) di repo, skrip otomasi | Hanya notebook ML; tidak paham sintaks dasar saat ditanya |
| 4 | **JavaScript/TypeScript** dengan React **atau** Next.js | Komponen, state, data fetching, form | Halaman React/Next dengan form + fetch API + validasi | Hanya HTML/CSS statis; tidak paham `useState`/props |
| 5 | Dasar **PostgreSQL**: query & relasi antar tabel | Desain skema, JOIN, foreign key, index dasar | File migrasi/SQL, ERD di README, query JOIN nyata | Skema tanpa relasi; semua data di satu tabel |
| 6 | Terbiasa **Git** | Commit atomik, branch, merge, pesan commit | Riwayat commit bertahap, bukan satu commit "final" | Satu commit raksasa; commit message "update" berulang |
| 7 | Bersedia mengirim **akun GitHub** | Transparansi & konsistensi kode | Akun aktif, repo publik relevan | Menolak menunjukkan GitHub; akun kosong |

### 3.2 Nilai tambah

| Requirement | Bobot | Cara menilai |
|---|---|---|
| Pernah **deploy di Linux** (`systemd`, `nginx`) | Tinggi — langsung relevan dengan "dipakai tim lapangan" | Ada bukti VPS/server: config `systemd` unit, reverse proxy nginx, domain aktif |
| Pernah mengerjakan **sistem HR, penjualan/CRM, atau POS** | Tinggi — mendekati domain hotel (absensi staf, reservasi, kasir) | Repo/deskripsi proyek dengan peran & hak akses, transaksi, laporan |
| Dasar **Android** atau **MQTT/IoT** | Sedang — kemungkinan untuk perangkat lapangan (check-in, akses kamar, sensor) | Proyek Android/MQTT kecil, atau pemahaman konsep pub/sub |

### 3.3 Kriteria "kamu cocok kalau" (soft criteria — sering jadi penentu)

| Kriteria | Arti operasional | Cara memverifikasi |
|---|---|---|
| **Teliti soal data dan hak akses** | Tidak asal tampilkan data; paham role/permission, validasi input, tidak membocorkan data staf/tamu | Tanya: "Siapa yang boleh melihat gaji staf?" Minta contoh implementasi role di repo |
| **Mau bertanya dan berdiskusi sebelum mengerjakan** | Tidak menebak requirement lalu salah arah | Dalam interview, kandidat mengajukan pertanyaan klarifikasi yang tajam sebelum menjawab |
| **Nyaman bekerja dengan rekan non-teknis** | Bisa menjelaskan tanpa jargon, menulis instruksi yang bisa diikuti staf | Minta kandidat menjelaskan proyeknya ke "orang awam"; lihat kejelasan README/panduan |

---

## 4. Profil Kandidat Ideal per Aspek

### 4.1 Latar Belakang & Pengalaman
- Fresh graduate atau maksimal 1–2 tahun pengalaman; **pengalaman formal bukan syarat**.
- Punya **minimal satu aplikasi web yang benar-benar dijalankan** — idealnya yang pernah dipakai orang lain (teman, organisasi, klien kecil, magang).
- Lebih kuat jika proyeknya **memecahkan masalah operasional nyata** (absensi, stok, kasir, booking), karena sangat dekat dengan kebutuhan hotel.

### 4.2 Kompetensi Teknis Inti
- **Python (backend):** mampu membangun REST API sederhana, memisahkan lapisan routing/logika/data, menangani error dan validasi.
- **JS/TS + React/Next.js (frontend):** mampu membuat halaman CRUD dengan form, state, fetch data, dan tampilan kondisi loading/error/kosong.
- **PostgreSQL:** mampu merancang 3–5 tabel berelasi, menulis `JOIN`, memahami `PRIMARY KEY`/`FOREIGN KEY`, dan menyadari pentingnya transaksi.
- **Git & GitHub:** commit bertahap dengan pesan bermakna; mampu menjelaskan riwayat perubahan kodenya.
- **Dasar keamanan & akses:** login, hashing password, pembatasan role, tidak menaruh kredensial di repo.

### 4.3 Kompetensi Pendukung yang Menaikkan Nilai
- **Deployment Linux:** nginx sebagai reverse proxy, `systemd` untuk menjalankan service, dasar firewall & backup.
- **Domain HR/POS/CRM:** paham konsep peran (admin, staf, manajer), transaksi, dan laporan harian.
- **Android/MQTT/IoT:** cukup dasar, sebagai potensi pengembangan perangkat lapangan.

### 4.4 Cara Kerja & Kebiasaan Engineering
- **Membaca kode orang lain** tanpa panik: bisa menjelaskan alur kode existing sebelum mengubah.
- **Perubahan kecil & aman:** memperbaiki bug dengan perubahan terbatas, bukan menulis ulang seluruh sistem.
- **Dokumentasi ringan tapi konsisten:** README, catatan perubahan, cara menjalankan aplikasi.
- **Disiplin data:** sadar bahwa data hotel (tamu, reservasi, absensi, keuangan) tidak boleh asal diubah atau dihapus.
- **Kebiasaan bertanya:** memblokir pekerjaan dengan pertanyaan jelas lebih baik daripada menebak.

### 4.5 Komunikasi
- Mampu menerjemahkan istilah teknis ke bahasa staf hotel.
- Menulis instruksi/langkah yang bisa diikuti non-teknis (mis. "cara mencatat reservasi").
- Melaporkan progres dan hambatan secara jujur, bukan menutupi error.

### 4.6 Kesesuaian Kondisi Kerja
- **Bersedia bekerja di Bandungan, Kabupaten Semarang** (bukan remote penuh — ini posisi yang menyentuh operasional lapangan; status on-site/hybrid **tidak disebut di JD** → perlu dikonfirmasi).
- Nyaman menjadi **satu-satunya/salah satu dari sedikit developer**, tanpa mentor harian.
- Bersedia berada di lingkungan operasional hotel (jam sibuk, event, akhir pekan tertentu) — **inferensi**, perlu klarifikasi.

---

## 5. Matriks Penilaian (Rubrik 100 Poin)

| Aspek | Bobot | Indikator lulus |
|---|---|---|
| Portofolio aplikasi web yang berjalan | 25 | ≥1 aplikasi nyata, ada alur CRUD, bisa dijelaskan end-to-end |
| Python (backend) | 15 | API berfungsi, struktur rapi, error handling dasar |
| React/Next + TS/JS | 15 | Komponen, state, form, fetch data benar |
| PostgreSQL & desain data | 15 | Skema berelasi, JOIN benar, sadar integritas data |
| Git/GitHub | 10 | Riwayat commit sehat, repo mudah dibaca |
| Dokumentasi & komunikasi | 10 | README jelas, bisa menjelaskan ke non-teknis |
| Deployment Linux (bonus) | 5 | Bukti nginx/systemd/domain aktif |
| Domain HR/POS/CRM atau IoT (bonus) | 5 | Proyek relevan atau pemahaman konsep solid |
| **Total** | **100** | **Lulus ≥ 65, dengan tiap aspek inti ≥ 50%** |

Penekanan: kandidat dengan **portofolio nyata + komunikasi baik + teliti soal hak akses** lebih bernilai daripada kandidat dengan nilai akademik tinggi tanpa bukti aplikasi.

---

## 6. Pertanyaan Seleksi yang Spesifik

**Screening (10 menit):**
1. Ceritakan satu aplikasi yang Anda bangun dan jalankan. Siapa penggunanya, dan bagian mana yang paling sulit?
2. Boleh lihat repo GitHub-nya? Mana bagian kode yang Anda tulis sendiri?
3. Pernah deploy ke server? Bagaimana caranya, dan apa yang terjadi kalau service mati?

**Teknis (30–45 menit, berbasis repo kandidat):**
4. Tunjukkan satu tabel dan relasinya di proyek Anda. Kenapa dirancang begitu?
5. Bagaimana Anda membatasi agar staf biasa tidak bisa mengubah data gaji/keuangan?
6. Di proyek ini, di mana validasi input dilakukan — frontend, backend, atau keduanya? Kenapa?
7. Kalau ada bug di tengah bulan saat sistem sedang dipakai, langkah pertama Anda apa?
8. Bagaimana Anda menangani kode existing yang tidak Anda pahami?

**Take-home (kecil, maksimal 1–2 hari):**
> Buat aplikasi kecil: daftar reservasi kamar dengan peran **admin** dan **staf**. Staf hanya bisa melihat & menambah reservasi; admin bisa mengubah/menghapus dan melihat laporan harian. Gunakan Python + PostgreSQL, tampilkan dengan React/Next. Sertakan README cara menjalankan.

Yang dinilai: desain data, pembatasan hak akses, kejelasan README, kerapian commit — bukan kelengkapan fitur.

---

## 7. Checklist Bukti Lamaran

- [ ] CV 1–2 halaman dengan tautan GitHub dan (jika ada) demo live.
- [ ] GitHub berisi minimal satu aplikasi web yang berjalan, dengan README berisi tujuan, cara menjalankan, dan screenshot.
- [ ] Riwayat commit mencerminkan proses (bukan satu commit "final").
- [ ] Ada bukti PostgreSQL (migrasi/`schema.sql`/ERD) dan API Python.
- [ ] (Bonus) Bukti deploy: unit `systemd`, config nginx, atau domain aktif.
- [ ] (Bonus) Proyek bertema HR/POS/CRM atau perangkat IoT.

---

## 8. Ekspektasi 30–60–90 Hari (untuk menilai kesiapan kandidat)

| Periode | Target realistis |
|---|---|
| 30 hari | Memahami codebase existing, bisa menjalankan aplikasi lokal, memperbaiki bug kecil, menulis catatan alur sistem |
| 60 hari | Menambah fitur kecil mandiri, berkoordinasi dengan staf lapangan, ikut proses deploy |
| 90 hari | Memegang satu modul (mis. reservasi/absensi), memperbaiki masalah produksi dengan pendampingan minimal |

Kandidat yang **tidak** mampu menjelaskan cara menjalankan proyeknya sendiri kemungkinan besar akan kesulitan di fase 30 hari.

---

## 9. Red Flag Utama

1. Tidak bisa/tidak mau menunjukkan GitHub atau repo berisi kode yang tidak bisa dijelaskan.
2. Tidak ada satu pun aplikasi yang pernah dijalankan; hanya sertifikat/kursus.
3. Tidak paham relasi tabel atau menganggap PostgreSQL = MySQL tanpa perbedaan berarti.
4. Mengubah/menghapus data tanpa memikirkan hak akses dan validasi.
5. Tidak mengajukan pertanyaan klarifikasi; langsung menebak requirement.
6. Menolak bekerja di Bandungan atau mengharapkan peran remote penuh (perlu dikonfirmasi ke HR).

---

## 10. Kesimpulan — Profil Kandidat yang Dicari

Kandidat ideal adalah **junior developer generalist yang sudah membuktikan diri lewat satu aplikasi web nyata**: mampu membangun backend Python dan frontend React/Next.js, merancang tabel PostgreSQL yang berelasi, bekerja rapi dengan Git, dan — yang paling menentukan — **teliti terhadap data dan hak akses, mau bertanya sebelum mengerjakan, serta mampu berkomunikasi dengan staf hotel non-teknis**. Pengalaman kerja formal tidak menjadi syarat; yang dinilai adalah **hasil karya, cara berpikir, dan kehati-hatian** dalam membangun serta merawat sistem internal yang dipakai langsung di lapangan. Kemampuan deploy Linux serta pemahaman domain HR/POS/CRM menjadi pembeda kuat antar kandidat.
