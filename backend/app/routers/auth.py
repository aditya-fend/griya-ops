from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field

from ..audit import log_audit
from ..deps import CSRF_COOKIE_NAME, CurrentUser, get_current_user, require_csrf
from ..security import new_csrf_token, sign_session, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginPayload(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=256)


def _user_payload(user: CurrentUser) -> dict[str, str]:
    return {"id": user.id, "name": user.name, "email": user.email, "role": user.role}


@router.post("/login")
def login(payload: LoginPayload, request: Request, response: Response) -> dict[str, object]:
    settings = request.app.state.settings
    pool = request.app.state.pool
    label = request.client.host if request.client else "unknown"

    with pool.connection(timeout=2) as conn:
        row = conn.execute(
            """
            select id::text, name, email, role, password_hash
            from users
            where lower(email) = lower(%s) and deleted_at is null
            """,
            (payload.email.strip(),),
        ).fetchone()

    if row is None or not verify_password(payload.password, row["password_hash"]):
        log_audit(
            pool,
            action="auth.login_failed",
            table_name="auth",
            actor_label=label,
            status_code=401,
            new_data={"reason": "invalid_credentials"},
        )
        raise HTTPException(status_code=401, detail="Email atau password salah")

    ttl_seconds = settings.session_ttl_minutes * 60
    token = sign_session(settings.session_secret, row["id"], ttl_seconds)
    csrf_token = new_csrf_token()

    response.set_cookie(
        settings.session_cookie_name,
        token,
        max_age=ttl_seconds,
        httponly=True,
        samesite="lax",
        secure=settings.session_cookie_secure,
        path="/",
    )
    response.set_cookie(
        CSRF_COOKIE_NAME,
        csrf_token,
        max_age=ttl_seconds,
        httponly=False,
        samesite="lax",
        secure=settings.session_cookie_secure,
        path="/",
    )

    log_audit(
        pool,
        action="auth.login",
        table_name="auth",
        actor_id=row["id"],
        actor_label=label,
        status_code=200,
    )

    return {"user": _user_payload(CurrentUser(row["id"], row["name"], row["email"], row["role"]))}


@router.post("/logout", dependencies=[Depends(require_csrf)])
def logout(
    request: Request,
    response: Response,
    user: CurrentUser = Depends(get_current_user),
) -> dict[str, bool]:
    settings = request.app.state.settings
    response.delete_cookie(settings.session_cookie_name, path="/")
    response.delete_cookie(CSRF_COOKIE_NAME, path="/")

    log_audit(
        request.app.state.pool,
        action="auth.logout",
        table_name="auth",
        actor_id=user.id,
        actor_label=request.client.host if request.client else "unknown",
        status_code=200,
    )
    return {"ok": True}


@router.get("/me")
def me(user: CurrentUser = Depends(get_current_user)) -> dict[str, str]:
    return _user_payload(user)
