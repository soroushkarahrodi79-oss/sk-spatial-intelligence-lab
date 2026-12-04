#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadGeoPackageFeatureCollection } from "./geopackage.mjs";
import {
  DIRECTION_COUNT,
  buildRadialSignature,
  directionalProfile,
  globalMetrics,
  headingFromTo,
} from "./ray-engine.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const PACKAGE = resolve(HERE, "..");
const BUILDING_SHA256 = "37c28d75ddee779831381787264f076a50021a257fa56f7b0d0b900b60147ea4";
const GEOMETRY_SOURCE = "soroushkarahrodi79-oss/mva-isovistas-research@3764c6d61f867acc1dccf9dfa6e8fd45a52057f6:step0/phase2a/src/phase1b/phase1a_input/inputs/buildings_25830.gpkg";

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (!["--gpkg", "--output-dir"].includes(key)) throw new Error(`Unknown argument: ${key}`);
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) throw new Error(`Missing value after ${key}`);
    args[key] = value;
    i += 1;
  }
  if (!args["--gpkg"] || !args["--output-dir"]) {
    throw new Error("Usage: node src/run-diagnostics.mjs --gpkg <original-buildings.gpkg> --output-dir <directory>");
  }
  return { gpkg: resolve(args["--gpkg"]), outputDir: resolve(args["--output-dir"]) };
}

function parseCsvRow(line) {
  const [observerId, context, x, y, meanRay, horizonFraction] = line.split(",");
  return {
    observerId,
    context,
    x25830: Number(x),
    y25830: Number(y),
    phase2aMeanRayM: Number(meanRay),
    phase2aHorizonRayFraction: Number(horizonFraction),
  };
}

async function loadReferenceAnchors() {
  const csv = await readFile(resolve(PACKAGE, "references/phase2a-mean-rays.csv"), "utf8");
  const lines = csv.trim().split(/\r?\n/);
  return lines.slice(1).map(parseCsvRow);
}

