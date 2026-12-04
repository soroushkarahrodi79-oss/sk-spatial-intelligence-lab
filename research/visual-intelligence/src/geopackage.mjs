import { DatabaseSync } from "node:sqlite";

const ENVELOPE_BYTES = new Map([[0, 0], [1, 32], [2, 48], [3, 48], [4, 64]]);

function parseWkbPolygon(buffer, cursor) {
  const byteOrder = buffer.readUInt8(cursor.offset++);
  if (byteOrder !== 0 && byteOrder !== 1) throw new Error("Unsupported WKB byte order.");
  const little = byteOrder === 1;
  const type = little ? buffer.readUInt32LE(cursor.offset) : buffer.readUInt32BE(cursor.offset);
  cursor.offset += 4;
  if (type !== 3) throw new Error(`Expected two-dimensional Polygon WKB; found type ${type}.`);
  const ringCount = little ? buffer.readUInt32LE(cursor.offset) : buffer.readUInt32BE(cursor.offset);
  cursor.offset += 4;
  const rings = [];
  for (let ringIndex = 0; ringIndex < ringCount; ringIndex += 1) {
    const pointCount = little ? buffer.readUInt32LE(cursor.offset) : buffer.readUInt32BE(cursor.offset);
    cursor.offset += 4;
    const ring = [];
    for (let pointIndex = 0; pointIndex < pointCount; pointIndex += 1) {
      const x = little ? buffer.readDoubleLE(cursor.offset) : buffer.readDoubleBE(cursor.offset);
      cursor.offset += 8;
      const y = little ? buffer.readDoubleLE(cursor.offset) : buffer.readDoubleBE(cursor.offset);
      cursor.offset += 8;
      ring.push([x, y]);
    }
    rings.push(ring);
  }
  return rings;
}

function parseGeoPackageBlob(blob, expectedSrsId) {
  const buffer = Buffer.from(blob);
  if (buffer.length < 13 || buffer.toString("ascii", 0, 2) !== "GP" || buffer[2] !== 0) {
    throw new Error("Invalid GeoPackage geometry header.");
  }
  const flags = buffer[3];
  const little = (flags & 1) === 1;
  const envelopeIndicator = (flags >> 1) & 7;
  const envelopeBytes = ENVELOPE_BYTES.get(envelopeIndicator);
  if (envelopeBytes === undefined) throw new Error(`Unsupported GeoPackage envelope indicator ${envelopeIndicator}.`);
  const srsId = little ? buffer.readInt32LE(4) : buffer.readInt32BE(4);
  if (srsId !== expectedSrsId) throw new Error(`Geometry SRS ${srsId} does not match layer SRS ${expectedSrsId}.`);
  if ((flags & 0x10) !== 0) return { type: "MultiPolygon", coordinates: [] };
  const cursor = { offset: 8 + envelopeBytes };
  const byteOrder = buffer.readUInt8(cursor.offset++);
  if (byteOrder !== 0 && byteOrder !== 1) throw new Error("Unsupported WKB byte order.");
  const wkbLittle = byteOrder === 1;
  const type = wkbLittle ? buffer.readUInt32LE(cursor.offset) : buffer.readUInt32BE(cursor.offset);
  cursor.offset += 4;
  if (type !== 6) throw new Error(`Expected two-dimensional MultiPolygon WKB; found type ${type}.`);
  const polygonCount = wkbLittle ? buffer.readUInt32LE(cursor.offset) : buffer.readUInt32BE(cursor.offset);
  cursor.offset += 4;
  const coordinates = [];
  for (let polygonIndex = 0; polygonIndex < polygonCount; polygonIndex += 1) coordinates.push(parseWkbPolygon(buffer, cursor));
  if (cursor.offset !== buffer.length) throw new Error("Unexpected trailing bytes in GeoPackage geometry.");
  return { type: "MultiPolygon", coordinates };
}

function quoteIdentifier(identifier) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(identifier)) throw new Error(`Unsafe SQLite identifier: ${identifier}`);
  return `"${identifier}"`;
}

export function loadGeoPackageFeatureCollection(path, { tableName } = {}) {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    const layer = tableName
      ? db.prepare("SELECT table_name, data_type, srs_id, last_change, min_x, min_y, max_x, max_y FROM gpkg_contents WHERE table_name = ?").get(tableName)
      : db.prepare("SELECT table_name, data_type, srs_id, last_change, min_x, min_y, max_x, max_y FROM gpkg_contents WHERE data_type = 'features' ORDER BY table_name LIMIT 1").get();
    if (!layer || layer.data_type !== "features") throw new Error("GeoPackage feature layer was not found.");
    const geometryColumn = db.prepare("SELECT column_name, geometry_type_name, srs_id, z, m FROM gpkg_geometry_columns WHERE table_name = ?").get(layer.table_name);
    if (!geometryColumn || geometryColumn.srs_id !== 25830 || layer.srs_id !== 25830) {
      throw new Error("P1 inputs must declare horizontal EPSG:25830.");
    }
    if (geometryColumn.z !== 0 || geometryColumn.m !== 0 || geometryColumn.geometry_type_name.toUpperCase() !== "MULTIPOLYGON") {
      throw new Error("Only 2D MultiPolygon GeoPackage layers are supported by this minimal reader.");
    }
    const sql = `SELECT ${quoteIdentifier(geometryColumn.column_name)} AS geometry FROM ${quoteIdentifier(layer.table_name)} ORDER BY rowid`;
    const features = [];
    for (const row of db.prepare(sql).iterate()) {
      if (row.geometry === null) throw new Error("Null geometry encountered; fail closed.");
      const geometry = parseGeoPackageBlob(row.geometry, geometryColumn.srs_id);
      if (geometry.coordinates.length) features.push({ type: "Feature", properties: {}, geometry });
    }
    const extent = [layer.min_x, layer.min_y, layer.max_x, layer.max_y];
    if (!extent.every(Number.isFinite)) throw new Error("GeoPackage layer has no finite declared extent.");
    return {
      type: "FeatureCollection",
      crs: "EPSG:25830",
      bbox: extent,
      features,
      sourceLayer: layer.table_name,
      sourceFeatureCount: features.length,
      containerLastChange: layer.last_change,
    };
  } finally {
    db.close();
  }
}
