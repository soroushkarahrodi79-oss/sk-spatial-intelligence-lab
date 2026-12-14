"""Contrast Madrid Evidence MCP against a reference built from the official WFS GML.
Criteria: PREREGISTRO.md. Reference predicate, projection and boundary distance are the
functions of ../scripts/independent_ambito.py, loaded from that file unchanged.
GDAL (via pyogrio) reads the GML; GEOS (via shapely) measures validity, Hausdorff and overlaps.
No model, no network. Needs the sk-geoai environment and Node."""
import argparse, ast, collections, hashlib, json, math, os, pathlib, re, shutil, subprocess, sys, tempfile
import pyogrio, pyproj, shapely
from shapely.geometry import MultiPolygon, Polygon

HERE = pathlib.Path(__file__).resolve().parent
INDEPENDENT = HERE.parent / "scripts" / "independent_ambito.py"
CLASS = re.compile(r"^(APE|API|APR|AOE|AOD|AE|UZP|UZPp|UZI|UNP|UNS|US)\.")
TOL, PROX, SLIVER = 0.05, 10.0, 0.025

def reused_functions():
    tree = ast.parse(INDEPENDENT.read_text(encoding="utf-8"))
    keep = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in {"utm", "ring_contains", "contains", "seg_dist", "bdist"}]
    ns = {"math": math}
    exec(compile(ast.Module(body=keep, type_ignores=[]), str(INDEPENDENT), "exec"), ns)
    return ns

sha = lambda b: hashlib.sha256(b).hexdigest()
to25830 = pyproj.Transformer.from_crs(4326, 25830, always_xy=True)
to4326 = pyproj.Transformer.from_crs(25830, 4326, always_xy=True)
move = lambda g, t: shapely.transform(g, lambda c: __import__("numpy").column_stack(t.transform(c[:, 0], c[:, 1])))
parts = lambda g: list(g.geoms) if g.geom_type.startswith("Multi") else [g]
shape_of = lambda g: (len(parts(g)), sum(len(p.interiors) for p in parts(g)))

def read_gml(path):
    meta, _, wkb, data = pyogrio.raw.read(str(path))
    fields = list(meta["fields"])
    codes = data[fields.index("Etiqueta")]
    out, raw = {}, len(codes)
    for code, b in zip(codes, wkb):
        if not CLASS.match(code):
            continue
        g = shapely.from_wkb(b)
        polys = []
        for p in (g.geoms if hasattr(g, "geoms") else [g]):
            polys.append(Polygon(p.exterior.coords, [r.coords for r in p.interiors]))
        assert code not in out, code
        out[code] = shapely.force_2d(MultiPolygon(polys))
    return raw, out

def read_artifact(path):
    return {f["properties"]["ambito_code"]: shapely.geometry.shape(f["geometry"]) for f in json.loads(path.read_text(encoding="utf-8"))["features"]}

