"""Shared helpers for Gate 3B. Inputs (read-only): Gate 3A blocks (validated method), Gate 3A usable edges."""
import glob, json, os, numpy as np
from rasterio.features import rasterize
from rasterio.transform import from_origin
G3A = '/Users/soroushkarahrodi/Workspace/gate3a/'
E0, N1, Wd, Hd = 440900, 4474800, 800, 1000
CAT = {0: 'no procesada', 1: 'A vegetación alta observada directamente (máscara original)', 2: 'B observada, sin vegetación alta', 3: 'C añadida por cierre, con observación LiDAR en la celda',
       4: 'D añadida por cierre, SIN observación LiDAR', 5: 'E sin observación, sin vegetación'}
def load_cells():
    orig = np.zeros((Hd, Wd), bool); clo = orig.copy(); npts = np.zeros((Hd, Wd), np.int32); dok = orig.copy(); done = orig.copy()
    for f in sorted(glob.glob(G3A + 'run/blocks/*/block.npz')):
        b = np.load(f); e0, n0 = int(b['e0']), int(b['n0']); sl = (slice(N1 - n0 - 100, N1 - n0), slice(e0 - E0, e0 - E0 + 100))
        orig[sl] = b['orig']; clo[sl] = b['closed']; npts[sl] = b['npts']; dok[sl] = b['dtm_ok']; done[sl] = True
    obs0 = done & (npts >= 1) & dok
    cat = np.zeros((Hd, Wd), np.uint8); cat[done & orig] = 1; cat[done & ~clo & obs0] = 2; cat[done & clo & ~orig & obs0] = 3; cat[done & clo & ~orig & ~obs0] = 4; cat[done & ~clo & ~obs0] = 5
    assert not (done & orig & ~obs0).any(); return cat, orig, clo, obs0, done
S = 4; sub = 1 / S
def cat_counts(poly, cat):
    """Area (m2) per category inside poly, 0.25 m supersampling, subcells inherit their 1 m parent cell."""
    b = poly.bounds; x0 = np.floor(b[0] * S) / S - sub; y1 = np.ceil(b[3] * S) / S + sub
    nx_ = int(np.ceil((b[2] - x0) * S)) + 2; ny_ = int(np.ceil((y1 - b[1]) * S)) + 2
    m = rasterize([(poly, 1)], out_shape=(ny_, nx_), transform=from_origin(x0, y1, sub, sub), all_touched=False).astype(bool)
    jj, ii = np.nonzero(m); xs = x0 + (ii + .5) * sub; ys = y1 - (jj + .5) * sub; ci = np.floor(xs - E0).astype(int); ri = np.floor(N1 - ys).astype(int)
    ok = (ci >= 0) & (ci < Wd) & (ri >= 0) & (ri < Hd); c = np.zeros(len(ci), np.uint8); c[ok] = cat[ri[ok], ci[ok]]
    cnt = np.bincount(c, minlength=6) * sub * sub; return {k: float(cnt[k]) for k in range(6)} | {'area': float(m.sum() * sub * sub)}
def metrics(c):
    """c: dict of category areas. Primary = closed mask, no credit and no exclusion for unobserved area (denominator = whole corridor)."""
    A, B, Cc, D, Ee, area = c[1], c[2], c[3], c[4], c[5], c['area']; obs = A + B + Cc
    return {'cov_cerrada_conservadora': (A + Cc) / area if area else np.nan,            # PRIMARY: confirmed+closure-inferred(observed) / whole corridor; D,E earn nothing
            'cov_cerrada_sobre_observado': (A + Cc) / obs if obs > 0 else np.nan,       # sensitivity: denominator = observed area only
            'cov_original_conservadora': A / area if area else np.nan, 'cov_original_sobre_observado': A / obs if obs > 0 else np.nan,
            'cov_solo_directa_A': A / area if area else np.nan,
            'cov_3A_tratamiento_previo': (A + Cc + D) / (obs + D) if obs + D > 0 else np.nan,  # what Gate 3A did (D counted as observed vegetation) - diagnostic only
            'area_corredor_m2': area, 'A_directa_m2': A, 'B_obs_sin_veg_m2': B, 'C_cierre_con_obs_m2': Cc, 'D_cierre_sin_obs_m2': D, 'E_sin_obs_m2': Ee, 'no_observada_m2': D + Ee, 'frac_no_observada': (D + Ee) / area if area else np.nan}
