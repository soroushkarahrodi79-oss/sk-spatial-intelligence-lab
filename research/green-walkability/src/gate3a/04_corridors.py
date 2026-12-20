"""Gate 3A step 5-7: mosaic of validated-method blocks -> masks (original/closed) with explicit observation support; per-edge and per-feature
corridor statistics (3/5/10 m each side, 5 m primary); export new GeoPackage + GeoTIFFs. Sources are never modified."""
import json, glob, hashlib, datetime, numpy as np, geopandas as gpd, pandas as pd, rasterio, shapely
from rasterio.features import rasterize
from rasterio.transform import from_origin
from shapely.geometry import box
OUT = 'salida'; import os; os.makedirs(OUT, exist_ok=True)
E0, N1, Wd, Hd = 440900, 4474800, 800, 1000
orig = np.zeros((Hd, Wd), bool); clo = orig.copy(); npts = np.zeros((Hd, Wd), np.int32); dok = orig.copy(); done = orig.copy(); meta = []
for f in sorted(glob.glob('run/blocks/*/block.npz')):
    b = np.load(f); e0, n0 = int(b['e0']), int(b['n0']); r0, c0 = N1 - (n0 + 100), e0 - E0
    sl = (slice(r0, r0 + 100), slice(c0, c0 + 100)); orig[sl] = b['orig']; clo[sl] = b['closed']; npts[sl] = b['npts']; dok[sl] = b['dtm_ok']; done[sl] = True
    m = json.load(open(f.replace('block.npz', 'meta.json'))) if os.path.exists(f.replace('block.npz', 'meta.json')) else {'n_points': 0}; m.update(e0=e0, n0=n0); meta.append(m)
print('blocks', len(meta), 'cells processed', int(done.sum()))
obs0 = done & (npts >= 1) & dok                            # LiDAR observation support (>=1 non-noise point and valid DTM)
obs = {'orig': obs0 | orig, 'closed': obs0 | clo}         # a masked cell is by construction observed
masks = {'orig': orig, 'closed': clo}
# ---- rasters (1 m, EPSG:25830): 0 = no high vegetation observed, 1 = high vegetation, 255 = no observation / not processed
tr = from_origin(E0, N1, 1, 1); prof = dict(driver='GTiff', height=Hd, width=Wd, count=1, crs='EPSG:25830', transform=tr, compress='deflate', nodata=255)
def wr(name, arr, dtype='uint8'):
    with rasterio.open(f'{OUT}/{name}', 'w', **{**prof, 'dtype': dtype, **({'nodata': 255} if dtype == 'uint8' else {'nodata': None})}) as o: o.write(arr.astype(dtype)[None])
for k, nm in (('orig', 'mascara_vegetacion_alta_original_LiDAR2024.tif'), ('closed', 'mascara_vegetacion_alta_cerrada3x3_LiDAR2024.tif')):
    a = np.where(~done | ~obs[k], 255, masks[k].astype('uint8')); wr(nm, a)
wr('celdas_anadidas_por_cierre.tif', np.where(done, (clo & ~orig).astype('uint8'), 255))
wr('soporte_observacion_puntos_por_celda.tif', np.where(done, np.minimum(npts, 65535), 0), 'uint16')
# ---- corridor statistics
E = gpd.read_file('run_edges.gpkg').reset_index(drop=True)
S = 4; sub = 1 / S
def stats(geom, w):
    poly = geom.buffer(w, cap_style='flat'); b = poly.bounds; x0 = np.floor(b[0] * S) / S - sub; y1 = np.ceil(b[3] * S) / S + sub
    nx_ = int(np.ceil((b[2] - x0) * S)) + 2; ny_ = int(np.ceil((y1 - b[1]) * S)) + 2
    m = rasterize([(poly, 1)], out_shape=(ny_, nx_), transform=from_origin(x0, y1, sub, sub), all_touched=False).astype(bool)
    jj, ii = np.nonzero(m); xs = x0 + (ii + .5) * sub; ys = y1 - (jj + .5) * sub; ci = np.floor(xs - E0).astype(int); ri = np.floor(N1 - ys).astype(int)
    inb = (ci >= 0) & (ci < Wd) & (ri >= 0) & (ri < Hd); ci, ri = ci[inb], ri[inb]; pa = sub * sub
    ok = done[ri, ci]; res = {'area': float(m.sum() * pa), 'proc': float(ok.sum() * pa)}
    for k in ('orig', 'closed'):
        o = obs[k][ri, ci] & ok; res[f'obs_{k}'] = float(o.sum() * pa); res[f'veg_{k}'] = float((masks[k][ri, ci] & ok).sum() * pa)
    return res
