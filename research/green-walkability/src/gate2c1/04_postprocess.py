import json, sys
from pathlib import Path
import numpy as np, rasterio, geopandas as gpd, pandas as pd
from rasterio import features
from rasterio.transform import from_origin
from scipy import ndimage as ndi
from shapely.geometry import box as sbox, shape
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
tif, run = Path(sys.argv[1]), Path(sys.argv[2])
parcel = tuple(map(float, sys.argv[3:7]))      # x0 y0 x1 y1 of owned cell
with rasterio.open(tif) as s:
    img = np.moveaxis(s.read([1, 2, 3]), 0, 2); tr = s.transform; crs = s.crs; H, W = s.height, s.width
sj = json.loads((run / "sam3_run.json").read_text())
z = np.load(run / "sam3_masks.npz"); masks = np.unpackbits(z["masks"], axis=-1)[..., :W].astype(bool)
assert masks.shape[1:] == (H, W) and len(masks) == sj["n_prompted"]
boxes = pd.read_csv(run / "boxes_px.csv")
pc = sbox(*parcel)
def px2map(x, y): return tr.c + x * tr.a, tr.f + y * tr.e
# per-mask QC
rows = []
for m, md in zip(masks, sj["per_box"]):
    x0, y0, x1, y1 = md["box_px"]; ys, xs = np.nonzero(m)
    inbox = float(m[int(y0):int(np.ceil(y1)), int(x0):int(np.ceil(x1))].sum() / max(m.sum(), 1))
    rows.append({**{k: md[k] for k in ("box_index", "df_score", "iou_score", "object_score_logit", "mask_px")},
                 "mask_m2": md["mask_px"] * 0.01, "box_w_m": (x1 - x0) * .1, "box_h_m": (y1 - y0) * .1,
                 "frac_inside_box": inbox, "touches_window_border": bool(m[0].any() or m[-1].any() or m[:, 0].any() or m[:, -1].any()),
                 "is_empty": md["mask_px"] == 0, "n_components": int(ndi.label(m)[1])})
qc = pd.DataFrame(rows); qc.to_csv(run / "mask_qc.csv", index=False)
union = masks.any(axis=0)
with rasterio.open(run / "cobertura_union.tif", "w", driver="GTiff", height=H, width=W, count=1, dtype="uint8", crs=crs, transform=tr, compress="deflate") as d:
    d.write(union.astype("uint8")[None])
polys = [shape(g) for g, v in features.shapes(union.astype("uint8"), mask=union, transform=tr)]
ug = gpd.GeoDataFrame({"id": range(len(polys))}, geometry=polys, crs=crs)
ug.to_file(run / "gate2c1_calibracion.gpkg", layer="cobertura_union", driver="GPKG")
bx = gpd.GeoDataFrame(boxes.assign(owned=False), geometry=[sbox(*px2map(r.xmin, r.ymax), *px2map(r.xmax, r.ymin)) for r in boxes.itertuples()], crs=crs)
bx["owned"] = [pc.contains(g.centroid) for g in bx.geometry]
bx.to_file(run / "gate2c1_calibracion.gpkg", layer="cajas_deepforest", driver="GPKG")
# independent checks
back = features.rasterize([(g, 1) for g in ug.geometry], out_shape=(H, W), transform=tr, fill=0, dtype="uint8").astype(bool)
pm = features.rasterize([(pc, 1)], out_shape=(H, W), transform=tr, fill=0, dtype="uint8").astype(bool)
cov_in = float((union & pm).sum() / pm.sum())
res = {"window_bounds": list(rasterio.transform.array_bounds(H, W, tr)), "crs": str(crs), "parcel": parcel,
       "n_df_boxes_window": len(boxes), "n_df_boxes_owned": int(bx.owned.sum()), "n_sam_masks": len(masks),
       "empty_masks": int(qc.is_empty.sum()), "masks_touching_window_border": int(qc.touches_window_border.sum()),
       "frac_inside_box_median": float(qc.frac_inside_box.median()), "frac_inside_box_min": float(qc.frac_inside_box.min()),
       "union_polygons": len(ug), "union_all_valid": bool(ug.is_valid.all()), "union_empty_geoms": int(ug.is_empty.sum()),
       "rasterize_roundtrip_identical": bool((back == union).all()), "polygon_area_m2": float(ug.area.sum()), "pixel_area_m2": float(union.sum() * .01),
       "parcel_area_m2": pc.area, "coverage_frac_in_parcel": cov_in, "coverage_m2_in_parcel": float((union & pm).sum() * .01),
       "union_m2_outside_parcel_in_window": float((union & ~pm).sum() * .01),
       "union_touching_parcel_edge_px": int((union & ~ndi.binary_erosion(pm)& pm).sum()),
       "box_to_map_check": {"first_owned": [float(v) for v in bx[bx.owned].geometry.iloc[0].bounds]},
       "score_bins_owned": {"<0.2": int(((bx.owned) & (bx.score < .2)).sum()), "0.2-0.4": int(((bx.owned) & (bx.score >= .2) & (bx.score < .4)).sum()), ">=0.4": int(((bx.owned) & (bx.score >= .4)).sum())},
       "box_diam_m_owned_median": float((0.1 * np.sqrt((bx[bx.owned].xmax - bx[bx.owned].xmin) * (bx[bx.owned].ymax - bx[bx.owned].ymin))).median()),
       "mask_m2_total_sum_vs_union": [float(qc.mask_m2.sum()), float(union.sum() * .01)]}
(run / "qc_summary.json").write_text(json.dumps(res, indent=1, default=float))
# figures
ext = (tr.c, tr.c + W * .1, tr.f - H * .1, tr.f)
def draw(ax, crop=None):
    ax.imshow(img, extent=ext)
    ov = np.zeros((H, W, 4)); ov[union] = [1, 0, 1, .38]; ax.imshow(ov, extent=ext)
    for g in bx.geometry: ax.plot(*g.exterior.xy, color="yellow", lw=.5)
    for g in ug.geometry: ax.plot(*g.exterior.xy, color="magenta", lw=.6)
    ax.plot(*pc.exterior.xy, color="cyan", lw=1.5)
fig, ax = plt.subplots(figsize=(10, 10)); draw(ax); fig.savefig(run / "overlay_ventana.png", dpi=110, bbox_inches="tight")
fig, axs = plt.subplots(1, 2, figsize=(16, 8))
for a in axs: a.imshow(img, extent=ext); a.set_xlim(parcel[0] - 3, parcel[2] + 3); a.set_ylim(parcel[1] - 3, parcel[3] + 3)
draw(axs[1]); axs[1].set_xlim(parcel[0] - 3, parcel[2] + 3); axs[1].set_ylim(parcel[1] - 3, parcel[3] + 3)
fig.savefig(run / "overlay_parcela.png", dpi=100, bbox_inches="tight")
print(json.dumps(res, indent=1, default=float))
