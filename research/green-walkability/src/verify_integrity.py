#!/usr/bin/env python3
"""Verificación de integridad del paquete Madrid Green Walkability V1.

Comprueba el SHA-256 de cada archivo incluido en el paquete contra
``references/lineage.json`` y, cuando los artefactos externos están presentes
en la máquina, también el de esos artefactos (teselas LiDAR, red peatonal
congelada, referencia manual, máscaras y GeoPackages excluidos del repositorio).

Uso:

    python3 research/green-walkability/src/verify_integrity.py
    python3 research/green-walkability/src/verify_integrity.py --write

``--write`` regenera ``references/lineage.json`` a partir del estado actual del
paquete y de los artefactos externos que encuentre. Solo debe usarlo quien
dispone de los originales; sin ellos, las entradas externas se conservan tal
como están registradas y no se inventan.

Sin argumentos el programa solo lee. Devuelve 0 si no hay ningún FAIL.
No usa dependencias externas: únicamente la biblioteca estándar.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path

PAQUETE = Path(__file__).resolve().parent.parent
LINAJE = PAQUETE / "references" / "lineage.json"
INFORME = PAQUETE / "results" / "verificacion_integridad.json"

# Los resultados de la propia verificación no se autoverifican.
EXCLUIDOS_DEL_INVENTARIO = {"results/verificacion_integridad.json"}


def sha256(ruta: Path) -> str:
    h = hashlib.sha256()
    with ruta.open("rb") as f:
        for bloque in iter(lambda: f.read(1024 * 1024), b""):
            h.update(bloque)
    return h.hexdigest()


def archivos_del_paquete() -> list[str]:
    salida = []
    for p in sorted(PAQUETE.rglob("*")):
        if not p.is_file():
            continue
        rel = p.relative_to(PAQUETE).as_posix()
        if rel.startswith("references/lineage.json"):
            continue  # el linaje no se contiene a sí mismo
        if rel in EXCLUIDOS_DEL_INVENTARIO or "__pycache__" in rel:
            continue
        salida.append(rel)
    return salida


def verificar_sellos(linaje: dict) -> list[dict]:
    """Contrasta los hashes vigentes con los sellos emitidos en cada gate.

    Los sellos de 2C.1 y 2D.2 se emitieron **antes** de abrir la referencia
    manual, de modo que esta comprobación acredita que las máscaras evaluadas
    son las selladas y que no se ajustaron después de ver la referencia.
    """
    ext = linaje.get("artefactosExternos", {})
    pares: list[tuple[str, str, str]] = []  # (clave externa, hash sellado, etiqueta)

    def leer(rel: str) -> dict | None:
        ruta = PAQUETE / "results" / rel
        return json.loads(ruta.read_text(encoding="utf-8")) if ruta.is_file() else None

    s2d2 = leer("gate2d2_sello_mascaras.json")
    if s2d2:
        for tesela, h in s2d2.get("_tiles_sha256", {}).items():
            pares.append((f"lidar/PNOA_2024_MAD_{tesela}", h, f"sello 2D.2 / tesela {tesela}"))
        for clave, h in s2d2.items():
            if clave.startswith("_"):
                continue
            parcela, archivo = clave.split("/")
            version = "original" if "original" in archivo else "cerrada"
            pares.append((f"mascaras2d2/{parcela}_{version}", h, f"sello 2D.2 / {clave}"))

    s3a = leer("gate3a_sello_mascaras.json")
    if s3a:
        for archivo, h in s3a.get("sha256", {}).items():
            pares.append((f"mascaras3a/{archivo[:-4]}", h, f"sello 3A / {archivo}"))

    s2c1 = leer("gate2c1_sello_mascaras.json")
    if s2c1:
        for parcela, h in s2c1.items():
            pares.append(
                (f"mascaras2c1/{parcela}_cobertura_arborea", h, f"sello 2C.1 / {parcela}")
            )

    salida = []
    for clave, hash_sellado, etiqueta in pares:
        registrado = ext.get(clave, {}).get("sha256")
        salida.append(
            {
                "ambito": "sello",
                "elemento": etiqueta,
                "estado": "OK" if registrado == hash_sellado else "FAIL",
                "esperado": hash_sellado,
                "obtenido": registrado,
            }
        )
    return salida


def verificar(linaje: dict) -> dict:
    comprobaciones = []

    esperados = linaje.get("archivosDelPaquete", {})
    presentes = set(archivos_del_paquete())

    for rel, hash_esperado in sorted(esperados.items()):
        ruta = PAQUETE / rel
        if not ruta.is_file():
            estado, obtenido = "FAIL", None
        else:
            obtenido = sha256(ruta)
            estado = "OK" if obtenido == hash_esperado else "FAIL"
        comprobaciones.append(
            {
                "ambito": "paquete",
                "elemento": rel,
                "estado": estado,
                "esperado": hash_esperado,
                "obtenido": obtenido,
            }
        )

    for rel in sorted(presentes - set(esperados)):
        comprobaciones.append(
            {
                "ambito": "paquete",
                "elemento": rel,
                "estado": "FAIL",
                "nota": "archivo presente que el linaje no registra",
            }
        )

    for nombre, art in sorted(linaje.get("artefactosExternos", {}).items()):
        ruta = Path(art["ruta"]).expanduser()
        if not ruta.is_file():
            comprobaciones.append(
                {
                    "ambito": "externo",
                    "elemento": nombre,
                    "estado": "NO_DISPONIBLE",
                    "esperado": art["sha256"],
                    "nota": "el artefacto no está en esta máquina; no se verifica",
                }
            )
            continue
        obtenido = sha256(ruta)
        comprobaciones.append(
            {
                "ambito": "externo",
                "elemento": nombre,
                "estado": "OK" if obtenido == art["sha256"] else "FAIL",
                "esperado": art["sha256"],
                "obtenido": obtenido,
            }
        )

    comprobaciones.extend(verificar_sellos(linaje))

    resumen = {
        "total": len(comprobaciones),
        "OK": sum(1 for c in comprobaciones if c["estado"] == "OK"),
        "FAIL": sum(1 for c in comprobaciones if c["estado"] == "FAIL"),
        "NO_DISPONIBLE": sum(1 for c in comprobaciones if c["estado"] == "NO_DISPONIBLE"),
    }
    return {"resumen": resumen, "comprobaciones": comprobaciones}


def regenerar(linaje: dict) -> dict:
    linaje["archivosDelPaquete"] = {
        rel: sha256(PAQUETE / rel) for rel in archivos_del_paquete()
    }
    for nombre, art in linaje.get("artefactosExternos", {}).items():
        ruta = Path(art["ruta"]).expanduser()
        if ruta.is_file():
            art["sha256"] = sha256(ruta)
            art["bytes"] = ruta.stat().st_size
    return linaje


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--write", action="store_true", help="regenerar references/lineage.json")
    args = ap.parse_args()

    linaje = json.loads(LINAJE.read_text(encoding="utf-8"))

    if args.write:
        linaje = regenerar(linaje)
        LINAJE.write_text(
            json.dumps(linaje, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        print(f"linaje regenerado: {LINAJE}")

    informe = verificar(linaje)
    INFORME.write_text(
        json.dumps(informe, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    for c in informe["comprobaciones"]:
        if c["estado"] != "OK":
            print(f"{c['estado']:14} {c['ambito']:8} {c['elemento']}")

    r = informe["resumen"]
    print(
        f"TOTAL {r['total']} comprobaciones: {r['OK']} OK, {r['FAIL']} FAIL, "
        f"{r['NO_DISPONIBLE']} no disponibles"
    )
    return 1 if r["FAIL"] else 0


if __name__ == "__main__":
    sys.exit(main())
