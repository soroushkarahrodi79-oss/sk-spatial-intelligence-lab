// Evidence view model for Spatial Investigation Studio. Shared by the browser and the tests.
//
// Turns the raw MCP call records of one investigation into display items. Rules:
// - every item that shows a value carries `source = { call, path }`, a JSON pointer into the raw call
//   record, and `value` is exactly what that pointer resolves to (no arithmetic, rounding or merging);
// - absent fields are skipped, explicit nulls are kept as null;
// - licence families are listed one by one; no item ever combines them;
// - items without a data source are interface notes (`kind: "NOTE"`, `source: { origin: "interface" }`)
//   and never carry a number.

export const KIND = Object.freeze({
  FACT: "FACT", // a value Lens returned as evidence
  LIMITATION: "LIMITATION", // coverage, ceilings, freshness, nulls, scope caveats returned by Lens/MCP
  ABSTENTION: "ABSTENTION", // Lens declined to answer
  CONTEXT: "CONTEXT", // returned by the MCP but outside the query scope (registerComposition)
  ERROR: "ERROR", // the call failed or was not run
  NOTE: "NOTE", // fixed interface text; no data, no numbers
});

export const FAMILY_LABEL = Object.freeze({
  BUILDING_URBANISTIC_LICENCE_FAMILY: "Licencias urbanísticas / de edificación",
  ACTIVITY_LICENCE_FAMILY: "Licencias de actividad",
  TEMPORARY_ACTIVITY_FAMILY: "Licencias de actividades temporales",
});

