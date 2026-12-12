from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="GRIYA_", env_file=".env", extra="ignore")

    database_url: str = "postgresql://127.0.0.1:55432/griyaops"
    session_cookie_name: str = "griya_session"
    session_ttl_minutes: int = 480
    session_secret: str = "dev-only-change-me"
    session_cookie_secure: bool = False

    # MQTT (Phase 4)
    mqtt_host: str = "localhost"
    mqtt_port: int = 1883
    mqtt_topic: str = "griyaops/rooms/status"


@lru_cache
def get_settings() -> Settings:
    return Settings()
