// Pruebas de la comprobación del diseño del piloto. Los diseños de aquí son SINTÉTICOS y solo
// sirven para probar la herramienta: no son el diseño real del piloto ni anotaciones humanas.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CONFIG } from "../src/config.mjs";
import { DIMENSIONS } from "../src/dimensions.mjs";
import { checkPilotDesign } from "../tools/pilot-design-check.mjs";

const TEMPLATE = JSON.parse(readFileSync(new URL("../pilot/design-template.json", import.meta.url), "utf8"));

function syntheticDesign({ unitsPerResponse = 8, obligationResponses = 10 } = {}) {
  const cycle = ["SUPPORTED", "NOT_SUPPORTED", "NOT_APPLICABLE"];
  return {
    responses: Array.from({ length: 12 }, (_, r) => ({
      responseId: `SYN-P${r + 1}`,
      plannedUnits: Array.from({ length: unitsPerResponse }, (_, u) => ({
        unitId: `U${u + 1}`,
        planned: Object.fromEntries(DIMENSIONS.map((d, k) => [d.id, cycle[(r + u + k) % 3]])),
      })),
      activatedObligations: r < obligationResponses ? Object.fromEntries(CONFIG.criticalObligations.map((o, k) => [o, (r + k) % 2 ? "FULFILLED" : "OMITTED"])) : {},
    })),
  };
}

test("the empty template fails the design check and lists what is missing", () => {
  const r = checkPilotDesign(TEMPLATE);
  assert.equal(r.designOk, false);
  assert.equal(r.clusters, 12);
  assert.ok(r.problems.some((p) => p.problem === "NO_PLANNED_UNITS"));
  assert.ok(r.problems.some((p) => p.problem === "OBLIGATION_TOO_RARE"));
  assert.match(r.guarantee, /^NONE/);
});

test("a synthetic design with enough applicable units and variation passes, without any guarantee", () => {
  const r = checkPilotDesign(syntheticDesign());
  assert.deepEqual(r.problems, []);
  assert.equal(r.designOk, true);
  assert.match(r.guarantee, /no garantiza/);
});

test("too few units per response leaves dimensions without enough applicable units", () => {
  const r = checkPilotDesign(syntheticDesign({ unitsPerResponse: 1 }));
  assert.ok(r.problems.some((p) => p.problem === "TOO_FEW_APPLICABLE_UNITS"));
});

test("an obligation active in fewer than 10 of 12 responses is flagged", () => {
  const r = checkPilotDesign(syntheticDesign({ obligationResponses: 9 }));
  assert.ok(r.problems.some((p) => p.problem === "OBLIGATION_TOO_RARE"));
});

test("a dimension without planned NOT_SUPPORTED units is flagged as lacking variation", () => {
  const d = syntheticDesign();
  for (const r of d.responses) for (const u of r.plannedUnits) if (u.planned.D5 === "NOT_SUPPORTED") u.planned.D5 = "SUPPORTED";
  const r = checkPilotDesign(d);
  assert.ok(r.problems.some((p) => p.problem === "TOO_LITTLE_VARIATION" && p.dimension === "D5" && p.label === "NOT_SUPPORTED"));
});

test("applicability variability: a dimension that is always applicable is flagged", () => {
  const d = syntheticDesign();
  for (const r of d.responses) for (const u of r.plannedUnits) if (u.planned.D1 === "NOT_APPLICABLE") u.planned.D1 = "SUPPORTED";
  const r = checkPilotDesign(d);
  assert.ok(r.problems.some((p) => p.problem === "TOO_LITTLE_APPLICABILITY_VARIATION" && p.dimension === "D1"));
  assert.equal(r.perDimension.D1.NOT_APPLICABLE, 0);
});

test("a label planned in only one or two responses is flagged as concentrated", () => {
  const d = syntheticDesign();
  for (const [i, r] of d.responses.entries()) for (const u of r.plannedUnits) {
    if (u.planned.D6 === "NOT_SUPPORTED" && i > 1) u.planned.D6 = "SUPPORTED";
  }
  const r = checkPilotDesign(d);
  assert.ok(r.problems.some((p) => p.problem === "LABEL_CONCENTRATED_IN_FEW_RESPONSES" && p.dimension === "D6" && p.label === "NOT_SUPPORTED"));
});

test("the distribution of units across responses is reported and excessive concentration is flagged", () => {
  const even = checkPilotDesign(syntheticDesign());
  assert.equal(even.unitDistribution.total, 96);
  assert.equal(even.unitDistribution.min, 8);
  assert.equal(even.unitDistribution.max, 8);
  assert.ok(!even.problems.some((p) => p.problem === "UNITS_CONCENTRATED_IN_ONE_RESPONSE"));
  const d = syntheticDesign({ unitsPerResponse: 2 });
  const big = syntheticDesign({ unitsPerResponse: 40 }).responses[0];
  d.responses[0] = { ...big, responseId: d.responses[0].responseId };
  const r = checkPilotDesign(d);
  assert.ok(r.unitDistribution.maxShareInOneResponse > 0.2);
  assert.ok(r.problems.some((p) => p.problem === "UNITS_CONCENTRATED_IN_ONE_RESPONSE"));
  assert.ok(r.problems.some((p) => p.problem === "APPLICABLE_UNITS_CONCENTRATED"));
});
