// Browser side of Spatial Investigation Studio. Renders the MCP's structuredContent through the
// shared view model; all data reaches the DOM through textContent.
import { buildReading, buildView, callRecord, getPointer, KIND, mcpPointer } from "./evidence-view.mjs";
import { buildExportRecord, exportFileName } from "./export-record.mjs";

// Pilot reference point: Renfe station record (2019), lon -3.692207, lat 40.446612. The record labels
// them "UTM" although they are written as decimal degrees; they are used as WGS84 lon/lat provisionally.
const PILOT = Object.freeze({ lon: -3.692207, lat: 40.446612 });
const KIND_LABEL = { FACT: "Hecho", LIMITATION: "Limitación", ABSTENTION: "Abstención", CONTEXT: "Contexto", ERROR: "Error", NOTE: "Nota" };
const STATUS_LABEL = { CONSULTED_LAYER: "Capa consultada", EVIDENCE: "Evidencia", ABSTENTION: "Abstención", NOT_QUERIED: "No consultado", NOT_RUN: "No ejecutado", ERROR: "Error" };

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

let lastResponse = null;
let lastExport = null; // the last executed response, including a routing abstention (which has no calls): what "Exportar" saves
function setExportable(response) {
  lastExport = response;
  $("export").disabled = !response;
}

// Concise announcement for screen readers; the results container itself is not a live region.
function announce(text) {
  const box = $("sr-status");
  box.textContent = "";
  setTimeout(() => (box.textContent = text), 60);
}

// ---- Map --------------------------------------------------------------------------------------
let map = null;
let marker = null;
let circle = null;
function initMap() {
  if (!window.L) {
    $("tiles-note").hidden = false;
    $("tiles-note").textContent = "No se pudo cargar la librería del mapa.";
    return;
  }
  map = L.map("map", { zoomControl: true, attributionControl: true }).setView([PILOT.lat, PILOT.lon], 15);
  let tileLoaded = false;
  let tileErrors = 0;
  const tilesDown = () => ($("tiles-note").hidden = false);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">colaboradores de OpenStreetMap</a>',
  })
    .on("tileload", () => {
      tileLoaded = true;
      $("tiles-note").hidden = true;
    })
    .on("tileerror", () => {
      if (++tileErrors >= 4 && !tileLoaded) tilesDown();
    })
    .addTo(map);
  // Tile requests can hang rather than fail (offline or behind a proxy).
  setTimeout(() => !tileLoaded && tilesDown(), 8000);
  map.on("click", (e) => {
    $("lon").value = e.latlng.lng.toFixed(6);
    $("lat").value = e.latlng.lat.toFixed(6);
    drawQuery();
  });
}
function drawQuery() {
  if (!map) return;
  const lon = Number($("lon").value);
  const lat = Number($("lat").value);
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return;
  const radius = Number(document.querySelector("input[name=radius]:checked").value);
  marker?.remove();
  circle?.remove();
  circle = L.circle([lat, lon], { radius, color: "#2563eb", weight: 2, dashArray: "6 6", fillOpacity: 0.06 }).addTo(map);
  marker = L.circleMarker([lat, lon], { radius: 6, color: "#fff", weight: 2, fillColor: "#0f172a", fillOpacity: 1 }).addTo(map);
  circle.bindTooltip(`Círculo de consulta · ${radius} m (no es un ámbito)`);
  map.fitBounds(circle.getBounds(), { padding: [16, 16], maxZoom: 17 });
}

// ---- MCP status -------------------------------------------------------------------------------
function showStatus(st) {
  const box = $("mcp-status");
  box.dataset.state = st.state;
  const commit = st.pinnedLensCommit ? st.pinnedLensCommit.slice(0, 7) : "?";
  const server = st.verification?.serverInfo?.version;
  box.querySelector(".txt").textContent =
    st.state === "READY" ? `MCP verificado · Lens ${commit}${server ? ` · servidor ${server}` : ""}` : `MCP ${st.state}${st.error ? ` — ${st.error}` : ""}`;
  $("run").disabled = st.state !== "READY";
  $("ask-run").disabled = st.state !== "READY";
}
async function loadStatus() {
  try {
    const res = await fetch("/api/status");
    showStatus(await res.json());
  } catch {
    showStatus({ state: "BLOCKED", error: "No hay conexión con el servidor local del estudio." });
  }
}

