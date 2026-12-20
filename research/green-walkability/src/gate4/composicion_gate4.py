"""Gate 4 - final cartographic composition for Madrid Green Walkability.
Rendering only: reads the validated Gate 3B outputs and performs no new analysis."""
import json, textwrap, numpy as np, geopandas as gpd, rasterio, matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import patheffects as pe
from matplotlib.colors import ListedColormap, BoundaryNorm
from matplotlib.patches import Rectangle, Polygon as MPoly
from matplotlib.lines import Line2D

G3B = '/Users/soroushkarahrodi/Workspace/gate3b/salida/'
plt.rcParams.update({'font.family': 'Helvetica Neue', 'font.size': 8.5, 'axes.linewidth': .6, 'pdf.fonttype': 42, 'ps.fonttype': 42})
INK, MUT, SOFT, RULE, PAPER = '#1a1a1a', '#565656', '#8c8c8c', '#c9c9c9', '#ffffff'
C_MIN, C_COM, C_BEST, C_CTX = '#0072B2', '#D55E00', '#7B3294', '#9b9b9b'
OUTSIDE, VEG_A, OBS_B, VEG_C, NOOBS = '#eae8e2', '#7d9f68', '#ffffff', '#bfd4ae', '#d9cfc0'
FW, FH = 16.54, 11.69

gp = G3B + 'gate3b_rutas_vegetacion_alta_LiDAR2024.gpkg'
R = gpd.read_file(gp, layer='rutas'); NET = gpd.read_file(gp, layer='red_utilizable_30_con_cobertura')
with rasterio.open(G3B + 'categoria_celdas_3B.tif') as s: CAT, EX = s.read(1), (s.bounds.left, s.bounds.right, s.bounds.bottom, s.bounds.top)
ROW = {k: R[R.ruta_id == k].iloc[0] for k in ('MIN', 'S10_F03', 'S10_F14_MEJOR', 'S20_F22_MEJOR', 'S30_F32_MEJOR')}
THREE = [('MIN', 'Minimum-distance route', C_MIN), ('S10_F03', 'Compromise alternative', C_COM), ('S10_F14_MEJOR', 'Best alternative within +10 %', C_BEST)]
FIVE = [('MIN', 'Minimum', C_MIN), ('S10_F03', 'Compromise', C_COM), ('S10_F14_MEJOR', 'Best \u2264 +10 %', C_BEST), ('S20_F22_MEJOR', 'Best \u2264 +20 %', C_CTX), ('S30_F32_MEJOR', 'Best \u2264 +30 %', C_CTX)]
num = lambda v, d=1: f'{v:,.{d}f}'.replace(',', ' ')

fig = plt.figure(figsize=(FW, FH), dpi=220, facecolor=PAPER)
L, Rr = .034, .974
# ---------------------------------------------------------------- header
fig.text(L, .975, 'MADRID GREEN WALKABILITY', fontsize=26, weight='bold', color=INK, va='top', ha='left')
fig.text(L, .934, 'Trade-offs between pedestrian distance and high vegetation coverage', fontsize=13, color=MUT, va='top', ha='left')
fig.text(Rr, .973, 'SK SPATIAL INTELLIGENCE LAB', fontsize=9.5, weight='bold', color=INK, va='top', ha='right')
for i, t in enumerate(('Pilot corridor Paseo del Prado \u2013 Puerta de Alcal\u00e1, Madrid', 'Exploratory scenario \u00b7 Gate 4 \u00b7 20 December 2026')):
    fig.text(Rr, .951 - i * .016, t, fontsize=8.3, color=MUT, va='top', ha='right')
fig.add_artist(Line2D([L, Rr], [.9105, .9105], color=INK, lw=1.0, transform=fig.transFigure))

# ---------------------------------------------------------------- map (axes sized to the data aspect)
TOPB, FOOT, BOTB = .885, .238, .050
bb = np.array([ROW[k].geometry.bounds for k, *_ in THREE])
x0, y0, x1, y1 = bb[:, 0].min(), bb[:, 1].min(), bb[:, 2].max(), bb[:, 3].max()
padx, pady = (x1 - x0) * .085, (y1 - y0) * .045
x0, x1, y0, y1 = x0 - padx, x1 + padx, y0 - pady, y1 + pady
mh = TOPB - FOOT - .064; mw = mh * FH / FW * (x1 - x0) / (y1 - y0)
ax = fig.add_axes([L, FOOT + .064, mw, mh]); ax.set_facecolor(PAPER)
ax.imshow(CAT, extent=EX, cmap=ListedColormap([OUTSIDE, VEG_A, OBS_B, VEG_C, NOOBS, NOOBS]),
          norm=BoundaryNorm(np.arange(-.5, 6), 6), interpolation='nearest', zorder=1)
