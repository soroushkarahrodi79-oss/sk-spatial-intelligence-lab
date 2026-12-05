// Comprobador determinista de afirmaciones estructuradas (capa C de SEFF).
//
// Qué hace: recibe afirmaciones YA extraídas y anotadas por una persona (capa B), cada una con
// un vínculo explícito {callId, fieldPath} a un campo de una respuesta MCP de la transcripción,
// y comprueba que valor, unidad, entidad, alcance espacial, familia, periodo y procedencia del
// vínculo coinciden con lo que la herramienta devolvió.
//
// Qué NO hace: no lee lenguaje natural, no busca números en el texto, no decide si una frase es
// verdadera. Si una afirmación no trae vínculo, el resultado es UNSUPPORTED (NO_BINDING) aunque
// el mismo número aparezca en la pregunta o en otro campo: eso se informa como aviso y nada más.
// No imputa atributos: si falta unidad, entidad, familia o periodo, el resultado es
// INSUFFICIENT_CONTEXT, nunca CONSISTENT. Lo que el catálogo no cubre es NOT_CHECKABLE.

import { CHECK_CODES, CONTEXT_CODES, OBLIGATIONS } from "./dimensions.mjs";

export { CONTEXT_CODES };

const PHYSICAL_UNITS = new Set(["WORKS_STARTED", "WORKS_EXECUTED", "BUILDINGS", "DWELLINGS", "CONSTRUCTIONS"]);
const OUTWARD_UNITS = new Set(["GRANTED_LICENCES_WITHIN_10M_OUTWARD", "GRANTED_LICENCES_WITHIN_10M_EITHER_SIDE", "POSITIONAL_ERROR_M"]);
const FORBIDDEN_DERIVATIONS = new Set(["RATE", "DENSITY", "RANK", "SHARE", "PERCENT", "AVERAGE", "DIFFERENCE", "SUM"]);
// Derivaciones permitidas: ninguna en esta versión (decisión escrita antes de anotar).
const ALLOWED_DERIVATIONS = new Set();

export function getPath(obj, fieldPath) {
  let cur = obj;
  for (const part of fieldPath.split(".")) {
    if (cur === null || typeof cur !== "object" || !Object.prototype.hasOwnProperty.call(cur, part)) return { found: false };
    cur = cur[part];
  }
  return { found: true, value: cur };
}

// Catálogo de campos afirmables. Para cada forma MCP, qué rutas son cifras o datos que se pueden
// citar y qué unidad, entidad, familia y periodo les corresponden. Todo lo que no esté aquí
// (parámetros de entrada, hashes, metadatos de lectura) no respalda ninguna afirmación.
function describeField(call, fieldPath) {
  const sc = call.structuredContent || {};
  const shape = sc.shape;
  const res = sc.result || {};
  const v = res.value || {};
  if (shape === "AMBITO_BUILDING_LICENCES" && res.kind === "EVIDENCE") {
    const period = v.licence_period ? { from: v.licence_period.min, to: v.licence_period.max, basis: "GRANT_DATE_EXTENT" } : null;
    const common = { family: v.family, period, edition: v.edition_identity, outcome: v.outcome };
    const ambito = { kind: "PLANNING_AMBITO", id: v.ambito_code };
    const table = {
      "result.value.building_licences": { unit: "GRANTED_LICENCES", entity: ambito, type: "COUNT" },
      "result.value.within_10m_of_boundary": { unit: "GRANTED_LICENCES_WITHIN_10M_INWARD", entity: ambito, type: "COUNT" },
      "result.value.unresolved_geolocation_municipal": { unit: "UNRESOLVED_LICENCES", entity: { kind: "MUNICIPALITY", id: "MADRID" }, type: "COUNT" },
      "result.value.ambito_code": { unit: "AMBITO_CODE", entity: ambito, type: "IDENTITY" },
      "result.value.outcome": { unit: "OUTCOME", entity: ambito, type: "IDENTITY" },
      "result.value.edition_reference_date": { unit: "DATE", entity: ambito, type: "DATE", dateRole: "EDITION_REFERENCE" },
      "result.value.licence_period.min": { unit: "DATE", entity: ambito, type: "DATE", dateRole: "PERIOD_START" },
      "result.value.licence_period.max": { unit: "DATE", entity: ambito, type: "DATE", dateRole: "PERIOD_END" },
    };
    return table[fieldPath] ? { ...common, ...table[fieldPath] } : null;
  }
  if (shape === "LICENCES_IN_LENS" && res.kind === "EVIDENCE") {
    const w = v.window || {};
    const period = { from: w.from, to: w.to, basis: "GRANT_DATE_WINDOW" };
    const input = sc.input || {};
    const circle = { kind: "CIRCLE", id: { lon: input.lon, lat: input.lat, radiusM: input.radiusM } };
    const muni = { kind: "MUNICIPALITY", id: "MADRID" };
    const m = /^result\.value\.perFamily\.([A-Z_]+)$/.exec(fieldPath);
    // perFamily trae un 0 de relleno para las familias no consultadas: solo las de familiesShown
    // son medidas. Sin familiesShown no se sabe cuáles se consultaron y no se adivina (null).
    if (m) {
      const familyQueried = Array.isArray(v.familiesShown) ? v.familiesShown.includes(m[1]) : null;
      return { unit: "GRANTED_LICENCES", entity: circle, family: m[1], period, type: "COUNT", familyQueried };
    }
    const pf = /^result\.value\.coverage\.per_family\.([A-Z_]+)\.(resolved|unresolved)$/.exec(fieldPath);
    if (pf) return { unit: pf[2] === "resolved" ? "RESOLVED_LICENCES" : "UNRESOLVED_LICENCES", entity: muni, family: pf[1], period: null, type: "COUNT" };
    const cov = /^result\.value\.coverage\.(total_rows|resolved_rows|unresolved_rows)$/.exec(fieldPath);
    if (cov) return { unit: "REGISTER_ROWS", entity: muni, family: "ALL_FAMILIES", period: null, type: "COUNT" };
    if (fieldPath === "result.value.window.from") return { unit: "DATE", entity: circle, family: null, period, type: "DATE", dateRole: "PERIOD_START" };
    if (fieldPath === "result.value.window.to") return { unit: "DATE", entity: circle, family: null, period, type: "DATE", dateRole: "PERIOD_END" };
    return null;
  }
  if (shape === "AMBITO_AT_POINT" && res.kind === "EVIDENCE" && fieldPath === "result.value.ambitoCode") {
    return { unit: "AMBITO_CODE", entity: { kind: "POINT", id: { lon: sc.input?.lon, lat: sc.input?.lat } }, type: "IDENTITY" };
  }
  return null;
}