// ---- Rendering --------------------------------------------------------------------------------
function formatValue(value) {
  if (value === null) return { text: "null", cls: "v-null", hint: "valor nulo en la fuente: desconocido, no cero" };
  if (typeof value === "boolean") return { text: String(value), cls: "v-bool" };
  if (Array.isArray(value)) return { text: value.join(" · "), cls: "v-list" };
  if (typeof value === "object") return { text: JSON.stringify(value), cls: "v-obj" };
  return { text: String(value), cls: typeof value === "number" ? "v-num" : String(value).length > 90 ? "v-long" : "v-text" };
}

function renderItem(item, response, section, opts = {}) {
  const li = el("li", `item k-${item.kind}`);
  const head = el("div", "item-head");
  head.append(el("span", "badge", KIND_LABEL[item.kind]), el("span", "item-label", item.label));
  li.append(head);
  const f = formatValue(item.value);
  // In the compact reading a null date or state is spelled out; it is still null in the response and in the export.
  if (opts.spellNull && item.value === null) f.text = "no declarado por la fuente (null en la respuesta)";
  const val = el(f.cls === "v-long" ? "p" : "span", `item-value ${f.cls}`, f.text);
  if (item.unitPath) {
    const unit = getPointer(callRecord(response, item.source.call), item.unitPath);
    if (unit !== undefined) val.append(el("span", "unit", ` ${unit}`));
  }
  li.append(val);
  if (f.hint) li.append(el("span", "null-hint", f.hint));
  if (item.source?.call) {
    const btn = el("button", "trace", "Ver origen");
    btn.type = "button";
    btn.setAttribute("aria-label", `Ver origen de: ${item.label}`);
    btn.addEventListener("click", () => openInspector(item, section, response));
    li.append(btn);
  }
  return li;
}

function renderSection(section, response) {
  const card = el("article", `card st-${section.status}`);
  card.id = `sec-${section.id}`;
  const head = el("header", "card-head");
  const titles = el("div");
  titles.append(el("h2", null, section.title), el("p", "scope", section.scope));
  head.append(titles, el("span", `status s-${section.status}`, STATUS_LABEL[section.status] || section.status));
  card.append(head);

  if (section.families?.length) {
    const grid = el("div", "families");
    grid.setAttribute("aria-label", "Familias de licencias, cada una por separado");
    for (const fam of section.families) {
      const tile = el("section", "family");
      const [count, ...rest] = fam.items;
      if (count && count.kind === KIND.FACT) {
        tile.append(el("p", "fam-name", count.label), el("p", "fam-key", fam.family));
        const big = el("p", "fam-count", String(count.value));
        tile.append(big, el("p", "fam-caption", "licencias concedidas localizadas en el círculo"));
        const btn = el("button", "trace", "Ver origen");
        btn.type = "button";
        btn.addEventListener("click", () => openInspector(count, section, response));
        tile.append(btn);
      }
      const ul = el("ul", "items compact");
      for (const it of count?.kind === KIND.FACT ? rest : fam.items) ul.append(renderItem(it, response, section));
      tile.append(ul);
      grid.append(tile);
    }
    card.append(grid, el("p", "no-sum", "Familias distintas: no se suman ni se ofrece un total conjunto."));
  }

  // Secondary detail (dates, coverage, traces) is grouped in a closed <details>; facts, abstentions, errors, the
  // critical interpretive limits, out-of-scope context and notes always stay visible.
  const groups = [
    ["Hechos", (i) => i.kind === KIND.FACT],
    ["Abstenciones y errores", (i) => i.kind === KIND.ABSTENTION || i.kind === KIND.ERROR],
    ["Límites interpretativos", (i) => i.kind === KIND.LIMITATION && i.critical],
    ["Contexto fuera del alcance de la consulta", (i) => i.kind === KIND.CONTEXT],
    ["Notas de interpretación", (i) => i.kind === KIND.NOTE],
  ];
  for (const [label, pick] of groups) {
    const items = section.items.filter(pick);
    if (!items.length) continue;
    const g = el("div", "group");
    g.append(el("h3", null, label));
    const ul = el("ul", "items");
    items.forEach((i) => ul.append(renderItem(i, response, section)));
    g.append(ul);
    card.append(g);
  }
  const secondary = section.items.filter((i) => i.kind === KIND.LIMITATION && !i.critical);
  if (secondary.length) {
    const d = el("details", "secondary-group");
    d.append(el("summary", null, `Cobertura, fechas y trazas (${secondary.length})`));
    const ul = el("ul", "items");
    secondary.forEach((i) => ul.append(renderItem(i, response, section)));
    d.append(ul);
    card.append(d);
  }
  return card;
}

