"""Method of Gate 2D.1/2D.2, unchanged: 1 m cells; DTM = TIN (LinearNDInterpolator) of class 2; HAG = Z - DTM; primary mask = cell with
>=1 class-5 point with HAG >= 3 m; closing = binary_closing 3x3 (ndimage). Unit of work = 100 x 100 m owned block + 25 m context (150 m window).
Additionally records observation support (no change to the mask): points per cell (any class except 7 noise) and DTM validity."""
import struct, subprocess, sys, json
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
from scipy.interpolate import LinearNDInterpolator
W = "/Applications/QGIS.app/Contents/MacOS/pdal_wrench"; DL = Path.home() / "Downloads"
TILES = {(440, 4475): DL / "PNOA_2024_MAD_440-4475_H30_NPC02.LAZ", (441, 4474): DL / "PNOA_2024_MAD_441-4474_H30_NPC02.LAZ", (441, 4475): DL / "PNOA_2024_MAD_441-4475_H30_NPC02.LAZ"}
DT = np.dtype([("x","<i4"),("y","<i4"),("z","<i4"),("i","<u2"),("ret","u1"),("fl","u1"),("cls","u1"),("ud","u1"),("sa","<i2"),("ps","<u2"),("t","<f8"),("r","<u2"),("g","<u2"),("bl","<u2"),("nir","<u2")])
def read_las(p):
    b = open(p, "rb").read(); off, = struct.unpack("<I", b[96:100]); n, = struct.unpack("<Q", b[247:255]); sc = struct.unpack("<3d", b[131:155]); of = struct.unpack("<3d", b[155:179])
    d = np.frombuffer(b[off:off + 38 * n], dtype=DT)
    return {k: d[k] for k in d.dtype.names} | {"X": d["x"] * sc[0] + of[0], "Y": d["y"] * sc[1] + of[1], "Z": d["z"] * sc[2] + of[2]}
def block(e0, n0, out, pad=25, size=100):
    """e0,n0 = lower-left corner (integer metres) of the owned block."""
    out = Path(out); out.mkdir(parents=True, exist_ok=True); X0, Y1 = e0 - pad, n0 + size + pad; N = size + 2 * pad
    bx = (X0 - .4, X0 + N + .4, Y1 - N - .4, Y1 + .4); parts = []; tiles = {}
    for (te, tn), f in TILES.items():
        if not (te * 1000 < bx[1] and (te + 1) * 1000 > bx[0] and (tn - 1) * 1000 < bx[3] and tn * 1000 > bx[2]): continue
        las = out / f"w_{te}_{tn}.las"
        subprocess.run([W, "translate", f"--input={f}", f"--output={las}", f"--bounds=([{bx[0]},{bx[1]}],[{bx[2]},{bx[3]}])"], check=True, capture_output=True)
        a = read_las(las); las.unlink()
        if len(a["X"]): parts.append(a); tiles[f"{te}_{tn}"] = int(len(a["X"]))
    r = {"e0": e0, "n0": n0, "tiles_used": tiles}
    if not parts:
        z = np.zeros((size, size), bool); np.savez_compressed(out / "block.npz", orig=z, closed=z, npts=np.zeros((size, size), np.int32), dtm_ok=z, e0=e0, n0=n0); r["n_points"] = 0; return r
    P = {k: np.concatenate([p[k] for p in parts]) for k in parts[0]}; x, y, z, cls, t = P["X"], P["Y"], P["Z"], P["cls"], P["t"]
    r["n_points"] = int(len(x)); r["class_hist"] = {int(k): int(v) for k, v in zip(*np.unique(cls, return_counts=True))}
    d = (np.datetime64("1980-01-06") + ((t + 1e9) // 86400).astype("timedelta64[D]")).astype(str); ud, uc = np.unique(d, return_counts=True); r["dates"] = {str(a): int(b) for a, b in zip(ud, uc)}
    g = cls == 2; r["n_ground"] = int(g.sum())
    xc = X0 + .5 + np.arange(N); yc = Y1 - .5 - np.arange(N); XX, YY = np.meshgrid(xc, yc)
    if g.sum() >= 3: dtm = LinearNDInterpolator(np.c_[x[g], y[g]], z[g])(XX, YY)
    else: dtm = np.full((N, N), np.nan)
    ci = np.floor(np.clip(x - X0, 0, N - 1e-6)).astype(int); ri = np.floor(np.clip(Y1 - y, 0, N - 1e-6)).astype(int)
    hag = z - dtm[ri, ci]; sel = (cls == 5) & (hag >= 3)          # NaN HAG -> False (cannot be asserted as high vegetation)
    cnt = np.zeros((N, N), int); np.add.at(cnt, (ri[sel], ci[sel]), 1)
    orig = cnt >= 1; closed = ndi.binary_closing(orig, structure=np.ones((3, 3), bool))
    npts = np.zeros((N, N), int); np.add.at(npts, (ri[cls != 7], ci[cls != 7]), 1)
    s = slice(pad, N - pad); r["class5_hag_nan"] = int((((cls == 5)) & np.isnan(hag)).sum())
    np.savez_compressed(out / "block.npz", orig=orig[s, s], closed=closed[s, s], npts=npts[s, s].astype(np.int32), dtm_ok=np.isfinite(dtm)[s, s], e0=e0, n0=n0)
    (out / "meta.json").write_text(json.dumps(r, default=float)); return r
if __name__ == "__main__":
    print(block(int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]))
