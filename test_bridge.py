import unittest, threading, json, subprocess, sys, os
from http.server import BaseHTTPRequestHandler, HTTPServer
import council_bridge as b


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        assert self.headers["Authorization"] == "Bearer test-token"
        out = json.dumps({"path": self.path, "received": body}).encode()
        self.send_response(200)
        self.end_headers()
        self.wfile.write(out)

    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'{"evidence":[]}')

    def log_message(self, *a):
        pass


class Test(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.s = HTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=cls.s.serve_forever, daemon=True).start()
        b.BASE = f"http://127.0.0.1:{cls.s.server_port}"
        b.TOKEN = "test-token"

    @classmethod
    def tearDownClass(cls):
        cls.s.shutdown()
        cls.s.server_close()

    def test_initialize(self):
        self.assertEqual(
            b.handle(
                {
                    "jsonrpc": "2.0",
                    "id": 1,
                    "method": "initialize",
                    "params": {"protocolVersion": "2025-11-25"},
                }
            )["result"]["protocolVersion"],
            "2025-11-25",
        )

    def test_tools(self):
        self.assertEqual(
            len(
                b.handle({"jsonrpc": "2.0", "id": 1, "method": "tools/list"})["result"][
                    "tools"
                ]
            ),
            6,
        )

    def test_task_budget(self):
        r = b.call(
            "council_submit_task",
            {
                "project_id": "p1",
                "session_id": "s1",
                "goal": "build",
                "acceptance_criteria": [],
            },
        )
        self.assertEqual(r["received"]["policy"]["incremental_budget_minor"], 0)
        self.assertFalse(r["received"]["policy"]["allow_metered_fallback"])

    def test_evidence(self):
        self.assertEqual(
            b.call("council_read_evidence", {"task_id": "t1"}), {"evidence": []}
        )

    def test_bad_id(self):
        with self.assertRaises(ValueError):
            b.call("council_cancel_task", {"task_id": "../secret"})

    def test_extra_args(self):
        with self.assertRaises(ValueError):
            b.call("council_create_project", {"name": "a", "budget": 100})

    def test_no_approval_tool(self):
        self.assertNotIn("council_approve_action", b.TOOLS)

    def test_stdio(self):
        msg = {"jsonrpc": "2.0", "id": 7, "method": "tools/list"}
        p = subprocess.run(
            [sys.executable, "council_bridge.py"],
            input=json.dumps(msg) + "\n",
            text=True,
            capture_output=True,
            check=True,
        )
        self.assertEqual(json.loads(p.stdout)["id"], 7)


if __name__ == "__main__":
    unittest.main()
