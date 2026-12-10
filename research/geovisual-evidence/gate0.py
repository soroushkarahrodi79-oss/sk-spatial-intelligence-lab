"""Reproduce the five Gate 0 crops and the local Ollama runs."""
import argparse
import base64
from datetime import datetime, timezone
from hashlib import file_digest, sha256
import json
import math
from pathlib import Path
import subprocess
from threading import Event, Thread
from time import perf_counter
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

import numpy as np
from osgeo import gdal, ogr, osr
from PIL import Image

VEDA = ("https://sigma.madrid.es/hosted/rest/services/ANALISIS_URBANO/"
        "Visor_Edificabilidad_julio2025/MapServer/12/query")
WMS = "https://servpub.madrid.es/georaster/ORTOFOTOS_COMPLETAS/ORTO_2025_10_20/ows"
LAYER = "ORTO_2025_10_20"
CASES = {"G01": "APE.02.20", "G02": "APR.02.15/M", "G03": "APE.21.02",
         "G04": "APE.19.09", "G05": "APR.16.01"}
REPEATS = ("G01", "G03")
OLLAMA = "http://127.0.0.1:11434"
MODEL = "qwen3.5:2b"
DIGEST = "dfaf2605162e689c8cac330dc4a190c4c50ad30aa47814a8fe9b79fa5127e97e"
OPTIONS = {"temperature": 0, "seed": 51, "num_ctx": 4096, "num_predict": 256}
CLASSES = ["UNDEVELOPED_VISIBLE", "EARTHWORK_OR_CONSTRUCTION_VISIBLE",
           "URBANIZED_UNBUILT_VISIBLE", "BUILT_VISIBLE", "REVIEW_REQUIRED"]
SCHEMA = {
    "type": "object", "additionalProperties": False,
    "properties": {
        "object_id": {"type": "string"},
        "class": {"enum": CLASSES},
        "visual_cues": {"type": "array", "items": {"type": "string"}, "maxItems": 3},
        "abstention_reason": {"type": "string"},
    },
    "required": ["object_id", "class", "visual_cues", "abstention_reason"],
}
PROMPT = """Clasifica la condición física visible del objeto {object_id} en esta única ortofoto cenital.
El fondo gris uniforme es exterior al polígono. Considera únicamente el interior, incluidos todos sus componentes.
La decisión se refiere a lo visible en la imagen. Omite inferencias administrativas, jurídicas, de uso, actividad actual o fechas.
Estima predominio sobre la superficie total del polígono. Exige al menos 80% interpretable y una condición clara en al menos 60% del total.
Usa indicios de al menos 5 píxeles de ancho y aproximadamente 2 m o más. Sombra, arbolado denso y detalle insuficiente cuentan como oclusión
si impiden ver la superficie pertinente. Clasifica áreas de tejido, incluidos accesos y patios integrados con el tejido reconocible.
UNDEVELOPED_VISIBLE: suelo desnudo irregular o vegetación sin una trama de urbanización ni señales inequívocas de obra.
EARTHWORK_OR_CONSTRUCTION_VISIBLE: obra o movimientos de tierra dominantes, con señales como excavaciones, plataformas, acopios,
cimientos o estructuras incompletas. La tierra desnuda por sí sola es insuficiente.
URBANIZED_UNBUILT_VISIBLE: trama urbanizada dominante con viales, bordillos o parcelas acondicionadas, mayormente sin edificios.
BUILT_VISIBLE: domina tejido reconocible de edificios terminados visualmente, con sus patios y accesos integrados.
REVIEW_REQUIRED: visibilidad o detalle insuficiente, polígono incompleto, señales equívocas o mezcla sin condición dominante.
Devuelve solo el objeto JSON. Copia el ID. Escribe 1 a 3 indicios visuales breves para una clase física, y deja el motivo como cadena vacía.
Si te abstienes, el motivo debe ser concreto y puedes dejar los indicios vacíos si no son discernibles.
"""


def fetch(url, payload=None, timeout=60):
    data = None if payload is None else json.dumps(payload).encode()
    request = Request(url, data=data, headers={"Content-Type": "application/json"})
    with urlopen(request, timeout=timeout) as response:
        return response.read()


def digest(path):
    with path.open("rb") as file:
        return file_digest(file, "sha256").hexdigest()


def save_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")


