import os

os.environ["DB"] = ":memory:"
import server

a = server.app.test_client()
state = a.get("/api/state").json
pid = next(iter(state["projects"]))


def post(route, **data):
    return a.post("/api/v1/" + route, json=dict(project_id=pid, **data))


assert post("save", file="../other.py", code="x").status_code == 400
assert post("connect", host="https://example.org", model="a").status_code == 400
assert post("save", file="a.py", code="hello").status_code == 200
assert post("save", file="a.py", code="clobber").status_code == 409
key = post("token", enable=True).json["token"]
auth = {"Authorization": "Bearer " + key}
assert a.post("/api/v1/run", json={}, headers=auth).status_code == 403
post("token", enable=False)
assert (
    a.post("/api/v1/projects", json={"name": "should fail"}, headers=auth).status_code
    == 403
)
old = a.get_cookie("session")
a.post("/api/auth", json=dict(action="logout"))
a.set_cookie("session", old.value)
assert pid not in a.get("/api/state").json["projects"]
print("Access checks passed")
r = server.execute("""import os,resource
assert set(os.listdir('/sys/class/net'))=={'lo'}
assert not os.path.exists('/workspace/council')
assert os.getuid()==65534
assert resource.getrlimit(resource.RLIMIT_NPROC)==(0,0)
assert resource.getrlimit(resource.RLIMIT_AS)[1]==180000000
assert os.statvfs('/').f_flag & os.ST_RDONLY
print('Container checks passed')""")
print(r)
assert r["status"] == "exited 0"
