"""Run only against a disposable local PostgreSQL database."""
from datetime import date, timedelta
import http.cookiejar
import json
import os
from pathlib import Path
import subprocess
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
    credentials = {"email": os.environ.get("TASKTIE_TEST_EMAIL", f"smoke-{uuid.uuid4().hex}@example.invalid"), "password": "Disposable-test-password-123"}
    a.call("POST", "/auth/register", credentials, expected=400, csrf=False)
    a.call("POST", "/auth/register", credentials)
    assert a.session()["email"] == credentials["email"]
    b.session()
    b.call("POST", "/auth/register", {**credentials, "email": credentials["email"].upper()}, expected=400)
    credentials_b = {**credentials, "email": f"smoke-{uuid.uuid4().hex}@example.invalid"}
    b.call("POST", "/auth/register", credentials_b)
    assert b.session()["email"] == credentials_b["email"]
    if os.environ.get("TASKTIE_TEST_DEMO") == "1":
        assert guest.call("GET", "/auth/session")["publicDemo"]
        guest.session()
        guest.call("POST", "/auth/register", {**credentials, "email": "over-limit@example.invalid"}, expected=429)
    assert a.call("GET", "/workspace") == {"projects": [], "tasks": [], "tags": [], "sections": []}
    assert b.call("GET", "/workspace") == {"projects": [], "tasks": [], "tags": [], "sections": []}
    project_input = {"name": "Smoke project", "color": "blue"}
    a.call("POST", "/projects", project_input, expected=400, csrf=False)
    project = a.call("POST", "/projects", project_input, expected=201)
    pid = project["id"]
    assert project["isFavorite"] is False
    a.call("PUT", "/projects/"+pid+"/favorite", {}, expected=400)
    a.call("PUT", "/projects/"+pid+"/favorite", {"isFavorite":True}, expected=400, csrf=False)
    b.call("PUT", "/projects/"+pid+"/favorite", {"isFavorite":True}, expected=404)
    a.call("PUT", "/projects/"+pid+"/favorite", {"isFavorite":True}, expected=204)
    a.call("PUT", "/projects/"+pid+"/favorite", {"isFavorite":True}, expected=204)
    assert a.call("GET", "/workspace")["projects"][0]["isFavorite"] is True
    b.call("POST", "/projects", project_input, expected=201)
    a.call("POST", "/projects", {**project_input, "name": "SMOKE PROJECT"}, expected=409)
    empty_project = a.call("POST", "/projects", {"name":"Empty","color":"green"}, expected=201)
    a.call("DELETE", "/projects/" + empty_project["id"], expected=204)
    assert all(p["id"] != empty_project["id"] for p in a.call("GET", "/workspace")["projects"])
    b.call("PUT", "/projects/" + pid, project_input, expected=404)
    b.call("DELETE", "/projects/" + pid, expected=404)
    renamed = a.call("PUT", "/projects/" + pid, {**project_input, "name": "Renamed", "color": "green"})
    assert renamed["isFavorite"] is True
    a.call("PUT", "/projects/"+pid+"/favorite", {"isFavorite":False}, expected=204)
    assert a.call("GET", "/workspace")["projects"][0]["isFavorite"] is False
    a.call("PUT", "/projects/"+pid+"/favorite", {"isFavorite":True}, expected=204)
    task = {"title": "Test task", "notes": "Test details", "projectId": pid,
            "due": "2026-12-25", "priority": "high", "completed": False}
    a.call("POST", "/tasks", {**task, "title": " "}, expected=400)
    b.call("POST", "/tasks", task, expected=400)
    section = a.call("POST", "/sections", {"name": "To Do", "projectId": pid}, expected=201)
    sid = section["id"]
    a.call("POST", "/sections", {"name": "to do", "projectId": pid}, expected=409)
    b.call("POST", "/sections", {"name": "Other", "projectId": pid}, expected=404)
    b.call("PUT", "/sections/" + sid, {"name": "Other", "projectId": pid}, expected=404)
    b.call("DELETE", "/sections/" + sid, expected=404)
    a.call("POST", "/tasks", {**task, "projectId": None, "sectionId": sid}, expected=400)
    grouped = a.call("POST", "/tasks", {**task, "sectionId": sid}, expected=201)
    assert grouped["sectionId"] == sid
    a.call("PUT", "/sections/" + sid, {"name": "Renamed section", "projectId": pid})
    assert a.call("GET", "/workspace")["sections"][0]["name"] == "Renamed section"
    a.call("DELETE", "/sections/" + sid, expected=204)
    assert next(t for t in a.call("GET", "/workspace")["tasks"] if t["id"] == grouped["id"])["sectionId"] is None
    a.call("DELETE", "/tasks/" + grouped["id"], expected=204)
    created = a.call("POST", "/tasks", task, expected=201)
    tid = created["id"]
    assert created["projectId"] == pid and created["due"] == "2026-12-25"
    b.call("PUT", "/tasks/" + tid, {**task, "projectId": None}, expected=404)
    b.call("DELETE", "/tasks/" + tid, expected=404)
    a.call("PUT", "/tasks/" + tid, {**task, "completed": True})
    a.call("PUT", "/tasks/" + tid, task)
    last_section = a.call("POST", "/sections", {"name":"Last section","projectId":pid}, expected=201)
    a.call("PUT", "/tasks/" + tid, {**task, "sectionId": last_section["id"]})
    a.call("DELETE", "/projects/" + pid, expected=204)
    deleted_project_workspace = a.call("GET", "/workspace")
    assert deleted_project_workspace["tasks"][0]["projectId"] is None
    assert deleted_project_workspace["tasks"][0]["sectionId"] is None
    assert deleted_project_workspace["sections"] == []
    assert deleted_project_workspace["projects"] == []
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
    tag = a.call("POST", "/tags", {"name":"Test tag"}, expected=201)
    other_tag = b.call("POST", "/tags", {"name":"Test tag"}, expected=201)
    assert tag["isFavorite"] is False
    b.call("PUT", "/tags/"+tag["id"]+"/favorite", {"isFavorite":True}, expected=404)
    a.call("PUT", "/tags/"+tag["id"]+"/favorite", {"isFavorite":True}, expected=204)
    assert a.call("GET", "/workspace")["tags"][0]["isFavorite"] is True
    assert b.call("GET", "/workspace")["tags"][0]["isFavorite"] is False
    a.call("POST", "/tags", {"name":" TEST TAG "}, expected=409)
    b.call("DELETE", "/tags/" + tag["id"], expected=404)
    b.call("PUT", "/tags/" + tag["id"], {"name":"Changed"}, expected=404)
    renamed_tag = a.call("PUT", "/tags/" + tag["id"], {"name":"Renamed"})
    assert renamed_tag["isFavorite"] is True
    a.call("PUT", "/tags/"+tag["id"]+"/favorite", {"isFavorite":False}, expected=204)
    assert a.call("GET", "/workspace")["tags"][0]["isFavorite"] is False
    a.call("PUT", "/tags/"+tag["id"]+"/favorite", {"isFavorite":True}, expected=204)
    a.call("POST", "/tasks", {**done, "tagIds":[other_tag["id"]]}, expected=400)
    today = date.today()
    recurring_project = a.call("POST", "/projects", {"name":"Recurring tasks","color":"purple"}, expected=201)
    a.call("PUT", "/projects/"+recurring_project["id"]+"/favorite", {"isFavorite":True}, expected=204)
    recurring = {**done, "projectId":recurring_project["id"], "completed":False, "tagIds":[tag["id"]], "recurrence":"weekly", "due":str(today-timedelta(days=8))}
    a.call("POST", "/tasks", {**recurring,"due":None}, expected=400)
    repeated = a.call("POST", "/tasks", recurring, expected=201)
    assert repeated["tagIds"] == [tag["id"]]
    rid = repeated["id"]
    # Month-end clamps to the final day in the next month.
    jan31 = date(today.year + 1, 1, 31)
    monthly = a.call("POST", "/tasks", {**recurring,"recurrence":"monthly","due":str(jan31)}, expected=201)
    feb_last = date(jan31.year,3,1)-timedelta(days=1)
    daily = a.call("POST", "/tasks", {**recurring,"recurrence":"daily","due":str(today-timedelta(days=45))}, expected=201)
    before = a.call("GET", "/workspace")["tasks"]
    completion = {"expectedDue": repeated["due"], "today":str(today)}
    b.call("POST", "/tasks/" + rid + "/complete", completion, expected=404)
    next_task = a.call("POST", "/tasks/" + rid + "/complete", completion)
    assert next_task["due"] == str(today+timedelta(days=6)) and not next_task["completed"] and next_task["tagIds"] == [tag["id"]]
    assert a.call("POST", "/tasks/" + rid + "/complete", completion)["due"] == next_task["due"]
    assert a.call("POST", "/tasks/" + monthly["id"] + "/complete", {"expectedDue":str(jan31),"today":str(today)})["due"] == str(feb_last)
    assert a.call("POST", "/tasks/" + daily["id"] + "/complete", {"expectedDue":daily["due"],"today":str(today)})["due"] == str(today+timedelta(days=1))
    after = a.call("GET", "/workspace")["tasks"]
    reloaded = a.call("GET", "/workspace")["tasks"]
    expected = {repeated["id"]:str(today+timedelta(days=6)), monthly["id"]:str(feb_last), daily["id"]:str(today+timedelta(days=1))}
    # Cross-layer verification uses the real API response, not fabricated fixtures.
    # Run the exact React Calendar grouping/date grid against it in two time zones.
    verification = {"before":before,"after":after,"reloaded":reloaded,"expected":expected}
    for timezone in ("America/Los_Angeles", "Pacific/Auckland"):
        subprocess.run(["node", str(Path(__file__).with_name("calendar_check.mjs"))],
                       input=json.dumps(verification), text=True, check=True, env={**os.environ,"TZ":timezone})
    assert a.call("DELETE", "/tasks/completed")["deletedCount"] == 0
    a.call("DELETE", "/tags/" + tag["id"], expected=204)
    assert all(not t["tagIds"] for t in a.call("GET", "/workspace")["tasks"])
    assert a.call("GET", "/workspace")["tags"] == []
    assert len(a.call("GET", "/workspace")["tasks"]) == 4
    assert b.call("GET", "/workspace")["tags"] == [other_tag]
    a.call("POST", "/auth/logout", expected=204)
    assert a.session() is None
    a.call("GET", "/workspace", expected=401)
    wrong = a.call("POST", "/auth/login", {**credentials, "password": "incorrect"}, expected=401)
    guest.session()
    missing = guest.call("POST", "/auth/login", {"email": "missing@example.invalid", "password": "incorrect"}, expected=401)
    assert wrong == missing
    a.call("POST", "/auth/login", {**credentials, "email": credentials["email"].upper()})
    assert a.session()["email"] == credentials["email"]
    assert len(a.call("GET", "/workspace")["tasks"]) == 4
    assert a.call("GET", "/workspace")["projects"][0]["isFavorite"] is True
    print("API smoke passed: favorites (pin/unpin, isolation, rename, deletion, persistence), account registration, unique email, CSRF, login/logout, persistence, generic errors, owner-scoped task/project/tag/section operations, project deletion, recurrence (daily/weekly/monthly, skip overdue, retry), tag relationship deletion, and bulk clearing.")


if __name__ == "__main__":
    run()
