const test = require("node:test");
const assert = require("node:assert/strict");
const CH = require("../src/jwt.js");

const b64u = (s) => Buffer.from(s, "utf8").toString("base64url");

test("JWT PS256 de 3 partes", () => {
  const payload = { sub: "abc", n: 1 };
  const t = `${b64u(JSON.stringify({ alg: "PS256" }))}.${b64u(JSON.stringify(payload))}.sigPart`;
  const r = CH.decodeJwt(t);
  assert.equal(r.header.alg, "PS256");
  assert.deepEqual(r.payload, payload);
  assert.equal(r.signature, "sigPart");
});

test("payload UTF-8 sem mojibake", () => {
  const t = `${b64u('{"alg":"none"}')}.${b64u('{"nome":"João Conceição"}')}.`;
  assert.equal(CH.decodeJwt(t).payload.nome, "João Conceição");
});

test("2 partes -> null", () => assert.equal(CH.decodeJwt("abc.def"), null));

test("JWE de 5 partes -> null", () =>
  assert.equal(CH.decodeJwt("aaa.bbb.ccc.ddd.eee"), null));

test("lixo e vazio -> null", () => {
  assert.equal(CH.decodeJwt("qualquer coisa"), null);
  assert.equal(CH.decodeJwt(""), null);
});
