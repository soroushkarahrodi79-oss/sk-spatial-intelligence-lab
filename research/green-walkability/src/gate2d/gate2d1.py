"""Gate 2D.1 - calibration parcel. Fixed a priori: 1 m cells; DTM = TIN of class 2; HAG = Z - DTM;
primary mask = cell with >=1 class-5 point with HAG >= 3 m; closing = 3x3 binary closing (reported separately).
No parameter is tuned. Descriptive comparison with SAM3 union only (no reference exists for this parcel)."""
import json, struct, datetime as dt
from pathlib import Path
import numpy as np, rasterio
from rasterio.transform import from_origin
from scipy import ndimage as ndi
from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator
from scipy.spatial import cKDTree
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
R = Path("run"); X0, Y1, N = 441695.0, 4474580.0, 100        # grid: E441695-441795, N4474480-4474580
P = (441720.0, 4474505.0, 441770.0, 4474555.0)
b = open(R / "win.las", "rb").read()
off, = struct.unpack("<I", b[96:100]); n, = struct.unpack("<Q", b[247:255]); ge, = struct.unpack("<H", b[6:8])
sc = struct.unpack("<3d", b[131:155]); of = struct.unpack("<3d", b[155:179])
d = np.frombuffer(b[off:off + 38 * n], dtype=np.dtype([("x","<i4"),("y","<i4"),("z","<i4"),("i","<u2"),("ret","u1"),("fl","u1"),("cls","u1"),("ud","u1"),("sa","<i2"),("ps","<u2"),("t","<f8"),("r","<u2"),("g","<u2"),("bl","<u2"),("nir","<u2")]))
x = d["x"] * sc[0] + of[0]; y = d["y"] * sc[1] + of[1]; z = d["z"] * sc[2] + of[2]
cls = d["cls"]; rn = d["ret"] & 15; nr = d["ret"] >> 4
res = {"n_points_window": int(n), "window_area_m2": 100.8 * 100.8, "density_pts_m2": n / (100.8 * 100.8),
       "x_range": [x.min(), x.max()], "y_range": [y.min(), y.max()], "z_range": [z.min(), z.max()],
       "class_hist": {int(k): int(v) for k, v in zip(*np.unique(cls, return_counts=True))}}
# GPS time: bit0 of global encoding = 1 -> Adjusted Standard GPS Time (s since 1980-01-06 minus 1e9)
t = d["t"]; epoch = dt.datetime(1980, 1, 6)
conv = (lambda s: epoch + dt.timedelta(seconds=float(s) + (1e9 if ge & 1 else 0)))
res["gps_time"] = {"global_encoding_bit0_adjusted": bool(ge & 1), "min": conv(t.min()).isoformat(), "max": conv(t.max()).isoformat(),
                   "dates_present_utc_approx": sorted({conv(v).date().isoformat() for v in np.unique(np.round(t, -3))}),
                   "n_point_source_ids": int(np.unique(d["ps"]).size)}
res["overlap_flag_points"] = int(((d["fl"] >> 3) & 1).sum())
# DTM from class 2 (TIN, 1 m cell centres); outside hull -> NaN (reported), no extrapolation
g = cls == 2
xc = X0 + 0.5 + np.arange(N); yc = Y1 - 0.5 - np.arange(N); XX, YY = np.meshgrid(xc, yc)
dtm = LinearNDInterpolator(np.c_[x[g], y[g]], z[g])(XX, YY)
inP = np.zeros((N, N), bool); inP[25:75, 25:75] = True     # 441720-441770 / 4474505-4474555 (rows from the north edge)
assert abs(X0 + 25 - P[0]) < 1e-9 and abs(Y1 - 25 - P[3]) < 1e-9
res["dtm"] = {"ground_points": int(g.sum()), "ground_density_pts_m2": float(g.sum() / (100.8 ** 2)), "nan_cells_window": int(np.isnan(dtm).sum()),
              "nan_cells_parcel": int(np.isnan(dtm[inP]).sum()), "min_max": [float(np.nanmin(dtm)), float(np.nanmax(dtm))]}
# nearest-ground distance for cells under canopy (how far the DTM is interpolated)
gt = cKDTree(np.c_[x[g], y[g]])
ci = np.floor(np.clip(x - X0, 0, N - 1e-6)).astype(int); ri = np.floor(np.clip(Y1 - y, 0, N - 1e-6)).astype(int)
hag = z - dtm[ri, ci]
v5 = cls == 5
res["class5"] = {"n": int(v5.sum()), "hag_nan": int(np.isnan(hag[v5]).sum()), "hag_pctl_5_50_95": [float(q) for q in np.nanpercentile(hag[v5], [5, 50, 95])],
                 "frac_hag_ge_2.5": float(np.nanmean(hag[v5] >= 2.5)), "frac_hag_ge_3": float(np.nanmean(hag[v5] >= 3)),
                 "frac_multi_return": float((nr[v5] > 1).mean())}
for k in (3, 4):
    m = cls == k; res[f"class{k}"] = {"n": int(m.sum()), "hag_median": float(np.nanmedian(hag[m])) if m.any() else None}
