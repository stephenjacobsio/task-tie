"""Real MFA integration test. Run against a disposable database only.

After smoke_test.py has created TASKTIE_TEST_EMAIL, run the setup phase, restart
the API (preserving its key volume), then run the verify phase with the same
temporary TASKTIE_MFA_STATE path. The state contains disposable test codes only.
"""
import base64
from copy import copy
import hashlib
import hmac
import http.cookiejar
import json
import os
from pathlib import Path
import struct
import sys
import time
import urllib.request
from smoke_test import Client

PASSWORD = "Disposable-test-password-123"
STATE = None
CREDENTIALS = None


def clone_browser(client):
    """Copy an actual pending cookie to exercise replay after server consumption."""
    clone = Client()
    source = next(h.cookiejar for h in client.opener.handlers if isinstance(h, urllib.request.HTTPCookieProcessor))
    target = next(h.cookiejar for h in clone.opener.handlers if isinstance(h, urllib.request.HTTPCookieProcessor))
    for cookie in source:
        target.set_cookie(copy(cookie))
    clone.token = client.token
    return clone


def code(secret, step):
    secret = base64.b32decode(secret)
    digest = hmac.new(secret, struct.pack(">Q", step), hashlib.sha1).digest()
    start = digest[-1] & 15
    return f"{(struct.unpack('>I', digest[start:start+4])[0] & 0x7fffffff) % 1000000:06d}"


def sign_in():
    client = Client()
    assert client.session() is None
    result = client.call("POST", "/auth/login", CREDENTIALS)
    return client, result


