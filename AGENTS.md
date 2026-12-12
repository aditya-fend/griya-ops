# AGENTS.md — GriyaOps

Operational guide for agents working on **GriyaOps** (Griya Persada Hotel Bandungan internal operations system).
Priority: **RBAC enforcement** and **data integrity** over feature volume.

---

## 1. Source of Truth & Grounding
Read before planning or editing:
- `documentation/idea/griya-ops.md` — scope, phases, DoD
- `documentation/docs/prd.md` — roles, RBAC matrix, non-functional rules
- `documentation/docs/architecture-erd.md` — schema, constraints, indexes, status transitions
- `documentation/docs/decisions.md` — architectural decisions & rejected alternatives
- `documentation/docs/visual-identity.md` — design tokens, typography, required UI states
- `documentation/docs/demo-accounts.md` — demo accounts for `db/seed.sql` & 5-minute setup
- `documentation/docs/questions-to-hr.md` — open domain questions

Rules:
- Never invent files, endpoints, tables, columns, or test results. Inspect the repo first.
- Note current repo state: all Phases 1–4 complete. `frontend/` has 8 production pages (App Router + TypeScript + bun); `backend/` (FastAPI + pytest, 104 tests) covers RBAC, folios, POS, shifts, reports, MQTT worker; `db/` (7 tables + btree_gist EXCLUDE constraint); `deploy/` (nixos.nix + nginx.conf + griya-api.service); `scripts/iot_simulator.py`; `documentation/` full set. Git history on `main`; feature work on focused branches.

---

## 2. Tech Stack & Conventions
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4. Package manager: **bun** (`frontend/bun.lock`). Do not mix npm/yarn/pnpm.
- **Backend:** Python **FastAPI**, Pydantic, PostgreSQL (`psycopg` / SQLAlchemy), `pytest` (pin Python version & package manager such as `uv` when initializing `backend/`).
- **Database:** PostgreSQL with `btree_gist` extension.
- **Auth:** HTTP-only session cookie (`SameSite=Lax` + CSRF token) with `argon2`/`bcrypt` password hashing. No stateless JWT.
- **Infra:** Docker Compose (`docker compose up` + `db/seed.sql`), `deploy/` (`nginx` + `systemd` for Debian/Ubuntu; `nixos.nix` for NixOS declarative deploy).

---

## 3. Non-Negotiable Data & Security Rules
1. **Timestamps:** Always `TIMESTAMPTZ`, with `TimeZone=Asia/Jakarta` set on the DB connection/session.
2. **Money:** Always `NUMERIC(12,2)` (IDR) and `Decimal` in Python. Never `float`.
   - Tax order: `service_charge_amount` on `subtotal`, `pb1_amount` (10%) on `subtotal + service_charge_amount`, `ROUND_HALF_UP` to 2 decimals.
   - `folios` invariant: `CHECK (total = subtotal + service_charge_amount + pb1_amount)`.
3. **Anti Double-Booking:** Enforced at DB level via `EXCLUDE USING gist (room_id WITH =, tstzrange(check_in, check_out) WITH &&) WHERE (status IN ('confirmed', 'checked_in') AND deleted_at IS NULL)`.
   - `pending` is intentionally excluded; transitioning `pending -> confirmed` must handle `409 Conflict` on constraint violation.
4. **Soft Delete & Void:**
   - `users`, `reservations`: soft delete via `deleted_at TIMESTAMPTZ`.
   - `folio_charges`: never `DELETE`. Cancel only via `voided_at`, `voided_by`, `void_reason` (required, Manager/Admin only).
5. **RBAC Enforcement:** Enforce all 14 `Resource × Action × Role` rules (`staff`, `manager`, `admin`) in FastAPI backend dependencies—never UI-only.
6. **Audit Trail:** Log sensitive mutations and `401`/`403` denials to `audit_logs` (`actor_id` nullable + `actor_label` for unauthenticated/denied requests). Redact PII (`guest_name`, `guest_phone`).
7. **Secrets:** `.env` only (`.env.example` in repo). Never commit or print secrets.

---

## 4. Phased Scope & Definition of Done (DoD)
- **Phase 1–2 (MVP) — DONE:** DB schema + `seed.sql`, Auth + RBAC, Rooms + Reservations + Folios, anti double-booking, `audit_logs` (incl. 403 & PII redaction), `backend/legacy/night_audit.py` + analysis notes, `docker-compose.yml`, `deploy/`, `CHANGELOG.md`, `documentation/docs/staff-guide-id.md`.
  - **DoD met:** `docker compose up` works with demo accounts; `pytest` covers the 10 core RBAC rows (allowed + denied, ~30 assertions) and double-booking rejection (DB & API).
- **Phase 3 (Domain Plus) — DONE:** POS `folio_charges`, HR `staff_shifts`, Night Audit report (Service Charge + PB1 10%), plus RBAC tests for the 4 `folio_charges` & `staff_shifts` rows.
- **Phase 4 (Optional IoT) — DONE:** `mqtt_worker.py` + `scripts/iot_simulator.py` mapping `occupied | vacant | cleaning_needed` -> `occupied | available | cleaning`.

All phases complete. `deploy/nixos.nix` provides declarative NixOS deployment (PostgreSQL, Mosquitto, nginx, systemd services).

---

## 5. Frontend & Git Discipline
- **UI:** Follow `documentation/docs/visual-identity.md` tokens (`--brand-primary: #1E3A34`, `--brand-accent: #C59B43` never on white text). Every data page must implement `Loading` (skeleton), `Empty`, and `Error` states.
- **Git:** Conventional commits, focused branches, clean PR descriptions. Update `CHANGELOG.md` and `documentation/docs/decisions.md` when architecture/decisions change.

---

## 6. Verification Before Claiming Done
- Backend: run `pytest` for affected tests (RBAC, DB constraints, folio math).
- Frontend: run `bun run lint` and `bun run build` in `frontend/`.
- Deploy: validate `deploy/` (`nginx -t`, `systemd-analyze verify` or local VM test) before claiming Phase 1–2 `deploy/` complete.
- Never claim a check passed without running it and observing exit status 0.
