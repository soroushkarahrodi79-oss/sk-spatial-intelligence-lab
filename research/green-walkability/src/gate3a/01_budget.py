"""Gate 3A step 1-3: reproduce 1134.5929 m on the frozen explicit network (Gate 2A.1), detour budgets, usable segments/features,
required LiDAR extent and tile sufficiency. Read-only on source layers."""
import json, numpy as np, geopandas as gpd, networkx as nx
from shapely.geometry import box
from shapely.ops import unary_union
SRC = '/Users/soroushkarahrodi/processing/'
g = gpd.read_file(SRC + 'madrid_green_walkability_gate2a.gpkg', layer='Red explícita 2A1').explode(index_parts=False).reset_index(drop=True)
M = SRC + 'madrid_green_walkability.gpkg'
org = gpd.read_file(M, layer='Origen Prado – Puerta de Goya').geometry.iloc[0]; dst = gpd.read_file(M, layer='Destino Alcalá – cruce peatonal oeste').geometry.iloc[0]
K = lambda c, l: (round(c[0], 3), round(c[1], 3), l)
G = nx.Graph(); seg = {}
for i, r in g.iterrows():
    cs = list(r.geometry.coords); l = r.level_eff
    for a, b in zip(cs[:-1], cs[1:]):
        k1, k2 = K(a, l), K(b, l)
        if k1 != k2:
            w = float(np.hypot(a[0] - b[0], a[1] - b[1]))
            if not G.has_edge(k1, k2) or w < G[k1][k2]['weight']: G.add_edge(k1, k2, weight=w, fid=i)
n_components = nx.number_connected_components(G)
def attach(P, tag):
    d = g.distance(P); i = d.idxmin(); line = g.geometry[i]; l = g.level_eff[i]; s = line.project(P); p = line.interpolate(s); cs = list(line.coords); acc = 0
    for a, b in zip(cs[:-1], cs[1:]):
        w = np.hypot(a[0] - b[0], a[1] - b[1])
        if acc + w >= s - 1e-9: break
        acc += w
    pk = K((p.x, p.y), l); G.add_edge(pk, K(a, l), weight=float(np.hypot(p.x - a[0], p.y - a[1])), fid=i); G.add_edge(pk, K(b, l), weight=float(np.hypot(p.x - b[0], p.y - b[1])), fid=i)
    G.add_edge(tag, pk, weight=float(P.distance(p)), fid=-1); return float(d.min())
lo, ld = attach(org, 'O'), attach(dst, 'D')
dO = nx.single_source_dijkstra_path_length(G, 'O', weight='weight'); dD = nx.single_source_dijkstra_path_length(G, 'D', weight='weight')
dmin = dO['D']; print('min route', round(dmin, 4), 'components', n_components, 'links', lo, ld)
res = {"min_route_m": dmin, "reference_m": 1134.5929, "abs_diff_m": abs(dmin - 1134.5929), "graph_components": n_components, "connectors_m": [lo, ld], "scenarios": {}}
use = {}
for pct in (10, 20, 30):
    B = dmin * (1 + pct / 100); ok = {}
    for u, v, dat in G.edges(data=True):
        if 'O' in (u, v) or 'D' in (u, v): continue
        if u in dO and v in dD and v in dO and u in dD:
            m = min(dO[u] + dat['weight'] + dD[v], dO[v] + dat['weight'] + dD[u])
            if m <= B + 1e-9: ok[(u, v)] = (dat['fid'], dat['weight'])
    fl = {}; sl = {}
    for (u, v), (fid, w) in ok.items(): sl[fid] = sl.get(fid, 0) + w
    use[pct] = sl
    res['scenarios'][pct] = {"budget_m": B, "usable_segments": len(ok), "usable_features": len(sl), "usable_length_m": float(sum(sl.values())), "feature_length_total_m": float(g.length[list(sl)].sum()),
                              "features_with_partial_use": int(sum(1 for f, w in sl.items() if w < g.length[f] - 0.01))}
    print(pct, res['scenarios'][pct])
fids30 = sorted(use[30]); geom = unary_union(g.geometry[fids30].tolist())
need = {}
for corr in (3, 5, 10):
    for margin in (25,):
        e = geom.buffer(corr + margin).bounds; need[f"corr{corr}+margin{margin}"] = [float(v) for v in e]
res['extent_needed_bounds_E0_N0_E1_N1'] = need
ext = geom.buffer(10 + 25)                         # widest corridor + the same 25 m context used in Gate 2D.2
have = {(440, 4475): box(440000, 4474000, 441000, 4475000), (441, 4475): box(441000, 4474000, 442000, 4475000), (441, 4474): box(441000, 4473000, 442000, 4474000)}
cover = unary_union(list(have.values())); miss = ext.difference(cover)
tiles_needed = sorted({(int(x // 1000), int(y // 1000) + 1) for x, y in [(c[0], c[1]) for c in np.array([(a, b) for a, b in [(ext.bounds[0], ext.bounds[1])]])]} )
from shapely.geometry import box as bx
need_t = {}
for te in range(int(ext.bounds[0] // 1000), int(ext.bounds[2] // 1000) + 1):
    for tn in range(int(ext.bounds[1] // 1000) + 1, int(ext.bounds[3] // 1000) + 2):
        t = bx(te * 1000, (tn - 1) * 1000, (te + 1) * 1000, tn * 1000)
        if t.intersects(ext): need_t[f"{te}-{tn}"] = {"area_overlap_m2": float(t.intersection(ext).area), "available": (te, tn) in have}
res['tiles_intersecting_extent'] = need_t; res['uncovered_area_m2'] = float(miss.area); res['extent_area_m2'] = float(ext.area)
# which usable features fall (even partly) in uncovered area for the strict 5 m corridor + 25 m margin
miss5 = geom.buffer(5 + 25).difference(cover); res['uncovered_area_5m_m2'] = float(miss5.area)
res['features_touching_uncovered_corridor10'] = [int(f) for f in fids30 if g.geometry[f].buffer(10).intersects(miss)] if miss.area > 0 else []
res['features_touching_uncovered_corridor5_with_margin'] = [int(f) for f in fids30 if g.geometry[f].buffer(5 + 25).intersects(miss5)] if miss5.area > 0 else []
json.dump(res, open('budget_resultados.json', 'w'), indent=1, default=str)
print(json.dumps({k: res[k] for k in ('tiles_intersecting_extent', 'uncovered_area_m2', 'uncovered_area_5m_m2', 'extent_needed_bounds_E0_N0_E1_N1')}, indent=1))
print('feat touching uncovered', len(res['features_touching_uncovered_corridor10']), len(res['features_touching_uncovered_corridor5_with_margin']))
import pickle; pickle.dump({p: dict(v) for p, v in use.items()}, open('usable_by_pct.pkl', 'wb'))
