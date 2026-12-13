// End-to-end browser check of Studio v0.3 over the REAL Madrid Evidence MCP: chained ámbito licences, compact reading,
// pointer bases in the inspector, JSON export (real download) and the blocked state.
//   MADRID_LENS_ROOT=/path/to/lens npm run test:studio-v03-browser   (PLAYWRIGHT_CHROMIUM=/path/to/chrome optional)
//   STUDIO_SCREENSHOTS_DIR=/path  also writes review screenshots (not asserted).
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { createStudio } from "../studio/server.mjs";

const LENS_ROOT = process.env.MADRID_LENS_ROOT;
const ACTIVE_LENS_PIN = JSON.parse(readFileSync(new URL("../mcp/madrid-evidence/lens-pin-v0.5.1.json", import.meta.url), "utf8"));
assert.ok(LENS_ROOT, "MADRID_LENS_ROOT is not set: the browser check needs the real MCP");
const SHOTS = process.env.STUDIO_SCREENSHOTS_DIR;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const shot = (page, name, opts = {}) => (SHOTS ? page.screenshot({ path: path.join(SHOTS, name), ...opts }) : undefined);

const studio = await createStudio({ lensRoot: LENS_ROOT });
const port = await studio.listen(0);
const blocked = await createStudio({ lensRoot: "/nonexistent/lens-checkout" });
const blockedPort = await blocked.listen(0);
const mcpCalls = [];
const orig = studio.session.call.bind(studio.session);
studio.session.call = async (tool, args) => (mcpCalls.push(tool), orig(tool, args));
let browser;
try {
  browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {}) });
  const newPage = async (viewport, url = `http://127.0.0.1:${port}/`, state = "READY") => {
    const page = await browser.newPage({ viewport, deviceScaleFactor: SHOTS ? 2 : 1 });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route(/^https:\/\/tile\.openstreetmap\.org\//, (r) => r.abort());
    await page.goto(url);
    await page.waitForSelector(`.mcp-status[data-state=${state}]`);
    return { page, errors };
  };
  const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const askGuided = async (page, chip) => {
    await page.click(`#guided-list .chip[data-id="${chip}"]`);
    await page.click("#ask-run");
    await page.waitForFunction(() => document.querySelector("#ask-run").textContent === "Preguntar");
    await page.waitForSelector("#interpretation .interp, #sec-routing-abstention");
  };
  const download = async (page) => {
    const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#export")]);
    const record = JSON.parse(readFileSync(await dl.path(), "utf8"));
    return { name: dl.suggestedFilename(), record };
  };

  const { page, errors } = await newPage({ width: 1440, height: 1000 });
  const mcpStatus = await page.textContent(".mcp-status");
  assert.ok(mcpStatus.includes(`MCP verificado · Lens ${ACTIVE_LENS_PIN.commit.slice(0, 7)} · servidor `), mcpStatus);
  assert.ok(mcpStatus.includes("servidor 0.5."), mcpStatus);
  assert.match(await page.textContent("h1"), /v0\.3/);
  assert.equal(await page.isDisabled("#export"), true, "nothing to export before a response");
  assert.equal(await page.locator("#guided-list .chip").count(), 5);

  // 1) Chained question at the pilot point (API.06.03)
  mcpCalls.length = 0;
  await askGuided(page, "licencias-ambito");
  assert.deepEqual(mcpCalls.slice(0, 2), ["ambito_snapshot_at_point", "ambito_building_licences"]);
  assert.ok(!mcpCalls.includes("licences_in_lens"));
  const interp = await page.textContent("#interpretation");
  assert.match(interp, /Llamadas MCP encadenadas/);
  assert.match(interp, /ambito_building_licences/);
  assert.match(interp, /"code":\s*"API\.06\.03"/);
  assert.match(interp, /respuesta del MCP/);
  assert.equal(await page.locator("#sec-ambito-licences").count(), 1);
  assert.equal(await page.locator("#sec-licences").count(), 0, "the circle's licences are not part of this answer");
  const scope = await page.textContent("#sec-ambito-licences .scope");
  assert.match(scope, /no el círculo de consulta/);

  // compact reading: present, before the detail, with the critical limits visible and the secondary detail closed
  assert.equal(await page.locator("#reading-card").count(), 1);
  const order = await page.evaluate(() => document.querySelector("#reading-card").getBoundingClientRect().top < document.querySelector("#sec-ambito").getBoundingClientRect().top);
  assert.ok(order, "the compact reading comes before the detail");
  const reading = await page.textContent("#reading-card");
  for (const must of ["Qué responde", "Cobertura temporal y fechas", "Límites interpretativos (siempre visibles)", "Edición de planeamiento aplicada", "Periodo de concesión del registro", "sin geolocalizar", "marca de proximidad"]) assert.ok(reading.includes(must), must);
  assert.ok(await page.locator("#reading-card :is(.kv, .lims li):has-text('marca de proximidad')").first().isVisible(), "the 10 m limit is visible, not collapsed");
  assert.ok(await page.locator("#sec-ambito-licences .group:has-text('Límites interpretativos')").first().isVisible());
  const closed = await page.$$eval("#sections details.secondary-group", (ds) => ds.map((d) => d.open));
  assert.ok(closed.length >= 1 && closed.every((o) => o === false), "secondary detail is grouped and closed");
  await shot(page, "1-desktop-chained-answer.png", { fullPage: true });

  // inspector: both pointer bases, with the explanation
  await page.locator("#sec-ambito-licences .group .item .trace").first().click();
  const meta = await page.$$eval("#insp-meta dt", (dts) => dts.map((d) => [d.textContent, d.nextElementSibling.textContent]));
  const row = (k) => meta.find(([x]) => x.startsWith(k))?.[1];
  assert.match(row("Puntero JSON"), /^\/structuredContent\/result\/value\//);
  assert.match(row("Puntero en el structuredContent del MCP"), /^\/result\/value\//);
  assert.match(row("Los punteros de arriba"), /envoltorio/);
  assert.match(await page.textContent(".insp-note"), /structuredContent/);
  await shot(page, "2-desktop-inspector-pointers.png");
  await page.click("#inspector .close");

  // export: a real download, with the record's content
  assert.equal(await page.isDisabled("#export"), false);
  const e1 = await download(page);
  assert.match(e1.name, /^sk-studio-question-answer-\d{8}-\d{6}Z\.json$/);
  assert.equal(e1.record.schema, "sk-studio-record/1");
  assert.equal(e1.record.question.intent, "LICENCES_IN_AMBITO");
  assert.equal(e1.record.calls.ambitoLicences.arguments.code, "API.06.03");
  assert.equal(e1.record.calls.ambitoLicences.structuredContent.result.value.building_licences, Number(await page.locator("#sec-ambito-licences .item:has-text('Licencias de edificación concedidas con punto') .item-value").first().textContent()));
  assert.equal(e1.record.lens.pinnedCommit, ACTIVE_LENS_PIN.commit);
  assert.match(e1.record.mcp.verification.serverInfo.version, /^0\.5\./);
  assert.equal(e1.record.calls.licences, null);

  // 2) Lens abstains for the code (ámbito without published state): fill the point, ask again
  await page.fill("#lon", "-3.606654");
  await page.fill("#lat", "40.436525");
  await askGuided(page, "licencias-ambito");
  const abs = await page.textContent("#sec-ambito-licences");
  assert.match(abs, /NO_EVIDENCE_FOR_SCOPE/);
  assert.match(abs, /no es un cero/);
  assert.equal(await page.locator("#sec-ambito-licences .item.k-FACT").count(), 0, "no figure under the abstention");
  const readingAbs = await page.textContent("#reading-card");
  assert.match(readingAbs, /Glosa de Studio \(no es texto de Lens\)/);
  assert.match(readingAbs, /NO_EVIDENCE_FOR_SCOPE/);
  assert.match(readingAbs, /sin traducir/);
  await shot(page, "3-desktop-lens-abstention.png", { fullPage: true });

  // 3) No ámbito at the point: the building tool is not called; the abstention is the answer; it is exportable
  await page.fill("#lon", "-3.6920");
  await page.fill("#lat", "40.4460");
  mcpCalls.length = 0;
  await askGuided(page, "licencias-ambito");
  assert.ok(!mcpCalls.includes("ambito_building_licences"));
  assert.match(await page.textContent("#sec-ambito-licences"), /No consultado|no es un cero/);
  assert.match(await page.textContent("#interpretation"), /no se ejecutó/);
  const e2 = await download(page);
  assert.equal(e2.record.calls.ambitoLicences, null);
  assert.equal(e2.record.studioReading.abstentions.find((a) => a.status === "ABSTENTION").originalCode, "NO_EVIDENCE_FOR_SCOPE");

  // 4) A refused question is exportable too
  await page.fill("#question", "¿Cuántas licencias en total?");
  await page.click("#ask-run");
  await page.waitForSelector("#sec-routing-abstention");
  const e3 = await download(page);
  assert.match(e3.name, /routing-abstention/);
  assert.equal(e3.record.calls, null);
  assert.equal(e3.record.question.abstention.reason, "CROSS_FAMILY_TOTAL");
  await shot(page, "4-desktop-question-refused.png");

  // 5) v0.1 full investigation: compact reading + grouped detail; export of the full record
  await page.fill("#lon", "-3.691757");
  await page.fill("#lat", "40.395543");
  await page.click("#run");
  await page.waitForSelector("#sec-licences");
  assert.equal(await page.locator("#reading-card").count(), 1);
  assert.ok((await page.locator("#sections details.secondary-group").count()) >= 3);
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  const e4 = await download(page);
  assert.equal(e4.record.kind, "FULL_INVESTIGATION");
  assert.equal(e4.record.calls.ambitoLicences, undefined);
  console.log(`full investigation page height: ${h}px (v0.2 measured about 11900px at 1440px width)`);
  await shot(page, "5-desktop-full-investigation.png", { fullPage: true });
  assert.deepEqual(errors, []);

  // 6) Mobile 390 px
  const mobile = await newPage({ width: 390, height: 844 });
  await askGuided(mobile.page, "licencias-ambito");
  assert.ok((await overflow(mobile.page)) <= 0, `overflow after the chained answer: ${await overflow(mobile.page)}px`);
  await shot(mobile.page, "6-mobile-chained-answer.png", { fullPage: true });
  assert.deepEqual(mobile.errors, []);

  // 7) Blocked MCP: nothing to export
  const bl = await newPage({ width: 1200, height: 900 }, `http://127.0.0.1:${blockedPort}/`, "BLOCKED");
  assert.equal(await bl.page.isDisabled("#export"), true);
  assert.equal(await bl.page.isDisabled("#ask-run"), true);
  await shot(bl.page, "7-blocked.png");

  console.log("studio v0.3 browser check passed: chained ámbito licences (two calls, code from the MCP); compact reading before detail with critical limits visible; both pointer bases in the inspector; JSON export downloads for answer, Lens abstention, no-ámbito, refused question and full run; mobile 390 px without overflow; blocked state ok");
} finally {
  await browser?.close();
  await studio.close();
  await blocked.close();
}
