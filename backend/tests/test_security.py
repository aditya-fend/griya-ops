from app.audit import REDACTED, redact
from app.security import (
    csrf_matches,
    hash_password,
    sign_session,
    verify_password,
    verify_session,
)

SECRET = "unit-test-secret"


def test_password_hash_roundtrip():
    hashed = hash_password("rahasia123")

    assert hashed.startswith("$argon2id$")
    assert verify_password("rahasia123", hashed) is True
    assert verify_password("salah", hashed) is False


def test_session_token_valid():
    token = sign_session(SECRET, "user-1", 60, now=1_000)

    payload = verify_session(SECRET, token, now=1_030)

    assert payload is not None
    assert payload["uid"] == "user-1"


def test_session_token_expired():
    token = sign_session(SECRET, "user-1", 60, now=1_000)

    assert verify_session(SECRET, token, now=1_061) is None


def test_session_token_tampered():
    token = sign_session(SECRET, "user-1", 60, now=1_000)

    assert verify_session("secret-lain", token, now=1_001) is None
    assert verify_session(SECRET, token + "x", now=1_001) is None


def test_csrf_comparison():
    assert csrf_matches("abc", "abc") is True
    assert csrf_matches("abc", "abd") is False


def test_redact_pii_only():
    data = {"guest_name": "Rina", "guest_phone": "0812", "amount": 450000}

    assert redact(data) == {
        "guest_name": REDACTED,
        "guest_phone": REDACTED,
        "amount": 450000,
    }
    assert redact(None) is None