NET.plot(ax=ax, color='#a6a6a6', linewidth=.5, zorder=2)
# widest first: where itineraries coincide the three read as concentric bands
LW = {'MIN': 1.5, 'S10_F03': 2.9, 'S10_F14_MEJOR': 4.6}
for k, lab, c in sorted(THREE, key=lambda t: -LW[t[0]]):
    xy = np.array(ROW[k].geometry.coords)
    if LW[k] > 4:
        ax.plot(xy[:, 0], xy[:, 1], color='white', lw=LW[k] + 2.0, zorder=3, solid_capstyle='round', solid_joinstyle='round')
    ax.plot(xy[:, 0], xy[:, 1], color=c, lw=LW[k], zorder=4 + (5 - LW[k]), solid_capstyle='round', solid_joinstyle='round')
gm = ROW['MIN'].geometry; O, D = gm.coords[0], gm.coords[-1]
for (x, y_), lb, dx, dy, ha, txt in ((O, 'A', 13, -5, 'left', 'A  Origin \u2014 Paseo del Prado, Puerta de Goya'),
                                     (D, 'B', -13, 7, 'right', 'B  Destination \u2014 Puerta de Alcal\u00e1, western crossing')):
    ax.plot(x, y_, 'o', ms=9, mfc='white', mec=INK, mew=1.4, zorder=6)
    ax.text(x, y_, lb, fontsize=7.2, weight='bold', ha='center', va='center', color=INK, zorder=7)
    ax.annotate(txt, (x, y_), xytext=(dx, dy), textcoords='offset points', fontsize=7.4, color=INK, ha=ha, va='center',
                zorder=8, path_effects=[pe.withStroke(linewidth=3.2, foreground='white')])
ax.set_xlim(x0, x1); ax.set_ylim(y0, y1); ax.set_xlabel(''); ax.set_ylabel('')
ax.set_xticks(np.arange(441100, x1, 200)); ax.set_yticks(np.arange(4474000, y1, 200))
ax.set_xticklabels([f'{int(v)}' for v in ax.get_xticks()]); ax.set_yticklabels([f'{int(v)}' for v in ax.get_yticks()], rotation=90, va='center')
ax.tick_params(labelsize=6.2, colors=SOFT, length=2.5, pad=2.5)
for sp in ax.spines.values(): sp.set_color(INK)
ax.grid(color='#000000', alpha=.055, lw=.45)
dx_, dy_ = x1 - x0, y1 - y0
sx, sy = x1 - .30 * dx_, y0 + .285 * dy_; sh = dy_ * .0060
fig.patches  # map furniture block, placed clear of the itineraries
for i in range(4):
    ax.add_patch(Rectangle((sx + i * 25, sy), 25, sh, fc=INK if i % 2 == 0 else 'white', ec=INK, lw=.55, zorder=9))
for i, v in enumerate(('0', '50', '100 m')):
    ax.text(sx + i * 50, sy + sh * 2.0, v, fontsize=6.2, ha='center' if i < 2 else 'left', color=INK, zorder=9)
nx_, ny_ = sx + 50, y0 + .345 * dy_; nl = dy_ * .030
ax.add_patch(MPoly([[nx_, ny_ + nl], [nx_ - nl * .30, ny_], [nx_, ny_ + nl * .25], [nx_ + nl * .30, ny_]], closed=True, fc=INK, ec=INK, lw=.5, zorder=9))
ax.text(nx_, ny_ + nl * 1.12, 'N', fontsize=8.5, weight='bold', ha='center', va='bottom', color=INK, zorder=9)
ax.text(nx_, ny_ - nl * .22, 'grid north', fontsize=5.8, ha='center', va='top', color=SOFT, zorder=9)
fig.text(L, FOOT + .036, 'Figure 1.  Compared itineraries over the high vegetation surface derived from LiDAR, 17–18 March 2024.', fontsize=7.0, color=MUT, va='center', ha='left')
fig.text(L, FOOT + .022, 'ETRS89 / UTM zone 30N (EPSG:25830); coordinates in metres.', fontsize=7.0, color=MUT, va='center', ha='left')
fig.text(L, FOOT + .007, 'Obra derivada de LiDAR-PNOA-cob3 2022-2025 CC-BY 4.0 scne.es   \u00b7   \u00a9 OpenStreetMap contributors, ODbL 1.0', fontsize=7.0, color=INK, va='center', ha='left')

