const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const CH = require("../src/config-check.js");

const loc = (l) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "_locales", l, "messages.json"), "utf8"));
const codes = (cfg) => CH.checkBrowserConfig(cfg).map((i) => `${i.code}@${i.path}`);

const good = {
  browser: [
    {
      match: "https://mitreid.org/authorize*",
      tasks: [
        { task: "Initial Login", match: "https://mitreid.org/login*", commands: [["text", "id", "j_username", "user"], ["click", "name", "submit"]] },
        { task: "Authorize Client", optional: true, commands: [["click", "id", "remember-not"], ["click", "name", "authorize"]] },
        { task: "Verify Complete", match: "https://*/test/a/*/callback*" },
      ],
    },
  ],
};

test("config válida ou sem bloco browser → sem issues", () => {
  for (const c of [null, undefined, {}, { browser: [] }, good]) assert.deepEqual(CH.checkBrowserConfig(c), []);
});

test("formas inválidas", () => {
  assert.deepEqual(codes({ browser: "x" }), ["browser-not-array@browser"]);
  assert.deepEqual(codes({ browser: [{ tasks: [] }] }), ["entry-match@browser[0]"]);
  assert.ok(codes({ browser: [{ match: "u" }] }).includes("entry-tasks@browser[0]"));
  assert.ok(codes({ browser: [{ match: "u", tasks: [{ commands: [] }] }] }).includes("task-name@browser[0].tasks[0]"));
});

test("comandos", () => {
  const one = (cmd) => codes({ browser: [{ match: "u", tasks: [{ task: "t", commands: [cmd] }, { task: "v" }] }] });
  const p = "browser[0].tasks[0].commands[0]";
  assert.deepEqual(one(["text", "id", "j_username"]), [`text-value@${p}`]);
  assert.deepEqual(one(["click", "tag", "x"]), [`command-selector@${p}`]);
  assert.deepEqual(one("click"), [`command-shape@${p}`]);
  const w = CH.checkBrowserConfig({ browser: [{ match: "u", tasks: [{ task: "t", commands: [["wait", "id", "x"]] }, { task: "v" }] }] });
  assert.deepEqual(w.map((i) => [i.code, i.severity]), [["command-type", "warn"]]);
  assert.equal(CH.checkBrowserConfig({ browser: "x" })[0].severity, "error");
});

test("última task com commands → no-verify-task", () => {
  const r = codes({ browser: [{ match: "u", tasks: [{ task: "t", commands: [["click", "id", "x"]] }] }] });
  assert.deepEqual(r, ["no-verify-task@browser[0].tasks[0]"]);
});

test("entradas null não lançam", () => {
  assert.doesNotThrow(() => CH.checkBrowserConfig({ browser: [null, { match: "u", tasks: [null, { task: "t", commands: [null] }] }] }));
  const r = codes({ browser: [null, { match: "u", tasks: [null, { task: "t", commands: [null] }] }] });
  assert.ok(r.includes("entry-match@browser[0]"));
  assert.ok(r.includes("task-name@browser[1].tasks[0]"));
  assert.ok(r.includes("command-shape@browser[1].tasks[1].commands[0]"));
});

test("textos cfg_<code> e cfgIssues nos dois idiomas", () => {
  assert.deepEqual([...CH.CFG_CODES].sort(), ["browser-not-array", "command-selector", "command-shape", "command-type", "entry-match", "entry-tasks", "no-verify-task", "task-name", "text-value"]);
  for (const l of ["en", "pt_BR"]) {
    for (const c of CH.CFG_CODES) { const k = `cfg_${c.replace(/-/g, "_")}`; assert.ok(loc(l)[k] && loc(l)[k].message, `${l} ${k}`); }
    assert.ok(loc(l).cfgIssues.message.includes("$1"), `${l} cfgIssues`);
  }
});
