"""Frozen P1 detector config: predict_tile baseline, patch 400, overlap 0.25, default score_thresh, CPU, float32. One run."""
import json, os, sys, time, warnings
from pathlib import Path
os.environ["HF_HUB_OFFLINE"] = "1"
import numpy as np, rasterio, torch
import torchvision.models.detection.retinanet as tv_retinanet
from safetensors.torch import load_file
from deepforest import main as df_main
tif, out = Path(sys.argv[1]), Path(sys.argv[2])
_r = tv_retinanet.resnet50   # P1 patch (PARCHE_IMAGENET.md): do not fetch ImageNet weights
tv_retinanet.resnet50 = lambda *a, **k: _r(*a, **{**k, "weights": None})
SNAP = Path("/Users/soroushkarahrodi/Workspace/environments/model-cache/hub/models--weecology--deepforest-tree/snapshots/cc21436bc5d572dde8ff5f93c1e71a32f563cace")
model = df_main.deepforest(config_args={"model": {"name": str(SNAP)}, "accelerator": "cpu", "devices": 1, "workers": 0,
                                         "log_root": os.environ.get("TMPDIR", "/tmp") + "/df_logs"})
net = model.model
ck = {k.removeprefix("model."): v for k, v in load_file(SNAP / "model.safetensors").items()}
st = net.state_dict()
wc = {"model": len(st), "ckpt": len(ck), "diff": sorted(k for k in set(st) & set(ck) if not torch.equal(st[k].cpu(), ck[k])),
      "missing": sorted(set(st) - set(ck)), "unused": sorted(set(ck) - set(st))}
assert not (wc["diff"] or wc["missing"] or wc["unused"]), wc
with rasterio.open(tif) as s:
    img = np.moveaxis(s.read([1, 2, 3]), 0, 2); tr = s.transform
t0 = time.perf_counter()
df = model.predict_tile(image=img.copy(), patch_size=400, patch_overlap=0.25)
dt = time.perf_counter() - t0
cols = ["xmin", "ymin", "xmax", "ymax", "score", "label"]
df = df[cols].sort_values(cols[:4]).reset_index(drop=True)
df.to_csv(out / "boxes_px.csv", index=False)
(out / "deepforest_run.json").write_text(json.dumps({
    "image": str(tif), "n_boxes": len(df), "predict_tile_s": dt, "weights_check": {k: (v if isinstance(v, int) else len(v)) for k, v in wc.items()},
    "score_thresh": net.score_thresh, "nms_thresh": net.nms_thresh, "patch_size": 400, "patch_overlap": 0.25,
    "device": "cpu", "torch": torch.__version__, "threads": torch.get_num_threads(), "image_shape": list(img.shape)}, indent=1))
print(len(df), "boxes", round(dt, 1), "s")
