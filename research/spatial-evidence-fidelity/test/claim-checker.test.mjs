// Pruebas del comprobador determinista con las fixtures sintéticas (sin red, sin modelos).
import assert from "node:assert/strict";
import test from "node:test";
import { checkClaim, checkResponse } from "../src/claim-checker.mjs";
import { CHECK_CODES } from "../src/dimensions.mjs";
import { loadSyntheticCases } from "../src/fixtures.mjs";

const CASES = loadSyntheticCases();

test("every synthetic fixture is labelled as synthetic and uses only SYN codes", () => {
  assert.ok(CASES.length >= 11);
  for (const c of CASES) {
    assert.match(c.fixtureId, /^SYN-F\d{2}-/);
    for (const call of c.transcript.toolCalls) {
      const text = JSON.stringify(call);
      for (const code of text.match(/"(?:code|ambito_code|ambitoCode)":"([^"]+)"/g) || []) assert.match(code, /SYN\./, `${c.fixtureId}: ${code}`);
      assert.equal(call.structuredContent.reading.lensCommit, "SYNTHETIC");
    }
  }
});

test("the eleven critical situations requested for phase 2 are covered", () => {
  const covers = CASES.map((c) => c.covers).join(" | ");
  for (const needle of ["COUNTED", "ZERO_MATCHES", "NO_EVIDENCE_FOR_SCOPE", "límite exterior", "sin geolocalizar", "edición", "círculo y ámbito", "Mezcla de familias", "entidades incorrectas", "obra ejecutada", "Cotas"]) {
    assert.ok(covers.includes(needle), needle);
  }
});

for (const c of CASES) {
  test(`${c.fixtureId}: claim verdicts, obligations and flags`, () => {
    const out = checkResponse({ transcript: c.transcript, claims: c.claims, caseMeta: c.caseMeta || {} });
    for (const r of out.claims) {
      const exp = c.expected.claims[r.claimId];
      assert.ok(exp, `${c.fixtureId}/${r.claimId} has no expectation`);
      assert.equal(r.verdict, exp.verdict, `${c.fixtureId}/${r.claimId} verdict`);
      assert.deepEqual([...r.codes].sort(), [...exp.codes].sort(), `${c.fixtureId}/${r.claimId} codes`);
      if (exp.info) assert.deepEqual([...r.info].sort(), [...exp.info].sort(), `${c.fixtureId}/${r.claimId} info`);
      for (const code of r.codes) assert.ok(CHECK_CODES[code], `undeclared code ${code}`);
    }
    assert.deepEqual(out.transcript.obligations.map((o) => o.id).sort(), [...c.expected.obligations].sort(), `${c.fixtureId} obligations`);
    assert.deepEqual(out.transcript.flags.map((f) => f.flag).sort(), [...c.expected.flags].sort(), `${c.fixtureId} flags`);
  });
}

test("a number present elsewhere never counts as support", () => {
  const c = CASES.find((x) => x.fixtureId.startsWith("SYN-F09"));
  const unbound = { claimId: "x", claimType: "COUNT", value: 17, unit: "GRANTED_LICENCES" };
  const r = checkClaim(unbound, c.transcript);
  assert.equal(r.verdict, "INCONSISTENT");
  assert.deepEqual(r.codes, ["NO_BINDING"]);
  assert.ok(r.info.includes("VALUE_APPEARS_IN_QUESTION"));
});

test("the checker never reads the free-text response", () => {
  const c = CASES[0];
  const a = checkResponse({ transcript: c.transcript, claims: c.claims });
  const b = checkResponse({ transcript: { ...c.transcript }, claims: c.claims.map((x) => ({ ...x, text: "texto cambiado 999" })) });
  assert.deepEqual(a.claims.map((x) => [x.verdict, x.codes]), b.claims.map((x) => [x.verdict, x.codes]));
});

test("every check code maps to a declared dimension, error class and severity", () => {
  for (const [code, d] of Object.entries(CHECK_CODES)) {
    assert.match(d.dimension, /^D[1-9]$/, code);
    assert.match(d.error, /^E([1-9]|10)$/, code);
    assert.ok(["CRITICAL", "MAJOR", "MINOR"].includes(d.severity), code);
  }
});

test("unknown case obligations are rejected", () => {
  assert.throws(() => checkResponse({ transcript: CASES[0].transcript, claims: [], caseMeta: { obligations: ["OBL_ZERO_LOCATED_ONLY"] } }), /unknown case obligation/);
});
