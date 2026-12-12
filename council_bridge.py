"""Local MCP stdio bridge for the proposed Council Axum API (legacy MCP)."""

import json, os, re, sys, urllib.request, urllib.error
from urllib.parse import urlparse

BASE = os.getenv("COUNCIL_API_URL", "http://127.0.0.1:8787").rstrip("/")
TOKEN = os.getenv("COUNCIL_API_TOKEN", "")
ID = re.compile(r"^[A-Za-z0-9_-]{1,128}$")
VERSIONS = {"2024-11-05", "2025-03-26", "2025-06-18", "2025-11-25"}


def field(t="string", **kw):
    return {"type": t, **kw}


def schema(props, required):
    return {
        "type": "object",
        "properties": props,
        "required": required,
        "additionalProperties": False,
    }


TOOLS = {
    "council_create_project": (
        "Create a private project. Does not create provider accounts.",
        schema({"name": field(minLength=1, maxLength=200)}, ["name"]),
        "POST",
        "/projects",
    ),
    "council_create_session": (
        "Set project participants and optional leader. Backend validates provider permissions and cost policy.",
        schema(
            {
                "project_id": field(),
                "participants": field("array", items=field(), minItems=1, maxItems=16),
                "leader": field(),
            },
            ["project_id", "participants"],
        ),
        "POST",
        "/sessions",
    ),
    "council_submit_task": (
        "Submit a goal with zero incremental spend requested; backend must enforce it. No external actions are authorized by this tool.",
        schema(
            {
                "project_id": field(),
                "session_id": field(),
                "goal": field(minLength=1, maxLength=20000),
                "acceptance_criteria": field("array", items=field(), maxItems=30),
            },
            ["project_id", "session_id", "goal", "acceptance_criteria"],
        ),
        "POST",
        "/tasks",
    ),
    "council_read_evidence": (
        "Read evidence and artifact metadata for a task.",
        schema({"task_id": field()}, ["task_id"]),
        "GET",
        "/tasks/{task_id}/evidence",
    ),
    "council_cancel_task": (
        "Request cancellation of a task.",
        schema({"task_id": field()}, ["task_id"]),
        "POST",
        "/tasks/{task_id}/cancel",
    ),
    "council_resume_task": (
        "Request resumption under the existing backend policy and budget.",
        schema({"task_id": field()}, ["task_id"]),
        "POST",
        "/tasks/{task_id}/resume",
    ),
}


def validate(value, s):
    t = s["type"]
    good = {
        "object": isinstance(value, dict),
        "array": isinstance(value, list),
        "string": isinstance(value, str),
    }.get(t, False)
    if not good:
        raise ValueError("Invalid argument type")
    if t == "object":
        if set(value) - set(s["properties"]) or set(s["required"]) - set(value):
            raise ValueError("Unknown or missing arguments")
        for k, v in value.items():
            validate(v, s["properties"][k])
    if t == "array":
        if not s.get("minItems", 0) <= len(value) <= s.get("maxItems", 100):
            raise ValueError("Invalid array length")
        for v in value:
            validate(v, s["items"])
    if t == "string" and not s.get("minLength", 0) <= len(value) <= s.get(
        "maxLength", 10000
    ):
        raise ValueError("Invalid string length")


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **kw):
        return None


def call(name, args):
    if name not in TOOLS:
        raise ValueError("Unknown tool")
    _, s, method, path = TOOLS[name]
    validate(args, s)
    for k in ("task_id", "project_id", "session_id"):
        if k in args and not ID.fullmatch(args[k]):
            raise ValueError("Invalid identifier")
    payload = dict(args)
    if "{task_id}" in path:
        path = path.format(task_id=payload.pop("task_id"))
    if name in ("council_create_session", "council_submit_task"):
        payload["policy"] = {
            "incremental_budget_minor": 0,
            "allow_metered_fallback": False,
            "external_actions": "approval_required",
        }
    u = urlparse(BASE)
    if (
        u.scheme != "http"
        or u.hostname not in ("localhost", "127.0.0.1", "::1")
        or u.username
        or u.password
        or u.query
        or u.fragment
        or u.path not in ("", "/")
    ):
        raise ValueError("Only a loopback HTTP API is supported")
    if not TOKEN:
        raise ValueError("COUNCIL_API_TOKEN is required")
    req = urllib.request.Request(
        BASE + "/api/v1" + path,
        data=json.dumps(payload).encode() if method == "POST" else None,
        method=method,
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "Authorization": "Bearer " + TOKEN,
        },
    )
    try:
        with urllib.request.build_opener(NoRedirect()).open(req, timeout=15) as r:
            raw = r.read(1024 * 1024 + 1)
            if len(raw) > 1024 * 1024:
                raise ValueError("Response exceeds size limit")
            return json.loads(raw)
    except urllib.error.HTTPError as e:
        raise ValueError(
            f"Council API returned HTTP {e.code}; check the backend before retrying"
        ) from None
    except (urllib.error.URLError, TimeoutError):
        raise ValueError(
            "Council API unavailable; outcome of a submitted mutation may be unknown"
        ) from None


def handle(msg):
    if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0" or "method" not in msg:
        return {
            "jsonrpc": "2.0",
            "id": None,
            "error": {"code": -32600, "message": "Invalid request"},
        }
    if "id" not in msg:
        return None
    rid = msg["id"]
    p = msg.get("params", {})
    m = msg["method"]

    def ok(v):
        return {"jsonrpc": "2.0", "id": rid, "result": v}

    def err(c, t):
        return {"jsonrpc": "2.0", "id": rid, "error": {"code": c, "message": t}}

    if not isinstance(p, dict):
        return err(-32602, "Invalid params")
    if m == "initialize":
        return ok(
            {
                "protocolVersion": (
                    p.get("protocolVersion")
                    if p.get("protocolVersion") in VERSIONS
                    else "2025-11-25"
                ),
                "capabilities": {"tools": {}},
                "serverInfo": {
                    "name": "universal-ai-council-bridge",
                    "version": "0.1.0",
                },
            }
        )
    if m == "ping":
        return ok({})
    if m == "tools/list":
        return ok(
            {
                "tools": [
                    {
                        "name": k,
                        "description": v[0],
                        "inputSchema": v[1],
                        "annotations": {"readOnlyHint": v[2] == "GET"},
                    }
                    for k, v in TOOLS.items()
                ]
            }
        )
    if m == "tools/call":
        try:
            result = call(p.get("name"), p.get("arguments", {}))
            return ok(
                {
                    "content": [
                        {"type": "text", "text": json.dumps(result, ensure_ascii=False)}
                    ]
                }
            )
        except (ValueError, TypeError) as e:
            return ok({"isError": True, "content": [{"type": "text", "text": str(e)}]})
        except Exception:
            return ok(
                {
                    "isError": True,
                    "content": [
                        {
                            "type": "text",
                            "text": "Bridge error; inspect backend before retrying",
                        }
                    ],
                }
            )
    return err(-32601, "Method not found")


def main():
    for line in sys.stdin:
        try:
            msg = json.loads(line)
            out = handle(msg)
        except Exception:
            out = {
                "jsonrpc": "2.0",
                "id": None,
                "error": {"code": -32700, "message": "Invalid message"},
            }
        if out is not None:
            print(json.dumps(out, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
