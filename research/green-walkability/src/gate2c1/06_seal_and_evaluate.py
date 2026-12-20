"""1) merge cell unions into one canopy mask per parcel, write + SHA-256 (sealed BEFORE the reference is opened).
2) evaluate point-in-mask against the frozen reference (copa vs no_copa only). Read-only; no parameter is touched.
Pre-declared operationalisation of 'fallo grave': a parcel with sensitivity < 0.50 or precision < 0.50 (with >=1 positive/predicted)."""
import hashlib, json
from pathlib import Path
import numpy as np, rasterio, geopandas as gpd, pandas as pd
ROOT = Path("evaluacion"); REF = Path("/Users/soroushkarahrodi/processing/referencia_manual_canopy_2b.gpkg")
seal = {}
for n in ("U01", "B01", "P01"):
    d = ROOT / n
    with rasterio.open(d / f"{n}_crop_1508px.tif") as s: prof = s.profile; H, W = s.height, s.width
    m = np.zeros((H, W), bool)
    for ox, oy in [(0, 0), (500, 0), (0, 500), (500, 500)]:
        with rasterio.open(d / f"cell_{ox}_{oy}" / "cobertura_union.tif") as u: m[oy:oy + 1008, ox:ox + 1008] |= u.read(1).astype(bool)
    out = d / f"{n}_cobertura_arborea.tif"
    prof.update(count=1, dtype="uint8", compress="deflate", photometric=None)
    with rasterio.open(out, "w", **prof) as o: o.write(m.astype("uint8")[None])
    seal[n] = hashlib.sha256(out.read_bytes()).hexdigest()
(ROOT / "SELLO_mascaras_SHA256.json").write_text(json.dumps(seal, indent=1))
print("sealed", seal)
import pyogrio
print(pyogrio.list_layers(REF))
ref = gpd.read_file(REF, layer="referencia_canopy_2b") if "referencia_canopy_2b" in pyogrio.list_layers(REF)[:, 0] else gpd.read_file(REF)
print(ref.crs.to_epsg(), len(ref), ref.ref_canopy.value_counts(dropna=False).to_dict())
rows = []
for r in ref.itertuples():
    n = r.id_zona
    with rasterio.open(ROOT / n / f"{n}_cobertura_arborea.tif") as s:
        v = next(s.sample([(r.geometry.x, r.geometry.y)]))[0]
    rows.append({"ref_id": r.ref_id, "id_zona": n, "ref": r.ref_canopy, "pred_canopy": int(v)})
df = pd.DataFrame(rows); df.to_csv(ROOT / "puntos_prediccion.csv", index=False)
def metrics(d):
    t = d[d.ref.isin(["copa", "no_copa"])]
    tp = int(((t.ref == "copa") & (t.pred_canopy == 1)).sum()); fn = int(((t.ref == "copa") & (t.pred_canopy == 0)).sum())
    fp = int(((t.ref == "no_copa") & (t.pred_canopy == 1)).sum()); tn = int(((t.ref == "no_copa") & (t.pred_canopy == 0)).sum())
    sv = lambda a, b: a / b if b else None
    sens, spec, prec = sv(tp, tp + fn), sv(tn, tn + fp), sv(tp, tp + fp)
    f1 = sv(2 * prec * sens, prec + sens) if prec is not None and sens is not None and (prec + sens) else None
    ba = (sens + spec) / 2 if sens is not None and spec is not None else None
    return {"n": len(t), "TP": tp, "FN": fn, "FP": fp, "TN": tn, "precision": prec, "sensibilidad": sens, "especificidad": spec, "F1": f1, "exactitud_equilibrada": ba}
res = {"total": metrics(df), **{n: metrics(df[df.id_zona == n]) for n in ("U01", "B01", "P01")},
       "excluidos": df[~df.ref.isin(["copa", "no_copa"])].ref.fillna("NULL").value_counts().to_dict()}
(ROOT / "metricas_gate2c1.json").write_text(json.dumps(res, indent=1))
print(json.dumps(res, indent=1))
