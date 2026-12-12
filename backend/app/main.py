from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.responses import JSONResponse

from .config import Settings, get_settings
from .db import create_pool
from .mqtt_worker import start_mqtt_worker, stop_mqtt_worker
from .routers.audit_logs import router as audit_logs_router
from .routers.auth import router as auth_router
from .routers.folio_charges import router as folio_charges_router
from .routers.folios import router as folios_router
from .routers.reports import router as reports_router
from .routers.reservations import router as reservations_router
from .routers.rooms import router as rooms_router
from .routers.staff_shifts import router as staff_shifts_router
from .routers.users import router as users_router


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    pool = create_pool(settings.database_url)

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        # wait=False: aplikasi tetap start walau DB belum siap; /healthz melaporkan statusnya.
        pool.open(wait=False)
        # Start MQTT worker (Phase 4) - share the app's pool
        mqtt_worker = start_mqtt_worker(settings, pool=pool)
        try:
            yield
        finally:
            stop_mqtt_worker()
            pool.close()

    app = FastAPI(title="GriyaOps API", lifespan=lifespan)
    app.state.settings = settings
    app.state.pool = pool
    app.include_router(auth_router)
    app.include_router(rooms_router)
    app.include_router(reservations_router)
    app.include_router(folios_router)
    app.include_router(folio_charges_router)
    app.include_router(staff_shifts_router)
    app.include_router(reports_router)
    app.include_router(users_router)
    app.include_router(audit_logs_router)

    @app.get("/healthz")
    def healthz() -> JSONResponse:
        try:
            with pool.connection(timeout=2) as conn:
                conn.execute("select 1")
        except Exception:
            return JSONResponse({"status": "error", "db": "unavailable"}, status_code=503)
        return JSONResponse({"status": "ok", "db": "ok"})

    return app


app = create_app()
