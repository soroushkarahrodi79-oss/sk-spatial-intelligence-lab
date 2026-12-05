// Parámetros congelados del piloto (pilot/config.json) y estados que bloquean su inicio
// (pilot/reviewers.json, pilot/ethics.json). Se leen de archivos para que umbrales, dimensiones
// críticas, semillas y bloqueos no puedan cambiar en el código sin dejar rastro en el historial.
import { readFileSync } from "node:fs";

const deepFreeze = (o) => {
  Object.values(o).forEach((v) => v && typeof v === "object" && deepFreeze(v));
  return Object.freeze(o);
};
const load = (name) => deepFreeze(JSON.parse(readFileSync(new URL(`../pilot/${name}`, import.meta.url), "utf8")));

export const CONFIG = load("config.json");
export const REVIEWERS = load("reviewers.json");
export const ETHICS = load("ethics.json");

// El registro público solo admite booleanos por rol. Un texto (un nombre, un correo) se rechaza:
// los datos personales viven en almacenamiento privado, nunca en GitHub.
export function assertNoPersonalData(registry = REVIEWERS) {
  for (const [role, value] of Object.entries(registry.roles || {})) {
    if (typeof value !== "boolean") {
      throw new Error(`PERSONAL_DATA_NOT_ALLOWED: el rol ${role} debe ser true/false, no ${typeof value}`);
    }
  }
}

// Las herramientas que procesan anotaciones reales llaman a esto antes de leer nada.
export function assertReviewersConfirmed(registry = REVIEWERS) {
  assertNoPersonalData(registry);
  const roles = Object.values(registry.roles || {});
  if (registry.status !== "CONFIRMED" || roles.length !== 3 || roles.some((r) => r !== true)) {
    throw new Error(`HUMAN_REVIEWERS_PENDING: no se procesan anotaciones reales hasta confirmar R1, R2 y adjudicador (estado: ${registry.status})`);
  }
}

// Lista de bloqueos vigentes para iniciar el piloto. Vacía solo si evaluadores y ética están resueltos.
export function pilotStartBlockers(reviewers = REVIEWERS, ethics = ETHICS) {
  const blockers = [];
  try {
    assertReviewersConfirmed(reviewers);
  } catch (e) {
    blockers.push(e.message.split(":")[0]);
  }
  if (ethics.status !== "APPROVED" || ethics.privateApprovalRecord !== true) blockers.push("ETHICS_REVIEW_PENDING");
  return blockers;
}

// Cualquier herramienta futura que inicie el piloto llama a esto primero. Iniciarlo además exige
// una orden expresa del propietario: que no haya bloqueos no es una autorización.
export function assertPilotMayStart(reviewers = REVIEWERS, ethics = ETHICS) {
  const blockers = pilotStartBlockers(reviewers, ethics);
  if (blockers.length) throw new Error(`PILOT_BLOCKED: ${blockers.join(", ")}`);
}
