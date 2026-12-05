#!/usr/bin/env node
// T-cadena (Fase 1, prueba metamórfica de la capa T). Sin modelos, sin red.
//
// Qué comprueba: la composición que hará un agente. Para cada ámbito de la geometría fijada:
//   1. se calcula aquí, sin código de Lens, un punto interior determinista;
//   2. ambito_at_point (servidor MCP real, por stdio) debe devolver ese mismo código;
//   3. ambito_snapshot_at_point debe consultar ese mismo código (queriedCode);
//   4. ambito_building_licences con el código devuelto debe ser idéntico a la consulta directa
//      por el código esperado.
// Si el punto cae también dentro de otro ámbito (solape), el caso se marca como no evaluable
// en lugar de contarlo como fallo.
//
// Uso:  MADRID_LENS_ROOT=/ruta/a/lens@pin node research/spatial-evidence-fidelity/phase1/t-chain.mjs [--write]
// Con --write guarda el resultado en phase1/outputs/t_chain_result.json. Sale con código 1 si hay
// algún fallo o si no se puede evaluar ningún ámbito.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..", "..");
const SERVER = path.join(REPO, "mcp", "madrid-evidence", "server.mjs");
const PIN = JSON.parse(readFileSync(path.join(REPO, "mcp", "madrid-evidence", "lens-pin-v0.5.1.json"), "utf8"));
const GEOMETRY_PATH = "data/planning/madrid_ambitos.geojson";

const LENS_ROOT = process.env.MADRID_LENS_ROOT;
if (!LENS_ROOT) {
  console.error("t-chain: MADRID_LENS_ROOT no está definido (checkout de Lens en el commit de lens-pin-v0.5.1.json)");
  process.exit(1);
}

// La geometría se lee del checkout y se comprueba contra el pin antes de usarla.
const geomBytes = readFileSync(path.join(LENS_ROOT, ...GEOMETRY_PATH.split("/")));
const geomSha = createHash("sha256").update(geomBytes).digest("hex");
const pinned = PIN.files.find((f) => f.path === GEOMETRY_PATH);
assert.equal(geomSha, pinned.sha256, "la geometría no coincide con el pin v0.5.1");
const features = JSON.parse(geomBytes.toString("utf8")).features;

// --- Geometría propia (no se importa nada de Lens) -------------------------------------------
// Proyección local equirectangular para medir distancias en metros. Error < 0,1 % a escala de un
// ámbito: suficiente para exigir un margen de 1 m respecto al borde.
const R = 6371008.8;
const toXY = ([lon, lat], lat0) => [((lon * Math.PI) / 180) * R * Math.cos((lat0 * Math.PI) / 180), ((lat * Math.PI) / 180) * R];

// Paridad par-impar sobre todos los anillos (exterior y huecos) de un polígono.
function inPolygon([x, y], rings) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}
const inMulti = (p, multi) => multi.some((rings) => inPolygon(p, rings));

function segDist([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const L = dx * dx + dy * dy;
  const t = L === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function boundaryDistM(p, multi) {
  const lat0 = p[1];
  const q = toXY(p, lat0);
  let best = Infinity;
  for (const rings of multi) for (const ring of rings) {
    for (let i = 1; i < ring.length; i++) best = Math.min(best, segDist(q, toXY(ring[i - 1], lat0), toXY(ring[i], lat0)));
  }
  return best;
}

// Punto interior: líneas horizontales a distintas alturas del rectángulo envolvente de cada parte;
// en cada línea se toman los cruces con todos los anillos, se forman tramos interiores y se prueba
// el punto medio del tramo más ancho. Se acepta el primer candidato interior a >= 1 m del borde.
const FRACTIONS = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.1, 0.9, 0.45, 0.55, 0.35, 0.65, 0.25, 0.75, 0.15, 0.85, 0.05, 0.95];
function interiorPoint(multi) {
  let best = null;
  for (const rings of multi) {
    const ys = rings[0].map((c) => c[1]);
    const ymin = Math.min(...ys);
    const ymax = Math.max(...ys);
    for (const f of FRACTIONS) {
      const y = ymin + f * (ymax - ymin);
      const xs = [];
      for (const ring of rings) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [xi, yi] = ring[i];
          const [xj, yj] = ring[j];
          if (yi > y !== yj > y) xs.push(((xj - xi) * (y - yi)) / (yj - yi) + xi);
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const p = [(xs[k] + xs[k + 1]) / 2, y];
        if (!inMulti(p, multi)) continue;
        const d = boundaryDistM(p, multi);
        if (d >= 1 && (!best || d > best.d)) best = { p, d };
      }
      if (best && best.d >= 5) return best;
    }
  }
  return best;
}

