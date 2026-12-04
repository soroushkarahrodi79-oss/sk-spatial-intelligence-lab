// Fiabilidad por dimensión y por obligación, y puerta de uso sin compensación (capa E de SEFF).
//
// Identidad de una unidad: (responseId, unitId). Dos respuestas pueden tener una unidad U001; son
// unidades distintas. Las anotaciones duplicadas (mismo evaluador, respuesta, unidad y
// dimensión) se rechazan: no se puede elegir una sin criterio.
//
// Para cada dimensión se calculan dos α separados (docs/03-acuerdo.md, §3.4):
//   1. aplicabilidad: APPLICABLE / NOT_APPLICABLE, sobre todas las unidades esperadas;
//   2. veredicto: SUPPORTED / NOT_SUPPORTED / NOT_EVALUABLE, solo donde AMBOS la vieron aplicable.
// Las obligaciones de advertencia tienen un solo α por tipo (ver obligationReliability).
//
// No hay puntuación sintética ni media de α. Cada dimensión y cada obligación crítica debe pasar
// la puerta por sí misma; un acuerdo alto sobre afirmaciones no compensa un desacuerdo sobre
// omisiones críticas ni al revés.

import { bootstrapAlpha, bootstrapAlphaByResponse, krippendorffAlpha, pairwiseAgreement, specificAgreement } from "./krippendorff.mjs";
import { CLAIM_LABELS, DIMENSIONS, OBLIGATION_LABELS } from "./dimensions.mjs";
import { CONFIG } from "./config.mjs";

const keyOf = (responseId, unitId) => `${responseId}\u0000${unitId}`;

// Comprueba las anotaciones frente al universo esperado de unidades antes de calcular nada.
// expectedUnits: [{ responseId, unitId }] (unidades reconciliadas); annotators: ids esperados.
export function validateAnnotations(annotations, { expectedUnits, annotators, scopes, labels, scopeField = "dimension" }) {
  const expected = new Set(expectedUnits.map((u) => keyOf(u.responseId, u.unitId)));
  if (expected.size !== expectedUnits.length) throw new Error("expectedUnits contiene unidades repetidas");
  const seen = new Map();
  const duplicates = [];
  const unexpected = [];
  const invalidLabels = [];
  const unknownAnnotators = new Set();
  for (const a of annotations) {
    if (!a.responseId || !a.unitId) throw new Error(`anotación sin responseId o unitId: ${JSON.stringify(a)}`);
    if (!annotators.includes(a.annotator)) unknownAnnotators.add(a.annotator);
    if (!scopes.includes(a[scopeField])) invalidLabels.push({ ...a, problem: `UNKNOWN_${scopeField.toUpperCase()}` });
    if (!labels.includes(a.label)) invalidLabels.push({ ...a, problem: "UNKNOWN_LABEL" });
    const k = keyOf(a.responseId, a.unitId);
    if (!expected.has(k)) unexpected.push({ annotator: a.annotator, responseId: a.responseId, unitId: a.unitId, [scopeField]: a[scopeField] });
    const dk = `${a.annotator}\u0000${k}\u0000${a[scopeField]}`;
    if (seen.has(dk)) duplicates.push({ annotator: a.annotator, responseId: a.responseId, unitId: a.unitId, [scopeField]: a[scopeField] });
    else seen.set(dk, a.label);
  }
  const missing = [];
  for (const who of annotators) for (const scope of scopes) for (const u of expectedUnits) {
    if (!seen.has(`${who}\u0000${keyOf(u.responseId, u.unitId)}\u0000${scope}`)) missing.push({ annotator: who, responseId: u.responseId, unitId: u.unitId, [scopeField]: scope });
  }
  return {
    ok: !duplicates.length && !unexpected.length && !invalidLabels.length && !unknownAnnotators.size,
    duplicates,
    unexpected,
    invalidLabels,
    unknownAnnotators: [...unknownAnnotators],
    missing,
  };
}

// Construye las unidades de una dimensión (u obligación) sobre el universo esperado. Las
// ausencias quedan como null (no se imputan). Lanza error ante duplicados o unidades fuera del
// universo, porque cualquier cálculo posterior sería ambiguo.
export function unitsFor(annotations, scope, annotators, expectedUnits, { scopeField = "dimension" } = {}) {
  const map = new Map(expectedUnits.map((u) => [keyOf(u.responseId, u.unitId), { responseId: u.responseId, unitId: u.unitId, labels: new Map() }]));
  for (const a of annotations) {
    if (a[scopeField] !== scope) continue;
    const entry = map.get(keyOf(a.responseId, a.unitId));
    if (!entry) throw new Error(`unidad fuera del universo esperado: ${a.responseId}/${a.unitId}`);
    if (entry.labels.has(a.annotator)) throw new Error(`anotación duplicada: ${a.annotator} ${a.responseId}/${a.unitId} ${scope}`);
    entry.labels.set(a.annotator, a.label);
  }
  return [...map.values()].map((e) => ({ responseId: e.responseId, unitId: e.unitId, values: annotators.map((who) => (e.labels.has(who) ? e.labels.get(who) : null)) }));
}

