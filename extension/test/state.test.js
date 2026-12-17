const test = require("node:test");
const assert = require("node:assert/strict");
const CH = require("../src/state.js");

const base = { pending: false, uploadRequired: false };

test("classify", () => {
  assert.deepEqual(CH.classify({ ...base, status: "FINISHED", result: "PASSED" }), { kind: "finished", result: "PASSED" });
  assert.equal(CH.classify({ ...base, status: "FINISHED", result: "FAILED" }).result, "FAILED");
  assert.deepEqual(CH.classify({ ...base, status: "INTERRUPTED", result: "FAILED" }), { kind: "interrupted", result: "FAILED" });
  assert.equal(CH.classify({ ...base, status: "WAITING", pending: true }).kind, "needs-user");
  assert.equal(CH.classify({ ...base, status: "WAITING", uploadRequired: true }).kind, "needs-user");
  assert.equal(CH.classify({ ...base, status: "WAITING" }).kind, "running");
});

test("canAutoAdvance", () => {
  const ok = CH.canAutoAdvance({ kind: "finished", result: "PASSED" }, false);
  assert.equal(ok.ok, true);
  for (const [c, up] of [
    [{ kind: "finished", result: "FAILED" }, false],
    [{ kind: "finished", result: "WARNING" }, false],
    [{ kind: "finished", result: "REVIEW" }, false],
    [{ kind: "interrupted", result: "FAILED" }, false],
    [{ kind: "finished", result: "PASSED" }, true],
    [{ kind: "running" }, false],
  ]) {
    const r = CH.canAutoAdvance(c, up);
    assert.equal(r.ok, false);
    assert.ok(r.reason);
  }
});

test("historyRows", () => {
  const plan = {
    variant: { a: "1" },
    modules: [
      { testModule: "m1", variant: { b: "2" } },
      { testModule: "m2", variant: null },
      { testModule: "m3" },
      { testModule: "m4" },
      { testModule: "m5" },
    ],
  };
  const rec = {
    [CH.infoKey(plan, { testName: "m1", variant: { a: "1", b: "2" } })]: { logId: "L1", kind: "finished", result: "PASSED" },
    [CH.infoKey(plan, { testName: "m2", variant: { a: "1" } })]: { logId: "L2", kind: "finished", result: "FAILED" },
    [CH.infoKey(plan, { testName: "m3", variant: { a: "1" } })]: { logId: "L3", kind: "running" },
    [CH.infoKey(plan, { testName: "m4", variant: { a: "1" } })]: { logId: "L4", kind: "finished", result: "WARNING" },
  };
  const { rows, counts } = CH.historyRows(plan, rec);
  assert.deepEqual(rows.map((r) => r.state), ["passed", "failed", "running", "warning", "pending"]);
  assert.equal(rows[0].logId, "L1");
  assert.equal(rows[4].logId, undefined);
  assert.deepEqual(counts, { passed: 1, failed: 1, warning: 1, running: 1, pending: 1 });
  assert.equal(CH.historyRows(plan, {}).counts.pending, 5);
});

test("nextModule", () => {
  const plan = {
    variant: { a: "1" },
    modules: [
      { testModule: "m1", variant: { b: "2" } },
      { testModule: "m2", variant: null },
      { testModule: "m3" },
    ],
  };
  assert.deepEqual(CH.nextModule(plan, { testName: "m1", variant: { a: "1", b: "2" } }), { testModule: "m2", variant: null });
  assert.equal(CH.nextModule(plan, { testName: "m3", variant: { a: "1" } }), null);
  assert.equal(CH.nextModule(plan, { testName: "zzz", variant: {} }), null);
  assert.deepEqual(CH.nextModule(plan, { testName: "m2", variant: { a: "1" } }), { testModule: "m3", variant: null });
});

test("historyRows repassa ts e fapi (default [])", () => {
  const plan = { modules: [{ testModule: "m1" }, { testModule: "m2" }, { testModule: "m3" }] };
  const rec = {
    [CH.infoKey(plan, { testName: "m1" })]: { logId: "L1", kind: "finished", result: "FAILED", ts: 5, fapi: ["x"] },
    [CH.infoKey(plan, { testName: "m2" })]: { logId: "L2", kind: "finished", result: "PASSED" },
  };
  const { rows } = CH.historyRows(plan, rec);
  assert.equal(rows[0].ts, 5);
  assert.deepEqual(rows[0].fapi, ["x"]);
  assert.deepEqual(rows[1].fapi, []);
  assert.equal(rows[2].ts, undefined);
  assert.deepEqual(rows[2].fapi, []);
});
