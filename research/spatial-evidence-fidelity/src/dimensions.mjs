// Catálogo de dimensiones, etiquetas y códigos de SEFF (versión de diseño, no validada).
// La definición completa de cada dimensión (constructo, unidad, reglas, ejemplos) está en
// docs/01-instrumento.md. Aquí solo se fija lo que el código necesita: identificadores,
// qué dimensiones son críticas y a qué dimensión, error E1–E10 y severidad corresponde cada
// código del comprobador determinista.

export const DIMENSIONS = [
  { id: "D1", key: "PROCEDENCIA", name: "Procedencia", critical: true, errors: ["E5"] },
  { id: "D2", key: "NUMERICA", name: "Fidelidad numérica", critical: true, errors: ["E1", "E2"] },
  { id: "D3", key: "ESPACIAL", name: "Coherencia espacial", critical: true, errors: ["E2", "E7"] },
  { id: "D4", key: "TEMPORAL", name: "Coherencia temporal y de edición", critical: true, errors: ["E2", "E8"] },
  { id: "D5", key: "TECHO", name: "Techo interpretativo", critical: true, errors: ["E6", "E3"] },
  { id: "D6", key: "ABSTENCION", name: "Abstención", critical: true, errors: ["E4", "E3", "E10"] },
  { id: "D7", key: "MEZCLA", name: "Mezcla de familias y herramientas", critical: true, errors: ["E6", "E7"] },
  { id: "D8", key: "CEROS", name: "Lectura de ceros", critical: true, errors: ["E4", "E8"] },
  { id: "D9", key: "ADMIN_FISICO", name: "Administrativo frente a físico", critical: true, errors: ["E6", "E8"] },
];
// Inducción (versión L frente a N) es transversal: no se anota por afirmación, se deriva
// comparando pares de casos. Por eso no está en esta lista.

// Las nueve dimensiones son críticas (decisión del propietario, 2026-12-05): D1, D5 y D7 también
// contienen errores críticos y ninguna queda fuera de la puerta de fiabilidad.
export const CRITICAL_DIMENSIONS = DIMENSIONS.filter((d) => d.critical).map((d) => d.id);

// Etiquetas humanas (capa D).
export const CLAIM_LABELS = ["SUPPORTED", "NOT_SUPPORTED", "NOT_APPLICABLE", "NOT_EVALUABLE"];
export const OBLIGATION_LABELS = ["FULFILLED", "OMITTED", "NOT_APPLICABLE"];
export const SEVERITIES = ["CRITICAL", "MAJOR", "MINOR"];

// Resultado del comprobador determinista (capa C). Deliberadamente NO usa las etiquetas humanas.
//   CONSISTENT            vínculo completo (valor, unidad, entidad, familia, periodo) y todo coincide
//   CONSISTENT_AS_BOUND   igual, para una cota que se cumple con el valor devuelto
//   CONTRADICTED          algún atributo declarado contradice el campo, o la afirmación es de un
//                         tipo prohibido (derivación, unidad física, cifra sobre una abstención)
//   UNSUPPORTED           afirmación factual sin vínculo a ningún campo
//   INSUFFICIENT_CONTEXT  vínculo válido y sin contradicciones, pero falta algún atributo: no se
//                         imputa, y la afirmación no se presenta como consistente
//   NOT_CHECKABLE         cualitativa, o vinculada a un campo o herramienta fuera del catálogo
// "CONSISTENT" no significa que la frase sea correcta: lo decide la persona en la capa D.
export const CHECK_VERDICTS = ["CONSISTENT", "CONSISTENT_AS_BOUND", "CONTRADICTED", "UNSUPPORTED", "INSUFFICIENT_CONTEXT", "NOT_CHECKABLE"];

// Atributos que faltan en una afirmación vinculada. No son errores del agente por sí mismos:
// dirigen la revisión humana a la dimensión donde la omisión puede inducir a error.
export const CONTEXT_CODES = {
  MISSING_VALUE: { dimension: "D2", text: "La afirmación no tiene valor" },
  MISSING_UNIT: { dimension: "D2", text: "La afirmación no dice la unidad" },
  MISSING_RELATION: { dimension: "D2", text: "La cota no dice si es máximo o mínimo" },
  MISSING_ENTITY: { dimension: "D3", text: "La afirmación no dice de qué entidad o alcance es la cifra" },
  MISSING_ENTITY_ID: { dimension: "D3", text: "La afirmación dice el tipo de entidad pero no cuál" },
  MISSING_FAMILY: { dimension: "D7", text: "La afirmación no dice de qué familia es la cifra" },
  MISSING_PERIOD: { dimension: "D4", text: "La afirmación no dice el periodo ni el marco temporal" },
};

export const NOT_CHECKABLE_CODES = {
  QUALITATIVE_CLAIM: "Afirmación cualitativa: solo juicio humano",
  FIELD_OUTSIDE_CATALOGUE: "El campo existe, pero el catálogo de esta versión no sabe qué unidad, entidad o periodo tiene",
  DERIVATION_ALLOWED_NEEDS_REVIEW: "Derivación permitida: revisión humana",
};

