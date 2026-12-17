const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const CH = require("../src/evidence.js");

const L = { title: "Evidence", module: "Module", result: "Result", time: "Time", fapi: "fapi-id (failures)", none: "none" };
const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
const counts = { passed: 1, failed: 1, warning: 0, running: 0, pending: 1 };
const gen = new Date("2026-12-04T12:00:00Z");
const rows = [
  { testModule: "mod-ok", variant: null, state: "passed", result: "PASSED", ts: 1000, fapi: [] },
  { testModule: "mod-bad", variant: { a: "b" }, state: "failed", result: "FAILED", ts: 2000, fapi: [A, B] },
  { testModule: "mod-pend", variant: null, state: "pending", fapi: [] },
];
const md = (r = rows) => CH.evidenceMarkdown({ planName: "Plan X", rows: r, counts, generatedAt: gen }, L);

test("evidenceMarkdown: título, contagens, tabela na ordem do plano", () => {
  const out = md();
  assert.match(out, /^# Evidence — Plan X/);
  assert.ok(out.includes(gen.toISOString()));
  const table = out.split("\n").filter((l) => l.startsWith("| mod") || l.startsWith("| `mod"));
  assert.equal(table.length, 3);
  assert.ok(table[0].includes("mod-ok") && table[1].includes("mod-bad") && table[2].includes("mod-pend"));
  assert.ok(table[1].includes(A) && table[1].includes(B));
  assert.ok(table[0].includes("none") && table[2].includes("none"));
  assert.ok(table[0].includes(new Date(1000).toISOString()));
  assert.ok(table[2].includes("—"));
});

test("evidenceMarkdown: | e crase não quebram a tabela", () => {
  const out = md([
    { testModule: "a|b", variant: { k: 'v`x"' }, state: "failed", result: "FAILED", ts: 1, fapi: [] },
  ]);
  const line = out.split("\n").find((l) => l.includes("a\\|b"));
  assert.ok(line, "pipe escapado");
  assert.equal(line.replace(/\\\|/g, "").split("|").length, 6); // 4 colunas => 5 separadores + bordas
  assert.ok(!/(^|[^\\])`/.test(line), "crase escapada");
});

test("evidenceMarkdown: chaves evidence* nos dois idiomas", () => {
  for (const l of ["en", "pt_BR"]) {
    const m = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "_locales", l, "messages.json"), "utf8"));
    for (const k of ["evidenceCopy", "evidenceTitle", "evidenceModule", "evidenceResult", "evidenceTime", "evidenceFapi", "evidenceNone"])
      assert.ok(m[k] && m[k].message, `${l} ${k}`);
  }
});
