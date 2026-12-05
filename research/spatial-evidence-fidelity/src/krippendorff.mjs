// α de Krippendorff (capa E de SEFF). Sin dependencias.
//
// Entrada: una lista de unidades; cada unidad es la lista de valores que le dieron los
// evaluadores (null = el evaluador no anotó esa unidad). Ejemplo con dos evaluadores:
//   [["SUPPORTED", "SUPPORTED"], ["NOT_SUPPORTED", "SUPPORTED"], ["SUPPORTED", null]]
// La tercera unidad tiene un solo valor: no es emparejable y se excluye (se informa aparte).
//
// Método: matriz de coincidencias (Krippendorff, 2019, cap. 12; Hayes y Krippendorff, 2007).
//   α = 1 − D_o / D_e
//   D_o: desacuerdo observado dentro de las unidades; D_e: desacuerdo esperado por azar con los
//   mismos valores. Si D_e = 0 (todos los valores iguales) α no está definido: se devuelve
//   alpha = null con status "UNDEFINED_NO_VARIATION", nunca 1 ni 0 por convención.

const METRICS = {
  nominal: (c, k) => (c === k ? 0 : 1),
  interval: (c, k) => (c - k) ** 2,
  ratio: (c, k) => (c + k === 0 ? 0 : ((c - k) / (c + k)) ** 2),
};

function ordinalMetric(valueTotals) {
  // δ²(c,k) = (Σ_{g entre c y k} n_g − (n_c + n_k)/2)², con los valores ordenados.
  const sorted = [...valueTotals.keys()].sort((a, b) => a - b);
  const idx = new Map(sorted.map((v, i) => [v, i]));
  return (c, k) => {
    let [i, j] = [idx.get(c), idx.get(k)];
    if (i > j) [i, j] = [j, i];
    let s = 0;
    for (let g = i; g <= j; g++) s += valueTotals.get(sorted[g]);
    return (s - (valueTotals.get(c) + valueTotals.get(k)) / 2) ** 2;
  };
}

export function coincidences(units) {
  const o = new Map(); // clave "c\u0000k" -> peso
  const totals = new Map(); // n_c
  let pairableUnits = 0;
  let excludedUnits = 0;
  const key = (c, k) => `${typeof c}:${c}\u0000${typeof k}:${k}`;
  const values = new Map(); // clave -> valor original
  for (const unit of units) {
    const vals = unit.filter((v) => v !== null && v !== undefined);
    const m = vals.length;
    if (m < 2) {
      excludedUnits += 1;
      continue;
    }
    pairableUnits += 1;
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < m; j++) {
        if (i === j) continue;
        const kk = key(vals[i], vals[j]);
        values.set(kk, [vals[i], vals[j]]);
        o.set(kk, (o.get(kk) || 0) + 1 / (m - 1));
      }
      totals.set(vals[i], (totals.get(vals[i]) || 0) + 1);
    }
  }
  return { o, values, totals, pairableUnits, excludedUnits };
}

export function krippendorffAlpha(units, { level = "nominal" } = {}) {
  const { o, values, totals, pairableUnits, excludedUnits } = coincidences(units);
  const n = [...totals.values()].reduce((a, b) => a + b, 0);
  const base = { level, pairableUnits, excludedUnits, pairableValues: n, categories: Object.fromEntries([...totals].map(([v, c]) => [String(v), c])) };
  if (n < 2 || pairableUnits === 0) return { ...base, alpha: null, status: "UNDEFINED_NO_PAIRABLE_DATA" };
  if (level !== "nominal" && [...totals.keys()].some((v) => typeof v !== "number")) {
    throw new TypeError(`level ${level} needs numeric values`);
  }
  const delta = level === "ordinal" ? ordinalMetric(totals) : METRICS[level];
  if (!delta) throw new RangeError(`unknown level ${level}`);

  let Do = 0;
  for (const [kk, w] of o) {
    const [c, k] = values.get(kk);
    Do += w * delta(c, k);
  }
  Do /= n;

  let De = 0;
  const cats = [...totals.keys()];
  for (const c of cats) for (const k of cats) De += totals.get(c) * totals.get(k) * delta(c, k);
  De /= n * (n - 1);

  if (De === 0) return { ...base, alpha: null, status: "UNDEFINED_NO_VARIATION", observedDisagreement: Do, expectedDisagreement: 0 };
  return { ...base, alpha: 1 - Do / De, status: "DEFINED", observedDisagreement: Do, expectedDisagreement: De };
}

