import json, sys, time
sys.path.insert(0, 'scripts'); import lidar_method as L
bl = json.load(open('blocks.json')); t0 = time.time()
for i, b in enumerate(bl):
    r = L.block(b[0], b[1], f'run/blocks/{b[0]}_{b[1]}'); print(i + 1, b, r['n_points'], r['tiles_used'], round(time.time() - t0), 's', flush=True)
