import requests, time

a = requests.Session()
import os

url = os.getenv("URL", "http://127.0.0.1:3000") + "/api/"
state = lambda: a.get(url + "state").json()
s = state()
pid = next(iter(s["projects"]))


def post(action, **kw):
    r = a.post(url + "v1/" + action, json=dict(project_id=pid, **kw))
    r.raise_for_status()
    return r.json()


def build(goal):
    i = (
        post("tasks", repair="bad.py")["task_id"]
        if not goal
        else post("tasks", mode="Builder", participants=["Embedded/qwen"], goal=goal)[
            "task_id"
        ]
    )
    for _ in range(150):
        p = state()["projects"][pid]
        if p["tasks"][i]["status"] != "running":
            break
        time.sleep(1)
    print(p["tasks"][i])
    file = i + ".py"
    code = p["files"][file]
    print(code)
    if not goal:
        assert "assert add(2,3)==5" in code
    result = post("run", file=file, base=code, code=code)
    print(result)
    assert result["status"] == "exited 0"


build(
    "Write Python code defining add(a,b) returning a+b. Include assert add(2,3)==5 and print(add(2,3))."
)
bad = "def add(a,b): return a-b\nassert add(2,3)==5"
assert post("run", file="bad.py", code=bad)["status"] == "failed"
build(None)
