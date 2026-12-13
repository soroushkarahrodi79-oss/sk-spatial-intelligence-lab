// Spatial Investigation Studio v0.3 (B3 export, B4 compact reading and pointers). Over the REAL MCP.
//
//   MADRID_LENS_ROOT=/path/to/lens-pinned npm run test:studio

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createStudio } from "../studio/server.mjs";
import { POINTER_BASE, RECORD_SCHEMA, buildExportRecord, callEntries, exportFileName, recordKind } from "../studio/public/export-record.mjs";
import { KIND, REASON_GLOSS, allItems, buildReading, buildView, callRecord, getPointer, mcpPointer } from "../studio/public/evidence-view.mjs";

const LENS_ROOT = process.env.MADRID_LENS_ROOT;
const ACTIVE_LENS_PIN = JSON.parse(readFileSync(new URL("../mcp/madrid-evidence/lens-pin-v0.5.1.json", import.meta.url), "utf8"));
const PILOT = { lon: -3.692207, lat: 40.446612 }; // API.06.03
const NO_AMBITO = { lon: -3.692, lat: 40.446 };
const COUNTED = { lon: -3.59584, lat: 40.479987 }; // AOE.00.02-RP
const NO_STATE = { lon: -3.606654, lat: 40.436525 }; // AOE.00.08: ámbito resolved, building licences abstain
const FIXED = "2026-12-04T20:00:00.000Z";

const deepFreeze = (o) => {
  if (o && typeof o === "object" && !Object.isFrozen(o)) {
    Object.freeze(o);
    Object.values(o).forEach(deepFreeze);
  }
  return o;
};
const keysDeep = (o, out = new Set()) => {
  if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) (out.add(k), keysDeep(v, out));
  return out;
};

// ---------- pure helpers ----------
test("mcpPointer: the same location relative to the original MCP response, or null", () => {
  assert.equal(mcpPointer("/structuredContent/ambitoAtPoint/value/ambitoCode"), "/ambitoAtPoint/value/ambitoCode");
  assert.equal(mcpPointer("/structuredContent"), "");
  assert.equal(mcpPointer("/status"), null);
  assert.equal(mcpPointer("/error"), null);
  assert.equal(mcpPointer("/structuredContentX/a"), null);
  assert.equal(mcpPointer(undefined), null);
  const record = { tool: "t", structuredContent: { a: { "b/c": 1 } } };
  assert.equal(getPointer(record, "/structuredContent/a/b~1c"), getPointer(record.structuredContent, mcpPointer("/structuredContent/a/b~1c")));
});

test("the Spanish gloss covers exactly Lens's closed abstention vocabulary", { skip: !LENS_ROOT && "no MADRID_LENS_ROOT" }, () => {
  const src = readFileSync(path.join(LENS_ROOT, "js", "evidence-registry.js"), "utf8");
  const block = src.slice(src.indexOf("const ABSTENTION_REASON = Object.freeze({"));
  const body = block.slice(0, block.indexOf("});"));
  const reasons = [...body.matchAll(/^\s+([A-Z_]+):\s*"\1",?$/gm)].map((m) => m[1]).sort();
  assert.equal(reasons.length, 8, "Lens's contract lists exactly eight reasons");
  assert.deepEqual(Object.keys(REASON_GLOSS).sort(), reasons);
  for (const g of Object.values(REASON_GLOSS)) assert.ok(g.length > 30);
});

test("file names are stable, lowercase and carry no personal data", () => {
  assert.equal(exportFileName({ kind: "QUESTION_ANSWER", exportedAt: "2026-12-04T20:00:00.123Z" }), "sk-studio-question-answer-20261204-200000Z.json");
  assert.equal(exportFileName({ kind: "ROUTING_ABSTENTION", exportedAt: FIXED }), "sk-studio-routing-abstention-20261204-200000Z.json");
});

