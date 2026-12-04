"""One-off MITMS/Lens district geometry audit. Requires existing pyogrio, shapely, pyproj."""

import argparse
import csv
import hashlib
import json
import warnings
from pathlib import Path

import pyogrio
import shapely
from pyproj import Transformer


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--mitms-shp", type=Path, required=True)
    parser.add_argument("--lens-geojson", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)

    with warnings.catch_warnings(record=True) as caught:
        info, _, wkb, columns = pyogrio.raw.read(
            args.mitms_shp, where="ID LIKE '28079%'"
        )
    mitms = {str(code): shapely.from_wkb(geom) for code, geom in zip(columns[0], wkb)}
    features = json.loads(args.lens_geojson.read_text())["features"]
    transformer = Transformer.from_crs("EPSG:4326", "EPSG:25830", always_xy=True)
    lens = {
        "28079" + feature["properties"]["official_id"]: shapely.transform(
            shapely.from_geojson(json.dumps(feature["geometry"])),
            transformer.transform,
            interleaved=False,
        )
        for feature in features
        if feature["properties"]["geography_level"] == "district"
        and feature["properties"]["parent_id"] == "28079"
    }
    if set(mitms) != set(lens) or len(mitms) != 21:
        raise ValueError("District identifiers do not correspond 1:1")
    # The shapefile PRJ declares ETRS89 UTM 30 N/E (GDAL: EPSG:3042).
    # Its stored XY are easting/northing metres, numerically EPSG:25830.
    if info["crs"] != "EPSG:3042":
        raise ValueError(f"Unexpected MITMS CRS: {info['crs']}")
    if not all(g.is_valid for g in list(mitms.values()) + list(lens.values())):
        raise ValueError("Invalid geometry after shapefile read")

    mitms_union = shapely.union_all(list(mitms.values()))
    lens_union = shapely.union_all(list(lens.values()))
    rows = []
    for code in sorted(mitms):
        a, b = mitms[code], lens[code]
        rows.append({
            "district_id": code,
            "mitms_area_km2": a.area / 1e6,
            "lens_area_km2": b.area / 1e6,
            "same_id_intersection_km2": a.intersection(b).area / 1e6,
            "symmetric_difference_km2": a.symmetric_difference(b).area / 1e6,
            "symmetric_difference_pct_of_lens": 100 * a.symmetric_difference(b).area / b.area,
            "mitms_in_other_lens_districts_km2": a.intersection(lens_union.difference(b)).area / 1e6,
            "mitms_outside_lens_municipality_km2": a.difference(lens_union).area / 1e6,
            "lens_outside_same_mitms_district_km2": b.difference(a).area / 1e6,
        })
    with (args.output / "spatial_districts.csv").open("w", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)
    summary = {
        "mitms_shp_sha256": sha256(args.mitms_shp),
        "lens_geojson_sha256": sha256(args.lens_geojson),
        "mitms_crs_reported_by_gdal": info["crs"],
        "lens_input_crs": "EPSG:4326",
        "area_crs": "EPSG:25830",
        "mitms_district_count": len(mitms),
        "lens_district_count": len(lens),
        "mitms_valid_after_read": all(g.is_valid for g in mitms.values()),
        "lens_valid": all(g.is_valid for g in lens.values()),
        "shapefile_winding_warning_count": sum("invalid winding order" in str(w.message) for w in caught),
        "mitms_union_km2": mitms_union.area / 1e6,
        "lens_union_km2": lens_union.area / 1e6,
        "mitms_internal_overlap_km2": (sum(g.area for g in mitms.values()) - mitms_union.area) / 1e6,
        "lens_internal_overlap_km2": (sum(g.area for g in lens.values()) - lens_union.area) / 1e6,
        "union_intersection_km2": mitms_union.intersection(lens_union).area / 1e6,
        "union_symmetric_difference_km2": mitms_union.symmetric_difference(lens_union).area / 1e6,
        "mitms_only_km2": mitms_union.difference(lens_union).area / 1e6,
        "lens_only_km2": lens_union.difference(mitms_union).area / 1e6,
        "mitms_in_other_lens_districts_km2": sum(
            r["mitms_in_other_lens_districts_km2"] for r in rows
        ),
    }
    (args.output / "spatial_summary.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False) + "\n"
    )
    print(json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
