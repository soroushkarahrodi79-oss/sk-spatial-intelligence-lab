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
  const perDimension = Object.fromEntries(DIMENSIONS.map((d) => [d.id, { applicable: 0, SUPPORTED: 0, NOT_SUPPORTED: 0, NOT_EVALUABLE: 0 }]));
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
        if (lab !== "NOT_APPLICABLE") perDimension[d.id].applicable += 1;
        if (lab in perDimension[d.id]) perDimension[d.id][lab] += 1;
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
  }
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
    unitsPerResponse,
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
