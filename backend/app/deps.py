from dataclasses import dataclass

from fastapi import Depends, HTTPException, Request

from .audit import log_audit
from .security import csrf_matches, verify_session

CSRF_COOKIE_NAME = "griya_csrf"
CSRF_HEADER_NAME = "X-CSRF-Token"
SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


@dataclass(frozen=True)
class CurrentUser:
    id: str
    name: str
    email: str
    role: str


def _client_label(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def get_current_user(request: Request) -> CurrentUser:
    settings = request.app.state.settings
    pool = request.app.state.pool
    token = request.cookies.get(settings.session_cookie_name)

    if not token:
        log_audit(
            pool,
            action="auth.unauthenticated",
            table_name="auth",
            actor_label=_client_label(request),
            status_code=401,
            new_data={"path": request.url.path},
        )
        raise HTTPException(status_code=401, detail="Not authenticated")

    payload = verify_session(settings.session_secret, token)
    if payload is None:
        log_audit(
            pool,
            action="auth.invalid_session",
            table_name="auth",
            actor_label=_client_label(request),
            status_code=401,
            new_data={"path": request.url.path},
        )
        raise HTTPException(status_code=401, detail="Not authenticated")

    with pool.connection(timeout=2) as conn:
        row = conn.execute(
            "select id::text, name, email, role, deleted_at from users where id = %s",
            (payload["uid"],),
        ).fetchone()

    if row is None or row["deleted_at"] is not None:
        log_audit(
            pool,
            action="auth.inactive_user",
            table_name="auth",
            actor_id=payload["uid"],
            actor_label=_client_label(request),
            status_code=401,
            new_data={"path": request.url.path},
        )
        raise HTTPException(status_code=401, detail="Not authenticated")

    return CurrentUser(id=row["id"], name=row["name"], email=row["email"], role=row["role"])


def require_csrf(request: Request) -> None:
    if request.method in SAFE_METHODS:
        return

    cookie = request.cookies.get(CSRF_COOKIE_NAME)
    header = request.headers.get(CSRF_HEADER_NAME)

    if not cookie or not header or not csrf_matches(cookie, header):
        log_audit(
            request.app.state.pool,
            action="csrf.rejected",
            table_name="auth",
            actor_label=_client_label(request),
            status_code=403,
            new_data={"path": request.url.path, "method": request.method},
        )
        raise HTTPException(status_code=403, detail="CSRF token invalid")


def require_roles(*roles: str):
    def dependency(
        request: Request,
        user: CurrentUser = Depends(get_current_user),
    ) -> CurrentUser:
        if user.role not in roles:
            log_audit(
                request.app.state.pool,
                action="rbac.denied",
                table_name="rbac",
                actor_id=user.id,
                actor_label=_client_label(request),
                status_code=403,
                new_data={
                    "path": request.url.path,
                    "method": request.method,
                    "role": user.role,
                    "required": list(roles),
                },
            )
            raise HTTPException(status_code=403, detail="Forbidden")
        return user

    return dependency
