#!/usr/bin/env python3
"""
IoT Simulator for GriyaOps — simulates room sensors publishing MQTT messages.

Usage:
  python scripts/iot_simulator.py --host localhost --port 1883 --interval 10

Environment:
  MQTT_HOST, MQTT_PORT, MQTT_TOPIC, SIM_INTERVAL_SECONDS
"""

import argparse
import json
import os
import random
import signal
import sys
import time
from datetime import datetime
from typing import Literal

try:
    import paho.mqtt.client as mqtt
except ImportError:
    print("paho-mqtt not installed. Run: pip install paho-mqtt", file=sys.stderr)
    sys.exit(1)


IOT_STATUS = ["occupied", "vacant", "cleaning_needed"]
ROOMS = ["101", "102", "103", "201", "202", "301"]  # From seed.sql


def build_payload(room_number: str, status: Literal["occupied", "vacant", "cleaning_needed"]) -> dict:
    return {
        "device_id": f"sensor-{room_number}",
        "room_number": room_number,
        "status": status,
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "battery": random.randint(80, 100),
        "signal": random.randint(-70, -30),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="GriyaOps IoT Simulator")
    parser.add_argument("--host", default=os.getenv("MQTT_HOST", "localhost"))
    parser.add_argument("--port", type=int, default=int(os.getenv("MQTT_PORT", "1883")))
    parser.add_argument("--topic", default=os.getenv("MQTT_TOPIC", "griyaops/rooms/status"))
    parser.add_argument("--interval", type=int, default=int(os.getenv("SIM_INTERVAL_SECONDS", "10")))
    parser.add_argument("--once", action="store_true", help="Publish once and exit")
    args = parser.parse_args()

    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=f"iot-sim-{os.getpid()}")
    client.enable_logger()

    def on_connect(c, u, f, rc, p):
        if rc == 0:
            print(f"[{datetime.now().isoformat()}] Connected to {args.host}:{args.port}")
        else:
            print(f"[{datetime.now().isoformat()}] Connection failed: {rc}", file=sys.stderr)

    client.on_connect = on_connect

    try:
        client.connect(args.host, args.port, keepalive=30)
    except Exception as e:
        print(f"Failed to connect to MQTT broker: {e}", file=sys.stderr)
        sys.exit(1)

    client.loop_start()

    def shutdown(*_):
        print(f"\n[{datetime.now().isoformat()}] Shutting down...")
        client.loop_stop()
        client.disconnect()
        sys.exit(0)

    signal.signal(signal.SIGINT, shutdown)
    signal.signal(signal.SIGTERM, shutdown)

    try:
        while True:
            room = random.choice(ROOMS)
            status = random.choice(IOT_STATUS)
            payload = build_payload(room, status)
            result = client.publish(args.topic, json.dumps(payload), qos=1)
            result.wait_for_publish(timeout=5)
            print(f"[{datetime.now().isoformat()}] Published: {payload}")
            if args.once:
                break
            time.sleep(args.interval)
    except KeyboardInterrupt:
        pass
    finally:
        client.loop_stop()
        client.disconnect()


if __name__ == "__main__":
    main()