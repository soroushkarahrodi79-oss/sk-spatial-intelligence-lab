import sys, json, pickle, numpy as np, geopandas as gpd, pandas as pd, shapely, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from matplotlib.colors import ListedColormap
sys.path.insert(0, 'scripts'); from common import *
P = pickle.load(open('salida/rutas_3B.pkl', 'rb')); R, geoms, B, dmin, pareto, ex = P['R'], P['geoms'], P['B'], P['dmin'], P['pareto'], P['exhaustive']
use = gpd.read_file('salida/aristas_ruteo_3B.gpkg'); cat = rasterio_cat = None
import rasterio
with rasterio.open('salida/categoria_celdas_3B.tif') as s: cat = s.read(1)
M0 = R.loc[P['i0']]; PRI = 'cov_cerrada_conservadora_5'
VAR = [f'{k}_{w}' for w in (5, 3, 10) for k in ('cov_cerrada_conservadora', 'cov_cerrada_sobre_observado', 'cov_original_conservadora', 'cov_original_sobre_observado')]
# heuristic-only best (candidates with at least one non-exhaustive source)
heur = R[R.fuentes.apply(lambda f: any(not x.startswith('exhaustive') for x in f)) | (R.n_fuentes > 6)]
rows, trace, cors = [], [], []
def rec(i, p, label, kind):
    r = R.loc[i]; g = geoms[r.path]; rid = f'S{p}_{label}' if p else 'MIN'
    d = {'ruta_id': rid, 'escenario_pct': p, 'tipo': kind, 'dist_m': r.dist_m, 'desvio_pct': r.desvio_pct, 'metros_adicionales': r.dist_m - dmin, 'presupuesto_m': B[p] if p else None, 'n_aristas': int(r.n_aristas), 'n_osm_ids': 0,
         'cobertura_primaria_5m_cerrada_conservadora': r[PRI], 'ganancia_pp_primaria': (r[PRI] - M0[PRI]) * 100,
         'extra_m_por_pp_ganado': ((r.dist_m - dmin) / ((r[PRI] - M0[PRI]) * 100)) if r[PRI] - M0[PRI] > 1e-9 else None, 'geometry': g}
    for v in VAR:
        d[v] = r[v]; d['gan_pp_' + v] = (r[v] - M0[v]) * 100
    for w in (3, 5, 10):
        for k in ('A_directa_m2', 'B_obs_sin_veg_m2', 'C_cierre_con_obs_m2', 'D_cierre_sin_obs_m2', 'E_sin_obs_m2', 'area_corredor_m2'): d[f'{k}_{w}'] = r[f'{k}_{w}']
    d['area_suma_buffers_aristas_5'] = r['area_suma_buffers_aristas_5']; d['reduccion_solape_5_pct'] = (1 - r['area_corredor_m2_5'] / r['area_suma_buffers_aristas_5']) * 100
    ids = []
    for k, (a, b) in enumerate(zip(r.path[:-1], r.path[1:])):
        e = use[((use.u == a) & (use.v == b)) | ((use.u == b) & (use.v == a))].iloc[0]; ids.append(int(e.osm_id))
        trace.append({'ruta_id': rid, 'secuencia': k + 1, 'osm_id': int(e.osm_id), 'feature_fid_2A1': int(e.feature_fid), 'highway': e.highway, 'level_eff': e.level_eff, 'len_m': float(e.len_m), 'cov_cerrada_5m_arista': float(e.cov_cerrada_conservadora_5), 'geometry': e.geometry})
    uniq = list(dict.fromkeys(ids)); d['n_osm_ids'] = len(uniq); d['osm_ids'] = ','.join(map(str, uniq)); d['nodos_unicos'] = len(set(r.path)) == len(r.path)
    d['lambda_fuentes'] = ';'.join(r.fuentes); rows.append(d); return rid
rec(P['i0'], 0, 'MIN', 'ruta mínima')
summary = {}
for p in (10, 20, 30):
    front = pareto[p]; best = max(front, key=lambda i: R.loc[i, PRI]); labels = {}
    for j, i in enumerate(sorted(front, key=lambda i: R.loc[i, 'dist_m'])):
        rid = rec(i, p, f'F{j + 1:02d}' + ('_MEJOR' if i == best else ''), 'frente no dominado' + (' (máxima cobertura)' if i == best else ''))
    Sx = R[R.dist_m <= B[p] + 1e-9]; hb = heur[heur.dist_m <= B[p] + 1e-9]
    ef = ex['exact_front'].get(p); eb = float(ex['exc'][[i for i in range(len(ex['exd'])) if ex['exd'][i] <= B[p] + 1e-9]].max()) if ex['complete'] else None
    summary[p] = {'presupuesto_m': B[p], 'candidatas_factibles': int(len(Sx)), 'tam_frente': len(front), 'mejor_cobertura_encontrada': float(R.loc[best, PRI]), 'dist_mejor_m': float(R.loc[best, 'dist_m']), 'ganancia_pp': float((R.loc[best, PRI] - M0[PRI]) * 100),
                  'metros_adicionales': float(R.loc[best, 'dist_m'] - dmin), 'mejor_heuristica_sola_cob': float(hb[PRI].max()), 'mejor_heuristica_sola_dist': float(hb.loc[hb[PRI].idxmax(), 'dist_m']),
                  'mejor_exhaustivo_cob_exacta': eb, 'caminos_simples_factibles_enumerados': int((ex['exd'] <= B[p] + 1e-9).sum()) if ex['complete'] else None}
