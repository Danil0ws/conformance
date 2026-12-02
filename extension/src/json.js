(function (root) {
  const CH = (root.CH = root.CH || {});
  const DATE_KEYS = new Set(["iat", "exp", "nbf", "auth_time"]);

  // JSON indentado (2 espaços) como tokens {t, s} para colorir sem innerHTML.
  // t: key | str | num | bool | null | pun | ws | com. Com dates:true (padrão),
  // iat/exp/nbf ganham um token "com" com a data ISO, só para exibição.
  CH.jsonTokens = function (value, { dates = true } = {}) {
    const out = [];
    const push = (t, s) => void out.push({ t, s }); // void: o retorno de walk é só o comentário de data
    // devolve um comentário a ser escrito depois da vírgula, se houver
    (function walk(v, ind, key) {
      if (v === null) return push("null", "null");
      if (typeof v === "string") return push("str", JSON.stringify(v));
      if (typeof v === "boolean") return push("bool", String(v));
      if (typeof v === "number") {
        push("num", String(v));
        if (dates && DATE_KEYS.has(key) && Number.isFinite(v)) {
          const d = new Date(v * 1000);
          if (!Number.isNaN(d.getTime())) return { t: "com", s: `  // ${d.toISOString()}` };
        }
        return;
      }
      const arr = Array.isArray(v);
      const keys = arr ? v.map((_, i) => i) : Object.keys(v);
      if (!keys.length) return push("pun", arr ? "[]" : "{}");
      push("pun", arr ? "[" : "{");
      push("ws", "\n");
      keys.forEach((k, i) => {
        push("ws", ind + "  ");
        if (!arr) {
          push("key", JSON.stringify(k));
          push("pun", ": ");
        }
        const note = walk(v[k], ind + "  ", arr ? null : k);
        if (i < keys.length - 1) push("pun", ",");
        if (note) push(note.t, note.s);
        push("ws", "\n");
      });
      push("ws", ind);
      push("pun", arr ? "]" : "}");
    })(value, "", null);
    return out;
  };

  if (typeof module !== "undefined") module.exports = CH;
})(globalThis);
