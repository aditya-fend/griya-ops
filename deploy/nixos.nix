# NixOS module for GriyaOps
# Import di configuration.nix:
#   imports = [ ./deploy/nixos.nix ];
#   services.griya-ops.enable = true;

{ config, lib, pkgs, ... }:

let
  cfg = config.services.griya-ops;
  appDir = "/opt/griya-ops";
in {
  options.services.griya-ops = {
    enable = lib.mkEnableOption "GriyaOps hotel operations system";
    domain = lib.mkOption {
      type = lib.types.str;
      default = "griya.local";
      description = "Domain name for nginx (used for certbot/HTTPS)";
    };
    database = {
      host = lib.mkOption { type = lib.types.str; default = "localhost"; };
      port = lib.mkOption { type = lib.types.portNumber; default = 5432; };
      name = lib.mkOption { type = lib.types.str; default = "griyaops"; };
      user = lib.mkOption { type = lib.types.str; default = "griyaops"; };
      passwordFile = lib.mkOption { type = lib.types.path; description = "File containing DB password"; };
    };
    mqtt = {
      host = lib.mkOption { type = lib.types.str; default = "localhost"; };
      port = lib.mkOption { type = lib.types.portNumber; default = 1883; };
    };
    sessionSecretFile = lib.mkOption {
      type = lib.types.path;
      description = "File containing session secret (32+ hex chars)";
    };
  };

  config = lib.mkIf cfg.enable {
    # System user
    users.users.griyaops = {
      isSystemUser = true;
      home = appDir;
      description = "GriyaOps service user";
      group = "griyaops";
    };
    users.groups.griyaops = {};

    # PostgreSQL + btree_gist
    services.postgresql = {
      enable = true;
      package = pkgs.postgresql_16;
      authentication = lib.mkIf (cfg.database.passwordFile != null) ''
        local all all md5
        host all all 127.0.0.1/32 md5
      '';
      ensureDatabases = [ cfg.database.name ];
      ensureUsers = [
        { name = cfg.database.user;
          passwordFile = cfg.database.passwordFile;
          ensurePermissions = { DATABASE = cfg.database.name; EXTENSION = "btree_gist"; };
        }
      ];
      initialScript = pkgs.writeText "init-btree_gist.sql" ''
        CREATE EXTENSION IF NOT EXISTS btree_gist;
      '';
    };

    # MQTT Broker
    services.mosquitto = {
      enable = true;
      config = ''
        listener ${toString cfg.mqtt.port}
        allow_anonymous true
      '';
    };

    # App directory & repo
    systemd.tmpfiles.rules = [
      "d ${appDir} 0755 griyaops griyaops - -"
    ];

    # Deploy app via systemd service that pulls & builds
    systemd.services.griya-ops-deploy = {
      description = "Deploy GriyaOps (clone, build, migrate)";
      wantedBy = [ "multi-user.target" ];
      after = [ "network-online.target" "postgresql.service" ];
      wants = [ "network-online.target" ];
      serviceConfig = {
        Type = "oneshot";
        User = "griyaops";
        WorkingDirectory = appDir;
        ExecStartPre = "${pkgs.git}/bin/git clone --depth 1 <YOUR_REPO_URL> ${appDir} || true";
        ExecStart = ''
          set -eu
          cd ${appDir}
          ${pkgs.git}/bin/git pull
          # Backend
          cd backend
          ${pkgs.python3}/bin/python -m venv .venv
          .venv/bin/pip install -r requirements.txt
          # Frontend
          cd ../frontend
          ${pkgs.bun}/bin/bun install
          GRIYA_API_URL=http://127.0.0.1:8000 ${pkgs.bun}/bin/bun run build
          # DB migrate
          cd ..
          PGPASSWORD=$(cat ${cfg.database.passwordFile}) \
            ${pkgs.postgresql_16}/bin/psql -h ${cfg.database.host} -p ${cfg.database.port} \
            -U ${cfg.database.user} -d ${cfg.database.name} -f db/schema.sql
          PGPASSWORD=$(cat ${cfg.database.passwordFile}) \
            ${pkgs.postgresql_16}/bin/psql -h ${cfg.database.host} -p ${cfg.database.port} \
            -U ${cfg.database.user} -d ${cfg.database.name} -f db/seed.sql
        '';
      };
    };

    # Backend API service
    systemd.services.griya-api = {
      description = "GriyaOps FastAPI Backend";
      wantedBy = [ "multi-user.target" ];
      after = [ "postgresql.service" "mosquitto.service" "griya-ops-deploy.service" ];
      requires = [ "postgresql.service" "griya-ops-deploy.service" ];
      serviceConfig = {
        Type = "simple";
        User = "griyaops";
        WorkingDirectory = "${appDir}/backend";
        Environment = [
          "GRIYA_DATABASE_URL=postgresql://${cfg.database.user}:$(cat ${cfg.database.passwordFile})@${cfg.database.host}:${cfg.database.port}/${cfg.database.name}"
          "GRIYA_SESSION_COOKIE_NAME=griya_session"
          "GRIYA_SESSION_TTL_MINUTES=480"
          "GRIYA_SESSION_SECRET=$(cat ${cfg.sessionSecretFile})"
          "GRIYA_SESSION_COOKIE_SECURE=false"
          "GRIYA_MQTT_HOST=${cfg.mqtt.host}"
          "GRIYA_MQTT_PORT=${toString cfg.mqtt.port}"
          "GRIYA_MQTT_TOPIC=griyaops/rooms/status"
        ];
        ExecStart = "${appDir}/backend/.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000";
        Restart = "on-failure";
        RestartSec = 5;
      };
    };

    # Frontend service
    systemd.services.griya-web = {
      description = "GriyaOps Next.js Frontend";
      wantedBy = [ "multi-user.target" ];
      after = [ "griya-api.service" ];
      requires = [ "griya-api.service" ];
      serviceConfig = {
        Type = "simple";
        User = "griyaops";
        WorkingDirectory = "${appDir}/frontend";
        Environment = [
          "GRIYA_API_URL=http://127.0.0.1:8000"
          "NODE_ENV=production"
        ];
        ExecStart = "${appDir}/frontend/node_modules/.bin/next start --port 3000";
        Restart = "on-failure";
        RestartSec = 5;
      };
    };

    # Nginx reverse proxy
    services.nginx = {
      enable = true;
      recommendedTlsSettings = true;
      recommendedOptimisation = true;
      recommendedProxySettings = true;
      virtualHosts = {
        "${cfg.domain}" = {
          forceSSL = true;
          enableACME = true;
          locations = {
            "/" = {
              proxyPass = "http://127.0.0.1:3000";
              proxyWebsockets = true;
              extraConfig = ''
                proxy_set_header Host $host;
                proxy_set_header X-Real-IP $remote_addr;
                proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
                proxy_set_header X-Forwarded-Proto $scheme;
              '';
            };
            "/api/" = {
              proxyPass = "http://127.0.0.1:8000";
              extraConfig = ''
                proxy_set_header Host $host;
                proxy_set_header X-Real-IP $remote_addr;
                proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
                proxy_set_header X-Forwarded-Proto $scheme;
                client_max_body_size 2m;
              '';
            };
            "/_next/static/" = {
              proxyPass = "http://127.0.0.1:3000";
              extraConfig = ''
                proxy_cache_valid 200 1y;
                add_header Cache-Control "public, immutable" always;
              '';
            };
          };
          extraConfig = ''
            add_header X-Frame-Options "DENY" always;
            add_header X-Content-Type-Options "nosniff" always;
            add_header Referrer-Policy "same-origin" always;
          '';
        };
      };
    };

    # Firewall
    networking.firewall.allowedTCPPorts = [ 80 443 ];

    # ACME certs (Let's Encrypt)
    security.acme = {
      acceptTerms = true;
      email = "admin@${cfg.domain}";
      certs = {
        "${cfg.domain}" = {
          webroot = "/var/www/acme";
        };
      };
    };
  };
}