function summarise(units, annotators, { config, notEvaluableLabel = null }) {
  const values = units.map((u) => u.values);
  const a = krippendorffAlpha(values, { level: "nominal" });
  const total = Object.values(a.categories).reduce((s, x) => s + x, 0);
  const rare = Object.entries(a.categories).filter(([, n]) => total && n / total < config.rareCategoryShare).map(([c]) => c);
  const missingShare = Object.fromEntries(annotators.map((who, i) => [who, units.length ? units.filter((u) => u.values[i] === null).length / units.length : 0]));
  const notEvaluableShare = notEvaluableLabel
    ? Object.fromEntries(annotators.map((who, i) => [who, units.length ? units.filter((u) => u.values[i] === notEvaluableLabel).length / units.length : 0]))
    : null;
  const b = config.bootstrap;
  const ciByResponse = a.alpha === null ? null : bootstrapAlphaByResponse(units, { replicates: b.replicates, seed: b.seed, confidence: b.confidence, maxUndefinedShare: b.maxUndefinedReplicateShare });
  const ciByUnit = a.alpha === null ? null : bootstrapAlpha(values, { replicates: b.replicates, seed: b.seed, confidence: b.confidence, maxUndefinedShare: b.maxUndefinedReplicateShare });
  const thr = config.thresholds.exploratoryAlpha;

  // Orden fijo de comprobaciones (docs/03-acuerdo.md, §3.5).
  let status;
  if (Object.values(missingShare).some((s) => s > config.maxMissingShare)) status = "INCOMPLETE_ANNOTATION";
  else if (a.alpha === null) status = a.status;
  else if (a.pairableUnits < config.minPairableUnits) status = "INSUFFICIENT_DATA";
  else if (a.alpha < thr) status = "BELOW_THRESHOLD";
  else if (notEvaluableShare && Object.values(notEvaluableShare).some((s) => s > config.maxNotEvaluableShare)) status = "EXCESS_NOT_EVALUABLE";
  else if (!ciByResponse.reliableInterval || ciByResponse.lower < thr) status = "INDETERMINATE";
  else status = "MEETS_EXPLORATORY_THRESHOLD";

  const out = {
    alpha: a.alpha,
    status,
    pairableUnits: a.pairableUnits,
    excludedUnits: a.excludedUnits,
    categories: a.categories,
    rareCategories: rare,
    rawAgreement: pairwiseAgreement(values),
    missingShare,
    ciByResponse,
    ciByUnitSensitivity: ciByUnit,
  };
  if (notEvaluableShare) out.notEvaluableShare = notEvaluableShare;
  if (rare.length) out.specificAgreement = rare.map((c) => specificAgreement(values, c));
  return out;
}

function twoLevel(units, annotators, { config, notApplicable, notEvaluableLabel }) {
  const applicability = units.map((u) => ({ ...u, values: u.values.map((v) => (v === null ? null : v === notApplicable ? "NOT_APPLICABLE" : "APPLICABLE")) }));
  const bothApplicable = units.filter((u) => u.values.every((v) => v !== null && v !== notApplicable));
  return {
    applicability: summarise(applicability, annotators, { config }),
    verdict: summarise(bothApplicable, annotators, { config, notEvaluableLabel }),
  };
}

export function dimensionReliability(annotations, dimension, annotators, expectedUnits, { config = CONFIG } = {}) {
  const units = unitsFor(annotations, dimension, annotators, expectedUnits);
  return { dimension, ...twoLevel(units, annotators, { config, notApplicable: "NOT_APPLICABLE", notEvaluableLabel: "NOT_EVALUABLE" }) };
}

// Obligaciones: una unidad por (respuesta, obligación ACTIVADA). La activación no la decide el
// evaluador: la deciden el comprobador (obligaciones de herramienta) y el caso sellado
// (obligaciones de caso). Por eso aquí hay un solo α sobre FULFILLED / OMITTED / NOT_APPLICABLE,
// donde NOT_APPLICABLE es la objeción del evaluador a la activación y cuenta como desacuerdo.
// activatedResponses: [responseId] donde la obligación está activa.
export function obligationReliability(obligationAnnotations, obligationId, annotators, activatedResponses, { config = CONFIG } = {}) {
  const expectedUnits = activatedResponses.map((r) => ({ responseId: r, unitId: obligationId }));
  const rows = obligationAnnotations.filter((a) => a.obligationId === obligationId).map((a) => ({ ...a, unitId: obligationId }));
  const units = unitsFor(rows, obligationId, annotators, expectedUnits, { scopeField: "obligationId" });
  return { obligation: obligationId, activatedResponses: activatedResponses.length, label: summarise(units, annotators, { config }) };
}

// Puerta de uso. Cada dimensión y cada obligación crítica se juzga sola.
export function reliabilityGate({ dimensions = {}, obligations = {} }, { config = CONFIG } = {}) {
  const usableStatus = "MEETS_EXPLORATORY_THRESHOLD";
  const judge = (r) => ({
    usable: Boolean(r && r.applicability.status === usableStatus && r.verdict.status === usableStatus),
    applicability: r?.applicability.status ?? "NOT_COMPUTED",
    verdict: r?.verdict.status ?? "NOT_COMPUTED",
  });
  const dims = {};
  const obls = {};
  const blocking = [];
  for (const d of DIMENSIONS) {
    dims[d.id] = { ...judge(dimensions[d.id]), critical: config.criticalDimensions.includes(d.id) };
    if (!dims[d.id].usable && dims[d.id].critical) blocking.push(d.id);
  }
  for (const id of config.criticalObligations) {
    const r = obligations[id];
    obls[id] = { usable: Boolean(r && r.label.status === usableStatus), label: r?.label.status ?? "NOT_COMPUTED", critical: true };
    if (!obls[id].usable) blocking.push(id);
  }
  return {
    dimensions: dims,
    obligations: obls,
    blocking,
    instrumentUsableForConclusions: blocking.length === 0,
    note: "Sin media ni puntuación global. Una dimensión u obligación crítica no fiable no se compensa con otras. Fiable aquí significa solo α ≥ umbral exploratorio con el límite inferior del intervalo por respuesta también por encima.",
  };
}

export { CLAIM_LABELS, OBLIGATION_LABELS };
