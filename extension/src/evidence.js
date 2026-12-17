(function (root) {
  const CH = (root.CH = root.CH || {});

  // Célula de tabela Markdown: sem quebra de linha, `|` e crase escapados.
  const cell = (v) => String(v).replace(/\s*\n\s*/g, " ").replace(/[|`]/g, "\\$&");

  // data: { planName, rows (CH.historyRows), counts, generatedAt: Date }; L: textos já traduzidos.
  CH.evidenceMarkdown = function ({ planName, rows, counts, generatedAt }, L) {
    const c = counts;
    const out = [
      `# ${L.title} — ${planName}`,
      "",
      `${generatedAt.toISOString()} · ✓${c.passed} ✗${c.failed} ⚠${c.warning} ▶${c.running} · ${c.pending} ?`,
      "",
      `| ${L.module} | ${L.result} | ${L.time} | ${L.fapi} |`,
      "| --- | --- | --- | --- |",
    ];
    for (const r of rows) {
      const v = r.variant ? " " + Object.values(r.variant).join("/") : "";
      const time = r.ts == null ? "—" : new Date(r.ts).toISOString();
      const ids = r.fapi && r.fapi.length ? r.fapi.join(", ") : L.none;
      out.push(`| ${cell(r.testModule + v)} | ${cell(r.result || r.state)} | ${time} | ${cell(ids)} |`);
    }
    return out.join("\n") + "\n";
  };

  if (typeof module !== "undefined") module.exports = CH;
})(globalThis);
