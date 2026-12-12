# Identitas Visual & Design System — GriyaOps

**Konteks Brand:** Sistem operasional internal **Griya Persada Hotel Bandungan** — profesional, hangat, bersih, dan efisien untuk penggunaan harian staf hotel (front office, housekeeping, manager).

---

## 1. Prinsip Desain
1. **Clarity First:** Staf resepsionis dan kasir bekerja cepat; status kamar, reservasi, dan tagihan harus terbaca dalam sekilas.
2. **Low Visual Noise:** Hindari dekorasi berlebihan. Gunakan hierarki tipografi dan warna status yang konsisten.
3. **Accessible Contrast:** Minimal rasio kontras teks WCAG AA (4.5:1) untuk penggunaan di layar resepsionis dengan pencahayaan bervariasi.

---

## 2. Palet Warna

### Warna Utama (Brand)
| Token | Hex | Penggunaan |
|---|---|---|
| `--brand-primary` | `#1E3A34` (Deep Pine) | Sidebar, header utama, tombol aksi primer |
| `--brand-primary-hover` | `#162B26` | Hover state tombol primer |
| `--brand-accent` | `#C59B43` (Warm Gold) | Aksen aktif, border/garis aksen, latar badge VIP dengan teks gelap (`#18201E`). **Dilarang untuk teks di atas putih** (kontras ~2.59:1, gagal WCAG AA). |

### Netral (Permukaan & Teks)
| Token | Hex | Penggunaan |
|---|---|---|
| `--bg-canvas` | `#F7F8F7` | Latar belakang aplikasi |
| `--bg-surface` | `#FFFFFF` | Kartu, tabel, modal, form |
| `--border-subtle` | `#E2E6E4` | Garis pemisah tabel & border kartu |
| `--text-primary` | `#18201E` | Teks utama & heading |
| `--text-secondary` | `#5A6662` | Label form, metadata, timestamp |

### Semantik Status (Kamar & Reservasi)
| Status | Background | Teks / Border | Makna |
|---|---|---|---|
| `available` / `settled` | `#E6F4EA` | `#137333` | Kamar siap / Folio lunas |
| `occupied` / `checked_in` | `#E8F0FE` | `#1967D2` | Kamar terisi / Tamu menginap |
| `cleaning` / `pending` | `#FEF7E0` | `#7A4300` | Perlu dibersihkan / Menunggu konfirmasi |
| `cancelled` / `no_show` / Error | `#FCE8E6` | `#C5221F` | Dibatalkan / Gagal / Akses ditolak (403) |

---

## 3. Tipografi
- **UI & Heading:** `Plus Jakarta Sans` (fallback: `Inter, system-ui, sans-serif`) — bersih, modern, ramah dibaca dalam bahasa Indonesia.
- **Angka, Tarif, & Kode:** `JetBrains Mono` atau `tabular-nums` pada `Plus Jakarta Sans` agar kolom harga (`Rp 1.250.000,00`), nomor kamar (`101`, `204`), dan jam check-in/out sejajar vertikal.

### Skala Ukuran
- **Page Title:** `24px` / `1.5rem`, `font-weight: 700`
- **Section Heading:** `18px` / `1.125rem`, `font-weight: 600`
- **Body / Table Cell:** `14px` / `0.875rem`, `font-weight: 400`
- **Caption / Helper:** `12px` / `0.75rem`, `font-weight: 500`

---

## 4. Komponen & Layout
- **Layout:** Fixed left sidebar (`240px` desktop, collapsible drawer mobile) + top bar (nama user, role badge, tombol clock-in/out cepat).
- **Spacing:** Basis `4px` (`4, 8, 12, 16, 24, 32`). Padding kartu standar `16px`–`24px`.
- **Border Radius:** `8px` untuk kartu/modal, `6px` untuk input & tombol, `9999px` untuk status badge.
- **State Wajib:** Setiap halaman data harus memiliki state `Loading` (skeleton), `Empty` (pesan jelas + CTA jika diizinkan role), dan `Error` (pesan ramah + tombol coba lagi).
