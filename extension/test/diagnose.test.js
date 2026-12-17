const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const CH = require("../src/diagnose.js");

const loc = (l) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "_locales", l, "messages.json"), "utf8"));

test("diagnose: frases do FAQ em falha", () => {
  const cases = [
    ["Client already present for this Software Statement on Server", "dcrLeftover"],
    ["State was passed in request, but is missing from response", "stateMissing"],
    ["Authorization response fragment is empty: the browser that returned had no previous FVP session", "fragmentEmpty"],
    ["Test was interrupted before it could complete", "interruptedTest"],
    ["AUTHORIZATION  response\nfragment is empty", "fragmentEmpty"],
  ];
  for (const [text, id] of cases) {
    assert.deepEqual(CH.diagnose(text, "fail"), { id });
    assert.deepEqual(CH.diagnose(text, "warn"), { id });
  }
});

test("diagnose: só fail/warn ganham dica; texto desconhecido não", () => {
  const text = "Test was interrupted before it could complete";
  for (const s of ["ok", "mute", "in", "out"]) assert.equal(CH.diagnose(text, s), null);
  assert.equal(CH.diagnose("qualquer coisa", "fail"), null);
  assert.equal(CH.diagnose(undefined, "fail"), null);
});

test("diagnose: textos hint_<id>_t/_d existem nos dois idiomas", () => {
  assert.deepEqual([...CH.HINT_IDS].sort(), ["dcrLeftover", "fragmentEmpty", "interruptedTest", "stateMissing"]);
  for (const l of ["en", "pt_BR"])
    for (const id of CH.HINT_IDS) {
      const m = loc(l);
      assert.ok(m[`hint_${id}_t`] && m[`hint_${id}_t`].message, `${l} hint_${id}_t`);
      assert.ok(m[`hint_${id}_t`].message.length <= 40, `${l} hint_${id}_t longo`);
      assert.ok(m[`hint_${id}_d`] && m[`hint_${id}_d`].message, `${l} hint_${id}_d`);
    }
});

test("markSteps: primeira falha é a raiz, Cleanup posterior é efeito", () => {
  const st = (state, text = "x") => ({ state, text });
  const flags = (steps) => CH.markSteps(steps).map((m) => (m.root ? "R" : m.effect ? "E" : "-")).join("");
  assert.equal(flags([st("ok"), st("fail", "Create consent"), st("fail", "Deleting consent")]), "-RE");
  assert.equal(flags([st("ok"), st("fail", "Cleanup")]), "-R");
  assert.equal(flags([st("ok"), st("warn"), st("ok")]), "---");
  assert.equal(flags([st("ok"), st("ok")]), "--");
  assert.equal(flags([st("fail", "A"), st("fail", "B"), st("fail", "Unregister dynamically registered client")]), "R-E");
  assert.deepEqual(CH.markSteps([]), []);
});

test("markSteps: rootCause e cleanupEffect nos dois idiomas", () => {
  for (const l of ["en", "pt_BR"]) for (const k of ["rootCause", "cleanupEffect"]) assert.ok(loc(l)[k].message, `${l} ${k}`);
});
