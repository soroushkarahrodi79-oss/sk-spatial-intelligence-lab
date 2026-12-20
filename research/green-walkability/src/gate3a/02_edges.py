"""Gate 3A: usable graph edges (vertex-level segments) per detour budget + exact LiDAR coverage requirement. Source layers read-only."""
import json, numpy as np, geopandas as gpd, networkx as nx, shapely
from shapely.geometry import LineString, box
SRC = '/Users/soroushkarahrodi/processing/'
g = gpd.read_file(SRC + 'madrid_green_walkability_gate2a.gpkg', layer='Red explícita 2A1').explode(index_parts=False).reset_index(drop=True)
M = SRC + 'madrid_green_walkability.gpkg'
org = gpd.read_file(M, layer='Origen Prado – Puerta de Goya').geometry.iloc[0]; dst = gpd.read_file(M, layer='Destino Alcalá – cruce peatonal oeste').geometry.iloc[0]
K = lambda c, l: (round(c[0], 3), round(c[1], 3), l)
G = nx.Graph(); geo = {}
for i, r in g.iterrows():
    cs = list(r.geometry.coords); l = r.level_eff
    for a, b in zip(cs[:-1], cs[1:]):
        k1, k2 = K(a, l), K(b, l)
        if k1 != k2:
            w = float(np.hypot(a[0] - b[0], a[1] - b[1]))
            if not G.has_edge(k1, k2) or w < G[k1][k2]['weight']: G.add_edge(k1, k2, weight=w, fid=i); geo[frozenset((k1, k2))] = LineString([a, b])
def attach(P, tag):
    d = g.distance(P); i = d.idxmin(); line = g.geometry[i]; l = g.level_eff[i]; s = line.project(P); p = line.interpolate(s); cs = list(line.coords); acc = 0
    for a, b in zip(cs[:-1], cs[1:]):
        w = np.hypot(a[0] - b[0], a[1] - b[1])
        if acc + w >= s - 1e-9: break
        acc += w
    pk = K((p.x, p.y), l); G.add_edge(pk, K(a, l), weight=float(np.hypot(p.x - a[0], p.y - a[1])), fid=i); G.add_edge(pk, K(b, l), weight=float(np.hypot(p.x - b[0], p.y - b[1])), fid=i)
    G.add_edge(tag, pk, weight=float(P.distance(p)), fid=-1)
    # remember the two split pieces' geometry; the original (a,b) edge stays in the graph with its full weight (it is never shorter than the two pieces)
    geo[frozenset((pk, K(a, l)))] = LineString([(p.x, p.y), a]); geo[frozenset((pk, K(b, l)))] = LineString([(p.x, p.y), b])
attach(org, 'O'); attach(dst, 'D')
dO = nx.single_source_dijkstra_path_length(G, 'O', weight='weight'); dD = nx.single_source_dijkstra_path_length(G, 'D', weight='weight'); dmin = dO['D']
rows = []
for u, v, dat in G.edges(data=True):
    if 'O' in (u, v) or 'D' in (u, v): continue
    if not all(x in dO and x in dD for x in (u, v)): continue
    m = min(dO[u] + dat['weight'] + dD[v], dO[v] + dat['weight'] + dD[u]); pct = (m / dmin - 1) * 100
    gm = geo.get(frozenset((u, v)))
    if gm is not None and pct <= 30 + 1e-9: rows.append(dict(fid=int(dat['fid']), osm_id=int(g.osm_id[dat['fid']]), highway=g.highway[dat['fid']], level_eff=g.level_eff[dat['fid']], len_m=float(gm.length), min_route_m=float(m), min_detour_pct=float(pct), u=str(u), v=str(v), geometry=gm))
E = gpd.GeoDataFrame(rows, geometry='geometry', crs='EPSG:25830')
# the split pieces overlap with their parent edge: drop parent duplicates (same fid whose geometry is covered by two split pieces) by dissolving identical-segment duplicates
E['gk'] = E.geometry.apply(lambda s: s.wkb_hex); E = E.drop_duplicates('gk').drop(columns='gk')
cov = box(440000, 4473000, 442000, 4475000)
for p in (10, 20, 30):
    s = E[E.min_detour_pct <= p]; print(p, len(s), round(s.len_m.sum(), 2))
need = E.copy(); need['outside5'] = need.geometry.buffer(5 + 25).apply(lambda b: not cov.contains(b)); need['outside10'] = need.geometry.buffer(10 + 25).apply(lambda b: not cov.contains(b))
print('edges whose 5+25 / 10+25 window leaves the 3 tiles:', int(need.outside5.sum()), int(need.outside10.sum()))
print(need[need.outside10][['fid', 'osm_id', 'min_detour_pct', 'len_m']])
print('edges bounds', E.total_bounds, 'dmin', dmin)
E = E.rename(columns={'fid': 'feature_fid'}); E.to_file('run_edges.gpkg', layer='aristas_utilizables_30', driver='GPKG')
E.drop(columns='geometry').to_csv('aristas_utilizables.csv', index=False)
