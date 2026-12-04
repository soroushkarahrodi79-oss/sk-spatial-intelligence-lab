export const ENGINE_VERSION = "0.1.0";
export const DIRECTION_COUNT = 360;
const DEG = Math.PI / 180;
const EPS = 1e-9;

const normalizeBearing = (degrees) => ((degrees % 360) + 360) % 360;
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];

function geometryPolygons(geometry) {
  if (!geometry) return null;
  if (geometry.type === "Polygon") return [geometry.coordinates];
  if (geometry.type === "MultiPolygon") return geometry.coordinates;
  return null;
}

function collectFeatures(input) {
  if (input?.type === "FeatureCollection" && Array.isArray(input.features)) {
    return input.features.map((feature) => feature.geometry);
  }
  if (input?.type === "Feature") return [input.geometry];
  if (input?.type === "Polygon" || input?.type === "MultiPolygon") return [input];
  if (Array.isArray(input)) return input;
  return null;
}

function boundsOf(polygons) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const polygon of polygons) {
    if (!Array.isArray(polygon)) return null;
    for (const ring of polygon) {
      if (!Array.isArray(ring)) return null;
      for (const point of ring) {
        if (!Array.isArray(point) || point.length < 2 || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) return null;
        minX = Math.min(minX, point[0]);
        minY = Math.min(minY, point[1]);
        maxX = Math.max(maxX, point[0]);
        maxY = Math.max(maxY, point[1]);
      }
    }
  }
  return [minX, minY, maxX, maxY];
}

function orient(a, b, c) {
  return cross([b[0] - a[0], b[1] - a[1]], [c[0] - a[0], c[1] - a[1]]);
}

function onSegment(p, a, b) {
  return Math.abs(orient(a, b, p)) <= 1e-8
    && p[0] >= Math.min(a[0], b[0]) - 1e-8
    && p[0] <= Math.max(a[0], b[0]) + 1e-8
    && p[1] >= Math.min(a[1], b[1]) - 1e-8
    && p[1] <= Math.max(a[1], b[1]) + 1e-8;
}

function segmentsIntersect(a, b, c, d) {
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  if (((o1 > EPS && o2 < -EPS) || (o1 < -EPS && o2 > EPS))
    && ((o3 > EPS && o4 < -EPS) || (o3 < -EPS && o4 > EPS))) return true;
  return (Math.abs(o1) <= EPS && onSegment(c, a, b))
    || (Math.abs(o2) <= EPS && onSegment(d, a, b))
    || (Math.abs(o3) <= EPS && onSegment(a, c, d))
    || (Math.abs(o4) <= EPS && onSegment(b, c, d));
}

function validateRing(ring) {
  if (!Array.isArray(ring) || ring.length < 4) return "ring_has_fewer_than_four_positions";
  if (ring.some((point) => !Array.isArray(point) || point.length < 2
    || !Number.isFinite(point[0]) || !Number.isFinite(point[1]))) return "ring_has_non_finite_xy";
  const first = ring[0];
  const last = ring.at(-1);
  if (Math.hypot(first[0] - last[0], first[1] - last[1]) > 1e-8) return "ring_is_not_closed";
  const open = ring.slice(0, -1);
  if (new Set(open.map((point) => `${point[0]},${point[1]}`)).size < 3) return "ring_has_fewer_than_three_unique_vertices";
  let twiceArea = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    if (Math.hypot(ring[i][0] - ring[i + 1][0], ring[i][1] - ring[i + 1][1]) <= 1e-12) return "ring_has_zero_length_edge";
    twiceArea += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  }
  if (Math.abs(twiceArea) <= 1e-8) return "ring_has_zero_area";
  const edgeCount = ring.length - 1;
  for (let i = 0; i < edgeCount; i += 1) {
    for (let j = i + 1; j < edgeCount; j += 1) {
      if (j === i + 1 || (i === 0 && j === edgeCount - 1)) continue;
      if (segmentsIntersect(ring[i], ring[i + 1], ring[j], ring[j + 1])) return "ring_self_intersects";
    }
  }
  return null;
}

