(function (root) {
  const CH = (root.CH = root.CH || {});
  const POLL_MS = 5000;
  const t = (...a) => CH.t(...a);

  function notify(title, message) {
    try {
      chrome.runtime.sendMessage({ type: "notify", id: `${Date.now()}`, title, message });
    } catch {
      // extensão recarregada: a página antiga fica sem notificar
    }
  }

  // Mesma condição do isPendingInteraction() da suite.
  function pendingFromDom(status) {
    if (status === "INTERRUPTED") return false;
    const d = root.document;
    return !!d.querySelector("#runningTestBrowser .visitBtn") || !!d.querySelector("#startBtn.show");
  }

  const uploadRequiredFromDom = () =>
    [...root.document.querySelectorAll(".logItem .badge")].some((b) => /IMAGE REQUIRED/i.test(b.textContent));

  const store = {
    get: (k) => new Promise((r) => chrome.storage.local.get(k, (o) => r(o[k]))),
    set: (k, v) => chrome.storage.local.set({ [k]: v }),
  };

  CH.startMonitor = function ({ logId }) {
    let prevKind = null;
    let autoOn = false;
    let timer;
    let lastInfo = null;
    let plan = null;

    // Histórico por plano. Um log antigo e já finalizado, aberto depois, não sobrescreve
    // o registro de outra execução do mesmo teste.
    async function saveHistory(c, info) {
      const hk = `hist:${info.planId}`;
      const recs = (await store.get(hk)) || {};
      const k = CH.infoKey(plan, info);
      const live = c.kind === "running" || c.kind === "needs-user";
      if (!recs[k] || recs[k].logId === logId || live) {
        recs[k] = { logId, kind: live ? "running" : c.kind, result: c.result, ts: Date.now() };
        store.set(hk, recs);
      }
      CH.panel.setHistory(CH.historyRows(plan, recs));
    }

    const stop = (text) => {
      clearTimeout(timer);
      CH.panel.setStatus(text, "fail");
    };

    async function advance() {
      const info = lastInfo;
      const c = CH.classify({ status: info.status, result: info.result, pending: false, uploadRequired: false });
      const g = CH.canAutoAdvance(c, uploadRequiredFromDom());
      if (!g.ok) throw new Error(t(g.reason, g.arg));

      const pr = await fetch(`/api/plan/${info.planId}`, { credentials: "include" });
      if (!pr.ok) throw new Error(t("httpPlan", pr.status));
      const next = CH.nextModule(await pr.json(), info);
      if (!next) {
        notify(t("planDone"), t("noNextTest"));
        return "done";
      }
      const qs = new URLSearchParams({ test: next.testModule, plan: info.planId });
      if (next.variant) qs.set("variant", JSON.stringify(next.variant));
      const rr = await fetch(`/api/runner?${qs}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      if (!rr.ok) throw new Error(t("httpStart", rr.status));
      const out = await rr.json();
      sessionStorage.setItem("ch-auto-nav", "1");
      root.location.assign(root.location.href.replace(logId, out.id));
      return "navigated";
    }

    async function stopTest() {
      if (!root.confirm(t("stopConfirm"))) return;
      try {
        const r = await fetch(`/api/runner/${encodeURIComponent(logId)}`, { method: "DELETE", credentials: "include" });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        clearTimeout(timer);
        tick();
      } catch (e) {
        CH.panel.setStatus(t("stopFailed", e.message), "fail");
      }
    }

    // "Proceed with test": mesma coisa que o botão nativo (abre a URL numa guia e avisa o
    // servidor), mas pela extensão, que não é barrada como pop-up. Só GET; POST fica manual.
    // sessionStorage evita reabrir a mesma URL se a página for recarregada.
    async function autoProceed() {
      const b = root.document.querySelector("#runningTestBrowser .visitBtn");
      const url = b && b.dataset.url;
      const k = `ch-visit:${logId}`;
      if (!url || b.dataset.method === "POST" || sessionStorage.getItem(k) === url) return;
      if (!(await store.get("ch:autoProceed"))) return;
      sessionStorage.setItem(k, url);
      try {
        chrome.runtime.sendMessage({ type: "open", url });
      } catch {
        return; // extensão recarregada
      }
      fetch(`/api/runner/browser/${encodeURIComponent(logId)}/visit?url=${encodeURIComponent(url)}`, { method: "POST", credentials: "include" }).catch(() => {});
      notify(t("proceedOpened"), (lastInfo && lastInfo.testName) || "");
    }

    function setAuto(on) {
      autoOn = on;
      CH.panel.setAuto(on);
      if (lastInfo) store.set(`auto:${lastInfo.planId}`, on);
    }

    async function manualContinue() {
      try {
        if ((await advance()) === "done") CH.panel.setStatus(t("planDone"));
      } catch (e) {
        CH.panel.setStatus(t("notContinued", e.message));
      }
    }

    async function onTransition(kind, info) {
      if (kind === "needs-user") notify(t("needsYou"), info.testName);
      if (kind === "interrupted") notify(t("interrupted"), `${info.testName}: ${info.result}`);
      if (kind === "finished") {
        notify(t("finished"), `${info.testName}: ${info.result}`);
        if (!autoOn) return;
        try {
          if ((await advance()) === "done") setAuto(false);
        } catch (e) {
          setAuto(false);
          notify(t("autoOff"), e.message);
        }
      }
    }

    async function tick() {
      let info;
      try {
        const r = await fetch(`/api/info/${logId}`, { credentials: "include" });
        if (r.status === 401) throw new Error("401");
        if (!r.ok) {
          CH.panel.setStatus(t("httpRetry", r.status));
          timer = setTimeout(tick, POLL_MS);
          return;
        }
        info = await r.json();
      } catch {
        notify(t("monitorStopped"), t("sessionExpired"));
        return stop(t("sessionExpiredStopped"));
      }

      const first = prevKind === null;
      if (first) {
        autoOn = !!(await store.get(`auto:${info.planId}`));
        CH.panel.setAuto(autoOn);
        CH.panel.setAutoHandler(setAuto);
        const res = (info.config && info.config.resource) || {};
        CH.panel.setCpf(res.loggedUserIdentification || res.brazilCpf);
        CH.panel.setConfig(info.config);
        try {
          const pr = info.planId && (await fetch(`/api/plan/${info.planId}`, { credentials: "include" }));
          if (pr && pr.ok) plan = await pr.json();
        } catch {
          // sem plano: o histórico fica indisponível, o resto segue
        }
      }
      lastInfo = info;

      if (info.status !== "FINISHED" && info.status !== "INTERRUPTED") await autoProceed();

      // Página aberta pelo auto-continuar: clica Start uma vez.
      const start = root.document.querySelector("#startBtn.show");
      if (start && autoOn && sessionStorage.getItem("ch-auto-nav") === "1") {
        sessionStorage.removeItem("ch-auto-nav");
        start.click();
        timer = setTimeout(tick, POLL_MS);
        return;
      }

      const c = CH.classify({
        status: info.status,
        result: info.result,
        pending: pendingFromDom(info.status),
        uploadRequired: uploadRequiredFromDom(),
      });
      const label = {
        running: t("stRunning"),
        "needs-user": t("stNeedsUser"),
        finished: t("stFinished", c.result || ""),
        interrupted: t("stInterrupted", c.result || ""),
      }[c.kind];
      const tone =
        c.kind === "running" ? "run" : c.kind === "needs-user" ? "warn" : c.kind === "interrupted" || c.result === "FAILED" ? "fail" : c.result === "PASSED" ? "ok" : "warn";
      CH.panel.setStatus(label.trim(), tone, info.testName || "");
      CH.panel.setStop(c.kind === "running" || c.kind === "needs-user" ? stopTest : null);

      if (first) {
        // Só registra; em log já finalizado oferece ação manual, nunca avança sozinho.
        if (c.kind === "finished") CH.panel.setContinue(manualContinue);
      } else if (c.kind !== prevKind) {
        onTransition(c.kind, info);
      }
      if (plan && (first || c.kind !== prevKind)) await saveHistory(c, info);
      prevKind = c.kind;

      if (c.kind === "finished" || c.kind === "interrupted") {
        sessionStorage.removeItem("ch-auto-nav");
        return; // estado final: encerra o polling
      }
      timer = setTimeout(tick, POLL_MS);
    }

    tick();
  };
})(globalThis);
