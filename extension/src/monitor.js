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

  // Mesma condição do isPendingInteraction() da suite + QR/Browser API da Raidiam.
  function pendingFromDom(status) {
    if (status === "INTERRUPTED") return false;
    const d = root.document;
    return (
      !!d.querySelector("#runningTestBrowser .visitBtn") ||
      !!d.querySelector("#runningTestBrowser .visitBrowserApiBtn") ||
      !!d.querySelector("#runningTestBrowser .qr") ||
      !!d.querySelector("#startBtn.show")
    );
  }

  // QR Code (`show_qr_code` + `.qr`): o redirecionamento do QR já conclui a interação;
  // clicar "Proceed with test" depois retorna erro. Não auto-clicar aqui.
  function qrCodePending() {
    return !!root.document.querySelector("#runningTestBrowser .qr");
  }

  const uploadRequiredFromDom = () =>
    [...root.document.querySelectorAll(".logItem .badge")].some((b) => /IMAGE REQUIRED/i.test(b.textContent));

  const store = {
    get: (k) => new Promise((r) => chrome.storage.local.get(k, (o) => r(o[k]))),
    set: (k, v) => new Promise((r) => chrome.storage.local.set({ [k]: v }, r)),
  };

  CH.startMonitor = function ({ logId }) {
    let prevKind = null;
    let autoOn = false;
    let timer;
    let lastInfo = null;
    let plan = null;
    let lastC = null;

    // Histórico por plano. Um log antigo e já finalizado, aberto depois, não sobrescreve
    // o registro de outra execução do mesmo teste.
    async function saveHistory(c, info) {
      const hk = `hist:${info.planId}`;
      const recs = (await store.get(hk)) || {};
      const k = CH.infoKey(plan, info);
      const live = c.kind === "running" || c.kind === "needs-user";
      if (!recs[k] || recs[k].logId === logId || live) {
        const kind = live ? "running" : c.kind;
        const prev = recs[k];
        const rec = { logId, kind, result: c.result, ts: prev && prev.logId === logId && prev.kind === kind ? prev.ts : Date.now() };
        // ids de falha só para quem terminou sem PASSED (evidência)
        if (!live && c.result !== "PASSED") rec.fapi = CH.panel.failedFapiIds();
        recs[k] = rec;
        await store.set(hk, recs);
      }
      CH.panel.setHistory(CH.historyRows(plan, recs));
    }

    // Refresca o registro deste log a partir do DOM atual e devolve o Markdown do plano.
    async function exportEvidence() {
      if (!plan || !lastInfo || !lastC) return null;
      await saveHistory(lastC, lastInfo);
      const recs = (await store.get(`hist:${lastInfo.planId}`)) || {};
      const { rows, counts } = CH.historyRows(plan, recs);
      const L = { title: t("evidenceTitle"), module: t("evidenceModule"), result: t("evidenceResult"), time: t("evidenceTime"), fapi: t("evidenceFapi"), none: t("evidenceNone") };
      return CH.evidenceMarkdown({ planName: plan.planName || lastInfo.planId, rows, counts, generatedAt: new Date() }, L);
    }

    const stop = (text) => {
      clearTimeout(timer);
      CH.panel.setNextPoll(null);
      CH.panel.setStatus(text, "fail");
    };

    // Cronômetro baseado em tempo real (Date.now), não em contagem de setTimeout:
    // em testes "sleep" / abas em segundo plano, mostra o tempo restante até a próxima verificação.
    function scheduleTick(delay = POLL_MS) {
      clearTimeout(timer);
      const at = Date.now() + delay;
      timer = setTimeout(tick, delay);
      CH.panel.setNextPoll(at);
    }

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

    // Repeat test: usa o reloadBtn nativo quando existe; senão recria via POST /api/runner e navega para o novo id.
    async function repeatTest() {
      const nativeRepeat = root.document.getElementById("reloadBtn");
      if (nativeRepeat) {
        nativeRepeat.click();
        return;
      }
      const info = lastInfo;
      if (!info) return;
      const qs = new URLSearchParams({ test: info.testName });
      if (info.planId) qs.set("plan", info.planId);
      if (info.variant) qs.set("variant", JSON.stringify(info.variant));
      const body = info.planId ? undefined : JSON.stringify(info.config || {});
      CH.panel.setStatus(t("repeatStarting"), "run");
      try {
        const r = await fetch(`/api/runner?${qs}`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body,
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const out = await r.json();
        root.location.assign(root.location.href.replace(logId, out.id));
      } catch (e) {
        CH.panel.setStatus(t("repeatFailed", e.message), "fail");
      }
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
      // QR Code: não clicar "Proceed with test" depois do QR; deixe o callback concluir.
      if (qrCodePending()) return;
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
          scheduleTick(POLL_MS);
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
        CH.panel.setRepeat(repeatTest);
        CH.panel.setCpf(res.loggedUserIdentification || res.brazilCpf);
        CH.panel.setConfig(info.config);
        CH.panel.setConfigIssues(CH.checkBrowserConfig(info.config));
        try {
          const pr = info.planId && (await fetch(`/api/plan/${info.planId}`, { credentials: "include" }));
          if (pr && pr.ok) plan = await pr.json();
        } catch {
          // sem plano: o histórico fica indisponível, o resto segue
        }
        if (plan) CH.panel.setExport(exportEvidence);
      }
      lastInfo = info;

      if (info.status !== "FINISHED" && info.status !== "INTERRUPTED") await autoProceed();

      // Página aberta pelo auto-continuar: clica Start uma vez.
      const start = root.document.querySelector("#startBtn.show");
      if (start && autoOn && sessionStorage.getItem("ch-auto-nav") === "1") {
        sessionStorage.removeItem("ch-auto-nav");
        start.click();
        scheduleTick(POLL_MS);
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
      CH.panel.setBrowserInteraction(pendingFromDom(info.status));

      if (first) {
        // Só registra; em log já finalizado oferece ação manual, nunca avança sozinho.
        if (c.kind === "finished") CH.panel.setContinue(manualContinue);
      } else if (c.kind !== prevKind) {
        onTransition(c.kind, info);
      }
      lastC = c;
      if (plan && (first || c.kind !== prevKind)) await saveHistory(c, info);
      prevKind = c.kind;

      if (c.kind === "finished" || c.kind === "interrupted") {
        sessionStorage.removeItem("ch-auto-nav");
        clearTimeout(timer);
        CH.panel.setNextPoll(null);
        return; // estado final: encerra o polling
      }
      scheduleTick(POLL_MS);
    }

    tick();
  };
})(globalThis);