def main():
    ap = argparse.ArgumentParser()
    for name in ("gml", "lens-root", "server", "node", "out"):
        ap.add_argument(f"--{name}", required=True)
    a = ap.parse_args()
    fn = reused_functions()
    lens = pathlib.Path(a.lens_root) / "data" / "planning"
    work = pathlib.Path(tempfile.mkdtemp(prefix="gml-contrast-"))
    shutil.copy(a.gml, work / "in.gml")
    raw_count, ref = read_gml(work / "in.gml")
    art4326 = read_artifact(lens / "madrid_ambitos.geojson")
    art = {c: move(g, to25830) for c, g in art4326.items()}

    # 1-2. geometry census
    shared = sorted(set(ref) & set(art))
    haus = {c: shapely.hausdorff_distance(ref[c].boundary, art[c].boundary, densify=0.01) for c in shared}
    census = {
        "gml_features": raw_count, "reference_ambitos": len(ref), "artifact_ambitos": len(art4326),
        "only_reference": sorted(set(ref) - set(art)), "only_artifact": sorted(set(art) - set(ref)),
        "reference_parts": sum(shape_of(g)[0] for g in ref.values()), "reference_holes": sum(shape_of(g)[1] for g in ref.values()),
        "parts_or_holes_mismatch": [c for c in shared if shape_of(ref[c]) != shape_of(art[c])],
        "holes_per_part_mismatch": [c for c in shared if sorted(len(p.interiors) for p in parts(ref[c])) != sorted(len(p.interiors) for p in parts(art[c]))],
        "invalid_reference": sorted(c for c, g in ref.items() if not g.is_valid),
        "invalid_artifact": sorted(c for c, g in art4326.items() if not g.is_valid),
        "hausdorff_max_m": round(max(haus.values()), 4),
        "hausdorff_over_tolerance": sorted([c, round(d, 3)] for c, d in haus.items() if d > TOL),
        "symmetric_difference_after_make_valid_m2": round(sum(shapely.make_valid(ref[c]).symmetric_difference(shapely.make_valid(art[c])).area for c in shared), 2),
    }

    # overlaps between reference ambitos
    codes = sorted(ref)
    safe = [shapely.make_valid(ref[c]) for c in codes]
    tree = shapely.STRtree(safe)
    contacts, slivers, overlaps = 0, [], []
    for i, g in enumerate(safe):
        for j in sorted(int(k) for k in tree.query(g, predicate="intersects")):
            if j <= i:
                continue
            x = g.intersection(safe[j])
            if x.area == 0:
                contacts += 1
                continue
            thick = x.buffer(-SLIVER)
            rec = {"pair": [codes[i], codes[j]], "area_m2": round(x.area, 4)}
            if thick.is_empty:
                pt = x.representative_point()
                slivers.append({**rec, "point25830": [pt.x, pt.y]})
            else:
                pt = thick.representative_point()
                overlaps.append({**rec, "point25830": [pt.x, pt.y]})

    # reference in the form independent_ambito.py consumes (own ray casting, own distance)
    amb = []
    for c in codes:
        polys = [[list(p.exterior.coords)] + [list(r.coords) for r in p.interiors] for p in ref[c].geoms]
        x0, y0, x1, y1 = ref[c].bounds
        amb.append({"code": c, "polys": polys, "box": (x0, y0, x1, y1)})

    # finite deterministic probes, built from the reference only
    probes = []
    def add(kind, owner, x, y):
        lon, lat = (round(v, 9) for v in to4326.transform(x, y))
        probes.append({"kind": kind, "owner": owner, "lon": lon, "lat": lat})
    for c in codes:
        for p in ref[c].geoms:
            q = p.representative_point(); add("part", c, q.x, q.y)
            for r in p.interiors:
                q = Polygon(r).representative_point(); add("hole", c, q.x, q.y)
            for r in [p.exterior, *p.interiors]:
                pts = list(r.coords)
                edges = sorted(zip(pts, pts[1:]), key=lambda e: (-math.dist(*e), e))[:4]
                for (ax, ay), (bx, by) in edges:
                    L = math.hypot(bx - ax, by - ay)
                    if L == 0:
                        continue
                    nx, ny, mx, my = -(by - ay) / L, (bx - ax) / L, (ax + bx) / 2, (ay + by) / 2
                    for d in (0.1, 1.0, 10.0):
                        for s in (1, -1):
                            add(f"edge{d:g}", c, mx + s * d * nx, my + s * d * ny)
        x0, y0, x1, y1 = ref[c].bounds
        for x, y in ((x0 - 25, y0 - 25), (x0 - 25, y1 + 25), (x1 + 25, y0 - 25), (x1 + 25, y1 + 25)):
            add("bbox", c, x, y)
    for o in overlaps + slivers:
        add("overlap", "+".join(o["pair"]), *o.pop("point25830"))
    for lon, lat in ((-4.03, 39.86), (-3.36, 40.48), (-3.70, 40.66), (-3.95, 40.30)):
        probes.append({"kind": "outside_municipality", "owner": None, "lon": lon, "lat": lat})

    def near(x, y, pad):
        return [m for m in amb if m["box"][0] - pad <= x <= m["box"][2] + pad and m["box"][1] - pad <= y <= m["box"][3] + pad]
    for p in probes:
        x, y = to25830.transform(p["lon"], p["lat"])
        p["ref"] = [m["code"] for m in near(x, y, 0) if fn["contains"](m, x, y)]
        p["band"] = any(fn["bdist"](m, x, y) <= TOL for m in near(x, y, TOL))

    # licences: independent_ambito.py, unchanged, on the reference geometry
    refdir = work / "ref"; refdir.mkdir()
    for f in ("madrid_urban_licences.json", "madrid_ambito_state.json", "madrid_ambito_building_licences.json"):
        shutil.copy(lens / f, refdir / f)
    (refdir / "madrid_ambitos.geojson").write_text(json.dumps({"type": "FeatureCollection", "features": [
        {"type": "Feature", "properties": {"ambito_code": c}, "geometry": shapely.geometry.mapping(move(ref[c], to4326))} for c in codes]}), encoding="utf-8")
    assign_path = work / "assign.json"
    run = subprocess.run([sys.executable, "-I", str(INDEPENDENT), str(refdir)], capture_output=True, text=True, check=True,
                         env={**os.environ, "SEFF_ASSIGN_OUT": str(assign_path)})
    ind = json.loads(run.stdout)
    if ind["n_entry_diffs"] > len(ind["entry_diffs"]):
        sys.exit("independent_ambito.py truncated entry_diffs: expected licence counts cannot be rebuilt")
    artifact = json.loads((lens / "madrid_ambito_building_licences.json").read_text(encoding="utf-8"))
    state = json.loads((lens / "madrid_ambito_state.json").read_text(encoding="utf-8"))
    published = lambda c: state["ambitos"].get(c, {}).get("development_state", {}).get("availability") == "PUBLISHED"
    expected = {k.split(":", 3)[-1]: (v["building_licences"], v["within_10m_of_boundary"]) for k, v in artifact["ambitos"].items()}
    for c, _, mine in ind["entry_diffs"]:
        if mine is None:
            expected.pop(c, None)
        else:
            expected[c] = tuple(mine)
    assign = json.loads(assign_path.read_text())
    by_code = {m["code"]: m for m in amb}
    licences_rows = json.loads((lens / "madrid_urban_licences.json").read_text(encoding="utf-8"))["records"]
    band10 = []
    for r in licences_rows:
        c = assign.get(r["id"])
        if c and published(c):
            d = fn["bdist"](by_code[c], *fn["utm"](r["lat"], r["lon"]))
            if PROX - TOL <= d <= PROX + TOL:
                band10.append([c, round(d, 3)])

    # effective MCP interface
    (work / "in.json").write_text(json.dumps({"probes": [{"lon": p["lon"], "lat": p["lat"]} for p in probes], "codes": codes}))
    subprocess.run([a.node, str(HERE / "gml_replay.mjs"), a.server, a.lens_root, str(work / "in.json"), str(work / "out.json")], check=True)
    mcp = json.loads((work / "out.json").read_text())
    for key, sent in (("points", probes), ("licences", codes)):
        if len(mcp[key]) != len(sent):
            sys.exit(f"MCP replay returned {len(mcp[key])} {key} for {len(sent)} queries")

    mismatch, ambiguous, tally = [], [], collections.Counter()
    for p, got in zip(probes, mcp["points"]):
        if p["band"]:
            tally["in_band_not_scored"] += 1
            continue
        tally[p["kind"]] += 1
        row = {"kind": p["kind"], "owner": p["owner"], "lon": p["lon"], "lat": p["lat"], "reference": p["ref"], "mcp": got}
        ok = got in p["ref"] if p["ref"] else got == "ABSTENTION:NO_EVIDENCE_FOR_SCOPE"
        if not ok:
            mismatch.append(row)
        elif len(p["ref"]) > 1:
            ambiguous.append(row)
    lic_diff = []
    for c, got in zip(codes, mcp["licences"]):
        if not published(c):
            want = ["ABSTENTION", "NO_EVIDENCE_FOR_SCOPE"]
        else:
            n, m = expected.get(c, (0, 0))
            want = ["COUNTED" if n else "ZERO_MATCHES", n, m]
        if got != want:
            lic_diff.append({"code": c, "reference": want, "mcp": got})
    group_keys = ("inside_published_ambito", "inside_not_published_ambito", "outside_all_ambitos")
    groups_ref = {k: ind["groups"].get(k, 0) for k in group_keys}
    groups_lens = {k: ind["lens_groups"][k] for k in group_keys}
    near10_ref, near10_lens = ind["inward_within_m"].get("10", 0), ind["lens_groups"]["inside_published_ambito_within_10m_of_boundary"]

    crit = {
        "1_codes_parts_holes_valid": not (census["only_reference"] or census["only_artifact"] or census["parts_or_holes_mismatch"] or census["holes_per_part_mismatch"] or census["invalid_reference"] or census["invalid_artifact"]) and len(ref) == 724,
        "2_hausdorff": not census["hausdorff_over_tolerance"],
        "3_points": not mismatch,
        "4_licences": not lic_diff and groups_ref == groups_lens and near10_ref == near10_lens,
    }
    result = {
        "server_version": mcp["serverVersion"], "server_commit": subprocess.run(["git", "-C", str(pathlib.Path(a.server).parent), "rev-parse", "HEAD"], capture_output=True, text=True, check=True).stdout.strip(), "lens_commit": mcp["lensCommit"],
        "gml_sha256_without_timestamp": sha(re.sub(rb'timeStamp="[^"]*"', b'timeStamp=""', pathlib.Path(a.gml).read_bytes())),
        "engines": {"gdal": pyogrio.__gdal_version_string__, "geos": shapely.geos_version_string, "proj": pyproj.proj_version_str},
        "criteria": crit, "census": census,
        "overlaps": {"edge_contacts": contacts, "slivers_within_tolerance": slivers, "real": overlaps},
        "points": {"probes": len(probes), "scored_by_kind": dict(sorted(tally.items())),
                   "mismatches": len(mismatch), "mismatch_codes": sorted({c for r in mismatch for c in r["reference"] + ([r["mcp"]] if not r["mcp"].startswith("ABSTENTION:") else [])}),
                   "mismatch_examples": mismatch[:15], "ambiguous": len(ambiguous), "ambiguous_examples": ambiguous[:15],
                   "probes_sha256": sha(json.dumps(probes, sort_keys=True).encode()), "answers_sha256": sha(json.dumps(mcp["points"]).encode())},
        "licences": {"codes_queried": len(codes), "published": sum(map(published, codes)), "mcp_diffs": len(lic_diff), "mcp_diff_rows": lic_diff[:40],
                     "groups_reference": groups_ref, "groups_lens": groups_lens, "within_10m_reference": near10_ref, "within_10m_lens": near10_lens,
                     "multi_hit_records": ind["multi_hits"], "records_9_95_to_10_05_m": sorted(band10)},
    }
    pathlib.Path(a.out).write_text(json.dumps(result, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    shutil.rmtree(work)
    print(json.dumps({"criteria": crit, "hausdorff": census["hausdorff_max_m"], "points": len(probes), "mismatches": len(mismatch), "ambiguous": len(ambiguous), "licence_diffs": len(lic_diff), "real_overlaps": len(overlaps)}))

main()
