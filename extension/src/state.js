(function (root) {
  const CH = (root.CH = root.CH || {});

  CH.classify = function ({ status, result, pending, uploadRequired }) {
    if (status === "FINISHED") return { kind: "finished", result };
    if (status === "INTERRUPTED") return { kind: "interrupted", result };
    if (pending || uploadRequired) return { kind: "needs-user" };
    return { kind: "running" };
  };

  CH.canAutoAdvance = function (c, uploadRequired) {
    if (c.kind === "interrupted") return { ok: false, reason: "rInterrupted" };
    if (c.kind !== "finished") return { ok: false, reason: "rRunning" };
    if (c.result !== "PASSED") return { ok: false, reason: "rResult", arg: c.result };
    if (uploadRequired) return { ok: false, reason: "rImage" };
    return { ok: true };
  };

  // JSON com chaves ordenadas; {} e ausente = null
  const key = (v) => {
    if (!v || !Object.keys(v).length) return "null";
    return JSON.stringify(Object.keys(v).sort().map((k) => [k, v[k]]));
  };
  const modKey = (testName, variant) => `${testName}|${key(variant)}`;

  // Chave de um teste em execução: tira da variante as chaves que são do plano.
  CH.infoKey = function (plan, info) {
    const planVar = plan.variant || {};
    const v = {};
    for (const k of Object.keys(info.variant || {})) if (!(k in planVar)) v[k] = info.variant[k];
    return modKey(info.testName, v);
  };

  CH.nextModule = function (plan, info) {
    const want = CH.infoKey(plan, info);
    const i = plan.modules.findIndex((m) => modKey(m.testModule, m.variant) === want);
    if (i < 0 || i === plan.modules.length - 1) return null;
    const n = plan.modules[i + 1];
    return { testModule: n.testModule, variant: n.variant || null };
  };

  // records: { [infoKey]: { logId, kind, result, ts, fapi? } } -> uma linha por módulo do plano
  CH.historyRows = function (plan, records) {
    const counts = { passed: 0, failed: 0, warning: 0, running: 0, pending: 0 };
    const rows = plan.modules.map((m) => {
      const r = records[modKey(m.testModule, m.variant)];
      let state = "pending";
      if (r) {
        if (r.kind === "finished") state = r.result === "PASSED" ? "passed" : r.result === "FAILED" ? "failed" : "warning";
        else state = r.kind === "interrupted" ? "failed" : "running";
      }
      counts[state]++;
      return { testModule: m.testModule, variant: m.variant || null, state, result: r && r.result, logId: r && r.logId, ts: r && r.ts, fapi: (r && r.fapi) || [] };
    });
    return { rows, counts };
  };

  if (typeof module !== "undefined") module.exports = CH;
})(globalThis);
