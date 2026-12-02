(function (root) {
  const CH = (root.CH = root.CH || {});

  // Aspas simples: o único quoting que o shell não interpreta ($, `, ", \).
  const q = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;
  const pem = (label, ...parts) =>
    `printf '%s\\n' '-----BEGIN ${label}-----' ${parts.map(q).join(" ")} '-----END ${label}-----'`;

  // reqs: { uri, method?, headers?, body?, mtls?: {cert,key,ca?}, label? }[] -> script de shell
  CH.curlScript = function (reqs) {
    const tls = new Map();
    const prolog = [];
    const cmds = reqs.map((r) => {
      let tlsArgs = "";
      if (r.mtls) {
        const k = JSON.stringify(r.mtls);
        if (!tls.has(k)) {
          const n = tls.size + 1;
          tls.set(k, n);
          const ca = r.mtls.ca ? `; ${pem("CERTIFICATE", r.mtls.ca)}` : "";
          prolog.push(
            `CH_CERT_${n}=/tmp/conformance_client_${n}.crt\nCH_KEY_${n}=/tmp/conformance_client_${n}.key\n` +
              `{ ${pem("CERTIFICATE", r.mtls.cert)}${ca}; } > "$CH_CERT_${n}"\n` +
              `${pem("PRIVATE KEY", r.mtls.key)} > "$CH_KEY_${n}"`
          );
        }
        const n = tls.get(k);
        tlsArgs = `--insecure --cert "$CH_CERT_${n}" --key "$CH_KEY_${n}" `;
      }
      const parts = [`curl ${tlsArgs}-X ${r.method || "GET"} ${q(r.uri)}`];
      for (const [k, v] of Object.entries(r.headers || {})) {
        if (k.toLowerCase() === "content-length") continue; // o curl recalcula
        parts.push(`-H ${q(`${k}: ${Array.isArray(v) ? v.join(", ") : v}`)}`);
      }
      if (r.body) parts.push(`--data-raw ${q(r.body)}`);
      const head = r.label ? `# ${String(r.label).replace(/\s+/g, " ")}\n` : "";
      return head + parts.join(" \\\n  ");
    });
    return [...prolog, ...cmds].join("\n\n");
  };

  if (typeof module !== "undefined") module.exports = CH;
})(globalThis);
