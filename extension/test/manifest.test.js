const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), "utf8"));
const manifest = read("manifest.json");
const msgs = (l) => read(`_locales/${l}/messages.json`);

test("versão do manifest e do package.json iguais", () => {
  assert.strictEqual(manifest.version, read("package.json").version);
});

test("todo arquivo citado no manifest existe", () => {
  const files = [
    ...Object.values(manifest.icons),
    manifest.background.service_worker,
    ...manifest.content_scripts.flatMap((c) => [...(c.js || []), ...(c.css || [])]),
  ];
  for (const f of files) assert.ok(fs.existsSync(path.join(root, f)), `falta ${f}`);
});

test("nome e descrição respeitam os limites da Chrome Web Store (45 / 132)", () => {
  const m = msgs(manifest.default_locale);
  assert.ok(m.appName.message.length <= 45);
  for (const l of fs.readdirSync(path.join(root, "_locales")))
    assert.ok(msgs(l).appDesc.message.length <= 132, `${l}: descrição longa`);
});

test("idiomas com as mesmas chaves e todas as chaves usadas existem", () => {
  const base = Object.keys(msgs("en")).sort();
  for (const l of fs.readdirSync(path.join(root, "_locales"))) assert.deepStrictEqual(Object.keys(msgs(l)).sort(), base, l);
  const used = new Set(["themeLight", "themeDark", "themeToLight", "themeToDark"]); // chaves escolhidas por ternário
  for (const f of fs.readdirSync(path.join(root, "src")).filter((f) => f.endsWith(".js"))) {
    const s = fs.readFileSync(path.join(root, "src", f), "utf8");
    for (const m of s.matchAll(/\b(?:t|CH\.t)\(\s*"(\w+)"/g)) used.add(m[1]);
    for (const m of s.matchAll(/reason: "(\w+)"/g)) used.add(m[1]);
  }
  for (const m of JSON.stringify(manifest).matchAll(/__MSG_(\w+)__/g)) used.add(m[1]);
  for (const k of used) assert.ok(base.includes(k), `chave sem tradução: ${k}`);
});

test("permissões mínimas: só notifications e storage, só o host da suite", () => {
  assert.deepStrictEqual([...manifest.permissions].sort(), ["notifications", "storage"]);
  assert.deepStrictEqual(manifest.host_permissions, ["https://web.conformance.directory.openbankingbrasil.org.br/*"]);
});
