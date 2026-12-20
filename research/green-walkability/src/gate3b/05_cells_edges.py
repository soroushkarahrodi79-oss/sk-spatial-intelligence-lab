import sys, json, numpy as np, geopandas as gpd, pandas as pd, rasterio
sys.path.insert(0, 'scripts'); from common import *
cat, orig, clo, obs0, done = load_cells()
vals, n = np.unique(cat, return_counts=True); print({CAT[int(v)]: int(k) for v, k in zip(vals, n)})
prof = dict(driver='GTiff', height=Hd, width=Wd, count=1, crs='EPSG:25830', transform=from_origin(E0, N1, 1, 1), compress='deflate', dtype='uint8', nodata=0)
with rasterio.open('salida/categoria_celdas_3B.tif', 'w', **prof) as o: o.write(cat[None]); o.update_tags(**{f'clase_{k}': v for k, v in CAT.items()})
E = gpd.read_file(G3A + 'run_edges.gpkg').reset_index(drop=True); rows = []
for i, r in E.iterrows():
    d = {'idx': i}
    for w in (3, 5, 10):
        c = cat_counts(r.geometry.buffer(w, cap_style='flat'), cat)
        for k, v in metrics(c).items(): d[f'{k}_{w}'] = v
    rows.append(d)
EE = pd.concat([E, pd.DataFrame(rows).set_index('idx')], axis=1); EE.to_file('salida/aristas_3B.gpkg', layer='aristas', driver='GPKG')
print(EE[['cov_cerrada_conservadora_5', 'cov_cerrada_sobre_observado_5', 'cov_original_conservadora_5', 'frac_no_observada_5', 'D_cierre_sin_obs_m2_5']].describe().round(3))
