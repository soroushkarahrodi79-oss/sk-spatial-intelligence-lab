"""Inventory published MITMS pernoctaciones daily files without downloading them."""

import argparse
import csv
import datetime as dt
import re
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path


BUCKET = "https://mitma-movilidad-v2.s3.eu-west-1.amazonaws.com/"
PREFIX = "estudios_basicos/por-distritos/pernoctaciones/ficheros-diarios/"
PATTERN = re.compile(r"(\d{8})_Pernoctaciones_distritos\.csv\.gz$")
NS = {"s3": "http://s3.amazonaws.com/doc/2006-03-01/"}


def list_objects():
    token = None
    while True:
        params = {"list-type": "2", "prefix": PREFIX, "max-keys": "1000"}
        if token:
            params["continuation-token"] = token
        url = BUCKET + "?" + urllib.parse.urlencode(params)
        with urllib.request.urlopen(url, timeout=30) as response:
            root = ET.fromstring(response.read())
        for item in root.findall("s3:Contents", NS):
            yield {
                "key": item.findtext("s3:Key", namespaces=NS),
                "size_bytes": item.findtext("s3:Size", namespaces=NS),
                "last_modified_utc": item.findtext("s3:LastModified", namespaces=NS),
            }
        token = root.findtext("s3:NextContinuationToken", namespaces=NS)
        if not token:
            break


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--from-date", default="2022-01-01")
    parser.add_argument("--to-date", default="2025-12-31")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    start = dt.date.fromisoformat(args.from_date)
    end = dt.date.fromisoformat(args.to_date)
    if end < start:
        raise ValueError("End date precedes start date")
    objects = {}
    for item in list_objects():
        match = PATTERN.search(item["key"])
        if match:
            date = dt.datetime.strptime(match.group(1), "%Y%m%d").date()
            if date in objects:
                raise ValueError(f"Duplicate file for {date}")
            objects[date] = item
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=[
            "date", "file_status", "s3_key", "size_bytes", "last_modified_utc"
        ])
        writer.writeheader()
        date = start
        while date <= end:
            item = objects.get(date)
            writer.writerow({
                "date": date.isoformat(),
                "file_status": "available" if item else "absent",
                "s3_key": item["key"] if item else "",
                "size_bytes": item["size_bytes"] if item else "",
                "last_modified_utc": item["last_modified_utc"] if item else "",
            })
            date += dt.timedelta(days=1)
    print(f"Listed {len(objects)} daily files under {PREFIX}")
    print(f"Inventory: {args.output}")


if __name__ == "__main__":
    main()
