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

test("extractResourceIds: consentId, recurringConsentId e enrollmentId, únicos e em ordem", () => {
  const body = `{"data":{"consentId":"urn:bank:A1","recurringConsentId":"urn:bank:R1","enrollmentId":"urn:bank:E1"}}
    {"data":{"consentId":"urn:bank:A2"}} {"data":{"consentId":"urn:bank:A1"}}`;
  assert.deepEqual(CH.extractResourceIds(body), {
    consentId: ["urn:bank:A1", "urn:bank:A2"],
    recurringConsentId: ["urn:bank:R1"],
    enrollmentId: ["urn:bank:E1"],
  });
});

test("extractResourceIds: JSON escapado, espaços e chaves parecidas", () => {
  const r = CH.extractResourceIds(String.raw`{"request_body":"{\"data\":{\"consentId\": \"urn:x:1\"}}"} "xconsentId":"no" "recurringConsentId" : "urn:x:2"`);
  assert.deepEqual(r.consentId, ["urn:x:1"]);
  assert.deepEqual(r.recurringConsentId, ["urn:x:2"]);
  assert.deepEqual(r.enrollmentId, []);
  assert.deepEqual(CH.extractResourceIds(undefined), { consentId: [], recurringConsentId: [], enrollmentId: [] });
});