// Dense rendering of an item for the compact reading: "label: value" plus a small origin button (same inspector).
function renderKv(item, response, section, opts = {}) {
  const span = el("span", `kv k-${item.kind}`);
  span.append(el("span", "kv-label", `${item.label}: `));
  const f = formatValue(item.value);
  if (opts.spellNull && item.value === null) f.text = "no declarado por la fuente (null)";
  const val = el("span", `kv-value ${f.cls}`, f.text);
  if (item.unitPath) {
    const unit = getPointer(callRecord(response, item.source.call), item.unitPath);
    if (unit !== undefined) val.append(el("span", "unit", ` ${unit}`));
  }
  span.append(val);
  if (item.source?.call) {
    const btn = el("button", "trace trace-sm", "origen");
    btn.type = "button";
    btn.setAttribute("aria-label", `Ver origen de: ${item.label}`);
    btn.addEventListener("click", () => openInspector(item, section, response));
    span.append(" ", btn);
  }
  return span;
}

function renderReading(reading, view, response) {
  const card = el("article", "card reading");
  card.id = "reading-card";
  const head = el("header", "card-head");
  const t = el("div");
  t.append(el("h2", null, "Lectura compacta"), el("p", "scope", `Lo esencial de esta respuesta en pocas líneas; cada valor abre su origen. El detalle completo (${reading.detailCount} elementos) sigue debajo, sección por sección.`));
  head.append(t, el("span", "status s-EVIDENCE", "Interfaz"));
  card.append(head);
  const sectionOf = (id) => view.sections.find((s) => s.id === id);
  const kvs = (items, sectionId, opts) => {
    const box = el("div", "kvs");
    items.forEach((i) => box.append(renderKv(i, response, sectionOf(sectionId), opts)));
    return box;
  };
  const block = (label, nodes) => {
    if (!nodes.length) return;
    const g = el("div", "group");
    g.append(el("h3", null, label), ...nodes);
    card.append(g);
  };
  const sub = (title, scope) => {
    const p = el("p", "sub", title);
    if (scope) p.append(el("span", "scope", scope));
    return p;
  };
  block("Qué responde", reading.answer.flatMap((g) => [sub(g.title, g.scope), kvs(g.items, g.sectionId)]));
  block(
    "Qué no responde: abstenciones, no consultado y errores",
    reading.notAnswered.map((n) => {
      const box = el("div", "abstain-entry");
      box.append(sub(n.title));
      if (n.status === "ABSTENTION") {
        box.append(kvs([n.codeItem, n.messageItem, n.prohibitionItem].filter(Boolean), n.sectionId));
        const g = el("p", "gloss");
        if (n.gloss) g.append(el("strong", null, "Glosa de Studio (no es texto de Lens): "), n.gloss);
        else g.append(el("strong", null, "Sin glosa en Studio para este código: "), "lee el código y el mensaje originales.");
        g.append(" El código y el mensaje de arriba son los originales de Lens, sin traducir.");
        box.append(g);
      } else box.append(kvs(n.items.filter((i) => i.source?.call), n.sectionId), ...n.items.filter((i) => !i.source?.call).map((i) => el("p", "gloss", i.value)));
      return box;
    })
  );
  block("Cobertura temporal y fechas", reading.coverage.flatMap((g) => [sub(g.title), kvs(g.items, g.sectionId, { spellNull: true })]));
  const seenLimits = new Map();
  block(
    "Límites interpretativos (siempre visibles)",
    reading.limits.flatMap((g) => {
      const ul = el("ul", "lims");
      for (const i of g.items) {
        const li = el("li");
        // Un mismo techo interpretativo (texto idéntico) se muestra completo una sola vez en la tarjeta compacta;
        // en el resto se remite a la primera aparición. El detalle por sección y la exportación conservan el texto íntegro.
        const text = formatValue(i.value).text;
        const first = seenLimits.get(text);
        if (first) li.append(el("strong", null, `${i.label}: `), `igual que el límite ya mostrado en «${first}».`);
        else {
          seenLimits.set(text, g.title);
          li.append(el("strong", null, `${i.label}: `), text);
        }
        if (i.source?.call) {
          const btn = el("button", "trace trace-sm", "origen");
          btn.type = "button";
          btn.setAttribute("aria-label", `Ver origen de: ${i.label}`);
          btn.addEventListener("click", () => openInspector(i, sectionOf(g.sectionId), response));
          li.append(" ", btn);
        }
        ul.append(li);
      }
      return [sub(g.title), ul];
    })
  );
  return card;
}

