"""Gate 2D.2 step 1 (no reference opened). Same method as Gate 2D.1 (1 m cells, TIN DTM of class 2, HAG=Z-DTM, primary
mask >=1 class-5 point with HAG>=3 m, closing 3x3), applied to each parcel with a window = parcel +/-25 m (150 m) so DTM,
closing and tile joins have context. Masks (original, closed) are written and hashed; evaluation is a separate script."""
import json, struct, subprocess, sys, hashlib, datetime as dt
from pathlib import Path
import numpy as np, rasterio
from rasterio.transform import from_origin
from scipy import ndimage as ndi
from scipy.interpolate import LinearNDInterpolator
W = "/Applications/QGIS.app/Contents/MacOS/pdal_wrench"; DL = Path.home() / "Downloads"
TILES = {(440, 4475): DL / "PNOA_2024_MAD_440-4475_H30_NPC02.LAZ", (441, 4474): DL / "PNOA_2024_MAD_441-4474_H30_NPC02.LAZ", (441, 4475): DL / "PNOA_2024_MAD_441-4475_H30_NPC02.LAZ"}
ZONES = {"CAL": (441720, 4474505, 441770, 4474555, 25), "U01": (440900, 4474330, 441000, 4474430, 25), "B01": (441300, 4473700, 441400, 4473800, 25), "P01": (441780, 4474480, 441880, 4474580, 25)}
DT = np.dtype([("x","<i4"),("y","<i4"),("z","<i4"),("i","<u2"),("ret","u1"),("fl","u1"),("cls","u1"),("ud","u1"),("sa","<i2"),("ps","<u2"),("t","<f8"),("r","<u2"),("g","<u2"),("bl","<u2"),("nir","<u2")])
def read_las(p):
    b = open(p, "rb").read(); off, = struct.unpack("<I", b[96:100]); n, = struct.unpack("<Q", b[247:255]); ge, = struct.unpack("<H", b[6:8])
    sc = struct.unpack("<3d", b[131:155]); of = struct.unpack("<3d", b[155:179]); assert ge & 1
    d = np.frombuffer(b[off:off + 38 * n], dtype=DT)
    return {k: d[k] for k in d.dtype.names} | {"X": d["x"] * sc[0] + of[0], "Y": d["y"] * sc[1] + of[1], "Z": d["z"] * sc[2] + of[2]}
