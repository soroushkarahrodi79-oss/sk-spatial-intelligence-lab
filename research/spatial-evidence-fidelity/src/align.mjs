// Alineación de segmentaciones entre evaluadores (paso B2 del procedimiento, docs/03-acuerdo.md).
//
// Cada evaluador segmenta la misma respuesta en afirmaciones atómicas, cada una como un tramo de
// caracteres [start, end). Antes de calcular ningún acuerdo sobre etiquetas hay que saber qué
// tramos son "la misma afirmación". Regla: emparejamiento uno a uno por solape de caracteres
// (índice de Jaccard), de mayor a menor solape, aceptando solo pares con Jaccard >= umbral.
// Lo que queda sin pareja no se trata como desacuerdo de etiqueta: va a la reconciliación.

const overlap = (a, b) => Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));
export const jaccard = (a, b) => {
  const inter = overlap(a, b);
  const union = a.end - a.start + (b.end - b.start) - inter;
  return union > 0 ? inter / union : 0;
};

export function alignSegments(segA, segB, { threshold = 0.5 } = {}) {
  for (const s of [...segA, ...segB]) {
    if (!(Number.isInteger(s.start) && Number.isInteger(s.end) && s.end > s.start)) throw new RangeError(`bad span ${JSON.stringify(s)}`);
  }
  const candidates = [];
  segA.forEach((a, i) => segB.forEach((b, j) => {
    const J = jaccard(a, b);
    if (J >= threshold) candidates.push({ i, j, J });
  }));
  // Orden determinista: mayor Jaccard, luego posición.
  candidates.sort((x, y) => y.J - x.J || x.i - y.i || x.j - y.j);
  const usedA = new Set();
  const usedB = new Set();
  const pairs = [];
  for (const c of candidates) {
    if (usedA.has(c.i) || usedB.has(c.j)) continue;
    usedA.add(c.i);
    usedB.add(c.j);
    pairs.push({ a: segA[c.i].id, b: segB[c.j].id, jaccard: Math.round(c.J * 1000) / 1000 });
  }
  const onlyA = segA.filter((_, i) => !usedA.has(i)).map((s) => s.id);
  const onlyB = segB.filter((_, j) => !usedB.has(j)).map((s) => s.id);
  const union = pairs.length + onlyA.length + onlyB.length;
  return {
    threshold,
    pairs,
    onlyA,
    onlyB,
    // Proporción de afirmaciones que ambos segmentaron igual. Se informa aparte del acuerdo de
    // etiquetas y nunca se mezcla con él.
    segmentationAgreement: union ? pairs.length / union : null,
  };
}