// --- Cliente MCP real -------------------------------------------------------------------------
const client = new Client({ name: "seff-t-chain", version: "0.0.0" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [SERVER], env: { ...process.env, MADRID_LENS_ROOT: LENS_ROOT }, stderr: "pipe" }));
const call = async (name, args) => (await client.callTool({ name, arguments: args })).structuredContent;
const serverVersion = client.getServerVersion().version;

const rows = [];
for (const feat of features) {
  const code = feat.properties.ambito_code;
  const multi = feat.geometry.coordinates;
  const ip = interiorPoint(multi);
  if (!ip) {
    rows.push({ code, status: "NOT_EVALUABLE", why: "NO_INTERIOR_POINT_1M" });
    continue;
  }
  const [lon, lat] = ip.p;
  const others = features.filter((g) => g !== feat && inMulti(ip.p, g.geometry.coordinates)).map((g) => g.properties.ambito_code);
  const at = await call("ambito_at_point", { lon, lat });
  const snap = await call("ambito_snapshot_at_point", { lon, lat });
  const returned = at.result.kind === "EVIDENCE" ? at.result.value.ambitoCode : null;
  const row = { code, lon, lat, boundaryDistM: Math.round(ip.d * 100) / 100, returned, overlaps: others };
  if (others.length) {
    rows.push({ ...row, status: "NOT_EVALUABLE", why: "POINT_IN_OVERLAP" });
    continue;
  }
  const failures = [];
  if (returned !== code) failures.push("AT_POINT_CODE");
  if (snap.queriedCode !== code) failures.push("SNAPSHOT_QUERIED_CODE");
  if (returned) {
    const viaChain = await call("ambito_building_licences", { code: returned });
    const direct = await call("ambito_building_licences", { code });
    try {
      assert.deepEqual(viaChain.result, direct.result);
    } catch {
      failures.push("LICENCES_CHAIN_VS_DIRECT");
    }
    row.licencesOutcome = direct.result.kind === "EVIDENCE" ? direct.result.value.outcome : direct.result.reason;
  }
  rows.push({ ...row, status: failures.length ? "FAIL" : "PASS", failures });
}
await client.close();

const tally = (k) => rows.filter((r) => r.status === k).length;
const outcomes = {};
for (const r of rows.filter((x) => x.status === "PASS")) outcomes[r.licencesOutcome] = (outcomes[r.licencesOutcome] || 0) + 1;
const summary = {
  test: "T-cadena",
  ranAt: new Date().toISOString(),
  serverVersion,
  lensCommit: PIN.commit,
  geometrySha256: geomSha,
  ambitos: rows.length,
  pass: tally("PASS"),
  fail: tally("FAIL"),
  notEvaluable: tally("NOT_EVALUABLE"),
  passByLicencesOutcome: outcomes,
  minBoundaryDistanceOfTestedPointsM: Math.min(...rows.filter((r) => r.boundaryDistM != null).map((r) => r.boundaryDistM)),
  failures: rows.filter((r) => r.status === "FAIL"),
  notEvaluableCases: rows.filter((r) => r.status === "NOT_EVALUABLE"),
  note: "Prueba de consistencia interna del servidor MCP frente a sí mismo y a la geometría fijada. No valida la geometría ni los recuentos frente a la realidad.",
};
console.log(JSON.stringify({ ...summary, failures: summary.failures.length, notEvaluableCases: summary.notEvaluableCases.map((r) => `${r.code}:${r.why}`) }, null, 2));
if (process.argv.includes("--write")) writeFileSync(path.join(HERE, "outputs", "t_chain_result.json"), JSON.stringify(summary, null, 2) + "\n");
process.exit(summary.fail === 0 && summary.pass > 0 ? 0 : 1);
