(function (root) {
  const CH = (root.CH = root.CH || {});
  const RE = /^([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]*)$/;

  function b64uToJson(s) {
    const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder("utf-8").decode(bytes));
  }

  CH.decodeJwt = function (token) {
    const m = RE.exec((token || "").trim());
    if (!m) return null;
    try {
      return { header: b64uToJson(m[1]), payload: b64uToJson(m[2]), signature: m[3] };
    } catch {
      return null;
    }
  };

  if (typeof module !== "undefined") module.exports = CH;
})(globalThis);
