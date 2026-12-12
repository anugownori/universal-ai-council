import time, requests, re, json

a = requests.Session()
url = "http://127.0.0.1:3000/api/"


def state():
    return a.get(url + "state").json()


pid = next(iter(state()["projects"]))
for mode in ["Quick", "Council"]:
    start = time.monotonic()
    goal = "What is 13 times 7? Give one sentence."
    r = a.post(
        url + "v1/tasks",
        json=dict(project_id=pid, mode=mode, goal=goal, leader="Embedded/qwen"),
    )
    r.raise_for_status()
    i = r.json()["task_id"]
    for _ in range(200):
        t = state()["projects"][pid]["tasks"][i]
        if t["status"] != "running":
            break
        time.sleep(1)
    answer = next(
        (
            v["text"]
            for v in t["results"].values()
            if v["role"] in ["Synthesis", "Answer"]
        ),
        "",
    )
    print(
        json.dumps(
            dict(
                mode=mode,
                status=t["status"],
                wall_seconds=round(time.monotonic() - start, 1),
                calls=len(t["results"]),
                output_tokens=sum(v["tokens"] for v in t["results"].values()),
                contains_expected_number=bool(re.search(r"\b91\b", answer)),
                answer=answer,
            )
        ),
        flush=True,
    )