# ---------------------------------------------------------------- right column
CX = L + mw + .038; CW = Rr - CX
def head(yv, t):
    fig.text(CX, yv, t, fontsize=8.6, weight='bold', color=INK, va='top')
    fig.add_artist(Line2D([CX, Rr], [yv - .0130, yv - .0130], color=RULE, lw=.8, transform=fig.transFigure)); return yv - .0275
y = head(TOPB, 'LEGEND')
fig.text(CX, y, 'Compared itineraries  \u00b7  pedestrian network, OpenStreetMap 2026', fontsize=7.5, weight='bold', color=INK, va='top'); y -= .0195
for k, lab, c in THREE:
    r = ROW[k]
    fig.add_artist(Line2D([CX + .004, CX + .034], [y - .0055, y - .0055], color=c, lw=LW[k], transform=fig.transFigure, solid_capstyle='round'))
    fig.text(CX + .045, y, lab, fontsize=8.1, color=INK, va='top')
    fig.text(CX + .250, y, f'{r.n_osm_ids} OSM ways  \u00b7  {int(r.n_aristas)} graph edges', fontsize=7.0, color=MUT, va='top'); y -= .0215
y -= .004
fig.text(CX, y, 'Cell surface  \u00b7  high vegetation \u2265 3 m, LiDAR PNOA, 17–18 March 2024', fontsize=7.5, weight='bold', color=INK, va='top'); y -= .0195
for col, lab in ((VEG_A, 'High vegetation, directly observed'), (VEG_C, 'Added by the 3\u00d73 morphological closing, cell observed'),
                 (OBS_B, 'Observed, no high vegetation'), (NOOBS, 'No LiDAR observation \u2014 not read as absence of vegetation'),
                 (OUTSIDE, 'Outside the processed block mosaic')):
    fig.patches.append(Rectangle((CX + .004, y - .0115), .030, .0115, fc=col, ec='#a0a0a0', lw=.4, transform=fig.transFigure, figure=fig))
    fig.text(CX + .045, y - .0010, lab, fontsize=7.5, color=INK, va='top'); y -= .0170
fig.add_artist(Line2D([CX + .004, CX + .034], [y - .006, y - .006], color='#a6a6a6', lw=.9, transform=fig.transFigure))
fig.text(CX + .045, y - .0010, 'Pedestrian network usable within the +30 % distance budget', fontsize=7.5, color=INK, va='top'); y -= .0165
fig.text(CX + .004, y, 'Line width increases with distance; where itineraries coincide the three are drawn as concentric bands.', fontsize=6.6, color=MUT, va='top'); y -= .020

# ---------------------------------------------------------------- chart
y = head(y, 'ADDITIONAL DISTANCE AND VEGETATION COVERAGE')
fig.text(CX, y, 'Five scenarios from Gate 3B; the \u2264 +20 % and \u2264 +30 % optima are shown for context.', fontsize=7.1, color=MUT, va='top'); y -= .017
CHH = .118
ch = fig.add_axes([CX + .048, y - CHH, CW - .056, CHH])
xs = [ROW[k].metros_adicionales for k, *_ in FIVE]; ys = [ROW[k].cobertura_primaria_5m_cerrada_conservadora * 100 for k, *_ in FIVE]
d0 = 1134.5928923778822
for p in (10, 20, 30):
    ch.axvline(d0 * p / 100, color='#e0e0e0', lw=.8, ls=(0, (3, 3)), zorder=0)
    ch.text(d0 * p / 100, 46.6, f'+{p} %', fontsize=6.1, color=SOFT, ha='center', va='bottom')
