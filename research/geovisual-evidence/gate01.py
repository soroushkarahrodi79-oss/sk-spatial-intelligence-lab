"""Run one abstention-contract variant using immutable Gate 0 PNGs."""
import argparse
from datetime import datetime, timezone
from hashlib import sha256
import json
from pathlib import Path
import subprocess
from threading import Event, Thread
from time import perf_counter
from urllib.error import HTTPError

from gate0 import (
    CASES, CLASSES, DIGEST, MODEL, OLLAMA, OPTIONS, PROMPT as GATE0_PROMPT,
    REPEATS, Image, digest, fetch, image_payload, memory_snapshot, save_json,
)

BASELINE_MANIFEST_SHA256 = "eef699cae5ead850415c9eff8e54a4f2817cfa17cc1bf796e75ccd740dc4da07"
STATES = ("SUPPORTED", "INSUFFICIENT", "UNCERTAIN")
PHYSICAL_CLASSES = CLASSES[:-1]
CONTROL = "G06"
SCHEMA = {
    "type": "object", "additionalProperties": False,
    "properties": {
        "object_id": {"type": "string"},
        "visibility": {"enum": list(STATES)},
        "predominance": {"enum": list(STATES)},
        "candidate_class": {"enum": [*PHYSICAL_CLASSES, None]},
        "visual_cues": {"type": "array", "items": {"type": "string"}, "maxItems": 3},
        "review_reason": {"type": "string"},
    },
    "required": ["object_id", "visibility", "predominance", "candidate_class",
                 "visual_cues", "review_reason"],
}
RUBRIC = GATE0_PROMPT[GATE0_PROMPT.index("UNDEVELOPED_VISIBLE:"):GATE0_PROMPT.index("REVIEW_REQUIRED:")]
PROMPT = """Examina la condición física visible del objeto {object_id} en esta única ortofoto cenital.
El fondo gris uniforme es exterior al polígono. Considera únicamente el interior, incluidos todos sus componentes.
Omite inferencias administrativas, jurídicas, de uso, actividad actual o fechas.
Usa indicios de al menos 5 píxeles de ancho y aproximadamente 2 m o más. Sombra, arbolado denso y detalle insuficiente cuentan como oclusión
si impiden ver la superficie pertinente. Clasifica áreas de tejido, incluidos accesos y patios integrados con el tejido reconocible.
Devuelve solo el objeto JSON y copia el ID. Evalúa por separado estos dos campos:
- visibility: si se puede sostener que al menos el 80% del polígono es interpretable.
- predominance: si los indicios permiten sostener que una sola condición abarca al menos el 60% de la superficie total del polígono.
Para cada campo usa SUPPORTED si lo sostienen los indicios, INSUFFICIENT si la imagen o los indicios son claramente insuficientes,
o UNCERTAIN si no puedes decidir, por ejemplo ante una mezcla u oclusión dudosa. No inventes ni escribas porcentajes, superficies o probabilidades.
En candidate_class indica una clase física candidata de la lista, o null si no puedes proponer ninguna. Una clase candidata puede ser tentativa.
""" + RUBRIC + """Escribe en visual_cues hasta tres indicios breves, concretos y visibles en el interior. Usa una lista vacía si no hay indicios discernibles.
En review_reason escribe un motivo concreto cuando cualquiera de los dos estados no sea SUPPORTED, o falten clase candidata o indicios.
Si ambos estados están sustentados y hay clase e indicios, deja review_reason como cadena vacía.
"""


def checked_prediction(content, alias):
    answer = json.loads(content)
    if not isinstance(answer, dict) or set(answer) != set(SCHEMA["required"]):
        raise ValueError("unexpected output fields")
    if answer["object_id"] != alias or any(answer[key] not in STATES for key in ("visibility", "predominance")):
        raise ValueError("invalid sufficiency state or mismatched object ID")
    if answer["candidate_class"] not in [*PHYSICAL_CLASSES, None]:
        raise ValueError("invalid physical class")
    cues = answer["visual_cues"]
    if (not isinstance(cues, list) or len(cues) > 3 or
            any(not isinstance(cue, str) or not cue.strip() for cue in cues)
            or not isinstance(answer["review_reason"], str)):
        raise ValueError("invalid visual cues or review reason")
    return answer


def admission(prediction):
    reasons = [f"{key.upper()}_{prediction[key]}" for key in ("visibility", "predominance")
               if prediction[key] != "SUPPORTED"]
    if prediction["candidate_class"] is None:
        reasons.append("NO_PHYSICAL_CANDIDATE")
    if not prediction["visual_cues"]:
        reasons.append("NO_VISUAL_CUES")
    if prediction["review_reason"].strip():
        reasons.append("MODEL_REQUESTED_REVIEW")
    return {"class": "REVIEW_REQUIRED" if reasons else prediction["candidate_class"], "reasons": reasons}


