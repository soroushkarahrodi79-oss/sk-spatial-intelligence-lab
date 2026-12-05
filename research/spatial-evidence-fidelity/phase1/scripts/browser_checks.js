// Fase 1 — contrastes ejecutados el 2026-12-04 (≈20:55–21:40 hora de Madrid) en el navegador
// integrado de Claude (Mac del propietario), porque el contenedor en la nube no alcanza
// datos.madrid.es ni sigma.madrid.es. Cada bloque se pegó en la consola de una página del
// dominio indicado (mismo origen). Los artefactos de Lens se leen de raw.githubusercontent.com
// en el commit fijado por el MCP v0.5 (7dd6413). No se guarda ningún dato bruto: solo agregados.
// PERSONA_INTERESADA se lee del CSV pero nunca se usa ni se devuelve.
//
// Funciones propias (no son código de Lens): parser CSV con comillas, parser de fechas en
// español con verificación del día de la semana, UTM inverso y directo (GRS80, huso 30,
// series de Snyder), ray casting par-impar con huecos.

// ---------- Bloque A (origen datos.madrid.es): registro 640505, edición actual ----------
const LIC_URL = 'https://datos.madrid.es/dataset/640505-0-licencias-urbanisticas-otorgadas/resource/640505-1-licencias-urbanisticas-otorgadas/download/licencias.csv';
async function sha256(buf) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buf))).map(b => b.toString(16).padStart(2, '0')).join('');
}
function parseCSV(t, d = ';') {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === d) { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; } else f += c;
  }
  if (f.length || row.length) { row.push(f); rows.push(row); }
  return rows;
}
const MONTHS = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };
const WEEKDAYS = { domingo: 0, lunes: 1, martes: 2, 'miércoles': 3, jueves: 4, viernes: 5, 'sábado': 6 };
function parseFirma(s) { // "martes, 18 de febrero de 2025" -> {iso, weekdayOk} | null
  const m = s.trim().match(/^(\S+), (\d{1,2}) de (\S+) de (\d{4})$/); if (!m) return null;
  const wd = WEEKDAYS[m[1].toLowerCase()], d = +m[2], mo = MONTHS[m[3].toLowerCase()], y = +m[4];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (wd === undefined || !mo || dt.getUTCDate() !== d || dt.getUTCMonth() !== mo - 1) return null;
  return { iso: `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`, weekdayOk: dt.getUTCDay() === wd };
}
async function loadRegister() {
  const r = await fetch(LIC_URL, { cache: 'no-store' }); const buf = await r.arrayBuffer();
  let text = new TextDecoder('utf-8').decode(buf); if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  const rows = parseCSV(text); const ix = Object.fromEntries(rows[0].map((h, i) => [h, i]));
  const D = rows.slice(1).map(r => ({ tipo: r[ix.TIPO].trim(), nz: r[ix.NORMA_ZONAL].trim(), np: r[ix.NIVEL_PROTECCION].trim(),
    ndp: r[ix.NDP].trim(), date: parseFirma(r[ix.FECHA_FIRMA_RESOLUCION])?.iso ?? null, resol: r[ix.RESOLUCION].trim() }));
  return { sha: await sha256(buf), bytes: buf.byteLength, lastModified: r.headers.get('Last-Modified'), D };
}
const LENS = 'https://raw.githubusercontent.com/soroushkarahrodi79-oss/madrid-tourism-intelligence-lens/7dd641361ff4a13634c01cee30fc30b0422837a2/data/';
// Correspondencia de registros: multiconjunto (NDP|fecha de firma), edición actual recortada a <= 2026-09-30,
// frente al cruce de Lens (11.498 filas). Después, multiconjunto (NDP|fecha|TIPO|NORMA_ZONAL|NIVEL_PROTECCION)
// para las 11.265 filas resueltas del artefacto de licencias.
async function recordCorrespondence(reg) {
  const cw = (await fetch(LENS + 'callejero/madrid_ndp_crosswalk.json').then(r => r.json())).records;
  const art = (await fetch(LENS + 'planning/madrid_urban_licences.json').then(r => r.json())).records;
  const bag = (xs, k) => xs.reduce((m, x) => m.set(k(x), (m.get(k(x)) || 0) + 1), new Map());
  const S = bag(cw, c => c.ndp + '|' + c.grant_date), C = bag(reg.D.filter(x => x.date <= '2026-09-30'), x => x.ndp + '|' + x.date);
  let matched = 0, onlyS = [], onlyC = [];
  for (const [k, v] of S) { const w = C.get(k) || 0; matched += Math.min(v, w); if (v > w) onlyS.push([k, v - w]); }
  for (const [k, w] of C) { const v = S.get(k) || 0; if (w > v) onlyC.push([k, w - v]); }
  const k5 = (n, d, t, z, p) => [n, d, t, z ?? '', p ?? ''].join('|');
  const A = bag(art, a => k5(a.ndp, a.grant_date, a.tipo, a.norma_zonal, a.nivel_proteccion));
  const B = bag(reg.D, x => k5(x.ndp, x.date, x.tipo, x.nz, x.np));
  let m5 = 0; for (const [k, v] of A) m5 += Math.min(v, B.get(k) || 0);
  return { matched, onlyS, onlyC, resolvedAllAttributesMatched: m5, resolved: art.length };
}