nd = lambda m: (d["nir"][m].astype(float) - d["r"][m]) / np.maximum(d["nir"][m].astype(float) + d["r"][m], 1)
res["ndvi_median_by_class"] = {int(k): float(np.median(nd(cls == k))) for k in (2, 3, 4, 5, 6) if (cls == k).any()}
res["ndvi_class5_frac_gt_0.2"] = float((nd(v5) > 0.2).mean())
# primary mask
sel = v5 & (hag >= 3)
cnt = np.zeros((N, N), int); np.add.at(cnt, (ri[sel], ci[sel]), 1)
orig = cnt >= 1
closed = ndi.binary_closing(orig, structure=np.ones((3, 3), bool))     # computed on the whole window; only the parcel is evaluated
added = closed & ~orig
c6 = np.zeros((N, N), int); np.add.at(c6, (ri[cls == 6], ci[cls == 6]), 1)
a = lambda m: float(m[inP].sum())                                       # 1 m cells = m2
lab = lambda m: int(ndi.label(m)[1])
res["mask"] = {"parcel_area_m2": float(inP.sum()),
    "original_m2": a(orig), "original_frac": a(orig) / inP.sum(), "closed_m2": a(closed), "closed_frac": a(closed) / inP.sum(),
    "added_by_closing_m2": a(added), "added_rel_to_original": a(added) / a(orig), "removed_by_closing_m2": float((orig & ~closed)[inP].sum()),
    "components_original": lab(orig & inP), "components_closed": lab(closed & inP),
    "cells_with_ge1_class5_but_hag_lt3_m2": float(((np.bincount(ri[v5 & ~(hag >= 3)] * N + ci[v5 & ~(hag >= 3)], minlength=N * N).reshape(N, N) > 0) & ~orig)[inP].sum()),
    "cells_class5_and_class6_m2": float((orig & (c6 > 0))[inP].sum()),
    "cells_with_class6_m2": float((c6 > 0)[inP].sum()), "cells_with_orig_cnt_eq1_m2": float((cnt == 1)[inP & orig].sum()),
    "orig_points_per_occupied_cell_median": float(np.median(cnt[orig & inP]))}
# descriptive comparison with SAM3 union (0.1 m -> 1 m by majority)
with rasterio.open("../gate2c1/calibracion/run/cobertura_union.tif") as s:
    u = s.read(1).astype(float); tr = s.transform
assert abs(tr.c - 441694.6) < 1e-6 and abs(tr.f - 4474580.4) < 1e-6
c0 = int(round((X0 - tr.c) / .1)); r0 = int(round((tr.f - Y1) / .1))
sam = u[r0:r0 + 1000, c0:c0 + 1000].reshape(100, 10, 100, 10).mean(axis=(1, 3)) >= .5
def cmp(m):
    A = m & inP; B = sam & inP
    return {"both_m2": float((A & B).sum()), "lidar_only_m2": float((A & ~B).sum()), "sam_only_m2": float((~A & B).sum()), "neither_m2": float((~A & ~B & inP).sum()),
            "sam_m2": float(B.sum()), "agreement_frac": float(((A == B)[inP]).mean()), "overlap_over_union": float((A & B).sum() / (A | B).sum())}
res["vs_sam3_descriptive_NOT_accuracy"] = {"original": cmp(orig), "closed": cmp(closed)}
(R / "gate2d1_resultados.json").write_text(json.dumps(res, indent=1, default=float))
# rasters
def wr(name, arr, dtype):
    with rasterio.open(R / name, "w", driver="GTiff", height=N, width=N, count=1, dtype=dtype, crs="EPSG:25830", transform=from_origin(X0, Y1, 1, 1), compress="deflate") as o: o.write(arr.astype(dtype)[None])
wr("mascara_original.tif", orig, "uint8"); wr("mascara_cerrada.tif", closed, "uint8"); wr("celdas_anadidas_cierre.tif", added, "uint8")
wr("dtm_1m.tif", np.where(np.isnan(dtm), -9999, dtm), "float32"); wr("n_puntos_clase5_hag3.tif", cnt, "int32")
# figure over the 2025 orthophoto
with rasterio.open("../gate2c1/calibracion/calib_441694.6_4474479.6_1008px.tif") as s: img = np.moveaxis(s.read(), 0, 2); T = s.transform
ext = (T.c, T.c + 100.8, T.f - 100.8, T.f); e1 = (X0, X0 + N, Y1 - N, Y1)
fig, ax = plt.subplots(1, 2, figsize=(16, 8))
for a_, m, ttl in ((ax[0], orig, "original (>=1 pto clase 5, HAG>=3 m)"), (ax[1], closed, "tras cierre 3x3 (azul = celdas añadidas)")):
    a_.imshow(img, extent=ext); o = np.zeros((N, N, 4)); o[m] = [1, 0, 1, .4]
    if m is closed: o[added] = [0, .4, 1, .6]
    a_.imshow(o, extent=e1); a_.plot([P[0], P[2], P[2], P[0], P[0]], [P[1], P[1], P[3], P[3], P[1]], "c-", lw=1.5)
    a_.set_xlim(P[0] - 3, P[2] + 3); a_.set_ylim(P[1] - 3, P[3] + 3); a_.set_title(ttl)
fig.savefig(R / "overlay_lidar_mascaras.png", dpi=100, bbox_inches="tight")
print(json.dumps(res, indent=1, default=float))
