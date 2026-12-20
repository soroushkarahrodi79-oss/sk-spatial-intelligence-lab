"""Gate 3B: simple-path candidates by penalised shortest paths + Yen simple-path extension; budget filter; dissolved-corridor recomputation; Pareto.
Exploratory; no global-optimality guarantee unless the bounded exhaustive check completes (reported)."""
import sys, json, time, itertools, numpy as np, geopandas as gpd, pandas as pd, networkx as nx, shapely
from shapely.geometry import LineString
sys.path.insert(0, 'scripts'); from common import *
LAMBDAS = [0, .5, 1, 2, 4, 8]; BUD = {10: None, 20: None, 30: None}; KYEN = 300
cat, orig, clo, obs0, done = load_cells()
EE = gpd.read_file('salida/aristas_3B.gpkg', layer='aristas')
# ---- graph: drop parent edges superseded by the split at origin/destination attach points
pairs = {(r.u, r.v) for r in EE.itertuples()}; nb = {}
for u, v in pairs: nb.setdefault(u, set()).add(v); nb.setdefault(v, set()).add(u)
parents = {i for i, r in EE.iterrows() if (nb[r.u] & nb[r.v])}
# parent detection by geometry: an edge whose line contains another usable edge node strictly inside it
from shapely.strtree import STRtree
geoms = list(EE.geometry); tree = STRtree(geoms); parents = set()
for i, g in enumerate(geoms):
    inside = [j for j in tree.query(g) if j != i and g.buffer(1e-6).contains(geoms[j]) and geoms[j].length < g.length - 1e-6]
    if len(inside) >= 2: parents.add(i)
print('parent edges removed', [(int(EE.osm_id[i]), round(geoms[i].length, 3)) for i in parents])
use = EE.drop(index=list(parents)).reset_index(drop=True)
G = nx.Graph()
for i, r in use.iterrows():
    a, b = r.u, r.v
    if G.has_edge(a, b): raise SystemExit(f'parallel edge {a} {b}')
    G.add_edge(a, b, idx=i, len=float(r.len_m), cov=float(r.cov_cerrada_conservadora_5))
# origin / destination: closest graph nodes to the Gate 2A points (distance 0.037 m / 0.003 m = connector; same as 2A.1)
M = '/Users/soroushkarahrodi/processing/madrid_green_walkability.gpkg'
org = gpd.read_file(M, layer='Origen Prado – Puerta de Goya').geometry.iloc[0]; dst = gpd.read_file(M, layer='Destino Alcalá – cruce peatonal oeste').geometry.iloc[0]
def node_xy(n): x, y, _ = eval(n); return (x, y)
def nearest(P): d = {n: ((node_xy(n)[0] - P.x) ** 2 + (node_xy(n)[1] - P.y) ** 2) ** .5 for n in G.nodes}; n = min(d, key=d.get); return n, d[n]
O, dO = nearest(org); D, dD = nearest(dst); print('O', O, round(dO, 4), 'D', D, round(dD, 4))
# the 2A.1 connectors (0.0371 m, 0.0031 m) are tiny; include them as constant offsets
_u = shapely.union_all(list(use.geometry)); CONN = float(org.distance(_u) + dst.distance(_u))       # exact projection distances (as Gate 2A.1 start/end links)
dmin = nx.dijkstra_path_length(G, O, D, weight='len') + CONN; print('min route incl. connectors', dmin, 'CONN', CONN)
B = {p: dmin * (1 + p / 100) for p in (10, 20, 30)}; Bn = {p: B[p] - CONN for p in B}      # budget on graph length
comp = nx.node_connected_component(G, O); print('usable subgraph connected O-D:', D in comp, 'nodes', G.number_of_nodes(), 'edges', G.number_of_edges())
cost = lambda lam: (lambda u, v, d: d['len'] * (1 + lam * (1 - d['cov'])))
def plen(p): return sum(G[a][b]['len'] for a, b in zip(p[:-1], p[1:]))
cand = {}                                                    # path(tuple nodes) -> sources
def add(p, src):
    if len(set(p)) != len(p): return
    if plen(p) <= Bn[30] + 1e-9: cand.setdefault(tuple(p), set()).add(src)
