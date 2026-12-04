"""Independent re-derivation of the building-licence x ámbito co-location.
Pure Python, no Lens code: own ray casting (even-odd, holes), own UTM forward
projection (GRS80, zone 30, Snyder series), own point-segment distance.
Inputs: Lens files at pin 7dd6413 (read-only copies). Output: JSON on stdout."""
import json, math, os, sys, collections
D = sys.argv[1]
L = json.load(open(f"{D}/madrid_urban_licences.json"))
G = json.load(open(f"{D}/madrid_ambitos.geojson"))
S = json.load(open(f"{D}/madrid_ambito_state.json"))
A = json.load(open(f"{D}/madrid_ambito_building_licences.json"))
FAM = "BUILDING_URBANISTIC_LICENCE_FAMILY"

def utm(lat, lon):  # forward TM, GRS80, central meridian -3, k0 0.9996
    a, f, k0 = 6378137.0, 1/298.257222101, 0.9996
    e2 = f*(2-f); ep2 = e2/(1-e2)
    phi, lam = math.radians(lat), math.radians(lon+3.0)
    N = a/math.sqrt(1-e2*math.sin(phi)**2); T = math.tan(phi)**2; C = ep2*math.cos(phi)**2; Aa = math.cos(phi)*lam
    M = a*((1-e2/4-3*e2**2/64-5*e2**3/256)*phi-(3*e2/8+3*e2**2/32+45*e2**3/1024)*math.sin(2*phi)
           +(15*e2**2/256+45*e2**3/1024)*math.sin(4*phi)-(35*e2**3/3072)*math.sin(6*phi))
    x = k0*N*(Aa+(1-T+C)*Aa**3/6+(5-18*T+T*T+72*C-58*ep2)*Aa**5/120)+500000
    y = k0*(M+N*math.tan(phi)*(Aa**2/2+(5-T+9*C+4*C*C)*Aa**4/24+(61-58*T+T*T+600*C-330*ep2)*Aa**6/720))
    return x, y

def ring_contains(ring, x, y):
    inside = False; n = len(ring)
    for i in range(n):
        x1, y1 = ring[i]; x2, y2 = ring[(i+1) % n]
        if (y1 > y) != (y2 > y):
            xi = x1+(y-y1)*(x2-x1)/(y2-y1)
            if x < xi: inside = not inside
    return inside

def seg_dist(px, py, x1, y1, x2, y2):
    dx, dy = x2-x1, y2-y1
    if dx == dy == 0: return math.hypot(px-x1, py-y1)
    t = max(0, min(1, ((px-x1)*dx+(py-y1)*dy)/(dx*dx+dy*dy)))
    return math.hypot(px-x1-t*dx, py-y1-t*dy)

amb = []
for ft in G["features"]:
    polys = []
    for poly in ft["geometry"]["coordinates"]:
        rings = [[utm(lat, lon) for lon, lat in r] for r in poly]
        polys.append(rings)
    xs = [p[0] for pl in polys for r in pl for p in r]; ys = [p[1] for pl in polys for r in pl for p in r]
    amb.append({"code": ft["properties"]["ambito_code"], "polys": polys, "box": (min(xs), min(ys), max(xs), max(ys))})

def contains(a, x, y):
    for rings in a["polys"]:
        if ring_contains(rings[0], x, y) and not any(ring_contains(h, x, y) for h in rings[1:]):
            return True
    return False

def bdist(a, x, y):
    best = float("inf")
    for rings in a["polys"]:
        for r in rings:
            for i in range(len(r)):
                x1, y1 = r[i]; x2, y2 = r[(i+1) % len(r)]
                best = min(best, seg_dist(x, y, x1, y1, x2, y2))
    return best

pub = lambda c: S["ambitos"].get(c, {}).get("development_state", {}).get("availability") == "PUBLISHED"
edition = A["edition_identity"]
recs = [r for r in L["records"] if r["family"] == FAM]
if len(sys.argv) > 2:  # optional overrides: {"drop": [ids], "move": {id: [lat, lon]}}
    ov = json.load(open(sys.argv[2]))
    recs = [dict(r, **({"lat": ov["move"][r["id"]][0], "lon": ov["move"][r["id"]][1]} if r["id"] in ov.get("move", {}) else {}))
            for r in recs if r["id"] not in set(ov.get("drop", []))]

groups = collections.Counter(); per = collections.defaultdict(lambda: [0, 0]); multi = 0
inward = collections.Counter(); outward_pub = collections.Counter()
zero_codes = set(c for c in (a["code"] for a in amb) if pub(c)) - set(k.split(":", 3)[-1] for k in A["ambitos"])
near_zero = collections.defaultdict(lambda: collections.Counter())
assign = {}
for r in recs:
    x, y = utm(r["lat"], r["lon"])
    hits = [a for a in amb if a["box"][0] <= x <= a["box"][2] and a["box"][1] <= y <= a["box"][3] and contains(a, x, y)]
    if len(hits) > 1: multi += 1
    if not hits:
        groups["outside_all_ambitos"] += 1; assign[r["id"]] = None
        for a in amb:
            if not pub(a["code"]): continue
            if a["box"][0]-25 <= x <= a["box"][2]+25 and a["box"][1]-25 <= y <= a["box"][3]+25:
                d = bdist(a, x, y)
                for t in (5, 10, 25):
                    if d <= t:
                        outward_pub[t] += 1
                        if a["code"] in zero_codes: near_zero[t][a["code"]] += 1
        continue
    h = hits[0]; assign[r["id"]] = h["code"]
    if not pub(h["code"]): groups["inside_not_published_ambito"] += 1; continue
    groups["inside_published_ambito"] += 1
    d = bdist(h, x, y); per[h["code"]][0] += 1
    for t in (5, 10, 25):
        if d <= t: inward[t] += 1
    if d <= 10: per[h["code"]][1] += 1

lens = {k.split(":", 3)[-1]: (v["building_licences"], v["within_10m_of_boundary"]) for k, v in A["ambitos"].items()}
mine = {k: tuple(v) for k, v in per.items()}
diff = sorted(set(lens) | set(mine))
diffs = [(c, lens.get(c), mine.get(c)) for c in diff if lens.get(c) != mine.get(c)]
print(json.dumps({
    "records": len(recs), "multi_hits": multi, "groups": groups, "lens_groups": A["groups"],
    "codes_with_entry_lens": len(lens), "codes_with_entry_mine": len(mine), "entry_diffs": diffs[:40], "n_entry_diffs": len(diffs),
    "inward_within_m": inward, "outward_published_pairs_within_m": outward_pub,
    "zero_ambitos": len(zero_codes),
    "zero_ambitos_with_outside_point_within_m": {t: len(v) for t, v in near_zero.items()},
    "zero_ambito_points_within_10m": sorted(near_zero[10].items())[:30],
    "published": sum(pub(a["code"]) for a in amb), "ambitos": len(amb),
}, default=dict, ensure_ascii=False, indent=1))
# Asignación por registro (opcional): solo si se define SEFF_ASSIGN_OUT. En la Fase 1 original se
# escribía en una ruta fija del entorno de trabajo; se cambió el 2026-12-04 para que el script sea
# reproducible fuera de ese entorno. El cálculo no cambió.
if os.environ.get("SEFF_ASSIGN_OUT"):
    json.dump(assign, open(os.environ["SEFF_ASSIGN_OUT"], "w"))