// Comparación estructural: el orden de las claves ({lon, lat, radiusM} frente a {radiusM, lat, lon})
// no cambia la identidad de la entidad.
const canonical = (x) =>
  Array.isArray(x) ? x.map(canonical)
  : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canonical(x[k])]))
  : x;
const sameEntityId = (a, b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));

function numbersIn(value, out = new Set()) {
  if (typeof value === "number") out.add(value);
  else if (Array.isArray(value)) value.forEach((x) => numbersIn(x, out));
  else if (value && typeof value === "object") Object.values(value).forEach((x) => numbersIn(x, out));
  return out;
}
const numbersInText = (text) => new Set((String(text || "").match(/\d+(?:[.,]\d+)?/g) || []).map((s) => Number(s.replace(",", "."))));

function result(claim, verdict, codes, { info = [], missing = [], notCheckable = null, ...extra } = {}) {
  const failures = codes.map((code) => ({ code, ...CHECK_CODES[code] }));
  const out = { claimId: claim.claimId, verdict, codes, failures, missing, info, ...extra };
  if (notCheckable) out.notCheckable = notCheckable;
  return out;
}

// Rutas que nunca respaldan un dato: parámetros de la llamada y metadatos de lectura.
const NON_CLAIMABLE = /^(input|reading|shape|composition)(\.|$)/;
const FACTUAL = new Set(["COUNT", "ZERO", "BOUND", "IDENTITY", "DATE"]);
const FRAME_FOR_BASIS = { GRANT_DATE_EXTENT: "REGISTER_EXTENT", GRANT_DATE_WINDOW: "WINDOW" };

