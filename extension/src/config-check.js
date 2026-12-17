(function (root) {
  const CH = (root.CH = root.CH || {});

  CH.CFG_CODES = ["browser-not-array", "entry-match", "entry-tasks", "task-name", "command-shape", "command-type", "command-selector", "text-value", "no-verify-task"];

  const SELECTORS = ["id", "name", "xpath", "css", "class"];
  const TYPES = ["text", "click"]; // há outros comandos não documentados (BrowserControl.java): tipo desconhecido é só aviso
  const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);

  // Regras do wiki "Browser Control". Sem bloco `browser` a config é válida. Nunca lança.
  CH.checkBrowserConfig = function (cfg) {
    const out = [];
    const add = (severity, path, code) => out.push({ severity, path, code });
    if (!isObj(cfg) || cfg.browser === undefined) return out;
    if (!Array.isArray(cfg.browser)) {
      add("error", "browser", "browser-not-array");
      return out;
    }
    cfg.browser.forEach((e, i) => {
      const ep = `browser[${i}]`;
      if (!isObj(e) || typeof e.match !== "string") add("error", ep, "entry-match");
      if (!isObj(e)) return;
      if (!Array.isArray(e.tasks)) return add("error", ep, "entry-tasks");
      e.tasks.forEach((tk, j) => {
        const tp = `${ep}.tasks[${j}]`;
        if (!isObj(tk) || typeof tk.task !== "string" || !tk.task) add("error", tp, "task-name");
        if (!isObj(tk) || tk.commands === undefined) return;
        if (!Array.isArray(tk.commands)) return add("error", `${tp}.commands`, "command-shape");
        tk.commands.forEach((c, k) => {
          const cp = `${tp}.commands[${k}]`;
          if (!Array.isArray(c)) return add("error", cp, "command-shape");
          if (!TYPES.includes(c[0])) return add("warn", cp, "command-type");
          if (!SELECTORS.includes(c[1])) return add("error", cp, "command-selector");
          if (c[0] === "text" && typeof c[3] !== "string") add("error", cp, "text-value");
        });
      });
      // a última task deve só verificar (sem commands), senão testes falham aleatoriamente
      const last = e.tasks[e.tasks.length - 1];
      if (isObj(last) && Array.isArray(last.commands) && last.commands.length) add("error", `${ep}.tasks[${e.tasks.length - 1}]`, "no-verify-task");
    });
    return out;
  };

  if (typeof module !== "undefined") module.exports = CH;
})(globalThis);