Rt = gpd.GeoDataFrame(rows, geometry='geometry', crs='EPSG:25830'); Tt = gpd.GeoDataFrame(trace, geometry='geometry', crs='EPSG:25830')
gp = 'salida/gate3b_rutas_vegetacion_alta_LiDAR2024.gpkg'; import os
if os.path.exists(gp): os.remove(gp)
Rt.to_file(gp, layer='rutas', driver='GPKG'); Tt.to_file(gp, layer='trazabilidad_aristas_OSM', driver='GPKG')
bestrows = Rt[(Rt.ruta_id == 'MIN') | Rt.ruta_id.str.endswith('MEJOR')]
gpd.GeoDataFrame(bestrows.drop(columns='geometry'), geometry=[g.buffer(5) for g in bestrows.geometry], crs='EPSG:25830').to_file(gp, layer='corredor_5m_disuelto_min_y_mejores', driver='GPKG')
use.to_file(gp, layer='red_utilizable_30_con_cobertura', driver='GPKG')
Rt.drop(columns='geometry').to_csv('salida/rutas_resumen_3B.csv', index=False)
cands = R.drop(columns=['path', 'fuentes']).copy(); cands.to_csv('salida/candidatas_todas_3B.csv', index=False)
json.dump({'dmin_m': dmin, 'presupuestos_m': B, 'min': {k: float(M0[k]) for k in VAR + ['dist_m']}, 'escenarios': summary,
           'exhaustivo': {'enumeracion_completa': ex['complete'], 'caminos_simples_hasta_+30': ex['count']}, 'aristas_padre_eliminadas_osm': P['parents']}, open('salida/resumen_3B.json', 'w'), indent=1, default=float)
print(json.dumps(summary, indent=1, default=float)); print(Rt[Rt.ruta_id.str.endswith('MEJOR') | (Rt.ruta_id == 'MIN')][['ruta_id', 'dist_m', 'desvio_pct', 'metros_adicionales', 'cobertura_primaria_5m_cerrada_conservadora', 'ganancia_pp_primaria', 'extra_m_por_pp_ganado'] + [f'gan_pp_{v}' for v in VAR]].round(3).T.to_string())
# ---- maps
cm = ListedColormap(['#ffffff', '#4d9221', '#f7f7f7', '#a6d96a', '#fdae61', '#bdbdbd']); im = np.where(cat == 0, 0, cat)
fig, axs = plt.subplots(1, 3, figsize=(21, 8))
for ax, p in zip(axs, (10, 20, 30)):
    ax.imshow(im, extent=(E0, E0 + Wd, N1 - Hd, N1), cmap=cm, vmin=0, vmax=5, interpolation='nearest'); use.plot(ax=ax, color='#999', linewidth=.6)
    Rt[Rt.ruta_id == 'MIN'].plot(ax=ax, color='#2166ac', linewidth=3, label='mínima'); b = Rt[(Rt.escenario_pct == p) & Rt.ruta_id.str.endswith('MEJOR')]; b.plot(ax=ax, color='#d6604d', linewidth=2.5, label='mejor encontrada')
    r = b.iloc[0]; ax.set_title(f'+{p} % (≤{B[p]:.0f} m): mín {M0[PRI]*100:.1f} % → {r.cobertura_primaria_5m_cerrada_conservadora*100:.1f} % (+{r.ganancia_pp_primaria:.1f} pp, +{r.metros_adicionales:.0f} m)', fontsize=10)
    ax.set_xlim(440900, 441700); ax.set_ylim(4473800, 4474800); ax.legend(loc='lower right')
plt.tight_layout(); plt.savefig('salida/mapa_rutas_3B.png', dpi=100); plt.close()
fig, ax = plt.subplots(figsize=(9, 6)); ax.scatter(R.dist_m, R[PRI] * 100, s=6, c='#bbb', label='candidatas (heurística + frente)')
if ex['complete']: ax.scatter(ex['exd'][::20], ex['exc'][::20] * 100, s=1, c='#e0e0e0', zorder=0, label='caminos simples ≤ +30 % (1 de cada 20)')
for p, c in zip((10, 20, 30), ('#1b9e77', '#d95f02', '#7570b3')):
    f = R.loc[pareto[p]].sort_values('dist_m'); ax.step(f.dist_m, f[PRI] * 100, where='post', c=c, label=f'frente no dominado +{p} %'); ax.axvline(B[p], c=c, ls=':')
ax.scatter([dmin], [M0[PRI] * 100], c='k', marker='*', s=140, label='ruta mínima'); ax.set_xlabel('distancia (m)'); ax.set_ylabel('cobertura vegetación alta LiDAR 2024, corredor 5 m, máscara cerrada (%)'); ax.legend(fontsize=8); ax.grid(alpha=.3)
plt.tight_layout(); plt.savefig('salida/frente_pareto_3B.png', dpi=110)
