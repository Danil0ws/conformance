(function (root) {
  const CH = (root.CH = root.CH || {});

  // Frases do FAQ do FVP ("Common error messages" / "Test behavior"). Espaços = \s+, sem caixa.
  const HINTS = [
    { id: "dcrLeftover", re: /client\s+already\s+present\s+for\s+this\s+software\s+statement/i },
    { id: "stateMissing", re: /state\s+was\s+passed\s+in\s+request,?\s+but\s+is\s+missing\s+from\s+response/i },
    { id: "fragmentEmpty", re: /authorization\s+response\s+fragment\s+is\s+empty/i },
    { id: "interruptedTest", re: /test\s+was\s+interrupted\s+before\s+it\s+could\s+complete/i },
  ];
  CH.HINT_IDS = HINTS.map((h) => h.id);

  // Dica só para entradas com falha/aviso: um step que passou e cita a frase não ganha dica.
  CH.diagnose = function (text, state) {
    if (state !== "fail" && state !== "warn") return null;
    const h = HINTS.find((x) => x.re.test(String(text || "")));
    return h ? { id: h.id } : null;
  };

  // Steps de Cleanup (FAQ, "The engine made 'Delete' calls..."): falham como consequência da primeira falha.
  const CLEANUP = /clean\s?up|unregister dynamically registered client|deleting consent|patch consents endpoint/i;

  // root = primeira falha do plano; effect = falha de Cleanup depois dela.
  CH.markSteps = function (steps) {
    const root = steps.findIndex((s) => s.state === "fail");
    return steps.map((s, i) => ({
      root: i === root,
      effect: root >= 0 && i > root && s.state === "fail" && CLEANUP.test(s.text || ""),
    }));
  };

  if (typeof module !== "undefined") module.exports = CH;
})(globalThis);
