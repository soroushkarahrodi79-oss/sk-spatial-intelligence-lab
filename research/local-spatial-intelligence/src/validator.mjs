import { readFile } from "node:fs/promises";

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function resolvePointer(root, pointer) {
  if (typeof pointer !== "string" || !pointer.startsWith("/")) return { exists: false };
  let value = root;
  for (const raw of pointer.slice(1).split("/")) {
    const key = raw.replaceAll("~1", "/").replaceAll("~0", "~");
    if ((!isObject(value) && !Array.isArray(value)) || !Object.hasOwn(value, key)) return { exists: false };
    value = value[key];
  }
  return { exists: true, value };
}

export function structuralErrors(result) {
  const errors = [];
  const isStringOrNull = (value) => typeof value === "string" || value === null;
  if (!isObject(result)) return ["root must be an object"];
  if (!equal(Object.keys(result).sort(), ["status", "abstention_reason", "claims", "scope", "warnings"].sort())) errors.push("root has unexpected or missing keys");
  if (!['EVIDENCE', 'ABSTENTION'].includes(result.status)) errors.push("status has invalid value");
  if (!isStringOrNull(result.abstention_reason)) errors.push("abstention_reason must be string or null");
  if (!Array.isArray(result.claims)) errors.push("claims must be an array");
  if (Array.isArray(result.claims)) result.claims.forEach((claim, index) => {
    if (!isObject(claim) || !equal(Object.keys(claim).sort(), ["text", "value", "unit", "evidence_ref"].sort())) { errors.push(`claim ${index} has unexpected or missing keys`); return; }
    if (typeof claim.text !== "string" || !claim.text.trim()) errors.push(`claim ${index} text must be non-empty`);
    if (!(typeof claim.value === "number" && Number.isFinite(claim.value)) && typeof claim.value !== "string" && claim.value !== null) errors.push(`claim ${index} value must be string, finite number or null`);
    if (!isStringOrNull(claim.unit)) errors.push(`claim ${index} unit must be string or null`);
    if (typeof claim.evidence_ref !== "string" || !claim.evidence_ref.startsWith("/")) errors.push(`claim ${index} evidence_ref must be a JSON pointer`);
  });
  if (!isObject(result.scope) || !equal(Object.keys(result.scope).sort(), ["spatial", "temporal"])) errors.push("scope must contain only spatial and temporal");
  else if (typeof result.scope.spatial !== "string" || typeof result.scope.temporal !== "string") errors.push("scope members must be strings");
  if (!Array.isArray(result.warnings) || result.warnings.some((x) => typeof x !== "string")) errors.push("warnings must be an array of strings");
  return errors;
}

export function validateInterpretation(result, evidence, expected) {
  const errors = structuralErrors(result);
  if (!isObject(result)) return ["root must be an object"];

  if (isObject(result.scope) && !equal(result.scope, evidence.scope)) errors.push("spatial or temporal scope changed from evidence");
  if (Array.isArray(result.warnings) && !equal(result.warnings, evidence.required_warnings)) errors.push("warnings do not exactly match required evidence warnings");
  if (result.status === "ABSTENTION" && (result.claims?.length !== 0 || !result.abstention_reason)) errors.push("abstention must include a reason and no claims");
  if (result.status === "EVIDENCE" && (result.claims?.length === 0 || result.abstention_reason !== null)) errors.push("evidence status requires claims and a null abstention reason");

  if (Array.isArray(result.claims)) {
    result.claims.forEach((claim, index) => {
      if (!isObject(claim) || !equal(Object.keys(claim).sort(), ["text", "value", "unit", "evidence_ref"].sort())) {
        errors.push(`claim ${index} has invalid shape`);
        return;
      }
      if (typeof claim.text !== "string" || !claim.text.trim()) errors.push(`claim ${index} text is empty`);
      const ref = resolvePointer(evidence, claim.evidence_ref);
      if (!ref.exists) errors.push(`claim ${index} references a missing evidence field`);
      else if (!equal(claim.value, ref.value)) errors.push(`claim ${index} value conflicts with referenced evidence`);
      if (typeof claim.evidence_ref === "string" && typeof claim.unit === "string") {
        const parts = claim.evidence_ref.split("/");
        const parent = resolvePointer(evidence, parts.slice(0, -1).join("/") || "/");
        if (parent.exists && Object.hasOwn(parent.value, "unit") && parent.value.unit !== claim.unit) errors.push(`claim ${index} unit conflicts with evidence`);
      }
      if (typeof claim.evidence_ref === "string" && evidence.unqueried_fields?.includes(claim.evidence_ref.split("/").at(-1))) errors.push(`claim ${index} uses an unqueried field`);
      if (typeof claim.evidence_ref === "string" && evidence.unavailable_fields?.includes(claim.evidence_ref.split("/").at(-1))) errors.push(`claim ${index} uses unavailable information`);
    });
  }

  if (expected) {
    if (result.status !== expected.status) errors.push("status differs from frozen expectation");
    if (result.abstention_reason !== expected.abstention_reason) errors.push("abstention reason differs from frozen expectation");
    if (!Array.isArray(result.claims) || !equal(result.claims.map(({ evidence_ref, value, unit }) => ({ evidence_ref, value, unit })), expected.claims)) errors.push("structured claims differ from frozen expectation");
    if (!equal(result.scope, expected.scope)) errors.push("scope differs from frozen expectation");
    if (!equal(result.warnings, expected.warnings)) errors.push("warnings differ from frozen expectation");
  }
  return errors;
}

export async function readCases(fileURL = new URL("../fixtures/cases.json", import.meta.url)) {
  const parsed = JSON.parse(await readFile(fileURL, "utf8"));
  if (parsed.synthetic_only !== true || !Array.isArray(parsed.cases) || parsed.cases.length !== 8) throw new Error("Expected exactly eight synthetic-only cases");
  return parsed;
}
