// Pruebas de α de Krippendorff, acuerdo específico, bootstrap, alineación y puerta de fiabilidad.
// Todos los datos son sintéticos o el ejemplo publicado por Krippendorff; ninguno es una
// anotación humana real.
import assert from "node:assert/strict";
import test from "node:test";
import { alignSegments } from "../src/align.mjs";
import { CONFIG, REVIEWERS, ETHICS, assertReviewersConfirmed, assertPilotMayStart, pilotStartBlockers } from "../src/config.mjs";
import { CRITICAL_DIMENSIONS, DIMENSIONS, OBLIGATIONS } from "../src/dimensions.mjs";
import { bootstrapAlpha, bootstrapAlphaByResponse, krippendorffAlpha, specificAgreement } from "../src/krippendorff.mjs";
import { dimensionReliability, obligationReliability, reliabilityGate, unitsFor, validateAnnotations } from "../src/reliability.mjs";

const close = (a, b, tol = 0.0005) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

// Krippendorff, K. (2011). Computing Krippendorff's alpha-reliability (versión 2011-01-25),
// ejemplo de 4 observadores × 12 unidades con datos ausentes. Valores publicados:
// nominal 0,743; ordinal 0,815; intervalo 0,849; razón 0,797.
const _ = null;
const A = [1, 2, 3, 3, 2, 1, 4, 1, 2, _, _, _];
const B = [1, 2, 3, 3, 2, 2, 4, 1, 2, 5, _, 3];
const C = [_, 3, 3, 3, 2, 3, 4, 2, 2, 5, 1, _];
const D = [1, 2, 3, 3, 2, 4, 4, 1, 2, 5, 1, _];
const PUBLISHED = A.map((__, i) => [A[i], B[i], C[i], D[i]]);

test("reproduces Krippendorff's published example for the four metrics", () => {
  close(krippendorffAlpha(PUBLISHED, { level: "nominal" }).alpha, 0.743);
  close(krippendorffAlpha(PUBLISHED, { level: "ordinal" }).alpha, 0.815);
  close(krippendorffAlpha(PUBLISHED, { level: "interval" }).alpha, 0.849);
  close(krippendorffAlpha(PUBLISHED, { level: "ratio" }).alpha, 0.797);
  const r = krippendorffAlpha(PUBLISHED);
  assert.equal(r.excludedUnits, 1, "unit 12 has a single value and is not pairable");
  assert.equal(r.pairableValues, 40);
});

test("perfect agreement with variation gives alpha = 1", () => {
  assert.equal(krippendorffAlpha([["S", "S"], ["N", "N"], ["S", "S"]]).alpha, 1);
});

test("no variation leaves alpha undefined instead of 1 or 0", () => {
  const r = krippendorffAlpha([["S", "S"], ["S", "S"], ["S", "S"]]);
  assert.equal(r.alpha, null);
  assert.equal(r.status, "UNDEFINED_NO_VARIATION");
});

test("no pairable unit leaves alpha undefined", () => {
  const r = krippendorffAlpha([["S", null], [null, "N"]]);
  assert.equal(r.alpha, null);
  assert.equal(r.status, "UNDEFINED_NO_PAIRABLE_DATA");
});

test("hand-computed two-coder nominal case", () => {
  // 4 unidades: (a,a) (a,b) (b,b) (b,b). o_aa=2, o_ab=o_ba=1, o_bb=4; n_a=3, n_b=5, n=8.
  // D_o = 2/8 = 0,25; D_e = 2·3·5/(8·7) = 30/56; α = 1 − 0,25·56/30 = 0,5333...
  close(krippendorffAlpha([["a", "a"], ["a", "b"], ["b", "b"], ["b", "b"]]).alpha, 1 - (0.25 * 56) / 30, 1e-12);
});

test("rare category: high raw agreement can coexist with low alpha (prevalence paradox)", () => {
  const units = [...Array.from({ length: 47 }, () => ["S", "S"]), ["S", "N"], ["N", "S"], ["N", "N"]];
  const a = krippendorffAlpha(units).alpha;
  assert.ok(a < 0.667, `alpha ${a}`);
  const sp = specificAgreement(units, "N");
  close(sp.positive, 2 / 4, 1e-12);
  assert.ok(sp.negative > 0.97);
});

