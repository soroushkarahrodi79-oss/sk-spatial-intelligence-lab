import test from "node:test";
import assert from "node:assert/strict";
import {
  buildRadialSignature,
  directionalProfile,
  extractSector,
  globalMetrics,
  headingFromTo,
} from "../src/ray-engine.mjs";
import { extent, polygon, syntheticScenarios } from "./scenarios.mjs";

const origin = [0, 0];
const rangeM = 100;
const signature = (obstacles, options = {}) => buildRadialSignature({ obstacles, origin, rangeM, coverageExtent: extent, ...options });
const almost = (actual, expected, tolerance = 1e-8) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected} ± ${tolerance}`);

test("open space has a complete 360-ray signature and normalized aperture 1", () => {
  const result = signature(syntheticScenarios.openSpace);
  assert.equal(result.status, "OK");
  assert.equal(result.depthsM.length, 360);
  assert.ok(result.depthsM.every((distance) => distance === 100));
  assert.ok(result.rayStatus.every((status) => status === "RANGE_LIMIT"));
  const global = globalMetrics(result);
  almost(global.meanRayLengthM, 100);
  almost(global.aperture, 1);
  almost(global.visibleAreaM2, Math.PI * 100 ** 2, 1e-8);
});

test("straight street distinguishes longitudinal and lateral exposure", () => {
  const result = signature(syntheticScenarios.straightStreet);
  assert.equal(result.status, "OK");
  const profile = directionalProfile(result, 90, 90);
  assert.ok(profile.sectors.front.meanDepthM > profile.sectors.left.meanDepthM);
  almost(profile.sectors.left.aperture, profile.sectors.right.aperture, 1e-10);
  almost(profile.frontPosteriorSignedDelta, 0, 1e-10);
  assert.ok(profile.sectors.front.aperture >= 0 && profile.sectors.front.aperture <= 1);
});

test("intersection leaves four cardinal streets open and blocks diagonal corners", () => {
  const result = signature(syntheticScenarios.intersection);
  for (const bearing of [0, 90, 180, 270]) almost(result.depthsM[bearing], 100);
  for (const bearing of [45, 135, 225, 315]) assert.ok(result.depthsM[bearing] < 13);
});

test("dead end has lower front than posterior exposure", () => {
  const result = signature(syntheticScenarios.deadEnd);
  const profile = directionalProfile(result, 90, 90);
  assert.ok(profile.sectors.front.meanDepthM < profile.sectors.posterior.meanDepthM);
  assert.ok(profile.frontPosteriorRelativeAsymmetry > 0);
});

test("plaza is bounded and radially non-uniform", () => {
  const result = signature(syntheticScenarios.plaza);
  const global = globalMetrics(result);
  assert.ok(global.aperture > 0 && global.aperture < 1);
  assert.ok(Math.max(...result.depthsM) > Math.min(...result.depthsM));
});

test("observer close to a facade sees the expected two metre first hit", () => {
  const result = signature(syntheticScenarios.nearFacade);
  almost(result.depthsM[90], 2);
  almost(result.depthsM[270], 100);
});

test("orientation changes sector extraction without changing the radial signature or M1", () => {
  const result = signature(syntheticScenarios.nearFacade);
  const before = [...result.depthsM];
  const globalBefore = globalMetrics(result);
  const east = directionalProfile(result, 90, 90);
  const west = directionalProfile(result, 270, 90);
  assert.deepEqual(result.depthsM, before);
  assert.deepEqual(globalMetrics(result), globalBefore);
  assert.ok(east.sectors.front.meanDepthM < west.sectors.front.meanDepthM);
});

test("rotating geometry rotates its radial signature while preserving values", () => {
  const source = signature(syntheticScenarios.nearFacade);
  const rotated = syntheticScenarios.nearFacade.map((geometry) => ({
    type: "Polygon",
    coordinates: geometry.coordinates.map((ring) => ring.map(([x, y]) => [-y, x])),
  }));
  const target = signature(rotated);
  for (let bearing = 0; bearing < 360; bearing += 1) {
    almost(target.depthsM[bearing], source.depthsM[(bearing + 90) % 360], 1e-8);
  }
  almost(globalMetrics(target).aperture, globalMetrics(source).aperture, 1e-10);
});

test("sector crossing north wraps from 340 to 20 degrees and stays normalized", () => {
  const result = signature([polygon(-5, 50, 5, 80)]);
  const sector = extractSector(result, { centerBearingDeg: 0, widthDeg: 40, id: "north-wrap" });
  assert.equal(sector.status, "AVAILABLE");
  assert.equal(sector.startBearingDeg, 340);
  assert.equal(sector.endBearingDeg, 20);
  assert.ok(sector.aperture >= 0 && sector.aperture <= 1);
  assert.ok(sector.aperture < 1);
});

test("declared extent clips rays and prevents a false open-space aperture", () => {
  const result = signature([], { coverageExtent: [-20, -20, 20, 20] });
  assert.equal(result.coverageState, "RANGE_CROSSES_DECLARED_BOUNDARY");
  assert.equal(result.uncertaintyState, "EDGE_CENSORED");
  assert.equal(result.censoredRayCount, 360);
  const sector = extractSector(result, { centerBearingDeg: 0, widthDeg: 90 });
  assert.equal(sector.status, "COVERAGE_CENSORED");
  assert.equal(sector.aperture, null);
});

test("invalid self-intersecting geometry returns a state instead of fabricated metrics", () => {
  const bowTie = {
    type: "Polygon",
    coordinates: [[[0, 0], [10, 10], [0, 10], [10, 0], [0, 0]]],
  };
  const result = signature([bowTie]);
  assert.equal(result.status, "INVALID_GEOMETRY");
  assert.equal(result.geometryState, "INVALID_LOCAL_GEOMETRY");
  assert.equal(result.depthsM, null);
});

test("origin outside declared extent is explicitly unknown and sector metrics are withheld", () => {
  const result = buildRadialSignature({ obstacles: [], origin: [250, 250], rangeM, coverageExtent: extent });
  assert.equal(result.coverageState, "ORIGIN_OUTSIDE_DECLARED_BOUNDS");
  assert.equal(result.censoredRayCount, 360);
  assert.equal(globalMetrics(result).aperture, null);
});

test("radial signature is deterministic and headings are grid-north clockwise bearings", () => {
  const first = signature(syntheticScenarios.intersection);
  const second = signature(syntheticScenarios.intersection);
  assert.deepEqual(first, second);
  assert.equal(headingFromTo([0, 0], [0, 10]), 0);
  assert.equal(headingFromTo([0, 0], [10, 0]), 90);
  assert.equal(headingFromTo([0, 0], [0, -10]), 180);
  assert.equal(headingFromTo([0, 0], [-10, 0]), 270);
});
