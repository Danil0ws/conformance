const test = require("node:test");
const assert = require("node:assert/strict");
const CH = require("../src/text.js");

const A = "dDe2168F-7eF1-4d47-B8d6-Af4Ad06947D2";
const B = "11111111-2222-3333-4444-555555555555";

test("fapi-id únicos na ordem de aparição", () => {
  const txt = `"x-fapi-interaction-id": "${A}" ... "x-fapi-interaction-id": "${B}" ... "x-fapi-interaction-id": "${A}"`;
  assert.deepEqual(CH.extractFapiIds(txt), [A, B]);
});

test("fapi-id sem aspas e caixa diferente", () => {
  assert.deepEqual(CH.extractFapiIds(`X-FAPI-Interaction-ID: ${A}`), [A]);
});

test("sem a chave -> []", () => assert.deepEqual(CH.extractFapiIds(`id ${A}`), []));

test("matchEntries ignora caixa e acentos", () => {
  const e = [{ id: "1", text: "Validação do Consent" }];
  assert.deepEqual(CH.matchEntries(e, "validacao consent"), ["1"]);
  assert.deepEqual(CH.matchEntries(e, "CONSENT validação"), ["1"]);
  assert.deepEqual(CH.matchEntries(e, "inexistente"), []);
  assert.deepEqual(CH.matchEntries(e, ""), []);
});
