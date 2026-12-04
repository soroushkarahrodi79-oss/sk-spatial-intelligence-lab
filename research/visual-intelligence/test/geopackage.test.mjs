import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { loadGeoPackageFeatureCollection } from "../src/geopackage.mjs";

function wkbMultiPolygon() {
  const bytes = Buffer.alloc(1 + 4 + 4 + 1 + 4 + 4 + 4 + (5 * 2 * 8));
  let offset = 0;
  bytes.writeUInt8(1, offset++);
  bytes.writeUInt32LE(6, offset); offset += 4;
  bytes.writeUInt32LE(1, offset); offset += 4;
  bytes.writeUInt8(1, offset++);
  bytes.writeUInt32LE(3, offset); offset += 4;
  bytes.writeUInt32LE(1, offset); offset += 4;
  bytes.writeUInt32LE(5, offset); offset += 4;
  for (const [x, y] of [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]) {
    bytes.writeDoubleLE(x, offset); offset += 8;
    bytes.writeDoubleLE(y, offset); offset += 8;
  }
  return bytes;
}

function gpkgBlob() {
  const header = Buffer.alloc(8);
  header.write("GP", 0, "ascii");
  header.writeUInt8(0, 2);
  header.writeUInt8(1, 3);
  header.writeInt32LE(25830, 4);
  return Buffer.concat([header, wkbMultiPolygon()]);
}

test("minimal read-only GeoPackage reader accepts 2D EPSG:25830 multipolygons", async () => {
  const directory = await mkdtemp(join(tmpdir(), "visual-intelligence-gpkg-"));
  const path = join(directory, "synthetic.gpkg");
  const db = new DatabaseSync(path);
  try {
    db.exec("CREATE TABLE gpkg_contents (table_name TEXT, data_type TEXT, identifier TEXT, description TEXT, last_change TEXT, min_x REAL, min_y REAL, max_x REAL, max_y REAL, srs_id INTEGER)");
    db.exec("CREATE TABLE gpkg_geometry_columns (table_name TEXT, column_name TEXT, geometry_type_name TEXT, srs_id INTEGER, z INTEGER, m INTEGER)");
    db.exec("CREATE TABLE synthetic (fid INTEGER PRIMARY KEY, geom BLOB)");
    db.prepare("INSERT INTO gpkg_contents VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run("synthetic", "features", "synthetic", "", "2026-01-01T00:00:00Z", 0, 0, 10, 10, 25830);
    db.prepare("INSERT INTO gpkg_geometry_columns VALUES (?, ?, ?, ?, ?, ?)").run("synthetic", "geom", "MULTIPOLYGON", 25830, 0, 0);
    db.prepare("INSERT INTO synthetic(geom) VALUES (?)").run(gpkgBlob());
  } finally {
    db.close();
  }
  try {
    const collection = loadGeoPackageFeatureCollection(path, { tableName: "synthetic" });
    assert.equal(collection.crs, "EPSG:25830");
    assert.deepEqual(collection.bbox, [0, 0, 10, 10]);
    assert.equal(collection.features.length, 1);
    assert.equal(collection.features[0].geometry.type, "MultiPolygon");
    assert.deepEqual(collection.features[0].geometry.coordinates[0][0][2], [10, 10]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