// ---------- over the real MCP ----------
test("MADRID_LENS_ROOT is set to the pinned Lens checkout (export)", () => assert.ok(LENS_ROOT, "MADRID_LENS_ROOT is not set"));

test("export record and compact reading over the real MCP", { skip: !LENS_ROOT && "no MADRID_LENS_ROOT" }, async (t) => {
  const studio = await createStudio({ lensRoot: LENS_ROOT });
  const port = await studio.listen(0);
  const base = `http://127.0.0.1:${port}`;
  t.after(() => studio.close());
  const post = async (url, body) => (await fetch(base + url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json();
  const ask = (guided, p, extra = {}) => post("/api/ask", { mode: "guided", guided, ...p, radiusM: 500, ...extra });
  const cases = {
    "guided ámbito (evidence)": () => ask("ambito", PILOT),
    "guided ámbito (abstention)": () => ask("ambito", NO_AMBITO),
    "guided licences": () => ask("licencias", PILOT),
    "guided editions": () => ask("ediciones", PILOT),
    "guided provenance": () => ask("procedencia", PILOT, { sourceId: "urban_licences" }),
    "chained ámbito licences (counted)": () => ask("licencias-ambito", COUNTED),
    "chained ámbito licences (Lens abstains)": () => ask("licencias-ambito", NO_STATE),
    "chained ámbito licences (no ámbito)": () => ask("licencias-ambito", NO_AMBITO),
    "full investigation (v0.1)": () => post("/api/investigate", { ...PILOT, radiusM: 500 }),
    "full investigation without ámbito": () => post("/api/investigate", { ...NO_AMBITO, radiusM: 500 }),
    "routing abstention": () => post("/api/ask", { mode: "text", question: "¿Cuántas licencias en total?", ...PILOT, radiusM: 500 }),
  };

  const responses = {};
  for (const [name, run] of Object.entries(cases)) responses[name] = await run();

  await t.test("the record is serialisable, versioned and leaves the response untouched", () => {
    for (const [name, response] of Object.entries(responses)) {
      const before = JSON.stringify(response);
      deepFreeze(response); // a mutation anywhere in the builders would throw (modules are strict)
      const record = buildExportRecord(response, { exportedAt: FIXED, studioVersion: "0.3.0" });
      assert.equal(JSON.stringify(response), before, `${name}: response unchanged`);
      assert.deepEqual(JSON.parse(JSON.stringify(record)), record, `${name}: lossless JSON round trip`);
      assert.equal(record.schema, RECORD_SCHEMA);
      assert.equal(record.exportedAt, FIXED);
      assert.deepEqual(record.generator.studioVersion, "0.3.0");
      assert.equal(record.kind, recordKind(response));
      assert.deepEqual(record.request, response.request);
      assert.deepEqual(record.pointerBase, POINTER_BASE);
      assert.ok(record.notices.some((n) => /not scientifically validated/i.test(n)));
    }
  });

  await t.test("accepted calls keep the MCP structuredContent equal to a direct call, with a call date; the notice says exactly that", async () => {
    const response = responses["chained ámbito licences (counted)"];
    const record = JSON.parse(JSON.stringify(buildExportRecord(response, { exportedAt: FIXED })));
    assert.deepEqual(record.calls, response.calls);
    const direct = await studio.session.client.callTool({ name: "ambito_building_licences", arguments: { code: "AOE.00.02-RP" } });
    assert.deepEqual(record.calls.ambitoLicences.structuredContent, direct.structuredContent);
    assert.deepEqual(record.calls.ambitoLicences.arguments, { code: "AOE.00.02-RP" });
    for (const { record: r } of callEntries(record)) assert.match(r.calledAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    assert.match(record.queriedAt, /^\d{4}-\d{2}-\d{2}T/);
    assert.equal(record.queriedAt, callEntries(record).map((e) => e.record.calledAt).sort()[0]);
    // What is kept is the structuredContent plus Studio's own envelope, nothing of the protocol message.
    for (const { record: r } of callEntries(record)) {
      assert.deepEqual(Object.keys(r).sort(), ["arguments", "calledAt", "error", "status", "structuredContent", "tool"]);
      assert.equal(r.status, "OK");
      assert.equal(r.error, null);
    }
    const notice = record.notices.join("\n");
    assert.match(notice, /not the full MCP protocol message/);
    assert.match(notice, /`structuredContent` is the tool result's structuredContent as parsed by the MCP client/);
    assert.match(notice, /text content blocks, isError, _meta and the JSON-RPC envelope are not kept/);
    assert.match(notice, /`structuredContent` is null/);
    assert.doesNotMatch(notice, /exactly as received/i, "the old, over-broad wording is gone");
  });

  await t.test("question, intention, tools, arguments and their origin are in the record", () => {
    const record = buildExportRecord(responses["chained ámbito licences (counted)"], { exportedAt: FIXED });
    assert.equal(record.kind, "QUESTION_ANSWER");
    assert.equal(record.question.via, "guided");
    assert.equal(record.question.intent, "LICENCES_IN_AMBITO");
    assert.match(record.question.text, /licencias de edificación concedidas/);
    assert.equal(record.question.abstention, null);
    assert.deepEqual(record.interpretation.steps.map((s) => s.tool), ["ambito_snapshot_at_point", "ambito_building_licences"]);
    assert.deepEqual(record.interpretation.steps[1].arguments, { code: "AOE.00.02-RP" });
    assert.match(record.interpretation.steps[1].argumentOrigin.code, /respuesta del MCP/);
    assert.equal(record.generator.routerVersion, "question-router/2");
    const full = buildExportRecord(responses["full investigation (v0.1)"], { exportedAt: FIXED });
    assert.equal(full.kind, "FULL_INVESTIGATION");
    assert.equal(full.question, null);
    assert.deepEqual(callEntries(full).map((e) => e.key.split("/")[0]), ["snapshot", "licences", "provenance", "provenance", "provenance"]);
  });

  await t.test("server version, tools and Lens pin with the hashes the MCP reported", () => {
    for (const name of ["guided licences", "chained ámbito licences (counted)", "full investigation (v0.1)"]) {
      const response = responses[name];
      const record = JSON.parse(JSON.stringify(buildExportRecord(response, { exportedAt: FIXED })));
      assert.equal(record.mcp.verification.serverInfo.name, "madrid-evidence");
      assert.match(record.mcp.verification.serverInfo.version, /^0\.5\.\d+$/);
      assert.equal(record.mcp.verification.tools.length, 5);
      assert.equal(record.mcp.compatibility.ok, true);
      assert.equal(record.lens.pinnedCommit, ACTIVE_LENS_PIN.commit);
      assert.equal(record.lens.verifiedAtStartup.files.length, 12);
      for (const f of record.lens.verifiedAtStartup.files) assert.match(f.sha256, /^[0-9a-f]{64}$/);
      const okCalls = callEntries(response).filter((e) => e.record.status === "OK");
      assert.equal(record.lens.perCall.length, okCalls.length);
      for (const pc of record.lens.perCall) {
        assert.equal(pc.lensCommit, record.lens.pinnedCommit);
        assert.equal(pc.commitVerifiedByGit, true);
        assert.deepEqual(pc.supports, getPointer(callRecord({ calls: record.calls }, pc.call), "/structuredContent/reading/supports"));
        for (const files of Object.values(pc.supports)) for (const f of files) assert.match(f.sha256, /^[0-9a-f]{64}$/);
      }
    }
  });

  await t.test("every displayed item resolves, in the exported file, to the value that was shown; both pointer bases agree", () => {
    let checked = 0;
    for (const [name, response] of Object.entries(responses)) {
      if (!response.calls) continue;
      const record = JSON.parse(JSON.stringify(buildExportRecord(response, { exportedAt: FIXED })));
      const view = buildView(response, { include: response.routing?.show });
      assert.equal(record.displayed.items.length, allItems(view).length, name);
      for (const it of record.displayed.items) {
        if (it.origin === "interface") {
          assert.equal(it.kind, KIND.NOTE);
          assert.doesNotMatch(it.text, /\d/, "interface notes carry no numbers");
          continue;
        }
        const rec = callRecord({ calls: record.calls }, it.call);
        assert.deepEqual(getPointer(rec, it.pointer), it.value, `${name}: ${it.label} @ ${it.pointer}`);
        if (it.mcpPointer !== null) assert.deepEqual(getPointer(rec.structuredContent, it.mcpPointer), it.value, `${name}: ${it.label} (MCP-relative)`);
        else assert.ok(!it.pointer.startsWith("/structuredContent"));
        checked++;
      }
    }
    assert.ok(checked > 200, `checked ${checked} displayed values`);
  });

  await t.test("abstentions keep the original code and message next to the Spanish gloss; observation and interpretation stay in separate layers", () => {
    for (const name of ["guided ámbito (abstention)", "chained ámbito licences (Lens abstains)", "full investigation without ámbito"]) {
      const record = JSON.parse(JSON.stringify(buildExportRecord(responses[name], { exportedAt: FIXED })));
      const abst = record.studioReading.abstentions.filter((a) => a.status === "ABSTENTION");
      assert.ok(abst.length >= 1, name);
      for (const a of abst) {
        assert.equal(a.originalCode, "NO_EVIDENCE_FOR_SCOPE");
        assert.equal(a.glossEs, REASON_GLOSS.NO_EVIDENCE_FOR_SCOPE);
        const rec = callRecord({ calls: record.calls }, a.call);
        assert.equal(getPointer(rec, a.codePointer), a.originalCode, "original code is the one in the response");
        assert.equal(getPointer(rec, a.messagePointer), a.originalMessage, "original message is verbatim");
      }
      // the gloss exists only in the interpretive layer, never inside the MCP responses
      const observed = JSON.stringify(record.calls);
      for (const g of Object.values(REASON_GLOSS)) assert.ok(!observed.includes(g), "gloss leaked into the observed layer");
      assert.equal(record.studioReading.origin, "studio-interface");
      assert.equal(record.displayed.items.every((i) => i.origin === "interface" || i.pointer !== undefined), true);
    }
  });

  await t.test("a refused question is exported as such: no calls, the reason and the alternatives", () => {
    const record = JSON.parse(JSON.stringify(buildExportRecord(responses["routing abstention"], { exportedAt: FIXED })));
    assert.equal(record.kind, "ROUTING_ABSTENTION");
    assert.equal(record.calls, null);
    assert.equal(record.displayed, null);
    assert.equal(record.studioReading, null);
    assert.equal(record.queriedAt, null);
    assert.deepEqual(record.lens.perCall, []);
    assert.equal(record.question.executed, false);
    assert.equal(record.question.abstention.reason, "CROSS_FAMILY_TOTAL");
    assert.ok(record.question.abstention.message.length > 20);
    assert.ok(record.question.abstention.alternatives.length > 0);
    assert.equal(record.interpretation, null);
  });

  await t.test("no total, sum, rate or density key is ever added by the export", () => {
    for (const [name, response] of Object.entries(responses)) {
      const record = buildExportRecord(response, { exportedAt: FIXED });
      const mine = { ...record, calls: undefined, mcp: undefined, lens: undefined };
      for (const k of keysDeep(mine)) assert.doesNotMatch(k, /^(total|sum|density|rate|dwellings)$/i, `${name}: ${k}`);
    }
  });

  await t.test("compact reading: answer, non-answers, coverage and critical limits come from the response; nothing is hidden", () => {
    const response = responses["guided licences"];
    const view = buildView(response, { include: response.routing.show });
    const reading = buildReading(view, response);
    assert.equal(reading.detailCount, allItems(view).length, "the detail still holds every item");
    // answer = the three family counts, equal to the MCP's, each with its pointer
    const fam = reading.answer.find((g) => g.sectionId === "licences").items;
    const perFamily = response.calls.licences.structuredContent.result.value.perFamily;
    assert.deepEqual(fam.map((i) => i.value), Object.values(perFamily));
    for (const i of fam) assert.equal(getPointer(callRecord(response, i.source.call), i.source.path), i.value);
    // critical limits stay in the reading
    const labels = reading.limits.flatMap((g) => g.items.map((i) => i.label));
    for (const must of ["Concedida ≠ construida", "Sin tasa de aprobación", "Sin total entre familias", "Alcance"]) assert.ok(labels.includes(must), must);
    // coverage: window and register coverage, with nulls kept as null
    const cov = reading.coverage.find((g) => g.sectionId === "licences").items;
    assert.ok(cov.some((i) => i.label === "Ventana de concesión: desde"));
    const refDate = cov.find((i) => i.label === "Fecha de referencia");
    assert.equal(refDate.value, response.calls.licences.structuredContent.result.freshness.reference_date);
    assert.equal(refDate.value, null, "null stays null (it is rendered as 'no declarado', never as zero)");
    // every flagged item exists in the view
    const all = new Set(allItems(view));
    for (const g of [...reading.answer, ...reading.coverage, ...reading.limits]) for (const i of g.items) assert.ok(all.has(i));
    assert.ok(buildView(response).sections.every((s) => s.id !== "reading"));
  });

  await t.test("compact reading of an abstention: code and original message kept, gloss added, not-queried sections listed", () => {
    const response = responses["full investigation without ámbito"];
    const reading = buildReading(buildView(response), response);
    const abst = reading.notAnswered.find((n) => n.status === "ABSTENTION");
    assert.equal(abst.code, "NO_EVIDENCE_FOR_SCOPE");
    assert.equal(abst.gloss, REASON_GLOSS.NO_EVIDENCE_FOR_SCOPE);
    assert.equal(abst.codeItem.value, "NO_EVIDENCE_FOR_SCOPE");
    assert.equal(abst.messageItem.value, response.calls.snapshot.structuredContent.ambitoAtPoint.message);
    assert.deepEqual(reading.notAnswered.filter((n) => n.status === "NOT_QUERIED").map((n) => n.sectionId).sort(), ["diff", "phases"]);
    // an unknown code has no gloss and is not invented
    const tampered = structuredClone(response);
    tampered.calls.snapshot.structuredContent.ambitoAtPoint.reason = "SOMETHING_NEW";
    const r2 = buildReading(buildView(tampered), tampered);
    const unknown = r2.notAnswered.find((n) => n.status === "ABSTENTION");
    assert.deepEqual([unknown.code, unknown.gloss], ["SOMETHING_NEW", null]);
  });

  await t.test("chained answer: the reading shows the ámbito count, the scope split and the unlocated rows as critical", () => {
    const response = responses["chained ámbito licences (counted)"];
    const reading = buildReading(buildView(response, { include: response.routing.show }), response);
    const head = reading.answer.find((g) => g.sectionId === "ambito-licences").items.map((i) => i.value);
    assert.deepEqual(head, ["COUNTED", 6, 0]);
    const crit = reading.limits.find((g) => g.sectionId === "ambito-licences").items.map((i) => i.label);
    assert.ok(crit.some((l) => /sin geolocalizar/.test(l)));
    assert.ok(crit.some((l) => /marca de proximidad/.test(l)));
    assert.ok(crit.some((l) => /Techo de interpretación del recuento por ámbito/.test(l)));
    const cov = reading.coverage.find((g) => g.sectionId === "ambito-licences").items.map((i) => i.label);
    for (const must of ["Edición de planeamiento aplicada", "Periodo de concesión del registro: desde", "Periodo de concesión del registro: hasta"]) assert.ok(cov.includes(must), must);
  });
});
