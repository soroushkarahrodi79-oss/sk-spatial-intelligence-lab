"""Frozen P1 arm B: Sam3TrackerModel, raw DeepForest box prompt, multimask_output=False, mask threshold 0.0, float32, CPU,
one 1008x1008 window (no resampling). Boxes owned by the cell: centre in [c0,c1) px, which also guarantees >=254 px margin."""
import csv, json, sys, time
from pathlib import Path
import numpy as np, torch
from PIL import Image
from transformers import Sam3TrackerModel, Sam3TrackerProcessor
tif, boxes_csv, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
c0, c1 = int(sys.argv[4]), int(sys.argv[5])      # owned-cell range in window px (x and y)
SNAP = Path("/Users/soroushkarahrodi/Workspace/environments/model-cache/hub/models--facebook--sam3/snapshots/3c879f39826c281e95690f02c7821c4de09afae7")
processor = Sam3TrackerProcessor.from_pretrained(SNAP, local_files_only=True)
model, info = Sam3TrackerModel.from_pretrained(SNAP, dtype=torch.float32, local_files_only=True, output_loading_info=True)
model.eval()
assert not (info.get("missing_keys") or info.get("mismatched_keys") or info.get("error_msgs")), info
image = Image.open(tif).convert("RGB"); assert image.size == (1008, 1008), image.size
rows = list(csv.DictReader(boxes_csv.open()))
sel = []
for i, r in enumerate(rows):
    b = [float(r[k]) for k in ("xmin", "ymin", "xmax", "ymax")]
    cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    if c0 <= cx < c1 and c0 <= cy < c1:
        sel.append((i, b, float(r["score"])))
t0 = time.perf_counter()
pv = processor(images=image, input_boxes=[[sel[0][1]]], return_tensors="pt")
assert tuple(pv["original_sizes"][0].tolist()) == (1008, 1008)
masks, meta = [], []
with torch.inference_mode():
    emb = model.get_image_embeddings(pv["pixel_values"])
    t_enc = time.perf_counter() - t0
    for i, b, sc in sel:
        inp = processor(images=image, input_boxes=[[b]], return_tensors="pt")
        o = model(image_embeddings=emb, input_boxes=inp["input_boxes"], multimask_output=False)
        m = processor.post_process_masks(o.pred_masks.cpu(), inp["original_sizes"])[0][0, 0].numpy().astype(bool)
        masks.append(m)
        meta.append({"box_index": i, "box_px": b, "df_score": sc, "iou_score": float(o.iou_scores.flatten()[0]),
                     "object_score_logit": float(o.object_score_logits.flatten()[0]), "mask_px": int(m.sum())})
np.savez_compressed(out / "sam3_masks.npz", masks=np.packbits(np.stack(masks), axis=-1), shape=np.array(masks[0].shape))
(out / "sam3_run.json").write_text(json.dumps({"n_prompted": len(sel), "n_df_boxes": len(rows), "owned_range_px": [c0, c1],
    "encoder_plus_preprocess_s": t_enc, "total_s": time.perf_counter() - t0, "device": "cpu", "torch": torch.__version__,
    "revision": SNAP.name, "mask_shape": list(masks[0].shape), "per_box": meta}, indent=1))
print(len(sel), "masks", round(time.perf_counter() - t0, 1), "s")