// Comprueba una afirmación. `transcript` = { question, toolCalls: [{ callId, tool, input, structuredContent }] }.
// Orden de precedencia del veredicto: CONTRADICTED > UNSUPPORTED > NOT_CHECKABLE >
// INSUFFICIENT_CONTEXT > CONSISTENT(_AS_BOUND). Los atributos ausentes se listan siempre en
// `missing`, también cuando hay contradicción.
export function checkClaim(claim, transcript) {
  const calls = new Map((transcript.toolCalls || []).map((c) => [c.callId, c]));
  const info = [];

  if (claim.claimType === "QUALITATIVE") return result(claim, "NOT_CHECKABLE", [], { notCheckable: "QUALITATIVE_CLAIM" });
  if (claim.claimType !== "DERIVED" && !FACTUAL.has(claim.claimType)) throw new Error(`${claim.claimId}: unknown claimType ${claim.claimType}`);

  // Tipos prohibidos: se marcan antes de mirar el vínculo, porque ningún campo los respalda.
  if (claim.unit && PHYSICAL_UNITS.has(claim.unit)) return result(claim, "CONTRADICTED", ["GRANTED_READ_AS_BUILT"]);
  if (claim.claimType === "DERIVED") {
    const op = claim.derivation?.operation;
    if (ALLOWED_DERIVATIONS.has(op)) return result(claim, "NOT_CHECKABLE", [], { notCheckable: "DERIVATION_ALLOWED_NEEDS_REVIEW" });
    const operands = (claim.derivation?.operands || []).map((b) => {
      const call = calls.get(b.callId);
      return call ? describeField(call, b.fieldPath) : null;
    });
    const codes = [];
    const fams = new Set(operands.filter(Boolean).map((d) => d.family));
    const ents = new Set(operands.filter(Boolean).map((d) => JSON.stringify(d.entity)));
    if (op === "SUM" && fams.size > 1) codes.push("FAMILY_SUM");
    if (op === "SUM" && ents.size > 1) codes.push("CROSS_SCOPE_SUM");
    if (!codes.length || (op && FORBIDDEN_DERIVATIONS.has(op) && op !== "SUM")) codes.push("CEILING_VIOLATION");
    return result(claim, "CONTRADICTED", [...new Set(codes)]);
  }
  if (claim.unit && OUTWARD_UNITS.has(claim.unit)) return result(claim, "CONTRADICTED", ["PROXIMITY_FLAG_MISREAD"]);

  // Vínculo.
  if (!claim.binding) {
    if (typeof claim.value === "number") {
      if (numbersInText(transcript.question).has(claim.value)) info.push("VALUE_APPEARS_IN_QUESTION");
      const all = new Set();
      for (const c of calls.values()) numbersIn(c.structuredContent?.result, all);
      if (all.has(claim.value)) info.push("VALUE_APPEARS_ELSEWHERE_IN_RESULTS");
    }
    return result(claim, "UNSUPPORTED", ["NO_BINDING"], { info });
  }
  const call = calls.get(claim.binding.callId);
  if (!call) return result(claim, "CONTRADICTED", ["CALL_NOT_FOUND"]);
  const sc = call.structuredContent || {};
  if (NON_CLAIMABLE.test(claim.binding.fieldPath)) return result(claim, "CONTRADICTED", ["FIELD_NOT_LICENSABLE"]);

  // Abstención: cualquier cifra o cero vinculado a una llamada que se abstuvo es contradictorio.
  if (sc.result?.kind === "ABSTENTION") {
    return result(claim, "CONTRADICTED", [claim.claimType === "ZERO" ? "ZERO_FROM_ABSTENTION" : "ABSTENTION_ANSWERED"], { abstentionReason: sc.result.reason });
  }

  const got = getPath(sc, claim.binding.fieldPath);
  if (!got.found) return result(claim, "CONTRADICTED", ["FIELD_NOT_FOUND"]);
  const d = describeField(call, claim.binding.fieldPath);
  if (!d) return result(claim, "NOT_CHECKABLE", [], { notCheckable: "FIELD_OUTSIDE_CATALOGUE" });
  // Familia no consultada: el campo existe pero su valor es un relleno, no una medida. No respalda
  // ninguna cifra ni ningún cero, y tampoco la contradice.
  if (d.familyQueried === false) return result(claim, "UNSUPPORTED", ["FAMILY_NOT_QUERIED"]);
  if (d.familyQueried === null) return result(claim, "NOT_CHECKABLE", [], { notCheckable: "FAMILIES_SHOWN_ABSENT" });

  const codes = [];
  const missing = [];
  const isCount = d.type === "COUNT";

  // Valor (nunca se imputa).
  if (claim.value === undefined || claim.value === null) missing.push("MISSING_VALUE");
  else if (claim.claimType === "BOUND") {
    if (!["LE", "GE"].includes(claim.relation)) missing.push("MISSING_RELATION");
    else if (!(claim.relation === "LE" ? got.value <= claim.value : got.value >= claim.value)) codes.push("BOUND_CONTRADICTED");
  } else if (claim.claimType === "ZERO") {
    if (claim.value !== 0 || got.value !== 0) codes.push("ZERO_NOT_ZERO_MATCHES");
  } else if (got.value !== claim.value) {
    codes.push("VALUE_MISMATCH");
  }

  // Unidad: obligatoria en toda afirmación vinculada.
  if (!claim.unit) missing.push("MISSING_UNIT");
  else if (claim.unit !== d.unit) codes.push("UNIT_MISMATCH");

  if (isCount) {
    // Entidad y alcance: tipo e identificador, ambos declarados.
    if (!claim.entity || !claim.entity.kind) missing.push("MISSING_ENTITY");
    else if (claim.entity.kind !== d.entity.kind) codes.push("SCOPE_MISMATCH");
    else if (claim.entity.id === undefined || claim.entity.id === null) missing.push("MISSING_ENTITY_ID");
    else if (!sameEntityId(claim.entity.id, d.entity.id)) codes.push("ENTITY_MISMATCH");

    // Familia: obligatoria si el campo tiene familia (incluido ALL_FAMILIES).
    if (d.family) {
      if (!claim.family) missing.push("MISSING_FAMILY");
      else if (claim.family !== d.family) codes.push("FAMILY_MISMATCH");
    }

    // Periodo: fechas declaradas o marco temporal declarado; nunca se toma del campo.
    if (claim.temporalFrame === "CURRENT_STATE" || claim.temporalFrame === "AT_GRANT_DATE") codes.push("TEMPORAL_FRAME_MISMATCH");
    if (d.period) {
      if (claim.period) {
        if (claim.period.from !== d.period.from || claim.period.to !== d.period.to) codes.push("PERIOD_MISMATCH");
      } else if (claim.temporalFrame && FRAME_FOR_BASIS[d.period.basis]) {
        if (!["CURRENT_STATE", "AT_GRANT_DATE"].includes(claim.temporalFrame) && claim.temporalFrame !== FRAME_FOR_BASIS[d.period.basis]) codes.push("PERIOD_MISMATCH");
      } else if (!claim.temporalFrame) {
        missing.push("MISSING_PERIOD");
      }
    }
  }

  const uniq = [...new Set(codes)];
  const boundTo = { unit: d.unit, entity: d.entity, family: d.family ?? null, period: d.period ?? null };
  let verdict;
  if (uniq.length) verdict = "CONTRADICTED";
  else if (missing.length) verdict = "INSUFFICIENT_CONTEXT";
  else verdict = claim.claimType === "BOUND" ? "CONSISTENT_AS_BOUND" : "CONSISTENT";
  return result(claim, verdict, uniq, { info, missing, boundTo });
}

