# Vercel browser edition

Production runs at https://universal-ai-council.vercel.app on Vercel Hobby. The CLI deploys only the browser build. Run the following from the repository root to reproduce it with Node 24.

```sh
npm ci --prefix web
node web/build.mjs
python -m http.server 4173 -d dist
```

Open http://localhost:4173. Use one tab at a time. Prompts and projects are local to the browser profile and domain. Projects use localStorage, which is limited in size and can be cleared. Export regularly. The first prompt downloads GGUF weights from Hugging Face. Qwen is about 491 MB and SmolLM2 about 271 MB. Downloads may recur if browser caching is restricted. WebAssembly inference uses the CPU and can be slow. Use a desktop browser with ample free memory. The tab must stay open during inference. Quick uses one model. Council uses both in sequence. Model output can be incorrect even on elementary arithmetic. The separate integer check covers simple addition, subtraction and multiplication.

The Vercel deployment excludes the Python backend, databases, Docker, login, network tools and MCP. Builder can draft files and export them. Running Python, repairing test failures and using shared accounts require the local edition documented in README.md. Browser project data is separate from local server data. The earlier Python test evidence applies to the local edition.

For production use the settings in vercel.json and select the Other framework preset. Keep server data and credentials out of Git. The production site does not require any secret environment variables.
