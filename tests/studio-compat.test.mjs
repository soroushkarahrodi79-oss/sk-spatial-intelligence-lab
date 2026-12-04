// Spatial Investigation Studio v0.3 (B1): compatibility with the Madrid Evidence MCP, checked when the session starts.
// The stub MCP announces any version and omits any tool; the real MCP proves the positive case. In every
// incompatible case no tool call may reach the server and no result may be shown.
//
//   MADRID_LENS_ROOT=/path/to/lens-pinned npm run test:studio

import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createStudio } from "../studio/server.mjs";
import { CALLABLE_TOOLS, McpSession, REQUIRED_TOOLS, STUDIO_VERSION, SUPPORTED_SERVER_RANGE } from "../studio/mcp-session.mjs";

const LENS_ROOT = process.env.MADRID_LENS_ROOT;
const STUB = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "studio-stub-mcp.mjs");
const POINT = { lon: -3.692, lat: 40.446 };

async function withStub(env, fn) {
  const dir = mkdtempSync(path.join(tmpdir(), "studio-stub-"));
  const log = path.join(dir, "calls.log");
  const saved = {};
  for (const [k, v] of Object.entries({ ...env, STUB_CALL_LOG: log })) {
    saved[k] = process.env[k];
    process.env[k] = v;
  }
  try {
    return await fn(log);
  } finally {
    for (const [k, v] of Object.entries(saved)) (v === undefined ? delete process.env[k] : (process.env[k] = v));
    rmSync(dir, { recursive: true, force: true });
  }
}
const callsReceived = (log) => (existsSync(log) ? readFileSync(log, "utf8").split("\n").filter(Boolean).length : 0);

test("the compatibility contract is explicit: five required tools, four callable, range 0.5.x", () => {
  assert.deepEqual([...REQUIRED_TOOLS].sort(), ["ambito_at_point", "ambito_building_licences", "ambito_snapshot_at_point", "licences_in_lens", "source_provenance"]);
  assert.deepEqual([...CALLABLE_TOOLS].sort(), ["ambito_building_licences", "ambito_snapshot_at_point", "licences_in_lens", "source_provenance"]);
  assert.equal(SUPPORTED_SERVER_RANGE, "0.5.x");
  assert.equal(STUDIO_VERSION, "0.3.0");
});

test("compatible server (stub announcing 0.5.x, all five tools): READY, with the compatibility record", async () => {
  for (const version of ["0.5.0", "0.5.7"]) {
    await withStub({ STUB_VERSION: version }, async () => {
      const s = new McpSession({ serverPath: STUB, lensRoot: "/stub" });
      const st = await s.start();
      assert.equal(st.state, "READY", version);
      assert.equal(st.compatibility.ok, true);
      assert.equal(st.compatibility.found.serverVersion, version);
      assert.deepEqual(st.compatibility.found.tools, [...REQUIRED_TOOLS].sort());
      assert.equal(st.compatibility.problem, null);
      assert.equal(st.studioVersion, STUDIO_VERSION);
      await s.close();
    });
  }
});

test("incompatible version: BLOCKED with a clear message, and no query reaches the server", async (t) => {
  for (const version of ["0.4.0", "0.6.0", "1.0.0", "0.5", "0.5.0-beta", "0.0.0-stub"]) {
    await t.test(`server ${version}`, () =>
      withStub({ STUB_VERSION: version }, async (log) => {
        const studio = await createStudio({ lensRoot: "/stub", serverPath: STUB });
        const port = await studio.listen(0);
        try {
          const st = await (await fetch(`http://127.0.0.1:${port}/api/status`)).json();
          assert.equal(st.state, "BLOCKED");
          assert.equal(st.compatibility.ok, false);
          assert.equal(st.compatibility.problem.code, "SERVER_VERSION");
          assert.equal(st.compatibility.found.serverVersion, version);
          assert.equal(st.compatibility.required.serverVersion, "0.5.x");
          assert.match(st.error, new RegExp(`Studio ${STUDIO_VERSION.replace(/\./g, "\\.")}`));
          assert.match(st.error, /requiere 0\.5\.x/);
          assert.match(st.error, /no ejecuta ninguna consulta/);
          // every way of asking is refused, and nothing is shown
          const post = (url, body) => fetch(`http://127.0.0.1:${port}${url}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
          const inv = await post("/api/investigate", { ...POINT, radiusM: 500 });
          assert.equal(inv.status, 503);
          assert.equal((await inv.json()).calls, undefined);
          for (const guided of ["ambito", "licencias", "ediciones", "licencias-ambito"]) {
            const r = await post("/api/ask", { mode: "guided", guided, ...POINT, radiusM: 500 });
            assert.equal(r.status, 503, guided);
            assert.equal((await r.json()).calls, undefined);
          }
          assert.equal(callsReceived(log), 0, "no tool call reached the server");
        } finally {
          await studio.close();
        }
      }));
  }
});

test("missing tool: BLOCKED naming the tool, no query executed", async (t) => {
  for (const omit of ["ambito_building_licences", "ambito_at_point", "licences_in_lens", "source_provenance", "ambito_snapshot_at_point"]) {
    await t.test(`without ${omit}`, () =>
      withStub({ STUB_OMIT: omit }, async (log) => {
        const s = new McpSession({ serverPath: STUB, lensRoot: "/stub" });
        const st = await s.start();
        assert.equal(st.state, "BLOCKED");
        assert.equal(st.compatibility.problem.code, "MISSING_TOOLS");
        assert.ok(st.error.includes(omit), st.error);
        assert.equal(st.compatibility.found.tools.includes(omit), false);
        const r = await s.call("licences_in_lens", { ...POINT, radiusM: 500 });
        assert.equal(r.status, "NOT_RUN");
        assert.equal(r.structuredContent, null);
        assert.equal(callsReceived(log), 0);
        await s.close();
      }));
  }
});

test("the session refuses tools Studio does not use, even when the server is compatible", async () => {
  await withStub({}, async (log) => {
    const s = new McpSession({ serverPath: STUB, lensRoot: "/stub" });
    assert.equal((await s.start()).state, "READY");
    for (const tool of ["ambito_at_point", "no_such_tool", "__proto__"]) {
      const r = await s.call(tool, {});
      assert.equal(r.status, "NOT_RUN", tool);
      assert.match(r.error, /no admite la herramienta/);
    }
    assert.equal(callsReceived(log), 0);
    await s.close();
  });
});

test("real MCP v0.5: compatible, five tools, server 0.5.x", { skip: !LENS_ROOT && "no MADRID_LENS_ROOT" }, async () => {
  const s = new McpSession({ lensRoot: LENS_ROOT });
  const st = await s.start();
  assert.equal(st.state, "READY", st.error);
  assert.equal(st.compatibility.ok, true);
  assert.match(st.compatibility.found.serverVersion, /^0\.5\.\d+$/);
  assert.deepEqual(st.compatibility.found.tools, [...REQUIRED_TOOLS].sort());
  assert.equal(st.compatibility.found.serverName, "madrid-evidence");
  await s.close();
});