function sha256File(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function round(value, places = 6) {
  if (!Number.isFinite(value)) return null;
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function orientAnchor(anchor, obstacleFeatures, coverageExtent, rangeM) {
  const signature = buildRadialSignature({
    obstacles: obstacleFeatures,
    origin: [anchor.x25830, anchor.y25830],
    rangeM,
    coverageExtent,
  });
  if (signature.status !== "OK") return { anchorId: anchor.observerId, status: signature.status, signature };
  const omnidirectional = globalMetrics(signature);
  const headingSweep = [];
  for (let headingDeg = 0; headingDeg < 360; headingDeg += 45) {
    const profile = directionalProfile(signature, headingDeg, 90);
    headingSweep.push({
      headingDegGrid: profile.headingDeg,
      sectors: Object.fromEntries(Object.entries(profile.sectors).map(([key, sector]) => [key, {
        status: sector.status,
        meanDepthM: round(sector.meanDepthM),
        medianDepthM: round(sector.medianDepthM),
        maxDepthM: round(sector.maxDepthM),
        visibleAreaM2: round(sector.visibleAreaM2),
        aperture: round(sector.aperture),
      }])),
      frontPosteriorSignedDelta: round(profile.frontPosteriorSignedDelta),
      frontPosteriorRelativeAsymmetry: round(profile.frontPosteriorRelativeAsymmetry),
      leftRightSignedDelta: round(profile.leftRightSignedDelta),
      lateralRelativeAsymmetry: round(profile.lateralRelativeAsymmetry),
    });
  }
  const frontValues = headingSweep.map((profile) => profile.sectors.front.aperture).filter(Number.isFinite);
  const referenceMean = anchor.phase2aMeanRayM;
  const referenceHorizon = anchor.phase2aHorizonRayFraction;
  const calculatedMeanRay = omnidirectional.meanRayLengthM;
  const calculatedHorizon = signature.rayStatus.filter((status) => status === "RANGE_LIMIT").length / DIRECTION_COUNT;
  return {
    anchorId: anchor.observerId,
    contextLabel: anchor.context,
    originEPSG25830: [anchor.x25830, anchor.y25830],
    status: "OK",
    geometryState: signature.geometryState,
    coverageState: signature.coverageState,
    uncertaintyState: signature.uncertaintyState,
    uncertaintyNote: signature.uncertaintyNote,
    rayStatusCounts: {
      obstacleHit: signature.rayStatus.filter((status) => status === "OBSTACLE_HIT").length,
      rangeLimit: signature.rayStatus.filter((status) => status === "RANGE_LIMIT").length,
      edgeCensored: signature.censoredRayCount,
    },
    M1Omnidirectional: {
      meanRayLengthM: round(omnidirectional.meanRayLengthM),
      radialMeanDepthM: round(omnidirectional.meanDepthM),
      aperture: round(omnidirectional.aperture),
      visibleAreaM2: round(omnidirectional.visibleAreaM2),
    },
    orientationSweep: {
      type: "diagnostic_grid_heading_sweep",
      headingsDegGrid: headingSweep.map((profile) => profile.headingDegGrid),
      note: "Headings are an explicit sensitivity sweep, not field-observed body or travel directions.",
      frontApertureRange: frontValues.length ? [round(Math.min(...frontValues)), round(Math.max(...frontValues))] : null,
      profiles: headingSweep,
    },
    radialSignature: {
      directionCount: signature.directionCount,
      directionConvention: signature.directionConvention,
      depthUnit: "metre",
      depthM: signature.depthsM.map((distance) => round(distance)),
      rayStatus: signature.rayStatus,
    },
    phase2aConformance: {
      referenceOutput: "references/phase2a-mean-rays.csv",
      originalMeanRayM: referenceMean,
      calculatedMeanRayM: round(calculatedMeanRay, 6),
      absoluteDifferenceM: round(Math.abs(calculatedMeanRay - referenceMean), 6),
      originalHorizonFraction: referenceHorizon,
      calculatedHorizonFraction: round(calculatedHorizon, 6),
      horizonDifference: round(Math.abs(calculatedHorizon - referenceHorizon), 6),
      passesPublishedRounding: Math.abs(calculatedMeanRay - referenceMean) <= 0.00051
        && Math.abs(calculatedHorizon - referenceHorizon) <= 0.000051,
    },
  };
}

function angularDifference(a, b) {
  return Math.abs((((a - b) % 360) + 540) % 360 - 180);
}

function buildSequence(anchorsById, sequenceSpec) {
  const poses = sequenceSpec.poses;
  return poses.map((pose, index) => {
    const anchor = anchorsById.get(pose.anchorId);
    if (!anchor || Math.abs(anchor.x25830 - pose.x) > 0.001 || Math.abs(anchor.y25830 - pose.y) > 0.001) {
      throw new Error(`Sequence position ${pose.anchorId} does not match the frozen 2A reference.`);
    }
    const target = poses[index + 1] ?? pose;
    const source = poses[index + 1] ? pose : poses[index - 1];
    const expectedHeading = headingFromTo([source.x, source.y], [target.x, target.y]);
    if (angularDifference(pose.headingDeg, expectedHeading) > 0.001) {
      throw new Error(`Explicit sequence heading for ${pose.anchorId} does not match its coordinate bearing.`);
    }
    const previous = poses[index - 1];
    return {
      sequenceIndex: pose.sequenceIndex,
      anchorId: pose.anchorId,
      x25830: pose.x,
      y25830: pose.y,
      headingDegGrid: pose.headingDeg,
      headingMethod: pose.headingSource,
      distanceFromPreviousM: previous ? round(Math.hypot(pose.x - previous.x, pose.y - previous.y), 3) : null,
    };
  });
}

function csvCell(value) {
  if (value === null || value === undefined || !Number.isFinite(value) && typeof value === "number") return "";
  const string = String(value);
  return /[",\n]/.test(string) ? `"${string.replaceAll('"', '""')}"` : string;
}

async function writeSequenceCsv(outputDir, sequence, diagnosticsById) {
  const headers = [
    "sequence_index", "anchor_id", "x_25830_m", "y_25830_m", "heading_deg_grid", "heading_method",
    "distance_from_previous_m", "m1_global_mean_ray_m", "m1_global_aperture",
    "m2_front_aperture", "m2_front_mean_depth_m", "m2_posterior_aperture", "m2_left_aperture", "m2_right_aperture",
    "m2_front_posterior_delta", "m2_lateral_asymmetry", "delta_front_aperture_from_previous",
    "coverage_state", "geometry_state", "uncertainty_state",
  ];
  const rows = [headers.join(",")];
  let priorAperture = null;
  for (const pose of sequence) {
    const diagnostic = diagnosticsById.get(pose.anchorId);
    const profile = directionalProfile(diagnostic.signature, pose.headingDegGrid, 90);
    const front = profile.sectors.front;
    const posterior = profile.sectors.posterior;
    const left = profile.sectors.left;
    const right = profile.sectors.right;
    const row = [
      pose.sequenceIndex, pose.anchorId, pose.x25830, pose.y25830, pose.headingDegGrid, pose.headingMethod,
      pose.distanceFromPreviousM, round(diagnostic.metrics.meanRayLengthM), round(diagnostic.metrics.aperture),
      round(front.aperture), round(front.meanDepthM), round(posterior.aperture), round(left.aperture), round(right.aperture),
      round(profile.frontPosteriorSignedDelta), round(profile.lateralRelativeAsymmetry),
      priorAperture === null || front.aperture === null ? null : round(front.aperture - priorAperture),
      diagnostic.signature.coverageState, diagnostic.signature.geometryState, diagnostic.signature.uncertaintyState,
    ];
    rows.push(row.map(csvCell).join(","));
    priorAperture = front.aperture;
  }
  await writeFile(resolve(outputDir, "orientation-sequence-profile.csv"), `${rows.join("\n")}\n`, "utf8");
}

async function main() {
  const { gpkg, outputDir } = parseArgs(process.argv.slice(2));
  const gpkgBytes = await readFile(gpkg);
  const inputSha = sha256File(gpkgBytes);
  if (inputSha !== BUILDING_SHA256) {
    throw new Error(`Frozen building input hash mismatch. Expected ${BUILDING_SHA256}, got ${inputSha}.`);
  }
  const featureCollection = loadGeoPackageFeatureCollection(gpkg, { tableName: "edificios_lavapies" });
  const anchors = await loadReferenceAnchors();
  const sequenceSpec = JSON.parse(await readFile(resolve(PACKAGE, "inputs/orientation-sequence.json"), "utf8"));
  const rangeM = 100;
  const diagnostics = anchors.map((anchor) => {
    const signature = buildRadialSignature({
      obstacles: featureCollection,
      origin: [anchor.x25830, anchor.y25830],
      rangeM,
      coverageExtent: featureCollection.bbox,
    });
    if (signature.status !== "OK") throw new Error(`${anchor.observerId}: ${signature.status}`);
    const record = orientAnchor(anchor, featureCollection, featureCollection.bbox, rangeM);
    if (record.status !== "OK" || !record.phase2aConformance.passesPublishedRounding) {
      throw new Error(`${anchor.observerId}: original 2A conformance failed (${JSON.stringify(record.phase2aConformance)})`);
    }
    return { anchor, signature, metrics: globalMetrics(signature), record };
  });
  const anchorRecords = diagnostics.map(({ record }) => record);
  const sequence = buildSequence(new Map(anchors.map((anchor) => [anchor.observerId, anchor])), sequenceSpec);
  await import("node:fs/promises").then(({ mkdir }) => mkdir(outputDir, { recursive: true }));
  const output = {
    schema: "madrid-visual-intelligence.diagnostic.v1",
    engineVersion: "0.1.0",
    phase: "P1.3/P1.4 bounded 2D diagnostic",
    model: "2D building-footprint rays; no EMT street linework, no LiDAR/LoD2, no vegetation or moving objects",
    useLimit: "Diagnostic anchors and explicit orientation sweeps only; not a representative sample, independent field validation, route network, walkability score, perception, or behavior result.",
    metricDefinitions: {
      M1: "360-direction radial signature; mean ray length is arithmetic mean of the 360 uniform depths; aperture is the radially integrated visible area divided by pi*R^2.",
      M2: "90-degree sectors extracted from the same M1 radial signature; no separate line-of-sight prediction or accuracy comparison is implied.",
      heading: "Grid azimuth in EPSG:25830, clockwise from grid north; 0 degrees north, 90 east.",
      sectorAperture: "Sector visible area divided by 0.5*R^2*sector_width_radians; range [0,1] when uncensored.",
    },
    source: {
      geometry: GEOMETRY_SOURCE,
      geometrySha256: inputSha,
      geometryLayer: featureCollection.sourceLayer,
      geometryFeatures: featureCollection.sourceFeatureCount,
      horizontalCrs: featureCollection.crs,
      declaredExtent: featureCollection.bbox,
      geopackageContentsLastChange: featureCollection.containerLastChange,
      geopackageTimestampMeaning: "Container last_change timestamp; not the source layer's acquisition or update date.",
      original2aReferenceOutput: "soroushkarahrodi79-oss/mva-isovistas-research@3764c6d61f867acc1dccf9dfa6e8fd45a52057f6:step0/phase2a/isovist_metrics.csv",
      original2aReferenceOutputSha256: "4515f6611711c3772cdc146a2ce1fdc8fbacb4331962fc3f5450f2d10f7460bb",
      step0VerdictPreserved: "MIXED",
    },
    parameters: { rangeM, rayCount: DIRECTION_COUNT, sectorWidthDeg: 90, headingsDegGrid: [0, 45, 90, 135, 180, 225, 270, 315] },
    original2aConformance: {
      testedAnchors: anchorRecords.length,
      tolerance: "0.00051 m mean ray length and 0.000051 horizon fraction, allowing only for published rounding",
      scope: "The frozen 2A output stores summary mean-ray and horizon fractions, not the 360 individual ray depths. The comparison is at those summaries only. Original 2A aperture uses a corner-augmented polygon; P1 aperture integrates the 360-ray radial signature and is not treated as an equivalent value.",
      allPass: anchorRecords.every((record) => record.phase2aConformance.passesPublishedRounding),
      rows: anchorRecords.map((record) => ({ anchorId: record.anchorId, ...record.phase2aConformance })),
    },
    anchors: anchorRecords,
    orientationSequence: {
      id: sequenceSpec.id,
      points: sequence,
      outputCsv: "orientation-sequence-profile.csv",
      source: "inputs/orientation-sequence.json",
      note: "Ordered geometric observer poses with headings derived from consecutive coordinates; sequence does not assert that a pedestrian route is traversable.",
    },
  };
  await writeFile(resolve(outputDir, "anchor-diagnostics.json"), `${JSON.stringify(output, null, 2)}\n`, "utf8");
  const diagnosticsById = new Map(diagnostics.map((item) => [item.anchor.observerId, item]));
  await writeSequenceCsv(outputDir, sequence, diagnosticsById);
  console.log(JSON.stringify({
    anchorCount: anchorRecords.length,
    inputSha256: inputSha,
    original2aConformance: output.original2aConformance.allPass ? "PASS" : "FAIL",
    outputFiles: ["anchor-diagnostics.json", "orientation-sequence-profile.csv"],
    step0Verdict: "MIXED",
  }, null, 2));
}

main().catch((error) => {
  console.error(error.stack ?? error.message);
  process.exitCode = 1;
});