rows = []
for i, r in E.iterrows():
    d = {'idx': i}
    for w in (3, 5, 10):
        s = stats(r.geometry, w)
        for k in ('area', 'proc', 'obs_orig', 'obs_closed', 'veg_orig', 'veg_closed'): d[f'{k}_{w}'] = s[k]
    rows.append(d)
D = pd.DataFrame(rows).set_index('idx'); EE = pd.concat([E, D], axis=1)
def derived(df):
    for w in (3, 5, 10):
        for k, tag in (('orig', 'o'), ('closed', 'c')):
            df[f'obsfrac_{tag}_{w}'] = df[f'obs_{k}_{w}'] / df[f'area_{w}']
            df[f'cov_{tag}_{w}'] = np.where(df[f'obs_{k}_{w}'] > 0, df[f'veg_{k}_{w}'] / df[f'obs_{k}_{w}'], np.nan)      # NaN = no observations (not zero)
            df[f'cov_geo_{tag}_{w}'] = df[f'veg_{k}_{w}'] / df[f'area_{w}']                                               # veg / whole corridor (no-data counted as not-vegetated, for comparison only)
    df['estado_datos_5m'] = np.select([df.obsfrac_c_5 == 0, df.obsfrac_c_5 < .5, df.obsfrac_c_5 < .95], ['SIN_DATOS', 'DATOS_INSUFICIENTES', 'DATOS_PARCIALES'], 'DATOS_COMPLETOS'); return df
EE = derived(EE)
EE['min_pct_escenario'] = np.select([EE.min_detour_pct <= 10, EE.min_detour_pct <= 20], [10, 20], 30)
# feature-level (tramo OSM, usable portion at the largest budget), plus scenario-specific lengths
gp = []
for fid, g in EE.groupby('feature_fid'):
    d = {'feature_fid': int(fid), 'osm_id': int(g.osm_id.iloc[0]), 'highway': g.highway.iloc[0], 'level_eff': g.level_eff.iloc[0], 'n_aristas': len(g), 'len_utilizable_30_m': g.len_m.sum(),
         'len_utilizable_20_m': g.loc[g.min_detour_pct <= 20, 'len_m'].sum(), 'len_utilizable_10_m': g.loc[g.min_detour_pct <= 10, 'len_m'].sum(), 'min_detour_pct_min': g.min_detour_pct.min(), 'geometry': shapely.line_merge(shapely.union_all(g.geometry.tolist()))}
    for c in [c for c in EE.columns if c.split('_')[0] in ('area', 'proc', 'obs', 'veg') and c[-1].isdigit() and not c.startswith(('obsfrac',))]: d[c] = g[c].sum()
    gp.append(d)
F = derived(pd.DataFrame(gp)); F = gpd.GeoDataFrame(F, geometry='geometry', crs='EPSG:25830')
# ---- scenario summary (length-weighted over edges)
summ = {}
for p in (10, 20, 30):
    s = EE[EE.min_detour_pct <= p]; L = s.len_m.sum(); d = {'aristas': int(len(s)), 'longitud_m': float(L), 'tramos_OSM': int(s.feature_fid.nunique())}
    for w in (3, 5, 10):
        for k, tag in (('orig', 'original'), ('closed', 'cerrada')):
            d[f'cov_{tag}_{w}m_sobre_area_observada'] = float(s[f'veg_{k}_{w}'].sum() / s[f'obs_{k}_{w}'].sum()); d[f'frac_area_observada_{tag}_{w}m'] = float(s[f'obs_{k}_{w}'].sum() / s[f'area_{w}'].sum())
    d['aristas_por_estado_datos_5m'] = s.estado_datos_5m.value_counts().to_dict(); d['longitud_por_estado_datos_5m'] = s.groupby('estado_datos_5m').len_m.sum().round(2).to_dict()
    d['mediana_cov_cerrada_5m_por_arista'] = float(s.cov_c_5.median()); d['p10_p90_cov_cerrada_5m'] = [float(s.cov_c_5.quantile(.1)), float(s.cov_c_5.quantile(.9))]
    summ[p] = d
