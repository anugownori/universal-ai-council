import fs from "node:fs";
import { build } from "esbuild";
fs.mkdirSync("dist/static", { recursive: true });
fs.cpSync("static", "dist/static", { recursive: true });
fs.copyFileSync("static/index.html", "dist/index.html");
for (const name of ["font-license", "icon-license"])
  fs.copyFileSync(name, "dist/" + name + ".txt");
fs.copyFileSync(
  "web/node_modules/@wllama/wllama/esm/wasm/wllama.wasm",
  "dist/wllama.wasm",
);
let s = fs.readFileSync("static/app.js", "utf8");
function splice(a, b, v) {
  let i = s.indexOf(a),
    j = s.indexOf(b, i + 1);
  if (i < 0 || j < 0) throw Error(a);
  s = s.slice(0, i) + v + "\n" + s.slice(j);
}
splice(
  "async function api(",
  "function welcome()",
  fs.readFileSync("web/browser.js", "utf8"),
);
splice(
  '  let r = await fetch("/api/state")',
  "  if (!d.projects[pid])",
  "  d=structuredClone(store);",
);
splice(
  '  if (a === "account")',
  '  if (a === "delete")',
  `if(["account","settings"].includes(a))return popup("On-device workspace","<p>Projects are stored only in this browser. Export before clearing site data or changing domains. Keep this tab open during inference. Accounts, Docker and MCP require the local server edition.</p>"+btn("audit","history","Activity log")+btn("delete","trash","Delete current project"))`,
);
splice(
  '  if (a === "mcp")',
  '  if (a === "agent")',
  `if(["mcp","connect"].includes(a))return popup("Browser models","<p>Local CPU inference using WebAssembly. The first request downloads model weights from Hugging Face. Prompts stay in this tab. Allow about 760 MB of storage for both models. For low-memory devices, use Quick.</p>"+Object.keys(urls).map(k=>d.models[k]?btn("agent:"+k,"orbit",label(k)):btn("enable:"+k,"plus","Enable "+label(k))).join("")) 
if(a==="enable")await api("enable",{key:v})`,
);
s = s
  .replace(
    'btn("mcp", "blocks", "MCP integrations")',
    'btn("connect","blocks","Browser models")',
  )
  .replace("Guest workspace", "On this device")
  .replace('edit.endsWith(".py")', "false")
  .replace("Test history", "Execution unavailable in browser edition")
  .replace("Local</span>", "Browser</span>")
  .replace(
    "Bring multiple AI perspectives together in one conversation.",
    "Private on-device AI · First use downloads up to 760 MB.",
  )
  .replace('btn("repair",', 'btn("repair",');
s = s.replace(
  "x.errors.map((e)",
  '(x.check&&x.status==="complete"?"<p><b>Arithmetic check</b> "+esc(x.check)+"</p>":"")+x.errors.map((e)',
);
await build({
  stdin: { contents: s, resolveDir: process.cwd() + "/web" },
  bundle: true,
  format: "iife",
  outfile: "dist/static/app.js",
  minify: true,
});
