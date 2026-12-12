const $ = (id) => document.getElementById(id),
  esc = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;"),
  icon = (x) =>
    '<svg aria-hidden="true"><use href="/static/icons.svg#' + x + '"/></svg>',
  btn = (a, i, t = "", c = "") =>
    '<button class="' +
    c +
    '" data-a="' +
    esc(a) +
    '" aria-label="' +
    esc(t || a) +
    '">' +
    (i ? icon(i) : "") +
    (t ? "<span class=clip>" + esc(t) + "</span>" : "") +
    "</button>",
  row = (s) => "<div class=row>" + s + "</div>",
  gap = "<span class=flex></span>",
  hr = "<div class=line></div>",
  entries = Object.entries,
  vals = Object.values;
let d,
  pid,
  p,
  id,
  t,
  tab = "Members",
  leader = "",
  direct = "",
  timer,
  edit,
  base,
  chain = [],
  pending = false;
const label = (k) =>
    ({ "Embedded/qwen": "Qwen 2.5", "Embedded/smol": "SmolLM2" })[k] ||
    k?.split("/").slice(1).join("/"),
  sub = (k) =>
    ({ "Embedded/qwen": "0.5B Instruct", "Embedded/smol": "360M Instruct" })[
      k
    ] || k.split("/")[0];