def grid(geometry):
    if (geometry is None or geometry.IsEmpty() or
            ogr.GT_Flatten(geometry.GetGeometryType()) not in (ogr.wkbPolygon, ogr.wkbMultiPolygon)
            or not geometry.IsValid() or geometry.GetArea() <= 0):
        raise ValueError("invalid or empty polygon")
    west, east, south, north = geometry.GetEnvelope()
    bbox = [math.floor(west) - 5, math.floor(south) - 5,
            math.ceil(east) + 5, math.ceil(north) + 5]
    return bbox, (10 * (bbox[2] - bbox[0]), 10 * (bbox[3] - bbox[1]))


def prepare(out):
    geometry_query = VEDA + "?" + urlencode({
        "f": "json", "where": "AMB_TX_ETI IN (" + ",".join(repr(c) for c in CASES.values()) + ")",
        "outFields": "AMB_TX_ETI,AMB_ID", "outSR": 25830, "returnGeometry": "true",
    })
    vector = out / "veda-selected.json"
    if not vector.exists():
        vector.write_bytes(fetch(geometry_query))
    source = json.loads(vector.read_bytes())
    if source.get("spatialReference", {}).get("wkid") != 25830 or source.get("exceededTransferLimit"):
        raise ValueError("unexpected CRS or truncated vector response")
    dataset = ogr.Open(str(vector))
    layer = dataset.GetLayer()
    features = {feature["AMB_TX_ETI"]: feature for feature in layer}
    if layer.GetFeatureCount() != len(CASES) or features.keys() != set(CASES.values()):
        raise ValueError("unexpected or non-unique case IDs")
    crs = osr.SpatialReference()
    crs.ImportFromEPSG(25830)
    web_crs = osr.SpatialReference()
    web_crs.ImportFromEPSG(3857)
    to_web = osr.CoordinateTransformation(crs, web_crs)
    crops = {}
    for alias, code in CASES.items():
        feature = features[code]
        geometry = feature.GetGeometryRef()
        bbox, dimensions = grid(geometry)
        width, height = dimensions
        if width * height > 16_000_000:
            raise ValueError(f"{alias}: WMS pixel budget exceeded")
        # Request the same edition in the advertised Web Mercator CRS because its
        # native-CRS rendering route failed. Preserve the geographic footprint on warping.
        xy = to_web.TransformBounds(*bbox, 21)
        web_bbox = [math.floor(xy[0]) - 1, math.floor(xy[1]) - 1,
                    math.ceil(xy[2]) + 1, math.ceil(xy[3]) + 1]
        web_step = (web_bbox[2] - web_bbox[0]) / (bbox[2] - bbox[0]) * 0.1
        web_dimensions = [math.ceil((web_bbox[2] - web_bbox[0]) / web_step),
                          math.ceil((web_bbox[3] - web_bbox[1]) / web_step)]
        if math.prod(web_dimensions) > 16_000_000:
            raise ValueError(f"{alias}: WMS pixel budget exceeded")
        url = WMS + "?" + urlencode({
            "SERVICE": "WMS", "VERSION": "1.3.0", "REQUEST": "GetMap",
            "LAYERS": LAYER, "STYLES": "", "CRS": "EPSG:3857",
            "BBOX": ",".join(map(str, web_bbox)), "WIDTH": web_dimensions[0],
            "HEIGHT": web_dimensions[1],
            "FORMAT": "image/geotiff", "TRANSPARENT": "TRUE",
        })
        tif = out / f"{alias}.tif"
        if not tif.exists():
            data = fetch(url)
            if data[:4] not in (b"II*\x00", b"MM\x00*"):
                (out / f"{alias}-getmap-error.txt").write_bytes(data)
                raise ValueError(f"{alias}: WMS did not deliver a GeoTIFF")
            tif.write_bytes(data)
        source_raster = gdal.Open(str(tif))
        if [source_raster.RasterXSize, source_raster.RasterYSize] != web_dimensions:
            raise ValueError(f"{alias}: unexpected WMS dimensions")
        source_affine = (web_bbox[0], (web_bbox[2] - web_bbox[0]) / web_dimensions[0], 0,
                         web_bbox[3], 0, -(web_bbox[3] - web_bbox[1]) / web_dimensions[1])
        if not source_raster.GetSpatialRef().IsSame(web_crs) or not np.allclose(
                source_raster.GetGeoTransform(), source_affine, atol=1e-8, rtol=0):
            raise ValueError(f"{alias}: unexpected WMS CRS or affine")
        expected_bands = [gdal.GCI_RedBand, gdal.GCI_GreenBand,
                          gdal.GCI_BlueBand, gdal.GCI_AlphaBand]
        if [source_raster.GetRasterBand(i).GetColorInterpretation()
            for i in range(1, source_raster.RasterCount + 1)] != expected_bands:
            raise ValueError(f"{alias}: unexpected WMS band interpretation")
        raster = gdal.Warp("", source_raster, format="MEM", dstSRS="EPSG:25830",
                           outputBounds=bbox, width=width, height=height, srcAlpha=True,
                           dstAlpha=True, resampleAlg="near", errorThreshold=0)
        affine = raster.GetGeoTransform()
        bands = [raster.GetRasterBand(i) for i in range(1, 4)]
        mask = gdal.GetDriverByName("MEM").Create("", width, height, 1, gdal.GDT_Byte)
        mask.SetGeoTransform(affine)
        mask.SetSpatialRef(crs)
        temporary = ogr.GetDriverByName("Memory").CreateDataSource("")
        boundary = temporary.CreateLayer("boundary", crs)
        feature_copy = ogr.Feature(boundary.GetLayerDefn())
        feature_copy.SetGeometry(geometry)
        if boundary.CreateFeature(feature_copy) or gdal.RasterizeLayer(mask, [1], boundary, burn_values=[1]):
            raise ValueError(f"{alias}: rasterization failed")
        inside = mask.ReadAsArray().astype(bool)
        if not inside.any() or not np.all(raster.GetRasterBand(4).ReadAsArray()[inside] == 255):
            raise ValueError(f"{alias}: empty mask or partial raster coverage")
        rgb = np.stack([band.ReadAsArray() for band in bands], axis=-1)
        # Some WMS renders fill absent pixels with RGB black and publish no nodata.
        if (rgb[inside] == 0).all(axis=1).any():
            raise ValueError(f"{alias}: possible all-black WMS fill inside polygon")
        rgb[~inside] = 128
        image = Image.fromarray(rgb)
        image.thumbnail((896, 896), Image.Resampling.BOX)
        png = out / f"{alias}.png"
        image.save(png)
        crops[alias] = {
            "code": code, "amb_id": feature["AMB_ID"], "bbox_25830": bbox,
            "geometry_valid": True, "geometry_type": geometry.GetGeometryName(),
            "geometry_area_m2": round(geometry.GetArea(), 2),
            "geometry_wkb_sha256": sha256(bytes(geometry.ExportToWkb(ogr.wkbNDR))).hexdigest(),
            "raster_url": url, "raster_dimensions": web_dimensions, "raster_sha256": digest(tif),
            "raster_bytes": tif.stat().st_size, "raster_geotransform_3857": source_affine,
            "warp_dimensions": dimensions, "warp_geotransform_25830": affine,
            "polygon_pixels": int(inside.sum()), "polygon_pixels_valid": int(inside.sum()),
            "input_dimensions": image.size, "input_m_px": [round(0.1 * n / m, 6)
                                                          for n, m in zip(dimensions, image.size)],
            "input_sha256": digest(png),
        }
        print(alias, crops[alias]["geometry_type"], dimensions, image.size, flush=True)
    save_json(out / "crops.json", {
        "geometry_query": geometry_query, "vector_sha256": digest(vector), "cases": crops,
    })


