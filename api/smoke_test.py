"""Exercise the running HTTP API against a disposable development database."""
import json
import os
import urllib.error
import urllib.request
import uuid

BASE = os.environ.get('TASKTIE_API', 'http://localhost:5030/api')

def call(method, path, body=None, expected=200):
    req = urllib.request.Request(BASE + path, data=json.dumps(body).encode() if body is not None else None,
                                 headers={'Content-Type': 'application/json'}, method=method)
    try:
        response = urllib.request.urlopen(req, timeout=10)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        assert response.status == expected, (method, path, response.status, response.read().decode())
        content = response.read()
        return json.loads(content) if content else None

def run():
    assert call('GET', '/health')['status'] == 'healthy'
    name = 'Smoke test ' + uuid.uuid4().hex[:8]
    project = call('POST', '/projects', {'name': name, 'color': 'blue'}, 201)
    pid = project['id']
    tid = None
    try:
        call('POST', '/projects', {'name': name.upper(), 'color': 'blue'}, 409)
        call('POST', '/tasks', {'title': ' ', 'priority': 'none'}, 400)
        project = call('PUT', '/projects/' + pid, {'name': name + ' renamed', 'color': 'green'})
        assert project['color'] == 'green'
        task = {'title': 'Test task', 'notes': 'Test details', 'projectId': pid, 'due': '2026-12-25', 'priority': 'high', 'completed': False}
        created = call('POST', '/tasks', task, 201)
        tid = created['id']
        assert created['projectId'] == pid and created['due'] == '2026-12-25'
        task['title'] = 'Updated task'
        task['completed'] = True
        assert call('PUT', '/tasks/' + tid, task)['completed'] is True
        task['completed'] = False
        assert call('PUT', '/tasks/' + tid, task)['completed'] is False
        call('DELETE', '/projects/' + pid, expected=204)
        pid = None
        actual = next(t for t in call('GET', '/workspace')['tasks'] if t['id'] == tid)
        assert actual['projectId'] is None and actual['title'] == 'Updated task'
        call('DELETE', '/tasks/' + tid, expected=204)
        tid = None
        assert all(t['id'] != created['id'] for t in call('GET', '/workspace')['tasks'])
    finally:
        if tid: call('DELETE', '/tasks/' + tid, expected=204)
        if pid: call('DELETE', '/projects/' + pid, expected=204)
    print('API smoke test passed: project CRUD, uniqueness, task validation, task CRUD/completion, Inbox reassignment.')

if __name__ == '__main__': run()