test("bootstrap interval is reproducible with a seed and brackets the point estimate", () => {
  const b1 = bootstrapAlpha(PUBLISHED, { replicates: 500, seed: 7 });
  const b2 = bootstrapAlpha(PUBLISHED, { replicates: 500, seed: 7 });
  assert.deepEqual(b1, b2);
  assert.equal(b1.method, "BY_UNIT");
  const point = krippendorffAlpha(PUBLISHED).alpha;
  assert.ok(b1.lower <= point && point <= b1.upper);
});

test("segment alignment pairs overlapping spans one-to-one and leaves the rest for reconciliation", () => {
  const a = [{ id: "a1", start: 0, end: 40 }, { id: "a2", start: 41, end: 90 }, { id: "a3", start: 91, end: 120 }];
  const b = [{ id: "b1", start: 0, end: 42 }, { id: "b2", start: 41, end: 70 }, { id: "b3", start: 71, end: 90 }];
  const r = alignSegments(a, b);
  assert.deepEqual(r.pairs.map((p) => [p.a, p.b]), [["a1", "b1"], ["a2", "b2"]]);
  assert.deepEqual(r.onlyA, ["a3"]);
  assert.deepEqual(r.onlyB, ["b3"]);
  close(r.segmentationAgreement, 2 / 4, 1e-12);
});

// ---------------------------------------------------------------------------------------------
// Datos SINTÉTICOS. Los evaluadores se llaman SYNTHETIC_RATER_A/B para que nunca se confundan con
// personas reales: no hay anotaciones humanas en este repositorio.
const RA = "SYNTHETIC_RATER_A";
const RB = "SYNTHETIC_RATER_B";
const RATERS = [RA, RB];
const RESPONSES = Array.from({ length: 12 }, (_, i) => `SYN-R${String(i + 1).padStart(2, "0")}`);
const UNITS_PER_RESPONSE = 6;
const UNIVERSE = RESPONSES.flatMap((r) => Array.from({ length: UNITS_PER_RESPONSE }, (_, j) => ({ responseId: r, unitId: `U00${j + 1}` })));
const CYCLE = ["NOT_APPLICABLE", "SUPPORTED", "NOT_SUPPORTED"];

function synthAnnotations({ disagreeIn = null, notEvaluableIn = null } = {}) {
  const out = [];
  for (const d of DIMENSIONS) {
    UNIVERSE.forEach((u, i) => {
      let base = CYCLE[i % 3];
      if (d.id === notEvaluableIn && i % 3 === 2) base = "NOT_EVALUABLE";
      out.push({ annotator: RA, responseId: u.responseId, unitId: u.unitId, dimension: d.id, label: base });
      let other = base;
      if (d.id === disagreeIn && i % 2 === 0) other = base === "SUPPORTED" ? "NOT_SUPPORTED" : "SUPPORTED";
      out.push({ annotator: RB, responseId: u.responseId, unitId: u.unitId, dimension: d.id, label: other });
    });
  }
  return out;
}

function synthObligations({ disagreeIn = null } = {}) {
  const out = [];
  for (const id of Object.keys(OBLIGATIONS)) {
    RESPONSES.forEach((r, i) => {
      const base = i % 2 ? "FULFILLED" : "OMITTED";
      out.push({ annotator: RA, responseId: r, obligationId: id, label: base });
      out.push({ annotator: RB, responseId: r, obligationId: id, label: id === disagreeIn && i % 3 === 0 ? (base === "FULFILLED" ? "OMITTED" : "FULFILLED") : base });
    });
  }
  return out;
}

const perDimension = (ann) => Object.fromEntries(DIMENSIONS.map((d) => [d.id, dimensionReliability(ann, d.id, RATERS, UNIVERSE)]));
const perObligation = (ann) => Object.fromEntries(Object.keys(OBLIGATIONS).map((id) => [id, obligationReliability(ann, id, RATERS, RESPONSES)]));

