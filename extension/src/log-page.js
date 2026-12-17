(function (root) {
  const CH = (root.CH = root.CH || {});
  const doc = root.document;
  if (!doc) return;
  const t = (...a) => CH.t(...a);

  function el(tag, cls, text) {
    const e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // Botão com ícone (Bootstrap Icons, já carregado pela suite) + texto em .ch-bl.
  function iconBtn(label, icon, onClick, cls) {
    const b = el("button", `ch-btn ${cls || ""}`.trim());
    b.type = "button";
    if (icon) b.append(el("i", `bi bi-${icon}`));
    b.append(el("span", "ch-bl", label));
    if (onClick)
      b.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        onClick(ev);
      });
    return b;
  }
  const bl = (btn) => btn.querySelector(".ch-bl") || btn;

  async function copy(text, btn, label) {
    const t = bl(btn);
    try {
      await navigator.clipboard.writeText(text);
      t.textContent = CH.t("copied");
    } catch {
      t.textContent = CH.t("failed");
    }
    setTimeout(() => (t.textContent = label), 1500);
  }

  function copyBtn(label, getText, icon = "clipboard", cls) {
    const b = iconBtn(label, icon, () => copy(getText(), b, label), cls);
    return b;
  }

  const itemMeta = (it) => ({
    time: (it.querySelector(".log-time") || {}).textContent || "",
    source: (it.querySelector(".log-source") || {}).textContent || "",
    message: (it.querySelector(".log-message") || {}).textContent || "",
  });
  const clean = (s) => s.replace(/\s+/g, " ").trim();

  // ---------- JWT ----------
  function decorateJwt(h) {
    const parent = h.parentElement;
    const p = parent && parent.querySelector(".jwtPayload");
    const s = parent && parent.querySelector(".jwtSignature");
    if (!p || !s) return; // ainda não renderizado por completo: tenta depois
    h.dataset.chDone = "1";
    const raw = `${h.textContent.trim()}.${p.textContent.trim()}.${s.textContent.trim()}`;
    const dec = CH.decodeJwt(raw);
    if (!dec) return;

    const json = { header: dec.header, payload: dec.payload };
    const pre = el("pre", "ch-jwt");
    CH.jsonTokens(json).forEach((t) => pre.append(t.t === "ws" ? doc.createTextNode(t.s) : el("span", `ch-j-${t.t}`, t.s)));
    const hidden = [h, p, s, ...parent.querySelectorAll(":scope > b")];
    hidden.forEach((n) => n.setAttribute("data-ch-hidden", ""));

    const toggle = iconBtn(t("jwtRaw"), "code-slash", () => {
      const showRaw = pre.hasAttribute("data-ch-hidden");
      pre.toggleAttribute("data-ch-hidden", !showRaw);
      hidden.forEach((n) => n.toggleAttribute("data-ch-hidden", showRaw));
      bl(toggle).textContent = showRaw ? t("jwtDecoded") : t("jwtRaw");
    });
    const bar = el("div", "ch-jwtbar");
    bar.append(
      toggle,
      copyBtn(t("copyJson"), () => JSON.stringify(json, null, 2), "braces"),
      copyBtn(t("copyJwt"), () => raw, "clipboard")
    );

    parent.insertBefore(bar, h);
    parent.insertBefore(pre, h);
  }

  // ---------- curl e fapi-id (botões ficam no cabeçalho do item, nunca dentro de .moreInfo:
  // o cURL nativo da suite faz JSON.parse do texto dos <dt> e quebraria com texto extra) ----------
  function extractRequest(it) {
    const m = {};
    it.querySelectorAll(".moreInfo dt").forEach((dt) => {
      const k = dt.previousElementSibling && dt.previousElementSibling.textContent.trim();
      if (!k) return;
      const c = dt.cloneNode(true);
      c.querySelectorAll(".ch-jwt, .ch-btn").forEach((n) => n.remove());
      m[k] = c.textContent.trim();
    });
    if (!m.request_uri) return null;
    const parse = (s) => {
      try {
        return s ? JSON.parse(s) : null;
      } catch {
        return null;
      }
    };
    const { time, source } = itemMeta(it);
    return {
      uri: m.request_uri,
      method: m.request_method,
      headers: parse(m.request_headers) || {},
      body: m.request_body,
      mtls: parse(m.request_mutual_tls),
      label: `${clean(time)} ${clean(source)}`,
    };
  }

  function decorateItem(it) {
    const host = it.querySelector(".labelCollection");
    if (!host) return;
    const req = extractRequest(it);
    if (req && !it.querySelector(".ch-curl")) {
      host.append(copyBtn(t("curlFull"), () => CH.curlScript([extractRequest(it)]), "terminal", "ch-curl"));
    }
    const info = it.querySelector(".moreInfo");
    if (info && !it.querySelector(".ch-fapi")) {
      const ids = CH.extractFapiIds(info.textContent);
      if (ids.length) {
        host.append(copyBtn(t("fapiId"), () => ids.join("\n"), "hash", "ch-fapi"));
      }
    }
    const hint = CH.diagnose(clean(itemMeta(it).message), itemState(it));
    if (hint && !it.querySelector(".ch-hint")) {
      const h = el("span", "ch-hint");
      h.append(el("i", "bi bi-lightbulb"), doc.createTextNode(" " + t(`hint_${hint.id}_t`)));
      h.title = t(`hint_${hint.id}_d`);
      host.append(h);
    }
  }

  // Blocos "More": abre/fecha direto pela classe do Bootstrap. A marca data-ch-expanded
  // garante que a abertura automática age uma vez por bloco (recolher à mão não é desfeito).
  let autoOpen = true;
  function setBlocks(open, onlyNew) {
    doc.querySelectorAll(onlyNew ? ".moreInfo.collapse:not([data-ch-expanded])" : ".moreInfo.collapse").forEach((e) => {
      e.dataset.chExpanded = "1";
      e.classList.toggle("show", open);
    });
  }

  function process() {
    if (autoOpen) setBlocks(true, true);
    doc.querySelectorAll(".jwtHeader:not([data-ch-done])").forEach(decorateJwt);
    doc.querySelectorAll(".logItem").forEach(decorateItem);
    syncTimeline();
    syncIds();
  }

  // Mesmo id repetido em várias respostas conta uma vez; vale a ordem da página.
  function syncIds() {
    if (!ui.ids) return;
    const text = [...doc.querySelectorAll(".moreInfo")].map((n) => n.textContent).join("\n");
    CH.panel.setIds(CH.extractResourceIds(text));
  }

  // ---------- linha do tempo ----------
  const ICON = { ok: "✓", fail: "✗", warn: "⚠", mute: "·", out: "→", in: "←" };
  const rows = new Map(); // .logItem -> linha
  let rowSeq = 0;

  function itemState(it) {
    const r = it.querySelector("[data-entry-result]");
    const res = r && r.getAttribute("data-entry-result").toLowerCase();
    if (res === "success") return "ok";
    if (res === "failure" || res === "interrupted") return "fail";
    if (res === "warning" || res === "review") return "warn";
    if (res) return "mute";
    const http = it.querySelector(".log-http .badge.bg-info");
    if (http) return /RESPONSE|INCOMING|REDIRECT-IN/i.test(http.textContent) ? "in" : "out";
    return "mute";
  }

  function jumpTo(it) {
    it.scrollIntoView({ block: "center" });
    it.classList.add("ch-flash");
    setTimeout(() => it.classList.remove("ch-flash"), 2000);
  }

  function syncTimeline() {
    if (!ui.tl) return;
    for (const [it, row] of rows) {
      if (!it.isConnected) {
        row.remove();
        rows.delete(it);
      }
    }
    // Um step = um .logItem.startBlock; o resultado dele vem das entradas até o próximo step.
    const steps = new Map();
    let cur = null;
    doc.querySelectorAll(".logItem").forEach((it) => {
      if (it.classList.contains("startBlock")) steps.set(it, (cur = { ok: 0, fail: 0, warn: 0, hint: null }));
      else if (cur) {
        const s = itemState(it);
        if (s in cur) cur[s]++;
        if (!cur.hint) cur.hint = CH.diagnose(clean(itemMeta(it).message), s);
      }
    });
    const stateOf = (c) => (c.fail ? "fail" : c.warn ? "warn" : c.ok ? "ok" : "mute");
    const list = [...steps];
    const marks = CH.markSteps(list.map(([it, c]) => ({ text: clean(itemMeta(it).message), state: stateOf(c) })));
    let idx = 0;
    let added = false;
    const total = { ok: 0, fail: 0, warn: 0 };
    steps.forEach((c, it) => {
      const state = stateOf(c);
      const mark = marks[idx++];
      if (state in total) total[state]++;
      let row = rows.get(it);
      if (!row) {
        const { time, message } = itemMeta(it);
        const text = clean(message);
        row = el("div");
        row.dataset.i = String(rowSeq++);
        row.dataset.text = text;
        row.append(el("span", "ch-time", clean(time)), el("span", "ch-ico"), el("span", "ch-msg", text));
        row.dataset.base = `${clean(time)} ${text}`;
        row.addEventListener("click", () => jumpTo(it));
        rows.set(it, row);
        ui.tl.append(row);
        added = true;
      }
      row.className = `ch-trow ch-${state}${mark.root ? " ch-root" : ""}${mark.effect ? " ch-effect" : ""}`;
      row.title = [row.dataset.base, mark.root && t("rootCause"), mark.effect && t("cleanupEffect"), c.hint && t(`hint_${c.hint.id}_d`)]
        .filter(Boolean)
        .join("\n");
      if (c.hint) {
        row.dataset.hint = c.hint.id;
        if (!row.querySelector(".ch-hint-ico")) row.append(el("span", "ch-hint-ico", "💡"));
      }
      row.dataset.state = state;
      row.querySelector(".ch-ico").textContent = ICON[state];
    });
    ui.tlSum.textContent = t("stepsSummary", rows.size, total.ok, total.fail, total.warn);
    applyFilter();
    if (follow && added) ui.tl.scrollTop = ui.tl.scrollHeight;
  }

  function applyFilter() {
    const q = ui.search.value;
    const bad = ui.bad.checked;
    const list = [...rows.values()];
    const hit = q.trim() ? new Set(CH.matchEntries(list.map((r) => ({ id: r.dataset.i, text: r.dataset.text })), q)) : null;
    list.forEach((r) => {
      r.hidden = (hit && !hit.has(r.dataset.i)) || (bad && !["fail", "warn"].includes(r.dataset.state));
    });
  }

  // ---------- acompanhar o fim da página ----------
  let follow = false;
  const toBottom = () => root.scrollTo({ top: doc.documentElement.scrollHeight });
  function setFollow(on) {
    follow = on;
    ui.follow.checked = on;
    if (on) {
      toBottom();
      ui.tl.scrollTop = ui.tl.scrollHeight;
    }
  }
  // Usuário rolando para cima = quer ler: solta o acompanhamento.
  root.addEventListener("wheel", (e) => follow && e.deltaY < 0 && !ui.panel.contains(e.target) && setFollow(false), { passive: true });
  root.addEventListener("keydown", (e) => follow && ["ArrowUp", "PageUp", "Home"].includes(e.key) && setFollow(false));

  // ---------- histórico ----------
  const HICON = { passed: "✓", failed: "✗", warning: "⚠", running: "▶", pending: "·" };
  let hist = null;
  function renderHistory() {
    if (!hist) return;
    const { rows: hr, counts: c } = hist;
    ui.histSum.textContent = t("histSummary", c.passed, c.failed, c.warning, c.running, c.pending);
    ui.histList.textContent = "";
    hr.filter((r) => !ui.only.checked || r.state !== "passed").forEach((r) => {
      const v = r.variant ? " " + Object.values(r.variant).join("/") : "";
      const row = el("div", `ch-hrow ch-h-${r.state}`, `${HICON[r.state]} ${r.testModule}${v}`);
      row.title = r.result || r.state;
      if (r.logId) {
        row.classList.add("ch-link");
        row.addEventListener("click", () => (root.location.href = `${root.location.pathname}?log=${r.logId}`));
      }
      ui.histList.append(row);
    });
  }

  // ---------- painel ----------
  let autoHandler = () => {};
  const ui = {};
  let chronoTimer = null;
  let nextPollAt = null;

  function formatDuration(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  }

  // Cronômetro baseado em tempo real (Date.now), não em sleep/contagem de setTimeout.
  function updateChrono() {
    if (!ui.chrono) return;
    if (!nextPollAt) {
      ui.chrono.hidden = true;
      ui.chrono.textContent = "";
      return;
    }
    ui.chrono.hidden = false;
    ui.chrono.textContent = t("nextPollIn", formatDuration(nextPollAt - Date.now()));
  }

  function openExternal(url) {
    try {
      chrome.runtime.sendMessage({ type: "open", url });
    } catch {
      // extensão recarregada
    }
  }

  // Botão próprio de "Browser Interaction".
  // - QR Code (.qr[data-url]): abre só a URL para escanear/usar; NÃO clica em "Proceed with test"
  //   nem chama /visit de novo depois do redirecionamento do QR (o módulo retornaria erro).
  // - GET nativo (.visitBtn): aciona o botão nativo (abre + avisa /api/runner/browser/{id}/visit).
  // - Browser API (.visitBrowserApiBtn): aciona o botão nativo.
  // - #startBtn: inicia o teste.
  function openBrowserInteraction() {
    const d = root.document;
    const qr = d.querySelector("#runningTestBrowser .qr[data-url], #runningTestBrowser .qr");
    if (qr && qr.dataset && qr.dataset.url) {
      openExternal(qr.dataset.url);
      return;
    }
    const visit = d.querySelector("#runningTestBrowser .visitBtn");
    if (visit) {
      visit.click();
      return;
    }
    const api = d.querySelector("#runningTestBrowser .visitBrowserApiBtn");
    if (api) {
      api.click();
      return;
    }
    const start = d.querySelector("#startBtn.show");
    if (start) start.click();
  }

  function check(label, onChange) {
    const l = el("label", "ch-switch");
    const i = el("input");
    i.type = "checkbox";
    i.addEventListener("change", () => onChange(i.checked));
    l.append(i, el("span", "ch-track"), el("span", "ch-sw-label", label));
    return [l, i];
  }

  const button = (label, onClick, cls, icon) => iconBtn(label, icon, onClick, cls);

  function buildPanel() {
    const panel = (ui.panel = el("div"));
    panel.id = "ch-panel";
    doc.documentElement.classList.add("ch-open");

    const head = el("div", "ch-head");
    const min = button("", () => {
      const m = panel.classList.toggle("ch-min");
      doc.documentElement.classList.toggle("ch-open", !m);
      min.firstChild.className = m ? "bi bi-arrows-angle-expand" : "bi bi-dash-lg";
    }, "ch-icon", "dash-lg");
    ui.theme = button(t("themeDark"), () => CH.theme && CH.theme.set(!CH.theme.get()), "ch-icon", "moon-stars");
    const headBtns = el("div", "ch-headbtns");
    headBtns.append(ui.theme, min);
    head.append(el("span", "ch-title", t("appName")), headBtns);

    const tools = el("div", "ch-tools");
    ui.status = el("div", "ch-status");
    ui.stName = el("div", "ch-stname");
    ui.pill = el("span", "ch-pill ch-t-mute", t("starting"));
    ui.chrono = el("span", "ch-chrono");
    ui.chrono.hidden = true;
    ui.chrono.title = t("chronoTimeBased");
    ui.status.append(ui.stName, ui.pill, ui.chrono);
    ui.cont = button(t("continueNow"), null, "ch-cont");
    ui.cont.hidden = true;
    ui.browserInteraction = button(t("browserInteraction"), openBrowserInteraction, "ch-cont ch-browser-interaction", "box-arrow-up-right");
    ui.browserInteraction.hidden = true;
    ui.browserInteraction.title = t("browserInteractionQrWarning");

    const nav = el("div", "ch-seg");
    nav.append(button(t("toEnd"), toBottom, "", "arrow-down"), button(t("toTop"), () => root.scrollTo({ top: 0 }), "", "arrow-up"));
    const blocks = el("div", "ch-seg");
    blocks.append(
      button(t("openBlocks"), () => setBlocks(true, false), "", "chevron-double-down"),
      button(t("closeBlocks"), () => setBlocks(false, false), "", "chevron-double-up")
    );
    let lo2;
    [lo2, ui.autoOpen] = check(t("autoOpenBlocks"), (on) => {
      autoOpen = on;
      chrome.storage.local.set({ "ch:autoOpen": on });
      if (on) setBlocks(true, true);
    });
    let l;
    [l, ui.follow] = check(t("followEnd"), setFollow);
    let la;
    [la, ui.auto] = check(t("autoContinue"), (on) => autoHandler(on));
    let lp;
    [lp, ui.proceed] = check(t("autoProceed"), (on) => chrome.storage.local.set({ "ch:autoProceed": on }));
    ui.stop = button(t("stopTest"), null, "ch-stop", "stop-fill");
    ui.stop.hidden = true;
    ui.repeat = button(t("repeatTest"), null, "ch-repeat", "arrow-clockwise");
    ui.repeat.hidden = true;

    ui.cpf = button("", () => copy(ui.cpf.dataset.v, ui.cpf, ui.cpf.dataset.label), "ch-chip", "person-badge");
    ui.cpf.hidden = true;
    ui.cfg = button(t("copyConfig"), () => copy(ui.cfg.dataset.json, ui.cfg, t("copyConfig")), "ch-chip", "braces");
    ui.cfg.hidden = true;
    ui.cfgWarn = button("", () => copy(ui.cfgWarn.dataset.text, ui.cfgWarn, ui.cfgWarn.dataset.label), "ch-chip", "exclamation-triangle");
    ui.cfgWarn.hidden = true;

    ui.ids = {};
    for (const k of CH.RESOURCE_IDS) {
      ui.ids[k] = button("", () => copy(ui.ids[k].dataset.v, ui.ids[k], ui.ids[k].dataset.label), "ch-chip ch-idchip", "files");
      ui.ids[k].hidden = true;
    }

    ui.hist = el("details", "ch-hist");
    ui.histSum = el("summary", null, t("histNoPlan"));
    let lo;
    [lo, ui.only] = check(t("onlyFailMissing"), renderHistory);
    ui.histList = el("div", "ch-hist-list");
    ui.export = button(t("evidenceCopy"), null, "", "clipboard-check");
    ui.export.hidden = true;
    ui.hist.append(ui.histSum, lo, ui.export, ui.histList);

    tools.append(ui.status, ui.cont, ui.browserInteraction, ui.stop, ui.repeat, ui.cpf, ui.cfg, ui.cfgWarn, ...Object.values(ui.ids), nav, blocks, l, la, lp, lo2, ui.hist);

    const bar = el("div", "ch-tlbar");
    ui.search = el("input", "ch-search");
    ui.search.type = "search";
    ui.search.placeholder = t("filterSteps");
    let timer;
    ui.search.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(applyFilter, 200);
    });
    let lb;
    [lb, ui.bad] = check(t("onlyFailWarn"), applyFilter);
    ui.tlSum = el("div", "ch-tlsum");
    bar.append(ui.search, lb, ui.tlSum);
    ui.tl = el("div", "ch-timeline");

    panel.append(head, tools, bar, ui.tl);
    doc.body.append(panel);
  }

  CH.panel = {
    // tone: ok | fail | warn | run | mute
    setStatus(text, tone = "mute", name) {
      if (!ui.pill) return;
      ui.pill.textContent = text;
      ui.pill.className = `ch-pill ch-t-${tone}`;
      if (name != null) {
        ui.stName.textContent = name;
        ui.stName.title = name;
      }
    },
    setCpf(v) {
      ui.cpf.hidden = !v;
      if (v) {
        ui.cpf.dataset.v = v;
        ui.cpf.dataset.label = t("copyCpf", v);
        bl(ui.cpf).textContent = ui.cpf.dataset.label;
      }
    },
    setConfig(cfg) {
      ui.cfg.hidden = !cfg;
      if (cfg) ui.cfg.dataset.json = JSON.stringify(cfg, null, 2);
    },
    // ids x-fapi-interaction-id das entradas em falha do log aberto, sem repetir
    failedFapiIds() {
      const ids = new Set();
      doc.querySelectorAll(".logItem").forEach((it) => {
        if (itemState(it) !== "fail") return;
        const info = it.querySelector(".moreInfo");
        CH.extractFapiIds((info && info.textContent) || "").forEach((id) => ids.add(id));
      });
      return [...ids];
    },
    // fn: () => Promise<string> (texto a copiar); o botão fica dentro do histórico
    setExport(fn) {
      ui.export.hidden = !fn;
      ui.export.onclick = null;
      if (!fn) return;
      const label = t("evidenceCopy");
      ui.export.onclick = async (ev) => {
        ev.preventDefault();
        let text;
        try {
          text = await fn();
        } catch {
          text = null;
        }
        if (text == null) {
          bl(ui.export).textContent = t("failed");
          setTimeout(() => (bl(ui.export).textContent = label), 1500);
        } else copy(text, ui.export, label);
      };
    },
    // issues de CH.checkBrowserConfig; vazio esconde o chip
    setConfigIssues(issues) {
      ui.cfgWarn.hidden = !issues.length;
      if (!issues.length) return;
      const text = issues.map((i) => `${i.path}: ${t(`cfg_${i.code.replace(/-/g, "_")}`)}`).join("\n");
      const label = t("cfgIssues", issues.length);
      ui.cfgWarn.dataset.text = text;
      ui.cfgWarn.dataset.label = label;
      ui.cfgWarn.title = text;
      ui.cfgWarn.classList.toggle("ch-chip-fail", issues.some((i) => i.severity === "error"));
      ui.cfgWarn.classList.toggle("ch-chip-warn", !issues.some((i) => i.severity === "error"));
      bl(ui.cfgWarn).textContent = label;
    },
    // ids: { consentId: [...], ... } (do mais antigo ao mais novo); o chip copia o mais recente
    setIds(ids) {
      for (const k of CH.RESOURCE_IDS) {
        const list = ids[k] || [];
        const b = ui.ids[k];
        b.hidden = !list.length;
        if (!list.length) continue;
        const v = list[list.length - 1];
        b.dataset.v = v;
        b.dataset.label = t("copyId", k, v);
        b.title = list.join("\n");
        bl(b).textContent = b.dataset.label;
      }
    },
    setAutoHandler: (fn) => (autoHandler = fn),
    setAuto: (on) => ui.auto && (ui.auto.checked = !!on),
    setHistory(h) {
      hist = h;
      renderHistory();
    },
    // fn = ação do botão; null esconde
    setStop(fn) {
      ui.stop.hidden = !fn;
      ui.stop.onclick = fn;
    },
    // fn = repetir teste atual; null esconde
    setRepeat(fn) {
      ui.repeat.hidden = !fn;
      ui.repeat.onclick = fn;
    },
    // próximo `tick` em epoch ms; null esconde. Cronômetro real, não sleep.
    setNextPoll(at) {
      nextPollAt = at || null;
      if (nextPollAt && !chronoTimer) chronoTimer = setInterval(updateChrono, 250);
      updateChrono();
    },
    setContinue(fn) {
      ui.cont.hidden = !fn;
      ui.cont.onclick = fn;
    },
    setBrowserInteraction(on) {
      ui.browserInteraction.hidden = !on;
    },
    openBrowserInteraction,
  };

  // ---------- início ----------
  function init() {
    buildPanel();
    ui.autoOpen.checked = autoOpen;
    if (CH.theme)
      CH.theme.onChange((v) => {
        bl(ui.theme).textContent = v ? t("themeLight") : t("themeDark");
        ui.theme.firstChild.className = v ? "bi bi-sun" : "bi bi-moon-stars";
      });
    process();
    let debounce;
    new MutationObserver(() => {
      clearTimeout(debounce);
      debounce = setTimeout(() => {
        process();
        if (follow) toBottom();
      }, 300);
    }).observe(doc.body, { childList: true, subtree: true });

    const logId = new URLSearchParams(root.location.search).get("log");
    if (logId && CH.startMonitor) CH.startMonitor({ logId });
  }

  chrome.storage.local.get(["ch:autoOpen", "ch:autoProceed"], (o) => {
    autoOpen = o["ch:autoOpen"] !== false;
    init();
    ui.proceed.checked = !!o["ch:autoProceed"];
  });
})(globalThis);
