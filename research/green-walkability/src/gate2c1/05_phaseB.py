import json, subprocess, shutil
from pathlib import Path
import numpy as np, pandas as pd, rasterio
from rasterio.windows import Window
ROOT = Path("evaluacion"); ENV = Path("/Users/soroushkarahrodi/Workspace/environments")
PY_DF, PY_SAM, PY_GEO = (ENV / "geoai-deepforest/.venv/bin/python", ENV / "geoai-sam3/.venv/bin/python", ENV / "sk-geoai/.venv/bin/python")
def run(cmd):
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True)
    if r.returncode: raise SystemExit(f"FAIL {cmd}\n{r.stderr[-1500:]}")
    return r.stdout
for n in ("U01", "B01", "P01"):
    d = ROOT / n; crop = d / f"{n}_crop_1508px.tif"
    (d / "df").mkdir(exist_ok=True)
    print(n, run([PY_DF, "-I", "scripts/02_deepforest.py", crop, d / "df"]).strip().splitlines()[-1], flush=True)
    boxes = pd.read_csv(d / "df" / "boxes_px.csv")
    with rasterio.open(crop) as s: tr = s.transform; prof = s.profile
    for ox, oy in [(0, 0), (500, 0), (0, 500), (500, 500)]:
        c = d / f"cell_{ox}_{oy}"; c.mkdir(exist_ok=True)
        with rasterio.open(crop) as s:
            data = s.read(window=Window(ox, oy, 1008, 1008)); wtr = s.window_transform(Window(ox, oy, 1008, 1008))
        wt = c / "window.tif"
        with rasterio.open(wt, "w", driver="GTiff", height=1008, width=1008, count=3, dtype="uint8", crs="EPSG:25830", transform=wtr, compress="deflate") as o: o.write(data)
        b = boxes.copy()
        for k in ("xmin", "xmax"): b[k] -= ox
        for k in ("ymin", "ymax"): b[k] -= oy
        b.to_csv(c / "boxes_px.csv", index=False)
        x0 = tr.c + (ox + 254) * .1; ytop = tr.f - (oy + 254) * .1
        cell = (x0, ytop - 50, x0 + 50, ytop)
        (c / "cell.json").write_text(json.dumps({"cell_bounds": cell, "origin_px": [ox, oy]}))
        run([PY_SAM, "-I", "scripts/03_sam3.py", wt, c / "boxes_px.csv", c, 254, 754])
        run([PY_GEO, "-I", "scripts/04_postprocess.py", wt, c, *cell])
        print(" ", c.name, json.loads((c / "qc_summary.json").read_text())["n_sam_masks"], "masks", flush=True)