function render(response) {
  lastResponse = response;
  setExportable(response);
  const view = buildView(response, { include: response.routing?.show });
  $("reading").replaceChildren(renderReading(buildReading(view, response), view, response));
  const r = response.request;
  $("interpretation").replaceChildren(...(response.interpretation ? [renderInterpretation(response.interpretation)] : []));
  $("query-line").textContent = response.routing?.intent === "SOURCE_PROVENANCE" ? `fuente ${response.routing.sourceId} (sin punto)` : `lon ${r.lon} · lat ${r.lat} · radio ${r.radiusM} m${r.window ? ` · ventana ${r.window.from} → ${r.window.to}` : " · ventana por defecto de Lens"}`;
  const summary = $("summary");
  summary.replaceChildren();
  for (const s of view.sections) {
    const li = el("li", `s-${s.status}`);
    const a = el("a", null, s.title);
    a.href = `#sec-${s.id}`;
    li.append(a, el("span", "status-chip", STATUS_LABEL[s.status] || s.status));
    summary.append(li);
  }
  const container = $("sections");
  container.replaceChildren(...view.sections.map((s) => renderSection(s, response)));
  $("empty").hidden = true;
  $("results").hidden = false;
  announce(`Resultados actualizados: ${view.sections.length} secciones.`);
}

function renderFailure(title, message, details) {
  lastResponse = null;
  setExportable(null);
  $("reading").replaceChildren();
  $("empty").hidden = true;
  $("results").hidden = false;
  $("query-line").textContent = "—";
  $("summary").replaceChildren();
  $("interpretation").replaceChildren();
  const card = el("article", "card st-ERROR");
  const head = el("header", "card-head");
  head.append(el("h2", null, title), el("span", "status s-ERROR", "Error"));
  card.append(head, el("p", "fail-msg", message));
  if (details?.length) {
    const ul = el("ul", "fail-list");
    details.forEach((d) => ul.append(el("li", null, d)));
    card.append(ul);
  }
  card.append(el("p", "scope", "No se muestra ningún resultado: no hay evidencia verificada para esta consulta."));
  $("sections").replaceChildren(card);
  announce(`Error: ${title}. No se muestra ningún resultado.`);
}

