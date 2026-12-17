(function (root) {
  const CH = (root.CH = root.CH || {});

  CH.normalize = (s) =>
    String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  CH.extractFapiIds = function (text) {
    const re = /x-fapi-interaction-id["']?\s*[:=]\s*["']?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi;
    const ids = new Set();
    for (const m of String(text).matchAll(re)) ids.add(m[1]);
    return [...ids];
  };

  // Ids de consentimento nos corpos JSON do log (também quando o JSON vem escapado dentro de outra string).
  CH.RESOURCE_IDS = ["consentId", "recurringConsentId", "enrollmentId"];
  CH.extractResourceIds = function (text) {
    const out = {};
    for (const k of CH.RESOURCE_IDS) {
      const re = new RegExp(`\\\\?"${k}\\\\?"\\s*:\\s*\\\\?"([^"\\\\\\s]+)`, "g");
      out[k] = [...new Set([...String(text || "").matchAll(re)].map((m) => m[1]))];
    }
    return out;
  };

  CH.matchEntries = function (entries, query) {
    const words = CH.normalize(query).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return entries
      .filter((e) => {
        const t = CH.normalize(e.text);
        return words.every((w) => t.includes(w));
      })
      .map((e) => e.id);
  };

  if (typeof module !== "undefined") module.exports = CH;
})(globalThis);
