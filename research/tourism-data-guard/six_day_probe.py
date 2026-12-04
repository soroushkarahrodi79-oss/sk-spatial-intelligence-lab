"""Compare only the six official original/recalculated pernoctaciones pairs."""

import argparse
import csv
import gzip
from collections import defaultdict
from pathlib import Path


DATES = ("20241015", "20241018", "20241019", "20250113", "20250119", "20250208")


def read(path):
    total = defaultdict(float)
    outside_cam = defaultdict(float)
    rows = 0
    zero_rows = 0
    with gzip.open(path, "rt", newline="") as handle:
        reader = csv.DictReader(handle, delimiter="|")
        if reader.fieldnames != ["fecha", "zona_residencia", "zona_pernoctacion", "personas"]:
            raise ValueError(f"Unexpected columns: {path}")
        for item in reader:
            rows += 1
            value = float(item["personas"])
            if value == 0:
                zero_rows += 1
            destination = item["zona_pernoctacion"]
            if destination in {f"28079{i:02d}" for i in range(1, 22)}:
                total[destination] += value
                if not item["zona_residencia"].startswith("28"):
                    outside_cam[destination] += value
    return rows, zero_rows, total, outside_cam


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    rows = []
    for date in DATES:
        a = read(args.input / f"{date}-original.csv.gz")
        b = read(args.input / f"{date}-recalculated.csv.gz")
        ids = {f"28079{i:02d}" for i in range(1, 22)}
        if set(a[2]) != ids or set(b[2]) != ids:
            raise ValueError(f"Missing Madrid district on {date}")
        sums = [sum(a[2].values()), sum(b[2].values()), sum(a[3].values()), sum(b[3].values())]
        rows.append({
            "date": date,
            "original_rows_national": a[0],
            "recalculated_rows_national": b[0],
            "original_zero_rows_national": a[1],
            "recalculated_zero_rows_national": b[1],
            "original_madrid_all_origins": sums[0],
            "recalculated_madrid_all_origins": sums[1],
            "original_madrid_outside_cam_origins": sums[2],
            "recalculated_madrid_outside_cam_origins": sums[3],
            "districts_all_origins_increased": sum(b[2][i] > a[2][i] for i in ids),
            "districts_all_origins_decreased": sum(b[2][i] < a[2][i] for i in ids),
        })
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)
    for row in rows:
        print(row["date"], round(100 * (row["recalculated_madrid_all_origins"] /
                                       row["original_madrid_all_origins"] - 1), 2), "%")


if __name__ == "__main__":
    main()