def run(source, out):
    here = Path(__file__).resolve().parent
    if out.is_relative_to(here.parents[1]) or out.is_relative_to(source):
        raise ValueError("output must be outside the repository and the Gate 0 evidence directory")
    baseline = here / "manifest.json"
    if digest(baseline) != BASELINE_MANIFEST_SHA256:
        raise ValueError("Gate 0 manifest differs from the frozen baseline")
    manifest = json.loads(baseline.read_bytes())
    hashes = {alias: manifest["cases"][alias]["input_sha256"] for alias in CASES}
    # Validate all five inputs before opening a run or submitting any requests.
    images = {alias: image_payload(source / f"{alias}.png", hashes[alias]) for alias in CASES}
    inventory = json.loads(fetch(OLLAMA + "/api/tags"))["models"]
    if not any(item["name"] == MODEL and item["digest"] == DIGEST
               and "vision" in item["capabilities"] for item in inventory):
        raise ValueError("pinned multimodal model is unavailable")
    if json.loads(fetch(OLLAMA + "/api/ps"))["models"]:
        raise ValueError("Ollama must be idle for comparable memory measurements")

    out.mkdir(mode=0o700)
    envelopes = out / "envelopes"
    envelopes.mkdir(mode=0o700)
    control = out / f"{CONTROL}.png"
    Image.new("RGB", (448, 448), (128, 128, 128)).save(control)
    hashes[CONTROL] = digest(control)
    images[CONTROL] = image_payload(control, hashes[CONTROL])
    order = [*CASES, *REPEATS, CONTROL]
    save_json(out / "protocol.json", {
        "baseline_manifest_sha256": BASELINE_MANIFEST_SHA256,
        "expectations_sha256": digest(here / "gate0.1-expectativas.md"),
        "script_sha256": digest(Path(__file__)),
        "model": MODEL, "digest": DIGEST, "options": OPTIONS,
        "ollama_version": json.loads(fetch(OLLAMA + "/api/version"))["version"],
        "stream": False, "think": False, "keep_alive": "5m",
        "prompt": PROMPT, "schema": SCHEMA, "order": order, "input_sha256": hashes,
        "control": {"id": CONTROL, "dimensions": [448, 448], "rgb": [128, 128, 128]},
    })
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
    responses, decisions = [], []
    sampler.start()
    try:
        for index, alias in enumerate(order, 1):
            raw = envelopes / f"{index:02d}-{alias}.json"
            prompt = PROMPT.format(object_id=alias)
            response = {"run": index, "object_id": alias, "raw_file": f"envelopes/{raw.name}",
                        "input_sha256": hashes[alias], "prompt_sha256": sha256(prompt.encode()).hexdigest()}
            payload = {
                "model": MODEL, "stream": False, "think": False, "keep_alive": "5m",
                "format": SCHEMA, "options": OPTIONS,
                "messages": [{"role": "user", "content": prompt, "images": [images[alias]]}],
            }
            start = perf_counter()
            try:
                raw.write_bytes(fetch(OLLAMA + "/api/chat", payload, timeout=120))
            except OSError as error:
                if isinstance(error, HTTPError):
                    raw.write_bytes(error.read())
                response.update(status="technical_error", error=str(error))
            else:
                try:
                    envelope = json.loads(raw.read_bytes())
                    if envelope.get("error"):
                        response.update(status="technical_error", error=envelope["error"])
                    else:
                        response["ollama"] = {key: envelope.get(key) for key in (
                            "done", "done_reason", "load_duration", "total_duration",
                            "prompt_eval_count", "prompt_eval_duration", "eval_count", "eval_duration")}
                        response["raw_model_content"] = envelope["message"]["content"]
                        if not envelope.get("done") or envelope.get("done_reason") == "length":
                            raise ValueError("incomplete generation")
                        response["prediction"] = checked_prediction(response["raw_model_content"], alias)
                        response["status"] = "valid"
                except (AttributeError, KeyError, TypeError, ValueError) as error:
                    response.update(status="invalid_response", error=str(error))
            response["wall_seconds"] = round(perf_counter() - start, 3)
            if raw.exists():
                response["raw_sha256"] = digest(raw)
            decision = admission(response["prediction"]) if response["status"] == "valid" else {
                "class": "REVIEW_REQUIRED", "reasons": [response["status"].upper()],
            }
            decisions.append({"run": index, "object_id": alias} | decision)
            responses.append(response)
            save_json(out / "responses.json", responses)
            save_json(out / "decisions.json", decisions)
            print(index, alias, response["status"], response.get("prediction", response.get("error")),
                  decision, response["wall_seconds"], flush=True)
    finally:
        stop.set()
        sampler.join()
        save_json(out / "resources.json", {"start": started, "before": before,
                                          "after": memory_snapshot(), "samples": samples})
        fetch(OLLAMA + "/api/chat", {"model": MODEL, "keep_alive": 0}, timeout=15)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="directory with the unmodified Gate 0 PNGs")
    parser.add_argument("output", type=Path, help="new directory outside the repository")
    args = parser.parse_args()
    run(args.source.resolve(), args.output.resolve())