t0 = time.time()
for lam in LAMBDAS:
    for k, p in enumerate(itertools.islice(nx.shortest_simple_paths(G, O, D, weight=cost(lam)), KYEN)): add(p, f'lam{lam}_k{k}')
print('candidates within +30 %:', len(cand), 'time', round(time.time() - t0, 1))
base = {lam: nx.dijkstra_path(G, O, D, weight=cost(lam)) for lam in LAMBDAS}
# ---- bounded exhaustive enumeration of simple paths with length <= B30 (edge-additive diagnostic)
dist_to_D = nx.single_source_dijkstra_path_length(G, D, weight='len'); cap = 3_000_000; cnt = 0; best = {}; exhausted = True; allp = []
vis_order = [O]
def dfs(u, vis, L, covsum):
    global cnt, exhausted
    if cnt > cap: exhausted = False; return
    if u == D:
        cnt += 1; allp.append(tuple(vis_order))
        for p in (10, 20, 30):
            if L <= Bn[p] + 1e-9: 
                c = covsum / L
                if c > best.get(p, (-1,))[0]: best[p] = (c, L)
        return
    for v, d in G[u].items():
        if v in vis: continue
        nL = L + d['len']
        if nL + dist_to_D[v] > Bn[30] + 1e-9: continue
        vis.add(v); vis_order.append(v); dfs(v, vis, nL, covsum + d['len'] * d['cov']); vis.discard(v); vis_order.pop()
        if not exhausted: return
sys.setrecursionlimit(10000); t0 = time.time(); dfs(O, {O}, 0.0, 0.0)
print('exhaustive simple paths <= +30 %:', cnt, 'complete' if exhausted else 'CAP REACHED', round(time.time() - t0, 1), 's', {p: (round(v[0], 4), round(v[1], 1)) for p, v in best.items()})

# ---- exact dissolved primary coverage (5 m) for EVERY enumerated simple path (valid only if enumeration completed)
from rasterio.features import rasterize as _rz
from rasterio.transform import from_origin as _fo
t0 = time.time(); SS = S; WW = Wd * SS
def edge_ids(geom):
    poly = geom.buffer(5); b = poly.bounds; x0 = np.floor(b[0] * SS) / SS - sub; y1 = np.ceil(b[3] * SS) / SS + sub
    nx_ = int(np.ceil((b[2] - x0) * SS)) + 2; ny_ = int(np.ceil((y1 - b[1]) * SS)) + 2
    m = _rz([(poly, 1)], out_shape=(ny_, nx_), transform=_fo(x0, y1, sub, sub), all_touched=False).astype(bool); jj, ii = np.nonzero(m)
    gi = np.round((x0 - E0) * SS).astype(int) + ii; gj = np.round((N1 - y1) * SS).astype(int) + jj
    ids = (gj * WW + gi).astype(np.int64); ci = gi // SS; ri = gj // SS; veg = np.isin(cat[ri, ci], (1, 3)); return ids, veg
EID = {frozenset((a, b)): edge_ids(use.geometry[d['idx']]) for a, b, d in G.edges(data=True)}
def fast_cov(p):
    parts = [EID[frozenset((a, b))] for a, b in zip(p[:-1], p[1:])]; ids = np.concatenate([x[0] for x in parts]); vg = np.concatenate([x[1] for x in parts])
    u, ix = np.unique(ids, return_index=True); return vg[ix].sum() / len(u)
exd = np.array([plen(p) + CONN for p in allp]); exc = np.array([fast_cov(p) for p in allp]) if exhausted else None
print('exact dissolved coverage for', len(allp), 'paths in', round(time.time() - t0, 1), 's')

# ---- dissolved corridor metrics per candidate

