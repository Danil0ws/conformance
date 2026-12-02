const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const CH = require("../src/curl.js");

const bashOk = (script) => spawnSync("bash", ["-n"], { input: script }).status === 0;

test("quoting seguro: aspas simples/duplas, $, crase e quebra de linha chegam intactos ao curl", () => {
  const body = `a='b' "c" $HOME \`x\`\nlinha2`;
  const s = CH.curlScript([{ uri: "https://x/y?a=1&b=2", method: "POST", headers: { "X-A": `it's "q"` }, body }]);
  assert.ok(bashOk(s), s);
  // curl vira função que imprime os argumentos: o shell deve entregar body e header exatos
  const out = spawnSync("bash", ["-c", `curl(){ printf '%s\\0' "$@"; }\n${s}`]).stdout.toString().split("\0");
  assert.equal(out[out.indexOf("--data-raw") + 1], body);
  assert.ok(out.includes(`X-A: it's "q"`));
  assert.ok(out.includes("https://x/y?a=1&b=2"));
});

test("Content-Length é descartado, demais headers ficam", () => {
  const s = CH.curlScript([{ uri: "https://x", method: "GET", headers: { Accept: "a/b", "Content-Length": "0" } }]);
  assert.ok(s.includes("'Accept: a/b'"));
  assert.ok(!/content-length/i.test(s));
  assert.ok(!s.includes("--data-raw"));
  assert.ok(s.includes("-X GET 'https://x'"));
});

test("mTLS: prólogo uma única vez para requests com o mesmo certificado", () => {
  const mtls = { cert: "CERT64", key: "KEY64", ca: "CA64" };
  const s = CH.curlScript([
    { uri: "https://a", method: "GET", headers: {}, mtls, label: "um" },
    { uri: "https://b", method: "GET", headers: {}, mtls, label: "dois" },
    { uri: "https://c", method: "GET", headers: {} },
  ]);
  assert.equal(s.split("BEGIN PRIVATE KEY").length - 1, 1);
  assert.equal(s.split("--cert").length - 1, 2);
  assert.ok(s.includes("'CA64'"));
  assert.ok(s.includes("# um") && s.includes("# dois"));
  assert.ok(bashOk(s), s);
});

test("certificados diferentes ganham arquivos diferentes", () => {
  const s = CH.curlScript([
    { uri: "https://a", headers: {}, mtls: { cert: "C1", key: "K1" } },
    { uri: "https://b", headers: {}, mtls: { cert: "C2", key: "K2" } },
  ]);
  assert.ok(s.includes("CH_CERT_1") && s.includes("CH_CERT_2"));
  assert.ok(bashOk(s), s);
});

test("rótulo com quebra de linha não vaza para fora do comentário", () => {
  const s = CH.curlScript([{ uri: "https://a", headers: {}, label: "x\nrm -rf /" }]);
  assert.ok(!/^rm -rf/m.test(s));
});
