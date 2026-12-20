"""Fetch a native-10cm orthophoto window from the Madrid WMS using the verified Lavapies method:
request 2x resolution, keep one pixel per 2x2 block (checked constant), write RGB GeoTIFF + provenance."""
import hashlib, io, json, sys, urllib.request
from datetime import datetime, timezone
from pathlib import Path
import numpy as np, rasterio
from PIL import Image
from rasterio.transform import from_origin

out_dir, name = Path(sys.argv[1]), sys.argv[2]
x0, y0, x1, y1 = map(float, sys.argv[3:7])
GSD = 0.1
w = round((x1 - x0) / GSD); h = round((y1 - y0) / GSD)
assert abs(w * GSD - (x1 - x0)) < 1e-6 and abs(h * GSD - (y1 - y0)) < 1e-6
url = ("https://servpub.madrid.es/georaster/ORTOFOTOS_COMPLETAS/ORTO_2025_10_20/ows?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap"
       f"&LAYERS=ORTO_2025_10_20&STYLES=&CRS=EPSG%3A25830&TRANSPARENT=TRUE&FORMAT=image%2Fpng&WIDTH={2*w}&HEIGHT={2*h}"
       f"&BBOX={x0!r},{y0!r},{x1!r},{y1!r}")
raw = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "gis-research-client"}), timeout=120).read()
im = Image.open(io.BytesIO(raw)); assert im.size == (2*w, 2*h), im.size
a = np.asarray(im.convert("RGBA"))
alpha_min = int(a[..., 3].min())
rgb = a[..., :3]
blocks = rgb.reshape(h, 2, w, 2, 3)
nonconst = int((blocks.max(axis=(1, 3)) != blocks.min(axis=(1, 3))).any(axis=-1).sum())
img = rgb[::2, ::2]
tif = out_dir / f"{name}.tif"
with rasterio.open(tif, "w", driver="GTiff", height=h, width=w, count=3, dtype="uint8", crs="EPSG:25830",
                   transform=from_origin(x0, y1, GSD, GSD), photometric="RGB", compress="deflate") as d:
    d.write(np.moveaxis(img, 2, 0))
prov = {"file": tif.name, "sha256": hashlib.sha256(tif.read_bytes()).hexdigest(),
        "response_sha256": hashlib.sha256(raw).hexdigest(), "request_url": url,
        "retrieved_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"), "crs": "EPSG:25830",
        "bounds": [x0, y0, x1, y1], "size_px": [w, h], "gsd_m": GSD, "alpha_min": alpha_min,
        "nonconstant_2x2_blocks": nonconst, "method": "WMS at 2x size, one pixel per 2x2 block, no interpolation",
        "attribution": "Origen de los datos: Ayuntamiento de Madrid (CC BY 4.0)", "flight_window": ["2025-09-11", "2025-10-15"]}
(out_dir / f"{name}_provenance.json").write_text(json.dumps(prov, indent=1))
print(json.dumps({k: prov[k] for k in ("sha256", "size_px", "alpha_min", "nonconstant_2x2_blocks")}))