exact_front = {}
if exhausted:
    for p in (10, 20, 30):
        ok = np.where(exd <= B[p] + 1e-9)[0]; order = ok[np.lexsort((-exc[ok], exd[ok]))]; keep = []; bc = -1
        for i in order:
            if exc[i] > bc + 1e-12: keep.append(int(i)); bc = exc[i]
        exact_front[p] = keep
        for i in keep: add(list(allp[i]), f'exhaustive_front_{p}')
        print(f'+{p}%: exact front size {len(keep)}; exact best dissolved cov {exc[ok].max():.5f}; paths feasible {len(ok)}')
def route_geom(p): return shapely.line_merge(shapely.union_all([use.geometry[G[a][b]['idx']] for a, b in zip(p[:-1], p[1:])]))
def route_metrics(p):
    g = route_geom(p); r = {'dist_m': plen(p) + CONN, 'n_aristas': len(p) - 1, 'geom_len_m': g.length}
    for w in (3, 5, 10):
        c = cat_counts(g.buffer(w), cat); r |= {f'{k}_{w}': v for k, v in metrics(c).items()}
        # overlap diagnostic: sum of per-edge (flat) buffers vs dissolved
        if w == 5: r['area_suma_buffers_aristas_5'] = float(sum(use[f'area_corredor_m2_5'][G[a][b]['idx']] for a, b in zip(p[:-1], p[1:])))
    return r, g
rows = []; geoms = {}
for p, src in cand.items():
    m, g = route_metrics(list(p)); m['path'] = p; m['fuentes'] = sorted(src)[:6]; m['n_fuentes'] = len(src); rows.append(m); geoms[p] = g
R = pd.DataFrame(rows); R['desvio_pct'] = (R.dist_m / dmin - 1) * 100; R['id'] = range(len(R))
base_ids = {lam: R.index[R.path == tuple(base[lam])].tolist() for lam in LAMBDAS}
minp = tuple(nx.dijkstra_path(G, O, D, weight='len')); i0 = R.index[R.path == minp][0]; m0 = R.loc[i0]
print('min route row', R.loc[i0, ['dist_m', 'cov_cerrada_conservadora_5', 'cov_cerrada_sobre_observado_5', 'cov_original_conservadora_5', 'frac_no_observada_5']].to_dict())
pareto = {}
for p in (10, 20, 30):
    S = R[R.dist_m <= B[p] + 1e-9].sort_values(['cov_cerrada_conservadora_5', 'dist_m'], ascending=[False, True]); keep = []; bestd = 1e18
    for i, r in S.sort_values(['dist_m', 'cov_cerrada_conservadora_5'], ascending=[True, False]).iterrows():
        pass
    T = S.sort_values(['dist_m', 'cov_cerrada_conservadora_5'], ascending=[True, False]); bc = -1
    for i, r in T.iterrows():
        if r.cov_cerrada_conservadora_5 > bc + 1e-12: keep.append(i); bc = r.cov_cerrada_conservadora_5
    pareto[p] = keep; best_i = S.index[0]
    print(f'+{p}%: budget {B[p]:.1f} m, feasible candidates {len(T)}, Pareto {len(keep)}; best cov {R.loc[best_i, "cov_cerrada_conservadora_5"]:.4f} (min route {m0.cov_cerrada_conservadora_5:.4f}) at {R.loc[best_i, "dist_m"]:.1f} m')
import pickle; pickle.dump(dict(R=R, geoms=geoms, pareto=pareto, B=B, dmin=dmin, CONN=CONN, O=O, D=D, i0=i0, base_ids=base_ids, exhaustive=dict(count=cnt, complete=exhausted, best=best, exact_front=exact_front, exd=exd, exc=exc), parents=[int(EE.osm_id[i]) for i in parents]), open('salida/rutas_3B.pkl', 'wb'))
use.to_file('salida/aristas_ruteo_3B.gpkg', layer='aristas_ruteo', driver='GPKG')
