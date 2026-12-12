# Deploy — GriyaOps

> **Pilih platform:**
> - **NixOS (rekomendasi):** lihat [`README-NIXOS.md`](README-NIXOS.md) + [`nixos.nix`](nixos.nix)
> - **Ubuntu/Debian (systemd + nginx):** lihat di bawah

---

## Ubuntu/Debian (systemd + nginx)

Berkas di folder ini target deploy API + PostgreSQL untuk VM Debian/Ubuntu.
UI Next.js (`griya-web.service`) dan proxy frontend tersedia di `nixos.nix`
(NixOS) — untuk distro lain, salin pola dari `nixos.nix` section `griya-web`
dan `nginx virtualHosts`.

## 1. Prasyarat VM (Ubuntu/Debian)

```bash
sudo apt update
sudo apt install -y python3.13 python3.13-venv postgresql-16 nginx
sudo adduser --system --group --home /opt/griya-ops griya
```

## 2. Pasang aplikasi

```bash
sudo -u griya git clone <repo-url> /opt/griya-ops
cd /opt/griya-ops/backend
sudo -u griya python3.13 -m venv .venv
sudo -u griya .venv/bin/pip install -r requirements.txt
sudo -u griya cp .env.example .env   # lalu isi GRIYA_DATABASE_URL & GRIYA_SESSION_SECRET
```

## 3. Database

```bash
sudo -u postgres createdb griyaops
sudo -u postgres psql -d griyaops -f /opt/griya-ops/db/schema.sql
sudo -u postgres psql -d griyaops -f /opt/griya-ops/db/seed.sql
```

Pastikan sesi `TimeZone=Asia/Jakarta` (sudah dipaksa oleh pool aplikasi) dan
`btree_gist` terpasang (dibuat oleh `schema.sql`).

## 4. systemd

```bash
sudo cp deploy/griya-api.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now griya-api
sudo systemd-analyze verify /etc/systemd/system/griya-api.service
sudo systemctl status griya-api --no-pager
```

## 5. nginx

```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/griya
sudo ln -s /etc/nginx/sites-available/griya /etc/nginx/sites-enabled/griya
sudo nginx -t
sudo systemctl reload nginx
```

Tambahkan `127.0.0.1 griya.local` ke `/etc/hosts`, lalu:

```bash
curl -i http://griya.local/healthz
```

## 6. Catatan verifikasi

- `nginx -t` dan `systemd-analyze verify` wajib keluar dengan status 0 sebelum
  deploy dianggap selesai.
- Jika `ProtectSystem=strict` dipakai, `ReadWritePaths` hanya mengizinkan
  `/opt/griya-ops/backend`; jangan menyimpan file unggahan di luar folder itu.
- `.env` tidak boleh masuk Git; gunakan `backend/.env.example` sebagai template.