def day(t): return (np.datetime64("1980-01-06") + ((t + 1e9) // 86400).astype("timedelta64[D]")).astype(str)
def process(name):
    x0, y0, x1, y1, pad = ZONES[name]; X0, Y1 = x0 - pad, y1 + pad; N = int(x1 - x0 + 2 * pad)
    bx = (X0 - .4, X0 + N + .4, Y1 - N - .4, Y1 + .4); out = Path("run2") / name; out.mkdir(parents=True, exist_ok=True)
    parts, per_tile = [], {}
    for (te, tn), f in TILES.items():
        if not (te * 1000 < bx[1] and (te + 1) * 1000 > bx[0] and (tn - 1) * 1000 < bx[3] and tn * 1000 > bx[2]): continue
        las = out / f"win_{te}_{tn}.las"
        subprocess.run([W, "translate", f"--input={f}", f"--output={las}", f"--bounds=([{bx[0]},{bx[1]}],[{bx[2]},{bx[3]}])"], check=True, capture_output=True)
        a = read_las(las); per_tile[f"{te}_{tn}"] = int(len(a["X"])); parts.append(a)
    P = {k: np.concatenate([p[k] for p in parts]) for k in parts[0]}
    x, y, z, cls, t = P["X"], P["Y"], P["Z"], P["cls"], P["t"]; nr = P["ret"] >> 4
    xyz = np.c_[np.round(x, 3), np.round(y, 3), np.round(z, 3)]
    res = {"zone": name, "window_E": [X0, X0 + N], "window_N": [Y1 - N, Y1], "tiles_used": per_tile, "n_points": int(len(x)),
           "density_pts_m2": len(x) / (N + .8) ** 2, "duplicate_xyz_points": int(len(xyz) - len(np.unique(xyz, axis=0))),
           "class_hist": {int(k): int(v) for k, v in zip(*np.unique(cls, return_counts=True))}, "overlap_flag_points": int(((P["fl"] >> 3) & 1).sum()),
           "point_source_ids": int(np.unique(P["ps"]).size)}
    dd = day(t); ud, uc = np.unique(dd, return_counts=True); res["capture_dates_utc_approx"] = {str(a): int(b) for a, b in zip(ud, uc)}
    res["gps_seconds_span"] = float(t.max() - t.min())
    g = cls == 2; xc = X0 + .5 + np.arange(N); yc = Y1 - .5 - np.arange(N); XX, YY = np.meshgrid(xc, yc)
    dtm = LinearNDInterpolator(np.c_[x[g], y[g]], z[g])(XX, YY)
    ci = np.floor(np.clip(x - X0, 0, N - 1e-6)).astype(int); ri = np.floor(np.clip(Y1 - y, 0, N - 1e-6)).astype(int)
    hag = z - dtm[ri, ci]; v5 = cls == 5
    inP = np.zeros((N, N), bool); inP[pad:N - pad, pad:N - pad] = True
    res["dtm"] = {"ground_density_pts_m2": float(g.sum() / (N + .8) ** 2), "nan_cells_window": int(np.isnan(dtm).sum()), "nan_cells_parcel": int(np.isnan(dtm[inP]).sum())}
    res["class5"] = {"n": int(v5.sum()), "frac_hag_ge_2.5": float(np.nanmean(hag[v5] >= 2.5)), "frac_hag_ge_3": float(np.nanmean(hag[v5] >= 3)), "hag_nan": int(np.isnan(hag[v5]).sum())}
    nd = lambda m: (P["nir"][m].astype(float) - P["r"][m]) / np.maximum(P["nir"][m].astype(float) + P["r"][m], 1)
    res["ndvi_median_by_class"] = {int(k): float(np.median(nd(cls == k))) for k in (2, 3, 4, 5, 6) if (cls == k).any()}
    sel = v5 & (hag >= 3); cnt = np.zeros((N, N), int); np.add.at(cnt, (ri[sel], ci[sel]), 1)
    orig = cnt >= 1; closed = ndi.binary_closing(orig, structure=np.ones((3, 3), bool)); added = closed & ~orig
    c6 = np.zeros((N, N), int); np.add.at(c6, (ri[cls == 6], ci[cls == 6]), 1)
    s = lambda m: float(m[inP].sum())
    res["mask"] = {"parcel_area_m2": float(inP.sum()), "original_m2": s(orig), "original_frac": s(orig) / inP.sum(), "closed_m2": s(closed), "closed_frac": s(closed) / inP.sum(),
                   "added_by_closing_m2": s(added), "added_rel_to_original": s(added) / max(s(orig), 1), "removed_by_closing_m2": float((orig & ~closed)[inP].sum()),
                   "components_original": int(ndi.label(orig & inP)[1]), "components_closed": int(ndi.label(closed & inP)[1]),
                   "occupied_cells_with_single_point": int((cnt == 1)[inP & orig].sum()), "cells_with_class6_m2": s(c6 > 0), "cells_class5_and_class6_m2": float((orig & (c6 > 0))[inP].sum())}
    # tile-boundary check (only zones crossing a 1 km line)
    bnd = {}
    for kx in range(int(np.ceil(X0 / 1000)), int(np.floor((X0 + N) / 1000)) + 1):
        e = kx * 1000
        if X0 < e < X0 + N:
            L = (x >= e - 5) & (x < e); R = (x >= e) & (x < e + 5)
            bnd[f"E={e}"] = {"pts_per_m2_5m_left": float(L.sum() / (5 * N)), "pts_per_m2_5m_right": float(R.sum() / (5 * N)),
                             "ground_per_m2_left": float((L & g).sum() / (5 * N)), "ground_per_m2_right": float((R & g).sum() / (5 * N)),
                             "class5_frac_left": float((L & v5).sum() / max(L.sum(), 1)), "class5_frac_right": float((R & v5).sum() / max(R.sum(), 1)),
                             "dates_left": sorted(set(dd[L])), "dates_right": sorted(set(dd[R]))}
    for ky in range(int(np.ceil((Y1 - N) / 1000)), int(np.floor(Y1 / 1000)) + 1):
        n_ = ky * 1000
        if Y1 - N < n_ < Y1: bnd[f"N={n_}"] = "boundary inside window (unexpected)"
    res["tile_boundary_checks"] = bnd or "window inside a single tile"
    prof = dict(driver="GTiff", height=N, width=N, count=1, dtype="uint8", crs="EPSG:25830", transform=from_origin(X0, Y1, 1, 1), compress="deflate")
    for nm, m in (("original", orig), ("cerrada", closed)):
        with rasterio.open(out / f"{name}_mascara_{nm}.tif", "w", **prof) as o: o.write(m.astype("uint8")[None])
    np.savez_compressed(out / "celdas_aux.npz", cnt=cnt, c6=c6, dtm=dtm, X0=X0, Y1=Y1)
    # per-cell max HAG of any vegetation point (3,4,5) for later descriptive diagnosis of omissions
    vm = np.isin(cls, (3, 4, 5)) & ~np.isnan(hag); mh = np.full((N, N), np.nan)
    np.fmax.at(mh, (ri[vm], ci[vm]), hag[vm]); np.save(out / "maxhag_veg.npy", mh)
    (out / "resultados.json").write_text(json.dumps(res, indent=1, default=float))
    return res
if __name__ == "__main__":
    names = sys.argv[1:]
    for n in names:
        r = process(n); print(n, r["tiles_used"], r["n_points"], r["capture_dates_utc_approx"], r["mask"]["original_frac"], r["mask"]["closed_frac"], flush=True)