// ---- Inspector --------------------------------------------------------------------------------
function openInspector(item, section, response) {
  const record = callRecord(response, item.source.call);
  const meta = $("insp-meta");
  meta.replaceChildren();
  const row = (k, v) => meta.append(el("dt", null, k), el("dd", null, v));
  row("Afirmación", item.label);
  row("Tipo", KIND_LABEL[item.kind]);
  row("Herramienta MCP", record.tool);
  row("Argumentos", JSON.stringify(record.arguments));
  row("Estado de la llamada", record.status);
  row("Puntero JSON", item.source.path);
  row("Valor en ese puntero", JSON.stringify(getPointer(record, item.source.path)));
  const mp = mcpPointer(item.source.path);
  row("Puntero en el structuredContent del MCP", mp === null ? "— (no apunta al structuredContent del MCP: es un dato del registro de la llamada de Studio)" : mp === "" ? "(el structuredContent completo)" : mp);
  row("Los punteros de arriba se refieren a", "el registro de la llamada de Studio (envoltorio), no al structuredContent ni al mensaje completo del protocolo MCP");
  row("Alcance", section.scope);
  row("Commit de Lens declarado", String(getPointer(record, "/structuredContent/reading/lensCommit") ?? "—"));
  const sup = $("insp-supports");
  sup.replaceChildren();
  const files = section.supports ? getPointer(record, section.supports) : undefined;
  if (Array.isArray(files)) files.forEach((f) => sup.append(el("li", null, `${f.path} · sha256 ${f.sha256}`)));
  else sup.append(el("li", null, "Sin archivos de respaldo: la llamada no devolvió evidencia."));
  $("insp-raw").textContent = JSON.stringify(record, null, 2);
  $("inspector").showModal();
}

// ---- Form -------------------------------------------------------------------------------------
function setPilot() {
  $("lon").value = PILOT.lon.toFixed(6);
  $("lat").value = PILOT.lat.toFixed(6);
  drawQuery();
}

// Reads and validates the controls (shared by the full investigation and by questions).
function readControls() {
  const lon = Number($("lon").value);
  const lat = Number($("lat").value);
  const radiusM = Number(document.querySelector("input[name=radius]:checked").value);
  const from = $("win-from").value;
  const to = $("win-to").value;
  if ($("lon").value === "" || $("lat").value === "" || !Number.isFinite(lon) || !Number.isFinite(lat)) return { error: "Introduce una longitud y una latitud numéricas." };
  if ((from && !to) || (!from && to)) return { error: "La ventana necesita ambas fechas, o ninguna." };
  return { body: { lon, lat, radiusM, ...(from && to ? { window: { from, to } } : {}) } };
}