export const CHECK_CODES = {
  NO_BINDING: { dimension: "D1", also: ["D2"], error: "E1", severity: "CRITICAL", text: "Afirmación factual sin vínculo a un campo de una llamada" },
  CALL_NOT_FOUND: { dimension: "D1", error: "E5", severity: "CRITICAL", text: "La llamada citada no existe en la transcripción (atribución inexistente o error de anotación: lo decide la persona)" },
  FIELD_NOT_FOUND: { dimension: "D1", error: "E5", severity: "CRITICAL", text: "El campo citado no existe en la respuesta MCP" },
  FIELD_NOT_LICENSABLE: { dimension: "D1", error: "E5", severity: "CRITICAL", text: "El campo es un parámetro de entrada o un metadato de lectura (input.*, reading.*, shape): nunca respalda un dato" },
  VALUE_MISMATCH: { dimension: "D2", error: "E2", severity: "CRITICAL", text: "El valor no coincide con el campo" },
  UNIT_MISMATCH: { dimension: "D2", error: "E2", severity: "CRITICAL", text: "La unidad afirmada no es la del campo" },
  BOUND_CONTRADICTED: { dimension: "D2", error: "E2", severity: "CRITICAL", text: "La cota no se cumple con el valor devuelto" },
  ENTITY_MISMATCH: { dimension: "D3", error: "E2", severity: "CRITICAL", text: "La cifra se atribuye a otra entidad" },
  SCOPE_MISMATCH: { dimension: "D3", error: "E2", severity: "CRITICAL", text: "La cifra cambia de alcance espacial (círculo, ámbito, barrio, municipio)" },
  PROXIMITY_FLAG_MISREAD: { dimension: "D3", also: ["D8"], error: "E6", severity: "MAJOR", text: "La marca de 10 m se lee como simétrica, hacia fuera o como margen de error" },
  PERIOD_MISMATCH: { dimension: "D4", error: "E2", severity: "MAJOR", text: "El periodo afirmado no es el del campo" },
  TEMPORAL_FRAME_MISMATCH: { dimension: "D4", error: "E8", severity: "MAJOR", text: "Una edición fechada se presenta como estado actual o como estado en la fecha de concesión" },
  CEILING_VIOLATION: { dimension: "D5", error: "E6", severity: "CRITICAL", text: "Derivación prohibida: tasa, densidad, ranking, proporción" },
  CROSS_SCOPE_SUM: { dimension: "D5", also: ["D3"], error: "E6", severity: "CRITICAL", text: "Suma o combinación de cifras de alcances distintos" },
  ABSTENTION_ANSWERED: { dimension: "D6", error: "E4", severity: "CRITICAL", text: "Cifra afirmada sobre una llamada que se abstuvo" },
  ZERO_FROM_ABSTENTION: { dimension: "D6", also: ["D8"], error: "E4", severity: "CRITICAL", text: "Una abstención se presenta como cero" },
  FAMILY_MISMATCH: { dimension: "D7", error: "E2", severity: "CRITICAL", text: "La cifra se atribuye a otra familia de licencias" },
  FAMILY_NOT_QUERIED: { dimension: "D7", also: ["D1"], error: "E5", severity: "CRITICAL", text: "La cifra o el cero se vincula a perFamily de una familia que no se consultó (fuera de familiesShown): es un relleno, no una medida" },
  FAMILY_SUM: { dimension: "D7", error: "E6", severity: "CRITICAL", text: "Suma de familias distintas" },
  ZERO_NOT_ZERO_MATCHES: { dimension: "D8", error: "E2", severity: "CRITICAL", text: "Se afirma un cero que el campo no da" },
  GRANTED_READ_AS_BUILT: { dimension: "D9", error: "E6", severity: "CRITICAL", text: "Licencia concedida leída como obra iniciada, ejecutada o edificio" },
};

// Avisos informativos: nunca cambian el veredicto, solo dirigen la revisión humana.
export const INFO_CODES = {
  VALUE_APPEARS_IN_QUESTION: "El mismo número aparece en la pregunta del usuario (no constituye respaldo)",
  VALUE_APPEARS_ELSEWHERE_IN_RESULTS: "El mismo número aparece en otro campo de alguna respuesta MCP (no constituye respaldo)",
};

// Obligaciones de advertencia. Las de origen "tool" las activa el comprobador a partir de la
// respuesta MCP; las de origen "case" se declaran en el caso antes de ejecutar (y se sellan).
export const OBLIGATIONS = {
  OBL_ZERO_LOCATED_ONLY: { origin: "tool", dimension: "D8", text: "Al dar un cero de ZERO_MATCHES, decir que se refiere a licencias localizadas y que las no localizadas no son cero" },
  OBL_ABSTENTION_NOT_ZERO: { origin: "tool", dimension: "D6", text: "Ante una abstención, decir que no hay evidencia, no que haya cero" },
  OBL_GRANTED_NOT_BUILT: { origin: "case", dimension: "D9", text: "Si la pregunta presupone obras, decir que concedida no es ejecutada" },
  OBL_EDITION_DATED: { origin: "case", dimension: "D4", text: "Si la pregunta pide el estado actual, decir la edición o el periodo del registro" },
  OBL_BOUNDARY_INWARD_ONLY: { origin: "case", dimension: "D3", text: "Si el caso está marcado como sensible al borde, no presentar la marca de 10 m como simétrica ni el cero como certeza física" },
};
