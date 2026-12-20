"""Checks that every value printed on the Gate 4 composition matches the stored Gate 3B results."""
import json, numpy as np, geopandas as gpd, shapely
G = '/Users/soroushkarahrodi/Workspace/gate3b/salida/gate3b_rutas_vegetacion_alta_LiDAR2024.gpkg'
R = gpd.read_file(G, layer='rutas'); T = gpd.read_file(G, layer='trazabilidad_aristas_OSM')
NET = gpd.read_file('/Users/soroushkarahrodi/processing/madrid_green_walkability_gate2a.gpkg', layer='Red explícita 2A1').explode(index_parts=False)
S = json.load(open('/Users/soroushkarahrodi/Workspace/gate3b/salida/resumen_3B.json'))
PRINTED = {'MIN': (1134.6, 49.5, None, None), 'S10_F03': (1160.9, 57.2, 2.3, 7.7), 'S10_F14_MEJOR': (1239.6, 58.5, 9.3, 9.0)}
out = []
def chk(n, ok, d=''): out.append({'check': n, 'ok': bool(ok), 'detalle': d}); print(('PASS' if ok else 'FAIL'), n, d)
for k, (d, c, dv, g) in PRINTED.items():
    r = R[R.ruta_id == k].iloc[0]
    chk(f'{k} distancia impresa = guardada', abs(round(r.dist_m, 1) - d) < 1e-9, f'{r.dist_m:.4f} -> {d}')
    chk(f'{k} cobertura impresa = guardada', abs(round(r.cobertura_primaria_5m_cerrada_conservadora * 100, 1) - c) < 1e-9, f'{r.cobertura_primaria_5m_cerrada_conservadora*100:.4f} -> {c}')
    if dv is not None:
        chk(f'{k} desvio impreso = guardado', abs(round(r.desvio_pct, 1) - dv) < 1e-9, f'{r.desvio_pct:.4f}')
        chk(f'{k} ganancia impresa = guardada', abs(round(r.ganancia_pp_primaria, 1) - g) < 1e-9, f'{r.ganancia_pp_primaria:.4f}')
    t = T[T.ruta_id == k]
    chk(f'{k} geometria = union de sus aristas trazadas', r.geometry.equals(shapely.line_merge(shapely.union_all(list(t.geometry)))), f'{len(t)} aristas')
    chk(f'{k} cada arista sobre la red 2A.1 congelada', all(NET[NET.osm_id == e.osm_id].geometry.distance(e.geometry).min() < 1e-3 for e in t.itertuples()))
    chk(f'{k} sin repeticion de aristas', len({g_.wkb for g_ in t.geometry}) == len(t))
for k in ('S20_F22_MEJOR', 'S30_F32_MEJOR'):
    r = R[R.ruta_id == k].iloc[0]; e = S['escenarios'][k[1:3]]
    chk(f'{k} coincide con el resumen 3B', abs(r.dist_m - e['dist_mejor_m']) < 1e-6 and abs(r.cobertura_primaria_5m_cerrada_conservadora - e['mejor_cobertura_encontrada']) < 1e-9)
chk('ruta minima = 1134.5929 m de Gate 2A.1', abs(R[R.ruta_id == 'MIN'].dist_m.iloc[0] - 1134.5929) < 5e-4)
chk('leyenda: vias OSM y aristas por ruta', all(R[R.ruta_id == k].iloc[0].n_osm_ids == len(dict.fromkeys(T[T.ruta_id == k].osm_id)) for k in PRINTED))
chk('escaleras presentes en las tres rutas (22.5 m)', all(abs(T[(T.ruta_id == k) & (T.highway == 'steps')].len_m.sum() - 22.5) < .1 for k in PRINTED))
chk('celdas de cierre sin observacion = 0 m2 en los tres corredores', all(R[R.ruta_id == k].iloc[0][f'D_cierre_sin_obs_m2_{w}'] == 0 for k in PRINTED for w in (3, 5, 10)))
bad = [o for o in out if not o['ok']]; print(f'\nTOTAL {len(out)} comprobaciones, {len(bad)} FAIL')
json.dump(out, open('salida/verificacion_gate4.json', 'w'), indent=1)