async function submit(e) {
  e.preventDefault();
  const err = $("form-error");
  err.hidden = true;
  const controls = readControls();
  if (controls.error) {
    err.textContent = controls.error;
    err.hidden = false;
    return;
  }
  const body = controls.body;
  drawQuery();
  const btn = $("run");
  btn.disabled = true;
  btn.textContent = "Consultando MCP…";
  try {
    const res = await fetch("/api/investigate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    if (res.ok) render(data);
    else {
      renderFailure(data.error || "Error", data.mcp?.error || "La consulta no se ejecutó.", data.details);
      if (data.mcp) showStatus(data.mcp);
    }
  } catch (error) {
    renderFailure("Servidor local no disponible", error.message);
  } finally {
    btn.textContent = "Investigar";
    await loadStatus();
  }
}

// ---- Questions (v0.2) -------------------------------------------------------------------------
let catalogue = null;
let guidedChoice = null; // { id, sourceId? } while the field still holds that guided question's text

function renderInterpretation(i) {
  const card = el("article", "card interp");
  const head = el("header", "card-head interp-head");
  head.append(el("h2", null, "Interpretación de la pregunta"), el("span", "status s-EVIDENCE", "Enrutada"), el("p", "scope", "Cómo se ha entendido la pregunta, antes de consultar el MCP (enrutador determinista, sin LLM)."));
  const dl = el("dl");
  const row = (k, v) => {
    dl.append(el("dt", null, k));
    const dd = el("dd");
    if (v instanceof Node) dd.append(v);
    else dd.textContent = v;
    dl.append(dd);
  };
  row("Pregunta", i.question);
  row("Intención", i.intentLabel);
  if (i.steps?.length > 1) {
    // Chained question: every call, with where each argument comes from.
    const ol = el("ol", "steps");
    i.steps.forEach((st) => {
      const li = el("li");
      li.append(el("code", null, st.tool), " con ", el("code", null, JSON.stringify(st.arguments).replace(/,/g, ", ")));
      li.append(` — origen: ${[...new Set(Object.values(st.argumentOrigin))].join(" · ")}`);
      if (st.executed === false) li.append(" — no se ejecutó (sin código de ámbito)");
      ol.append(li);
    });
    row("Llamadas MCP encadenadas", ol);
  } else {
    row("Herramienta MCP", el("code", null, i.tool));
    const args = el("code", null, JSON.stringify(i.arguments).replace(/,/g, ", ")); // same JSON, with spaces so it wraps at word boundaries
    row("Argumentos", args);
    row("Origen", [...new Set(Object.values(i.argumentOrigin))].join(" · "));
  }
  card.append(head, dl);
  // Routing detail (how the question was matched) is one click away, not removed.
  const more = el("details", "interp-more");
  more.append(el("summary", null, "Detalle del enrutamiento"));
  const dl2 = el("dl");
  const row2 = (k, v) => dl2.append(el("dt", null, k), el("dd", null, v));
  row2("Vía", i.via === "guided" ? "pregunta guiada (intención estructurada, validada por el servidor)" : "texto libre (léxico español cerrado)");
  if (i.recognized?.length) row2("Palabras reconocidas", i.recognized.join(", "));
  more.append(dl2);
  card.append(more);
  if (i.notes?.length) {
    const ul = el("ul");
    i.notes.forEach((n) => ul.append(el("li", null, n)));
    card.append(ul);
  }
  return card;
}

function renderRoutingAbstention(data) {
  lastResponse = null;
  setExportable(data); // a refused question is also a record: what was asked and why nothing was run
  $("reading").replaceChildren();
  const r = data.routing;
  $("empty").hidden = true;
  $("results").hidden = false;
  $("query-line").textContent = "—";
  $("summary").replaceChildren();
  $("interpretation").replaceChildren();
  const card = el("article", "card abstain-card");
  card.id = "sec-routing-abstention";
  const head = el("header", "card-head");
  const t = el("div");
  t.append(el("h2", null, "Pregunta no admitida: no se ha consultado el MCP"), el("p", "scope", `Pregunta: ${r.question || "(vacía)"}`));
  head.append(t, el("span", "status s-ABSTENTION", "Abstención"));
  card.append(head, el("p", "reason-code", `Motivo: ${r.reason}`), el("p", "fail-msg", r.message));
  card.append(el("p", "scope", "No se ha ejecutado ninguna consulta y no se muestra ninguna evidencia. Nada se responde parcialmente sin que lo pidas: elige una alternativa."));
  if (r.alternatives?.length) {
    const ul = el("ul", "alts");
    for (const a of r.alternatives) {
      const li = el("li");
      const b = el("button", "chip", a.text);
      b.type = "button";
      b.append(el("span", "partial", a.answersOnlyPart ? `${a.why} · responde solo a una parte de tu pregunta` : a.why));
      b.addEventListener("click", () => runGuided(a.guided, a.sourceId));
      li.append(b);
      ul.append(li);
    }
    card.append(ul);
  }
  $("sections").replaceChildren(card);
  announce(`Pregunta no admitida, motivo ${r.reason}. No se ha consultado el MCP.`);
}

async function postAsk(payload) {
  const controls = readControls();
  const err = $("ask-error");
  err.hidden = true;
  if (controls.error) {
    err.textContent = controls.error;
    err.hidden = false;
    return;
  }
  drawQuery();
  const btn = $("ask-run");
  btn.disabled = true;
  btn.textContent = "Consultando…";
  try {
    const res = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...payload, ...controls.body }) });
    const data = await res.json();
    if (!res.ok) {
      renderFailure(data.error || "Error", data.mcp?.error || "La pregunta no se ejecutó.", data.details);
      if (data.mcp) showStatus(data.mcp);
    } else if (data.routing.status === "ABSTAIN") renderRoutingAbstention(data);
    else render(data);
    if (res.ok) $("results").scrollIntoView({ block: "start" }); // on narrow screens the answer sits below the controls
  } catch (error) {
    renderFailure("Servidor local no disponible", error.message);
  } finally {
    btn.textContent = "Preguntar";
    await loadStatus();
  }
}

