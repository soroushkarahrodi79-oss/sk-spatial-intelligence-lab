import sys, numpy as np, geopandas as gpd, pandas as pd, networkx as nx, shapely, rasterio
sys.path.insert(0, 'scripts'); from common import *
import pickle; P = pickle.load(open('salida/rutas_3B.pkl', 'rb')); B, dmin, CONN, O, D = P['B'], P['dmin'], P['CONN'], P['O'], P['D']
use = gpd.read_file('salida/aristas_ruteo_3B.gpkg'); cat = rasterio.open('salida/categoria_celdas_3B.tif').read(1); G = nx.Graph()
for i, r in use.iterrows(): G.add_edge(r.u, r.v, idx=i, len=float(r.len_m), cov=float(r.cov_cerrada_conservadora_5))
rows = []
for lam in (0, .5, 1, 2, 4, 8):
    p = nx.dijkstra_path(G, O, D, weight=lambda u, v, d: d['len'] * (1 + lam * (1 - d['cov']))); g = shapely.line_merge(shapely.union_all([use.geometry[G[a][b]['idx']] for a, b in zip(p[:-1], p[1:])]))
    m = metrics(cat_counts(g.buffer(5), cat)); L = g.length + CONN; rows.append({'lambda': lam, 'dist_m': L, 'desvio_pct': (L / dmin - 1) * 100, 'cov_cerrada_conservadora_5': m['cov_cerrada_conservadora'], 'cov_original_conservadora_5': m['cov_original_conservadora'],
        'cabe_10': L <= B[10], 'cabe_20': L <= B[20], 'cabe_30': L <= B[30], 'n_aristas': len(p) - 1})
T = pd.DataFrame(rows); T.to_csv('salida/lambda_dijkstra_3B.csv', index=False); print(T.round(4).to_string(index=False))
R = P['R']; print(R.loc[[i for i in P['pareto'][10]][-1:], ['fuentes']].values[0][0][:6]); 
for p in (10,20,30): i=max(P['pareto'][p], key=lambda i: R.loc[i,'cov_cerrada_conservadora_5']); print(p, [x for x in R.loc[i,'fuentes'] if not x.startswith('exh')][:5])
