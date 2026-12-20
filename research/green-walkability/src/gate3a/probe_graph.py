import geopandas as gpd, networkx as nx, numpy as np
from shapely.geometry import Point
from shapely.ops import substring
f='/Users/soroushkarahrodi/processing/madrid_green_walkability_gate2a.gpkg'
g=gpd.read_file(f,layer='Red explícita 2A1'); org=gpd.read_file('/Users/soroushkarahrodi/processing/madrid_green_walkability.gpkg',layer='Origen Prado – Puerta de Goya').geometry.iloc[0]; dst=gpd.read_file('/Users/soroushkarahrodi/processing/madrid_green_walkability.gpkg',layer='Destino Alcalá – cruce peatonal oeste').geometry.iloc[0]
g=g.explode(index_parts=False).reset_index(drop=True)
print(len(g), g.geom_type.unique())
def build(stratify, mode):
    G=nx.Graph()
    key=lambda c,l:(round(c[0],3),round(c[1],3))+((l,) if stratify else ())
    for i,r in g.iterrows():
        cs=list(r.geometry.coords); l=r.level_eff
        pts=cs if mode=='vertex' else [cs[0],cs[-1]]
        if mode=='vertex':
            for a,b in zip(cs[:-1],cs[1:]): 
                w=np.hypot(a[0]-b[0],a[1]-b[1]); k1,k2=key(a,l),key(b,l)
                if k1!=k2: G.add_edge(k1,k2,weight=min(w,G.get_edge_data(k1,k2,{}).get('weight',1e9)),fid=i)
        else:
            k1,k2=key(cs[0],l),key(cs[-1],l)
            if k1!=k2: G.add_edge(k1,k2,weight=r.geometry.length,fid=i)
    return G
for stratify in (False,True):
  for mode in ('vertex','endpoint'):
    G=build(stratify,mode)
    print(stratify,mode,G.number_of_nodes(),G.number_of_edges(),'components',nx.number_connected_components(G))
print('--- routing')
from shapely.geometry import LineString
G=build(True,'vertex')
sidx=g.sindex
def attach(P,tag):
    d=g.distance(P); i=d.idxmin(); line=g.geometry[i]; l=g.level_eff[i]
    s=line.project(P); p=line.interpolate(s); cs=list(line.coords)
    # find segment
    acc=0; 
    for a,b in zip(cs[:-1],cs[1:]):
        w=np.hypot(a[0]-b[0],a[1]-b[1])
        if acc+w>=s-1e-9: break
        acc+=w
    pk=(round(p.x,3),round(p.y,3),l); ka,kb=(round(a[0],3),round(a[1],3),l),(round(b[0],3),round(b[1],3),l)
    G.add_edge(pk,ka,weight=np.hypot(p.x-a[0],p.y-a[1])); G.add_edge(pk,kb,weight=np.hypot(p.x-b[0],p.y-b[1]))
    G.add_edge(tag,pk,weight=P.distance(p)); return d.min(), g.osm_id[i]
print(attach(org,'O'),attach(dst,'D'))
L,path=nx.single_source_dijkstra(G,'O','D',weight='weight'); print('route',L,len(path))