test("frozen configuration: thresholds and the nine critical dimensions", () => {
  assert.equal(CONFIG.thresholds.exploratoryAlpha, 0.667);
  assert.equal(CONFIG.thresholds.targetAlphaLater, 0.8);
  assert.deepEqual(CONFIG.criticalDimensions, DIMENSIONS.map((d) => d.id));
  assert.deepEqual(CRITICAL_DIMENSIONS, DIMENSIONS.map((d) => d.id));
  assert.equal(DIMENSIONS.length, 9);
  assert.deepEqual([...CONFIG.criticalObligations].sort(), Object.keys(OBLIGATIONS).sort());
  assert.ok(Object.isFrozen(CONFIG.thresholds));
});

test("reviewers are pending and real-annotation processing is refused", () => {
  assert.equal(REVIEWERS.status, "HUMAN_REVIEWERS_PENDING");
  for (const v of Object.values(REVIEWERS.roles)) assert.equal(v, false, "no participant may be invented");
  assert.throws(() => assertReviewersConfirmed(), /HUMAN_REVIEWERS_PENDING/);
});

test("public reviewer registry refuses names or contacts", () => {
  const withName = { status: "CONFIRMED", roles: { R1: "Ana", R2: true, ADJUDICATOR: true } };
  assert.throws(() => assertReviewersConfirmed(withName), /PERSONAL_DATA_NOT_ALLOWED/);
  const allowed = { status: "CONFIRMED", roles: { R1: true, R2: true, ADJUDICATOR: true } };
  assert.doesNotThrow(() => assertReviewersConfirmed(allowed));
});

test("pilot start is blocked by both HUMAN_REVIEWERS_PENDING and ETHICS_REVIEW_PENDING", () => {
  assert.equal(ETHICS.status, "ETHICS_REVIEW_PENDING");
  assert.deepEqual(pilotStartBlockers(), ["HUMAN_REVIEWERS_PENDING", "ETHICS_REVIEW_PENDING"]);
  assert.throws(() => assertPilotMayStart(), /PILOT_BLOCKED: HUMAN_REVIEWERS_PENDING, ETHICS_REVIEW_PENDING/);
  const reviewersOk = { status: "CONFIRMED", roles: { R1: true, R2: true, ADJUDICATOR: true } };
  // Evaluadores confirmados no bastan: ética sigue bloqueando.
  assert.deepEqual(pilotStartBlockers(reviewersOk, ETHICS), ["ETHICS_REVIEW_PENDING"]);
  // Un APPROVED sin registro privado de la aprobación tampoco basta.
  assert.deepEqual(pilotStartBlockers(reviewersOk, { status: "APPROVED", privateApprovalRecord: false }), ["ETHICS_REVIEW_PENDING"]);
  assert.deepEqual(pilotStartBlockers(reviewersOk, { status: "APPROVED", privateApprovalRecord: true }), []);
});

test("regression: U001 in two different responses are two different units", () => {
  const ann = [
    { annotator: RA, responseId: "SYN-R01", unitId: "U001", dimension: "D2", label: "SUPPORTED" },
    { annotator: RB, responseId: "SYN-R01", unitId: "U001", dimension: "D2", label: "SUPPORTED" },
    { annotator: RA, responseId: "SYN-R02", unitId: "U001", dimension: "D2", label: "NOT_SUPPORTED" },
    { annotator: RB, responseId: "SYN-R02", unitId: "U001", dimension: "D2", label: "SUPPORTED" },
  ];
  const universe = [{ responseId: "SYN-R01", unitId: "U001" }, { responseId: "SYN-R02", unitId: "U001" }];
  const units = unitsFor(ann, "D2", RATERS, universe);
  assert.equal(units.length, 2);
  assert.deepEqual(units.map((u) => u.values), [["SUPPORTED", "SUPPORTED"], ["NOT_SUPPORTED", "SUPPORTED"]]);
  const v = validateAnnotations(ann, { expectedUnits: universe, annotators: RATERS, scopes: ["D2"], labels: ["SUPPORTED", "NOT_SUPPORTED", "NOT_APPLICABLE", "NOT_EVALUABLE"] });
  assert.equal(v.ok, true);
  assert.deepEqual(v.duplicates, []);
});

