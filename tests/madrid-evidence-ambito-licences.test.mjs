// Integration test for the ambito_building_licences tool (Madrid Evidence MCP v0.5, P2.1, issue #27).
//
// Starts the real stdio server and compares every answer with a direct query of Lens's own
// AMBITO_BUILDING_LICENCES shape, wired here independently of the adapter. Covers parity on every
// ámbito, the zero rule, the abstentions, schema rejections, the absence of individual records and
// that the server refuses a tampered co-location artifact. Requires a Lens checkout at the commit
// in mcp/madrid-evidence/lens-pin-v0.5.1.json:
//
//   MADRID_LENS_ROOT=/path/to/lens npm run test:madrid-ambito-licences
//
// Without MADRID_LENS_ROOT the suite FAILS; it is never green by omission.

import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const LENS_ROOT = process.env.MADRID_LENS_ROOT;
const SERVER = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "mcp", "madrid-evidence", "server.mjs");
const pinFile = (name) => JSON.parse(readFileSync(new URL(`../mcp/madrid-evidence/${name}`, import.meta.url), "utf8"));
const PIN = pinFile("lens-pin-v0.5.1.json");
const ARTIFACT_PATH = "data/planning/madrid_ambito_building_licences.json";

test("the v0.5 pin covers every historically pinned file plus the co-location artifact, at one commit", () => {
  const paths = PIN.files.map((f) => f.path);
  assert.equal(new Set(paths).size, paths.length, "no file is pinned twice");
  for (const historical of [pinFile("lens-pin.json"), pinFile("lens-pin-licences.json")]) {
    for (const f of historical.files) assert.ok(paths.includes(f.path), f.path);
  }
  assert.ok(paths.includes(ARTIFACT_PATH));
  assert.match(PIN.commit, /^[0-9a-f]{40}$/);
  for (const f of PIN.files) assert.match(f.sha256, /^[0-9a-f]{64}$/, f.path);
});

test("MADRID_LENS_ROOT is set to the pinned Lens checkout", () => {
  assert.ok(LENS_ROOT, "MADRID_LENS_ROOT is not set: this test needs a Lens checkout at the commit in mcp/madrid-evidence/lens-pin-v0.5.1.json");
});

test("server refuses to start when the co-location artifact is modified", { skip: !LENS_ROOT && "needs MADRID_LENS_ROOT (reported above)" }, (t) => {
  const copy = mkdtempSync(path.join(tmpdir(), "madrid-evidence-ambito-tampered-"));
  t.after(() => rmSync(copy, { recursive: true, force: true }));
  for (const { path: p } of PIN.files) {
    mkdirSync(path.dirname(path.join(copy, p)), { recursive: true });
    cpSync(path.join(LENS_ROOT, ...p.split("/")), path.join(copy, ...p.split("/")));
  }
  const target = path.join(copy, ...ARTIFACT_PATH.split("/"));
  writeFileSync(target, readFileSync(target, "utf8") + "\n");
  const run = spawnSync(process.execPath, [SERVER], { input: "", encoding: "utf8", timeout: 30000, env: { ...process.env, MADRID_LENS_ROOT: copy } });
  assert.notEqual(run.status, 0);
  assert.equal(run.stdout, "");
  assert.ok(run.stderr.includes(`${ARTIFACT_PATH} does not match the pinned Lens commit`), run.stderr);
});

