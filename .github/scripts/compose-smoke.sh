#!/usr/bin/env bash
# Disposable database only, using the same image-install Compose file as users.
set -euo pipefail
cd "$(dirname "$0")/../.."
export POSTGRES_PASSWORD=test-only
export TASKTIE_PORT=18080
export TASKTIE_API=http://localhost:$TASKTIE_PORT/api
export TASKTIE_TEST_DB_DISPOSABLE=1 TASKTIE_TEST_DEMO=1
export TASKTIE_TEST_EMAIL=compose-smoke@example.invalid
override=$(mktemp)
cat > "$override" <<'YAML'
services:
  tasktie:
    environment:
      Registration__PublicDemo: "true"
      Registration__MaxAccounts: "2"
YAML
compose=(docker compose --project-name "tasktie-ci-${RANDOM}" -f compose.yaml -f "$override")
cleanup() {
  "${compose[@]}" logs || true
  "${compose[@]}" down --volumes || true
  rm -f "$override"
}
trap cleanup EXIT
wait_for_api() {
  curl --retry 45 --retry-delay 1 --retry-all-errors --retry-max-time 90 --max-time 5 --fail --silent --show-error "$TASKTIE_API/health"
}
"${compose[@]}" config -q
"${compose[@]}" up -d --wait --wait-timeout 120
wait_for_api
# Test the actual built SPA, its linked assets, and the release version.
python3 - <<'PY'
import json, os, re, urllib.request, urllib.error
base = "http://localhost:" + os.environ["TASKTIE_PORT"]
with urllib.request.urlopen(base) as response:
    body = response.read().decode()
assert 'id="root"' in body
assets = re.findall(r'(?:src|href)="(/assets/[^"]+)"', body)
assert assets, "The packaged frontend is missing its assets"
for path in assets:
    with urllib.request.urlopen(base + path) as response:
        assert response.status == 200 and response.read()
with urllib.request.urlopen(base + "/api/health") as response:
    health = json.load(response)
assert health["version"] == os.environ["APP_VERSION"], health
try:
    urllib.request.urlopen(base + "/api/nonexistent")
except urllib.error.HTTPError as error:
    assert error.code == 404
else:
    raise AssertionError("Unknown API route must not serve SPA HTML")
PY
python3 api/smoke_test.py
"${compose[@]}" restart tasktie
wait_for_api
PYTHONPATH=api python3 - <<'PY'
import os
from smoke_test import Client
client = Client()
assert client.session() is None
client.call("POST", "/auth/login", {
    "email": os.environ["TASKTIE_TEST_EMAIL"],
    "password": "Disposable-test-password-123",
})
assert client.session()["email"] == os.environ["TASKTIE_TEST_EMAIL"]
assert len(client.call("GET", "/workspace")["tasks"]) == 4
print("Verified account and tasks persist after application restart.")
PY

# Verify enrollment survives a real application restart, including its protected
# seed. Recovery state is test-only, private and removed by the existing cleanup trap.
export TASKTIE_MFA_STATE=$(mktemp)
trap 'rm -f "$TASKTIE_MFA_STATE"; cleanup' EXIT
python3 api/mfa_smoke_test.py setup
"${compose[@]}" exec -T database psql -U tasktie -d tasktie -Atc \
  'SELECT "MfaProtectedSecret" LIKE '\''dp:%'\'' AND cardinality("RecoveryCodeHashes") = 10 FROM "Accounts" WHERE "MfaProtectedSecret" IS NOT NULL' | grep -qx t
"${compose[@]}" restart tasktie
wait_for_api
python3 api/mfa_smoke_test.py verify