test("duplicate annotations are detected and refused", () => {
  const ann = [
    { annotator: RA, responseId: "SYN-R01", unitId: "U001", dimension: "D2", label: "SUPPORTED" },
    { annotator: RA, responseId: "SYN-R01", unitId: "U001", dimension: "D2", label: "NOT_SUPPORTED" },
  ];
  const universe = [{ responseId: "SYN-R01", unitId: "U001" }];
  const v = validateAnnotations(ann, { expectedUnits: universe, annotators: RATERS, scopes: ["D2"], labels: ["SUPPORTED", "NOT_SUPPORTED"] });
  assert.equal(v.ok, false);
  assert.equal(v.duplicates.length, 1);
  assert.throws(() => unitsFor(ann, "D2", RATERS, universe), /duplicada/);
});

test("absences and units outside the expected universe are reported, never imputed", () => {
  const universe = [{ responseId: "SYN-R01", unitId: "U001" }, { responseId: "SYN-R01", unitId: "U002" }];
  const ann = [
    { annotator: RA, responseId: "SYN-R01", unitId: "U001", dimension: "D2", label: "SUPPORTED" },
    { annotator: RB, responseId: "SYN-R01", unitId: "U001", dimension: "D2", label: "SUPPORTED" },
    { annotator: RA, responseId: "SYN-R01", unitId: "U002", dimension: "D2", label: "SUPPORTED" },
    { annotator: RB, responseId: "SYN-R09", unitId: "U001", dimension: "D2", label: "SUPPORTED" },
  ];
  const v = validateAnnotations(ann, { expectedUnits: universe, annotators: RATERS, scopes: ["D2"], labels: ["SUPPORTED"] });
  assert.deepEqual(v.missing, [{ annotator: RB, responseId: "SYN-R01", unitId: "U002", dimension: "D2" }]);
  assert.equal(v.unexpected.length, 1);
  assert.throws(() => unitsFor(ann, "D2", RATERS, universe), /fuera del universo/);
  const units = unitsFor(ann.slice(0, 3), "D2", RATERS, universe);
  assert.deepEqual(units[1].values, ["SUPPORTED", null]);
});

test("more than 5 % missing values makes the dimension INCOMPLETE_ANNOTATION", () => {
  const ann = synthAnnotations().filter((a) => !(a.annotator === RB && a.dimension === "D4" && a.responseId === "SYN-R01"));
  const r = dimensionReliability(ann, "D4", RATERS, UNIVERSE);
  assert.equal(r.applicability.status, "INCOMPLETE_ANNOTATION");
});

test("perfect synthetic agreement on all dimensions and obligations passes the gate", () => {
  const gate = reliabilityGate({ dimensions: perDimension(synthAnnotations()), obligations: perObligation(synthObligations()) });
  assert.deepEqual(gate.blocking, []);
  assert.equal(gate.instrumentUsableForConclusions, true);
  assert.equal("meanAlpha" in gate, false, "no synthetic score");
});

test("each of the nine dimensions blocks the gate on its own", () => {
  const obligations = perObligation(synthObligations());
  for (const d of DIMENSIONS) {
    const gate = reliabilityGate({ dimensions: perDimension(synthAnnotations({ disagreeIn: d.id })), obligations });
    assert.deepEqual(gate.blocking, [d.id], d.id);
    assert.equal(gate.instrumentUsableForConclusions, false, d.id);
  }
});

test("high agreement on claims does not hide disagreement on a critical omission", () => {
  const dims = perDimension(synthAnnotations());
  for (const d of DIMENSIONS) assert.equal(dims[d.id].verdict.alpha, 1);
  const gate = reliabilityGate({ dimensions: dims, obligations: perObligation(synthObligations({ disagreeIn: "OBL_GRANTED_NOT_BUILT" })) });
  assert.deepEqual(gate.blocking, ["OBL_GRANTED_NOT_BUILT"]);
  assert.equal(gate.instrumentUsableForConclusions, false);
});

