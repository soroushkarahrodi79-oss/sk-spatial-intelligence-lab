"""Independent verification of Gate 3B outputs, reading only the exported GeoPackage + source layers + category raster. Prints PASS/FAIL per check."""
import json, numpy as np, geopandas as gpd, pandas as pd, shapely, rasterio
from rasterio.features import rasterize
from rasterio.transform import from_origin
gp = 'salida/gate3b_rutas_vegetacion_alta_LiDAR2024.gpkg'
R = gpd.read_file(gp, layer='rutas'); T = gpd.read_file(gp, layer='trazabilidad_aristas_OSM'); SRC = '/Users/soroushkarahrodi/processing/'
net = gpd.read_file(SRC + 'madrid_green_walkability_gate2a.gpkg', layer='Red explícita 2A1').explode(index_parts=False).reset_index(drop=True)
M = SRC + 'madrid_green_walkability.gpkg'; org = gpd.read_file(M, layer='Origen Prado – Puerta de Goya').geometry.iloc[0]; dst = gpd.read_file(M, layer='Destino Alcalá – cruce peatonal oeste').geometry.iloc[0]
summ = json.load(open('salida/resumen_3B.json')); dmin = summ['dmin_m']; B = {int(k): v for k, v in summ['presupuestos_m'].items()}
with rasterio.open('salida/categoria_celdas_3B.tif') as s: cat = s.read(1)
E0, N1 = 440900, 4474800; out = []
def chk(name, ok, detail=''): out.append((name, bool(ok), detail)); print(('PASS' if ok else 'FAIL'), name, detail)
chk('ruta mínima = 1134.5929 m', abs(R[R.ruta_id == 'MIN'].dist_m.iloc[0] - 1134.5929) < 5e-4, f"{R[R.ruta_id=='MIN'].dist_m.iloc[0]:.4f}")
S = 8; sub = 1 / S
def cov(g, w=5):
    poly = g.buffer(w); b = poly.bounds; x0 = np.floor(b[0] * S) / S - sub; y1 = np.ceil(b[3] * S) / S + sub; nx_ = int(np.ceil((b[2] - x0) * S)) + 2; ny_ = int(np.ceil((y1 - b[1]) * S)) + 2
    m = rasterize([(poly, 1)], out_shape=(ny_, nx_), transform=from_origin(x0, y1, sub, sub), all_touched=False).astype(bool); jj, ii = np.nonzero(m)
    ci = np.floor(x0 + (ii + .5) * sub - E0).astype(int); ri = np.floor(N1 - (y1 - (jj + .5) * sub)).astype(int); c = cat[ri, ci]
    return ((c == 1) | (c == 3)).sum() / len(c), (c == 0).mean(), ((c == 4) | (c == 5)).mean(), len(c) * sub * sub
for _, r in R.iterrows():
    rid = r.ruta_id; t = T[T.ruta_id == rid].sort_values('secuencia'); g = r.geometry; p = None if rid == 'MIN' else int(r.escenario_pct); ok = True; msgs = []
    # continuity: consecutive edge geometries share endpoints
    seg = list(t.geometry); cont = all(np.hypot(*(np.array(a.coords[-1]) - np.array(b.coords[0]))) < 2e-3 or np.hypot(*(np.array(a.coords[-1]) - np.array(b.coords[-1]))) < 2e-3 or np.hypot(*(np.array(a.coords[0]) - np.array(b.coords[0]))) < 2e-3 or np.hypot(*(np.array(a.coords[0]) - np.array(b.coords[-1]))) < 2e-3 for a, b in zip(seg[:-1], seg[1:]))
    # build node sequence by chaining
    pts = [tuple(np.round(seg[0].coords[0], 2))]; cur = np.array(seg[0].coords[-1])
    # orient first edge so that it ends adjacent to the second
    if len(seg) > 1:
        a, b = seg[0], seg[1]; ea = [np.array(a.coords[0]), np.array(a.coords[-1])]; eb = [np.array(b.coords[0]), np.array(b.coords[-1])]
        best = min(((np.hypot(*(x - y)), i, j) for i, x in enumerate(ea) for j, y in enumerate(eb)))
        first_start = ea[1 - best[1]]; pts = [tuple(np.round(first_start, 2)), tuple(np.round(ea[best[1]], 2))]; cur = ea[best[1]]
        for s in seg[1:]:
            c0, c1 = np.array(s.coords[0]), np.array(s.coords[-1]); nxt = c1 if np.hypot(*(cur - c0)) <= np.hypot(*(cur - c1)) else c0; pts.append(tuple(np.round(nxt, 2))); cur = nxt
    noloop = len(set(pts)) == len(pts)
    chk(f'{rid} continuidad aristas', cont); chk(f'{rid} sin bucles (nodos únicos)', noloop, f'{len(pts)} nodos'); chk(f'{rid} geometría LineString simple', g.geom_type == 'LineString' and g.is_simple)
    L = t.len_m.sum(); chk(f'{rid} longitud traza = geometría', abs(L - g.length) < 1e-6, f'{L:.3f} vs {g.length:.3f}')
    conn = org.distance(g) + dst.distance(g); chk(f'{rid} longitud + enlaces = dist_m', abs(L + conn - r.dist_m) < 5e-3, f'{L+conn:.4f} vs {r.dist_m:.4f}')
    chk(f'{rid} origen/destino conservados (<0.05 m)', org.distance(g) < .05 and dst.distance(g) < .05 and min(org.distance(shapely.Point(g.coords[0])), org.distance(shapely.Point(g.coords[-1]))) < .05 and min(dst.distance(shapely.Point(g.coords[0])), dst.distance(shapely.Point(g.coords[-1]))) < .05)
    if p: chk(f'{rid} dentro del presupuesto +{p} %', r.dist_m <= B[p] + 1e-6, f'{r.dist_m:.1f} ≤ {B[p]:.1f}')
    ids_ok = all((net.osm_id == o).any() for o in t.osm_id); geo_ok = all(net[net.osm_id == e.osm_id].geometry.distance(e.geometry).min() < 1e-3 for e in t.itertuples())
    chk(f'{rid} trazabilidad OSM (id existe y geometría sobre el tramo fuente)', ids_ok and geo_ok)
    c, unp, nob, area = cov(g); chk(f'{rid} cobertura recalculada (rejilla 0,125 m) ≈ guardada', abs(c - r.cobertura_primaria_5m_cerrada_conservadora) < 0.003, f'{c:.4f} vs {r.cobertura_primaria_5m_cerrada_conservadora:.4f}')
    chk(f'{rid} corredor 5 m íntegramente en área procesada', unp == 0, f'celdas no procesadas {unp:.4f}'); 
    r5 = r.A_directa_m2_5 + r.B_obs_sin_veg_m2_5 + r.C_cierre_con_obs_m2_5 + r.D_cierre_sin_obs_m2_5 + r.E_sin_obs_m2_5
    chk(f'{rid} categorías suman área del corredor', abs(r5 - r.area_corredor_m2_5) < 1e-6)
    sb = sum(e.buffer(5).area for e in t.geometry); da = g.buffer(5).area
    chk(f'{rid} corredor disuelto (polígono) <= suma de buffers redondos de aristas', da <= sb + 1e-6, f'{da:.0f} vs {sb:.0f} m2; solape eliminado {(1-da/sb)*100:.1f} %')
bad = [o for o in out if not o[1]]; print('\nTOTAL', len(out), 'checks;', len(bad), 'FAIL'); json.dump([{'check': a, 'ok': b, 'detalle': c} for a, b, c in out], open('salida/verificacion_3B.json', 'w'), indent=1)