test("ambito_building_licences against Lens's own AMBITO_BUILDING_LICENCES", { skip: !LENS_ROOT && "no MADRID_LENS_ROOT (failure reported above)" }, async (t) => {
  const lensFile = (rel) => path.join(LENS_ROOT, ...rel.split("/"));
  const readJson = (rel) => JSON.parse(readFileSync(lensFile(rel), "utf8"));
  const R = createRequire(lensFile("package.json"))("./js/evidence-registry.js");
  const planning = await import(pathToFileURL(lensFile("js/planning-ambito.js")).href);
  const GEOMETRY = readJson("data/planning/madrid_ambitos.geojson");
  const STATE = readJson("data/planning/madrid_ambito_state.json");
  const ARTIFACT = readJson(ARTIFACT_PATH);
  const direct = R.createEvidenceRegistry({
    registry: readJson("data/source_registry.json"),
    planningIndex: planning.createPlanningIndex({ geometry: GEOMETRY, state: STATE }),
    planningModule: { AMBITO_STATE: planning.AMBITO_STATE, AVAILABILITY: planning.AVAILABILITY },
    ambitoBuildingLicences: ARTIFACT,
  });
  const wire = (v) => JSON.parse(JSON.stringify(v));

  const client = new Client({ name: "madrid-evidence-ambito-test", version: "0.0.0" });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [SERVER], env: { ...process.env, MADRID_LENS_ROOT: LENS_ROOT }, stderr: "pipe" }));
  t.after(() => client.close());
  const call = async (code) => (await client.callTool({ name: "ambito_building_licences", arguments: { code } })).structuredContent;

  const EDITION = ARTIFACT.edition_identity;
  const codes = GEOMETRY.features.map((f) => f.properties.ambito_code);
  const published = (c) => STATE.ambitos[c]?.development_state?.availability === "PUBLISHED";
  const withEntry = (c) => Object.prototype.hasOwnProperty.call(ARTIFACT.ambitos, `${EDITION}:${c}`);

  await t.test("server announces version 0.5.1", () => {
    assert.equal(client.getServerVersion().version, "0.5.1");
  });

  await t.test("parity with the direct Lens query for every ámbito, with the expected outcome", async () => {
    const seen = { COUNTED: 0, ZERO_MATCHES: 0, NO_EVIDENCE_FOR_SCOPE: 0 };
    let sum = 0;
    for (const code of codes) {
      const out = await call(code);
      assert.deepEqual(out.result, wire(direct.query("AMBITO_BUILDING_LICENCES", { code })), code);
      assert.equal(out.shape, "AMBITO_BUILDING_LICENCES");
      assert.deepEqual(out.input, { code });
      if (!published(code)) {
        assert.equal(out.result.kind, "ABSTENTION", code);
        assert.equal(out.result.reason, "NO_EVIDENCE_FOR_SCOPE", `${code}: an unpublished ámbito is never a zero`);
        seen.NO_EVIDENCE_FOR_SCOPE += 1;
        continue;
      }
      assert.equal(out.result.kind, "EVIDENCE", code);
      const v = out.result.value;
      assert.equal(v.outcome, withEntry(code) ? "COUNTED" : "ZERO_MATCHES", code);
      assert.ok(v.within_10m_of_boundary <= v.building_licences, code);
      seen[v.outcome] += 1;
      sum += v.building_licences;
    }
    // Counted here only to prove completeness; the tool never returns this sum.
    assert.equal(sum, ARTIFACT.groups.inside_published_ambito);
    assert.equal(seen.COUNTED, Object.keys(ARTIFACT.ambitos).length);
    assert.ok(seen.ZERO_MATCHES > 0 && seen.NO_EVIDENCE_FOR_SCOPE > 0);
  });

  await t.test("unknown, non-exact and path-like codes are answered by Lens as outside the universe", async () => {
    const real = codes.find(published);
    for (const code of ["XXX.99.99", real.toLowerCase(), "../../etc/passwd"]) {
      const out = await call(code);
      assert.equal(out.result.kind, "ABSTENTION", code);
      assert.equal(out.result.reason, "OUTSIDE_SOURCE_UNIVERSE", code);
    }
  });

  await t.test("no individual record, list, sum, rate or rank in any answer", async () => {
    const allowed = ["ambito_code", "outcome", "building_licences", "within_10m_of_boundary", "family", "edition_identity",
      "edition_reference_date", "licence_period", "proximity_flag", "unresolved_geolocation_municipal", "interpretation_ceiling"].sort();
    const counted = codes.find((c) => published(c) && withEntry(c));
    const zero = codes.find((c) => published(c) && !withEntry(c));
    for (const code of [counted, zero]) {
      const out = await call(code);
      assert.deepEqual(Object.keys(out.result.value).sort(), allowed, code);
      assert.deepEqual(Object.keys(out).sort(), ["input", "reading", "result", "shape"]);
      assert.match(out.result.value.proximity_flag.semantics, /NOT a positional error bound/);
      assert.ok(out.reading.supports.AMBITO_BUILDING_LICENCES.some((f) => f.path === ARTIFACT_PATH));
    }
  });

  await t.test("rejects invalid input before it reaches Lens", async () => {
    const bad = [{}, { code: "" }, { code: 42 }, { code: "APE.02.20", radiusM: 500 }, { code: "APE 02 20" }, { code: "x'; DROP TABLE a;--" }, { code: "A".repeat(65) }];
    for (const args of bad) {
      let rejected = false;
      try {
        const res = await client.callTool({ name: "ambito_building_licences", arguments: args });
        rejected = res.isError === true;
      } catch {
        rejected = true;
      }
      assert.ok(rejected, `${JSON.stringify(args)} must be rejected`);
    }
  });
});