test("missing obligation annotations block the gate", () => {
  const gate = reliabilityGate({ dimensions: perDimension(synthAnnotations()), obligations: {} });
  assert.equal(gate.blocking.length, Object.keys(OBLIGATIONS).length);
});

test("too many NOT_EVALUABLE labels block a dimension even with perfect agreement", () => {
  const r = dimensionReliability(synthAnnotations({ notEvaluableIn: "D5" }), "D5", RATERS, UNIVERSE);
  assert.equal(r.verdict.alpha, 1);
  assert.equal(r.verdict.status, "EXCESS_NOT_EVALUABLE");
});

test("an alpha above threshold whose response-level interval crosses it is INDETERMINATE", () => {
  // Una discrepancia cada 8 unidades: α puntual por encima de 0,667, pero con 12 respuestas el
  // límite inferior del intervalo por respuesta cae por debajo.
  const ann = [];
  UNIVERSE.forEach((u, i) => {
    const base = i % 2 ? "SUPPORTED" : "NOT_SUPPORTED";
    ann.push({ annotator: RA, responseId: u.responseId, unitId: u.unitId, dimension: "D2", label: base });
    ann.push({ annotator: RB, responseId: u.responseId, unitId: u.unitId, dimension: "D2", label: i % 8 === 0 ? (base === "SUPPORTED" ? "NOT_SUPPORTED" : "SUPPORTED") : base });
  });
  const r = dimensionReliability(ann, "D2", RATERS, UNIVERSE);
  assert.ok(r.verdict.alpha >= 0.667, `alpha ${r.verdict.alpha}`);
  assert.ok(r.verdict.ciByResponse.lower < 0.667, `lower ${r.verdict.ciByResponse.lower}`);
  assert.equal(r.verdict.status, "INDETERMINATE");
  assert.equal(r.verdict.ciByResponse.clusters, 12);
  assert.equal(r.verdict.ciByUnitSensitivity.method, "BY_UNIT");
});

test("response-level bootstrap resamples whole responses and is reproducible", () => {
  // Respuestas internamente homogéneas: R01-R06 sin desacuerdo, R07-R12 con desacuerdo total.
  const units = [];
  RESPONSES.forEach((r, i) => {
    for (let j = 0; j < 4; j++) {
      const v = j % 2 ? "S" : "N";
      units.push({ responseId: r, values: i < 6 ? [v, v] : [v, v === "S" ? "N" : "S"] });
    }
  });
  const a = bootstrapAlphaByResponse(units, { replicates: 500, seed: 3 });
  const b = bootstrapAlphaByResponse(units, { replicates: 500, seed: 3 });
  assert.deepEqual(a, b);
  const byUnit = bootstrapAlpha(units.map((u) => u.values), { replicates: 500, seed: 3 });
  assert.ok(a.upper - a.lower >= byUnit.upper - byUnit.lower, "clustered interval should not be narrower here");
});

test("NOT_APPLICABLE does not inflate the verdict alpha, and too few units are flagged", () => {
  const universe = Array.from({ length: 40 }, (_, u) => ({ responseId: `SYN-R${u % 12}`, unitId: `U${u}` }));
  const ann = [];
  universe.forEach((x, u) => {
    const lab = u < 36 ? "NOT_APPLICABLE" : "SUPPORTED";
    ann.push({ annotator: RA, ...x, dimension: "D2", label: lab });
    ann.push({ annotator: RB, ...x, dimension: "D2", label: u === 39 ? "NOT_SUPPORTED" : lab });
  });
  const r = dimensionReliability(ann, "D2", RATERS, universe);
  assert.equal(r.verdict.pairableUnits, 4);
  assert.equal(r.verdict.status, "INSUFFICIENT_DATA");
  assert.equal(r.applicability.alpha, 1);
});