function pointInRing(point, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[j];
    const b = ring[i];
    if (onSegment(point, a, b)) return 0;
    const crosses = (a[1] > point[1]) !== (b[1] > point[1]);
    if (crosses && point[0] < ((b[0] - a[0]) * (point[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside ? 1 : -1;
}

function pointInPolygon(point, rings) {
  const shell = pointInRing(point, rings[0]);
  if (shell <= 0) return shell;
  for (const hole of rings.slice(1)) {
    const inHole = pointInRing(point, hole);
    if (inHole === 0) return 0;
    if (inHole === 1) return -1;
  }
  return 1;
}

function segmentDistanceFromOrigin(a, b) {
  const ex = b[0] - a[0];
  const ey = b[1] - a[1];
  const length2 = ex * ex + ey * ey;
  const u = Math.max(0, Math.min(1, -(a[0] * ex + a[1] * ey) / Math.max(length2, 1e-18)));
  return Math.hypot(a[0] + u * ex, a[1] + u * ey);
}

function castRay(segments, bearingDeg, maxDistanceM) {
  const bearing = bearingDeg * DEG;
  const direction = [Math.sin(bearing), Math.cos(bearing)];
  let closest = maxDistanceM;
  for (const [a, b] of segments) {
    const edge = [b[0] - a[0], b[1] - a[1]];
    const denominator = cross(direction, edge);
    if (Math.abs(denominator) <= 1e-12) continue;
    const t = cross(a, edge) / denominator;
    const u = cross(a, direction) / denominator;
    if (t > 1e-9 && u >= -1e-12 && u <= 1 + 1e-12 && t < closest) closest = t;
  }
  return closest;
}

function rayExitDistance(extent, origin, direction) {
  const [minX, minY, maxX, maxY] = extent;
  const [x, y] = origin;
  if (x < minX || x > maxX || y < minY || y > maxY) return 0;
  const candidates = [];
  if (direction[0] > EPS) candidates.push((maxX - x) / direction[0]);
  if (direction[0] < -EPS) candidates.push((minX - x) / direction[0]);
  if (direction[1] > EPS) candidates.push((maxY - y) / direction[1]);
  if (direction[1] < -EPS) candidates.push((minY - y) / direction[1]);
  return Math.max(0, Math.min(...candidates.filter((distance) => distance >= -EPS)));
}

function sectorSamples(signature, centerBearingDeg, widthDeg) {
  const start = centerBearingDeg - widthDeg / 2;
  const end = centerBearingDeg + widthDeg / 2;
  const bearings = [start];
  for (let tick = Math.floor(start) + 1; tick < end - EPS; tick += 1) bearings.push(tick);
  bearings.push(end);
  return bearings.map((bearing) => {
    const normalized = normalizeBearing(bearing);
    const low = Math.floor(normalized);
    const fraction = normalized - low;
    const high = (low + 1) % DIRECTION_COUNT;
    const distance = signature.depthsM[low] * (1 - fraction) + signature.depthsM[high] * fraction;
    const censored = signature.rayStatus[low] === "EDGE_CENSORED" || signature.rayStatus[high] === "EDGE_CENSORED";
    return { bearingDeg: normalized, distanceM: distance, censored };
  });
}

export function extractSector(signature, { centerBearingDeg, widthDeg, id = "sector" }) {
  if (!signature || signature.status !== "OK") {
    return { id, status: "SIGNATURE_UNAVAILABLE", aperture: null, visibleAreaM2: null, meanDepthM: null };
  }
  if (!Number.isFinite(centerBearingDeg) || !Number.isFinite(widthDeg) || widthDeg <= 0 || widthDeg > 360) {
    throw new RangeError("centerBearingDeg must be finite and widthDeg must be in (0, 360].");
  }
  const center = normalizeBearing(centerBearingDeg);
  const samples = sectorSamples(signature, center, widthDeg);
  let areaM2 = 0;
  let depthIntegralM = 0;
  let censoredIntervals = 0;
  for (let i = 0; i < samples.length - 1; i += 1) {
    const a = samples[i];
    const b = samples[i + 1];
    let deltaDeg = (b.bearingDeg - a.bearingDeg + 360) % 360;
    if (deltaDeg === 0) deltaDeg = 360;
    if (a.censored || b.censored) censoredIntervals += 1;
    const deltaRad = deltaDeg * DEG;
    depthIntegralM += deltaRad * (a.distanceM + b.distanceM) / 2;
    areaM2 += deltaRad * (a.distanceM ** 2 + a.distanceM * b.distanceM + b.distanceM ** 2) / 6;
  }
  const censored = censoredIntervals > 0;
  const aperture = censored ? null : Math.max(0, Math.min(1, areaM2 / (0.5 * signature.rangeM ** 2 * widthDeg * DEG)));
  const sortedDepths = samples.map((sample) => sample.distanceM).sort((a, b) => a - b);
  const middle = Math.floor(sortedDepths.length / 2);
  const medianDepthM = sortedDepths.length % 2
    ? sortedDepths[middle]
    : (sortedDepths[middle - 1] + sortedDepths[middle]) / 2;
  return {
    id,
    status: censored ? "COVERAGE_CENSORED" : "AVAILABLE",
    centerBearingDeg: center,
    startBearingDeg: normalizeBearing(center - widthDeg / 2),
    endBearingDeg: normalizeBearing(center + widthDeg / 2),
    widthDeg,
    sampleCount: samples.length,
    censoredIntervals,
    meanDepthM: censored ? null : depthIntegralM / (widthDeg * DEG),
    medianDepthM,
    minDepthM: Math.min(...sortedDepths),
    maxDepthM: Math.max(...sortedDepths),
    visibleAreaM2: censored ? null : areaM2,
    aperture,
  };
}

export function extractSectors(signature, { headingDeg, sectors }) {
  if (!Number.isFinite(headingDeg)) throw new TypeError("headingDeg must be finite.");
  if (!Array.isArray(sectors)) throw new TypeError("sectors must be an array.");
  return sectors.map((sector) => {
    const centerBearingDeg = headingDeg + (sector.centerOffsetDeg ?? 0);
    return extractSector(signature, { ...sector, centerBearingDeg });
  });
}

export function directionalProfile(signature, headingDeg, sectorWidthDeg = 90) {
  const sectors = extractSectors(signature, {
    headingDeg,
    sectors: [
      { id: "front", centerOffsetDeg: 0, widthDeg: sectorWidthDeg },
      { id: "posterior", centerOffsetDeg: 180, widthDeg: sectorWidthDeg },
      { id: "left", centerOffsetDeg: -90, widthDeg: sectorWidthDeg },
      { id: "right", centerOffsetDeg: 90, widthDeg: sectorWidthDeg },
    ],
  });
  const byId = Object.fromEntries(sectors.map((sector) => [sector.id, sector]));
  const frontBackDelta = byId.front.aperture === null || byId.posterior.aperture === null
    ? null : byId.front.aperture - byId.posterior.aperture;
  const leftRightDelta = byId.left.aperture === null || byId.right.aperture === null
    ? null : byId.left.aperture - byId.right.aperture;
  const relative = (delta, a, b) => delta === null ? null : Math.abs(delta) / Math.max(a + b, 1e-12);
  return {
    headingDeg: normalizeBearing(headingDeg),
    sectorWidthDeg,
    sectors: byId,
    frontPosteriorSignedDelta: frontBackDelta,
    frontPosteriorRelativeAsymmetry: relative(frontBackDelta, byId.front.aperture, byId.posterior.aperture),
    leftRightSignedDelta: leftRightDelta,
    lateralRelativeAsymmetry: relative(leftRightDelta, byId.left.aperture, byId.right.aperture),
  };
}

export function buildRadialSignature({ obstacles, origin, rangeM, coverageExtent = null }) {
  if (!Array.isArray(origin) || origin.length < 2 || !origin.slice(0, 2).every(Number.isFinite)) {
    throw new TypeError("origin must be [x, y] in EPSG:25830 metres.");
  }
  if (!Number.isFinite(rangeM) || rangeM <= 0) throw new RangeError("rangeM must be positive.");
  if (coverageExtent !== null && (!Array.isArray(coverageExtent) || coverageExtent.length !== 4
    || !coverageExtent.every(Number.isFinite) || coverageExtent[0] >= coverageExtent[2] || coverageExtent[1] >= coverageExtent[3])) {
    throw new TypeError("coverageExtent must be [minX, minY, maxX, maxY] or null.");
  }
  const features = collectFeatures(obstacles);
  if (!features) throw new TypeError("obstacles must be GeoJSON Polygon, MultiPolygon, Feature, FeatureCollection, or an array of geometries.");
  const [ox, oy] = origin;
  const localPolygons = [];
  const segments = [];
  const geometryErrors = [];
  for (let featureIndex = 0; featureIndex < features.length; featureIndex += 1) {
    const polygons = geometryPolygons(features[featureIndex]);
    if (!polygons) {
      geometryErrors.push({ featureIndex, reason: "unsupported_geometry_type" });
      continue;
    }
    const bbox = boundsOf(polygons);
    if (!bbox || bbox.some((value) => !Number.isFinite(value))) {
      geometryErrors.push({ featureIndex, reason: "empty_or_non_finite_geometry" });
      continue;
    }
    if (bbox[0] > ox + rangeM + 1 || bbox[2] < ox - rangeM - 1 || bbox[1] > oy + rangeM + 1 || bbox[3] < oy - rangeM - 1) continue;
    for (const polygon of polygons) {
      if (!Array.isArray(polygon) || polygon.length === 0) {
        geometryErrors.push({ featureIndex, reason: "polygon_has_no_rings" });
        continue;
      }
      const localRings = polygon.map((ring) => ring.map(([x, y]) => [x - ox, y - oy]));
      for (let ringIndex = 0; ringIndex < localRings.length; ringIndex += 1) {
        const reason = validateRing(localRings[ringIndex]);
        if (reason) geometryErrors.push({ featureIndex, ringIndex, reason });
      }
      localPolygons.push(localRings);
      for (const ring of localRings) {
        for (let i = 0; i < ring.length - 1; i += 1) {
          const a = ring[i];
          const b = ring[i + 1];
          if (segmentDistanceFromOrigin(a, b) <= rangeM + 1) segments.push([a, b]);
        }
      }
    }
  }
  if (geometryErrors.length) {
    return {
      status: "INVALID_GEOMETRY",
      geometryState: "INVALID_LOCAL_GEOMETRY",
      coverageState: coverageExtent ? "DECLARED_BOUNDS_AVAILABLE" : "EXTENT_UNDECLARED",
      uncertaintyState: "INVALID_INPUT_GEOMETRY",
      errors: geometryErrors.slice(0, 20),
      origin,
      rangeM,
      depthsM: null,
      rayStatus: null,
    };
  }
  if (localPolygons.some((polygon) => pointInPolygon([0, 0], polygon) >= 0)) {
    return {
      status: "ORIGIN_BLOCKED",
      geometryState: "VALID_LOCAL_RING_STRUCTURE",
      coverageState: coverageExtent ? "DECLARED_BOUNDS_AVAILABLE" : "EXTENT_UNDECLARED",
      uncertaintyState: "OBSERVER_ON_OR_INSIDE_OBSTACLE",
      origin,
      rangeM,
      depthsM: null,
      rayStatus: null,
    };
  }

  let coverageState = "EXTENT_UNDECLARED";
  if (coverageExtent) {
    const [minX, minY, maxX, maxY] = coverageExtent;
    if (ox < minX || ox > maxX || oy < minY || oy > maxY) coverageState = "ORIGIN_OUTSIDE_DECLARED_BOUNDS";
    else if (ox - rangeM < minX || ox + rangeM > maxX || oy - rangeM < minY || oy + rangeM > maxY) coverageState = "RANGE_CROSSES_DECLARED_BOUNDARY";
    else coverageState = "WITHIN_DECLARED_BOUNDS";
  }
  const depthsM = [];
  const rayStatus = [];
  for (let index = 0; index < DIRECTION_COUNT; index += 1) {
    const bearingDeg = index;
    const theta = bearingDeg * DEG;
    const direction = [Math.sin(theta), Math.cos(theta)];
    const exitDistance = coverageExtent ? rayExitDistance(coverageExtent, origin, direction) : rangeM;
    const allowedRange = Math.min(rangeM, exitDistance);
    const hit = castRay(segments, bearingDeg, allowedRange);
    const hitObstacle = hit < allowedRange - 1e-8;
    depthsM.push(hit);
    rayStatus.push(hitObstacle ? "OBSTACLE_HIT" : (allowedRange < rangeM - 1e-8 ? "EDGE_CENSORED" : "RANGE_LIMIT"));
  }
  const censoredRayCount = rayStatus.filter((state) => state === "EDGE_CENSORED").length;
  return {
    status: "OK",
    engineVersion: ENGINE_VERSION,
    geometryState: "VALID_LOCAL_RING_STRUCTURE",
    coverageState,
    uncertaintyState: censoredRayCount ? "EDGE_CENSORED" : (coverageExtent ? "SOURCE_COMPLETENESS_UNVERIFIED" : "EXTENT_UNDECLARED"),
    uncertaintyNote: "Declared bounds do not prove feature completeness; omitted street-level objects are outside this 2D footprint model.",
    origin: [ox, oy],
    rangeM,
    directionCount: DIRECTION_COUNT,
    directionConvention: "index 0 = EPSG:25830 grid north; clockwise; one-degree spacing",
    depthsM,
    rayStatus,
    censoredRayCount,
  };
}

export function globalMetrics(signature) {
  const sector = extractSector(signature, { centerBearingDeg: 180, widthDeg: 360, id: "omnidirectional" });
  if (sector.status !== "AVAILABLE") return { status: sector.status, meanDepthM: null, aperture: null, visibleAreaM2: null };
  return {
    status: "AVAILABLE",
    meanDepthM: sector.meanDepthM,
    meanRayLengthM: signature.depthsM.reduce((sum, distance) => sum + distance, 0) / DIRECTION_COUNT,
    aperture: sector.aperture,
    visibleAreaM2: sector.visibleAreaM2,
  };
}

export function headingFromTo(origin, target) {
  const dx = target[0] - origin[0];
  const dy = target[1] - origin[1];
  if (Math.hypot(dx, dy) <= 1e-12) throw new RangeError("A heading cannot be derived from coincident points.");
  return normalizeBearing(Math.atan2(dx, dy) / DEG);
}