// ---------- Bloque B (origen datos.madrid.es): callejero vigente y evolución histórica ----------
function utmInv(E, N) { // GRS80, huso 30
  const a = 6378137, f = 1 / 298.257222101, e2 = f * (2 - f), ep2 = e2 / (1 - e2), k0 = 0.9996, lon0 = -3 * Math.PI / 180;
  const x = E - 500000, M = N / k0, mu = M / (a * (1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 ** 3 / 256));
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const p1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 * e1 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu);
  const C1 = ep2 * Math.cos(p1) ** 2, T1 = Math.tan(p1) ** 2, N1 = a / Math.sqrt(1 - e2 * Math.sin(p1) ** 2), R1 = a * (1 - e2) / Math.pow(1 - e2 * Math.sin(p1) ** 2, 1.5), D = x / (N1 * k0);
  const lat = p1 - (N1 * Math.tan(p1) / R1) * (D * D / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * D ** 4 / 24 + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * D ** 6 / 720);
  const lon = lon0 + (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * D ** 5 / 120) / Math.cos(p1);
  return [lat * 180 / Math.PI, lon * 180 / Math.PI];
}
const dms = s => { const m = String(s).match(/(\d+)°(\d+)'([\d.]+)''\s*([NSEW])/); if (!m) return NaN; const v = +m[1] + m[2] / 60 + m[3] / 3600; return /[SW]/.test(m[4]) ? -v : v; };
const metres = (a, b, c, d) => { const R = 6371008.8, r = Math.PI / 180; return R * Math.hypot((d - b) * r * Math.cos((a + c) / 2 * r), (c - a) * r); };
// Callejero vigente (Windows-1252, ';'): índice COD_NDP -> [{UTMX_ETRS, UTMY_ETRS, LATITUD, LONGITUD, DISTRITO, BARRIO}].
// Para cada registro resuelto por el callejero vigente en Lens: NDP único -> distancia Lens vs UTM inverso propio
// y vs LATITUD/LONGITUD publicadas por el productor; código de barrio = DISTRITO+BARRIO.
// Evolución histórica: versiones activas con FECHA_DE_ALTA <= fecha de firma y (BAJA vacía o fecha <= BAJA).

// ---------- Bloque C (origen sigma.madrid.es): geometría oficial de ámbitos por WFS ----------
// GetFeature GEOJSON en EPSG:25830 (URL de madrid_ambitos.meta.json). Para cada código de Lens (Etiqueta):
// mismo número de vértices y desviación máxima tras proyectar los vértices de Lens con utm() propio.
// Punto en polígono de las licencias de la familia de edificación (lat/lon de Lens -> utm() propio) contra la
// geometría oficial en su CRS nativo; recuento por código frente a madrid_ambito_building_licences.json.
function utm(lat, lon) {
  const a = 6378137, f = 1 / 298.257222101, k0 = 0.9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
  const phi = lat * Math.PI / 180, lam = (lon + 3) * Math.PI / 180;
  const N = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2), T = Math.tan(phi) ** 2, C = ep2 * Math.cos(phi) ** 2, A = Math.cos(phi) * lam;
  const M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * phi - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * phi) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * phi) - (35 * e2 ** 3 / 3072) * Math.sin(6 * phi));
  return [k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120) + 500000,
          k0 * (M + N * Math.tan(phi) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720))];
}
const ringContains = (ring, x, y) => { let ins = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [x1, y1] = ring[i], [x2, y2] = ring[j]; if ((y1 > y) !== (y2 > y) && x < x1 + (y - y1) * (x2 - x1) / (y2 - y1)) ins = !ins; } return ins; };