function toast(s) {
  clearTimeout(timer);
  $("notice").textContent = s;
  $("notice").hidden = false;
  timer = setTimeout(() => ($("notice").hidden = true), 4000);
}
function popup(title, s) {
  $("modal").innerHTML =
    row("<h2>" + esc(title) + "</h2>" + gap + btn("close", "x", "", "icon")) +
    s +
    "<p class=purple id=error></p>";
  $("modal").showModal();
}
async function api(a, b = {}) {
  let r = await fetch(a === "auth" ? "/api/auth" : "/api/v1/" + a, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ project_id: pid, ...b }),
  });
  if (!r.ok)
    throw Error(
      {
        409: "Conflict. Check running tasks, file versions or username.",
        422: "Check available models. Council and Smart need at least two enabled members.",
        401: "Check your sign-in details.",
        429: "Too many requests. Try again shortly.",
      }[r.status] || "Check your input and try again.",
    );
  if (a === "export") {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(await r.blob());
    link.download = "project.zip";
    link.click();
    return;
  }
  return r.json();
}
function welcome() {
  return (
    '<div id=welcome><img class=wave src=/static/wave.svg alt=""><h1>What should we solve?</h1><p class=muted>Bring multiple AI perspectives together in one conversation.</p><div class=cards>' +
    [
      ["lightbulb", "Brainstorm", "Explore ideas from different angles"],
      ["scale", "Compare options", "Weigh trade-offs and make a decision"],
      ["code-xml", "Build with code", "Write and test a Python program"],
    ]
      .map(
        ([i, h, s], n) =>
          '<button class=card data-a="idea:' +
          n +
          '">' +
          icon("arrow-up-right").replace("<svg", "<svg class=arrow") +
          "<span class=tile>" +
          icon(i) +
          "</span><b>" +
          h +
          "</b><small>" +
          s +
          "</small></button>",
      )
      .join("") +
    "</div></div>"
  );
}
function member(k) {
  let a = d.models[k],
    results = vals(t?.results || {}).filter((x) => x.agent === k);
  return (
    "<div class=panel>" +
    row(
      '<span class="brand ' +
        (k.endsWith("/smol") ? 'yellow">🤗' : '">' + icon("orbit")) +
        '</span><div class="flex clip"><b>' +
        esc(label(k)) +
        "</b><small>" +
        esc(sub(k)) +
        "</small></div>" +
        (t?.leader === k ? icon("crown") : "") +
        btn("agent:" + k, "ellipsis", "", "icon"),
    ) +
    '<small style="padding-top:8px"><span class=dot style="background:' +
    (a?.enabled ? "" : "#aaa") +
    '"></span>' +
    esc(
      t?.busy[k] ||
        (results.length
          ? results.length + " responses"
          : a?.enabled
            ? "Enabled"
            : a
              ? "Disabled"
              : "Disconnected"),
    ) +
    ' <span style="float:right">Local</span></small>' +
    results
      .map(
        (x) =>
          "<details><summary>" +
          x.role +
          " " +
          icon("chevron-down") +
          "</summary><pre>" +
          esc(x.text) +
          "</pre></details>",
      )
      .join("") +
    "</div>"
  );
}
function assignment(t) {
  const tasks =
    t.team.length === 1
      ? [["Answer", t.leader]]
      : [
          ...t.team.map((k) => ["Proposal", k]),
          ...(t.mode === "Smart" ? [t.team[1]] : t.team).map((k) => [
            "Critique",
            k,
          ]),
          ["Synthesis", t.leader],
        ];
  return (
    "<h4>Assignments</h4>" +
    tasks
      .map(
        ([role, k]) =>
          "<p>" +
          esc(label(k)) +
          " · " +
          role +
          "<br><small>" +
          (t.results[role + k]
            ? "Completed"
            : t.busy[k] === role
              ? "Requested"
              : t.status === "running"
                ? "Waiting"
                : t.status) +
          "</small></p>",
      )
      .join("") +
    "<h4>Recorded calls</h4>"
  );
}
function council() {
  let keys = t ? t.team : Object.keys(d.models),
    res = vals(t?.results || {});
  $("right").innerHTML =
    "<header>" +
    icon("users-round") +
    "Live Council" +
    gap +
    "<span class=pill><span class=dot></span>" +
    keys.filter((k) => d.models[k]?.enabled).length +
    " enabled</span>" +
    btn("right", "x", "", "showRight icon") +
    "</header><div class=tabs>" +
    ["Members", "Discussion", "Activity"]
      .map((x) => btn("tab:" + x, "", x, tab === x ? "active" : ""))
      .join("") +
    "</div>" +
    (tab === "Members"
      ? row(
          icon("crown") +
            "<small>Leader</small>" +
            gap +
            (t
              ? "<b class=clip>" + esc(label(t.leader)) + "</b>"
              : '<select id=leader aria-label=Leader><option value="">Automatic</option>' +
                keys
                  .filter((k) => d.models[k].enabled)
                  .map(
                    (k) =>
                      "<option " +
                      (leader === k ? "selected" : "") +
                      ' value="' +
                      esc(k) +
                      '">' +
                      esc(label(k)) +
                      "</option>",
                  )
                  .join("") +
                "</select>"),
        ) +
        (t ? "<small>" + t.reason + "</small>" : "") +
        keys.map(member).join("") +
        btn("connect", "plus", "Add member", "outline")
      : tab === "Discussion"
        ? res
            .map(
              (x) =>
                "<div class=panel><b>" +
                esc(label(x.agent)) +
                "</b> · " +
                x.role +
                (x.role === "Critique"
                  ? " → " + esc(label(t.team.at(t.team.indexOf(x.agent) - 1)))
                  : "") +
                "<pre>" +
                esc(x.text) +
                "</pre></div>",
            )
            .join("") ||
          "<p class=muted>Proposals and reviews will appear here.</p>"
        : (t
            ? "<b>" +
              t.status +
              "</b>" +
              assignment(t) +
              res
                .map(
                  (x) =>
                    "<p>" +
                    esc(label(x.agent)) +
                    " · " +
                    x.role +
                    "<br><small>" +
                    x.ms +
                    " ms · " +
                    x.tokens +
                    " output tokens</small></p>",
                )
                .join("")
            : "<p class=muted>No task selected.</p>") +
          btn("audit", "scroll-text", "Audit log")) +
    "<div class=bottom>" +
    hr +
    btn("usage", "chart-no-axes-column", "Usage & credits") +
    btn("mcp", "blocks", "MCP integrations") +
    "</div>";
}
function thread(x) {
  let result = vals(x.results).find((v) =>
    ["Answer", "Synthesis"].includes(v.role),
  );
  return (
    "<pre class=user>" +
    esc(x.goal) +
    "</pre>" +
    row(
      "<img width=28 src=/static/logo.svg><b>Universal AI Council</b>" +
        gap +
        "<small>" +
        x.mode +
        " · " +
        x.status +
        "</small>",
    ) +
    (result
      ? "<small>By " +
        esc(label(result.agent)) +
        " · " +
        (result.role === "Synthesis" ? "Council synthesis" : "Direct answer") +
        "</small>"
      : "") +
    (x.version !== p.version
      ? "<p>Project memory changed. Review this earlier result.</p>"
      : "") +
    (result
      ? "<pre>" + esc(result.text) + "</pre>"
      : "<p class=muted>" +
        esc(
          entries(x.busy)
            .map(([k, r]) => label(k) + " · " + r)
            .join(" / ") || x.status,
        ) +
        "</p>") +
    x.errors.map((e) => "<p>" + esc(e) + "</p>").join("") +
    (x === t
      ? row(
          (x.status === "running"
            ? btn("pause", "pause", "Pause") + btn("cancel", "square", "Cancel")
            : x.status !== "complete" && x.version === p.version
              ? btn("resume", "play", "Resume")
              : "") +
            btn("evidence", "list-checks", "Evidence") +
            (x.mode === "Builder"
              ? btn("file:" + (x.artifact || ""), "code", "Files")
              : ""),
        )
      : "")
  );
}
function render() {
  p = d.projects[pid];
  t = p.tasks[id];
  chain = [];
  for (let x = t; x?.previous && p.tasks[x.previous]; x = p.tasks[x.previous])
    chain.unshift(x.previous);
  $("left").innerHTML =
    "<header><img src=/static/logo.svg>Universal AI Council</header>" +
    btn("new", "square-pen", "New conversation", "primary") +
    btn("projects", "folder-plus", "New project") +
    btn("studio", "code-xml", "Development Studio") +
    btn("connect", "plug", "Connected AIs") +
    btn("memory", "brain", "Shared memory") +
    "<h4>Projects</h4>" +
    entries(d.projects)
      .map(([k, x]) =>
        btn("project:" + k, "folder", x.name, k === pid ? "selected" : ""),
      )
      .join("") +
    '<h4>Recent chats</h4><input id=search placeholder="Search messages" aria-label="Search messages">' +
    (entries(p.tasks)
      .reverse()
      .map(([k, x]) =>
        btn("task:" + k, "message-square", x.goal, id === k ? "selected" : ""),
      )
      .join("") ||
      '<small style="margin:5px 9px">No conversations yet</small>') +
    gap +
    hr +
    btn("settings", "settings-2", "Settings") +
    "<button class=profile data-a=account><span class=avatar>" +
    esc((d.name || "G")[0].toUpperCase()) +
    "</span><span class=clip>" +
    esc(d.name || "Guest workspace") +
    "</span>" +
    gap +
    icon("chevrons-up-down") +
    "</button>";
  $("top").innerHTML =
    btn("left", "menu", "", "mobile icon") +
    icon("folder") +
    "<span class=clip>" +
    esc(p.name) +
    "</span>" +
    icon("chevron-right") +
    '<span class="clip muted">' +
    (t ? "Conversation" : "New conversation") +
    "</span>" +
    gap +
    btn("export", "download", "", "icon") +
    btn("right", "panel-right", "", "showRight icon");
  $("room").innerHTML = t
    ? "<div class=thread>" +
      [...chain, id].map((k) => thread(p.tasks[k])).join("") +
      "</div>"
    : welcome();
  $("send").disabled = t?.status === "running" || pending;
  $("goal").placeholder = direct
    ? "Message " + label(direct) + " directly…"
    : "Ask the Council anything…";
  council();
}
async function refresh() {
  let r = await fetch("/api/state");
  if (!r.ok) throw Error("Workspace unavailable");
  d = await r.json();
  if (!d.projects[pid]) pid = Object.keys(d.projects)[0];
  render();
}
function reset() {
  id = direct = leader = "";
  chain = [];
  tab = "Members";
  $("goal").value = "";
  $("mode").value = "Council";
}
function studio(file) {
  edit = file || Object.keys(p.files)[0] || "main.py";
  base = p.files[edit];
  popup(
    "Development Studio",
    '<div class="row wrap">' +
      Object.keys(p.files)
        .map((k) => btn("file:" + k, "file-code", k))
        .join("") +
      btn("createFile", "plus", "New file") +
      "</div><p>" +
      esc(edit) +
      "</p><textarea spellcheck=false id=editor maxlength=30000>" +
      esc(base) +
      '</textarea><div class="row wrap">' +
      btn("save", "save", "Save") +
      btn("versions", "history", "Versions") +
      btn("export", "download", "Export") +
      gap +
      (edit.endsWith(".py")
        ? btn("run", "play", "Run Python", "primary")
        : "") +
      "</div><h4>Test history</h4>" +
      p.tests
        .filter((x) => x.name === edit)
        .reverse()
        .map(
          (x, n) =>
            "<details " +
            (!n ? "open" : "") +
            "><summary>" +
            x.status +
            (x.code !== base ? " · older version" : "") +
            "</summary><pre>" +
            esc(x.output || "No output") +
            "</pre>" +
            (!n && x.status === "failed"
              ? btn("repair", "wrench", "Generate repair")
              : "") +
            "</details>",
        )
        .join(""),
  );
}
async function act(action) {
  let [a, ...rest] = action.split(":"),
    v = rest.join(":"),
    m = $("modal");
  if (["left", "right"].includes(a)) return $(a).classList.toggle("open");
  if (a === "close") return m.close();
  if (a === "tab") {
    tab = v;
    return council();
  }
  if (a === "idea") {
    $("goal").value = [
      "Brainstorm three distinct approaches to ",
      "Compare the trade-offs between ",
      "Build a Python program with tests that ",
    ][v];
    $("mode").value = v === "2" ? "Builder" : "Council";
    return $("goal").focus();
  }
  if (a === "attach") return $("upload").click();
  if (a === "projects")
    return popup(
      "New project",
      '<input id=name placeholder="Project name" maxlength=200>' +
        btn("make", "plus", "Create project", "primary"),
    );
  if (a === "make") {
    pid = (await api("projects", { name: $("name").value })).project_id;
    reset();
  }
  if (a === "project") {
    pid = v;
    reset();
  }
  if (a === "task") {
    reset();
    id = v;
    $("mode").value = p.tasks[id].mode;
  }
  if (a === "new") reset();
  if (a === "account")
    return popup(
      "Account",
      d.name
        ? "<p>" + esc(d.name) + "</p>" + btn("logout", "log-out", "Sign out")
        : '<p>Register to keep this guest workspace. Signing in switches to an existing workspace.</p><input id=name autocomplete=username placeholder=Username><input id=password type=password placeholder="Password · 10 characters minimum">' +
            row(
              btn("register", "", "Register", "primary") +
                btn("login", "", "Sign in"),
            ),
    );
  if (["logout", "register", "login"].includes(a)) {
    await api("auth", {
      action: a,
      name: $("name")?.value,
      password: $("password")?.value,
    });
    return location.reload();
  }
  if (a === "settings")
    return popup(
      "Workspace settings",
      "<p>Local models only. Metered calls and external actions are disabled. Guest access depends on this browser cookie.</p>" +
        btn("account", "user", "Account") +
        btn("audit", "history", "Audit log") +
        btn("delete", "trash", "Delete current project") +
        '<p><a href="/source.zip">Download application source</a></p>',
    );
  if (a === "delete") {
    if (
      !confirm(
        "Delete this project and its history? Keep at least one project.",
      )
    )
      return;
    await api(a);
    reset();
  }
  if (a === "audit")
    return popup(
      "Recent actions",
      d.audit
        .slice()
        .reverse()
        .map(
          (x) =>
            "<p>" +
            new Date(x.at * 1000).toLocaleString() +
            " · " +
            esc(x.action) +
            "</p>",
        )
        .join(""),
    );
  if (a === "memory")
    return popup(
      "Shared memory · v" + p.version,
      "<p>Approved project context for future requests. Saving marks previous conclusions as outdated and pauses active work.</p><textarea rows=8 id=memory maxlength=1500>" +
        esc(p.memory) +
        "</textarea>" +
        btn("remember", "check", "Save new version", "primary"),
    );
  if (a === "remember") await api("memory", { memory: $("memory").value });
  if (a === "usage")
    return popup(
      "Usage & credits",
      "<p>₹0 additional API spending. Only local endpoints are allowed. Provider balances are unknown.</p>" +
        entries(d.models)
          .map(
            ([k, x]) =>
              "<div class=panel>" +
              esc(label(k)) +
              " · " +
              x.calls +
              " calls · " +
              x.fail +
              " errors<br>" +
              x.tokens +
              " reported output tokens</div>",
          )
          .join(""),
    );
  if (a === "mcp")
    return popup(
      "Council MCP bridge",
      "<p>Use council_bridge.py on this host with COUNCIL_API_URL set to http://127.0.0.1:3000 and COUNCIL_API_TOKEN. The token allows project and session creation, local task submission, evidence access, cancellation and resume across this workspace. Only give it to trusted clients.</p>" +
        row(
          btn("token", "", "Issue new token", "primary") +
            btn("revoke", "", "Revoke token"),
        ) +
        "<pre id=token></pre>",
    );
  if (["token", "revoke"].includes(a))
    return ($("token").textContent =
      (await api("token", { enable: a === "token" })).token || "Revoked");
  if (a === "connect")
    return popup(
      "Connected AIs",
      Object.keys(d.models)
        .map((k) =>
          btn(
            "agent:" + k,
            "orbit",
            label(k) + " · " + (d.models[k].enabled ? "Enabled" : "Disabled"),
          ),
        )
        .join("") +
        hr +
        "<p>Discover models on this server. Use only trusted offline installations.</p><select id=host><option>Embedded</option><option>Ollama</option><option>LM Studio</option></select>" +
        btn("discover", "search", "Discover models", "primary") +
        "<div id=list></div>" +
        hr +
        '<input id=url placeholder="Paste an AI platform URL"><div id=guide></div><small>Cloud APIs, OAuth and CLI connections are unavailable in this release. Chat subscriptions do not guarantee API access.</small>',
    );
  if (a === "discover") {
    let h = $("host").value,
      r = await api("discover", { host: h });
    return ($("list").innerHTML =
      r.models.map((k) => btn("add:" + h + "/" + k, "plus", k)).join("") ||
      "<p>No local models found.</p>");
  }
  if (a === "add")
    await api("connect", { host: v.split("/")[0], model: labelRaw(v) });
  if (a === "agent")
    return popup(
      label(v),
      "<p>" +
        esc(v) +
        "</p>" +
        (d.models[v]
          ? (d.models[v].enabled
              ? btn("direct:" + v, "message-circle", "Message directly") +
                btn("lead:" + v, "crown", "Lead next request")
              : "") +
            btn(
              "toggle:" + v,
              "power",
              d.models[v].enabled ? "Disable" : "Enable",
            ) +
            btn("disconnect:" + v, "unplug", "Disconnect")
          : "Disconnected"),
    );
  if (a === "direct") {
    direct = leader = v;
    $("mode").value = "Quick";
  }
  if (a === "lead") {
    leader = v;
    direct = "";
    $("mode").value = "Council";
    toast("Leader selected for the next request");
  }
  if (["toggle", "disconnect"].includes(a)) {
    await api(a, { key: v });
    leader = direct = "";
  }
  if (a === "send") {
    let goal = $("goal").value.trim();
    if (!goal || pending) return;
    pending = true;
    try {
      let r = await api("tasks", {
        goal,
        mode: $("mode").value,
        leader,
        previous: id,
      });
      if (id) chain.push(id);
      id = r.task_id;
      $("goal").value = "";
      direct = "";
    } finally {
      pending = false;
    }
  }
  if (["cancel", "pause", "resume"].includes(a))
    await api("tasks/" + id + "/" + a);
  if (a === "evidence")
    return popup(
      "Task record",
      "<p>Model output is unverified. Project memory v" +
        t.version +
        "</p><pre>" +
        esc(JSON.stringify(t, null, 2)) +
        "</pre>",
    );
  if (a === "export") return api(a);
  if (["studio", "file"].includes(a)) return studio(v);
  if (a === "createFile") {
    let f = prompt("File name, e.g. demo.py");
    if (f) studio(f);
    return;
  }
  if (a === "versions")
    return popup(
      "Previous versions",
      p.versions
        .map((x, i) =>
          x.name === edit
            ? "<pre>" +
              esc(x.code) +
              "</pre>" +
              btn("restore:" + i, "undo", "Restore this version")
            : "",
        )
        .join("") || "No earlier version",
    );
  if (["restore", "run", "save"].includes(a)) {
    if (
      a === "run" &&
      !confirm(
        "Save and execute this Python file in the network-disabled container?",
      )
    )
      return;
    $("error").textContent = "Working…";
    await api(a, {
      file: edit,
      base,
      code: $("editor")?.value ?? base,
      index: v,
    });
    await refresh();
    return studio(edit);
  }
  if (a === "repair") {
    if (
      !confirm(
        "Send this failed version to local models for one repair attempt? The new file requires your approval to run.",
      )
    )
      return;
    let r = await api("tasks", { repair: edit });
    reset();
    id = r.task_id;
    $("mode").value = "Builder";
  }
  m.close();
  $("left").classList.remove("open");
  $("right").classList.remove("open");
  await refresh();
  $("room").scrollTop = $("room").scrollHeight;
}
function labelRaw(v) {
  return v.slice(v.indexOf("/") + 1);
}
function fail(e) {
  if ($("modal").open) $("error").textContent = e.message;
  else toast(e.message);
}
document.onclick = (e) => {
  const b = e.target.closest("[data-a]");
  if (b) act(b.dataset.a).catch(fail);
  else if (e.target.closest("main"))
    for (let k of ["left", "right"]) $(k).classList.remove("open");
};
document.onchange = (e) => {
  if (e.target.id === "leader") leader = e.target.value;
  if (e.target.id === "mode") direct = "";
};
document.oninput = (e) => {
  if (e.target.id === "search")
    for (const node of document.querySelectorAll('[data-a^="task:"]')) {
      let x = p.tasks[node.dataset.a.slice(5)];
      node.style.display = [x.goal, ...vals(x.results).map((r) => r.text)]
        .join(" ")
        .toLowerCase()
        .includes(e.target.value.toLowerCase())
        ? ""
        : "none";
    }
  if (e.target.id === "url") {
    try {
      let h = new URL(e.target.value).hostname;
      $("guide").textContent =
        ([
          "chatgpt.com",
          "openai.com",
          "claude.ai",
          "gemini.google.com",
          "grok.com",
          "deepseek.com",
          "perplexity.ai",
          "copilot.microsoft.com",
          "github.com",
          "manus.im",
          "minimax.io",
          "groq.com",
          "openrouter.ai",
          "mistral.ai",
          "qwen.ai",
          "huggingface.co",
          "ollama.com",
        ].find((k) => h === k || h.endsWith("." + k)) || "Unknown platform") +
        " · Manual setup only";
    } catch {
      $("guide").textContent = "Enter a full website URL";
    }
  }
};
$("upload").onchange = async () => {
  let f = $("upload").files[0];
  if (f && f.size <= 4000)
    $("goal").value = ($("goal").value + "\n" + (await f.text())).slice(
      0,
      4000,
    );
  else toast("Select a text file under 4 KB");
};
$("goal").onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    $("send").click();
  }
};
document
  .querySelectorAll("i")
  .forEach((x) => (x.outerHTML = icon(x.textContent)));
refresh().catch(fail);
setInterval(async () => {
  if (t?.status === "running") {
    let opened = [...document.querySelectorAll("#right details")].map(
      (x) => x.open,
    );
    await refresh();
    document
      .querySelectorAll("#right details")
      .forEach((x, i) => (x.open = !!opened[i]));
    if (t.status !== "running") $("room").scrollTop = $("room").scrollHeight;
  }
}, 1500);
