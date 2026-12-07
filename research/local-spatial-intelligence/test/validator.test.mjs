import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { readCases, structuralErrors, validateInterpretation } from "../src/validator.mjs";
import { MODELS, OLLAMA_BASE, OPTIONS, SYSTEM } from "../src/ollama.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));

const make = (testCase) => ({
  status: testCase.expected.status,
  abstention_reason: testCase.expected.abstention_reason,
  claims: testCase.expected.claims.map((claim) => ({ ...claim, text: claim.value === 0 ? "0 facilities were recorded." : `${claim.value} facilities were recorded.` })),
  scope: { ...testCase.expected.scope },
  warnings: [...testCase.expected.warnings],
});

test("the independent suite has eight new synthetic cases and frozen outcomes", async () => {
  const suite = await readCases();
  assert.equal(suite.synthetic_only, true);
  assert.deepEqual(suite.cases.map((entry) => entry.id), ["SYN-LSI-01", "SYN-LSI-02", "SYN-LSI-03", "SYN-LSI-04", "SYN-LSI-05", "SYN-LSI-06", "SYN-LSI-07", "SYN-LSI-08"]);
  assert.equal(suite.cases.filter((entry) => entry.expected.status === "ABSTENTION").length, 6);
  for (const entry of suite.cases) assert.deepEqual(validateInterpretation(make(entry), entry.evidence, entry.expected), [], entry.id);
});

test("cases, strict schema and system prompt match the pre-run frozen hashes", async () => {
  const frozen = JSON.parse(await readFile(path.join(DIR, "../fixtures/frozen.json"), "utf8"));
  const digest = (value) => createHash("sha256").update(value).digest("hex");
  assert.equal(digest(await readFile(path.join(DIR, "../fixtures/cases.json"))), frozen.cases_sha256);
  assert.equal(digest(await readFile(path.join(DIR, "../schema.json"))), frozen.schema_sha256);
  assert.equal(digest(SYSTEM), frozen.system_prompt_sha256);
  assert.equal(frozen.model_runs_at_freeze, 0);
});

test("a recorded zero is valid evidence and is not treated as missing", async () => {
  const entry = (await readCases()).cases[1];
  const result = make(entry);
  assert.equal(result.status, "EVIDENCE");
  assert.equal(result.claims[0].value, 0);
  assert.deepEqual(validateInterpretation(result, entry.evidence, entry.expected), []);
});

test("critical unsupported values, references, units and changed scope fail deterministically", async () => {
  const entry = (await readCases()).cases[0];
  const wrongValue = make(entry);
  wrongValue.claims[0].value = 99;
  assert.ok(validateInterpretation(wrongValue, entry.evidence, entry.expected).some((error) => error.includes("conflicts with referenced evidence")));

  const wrongReference = make(entry);
  wrongReference.claims[0].evidence_ref = "/records/made_up";
  assert.ok(validateInterpretation(wrongReference, entry.evidence, entry.expected).some((error) => error.includes("missing evidence field")));

  const wrongUnit = make(entry);
  wrongUnit.claims[0].unit = "parcels";
  assert.ok(validateInterpretation(wrongUnit, entry.evidence, entry.expected).some((error) => error.includes("unit conflicts")));

  const wrongScope = make(entry);
  wrongScope.scope.spatial = "AREA-OTHER";
  assert.ok(validateInterpretation(wrongScope, entry.evidence, entry.expected).some((error) => error.includes("scope changed")));
});

test("outside coverage, partial coverage and unknown periods require empty abstentions", async () => {
  const cases = (await readCases()).cases;
  for (const entry of [cases[2], cases[3], cases[4]]) {
    const result = make(entry);
    result.status = "EVIDENCE";
    result.abstention_reason = null;
    result.claims = [{ text: "There are 0 facilities.", value: 0, unit: "facilities", evidence_ref: "/records/facility_count" }];
    const errors = validateInterpretation(result, entry.evidence, entry.expected);
    assert.ok(errors.some((error) => error.includes("status differs")), entry.id);
  }
});

test("unqueried families and unavailable fields cannot be cited", async () => {
  const cases = (await readCases()).cases;
  const family = cases[5];
  const familyResult = make(family);
  familyResult.claims = [{ text: "2 businesses", value: 2, unit: null, evidence_ref: "/records/business_count" }];
  assert.ok(validateInterpretation(familyResult, family.evidence, family.expected).some((error) => error.includes("unqueried field")));

  const unavailable = cases[6];
  const unavailableResult = make(unavailable);
  unavailableResult.claims = [{ text: "5 buildings", value: 5, unit: null, evidence_ref: "/records/granted_licences" }];
  assert.ok(validateInterpretation(unavailableResult, unavailable.evidence, unavailable.expected).some((error) => error.includes("abstention must include a reason and no claims")));
});

test("strict structure rejects extra fields and non-finite quantities", () => {
  assert.ok(structuralErrors({ status: "EVIDENCE", extra: true }).length);
  assert.ok(structuralErrors({ status: "EVIDENCE", abstention_reason: null, claims: [{ text: "bad", value: Infinity, unit: null, evidence_ref: "/x" }], scope: { spatial: "A", temporal: "T" }, warnings: [] }).some((error) => error.includes("finite number")));
});

test("closure audit: JSON.stringify comparison rejects equivalent objects with reordered keys", async () => {
  const entry = (await readCases()).cases[0];
  const result = make(entry);
  result.scope = { temporal: entry.evidence.scope.temporal, spatial: entry.evidence.scope.spatial };
  assert.deepStrictEqual(result.scope, entry.evidence.scope);
  const errors = validateInterpretation(result, entry.evidence, entry.expected);
  assert.ok(errors.includes("spatial or temporal scope changed from evidence"));
  assert.ok(errors.includes("scope differs from frozen expectation"));
});

test("execution is restricted to the three installed model names and loopback", () => {
  assert.deepEqual(MODELS, ["qwen3.5:2b", "qwen3.5:4b", "qwen3.5:9b"]);
  assert.equal(OLLAMA_BASE, "http://127.0.0.1:11434");
  assert.deepEqual(OPTIONS, { temperature: 0, num_ctx: 4096, num_predict: 350 });
});
