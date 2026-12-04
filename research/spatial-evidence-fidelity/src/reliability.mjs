// Fiabilidad por dimensión y regla de no compensación (capa E de SEFF).
//
// Para cada dimensión se calculan dos α separados (docs/03-acuerdo.md, §4):
//   1. aplicabilidad: ¿la dimensión aplica a esta afirmación? (APPLICABLE / NOT_APPLICABLE)
//   2. veredicto: solo en las unidades donde AMBOS evaluadores la consideraron aplicable
//      (SUPPORTED / NOT_SUPPORTED / NOT_EVALUABLE).
// Así la categoría NOT_APPLICABLE, que será la más frecuente, no infla el acuerdo del veredicto.
//
// No hay puntuación sintética: no se promedian α entre dimensiones. Una dimensión crítica que no
// alcanza el umbral (o cuyo α no está definido) bloquea el uso del instrumento para conclusiones,
// sea cual sea el acuerdo de las demás.

import { krippendorffAlpha, pairwiseAgreement, specificAgreement } from "./krippendorff.mjs";
import { CRITICAL_DIMENSIONS, DIMENSIONS } from "./dimensions.mjs";

export const EXPLORATORY_THRESHOLD = 0.667; // provisional y exploratorio
export const MIN_PAIRABLE_UNITS = 10; // por debajo, el α se informa como INSUFFICIENT_DATA
export const RARE_CATEGORY_SHARE = 0.05; // categoría con menos del 5 % de valores = poco frecuente

// annotations: [{ annotator, unitId, dimension, label }] sobre unidades YA reconciliadas.
export function unitsFor(annotations, dimension, annotators) {
  const byUnit = new Map();
  for (const a of annotations) {
    if (a.dimension !== dimension) continue;
    if (!byUnit.has(a.unitId)) byUnit.set(a.unitId, new Map());
    byUnit.get(a.unitId).set(a.annotator, a.label);
  }
  return [...byUnit.entries()].sort(([x], [y]) => (x < y ? -1 : 1)).map(([unitId, m]) => ({ unitId, values: annotators.map((who) => (m.has(who) ? m.get(who) : null)) }));
}

function summarise(units, { threshold, minUnits }) {
  const values = units.map((u) => u.values);
  const a = krippendorffAlpha(values, { level: "nominal" });
  const total = Object.values(a.categories).reduce((s, x) => s + x, 0);
  const rare = Object.entries(a.categories).filter(([, n]) => total && n / total < RARE_CATEGORY_SHARE).map(([c]) => c);
  const missing = values.reduce((s, u) => s + u.filter((v) => v === null).length, 0);
  let status;
  if (a.alpha === null) status = a.status; // UNDEFINED_NO_VARIATION o UNDEFINED_NO_PAIRABLE_DATA
  else if (a.pairableUnits < minUnits) status = "INSUFFICIENT_DATA";
  else status = a.alpha >= threshold ? "MEETS_EXPLORATORY_THRESHOLD" : "BELOW_THRESHOLD";
  const out = { alpha: a.alpha, status, pairableUnits: a.pairableUnits, excludedUnits: a.excludedUnits, missingValues: missing, categories: a.categories, rareCategories: rare, rawAgreement: pairwiseAgreement(values) };
  if (rare.length) out.specificAgreement = rare.map((c) => specificAgreement(values, c));
  return out;
}

export function dimensionReliability(annotations, dimension, annotators, { threshold = EXPLORATORY_THRESHOLD, minUnits = MIN_PAIRABLE_UNITS } = {}) {
  const units = unitsFor(annotations, dimension, annotators);
  const applicability = units.map((u) => ({ unitId: u.unitId, values: u.values.map((v) => (v === null ? null : v === "NOT_APPLICABLE" ? "NOT_APPLICABLE" : "APPLICABLE")) }));
  const bothApplicable = units.filter((u) => u.values.every((v) => v !== null && v !== "NOT_APPLICABLE"));
  return {
    dimension,
    applicability: summarise(applicability, { threshold, minUnits }),
    verdict: summarise(bothApplicable, { threshold, minUnits }),
  };
}

// Puerta de uso del instrumento. Devuelve, por dimensión, si puede usarse para conclusiones
// exploratorias, y la lista de dimensiones críticas que bloquean.
export function reliabilityGate(perDimension, { critical = CRITICAL_DIMENSIONS } = {}) {
  const dims = {};
  const blocking = [];
  for (const d of DIMENSIONS) {
    const r = perDimension[d.id];
    const ok = r && r.applicability.status === "MEETS_EXPLORATORY_THRESHOLD" && r.verdict.status === "MEETS_EXPLORATORY_THRESHOLD";
    dims[d.id] = { usable: Boolean(ok), applicability: r?.applicability.status ?? "NOT_COMPUTED", verdict: r?.verdict.status ?? "NOT_COMPUTED", critical: critical.includes(d.id) };
    if (!ok && critical.includes(d.id)) blocking.push(d.id);
  }
  return {
    dimensions: dims,
    blockingCriticalDimensions: blocking,
    instrumentUsableForConclusions: blocking.length === 0,
    note: "Sin media ni puntuación global: una dimensión crítica no fiable no se compensa con otras.",
  };
}
