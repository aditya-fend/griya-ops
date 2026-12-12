"""
MQTT Worker for GriyaOps — consumes room status updates from IoT sensors
and updates rooms.status in the database.

Mapping (decision #5):
  IoT "occupied"        -> DB "occupied"
  IoT "vacant"          -> DB "available"
  IoT "cleaning_needed" -> DB "cleaning"

Run as a background task in FastAPI lifespan or as a separate process.
"""

import json
import logging
import os
import signal
import sys
import threading
from datetime import datetime
from typing import Literal

import paho.mqtt.client as mqtt

from .config import Settings, get_settings
from .db import create_pool

logger = logging.getLogger(__name__)

IOT_TO_DB: dict[str, Literal["available", "occupied", "cleaning"]] = {
    "occupied": "occupied",
    "vacant": "available",
    "cleaning_needed": "cleaning",
}

REQUIRED_FIELDS = {"device_id", "room_number", "status"}


class MQTTWorker:
    def __init__(self, settings: Settings | None = None, pool=None):
        self.settings = settings or get_settings()
        self.pool = pool or create_pool(self.settings.database_url)
        self._own_pool = pool is None
        self._client: mqtt.Client | None = None
        self._thread: threading.Thread | None = None
        self._stop_event = threading.Event()

    def _on_connect(self, client, userdata, flags, rc, properties):
        if rc == 0:
            topic = self.settings.mqtt_topic
            client.subscribe(topic, qos=1)
            logger.info("MQTT connected, subscribed to %s", topic)
        else:
            logger.error("MQTT connection failed: %s", rc)

    def _on_message(self, client, userdata, msg):
        try:
            payload = json.loads(msg.payload.decode())
        except json.JSONDecodeError:
            logger.warning("Invalid JSON on %s: %s", msg.topic, msg.payload[:100])
            return

        if not REQUIRED_FIELDS.issubset(payload.keys()):
            logger.warning("Missing required fields in payload: %s", payload)
            return

        room_number = payload["room_number"]
        iot_status = payload["status"]
        db_status = IOT_TO_DB.get(iot_status)

        if db_status is None:
            logger.warning("Unknown IoT status: %s", iot_status)
            return

        self._update_room_status(room_number, db_status, payload.get("device_id"))

    def _update_room_status(self, room_number: str, status: str, device_id: str | None):
        sql = """
            update rooms
            set status = %s
            where room_number = %s
            returning id::text, room_number, status
        """
        try:
            with self.pool.connection() as conn:
                with conn.transaction():
                    row = conn.execute(sql, (status, room_number)).fetchone()
                    if row:
                        logger.info(
                            "Room %s status updated to %s (device: %s)",
                            room_number,
                            status,
                            device_id,
                        )
                    else:
                        logger.warning("Room not found: %s", room_number)
        except Exception as e:
            logger.exception("Failed to update room %s: %s", room_number, e)

    def start(self):
        if self._thread and self._thread.is_alive():
            logger.warning("MQTT worker already running")
            return

        if self._own_pool:
            self.pool.open(wait=True)

        self._client = mqtt.Client(
            mqtt.CallbackAPIVersion.VERSION2,
            client_id=f"griyaops-mqtt-worker-{os.getpid()}",
        )
        self._client.enable_logger(logger)
        self._client.on_connect = self._on_connect
        self._client.on_message = self._on_message

        host = self.settings.mqtt_host
        port = self.settings.mqtt_port

        try:
            self._client.connect(host, port, keepalive=30)
            self._client.loop_start()
            self._thread = threading.Thread(target=self._run, daemon=True)
            self._thread.start()
            logger.info("MQTT worker started on %s:%s", host, port)
        except Exception as e:
            logger.warning("MQTT broker not available at %s:%s (running without IoT): %s", host, port, e)
            # Don't crash the app if MQTT is unavailable (e.g., during tests)
            self._client = None

    def _run(self):
        self._stop_event.wait()

    def stop(self):
        self._stop_event.set()
        if self._client:
            self._client.loop_stop()
            self._client.disconnect()
        if self._thread:
            self._thread.join(timeout=5)
        if self._own_pool:
            self.pool.close()
        logger.info("MQTT worker stopped")


_worker: MQTTWorker | None = None


def start_mqtt_worker(settings: Settings | None = None, pool=None) -> MQTTWorker:
    global _worker
    if _worker is None:
        _worker = MQTTWorker(settings, pool=pool)
        _worker.start()
    return _worker


def stop_mqtt_worker():
    global _worker
    if _worker:
        _worker.stop()
        _worker = None


if __name__ == "__main__":
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )

    worker = start_mqtt_worker()

    def shutdown(*_):
        stop_mqtt_worker()
        sys.exit(0)

    signal.signal(signal.SIGINT, shutdown)
    signal.signal(signal.SIGTERM, shutdown)

    try:
        while True:
            signal.pause()
    except KeyboardInterrupt:
        shutdown()