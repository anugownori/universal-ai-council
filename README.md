# Universal AI Council • local preview

A working development release for one trusted operator. Use the owner-only Cloud preview while its host is running. Both models run on that computer. A local install keeps inference on your own machine. No external account or API key is required.

## First session

1. Click Guest workspace and register with a username and password of at least ten characters. Registering preserves this browser's guest work. Signing into a different workspace does not merge it.
2. Create a project. Save short approved constraints in Shared memory. Changing it invalidates older context for subsequent calls.
3. Ask a question in Council mode. Open Discussion for raw proposals, peer critiques and synthesis. Activity shows owners and request timing. Click a member's menu to send a direct request or appoint the next leader. Use Evidence for the task record.
4. Try Builder with a short Python function and explicit assertions. Inspect Files, then approve Run Python. Failed runs offer Generate repair. Review and run the new file separately. Test history retains the executed snapshot. Versions restores earlier saved code. Export downloads project files and passport.json with messages and evidence, which may contain sensitive material.
5. Quick uses one participant. Smart requests two proposals and one review. Council uses up to four participants and a single round of reviews. Private uses the same local-only policy. Builder requests a single Python program. The small models can repeat, truncate or misunderstand instructions. Review all output.

## Reproduce on Linux

Tested on Python 3.12 and Node 24 with rootless Docker. Run commands inside the extracted source directory. The source excludes databases, secrets, container images, model weights and installed packages. Downloading dependencies requires network access. Check disk capacity and model terms first.

```sh
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
npm ci
sh weights.sh
docker pull python:3.12-alpine
npm run models
```

Wait for ready, then use another terminal in this folder.

```sh
PORT=3000 .venv/bin/python server.py
```

Open http://127.0.0.1:3000. The server defaults to port 8787 without PORT. Use SECURE=1 behind HTTPS. DB selects a database filename. Back up this file privately. The owner preview uses live.db. Stop both processes to shut down. Keep one server process per database. For the source download route, put a copy of the release archive beside server.py named council.zip.

The optional model worker serializes CPU inference for two GGUFs. Qwen2.5-0.5B-Instruct and SmolLM2-360M-Instruct are Apache-2.0 models. See the exact Hugging Face repositories and filenames in weights.sh. The hashes identify the downloads tested here. The Node binding node-llama-cpp uses MIT licensing. Inter and Lucide notices accompany the frontend. The uploaded legacy stdio bridge and tests are included with formatting changes.

Without the bundled worker, start a trusted offline Ollama or LM Studio server on this host and use Connected AIs → Discover models. The adapters use loopback OpenAI-compatible endpoints on ports 11434 and 1234. They have not been tested against actual Ollama or LM Studio installations. Never attach a remote proxy or a service backed by paid inference. The app cannot inspect an operator's upstream billing. It contains no paid fallback. The two embedded models use the same inference host.

## MCP

Issue a revocable token under MCP integrations. Set COUNCIL_API_TOKEN in a trusted local MCP client's private environment and COUNCIL_API_URL to http://127.0.0.1:3000. Launch python3 council_bridge.py over stdio. Use participant IDs Embedded/qwen and Embedded/smol. The bearer token covers all projects in that workspace. The bridge permits only project creation, session creation, task submission, evidence reading, cancellation and resume. No execution or approval rights. Reissue or revoke after use. A client must run on the same computer as the API.

## Implementation and boundaries

Rust tooling was absent. Flask and Waitress provide HTTP, SQLite stores account documents, a thread pool schedules checkpointed work, and the responsive browser client uses plain JavaScript with polling. The project includes a web manifest. No offline service worker. One server process owns scheduling. Parallel requests can complete serially on the CPU worker. Cancellation invalidates pending work and prevents further steps. An in-flight model call can finish. Restarting marks unfinished jobs paused. Resume skips recorded role and agent pairs. For context, the coordinator uses a capped memory field and one prior exchange. Search filters stored project messages. The leader score uses code keywords, model name, observed failures and latency. It does not score verified factual accuracy.

Only approved Python snippets run in separate containers. No host mounts, network, privileged user or additional capabilities. The root filesystem is read-only. The runner sets CPU, address space, process, file and wall time limits. Docker here lacks cgroup enforcement. Output is capped. Exit zero means process completion only. The repair path can reuse simple top-level assertions. It does not establish test integrity or correctness. No generated code runs in the web process. For production, isolate Docker access onto a separate worker, pin and scan images, enforce cgroups and conduct a sandbox and authentication review. No third-party autonomous worker was installed. OpenHands and JCode compatibility and licensing require review before adoption.

Passwords use Werkzeug scrypt. Sessions use signed HTTP-only SameSite cookies. MCP tokens are stored as hashes. Project data and the signing secret live in the SQLite file without at-rest encryption. The activity record retains the most recent 500 API actions. Guest creation and storage are unsuitable for a public service. Do not expose this build publicly or store secrets in prompts. No cloud OAuth, paid providers, outbound MCP client, ACP, autonomous deployment, live web research, encrypted device sync, unrestricted shell, Git integration, multi-file build system, arbitrary test suites or background repair loop. No production readiness claim.

## Verification

Run the following on an isolated test installation with the worker and web server already running. Live tests create disposable workspaces. Browser tests require Chromium at /usr/bin/chromium. Model results and timing vary. Tests use only generated examples.

```sh
. .venv/bin/activate
pip install playwright==1.62.0
python -m unittest -v
python security_test.py
python verify.py
python browser_test.py
python builder_test.py
python benchmark.py
```

The evidence directory records test output. benchmark.jsonl captures one earlier Quick and Council pair with Qwen leading, before the final critique wording adjustment. Its number check is a smoke test. It cannot measure general accuracy, cost efficiency or model superiority. An earlier critique contradicted itself, which motivated explicitly allowing reviewers to find no issue. One prior generation hardcoded sample input limits. Keep independent regression tests.
