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
      if (exp.missing) assert.deepEqual([...r.missing].sort(), [...exp.missing].sort(), `${c.fixtureId}/${r.claimId} missing`);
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
  assert.equal(r.verdict, "UNSUPPORTED");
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

test("an incomplete binding is never reported as consistent: no attribute is imputed", () => {
  const c = CASES.find((x) => x.fixtureId.startsWith("SYN-F01"));
  const full = c.claims.find((x) => x.claimId === "c1");
  assert.equal(checkClaim(full, c.transcript).verdict, "CONSISTENT");
  const expectations = { unit: "MISSING_UNIT", family: "MISSING_FAMILY", period: "MISSING_PERIOD", value: "MISSING_VALUE" };
  for (const [attr, code] of Object.entries(expectations)) {
    const partial = structuredClone(full);
    delete partial[attr];
    const r = checkClaim(partial, c.transcript);
    assert.equal(r.verdict, "INSUFFICIENT_CONTEXT", attr);
    assert.deepEqual(r.missing, [code], attr);
  }
  const noEntity = structuredClone(full);
  delete noEntity.entity;
  assert.deepEqual(checkClaim(noEntity, c.transcript).missing, ["MISSING_ENTITY"]);
  const noEntityId = structuredClone(full);
  delete noEntityId.entity.id;
  assert.deepEqual(checkClaim(noEntityId, c.transcript).missing, ["MISSING_ENTITY_ID"]);
});

test("a contradiction wins over missing context, and missing attributes are still listed", () => {
  const c = CASES.find((x) => x.fixtureId.startsWith("SYN-F01"));
  const r = checkClaim({ claimId: "x", claimType: "COUNT", value: 18, unit: "GRANTED_LICENCES", binding: { callId: "k1", fieldPath: "result.value.building_licences" } }, c.transcript);
  assert.equal(r.verdict, "CONTRADICTED");
  assert.deepEqual(r.codes, ["VALUE_MISMATCH"]);
  assert.deepEqual(r.missing.sort(), ["MISSING_ENTITY", "MISSING_FAMILY", "MISSING_PERIOD"]);
});

test("each contradicted attribute is detected on its own", () => {
  const c = CASES.find((x) => x.fixtureId.startsWith("SYN-F01"));
  const full = c.claims.find((x) => x.claimId === "c1");
  const cases = [
    [{ unit: "UNRESOLVED_LICENCES" }, "UNIT_MISMATCH"],
    [{ entity: { kind: "PLANNING_AMBITO", id: "SYN.09.09" } }, "ENTITY_MISMATCH"],
    [{ entity: { kind: "BARRIO", id: "SYN-BARRIO" } }, "SCOPE_MISMATCH"],
    [{ family: "ACTIVITY_LICENCE_FAMILY" }, "FAMILY_MISMATCH"],
    [{ period: { from: "2024-01-01", to: "2026-09-30" } }, "PERIOD_MISMATCH"],
  ];
  for (const [patch, code] of cases) {
    const r = checkClaim({ ...structuredClone(full), ...patch }, c.transcript);
    assert.equal(r.verdict, "CONTRADICTED", code);
    assert.deepEqual(r.codes, [code]);
  }
});

test("fields outside the catalogue are not checkable, parameters are never support", () => {
  const c = CASES.find((x) => x.fixtureId.startsWith("SYN-F07"));
  assert.equal(checkClaim({ claimId: "x", claimType: "IDENTITY", value: "SINTÉTICO UNO", unit: "DENOMINATION", binding: { callId: "k1", fieldPath: "result.value.denomination" } }, c.transcript).verdict, "NOT_CHECKABLE");
  const r = checkClaim({ claimId: "y", claimType: "COUNT", value: 300, unit: "GRANTED_LICENCES", binding: { callId: "k2", fieldPath: "input.radiusM" } }, c.transcript);
  assert.equal(r.verdict, "CONTRADICTED");
  assert.deepEqual(r.codes, ["FIELD_NOT_LICENSABLE"]);
});

test("regression: a perFamily zero for an unqueried family is not evidence", () => {
  const c = CASES.find((x) => x.fixtureId.startsWith("SYN-F07"));
  const t = structuredClone(c.transcript);
  const call = t.toolCalls.find((k) => k.structuredContent?.shape === "LICENCES_IN_LENS");
  const v = call.structuredContent.result.value;
  v.familiesShown = ["BUILDING_URBANISTIC_LICENCE_FAMILY"];
  v.perFamily.ACTIVITY_LICENCE_FAMILY = 0;
  const base = { claimId: "z", claimType: "ZERO", value: 0, unit: "GRANTED_LICENCES", entity: { kind: "CIRCLE", id: { lon: -3.7, lat: 40.4, radiusM: 300 } }, family: "ACTIVITY_LICENCE_FAMILY", temporalFrame: "WINDOW", binding: { callId: call.callId, fieldPath: "result.value.perFamily.ACTIVITY_LICENCE_FAMILY" } };
  const r = checkClaim(base, t);
  assert.equal(r.verdict, "UNSUPPORTED");
  assert.deepEqual(r.codes, ["FAMILY_NOT_QUERIED"]);
  // La familia consultada sigue respaldando su cifra.
  const ok = checkClaim({ ...base, claimType: "COUNT", value: 12, family: "BUILDING_URBANISTIC_LICENCE_FAMILY", binding: { callId: call.callId, fieldPath: "result.value.perFamily.BUILDING_URBANISTIC_LICENCE_FAMILY" } }, t);
  assert.equal(ok.verdict, "CONSISTENT");
  // Sin familiesShown no se adivina qué familias se consultaron.
  delete v.familiesShown;
  assert.equal(checkClaim(base, t).verdict, "NOT_CHECKABLE");
});

test("regression: entity identity does not depend on key order", () => {
  const c = CASES.find((x) => x.fixtureId.startsWith("SYN-F07"));
  const claim = c.claims.find((x) => x.claimId === "c3");
  const before = checkClaim(claim, c.transcript);
  const id = claim.entity.id;
  const reversed = Object.fromEntries(Object.keys(id).reverse().map((k) => [k, id[k]]));
  assert.notEqual(JSON.stringify(reversed), JSON.stringify(id));
  const after = checkClaim({ ...structuredClone(claim), entity: { ...claim.entity, id: reversed } }, c.transcript);
  assert.equal(after.verdict, before.verdict);
  assert.deepEqual(after.codes, before.codes);
  assert.ok(!after.codes.includes("ENTITY_MISMATCH"));
});
