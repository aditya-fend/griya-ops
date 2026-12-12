# NixOS module for GriyaOps
# Import di configuration.nix:
#   imports = [ ./deploy/nixos.nix ];
#   services.griya-ops.enable = true;

{ config, lib, pkgs, ... }:

let
  cfg = config.services.griya-ops;
  appDir = "/opt/griya-ops";
  dbPassword = builtins.replaceStrings [ "\n" "\r" ] [ "" "" ] (builtins.readFile cfg.database.passwordFile);
  sessionSecret = builtins.replaceStrings [ "\n" "\r" ] [ "" "" ] (builtins.readFile cfg.sessionSecretFile);
  deployScript = pkgs.writeText "griya-ops-deploy.sh" ''
    #!/nix/store/${pkgs.bash}/bin/bash
    set -eu
    # Copy repo to appDir (first deploy)
    if [ ! -d ${appDir}/backend ]; then
      mkdir -p ${appDir}
      cp -r ${cfg.repoSrc}/* ${appDir}/
    fi
    # Fix ownership
    chown -R ${cfg.database.user}:${cfg.database.user} ${appDir}
    cd ${appDir}
    # Clear old build artifacts
    rm -rf frontend/.next backend/.venv
    # Run build as griyaops user
    ${pkgs.util-linux}/bin/runuser -u ${cfg.database.user} -- ${pkgs.bash}/bin/bash -c "
      cd ${appDir}/backend
      ${pkgs.python3}/bin/python -m venv .venv
      .venv/bin/pip install -r requirements.txt
      cd ${appDir}/frontend
      ${pkgs.bun}/bin/bun install
      GRIYA_API_URL=http://127.0.0.1:8000 ${pkgs.bun}/bin/bun run build
    "
    # DB migrate
    PGPASSWORD='${dbPassword}' \
      ${pkgs.postgresql_16}/bin/psql -h ${cfg.database.host} -p ${toString cfg.database.port} \
      -U ${cfg.database.user} -d ${cfg.database.name} -f ${appDir}/db/schema.sql
    PGPASSWORD='${dbPassword}' \
      ${pkgs.postgresql_16}/bin/psql -h ${cfg.database.host} -p ${toString cfg.database.port} \
      -U ${cfg.database.user} -d ${cfg.database.name} -f ${appDir}/db/seed.sql
  '';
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
      port = lib.mkOption { type = lib.types.port; default = 5432; };
      name = lib.mkOption { type = lib.types.str; default = "griyaops"; };
      user = lib.mkOption { type = lib.types.str; default = "griyaops"; };
      passwordFile = lib.mkOption { type = lib.types.path; description = "File containing DB password"; };
    };
    mqtt = {
      host = lib.mkOption { type = lib.types.str; default = "localhost"; };
      port = lib.mkOption { type = lib.types.port; default = 1883; };
    };
    sessionSecretFile = lib.mkOption {
      type = lib.types.path;
      description = "File containing session secret (32+ hex chars)";
    };
    repoSrc = lib.mkOption {
      type = lib.types.str;
      default = "/path/to/griya-ops";
      description = "Local path to griya-ops repo source (copied to /opt/griya-ops on first deploy)";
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
      ensureDatabases = [ cfg.database.name ];
      ensureUsers = [
        { name = "griyaops";
          ensureDBOwnership = true;
        }
      ];
      initialScript = pkgs.writeText "init-griyaops.sql" ''
        CREATE EXTENSION IF NOT EXISTS btree_gist;
        CREATE ROLE griyaops WITH LOGIN;
        ALTER ROLE griyaops WITH PASSWORD '${dbPassword}';
        GRANT ALL PRIVILEGES ON DATABASE griyaops TO griyaops;
      '';
      settings.timezone = "Asia/Jakarta";
    };

    # MQTT Broker
    services.mosquitto = {
      enable = true;
      listeners = [
        {
          port = cfg.mqtt.port;
          address = "0.0.0.0";
          settings.allow_anonymous = true;
        }
      ];
    };

    # App directory & repo
    systemd.tmpfiles.rules = [
      "d ${appDir} 0755 griyaops griyaops - -"
    ];

    # Deploy app via systemd service that pulls & builds
    # deployScript defined in let block above
    systemd.services.griya-ops-deploy = {
      description = "Deploy GriyaOps (clone, build, migrate)";
      wantedBy = [ "multi-user.target" ];
      after = [ "network-online.target" "postgresql.service" ];
      wants = [ "network-online.target" "postgresql.service" ];
      path = [ pkgs.nodejs ];
      serviceConfig = {
        Type = "oneshot";
        User = "root";
        ExecStart = "${pkgs.bash}/bin/bash ${deployScript}";
        RemainAfterExit = true;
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
          "GRIYA_DATABASE_URL=postgresql://${cfg.database.user}:${dbPassword}@${cfg.database.host}:${toString cfg.database.port}/${cfg.database.name}"
          "GRIYA_SESSION_COOKIE_NAME=griya_session"
          "GRIYA_SESSION_TTL_MINUTES=480"
          "GRIYA_SESSION_SECRET=${sessionSecret}"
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
      requires = [ "griya-api.service" "griya-ops-deploy.service" ];
      serviceConfig = {
        Type = "simple";
        User = "griyaops";
        WorkingDirectory = "${appDir}/frontend";
        Environment = [
          "GRIYA_API_URL=http://127.0.0.1:8000"
          "NODE_ENV=production"
          "PATH=${pkgs.nodejs}/bin:${appDir}/frontend/node_modules/.bin"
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
      defaults.email = "admin@${cfg.domain}";
      certs = {
        "${cfg.domain}" = {
          webroot = "/var/www/acme";
        };
      };
    };
  };
}