ch.plot(xs, ys, '-', color='#c0c0c0', lw=1.0, zorder=1)
for (k, lab, c), x, yv in zip(FIVE, xs, ys): ch.plot(x, yv, 'o', ms=7, mfc=c, mec='white', mew=1.2, zorder=3)
for (k, lab, c), x, yv, dx, dy, ha in zip(FIVE, xs, ys, (10, -6, 6, 0, 0), (9, 11, -12, 13, 13), ('left', 'right', 'left', 'center', 'center')):
    ch.annotate(f'{lab}\n{num(ROW[k].dist_m, 0)} m  \u00b7  {yv:.1f} %', (x, yv), xytext=(dx, dy), textcoords='offset points',
                fontsize=6.6, color=INK if c != C_CTX else MUT, ha=ha, va='center', linespacing=1.4)
ch.set_xlabel('additional distance over the minimum route (m)', fontsize=7.1, color=MUT, labelpad=2)
ch.set_ylabel('high vegetation coverage (%)', fontsize=7.1, color=MUT, labelpad=3)
ch.set_xlim(-34, 398); ch.set_ylim(46.0, 63.6); ch.set_yticks(np.arange(48, 63, 3))
ch.text(.015, .055, 'distance budget', fontsize=6.1, color=SOFT, transform=ch.transAxes, ha='left', va='bottom')
ch.tick_params(labelsize=6.5, colors=SOFT, length=2.5)
ch.grid(color='#000000', alpha=.06, lw=.45)
for s_ in ('top', 'right'): ch.spines[s_].set_visible(False)
for s_ in ('left', 'bottom'): ch.spines[s_].set_color('#a6a6a6')
y -= CHH + .020
r_ = ROW['S10_F03']
fig.patches.append(Rectangle((CX, y - .0225), .0035, .0225, fc=C_COM, ec='none', transform=fig.transFigure, figure=fig))
fig.text(CX + .012, y - .0015, 'Key finding', fontsize=7.4, weight='bold', color=INK, va='top')
fig.text(CX + .012, y - .0145, f'the compromise alternative raises coverage by {r_.ganancia_pp_primaria:.1f} percentage points for {r_.metros_adicionales:.1f} m of additional walking, about {r_.extra_m_por_pp_ganado:.1f} m per point gained.',
         fontsize=7.4, color=INK, va='top')
y -= .036

# ---------------------------------------------------------------- table
y = head(y, 'COMPARED ITINERARIES')
colx = [CX + .038, CX + .238, CX + .308, CX + .382, CX + .452, Rr - CX + CX]
for x, h_, ha in zip(colx, ('Itinerary', 'Distance', 'Detour', 'Coverage', 'Gain', 'Extra m / pp'), ('left', 'right', 'right', 'right', 'right', 'right')):
    fig.text(x, y, h_, fontsize=7.0, weight='bold', color=MUT, va='top', ha=ha)
y -= .0155
fig.add_artist(Line2D([CX, Rr], [y, y], color=INK, lw=.7, transform=fig.transFigure)); y -= .018
for k, lab, c in THREE:
    r = ROW[k]
    fig.patches.append(Rectangle((CX + .003, y - .0095), .021, .0110, fc=c, ec='none', transform=fig.transFigure, figure=fig))
    fig.text(colx[0], y, lab, fontsize=7.8, color=INK, va='top')
    vals = [f'{num(r.dist_m)} m', '\u2014' if k == 'MIN' else f'+{r.desvio_pct:.1f} %', f'{r.cobertura_primaria_5m_cerrada_conservadora*100:.1f} %',
            '\u2014' if k == 'MIN' else f'+{r.ganancia_pp_primaria:.1f} pp', '\u2014' if k == 'MIN' else f'{r.extra_m_por_pp_ganado:.1f}']
    for x, v in zip(colx[1:], vals): fig.text(x, y, v, fontsize=7.8, color=INK, va='top', ha='right')
    y -= .0160
    fig.add_artist(Line2D([CX, Rr], [y, y], color='#ebebeb', lw=.5, transform=fig.transFigure)); y -= .0150
y -= .001
for t in ('Coverage: share of the dissolved 5 m corridor classified as high vegetation under the closed mask; gain in percentage points over the minimum route.',
          'Sensitivity: with 3 m and 10 m corridors, and with the original mask, the gain of the best alternative within +10 % stays between +8.4 and +9.2 pp.'):
    fig.text(CX, y, t, fontsize=6.6, color=MUT, va='top'); y -= .0140
print('right column ends at', round(y, 3), '(floor', FOOT + .020, ')')