def checked_prediction(content, alias):
    answer = json.loads(content)
    if not isinstance(answer, dict) or set(answer) != set(SCHEMA["required"]):
        raise ValueError("unexpected output fields")
    if answer["object_id"] != alias or answer["class"] not in CLASSES:
        raise ValueError("unknown class or mismatched object ID")
    cues, reason = answer["visual_cues"], answer["abstention_reason"]
    if (not isinstance(cues, list) or len(cues) > 3 or
            any(not isinstance(cue, str) or not cue.strip() for cue in cues)
            or not isinstance(reason, str)):
        raise ValueError("invalid cues or reason")
    if answer["class"] == "REVIEW_REQUIRED":
        if not reason.strip():
            raise ValueError("missing abstention reason")
    elif not cues or reason != "":
        raise ValueError("physical class needs cues and an empty abstention reason")
    return answer


def image_payload(path, expected_hash):
    if not path.is_file() or digest(path) != expected_hash:
        raise ValueError("image missing or changed")
    return base64.b64encode(path.read_bytes()).decode()


def memory_snapshot():
    return {command[0]: subprocess.check_output(command, text=True).strip()
            for command in (["memory_pressure", "-Q"], ["vm_stat"], ["sysctl", "vm.swapusage"])}


def infer(out):
    crops = json.loads((out / "crops.json").read_bytes())["cases"]
    inventory = json.loads(fetch(OLLAMA + "/api/tags"))["models"]
    if not any(item["name"] == MODEL and item["digest"] == DIGEST
               and "vision" in item["capabilities"] for item in inventory):
        raise ValueError("pinned multimodal model is unavailable")
    if json.loads(fetch(OLLAMA + "/api/ps"))["models"]:
        raise ValueError("another model is resident. Run when Ollama is idle for comparable memory measurements.")
    runs = out / "runs"
    runs.mkdir(mode=0o700)
    started = datetime.now(timezone.utc).isoformat()
    before = memory_snapshot()
    samples = []
    stop = Event()

    def sample_memory():
        while not stop.is_set():
            try:
                samples.append({"at": datetime.now(timezone.utc).isoformat(),
                                "ollama_ps": json.loads(fetch(OLLAMA + "/api/ps", timeout=5)),
                                "pressure": subprocess.check_output(["memory_pressure", "-Q"], text=True).strip()})
            except (OSError, ValueError, subprocess.SubprocessError) as error:
                samples.append({"sampler_error": str(error)})
            stop.wait(1)

    sampler = Thread(target=sample_memory)
    sampler.start()
    results = []
    try:
        for index, alias in enumerate([*CASES, *REPEATS], 1):
            raw = runs / f"{index:02d}-{alias}.json"
            result = {"object_id": alias, "run": index, "raw_file": raw.name}
            start = perf_counter()
            try:
                image = image_payload(out / f"{alias}.png", crops[alias]["input_sha256"])
                payload = {
                    "model": MODEL, "stream": False, "think": False, "keep_alive": "5m",
                    "format": SCHEMA, "options": OPTIONS,
                    "messages": [{"role": "user", "content": PROMPT.format(object_id=alias), "images": [image]}],
                }
                raw.write_bytes(fetch(OLLAMA + "/api/chat", payload, timeout=120))
            except (OSError, ValueError) as error:
                if isinstance(error, HTTPError):
                    raw.write_bytes(error.read())
                result.update(status="technical_error", error=str(error))
            else:
                try:
                    envelope = json.loads(raw.read_bytes())
                    if envelope.get("error"):
                        result.update(status="technical_error", error=envelope["error"])
                    else:
                        result["ollama"] = {key: envelope.get(key) for key in (
                            "done", "done_reason", "load_duration", "total_duration",
                            "prompt_eval_count", "prompt_eval_duration", "eval_count", "eval_duration")}
                        if not envelope.get("done") or envelope.get("done_reason") == "length":
                            raise ValueError("incomplete generation")
                        prediction = checked_prediction(envelope["message"]["content"], alias)
                        status = "abstained" if prediction["class"] == "REVIEW_REQUIRED" else "classified"
                        result.update(status=status, prediction=prediction)
                except (KeyError, TypeError, ValueError) as error:
                    result.update(status="invalid_response", error=str(error))
            result["wall_seconds"] = round(perf_counter() - start, 3)
            if raw.exists():
                result["raw_sha256"] = digest(raw)
            results.append(result)
            save_json(runs / "results.json", results)
            print(result, flush=True)
    finally:
        stop.set()
        sampler.join()
        save_json(runs / "resources.json", {"start": started, "before": before,
                                           "after": memory_snapshot(), "samples": samples})
        fetch(OLLAMA + "/api/chat", {"model": MODEL, "keep_alive": 0}, timeout=15)


if __name__ == "__main__":
    gdal.UseExceptions()
    ogr.UseExceptions()
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("step", choices=("prepare", "infer"))
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.mkdir(mode=0o700, parents=True, exist_ok=True)
    if args.step == "prepare":
        prepare(args.output)
    else:
        infer(args.output)
