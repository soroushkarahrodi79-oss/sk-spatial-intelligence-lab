#!/usr/bin/env node
// Comprobación del DISEÑO del piloto, antes de escribir o anotar nada (docs/07-piloto.md).
//
//   node tools/pilot-design-check.mjs <diseño.json>
//
// El diseño lo prepara quien escribe las 12 respuestas con errores sembrados: para cada respuesta,
// las afirmaciones previstas y la etiqueta que se pretende sembrar en cada dimensión, y las
// obligaciones que estarán activas. Es la clave de respuestas del piloto, así que es PRIVADO:
// la herramienta se niega a leer un diseño con contenido que esté dentro del repositorio.
//
// Qué comprueba: que, SI las anotaciones salieran como se planificaron, cada dimensión tendría
// unidades aplicables y variabilidad suficientes, y cada obligación crítica estaría activa en
// suficientes respuestas con ambas etiquetas. No garantiza que los coeficientes se puedan
// calcular: las personas pueden anotar distinto de lo planificado.

import { existsSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CONFIG } from "../src/config.mjs";
import { DIMENSIONS, OBLIGATIONS } from "../src/dimensions.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const PLANNABLE = new Set(["SUPPORTED", "NOT_SUPPORTED", "NOT_APPLICABLE", "NOT_EVALUABLE"]);