# ---------------------------------------------------------------- footer band: sources and limits
fig.add_artist(Line2D([L, Rr], [FOOT - .006, FOOT - .006], color=INK, lw=.9, transform=fig.transFigure))
fig.text(L, FOOT - .018, 'SOURCES, DATES AND METHODOLOGICAL LIMITS', fontsize=8.6, weight='bold', color=INK, va='top')
COLS = [[('High vegetation surface', 'LiDAR PNOA, 3rd coverage, tiles 440-4475, 441-4474 and 441-4475; effective capture 17–18 March 2024 over two passes, \u2265 5 pts/m\u00b2. The share of each date in the mask is not quantified: the per-block record does not cross date with class. Cells of 1 m holding at least one class-5 return 3 m above a TIN ground model, followed by a 3\u00d73 morphological closing. Required attribution for derived products: \u00abObra derivada de LiDAR-PNOA-cob3 2022-2025 CC-BY 4.0 scne.es\u00bb (CNIG, Orden FOM/2807/2015).'),
         ('Pedestrian network', 'Explicit pedestrian trajectories from OpenStreetMap, local extraction of 20 December 2026, frozen at Gate 2A.1 (1 012 ways). \u00a9 OpenStreetMap contributors, ODbL 1.0.')],
        [('Routing', 'Minimum route of 1 134.5929 m between A and B on the frozen network. All 73 942 simple paths within the +30 % budget were enumerated, so the maximum-coverage itinerary is exact for this network, this metric and these budgets, and for nothing beyond them.'),
         ('Agreement check', 'At Gate 2D.2 the LiDAR 2024 high vegetation surface was compared with labels photo-interpreted on the 2025 orthophoto at 142 points across three parcels: sensitivity 0.88, precision 0.88, balanced agreement 0.89. This is agreement between two sources of different dates, not ground truth.'),
         ('Observation', 'Cells added by the closing without LiDAR observation receive no coverage credit and are not read as absence of vegetation; they amount to 0 m\u00b2 in the three corridors shown.')],
        [('Temporal mismatch', 'About 33 months separate the LiDAR capture of 17–18 March 2024 from the OpenStreetMap extraction of December 2026, and a March flight may under-represent deciduous foliage. Change on the ground between the two dates cannot be separated from method error.'),
        ('Scope of the mapped variable', 'The variable is high vegetation \u2265 3 m derived from LiDAR 2024, measured inside a geometric corridor that excludes neither carriageway nor buildings. It describes the presence of vegetation along each itinerary and nothing else: no microclimatic magnitude is measured and no walking condition is assessed. The itineraries are an exploratory comparison, not a product for end users. All three include the two stair sections of Gate 2A.1 (OSM 158854578 and 1259314909, 22.5 m), so all of them include steps.')]]
cw = (Rr - L) / 3
for ci, blocks in enumerate(COLS):
    cx0 = L + ci * cw; yv = FOOT - .042
    if ci: fig.add_artist(Line2D([cx0 - .013, cx0 - .013], [BOTB - .004, FOOT - .020], color='#e4e4e4', lw=.7, transform=fig.transFigure))
    for h_, t_ in blocks:
        fig.text(cx0, yv, h_, fontsize=7.0, weight='bold', color=INK, va='top'); yv -= .0135
        for ln in textwrap.wrap(t_, 104): fig.text(cx0, yv, ln, fontsize=6.6, color=MUT, va='top'); yv -= .0120
        yv -= .007
    print('footer col', ci, 'ends at', round(yv, 3))
fig.add_artist(Line2D([L, Rr], [.0255, .0255], color=RULE, lw=.7, transform=fig.transFigure))
fig.text(L, .0175, 'Madrid Green Walkability  \u00b7  Gate 4 cartographic composition, rendered from the validated Gate 3B results without new analysis  \u00b7  EPSG:25830', fontsize=6.6, color=MUT, va='top')
fig.text(Rr, .0175, 'Exploratory scenario \u2014 not an end-user routing product', fontsize=6.6, color=MUT, va='top', ha='right')
fig.savefig('salida/Gate4_Madrid_Green_Walkability.png', facecolor=PAPER)
fig.savefig('salida/Gate4_Madrid_Green_Walkability.pdf', facecolor=PAPER)
print('map width', round(mw, 3), 'extent', round(x1 - x0), 'x', round(y1 - y0))