def setup():
    user, result = sign_in()
    assert result["email"] == CREDENTIALS["email"]
    assert user.session()["email"] == CREDENTIALS["email"]
    other, result = sign_in()
    assert result["email"] == CREDENTIALS["email"]
    other.session()
    assert user.call("GET", "/auth/mfa/status") == {"available": True, "enabled": False, "recoveryCodesRemaining": 0}
    user.call("POST", "/auth/mfa/setup", {"password": "bad"}, expected=401)
    user.call("POST", "/auth/mfa/setup", {"password": PASSWORD}, expected=400, csrf=False)
    enrollment = user.call("POST", "/auth/mfa/setup", {"password": PASSWORD})
    secret = enrollment["secret"]
    assert len(secret) == 32 and "otpauth://totp/TaskTie:" in enrollment["uri"]
    step = int(time.time() // 30)
    request = {"password": PASSWORD, "enrollment": enrollment["enrollment"], "code": code(secret, step)}
    # The enrollment is specific to the authenticated browser session.
    other.call("POST", "/auth/mfa/enable", request, expected=400)
    user.call("POST", "/auth/mfa/enable", {**request, "password": "bad"}, expected=401)
    user.call("POST", "/auth/mfa/enable", {**request, "code": "wrong!"}, expected=401)
    result = user.call("POST", "/auth/mfa/enable", request)
    recovery = result["recoveryCodes"]
    assert len(recovery) == len(set(recovery)) == 10
    assert all(len(value) == 32 for value in recovery)
    assert user.session()["email"] == CREDENTIALS["email"]
    assert user.call("GET", "/auth/mfa/status") == {"available": True, "enabled": True, "recoveryCodesRemaining": 10}
    assert other.session() is None
    other.call("GET", "/workspace", expected=401)
    assert len(user.call("GET", "/workspace")["tasks"]) == 4
    STATE.write_text(json.dumps({"secret": secret, "step": step, "codes": recovery}))
    print("MFA setup passed: password, CSRF, session-bound enrollment, QR key, confirmation code, unique recovery codes, old-session revocation, task persistence.")


def verify():
    state = json.loads(STATE.read_text())
    secret, step, recovery = state["secret"], state["step"], state["codes"]
    guest = Client()
    guest.session()
    guest.call("POST", "/auth/mfa/verify", {"code": recovery[0]}, expected=401)
    guest.call("GET", "/auth/mfa/status", expected=401)
    user, result = sign_in()
    assert result == {"requiresTwoFactor": True}
    assert user.session() is None
    user.call("GET", "/workspace", expected=401)
    user.call("POST", "/auth/mfa/verify", {"code": recovery[0]}, expected=400, csrf=False)
    clone = clone_browser(user)
    user.call("POST", "/auth/mfa/verify", {"code": code(secret, step)}, expected=401)
    user.call("POST", "/auth/mfa/verify", {"code": "not-a-code"}, expected=401)
    user.call("POST", "/auth/mfa/verify", {"code": recovery[0]})
    assert user.session()["email"] == CREDENTIALS["email"]
    assert clone.call("POST", "/auth/mfa/verify", {"code": recovery[1]}, expected=401)["code"] == "mfa_expired"
    assert user.call("GET", "/auth/mfa/status")["recoveryCodesRemaining"] == 9
    assert len(user.call("GET", "/workspace")["tasks"]) == 4
    # A second browser can sign in with a fresh TOTP, but a used recovery code
    # is rejected. Choose the next step within the allowed one-step skew.
    second, result = sign_in()
    assert result["requiresTwoFactor"]
    second.call("POST", "/auth/mfa/verify", {"code": recovery[0]}, expected=401)
    fresh_step = max(step + 1, int(time.time() // 30))
    second.call("POST", "/auth/mfa/verify", {"code": code(secret, fresh_step)})
    assert second.session()["email"] == CREDENTIALS["email"]
    second.call("POST", "/auth/mfa/disable", {"password": "bad", "code": recovery[1]}, expected=401)
    second.call("POST", "/auth/mfa/disable", {"password": PASSWORD, "code": code(secret, fresh_step)}, expected=401)
    second.call("POST", "/auth/mfa/disable", {"password": PASSWORD, "code": recovery[1]})
    assert second.session()["email"] == CREDENTIALS["email"]
    assert second.call("GET", "/auth/mfa/status")["enabled"] is False
    assert second.call("GET", "/auth/mfa/status")["recoveryCodesRemaining"] == 0
    assert user.session() is None
    normal, result = sign_in()
    assert result["email"] == CREDENTIALS["email"]
    normal.session()
    # Fresh enrollment, then exercise cancellation and persistent account lockout.
    enrollment = normal.call("POST", "/auth/mfa/setup", {"password": PASSWORD})
    new_recovery = normal.call("POST", "/auth/mfa/enable", {"password": PASSWORD, "enrollment": enrollment["enrollment"],
        "code": code(enrollment["secret"], int(time.time() // 30))})["recoveryCodes"]
    normal.session()
    normal.call("POST", "/auth/logout", expected=204)
    normal.session()
    normal.call("POST", "/auth/login", CREDENTIALS)
    clone = clone_browser(normal)
    normal.call("POST", "/auth/mfa/cancel", {}, expected=204)
    assert clone.call("POST", "/auth/mfa/verify", {"code": new_recovery[0]}, expected=401)["code"] == "mfa_expired"
    normal.call("POST", "/auth/login", CREDENTIALS)
    for _ in range(5):
        normal.call("POST", "/auth/mfa/verify", {"code": "wrong!"}, expected=401)
    normal.call("POST", "/auth/mfa/verify", {"code": "wrong!"}, expected=429)
    normal.call("POST", "/auth/login", CREDENTIALS, expected=429)
    assert normal.session() is None
    print("MFA verification passed after restart: password gate, CSRF, challenge consumption/cancel, TOTP replay rejection, recovery consumption, fresh TOTP, disable, session revocation, account lockout.")


if __name__ == "__main__":
    if os.environ.get("TASKTIE_TEST_DB_DISPOSABLE") != "1":
        raise RuntimeError("MFA tests require a disposable database")
    STATE = Path(os.environ["TASKTIE_MFA_STATE"])
    CREDENTIALS = {"email": os.environ["TASKTIE_TEST_EMAIL"], "password": PASSWORD}
    {"setup": setup, "verify": verify}[sys.argv[1]]()
