# Deploy GriyaOps di NixOS

## 1. Persiapan Secrets

```bash
# Buat direktori secrets
sudo mkdir -p /run/secrets/griya-ops

# Database password
sudo -u postgres psql -c "CREATE ROLE griyaops WITH LOGIN PASSWORD '$(openssl rand -hex 16)';"
# Atau generate file:
echo "your-db-password" | sudo tee /run/secrets/griya-ops/db-password > /dev/null

# Session secret (min 32 hex chars)
openssl rand -hex 32 | sudo tee /run/secrets/griya-ops/session-secret > /dev/null

# Set permissions
sudo chown -R root:griyaops /run/secrets/griya-ops
sudo chmod 750 /run/secrets/griya-ops
sudo chmod 640 /run/secrets/griya-ops/*
```

## 2. Tambahkan ke `configuration.nix`

```nix
{ config, pkgs, ... }:

{
  imports = [ ./deploy/nixos.nix ];  # path relatif ke file nixos.nix di repo

  services.griya-ops = {
    enable = true;
    domain = "griya.yourdomain.com";  # ganti dengan domain Anda
    repoSrc = "/path/to/griya-ops";  # path lokal repo Anda
    database = {
      host = "localhost";
      port = 5432;
      name = "griyaops";
      user = "griyaops";
      passwordFile = "/run/secrets/griya-ops/db-password";
    };
    mqtt = {
      host = "localhost";
      port = 1883;
    };
    sessionSecretFile = "/run/secrets/griya-ops/session-secret";
  };

  # Pastikan user/group ada
  users.users.griyaops = {
    isSystemUser = true;
    home = "/opt/griya-ops";
  };
  users.groups.griyaops = {};
}
```

## 3. Rebuild & Switch

```bash
sudo nixos-rebuild switch --flake .#<hostname>
# Atau tanpa flake:
sudo nixos-rebuild switch
```

## 4. Verifikasi

```bash
# Status services
systemctl status griya-api griya-web postgresql mosquitto nginx

# API health
curl http://localhost:8000/healthz

# UI
curl -I https://griya.yourdomain.com/login

# Login test
curl -c cookies.txt -H "Content-Type: application/json" \
  -d '{"email":"manager@griyapersada.local","password":"GriyaManager#2026"}' \
  https://griya.yourdomain.com/api/auth/login

# MQTT test
mosquitto_pub -t griyaops/rooms/status \
  -m '{"device_id":"sensor-101","room_number":"101","status":"occupied"}'

# Cek room status via API
curl -b cookies.txt -H "X-CSRF-Token: $(grep griya_csrf cookies.txt | awk '{print $7}')" \
  https://griya.yourdomain.com/api/rooms | jq '.[] | select(.room_number=="101")'
```

## 5. Update Aplikasi

```bash
# Trigger redeploy (pull latest, rebuild, migrate)
sudo systemctl restart griya-ops-deploy
# Atau manual:
sudo -u griyaops bash -c '
  cd /opt/griya-ops
  git pull
  cd backend && .venv/bin/pip install -r requirements.txt
  cd ../frontend && bun install && GRIYA_API_URL=http://127.0.0.1:8000 bun run build
  # DB migrate (hati-hati dengan data existing)
  PGPASSWORD=$(cat /run/secrets/griya-ops/db-password) psql -h localhost -U griyaops -d griyaops -f db/schema.sql
'
sudo systemctl restart griya-api griya-web
```

## 6. Backup Database

```bash
# Manual backup
PGPASSWORD=$(cat /run/secrets/griya-ops/db-password) \
  pg_dump -h localhost -U griyaops -d griyaops | gzip > griyaops-$(date +%F).sql.gz

# Restore
gunzip -c griyaops-2026-12-13.sql.gz | PGPASSWORD=$(cat /run/secrets/griya-ops/db-password) \
  psql -h localhost -U griyaops -d griyaops
```

## Catatan Penting

| Item | Detail |
|------|--------|
| **Repo URL** | Set `services.griya-ops.repoSrc` ke path lokal repo Anda di `configuration.nix` |
| **Domain** | Set `services.griya-ops.domain` untuk HTTPS via Let's Encrypt |
| **Secrets** | Jangan commit file di `/run/secrets/`, gunakan `sops-nix` atau `agenix` untuk production |
| **MQTT** | `mosquitto` bind di port 1883 localhost only; untuk external, tambah `listener 8883` + TLS |
| **Static assets** | Next.js `build` output diserve via nginx proxy ke port 3000; cache 1 tahun untuk `/_next/static/` |
| **WebSocket** | `proxyWebsockets = true` untuk Next.js hot reload (dev); production tidak perlu |

## Troubleshooting

```bash
# Log API
journalctl -u griya-api -f

# Log Web
journalctl -u griya-web -f

# Log Nginx
journalctl -u nginx -f

# DB connection test
PGPASSWORD=$(cat /run/secrets/griya-ops/db-password) \
  psql -h localhost -U griyaops -d griyaops -c "SELECT 1;"

# MQTT test
mosquitto_sub -t 'griyaops/rooms/status' -v
```