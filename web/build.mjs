import fs from "node:fs";
import { execFileSync } from "node:child_process";
execFileSync(process.execPath, ["--test","web/providers.test.mjs","web/custom-provider.test.mjs"], {stdio:"inherit"});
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
  fs.readFileSync("web/browser.js", "utf8")+"\n"+fs.readFileSync("web/providers.js","utf8"),
);
splice(
  '  let r = await fetch("/api/state")',
  "  if (!d.projects[pid])",
  "  d=structuredClone(store);",
);
splice(
  '  if (a === "account")',
  '  if (a === "delete")',
  '  if(await providerAction(a,v))return;',
);
splice(
  '  if (a === "mcp")',
  '  if (a === "agent")',
  '  if(a==="enable")await api("enable",{key:v});',
);
s = s
  .replace(
    'btn("mcp", "blocks", "MCP integrations")',
    'btn("connect","blocks","AI connections")',
  )
  .replace("Guest workspace", "Sign in / Guest")
  .replace('edit.endsWith(".py")', "false")
  .replace("Test history", "Execution unavailable in browser edition")
  .replace("Local</span>", "Browser</span>")
  .replace(
    "Bring multiple AI perspectives together in one conversation.",
    "Choose local or authorized cloud AIs in Connected AIs.",
  )
  .replace('btn("repair",', 'btn("repair",');
s = s.replace(
  "x.errors.map((e)",
  '(x.check&&x.status==="complete"?"<p><b>Arithmetic check</b> "+esc(x.check)+"</p>":"")+x.errors.map((e)',
);
s=s.replace("₹0 additional API spending. Only local endpoints are allowed. Provider balances are unknown.","Local models are free to run. Cloud providers may charge; balances are unknown.")
 .replace('  council();\n}', '  document.querySelector(".budget").textContent = Object.keys(d.models).some(k=>!Object.hasOwn(urls,k)&&d.models[k].enabled)?"Cloud enabled · charges may apply":"₹0 local mode";\n  council();\n}')
 .replace('>Browser</span></small>', ">' + (Object.hasOwn(urls,k)?\"On-device\":\"Cloud\") + '</span></small>");
s=s.replace('const label = (k) =>','const label = (k) => customLabel(k) ||');
await build({
  stdin: { contents: s, resolveDir: process.cwd() + "/web" },
  bundle: true,
  format: "iife",
  outfile: "dist/static/app.js",
  minify: true,
});