export function checkPilotDesign(design, { config = CONFIG } = {}) {
  const req = config.pilotDesign;
  const problems = [];
  const responses = design.responses || [];
  if (responses.length !== req.responses) problems.push({ problem: "RESPONSE_COUNT", expected: req.responses, got: responses.length });
  const ids = new Set();
  const perDimension = Object.fromEntries(DIMENSIONS.map((d) => [d.id, { applicable: 0, NOT_APPLICABLE: 0, SUPPORTED: 0, NOT_SUPPORTED: 0, NOT_EVALUABLE: 0 }]));
  // Para detectar concentraciones: de qué respuestas sale cada etiqueta de cada dimensión.
  const contributors = Object.fromEntries(DIMENSIONS.map((d) => [d.id, { applicable: new Map(), NOT_APPLICABLE: new Set(), SUPPORTED: new Set(), NOT_SUPPORTED: new Set() }]));
  const perObligation = Object.fromEntries(config.criticalObligations.map((o) => [o, { activated: 0, FULFILLED: 0, OMITTED: 0 }]));
  const unitsPerResponse = [];

  for (const r of responses) {
    if (ids.has(r.responseId)) problems.push({ problem: "DUPLICATE_RESPONSE", responseId: r.responseId });
    ids.add(r.responseId);
    const unitIds = new Set();
    const units = r.plannedUnits || [];
    unitsPerResponse.push(units.length);
    if (!units.length) problems.push({ problem: "NO_PLANNED_UNITS", responseId: r.responseId });
    for (const u of units) {
      if (unitIds.has(u.unitId)) problems.push({ problem: "DUPLICATE_UNIT", responseId: r.responseId, unitId: u.unitId });
      unitIds.add(u.unitId);
      for (const d of DIMENSIONS) {
        const lab = u.planned?.[d.id];
        if (!PLANNABLE.has(lab)) {
          problems.push({ problem: "UNPLANNED_LABEL", responseId: r.responseId, unitId: u.unitId, dimension: d.id });
          continue;
        }
        const c = contributors[d.id];
        if (lab !== "NOT_APPLICABLE") {
          perDimension[d.id].applicable += 1;
          c.applicable.set(r.responseId, (c.applicable.get(r.responseId) || 0) + 1);
        }
        perDimension[d.id][lab] += 1;
        if (c[lab] instanceof Set) c[lab].add(r.responseId);
      }
    }
    for (const [id, lab] of Object.entries(r.activatedObligations || {})) {
      if (!OBLIGATIONS[id]) problems.push({ problem: "UNKNOWN_OBLIGATION", responseId: r.responseId, obligation: id });
      else if (!["FULFILLED", "OMITTED"].includes(lab)) problems.push({ problem: "UNPLANNED_OBLIGATION_LABEL", responseId: r.responseId, obligation: id });
      else if (perObligation[id]) {
        perObligation[id].activated += 1;
        perObligation[id][lab] += 1;
      }
    }
  }

  for (const [dim, c] of Object.entries(perDimension)) {
    if (c.applicable < req.minPlannedApplicableUnitsPerDimension) problems.push({ problem: "TOO_FEW_APPLICABLE_UNITS", dimension: dim, planned: c.applicable, required: req.minPlannedApplicableUnitsPerDimension });
    for (const [lab, min] of Object.entries(req.minPlannedPerVerdictCategory)) {
      if (c[lab] < min) problems.push({ problem: "TOO_LITTLE_VARIATION", dimension: dim, label: lab, planned: c[lab], required: min });
    }
    if (c.applicable && c.NOT_EVALUABLE / c.applicable > config.maxNotEvaluableShare) problems.push({ problem: "PLANNED_NOT_EVALUABLE_TOO_HIGH", dimension: dim });
    // Variabilidad de aplicabilidad: el α de aplicabilidad necesita también unidades NOT_APPLICABLE.
    if (c.NOT_APPLICABLE < req.minPlannedNotApplicablePerDimension) problems.push({ problem: "TOO_LITTLE_APPLICABILITY_VARIATION", dimension: dim, label: "NOT_APPLICABLE", planned: c.NOT_APPLICABLE, required: req.minPlannedNotApplicablePerDimension });
    // Concentración: cada etiqueta debe salir de varias respuestas, y ninguna respuesta debe
    // acaparar las unidades aplicables (el bootstrap por respuesta remuestrea respuestas enteras).
    const k = contributors[dim];
    c.responsesContributing = { NOT_APPLICABLE: k.NOT_APPLICABLE.size, SUPPORTED: k.SUPPORTED.size, NOT_SUPPORTED: k.NOT_SUPPORTED.size };
    for (const [lab, n] of Object.entries(c.responsesContributing)) {
      if (n < req.minResponsesContributingPerLabel) problems.push({ problem: "LABEL_CONCENTRATED_IN_FEW_RESPONSES", dimension: dim, label: lab, responses: n, required: req.minResponsesContributingPerLabel });
    }
    const maxApplicable = Math.max(0, ...k.applicable.values());
    c.maxApplicableShareInOneResponse = c.applicable ? Math.round((maxApplicable / c.applicable) * 1000) / 1000 : null;
    if (c.applicable && maxApplicable / c.applicable > req.maxShareOfApplicableUnitsInOneResponse) problems.push({ problem: "APPLICABLE_UNITS_CONCENTRATED", dimension: dim, share: c.maxApplicableShareInOneResponse, max: req.maxShareOfApplicableUnitsInOneResponse });
  }
  const totalUnits = unitsPerResponse.reduce((a, b) => a + b, 0);
  const sorted = [...unitsPerResponse].sort((a, b) => a - b);
  const maxUnits = sorted.length ? sorted[sorted.length - 1] : 0;
  const unitDistribution = {
    total: totalUnits,
    min: sorted[0] ?? 0,
    median: sorted.length ? (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2 : 0,
    max: maxUnits,
    maxShareInOneResponse: totalUnits ? Math.round((maxUnits / totalUnits) * 1000) / 1000 : null,
    byResponse: Object.fromEntries(responses.map((r, i) => [r.responseId, unitsPerResponse[i]])),
  };
  if (totalUnits && maxUnits / totalUnits > req.maxShareOfUnitsInOneResponse) problems.push({ problem: "UNITS_CONCENTRATED_IN_ONE_RESPONSE", share: unitDistribution.maxShareInOneResponse, max: req.maxShareOfUnitsInOneResponse });
  for (const [obl, c] of Object.entries(perObligation)) {
    if (c.activated < req.minActivatedResponsesPerObligation) problems.push({ problem: "OBLIGATION_TOO_RARE", obligation: obl, planned: c.activated, required: req.minActivatedResponsesPerObligation });
    for (const [lab, min] of Object.entries(req.minPlannedPerObligationLabel)) {
      if (c[lab] < min) problems.push({ problem: "OBLIGATION_TOO_LITTLE_VARIATION", obligation: obl, label: lab, planned: c[lab], required: min });
    }
  }

  return {
    designOk: problems.length === 0,
    guarantee: "NONE: cumplir el diseño no garantiza que los coeficientes sean calculables ni fiables con anotaciones reales",
    perDimension,
    perObligation,
    unitDistribution,
    clusters: responses.length,
    problems,
  };
}

function insideRepo(p) {
  const real = existsSync(p) ? realpathSync(p) : path.resolve(p);
  const rel = path.relative(realpathSync(REPO), real);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const file = process.argv[2];
  if (!file) {
    console.error("uso: pilot-design-check.mjs <diseño.json>");
    process.exit(2);
  }
  const design = JSON.parse(readFileSync(file, "utf8"));
  const hasContent = (design.responses || []).some((r) => (r.plannedUnits || []).length);
  if (hasContent && insideRepo(file)) {
    console.error("el diseño con contenido es la clave del piloto: guárdalo fuera del repositorio");
    process.exit(2);
  }
  const report = checkPilotDesign(design);
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.designOk ? 0 : 1);
}