export function getPointer(obj, pointer) {
  if (pointer === "") return obj;
  let cur = obj;
  for (const raw of pointer.split("/").slice(1)) {
    const key = raw.replace(/~1/g, "/").replace(/~0/g, "~");
    if (cur === null || typeof cur !== "object" || !Object.prototype.hasOwnProperty.call(cur, key)) return undefined;
    cur = cur[key];
  }
  return cur;
}
const esc = (k) => String(k).replace(/~/g, "~0").replace(/\//g, "~1");

const note = (text) => ({ kind: KIND.NOTE, label: "Nota de la interfaz", value: text, source: { origin: "interface" } });

// Builder bound to one call record. `item` returns null when the field is absent.
function binder(callKey, record) {
  return (kind, label, path, extra = {}) => {
    const value = getPointer(record, path);
    if (value === undefined) return null;
    return { kind, label, value, source: { call: callKey, path }, ...extra };
  };
}

function errorSection(id, title, scope, callKey, record) {
  const at = binder(callKey, record);
  return {
    id,
    title,
    scope,
    status: record.status === "NOT_RUN" ? "NOT_RUN" : "ERROR",
    callKey,
    families: [],
    items: [
      at(KIND.ERROR, "Estado de la llamada MCP", "/status"),
      at(KIND.ERROR, "Error", "/error"),
      note("No se muestra ningún resultado para esta consulta: la llamada no devolvió evidencia verificada."),
    ].filter(Boolean),
  };
}

function abstentionItems(at, base) {
  return [
    at(KIND.ABSTENTION, "Abstención de Lens", `${base}/reason`),
    at(KIND.ABSTENTION, "Mensaje de Lens", `${base}/message`),
    at(KIND.LIMITATION, "Alcance de la consulta", `${base}/scope`, { critical: true }),
    at(KIND.LIMITATION, "Prohibición declarada", `${base}/prohibition`, { critical: true }),
  ].filter(Boolean);
}

function freshnessItems(at, base) {
  return [
    at(KIND.LIMITATION, "Fecha de referencia", `${base}/freshness/reference_date`, { coverage: true }),
    at(KIND.LIMITATION, "Fecha de publicación", `${base}/freshness/published_at`, { coverage: true }),
    at(KIND.LIMITATION, "Fecha de descarga (retrieved_at)", `${base}/freshness/retrieved_at`, { coverage: true }),
    at(KIND.LIMITATION, "Frecuencia de actualización", `${base}/freshness/update_frequency`, { coverage: true }),
    at(KIND.LIMITATION, "Estado de la fuente", `${base}/freshness/source_state`, { coverage: true }),
  ].filter(Boolean);
}

const NO_EVIDENCE_NOTE =
  "NO_EVIDENCE_FOR_SCOPE es una ausencia conocida en la capa publicada de ámbitos. No indica por qué no hay ámbito, qué zonificación o clase de suelo rige en el punto, cuál es el ámbito más cercano, ni ausencia de actividad.";
const NO_PLANNING_INFERENCE_NOTE =
  "Limitación interpretativa: NO_EVIDENCE_FOR_SCOPE no permite concluir que no exista planeamiento urbanístico aplicable al punto. Puede haber instrumentos de planeamiento que esta capa no recoge; el MCP no lo comprueba.";
// Label of a published phase cell, taken from Lens's own `kind` for that cell. Only PHASE_VALUE is an
// administrative phase state; a PLAN_ORIGIN_MARKER (e.g. PGOUM-85) is not a progress state.
const PHASE_KIND_LABEL = {
  PHASE_VALUE: "Fase administrativa publicada",
  PLAN_ORIGIN_MARKER: "Marcador de plan de origen (no es estado de avance)",
};
const AMBITO_SCOPE = "Ámbito urbanístico completo que contiene el punto (no el círculo de consulta)";

function ambitoSections(record) {
  const callKey = "snapshot";
  const titles = ["Ámbito en el punto", "Estado publicado del ámbito (fases)", "Diferencia entre ediciones"];
  if (record.status !== "OK") return [errorSection("ambito", titles[0], AMBITO_SCOPE, callKey, record)];
  const at = binder(callKey, record);
  const S = "/structuredContent";
  const sections = [];

  const a = getPointer(record, `${S}/ambitoAtPoint`);
  const ambito = { id: "ambito", title: titles[0], scope: AMBITO_SCOPE, callKey, status: a?.kind, items: [], supports: `${S}/reading/supports/AMBITO_AT_POINT` };
  if (a?.kind === "EVIDENCE") {
    const b = `${S}/ambitoAtPoint`;
    ambito.items.push(
      ...[
        at(KIND.FACT, "Código de ámbito", `${b}/value/ambitoCode`, { headline: true }),
        at(KIND.FACT, "Denominación", `${b}/value/denomination`, { headline: true }),
        at(KIND.FACT, "Derivación", `${b}/derivation`),
        at(KIND.LIMITATION, "Fuente citada (sourceId)", `${b}/sourceId`),
        ...freshnessItems(at, b),
        at(KIND.LIMITATION, "Reparto a subáreas", `${b}/value/apportionment/statement`, { critical: true }),
        at(KIND.LIMITATION, "Techo de interpretación", `${b}/ceiling`, { critical: true }),
      ].filter(Boolean)
    );
  } else {
    ambito.items.push(...abstentionItems(at, `${S}/ambitoAtPoint`));
    if (a?.reason === "NO_EVIDENCE_FOR_SCOPE") ambito.items.push(note(NO_EVIDENCE_NOTE), note(NO_PLANNING_INFERENCE_NOTE));
  }
  sections.push(ambito);

  const notQueried = getPointer(record, `${S}/notQueried`);
  if (getPointer(record, `${S}/queriedCode`) === null) {
    for (const [id, title] of [["phases", titles[1]], ["diff", titles[2]]]) {
      sections.push({ id, title, scope: AMBITO_SCOPE, callKey, status: "NOT_QUERIED", items: [at(KIND.ABSTENTION, "No consultado", `${S}/notQueried`)].filter(Boolean) });
    }
    if (notQueried === undefined) sections.at(-1).items.push(note("La consulta no devolvió código de ámbito."));
    return sections;
  }

  const p = getPointer(record, `${S}/ambitoPhases`);
  const pb = `${S}/ambitoPhases`;
  const phases = { id: "phases", title: titles[1], scope: AMBITO_SCOPE, callKey, status: p?.kind, items: [], supports: `${S}/reading/supports/AMBITO_PHASES` };
  if (p?.kind === "EVIDENCE") {
    phases.items.push(
      ...[
        at(KIND.FACT, "Código consultado", `${pb}/value/ambitoCode`),
        at(KIND.FACT, "Disponibilidad", `${pb}/value/availability`),
        at(KIND.FACT, "Distrito", `${pb}/value/district/name`),
        at(KIND.FACT, "Uso característico", `${pb}/value/characteristicUse`),
      ].filter(Boolean)
    );
    (p.value?.phases || []).forEach((ph, i) => {
      const kindLabel = PHASE_KIND_LABEL[ph.kind] || `Valor publicado en celda de fase (${ph.kind ?? "sin tipo"})`;
      const it = at(KIND.FACT, `${kindLabel} · ${ph.sourceColumn ?? ph.key}`, `${pb}/value/phases/${i}/sourceValue`, { lensKindPath: `${pb}/value/phases/${i}/kind`, headline: true });
      if (it) phases.items.push(it);
    });
    phases.items.push(
      ...[
        at(KIND.FACT, "Superficie publicada (ámbito completo)", `${pb}/value/surface/value`, { unitPath: `${pb}/value/surface/unit` }),
        at(KIND.LIMITATION, "Edición: fecha de referencia", `${pb}/value/edition/referenceDate`, { coverage: true }),
        at(KIND.LIMITATION, "Edición: publicada", `${pb}/value/edition/publishedAt`, { coverage: true }),
        at(KIND.LIMITATION, "Edición: título", `${pb}/value/edition/title`),
        at(KIND.LIMITATION, "Edición: estado de la fuente", `${pb}/value/edition/sourceState`, { coverage: true }),
        at(KIND.LIMITATION, "Fuente citada (sourceId)", `${pb}/sourceId`),
        ...freshnessItems(at, pb),
        at(KIND.LIMITATION, "Techo de interpretación", `${pb}/ceiling`, { critical: true }),
      ].filter(Boolean),
      note("Una fase administrativa publicada no es ejecución física comprobada."),
    );
  } else phases.items.push(...abstentionItems(at, pb));
  sections.push(phases);

  const d = getPointer(record, `${S}/ambitoEditionDiff`);
  const db = `${S}/ambitoEditionDiff`;
  const diff = { id: "diff", title: titles[2], scope: AMBITO_SCOPE, callKey, status: d?.kind, items: [], supports: `${S}/reading/supports/AMBITO_EDITION_DIFF` };
  if (d?.kind === "EVIDENCE") {
    diff.items.push(
      ...[
        at(KIND.FACT, "Veredicto de comparabilidad", `${db}/value/comparabilityVerdict`, { headline: true }),
        at(KIND.FACT, "Motivo", `${db}/value/reason`),
        at(KIND.FACT, "Edición anterior", `${db}/value/dates/previous`, { coverage: true }),
        at(KIND.FACT, "Edición actual", `${db}/value/dates/current`, { coverage: true }),
      ].filter(Boolean)
    );
    for (const fam of Object.keys(d.value?.state || {})) {
      diff.items.push(
        ...[
          at(KIND.FACT, `Familia ${fam}: resultado`, `${db}/value/state/${esc(fam)}/outcome`, { headline: true }),
          at(KIND.LIMITATION, `Familia ${fam}: motivo`, `${db}/value/state/${esc(fam)}/reason`),
        ].filter(Boolean)
      );
    }
    diff.items.push(
      ...[
        at(KIND.FACT, "Edificabilidad: estado", `${db}/value/buildability/state`, { headline: true }),
        at(KIND.LIMITATION, "Edificabilidad: motivo", `${db}/value/buildability/reason`),
        at(KIND.LIMITATION, "Fuente citada (sourceId)", `${db}/sourceId`),
        at(KIND.LIMITATION, "Techo de interpretación", `${db}/ceiling`, { critical: true }),
      ].filter(Boolean),
      note("Una diferencia entre ediciones clasifica dos instantáneas publicadas; no es avance, ranking ni recomendación."),
    );
  } else diff.items.push(...abstentionItems(at, db));
  sections.push(diff);
  return sections;
}

function licenceSection(record, request) {
  const callKey = "licences";
  const scope = `Círculo de consulta de ${request?.radiusM} m alrededor del punto (direcciones localizadas). No es un ámbito, barrio ni distrito.`;
  const title = "Licencias concedidas en el círculo, por familia";
  if (record.status !== "OK") return [errorSection("licences", title, scope, callKey, record)];
  const at = binder(callKey, record);
  const R = "/structuredContent/result";
  const result = getPointer(record, R);
  const section = { id: "licences", title, scope, callKey, status: result?.kind, items: [], families: [], supports: "/structuredContent/reading/supports/LICENCES_IN_LENS" };
  if (result?.kind !== "EVIDENCE") {
    section.items.push(...abstentionItems(at, R));
    return [section];
  }
  // One entry per family, exactly as Lens lists them. Never combined.
  for (const fam of result.value?.familiesShown || Object.keys(result.value?.perFamily || {})) {
    const count = at(KIND.FACT, FAMILY_LABEL[fam] || fam, `${R}/value/perFamily/${esc(fam)}`, { family: fam, headline: true });
    const unresolved = at(KIND.LIMITATION, "Filas no localizadas de esta familia en todo el registro (no son ceros)", `${R}/value/coverage/per_family/${esc(fam)}/unresolved`, { family: fam });
    section.families.push({ family: fam, items: [count, unresolved].filter(Boolean) });
  }
  // registerComposition is register-wide metadata. It is kept out of the family tiles so a listed type is
  // never shown next to (or read as part of) the circle's count.
  const contextTypes = Object.keys(getPointer(record, "/structuredContent/registerComposition/typesByFamily") || {}).map((fam) =>
    at(KIND.CONTEXT, `Tipos observados en TODO el registro localizado · ${FAMILY_LABEL[fam] || fam} (no indica presencia en el círculo)`, `/structuredContent/registerComposition/typesByFamily/${esc(fam)}`)
  );
  section.items.push(
    ...[
      at(KIND.FACT, "Ventana de concesión: desde", `${R}/value/window/from`, { coverage: true }),
      at(KIND.FACT, "Ventana de concesión: hasta", `${R}/value/window/to`, { coverage: true }),
      at(KIND.LIMITATION, "Ventana recortada a la cobertura (clamped)", `${R}/value/window/clamped`, { coverage: true }),
      at(KIND.FACT, "Radio aplicado por Lens (m)", `${R}/applied/radiusM`),
      at(KIND.FACT, "Centro aplicado: lon", `${R}/applied/centre/lon`),
      at(KIND.FACT, "Centro aplicado: lat", `${R}/applied/centre/lat`),
      at(KIND.FACT, "Derivación", `${R}/derivation`),
      at(KIND.LIMITATION, "Alcance", `${R}/scope`, { critical: true }),
      at(KIND.LIMITATION, "Cobertura del registro", `${R}/value/coverage/coverage_statement`, { coverage: true }),
      at(KIND.LIMITATION, "Filas no localizadas en todo el registro", `${R}/value/coverage/unresolved_rows`, { coverage: true }),
      at(KIND.LIMITATION, "Tasa de localización de filas (row_match_rate)", `${R}/value/coverage/row_match_rate`),
      at(KIND.LIMITATION, "Concedida ≠ construida", `${R}/value/ceiling/grantIsNotBuilt`, { critical: true }),
      at(KIND.LIMITATION, "Sin tasa de aprobación", `${R}/value/ceiling/noApprovalRate`, { critical: true }),
      at(KIND.LIMITATION, "Sin total entre familias", `${R}/value/ceiling/noCrossFamilyTotal`, { critical: true }),
      at(KIND.LIMITATION, "Fuente citada (sourceId)", `${R}/sourceId`),
      ...freshnessItems(at, R),
      at(KIND.LIMITATION, "Registros individuales omitidos por el MCP", "/structuredContent/recordsOmitted"),
      at(KIND.CONTEXT, "Composición del registro: alcance", "/structuredContent/registerComposition/scope"),
      at(KIND.CONTEXT, "Composición del registro: nota", "/structuredContent/registerComposition/note"),
      ...contextTypes,
    ].filter(Boolean),
    note("Las tres familias se muestran por separado y no se suman. Una licencia concedida es un acto administrativo, no un edificio construido ni una actividad en funcionamiento comprobada."),
  );
  return [section];
}

function provenanceSections(records, asked = false) {
  return records.map((record, i) => {
    const callKey = `provenance/${i}`;
    const sourceId = record.arguments?.sourceId;
    const title = `Procedencia · ${sourceId}`;
    const scope = asked
      ? "Metadatos de la fuente registrada en Lens que se ha pedido explícitamente (no está citada por ningún resultado de esta consulta)"
      : "Metadatos de la fuente registrada en Lens (citada por un resultado de esta investigación)";
    if (record.status !== "OK") return errorSection(`prov-${sourceId}`, title, scope, callKey, record);
    const at = binder(callKey, record);
    const R = "/structuredContent/result";
    const section = { id: `prov-${sourceId}`, title, scope, callKey, status: getPointer(record, R)?.kind, items: [], supports: "/structuredContent/reading/supports/SOURCE_PROVENANCE" };
    if (section.status !== "EVIDENCE") section.items.push(...abstentionItems(at, R));
    else
      section.items.push(
        ...[
          at(KIND.FACT, "Nombre", `${R}/value/displayName`, { headline: true }),
          at(KIND.FACT, "Autoridad", `${R}/value/authority`, { headline: true }),
          at(KIND.FACT, "Dataset", `${R}/value/datasetUrl`),
          at(KIND.FACT, "Artefacto", `${R}/value/artifact`),
          ...freshnessItems(at, R),
          at(KIND.LIMITATION, "Evidencia de frescura", `${R}/value/freshnessEvidence`),
          at(KIND.LIMITATION, "Semántica del periodo", `${R}/value/periodSemantics`),
          at(KIND.LIMITATION, "Techo de interpretación", `${R}/value/interpretationCeiling`, { critical: true }),
        ].filter(Boolean)
      );
    return section;
  });
}

// The ámbito layer searched when AMBITO_AT_POINT abstained. Described as "capa consultada": metadata
// about the layer, never evidence about the point; no item is a FACT. The abstention reason is repeated
// from the snapshot record so it stays next to the layer description.
function consultedLayerSection(response) {
  const record = response.calls.consultedLayer;
  if (!record) return [];
  const callKey = "layer";
  const sourceId = record.arguments?.sourceId;
  const title = `Capa consultada · ${sourceId}`;
  const scope = "Capa de ámbitos en la que se buscó el punto. Describe la capa, no el punto: no es evidencia positiva sobre él.";
  const reason = binder("snapshot", response.calls.snapshot)(KIND.ABSTENTION, "Motivo de la abstención en el punto (se conserva)", "/structuredContent/ambitoAtPoint/reason");
  if (record.status !== "OK") {
    const sec = errorSection(`layer-${sourceId}`, title, scope, callKey, record);
    sec.items.unshift(...[reason].filter(Boolean));
    return [sec];
  }
  const at = binder(callKey, record);
  const R = "/structuredContent/result";
  const section = { id: `layer-${sourceId}`, title, scope, callKey, status: "CONSULTED_LAYER", lensStatus: getPointer(record, R)?.kind, items: [reason].filter(Boolean), supports: "/structuredContent/reading/supports/SOURCE_PROVENANCE" };
  if (section.lensStatus !== "EVIDENCE") section.items.push(...abstentionItems(at, R));
  else
    section.items.push(
      ...[
        at(KIND.CONTEXT, "Capa: nombre", `${R}/value/displayName`),
        at(KIND.CONTEXT, "Capa: autoridad", `${R}/value/authority`),
        at(KIND.CONTEXT, "Capa: dataset", `${R}/value/datasetUrl`),
        at(KIND.CONTEXT, "Capa: artefacto", `${R}/value/artifact`),
        ...freshnessItems(at, R),
        at(KIND.LIMITATION, "Semántica del periodo de la capa", `${R}/value/periodSemantics`),
        at(KIND.LIMITATION, "Techo de interpretación de la capa", `${R}/value/interpretationCeiling`, { critical: true }),
      ].filter(Boolean),
    );
  section.items.push(note("Esta capa se consultó porque el punto no resolvió ningún ámbito. Sus metadatos no prueban nada sobre el punto ni sustituyen la abstención."));
  return [section];
}

// ---- v0.3: granted building licences inside the ámbito (ambito_building_licences) -----------------------------
// A different scope from the circle's licences: the WHOLE ámbito, the building family only, a fixed planning
// edition and the register's whole grant period. Nothing here is added to, subtracted from or compared with the
// circle's figures, and no rate, density or dwelling count is derived. Counts and dates are shown as returned.
const AMBITO_LICENCES_TITLE = "Licencias de edificación concedidas dentro del ámbito";
const AMBITO_LICENCES_SCOPE =
  "Ámbito completo (no el círculo de consulta ni su radio). Solo la familia de edificación. La edición de planeamiento y el periodo de concesión son los que declara la respuesta; no es la ventana por defecto de las licencias del círculo.";

function ambitoLicencesSection(record) {
  const callKey = "ambitoLicences";
  if (record.status !== "OK") return [errorSection("ambito-licences", AMBITO_LICENCES_TITLE, AMBITO_LICENCES_SCOPE, callKey, record)];
  const at = binder(callKey, record);
  const R = "/structuredContent/result";
  const result = getPointer(record, R);
  const section = { id: "ambito-licences", title: AMBITO_LICENCES_TITLE, scope: AMBITO_LICENCES_SCOPE, callKey, status: result?.kind, items: [], supports: "/structuredContent/reading/supports/AMBITO_BUILDING_LICENCES" };
  if (result?.kind !== "EVIDENCE") {
    section.items.push(
      ...abstentionItems(at, R),
      note("Una abstención no es un cero: no hay cifra, ni se puede concluir nada sobre las licencias de este ámbito."),
    );
    return [section];
  }
  const V = `${R}/value`;
  section.items.push(
    ...[
      at(KIND.FACT, "Resultado", `${V}/outcome`, { headline: true }),
      at(KIND.FACT, "Licencias de edificación concedidas con punto de dirección dentro del ámbito", `${V}/building_licences`, { headline: true }),
      at(KIND.FACT, "De ellas, dentro del umbral de proximidad al límite interior del ámbito", `${V}/within_10m_of_boundary`, { headline: true }),
      at(KIND.FACT, "Umbral de proximidad (m)", `${V}/proximity_flag/metres`),
      at(KIND.LIMITATION, "Qué es la marca de proximidad (solo hacia dentro; no es cota de error)", `${V}/proximity_flag/semantics`, { critical: true }),
      at(KIND.FACT, "Ámbito consultado (código devuelto por el paso anterior)", `${V}/ambito_code`),
      at(KIND.FACT, "Familia contada", `${V}/family`),
      at(KIND.LIMITATION, "Edición de planeamiento aplicada", `${V}/edition_identity`, { coverage: true }),
      at(KIND.LIMITATION, "Edición de planeamiento: fecha de referencia", `${V}/edition_reference_date`, { coverage: true }),
      at(KIND.LIMITATION, "Periodo de concesión del registro: desde", `${V}/licence_period/min`, { coverage: true }),
      at(KIND.LIMITATION, "Periodo de concesión del registro: hasta", `${V}/licence_period/max`, { coverage: true }),
      at(KIND.LIMITATION, "Qué es el periodo de concesión", `${V}/licence_period/semantics`),
      at(KIND.LIMITATION, "Registros municipales de edificación sin geolocalizar (no son ceros ni se reparten)", `${V}/unresolved_geolocation_municipal`, { coverage: true, critical: true }),
      at(KIND.LIMITATION, "Techo de interpretación del recuento por ámbito", `${V}/interpretation_ceiling`, { critical: true }),
      at(KIND.LIMITATION, "Alcance", `${R}/scope`, { critical: true }),
      at(KIND.FACT, "Derivación", `${R}/derivation`),
      at(KIND.LIMITATION, "Fuente citada (sourceId)", `${R}/sourceId`),
      ...freshnessItems(at, R),
      // Lens fills result.ceiling from the circle-licences ceiling (its text speaks of "the Lens circle"). Shown, labelled.
      at(KIND.LIMITATION, "Techo heredado de la fuente de licencias (texto de Lens; habla del círculo, no de este recuento)", `${R}/ceiling`),
    ].filter(Boolean)
  );
  if (result.value?.outcome === "ZERO_MATCHES")
    section.items.push(note("Cero significa ninguna entre las licencias que Lens pudo localizar. No descarta las licencias sin geolocalizar, ni dice nada sobre obras o actividad."));
  section.items.push(
    note("Las licencias concedidas son actos administrativos: no prueban obra iniciada ni terminada, ni cuentan viviendas. Este recuento no se suma ni se compara con las licencias del círculo, no se divide por la superficie y no ordena ámbitos."),
  );
  return [section];
}

// Section shown when the chained question could not make its second call (no ámbito, or the snapshot failed).
function ambitoLicencesNotQueried(response) {
  const snapshot = response.calls.snapshot;
  const items = [];
  if (snapshot?.status === "OK") {
    const at = binder("snapshot", snapshot);
    const reason = at(KIND.ABSTENTION, "Abstención del ámbito en el punto", "/structuredContent/ambitoAtPoint/reason");
    if (reason) items.push(reason);
    else items.push(note("La consulta del ámbito no devolvió un código exacto utilizable."));
  } else items.push(note("La consulta del ámbito no se completó: no hay código de ámbito."));
  items.push(note("No se ha consultado ámbito_building_licences: sin un código de ámbito devuelto por el MCP no hay segunda llamada. Esto no es un cero."));
  return [{ id: "ambito-licences", title: AMBITO_LICENCES_TITLE, scope: AMBITO_LICENCES_SCOPE, callKey: "snapshot", status: "NOT_QUERIED", items }];
}

// `include` (optional, v0.2 question-driven): section ids to keep, a trailing `*` meaning "starts with". Calls
// that were not made (null) produce no section. Without `include` the view is exactly the v0.1 one.
const matchesInclude = (id, include) => include.some((p) => (p.endsWith("*") ? id.startsWith(p.slice(0, -1)) : id === p));

export function buildView(response, { include } = {}) {
  const { request, calls, mcp } = response;
  const sections = [
    ...(calls.snapshot ? ambitoSections(calls.snapshot) : []),
    ...consultedLayerSection(response),
    ...(calls.ambitoLicences ? ambitoLicencesSection(calls.ambitoLicences) : response.routing?.intent === "LICENCES_IN_AMBITO" ? ambitoLicencesNotQueried(response) : []),
    ...(calls.licences ? licenceSection(calls.licences, request) : []),
    ...provenanceSections(calls.provenance || [], response.routing?.intent === "SOURCE_PROVENANCE"),
  ];
  if (!(calls.provenance || []).length)
    sections.push({
      id: "prov-none",
      title: "Procedencia",
      scope: "Fuentes citadas por resultados con evidencia",
      status: "NOT_QUERIED",
      items: [note("Ningún resultado con evidencia citó un sourceId; no se ha consultado procedencia de fuentes citadas. Las abstenciones no citan fuente.")],
    });
  return { request, mcp, sections: include ? sections.filter((x) => matchesInclude(x.id, include)) : sections };
}

// Every item of a view, including per-family items.
export function allItems(view) {
  return view.sections.flatMap((s) => [...s.items, ...(s.families || []).flatMap((f) => f.items)]);
}

export function callRecord(response, callKey) {
  if (callKey.startsWith("provenance/")) return response.calls.provenance?.[Number(callKey.split("/")[1])];
  if (callKey === "layer") return response.calls.consultedLayer;
  return response.calls[callKey];
}

// ---- v0.3: pointers, abstention gloss and the compact reading ------------------------------------------------
// Every `source.path` is an RFC 6901 pointer into the CALL RECORD Studio keeps for each tool call:
//   { tool, arguments, status, calledAt, structuredContent, error }
// The MCP's own response is the `structuredContent` member. `mcpPointer` gives the same location relative to that
// response (null when the pointer does not point into it, e.g. the record's own status or error).
export function mcpPointer(path) {
  if (path === "/structuredContent") return "";
  return typeof path === "string" && path.startsWith("/structuredContent/") ? path.slice("/structuredContent".length) : null;
}

// Spanish gloss of Lens's closed abstention vocabulary (docs/EVIDENCE_REGISTRY_QUERY_CONTRACT.md §4 of the pinned
// Lens). It is only ever shown NEXT TO the original code and message, never instead of them.
export const REASON_GLOSS = Object.freeze({
  UNREGISTERED_SHAPE: "La consulta no pertenece al conjunto cerrado de consultas registradas en Lens.",
  AMBIGUOUS_SCOPE: "El ámbito de la consulta no se pudo resolver a un único objeto (por ejemplo, falta el código o el punto, o las fechas no son válidas).",
  NO_EVIDENCE_FOR_SCOPE: "El ámbito se resolvió, pero la fuente no tiene evidencia publicada para él. Es una ausencia conocida, no un cero, y no permite concluir nada más.",
  CROSS_SCOPE_WITHOUT_BASIS: "Se pidió combinar valores de ámbitos distintos sin una base documentada; Lens no lo hace.",
  OUTSIDE_SOURCE_UNIVERSE: "El objeto consultado queda fuera del universo de la fuente (por ejemplo, un identificador de fuente o un código de ámbito desconocidos).",
  OUTSIDE_TEMPORAL_COVERAGE: "El periodo pedido queda fuera de la cobertura temporal de la fuente. Lens no lo sustituye por el periodo más cercano.",
  WITHHELD_BY_PUBLISHER: "El publicador declara el valor como retenido. No es un cero.",
  CEILING_PROHIBITS: "El techo de interpretación de Lens prohíbe este tipo de afirmación; la prohibición concreta está en el campo de prohibición.",
});

const isSecondary = (id) => id.startsWith("prov-") || id.startsWith("layer-");

// The compact reading shown above the detail: what was answered (headline facts), what was not (abstentions, not
// queried, errors), the coverage and dates, and the critical interpretive limits. It SELECTS items of the view; it
// invents no value, so every entry keeps its pointer and opens in the inspector.
export function buildReading(view, response) {
  const provenanceFocus = response.routing?.intent === "SOURCE_PROVENANCE";
  const answer = [];
  const notAnswered = [];
  const coverage = [];
  const limits = [];
  for (const sec of view.sections) {
    const items = [...sec.items, ...(sec.families || []).flatMap((f) => f.items)];
    // Sources cited or consulted are context, not the answer; they are the answer only when provenance was asked.
    const head = isSecondary(sec.id) && !provenanceFocus ? [] : items.filter((i) => i.headline);
    if (head.length) answer.push({ sectionId: sec.id, title: sec.title, scope: sec.scope, items: head });
    if (sec.status === "ABSTENTION") {
      const code = sec.items.find((i) => i.label === "Abstención de Lens");
      const message = sec.items.find((i) => i.label === "Mensaje de Lens");
      const prohibition = sec.items.find((i) => i.label === "Prohibición declarada");
      notAnswered.push({ sectionId: sec.id, title: sec.title, status: "ABSTENTION", code: code?.value ?? null, gloss: code && Object.hasOwn(REASON_GLOSS, code.value) ? REASON_GLOSS[code.value] : null, codeItem: code ?? null, messageItem: message ?? null, prohibitionItem: prohibition ?? null });
    } else if (["NOT_QUERIED", "NOT_RUN", "ERROR"].includes(sec.status)) {
      notAnswered.push({ sectionId: sec.id, title: sec.title, status: sec.status, items: sec.items });
    }
    if (!isSecondary(sec.id) || provenanceFocus) {
      const cov = items.filter((i) => i.coverage);
      if (cov.length) coverage.push({ sectionId: sec.id, title: sec.title, items: cov });
      const crit = items.filter((i) => i.critical);
      if (crit.length) limits.push({ sectionId: sec.id, title: sec.title, items: crit });
    }
  }
  return { answer, notAnswered, coverage, limits, detailCount: allItems(view).length };
}
