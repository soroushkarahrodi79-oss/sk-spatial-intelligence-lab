// Parámetros congelados del piloto (pilot/config.json). Se leen de un único archivo para que
// umbrales, dimensiones críticas y semillas no puedan cambiar en el código sin dejar rastro.
import { readFileSync } from "node:fs";

const deepFreeze = (o) => {
  Object.values(o).forEach((v) => v && typeof v === "object" && deepFreeze(v));
  return Object.freeze(o);
};

export const CONFIG = deepFreeze(JSON.parse(readFileSync(new URL("../pilot/config.json", import.meta.url), "utf8")));
export const REVIEWERS = deepFreeze(JSON.parse(readFileSync(new URL("../pilot/reviewers.json", import.meta.url), "utf8")));

// Las herramientas que procesan anotaciones reales llaman a esto antes de leer nada.
export function assertReviewersConfirmed(registry = REVIEWERS) {
  const roles = Object.values(registry.roles || {});
  if (registry.status !== "CONFIRMED" || roles.some((r) => !r)) {
    throw new Error(`HUMAN_REVIEWERS_PENDING: no se procesan anotaciones reales hasta confirmar R1, R2 y adjudicador (estado: ${registry.status})`);
  }
}
