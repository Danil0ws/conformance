const test = require("node:test");
const assert = require("node:assert/strict");
const CH = require("../src/json.js");

const join = (v, o) => CH.jsonTokens(v, o).map((t) => t.s).join("");

test("sem datas, os tokens reproduzem JSON.stringify(v, null, 2)", () => {
  const v = { a: 1, b: [true, null, 'x"y', { c: [], d: {} }], e: "João", f: -1.5e3, g: [[1, 2], []] };
  assert.equal(join(v, { dates: false }), JSON.stringify(v, null, 2));
  assert.equal(join("só texto", { dates: false }), '"só texto"');
  assert.equal(join([], { dates: false }), "[]");
});

test("tipos dos tokens", () => {
  const t = CH.jsonTokens({ k: "s", n: 1, b: false, z: null }, { dates: false }).filter((x) => x.t !== "ws" && x.t !== "pun");
  assert.deepEqual(
    t.map((x) => `${x.t}:${x.s}`),
    ['key:"k"', 'str:"s"', 'key:"n"', "num:1", 'key:"b"', "bool:false", 'key:"z"', "null:null"]
  );
});

test("iat/exp/nbf ganham comentário com data ISO depois da vírgula; outras chaves não", () => {
  const t = CH.jsonTokens({ exp: 1795000000, outro: 1795000000 });
  const com = t.filter((x) => x.t === "com");
  assert.equal(com.length, 1);
  assert.match(com[0].s, /2026-/);
  assert.match(t.map((x) => x.s).join(""), /1795000000,  \/\/ 2026-/);
});

test("chaves com aspas e unicode são escapadas como no JSON", () => {
  assert.equal(join({ 'a"b': 1 }, { dates: false }), JSON.stringify({ 'a"b': 1 }, null, 2));
});
