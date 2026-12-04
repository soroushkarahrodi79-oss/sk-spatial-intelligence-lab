// Pruebas de α de Krippendorff, acuerdo específico, bootstrap, alineación y puerta de fiabilidad.
// Todos los datos son sintéticos o el ejemplo publicado por Krippendorff; ninguno es una
// anotación humana real.
import assert from "node:assert/strict";
import test from "node:test";
import { alignSegments } from "../src/align.mjs";
import { CRITICAL_DIMENSIONS, DIMENSIONS } from "../src/dimensions.mjs";
import { bootstrapAlpha, krippendorffAlpha, specificAgreement } from "../src/krippendorff.mjs";
import { dimensionReliability, reliabilityGate } from "../src/reliability.mjs";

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

function syntheticAnnotations({ lowDimension, units = 30 }) {
  // Dos evaluadores SINTÉTICOS (no humanos): coinciden siempre salvo en la dimensión indicada,
  // donde discrepan en la mitad de las unidades.
  const out = [];
  for (const d of DIMENSIONS) {
    for (let u = 0; u < units; u++) {
      const base = u % 3 === 0 ? "NOT_APPLICABLE" : u % 3 === 1 ? "SUPPORTED" : "NOT_SUPPORTED";
      out.push({ annotator: "R1", unitId: `u${u}`, dimension: d.id, label: base });
      let other = base;
      if (d.id === lowDimension && u % 2 === 0) other = base === "SUPPORTED" ? "NOT_SUPPORTED" : base === "NOT_SUPPORTED" ? "SUPPORTED" : "SUPPORTED";
      out.push({ annotator: "R2", unitId: `u${u}`, dimension: d.id, label: other });
    }
  }
  return out;
}

test("a critical dimension below threshold blocks the instrument even if all others are perfect", () => {
  const critical = CRITICAL_DIMENSIONS[0];
  const ann = syntheticAnnotations({ lowDimension: critical });
  const per = Object.fromEntries(DIMENSIONS.map((d) => [d.id, dimensionReliability(ann, d.id, ["R1", "R2"])]));
  for (const d of DIMENSIONS) if (d.id !== critical) assert.equal(per[d.id].verdict.alpha, 1);
  const gate = reliabilityGate(per);
  assert.deepEqual(gate.blockingCriticalDimensions, [critical]);
  assert.equal(gate.instrumentUsableForConclusions, false);
  assert.equal("meanAlpha" in gate, false, "no synthetic score");
});

test("a non-critical dimension below threshold is reported unusable but does not block", () => {
  const nonCritical = DIMENSIONS.find((d) => !d.critical).id;
  const ann = syntheticAnnotations({ lowDimension: nonCritical });
  const per = Object.fromEntries(DIMENSIONS.map((d) => [d.id, dimensionReliability(ann, d.id, ["R1", "R2"])]));
  const gate = reliabilityGate(per);
  assert.equal(gate.dimensions[nonCritical].usable, false);
  assert.equal(gate.instrumentUsableForConclusions, true);
});

test("NOT_APPLICABLE does not inflate the verdict alpha, and too few units are flagged", () => {
  const ann = [];
  for (let u = 0; u < 40; u++) {
    const lab = u < 36 ? "NOT_APPLICABLE" : "SUPPORTED";
    ann.push({ annotator: "R1", unitId: `u${u}`, dimension: "D2", label: lab });
    ann.push({ annotator: "R2", unitId: `u${u}`, dimension: "D2", label: u === 39 ? "NOT_SUPPORTED" : lab });
  }
  const r = dimensionReliability(ann, "D2", ["R1", "R2"]);
  assert.equal(r.verdict.pairableUnits, 4);
  assert.equal(r.verdict.status, "INSUFFICIENT_DATA");
  assert.equal(r.applicability.alpha, 1);
});

test("missing annotations are counted, not imputed", () => {
  const ann = [
    { annotator: "R1", unitId: "u1", dimension: "D2", label: "SUPPORTED" },
    { annotator: "R2", unitId: "u1", dimension: "D2", label: "SUPPORTED" },
    { annotator: "R1", unitId: "u2", dimension: "D2", label: "NOT_SUPPORTED" },
  ];
  const r = dimensionReliability(ann, "D2", ["R1", "R2"]);
  assert.equal(r.applicability.missingValues, 1);
  assert.equal(r.applicability.excludedUnits, 1);
});
