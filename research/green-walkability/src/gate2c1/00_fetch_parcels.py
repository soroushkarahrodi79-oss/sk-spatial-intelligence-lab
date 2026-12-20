import subprocess, os
PY = "/Users/soroushkarahrodi/Workspace/environments/sk-geoai/.venv/bin/python"
for n, cx, cy in [("U01", 440950, 4474380), ("B01", 441350, 4473750), ("P01", 441830, 4474530)]:
    b = [round(cx - 75.4, 1), round(cy - 75.4, 1), round(cx + 75.4, 1), round(cy + 75.4, 1)]
    os.makedirs(f"evaluacion/{n}", exist_ok=True)
    r = subprocess.run([PY, "-I", "scripts/01_fetch.py", f"evaluacion/{n}", f"{n}_crop_1508px", *map(repr, b)], capture_output=True, text=True)
    print(n, b, r.stdout.strip(), r.stderr.strip()[-300:])