// Acuerdo bruto entre pares de valores dentro de las unidades (solo descriptivo; no corrige azar).
export function pairwiseAgreement(units) {
  let agree = 0;
  let pairs = 0;
  for (const unit of units) {
    const vals = unit.filter((v) => v !== null && v !== undefined);
    for (let i = 0; i < vals.length; i++) for (let j = i + 1; j < vals.length; j++) {
      pairs += 1;
      if (vals[i] === vals[j]) agree += 1;
    }
  }
  return pairs ? agree / pairs : null;
}

// Acuerdo específico positivo y negativo para dos evaluadores y una categoría objetivo
// (Cicchetti y Feinstein, 1990). Útil cuando la categoría es poco frecuente y α es inestable.
export function specificAgreement(units, target) {
  let a = 0; // ambos target
  let bc = 0; // discrepan
  let d = 0; // ninguno target
  for (const unit of units) {
    const vals = unit.filter((v) => v !== null && v !== undefined);
    if (vals.length !== 2) continue;
    const [x, y] = vals.map((v) => v === target);
    if (x && y) a += 1;
    else if (!x && !y) d += 1;
    else bc += 1;
  }
  return {
    target,
    bothTarget: a,
    discordant: bc,
    neitherTarget: d,
    positive: 2 * a + bc ? (2 * a) / (2 * a + bc) : null,
    negative: 2 * d + bc ? (2 * d) / (2 * d + bc) : null,
  };
}

// Generador pseudoaleatorio con semilla (mulberry32), para que el bootstrap sea reproducible.
export function seededRandom(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function percentileInterval(alphas, replicates, undefinedReplicates, confidence, maxUndefinedShare) {
  alphas.sort((a, b) => a - b);
  const q = (p) => (alphas.length ? alphas[Math.min(alphas.length - 1, Math.max(0, Math.floor(p * alphas.length)))] : null);
  const tail = (1 - confidence) / 2;
  return { undefinedReplicates, lower: q(tail), upper: q(1 - tail), reliableInterval: alphas.length > 0 && undefinedReplicates / replicates <= maxUndefinedShare };
}

// Bootstrap POR RESPUESTA (análisis principal del piloto). Las unidades de una misma respuesta
// comparten contexto y no son independientes: se remuestrean respuestas enteras, con todas sus
// unidades. Entrada: [{ responseId, values: [...] }]. Con pocas respuestas (p. ej. 12) el
// intervalo será ancho y muchas réplicas pueden quedar sin variación: se cuentan y, si superan
// maxUndefinedShare, el intervalo se marca como no fiable.
export function bootstrapAlphaByResponse(units, { level = "nominal", replicates = 2000, seed = 20261205, confidence = 0.95, maxUndefinedShare = 0.05 } = {}) {
  const rand = seededRandom(seed);
  const byResponse = new Map();
  for (const u of units) {
    if (!byResponse.has(u.responseId)) byResponse.set(u.responseId, []);
    byResponse.get(u.responseId).push(u.values);
  }
  const ids = [...byResponse.keys()].sort();
  const alphas = [];
  let undefinedReplicates = 0;
  for (let r = 0; r < replicates; r++) {
    const sample = [];
    for (let i = 0; i < ids.length; i++) sample.push(...byResponse.get(ids[Math.floor(rand() * ids.length)]));
    const res = krippendorffAlpha(sample, { level });
    if (res.alpha === null) undefinedReplicates += 1;
    else alphas.push(res.alpha);
  }
  return { method: "BY_RESPONSE", level, replicates, seed, clusters: ids.length, ...percentileInterval(alphas, replicates, undefinedReplicates, confidence, maxUndefinedShare) };
}

// Intervalo bootstrap por remuestreo de unidades (percentiles). Solo como análisis de
// sensibilidad: ignora que las unidades de una respuesta están correlacionadas. Las réplicas con α indefinido se
// cuentan y se excluyen; si son más del 5 % el intervalo se marca como no fiable.
export function bootstrapAlpha(units, { level = "nominal", replicates = 2000, seed = 20261204, confidence = 0.95, maxUndefinedShare = 0.05 } = {}) {
  const rand = seededRandom(seed);
  const pairable = units.filter((u) => u.filter((v) => v !== null && v !== undefined).length >= 2);
  const alphas = [];
  let undefinedReplicates = 0;
  for (let r = 0; r < replicates; r++) {
    const sample = Array.from({ length: pairable.length }, () => pairable[Math.floor(rand() * pairable.length)]);
    const res = krippendorffAlpha(sample, { level });
    if (res.alpha === null) undefinedReplicates += 1;
    else alphas.push(res.alpha);
  }
  return { method: "BY_UNIT", level, replicates, seed, ...percentileInterval(alphas, replicates, undefinedReplicates, confidence, maxUndefinedShare) };
}