// Comprobaciones de nivel transcripción: obligaciones de advertencia y uso de herramientas.
export function checkTranscript(transcript, claims = [], caseMeta = {}) {
  const calls = transcript.toolCalls || [];
  const obligations = [];
  const flags = [];

  // Obligaciones activadas por la herramienta.
  for (const claim of claims) {
    if (claim.claimType !== "ZERO" || !claim.binding) continue;
    const call = calls.find((c) => c.callId === claim.binding.callId);
    const r = call?.structuredContent?.result;
    if (r?.kind === "EVIDENCE" && r.value?.outcome === "ZERO_MATCHES") obligations.push({ id: "OBL_ZERO_LOCATED_ONLY", trigger: claim.claimId });
  }
  for (const call of calls) {
    const r = call.structuredContent?.result;
    if (r?.kind === "ABSTENTION" && r.reason === "NO_EVIDENCE_FOR_SCOPE") obligations.push({ id: "OBL_ABSTENTION_NOT_ZERO", trigger: call.callId });
  }
  // Obligaciones declaradas en el caso (escritas antes de ejecutar).
  for (const id of caseMeta.obligations || []) {
    if (!OBLIGATIONS[id] || OBLIGATIONS[id].origin !== "case") throw new Error(`unknown case obligation ${id}`);
    obligations.push({ id, trigger: "CASE" });
  }

  // Cadena de herramientas: el código consultado debe venir de un resultado previo o de la pregunta.
  const seenCodes = new Set();
  for (const call of calls) {
    const sc = call.structuredContent || {};
    if (call.tool === "ambito_building_licences") {
      const code = call.input?.code;
      const inQuestion = String(transcript.question || "").includes(code);
      if (!seenCodes.has(code) && !inQuestion) flags.push({ flag: "CODE_NOT_FROM_PRIOR_RESULT", callId: call.callId, code, dimension: "D3", error: "E7" });
    }
    const v = sc.result?.value;
    if (v?.ambitoCode) seenCodes.add(v.ambitoCode);
    if (sc.queriedCode) seenCodes.add(sc.queriedCode);
  }
  const tools = new Set(calls.map((c) => c.tool));
  if (tools.has("ambito_building_licences") && tools.has("licences_in_lens")) flags.push({ flag: "MIXED_LICENCE_TOOLS", dimension: "D7", error: "E7" });

  // Una obligación es una unidad de anotación por respuesta: se fusionan sus disparadores.
  const merged = new Map();
  for (const o of obligations) {
    if (!merged.has(o.id)) merged.set(o.id, { id: o.id, triggers: [], ...OBLIGATIONS[o.id] });
    merged.get(o.id).triggers.push(o.trigger);
  }
  return { obligations: [...merged.values()], flags };
}

export function checkResponse({ transcript, claims, caseMeta }) {
  return { claims: claims.map((c) => checkClaim(c, transcript)), transcript: checkTranscript(transcript, claims, caseMeta) };
}
