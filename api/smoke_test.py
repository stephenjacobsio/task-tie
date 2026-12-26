"""Run only against a disposable local PostgreSQL database."""
import http.cookiejar
import json
import os
import urllib.error
import urllib.request
import uuid

BASE = os.environ.get("TASKTIE_API", "http://localhost:5030/api")


class Client:
    def __init__(self):
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
        self.token = None

    def call(self, method, path, body=None, expected=200, csrf=True):
        headers = {"Content-Type": "application/json"}
        if csrf and self.token and method != "GET":
            headers["X-CSRF-TOKEN"] = self.token
        request = urllib.request.Request(BASE + path, data=json.dumps(body).encode() if body is not None else None,
                                         headers=headers, method=method)
        try:
            response = self.opener.open(request, timeout=10)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            content = response.read()
            assert response.status == expected, (method, path, response.status, content.decode())
            return json.loads(content) if content else None

    def session(self):
        session = self.call("GET", "/auth/session")
        self.token = session["csrfToken"]
        return session["user"]


def run():
    if os.environ.get("TASKTIE_TEST_DB_DISPOSABLE") != "1":
        raise RuntimeError("Use a disposable database and set TASKTIE_TEST_DB_DISPOSABLE=1.")
    a, b, guest = Client(), Client(), Client()
    assert a.call("GET", "/health")["status"] == "healthy"
    assert a.session() is None
    a.call("GET", "/workspace", expected=401)
    credentials = {"email": f"smoke-{uuid.uuid4().hex}@example.invalid", "password": "Disposable-test-password-123"}
    a.call("POST", "/auth/register", credentials, expected=400, csrf=False)
    a.call("POST", "/auth/register", credentials)
    assert a.session()["email"] == credentials["email"]
    b.session()
    b.call("POST", "/auth/register", {**credentials, "email": credentials["email"].upper()}, expected=400)
    credentials_b = {**credentials, "email": f"smoke-{uuid.uuid4().hex}@example.invalid"}
    b.call("POST", "/auth/register", credentials_b)
    assert b.session()["email"] == credentials_b["email"]
    assert a.call("GET", "/workspace") == {"projects": [], "tasks": []}
    assert b.call("GET", "/workspace") == {"projects": [], "tasks": []}
    project_input = {"name": "Smoke project", "color": "blue"}
    a.call("POST", "/projects", project_input, expected=400, csrf=False)
    project = a.call("POST", "/projects", project_input, expected=201)
    pid = project["id"]
    b.call("POST", "/projects", project_input, expected=201)
    a.call("POST", "/projects", {**project_input, "name": "SMOKE PROJECT"}, expected=409)
    b.call("PUT", "/projects/" + pid, project_input, expected=404)
    b.call("DELETE", "/projects/" + pid, expected=404)
    a.call("PUT", "/projects/" + pid, {**project_input, "name": "Renamed", "color": "green"})
    task = {"title": "Test task", "notes": "Test details", "projectId": pid,
            "due": "2026-12-25", "priority": "high", "completed": False}
    a.call("POST", "/tasks", {**task, "title": " "}, expected=400)
    b.call("POST", "/tasks", task, expected=400)
    created = a.call("POST", "/tasks", task, expected=201)
    tid = created["id"]
    assert created["projectId"] == pid and created["due"] == "2026-12-25"
    b.call("PUT", "/tasks/" + tid, {**task, "projectId": None}, expected=404)
    b.call("DELETE", "/tasks/" + tid, expected=404)
    a.call("PUT", "/tasks/" + tid, {**task, "completed": True})
    a.call("PUT", "/tasks/" + tid, task)
    a.call("DELETE", "/projects/" + pid, expected=204)
    assert a.call("GET", "/workspace")["tasks"][0]["projectId"] is None
    a.call("DELETE", "/tasks/" + tid, expected=204)
    done = {**task, "projectId": None, "completed": True}
    a.call("POST", "/tasks", done, expected=201)
    a.call("POST", "/tasks", {**done, "completed": False}, expected=201)
    b.call("POST", "/tasks", done, expected=201)
    assert a.call("DELETE", "/tasks/completed")["deletedCount"] == 1
    assert len(a.call("GET", "/workspace")["tasks"]) == 1
    assert len(b.call("GET", "/workspace")["tasks"]) == 1
    assert b.call("GET", "/workspace")["tasks"][0]["completed"]
    assert a.call("DELETE", "/tasks/completed")["deletedCount"] == 0
    a.call("POST", "/auth/logout", expected=204)
    assert a.session() is None
    a.call("GET", "/workspace", expected=401)
    wrong = a.call("POST", "/auth/login", {**credentials, "password": "incorrect"}, expected=401)
    guest.session()
    missing = guest.call("POST", "/auth/login", {"email": "missing@example.invalid", "password": "incorrect"}, expected=401)
    assert wrong == missing
    a.call("POST", "/auth/login", {**credentials, "email": credentials["email"].upper()})
    assert a.session()["email"] == credentials["email"]
    assert len(a.call("GET", "/workspace")["tasks"]) == 1
    print("API smoke passed: account registration, unique email, CSRF, login/logout, persistence, generic errors, owner-scoped task/project operations and bulk clearing.")


if __name__ == "__main__":
    run()
