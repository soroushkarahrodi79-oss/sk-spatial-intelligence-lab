"""Gate 2D.2 step 2: verifies the seal, then evaluates point-in-mask vs the frozen reference (copa / no_copa only).
Primary = closed mask (declared before evaluation); original = sensitivity analysis. Nothing is tuned.
Criteria (as Gate 2C.1): sensitivity>=0.75, precision>=0.75, balanced accuracy>=0.80, and no 'severe failure'
(a parcel with sensitivity<0.50 or precision<0.50)."""
import hashlib, json
from pathlib import Path
import numpy as np, pandas as pd, geopandas as gpd, rasterio
R = Path("run2"); seal = json.loads((R / "SELLO_6_mascaras_SHA256.json").read_text())
for f, h in seal.items():
    if f.startswith("_"): continue
    assert hashlib.sha256((R / f).read_bytes()).hexdigest() == h, f
print("seal verified")
ref = gpd.read_file("/Users/soroushkarahrodi/processing/referencia_manual_canopy_2b.gpkg", layer="referencia_manual_canopy_2b")
rows = []
for r in ref.itertuples():
    z = r.id_zona; aux = np.load(R / z / "celdas_aux.npz"); X0, Y1 = float(aux["X0"]), float(aux["Y1"]); mh = np.load(R / z / "maxhag_veg.npy")
    c = int(np.floor(r.geometry.x - X0)); w = int(np.floor(Y1 - r.geometry.y)); row = {"ref_id": r.ref_id, "id_zona": z, "ref": r.ref_canopy}
    for v in ("original", "cerrada"):
        with rasterio.open(R / z / f"{z}_mascara_{v}.tif") as s: m = s.read(1)
        row[v] = int(m[w, c])
        yy, xx = np.nonzero(m); row[f"dist_{v}_m"] = float(np.sqrt(((yy - w) ** 2 + (xx - c) ** 2).min())) if len(yy) else np.nan
    row.update({"cnt_class5_hag3": int(aux["cnt"][w, c]), "n_class6": int(aux["c6"][w, c]), "maxhag_veg_cell": None if np.isnan(mh[w, c]) else float(mh[w, c])})
    rows.append(row)
df = pd.DataFrame(rows); df.to_csv(R / "puntos_prediccion_lidar.csv", index=False)
def metrics(d, col):
    t = d[d.ref.isin(["copa", "no_copa"])]; p = t[col] == 1
    tp = int(((t.ref == "copa") & p).sum()); fn = int(((t.ref == "copa") & ~p).sum()); fp = int(((t.ref == "no_copa") & p).sum()); tn = int(((t.ref == "no_copa") & ~p).sum())
    q = lambda a, b: a / b if b else None
    sens, spec, prec = q(tp, tp + fn), q(tn, tn + fp), q(tp, tp + fp)
    f1 = q(2 * prec * sens, prec + sens) if prec is not None and sens is not None else None
    return {"n": len(t), "TP": tp, "FN": fn, "FP": fp, "TN": tn, "precision": prec, "sensibilidad": sens, "especificidad": spec, "F1": f1, "exactitud_equilibrada": (sens + spec) / 2}
out = {}
for col, lab in (("cerrada", "PRINCIPAL_cerrada"), ("original", "sensibilidad_original")):
    m = {"total": metrics(df, col), **{z: metrics(df[df.id_zona == z], col) for z in ("U01", "B01", "P01")}}
    T = m["total"]; sev = [z for z in ("U01", "B01", "P01") if m[z]["sensibilidad"] < .5 or m[z]["precision"] < .5]
    m["criterios"] = {"sens>=0.75": T["sensibilidad"] >= .75, "prec>=0.75": T["precision"] >= .75, "BA>=0.80": T["exactitud_equilibrada"] >= .80, "parcelas_con_fallo_grave": sev,
                      "GO_condicionado": bool(T["sensibilidad"] >= .75 and T["precision"] >= .75 and T["exactitud_equilibrada"] >= .80 and not sev)}
    out[lab] = m
# descriptive: where errors come from (no parameter touched)
t = df[df.ref.isin(["copa", "no_copa"])]
fn = t[(t.ref == "copa") & (t.cerrada == 0)]; fp = t[(t.ref == "no_copa") & (t.cerrada == 1)]
out["diagnostico_descriptivo"] = {
    "FN_cerrada": {"n": len(fn), "por_zona": fn.id_zona.value_counts().to_dict(), "dist_a_mascara_m": fn.dist_cerrada_m.describe().round(2).to_dict(),
                   "a_<=1m": int((fn.dist_cerrada_m <= 1.0).sum()), "a_<=2m": int((fn.dist_cerrada_m <= 2.0).sum()), "a_>5m": int((fn.dist_cerrada_m > 5).sum()),
                   "celda_con_veg_baja_o_media_(maxHAG<3)": int(((fn.maxhag_veg_cell < 3)).sum()), "celda_sin_ningun_punto_veg": int(fn.maxhag_veg_cell.isna().sum()),
                   "celda_con_clase6": int((fn.n_class6 > 0).sum())},
    "FP_cerrada": {"n": len(fp), "ids": fp.ref_id.tolist(), "zona": fp.id_zona.tolist(), "n_class6_en_celda": fp.n_class6.tolist(), "cnt_class5": fp.cnt_class5_hag3.tolist(), "dist_orig_m": fp.dist_original_m.round(1).tolist()},
    "efecto_cierre_en_puntos": {"cambian_0_a_1": int(((t.original == 0) & (t.cerrada == 1)).sum()), "de_los_cuales_copa": int(((t.original == 0) & (t.cerrada == 1) & (t.ref == "copa")).sum()),
                                "de_los_cuales_no_copa": int(((t.original == 0) & (t.cerrada == 1) & (t.ref == "no_copa")).sum())}}
(R / "metricas_gate2d2.json").write_text(json.dumps(out, indent=1, default=float)); print(json.dumps(out, indent=1, default=float))