# ---- QA: tile boundaries (E=441000, N=4474000) and block seams
qa = {}
for nm, line in (('E=441000', ('x', 441000)), ('N=4474000', ('y', 4474000))):
    ax, v = line; ws = []
    for side in (-1, 1):
        if ax == 'x': cs = slice(v - E0 + (0 if side > 0 else -5), v - E0 + (5 if side > 0 else 0)); sel = (slice(None), cs)
        else: rr = N1 - v; sel = (slice(rr - 5, rr) if side > 0 else slice(rr, rr + 5), slice(None))
        ws.append({'lado': 'E/N+' if side > 0 else 'W/S-', 'puntos_por_m2': float(npts[sel][done[sel]].mean()), 'frac_vegetacion_cerrada': float(clo[sel][done[sel]].mean()), 'frac_sin_obs': float((~obs0[sel] & done[sel]).mean())})
    qa[nm] = ws
tot = {'celdas_procesadas': int(done.sum()), 'celdas_sin_observacion_LiDAR': int((done & ~obs0).sum()), 'frac_sin_observacion': float((done & ~obs0).sum() / done.sum()),
       'celdas_sin_punto': int((done & (npts == 0)).sum()), 'celdas_con_DTM_no_valido': int((done & ~dok).sum()), 'celdas_cerradas_añadidas_sin_observacion': int((clo & ~orig & ~obs0).sum())}
dates = {}
for m in meta:
    for dd, n in m.get('dates', {}).items(): dates[dd] = dates.get(dd, 0) + n
qa['fechas_captura_puntos_ventanas(150m, con solape de contexto)'] = dates
corr_cells = shapely.union_all(E.geometry.buffer(10).tolist()); qa['corredores_10m_dentro_bloques_procesados'] = bool(box(E0, N1 - Hd, E0 + Wd, N1).contains(corr_cells))
json.dump({'resumen_escenarios': summ, 'qa': qa, 'soporte_global': tot, 'bloques': meta}, open(f'{OUT}/resumen_gate3a.json', 'w'), indent=1, default=float)
# ---- export GeoPackage (new file)
gpkg = f'{OUT}/gate3a_vegetacion_alta_LiDAR2024.gpkg'
if os.path.exists(gpkg): os.remove(gpkg)
EE.drop(columns=[]).to_file(gpkg, layer='aristas_utilizables_30', driver='GPKG'); F.to_file(gpkg, layer='tramos_utilizables_30', driver='GPKG')
bl = gpd.GeoDataFrame([{'e0': m['e0'], 'n0': m['n0'], 'n_puntos': m['n_points'], 'teselas': json.dumps(m.get('tiles_used', {})), 'geometry': box(m['e0'], m['n0'], m['e0'] + 100, m['n0'] + 100)} for m in meta], crs='EPSG:25830'); bl.to_file(gpkg, layer='bloques_procesados', driver='GPKG')
for w in (3, 5, 10): gpd.GeoDataFrame({'feature_fid': F.feature_fid, 'ancho_m': w, 'geometry': F.geometry.buffer(w, cap_style='round')}, crs='EPSG:25830').to_file(gpkg, layer=f'corredor_{w}m_por_tramo', driver='GPKG')
h = {os.path.basename(f): hashlib.sha256(open(f, 'rb').read()).hexdigest() for f in sorted(glob.glob(f'{OUT}/*.tif'))}; json.dump({'sellado_utc': datetime.datetime.utcnow().isoformat(timespec='seconds') + 'Z', 'sha256': h}, open(f'{OUT}/SELLO_mascaras_gate3a_SHA256.json', 'w'), indent=1)
print(json.dumps({'soporte': tot, 'qa': qa}, indent=1, default=float)[:2500]); print(json.dumps({p: {k: v for k, v in s.items() if not k.startswith('frac_') or '5m' in k} for p, s in summ.items()}, indent=1, default=float)[:5000])