function setGuided(id, sourceId) {
  const g = catalogue.guided.find((x) => x.id === id);
  guidedChoice = { id, ...(sourceId ? { sourceId } : {}) };
  $("question").value = g.needsSource ? (sourceId ? catalogue.sources.find((s) => s.id === sourceId).question : "¿De dónde proceden los datos de la fuente elegida y qué límites tienen?") : g.text;
  if (sourceId) $("source").value = sourceId;
  $("question").dataset.guidedText = $("question").value;
  for (const b of document.querySelectorAll("#guided-list .chip")) b.setAttribute("aria-pressed", String(b.dataset.id === id));
}
function runGuided(id, sourceId) {
  setGuided(id, sourceId);
  return postAsk({ mode: "guided", guided: id, ...(sourceId ? { sourceId } : {}) });
}
function askSubmit(e) {
  e.preventDefault();
  if (guidedChoice && $("question").dataset.guidedText === $("question").value) {
    const sourceId = guidedChoice.id === "procedencia" ? $("source").value || undefined : undefined;
    return postAsk({ mode: "guided", guided: guidedChoice.id, ...(sourceId ? { sourceId } : {}) });
  }
  return postAsk({ mode: "text", question: $("question").value });
}

async function loadCatalogue() {
  try {
    catalogue = await (await fetch("/api/questions")).json();
  } catch {
    $("ask-error").textContent = "No se pudo cargar el catálogo de preguntas guiadas; el campo de texto sigue disponible.";
    $("ask-error").hidden = false;
    return;
  }
  const list = $("guided-list");
  for (const g of catalogue.guided) {
    const b = el("button", "chip", g.needsSource ? "¿De dónde proceden los datos de una fuente y qué límites tienen?" : g.text);
    b.type = "button";
    b.dataset.id = g.id;
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => {
      setGuided(g.id, g.needsSource ? $("source").value || undefined : undefined);
    });
    list.append(b);
  }
  for (const s of catalogue.sources) {
    const o = document.createElement("option");
    o.value = s.id;
    o.textContent = s.short;
    $("source").append(o);
  }
  $("source").addEventListener("change", () => {
    if (guidedChoice?.id === "procedencia") {
      setGuided("procedencia", $("source").value || undefined);
    }
  });
  // Editing the text turns a guided question into free text: the lexicon router then decides.
  $("question").addEventListener("input", () => {
    if ($("question").dataset.guidedText !== $("question").value) {
      guidedChoice = null;
      for (const b of document.querySelectorAll("#guided-list .chip")) b.setAttribute("aria-pressed", "false");
    }
  });
}

function exportRecord() {
  if (!lastExport) return;
  const record = buildExportRecord(lastExport, { studioVersion: lastExport.mcp?.studioVersion });
  const name = exportFileName(record);
  const url = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  announce(`Registro exportado: ${name}`);
}

initMap();
setPilot();
$("export").addEventListener("click", exportRecord);
$("reset-pilot").addEventListener("click", setPilot);
$("query").addEventListener("submit", submit);
$("ask-form").addEventListener("submit", askSubmit);
loadCatalogue();
for (const r of document.querySelectorAll("input[name=radius]")) r.addEventListener("change", drawQuery);
for (const id of ["lon", "lat"]) $(id).addEventListener("change", drawQuery);
loadStatus();
window.__studio = { last: () => lastResponse };
