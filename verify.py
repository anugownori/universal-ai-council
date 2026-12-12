import os, tempfile, time

os.environ["DB"] = tempfile.mktemp()
import server

a = server.app.test_client()


def state():
    return a.get("/api/state").json


def post(path, **kw):
    r = a.post("/api/v1/" + path, json=kw)
    assert r.status_code == 200, (path, r.status_code)
    return r.json


s = state()
creds = dict(name="alice", password="Very long pass phrase")
assert a.post("/api/auth", json=dict(action="register", **creds)).status_code == 200
p = post("projects", name="Tests")["project_id"]
opts = dict(project_id=p)
sid = post("sessions", participants=list(s["models"]), **opts)["session_id"]


def task():
    return state()["projects"][p]["tasks"][i]


i = post(
    "tasks", session_id=sid, goal="What is 13 times 7? Give one sentence.", **opts
)["task_id"]
assert (
    server.app.test_client().get("/api/v1/tasks/" + i + "/evidence").status_code == 401
)
post("tasks/" + i + "/cancel")
assert task()["status"] == "cancelled"
post("tasks/" + i + "/resume")
for _ in range(180):
    if task()["status"] != "running":
        break
    time.sleep(1)
print(task())
assert len(task()["results"]) == 5
for code in ["assert 1==2", 'assert 1==1;print("ok")']:
    r = post(
        "run",
        file="main.py",
        code=code,
        base=state()["projects"][p]["files"].get("main.py"),
        **opts
    )
    print(r)
    assert r["status"] == ("failed" if "2" in code else "exited 0")
assert a.post("/api/v1/export", json=opts).data.startswith(b"PK")
a.post("/api/auth", json=dict(action="logout"))
state()
assert a.get("/api/v1/tasks/" + i + "/evidence").status_code == 404
assert a.post("/api/auth", json=dict(action="login", **creds)).status_code == 200
assert task()["status"] == "complete"
print("PASS")
